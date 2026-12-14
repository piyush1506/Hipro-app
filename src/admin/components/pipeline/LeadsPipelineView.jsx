import React, { useState, useEffect } from 'react';
import {
  Phone,
  CheckCircle,
  XCircle,
  Calendar,
  Clock,
  MapPin,
  Search,
  Plus,
  RefreshCw,
  ChevronRight,
  ClipboardList,
  ShieldCheck,
  HardHat,
  Trash2,
  User,
  Video,
  X,
} from 'lucide-react';
import { isAdventureItem } from '../../utils/domainScope.js';

const STATUS_CONFIG = {
  NEW: { label: 'New Lead', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  CONTACTED: { label: 'Contacted', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  VERIFIED: { label: 'Verified & Qualified', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  SITE_VISIT_SCHEDULED: { label: 'Site Visit Scheduled', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  SITE_VISITED: { label: 'Site Visited', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  REQUIREMENTS_CREATED: { label: 'Requirements Created', color: 'bg-teal-50 text-teal-700 border-teal-200' },
  PROCUREMENT_IN_PROGRESS: { label: 'Procurement Active', color: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
  QUOTATIONS_RECEIVED: { label: 'Quotes Received', color: 'bg-sky-50 text-sky-700 border-sky-200' },
  VENDORS_ASSIGNED: { label: 'Vendors Assigned', color: 'bg-green-50 text-green-700 border-green-200' },
  PROJECT_STARTED: { label: 'Project Started', color: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  IN_PROGRESS: { label: 'Work In Progress', color: 'bg-orange-50 text-orange-700 border-orange-200' },
  COMPLETED: { label: 'Completed', color: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  REJECTED: { label: 'Rejected', color: 'bg-slate-100 text-slate-600 border-slate-200' },
};

const VISIT_TIME_SLOTS = [
  'Morning (09:00 AM - 12:00 PM)',
  'Morning (10:00 AM - 01:00 PM)',
  'Afternoon (12:00 PM - 04:00 PM)',
  'Afternoon (02:00 PM - 05:00 PM)',
  'Evening (04:00 PM - 07:00 PM)',
  'CUSTOM',
];

const getAuthHeaders = () => {
  const headers = { 'Content-Type': 'application/json' };
  const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
};

const toIsoDateOrEmpty = (val) => {
  const s = String(val || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
};

const initTimeSlotState = (rawTime) => {
  const clean = String(rawTime || '').trim();
  if (!clean) return { slot: 'Morning (10:00 AM - 01:00 PM)', custom: '' };
  if (VISIT_TIME_SLOTS.includes(clean)) return { slot: clean, custom: '' };
  return { slot: 'CUSTOM', custom: clean };
};

const resolveTimeSlotValue = (slot, custom) => (
  slot === 'CUSTOM' ? String(custom || '').trim() : String(slot || '').trim()
);

const formatLeadLocation = (location, city) => {
  const loc = String(location || '').trim();
  const c = String(city || '').trim();
  if (!loc) return c;
  if (!c) return loc;
  if (loc.toLowerCase().includes(c.toLowerCase())) return loc;
  if (loc.includes(',')) return loc;
  return `${loc}, ${c}`;
};

const isVideoMedia = (url) => Boolean(url && typeof url === 'string' && (/\.(mp4|webm|ogg|mov)$/i.test(url) || url.includes('/videos/')));

const resolveMediaUrl = (url, apiBase) => {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw) || raw.startsWith('data:')) return raw;
  const base = String(apiBase || '').replace(/\/$/, '');
  return base ? `${base}${raw.startsWith('/') ? '' : '/'}${raw}` : raw;
};

function TimeSlotSelectFields({ slot, custom, onSlotChange, onCustomChange, requiredCustom = false }) {
  return (
    <>
      <div>
        <label className="block font-bold text-slate-700 mb-1">Time Slot</label>
        <select
          value={slot}
          onChange={(e) => onSlotChange(e.target.value)}
          className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
        >
          {VISIT_TIME_SLOTS.map((opt) => (
            <option key={opt} value={opt}>{opt === 'CUSTOM' ? 'Custom Time Window...' : opt}</option>
          ))}
        </select>
      </div>
      {slot === 'CUSTOM' && (
        <div className="col-span-2">
          <label className="block font-bold text-slate-700 mb-1">Custom Time Window {requiredCustom ? '*' : ''}</label>
          <input
            type="text"
            required={requiredCustom}
            value={custom}
            onChange={(e) => onCustomChange(e.target.value)}
            placeholder="e.g. 11:30 AM - 01:00 PM"
            className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
          />
        </div>
      )}
    </>
  );
}

export default function LeadsPipelineView({
  API_BASE = '',
  currentUserRole = 'SUPER_ADMIN',
  userPermissions = [],
  showToastMsg,
  onOpenRequirementBuilder,
  onOpenProcurement,
}) {
  const apiUrl = (path) => `${String(API_BASE || '').replace(/\/$/, '')}${path}`;
  const notify = (msg, type = 'info') => {
    if (showToastMsg) showToastMsg(msg, type);
  };

  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [countsByStatus, setCountsByStatus] = useState({});
  const [engineers, setEngineers] = useState([]);

  // Modals state
  const [selectedLead, setSelectedLead] = useState(null);
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [verifyNotes, setVerifyNotes] = useState('');
  const [verifyPreferredDate, setVerifyPreferredDate] = useState('');
  const [verifyPreferredTime, setVerifyPreferredTime] = useState('Morning (10:00 AM - 01:00 PM)');
  const [verifyCustomTime, setVerifyCustomTime] = useState('');

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignEngineerId, setAssignEngineerId] = useState('');
  const [assignScheduledDate, setAssignScheduledDate] = useState('');
  const [assignScheduledTime, setAssignScheduledTime] = useState('Morning (10:00 AM - 01:00 PM)');
  const [assignCustomTime, setAssignCustomTime] = useState('');
  const [assignNotes, setAssignNotes] = useState('');

  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('Morning (10:00 AM - 01:00 PM)');
  const [scheduleCustomTime, setScheduleCustomTime] = useState('');

  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('Customer not interested');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    customerName: '',
    customerPhone: '',
    customerAddress: '',
    city: 'Bhilwara',
    serviceName: 'Civil Construction',
    issueDescription: '',
    preferredDate: '',
    preferredTime: 'Morning (10:00 AM - 01:00 PM)',
    customTime: '',
    source: 'MANUAL',
  });

  const [photoModal, setPhotoModal] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const isTelecaller = currentUserRole === 'TELECALLER';
  const isCivilEngineer = currentUserRole === 'CIVIL_ENGINEER';
  const isSuperAdmin = currentUserRole === 'SUPER_ADMIN' || currentUserRole === 'ADMIN' || userPermissions.includes('*');

  const canVerify = isSuperAdmin || isTelecaller || userPermissions.includes('leads.verify');
  const canAssign = isSuperAdmin || isTelecaller || userPermissions.includes('leads.assign');
  const canCreateReq = isSuperAdmin || isCivilEngineer || userPermissions.includes('requirements.create');
  const todayIso = new Date().toISOString().split('T')[0];

  useEffect(() => {
    fetchLeads();
    fetchEngineers();
  }, [statusFilter, sourceFilter]);

  const fetchLeads = async () => {
    setLoading(true);
    try {
      let url = apiUrl('/api/v1/leads?');
      if (statusFilter !== 'ALL') url += `status=${encodeURIComponent(statusFilter)}&`;
      if (sourceFilter !== 'ALL') url += `source=${encodeURIComponent(sourceFilter)}&`;

      const res = await fetch(url, { headers: getAuthHeaders() });
      const data = await res.json();
      if (data.success) {
        setLeads(data.leads || []);
        setCountsByStatus(data.countsByStatus || {});
      } else if (data.message) {
        notify(data.message, 'error');
      }
    } catch (err) {
      console.error('Fetch leads error:', err);
      notify('Failed to fetch customer leads', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchEngineers = async () => {
    try {
      const res = await fetch(apiUrl('/api/v1/staff'), { headers: getAuthHeaders() });
      const data = await res.json();
      if (data.success && data.staff) {
        const engs = data.staff.filter(
          (s) => s.role?.name === 'CIVIL_ENGINEER' || s.role?.name === 'SUPER_ADMIN'
        );
        setEngineers(engs);
        if (engs.length > 0 && !assignEngineerId) setAssignEngineerId(engs[0].id);
      }
    } catch (e) {
      console.error('Fetch engineers error:', e);
    }
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    if (!selectedLead) return;
    const chosenTime = resolveTimeSlotValue(verifyPreferredTime, verifyCustomTime);
    setSubmitting(true);
    try {
      const res = await fetch(apiUrl(`/api/v1/leads/${selectedLead.id}/verify`), {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          telecallerNotes: verifyNotes,
          preferredDate: verifyPreferredDate || undefined,
          preferredTime: chosenTime || undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        notify(data.message || 'Lead verified', 'success');
        setShowVerifyModal(false);
        fetchLeads();
      } else {
        notify(data.message || 'Verification failed', 'error');
      }
    } catch (err) {
      console.error('Verify error:', err);
      notify('Verification request failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!selectedLead || !assignEngineerId) return;
    if (!assignScheduledDate) {
      notify('Please select a custom site visit date', 'error');
      return;
    }
    const chosenTime = resolveTimeSlotValue(assignScheduledTime, assignCustomTime);
    setSubmitting(true);
    try {
      const res = await fetch(apiUrl(`/api/v1/leads/${selectedLead.id}/assign`), {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          engineerId: assignEngineerId,
          scheduledDate: assignScheduledDate,
          scheduledTime: chosenTime,
          notes: assignNotes,
        }),
      });
      const data = await res.json();
      if (data.success) {
        notify(data.message || 'Engineer assigned', 'success');
        setShowAssignModal(false);
        fetchLeads();
      } else {
        notify(data.message || 'Assignment failed', 'error');
      }
    } catch (err) {
      console.error('Assign error:', err);
      notify('Engineer assignment failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleScheduleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedLead || !scheduleDate) {
      notify('Please select a custom inspection date', 'error');
      return;
    }
    const chosenTime = resolveTimeSlotValue(scheduleTime, scheduleCustomTime);
    setSubmitting(true);
    try {
      const res = await fetch(apiUrl(`/api/v1/leads/${selectedLead.id}/schedule`), {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          preferredDate: scheduleDate,
          preferredTime: chosenTime,
        }),
      });
      const data = await res.json();
      if (data.success) {
        notify(`Inspection scheduled on ${scheduleDate}`, 'success');
        setShowScheduleModal(false);
        fetchLeads();
      } else {
        notify(data.message || 'Failed to update schedule', 'error');
      }
    } catch (err) {
      console.error('Schedule error:', err);
      notify('Failed to update inspection date', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!selectedLead) return;
    setSubmitting(true);
    try {
      const res = await fetch(apiUrl(`/api/v1/leads/${selectedLead.id}/reject`), {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ reason: rejectReason }),
      });
      const data = await res.json();
      if (data.success) {
        notify(data.message || 'Lead rejected', 'success');
        setShowRejectModal(false);
        fetchLeads();
      } else {
        notify(data.message || 'Failed to reject lead', 'error');
      }
    } catch (err) {
      console.error('Reject error:', err);
      notify('Failed to reject lead', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteLead = async (lead) => {
    if (!lead || !window.confirm(`Delete lead ${lead.leadNumber} (${lead.customerName})?`)) return;
    try {
      const res = await fetch(apiUrl(`/api/v1/leads/${lead.id}`), {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        notify(data.message || 'Lead deleted', 'success');
        fetchLeads();
      } else {
        notify(data.message || 'Failed to delete lead', 'error');
      }
    } catch (err) {
      console.error('Delete lead error:', err);
      notify('Failed to delete lead', 'error');
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    const chosenTime = resolveTimeSlotValue(createForm.preferredTime, createForm.customTime);
    setSubmitting(true);
    try {
      const res = await fetch(apiUrl('/api/v1/leads'), {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          customerName: createForm.customerName,
          customerPhone: createForm.customerPhone,
          customerAddress: createForm.customerAddress,
          city: createForm.city,
          serviceName: createForm.serviceName,
          issueDescription: createForm.issueDescription,
          preferredDate: createForm.preferredDate || undefined,
          preferredTime: createForm.preferredDate && chosenTime ? chosenTime : undefined,
          source: createForm.source,
        }),
      });
      const data = await res.json();
      if (data.success) {
        notify(data.message || 'Lead created', 'success');
        setShowCreateModal(false);
        setCreateForm({
          customerName: '',
          customerPhone: '',
          customerAddress: '',
          city: 'Bhilwara',
          serviceName: 'Civil Construction',
          issueDescription: '',
          preferredDate: '',
          preferredTime: 'Morning (10:00 AM - 01:00 PM)',
          customTime: '',
          source: 'MANUAL',
        });
        fetchLeads();
      } else {
        notify(data.message || 'Creation failed', 'error');
      }
    } catch (err) {
      console.error('Create lead error:', err);
      notify('Failed to create lead', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openScheduleEditor = (lead) => {
    const t = initTimeSlotState(lead.preferredTime);
    setSelectedLead(lead);
    setScheduleDate(toIsoDateOrEmpty(lead.preferredDate));
    setScheduleTime(t.slot);
    setScheduleCustomTime(t.custom);
    setShowScheduleModal(true);
  };

  const openVerifyEditor = (lead) => {
    const t = initTimeSlotState(lead.preferredTime);
    setSelectedLead(lead);
    setVerifyNotes(lead.telecallerNotes || '');
    setVerifyPreferredDate(toIsoDateOrEmpty(lead.preferredDate));
    setVerifyPreferredTime(t.slot);
    setVerifyCustomTime(t.custom);
    setShowVerifyModal(true);
  };

  const openAssignEditor = (lead) => {
    if (isAdventureItem(lead)) {
      notify('Site Engineers never work in the Adventure category.', 'error');
      return;
    }
    const t = initTimeSlotState(lead.preferredTime);
    setSelectedLead(lead);
    setAssignScheduledDate(toIsoDateOrEmpty(lead.preferredDate));
    setAssignScheduledTime(t.slot);
    setAssignCustomTime(t.custom);
    setAssignNotes('');
    setShowAssignModal(true);
  };

  const totalAllLeads = Object.values(countsByStatus).reduce((sum, n) => sum + (Number(n) || 0), 0);

  const filteredLeads = leads.filter((l) => {
    if (isCivilEngineer && isAdventureItem(l)) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (l.leadNumber || '').toLowerCase().includes(q) ||
      (l.customerName || '').toLowerCase().includes(q) ||
      (l.customerPhone || '').includes(q) ||
      (l.serviceName || '').toLowerCase().includes(q) ||
      (l.city || '').toLowerCase().includes(q) ||
      (l.location || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header & Pipeline KPI Summary */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-heading font-extrabold text-xl text-slate-900 tracking-tight">
              Customer Leads & Project Pipeline
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
              Role: {currentUserRole}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Incoming customer requirements from Cart, Online Payments, Inspection requests, and Telecaller qualification.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchLeads}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-all shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-600' : 'text-slate-500'}`} />
            <span>Refresh</span>
          </button>

          {(isSuperAdmin || isTelecaller) && (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-all shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Lead</span>
            </button>
          )}
        </div>
      </div>

      {/* Pipeline Quick Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        {[
          { key: 'ALL', label: 'All Leads', count: totalAllLeads || leads.length },
          { key: 'NEW', label: '1. New Leads', count: countsByStatus.NEW || 0 },
          { key: 'CONTACTED', label: '2. Contacted', count: countsByStatus.CONTACTED || 0 },
          { key: 'VERIFIED', label: '3. Qualified for Visit', count: countsByStatus.VERIFIED || 0 },
          { key: 'SITE_VISIT_SCHEDULED', label: '4. Visit Scheduled', count: countsByStatus.SITE_VISIT_SCHEDULED || 0 },
          { key: 'REQUIREMENTS_CREATED', label: '5. Requirements Ready', count: countsByStatus.REQUIREMENTS_CREATED || 0 },
          { key: 'PROCUREMENT_IN_PROGRESS', label: '6. In Procurement', count: countsByStatus.PROCUREMENT_IN_PROGRESS || 0 },
          { key: 'VENDORS_ASSIGNED', label: '7. Vendors Assigned', count: countsByStatus.VENDORS_ASSIGNED || 0 },
          {
            key: 'PROJECT_STARTED,IN_PROGRESS',
            label: '8. Projects Active',
            count: (countsByStatus.PROJECT_STARTED || 0) + (countsByStatus.IN_PROGRESS || 0),
          },
          { key: 'REJECTED', label: '9. Rejected', count: countsByStatus.REJECTED || 0 },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`px-3.5 py-1.5 rounded-xl font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 ${
              statusFilter === tab.key
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                statusFilter === tab.key ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Search & Source Filter Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search lead number, customer, phone, service..."
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-medium text-slate-800"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap w-full md:w-auto">
          <span className="text-[11px] font-semibold text-slate-400 mr-1">Source:</span>
          {['ALL', 'INSPECTION', 'PAYMENT', 'CART', 'MANUAL'].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSourceFilter(s)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                sourceFilter === s
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Leads Cards Grid */}
      {loading ? (
        <div className="py-20 text-center bg-white rounded-xl border border-slate-200 shadow-sm">
          <RefreshCw className="w-8 h-8 text-blue-500 animate-spin mx-auto mb-2" />
          <p className="text-xs text-slate-400 font-medium">Loading customer leads pipeline...</p>
        </div>
      ) : filteredLeads.length === 0 ? (
        <div className="py-20 text-center bg-white rounded-xl border border-dashed border-slate-200">
          <ClipboardList className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <h4 className="font-heading font-bold text-sm text-slate-700">No leads found in this stage</h4>
          <p className="text-xs text-slate-400 mt-1">Try switching status filters or search terms.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
          {filteredLeads.map((lead) => {
            const statusConfig = STATUS_CONFIG[lead.status] || {
              label: lead.status,
              color: 'bg-slate-100 text-slate-600 border-slate-200',
            };
            const locationText = formatLeadLocation(lead.location, lead.city);
            const mediaList = Array.isArray(lead.mediaUrl)
              ? lead.mediaUrl.map((u) => resolveMediaUrl(u, API_BASE)).filter(Boolean)
              : [];
            const isEarlyStage = lead.status === 'NEW' || lead.status === 'CONTACTED';

            return (
              <div
                key={lead.id}
                className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-sm hover:border-slate-300 transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  {/* Lead Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono font-bold text-sm text-blue-700 tracking-tight">
                          {lead.leadNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700 border border-slate-200">
                          {lead.source}
                        </span>
                      </div>
                      <h3 className="font-heading font-bold text-base text-slate-900 mt-1 truncate">
                        {lead.serviceName}
                      </h3>
                      {lead.subServiceName && (
                        <p className="text-xs font-semibold text-blue-600 truncate">{lead.subServiceName}</p>
                      )}
                    </div>

                    <span className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border shrink-0 ${statusConfig.color}`}>
                      {statusConfig.label}
                    </span>
                  </div>

                  {/* Customer Information Block */}
                  <div className="p-3 bg-slate-50 rounded-xl space-y-1.5 text-xs text-slate-700 border border-slate-200/70 font-medium">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-slate-900 font-bold min-w-0">
                        <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{lead.customerName}</span>
                      </div>
                      <a
                        href={`tel:${lead.customerPhone}`}
                        className="inline-flex items-center gap-1 text-blue-600 font-bold hover:underline shrink-0"
                        title="Click to Call"
                      >
                        <Phone className="w-3 h-3" />
                        <span>{lead.customerPhone}</span>
                      </a>
                    </div>

                    {locationText && (
                      <div className="flex items-center gap-1.5 text-slate-500 text-[11px] truncate">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{locationText}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 text-slate-500 text-[11px]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">
                          {lead.preferredDate
                            ? `Visit: ${lead.preferredDate}${lead.preferredTime ? ` • ${lead.preferredTime}` : ''}`
                            : 'Inspection date not set'}
                        </span>
                      </div>
                      {lead.status !== 'REJECTED' && lead.status !== 'COMPLETED' && (
                        <button
                          type="button"
                          onClick={() => openScheduleEditor(lead)}
                          className="text-blue-600 hover:underline font-semibold shrink-0"
                        >
                          {lead.preferredDate ? 'Change Date' : 'Set Date'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Customer Issue Description */}
                  {lead.issueDescription && (
                    <div className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      <span className="font-bold text-slate-700">Requirement: </span>
                      {lead.issueDescription}
                    </div>
                  )}

                  {/* Media Thumbnails */}
                  {mediaList.length > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      {mediaList.slice(0, 4).map((url, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setPhotoModal({ photos: mediaList, index: i, title: `${lead.leadNumber} Site Media` })}
                          className="w-12 h-12 rounded-lg overflow-hidden border border-slate-200 hover:border-blue-500 shrink-0 bg-slate-100"
                        >
                          {isVideoMedia(url) ? (
                            <div className="w-full h-full bg-slate-900 text-white flex items-center justify-center">
                              <Video className="w-4 h-4" />
                            </div>
                          ) : (
                            <img
                              src={url}
                              alt={`Site photo ${i + 1}`}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          )}
                        </button>
                      ))}
                      {mediaList.length > 4 && (
                        <button
                          type="button"
                          onClick={() => setPhotoModal({ photos: mediaList, index: 4, title: `${lead.leadNumber} Site Media` })}
                          className="w-12 h-12 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center justify-center text-[11px] font-bold text-slate-600 shrink-0"
                        >
                          +{mediaList.length - 4}
                        </button>
                      )}
                    </div>
                  )}

                  {/* Qualification Badges */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 flex-wrap gap-1">
                    {lead.verifiedBy ? (
                      <span className="flex items-center gap-1 text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                        <ShieldCheck className="w-3 h-3 text-emerald-600" />
                        <span>Verified by {lead.verifiedBy.name}</span>
                      </span>
                    ) : lead.status === 'REJECTED' ? (
                      <span className="text-slate-600 font-semibold bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                        Closed / Rejected
                      </span>
                    ) : isEarlyStage ? (
                      <span className="text-amber-700 font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-100">
                        Pending Verification
                      </span>
                    ) : (
                      <span className="text-blue-700 font-semibold bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                        Active Workflow
                      </span>
                    )}

                    {lead.assignedTo ? (
                      <span className="flex items-center gap-1 text-purple-700 font-semibold bg-purple-50 px-2 py-0.5 rounded border border-purple-100">
                        <HardHat className="w-3 h-3 text-purple-600" />
                        <span>Eng. {lead.assignedTo.name}</span>
                      </span>
                    ) : (
                      lead.status === 'VERIFIED' && !isAdventureItem(lead) && (
                        <span className="text-slate-400">Needs Engineer</span>
                      )
                    )}
                  </div>
                </div>

                {/* Pipeline Actions Footer */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  {lead.status === 'NEW' || lead.status === 'CONTACTED' ? (
                    <div className="flex items-center gap-1.5 w-full">
                      {canVerify && (
                        <button
                          type="button"
                          onClick={() => openVerifyEditor(lead)}
                          className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-1.5"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Verify & Qualify</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedLead(lead);
                          setShowRejectModal(true);
                        }}
                        className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 border border-slate-200 transition-all"
                        title="Reject Lead"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>

                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteLead(lead)}
                          className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 border border-slate-200 transition-all"
                          title="Delete Lead"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ) : lead.status === 'VERIFIED' ? (
                    <div className="flex items-center gap-1.5 w-full">
                      {canAssign && !isAdventureItem(lead) && (
                        <button
                          type="button"
                          onClick={() => openAssignEditor(lead)}
                          className="flex-1 py-2 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-1.5"
                        >
                          <HardHat className="w-3.5 h-3.5" />
                          <span>Assign Civil Engineer</span>
                        </button>
                      )}
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteLead(lead)}
                          className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 border border-slate-200 transition-all"
                          title="Delete Lead"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ) : lead.status === 'SITE_VISIT_SCHEDULED' ? (
                    <div className="flex items-center justify-between gap-2 w-full">
                      {canCreateReq ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (onOpenRequirementBuilder) onOpenRequirementBuilder(lead);
                          }}
                          className="flex-1 py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-1.5"
                        >
                          <ClipboardList className="w-3.5 h-3.5" />
                          <span>Create Requirement Analysis</span>
                        </button>
                      ) : (
                        <span className="text-xs text-purple-700 font-semibold flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> Site visit pending by {lead.assignedTo?.name || 'Engineer'}
                        </span>
                      )}
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteLead(lead)}
                          className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 border border-slate-200 transition-all"
                          title="Delete Lead"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ) : lead.status === 'REJECTED' ? (
                    <div className="flex items-center justify-between w-full">
                      <span className="text-[11px] font-medium text-slate-500 truncate">
                        {lead.telecallerNotes || 'Lead rejected'}
                      </span>
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteLead(lead)}
                          className="inline-flex items-center gap-1 py-1 px-2.5 rounded-lg text-red-600 hover:bg-red-50 text-xs font-semibold shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between w-full gap-2">
                      <span className="text-[11px] font-bold text-slate-600">
                        {lead.requirementAnalysis ? (
                          <span>
                            {lead.requirementAnalysis._count?.materialRequirements || 0} Materials • {lead.requirementAnalysis._count?.laborRequirements || 0} Labor
                          </span>
                        ) : 'Requirements logged'}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (onOpenProcurement) onOpenProcurement(lead);
                          }}
                          className="py-1.5 px-3 rounded-lg text-blue-600 hover:bg-blue-50 text-xs font-bold transition-all flex items-center gap-1"
                        >
                          <span>Open Details</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                        {isSuperAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteLead(lead)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                            title="Delete Lead"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Verify Lead Modal */}
      {showVerifyModal && selectedLead && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-emerald-600" />
                <h3 className="font-heading font-bold text-base text-slate-900">
                  Verify & Qualify Lead
                </h3>
              </div>
              <button type="button" onClick={() => setShowVerifyModal(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleVerifySubmit} className="space-y-3.5 text-xs">
              <div>
                <span className="font-bold text-slate-800">{selectedLead.customerName}</span> ({selectedLead.customerPhone})
                <p className="text-slate-500">{selectedLead.serviceName} • {formatLeadLocation(selectedLead.location, selectedLead.city)}</p>
                {selectedLead.preferredDate && (
                  <p className="text-slate-500 mt-0.5">
                    Customer Requested: <span className="font-semibold text-slate-700">{selectedLead.preferredDate} {selectedLead.preferredTime || ''}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Telecaller Qualification Notes *</label>
                <textarea
                  rows={3}
                  value={verifyNotes}
                  onChange={(e) => setVerifyNotes(e.target.value)}
                  placeholder="e.g. Spoke to customer, confirmed site address, customer requested visit on Saturday morning..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Confirmed Date</label>
                  <input
                    type="date"
                    min={todayIso}
                    value={verifyPreferredDate}
                    onChange={(e) => setVerifyPreferredDate(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
                  />
                </div>
                <TimeSlotSelectFields
                  slot={verifyPreferredTime}
                  custom={verifyCustomTime}
                  onSlotChange={setVerifyPreferredTime}
                  onCustomChange={setVerifyCustomTime}
                  requiredCustom={verifyPreferredTime === 'CUSTOM'}
                />
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowVerifyModal(false)}
                  className="flex-1 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2 text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl font-bold shadow-sm"
                >
                  {submitting ? 'Verifying...' : 'Confirm Qualification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Civil Engineer Modal */}
      {showAssignModal && selectedLead && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <HardHat className="w-5 h-5 text-purple-600" />
                <h3 className="font-heading font-bold text-base text-slate-900">
                  Assign Civil Engineer for Site Visit
                </h3>
              </div>
              <button type="button" onClick={() => setShowAssignModal(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Select Civil Engineer *</label>
                <select
                  value={assignEngineerId}
                  onChange={(e) => setAssignEngineerId(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-medium"
                  required
                >
                  {engineers.length === 0 && <option value="">No civil engineers found</option>}
                  {engineers.map((eng) => (
                    <option key={eng.id} value={eng.id}>
                      {eng.name} ({eng.phone || eng.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Visit Date *</label>
                  <input
                    type="date"
                    required
                    min={todayIso}
                    value={assignScheduledDate}
                    onChange={(e) => setAssignScheduledDate(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
                  />
                </div>
                <TimeSlotSelectFields
                  slot={assignScheduledTime}
                  custom={assignCustomTime}
                  onSlotChange={setAssignScheduledTime}
                  onCustomChange={setAssignCustomTime}
                  requiredCustom={assignScheduledTime === 'CUSTOM'}
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Instructions for Engineer</label>
                <textarea
                  rows={2}
                  value={assignNotes}
                  onChange={(e) => setAssignNotes(e.target.value)}
                  placeholder="e.g. Inspect RCC slab cracks and estimate shuttering & cement requirements..."
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="flex-1 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2 text-white bg-purple-600 hover:bg-purple-700 rounded-xl font-bold shadow-sm"
                >
                  {submitting ? 'Assigning...' : 'Dispatch Engineer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Inspection Date Modal */}
      {showScheduleModal && selectedLead && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-blue-600" />
                <div>
                  <h3 className="font-heading font-bold text-base text-slate-900">
                    Schedule Inspection Date
                  </h3>
                  <p className="text-[11px] text-slate-500">{selectedLead.leadNumber} • {selectedLead.customerName}</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowScheduleModal(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleScheduleSubmit} className="space-y-3.5 text-xs">
              {selectedLead.preferredDate && (
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-600">
                  Current Slot: <span className="font-bold text-slate-800">{selectedLead.preferredDate} {selectedLead.preferredTime || ''}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Custom Date *</label>
                  <input
                    type="date"
                    required
                    min={todayIso}
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
                  />
                </div>
                <TimeSlotSelectFields
                  slot={scheduleTime}
                  custom={scheduleCustomTime}
                  onSlotChange={setScheduleTime}
                  onCustomChange={setScheduleCustomTime}
                  requiredCustom={scheduleTime === 'CUSTOM'}
                />
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  className="flex-1 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-xl font-bold shadow-sm"
                >
                  {submitting ? 'Saving...' : 'Save Inspection Date'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Lead Modal */}
      {showRejectModal && selectedLead && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl space-y-4">
            <h3 className="font-heading font-bold text-base text-red-600">
              Reject Lead {selectedLead.leadNumber}
            </h3>

            <form onSubmit={handleRejectSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Rejection Reason</label>
                <select
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                >
                  <option value="Customer not interested">Customer not interested</option>
                  <option value="Invalid or unreachable phone number">Invalid or unreachable phone number</option>
                  <option value="Out of service area">Out of service area</option>
                  <option value="Duplicate lead">Duplicate lead</option>
                  <option value="Customer budget mismatch">Customer budget mismatch</option>
                </select>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowRejectModal(false)}
                  className="flex-1 py-2 text-slate-600 bg-slate-100 rounded-xl font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2 text-white bg-red-600 hover:bg-red-700 rounded-xl font-bold"
                >
                  Confirm Reject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Lead Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-heading font-bold text-base text-slate-900">
                Create New Customer Lead
              </h3>
              <button type="button" onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Customer Name *</label>
                  <input
                    type="text"
                    required
                    value={createForm.customerName}
                    onChange={(e) => setCreateForm({ ...createForm, customerName: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Phone Number *</label>
                  <input
                    type="tel"
                    required
                    value={createForm.customerPhone}
                    onChange={(e) => setCreateForm({ ...createForm, customerPhone: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Service</label>
                  <input
                    type="text"
                    value={createForm.serviceName}
                    onChange={(e) => setCreateForm({ ...createForm, serviceName: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    value={createForm.city}
                    onChange={(e) => setCreateForm({ ...createForm, city: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Preferred Inspection Date</label>
                  <input
                    type="date"
                    min={todayIso}
                    value={createForm.preferredDate}
                    onChange={(e) => setCreateForm({ ...createForm, preferredDate: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
                  />
                </div>
                <TimeSlotSelectFields
                  slot={createForm.preferredTime}
                  custom={createForm.customTime}
                  onSlotChange={(val) => setCreateForm({ ...createForm, preferredTime: val })}
                  onCustomChange={(val) => setCreateForm({ ...createForm, customTime: val })}
                  requiredCustom={Boolean(createForm.preferredDate) && createForm.preferredTime === 'CUSTOM'}
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Site Address</label>
                <input
                  type="text"
                  value={createForm.customerAddress}
                  onChange={(e) => setCreateForm({ ...createForm, customerAddress: e.target.value })}
                  placeholder="e.g. 42 Shanti Nagar, Near Court Road"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Work Description</label>
                <textarea
                  rows={2}
                  value={createForm.issueDescription}
                  onChange={(e) => setCreateForm({ ...createForm, issueDescription: e.target.value })}
                  placeholder="e.g. Slab casting 1500 sq ft, requires shuttering and labor"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 py-2 text-slate-600 bg-slate-100 rounded-xl font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-xl font-bold shadow-sm"
                >
                  {submitting ? 'Creating...' : 'Save Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Evidence Photo/Video Lightbox */}
      {photoModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden border border-slate-200 shadow-xl">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{photoModal.title}</h3>
              <button type="button" onClick={() => setPhotoModal(null)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="w-full h-80 bg-slate-950 rounded-xl flex items-center justify-center overflow-hidden">
                {isVideoMedia(photoModal.photos[photoModal.index]) ? (
                  <video key={photoModal.photos[photoModal.index]} src={photoModal.photos[photoModal.index]} controls autoPlay className="max-w-full max-h-full" />
                ) : (
                  <img src={photoModal.photos[photoModal.index]} alt="Site evidence" className="max-w-full max-h-full object-contain" />
                )}
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {photoModal.photos.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPhotoModal({ ...photoModal, index: idx })}
                    className={`w-14 h-14 rounded-lg overflow-hidden border-2 shrink-0 ${photoModal.index === idx ? 'border-blue-600' : 'border-slate-200'}`}
                  >
                    {isVideoMedia(p) ? (
                      <div className="w-full h-full bg-slate-900 text-white flex items-center justify-center">
                        <Video className="w-4 h-4" />
                      </div>
                    ) : (
                      <img src={p} alt={`Thumb ${idx + 1}`} className="w-full h-full object-cover" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
