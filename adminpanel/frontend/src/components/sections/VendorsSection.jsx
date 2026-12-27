import { verificationCode } from '../../vendorVerification';
import ToggleSwitch from '../ui/ToggleSwitch';
import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft, Award, Banknote, Briefcase, Building2, Check, CheckCircle2, Clock,
  Compass, CreditCard, Edit2, ExternalLink, Eye, FileText, FolderOpen, Globe, Lock,
  MapPin, MessageCircle, Package, PhoneCall, Plus, Receipt, RefreshCw, Scale,
  Search, Send, Shield, ShieldCheck, Star, Trash2, Upload, UserPlus, Users, Video, X,
} from 'lucide-react';
import { AskQuotationModal, HiproWebSyncModal } from './HiproWebSyncModals.jsx';

const DEFAULT_VENDOR_FORM = {
  name: '', businessName: '', phone: '', email: '', state: 'Rajasthan',
  city: 'Bhilwara', category: 'Services', vendorType: 'LABOR', specialization: 'Waterproofing & Leakage',
  experience: '3+ Years', status: 'active', rating: 0, minCharge: '500', imageUrl: '',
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

const isAdventureVendor = (v) => String(v?.category || '').toLowerCase().includes('adventure');

// The detail request can finish after an admin saves a newer decision.
function mergeVendor(current, patch) {
  if (Date.parse(current.updated_at) > Date.parse(patch.updated_at)) {
    return { ...patch, ...current };
  }
  return { ...current, ...patch };
}

const getVerificationMeta = (v) => {
  const emp = verificationCode(v);
  if (emp === 'APPROVED') {
    return { code: 'APPROVED', label: 'Verified', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', verified: true };
  }
  if (emp === 'DOCS_REQUESTED' || emp === 'REVISION_REQUESTED') {
    return { code: 'DOCS_REQUESTED', label: 'Docs Requested', cls: 'bg-amber-50 text-amber-800 border-amber-300', verified: false };
  }
  if (emp === 'REJECTED' || emp === 'BLACKLISTED') {
    return { code: 'REJECTED', label: 'Rejected', cls: 'bg-red-50 text-red-700 border-red-200', verified: false };
  }
  return { code: 'UNDER_VERIFICATION', label: 'Pending Review', cls: 'bg-slate-100 text-slate-700 border-slate-300', verified: false };
};

/** Vendor Network management tab: directory, detail KYC/GST view, comparison, quotes & assignment. */
export default function VendorsSection(props) {
  const API_BASE = props.API_BASE || '';
  const showToastMsg = props.showToastMsg || (() => {});
  const onNavigateTo = props.onNavigateTo || (() => {});
  const operationalCities = props.operationalCities || [];
  const requests = props.requests || [];
  const domainScope = props.domainScope || null;

  const [vendors, setVendors] = useState(props.vendors || []);
  const [vendorQuotesHistory, setVendorQuotesHistory] = useState(props.vendorQuotesHistory || []);
  const [vendorPerformanceStats, setVendorPerformanceStats] = useState(props.vendorPerformanceStats || {});
  const [categoryPills, setCategoryPills] = useState(props.categoryPills || []);
  const [domainTabs, setDomainTabs] = useState(props.domainTabs || []);

  const [activeSubView, setActiveSubView] = useState(props.initialQuoteRequestId ? 'share' : 'manage');
  const [searchQuery, setSearchQuery] = useState('');
  const [vendorCategoryFilter, setVendorCategoryFilter] = useState(domainScope || props.initialCategoryFilter || 'ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL'); // 'ALL' | 'HIPRO_WEB' | 'HIPRO_APP'
  const [verificationFilter, setVerificationFilter] = useState('ALL'); // 'ALL' | 'VERIFIED' | 'PENDING'
  const [vendorCityFilter, setVendorCityFilter] = useState('ALL');

  const isHiproWebVendor = (v) =>
    String(v?.empanelmentSource || '').toUpperCase() === 'HIPRO_WEB' || Boolean(v?.empanelmentTrackingId);

  useEffect(() => {
    const scopeTarget = domainScope || props.initialCategoryFilter;
    if (scopeTarget) {
      setVendorCategoryFilter(scopeTarget);
      setSourceFilter('ALL');
      setVerificationFilter('ALL');
      setViewVendorDetail(false);
      if (domainScope === 'Adventure') setActiveSubView('manage');
    }
  }, [domainScope, props.initialCategoryFilter, props.categoryFilterNonce]);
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

  useEffect(() => {
    if (!Array.isArray(props.vendors)) return;
    setVendors(previous => {
      const byId = new Map(previous.map(v => [v.id, v]));
      return props.vendors.map(v => byId.has(v.id) ? mergeVendor(byId.get(v.id), v) : v);
    });
    setSelectedVendorDetail(previous => {
      const fresh = previous && props.vendors.find(v => v.id === previous.id);
      return fresh ? mergeVendor(previous, fresh) : previous;
    });
  }, [props.vendors]);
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
        headers: getAuthHeaders(),
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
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
    setSelectedVendorDetail((prev) => (prev?.id === vendorId ? mergeVendor(prev, patch) : prev));
    setVendors((prev) => prev.map((v) => (v.id === vendorId ? mergeVendor(v, patch) : v)));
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

  const refreshVendors = async (forceExternal = true) => {
    if (props.fetchVendors) { await props.fetchVendors(); }
    try {
      const { data } = await requestJson(`/api/v1/vendors${forceExternal ? '?sync=1' : ''}`, {
        headers: getAuthHeaders(),
      });
      if (data.success && Array.isArray(data.vendors)) {
        setVendors(data.vendors);
        await Promise.all([fetchCategories(), fetchVendorQuotesHistory(data.vendors)]);
        if (forceExternal) {
          showToastMsg(`Synced ${data.vendors.length} partner(s) including live Hindustan Projects API`, 'success');
        }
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
      const { data } = await requestJson(`/api/v1/vendors/${vendor.id}`, { headers: getAuthHeaders() });
      if (data.success && data.vendor?.id === vendor.id) {
        setSelectedVendorDetail(prev => prev?.id === vendor.id ? mergeVendor(prev, data.vendor) : prev);
      }
    } catch (e) { console.error('Failed to load full vendor detail:', e); }
    finally { setVendorDetailLoading(false); }
  };

  const handleToggleVendorKYCStatus = (vendorId, currentVerified) => {
    const nextStatus = !currentVerified;
    return handleUpdateVerificationStatus(vendorId, nextStatus ? 'APPROVED' : 'UNDER_VERIFICATION', nextStatus);
  };

  const handleSaveVendorDocuments = (vendorId, docPayload) =>
    runMutation(`/api/v1/vendors/${vendorId}/documents`, {
      body: docPayload,
      setLoading: setIsVerifyingKYC,
      errorMsg: 'Failed to save vendor documents & compliance info',
      networkMsg: 'Network error saving documents',
      onSuccess: (data) => {
        showToastMsg('Vendor documents & bank details saved!', 'success');
        if (data.vendor) {
          patchVendorField(vendorId, data.vendor);
        }
        props.fetchVendors?.();
      },
    });

  const handleUpdateVerificationStatus = (vendorId, empanelmentStatus, explicitVerified) => {
    const nextVerified = typeof explicitVerified === 'boolean' ? explicitVerified : empanelmentStatus === 'APPROVED';
    return runMutation(`/api/v1/vendors/${vendorId}/verify-kyc`, {
      body: { documentsVerified: nextVerified, empanelmentStatus },
      setLoading: setIsVerifyingKYC,
      errorMsg: 'Failed to update verification status',
      networkMsg: 'Network error updating verification status',
      onSuccess: ({ vendor }) => {
        if (vendor?.id !== vendorId) throw new Error('Verification response mismatch');
        patchVendorField(vendorId, {
          updated_at: vendor.updated_at,
          status: vendor.status,
          documentsVerified: vendor.documentsVerified,
          empanelmentStatus: vendor.empanelmentStatus,
        });
        showToastMsg(`Partner verification updated to ${verificationCode(vendor).replace(/_/g, ' ')}!`, 'success');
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

  const scopedVendors = useMemo(() => (
    domainScope === 'Adventure'
      ? vendors.filter(isAdventureVendor)
      : domainScope === 'Services'
        ? vendors.filter((v) => !isAdventureVendor(v))
        : vendors
  ), [vendors, domainScope]);

  const cityOptions = useMemo(() => Array.from(new Set([
    ...operationalCities.map((c) => (typeof c === 'string' ? c : c.name)).filter(Boolean),
    ...scopedVendors.map((v) => v.city).filter(Boolean),
  ])), [operationalCities, scopedVendors]);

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
      const matchesCat = vendorCategoryFilter === 'ALL'
        || (vendorCategoryFilter === 'Services' ? !isAdventureVendor(v)
          : vendorCategoryFilter === 'Adventure' ? isAdventureVendor(v)
          : (v.category || '').toLowerCase().includes(f) || (v.specialization || '').toLowerCase().includes(f));
      const matchesCity = vendorCityFilter === 'ALL' || (v.city || '').toLowerCase() === vendorCityFilter.toLowerCase();
      const ver = getVerificationMeta(v);
      const matchesVer = verificationFilter === 'ALL'
        || (verificationFilter === 'VERIFIED' && ver.verified)
        || (verificationFilter === 'PENDING' && !ver.verified);
      const isWeb = isHiproWebVendor(v);
      const matchesSource = sourceFilter === 'ALL'
        || (sourceFilter === 'HIPRO_WEB' && isWeb)
        || (sourceFilter === 'HIPRO_APP' && !isWeb);
      return matchesSearch && matchesCat && matchesCity && matchesVer && matchesSource;
    });
  }, [vendors, searchQuery, vendorCategoryFilter, vendorCityFilter, verificationFilter, sourceFilter]);

  const constructionVendors = useMemo(() => vendors.filter((v) => !isAdventureVendor(v)), [vendors]);
  const hiproWebConstructionVendors = useMemo(() => constructionVendors.filter(isHiproWebVendor), [constructionVendors]);
  const adventureVendors = useMemo(() => vendors.filter((v) => isAdventureVendor(v)), [vendors]);
  const constructionVerifiedCount = useMemo(() => constructionVendors.filter((v) => getVerificationMeta(v).verified).length, [constructionVendors]);
  const adventureVerifiedCount = useMemo(() => adventureVendors.filter((v) => getVerificationMeta(v).verified).length, [adventureVendors]);
  const totalPendingVerifications = useMemo(() => vendors.filter((v) => !getVerificationMeta(v).verified).length, [vendors]);

  const comparisonVendors = showSelectedComparisonOnly && selectedVendorsForComparison.length > 0
    ? scopedVendors.filter((v) => selectedVendorsForComparison.includes(v.id))
    : scopedVendors;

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
          onToggleKYC={() => handleToggleVendorKYCStatus(selectedVendorDetail.id, verificationCode(selectedVendorDetail) === 'APPROVED')}
          onUpdateVerification={(status) => handleUpdateVerificationStatus(selectedVendorDetail.id, status)}
          onUpdateStatus={(status) => handleQuickUpdateVendorStatus(selectedVendorDetail.id, status)}
          onVerifyGST={() => handleAdminVerifyVendorGST(selectedVendorDetail.id, selectedVendorDetail.gstinNumber)}
          onNavigateRequests={() => { setViewVendorDetail(false); onNavigateTo('requests'); }}
          onAskQuotation={() => setAskQuotationTarget({ vendor: selectedVendorDetail })}
          onLiveRefresh={() => handleLiveRefreshVendor(selectedVendorDetail.id)}
          onSaveDocuments={(payload) => handleSaveVendorDocuments(selectedVendorDetail.id, payload)}
          onUpdateDispatchStatus={handleUpdateDispatchStatus}
          showToastMsg={showToastMsg}
          isRefreshingVendor={isRefreshingVendor}
        />
      ) : (
        <>
          <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900">
              {domainScope === 'Adventure'
                ? 'Adventure Operators'
                : domainScope === 'Services'
                  ? 'Construction Vendors'
                  : 'Vendors & Partners'}
            </h2>
            <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
              {(domainScope === 'Adventure' || (!domainScope && vendorCategoryFilter === 'Adventure')) && (
                <button type="button" onClick={() => onNavigateTo('adventure')} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F766E] bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg">
                  <Compass className="w-3.5 h-3.5" /><span>Adventure Catalog</span>
                </button>
              )}
              <button type="button" onClick={() => refreshVendors(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg">
                <RefreshCw className="w-3.5 h-3.5" /><span>{domainScope === 'Adventure' ? 'Refresh Operators' : 'Refresh Vendors'}</span>
              </button>
              {domainScope !== 'Adventure' && (
                <button type="button" onClick={() => setHiproSyncModalOpen(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg">
                  <Globe className="w-3.5 h-3.5 text-blue-600" /><span>Portal Sync</span>
                </button>
              )}
              {domainScope !== 'Services' && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingVendor(null);
                    setVendorForm({
                      ...DEFAULT_VENDOR_FORM,
                      category: 'Adventure',
                      specialization: 'Paragliding & Microlight Flights',
                    });
                    setVendorModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rounded-lg bg-[#0F766E] hover:bg-[#0D9488]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Operator</span>
                </button>
              )}
            </div>
          </div>

          {!domainScope && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => { setVendorCategoryFilter('Services'); setSourceFilter('HIPRO_WEB'); setVerificationFilter('ALL'); setActiveSubView('manage'); }}
              className={`text-left p-4 rounded-xl border transition-colors flex flex-col justify-between gap-2 ${
                vendorCategoryFilter === 'Services'
                  ? 'bg-red-50/60 border-[#dc2626] ring-1 ring-[#dc2626]'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F2C59]">
                  <Building2 className="w-4 h-4 text-[#dc2626]" />
                  Construction
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800">
                  {hiproWebConstructionVendors.length} Total
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-emerald-700 font-semibold">{constructionVerifiedCount} Verified</span>
                <span className="text-amber-700 font-semibold">{constructionVendors.length - constructionVerifiedCount} Pending</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => { setVendorCategoryFilter('Adventure'); setSourceFilter('HIPRO_APP'); setVerificationFilter('ALL'); setActiveSubView('manage'); }}
              className={`text-left p-4 rounded-xl border transition-colors flex flex-col justify-between gap-2 ${
                vendorCategoryFilter === 'Adventure'
                  ? 'bg-teal-50/70 border-[#0F766E] ring-1 ring-[#0F766E]'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F2C59]">
                  <Compass className="w-4 h-4 text-[#0F766E]" />
                  Adventure
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-[#0F766E] border border-teal-200">
                  {adventureVendors.length} Total
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-emerald-700 font-semibold">{adventureVerifiedCount} Verified</span>
                <span className="text-amber-700 font-semibold">{adventureVendors.length - adventureVerifiedCount} Pending</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setVendorCategoryFilter('ALL');
                setSourceFilter('ALL');
                setVerificationFilter((prev) => (prev === 'PENDING' ? 'ALL' : 'PENDING'));
                setActiveSubView('manage');
              }}
              className={`text-left p-4 rounded-xl border transition-colors flex flex-col justify-between gap-2 ${
                verificationFilter === 'PENDING'
                  ? 'bg-amber-50 border-amber-400 ring-1 ring-amber-400'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <ShieldCheck className="w-4 h-4 text-amber-600" />
                  Pending KYC
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">
                  {totalPendingVerifications} Pending
                </span>
              </div>
              <div className="flex items-center justify-end text-[11px]">
                <span className="font-bold text-[#0F2C59]">{verificationFilter === 'PENDING' ? 'Showing Pending' : 'Filter Pending →'}</span>
              </div>
            </button>
          </div>
          )}

          {domainScope === 'Adventure' ? (
            <div className="grid grid-cols-3 gap-3">
              {[
                ['Total Operators', adventureVendors.length, 'text-slate-900'],
                ['Verified KYC', adventureVerifiedCount, 'text-emerald-600'],
                ['Pending KYC', adventureVendors.length - adventureVerifiedCount, 'text-amber-600'],
              ].map(([label, value, cls]) => (
                <div key={label} className="bg-white p-3.5 rounded-xl border border-slate-200">
                  <div className="text-xs font-medium text-slate-500">{label}</div>
                  <div className={`text-xl font-bold mt-0.5 ${cls}`}>{value}</div>
                </div>
              ))}
            </div>
          ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              ['Construction Vendors', constructionVendors.length, 'text-slate-900'],
              ['Verified KYC', constructionVerifiedCount, 'text-emerald-600'],
              ['Pending Quotes', vendorQuotes.length, 'text-blue-600'],
              ['Assigned Quote', assignedVendor ? `₹${assignedVendor.quotePrice.toLocaleString('en-IN')}` : '–', 'text-slate-900'],
            ].map(([label, value, cls]) => (
              <div key={label} className="bg-white p-3.5 rounded-xl border border-slate-200">
                <div className="text-xs font-medium text-slate-500">{label}</div>
                <div className={`text-xl font-bold mt-0.5 ${cls}`}>{value}</div>
              </div>
            ))}
          </div>
          )}

          {domainScope !== 'Adventure' && (
          <div className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto">
            {[
              ['manage', 'Directory'],
              ['requirements', `Sent Requests (${requirementDispatches.length})`],
              ['comparison', 'Compare'],
              ['quotes', 'Quotes'],
              ['share', 'Share Requests'],
            ].map(([id, label]) => (
              <button key={id} type="button" onClick={() => { setActiveSubView(id); if (id !== 'share') setQuoteRequestId(null); }} className={`px-3.5 py-2 text-xs font-semibold border-b-2 whitespace-nowrap ${activeSubView === id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-600 hover:text-slate-900'}`}>
                {label}
              </button>
            ))}
          </div>
          )}

          {activeSubView === 'manage' && (
            <DataTable
              header={
                <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  {!domainScope ? (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {effectiveDomains.map((tab) => (
                        <button key={tab.id} type="button" onClick={() => setVendorCategoryFilter(tab.id)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${vendorCategoryFilter === tab.id ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}>
                          {tab.name} ({tab.count ?? 0})
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs font-semibold text-slate-700">
                      {filteredVendors.length} {domainScope === 'Adventure' ? 'operator(s)' : 'vendor(s)'}
                    </div>
                  )}
                  <div className="flex items-center gap-2 flex-wrap">
                    {!domainScope && (
                      <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700">
                        <option value="ALL">All Domains</option>
                        <option value="HIPRO_WEB">Empanelled Construction</option>
                        <option value="HIPRO_APP">Adventure Operators</option>
                      </select>
                    )}
                    <select value={verificationFilter} onChange={(e) => setVerificationFilter(e.target.value)} className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700">
                      <option value="ALL">All Verification</option>
                      <option value="VERIFIED">Verified Only</option>
                      <option value="PENDING">Pending Review</option>
                    </select>
                    <select value={effectiveSpecs.some((c) => (c.slug || c.id || '').toLowerCase() === vendorCategoryFilter.toLowerCase()) ? vendorCategoryFilter : ''} onChange={(e) => setVendorCategoryFilter(e.target.value || 'ALL')} className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
                      <option value="">All Specializations</option>
                      {effectiveSpecs.map((cat) => <option key={cat.id} value={cat.slug || cat.id}>{cat.name}</option>)}
                    </select>
                    <select value={vendorCityFilter} onChange={(e) => setVendorCityFilter(e.target.value)} className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
                      <option value="ALL">All Cities</option>
                      {cityOptions.map((city) => <option key={city} value={city}>{city}</option>)}
                    </select>
                    <div className="relative w-full sm:w-52">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search partners..." className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-blue-500" />
                    </div>
                  </div>
                </div>
              }
              columns={[['Vendor & Business'], ['Contact'], ['Category & Trade'], ['City & Experience'], ['Verification'], ['Status', 'text-right'], ['Priority', 'text-center'], ['Actions', 'text-right']]}
              emptyNode={
                <div className="py-6 text-slate-500 space-y-3">
                  <Users className="w-6 h-6 mx-auto text-slate-300" />
                  <div>
                    <div className="font-semibold text-sm text-slate-700">
                      {sourceFilter === 'HIPRO_WEB'
                        ? 'No Construction Vendors synced yet'
                        : 'No partners found in this filter'}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {sourceFilter === 'HIPRO_WEB'
                        ? 'Pull construction contractors registered on hindustanprojects.in using Portal Sync.'
                        : 'Switch categories/source above or add a new Construction / Adventure partner.'}
                    </div>
                  </div>
                  {sourceFilter === 'HIPRO_WEB' && (
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setHiproSyncModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>Sync Empanelled Vendors</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSourceFilter('ALL')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700"
                      >
                        <span>Show All Sources</span>
                      </button>
                    </div>
                  )}
                </div>
              }
              rows={filteredVendors.map((vendor) => {
                const isPriority = priorityVendors.includes(vendor.id);
                const verMeta = getVerificationMeta(vendor);
                const isAdv = isAdventureVendor(vendor);
                return (
                  <tr key={vendor.id} onClick={() => handleOpenVendorDetail(vendor)} className="hover:bg-slate-50 cursor-pointer">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5 flex-wrap">
                        <span>{vendor.name}</span>
                        {vendor.empanelmentTrackingId && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-mono text-[10px] font-bold">
                            {vendor.empanelmentTrackingId}
                          </span>
                        )}
                      </div>
                      <div className="text-slate-500">{vendor.businessName}</div>
                    </td>
                    <td className="py-3 px-4"><div className="text-slate-700 font-mono">{vendor.phone}</div><div className="text-slate-500">{vendor.email || '—'}</div></td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${isAdv ? 'bg-teal-50 text-[#0F766E] border-teal-200' : 'bg-red-50 text-[#dc2626] border-red-200'}`}>
                          {isAdv ? 'Adventure' : 'Construction'}
                        </span>
                      </div>
                      <div className="text-slate-500 mt-1">{vendor.specialization}</div>
                    </td>
                    <td className="py-3 px-4"><div className="text-slate-800">{[vendor.city, vendor.state].filter(Boolean).join(', ')}</div><div className="text-slate-500">{vendor.experience}</div></td>
                    <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={verMeta.code}
                        disabled={isVerifyingKYC}
                        onChange={(e) => handleUpdateVerificationStatus(vendor.id, e.target.value)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer focus:outline-none ${verMeta.cls}`}
                      >
                        <option value="APPROVED">Verified</option>
                        <option value="UNDER_VERIFICATION">Pending Review</option>
                        <option value="DOCS_REQUESTED">Docs Requested</option>
                        <option value="REJECTED">Rejected</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <ToggleSwitch
                        checked={vendor.status === 'active'}
                        onLabel="Active"
                        offLabel={vendor.status === 'busy' ? 'Busy' : 'Inactive'}
                        onChange={() => handleToggleVendorStatus(vendor)}
                      />
                    </td>
                    <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                      <button type="button" onClick={() => handleToggleVendorPriority(vendor.id)} className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${isPriority ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>
                        {isPriority ? 'Priority' : 'Standard'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1">
                        {!isAdv && verMeta.verified && vendor.status === 'active' && (
                          <button type="button" onClick={() => setAskQuotationTarget({ vendor })} className="px-2 py-1 rounded-lg bg-[#0F2C59] hover:bg-[#0B2545] text-white text-[11px] font-semibold inline-flex items-center gap-1" title="Send Quotation Request">
                            <Send className="w-3 h-3" /><span>Ask Quote</span>
                          </button>
                        )}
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
                  <h3 className="text-sm font-bold text-slate-900">Sent Quotation Requests</h3>
                  <button type="button" onClick={fetchRequirementDispatches} className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1">
                    <RefreshCw className="w-3.5 h-3.5" /><span>Refresh</span>
                  </button>
                </div>
              }
              columns={[['Dispatch #'], ['Vendor'], ['Requirement & Scope'], ['Budget / Date'], ['Status']]}
              emptyText="No quotation requests sent yet."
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
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><Scale className="w-4 h-4 text-blue-600" /><span>Compare Vendors</span></h3>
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
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${verificationCode(v) === 'APPROVED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                        {verificationCode(v) === 'APPROVED' ? 'KYC Verified' : 'KYC Pending'}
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
                  <h3 className="text-sm font-bold text-slate-900">Submitted Quotes</h3>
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

/** Detailed vendor workspace with dedicated Vendor Sidebar: Profile, Documents Management, All Quotations, Jobs, Leads & Ratings. */
function VendorDetailView({
  vendor, loading, activeTab, setActiveTab, isVerifyingKYC, isUpdatingStatus,
  adminVerifyingGst, gstVerification, onBack, onEdit, onToggleKYC, onUpdateVerification,
  onUpdateStatus, onVerifyGST, onNavigateRequests, onAskQuotation, onLiveRefresh,
  onSaveDocuments, onUpdateDispatchStatus, showToastMsg, isRefreshingVendor,
}) {
  const [previewDoc, setPreviewDoc] = useState(null);
  const [docForm, setDocForm] = useState(() => ({
    aadhaarNumber: vendor.aadhaarNumber || '',
    aadhaarUrl: vendor.aadhaarUrl || '',
    panNumber: vendor.panNumber || '',
    panUrl: vendor.panUrl || '',
    gstinNumber: vendor.gstinNumber || '',
    gstCertificateUrl: vendor.gstCertificateUrl || '',
    bankPassbookUrl: vendor.bankPassbookUrl || '',
    bankName: vendor.bankName || '',
    accountNumber: vendor.accountNumber || '',
    ifscCode: vendor.ifscCode || '',
    msmeUdyamNo: vendor.msmeUdyamNo || '',
  }));

  useEffect(() => {
    setDocForm({
      aadhaarNumber: vendor.aadhaarNumber || '',
      aadhaarUrl: vendor.aadhaarUrl || '',
      panNumber: vendor.panNumber || '',
      panUrl: vendor.panUrl || '',
      gstinNumber: vendor.gstinNumber || '',
      gstCertificateUrl: vendor.gstCertificateUrl || '',
      bankPassbookUrl: vendor.bankPassbookUrl || '',
      bankName: vendor.bankName || '',
      accountNumber: vendor.accountNumber || '',
      ifscCode: vendor.ifscCode || '',
      msmeUdyamNo: vendor.msmeUdyamNo || '',
    });
  }, [
    vendor.id, vendor.aadhaarNumber, vendor.aadhaarUrl, vendor.panNumber, vendor.panUrl,
    vendor.gstinNumber, vendor.gstCertificateUrl, vendor.bankPassbookUrl,
    vendor.bankName, vendor.accountNumber, vendor.ifscCode, vendor.msmeUdyamNo,
  ]);

  const assignedJobs = vendor.assignedJobs || [];
  const vendorQuotes = vendor.vendorQuotes || [];
  const requirementDispatches = vendor.requirementDispatches || [];
  const vendorRfqs = vendor.rfqs || [];
  const sharedRequests = vendor.sharedRequests || [];
  const ratings = vendor.ratings || [];
  const totalAllQuotesCount = vendorQuotes.length + requirementDispatches.length + vendorRfqs.length;
  const totalQuotesValue = vendorQuotes.reduce((s, q) => s + (Number(q.quotePrice) || 0), 0)
    + requirementDispatches.reduce((s, d) => s + (Number(d.budgetAmount) || 0), 0)
    + vendorRfqs.reduce((s, r) => s + (Number(r.quotedPrice) || 0), 0);

  const displayRating = typeof vendor.rating === 'number' ? vendor.rating.toFixed(1) : vendor.rating || '5.0';
  const verMeta = getVerificationMeta(vendor);
  const isAdv = isAdventureVendor(vendor);

  const handleFileUploadDoc = async (e, urlField) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      showToastMsg?.('File size must be under 4 MB', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      setDocForm((p) => ({ ...p, [urlField]: dataUrl }));
      await onSaveDocuments?.({ [urlField]: dataUrl });
    };
    reader.readAsDataURL(file);
  };

  const docCards = [
    {
      key: 'aadhaar',
      label: 'Aadhaar Card (Identity KYC)',
      numField: 'aadhaarNumber',
      urlField: 'aadhaarUrl',
      placeholder: '12-digit Aadhaar Number',
      present: Boolean(vendor.aadhaarNumber || vendor.aadhaarUrl),
      url: docForm.aadhaarUrl || vendor.aadhaarUrl,
    },
    {
      key: 'pan',
      label: 'PAN Card (Tax Identity)',
      numField: 'panNumber',
      urlField: 'panUrl',
      placeholder: 'e.g. ABCDE1234F',
      present: Boolean(vendor.panNumber || vendor.panUrl),
      url: docForm.panUrl || vendor.panUrl,
    },
    {
      key: 'gst',
      label: 'GST Registration Certificate',
      numField: 'gstinNumber',
      urlField: 'gstCertificateUrl',
      placeholder: '15-char GSTIN',
      present: Boolean(vendor.gstinNumber || vendor.gstCertificateUrl),
      url: docForm.gstCertificateUrl || vendor.gstCertificateUrl,
    },
    {
      key: 'bank',
      label: 'Cancelled Cheque / Bank Passbook',
      numField: 'accountNumber',
      urlField: 'bankPassbookUrl',
      placeholder: 'Account Number',
      present: Boolean(vendor.bankPassbookUrl || vendor.accountNumber),
      url: docForm.bankPassbookUrl || vendor.bankPassbookUrl,
    },
  ];
  const uploadedDocsCount = docCards.filter((d) => d.present).length;

  const sidebarItems = [
    { id: 'overview', label: 'Profile & Business', sub: 'Contact, trade, bank & reach', icon: Building2 },
    { id: 'kyc', label: 'Documents & KYC', sub: 'Upload, verify & GST check', icon: FolderOpen, badge: `${uploadedDocsCount}/4` },
    { id: 'quotes', label: 'All Quotations', sub: 'BOQ bids, dispatches & RFQs', icon: Receipt, badge: totalAllQuotesCount },
    { id: 'jobs', label: 'Assigned Jobs', sub: 'Awarded work orders', icon: Briefcase, badge: assignedJobs.length },
    { id: 'shared', label: 'Shared Leads', sub: 'Customer inquiries sent', icon: Send, badge: sharedRequests.length },
    { id: 'ratings', label: 'Ratings & Reviews', sub: 'Customer feedback', icon: Star, badge: ratings.length },
  ];

  return (
    <div className="space-y-4">
      {/* Top Breadcrumb + Quick Actions Bar */}
      <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs min-w-0">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold shrink-0">
            <ArrowLeft className="w-3.5 h-3.5" /><span>All Vendors</span>
          </button>
          <span className="text-slate-400">/</span>
          <span className="font-bold text-slate-900 truncate">{vendor.businessName || vendor.name}</span>
          {loading && <span className="text-slate-400 shrink-0">(Syncing...)</span>}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {vendor.phone && (
            <>
              <button type="button" onClick={() => openWhatsApp(vendor.phone, `Hello ${vendor.name}! This is Hipro Admin regarding your partner profile.`)} className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5">
                <MessageCircle className="w-3.5 h-3.5" /><span>WhatsApp</span>
              </button>
              <a href={`tel:${vendor.phone}`} className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 border border-slate-200">
                <PhoneCall className="w-3.5 h-3.5 text-slate-500" /><span>{vendor.phone}</span>
              </a>
            </>
          )}
          {!isAdv && verMeta.verified && vendor.status === 'active' && (
            <button type="button" onClick={onAskQuotation} className="px-3 py-1.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold inline-flex items-center gap-1.5">
              <Send className="w-3.5 h-3.5" /><span>Ask for Quotation</span>
            </button>
          )}
          {(vendor.empanelmentSource === 'HIPRO_WEB' || vendor.empanelmentTrackingId) && (
            <button type="button" disabled={isRefreshingVendor} onClick={onLiveRefresh} className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 border border-slate-200 disabled:opacity-50">
              <RefreshCw className={`w-3.5 h-3.5 text-blue-600 ${isRefreshingVendor ? 'animate-spin' : ''}`} /><span>Live Refresh</span>
            </button>
          )}
          <button type="button" onClick={onEdit} className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 border border-slate-200">
            <Edit2 className="w-3.5 h-3.5 text-slate-500" /><span>Edit</span>
          </button>
        </div>
      </div>

      {/* 2-COLUMN VENDOR SIDEBAR + WORKSPACE */}
      <div className="flex flex-col lg:flex-row items-start gap-4">
        {/* DEDICATED VENDOR SIDEBAR */}
        <aside className="w-full lg:w-72 shrink-0 space-y-3 lg:sticky lg:top-20">
          {/* Partner Identity Snapshot Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 font-bold text-lg flex items-center justify-center overflow-hidden shrink-0">
                {vendor.imageUrl ? <img src={vendor.imageUrl} alt={vendor.name} className="w-full h-full object-cover" /> : (vendor.businessName || vendor.name || 'V').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-black text-slate-900 truncate">{vendor.businessName || vendor.name}</h2>
                <p className="text-xs text-slate-500 truncate">{vendor.name} • {vendor.city || 'India'}</p>
                <div className="flex items-center gap-1.5 flex-wrap mt-1">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${isAdv ? 'bg-teal-50 text-[#0F766E] border-teal-200' : 'bg-red-50 text-[#dc2626] border-red-200'}`}>
                    {isAdv ? 'Adventure' : 'Construction'}
                  </span>
                  {vendor.empanelmentTrackingId && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">
                      {vendor.empanelmentTrackingId}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-slate-400 block text-[10px]">Quotes Value</span>
                <span className="font-mono font-bold text-slate-900">₹{totalQuotesValue.toLocaleString('en-IN')}</span>
              </div>
              <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-slate-400 block text-[10px]">Rating &amp; Tier</span>
                <span className="font-bold text-slate-900">★ {displayRating} • {(vendor.empanelmentTier || vendor.capacity || 'CLASS C').replace('_', ' ')}</span>
              </div>
            </div>
          </div>

          {/* Vendor Section Navigation Sidebar */}
          <div className="bg-white rounded-xl border border-slate-200 p-2">
            <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Vendor Workspace Menu
            </div>
            <div className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
              {sidebarItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`shrink-0 lg:w-full text-left px-3 py-2.5 rounded-lg flex items-center justify-between gap-2 transition-colors ${
                      active
                        ? (isAdv ? 'bg-[#0F766E] text-white' : 'bg-[#0F2C59] text-white')
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                      <div className="min-w-0">
                        <div className="text-xs font-bold leading-tight whitespace-nowrap">{item.label}</div>
                        <div className={`text-[10px] hidden lg:block truncate ${active ? 'text-white/80' : 'text-slate-400'}`}>{item.sub}</div>
                      </div>
                    </div>
                    {item.badge !== undefined && (
                      <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Verification & Status Controls */}
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">Verification Control</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${verMeta.cls}`}>{verMeta.label}</span>
            </div>
            <select
              value={verMeta.code}
              disabled={isVerifyingKYC}
              onChange={(e) => onUpdateVerification?.(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg text-xs font-bold border border-slate-200 bg-slate-50 text-slate-800"
            >
              <option value="APPROVED">Approved / Verified</option>
              <option value="UNDER_VERIFICATION">Under Verification</option>
              <option value="DOCS_REQUESTED">Docs Requested</option>
              <option value="REJECTED">Rejected</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isVerifyingKYC}
                onClick={onToggleKYC}
                className={`py-2 px-2.5 rounded-lg text-[11px] font-bold border ${
                  verificationCode(vendor) === 'APPROVED'
                    ? 'bg-white hover:bg-red-50 text-red-700 border-red-200'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                }`}
              >
                {verificationCode(vendor) === 'APPROVED' ? 'Revoke KYC' : 'Approve KYC'}
              </button>
              <select
                value={vendor.status || 'active'}
                onChange={(e) => onUpdateStatus(e.target.value)}
                disabled={isUpdatingStatus}
                className="py-2 px-2 rounded-lg text-[11px] font-bold bg-white border border-slate-200 text-slate-800"
              >
                <option value="active">Active</option>
                <option value="busy">Busy</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
        </aside>

        {/* RIGHT CONTENT WORKSPACE */}
        <div className="flex-1 min-w-0 w-full space-y-4">
          {activeTab === 'overview' && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  ['Total Quotations', totalAllQuotesCount, 'BOQ + Dispatches + RFQs'],
                  ['Won / Assigned Jobs', assignedJobs.length, 'Active & completed'],
                  ['KYC Docs Ready', `${uploadedDocsCount} / 4`, verificationCode(vendor) === 'APPROVED' ? 'Admin Verified' : 'Review Needed'],
                  ['Eligibility Score', `${vendor.eligibilityScore || 85} / 100`, vendor.empanelmentSource || 'LOCAL'],
                ].map(([label, val, sub]) => (
                  <div key={label} className="bg-white p-3.5 rounded-xl border border-slate-200">
                    <div className="text-[11px] text-slate-500">{label}</div>
                    <div className="text-lg font-black text-slate-900 mt-0.5">{val}</div>
                    <div className="text-[10px] text-slate-400">{sub}</div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {[
                  {
                    title: 'Enterprise & Trade Profile',
                    rows: [
                      ['Vendor / System ID', vendor.id],
                      ['Empanelment ID', vendor.empanelmentTrackingId || 'Local Vendor'],
                      ['Business / Firm Name', vendor.businessName || 'Independent'],
                      ['Owner / Authorized Contact', vendor.name],
                      ['Category & Trade', `${vendor.category || 'Services'} • ${vendor.specialization || 'General'}`],
                      ['Vendor Type & Team', `${vendor.vendorType || 'LABOR'}${vendor.teamSize ? ` • Team ${vendor.teamSize}` : ''}`],
                      ['Experience & Base Fee', `${vendor.experience || '3+ Years'} • ₹${vendor.minCharge || 500}`],
                    ],
                  },
                  {
                    title: 'Address, Territory & Tax Info',
                    rows: [
                      ['Phone', vendor.phone || '—'],
                      ['Email', vendor.email || '—'],
                      ['Full Address', [vendor.address, vendor.district || vendor.city, vendor.state, vendor.pincode].filter(Boolean).join(', ') || vendor.city || '—'],
                      ['GSTIN Number', vendor.gstinNumber ? `${vendor.gstinNumber} (${vendor.isGstVerified ? 'NIC Verified' : 'Unverified'})` : 'Not Provided'],
                      ['PAN / MSME Udyam', `${vendor.panNumber || '—'} / ${vendor.msmeUdyamNo || '—'}`],
                      ['Bank & IFSC', vendor.bankName ? `${vendor.bankName} (${vendor.accountNumber || '—'} • ${vendor.ifscCode || '—'})` : 'Not Added'],
                      ['Work Capacity', `${vendor.capacity || 'SMALL'} (${vendor.currentJobCount || 0} / ${vendor.maxConcurrentJobs || 5} Jobs)`],
                    ],
                  },
                ].map((card) => (
                  <div key={card.title} className="bg-white p-5 rounded-xl border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <h4 className="text-sm font-bold text-slate-900">{card.title}</h4>
                      <button type="button" onClick={onEdit} className="text-[11px] font-bold text-blue-600 hover:underline">Edit Profile</button>
                    </div>
                    {card.rows.map(([label, val]) => (
                      <div key={label} className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 py-1 border-b border-slate-50 last:border-0">
                        <span className="text-slate-500">{label}</span>
                        <span className="font-semibold text-slate-900 sm:text-right break-words">{val}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              {vendor.externalDetails && (
                <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <h4 className="text-sm font-bold text-slate-900">Empanelment Profile</h4>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${vendor.externalDetails.ceoSigned ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                      {vendor.externalDetails.currentStage || (vendor.externalDetails.ceoSigned ? 'CEO Signed' : 'Empanelled')}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2">
                    {[
                      ['Owner & Designation', [vendor.externalDetails.ownerName, vendor.externalDetails.designation].filter(Boolean).join(' • ') || '—'],
                      ['Owner Contact', vendor.externalDetails.ownerContact || vendor.phone || '—'],
                      ['Entity Type', `${(vendor.externalDetails.entityType || '—').replace(/_/g, ' ')}${vendor.externalDetails.establishmentYear ? ` (Est. ${vendor.externalDetails.establishmentYear})` : ''}`],
                      ...(vendor.externalDetails.supplierType ? [['Supplier Type', vendor.externalDetails.supplierType]] : []),
                      ['Primary Category', vendor.externalDetails.primaryCategory || vendor.category || '—'],
                      ['Subcategories', (vendor.externalDetails.subcategories || []).join(', ') || vendor.skillsDetails || '—'],
                      ['Project Scale', vendor.externalDetails.projectScale || '—'],
                      ['Turnover Bracket', vendor.externalDetails.turnoverBracket || 'Not Disclosed'],
                      ['Largest Order Value', vendor.externalDetails.largestOrderValue || '—'],
                      ['Existing Empanelments', vendor.externalDetails.existingEmpanelments || '—'],
                      ['CEO Signoff', vendor.externalDetails.ceoSigned ? `Signed (${vendor.externalDetails.signatoryName || 'CEO'}${vendor.externalDetails.ceoSignedDate ? ` on ${new Date(vendor.externalDetails.ceoSignedDate).toLocaleDateString('en-IN')}` : ''})` : 'Pending CEO Signoff'],
                      ['Submitted At', vendor.externalDetails.submittedAt ? new Date(vendor.externalDetails.submittedAt).toLocaleDateString('en-IN') : '—'],
                      ['Approved At', vendor.externalDetails.approvedAt ? new Date(vendor.externalDetails.approvedAt).toLocaleDateString('en-IN') : '—'],
                    ].map(([label, val]) => (
                      <div key={label} className="py-1.5 border-b border-slate-50">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{label}</div>
                        <div className="font-semibold text-slate-900 mt-0.5 break-words">{val}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'kyc' && (
            <div className="space-y-4 text-xs">
              <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-slate-900">Documents &amp; KYC</h3>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button type="button" disabled={isVerifyingKYC} onClick={() => onUpdateVerification?.('DOCS_REQUESTED')} className="px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold">
                    Request Docs
                  </button>
                  <button type="button" disabled={isVerifyingKYC} onClick={() => onUpdateVerification?.('APPROVED')} className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                    Approve KYC
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {docCards.map((doc) => (
                  <div key={doc.key} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 inline-flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-[#0F2C59]" />
                        {doc.label}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${doc.present ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
                        {doc.present ? (verificationCode(vendor) === 'APPROVED' ? 'Verified' : 'On File') : 'Missing'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={docForm[doc.numField]}
                        onChange={(e) => setDocForm((p) => ({ ...p, [doc.numField]: e.target.value }))}
                        placeholder={doc.placeholder}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 font-mono text-xs text-slate-900"
                      />
                      <button
                        type="button"
                        disabled={isVerifyingKYC}
                        onClick={() => onSaveDocuments?.({ [doc.numField]: docForm[doc.numField] })}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-black text-white font-semibold shrink-0"
                      >
                        Save #
                      </button>
                    </div>

                    {doc.key === 'gst' && (docForm.gstinNumber || vendor.gstinNumber) && (
                      <div className="space-y-1.5">
                        {gstVerification && (
                          <div className="text-[11px] text-emerald-700 font-semibold truncate">
                            {gstVerification.tradeName || gstVerification.legalName} ({gstVerification.statusDetails?.label || 'Active'})
                          </div>
                        )}
                        <button type="button" disabled={adminVerifyingGst} onClick={onVerifyGST} className="w-full py-1.5 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold border border-blue-200 disabled:opacity-50">
                          {adminVerifyingGst ? 'Verifying on NIC...' : 'Verify GSTIN on NIC Portal'}
                        </button>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      {doc.url ? (
                        <button type="button" onClick={() => setPreviewDoc({ name: doc.label, url: doc.url })} className="inline-flex items-center gap-1 text-blue-600 font-semibold hover:underline">
                          <Eye className="w-3.5 h-3.5" /><span>Preview Scan</span>
                        </button>
                      ) : (
                        <span className="text-slate-400">No file uploaded</span>
                      )}

                      <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer">
                        <Upload className="w-3 h-3" />
                        <span>{doc.url ? 'Replace Scan' : 'Upload Scan'}</span>
                        <input type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => handleFileUploadDoc(e, doc.urlField)} />
                      </label>
                    </div>
                  </div>
                ))}
              </div>

              {/* Bank Settlement Details Card */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-slate-900">Bank Settlement &amp; MSME Compliance</h4>
                  <button
                    type="button"
                    disabled={isVerifyingKYC}
                    onClick={() => onSaveDocuments?.({
                      bankName: docForm.bankName,
                      accountNumber: docForm.accountNumber,
                      ifscCode: docForm.ifscCode,
                      msmeUdyamNo: docForm.msmeUdyamNo,
                    })}
                    className="px-3.5 py-1.5 rounded-lg bg-[#0F2C59] hover:bg-[#0B2545] text-white font-semibold"
                  >
                    Save Bank Info
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  {[
                    ['bankName', 'Bank Name', 'e.g. State Bank of India'],
                    ['accountNumber', 'Account Number', 'Account Number'],
                    ['ifscCode', 'IFSC Code', 'SBIN0001234'],
                    ['msmeUdyamNo', 'MSME / Udyam #', 'UDYAM-RJ-00-0000000'],
                  ].map(([field, lbl, ph]) => (
                    <label key={field} className="space-y-1 block">
                      <span className="font-semibold text-slate-600">{lbl}</span>
                      <input
                        value={docForm[field]}
                        onChange={(e) => setDocForm((p) => ({ ...p, [field]: e.target.value }))}
                        placeholder={ph}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 font-mono text-slate-900"
                      />
                    </label>
                  ))}
                </div>
              </div>

              {vendor.externalDetails && (vendor.externalDetails.msmeDocUrl || vendor.externalDetails.workExperienceDocUrl || vendor.externalDetails.digitalCertificateUrl) && (
                <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                  <h4 className="font-bold text-sm text-slate-900">Empanelment Certificates</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { label: 'Digital Empanelment Certificate', url: vendor.externalDetails.digitalCertificateUrl },
                      { label: 'MSME / Udyam Certificate', url: vendor.externalDetails.msmeDocUrl },
                      { label: 'Work Experience Document', url: vendor.externalDetails.workExperienceDocUrl },
                    ].map((extDoc) => (
                      <div key={extDoc.label} className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800 truncate">{extDoc.label}</div>
                          <div className="text-[10px] text-slate-500">{extDoc.url ? 'Available to preview' : 'Not uploaded'}</div>
                        </div>
                        {extDoc.url && (
                          <button type="button" onClick={() => setPreviewDoc({ name: extDoc.label, url: extDoc.url })} className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-blue-600 font-semibold hover:bg-blue-50 shrink-0 inline-flex items-center gap-1">
                            <Eye className="w-3 h-3" /><span>View</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'quotes' && (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-slate-900">Quotations &amp; Dispatches</h3>
                {!isAdv && verMeta.verified && vendor.status === 'active' && (
                  <button type="button" onClick={onAskQuotation} className="px-3.5 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0">
                    <Send className="w-3.5 h-3.5" /><span>New Quote Request</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                {[
                  ['All Quotes', totalAllQuotesCount, 'Total combined'],
                  ['Customer / BOQ Quotes', vendorQuotes.length, `₹${vendorQuotes.reduce((s, q) => s + (Number(q.quotePrice) || 0), 0).toLocaleString('en-IN')}`],
                  ['Admin Dispatches', requirementDispatches.length, `₹${requirementDispatches.reduce((s, d) => s + (Number(d.budgetAmount) || 0), 0).toLocaleString('en-IN')}`],
                  ['Procurement RFQs', vendorRfqs.length, `₹${vendorRfqs.reduce((s, r) => s + (Number(r.quotedPrice) || 0), 0).toLocaleString('en-IN')}`],
                ].map(([lbl, cnt, sub]) => (
                  <div key={lbl} className="bg-white p-3.5 rounded-xl border border-slate-200">
                    <div className="text-slate-500">{lbl}</div>
                    <div className="text-lg font-black text-slate-900">{cnt}</div>
                    <div className="text-[11px] font-mono text-emerald-700 font-semibold">{sub}</div>
                  </div>
                ))}
              </div>

              <DataTable
                header={<div className="p-3.5 border-b border-slate-200 font-bold text-xs text-slate-900">1. Customer &amp; BOQ Submitted Quotations ({vendorQuotes.length})</div>}
                columns={[['Request #'], ['Service & Customer'], ['BOQ / Scope Notes'], ['Timeline'], ['Status'], ['Quote (₹)', 'text-right']]}
                emptyText="No customer/BOQ quotations submitted yet."
                rows={vendorQuotes.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-800">{q.request?.requestNumber || `#${q.requestId?.slice(0, 8)}`}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{q.request?.servicecode || 'Service Quote'}</div>
                      <div className="text-slate-500">{q.request?.customername || 'Customer'}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-700 max-w-xs"><div className="line-clamp-2">{q.notes || 'Standard BOQ Quotation'}</div></td>
                    <td className="py-3 px-4 text-slate-600">{q.estimatedTimeline || '1-2 Working Days'}</td>
                    <td className="py-3 px-4"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${quoteBadge(q.status)}`}>{q.status}</span></td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">₹{(q.quotePrice || 0).toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              />

              <DataTable
                header={<div className="p-3.5 border-b border-slate-200 font-bold text-xs text-slate-900">2. Admin Quotation &amp; Work Dispatches ({requirementDispatches.length})</div>}
                columns={[['Dispatch #'], ['Title & Scope'], ['Budget / Quoted (₹)'], ['Priority'], ['Status']]}
                emptyText="No Admin requirement or quotation dispatches sent to this vendor yet."
                rows={requirementDispatches.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono font-semibold text-[#0F2C59]">{d.dispatchNumber}</td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-semibold text-slate-900">{d.title}</div>
                      <div className="text-slate-500 line-clamp-2">{d.scopeOfWork}</div>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">{d.budgetAmount ? `₹${Number(d.budgetAmount).toLocaleString('en-IN')}` : 'Pending Quote'}</td>
                    <td className="py-3 px-4"><span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[10px]">{d.priority || 'NORMAL'}</span></td>
                    <td className="py-3 px-4">
                      <select
                        value={d.status}
                        onChange={(e) => onUpdateDispatchStatus?.(d.id, e.target.value)}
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

              <DataTable
                header={<div className="p-3.5 border-b border-slate-200 font-bold text-xs text-slate-900">3. Procurement Material / Labor RFQs ({vendorRfqs.length})</div>}
                columns={[['RFQ #'], ['Requirement'], ['Quality & Timeline'], ['Status'], ['Quoted (₹)', 'text-right']]}
                emptyText="No procurement RFQs sent to this vendor yet."
                rows={vendorRfqs.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-800">{r.rfqNumber}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">
                        {r.type === 'MATERIAL' ? r.materialRequirement?.materialName : r.laborRequirement?.workCategory || r.type}
                      </div>
                      <div className="text-slate-500">{r.procurementLead?.projectName || r.type}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{r.quotedTimeline || '—'} {r.qualityDetails ? `• ${r.qualityDetails}` : ''}</td>
                    <td className="py-3 px-4"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">{r.status}</span></td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">{r.quotedPrice ? `₹${Number(r.quotedPrice).toLocaleString('en-IN')}` : 'Pending'}</td>
                  </tr>
                ))}
              />
            </div>
          )}

          {activeTab === 'jobs' && (
            <DataTable
              header={<div className="p-3.5 border-b border-slate-200 font-bold text-xs text-slate-900">Assigned Jobs &amp; Work Orders ({assignedJobs.length})</div>}
              columns={[['Tracking #'], ['Customer'], ['Location'], ['Status'], ['Awarded (₹)', 'text-right']]}
              emptyText="No projects assigned yet."
              rows={assignedJobs.map((job) => (
                <tr key={job.id}>
                  <td className="py-3 px-4 font-mono font-semibold text-blue-700">#{job.trackingid || job.requestNumber || job.id.slice(0, 8)}</td>
                  <td className="py-3 px-4 font-medium text-slate-900">{job.serviceName || job.customerName || job.customername || 'Work order'}</td>
                  <td className="py-3 px-4 text-slate-600">{job.addressline || job.location || vendor.city}</td>
                  <td className="py-3 px-4 uppercase font-semibold text-slate-700">{job.status}</td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">{job.quotePrice == null ? '—' : (job.budgetOnly ? 'Budget ₹' : '₹') + job.quotePrice.toLocaleString('en-IN')}</td>
                </tr>
              ))}
            />
          )}

          {activeTab === 'shared' && (
            <DataTable
              header={<div className="p-3.5 border-b border-slate-200 font-bold text-xs text-slate-900">Shared Customer Leads ({sharedRequests.length})</div>}
              columns={[['Request #'], ['Service'], ['Shared Date'], ['Action', 'text-right']]}
              emptyText="No leads shared yet."
              rows={sharedRequests.map((sr) => (
                <tr key={sr.id}>
                  <td className="py-3 px-4 font-mono font-semibold text-slate-800">{sr.request?.requestNumber || `#${sr.requestId?.slice(0, 8)}`}</td>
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
      </div>

      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4" onClick={() => setPreviewDoc(null)}>
          <div className="bg-white rounded-2xl max-w-2xl w-full p-4 sm:p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-bold text-sm text-slate-950">{previewDoc.name}</h3>
              <button type="button" onClick={() => setPreviewDoc(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-[75vh] overflow-auto rounded-xl bg-slate-100 flex items-center justify-center p-3">
              {String(previewDoc.url).startsWith('data:application/pdf') || String(previewDoc.url).toLowerCase().endsWith('.pdf') ? (
                <iframe src={previewDoc.url} title={previewDoc.name} className="w-full h-[65vh] rounded-lg border-0 bg-white" />
              ) : (
                <img src={previewDoc.url} alt={previewDoc.name} className="max-w-full max-h-[68vh] object-contain rounded-lg" />
              )}
            </div>
          </div>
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
        <h3 className="text-sm font-bold text-slate-900">Share Customer Request</h3>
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
            emptyText="No approved construction vendors available."
            rows={vendors.filter((v) => !isAdventureVendor(v) && getVerificationMeta(v).verified && v.status === 'active').map((vendor) => {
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-600">Specialization *</span>
              <select name="specialization" value={vendorForm.specialization || ''} onChange={update('specialization')} className={inputCls}>
                {hasCustomSpec && <option value={vendorForm.specialization}>{vendorForm.specialization}</option>}
                <optgroup label="Services Specializations">{SERVICES_SPECS.map((s) => <option key={s} value={s}>{s}</option>)}</optgroup>
                <optgroup label="Adventure Specializations">{ADVENTURE_SPECS.map((s) => <option key={s} value={s}>{s}</option>)}</optgroup>
              </select>
            </label>
            {vendorForm.category !== 'Adventure' && (
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-600">Supply / Work Type</span>
                <select name="vendorType" value={vendorForm.vendorType || 'LABOR'} onChange={update('vendorType')} className={`${inputCls} font-semibold`}>
                  <option value="LABOR">Labor / Contractor (Mason)</option>
                  <option value="MATERIAL">Material Supplier</option>
                  <option value="BOTH">Both (Material + Labor)</option>
                </select>
              </label>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="space-y-1 block"><span className="font-semibold text-slate-600">Experience</span><input name="experience" value={vendorForm.experience || ''} onChange={update('experience')} placeholder="8 Years" className={inputCls} /></label>
            <label className="space-y-1 block"><span className="font-semibold text-slate-600">Min Charge (₹)</span><input name="minCharge" type="number" value={vendorForm.minCharge || ''} onChange={update('minCharge')} placeholder="1000" className={inputCls} /></label>
            <div className="space-y-1.5 block">
              <span className="font-semibold text-slate-600 block">Status</span>
              <div className="h-9 flex items-center px-1">
                <ToggleSwitch
                  checked={(vendorForm.status || 'active') === 'active'}
                  onLabel="Active"
                  offLabel="Inactive"
                  onChange={(next) => setVendorForm((prev) => ({ ...prev, status: next ? 'active' : 'inactive' }))}
                />
              </div>
            </div>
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
