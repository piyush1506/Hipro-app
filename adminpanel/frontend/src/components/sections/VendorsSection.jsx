import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft, Building2, Check, Edit2, ExternalLink, FileText, Globe,
  MessageCircle, PhoneCall, Plus, Receipt, RefreshCw, Scale, Search, Send,
  Shield, ShieldCheck, Star, Trash2, UserPlus, Users, Video, X,
} from 'lucide-react';
import { AskQuotationModal, HiproWebSyncModal } from './HiproWebSyncModals.jsx';

const DEFAULT_VENDOR_FORM = {
  name: '', businessName: '', phone: '', email: '', state: 'Rajasthan',
  city: 'Bhilwara', category: 'Services', specialization: 'Waterproofing & Leakage',
  experience: '3+ Years', status: 'active', rating: 4.5, minCharge: '500', imageUrl: '',
};

const FALLBACK_DOMAINS = [
  { id: 'ALL', name: 'All Domains' },
  { id: 'Services', name: 'Home & Civil Services' },
  { id: 'Adventure', name: 'Adventure & Sports Operators' },
];

const FALLBACK_CATEGORIES = [
  { id: 'waterproofing', name: 'Waterproofing', slug: 'waterproofing' },
  { id: 'civil', name: 'Civil & Masonry', slug: 'civil' },
  { id: 'plumbing', name: 'Plumbing', slug: 'plumbing' },
  { id: 'electrical', name: 'Electrical', slug: 'electrical' },
  { id: 'painting', name: 'Painting', slug: 'painting' },
  { id: 'paragliding', name: 'Paragliding', slug: 'paragliding' },
  { id: 'safari', name: 'Desert Safari', slug: 'safari' },
  { id: 'rafting', name: 'River Rafting', slug: 'rafting' },
];

const SERVICES_SPECS = [
  'Waterproofing & Leakage', 'Civil Construction & Masonry', 'Plumbing & Sanitation',
  'Electrical & Wiring', 'Painting & Finishing', 'Renovation & Carpentry',
  'General Maintenance', 'General Repair',
];

const ADVENTURE_SPECS = [
  'Paragliding & Microlight Flights', 'Desert Safari & Dune Bashing',
  'River Rafting & Kayaking', 'Trekking & Mountain Expeditions',
];

const isVideoMedia = (url) =>
  Boolean(url && typeof url === 'string' && (url.match(/\.(mp4|webm|ogg|mov)$/i) || url.includes('/videos/')));

const openWhatsApp = (phone, text = '') => {
  const clean = (phone || '').replace(/[^0-9]/g, '');
  const num = clean.length === 10 ? `91${clean}` : clean;
  window.open(`https://wa.me/${num}?text=${encodeURIComponent(text)}`, '_blank');
};

const getAuthHeaders = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
  return token
    ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
    : { 'Content-Type': 'application/json' };
};

const statusBadge = (s) =>
  s === 'active' ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : s === 'busy' ? 'bg-amber-50 text-amber-700 border-amber-200'
      : 'bg-slate-100 text-slate-600 border-slate-200';

const quoteBadge = (s) =>
  s === 'assigned' || s === 'accepted' ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : s === 'submitted' ? 'bg-blue-50 text-blue-700 border-blue-200'
      : s === 'rejected' ? 'bg-red-50 text-red-700 border-red-200'
        : 'bg-slate-100 text-slate-600 border-slate-200';

/** Vendor Network management tab: directory, detail KYC/GST view, comparison, quotes & assignment. */
export default function VendorsSection(props) {
  const API_BASE = props.API_BASE || '';
  const showToastMsg = props.showToastMsg || (() => {});
  const onNavigateTo = props.onNavigateTo || (() => {});
  const operationalCities = props.operationalCities || [];
  const requests = props.requests || [];

  const [vendors, setVendors] = useState(props.vendors || []);
  const [vendorQuotesHistory, setVendorQuotesHistory] = useState(props.vendorQuotesHistory || []);
  const [vendorPerformanceStats, setVendorPerformanceStats] = useState(props.vendorPerformanceStats || {});
  const [categoryPills, setCategoryPills] = useState(props.categoryPills || []);
  const [domainTabs, setDomainTabs] = useState(props.domainTabs || []);

  const [activeSubView, setActiveSubView] = useState(props.initialQuoteRequestId ? 'share' : 'manage');
  const [searchQuery, setSearchQuery] = useState('');
  const [vendorCategoryFilter, setVendorCategoryFilter] = useState('ALL');
  const [vendorCityFilter, setVendorCityFilter] = useState('ALL');
  const [priorityVendors, setPriorityVendors] = useState([]);
  const [selectedVendorsForComparison, setSelectedVendorsForComparison] = useState([]);
  const [showSelectedComparisonOnly, setShowSelectedComparisonOnly] = useState(false);

  const [viewVendorDetail, setViewVendorDetail] = useState(false);
  const [selectedVendorDetail, setSelectedVendorDetail] = useState(null);
  const [vendorDetailLoading, setVendorDetailLoading] = useState(false);
  const [vendorDetailTab, setVendorDetailTab] = useState('overview');
  const [isVerifyingKYC, setIsVerifyingKYC] = useState(false);
  const [isUpdatingVendorStatus, setIsUpdatingVendorStatus] = useState(false);
  const [adminVerifyingGst, setAdminVerifyingGst] = useState(false);
  const [vendorGstVerification, setVendorGstVerification] = useState({});

  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState(null);
  const [vendorForm, setVendorForm] = useState(DEFAULT_VENDOR_FORM);

  const [quoteRequestId, setQuoteRequestId] = useState(props.initialQuoteRequestId || null);
  const [vendorQuotes, setVendorQuotes] = useState([]);
  const [assignedVendor, setAssignedVendor] = useState(null);
  const [vendorQuoteInputs, setVendorQuoteInputs] = useState({});

  const [hiproSyncModalOpen, setHiproSyncModalOpen] = useState(false);
  const [askQuotationTarget, setAskQuotationTarget] = useState(null);
  const [requirementDispatches, setRequirementDispatches] = useState([]);
  const [isRefreshingVendor, setIsRefreshingVendor] = useState(false);

  useEffect(() => { if (Array.isArray(props.vendors)) setVendors(props.vendors); }, [props.vendors]);
  useEffect(() => { if (Array.isArray(props.vendorQuotesHistory)) setVendorQuotesHistory(props.vendorQuotesHistory); }, [props.vendorQuotesHistory]);
  useEffect(() => { if (props.vendorPerformanceStats) setVendorPerformanceStats(props.vendorPerformanceStats); }, [props.vendorPerformanceStats]);
  useEffect(() => { if (Array.isArray(props.categoryPills)) setCategoryPills(props.categoryPills); }, [props.categoryPills]);
  useEffect(() => { if (Array.isArray(props.domainTabs)) setDomainTabs(props.domainTabs); }, [props.domainTabs]);
  useEffect(() => {
    if (props.initialQuoteRequestId) { setQuoteRequestId(props.initialQuoteRequestId); setActiveSubView('share'); }
  }, [props.initialQuoteRequestId]);

  const requestJson = async (path, options = {}) => {
    const res = await fetch(`${API_BASE}${path}`, options);
    return { ok: res.ok, data: await res.json() };
  };

  const runMutation = async (path, { method = 'PATCH', body, setLoading, errorMsg, networkMsg, onSuccess }) => {
    setLoading?.(true);
    try {
      const { ok, data } = await requestJson(path, {
        method,
        ...(body !== undefined ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
      });
      if (ok && data.success) await onSuccess(data);
      else showToastMsg(data.message || errorMsg, 'error');
    } catch {
      showToastMsg(networkMsg || errorMsg, 'error');
    } finally {
      setLoading?.(false);
    }
  };

  const patchVendorField = (vendorId, patch) => {
    setSelectedVendorDetail((prev) => (prev?.id === vendorId ? { ...prev, ...patch } : prev));
    setVendors((prev) => prev.map((v) => (v.id === vendorId ? { ...v, ...patch } : v)));
  };

  const fetchCategories = async () => {
    try {
      const { data } = await requestJson('/api/v1/vendors/categories');
      if (!data.success || !Array.isArray(data.categories)) return;
      setCategoryPills(data.categories);
      const svc = data.categories.filter((c) => (c.category || '').toLowerCase() !== 'adventure');
      const adv = data.categories.filter((c) => (c.category || '').toLowerCase() === 'adventure');
      setDomainTabs([
        { id: 'ALL', name: 'All Domains', count: vendors.length },
        { id: 'Services', name: 'Home & Civil Services', count: svc.reduce((s, c) => s + (c.vendorCount || 0), 0) },
        { id: 'Adventure', name: 'Adventure & Sports Operators', count: adv.reduce((s, c) => s + (c.vendorCount || 0), 0) },
      ]);
    } catch (e) { console.error('Failed to fetch categories:', e); }
  };

  const fetchVendorQuotesHistory = async (vendorList = vendors) => {
    try {
      const { data } = await requestJson('/api/v1/vendors/quotes', { headers: getAuthHeaders() });
      if (!data.success || !Array.isArray(data.quotes)) return;
      setVendorQuotesHistory(data.quotes);
      const stats = {};
      data.quotes.forEach((q) => {
        const s = (stats[q.vendorId] ||= { totalQuotes: 0, totalValue: 0, assignedCount: 0 });
        s.totalQuotes += 1;
        s.totalValue += q.quotePrice || 0;
        if (q.status === 'assigned' || q.status === 'accepted') s.assignedCount += 1;
      });
      const finalStats = {};
      vendorList.forEach((v) => { finalStats[v.id] = { ...stats[v.id], vendorName: v.name, businessName: v.businessName }; });
      setVendorPerformanceStats(finalStats);
    } catch (e) { console.error('Failed to fetch vendor quotes history:', e); }
  };

  const refreshVendors = async () => {
    if (props.fetchVendors) { await props.fetchVendors(); }
    try {
      const { data } = await requestJson('/api/v1/vendors');
      if (data.success && Array.isArray(data.vendors)) {
        setVendors(data.vendors);
        await Promise.all([fetchCategories(), fetchVendorQuotesHistory(data.vendors)]);
      }
    } catch (e) { console.error('Failed to fetch vendors:', e); }
  };

  const fetchRequirementDispatches = async () => {
    try {
      const { ok, data } = await requestJson('/api/v1/empanelment/requirements', {
        headers: getAuthHeaders(),
      });
      if (ok && data.success && Array.isArray(data.dispatches)) {
        setRequirementDispatches(data.dispatches);
      }
    } catch (_) {}
  };

  useEffect(() => {
    fetchRequirementDispatches();
  }, []);

  const handleUpdateDispatchStatus = async (dispatchId, status) => {
    try {
      const { ok, data } = await requestJson(`/api/v1/empanelment/requirements/${dispatchId}/status`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ status }),
      });
      if (ok && data.success) {
        setRequirementDispatches((prev) =>
          prev.map((d) => (d.id === dispatchId ? { ...d, status: data.dispatch.status } : d))
        );
        showToastMsg(`Requirement marked ${status}`, 'success');
      } else {
        showToastMsg(data.error || 'Failed to update status', 'error');
      }
    } catch {
      showToastMsg('Network error updating status', 'error');
    }
  };

  const handleLiveRefreshVendor = async (vendorId) => {
    setIsRefreshingVendor(true);
    try {
      const { ok, data } = await requestJson(`/api/v1/empanelment/refresh-vendor/${vendorId}`, {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      if (ok && data.success && data.vendor) {
        setSelectedVendorDetail((prev) => (prev ? { ...prev, ...data.vendor } : data.vendor));
        patchVendorField(vendorId, data.vendor);
        showToastMsg(data.message || 'Live data refreshed from Hindustan Projects', 'success');
      } else {
        showToastMsg(data.error || 'Could not refresh live vendor data', 'error');
      }
    } catch {
      showToastMsg('Network error refreshing vendor', 'error');
    } finally {
      setIsRefreshingVendor(false);
    }
  };

  const handleOpenVendorDetail = async (vendor) => {
    if (!vendor) return;
    setSelectedVendorDetail(vendor);
    setViewVendorDetail(true);
    setVendorDetailTab('overview');
    setVendorDetailLoading(true);
    try {
      const { data } = await requestJson(`/api/v1/vendors/${vendor.id}`);
      if (data.success && data.vendor) setSelectedVendorDetail(data.vendor);
    } catch (e) { console.error('Failed to load full vendor detail:', e); }
    finally { setVendorDetailLoading(false); }
  };

  const handleToggleVendorKYCStatus = (vendorId, currentVerified) => {
    const nextStatus = !currentVerified;
    return runMutation(`/api/v1/vendors/${vendorId}/verify-kyc`, {
      body: { documentsVerified: nextStatus }, setLoading: setIsVerifyingKYC,
      errorMsg: 'Failed to update KYC status', networkMsg: 'Network error updating KYC status',
      onSuccess: () => {
        showToastMsg(`Vendor KYC ${nextStatus ? 'Verified & Approved' : 'marked Unverified'}!`, 'success');
        patchVendorField(vendorId, { documentsVerified: nextStatus });
        props.fetchVendors?.();
      },
    });
  };

  const handleAdminVerifyVendorGST = (vendorId, gstin) => {
    if (!gstin) { showToastMsg('Vendor has not provided a GSTIN number.', 'error'); return; }
    return runMutation(`/api/v1/gst/vendor/${vendorId}/verify`, {
      method: 'POST', body: { gstin }, setLoading: setAdminVerifyingGst,
      errorMsg: 'GSTIN verification failed with NIC portal.', networkMsg: 'Network error verifying GSTIN with server.',
      onSuccess: (data) => {
        if (!data.gstinDetails) { showToastMsg('GSTIN verification failed with NIC portal.', 'error'); return; }
        showToastMsg(`GSTIN Verified: ${data.gstinDetails.tradeName || data.gstinDetails.legalName} (${data.gstinDetails.status})`, 'success');
        setVendorGstVerification((p) => ({ ...p, [vendorId]: data.gstinDetails }));
        if (data.vendor) patchVendorField(vendorId, data.vendor);
        props.fetchVendors?.();
      },
    });
  };

  const handleQuickUpdateVendorStatus = (vendorId, newStatus) =>
    runMutation(`/api/v1/vendors/${vendorId}/status`, {
      body: { status: newStatus }, setLoading: setIsUpdatingVendorStatus,
      errorMsg: 'Failed to update vendor status', networkMsg: 'Network error updating vendor status',
      onSuccess: () => {
        showToastMsg(`Vendor status updated to ${newStatus.toUpperCase()}`, 'success');
        patchVendorField(vendorId, { status: newStatus });
        props.fetchVendors?.();
      },
    });

  const handleSaveVendor = (e) => {
    e.preventDefault();
    return runMutation(editingVendor ? `/api/v1/vendors/${editingVendor.id}` : '/api/v1/vendors', {
      method: editingVendor ? 'PUT' : 'POST', body: vendorForm,
      errorMsg: 'Failed to save vendor', networkMsg: 'Network error saving vendor',
      onSuccess: async () => {
        showToastMsg(editingVendor ? 'Vendor updated successfully!' : 'New vendor connected successfully!', 'success');
        if (editingVendor) patchVendorField(editingVendor.id, vendorForm);
        setVendorModalOpen(false); setEditingVendor(null); setVendorForm(DEFAULT_VENDOR_FORM);
        await refreshVendors();
      },
    });
  };

  const handleDeleteVendor = (vendorId) => {
    if (!window.confirm('Are you sure you want to remove this vendor?')) return;
    return runMutation(`/api/v1/vendors/${vendorId}`, {
      method: 'DELETE', errorMsg: 'Failed to remove vendor', networkMsg: 'Network error removing vendor',
      onSuccess: async () => { showToastMsg('Vendor removed successfully', 'success'); await refreshVendors(); },
    });
  };

  const handleToggleVendorStatus = (vendor) => {
    const nextStatus = vendor.status === 'active' ? 'inactive' : 'active';
    return runMutation(`/api/v1/vendors/${vendor.id}`, {
      method: 'PUT', body: { status: nextStatus },
      errorMsg: 'Failed to toggle vendor status', networkMsg: 'Failed to toggle vendor status',
      onSuccess: async () => {
        showToastMsg(`Vendor marked ${nextStatus === 'active' ? 'Active' : 'Inactive'}`, 'success');
        patchVendorField(vendor.id, { status: nextStatus });
        await refreshVendors();
      },
    });
  };

  const handleToggleVendorPriority = (vendorId) => {
    setPriorityVendors((prev) => {
      const exists = prev.includes(vendorId);
      showToastMsg(exists ? 'Removed from Priority Vendors' : 'Added to Priority Vendors', exists ? 'info' : 'success');
      return exists ? prev.filter((id) => id !== vendorId) : [...prev, vendorId];
    });
  };

  const handleVendorInputChange = (vendorId, field, value) =>
    setVendorQuoteInputs((prev) => ({ ...prev, [vendorId]: { ...(prev[vendorId] || {}), [field]: value } }));

  const handleSubmitVendorQuote = async (vendorId, quotePrice, notes, timeline) => {
    if (!quoteRequestId) return;
    const parsedPrice = parseFloat(quotePrice);
    if (Number.isNaN(parsedPrice) || parsedPrice <= 0) { showToastMsg('Please enter a valid quotation price', 'error'); return; }
    const newQuote = {
      vendorId, quotePrice: parsedPrice, notes: notes || '',
      estimatedTimeline: timeline || '1-2 Working Days', status: 'submitted', createdAt: new Date().toISOString(),
    };
    try {
      const { data } = await requestJson('/api/v1/vendors/quotes', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: quoteRequestId, vendorId, quotePrice: parsedPrice, notes: notes || '', estimatedTimeline: timeline || '1-2 Working Days', submittedBy: 'Vendor Portal' }),
      });
      if (data.success) {
        showToastMsg('Vendor quotation received!', 'success');
        setVendorQuotes((prev) => [...prev.filter((q) => q.vendorId !== vendorId), newQuote]);
      } else showToastMsg(data.message || 'Failed to submit quotation', 'error');
    } catch {
      setVendorQuotes((prev) => [...prev.filter((q) => q.vendorId !== vendorId), newQuote]);
      showToastMsg('Quotation recorded (offline mode)', 'success');
    }
  };

  const handleAssignVendor = async (vendorId) => {
    if (!quoteRequestId) { showToastMsg('No request selected', 'error'); return; }
    const vendor = vendors.find((v) => v.id === vendorId);
    const quote = vendorQuotes.find((q) => q.vendorId === vendorId);
    if (!vendor) { showToastMsg('Vendor not found', 'error'); return; }
    const price = quote ? quote.quotePrice : 0;
    try {
      const { data } = await requestJson(`/api/v1/requests/${quoteRequestId}/assign-vendor`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vendorId, vendorName: vendor.name, quotePrice: price,
          assignedVendorId: vendorId, assignedVendorName: vendor.name,
          assignedQuotePrice: price, assignedBy: props.currentUserRole || 'Super Admin',
        }),
      });
      if (data.success) {
        setAssignedVendor({ vendorId, quotePrice: price });
        showToastMsg(`Assigned to ${vendor.name} (${vendor.businessName})`, 'success');
        props.onVendorAssigned?.();
      } else showToastMsg(data.message || 'Failed to assign vendor', 'error');
    } catch {
      setAssignedVendor({ vendorId, quotePrice: price });
      showToastMsg(`Assigned to ${vendor.name} (offline mode)`, 'success');
    }
  };

  const cityOptions = useMemo(() => Array.from(new Set([
    ...operationalCities.map((c) => (typeof c === 'string' ? c : c.name)).filter(Boolean),
    ...vendors.map((v) => v.city).filter(Boolean),
  ])), [operationalCities, vendors]);

  const effectiveDomains = useMemo(() => {
    const tabs = domainTabs.length > 0 ? domainTabs : FALLBACK_DOMAINS;
    return tabs.map((tab) => ({
      ...tab,
      count: tab.id === 'ALL' ? vendors.length
        : tab.id === 'Services' ? vendors.filter((v) => !(v.category || '').toLowerCase().includes('adventure')).length
          : tab.id === 'Adventure' ? vendors.filter((v) => (v.category || '').toLowerCase().includes('adventure')).length
            : tab.count,
    }));
  }, [domainTabs, vendors]);

  const effectiveSpecs = categoryPills.length > 0 ? categoryPills : FALLBACK_CATEGORIES;

  const filteredVendors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const f = vendorCategoryFilter.toLowerCase();
    return vendors.filter((v) => {
      const matchesSearch = !q || [v.name, v.businessName, v.city, v.category, v.specialization, v.phone].some((val) => (val || '').toLowerCase().includes(q));
      const matchesCat = vendorCategoryFilter === 'ALL' || (v.category || '').toLowerCase().includes(f) || (v.specialization || '').toLowerCase().includes(f);
      const matchesCity = vendorCityFilter === 'ALL' || (v.city || '').toLowerCase() === vendorCityFilter.toLowerCase();
      return matchesSearch && matchesCat && matchesCity;
    });
  }, [vendors, searchQuery, vendorCategoryFilter, vendorCityFilter]);

  const comparisonVendors = showSelectedComparisonOnly && selectedVendorsForComparison.length > 0
    ? vendors.filter((v) => selectedVendorsForComparison.includes(v.id))
    : vendors;

  const activeRequest = useMemo(() => requests.find((r) => r.id === quoteRequestId) || null, [requests, quoteRequestId]);
  const openEditModal = (vendor) => { setEditingVendor(vendor); setVendorForm({ ...DEFAULT_VENDOR_FORM, ...vendor }); setVendorModalOpen(true); };

  return (
    <div className="space-y-4">
      {viewVendorDetail && selectedVendorDetail ? (
        <VendorDetailView
          vendor={selectedVendorDetail} loading={vendorDetailLoading}
          activeTab={vendorDetailTab} setActiveTab={setVendorDetailTab}
          isVerifyingKYC={isVerifyingKYC} isUpdatingStatus={isUpdatingVendorStatus}
          adminVerifyingGst={adminVerifyingGst} gstVerification={vendorGstVerification[selectedVendorDetail.id]}
          onBack={() => { setViewVendorDetail(false); setSelectedVendorDetail(null); }}
          onEdit={() => openEditModal(selectedVendorDetail)}
          onToggleKYC={() => handleToggleVendorKYCStatus(selectedVendorDetail.id, selectedVendorDetail.documentsVerified)}
          onUpdateStatus={(status) => handleQuickUpdateVendorStatus(selectedVendorDetail.id, status)}
          onVerifyGST={() => handleAdminVerifyVendorGST(selectedVendorDetail.id, selectedVendorDetail.gstinNumber)}
          onNavigateRequests={() => { setViewVendorDetail(false); onNavigateTo('requests'); }}
          onAskQuotation={() => setAskQuotationTarget({ vendor: selectedVendorDetail })}
          onLiveRefresh={() => handleLiveRefreshVendor(selectedVendorDetail.id)}
          isRefreshingVendor={isRefreshingVendor}
        />
      ) : (
        <>
          <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Vendor Network &amp; Quotation Assignment</h2>
              <p className="text-xs text-slate-500">Sync live vendors from Hindustan Projects (Hipro-Web), request quotations, and assign work.</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
              <button type="button" onClick={() => setHiproSyncModalOpen(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg">
                <Globe className="w-3.5 h-3.5 text-blue-600" /><span>Sync Hipro-Web</span>
              </button>
              <button type="button" onClick={() => { setEditingVendor(null); setVendorForm(DEFAULT_VENDOR_FORM); setVendorModalOpen(true); }} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg">
                <Plus className="w-3.5 h-3.5" /><span>Add Vendor</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              ['Connected Vendors', vendors.length, 'text-slate-900'],
              ['Pending Quotes', vendorQuotes.length, 'text-blue-600'],
              ['Assigned Jobs', assignedVendor ? 1 : 0, 'text-emerald-600'],
              ['Assigned Quote', assignedVendor ? `₹${assignedVendor.quotePrice.toLocaleString('en-IN')}` : '–', 'text-slate-900'],
            ].map(([label, value, cls]) => (
              <div key={label} className="bg-white p-3.5 rounded-xl border border-slate-200">
                <div className="text-xs font-medium text-slate-500">{label}</div>
                <div className={`text-xl font-bold mt-0.5 ${cls}`}>{value}</div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto">
            {[
              ['manage', 'Manage Vendors'],
              ['requirements', `Quotation Requests (${requirementDispatches.length})`],
              ['comparison', 'Vendor Comparison'],
              ['quotes', 'Quotation History'],
              ['share', 'Share Request & Collect Quotes'],
            ].map(([id, label]) => (
              <button key={id} type="button" onClick={() => { setActiveSubView(id); if (id !== 'share') setQuoteRequestId(null); }} className={`px-3.5 py-2 text-xs font-semibold border-b-2 whitespace-nowrap ${activeSubView === id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-600 hover:text-slate-900'}`}>
                {label}
              </button>
            ))}
          </div>

          {activeSubView === 'manage' && (
            <DataTable
              header={
                <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {effectiveDomains.map((tab) => (
                      <button key={tab.id} type="button" onClick={() => setVendorCategoryFilter(tab.id)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${vendorCategoryFilter === tab.id ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}>
                        {tab.name} ({tab.count ?? 0})
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <select value={effectiveSpecs.some((c) => (c.slug || c.id || '').toLowerCase() === vendorCategoryFilter.toLowerCase()) ? vendorCategoryFilter : ''} onChange={(e) => setVendorCategoryFilter(e.target.value || 'ALL')} className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
                      <option value="">All Specializations</option>
                      {effectiveSpecs.map((cat) => <option key={cat.id} value={cat.slug || cat.id}>{cat.name}</option>)}
                    </select>
                    <select value={vendorCityFilter} onChange={(e) => setVendorCityFilter(e.target.value)} className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
                      <option value="ALL">All Cities</option>
                      {cityOptions.map((city) => <option key={city} value={city}>{city}</option>)}
                    </select>
                    <div className="relative w-full sm:w-56">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search vendors..." className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-blue-500" />
                    </div>
                  </div>
                </div>
              }
              columns={[['Vendor & Business'], ['Contact'], ['Category & Trade'], ['City & Experience'], ['Rating'], ['Status', 'text-right'], ['Priority', 'text-center'], ['Actions', 'text-right']]}
              emptyNode={
                <div className="py-4 text-slate-500">
                  <Users className="w-6 h-6 mx-auto text-slate-300 mb-2" />
                  <div className="font-semibold text-sm text-slate-700">No vendors found</div>
                  <div className="text-xs text-slate-400">Adjust filters or click "Add Vendor" to connect a contractor.</div>
                </div>
              }
              rows={filteredVendors.map((vendor) => {
                const isPriority = priorityVendors.includes(vendor.id);
                return (
                  <tr key={vendor.id} onClick={() => handleOpenVendorDetail(vendor)} className="hover:bg-slate-50 cursor-pointer">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5 flex-wrap">
                        <span>{vendor.name}</span>
                        {vendor.empanelmentTrackingId && (
                          <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-mono text-[10px] font-bold">
                            {vendor.empanelmentTrackingId}
                          </span>
                        )}
                      </div>
                      <div className="text-slate-500">{vendor.businessName}</div>
                    </td>
                    <td className="py-3 px-4"><div className="text-slate-700 font-mono">{vendor.phone}</div><div className="text-slate-500">{vendor.email || '—'}</div></td>
                    <td className="py-3 px-4"><div className="font-medium text-blue-700">{vendor.category || 'Services'}</div><div className="text-slate-500">{vendor.specialization}</div></td>
                    <td className="py-3 px-4"><div className="text-slate-800">{[vendor.city, vendor.state].filter(Boolean).join(', ')}</div><div className="text-slate-500">{vendor.experience}</div></td>
                    <td className="py-3 px-4 font-semibold text-slate-800"><span className="text-amber-500 mr-1">★</span>{vendor.rating ?? '4.5'}</td>
                    <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <button type="button" onClick={() => handleToggleVendorStatus(vendor)} className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${statusBadge(vendor.status)}`}>
                        {vendor.status === 'active' ? 'Active' : vendor.status === 'busy' ? 'Busy' : 'Inactive'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                      <button type="button" onClick={() => handleToggleVendorPriority(vendor.id)} className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${isPriority ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>
                        {isPriority ? 'Priority' : 'Standard'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => setAskQuotationTarget({ vendor })} className="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold inline-flex items-center gap-1" title="Ask for Quotation / Give Requirement">
                          <Send className="w-3 h-3" /><span>Quote</span>
                        </button>
                        <button type="button" onClick={() => openEditModal(vendor)} className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50" title="Edit Vendor"><Edit2 className="w-3.5 h-3.5" /></button>
                        <button type="button" onClick={() => handleDeleteVendor(vendor.id)} className="p-1.5 rounded-lg text-red-600 hover:bg-red-50" title="Remove Vendor"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            />
          )}

          {activeSubView === 'requirements' && (
            <DataTable
              header={
                <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Dispatched Quotation Requests &amp; Requirements</h3>
                    <p className="text-xs text-slate-500">Requirements and quotation requests sent to Hindustan Projects &amp; local vendors.</p>
                  </div>
                  <button type="button" onClick={fetchRequirementDispatches} className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1">
                    <RefreshCw className="w-3.5 h-3.5" /><span>Refresh</span>
                  </button>
                </div>
              }
              columns={[['Dispatch #'], ['Vendor'], ['Requirement & Scope'], ['Budget / Date'], ['Status']]}
              emptyText="No quotation requests dispatched yet. Click 'Quote' on any vendor or sync from Hipro-Web."
              rows={requirementDispatches.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-mono font-semibold text-blue-700">
                    <div>{d.dispatchNumber}</div>
                    {d.serviceRequest?.requestNumber && (
                      <div className="text-[10px] text-slate-500">Req #{d.serviceRequest.requestNumber}</div>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">{d.vendor?.businessName || d.vendor?.name}</div>
                    <div className="text-slate-500 font-mono">
                      {d.vendor?.phone} {d.vendor?.empanelmentTrackingId ? `• ${d.vendor.empanelmentTrackingId}` : ''}
                    </div>
                  </td>
                  <td className="py-3 px-4 max-w-xs">
                    <div className="font-semibold text-slate-900">{d.title}</div>
                    <div className="text-slate-500 truncate">{d.scopeOfWork}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-mono font-semibold text-slate-900">
                      {d.budgetAmount ? `₹${Number(d.budgetAmount).toLocaleString('en-IN')}` : '—'}
                    </div>
                    <div className="text-slate-500">
                      {d.targetDate ? new Date(d.targetDate).toLocaleDateString('en-IN') : d.city || '—'}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={d.status}
                      onChange={(e) => handleUpdateDispatchStatus(d.id, e.target.value)}
                      className="px-2 py-1 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-800"
                    >
                      {['QUOTE_REQUESTED', 'QUOTED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            />
          )}

          {activeSubView === 'comparison' && (
            <DataTable
              header={
                <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><Scale className="w-4 h-4 text-blue-600" /><span>Vendor Comparison & Selection</span></h3>
                    <p className="text-xs text-slate-500">Compare win rate, quote volume, and KYC status side-by-side.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedVendorsForComparison.length > 0 && (
                      <button type="button" onClick={() => setShowSelectedComparisonOnly((p) => !p)} className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-blue-200 bg-blue-50 text-blue-700">
                        {showSelectedComparisonOnly ? 'Show All' : `Compare Selected (${selectedVendorsForComparison.length})`}
                      </button>
                    )}
                    <button type="button" onClick={() => setActiveSubView('manage')} className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1">
                      <ArrowLeft className="w-3.5 h-3.5" /><span>Back</span>
                    </button>
                  </div>
                </div>
              }
              columns={[['Pick'], ['Vendor'], ['Specialization'], ['City'], ['Rating', 'text-right'], ['Quotes', 'text-right'], ['Assigned', 'text-right'], ['Win Rate', 'text-right'], ['Avg Quote', 'text-right'], ['KYC Status']]}
              emptyText="No vendors available to compare."
              rows={comparisonVendors.map((v) => {
                const stats = vendorPerformanceStats[v.id] || {};
                const totalQuotes = stats.totalQuotes || 0;
                const assignedCount = stats.assignedCount || 0;
                const winRate = totalQuotes > 0 ? Math.round((assignedCount / totalQuotes) * 100) : 0;
                const avgQuote = totalQuotes > 0 ? Math.round((stats.totalValue || 0) / totalQuotes) : 0;
                return (
                  <tr key={v.id} onClick={() => handleOpenVendorDetail(v)} className="hover:bg-slate-50 cursor-pointer">
                    <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" checked={selectedVendorsForComparison.includes(v.id)} onChange={() => setSelectedVendorsForComparison((p) => (p.includes(v.id) ? p.filter((id) => id !== v.id) : [...p, v.id]))} />
                    </td>
                    <td className="py-3 px-4"><div className="font-semibold text-slate-900">{v.businessName || v.name}</div><div className="text-slate-500">{v.name}</div></td>
                    <td className="py-3 px-4 text-slate-700">{v.specialization}</td>
                    <td className="py-3 px-4 text-slate-700">{v.city}</td>
                    <td className="py-3 px-4 text-right font-semibold">★ {v.rating}</td>
                    <td className="py-3 px-4 text-right font-mono">{totalQuotes}</td>
                    <td className="py-3 px-4 text-right font-mono">{assignedCount}</td>
                    <td className="py-3 px-4 text-right font-semibold text-emerald-700">{winRate}%</td>
                    <td className="py-3 px-4 text-right font-mono">₹{avgQuote.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${v.documentsVerified ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                        {v.documentsVerified ? 'KYC Verified' : 'KYC Pending'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            />
          )}

          {activeSubView === 'quotes' && (
            <DataTable
              header={
                <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Vendor Quotation History</h3>
                    <p className="text-xs text-slate-500">All quotations submitted by vendors for customer requests.</p>
                  </div>
                  <button type="button" onClick={() => setActiveSubView('manage')} className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1">
                    <ArrowLeft className="w-3.5 h-3.5" /><span>Back</span>
                  </button>
                </div>
              }
              columns={[['Request #'], ['Vendor'], ['Quote Price (₹)', 'text-right'], ['Timeline'], ['Status'], ['Date', 'text-right']]}
              emptyText="No quotations submitted yet."
              rows={vendorQuotesHistory.map((q) => {
                const vendor = vendors.find((v) => v.id === q.vendorId);
                return (
                  <tr key={q.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-800">{q.requestNumber || q.requestId}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">{vendor?.name || 'Unknown Vendor'}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">₹{(q.quotePrice || 0).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-slate-600">{q.estimatedTimeline || '1-2 Days'}</td>
                    <td className="py-3 px-4"><span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${quoteBadge(q.status)}`}>{q.status}</span></td>
                    <td className="py-3 px-4 text-right text-slate-500">{q.createdAt ? new Date(q.createdAt).toLocaleDateString('en-IN') : '—'}</td>
                  </tr>
                );
              })}
            />
          )}

          {activeSubView === 'share' && (
            <ShareQuotesPanel
              requests={requests} quoteRequestId={quoteRequestId}
              setQuoteRequestId={(id) => { setQuoteRequestId(id); setVendorQuotes([]); setAssignedVendor(null); }}
              activeRequest={activeRequest} vendors={vendors} vendorQuotes={vendorQuotes}
              assignedVendor={assignedVendor} vendorQuoteInputs={vendorQuoteInputs}
              onInputChange={handleVendorInputChange} onSubmitQuote={handleSubmitVendorQuote}
              onAssignVendor={handleAssignVendor} onOpenPhotoModal={props.onOpenPhotoModal}
              onClose={() => { setQuoteRequestId(null); setActiveSubView('manage'); }}
            />
          )}
        </>
      )}

      {vendorModalOpen && (
        <VendorModal
          editingVendor={editingVendor} vendorForm={vendorForm} setVendorForm={setVendorForm}
          cityOptions={cityOptions} onClose={() => setVendorModalOpen(false)} onSubmit={handleSaveVendor}
        />
      )}

      {hiproSyncModalOpen && (
        <HiproWebSyncModal
          onClose={() => setHiproSyncModalOpen(false)}
          onSynced={refreshVendors}
          onAskQuotationForLiveVendor={(app) => {
            setHiproSyncModalOpen(false);
            setAskQuotationTarget({ hiproWebApplication: app });
          }}
          showToastMsg={showToastMsg}
        />
      )}

      {askQuotationTarget && (
        <AskQuotationModal
          vendor={askQuotationTarget.vendor}
          hiproWebApplication={askQuotationTarget.hiproWebApplication}
          requests={requests}
          onClose={() => setAskQuotationTarget(null)}
          onSuccess={async () => {
            await Promise.all([fetchRequirementDispatches(), refreshVendors()]);
            setActiveSubView('requirements');
          }}
          showToastMsg={showToastMsg}
        />
      )}
    </div>
  );
}

/** Shared table layout with optional card header and uniform empty state. */
function DataTable({ header, columns, rows, emptyText, emptyNode, embedded = false }) {
  const table = (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs border-collapse">
        <thead>
          <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
            {columns.map(([label, cls = '']) => <th key={label} className={`py-3 px-4 font-semibold ${cls}`}>{label}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows}
          {rows.length === 0 && (
            <tr><td colSpan={columns.length} className="py-8 text-center text-slate-400">{emptyNode || emptyText}</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
  if (embedded) return table;
  return <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">{header}{table}</div>;
}

/** Detailed vendor profile view: Overview, KYC/GST, Jobs, Quotes, Shared Leads & Ratings. */
function VendorDetailView({
  vendor, loading, activeTab, setActiveTab, isVerifyingKYC, isUpdatingStatus,
  adminVerifyingGst, gstVerification, onBack, onEdit, onToggleKYC, onUpdateStatus, onVerifyGST, onNavigateRequests,
  onAskQuotation, onLiveRefresh, isRefreshingVendor,
}) {
  const assignedJobs = vendor.assignedJobs || [];
  const vendorQuotes = vendor.vendorQuotes || [];
  const sharedRequests = vendor.sharedRequests || [];
  const ratings = vendor.ratings || [];
  const displayRating = typeof vendor.rating === 'number' ? vendor.rating.toFixed(1) : vendor.rating || '5.0';

  const kycDocs = [
    { label: 'Aadhaar', icon: Shield, value: vendor.aadhaarNumber || 'Not Uploaded', present: Boolean(vendor.aadhaarNumber), url: vendor.aadhaarUrl, linkText: 'View Scan' },
    { label: 'PAN Card', icon: FileText, value: vendor.panNumber || 'Not Uploaded', present: Boolean(vendor.panNumber), url: vendor.panUrl, linkText: 'View Scan' },
    { label: 'Bank Account', icon: Receipt, value: vendor.bankPassbookUrl ? 'Passbook Scan on file' : 'Not Uploaded', present: Boolean(vendor.bankPassbookUrl), url: vendor.bankPassbookUrl, linkText: 'View Passbook' },
  ];

  return (
    <div className="space-y-4">
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold">
            <ArrowLeft className="w-3.5 h-3.5" /><span>Back to Vendor Network</span>
          </button>
          <span className="text-slate-400">/</span>
          <span className="font-bold text-slate-900">{vendor.businessName || vendor.name}</span>
          {loading && <span className="text-slate-400">(Loading...)</span>}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {vendor.phone && (
            <>
              <button type="button" onClick={() => openWhatsApp(vendor.phone, `Hello ${vendor.name}! This is Hipro Admin regarding your contractor profile.`)} className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5">
                <MessageCircle className="w-3.5 h-3.5" /><span>WhatsApp</span>
              </button>
              <a href={`tel:${vendor.phone}`} className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 border border-slate-200">
                <PhoneCall className="w-3.5 h-3.5 text-slate-500" /><span>{vendor.phone}</span>
              </a>
            </>
          )}
          <button type="button" onClick={onAskQuotation} className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5">
            <Send className="w-3.5 h-3.5" /><span>Ask for Quotation</span>
          </button>
          {(vendor.empanelmentSource === 'HIPRO_WEB' || vendor.empanelmentTrackingId) && (
            <button type="button" disabled={isRefreshingVendor} onClick={onLiveRefresh} className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 border border-slate-200 disabled:opacity-50">
              <RefreshCw className={`w-3.5 h-3.5 text-blue-600 ${isRefreshingVendor ? 'animate-spin' : ''}`} /><span>Live Refresh</span>
            </button>
          )}
          <button type="button" onClick={onEdit} className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 border border-slate-200">
            <Edit2 className="w-3.5 h-3.5 text-slate-500" /><span>Edit Profile</span>
          </button>
        </div>
      </div>

      <div className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xl flex items-center justify-center overflow-hidden shrink-0">
            {vendor.imageUrl ? <img src={vendor.imageUrl} alt={vendor.name} className="w-full h-full object-cover" /> : (vendor.businessName || vendor.name || 'V').charAt(0).toUpperCase()}
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-bold text-slate-900">{vendor.businessName || vendor.name}</h2>
              {vendor.empanelmentTrackingId && (
                <span className="px-2 py-0.5 rounded-full text-xs font-mono font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                  {vendor.empanelmentTrackingId}
                </span>
              )}
              {vendor.empanelmentTier && (
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-900 text-white">
                  {vendor.empanelmentTier}
                </span>
              )}
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">{vendor.city || 'Regional Hub'}</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700">{vendor.category || 'Services'}</span>
              <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${vendor.documentsVerified ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                {vendor.documentsVerified ? 'KYC Verified' : 'KYC Pending'}
              </span>
            </div>
            <p className="text-xs text-slate-500">Contact: <strong className="text-slate-800">{vendor.name}</strong> • {vendor.specialization || 'General Contractor'} • {vendor.experience || '3+ Years'}</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button type="button" disabled={isVerifyingKYC} onClick={onToggleKYC} className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border ${vendor.documentsVerified ? 'bg-white hover:bg-red-50 text-red-700 border-red-200' : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'}`}>
            <ShieldCheck className="w-3.5 h-3.5" /><span>{vendor.documentsVerified ? 'Revoke KYC' : 'Approve KYC'}</span>
          </button>
          <select value={vendor.status || 'active'} onChange={(e) => onUpdateStatus(e.target.value)} disabled={isUpdatingStatus} className="px-3 py-2 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-800">
            <option value="active">Active</option>
            <option value="busy">Busy (At Capacity)</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          ['Rating', `★ ${displayRating} / 5.0`],
          [`Workload (${vendor.capacity || 'SMALL'})`, `${vendor.currentJobCount || 0} / ${vendor.maxConcurrentJobs || 5}`],
          ['Won Jobs', assignedJobs.length],
          ['Quotation Bids', vendorQuotes.length],
          ['Shared Leads', sharedRequests.length],
        ].map(([label, value]) => (
          <div key={label} className="bg-white p-3.5 rounded-xl border border-slate-200">
            <div className="text-xs text-slate-500">{label}</div>
            <div className="text-base font-bold text-slate-900 mt-0.5">{value}</div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 px-3 flex items-center gap-2 overflow-x-auto">
        {[
          ['overview', 'Overview'],
          ['kyc', `KYC & GST (${vendor.documentsVerified ? 'Verified' : 'Pending'})`],
          ['jobs', `Won Jobs (${assignedJobs.length})`],
          ['quotes', `Quotes (${vendorQuotes.length})`],
          ['shared', `Shared Leads (${sharedRequests.length})`],
          ['ratings', `Ratings (${ratings.length})`],
        ].map(([id, label]) => (
          <button key={id} type="button" onClick={() => setActiveTab(id)} className={`py-3 px-2.5 text-xs font-semibold border-b-2 whitespace-nowrap ${activeTab === id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          {[
            { title: 'Business & Trade Credentials', rows: [['Vendor ID', vendor.id], ['Business Name', vendor.businessName || 'Independent'], ['Contact Person', vendor.name], ['Category', vendor.category || 'Services'], ['Specialization', vendor.specialization || 'General'], ['Experience', vendor.experience || '3+ Years'], ['Base Fee', `₹${vendor.minCharge || 500}`]] },
            { title: 'Contact & Operational Reach', rows: [['City Hub', vendor.city || 'Bhilwara'], ['Phone', vendor.phone || 'None'], ['Email', vendor.email || 'None on file'], ['Capacity Tier', vendor.capacity || 'SMALL'], ['Max Concurrent Jobs', vendor.maxConcurrentJobs || 5], ['Reach', `${vendor.city || 'Bhilwara'} & 35km Radius`]] },
          ].map((card) => (
            <div key={card.title} className="bg-white p-5 rounded-xl border border-slate-200 space-y-2">
              <h4 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">{card.title}</h4>
              {card.rows.map(([label, val]) => (
                <div key={label} className="flex justify-between py-1"><span className="text-slate-500">{label}</span><span className="font-semibold text-slate-900">{val}</span></div>
              ))}
            </div>
          ))}
        </div>
      )}

      {activeTab === 'kyc' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {kycDocs.map((doc) => {
            const Icon = doc.icon;
            return (
              <div key={doc.label} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between font-bold text-slate-800">
                  <span className="inline-flex items-center gap-1.5"><Icon className="w-4 h-4 text-blue-600" />{doc.label}</span>
                  <span className={doc.present ? 'text-emerald-700' : 'text-slate-400'}>{doc.present ? 'Uploaded' : 'Missing'}</span>
                </div>
                <div className="font-mono font-semibold text-slate-800">{doc.value}</div>
                {doc.url && <a href={doc.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-600 font-semibold hover:underline"><ExternalLink className="w-3.5 h-3.5" /> {doc.linkText}</a>}
              </div>
            );
          })}
          <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between font-bold text-slate-800">
              <span className="inline-flex items-center gap-1.5"><Building2 className="w-4 h-4 text-blue-600" />GSTIN (NIC)</span>
              <span className={gstVerification?.isActive ? 'text-emerald-700' : 'text-slate-500'}>
                {gstVerification ? (gstVerification.statusDetails?.label || 'Verified') : (vendor.gstinNumber ? 'Provided' : 'Missing')}
              </span>
            </div>
            <div className="font-mono font-semibold text-slate-800">{vendor.gstinNumber || 'Not Provided'}</div>
            {gstVerification && <div className="text-slate-600 truncate">{gstVerification.tradeName || gstVerification.legalName} ({gstVerification.taxpayerTypeLabel})</div>}
            {vendor.gstinNumber && (
              <button type="button" disabled={adminVerifyingGst} onClick={onVerifyGST} className="w-full py-1.5 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold border border-blue-200 disabled:opacity-50">
                {adminVerifyingGst ? 'Verifying...' : 'Verify on NIC Portal'}
              </button>
            )}
          </div>
        </div>
      )}

      {activeTab === 'jobs' && (
        <DataTable
          columns={[['Tracking #'], ['Customer'], ['Location'], ['Status'], ['Awarded (₹)', 'text-right']]}
          emptyText="No projects assigned yet."
          rows={assignedJobs.map((job) => (
            <tr key={job.id}>
              <td className="py-3 px-4 font-mono font-semibold text-blue-700">#{job.trackingid || job.id.slice(0, 8)}</td>
              <td className="py-3 px-4 font-medium text-slate-900">{job.customername || 'Customer'}</td>
              <td className="py-3 px-4 text-slate-600">{job.addressline || job.location || vendor.city}</td>
              <td className="py-3 px-4 uppercase font-semibold text-slate-700">{job.status}</td>
              <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">₹{job.assignedPrice || job.estimatedBudget || 0}</td>
            </tr>
          ))}
        />
      )}

      {activeTab === 'quotes' && (
        <DataTable
          columns={[['Request #'], ['Scope'], ['Timeline'], ['Status'], ['Quote (₹)', 'text-right']]}
          emptyText="No quotations submitted yet."
          rows={vendorQuotes.map((q) => (
            <tr key={q.id}>
              <td className="py-3 px-4 font-mono font-semibold text-slate-800">#{q.requestId?.slice(0, 8)}</td>
              <td className="py-3 px-4 text-slate-700">{q.scopeOfWork || 'Quotation bid'}</td>
              <td className="py-3 px-4 text-slate-600">{q.timelineDays ? `${q.timelineDays} Days` : 'Immediate'}</td>
              <td className="py-3 px-4 uppercase font-semibold text-slate-700">{q.status}</td>
              <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">₹{q.quotePrice || 0}</td>
            </tr>
          ))}
        />
      )}

      {activeTab === 'shared' && (
        <DataTable
          columns={[['Request #'], ['Service'], ['Shared Date'], ['Action', 'text-right']]}
          emptyText="No leads shared yet."
          rows={sharedRequests.map((sr) => (
            <tr key={sr.id}>
              <td className="py-3 px-4 font-mono font-semibold text-slate-800">#{sr.requestId?.slice(0, 8)}</td>
              <td className="py-3 px-4 text-slate-700">{sr.request?.servicecode || 'Inspection Request'}</td>
              <td className="py-3 px-4 text-slate-500">{new Date(sr.sharedAt).toLocaleDateString('en-IN')}</td>
              <td className="py-3 px-4 text-right"><button type="button" onClick={onNavigateRequests} className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold">View in Requests</button></td>
            </tr>
          ))}
        />
      )}

      {activeTab === 'ratings' && (
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          {ratings.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400"><Star className="w-6 h-6 text-amber-300 mx-auto mb-2" />No customer reviews yet.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {ratings.map((r) => (
                <div key={r.id} className="p-3.5 rounded-lg border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-amber-600">★ {Number(r.rating).toFixed(1)}</span>
                    <span className="text-slate-500">{r.serviceType === 'DIRECT_BOOKING' ? 'Direct Booking' : 'Inspection Job'}</span>
                  </div>
                  {r.review && <p className="text-slate-700 italic">"{r.review}"</p>}
                  <div className="flex items-center justify-between text-slate-400 pt-1">
                    <span className="font-medium text-slate-700">{r.customerName}</span>
                    <span>{r.created_at ? new Date(r.created_at).toLocaleDateString('en-IN') : 'Recently'}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Panel for collecting request quotes across vendors and assigning a winner. */
function ShareQuotesPanel({
  requests, quoteRequestId, setQuoteRequestId, activeRequest, vendors, vendorQuotes,
  assignedVendor, vendorQuoteInputs, onInputChange, onSubmitQuote, onAssignVendor, onOpenPhotoModal, onClose,
}) {
  const mediaList = activeRequest
    ? (Array.isArray(activeRequest.mediaUrl) ? activeRequest.mediaUrl : activeRequest.mediaUrl ? [activeRequest.mediaUrl] : []).filter(Boolean)
    : [];

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Customer Requirement → Collect Quotes</h3>
          <p className="text-xs text-slate-500">Collect vendor prices for a customer request and assign the selected contractor.</p>
        </div>
        <div className="flex items-center gap-2">
          {requests.length > 0 && (
            <select value={quoteRequestId || ''} onChange={(e) => setQuoteRequestId(e.target.value || null)} className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
              <option value="">-- Select Customer Request --</option>
              {requests.map((r) => <option key={r.id} value={r.id}>#{r.requestNumber || r.id} — {r.servicecode || 'Service'}</option>)}
            </select>
          )}
          {quoteRequestId && <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg">Close</button>}
        </div>
      </div>

      {!quoteRequestId ? (
        <div className="py-12 text-center text-xs text-slate-500">Select a customer request above (or open from Inspection Requests) to collect vendor quotations.</div>
      ) : (
        <>
          {activeRequest && (
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="font-bold text-slate-900">Request #{activeRequest.requestNumber || quoteRequestId} — {activeRequest.servicecode || 'Service Request'}</div>
                <div className="text-slate-700">{activeRequest.issueDescription || 'Damage inspection request'}</div>
                <div className="text-slate-500">{activeRequest.propertyType || 'Residential'} • {activeRequest.addressline || activeRequest.location || 'Address not provided'} • {activeRequest.preferredDate || 'Flexible'}</div>
              </div>
              {mediaList.length > 0 && (
                <div className="flex items-center gap-2 shrink-0">
                  {mediaList.map((img, idx) => (
                    <button key={idx} type="button" onClick={() => onOpenPhotoModal?.({ photos: mediaList, index: idx, title: `${activeRequest.requestNumber || quoteRequestId} Site Evidence` })} className="w-12 h-12 rounded-lg overflow-hidden border border-blue-200 bg-slate-100">
                      {isVideoMedia(img) ? <div className="w-full h-full bg-slate-900 flex items-center justify-center text-white"><Video className="w-4 h-4" /></div> : <img src={img} alt="Damage" className="w-full h-full object-cover" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <DataTable
            embedded
            columns={[['Vendor'], ['Status'], ['Quote Price (₹)'], ['Notes'], ['Actions', 'text-right']]}
            emptyText="No vendors available."
            rows={vendors.map((vendor) => {
              const existingQuote = vendorQuotes.find((q) => q.vendorId === vendor.id);
              const isAssigned = assignedVendor?.vendorId === vendor.id;
              const inputVal = vendorQuoteInputs[vendor.id] || {};
              return (
                <tr key={vendor.id}>
                  <td className="py-3 px-4"><div className="font-semibold text-slate-900">{vendor.name}</div><div className="text-slate-500">{vendor.businessName} • {vendor.specialization}</div></td>
                  <td className="py-3 px-4"><span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${statusBadge(vendor.status)}`}>{vendor.status === 'active' ? 'Available' : 'Busy'}</span></td>
                  <td className="py-3 px-4">
                    {existingQuote ? <span className="font-mono font-bold text-slate-900">₹{existingQuote.quotePrice.toLocaleString('en-IN')}</span>
                      : <input type="number" placeholder="0" value={inputVal.price || ''} onChange={(e) => onInputChange(vendor.id, 'price', e.target.value)} className="w-28 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800" />}
                  </td>
                  <td className="py-3 px-4">
                    {existingQuote ? <span className="text-slate-600">{existingQuote.notes || '—'}</span>
                      : <input type="text" placeholder="Scope, timeline..." value={inputVal.notes || ''} onChange={(e) => onInputChange(vendor.id, 'notes', e.target.value)} className="w-full min-w-[160px] px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-slate-800" />}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {existingQuote ? (
                        <>
                          <button type="button" onClick={() => { const p = window.prompt('Update quotation price (₹)', existingQuote.quotePrice.toString()); if (p) onSubmitQuote(vendor.id, p, existingQuote.notes, existingQuote.estimatedTimeline); }} className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold">Edit Quote</button>
                          <button type="button" disabled={isAssigned} onClick={() => onAssignVendor(vendor.id)} className={`px-3 py-1 rounded-lg font-semibold inline-flex items-center gap-1 ${isAssigned ? 'bg-emerald-100 text-emerald-700 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 text-white'}`}>
                            {isAssigned ? <><Check className="w-3 h-3" /> Assigned</> : <><UserPlus className="w-3 h-3" /> Assign</>}
                          </button>
                        </>
                      ) : (
                        <button type="button" onClick={() => onSubmitQuote(vendor.id, inputVal.price, inputVal.notes, inputVal.timeline || '1-2 Working Days')} className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold">Submit Quote</button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          />
        </>
      )}
    </div>
  );
}

/** Add/Edit vendor modal dialog. */
function VendorModal({ editingVendor, vendorForm, setVendorForm, cityOptions, onClose, onSubmit }) {
  const allSpecs = [...SERVICES_SPECS, ...ADVENTURE_SPECS];
  const hasCustomSpec = vendorForm.specialization && !allSpecs.includes(vendorForm.specialization);
  const update = (field) => (e) => setVendorForm((p) => ({ ...p, [field]: e.target.value }));
  const inputCls = 'w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div className="relative bg-white rounded-xl border border-slate-200 shadow-lg w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">{editingVendor ? 'Edit Vendor' : 'Connect New Vendor'}</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"><X className="w-4 h-4" /></button>
        </div>

        <form onSubmit={onSubmit} className="p-4 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            {[['name', 'Vendor Name', 'Rajesh Kumar'], ['businessName', 'Business Name', 'Rajesh Construction & Repairs'], ['phone', 'Phone', '+91 98765 43210'], ['email', 'Email', 'rajesh@example.com']].map(([field, label, placeholder]) => (
              <label key={field} className="space-y-1 block">
                <span className="font-semibold text-slate-600">{label}</span>
                <input name={field} value={vendorForm[field] || ''} onChange={update(field)} placeholder={placeholder} className={inputCls} />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1 block"><span className="font-semibold text-slate-600">State (India)</span><input name="state" value={vendorForm.state || ''} onChange={update('state')} placeholder="Rajasthan" className={inputCls} /></label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-600">City</span>
              <input name="city" list="vendor-city-options" value={vendorForm.city || ''} onChange={update('city')} placeholder="Bhilwara" className={inputCls} />
              <datalist id="vendor-city-options">{cityOptions.map((c) => <option key={c} value={c} />)}</datalist>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-600">Domain *</span>
              <select
                name="category" value={vendorForm.category || 'Services'}
                onChange={(e) => {
                  const newCat = e.target.value;
                  setVendorForm((p) => ({ ...p, category: newCat, specialization: newCat === 'Adventure' ? 'Paragliding & Microlight Flights' : 'Waterproofing & Leakage' }));
                }}
                className={`${inputCls} font-semibold`}
              >
                <option value="Services">Home & Civil Services</option>
                <option value="Adventure">Adventure & Sports Operator</option>
              </select>
            </label>
          </div>

          <label className="space-y-1 block">
            <span className="font-semibold text-slate-600">Specialization *</span>
            <select name="specialization" value={vendorForm.specialization || ''} onChange={update('specialization')} className={inputCls}>
              {hasCustomSpec && <option value={vendorForm.specialization}>{vendorForm.specialization}</option>}
              <optgroup label="Services Specializations">{SERVICES_SPECS.map((s) => <option key={s} value={s}>{s}</option>)}</optgroup>
              <optgroup label="Adventure Specializations">{ADVENTURE_SPECS.map((s) => <option key={s} value={s}>{s}</option>)}</optgroup>
            </select>
          </label>

          <div className="grid grid-cols-3 gap-3">
            <label className="space-y-1 block"><span className="font-semibold text-slate-600">Experience</span><input name="experience" value={vendorForm.experience || ''} onChange={update('experience')} placeholder="8 Years" className={inputCls} /></label>
            <label className="space-y-1 block"><span className="font-semibold text-slate-600">Min Charge (₹)</span><input name="minCharge" type="number" value={vendorForm.minCharge || ''} onChange={update('minCharge')} placeholder="1000" className={inputCls} /></label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-600">Status</span>
              <select name="status" value={vendorForm.status || 'active'} onChange={update('status')} className={inputCls}><option value="active">Active</option><option value="inactive">Inactive</option></select>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg font-semibold text-white bg-blue-600 hover:bg-blue-700">{editingVendor ? 'Update Vendor' : 'Connect Vendor'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
