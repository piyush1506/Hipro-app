import VendorPinToggle from './VendorPinToggle';
import React, { useState, useEffect } from 'react';
import {
  ClipboardList, Zap, FileCheck2, Users, CreditCard, MapPin, Plus, PlusCircle,
  RefreshCw, MessageCircle, Search, X, Phone, Camera, Eye, ArrowRight,
  HardHat, UserPlus, Printer, Video, Layers, ExternalLink
} from 'lucide-react';
import {
  TelecallerDashboard,
  CivilEngineerDashboard,
  PurchasePersonDashboard
} from '../dashboards/RoleSpecificDashboards.jsx';

const formatInr = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;
const isVideoMedia = (url) => typeof url === 'string' && /\.(mp4|webm|mov|ogg)(\?|$)/i.test(url);

const getStatusBadgeClass = (status) => {
  switch ((status || '').toUpperCase()) {
    case 'ACCEPTED': case 'COMPLETED': case 'ASSIGNED': case 'PAID':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'ESTIMATING': case 'AUDIT_SCHEDULED': case 'SITE_AUDIT': case 'CONFIRMED':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'REJECTED': case 'CANCELLED':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'SUBMITTED': case 'QUOTED': case 'QUOTE_REQUESTED': case 'IN_PROGRESS':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
};

const isPaidReq = (r) => ['PAID', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED'].includes((r.status || '').toUpperCase()) || (r.paymentStatus || '').toUpperCase() === 'PAID';
const findLinkedQuote = (r, quotes) => r.quotations?.[0] || quotes.find((q) => q.requestId === r.id || q.requestNumber === r.requestNumber || q.requestId === r.requestNumber);
const isReqReady = (r, q) => (r.status || '').toUpperCase() === 'ACCEPTED' || (q && (q.status || '').toUpperCase() === 'ACCEPTED');
const isReqNeedsQuote = (r, q) => ['SUBMITTED', 'ESTIMATING'].includes((r.status || '').toUpperCase()) && (!q || !['QUOTED', 'ACCEPTED'].includes((q.status || '').toUpperCase()));
const isReqAudit = (r) => ['AUDIT_SCHEDULED', 'SITE_AUDIT'].includes((r.status || '').toUpperCase()) || !!r.requiresSiteAudit;
const isAdventureVendor = (v) => String(v?.category || '').trim().toLowerCase().includes('adventure');

const categorizeService = (serviceCode) => {
  const c = (serviceCode || 'General Repair').trim().toLowerCase();
  if (c.includes('water') || c.includes('leak')) return 'Waterproofing & Leakage';
  if (c.includes('civil') || c.includes('construct') || c.includes('slab') || c.includes('wall')) return 'Civil Construction & Masonry';
  if (c.includes('paint') || c.includes('finish')) return 'Painting & Finishing';
  if (c.includes('clean')) return 'Deep Cleaning & Sanitization';
  if (c.includes('tile') || c.includes('floor')) return 'Tile & Floor Repair';
  return 'General Building Repair';
};

function computeMetrics({ cityRequests, cityBookings, cityVendors, cityLeads, cityQuotes, allQuotes }) {
  const acceptedQuotes = cityQuotes.filter((q) => (q.status || '').toUpperCase() === 'ACCEPTED');
  const totalAcceptedRev = acceptedQuotes.reduce((s, q) => s + (q.grandtotal || q.amount || 0), 0);
  const totalQuotedRev = cityQuotes.reduce((s, q) => s + (q.grandtotal || q.amount || 0), 0);
  const conversionRatePct = cityQuotes.length > 0 ? Math.round((acceptedQuotes.length / cityQuotes.length) * 100) : 0;
  const avgQuoteTicket = acceptedQuotes.length > 0
    ? Math.round(totalAcceptedRev / acceptedQuotes.length)
    : (cityQuotes.length > 0 ? Math.round(totalQuotedRev / cityQuotes.length) : 0);

  const readyRequests = cityRequests.filter((r) => isReqReady(r, findLinkedQuote(r, allQuotes)));
  const needsQuoteRequests = cityRequests.filter((r) => isReqNeedsQuote(r, findLinkedQuote(r, allQuotes)));
  const auditRequests = cityRequests.filter(isReqAudit);
  const paidBookingRequests = cityRequests.filter(isPaidReq);
  const customerLeadRequests = cityRequests.filter((r) => !isPaidReq(r));

  const directBookingsRev = cityBookings.reduce((s, b) => s + (b.totalAmount || b.onlinePaidAmount || 199), 0);
  const confirmedBookings = cityBookings.filter((b) => ['CONFIRMED', 'PAID'].includes((b.status || '').toUpperCase()));
  const assignedBookings = cityBookings.filter((b) => (b.status || '').toUpperCase() === 'ASSIGNED' || b.technicianName);
  const completedBookings = cityBookings.filter((b) => (b.status || '').toUpperCase() === 'COMPLETED');

  const paidInstant = cityBookings.filter((b) => (b.paymentStatus || '').toUpperCase() === 'PAID' || ['CONFIRMED', 'PAID', 'COMPLETED'].includes((b.status || '').toUpperCase()));
  const instantBookingsReceived = paidInstant.reduce((s, b) => s + (Number(b.onlinePaidAmount) || Number(b.totalAmount) || 199), 0);
  const quotesAdvance = acceptedQuotes.reduce((s, q) => s + (Number(q.advanceAmount) || Number(q.grandtotal || q.amount || 0) * 0.5), 0);
  const paidInspections = cityRequests.filter((r) => isPaidReq(r) || (r.status || '').toUpperCase() === 'WORK_IN_PROGRESS');
  const inspectionReceived = quotesAdvance + paidInspections.length * 199;

  const activeVendors = cityVendors.filter((v) => v.status === 'active');
  const ratedVendors = cityVendors.filter((v) => Number(v.rating) > 0); const avgVendorRating = ratedVendors.length > 0 ? (ratedVendors.reduce((acc, v) => acc + Number(v.rating), 0) / ratedVendors.length).toFixed(1) : '—';
  const activeCartLeads = cityLeads.filter((l) => l.hasActiveCart);
  const totalCartValue = activeCartLeads.reduce((s, l) => s + (l.cartTotal || 0), 0);
  const categoryDemand = cityRequests.reduce((acc, r) => {
    const name = categorizeService(r.servicecode);
    acc[name] = (acc[name] || 0) + 1;
    return acc;
  }, {});

  return {
    acceptedQuotes, totalAcceptedRev, totalQuotedRev, conversionRatePct, avgQuoteTicket,
    readyRequests, needsQuoteRequests, auditRequests, paidBookingRequests, customerLeadRequests,
    directBookingsRev, confirmedBookings, assignedBookings, completedBookings,
    instantBookingsReceived, inspectionReceived, totalReceivedPayment: instantBookingsReceived + inspectionReceived,
    activeVendors, avgVendorRating, activeCartLeads, totalCartValue, categoryDemand
  };
}

function SimpleTable({ columns, isEmpty, emptyText, children }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[960px] text-left text-sm border-collapse">
        <thead>
          <tr className="bg-slate-100 text-slate-600 uppercase font-semibold border-b border-slate-200">
            {columns.map((c, i) => <th key={i} className={`py-3 px-3 text-xs tracking-wide whitespace-nowrap ${c.right ? 'text-right' : ''}`}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {isEmpty ? <tr><td colSpan={columns.length} className="py-8 text-center text-slate-500">{emptyText}</td></tr> : children}
        </tbody>
      </table>
    </div>
  );
}

function ModalShell({ title, subtitle, onClose, maxWidth = 'max-w-lg', headerExtra = null, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
      <div className={`bg-white rounded-xl ${maxWidth} w-full overflow-hidden shadow-xl border border-slate-200 flex flex-col max-h-[90vh]`}>
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div><h3 className="text-lg font-bold text-slate-900">{title}</h3>{subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}</div>
          <div className="flex items-center gap-2">{headerExtra}<button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button></div>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

function CustomerLeadsPanel({ leads, cityFilter, activeCartCount, totalCartValue, onNavigateLeads, onWhatsApp, onCall, onOpenChat }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Live Customer Demand & Active Carts ({leads.length})</h3>
          <p className="text-xs text-slate-500">{activeCartCount > 0 ? `${activeCartCount} active cart(s) totaling ${formatInr(totalCartValue)}` : 'Customers browsing services and checkout carts in real time.'}</p>
        </div>
        <button type="button" onClick={onNavigateLeads} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 self-start sm:self-auto">
          View All Leads <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
      <SimpleTable
        columns={[{ label: 'Customer' }, { label: 'City & Phone' }, { label: 'Explored Services' }, { label: 'Status / Cart' }, { label: 'Reach Out', right: true }]}
        isEmpty={leads.length === 0}
        emptyText={`No active customer exploration events in ${cityFilter === 'ALL' ? 'any city' : cityFilter} right now.`}
      >
        {leads.slice(0, 6).map((lead) => (
          <tr key={lead.id} className="hover:bg-slate-50">
            <td className="py-2.5 px-3 font-semibold text-slate-900">{lead.customerName || 'Browsing Customer'}</td>
            <td className="py-2.5 px-3 text-slate-600">{lead.city || 'Udaipur'}{lead.customerPhone ? ` • ${lead.customerPhone}` : ''}</td>
            <td className="py-2.5 px-3 text-slate-700">{(lead.exploredServices || []).slice(0, 3).map((s) => s.name).join(', ') || 'General Browse'}</td>
            <td className="py-2.5 px-3">
              <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${lead.hasActiveCart ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                {lead.hasActiveCart ? `Cart ${formatInr(lead.cartTotal)}` : 'Browsing'}
              </span>
            </td>
            <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
              {lead.customerPhone && <button type="button" onClick={() => onWhatsApp(lead)} className="px-2 py-1 rounded-md text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white">WhatsApp</button>}
              {lead.customerPhone && <button type="button" onClick={() => onCall(lead.customerPhone)} className="p-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 align-middle" title="Call Customer"><Phone className="w-3.5 h-3.5" /></button>}
              <button type="button" onClick={() => onOpenChat({ id: lead.userId || null, name: lead.customerName || 'Customer', phoneNumber: lead.customerPhone || '' }, lead.customerPhone)} className="px-2 py-1 rounded-md text-xs font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200">Chat</button>
            </td>
          </tr>
        ))}
      </SimpleTable>
    </div>
  );
}

const getInspectionPipeline = (req) => {
  const lead = req?.linkedLead || null;
  const analysis = lead?.requirementAnalysis || null;
  const mats = analysis?.materialRequirements || [];
  const labs = analysis?.laborRequirements || [];
  const allReqs = [...mats, ...labs];
  const rfqCount = allReqs.reduce((s, item) => s + (item.rfqs?.length || 0), 0);
  const quotedCount = allReqs.reduce(
    (s, item) => s + (item.rfqs || []).filter((q) => ['QUOTED', 'ACCEPTED'].includes((q.status || '').toUpperCase())).length,
    0
  );
  const assignedReqCount = allReqs.filter((item) => item.status === 'VENDOR_ASSIGNED' || item.assignedVendorId).length;
  const engineerName = req?.technicianName || lead?.assignedTo?.name || analysis?.engineer?.name || '';
  const hasRequirement = Boolean(analysis && (allReqs.length > 0 || lead?.status === 'REQUIREMENTS_CREATED'));
  const vendorName = req?.assignedVendorName || allReqs.find((x) => x.assignedVendor)?.assignedVendor?.businessName || allReqs.find((x) => x.assignedVendor)?.assignedVendor?.name || '';

  let stageLabel = '1. Assign Site Engineer';
  let stageCls = 'bg-amber-50 text-amber-800 border-amber-200';
  if (vendorName || lead?.status === 'VENDORS_ASSIGNED' || req?.status === 'ASSIGNED') {
    stageLabel = `4. Vendor Assigned${vendorName ? `: ${vendorName}` : ''}`;
    stageCls = 'bg-emerald-50 text-emerald-800 border-emerald-200';
  } else if (rfqCount > 0 || ['PROCUREMENT_IN_PROGRESS', 'QUOTATIONS_RECEIVED'].includes((lead?.status || '').toUpperCase())) {
    stageLabel = quotedCount > 0 ? `3. Purchaser (${quotedCount} Vendor Quotes)` : `3. Purchaser Sent ${rfqCount} RFQ(s)`;
    stageCls = 'bg-cyan-50 text-cyan-800 border-cyan-200';
  } else if (hasRequirement) {
    stageLabel = `2. Requirement at Purchaser (${mats.length}M / ${labs.length}L)`;
    stageCls = 'bg-indigo-50 text-indigo-800 border-indigo-200';
  } else if (engineerName) {
    stageLabel = '1. Engineer Assigned (Visit / Req Pending)';
    stageCls = 'bg-blue-50 text-blue-800 border-blue-200';
  }

  return {
    lead,
    engineerName,
    hasRequirement,
    matCount: mats.length,
    labCount: labs.length,
    rfqCount,
    quotedCount,
    assignedReqCount,
    vendorName,
    stageLabel,
    stageCls,
  };
};

function RequestsTable({
  requests, quotations, engineers = [],
  onOpenRequestDetail, onOpenPhotoModal, onAssignEngineer, onCreateQuote, onOpenPurchaser, onOpenQuoteModal, onOpenChat, onCall
}) {
  return (
    <SimpleTable
      columns={[
        { label: 'Customer & Req #' },
        { label: 'Location' },
        { label: 'Service Scope' },
        { label: '1. Assigned Site Engineer' },
        { label: 'Pipeline Stage' },
        { label: 'Actions', right: true }
      ]}
      isEmpty={requests.length === 0}
      emptyText="No matching inspection requests. Adjust your city filter or search query."
    >
      {requests.map((req) => {
        const media = Array.isArray(req.mediaUrl) ? req.mediaUrl : (req.mediaUrl ? [req.mediaUrl] : []);
        const q = findLinkedQuote(req, quotations);
        const pipe = getInspectionPipeline(req);

        return (
          <tr
            key={req.id}
            onClick={() => onOpenRequestDetail && onOpenRequestDetail(req)}
            className="hover:bg-slate-50 cursor-pointer transition-colors"
          >
            <td className="py-3 px-3 align-top">
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={(e) => { e.stopPropagation(); onOpenRequestDetail && onOpenRequestDetail(req); }} className="font-mono font-bold text-blue-600 hover:underline">{req.requestNumber}</button>
                {['URGENT', 'HIGH', 'CRITICAL'].includes((req.urgency || '').toUpperCase()) && <span className="px-1.5 py-0.5 rounded text-xs font-semibold bg-red-50 text-red-700 border border-red-200">{req.urgency}</span>}
              </div>
              <div className="font-semibold text-slate-900 mt-0.5">{req.user?.name || 'Customer'}</div>
              <div className="text-slate-500 font-mono">{req.user?.phoneNumber || 'No Phone'}</div>
            </td>
            <td className="py-3 px-3 align-top">
              <div className="font-semibold text-slate-800">{req.city || req.location?.split(',')[0] || 'Bhilwara'}</div>
              <div className="text-slate-500 max-w-xs truncate">{req.addressline || req.location || 'Local Area'}</div>
              <div className="text-slate-400">{req.propertyType || 'Residential'}</div>
            </td>
            <td className="py-3 px-3 align-top max-w-xs">
              <div className="font-semibold text-slate-800">{req.servicecode}</div>
              {req.subServiceCode && <div className="text-blue-700">{req.subServiceCode}</div>}
              <div className="text-slate-500 truncate">{req.issueDescription || 'Repair inspection requested.'}</div>
              {media.length > 0 && (
                <button type="button" onClick={(e) => { e.stopPropagation(); onOpenPhotoModal({ photos: media, index: 0, title: `Damage Photos - ${req.requestNumber}` }); }} className="mt-1 inline-flex items-center gap-1 text-blue-600 hover:underline font-semibold">
                  <Camera className="w-3.5 h-3.5" /> Inspect {media.length} Photos
                </button>
              )}
            </td>
            <td className="py-3 px-3 align-top min-w-[190px]" onClick={(e) => e.stopPropagation()}>
              {pipe.engineerName ? (
                <div className="space-y-1">
                  <div className="font-semibold text-blue-800 flex items-center gap-1"><HardHat className="w-3.5 h-3.5 text-blue-600 shrink-0" /> {pipe.engineerName}</div>
                  <select
                    value=""
                    onChange={(e) => e.target.value && onAssignEngineer(req.id, e.target.value)}
                    className="w-44 max-w-[180px] truncate text-xs px-2 py-1 bg-white border border-slate-200 rounded text-slate-600"
                  >
                    <option value="">Reassign Engineer...</option>
                    {engineers.map((eng) => <option key={eng.id} value={eng.id}>{eng.name} ({eng.role || 'Site Engineer'})</option>)}
                  </select>
                </div>
              ) : (
                <select
                  value=""
                  onChange={(e) => e.target.value && onAssignEngineer(req.id, e.target.value)}
                  className="w-48 max-w-[200px] truncate text-xs px-2.5 py-1.5 bg-amber-50 border border-amber-300 rounded-lg text-amber-900 font-semibold"
                >
                  <option value="">-- Assign Site Engineer --</option>
                  {engineers.map((eng) => <option key={eng.id} value={eng.id}>{eng.name} ({eng.role || 'Site Engineer'})</option>)}
                </select>
              )}
            </td>
            <td className="py-3 px-3 align-top space-y-1.5 min-w-[230px]" onClick={(e) => e.stopPropagation()}>
              <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-semibold border leading-snug whitespace-nowrap ${pipe.stageCls}`}>
                {pipe.stageLabel}
              </span>
              {pipe.hasRequirement ? (
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenPurchaser(pipe.lead, req)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-700 hover:underline"
                  >
                    Open in Purchaser Desk ({pipe.matCount}M / {pipe.labCount}L) →
                  </button>
                </div>
              ) : (
                <div className="text-[11px] text-slate-500">
                  {pipe.engineerName ? 'Awaiting Site Engineer Requirement' : 'Assign Site Engineer first'}
                </div>
              )}
              {q && <div className="font-mono font-bold text-slate-800">{q.quoteNumber ? `${q.quoteNumber} • ` : ''}{formatInr(q.grandtotal || q.amount)}</div>}
            </td>
            <td className="py-3 px-3 align-top text-right space-y-1.5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
              {pipe.hasRequirement ? (
                <button type="button" onClick={() => onOpenPurchaser(pipe.lead, req)} className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white font-semibold whitespace-nowrap">Purchaser RFQs</button>
              ) : q ? (
                <button type="button" onClick={() => onOpenQuoteModal(q)} className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-semibold whitespace-nowrap">View Quote</button>
              ) : (
                <button type="button" onClick={() => onCreateQuote(req)} className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold whitespace-nowrap">Add Requirement</button>
              )}
              <div className="flex justify-end gap-1">
                <button type="button" onClick={() => onOpenRequestDetail && onOpenRequestDetail(req)} className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700" title="View Details"><Eye className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={() => onOpenChat(req.user || { name: req.customerName }, req.user?.phoneNumber || req.customerPhone, req)} className="p-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700" title="Open Chat"><MessageCircle className="w-3.5 h-3.5" /></button>
                {req.user?.phoneNumber && <button type="button" onClick={() => onCall(req.user.phoneNumber)} className="p-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700" title="Call Customer"><Phone className="w-3.5 h-3.5" /></button>}
              </div>
            </td>
          </tr>
        );
      })}
    </SimpleTable>
  );
}

function BookingsTable({ bookings, activeVendors, onOpenAssignModal, onQuickAssign, onOpenChat, onOpenDrawer }) {
  return (
    <SimpleTable
      columns={[{ label: 'Booking #' }, { label: 'City' }, { label: 'Customer & Contact' }, { label: 'Service & Slot' }, { label: 'Assigned Specialist' }, { label: 'Paid Online' }, { label: 'Actions', right: true }]}
      isEmpty={bookings.length === 0}
      emptyText="No direct maintenance bookings match the current filter."
    >
      {bookings.map((b) => (
        <tr key={b.id} onClick={() => onOpenDrawer(b)} className="hover:bg-slate-50 cursor-pointer transition-colors">
          <td className="py-3 px-3 font-mono font-bold text-slate-900">{b.bookingNumber}</td>
          <td className="py-3 px-3 text-slate-700 font-medium">{b.city || 'Bhilwara'}</td>
          <td className="py-3 px-3"><div className="font-semibold text-slate-900">{b.customerName}</div><a href={`tel:${b.customerPhone}`} onClick={(e) => e.stopPropagation()} className="text-blue-600 font-mono hover:underline">{b.customerPhone}</a></td>
          <td className="py-3 px-3"><div className="font-semibold text-slate-800">{b.serviceName}</div><div className="text-slate-500">{b.subServiceName} • {b.scheduledDate} ({b.scheduledSlot})</div></td>
          <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
            {b.technicianName ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200 font-semibold whitespace-nowrap"><HardHat className="w-3.5 h-3.5" /> {b.technicianName}</span>
            ) : (
              <select value="" onChange={(e) => e.target.value === '__modal__' ? onOpenAssignModal(b) : (e.target.value && onQuickAssign(b.id, e.target.value))} className="text-sm px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-700">
                <option value="">-- Assign Vendor --</option>
                {activeVendors.map((v) => <option key={v.id} value={v.id}>{v.name} ({v.businessName || v.city})</option>)}
                <option value="__modal__">Open Assignment Modal...</option>
              </select>
            )}
          </td>
          <td className="py-3 px-3 font-mono"><div className="font-bold text-slate-900">{formatInr(b.totalAmount || b.onlinePaidAmount || 199)}</div><span className="text-emerald-700 font-semibold">{b.paymentStatus || 'PAID'}</span></td>
          <td className="py-3 px-3 text-right space-x-1.5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => onOpenChat({ name: b.customerName, phoneNumber: b.customerPhone }, b.customerPhone)} className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 align-middle" title="Chat with customer"><MessageCircle className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => onOpenDrawer(b)} className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold">Details</button>
          </td>
        </tr>
      ))}
    </SimpleTable>
  );
}

function QuotationsPanel({ quotes, metrics, totalQuotesCount, requestCount, onOpenQuote }) {
  const cards = [
    { label: 'Total Value Quoted', val: formatInr(metrics.totalQuotedRev), sub: `${totalQuotesCount} Total Quotes`, cls: 'bg-slate-50 border-slate-200 text-slate-900' },
    { label: 'Accepted Deals', val: formatInr(metrics.totalAcceptedRev), sub: `${metrics.acceptedQuotes.length} Won Orders`, cls: 'bg-emerald-50 border-emerald-200 text-emerald-900' },
    { label: 'Win Rate', val: `${metrics.conversionRatePct}%`, sub: 'Customer Conversion', cls: 'bg-blue-50 border-blue-200 text-blue-900' },
    { label: 'Average Ticket', val: formatInr(metrics.avgQuoteTicket), sub: 'Per Quotation', cls: 'bg-slate-50 border-slate-200 text-slate-900' }
  ];

  return (
    <div className="p-4 space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map((m) => (
          <div key={m.label} className={`p-3.5 rounded-lg border ${m.cls}`}>
            <span className="text-xs font-semibold opacity-75 uppercase">{m.label}</span>
            <div className="text-xl font-bold mt-1">{m.val}</div>
            <span className="text-xs opacity-75">{m.sub}</span>
          </div>
        ))}
      </div>
      <div className="p-4 rounded-lg border border-slate-200 space-y-3">
        <div className="text-xs font-bold text-slate-800 uppercase flex items-center gap-1.5"><Layers className="w-4 h-4 text-blue-600" /> Demand by Service Category ({requestCount} requests)</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {Object.entries(metrics.categoryDemand).map(([cat, count]) => {
            const pct = Math.round((count / Math.max(requestCount, 1)) * 100);
            return (
              <div key={cat} className="space-y-1">
                <div className="flex justify-between text-xs text-slate-700 font-medium"><span>{cat}</span><span className="font-mono font-semibold">{count} ({pct}%)</span></div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-blue-600 rounded-full" style={{ width: `${pct}%` }} /></div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="border border-slate-200 rounded-lg overflow-hidden">
        <SimpleTable columns={[{ label: 'Quote #' }, { label: 'Customer' }, { label: 'Contact' }, { label: 'Status' }, { label: 'Grand Total', right: true }, { label: 'Action', right: true }]} isEmpty={quotes.length === 0} emptyText="No quotations match the current filter.">
          {quotes.slice(0, 10).map((q) => (
            <tr key={q.id} onClick={() => onOpenQuote(q)} className="hover:bg-slate-50 cursor-pointer transition-colors">
              <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{q.quoteNumber}</td>
              <td className="py-2.5 px-3 font-semibold text-slate-800">{q.customerName || 'Customer'}</td>
              <td className="py-2.5 px-3 font-mono text-slate-600">{q.customerPhone || '—'}</td>
              <td className="py-2.5 px-3"><span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${getStatusBadgeClass(q.status || 'QUOTED')}`}>{q.status || 'QUOTED'}</span></td>
              <td className="py-2.5 px-3 font-mono font-bold text-slate-900 text-right">{formatInr(q.grandtotal || q.amount)}</td>
              <td className="py-2.5 px-3 text-right"><button type="button" onClick={(e) => { e.stopPropagation(); onOpenQuote(q); }} className="text-blue-600 hover:underline font-semibold">Preview</button></td>
            </tr>
          ))}
        </SimpleTable>
      </div>
    </div>
  );
}

function VendorsTable({ vendors, cityFilter, onManageVendors, onOpenVendorDetail }) {
  return (
    <div className="space-y-3">
      <div className="px-4 pt-4 flex items-center justify-between">
        <h4 className="text-sm font-bold text-slate-900">Vendors ({cityFilter === 'ALL' ? 'All Cities' : cityFilter})</h4>
        <button type="button" onClick={onManageVendors} className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-semibold">Manage Vendors</button>
      </div>
      <SimpleTable columns={[{ label: 'Vendor & Business' }, { label: 'City' }, { label: 'Category & Specialization' }, { label: 'Rating & Min Charge' }, { label: 'Status' }, { label: 'Actions', right: true }]} isEmpty={vendors.length === 0} emptyText="No connected vendors found for the selected filter.">
        {vendors.map((v) => (
          <tr key={v.id} className="hover:bg-slate-50">
            <td className="py-3 px-3"><div className="font-semibold text-slate-900">{v.name}</div><div className="text-slate-500">{v.businessName}</div></td>
            <td className="py-3 px-3 text-slate-700">{v.city}</td>
            <td className="py-3 px-3 text-slate-700">{v.category} • {v.specialization}</td>
            <td className="py-3 px-3 font-mono text-slate-700">{Number(v.rating) > 0 ? `★ ${v.rating} • ` : ''}Min {formatInr(v.minCharge || 500)}</td>
            <td className="py-3 px-3"><span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${getStatusBadgeClass(v.status === 'active' ? 'ACCEPTED' : 'INACTIVE')}`}>{v.status}</span></td>
            <td className="py-3 px-3 text-right space-x-2">
              <a href={`tel:${v.phone}`} className="text-blue-600 font-semibold hover:underline">Call</a>
              {onOpenVendorDetail && <button type="button" onClick={() => onOpenVendorDetail(v)} className="text-slate-700 font-semibold hover:underline">View</button>}
            </td>
          </tr>
        ))}
      </SimpleTable>
    </div>
  );
}

export default function OverviewSection(props) {
  const API_BASE = props.API_BASE || '';
  const {
    requests = [], quotations = [], vendors = [], directBookings = [], customerLeads = [],
    chatThreads = [], operationalCities = [], partners = [], siteEngineers = [], currentUserRole, currentUserStaff, activityMetrics = {},
    onOpenRequestDetail, onOpenVendorDetail, onOpenChatWithCustomer, onNavigateTo, showToastMsg,
    onRefresh, fetchAllData, onStartQuote, onSetSelectedLeadForReq, onSetSelectedLeadForProc
  } = props;

  const engineerOptions = siteEngineers.length > 0
    ? siteEngineers
    : partners.filter((p) => !String(p?.category || '').toLowerCase().includes('adventure')).map((p) => ({
        id: p.id, name: p.name, phone: p.phone || '', role: p.badge || p.cityName || p.role || 'Site Engineer', source: 'partner'
      }));

  const [data, setData] = useState({ requests, quotations, vendors, bookings: directBookings, leads: customerLeads, cities: operationalCities });
  useEffect(() => {
    setData({ requests, quotations, vendors, bookings: directBookings, leads: customerLeads, cities: operationalCities });
  }, [requests, quotations, vendors, directBookings, customerLeads, operationalCities]);

  const [cityFilter, setCityFilter] = useState('ALL');
  const [activeSection, setActiveSection] = useState('bookings');
  const [requestFilter, setRequestFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);

  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [isSavingCity, setIsSavingCity] = useState(false);
  const [cityForm, setCityForm] = useState({ name: '', state: 'Rajasthan', tagline: '', badge: 'ACTIVE HUB' });
  const [photoModal, setPhotoModal] = useState(null);
  const [quoteModal, setQuoteModal] = useState(null);
  const [bookingDrawer, setBookingDrawer] = useState(null);
  const [assignTechBooking, setAssignTechBooking] = useState(null);
  const [techForm, setTechForm] = useState({ vendorId: '', name: '', phone: '', role: 'Authorized Service Provider', rating: null });

  const notify = (msg, type = 'info') => { if (showToastMsg) showToastMsg(msg, type); };
  const navigate = (tabKey, context = {}) => { if (onNavigateTo) onNavigateTo(tabKey, context); };

  const handleRefreshData = async (showFeedback = true) => {
    const parentRefresh = onRefresh || fetchAllData;
    setIsSyncing(true);
    try {
      if (parentRefresh) { await parentRefresh(showFeedback); return; }
      const endpoints = ['/api/v1/requests', '/api/v1/quotations', '/api/v1/vendors', '/api/v1/direct-bookings', '/api/v1/activity/admin/leads', '/api/v1/cities?all=true'];
      const [reqD, quoteD, venD, bookD, leadD, cityD] = await Promise.all(endpoints.map((ep) => fetch(`${API_BASE}${ep}`).then((r) => r.json())));
      setData((prev) => ({
        requests: reqD.success && Array.isArray(reqD.data) ? reqD.data : prev.requests,
        quotations: quoteD.success && Array.isArray(quoteD.data) ? quoteD.data : prev.quotations,
        vendors: venD.success && Array.isArray(venD.vendors || venD.data) ? (venD.vendors || venD.data) : prev.vendors,
        bookings: bookD.success && Array.isArray(bookD.bookings || bookD.data) ? (bookD.bookings || bookD.data) : prev.bookings,
        leads: leadD.success && Array.isArray(leadD.leads) ? leadD.leads : prev.leads,
        cities: cityD.success && Array.isArray(cityD.cities) ? cityD.cities : prev.cities
      }));
      if (showFeedback) notify('Database synced successfully', 'success');
    } catch {
      if (showFeedback) notify('Failed to sync with API', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  if (currentUserRole === 'TELECALLER') {
    return <TelecallerDashboard requests={data.requests} customerLeads={data.leads} chatThreads={chatThreads} activityMetrics={activityMetrics} setActiveTab={navigate} onOpenChatWithCustomer={onOpenChatWithCustomer} currentUserStaff={currentUserStaff} fetchAllData={handleRefreshData} />;
  }
  if (currentUserRole === 'CIVIL_ENGINEER') {
    return <CivilEngineerDashboard requests={data.requests} quotations={data.quotations} setActiveTab={navigate} setSelectedLeadForReq={onSetSelectedLeadForReq} currentUserStaff={currentUserStaff} />;
  }
  if (currentUserRole === 'PURCHASE_PERSON') {
    return <PurchasePersonDashboard requests={data.requests} vendors={data.vendors} quotations={data.quotations} setActiveTab={navigate} setSelectedLeadForProc={onSetSelectedLeadForProc} currentUserStaff={currentUserStaff} />;
  }

  const activeCities = data.cities.filter((c) => c.isActive !== false).map((c) => c.name);
  const availableCities = ['ALL', ...activeCities];
  const isCityMatch = (val) => cityFilter === 'ALL' || (typeof val === 'string' ? val : (val?.name || '')).toLowerCase().includes(cityFilter.toLowerCase());

  const cityRequests = data.requests.filter((r) => isCityMatch(r.city || r.location));
  const cityBookings = data.bookings.filter((b) => isCityMatch(b.city));
  const cityVendors = data.vendors.filter((v) => isCityMatch(v.city));
  const cityLeads = data.leads.filter((l) => isCityMatch(l.city));
  const cityQuotes = data.quotations.filter((q) => {
    const linked = data.requests.find((r) => r.id === q.requestId || r.requestNumber === q.requestNumber || r.id === q.request?.id);
    return isCityMatch(linked?.city || linked?.location || q.city);
  });

  const metrics = computeMetrics({ cityRequests, cityBookings, cityVendors, cityLeads, cityQuotes, allQuotes: data.quotations });
  const allActiveVendors = data.vendors.filter((v) => v.status === 'active' && !isAdventureVendor(v));

  const searchLower = searchQuery.toLowerCase().trim();
  const matchesSearch = (vals) => !searchLower || vals.some((v) => (v || '').toLowerCase().includes(searchLower));
  const displayRequests = cityRequests.filter((req) => {
    const q = findLinkedQuote(req, data.quotations);
    if (requestFilter === 'PAID_BOOKINGS' && !isPaidReq(req)) return false;
    if (requestFilter === 'READY' && !isReqReady(req, q)) return false;
    if (requestFilter === 'NEEDS_QUOTE' && !isReqNeedsQuote(req, q)) return false;
    if (requestFilter === 'AUDIT' && !isReqAudit(req)) return false;
    return matchesSearch([req.user?.name, req.user?.phoneNumber, req.requestNumber, req.servicecode]);
  });
  const displayBookings = cityBookings.filter((b) => matchesSearch([b.customerName, b.customerPhone, b.bookingNumber, b.serviceName, b.technicianName]));
  const displayQuotes = cityQuotes.filter((q) => matchesSearch([q.quoteNumber, q.customerName, q.customerPhone]));
  const displayVendors = cityVendors.filter((v) => matchesSearch([v.name, v.businessName, v.specialization, v.city, v.phone]));

  const handleSaveCity = async (e) => {
    e.preventDefault();
    if (!cityForm.name.trim()) return notify('City name is required', 'error');
    setIsSavingCity(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/cities`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cityForm) });
      const resJson = await res.json();
      if (resJson.success) {
        notify(`City Hub "${cityForm.name}" added successfully!`, 'success');
        setCityModalOpen(false);
        setCityForm({ name: '', state: 'Rajasthan', tagline: '', badge: 'ACTIVE HUB' });
        const cityData = await fetch(`${API_BASE}/api/v1/cities?all=true`).then((r) => r.json());
        if (cityData.success && Array.isArray(cityData.cities)) setData((prev) => ({ ...prev, cities: cityData.cities }));
        if (onRefresh || fetchAllData) await (onRefresh || fetchAllData)(false);
      } else notify(resJson.message || 'Failed to add city', 'error');
    } catch {
      notify('Error saving city hub', 'error');
    } finally {
      setIsSavingCity(false);
    }
  };

  const handleAssignSiteEngineer = async (requestId, engineerId) => {
    const eng = engineerOptions.find((e) => e.id === engineerId);
    if (!requestId || !eng) return;
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
      const headers = token ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } : { 'Content-Type': 'application/json' };
      const res = await fetch(`${API_BASE}/api/v1/requests/${requestId}/assign`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          engineerId: eng.source === 'staff' ? eng.id : undefined,
          technicianName: eng.name,
          technicianPhone: eng.phone || '',
          technicianRole: eng.role || 'Site Engineer',
        }),
      });
      const resJson = await res.json();
      if (resJson.success) {
        notify(`Site Engineer ${eng.name} assigned!`, 'success');
        setData((prev) => ({
          ...prev,
          requests: prev.requests.map((r) => (r.id === requestId ? (resJson.data ? { ...r, ...resJson.data } : { ...r, technicianName: eng.name, status: r.status === 'SUBMITTED' ? 'AUDIT_SCHEDULED' : r.status }) : r))
        }));
        if (onRefresh || fetchAllData) await (onRefresh || fetchAllData)(false);
      } else {
        notify(resJson.message || 'Failed to assign Site Engineer', 'error');
      }
    } catch {
      notify('Error assigning Site Engineer', 'error');
    }
  };

  const handleOpenInPurchaser = (lead, req) => {
    if (lead && onSetSelectedLeadForProc) onSetSelectedLeadForProc(lead);
    navigate('procurement', { lead, request: req });
  };

  const assignBookingVendorRequest = async (bookingId, payload) => {
    const res = await fetch(`${API_BASE}/api/v1/direct-bookings/${bookingId}/technician`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, assignedBy: 'Admin Desk' })
    });
    const resJson = await res.json();
    if (resJson.success && resJson.booking) {
      setData((prev) => ({ ...prev, bookings: prev.bookings.map((b) => (b.id === bookingId ? resJson.booking : b)) }));
      setBookingDrawer(null);
    }
    if (resJson.success && (onRefresh || fetchAllData)) await (onRefresh || fetchAllData)(false);
    return resJson;
  };

  const handleQuickAssignBookingVendor = async (bookingId, vendorId) => {
    const vendor = data.vendors.find((v) => v.id === vendorId);
    if (!bookingId || !vendor || !window.confirm(`Assign "${vendor.businessName || vendor.name}" (${vendor.phone}) to this instant booking?`)) return;
    try {
      const resJson = await assignBookingVendorRequest(bookingId, {
        technicianId: vendor.id, technicianName: vendor.name, technicianPhone: vendor.phone,
        technicianRole: `${vendor.businessName || vendor.name} • ${vendor.specialization || 'Authorized Specialist'}`, technicianRating: Number(vendor.rating) > 0 ? Number(vendor.rating) : null
      });
      notify(resJson.success ? `Vendor ${vendor.name} assigned!` : (resJson.message || 'Failed to assign vendor'), resJson.success ? 'success' : 'error');
    } catch {
      notify('Error assigning vendor', 'error');
    }
  };

  const handleAssignTechnicianSubmit = async (e) => {
    e.preventDefault();
    if (!assignTechBooking) return;
    if (!techForm.name || !techForm.phone) return notify('Please select an authorized vendor', 'error');
    try {
      const resJson = await assignBookingVendorRequest(assignTechBooking.id, {
        technicianId: techForm.vendorId || undefined, technicianName: techForm.name, technicianPhone: techForm.phone,
        technicianRole: techForm.role || 'Authorized Service Provider', technicianRating: Number(techForm.rating) > 0 ? Number(techForm.rating) : null
      });
      if (resJson.success) {
        const assignedName = techForm.name;
        const assignedNum = assignTechBooking.bookingNumber;
        setAssignTechBooking(null);
        setBookingDrawer(null);
        setTechForm({ vendorId: '', name: '', phone: '', role: 'Authorized Service Provider', rating: null });
        notify(`Vendor ${assignedName} assigned to #${assignedNum}!`, 'success');
      } else notify(resJson.message || 'Failed to assign provider', 'error');
    } catch {
      notify('Network error assigning service provider', 'error');
    }
  };

  const openAssignTechModal = (booking) => {
    const m = data.vendors.find((v) => v.id === booking.technicianId || v.phone === booking.technicianPhone || v.name === booking.technicianName);
    setAssignTechBooking(booking);
    setTechForm({
      vendorId: m ? m.id : '', name: booking.technicianName || m?.name || '', phone: booking.technicianPhone || m?.phone || '',
      role: booking.technicianRole || (m ? `${m.businessName || m.name} • ${m.specialization || 'Field Specialist'}` : 'Authorized Service Provider'),
      rating: Number(m?.rating) > 0 ? Number(m.rating) : null
    });
  };

  const openWhatsAppForLead = (lead) => {
    if (!lead.customerPhone) return notify('No phone number recorded for this customer yet', 'info');
    const clean = lead.customerPhone.replace(/\D/g, '');
    const phone = clean.length === 10 ? `91${clean}` : clean;
    const services = (lead.exploredServices || []).slice(0, 2).map((s) => s.name).join(' & ');
    const text = encodeURIComponent(
      `Hello ${lead.customerName || 'there'}! Greetings from Hipro Projects. ${services ? `We noticed you explored ${services} in ${lead.city || 'your city'}.` : 'We noticed you explored our services.'}${lead.hasActiveCart ? ` You have ${lead.cartItemCount || 1} item(s) (${formatInr(lead.cartTotal)}) in your cart.` : ''} Would you like assistance?`
    );
    window.open(`https://wa.me/${phone}?text=${text}`, '_blank');
  };

  const callCustomer = (phone) => { if (phone) window.open(`tel:${phone}`, '_self'); };
  const handleOpenChat = (userObj, phone, reqObj = null) => { if (onOpenChatWithCustomer) onOpenChatWithCustomer(userObj, phone, reqObj); else navigate('chat'); };
  const handleCreateQuote = (req) => { if (onStartQuote) onStartQuote(req); else navigate('builder'); };

  const kpiCards = [
    { id: 'received', section: 'bookings', label: 'Payments', value: formatInr(metrics.totalReceivedPayment), sub: 'Total collected', icon: CreditCard, accent: 'text-emerald-700', ring: 'border-slate-200 hover:border-emerald-400' },
    { id: 'bookings', section: 'bookings', label: 'Quick / Instant Bookings', value: cityBookings.length, sub: `Fixed-price • Assign Vendor (${metrics.confirmedBookings.length} unassigned)`, icon: Zap, accent: 'text-sky-700', ring: activeSection === 'bookings' ? 'border-sky-500 ring-1 ring-sky-500' : 'border-slate-200 hover:border-slate-300' },
    { id: 'requests', section: 'requests', resetReqFilter: true, label: 'Inspection Requests', value: cityRequests.length, sub: `Assign Site Engineer (${metrics.needsQuoteRequests.length} pending)`, icon: ClipboardList, accent: 'text-violet-700', ring: activeSection === 'requests' ? 'border-violet-500 ring-1 ring-violet-500' : 'border-slate-200 hover:border-slate-300' },
    { id: 'quotations', section: 'quotations', label: 'Quotations', value: cityQuotes.length, sub: `${metrics.acceptedQuotes.length} accepted`, icon: FileCheck2, accent: 'text-emerald-700', ring: activeSection === 'quotations' ? 'border-emerald-500 ring-1 ring-emerald-500' : 'border-slate-200 hover:border-slate-300' },
    { id: 'vendors', section: 'vendors', label: 'Vendors', value: cityVendors.length, sub: `${metrics.activeVendors.length} active`, icon: Users, accent: 'text-blue-600', ring: activeSection === 'vendors' ? 'border-blue-500 ring-1 ring-blue-500' : 'border-slate-200 hover:border-slate-300' }
  ];

  const workbenchTabs = [
    { id: 'bookings', label: 'Quick / Instant Bookings', count: displayBookings.length },
    { id: 'requests', label: 'Inspection Requests (Engineer → Purchaser → Vendor)', count: displayRequests.length },
    { id: 'quotations', label: 'Quotations', count: displayQuotes.length },
    { id: 'vendors', label: 'Vendors', count: displayVendors.length }
  ];

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl p-4 border border-slate-200 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold text-slate-900">Operations Overview</h2>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200"><MapPin className="w-3.5 h-3.5 text-slate-500" /> {activeCities.length} Hubs</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" onClick={() => navigate('builder')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"><PlusCircle className="w-4 h-4" /> New Quote</button>
            <button type="button" onClick={() => navigate('chat')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200"><MessageCircle className="w-4 h-4" /> Chat ({chatThreads.length})</button>
            <button type="button" onClick={() => handleRefreshData(true)} disabled={isSyncing} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200 disabled:opacity-50"><RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} /> Refresh</button>
          </div>
        </div>
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto py-0.5 flex-1">
            <span className="text-xs font-semibold text-slate-500 uppercase shrink-0">Hub:</span>
            {availableCities.map((c) => {
              const count = c === 'ALL'
                ? data.requests.length + data.bookings.length
                : data.requests.filter((r) => (r.city || r.location || '').toLowerCase().includes(c.toLowerCase())).length + data.bookings.filter((b) => (b.city || '').toLowerCase().includes(c.toLowerCase())).length;
              return (
                <button key={c} type="button" onClick={() => setCityFilter(c)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border ${cityFilter === c ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
                  {c === 'ALL' ? 'All Hubs' : c} ({count})
                </button>
              );
            })}
          </div>
          <button type="button" onClick={() => setCityModalOpen(true)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white shrink-0"><Plus className="w-3.5 h-3.5" /> Add City Hub</button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button key={card.id} type="button" onClick={() => { setActiveSection(card.section); if (card.resetReqFilter) setRequestFilter('ALL'); }} className={`text-left p-4 rounded-xl bg-white border ${card.ring}`}>
              <div className="flex items-center justify-between"><span className={`text-xs font-semibold uppercase ${card.accent}`}>{card.label}</span><Icon className={`w-4 h-4 ${card.accent}`} /></div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{card.value}</div>
              <div className="text-xs text-slate-500 mt-2">{card.sub}</div>
            </button>
          );
        })}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-slate-600">
          <span className="font-semibold text-slate-800">Customer Activity:</span>
          <span>{cityLeads.length} browsing</span>
          {metrics.activeCartLeads.length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
              {metrics.activeCartLeads.length} active cart(s) • {formatInr(metrics.totalCartValue)}
            </span>
          )}
        </div>
        <button type="button" onClick={() => navigate('customer-activity')} className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-800">
          View Activity <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Clear 2-Flow Selector: Instant Service Booking vs Inspection Request */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setActiveSection('bookings')}
          className={`text-left p-4 rounded-xl border transition-all flex items-start justify-between gap-3 ${activeSection === 'bookings' ? 'bg-sky-50 border-sky-400 ring-1 ring-sky-400' : 'bg-white border-slate-200 hover:border-sky-300'}`}
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-800 uppercase tracking-wide">
              <Zap className="w-4 h-4 text-sky-600" /> Quick / Instant Service Bookings ({cityBookings.length})
            </div>
            <p className="text-xs text-slate-600">
              Customer paid fixed visit fee → <strong className="text-slate-900">Assign Vendor directly</strong> for work.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white text-sky-700 border border-sky-200 shrink-0">Direct Vendor</span>
        </button>
        <button
          type="button"
          onClick={() => { setActiveSection('requests'); setRequestFilter('ALL'); }}
          className={`text-left p-4 rounded-xl border transition-all flex items-start justify-between gap-3 ${activeSection === 'requests' ? 'bg-violet-50 border-violet-400 ring-1 ring-violet-400' : 'bg-white border-slate-200 hover:border-violet-300'}`}
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-800 uppercase tracking-wide">
              <ClipboardList className="w-4 h-4 text-violet-600" /> Inspection Requests ({cityRequests.length})
            </div>
            <p className="text-xs text-slate-600">
              1. <strong className="text-slate-900">Assign Site Engineer</strong> → 2. <strong className="text-slate-900">Requirement</strong> → 3. <strong className="text-slate-900">Purchaser sends to Vendor</strong> → 4. Assigned.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white text-violet-700 border border-violet-200 shrink-0">4-Step Pipeline</span>
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {workbenchTabs.map((t) => (
                <button key={t.id} type="button" onClick={() => setActiveSection(t.id)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border ${activeSection === t.id ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'}`}>
                  {t.label} ({t.count})
                </button>
              ))}
            </div>
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search customer, phone, req #, city..." className="w-full pl-9 pr-8 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
              {searchQuery && <button type="button" onClick={() => setSearchQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X className="w-3.5 h-3.5" /></button>}
            </div>
          </div>
          {activeSection === 'requests' && (
            <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-slate-200">
              {[
                { id: 'ALL', label: 'All Requests', count: cityRequests.length },
                { id: 'PAID_BOOKINGS', label: 'Paid Bookings', count: metrics.paidBookingRequests.length },
                { id: 'READY', label: 'Ready For Execution', count: metrics.readyRequests.length },
                { id: 'NEEDS_QUOTE', label: 'Needs BOQ', count: metrics.needsQuoteRequests.length },
                { id: 'AUDIT', label: 'Site Audit', count: metrics.auditRequests.length }
              ].map((f) => (
                <button key={f.id} type="button" onClick={() => setRequestFilter(f.id)} className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${requestFilter === f.id ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'}`}>
                  {f.label} ({f.count})
                </button>
              ))}
            </div>
          )}
        </div>

        {activeSection === 'requests' && (
          <RequestsTable
            requests={displayRequests} quotations={data.quotations} engineers={engineerOptions}
            onOpenRequestDetail={onOpenRequestDetail} onOpenPhotoModal={setPhotoModal}
            onAssignEngineer={handleAssignSiteEngineer} onCreateQuote={handleCreateQuote}
            onOpenPurchaser={handleOpenInPurchaser} onOpenQuoteModal={setQuoteModal}
            onOpenChat={handleOpenChat} onCall={callCustomer}
          />
        )}
        {activeSection === 'bookings' && (
          <div>
            <div className="px-4 py-3 bg-sky-50/70 border-b border-sky-100 flex flex-wrap items-center justify-between gap-2 text-sm text-sky-900">
              <span><strong>Quick / Instant Bookings:</strong> Fixed-price visits booked directly — assign an authorized Vendor from the dropdown.</span>
            </div>
            <BookingsTable bookings={displayBookings} activeVendors={allActiveVendors} onOpenAssignModal={openAssignTechModal} onQuickAssign={handleQuickAssignBookingVendor} onOpenChat={handleOpenChat} onOpenDrawer={setBookingDrawer} />
          </div>
        )}
        {activeSection === 'quotations' && <QuotationsPanel quotes={displayQuotes} metrics={metrics} totalQuotesCount={cityQuotes.length} requestCount={cityRequests.length} onOpenQuote={setQuoteModal} />}
        {activeSection === 'vendors' && <VendorsTable vendors={displayVendors} cityFilter={cityFilter} onManageVendors={() => navigate('vendors')} onOpenVendorDetail={onOpenVendorDetail} />}
      </div>

      {cityModalOpen && (
        <ModalShell title="Add City Hub" maxWidth="max-w-md" onClose={() => setCityModalOpen(false)}>
          <form onSubmit={handleSaveCity} className="space-y-3">
            {[
              { key: 'name', label: 'City Name *', req: true, placeholder: 'e.g. Jodhpur, Kota, Ajmer' },
              { key: 'state', label: 'State / Region *', req: true, placeholder: '' },
              { key: 'tagline', label: 'Operational Tagline', req: false, placeholder: 'e.g. Blue City & Heritage Projects' }
            ].map((f) => (
              <div key={f.key}>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{f.label}</label>
                <input type="text" required={f.req} placeholder={f.placeholder} value={cityForm[f.key]} onChange={(e) => setCityForm({ ...cityForm, [f.key]: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            ))}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Hub Status Badge</label>
              <select value={cityForm.badge} onChange={(e) => setCityForm({ ...cityForm, badge: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white">
                {['ACTIVE HUB', 'HEADQUARTERS', 'METRO HUB', 'EXPANDING', 'POPULAR'].map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <button type="button" onClick={() => setCityModalOpen(false)} className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg">Cancel</button>
              <button type="submit" disabled={isSavingCity} className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50">{isSavingCity ? 'Saving...' : 'Save City Hub'}</button>
            </div>
          </form>
        </ModalShell>
      )}

      {assignTechBooking && (
        <ModalShell title="Assign Authorized Vendor" subtitle={`Booking #${assignTechBooking.bookingNumber} • ${assignTechBooking.city}`} onClose={() => setAssignTechBooking(null)}>
          <div className="space-y-4">
            <div className="p-3 bg-slate-50 rounded-lg text-xs text-slate-700 border border-slate-200 space-y-1">
              <div className="font-semibold text-slate-900">{assignTechBooking.subServiceName} ({assignTechBooking.serviceName})</div>
              <div>Customer: {assignTechBooking.customerName} ({assignTechBooking.customerPhone})</div>
              <div>Slot: {assignTechBooking.scheduledDate} • {assignTechBooking.scheduledSlot}</div>
            </div>
            <form onSubmit={handleAssignTechnicianSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Authorized Vendor *</label>
                <select
                  value={techForm.vendorId || ''}
                  onChange={(e) => {
                    const v = allActiveVendors.find((item) => item.id === e.target.value);
                    setTechForm(v ? { vendorId: v.id, name: v.name, phone: v.phone, role: `${v.businessName || v.name} • ${v.specialization || 'Authorized Specialist'}`, rating: Number(v.rating) > 0 ? Number(v.rating) : null } : { vendorId: '', name: '', phone: '', role: '', rating: null });
                  }}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                >
                  <option value="">-- Choose Authorized Vendor --</option>
                  {allActiveVendors.map((v) => <option key={v.id} value={v.id}>{v.name} — {v.businessName || v.specialization} ({v.city})</option>)}
                </select>
              </div>
              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button type="button" onClick={() => setAssignTechBooking(null)} className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg">Cancel</button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg">Confirm Assignment</button>
              </div>
            </form>
          </div>
        </ModalShell>
      )}

      {bookingDrawer && (
        <ModalShell title={`Booking #${bookingDrawer.bookingNumber}`} subtitle={`${bookingDrawer.serviceName} • ${bookingDrawer.subServiceName}`} maxWidth="max-w-2xl" onClose={() => setBookingDrawer(null)}>
          <div className="space-y-4 text-sm text-slate-700">
            {/* Customer & Contact */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-base font-bold text-slate-900">{bookingDrawer.customerName || 'Customer'}</span>
                  {bookingDrawer.created_at && (
                    <span className="ml-2 text-xs text-slate-500">Booked {new Date(bookingDrawer.created_at).toLocaleString('en-IN')}</span>
                  )}
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getStatusBadgeClass(bookingDrawer.status)}`}>{bookingDrawer.status}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                {bookingDrawer.customerPhone && (
                  <a href={`tel:${bookingDrawer.customerPhone}`} className="font-mono font-medium text-blue-600 hover:underline">{bookingDrawer.customerPhone}</a>
                )}
                {bookingDrawer.user?.email && <span className="text-slate-600">{bookingDrawer.user.email}</span>}
              </div>
              <div className="text-slate-700">
                <span className="font-semibold text-slate-800">Address: </span>
                {bookingDrawer.customerAddress || 'Not provided'}
                {bookingDrawer.landmark ? `, Landmark: ${bookingDrawer.landmark}` : ''}
                {bookingDrawer.city ? `, ${bookingDrawer.city}` : ''}
                {bookingDrawer.pincode ? ` - ${bookingDrawer.pincode}` : ''}
              </div>
              <VendorPinToggle role={props.currentUserRole} kind="booking" id={bookingDrawer.id} api={API_BASE} />
              {bookingDrawer.latitude != null && bookingDrawer.longitude != null && (
                <div className="flex flex-wrap items-center gap-3 pt-0.5">
                  <a href={`https://www.google.com/maps?q=${bookingDrawer.latitude},${bookingDrawer.longitude}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue-600 hover:underline font-semibold"><ExternalLink className="w-3.5 h-3.5" /> Open GPS Location</a>
                  <span className="text-xs font-mono text-slate-500">{Number(bookingDrawer.latitude).toFixed(5)}, {Number(bookingDrawer.longitude).toFixed(5)}</span>
                </div>
              )}
            </div>

            {/* Service & Schedule */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Service &amp; Schedule</div>
              <div className="font-semibold text-slate-900">{bookingDrawer.subServiceName} <span className="font-normal text-slate-500">({bookingDrawer.serviceName})</span></div>
              {bookingDrawer.subServiceDesc && <div className="text-slate-600">{bookingDrawer.subServiceDesc}</div>}
              <div>Scheduled: <strong>{bookingDrawer.scheduledDate || 'Not set'}</strong>{bookingDrawer.scheduledSlot ? ` • ${bookingDrawer.scheduledSlot}` : ''}</div>
            </div>

            {/* Customer Submitted Form Answers */}
            {bookingDrawer.customFieldAnswers && typeof bookingDrawer.customFieldAnswers === 'object' && Object.keys(bookingDrawer.customFieldAnswers).length > 0 && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Customer Submitted Answers</div>
                <dl className="divide-y divide-slate-200/70">
                  {Object.entries(bookingDrawer.customFieldAnswers).map(([k, v]) => (
                    <div key={k} className="py-1.5 flex flex-wrap justify-between gap-2">
                      <dt className="text-slate-600 font-medium">{k}</dt>
                      <dd className="text-slate-900 font-semibold text-right">{Array.isArray(v) ? v.join(', ') : (typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? '—'))}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {/* Notes / Cancellation */}
            {(bookingDrawer.notes || bookingDrawer.cancelReason) && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                {bookingDrawer.notes && (
                  <div><span className="font-semibold text-slate-800">Customer Notes: </span><span className="text-slate-700">{bookingDrawer.notes}</span></div>
                )}
                {bookingDrawer.cancelReason && (
                  <div className="text-red-700"><span className="font-semibold">Cancel Reason: </span>{bookingDrawer.cancelReason}</div>
                )}
              </div>
            )}

            {/* Payment Details */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Payment Summary</span>
                <span className="font-mono font-bold text-slate-900">{bookingDrawer.paymentStatus || 'PAID'} • {bookingDrawer.paymentMethod || 'ONLINE'}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                <div><div className="text-xs text-slate-500">Visiting Charge</div><div className="font-mono font-semibold text-slate-900">{formatInr(bookingDrawer.visitingCharge || 0)}</div></div>
                <div><div className="text-xs text-slate-500">Paid Online</div><div className="font-mono font-semibold text-slate-900">{formatInr(bookingDrawer.onlinePaidAmount || 0)}</div></div>
                <div><div className="text-xs text-slate-500">Additional Work</div><div className="font-mono font-semibold text-slate-900">{formatInr(bookingDrawer.additionalWorkAmount || 0)}{bookingDrawer.additionalWorkApproved ? ' (Approved)' : ''}</div></div>
                <div><div className="text-xs text-slate-500">Total Amount</div><div className="font-mono font-bold text-slate-900">{formatInr(bookingDrawer.totalAmount || bookingDrawer.onlinePaidAmount || 199)}</div></div>
              </div>
              {(bookingDrawer.razorpayPaymentId || bookingDrawer.razorpayOrderId || bookingDrawer.refundArn) && (
                <div className="pt-1.5 border-t border-slate-200/70 text-xs font-mono text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                  {bookingDrawer.razorpayPaymentId && <span>Pay ID: {bookingDrawer.razorpayPaymentId}</span>}
                  {bookingDrawer.razorpayOrderId && <span>Order ID: {bookingDrawer.razorpayOrderId}</span>}
                  {bookingDrawer.refundArn && <span className="text-red-700">Refund ARN: {bookingDrawer.refundArn}</span>}
                </div>
              )}
            </div>

            {/* Assigned Specialist */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Assigned Specialist</div>
                <div className="font-semibold text-slate-900">{bookingDrawer.technicianName || 'Unassigned'}{bookingDrawer.technicianRole ? <span className="font-normal text-slate-500"> • {bookingDrawer.technicianRole}</span> : ''}</div>
                <div className="flex flex-wrap gap-x-3 text-xs text-slate-600">
                  {bookingDrawer.technicianPhone && <a href={`tel:${bookingDrawer.technicianPhone}`} className="font-mono text-blue-600 hover:underline">{bookingDrawer.technicianPhone}</a>}
                  {bookingDrawer.technicianRating && <span>Rating: {bookingDrawer.technicianRating}★</span>}
                  {bookingDrawer.assignedAt && <span>Assigned {new Date(bookingDrawer.assignedAt).toLocaleString('en-IN')}</span>}
                </div>
              </div>
              <button type="button" onClick={() => { const target = bookingDrawer; setBookingDrawer(null); openAssignTechModal(target); }} className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold">{bookingDrawer.technicianName ? 'Change Vendor' : 'Assign Vendor'}</button>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <button type="button" onClick={() => { const t = bookingDrawer; setBookingDrawer(null); handleOpenChat({ name: t.customerName, phoneNumber: t.customerPhone }, t.customerPhone); }} className="px-4 py-2 text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg border border-blue-200">Live Chat</button>
              <button type="button" onClick={() => setBookingDrawer(null)} className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg">Close</button>
            </div>
          </div>
        </ModalShell>
      )}

      {quoteModal && (
        <ModalShell title={`Quotation ${quoteModal.quoteNumber}`} maxWidth="max-w-2xl" onClose={() => setQuoteModal(null)} headerExtra={<button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"><Printer className="w-3.5 h-3.5" /> Print</button>}>
          <div className="space-y-4 text-xs text-slate-700">
            <div className="flex justify-between border-b border-slate-200 pb-3">
              <div><div className="text-base font-bold text-slate-900">HIND BUILDING SOLUTIONS</div><div className="text-slate-500">{quoteModal.request?.user?.name || quoteModal.customerName || 'Customer'}</div></div>
              <div className="text-right font-mono"><div className="font-bold text-blue-600">{quoteModal.quoteNumber}</div><div>{quoteModal.estimatedTimeline || '1-2 Working Days'}</div></div>
            </div>
            <SimpleTable columns={[{ label: '#' }, { label: 'Scope & Specification' }, { label: 'Qty' }, { label: 'Rate' }, { label: 'Amount', right: true }]} isEmpty={!Array.isArray(quoteModal.lineItem) || quoteModal.lineItem.length === 0} emptyText="No BOQ line items recorded.">
              {(Array.isArray(quoteModal.lineItem) ? quoteModal.lineItem : []).map((li, idx) => (
                <tr key={idx}>
                  <td className="p-2 text-slate-400">{idx + 1}</td>
                  <td className="p-2 font-medium text-slate-800">{li.item || li.description}</td>
                  <td className="p-2">{li.qty} {li.unit || 'Unit'}</td>
                  <td className="p-2">{formatInr(li.rate)}</td>
                  <td className="p-2 text-right font-semibold">{formatInr((parseFloat(li.qty) || 0) * (parseFloat(li.rate) || 0))}</td>
                </tr>
              ))}
            </SimpleTable>
            <div className="flex justify-end border-t border-slate-200 pt-3">
              <div className="w-56 space-y-1">
                <div className="flex justify-between"><span>Subtotal:</span><span>{formatInr(quoteModal.subtotal)}</span></div>
                <div className="flex justify-between"><span>GST:</span><span>{formatInr(quoteModal.taxGST)}</span></div>
                <div className="flex justify-between font-bold text-sm text-slate-900 border-t border-slate-200 pt-1"><span>Grand Total:</span><span>{formatInr(quoteModal.grandtotal || quoteModal.amount)}</span></div>
              </div>
            </div>
          </div>
        </ModalShell>
      )}

      {photoModal && (
        <ModalShell title={photoModal.title} maxWidth="max-w-3xl" onClose={() => setPhotoModal(null)}>
          <div className="space-y-3">
            <div className="w-full h-80 bg-slate-950 rounded-lg overflow-hidden flex items-center justify-center">
              {isVideoMedia(photoModal.photos[photoModal.index])
                ? <video key={photoModal.photos[photoModal.index]} src={photoModal.photos[photoModal.index]} controls className="max-w-full max-h-full object-contain" autoPlay />
                : <img src={photoModal.photos[photoModal.index]} alt="Site inspection" className="max-w-full max-h-full object-contain" />}
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {photoModal.photos.map((p, i) => (
                <button key={i} type="button" onClick={() => setPhotoModal({ ...photoModal, index: i })} className={`w-14 h-14 rounded-md overflow-hidden border-2 shrink-0 ${photoModal.index === i ? 'border-blue-600' : 'border-slate-200'}`}>
                  {isVideoMedia(p) ? <div className="w-full h-full bg-slate-900 flex items-center justify-center text-white"><Video className="w-4 h-4" /></div> : <img src={p} alt="Thumbnail" className="w-full h-full object-cover" />}
                </button>
              ))}
            </div>
          </div>
        </ModalShell>
      )}
    </div>
  );
}
