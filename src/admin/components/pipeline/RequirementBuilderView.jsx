import React, { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Save,
  Send,
  HardHat,
  Package,
  Users,
  Calendar,
  IndianRupee,
  AlertCircle,
  CheckCircle,
  FileText,
  Clock,
  ArrowLeft,
  ChevronDown,
  Building2,
  ArrowRight,
  RefreshCw
} from 'lucide-react';
import { isAdventureItem } from '../../utils/domainScope.js';
import { API_BASE } from '../../utils/apiConfig.js';

const MATERIAL_CATEGORIES = [
  'Carpentry Products & Wood',
  'Iron & Steel (TMT)',
  'Cement & Concrete',
  'Tiles & Flooring',
  'Plumbing & Pipes',
  'Electrical & Wiring',
  'Paint & Putty',
  'Hardware & Fasteners',
  'Glass & Aluminum',
  'Waterproofing Chemicals',
  'Sand & Aggregates',
  'General Materials'
];

const LABOR_TYPES = [
  'Mason (Mistri)',
  'Helper / Beldar',
  'Carpenter (Badhai)',
  'Electrician',
  'Plumber',
  'Painter',
  'Tiler / Marble Layer',
  'Welder / Fabricator',
  'Waterproofing Specialist',
  'Shuttering Carpenter',
  'Commercial Labor'
];

const UNIT_OPTIONS = [
  'Sq Ft',
  'Running Ft',
  'Bags',
  'Kg / Ton',
  'Pieces',
  'Lumpsum',
  'Truck / Dumper',
  'Hours',
  'Points'
];

function buildCombinedBoqOptions(rawLeads = [], rawRequests = []) {
  const cleanLeads = (Array.isArray(rawLeads) ? rawLeads : []).filter((l) => l && !isAdventureItem(l));
  const cleanRequests = (Array.isArray(rawRequests) ? rawRequests : []).filter((r) => r && !isAdventureItem(r));

  const leadByOriginalReqId = new Map();
  cleanLeads.forEach((l) => {
    if (l.originalRequestId) leadByOriginalReqId.set(l.originalRequestId, l);
  });

  const requestOptions = cleanRequests.map((r) => {
    const linked = leadByOriginalReqId.get(r.id);
    return {
      id: r.id,
      requestId: r.id,
      leadId: linked?.id || null,
      leadNumber: linked?.leadNumber || r.requestNumber,
      requestNumber: r.requestNumber,
      originalRequestId: r.id,
      customerName: r.user?.name || r.customerName || linked?.customerName || 'Customer',
      city: r.city || r.location || linked?.city || 'Bhilwara',
      addressline: r.addressline || r.location || linked?.customerAddress || '',
      serviceCategory: r.servicecode || linked?.serviceName || 'Inspection Request',
      servicecode: r.servicecode || linked?.serviceName || 'Inspection Request',
      subServiceCode: r.subServiceCode || linked?.subServiceName || '',
      status: r.status || linked?.status || 'SUBMITTED',
      _itemType: 'REQUEST'
    };
  });

  const matchedReqIds = new Set(cleanRequests.map((r) => r.id));
  const standaloneLeads = cleanLeads
    .filter((l) => !l.originalRequestId || !matchedReqIds.has(l.originalRequestId))
    .map((l) => ({
      ...l,
      leadId: l.id,
      requestId: l.originalRequestId || null,
      _itemType: 'LEAD'
    }));

  return [...requestOptions, ...standaloneLeads];
}

function findMatchingBoqOption(options = [], candidate = null) {
  if (!candidate || !Array.isArray(options) || options.length === 0) return null;
  const ids = [candidate.id, candidate.leadId, candidate.requestId, candidate.originalRequestId].filter(Boolean);
  const byId = options.find((opt) =>
    ids.includes(opt.id) ||
    (opt.leadId && ids.includes(opt.leadId)) ||
    (opt.requestId && ids.includes(opt.requestId))
  );
  if (byId) return byId;

  const numbers = [candidate.requestNumber, candidate.leadNumber].filter(Boolean);
  if (numbers.length === 0) return null;
  return options.find((opt) => numbers.includes(opt.requestNumber) || numbers.includes(opt.leadNumber)) || null;
}

export default function RequirementBuilderView({
  selectedLead,
  initialLeads = [],
  initialRequests = [],
  hidePricing = false,
  onBack,
  onRequirementCreated
}) {
  const initialOptions = buildCombinedBoqOptions(
    initialLeads,
    initialRequests
  );
  const seededTarget = findMatchingBoqOption(initialOptions, selectedLead) || selectedLead || null;
  const [availableLeads, setAvailableLeads] = useState(
    seededTarget && !findMatchingBoqOption(initialOptions, seededTarget)
      ? [seededTarget, ...initialOptions]
      : initialOptions
  );
  const [currentLead, setCurrentLead] = useState(seededTarget);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState('');
  const [siteNotes, setSiteNotes] = useState('');
  const [estimatedDuration, setEstimatedDuration] = useState('2-3 Weeks');
  const [inspectionDate, setInspectionDate] = useState(new Date().toISOString().split('T')[0]);

  // Materials rows
  const [materials, setMaterials] = useState([
    {
      materialName: 'Teak Wood & Waterproof Plywood 18mm',
      materialCategory: 'Carpentry Products & Wood',
      specification: 'Grade A Teak Wood & BWP Marine Ply',
      quantity: 25,
      unit: 'Sq Ft',
      estimatedRate: 140,
      notes: 'For master bedroom & living room wardrobes'
    },
    {
      materialName: 'OPC 53 Grade Cement',
      materialCategory: 'Cement & Concrete',
      specification: 'ISI Marked UltraTech / Ambuja',
      quantity: 40,
      unit: 'Bags',
      estimatedRate: 380,
      notes: 'Civil plastering & flooring base'
    }
  ]);

  // Labor rows
  const [labors, setLabors] = useState([
    {
      laborType: 'Mason (Mistri)',
      laborCategory: 'Civil',
      numberOfWorkers: 2,
      durationDays: 7,
      skillLevel: 'Skilled',
      estimatedRate: 900,
      description: 'Plaster repair, tile fixing and masonry'
    },
    {
      laborType: 'Helper / Beldar',
      laborCategory: 'Civil',
      numberOfWorkers: 3,
      durationDays: 7,
      skillLevel: 'Unskilled',
      estimatedRate: 500,
      description: 'Material shifting, curing and surface cleanup'
    },
    {
      laborType: 'Carpenter (Badhai)',
      laborCategory: 'Carpentry',
      numberOfWorkers: 2,
      durationDays: 5,
      skillLevel: 'Skilled',
      estimatedRate: 1000,
      description: 'Wood frame alignment and wardrobe shutter assembly'
    }
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Fetch leads if none preselected or to populate the selector
  useEffect(() => {
    fetchLeads();
  }, []);

  useEffect(() => {
    if (availableLeads.length === 0 && (initialLeads.length > 0 || initialRequests.length > 0)) {
      const seeded = buildCombinedBoqOptions(initialLeads, initialRequests);
      if (seeded.length > 0) {
        setAvailableLeads(seeded);
        if (!currentLead) {
          const target = findMatchingBoqOption(seeded, selectedLead) || seeded[0];
          setCurrentLead(target);
        }
      }
    }
  }, [initialLeads, initialRequests]);

  useEffect(() => {
    if (selectedLead) {
      const matched = findMatchingBoqOption(availableLeads, selectedLead);
      if (matched) {
        setCurrentLead(matched);
        fetchExistingRequirements(matched.leadId || matched.id);
      } else {
        const normalizedSelected = {
          ...selectedLead,
          leadId: selectedLead.leadId || (selectedLead.leadNumber ? selectedLead.id : null),
          requestId: selectedLead.requestId || selectedLead.originalRequestId || (selectedLead.requestNumber ? selectedLead.id : null),
          _itemType: selectedLead._itemType || (selectedLead.requestNumber && !selectedLead.leadNumber ? 'REQUEST' : 'LEAD')
        };
        setCurrentLead(normalizedSelected);
        setAvailableLeads((prev) => (
          findMatchingBoqOption(prev, normalizedSelected) ? prev : [normalizedSelected, ...prev]
        ));
        fetchExistingRequirements(normalizedSelected.leadId || normalizedSelected.id);
      }
    }
  }, [selectedLead]);

  const fetchLeads = async () => {
    setLoadingList(true);
    setListError('');
    try {
      const token = localStorage.getItem('hipro_auth_token') || '';
      const headers = { 'Authorization': `Bearer ${token}` };

      const reqsRes = await fetch(`${API_BASE}/api/v1/requests`, { headers });
      const leadsRes = await fetch(`${API_BASE}/api/v1/leads?limit=100`, { headers });

      const [reqsData, leadsData] = await Promise.all([
        reqsRes.json().catch(() => ({})),
        leadsRes.json().catch(() => ({}))
      ]);

      const fetchedRequests = reqsRes.ok && reqsData.success
        ? (Array.isArray(reqsData.data) ? reqsData.data : Array.isArray(reqsData.requests) ? reqsData.requests : [])
        : null;
      const fetchedLeads = leadsRes.ok && leadsData.success
        ? (Array.isArray(leadsData.leads) ? leadsData.leads : Array.isArray(leadsData.data) ? leadsData.data : [])
        : null;

      if (!reqsRes.ok && !leadsRes.ok) {
        setListError(reqsData?.message || leadsData?.message || 'Could not load inspection requests and leads from server.');
      }

      const effectiveRequests = fetchedRequests !== null ? fetchedRequests : initialRequests;
      const effectiveLeads = fetchedLeads !== null ? fetchedLeads : initialLeads;

      let combined = buildCombinedBoqOptions(effectiveLeads, effectiveRequests);

      if (selectedLead && !findMatchingBoqOption(combined, selectedLead)) {
        const normalizedSelected = {
          ...selectedLead,
          leadId: selectedLead.leadId || (selectedLead.leadNumber ? selectedLead.id : null),
          requestId: selectedLead.requestId || selectedLead.originalRequestId || (selectedLead.requestNumber ? selectedLead.id : null),
          _itemType: selectedLead._itemType || (selectedLead.requestNumber && !selectedLead.leadNumber ? 'REQUEST' : 'LEAD')
        };
        combined = [normalizedSelected, ...combined];
      }

      setAvailableLeads(combined);

      if (selectedLead) {
        const matched = findMatchingBoqOption(combined, selectedLead);
        if (matched) {
          setCurrentLead(matched);
          fetchExistingRequirements(matched.leadId || matched.id);
        }
      } else if (combined.length > 0 && (!currentLead || !findMatchingBoqOption(combined, currentLead))) {
        const target = combined.find(l => ['SUBMITTED', 'AUDIT_SCHEDULED', 'VERIFIED', 'SITE_VISIT_SCHEDULED', 'SITE_VISITED', 'NEW'].includes(l.status)) || combined[0];
        setCurrentLead(target);
        if (target) fetchExistingRequirements(target.leadId || target.id);
      }
    } catch (e) {
      console.error('Fetch leads error:', e);
      setListError('Network error loading inspection requests.');
      const fallbackCombined = buildCombinedBoqOptions(initialLeads, initialRequests);
      if (fallbackCombined.length > 0) setAvailableLeads(fallbackCombined);
    } finally {
      setLoadingList(false);
    }
  };

  const fetchExistingRequirements = async (leadId) => {
    if (!leadId) return;
    try {
      const token = localStorage.getItem('hipro_auth_token') || '';
      const res = await fetch(`${API_BASE}/api/v1/requirements/lead/${leadId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (data.success && data.analysis) {
        const a = data.analysis;
        if (a.siteNotes) setSiteNotes(a.siteNotes);
        if (a.estimatedDuration) setEstimatedDuration(a.estimatedDuration);
        if (a.inspectionDate) setInspectionDate(new Date(a.inspectionDate).toISOString().split('T')[0]);
        if (Array.isArray(a.materialRequirements) && a.materialRequirements.length > 0) {
          setMaterials(a.materialRequirements.map(m => ({
            materialName: m.materialName || '',
            materialCategory: m.materialCategory || 'General Materials',
            specification: m.specification || '',
            quantity: m.quantity || 1,
            unit: m.unit || 'Pieces',
            estimatedRate: m.estimatedRate || 0,
            notes: m.notes || ''
          })));
        }
        if (Array.isArray(a.laborRequirements) && a.laborRequirements.length > 0) {
          setLabors(a.laborRequirements.map(l => ({
            laborType: l.laborType || 'Mason (Mistri)',
            laborCategory: l.laborCategory || 'Civil',
            numberOfWorkers: l.numberOfWorkers || 1,
            durationDays: l.durationDays || 1,
            skillLevel: l.skillLevel || 'Skilled',
            estimatedRate: l.estimatedRate || 0,
            description: l.description || ''
          })));
        }
      }
    } catch (e) {
      console.error('Fetch existing requirements error:', e);
    }
  };

  // Auto calculate total budget
  const materialTotal = materials.reduce((sum, m) => sum + ((parseFloat(m.quantity) || 0) * (parseFloat(m.estimatedRate) || 0)), 0);
  const laborTotal = labors.reduce((sum, l) => sum + ((parseInt(l.numberOfWorkers, 10) || 0) * (parseInt(l.durationDays, 10) || 1) * (parseFloat(l.estimatedRate) || 0)), 0);
  const grandTotal = materialTotal + laborTotal;

  // Add material row
  const addMaterialRow = () => {
    setMaterials([
      ...materials,
      {
        materialName: '',
        materialCategory: 'General Materials',
        specification: '',
        quantity: 1,
        unit: 'Pieces',
        estimatedRate: 0,
        notes: ''
      }
    ]);
  };

  const removeMaterialRow = (idx) => {
    setMaterials(materials.filter((_, i) => i !== idx));
  };

  const updateMaterialRow = (idx, field, value) => {
    const updated = [...materials];
    updated[idx][field] = value;
    setMaterials(updated);
  };

  // Add labor row
  const addLaborRow = () => {
    setLabors([
      ...labors,
      {
        laborType: 'Mason (Mistri)',
        laborCategory: 'Civil',
        numberOfWorkers: 1,
        durationDays: 1,
        skillLevel: 'Skilled',
        estimatedRate: 800,
        description: ''
      }
    ]);
  };

  const removeLaborRow = (idx) => {
    setLabors(labors.filter((_, i) => i !== idx));
  };

  const updateLaborRow = (idx, field, value) => {
    const updated = [...labors];
    updated[idx][field] = value;
    setLabors(updated);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const target = currentLead || selectedLead;
    if (!target || !target.id) {
      setErrorMsg('Please select an inspection request or project lead to create BOQ for.');
      return;
    }

    const resolvedLeadId = target.leadId || (target._itemType === 'LEAD' || target.leadNumber ? target.id : undefined);
    const resolvedRequestId = target.requestId || target.originalRequestId || (target._itemType === 'REQUEST' || target.requestNumber ? target.id : undefined);

    if (materials.length === 0 && labors.length === 0) {
      setErrorMsg('Please add at least one material or labor requirement.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const token = localStorage.getItem('hipro_auth_token') || '';
      const res = await fetch(`${API_BASE}/api/v1/requirements`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          ...(resolvedLeadId ? { leadId: resolvedLeadId } : {}),
          ...(resolvedRequestId ? { requestId: resolvedRequestId } : {}),
          siteNotes,
          inspectionDate,
          estimatedBudget: grandTotal,
          estimatedDuration,
          materials: materials.filter(m => m.materialName && m.materialName.trim()),
          labors: labors.filter(l => l.laborType)
        })
      });

      const data = await res.json();
      if (data.success) {
        setSuccessMsg('Requisition successfully submitted! Routed to Purchase Person for vendor RFQ creation.');
        setTimeout(() => {
          if (onRequirementCreated) onRequirementCreated(data.analysis || target);
        }, 1200);
      } else {
        setErrorMsg(data.message || 'Failed to submit requirements');
      }
    } catch (err) {
      console.error('Submit requirement error:', err);
      setErrorMsg('Network error while saving requirement analysis');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Header */}
      <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-all border border-slate-200"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            <div className="flex items-center gap-2">
              <HardHat className="w-5 h-5 text-blue-600" />
              <h2 className="font-heading font-bold text-lg text-slate-900">
                Site Materials & Labor List
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Enter required materials and labor for this project.
            </p>
          </div>
        </div>

        {(currentLead || selectedLead) && (
          <div className="text-right">
            <span className="font-mono font-bold text-xs text-blue-800 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
              {(currentLead || selectedLead).leadNumber || (currentLead || selectedLead).requestNumber}
            </span>
            <p className="text-[11px] text-slate-600 font-medium mt-0.5">
              {(currentLead || selectedLead).customerName || (currentLead || selectedLead).user?.name} • {(currentLead || selectedLead).city}
            </p>
          </div>
        )}
      </div>

      {/* Project / Lead Selection Card */}
      <div className="bg-white p-3 sm:p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-blue-700" />
            <span className="font-heading font-bold text-sm text-slate-800">
              Select Site Inspection Project / Lead ({availableLeads.length})
            </span>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={fetchLeads}
              disabled={loadingList}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center gap-1 disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${loadingList ? 'animate-spin' : ''}`} />
              <span>{loadingList ? 'Loading...' : 'Refresh'}</span>
            </button>
            {currentLead && (
              <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-blue-50 text-blue-800 border border-blue-200">
                {currentLead.requestNumber || currentLead.leadNumber || 'LEAD-SEL'}
              </span>
            )}
          </div>
        </div>

        {listError && (
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center justify-between gap-2">
            <span>{listError}</span>
            <button
              type="button"
              onClick={fetchLeads}
              className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 font-bold text-[11px] shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div className="md:col-span-2">
            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
              Choose Inspection Request or Lead *
            </label>
            <div className="relative">
              <select
                value={currentLead?.id || ''}
                onChange={(e) => {
                  const selId = e.target.value;
                  const found = availableLeads.find(l => l.id === selId);
                  setCurrentLead(found || null);
                  if (selId) fetchExistingRequirements(found?.leadId || selId);
                }}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              >
                <option value="">
                  {loadingList
                    ? 'Loading inspection requests & leads...'
                    : availableLeads.length === 0
                    ? 'No inspection requests or leads found'
                    : '-- Choose request or site lead --'}
                </option>
                {availableLeads.map(l => (
                  <option key={l.id} value={l.id}>
                    {l._itemType === 'REQUEST' ? '[Request] ' : '[Lead] '}
                    {l.requestNumber || l.leadNumber} — {l.customerName || l.user?.name || 'Client'} ({l.serviceCategory || l.serviceName || l.servicecode || 'Service'} • {l.city || 'City'}) [{l.status}]
                  </option>
                ))}
              </select>
            </div>
          </div>

          {currentLead ? (
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-0.5">
              <div className="font-bold text-slate-900 truncate">{currentLead.customerName || currentLead.user?.name}</div>
              <div className="text-[11px] text-slate-500 truncate">{currentLead.address || currentLead.addressline || currentLead.city || 'Site Address'}</div>
            </div>
          ) : (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-medium">
              Please select a project to proceed
            </div>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 bg-red-50 text-red-700 rounded-xl border border-red-200 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3 bg-blue-50 text-blue-800 rounded-xl border border-blue-200 text-xs flex items-center gap-2">
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
        {/* Site Inspection Overview */}
        <div className="bg-white p-3 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-3.5 text-xs">
          <h3 className="font-heading font-bold text-sm text-slate-900 flex items-center gap-2">
            <FileText className="w-4 h-4 text-slate-500" />
            <span>Site Visit Findings & Overall Estimates</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Inspection Date</label>
              <input
                type="date"
                value={inspectionDate}
                onChange={(e) => setInspectionDate(e.target.value)}
                className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Estimated Project Timeline</label>
              <input
                type="text"
                value={estimatedDuration}
                onChange={(e) => setEstimatedDuration(e.target.value)}
                placeholder="e.g. 10 Working Days, 3 Weeks"
                className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            {!hidePricing && (
              <div>
                <label className="block font-bold text-slate-700 mb-1">Estimated Budget (₹)</label>
                <div className="p-2 bg-slate-100 rounded-xl font-mono font-bold text-sm text-slate-800">
                  ₹{grandTotal.toLocaleString('en-IN')}
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Civil Engineer Site Notes & Scope Summary</label>
            <textarea
              rows={3}
              value={siteNotes}
              onChange={(e) => setSiteNotes(e.target.value)}
              placeholder="e.g. Inspection of 2nd floor roof slab. Shuttering needed with 18mm ply, 12mm TMT reinforcement, M-25 grade concrete mix..."
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
            />
          </div>
        </div>

        {/* Section 1: Materials */}
        <div className="bg-white p-3 sm:p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-cyan-100 text-cyan-700 flex items-center justify-center font-bold text-xs shrink-0">
                <Package className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <h3 className="font-heading font-bold text-sm text-slate-900 truncate">
                  1. Materials Needed (सामग्री)
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={addMaterialRow}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-cyan-700 bg-cyan-50 hover:bg-cyan-100 rounded-lg border border-cyan-200 transition-all shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Material</span>
            </button>
          </div>

          {/* Mobile Stacked Material Cards */}
          <div className="md:hidden space-y-2.5">
            {materials.map((m, idx) => {
              const lineTotal = (parseFloat(m.quantity) || 0) * (parseFloat(m.estimatedRate) || 0);
              return (
                <div key={idx} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      Material #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeMaterialRow(idx)}
                      className="p-1 text-slate-400 hover:text-red-600 rounded"
                      aria-label="Remove material"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Material Name *</label>
                    <input
                      type="text"
                      required
                      value={m.materialName}
                      onChange={(e) => updateMaterialRow(idx, 'materialName', e.target.value)}
                      placeholder="e.g. TMT Steel Bar 12mm"
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Category</label>
                      <select
                        value={m.materialCategory}
                        onChange={(e) => updateMaterialRow(idx, 'materialCategory', e.target.value)}
                        className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                      >
                        {MATERIAL_CATEGORIES.map(cat => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Specification</label>
                      <input
                        type="text"
                        value={m.specification}
                        onChange={(e) => updateMaterialRow(idx, 'specification', e.target.value)}
                        placeholder="e.g. Fe-550D ISI"
                        className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Qty</label>
                      <input
                        type="number"
                        step="any"
                        value={m.quantity}
                        onChange={(e) => updateMaterialRow(idx, 'quantity', e.target.value)}
                        className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-center"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Unit</label>
                      <select
                        value={m.unit}
                        onChange={(e) => updateMaterialRow(idx, 'unit', e.target.value)}
                        className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                      >
                        {UNIT_OPTIONS.map(u => (
                          <option key={u} value={u}>{u}</option>
                        ))}
                      </select>
                    </div>
                    {!hidePricing && (
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Rate (₹)</label>
                        <input
                          type="number"
                          value={m.estimatedRate}
                          onChange={(e) => updateMaterialRow(idx, 'estimatedRate', e.target.value)}
                          className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-right"
                        />
                      </div>
                    )}
                  </div>
                  {!hidePricing && (
                    <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/80">
                      <span className="text-[11px] font-semibold text-slate-500">Line Amount</span>
                      <span className="font-mono font-bold text-xs text-slate-900">
                        ₹{lineTotal.toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Material Name *</th>
                  <th className="py-2.5 px-3">Product Category</th>
                  <th className="py-2.5 px-3">Specification</th>
                  <th className="py-2.5 px-2 w-20">Qty</th>
                  <th className="py-2.5 px-2 w-28">Unit</th>
                  {!hidePricing && <th className="py-2.5 px-2 w-24">Est. Rate (₹)</th>}
                  {!hidePricing && <th className="py-2.5 px-3 text-right">Amount (₹)</th>}
                  <th className="py-2.5 px-2 w-10 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {materials.map((m, idx) => {
                  const lineTotal = (parseFloat(m.quantity) || 0) * (parseFloat(m.estimatedRate) || 0);
                  return (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="p-2">
                        <input
                          type="text"
                          required
                          value={m.materialName}
                          onChange={(e) => updateMaterialRow(idx, 'materialName', e.target.value)}
                          placeholder="e.g. TMT Steel Bar 12mm"
                          className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                        />
                      </td>
                      <td className="p-2">
                        <select
                          value={m.materialCategory}
                          onChange={(e) => updateMaterialRow(idx, 'materialCategory', e.target.value)}
                          className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                        >
                          {MATERIAL_CATEGORIES.map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={m.specification}
                          onChange={(e) => updateMaterialRow(idx, 'specification', e.target.value)}
                          placeholder="e.g. Fe-550D Grade ISI"
                          className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          step="any"
                          value={m.quantity}
                          onChange={(e) => updateMaterialRow(idx, 'quantity', e.target.value)}
                          className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs text-center"
                        />
                      </td>
                      <td className="p-2">
                        <select
                          value={m.unit}
                          onChange={(e) => updateMaterialRow(idx, 'unit', e.target.value)}
                          className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                        >
                          {UNIT_OPTIONS.map(u => (
                            <option key={u} value={u}>{u}</option>
                          ))}
                        </select>
                      </td>
                      {!hidePricing && (
                        <>
                          <td className="p-2">
                            <input
                              type="number"
                              value={m.estimatedRate}
                              onChange={(e) => updateMaterialRow(idx, 'estimatedRate', e.target.value)}
                              className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs text-right"
                            />
                          </td>
                          <td className="p-2 text-right font-mono font-bold text-slate-800">
                            ₹{lineTotal.toLocaleString('en-IN')}
                          </td>
                        </>
                      )}
                      <td className="p-2 text-center">
                        <button
                          type="button"
                          onClick={() => removeMaterialRow(idx)}
                          className="p-1 text-slate-400 hover:text-red-600 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!hidePricing && (
            <div className="flex justify-end font-bold text-xs text-slate-700">
              <span>Material Subtotal: <span className="font-mono text-cyan-700">₹{materialTotal.toLocaleString('en-IN')}</span></span>
            </div>
          )}
        </div>

        {/* Section 2: Labor */}
        <div className="bg-white p-3 sm:p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-xs shrink-0">
                <Users className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <h3 className="font-heading font-bold text-sm text-slate-900 truncate">
                  2. Labor Needed (कारीगर / मजदूर)
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={addLaborRow}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-lg border border-amber-200 transition-all shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Labor</span>
            </button>
          </div>

          {/* Mobile Stacked Labor Cards */}
          <div className="md:hidden space-y-2.5">
            {labors.map((l, idx) => {
              const lineTotal = (parseInt(l.numberOfWorkers, 10) || 0) * (parseInt(l.durationDays, 10) || 1) * (parseFloat(l.estimatedRate) || 0);
              return (
                <div key={idx} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      Labor #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeLaborRow(idx)}
                      className="p-1 text-slate-400 hover:text-red-600 rounded"
                      aria-label="Remove labor"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Labor Trade *</label>
                      <select
                        value={l.laborType}
                        onChange={(e) => updateLaborRow(idx, 'laborType', e.target.value)}
                        className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold"
                      >
                        {LABOR_TYPES.map(trade => (
                          <option key={trade} value={trade}>{trade}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Skill Level</label>
                      <select
                        value={l.skillLevel}
                        onChange={(e) => updateLaborRow(idx, 'skillLevel', e.target.value)}
                        className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                      >
                        <option value="Skilled">Skilled</option>
                        <option value="Semi-Skilled">Semi-Skilled</option>
                        <option value="Unskilled">Unskilled</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Workers</label>
                      <input
                        type="number"
                        min="1"
                        value={l.numberOfWorkers}
                        onChange={(e) => updateLaborRow(idx, 'numberOfWorkers', e.target.value)}
                        className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-center"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Days</label>
                      <input
                        type="number"
                        min="1"
                        value={l.durationDays}
                        onChange={(e) => updateLaborRow(idx, 'durationDays', e.target.value)}
                        className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-center"
                      />
                    </div>
                    {!hidePricing && (
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Rate/Day (₹)</label>
                        <input
                          type="number"
                          value={l.estimatedRate}
                          onChange={(e) => updateLaborRow(idx, 'estimatedRate', e.target.value)}
                          className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-right"
                        />
                      </div>
                    )}
                  </div>
                  {!hidePricing && (
                    <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/80">
                      <span className="text-[11px] font-semibold text-slate-500">Estimated Cost</span>
                      <span className="font-mono font-bold text-xs text-slate-900">
                        ₹{lineTotal.toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Labor Trade *</th>
                  <th className="py-2.5 px-3">Skill Level</th>
                  <th className="py-2.5 px-2 w-24 text-center">Workers</th>
                  <th className="py-2.5 px-2 w-24 text-center">Days</th>
                  {!hidePricing && <th className="py-2.5 px-2 w-28">Rate / Day (₹)</th>}
                  {!hidePricing && <th className="py-2.5 px-3 text-right">Estimated Cost (₹)</th>}
                  <th className="py-2.5 px-2 w-10 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {labors.map((l, idx) => {
                  const lineTotal = (parseInt(l.numberOfWorkers, 10) || 0) * (parseInt(l.durationDays, 10) || 1) * (parseFloat(l.estimatedRate) || 0);
                  return (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="p-2">
                        <select
                          value={l.laborType}
                          onChange={(e) => updateLaborRow(idx, 'laborType', e.target.value)}
                          className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
                        >
                          {LABOR_TYPES.map(trade => (
                            <option key={trade} value={trade}>{trade}</option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2">
                        <select
                          value={l.skillLevel}
                          onChange={(e) => updateLaborRow(idx, 'skillLevel', e.target.value)}
                          className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                        >
                          <option value="Skilled">Skilled</option>
                          <option value="Semi-Skilled">Semi-Skilled</option>
                          <option value="Unskilled">Unskilled</option>
                        </select>
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min="1"
                          value={l.numberOfWorkers}
                          onChange={(e) => updateLaborRow(idx, 'numberOfWorkers', e.target.value)}
                          className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs text-center"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min="1"
                          value={l.durationDays}
                          onChange={(e) => updateLaborRow(idx, 'durationDays', e.target.value)}
                          className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs text-center"
                        />
                      </td>
                      {!hidePricing && (
                        <>
                          <td className="p-2">
                            <input
                              type="number"
                              value={l.estimatedRate}
                              onChange={(e) => updateLaborRow(idx, 'estimatedRate', e.target.value)}
                              className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs text-right"
                            />
                          </td>
                          <td className="p-2 text-right font-mono font-bold text-slate-800">
                            ₹{lineTotal.toLocaleString('en-IN')}
                          </td>
                        </>
                      )}
                      <td className="p-2 text-center">
                        <button
                          type="button"
                          onClick={() => removeLaborRow(idx)}
                          className="p-1 text-slate-400 hover:text-red-600 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!hidePricing && (
            <div className="flex justify-end font-bold text-xs text-slate-700">
              <span>Labor Subtotal: <span className="font-mono text-amber-800">₹{laborTotal.toLocaleString('en-IN')}</span></span>
            </div>
          )}
        </div>

        {/* Grand Total & Submit Actions */}
        <div className="bg-blue-700 text-white p-4 sm:p-5 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            {!hidePricing ? (
              <>
                <span className="text-[11px] font-semibold text-blue-100 uppercase tracking-wider">
                  Total Project Estimated Budget
                </span>
                <div className="font-heading font-extrabold text-2xl text-white mt-0.5">
                  ₹{grandTotal.toLocaleString('en-IN')}
                </div>
              </>
            ) : (
              <span className="text-sm font-bold text-white">
                Ready to Submit Requirement to Purchaser
              </span>
            )}
            <p className="text-[11px] text-blue-100">
              {materials.length} material lines + {labors.length} labor trades
            </p>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="py-2.5 px-4 text-xs font-bold text-white rounded-xl bg-blue-800 hover:bg-blue-900"
              >
                Back
              </button>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex-1 sm:flex-none py-2.5 px-5 rounded-xl bg-white text-blue-700 hover:bg-blue-50 font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Sending...' : 'Send to Purchase Team →'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

