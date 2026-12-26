import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import AdminApp from './AdminApp.jsx';
import VendorPanel from './VendorPanel.jsx';
import LoginPage from './LoginPage.jsx';
import AdminLoginPage from './AdminLoginPage.jsx';
import VendorRegisterPage from './VendorRegisterPage.jsx';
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

// Intercept all API calls to attach JWT Bearer authorization header automatically
if (typeof window !== 'undefined' && !window.__hipro_fetch_intercepted__) {
  window.__hipro_fetch_intercepted__ = true;
  const originalFetch = window.fetch;
  // Only the Render API named in vercel.json has a same-origin rewrite.
  // Leave Socket.IO, uploads and deployments with another API base untouched.
  const useVercelProxy = window.location.hostname.endsWith('.vercel.app')
    && API_BASE === 'https://hipro-app-8.onrender.com';
  window.fetch = async function (url, options = {}) {
    if (typeof url === 'string') {
      const resolvedUrl = url.startsWith('/api/') ? `${API_BASE}${url}` : url;
      if (!resolvedUrl.startsWith(`${API_BASE}/api/`)) return originalFetch(url, options);
      const token = localStorage.getItem('hipro_auth_token');
      if (token) {
        const headers = new Headers(options.headers || {});
        if (!headers.has('Authorization')) {
          headers.set('Authorization', `Bearer ${token}`);
        }
        options = { ...options, headers };
      }
      return originalFetch(useVercelProxy ? resolvedUrl.slice(API_BASE.length) : resolvedUrl, options);
    }
    return originalFetch(url, options);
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

function AppRoot() {
  const [authState, setAuthState] = useState(() => {
    if (typeof window === 'undefined') {
      return { isAuthenticated: false, role: null, permissions: [], staff: null, isVerifying: false };
    }

    const token = localStorage.getItem('hipro_auth_token');
    return {
      isAuthenticated: false,
      role: null,
      permissions: [],
      staff: null,
      isVerifying: Boolean(token)
    };
  });

  // Production session verification: the server decides the role and permissions.
  // A cached role in localStorage is never trusted for authentication or routing.
  React.useEffect(() => {
    const token = localStorage.getItem('hipro_auth_token');
    if (!token) {
      setAuthState({ isAuthenticated: false, role: null, permissions: [], staff: null, isVerifying: false });
      return;
    }

    let cancelled = false;

    const verifyServerSession = async () => {
      const authHeaders = { Authorization: `Bearer ${token}` };

      try {
        const staffRes = await fetch('/api/v1/staff/me', {
          headers: authHeaders,
          cache: 'no-store'
        });

        if (staffRes.ok) {
          const data = await staffRes.json();
          const staff = data?.staff;
          const role = getStaffRoleName(staff);

          if (role) {
            const perms = getStaffPermissions(staff);
            const displayRole = getRoleDisplayName(staff);
            clearLegacyRoleCache();
            try {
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
            return;
          }
        }

        // A staff token is rejected by /staff/me. Check whether this is a valid vendor session.
        const vendorRes = await fetch('/api/v1/vendors/my-jobs?sessionOnly=1', {
          headers: authHeaders,
          cache: 'no-store'
        });

        if (vendorRes.ok) {
          clearLegacyRoleCache();
          try {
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
          return;
        }

        // Only wipe stored session if server explicitly rejects the token (401/403/404),
        // not when backend is waking up / transiently returning 5xx.
        const isTransientError = staffRes.status >= 500 || vendorRes.status >= 500;
        if (!isTransientError) {
          console.warn('Invalid, expired, or deactivated session. Resetting authentication.');
          clearStoredSession();
          if (!cancelled) {
            setAuthState({ isAuthenticated: false, role: null, permissions: [], staff: null, isVerifying: false });
          }
          return;
        }

        const cachedRole = normalizeRoleName(localStorage.getItem('hipro_user_role'));
        if (!cancelled) {
          if (cachedRole) {
            let cachedStaff = null;
            let cachedPerms = [];
            try {
              cachedStaff = JSON.parse(localStorage.getItem('hipro_user') || 'null');
              cachedPerms = JSON.parse(localStorage.getItem('hipro_permissions') || '[]');
            } catch (_) {}
            setAuthState({
              isAuthenticated: true,
              role: cachedRole,
              permissions: Array.isArray(cachedPerms) ? cachedPerms : [],
              staff: cachedStaff,
              isVerifying: false
            });
          } else {
            setAuthState({ isAuthenticated: false, role: null, permissions: [], staff: null, isVerifying: false });
          }
        }
      } catch (err) {
        // Fail closed for the UI. Keep the token so a later reload can retry when the server is reachable.
        console.error('Session verification failed:', err);
        if (!cancelled) {
          setAuthState({ isAuthenticated: false, role: null, permissions: [], staff: null, isVerifying: false });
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
          <div className="w-10 h-10 border-4 border-slate-200 border-t-[#0B63F6] rounded-full animate-spin"></div>
          <div className="text-xs font-semibold text-slate-500">Verifying production session…</div>
        </div>
      </div>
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
    <AppRoot />
  </React.StrictMode>
);
