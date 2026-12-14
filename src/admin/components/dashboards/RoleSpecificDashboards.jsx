import React, { useState } from 'react';
import { isAdventureItem } from '../../utils/domainScope.js';
import {
  Phone,
  PhoneCall,
  UserCheck,
  CheckCircle,
  Clock,
  MapPin,
  Search,
  Filter,
  ArrowRight,
  ClipboardList,
  AlertCircle,
  MessageCircle,
  HardHat,
  Package,
  ShoppingCart,
  Users,
  Award,
  Calendar,
  Sparkles,
  TrendingUp,
  FileText,
  Calculator,
  RefreshCw,
  Building2,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Check,
  Zap,
  Tag
} from 'lucide-react';

// ===================================================================
// 1. TELECALLER LEAD DESK DASHBOARD
// Focus: Inbound leads, customer verification, cart drop-offs, chat
// ===================================================================
export function TelecallerDashboard({
  requests = [],
  customerLeads = [],
  chatThreads = [],
  activityMetrics = {},
  setActiveTab,
  onOpenChatWithCustomer,
  currentUserStaff,
  fetchAllData
}) {
  const [leadFilter, setLeadFilter] = useState('ALL'); // 'ALL' | 'NEW' | 'CART' | 'URGENT'
  const [searchTerm, setSearchTerm] = useState('');

  // Combine and sort leads needing telecaller action
  const combinedLeads = [
    ...requests.map(r => ({
      id: r.id,
      number: r.requestNumber,
      customerName: r.user?.name || 'Customer',
      phone: r.user?.phoneNumber || r.phone || '',
      city: r.city || r.location || 'Bhilwara',
      service: r.servicecode || 'Inspection Request',
      urgency: r.urgency || 'NORMAL',
      status: r.status || 'SUBMITTED',
      isCart: false,
      date: r.created_at || r.preferredDate || new Date().toISOString()
    })),
    ...customerLeads.map(l => ({
      id: l.id,
      number: l.leadNumber || `LEAD-${(l.customerPhone || '').slice(-4)}`,
      customerName: l.customerName || 'Inquiring Visitor',
      phone: l.customerPhone || '',
      city: l.city || 'Bhilwara',
      service: l.serviceName || l.subServiceName || 'Cart Item',
      urgency: l.hasActiveCart ? 'URGENT' : 'NORMAL',
      status: l.status || (l.hasActiveCart ? 'ACTIVE_CART' : 'EXPLORING'),
      isCart: Boolean(l.hasActiveCart),
      cartTotal: l.cartTotal || 0,
      date: l.updated_at || new Date().toISOString()
    }))
  ];

  const pendingLeads = combinedLeads.filter(l => {
    const isPending = ['SUBMITTED', 'NEW', 'ACTIVE_CART', 'EXPLORING', 'CONTACTED'].includes(l.status);
    if (!isPending) return false;
    if (leadFilter === 'NEW' && l.status !== 'NEW' && l.status !== 'SUBMITTED') return false;
    if (leadFilter === 'CART' && !l.isCart) return false;
    if (leadFilter === 'URGENT' && l.urgency !== 'URGENT') return false;
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      l.customerName.toLowerCase().includes(q) ||
      l.phone.includes(q) ||
      l.city.toLowerCase().includes(q) ||
      l.service.toLowerCase().includes(q) ||
      l.number.toLowerCase().includes(q)
    );
  });

  const totalNewCount = combinedLeads.filter(l => ['NEW', 'SUBMITTED'].includes(l.status)).length;
  const activeCartCount = activityMetrics.activeCartLeads || combinedLeads.filter(l => l.isCart).length;
  const verifiedCount = requests.filter(r => ['VERIFIED', 'SITE_VISIT_SCHEDULED', 'ACCEPTED', 'QUOTED'].includes(r.status)).length;
  const unreadChats = chatThreads.reduce((acc, t) => acc + (t.unreadCountAdmin || 0), 0);

  return (
    <div className="space-y-6">
      {/* Telecaller Welcome Header - Clean & Simple */}
      <div className="bg-white rounded-xl p-3.5 sm:p-4 border border-slate-200/90 shadow-2xs">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200/80">
                <PhoneCall className="w-3 h-3 text-blue-600" />
                Telecaller Desk
              </span>
            </div>
            <h1 className="font-heading text-lg font-bold text-slate-900">
              Customer Leads & Calls
            </h1>
            <p className="text-slate-500 text-xs">
              Welcome, <strong className="text-slate-700">{currentUserStaff?.name || 'Staff'}</strong>. Call customers and book site visits.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => setActiveTab('leads')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-2xs transition-all"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Customer Leads</span>
            </button>
            <button
              onClick={() => setActiveTab('customer-activity')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold border border-slate-200 transition-all"
            >
              <ShoppingCart className="w-3.5 h-3.5 text-slate-500" />
              <span>Active Carts ({activeCartCount})</span>
            </button>
            <button
              onClick={() => setActiveTab('chat')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold border border-slate-200 transition-all"
            >
              <MessageCircle className="w-3.5 h-3.5 text-slate-500" />
              <span>Live Chat ({chatThreads.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 Focused Telecaller KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: New Leads to Call */}
        <div
          onClick={() => { setLeadFilter('NEW'); }}
          className={`p-5 rounded-2xl bg-white border transition-all cursor-pointer shadow-xs ${
            leadFilter === 'NEW' ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-slate-200 hover:border-blue-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">New Inquiries to Call</span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              <PhoneCall className="w-5 h-5" />
            </div>
          </div>
          <div className="font-heading font-extrabold text-3xl text-slate-900 mt-2">
            {totalNewCount}
          </div>
          <div className="flex items-center gap-1.5 mt-2.5 text-xs">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
              Needs First Contact
            </span>
          </div>
        </div>

        {/* Card 2: Active Carts (Explorations) */}
        <div
          onClick={() => { setLeadFilter('CART'); }}
          className={`p-5 rounded-2xl bg-white border transition-all cursor-pointer shadow-xs ${
            leadFilter === 'CART' ? 'border-amber-500 ring-2 ring-amber-500/20' : 'border-slate-200 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Active Carts / Drop-offs</span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
              <ShoppingCart className="w-5 h-5" />
            </div>
          </div>
          <div className="font-heading font-extrabold text-3xl text-slate-900 mt-2">
            {activeCartCount}
          </div>
          <div className="flex items-center gap-1.5 mt-2.5 text-xs">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
              High Intent
            </span>
            <span className="text-slate-400 text-[11px]">Help customer checkout</span>
          </div>
        </div>

        {/* Card 3: Qualified & Handed Off */}
        <div
          onClick={() => { setActiveTab('leads'); }}
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-emerald-300 transition-all cursor-pointer shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Qualified & Handed Off</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              <UserCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="font-heading font-extrabold text-3xl text-slate-900 mt-2">
            {verifiedCount}
          </div>
          <div className="flex items-center gap-1.5 mt-2.5 text-xs">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              Routed to Civil Engineer
            </span>
          </div>
        </div>

        {/* Card 4: Live Chats */}
        <div
          onClick={() => { setActiveTab('chat'); }}
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-indigo-300 transition-all cursor-pointer shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Customer Live Chat</span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
              <MessageCircle className="w-5 h-5" />
            </div>
          </div>
          <div className="font-heading font-extrabold text-3xl text-slate-900 mt-2">
            {chatThreads.length}
          </div>
          <div className="flex items-center gap-1.5 mt-2.5 text-xs">
            {unreadChats > 0 ? (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 animate-pulse">
                {unreadChats} Unread Messages
              </span>
            ) : (
              <span className="text-slate-400 text-[11px]">All inquiries responded</span>
            )}
          </div>
        </div>
      </div>

      {/* Urgent Leads Ready for Qualification Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden space-y-4 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-heading font-extrabold text-base text-slate-900 flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-blue-600" />
              <span>Priority Customer Call Queue</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-700">
                {pendingLeads.length} leads
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click 'Call' to dial customer, verify problem details & address, then schedule a site visit.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Filter buttons */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-bold">
              <button
                onClick={() => setLeadFilter('ALL')}
                className={`px-3 py-1 rounded-lg transition-all ${
                  leadFilter === 'ALL' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All ({combinedLeads.length})
              </button>
              <button
                onClick={() => setLeadFilter('NEW')}
                className={`px-3 py-1 rounded-lg transition-all ${
                  leadFilter === 'NEW' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                New ({totalNewCount})
              </button>
              <button
                onClick={() => setLeadFilter('CART')}
                className={`px-3 py-1 rounded-lg transition-all ${
                  leadFilter === 'CART' ? 'bg-white text-amber-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Carts ({activeCartCount})
              </button>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by name, phone, city..."
                className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Lead Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
              <tr>
                <th className="py-3 px-3">Lead / ID</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-3">Contact</th>
                <th className="py-3 px-3">Service & City</th>
                <th className="py-3 px-3">Type / Priority</th>
                <th className="py-3 px-4 text-right">Quick Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pendingLeads.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-400">
                    <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                    <p className="font-bold text-slate-700">No leads waiting in queue!</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">All customer inquiries have been contacted or qualified.</p>
                  </td>
                </tr>
              ) : (
                pendingLeads.slice(0, 10).map((l, idx) => (
                  <tr key={l.id || idx} className="hover:bg-blue-50/30 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-blue-700">
                      {l.number}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{l.customerName}</div>
                      <div className="text-[10px] text-slate-400">
                        {l.city}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <a
                        href={`tel:${l.phone}`}
                        className="font-mono font-bold text-slate-800 hover:text-blue-600 flex items-center gap-1"
                      >
                        <Phone className="w-3 h-3 text-emerald-600" />
                        <span>{l.phone || '–'}</span>
                      </a>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-800">{l.service}</div>
                      <span className="text-[10px] text-slate-400">{l.city}</span>
                    </td>
                    <td className="py-3 px-3">
                      {l.isCart ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                          🛒 Cart (₹{l.cartTotal?.toLocaleString('en-IN') || '–'})
                        </span>
                      ) : l.urgency === 'URGENT' ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          🚨 Urgent Damage
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                          Regular Inspection
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <a
                          href={`tel:${l.phone}`}
                          title="Call customer immediately"
                          className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-all"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                        </a>

                        <button
                          onClick={() => {
                            if (onOpenChatWithCustomer) onOpenChatWithCustomer({ name: l.customerName, phoneNumber: l.phone }, l.phone);
                            else setActiveTab('chat');
                          }}
                          title="Chat with customer"
                          className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-all"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => setActiveTab('leads')}
                          className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-2xs transition-all flex items-center gap-1"
                        >
                          <span>Qualify</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {pendingLeads.length > 10 && (
          <div className="text-center pt-2 border-t border-slate-100">
            <button
              onClick={() => setActiveTab('leads')}
              className="text-xs font-bold text-blue-600 hover:text-blue-800 inline-flex items-center gap-1"
            >
              <span>View all {pendingLeads.length} leads in Pipeline</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ===================================================================
// 2. CIVIL ENGINEER FIELD CONSOLE DASHBOARD
// Focus: Site visits, technical analysis, BOQ split (Material & Labor), projects
// ===================================================================
export function CivilEngineerDashboard({
  requests = [],
  quotations = [],
  setActiveTab,
  setSelectedLeadForReq,
  currentUserStaff
}) {
  const [siteFilter, setSiteFilter] = useState('ALL');

  // Site/Civil Engineers only handle Construction & Services — never Adventure
  const constructionRequests = requests.filter((r) => !isAdventureItem(r));

  // Leads ready for site inspection or requirement building
  const siteLeads = constructionRequests.filter(r => {
    return ['VERIFIED', 'SITE_VISIT_SCHEDULED', 'SUBMITTED', 'ESTIMATING'].includes((r.status || '').toUpperCase());
  });

  const activeProjectsCount = constructionRequests.filter(r => ['ACCEPTED', 'IN_PROGRESS', 'ASSIGNED'].includes((r.status || '').toUpperCase())).length;
  const completedQuotesCount = quotations.length;
  const pendingVisitsCount = siteLeads.length;

  return (
    <div className="space-y-6">
      {/* Civil Engineer Header - Clean & Simple */}
      <div className="bg-white rounded-xl p-3.5 sm:p-4 border border-slate-200/90 shadow-2xs">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200/80">
                <HardHat className="w-3 h-3 text-emerald-600" />
                Civil Engineer Desk
              </span>
            </div>
            <h1 className="font-heading text-lg font-bold text-slate-900">
              Site Visits & Requirements
            </h1>
            <p className="text-slate-500 text-xs">
              Welcome, <strong className="text-slate-700">Eng. {currentUserStaff?.name || 'Engineer'}</strong>. Conduct site visits and enter material/labor requirements.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => setActiveTab('builder')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs transition-all"
            >
              <HardHat className="w-3.5 h-3.5" />
              <span>+ Add Material & Labor</span>
            </button>
            <button
              onClick={() => setActiveTab('leads')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold border border-slate-200 transition-all"
            >
              <ClipboardList className="w-3.5 h-3.5 text-slate-500" />
              <span>Site Visits List</span>
            </button>
            <button
              onClick={() => setActiveTab('projects')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold border border-slate-200 transition-all"
            >
              <Building2 className="w-3.5 h-3.5 text-slate-500" />
              <span>Projects ({activeProjectsCount})</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 Focused Civil Engineer KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Pending Site Visits */}
        <div
          onClick={() => setActiveTab('leads')}
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 transition-all cursor-pointer shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Site Visits Scheduled</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              <Calendar className="w-5 h-5" />
            </div>
          </div>
          <div className="font-heading font-extrabold text-3xl text-slate-900 mt-2">
            {pendingVisitsCount}
          </div>
          <div className="flex items-center gap-1.5 mt-2.5 text-xs">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
              Needs On-Site Audit
            </span>
          </div>
        </div>

        {/* Card 2: Requirements Analysis Created */}
        <div
          onClick={() => setActiveTab('builder')}
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-teal-400 transition-all cursor-pointer shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">BOQs & Scope Analyzed</span>
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center font-bold">
              <Calculator className="w-5 h-5" />
            </div>
          </div>
          <div className="font-heading font-extrabold text-3xl text-slate-900 mt-2">
            {completedQuotesCount}
          </div>
          <div className="flex items-center gap-1.5 mt-2.5 text-xs">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200">
              Material + Labor Splits
            </span>
          </div>
        </div>

        {/* Card 3: Active Projects Under Supervision */}
        <div
          onClick={() => setActiveTab('projects')}
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-blue-400 transition-all cursor-pointer shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Active Construction Sites</span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              <Building2 className="w-5 h-5" />
            </div>
          </div>
          <div className="font-heading font-extrabold text-3xl text-slate-900 mt-2">
            {activeProjectsCount}
          </div>
          <div className="flex items-center gap-1.5 mt-2.5 text-xs">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
              Supervising Execution
            </span>
          </div>
        </div>

        {/* Card 4: Vendor Quotes in Review */}
        <div
          onClick={() => setActiveTab('quotations')}
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-indigo-400 transition-all cursor-pointer shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Technical Reviews</span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
              <FileText className="w-5 h-5" />
            </div>
          </div>
          <div className="font-heading font-extrabold text-3xl text-slate-900 mt-2">
            {quotations.filter(q => q.status === 'PENDING').length}
          </div>
          <div className="flex items-center gap-1.5 mt-2.5 text-xs">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Pending Sign-off
            </span>
          </div>
        </div>
      </div>

      {/* Pending Site Visits & Scope Creations Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden space-y-4 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-heading font-extrabold text-base text-slate-900 flex items-center gap-2">
              <HardHat className="w-4 h-4 text-emerald-600" />
              <span>Inspection Queue: Pending Site Visits & Scope Building</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                {siteLeads.length} sites
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select any site to open the Requirement Builder and split the work into Material Procurement and Labor Trades.
            </p>
          </div>

          <button
            onClick={() => setActiveTab('builder')}
            className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-xs transition-all flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Open Blank BOQ Builder</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
              <tr>
                <th className="py-3 px-3">Site Ref / ID</th>
                <th className="py-3 px-4">Client / Site Location</th>
                <th className="py-3 px-3">Damage / Scope</th>
                <th className="py-3 px-3">Inspection Schedule</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {siteLeads.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-400">
                    <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                    <p className="font-bold text-slate-700">All scheduled site audits are up to date!</p>
                  </td>
                </tr>
              ) : (
                siteLeads.slice(0, 8).map(req => (
                  <tr key={req.id} className="hover:bg-emerald-50/30 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-emerald-800">
                      {req.requestNumber}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{req.user?.name || 'Customer'}</div>
                      <div className="text-[10px] text-slate-500 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span>{req.location || req.city || 'Bhilwara'}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-800">{req.servicecode}</div>
                      <p className="text-[10px] text-slate-400 truncate max-w-xs">{req.issueDescription || 'Damage assessment'}</p>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-700 flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        <span>{req.preferredDate || 'Scheduled Today'}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                        {req.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => {
                          if (setSelectedLeadForReq) setSelectedLeadForReq(req);
                          setActiveTab('builder');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shadow-2xs transition-all inline-flex items-center gap-1"
                      >
                        <Calculator className="w-3 h-3" />
                        <span>Build Scope</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ===================================================================
// 3. PURCHASE & PROCUREMENT MANAGER DASHBOARD
// Focus: Material requirements, RFQs, vendor quotations, price comparison, awarding contracts
// ===================================================================
export function PurchasePersonDashboard({
  requests = [],
  vendors = [],
  quotations = [],
  setActiveTab,
  setSelectedLeadForProc,
  currentUserStaff
}) {
  const [procurementCategory, setProcurementCategory] = useState('ALL');

  // Filter vendors by category
  const materialVendors = vendors.filter(v => v.vendorType === 'MATERIAL' || v.vendorType === 'BOTH');
  const laborVendors = vendors.filter(v => v.vendorType === 'LABOR' || v.vendorType === 'BOTH');

  // Leads ready for RFQ dispatch
  const activeProcurementProjects = requests.filter(r => {
    return ['REQUIREMENTS_CREATED', 'PROCUREMENT_IN_PROGRESS', 'QUOTATIONS_RECEIVED', 'ACCEPTED', 'SUBMITTED'].includes((r.status || '').toUpperCase());
  });

  return (
    <div className="space-y-6">
      {/* Purchase Person Header - Clean & Simple */}
      <div className="bg-white rounded-xl p-3.5 sm:p-4 border border-slate-200/90 shadow-2xs">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200/80">
                <Package className="w-3 h-3 text-amber-600" />
                Purchasing & RFQ Desk
              </span>
            </div>
            <h1 className="font-heading text-lg font-bold text-slate-900">
              Purchasing & Vendor Quotes
            </h1>
            <p className="text-slate-500 text-xs">
              Welcome, <strong className="text-slate-700">{currentUserStaff?.name || 'Staff'}</strong>. Send quote requests to suppliers and compare prices.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => setActiveTab('procurement')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-2xs transition-all"
            >
              <Package className="w-3.5 h-3.5" />
              <span>Request Vendor Quotes</span>
            </button>
            <button
              onClick={() => setActiveTab('vendors')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold border border-slate-200 transition-all"
            >
              <Users className="w-3.5 h-3.5 text-slate-500" />
              <span>Vendors ({vendors.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('quotations')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold border border-slate-200 transition-all"
            >
              <Award className="w-3.5 h-3.5 text-slate-500" />
              <span>Compare Quotes</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 Focused Procurement KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Active Projects in Procurement */}
        <div
          onClick={() => setActiveTab('procurement')}
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-amber-400 transition-all cursor-pointer shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Active Sourcing Projects</span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center font-bold">
              <Package className="w-5 h-5" />
            </div>
          </div>
          <div className="font-heading font-extrabold text-3xl text-slate-900 mt-2">
            {activeProcurementProjects.length}
          </div>
          <div className="flex items-center gap-1.5 mt-2.5 text-xs">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
              Requirements Ready
            </span>
          </div>
        </div>

        {/* Card 2: Material Suppliers */}
        <div
          onClick={() => setActiveTab('vendors')}
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-cyan-400 transition-all cursor-pointer shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Material Suppliers</span>
            <div className="w-9 h-9 rounded-xl bg-cyan-50 text-cyan-700 flex items-center justify-center font-bold">
              <Building2 className="w-5 h-5" />
            </div>
          </div>
          <div className="font-heading font-extrabold text-3xl text-slate-900 mt-2">
            {materialVendors.length}
          </div>
          <div className="flex items-center gap-1.5 mt-2.5 text-xs">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-cyan-50 text-cyan-800 border border-cyan-200">
              Wood, Steel, Cement, Tiles
            </span>
          </div>
        </div>

        {/* Card 3: Labor Contractors */}
        <div
          onClick={() => setActiveTab('vendors')}
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-orange-400 transition-all cursor-pointer shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Labor Contractors</span>
            <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-700 flex items-center justify-center font-bold">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="font-heading font-extrabold text-3xl text-slate-900 mt-2">
            {laborVendors.length}
          </div>
          <div className="flex items-center gap-1.5 mt-2.5 text-xs">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-orange-50 text-orange-800 border border-orange-200">
              Masons, Carpenters, Helpers
            </span>
          </div>
        </div>

        {/* Card 4: Quotations Received */}
        <div
          onClick={() => setActiveTab('quotations')}
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 transition-all cursor-pointer shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Quotations Received</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
              <Award className="w-5 h-5" />
            </div>
          </div>
          <div className="font-heading font-extrabold text-3xl text-slate-900 mt-2">
            {quotations.length}
          </div>
          <div className="flex items-center gap-1.5 mt-2.5 text-xs">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
              Ready for Comparison
            </span>
          </div>
        </div>
      </div>

      {/* Projects Awaiting RFQ & Vendor Sourcing */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden space-y-4 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-heading font-extrabold text-base text-slate-900 flex items-center gap-2">
              <Package className="w-4 h-4 text-amber-700" />
              <span>Procurement Matrix: Active Projects Ready for Bidding</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                {activeProcurementProjects.length} projects
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click 'Send RFQ' to dispatch items to specialized material suppliers and labor contractors.
            </p>
          </div>

          <button
            onClick={() => setActiveTab('procurement')}
            className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs transition-all flex items-center gap-1.5 self-start sm:self-auto"
          >
            <span>Procurement Console</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
              <tr>
                <th className="py-3 px-3">Project Ref</th>
                <th className="py-3 px-4">Project & Location</th>
                <th className="py-3 px-3">Required Categories</th>
                <th className="py-3 px-3">Assigned Vendor</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Procurement Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeProcurementProjects.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-400">
                    <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                    <p className="font-bold text-slate-700">No projects currently waiting for procurement.</p>
                  </td>
                </tr>
              ) : (
                activeProcurementProjects.slice(0, 8).map(req => (
                  <tr key={req.id} className="hover:bg-amber-50/30 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-amber-800">
                      {req.requestNumber}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{req.user?.name || 'Customer Project'}</div>
                      <div className="text-[10px] text-slate-500 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span>{req.city || req.location || 'Bhilwara'} • {req.servicecode}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-cyan-50 text-cyan-800 border border-cyan-200">
                          📦 Materials
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-orange-50 text-orange-800 border border-orange-200">
                          👷 Labor
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      {req.assignedVendorName ? (
                        <div className="font-bold text-emerald-700">
                          {req.assignedVendorName}
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Not Awarded</span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                        {req.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => {
                          if (setSelectedLeadForProc) setSelectedLeadForProc(req);
                          setActiveTab('procurement');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-2xs transition-all inline-flex items-center gap-1"
                      >
                        <Package className="w-3 h-3" />
                        <span>Source RFQ</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

