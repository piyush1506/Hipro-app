import React, { useState, useEffect, useMemo } from 'react';
import {
  Award,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  FileText,
  Home,
  LogOut,
  Package,
  PhoneCall,
  RefreshCw,
  Search,
  Send,
  Star,
  User,
  Users,
  X,
} from 'lucide-react';
import { isAdventureItem, isAdventureVendor } from '../../utils/domainScope.js';
import { usePanelPwa } from '../../utils/panelPwa.js';
import { PwaInstallButton, PwaOfflineBanner, PwaStatusCard } from '../ui/PwaControls.jsx';

const getAuthHeaders = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
  return token
    ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
    : { 'Content-Type': 'application/json' };
};

const formatPhoneHref = (phone) => `tel:${String(phone || '').replace(/\s+/g, '')}`;

export default function PurchaserPanel({
  API_BASE,
  currentUserStaff,
  vendors = [],
  quotations = [],
  onLogout,
  showToastMsg,
  toast,
  fetchVendors,
  fetchQuotations,
}) {
  const [screen, setScreen] = useState('home'); // 'home' | 'sourcing' | 'quotes' | 'vendors' | 'profile'
  const [sourcingTab, setSourcingTab] = useState('materials'); // 'materials' | 'labors'
  const [vendorFilter, setVendorFilter] = useState('ALL'); // 'ALL' | 'MATERIAL' | 'LABOR' | 'BOTH'
  const [vendorSearch, setVendorSearch] = useState('');
  const [quoteFilter, setQuoteFilter] = useState('ALL'); // 'ALL' | 'PENDING' | 'ACCEPTED'
  const [quoteSearch, setQuoteSearch] = useState('');

  const [leads, setLeads] = useState([]);
  const [currentLead, setCurrentLead] = useState(null);
  const [requirementsData, setRequirementsData] = useState(null);
  const [loadingLeads, setLoadingLeads] = useState(true);
  const [loadingReqs, setLoadingReqs] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // Send RFQ sheet
  const [rfqTarget, setRfqTarget] = useState(null);
  const [matchingVendors, setMatchingVendors] = useState([]);
  const [loadingMatching, setLoadingMatching] = useState(false);
  const [selectedVendorIds, setSelectedVendorIds] = useState([]);
  const [sendingRfq, setSendingRfq] = useState(false);

  // Compare RFQs sheet
  const [compareTarget, setCompareTarget] = useState(null);
  const [workDueDate, setWorkDueDate] = useState('');
  const todayIST = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Kolkata'}).format(new Date());
  const [rfqQuotes, setRfqQuotes] = useState([]);
  const awardedQuote = rfqQuotes.find(q => q.status === 'ACCEPTED');
  const [loadingCompare, setLoadingCompare] = useState(false);
  const [assigningRfqId, setAssigningRfqId] = useState(null);

  const notify = (msg, type = 'info') => {
    if (showToastMsg) showToastMsg(msg, type);
  };

  const constructionLeads = useMemo(
    () => (Array.isArray(leads) ? leads.filter((l) => !isAdventureItem(l)) : []),
    [leads]
  );

  const constructionVendors = useMemo(
    () => (Array.isArray(vendors) ? vendors.filter((v) => !isAdventureVendor(v)) : []),
    [vendors]
  );

  const materialVendors = useMemo(
    () => constructionVendors.filter((v) => v.vendorType === 'MATERIAL' || v.vendorType === 'BOTH'),
    [constructionVendors]
  );

  const laborVendors = useMemo(
    () => constructionVendors.filter((v) => v.vendorType === 'LABOR' || v.vendorType === 'BOTH'),
    [constructionVendors]
  );

  const fetchLeads = async () => {
    setLoadingLeads(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/leads?limit=100`, {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.leads)) {
        const scoped = data.leads.filter((l) => !isAdventureItem(l));
        setLeads(scoped);
        const preferred =
          (currentLead && scoped.find((l) => l.id === currentLead.id)) ||
          scoped.find((l) => ['REQUIREMENTS_CREATED', 'PROCUREMENT_IN_PROGRESS', 'QUOTATIONS_RECEIVED'].includes(l.status)) ||
          scoped[0] ||
          null;
        setCurrentLead(preferred);
        if (preferred) {
          await fetchRequirements(preferred.id);
        } else {
          setRequirementsData(null);
        }
      }
    } catch (err) {
      console.error('Purchaser fetch leads error:', err);
    } finally {
      setLoadingLeads(false);
    }
  };

  const requirementVersion = React.useRef(0);
  const fetchRequirements = async (leadId) => {
    const version = ++requirementVersion.current;
    if (!leadId) return;
    setLoadingReqs(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/requirements/lead/${leadId}`, {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (version !== requirementVersion.current) return;
      if (data.success && data.analysis) {
        setRequirementsData(data.analysis);
      } else {
        setRequirementsData(null);
      }
    } catch (err) {
      if (version !== requirementVersion.current) return;
      console.error('Fetch requirements error:', err);
      setRequirementsData(null);
    } finally {
      if (version === requirementVersion.current) setLoadingReqs(false);
    }
  };

  const syncAll = async (showFeedback = false) => {
    setIsSyncing(true);
    await Promise.all([
      fetchLeads(),
      fetchVendors ? fetchVendors() : Promise.resolve(),
      fetchQuotations ? fetchQuotations() : Promise.resolve(),
    ]);
    setIsSyncing(false);
    if (showFeedback) notify('Procurement desk synced', 'success');
  };

  useEffect(() => {
    fetchLeads();
  }, []);

  const matchesRequest = React.useRef(0);
  const openRfqSheet = async (reqItem, type) => {
    const version = ++matchesRequest.current;
    setRfqTarget({ ...reqItem, type });
    setSelectedVendorIds([]);
    setMatchingVendors([]);
    setLoadingMatching(true);
    try {
      const query = new URLSearchParams({type, requirementId:reqItem.id});
      const res = await fetch(`${API_BASE}/api/v1/rfq/matching?${query}`, { headers: getAuthHeaders() });
      const data = await res.json();
      if (version !== matchesRequest.current) return;
      if (!data.success) throw new Error(data.message);
      setMatchingVendors(data.vendors);
    } catch (err) {
      if (version === matchesRequest.current) notify(err.message || 'Could not load vendors', 'error');
    } finally {
      if (version === matchesRequest.current) setLoadingMatching(false);
    }
  };

  const handleSendRfq = async () => {
    if (sendingRfq || !rfqTarget || selectedVendorIds.length === 0) return;
    setSendingRfq(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/rfq/send`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          type: rfqTarget.type,
          requirementId: rfqTarget.id,
          vendorIds: selectedVendorIds,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
      const receipts = Array.isArray(data.rfqs) ? data.rfqs : [];
      if (!receipts.length || !receipts.every(r => r.id && r.rfqNumber && selectedVendorIds.includes(r.vendorId))) {
        notify('No RFQ receipt returned. Open Compare to verify before retrying.', 'error');
        return;
      }
      notify(data.message + ' ' + receipts.map(r => r.rfqNumber).join(', '), 'success');
        setRfqTarget(null);
        if (currentLead?.id) await fetchRequirements(currentLead.id);
      } else {
        notify(data.message || 'Failed to dispatch RFQ', 'error');
      }
    } catch {
      notify('Network error while sending RFQ', 'error');
    } finally {
      setSendingRfq(false);
    }
  };

  const compareVersion = React.useRef(0);
  const openCompareSheet = async (reqItem, type, refresh = false) => {
    if (!refresh) setWorkDueDate('');
    const version = ++compareVersion.current;
    if (!refresh) setRfqQuotes([]);
    if (!refresh) setCompareTarget({ ...reqItem, type });
    setLoadingCompare(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/rfq/compare/${reqItem.id}?type=${type}`, {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (version !== compareVersion.current) return;
      if (data.success) {
        setRfqQuotes(Array.isArray(data.rfqs) ? data.rfqs : []);
      } else {
        setRfqQuotes([]);
      }
    } catch {
      if (version !== compareVersion.current) return;
      setRfqQuotes([]);
    } finally {
      if (version === compareVersion.current) setLoadingCompare(false);
    }
  };

  useEffect(() => {
    const reload = ({ detail }) => {
      if (detail.event === 'requirements_created') fetchLeads();
      if (compareTarget && (!detail.requirementId || compareTarget.id === detail.requirementId)) {
        openCompareSheet(compareTarget, compareTarget.type, true);
      }
      if (currentLead?.id) fetchRequirements(currentLead.id);
    };
    window.addEventListener('hipro:procurement', reload);
    return () => window.removeEventListener('hipro:procurement', reload);
  }, [currentLead?.id, compareTarget]);

  const handleAwardRfq = async (rfqId) => {
    setAssigningRfqId(rfqId);
    try {
      const res = await fetch(`${API_BASE}/api/v1/rfq/${rfqId}/assign`, {
        method: 'PATCH',
        body: JSON.stringify({workDueDate: workDueDate || null}),
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        notify(data.message || 'Vendor awarded!', 'success');
        setCompareTarget(null);
        await fetchLeads();
      } else {
        notify(data.message || 'Award failed', 'error');
      }
    } catch {
      notify('Failed to assign winning vendor', 'error');
    } finally {
      setAssigningRfqId(null);
    }
  };

  const filteredVendors = useMemo(() => {
    let list = constructionVendors;
    if (vendorFilter === 'MATERIAL') {
      list = list.filter((v) => v.vendorType === 'MATERIAL' || v.vendorType === 'BOTH');
    } else if (vendorFilter === 'LABOR') {
      list = list.filter((v) => v.vendorType === 'LABOR' || v.vendorType === 'BOTH');
    } else if (vendorFilter === 'BOTH') {
      list = list.filter((v) => v.vendorType === 'BOTH');
    }
    const q = vendorSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((v) =>
      [v.businessName, v.name, v.city, v.phone, v.specialization].some((f) =>
        String(f || '').toLowerCase().includes(q)
      )
    );
  }, [constructionVendors, vendorFilter, vendorSearch]);

  const filteredQuotes = useMemo(() => {
    let list = Array.isArray(quotations) ? quotations : [];
    if (quoteFilter !== 'ALL') {
      list = list.filter((q) => (q.status || '').toUpperCase() === quoteFilter);
    }
    const q = quoteSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((item) =>
      [
        item.quoteNumber,
        item.request?.requestNumber,
        item.request?.user?.name,
        item.vendor?.businessName,
        item.vendor?.name,
      ].some((f) => String(f || '').toLowerCase().includes(q))
    );
  }, [quotations, quoteFilter, quoteSearch]);

  const matList = requirementsData?.materialRequirements || [];
  const labList = requirementsData?.laborRequirements || [];
  const priorityLead =
    constructionLeads.find((l) => l.status === 'REQUIREMENTS_CREATED') || constructionLeads[0] || null;

  const pwa = usePanelPwa({
    id: 'purchaser-desk',
    name: 'Hipro Purchaser Desk',
    shortName: 'Purchaser',
    description: 'Procurement console for material RFQs, vendor quotes, and supplier sourcing.',
    themeColor: '#2563EB',
  });

  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'sourcing', label: 'RFQs', icon: Package, badge: constructionLeads.length },
    { id: 'quotes', label: 'Quotes', icon: Award, badge: quotations.length },
    { id: 'vendors', label: 'Vendors', icon: Users, badge: constructionVendors.length },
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
              ? 'bg-sky-50 border-sky-200 text-sky-900'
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
              <Package className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm text-slate-900 truncate">
                  {currentUserStaff?.name || 'Procurement Head'}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold shrink-0">
                  Purchaser
                </span>
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                Material Sourcing & RFQ Desk
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <PwaInstallButton pwa={pwa} panelName="Purchaser Desk" />
            <button
              type="button"
              onClick={() => syncAll(true)}
              disabled={isSyncing}
              aria-label="Sync procurement"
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
                onClick={() => setScreen(id)}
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
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setScreen('sourcing')}
                className="text-left p-3.5 rounded-2xl bg-white border border-slate-200"
              >
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Sourcing Leads</span>
                  <Package className="w-4 h-4 text-blue-600" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{constructionLeads.length}</div>
                <div className="text-[11px] text-blue-700 font-medium mt-0.5">BOQs ready for RFQ</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setVendorFilter('MATERIAL');
                  setScreen('vendors');
                }}
                className="text-left p-3.5 rounded-2xl bg-white border border-slate-200"
              >
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Material Suppliers</span>
                  <Building2 className="w-4 h-4 text-sky-600" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{materialVendors.length}</div>
                <div className="text-[11px] text-sky-700 font-medium mt-0.5">Construction supply</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setVendorFilter('LABOR');
                  setScreen('vendors');
                }}
                className="text-left p-3.5 rounded-2xl bg-white border border-slate-200"
              >
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Labor Teams</span>
                  <Users className="w-4 h-4 text-indigo-600" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{laborVendors.length}</div>
                <div className="text-[11px] text-indigo-700 font-medium mt-0.5">Trades & mistri</div>
              </button>

              <button
                type="button"
                onClick={() => setScreen('quotes')}
                className="text-left p-3.5 rounded-2xl bg-white border border-slate-200"
              >
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Quotations</span>
                  <Award className="w-4 h-4 text-amber-600" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{quotations.length}</div>
                <div className="text-[11px] text-amber-700 font-medium mt-0.5">Vendor bids</div>
              </button>
            </div>

            {/* Priority Sourcing Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-blue-700">
                  Priority Procurement Queue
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
                    <h3 className="font-bold text-base text-slate-900">
                      {priorityLead.serviceName || 'Construction BOQ'}
                    </h3>
                    <p className="text-xs text-slate-600">
                      {priorityLead.customerName} • {priorityLead.city || priorityLead.location}
                    </p>
                    {priorityLead.requirementAnalysis && (
                      <p className="text-xs text-blue-700 font-semibold mt-1">
                        Budget ₹
                        {Number(priorityLead.requirementAnalysis.estimatedBudget || 0).toLocaleString('en-IN')} •{' '}
                        {priorityLead.requirementAnalysis._count?.materialRequirements || 0} Materials •{' '}
                        {priorityLead.requirementAnalysis._count?.laborRequirements || 0} Labor
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setCurrentLead(priorityLead);
                      fetchRequirements(priorityLead.id);
                      setScreen('sourcing');
                    }}
                    className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" /> Open RFQs & Compare Quotes
                  </button>
                </>
              ) : (
                <div className="py-6 text-center text-xs text-slate-500">
                  No BOQ requirements waiting for sourcing yet.
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setVendorFilter('ALL');
                setScreen('vendors');
              }}
              className="w-full p-3.5 rounded-2xl bg-white border border-slate-200 text-slate-800 font-semibold text-xs flex items-center justify-between"
            >
              <span className="flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                Browse Verified Construction Suppliers ({constructionVendors.length})
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </button>
          </div>
        )}

        {/* ================= SCREEN 2: SOURCING & RFQs ================= */}
        {screen === 'sourcing' && (
          <div className="space-y-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-2">
              <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Select Project / BOQ *
              </label>
              <select
                value={currentLead?.id || ''}
                onChange={(e) => {
                  const found = constructionLeads.find((l) => l.id === e.target.value);
                  setCurrentLead(found || null);
                  if (found) fetchRequirements(found.id);
                }}
                className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800"
              >
                {constructionLeads.length === 0 && <option value="">No procurement leads ready</option>}
                {constructionLeads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.leadNumber} — {l.customerName} ({l.serviceName || 'Service'}) [{l.status}]
                  </option>
                ))}
              </select>

              {requirementsData && (
                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="p-2 rounded-xl bg-blue-50">
                    <div className="text-xs font-bold text-blue-800">
                      ₹{Number(requirementsData.estimatedBudget || 0).toLocaleString('en-IN')}
                    </div>
                    <div className="text-[10px] text-slate-600">Est. Budget</div>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-100">
                    <div className="text-xs font-bold text-slate-900">{matList.length}</div>
                    <div className="text-[10px] text-slate-600">Materials</div>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-100">
                    <div className="text-xs font-bold text-slate-900">{labList.length}</div>
                    <div className="text-[10px] text-slate-600">Labor Trades</div>
                  </div>
                </div>
              )}
            </div>

            {/* Materials vs Labor Toggle */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/70">
              <button
                type="button"
                onClick={() => setSourcingTab('materials')}
                className={`py-2 rounded-lg text-xs font-bold ${
                  sourcingTab === 'materials' ? 'bg-blue-600 text-white' : 'text-slate-700'
                }`}
              >
                Materials ({matList.length})
              </button>
              <button
                type="button"
                onClick={() => setSourcingTab('labors')}
                className={`py-2 rounded-lg text-xs font-bold ${
                  sourcingTab === 'labors' ? 'bg-blue-600 text-white' : 'text-slate-700'
                }`}
              >
                Labor ({labList.length})
              </button>
            </div>

            {loadingLeads || loadingReqs ? (
              <div className="py-12 text-center text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">
                Loading requirements & RFQs...
              </div>
            ) : !requirementsData ? (
              <div className="py-12 text-center text-xs text-slate-500 bg-white rounded-2xl border border-dashed border-slate-300">
                No Material/Labor BOQ created for this lead yet.
              </div>
            ) : sourcingTab === 'materials' ? (
              <div className="space-y-2.5">
                {matList.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">
                    No material items in this BOQ.
                  </div>
                ) : (
                  matList.map((mat) => (
                    <div key={mat.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-sm text-slate-900">{mat.materialName}</div>
                          <div className="text-xs text-slate-500">
                            {mat.materialCategory} {mat.specification ? `• ${mat.specification}` : ''}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
                          {mat.status}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-700 bg-slate-50 rounded-xl px-3 py-2">
                        <span>
                          Qty: <strong>{mat.quantity} {mat.unit}</strong>
                        </span>
                        <span className="font-mono font-bold">
                          Est: ₹{Number(mat.estimatedRate || 0).toLocaleString('en-IN')}/{mat.unit}
                        </span>
                      </div>

                      {mat.assignedVendor && (
                        <div className="p-2 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 font-semibold flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-sky-700" />
                          <span>Awarded: {mat.assignedVendor.businessName || mat.assignedVendor.name}</span>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={Boolean(mat.assignedVendorId) || ['VENDOR_ASSIGNED','CANCELLED'].includes(mat.status)}
                          onClick={() => openRfqSheet(mat, 'MATERIAL')}
                          className="py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1"
                        >
                          <Send className="w-3.5 h-3.5" /> Send RFQ
                        </button>
                        <button
                          type="button"
                          onClick={() => openCompareSheet(mat, 'MATERIAL')}
                          className="py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold"
                        >
                          Compare ({(mat.rfqs || []).length})
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {labList.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">
                    No labor items in this BOQ.
                  </div>
                ) : (
                  labList.map((lab) => (
                    <div key={lab.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-sm text-slate-900">{lab.laborType}</div>
                          <div className="text-xs text-slate-500">
                            {lab.skillLevel || 'Skilled'} • {lab.laborCategory || 'Civil'}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
                          {lab.status}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-700 bg-slate-50 rounded-xl px-3 py-2">
                        <span>
                          <strong>{lab.numberOfWorkers}</strong> workers • <strong>{lab.durationDays || 1}</strong> days
                        </span>
                        <span className="font-mono font-bold">
                          ₹{Number(lab.estimatedRate || 0).toLocaleString('en-IN')}/day
                        </span>
                      </div>

                      {lab.assignedVendor && (
                        <div className="p-2 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 font-semibold flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-sky-700" />
                          <span>Awarded: {lab.assignedVendor.businessName || lab.assignedVendor.name}</span>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={Boolean(lab.assignedVendorId) || ['VENDOR_ASSIGNED','CANCELLED'].includes(lab.status)}
                          onClick={() => openRfqSheet(lab, 'LABOR')}
                          className="py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1"
                        >
                          <Send className="w-3.5 h-3.5" /> Send RFQ
                        </button>
                        <button
                          type="button"
                          onClick={() => openCompareSheet(lab, 'LABOR')}
                          className="py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold"
                        >
                          Compare ({(lab.rfqs || []).length})
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {/* ================= SCREEN 3: QUOTES ================= */}
        {screen === 'quotes' && (
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={quoteSearch}
                onChange={(e) => setQuoteSearch(e.target.value)}
                placeholder="Search quote #, customer, vendor..."
                className="w-full pl-9 pr-8 py-2.5 text-xs bg-white border border-slate-200 rounded-xl text-slate-800"
              />
              {quoteSearch && (
                <button
                  type="button"
                  onClick={() => setQuoteSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {['ALL', 'PENDING', 'ACCEPTED'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setQuoteFilter(st)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                    quoteFilter === st
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {st === 'ALL' ? `All (${quotations.length})` : st}
                </button>
              ))}
            </div>

            {filteredQuotes.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 bg-white rounded-2xl border border-dashed border-slate-300">
                No quotations found.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredQuotes.map((q) => (
                  <div key={q.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[11px] font-bold text-slate-500">
                          {q.quoteNumber || q.request?.requestNumber || 'QUOTE'}
                        </span>
                        <div className="font-bold text-sm text-slate-900">
                          {q.vendor?.businessName || q.vendor?.name || q.request?.user?.name || 'Vendor Quote'}
                        </div>
                        <div className="text-xs text-slate-500">
                          {q.request?.servicecode || 'Construction Scope'}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono font-bold text-sm text-blue-700">
                          ₹{Number(q.grandtotal || q.amount || 0).toLocaleString('en-IN')}
                        </div>
                        <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                          {q.status || 'PENDING'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= SCREEN 4: CONSTRUCTION VENDORS ================= */}
        {screen === 'vendors' && (
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={vendorSearch}
                onChange={(e) => setVendorSearch(e.target.value)}
                placeholder="Search vendor name, trade, city..."
                className="w-full pl-9 pr-8 py-2.5 text-xs bg-white border border-slate-200 rounded-xl text-slate-800"
              />
              {vendorSearch && (
                <button
                  type="button"
                  onClick={() => setVendorSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {[
                { id: 'ALL', label: `All (${constructionVendors.length})` },
                { id: 'MATERIAL', label: `Material (${materialVendors.length})` },
                { id: 'LABOR', label: `Labor (${laborVendors.length})` },
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setVendorFilter(chip.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border ${
                    vendorFilter === chip.id
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {filteredVendors.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 bg-white rounded-2xl border border-dashed border-slate-300">
                No Construction suppliers found.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredVendors.map((v) => (
                  <div key={v.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 truncate">
                        {v.businessName || v.name}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {v.vendorType || 'SERVICES'} • {v.specialization || 'Construction'} • {v.city || 'Regional'}
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-0.5 text-amber-600 font-semibold">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          {Number(v.rating) > 0 ? Number(v.rating).toFixed(1) : '—'}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold text-[10px]">
                          {v.empanelmentStatus || v.status || 'Active'}
                        </span>
                      </div>
                    </div>

                    {v.phone && (
                      <a
                        href={formatPhoneHref(v.phone)}
                        className="px-3 py-2 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-xs font-bold inline-flex items-center gap-1 shrink-0"
                      >
                        <PhoneCall className="w-3.5 h-3.5" /> Call
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= SCREEN 5: PROFILE ================= */}
        {screen === 'profile' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold text-lg">
                  {(currentUserStaff?.name || 'P').charAt(0).toUpperCase()}
                </div>
                <div>
                  <h2 className="font-bold text-base text-slate-900">
                    {currentUserStaff?.name || 'Purchase & Procurement Manager'}
                  </h2>
                  <p className="text-xs text-blue-700 font-semibold">
                    Purchase & Procurement Manager • Construction Only
                  </p>
                  <p className="text-xs text-slate-500">
                    {currentUserStaff?.phone || currentUserStaff?.email || 'Verified Staff'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
                <div className="p-2 rounded-xl bg-blue-50">
                  <div className="text-lg font-bold text-blue-700">{constructionLeads.length}</div>
                  <div className="text-[10px] text-slate-600 font-semibold">BOQs</div>
                </div>
                <div className="p-2 rounded-xl bg-sky-50">
                  <div className="text-lg font-bold text-sky-700">{materialVendors.length}</div>
                  <div className="text-[10px] text-slate-600 font-semibold">Suppliers</div>
                </div>
                <div className="p-2 rounded-xl bg-indigo-50">
                  <div className="text-lg font-bold text-indigo-700">{laborVendors.length}</div>
                  <div className="text-[10px] text-slate-600 font-semibold">Labor</div>
                </div>
              </div>

              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-full py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" /> Sign Out of Purchaser Desk
                </button>
              )}
            </div>

            <PwaStatusCard pwa={pwa} panelName="Purchaser Desk" />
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
              onClick={() => setScreen(id)}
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

      {/* Send RFQ Bottom Sheet */}
      {rfqTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-3 border border-slate-200 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="font-bold text-sm text-slate-900">
                  Send RFQ ({rfqTarget.type})
                </h3>
                <p className="text-xs text-slate-500">
                  {rfqTarget.materialName || rfqTarget.laborType}
                </p>
              </div>
              <button type="button" onClick={() => setRfqTarget(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2">
              {loadingMatching ? (
                <p className="text-xs text-slate-500 py-8 text-center">Finding verified vendors...</p>
              ) : matchingVendors.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">No matching vendors found.</p>
              ) : (
                matchingVendors.map((v) => {
                  const checked = selectedVendorIds.includes(v.id);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() =>
                        setSelectedVendorIds((prev) =>
                          prev.includes(v.id) ? prev.filter((x) => x !== v.id) : [...prev, v.id]
                        )
                      }
                      className={`w-full text-left p-3 rounded-xl border flex items-center justify-between gap-2 ${
                        checked ? 'border-blue-600 bg-blue-50/60' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-slate-900 truncate">
                          {v.businessName || v.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {[v.city, v.matchLabel || v.specialization || v.vendorType].filter(Boolean).join(' • ')}
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                          checked ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-300'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRfqTarget(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sendingRfq || selectedVendorIds.length === 0}
                onClick={handleSendRfq}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {sendingRfq ? 'Sending...' : `Send (${selectedVendorIds.length})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compare RFQs Bottom Sheet */}
      {compareTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-3 border border-slate-200 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="font-bold text-sm text-slate-900">Compare Quotes</h3>
                <p className="text-xs text-slate-500">
                  {compareTarget.materialName || compareTarget.laborType}
                </p>
              </div>
              <button type="button" onClick={() => setCompareTarget(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5">
              {awardedQuote ? (
                <p className="text-sm font-medium text-slate-700">Complete by · {awardedQuote.workDueDate || 'Not set'}</p>
              ) : (
                <label className="block text-sm font-semibold text-slate-800">
                  Complete by <span className="font-normal text-slate-500">(optional)</span>
                  <input type="date" value={workDueDate} min={todayIST}
                    onChange={e => setWorkDueDate(e.target.value)}
                    className="block w-full mt-1 px-3 py-2 rounded-xl border border-slate-300 bg-white" />
                  {workDueDate && workDueDate < todayIST && <span className="text-xs text-red-600">Choose today or a future date.</span>}
                </label>
              )}
              {loadingCompare ? (
                <p className="text-xs text-slate-500 py-8 text-center">Loading vendor responses...</p>
              ) : rfqQuotes.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">No RFQs dispatched for this item yet.</p>
              ) : (
                rfqQuotes.map((rfq, idx) => (
                  <div key={rfq.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-xs text-slate-900">
                          {rfq.vendor?.businessName || rfq.vendor?.name || 'Supplier'}
                          {idx === 0 && rfq.status === "QUOTED" && rfq.quotedPrice && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">
                              Lowest
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {rfq.rfqNumber} • {rfq.quotedTimeline || 'Timeline pending'}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono font-bold text-sm text-blue-700">
                          {rfq.quotedPrice ? `₹${Number(rfq.quotedPrice).toLocaleString('en-IN')}` : 'Pending'}
                        </div>
                        <span className="text-[10px] font-bold text-slate-500">{rfq.status}</span>
                      </div>
                    </div>

                    {rfq.status === 'QUOTED' && (
                      <button
                        type="button"
                        disabled={Boolean(assigningRfqId) || Boolean(workDueDate && workDueDate < todayIST)}
                        onClick={() => handleAwardRfq(rfq.id)}
                        className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
                      >
                        {assigningRfqId === rfq.id ? 'Awarding...' : 'Award Vendor'}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
