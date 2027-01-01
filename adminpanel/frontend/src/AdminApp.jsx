const PaymentManagement=React.lazy(()=>import('./components/sections/PaymentManagement'));
import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import {
  LayoutDashboard, ClipboardList, Receipt, HardHat, Users, MessageCircle,
  Store, Wrench, Sparkles, Tag, Compass, Zap, Activity, ShieldCheck,
  GitPullRequest, Package, FolderKanban, Menu, X, RefreshCw, PlusCircle,
  LogOut, ArrowRight, CheckCircle2, AlertCircle, Info, Building2, Ticket, Bell
} from 'lucide-react';
const LeadsPipelineView=React.lazy(()=>import('./components/pipeline/LeadsPipelineView.jsx'));
const ProcurementRFQView=React.lazy(()=>import('./components/pipeline/ProcurementRFQView.jsx'));
const ProjectsExecutionView=React.lazy(()=>import('./components/pipeline/ProjectsExecutionView.jsx'));
const StaffRoleManagerView=React.lazy(()=>import('./components/pipeline/StaffRoleManagerView.jsx'));
const OverviewSection=React.lazy(()=>import('./components/sections/OverviewSection.jsx'));
const RequestsSection=React.lazy(()=>import('./components/sections/RequestsSection.jsx'));
const SiteEngineerPanel=React.lazy(()=>import('./components/engineer/SiteEngineerPanel.jsx'));
const TelecallerPanel=React.lazy(()=>import('./components/telecaller/TelecallerPanel.jsx'));
const PurchaserPanel=React.lazy(()=>import('./components/purchaser/PurchaserPanel.jsx'));
import { isAdventureVendor, isAdventureItem } from './utils/domainScope.js';
import { usePanelPwa } from './utils/panelPwa.js';
import { API_BASE, getSocketUrl } from './utils/apiConfig.js';
import { PwaInstallButton, PwaOfflineBanner } from './components/ui/PwaControls.jsx';
const QuotationsSection=React.lazy(()=>import('./components/sections/QuotationsSection.jsx'));
const VendorsSection=React.lazy(()=>import('./components/sections/VendorsSection.jsx'));
const ChatSection=React.lazy(()=>import('./components/sections/ChatSection.jsx'));
const StoreSettingsSection=React.lazy(()=>import('./components/sections/StoreSettingsSection.jsx'));
const AnnouncementsSection=React.lazy(()=>import('./components/sections/AnnouncementsSection.jsx'));
const BuilderSection=React.lazy(()=>import('./components/sections/BuilderSection.jsx'));
import {
  clearLegacyRoleCache,
  clearStoredSession,
  getRoleDisplayName,
  getStaffPermissions,
  getStaffRoleName,
  normalizeRoleName
} from './authUtils.js';

const ROLE_SUBTITLES = {
  SUPER_ADMIN: 'Operations Command',
  ADMIN: 'Operations Command',
  TELECALLER: 'Telecaller Desk',
  CIVIL_ENGINEER: 'Engineering Console',
  PURCHASE_PERSON: 'Procurement Desk'
};

const TAB_TITLES = {
  payments: 'Payment Management',
  overview: 'Overview',
  leads: 'Customer Leads',
  procurement: 'Purchaser & Vendor RFQs',
  projects: 'Projects Execution',
  requests: 'Inspection Requests',
  quotations: 'Quotations & BOQ',
  builder: 'Quote Builder',
  vendors: 'Vendors & KYC',
  chat: 'Live Chat',
  'direct-bookings': 'Quick / Instant Bookings',
  'customer-activity': 'Carts & Activity',
  users: 'Customers',
  'store-settings': 'Store Settings',
  services: 'Services',
  slides: 'Slides',
  announcements: 'Notices',
  offers: 'Offers',
  adventure: 'Activities',
  'adventure-bookings': 'Adventure Bookings',
  'staff-roles': 'Staff & Roles'
};

const INITIAL_TAB_PRIORITY = [
  'overview',
  'direct-bookings',
  'requests',
  'quotations',
  'builder',
  'vendors',
  'chat',
  'users',
  'customer-activity',
  'services',
  'slides',
  'offers',
  'adventure-bookings',
  'adventure',
  'staff-roles'
];

function hasRoleAccess(roleValue, permissionsValue, tabKey) {
  const role = normalizeRoleName(roleValue);
  if (!role) return false;
  if (tabKey==='payments') return ['ADMIN','SUPER_ADMIN'].includes(role);
  const perms = Array.isArray(permissionsValue)
    ? permissionsValue.filter((p) => typeof p === 'string' && p)
    : [];

  if (role === 'SUPER_ADMIN' || role === 'ADMIN' || perms.includes('*')) return true;

  if (tabKey === 'staff-roles') {
    return (
      perms.includes('rbac.manage') ||
      perms.includes('manage_roles') ||
      perms.includes('manage_staff')
    );
  }

  const hasPerm = (p) => perms.includes(p);
  const hasPrefix = (prefix) => perms.some((p) => p.startsWith(prefix));

  let allowed = false;
  switch (tabKey) {
    case 'overview':
      allowed = true;
      break;
    case 'leads':
      allowed = hasPerm('leads.view') || hasPrefix('leads.');
      break;
    case 'builder':
      allowed =
        hasPerm('requirements.create') ||
        hasPerm('requirements.view') ||
        hasPerm('quotations.create') ||
        hasPrefix('requirements.');
      break;
    case 'procurement':
      allowed =
        hasPerm('procurement.view') ||
        hasPerm('labor.view') ||
        hasPrefix('procurement.') ||
        hasPrefix('labor.');
      break;
    case 'projects':
      allowed = hasPerm('projects.view') || hasPrefix('projects.');
      break;
    case 'requests':
      allowed = hasPerm('requests.view') || hasPerm('leads.view') || hasPrefix('requests.');
      break;
    case 'direct-bookings':
      allowed = hasPerm('bookings.view');
      break;
    case 'customer-activity':
      allowed = hasPerm('activity.view') || hasPerm('leads.view');
      break;
    case 'vendors':
      allowed = hasPerm('vendors.view') || hasPrefix('vendors.');
      break;
    case 'quotations':
      allowed = hasPerm('quotations.view') || hasPrefix('quotations.');
      break;
    case 'chat':
      allowed = hasPerm('chat.view');
      break;
    case 'users':
      allowed = hasPerm('users.view');
      break;
    case 'store-settings':
      allowed =
        hasPerm('services.view') ||
        hasPerm('services.edit') ||
        hasPerm('slides.view') ||
        hasPerm('offers.view') ||
        hasPerm('adventure.view');
      break;
    case 'services':
      allowed = hasPerm('services.view') || hasPerm('services.edit');
      break;
    case 'adventure':
    case 'adventure-bookings':
      allowed = role !== 'CIVIL_ENGINEER' && hasPerm('adventure.view');
      break;
    case 'announcements':
        allowed = true;
        break;
      case 'slides':
      allowed = hasPerm('slides.view');
      break;
    case 'offers':
      allowed = hasPerm('offers.view');
      break;
    default:
      allowed = hasPerm(tabKey);
  }

  if (allowed) return true;

  if (perms.length === 0) {
    if (role === 'TELECALLER') {
      return ['overview', 'leads', 'customer-activity', 'chat', 'users'].includes(tabKey);
    }
    if (role === 'CIVIL_ENGINEER') {
      return ['overview', 'leads', 'builder', 'procurement', 'projects', 'vendors', 'quotations'].includes(tabKey);
    }
    if (role === 'PURCHASE_PERSON') {
      return ['overview', 'procurement', 'vendors', 'quotations'].includes(tabKey);
    }
  }
  return false;
}

function findInitialTab(roleValue, permissionsValue) {
  const role = normalizeRoleName(roleValue);
  if (['SUPER_ADMIN', 'ADMIN', 'TELECALLER', 'CIVIL_ENGINEER', 'PURCHASE_PERSON'].includes(role)) {
    return 'overview';
  }
  for (const tab of INITIAL_TAB_PRIORITY) {
    if (hasRoleAccess(role, permissionsValue, tab)) return tab;
  }
  return 'overview';
}

const STORE_TABS = new Set([
  'store-settings',
  'services',
  'slides',
  'offers',
  'adventure',
  'adventure-bookings',
  'direct-bookings',
  'customer-activity',
  'users'
]);

export default function AdminApp({
  currentUserRole: propUserRole,
  initialPermissions,
  initialStaff,
  onSwitchToCustomerApp,
  onLogout,
  onSwitchToVendor
}) {
  const [currentUserRole, setCurrentUserRole] = useState(() => normalizeRoleName(propUserRole));
  const [userPermissions, setUserPermissions] = useState(() =>
    Array.isArray(initialPermissions) ? initialPermissions : []
  );
  const [roleDisplayName, setRoleDisplayName] = useState(() => getRoleDisplayName(initialStaff) || '');
  const [currentUserStaff, setCurrentUserStaff] = useState(initialStaff || null);
  const [activeTab, setActiveTab] = useState(() =>
    new URLSearchParams(window.location.search).get('tab') === 'payments' && hasRoleAccess(propUserRole, initialPermissions, 'payments')
      ? 'payments' : findInitialTab(normalizeRoleName(propUserRole), initialPermissions)
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const isDedicatedMobilePanel = ['CIVIL_ENGINEER', 'TELECALLER', 'PURCHASE_PERSON'].includes(currentUserRole);
  const adminPwa = usePanelPwa({
    id: 'operations-console',
    name: 'Hipro Operations Console',
    shortName: 'Hipro Admin',
    description: 'Master operations console for Hindustan Projects.',
    themeColor: '#007AFF',
    enabled: Boolean(currentUserRole && !isDedicatedMobilePanel),
  });

  // Cross-section navigation context
  const [selectedLeadForReq, setSelectedLeadForReq] = useState(null);
  const [selectedLeadForProc, setSelectedLeadForProc] = useState(null);
  const [builderInitialRequest, setBuilderInitialRequest] = useState(null);

  // Core shared data
  const [stats, setStats] = useState(null);
  const [requests, setRequests] = useState([]);
  const [quotations, setQuotations] = useState([]);
  const [adminWorkspace, setAdminWorkspace] = useState('construction'); // 'construction' | 'adventure'
  const [vendorDomainFilter, setVendorDomainFilter] = useState('Services');
  const [vendorDomainNonce, setVendorDomainNonce] = useState(0);
  const [vendors, setVendors] = useState([]);
  const [vendorQuotesHistory, setVendorQuotesHistory] = useState([]);
  const [services, setServices] = useState([]);
  const [users, setUsers] = useState([]);
  const [slides, setSlides] = useState([]);
  const [offers, setOffers] = useState([]);
  const [entCategories, setEntCategories] = useState([]);
  const [entExperiences, setEntExperiences] = useState([]);
  const [entBookings, setEntBookings] = useState([]);
  const [directBookings, setDirectBookings] = useState([]);
  const [customerLeads, setCustomerLeads] = useState([]);
  const [activityStream, setActivityStream] = useState([]);
  const [activityMetrics, setActivityMetrics] = useState({
    totalLeads: 0,
    activeCartLeads: 0,
    totalCartValue: 0,
    topExplored: []
  });
  const [operationalCities, setOperationalCities] = useState([]);
  const [partners, setPartners] = useState([]);
  const [siteEngineers, setSiteEngineers] = useState([]);

  // Chat state
  const socketRef = useRef(null);
  const activeThreadIdRef = useRef(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [chatThreads, setChatThreads] = useState([]);
  const [activeThreadId, setActiveThreadId] = useState(null);
  const [threadMessages, setThreadMessages] = useState([]);
  const [adminReplyText, setAdminReplyText] = useState('');

  useEffect(() => {
    activeThreadIdRef.current = activeThreadId;
  }, [activeThreadId]);

  const showToastMsg = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const canAccess = (tabKey) => hasRoleAccess(currentUserRole, userPermissions, tabKey);

  // Verify staff session
  useEffect(() => {
    let isMounted = true;
    const verifySession = async () => {
      const token = localStorage.getItem('hipro_auth_token');
      if (!token) {
        clearStoredSession();
        if (onLogout) onLogout();
        else window.location.href = '/';
        return;
      }
      try {
        const res = await fetch(`${API_BASE}/api/v1/staff/me`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store'
        });
        if ([401, 403, 404].includes(res.status)) {
          clearStoredSession();
          if (onLogout) onLogout();
          else window.location.href = '/';
          return;
        }
        const data = await res.json();
        if (data.success && data.staff && isMounted) {
          const verifiedRole = getStaffRoleName(data.staff);
          if (!verifiedRole) {
            clearStoredSession();
            if (onLogout) onLogout();
            else window.location.href = '/';
            return;
          }
          const verifiedPerms = getStaffPermissions(data.staff);
          const verifiedDisplay = getRoleDisplayName(data.staff);
          setCurrentUserRole(verifiedRole);
          setRoleDisplayName(verifiedDisplay);
          setUserPermissions(verifiedPerms);
          setCurrentUserStaff(data.staff);
          setActiveTab(new URLSearchParams(window.location.search).get('tab') === 'payments' && hasRoleAccess(verifiedRole, verifiedPerms, 'payments') ? 'payments' : findInitialTab(verifiedRole, verifiedPerms));
          clearLegacyRoleCache();
          try {
            localStorage.setItem('hipro_user_role', verifiedRole);
            localStorage.setItem('hipro_user_role_display', verifiedDisplay || verifiedRole);
            localStorage.setItem('hipro_user', JSON.stringify(data.staff));
            localStorage.setItem('hipro_permissions', JSON.stringify(verifiedPerms));
          } catch (_) {}
        }
      } catch (err) {
        console.error('Session verification error:', err);
      }
    };
    verifySession();
    return () => {
      isMounted = false;
    };
  }, []);

  const getAuthHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
    return token
      ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
      : { 'Content-Type': 'application/json' };
  };

  const fetchStats = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/admin/stats`);
      const data = await res.json();
      if (data.success) setStats(data.data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchRequests = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/requests`, { headers: getAuthHeaders() });
      const data = await res.json();
      const list = Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.requests)
        ? data.requests
        : Array.isArray(data)
        ? data
        : null;
      if (data?.success && list) {
        const sorted = [...list].sort(
          (a, b) => new Date(b.created_at || b.createdAt || 0) - new Date(a.created_at || a.createdAt || 0)
        );
        setRequests(sorted);
      }
    } catch (e) {
      console.error('Fetch requests error:', e);
    }
  };

  const fetchQuotations = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/quotations`);
      const data = await res.json();
      if (data.success) setQuotations(data.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchVendors = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/vendors`, { headers: getAuthHeaders() });
      const data = await res.json();
      if (data.success && Array.isArray(data.vendors)) setVendors(data.vendors);
      const qRes = await fetch(`${API_BASE}/api/v1/vendors/quotes`, { headers: getAuthHeaders() });
      const qData = await qRes.json();
      if (qData.success && Array.isArray(qData.quotes)) setVendorQuotesHistory(qData.quotes);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchServices = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/services`);
      const data = await res.json();
      if (data.success) setServices(data.services || []);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/admin/users`);
      const data = await res.json();
      if (data.success) setUsers(data.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSlides = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/slides/admin`);
      const data = await res.json();
      if (data.success) setSlides(data.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchOffers = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/offers/admin`);
      const data = await res.json();
      if (data.success) setOffers(data.offers || []);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchDirectBookings = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/direct-bookings`);
      const data = await res.json();
      if (data.success) setDirectBookings(data.bookings || []);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchCustomerActivity = async () => {
    try {
      const [leadsRes, streamRes] = await Promise.all([
        fetch(`${API_BASE}/api/v1/activity/admin/leads`),
        fetch(`${API_BASE}/api/v1/activity/admin/stream?limit=100`)
      ]);
      const [leadsData, streamData] = await Promise.all([leadsRes.json(), streamRes.json()]);
      if (leadsData.success) {
        setCustomerLeads(leadsData.leads || []);
        if (leadsData.metrics) setActivityMetrics(leadsData.metrics);
      }
      if (streamData.success) setActivityStream(streamData.activities || []);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchEntData = async () => {
    try {
      const [catR, expR, bookR] = await Promise.all([
        fetch(`${API_BASE}/api/v1/ent/categories`),
        fetch(`${API_BASE}/api/v1/ent/admin/experiences`),
        fetch(`${API_BASE}/api/v1/ent/admin/bookings`)
      ]);
      const [catD, expD, bookD] = await Promise.all([catR.json(), expR.json(), bookR.json()]);
      if (catD.success && catD.data) setEntCategories(catD.data);
      if (expD.success && expD.data) setEntExperiences(expD.data);
      if (bookD.success && Array.isArray(bookD.bookings)) setEntBookings(bookD.bookings);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchOperationalCities = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/cities?all=true`);
      const data = await res.json();
      if (data.success && Array.isArray(data.cities)) setOperationalCities(data.cities);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchPartners = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/services/partners`);
      const data = await res.json();
      if (data.success && Array.isArray(data.partners)) setPartners(data.partners);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSiteEngineers = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/staff/engineers`, { headers: getAuthHeaders() });
      const data = await res.json();
      if (data.success && Array.isArray(data.engineers)) setSiteEngineers(data.engineers);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchThreadMessages = async (threadId) => {
    if (!threadId) return;
    try {
      const res = await fetch(`${API_BASE}/api/v1/chat/threads/${threadId}/messages`);
      const data = await res.json();
      if (data.success && data.data) setThreadMessages(data.data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchChatThreads = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/chat/threads`);
      const data = await res.json();
      if (data.success && data.data) {
        setChatThreads(data.data);
        if (!activeThreadIdRef.current && data.data.length > 0) {
          setActiveThreadId(data.data[0].id);
          fetchThreadMessages(data.data[0].id);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchAllData = async (showFeedback = false, roleOverride = null) => {
    const role = roleOverride || currentUserRole;
    if (!role) return;
    setIsSyncing(true);
    try {
      if (role === 'CIVIL_ENGINEER') {
        await Promise.all([
          fetchRequests(),
          fetchVendors(),
          fetchQuotations()
        ]);
      } else if (role === 'TELECALLER') {
        await Promise.all([
          fetchCustomerActivity(),
          fetchChatThreads(),
          fetchDirectBookings()
        ]);
      } else if (role === 'PURCHASE_PERSON') {
        await Promise.all([
          fetchVendors(),
          fetchQuotations()
        ]);
      } else {
        await Promise.all([
          fetchStats(),
          fetchRequests(),
          fetchQuotations(),
          fetchVendors(),
          fetchServices(),
          fetchUsers(),
          fetchSlides(),
          fetchOffers(),
          fetchChatThreads(),
          fetchDirectBookings(),
          fetchCustomerActivity(),
          fetchEntData(),
          fetchOperationalCities(),
          fetchPartners(),
          fetchSiteEngineers()
        ]);
      }
      if (showFeedback) showToastMsg('Data synced', 'success');
    } catch {
      if (showFeedback) showToastMsg('Failed to sync with API', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  // Initial load + 15s background polling once staff role is verified
  useEffect(() => {
    if (!currentUserRole) return;
    fetchAllData(false, currentUserRole);
    const interval = setInterval(() => {
      if (!['CIVIL_ENGINEER', 'TELECALLER', 'PURCHASE_PERSON'].includes(currentUserRole)) {
        fetchStats();
      }
      if (!['TELECALLER', 'PURCHASE_PERSON'].includes(currentUserRole)) {
        fetchRequests();
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [currentUserRole]);

  // Real-Time Socket.IO
  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
    const socket = io(getSocketUrl(), {
      transports: ['polling', 'websocket'],
      auth: { token }
    });
    socketRef.current = socket;

    for (const event of ['connect','requirements_created','rfq_changed','rfq_quoted','requirement_vendor_assigned']) {
      socket.on(event, (payload) => window.dispatchEvent(new CustomEvent('hipro:procurement', {
        detail: { event, requirementId: payload?.requirementId }
      })));
    }
    socket.on('connect', () => {
      setSocketConnected(true);
      socket.emit('join_admin_room');
      if (activeThreadIdRef.current) socket.emit('join_thread', activeThreadIdRef.current);
    });
    socket.on('disconnect', () => setSocketConnected(false));
    socket.on('connect_error', () => setSocketConnected(false));

    socket.on('thread_updated', (payload) => {
      if (payload?.thread) {
        setChatThreads((prev) => prev.map((t) => (t.id === payload.thread.id ? payload.thread : t)));
      }
      if (activeThreadIdRef.current && payload?.thread?.id === activeThreadIdRef.current) {
        fetchThreadMessages(activeThreadIdRef.current);
      }
    });

    socket.on('new_message', (msg) => {
      const currId = activeThreadIdRef.current;
      setThreadMessages((prev) => {
        if (currId && msg.threadId !== currId) return prev;
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
      setChatThreads((prev) =>
        prev.map((t) =>
          t.id === msg.threadId
            ? {
                ...t,
                lastMessage: msg.text,
                lastMessageTime: msg.createdAt,
                unreadCountAdmin: t.id !== currId ? (t.unreadCountAdmin || 0) + 1 : 0
              }
            : t
        )
      );
    });

    socket.on('new_direct_booking', (payload) => {
      fetchDirectBookings();
      if (payload?.message) showToastMsg(payload.message, 'success');
    });
    socket.on('direct_booking_updated', () => fetchDirectBookings());
    socket.on('customer_activity_event', (act) => {
      setActivityStream((prev) => [act, ...prev.slice(0, 99)]);
      fetchCustomerActivity();
    });
    socket.on('new_request', (newReq) => {
      if (!newReq?.id) return;
      setRequests((prev) => [newReq, ...prev.filter((r) => r.id !== newReq.id)]);
      fetchStats();
      showToastMsg(`New Request: ${newReq.requestNumber || ''}`, 'info');
    });
    socket.on('request_updated', (updatedReq) => {
      if (!updatedReq?.id) return;
      setRequests((prev) => prev.map((r) => (r.id === updatedReq.id ? { ...r, ...updatedReq } : r)));
      fetchStats();
    });
    socket.on('request_status_updated', () => {
      fetchRequests();
      fetchStats();
    });
    socket.on('vendor_synced', () => {
      fetchVendors();
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (activeTab === 'vendors') {
      fetchVendors();
    }
  }, [activeTab]);

  const switchWorkspace = (nextWorkspace) => {
    const isCivilEng = currentUserRole === 'CIVIL_ENGINEER';
    const mode = !isCivilEng && nextWorkspace === 'adventure' ? 'adventure' : 'construction';
    if (isCivilEng && nextWorkspace === 'adventure') {
      showToastMsg?.('Site Engineers work exclusively in the Construction category.', 'info');
    }
    setAdminWorkspace(mode);
    if (mode === 'adventure') {
      setVendorDomainFilter('Adventure');
      setVendorDomainNonce((n) => n + 1);
      if (!['adventure-bookings', 'adventure', 'vendors', 'users', 'staff-roles'].includes(activeTab)) {
        setActiveTab(canAccess('adventure') ? 'adventure-bookings' : 'vendors');
      }
    } else {
      setVendorDomainFilter('Services');
      setVendorDomainNonce((n) => n + 1);
      if (['adventure-bookings', 'adventure'].includes(activeTab)) {
        setActiveTab('overview');
      }
    }
    setSidebarOpen(false);
  };

  const handleNavigateTo = (tabKey, context = {}) => {
    const isCivilEng = currentUserRole === 'CIVIL_ENGINEER';
    if (tabKey === 'adventure' || tabKey === 'adventure-bookings') {
      if (isCivilEng) {
        setAdminWorkspace('construction');
        setVendorDomainFilter('Services');
        setActiveTab('overview');
        setSidebarOpen(false);
        return;
      }
      setAdminWorkspace('adventure');
      setVendorDomainFilter('Adventure');
    } else if (tabKey !== 'vendors' && tabKey !== 'users' && tabKey !== 'staff-roles') {
      setAdminWorkspace('construction');
      setVendorDomainFilter('Services');
    }
    if (context?.request) {
      if (tabKey === 'builder') setBuilderInitialRequest(context.request);
      if (tabKey === 'chat') handleOpenChatWithCustomer(context.request.user || {}, context.request.user?.phoneNumber || context.request.customerPhone, context.request);
    }
    if (context?.lead) {
      if (tabKey === 'procurement') setSelectedLeadForProc(context.lead);
      if (tabKey === 'builder') setSelectedLeadForReq(context.lead);
    }
    setActiveTab(tabKey);
    setSidebarOpen(false);
  };

  const handleOpenChatWithCustomer = (user, phone, req = null) => {
    const cleanPhone = (phone || user?.phoneNumber || '').replace(/\D/g, '');
    let target = chatThreads.find((t) => {
      if (req && t.requestNumber && t.requestNumber === req.requestNumber) return true;
      const tPhone = (t.customerPhone || '').replace(/\D/g, '');
      return cleanPhone && tPhone && (cleanPhone.includes(tPhone) || tPhone.includes(cleanPhone));
    });
    const threadId = target ? target.id : `thread_user_${cleanPhone || Date.now()}`;
    if (!target) {
      target = {
        id: threadId,
        customerName: user?.name || req?.customerName || 'Customer',
        customerPhone: phone || user?.phoneNumber || req?.customerPhone || '',
        contextType: req ? 'REQUEST' : 'GENERAL',
        requestNumber: req?.requestNumber || '',
        lastMessage: 'Chat initiated',
        lastMessageTime: new Date().toISOString(),
        unreadCountAdmin: 0
      };
      setChatThreads((prev) => [target, ...prev.filter((t) => t.id !== threadId)]);
    }
    setActiveThreadId(threadId);
    if (socketRef.current?.connected) socketRef.current.emit('join_thread', threadId);
    fetchThreadMessages(threadId);
    setActiveTab('chat');
    setSidebarOpen(false);
  };

  const unreadChatCount = chatThreads.reduce((s, t) => s + (t.unreadCountAdmin || 0), 0);
  const constructionVendorsList = vendors.filter((v) => !String(v?.category || '').toLowerCase().includes('adventure'));
  const adventureVendorsList = vendors.filter((v) => String(v?.category || '').toLowerCase().includes('adventure'));
  const constructionVendorCount = constructionVendorsList.length;
  const adventureVendorCount = adventureVendorsList.length;

  const navGroups = adminWorkspace === 'adventure'
    ? [
        {
          label: 'Adventure',
          items: [
            { id: 'adventure-bookings', label: 'Adventure Bookings', icon: Ticket, badge: entBookings.length || null },
            { id: 'adventure', label: 'Activities', icon: Compass, badge: entExperiences.length || null },
            { id: 'vendors', key: 'vendors-adventure', label: 'Operators & KYC', icon: Users, badge: adventureVendorCount || null, domainFilter: 'Adventure' },
          ]
        },
        {
          label: 'Customers & Admin',
          items: [
            { id: 'users', label: 'Customers', icon: Users, badge: users.length || null },
            { id: 'staff-roles', label: 'Staff & Roles', icon: ShieldCheck }
          ]
        }
      ]
    : [
        {
          label: 'Service Operations',
          items: [
            { id: 'overview', label: 'Overview', icon: LayoutDashboard },
            { id: 'direct-bookings', label: 'Quick / Instant Bookings', icon: Zap, badge: directBookings.length || null },
            { id: 'requests', label: 'Inspection Requests', icon: ClipboardList, badge: requests.length },
            { id: 'procurement', label: 'Purchaser & RFQs', icon: Package },
            { id: 'quotations', label: 'Quotations & BOQ', icon: Receipt, badge: quotations.length },
            { id: 'payments', label: 'Payment Management', icon: Receipt },
            { id: 'vendors', key: 'vendors-construction', label: 'Vendors & KYC', icon: Users, badge: constructionVendorCount, domainFilter: 'Services' },
          ]
        },
        {
          label: 'Customers',
          items: [
            { id: 'chat', label: 'Live Chat', icon: MessageCircle, badge: unreadChatCount || null },
            { id: 'users', label: 'Customers', icon: Users, badge: users.length || null },
            { id: 'customer-activity', label: 'Carts & Activity', icon: Activity }
          ]
        },
        {
          label: 'App & Settings',
          items: [
            { id: 'services', label: 'Services', icon: Wrench },
            { id: 'slides', label: 'Slides', icon: Sparkles },
            { id: 'announcements', label: 'Notices', icon: Bell },
            { id: 'offers', label: 'Offers', icon: Tag },
            { id: 'staff-roles', label: 'Staff & Roles', icon: ShieldCheck }
          ]
        }
      ];

  if (!currentUserRole) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-slate-600 text-xs font-medium">
          <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
          <span>Loading your workspace...</span>
        </div>
      </div>
    );
  }

  if (currentUserRole === 'CIVIL_ENGINEER') {
    return (
      <div className="hipro-admin-panel apple-theme">      <SiteEngineerPanel
        API_BASE={API_BASE}
        currentUserStaff={currentUserStaff}
        requests={requests.filter((r) => !isAdventureItem(r))}
        vendors={vendors.filter((v) => !isAdventureVendor(v))}
        quotations={quotations}
        onLogout={onLogout}
        showToastMsg={showToastMsg}
        toast={toast}
        refreshRequests={fetchRequests}
      />
      </div>    );
  }

  if (currentUserRole === 'TELECALLER') {
    return (
      <div className="hipro-admin-panel apple-theme">      <TelecallerPanel
        API_BASE={API_BASE}
        currentUserStaff={currentUserStaff}
        userPermissions={userPermissions}
        customerLeads={customerLeads}
        activityMetrics={activityMetrics}
        chatThreads={chatThreads}
        activeThreadId={activeThreadId}
        threadMessages={threadMessages}
        adminReplyText={adminReplyText}
        socketConnected={socketConnected}
        socketRef={socketRef}
        directBookings={directBookings}
        setChatThreads={setChatThreads}
        setActiveThreadId={setActiveThreadId}
        setThreadMessages={setThreadMessages}
        setAdminReplyText={setAdminReplyText}
        onOpenChatWithCustomer={handleOpenChatWithCustomer}
        onLogout={onLogout}
        showToastMsg={showToastMsg}
        toast={toast}
        fetchAllData={fetchAllData}
      />
      </div>    );
  }

  if (currentUserRole === 'PURCHASE_PERSON') {
    return (
      <div className="hipro-admin-panel apple-theme">      <PurchaserPanel
        API_BASE={API_BASE}
        currentUserStaff={currentUserStaff}
        vendors={vendors.filter((v) => !isAdventureVendor(v))}
        quotations={quotations}
        onLogout={onLogout}
        showToastMsg={showToastMsg}
        toast={toast}
        fetchVendors={fetchVendors}
        fetchQuotations={fetchQuotations}
      />
      </div>    );
  }

  return (
    <div className="hipro-admin-panel apple-theme min-h-screen flex bg-slate-50 text-slate-900 text-sm">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0`}
      >
        <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200">
          <div>
            <div className="font-bold text-lg tracking-tight text-slate-900 leading-none">HIPRO</div>
            <div className="text-sm text-slate-500 mt-0.5">
              {ROLE_SUBTITLES[currentUserRole] || 'Admin Panel'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="md:hidden p-1 text-slate-500 hover:text-slate-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Top Category Workspace Switcher */}
        <div className="px-2.5 pt-3 pb-1 border-b border-slate-100">
          {currentUserRole === 'CIVIL_ENGINEER' ? (
            <div className="px-3 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold flex items-center justify-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span>Construction Desk</span>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => switchWorkspace('construction')}
              className={`px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                adminWorkspace === 'construction'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span>Construction</span>
            </button>
            <button
              type="button"
              onClick={() => switchWorkspace('adventure')}
              className={`px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                adminWorkspace === 'adventure'
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span>Adventure</span>
            </button>
            </div>
          )}
        </div>

        <nav className="flex-1 px-2.5 py-3 space-y-4 overflow-y-auto">
          {navGroups.map((group) => {
            const visible = group.items.filter((it) => canAccess(it.id));
            if (visible.length === 0) return null;
            return (
              <div key={group.label} className="space-y-0.5">
                <div className="px-2.5 pb-1 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  {group.label}
                </div>
                {visible.map((item) => {
                  const Icon = item.icon;
                  const active = item.domainFilter
                    ? (activeTab === 'vendors' && vendorDomainFilter === item.domainFilter)
                    : activeTab === item.id;
                  return (
                    <button
                      key={item.key || item.id}
                      type="button"
                      onClick={() => {
                        if (item.domainFilter) {
                          setVendorDomainFilter(item.domainFilter);
                          setVendorDomainNonce((n) => n + 1);
                        }
                        setActiveTab(item.id);
                        setSidebarOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                        active
                          ? (adminWorkspace === 'adventure' ? 'bg-[#0F766E] text-white shadow-xs' : 'bg-blue-600 text-white shadow-xs')
                          : (adminWorkspace === 'adventure' ? 'text-slate-600 hover:bg-teal-50 hover:text-[#0F766E]' : 'text-slate-600 hover:bg-blue-50 hover:text-blue-700')
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && item.badge !== null && item.badge > 0 && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-xs ${
                            active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 space-y-2 text-sm">
          <div className="px-2 py-1.5 bg-slate-50 rounded-lg border border-slate-200">
            <div className="font-semibold text-slate-800 truncate">
              {currentUserStaff?.name || 'Admin'}
            </div>
            <div className="text-slate-500 truncate">{roleDisplayName || currentUserRole}</div>
          </div>
          <div className="flex items-center gap-1.5">
            {onSwitchToVendor && (
              <button
                type="button"
                onClick={onSwitchToVendor}
                className="flex-1 px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 font-medium"
              >
                Vendor View
              </button>
            )}
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 bg-red-50 border border-red-200 rounded-lg text-red-700 hover:bg-red-100 font-medium"
              >
                <LogOut className="w-3.5 h-3.5" /> Logout
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 md:ml-64 flex flex-col min-w-0">
        <PwaOfflineBanner isOnline={adminPwa.isOnline} />
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base font-semibold text-slate-900">
              {TAB_TITLES[activeTab] || 'Admin Panel'}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <PwaInstallButton pwa={adminPwa} panelName="Operations Console" />
            <button
              type="button"
              onClick={() => fetchAllData(true)}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Sync</span>
            </button>

            {onSwitchToCustomerApp && (
              <button
                type="button"
                onClick={onSwitchToCustomerApp}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Customer App</span>
              </button>
            )}

            {adminWorkspace === 'construction' && canAccess('builder') && (
              <button
                type="button"
                onClick={() => {
                  setBuilderInitialRequest(null);
                  setActiveTab('builder');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>New Quote</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1680px] w-full mx-auto">
          {activeTab === 'payments' && canAccess('payments') && <PaymentManagement api={API_BASE}/>}
          {activeTab === 'overview' && (
            <OverviewSection
              API_BASE={API_BASE}
              requests={currentUserRole === 'CIVIL_ENGINEER' ? requests.filter((r) => !isAdventureItem(r)) : requests}
              quotations={quotations}
              vendors={constructionVendorsList}
              stats={stats}
              users={users}
              directBookings={directBookings}
              customerLeads={customerLeads}
              chatThreads={chatThreads}
              operationalCities={operationalCities}
              partners={partners}
              siteEngineers={siteEngineers}
              activityMetrics={activityMetrics}
              currentUserRole={currentUserRole}
              currentUserStaff={currentUserStaff}
              onOpenRequestDetail={(req) => handleNavigateTo('requests', { request: req })}
              onOpenVendorDetail={() => setActiveTab('vendors')}
              onOpenChatWithCustomer={handleOpenChatWithCustomer}
              onNavigateTo={handleNavigateTo}
              onStartQuote={(req) => {
                setBuilderInitialRequest(req);
                setActiveTab('builder');
              }}
              onSetSelectedLeadForReq={setSelectedLeadForReq}
              onSetSelectedLeadForProc={setSelectedLeadForProc}
              onRefresh={fetchAllData}
              fetchAllData={fetchAllData}
              showToastMsg={showToastMsg}
            />
          )}

          {activeTab === 'leads' && (
            <LeadsPipelineView
              API_BASE={API_BASE}
              currentUserRole={currentUserRole}
              userPermissions={userPermissions}
              showToastMsg={showToastMsg}
              onOpenRequirementBuilder={(lead) => {
                setSelectedLeadForReq(lead);
                setActiveTab('builder');
              }}
              onOpenProcurement={(lead) => {
                setSelectedLeadForProc(lead);
                setActiveTab('procurement');
              }}
            />
          )}

          {activeTab === 'procurement' && (
            <ProcurementRFQView
              selectedLead={selectedLeadForProc}
              currentUserRole={currentUserRole}
              showToastMsg={showToastMsg}
              onBack={() => setActiveTab('requests')}
              onVendorsAssigned={() => {
                fetchRequests();
                setActiveTab('requests');
              }}
            />
          )}

          {activeTab === 'projects' && <ProjectsExecutionView currentUserRole={currentUserRole} />}

          {activeTab === 'staff-roles' && <StaffRoleManagerView />}

          {activeTab === 'requests' && (
            <RequestsSection
              API_BASE={API_BASE}
              requests={currentUserRole === 'CIVIL_ENGINEER' ? requests.filter((r) => !isAdventureItem(r)) : requests}
              quotations={quotations}
              vendors={constructionVendorsList}
              operationalCities={operationalCities}
              partners={partners}
              siteEngineers={siteEngineers}
              currentUserRole={currentUserRole}
              showToastMsg={showToastMsg}
              fetchRequests={fetchRequests}
              fetchStats={fetchStats}
              onNavigateTo={handleNavigateTo}
              onStartQuote={(req) => {
                setBuilderInitialRequest(req);
                setActiveTab('builder');
              }}
              onOpenChat={(req) =>
                handleOpenChatWithCustomer(
                  req.user || { name: req.customerName },
                  req.user?.phoneNumber || req.customerPhone,
                  req
                )
              }
            />
          )}

          {activeTab === 'quotations' && (
            <QuotationsSection
              API_BASE={API_BASE}
              quotations={quotations}
              requests={requests}
              vendors={constructionVendorsList}
              vendorQuotesHistory={vendorQuotesHistory}
              currentUserRole={currentUserRole}
              showToastMsg={showToastMsg}
              fetchQuotations={fetchQuotations}
              fetchRequests={fetchRequests}
              fetchStats={fetchStats}
              onNavigateTo={handleNavigateTo}
              onOpenChat={(quote) =>
                handleOpenChatWithCustomer(
                  quote.request?.user || {},
                  quote.request?.user?.phoneNumber,
                  quote.request
                )
              }
            />
          )}

          {activeTab === 'vendors' && (
            <VendorsSection
              API_BASE={API_BASE}
              vendors={currentUserRole === 'CIVIL_ENGINEER' ? vendors.filter((v) => !isAdventureVendor(v)) : vendors}
              requests={currentUserRole === 'CIVIL_ENGINEER' ? requests.filter((r) => !isAdventureItem(r)) : requests}
              vendorQuotesHistory={vendorQuotesHistory}
              operationalCities={operationalCities}
              currentUserRole={currentUserRole}
              showToastMsg={showToastMsg}
              fetchVendors={fetchVendors}
              onNavigateTo={handleNavigateTo}
              initialCategoryFilter={currentUserRole === 'CIVIL_ENGINEER' ? 'Services' : vendorDomainFilter}
              categoryFilterNonce={vendorDomainNonce}
              domainScope={currentUserRole === 'CIVIL_ENGINEER' ? 'Services' : (adminWorkspace === 'adventure' ? 'Adventure' : 'Services')}
            />
          )}

          {activeTab === 'builder' && (
            <BuilderSection
              API_BASE={API_BASE}
              requests={requests}
              currentUserRole={currentUserRole}
              selectedLeadForReq={selectedLeadForReq}
              initialRequest={builderInitialRequest}
              onClearLead={() => setSelectedLeadForReq(null)}
              onRequirementCreated={(lead) => {
                setSelectedLeadForProc(lead);
                setActiveTab('procurement');
              }}
              onNavigateTo={handleNavigateTo}
              fetchAllData={fetchAllData}
              showToastMsg={showToastMsg}
            />
          )}

          {activeTab === 'chat' && (
            <ChatSection
              API_BASE={API_BASE}
              chatThreads={chatThreads}
              activeThreadId={activeThreadId}
              threadMessages={threadMessages}
              adminReplyText={adminReplyText}
              socketConnected={socketConnected}
              socketRef={socketRef}
              currentUserRole={currentUserRole}
              directBookings={directBookings}
              showToastMsg={showToastMsg}
              setChatThreads={setChatThreads}
              setActiveThreadId={setActiveThreadId}
              setThreadMessages={setThreadMessages}
              setAdminReplyText={setAdminReplyText}
              onNavigateTo={handleNavigateTo}
            />
          )}

          {activeTab === 'announcements' && (
            <AnnouncementsSection API_BASE={API_BASE} showToastMsg={showToastMsg} />
          )}

          {STORE_TABS.has(activeTab) && (
            <StoreSettingsSection
              API_BASE={API_BASE}
              initialTab={activeTab}
              workspace={adminWorkspace}
              vendors={vendors}
              services={services}
              slides={slides}
              offers={offers}
              entCategories={entCategories}
              entExperiences={entExperiences}
              entBookings={entBookings}
              directBookings={directBookings}
              users={users}
              customerLeads={customerLeads}
              activityStream={activityStream}
              currentUserRole={currentUserRole}
              showToastMsg={showToastMsg}
              fetchAllData={fetchAllData}
              onNavigateTo={handleNavigateTo}
              onOpenChat={handleOpenChatWithCustomer}
            />
          )}
        </main>
      </div>

      {/* Minimal Toast */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm bg-white border border-slate-200 rounded-xl shadow-lg px-4 py-3 flex items-start gap-2.5">
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          )}
          <div className="flex-1 text-xs text-slate-700 font-medium">{toast.message}</div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
