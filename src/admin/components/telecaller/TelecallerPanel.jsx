import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  ExternalLink,
  HardHat,
  Home,
  LogOut,
  MapPin,
  MessageCircle,
  Phone,
  PhoneCall,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  User,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import ChatSection from '../sections/ChatSection.jsx';
import { isAdventureItem } from '../../utils/domainScope.js';
import { usePanelPwa } from '../../utils/panelPwa.js';
import { PwaInstallButton, PwaOfflineBanner, PwaStatusCard } from '../ui/PwaControls.jsx';

const LEAD_STATUS_META = {
  NEW: { label: 'New Lead', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  CONTACTED: { label: 'Contacted', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  VERIFIED: { label: 'Verified & Qualified', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  SITE_VISIT_SCHEDULED: { label: 'Visit Scheduled', badge: 'bg-purple-50 text-purple-700 border-purple-200' },
  SITE_VISITED: { label: 'Site Visited', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  REQUIREMENTS_CREATED: { label: 'BOQ Ready', badge: 'bg-teal-50 text-teal-700 border-teal-200' },
  PROCUREMENT_IN_PROGRESS: { label: 'Procurement', badge: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
  QUOTATIONS_RECEIVED: { label: 'Quotes In', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
  VENDORS_ASSIGNED: { label: 'Vendors Ready', badge: 'bg-green-50 text-green-700 border-green-200' },
  PROJECT_STARTED: { label: 'Project Started', badge: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  IN_PROGRESS: { label: 'Work In Progress', badge: 'bg-orange-50 text-orange-700 border-orange-200' },
  COMPLETED: { label: 'Completed', badge: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  REJECTED: { label: 'Rejected', badge: 'bg-slate-100 text-slate-600 border-slate-200' },
};

const VISIT_TIME_SLOTS = [
  'Morning (09:00 AM - 12:00 PM)',
  'Morning (10:00 AM - 01:00 PM)',
  'Afternoon (12:00 PM - 04:00 PM)',
  'Afternoon (02:00 PM - 05:00 PM)',
  'Evening (04:00 PM - 07:00 PM)',
];

const REJECT_REASONS = [
  'Customer not interested',
  'Invalid or unreachable phone number',
  'Out of service area',
  'Duplicate lead',
  'Customer budget mismatch',
];

const getAuthHeaders = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
  return token
    ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
    : { 'Content-Type': 'application/json' };
};

const formatPhoneHref = (phone) => `tel:${String(phone || '').replace(/\s+/g, '')}`;
const formatWaHref = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '').slice(-10);
  return digits.length === 10 ? `https://wa.me/91${digits}` : null;
};
const formatMapHref = (item) => {
  if (item?.latitude && item?.longitude) {
    return `https://maps.google.com/?q=${item.latitude},${item.longitude}`;
  }
  const addr = [item?.location, item?.customerAddress, item?.city].filter(Boolean).join(', ');
  return addr ? `https://maps.google.com/?q=${encodeURIComponent(addr)}` : null;
};
const isVideoUrl = (u) => Boolean(u && /\.(mp4|webm|ogg|mov)$/i.test(String(u)));

export default function TelecallerPanel({
  API_BASE,
  currentUserStaff,
  userPermissions = [],
  customerLeads = [],
  activityMetrics = {},
  chatThreads = [],
  activeThreadId = null,
  threadMessages = [],
  adminReplyText = '',
  socketConnected = false,
  socketRef,
  directBookings = [],
  setChatThreads,
  setActiveThreadId,
  setThreadMessages,
  setAdminReplyText,
  onOpenChatWithCustomer,
  onLogout,
  showToastMsg,
  toast,
  fetchAllData,
}) {
  const [screen, setScreen] = useState('home'); // 'home' | 'leads' | 'carts' | 'chat' | 'profile'
  const [leadFilter, setLeadFilter] = useState('ALL'); // 'ALL' | 'NEW' | 'CONTACTED' | 'VERIFIED' | 'REJECTED'
  const [searchQuery, setSearchQuery] = useState('');
  const [cartSearch, setCartSearch] = useState('');

  const [leads, setLeads] = useState([]);
  const [countsByStatus, setCountsByStatus] = useState({});
  const [engineers, setEngineers] = useState([]);
  const [loadingLeads, setLoadingLeads] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  const [selectedLead, setSelectedLead] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);

  // Action Modals
  const [verifyLeadModal, setVerifyLeadModal] = useState(null);
  const [verifyNotes, setVerifyNotes] = useState('');
  const [verifyDate, setVerifyDate] = useState('');
  const [verifyTime, setVerifyTime] = useState('Morning (10:00 AM - 01:00 PM)');

  const [contactModalLead, setContactModalLead] = useState(null);
  const [contactNotes, setContactNotes] = useState('');

  const [rejectModalLead, setRejectModalLead] = useState(null);
  const [rejectReason, setRejectReason] = useState(REJECT_REASONS[0]);

  const [assignModalLead, setAssignModalLead] = useState(null);
  const [assignEngineerId, setAssignEngineerId] = useState('');
  const [assignDate, setAssignDate] = useState('');
  const [assignTime, setAssignTime] = useState('Morning (10:00 AM - 01:00 PM)');
  const [assignNotes, setAssignNotes] = useState('');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    customerName: '',
    customerPhone: '',
    customerAddress: '',
    city: 'Bhilwara',
    serviceName: 'Waterproofing & Leakage',
    subServiceName: '',
    issueDescription: '',
    preferredDate: '',
    preferredTime: 'Morning (10:00 AM - 01:00 PM)',
  });

  const [submitting, setSubmitting] = useState(false);
  const todayIso = new Date().toISOString().split('T')[0];

  const notify = (msg, type = 'info') => {
    if (showToastMsg) showToastMsg(msg, type);
  };

  const fetchLeads = async () => {
    setLoadingLeads(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/leads?limit=100`, {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        setLeads(Array.isArray(data.leads) ? data.leads : []);
        setCountsByStatus(data.countsByStatus || {});
      }
    } catch (err) {
      console.error('Telecaller fetch leads error:', err);
    } finally {
      setLoadingLeads(false);
    }
  };

  const canAssignEngineer = userPermissions.includes('*') || userPermissions.includes('leads.assign');
  const canFetchStaff = userPermissions.includes('*') || userPermissions.includes('rbac.manage');

  const fetchEngineers = async () => {
    if (!canFetchStaff) return;
    try {
      const res = await fetch(`${API_BASE}/api/v1/staff`, { headers: getAuthHeaders() });
      const data = await res.json();
      if (data.success && Array.isArray(data.staff)) {
        const engs = data.staff.filter(
          (s) => s.isActive !== false && ['CIVIL_ENGINEER', 'SUPER_ADMIN'].includes(s.role?.name)
        );
        setEngineers(engs);
        if (engs.length > 0 && !assignEngineerId) setAssignEngineerId(engs[0].id);
      }
    } catch (err) {
      console.error('Fetch engineers error:', err);
    }
  };

  const syncAll = async (showFeedback = false) => {
    setIsSyncing(true);
    await Promise.all([
      fetchLeads(),
      fetchEngineers(),
      fetchAllData ? fetchAllData(false) : Promise.resolve(),
    ]);
    setIsSyncing(false);
    if (showFeedback) notify('Call desk synced', 'success');
  };

  useEffect(() => {
    fetchLeads();
    fetchEngineers();
  }, []);

  const newLeads = useMemo(() => leads.filter((l) => l.status === 'NEW'), [leads]);
  const contactedLeads = useMemo(() => leads.filter((l) => l.status === 'CONTACTED'), [leads]);
  const verifiedLeads = useMemo(
    () => leads.filter((l) => ['VERIFIED', 'SITE_VISIT_SCHEDULED'].includes(l.status)),
    [leads]
  );
  const unreadChatCount = useMemo(
    () => chatThreads.reduce((sum, t) => sum + (Number(t.unreadCountAdmin) || 0), 0),
    [chatThreads]
  );
  const activeCartExplorers = useMemo(() => {
    const q = cartSearch.trim().toLowerCase();
    const list = Array.isArray(customerLeads) ? customerLeads : [];
    const sorted = [...list].sort((a, b) => Number(Boolean(b.hasActiveCart)) - Number(Boolean(a.hasActiveCart)));
    if (!q) return sorted;
    return sorted.filter((c) =>
      [c.customerName, c.customerPhone, c.city, c.serviceName, c.subServiceName].some((f) =>
        String(f || '').toLowerCase().includes(q)
      )
    );
  }, [customerLeads, cartSearch]);

  const filteredLeads = useMemo(() => {
    let list = leads;
    if (leadFilter !== 'ALL') {
      list = list.filter((l) => l.status === leadFilter);
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((l) =>
      [l.leadNumber, l.customerName, l.customerPhone, l.serviceName, l.subServiceName, l.city, l.location]
        .some((f) => String(f || '').toLowerCase().includes(q))
    );
  }, [leads, leadFilter, searchQuery]);

  const openVerifyModal = (lead) => {
    setVerifyLeadModal(lead);
    setVerifyNotes(lead.telecallerNotes || '');
    setVerifyDate(/^\d{4}-\d{2}-\d{2}$/.test(String(lead.preferredDate || '')) ? lead.preferredDate : todayIso);
    setVerifyTime(lead.preferredTime || 'Morning (10:00 AM - 01:00 PM)');
  };

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    if (!contactModalLead) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/leads/${contactModalLead.id}/contact`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ notes: contactNotes }),
      });
      const data = await res.json();
      if (data.success) {
        notify('Marked as Contacted', 'success');
        setContactModalLead(null);
        await fetchLeads();
        if (selectedLead?.id === contactModalLead.id && data.lead) setSelectedLead(data.lead);
      } else {
        notify(data.message || 'Could not update lead', 'error');
      }
    } catch {
      notify('Network error updating call status', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    if (!verifyLeadModal) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/leads/${verifyLeadModal.id}/verify`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          telecallerNotes: verifyNotes,
          preferredDate: verifyDate,
          preferredTime: verifyTime,
        }),
      });
      const data = await res.json();
      if (data.success) {
        notify(data.message || 'Lead Verified & Qualified!', 'success');
        setVerifyLeadModal(null);
        await fetchLeads();
        if (selectedLead?.id === verifyLeadModal.id && data.lead) setSelectedLead(data.lead);
      } else {
        notify(data.message || 'Verification failed', 'error');
      }
    } catch {
      notify('Failed to verify lead', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!rejectModalLead) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/leads/${rejectModalLead.id}/reject`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ reason: rejectReason }),
      });
      const data = await res.json();
      if (data.success) {
        notify(data.message || 'Lead rejected', 'success');
        setRejectModalLead(null);
        setSelectedLead(null);
        await fetchLeads();
      } else {
        notify(data.message || 'Could not reject lead', 'error');
      }
    } catch {
      notify('Failed to reject lead', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openAssignModal = (lead) => {
    if (isAdventureItem(lead)) {
      notify('Site Engineers do not work in the Adventure category.', 'error');
      return;
    }
    setAssignModalLead(lead);
    setAssignDate(/^\d{4}-\d{2}-\d{2}$/.test(String(lead.preferredDate || '')) ? lead.preferredDate : todayIso);
    setAssignTime(lead.preferredTime || 'Morning (10:00 AM - 01:00 PM)');
    setAssignNotes('');
  };

  const handleAssignEngineerSubmit = async (e) => {
    e.preventDefault();
    if (!assignModalLead || !assignEngineerId) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/leads/${assignModalLead.id}/assign`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          engineerId: assignEngineerId,
          scheduledDate: assignDate,
          scheduledTime: assignTime,
          notes: assignNotes,
        }),
      });
      const data = await res.json();
      if (data.success) {
        notify(data.message || 'Site Engineer assigned', 'success');
        setAssignModalLead(null);
        await fetchLeads();
        if (selectedLead?.id === assignModalLead.id && data.lead) setSelectedLead(data.lead);
      } else {
        notify(data.message || 'Assignment failed', 'error');
      }
    } catch {
      notify('Failed to assign engineer', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateLeadSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/leads`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ ...createForm, source: 'MANUAL' }),
      });
      const data = await res.json();
      if (data.success) {
        notify(data.message || 'Lead added', 'success');
        setShowCreateModal(false);
        setCreateForm({
          customerName: '',
          customerPhone: '',
          customerAddress: '',
          city: 'Bhilwara',
          serviceName: 'Waterproofing & Leakage',
          subServiceName: '',
          issueDescription: '',
          preferredDate: '',
          preferredTime: 'Morning (10:00 AM - 01:00 PM)',
        });
        await fetchLeads();
        setScreen('leads');
      } else {
        notify(data.message || 'Could not create lead', 'error');
      }
    } catch {
      notify('Failed to create lead', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenChat = (user, phone, item = null) => {
    if (onOpenChatWithCustomer) {
      onOpenChatWithCustomer(user, phone, item);
    }
    setSelectedLead(null);
    setScreen('chat');
  };

  const priorityLead = newLeads[0] || contactedLeads[0] || null;
  const activeCartCount = Number(activityMetrics?.activeCartLeads) || activeCartExplorers.filter((c) => c.hasActiveCart).length;

  const pwa = usePanelPwa({
    id: 'telecaller-desk',
    name: 'Hipro Telecaller Desk',
    shortName: 'Telecaller',
    description: 'Mobile call desk for lead qualification, active carts, and customer chat.',
    themeColor: '#2563EB',
  });

  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'leads', label: 'Leads', icon: ClipboardList, badge: newLeads.length },
    { id: 'carts', label: 'Carts', icon: ShoppingCart, badge: activeCartCount },
    { id: 'chat', label: 'Chat', icon: MessageCircle, badge: unreadChatCount },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-20 md:pb-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-16 right-3 left-3 sm:left-auto sm:right-5 sm:w-80 z-50 px-3.5 py-2.5 rounded-xl border text-xs font-semibold shadow-lg ${
            toast.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-blue-600 border-blue-700 text-white'
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* Mobile-First Sticky App Bar (No Admin Sidebar) */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <PwaOfflineBanner isOnline={pwa.isOnline} />
        <div className="max-w-3xl mx-auto px-2.5 sm:px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <PhoneCall className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm text-slate-900 truncate">
                  {currentUserStaff?.name || 'Telecaller'}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold shrink-0">
                  Call Desk
                </span>
              </div>
              <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <span className={`w-1.5 h-1.5 rounded-full ${socketConnected ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                <span className="truncate">Telecaller Field Platform</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <PwaInstallButton pwa={pwa} panelName="Telecaller Desk" />
            <button
              type="button"
              onClick={() => syncAll(true)}
              disabled={isSyncing}
              aria-label="Sync leads"
              className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin text-blue-600' : ''}`} />
            </button>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                aria-label="Logout"
                className="p-2 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Tablet/Desktop Top Segmented Bar */}
        <div className="hidden md:block border-t border-slate-100 bg-slate-50/70">
          <div className="max-w-3xl mx-auto px-2.5 sm:px-4 py-1.5 grid grid-cols-5 gap-1.5">
            {navItems.map(({ id, label, icon: Icon, badge }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setSelectedLead(null);
                  setScreen(id);
                }}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  screen === id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
                {badge > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                      screen === id ? 'bg-blue-500 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-2.5 sm:px-4 pt-3 space-y-3.5">
        {/* ================= SCREEN 1: HOME ================= */}
        {screen === 'home' && (
          <div className="space-y-3.5">
            {/* 2x2 Telecaller KPIs */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setLeadFilter('NEW');
                  setScreen('leads');
                }}
                className="text-left p-3.5 rounded-2xl bg-white border border-slate-200"
              >
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>New to Call</span>
                  <PhoneCall className="w-4 h-4 text-blue-600" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{newLeads.length}</div>
                <div className="text-[11px] text-blue-700 font-medium mt-0.5">
                  {contactedLeads.length} in follow-up
                </div>
              </button>

              <button
                type="button"
                onClick={() => setScreen('carts')}
                className="text-left p-3.5 rounded-2xl bg-white border border-slate-200"
              >
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Active Carts</span>
                  <ShoppingCart className="w-4 h-4 text-amber-600" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{activeCartCount}</div>
                <div className="text-[11px] text-amber-700 font-medium mt-0.5">High intent users</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setLeadFilter('VERIFIED');
                  setScreen('leads');
                }}
                className="text-left p-3.5 rounded-2xl bg-white border border-slate-200"
              >
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Qualified</span>
                  <UserCheck className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{verifiedLeads.length}</div>
                <div className="text-[11px] text-emerald-700 font-medium mt-0.5">Ready for site visit</div>
              </button>

              <button
                type="button"
                onClick={() => setScreen('chat')}
                className="text-left p-3.5 rounded-2xl bg-white border border-slate-200"
              >
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Live Chats</span>
                  <MessageCircle className="w-4 h-4 text-indigo-600" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{chatThreads.length}</div>
                <div className="text-[11px] text-indigo-700 font-medium mt-0.5">
                  {unreadChatCount > 0 ? `${unreadChatCount} unread` : 'All caught up'}
                </div>
              </button>
            </div>

            {/* Priority Call Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-blue-700">
                  Next Priority Call
                </span>
                {priorityLead && (
                  <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                    {priorityLead.leadNumber}
                  </span>
                )}
              </div>

              {priorityLead ? (
                <>
                  <div>
                    <h3 className="font-bold text-base text-slate-900">{priorityLead.customerName}</h3>
                    <p className="text-xs text-slate-600">
                      {priorityLead.serviceName || 'General Service'}
                      {priorityLead.subServiceName ? ` • ${priorityLead.subServiceName}` : ''}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">
                        {priorityLead.location || priorityLead.city || 'Location pending'}
                      </span>
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {priorityLead.customerPhone && (
                      <a
                        href={formatPhoneHref(priorityLead.customerPhone)}
                        className="py-2.5 px-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1"
                      >
                        <PhoneCall className="w-3.5 h-3.5" /> Call
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => openVerifyModal(priorityLead)}
                      className="py-2.5 px-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Qualify
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLead(priorityLead);
                        setScreen('leads');
                      }}
                      className="py-2.5 px-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-center gap-1"
                    >
                      Details →
                    </button>
                  </div>
                </>
              ) : (
                <div className="py-6 text-center text-xs text-slate-500">
                  No new leads waiting for first call.
                </div>
              )}
            </div>

            {/* Primary Telecaller Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="p-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center justify-between transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Plus className="w-4 h-4" />
                  Add New Customer Lead
                </span>
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setLeadFilter('ALL');
                  setScreen('leads');
                }}
                className="p-3.5 rounded-2xl bg-white border border-slate-200 text-slate-800 font-semibold text-xs flex items-center justify-between"
              >
                <span className="flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-slate-500" />
                  Open Call Queue ({leads.length})
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </div>
        )}

        {/* ================= SCREEN 2: LEADS CALL QUEUE & DETAIL ================= */}
        {screen === 'leads' && !selectedLead && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, phone, lead #..."
                  className="w-full pl-9 pr-8 py-2.5 text-xs bg-white border border-slate-200 rounded-xl text-slate-800"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="px-3 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
              >
                <Plus className="w-4 h-4" /> New
              </button>
            </div>

            {/* Blue Active Filter Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {[
                { id: 'ALL', label: `All (${leads.length})` },
                { id: 'NEW', label: `New (${countsByStatus.NEW ?? newLeads.length})` },
                { id: 'CONTACTED', label: `Contacted (${countsByStatus.CONTACTED ?? contactedLeads.length})` },
                { id: 'VERIFIED', label: `Verified (${countsByStatus.VERIFIED ?? 0})` },
                { id: 'REJECTED', label: `Rejected (${countsByStatus.REJECTED ?? 0})` },
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setLeadFilter(chip.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border ${
                    leadFilter === chip.id
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {loadingLeads ? (
              <div className="py-12 text-center text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">
                Loading leads queue...
              </div>
            ) : filteredLeads.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 bg-white rounded-2xl border border-dashed border-slate-300">
                No customer leads match this filter.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredLeads.map((lead) => {
                  const meta = LEAD_STATUS_META[lead.status] || {
                    label: lead.status,
                    badge: 'bg-slate-100 text-slate-700 border-slate-200',
                  };
                  return (
                    <div
                      key={lead.id}
                      className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedLead(lead)}
                        className="w-full text-left space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-slate-700">
                            {lead.leadNumber}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.badge}`}>
                            {meta.label}
                          </span>
                        </div>
                        <div className="font-bold text-sm text-slate-900">{lead.customerName}</div>
                        <div className="text-xs text-slate-600">
                          {lead.serviceName || 'General Service'}
                          {lead.subServiceName ? ` • ${lead.subServiceName}` : ''}
                        </div>
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span className="font-mono">{lead.customerPhone}</span>
                          <span className="truncate ml-2">{lead.city || lead.location}</span>
                        </div>
                      </button>

                      {/* Quick Call / Qualify Row */}
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                        {lead.customerPhone && (
                          <a
                            href={formatPhoneHref(lead.customerPhone)}
                            className="py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1"
                          >
                            <PhoneCall className="w-3.5 h-3.5" /> Call
                          </a>
                        )}
                        {['NEW', 'CONTACTED'].includes(lead.status) ? (
                          <button
                            type="button"
                            onClick={() => openVerifyModal(lead)}
                            className="py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Verify
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedLead(lead)}
                            className="py-2 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold"
                          >
                            View
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenChat({ name: lead.customerName, phoneNumber: lead.customerPhone }, lead.customerPhone, lead)}
                          className="py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> Chat
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* LEAD CALL & VERIFICATION DETAIL */}
        {screen === 'leads' && selectedLead && (
          <div className="space-y-3.5">
            <button
              type="button"
              onClick={() => setSelectedLead(null)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Leads Queue
            </button>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-bold text-slate-500">
                    {selectedLead.leadNumber} • {selectedLead.source}
                  </span>
                  <h2 className="text-base font-bold text-slate-900 mt-0.5">{selectedLead.customerName}</h2>
                  <p className="text-xs text-slate-600">
                    {selectedLead.serviceName || 'Service Request'}
                    {selectedLead.subServiceName ? ` • ${selectedLead.subServiceName}` : ''}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                    LEAD_STATUS_META[selectedLead.status]?.badge || 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  {LEAD_STATUS_META[selectedLead.status]?.label || selectedLead.status}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                <div className="font-mono font-bold text-slate-900">{selectedLead.customerPhone}</div>
                <div>{selectedLead.location || selectedLead.customerAddress || selectedLead.city}</div>
                <div className="text-blue-700 font-medium">
                  Preferred Slot: {selectedLead.preferredDate || 'Flexible'}
                  {selectedLead.preferredTime ? ` • ${selectedLead.preferredTime}` : ''}
                </div>
              </div>

              {selectedLead.issueDescription && (
                <div className="text-xs text-slate-700 bg-amber-50/70 border border-amber-200 rounded-xl p-3">
                  <div className="font-bold text-amber-900 mb-0.5">Customer Requirement</div>
                  <p>{selectedLead.issueDescription}</p>
                </div>
              )}

              {selectedLead.telecallerNotes && (
                <div className="text-xs text-slate-700 bg-blue-50/60 border border-blue-200 rounded-xl p-3">
                  <div className="font-bold text-blue-900 mb-0.5">Telecaller Call Notes</div>
                  <p>{selectedLead.telecallerNotes}</p>
                </div>
              )}

              {/* Contact Buttons */}
              <div className="grid grid-cols-3 gap-2">
                {selectedLead.customerPhone && (
                  <a
                    href={formatPhoneHref(selectedLead.customerPhone)}
                    className="py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <Phone className="w-3.5 h-3.5" /> Call
                  </a>
                )}
                {formatWaHref(selectedLead.customerPhone) && (
                  <a
                    href={formatWaHref(selectedLead.customerPhone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 rounded-xl bg-green-50 border border-green-200 text-green-800 text-xs font-bold flex items-center justify-center gap-1"
                  >
                    WhatsApp
                  </a>
                )}
                <button
                  type="button"
                  onClick={() =>
                    handleOpenChat(
                      { name: selectedLead.customerName, phoneNumber: selectedLead.customerPhone },
                      selectedLead.customerPhone,
                      selectedLead
                    )
                  }
                  className="py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold flex items-center justify-center gap-1"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> Chat
                </button>
              </div>

              {formatMapHref(selectedLead) && (
                <a
                  href={formatMapHref(selectedLead)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> View Customer Location on Google Maps
                </a>
              )}

              {/* Uploaded Media */}
              {Array.isArray(selectedLead.mediaUrl) && selectedLead.mediaUrl.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 text-slate-500" /> Customer Photos ({selectedLead.mediaUrl.length})
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {selectedLead.mediaUrl.map((url, idx) =>
                      isVideoUrl(url) ? (
                        <a
                          key={idx}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-20 rounded-xl bg-blue-950 text-white text-[11px] font-semibold flex items-center justify-center"
                        >
                          Video #{idx + 1}
                        </a>
                      ) : (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setPhotoPreview(url)}
                          className="h-20 rounded-xl overflow-hidden border border-slate-200"
                        >
                          <img src={url} alt={`Lead ${idx + 1}`} className="w-full h-full object-cover" />
                        </button>
                      )
                    )}
                  </div>
                </div>
              )}

              {/* Qualification Actions */}
              <div className="pt-2 space-y-2 border-t border-slate-100">
                {['NEW', 'CONTACTED'].includes(selectedLead.status) && (
                  <>
                    <button
                      type="button"
                      onClick={() => openVerifyModal(selectedLead)}
                      className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Verify & Qualify Lead
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setContactModalLead(selectedLead);
                          setContactNotes(selectedLead.telecallerNotes || '');
                        }}
                        className="py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold"
                      >
                        Log Call Note
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectModalLead(selectedLead);
                          setRejectReason(REJECT_REASONS[0]);
                        }}
                        className="py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold"
                      >
                        Reject Lead
                      </button>
                    </div>
                  </>
                )}

                {selectedLead.status === 'VERIFIED' && canAssignEngineer && engineers.length > 0 && !isAdventureItem(selectedLead) && (
                  <button
                    type="button"
                    onClick={() => openAssignModal(selectedLead)}
                    className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <HardHat className="w-4 h-4" /> Assign Site Engineer
                  </button>
                )}

                {selectedLead.assignedTo && (
                  <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-xs text-purple-900 font-semibold flex items-center gap-2">
                    <HardHat className="w-4 h-4 text-purple-700" />
                    <span>Assigned to Eng. {selectedLead.assignedTo.name}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= SCREEN 3: ACTIVE CARTS ================= */}
        {screen === 'carts' && (
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={cartSearch}
                onChange={(e) => setCartSearch(e.target.value)}
                placeholder="Search active cart customers..."
                className="w-full pl-9 pr-8 py-2.5 text-xs bg-white border border-slate-200 rounded-xl text-slate-800"
              />
              {cartSearch && (
                <button
                  type="button"
                  onClick={() => setCartSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {activeCartExplorers.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 bg-white rounded-2xl border border-dashed border-slate-300">
                No active customer carts or browsing drop-offs right now.
              </div>
            ) : (
              <div className="space-y-2.5">
                {activeCartExplorers.map((item, idx) => (
                  <div
                    key={item.id || item.customerPhone || idx}
                    className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-sm text-slate-900">
                          {item.customerName || 'Inquiring Visitor'}
                        </div>
                        <div className="text-xs text-slate-600">
                          {item.serviceName || item.subServiceName || 'Explored Service'} • {item.city || 'Regional'}
                        </div>
                      </div>
                      {item.hasActiveCart ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                          Cart ₹{Number(item.cartTotal || 0).toLocaleString('en-IN')}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 shrink-0">
                          Exploring
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                      {item.customerPhone && (
                        <a
                          href={formatPhoneHref(item.customerPhone)}
                          className="py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1"
                        >
                          <PhoneCall className="w-3.5 h-3.5" /> Call
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenChat({ name: item.customerName, phoneNumber: item.customerPhone }, item.customerPhone)}
                        className="py-2 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold flex items-center justify-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> Chat
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCreateForm((prev) => ({
                            ...prev,
                            customerName: item.customerName || '',
                            customerPhone: item.customerPhone || '',
                            city: item.city || 'Bhilwara',
                            serviceName: item.serviceName || 'Waterproofing & Leakage',
                            subServiceName: item.subServiceName || '',
                            issueDescription: item.hasActiveCart
                              ? `Follow-up on active cart worth ₹${Number(item.cartTotal || 0).toLocaleString('en-IN')}`
                              : 'Follow-up on explored service',
                          }));
                          setShowCreateModal(true);
                        }}
                        className="py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
                      >
                        + Lead
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= SCREEN 4: CUSTOMER LIVE CHAT ================= */}
        {screen === 'chat' && (
          <ChatSection
            API_BASE={API_BASE}
            chatThreads={chatThreads}
            activeThreadId={activeThreadId}
            threadMessages={threadMessages}
            adminReplyText={adminReplyText}
            socketConnected={socketConnected}
            socketRef={socketRef}
            currentUserRole="TELECALLER"
            directBookings={directBookings}
            showToastMsg={showToastMsg}
            setChatThreads={setChatThreads}
            setActiveThreadId={setActiveThreadId}
            setThreadMessages={setThreadMessages}
            setAdminReplyText={setAdminReplyText}
          />
        )}

        {/* ================= SCREEN 5: PROFILE ================= */}
        {screen === 'profile' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold text-lg">
                  {(currentUserStaff?.name || 'T').charAt(0).toUpperCase()}
                </div>
                <div>
                  <h2 className="font-bold text-base text-slate-900">
                    {currentUserStaff?.name || 'Telecaller Agent'}
                  </h2>
                  <p className="text-xs text-blue-700 font-semibold">
                    Telecaller & Lead Qualification
                  </p>
                  <p className="text-xs text-slate-500">
                    {currentUserStaff?.phone || currentUserStaff?.email || 'Verified Staff'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
                <div className="p-2 rounded-xl bg-blue-50">
                  <div className="text-lg font-bold text-blue-700">{newLeads.length}</div>
                  <div className="text-[10px] text-slate-600 font-semibold">New Leads</div>
                </div>
                <div className="p-2 rounded-xl bg-emerald-50">
                  <div className="text-lg font-bold text-emerald-700">{verifiedLeads.length}</div>
                  <div className="text-[10px] text-slate-600 font-semibold">Verified</div>
                </div>
                <div className="p-2 rounded-xl bg-amber-50">
                  <div className="text-lg font-bold text-amber-700">{activeCartCount}</div>
                  <div className="text-[10px] text-slate-600 font-semibold">Active Carts</div>
                </div>
              </div>

              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-full py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" /> Sign Out of Call Desk
                </button>
              )}
            </div>

            <PwaStatusCard pwa={pwa} panelName="Telecaller Desk" />
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 grid grid-cols-5 h-16 px-1">
        {navItems.map(({ id, label, icon: Icon, badge }) => {
          const active = screen === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSelectedLead(null);
                setScreen(id);
              }}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                active ? 'text-blue-600' : 'text-slate-500'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-blue-600 text-white text-[9px] font-bold flex items-center justify-center">
                    {badge}
                  </span>
                )}
              </div>
              <span>{label}</span>
              {active && <span className="w-6 h-0.5 rounded-full bg-blue-600 mt-0.5" />}
            </button>
          );
        })}
      </nav>

      {/* Log Call / Contacted Modal */}
      {contactModalLead && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleContactSubmit}
            className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-5 space-y-3 border border-slate-200"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">
                Log Call ({contactModalLead.leadNumber})
              </h3>
              <button type="button" onClick={() => setContactModalLead(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Call Summary / Follow-up Notes</label>
              <textarea
                rows={3}
                value={contactNotes}
                onChange={(e) => setContactNotes(e.target.value)}
                placeholder="Customer asked to call back tomorrow morning..."
                className="w-full p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setContactModalLead(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {submitting ? 'Saving...' : 'Save Note'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Verify & Qualify Modal */}
      {verifyLeadModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleVerifySubmit}
            className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-3 border border-slate-200"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">
                Verify & Qualify ({verifyLeadModal.leadNumber})
              </h3>
              <button type="button" onClick={() => setVerifyLeadModal(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Visit Date *</label>
                <input
                  type="date"
                  required
                  min={todayIso}
                  value={verifyDate}
                  onChange={(e) => setVerifyDate(e.target.value)}
                  className="w-full p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Time Slot</label>
                <select
                  value={verifyTime}
                  onChange={(e) => setVerifyTime(e.target.value)}
                  className="w-full p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
                >
                  {VISIT_TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>{slot}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Qualification Notes *</label>
              <textarea
                rows={3}
                required
                value={verifyNotes}
                onChange={(e) => setVerifyNotes(e.target.value)}
                placeholder="Verified address, issue details & readiness for site audit..."
                className="w-full p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
              />
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setVerifyLeadModal(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {submitting ? 'Saving...' : 'Verify Lead'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Assign Site Engineer Modal (Construction only) */}
      {assignModalLead && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleAssignEngineerSubmit}
            className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-3 border border-slate-200"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">
                Assign Site Engineer ({assignModalLead.leadNumber})
              </h3>
              <button type="button" onClick={() => setAssignModalLead(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Select Civil Engineer *</label>
              <select
                required
                value={assignEngineerId}
                onChange={(e) => setAssignEngineerId(e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
              >
                {engineers.map((eng) => (
                  <option key={eng.id} value={eng.id}>
                    {eng.name} ({eng.phone || eng.email})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Visit Date *</label>
                <input
                  type="date"
                  required
                  min={todayIso}
                  value={assignDate}
                  onChange={(e) => setAssignDate(e.target.value)}
                  className="w-full p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Time Slot</label>
                <select
                  value={assignTime}
                  onChange={(e) => setAssignTime(e.target.value)}
                  className="w-full p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
                >
                  {VISIT_TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>{slot}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Instructions</label>
              <textarea
                rows={2}
                value={assignNotes}
                onChange={(e) => setAssignNotes(e.target.value)}
                placeholder="Notes for engineer site inspection..."
                className="w-full p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
              />
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAssignModalLead(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {submitting ? 'Assigning...' : 'Dispatch Engineer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Lead Modal */}
      {rejectModalLead && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleRejectSubmit}
            className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-5 space-y-3 border border-slate-200"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-red-700">
                Reject Lead ({rejectModalLead.leadNumber})
              </h3>
              <button type="button" onClick={() => setRejectModalLead(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Reason *</label>
              <select
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
              >
                {REJECT_REASONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRejectModalLead(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-50"
              >
                Confirm Reject
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create New Lead Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleCreateLeadSubmit}
            className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-3 border border-slate-200 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">Create Customer Lead</h3>
              <button type="button" onClick={() => setShowCreateModal(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Name *</label>
                <input
                  type="text"
                  required
                  value={createForm.customerName}
                  onChange={(e) => setCreateForm({ ...createForm, customerName: e.target.value })}
                  className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={createForm.customerPhone}
                  onChange={(e) => setCreateForm({ ...createForm, customerPhone: e.target.value })}
                  className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Service Category *</label>
                <input
                  type="text"
                  required
                  value={createForm.serviceName}
                  onChange={(e) => setCreateForm({ ...createForm, serviceName: e.target.value })}
                  className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">City *</label>
                <input
                  type="text"
                  required
                  value={createForm.city}
                  onChange={(e) => setCreateForm({ ...createForm, city: e.target.value })}
                  className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Site Address</label>
              <input
                type="text"
                value={createForm.customerAddress}
                onChange={(e) => setCreateForm({ ...createForm, customerAddress: e.target.value })}
                className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Issue / Notes</label>
              <textarea
                rows={2}
                value={createForm.issueDescription}
                onChange={(e) => setCreateForm({ ...createForm, issueDescription: e.target.value })}
                className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
              />
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {submitting ? 'Creating...' : 'Save Lead'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Photo Lightbox */}
      {photoPreview && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setPhotoPreview(null)}
        >
          <img src={photoPreview} alt="Lead" className="max-h-[85vh] max-w-full rounded-xl object-contain" />
        </div>
      )}
    </div>
  );
}
