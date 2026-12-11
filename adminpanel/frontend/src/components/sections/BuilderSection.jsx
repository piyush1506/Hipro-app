import React, { useState, useEffect } from 'react';
import { ClipboardList, HardHat, Info, Plus, Receipt, Send, X, Zap } from 'lucide-react';
import RequirementBuilderView from '../pipeline/RequirementBuilderView.jsx';

export default function BuilderSection({
  API_BASE = '',
  requests = [],
  currentUserRole,
  selectedLeadForReq,
  initialRequest,
  onClearLead,
  onRequirementCreated,
  onNavigateTo,
  fetchAllData,
  showToastMsg = () => {}
}) {
  const [builderMode, setBuilderMode] = useState(initialRequest ? 'customer_quote' : 'requisition');
  const [builderRequestId, setBuilderRequestId] = useState(initialRequest?.id || '');
  const [builderEstimator, setBuilderEstimator] = useState('Hipro Technical Admin Desk');
  const [builderTimeline, setBuilderTimeline] = useState('1-2 Working Days');
  const [customTimeline, setCustomTimeline] = useState('');
  const [builderScope, setBuilderScope] = useState('Standard Engineering Specifications');
  const [builderWarranty, setBuilderWarranty] = useState('');
  const [builderTerms, setBuilderTerms] = useState(
    'Standard HiBuild service terms apply upon receipt of final payment. 50% advance before material mobilization, 50% on completion and customer sign-off.'
  );
  const [lineItems, setLineItems] = useState([
    { item: 'Surface Preparation & Moisture Tracing', qty: 1, unit: 'Lumpsum', rate: 1200 },
    { item: 'Chemical PU Injection / Polymer Grouting', qty: 15, unit: 'Running Ft', rate: 180 },
    { item: 'Waterproof Acrylic Protective Top Coat', qty: 120, unit: 'Sq Ft', rate: 45 }
  ]);
  const [matCost, setMatCost] = useState(0);
  const [labCost, setLabCost] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [taxRate, setTaxRate] = useState(18);
  const [builderAdvancePct, setBuilderAdvancePct] = useState(30);
  const [customAdvanceAmt, setCustomAdvanceAmt] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!initialRequest) return;
    setBuilderMode('customer_quote');
    setBuilderRequestId(initialRequest.id);
    const code = (initialRequest.servicecode || '').toUpperCase();
    if (code.includes('WATER') || code.includes('LEAK')) {
      setLineItems([
        { item: 'Thermal Moisture Scanning & Surface Tracing', qty: 1, unit: 'Lumpsum', rate: 950 },
        { item: 'High-Pressure Hydrophobic PU Injection Grouting', qty: 20, unit: 'Running Ft', rate: 220 },
        { item: 'Elastomeric 3-Layer Waterproof Membrane Application', qty: 150, unit: 'Sq Ft', rate: 65 }
      ]);
      setBuilderScope('Comprehensive Waterproofing Scope');
    } else if (code.includes('TILE') || code.includes('FLOOR')) {
      setLineItems([
        { item: 'Damaged Tile Demolition & Debris Disposal', qty: 40, unit: 'Sq Ft', rate: 35 },
        { item: 'Polymer Modified Adhesive & Tile Laying', qty: 40, unit: 'Sq Ft', rate: 95 },
        { item: 'Epoxy Anti-Stain Tile Grouting', qty: 40, unit: 'Sq Ft', rate: 45 }
      ]);
      setBuilderScope('Tile & Floor Restoration Scope');
    } else if (code.includes('CIVIL') || code.includes('CONSTRUCT') || code.includes('MASON')) {
      setLineItems([
        { item: 'Structural Crack Stitching & Rebar Treatment', qty: 25, unit: 'Running Ft', rate: 280 },
        { item: 'Polymer Modified Structural Repair Mortar', qty: 5, unit: 'Bags', rate: 1250 },
        { item: 'High-Strength Micro-Concrete Grouting', qty: 1, unit: 'Lumpsum', rate: 4500 }
      ]);
      setBuilderScope('Structural Patchwork Scope');
    } else {
      setLineItems([
        { item: `${initialRequest.servicecode || 'Standard'} Remedial Work & Surface Prep`, qty: 1, unit: 'Lumpsum', rate: 2500 }
      ]);
      setBuilderScope('Standard Maintenance Scope');
    }
    setMatCost(0);
    setLabCost(0);
    setDiscount(0);
    setCustomAdvanceAmt(null);
    setBuilderWarranty('');
  }, [initialRequest]);

  const lineItemsTotal = lineItems.reduce(
    (acc, li) => acc + (parseFloat(li.qty) || 0) * (parseFloat(li.rate) || 0),
    0
  );
  let effectiveMatCost = matCost;
  let effectiveLabCost = labCost;
  if (matCost === 0 && labCost === 0 && lineItemsTotal > 0) {
    effectiveMatCost = Math.round(lineItemsTotal * 0.55);
    effectiveLabCost = Math.round(lineItemsTotal * 0.45);
  } else if (matCost > 0 && labCost === 0 && lineItemsTotal > 0) {
    effectiveLabCost = Math.max(0, lineItemsTotal - matCost);
  } else if (labCost > 0 && matCost === 0 && lineItemsTotal > 0) {
    effectiveMatCost = Math.max(0, lineItemsTotal - labCost);
  }

  const subtotal = lineItemsTotal > 0 ? lineItemsTotal : effectiveMatCost + effectiveLabCost;
  const taxableAmount = Math.max(0, subtotal - discount);
  const gstAmount = Math.round(taxableAmount * (taxRate / 100));
  const grandTotal = taxableAmount + gstAmount;
  const effectiveAdvanceAmount =
    customAdvanceAmt !== null && customAdvanceAmt !== '' && !isNaN(customAdvanceAmt)
      ? Math.round(parseFloat(customAdvanceAmt))
      : Math.round(grandTotal * (builderAdvancePct / 100));
  const effectiveAdvancePct =
    grandTotal > 0 ? parseFloat(((effectiveAdvanceAmount / grandTotal) * 100).toFixed(1)) : builderAdvancePct;

  const selectedBuilderReq = requests.find((r) => r.id === builderRequestId);

  const handleIssueQuotation = async () => {
    if (!builderRequestId) {
      showToastMsg('Please select a service request to quote', 'error');
      return;
    }
    if (lineItems.length === 0) {
      showToastMsg('Please add at least one line item', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/quotations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId: builderRequestId,
          lineItem: lineItems,
          materialCost: effectiveMatCost,
          laborCost: effectiveLabCost,
          subtotal,
          discount,
          taxGST: gstAmount,
          taxRate,
          totalCost: effectiveMatCost + effectiveLabCost,
          grandtotal: grandTotal,
          advancePercentage: effectiveAdvancePct,
          advanceAmount: effectiveAdvanceAmount,
          estimatedTimeline: builderTimeline === 'CUSTOM' ? customTimeline.trim() || 'Custom Duration' : builderTimeline,
          termsAndConditions:
            builderTerms ||
            `Standard service terms apply. ${effectiveAdvancePct}% advance (₹${effectiveAdvanceAmount.toLocaleString('en-IN')}) required to mobilize materials & start work, remaining on completion.`,
          created_by: builderEstimator,
          service_scope:
            builderWarranty && builderWarranty.trim()
              ? `${builderScope} (Warranty: ${builderWarranty.trim()})`
              : builderScope
        })
      });
      const data = await res.json();
      if (data.success) {
        showToastMsg('Quotation created and dispatched!', 'success');
        setBuilderRequestId('');
        setBuilderWarranty('');
        setBuilderTimeline('1-2 Working Days');
        setCustomTimeline('');
        await fetchAllData?.();
        onNavigateTo?.('quotations');
      } else {
        showToastMsg(data.message || 'Quotation creation failed', 'error');
      }
    } catch {
      showToastMsg('Error creating quotation', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {currentUserRole !== 'CIVIL_ENGINEER' && (
        <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Work Requirements & Quotations</h2>
            <p className="text-xs text-slate-500">Switch between Site Materials List and Customer BOQ Quotation</p>
          </div>
          <div className="bg-slate-100 p-1 rounded-lg flex items-center gap-1">
            <button
              type="button"
              onClick={() => setBuilderMode('requisition')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 ${
                builderMode === 'requisition' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <HardHat className="w-3.5 h-3.5" />
              Site Requirement List
            </button>
            <button
              type="button"
              onClick={() => setBuilderMode('customer_quote')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 ${
                builderMode === 'customer_quote' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              Customer Quotation
            </button>
          </div>
        </div>
      )}

      {builderMode === 'requisition' ? (
        <RequirementBuilderView
          selectedLead={selectedLeadForReq}
          onBack={() => {
            onClearLead?.();
            onNavigateTo?.('leads');
          }}
          onRequirementCreated={(lead) => {
            onRequirementCreated?.(lead || selectedLeadForReq);
          }}
        />
      ) : (
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Customer Quotation Generator</h3>
              <p className="text-xs text-slate-500">Create itemized BOQ, GST & advance schedule</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTo?.('leads')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              <ClipboardList className="w-3.5 h-3.5" /> Pick Lead
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">Associated Service Request *</label>
              <select
                value={builderRequestId}
                onChange={(e) => setBuilderRequestId(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800"
              >
                <option value="">-- Choose a pending customer request --</option>
                {requests.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.requestNumber} — {r.servicecode} ({r.user?.name || 'Customer'} • {r.status})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Created By</label>
              <input
                type="text"
                value={builderEstimator}
                onChange={(e) => setBuilderEstimator(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800"
              />
            </div>
          </div>

          {selectedBuilderReq && (
            <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-slate-700 space-y-1">
              <div className="flex items-center justify-between font-semibold text-blue-900">
                <span className="flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-blue-600" />
                  {selectedBuilderReq.requestNumber} — {selectedBuilderReq.servicecode}
                </span>
                <span className="px-2 py-0.5 rounded bg-white border border-blue-200 text-blue-700">
                  {selectedBuilderReq.status}
                </span>
              </div>
              <div>
                <strong>Client:</strong> {selectedBuilderReq.user?.name} ({selectedBuilderReq.user?.phoneNumber}) •{' '}
                <strong>Address:</strong> {selectedBuilderReq.addressline || selectedBuilderReq.location || '—'}
              </div>
              <div>
                <strong>Issue:</strong> {selectedBuilderReq.issueDescription}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-slate-800">Itemized Scope (BOQ)</h4>
              <button
                type="button"
                onClick={() => setLineItems([...lineItems, { item: '', qty: 1, unit: 'Sq Ft', rate: 0 }])}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" /> Add Line Item
              </button>
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="p-2.5 w-8">#</th>
                    <th className="p-2.5">Description</th>
                    <th className="p-2.5 w-20">Qty</th>
                    <th className="p-2.5 w-28">Unit</th>
                    <th className="p-2.5 w-28">Rate (₹)</th>
                    <th className="p-2.5 w-28 text-right">Amount (₹)</th>
                    <th className="p-2.5 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lineItems.map((li, idx) => {
                    const lineAmt = (parseFloat(li.qty) || 0) * (parseFloat(li.rate) || 0);
                    return (
                      <tr key={idx}>
                        <td className="p-2 text-slate-400">{idx + 1}</td>
                        <td className="p-1.5">
                          <input
                            type="text"
                            value={li.item}
                            onChange={(e) => {
                              const next = [...lineItems];
                              next[idx] = { ...next[idx], item: e.target.value };
                              setLineItems(next);
                            }}
                            placeholder="Scope description"
                            className="w-full px-2 py-1 border border-slate-200 rounded text-xs"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="number"
                            value={li.qty}
                            onChange={(e) => {
                              const next = [...lineItems];
                              next[idx] = { ...next[idx], qty: e.target.value };
                              setLineItems(next);
                            }}
                            className="w-full px-2 py-1 border border-slate-200 rounded text-xs"
                          />
                        </td>
                        <td className="p-1.5">
                          <select
                            value={li.unit}
                            onChange={(e) => {
                              const next = [...lineItems];
                              next[idx] = { ...next[idx], unit: e.target.value };
                              setLineItems(next);
                            }}
                            className="w-full px-2 py-1 border border-slate-200 rounded text-xs bg-white"
                          >
                            <option value="Sq Ft">Sq Ft</option>
                            <option value="Running Ft">Running Ft</option>
                            <option value="Lumpsum">Lumpsum</option>
                            <option value="Bags">Bags</option>
                            <option value="Hours">Hours</option>
                            <option value="Points">Points</option>
                          </select>
                        </td>
                        <td className="p-1.5">
                          <input
                            type="number"
                            value={li.rate}
                            onChange={(e) => {
                              const next = [...lineItems];
                              next[idx] = { ...next[idx], rate: e.target.value };
                              setLineItems(next);
                            }}
                            className="w-full px-2 py-1 border border-slate-200 rounded text-xs"
                          />
                        </td>
                        <td className="p-2 text-right font-mono font-medium text-emerald-700">
                          ₹{lineAmt.toLocaleString('en-IN')}
                        </td>
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => setLineItems(lineItems.filter((_, i) => i !== idx))}
                            className="p-1 text-slate-400 hover:text-red-600"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-3 border-t border-slate-200 text-xs">
            <div className="lg:col-span-7 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Timeline</label>
                  <select
                    value={builderTimeline}
                    onChange={(e) => {
                      setBuilderTimeline(e.target.value);
                      if (e.target.value !== 'CUSTOM') setCustomTimeline('');
                    }}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                  >
                    <option value="1-2 Working Days">1-2 Working Days</option>
                    <option value="2-3 Working Days">2-3 Working Days</option>
                    <option value="3-5 Working Days">3-5 Working Days</option>
                    <option value="1 Week (Phased)">1 Week (Phased)</option>
                    <option value="2 Weeks">2 Weeks</option>
                    <option value="1 Month">1 Month</option>
                    <option value="Same Day Immediate">Same Day Immediate</option>
                    <option value="CUSTOM">Custom...</option>
                  </select>
                  {builderTimeline === 'CUSTOM' && (
                    <input
                      type="text"
                      value={customTimeline}
                      onChange={(e) => setCustomTimeline(e.target.value)}
                      placeholder="e.g. 10 Working Days"
                      className="w-full mt-1 px-2.5 py-1.5 border border-blue-300 rounded-lg text-xs"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Scope</label>
                  <select
                    value={builderScope}
                    onChange={(e) => setBuilderScope(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                  >
                    <option value="Standard Engineering Specifications">Standard Engineering Specifications</option>
                    <option value="Comprehensive Waterproofing Scope">Comprehensive Waterproofing Scope</option>
                    <option value="Structural Patchwork Scope">Structural Patchwork Scope</option>
                    <option value="Standard Maintenance Scope">Standard Maintenance Scope</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Warranty (Optional)</label>
                  <input
                    type="text"
                    value={builderWarranty}
                    onChange={(e) => setBuilderWarranty(e.target.value)}
                    placeholder="e.g. 1 Year"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Terms & Conditions</label>
                <textarea
                  rows={2}
                  value={builderTerms}
                  onChange={(e) => setBuilderTerms(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>
            </div>

            <div className="lg:col-span-5 bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
              <h4 className="font-semibold text-slate-800 pb-1 border-b border-slate-200">Commercial Summary</h4>
              <div className="flex justify-between items-center">
                <span className="text-slate-600">Material Cost (₹)</span>
                <input
                  type="number"
                  value={effectiveMatCost}
                  onChange={(e) => setMatCost(parseFloat(e.target.value) || 0)}
                  className="w-28 px-2 py-1 text-right bg-white border border-slate-300 rounded font-mono"
                />
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-600">Labor Cost (₹)</span>
                <input
                  type="number"
                  value={effectiveLabCost}
                  onChange={(e) => setLabCost(parseFloat(e.target.value) || 0)}
                  className="w-28 px-2 py-1 text-right bg-white border border-slate-300 rounded font-mono"
                />
              </div>
              <div className="flex justify-between font-medium text-slate-800">
                <span>Subtotal</span>
                <span className="font-mono">₹{subtotal.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-600">Discount (₹)</span>
                <input
                  type="number"
                  value={discount}
                  onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                  className="w-28 px-2 py-1 text-right bg-white border border-slate-300 rounded font-mono"
                />
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-600">GST (%)</span>
                <select
                  value={taxRate}
                  onChange={(e) => setTaxRate(parseFloat(e.target.value) || 18)}
                  className="w-28 px-2 py-1 text-right bg-white border border-slate-300 rounded"
                >
                  <option value="18">18% GST</option>
                  <option value="12">12% GST</option>
                  <option value="5">5% GST</option>
                  <option value="0">0% Exempt</option>
                </select>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>GST Amount</span>
                <span className="font-mono">₹{gstAmount.toLocaleString('en-IN')}</span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
                <span className="font-semibold text-sm text-slate-900">Grand Total</span>
                <span className="font-semibold text-lg text-emerald-700 font-mono">
                  ₹{grandTotal.toLocaleString('en-IN')}
                </span>
              </div>

              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg space-y-2">
                <div className="flex items-center justify-between font-medium text-blue-900">
                  <span className="flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-blue-600" /> Min. Advance
                  </span>
                  <span className="font-mono">
                    ₹{effectiveAdvanceAmount.toLocaleString('en-IN')} ({effectiveAdvancePct}%)
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={customAdvanceAmt !== null ? 'custom' : builderAdvancePct}
                    onChange={(e) => {
                      if (e.target.value === 'custom') setCustomAdvanceAmt(effectiveAdvanceAmount);
                      else {
                        setCustomAdvanceAmt(null);
                        setBuilderAdvancePct(parseFloat(e.target.value) || 30);
                      }
                    }}
                    className="px-2 py-1 bg-white border border-blue-200 rounded text-xs"
                  >
                    <option value="10">10%</option>
                    <option value="20">20%</option>
                    <option value="30">30%</option>
                    <option value="50">50%</option>
                    <option value="100">100%</option>
                    <option value="custom">Custom ₹</option>
                  </select>
                  <input
                    type="number"
                    value={customAdvanceAmt !== null ? customAdvanceAmt : effectiveAdvanceAmount}
                    onChange={(e) => setCustomAdvanceAmt(e.target.value)}
                    className="px-2 py-1 bg-white border border-blue-200 rounded text-xs font-mono"
                  />
                </div>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBuilderRequestId('');
                    setBuilderWarranty('');
                    setLineItems([{ item: '', qty: 1, unit: 'Sq Ft', rate: 0 }]);
                  }}
                  className="flex-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Reset
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleIssueQuotation}
                  className="flex-2 px-4 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" /> {submitting ? 'Issuing...' : 'Issue Quotation'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
