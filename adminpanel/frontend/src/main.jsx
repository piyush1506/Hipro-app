import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
const AdminApp=React.lazy(()=>import('./AdminApp.jsx'));
const VendorPanel=React.lazy(()=>import('./VendorPanel.jsx'));
import LoginPage from './LoginPage.jsx';
import AdminLoginPage from './AdminLoginPage.jsx';
const VendorRegisterPage=React.lazy(()=>import('./VendorRegisterPage.jsx'));
import {
  clearLegacyRoleCache,
  clearStoredSession,
  getRoleDisplayName,
  getStaffPermissions,
  getStaffRoleName,
  isStaffRole,
  normalizeRoleName
} from './authUtils.js';
import { API_BASE } from './utils/apiConfig.js';
import './index.css';

// Intercept all API calls: attach JWT, deduplicate simultaneous GETs, and cache briefly for faster UI loads.
if (typeof window !== 'undefined' && !window.__hipro_fetch_intercepted__) {
  window.__hipro_fetch_intercepted__ = true;
  const originalFetch = window.fetch;
  const inflightGets = new Map();
  const responseCache = new Map();
  const CACHE_TTL_MS = 8000;

  window.fetch = async function (url, options = {}) {
    const token =
      localStorage.getItem('hipro_auth_token') ||
      localStorage.getItem('hipro_vendor_token') ||
      localStorage.getItem('vendor_token');

    if (typeof url !== 'string') return originalFetch(url, options);

    const resolvedUrl = url.startsWith('/api') && API_BASE ? `${API_BASE}${url}` : url;
    const isApiCall = resolvedUrl.includes('/api/') || resolvedUrl.startsWith('/api');
    const method = String(options.method || 'GET').toUpperCase();

    if (token && isApiCall) {
      const headers = new Headers(options.headers || {});
      if (!headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      options = { ...options, headers };
    }

    if (!isApiCall) return originalFetch(resolvedUrl, options);

    // Clear short-lived GET cache on any data mutation so UI stays fresh.
    if (method !== 'GET') {
      responseCache.clear();
      return originalFetch(resolvedUrl, options);
    }

    const skipCache = options.cache === 'no-store' || Boolean(options.signal);
    if (skipCache) return originalFetch(resolvedUrl, options);

    const cacheKey = `${resolvedUrl}::${token ? token.slice(-12) : 'anon'}`;
    const cached = responseCache.get(cacheKey);
    if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
      return cached.response.clone();
    }

    if (inflightGets.has(cacheKey)) {
      const shared = await inflightGets.get(cacheKey);
      return shared.clone();
    }

    const pending = originalFetch(resolvedUrl, options)
      .then((res) => {
        if (res.ok) {
          responseCache.set(cacheKey, { at: Date.now(), response: res.clone() });
        }
        return res;
      })
      .finally(() => {
        inflightGets.delete(cacheKey);
      });

    inflightGets.set(cacheKey, pending);
    const res = await pending;
    return res.clone();
  };
}

// Dedicated Admin Route (isolated from `/` and common `/admin` to prevent brute-force discovery)
const RAW_ADMIN_ROUTE = (import.meta.env.VITE_ADMIN_ROUTE || '/master-console').trim().toLowerCase();
const ADMIN_ROUTE = RAW_ADMIN_ROUTE.startsWith('/')
  ? (RAW_ADMIN_ROUTE.replace(/\/+$/, '') || '/master-console')
  : `/${RAW_ADMIN_ROUTE.replace(/\/+$/, '')}`;

const isAdminRouteMatch = (pathname, hash, search) => {
  const cleanPath = (pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  const cleanHash = (hash || '').toLowerCase();
  const routeSlug = ADMIN_ROUTE.replace(/^\//, '');
  return (
    cleanPath === ADMIN_ROUTE ||
    cleanHash === `#${routeSlug}` ||
    search.includes(`redirect=${encodeURIComponent(ADMIN_ROUTE)}`) ||
    search.includes(`redirect=${ADMIN_ROUTE}`)
  );
};

function readStoredSession() {
  if (typeof window === 'undefined') {
    return { token: null, role: null, permissions: [], staff: null };
  }
  const token =
    localStorage.getItem('hipro_auth_token') ||
    localStorage.getItem('hipro_vendor_token') ||
    localStorage.getItem('vendor_token') ||
    null;
  if (token && !localStorage.getItem('hipro_auth_token')) {
    try { localStorage.setItem('hipro_auth_token', token); } catch (_) {}
  }
  const role = normalizeRoleName(localStorage.getItem('hipro_user_role')) || null;
  let staff = null;
  let permissions = [];
  try {
    staff = JSON.parse(localStorage.getItem('hipro_user') || 'null');
    const parsedPerms = JSON.parse(localStorage.getItem('hipro_permissions') || '[]');
    if (Array.isArray(parsedPerms)) permissions = parsedPerms;
  } catch (_) {}
  return { token, role, permissions, staff };
}

function AppRoot() {
  const [authState, setAuthState] = useState(() => {
    const { token, role, permissions, staff } = readStoredSession();
    if (token && role) {
      // Restore cached session immediately so closing/reopening the app never flashes login.
      return {
        isAuthenticated: true,
        role,
        permissions,
        staff,
        isVerifying: false
      };
    }
    return {
      isAuthenticated: false,
      role: null,
      permissions: [],
      staff: null,
      isVerifying: Boolean(token)
    };
  });

  // Background session verification:
  // - Only clear stored credentials on explicit 401/403 rejection.
  // - Preserve the session on network hiccups, offline opens, or Render 5xx cold-starts.
  React.useEffect(() => {
    const { token, role: cachedRole } = readStoredSession();
    if (!token) {
      setAuthState({ isAuthenticated: false, role: null, permissions: [], staff: null, isVerifying: false });
      return;
    }

    let cancelled = false;

    const persistStaff = (staff) => {
      const role = getStaffRoleName(staff);
      if (!role) return false;
      const perms = getStaffPermissions(staff);
      const displayRole = getRoleDisplayName(staff);
      clearLegacyRoleCache();
      try {
        localStorage.setItem('hipro_auth_token', token);
        localStorage.setItem('hipro_user_role', role);
        localStorage.setItem('hipro_user_role_display', displayRole || role);
        localStorage.setItem('hipro_user', JSON.stringify(staff));
        localStorage.setItem('hipro_permissions', JSON.stringify(perms));
      } catch (_) {}
      if (!cancelled) {
        setAuthState({
          isAuthenticated: true,
          role,
          permissions: perms,
          staff,
          isVerifying: false
        });
      }
      return true;
    };

    const persistVendor = () => {
      clearLegacyRoleCache();
      try {
        localStorage.setItem('hipro_auth_token', token);
        localStorage.setItem('hipro_user_role', 'VENDOR');
      } catch (_) {}
      if (!cancelled) {
        setAuthState({
          isAuthenticated: true,
          role: 'VENDOR',
          permissions: [],
          staff: null,
          isVerifying: false
        });
      }
    };

    const verifyServerSession = async () => {
      const authHeaders = { Authorization: `Bearer ${token}` };
      const checkVendor = () => fetch('/api/v1/vendors/my-jobs?sessionOnly=1', { headers: authHeaders, cache: 'no-store' });
      const checkStaff = () => fetch('/api/v1/staff/me', { headers: authHeaders, cache: 'no-store' });

      try {
        // Check the expected role endpoint first to avoid spurious 401s on reopen.
        if (cachedRole === 'VENDOR') {
          const vendorRes = await checkVendor();
          if (vendorRes.ok) {
            persistVendor();
            return;
          }
          if (vendorRes.status === 401 || vendorRes.status === 403) {
            const staffRes = await checkStaff();
            if (staffRes.ok) {
              const data = await staffRes.json();
              if (persistStaff(data?.staff)) return;
            }
            if (staffRes.status === 401 || staffRes.status === 403) {
              clearStoredSession();
              if (!cancelled) {
                setAuthState({ isAuthenticated: false, role: null, permissions: [], staff: null, isVerifying: false });
              }
            }
          }
          return;
        }

        const staffRes = await checkStaff();
        if (staffRes.ok) {
          const data = await staffRes.json();
          if (persistStaff(data?.staff)) return;
        }

        const vendorRes = await checkVendor();
        if (vendorRes.ok) {
          persistVendor();
          return;
        }

        const explicitReject =
          (staffRes.status === 401 || staffRes.status === 403) &&
          (vendorRes.status === 401 || vendorRes.status === 403);
        if (explicitReject) {
          clearStoredSession();
          if (!cancelled) {
            setAuthState({ isAuthenticated: false, role: null, permissions: [], staff: null, isVerifying: false });
          }
          return;
        }

        // Transient 5xx or missing cached role: leave stored session intact.
        if (!cachedRole && !cancelled) {
          setAuthState((prev) => ({ ...prev, isVerifying: false }));
        }
      } catch (err) {
        // Network error / offline / Render cold-start: keep the cached session active.
        console.warn('Background session verification skipped (network/cold-start):', err?.message || err);
        if (!cancelled) {
          const fallback = readStoredSession();
          if (fallback.token && fallback.role) {
            setAuthState({
              isAuthenticated: true,
              role: fallback.role,
              permissions: fallback.permissions,
              staff: fallback.staff,
              isVerifying: false
            });
          } else {
            setAuthState({ isAuthenticated: false, role: null, permissions: [], staff: null, isVerifying: false });
          }
        }
      }
    };

    verifyServerSession();
    return () => { cancelled = true; };
  }, []);

  // Determine portal by URL: `/` -> Vendor Portal (Default), `/register` -> Vendor Onboarding, `/master-console` -> Dedicated Admin Terminal
  const [targetPortal, setTargetPortal] = useState(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      const search = window.location.search.toLowerCase();

      if (isAdminRouteMatch(path, hash, search)) {
        if (search.includes('redirect=')) {
          try {
            window.history.replaceState(null, '', ADMIN_ROUTE);
          } catch (e) { }
        }
        return 'admin';
      }

      if (path.includes('/register') || hash.includes('register')) return 'register';
      if (path.includes('/adventure-login') || hash.includes('adventure-login')) return 'adventure_login';
    }
    return 'vendor';
  });

  const [selectedRegisterCategory, setSelectedRegisterCategory] = useState('Services');

  // Listen for navigation changes (popstate & hashchange)
  React.useEffect(() => {
    const handleLocationChange = () => {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      const search = window.location.search.toLowerCase();

      if (isAdminRouteMatch(path, hash, search)) {
        setTargetPortal('admin');
      } else if (path.includes('/register') || hash.includes('register')) {
        setTargetPortal('register');
      } else if (path.includes('/adventure-login') || hash.includes('adventure-login')) {
        setTargetPortal('adventure_login');
      } else {
        setTargetPortal('vendor');
      }
    };

    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  const navigatePortal = (portal) => {
    if (typeof window !== 'undefined') {
      try {
        if (portal === 'register') window.history.pushState(null, '', '/register');
        else if (portal === 'adventure_login') window.history.pushState(null, '', '/adventure-login');
        else if (portal === 'admin') window.history.pushState(null, '', ADMIN_ROUTE);
        else window.history.pushState(null, '', '/');
      } catch (e) { }
    }
    setTargetPortal(portal);
  };

  const handleLoginSuccess = (role, data) => {
    // Some legacy callers pass only the response payload. Normalize both shapes.
    const payload = data || (role && typeof role === 'object' ? role : null);
    const staff = payload?.staff || null;
    const normalizedRole = normalizeRoleName(role) ||
      getStaffRoleName(staff) ||
      (payload?.vendor ? 'VENDOR' : '');

    if (!normalizedRole) {
      clearStoredSession();
      setAuthState({ isAuthenticated: false, role: null, permissions: [], staff: null, isVerifying: false });
      return;
    }

    clearLegacyRoleCache();
    setAuthState({
      isAuthenticated: true,
      role: normalizedRole,
      permissions: isStaffRole(normalizedRole) ? getStaffPermissions(staff) : [],
      staff: isStaffRole(normalizedRole) ? staff : null,
      isVerifying: false
    });

    // Staff always land in the protected operations console, never in the vendor portal.
    if (isStaffRole(normalizedRole)) {
      setTargetPortal('admin');
      if (typeof window !== 'undefined') {
        try {
          window.history.replaceState(null, '', ADMIN_ROUTE);
        } catch (e) { }
      }
    } else if (normalizedRole === 'VENDOR') {
      setTargetPortal('vendor');
      if (typeof window !== 'undefined') {
        try {
          window.history.replaceState(null, '', '/');
        } catch (e) { }
      }
    }
  };

  const handleLogout = (nextView = 'vendor') => {
    clearStoredSession();
    if (typeof window !== 'undefined') {
      try {
        const nextPath = nextView === 'admin' ? ADMIN_ROUTE : '/';
        window.history.replaceState(null, '', nextPath);
      } catch (e) { }
    }
    setAuthState({
      isAuthenticated: false,
      role: null,
      permissions: [],
      staff: null,
      isVerifying: false
    });
    setTargetPortal(nextView);
  };

  const [offlineStart, setOfflineStart] = React.useState(() => !navigator.onLine);
  React.useEffect(() => {
    if (!offlineStart) return;
    const retry=()=>location.reload();
    window.addEventListener('online',retry);
    return ()=>window.removeEventListener('online',retry);
  },[offlineStart]);
  if (offlineStart) return <main className="min-h-screen bg-slate-100 grid place-items-center p-6">
    <section className="rounded-3xl bg-white p-7 text-center max-w-sm">
      <h1 className="font-bold text-xl">HiPro · Offline</h1>
      <p className="text-slate-600 my-4">Reconnect to securely load your work. इंटरनेट आने पर ऐप फिर खुलेगा।</p>
      <button className="text-blue-600 font-semibold p-3" onClick={()=>location.reload()}>Retry · फिर कोशिश करें</button>
    </section>
  </main>;
  if (authState.isVerifying) {
    return (
      <div className="min-h-screen bg-[#F8FAFD] flex items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-slate-200 border-t-[#007AFF] rounded-full animate-spin"></div>
          <div className="text-xs font-semibold text-slate-500">Verifying production session…</div>
        </div>
      </div>
    );
  }

  // If a logged-in staff user (Engineer, Purchaser, Telecaller, Admin) reopens the app at `/`,
  // open their workspace directly instead of showing the Vendor Login screen.
  if (authState.isAuthenticated && isStaffRole(authState.role)) {
    return (
      <AdminApp
        currentUserRole={authState.role}
        initialPermissions={authState.permissions}
        initialStaff={authState.staff}
        onSwitchToCustomerApp={() => {
          window.location.href = '/';
        }}
        onSwitchToVendor={() => {
          handleLogout('vendor');
        }}
        onLogout={() => handleLogout('admin')}
      />
    );
  }

  // Dedicated Admin & Staff Route (`/master-console`)
  if (targetPortal === 'admin') {
    if (!authState.isAuthenticated || !isStaffRole(authState.role)) {
      return (
        <AdminLoginPage
          onLoginSuccess={handleLoginSuccess}
          onSwitchToVendor={() => navigatePortal('vendor')}
        />
      );
    }
    return (
      <AdminApp
        currentUserRole={authState.role}
        initialPermissions={authState.permissions}
        initialStaff={authState.staff}
        onSwitchToCustomerApp={() => {
          window.location.href = '/';
        }}
        onSwitchToVendor={() => {
          handleLogout('vendor');
        }}
        onLogout={() => handleLogout('admin')}
      />
    );
  }

  // Root & Vendor Routes (`/`, `/vendor`, `/login`, `/adventure-login`, `/register`)
  if (!authState.isAuthenticated || authState.role !== 'VENDOR') {
    if (targetPortal === 'register') {
      return (
        <VendorRegisterPage
          initialCategory={selectedRegisterCategory}
          onRegisterSuccess={handleLoginSuccess}
          onSwitchToLogin={() => navigatePortal('vendor')}
        />
      );
    }
    return (
      <LoginPage
        onLoginSuccess={handleLoginSuccess}
        onSwitchToRegister={(cat) => {
          if (cat) setSelectedRegisterCategory(cat);
          navigatePortal('register');
        }}
        onSwitchToStaff={() => navigatePortal('admin')}
      />
    );
  }

  // Authenticated: Render Vendor & Operator Portal
  return (
    <VendorPanel
      onLogout={() => handleLogout('vendor')}
    />
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <React.Suspense fallback={<div role="status" className="p-6 text-slate-500">Loading panel…</div>}><AppRoot /></React.Suspense>
  </React.StrictMode>
);
