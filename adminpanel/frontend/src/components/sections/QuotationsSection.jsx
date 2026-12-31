import {DraftInbox} from '../purchaser/QuoteDrafts.jsx';
import React, { useState, useEffect } from 'react';
import {
  Calculator,
  Check,
  CheckCircle2,
  Eye,
  MessageCircle,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  X
} from 'lucide-react';

const STATUS_BADGES = {
  ACCEPTED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ASSIGNED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-red-50 text-red-700 border-red-200',
  ESTIMATING: 'bg-amber-50 text-amber-700 border-amber-200',
  AUDIT_SCHEDULED: 'bg-amber-50 text-amber-700 border-amber-200',
  SITE_AUDIT: 'bg-amber-50 text-amber-700 border-amber-200',
  QUOTED: 'bg-blue-50 text-blue-700 border-blue-200',
  QUOTE_REQUESTED: 'bg-blue-50 text-blue-700 border-blue-200',
  IN_PROGRESS: 'bg-blue-50 text-blue-700 border-blue-200',
  SUBMITTED: 'bg-blue-50 text-blue-700 border-blue-200'
};

function getStatusBadgeClass(status) {
  return STATUS_BADGES[(status || '').toUpperCase()] || 'bg-slate-100 text-slate-700 border-slate-200';
}

function getAuthHeaders() {
  const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function getQuotePaidAmount(quote) {
  if (!quote) return 0;
  const direct = Number(quote.paidAmount ?? quote.onlinePaidAmount ?? 0);
  if (Number.isFinite(direct) && direct > 0) return Math.round(direct);
  const ps = String(quote.paymentStatus || '').toUpperCase();
  if (ps === 'PAID' || ps === 'PARTIAL' || ps === 'COMPLETED') {
    return getQuoteAdvanceAmount(quote);
  }
  return 0;
}

function getQuoteAdvanceAmount(quote) {
  if (!quote) return 0;
  const pct = quote.advancePercentage || 50;
  return Math.round(quote.advanceAmount || (quote.grandtotal || 0) * (pct / 100));
}

function isRequestAwarded(req) {
  if (!req) return false;
  const hasAssigned = (req.status || '').toUpperCase() === 'ASSIGNED';
  const hasAccepted = Array.isArray(req.vendorQuotes) && req.vendorQuotes.some(q => q.status === 'accepted' || q.status === 'assigned');
  const hasPrice = req.assignedQuotePrice !== null && req.assignedQuotePrice !== undefined && Number(req.assignedQuotePrice) > 0;
  return hasAssigned && (hasAccepted || hasPrice || (Boolean(req.vendorId) && (!req.vendorQuotes || req.vendorQuotes.length === 0)));
}

function formatINR(value) {
  return `₹${(value || 0).toLocaleString('en-IN')}`;
}

function CustomerQuoteModal({
  quote,
  isEditingAdvance,
  advanceInput,
  savingAdvance,
  onToggleEditAdvance,
  onChangeAdvanceInput,
  onSaveAdvance,
  onOpenChat,
  onClose
}) {
  if (!quote) return null;
  const lineItems = Array.isArray(quote.lineItem) ? quote.lineItem : [];
  const advanceAmt = getQuoteAdvanceAmount(quote);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-slate-200 max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Receipt className="w-4 h-4 text-blue-600" />
            <span>Official Quotation {quote.quoteNumber}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { onClose(); onOpenChat(quote); }}
              className="px-3 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg inline-flex items-center gap-1"
            >
              <MessageCircle className="w-3.5 h-3.5" /> Chat
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg inline-flex items-center gap-1"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
            <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700 rounded-lg" aria-label="Close modal">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-700">
          <div className="flex flex-wrap justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">HIND BUILDING SOLUTIONS</h3>
              <p className="text-slate-500">Technical Waterproofing, Surface Repair & Restoration</p>
            </div>
            <div className="text-right">
              <div className="font-mono font-semibold text-sm text-blue-600">{quote.quoteNumber}</div>
              <div className="text-slate-500">Date: {quote.created_at ? new Date(quote.created_at).toLocaleDateString('en-IN') : '—'}</div>
              <div className="text-slate-500">Ref: {quote.request?.requestNumber || 'N/A'}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
            <div>
              <div className="font-semibold text-slate-900 mb-1">Customer Information</div>
              <div>{quote.request?.user?.name || 'Customer'}</div>
              <div>Phone: {quote.request?.user?.phoneNumber || 'N/A'}</div>
              <div>Property: {quote.request?.propertyType || 'House'} ({quote.request?.propertySize || 'Standard'})</div>
            </div>
            <div>
              <div className="font-semibold text-slate-900 mb-1">Service Scope</div>
              <div>{quote.request?.servicecode || 'Repair Work'}</div>
              <div>Address: {quote.request?.addressline || 'Main Residence'}</div>
              <div>Timeline: <strong>{quote.estimatedTimeline || '1-2 Working Days'}</strong></div>
            </div>
          </div>

          <table className="w-full text-left border-collapse border border-slate-200">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-2 w-8">#</th>
                <th className="p-2">Scope & Specification</th>
                <th className="p-2 w-14">Qty</th>
                <th className="p-2 w-20">Unit</th>
                <th className="p-2 w-24 text-right">Rate (₹)</th>
                <th className="p-2 w-24 text-right">Amount (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {lineItems.map((li, idx) => {
                const rowAmt = (parseFloat(li.qty) || 0) * (parseFloat(li.rate) || 0);
                return (
                  <tr key={idx}>
                    <td className="p-2 text-slate-500">{idx + 1}</td>
                    <td className="p-2 text-slate-800">{li.item || li.description}</td>
                    <td className="p-2">{li.qty}</td>
                    <td className="p-2">{li.unit || 'Unit'}</td>
                    <td className="p-2 text-right font-mono">{formatINR(li.rate)}</td>
                    <td className="p-2 text-right font-mono font-medium text-slate-900">{formatINR(rowAmt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="flex justify-end">
            <div className="w-72 space-y-1.5 border-t border-slate-200 pt-3">
              <div className="flex justify-between text-slate-500">
                <span>Material Cost:</span>
                <span className="font-mono">{formatINR(quote.materialCost)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Labor & Application:</span>
                <span className="font-mono">{formatINR(quote.laborCost)}</span>
              </div>
              <div className="flex justify-between font-medium text-slate-800">
                <span>Subtotal:</span>
                <span className="font-mono">{formatINR(quote.subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>GST ({quote.taxRate || 18}%):</span>
                <span className="font-mono">{formatINR(quote.taxGST)}</span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-slate-900 border-t border-slate-300 pt-1.5 font-mono">
                <span>Grand Total:</span>
                <span>{formatINR(quote.grandtotal)}</span>
              </div>

              <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded-lg space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-blue-900">Advance Required</div>
                    <div className="text-sm font-mono font-semibold text-blue-700">
                      {formatINR(advanceAmt)} ({quote.advancePercentage || 50}%)
                    </div>
                    {getQuotePaidAmount(quote) > 0 && (
                      <div className="mt-1 text-xs font-mono font-semibold text-emerald-700">
                        Paid: {formatINR(getQuotePaidAmount(quote))} • Balance: {formatINR(Math.max(0, (quote.grandtotal || 0) - getQuotePaidAmount(quote)))}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleEditAdvance(advanceAmt)}
                    className="px-2.5 py-1 text-xs font-medium text-blue-700 bg-white border border-blue-200 rounded-md hover:bg-blue-100"
                  >
                    {isEditingAdvance ? 'Cancel' : 'Adjust Advance'}
                  </button>
                </div>

                {isEditingAdvance && (
                  <div className="flex items-center gap-2 pt-2 border-t border-blue-200">
                    <input
                      type="number"
                      value={advanceInput}
                      onChange={(e) => onChangeAdvanceInput(e.target.value)}
                      placeholder="e.g. 3000"
                      className="w-full px-2.5 py-1 text-xs font-mono bg-white border border-blue-300 rounded-md"
                    />
                    <button
                      type="button"
                      disabled={savingAdvance}
                      onClick={() => onSaveAdvance(quote.id, advanceInput)}
                      className="px-3 py-1 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md disabled:opacity-50"
                    >
                      {savingAdvance ? 'Saving...' : 'Save'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 space-y-1">
            <div><strong>Specifications:</strong> {quote.service_scope || 'Standard Engineering Specifications'}</div>
            <div><strong>Commercial Terms:</strong> {quote.termsAndConditions || 'Standard payment terms apply.'}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function VendorCompareModal({
  request,
  quotes,
  vendors,
  loading,
  assigningQuoteId,
  onAward,
  onClose
}) {
  if (!request) return null;
  const minPrice = quotes.length > 0 ? Math.min(...quotes.map(item => item.quotePrice || 0)) : 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Vendor Quotations — #{request.requestNumber}</h3>
            <p className="text-xs text-slate-500">{request.servicecode} • {request.city || request.location || 'Site Hub'}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700 rounded-lg" aria-label="Close modal">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1">
          {loading ? (
            <div className="py-10 text-center text-xs text-slate-500">
              <RefreshCw className="w-6 h-6 text-blue-600 animate-spin mx-auto mb-2" />
              Loading vendor quotes...
            </div>
          ) : quotes.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
              No vendor quotations received yet for this request.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Contractor</th>
                  <th className="py-2.5 px-3 font-semibold">Timeline</th>
                  <th className="py-2.5 px-3 font-semibold">Notes</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Bid (₹)</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {quotes.map((q, idx) => {
                  const isLowest = (q.quotePrice || 0) === minPrice;
                  const isAssigned = q.status === 'accepted' || q.status === 'assigned' || (isRequestAwarded(request) && request.vendorId === q.vendorId);
                  const matchedVendor = vendors.find(v => v.id === q.vendorId) || q.vendor;
                  return (
                    <tr key={q.id || idx} className={isAssigned ? 'bg-emerald-50' : ''}>
                      <td className="py-3 px-3">
                        <div className="font-medium text-slate-900">{q.vendorBusiness || q.vendorName || matchedVendor?.businessName || 'Vendor'}</div>
                        <div className="text-slate-500">{matchedVendor?.phone || 'N/A'}{isLowest ? ' • Lowest Bid' : ''}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-700">{q.estimatedTimeline || '1-2 Days'}</td>
                      <td className="py-3 px-3 text-slate-600 max-w-xs truncate" title={q.notes || ''}>{q.notes || 'Standard proposal'}</td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 text-sm">{formatINR(q.quotePrice)}</td>
                      <td className="py-3 px-3 text-right">
                        {isAssigned ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-100 rounded-md">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Assigned
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={Boolean(assigningQuoteId)}
                            onClick={() => onAward(q)}
                            className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50"
                          >
                            {assigningQuoteId === (q.id || q.vendorId) ? 'Awarding...' : 'Award Project'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button type="button" onClick={onClose} className="px-4 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default function QuotationsSection(props) {
  const API_BASE = props.API_BASE || '';
  const quotations = Array.isArray(props.quotations) ? props.quotations : [];
  const requests = Array.isArray(props.requests) ? props.requests : [];
  const vendors = Array.isArray(props.vendors) ? props.vendors : [];
  const { currentUserRole, showToastMsg, fetchQuotations, fetchRequests, fetchStats, onNavigateTo } = props;

  const [deskTab, setDeskTab] = useState('customer');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [vendorQuotes, setVendorQuotes] = useState(Array.isArray(props.vendorQuotesHistory) ? props.vendorQuotesHistory : []);
  const [loadingVendorQuotes, setLoadingVendorQuotes] = useState(false);

  const [activeQuote, setActiveQuote] = useState(null);
  const [isEditingAdvance, setIsEditingAdvance] = useState(false);
  const [advanceInput, setAdvanceInput] = useState('');
  const [savingAdvance, setSavingAdvance] = useState(false);

  const [compareRequest, setCompareRequest] = useState(null);
  const [compareQuotes, setCompareQuotes] = useState([]);
  const [loadingCompare, setLoadingCompare] = useState(false);
  const [assigningQuoteId, setAssigningQuoteId] = useState(null);

  const notify = (message, type = 'info') => showToastMsg?.(message, type);

  useEffect(() => {
    if (Array.isArray(props.vendorQuotesHistory)) {
      setVendorQuotes(props.vendorQuotesHistory);
    }
  }, [props.vendorQuotesHistory]);

  const fetchVendorQuotesHistory = async () => {
    setLoadingVendorQuotes(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/vendors/quotes`, { headers: getAuthHeaders() });
      const data = await res.json();
      if (data.success && Array.isArray(data.quotes)) {
        setVendorQuotes(data.quotes);
      }
    } catch (err) {
      console.error('Failed to fetch vendor quotes:', err);
    } finally {
      setLoadingVendorQuotes(false);
    }
  };

  useEffect(() => {
    if (!Array.isArray(props.vendorQuotesHistory)) {
      fetchVendorQuotesHistory();
    }
  }, [API_BASE]);

  const handleQuoteDecision = async (quoteId, decision) => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/quotations/${quoteId}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision })
      });
      const data = await res.json();
      if (data.success) {
        notify(`Quotation marked as ${decision}`, 'success');
        if (activeQuote?.id === quoteId) {
          setActiveQuote(prev => (prev ? { ...prev, status: decision } : prev));
        }
        fetchQuotations?.();
        fetchRequests?.();
        fetchStats?.();
      } else {
        notify(data.message || 'Failed to update decision', 'error');
      }
    } catch (err) {
      notify('Failed to update decision', 'error');
    }
  };

  const handleDeleteQuotation = async (quoteId) => {
    if (!window.confirm('Delete this quotation?')) return;
    try {
      const res = await fetch(`${API_BASE}/api/v1/quotations/${quoteId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        notify('Quotation deleted', 'success');
        if (activeQuote?.id === quoteId) setActiveQuote(null);
        fetchQuotations?.();
        fetchStats?.();
      } else {
        notify(data.message || 'Failed to delete quotation', 'error');
      }
    } catch (err) {
      notify('Failed to delete quotation', 'error');
    }
  };

  const handleUpdateQuotationAdvance = async (quoteId, newAmt) => {
    const parsedAmt = parseFloat(newAmt);
    if (isNaN(parsedAmt) || parsedAmt <= 0) {
      notify('Please enter a valid advance amount in ₹', 'error');
      return;
    }
    setSavingAdvance(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/quotations/${quoteId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ advanceAmount: parsedAmt })
      });
      const data = await res.json();
      if (data.success) {
        notify(`Advance adjusted to ₹${Math.round(parsedAmt).toLocaleString('en-IN')}`, 'success');
        setActiveQuote(data.data || activeQuote);
        setIsEditingAdvance(false);
        fetchQuotations?.();
        fetchRequests?.();
        fetchStats?.();
      } else {
        notify(data.message || 'Failed to update advance', 'error');
      }
    } catch (err) {
      notify('Error updating quotation advance', 'error');
    } finally {
      setSavingAdvance(false);
    }
  };

  const handleOpenVendorQuotesModal = async (req) => {
    setCompareRequest(req);
    setCompareQuotes(req.vendorQuotes || []);
    setLoadingCompare(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/requests/${req.id}/vendor-quotes`, { headers: getAuthHeaders() });
      const data = await res.json();
      if (data.success && Array.isArray(data.quotes)) {
        setCompareQuotes(data.quotes);
      }
    } catch (err) {
      console.error('Failed to load vendor quotes:', err);
    } finally {
      setLoadingCompare(false);
    }
  };

  const handleAssignVendorFromQuote = async (quote) => {
    if (!compareRequest) return;
    setAssigningQuoteId(quote.id || quote.vendorId);
    try {
      const res = await fetch(`${API_BASE}/api/v1/requests/${compareRequest.id}/assign-vendor`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          vendorId: quote.vendorId,
          quoteId: quote.id,
          quotePrice: quote.quotePrice,
          vendorName: quote.vendorName || quote.vendor?.businessName || quote.vendor?.name,
          assignedBy: currentUserRole || 'Super Admin'
        })
      });
      const data = await res.json();
      if (data.success) {
        const vendorLabel = quote.vendorName || quote.vendor?.businessName || 'vendor';
        notify(`Project #${compareRequest.requestNumber} awarded to ${vendorLabel} for ${formatINR(quote.quotePrice)}!`, 'success');
        setCompareRequest(null);
        setCompareQuotes([]);
        await fetchRequests?.();
        fetchStats?.();
        fetchVendorQuotesHistory();
      } else {
        notify(data.message || 'Failed to assign project', 'error');
      }
    } catch (err) {
      notify('Network error while assigning project', 'error');
    } finally {
      setAssigningQuoteId(null);
    }
  };

  const handleOpenChat = (quote) => {
    if (typeof props.onOpenChat === 'function') {
      props.onOpenChat(quote);
      return;
    }
    onNavigateTo?.('chat');
  };

  const pendingCount = quotations.filter(q => q.status !== 'ACCEPTED' && q.status !== 'REJECTED').length;
  const acceptedCount = quotations.filter(q => q.status === 'ACCEPTED').length;
  const rejectedCount = quotations.filter(q => q.status === 'REJECTED').length;
  const normalizedSearch = (searchQuery || props.globalSearch || '').toLowerCase().trim();

  const filteredQuotes = quotations.filter(q => {
    if (filterStatus === 'PENDING' && (q.status === 'ACCEPTED' || q.status === 'REJECTED')) return false;
    if (filterStatus === 'ACCEPTED' && q.status !== 'ACCEPTED') return false;
    if (filterStatus === 'REJECTED' && q.status !== 'REJECTED') return false;
    if (!normalizedSearch) return true;
    const fields = [q.quoteNumber, q.request?.user?.name, q.request?.user?.phoneNumber, q.request?.requestNumber, q.request?.servicecode];
    return fields.some(val => (val || '').toLowerCase().includes(normalizedSearch));
  });

  const lowestVendorBid = vendorQuotes.length > 0 ? Math.min(...vendorQuotes.map(q => q.quotePrice || 0)) : 0;
  const totalVendorValue = vendorQuotes.reduce((sum, q) => sum + (q.quotePrice || 0), 0);
  const activeContractorsCount = new Set(vendorQuotes.map(q => q.vendorId).filter(Boolean)).size;

  const filterOptions = [
    { id: 'ALL', label: 'All', count: quotations.length },
    { id: 'PENDING', label: 'Pending', count: pendingCount },
    { id: 'ACCEPTED', label: 'Accepted', count: acceptedCount },
    { id: 'REJECTED', label: 'Rejected', count: rejectedCount }
  ];

  return (
    <div className="space-y-4">
      {['ADMIN','SUPER_ADMIN'].includes(currentUserRole)&&<DraftInbox base={API_BASE} refresh={fetchQuotations}/>}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">Quotations</h2>

        <div className="flex flex-wrap items-center gap-2">
          <div className="bg-slate-100 p-1 rounded-lg flex items-center gap-1">
            <button
              type="button"
              onClick={() => setDeskTab('customer')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium ${deskTab === 'customer' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
            >
              Customer Quotes ({quotations.length})
            </button>
            <button
              type="button"
              onClick={() => setDeskTab('vendor')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 ${deskTab === 'vendor' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:text-slate-900'}`}
            >
              <Tag className="w-3.5 h-3.5" />
              <span>Vendor Bids ({vendorQuotes.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTo?.('builder')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>New Quote</span>
          </button>
        </div>
      </div>

      {deskTab === 'customer' && (
        <div className="space-y-4">
          <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {filterOptions.map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilterStatus(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium ${filterStatus === opt.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
                >
                  {opt.label} ({opt.count})
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search quote #, client, phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-8 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              {searchQuery && (
                <button type="button" onClick={() => setSearchQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600" aria-label="Clear search">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="py-3 px-4 font-semibold">Quote #</th>
                  <th className="py-3 px-4 font-semibold">Client</th>
                  <th className="py-3 px-4 font-semibold">Service & Scope</th>
                  <th className="py-3 px-4 font-semibold text-right">Total / Advance</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredQuotes.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-10 text-center text-slate-500">
                      <Receipt className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="text-sm font-medium text-slate-700">No quotations found</p>
                      <p className="text-xs text-slate-400">Adjust your status filter or search query.</p>
                    </td>
                  </tr>
                ) : (
                  filteredQuotes.map(q => {
                    const lineItemsCount = Array.isArray(q.lineItem) ? q.lineItem.length : 0;
                    const advanceAmt = getQuoteAdvanceAmount(q);
                    return (
                      <tr
                        key={q.id}
                        onClick={() => { setActiveQuote(q); setIsEditingAdvance(false); setAdvanceInput(String(advanceAmt)); }}
                        className="hover:bg-slate-50 cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-4 align-top">
                          <div className="font-mono font-semibold text-blue-600">{q.quoteNumber}</div>
                          <div className="font-mono text-slate-500">{q.request?.requestNumber || '—'}</div>
                        </td>
                        <td className="py-3 px-4 align-top">
                          <div className="font-medium text-slate-900">{q.request?.user?.name || 'Customer'}</div>
                          <div className="font-mono text-slate-500">{q.request?.user?.phoneNumber || 'N/A'}</div>
                        </td>
                        <td className="py-3 px-4 align-top">
                          <div className="font-medium text-slate-800">{q.request?.servicecode || 'Repair Quotation'}</div>
                          <div className="text-slate-500">{q.estimatedTimeline || '1-2 Days'} • {lineItemsCount} items</div>
                        </td>
                        <td className="py-3 px-4 align-top text-right font-mono">
                          <div className="font-semibold text-slate-900 text-sm">{formatINR(q.grandtotal)}</div>
                          <div className="text-slate-600 text-[11.5px]">
                            Adv: {formatINR(advanceAmt)} ({q.advancePercentage || 50}%)
                          </div>
                          {getQuotePaidAmount(q) > 0 ? (
                            <div className="text-[10.5px] font-semibold text-emerald-700 mt-0.5">
                              Paid: {formatINR(getQuotePaidAmount(q))}{q.grandtotal > getQuotePaidAmount(q) ? ` • Bal: ${formatINR(q.grandtotal - getQuotePaidAmount(q))}` : ''}
                            </div>
                          ) : (
                            <div className="text-[10.5px] font-medium text-amber-700 mt-0.5">Advance Unpaid</div>
                          )}
                        </td>
                        <td className="py-3 px-4 align-top space-y-1">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatusBadgeClass(q.status)}`}>
                            {String(q.status || '').toUpperCase() === 'ACCEPTED' ? 'Customer Accepted' : (q.status || 'PENDING')}
                          </span>
                        </td>
                        <td className="py-3 px-4 align-top text-right whitespace-nowrap space-x-1.5" onClick={(e) => e.stopPropagation()}>
                          <button type="button" onClick={() => { setActiveQuote(q); setIsEditingAdvance(false); setAdvanceInput(String(advanceAmt)); }} className="px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md inline-flex items-center gap-1">
                            <Eye className="w-3.5 h-3.5" /> Details
                          </button>
                          <button type="button" onClick={() => handleOpenChat(q)} className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md inline-flex items-center gap-1">
                            <MessageCircle className="w-3.5 h-3.5" /> Chat
                          </button>
                          {q.status !== 'ACCEPTED' && (
                            <button type="button" onClick={() => handleQuoteDecision(q.id, 'ACCEPTED')} className="px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md inline-flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" /> Accept
                            </button>
                          )}
                          {q.status !== 'REJECTED' && (
                            <button type="button" onClick={() => handleQuoteDecision(q.id, 'REJECTED')} className="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md inline-flex items-center gap-1">
                              <X className="w-3.5 h-3.5" /> Reject
                            </button>
                          )}
                          <button type="button" onClick={() => handleDeleteQuotation(q.id)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md inline-flex align-middle" title="Delete quotation">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {deskTab === 'vendor' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 bg-white rounded-xl border border-slate-200">
              <span className="text-xs font-medium text-slate-500 block">Total Vendor Quotes</span>
              <span className="text-lg font-mono font-semibold text-slate-900">{vendorQuotes.length}</span>
            </div>
            <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-200">
              <span className="text-xs font-medium text-emerald-700 block">Lowest Bid</span>
              <span className="text-lg font-mono font-semibold text-emerald-800">{vendorQuotes.length > 0 ? formatINR(lowestVendorBid) : '—'}</span>
            </div>
            <div className="p-3.5 bg-white rounded-xl border border-slate-200">
              <span className="text-xs font-medium text-slate-500 block">Active Contractors</span>
              <span className="text-lg font-mono font-semibold text-slate-900">{activeContractorsCount}</span>
            </div>
            <div className="p-3.5 bg-white rounded-xl border border-slate-200">
              <span className="text-xs font-medium text-slate-500 block">Total Bidding Value</span>
              <span className="text-lg font-mono font-semibold text-slate-900">{formatINR(totalVendorValue)}</span>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="py-3 px-4 font-semibold">Request #</th>
                  <th className="py-3 px-4 font-semibold">Contractor</th>
                  <th className="py-3 px-4 font-semibold">Service</th>
                  <th className="py-3 px-4 font-semibold text-right">Quote Price (₹)</th>
                  <th className="py-3 px-4 font-semibold">Timeline</th>
                  <th className="py-3 px-4 font-semibold">Notes</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingVendorQuotes && vendorQuotes.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-10 text-center text-slate-500">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-blue-600" />
                      Loading vendor quotations...
                    </td>
                  </tr>
                ) : vendorQuotes.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-10 text-center text-slate-500">
                      <Tag className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                      <p className="text-sm font-medium text-slate-700">No vendor quotations received yet</p>
                      <p className="text-xs text-slate-400">Share customer requests with vendors to receive contractor bids.</p>
                    </td>
                  </tr>
                ) : (
                  vendorQuotes.map(q => {
                    const linkedReq = requests.find(r => r.id === q.requestId) || q.request;
                    const isAssigned = linkedReq?.vendorId === q.vendorId || q.status === 'accepted' || q.status === 'assigned';
                    return (
                      <tr
                        key={q.id}
                        onClick={() => linkedReq && handleOpenVendorQuotesModal(linkedReq)}
                        className={`hover:bg-slate-50 transition-colors ${linkedReq ? 'cursor-pointer' : ''}`}
                      >
                        <td className="py-3 px-4 font-mono font-semibold text-blue-600">{linkedReq?.requestNumber || 'REQ-Job'}</td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{q.vendorBusiness || q.vendorName || 'Contractor'}</div>
                          <div className="text-slate-500">{q.vendor?.phone || 'Verified Partner'}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-700">{linkedReq?.servicecode || 'Service Request'}</td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 text-sm">{formatINR(q.quotePrice)}</td>
                        <td className="py-3 px-4 text-slate-600">{q.estimatedTimeline || 'Standard'}</td>
                        <td className="py-3 px-4 text-slate-500 max-w-xs truncate" title={q.notes || ''}>{q.notes || 'Standard BOQ proposal'}</td>
                        <td className="py-3 px-4">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                            isAssigned ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}>
                            {isAssigned ? 'Awarded' : 'Under Review'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                          {linkedReq ? (
                            <button type="button" onClick={() => handleOpenVendorQuotesModal(linkedReq)} className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg">
                              Review & Award
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CustomerQuoteModal
        quote={activeQuote} isEditingAdvance={isEditingAdvance} advanceInput={advanceInput} savingAdvance={savingAdvance}
        onToggleEditAdvance={(amt) => { setAdvanceInput(String(amt)); setIsEditingAdvance(prev => !prev); }}
        onChangeAdvanceInput={setAdvanceInput} onSaveAdvance={handleUpdateQuotationAdvance}
        onOpenChat={handleOpenChat} onClose={() => setActiveQuote(null)}
      />

      <VendorCompareModal
        request={compareRequest} quotes={compareQuotes} vendors={vendors}
        loading={loadingCompare} assigningQuoteId={assigningQuoteId}
        onAward={handleAssignVendorFromQuote} onClose={() => { setCompareRequest(null); setCompareQuotes([]); }}
      />
    </div>
  );
}
