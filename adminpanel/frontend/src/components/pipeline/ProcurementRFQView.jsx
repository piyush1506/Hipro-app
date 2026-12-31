import RfqDelivery from '../purchaser/RfqDelivery';
import { ProcurementLanguage, useProcurementText } from '../../ProcurementLanguage';
import React, { useState, useEffect } from 'react';
import {
  Package,
  Users,
  Send,
  CheckCircle,
  Clock,
  IndianRupee,
  ShieldCheck,
  AlertCircle,
  Filter,
  Search,
  Check,
  X,
  FileText,
  Star,
  RefreshCw,
  Award,
  ChevronRight,
  TrendingDown,
  Building2
} from 'lucide-react';
import { API_BASE } from '../../utils/apiConfig.js';

const getAuthHeaders = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
  return token
    ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
    : { 'Content-Type': 'application/json' };
};

export default function ProcurementRFQView({
  selectedLead,
  currentUserRole = 'PURCHASE_PERSON',
  showToastMsg,
  onBack,
  onVendorsAssigned
}) {
  const pt = useProcurementText();
  const [activeTab, setActiveTab] = useState('materials'); // 'materials' | 'labors'
  const [requirementsData, setRequirementsData] = useState(null);
  const [loading, setLoading] = useState(true);

  // RFQ modal state
  const [selectedReq, setSelectedReq] = useState(null);
  const [matchingVendors, setMatchingVendors] = useState([]);
  const [selectedVendorIds, setSelectedVendorIds] = useState([]);
  const [sendingRFQ, setSendingRFQ] = useState(false);
  const [rfqSuccessMsg, setRfqSuccessMsg] = useState('');

  // Compare modal state
  const [comparingReq, setComparingReq] = useState(null);
  const [workDueDate, setWorkDueDate] = useState('');
  const todayIST = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Kolkata'}).format(new Date());
  const [rfqQuotes, setRfqQuotes] = useState([]);
  const awardedQuote = rfqQuotes.find(q => q.status === 'ACCEPTED');
  const [loadingQuotes, setLoadingQuotes] = useState(false);
  const [assigningId, setAssigningId] = useState(null);

  const [availableLeads, setAvailableLeads] = useState([]);
  const [currentLead, setCurrentLead] = useState(selectedLead || null);

  useEffect(() => {
    if (selectedLead?.id) {
      setCurrentLead(selectedLead);
      fetchRequirements(selectedLead.id);
    } else {
      fetchProcurementLeads();
    }
  }, [selectedLead]);

  const fetchProcurementLeads = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/leads?limit=100`, { headers: getAuthHeaders() });
      const data = await res.json();
      if (data.success && Array.isArray(data.leads) && data.leads.length > 0) {
        setAvailableLeads(data.leads);
        // Prioritize leads where Site Engineer created a Requirement (ready for Purchaser)
        const target = data.leads.find(l => ['REQUIREMENTS_CREATED', 'PROCUREMENT_IN_PROGRESS', 'QUOTATIONS_RECEIVED'].includes(l.status)) || data.leads[0];
        setCurrentLead(target);
        if (target) {
          await fetchRequirements(target.id);
        } else {
          setLoading(false);
        }
      } else {
        setLoading(false);
      }
    } catch (e) {
      console.error('Fetch procurement leads error:', e);
      setLoading(false);
    }
  };

  const requirementVersion = React.useRef(0);
  const fetchRequirements = async (leadId, silent = false) => {
    const version = ++requirementVersion.current;
    const id = leadId || currentLead?.id || selectedLead?.id;
    if (!id) {
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/requirements/lead/${id}`, { headers: getAuthHeaders() });
      const data = await res.json();
      if (version !== requirementVersion.current) return;
      if (data.success) {
        setRequirementsData(data.analysis);
      } else {
        setRequirementsData(null);
      }
    } catch (err) {
      if (silent || version !== requirementVersion.current) return;
      console.error('Fetch requirements error:', err);
      setRequirementsData(null);
    } finally {
      if (version === requirementVersion.current) setLoading(false);
    }
  };

  const matchesRequest = React.useRef(0);
  const handleOpenRFQModal = async (reqItem, type) => {
    const version = ++matchesRequest.current;
    setSelectedReq({ ...reqItem, type });
    setSelectedVendorIds([]);
    setMatchingVendors([]);
    setRfqSuccessMsg('');
    try {
      const query = new URLSearchParams({type, requirementId:reqItem.id});
      const res = await fetch(`${API_BASE}/api/v1/rfq/matching?${query}`, { headers: getAuthHeaders() });
      const data = await res.json();
      if (version !== matchesRequest.current) return;
      if (!data.success) throw new Error(data.message);
      setMatchingVendors(data.vendors);
    } catch (err) {
      if (version === matchesRequest.current) showToastMsg?.(err.message || 'Could not load vendors', 'error');
    }
  };

  const handleSendRFQ = async () => {
    if (!selectedReq || selectedVendorIds.length === 0) return;
    setSendingRFQ(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/rfq/send`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          type: selectedReq.type,
          requirementId: selectedReq.id,
          vendorIds: selectedVendorIds
        })
      });
      const data = await res.json();
      if (data.success) {
        setRfqSuccessMsg(data.message);
        showToastMsg?.(data.message, 'success');
        setTimeout(() => {
          setSelectedReq(null);
          fetchRequirements();
        }, 1200);
      } else {
        if (showToastMsg) showToastMsg(data.message || 'Failed to send RFQ', 'error');
        else alert(data.message || 'Failed to send RFQ');
      }
    } catch (e) {
      console.error('Send RFQ error:', e);
      if (showToastMsg) showToastMsg(e?.message || 'Network error while sending RFQ', 'error');
    } finally {
      setSendingRFQ(false);
    }
  };

  const compareVersion = React.useRef(0);
  const handleOpenCompareModal = async (reqItem, type, refresh = false) => {
    if (!refresh) setWorkDueDate('');
    const version = ++compareVersion.current;
    if (!refresh) setRfqQuotes([]);
    if (!refresh) setComparingReq({ ...reqItem, type });
    setLoadingQuotes(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/rfq/compare/${reqItem.id}?type=${type}`, { headers: getAuthHeaders() });
      const data = await res.json();
      if (version !== compareVersion.current) return;
      if (data.success) {
        setRfqQuotes(data.rfqs || []);
      }
    } catch (e) {
      if (version !== compareVersion.current) return;
      console.error('Fetch comparison error:', e);
    } finally {
      if (version === compareVersion.current) setLoadingQuotes(false);
    }
  };

  useEffect(() => {
    const reload = ({ detail }) => {
      if (comparingReq && (!detail.requirementId || comparingReq.id === detail.requirementId)) {
        handleOpenCompareModal(comparingReq, comparingReq.type, true);
      }
      if (currentLead?.id) fetchRequirements(currentLead.id, true);
    };
    window.addEventListener('hipro:procurement', reload);
    return () => window.removeEventListener('hipro:procurement', reload);
  }, [currentLead?.id, comparingReq]);

  const handleAssignWinner = async (rfqId) => {
    if (!confirm(pt("Confirm assignment of this vendor quotation? This will lock in the budget and notify the vendor."))) return;
    setAssigningId(rfqId);
    try {
      const res = await fetch(`${API_BASE}/api/v1/rfq/${rfqId}/assign`, {
        method: 'PATCH',
        body: JSON.stringify({workDueDate: workDueDate || null}),
        headers: getAuthHeaders()
      });
      const data = await res.json();
      if (data.success) {
        showToastMsg?.(data.message || 'Vendor assigned!', 'success');
        setComparingReq(null);
        fetchRequirements();
        if (onVendorsAssigned) onVendorsAssigned();
      } else {
        if (showToastMsg) showToastMsg(data.message || 'Assignment failed', 'error');
        else alert(data.message || 'Assignment failed');
      }
    } catch (e) {
      console.error('Assign error:', e);
    } finally {
      setAssigningId(null);
    }
  };

  const toggleVendorSelection = (id) => {
    if (selectedVendorIds.includes(id)) {
      setSelectedVendorIds(selectedVendorIds.filter(vId => vId !== id));
    } else {
      setSelectedVendorIds([...selectedVendorIds, id]);
    }
  };

  const materials = requirementsData?.materialRequirements || [];
  const labors = requirementsData?.laborRequirements || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/80 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-heading font-extrabold text-xl text-slate-900 tracking-tight">
              {pt("Vendor Quotes & Purchase Desk")}
            </h2>
              <ProcurementLanguage />
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-50 text-cyan-700 border border-cyan-200">
              {pt("Role:")} {currentUserRole}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {pt("Send quote requests to suppliers and labor contractors, compare rates, and award work.")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {availableLeads.length > 0 && (
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
              <span className="text-[10px] text-slate-500 pl-1 uppercase">{pt("Project:")}</span>
              <select
                value={currentLead?.id || ''}
                onChange={(e) => {
                  const found = availableLeads.find(l => l.id === e.target.value);
                  if (found) {
                    setCurrentLead(found);
                    fetchRequirements(found.id);
                  }
                }}
                className="bg-white border-0 rounded-lg px-2 py-1 text-xs font-bold text-slate-800 shadow-xs cursor-pointer focus:ring-1 focus:ring-cyan-500"
              >
                {availableLeads.map(l => (
                  <option key={l.id} value={l.id}>
                    {l.leadNumber} — {l.customerName} ({l.city})
                  </option>
                ))}
              </select>
            </div>
          )}

          {currentLead && !availableLeads.length && (
            <div className="text-right">
              <span className="font-mono font-bold text-xs text-primary-700 bg-primary-50 px-2 py-0.5 rounded border border-primary-200">
                {currentLead.leadNumber}
              </span>
              <p className="text-[11px] text-slate-500 font-semibold">{currentLead.customerName} • {currentLead.city}</p>
            </div>
          )}
          {onBack && (
            <button onClick={onBack} className="px-3 py-1.5 text-xs font-bold text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200">
              {pt("Back")}
            </button>
          )}
        </div>
      </div>

      {/* Material / Labor Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('materials')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'materials'
              ? 'bg-cyan-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>{pt("Material Procurement (")}{materials.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('labors')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'labors'
              ? 'bg-amber-800 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>{pt("Labor Contracts (")}{labors.length})</span>
        </button>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="py-20 text-center bg-white rounded-2xl border border-slate-200">
          <RefreshCw className="w-8 h-8 text-cyan-600 animate-spin mx-auto mb-2" />
          <p className="text-xs text-slate-400">{pt("Loading requirements scope...")}</p>
        </div>
      ) : activeTab === 'materials' ? (
        /* Materials Table */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">{pt("Material Item & Category")}</th>
                <th className="py-3 px-4">{pt("Specification")}</th>
                <th className="py-3 px-3">{pt("Quantity")}</th>
                <th className="py-3 px-3">{pt("Est. Rate")}</th>
                <th className="py-3 px-4">{pt("Procurement Status")}</th>
                <th className="py-3 px-4">{pt("Assigned Vendor")}</th>
                <th className="py-3 px-4 text-right">{pt("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {materials.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400">
                    {pt("No material requirements generated yet for this project.")}
                  </td>
                </tr>
              ) : (
                materials.map(m => (
                  <tr key={m.id} className="hover:bg-slate-50/50">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{pt(m.materialName)}</div>
                      <span className="text-[10px] font-semibold text-cyan-700 bg-cyan-50 px-1.5 py-0.2 rounded border border-cyan-100">
                        {pt(m.materialCategory)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{m.specification || pt('Standard Grade')}</td>
                    <td className="py-3 px-3 font-semibold text-slate-800">{m.quantity} {pt(m.unit)}</td>
                    <td className="py-3 px-3 font-mono font-medium text-slate-700">₹{m.estimatedRate || '–'}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        m.status === 'VENDOR_ASSIGNED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                        m.status === 'QUOTATIONS_RECEIVED' ? 'bg-sky-50 text-sky-700 border-sky-200 animate-pulse' :
                        m.status === 'RFQ_SENT' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                        'bg-amber-50 text-amber-700 border-amber-200'
                      }`}>
                        {pt(m.status).replace(/_/g, ' ')}
                      </span>
                      <RfqDelivery item={m} type="MATERIAL" api={API_BASE} headers={getAuthHeaders}
                        refresh={()=>fetchRequirements(currentLead?.id,true)} />
                    </td>
                    <td className="py-3 px-4">
                      {m.assignedVendor ? (
                        <div>
                          <div className="font-bold text-emerald-700 flex items-center gap-1">
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{m.assignedVendor.businessName || m.assignedVendor.name}</span>
                          </div>
                          <div className="text-[10px] font-mono text-slate-500">₹{m.assignedPrice?.toLocaleString('en-IN')}</div>
                        </div>
                      ) : (
                        <span className="text-slate-400">{pt("Not Assigned")}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {m.status === 'VENDOR_ASSIGNED' ? (
                        <span className="text-xs font-bold text-emerald-600">{pt("Locked")}</span>
                      ) : (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenRFQModal(m, 'MATERIAL')}
                            className="py-1 px-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs shadow-2xs transition-all flex items-center gap-1"
                          >
                            <Send className="w-3 h-3" />
                            <span>{pt(m.rfqs?.length ? 'Invite more' : 'Send RFQ')}</span>
                          </button>

                          {m.status === 'QUOTATIONS_RECEIVED' || (m.rfqs && m.rfqs.length > 0) ? (
                            <button
                              onClick={() => handleOpenCompareModal(m, 'MATERIAL')}
                              className="py-1 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-2xs transition-all flex items-center gap-1"
                            >
                              <Award className="w-3 h-3 text-amber-400" />
                              <span>{pt("Compare (")}{m.rfqs?.length || 0})</span>
                            </button>
                          ) : null}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        /* Labors Table */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">{pt("Labor Trade")}</th>
                <th className="py-3 px-3">{pt("Skill Level")}</th>
                <th className="py-3 px-3">{pt("Workers")}</th>
                <th className="py-3 px-3">{pt("Duration")}</th>
                <th className="py-3 px-4">{pt("Status")}</th>
                <th className="py-3 px-4">{pt("Assigned Vendor")}</th>
                <th className="py-3 px-4 text-right">{pt("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {labors.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400">
                    {pt("No labor requirements generated for this project.")}
                  </td>
                </tr>
              ) : (
                labors.map(l => (
                  <tr key={l.id} className="hover:bg-slate-50/50">
                    <td className="py-3 px-4 font-bold text-slate-900">{pt(l.laborType)}</td>
                    <td className="py-3 px-3 text-slate-600">{pt(l.skillLevel)}</td>
                    <td className="py-3 px-3 font-semibold text-slate-800">{l.numberOfWorkers} {pt("workers")}</td>
                    <td className="py-3 px-3 font-semibold text-slate-800">{l.durationDays} {pt("days")}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        l.status === 'VENDOR_ASSIGNED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                        l.status === 'QUOTATIONS_RECEIVED' ? 'bg-sky-50 text-sky-700 border-sky-200 animate-pulse' :
                        l.status === 'RFQ_SENT' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                        'bg-amber-50 text-amber-700 border-amber-200'
                      }`}>
                        {pt(l.status).replace(/_/g, ' ')}
                      </span>
                      <RfqDelivery item={l} type="LABOR" api={API_BASE} headers={getAuthHeaders}
                        refresh={()=>fetchRequirements(currentLead?.id,true)} />
                    </td>
                    <td className="py-3 px-4">
                      {l.assignedVendor ? (
                        <div>
                          <div className="font-bold text-emerald-700 flex items-center gap-1">
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{l.assignedVendor.businessName || l.assignedVendor.name}</span>
                          </div>
                          <div className="text-[10px] font-mono text-slate-500">₹{l.assignedPrice?.toLocaleString('en-IN')}</div>
                        </div>
                      ) : (
                        <span className="text-slate-400">{pt("Not Assigned")}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {l.status === 'VENDOR_ASSIGNED' ? (
                        <span className="text-xs font-bold text-emerald-600">{pt("Locked")}</span>
                      ) : (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenRFQModal(l, 'LABOR')}
                            className="py-1 px-2.5 rounded-lg bg-amber-800 hover:bg-amber-900 text-white font-bold text-xs shadow-2xs transition-all flex items-center gap-1"
                          >
                            <Send className="w-3 h-3" />
                            <span>{pt(l.rfqs?.length ? 'Invite more' : 'Send RFQ')}</span>
                          </button>

                          {l.status === 'QUOTATIONS_RECEIVED' || (l.rfqs && l.rfqs.length > 0) ? (
                            <button
                              onClick={() => handleOpenCompareModal(l, 'LABOR')}
                              className="py-1 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-2xs transition-all flex items-center gap-1"
                            >
                              <Award className="w-3 h-3 text-amber-400" />
                              <span>{pt("Compare (")}{l.rfqs?.length || 0})</span>
                            </button>
                          ) : null}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal: Send RFQ to matching vendors */}
      {selectedReq && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-heading font-bold text-base text-slate-900">
                  {pt("Send RFQ for")} {pt(selectedReq.materialName || selectedReq.laborType)}
                </h3>
                <p className="text-xs text-slate-500">
                  {pt("Select")} {selectedReq.type === 'MATERIAL' ? pt("Material Suppliers") : pt("Labor Contractors")} {pt("to receive this quotation request.")}
                </p>
              </div>
              <button onClick={() => setSelectedReq(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {rfqSuccessMsg && (
              <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl text-xs font-bold border border-emerald-200">
                {rfqSuccessMsg}
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                {pt("Matching Active Vendors (")}{matchingVendors.length} {pt("found)")}
              </label>

              <div className="max-h-60 overflow-y-auto space-y-1.5 border border-slate-200 rounded-xl p-2">
                {matchingVendors.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    {pt("No new approved")} {selectedReq.type} {pt("vendors match this category.")}
                  </p>
                ) : (
                  matchingVendors.map(v => {
                    const isSelected = selectedVendorIds.includes(v.id);
                    return (
                      <div
                        key={v.id}
                        onClick={() => toggleVendorSelection(v.id)}
                        className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between text-xs ${
                          isSelected
                            ? 'bg-primary-50 border-primary-500 text-primary-900'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <div className="font-bold text-slate-900 flex items-center gap-1.5">
                            <span>{v.businessName || v.name}</span>
                            <span className="text-[10px] font-bold text-yellow-500 flex items-center">
                              ★ {v.rating || 5.0}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {v.city} {pt("• Exp:")} {v.experience || '3+ Yrs'} {pt("• Type:")} {v.vendorType}
                          </p>
                        </div>

                        <div className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                          isSelected ? 'bg-primary-600 border-primary-600 text-white' : 'border-slate-300'
                        }`}>
                          {isSelected && <Check className="w-3.5 h-3.5" />}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="pt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setSelectedReq(null)}
                className="flex-1 py-2 text-slate-600 bg-slate-100 rounded-xl font-bold text-xs"
              >
                {pt("Cancel")}
              </button>
              <button
                type="button"
                disabled={sendingRFQ || selectedVendorIds.length === 0}
                onClick={handleSendRFQ}
                className="flex-1 py-2 text-white bg-primary-600 hover:bg-primary-700 rounded-xl font-bold text-xs shadow-xs disabled:opacity-50"
              >
                {sendingRFQ ? pt("Sending...") : `${pt('Send RFQ to')} (${selectedVendorIds.length}) ${pt('Vendors')}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Compare Quotations Side-by-Side & Assign Winner */}
      {comparingReq && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-heading font-bold text-base text-slate-900 flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-500" />
                  <span>{pt("Vendor Quotation Matrix:")} {pt(comparingReq.materialName || comparingReq.laborType)}</span>
                </h3>
                <p className="text-xs text-slate-500">
                  {pt("Compare vendor price quotes, delivery timelines, and quality specifications to award the contract.")}
                </p>
              </div>
              <button onClick={() => setComparingReq(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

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
              {loadingQuotes ? (
              <div className="py-12 text-center">
                <RefreshCw className="w-6 h-6 animate-spin text-primary-500 mx-auto mb-2" />
                <p className="text-xs text-slate-400">{pt("Loading quotations...")}</p>
              </div>
            ) : rfqQuotes.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                {pt("No vendor quotations received yet. RFQs are still pending vendor response.")}
              </div>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {rfqQuotes.map((q, idx) => {
                  const isAccepted = q.status === 'ACCEPTED';
                  const isQuoted = q.status === 'QUOTED';

                  return (
                    <div
                      key={q.id}
                      className={`p-4 rounded-xl border transition-all text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                        isAccepted
                          ? 'bg-emerald-50/70 border-emerald-300'
                          : idx === 0
                          ? 'bg-white border-amber-300 shadow-2xs'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 text-sm">
                            {q.vendor?.businessName || q.vendor?.name}
                          </span>
                          <span className="text-yellow-500 font-bold flex items-center text-xs">
                            ★ {q.vendor?.rating || 5.0}
                          </span>
                          {idx === 0 && isQuoted && (
                            <span className="px-2 py-0.5 rounded text-[9px] font-extrabold uppercase bg-amber-100 text-amber-800 border border-amber-300">
                              {pt("Lowest Price")}
                            </span>
                          )}
                        </div>

                        <div className="text-slate-600 text-[11px] space-x-3">
                          <span>{pt("Timeline:")} <strong>{q.quotedTimeline || 'Immediate'}</strong></span>
                          <span>•</span>
                          <span>{pt("Quality:")} <strong>{q.qualityDetails || 'Standard Grade Verified'}</strong></span>
                        </div>

                        {q.quotedNotes && (
                          <p className="text-[11px] text-slate-500 italic">"{q.quotedNotes}"</p>
                        )}
                      </div>

                      <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
                        <div className="text-right">
                          <div className="font-mono font-extrabold text-base text-slate-900">
                            {q.quotedPrice ? `₹${q.quotedPrice.toLocaleString('en-IN')}` : pt("Pending Quote")}
                          </div>
                          <span className="text-[10px] text-slate-400 uppercase font-semibold">{pt("Quoted Amount")}</span>
                        </div>

                        {isAccepted ? (
                          <span className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-xs flex items-center gap-1 shadow-2xs">
                            <Check className="w-3.5 h-3.5" /> {pt("Awarded")}
                          </span>
                        ) : isQuoted ? (
                          <button
                            onClick={() => handleAssignWinner(q.id)}
                            disabled={Boolean(assigningId) || Boolean(workDueDate && workDueDate < todayIST)}
                            className="py-1.5 px-4 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs shadow-2xs transition-all disabled:opacity-50"
                          >
                            {assigningId === q.id ? pt("Assigning...") : pt("Assign Vendor")}
                          </button>
                        ) : (
                          <span className="text-slate-400 text-xs italic">{pt("Awaiting Response")}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
