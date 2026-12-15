import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Building2,
  Calculator,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  ExternalLink,
  FolderKanban,
  HardHat,
  Home,
  LogOut,
  MapPin,
  Phone,
  PhoneCall,
  RefreshCw,
  Search,
  User,
  Wrench,
  X,
} from 'lucide-react';
import RequirementBuilderView from '../pipeline/RequirementBuilderView.jsx';
import { isAdventureItem, isAdventureVendor } from '../../utils/domainScope.js';
import { usePanelPwa } from '../../utils/panelPwa.js';
import { PwaInstallButton, PwaOfflineBanner, PwaStatusCard } from '../ui/PwaControls.jsx';

const PROJECT_STAGES = [
  { key: 'PLANNING', short: 'Plan' },
  { key: 'MATERIAL_PROCUREMENT', short: 'Materials' },
  { key: 'LABOR_MOBILIZATION', short: 'Labor' },
  { key: 'IN_PROGRESS', short: 'Execution' },
  { key: 'INSPECTION', short: 'Audit' },
  { key: 'COMPLETED', short: 'Done' },
];

const LEAD_STATUS_META = {
  NEW: { label: 'New', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  CONTACTED: { label: 'Contacted', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  VERIFIED: { label: 'Needs Visit', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
  SITE_VISIT_SCHEDULED: { label: 'Visit Scheduled', badge: 'bg-purple-50 text-purple-700 border-purple-200' },
  SITE_VISITED: { label: 'Visited', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  REQUIREMENTS_CREATED: { label: 'BOQ Ready', badge: 'bg-teal-50 text-teal-700 border-teal-200' },
  PROCUREMENT_IN_PROGRESS: { label: 'Procurement', badge: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
  QUOTATIONS_RECEIVED: { label: 'Quotes In', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
  VENDORS_ASSIGNED: { label: 'Vendors Ready', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  PROJECT_STARTED: { label: 'Site Active', badge: 'bg-blue-50 text-blue-800 border-blue-200' },
  IN_PROGRESS: { label: 'In Progress', badge: 'bg-orange-50 text-orange-700 border-orange-200' },
  COMPLETED: { label: 'Completed', badge: 'bg-blue-100 text-blue-800 border-blue-300' },
};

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
  const addr = [item?.location, item?.addressline, item?.customerAddress, item?.city]
    .filter(Boolean)
    .join(', ');
  return addr ? `https://maps.google.com/?q=${encodeURIComponent(addr)}` : null;
};
const isVideoUrl = (u) => Boolean(u && /\.(mp4|webm|ogg|mov)$/i.test(String(u)));

export default function SiteEngineerPanel({
  API_BASE,
  currentUserStaff,
  requests = [],
  vendors = [],
  quotations = [],
  onLogout,
  showToastMsg,
  toast,
  refreshRequests,
}) {
  const [screen, setScreen] = useState('home'); // 'home' | 'visits' | 'boq' | 'sites' | 'account'
  const [visitsMode, setVisitsMode] = useState('leads'); // 'leads' | 'requests'
  const [visitFilter, setVisitFilter] = useState('ALL'); // 'ALL' | 'MINE' | 'SCHEDULED' | 'BOQ_PENDING'
  const [searchQuery, setSearchQuery] = useState('');

  const [leads, setLeads] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loadingLeads, setLoadingLeads] = useState(true);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  const [selectedLead, setSelectedLead] = useState(null);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [boqLead, setBoqLead] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);

  const [scheduleLead, setScheduleLead] = useState(null);
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('Morning (10:00 AM - 01:00 PM)');
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [updatingProjectId, setUpdatingProjectId] = useState(null);
  const [creatingProjectLeadId, setCreatingProjectLeadId] = useState(null);

  const notify = (msg, type = 'info') => {
    if (showToastMsg) showToastMsg(msg, type);
  };

  const pwa = usePanelPwa({
    id: 'site-engineer',
    name: 'Hipro Site Engineer',
    shortName: 'Engineer',
    description: 'Field inspection console for site visits, BOQs, and active construction sites.',
    themeColor: '#2563EB',
  });

  // Strict Construction-only scoping for all lists
  const constructionLeads = useMemo(
    () => (Array.isArray(leads) ? leads.filter((l) => !isAdventureItem(l)) : []),
    [leads]
  );
  const constructionRequests = useMemo(
    () => (Array.isArray(requests) ? requests.filter((r) => !isAdventureItem(r)) : []),
    [requests]
  );
  const constructionProjects = useMemo(
    () => (Array.isArray(projects) ? projects.filter((p) => !isAdventureItem(p.lead)) : []),
    [projects]
  );
  const constructionVendors = useMemo(
    () => (Array.isArray(vendors) ? vendors.filter((v) => !isAdventureVendor(v)) : []),
    [vendors]
  );

  const fetchLeads = async () => {
    setLoadingLeads(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/leads?limit=100`, {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.leads)) {
        setLeads(data.leads.filter((l) => !isAdventureItem(l)));
      }
    } catch (err) {
      console.error('Engineer fetch leads error:', err);
    } finally {
      setLoadingLeads(false);
    }
  };

  const fetchProjects = async () => {
    setLoadingProjects(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/projects`, {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.projects)) {
        setProjects(data.projects.filter((p) => !isAdventureItem(p.lead)));
      }
    } catch (err) {
      console.error('Engineer fetch projects error:', err);
    } finally {
      setLoadingProjects(false);
    }
  };

  const syncAll = async (showFeedback = false) => {
    setIsSyncing(true);
    await Promise.all([
      fetchLeads(),
      fetchProjects(),
      refreshRequests ? refreshRequests() : Promise.resolve(),
    ]);
    setIsSyncing(false);
    if (showFeedback) notify('Field data synced', 'success');
  };

  useEffect(() => {
    fetchLeads();
    fetchProjects();
  }, []);

  const myStaffId = currentUserStaff?.id;

  const pendingVisits = useMemo(
    () =>
      constructionLeads.filter((l) =>
        ['VERIFIED', 'SITE_VISIT_SCHEDULED', 'SITE_VISITED'].includes((l.status || '').toUpperCase())
      ),
    [constructionLeads]
  );
  const assignedToMeLeads = useMemo(
    () => constructionLeads.filter((l) => myStaffId && l.assignedToId === myStaffId),
    [constructionLeads, myStaffId]
  );
  const boqPendingCount = useMemo(
    () =>
      constructionLeads.filter(
        (l) =>
          ['VERIFIED', 'SITE_VISIT_SCHEDULED', 'SITE_VISITED'].includes((l.status || '').toUpperCase()) &&
          !l.requirementAnalysis
      ).length,
    [constructionLeads]
  );

  const filteredLeads = useMemo(() => {
    let list = constructionLeads;
    if (visitFilter === 'MINE') {
      list = assignedToMeLeads;
    } else if (visitFilter === 'SCHEDULED') {
      list = list.filter((l) => ['VERIFIED', 'SITE_VISIT_SCHEDULED'].includes((l.status || '').toUpperCase()));
    } else if (visitFilter === 'BOQ_PENDING') {
      list = list.filter((l) => !l.requirementAnalysis && !['COMPLETED', 'REJECTED'].includes((l.status || '').toUpperCase()));
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((l) =>
      [l.leadNumber, l.customerName, l.customerPhone, l.serviceName, l.subServiceName, l.city, l.location]
        .some((f) => String(f || '').toLowerCase().includes(q))
    );
  }, [constructionLeads, assignedToMeLeads, visitFilter, searchQuery]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return constructionRequests;
    return constructionRequests.filter((r) =>
      [r.requestNumber, r.user?.name, r.customerName, r.user?.phoneNumber, r.servicecode, r.subServiceCode, r.location]
        .some((f) => String(f || '').toLowerCase().includes(q))
    );
  }, [constructionRequests, searchQuery]);

  const openBoqForLead = (lead) => {
    if (isAdventureItem(lead)) {
      notify('Site Engineers work strictly on Construction projects.', 'error');
      return;
    }
    setBoqLead(lead);
    setSelectedLead(null);
    setScreen('boq');
  };

  const openBoqForRequest = (reqItem) => {
    if (isAdventureItem(reqItem)) {
      notify('Site Engineers work strictly on Construction projects.', 'error');
      return;
    }
    setBoqLead({
      ...reqItem,
      requestId: reqItem.id,
      requestNumber: reqItem.requestNumber,
      customerName: reqItem.user?.name || reqItem.customerName || 'Customer',
      serviceCategory: reqItem.servicecode || 'Inspection Request',
      city: reqItem.city || reqItem.location || '',
      _itemType: 'REQUEST',
    });
    setSelectedRequest(null);
    setScreen('boq');
  };

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    if (!scheduleLead || !scheduleDate) {
      notify('Select an inspection date', 'error');
      return;
    }
    setSavingSchedule(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/leads/${scheduleLead.id}/schedule`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ preferredDate: scheduleDate, preferredTime: scheduleTime }),
      });
      const data = await res.json();
      if (data.success) {
        notify(`Visit scheduled for ${scheduleDate}`, 'success');
        setScheduleLead(null);
        await fetchLeads();
        if (selectedLead?.id === scheduleLead.id) {
          setSelectedLead((prev) => (prev ? { ...prev, preferredDate: scheduleDate, preferredTime: scheduleTime } : prev));
        }
      } else {
        notify(data.message || 'Could not update schedule', 'error');
      }
    } catch {
      notify('Failed to schedule visit', 'error');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleInitProjectFromLead = async (lead) => {
    if (!lead || isAdventureItem(lead)) return;
    setCreatingProjectLeadId(lead.id);
    try {
      const res = await fetch(`${API_BASE}/api/v1/projects`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          leadId: lead.id,
          totalBudget: lead.requirementAnalysis?.estimatedBudget || undefined,
          notes: `Initialized from field console for ${lead.serviceName || 'Construction work'}`,
        }),
      });
      const data = await res.json();
      if (data.success) {
        notify(data.message || 'Project started', 'success');
        setSelectedLead(null);
        await Promise.all([fetchLeads(), fetchProjects()]);
        setScreen('sites');
      } else {
        notify(data.message || 'Could not start project', 'error');
      }
    } catch {
      notify('Failed to start project', 'error');
    } finally {
      setCreatingProjectLeadId(null);
    }
  };

  const handleUpdateProjectStage = async (projectId, newStatus) => {
    setUpdatingProjectId(projectId);
    try {
      const res = await fetch(`${API_BASE}/api/v1/projects/${projectId}/status`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (data.success) {
        notify(`Site stage updated to ${newStatus.replace(/_/g, ' ')}`, 'success');
        await fetchProjects();
      } else {
        notify(data.message || 'Stage update failed', 'error');
      }
    } catch {
      notify('Failed to update site stage', 'error');
    } finally {
      setUpdatingProjectId(null);
    }
  };

  const priorityVisit = assignedToMeLeads[0] || pendingVisits[0] || null;
  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'visits', label: 'Visits', icon: ClipboardList, badge: pendingVisits.length },
    { id: 'boq', label: 'BOQ', icon: Calculator },
    { id: 'sites', label: 'Sites', icon: FolderKanban, badge: constructionProjects.length },
    { id: 'account', label: 'Profile', icon: User },
  ];

  const todayIso = new Date().toISOString().split('T')[0];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-20 md:pb-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-16 right-3 left-3 sm:left-auto sm:right-5 sm:w-80 z-50 px-3.5 py-2.5 rounded-xl border text-xs font-semibold shadow-lg ${
            toast.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : toast.type === 'success'
              ? 'bg-blue-50 border-blue-200 text-blue-800'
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
              <HardHat className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm text-slate-900 truncate">
                  Eng. {currentUserStaff?.name || 'Site Engineer'}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold shrink-0">
                  Construction
                </span>
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                Site Engineer Field App
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <PwaInstallButton pwa={pwa} panelName="Site Engineer" />
            <button
              type="button"
              onClick={() => syncAll(true)}
              disabled={isSyncing}
              aria-label="Sync data"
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
          <div className="max-w-3xl mx-auto px-3.5 py-1.5 grid grid-cols-5 gap-1.5">
            {navItems.map(({ id, label, icon: Icon, badge }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setSelectedLead(null);
                  setSelectedRequest(null);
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

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-2.5 sm:px-4 pt-3 space-y-3.5">
        {/* ================= SCREEN 1: HOME ================= */}
        {screen === 'home' && (
          <div className="space-y-4">
            {/* Field KPIs (2x2 on mobile) */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setVisitFilter('SCHEDULED');
                  setScreen('visits');
                }}
                className="text-left p-3.5 rounded-2xl bg-white border border-slate-200 active:scale-[0.99] transition"
              >
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Pending Visits</span>
                  <Calendar className="w-4 h-4 text-blue-600" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{pendingVisits.length}</div>
                <div className="text-[11px] text-blue-700 font-medium mt-0.5">Construction sites</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setVisitFilter('BOQ_PENDING');
                  setScreen('visits');
                }}
                className="text-left p-3.5 rounded-2xl bg-white border border-slate-200 active:scale-[0.99] transition"
              >
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Need BOQ</span>
                  <Calculator className="w-4 h-4 text-amber-600" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{boqPendingCount}</div>
                <div className="text-[11px] text-amber-700 font-medium mt-0.5">Material & Labor</div>
              </button>

              <button
                type="button"
                onClick={() => setScreen('sites')}
                className="text-left p-3.5 rounded-2xl bg-white border border-slate-200 active:scale-[0.99] transition"
              >
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Active Sites</span>
                  <Building2 className="w-4 h-4 text-blue-600" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{constructionProjects.length}</div>
                <div className="text-[11px] text-blue-700 font-medium mt-0.5">Supervision queue</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setVisitsMode('requests');
                  setScreen('visits');
                }}
                className="text-left p-3.5 rounded-2xl bg-white border border-slate-200 active:scale-[0.99] transition"
              >
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Inspections</span>
                  <Wrench className="w-4 h-4 text-indigo-600" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{constructionRequests.length}</div>
                <div className="text-[11px] text-indigo-700 font-medium mt-0.5">
                  {quotations.length} BOQ quotes
                </div>
              </button>
            </div>

            {/* Priority Next Site Visit */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-blue-700">
                  Next Site Inspection
                </span>
                {priorityVisit && (
                  <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {priorityVisit.leadNumber}
                  </span>
                )}
              </div>

              {priorityVisit ? (
                <>
                  <div>
                    <h3 className="font-bold text-base text-slate-900">
                      {priorityVisit.serviceName || 'Construction Inspection'}
                    </h3>
                    {priorityVisit.subServiceName && (
                      <p className="text-xs text-slate-600">{priorityVisit.subServiceName}</p>
                    )}
                    <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">
                        {priorityVisit.customerName} • {priorityVisit.location || priorityVisit.city}
                      </span>
                    </p>
                    <p className="text-xs text-purple-700 font-medium mt-1 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {priorityVisit.preferredDate || 'Flexible date'}
                        {priorityVisit.preferredTime ? ` • ${priorityVisit.preferredTime}` : ''}
                      </span>
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {priorityVisit.customerPhone && (
                      <a
                        href={formatPhoneHref(priorityVisit.customerPhone)}
                        className="py-2.5 px-2 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <PhoneCall className="w-3.5 h-3.5" /> Call
                      </a>
                    )}
                    {formatMapHref(priorityVisit) && (
                      <a
                        href={formatMapHref(priorityVisit)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2.5 px-2 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <MapPin className="w-3.5 h-3.5" /> Maps
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => openBoqForLead(priorityVisit)}
                      className="py-2.5 px-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <Calculator className="w-3.5 h-3.5" /> BOQ
                    </button>
                  </div>
                </>
              ) : (
                <div className="py-6 text-center text-xs text-slate-500">
                  No pending site visits right now.
                </div>
              )}
            </div>

            {/* Quick Field Shortcuts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setBoqLead(priorityVisit || constructionLeads[0] || null);
                  setScreen('boq');
                }}
                className="p-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center justify-between transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Calculator className="w-4 h-4" />
                  Create Material & Labor BOQ
                </span>
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setVisitsMode('leads');
                  setVisitFilter('ALL');
                  setScreen('visits');
                }}
                className="p-3.5 rounded-2xl bg-white border border-slate-200 text-slate-800 font-semibold text-xs flex items-center justify-between"
              >
                <span className="flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-slate-500" />
                  Browse All Site Leads ({constructionLeads.length})
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </div>
        )}

        {/* ================= SCREEN 2: VISITS & DETAIL ================= */}
        {screen === 'visits' && !selectedLead && !selectedRequest && (
          <div className="space-y-3">
            {/* Switcher: Leads vs Inspection Requests */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/70">
              <button
                type="button"
                onClick={() => setVisitsMode('leads')}
                className={`py-2 rounded-lg text-xs font-bold ${
                  visitsMode === 'leads' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                Site Leads ({constructionLeads.length})
              </button>
              <button
                type="button"
                onClick={() => setVisitsMode('requests')}
                className={`py-2 rounded-lg text-xs font-bold ${
                  visitsMode === 'requests' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                Requests ({constructionRequests.length})
              </button>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search customer, phone, service, city..."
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

            {visitsMode === 'leads' && (
              <>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {[
                    { id: 'ALL', label: `All (${constructionLeads.length})` },
                    { id: 'MINE', label: `My Visits (${assignedToMeLeads.length})` },
                    { id: 'SCHEDULED', label: `Scheduled (${pendingVisits.length})` },
                    { id: 'BOQ_PENDING', label: `Needs BOQ (${boqPendingCount})` },
                  ].map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setVisitFilter(chip.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border ${
                        visitFilter === chip.id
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
                    Loading site leads...
                  </div>
                ) : filteredLeads.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-500 bg-white rounded-2xl border border-dashed border-slate-300">
                    No Construction site leads found.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredLeads.map((lead) => {
                      const meta = LEAD_STATUS_META[lead.status] || {
                        label: lead.status,
                        badge: 'bg-slate-100 text-slate-700 border-slate-200',
                      };
                      return (
                        <button
                          key={lead.id}
                          type="button"
                          onClick={() => setSelectedLead(lead)}
                          className="w-full text-left bg-white p-3.5 rounded-2xl border border-slate-200 hover:border-blue-400 transition space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-bold text-slate-700">
                              {lead.leadNumber}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.badge}`}>
                              {meta.label}
                            </span>
                          </div>
                          <div>
                            <div className="font-bold text-sm text-slate-900">
                              {lead.serviceName || 'Construction Inspection'}
                            </div>
                            {lead.subServiceName && (
                              <div className="text-xs text-slate-600">{lead.subServiceName}</div>
                            )}
                          </div>
                          <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
                            <span className="truncate">
                              {lead.customerName} • {lead.city || lead.location || 'Site'}
                            </span>
                            <span className="font-semibold text-blue-700 shrink-0 ml-2">
                              {lead.preferredDate || 'Open'} →
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {visitsMode === 'requests' && (
              <div className="space-y-2.5">
                {filteredRequests.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-500 bg-white rounded-2xl border border-dashed border-slate-300">
                    No Construction inspection requests found.
                  </div>
                ) : (
                  filteredRequests.map((req) => (
                    <button
                      key={req.id}
                      type="button"
                      onClick={() => setSelectedRequest(req)}
                      className="w-full text-left bg-white p-3.5 rounded-2xl border border-slate-200 hover:border-blue-400 transition space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-slate-700">
                          {req.requestNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                          {req.status}
                        </span>
                      </div>
                      <div className="font-bold text-sm text-slate-900">
                        {req.servicecode || 'Site Inspection'}
                      </div>
                      {req.subServiceCode && (
                        <div className="text-xs text-slate-600">{req.subServiceCode}</div>
                      )}
                      <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
                        <span className="truncate">
                          {req.user?.name || req.customerName || 'Client'} • {req.location || 'City'}
                        </span>
                        <span className="text-blue-700 font-semibold shrink-0 ml-2">
                          {req.preferredDate || 'Open'} →
                        </span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {/* LEAD DETAIL VIEW */}
        {screen === 'visits' && selectedLead && (
          <div className="space-y-3.5">
            <button
              type="button"
              onClick={() => setSelectedLead(null)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Site Visits
            </button>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-bold text-slate-500">
                    {selectedLead.leadNumber}
                  </span>
                  <h2 className="text-base font-bold text-slate-900 mt-0.5">
                    {selectedLead.serviceName || 'Site Inspection'}
                  </h2>
                  {selectedLead.subServiceName && (
                    <p className="text-xs text-slate-600">{selectedLead.subServiceName}</p>
                  )}
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                  {LEAD_STATUS_META[selectedLead.status]?.label || selectedLead.status}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                <div className="font-semibold text-slate-900">{selectedLead.customerName}</div>
                <div>{selectedLead.location || selectedLead.customerAddress || selectedLead.city}</div>
                <div className="text-purple-700 font-medium">
                  Visit: {selectedLead.preferredDate || 'Not scheduled'}
                  {selectedLead.preferredTime ? ` • ${selectedLead.preferredTime}` : ''}
                </div>
              </div>

              {selectedLead.issueDescription && (
                <div className="text-xs text-slate-700 bg-amber-50/60 border border-amber-200 rounded-xl p-3">
                  <div className="font-bold text-amber-900 mb-0.5">Customer Notes</div>
                  <p>{selectedLead.issueDescription}</p>
                </div>
              )}

              {/* Quick Field Contact Actions */}
              <div className="grid grid-cols-3 gap-2">
                {selectedLead.customerPhone && (
                  <a
                    href={formatPhoneHref(selectedLead.customerPhone)}
                    className="py-2.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <Phone className="w-3.5 h-3.5" /> Call
                  </a>
                )}
                {formatWaHref(selectedLead.customerPhone) && (
                  <a
                    href={formatWaHref(selectedLead.customerPhone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold flex items-center justify-center gap-1"
                  >
                    WhatsApp
                  </a>
                )}
                {formatMapHref(selectedLead) && (
                  <a
                    href={formatMapHref(selectedLead)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Maps
                  </a>
                )}
              </div>

              {/* Site Photos / Media */}
              {Array.isArray(selectedLead.mediaUrl) && selectedLead.mediaUrl.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 text-slate-500" />
                    Site Media ({selectedLead.mediaUrl.length})
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {selectedLead.mediaUrl.map((url, idx) =>
                      isVideoUrl(url) ? (
                        <a
                          key={idx}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-20 rounded-xl bg-slate-900 text-white text-[11px] font-semibold flex items-center justify-center"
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
                          <img src={url} alt={`Site ${idx + 1}`} className="w-full h-full object-cover" />
                        </button>
                      )
                    )}
                  </div>
                </div>
              )}

              {/* Primary Engineer Actions */}
              <div className="pt-2 space-y-2">
                <button
                  type="button"
                  onClick={() => openBoqForLead(selectedLead)}
                  className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Calculator className="w-4 h-4" />
                  <span>
                    {selectedLead.requirementAnalysis ? 'Edit / View BOQ & Scope' : 'Create Material & Labor BOQ'}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setScheduleLead(selectedLead);
                      setScheduleDate(
                        /^\d{4}-\d{2}-\d{2}$/.test(String(selectedLead.preferredDate || ''))
                          ? selectedLead.preferredDate
                          : todayIso
                      );
                      setScheduleTime(selectedLead.preferredTime || 'Morning (10:00 AM - 01:00 PM)');
                    }}
                    className="py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1"
                  >
                    <Calendar className="w-3.5 h-3.5" /> Reschedule
                  </button>

                  {!selectedLead.project && (
                    <button
                      type="button"
                      disabled={creatingProjectLeadId === selectedLead.id}
                      onClick={() => handleInitProjectFromLead(selectedLead)}
                      className="py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{creatingProjectLeadId === selectedLead.id ? 'Starting...' : 'Start Site'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* REQUEST DETAIL VIEW */}
        {screen === 'visits' && selectedRequest && (
          <div className="space-y-3.5">
            <button
              type="button"
              onClick={() => setSelectedRequest(null)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Requests
            </button>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-bold text-slate-500">
                    {selectedRequest.requestNumber}
                  </span>
                  <h2 className="text-base font-bold text-slate-900 mt-0.5">
                    {selectedRequest.servicecode || 'Inspection Request'}
                  </h2>
                  {selectedRequest.subServiceCode && (
                    <p className="text-xs text-slate-600">{selectedRequest.subServiceCode}</p>
                  )}
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                  {selectedRequest.status}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                <div className="font-semibold text-slate-900">
                  {selectedRequest.user?.name || selectedRequest.customerName || 'Customer'}
                </div>
                <div>{selectedRequest.addressline || selectedRequest.location || 'Site Address'}</div>
                <div>
                  {selectedRequest.propertyType || 'Property'} ({selectedRequest.propertySize || '—'}) •{' '}
                  {selectedRequest.preferredDate || 'Flexible'} {selectedRequest.preferredTime || ''}
                </div>
              </div>

              {selectedRequest.issueDescription && (
                <p className="text-xs text-slate-700 bg-slate-50 rounded-xl p-3 border border-slate-200">
                  {selectedRequest.issueDescription}
                </p>
              )}

              <div className="pt-2 space-y-2">
                <button
                  type="button"
                  onClick={() => openBoqForRequest(selectedRequest)}
                  className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Calculator className="w-4 h-4" /> Create Material & Labor BOQ
                </button>

                <div className="grid grid-cols-2 gap-2">
                  {(selectedRequest.user?.phoneNumber || selectedRequest.customerPhone) && (
                    <a
                      href={formatPhoneHref(selectedRequest.user?.phoneNumber || selectedRequest.customerPhone)}
                      className="py-2.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <Phone className="w-3.5 h-3.5" /> Call Customer
                    </a>
                  )}
                  {formatMapHref(selectedRequest) && (
                    <a
                      href={formatMapHref(selectedRequest)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <MapPin className="w-3.5 h-3.5" /> Open Maps
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= SCREEN 3: MOBILE BOQ BUILDER ================= */}
        {screen === 'boq' && (
          <RequirementBuilderView
            selectedLead={boqLead}
            onBack={() => setScreen('visits')}
            onRequirementCreated={() => {
              notify('BOQ submitted to Procurement!', 'success');
              fetchLeads();
              setScreen('visits');
            }}
          />
        )}

        {/* ================= SCREEN 4: ACTIVE SITES / PROJECTS ================= */}
        {screen === 'sites' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Active Construction Sites ({constructionProjects.length})
              </h2>
              <button
                type="button"
                onClick={fetchProjects}
                className="text-xs font-semibold text-blue-700 flex items-center gap-1"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingProjects ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            {loadingProjects ? (
              <div className="py-12 text-center text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">
                Loading active sites...
              </div>
            ) : constructionProjects.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 bg-white rounded-2xl border border-dashed border-slate-300 space-y-2">
                <FolderKanban className="w-8 h-8 text-slate-300 mx-auto" />
                <p>No active construction projects yet.</p>
              </div>
            ) : (
              constructionProjects.map((proj) => {
                const currentIdx = PROJECT_STAGES.findIndex((s) => s.key === proj.status);
                const mapHref = formatMapHref(proj.lead);
                return (
                  <div
                    key={proj.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[11px] font-bold text-blue-800 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                          {proj.projectNumber}
                        </span>
                        <h3 className="font-bold text-sm text-slate-900 mt-1">
                          {proj.lead?.serviceName || 'Construction Project'}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {proj.lead?.customerName} • {proj.lead?.location || proj.lead?.city}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] text-slate-400 uppercase font-bold">Budget</div>
                        <div className="font-mono font-bold text-sm text-blue-700">
                          ₹{Number(proj.totalBudget || 0).toLocaleString('en-IN')}
                        </div>
                      </div>
                    </div>

                    {/* 6-step Progress Pills */}
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 bg-slate-100 p-1 rounded-xl">
                      {PROJECT_STAGES.map((st, idx) => {
                        const active = idx === currentIdx;
                        const done = idx < currentIdx;
                        return (
                          <div
                            key={st.key}
                            className={`py-1.5 px-1 rounded-lg text-center text-[10px] font-bold truncate ${
                              active
                                ? 'bg-blue-600 text-white'
                                : done
                                ? 'bg-sky-100 text-sky-800'
                                : 'text-slate-400'
                            }`}
                          >
                            {st.short}
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        {proj.lead?.customerPhone && (
                          <a
                            href={formatPhoneHref(proj.lead.customerPhone)}
                            className="px-2.5 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Phone className="w-3 h-3" /> Call
                          </a>
                        )}
                        {mapHref && (
                          <a
                            href={mapHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <MapPin className="w-3 h-3" /> Map
                          </a>
                        )}
                      </div>

                      <select
                        value={proj.status}
                        disabled={updatingProjectId === proj.id}
                        onChange={(e) => handleUpdateProjectStage(proj.id, e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800"
                      >
                        {PROJECT_STAGES.map((st) => (
                          <option key={st.key} value={st.key}>
                            {st.key.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ================= SCREEN 5: ACCOUNT & CONTRACTORS ================= */}
        {screen === 'account' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold text-lg">
                  {(currentUserStaff?.name || 'E').charAt(0).toUpperCase()}
                </div>
                <div>
                  <h2 className="font-bold text-base text-slate-900">
                    {currentUserStaff?.name || 'Site Engineer'}
                  </h2>
                  <p className="text-xs text-blue-700 font-semibold">
                    Site / Civil Engineer • Construction Only
                  </p>
                  <p className="text-xs text-slate-500">
                    {currentUserStaff?.phone || currentUserStaff?.email || 'Verified Staff'}
                  </p>
                </div>
              </div>

              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-full py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" /> Sign Out of Field App
                </button>
              )}
            </div>

            <PwaStatusCard pwa={pwa} panelName="Site Engineer" />

            {/* Verified Construction Vendors Directory */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-900">
                  Construction Vendors ({constructionVendors.length})
                </h3>
                <span className="text-[11px] text-slate-400">Field Coordination</span>
              </div>

              {constructionVendors.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No construction vendors loaded.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {constructionVendors.slice(0, 12).map((v) => (
                    <div key={v.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {v.businessName || v.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {v.specialization || 'Construction'} • {v.city || 'Regional'}
                        </div>
                      </div>
                      {v.phone && (
                        <a
                          href={formatPhoneHref(v.phone)}
                          className="px-2.5 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 text-xs font-semibold shrink-0"
                        >
                          Call
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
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
                setSelectedRequest(null);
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

      {/* Reschedule Visit Modal */}
      {scheduleLead && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveSchedule}
            className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-5 space-y-3 border border-slate-200"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">
                Schedule Site Visit ({scheduleLead.leadNumber})
              </h3>
              <button type="button" onClick={() => setScheduleLead(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Visit Date *</label>
              <input
                type="date"
                required
                min={todayIso}
                value={scheduleDate}
                onChange={(e) => setScheduleDate(e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Time Window</label>
              <select
                value={scheduleTime}
                onChange={(e) => setScheduleTime(e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
              >
                <option value="Morning (09:00 AM - 12:00 PM)">Morning (09:00 AM - 12:00 PM)</option>
                <option value="Morning (10:00 AM - 01:00 PM)">Morning (10:00 AM - 01:00 PM)</option>
                <option value="Afternoon (02:00 PM - 05:00 PM)">Afternoon (02:00 PM - 05:00 PM)</option>
                <option value="Evening (04:00 PM - 07:00 PM)">Evening (04:00 PM - 07:00 PM)</option>
              </select>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setScheduleLead(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingSchedule}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {savingSchedule ? 'Saving...' : 'Save Date'}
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
          <img src={photoPreview} alt="Site" className="max-h-[85vh] max-w-full rounded-xl object-contain" />
        </div>
      )}
    </div>
  );
}
