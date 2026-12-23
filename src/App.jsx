import React, { useState, useEffect, lazy, Suspense } from 'react';
import {
  Home, Grid, Calendar, Briefcase, User, MapPin, Bell, ChevronRight, MessageSquare,
  ArrowLeft, Star, Clock, ShieldCheck, Users, CheckCircle2,
  Lock, CreditCard, ChevronDown, Check, Building, Wrench, Compass,
  Layers, Hammer, Droplets, HardHat, FileText, Calculator, PhoneCall,
  X, AlertCircle, LogOut, Info, Settings, Bookmark, Search,
  UploadCloud, Sparkles, ArrowRight
} from 'lucide-react';
import LoginPage from './admin/LoginPage.jsx';

// Heavy staff/vendor panels are code-split so the customer login screen does
// not have to download/parse ~1MB of admin+vendor code on every app open.
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));
const VendorPanel = lazy(() => import('./admin/VendorPanel.jsx'));
const VendorRegisterPage = lazy(() => import('./admin/VendorRegisterPage.jsx'));
const AdminLoginPage = lazy(() => import('./admin/AdminLoginPage.jsx'));

const PanelFallback = () => (
  <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B', fontSize: '14.5px', fontWeight: 600 }}>
    Loading…
  </div>
);
import { usePanelPwa } from './admin/utils/panelPwa.js';
import { API_BASE } from './admin/utils/apiConfig.js';
import {
  clearStoredSession,
  getRoleDisplayName,
  getStaffPermissions,
  getStaffRoleName,
  isStaffRole,
  normalizeRoleName
} from './admin/authUtils.js';

// The 8 Primary Construction & Maintenance Categories with Subcategories

const CATEGORIES = [
  {
    id: 'cat_civil',
    title: 'Civil Construction',
    shortTitle: 'Civil Work',
    subtitle: 'Residential, Commercial, Industrial',
    icon: Building,
    color: '#1D4ED8',
    bg: '#EFF6FF',
    subcategories: [
      { id: 'sub_c1', name: 'Structural Crack & Beam Patch Work', desc: 'Filling settlement cracks, beam strengthening', defaultNotes: 'Wall plaster cracked along main beam, approx 12x10 ft area.' },
      { id: 'sub_c2', name: 'Plaster Repair & Surface Leveling', desc: 'Flaking plaster removal, cement re-plastering', defaultNotes: 'Old plaster crumbling near window frame.' },
      { id: 'sub_c3', name: 'Foundation & Column Strengthening', desc: 'Concrete jacketing, rebar rust treatment', defaultNotes: 'Surface rebar visible on pillar base.' },
      { id: 'sub_c4', name: 'Building Extension & Room Addition', desc: 'New brickwork, roof slab, boundary wall', defaultNotes: 'Planning to extend balcony area.' }
    ]
  },
  {
    id: 'cat_waterproof',
    title: 'Waterproofing & Maintenance',
    shortTitle: 'Waterproofing',
    subtitle: 'Roof, Bathroom, Seepage & Cracks',
    icon: Droplets,
    color: '#0284C7',
    bg: '#E0F2FE',
    subcategories: [
      { id: 'sub_w1', name: 'Stop Roof & Terrace Water Leakage', desc: 'Elastomeric chemical coating, ponding test', defaultNotes: 'Water dripping from terrace during rain.' },
      { id: 'sub_w2', name: 'Bathroom & Concealed Pipe Seepage', desc: 'Non-invasive epoxy grouting, drain seal', defaultNotes: 'Damp moisture spreading into adjoining bedroom.' },
      { id: 'sub_w3', name: 'External Wall Dampness Treatment', desc: 'Hydrophobic anti-seepage exterior shield', defaultNotes: 'Efflorescence white powder flaking off wall.' },
      { id: 'sub_w4', name: 'Chemical PU Injection & Grouting', desc: 'High-pressure polyurethane crack injection', defaultNotes: 'Active water seep in basement wall.' }
    ]
  },
  {
    id: 'cat_painting',
    title: 'Painting & Wall Repair',
    shortTitle: 'Painting',
    subtitle: 'Putty, POP, Exterior Weathercoat',
    icon: Hammer,
    color: '#7E22CE',
    bg: '#F3E8FF',
    subcategories: [
      { id: 'sub_p1', name: 'Interior Moisture-Resistant Emulsion', desc: 'Washable luxury emulsion double coat', defaultNotes: 'Interior hall repainting with damp primer.' },
      { id: 'sub_p2', name: 'Exterior Weathercoat & Anti-Algae', desc: 'Rain-proof exterior facade protection', defaultNotes: 'Exterior facade paint peeling off.' },
      { id: 'sub_p3', name: 'Waterproof Putty & POP Crack Patch', desc: 'Acrylic damp-proof putty leveling', defaultNotes: 'POP cornice crack repair.' }
    ]
  },
  {
    id: 'cat_arch',
    title: 'Architecture & Planning',
    shortTitle: 'Architecture',
    subtitle: 'Design, 2D/3D Drawings & Sanction',
    icon: Compass,
    color: '#D97706',
    bg: '#FEF3C7',
    subcategories: [
      { id: 'sub_a1', name: '2D Floor Plans & Elevation', desc: 'Vastu compliant layout & section drawings', defaultNotes: 'Need 2D layout for ground floor renovation.' },
      { id: 'sub_a2', name: '3D Architectural Visualization', desc: 'Photorealistic exterior and interior renders', defaultNotes: 'Modern facade 3D render.' },
      { id: 'sub_a3', name: 'Municipal Approval Consultation', desc: 'Building plan sanction paperwork', defaultNotes: 'Bhilwara municipal clearance drawing.' }
    ]
  },
  {
    id: 'cat_survey',
    title: 'Survey & Mapping',
    shortTitle: 'Survey & GPS',
    subtitle: 'Site Survey, Land Boundary & GPS',
    icon: Layers,
    color: '#EA580C',
    bg: '#FFEDD5',
    subcategories: [
      { id: 'sub_s1', name: 'Boundary Demarcation & Topo Survey', desc: 'Land area measurement and boundary stone marking', defaultNotes: 'Demarcate plot boundary stones.' },
      { id: 'sub_s2', name: 'Digital Total Station Mapping', desc: 'Sub-centimeter precision coordinates', defaultNotes: 'Contour and level survey for construction.' }
    ]
  },
  {
    id: 'cat_interior',
    title: 'Interior & Exterior Design',
    shortTitle: 'Interiors',
    subtitle: 'Modern & Functional Spaces',
    icon: Home,
    color: '#0D9488',
    bg: '#CCFBF1',
    subcategories: [
      { id: 'sub_i1', name: 'Modular Kitchen & Wardrobe Design', desc: 'Custom plywood cabinets, soft-close fittings', defaultNotes: 'L-shape modular kitchen remodel.' },
      { id: 'sub_i2', name: 'False Ceiling & Ambient Lighting', desc: 'Gypsum designer ceiling with cove lights', defaultNotes: 'Living room gypsum false ceiling.' }
    ]
  },
  {
    id: 'cat_structural',
    title: 'Structural Analysis',
    shortTitle: 'Structure Audit',
    subtitle: 'Safety & Strength Inspection',
    icon: ShieldCheck,
    color: '#16A34A',
    bg: '#DCFCE7',
    subcategories: [
      { id: 'sub_st1', name: 'Load Bearing Capacity Audit', desc: 'Structural stability report for extra floors', defaultNotes: 'Audit foundation before adding 1st floor.' },
      { id: 'sub_st2', name: 'Non-Destructive Rebound Hammer Test', desc: 'Concrete compressive strength measurement', defaultNotes: 'Test pillar strength after 10 years.' }
    ]
  },
  {
    id: 'cat_estimation',
    title: 'Cost Estimation & BOQ',
    shortTitle: 'Cost BOQ',
    subtitle: 'Detailed & Accurate Estimation',
    icon: Calculator,
    color: '#4F46E5',
    bg: '#EEF2FF',
    subcategories: [
      { id: 'sub_boq1', name: 'Itemized Bill of Quantities (BOQ)', desc: 'Cement, steel, sand & labor breakdown', defaultNotes: 'Full material requirement estimate.' },
      { id: 'sub_boq2', name: 'Contractor Cost Audit', desc: 'Verification of contractor bills and measurements', defaultNotes: 'Cross check contractor bill.' }
    ]
  }
];

const RAW_ADMIN_ROUTE = (import.meta.env.VITE_ADMIN_ROUTE || '/master-console').trim().toLowerCase();
const ADMIN_ROUTE = RAW_ADMIN_ROUTE.startsWith('/')
  ? (RAW_ADMIN_ROUTE.replace(/\/+$/, '') || '/master-console')
  : `/${RAW_ADMIN_ROUTE.replace(/\/+$/, '')}`;

const isAdminRouteMatch = (pathname, hash, search) => {
  const cleanPath = (pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  const cleanHash = (hash || '').toLowerCase();
  const routeSlug = ADMIN_ROUTE.replace(/^\//, '');
  return (
    cleanPath === ADMIN_ROUTE ||
    cleanHash === `#${routeSlug}` ||
    search.includes(`redirect=${encodeURIComponent(ADMIN_ROUTE)}`) ||
    search.includes(`redirect=${ADMIN_ROUTE}`)
  );
};

const resolveStoredViewMode = (pathname, hash, search) => {
  const token = localStorage.getItem('hipro_auth_token') || localStorage.getItem('vendor_token');
  const rawRole = localStorage.getItem('hipro_user_role');
  const role = normalizeRoleName(rawRole);

  if (hash === '#client') return 'client';
  if (isAdminRouteMatch(pathname, hash, search)) {
    if (search.includes('redirect=')) {
      try { window.history.replaceState(null, '', ADMIN_ROUTE); } catch (e) { }
    }
    return (token && isStaffRole(role)) ? 'admin' : 'admin_login';
  }
  if (hash.includes('register') || pathname.includes('/register')) return 'register';

  if (token) {
    if (role === 'VENDOR' || (!role && localStorage.getItem('hipro_vendor'))) return 'vendor';
    if (isStaffRole(role)) return 'admin';
  }
  if (hash.includes('adventure-login') || pathname.includes('/adventure-login')) return 'adventure_login';
  return 'login';
};

export default function App() {
  const [viewMode, setViewMode] = useState(() => {
    if (typeof window !== 'undefined') {
      return resolveStoredViewMode(
        window.location.pathname.toLowerCase(),
        window.location.hash.toLowerCase(),
        window.location.search.toLowerCase()
      );
    }
    return 'login';
  });

  usePanelPwa({
    id: 'customer-app',
    name: 'Hipro - Hindustan Projects',
    shortName: 'Hipro',
    description: 'Construction inspections, home renovations, and adventure bookings.',
    themeColor: '#1D4ED8',
    enabled: !['admin', 'vendor'].includes(viewMode),
  });

  // Listen for navigation changes
  useEffect(() => {
    const handleLocationChange = () => {
      setViewMode(
        resolveStoredViewMode(
          window.location.pathname.toLowerCase(),
          window.location.hash.toLowerCase(),
          window.location.search.toLowerCase()
        )
      );
    };

    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  // Recover session role if token exists in storage without a cached role
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem('hipro_auth_token') || localStorage.getItem('vendor_token');
    const cachedRole = normalizeRoleName(localStorage.getItem('hipro_user_role'));
    if (!token || cachedRole) return;

    let cancelled = false;
    (async () => {
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const staffRes = await fetch(`${API_BASE}/api/v1/staff/me`, { headers, cache: 'no-store' });
        if (staffRes.ok) {
          const data = await staffRes.json().catch(() => ({}));
          const staff = data?.staff;
          const role = getStaffRoleName(staff);
          if (role && !cancelled) {
            localStorage.setItem('hipro_auth_token', token);
            localStorage.setItem('hipro_user_role', role);
            localStorage.setItem('hipro_user_role_display', getRoleDisplayName(staff) || role);
            localStorage.setItem('hipro_user', JSON.stringify(staff));
            localStorage.setItem('hipro_permissions', JSON.stringify(getStaffPermissions(staff)));
            setViewMode('admin');
            return;
          }
        }
        const vendorRes = await fetch(`${API_BASE}/api/v1/vendors/my-jobs`, { headers, cache: 'no-store' });
        if (vendorRes.ok && !cancelled) {
          localStorage.setItem('hipro_auth_token', token);
          localStorage.setItem('hipro_user_role', 'VENDOR');
          setViewMode('vendor');
        }
      } catch (_) {}
    })();

    return () => { cancelled = true; };
  }, []);

  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('upi');
  const [currentScreen, setCurrentScreen] = useState('home');
  const [activeTab, setActiveTab] = useState('home');

  // Dynamic Categories from Backend API
  const [categoriesList, setCategoriesList] = useState([]);
  const [entAdventures, setEntAdventures] = useState([]);
  const [entCities, setEntCities] = useState(['All']);
  const [entCategories, setEntCategories] = useState(['All']);

  // Active adventure experience
  const [activeEntAdventure, setActiveEntAdventure] = useState(null);

  // Active Category clicked from Home page
  const [activeCategory, setActiveCategory] = useState(CATEGORIES[0]);

  // Selected subcategories (array of subcategory objects)
  const [selectedSubcategories, setSelectedSubcategories] = useState([
    CATEGORIES[0].subcategories[0],
    CATEGORIES[0].subcategories[1]
  ]);

  // Current Subform Index (which sub-service is being configured right now: 0 to N-1)
  const [currentSubformIdx, setCurrentSubformIdx] = useState(0);

  // Patch work details and photos for each subcategory (keyed by subcategory id)
  const [patchDataBySubId, setPatchDataBySubId] = useState({
    sub_c1: {
      notes: 'Plaster flaking and hairline settlement crack along the main living room beam.',
      photos: ['/images/patch_damage.svg']
    },
    sub_c2: {
      notes: 'Cracks widening near window frame, approx 6x4 ft area.',
      photos: ['/images/patch_damage.svg']
    }
  });

  // Adventure filtering state
  const [entFilterCity, setEntFilterCity] = useState('All');
  const [entFilterCategory, setEntFilterCategory] = useState('All');

  // Fetch Services & SubServices dynamically from Backend API on mount.
  // Only in the customer ('client') view: on the login/admin/vendor screens
  // these calls (incl. the slow Render cold-start) just compete at app open.
  useEffect(() => {
    if (viewMode !== 'client') return;
    // Fetch services from backend
    fetch(`${API_BASE}/api/v1/services`)
      .then(res => res.json())
      .then(data => {
        const backendServices = data.services || data.data || [];
        if (backendServices.length > 0) {
          const mapped = backendServices.map((bs, index) => {
            const defaultMatch = CATEGORIES.find(c =>
              c.id.toLowerCase().includes(bs.code.toLowerCase()) ||
              bs.code.toLowerCase().includes(c.id.toLowerCase()) ||
              c.title.toLowerCase().includes(bs.name.toLowerCase())
            ) || CATEGORIES[index % CATEGORIES.length];

            return {
              id: bs.code || bs.id,
              title: bs.name,
              shortTitle: bs.name.split(' ')[0] + (bs.name.split(' ')[1] ? ' ' + bs.name.split(' ')[1] : ''),
              subtitle: bs.description || defaultMatch.subtitle,
              icon: defaultMatch.icon,
              color: defaultMatch.color,
              bg: defaultMatch.bg,
              subcategories: (bs.subServices && bs.subServices.length > 0)
                ? bs.subServices.map((sub, i) => ({
                  id: sub.id || `${bs.code}_${i}`,
                  name: sub.titleEn || sub.name,
                  desc: sub.desc || sub.description || '',
                  defaultNotes: `Issue: ${sub.titleEn} (${sub.desc})`,
                  checklist: sub.checklist || []
                }))
                : defaultMatch.subcategories
            };
          });

          setCategoriesList(mapped);
          setActiveCategory(mapped[0]);
          if (mapped[0].subcategories && mapped[0].subcategories.length > 0) {
            setSelectedSubcategories([mapped[0].subcategories[0]]);
          }
        }
      })
      .catch(err => {
        console.log('Backend offline or loading defaults:', err);
      });

    // Fetch adventure experiences from backend
    fetch(`${API_BASE}/api/v1/ent`)
      .then(res => res.json())
      .then(data => {
        const adventures = data.data || data || [];
        if (adventures.length > 0) {
          setEntAdventures(adventures);
          // Extract unique cities and categories for filtering
          const citiesSet = new Set(['All', ...adventures.map(a => a.city).filter(c => c)]);
          const categoriesSet = new Set(['All', ...adventures.map(a => a.category).filter(c => c)]);
          setEntCities(['All', ...citiesSet].sort());
          setEntCategories(['All', ...categoriesSet].sort());
        }
      })
      .catch(err => {
        console.log('Adventure backend offline or loading defaults:', err);
      });

    // Auto-fetch existing requests from backend
    loadAdminRequests();
    loadCustomerBookings();
  }, [viewMode]);

  // Scheduling: Date & Time
  const [selectedDate, setSelectedDate] = useState(16); // Apr 2025
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('10:30 AM - 12:30 PM');
  const [customTimeNote, setCustomTimeNote] = useState('Morning preferred before lunch');

  // Dynamic Live Quotation & Submitted Request State
  const [submittedRequest, setSubmittedRequest] = useState(null);
  const [liveQuotation, setLiveQuotation] = useState(null);
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);
  const [showAdminDesk, setShowAdminDesk] = useState(false);
  const [allBackendRequests, setAllBackendRequests] = useState([]);

  // Animate counter numbers when backend requests update
  useEffect(() => {
    const animateCounter = (element, target) => {
      const start = 0;
      const end = target;
      const duration = 1000;
      const startTime = performance.now();

      const animate = (currentTime) => {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const easeOut = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(start + (end - start) * easeOut);
        element.textContent = current >= end ? end : current;

        if (progress < 1) {
          requestAnimationFrame(animate);
        }
      };

      requestAnimationFrame(animate);
    };

    const requestsEl = document.getElementById('kpi-requests');
    const quotesEl = document.getElementById('kpi-quotes');
    const bookingsEl = document.getElementById('kpi-bookings');
    const valueEl = document.getElementById('kpi-value');

    if (requestsEl) animateCounter(requestsEl, allBackendRequests.length);
    if (quotesEl) animateCounter(quotesEl, allBackendRequests.filter(r => r.quotations?.[0]?.status === 'ACCEPTED').length);
    if (bookingsEl) animateCounter(bookingsEl, allBackendRequests.filter(r => r.directBookings?.length > 0).length);
    if (valueEl) animateCounter(valueEl, allBackendRequests.reduce((sum, r) => sum + (r.quotations?.[0]?.grandtotal || 0), 0));
  }, [allBackendRequests]);

  // Admin Custom Quote Form State
  const [adminQuoteForm, setAdminQuoteForm] = useState({
    requestId: '',
    items: [
      { item: 'Polymer-modified waterproof coating / bonding agent', qty: 2, unit: 'Bucket (20kg)', rate: 1850, amount: 3700 },
      { item: 'Fiberglass mesh reinforcement for corner joints & cracks', qty: 25, unit: 'R.Ft', rate: 35, amount: 875 },
      { item: 'Skilled Mason & Waterproofing Specialist Labor', qty: 2, unit: 'Days', rate: 1200, amount: 2400 }
    ],
    materialCost: 4575,
    laborCost: 2400,
    subtotal: 6975,
    taxGST: 1255,
    grandtotal: 8230,
    estimatedTimeline: '1 - 2 Working Days',
    termsAndConditions: 'Includes standard engineering specifications and quality materials.'
  });

  // Requests Tab & Chat Modal State
  const [requestsTab, setRequestsTab] = useState('requests');
  const [customerBookings, setCustomerBookings] = useState([]);
  const [ratingInputs, setRatingInputs] = useState({});

  const handleRatingStarClick = (itemId, star) => {
    setRatingInputs(prev => ({
      ...prev,
      [itemId]: { ...(prev[itemId] || { review: '' }), rating: star }
    }));
  };

  const handleRatingReviewChange = (itemId, review) => {
    setRatingInputs(prev => ({
      ...prev,
      [itemId]: { ...(prev[itemId] || { rating: 5 }), review }
    }));
  };

  const loadCustomerBookings = async () => {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
      const res = await fetch(`${API_BASE}/api/v1/direct-bookings`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      const data = await res.json();
      if (data && data.success && Array.isArray(data.bookings)) {
        setCustomerBookings(data.bookings);
      }
    } catch (e) {
      console.log('Failed to fetch direct bookings:', e);
    }
  };

  const handleSubmitRequestRating = async (requestId) => {
    const input = ratingInputs[requestId] || { rating: 5, review: '' };
    setRatingInputs(prev => ({
      ...prev,
      [requestId]: { ...prev[requestId], isSubmitting: true }
    }));

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
      const res = await fetch(`${API_BASE}/api/v1/requests/${requestId}/rate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          rating: input.rating || 5,
          review: input.review || ''
        })
      });
      const data = await res.json();
      if (data.success) {
        alert('Thank you! Your rating and feedback have been submitted successfully to the contractor.');
        await loadAdminRequests();
      } else {
        alert(data.message || 'Failed to submit rating');
      }
    } catch (e) {
      alert('Error submitting rating. Please verify server connection.');
    } finally {
      setRatingInputs(prev => ({
        ...prev,
        [requestId]: { ...prev[requestId], isSubmitting: false }
      }));
    }
  };

  const handleSubmitBookingRating = async (bookingId) => {
    const input = ratingInputs[bookingId] || { rating: 5, review: '' };
    setRatingInputs(prev => ({
      ...prev,
      [bookingId]: { ...prev[bookingId], isSubmitting: true }
    }));

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
      const res = await fetch(`${API_BASE}/api/v1/direct-bookings/${bookingId}/rate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          rating: input.rating || 5,
          review: input.review || ''
        })
      });
      const data = await res.json();
      if (data.success) {
        alert('Thank you! Your rating and feedback have been submitted successfully to the vendor.');
        await loadCustomerBookings();
      } else {
        alert(data.message || 'Failed to submit rating');
      }
    } catch (e) {
      alert('Error submitting rating. Please verify server connection.');
    } finally {
      setRatingInputs(prev => ({
        ...prev,
        [bookingId]: { ...prev[bookingId], isSubmitting: false }
      }));
    }
  };

  const [activeChat, setActiveChat] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInputText, setChatInputText] = useState('');

  const resolveChatThreadId = (context) => {
    if (!context) return 'thread_general';
    if (context.quoteNumber) return `thread_quote_${context.quoteNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    if (context.requestNumber) return `thread_req_${context.requestNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    if (context.tag) return `thread_ctx_${context.tag.toLowerCase().replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    return 'thread_general';
  };

  const fetchWebChatMessages = async (context) => {
    const threadId = resolveChatThreadId(context);
    try {
      const res = await fetch(`${API_BASE}/api/v1/chat/threads/${threadId}/messages`);
      const data = await res.json();
      if (data.success && data.data && data.data.length > 0) {
        setChatMessages(data.data.map(m => ({
          text: m.text,
          isUser: m.sender === 'customer',
          senderName: m.senderName,
          time: new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        })));
      }
      fetch(`${API_BASE}/api/v1/chat/threads/${threadId}/read`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reader: 'customer' })
      }).catch(() => { });
    } catch (_) { }
  };

  const openChatModal = (context) => {
    setActiveChat(context);
    setChatMessages([
      {
        text: `Hello! I am Er. Vikram Sharma, Senior Technical Lead at Hipro. How can I assist you with ${context.tag || context.quoteNumber ? 'Quotation #' + context.quoteNumber : 'your waterproofing requirements'} today?`,
        isUser: false,
        time: 'Just now'
      }
    ]);
    fetchWebChatMessages(context);
  };

  useEffect(() => {
    if (!activeChat) return;
    const interval = setInterval(() => {
      fetchWebChatMessages(activeChat);
    }, 2500);
    return () => clearInterval(interval);
  }, [activeChat]);

  const sendChatMessage = async (customText) => {
    const text = (customText || chatInputText).trim();
    if (!text || !activeChat) return;
    setChatMessages(prev => [...prev, { text, isUser: true, time: 'Just now' }]);
    if (!customText) setChatInputText('');

    const threadId = resolveChatThreadId(activeChat);
    try {
      await fetch(`${API_BASE}/api/v1/chat/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          threadId,
          sender: 'customer',
          senderName: activeChat.customerName || 'Client',
          text,
          contextType: activeChat.type || 'GENERAL',
          contextTag: activeChat.tag,
          quoteNumber: activeChat.quoteNumber,
          requestNumber: activeChat.requestNumber,
          customerName: activeChat.customerName || 'Client',
          customerPhone: activeChat.customerPhone
        })
      });
      fetchWebChatMessages(activeChat);
    } catch (e) {
      console.error('Send chat message failed', e);
    }
  };

  // Fetch all requests for Admin Desk
  const loadAdminRequests = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/requests`);
      const data = await res.json();
      if (data && data.data && data.data.length > 0) {
        setAllBackendRequests(data.data);
        setAdminQuoteForm(prev => {
          const currentExists = data.data.some(r => r.id === prev.requestId);
          return {
            ...prev,
            requestId: currentExists ? prev.requestId : data.data[0].id
          };
        });
      } else {
        setAllBackendRequests([]);
      }
    } catch (err) {
      console.log('Failed to fetch admin requests:', err);
    }
  };

  // Helper to create a quick demo request if none exist
  const handleCreateDemoRequest = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          servicecode: 'cat_waterproof',
          subServiceCode: 'Stop Roof & Terrace Water Leakage',
          issueDescription: 'Severe water seepage from terrace slab during monsoon rains. Area ~450 sq.ft.',
          propertyType: 'Residential Villa',
          propertySize: '1500 sq.ft',
          location: 'Bhilwara, Rajasthan',
          preferredDate: '16 Apr 2025',
          preferredTime: '10:30 AM - 12:30 PM',
          addressline: 'B-42, Shastri Nagar, Bhilwara'
        })
      });
      const data = await res.json();
      if (data.success && data.data) {
        setSubmittedRequest(data.data);
        await loadAdminRequests();
        setAdminQuoteForm(prev => ({ ...prev, requestId: data.data.id }));
      }
    } catch (e) {
      console.log('Demo request error:', e);
    }
  };

  // 1. User Submits Request for Free Inspection (Saved in Neon DB as SUBMITTED / ESTIMATING)
  const handleSendForQuotation = async () => {
    setIsSubmittingRequest(true);
    try {
      const formData = new FormData();
      formData.append('servicecode', activeCategory.id);
      formData.append('subServiceCode', selectedSubcategories.map(s => s.name).join(', '));
      formData.append('issueDescription', Object.values(patchDataBySubId).map(p => p.notes).filter(Boolean).join(' | ') || 'Repair inspection request');
      formData.append('propertyType', 'house');
      formData.append('propertySize', '1200 sq.ft');
      formData.append('location', 'Bhilwara');
      formData.append('preferredDate', `${selectedDate} Apr 2025`);
      formData.append('preferredTime', selectedTimeSlot);
      formData.append('addressline', 'B-42, Shastri Nagar, Bhilwara');

      const res = await fetch(`${API_BASE}/api/v1/requests`, {
        method: 'POST',
        body: formData
      });
      const data = await res.json();

      if (data.success && data.data) {
        setSubmittedRequest(data.data);
        setAdminQuoteForm(prev => ({ ...prev, requestId: data.data.id }));
        loadAdminRequests();
      }
    } catch (error) {
      console.log('Request submission error:', error);
    } finally {
      setIsSubmittingRequest(false);
      setCurrentScreen('request_submitted');
    }
  };

  // 2. Admin Sends Custom Quotation to User (POST /api/v1/quotations)
  const handleAdminSendQuotation = async (e) => {
    e.preventDefault();
    if (!adminQuoteForm.requestId) {
      alert('Please select a request to quote for');
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/v1/quotations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId: adminQuoteForm.requestId,
          lineItem: adminQuoteForm.items,
          materialCost: adminQuoteForm.materialCost,
          laborCost: adminQuoteForm.laborCost,
          subtotal: adminQuoteForm.subtotal,
          taxGST: adminQuoteForm.taxGST,
          grandtotal: adminQuoteForm.grandtotal,
          estimatedTimeline: adminQuoteForm.estimatedTimeline,
          termsAndConditions: adminQuoteForm.termsAndConditions,
          created_by: 'Hipro Technical Estimator Desk'
        })
      });
      const data = await res.json();

      if (data.success && data.data) {
        setLiveQuotation(data.data);
        setShowAdminDesk(false);
        loadAdminRequests();
        alert('✅ Quotation sent to customer successfully!');
        setCurrentScreen('estimation_review');
      } else {
        alert('Failed: ' + (data.message || 'Error'));
      }
    } catch (err) {
      alert('Error sending quote: ' + err.message);
    }
  };

  // 3. User Approves Quotation in Neon DB
  const handleApproveQuotation = async () => {
    if (liveQuotation?.id) {
      try {
        await fetch(`${API_BASE}/api/v1/quotations/${liveQuotation.id}/decision`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ decision: 'ACCEPTED' })
        });
      } catch (err) {
        console.log('Quote approval sync error:', err);
      }
    }
    setCurrentScreen('payment');
  };

  // When user clicks a Category on Home Page -> Open Subcategory page
  const handleCategoryClick = (category) => {
    setActiveCategory(category);
    // Pre-select first subcategory as default
    setSelectedSubcategories([category.subcategories[0]]);
    // Ensure default patch data exists
    setPatchDataBySubId(prev => ({
      ...prev,
      [category.subcategories[0].id]: {
        notes: category.subcategories[0].defaultNotes,
        photos: ['/images/patch_damage.svg']
      }
    }));
    setCurrentScreen('subcategory_selection');
  };

  // Toggle subcategory checkbox
  const toggleSubcategoryCheck = (sub) => {
    setSelectedSubcategories(prev => {
      const exists = prev.some(item => item.id === sub.id);
      let updated;
      if (exists) {
        if (prev.length === 1) return prev; // keep at least 1
        updated = prev.filter(item => item.id !== sub.id);
      } else {
        updated = [...prev, sub];
      }

      // Initialize patch data if not present
      if (!patchDataBySubId[sub.id]) {
        setPatchDataBySubId(p => ({
          ...p,
          [sub.id]: {
            notes: sub.defaultNotes,
            photos: ['/images/patch_damage.svg']
          }
        }));
      }
      return updated;
    });
  };

  // Start filling subforms one by one
  const handleStartSubforms = () => {
    if (selectedSubcategories.length === 0) {
      alert('Please select at least one sub-service!');
      return;
    }
    setCurrentSubformIdx(0);
    setCurrentScreen('subservice_patch_form');
  };

  // Move to next sub-service or to Date & Time screen
  const handleNextSubservice = () => {
    if (currentSubformIdx < selectedSubcategories.length - 1) {
      setCurrentSubformIdx(currentSubformIdx + 1);
    } else {
      // All subservices configured! Proceed to Date & Time
      setCurrentScreen('schedule_date_time');
    }
  };

  // Go back one sub-service
  const handlePrevSubservice = () => {
    if (currentSubformIdx > 0) {
      setCurrentSubformIdx(currentSubformIdx - 1);
    } else {
      setCurrentScreen('subcategory_selection');
    }
  };

  // Active subcategory in wizard
  const currentSubObj = selectedSubcategories[currentSubformIdx] || selectedSubcategories[0];
  const currentPatchData = patchDataBySubId[currentSubObj?.id] || {
    notes: currentSubObj?.defaultNotes || 'Patch repair required.',
    photos: ['/images/patch_damage.svg']
  };

  // Filtered adventure experiences based on city and category filters
  const filteredEntAdventures = entAdventures.filter((adventure) => {
    const cityMatch = entFilterCity === 'All' || adventure.city === entFilterCity;
    const categoryMatch = entFilterCategory === 'All' || adventure.category === entFilterCategory;
    return cityMatch && categoryMatch;
  });

  // Handle local image file upload for current subservice
  const handleUploadPhoto = (e) => {
    const file = e.target.files?.[0];
    if (file && currentSubObj) {
      const url = URL.createObjectURL(file);
      setPatchDataBySubId(prev => ({
        ...prev,
        [currentSubObj.id]: {
          ...prev[currentSubObj.id],
          photos: [...(prev[currentSubObj.id]?.photos || []), url]
        }
      }));
    }
  };

  // Sync bottom navigation tabs
  const navigateToTab = (tab) => {
    setActiveTab(tab);
    if (tab === 'home') setCurrentScreen('home');
    if (tab === 'services') setCurrentScreen('services');
    if (tab === 'bookings') setCurrentScreen('my_bookings');
    if (tab === 'projects') setCurrentScreen('projects');
    if (tab === 'profile') setCurrentScreen('profile');
  };

  const showBottomNav = ['home', 'services', 'my_bookings', 'projects', 'profile'].includes(currentScreen);

  if (viewMode === 'admin_login') {
    return (
      <Suspense fallback={<PanelFallback />}>
      <AdminLoginPage
        onLoginSuccess={() => setViewMode('admin')}
        onSwitchToVendor={() => {
          try { window.history.pushState(null, '', '/'); } catch (e) { }
          setViewMode('login');
        }}
      />
      </Suspense>
    );
  }
  if (viewMode === 'register') {
    return (
      <Suspense fallback={<PanelFallback />}>
      <VendorRegisterPage
        onRegisterSuccess={() => {
          try { window.history.replaceState(null, '', '/'); } catch (e) { }
          setViewMode('vendor');
        }}
        onSwitchToLogin={() => {
          try { window.history.pushState(null, '', '/'); } catch (e) { }
          setViewMode('login');
        }}
      />
      </Suspense>
    );
  }
  if (viewMode === 'login' || viewMode === 'adventure_login') {
    return (
      <LoginPage
        onLoginSuccess={(role) => {
          if (role && role !== 'VENDOR') {
            setViewMode('admin');
          } else {
            setViewMode('vendor');
          }
        }}
        onSwitchToRegister={() => {
          try { window.history.pushState(null, '', '/register'); } catch (e) { }
          setViewMode('register');
        }}
        onSwitchToStaff={() => {
          try { window.history.pushState(null, '', ADMIN_ROUTE); } catch (e) { }
          setViewMode('admin_login');
        }}
      />
    );
  }
  if (viewMode === 'vendor') {
    return (
      <Suspense fallback={<PanelFallback />}>
      <VendorPanel
        onLogout={() => {
          clearStoredSession();
          try { window.history.replaceState(null, '', '/'); } catch (e) { }
          setViewMode('login');
        }}
      />
      </Suspense>
    );
  }
  if (viewMode === 'admin') {
    return (
      <Suspense fallback={<PanelFallback />}>
      <AdminApp
        onSwitchToCustomerApp={() => setViewMode('client')}
        onSwitchToVendor={() => {
          clearStoredSession();
          try { window.history.replaceState(null, '', '/'); } catch (e) { }
          setViewMode('login');
        }}
        onLogout={() => {
          clearStoredSession();
          try { window.history.replaceState(null, '', ADMIN_ROUTE); } catch (e) { }
          setViewMode('admin_login');
        }}
      />
      </Suspense>
    );
  }

  return (
    <div className="app-shell">
      {/* Clean App Header */}
      <div className="app-header">
        <div>
          <div className="brand-title">
            <span style={{ color: '#1D4ED8', marginRight: '6px' }}>HP</span> HINDUSTAN PROJECTS
          </div>
          <div className="brand-subtitle">Construction • Repairs • Maintenance</div>
        </div>
        <button className="nav-icon-btn" onClick={() => setCurrentScreen('profile')}>
          <User size={18} />
        </button>
      </div>

      {/* Scrollable Screen Content */}
      <div className="app-content">

        {/* ================= 1. HOME SCREEN: SHOWS CATEGORIES ================= */}
        {currentScreen === 'home' && (
          <div className="app-screen">
            {/* Location Bar */}
            <div style={{ padding: '12px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fff', borderBottom: '1px solid #F1F5F9' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <MapPin size={15} color="#0B2545" />
                <span style={{ fontSize: '14.5px', fontWeight: '700', color: '#0B2545' }}>Bhilwara, Rajasthan</span>
                <ChevronDown size={14} color="#64748B" />
              </div>
              <button
                onClick={() => liveQuotation ? setCurrentScreen('estimation_review') : null}
                style={{ width: '34px', height: '34px', borderRadius: '50%', background: '#F8FAFC', border: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', position: 'relative' }}
              >
                <Bell size={16} color="#0B2545" />
                {liveQuotation && (
                  <span style={{ position: 'absolute', top: '5px', right: '5px', width: '8px', height: '8px', borderRadius: '50%', background: '#EF4444' }} />
                )}
              </button>
            </div>

            {/* Brand Header */}
            <div style={{ padding: '14px 18px 8px 18px' }}>
              <h1 style={{ fontSize: '18px', fontWeight: '800', color: '#0B2545', fontFamily: 'Outfit', letterSpacing: '0.5px' }}>
                HINDUSTAN PROJECTS
              </h1>
              <div style={{ fontSize: '14.5px', color: '#64748B', fontWeight: '500', marginTop: '2px' }}>
                Construction &nbsp;|&nbsp; Architecture &nbsp;|&nbsp; Engineering
              </div>
            </div>

            {/* How It Works - 3 Simple Steps */}
            <div style={{ padding: '0 16px 12px 16px' }}>
              <div style={{ fontSize: '14.5px', fontWeight: '800', color: '#0B2545', marginBottom: '10px', fontFamily: 'Outfit' }}>
                How It Works
              </div>
              <div className="steps-container">
                <div>
                  <div className="step-badge">1</div>
                  <div className="step-text">Choose a Service</div>
                  <div className="step-subtext">Pick what needs repair at your home or office</div>
                </div>
                <div>
                  <div className="step-badge">2</div>
                  <div className="step-text">Upload Photos</div>
                  <div className="step-subtext">Share photos of the damaged area for a free quote</div>
                </div>
                <div>
                  <div className="step-badge">3</div>
                  <div className="step-text">Approve &amp; Pay</div>
                  <div className="step-subtext">Review the quotation, approve, and pay online</div>
                </div>
              </div>
            </div>

            {/* QUOTATION RECEIVED ALERT CARD */}
            {liveQuotation && (
              <div style={{ padding: '0 16px', marginBottom: '16px' }}>
                <div style={{ background: '#FFFFFF', border: '1.5px solid #3B82F6', borderRadius: '18px', padding: '14px', boxShadow: '0 4px 16px rgba(59, 130, 246, 0.12)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#EFF6FF', padding: '4px 8px', borderRadius: '12px' }}>
                      <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#2563EB', display: 'inline-block' }} />
                      <span style={{ fontSize: '14.5px', fontWeight: '700', color: '#1D4ED8' }}>NEW QUOTATION RECEIVED</span>
                    </div>
                    <span style={{ fontSize: '14.5px', color: '#64748B', fontWeight: '600' }}>#{liveQuotation.quoteNumber}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '12px' }}>
                    <img
                      src="https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=200&q=80"
                      alt="Quotation Scope"
                      style={{ width: '56px', height: '56px', borderRadius: '12px', objectFit: 'cover' }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '14.5px', fontWeight: '700', color: '#0B2545' }}>Inspection & Waterproofing Scope</div>
                      <div style={{ fontSize: '17px', fontWeight: '800', color: '#1D4ED8', marginTop: '2px' }}>
                        ₹{liveQuotation.grandtotal?.toLocaleString('en-IN') || liveQuotation.grandtotal}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => setCurrentScreen('estimation_review')}
                    style={{ width: '100%', background: '#1D4ED8', color: '#fff', border: 'none', padding: '10px', borderRadius: '12px', fontSize: '13.5px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  >
                    View Quotation & Scope →
                  </button>
                </div>
              </div>
            )}

            {/* Our Services Grid */}
            <div style={{ padding: '0 16px 12px 16px' }}>
              <div style={{ fontSize: '15px', fontWeight: '800', color: '#0B2545', marginBottom: '10px', fontFamily: 'Outfit' }}>
                Our Services
              </div>
              <div className="service-grid">
                {(categoriesList.length > 0 ? categoriesList : CATEGORIES).map((cat) => (
                  <div
                    key={cat.id}
                    className="service-card"
                    onClick={() => handleCategoryClick(cat)}
                  >
                    <div className="card-icon" style={{ background: cat.bg, color: cat.color }}>
                      <cat.icon size={20} />
                    </div>
                    <div className="card-title">{cat.title}</div>
                    <div className="card-desc">{cat.subtitle}</div>
                    <div className="card-tag" style={{ background: cat.color, color: '#fff' }}>{cat.shortTitle}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Action */}
            <div style={{ padding: '0 16px 20px 16px' }}>
              <button
                className="btn-clean-primary"
                onClick={() => handleCategoryClick(categoriesList.length > 0 ? categoriesList[0] : CATEGORIES[0])}
              >
                <Wrench size={16} /> Get a Free Quote →
              </button>
            </div>
          </div>
        )}

        {/* ================= SERVICES SCREEN: CLEAR SERVICE CATALOG ================= */}
        {currentScreen === 'services' && (
          <div className="app-screen">
            <div className="sub-header">
              <button className="back-btn" onClick={() => setCurrentScreen('home')}>
                <ArrowLeft size={18} />
              </button>
              <div className="sub-title">All Services</div>
              <div style={{ width: '24px' }} />
            </div>

            <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ fontSize: '14.5px', fontWeight: '800', color: '#0B2545', marginBottom: '8px', fontFamily: 'Outfit' }}>
                Choose what you need
              </div>
              <p style={{ fontSize: '13.5px', color: '#64748B', marginBottom: '16px', lineHeight: '1.4' }}>
                Select a service to describe your issue, upload photos of the damaged area, and get a free quotation.
              </p>

              <div className="service-grid">
                {(categoriesList.length > 0 ? categoriesList : CATEGORIES).map((cat) => (
                  <div
                    key={cat.id}
                    className="service-card"
                    onClick={() => handleCategoryClick(cat)}
                  >
                    <div className="card-icon" style={{ background: cat.bg, color: cat.color }}>
                      <cat.icon size={20} />
                    </div>
                    <div className="card-title">{cat.title}</div>
                    <div className="card-desc">{cat.subtitle}</div>
                    <div style={{ fontSize: '14.5px', fontWeight: '700', color: '#64748B', marginTop: '6px' }}>
                      {cat.subcategories.length} sub-services
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ background: '#F1F5F9', borderRadius: '12px', padding: '14px', marginTop: '8px' }}>
                <div style={{ fontSize: '13.5px', fontWeight: '800', color: '#0B2545', marginBottom: '6px' }}>
                  What happens next?
                </div>
                <div style={{ fontSize: '14.5px', color: '#64748B', lineHeight: '1.5' }}>
                  • We review your photos and issue details<br />
                  • You receive an itemized quotation (materials, labor, GST)<br />
                  • Approve and pay online — work begins after payment
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= 2. SUBCATEGORY PAGE (USER SELECTS CHECKBOXES & CLICKS NEXT) ================= */}
        {currentScreen === 'subcategory_selection' && (
          <div className="app-screen">
            <div className="subscreen-top-header">
              <button className="back-btn" onClick={() => setCurrentScreen('home')}>
                <ArrowLeft size={18} />
              </button>
              <div className="subscreen-title">{activeCategory.title}</div>
              <div style={{ width: '24px' }} />
            </div>

            <div style={{ padding: '16px' }}>
              {/* Category Header */}
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center', background: activeCategory.bg, padding: '14px', borderRadius: '16px', marginBottom: '14px' }}>
                <div style={{ width: '46px', height: '46px', borderRadius: '12px', background: '#fff', color: activeCategory.color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <activeCategory.icon size={24} />
                </div>
                <div>
                  <h2 style={{ fontSize: '16px', fontWeight: '800', color: '#0B2545' }}>{activeCategory.title}</h2>
                  <div style={{ fontSize: '14.5px', color: '#64748B' }}>{activeCategory.subtitle}</div>
                </div>
              </div>

              <div style={{ fontSize: '14.5px', fontWeight: '700', color: '#0B2545', marginBottom: '6px' }}>
                Select Sub-Services (Checkboxes):
              </div>
              <p style={{ fontSize: '14.5px', color: '#64748B', marginBottom: '14px' }}>
                Check all the services you need. For each checked service, a sub-form will open next to upload patch photos.
              </p>

              {/* Subcategory Checkbox List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '24px' }}>
                {activeCategory.subcategories.map((sub) => {
                  const isChecked = selectedSubcategories.some(item => item.id === sub.id);
                  return (
                    <div
                      key={sub.id}
                      onClick={() => toggleSubcategoryCheck(sub)}
                      style={{
                        background: isChecked ? '#EFF6FF' : '#fff',
                        border: `1.5px solid ${isChecked ? '#1D4ED8' : '#E2E8F0'}`,
                        borderRadius: '14px',
                        padding: '12px 14px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      {/* Interactive Checkbox */}
                      <div style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '5px',
                        border: `2px solid ${isChecked ? '#1D4ED8' : '#CBD5E1'}`,
                        background: isChecked ? '#1D4ED8' : '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        {isChecked && <Check size={14} color="#fff" />}
                      </div>

                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '14.5px', fontWeight: '700', color: '#0F172A' }}>{sub.name}</div>
                        <div style={{ fontSize: '14.5px', color: '#64748B', marginTop: '2px' }}>{sub.desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* NEXT BUTTON */}
              <button
                className="btn-hp-primary"
                onClick={handleStartSubforms}
                disabled={selectedSubcategories.length === 0}
                style={{ opacity: selectedSubcategories.length === 0 ? 0.6 : 1 }}
              >
                Next ({selectedSubcategories.length} {selectedSubcategories.length === 1 ? 'Service' : 'Services'} Selected) →
              </button>
            </div>
          </div>
        )}

        {/* ================= 3. SUB-FORM FOR EACH SUB-SERVICE INDIVIDUALLY (PATCH WORK & IMAGES) ================= */}
        {currentScreen === 'subservice_patch_form' && (
          <div className="app-screen">
            <div className="subscreen-top-header">
              <button className="back-btn" onClick={handlePrevSubservice}>
                <ArrowLeft size={18} />
              </button>
              <div className="subscreen-title">
                Sub-Service {currentSubformIdx + 1} of {selectedSubcategories.length}
              </div>
              <div style={{ width: '24px' }} />
            </div>

            <div style={{ padding: '16px' }}>
              {/* Wizard Progress Indicator */}
              <div className="wizard-progress-bar">
                <div style={{ fontSize: '14.5px', fontWeight: '700', color: '#0B2545' }}>
                  SERVICE {currentSubformIdx + 1} OF {selectedSubcategories.length}
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  {selectedSubcategories.map((_, idx) => (
                    <div
                      key={idx}
                      style={{
                        width: idx === currentSubformIdx ? '20px' : '8px',
                        height: '8px',
                        borderRadius: '4px',
                        background: idx <= currentSubformIdx ? '#0B2545' : '#CBD5E1',
                        transition: 'all 0.2s ease'
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Active Sub-Service Title Badge */}
              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '12px 14px', borderRadius: '14px', marginBottom: '16px' }}>
                <span style={{ fontSize: '13.5px', fontWeight: '800', color: '#1D4ED8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  {activeCategory.title}
                </span>
                <h3 style={{ fontSize: '15px', fontWeight: '800', color: '#0B2545', marginTop: '2px' }}>
                  {currentSubObj.name}
                </h3>
                <div style={{ fontSize: '14.5px', color: '#64748B', marginTop: '2px' }}>
                  {currentSubObj.desc}
                </div>
              </div>

              {/* 1. UPLOAD IMAGES FOR THIS SUB-SERVICE */}
              <div style={{ marginBottom: '16px' }}>
                <div style={{ fontSize: '13.5px', fontWeight: '700', color: '#0B2545', marginBottom: '4px' }}>
                  1. Upload Images of Patch Work Area:
                </div>
                <div style={{ fontSize: '14.5px', color: '#64748B', marginBottom: '8px' }}>
                  Upload clear photos of this specific damaged spot or crack.
                </div>

                {/* Photo Upload Zone */}
                <label style={{ display: 'block', border: '2px dashed #93C5FD', background: '#EFF6FF', borderRadius: '12px', padding: '14px', textAlign: 'center', cursor: 'pointer' }}>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadPhoto}
                    style={{ display: 'none' }}
                  />
                  <UploadCloud size={24} color="#1D4ED8" style={{ margin: '0 auto 4px auto' }} />
                  <div style={{ fontSize: '13.5px', fontWeight: '700', color: '#1D4ED8' }}>
                    Tap to Take Photo or Upload Image
                  </div>
                </label>

                {/* Uploaded Photos Preview for this specific subservice */}
                {currentPatchData.photos && currentPatchData.photos.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '10px' }}>
                    {currentPatchData.photos.map((pUrl, pIdx) => (
                      <div key={pIdx} style={{ position: 'relative', height: '65px', borderRadius: '8px', overflow: 'hidden', border: '1px solid #CBD5E1' }}>
                        <img src={pUrl} alt="Patch" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        <button
                          onClick={() => {
                            const remaining = currentPatchData.photos.filter((_, i) => i !== pIdx);
                            setPatchDataBySubId(prev => ({
                              ...prev,
                              [currentSubObj.id]: { ...currentPatchData, photos: remaining }
                            }));
                          }}
                          style={{ position: 'absolute', top: '3px', right: '3px', background: 'rgba(0,0,0,0.6)', border: 'none', color: '#fff', borderRadius: '50%', width: '16px', height: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                        >
                          <X size={10} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 2. ENTER DETAILS OF THIS SUB-SERVICE */}
              <div style={{ marginBottom: '24px' }}>
                <div style={{ fontSize: '13.5px', fontWeight: '700', color: '#0B2545', marginBottom: '4px' }}>
                  2. Patch Work Detail / Measurements:
                </div>
                <textarea
                  rows={3}
                  value={currentPatchData.notes || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPatchDataBySubId(prev => ({
                      ...prev,
                      [currentSubObj.id]: { ...currentPatchData, notes: val }
                    }));
                  }}
                  placeholder="Enter details like dimensions (e.g. 10x12 ft), depth of crack, wall location..."
                  style={{ width: '100%', borderRadius: '10px', border: '1px solid #CBD5E1', padding: '10px', fontSize: '13.5px', outline: 'none' }}
                />
              </div>

              {/* Navigation Buttons: Previous / Next */}
              <div style={{ display: 'flex', gap: '10px' }}>
                {currentSubformIdx > 0 && (
                  <button
                    className="btn-hp-secondary"
                    style={{ flex: 1 }}
                    onClick={handlePrevSubservice}
                  >
                    ← Previous
                  </button>
                )}
                <button
                  className="btn-hp-primary"
                  style={{ flex: 2 }}
                  onClick={handleNextSubservice}
                >
                  {currentSubformIdx < selectedSubcategories.length - 1
                    ? `Next: ${selectedSubcategories[currentSubformIdx + 1]?.name} →`
                    : 'Next: Select Date & Time →'
                  }
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= 4. DATE & TIME SELECTION SCREEN ================= */}
        {currentScreen === 'schedule_date_time' && (
          <div className="app-screen">
            <div className="subscreen-top-header">
              <button className="back-btn" onClick={() => setCurrentScreen('subservice_patch_form')}>
                <ArrowLeft size={18} />
              </button>
              <div className="subscreen-title">Select Date & Time</div>
              <div style={{ width: '24px' }} />
            </div>

            <div style={{ padding: '16px' }}>
              {/* Summary of configured sub-services */}
              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '10px 12px', borderRadius: '12px', marginBottom: '16px' }}>
                <div style={{ fontSize: '13.5px', color: '#64748B', fontWeight: '700' }}>
                  CONFIGURED SUB-SERVICES ({selectedSubcategories.length}):
                </div>
                <div style={{ fontSize: '13.5px', fontWeight: '700', color: '#0B2545', marginTop: '2px' }}>
                  {selectedSubcategories.map(s => s.name).join(' • ')}
                </div>
              </div>

              {/* 1. SELECT DATE */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '14.5px', fontWeight: '700', color: '#0B2545' }}>1. Select Date</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', fontWeight: '700', color: '#0B2545' }}>
                  <span>&lt;</span> Apr 2025 <span>&gt;</span>
                </div>
              </div>

              <div style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '12px 8px', marginBottom: '18px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', textAlign: 'center', fontSize: '13.5px', color: '#94A3B8', fontWeight: '600', marginBottom: '8px' }}>
                  <span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', textAlign: 'center', fontSize: '13.5px', fontWeight: '600' }}>
                  {[13, 14, 15, 16, 17, 18, 19].map(date => (
                    <div
                      key={date}
                      onClick={() => setSelectedDate(date)}
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto',
                        cursor: 'pointer',
                        background: selectedDate === date ? '#0B2545' : 'transparent',
                        color: selectedDate === date ? '#fff' : '#0F172A',
                        fontWeight: selectedDate === date ? '700' : '500'
                      }}
                    >
                      {date}
                    </div>
                  ))}
                </div>
              </div>

              {/* 2. SELECT TIME */}
              <div style={{ marginBottom: '16px' }}>
                <div style={{ fontSize: '14.5px', fontWeight: '700', color: '#0B2545', marginBottom: '6px' }}>
                  2. Select Time Window:
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', marginBottom: '10px' }}>
                  {[
                    '09:00 AM - 11:00 AM',
                    '11:30 AM - 01:30 PM',
                    '02:30 PM - 04:30 PM',
                    '05:00 PM - 07:00 PM'
                  ].map(slot => (
                    <button
                      key={slot}
                      onClick={() => setSelectedTimeSlot(slot)}
                      style={{
                        padding: '10px 8px',
                        borderRadius: '10px',
                        border: `1.5px solid ${selectedTimeSlot === slot ? '#0B2545' : '#E2E8F0'}`,
                        background: selectedTimeSlot === slot ? '#0B2545' : '#fff',
                        color: selectedTimeSlot === slot ? '#fff' : '#0F172A',
                        fontSize: '14.5px',
                        fontWeight: '600',
                        cursor: 'pointer'
                      }}
                    >
                      {slot}
                    </button>
                  ))}
                </div>

                <label style={{ display: 'block', fontSize: '14.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  Custom time note (optional):
                </label>
                <input
                  type="text"
                  value={customTimeNote}
                  onChange={(e) => setCustomTimeNote(e.target.value)}
                  placeholder="e.g. Please call before arriving"
                  style={{ width: '100%', borderRadius: '10px', border: '1px solid #CBD5E1', padding: '10px 12px', fontSize: '13.5px', outline: 'none' }}
                />
              </div>

              <button
                className="btn-hp-primary"
                disabled={isSubmittingRequest}
                onClick={handleSendForQuotation}
              >
                {isSubmittingRequest ? 'Submitting to Engineering Team...' : 'Send for Inspection & Quotation (₹0 Upfront)'}
              </button>
            </div>
          </div>
        )}

        {/* ================= 4.5. REQUEST SUBMITTED — UNDER REVIEW BY ESTIMATOR ================= */}
        {currentScreen === 'request_submitted' && (
          <div className="app-screen" style={{ padding: '24px 16px', textAlign: 'center' }}>
            <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#FEF3C7', color: '#D97706', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px auto' }}>
              <Clock size={36} />
            </div>

            <span style={{ fontSize: '14.5px', fontWeight: '800', background: '#FEF3C7', color: '#B45309', padding: '4px 10px', borderRadius: '8px', letterSpacing: '0.5px' }}>
              🟡 UNDER ESTIMATOR REVIEW (₹0 UPFRONT)
            </span>

            <h2 style={{ fontSize: '18px', fontWeight: '800', color: '#0B2545', fontFamily: 'Outfit', marginTop: '12px', marginBottom: '6px' }}>
              Request #{submittedRequest?.requestNumber || 'REQ-2026-0841'} Submitted!
            </h2>

            <p style={{ fontSize: '13.5px', color: '#64748B', lineHeight: '1.5', maxWidth: '320px', margin: '0 auto 20px auto' }}>
              Our civil engineering team in Bhilwara is reviewing your uploaded damage photos & patch work notes.
            </p>

            {/* Request Details Card */}
            <div style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: '16px', padding: '14px', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #F1F5F9', paddingBottom: '6px' }}>
                <span style={{ fontSize: '14.5px', color: '#64748B' }}>Category:</span>
                <span style={{ fontSize: '13.5px', fontWeight: '700', color: '#0B2545' }}>{activeCategory.title}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #F1F5F9', paddingBottom: '6px' }}>
                <span style={{ fontSize: '14.5px', color: '#64748B' }}>Sub-Services:</span>
                <span style={{ fontSize: '13.5px', fontWeight: '700', color: '#0B2545' }}>{selectedSubcategories.length} Selected</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '14.5px', color: '#64748B' }}>Preferred Slot:</span>
                <span style={{ fontSize: '13.5px', fontWeight: '700', color: '#0B2545' }}>{selectedDate} Apr 2025 ({selectedTimeSlot})</span>
              </div>
            </div>

            {/* Simulate Admin Sending Quote Action */}
            <div style={{ background: '#EFF6FF', border: '1.5px dashed #93C5FD', borderRadius: '16px', padding: '14px', marginBottom: '14px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: '800', color: '#1D4ED8', marginBottom: '4px' }}>
                👨‍💼 Admin / Estimator Simulation:
              </div>
              <div style={{ fontSize: '14.5px', color: '#475569', marginBottom: '10px' }}>
                As Admin, open the Estimator Desk to prepare custom material & labor pricing for this request.
              </div>
              <button
                onClick={() => {
                  loadAdminRequests();
                  setShowAdminDesk(true);
                }}
                style={{ width: '100%', background: '#1D4ED8', color: '#fff', border: 'none', padding: '10px', borderRadius: '10px', fontSize: '13.5px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
              >
                <FileText size={14} /> Open Estimator Desk & Send Quote →
              </button>
            </div>

            <button
              className="btn-hp-secondary"
              onClick={() => setCurrentScreen('my_bookings')}
            >
              Track in My Bookings
            </button>
          </div>
        )}

        {/* ================= 5. ESTIMATION / QUOTATION REVIEW (USER APPROVES THEN WE START WORKING) ================= */}
        {currentScreen === 'estimation_review' && (
          <div className="app-screen">
            <div className="subscreen-top-header">
              <button className="back-btn" onClick={() => setCurrentScreen('request_submitted')}>
                <ArrowLeft size={18} />
              </button>
              <div className="subscreen-title">Work Quotation</div>
              <div style={{ width: '24px' }} />
            </div>

            <div style={{ padding: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#0B2545' }}>
                    Quotation #{liveQuotation?.quoteNumber || 'EST-2026-8942'}
                  </h3>
                  <div style={{ fontSize: '14.5px', color: '#64748B' }}>
                    Scheduled Date: <strong>{selectedDate} Apr 2025</strong> ({selectedTimeSlot})
                  </div>
                </div>
                <span style={{ fontSize: '13.5px', fontWeight: '700', background: '#ECFDF5', color: '#047857', padding: '4px 8px', borderRadius: '6px' }}>
                  {liveQuotation?.status === 'ACCEPTED' ? 'APPROVED' : 'QUOTATION READY'}
                </span>
              </div>

              {/* Dynamic Itemized Line Items from Neon DB */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
                {liveQuotation?.lineItem && Array.isArray(liveQuotation.lineItem) && liveQuotation.lineItem.length > 0 ? (
                  liveQuotation.lineItem.map((item, idx) => (
                    <div key={idx} style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '12px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '6px', marginBottom: '6px' }}>
                        <span style={{ fontWeight: '800', fontSize: '13.5px', color: '#0B2545' }}>{item.item}</span>
                        <span style={{ fontSize: '13.5px', fontWeight: '800', color: '#1D4ED8' }}>₹{Number(item.amount).toLocaleString()}</span>
                      </div>
                      <div style={{ fontSize: '14.5px', color: '#475569', background: '#F8FAFC', padding: '6px 8px', borderRadius: '6px' }}>
                        Qty: {item.qty} {item.unit} @ ₹{item.rate}/{item.unit}
                      </div>
                    </div>
                  ))
                ) : (
                  selectedSubcategories.map((sub, idx) => {
                    const cost = 4200 + idx * 1800;
                    const patch = patchDataBySubId[sub.id] || {};
                    return (
                      <div key={sub.id} style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '12px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '6px', marginBottom: '6px' }}>
                          <span style={{ fontWeight: '800', fontSize: '13.5px', color: '#0B2545' }}>{sub.name}</span>
                          <span style={{ fontSize: '13.5px', fontWeight: '800', color: '#1D4ED8' }}>₹{cost.toLocaleString()}</span>
                        </div>
                        <div style={{ fontSize: '14.5px', color: '#475569', background: '#F8FAFC', padding: '6px 8px', borderRadius: '6px' }}>
                          "{patch.notes || 'Patch repair specified.'}"
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Total Summary (Calculated from Backend Quotation) */}
              <div style={{ background: '#0B2545', color: '#fff', borderRadius: '16px', padding: '14px', marginBottom: '18px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', fontSize: '13.5px', opacity: 0.8 }}>
                  <span>Material Cost</span>
                  <span>₹{Number(liveQuotation?.materialCost || (selectedSubcategories.length * 2400)).toLocaleString()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', fontSize: '13.5px', opacity: 0.8 }}>
                  <span>Labor & Specialist Wages</span>
                  <span>₹{Number(liveQuotation?.laborCost || (selectedSubcategories.length * 1800)).toLocaleString()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', fontSize: '13.5px', opacity: 0.8 }}>
                  <span>GST (18%)</span>
                  <span>₹{Number(liveQuotation?.taxGST || 585).toLocaleString()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid rgba(255,255,255,0.15)', paddingTop: '8px' }}>
                  <div>
                    <div style={{ fontSize: '14.5px', opacity: 0.8 }}>TOTAL PAYABLE</div>
                    <div style={{ fontSize: '13.5px', color: '#F59E0B' }}>Includes all materials, labor & GST</div>
                  </div>
                  <div style={{ fontSize: '20px', fontWeight: '800', fontFamily: 'Outfit', color: '#F59E0B' }}>
                    ₹{Number(liveQuotation?.grandtotal || liveQuotation?.totalCost || (selectedSubcategories.length * 4200 + 1800)).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Action: Approve Quotation then we start working */}
              <button
                className="btn-hp-primary"
                onClick={handleApproveQuotation}
              >
                Approve Quotation & Proceed to Payment
              </button>
            </div>
          </div>
        )}

        {/* ================= 6. PAYMENT SCREEN ================= */}
        {currentScreen === 'payment' && (
          <div className="app-screen">
            <div className="subscreen-top-header">
              <button className="back-btn" onClick={() => setCurrentScreen('estimation_review')}>
                <ArrowLeft size={18} />
              </button>
              <div className="subscreen-title">Payment</div>
              <div style={{ width: '24px' }} />
            </div>

            <div style={{ padding: '16px' }}>
              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '14px', marginBottom: '18px' }}>
                <div style={{ fontSize: '14.5px', color: '#64748B', fontWeight: '600' }}>Approved Quotation Amount</div>
                <div style={{ fontSize: '24px', fontWeight: '800', color: '#0B2545', fontFamily: 'Outfit' }}>
                  ₹{Number(liveQuotation?.grandtotal || liveQuotation?.totalCost || (selectedSubcategories.length * 4200 + 1800)).toLocaleString()}
                </div>
              </div>

              <div style={{ fontSize: '14.5px', fontWeight: '700', color: '#0B2545', marginBottom: '10px' }}>
                Select Payment Method
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
                {[
                  { id: 'upi', label: 'UPI (Google Pay, PhonePe, Paytm)' },
                  { id: 'card', label: 'Card (Visa, MasterCard, RuPay)' },
                  { id: 'wallet', label: 'Wallet (Paytm, PhonePe)' },
                  { id: 'netbanking', label: 'Net Banking' },
                  { id: 'cod', label: 'Milestone / Post-Service Payment' }
                ].map(method => (
                  <div
                    key={method.id}
                    onClick={() => setSelectedPaymentMethod(method.id)}
                    style={{
                      background: '#fff',
                      border: `1.5px solid ${selectedPaymentMethod === method.id ? '#1D4ED8' : '#E2E8F0'}`,
                      borderRadius: '12px',
                      padding: '12px 14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: '18px', height: '18px', borderRadius: '50%', border: `2px solid ${selectedPaymentMethod === method.id ? '#1D4ED8' : '#CBD5E1'}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {selectedPaymentMethod === method.id && (
                          <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#1D4ED8' }} />
                        )}
                      </div>
                      <span style={{ fontSize: '13.5px', fontWeight: '600', color: '#0F172A' }}>{method.label}</span>
                    </div>
                    <ChevronRight size={14} color="#94A3B8" />
                  </div>
                ))}
              </div>

              <button
                className="btn-hp-primary"
                onClick={() => setCurrentScreen('confirmation')}
              >
                Pay Now & Start Work
              </button>
            </div>
          </div>
        )}

        {/* ================= 7. CONFIRMATION & WORK STARTED ================= */}
        {currentScreen === 'confirmation' && (
          <div className="app-screen" style={{ padding: '24px 20px', textAlign: 'center', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <div style={{ width: '70px', height: '70px', borderRadius: '50%', background: '#ECFDF5', color: '#10B981', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px auto' }}>
              <CheckCircle2 size={42} />
            </div>

            <h1 style={{ fontSize: '20px', fontWeight: '800', color: '#0B2545', fontFamily: 'Outfit' }}>
              Quotation Approved & Work Started!
            </h1>
            <p style={{ fontSize: '13.5px', color: '#64748B', marginTop: '4px', marginBottom: '20px' }}>
              Scheduled for <strong>{selectedDate} Apr 2025</strong> ({selectedTimeSlot}). Our team has started working!
            </p>

            <div style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: '16px', padding: '16px', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '24px' }}>
              <div>
                <div style={{ fontSize: '13.5px', color: '#94A3B8', fontWeight: '600' }}>SCHEDULED DATE & TIME</div>
                <div style={{ fontSize: '14.5px', fontWeight: '700', color: '#0B2545' }}>{selectedDate} Apr 2025 • {selectedTimeSlot}</div>
              </div>
              <div>
                <div style={{ fontSize: '13.5px', color: '#94A3B8', fontWeight: '600' }}>SERVICES APPROVED ({selectedSubcategories.length})</div>
                <div style={{ fontSize: '14.5px', fontWeight: '700', color: '#0B2545' }}>
                  {selectedSubcategories.map(s => s.name).join(', ')}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '13.5px', color: '#94A3B8', fontWeight: '600' }}>SERVICE EXECUTION</div>
                <div style={{ fontSize: '14.5px', fontWeight: '700', color: '#10B981' }}>Standard Engineering Quality</div>
              </div>
            </div>

            <button
              className="btn-hp-primary"
              style={{ marginBottom: '10px' }}
              onClick={() => setCurrentScreen('my_bookings')}
            >
              Track Work Progress
            </button>

            <button
              className="btn-hp-secondary"
              onClick={() => setCurrentScreen('home')}
            >
              Back to Home
            </button>
          </div>
        )}

        {/* ================= 8. REQUESTS & QUOTATIONS ================= */}
        {currentScreen === 'my_bookings' && (
          <div className="app-screen">
            <div className="subscreen-top-header">
              <button className="back-btn" onClick={() => setCurrentScreen('home')}>
                <ArrowLeft size={18} />
              </button>
              <div className="subscreen-title">Requests & Quotations</div>
              <button
                onClick={() => openChatModal({ title: 'Support Desk', type: 'GENERAL' })}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#1864E8' }}
              >
                <MessageSquare size={18} />
              </button>
            </div>

            {/* 3-Section Switcher: [ Requests ] & [ Direct Bookings ] & [ Quotations ] */}
            <div style={{ padding: '8px 16px', background: '#fff', borderBottom: '1px solid #F1F5F9' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', background: '#F1F5F9', borderRadius: '12px', padding: '3px', gap: '2px' }}>
                <button
                  onClick={() => setRequestsTab('requests')}
                  style={{
                    background: requestsTab === 'requests' ? '#fff' : 'transparent',
                    color: requestsTab === 'requests' ? '#0B2545' : '#64748B',
                    border: 'none',
                    borderRadius: '10px',
                    padding: '8px 4px',
                    fontSize: '14.5px',
                    fontWeight: requestsTab === 'requests' ? '700' : '600',
                    cursor: 'pointer',
                    boxShadow: requestsTab === 'requests' ? '0 1px 4px rgba(0,0,0,0.06)' : 'none',
                    whiteSpace: 'nowrap'
                  }}
                >
                  📋 Requests ({allBackendRequests.length})
                </button>
                <button
                  onClick={() => setRequestsTab('direct_bookings')}
                  style={{
                    background: requestsTab === 'direct_bookings' ? '#fff' : 'transparent',
                    color: requestsTab === 'direct_bookings' ? '#0B2545' : '#64748B',
                    border: 'none',
                    borderRadius: '10px',
                    padding: '8px 4px',
                    fontSize: '14.5px',
                    fontWeight: requestsTab === 'direct_bookings' ? '700' : '600',
                    cursor: 'pointer',
                    boxShadow: requestsTab === 'direct_bookings' ? '0 1px 4px rgba(0,0,0,0.06)' : 'none',
                    whiteSpace: 'nowrap'
                  }}
                >
                  ⚡ Bookings ({customerBookings.length})
                </button>
                <button
                  onClick={() => setRequestsTab('quotations')}
                  style={{
                    background: requestsTab === 'quotations' ? '#fff' : 'transparent',
                    color: requestsTab === 'quotations' ? '#0B2545' : '#64748B',
                    border: 'none',
                    borderRadius: '10px',
                    padding: '8px 4px',
                    fontSize: '14.5px',
                    fontWeight: requestsTab === 'quotations' ? '700' : '600',
                    cursor: 'pointer',
                    boxShadow: requestsTab === 'quotations' ? '0 1px 4px rgba(0,0,0,0.06)' : 'none',
                    whiteSpace: 'nowrap'
                  }}
                >
                  🧾 Quotes ({liveQuotation ? 1 : 0})
                </button>
              </div>
            </div>

            <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {requestsTab === 'requests' && (
                // REQUESTS SECTION
                <>
                  {allBackendRequests.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '30px 16px', color: '#64748B' }}>
                      <p style={{ fontSize: '14.5px', fontWeight: '600' }}>No Inspection Requests Yet</p>
                      <p style={{ fontSize: '14.5px', marginTop: '4px' }}>Submit an inspection request from Home to book repairs.</p>
                    </div>
                  ) : (
                    allBackendRequests.map((reqItem) => {
                      const isCompleted = (reqItem.status || '').toUpperCase() === 'COMPLETED' || (reqItem.status || '').toUpperCase() === 'WORK_DONE';
                      const hasRated = reqItem.customerRating !== null && reqItem.customerRating !== undefined;
                      const currentRatingInput = ratingInputs[reqItem.id] || { rating: 5, review: '' };

                      return (
                        <div key={reqItem.id} style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: '16px', padding: '14px', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                            <div>
                              <div style={{ fontSize: '14.5px', fontWeight: '700', color: '#0B2545' }}>
                                {reqItem.subServiceCode || reqItem.servicecode || 'Inspection Request'}
                              </div>
                              <div style={{ fontSize: '14.5px', color: '#64748B' }}>
                                #{reqItem.requestNumber || reqItem.id?.slice(0, 8)} • {reqItem.preferredDate || 'Scheduled'} {reqItem.preferredTime ? `(${reqItem.preferredTime})` : ''}
                              </div>
                            </div>
                            <span style={{
                              fontSize: '13.5px',
                              fontWeight: '700',
                              background: isCompleted ? '#ECFDF5' : '#EFF6FF',
                              color: isCompleted ? '#047857' : '#1D4ED8',
                              padding: '3px 8px',
                              borderRadius: '6px',
                              border: isCompleted ? '1px solid #A7F3D0' : '1px solid #BFDBFE'
                            }}>
                              {reqItem.status}
                            </span>
                          </div>

                          {reqItem.addressline && (
                            <div style={{ fontSize: '14.5px', color: '#64748B', marginBottom: '6px' }}>
                              📍 {reqItem.addressline} {reqItem.location ? `• ${reqItem.location}` : ''}
                            </div>
                          )}

                          {reqItem.assignedVendorName && (
                            <div style={{ fontSize: '14.5px', color: '#0F172A', background: '#F8FAFC', padding: '6px 10px', borderRadius: '8px', marginBottom: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                              <span>👷 Contractor: <strong>{reqItem.assignedVendorName}</strong></span>
                              {isCompleted && <span style={{ fontSize: '13.5px', color: '#16A34A', fontWeight: '700' }}>✓ Handover Done</span>}
                            </div>
                          )}

                          {/* RATING SECTION WHEN SERVICE IS COMPLETED */}
                          {isCompleted && (
                            <div style={{ marginTop: '8px', padding: '12px', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '12px' }}>
                              {hasRated ? (
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                                    <span style={{ fontSize: '14.5px', fontWeight: '700', color: '#92400E' }}>Your Service Rating & Review</span>
                                    <span style={{ fontSize: '14.5px', fontWeight: '800', color: '#D97706' }}>
                                      {'★'.repeat(Math.round(reqItem.customerRating))}
                                      <span style={{ fontSize: '14.5px', marginLeft: '4px', color: '#78350F' }}>({reqItem.customerRating.toFixed(1)} / 5.0)</span>
                                    </span>
                                  </div>
                                  {reqItem.customerReview && (
                                    <div style={{ fontSize: '14.5px', color: '#78350F', fontStyle: 'italic', background: '#FEF3C7', padding: '6px 8px', borderRadius: '6px', marginTop: '4px' }}>
                                      "{reqItem.customerReview}"
                                    </div>
                                  )}
                                  <div style={{ fontSize: '13.5px', color: '#B45309', marginTop: '6px' }}>
                                    ✓ Rating stored in contractor profile
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  <div style={{ fontSize: '13.5px', fontWeight: '700', color: '#92400E', marginBottom: '4px' }}>
                                    ⭐ Service Completed! How was your experience?
                                  </div>
                                  <div style={{ fontSize: '14.5px', color: '#B45309', marginBottom: '8px' }}>
                                    Please rate {reqItem.assignedVendorName || 'the assigned contractor'} to complete your feedback:
                                  </div>

                                  {/* Star Selector */}
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '8px' }}>
                                    {[1, 2, 3, 4, 5].map((star) => (
                                      <button
                                        key={star}
                                        type="button"
                                        onClick={() => handleRatingStarClick(reqItem.id, star)}
                                        style={{
                                          background: 'transparent',
                                          border: 'none',
                                          cursor: 'pointer',
                                          fontSize: '22px',
                                          color: star <= (currentRatingInput.rating || 5) ? '#F59E0B' : '#D1D5DB',
                                          padding: '0 2px'
                                        }}
                                      >
                                        ★
                                      </button>
                                    ))}
                                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: '#92400E', marginLeft: '6px' }}>
                                      ({currentRatingInput.rating || 5} Stars)
                                    </span>
                                  </div>

                                  {/* Review Text */}
                                  <textarea
                                    rows={2}
                                    placeholder="Share your experience (e.g. Work quality, punctuality, professionalism)..."
                                    value={currentRatingInput.review || ''}
                                    onChange={(e) => handleRatingReviewChange(reqItem.id, e.target.value)}
                                    style={{
                                      width: '100%',
                                      boxSizing: 'border-box',
                                      borderRadius: '8px',
                                      border: '1px solid #FCD34D',
                                      padding: '8px',
                                      fontSize: '14.5px',
                                      outline: 'none',
                                      fontFamily: 'inherit',
                                      background: '#fff',
                                      resize: 'none'
                                    }}
                                  />

                                  <button
                                    type="button"
                                    disabled={currentRatingInput.isSubmitting}
                                    onClick={() => handleSubmitRequestRating(reqItem.id)}
                                    style={{
                                      marginTop: '8px',
                                      width: '100%',
                                      background: '#D97706',
                                      color: '#fff',
                                      border: 'none',
                                      borderRadius: '8px',
                                      padding: '8px',
                                      fontSize: '13.5px',
                                      fontWeight: '700',
                                      cursor: 'pointer'
                                    }}
                                  >
                                    {currentRatingInput.isSubmitting ? 'Submitting Rating...' : 'Submit Rating & Feedback'}
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                            <button
                              onClick={() => openChatModal({ title: 'Inspection Support', type: 'REQUEST', tag: reqItem.servicecode, requestId: reqItem.id })}
                              style={{ flex: 1, background: '#EFF6FF', color: '#1864E8', border: '1px solid #BFDBFE', padding: '8px', borderRadius: '10px', fontSize: '14.5px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                            >
                              💬 Chat with Engineer
                            </button>
                            {liveQuotation && (
                              <button
                                onClick={() => setCurrentScreen('estimation_review')}
                                style={{ flex: 1, background: '#10B981', color: '#fff', border: 'none', padding: '8px', borderRadius: '10px', fontSize: '14.5px', fontWeight: '700', cursor: 'pointer' }}
                              >
                                View Quotation
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </>
              )}

              {requestsTab === 'direct_bookings' && (
                // DIRECT BOOKINGS SECTION
                <>
                  {customerBookings.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '30px 16px', color: '#64748B' }}>
                      <p style={{ fontSize: '14.5px', fontWeight: '600' }}>No Direct Maintenance Bookings Yet</p>
                      <p style={{ fontSize: '14.5px', marginTop: '4px' }}>Book instant home repair or maintenance service anytime.</p>
                    </div>
                  ) : (
                    customerBookings.map((b) => {
                      const isCompleted = (b.status || '').toUpperCase() === 'COMPLETED';
                      const hasRated = b.customerRating !== null && b.customerRating !== undefined;
                      const currentRatingInput = ratingInputs[b.id] || { rating: 5, review: '' };

                      return (
                        <div key={b.id} style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: '16px', padding: '14px', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                            <div>
                              <div style={{ fontSize: '14.5px', fontWeight: '700', color: '#0B2545' }}>
                                {b.subServiceName || b.serviceName || 'Direct Service Booking'}
                              </div>
                              <div style={{ fontSize: '14.5px', color: '#64748B' }}>
                                #{b.bookingNumber} • {b.scheduledDate || 'Date TBD'} ({b.scheduledSlot || 'Slot TBD'})
                              </div>
                            </div>
                            <span style={{
                              fontSize: '13.5px',
                              fontWeight: '700',
                              background: isCompleted ? '#ECFDF5' : '#EFF6FF',
                              color: isCompleted ? '#047857' : '#1D4ED8',
                              padding: '3px 8px',
                              borderRadius: '6px',
                              border: isCompleted ? '1px solid #A7F3D0' : '1px solid #BFDBFE'
                            }}>
                              {b.status}
                            </span>
                          </div>

                          {b.technicianName && (
                            <div style={{ fontSize: '14.5px', color: '#0F172A', background: '#F8FAFC', padding: '6px 10px', borderRadius: '8px', marginBottom: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                              <span>👷 Assigned Specialist: <strong>{b.technicianName}</strong></span>
                              {b.technicianPhone && <span style={{ fontSize: '13.5px', color: '#64748B' }}>{b.technicianPhone}</span>}
                            </div>
                          )}

                          {/* RATING SECTION FOR DIRECT BOOKING WHEN COMPLETED */}
                          {isCompleted && (
                            <div style={{ marginTop: '8px', padding: '12px', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '12px' }}>
                              {hasRated ? (
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                                    <span style={{ fontSize: '14.5px', fontWeight: '700', color: '#92400E' }}>Your Service Rating & Review</span>
                                    <span style={{ fontSize: '14.5px', fontWeight: '800', color: '#D97706' }}>
                                      {'★'.repeat(Math.round(b.customerRating))}
                                      <span style={{ fontSize: '14.5px', marginLeft: '4px', color: '#78350F' }}>({b.customerRating.toFixed(1)} / 5.0)</span>
                                    </span>
                                  </div>
                                  {b.customerReview && (
                                    <div style={{ fontSize: '14.5px', color: '#78350F', fontStyle: 'italic', background: '#FEF3C7', padding: '6px 8px', borderRadius: '6px', marginTop: '4px' }}>
                                      "{b.customerReview}"
                                    </div>
                                  )}
                                  <div style={{ fontSize: '13.5px', color: '#B45309', marginTop: '6px' }}>
                                    ✓ Rating stored in contractor profile
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  <div style={{ fontSize: '13.5px', fontWeight: '700', color: '#92400E', marginBottom: '4px' }}>
                                    ⭐ Service Completed! How was your experience?
                                  </div>
                                  <div style={{ fontSize: '14.5px', color: '#B45309', marginBottom: '8px' }}>
                                    Please rate {b.technicianName || 'the assigned contractor'} for this maintenance service:
                                  </div>

                                  {/* Star Selector */}
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '8px' }}>
                                    {[1, 2, 3, 4, 5].map((star) => (
                                      <button
                                        key={star}
                                        type="button"
                                        onClick={() => handleRatingStarClick(b.id, star)}
                                        style={{
                                          background: 'transparent',
                                          border: 'none',
                                          cursor: 'pointer',
                                          fontSize: '22px',
                                          color: star <= (currentRatingInput.rating || 5) ? '#F59E0B' : '#D1D5DB',
                                          padding: '0 2px'
                                        }}
                                      >
                                        ★
                                      </button>
                                    ))}
                                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: '#92400E', marginLeft: '6px' }}>
                                      ({currentRatingInput.rating || 5} Stars)
                                    </span>
                                  </div>

                                  {/* Review Text */}
                                  <textarea
                                    rows={2}
                                    placeholder="Share your experience (e.g. Quick arrival, neat work, highly recommended)..."
                                    value={currentRatingInput.review || ''}
                                    onChange={(e) => handleRatingReviewChange(b.id, e.target.value)}
                                    style={{
                                      width: '100%',
                                      boxSizing: 'border-box',
                                      borderRadius: '8px',
                                      border: '1px solid #FCD34D',
                                      padding: '8px',
                                      fontSize: '14.5px',
                                      outline: 'none',
                                      fontFamily: 'inherit',
                                      background: '#fff',
                                      resize: 'none'
                                    }}
                                  />

                                  <button
                                    type="button"
                                    disabled={currentRatingInput.isSubmitting}
                                    onClick={() => handleSubmitBookingRating(b.id)}
                                    style={{
                                      marginTop: '8px',
                                      width: '100%',
                                      background: '#D97706',
                                      color: '#fff',
                                      border: 'none',
                                      borderRadius: '8px',
                                      padding: '8px',
                                      fontSize: '13.5px',
                                      fontWeight: '700',
                                      cursor: 'pointer'
                                    }}
                                  >
                                    {currentRatingInput.isSubmitting ? 'Submitting Rating...' : 'Submit Rating & Feedback'}
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                            <button
                              onClick={() => openChatModal({ title: 'Maintenance Support', type: 'GENERAL', tag: b.subServiceName })}
                              style={{ flex: 1, background: '#EFF6FF', color: '#1864E8', border: '1px solid #BFDBFE', padding: '8px', borderRadius: '10px', fontSize: '14.5px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                            >
                              💬 Support Chat
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </>
              )}

              {requestsTab === 'quotations' && (
                // QUOTATIONS SECTION
                <>
                  {liveQuotation ? (
                    <div style={{ background: '#fff', border: '1px solid #3B82F6', borderRadius: '16px', padding: '14px', boxShadow: '0 4px 14px rgba(59,130,246,0.1)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontSize: '13.5px', fontWeight: '800', color: '#1D4ED8', fontFamily: 'monospace' }}>
                          #{liveQuotation.quoteNumber}
                        </span>
                        <span style={{ fontSize: '13.5px', fontWeight: '700', background: '#FEF3C7', color: '#D97706', padding: '3px 8px', borderRadius: '6px' }}>
                          Pending Decision
                        </span>
                      </div>
                      <div style={{ fontSize: '14px', fontWeight: '700', color: '#0B2545', marginBottom: '4px' }}>
                        Inspection & Waterproofing Scope
                      </div>
                      <div style={{ fontSize: '18px', fontWeight: '800', color: '#1D4ED8', marginBottom: '12px' }}>
                        ₹{liveQuotation.grandtotal?.toLocaleString('en-IN') || liveQuotation.grandtotal}
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          onClick={() => setCurrentScreen('estimation_review')}
                          style={{ flex: 1, background: '#1864E8', color: '#fff', border: 'none', padding: '9px', borderRadius: '10px', fontSize: '13.5px', fontWeight: '700', cursor: 'pointer' }}
                        >
                          Review Scope →
                        </button>
                        <button
                          onClick={() => openChatModal({ title: 'Quotation Discussion', type: 'QUOTATION', quoteNumber: liveQuotation.quoteNumber, amount: liveQuotation.grandtotal })}
                          style={{ flex: 1, background: '#F8FAFC', color: '#1864E8', border: '1px solid #CBD5E1', padding: '9px', borderRadius: '10px', fontSize: '13.5px', fontWeight: '700', cursor: 'pointer' }}
                        >
                          💬 Discuss Quote
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', padding: '30px 16px', color: '#64748B' }}>
                      <p style={{ fontSize: '14.5px', fontWeight: '600' }}>No Quotations Issued Yet</p>
                      <p style={{ fontSize: '14.5px', marginTop: '4px' }}>Once admin inspects your site, quotations will be listed here.</p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* ================= 9. PROJECTS ================= */}
        {currentScreen === 'projects' && (
          <div className="app-screen">
            <div className="subscreen-top-header">
              <button className="back-btn" onClick={() => setCurrentScreen('home')}>
                <ArrowLeft size={18} />
              </button>
              <div className="subscreen-title">Our Projects</div>
              <div style={{ width: '24px' }} />
            </div>

            <div style={{ padding: '8px 16px 20px 16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: '16px', overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>
                <div style={{ height: '140px', width: '100%', position: 'relative' }}>
                  <img
                    src="/images/hero_villa.jpg"
                    alt="Modern Villa"
                    onError={(e) => { e.target.src = '/images/construction_site.svg'; }}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <span style={{ position: 'absolute', top: '10px', right: '10px', background: '#EFF6FF', color: '#1D4ED8', fontSize: '13.5px', fontWeight: '700', padding: '3px 8px', borderRadius: '6px' }}>
                    Residential
                  </span>
                </div>
                <div style={{ padding: '12px' }}>
                  <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#0B2545' }}>Modern Residential Villa</h3>
                  <p style={{ fontSize: '14.5px', color: '#64748B', marginTop: '2px' }}>Bhilwara • 2024</p>
                </div>
              </div>

              <div style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: '16px', overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>
                <div style={{ height: '140px', width: '100%', position: 'relative' }}>
                  <img
                    src="/images/warehouse.svg"
                    alt="Warehouse"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <span style={{ position: 'absolute', top: '10px', right: '10px', background: '#F0FDF4', color: '#15803D', fontSize: '13.5px', fontWeight: '700', padding: '3px 8px', borderRadius: '6px' }}>
                    Industrial
                  </span>
                </div>
                <div style={{ padding: '12px' }}>
                  <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#0B2545' }}>Industrial Warehouse</h3>
                  <p style={{ fontSize: '14.5px', color: '#64748B', marginTop: '2px' }}>Bhilwara • 2023</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= 10. PROFILE ================= */}
        {currentScreen === 'profile' && (
          <div className="app-screen">
            <div className="subscreen-top-header">
              <button className="back-btn" onClick={() => setCurrentScreen('home')}>
                <ArrowLeft size={18} />
              </button>
              <div className="subscreen-title">Profile</div>
              <div style={{ width: '24px' }} />
            </div>

            <div style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '14px', background: '#fff', borderBottom: '1px solid #E2E8F0' }}>
              <div style={{ width: '52px', height: '52px', borderRadius: '50%', background: '#0B2545', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', fontWeight: '800' }}>
                PK
              </div>
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#0B2545' }}>Piyush Kumar</h3>
                <div style={{ fontSize: '13.5px', color: '#64748B' }}>piyush@gmail.com</div>
              </div>
            </div>

            <div style={{ padding: '12px 16px 24px 16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {[
                { label: 'My Requests', icon: Calendar, action: () => setCurrentScreen('my_bookings') },
                { label: 'My Addresses', icon: MapPin },
                { label: 'Payment Methods', icon: CreditCard, action: () => setCurrentScreen('payment') },
                { label: 'Notifications', icon: Bell },
                { label: 'Help & Support', icon: PhoneCall },
                { label: 'About Us', icon: Info },
                { label: 'Log Out', icon: LogOut, color: '#EF4444' }
              ].map((item, idx) => (
                <div
                  key={idx}
                  onClick={item.action}
                  style={{
                    background: '#fff',
                    border: '1px solid #F1F5F9',
                    borderRadius: '12px',
                    padding: '12px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <item.icon size={16} color={item.color || '#0B2545'} />
                    <span style={{ fontSize: '14.5px', fontWeight: '600', color: item.color || '#0F172A' }}>
                      {item.label}
                    </span>
                  </div>
                  <ChevronRight size={14} color="#94A3B8" />
                </div>
              ))}
            </div>
          </div>
        )}

      </div>

      {/* 5-Tab Bottom Navigation Bar */}
      {showBottomNav && (
        <div className="app-bottom-nav">
          <button
            className={`nav-tab ${activeTab === 'home' ? 'active' : ''}`}
            onClick={() => navigateToTab('home')}
          >
            <Home size={19} className="nav-icon" />
            <span>Home</span>
          </button>

          <button
            className={`nav-tab ${activeTab === 'services' ? 'active' : ''}`}
            onClick={() => navigateToTab('services')}
          >
            <Grid size={19} className="nav-icon" />
            <span>Services</span>
          </button>

          <button
            className={`nav-tab ${activeTab === 'bookings' ? 'active' : ''}`}
            onClick={() => navigateToTab('bookings')}
          >
            <Calendar size={19} className="nav-icon" />
            <span>My Bookings</span>
          </button>

          <button
            className={`nav-tab ${activeTab === 'projects' ? 'active' : ''}`}
            onClick={() => navigateToTab('projects')}
          >
            <Briefcase size={19} className="nav-icon" />
            <span>Projects</span>
          </button>

          <button
            className={`nav-tab ${activeTab === 'profile' ? 'active' : ''}`}
            onClick={() => navigateToTab('profile')}
          >
            <User size={19} className="nav-icon" />
            <span>Profile</span>
          </button>
        </div>
      )}

      {/* ================= 💬 EXPERT CHAT BOTTOM SHEET / MODAL ================= */}
      {activeChat && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'rgba(7, 25, 48, 0.75)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
          <div style={{ background: '#fff', borderRadius: '24px 24px 0 0', maxWidth: '420px', width: '100%', height: '75vh', display: 'flex', flexDirection: 'column', boxShadow: '0 -10px 40px rgba(0,0,0,0.3)' }}>
            {/* Header */}
            <div style={{ padding: '14px 18px', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: '#1864E8', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', position: 'relative' }}>
                  VS
                  <span style={{ position: 'absolute', bottom: 0, right: 0, width: '10px', height: '10px', borderRadius: '50%', background: '#10B981', border: '2px solid #fff' }} />
                </div>
                <div>
                  <div style={{ fontSize: '14px', fontWeight: '800', color: '#0B2545', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    Er. Vikram Sharma <span style={{ color: '#1864E8', fontSize: '14.5px' }}>✓</span>
                  </div>
                  <div style={{ fontSize: '14.5px', color: '#64748B' }}>Senior Technical Lead • Online</div>
                </div>
              </div>
              <button
                onClick={() => setActiveChat(null)}
                style={{ width: '30px', height: '30px', borderRadius: '50%', background: '#F1F5F9', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', color: '#64748B' }}
              >
                ✕
              </button>
            </div>

            {/* Context bar */}
            {activeChat.tag || activeChat.quoteNumber ? (
              <div style={{ background: '#F8FAFC', padding: '6px 18px', fontSize: '14.5px', color: '#1864E8', fontWeight: '600', borderBottom: '1px solid #F1F5F9' }}>
                📌 Regarding: {activeChat.quoteNumber ? `Quotation #${activeChat.quoteNumber}` : activeChat.tag}
              </div>
            ) : null}

            {/* Messages Scroll Area */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {chatMessages.map((msg, i) => (
                <div key={i} style={{ alignSelf: msg.isUser ? 'flex-end' : 'flex-start', maxWidth: '80%' }}>
                  <div style={{
                    background: msg.isUser ? '#1864E8' : '#F1F5F9',
                    color: msg.isUser ? '#fff' : '#0F172A',
                    padding: '10px 14px',
                    borderRadius: msg.isUser ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                    fontSize: '14.5px',
                    lineHeight: '1.4'
                  }}>
                    {msg.text}
                  </div>
                  <div style={{ fontSize: '14.5px', color: '#94A3B8', marginTop: '3px', textAlign: msg.isUser ? 'right' : 'left' }}>
                    {msg.time}
                  </div>
                </div>
              ))}
            </div>

            {/* Quick chips */}
            <div style={{ padding: '0 12px 8px 12px', display: 'flex', gap: '6px', overflowX: 'auto' }}>
              {['Can I get a discount?', 'When will engineer visit?', 'Work execution details'].map((c, i) => (
                <button
                  key={i}
                  onClick={() => sendChatMessage(c)}
                  style={{ whiteSpace: 'nowrap', background: '#EFF6FF', border: '1px solid #BFDBFE', color: '#1864E8', borderRadius: '12px', padding: '4px 10px', fontSize: '14.5px', fontWeight: '600', cursor: 'pointer' }}
                >
                  {c}
                </button>
              ))}
            </div>

            {/* Input area */}
            <div style={{ padding: '10px 14px 16px 14px', borderTop: '1px solid #F1F5F9', display: 'flex', gap: '8px' }}>
              <input
                type="text"
                placeholder="Type your question..."
                value={chatInputText}
                onChange={(e) => setChatInputText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') sendChatMessage(); }}
                style={{ flex: 1, padding: '10px 14px', borderRadius: '20px', border: '1px solid #CBD5E1', fontSize: '14.5px', outline: 'none' }}
              />
              <button
                onClick={() => sendChatMessage()}
                style={{ background: '#1864E8', color: '#fff', border: 'none', borderRadius: '20px', padding: '0 16px', fontWeight: '700', fontSize: '13.5px', cursor: 'pointer' }}
              >
                Send
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= 👨‍💼 ADMIN / ESTIMATOR DESK MODAL ================= */}
      {showAdminDesk && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(7, 25, 48, 0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: '#fff', borderRadius: '24px', maxWidth: '520px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '22px', boxShadow: '0 25px 60px rgba(0,0,0,0.5)', border: '1px solid #E2E8F0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '12px', marginBottom: '16px' }}>
              <div>
                <span style={{ fontSize: '13.5px', fontWeight: '800', background: '#FEF3C7', color: '#D97706', padding: '3px 8px', borderRadius: '6px' }}>
                  ADMIN PORTAL
                </span>
                <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#0B2545', marginTop: '4px' }}>
                  Technical Estimator Desk
                </h3>
              </div>
              <button
                onClick={() => setShowAdminDesk(false)}
                style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#F1F5F9', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', color: '#64748B' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAdminSendQuotation} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Select Customer Request */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ fontSize: '13.5px', fontWeight: '700', color: '#0B2545' }}>
                    Select Customer Request to Quote:
                  </label>
                  <button
                    type="button"
                    onClick={loadAdminRequests}
                    style={{ fontSize: '13.5px', color: '#1D4ED8', background: 'none', border: 'none', cursor: 'pointer', fontWeight: '600' }}
                  >
                    🔄 Refresh
                  </button>
                </div>

                {allBackendRequests.length === 0 ? (
                  <div style={{ background: '#FFFBEB', border: '1px dashed #F59E0B', borderRadius: '10px', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <span style={{ fontSize: '14.5px', color: '#B45309' }}>
                      No active requests found in database. Submit one from the app or generate a sample request:
                    </span>
                    <button
                      type="button"
                      onClick={handleCreateDemoRequest}
                      style={{ background: '#F59E0B', color: '#071930', border: 'none', padding: '6px 12px', borderRadius: '6px', fontSize: '14.5px', fontWeight: '700', cursor: 'pointer', width: 'fit-content' }}
                    >
                      + Create Sample Customer Request
                    </button>
                  </div>
                ) : (
                  <>
                    <select
                      value={adminQuoteForm.requestId}
                      onChange={(e) => setAdminQuoteForm(prev => ({ ...prev, requestId: e.target.value }))}
                      style={{ width: '100%', borderRadius: '10px', border: '1.5px solid #CBD5E1', padding: '9px 12px', fontSize: '13.5px', color: '#0F172A', outline: 'none', fontWeight: '600' }}
                    >
                      {allBackendRequests.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.requestNumber} — {r.subServiceCode || r.servicecode} [{r.status}]
                        </option>
                      ))}
                    </select>

                    {/* Selected Request Detail Badge */}
                    {(() => {
                      const sel = allBackendRequests.find(r => r.id === adminQuoteForm.requestId);
                      if (!sel) return null;
                      return (
                        <div style={{ marginTop: '8px', background: '#F1F5F9', borderRadius: '8px', padding: '8px 10px', fontSize: '14.5px', color: '#334155', display: 'flex', flexDirection: 'column', gap: '3px', borderLeft: '3px solid #1D4ED8' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ fontWeight: '700', color: '#0F172A' }}>Service: {sel.subServiceCode || sel.servicecode}</span>
                            <span style={{ fontSize: '13.5px', background: '#E2E8F0', padding: '1px 6px', borderRadius: '4px', fontWeight: '700' }}>{sel.status}</span>
                          </div>
                          <div><strong>Location & Slot:</strong> {sel.location} • {sel.preferredDate} ({sel.preferredTime})</div>
                          <div><strong>Issue Notes:</strong> {sel.issueDescription}</div>
                        </div>
                      );
                    })()}
                  </>
                )}
              </div>

              {/* Itemized Materials & Labor Line Items */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <label style={{ fontSize: '13.5px', fontWeight: '700', color: '#0B2545' }}>
                    Itemized Cost Breakdown (Line Items):
                  </label>
                  <button
                    type="button"
                    onClick={() => setAdminQuoteForm(prev => ({
                      ...prev,
                      items: [...prev.items, { item: 'New Material / Labor Scope', qty: 1, unit: 'Unit', rate: 1000, amount: 1000 }]
                    }))}
                    style={{ fontSize: '14.5px', fontWeight: '700', color: '#1D4ED8', background: '#EFF6FF', border: 'none', padding: '4px 8px', borderRadius: '6px', cursor: 'pointer' }}
                  >
                    + Add Item
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '180px', overflowY: 'auto' }}>
                  {adminQuoteForm.items.map((item, idx) => (
                    <div key={idx} style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <input
                          type="text"
                          value={item.item}
                          onChange={(e) => {
                            const newItems = [...adminQuoteForm.items];
                            newItems[idx].item = e.target.value;
                            setAdminQuoteForm(prev => ({ ...prev, items: newItems }));
                          }}
                          placeholder="Item Description"
                          style={{ flex: 1, border: '1px solid #CBD5E1', borderRadius: '6px', padding: '4px 8px', fontSize: '14.5px' }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const newItems = adminQuoteForm.items.filter((_, i) => i !== idx);
                            setAdminQuoteForm(prev => ({ ...prev, items: newItems }));
                          }}
                          style={{ color: '#EF4444', background: 'none', border: 'none', cursor: 'pointer', fontSize: '13.5px', fontWeight: 'bold' }}
                        >
                          ✕
                        </button>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '6px' }}>
                        <input
                          type="number"
                          value={item.qty}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            const newItems = [...adminQuoteForm.items];
                            newItems[idx].qty = val;
                            newItems[idx].amount = val * newItems[idx].rate;
                            const sub = newItems.reduce((acc, cur) => acc + cur.amount, 0);
                            const gst = Math.round(sub * 0.18);
                            setAdminQuoteForm(prev => ({ ...prev, items: newItems, subtotal: sub, taxGST: gst, grandtotal: sub + gst }));
                          }}
                          placeholder="Qty"
                          style={{ border: '1px solid #CBD5E1', borderRadius: '6px', padding: '4px 6px', fontSize: '14.5px' }}
                        />
                        <input
                          type="text"
                          value={item.unit}
                          onChange={(e) => {
                            const newItems = [...adminQuoteForm.items];
                            newItems[idx].unit = e.target.value;
                            setAdminQuoteForm(prev => ({ ...prev, items: newItems }));
                          }}
                          placeholder="Unit"
                          style={{ border: '1px solid #CBD5E1', borderRadius: '6px', padding: '4px 6px', fontSize: '14.5px' }}
                        />
                        <input
                          type="number"
                          value={item.rate}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            const newItems = [...adminQuoteForm.items];
                            newItems[idx].rate = val;
                            newItems[idx].amount = newItems[idx].qty * val;
                            const sub = newItems.reduce((acc, cur) => acc + cur.amount, 0);
                            const gst = Math.round(sub * 0.18);
                            setAdminQuoteForm(prev => ({ ...prev, items: newItems, subtotal: sub, taxGST: gst, grandtotal: sub + gst }));
                          }}
                          placeholder="Rate"
                          style={{ border: '1px solid #CBD5E1', borderRadius: '6px', padding: '4px 6px', fontSize: '14.5px' }}
                        />
                        <div style={{ fontSize: '14.5px', fontWeight: '800', color: '#1D4ED8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          ₹{item.amount}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Total Calculation Card */}
              <div style={{ background: '#0B2545', color: '#fff', borderRadius: '12px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '14.5px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', opacity: 0.8 }}>
                  <span>Subtotal Cost:</span>
                  <span>₹{adminQuoteForm.subtotal}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', opacity: 0.8 }}>
                  <span>GST (18%):</span>
                  <span>₹{adminQuoteForm.taxGST}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.2)', paddingTop: '6px', fontSize: '14px', fontWeight: '800', color: '#F59E0B' }}>
                  <span>Final Quotation to User:</span>
                  <span>₹{adminQuoteForm.grandtotal}</span>
                </div>
              </div>

              {/* Submit Quote Button */}
              <button
                type="submit"
                className="btn-hp-primary"
                style={{ background: '#10B981', boxShadow: '0 4px 14px rgba(16,185,129,0.4)' }}
              >
                🚀 Send Quotation to Customer (POST /api/v1/quotations)
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
