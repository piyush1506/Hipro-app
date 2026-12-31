import {BillReview} from '../sections/PaymentTools';
import {ReceiptText} from 'lucide-react';
import { ProcurementLanguage, useProcurementText } from '../../ProcurementLanguage';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Calculator,
  CheckCircle2,
  ClipboardList,
  FolderKanban,
  LogOut,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  User,
  ArrowLeft,
  X,
} from 'lucide-react';
import RequirementBuilderView from '../pipeline/RequirementBuilderView.jsx';
import { isAdventureItem } from '../../utils/domainScope.js';

const PROJECT_STAGES = [
  { key: 'PLANNING', label: 'Plan' },
  { key: 'MATERIAL_PROCUREMENT', label: 'Materials' },
  { key: 'LABOR_MOBILIZATION', label: 'Labor' },
  { key: 'IN_PROGRESS', label: 'Execution' },
  { key: 'INSPECTION', label: 'Audit' },
  { key: 'COMPLETED', label: 'Done' },
];

const STATUS_STYLE = {
  NEW: { label: 'New', cls: 'bg-blue-50 text-blue-700' },
  CONTACTED: { label: 'Contacted', cls: 'bg-amber-50 text-amber-700' },
  VERIFIED: { label: 'Needs Visit', cls: 'bg-sky-50 text-sky-700' },
  SITE_VISIT_SCHEDULED: { label: 'Scheduled', cls: 'bg-purple-50 text-purple-700' },
  SITE_VISITED: { label: 'Visited', cls: 'bg-indigo-50 text-indigo-700' },
  REQUIREMENTS_CREATED: { label: 'BOQ Ready', cls: 'bg-teal-50 text-teal-700' },
  PROCUREMENT_IN_PROGRESS: { label: 'Procurement', cls: 'bg-cyan-50 text-cyan-700' },
  QUOTATIONS_RECEIVED: { label: 'Quotes Ready', cls: 'bg-sky-50 text-sky-700' },
  VENDORS_ASSIGNED: { label: 'Ready to Start', cls: 'bg-emerald-50 text-emerald-700' },
  PROJECT_STARTED: { label: 'Active Site', cls: 'bg-blue-50 text-blue-700' },
  IN_PROGRESS: { label: 'In Progress', cls: 'bg-orange-50 text-orange-700' },
  COMPLETED: { label: 'Completed', cls: 'bg-emerald-100 text-emerald-800' },
};

const STARTABLE_STATUSES = new Set(['VENDORS_ASSIGNED', 'QUOTATIONS_RECEIVED']);

function statusBadge(status) {
  const key = String(status || 'NEW').toUpperCase();
  return STATUS_STYLE[key] || { label: key.replace(/_/g, ' '), cls: 'bg-slate-100 text-slate-700' };
}

export default function SiteEngineerPanel({
  API_BASE,
  currentUserStaff,
  requests = [],
  onLogout,
  showToastMsg,
  refreshRequests,
}) {
  const pt = useProcurementText();
  const [tab, setTab] = useState('visits'); // 'visits' | 'sites' | 'account'
  const [filter, setFilter] = useState('ALL'); // 'ALL' | 'SCHEDULED' | 'NEEDS_BOQ'
  const [search, setSearch] = useState('');

  const [leads, setLeads] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingProjectId, setUpdatingProjectId] = useState(null);
  const [startingLeadId, setStartingLeadId] = useState(null);

  const [boqLead, setBoqLead] = useState(null);

  const [scheduleLead, setScheduleLead] = useState(null);
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('10:00 AM');
  const [savingSchedule, setSavingSchedule] = useState(false);

  const authHeaders = () => {
    const token = localStorage.getItem('hipro_admin_token') || localStorage.getItem('token') || '';
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const notify = (msg, type = 'success') => showToastMsg?.(pt(msg), type);

  const fetchLeads = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/leads?limit=200`, { headers: authHeaders() });
      const data = await res.json();
      if (data.success) {
        const list = Array.isArray(data.data) ? data.data : data.leads || [];
        setLeads(list.filter((l) => !isAdventureItem(l)));
      }
    } catch {
      notify('Failed to load site visits', 'error');
    }
  };

  const fetchProjects = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/projects`, { headers: authHeaders() });
      const data = await res.json();
      if (data.success) {
        const list = Array.isArray(data.data) ? data.data : data.projects || [];
        setProjects(list.filter((p) => !isAdventureItem(p.lead || p)));
      }
    } catch {
      notify('Failed to load active sites', 'error');
    }
  };

  const refreshAll = async () => {
    setLoading(true);
    await Promise.all([
      fetchLeads(),
      fetchProjects(),
      refreshRequests ? refreshRequests() : Promise.resolve(),
    ]);
    setLoading(false);
  };

  useEffect(() => {
    refreshAll();
  }, []);

  const scheduledLeads = useMemo(
    () => leads.filter((l) => String(l.status || '').toUpperCase() === 'SITE_VISIT_SCHEDULED'),
    [leads]
  );

  const needsBoqLeads = useMemo(
    () =>
      leads.filter((l) => {
        const st = String(l.status || '').toUpperCase();
        return ['VERIFIED', 'SITE_VISIT_SCHEDULED', 'SITE_VISITED'].includes(st) && !l.requirementAnalysis;
      }),
    [leads]
  );

  const visibleLeads = useMemo(() => {
    let base = leads;
    if (filter === 'SCHEDULED') base = scheduledLeads;
    if (filter === 'NEEDS_BOQ') base = needsBoqLeads;
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter((l) =>
      [l.serviceName, l.customerName, l.phone, l.city, l.address, l.leadNumber]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [leads, scheduledLeads, needsBoqLeads, filter, search]);

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    if (!scheduleLead || !scheduleDate) {
      notify('Please pick a date', 'error');
      return;
    }
    setSavingSchedule(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/leads/${scheduleLead.id}/schedule`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ preferredDate: scheduleDate, preferredTime: scheduleTime }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message || 'Could not schedule visit');
      notify(`Visit scheduled for ${scheduleDate}`, 'success');
      setScheduleLead(null);
      await fetchLeads();
    } catch (err) {
      notify(err.message || 'Schedule failed', 'error');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleStartProject = async (lead) => {
    setStartingLeadId(lead.id);
    try {
      const res = await fetch(`${API_BASE}/api/v1/projects`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          leadId: lead.id,
          totalBudget: lead.requirementAnalysis?.estimatedBudget || undefined,
          notes: `Started by engineer for ${lead.serviceName || 'Site Work'}`,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message || 'Could not start project');
      notify('Project started', 'success');
      await Promise.all([fetchLeads(), fetchProjects()]);
      setTab('sites');
    } catch (err) {
      notify(err.message || 'Failed to start project', 'error');
    } finally {
      setStartingLeadId(null);
    }
  };

  const handleUpdateStage = async (projectId, newStatus) => {
    setUpdatingProjectId(projectId);
    try {
      const res = await fetch(`${API_BASE}/api/v1/projects/${projectId}/status`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message || 'Stage update failed');
      notify(`Updated to ${newStatus.replace(/_/g, ' ')}`, 'success');
      await fetchProjects();
    } catch (err) {
      notify(err.message || 'Stage update failed', 'error');
    } finally {
      setUpdatingProjectId(null);
    }
  };

  const openBoq = (lead) => {
    setBoqLead(lead);
  };

  if (boqLead) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <div className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3 flex items-center gap-3">
          <button
            type="button"
            onClick={async () => {
              setBoqLead(null);
              await fetchLeads();
            }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#007AFF]"
          >
            <ArrowLeft className="w-4 h-4" />
            {pt("Back")}
          </button>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">
              {pt("BOQ —")} {boqLead.serviceName || boqLead.customerName || 'Site Survey'}
            </p>
            <p className="text-xs text-slate-500 truncate">{boqLead.address || boqLead.city || ''}</p>
          </div>
        </div>
        <div className="flex-1 p-3 max-w-4xl w-full mx-auto">
          <RequirementBuilderView
            API_BASE={API_BASE}
            lead={boqLead}
            initialLead={boqLead}
            showToastMsg={notify}
            onSaved={async () => {
              notify(pt("BOQ saved & sent for review"), 'success');
              setBoqLead(null);
              await fetchLeads();
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] pb-24">
      {/* Simple Top Bar */}
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-base font-semibold text-slate-900 truncate">
              {tab === 'bills' ? pt('Invoices') : tab === 'visits' ? pt("Site Visits") : tab === 'sites' ? pt("Active Sites") : pt("Profile")}
            </h1>
            <p className="text-xs text-slate-500 truncate">
              {currentUserStaff?.name || 'Site Engineer'}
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

      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-3">
        {tab === 'bills' && <BillReview api={API_BASE} pt={pt}/>}
        {tab === 'visits' && (
          <>
            {/* Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {[
                { id: 'ALL', label: `All (${leads.length})` },
                { id: 'SCHEDULED', label: `Scheduled (${scheduledLeads.length})` },
                { id: 'NEEDS_BOQ', label: `Needs BOQ (${needsBoqLeads.length})` },
              ].map((pill) => {
                const active = filter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setFilter(pill.id)}
                    className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium border transition ${
                      active
                        ? 'bg-[#007AFF] text-white border-[#007AFF]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={pt("Search customer, service or city...")}
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25"
              />
            </div>

            {/* Visits List */}
            {loading ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
                {pt("Loading site visits...")}
              </div>
            ) : visibleLeads.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-1">
                <ClipboardList className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-medium text-slate-700">{pt("No visits found")}</p>
                <p className="text-xs text-slate-500">{pt("New assigned site visits will show up here.")}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {visibleLeads.map((lead) => {
                  const st = statusBadge(lead.status);
                  const canStart = STARTABLE_STATUSES.has(String(lead.status || '').toUpperCase());
                  return (
                    <div key={lead.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-slate-900 truncate">
                            {lead.serviceName || lead.service?.name || 'Site Inspection'}
                          </h3>
                          <p className="text-xs text-slate-600 mt-0.5 truncate">
                            {lead.customerName || 'Customer'}{lead.leadNumber ? ` • ${lead.leadNumber}` : ''}
                          </p>
                        </div>
                        <span className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${st.cls}`}>
                          {st.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        {(lead.address || lead.city) && (
                          <span className="inline-flex items-center gap-1 min-w-0">
                            <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                            <span className="truncate">{lead.address || lead.city}</span>
                          </span>
                        )}
                        {lead.preferredDate && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            {lead.preferredDate}{lead.preferredTime ? ` • ${lead.preferredTime}` : ''}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {lead.phone && (
                          <a
                            href={`tel:${lead.phone}`}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            {pt("Call")}
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setScheduleLead(lead);
                            setScheduleDate(lead.preferredDate || '');
                            setScheduleTime(lead.preferredTime || '10:00 AM');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          {pt("Schedule")}
                        </button>
                        <button
                          type="button"
                          onClick={() => openBoq(lead)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#007AFF] text-white text-xs font-medium hover:bg-blue-600"
                        >
                          <Calculator className="w-3.5 h-3.5" />
                          {lead.requirementAnalysis ? pt("Edit BOQ") : pt("Create BOQ")}
                        </button>
                        {canStart && (
                          <button
                            type="button"
                            disabled={startingLeadId === lead.id}
                            onClick={() => handleStartProject(lead)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {startingLeadId === lead.id ? pt("Starting...") : pt("Start Site")}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {tab === 'sites' && (
          <>
            {loading ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
                {pt("Loading active sites...")}
              </div>
            ) : projects.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-1">
                <FolderKanban className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-medium text-slate-700">{pt("No active sites yet")}</p>
                <p className="text-xs text-slate-500">{pt("Approved & assigned projects appear here for stage updates.")}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {projects.map((p) => {
                  const curStage = String(p.status || 'PLANNING').toUpperCase();
                  return (
                    <div key={p.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-slate-900 truncate">
                            {p.lead?.serviceName || p.projectNumber || 'Construction Site'}
                          </h3>
                          <p className="text-xs text-slate-500 truncate">
                            {p.projectNumber} • {p.lead?.customerName || 'Customer'}
                          </p>
                        </div>
                        <span className="shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-[#007AFF]">
                          {curStage.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                        {PROJECT_STAGES.map((stage) => {
                          const active = curStage === stage.key;
                          return (
                            <button
                              key={stage.key}
                              type="button"
                              disabled={updatingProjectId === p.id || active}
                              onClick={() => handleUpdateStage(p.id, stage.key)}
                              className={`px-2 py-2 rounded-lg text-[11px] font-medium border transition ${
                                active
                                  ? 'bg-[#007AFF] text-white border-[#007AFF]'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50'
                              }`}
                            >
                              {stage.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {tab === 'account' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-blue-50 text-[#007AFF] flex items-center justify-center">
                <User className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{currentUserStaff?.name || 'Site Engineer'}</p>
                <p className="text-xs text-slate-500 truncate">{currentUserStaff?.email || currentUserStaff?.phone || ''}</p>
                <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-blue-50 text-[#007AFF]">
                  {pt("CIVIL ENGINEER")}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-[11px] text-slate-500">{pt("Total Visits")}</p>
                <p className="text-lg font-semibold text-slate-900">{leads.length}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-[11px] text-slate-500">{pt("Active Sites")}</p>
                <p className="text-lg font-semibold text-slate-900">{projects.length}</p>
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

      {/* Schedule Modal */}
      {scheduleLead && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleSaveSchedule} className="bg-white rounded-2xl w-full max-w-sm border border-slate-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">{pt("Schedule Site Visit")}</h3>
              <button type="button" onClick={() => setScheduleLead(null)} className="p-1 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">{pt("Date")}</label>
                <input
                  type="date"
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">{pt("Time Slot")}</label>
                <select
                  value={scheduleTime}
                  onChange={(e) => setScheduleTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                >
                  <option>09:00 AM</option>
                  <option>10:00 AM</option>
                  <option>12:00 PM</option>
                  <option>02:00 PM</option>
                  <option>04:00 PM</option>
                  <option>06:00 PM</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 px-4 py-3 bg-slate-50 border-t border-slate-200">
              <button type="button" onClick={() => setScheduleLead(null)} className="px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-white">
                {pt("Cancel")}
              </button>
              <button type="submit" disabled={savingSchedule} className="px-4 py-2 text-xs font-medium rounded-xl bg-[#007AFF] text-white disabled:opacity-50">
                {savingSchedule ? pt("Saving...") : pt("Save")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Clean 3-Tab Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200">
        <div className="max-w-3xl mx-auto grid grid-cols-4">
          {[
            { id: 'bills', label: 'Invoices', icon: ReceiptText },
            { id: 'visits', label: 'Visits', icon: ClipboardList, badge: needsBoqLeads.length },
            { id: 'sites', label: 'Sites', icon: FolderKanban, badge: projects.length },
            { id: 'account', label: 'Profile', icon: User, badge: 0 },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative flex flex-col items-center justify-center py-2.5 gap-0.5 text-[11px] font-medium ${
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
