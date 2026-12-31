import VendorPinToggle from './VendorPinToggle';
import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft, Calculator, Calendar, Camera, Check, CheckCircle2, ClipboardList, Clock,
  ExternalLink, Eye, FileText, HardHat, MapPin, MessageCircle, Plus,
  RefreshCw, Search, Send, Share2, Trash2, Video, X,
} from 'lucide-react';
import { isAdventureVendor, isAdventureItem } from '../../utils/domainScope.js';

const TIMELINE_STAGES = [
  { key: 'SUBMITTED', step: 1, label: 'Submitted', desc: 'Request Logged' },
  { key: 'ESTIMATING', step: 2, label: 'Estimating', desc: 'Technical Review' },
  { key: 'QUOTED', step: 3, label: 'Quoted', desc: 'Quotation Ready' },
  { key: 'IN_PROGRESS', step: 4, label: 'In Progress', desc: 'Execution & Mobilization' },
  { key: 'COMPLETED', step: 5, label: 'Completed', desc: 'Work Done & Handover' },
];
const STATUS_OPTIONS = ['SUBMITTED', 'AUDIT_SCHEDULED', 'ESTIMATING', 'QUOTED', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED'];
const STATUS_BADGE_MAP = {
  SUBMITTED: 'bg-blue-50 text-blue-700 border-blue-200', QUOTE_REQUESTED: 'bg-blue-50 text-blue-700 border-blue-200',
  QUOTED: 'bg-blue-50 text-blue-700 border-blue-200', IN_PROGRESS: 'bg-blue-50 text-blue-700 border-blue-200',
  AUDIT_SCHEDULED: 'bg-amber-100 text-amber-800 border-amber-300', SITE_AUDIT: 'bg-amber-100 text-amber-800 border-amber-300',
  ESTIMATING: 'bg-amber-50 text-amber-700 border-amber-200', ASSIGNED: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  ACCEPTED: 'bg-emerald-50 text-emerald-700 border-emerald-200', COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-red-50 text-red-700 border-red-200',
};

const getStatusBadge = (s) => STATUS_BADGE_MAP[(s || '').toUpperCase()] || 'bg-slate-100 text-slate-700 border-slate-200';
const isVideoMedia = (u) => Boolean(u && typeof u === 'string' && (/\.(mp4|webm|ogg|mov)$/i.test(u) || u.includes('/videos/')));
const isPaidBookingReq = (r) => ['PAID', 'ACCEPTED', 'IN_PROGRESS', 'WORK_IN_PROGRESS', 'COMPLETED'].includes((r.status || '').toUpperCase()) || (r.paymentStatus || '').toUpperCase() === 'PAID';
const isAuditReq = (r) => ['AUDIT_SCHEDULED', 'SITE_AUDIT'].includes((r.status || '').toUpperCase()) || r.requiresSiteAudit === true;
const formatCurrency = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;
const withRupee = (val) => (val.startsWith('₹') ? val : `₹${val}`);
const getMediaList = (req) => (!req ? [] : Array.isArray(req.mediaUrl) ? req.mediaUrl : req.mediaUrl ? [req.mediaUrl] : Array.isArray(req.damageImages) ? req.damageImages : []);

const STATUS_TABS = [
  { id: 'ALL', label: 'All', match: () => true },
  { id: 'PAID_BOOKINGS', label: 'Paid', match: isPaidBookingReq },
  { id: 'CUSTOMER_LEADS', label: 'Leads', match: (r) => !isPaidBookingReq(r) },
  { id: 'VENDOR_QUOTES', label: 'Vendor Quotes', match: (r) => (r.vendorQuotes || []).length > 0 },
  { id: 'NEEDS_REVIEW', label: 'Needs Review', match: (r) => ['SUBMITTED', 'ESTIMATING'].includes((r.status || '').toUpperCase()) },
  { id: 'SITE_AUDIT', label: 'Site Audit', match: isAuditReq },
  { id: 'QUOTED', label: 'Quoted', match: (r) => (r.status || '').toUpperCase() === 'QUOTED' },
  { id: 'ACTIVE', label: 'Active', match: (r) => ['ACCEPTED', 'IN_PROGRESS'].includes((r.status || '').toUpperCase()) },
  { id: 'COMPLETED', label: 'Completed', match: (r) => (r.status || '').toUpperCase() === 'COMPLETED' },
];

const getTimelineStepIndex = (status) => {
  const st = (status || '').toUpperCase();
  if (st === 'COMPLETED') return 4;
  if (['ACCEPTED', 'PAID', 'IN_PROGRESS'].includes(st)) return 3;
  if (st === 'QUOTED') return 2;
  if (['AUDIT_SCHEDULED', 'SITE_AUDIT', 'ESTIMATING'].includes(st)) return 1;
  return 0;
};

const isProjectAwarded = (r) => {
  if (!r || (r.status || '').toUpperCase() !== 'ASSIGNED') return false;
  const hasAccepted = Array.isArray(r.vendorQuotes) && r.vendorQuotes.some((q) => q.status === 'accepted' || q.status === 'assigned');
  return hasAccepted || (r.assignedQuotePrice != null && Number(r.assignedQuotePrice) > 0) || (Boolean(r.vendorId) && (!r.vendorQuotes || r.vendorQuotes.length === 0));
};

const getAuthHeaders = () => {
  const headers = { 'Content-Type': 'application/json' };
  const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
};

function Modal({ title, subtitle, maxWidth = 'max-w-2xl', onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
      <div className={`bg-white rounded-lg ${maxWidth} w-full max-h-[90vh] flex flex-col border border-slate-200 overflow-hidden`}>
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function QuotationBreakdown({ rawNotes }) {
  if (!rawNotes || !String(rawNotes).trim()) return null;
  const raw = String(rawNotes).trim();
  const lines = raw.replace(/\s*•\s*/g, '\n• ').replace(/\s+(Grand Total:|Subtotal:)/gi, '\n$1').replace(/\s+(GST\s*\(?[^:]*\)?:|Warranty[^:]*:|Vendor Remarks:|Remarks:)/gi, '\n$1').replace(/\s+(?<!Grand\s+)(Total:)/gi, '\nTotal:').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const boqItems = [], generalLines = [];
  let subtotal = null, gst = null, grandTotal = null, warranty = null, remarks = null;
  for (const line of lines) {
    if (/^\[?DETAILED\s+BOQ\s+SPECIFICATION\]?$/i.test(line)) continue;
    if (/^[•\-]/.test(line)) { const c = line.replace(/^[•\-]\s*/, '').trim(); if (c) boqItems.push(c); }
    else if (/^subtotal\s*:/i.test(line)) subtotal = line.replace(/^subtotal\s*:\s*/i, '').trim();
    else if (/^gst\b/i.test(line)) gst = line;
    else if (/^grand\s+total\s*:/i.test(line)) grandTotal = line.replace(/^grand\s+total\s*:\s*/i, '').trim();
    else if (/^total\s*:/i.test(line) && !grandTotal) grandTotal = line.replace(/^total\s*:\s*/i, '').trim();
    else if (/^warranty\b/i.test(line)) warranty = line.replace(/^warranty(\s*\/\s*guarantee)?\s*:\s*/i, '').trim();
    else if (/^(vendor\s+)?remarks\s*:/i.test(line)) remarks = line.replace(/^(vendor\s+)?remarks\s*:\s*/i, '').trim();
    else generalLines.push(line);
  }
  if (!boqItems.length && !subtotal && !grandTotal && !remarks && !warranty) {
    return <div className="p-2.5 bg-slate-50 rounded border border-slate-200 text-xs text-slate-700 whitespace-pre-line">{raw}</div>;
  }
  return (
    <div className="bg-slate-50 rounded border border-slate-200 p-3 space-y-2 text-xs">
      <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
        <span className="font-semibold text-slate-700">BOQ Specification</span>
        {warranty && <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">{warranty}</span>}
      </div>
      {boqItems.length > 0 && (
        <ul className="bg-white rounded border border-slate-200 divide-y divide-slate-100">
          {boqItems.map((item, idx) => { const eq = item.lastIndexOf('='); return <li key={idx} className="px-2.5 py-1.5 flex justify-between gap-2 text-slate-700"><span>{idx + 1}. {eq !== -1 ? item.slice(0, eq).trim() : item}</span>{eq !== -1 && <span className="font-mono font-semibold text-slate-900 shrink-0">{withRupee(item.slice(eq + 1).trim())}</span>}</li>; })}
        </ul>
      )}
      {(subtotal || gst || grandTotal) && (
        <div className="bg-white rounded border border-slate-200 p-2 space-y-1">
          {subtotal && <div className="flex justify-between text-slate-600"><span>Subtotal</span><span className="font-mono">{withRupee(subtotal)}</span></div>}
          {gst && <div className="flex justify-between text-slate-500"><span>{gst.includes(':') ? gst.split(':')[0].trim() : 'GST'}</span><span className="font-mono">{gst.includes(':') ? gst.split(':')[1].trim() : gst}</span></div>}
          {grandTotal && <div className="flex justify-between font-semibold text-slate-900 pt-1 border-t border-slate-100"><span>Total Quoted</span><span className="font-mono text-emerald-700">{withRupee(grandTotal)}</span></div>}
        </div>
      )}
      {remarks && <div className="bg-amber-50 border border-amber-200 rounded p-2 text-amber-900"><span className="font-semibold">Remarks: </span>{remarks}</div>}
      {generalLines.length > 0 && <div className="text-slate-600 space-y-0.5">{generalLines.map((gl, i) => <p key={i}>{gl}</p>)}</div>}
    </div>
  );
}

function VendorQuoteCard({ quote, isWon, isLowest, vendor, isAwarding, onAward, onGoVendor }) {
  return (
    <div className={`bg-white p-4 rounded-lg border space-y-2.5 ${isWon ? 'border-emerald-500 bg-emerald-50/30' : 'border-slate-200'}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => vendor && onGoVendor(vendor)} className="text-sm font-semibold text-slate-900 hover:text-blue-600">{quote.vendorBusiness || quote.vendorName || quote.vendor?.businessName || 'Contractor'}</button>
            {isLowest && <span className="px-2 py-0.5 rounded text-xs bg-amber-100 text-amber-800 font-medium">Lowest</span>}
            {isWon && <span className="px-2 py-0.5 rounded text-xs bg-emerald-600 text-white font-medium">Awarded</span>}
          </div>
          <div className="text-xs text-slate-500">{quote.vendorName || vendor?.name || ''} • Timeline: {quote.proposedDays ? `${quote.proposedDays} Days` : quote.estimatedTimeline || '3-5 Days'}{quote.materialsCost ? ` • Mat: ${formatCurrency(quote.materialsCost)}` : ''}{quote.laborCost ? ` • Labor: ${formatCurrency(quote.laborCost)}` : ''}</div>
        </div>
        <div className="text-base font-mono font-bold text-emerald-700">{formatCurrency(quote.quotePrice)}</div>
      </div>
      {quote.notes && <QuotationBreakdown rawNotes={quote.notes} />}
      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
        <div className="flex items-center gap-3">
          {vendor && <button type="button" onClick={() => onGoVendor(vendor)} className="text-blue-600 hover:underline font-medium">Profile</button>}
          {vendor?.phone && <a href={`tel:${vendor.phone}`} className="text-slate-600 hover:underline">{vendor.phone}</a>}
        </div>
        {!isWon && <button type="button" disabled={isAwarding} onClick={onAward} className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-medium disabled:opacity-50">{isAwarding ? 'Awarding...' : 'Award Project'}</button>}
      </div>
    </div>
  );
}

function getInspectionStage(req) {
  const lead = req?.linkedLead || null;
  const analysis = lead?.requirementAnalysis || null;
  const mats = analysis?.materialRequirements || [];
  const labs = analysis?.laborRequirements || [];
  const allReqs = [...mats, ...labs];
  const rfqCount = allReqs.reduce((s, i) => s + (i.rfqs?.length || 0), 0);
  const quotedCount = allReqs.reduce((s, i) => s + (i.rfqs || []).filter((q) => ['QUOTED', 'ACCEPTED'].includes((q.status || '').toUpperCase())).length, 0);
  const engineer = req?.technicianName || lead?.assignedTo?.name || analysis?.engineer?.name || '';
  const hasRequirement = Boolean(analysis && (allReqs.length > 0 || lead?.status === 'REQUIREMENTS_CREATED'));
  const assignedVendor = req?.assignedVendorName || allReqs.find((x) => x.assignedVendor)?.assignedVendor?.businessName || allReqs.find((x) => x.assignedVendor)?.assignedVendor?.name || '';

  if (assignedVendor || isProjectAwarded(req) || lead?.status === 'VENDORS_ASSIGNED') {
    return { step: 4, label: `4. Vendor Assigned${assignedVendor ? `: ${assignedVendor}` : ''}`, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', lead, engineer, hasRequirement, matCount: mats.length, labCount: labs.length, rfqCount, quotedCount, assignedVendor };
  }
  if (rfqCount > 0 || ['PROCUREMENT_IN_PROGRESS', 'QUOTATIONS_RECEIVED'].includes((lead?.status || '').toUpperCase())) {
    return { step: 3, label: quotedCount > 0 ? `3. Purchaser (${quotedCount} Quotes In)` : `3. Purchaser Sent ${rfqCount} RFQ(s)`, cls: 'bg-cyan-50 text-cyan-800 border-cyan-200', lead, engineer, hasRequirement, matCount: mats.length, labCount: labs.length, rfqCount, quotedCount, assignedVendor };
  }
  if (hasRequirement) {
    return { step: 2, label: `2. Requirement at Purchaser (${mats.length}M / ${labs.length}L)`, cls: 'bg-indigo-50 text-indigo-800 border-indigo-200', lead, engineer, hasRequirement, matCount: mats.length, labCount: labs.length, rfqCount, quotedCount, assignedVendor };
  }
  if (engineer) {
    return { step: 1, label: '1. Site Engineer Assigned', cls: 'bg-blue-50 text-blue-700 border-blue-200', lead, engineer, hasRequirement, matCount: mats.length, labCount: labs.length, rfqCount, quotedCount, assignedVendor };
  }
  return { step: 0, label: '1. Assign Site Engineer', cls: 'bg-amber-50 text-amber-800 border-amber-200', lead, engineer, hasRequirement, matCount: mats.length, labCount: labs.length, rfqCount, quotedCount, assignedVendor };
}

function RequestDetailView({
  currentUserRole, API_BASE,
  req, detailTab, setDetailTab, onBack, quotations, vendors, engineerOptions = [], assignedEngineers,
  isAwarding, onUpdateStatus, onToggleSiteAudit, onScheduleSiteAudit, onAssignEngineer,
  onAwardQuote, onOpenShare, onOpenPurchaser, onOpenPhoto, onGoChat, onGoBuilder, onGoVendor,
}) {
  const media = getMediaList(req), videoFiles = media.filter(isVideoMedia), photoFiles = media.filter((m) => !isVideoMedia(m));
  const isUrgent = ['URGENT', 'HIGH', 'CRITICAL'].includes((req.urgency || '').toUpperCase()), isAudit = isAuditReq(req);
  const linkedBOQ = req.quotations?.[0] || quotations.find((q) => q.requestId === req.id || q.requestNumber === req.requestNumber);
  const assignedVendor = vendors.find((v) => v.id === req.vendorId || v.name === req.assignedVendorName || v.businessName === req.assignedVendorName);
  const vendorQuotesList = req.vendorQuotes || [], prices = vendorQuotesList.map((q) => q.quotePrice);
  const lowestBid = prices.length ? Math.min(...prices) : null, highestBid = prices.length ? Math.max(...prices) : null;
  const boqPrice = linkedBOQ?.grandtotal || linkedBOQ?.amount || null;
  const margin = boqPrice && lowestBid ? boqPrice - lowestBid : null, marginPct = margin && boqPrice > 0 ? Math.round((margin / boqPrice) * 100) : null;
  const customerPhone = req.user?.phoneNumber || req.customerPhone || '', customerName = req.user?.name || req.customerName || 'Customer';
  const cleanPhone = customerPhone.replace(/[^0-9]/g, '');
  const waLink = cleanPhone ? `https://wa.me/91${cleanPhone.slice(-10)}?text=${encodeURIComponent(`Hello ${customerName}, contacting you from Hipro regarding inspection request #${req.requestNumber} for ${req.servicecode}.`)}` : null;
  const isPaid = isPaidBookingReq(req), pipe = getInspectionStage(req), currentEngineer = assignedEngineers[req.id] || pipe.engineer || req.technicianName || '';
  const advAmt = linkedBOQ ? Number(linkedBOQ.advanceAmount) || Math.round(Number(boqPrice || 0) * ((linkedBOQ.advancePercentage || 50) / 100)) : 0;
  const totalReceived = isPaid ? 199 + advAmt : 0;

  return (
    <div className="space-y-4">
      {/* 4-Step Inspection Request Pipeline Tracker */}
      <div className="bg-white p-3.5 rounded-lg border border-slate-200 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-900">Inspection Flow: Assign Site Engineer → Requirement → Purchaser → Vendor Assigned</span>
          {pipe.hasRequirement ? (
            <button type="button" onClick={() => onOpenPurchaser?.(pipe.lead, req)} className="px-3 py-1 rounded-md bg-cyan-600 hover:bg-cyan-700 text-white font-semibold">
              Open in Purchaser Desk ({pipe.matCount}M / {pipe.labCount}L) →
            </button>
          ) : (
            <button type="button" onClick={() => onGoBuilder(req)} className="px-3 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold">
              Site Engineer: Add Requirement →
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
          {[
            { num: 1, title: 'Assign Site Engineer', sub: currentEngineer || 'Pending assignment', done: Boolean(currentEngineer) },
            { num: 2, title: 'Requirement Submitted', sub: pipe.hasRequirement ? `${pipe.matCount} Mat • ${pipe.labCount} Lab` : 'Waiting for Site Engineer', done: pipe.hasRequirement },
            { num: 3, title: 'Purchaser → Vendor RFQs', sub: pipe.rfqCount > 0 ? `${pipe.rfqCount} Sent • ${pipe.quotedCount} Quotes` : (pipe.hasRequirement ? 'Ready in Purchaser Desk' : 'Pending requirement'), done: pipe.rfqCount > 0 || pipe.step >= 3 },
            { num: 4, title: 'Vendor Assigned', sub: pipe.assignedVendor || 'Purchaser awards winner', done: pipe.step === 4 },
          ].map((s) => (
            <div key={s.num} className={`p-2 rounded-md border ${s.done ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
              <div className="font-semibold">{s.num}. {s.title}</div>
              <div className="truncate opacity-85">{s.sub}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="bg-white p-4 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap text-sm">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700"><ArrowLeft className="w-4 h-4" /> Back</button>
          <span className="font-mono font-semibold text-slate-900">#{req.requestNumber}</span>
          <span className={`px-2 py-0.5 rounded text-xs font-medium border ${getStatusBadge(req.status)}`}>{req.status}</span>
          {isUrgent && <span className="px-2 py-0.5 rounded text-xs font-medium bg-red-50 text-red-700 border border-red-200">{req.urgency}</span>}
          {(req.city || req.location) && <span className="text-xs text-slate-600 flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-blue-600" /> {req.city || req.location}</span>}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select value={req.status} onChange={(e) => onUpdateStatus(req.id, e.target.value)} className="text-xs font-medium px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-slate-800">{STATUS_OPTIONS.map((st) => <option key={st} value={st}>{st}</option>)}</select>
          <button type="button" onClick={() => onGoChat(req)} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md"><MessageCircle className="w-3.5 h-3.5" /> Chat</button>
          <button type="button" onClick={() => onGoBuilder(req)} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-md"><Calculator className="w-3.5 h-3.5" /> {linkedBOQ ? 'Edit BOQ' : 'Build BOQ'}</button>
          <button type="button" onClick={() => onOpenShare(req)} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md"><Share2 className="w-3.5 h-3.5" /> Share Vendors</button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-lg border border-slate-200"><div className="text-xs text-slate-500">Service</div><div className="text-sm font-semibold text-slate-900 truncate">{req.servicecode}</div><div className="text-xs text-blue-600 truncate">{req.subServiceCode || 'Inspection & Repair'}</div></div>
        <div className="bg-white p-3.5 rounded-lg border border-slate-200">
          <div className="text-xs text-slate-500">Customer</div><div className="text-sm font-semibold text-slate-900 truncate">{customerName}</div>
          <div className="text-xs flex items-center gap-2 mt-0.5">{customerPhone ? <a href={`tel:${customerPhone}`} className="text-blue-600 hover:underline font-mono">{customerPhone}</a> : <span className="text-slate-400">No phone</span>}{waLink && <a href={waLink} target="_blank" rel="noopener noreferrer" className="text-emerald-700 hover:underline font-medium">WhatsApp</a>}</div>
        </div>
        <div className="bg-white p-3.5 rounded-lg border border-slate-200"><div className="text-xs text-slate-500">Payment Status</div><div className={`text-sm font-semibold ${isPaid ? 'text-emerald-700' : 'text-amber-700'}`}>{isPaid ? `Paid: ${formatCurrency(totalReceived)}` : 'Pending (₹199 Visit Fee)'}</div><div className="text-xs text-slate-500">{boqPrice ? `BOQ: ${formatCurrency(boqPrice)}` : 'BOQ pending'}</div></div>
        <div className="bg-white p-3.5 rounded-lg border border-slate-200"><div className="text-xs text-slate-500">Vendor Bids & Award</div><div className="text-sm font-semibold text-slate-900 truncate">{req.assignedVendorName || `${vendorQuotesList.length} Quote(s)`}</div><div className="text-xs text-slate-500">{req.assignedQuotePrice ? `Awarded: ${formatCurrency(req.assignedQuotePrice)}` : lowestBid ? `Lowest: ${formatCurrency(lowestBid)}` : 'Unassigned'}</div></div>
      </div>

      {req.customerRating && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-center justify-between text-xs text-amber-900">
          <div><span className="font-semibold">Customer Rating: {req.customerRating.toFixed(1)} / 5.0</span>{req.customerReview && <span className="ml-2 italic">"{req.customerReview}"</span>}</div>
          {req.ratedAt && <span>{new Date(req.ratedAt).toLocaleDateString('en-IN')}</span>}
        </div>
      )}

      <div className="bg-white rounded-lg border border-slate-200 px-3 flex items-center gap-4 overflow-x-auto">
        {[{ id: 'overview', label: 'Overview', icon: FileText }, { id: 'media', label: `Media (${media.length})`, icon: Camera }, { id: 'quotes', label: `Vendor Quotes (${vendorQuotesList.length})`, icon: HardHat }, { id: 'timeline', label: 'Timeline', icon: Clock }].map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => setDetailTab(id)} className={`py-3 border-b-2 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${detailTab === id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {detailTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white p-4 rounded-lg border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900">Customer Issue &amp; Site Details</h3>
              {req.urgency && (
                <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${['URGENT', 'HIGH', 'CRITICAL'].includes(String(req.urgency).toUpperCase()) ? 'bg-red-50 text-red-700 border-red-200' : 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                  {req.urgency}
                </span>
              )}
            </div>
            <p className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 whitespace-pre-wrap">{req.issueDescription || 'No description provided by customer.'}</p>
            <dl className="divide-y divide-slate-100 text-sm">
              <div className="py-2 flex flex-wrap justify-between gap-2"><dt className="text-slate-500">Customer</dt><dd className="font-semibold text-slate-900 text-right">{req.user?.name || req.customerName || 'Customer'}{(req.user?.phoneNumber || req.customerPhone) && <a href={`tel:${req.user?.phoneNumber || req.customerPhone}`} className="ml-2 font-mono text-blue-600 hover:underline">{req.user?.phoneNumber || req.customerPhone}</a>}</dd></div>
              {req.user?.email && <div className="py-2 flex flex-wrap justify-between gap-2"><dt className="text-slate-500">Email</dt><dd className="font-medium text-slate-900">{req.user.email}</dd></div>}
              <div className="py-2 flex flex-wrap justify-between gap-2"><dt className="text-slate-500">Service</dt><dd className="font-medium text-slate-900 text-right">{req.service?.name || req.servicecode || '—'}{(req.subService?.titleEn || req.subServiceCode) ? ` • ${req.subService?.titleEn || req.subServiceCode}` : ''}</dd></div>
              <div className="py-2 flex flex-wrap justify-between gap-2"><dt className="text-slate-500">Property</dt><dd className="font-medium text-slate-900">{req.propertyType || '—'}{req.propertySize ? ` (${req.propertySize})` : ''}</dd></div>
              <div className="py-2 flex flex-wrap justify-between gap-2"><dt className="text-slate-500">Preferred Slot</dt><dd className="font-medium text-slate-900">{req.preferredDate || 'Flexible'}{req.preferredTime ? ` • ${req.preferredTime}` : ''}</dd></div>
              <div className="py-2 flex flex-wrap justify-between gap-2"><dt className="text-slate-500">Submitted</dt><dd className="font-medium text-slate-900">{req.created_at ? new Date(req.created_at).toLocaleString('en-IN') : '—'}</dd></div>
              <div className="py-2 space-y-1">
                <dt className="text-slate-500">Site Address</dt>
                <dd className="text-slate-900 font-medium">{req.addressline || req.location || 'Not provided'}{req.city && !(req.addressline || req.location || '').toLowerCase().includes(String(req.city).toLowerCase()) ? `, ${req.city}` : ''}</dd>
                <VendorPinToggle role={currentUserRole} kind="inspection" id={req.id} api={API_BASE} />
                {(req.latitude != null && req.longitude != null) ? (
                  <div className="flex flex-wrap items-center gap-3 pt-0.5">
                    <a href={`https://www.google.com/maps?q=${req.latitude},${req.longitude}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium"><ExternalLink className="w-3.5 h-3.5" /> Open GPS Location</a>
                    <span className="text-xs font-mono text-slate-500">{Number(req.latitude).toFixed(5)}, {Number(req.longitude).toFixed(5)}</span>
                  </div>
                ) : (req.addressline || req.location) && (
                  <a href={`https://maps.google.com/?q=${encodeURIComponent(req.addressline || req.location)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium"><ExternalLink className="w-3.5 h-3.5" /> Open in Maps</a>
                )}
              </div>
              {(req.inspectionFee != null || req.razorpayPaymentId || req.razorpayOrderId || req.paymentVerifiedAt) && (
                <div className="py-2 space-y-1">
                  <dt className="text-slate-500">Inspection Payment</dt>
                  <dd className="text-slate-900 font-medium">
                    {req.inspectionFee != null ? formatCurrency(req.inspectionFee) : 'Paid'}
                    {req.paymentVerifiedAt ? <span className="ml-2 text-xs text-slate-500">Verified {new Date(req.paymentVerifiedAt).toLocaleString('en-IN')}</span> : null}
                  </dd>
                  {(req.razorpayPaymentId || req.razorpayOrderId) && (
                    <div className="text-xs font-mono text-slate-500 flex flex-wrap gap-x-4 gap-y-0.5">
                      {req.razorpayPaymentId && <span>Pay ID: {req.razorpayPaymentId}</span>}
                      {req.razorpayOrderId && <span>Order ID: {req.razorpayOrderId}</span>}
                    </div>
                  )}
                </div>
              )}
              {(req.customerRating != null || req.customerReview) && (
                <div className="py-2 space-y-1">
                  <dt className="text-slate-500">Customer Rating &amp; Review</dt>
                  <dd className="text-slate-900">{req.customerRating != null ? `★ ${req.customerRating} / 5` : ''}{req.customerReview ? ` — "${req.customerReview}"` : ''}</dd>
                </div>
              )}
              {media.length > 0 && (
                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Uploaded Photos / Media</dt>
                  <dd><button type="button" onClick={() => setDetailTab('media')} className="text-blue-600 hover:underline font-semibold">View {media.length} attachment{media.length > 1 ? 's' : ''} →</button></dd>
                </div>
              )}
            </dl>
          </div>
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-lg border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Purchaser &amp; Vendor Assignment</h3>
                <span className={`px-2 py-0.5 rounded text-xs font-medium border ${pipe.cls}`}>{pipe.label}</span>
              </div>
              {isProjectAwarded(req) || pipe.assignedVendor ? (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded space-y-2 text-xs">
                  <div className="flex items-center justify-between"><span className="font-semibold text-slate-900 text-sm">{req.assignedVendorName || assignedVendor?.name || pipe.assignedVendor}</span>{req.assignedQuotePrice > 0 && <span className="font-mono font-semibold text-emerald-700">{formatCurrency(req.assignedQuotePrice)}</span>}</div>
                  <div className="flex items-center gap-3">{assignedVendor && <button type="button" onClick={() => onGoVendor(assignedVendor)} className="text-blue-600 hover:underline font-medium">View Profile</button>}{assignedVendor?.phone && <a href={`tel:${assignedVendor.phone}`} className="text-slate-700 hover:underline">Call {assignedVendor.phone}</a>}</div>
                </div>
              ) : (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded text-xs text-slate-600 space-y-2">
                  <p>Inspection requests follow: <strong>Site Engineer Requirement → Purchaser Desk → Vendor RFQ → Vendor Assigned</strong>.</p>
                  <div className="flex flex-wrap gap-2">
                    {pipe.hasRequirement ? (
                      <button type="button" onClick={() => onOpenPurchaser?.(pipe.lead, req)} className="px-3 py-1.5 rounded bg-cyan-600 hover:bg-cyan-700 text-white font-semibold">Open in Purchaser Desk →</button>
                    ) : (
                      <button type="button" onClick={() => onGoBuilder(req)} className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold">Create Requirement / BOQ</button>
                    )}
                    {vendorQuotesList.length > 0 && <button type="button" onClick={() => setDetailTab('quotes')} className="px-3 py-1.5 rounded border border-blue-200 bg-white text-blue-700 font-semibold">Review Quotes ({vendorQuotesList.length})</button>}
                  </div>
                </div>
              )}
            </div>
            <div className="bg-white p-4 rounded-lg border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">1. Site Audit &amp; Site Engineer</h3>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => onScheduleSiteAudit(req)} className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100">
                    <Calendar className="w-3 h-3" /> {isAudit ? 'Change Date' : 'Schedule Date'}
                  </button>
                  {isAudit && (
                    <button type="button" onClick={() => onToggleSiteAudit(req)} className="px-2.5 py-1 text-xs font-medium rounded border bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100">Audit Required</button>
                  )}
                </div>
              </div>
              {isAudit && (
                <div className="p-2.5 rounded bg-amber-50/70 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2">
                  <span>Scheduled Inspection: <strong>{req.preferredDate || 'Date not set'}</strong>{req.preferredTime ? ` • ${req.preferredTime}` : ''}</span>
                  <button type="button" onClick={() => onScheduleSiteAudit(req)} className="text-blue-700 font-medium hover:underline shrink-0">Edit</button>
                </div>
              )}
              <div>
                <label className="block text-xs text-slate-500 mb-1">Assigned Site Engineer {currentEngineer && <span className="text-emerald-700 font-medium">({currentEngineer})</span>}</label>
                {isAdventureItem(req) ? (
                  <div className="p-2 rounded bg-slate-50 border border-slate-200 text-xs text-slate-500">Site Engineers do not work in the Adventure category.</div>
                ) : (
                  <select value="" onChange={(e) => e.target.value && onAssignEngineer(req.id, e.target.value)} className="w-full text-xs px-2.5 py-2 bg-white border border-slate-300 rounded-md text-slate-700"><option value="">{currentEngineer ? `Reassign (${currentEngineer})` : '-- Assign Site Engineer --'}</option>{engineerOptions.filter((p) => !isAdventureItem(p)).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.role || 'Site Engineer'})</option>)}</select>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {detailTab === 'media' && (
        <div className="bg-white p-4 rounded-lg border border-slate-200 space-y-4">
          {media.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 space-y-2.5">
              <p>No site photos or videos uploaded for this request.</p>
              {isAudit && (
                <p className="text-amber-800 font-medium">
                  Physical Site Audit scheduled for {req.preferredDate || 'custom date'}{req.preferredTime ? ` (${req.preferredTime})` : ''}.
                </p>
              )}
              <button type="button" onClick={() => onScheduleSiteAudit(req)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-medium">
                <Calendar className="w-3.5 h-3.5" /> {isAudit ? 'Change Audit Date' : 'Schedule Physical Site Audit'}
              </button>
            </div>
          ) : (
            <>
              {videoFiles.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{videoFiles.map((url, idx) => <div key={idx} className="bg-slate-900 rounded-lg p-2 space-y-1"><video src={url} controls className="w-full h-56 rounded object-contain bg-black" preload="metadata" /><div className="flex justify-between text-xs text-slate-300 px-1"><span>Video #{idx + 1}</span><a href={url} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">Open</a></div></div>)}</div>
              )}
              {photoFiles.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">{photoFiles.map((url, idx) => <button key={idx} type="button" onClick={() => onOpenPhoto({ photos: photoFiles, index: idx, title: `${req.requestNumber} Photo #${idx + 1}` })} className="rounded-lg overflow-hidden border border-slate-200 hover:border-blue-500 aspect-square bg-slate-100"><img src={url} alt={`Damage #${idx + 1}`} className="w-full h-full object-cover" onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.style.display = 'none'; }} /></button>)}</div>
              )}
            </>
          )}
        </div>
      )}

      {detailTab === 'quotes' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-lg border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {[['Lowest Bid', lowestBid ? formatCurrency(lowestBid) : 'No Bids', 'text-emerald-700'], ['Highest Bid', highestBid ? formatCurrency(highestBid) : '—', 'text-slate-900'], ['Client BOQ', boqPrice ? formatCurrency(boqPrice) : 'Pending', 'text-blue-700'], ['Gross Margin', margin ? `${formatCurrency(margin)} (${marginPct}%)` : '—', 'text-emerald-700']].map(([lbl, val, cls]) => <div key={lbl}><span className="text-slate-500 block">{lbl}</span><strong className={`text-base font-mono ${cls}`}>{val}</strong></div>)}
          </div>
          {vendorQuotesList.length === 0 ? (
            <div className="bg-white p-8 rounded-lg border border-dashed border-slate-300 text-center text-xs text-slate-500 space-y-2"><p>No contractor quotes received yet.</p><button type="button" onClick={() => onOpenShare(req)} className="px-3 py-1.5 rounded bg-blue-600 text-white font-medium">Share with Contractors</button></div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{vendorQuotesList.map((vq, idx) => <VendorQuoteCard key={vq.id || idx} quote={vq} isAwarding={isAwarding} onGoVendor={onGoVendor} onAward={() => onAwardQuote(vq, req)} isLowest={lowestBid === vq.quotePrice} isWon={['accepted', 'assigned'].includes(vq.status) || (isProjectAwarded(req) && (req.assignedQuotePrice === vq.quotePrice || req.vendorId === vq.vendorId))} vendor={vendors.find((v) => v.id === vq.vendorId || v.name === vq.vendorName || v.businessName === vq.vendorBusiness)} />)}</div>
          )}
        </div>
      )}

      {detailTab === 'timeline' && (
        <div className="bg-white p-4 rounded-lg border border-slate-200 space-y-4">
          <div className="flex items-center justify-between text-xs"><span className="text-sm font-semibold text-slate-900">Service Milestone Pipeline</span><span className="text-blue-700 font-medium">Stage {getTimelineStepIndex(req.status) + 1} of 5</span></div>
          <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden"><div className="bg-blue-600 h-full" style={{ width: `${((getTimelineStepIndex(req.status) + 1) / 5) * 100}%` }} /></div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {TIMELINE_STAGES.map((stg, idx) => {
              const curr = getTimelineStepIndex(req.status), isPast = idx < curr, isCurr = idx === curr;
              return (
                <button key={stg.key} type="button" onClick={() => onUpdateStatus(req.id, stg.key)} className={`p-3 rounded-lg border text-left text-xs space-y-1 ${isCurr ? 'bg-blue-600 text-white border-blue-600' : isPast ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-white text-slate-700 border-slate-200 hover:border-blue-400'}`}>
                  <div className="font-semibold flex items-center gap-1">{isPast ? <Check className="w-3.5 h-3.5" /> : <span>{stg.step}.</span>} {stg.label}</div>
                  <div className={isCurr ? 'text-blue-100' : 'text-slate-500'}>{stg.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function ShareVendorsModal({ req, vendors, activeCities, operationalCities, API_BASE, notify, onShared, onClose }) {
  const [selectedIds, setSelectedIds] = useState([]);
  const [notes, setNotes] = useState('');
  const [city, setCity] = useState('ALL');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!req) return;
    setSelectedIds((req.sharedVendors || []).map((s) => s.vendorId));
    setNotes('');
    const reqCity = (req.city || req.location || '').trim();
    const matched = operationalCities.find((c) => c.name && reqCity.toLowerCase().includes(c.name.toLowerCase()));
    setCity(matched ? matched.name : reqCity || 'ALL');
    setSearch('');
  }, [req]);

  if (!req) return null;
  const q = search.toLowerCase().trim();
  const filtered = vendors.filter((v) => !isAdventureVendor(v) && (city === 'ALL' || !v.city || v.city.toLowerCase().includes(city.toLowerCase())) && (!q || [v.name, v.businessName, v.specialization, v.city].some((f) => (f || '').toLowerCase().includes(q))));
  const allSelected = filtered.length > 0 && filtered.every((v) => selectedIds.includes(v.id));
  const toggleAll = () => { const ids = filtered.map((v) => v.id); setSelectedIds((p) => (allSelected ? p.filter((id) => !ids.includes(id)) : Array.from(new Set([...p, ...ids])))); };
  const toggleOne = (id) => setSelectedIds((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const dispatch = async () => {
    if (selectedIds.length === 0) return notify('Select at least one vendor.', 'warning');
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/requests/${req.id}/share-vendors`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify({ vendorIds: selectedIds, notes, sharedBy: 'Super Admin' }) });
      const data = await res.json();
      if (data.success) { notify(`Request #${req.requestNumber} shared with ${selectedIds.length} vendor(s)`, 'success'); onClose(); onShared(); }
      else notify(data.message || 'Failed to share request with vendors', 'error');
    } catch { notify('Network error while sharing request', 'error'); } finally { setBusy(false); }
  };

  return (
    <Modal title={`Share #${req.requestNumber} with Vendors`} subtitle={`${req.servicecode} • ${req.city || req.location || 'Site Hub'}`} onClose={onClose}>
      <div className="px-5 py-3 border-b border-slate-200 flex flex-col sm:flex-row gap-2">
        <select value={city} onChange={(e) => setCity(e.target.value)} className="text-xs px-3 py-2 bg-white border border-slate-300 rounded-md text-slate-700"><option value="ALL">All Hubs ({activeCities.length})</option>{activeCities.map((n) => <option key={n} value={n}>{n}</option>)}</select>
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search contractor or specialty..." className="flex-1 text-xs px-3 py-2 border border-slate-300 rounded-md text-slate-800" />
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2 bg-slate-50">
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>{filtered.length} contractor(s) available</span>
          {filtered.length > 0 && <button type="button" onClick={toggleAll} className="text-blue-600 hover:underline font-medium">{allSelected ? 'Deselect All' : `Select All (${filtered.length})`}</button>}
        </div>
        {filtered.length === 0 ? <div className="py-8 text-center text-xs text-slate-500 bg-white rounded border border-slate-200">No matching contractors found.</div> : filtered.map((v) => {
          const selected = selectedIds.includes(v.id), shared = (req.sharedVendors || []).some((s) => s.vendorId === v.id), quoted = (req.vendorQuotes || []).find((i) => i.vendorId === v.id);
          return (
            <label key={v.id} className={`flex items-center justify-between gap-3 p-3 rounded-lg border cursor-pointer bg-white ${selected ? 'border-blue-500 bg-blue-50/40' : 'border-slate-200 hover:border-slate-300'}`}>
              <div className="flex items-center gap-3 min-w-0"><input type="checkbox" checked={selected} onChange={() => toggleOne(v.id)} className="rounded border-slate-300" /><div className="min-w-0"><div className="text-sm font-medium text-slate-900 truncate flex items-center gap-2"><span>{v.businessName || v.name || 'Contractor'}</span><span className="text-xs px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">{v.city || 'Regional'}</span>{shared && <span className="text-xs px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">Shared</span>}{quoted && <span className="text-xs px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">{formatCurrency(quoted.quotePrice)}</span>}</div><div className="text-xs text-slate-500 truncate">{v.name} • {v.phone || 'No phone'} • {v.specialization || 'General'}</div></div></div>
              <span className="text-xs font-medium text-amber-700 shrink-0">★ {v.rating || '4.8'}</span>
            </label>
          );
        })}
      </div>
      <div className="px-5 py-3 border-t border-slate-200 space-y-2.5 bg-white">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-slate-700">Dispatch Instructions (optional)</span>
          <div className="flex gap-2">
            <button type="button" onClick={() => setNotes('Urgent requirement. Please submit your lowest itemized quote before 6:00 PM today.')} className="text-blue-600 hover:underline">+ Urgent 6 PM</button>
            <button type="button" onClick={() => setNotes('Site inspection required prior to quote finalization.')} className="text-blue-600 hover:underline">+ Site Visit</button>
          </div>
        </div>
        <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes for invited contractors..." className="w-full text-xs px-3 py-2 border border-slate-300 rounded-md" />
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-600">{selectedIds.length} contractor(s) selected</span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md">Cancel</button>
            <button type="button" disabled={busy || selectedIds.length === 0} onClick={dispatch} className="px-4 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md disabled:opacity-50 inline-flex items-center gap-1.5"><Send className="w-3.5 h-3.5" /> {busy ? 'Sending...' : `Invite (${selectedIds.length})`}</button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function VendorQuotesModal({ req, vendors, API_BASE, isAwarding, onAwardQuote, onOpenShare, onGoVendor, onClose }) {
  const [quotes, setQuotes] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!req) return;
    setQuotes(req.vendorQuotes || []);
    setIsLoading(true);
    fetch(`${API_BASE}/api/v1/requests/${req.id}/vendor-quotes`, { headers: getAuthHeaders() })
      .then((r) => r.json()).then((d) => { if (d.success && Array.isArray(d.quotes)) setQuotes(d.quotes); })
      .catch(() => {}).finally(() => setIsLoading(false));
  }, [req, API_BASE]);

  if (!req) return null;
  const minPrice = quotes.length > 0 ? Math.min(...quotes.map((q) => q.quotePrice)) : 0;
  const maxPrice = quotes.length > 0 ? Math.max(...quotes.map((q) => q.quotePrice)) : 0;
  const isAssigned = isProjectAwarded(req);

  return (
    <Modal title={`Vendor Quotations — #${req.requestNumber}`} subtitle={`${req.servicecode} • ${req.city || req.location || 'Site Hub'}`} maxWidth="max-w-3xl" onClose={onClose}>
      <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        {[['Total Quotes', quotes.length, 'text-slate-900'], ['Lowest Bid', quotes.length ? formatCurrency(minPrice) : '—', 'text-emerald-700'], ['Highest Bid', quotes.length ? formatCurrency(maxPrice) : '—', 'text-slate-900'], ['Status', isAssigned ? 'Assigned' : 'Awaiting Award', isAssigned ? 'text-emerald-700' : 'text-amber-700']].map(([l, v, c]) => (
          <div key={l}><span className="text-slate-500 block">{l}</span><strong className={`text-sm font-mono ${c}`}>{v}</strong></div>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto p-5 space-y-3">
        {isLoading ? <div className="py-10 text-center text-xs text-slate-500">Loading vendor quotes...</div> : quotes.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 space-y-3 border border-dashed border-slate-300 rounded-lg"><p>No quotations received yet.</p><button type="button" onClick={() => { onClose(); onOpenShare(req); }} className="px-3 py-1.5 rounded bg-blue-600 text-white font-medium">Share with Vendors Now</button></div>
        ) : quotes.map((q, idx) => (
          <VendorQuoteCard
            key={q.id || idx} quote={q} isAwarding={isAwarding} onGoVendor={onGoVendor} onAward={() => onAwardQuote(q, req)}
            isLowest={q.quotePrice === minPrice} isWon={['accepted', 'assigned'].includes(q.status) || (isAssigned && req.vendorId === q.vendorId)}
            vendor={vendors.find((x) => x.id === q.vendorId) || q.vendor}
          />
        ))}
      </div>
      <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
        <button type="button" onClick={() => { onClose(); onOpenShare(req); }} className="text-xs font-medium text-blue-600 hover:underline">Share with more vendors</button>
        <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md">Close</button>
      </div>
    </Modal>
  );
}

export default function RequestsSection(props) {
  const API_BASE = props.API_BASE || '';
  const {
    requests: propRequests, quotations = [], vendors = [], operationalCities: propCities = [],
    assignedEngineers: propAssignedEngineers, partners = [], siteEngineers = [], currentUserRole, showToastMsg,
    fetchRequests: propFetchRequests, fetchStats, onNavigateTo,
  } = props;

  const engineerOptions = useMemo(() => {
    if (Array.isArray(siteEngineers) && siteEngineers.length > 0) return siteEngineers;
    return partners
      .filter((p) => !isAdventureItem(p))
      .map((p) => ({
        id: p.id,
        name: p.name,
        phone: p.phone || '',
        role: p.badge || p.cityName || p.role || 'Site Engineer',
        source: 'partner',
      }));
  }, [siteEngineers, partners]);

  const notify = (msg, type = 'info') => showToastMsg?.(msg, type);
  const [localRequests, setLocalRequests] = useState([]);
  const [localCities, setLocalCities] = useState([]);
  const requests = propRequests || localRequests;
  const operationalCities = propCities.length > 0 ? propCities : localCities;

  const [cityFilter, setCityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [detailTab, setDetailTab] = useState('overview');
  const [shareModalReq, setShareModalReq] = useState(null);
  const [quotesModalReq, setQuotesModalReq] = useState(null);
  const [isAwarding, setIsAwarding] = useState(false);
  const [photoModal, setPhotoModal] = useState(null);
  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [isSavingCity, setIsSavingCity] = useState(false);
  const [cityForm, setCityForm] = useState({ name: '', state: 'Rajasthan', tagline: '', badge: 'ACTIVE HUB' });
  const [siteAuditModalReq, setSiteAuditModalReq] = useState(null);
  const [siteAuditForm, setSiteAuditForm] = useState({ preferredDate: '', preferredTime: 'Morning (10:00 AM - 01:00 PM)', customTime: '' });
  const [isSavingAudit, setIsSavingAudit] = useState(false);

  const [assignedEngineers, setAssignedEngineers] = useState(() => {
    if (propAssignedEngineers) return propAssignedEngineers;
    try { return JSON.parse(localStorage.getItem('hipro_assigned_engineers') || '{}'); } catch { return {}; }
  });
  useEffect(() => { if (propAssignedEngineers) setAssignedEngineers(propAssignedEngineers); }, [propAssignedEngineers]);
  useEffect(() => {
    if (!selectedRequest) return;
    const fresh = requests.find((r) => r.id === selectedRequest.id);
    if (fresh) setSelectedRequest(fresh);
  }, [requests]);

  const refreshRequests = async (quiet = false) => {
    if (propFetchRequests) return propFetchRequests(quiet);
    if (!quiet) setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/requests`, { headers: getAuthHeaders() });
      const data = await res.json();
      const list = Array.isArray(data?.data) ? data.data : Array.isArray(data?.requests) ? data.requests : [];
      if (data?.success) setLocalRequests([...list].sort((a, b) => new Date(b.created_at || b.createdAt || 0) - new Date(a.created_at || a.createdAt || 0)));
      else if (!quiet && data?.message) notify(data.message, 'error');
    } catch { if (!quiet) notify('Failed to connect to inspection requests server', 'error'); }
    finally { setIsLoading(false); }
  };

  useEffect(() => {
    if (!propRequests) refreshRequests();
    if (!propCities.length) refreshCities();
  }, []);

  const refreshCities = async () => {
    if (props.fetchOperationalCities) return props.fetchOperationalCities();
    try { const res = await fetch(`${API_BASE}/api/v1/cities?all=true`); const d = await res.json(); if (d.success && Array.isArray(d.cities)) setLocalCities(d.cities); } catch { /* silent */ }
  };

  const apiMutate = async (url, options, onSuccess, errorFallback) => {
    try {
      const res = await fetch(`${API_BASE}${url}`, options);
      const data = await res.json();
      if (data.success) {
        onSuccess(data);
        return true;
      }
      notify(data.message || errorFallback, 'error');
      return false;
    } catch {
      notify(errorFallback, 'error');
      return false;
    }
  };

  const handleUpdateStatus = (requestId, status, customMsg = null, extraPayload = {}) => {
    if (status === 'AUDIT_SCHEDULED' && !extraPayload.preferredDate) {
      const target = requests.find((r) => r.id === requestId) || selectedRequest;
      if (target) return openSiteAuditModal(target);
    }
    return apiMutate(`/api/v1/requests/${requestId}/status`, { method: 'PATCH', headers: getAuthHeaders(), body: JSON.stringify({ status, ...extraPayload }) }, () => {
      notify(customMsg || `Status updated to ${status}`, 'success');
      setSelectedRequest((prev) => (prev?.id === requestId ? { ...prev, status, ...extraPayload } : prev));
      refreshRequests(true); fetchStats?.();
    }, 'Failed to update status');
  };

  const AUDIT_TIME_SLOTS = [
    'Morning (09:00 AM - 12:00 PM)',
    'Morning (10:00 AM - 01:00 PM)',
    'Afternoon (12:00 PM - 04:00 PM)',
    'Afternoon (02:00 PM - 05:00 PM)',
    'Evening (04:00 PM - 07:00 PM)',
    'CUSTOM',
  ];

  const openSiteAuditModal = (req) => {
    if (!req) return;
    const rawDate = String(req.preferredDate || '').trim();
    const isoDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : '';
    const existingTime = String(req.preferredTime || '').trim();
    const isPreset = !existingTime || AUDIT_TIME_SLOTS.includes(existingTime);
    setSiteAuditForm({
      preferredDate: isoDate,
      preferredTime: isPreset ? (existingTime || 'Morning (10:00 AM - 01:00 PM)') : 'CUSTOM',
      customTime: isPreset ? '' : existingTime,
    });
    setSiteAuditModalReq(req);
  };

  const handleScheduleSiteAuditSubmit = async (e) => {
    e.preventDefault();
    if (!siteAuditModalReq) return;
    const chosenDate = String(siteAuditForm.preferredDate || '').trim();
    if (!chosenDate) {
      notify('Please select a custom inspection date', 'error');
      return;
    }
    const chosenTime = siteAuditForm.preferredTime === 'CUSTOM'
      ? String(siteAuditForm.customTime || '').trim()
      : String(siteAuditForm.preferredTime || '').trim();
    if (siteAuditForm.preferredTime === 'CUSTOM' && !chosenTime) {
      notify('Please enter a custom time slot', 'error');
      return;
    }
    setIsSavingAudit(true);
    const ok = await handleUpdateStatus(
      siteAuditModalReq.id,
      'AUDIT_SCHEDULED',
      `Physical Site Audit scheduled on ${chosenDate} for #${siteAuditModalReq.requestNumber || siteAuditModalReq.id.slice(0, 8)}`,
      { preferredDate: chosenDate, ...(chosenTime ? { preferredTime: chosenTime } : {}) },
    );
    setIsSavingAudit(false);
    if (ok) setSiteAuditModalReq(null);
  };

  const handleToggleSiteAudit = (req) => {
    const isAudit = isAuditReq(req);
    if (!isAudit) return openSiteAuditModal(req);
    return handleUpdateStatus(req.id, 'ESTIMATING', `Site Audit removed for #${req.requestNumber || req.id.slice(0, 8)}`);
  };

  const handleDeleteRequest = (requestId) => {
    if (!window.confirm('Delete this service request?')) return;
    apiMutate(`/api/v1/requests/${requestId}`, { method: 'DELETE' }, () => {
      notify('Request deleted', 'success');
      if (selectedRequest?.id === requestId) setSelectedRequest(null);
      refreshRequests(true); fetchStats?.();
    }, 'Failed to delete request');
  };

  const handleCreateTestRequest = (cityName = 'Udaipur') => {
    const u = cityName.toLowerCase().includes('udaipur'), city = u ? 'Udaipur' : 'Bhilwara';
    apiMutate('/api/v1/requests', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: u ? 'Dr. Arvind Rathore' : 'Pooja Singhal', customerPhone: u ? '9829012345' : '9414188822',
        servicecode: u ? 'Waterproofing & Leakage' : 'Civil Construction & Masonry', subServiceCode: u ? 'Roof & Terrace Waterproofing' : 'Structural Wall Crack Repair',
        issueDescription: u ? 'Severe rainwater leakage from terrace into master bedroom ceiling. Cracks visible on exterior parapet wall.' : 'Diagonal wall cracks near beam junction on first floor. Need civil engineer audit and repair quotation.',
        urgency: u ? 'HIGH' : 'NORMAL', status: u ? 'SUBMITTED' : 'AUDIT_SCHEDULED', propertyType: u ? 'Residential Villa (3-Storey)' : 'Commercial Complex',
        propertySize: u ? '3,200 sq ft' : '4,500 sq ft', location: `${city}, Rajasthan`,
        addressline: u ? 'Villa #14, Sahelion Ki Bari Road, Fatehpura, Udaipur' : 'Shop 12-14, City Centre Mall, Gandhi Nagar, Bhilwara',
        preferredDate: new Date(Date.now() + 86400000).toISOString().split('T')[0], preferredTime: u ? 'Morning (10:00 AM - 01:00 PM)' : 'Afternoon (02:00 PM - 05:00 PM)',
        damageImages: ['https://ik.imagekit.io/hiproapp/inspections/scaled_17812_1793864757978_D5eu_e1dw.jpg', 'https://ik.imagekit.io/hiproapp/inspections/scaled_17809_1793864761078_v6Ynpc1xp.jpg'],
      }),
    }, () => { notify(`Test inspection request created for ${city}`, 'success'); refreshRequests(true); fetchStats?.(); }, 'Failed to create test request');
  };

  const handleAssignVendorDirect = (requestId, vendorId) => {
    const vendor = vendors.find((v) => v.id === vendorId);
    if (!requestId || !vendor || !window.confirm(`Award this project directly to "${vendor.businessName || vendor.name}"?`)) return;
    apiMutate(`/api/v1/requests/${requestId}/assign-vendor`, {
      method: 'PATCH', headers: getAuthHeaders(),
      body: JSON.stringify({ vendorId, vendorName: vendor.name, quotePrice: 0, assignedVendorId: vendorId, assignedVendorName: vendor.name, assignedQuotePrice: 0, assignedBy: 'Super Admin' }),
    }, () => {
      notify(`Awarded to ${vendor.name}`, 'success');
      setSelectedRequest((prev) => (prev?.id === requestId ? { ...prev, vendorId, assignedVendorName: vendor.name, assignedQuotePrice: 0, status: 'ASSIGNED' } : prev));
      refreshRequests(true);
    }, 'Failed to assign vendor');
  };

  const handleAssignEngineer = async (requestId, engineerId) => {
    if (!requestId || !engineerId) return;
    const targetReq = requests.find((r) => r.id === requestId);
    if (isAdventureItem(targetReq)) {
      notify('Site Engineers do not work in the Adventure category.', 'error');
      return;
    }
    const eng = engineerOptions.find((p) => p.id === engineerId);
    const engineerName = eng?.name || engineerId;
    try {
      const res = await fetch(`${API_BASE}/api/v1/requests/${requestId}/assign`, {
        method: 'PATCH', headers: getAuthHeaders(),
        body: JSON.stringify({
          engineerId: eng?.source === 'staff' ? eng.id : undefined,
          technicianName: engineerName,
          technicianPhone: eng?.phone || '',
          technicianRole: eng?.role || 'Site Engineer',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setAssignedEngineers((prev) => {
          const updated = { ...prev, [requestId]: engineerName };
          try { localStorage.setItem('hipro_assigned_engineers', JSON.stringify(updated)); } catch { /* ignore */ }
          return updated;
        });
        notify(`Site Engineer assigned: ${engineerName}`, 'success');
        setSelectedRequest((p) => (p?.id === requestId ? { ...p, ...(data.data || {}), technicianName: engineerName } : p));
        refreshRequests(true);
      } else {
        notify(data.message || 'Failed to assign Site Engineer', 'error');
      }
    } catch { notify('Failed to assign Site Engineer', 'error'); }
  };

  const openInPurchaser = (lead, req) => {
    onNavigateTo?.('procurement', { lead, request: req });
  };

  const awardVendorFromQuote = async (quote, targetReq = null) => {
    const target = targetReq || quotesModalReq || selectedRequest;
    if (!target) return;
    setIsAwarding(true);
    const vendorName = quote.vendorName || quote.vendor?.businessName || quote.vendor?.name;
    await apiMutate(`/api/v1/requests/${target.id}/assign-vendor`, {
      method: 'PATCH', headers: getAuthHeaders(),
      body: JSON.stringify({ vendorId: quote.vendorId, quoteId: quote.id, quotePrice: quote.quotePrice, vendorName, assignedBy: 'Super Admin' }),
    }, () => {
      notify(`Project #${target.requestNumber} awarded to ${vendorName || 'vendor'} for ${formatCurrency(quote.quotePrice)}`, 'success');
      setQuotesModalReq(null);
      setSelectedRequest((prev) => (prev?.id === target.id ? { ...prev, vendorId: quote.vendorId, assignedVendorName: vendorName, assignedQuotePrice: quote.quotePrice, status: 'ASSIGNED' } : prev));
      refreshRequests(true);
    }, 'Failed to assign project');
    setIsAwarding(false);
  };

  const handleSaveCity = async (e) => {
    e.preventDefault();
    if (!cityForm.name.trim()) return notify('City name is required', 'error');
    setIsSavingCity(true);
    await apiMutate('/api/v1/cities', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cityForm) }, () => {
      notify(`City Hub "${cityForm.name}" added`, 'success'); setCityModalOpen(false); setCityForm({ name: '', state: 'Rajasthan', tagline: '', badge: 'ACTIVE HUB' }); refreshCities();
    }, 'Failed to add city');
    setIsSavingCity(false);
  };

  const goChat = (req) => (props.onOpenChat ? props.onOpenChat(req) : onNavigateTo?.('chat', { request: req }));
  const goBuilder = (req) => (props.onStartQuote ? props.onStartQuote(req) : onNavigateTo?.('builder', { request: req }));
  const goVendorProfile = (v) => (props.onOpenVendorDetail ? props.onOpenVendorDetail(v) : onNavigateTo?.('vendors', { vendor: v }));

  const roleScopedRequests = useMemo(() => (currentUserRole === 'CIVIL_ENGINEER' ? requests.filter((r) => !isAdventureItem(r)) : requests), [requests, currentUserRole]);
  const activeCities = useMemo(() => operationalCities.filter((c) => c.isActive !== false).map((c) => c.name), [operationalCities]);
  const cityFiltered = useMemo(() => (cityFilter === 'ALL' ? roleScopedRequests : roleScopedRequests.filter((r) => {
    const val = r.city || r.location || r.addressline || '';
    return (typeof val === 'string' ? val : val?.name || '').toLowerCase().includes(cityFilter.toLowerCase());
  })), [roleScopedRequests, cityFilter]);

  const statusTabs = useMemo(() => STATUS_TABS.map((t) => ({ ...t, count: cityFiltered.filter(t.match).length })), [cityFiltered]);

  const displayRequests = useMemo(() => {
    const tab = STATUS_TABS.find((t) => t.id === statusFilter) || STATUS_TABS[0];
    const byStatus = cityFiltered.filter(tab.match);
    const q = searchQuery.toLowerCase().trim();
    return !q ? byStatus : byStatus.filter((req) => [req.requestNumber, req.user?.name, req.customerName, req.user?.phoneNumber, req.customerPhone, req.servicecode, req.subServiceCode, req.issueDescription, req.location, req.addressline].some((f) => (f || '').toLowerCase().includes(q)));
  }, [cityFiltered, statusFilter, searchQuery]);

  return (
    <div className="space-y-4" data-role={currentUserRole || undefined}>
      {selectedRequest ? (
        <RequestDetailView currentUserRole={currentUserRole} API_BASE={API_BASE}
          req={selectedRequest} detailTab={detailTab} setDetailTab={setDetailTab} onBack={() => setSelectedRequest(null)}
          quotations={quotations} vendors={vendors} engineerOptions={engineerOptions} assignedEngineers={assignedEngineers}
          isAwarding={isAwarding} onUpdateStatus={handleUpdateStatus} onToggleSiteAudit={handleToggleSiteAudit} onScheduleSiteAudit={openSiteAuditModal}
          onAssignEngineer={handleAssignEngineer} onAwardQuote={awardVendorFromQuote}
          onOpenShare={setShareModalReq} onOpenPurchaser={openInPurchaser} onOpenPhoto={setPhotoModal} onGoChat={goChat} onGoBuilder={goBuilder} onGoVendor={goVendorProfile}
        />
      ) : (
        <>
          <div className="bg-white p-4 rounded-lg border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2"><ClipboardList className="w-4 h-4 text-blue-600" /><span>Inspection Requests</span><span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">{displayRequests.length}</span></h2>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => refreshRequests()} disabled={isLoading} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md"><RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} /> {isLoading ? 'Refreshing...' : 'Refresh'}</button>
              <button type="button" onClick={() => handleCreateTestRequest('Udaipur')} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md"><Plus className="w-3.5 h-3.5" /> Add Test Request</button>
            </div>
          </div>

          <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)} className="text-xs font-medium px-3 py-1.5 bg-white border border-slate-300 rounded-md text-slate-700"><option value="ALL">All Hubs ({requests.length})</option>{activeCities.map((c) => <option key={c} value={c}>{c}</option>)}</select>
                <button type="button" onClick={() => setCityModalOpen(true)} className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Add Hub</button>
              </div>
              <div className="relative w-full md:w-72">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search customer, phone, request #..." className="w-full pl-8 pr-7 py-1.5 text-xs border border-slate-300 rounded-md text-slate-800" />
                {searchQuery && <button type="button" onClick={() => setSearchQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X className="w-3.5 h-3.5" /></button>}
              </div>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {statusTabs.map((st) => (
                <button key={st.id} type="button" onClick={() => setStatusFilter(st.id)} className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap border ${statusFilter === st.id ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>{st.label} ({st.count})</button>
              ))}
            </div>
          </div>

          {isLoading && requests.length === 0 ? (
            <div className="bg-white p-8 rounded-lg border border-slate-200 text-center text-xs text-slate-500">Loading inspection requests...</div>
          ) : displayRequests.length === 0 ? (
            <div className="bg-white p-10 rounded-lg border border-dashed border-slate-300 text-center space-y-3">
              <p className="text-sm font-medium text-slate-700">No inspection requests found</p>
              <div className="flex items-center justify-center gap-2">
                {(cityFilter !== 'ALL' || statusFilter !== 'ALL' || searchQuery) && <button type="button" onClick={() => { setCityFilter('ALL'); setStatusFilter('ALL'); setSearchQuery(''); }} className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-md">Clear Filters</button>}
                <button type="button" onClick={() => refreshRequests()} className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 rounded-md">Sync Database</button>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-3">Request</th><th className="py-2.5 px-3">Customer</th><th className="py-2.5 px-3">Service & Location</th>
                    <th className="py-2.5 px-3">1. Site Engineer</th><th className="py-2.5 px-3">2–4. Requirement → Purchaser → Vendor</th><th className="py-2.5 px-3">Status</th><th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {displayRequests.map((req) => {
                    const media = getMediaList(req), isPaid = isPaidBookingReq(req), isAudit = isAuditReq(req);
                    const custName = req.user?.name || req.customerName || 'Customer', custPhone = req.user?.phoneNumber || req.customerPhone || '';
                    const pipe = getInspectionStage(req);
                    const engineer = assignedEngineers[req.id] || pipe.engineer || req.technicianName || '';
                    return (
                      <tr key={req.id} onClick={() => { setSelectedRequest(req); setDetailTab('overview'); }} className="hover:bg-slate-50 align-top cursor-pointer transition-colors">
                        <td className="py-3 px-3 whitespace-nowrap">
                          <button type="button" onClick={(e) => { e.stopPropagation(); setSelectedRequest(req); setDetailTab('overview'); }} className="font-mono font-semibold text-blue-600 hover:underline">{req.requestNumber}</button>
                          <div className="text-slate-500 mt-0.5">{req.urgency || 'NORMAL'}</div>
                          {media.length > 0 && <button type="button" onClick={(e) => { e.stopPropagation(); setPhotoModal({ photos: media, index: 0, title: `${req.requestNumber} Evidence` }); }} className="mt-1 inline-flex items-center gap-1 text-blue-600 hover:underline"><Camera className="w-3 h-3" /> {media.length} media</button>}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium text-slate-900">{custName}</div>
                          {custPhone && <a href={`tel:${custPhone}`} onClick={(e) => e.stopPropagation()} className="text-slate-600 hover:text-blue-600 font-mono block">{custPhone}</a>}
                          <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-xs ${isPaid ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{isPaid ? 'Paid Visit' : 'Lead'}</span>
                        </td>
                        <td className="py-3 px-3 max-w-xs">
                          <div className="font-medium text-slate-900">{req.servicecode}</div>
                          <div className="text-slate-500 truncate">{req.city || req.location || req.addressline || '—'}</div>
                          <div className="text-slate-500 line-clamp-1">{req.issueDescription || ''}</div>
                        </td>
                        <td className="py-3 px-3 space-y-1.5 min-w-[170px]" onClick={(e) => e.stopPropagation()}>
                          {engineer && (
                            <div className="text-blue-800 font-semibold flex items-center gap-1">
                              <HardHat className="w-3.5 h-3.5 shrink-0 text-blue-600" />
                              <span className="truncate">{engineer}</span>
                            </div>
                          )}
                          {!isAdventureItem(req) && (
                            <select value="" onChange={(e) => e.target.value && handleAssignEngineer(req.id, e.target.value)} className={`w-full text-xs px-2 py-1 rounded border ${engineer ? 'bg-white border-slate-200 text-slate-600' : 'bg-amber-50 border-amber-300 text-amber-900 font-medium'}`}>
                              <option value="">{engineer ? 'Reassign engineer...' : '-- Assign Site Engineer --'}</option>
                              {engineerOptions.filter((p) => !isAdventureItem(p)).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.role || 'Site Engineer'})</option>)}
                            </select>
                          )}
                        </td>
                        <td className="py-3 px-3 space-y-1.5 min-w-[200px]" onClick={(e) => e.stopPropagation()}>
                          <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${pipe.cls}`}>{pipe.label}</span>
                          <div>
                            {pipe.hasRequirement ? (
                              <button type="button" onClick={() => openInPurchaser(pipe.lead, req)} className="text-xs font-semibold text-cyan-700 hover:underline">
                                Purchaser Desk ({pipe.matCount}M / {pipe.labCount}L) →
                              </button>
                            ) : (
                              <button type="button" onClick={() => goBuilder(req)} className="text-xs text-blue-600 hover:underline font-medium">
                                {engineer ? 'Submit Requirement →' : 'Assign Engineer first'}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap space-y-1" onClick={(e) => e.stopPropagation()}>
                          <select value={req.status} onChange={(e) => handleUpdateStatus(req.id, e.target.value)} className={`text-xs font-medium px-2 py-1 rounded border ${getStatusBadge(req.status)}`}>{STATUS_OPTIONS.map((st) => <option key={st} value={st}>{st}</option>)}</select>
                          <div className="flex items-center gap-2">
                            <button type="button" onClick={() => handleToggleSiteAudit(req)} className={`text-xs ${isAudit ? 'text-amber-700 font-medium' : 'text-slate-500 hover:text-slate-700'}`}>{isAudit ? 'Audit: Required' : 'Require Audit'}</button>
                            {isAudit && (
                              <button type="button" onClick={() => openSiteAuditModal(req)} className="text-[11px] text-blue-600 hover:underline font-medium">
                                {req.preferredDate || 'Set Date'}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1">
                            <button type="button" onClick={() => { setSelectedRequest(req); setDetailTab('overview'); }} title="Details" className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"><Eye className="w-3.5 h-3.5" /></button>
                            <button type="button" onClick={() => goChat(req)} title="Chat" className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"><MessageCircle className="w-3.5 h-3.5" /></button>
                            <button type="button" onClick={() => goBuilder(req)} title="Build Quote" className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded"><Calculator className="w-3.5 h-3.5" /></button>
                            <button type="button" onClick={() => handleDeleteRequest(req.id)} title="Delete" className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded"><Trash2 className="w-3.5 h-3.5" /></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <ShareVendorsModal req={shareModalReq} vendors={vendors} activeCities={activeCities} operationalCities={operationalCities} API_BASE={API_BASE} notify={notify} onShared={() => refreshRequests(true)} onClose={() => setShareModalReq(null)} />
      <VendorQuotesModal req={quotesModalReq} vendors={vendors} API_BASE={API_BASE} isAwarding={isAwarding} onAwardQuote={awardVendorFromQuote} onOpenShare={setShareModalReq} onGoVendor={goVendorProfile} onClose={() => setQuotesModalReq(null)} />

      {photoModal && (
        <Modal title={photoModal.title} maxWidth="max-w-3xl" onClose={() => setPhotoModal(null)}>
          <div className="p-4 space-y-3 overflow-y-auto">
            <div className="w-full h-80 bg-slate-950 rounded flex items-center justify-center overflow-hidden">
              {isVideoMedia(photoModal.photos[photoModal.index]) ? <video key={photoModal.photos[photoModal.index]} src={photoModal.photos[photoModal.index]} controls autoPlay className="max-w-full max-h-full" /> : <img src={photoModal.photos[photoModal.index]} alt="Evidence" className="max-w-full max-h-full object-contain" />}
            </div>
            <div className="flex gap-2 overflow-x-auto">
              {photoModal.photos.map((p, i) => (
                <button key={i} type="button" onClick={() => setPhotoModal({ ...photoModal, index: i })} className={`w-14 h-14 rounded overflow-hidden border-2 shrink-0 ${photoModal.index === i ? 'border-blue-600' : 'border-slate-200'}`}>
                  {isVideoMedia(p) ? <div className="w-full h-full bg-slate-900 text-white flex items-center justify-center"><Video className="w-4 h-4" /></div> : <img src={p} alt="Thumb" className="w-full h-full object-cover" />}
                </button>
              ))}
            </div>
          </div>
        </Modal>
      )}

      {siteAuditModalReq && (
        <Modal
          title="Schedule Physical Site Audit"
          subtitle={`Request #${siteAuditModalReq.requestNumber || siteAuditModalReq.id?.slice(0, 8)} • ${siteAuditModalReq.servicecode || 'Inspection'}`}
          maxWidth="max-w-md"
          onClose={() => setSiteAuditModalReq(null)}
        >
          <form onSubmit={handleScheduleSiteAuditSubmit} className="p-5 space-y-4 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-1">
              <div className="font-medium text-slate-900">{siteAuditModalReq.user?.name || siteAuditModalReq.customerName || 'Customer'}</div>
              <div className="text-slate-600">{siteAuditModalReq.addressline || siteAuditModalReq.location || 'Address not provided'}</div>
              <div className="text-slate-500">Customer Preferred Slot: <span className="font-medium text-slate-700">{siteAuditModalReq.preferredDate || 'Flexible'} {siteAuditModalReq.preferredTime || ''}</span></div>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Inspection Date *</label>
              <input
                type="date"
                required
                min={new Date().toISOString().split('T')[0]}
                value={siteAuditForm.preferredDate}
                onChange={(e) => setSiteAuditForm((p) => ({ ...p, preferredDate: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-md text-slate-800 bg-white"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Inspection Time Slot</label>
              <select
                value={siteAuditForm.preferredTime}
                onChange={(e) => setSiteAuditForm((p) => ({ ...p, preferredTime: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-md text-slate-800 bg-white"
              >
                {AUDIT_TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>{slot === 'CUSTOM' ? 'Custom Time Slot...' : slot}</option>
                ))}
              </select>
            </div>
            {siteAuditForm.preferredTime === 'CUSTOM' && (
              <div>
                <label className="block font-medium text-slate-700 mb-1">Custom Time Window *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 11:30 AM - 01:00 PM"
                  value={siteAuditForm.customTime}
                  onChange={(e) => setSiteAuditForm((p) => ({ ...p, customTime: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md text-slate-800 bg-white"
                />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onClick={() => setSiteAuditModalReq(null)} className="px-3 py-1.5 text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md font-medium">Cancel</button>
              <button type="submit" disabled={isSavingAudit} className="inline-flex items-center gap-1.5 px-4 py-1.5 text-white bg-blue-600 hover:bg-blue-700 rounded-md font-medium disabled:opacity-50">
                <Calendar className="w-3.5 h-3.5" /> {isSavingAudit ? 'Scheduling...' : 'Confirm Audit Date'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {cityModalOpen && (
        <Modal title="Add Operational Hub" maxWidth="max-w-md" onClose={() => setCityModalOpen(false)}>
          <form onSubmit={handleSaveCity} className="p-5 space-y-3 text-xs">
            <div><label className="block font-medium text-slate-700 mb-1">City Name *</label><input type="text" required value={cityForm.name} onChange={(e) => setCityForm({ ...cityForm, name: e.target.value })} placeholder="e.g. Jodhpur, Kota" className="w-full px-3 py-2 border border-slate-300 rounded-md" /></div>
            <div><label className="block font-medium text-slate-700 mb-1">State / Region *</label><input type="text" required value={cityForm.state} onChange={(e) => setCityForm({ ...cityForm, state: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md" /></div>
            <div><label className="block font-medium text-slate-700 mb-1">Tagline</label><input type="text" value={cityForm.tagline} onChange={(e) => setCityForm({ ...cityForm, tagline: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md" /></div>
            <div><label className="block font-medium text-slate-700 mb-1">Badge</label><select value={cityForm.badge} onChange={(e) => setCityForm({ ...cityForm, badge: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">{['ACTIVE HUB', 'HEADQUARTERS', 'METRO HUB', 'EXPANDING', 'POPULAR'].map((b) => <option key={b} value={b}>{b}</option>)}</select></div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200"><button type="button" onClick={() => setCityModalOpen(false)} className="px-3 py-1.5 text-slate-700 bg-slate-100 rounded-md font-medium">Cancel</button><button type="submit" disabled={isSavingCity} className="px-4 py-1.5 text-white bg-blue-600 hover:bg-blue-700 rounded-md font-medium disabled:opacity-50">{isSavingCity ? 'Saving...' : 'Save Hub'}</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
