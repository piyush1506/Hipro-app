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
  const [rfqQuotes, setRfqQuotes] = useState([]);
  const [loadingCompare, setLoadingCompare] = useState(false);
  const [assigningRfqId, setAssigningRfqId] = useState(null);

  // Vendors tab filter
  const [vendorTypeFilter, setVendorTypeFilter] = useState('ALL'); // 'ALL' | 'MATERIAL' | 'LABOR'
  const [vendorSearch, setVendorSearch] = useState('');

  const authHeaders = () => {
    const token =
      localStorage.getItem('hipro_auth_token') ||
      localStorage.getItem('hipro_admin_token') ||
      localStorage.getItem('token') ||
      '';
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const notify = (msg, type = 'success') => showToastMsg?.(msg, type);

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
      notify('Failed to load sourcing leads', 'error');
    }
  };

  const fetchRequirements = async (leadId) => {
    if (!leadId) {
      setMaterials([]);
      setLabors([]);
      return;
    }
    setLoadingReqs(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/requirements/lead/${leadId}`, {
        headers: authHeaders(),
      });
      const data = await res.json();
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
      setMaterials([]);
      setLabors([]);
    } finally {
      setLoadingReqs(false);
    }
  };

  const refreshAll = async () => {
    setLoading(true);
    await Promise.all([
      fetchLeads(),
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

  const openRfqModal = async (reqItem, type) => {
    setRfqTarget({ ...reqItem, type });
    setSelectedVendorIds([]);
    setLoadingMatching(true);
    try {
      const categoryQuery =
        type === 'MATERIAL'
          ? `vendorType=MATERIAL&materialCategory=${encodeURIComponent(reqItem.materialCategory || '')}`
          : `vendorType=LABOR&laborCategory=${encodeURIComponent(reqItem.laborType || reqItem.laborCategory || '')}`;

      const res = await fetch(`${API_BASE}/api/v1/vendors?${categoryQuery}&status=active`, {
        headers: authHeaders(),
      });
      const data = await res.json();
      let list = (data.vendors || data.data || []).filter((v) => !isAdventureVendor(v));
      if (list.length === 0) {
        const fbRes = await fetch(`${API_BASE}/api/v1/vendors?vendorType=${type}&status=active`, {
          headers: authHeaders(),
        });
        const fbData = await fbRes.json();
        list = (fbData.vendors || fbData.data || []).filter((v) => !isAdventureVendor(v));
      }
      if (list.length === 0) {
        list = constructionVendors.filter(
          (v) => v.status !== 'inactive' && (!v.vendorType || v.vendorType === type || v.vendorType === 'BOTH')
        );
      }
      setMatchingVendors(list);
    } catch {
      setMatchingVendors([]);
    } finally {
      setLoadingMatching(false);
    }
  };

  const toggleVendorId = (id) => {
    setSelectedVendorIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSendRfq = async () => {
    if (!rfqTarget || selectedVendorIds.length === 0) return;
    setSendingRfq(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/rfq/send`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          type: rfqTarget.type,
          requirementId: rfqTarget.id,
          vendorIds: selectedVendorIds,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message || 'Failed to send RFQ');
      notify(`RFQ sent to ${selectedVendorIds.length} vendor(s)`, 'success');
      setRfqTarget(null);
      if (currentLead?.id) await fetchRequirements(currentLead.id);
    } catch (err) {
      notify(err.message || 'Failed to send RFQ', 'error');
    } finally {
      setSendingRfq(false);
    }
  };

  const openCompareModal = async (reqItem, type) => {
    setCompareTarget({ ...reqItem, type });
    setLoadingCompare(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/rfq/compare/${reqItem.id}?type=${type}`, {
        headers: authHeaders(),
      });
      const data = await res.json();
      setRfqQuotes(data.success && Array.isArray(data.rfqs) ? data.rfqs : []);
    } catch {
      setRfqQuotes([]);
    } finally {
      setLoadingCompare(false);
    }
  };

  const handleAssignRfq = async (rfqId) => {
    setAssigningRfqId(rfqId);
    try {
      const res = await fetch(`${API_BASE}/api/v1/rfq/${rfqId}/assign`, {
        method: 'PATCH',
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
    const nums = rfqQuotes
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
            item.quantity ? `${item.quantity} ${item.unit || ''}`.trim() : '',
            item.specification || item.materialCategory || '',
          ]
            .filter(Boolean)
            .join(' • ')
        : [
            item.numberOfWorkers ? `${item.numberOfWorkers} worker(s)` : '',
            item.durationDays ? `${item.durationDays} day(s)` : '',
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
              <p className="text-sm font-semibold text-slate-900 truncate">{title}</p>
              {meta && <p className="text-xs text-slate-500 mt-0.5 truncate">{meta}</p>}
            </div>
          </div>
          <span className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${badgeCls(item.status)}`}>
            {String(item.status || 'PENDING').replace(/_/g, ' ')}
          </span>
        </div>

        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => openRfqModal(item, type)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#007AFF] text-white text-xs font-medium hover:bg-blue-600"
          >
            <Send className="w-3.5 h-3.5" />
            Send RFQ
          </button>
          <button
            type="button"
            onClick={() => openCompareModal(item, type)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50"
          >
            <Award className="w-3.5 h-3.5" />
            Compare Quotes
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
              {tab === 'rfqs' ? 'Purchase & RFQs' : tab === 'vendors' ? 'Vendors' : 'Profile'}
            </h1>
            <p className="text-xs text-slate-500 truncate">
              {currentUserStaff?.name || 'Purchase Manager'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={refreshAll}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-red-50 hover:text-red-600"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-4">
        {tab === 'rfqs' && (
          <>
            {/* Simple Lead Selector */}
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-600">Select Site / Lead</label>
                <span className="text-[11px] text-slate-400">{filteredLeads.length} leads</span>
              </div>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={leadSearch}
                  onChange={(e) => setLeadSearch(e.target.value)}
                  placeholder="Filter leads by customer or service..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#007AFF]/20"
                />
              </div>
              <select
                value={selectedLeadId}
                onChange={(e) => setSelectedLeadId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#007AFF]/20"
              >
                {filteredLeads.length === 0 && <option value="">No leads found</option>}
                {filteredLeads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.serviceName || 'Site Work'} — {l.customerName || 'Customer'} ({l.city || '—'})
                  </option>
                ))}
              </select>
            </div>

            {/* Requirements List */}
            {loadingReqs ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
                Loading BOQ requirements...
              </div>
            ) : materials.length === 0 && labors.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-1">
                <ClipboardList className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-medium text-slate-700">No BOQ requirements yet</p>
                <p className="text-xs text-slate-500">Once the site engineer adds Material or Labor items, they will appear here.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {materials.length > 0 && (
                  <div className="space-y-2.5">
                    <h2 className="text-xs font-semibold text-slate-600 uppercase tracking-wide px-1">
                      Materials ({materials.length})
                    </h2>
                    {materials.map((m) => renderRequirementCard(m, 'MATERIAL'))}
                  </div>
                )}

                {labors.length > 0 && (
                  <div className="space-y-2.5">
                    <h2 className="text-xs font-semibold text-slate-600 uppercase tracking-wide px-1">
                      Labor ({labors.length})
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
                    {t === 'ALL' ? 'All' : t === 'MATERIAL' ? 'Material' : 'Labor'}
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={vendorSearch}
                onChange={(e) => setVendorSearch(e.target.value)}
                placeholder="Search vendor name, city or specialty..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#007AFF]/20"
              />
            </div>

            {filteredVendors.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
                No matching vendors found.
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
                        Call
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
                  PURCHASE TEAM
                </span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-slate-50 rounded-xl p-3 text-center">
                <p className="text-lg font-semibold text-slate-900">{leads.length}</p>
                <p className="text-[11px] text-slate-500">Leads</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3 text-center">
                <p className="text-lg font-semibold text-slate-900">{constructionVendors.length}</p>
                <p className="text-[11px] text-slate-500">Vendors</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3 text-center">
                <p className="text-lg font-semibold text-slate-900">{quotations.length}</p>
                <p className="text-[11px] text-slate-500">Quotes</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-red-50 text-red-600 text-sm font-medium hover:bg-red-100"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        )}
      </main>

      {/* Send RFQ Modal */}
      {rfqTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">Select Vendors for RFQ</h3>
              <button type="button" onClick={() => setRfqTarget(null)} className="p-1 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2 overflow-y-auto flex-1">
              {loadingMatching ? (
                <p className="text-xs text-slate-500 text-center py-6">Finding matching vendors...</p>
              ) : matchingVendors.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">No active vendors available for this category.</p>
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
                        <p className="text-[11px] text-slate-500 truncate">{[v.name, v.city].filter(Boolean).join(' • ')}</p>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50">
              <span className="text-xs text-slate-600">{selectedVendorIds.length} selected</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => setRfqTarget(null)} className="px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-white">
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={sendingRfq || selectedVendorIds.length === 0}
                  onClick={handleSendRfq}
                  className="px-4 py-2 text-xs font-medium rounded-xl bg-[#007AFF] text-white disabled:opacity-50"
                >
                  {sendingRfq ? 'Sending...' : 'Send RFQ'}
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
              <h3 className="text-sm font-semibold text-slate-900">Compare Vendor Quotes</h3>
              <button type="button" onClick={() => setCompareTarget(null)} className="p-1 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2.5 overflow-y-auto flex-1">
              {loadingCompare ? (
                <p className="text-xs text-slate-500 text-center py-6">Loading quotes...</p>
              ) : rfqQuotes.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">No quotes received yet for this item.</p>
              ) : (
                rfqQuotes.map((q) => {
                  const amt = Number(q.quotedPrice || q.quotedAmount || q.totalAmount || q.amount || 0);
                  const isBest = lowestQuoteAmount !== null && amt > 0 && amt === lowestQuoteAmount;
                  const isAssigned = String(q.status || '').toUpperCase() === 'ASSIGNED' || String(q.status || '').toUpperCase() === 'ACCEPTED';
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
                          <p className="text-[11px] text-slate-500">{String(q.status || 'PENDING').replace(/_/g, ' ')}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-semibold text-slate-900">
                            {amt > 0 ? `₹${amt.toLocaleString('en-IN')}` : 'Awaiting'}
                          </p>
                          {isBest && <span className="text-[10px] font-medium text-emerald-700">Lowest Quote</span>}
                        </div>
                      </div>
                      {amt > 0 && !isAssigned && (
                        <button
                          type="button"
                          disabled={assigningRfqId === q.id}
                          onClick={() => handleAssignRfq(q.id)}
                          className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {assigningRfqId === q.id ? 'Assigning...' : 'Assign This Vendor'}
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
        <div className="max-w-3xl mx-auto grid grid-cols-3">
          {[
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
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
