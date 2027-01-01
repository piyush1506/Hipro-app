import VendorPinToggle from './VendorPinToggle';
import ToggleSwitch from '../ui/ToggleSwitch';
import React, { useState, useEffect } from 'react';
import {
  Store, Wrench, Sparkles, Tag, Compass, Zap, Users, Activity, Search,
  RefreshCw, Plus, Trash2, Edit3, Upload, Eye, EyeOff, X, PhoneCall,
  MessageCircle, RotateCcw, HardHat, ExternalLink, Send, CheckCircle2
} from 'lucide-react';

const TRANSITIONS = {
  CONFIRMED: [{ value: 'ASSIGNED', label: 'ASSIGNED (Technician Dispatched)' }, { value: 'CANCELLED', label: 'CANCELLED (Order Cancelled)' }],
  ASSIGNED: [{ value: 'IN_PROGRESS', label: 'IN_PROGRESS (Technician On-Site)' }, { value: 'CANCELLED', label: 'CANCELLED (Order Cancelled)' }],
  IN_PROGRESS: [{ value: 'COMPLETED', label: 'COMPLETED (Work Done & Signed Off)' }, { value: 'CANCELLED', label: 'CANCELLED (Order Cancelled)' }],
  COMPLETED: [],
  CANCELLED: [],
};
const APP_ROUTES = [
  { value: 'create_inspection', label: 'Book Inspection Screen' },
  { value: 'services', label: 'Services Catalog Tab' },
  { value: 'bookings', label: 'My Bookings Tab' },
  { value: 'requests', label: 'Site Visits / Requests Tab' },
  { value: 'quotations', label: 'Quotations Tab' },
  { value: 'offers', label: 'Offers & Coupons Screen' },
  { value: 'freshinbasket', label: 'FreshInBasket Grocery Store' },
  { value: 'adventure', label: 'Adventure Club Tab' },
  { value: 'profile', label: 'User Profile Tab' },
];
const DEF_SVC_IMG = 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80';
const DEF_SVC = { code: '', name: '', description: '', imageUrl: '', rating: '' };
const DEF_SUB = { titleEn: '', titleHi: '', desc: '', image: '', visitingCharge: 0, bookNowEnabled: true, getQuoteEnabled: true, checklist: '', requiredFields: [] };
const DEF_FIELD = { label: '', fieldType: 'text', options: '', required: false };
const DEF_SLIDE = { title: '', subtitle: '', imageUrl: '', targetRoute: 'create_inspection', section: 'services', badgeText: 'LIMITED OFFER', order: 1, isActive: true };
const DEF_OFFER = { title: '', subtitle: '', category: 'Trending', discount: '20% OFF', code: '', badge: 'LIMITED TIME', imageUrl: '', minAmount: 1500, validTill: '31 Dec 2026', targetRoute: 'create_inspection', terms: '', order: 1, isActive: true };
const DEF_CAT = { name: '', tagline: '', icon: 'paragliding', color: '#E11D48', imageUrl: '' };
const DEF_EXP = { title: '', tagline: '', city: '', locationDetails: '', categoryId: '', startingPrice: '', originalPrice: '', duration: '', imageUrl: '', gallery: [], newGalleryUrl: '', discountBadge: '', isFeatured: false, vendorId: '', vendorName: '', vendorBusiness: '', vendorPhone: '' };

const cleanWa = (p = '') => { const d = String(p).replace(/\D/g, ''); return d.length === 10 ? `91${d}` : d; };
const isAdventureVendor = (v) => String(v?.category || '').trim().toLowerCase().includes('adventure');
const tone = (s = '') => {
  const k = String(s).toUpperCase();
  if (['COMPLETED', 'PAID', 'ACTIVE'].includes(k)) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (['CONFIRMED', 'PENDING'].includes(k)) return 'bg-amber-50 text-amber-700 border-amber-200';
  if (['ASSIGNED', 'IN_PROGRESS', 'CHECKED_IN'].includes(k)) return 'bg-blue-50 text-blue-700 border-blue-200';
  if (['CANCELLED', 'REFUNDED', 'INACTIVE'].includes(k)) return 'bg-red-50 text-red-700 border-red-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
};

const inCls = 'w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:border-blue-500';
const btnPri = 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50';
const btnSec = 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg';

function Modal({ open, onClose, title, subtitle, maxWidth = 'max-w-lg', onSubmit, submitLabel, submitDisabled, submitDanger, children }) {
  if (!open) return null;
  const body = (
    <div className={onSubmit ? 'space-y-3' : undefined}>
      {children}
      {onSubmit && (
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className={btnSec}>Cancel</button>
          <button type="submit" disabled={submitDisabled} className={submitDanger ? 'px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg' : btnPri}>{submitLabel || 'Save'}</button>
        </div>
      )}
    </div>
  );
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className={`bg-white rounded-xl border border-slate-200 shadow-lg w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden`}>
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div><h3 className="text-sm font-semibold text-slate-900">{title}</h3>{subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}</div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700 rounded"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-4 overflow-y-auto">{onSubmit ? <form onSubmit={onSubmit}>{body}</form> : body}</div>
      </div>
    </div>
  );
}

const Field = ({ label, children }) => <div><label className="block text-xs font-medium text-slate-600 mb-1">{label}</label>{children}</div>;

function Tbl({ cols, empty, count, header, bare = false, children }) {
  return (
    <div className={bare ? 'overflow-x-auto' : 'bg-white border border-slate-200 rounded-xl overflow-x-auto'}>
      {header}
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
          <tr>{cols.map((c, i) => <th key={c} className={`py-3 px-3 text-xs font-semibold uppercase tracking-wide ${i === cols.length - 1 ? 'text-right' : ''}`}>{c}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {count === 0 ? <tr><td colSpan={cols.length} className="py-6 text-center text-slate-400">{empty}</td></tr> : children}
        </tbody>
      </table>
    </div>
  );
}

function ImageField({ label, value, onChange, onUpload, uploading, required = false }) {
  return (
    <div>
      <div className="flex justify-between items-center mb-1">
        <label className="text-xs font-medium text-slate-600">{label}</label>
        <label className="text-xs text-blue-600 cursor-pointer hover:underline">{uploading ? 'Uploading...' : 'Upload Image'}<input type="file" accept="image/*" className="hidden" onChange={onUpload} /></label>
      </div>
      <input type="url" required={required} className={inCls} value={value} onChange={(e) => onChange(e.target.value)} placeholder="https://..." />
    </div>
  );
}

function RouteField({ value, onChange, services = [], entCategories = [], entExperiences = [], slides = [], offers = [], routeCatalog = [] }) {
  const knownValues = new Set(APP_ROUTES.map((r) => r.value));
  const serviceOptions = [];
  const subServiceOptions = [];
  const inspectionOptions = [];
  services.forEach((s) => {
    if (!s?.name) return;
    serviceOptions.push({ value: `service:${s.name}`, label: `Service: ${s.name}` });
    inspectionOptions.push({ value: `inspection:${s.name}`, label: `Inspection: ${s.name}` });
    knownValues.add(`service:${s.name}`);
    knownValues.add(`inspection:${s.name}`);
    (s.subServices || []).forEach((sub) => {
      const subName = sub?.titleEn || sub?.name;
      if (!subName) return;
      const val = `subservice:${s.name}::${subName}`;
      subServiceOptions.push({ value: val, label: `${s.name} → ${subName}` });
      knownValues.add(val);
    });
  });

  const adventureOptions = [];
  entCategories.forEach((c) => {
    if (!c?.id && !c?.name) return;
    const val = `adventure:cat:${c.id || c.name}`;
    adventureOptions.push({ value: val, label: `Adventure Category: ${c.name}` });
    knownValues.add(val);
  });
  entExperiences.forEach((e) => {
    if (!e?.id && !e?.title) return;
    const val = `adventure:exp:${e.id || e.title}`;
    adventureOptions.push({ value: val, label: `Activity: ${e.title}` });
    knownValues.add(val);
  });

  const backendExtras = (Array.isArray(routeCatalog) ? routeCatalog : []).filter(
    (r) => r?.value && !knownValues.has(r.value)
  );
  backendExtras.forEach((r) => knownValues.add(r.value));

  const savedCustomOptions = [];
  [...slides, ...offers].forEach((item) => {
    const r = String(item?.targetRoute || '').trim();
    if (r && !knownValues.has(r)) {
      knownValues.add(r);
      savedCustomOptions.push({ value: r, label: r });
    }
  });

  const trimmed = String(value || '').trim();
  const selectVal = knownValues.has(trimmed) ? trimmed : 'custom';

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-slate-600">Target Route *</label>
      <select
        className={inCls}
        value={selectVal}
        onChange={(e) => {
          const next = e.target.value;
          if (next === 'custom') {
            if (selectVal !== 'custom') onChange('');
          } else {
            onChange(next);
          }
        }}
      >
        <optgroup label="App Screens &amp; Tabs">
          {APP_ROUTES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </optgroup>
        {serviceOptions.length > 0 && (
          <optgroup label="Services (Book / Sub-Services Sheet)">
            {serviceOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </optgroup>
        )}
        {subServiceOptions.length > 0 && (
          <optgroup label="Sub-Services (Direct Detail)">
            {subServiceOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </optgroup>
        )}
        {inspectionOptions.length > 0 && (
          <optgroup label="Service Inspections (Quote Flow)">
            {inspectionOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </optgroup>
        )}
        {adventureOptions.length > 0 && (
          <optgroup label="Adventure Categories &amp; Activities">
            {adventureOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </optgroup>
        )}
        {backendExtras.length > 0 && (
          <optgroup label="Dynamic Routes">
            {backendExtras.map((o) => <option key={o.value} value={o.value}>{o.label || o.value}</option>)}
          </optgroup>
        )}
        {savedCustomOptions.length > 0 && (
          <optgroup label="Saved Custom Routes">
            {savedCustomOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </optgroup>
        )}
        <option value="custom">Custom Route / External URL...</option>
      </select>
      <input
        className={inCls}
        value={value}
        placeholder="e.g. bookings, service:Waterproofing, subservice:Civil::..., or https://..."
        onChange={(e) => onChange(e.target.value)}
      />
      <p className="text-[11px] text-slate-500">
        Dynamic presets pull live from Services, Sub-Services &amp; Adventures, or enter any custom route (<code className="font-mono">service:&lt;Name&gt;</code>, <code className="font-mono">subservice:&lt;Service&gt;::&lt;Sub&gt;</code>, <code className="font-mono">inspection:&lt;Name&gt;</code>, <code className="font-mono">adventure:exp:&lt;Id&gt;</code>, or <code className="font-mono">https://</code>).
      </p>
    </div>
  );
}

export default function StoreSettingsSection(props) {
  const API_BASE = props.API_BASE || '';
  const { showToastMsg = () => {}, fetchAllData, onNavigateTo } = props;

  const workspace = props.workspace || null; // 'construction' | 'adventure' | null
  const [serviceLang, setServiceLang] = useState(() => { try { return localStorage.getItem('hipro_service_lang') || 'en'; } catch { return 'en'; } });
  const toggleServiceLang = (lang) => { setServiceLang(lang); try { localStorage.setItem('hipro_service_lang', lang); } catch {} };
  const [mainTab, setMainTab] = useState(['direct-bookings', 'customer-activity', 'users'].includes(props.initialTab) ? props.initialTab : 'store');
  const [storeSubTab, setStoreSubTab] = useState(['services', 'slides', 'offers', 'adventure'].includes(props.initialTab) ? props.initialTab : (props.initialTab === 'adventure-bookings' ? 'adventure' : 'services'));

  useEffect(() => {
    if (!props.initialTab) return;
    if (['direct-bookings', 'customer-activity', 'users'].includes(props.initialTab)) {
      setMainTab(props.initialTab);
    } else if (props.initialTab === 'adventure-bookings') {
      setMainTab('store');
      setStoreSubTab('adventure');
      setEntViewMode('bookings');
    } else if (props.initialTab === 'adventure') {
      setMainTab('store');
      setStoreSubTab('adventure');
      setEntViewMode('catalog');
    } else if (['services', 'slides', 'offers'].includes(props.initialTab)) {
      setMainTab('store');
      setStoreSubTab(props.initialTab);
    } else if (props.initialTab === 'store-settings') {
      setMainTab('store');
    }
  }, [props.initialTab]);

  const [services, setServices] = useState(props.services || []);
  const [slides, setSlides] = useState(props.slides || []);
  const [routeCatalog, setRouteCatalog] = useState([]);
  const [offers, setOffers] = useState(props.offers || []);
  const [entCategories, setEntCategories] = useState(props.entCategories || []);
  const [entExperiences, setEntExperiences] = useState(props.entExperiences || []);
  const [entBookings, setEntBookings] = useState(props.entBookings || []);
  const [directBookings, setDirectBookings] = useState(props.directBookings || []);
  const [directStats, setDirectStats] = useState(null);
  const [users, setUsers] = useState(props.users || []);
  const [customerLeads, setCustomerLeads] = useState(props.customerLeads || []);
  const [activityStream, setActivityStream] = useState(props.activityStream || []);
  const [activityMetrics, setActivityMetrics] = useState({ activeCartLeads: 0, totalCartValue: 0, totalLeads: 0, topExplored: [] });
  const [vendors, setVendors] = useState(props.vendors || []);
  const [cities, setCities] = useState([]);

  useEffect(() => {
    if (Array.isArray(props.services)) setServices(props.services);
    if (Array.isArray(props.slides)) setSlides(props.slides);
    if (Array.isArray(props.offers)) setOffers(props.offers);
    if (Array.isArray(props.entCategories)) setEntCategories(props.entCategories);
    if (Array.isArray(props.entExperiences)) setEntExperiences(props.entExperiences);
    if (Array.isArray(props.entBookings)) setEntBookings(props.entBookings);
    if (Array.isArray(props.directBookings)) setDirectBookings(props.directBookings);
    if (Array.isArray(props.users)) setUsers(props.users);
    if (Array.isArray(props.customerLeads)) setCustomerLeads(props.customerLeads);
    if (Array.isArray(props.activityStream)) setActivityStream(props.activityStream);
    if (Array.isArray(props.vendors)) setVendors(props.vendors);
  }, [props.services, props.slides, props.offers, props.entCategories, props.entExperiences, props.entBookings, props.directBookings, props.users, props.customerLeads, props.activityStream, props.vendors]);

  const [offerCatFilter, setOfferCatFilter] = useState('ALL');
  const [entViewMode, setEntViewMode] = useState('catalog');
  const [entCatFilter, setEntCatFilter] = useState('ALL');
  const [entBookingFilter, setEntBookingFilter] = useState('ALL');
  const [entBookingSearch, setEntBookingSearch] = useState('');
  const [directFilter, setDirectFilter] = useState('ALL');
  const [directSearch, setDirectSearch] = useState('');
  const [activityView, setActivityView] = useState('leads');
  const [activityCity, setActivityCity] = useState('ALL');
  const [activitySearch, setActivitySearch] = useState('');
  const [activityLoading, setActivityLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [uploading, setUploading] = useState(false);

  const [serviceModal, setServiceModal] = useState({ open: false, editing: null });
  const [serviceForm, setServiceForm] = useState(DEF_SVC);
  const [subModal, setSubModal] = useState({ open: false, editing: null, parent: null });
  const [subForm, setSubForm] = useState(DEF_SUB);
  const [newField, setNewField] = useState(DEF_FIELD);
  const [slideModal, setSlideModal] = useState({ open: false, editing: null });
  const [slideForm, setSlideForm] = useState(DEF_SLIDE);
  const [offerModal, setOfferModal] = useState({ open: false, editing: null });
  const [offerForm, setOfferForm] = useState(DEF_OFFER);
  const [catModal, setCatModal] = useState({ open: false, editing: null });
  const [catForm, setCatForm] = useState(DEF_CAT);
  const [expModal, setExpModal] = useState({ open: false, editing: null });
  const [expForm, setExpForm] = useState(DEF_EXP);

  const [assignModal, setAssignModal] = useState(null);
  const [techForm, setTechForm] = useState({ vendorId: '', name: '', phone: '', role: 'Authorized Service Provider', rating: null });
  const [statusModal, setStatusModal] = useState(null);
  const [statusForm, setStatusForm] = useState({ status: '', reason: '' });
  const [refundModal, setRefundModal] = useState(null);
  const [refundForm, setRefundForm] = useState({ amount: '', reason: '' });
  const [adjustModal, setAdjustModal] = useState(null);
  const [adjustForm, setAdjustForm] = useState({ additionalAmount: '', note: '', customerApproved: false });
  const [bookingDrawer, setBookingDrawer] = useState(null);
  const [selectedLead, setSelectedLead] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedBookingIds, setSelectedBookingIds] = useState([]);
  const [deletingBookings, setDeletingBookings] = useState(false);
  const [userBookings, setUserBookings] = useState([]);
  const [userLoading, setUserLoading] = useState(false);

  const apiReq = async (path, options = {}) => {
    const res = await fetch(`${API_BASE}${path}`, { headers: options.body instanceof FormData ? undefined : { 'Content-Type': 'application/json', ...options.headers }, ...options });
    return res.json();
  };

  const fetchServices = async () => { try { const d = await apiReq('/api/v1/services'); if (d.success) setServices(d.services || []); } catch {} };
  const fetchSlides = async () => { try { const d = await apiReq('/api/v1/slides/admin'); if (d.success) setSlides(d.data || []); } catch {} };
  const fetchRouteCatalog = async () => { try { const d = await apiReq('/api/v1/slides/routes'); if (d.success && Array.isArray(d.routes)) setRouteCatalog(d.routes); } catch {} };
  const fetchOffers = async () => { try { const d = await apiReq('/api/v1/offers/admin'); if (d.success) setOffers(d.offers || []); } catch {} };
  const fetchUsers = async () => { try { const d = await apiReq('/api/v1/admin/users'); if (d.success) setUsers(d.data || []); } catch {} };
  const fetchEntAll = async () => {
    try {
      const [c, e, b] = await Promise.all([apiReq('/api/v1/ent/categories'), apiReq('/api/v1/ent/admin/experiences'), apiReq('/api/v1/ent/admin/bookings')]);
      if (c.success && c.data) setEntCategories(c.data);
      if (e.success && e.data) setEntExperiences(e.data);
      if (b.success && Array.isArray(b.bookings)) setEntBookings(b.bookings);
    } catch {}
  };
  const fetchDirectAll = async () => {
    try {
      const [b, s] = await Promise.all([apiReq('/api/v1/direct-bookings'), apiReq('/api/v1/direct-bookings/admin/stats')]);
      if (b.success) setDirectBookings(b.bookings || []);
      if (s.success) setDirectStats(s.stats || null);
    } catch {}
  };
  const fetchActivity = async (toast = false) => {
    setActivityLoading(true);
    try {
      const cq = activityCity !== 'ALL' ? `&city=${encodeURIComponent(activityCity)}` : '';
      const sq = activitySearch.trim() ? `&search=${encodeURIComponent(activitySearch.trim())}` : '';
      const [l, st] = await Promise.all([apiReq(`/api/v1/activity/admin/leads?${cq}${sq}`), apiReq(`/api/v1/activity/admin/stream?limit=100${cq}${sq}`)]);
      if (l.success) { setCustomerLeads(l.leads || []); if (l.metrics) setActivityMetrics(l.metrics); }
      if (st.success) setActivityStream(st.activities || []);
      if (toast) showToastMsg('Customer exploration & carts synced', 'success');
    } catch { if (toast) showToastMsg('Could not fetch customer activity', 'error'); }
    finally { setActivityLoading(false); }
  };
  const openUserDetail = async (userId) => {
    setUserLoading(true);
    try {
      const [u, b] = await Promise.all([apiReq(`/api/v1/admin/users/${userId}`), apiReq(`/api/v1/admin/users/${userId}/bookings`)]);
      if (u.success && u.data) { setSelectedUser(u.data); setUserBookings(b.success && Array.isArray(b.data) ? b.data : []); }
    } catch { showToastMsg('Failed to load user details', 'error'); }
    finally { setUserLoading(false); }
  };

  useEffect(() => {
    apiReq('/api/v1/vendors?includeLocalServices=true').then((d) => { const list = d.vendors || d.data; if (d.success && Array.isArray(list) && list.length > 0) setVendors(list); }).catch(() => {});
    apiReq('/api/v1/cities?all=true').then((d) => { if (d.success && Array.isArray(d.cities)) setCities(d.cities); }).catch(() => {});
    fetchDirectAll();
    if (!props.services?.length) fetchServices();
    if (!props.slides?.length) fetchSlides();
    fetchRouteCatalog();
    if (!props.offers?.length) fetchOffers();
    if (!props.entCategories?.length) fetchEntAll();
    if (!props.users?.length) fetchUsers();
  }, []);
  useEffect(() => { if (mainTab === 'customer-activity') fetchActivity(); }, [mainTab, activityCity]);

  const mutate = async (path, method, payload, successMsg, ...refreshers) => {
    try {
      const d = await apiReq(path, { method, body: payload !== undefined ? JSON.stringify(payload) : undefined });
      if (d.success) { showToastMsg(successMsg, 'success'); refreshers.forEach((fn) => fn?.()); return d; }
      showToastMsg(d.message || 'Action failed', 'error');
    } catch { showToastMsg('Network error performing action', 'error'); }
    return null;
  };
  const uploadMedia = async (file, folder, onSuccess) => {
    if (!file) return;
    setUploading(true);
    const fd = new FormData(); fd.append('file', file); fd.append('folder', folder);
    try {
      const d = await apiReq('/api/v1/upload', { method: 'POST', body: fd });
      const url = d.data?.url || d.url;
      if (d.success && url) await onSuccess(url);
      else showToastMsg(d.message || 'Image upload failed', 'error');
    } catch { showToastMsg('Error uploading image', 'error'); }
    finally { setUploading(false); }
  };

  const openWa = (phone, msg) => phone ? window.open(`https://wa.me/${cleanWa(phone)}?text=${encodeURIComponent(msg)}`, '_blank') : showToastMsg('No phone number recorded', 'error');
  const openWaLead = (lead) => openWa(lead.customerPhone, `Hello ${lead.customerName || 'there'}! Greetings from Hipro Projects. We noticed you were ${lead.exploredServices?.length ? `exploring ${lead.exploredServices.map((s) => s.name).slice(0, 2).join(' & ')} in ${lead.city}` : `exploring Hipro services in ${lead.city}`}.${lead.hasActiveCart ? ` You also have ${lead.cartItemCount} item(s) (₹${lead.cartTotal}) in your cart.` : ''} How can we help?`);
  const goChat = (payload) => onNavigateTo?.('chat', payload);

  const saveService = async (e) => {
    e.preventDefault();
    const ed = serviceModal.editing;
    if (await mutate(ed ? `/api/v1/admin/services/${ed.id}` : '/api/v1/admin/services', ed ? 'PUT' : 'POST', {
      code: serviceForm.code.toUpperCase().trim(), name: serviceForm.name.trim(), description: serviceForm.description.trim(),
      imageUrl: serviceForm.imageUrl.trim(), iconImage: serviceForm.imageUrl.trim(), icon: serviceForm.imageUrl.trim() || DEF_SVC_IMG, rating: parseFloat(serviceForm.rating) || 0,
    }, ed ? 'Service category updated!' : 'Service category created!', fetchServices, fetchAllData)) setServiceModal({ open: false, editing: null });
  };
  const makeReqField = (f) => ({ id: `${f.label.trim().toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now().toString().slice(-4)}`, label: f.label.trim(), fieldType: f.fieldType || 'text', options: f.fieldType === 'select' ? f.options.split(',').map((s) => s.trim()).filter(Boolean) : [], required: Boolean(f.required) });
  const addRequiredField = () => { if (!newField.label.trim()) return showToastMsg('Enter a question label', 'error'); setSubForm((p) => ({ ...p, requiredFields: [...(p.requiredFields || []), makeReqField(newField)] })); setNewField(DEF_FIELD); };
  const saveSubService = async (e) => {
    e.preventDefault();
    const reqFields = [...(subForm.requiredFields || []), ...(newField.label.trim() ? [makeReqField(newField)] : [])];
    const ed = subModal.editing;
    if (await mutate(ed ? `/api/v1/admin/sub-services/${ed.id}` : '/api/v1/admin/sub-services', ed ? 'PUT' : 'POST', {
      serviceId: subModal.parent?.id, titleEn: subForm.titleEn.trim(), titleHi: subForm.titleHi ? subForm.titleHi.trim() : null,
      desc: subForm.desc.trim(), image: subForm.image ? subForm.image.trim() : null, visitingCharge: Number.isFinite(parseFloat(subForm.visitingCharge)) ? Math.max(0, parseFloat(subForm.visitingCharge)) : 0,
      bookNowEnabled: Boolean(subForm.bookNowEnabled), getQuoteEnabled: Boolean(subForm.getQuoteEnabled),
      checklist: subForm.checklist ? subForm.checklist.split('\n').filter(Boolean) : [], requiredFields: reqFields,
    }, ed ? 'Sub-service updated' : 'Sub-service created', fetchServices, fetchAllData)) setSubModal({ open: false, editing: null, parent: null });
  };
  const saveSlide = async (e) => {
    e.preventDefault();
    if (!slideForm.title || !slideForm.imageUrl) return showToastMsg('Title and Image URL required', 'error');
    const ed = slideModal.editing;
    if (await mutate(ed ? `/api/v1/slides/admin/${ed.id}` : '/api/v1/slides/admin', ed ? 'PUT' : 'POST', slideForm, ed ? 'Slide updated!' : 'Slide created!', fetchSlides, fetchAllData)) setSlideModal({ open: false, editing: null });
  };
  const saveOffer = async (e) => {
    e.preventDefault();
    if (!offerForm.title || !offerForm.code) return showToastMsg('Offer Title and Coupon Code required', 'error');
    const ed = offerModal.editing;
    if (await mutate(ed ? `/api/v1/offers/admin/${ed.id}` : '/api/v1/offers/admin', ed ? 'PUT' : 'POST', offerForm, ed ? 'Offer updated!' : 'Offer created!', fetchOffers, fetchAllData)) setOfferModal({ open: false, editing: null });
  };
  const saveCategory = async (e) => {
    e.preventDefault();
    const ed = catModal.editing;
    if (await mutate(ed ? `/api/v1/ent/categories/${ed.id}` : '/api/v1/ent/categories', ed ? 'PUT' : 'POST', catForm, ed ? 'Category updated!' : 'Category created!', fetchEntAll, fetchAllData)) setCatModal({ open: false, editing: null });
  };
  const saveExperience = async (e) => {
    e.preventDefault();
    const ed = expModal.editing;
    const cat = entCategories.find((c) => c.id === expForm.categoryId);
    const { newGalleryUrl, ...restExp } = expForm;
    const cleanGallery = [
      ...(Array.isArray(restExp.gallery) ? restExp.gallery : []),
      ...(newGalleryUrl && newGalleryUrl.trim() ? [newGalleryUrl.trim()] : []),
    ].map((u) => String(u || '').trim()).filter(Boolean);
    if (await mutate(ed ? `/api/v1/ent/experiences/${ed.id}` : '/api/v1/ent/experiences', ed ? 'PUT' : 'POST', {
      ...restExp, gallery: [...new Set(cleanGallery)], category: cat?.name || 'Adventure', startingPrice: Number(expForm.startingPrice), originalPrice: expForm.originalPrice ? Number(expForm.originalPrice) : null,
    }, ed ? 'Activity updated!' : 'Activity added!', fetchEntAll, fetchAllData)) setExpModal({ open: false, editing: null });
  };

  const openAssignModalFor = (b) => {
    const mv = vendors.filter((v) => !isAdventureVendor(v)).find((v) => v.id === b.technicianId || v.phone === b.technicianPhone || v.name === b.technicianName);
    setTechForm({ vendorId: mv?.id || '', name: b.technicianName || mv?.name || '', phone: b.technicianPhone || mv?.phone || '', role: b.technicianRole || (mv ? `${mv.businessName || mv.name} • ${mv.specialization || 'Field Specialist'}` : 'Authorized Service Provider'), rating: Number(mv?.rating) > 0 ? Number(mv.rating) : null });
    setAssignModal(b);
  };
  const toggleBookingSelect = (id) => {
    setSelectedBookingIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };
  const toggleSelectAllBookings = () => {
    const visibleIds = filteredDirect.map((b) => b.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedBookingIds.includes(id));
    setSelectedBookingIds(allSelected ? [] : visibleIds);
  };
  const deleteSingleBooking = async (b) => {
    if (!window.confirm(`Delete booking #${b.bookingNumber} permanently?`)) return;
    setDeletingBookings(true);
    try {
      const d = await mutate(`/api/v1/direct-bookings/${b.id}`, 'DELETE', undefined, `Booking #${b.bookingNumber} deleted`, fetchDirectAll);
      if (d?.success) setSelectedBookingIds((prev) => prev.filter((id) => id !== b.id));
    } finally { setDeletingBookings(false); }
  };
  const deleteSelectedBookings = async () => {
    if (selectedBookingIds.length === 0) return;
    if (!window.confirm(`Delete ${selectedBookingIds.length} selected booking(s) permanently?`)) return;
    setDeletingBookings(true);
    try {
      const d = await mutate('/api/v1/direct-bookings/bulk-delete', 'POST', { ids: selectedBookingIds }, `${selectedBookingIds.length} booking(s) deleted`, fetchDirectAll);
      if (d?.success) setSelectedBookingIds([]);
    } finally { setDeletingBookings(false); }
  };
  const assignVendor = async (bookingId, payload) => {
    const d = await mutate(`/api/v1/direct-bookings/${bookingId}/technician`, 'PATCH', { ...payload, assignedBy: 'Admin Desk' }, `Vendor ${payload.technicianName} assigned!`, fetchDirectAll, fetchAllData);
    if (d?.booking && bookingDrawer?.id === bookingId) setBookingDrawer(d.booking);
    return Boolean(d);
  };
  const submitStatusUpdate = async (e) => {
    e.preventDefault();
    const d = await mutate(`/api/v1/direct-bookings/${statusModal.id}/status`, 'PATCH', { ...statusForm, updatedBy: 'Admin Desk' }, `Status updated to ${statusForm.status}`, fetchDirectAll, fetchAllData);
    if (d) { if (bookingDrawer?.id === statusModal.id) setBookingDrawer(d.booking || { ...bookingDrawer, status: statusForm.status }); setStatusModal(null); }
  };
  const submitRefund = async (e) => {
    e.preventDefault();
    const d = await mutate(`/api/v1/direct-bookings/${refundModal.id}/refund`, 'POST', { amount: parseFloat(refundForm.amount) || refundModal.onlinePaidAmount, reason: refundForm.reason, initiatedBy: 'Admin Desk' }, 'Refund processed!', fetchDirectAll, fetchAllData);
    if (d) { if (bookingDrawer?.id === refundModal.id) setBookingDrawer(d.booking || { ...bookingDrawer, paymentStatus: 'REFUNDED' }); setRefundModal(null); }
  };
  const submitAdjustCharge = async (e) => {
    e.preventDefault();
    const amt = parseFloat(adjustForm.additionalAmount);
    if (isNaN(amt) || amt < 0) return showToastMsg('Enter a valid amount', 'error');
    const previous = parseFloat(adjustModal.additionalWorkAmount) || 0;
    if (amt > previous && !adjustForm.customerApproved) {
      return showToastMsg('Tick the customer approval box before raising the on-site charge', 'error');
    }
    const d = await mutate(`/api/v1/direct-bookings/${adjustModal.id}/additional-work`, 'PATCH', { additionalWorkAmount: amt, note: adjustForm.note.trim() || 'Additional work performed on site', customerApproved: !!adjustForm.customerApproved, updatedBy: 'Admin Desk' }, 'Charges adjusted', fetchDirectAll, fetchAllData);
    if (d) { if (bookingDrawer?.id === adjustModal.id) setBookingDrawer(d.booking || { ...bookingDrawer, additionalWorkAmount: amt }); setAdjustModal(null); }
  };

  const filteredOffers = offers.filter((o) => offerCatFilter === 'ALL' || (o.category || 'General').toLowerCase() === offerCatFilter.toLowerCase());
  const filteredDirect = directBookings.filter((b) => (directFilter === 'ALL' || (directFilter === 'REFUNDED' ? b.paymentStatus === 'REFUNDED' : b.status === directFilter)) && (!directSearch.trim() || [b.bookingNumber, b.customerName, b.customerPhone, b.subServiceName].some((v) => String(v || '').toLowerCase().includes(directSearch.trim().toLowerCase()))));
  const filteredEntBookings = entBookings.filter((b) => (entBookingFilter === 'ALL' || (b.status || '').toUpperCase() === entBookingFilter) && (!entBookingSearch.trim() || [b.bookingCode, b.travelerName, b.travelerPhone, b.experienceTitle, b.city].some((v) => String(v || '').toLowerCase().includes(entBookingSearch.trim().toLowerCase()))));
  const filteredUsers = users.filter((u) => !userSearch.trim() || `${u.name || ''} ${u.phoneNumber || ''} ${(u.address || []).map((a) => `${a.type || ''} ${a.address || ''} ${a.city || ''}`).join(' ')}`.toLowerCase().includes(userSearch.trim().toLowerCase()));

  const navItems = [
    { key: 'store', label: 'Store & Catalog', icon: Store },
    { key: 'direct-bookings', label: 'Quick / Instant Bookings', icon: Zap, count: directBookings.length },
    { key: 'customer-activity', label: 'Customer Activity', icon: Activity, count: customerLeads.length },
    { key: 'users', label: 'Customers', icon: Users, count: users.length },
  ];

  return (
    <div className="space-y-4 text-slate-800">
      {workspace !== 'adventure' && (
      <div className="bg-white border border-slate-200 rounded-xl p-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {navItems.map(({ key, label, icon: Icon, count }) => (
            <button key={key} onClick={() => setMainTab(key)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${mainTab === key ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
              <Icon className="w-3.5 h-3.5" /><span>{label}</span>
              {typeof count === 'number' && <span className={`px-1.5 py-0.5 rounded text-xs ${mainTab === key ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-600'}`}>{count}</span>}
            </button>
          ))}
        </div>
        {props.currentUserRole && <span className="text-xs text-slate-500 px-2">Role: <strong className="text-slate-700">{props.currentUserRole}</strong></span>}
      </div>
      )}

      {/* TAB 1: STORE & CATALOG */}
      {mainTab === 'store' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
            {workspace === 'adventure' ? (
              <div className="flex flex-wrap gap-1.5">
                <button onClick={() => setEntViewMode('bookings')} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${entViewMode === 'bookings' ? 'bg-[#0F766E] text-white border-[#0F766E]' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
                  Bookings &amp; Passes ({entBookings.length})
                </button>
                <button onClick={() => setEntViewMode('catalog')} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${entViewMode === 'catalog' ? 'bg-[#0F766E] text-white border-[#0F766E]' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
                  Activities &amp; Categories ({entExperiences.length})
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: 'services', label: `Services (${services.length})`, icon: Wrench },
                  { key: 'slides', label: `Slides (${slides.length})`, icon: Sparkles },
                  { key: 'offers', label: `Offers (${offers.length})`, icon: Tag },
                  ...(workspace === 'construction' ? [] : [{ key: 'adventure', label: `Adventure (${entExperiences.length})`, icon: Compass }]),
                ].map(({ key, label, icon: Icon }) => (
                  <button key={key} onClick={() => setStoreSubTab(key)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${storeSubTab === key ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
                    <Icon className="w-3.5 h-3.5" /><span>{label}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center gap-2">
              {storeSubTab === 'services' && (<div className="flex items-center gap-2"><div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium"><button type="button" onClick={() => toggleServiceLang('en')} className={`px-2.5 py-1 rounded-md transition-colors ${serviceLang === 'en' ? 'bg-white text-slate-900 shadow-sm font-semibold' : 'text-slate-600 hover:text-slate-900'}`}>English</button><button type="button" onClick={() => toggleServiceLang('hi')} className={`px-2.5 py-1 rounded-md transition-colors ${serviceLang === 'hi' ? 'bg-white text-slate-900 shadow-sm font-semibold' : 'text-slate-600 hover:text-slate-900'}`}>हिंदी</button></div><button onClick={() => { setServiceForm(DEF_SVC); setServiceModal({ open: true, editing: null }); }} className={btnPri}><Plus className="w-3.5 h-3.5" />Add Service</button></div>)}
              {storeSubTab === 'slides' && <button onClick={() => { setSlideForm({ ...DEF_SLIDE, order: slides.length + 1 }); setSlideModal({ open: true, editing: null }); }} className={btnPri}><Plus className="w-3.5 h-3.5" />Add Slide</button>}
              {storeSubTab === 'offers' && <button onClick={() => { setOfferForm({ ...DEF_OFFER, order: offers.length + 1 }); setOfferModal({ open: true, editing: null }); }} className={btnPri}><Plus className="w-3.5 h-3.5" />Create Offer</button>}
              {storeSubTab === 'adventure' && (
                <>
                  <button onClick={() => { setCatForm(DEF_CAT); setCatModal({ open: true, editing: null }); }} className={btnSec}><Plus className="w-3.5 h-3.5" />Category</button>
                  <button onClick={() => { setExpForm({ ...DEF_EXP, categoryId: entCategories[0]?.id || 'cat_air_sports' }); setExpModal({ open: true, editing: null }); }} className={btnPri}><Plus className="w-3.5 h-3.5" />Add Sport</button>
                </>
              )}
            </div>
          </div>

          {storeSubTab === 'services' && (services.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">No service categories configured yet.</div>
          ) : services.map((svc) => (
            <div key={svc.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img src={svc.imageUrl || svc.iconImage || svc.icon || DEF_SVC_IMG} alt={svc.name} className="w-10 h-10 rounded-lg object-cover border border-slate-200 bg-white" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{svc.name} <span className="text-xs font-mono text-slate-500">({svc.code})</span></div>
                    <div className="text-xs text-slate-500">{svc.description || 'No description'}{Number(svc.rating) > 0 ? ` • ★ ${svc.rating}` : ''}</div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className={`${btnSec} cursor-pointer`}><Upload className="w-3.5 h-3.5" />Image<input type="file" accept="image/*" className="hidden" onChange={(e) => uploadMedia(e.target.files?.[0], '/services', (url) => mutate(`/api/v1/admin/services/${svc.id}`, 'PUT', { imageUrl: url, iconImage: url, icon: url }, `${svc.name} image updated`, fetchServices))} /></label>
                  <button onClick={() => { setServiceForm({ code: svc.code || '', name: svc.name || '', description: svc.description || '', imageUrl: svc.imageUrl || svc.iconImage || '', rating: Number(svc.rating) > 0 ? svc.rating : '' }); setServiceModal({ open: true, editing: svc }); }} className={btnSec}><Edit3 className="w-3.5 h-3.5" />Edit</button>
                  <button onClick={() => { setSubForm(DEF_SUB); setNewField(DEF_FIELD); setSubModal({ open: true, editing: null, parent: svc }); }} className={btnPri}><Plus className="w-3.5 h-3.5" />Sub-Service</button>
                  <button onClick={() => window.confirm('Delete this service category and all its sub-services?') && mutate(`/api/v1/admin/services/${svc.id}`, 'DELETE', undefined, 'Service category deleted', fetchServices, fetchAllData)} className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
              <Tbl bare cols={['Sub-Service', 'Visiting Fee', 'Modes', 'Questions', 'Status', 'Actions']} empty="No sub-services yet." count={(svc.subServices || []).length}>
                {(svc.subServices || []).map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3"><div className="font-medium text-slate-900">{serviceLang === 'hi' ? (sub.titleHi || sub.titleEn) : (sub.titleEn || sub.titleHi)}</div><div className="text-slate-500 line-clamp-2 max-w-md">{sub.desc}</div></td>
                    <td className="py-2.5 px-3 font-mono font-semibold">₹{sub.visitingCharge ?? 0}</td>
                    <td className="py-2.5 px-3 text-slate-600">{[sub.bookNowEnabled !== false && 'Book Now', sub.getQuoteEnabled !== false && 'Get Quote'].filter(Boolean).join(', ') || 'None'}</td>
                    <td className="py-2.5 px-3 text-slate-600">{Array.isArray(sub.requiredFields) ? sub.requiredFields.length : 0} fields</td>
                    <td className="py-2.5 px-3"><ToggleSwitch checked={sub.isActive !== false} onLabel="Active" offLabel="Inactive" onChange={() => mutate(`/api/v1/admin/sub-services/${sub.id}`, 'PUT', { isActive: !sub.isActive }, `Sub-service marked ${!sub.isActive ? 'Active' : 'Inactive'}`, fetchServices)} /></td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <label className="inline-flex p-1.5 text-slate-500 hover:text-blue-600 cursor-pointer" title="Upload image"><Upload className="w-3.5 h-3.5" /><input type="file" accept="image/*" className="hidden" onChange={(e) => uploadMedia(e.target.files?.[0], '/subservices', (url) => mutate(`/api/v1/admin/sub-services/${sub.id}`, 'PUT', { image: url }, `${sub.titleEn} image updated`, fetchServices))} /></label>
                      <button onClick={() => {
                        const rf = Array.isArray(sub.requiredFields) ? sub.requiredFields : (typeof sub.requiredFields === 'string' && sub.requiredFields.trim() ? JSON.parse(sub.requiredFields) : []);
                        setSubForm({ titleEn: sub.titleEn || '', titleHi: sub.titleHi || '', desc: sub.desc || '', image: sub.image || '', visitingCharge: sub.visitingCharge ?? 0, bookNowEnabled: sub.bookNowEnabled !== false, getQuoteEnabled: sub.getQuoteEnabled !== false, checklist: Array.isArray(sub.checklist) ? sub.checklist.join('\n') : '', requiredFields: rf });
                        setNewField(DEF_FIELD); setSubModal({ open: true, editing: sub, parent: svc });
                      }} className="p-1.5 text-slate-500 hover:text-blue-600"><Edit3 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => window.confirm('Delete this sub-service?') && mutate(`/api/v1/admin/sub-services/${sub.id}`, 'DELETE', undefined, 'Sub-service deleted', fetchServices, fetchAllData)} className="p-1.5 text-red-500 hover:text-red-700"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                ))}
              </Tbl>
            </div>
          )))}

          {storeSubTab === 'slides' && (
            <Tbl cols={['Banner', 'Headline & Badge', 'Target Route', 'Order', 'Status', 'Actions']} empty="No slides added yet." count={slides.length}>
              {slides.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3"><img src={s.imageUrl} alt={s.title} className="w-20 h-11 rounded object-cover border border-slate-200" /></td>
                  <td className="py-2.5 px-3"><div className="font-semibold text-slate-900">{s.title} {s.badgeText && <span className="ml-1 px-1.5 py-0.5 bg-amber-50 text-amber-700 rounded border border-amber-200">{s.badgeText}</span>}</div><div className="text-slate-500">{s.subtitle || '—'}</div></td>
                  <td className="py-2.5 px-3"><div className="font-mono text-blue-700">{s.targetRoute}</div><div className="text-[11px] text-slate-400 capitalize">{s.section || 'services'}</div></td>
                  <td className="py-2.5 px-3 font-mono">{s.order || 1}</td>
                  <td className="py-2.5 px-3"><ToggleSwitch checked={Boolean(s.isActive)} onLabel="Active" offLabel="Inactive" onChange={() => mutate(`/api/v1/slides/admin/${s.id}`, 'PUT', { isActive: !s.isActive }, `Slide ${!s.isActive ? 'Active' : 'Inactive'}`, fetchSlides)} /></td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <button onClick={() => { setSlideForm({ title: s.title || '', subtitle: s.subtitle || '', imageUrl: s.imageUrl || '', targetRoute: s.targetRoute || 'create_inspection', section: s.section || 'services', badgeText: s.badgeText || '', order: s.order || 1, isActive: s.isActive !== false }); setSlideModal({ open: true, editing: s }); }} className="p-1.5 text-slate-500 hover:text-blue-600"><Edit3 className="w-3.5 h-3.5" /></button>
                    <button onClick={() => window.confirm('Delete this slide?') && mutate(`/api/v1/slides/admin/${s.id}`, 'DELETE', undefined, 'Slide deleted', fetchSlides, fetchAllData)} className="p-1.5 text-red-500 hover:text-red-700"><Trash2 className="w-3.5 h-3.5" /></button>
                  </td>
                </tr>
              ))}
            </Tbl>
          )}

          {storeSubTab === 'offers' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {['ALL', 'Trending', 'Waterproofing', 'Civil', 'Renovation'].map((c) => (
                  <button key={c} onClick={() => setOfferCatFilter(c)} className={`px-3 py-1 rounded-lg text-xs font-medium border ${offerCatFilter === c ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200'}`}>{c === 'ALL' ? 'All Categories' : c}</button>
                ))}
              </div>
              <Tbl cols={['Offer', 'Category', 'Code & Discount', 'Min / Expiry', 'Status', 'Actions']} empty="No offers found." count={filteredOffers.length}>
                {filteredOffers.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3"><div className="font-semibold text-slate-900">{o.title}</div><div className="text-slate-500">{o.subtitle || '—'}</div></td>
                    <td className="py-2.5 px-3">{o.category || 'General'}</td>
                    <td className="py-2.5 px-3"><span className="font-mono font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">{o.code}</span><span className="ml-2 font-medium text-slate-700">{o.discount}</span></td>
                    <td className="py-2.5 px-3 text-slate-600">₹{o.minAmount || 0} min • {o.validTill || 'N/A'}</td>
                    <td className="py-2.5 px-3"><ToggleSwitch checked={Boolean(o.isActive)} onLabel="Active" offLabel="Inactive" onChange={() => mutate(`/api/v1/offers/admin/${o.id}`, 'PUT', { isActive: !o.isActive }, `Offer ${!o.isActive ? 'Active' : 'Inactive'}`, fetchOffers)} /></td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button onClick={() => { setOfferForm({ title: o.title || '', subtitle: o.subtitle || '', category: o.category || 'Trending', discount: o.discount || '', code: o.code || '', badge: o.badge || '', imageUrl: o.imageUrl || '', minAmount: o.minAmount || 0, validTill: o.validTill || '', targetRoute: o.targetRoute || 'create_inspection', terms: o.terms || '', order: o.order || 1, isActive: o.isActive !== false }); setOfferModal({ open: true, editing: o }); }} className="p-1.5 text-slate-500 hover:text-blue-600"><Edit3 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => window.confirm('Delete this offer?') && mutate(`/api/v1/offers/admin/${o.id}`, 'DELETE', undefined, 'Offer deleted', fetchOffers, fetchAllData)} className="p-1.5 text-red-500 hover:text-red-700"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                ))}
              </Tbl>
            </div>
          )}

          {storeSubTab === 'adventure' && (
            <div className="space-y-4">
              {workspace !== 'adventure' && (
                <div className="flex gap-2">
                  <button onClick={() => setEntViewMode('catalog')} className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${entViewMode === 'catalog' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200'}`}>Catalog & Categories</button>
                  <button onClick={() => setEntViewMode('bookings')} className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${entViewMode === 'bookings' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200'}`}>Customer Bookings ({entBookings.length})</button>
                </div>
              )}
              {entViewMode === 'catalog' ? (
                <div className="space-y-4">
                  <Tbl cols={['Category', 'Tagline', 'Icon', 'Actions']} empty="No adventure categories." count={entCategories.length} header={<div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">Adventure Categories ({entCategories.length})</div>}>
                    {entCategories.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-semibold text-slate-900">{c.name}</td><td className="py-2 px-3 text-slate-600">{c.tagline || '—'}</td><td className="py-2 px-3 font-mono text-slate-500">{c.icon}</td>
                        <td className="py-2 px-3 text-right">
                          <button onClick={() => { setCatForm({ name: c.name || '', tagline: c.tagline || '', icon: c.icon || 'paragliding', color: c.color || '#E11D48', imageUrl: c.imageUrl || '' }); setCatModal({ open: true, editing: c }); }} className="p-1.5 text-slate-500 hover:text-blue-600"><Edit3 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => window.confirm('Delete this category?') && mutate(`/api/v1/ent/categories/${c.id}`, 'DELETE', undefined, 'Category removed', fetchEntAll)} className="p-1.5 text-red-500 hover:text-red-700"><Trash2 className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    ))}
                  </Tbl>
                  <Tbl cols={['Sport Activity', 'Category & City', 'Price', 'Operator', 'Status', 'Actions']} empty="No adventure activities." count={entExperiences.length} header={
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-700">Sports & Experiences ({entExperiences.length})</span>
                      <select value={entCatFilter} onChange={(e) => setEntCatFilter(e.target.value)} className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg bg-white"><option value="ALL">All Categories</option>{entCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                    </div>
                  }>
                    {entExperiences.filter((x) => entCatFilter === 'ALL' || x.categoryId === entCatFilter).map((x) => (
                      <tr key={x.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3"><div className="font-semibold text-slate-900">{x.title} {x.isFeatured && <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">Featured</span>} {(x.gallery?.length || x.galleryImages?.length || 0) > 0 && <span className="ml-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">{1 + (x.gallery?.length || x.galleryImages?.length || 0)} photos</span>}</div><div className="text-slate-500">{x.duration || x.tagline || '—'}</div></td>
                        <td className="py-2.5 px-3">{x.category} • {x.city}</td>
                        <td className="py-2.5 px-3 font-mono font-semibold">₹{x.startingPrice}{x.originalPrice ? <span className="ml-1 text-slate-400 line-through font-normal">₹{x.originalPrice}</span> : ''}</td>
                        <td className="py-2.5 px-3 text-slate-600">{x.vendorBusiness || x.vendorName || '—'} {x.vendorPhone && `(${x.vendorPhone})`}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {x.isActive === false ? (
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${x.approvalStatus === 'PENDING_APPROVAL' ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                              {x.approvalStatus === 'PENDING_APPROVAL' ? 'Pending Approval' : 'Hidden'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">Live</span>
                          )}
                          {x.submittedByVendor && <div className="text-[10px] text-slate-400 mt-0.5">Vendor submitted</div>}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <button onClick={() => mutate(`/api/v1/ent/experiences/${x.id}/toggle`, 'PATCH', { field: 'isActive' }, x.isActive === false ? 'Activity approved & live!' : 'Activity hidden from app', fetchEntAll)} className={`mr-1 px-2 py-1 text-[11px] font-semibold rounded border ${x.isActive === false ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'}`}>{x.isActive === false ? 'Approve' : 'Hide'}</button>
                          <button onClick={() => { setExpForm({ title: x.title || '', tagline: x.tagline || '', city: x.city || 'Dehradun', locationDetails: x.locationDetails || '', categoryId: x.categoryId || entCategories[0]?.id || '', startingPrice: x.startingPrice || '', originalPrice: x.originalPrice || '', duration: x.duration || '', imageUrl: x.imageUrl || '', gallery: Array.isArray(x.gallery) ? x.gallery : (Array.isArray(x.galleryImages) ? x.galleryImages : []), newGalleryUrl: '', discountBadge: x.discountBadge || '', isFeatured: !!x.isFeatured, vendorId: x.vendorId || '', vendorName: x.vendorName || '', vendorBusiness: x.vendorBusiness || '', vendorPhone: x.vendorPhone || '' }); setExpModal({ open: true, editing: x }); }} className="p-1.5 text-slate-500 hover:text-blue-600"><Edit3 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => window.confirm('Delete this sport activity?') && mutate(`/api/v1/ent/experiences/${x.id}?permanent=true`, 'DELETE', undefined, 'Activity removed', fetchEntAll)} className="p-1.5 text-red-500 hover:text-red-700"><Trash2 className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    ))}
                  </Tbl>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1">{['ALL', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED'].map((st) => <button key={st} onClick={() => setEntBookingFilter(st)} className={`px-2.5 py-1 rounded text-xs font-medium border ${entBookingFilter === st ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'}`}>{st}</button>)}</div>
                    <input value={entBookingSearch} onChange={(e) => setEntBookingSearch(e.target.value)} placeholder="Search code, traveler, sport..." className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg w-64" />
                  </div>
                  <Tbl cols={['Pass & Activity', 'Traveler', 'Date & Guests', 'Total', 'Status', 'Dispatch']} empty="No adventure bookings found." count={filteredEntBookings.length}>
                    {filteredEntBookings.map((b) => (
                      <tr key={b.id || b.bookingCode} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3"><div className="font-mono font-semibold text-blue-700">{b.bookingCode || b.id}</div><div className="font-medium text-slate-900">{b.experienceTitle} ({b.city})</div></td>
                        <td className="py-2.5 px-3"><div>{b.travelerName}</div><div className="font-mono text-slate-500">{b.travelerPhone}</div></td>
                        <td className="py-2.5 px-3">{b.travelDate} • {b.timeSlot} ({b.guests || b.guestsCount || 1})</td>
                        <td className="py-2.5 px-3 font-mono font-semibold">₹{b.totalAmount || b.price}</td>
                        <td className="py-2.5 px-3"><select value={b.status || 'CONFIRMED'} onChange={(e) => mutate(`/api/v1/ent/admin/bookings/${b.id || b.bookingCode}/status`, 'PATCH', { status: e.target.value }, `Booking marked ${e.target.value}`, fetchEntAll)} className="px-2 py-1 text-xs border border-slate-300 rounded bg-white">{['CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED'].map((st) => <option key={st} value={st}>{st}</option>)}</select></td>
                        <td className="py-2.5 px-3 text-right space-x-1 whitespace-nowrap">
                          <button onClick={() => openWa(b.vendorPhone, `*NEW ADVENTURE BOOKING*\nPass Code: #${b.bookingCode}\nActivity: ${b.experienceTitle || b.title} (${b.category})\nTraveler: ${b.travelerName} (${b.travelerPhone})\nDate & Slot: ${b.travelDate} at ${b.timeSlot}\nGuests: ${b.guestsCount || b.guests || 1}\nBase Camp: ${b.reportingPoint || 'N/A'}\nTotal: ₹${b.totalAmount} (${b.paymentStatus || 'PAID'})`)} className="px-2 py-1 text-xs font-medium text-white bg-emerald-600 rounded">Notify Vendor</button>
                          <button onClick={() => openWa(b.travelerPhone, `*HIPRO ADVENTURE PASS CONFIRMED*\nHello ${b.travelerName}!\nBooking #${b.bookingCode} for *${b.experienceTitle || b.title}* is confirmed.\nDate: ${b.travelDate} | Slot: ${b.timeSlot} | Guests: ${b.guestsCount || b.guests || 1}\nReporting Point: ${b.reportingPoint || 'Base Camp'}\nOperator: ${b.vendorBusiness || b.vendorName} (${b.vendorPhone})`)} className="px-2 py-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded">Send Pass</button>
                        </td>
                      </tr>
                    ))}
                  </Tbl>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: QUICK / INSTANT BOOKINGS */}
      {mainTab === 'direct-bookings' && (
        <div className="space-y-4">
          <div className="bg-sky-50 border border-sky-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-900">
            <span><strong>Quick / Instant Service Bookings:</strong> Customer paid a fixed visiting charge directly — assign an authorized <strong>Vendor</strong> directly here (no Site Engineer or Purchaser required).</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              ['Total Orders', directStats?.total ?? directBookings.length, 'text-slate-900'],
              ['Confirmed', directStats?.confirmed ?? 0, 'text-amber-700'],
              ['Assigned', directStats?.assigned ?? 0, 'text-blue-700'],
              ['Completed', directStats?.completed ?? 0, 'text-emerald-700'],
              ['Refunded', directStats?.refunded ?? 0, 'text-red-700'],
              ['Net Revenue', `₹${(directStats?.netRevenue || 0).toLocaleString('en-IN')}`, 'text-slate-900'],
            ].map(([label, val, cls]) => (
              <div key={label} className="bg-white border border-slate-200 rounded-xl p-3"><div className="text-xs text-slate-500">{label}</div><div className={`text-lg font-bold font-mono mt-1 ${cls}`}>{val}</div></div>
            ))}
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1">{['ALL', 'CONFIRMED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'REFUNDED'].map((st) => <button key={st} onClick={() => setDirectFilter(st)} className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${directFilter === st ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'}`}>{st}</button>)}</div>
            <div className="flex items-center gap-2">
              <input value={directSearch} onChange={(e) => setDirectSearch(e.target.value)} placeholder="Search #, customer, phone..." className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg w-56" />
              <button type="button" onClick={toggleSelectAllBookings} className={btnSec}>
                {filteredDirect.length > 0 && filteredDirect.every((b) => selectedBookingIds.includes(b.id)) ? 'Clear All' : 'Select All'}
              </button>
              {selectedBookingIds.length > 0 && (
                <button type="button" disabled={deletingBookings} onClick={deleteSelectedBookings} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white">
                  <Trash2 className="w-3.5 h-3.5" />
                  {deletingBookings ? 'Deleting...' : `Delete (${selectedBookingIds.length})`}
                </button>
              )}
              <button onClick={() => { fetchDirectAll(); showToastMsg('Bookings refreshed', 'info'); }} className={btnSec}><RefreshCw className="w-3.5 h-3.5" />Refresh</button>
            </div>
          </div>
          <Tbl cols={['', 'Booking', 'Service', 'Customer', 'Slot', 'Payment', 'Vendor', 'Status', 'Actions']} empty="No direct bookings match filters." count={filteredDirect.length}>
            {filteredDirect.map((b) => (
              <tr key={b.id} className={`hover:bg-slate-50 ${selectedBookingIds.includes(b.id) ? 'bg-red-50/40' : ''}`}>
                <td className="py-2.5 px-3 w-8"><input type="checkbox" checked={selectedBookingIds.includes(b.id)} onChange={() => toggleBookingSelect(b.id)} className="rounded border-slate-300 text-blue-600 focus:ring-blue-500" aria-label={`Select ${b.bookingNumber}`} /></td>
                <td className="py-2.5 px-3 font-mono font-semibold text-blue-700">{b.bookingNumber}</td>
                <td className="py-2.5 px-3"><div className="font-medium text-slate-900">{b.subServiceName}</div><div className="text-slate-500">{b.serviceName}</div></td>
                <td className="py-2.5 px-3"><div className="font-medium text-slate-900">{b.customerName}</div><div className="font-mono text-slate-500">{b.customerPhone}</div></td>
                <td className="py-2.5 px-3"><div>{b.scheduledDate}</div><div className="text-slate-500">{b.scheduledSlot}</div></td>
                <td className="py-2.5 px-3 font-mono"><div className="font-semibold">₹{b.onlinePaidAmount || b.visitingCharge}</div>{b.additionalWorkAmount > 0 && <div className="text-amber-700">+₹{b.additionalWorkAmount}</div>}</td>
                <td className="py-2.5 px-3">
                  {b.technicianName ? (
                    <div><div className="font-medium text-slate-900">{b.technicianName}</div><button onClick={() => openAssignModalFor(b)} className="text-blue-600 hover:underline">Change</button></div>
                  ) : (
                    <select value="" onChange={(e) => {
                      const v = vendors.filter((x) => !isAdventureVendor(x)).find((x) => x.id === e.target.value);
                      if (e.target.value === '__modal__') openAssignModalFor(b);
                      else if (v && window.confirm(`Assign ${v.businessName || v.name} (${v.phone}) to #${b.bookingNumber}?`)) assignVendor(b.id, { technicianId: v.id, technicianName: v.name, technicianPhone: v.phone, technicianRole: `${v.businessName || v.name} • ${v.specialization || 'Authorized Specialist'}`, technicianRating: Number(v.rating) > 0 ? Number(v.rating) : null });
                    }} className="px-2 py-1 text-xs border border-amber-300 bg-amber-50 rounded">
                      <option value="">Assign vendor...</option>
                      {vendors.filter((v) => v.status === 'active' && !isAdventureVendor(v)).map((v) => <option key={v.id} value={v.id}>{v.name} ({v.city})</option>)}
                      <option value="__modal__">Open Modal...</option>
                    </select>
                  )}
                </td>
                <td className="py-2.5 px-3"><span className={`px-2 py-0.5 rounded border font-medium ${tone(b.paymentStatus === 'REFUNDED' ? 'REFUNDED' : b.status)}`}>{b.paymentStatus === 'REFUNDED' ? `REFUNDED ₹${b.refundAmount}` : b.status}</span></td>
                <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1">
                  <button onClick={() => goChat(b)} title="Chat" className="p-1 text-blue-600 hover:bg-blue-50 rounded"><MessageCircle className="w-4 h-4 inline" /></button>
                  <button onClick={() => setBookingDrawer(b)} title="Details" className="p-1 text-slate-600 hover:bg-slate-100 rounded"><Eye className="w-4 h-4 inline" /></button>
                  <button onClick={() => openAssignModalFor(b)} title="Assign Vendor" className="p-1 text-slate-600 hover:bg-slate-100 rounded"><HardHat className="w-4 h-4 inline" /></button>
                  <button onClick={() => { setStatusModal(b); setStatusForm({ status: '', reason: '' }); }} title="Update Status" className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"><CheckCircle2 className="w-4 h-4 inline" /></button>
                  {b.paymentStatus !== 'REFUNDED' && <button onClick={() => { setRefundModal(b); setRefundForm({ amount: Math.max(0, (b.onlinePaidAmount || b.visitingCharge || 199) - (b.refundAmount || 0)), reason: 'Technician unavailable / Customer cancellation' }); }} title="Refund" className="p-1 text-red-600 hover:bg-red-50 rounded"><RotateCcw className="w-4 h-4 inline" /></button>}
                  <button type="button" disabled={deletingBookings} onClick={() => deleteSingleBooking(b)} title="Delete Booking" className="p-1 text-red-600 hover:bg-red-50 disabled:opacity-50 rounded"><Trash2 className="w-4 h-4 inline" /></button>
                </td>
              </tr>
            ))}
          </Tbl>
        </div>
      )}

      {/* TAB 3: CUSTOMER ACTIVITY */}
      {mainTab === 'customer-activity' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button onClick={() => setActivityView('leads')} className={`px-3.5 py-2 rounded-lg text-sm font-medium border ${activityView === 'leads' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200'}`}>Leads ({customerLeads.length})</button>
              <button onClick={() => setActivityView('stream')} className={`px-3.5 py-2 rounded-lg text-sm font-medium border ${activityView === 'stream' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200'}`}>Live Stream ({activityStream.length})</button>
              <select value={activityCity} onChange={(e) => setActivityCity(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"><option value="ALL">All Cities</option>{cities.filter((c) => c.isActive !== false).map((c) => <option key={c.id || c.name} value={c.name}>{c.name}</option>)}</select>
            </div>
            <div className="flex items-center gap-2">
              <input value={activitySearch} onChange={(e) => setActivitySearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && fetchActivity()} placeholder="Search lead, phone, service..." className="px-3 py-2 text-sm border border-slate-300 rounded-lg w-64" />
              <button onClick={() => fetchActivity(true)} disabled={activityLoading} className={btnSec}><RefreshCw className={`w-3.5 h-3.5 ${activityLoading ? 'animate-spin' : ''}`} />Sync</button>
              <button onClick={() => window.confirm('Clear old exploration logs?') && mutate('/api/v1/activity/admin/clear', 'DELETE', undefined, 'Activity logs cleared', fetchActivity)} className="p-1.5 text-red-600 border border-slate-200 rounded-lg hover:bg-red-50" title="Clear logs"><Trash2 className="w-4 h-4" /></button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-3"><div className="text-sm text-slate-500">Active Carts Pipeline</div><div className="text-lg font-bold text-emerald-700 mt-0.5">{activityMetrics.activeCartLeads || 0} carts (₹{(activityMetrics.totalCartValue || 0).toLocaleString('en-IN')})</div></div>
            <div className="bg-white border border-slate-200 rounded-xl p-3"><div className="text-sm text-slate-500">Unique Exploring Leads</div><div className="text-lg font-bold text-blue-700 mt-0.5">{activityMetrics.totalLeads || customerLeads.length}</div></div>
            <div className="bg-white border border-slate-200 rounded-xl p-3"><div className="text-sm text-slate-500">Top Explored</div><div className="text-sm font-medium text-slate-800 mt-1 truncate">{(activityMetrics.topExplored || []).map((i) => `${i.name} (${i.count})`).join(', ') || 'Collecting signals...'}</div></div>
          </div>
          {activityView === 'leads' ? (
            <Tbl cols={['Customer & City', 'Phone', 'Active Cart', 'Explored Services', 'Actions']} empty="No customer activity recorded yet." count={customerLeads.length}>
              {customerLeads.map((lead) => (
                <tr key={lead.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3"><div className="font-semibold text-slate-900">{lead.customerName || 'Guest'}</div><div className="text-slate-500">{lead.city} • {lead.isRegistered ? 'Registered' : 'Guest'}</div></td>
                  <td className="py-2.5 px-3 font-mono">{lead.customerPhone || 'N/A'}</td>
                  <td className="py-2.5 px-3">{lead.hasActiveCart ? <span className="font-semibold text-emerald-700">{lead.cartItemCount} items (₹{lead.cartTotal})</span> : '—'}</td>
                  <td className="py-2.5 px-3 text-slate-600">{(lead.exploredServices || []).map((s) => s.name).slice(0, 3).join(', ') || '—'}</td>
                  <td className="py-2.5 px-3 text-right space-x-1 whitespace-nowrap">
                    {lead.customerPhone && <button onClick={() => openWaLead(lead)} className="px-2.5 py-1.5 text-sm bg-emerald-600 text-white rounded">WA</button>}
                    {lead.customerPhone && <a href={`tel:${lead.customerPhone}`} className="px-2.5 py-1.5 text-sm border border-slate-300 rounded inline-block">Call</a>}
                    <button onClick={() => goChat(lead)} className="px-2.5 py-1.5 text-sm bg-blue-50 text-blue-700 border border-blue-200 rounded">Chat</button>
                    <button onClick={() => setSelectedLead(lead)} className="p-1 text-slate-500 hover:text-slate-800"><Eye className="w-4 h-4 inline" /></button>
                  </td>
                </tr>
              ))}
            </Tbl>
          ) : (
            <Tbl cols={['Customer', 'Event', 'Service / Cart', 'City', 'Time']} empty="No stream events found." count={activityStream.length}>
              {activityStream.map((act) => (
                <tr key={act.id} className="hover:bg-slate-50">
                  <td className="py-2 px-3 font-medium">{act.customerName || 'Guest User'} {act.customerPhone && `(${act.customerPhone})`}</td>
                  <td className="py-2 px-3"><span className={`px-2 py-0.5 rounded border ${tone(act.eventType?.includes('REMOVED') ? 'CANCELLED' : 'ASSIGNED')}`}>{act.eventType?.replace(/_/g, ' ')}</span></td>
                  <td className="py-2 px-3">{act.serviceName}{act.subServiceName ? ` → ${act.subServiceName}` : ''}{act.cartSnapshot?.totalAmount > 0 && ` (₹${act.cartSnapshot.totalAmount})`}</td>
                  <td className="py-2 px-3">{act.city}</td>
                  <td className="py-2 px-3 text-right font-mono text-slate-500">{new Date(act.created_at).toLocaleTimeString()}</td>
                </tr>
              ))}
            </Tbl>
          )}
        </div>
      )}

      {/* TAB 4: USERS */}
      {mainTab === 'users' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">Registered Customers ({filteredUsers.length})</h2>
            <div className="relative w-64"><Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" /><input value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Search name, phone, address..." className="w-full pl-8 pr-3 py-2 text-sm border border-slate-300 rounded-lg" /></div>
          </div>
          <Tbl cols={['Customer', 'Phone', 'Addresses', 'Requests', 'Registered', 'Actions']} empty="No customers found." count={filteredUsers.length}>
            {filteredUsers.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50">
                <td className="py-2.5 px-3 font-medium text-slate-900">{u.name || 'Unnamed'}</td>
                <td className="py-2.5 px-3 font-mono text-emerald-700">{u.phoneNumber || '—'}</td>
                <td className="py-2.5 px-3 text-slate-600 truncate max-w-xs">{(u.address || []).map((a) => `${(a.type || 'Home').toUpperCase()}: ${a.address}, ${a.city}`).join(' | ') || '—'}</td>
                <td className="py-2.5 px-3">{(u.requests || []).length} Requests</td>
                <td className="py-2.5 px-3 text-slate-500">{u.created_at ? new Date(u.created_at).toLocaleDateString('en-IN') : '—'}</td>
                <td className="py-2.5 px-3 text-right space-x-1 whitespace-nowrap">
                  <button onClick={() => openUserDetail(u.id)} className="px-2.5 py-1.5 text-sm bg-slate-100 hover:bg-slate-200 rounded">Details</button>
                  <button onClick={() => goChat(u)} className="px-2.5 py-1.5 text-sm bg-blue-50 text-blue-700 border border-blue-200 rounded">Chat</button>
                  {u.phoneNumber && <a href={`tel:${u.phoneNumber}`} className="px-2.5 py-1.5 text-sm border border-slate-300 rounded inline-block">Call</a>}
                </td>
              </tr>
            ))}
          </Tbl>
        </div>
      )}

      {/* MODALS */}
      <Modal open={serviceModal.open} onClose={() => setServiceModal({ open: false, editing: null })} title={serviceModal.editing ? `Edit Category: ${serviceModal.editing.name}` : 'Add Service Category'} onSubmit={saveService} submitLabel="Save Service">
        <Field label="Service Code *"><input className={inCls} disabled={Boolean(serviceModal.editing)} required value={serviceForm.code} onChange={(e) => setServiceForm({ ...serviceForm, code: e.target.value })} placeholder="WATERPROOFING" /></Field>
        <Field label="Service Name *"><input className={inCls} required value={serviceForm.name} onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })} placeholder="Terrace Waterproofing" /></Field>
        <Field label="Description"><textarea rows={2} className={inCls} value={serviceForm.description} onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })} /></Field>
        <ImageField label="Image URL" value={serviceForm.imageUrl} uploading={uploading} onChange={(v) => setServiceForm({ ...serviceForm, imageUrl: v })} onUpload={(e) => uploadMedia(e.target.files?.[0], '/services', (u) => setServiceForm((p) => ({ ...p, imageUrl: u })))} />
        <Field label="Rating"><input type="number" step="0.1" className={inCls} value={serviceForm.rating} onChange={(e) => setServiceForm({ ...serviceForm, rating: e.target.value })} /></Field>
      </Modal>

      <Modal open={subModal.open} onClose={() => setSubModal({ open: false, editing: null, parent: null })} title={subModal.editing ? 'Edit Sub-Service' : 'Add Sub-Service'} subtitle={subModal.parent?.name} maxWidth="max-w-xl" onSubmit={saveSubService} submitLabel="Save Sub-Service">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Title (EN) *"><input required className={inCls} value={subForm.titleEn} onChange={(e) => setSubForm({ ...subForm, titleEn: e.target.value })} /></Field>
          <Field label="Title (HI)"><input className={inCls} value={subForm.titleHi} onChange={(e) => setSubForm({ ...subForm, titleHi: e.target.value })} /></Field>
        </div>
        <Field label="Visiting Charge (₹) *"><input type="number" min="0" required className={inCls} value={subForm.visitingCharge} onChange={(e) => setSubForm({ ...subForm, visitingCharge: e.target.value })} /></Field>
        <Field label="Description *"><textarea rows={2} required className={inCls} value={subForm.desc} onChange={(e) => setSubForm({ ...subForm, desc: e.target.value })} /></Field>
        <ImageField label="Image URL" value={subForm.image} uploading={uploading} onChange={(v) => setSubForm({ ...subForm, image: v })} onUpload={(e) => uploadMedia(e.target.files?.[0], '/subservices', (u) => setSubForm((p) => ({ ...p, image: u })))} />
        <div className="flex gap-4 text-xs">
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={subForm.bookNowEnabled} onChange={(e) => setSubForm({ ...subForm, bookNowEnabled: e.target.checked })} /> Book Now</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={subForm.getQuoteEnabled} onChange={(e) => setSubForm({ ...subForm, getQuoteEnabled: e.target.checked })} /> Get Quote</label>
        </div>
        <Field label="Checklist (one per line)"><textarea rows={2} className={inCls} value={subForm.checklist} onChange={(e) => setSubForm({ ...subForm, checklist: e.target.value })} /></Field>
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
          <div className="text-xs font-semibold text-slate-800">Required Customer Questions ({subForm.requiredFields?.length || 0})</div>
          {(subForm.requiredFields || []).map((f, idx) => (
            <div key={idx} className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded border border-slate-200 text-xs">
              <span>{f.label} <span className="text-slate-500">({f.fieldType}{f.required ? ', required' : ''})</span></span>
              <button type="button" onClick={() => setSubForm((p) => ({ ...p, requiredFields: p.requiredFields.filter((_, i) => i !== idx) }))} className="text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          ))}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input className={inCls} value={newField.label} onChange={(e) => setNewField({ ...newField, label: e.target.value })} placeholder="Question label..." />
            <select className={inCls} value={newField.fieldType} onChange={(e) => setNewField({ ...newField, fieldType: e.target.value })}><option value="text">Text Input</option><option value="number">Numeric</option><option value="select">Dropdown Options</option></select>
          </div>
          {newField.fieldType === 'select' && <input className={inCls} value={newField.options} onChange={(e) => setNewField({ ...newField, options: e.target.value })} placeholder="Comma separated choices" />}
          <div className="flex items-center justify-between">
            <label className="text-xs flex items-center gap-1.5"><input type="checkbox" checked={newField.required} onChange={(e) => setNewField({ ...newField, required: e.target.checked })} /> Mandatory</label>
            <button type="button" onClick={addRequiredField} className={btnSec}><Plus className="w-3.5 h-3.5" />Add Question</button>
          </div>
        </div>
      </Modal>

      <Modal open={slideModal.open} onClose={() => setSlideModal({ open: false, editing: null })} title={slideModal.editing ? 'Edit Slide' : 'Add Slide'} onSubmit={saveSlide} submitLabel="Save Slide">
        <Field label="Title *"><input required className={inCls} value={slideForm.title} onChange={(e) => setSlideForm({ ...slideForm, title: e.target.value })} /></Field>
        <Field label="Subtitle"><input className={inCls} value={slideForm.subtitle} onChange={(e) => setSlideForm({ ...slideForm, subtitle: e.target.value })} /></Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Section">
            <select className={inCls} value={slideForm.section || 'services'} onChange={(e) => setSlideForm({ ...slideForm, section: e.target.value })}>
              <option value="services">Hipro Services</option>
              <option value="freshinbasket">FreshInBasket</option>
              <option value="adventure">Adventure Club</option>
            </select>
          </Field>
          <Field label="Badge Text"><input className={inCls} value={slideForm.badgeText} onChange={(e) => setSlideForm({ ...slideForm, badgeText: e.target.value })} /></Field>
          <Field label="Display Order"><input type="number" min="1" className={inCls} value={slideForm.order} onChange={(e) => setSlideForm({ ...slideForm, order: parseInt(e.target.value, 10) || 1 })} /></Field>
        </div>
        <ImageField label="Banner Image *" required value={slideForm.imageUrl} uploading={uploading} onChange={(v) => setSlideForm({ ...slideForm, imageUrl: v })} onUpload={(e) => uploadMedia(e.target.files?.[0], '/slides', (u) => setSlideForm((p) => ({ ...p, imageUrl: u })))} />
        <RouteField value={slideForm.targetRoute} onChange={(v) => setSlideForm({ ...slideForm, targetRoute: v })} services={services} entCategories={entCategories} entExperiences={entExperiences} slides={slides} offers={offers} routeCatalog={routeCatalog} />
        <div className="flex items-center justify-between pt-1"><span className="text-xs font-medium text-slate-700">Active in App</span><ToggleSwitch checked={Boolean(slideForm.isActive)} onChange={(next) => setSlideForm({ ...slideForm, isActive: next })} /></div>
      </Modal>

      <Modal open={offerModal.open} onClose={() => setOfferModal({ open: false, editing: null })} title={offerModal.editing ? 'Edit Offer' : 'Create Offer'} onSubmit={saveOffer} submitLabel="Save Offer">
        <Field label="Offer Title *"><input required className={inCls} value={offerForm.title} onChange={(e) => setOfferForm({ ...offerForm, title: e.target.value })} /></Field>
        <Field label="Subtitle"><input className={inCls} value={offerForm.subtitle} onChange={(e) => setOfferForm({ ...offerForm, subtitle: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category *"><input required className={inCls} value={offerForm.category} onChange={(e) => setOfferForm({ ...offerForm, category: e.target.value })} /></Field>
          <Field label="Discount *"><input required className={inCls} value={offerForm.discount} onChange={(e) => setOfferForm({ ...offerForm, discount: e.target.value })} /></Field>
          <Field label="Coupon Code *"><input required className={`${inCls} font-mono uppercase`} value={offerForm.code} onChange={(e) => setOfferForm({ ...offerForm, code: e.target.value.toUpperCase() })} /></Field>
          <Field label="Badge"><input className={inCls} value={offerForm.badge} onChange={(e) => setOfferForm({ ...offerForm, badge: e.target.value })} /></Field>
          <Field label="Min Amount (₹)"><input type="number" min="0" className={inCls} value={offerForm.minAmount} onChange={(e) => setOfferForm({ ...offerForm, minAmount: parseFloat(e.target.value) || 0 })} /></Field>
          <Field label="Valid Till"><input className={inCls} value={offerForm.validTill} onChange={(e) => setOfferForm({ ...offerForm, validTill: e.target.value })} /></Field>
        </div>
        <ImageField label="Offer Image" value={offerForm.imageUrl} uploading={uploading} onChange={(v) => setOfferForm({ ...offerForm, imageUrl: v })} onUpload={(e) => uploadMedia(e.target.files?.[0], '/offers', (u) => setOfferForm((p) => ({ ...p, imageUrl: u })))} />
        <RouteField value={offerForm.targetRoute} onChange={(v) => setOfferForm({ ...offerForm, targetRoute: v })} services={services} entCategories={entCategories} entExperiences={entExperiences} slides={slides} offers={offers} routeCatalog={routeCatalog} />
        <Field label="Terms"><textarea rows={2} className={inCls} value={offerForm.terms} onChange={(e) => setOfferForm({ ...offerForm, terms: e.target.value })} /></Field>
        <div className="flex items-center justify-between pt-1"><span className="text-xs font-medium text-slate-700">Active in Mobile App</span><ToggleSwitch checked={Boolean(offerForm.isActive)} onChange={(next) => setOfferForm({ ...offerForm, isActive: next })} /></div>
      </Modal>

      <Modal open={catModal.open} onClose={() => setCatModal({ open: false, editing: null })} title={catModal.editing ? 'Edit Adventure Category' : 'Add Adventure Category'} onSubmit={saveCategory} submitLabel="Save Category">
        <Field label="Category Name *"><input required className={inCls} value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} /></Field>
        <Field label="Tagline"><input className={inCls} value={catForm.tagline} onChange={(e) => setCatForm({ ...catForm, tagline: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Icon"><select className={inCls} value={catForm.icon} onChange={(e) => setCatForm({ ...catForm, icon: e.target.value })}><option value="paragliding">paragliding</option><option value="sand">sand</option><option value="water">water</option><option value="hiking">hiking</option><option value="compass">compass</option></select></Field>
          <Field label="Accent Color"><input className={inCls} value={catForm.color} onChange={(e) => setCatForm({ ...catForm, color: e.target.value })} /></Field>
        </div>
        <Field label="Image URL"><input type="url" className={inCls} value={catForm.imageUrl} onChange={(e) => setCatForm({ ...catForm, imageUrl: e.target.value })} /></Field>
      </Modal>

      <Modal open={expModal.open} onClose={() => setExpModal({ open: false, editing: null })} title={expModal.editing ? 'Edit Sport Activity' : 'Add Sport Activity'} onSubmit={saveExperience} submitLabel="Save Activity">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Title *"><input required className={inCls} value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} /></Field>
          <Field label="Category *"><select required className={inCls} value={expForm.categoryId} onChange={(e) => setExpForm({ ...expForm, categoryId: e.target.value })}>{entCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="City *"><input required className={inCls} value={expForm.city} onChange={(e) => setExpForm({ ...expForm, city: e.target.value })} /></Field>
          <Field label="Duration"><input className={inCls} value={expForm.duration} onChange={(e) => setExpForm({ ...expForm, duration: e.target.value })} /></Field>
          <Field label="Starting Price (₹) *"><input type="number" required className={inCls} value={expForm.startingPrice} onChange={(e) => setExpForm({ ...expForm, startingPrice: e.target.value })} /></Field>
          <Field label="Original Price (₹)"><input type="number" className={inCls} value={expForm.originalPrice} onChange={(e) => setExpForm({ ...expForm, originalPrice: e.target.value })} /></Field>
          <Field label="Discount Badge"><input className={inCls} value={expForm.discountBadge} onChange={(e) => setExpForm({ ...expForm, discountBadge: e.target.value })} /></Field>
          <Field label="Location Detail"><input className={inCls} value={expForm.locationDetails} onChange={(e) => setExpForm({ ...expForm, locationDetails: e.target.value })} /></Field>
        </div>
        <Field label="Tagline"><input className={inCls} value={expForm.tagline} onChange={(e) => setExpForm({ ...expForm, tagline: e.target.value })} /></Field>
        <ImageField label="Cover Image URL" value={expForm.imageUrl} uploading={uploading} onChange={(v) => setExpForm({ ...expForm, imageUrl: v })} onUpload={(e) => uploadMedia(e.target.files?.[0], '/ent', (u) => setExpForm((p) => ({ ...p, imageUrl: u })))} />
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">Additional Gallery Images ({expForm.gallery?.length || 0})</span>
            <label className="text-xs text-blue-600 cursor-pointer hover:underline">{uploading ? 'Uploading...' : '+ Upload Photos'}<input type="file" accept="image/*" multiple className="hidden" onChange={async (e) => {
              const files = Array.from(e.target.files || []);
              for (const f of files) {
                await uploadMedia(f, '/ent', (u) => setExpForm((p) => ({ ...p, gallery: [...(p.gallery || []), u] })));
              }
              e.target.value = '';
            }} /></label>
          </div>
          <div className="flex gap-2">
            <input type="url" className={inCls} placeholder="Paste image URL & click Add..." value={expForm.newGalleryUrl || ''} onChange={(e) => setExpForm({ ...expForm, newGalleryUrl: e.target.value })} />
            <button type="button" onClick={() => {
              const u = (expForm.newGalleryUrl || '').trim();
              if (!u) return;
              setExpForm((p) => ({ ...p, gallery: [...(p.gallery || []), u], newGalleryUrl: '' }));
            }} className={btnSec}><Plus className="w-3.5 h-3.5" />Add</button>
          </div>
          {(expForm.gallery || []).length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {(expForm.gallery || []).map((url, idx) => (
                <div key={`${url}-${idx}`} className="relative w-14 h-14 rounded-lg border border-slate-200 overflow-hidden bg-white">
                  <img src={url} alt="" className="w-full h-full object-cover" />
                  <button type="button" onClick={() => setExpForm((p) => ({ ...p, gallery: (p.gallery || []).filter((_, i) => i !== idx) }))} className="absolute top-0.5 right-0.5 bg-slate-900/75 text-white rounded-full p-0.5"><X className="w-2.5 h-2.5" /></button>
                </div>
              ))}
            </div>
          )}
        </div>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={expForm.isFeatured} onChange={(e) => setExpForm({ ...expForm, isFeatured: e.target.checked })} /> Featured Activity</label>
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
          <Field label="Assigned Operator">
            <select className={inCls} value={expForm.vendorId} onChange={(e) => {
              const mv = vendors.filter(isAdventureVendor).find((v) => v.id === e.target.value);
              if (mv) {
                setExpForm({ ...expForm, vendorId: mv.id, vendorName: mv.name, vendorBusiness: mv.businessName || mv.name, vendorPhone: mv.phone || '' });
              } else {
                setExpForm({ ...expForm, vendorId: '', vendorName: '', vendorBusiness: '', vendorPhone: '' });
              }
            }}>
              <option value="">-- Select Adventure Operator --</option>
              {vendors.filter(isAdventureVendor).map((v) => <option key={v.id} value={v.id}>{v.name} ({v.businessName || v.city})</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-3 gap-2">
            <input className={inCls} placeholder="Lead Name" value={expForm.vendorName} onChange={(e) => setExpForm({ ...expForm, vendorName: e.target.value })} />
            <input required className={inCls} placeholder="Business Name" value={expForm.vendorBusiness} onChange={(e) => setExpForm({ ...expForm, vendorBusiness: e.target.value })} />
            <input required className={inCls} placeholder="Operator Phone" value={expForm.vendorPhone} onChange={(e) => setExpForm({ ...expForm, vendorPhone: e.target.value })} />
          </div>
        </div>
      </Modal>

      <Modal open={Boolean(assignModal)} onClose={() => setAssignModal(null)} title="Assign Authorized Vendor" subtitle={assignModal?.bookingNumber} onSubmit={async (e) => { e.preventDefault(); if (techForm.name && techForm.phone && await assignVendor(assignModal.id, { technicianId: techForm.vendorId || undefined, technicianName: techForm.name, technicianPhone: techForm.phone, technicianRole: techForm.role, technicianRating: techForm.rating })) setAssignModal(null); }} submitLabel="Confirm Assignment" submitDisabled={!techForm.name || !techForm.phone}>
        {assignModal && (
          <>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
              <div className="font-semibold text-slate-900">{assignModal.subServiceName} — ₹{assignModal.onlinePaidAmount || assignModal.visitingCharge}</div>
              <div>{assignModal.customerName} ({assignModal.customerPhone}) • {assignModal.scheduledDate} {assignModal.scheduledSlot}</div>
              <div className="text-slate-500">{assignModal.customerAddress}, {assignModal.city}</div>
            </div>
            <Field label="Select Authorized Vendor">
              <select className={inCls} value={techForm.vendorId} onChange={(e) => {
                const v = vendors.filter((x) => !isAdventureVendor(x)).find((x) => x.id === e.target.value);
                setTechForm(v ? { vendorId: v.id, name: v.name, phone: v.phone, role: `${v.businessName || v.name} • ${v.specialization || 'Authorized Specialist'}`, rating: Number(v.rating) > 0 ? Number(v.rating) : null } : { vendorId: '', name: '', phone: '', role: 'Authorized Service Provider', rating: null });
              }}>
                <option value="">-- Choose Authorized Vendor --</option>
                {vendors.filter((v) => v.status === 'active' && !isAdventureVendor(v)).map((v) => <option key={v.id} value={v.id}>{v.businessName || v.name} ({v.city}) • {v.phone}</option>)}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Technician Name *"><input required className={inCls} value={techForm.name} onChange={(e) => setTechForm({ ...techForm, name: e.target.value })} /></Field>
              <Field label="Phone *"><input required className={inCls} value={techForm.phone} onChange={(e) => setTechForm({ ...techForm, phone: e.target.value })} /></Field>
            </div>
          </>
        )}
      </Modal>

      <Modal open={Boolean(statusModal)} onClose={() => setStatusModal(null)} title="Update Booking Status" subtitle={statusModal?.bookingNumber} onSubmit={submitStatusUpdate} submitLabel="Update Status" submitDisabled={!statusForm.status || (TRANSITIONS[statusModal?.status] || []).length === 0}>
        {statusModal && (
          <>
            {(TRANSITIONS[statusModal.status] || []).length === 0 ? (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">Booking is in terminal state <strong>{statusModal.status}</strong>.</div>
            ) : (
              <Field label={`Next Status (Current: ${statusModal.status}) *`}>
                <select required className={inCls} value={statusForm.status} onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value })}>
                  <option value="">-- Select Transition --</option>
                  {(TRANSITIONS[statusModal.status] || []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </Field>
            )}
            <Field label="Reason / Note"><textarea rows={2} className={inCls} value={statusForm.reason} onChange={(e) => setStatusForm({ ...statusForm, reason: e.target.value })} /></Field>
          </>
        )}
      </Modal>

      <Modal open={Boolean(refundModal)} onClose={() => setRefundModal(null)} title="Issue Razorpay Refund" subtitle={refundModal?.bookingNumber} onSubmit={submitRefund} submitLabel="Execute Refund" submitDanger>
        {refundModal && (
          <>
            <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">Pre-paid Amount: <strong>₹{refundModal.onlinePaidAmount || refundModal.visitingCharge}</strong></div>
            <Field label="Refund Amount (₹) *"><input type="number" step="0.01" required className={inCls} value={refundForm.amount} onChange={(e) => setRefundForm({ ...refundForm, amount: e.target.value })} /></Field>
            <Field label="Refund Reason *"><textarea rows={2} required className={inCls} value={refundForm.reason} onChange={(e) => setRefundForm({ ...refundForm, reason: e.target.value })} /></Field>
          </>
        )}
      </Modal>

      <Modal open={Boolean(adjustModal)} onClose={() => setAdjustModal(null)} title="Adjust On-Site Work Charge" subtitle={adjustModal?.bookingNumber} onSubmit={submitAdjustCharge} submitLabel="Save Charge">
        {adjustModal && (
          <>
            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs">Visiting Paid: ₹{adjustModal.onlinePaidAmount || adjustModal.visitingCharge} • Current Extra: ₹{adjustModal.additionalWorkAmount || 0}</div>
            <Field label="Additional Work Charge (₹) *"><input type="number" step="1" required className={inCls} value={adjustForm.additionalAmount} onChange={(e) => setAdjustForm({ ...adjustForm, additionalAmount: e.target.value })} /></Field>
            <Field label="Work / Parts Note"><textarea rows={2} className={inCls} value={adjustForm.note} onChange={(e) => setAdjustForm({ ...adjustForm, note: e.target.value })} /></Field>
            <label className="flex items-start gap-2 p-2.5 bg-blue-50 border border-blue-200 rounded-lg text-xs text-slate-700 cursor-pointer">
              <input type="checkbox" className="mt-0.5" checked={!!adjustForm.customerApproved} onChange={(e) => setAdjustForm({ ...adjustForm, customerApproved: e.target.checked })} />
              <span>The customer agreed to this extra charge on site. This must be ticked before the on-site charge can be increased.</span>
            </label>
          </>
        )}
      </Modal>

      <Modal open={Boolean(bookingDrawer)} onClose={() => setBookingDrawer(null)} title={`Booking #${bookingDrawer?.bookingNumber || ''}`} subtitle={bookingDrawer?.created_at ? new Date(bookingDrawer.created_at).toLocaleString('en-IN') : ''} maxWidth="max-w-2xl">
        {bookingDrawer && (
          <div className="space-y-3 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap justify-between gap-2">
              <div>
                <div className="font-semibold text-slate-900">{bookingDrawer.customerName} ({bookingDrawer.customerPhone})</div>
                <div className="text-slate-600">{bookingDrawer.customerAddress}{bookingDrawer.landmark ? `, ${bookingDrawer.landmark}` : ''}, {bookingDrawer.city}</div>
                <VendorPinToggle role={props.currentUserRole} kind="booking" id={bookingDrawer.id} api={API_BASE} />
              {bookingDrawer.latitude != null && bookingDrawer.longitude != null && <a href={`https://www.google.com/maps?q=${bookingDrawer.latitude},${bookingDrawer.longitude}`} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline inline-flex items-center gap-1 mt-1"><ExternalLink className="w-3 h-3" />Google Maps Pin</a>}
              </div>
              <div className="flex gap-1.5 items-start">
                <button onClick={() => { goChat(bookingDrawer); setBookingDrawer(null); }} className={btnSec}><MessageCircle className="w-3.5 h-3.5" />Chat</button>
                <a href={`tel:${bookingDrawer.customerPhone}`} className={btnSec}><PhoneCall className="w-3.5 h-3.5" />Call</a>
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="font-semibold">{bookingDrawer.subServiceName} ({bookingDrawer.serviceName})</div>
              <div className="text-slate-600 mt-0.5">{bookingDrawer.scheduledDate} • {bookingDrawer.scheduledSlot}</div>
              {bookingDrawer.customFieldAnswers && Object.keys(bookingDrawer.customFieldAnswers).length > 0 && (
                <div className="mt-2 pt-2 border-t border-slate-200 space-y-1">{Object.entries(bookingDrawer.customFieldAnswers).map(([k, v]) => <div key={k} className="flex justify-between"><span className="capitalize text-slate-500">{k.replace(/_/g, ' ')}</span><span className="font-mono font-medium">{String(v)}</span></div>)}</div>
              )}
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap justify-between gap-2">
              <div className="space-y-0.5">
                <div>Provider: <strong>{bookingDrawer.technicianName || 'Unassigned'}</strong> {bookingDrawer.technicianPhone} {bookingDrawer.technicianRole && <span className="text-slate-500">({bookingDrawer.technicianRole})</span>}</div>
                <div>Total Value: <strong className="font-mono">₹{(bookingDrawer.onlinePaidAmount || bookingDrawer.visitingCharge || 0) + (bookingDrawer.additionalWorkAmount || 0)}</strong> ({bookingDrawer.paymentStatus})</div>
                {(bookingDrawer.additionalWorkAmount || 0) > 0 && (
                  <div className={bookingDrawer.additionalWorkApproved ? 'text-emerald-700' : 'text-red-700'}>
                    On-site extra ₹{bookingDrawer.additionalWorkAmount}: {bookingDrawer.additionalWorkApproved ? 'customer approved' : 'NOT approved by customer'}
                    {bookingDrawer.additionalWorkApprovedAt ? ` (${new Date(bookingDrawer.additionalWorkApprovedAt).toLocaleString('en-IN')})` : ''}
                  </div>
                )}
                {(bookingDrawer.razorpayPaymentId || bookingDrawer.razorpayOrderId) && <div className="font-mono text-slate-500">Razorpay: {bookingDrawer.razorpayPaymentId || bookingDrawer.razorpayOrderId}</div>}
                {bookingDrawer.refundArn && <div className="font-mono text-red-700">Refund ARN: {bookingDrawer.refundArn}</div>}
                {bookingDrawer.customerRating && <div className="text-amber-700">★ {bookingDrawer.customerRating.toFixed(1)} — {bookingDrawer.customerReview || 'Rated'}</div>}
              </div>
              <div className="flex flex-wrap gap-1.5 items-center">
                {bookingDrawer.technicianPhone && <button onClick={() => openWa(bookingDrawer.technicianPhone, `*NEW SERVICE DISPATCH - HIPRO PROJECTS*\n\nBooking ID: #${bookingDrawer.bookingNumber}\nService: ${bookingDrawer.subServiceName} (${bookingDrawer.serviceName})\nCustomer: ${bookingDrawer.customerName} (${bookingDrawer.customerPhone})\nAddress: ${bookingDrawer.customerAddress}, ${bookingDrawer.city}${bookingDrawer.pincode ? ` (${bookingDrawer.pincode})` : ''}\nSlot: ${bookingDrawer.scheduledDate} at ${bookingDrawer.scheduledSlot}\nVisiting Charge: ₹${bookingDrawer.visitingCharge} (${bookingDrawer.paymentStatus})`)} className={btnSec}><Send className="w-3.5 h-3.5" />Dispatch WA</button>}
                <button onClick={() => { setStatusModal(bookingDrawer); setStatusForm({ status: '', reason: '' }); }} className={btnSec}>Status</button>
                <button onClick={() => { setAdjustModal(bookingDrawer); setAdjustForm({ additionalAmount: bookingDrawer.additionalWorkAmount || '', note: '', customerApproved: !!bookingDrawer.additionalWorkApproved }); }} className={btnSec}>Adjust Fee</button>
                {bookingDrawer.paymentStatus !== 'REFUNDED' && <button onClick={() => { setRefundModal(bookingDrawer); setRefundForm({ amount: Math.max(0, (bookingDrawer.onlinePaidAmount || bookingDrawer.visitingCharge || 199) - (bookingDrawer.refundAmount || 0)), reason: 'Customer requested cancellation' }); }} className="px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg">Refund</button>}
              </div>
            </div>
            {Array.isArray(bookingDrawer.statusHistory) && bookingDrawer.statusHistory.length > 0 && (
              <div className="p-3 border border-slate-200 rounded-lg space-y-1">
                <div className="font-semibold text-slate-700">Audit History</div>
                {bookingDrawer.statusHistory.map((h, i) => <div key={i} className="text-slate-600">{h.status} by {h.updatedBy || 'System'} • {new Date(h.timestamp).toLocaleString('en-IN')} {h.reason ? `— ${h.reason}` : ''}</div>)}
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal open={Boolean(selectedLead)} onClose={() => setSelectedLead(null)} title={selectedLead?.customerName || 'Lead Details'} subtitle={`${selectedLead?.city || ''} • ${selectedLead?.totalInteractions || 0} actions`}>
        {selectedLead && (
          <div className="space-y-3 text-xs">
            <div>Phone: <strong className="font-mono">{selectedLead.customerPhone || 'N/A'}</strong> • Email: <strong>{selectedLead.customerEmail || 'N/A'}</strong></div>
            {selectedLead.hasActiveCart && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg space-y-1">
                <div className="font-semibold text-emerald-800">Active Cart (₹{selectedLead.cartTotal})</div>
                {(selectedLead.latestCart?.items || []).map((i, idx) => <div key={idx} className="flex justify-between"><span>{i.name}</span><span className="font-mono">₹{i.visitingCharge}</span></div>)}
              </div>
            )}
            <div className="space-y-1">
              <div className="font-semibold text-slate-700">Explored Services</div>
              {(selectedLead.exploredServices || []).map((s, i) => <div key={i} className="p-2 bg-slate-50 rounded border border-slate-200 flex justify-between"><span>{s.name}{s.subServiceName ? ` → ${s.subServiceName}` : ''}</span><span className="text-slate-400">{new Date(s.lastViewedAt).toLocaleTimeString()}</span></div>)}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              {selectedLead.customerPhone && <button onClick={() => { openWaLead(selectedLead); setSelectedLead(null); }} className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 rounded-lg">WhatsApp</button>}
              <button onClick={() => { goChat(selectedLead); setSelectedLead(null); }} className={btnPri}>Open Chat</button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(selectedUser)} onClose={() => { setSelectedUser(null); setUserBookings([]); }} title={selectedUser?.name || 'Customer Details'} subtitle={`${selectedUser?.email || 'No email'} • ${selectedUser?.phoneNumber || 'No phone'}`} maxWidth="max-w-3xl">
        {selectedUser && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[['ID', selectedUser.id], ['Phone', selectedUser.phoneNumber || 'N/A'], ['Addresses', selectedUser.address?.length || 0], ['Joined', selectedUser.created_at ? new Date(selectedUser.created_at).toLocaleDateString('en-IN') : 'N/A']].map(([k, v]) => (
                <div key={k} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg"><div className="text-slate-500">{k}</div><div className="font-mono truncate">{v}</div></div>
              ))}
            </div>
            <div className="border border-slate-200 rounded-lg p-3 space-y-1.5">
              <div className="font-semibold text-slate-800">Saved Addresses ({selectedUser.address?.length || 0})</div>
              {(selectedUser.address || []).length === 0 ? <div className="text-slate-400">No saved addresses</div> : selectedUser.address.map((a, i) => <div key={i} className="text-slate-600"><strong>{a.type || 'Home'}:</strong> {a.address}, {a.city} {a.pin || ''}</div>)}
            </div>
            <div className="border border-slate-200 rounded-lg p-3 space-y-1.5">
              <div className="font-semibold text-slate-800">Service Requests ({selectedUser.requests?.length || 0})</div>
              {(selectedUser.requests || []).length === 0 ? <div className="text-slate-400">No service requests</div> : selectedUser.requests.map((r) => <div key={r.id} className="flex justify-between py-1 border-b border-slate-100 last:border-0"><span><strong className="font-mono">{r.requestNumber}</strong> — {r.subServiceCode || r.servicecode}</span><span className={`px-1.5 py-0.5 rounded border ${tone(r.status)}`}>{r.status}</span></div>)}
            </div>
            <div className="border border-slate-200 rounded-lg p-3 space-y-1.5">
              <div className="font-semibold text-slate-800">Direct Bookings ({userBookings.length})</div>
              {userLoading ? <div className="text-slate-400">Loading bookings...</div> : userBookings.length === 0 ? <div className="text-slate-400">No direct bookings</div> : userBookings.map((b) => <div key={b.id} className="flex justify-between py-1 border-b border-slate-100 last:border-0"><span><strong className="font-mono">#{b.bookingNumber || b.id}</strong> — {b.subServiceName || b.serviceName}</span><span className="font-mono">₹{(b.totalAmount || b.visitingCharge || 0).toLocaleString('en-IN')} ({b.status})</span></div>)}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              {selectedUser.phoneNumber && <button onClick={() => openWa(selectedUser.phoneNumber, `Hello ${selectedUser.name || 'there'}! This is Hipro Admin Desk.`)} className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 rounded-lg">WhatsApp</button>}
              {selectedUser.phoneNumber && <a href={`tel:${selectedUser.phoneNumber}`} className={btnSec}>Call</a>}
              <button onClick={() => { goChat(selectedUser); setSelectedUser(null); }} className={btnPri}>Open Chat</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
