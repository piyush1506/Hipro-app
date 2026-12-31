import {QuoteDraft} from './QuoteDrafts.jsx';
import {BillReview} from '../sections/PaymentTools';
import {ReceiptText} from 'lucide-react';
import RfqDelivery from '../purchaser/RfqDelivery';
import { ProcurementLanguage, useProcurementText } from '../../ProcurementLanguage';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardList,
  HardHat,
  LogOut,
  Package,
  Phone,
  RefreshCw,
  Search,
  Send,
  User,
  Users,
  X,
} from 'lucide-react';
import { isAdventureItem, isAdventureVendor } from '../../utils/domainScope.js';
import { getStoredAuthHeaders } from '../../utils/fastFetch.js';
import { PanelHeader, BottomTabBar } from '../ui/PanelShell.jsx';

const REQ_STATUS_BADGE = {
  PENDING: 'bg-amber-50 text-amber-700',
  RFQ_SENT: 'bg-blue-50 text-[#007AFF]',
  QUOTED: 'bg-indigo-50 text-indigo-700',
  ASSIGNED: 'bg-emerald-50 text-emerald-700',
  COMPLETED: 'bg-emerald-100 text-emerald-800',
};

function badgeCls(status) {
  return REQ_STATUS_BADGE[String(status || 'PENDING').toUpperCase()] || 'bg-slate-100 text-slate-700';
}

export default function PurchaserPanel({
  API_BASE,
  currentUserStaff,
  vendors = [],
  quotations = [],
  onLogout,
  showToastMsg,
  fetchVendors,
  fetchQuotations,
}) {
  const pt = useProcurementText();
  const [tab, setTab] = useState('rfqs'); // 'rfqs' | 'vendors' | 'profile'
  const [loading, setLoading] = useState(true);

  const [leads, setLeads] = useState([]);
  const [leadSearch, setLeadSearch] = useState('');
  const [selectedLeadId, setSelectedLeadId] = useState('');

  const [materials, setMaterials] = useState([]);
  const [labors, setLabors] = useState([]);
  const [loadingReqs, setLoadingReqs] = useState(false);

  // Send RFQ Modal
  const [rfqTarget, setRfqTarget] = useState(null);
  const [matchingVendors, setMatchingVendors] = useState([]);
  const [loadingMatching, setLoadingMatching] = useState(false);
  const [selectedVendorIds, setSelectedVendorIds] = useState([]);
  const [sendingRfq, setSendingRfq] = useState(false);

  // Compare Quotes Modal
  const [compareTarget, setCompareTarget] = useState(null);
  const [workDueDate, setWorkDueDate] = useState('');
  const todayIST = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Kolkata'}).format(new Date());
  const [rfqQuotes, setRfqQuotes] = useState([]);
  const awardedQuote = rfqQuotes.find(q => q.status === 'ACCEPTED');
  const [loadingCompare, setLoadingCompare] = useState(false);
  const [assigningRfqId, setAssigningRfqId] = useState(null);

  // Vendors tab filter
  const [vendorTypeFilter, setVendorTypeFilter] = useState('ALL'); // 'ALL' | 'MATERIAL' | 'LABOR'
  const [vendorSearch, setVendorSearch] = useState('');

  const authHeaders = () => getStoredAuthHeaders();

  const notify = (msg, type = 'success') => showToastMsg?.(pt(msg), type);

  const constructionVendors = useMemo(
    () => (Array.isArray(vendors) ? vendors.filter((v) => !isAdventureVendor(v)) : []),
    [vendors]
  );

  const fetchLeads = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/leads?limit=150`, { headers: authHeaders() });
      const data = await res.json();
      if (data.success) {
        const list = (Array.isArray(data.data) ? data.data : data.leads || []).filter(
          (l) => !isAdventureItem(l)
        );
        setLeads(list);
        if (!selectedLeadId && list.length > 0) {
          setSelectedLeadId(list[0].id);
        }
      }
    } catch {
      notify(pt("Failed to load sourcing leads"), 'error');
    }
  };

  const requirementVersion = React.useRef(0);
  const fetchRequirements = async (leadId, silent = false) => {
    const version = ++requirementVersion.current;
    if (!leadId) {
      setMaterials([]);
      setLabors([]);
      return;
    }
    if (!silent) setLoadingReqs(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/requirements/lead/${leadId}`, {
        headers: authHeaders(),
      });
      const data = await res.json();
      if (version !== requirementVersion.current) return;
      const analysis = data.analysis || data.data?.analysis || data.data || {};
      const mats =
        data.materials ||
        data.materialRequirements ||
        analysis.materialRequirements ||
        [];
      const labs =
        data.labors ||
        data.laborRequirements ||
        analysis.laborRequirements ||
        [];
      setMaterials(Array.isArray(mats) ? mats : []);
      setLabors(Array.isArray(labs) ? labs : []);
    } catch {
      if (silent || version !== requirementVersion.current) return;
      setMaterials([]);
      setLabors([]);
    } finally {
      if (version === requirementVersion.current) setLoadingReqs(false);
    }
  };

  const refreshAll = async () => {
    setLoading(true);
    await Promise.all([
      fetchLeads(),
      selectedLeadId ? fetchRequirements(selectedLeadId,true) : Promise.resolve(),
      fetchVendors ? fetchVendors() : Promise.resolve(),
      fetchQuotations ? fetchQuotations() : Promise.resolve(),
    ]);
    setLoading(false);
  };

  useEffect(() => {
    refreshAll();
  }, []);

  useEffect(() => {
    if (selectedLeadId) {
      fetchRequirements(selectedLeadId);
    }
  }, [selectedLeadId]);

  const filteredLeads = useMemo(() => {
    const q = leadSearch.trim().toLowerCase();
    if (!q) return leads;
    return leads.filter((l) =>
      [l.serviceName, l.customerName, l.city, l.leadNumber]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [leads, leadSearch]);

  const currentLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) || null,
    [leads, selectedLeadId]
  );

  const filteredVendors = useMemo(() => {
    const q = vendorSearch.trim().toLowerCase();
    return constructionVendors.filter((v) => {
      const t = String(v.vendorType || '').toUpperCase();
      const typeOk =
        vendorTypeFilter === 'ALL' ||
        t === vendorTypeFilter ||
        t === 'BOTH' ||
        !t;
      if (!typeOk) return false;
      if (!q) return true;
      return [v.name, v.businessName, v.city, v.phone, v.specialization]
        .filter(Boolean)
        .some((x) => String(x).toLowerCase().includes(q));
    });
  }, [constructionVendors, vendorTypeFilter, vendorSearch]);

  const matchesRequest = React.useRef(0);
  const openRfqModal = async (reqItem, type) => {
    const version = ++matchesRequest.current;
    setRfqTarget({ ...reqItem, type });
    setSelectedVendorIds([]);
    setMatchingVendors([]);
    setLoadingMatching(true);
    try {
      const query = new URLSearchParams({type, requirementId:reqItem.id});
      const res = await fetch(`${API_BASE}/api/v1/rfq/matching?${query}`, { headers: authHeaders() });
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

  const toggleVendorId = (id) => {
    setSelectedVendorIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSendRfq = async () => {
    if (sendingRfq || !rfqTarget || selectedVendorIds.length === 0) return;
    setSendingRfq(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const res = await fetch(`${API_BASE}/api/v1/rfq/send`, {
        method: 'POST',
        headers: authHeaders(),
        signal: controller.signal,
        body: JSON.stringify({
          type: rfqTarget.type,
          requirementId: rfqTarget.id,
          vendorIds: selectedVendorIds,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || `Failed to send RFQ (HTTP ${res.status})`);
      }
      const receipts = Array.isArray(data.rfqs) ? data.rfqs : [];
      if (!receipts.length || !receipts.every(r => r.id && r.rfqNumber && selectedVendorIds.includes(r.vendorId))) {
        notify(pt("No RFQ receipt returned. Open Compare to verify before retrying."), 'error');
        return;
      }
      notify(data.message + ' ' + receipts.map(r => r.rfqNumber).join(', '), 'success');
      setRfqTarget(null);
      if (currentLead?.id) await fetchRequirements(currentLead.id);
    } catch (err) {
      const msg =
        err?.name === 'AbortError'
          ? 'Request timed out (20s). Please check server/internet and retry.'
          : err?.message || 'Failed to send RFQ';
      notify(msg, 'error');
    } finally {
      clearTimeout(timer);
      setSendingRfq(false);
    }
  };

  const compareVersion = React.useRef(0);
  const openCompareModal = async (reqItem, type, refresh = false) => {
    if (!refresh) setWorkDueDate('');
    const version = ++compareVersion.current;
    if (!refresh) setRfqQuotes([]);
    if (!refresh) setCompareTarget({ ...reqItem, type });
    setLoadingCompare(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/rfq/compare/${reqItem.id}?type=${type}`, {
        headers: authHeaders(),
      });
      const data = await res.json();
      if (version !== compareVersion.current) return;
      setRfqQuotes(data.success && Array.isArray(data.rfqs) ? data.rfqs : []);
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
        openCompareModal(compareTarget, compareTarget.type, true);
      }
      if (currentLead?.id) fetchRequirements(currentLead.id, true);
    };
    window.addEventListener('hipro:procurement', reload);
    return () => window.removeEventListener('hipro:procurement', reload);
  }, [currentLead?.id, compareTarget]);

  const handleAssignRfq = async (rfqId) => {
    setAssigningRfqId(rfqId);
    try {
      const res = await fetch(`${API_BASE}/api/v1/rfq/${rfqId}/assign`, {
        method: 'PATCH',
        body: JSON.stringify({workDueDate: workDueDate || null}),
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message || 'Assign failed');
      notify(data.message || 'Vendor assigned', 'success');
      setCompareTarget(null);
      await fetchLeads();
      if (currentLead?.id) await fetchRequirements(currentLead.id);
    } catch (err) {
      notify(err.message || 'Failed to assign vendor', 'error');
    } finally {
      setAssigningRfqId(null);
    }
  };

  const lowestQuoteAmount = useMemo(() => {
    const nums = rfqQuotes.filter(q => q.status === "QUOTED")
      .map((q) => Number(q.quotedPrice || q.quotedAmount || q.totalAmount || q.amount || 0))
      .filter((n) => n > 0);
    return nums.length > 0 ? Math.min(...nums) : null;
  }, [rfqQuotes]);

  const renderRequirementCard = (item, type) => {
    const title =
      type === 'MATERIAL'
        ? item.itemName || item.materialName || item.name || 'Material Item'
        : item.laborType || item.role || item.name || 'Labor Requirement';
    const meta =
      type === 'MATERIAL'
        ? [
            item.quantity ? `${item.quantity} ${pt(item.unit) || ''}`.trim() : '',
            item.specification || pt(item.materialCategory) || '',
          ]
            .filter(Boolean)
            .join(' • ')
        : [
            item.numberOfWorkers ? `${item.numberOfWorkers} ${pt('worker(s)')}` : '',
            item.durationDays ? `${item.durationDays} ${pt('day(s)')}` : '',
          ]
            .filter(Boolean)
            .join(' • ');

    return (
      <div key={item.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${type === 'MATERIAL' ? 'bg-blue-50 text-[#007AFF]' : 'bg-amber-50 text-amber-600'}`}>
              {type === 'MATERIAL' ? <Package className="w-4 h-4" /> : <HardHat className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">{pt(title)}</p>
              {meta && <p className="text-xs text-slate-500 mt-0.5 truncate">{meta}</p>}
            </div>
          </div>
          <span className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${badgeCls(item.status)}`}>
            {pt(item.status || 'PENDING').replace(/_/g, ' ')}
          </span>
        </div>

        <RfqDelivery item={item} type={type} api={API_BASE} headers={authHeaders}
          refresh={()=>fetchRequirements(selectedLeadId,true)} />
        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            disabled={Boolean(item.assignedVendorId) || ['VENDOR_ASSIGNED','CANCELLED'].includes(item.status)}
                          onClick={() => openRfqModal(item, type)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#007AFF] text-white text-xs font-medium hover:bg-blue-600"
          >
            <Send className="w-3.5 h-3.5" />
            {pt(item.rfqs?.length ? 'Invite more' : 'Send RFQ')}
          </button>
          <button
            type="button"
            onClick={() => openCompareModal(item, type)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50"
          >
            <Award className="w-3.5 h-3.5" />
            {pt("Compare Quotes")}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] pb-24">
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-base font-semibold text-slate-900 truncate">
              {tab === 'bills' ? pt('Invoices') : tab === 'rfqs' ? pt("Purchase & RFQs") : tab === 'vendors' ? pt("Vendors") : pt("Profile")}
            </h1>
            <p className="text-xs text-slate-500 truncate">
              {currentUserStaff?.name || 'Purchase Manager'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <ProcurementLanguage />
            <button
              type="button"
              onClick={refreshAll}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
              title={pt("Refresh")}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-red-50 hover:text-red-600"
              title={pt("Sign out")}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-4">
        {tab === 'bills' && <BillReview api={API_BASE} pt={pt}/>}
        {tab === 'rfqs' && (
          <>
            {/* Simple Lead Selector */}
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-600">{pt("Select Site / Lead")}</label>
                <span className="text-[11px] text-slate-400">{filteredLeads.length} {pt("leads")}</span>
              </div>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={leadSearch}
                  onChange={(e) => setLeadSearch(e.target.value)}
                  placeholder={pt("Filter leads by customer or service...")}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#007AFF]/20"
                />
              </div>
              <select
                value={selectedLeadId}
                onChange={(e) => setSelectedLeadId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#007AFF]/20"
              >
                {filteredLeads.length === 0 && <option value="">{pt("No leads found")}</option>}
                {filteredLeads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.serviceName || 'Site Work'} — {l.customerName || 'Customer'} ({l.city || '—'})
                  </option>
                ))}
              </select>
            </div>

            {!loadingReqs&&currentLead&&<QuoteDraft key={selectedLeadId} base={API_BASE} lead={currentLead} items={[...materials,...labors]}/>}
            {/* Requirements List */}
            {loadingReqs ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
                {pt("Loading BOQ requirements...")}
              </div>
            ) : materials.length === 0 && labors.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-1">
                <ClipboardList className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-medium text-slate-700">{pt("No BOQ requirements yet")}</p>
                <p className="text-xs text-slate-500">{pt("Once the site engineer adds Material or Labor items, they will appear here.")}</p>
              </div>
            ) : (
              <div className="space-y-4">
                {materials.length > 0 && (
                  <div className="space-y-2.5">
                    <h2 className="text-xs font-semibold text-slate-600 uppercase tracking-wide px-1">
                      {pt("Materials (")}{materials.length})
                    </h2>
                    {materials.map((m) => renderRequirementCard(m, 'MATERIAL'))}
                  </div>
                )}

                {labors.length > 0 && (
                  <div className="space-y-2.5">
                    <h2 className="text-xs font-semibold text-slate-600 uppercase tracking-wide px-1">
                      {pt("Labor (")}{labors.length})
                    </h2>
                    {labors.map((l) => renderRequirementCard(l, 'LABOR'))}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {tab === 'vendors' && (
          <>
            <div className="flex items-center gap-2">
              {['ALL', 'MATERIAL', 'LABOR'].map((t) => {
                const active = vendorTypeFilter === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setVendorTypeFilter(t)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium border ${
                      active
                        ? 'bg-[#007AFF] text-white border-[#007AFF]'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {t === 'ALL' ? pt("All") : t === 'MATERIAL' ? pt("Material") : pt("Labor")}
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={vendorSearch}
                onChange={(e) => setVendorSearch(e.target.value)}
                placeholder={pt("Search vendor name, city or specialty...")}
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#007AFF]/20"
              />
            </div>

            {filteredVendors.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
                {pt("No matching vendors found.")}
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredVendors.map((v) => (
                  <div key={v.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {v.businessName || v.name}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {[v.name, v.city, v.specialization].filter(Boolean).join(' • ')}
                      </p>
                    </div>
                    {v.phone && (
                      <a
                        href={`tel:${v.phone}`}
                        className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        {pt("Call")}
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'profile' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-blue-50 text-[#007AFF] flex items-center justify-center">
                <User className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{currentUserStaff?.name || 'Purchase Manager'}</p>
                <p className="text-xs text-slate-500 truncate">{currentUserStaff?.phone || currentUserStaff?.email || ''}</p>
                <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-blue-50 text-[#007AFF]">
                  {pt("PURCHASE TEAM")}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-slate-50 rounded-xl p-3 text-center">
                <p className="text-lg font-semibold text-slate-900">{leads.length}</p>
                <p className="text-[11px] text-slate-500">{pt("Leads")}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3 text-center">
                <p className="text-lg font-semibold text-slate-900">{constructionVendors.length}</p>
                <p className="text-[11px] text-slate-500">{pt("Vendors")}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3 text-center">
                <p className="text-lg font-semibold text-slate-900">{quotations.length}</p>
                <p className="text-[11px] text-slate-500">{pt("Quotes")}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-red-50 text-red-600 text-sm font-medium hover:bg-red-100"
            >
              <LogOut className="w-4 h-4" />
              {pt("Sign Out")}
            </button>
          </div>
        )}
      </main>

      {/* Send RFQ Modal */}
      {rfqTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">{pt("Select Vendors for RFQ")}</h3>
              <button type="button" onClick={() => setRfqTarget(null)} className="p-1 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2 overflow-y-auto flex-1">
              {loadingMatching ? (
                <p className="text-xs text-slate-500 text-center py-6">{pt("Finding matching vendors...")}</p>
              ) : matchingVendors.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">{pt("No new approved vendors match this category.")}</p>
              ) : (
                matchingVendors.map((v) => {
                  const checked = selectedVendorIds.includes(v.id);
                  return (
                    <label
                      key={v.id}
                      className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer ${
                        checked ? 'border-[#007AFF] bg-blue-50/50' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleVendorId(v.id)}
                        className="accent-[#007AFF]"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">{v.businessName || v.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">{[v.city, pt(v.matchLabel || v.specialization || v.vendorType)].filter(Boolean).join(' • ')}</p>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50">
              <span className="text-xs text-slate-600">{selectedVendorIds.length} {pt("selected")}</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => setRfqTarget(null)} className="px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-white">
                  {pt("Cancel")}
                </button>
                <button
                  type="button"
                  disabled={sendingRfq || selectedVendorIds.length === 0}
                  onClick={handleSendRfq}
                  className="px-4 py-2 text-xs font-medium rounded-xl bg-[#007AFF] text-white disabled:opacity-50"
                >
                  {sendingRfq ? pt("Sending...") : pt("Send RFQ")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compare Quotes Modal */}
      {compareTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">{pt("Compare Vendor Quotes")}</h3>
              <button type="button" onClick={() => setCompareTarget(null)} className="p-1 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2.5 overflow-y-auto flex-1">
              {awardedQuote ? (
                <p className="text-sm font-medium text-slate-700">{pt("Complete by ·")} {awardedQuote.workDueDate || pt('Not set')}</p>
              ) : (
                <label className="block text-sm font-semibold text-slate-800">
                  {pt("Complete by")} <span className="font-normal text-slate-500">{pt("(optional)")}</span>
                  <input type="date" value={workDueDate} min={todayIST}
                    onChange={e => setWorkDueDate(e.target.value)}
                    className="block w-full mt-1 px-3 py-2 rounded-xl border border-slate-300 bg-white" />
                  {workDueDate && workDueDate < todayIST && <span className="text-xs text-red-600">{pt("Choose today or a future date.")}</span>}
                </label>
              )}
              {loadingCompare ? (
                <p className="text-xs text-slate-500 text-center py-6">{pt("Loading quotes...")}</p>
              ) : rfqQuotes.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">{pt("No quotes received yet for this item.")}</p>
              ) : (
                rfqQuotes.map((q) => {
                  const amt = Number(q.quotedPrice || q.quotedAmount || q.totalAmount || q.amount || 0);
                  const isBest = q.status === "QUOTED" && lowestQuoteAmount !== null && amt > 0 && amt === lowestQuoteAmount;

                  return (
                    <div
                      key={q.id}
                      className={`p-3 rounded-xl border space-y-2 ${
                        isBest ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {q.vendor?.businessName || q.vendor?.name || 'Vendor'}
                          </p>
                          <p className="text-[11px] text-slate-500">{q.rfqNumber} · {pt(q.status || 'PENDING').replace(/_/g, ' ')}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-semibold text-slate-900">
                            {amt > 0 ? `₹${amt.toLocaleString('en-IN')}` : pt("Awaiting")}
                          </p>
                          {isBest && <span className="text-[10px] font-medium text-emerald-700">{pt("Lowest Quote")}</span>}
                        </div>
                      </div>
                      {amt > 0 && q.status === 'QUOTED' && (
                        <button
                          type="button"
                          disabled={Boolean(assigningRfqId) || Boolean(workDueDate && workDueDate < todayIST)}
                          onClick={() => handleAssignRfq(q.id)}
                          className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {assigningRfqId === q.id ? pt("Assigning...") : pt("Assign This Vendor")}
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Clean 3-Tab Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200">
        <div className="max-w-3xl mx-auto grid grid-cols-4">
          {[
            { id: 'bills', label: 'Invoices', icon: ReceiptText },
            { id: 'rfqs', label: 'RFQs', icon: ClipboardList },
            { id: 'vendors', label: 'Vendors', icon: Users },
            { id: 'profile', label: 'Profile', icon: User },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex flex-col items-center justify-center py-2.5 gap-0.5 text-[11px] font-medium ${
                  active ? 'text-[#007AFF]' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{pt(item.label)}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
