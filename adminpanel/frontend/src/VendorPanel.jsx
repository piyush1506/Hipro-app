import { workQuantity } from './workQuantity';
import { useVendorMobile, LoadingRows, PushSwitch } from './VendorMobile';
import { ChevronLeft } from 'lucide-react';
import { boqText } from './boqText';
import { canAccessVendorWork, verificationCode } from './vendorVerification';
import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import {
  LayoutDashboard, ClipboardList, Receipt, Calculator,
  Wrench, Users, Activity, ShieldCheck, Plus, RefreshCw,
  PlusCircle, Search, Menu, X, Camera, Video, Printer, Trash2,
  Check, PhoneCall, Sparkles, Inbox, Clock, FileCheck2,
  CheckCircle2, GitPullRequest, Zap, ArrowRight, ArrowLeft, MapPin,
  Calendar, Home, User, Phone, Info, Send, RotateCcw,
  Server, Database, AlertCircle, Droplets, Image, Layers, Maximize,
  ExternalLink, Link2, Eye, EyeOff, Upload, Tag, Percent, Ticket,
  MessageCircle, CheckCheck, TrendingUp, HardHat, CheckCircle, ChevronDown,
  Filter, UserCheck, AlertTriangle, ArrowUpRight, Award, Shield, UserPlus, ShoppingCart, Compass,
  Edit, Edit2, Edit3, LogOut, CreditCard, Banknote, Briefcase, Package,
  FolderOpen, Building2, Languages, Lock, Bell, BellRing
} from 'lucide-react';
import {
  HiproSmartCardModal,
  HiproVendorDashboardOverview,
  AdminQuotationDispatchesBlock,
  HiproDocumentVaultTab,
  HiproCompanyProfileTab,
  HiproActivityTimelineTab,
  ProfileVerificationCard,
} from './components/sections/HiproVendorPortalSections.jsx';
import {
  AdventureVendorDashboardOverview,
  AdventureExperiencesCatalogTab,
  AdventureOperatorProfileExtras,
} from './components/sections/AdventureVendorSections.jsx';
import { usePanelPwa } from './utils/panelPwa.js';
import { PwaInstallButton, PwaOfflineBanner } from './components/ui/PwaControls.jsx';
import { API_BASE, getSocketUrl } from './utils/apiConfig.js';
import VendorPaymentsSection from './components/sections/VendorPaymentsSection.jsx';

export default function VendorPanel({ onSwitchToSuperAdmin, onLogout }) {
  const [activeTab, changeTab] = useState('dashboard');
  const [profileSection, setProfileSection] = useState('details');
  const setActiveTab = (tab) => {
    if (tab === 'documents' || tab === 'profile') {
      setProfileSection(tab === 'documents' ? 'documents' : 'details');
      changeTab('profile');
    } else changeTab(tab);
  };
  const [stats, setStats] = useState(null);
  const [vendorRequests, setVendorRequests] = useState([]);
  const [vendorQuotes, setVendorQuotes] = useState([]);
  const [assignedJobs, setAssignedJobs] = useState([]);
  const [jobsError, setJobsError] = useState(false);
  const [jobsLoading, setJobsLoading] = useState(true);
  const jobsSequence = useRef(0);
  const [liveVendorProfile, setLiveVendorProfile] = useState(null);
  const [vendorsLoading, setVendorsLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [lang, setLangState] = useState(() => {
    try {
      return localStorage.getItem('hipro_vendor_lang') === 'hi' ? 'hi' : 'en';
    } catch (_) {
      return 'en';
    }
  });
  const setLang = (next) => {
    setLangState(next);
    try {
      localStorage.setItem('hipro_vendor_lang', next);
    } catch (_) {}
  };
  const t = (en, hi) => (lang === 'hi' ? hi : en);
  const [empanelmentDispatches, setEmpanelmentDispatches] = useState([]);
  const [smartCardOpen, setSmartCardOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [seenNotifIds, setSeenNotifIds] = useState(() => {
    try {
      const raw = localStorage.getItem('hipro_vendor_notif_seen');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  });
  const [notifPerm, setNotifPerm] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const notifSeededRef = useRef(false);
  const seenNotifRef = useRef(new Set());
  const [dispatchQuoteTarget, setDispatchQuoteTarget] = useState(null);
  const [dispatchQuoteAmount, setDispatchQuoteAmount] = useState('');
  const [dispatchQuoteNotes, setDispatchQuoteNotes] = useState('');
  const [submittingDispatchQuote, setSubmittingDispatchQuote] = useState(false);
  const [activePhotoModal, setActivePhotoModal] = useState(null);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [quotingRequestId, setQuotingRequestId] = useState(null);
  const [quotePrice, setQuotePrice] = useState('');
  const [requestsViewFilter, setRequestsViewFilter] = useState('ALL');
  const [jobActionBusyId, setJobActionBusyId] = useState(null);
  const [otpJobId, setOtpJobId] = useState(null);
  const [completionOtpInput, setCompletionOtpInput] = useState('');
  const [quoteNotes, setQuoteNotes] = useState('');
  const [quoteTimeline, setQuoteTimeline] = useState('1-2 Working Days');

  // ==================== PROCUREMENT RFQ STATE ====================
  const [vendorRFQs, setVendorRFQs] = useState([]);
  const [rfqModalOpen, setRfqModalOpen] = useState(false);
  const [respondingRFQ, setRespondingRFQ] = useState(null);
  const [rfqQuotedPrice, setRfqQuotedPrice] = useState('');
  const [rfqQuotedTimeline, setRfqQuotedTimeline] = useState('2-3 Working Days');
  const [rfqQualityDetails, setRfqQualityDetails] = useState('');
  const [rfqQuotedNotes, setRfqQuotedNotes] = useState('');
  const [submittingRFQQuote, setSubmittingRFQQuote] = useState(false);

  // ==================== QUOTATION & BOQ BUILDER STATE ====================
  const [builderRequestId, setBuilderRequestId] = useState('');
  const [builderMode, setBuilderMode] = useState('boq'); // 'boq' | 'lumpsum'
  const [builderLineItems, setBuilderLineItems] = useState([
    { item: 'Surface Inspection, Deep Cleaning & Primer Base', qty: 120, unit: 'Sq Ft', rate: 25 },
    { item: 'High-Performance Waterproof Chemical Coating (2 Coats)', qty: 120, unit: 'Sq Ft', rate: 65 },
    { item: 'Skilled Labour, Scaffolding & Site Clean-Up', qty: 1, unit: 'Lump Sum', rate: 2500 }
  ]);
  const [builderGstRate, setBuilderGstRate] = useState(18);
  const [builderWarranty, setBuilderWarranty] = useState('');
  const [builderTimeline, setBuilderTimeline] = useState('3-5 Working Days');
  const [builderNotes, setBuilderNotes] = useState('');
  const [builderCustomPrice, setBuilderCustomPrice] = useState('');
  const [isSubmittingBuilderQuote, setIsSubmittingBuilderQuote] = useState(false);

  const builderLineItemsTotal = builderLineItems.reduce((acc, li) => {
    return acc + ((parseFloat(li.qty) || 0) * (parseFloat(li.rate) || 0));
  }, 0);

  const effectiveBuilderSubtotal = builderMode === 'boq'
    ? builderLineItemsTotal
    : (parseFloat(builderCustomPrice) || 0);

  const builderTaxAmount = builderGstRate > 0
    ? Math.round(effectiveBuilderSubtotal * (builderGstRate / 100))
    : 0;

  const b = value => boqText(value, lang);
  const itemLabel = li => lang === 'hi' ? li.hindi ?? b(li.item) : li.item || li.hindi || '';
  const builderGrandTotal = effectiveBuilderSubtotal + builderTaxAmount;

  const selectedBuilderRequest = vendorRequests.find(r => r.id === builderRequestId) || null;

  // Read authenticated partner profile from localStorage
  const registeredVendor = (() => {
    try {
      const saved = localStorage.getItem('hipro_vendor');
      if (saved) {
        const v = JSON.parse(saved);
        if (v && (v.name || v.businessName)) {
          return {
            id: v.id || null,
            name: v.name || null,
            businessName: v.businessName || v.name || null,
            phone: v.phone || null,
            email: v.email || null,
            city: v.city || null,
            category: (v.category && v.category.toLowerCase().includes('adventure')) ? 'Adventure' : 'Services',
            specialization: v.specialization || null,
            experience: v.experience || null,
            status: v.status || null,
            rating: v.rating || null,
            minCharge: v.minCharge || null,
            imageUrl: v.imageUrl || null,
            empanelmentTrackingId: v.empanelmentTrackingId || null,
            empanelmentStatus: v.empanelmentStatus || null,
            empanelmentTier: v.empanelmentTier || null,
            eligibilityScore: v.eligibilityScore || null,
            empanelmentSource: v.empanelmentSource || null,
            gstinNumber: v.gstinNumber || null,
            isGstVerified: Boolean(v.isGstVerified),
            aadhaarNumber: v.aadhaarNumber || null,
            aadhaarUrl: v.aadhaarUrl || null,
            panNumber: v.panNumber || null,
            panUrl: v.panUrl || null,
            bankPassbookUrl: v.bankPassbookUrl || null,
            gstCertificateUrl: v.gstCertificateUrl || null,
            documentsVerified: Boolean(v.documentsVerified),
            state: v.state || null,
            district: v.district || null,
            address: v.address || null,
            pincode: v.pincode || null,
            teamSize: v.teamSize || null,
            msmeUdyamNo: v.msmeUdyamNo || null,
            bankName: v.bankName || null,
            accountNumber: v.accountNumber || null,
            ifscCode: v.ifscCode || null,
            syncedAt: v.syncedAt || null,
            created_at: v.created_at || null
          };
        }
      }
    } catch (e) {}
    try {
      const token = localStorage.getItem('hipro_auth_token') || localStorage.getItem('vendor_token');
      if (token && token.split('.').length === 3) {
        const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        const vid = payload?.vendorId || (String(payload?.role || '').toUpperCase() === 'VENDOR' ? payload?.id : null);
        if (vid) return { id: vid };
      }
    } catch (_) {}
    return null;
  })();

  // Merge live DB vendor fields into the authenticated vendor profile
  const vendorProfile = React.useMemo(() => {
    if (!registeredVendor && !liveVendorProfile) return null;
    const profile = liveVendorProfile && registeredVendor?.id !== liveVendorProfile.id
      ? liveVendorProfile : { ...registeredVendor, ...liveVendorProfile };
    return { ...profile, documentsVerified: verificationCode(profile) === 'APPROVED' };
  }, [registeredVendor, liveVendorProfile]);

  const isVendorApproved = canAccessVendorWork(vendorProfile);
  const profileRequest = useRef(0);
  const isAdventure = !!vendorProfile && (vendorProfile.category || '').toLowerCase().includes('adventure');

  // ==================== REAL-TIME VENDOR NOTIFICATIONS ====================
  const vendorNotifications = React.useMemo(() => {
    const items = [];
    for (const job of assignedJobs || []) {
      const key = `job_${job.id || job.requestNumber}`;
      items.push({
        id: key,
        tab: 'assigned',
        title: job.type === 'DIRECT_BOOKING'
          ? t('New Direct Job Assigned', 'नया सीधा कार्य सौंपा गया')
          : t('New Job Assigned', 'नया कार्य सौंपा गया'),
        body: `${job.requestNumber || ''} • ${b(job.serviceName) || b('Assigned Work')}${workQuantity(job, b) ? ' • ' + workQuantity(job, b) : ''}${job.customerName ? ` (${job.customerName})` : ''}`.trim(),
        time: job.updatedAt || job.createdAt || null,
        badge: job.status || 'ASSIGNED',
      });
    }
    for (const disp of empanelmentDispatches || []) {
      items.push({
        id: `disp_${disp.id}`,
        tab: 'requests',
        title: t('Direct Quotation Request', 'सीधा कोटेशन अनुरोध'),
        body: `${disp.dispatchNumber || ''} • ${disp.title || 'Work scope shared'}`.trim(),
        time: disp.createdAt || null,
        badge: disp.priority === 'URGENT' ? 'URGENT' : (disp.status || 'NEW'),
      });
    }
    for (const rfq of vendorRFQs || []) {
      items.push({
        id: `rfq_${rfq.id}${rfq.resendCount ? "_"+rfq.resendCount : ""}`,
        tab: 'rfqs',
        title: t('New RFQ Received', 'नया RFQ प्राप्त हुआ'),
        body: `${rfq.rfqNumber || ''} • ${b(rfq.title || rfq.materialRequirement?.materialName || rfq.laborRequirement?.laborType || 'Procurement RFQ')}${workQuantity(rfq, b) ? ' • ' + workQuantity(rfq, b) : ''}`.trim(),
        time: rfq.lastResentAt || rfq.sentAt || rfq.createdAt || null,
        badge: rfq.status || 'OPEN',
      });
    }
    for (const req of (vendorRequests || []).slice(0, 10)) {
      items.push({
        id: `req_${req.id}`,
        tab: 'requests',
        title: t('Customer Request Available', 'नया ग्राहक अनुरोध उपलब्ध'),
        body: `${req.requestNumber || ''} • ${req.subService?.titleEn || req.service?.name || req.servicecode || 'Inspection Request'}`.trim(),
        time: req.created_at || req.createdAt || null,
        badge: req.status || 'OPEN',
      });
    }
    if (vendorProfile?.id) {
      const empSt = String(vendorProfile.empanelmentStatus || (isVendorApproved ? 'APPROVED' : 'PENDING_VERIFICATION')).toUpperCase();
      items.push({
        id: `status_${vendorProfile.id}_${empSt}`,
        tab: 'profile',
        title: isVendorApproved
          ? t('Profile Approved & Active', 'प्रोफ़ाइल सत्यापित और सक्रिय है')
          : t('Verification Status Update', 'सत्यापन स्थिति अपडेट'),
        body: isVendorApproved
          ? t('Your account is verified. You can view jobs and submit quotations.', 'आपका अकाउंट सत्यापित है। अब आप कार्य और कोटेशन देख सकते हैं।')
          : `${empSt.replace(/_/g, ' ')} — ${t('Tap to check your profile & KYC documents.', 'अपनी प्रोफ़ाइल और KYC दस्तावेज़ जांचें।')}`,
        time: vendorProfile.updatedAt || vendorProfile.created_at || null,
        badge: isVendorApproved ? 'VERIFIED' : empSt.replace(/_/g, ' '),
      });
    }
    return items.sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0)).slice(0, 30);
  }, [assignedJobs, empanelmentDispatches, vendorRFQs, vendorRequests, vendorProfile, isVendorApproved, lang]);

  const unreadNotifCount = React.useMemo(
    () => vendorNotifications.filter((n) => !seenNotifIds.includes(n.id)).length,
    [vendorNotifications, seenNotifIds]
  );

  const markNotifRead = (id) => {
    setSeenNotifIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id].slice(-200);
      try { localStorage.setItem('hipro_vendor_notif_seen', JSON.stringify(next)); } catch (_) {}
      return next;
    });
  };

  const markAllNotifsRead = () => {
    const next = Array.from(new Set([...seenNotifIds, ...vendorNotifications.map((n) => n.id)])).slice(-200);
    setSeenNotifIds(next);
    try { localStorage.setItem('hipro_vendor_notif_seen', JSON.stringify(next)); } catch (_) {}
  };

  const urlBase64ToUint8Array = (base64String) => {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; i += 1) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  };

  const handleStartDirectBookingWork = async (bookingId) => {
    const token = localStorage.getItem('hipro_auth_token') || localStorage.getItem('vendor_token');
    if (!token || !bookingId) return;
    setJobActionBusyId(bookingId);
    try {
      const res = await fetch(`${API_BASE}/api/v1/direct-bookings/${bookingId}/start-work`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        showToastMsg(data?.message || t('Could not start work', 'काम शुरू नहीं हो सका'), 'error');
        return;
      }
      setAssignedJobs(prev => prev.map(j => j.bookingId === bookingId ? { ...j, status: 'IN_PROGRESS' } : j));
      showToastMsg(t('Work started! Completion OTP sent to customer.', 'काम शुरू हो गया! कंप्लीशन OTP ग्राहक को भेज दिया गया है।'));
    } catch {
      showToastMsg(t('Network error while starting work', 'नेटवर्क समस्या, कृपया दोबारा प्रयास करें'), 'error');
    } finally {
      setJobActionBusyId(null);
    }
  };

  const handleVerifyCompletionOtp = async (bookingId) => {
    const token = localStorage.getItem('hipro_auth_token') || localStorage.getItem('vendor_token');
    const cleanOtp = String(completionOtpInput || '').trim();
    if (!token || !bookingId) return;
    if (cleanOtp.length < 4) {
      showToastMsg(t('Enter the 4-digit OTP from customer', 'ग्राहक से मिला 4 अंकों का OTP दर्ज करें'), 'error');
      return;
    }
    setJobActionBusyId(bookingId);
    try {
      const res = await fetch(`${API_BASE}/api/v1/direct-bookings/${bookingId}/verify-completion-otp`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ otp: cleanOtp }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        showToastMsg(data?.message || t('Invalid Completion OTP', 'गलत OTP'), 'error');
        return;
      }
      setAssignedJobs(prev => prev.map(j => j.bookingId === bookingId ? { ...j, status: 'COMPLETED' } : j));
      setOtpJobId(null);
      setCompletionOtpInput('');
      showToastMsg(t('OTP verified! Job marked Completed.', 'OTP सत्यापित! काम पूरा हो गया।'));
    } catch {
      showToastMsg(t('Network error while verifying OTP', 'नेटवर्क समस्या, कृपया दोबारा प्रयास करें'), 'error');
    } finally {
      setJobActionBusyId(null);
    }
  };

  const openJobPin = async job => {
    try {
      const token = localStorage.getItem('hipro_auth_token') || localStorage.getItem('vendor_token');
      const response = await fetch(API_BASE + '/api/v1/vendors/my-jobs/' + encodeURIComponent(job.id) + '/pin', {
        headers: token ? {Authorization:'Bearer ' + token} : {}, cache:'no-store'
      });
      if (!response.ok) throw new Error();
      const {pin} = await response.json();
      if (!Number.isFinite(pin?.lat) || !Number.isFinite(pin?.lng)) throw new Error();
      window.location.assign('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(pin.lat + ',' + pin.lng));
    } catch {
      showToastMsg(t('GPS pin unavailable. Refreshing jobs.', 'जीपीएस पिन उपलब्ध नहीं है।'), 'error');
      fetchAssignedJobs();
    }
  };

  // Register native FCM push token when running inside the Capacitor Android APK
  useEffect(() => {
    const push = typeof window !== 'undefined' ? window.Capacitor?.Plugins?.PushNotifications : null;
    const token = typeof window !== 'undefined' ? (localStorage.getItem('hipro_auth_token') || localStorage.getItem('vendor_token')) : null;
    if (!push || !token || !vendorProfile?.id) return;
    let regSub = null;
    let recvSub = null;
    let actionSub = null;
    let errSub = null;
    let active = true;
    (async () => {
      try {
        let perm = await push.checkPermissions();
        if (perm?.receive !== 'granted') {
          perm = await push.requestPermissions();
        }
        if (perm?.receive !== 'granted' || !active) return;
        regSub = await push.addListener('registration', async (fcm) => {
          if (!fcm?.value) return;
          try {
            await fetch(`${API_BASE}/api/v1/notifications/fcm-token`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({ token: fcm.value, platform: 'android' }),
            });
          } catch (e) {
            console.warn('Vendor FCM token sync failed:', e?.message);
          }
        });
        recvSub = await push.addListener('pushNotificationReceived', (notif) => {
          if (notif?.title || notif?.body) {
            showToastMsg(`${notif.title ? notif.title + ': ' : ''}${notif.body || ''}`);
          }
        });
        actionSub = await push.addListener('pushNotificationActionPerformed', (action) => {
          const data = action?.notification?.data || {};
          const type = String(data.type || '').trim().toUpperCase();
          if (type === 'BOOKING' || data.bookingNumber) {
            setActiveTab('assigned');
            fetchAssignedJobs();
          } else if (type === 'QUOTATION' || data.quoteNumber) {
            setActiveTab('quotes');
          } else if (type === 'RFQ' || type === 'DISPATCH') {
            setActiveTab('rfqs');
          } else if (type === 'CHAT' || (data.threadId && !data.referenceId)) {
            setActiveTab('support');
          } else {
            setActiveTab('requests');
          }
        });
        errSub = await push.addListener('registrationError', (err) => {
          console.warn('Vendor FCM registration error:', err);
        });
        await push.register();
      } catch (e) {
        console.warn('Vendor native FCM init skipped:', e?.message);
      }
    })();
    return () => {
      active = false;
      regSub?.remove?.();
      recvSub?.remove?.();
      actionSub?.remove?.();
      errSub?.remove?.();
    };
  }, [vendorProfile?.id]);

  const subscribeBackgroundWebPush = async () => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      return false;
    }
    const token = localStorage.getItem('hipro_auth_token') || localStorage.getItem('vendor_token');
    if (!token) return false;
    try {
      const keyRes = await fetch(`${API_BASE}/api/v1/vendors/push`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!keyRes.ok) return false;
      const keyData = await keyRes.json().catch(() => ({}));
      if (!keyData?.publicKey) return false;

      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
        });
      }
      const saveRes = await fetch(`${API_BASE}/api/v1/vendors/push`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(sub.toJSON()),
      });
      return saveRes.ok;
    } catch (err) {
      console.warn('Web push subscription warning:', err?.message || err);
      return false;
    }
  };

  const requestNotifPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToastMsg(t('Device notifications are not supported on this browser.', 'इस ब्राउज़र में नोटिफिकेशन समर्थित नहीं हैं।'), 'info');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifPerm(perm);
      if (perm === 'granted') {
        const bgOk = await subscribeBackgroundWebPush();
        showToastMsg(
          bgOk
            ? t('Background push alerts enabled! You will get alerts even when app is closed.', 'बैकग्राउंड अलर्ट चालू हो गए! ऐप बंद होने पर भी नोटिफिकेशन आएगा।')
            : t('In-app alerts enabled! Background push awaits server VAPID keys.', 'अलर्ट चालू हो गए! बैकग्राउंड पुश के लिए सर्वर VAPID कुंजी सेट करें।'),
          'success'
        );
      } else {
        showToastMsg(t('Notification permission denied.', 'नोटिफिकेशन की अनुमति नहीं मिली।'), 'error');
      }
    } catch (_) {}
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted' && vendorProfile?.id) {
      void subscribeBackgroundWebPush();
    }
  }, [vendorProfile?.id]);

  useEffect(() => {
    if (!vendorNotifications.length) return;
    if (!notifSeededRef.current) {
      vendorNotifications.forEach((n) => seenNotifRef.current.add(n.id));
      notifSeededRef.current = true;
      return;
    }
    const fresh = vendorNotifications.filter((n) => !seenNotifRef.current.has(n.id));
    if (!fresh.length) return;
    fresh.forEach((n) => seenNotifRef.current.add(n.id));
    const latest = fresh[0];
    showToastMsg(`${latest.title}: ${latest.body}`, 'info');
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(latest.title, { body: latest.body, icon: '/pwa-192.png' });
      } catch (_) {}
    }
  }, [vendorNotifications]);

  const pwa = usePanelPwa({
    id: isAdventure ? 'adventure-partner' : 'vendor-partner',
    name: isAdventure ? 'Hipro Adventure' : 'Hipro Vendor',
    shortName: isAdventure ? 'Adventure' : 'Hipro Vendor',
    description: isAdventure
      ? 'Adventure vendor portal for bookings, experiences, and schedules.'
      : 'Vendor portal for quotation requests, RFQs, and Smart ID Card.',
    themeColor: '#F2F2F7', backgroundColor: '#F2F2F7',
    enabled: Boolean(vendorProfile),
  });

  const [adventureBookings, setAdventureBookings] = useState([]);
  const [adventureExperiences, setAdventureExperiences] = useState([]);
  const [adventureSearch, setAdventureSearch] = useState('');
  const [adventureStatusFilter, setAdventureStatusFilter] = useState('ALL');

  // ==================== REAL-TIME SUPER ADMIN CHAT STATE ====================
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInputText, setChatInputText] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const chatMessagesEndRef = useRef(null);
  const vendorSocketRef = useRef(null);

  const fetchVendorChatMessages = async (tId) => {
    const thread = tId || (vendorProfile?.id ? `thread_vendor_${vendorProfile.id}` : null);
    if (!thread) return;
    try {
      setChatLoading(true);
      const res = await fetch(`${API_BASE}/api/v1/chat/threads/${thread}/messages`);
      const data = await res.json();
      if (data.success && data.data) {
        setChatMessages(data.data);
      }
    } catch (e) {
      console.error('Fetch vendor chat messages error:', e);
    } finally {
      setChatLoading(false);
    }
  };

  useEffect(() => {
    if (!vendorProfile?.id) return;
    const currentThreadId = `thread_vendor_${vendorProfile.id}`;
    fetchVendorChatMessages(currentThreadId);

    const socketBase = getSocketUrl();

    const token = typeof window !== 'undefined' ? (localStorage.getItem('hipro_auth_token') || localStorage.getItem('vendor_token')) : null;
    const socket = io(socketBase, {
      transports: ['websocket', 'polling'],
      auth: { token, role: 'vendor', vendorId: vendorProfile.id }
    });
    vendorSocketRef.current = socket;
    socket.on('vendor_payment_changed', () => {
      fetchAssignedJobs();
      window.dispatchEvent(new Event('hipro:payments'));
    });
    socket.on('job_pin_changed', () => fetchAssignedJobs());

    for (const event of ['new_rfq', 'rfq_changed', 'rfq_accepted', 'connect']) {
      socket.on(event, () => {
        fetchVendorRFQs();
        if (event === 'rfq_accepted') fetchAssignedJobs();
      });
    }
    socket.on('connect', () => {
      socket.emit('join_thread', currentThreadId);
    });

    socket.on('new_message', (msg) => {
      if (msg.threadId === currentThreadId) {
        setChatMessages(prev => {
          if (prev.some(m => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
      }
    });

    return () => {
      socket.disconnect();
      vendorSocketRef.current = null;
    };
  }, [vendorProfile?.id]);

  useEffect(() => {
    if (activeTab === 'support') {
      chatMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, activeTab]);

  const handleSendVendorMessage = async (e) => {
    if (e) e.preventDefault();
    const text = chatInputText.trim();
    if (!text || !vendorProfile?.id || isSendingChat) return;

    const currentThreadId = `thread_vendor_${vendorProfile.id}`;
    setIsSendingChat(true);
    setChatInputText('');

    try {
      const res = await fetch(`${API_BASE}/api/v1/chat/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          threadId: currentThreadId,
          sender: 'vendor',
          senderName: vendorProfile.businessName || vendorProfile.name,
          customerName: vendorProfile.businessName || vendorProfile.name,
          customerPhone: vendorProfile.phone || '',
          contextType: 'VENDOR',
          contextTag: `${vendorProfile.businessName || vendorProfile.name} (Vendor Desk)`,
          vendorId: vendorProfile.id,
          text
        })
      });
      const data = await res.json();
      if (data && data.success && data.data) {
        setChatMessages(prev => {
          if (prev.some(m => m.id === data.data.id)) return prev;
          return [...prev, data.data];
        });
      }
    } catch (err) {
      console.error('Send vendor message error:', err);
    } finally {
      setIsSendingChat(false);
    }
  };

  const showToastMsg = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchVendors = async () => {
    const request = ++profileRequest.current;
    const token = typeof window !== 'undefined' ? (localStorage.getItem('hipro_auth_token') || localStorage.getItem('vendor_token')) : null;
    let jwtVendorId = null;
    try {
      if (token && token.split('.').length === 3) {
        const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        jwtVendorId = payload?.vendorId || (String(payload?.role || '').toUpperCase() === 'VENDOR' ? payload?.id : null);
      }
    } catch (_) {}
    const targetId = jwtVendorId || registeredVendor?.id;
    if (!targetId) {
      setVendorsLoading(false);
      return;
    }
    try {
      setVendorsLoading(true);
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch(`${API_BASE}/api/v1/vendors/${encodeURIComponent(targetId)}`, {
        headers,
        cache: 'no-store'
      });
      const data = await res.json().catch(() => ({}));
      const matched = data?.vendor || (Array.isArray(data?.vendors) ? data.vendors.find((v) => v.id === targetId) : null);
      if (request !== profileRequest.current) return;
      if (res.ok && data.success && matched?.id === targetId) {
        setLiveVendorProfile(matched);
        try {
          const saved = localStorage.getItem('hipro_vendor');
          const parsed = saved ? JSON.parse(saved) : {};
          const merged = parsed?.id === matched.id ? { ...parsed, ...matched } : matched;
          localStorage.setItem('hipro_vendor', JSON.stringify(merged));
        } catch (_) {}
      } else {
        throw new Error('Profile unavailable');
      }
    } catch (e) {
      if (request === profileRequest.current) showToastMsg(t('Unable to refresh verification status', 'सत्यापन स्थिति नहीं मिली'), 'error');
    } finally {
      if (request === profileRequest.current) setVendorsLoading(false);
    }
  };

  useEffect(() => {
    fetchVendors();
    const onFocus = () => fetchVendors();
    window.addEventListener('focus', onFocus);
    return () => {
      ++profileRequest.current;
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  useEffect(() => {
    if (!vendorProfile?.id) return;
    fetchVendorData().finally(() => mobile.setReady(true));
  }, [vendorProfile?.id, isVendorApproved]);

  useEffect(() => {
    if (isAdventure && (activeTab === 'requests' || activeTab === 'quotes' || activeTab === 'assigned' || activeTab === 'builder' || activeTab === 'rfqs')) {
      setActiveTab('dashboard');
    } else if (!isAdventure && (activeTab === 'adventure' || activeTab === 'experiences')) {
      setActiveTab('dashboard');
    }
  }, [vendorProfile?.id, isAdventure]);

  const fetchAdventureExperiences = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/ent/vendor/experiences`);
      const data = await res.json();
      const list = data?.experiences || data?.items || data?.data || (Array.isArray(data) ? data : []);
      if (Array.isArray(list)) {
        setAdventureExperiences(list);
      }
    } catch (_) {}
  };

  const fetchAdventureBookings = async () => {
    if (!vendorProfile?.id) return;
    try {
      const res = await fetch(`${API_BASE}/api/v1/ent/vendor/bookings?vendorId=${encodeURIComponent(vendorProfile.id)}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.bookings)) {
        setAdventureBookings(data.bookings);
        return;
      }
    } catch (e) {
      console.warn('API error, loading bookings for operator:', e);
    }
    setAdventureBookings([]);
  };

  const handleUpdateAdventureStatus = async (bookingId, status) => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/ent/admin/bookings/${bookingId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      const data = await res.json();
      if (data.success) {
        showToastMsg(`Booking marked as ${status}`, 'success');
        fetchAdventureBookings();
      } else {
        showToastMsg(data.message || 'Failed to update status', 'error');
      }
    } catch (err) {
      showToastMsg('Error updating booking status', 'error');
    }
  };

  const openWhatsAppTraveler = (booking) => {
    const cleanPhone = (booking.travelerPhone || '').replace(/\D/g, '');
    const msg = encodeURIComponent(
      `👋 *Hello ${booking.travelerName}!* \n\n` +
      `This is *${vendorProfile.name}* from *${vendorProfile.businessName}*.\n` +
      `We have received your confirmed booking for:\n` +
      `🎯 *Activity:* ${booking.experienceTitle}\n` +
      `🎫 *Booking Pass:* ${booking.bookingCode || booking.id}\n` +
      `📅 *Date:* ${booking.travelDate}\n` +
      `⏰ *Scheduled Slot:* ${booking.timeSlot}\n` +
      `👥 *Travelers:* ${booking.guests || 1} Person(s)\n` +
      `📍 *Reporting Base Camp:* ${booking.reportingPoint || 'Base Camp Reception'}\n\n` +
      `Please arrive 15 minutes before your slot with a valid Govt ID. Contact us at ${vendorProfile.phone} if you need directions or assistance. We look forward to hosting your adventure!`
    );
    window.open(`https://wa.me/${cleanPhone}?text=${msg}`, '_blank');
  };

  const fetchVendorData = async () => {
    try {
      await Promise.all([
        fetchEmpanelmentDispatches(),
        fetchVendorRequests(),
        fetchVendorQuotes(),
        fetchVendorRFQs(),
        fetchAdventureBookings(),
        fetchAdventureExperiences(),
      ]);
    } catch (e) {
      console.error('Failed to fetch vendor data:', e);
    }
  };

  const fetchEmpanelmentDispatches = async () => {
    if (!vendorProfile?.id) return;
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(
        `${API_BASE}/api/v1/empanelment/requirements?vendorId=${encodeURIComponent(vendorProfile.id)}`,
        { headers }
      );
      const data = await res.json().catch(() => ({}));
      if (data.success && Array.isArray(data.dispatches)) {
        setEmpanelmentDispatches(data.dispatches);
      } else {
        setEmpanelmentDispatches([]);
      }
    } catch (e) {
      console.error('fetchEmpanelmentDispatches error:', e);
      setEmpanelmentDispatches([]);
    }
  };

  const handleOpenDispatchQuote = (disp) => {
    setDispatchQuoteTarget(disp);
    setDispatchQuoteAmount(disp?.budgetAmount ? String(disp.budgetAmount) : '');
    setDispatchQuoteNotes('');
  };

  const handleSubmitDispatchQuote = async (e) => {
    e.preventDefault();
    if (!dispatchQuoteTarget) return;
    const amt = parseFloat(dispatchQuoteAmount);
    if (Number.isNaN(amt) || amt <= 0) {
      showToastMsg(t('Please enter a valid quotation amount.', 'कृपया सही कोटेशन राशि दर्ज करें।'), 'error');
      return;
    }
    setSubmittingDispatchQuote(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`${API_BASE}/api/v1/empanelment/requirements/${dispatchQuoteTarget.id}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          status: 'QUOTED',
          budgetAmount: amt,
          notes: dispatchQuoteNotes.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.success) {
        showToastMsg(t('Quotation sent to Admin Desk!', 'कोटेशन एडमिन को भेज दिया गया!'), 'success');
        setDispatchQuoteTarget(null);
        setDispatchQuoteAmount('');
        setDispatchQuoteNotes('');
        fetchEmpanelmentDispatches();
      } else {
        showToastMsg(data.error || 'Failed to update dispatch quotation', 'error');
      }
    } catch (err) {
      showToastMsg('Network error sending quotation', 'error');
    } finally {
      setSubmittingDispatchQuote(false);
    }
  };

  const handleMarkDispatchStatus = async (dispatchId, status) => {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`${API_BASE}/api/v1/empanelment/requirements/${dispatchId}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.success) {
        showToastMsg(`Work status updated to ${status}`, 'success');
        fetchEmpanelmentDispatches();
        fetchAssignedJobs();
      } else {
        showToastMsg(data.error || 'Failed to update status', 'error');
      }
    } catch (err) {
      showToastMsg('Network error updating status', 'error');
    }
  };

  const [inboxError, setInboxError] = useState('');
  const inboxVersion = React.useRef(0);
  useEffect(() => {
    if (!vendorProfile?.id || !isVendorApproved || isAdventure) return;
    const refresh = () => {
      if (!document.hidden && navigator.onLine) fetchVendorRFQs();
    };
    refresh();
    const timer = window.setInterval(refresh, 45000);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      ++inboxVersion.current;
      window.clearInterval(timer);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [vendorProfile?.id, isVendorApproved, isAdventure, activeTab === 'rfqs']);

  const fetchVendorRFQs = async () => {
    const version = ++inboxVersion.current;
    if (!vendorProfile?.id) return;
    try {
      const token = typeof window !== 'undefined' ? (localStorage.getItem('hipro_auth_token') || localStorage.getItem('vendor_token')) : null;
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`${API_BASE}/api/v1/rfq/vendor/inbox?vendorId=${encodeURIComponent(vendorProfile.id)}`, { headers, cache: 'no-store' });
      const data = await res.json();
      if (version !== inboxVersion.current) return;
      if (!res.ok || !data.success || data.approvalRequired || !Array.isArray(data.rfqs)) {
        if (res.status === 403 || res.status === 401 || data.approvalRequired) setVendorRFQs([]);
        throw new Error(data.message || b('RFQ inbox unavailable. Please retry.'));
      }
      setInboxError('');
      setVendorRFQs(data.rfqs);
      const receipts = data.rfqs.filter(r => !r.receivedAt && ['SENT','VIEWED'].includes(r.status))
        .map(r => ({id:r.id,version:r.resendCount || 0}));
      for (let i=0; i<receipts.length; i+=100) {
        if (version !== inboxVersion.current) break;
        await fetch(API_BASE + '/api/v1/rfq/vendor/receipts', {
          method:'POST',headers,body:JSON.stringify({receipts:receipts.slice(i,i+100)})
        }).catch(()=>null); // The next inbox sync retries missing receipts.
      }
    } catch (e) {
      if (version !== inboxVersion.current) return;
      setInboxError(e instanceof SyntaxError ? b("RFQ inbox unavailable. Please retry.") : e.message);
    }
  };

  const handleSubmitRFQResponse = async (e) => {
    e.preventDefault();
    if (!respondingRFQ || !rfqQuotedPrice) return;
    setSubmittingRFQQuote(true);
    try {
      const token = typeof window !== 'undefined' ? (localStorage.getItem('hipro_auth_token') || localStorage.getItem('vendor_token')) : null;
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`${API_BASE}/api/v1/rfq/${respondingRFQ.id}/respond`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          quotedPrice: parseFloat(rfqQuotedPrice),
          quotedTimeline: rfqQuotedTimeline,
          qualityDetails: rfqQualityDetails,
          quotedNotes: rfqQuotedNotes
        })
      });
      const data = await res.json();
      if (data.success) {
        showToastMsg(b("Quotation successfully submitted to Hipro Procurement Desk!"), 'success');
        setRfqModalOpen(false);
        setRespondingRFQ(null);
        setRfqQuotedPrice('');
        setRfqQualityDetails('');
        setRfqQuotedNotes('');
        fetchVendorRFQs();
      } else {
        showToastMsg(data.message || 'Failed to submit quote', 'error');
      }
    } catch (err) {
      showToastMsg('Error submitting quote: ' + err.message, 'error');
    } finally {
      setSubmittingRFQQuote(false);
    }
  };

  const fetchVendorRequests = async () => {
    if (!vendorProfile) return;
    try {
      const token = typeof window !== 'undefined' ? (localStorage.getItem('hipro_auth_token') || localStorage.getItem('vendor_token')) : null;
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`${API_BASE}/api/v1/vendors/requests?vendorId=${vendorProfile.id}&city=${encodeURIComponent(vendorProfile.city || '')}`, { headers });
      const data = await res.json();
      if (data.success && Array.isArray(data.requests)) {
        setVendorRequests(data.requests);
      } else {
        setVendorRequests([]);
      }
    } catch (e) {
      console.error('fetchVendorRequests error:', e);
      setVendorRequests([]);
    }
  };

  const fetchVendorQuotes = async () => {
    if (!vendorProfile) return;
    try {
      const token = typeof window !== 'undefined' ? (localStorage.getItem('hipro_auth_token') || localStorage.getItem('vendor_token')) : null;
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`${API_BASE}/api/v1/vendors/my-quotes?vendorId=${vendorProfile.id}`, { headers });
      const data = await res.json();
      if (data.success && Array.isArray(data.quotes)) {
        setVendorQuotes(data.quotes);
      } else {
        setVendorQuotes([]);
      }
    } catch (e) {
      console.error('fetchVendorQuotes error:', e);
      setVendorQuotes([]);
    }
  };

  const [startingWork, setStartingWork] = useState(null);
  const startAward = async id => {
    setStartingWork(id);
    try {
      const token = localStorage.getItem('hipro_auth_token') || localStorage.getItem('vendor_token');
      const res = await fetch(API_BASE + '/api/v1/vendors/my-jobs/awards/' + id + '/start', {
        method: 'PATCH', headers: token ? {Authorization:'Bearer ' + token} : {}
      });
      if (!res.ok) throw new Error();
    } catch {
      alert(t('Could not start work. Check the latest assignment.', 'काम शुरू नहीं हुआ। असाइनमेंट जाँचें।'));
    } finally {
      await fetchAssignedJobs();
      setStartingWork(null);
    }
  };
  const workDate = value => new Date(value).toLocaleDateString('en-IN', {
    day:'numeric', month:'short', year:'numeric', timeZone:'Asia/Kolkata'
  });
  const fetchAssignedJobs = async () => {
    if (!isVendorApproved || !vendorProfile?.id || !navigator.onLine) return;
    const sequence = ++jobsSequence.current;
    setJobsLoading(true);
    try {
      const token = localStorage.getItem('hipro_auth_token') || localStorage.getItem('vendor_token');
      const res = await fetch(API_BASE + '/api/v1/vendors/my-jobs', {
        headers: token ? { Authorization: 'Bearer ' + token } : {},
        cache: 'no-store',
      });
      const data = await res.json();
      if (sequence !== jobsSequence.current) return;
      if (!res.ok || !data.success || !Array.isArray(data.jobs)) throw new Error('Jobs unavailable');
      setAssignedJobs(data.jobs);
      setJobsError(false);
    } catch {
      if (sequence === jobsSequence.current) {
        setJobsError(true);
        setAssignedJobs([]);
      }
    } finally {
      if (sequence === jobsSequence.current) setJobsLoading(false);
    }
  };

  useEffect(() => {
    setAssignedJobs([]);
    setJobsError(false);
    return () => { ++jobsSequence.current; };
  }, [vendorProfile?.id, isVendorApproved]);

  useEffect(() => {
    if (!vendorProfile?.id || !isVendorApproved) return;
    fetchAssignedJobs();
    const refresh = () => { if (!document.hidden) fetchAssignedJobs(); };
    window.addEventListener('focus', refresh);
    const interval = window.setInterval(refresh, 30000);
    return () => {
      window.removeEventListener('focus', refresh);
      window.clearInterval(interval);
    };
  }, [vendorProfile?.id, isVendorApproved, activeTab === 'assigned']);

  const handleSubmitQuote = async (e) => {
    e.preventDefault();
    if (!quotingRequestId) return;
    const price = parseFloat(quotePrice);
    if (isNaN(price) || price <= 0) {
      showToastMsg('Please enter a valid quotation price', 'error');
      return;
    }
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`${API_BASE}/api/v1/vendors/quotes`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          requestId: quotingRequestId,
          vendorId: vendorProfile.id,
          vendorName: vendorProfile.name,
          vendorBusiness: vendorProfile.businessName,
          quotePrice: price,
          notes: quoteNotes,
          estimatedTimeline: quoteTimeline,
          submittedBy: vendorProfile.businessName || vendorProfile.name,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToastMsg('Quotation submitted successfully!', 'success');
        setQuoteModalOpen(false);
        setQuotingRequestId(null);
        setQuotePrice('');
        setQuoteNotes('');
        setQuoteTimeline('1-2 Working Days');
        fetchVendorRequests();
        fetchVendorQuotes();
      } else {
        showToastMsg(data.message || 'Failed to submit quotation', 'error');
      }
    } catch (err) {
      showToastMsg('Network error submitting quotation', 'error');
    }
  };

  const handleOpenQuote = (request) => {
    setQuotingRequestId(request.id);
    setQuotePrice('');
    setQuoteNotes('');
    setQuoteTimeline('1-2 Working Days');
    setQuoteModalOpen(true);
  };

  // ==================== QUOTATION BUILDER HANDLERS ====================
  const handleStartBuildingQuote = (req) => {
    setBuilderRequestId(req.id);
    const serviceName = (req.servicecode || '').toLowerCase();
    const area = parseFloat(req.propertySize) || 120;

    if (serviceName.includes('waterproof')) {
      setBuilderLineItems([
        { item: 'Polymer Injection Grouting for Structural Cracks', qty: Math.max(1, Math.round(area * 0.1)), unit: 'Nos', rate: 450 },
        { item: 'Elastomeric Waterproof Membrane (2 Coats)', qty: area, unit: 'Sq Ft', rate: 65 },
        { item: 'Surface Grinding, Cleaning & Mesh Reinforcement', qty: area, unit: 'Sq Ft', rate: 25 },
        { item: 'Skilled Waterproofing Labour & Clean-up', qty: 1, unit: 'Lump Sum', rate: 3000 }
      ]);
      setBuilderWarranty('');
      setBuilderTimeline('3-5 Working Days');
    } else if (serviceName.includes('paint')) {
      setBuilderLineItems([
        { item: 'Surface Scraping, Putty Base & Primer Application', qty: area, unit: 'Sq Ft', rate: 20 },
        { item: 'Premium Weatherproof Emulsion / Wall Paint', qty: area, unit: 'Sq Ft', rate: 35 },
        { item: 'Tape Masking, Scaffolding & Site Cleanup', qty: 1, unit: 'Lump Sum', rate: 2000 }
      ]);
      setBuilderWarranty('');
      setBuilderTimeline('4-6 Working Days');
    } else {
      setBuilderLineItems([
        { item: `${req.servicecode || 'Repair'} - Primary Scope & Surface Treatment`, qty: area, unit: 'Sq Ft', rate: 45 },
        { item: 'High-Durability Raw Materials & Chemical Fixings', qty: 1, unit: 'Lump Sum', rate: 2500 },
        { item: 'Execution Labour & Supervised Handover', qty: 1, unit: 'Lump Sum', rate: 2000 }
      ]);
      setBuilderWarranty('');
      setBuilderTimeline('2-3 Working Days');
    }
    setActiveTab('builder');
  };

  const handleAddLineItem = () => {
    setBuilderLineItems(prev => [
      ...prev,
      { item: '', qty: 1, unit: 'Sq Ft', rate: 0 }
    ]);
  };

  const handleRemoveLineItem = (index) => {
    setBuilderLineItems(prev => prev.filter((_, i) => i !== index));
  };

  const handleUpdateLineItem = (index, field, value) => {
    setBuilderLineItems(prev => {
      const copy = [...prev];
      if (field === 'item' && lang === 'hi') {
        copy[index] = { ...copy[index], hindi: value };
      } else {
        copy[index] = { ...copy[index], [field]: value };
        if (field === 'item') delete copy[index].hindi;
      }
      return copy;
    });
  };

  const handleSubmitBuilderQuote = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!builderRequestId) {
      showToastMsg(t('Please select a customer service request to quote on', 'पहले ग्राहक का अनुरोध चुनें'), 'error');
      return;
    }
    if (builderGrandTotal <= 0) {
      showToastMsg(t('Quotation total must be greater than ₹0','कोटेशन का कुल मूल्य शून्य से अधिक होना चाहिए'), 'error');
      return;
    }

    setIsSubmittingBuilderQuote(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const lineItemsSummary = builderMode !== 'boq' ? '' : builderLineItems
        .filter(li => itemLabel(li)?.trim())
        .map(li => `• ${itemLabel(li)} (${li.qty} ${b(li.unit)} @ ₹${li.rate}) = ₹${(parseFloat(li.qty) || 0) * (parseFloat(li.rate) || 0)}`)
        .join('\n');

      const formattedNotes = [
        builderMode === 'boq' ? t('[DETAILED BOQ SPECIFICATION]', '[मदवार कार्य विवरण]') : t('[LUMP SUM]', '[एकमुश्त राशि]'),
        lineItemsSummary || null,
        `${t("Subtotal","उप-योग")}: ₹${effectiveBuilderSubtotal.toLocaleString('en-IN')}`,
        builderGstRate > 0 ? `GST (${builderGstRate}%): ₹${builderTaxAmount.toLocaleString('en-IN')}` : 'GST: Exempted/Inclusive',
        `${t("Grand Total","कुल राशि")}: ₹${builderGrandTotal.toLocaleString('en-IN')}`,
        builderWarranty && builderWarranty.trim() ? `${b("Warranty / Guarantee")}: ${b(builderWarranty.trim())}` : null,
        builderNotes ? `${t("Vendor Remarks","विक्रेता की टिप्पणी")}: ${builderNotes}` : ''
      ].filter(Boolean).join('\n');

      const payload = {
        requestId: builderRequestId,
        vendorId: vendorProfile.id,
        vendorName: vendorProfile.name,
        vendorBusiness: vendorProfile.businessName,
        quotePrice: builderGrandTotal,
        notes: formattedNotes,
        estimatedTimeline: builderTimeline,
        submittedBy: vendorProfile.businessName || vendorProfile.name
      };

      const res = await fetch(`${API_BASE}/api/v1/vendors/quotes`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (data.success) {
        showToastMsg(`Quotation of ₹${builderGrandTotal.toLocaleString('en-IN')} submitted successfully!`, 'success');
        await fetchVendorRequests();
        await fetchVendorQuotes();
        setActiveTab('quotes');
      } else {
        showToastMsg(data.message || 'Failed to submit quotation', 'error');
      }
    } catch (err) {
      console.error('Submit quote error:', err);
      showToastMsg('Network error submitting quotation', 'error');
    } finally {
      setIsSubmittingBuilderQuote(false);
    }
  };

  const isVideoMedia = (url) => {
    if (!url || typeof url !== 'string') return false;
    return Boolean(url.match(/\.(mp4|webm|ogg|mov)$/i) || url.includes('/videos/'));
  };

  const handleOpenPhotos = (photos, initialIndex = 0, title = 'Site Evidence') => {
    const list = Array.isArray(photos) ? photos : (photos ? [photos] : []);
    if (list.length === 0) return;
    setActivePhotoModal({
      photos: list,
      index: initialIndex >= 0 && initialIndex < list.length ? initialIndex : 0,
      title: title || 'Site Evidence'
    });
  };

  const getStatusColor = (status) => {
    switch ((status || '').toUpperCase()) {
      case 'QUOTE_REQUESTED': return 'bg-brand-50 text-brand-700 border-brand-200';
      case 'QUOTED': return 'bg-accent-50 text-accent-700 border-accent-200';
      case 'ASSIGNED': return 'bg-success-50 text-success-700 border-success-200';
      case 'IN_PROGRESS': return 'bg-cyan-50 text-cyan-700 border-cyan-200';
      case 'COMPLETED': return 'bg-teal-50 text-teal-700 border-teal-200';
      default: return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  const handleVendorProfileUpdated = (updatedVendor) => {
    if (!updatedVendor) return;
    // Returning from Android's picker also starts a focus refresh.
    ++profileRequest.current;
    setVendorsLoading(false);
    setLiveVendorProfile((prev) => ({ ...(prev || {}), ...updatedVendor }));
    if (vendorProfile) {
      try {
        const saved = localStorage.getItem('hipro_vendor');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && (parsed.id === updatedVendor.id || parsed.phone === updatedVendor.phone)) {
            localStorage.setItem('hipro_vendor', JSON.stringify({ ...parsed, ...updatedVendor }));
          }
        }
      } catch (_) {}
    }
  };

  // Guard: render loading state until vendor profile is available
  const mobile = useVendorMobile({
    id: vendorProfile?.id, tab: activeTab, section: profileSection, adventure: isAdventure,
    navigate: setActiveTab,
    overlay: sidebarOpen || smartCardOpen || activePhotoModal || quoteModalOpen || rfqModalOpen || dispatchQuoteTarget,
    close: () => {
      setSidebarOpen(false); setSmartCardOpen(false); setActivePhotoModal(null);
      setQuoteModalOpen(false); setRfqModalOpen(false); setDispatchQuoteTarget(null);
    },
    refresh: () => Promise.all([fetchVendors(),fetchVendorData(),fetchAssignedJobs()]),
  });
  if (!vendorProfile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900 font-sans">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-600 mx-auto mb-4"></div>
          <p className="text-sm text-slate-600">Loading your vendor profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="hipro-admin-panel apple-theme ios-vendor w-full max-w-full min-h-[100dvh] overflow-x-clip flex bg-slate-50 text-slate-900 font-sans text-[14px] font-[500] antialiased tracking-[-0.01em] selection:bg-blue-100 selection:text-blue-900">

      {/* Mobile Drawer Backdrop */}
      {sidebarOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR - HiPRO VENDOR PORTAL (matching Hipro-Web VendorPortalLayout) */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 lg:w-72 bg-white border-r border-slate-200/90 flex flex-col ${sidebarOpen ? 'translate-x-0 transition-transform duration-200' : '-translate-x-full'} md:translate-x-0 md:transition-none`}>
        {/* Brand Header + EN/HI Toggle */}
        <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`w-9 h-9 rounded-xl text-white flex items-center justify-center shadow-xs shrink-0 ${isAdventure ? 'bg-[#0F766E]' : 'bg-[#007AFF]'}`}>
              {isAdventure ? <Compass className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <div className="font-black text-sm lg:text-base tracking-tight text-slate-950 leading-tight">
                {isAdventure ? (
                  <>HiPRO <span className="text-[#0F766E]">ADVENTURE</span></>
                ) : (
                  <>HiPRO <span className="text-[#007AFF]">VENDOR</span></>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[10px] font-black text-slate-700 hover:bg-slate-100 flex items-center gap-1 transition-colors"
              title="Switch Language / भाषा बदलें"
            >
              <Languages className={`w-3 h-3 ${isAdventure ? 'text-[#0F766E]' : 'text-[#007AFF]'}`} />
              <span>{lang === 'en' ? 'हिं' : 'EN'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="md:hidden p-1 rounded-lg text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-4 overflow-y-auto text-xs">
          {/* ADVENTURE & SPORTS OPERATOR MENU */}
          {isAdventure ? (
            <div className="space-y-1">
              <div className="px-3 pb-1 text-[10px] font-bold text-[#0F766E] uppercase tracking-wider flex items-center justify-between">
                <span>{t('Adventure Operations', 'एडवेंचर पोर्टल')}</span>
                <span className="w-2 h-2 rounded-full bg-[#0F766E]"></span>
              </div>

              <button
                onClick={() => { setActiveTab('dashboard'); setSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  activeTab === 'dashboard'
                    ? 'bg-[#0F766E] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <LayoutDashboard className="w-4 h-4 shrink-0" />
                  <span>{t('Home', 'होम')}</span>
                </div>
              </button>

              <button
                onClick={() => { setActiveTab('adventure'); setSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  activeTab === 'adventure'
                    ? 'bg-[#0F766E] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Ticket className="w-4 h-4 shrink-0" />
                  <span>{t('Bookings', 'बुकिंग')}</span>
                </div>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeTab === 'adventure' ? 'bg-white/25 text-white' : 'bg-teal-50 text-[#0F766E]'
                }`}>
                  {!isVendorApproved ? t('Locked', 'लॉक') : adventureBookings.length}
                </span>
              </button>

              <button
                onClick={() => { setActiveTab('experiences'); setSidebarOpen(false); fetchAdventureExperiences(); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  activeTab === 'experiences'
                    ? 'bg-[#0F766E] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Compass className="w-4 h-4 shrink-0" />
                  <span>{t('Activities', 'एक्टिविटीज़')}</span>
                </div>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeTab === 'experiences' ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-600'
                }`}>
                  {adventureExperiences.length}
                </span>
              </button>
            </div>
          ) : (
            /* HOME & CIVIL SERVICES CONTRACTOR MENU */
            <div className="space-y-1">
              <div className="px-3 pb-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                {t('Work & Quotes', 'कार्य और कोटेशन')}
              </div>

              <button
                onClick={() => { setActiveTab('dashboard'); setSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  activeTab === 'dashboard'
                    ? 'bg-[#007AFF] text-white shadow-xs shadow-blue-600/20'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <LayoutDashboard className="w-4 h-4 shrink-0" />
                  <span>{t('Home', 'होम')}</span>
                </div>
              </button>

              <button
                onClick={() => { setActiveTab('requests'); setSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  activeTab === 'requests'
                    ? 'bg-[#007AFF] text-white shadow-xs shadow-blue-600/20'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <ClipboardList className="w-4 h-4 shrink-0" />
                  <span>{t('Requests', 'अनुरोध')}</span>
                </div>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                  activeTab === 'requests' ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-600'
                }`}>
                  {!isVendorApproved && <Lock className="w-2.5 h-2.5 text-amber-500" />}
                  {isVendorApproved ? (empanelmentDispatches.length + vendorRequests.length) : t('Locked', 'लॉक')}
                </span>
              </button>

              <button
                onClick={() => { setActiveTab('builder'); setSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  activeTab === 'builder'
                    ? 'bg-[#007AFF] text-white shadow-xs shadow-blue-600/20'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Calculator className="w-4 h-4 shrink-0" />
                  <span>{t('New Quote', 'नया कोटेशन')}</span>
                </div>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                  activeTab === 'builder' ? 'bg-white/25 text-white' : 'bg-amber-100 text-amber-800'
                }`}>
                  {!isVendorApproved && <Lock className="w-2.5 h-2.5" />}
                  BOQ
                </span>
              </button>

              <button
                onClick={() => { setActiveTab('quotes'); setSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  activeTab === 'quotes'
                    ? 'bg-[#007AFF] text-white shadow-xs shadow-blue-600/20'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Receipt className="w-4 h-4 shrink-0" />
                  <span>{t('Quotes', 'कोटेशन')}</span>
                </div>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                  activeTab === 'quotes' ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-600'
                }`}>
                  {!isVendorApproved && <Lock className="w-2.5 h-2.5 text-amber-500" />}
                  {isVendorApproved ? (vendorQuotes.length + empanelmentDispatches.length + vendorRFQs.length) : t('Locked', 'लॉक')}
                </span>
              </button>

              <button
                onClick={() => { setActiveTab('rfqs'); setSidebarOpen(false); fetchVendorRFQs(); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  activeTab === 'rfqs'
                    ? 'bg-[#007AFF] text-white shadow-xs shadow-blue-600/20'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Package className="w-4 h-4 shrink-0" />
                  <span>{t('RFQs', 'दर अनुरोध')}</span>
                </div>
                {!isVendorApproved ? (
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                    activeTab === 'rfqs' ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-600'
                  }`}>
                    <Lock className="w-2.5 h-2.5 text-amber-500" />
                    {t('Locked', 'लॉक')}
                  </span>
                ) : vendorRFQs.filter(r => r.status === 'SENT').length > 0 ? (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-white">
                    {vendorRFQs.filter(r => r.status === 'SENT').length} {b("New")}
                  </span>
                ) : (
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    activeTab === 'rfqs' ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-600'
                  }`}>
                    {vendorRFQs.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => { setActiveTab('assigned'); setSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  activeTab === 'assigned'
                    ? 'bg-[#007AFF] text-white shadow-xs shadow-blue-600/20'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Briefcase className="w-4 h-4 shrink-0" />
                  <span>{t('Jobs', 'कार्य')}</span>
                </div>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeTab === 'assigned' ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-600'
                }`}>
                  {assignedJobs.length}
                </span>
              </button>

              <button
                onClick={() => { setActiveTab('payments'); setSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  activeTab === 'payments'
                    ? 'bg-[#007AFF] text-white shadow-xs shadow-blue-600/20'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <CreditCard className="w-4 h-4 shrink-0" />
                  <span>{t('Payments', 'भुगतान')}</span>
                </div>
              </button>
            </div>
          )}

          {/* Profile, Documents & Support Sidebar Section */}
          <div className="space-y-1">
            <div className="px-3 pb-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              {t('Profile & Documents', 'प्रोफ़ाइल और दस्तावेज़')}
            </div>

            <button
              onClick={() => { setActiveTab('profile'); setSidebarOpen(false); }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'profile'
                  ? (isAdventure ? 'bg-[#0F766E] text-white shadow-xs' : 'bg-[#007AFF] text-white shadow-xs shadow-blue-600/20')
                  : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <Building2 className="w-4 h-4 shrink-0" />
                <span>{t('Profile & KYC', 'प्रोफ़ाइल और KYC')}</span>
              </div>
              <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                activeTab === 'profile'
                  ? 'bg-white/25 text-white'
                  : isVendorApproved ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
              }`}>
                {isVendorApproved ? t('Verified', 'सत्यापित') : t('Pending', 'लंबित')}
              </span>
            </button>

{!isAdventure && (
            <button
              onClick={() => { setActiveTab('activity'); setSidebarOpen(false); }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'activity'
                  ? (isAdventure ? 'bg-[#0F766E] text-white shadow-xs' : 'bg-[#007AFF] text-white shadow-xs shadow-blue-600/20')
                  : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <Clock className="w-4 h-4 shrink-0" />
                <span>{t('Activity History', 'गतिविधि इतिहास')}</span>
              </div>
            </button>
)}

            <button
              onClick={() => { setActiveTab('support'); setSidebarOpen(false); }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'support'
                  ? (isAdventure ? 'bg-[#0F766E] text-white shadow-xs' : 'bg-[#007AFF] text-white shadow-xs shadow-blue-600/20')
                  : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>{t('Support', 'सहायता')}</span>
              </div>
            </button>
          </div>
        </nav>

        <div className="p-3.5 border-t border-slate-100 bg-white space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2 pt-1">
            {onSwitchToSuperAdmin && (
              <button
                onClick={onSwitchToSuperAdmin}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Admin</span>
              </button>
            )}
            {onLogout && (
              <button
                onClick={() => { if (localStorage.getItem('hipro-push-owner') === vendorProfile.id) { localStorage.removeItem('hipro-push-owner'); navigator.serviceWorker?.getRegistration().then(reg => reg?.pushManager?.getSubscription()).then(sub => sub?.unsubscribe()).catch(() => {}); } onLogout(isAdventure ? 'adventure_login' : 'vendor'); }}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-[#007AFF] text-xs font-bold transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t('Sign Out', 'लॉग आउट')}</span>
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div className="flex-1 w-full max-w-full md:pl-64 lg:pl-72 flex flex-col min-w-0 pb-20 md:pb-0">
        <PwaOfflineBanner isOnline={pwa.isOnline} />
        <header className="w-full max-w-full h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30 px-4 sm:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <button aria-label={mobile.page==='dashboard' ? 'Menu' : 'Back'} onClick={() => mobile.page==='dashboard' ? setSidebarOpen(true) : history.back()} className="md:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 border border-slate-200/80 transition-all">
              {mobile.page==='dashboard' ? <Menu className="w-5 h-5" /> : <ChevronLeft />}
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider border hidden sm:inline-block ${isAdventure ? 'bg-teal-50 text-[#0F766E] border-teal-200' : 'bg-blue-50 text-[#007AFF] border-blue-200'}`}>
                  {isAdventure ? 'Adventure Operator' : 'Construction Partner'}
                </span>
                <h1 className="font-black text-sm sm:text-base text-slate-950 truncate">
                  {activeTab === 'dashboard' ? (isAdventure ? t('Adventure Dashboard', 'एडवेंचर डैशबोर्ड') : t('Dashboard', 'डैशबोर्ड')) :
                    activeTab === 'requests' ? t('Bookings & Requests', 'बुकिंग और अनुरोध') :
                    activeTab === 'builder' ? t('Create Quotation', 'कोटेशन बनाएं') :
                    activeTab === 'quotes' ? t('My Quotations', 'मेरे कोटेशन') :
                    activeTab === 'rfqs' ? t('Material & Labor RFQs', 'सामग्री और श्रम के दर अनुरोध') :
                    activeTab === 'assigned' ? t('Assigned Jobs', 'सौंपे गए कार्य') :
                    activeTab === 'payments' ? t('Payments & Payouts', 'भुगतान और पेआउट') :
                    activeTab === 'experiences' ? t('Activity Catalog & Slots', 'एक्टिविटी कैटलॉग और स्लॉट') :
                    activeTab === 'documents' ? t('Documents & KYC', 'दस्तावेज़ और KYC') :
                    activeTab === 'profile' ? t('Company Profile', 'कंपनी प्रोफ़ाइल') :
                    activeTab === 'activity' ? t('Activity History', 'गतिविधि इतिहास') :
                    activeTab === 'adventure' ? t('Adventure Bookings & Passes', 'एडवेंचर बुकिंग और पास') : t('Help & Support', 'सहायता और सपोर्ट')}
                </h1>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PwaInstallButton pwa={pwa} panelName={isAdventure ? 'Adventure' : 'Vendor Portal'} />
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              className="md:hidden px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[10px] font-black text-slate-700 hover:bg-slate-100 flex items-center gap-1"
              title="Switch Language / भाषा बदलें"
            >
              <Languages className="w-3 h-3 text-[#007AFF]" />
              <span>{lang === 'en' ? 'हिं' : 'EN'}</span>
            </button>

            <button
              onClick={mobile.reload} disabled={mobile.busy || !pwa.isOnline}
              title="Refresh data"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">{t('Refresh', 'रिफ्रेश')}</span>
            </button>
          </div>
        </header>

        <div className="ios-pull pointer-events-none" style={{height:mobile.busy ? 48 : mobile.pull, transition: mobile.pull > 0 ? 'none' : 'height 0.2s ease-out'}}>
          <div
            className="w-8 h-8 rounded-full bg-white border border-slate-200/80 shadow-sm flex items-center justify-center"
            style={{opacity: mobile.busy ? 1 : Math.min(1, mobile.pull / 36)}}
          >
            <span
              className={`block w-4 h-4 rounded-full border-2 border-[#EBF4FF] border-t-[#007AFF] ${mobile.busy ? 'animate-spin' : ''}`}
              style={mobile.busy ? undefined : {transform: `rotate(${mobile.pull * 5}deg)`}}
            />
          </div>
        </div>
        <main key={mobile.page} {...mobile.handlers} className="flex-1 p-3 sm:p-6 lg:p-8 pb-24 md:pb-8 space-y-5 sm:space-y-6 max-w-[1680px] w-full mx-auto min-w-0 overflow-x-clip">

          {/* SEPARATE ADVENTURE vs CONSTRUCTION DASHBOARDS */}
          {!mobile.ready && ['dashboard','requests','assigned','quotes','rfqs'].includes(activeTab) ? <LoadingRows/> : <>
          {activeTab === 'dashboard' && (
            isAdventure ? (
              <AdventureVendorDashboardOverview
                vendorProfile={vendorProfile}
                adventureBookings={adventureBookings}
                adventureExperiences={adventureExperiences}
                apiBase={API_BASE}
                onSelectTab={setActiveTab}
                onOpenSmartCard={() => setSmartCardOpen(true)}
                onRefreshProfile={() => { fetchVendors(); fetchVendorData(); showToastMsg(t('Checking latest verification status...', 'सत्यापन स्थिति जांची जा रही है...'), 'info'); }}
                onProfileUpdated={handleVendorProfileUpdated}
                onUpdateBookingStatus={handleUpdateAdventureStatus}
                onOpenWhatsAppTraveler={openWhatsAppTraveler}
                showToastMsg={showToastMsg}
                t={t}
              />
            ) : (
              <HiproVendorDashboardOverview jobsError={jobsError} jobsLoading={jobsLoading}
                vendorProfile={vendorProfile}
                isAdventure={false}
                empanelmentDispatches={empanelmentDispatches}
                vendorRequests={vendorRequests}
                vendorQuotes={vendorQuotes}
                vendorRFQs={vendorRFQs}
                assignedJobs={assignedJobs}
                adventureBookings={adventureBookings}
                apiBase={API_BASE}
                onSelectTab={setActiveTab}
                onOpenSmartCard={() => setSmartCardOpen(true)}
                onOpenDispatchQuote={handleOpenDispatchQuote}
                onRefreshProfile={() => { fetchVendors(); fetchVendorData(); showToastMsg(t('Checking latest approval status...', 'स्वीकृति स्थिति जांची जा रही है...'), 'info'); }}
                onProfileUpdated={handleVendorProfileUpdated}
                showToastMsg={showToastMsg}
                t={t}
              />
            )
          )}

          {/* PROFILE APPROVAL GATE FOR PROCUREMENT & QUOTATION TABS */}
          {!isVendorApproved && ['requests', 'builder', 'quotes', 'rfqs', 'assigned', 'adventure'].includes(activeTab) && (
            <div className="bg-white rounded-3xl border border-amber-200 p-6 sm:p-10 text-center max-w-2xl mx-auto shadow-xs space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto text-amber-600">
                <Lock className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold uppercase tracking-wider">
                  <span>{String(vendorProfile?.empanelmentStatus || 'PENDING VERIFICATION').replace(/_/g, ' ')}</span>
                </div>
                <h2 className="text-xl font-black text-slate-950">
                  {t('Account Verification Pending', 'प्रोफ़ाइल सत्यापन बाकी है')}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-xl mx-auto">
                  {t(
                    'Your profile and KYC documents are under review. Requests and quotations will unlock once approved.',
                    'आपका प्रोफ़ाइल और KYC दस्तावेज़ जांच के अधीन हैं। स्वीकृति के बाद अनुरोध और कोटेशन अनलॉक हो जाएंगे।'
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { fetchVendors(); fetchVendorData(); showToastMsg(t('Refreshing status...', 'स्थिति रिफ्रेश हो रही है...'), 'info'); }}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold inline-flex items-center gap-2 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t('Check Status', 'स्थिति जांचें')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('documents')}
                  className="px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold inline-flex items-center gap-2 transition-colors"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>{t('Documents', 'दस्तावेज़')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold inline-flex items-center gap-2 transition-colors"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{t('Profile', 'प्रोफ़ाइल')}</span>
                </button>
              </div>
            </div>
          )}

          {isVendorApproved && !isAdventure && ['dashboard', 'requests', 'rfqs', 'quotes'].includes(activeTab) && (
            <div className="mb-3">
              {inboxError && <button type="button" onClick={fetchVendorRFQs} role="alert" className="text-sm text-red-700">{inboxError} · Retry</button>}
              {['dashboard','requests'].includes(activeTab) && (
                <button type="button" onClick={() => setActiveTab('rfqs')}
                  className="flex items-center justify-between w-full rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm font-semibold text-blue-800">
                  <span>{b("Material & Labor RFQs")}</span>
                  <span>{vendorRFQs.filter(r => ['SENT','VIEWED'].includes(r.status)).length} {b("pending →")}</span>
                </button>
              )}
            </div>
          )}

          {/* REQUESTS TAB (Unified Bookings + Inspections / Quotation Requests) */}
          {isVendorApproved && activeTab === 'requests' && (() => {
            const directBookingJobs = assignedJobs.filter((j) => j.type === 'DIRECT_BOOKING');
            const inspectionCount = (vendorRequests?.length || 0) + (empanelmentDispatches?.length || 0);
            const totalReqCount = directBookingJobs.length + inspectionCount;
            const showBookings = requestsViewFilter === 'ALL' || requestsViewFilter === 'BOOKINGS';
            const showInspections = requestsViewFilter === 'ALL' || requestsViewFilter === 'INSPECTIONS';
            return (
            <div className="space-y-5">
              {/* Compact Segmented Filter Header */}
              <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-heading font-bold text-sm sm:text-base text-[#1C1C1E] truncate">{t('Bookings & Requests', 'बुकिंग और अनुरोध')}</h2>
                  <button
                    type="button"
                    onClick={() => { fetchAssignedJobs(); fetchVendorData(); }}
                    title={t('Refresh', 'रिफ्रेश')}
                    aria-label="Refresh"
                    className="shrink-0 inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1C1C1E]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2F2F7]">
                  {[
                    { id: 'ALL', label: t('All', 'सभी'), count: totalReqCount },
                    { id: 'BOOKINGS', label: t('Bookings', 'बुकिंग'), count: directBookingJobs.length },
                    { id: 'INSPECTIONS', label: t('Inspections', 'इंस्पेक्शन'), count: inspectionCount },
                  ].map((tab) => {
                    const active = requestsViewFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setRequestsViewFilter(tab.id)}
                        className={`flex-1 min-w-0 py-1.5 px-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                          active ? 'bg-white text-[#007AFF] shadow-xs' : 'text-[#6E6E73] hover:text-[#1C1C1E]'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span className={`px-1 py-0.2 rounded-full text-[9.5px] font-bold leading-4 ${
                          active ? 'bg-[#EBF4FF] text-[#007AFF]' : 'bg-slate-200/80 text-slate-600'
                        }`}>{tab.count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Direct Bookings Section */}
              {showBookings && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="font-heading font-bold text-sm text-[#1C1C1E]">{t('Direct Bookings', 'इंस्टेंट बुकिंग')}</h3>
                    <span className="text-[11px] font-semibold text-[#6E6E73]">{directBookingJobs.length} {t('items', 'बुकिंग')}</span>
                  </div>
                  {directBookingJobs.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
                      <Briefcase className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                      <p className="text-xs font-semibold text-slate-600">{t('No direct bookings assigned yet', 'अभी कोई इंस्टेंट बुकिंग असाइन नहीं है')}</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4">
                      {directBookingJobs.map((job) => {
                        const st = String(job.status || 'ASSIGNED').toUpperCase();
                        const badgeCls = st === 'COMPLETED'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : st === 'IN_PROGRESS'
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-blue-50 text-[#007AFF] border-blue-200';
                        const badgeLabel = st === 'COMPLETED' ? t('Completed', 'पूरा हुआ') : st === 'IN_PROGRESS' ? t('Work Started', 'काम चालू') : t('Assigned', 'असाइन किया गया');
                        return (
                          <div key={job.id} className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-3.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EBF4FF] text-[#007AFF] border border-[#CBE2FF]">{t('BOOKING', 'बुकिंग')}</span>
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeCls}`}>{badgeLabel}</span>
                                </div>
                                <h4 className="font-heading font-bold text-sm sm:text-base text-[#1C1C1E] break-words">{job.serviceName || 'Service Booking'}</h4>
                                <div className="text-xs text-slate-500 font-mono mt-0.5">#{job.requestNumber || job.bookingId}</div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="tabular-nums font-bold text-lg text-[#1C1C1E]">{job.quotePrice == null ? '—' : '₹' + Number(job.quotePrice).toLocaleString('en-IN')}</div>
                                <div className="text-[10px] text-[#6E6E73]">{t('Booking', 'बुकिंग')}</div>
                              </div>
                            </div>
                            <div className="space-y-1.5 text-xs text-slate-700">
                              <div className="flex items-center gap-2"><User className="w-3.5 h-3.5 text-slate-400 shrink-0" /><span className="truncate">{job.customerName || 'Customer'}</span></div>
                              <div className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" /><span className="truncate">{job.addressline || 'Address to be confirmed'}</span></div>
                              <div className="flex items-center gap-2"><Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" /><span>{[job.preferredDate, job.preferredTime].filter(Boolean).join(' • ') || 'TBD'}</span></div>
                            </div>
                            <div className="pt-3 border-t border-slate-100 space-y-2">
                              <div className="grid grid-cols-2 gap-2">
                                {job.customerPhone ? (
                                  <a href={`tel:${job.customerPhone}`} className="py-2 rounded-xl bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-bold flex items-center justify-center gap-1.5"><Phone className="w-3.5 h-3.5" /><span>{t('Call', 'कॉल')}</span></a>
                                ) : (
                                  <button type="button" onClick={() => setActiveTab('support')} className="py-2 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center justify-center gap-1.5"><MessageCircle className="w-3.5 h-3.5" /><span>{t('Support', 'सपोर्ट')}</span></button>
                                )}
                                {job.sitePinAvailable && job.status !== 'COMPLETED' ? (
                            <button type="button" onClick={() => openJobPin(job)}
                              className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 text-xs font-bold text-blue-700 flex items-center justify-center gap-1.5">
                              <MapPin className="w-4 h-4" />{t('Open GPS pin', 'जीपीएस पिन खोलें')}
                            </button>
                          ) : null}
                              </div>
                              {st === 'ASSIGNED' && job.bookingId && (
                                <button type="button" disabled={jobActionBusyId === job.bookingId} onClick={() => handleStartDirectBookingWork(job.bookingId)} className="w-full py-2.5 rounded-xl bg-[#1C1C1E] hover:bg-black disabled:opacity-60 text-white text-xs font-bold">{jobActionBusyId === job.bookingId ? t('Starting...', 'शुरू हो रहा है...') : t('Start Work', 'काम शुरू करें')}</button>
                              )}
                              {st === 'IN_PROGRESS' && job.bookingId && (
                                otpJobId === job.bookingId ? (
                                  <div className="p-3 rounded-xl bg-[#F2F2F7] border border-slate-200 space-y-2 overflow-hidden">
                                    <div className="text-[11px] font-bold text-[#1C1C1E]">{t('Enter 4-digit Completion OTP from customer', 'ग्राहक से मिला 4 अंकों का OTP दर्ज करें')}</div>
                                    <div className="flex items-center gap-2">
                                      <input type="text" inputMode="numeric" maxLength={4} value={completionOtpInput} onChange={(e) => setCompletionOtpInput(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="0000" className="flex-1 min-w-0 w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-center font-mono text-sm font-bold tracking-widest text-[#1C1C1E] focus:outline-none focus:ring-2 focus:ring-[#007AFF]" />
                                      <button type="button" disabled={jobActionBusyId === job.bookingId} onClick={() => handleVerifyCompletionOtp(job.bookingId)} className="shrink-0 whitespace-nowrap px-3.5 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] disabled:opacity-60 text-white text-xs font-bold">{jobActionBusyId === job.bookingId ? '...' : t('Verify', 'सत्यापित')}</button>
                                    </div>
                                    <button type="button" onClick={() => { setOtpJobId(null); setCompletionOtpInput(''); }} className="text-[11px] font-semibold text-slate-500">{t('Cancel', 'रद्द करें')}</button>
                                  </div>
                                ) : (
                                  <button type="button" onClick={() => { setOtpJobId(job.bookingId); setCompletionOtpInput(''); }} className="w-full py-2.5 rounded-xl bg-[#1C1C1E] hover:bg-black text-white text-xs font-bold">{t('Complete Job (Enter OTP)', 'काम पूरा करें (OTP दर्ज करें)')}</button>
                                )
                              )}
                              {st === 'COMPLETED' && (
                                <div className="w-full py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold text-center">✓ {t('Work Completed & OTP Verified', 'काम पूरा और OTP सत्यापित')}</div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {showInspections && (
                <div className="space-y-5">
              <AdminQuotationDispatchesBlock
                dispatches={empanelmentDispatches}
                onOpenRespondModal={handleOpenDispatchQuote}
                onMarkStatus={handleMarkDispatchStatus}
                t={t}
              />

              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex items-center justify-between gap-3">
                <h2 className="font-heading font-semibold text-base text-slate-800">{t('Customer Requests', 'ग्राहक अनुरोध')}</h2>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-6">
                {vendorRequests.map(req => {
                  const alreadyQuoted = req.hasQuoted || !!req.myQuote || vendorQuotes.some(q => q.requestId === req.id);
                  const media = Array.isArray(req.mediaUrl) ? req.mediaUrl : (req.mediaUrl ? [req.mediaUrl] : []);
                  return (
                    <div key={req.id} className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4">
                      <div className="space-y-3.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-sm sm:text-base text-brand-600 tracking-wide">{req.requestNumber}</span>
                            <span className={`px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider ${req.urgency === 'HIGH' ? 'bg-blue-50 text-blue-600 border border-blue-200' : 'bg-slate-100 text-slate-600 border border-slate-200'}`}>
                              {req.urgency || 'NORMAL'}
                            </span>
                            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getStatusColor(req.status)}`}>{req.status}</span>
                          </div>
                          {alreadyQuoted && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-success-100 text-success-700 border border-success-200">
                              Quoted
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="font-heading font-bold text-base sm:text-lg text-slate-900 tracking-tight">{req.servicecode}</h3>
                          {req.subServiceCode && <p className="text-xs sm:text-sm font-semibold text-brand-600 mt-0.5">{req.subServiceCode}</p>}
                        </div>

                        <div className="p-3.5 sm:p-4 bg-slate-50/90 rounded-xl text-sm text-slate-700 leading-relaxed border border-slate-200 font-normal">
                          <span className="font-bold text-slate-900">Details:</span> {req.issueDescription}
                        </div>

                        {media.length > 0 ? (
                          <div className="space-y-1.5">
                            <div className="text-xs font-semibold text-slate-500 flex items-center justify-between">
                              <span>Site Photos & Videos ({media.length}):</span>
                              <span className="text-[11px] text-brand-600 font-medium">Tap to view</span>
                            </div>
                            <div className="flex gap-2.5 overflow-x-auto pb-1.5 no-scrollbar">
                              {media.map((itemUrl, i) => {
                                const isVid = isVideoMedia(itemUrl);
                                return (
                                  <div
                                    key={i}
                                    onClick={() => handleOpenPhotos(media, i, `${req.requestNumber ? `${req.requestNumber} ` : ''}Site Evidence`)}
                                    className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden border-2 border-slate-200 cursor-pointer relative group shrink-0 hover:border-brand-500 hover:shadow-md transition-all"
                                  >
                                    {isVid ? (
                                      <div className="w-full h-full bg-slate-900 flex flex-col items-center justify-center text-white">
                                        <Video className="w-6 h-6 text-primary-400 group-hover:scale-110 transition-transform" />
                                        <span className="text-[9px] font-bold mt-1">Video</span>
                                      </div>
                                    ) : (
                                      <img
                                        src={itemUrl}
                                        alt="Damage evidence"
                                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                                        onError={(e) => { e.target.src = 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=300&q=80'; }}
                                      />
                                    )}
                                    <span className="absolute bottom-0 inset-x-0 bg-slate-900/75 backdrop-blur-xs text-white text-[9.5px] font-semibold text-center py-0.5">
                                      {isVid ? 'Play Video' : `Photo #${i + 1}`}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ) : (
                          <div className="p-3 bg-slate-50/50 rounded-lg border border-dashed border-slate-200 text-xs sm:text-sm text-slate-400">No site photos uploaded</div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm pt-3 border-t border-slate-100 text-slate-600">
                          <div className="flex items-center gap-2"><Home className="w-4 h-4 text-slate-400 shrink-0" /><span className="font-medium text-slate-700">{req.propertyType || 'Property'}</span></div>
                          <div className="flex items-center gap-2"><Maximize className="w-4 h-4 text-slate-400 shrink-0" /><span className="font-bold text-slate-800">{req.propertySize || '—'} Sq Ft</span></div>
                          <div className="flex items-center gap-2"><Calendar className="w-4 h-4 text-slate-400 shrink-0" /><span className="font-medium text-slate-700">{req.preferredDate || 'Flexible'}</span></div>
                        </div>
                      </div>

                      <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
                        {!alreadyQuoted ? (
                          <div className="flex items-center gap-2 w-full">
                            <button
                              onClick={() => handleStartBuildingQuote(req)}
                              className="flex-1 py-2.5 px-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5"
                            >
                              <Calculator className="w-3.5 h-3.5" /> {b("Build BOQ Quote")}
                            </button>
                            <button
                              onClick={() => handleOpenQuote(req)}
                              className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-all flex items-center justify-center gap-1"
                              title="Quick Lump-Sum Quotation"
                            >
                              Quick
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between w-full">
                            <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Quote: ₹{(req.myQuote?.quotePrice || vendorQuotes.find(q => q.requestId === req.id)?.quotePrice || 0).toLocaleString('en-IN')}
                            </span>
                            <button
                              onClick={() => setActiveTab('quotes')}
                              className="text-xs text-brand-600 hover:underline font-semibold"
                            >
                              View in Quotes →
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                {vendorRequests.length === 0 && (
                  <div className="col-span-full py-16 text-center">
                    <ClipboardList className="w-10 h-10 mx-auto text-slate-300 mb-4" />
                    <p className="font-semibold text-sm text-slate-600">No customer requests yet</p>
                    <p className="text-xs text-slate-400 mt-1">Customer requests assigned to your area will appear here.</p>
                  </div>
                )}
              </div>
                </div>
              )}
            </div>
          );
          })()}


          {/* BUILD QUOTATION (BOQ) TAB */}
          {isVendorApproved && activeTab === 'builder' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* 1. Header & Mode Switcher */}
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold shrink-0">
                    <Calculator className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-heading font-bold text-base sm:text-lg text-slate-900">{b("Create Quotation")}</h2>
                      <button type="button" onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 bg-blue-50 text-blue-700 text-xs font-bold">
                        <Languages size={15} /> {t('हिंदी','English')}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl w-full md:w-auto">
                  <button
                    type="button"
                    onClick={() => setBuilderMode('boq')}
                    className={`px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-all text-center ${
                      builderMode === 'boq'
                        ? 'bg-white text-slate-900 shadow-xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {b("Itemized BOQ")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBuilderMode('lumpsum')}
                    className={`px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-all text-center ${
                      builderMode === 'lumpsum'
                        ? 'bg-white text-slate-900 shadow-xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {b("Lump-Sum")}
                  </button>
                </div>
              </div>

              {/* 2. Step 1: Select Service Request */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-brand-600 text-white text-xs font-bold flex items-center justify-center">1</span>
                    <h3 className="font-heading font-bold text-sm text-slate-900">{b("Select a Request")}</h3>
                  </div>
                  {builderRequestId && (
                    <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200 flex items-center gap-1">
                      <Check className="w-3 h-3" /> Request Selected
                    </span>
                  )}
                </div>

                {selectedBuilderRequest ? (
                  <div className="p-4 rounded-xl bg-slate-50 border border-brand-200 relative">
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-sm text-brand-600">{selectedBuilderRequest.requestNumber}</span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-brand-100 text-brand-800">
                            {selectedBuilderRequest.servicecode}
                          </span>
                          {selectedBuilderRequest.subServiceCode && (
                            <span className="text-xs text-slate-600 font-medium">({selectedBuilderRequest.subServiceCode})</span>
                          )}
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getStatusColor(selectedBuilderRequest.status)}`}>
                            {selectedBuilderRequest.status}
                          </span>
                          {selectedBuilderRequest.urgency === 'HIGH' && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700">{b("Urgent")}</span>
                          )}
                        </div>

                        <p className="text-xs sm:text-sm text-slate-700 font-normal leading-relaxed">
                          <strong className="text-slate-900">Requirement:</strong> {selectedBuilderRequest.issueDescription}
                        </p>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-slate-600 pt-2 border-t border-slate-200/80">
                          <div>
                            <span className="text-slate-400 block text-[10px] uppercase">{b("Property")}</span>
                            <span className="font-medium text-slate-800">{selectedBuilderRequest.propertyType || 'Villa/Flat'}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px] uppercase">{b("Area Size")}</span>
                            <span className="font-medium text-slate-800">{selectedBuilderRequest.propertySize || '150'} Sq Ft</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px] uppercase">{b("Location")}</span>
                            <span className="font-medium text-slate-800">{selectedBuilderRequest.location || selectedBuilderRequest.addressline || 'Local City'}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px] uppercase">{b("Preferred Date")}</span>
                            <span className="font-medium text-slate-800">{selectedBuilderRequest.preferredDate || 'Flexible'}</span>
                          </div>
                        </div>

                        {selectedBuilderRequest.mediaUrl && (Array.isArray(selectedBuilderRequest.mediaUrl) ? selectedBuilderRequest.mediaUrl : [selectedBuilderRequest.mediaUrl]).filter(Boolean).length > 0 && (
                          <div className="pt-2">
                            <span className="text-[11px] font-semibold text-slate-500 block mb-1">{b("Inspection Photos:")}</span>
                            <div className="flex gap-2 overflow-x-auto pb-1">
                              {(Array.isArray(selectedBuilderRequest.mediaUrl) ? selectedBuilderRequest.mediaUrl : [selectedBuilderRequest.mediaUrl]).filter(Boolean).map((img, i) => {
                                const mediaList = (Array.isArray(selectedBuilderRequest.mediaUrl) ? selectedBuilderRequest.mediaUrl : [selectedBuilderRequest.mediaUrl]).filter(Boolean);
                                return (
                                  <div
                                    key={i}
                                    onClick={() => handleOpenPhotos(
                                      mediaList,
                                      i,
                                      `${selectedBuilderRequest.requestNumber ? `${selectedBuilderRequest.requestNumber} ` : ''}Site Evidence`
                                    )}
                                    className="w-16 h-16 rounded-lg overflow-hidden border border-slate-200 cursor-pointer hover:border-brand-500 shrink-0 relative bg-slate-100"
                                  >
                                    {isVideoMedia(img) ? (
                                      <div className="w-full h-full bg-slate-900 flex flex-col items-center justify-center text-white">
                                        <Video className="w-5 h-5 text-brand-400" />
                                        <span className="text-[9px] font-bold mt-0.5">{b("Video")}</span>
                                      </div>
                                    ) : (
                                      <img
                                        src={img}
                                        alt="Damage inspection"
                                        className="w-full h-full object-cover"
                                        onError={(e) => { e.target.src = 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=300&q=80'; }}
                                      />
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setBuilderRequestId('')}
                          className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-all"
                        >
                          {b("Change Request")}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-500">
                      {b("Select a request below to prepare your quotation:")}
                    </p>
                    {vendorRequests.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-80 overflow-y-auto pr-1">
                        {vendorRequests.map(r => {
                          const isQuoted = r.hasQuoted || vendorQuotes.some(q => q.requestId === r.id);
                          return (
                            <div
                              key={r.id}
                              onClick={() => handleStartBuildingQuote(r)}
                              className="p-3.5 rounded-xl border border-slate-200 hover:border-brand-500 hover:shadow-sm cursor-pointer transition-all bg-white flex flex-col justify-between space-y-2 group"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-mono font-bold text-xs text-brand-600">{r.requestNumber}</span>
                                {isQuoted ? (
                                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">{b("Quoted")}</span>
                                ) : (
                                  <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">{b("Select →")}</span>
                                )}
                              </div>
                              <div>
                                <h4 className="font-bold text-xs text-slate-900 group-hover:text-brand-600 transition-colors line-clamp-1">{r.servicecode}</h4>
                                <p className="text-[11px] text-slate-500 line-clamp-2 mt-1">{r.issueDescription || 'Repair inspection'}</p>
                              </div>
                              <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-100">
                                <span>{r.propertySize ? `${r.propertySize} Sq Ft` : (r.propertyType || 'Villa')}</span>
                                <span className="text-slate-600 font-medium">{r.location || r.city || 'Local'}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="p-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300">
                        <ClipboardList className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                        <p className="text-xs text-slate-600 font-medium">{b("No open customer requests currently available in your hub.")}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">{b("As soon as customers book inspections or Super Admin shares requests, they will appear here.")}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 3. Step 2: Line Items & BOQ Specification */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-brand-600 text-white text-xs font-bold flex items-center justify-center">2</span>
                    <h3 className="font-heading font-bold text-sm text-slate-900">
                      {builderMode === 'boq' ? b('Itemized Scope of Work & BOQ Line Items') : b('Quick Quotation Amount')}
                    </h3>
                  </div>

                  {builderMode === 'boq' && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] text-slate-400 font-medium mr-1">{b("Trade Presets:")}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setBuilderLineItems([
                            { item: 'Polymer Crack Injection Grouting', qty: 10, unit: 'Nos', rate: 450 },
                            { item: 'Elastomeric Waterproof Coating (2 Coats)', qty: 250, unit: 'Sq Ft', rate: 65 },
                            { item: 'Fibre Glass Mesh Reinforcement', qty: 250, unit: 'Sq Ft', rate: 20 },
                            { item: 'Surface Cleaning, Grinding & Debris Disposal', qty: 1, unit: 'Lump Sum', rate: 2500 }
                          ]);
                        }}
                        className="px-2.5 py-1 text-[10px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-all"
                      >
                        {b("Waterproofing")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBuilderLineItems([
                            { item: 'Wall Scraping, Primer & Double Putty', qty: 300, unit: 'Sq Ft', rate: 22 },
                            { item: 'Premium Weather-Shield Emulsion (2 Coats)', qty: 300, unit: 'Sq Ft', rate: 38 },
                            { item: 'Scaffolding, Masking & Final Cleanup', qty: 1, unit: 'Lump Sum', rate: 2000 }
                          ]);
                        }}
                        className="px-2.5 py-1 text-[10px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-all"
                      >
                        {b("Painting")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBuilderLineItems([
                            { item: 'Structural Brick Masonry & Plastering', qty: 150, unit: 'Sq Ft', rate: 75 },
                            { item: 'Cement & High-Strength Concrete Mix', qty: 1, unit: 'Lump Sum', rate: 3500 },
                            { item: 'Skilled Mason Labour & Material Handling', qty: 1, unit: 'Lump Sum', rate: 4000 }
                          ]);
                        }}
                        className="px-2.5 py-1 text-[10px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-all"
                      >
                        {b("Civil / Masonry")}
                      </button>
                    </div>
                  )}
                </div>

                {builderMode === 'boq' ? (
                  <div className="space-y-3">
                    {/* Mobile Stacked BOQ Item Cards (< md) */}
                    <div className="md:hidden space-y-3">
                      {builderLineItems.map((li, idx) => {
                        const lineTotal = (parseFloat(li.qty) || 0) * (parseFloat(li.rate) || 0);
                        return (
                          <div key={idx} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500">
                                {t('Scope Item','मद')} #{idx + 1}
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-black text-slate-900">
                                  ₹{lineTotal.toLocaleString('en-IN')}
                                </span>
                                {builderLineItems.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveLineItem(idx)}
                                    className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                    title="Remove Line Item"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                                {b("Description")}
                              </label>
                              <input
                                type="text"
                                value={itemLabel(li)}
                                onChange={(e) => handleUpdateLineItem(idx, 'item', e.target.value)}
                                placeholder={b("e.g. 2 Coats Elastomeric Coating")}
                                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl text-slate-900 font-medium focus:outline-none focus:ring-1 focus:ring-[#007AFF]"
                              />
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">{b("Qty")}</label>
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  min="0"
                                  value={li.qty}
                                  onChange={(e) => handleUpdateLineItem(idx, 'qty', e.target.value)}
                                  className="w-full px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-xl text-slate-900 font-semibold focus:outline-none focus:ring-1 focus:ring-[#007AFF]"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">{b("Unit")}</label>
                                <select
                                  value={li.unit}
                                  onChange={(e) => handleUpdateLineItem(idx, 'unit', e.target.value)}
                                  className="w-full px-2 py-2 text-xs bg-white border border-slate-200 rounded-xl text-slate-900 font-semibold focus:outline-none focus:ring-1 focus:ring-[#007AFF]"
                                >
                                  <option value="Sq Ft">{b("Sq Ft")}</option>
                                  <option value="Rft">{b("Running Ft")}</option>
                                  <option value="Lump Sum">{b("Lump Sum")}</option>
                                  <option value="Nos">{b("Nos / Units")}</option>
                                  <option value="Hours">{b("Hours")}</option>
                                  <option value="Days">{b("Days")}</option>
                                  <option value="Bags">{b("Bags")}</option>
                                  <option value="Ltrs">{b("Ltrs")}</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">{b("Rate (₹)")}</label>
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  min="0"
                                  value={li.rate}
                                  onChange={(e) => handleUpdateLineItem(idx, 'rate', e.target.value)}
                                  className="w-full px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-xl text-slate-900 font-semibold focus:outline-none focus:ring-1 focus:ring-[#007AFF]"
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop BOQ Table (md+) */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
                            <th className="py-2.5 px-3 font-semibold text-slate-700">{b("Scope Item / Description")}</th>
                            <th className="py-2.5 px-3 font-semibold text-slate-700 w-24">{b("Qty")}</th>
                            <th className="py-2.5 px-3 font-semibold text-slate-700 w-28">{b("Unit")}</th>
                            <th className="py-2.5 px-3 font-semibold text-slate-700 w-28">{b("Rate (₹)")}</th>
                            <th className="py-2.5 px-3 font-semibold text-slate-700 text-right w-28">{b("Total (₹)")}</th>
                            <th className="py-2.5 px-2 w-10 text-center"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {builderLineItems.map((li, idx) => {
                            const lineTotal = (parseFloat(li.qty) || 0) * (parseFloat(li.rate) || 0);
                            return (
                              <tr key={idx} className="hover:bg-slate-50/50">
                                <td className="py-2 px-3">
                                  <input
                                    type="text"
                                    value={itemLabel(li)}
                                    onChange={(e) => handleUpdateLineItem(idx, 'item', e.target.value)}
                                    placeholder={b("e.g. 2 Coats Elastomeric Coating")}
                                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-500"
                                  />
                                </td>
                                <td className="py-2 px-3">
                                  <input
                                    type="number"
                                    min="0"
                                    value={li.qty}
                                    onChange={(e) => handleUpdateLineItem(idx, 'qty', e.target.value)}
                                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-500"
                                  />
                                </td>
                                <td className="py-2 px-3">
                                  <select
                                    value={li.unit}
                                    onChange={(e) => handleUpdateLineItem(idx, 'unit', e.target.value)}
                                    className="w-full px-2 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-500"
                                  >
                                    <option value="Sq Ft">{b("Sq Ft")}</option>
                                    <option value="Rft">{b("Running Ft")}</option>
                                    <option value="Lump Sum">{b("Lump Sum")}</option>
                                    <option value="Nos">{b("Nos / Units")}</option>
                                    <option value="Hours">{b("Hours")}</option>
                                    <option value="Days">{b("Days")}</option>
                                    <option value="Bags">{b("Bags")}</option>
                                    <option value="Ltrs">{b("Ltrs")}</option>
                                  </select>
                                </td>
                                <td className="py-2 px-3">
                                  <input
                                    type="number"
                                    min="0"
                                    value={li.rate}
                                    onChange={(e) => handleUpdateLineItem(idx, 'rate', e.target.value)}
                                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-500"
                                  />
                                </td>
                                <td className="py-2 px-3 text-right font-mono font-bold text-slate-800">
                                  ₹{lineTotal.toLocaleString('en-IN')}
                                </td>
                                <td className="py-2 px-2 text-center">
                                  {builderLineItems.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveLineItem(idx)}
                                      className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                      title="Remove Line Item"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={handleAddLineItem}
                        className="w-full sm:w-auto px-3.5 py-2.5 sm:py-1.5 text-xs font-bold text-[#007AFF] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-xl transition-all inline-flex items-center justify-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" /> {b("Add Scope Item")}
                      </button>
                      <div className="flex items-center justify-between sm:justify-end gap-2 text-xs text-slate-600 bg-slate-50 sm:bg-transparent px-3 py-2 sm:p-0 rounded-xl">
                        <span>{b("Line Items Subtotal:")}</span>
                        <strong className="font-mono text-sm text-slate-950">₹{builderLineItemsTotal.toLocaleString('en-IN')}</strong>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 max-w-md space-y-3">
                    <label className="block text-xs font-semibold text-slate-700">
                      Total Quotation Price (₹) <span className="text-blue-500">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-sm">₹</span>
                      <input
                        type="number"
                        min="1"
                        value={builderCustomPrice}
                        onChange={(e) => setBuilderCustomPrice(e.target.value)}
                        placeholder={b("e.g. 12500")}
                        className="w-full pl-8 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                      />
                    </div>
                    <p className="text-[11px] text-slate-400">{b("Enter your total lump-sum price for this job.")}</p>
                  </div>
                )}
              </div>

              {/* 4. Step 3: Terms, Taxes & Timeline */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
                  <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                    <span className="w-6 h-6 rounded-full bg-brand-600 text-white text-xs font-bold flex items-center justify-center">3</span>
                    <h3 className="font-heading font-bold text-sm text-slate-900">{b("Execution Timeline & Warranty")}</h3>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {b("Estimated Completion Timeline")}
                      </label>
                      <select
                        value={builderTimeline}
                        onChange={(e) => setBuilderTimeline(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-500"
                      >
                        <option value="1-2 Working Days">{b("1-2 Working Days (Express)")}</option>
                        <option value="3-5 Working Days">{b("3-5 Working Days (Standard)")}</option>
                        <option value="1 Week">{b("1 Week")}</option>
                        <option value="1-2 Weeks">{b("1-2 Weeks")}</option>
                        <option value="2-3 Weeks">{b("2-3 Weeks")}</option>
                        <option value="1 Month">{b("1 Month (Major Structural)")}</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                          <span>{b("Warranty / Guarantee")}</span>
                          <span className="text-[10px] font-normal text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">{b("Optional")}</span>
                        </label>
                        {builderWarranty && (
                          <button
                            type="button"
                            onClick={() => setBuilderWarranty('')}
                            className="text-[10px] font-bold text-blue-600 hover:underline"
                          >
                            {b("Remove")}
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        value={b(builderWarranty)}
                        onChange={(e) => setBuilderWarranty(e.target.value)}
                        placeholder={b("Optional: e.g. 1 Year Leakproof Guarantee (leave blank if none)")}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-500"
                      />
                      <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                        <span className="text-[10px] text-slate-400 font-medium">{b("Quick options:")}</span>
                        {[
                          'No Warranty',
                          '6 Months Guarantee',
                          '1 Year Warranty',
                          '3 Years Warranty',
                          '5 Years Guarantee'
                        ].map(preset => (
                          <button
                            key={b(preset)}
                            type="button"
                            onClick={() => setBuilderWarranty(preset === 'No Warranty' ? '' : preset)}
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold border transition-all ${
                              (preset === 'No Warranty' && !builderWarranty) || builderWarranty === preset
                                ? 'bg-brand-50 border-brand-300 text-brand-700 font-bold'
                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {b("Applicable Tax / GST")}
                      </label>
                      <select
                        value={builderGstRate}
                        onChange={(e) => setBuilderGstRate(parseInt(e.target.value) || 0)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-500"
                      >
                        <option value={18}>{b("18% GST (Standard)")}</option>
                        <option value={12}>{b("12% GST")}</option>
                        <option value={5}>{b("5% GST")}</option>
                        <option value={0}>{b("0% GST / Exempt")}</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
                  <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                    <span className="w-6 h-6 rounded-full bg-brand-600 text-white text-xs font-bold flex items-center justify-center">4</span>
                    <h3 className="font-heading font-bold text-sm text-slate-900">{b("Technical Approach & Remarks")}</h3>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {b("Work Details & Notes")}
                    </label>
                    <textarea
                      rows={5}
                      value={builderNotes}
                      onChange={(e) => setBuilderNotes(e.target.value)}
                      placeholder={b("e.g. Material brand, surface preparation, and work timeline.")}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-500 leading-relaxed font-normal"
                    />
                  </div>
                </div>
              </div>

              {/* 5. Summary & Submission Card */}
              <div className="bg-[#007AFF] text-white p-5 sm:p-6 rounded-3xl shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="space-y-1">
                  <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">{b("Total Quotation")}</span>
                  <div className="flex items-baseline gap-2.5 flex-wrap">
                    <span className="text-2xl sm:text-3xl font-mono font-bold tracking-tight">₹{builderGrandTotal.toLocaleString('en-IN')}</span>
                    {builderGstRate > 0 && (
                      <span className="text-xs text-slate-300">
                        (₹{effectiveBuilderSubtotal.toLocaleString('en-IN')} + ₹{builderTaxAmount.toLocaleString('en-IN')} GST)
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-300 flex-wrap pt-1">
                    <span>{t('Timeline','अवधि')}: <strong>{b(builderTimeline)}</strong></span>
                    <span>•</span>
                    <span>
                      {t('Warranty','वारंटी')}: {builderWarranty ? (
                        <strong className="text-emerald-300">{b(builderWarranty)}</strong>
                      ) : (
                        <span className="text-slate-400 font-normal">{b("None (Optional)")}</span>
                      )}
                    </span>
                    <span>•</span>
                    <span>{t('Vendor','विक्रेता')}: <strong>{vendorProfile.businessName || vendorProfile.name}</strong></span>
                  </div>
                </div>

                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setBuilderRequestId('');
                      setBuilderCustomPrice('');
                      setBuilderNotes('');
                    }}
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-200 hover:text-white bg-white/10 hover:bg-white/20 transition-all text-center"
                  >
                    {b("Reset")}
                  </button>
                  <button
                    type="button"
                    disabled={isSubmittingBuilderQuote || !builderRequestId || builderGrandTotal <= 0}
                    onClick={handleSubmitBuilderQuote}
                    className="px-6 py-3 rounded-xl text-xs font-bold text-white bg-[#007AFF] hover:bg-[#005DC5] shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
                  >
                    {isSubmittingBuilderQuote ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>{b("Submitting Quotation...")}</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>{b("Submit Quotation")}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* QUOTATIONS TAB (Unified View: Customer/BOQ Bids + Admin Dispatches + Procurement RFQs) */}
          {isVendorApproved && activeTab === 'quotes' && (
            <div className="space-y-5">
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-heading font-bold text-base text-slate-900">{t('My Quotations', 'मेरे कोटेशन')}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {t('Track your customer quotes, direct requests, and material or labor RFQs.', 'ग्राहक कोटेशन, सीधे अनुरोध और सामग्री/लेबर RFQ यहाँ देखें।')}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => { fetchVendorQuotes(); fetchEmpanelmentDispatches(); fetchVendorRFQs(); }}
                    className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{t('Refresh', 'रिफ्रेश')}</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('builder')}
                    className="px-4 py-2 bg-[#007AFF] hover:bg-[#005DC5] text-white text-xs font-bold rounded-xl transition-all inline-flex items-center gap-1.5 shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" /> {t('Create Quotation', 'नया कोटेशन बनाएं')}
                  </button>
                </div>
              </div>

              {/* 3-Stream Quotation Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{t('Customer Quotes', 'ग्राहक कोटेशन')}</p>
                    <p className="text-2xl font-black text-slate-950 mt-0.5">{vendorQuotes.length}</p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#007AFF] flex items-center justify-center">
                    <Receipt className="w-5 h-5" />
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{t('Direct Requests', 'सीधे अनुरोध')}</p>
                    <p className="text-2xl font-black text-slate-950 mt-0.5">{empanelmentDispatches.length}</p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#007AFF] flex items-center justify-center">
                    <ClipboardList className="w-5 h-5" />
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{t('Material & Labor RFQs', 'खरीद RFQ बोलियाँ')}</p>
                    <p className="text-2xl font-black text-slate-950 mt-0.5">{vendorRFQs.length}</p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                    <Package className="w-5 h-5" />
                  </div>
                </div>
              </div>

              {/* 1. Customer & BOQ Quotations */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                  <h3 className="font-bold text-xs uppercase tracking-wider text-slate-700">
                    {t('1. Customer Quotes', '1. ग्राहक कोटेशन')} ({vendorQuotes.length})
                  </h3>
                </div>
                {/* Mobile Stacked Quote Cards (< md) */}
                <div className="md:hidden divide-y divide-slate-100">
                  {vendorQuotes.length === 0 ? (
                    <div className="py-10 px-4 text-center text-slate-400">
                      <Receipt className="w-7 h-7 mx-auto text-slate-300 mb-2" />
                      <p className="font-semibold text-sm text-slate-600">{t('No customer quotes yet', 'अभी कोई ग्राहक कोटेशन नहीं')}</p>
                      <p className="text-xs text-slate-400 mt-0.5">{t('Open Requests to send your first quote.', 'कोटेशन अनुरोध टैब से अपना पहला कोटेशन भेजें।')}</p>
                    </div>
                  ) : (
                    vendorQuotes.map((q) => (
                      <div key={q.id} className="p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-[#007AFF]">{q.requestNumber || q.requestId}</span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getStatusColor(q.status)}`}>{q.status}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-slate-900 truncate">{q.serviceName || 'Repair Service'}</p>
                            <p className="text-xs text-slate-500 truncate">{q.customerName || 'Customer'} • {q.estimatedTimeline || '1-2 Days'}</p>
                            {q.notes && <p className="text-[11px] text-slate-400 truncate mt-0.5">{q.notes}</p>}
                          </div>
                          <span className="font-mono font-black text-sm text-slate-950 shrink-0">
                            ₹{(q.quotePrice || 0).toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Desktop Table (md+) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200">
                        <th className="py-3 px-4 font-semibold text-slate-700">Request #</th>
                        <th className="py-3 px-4 font-semibold text-slate-700">Customer</th>
                        <th className="py-3 px-4 font-semibold text-slate-700">Service</th>
                        <th className="py-3 px-4 font-semibold text-slate-700 text-right">Your Quote (₹)</th>
                        <th className="py-3 px-4 font-semibold text-slate-700">Timeline</th>
                        <th className="py-3 px-4 font-semibold text-slate-700 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {vendorQuotes.length === 0 ? (
                        <tr>
                          <td colSpan="6" className="py-10 text-center text-slate-400">
                            <Receipt className="w-7 h-7 mx-auto text-slate-300 mb-2" />
                            <p className="font-semibold text-sm text-slate-600">{t('No customer quotes yet', 'अभी कोई कोटेशन नहीं भेजा गया')}</p>
                            <p className="text-xs text-slate-400">{t('Open Requests to send your first quote.', 'कोटेशन अनुरोध में जाकर कोटेशन भेजें।')}</p>
                          </td>
                        </tr>
                      ) : (
                        vendorQuotes.map(q => (
                          <tr key={q.id} className="hover:bg-slate-50/80 transition-all">
                            <td className="py-3.5 px-4 font-mono font-bold text-slate-800">{q.requestNumber || q.requestId}</td>
                            <td className="py-3.5 px-4 font-medium text-slate-900">{q.customerName || 'Customer'}</td>
                            <td className="py-3.5 px-4 text-slate-700">
                              <div>{q.serviceName || 'Repair Service'}</div>
                              {q.notes && <div className="text-[11px] text-slate-400 truncate max-w-xs">{q.notes}</div>}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-right">
                              <span className={`font-bold ${q.status === 'ASSIGNED' ? 'text-success-700' : 'text-brand-700'}`}>
                                ₹{(q.quotePrice || 0).toLocaleString('en-IN')}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-slate-600">{q.estimatedTimeline || '1-2 Days'}</td>
                            <td className="py-3.5 px-4 text-right">
                              <span className={`px-2.5 py-0.5 rounded text-[9.5px] font-bold border ${getStatusColor(q.status)}`}>{q.status}</span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 2. Admin Work Dispatches & Quotations */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                  <h3 className="font-bold text-xs uppercase tracking-wider text-slate-700">
                    {t('2. Direct Requests', '2. सीधे कार्य अनुरोध')} ({empanelmentDispatches.length})
                  </h3>
                </div>
                {empanelmentDispatches.length === 0 ? (
                  <div className="py-8 px-4 text-center text-xs text-slate-400">
                    {t('No direct requests received yet.', 'अभी कोई सीधा कार्य अनुरोध नहीं आया है।')}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {empanelmentDispatches.map((disp) => (
                      <div key={disp.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#007AFF]">{disp.requirementCode || disp.id}</span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getStatusColor(disp.status)}`}>
                              {disp.status || 'ASSIGNED'}
                            </span>
                            {disp.workCategory && (
                              <span className="text-[11px] font-semibold text-slate-500">{disp.workCategory}</span>
                            )}
                          </div>
                          <p className="font-bold text-sm text-slate-900">{disp.title || disp.requirementTitle || 'Project Requirement'}</p>
                          <p className="text-xs text-slate-500">
                            {[disp.location || disp.city, disp.notes].filter(Boolean).join(' • ') || 'Sent from Hindustan Projects Desk'}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0 justify-between sm:justify-end">
                          <div className="text-right">
                            <p className="text-[10px] uppercase font-bold text-slate-400">{t('Quoted / Budget', 'कोटेशन / बजट')}</p>
                            <p className="font-mono font-black text-sm text-slate-950">
                              {disp.budgetAmount ? `₹${Number(disp.budgetAmount).toLocaleString('en-IN')}` : '—'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOpenDispatchQuote(disp)}
                            className="px-3.5 py-2 rounded-xl bg-[#007AFF] hover:bg-slate-900 text-white text-xs font-bold transition-colors"
                          >
                            {disp.status === 'QUOTED' ? t('Update Quote', 'कोटेशन बदलें') : t('Submit Quote', 'कोटेशन भेजें')}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. Material & Labor Procurement RFQs */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                  <h3 className="font-bold text-xs uppercase tracking-wider text-slate-700">
                    {t('3. Material & Labor RFQs', '3. सामग्री और श्रम के दर अनुरोध')} ({vendorRFQs.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('rfqs')}
                    className="text-xs font-bold text-[#007AFF] hover:underline"
                  >
                    {t('View All RFQs →', 'सभी दर अनुरोध देखें →')}
                  </button>
                </div>
                {vendorRFQs.length === 0 && inboxError ? null : vendorRFQs.length === 0 ? (
                  <div className="py-8 px-4 text-center text-xs text-slate-400">
                    {t('No material or labor RFQs received yet.', 'अभी कोई मटेरियल या लेबर RFQ प्राप्त नहीं हुआ है।')}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {vendorRFQs.map((rfq) => {
                      const isMat = rfq.type === 'MATERIAL';
                      const mat = rfq.materialRequirement;
                      const lab = rfq.laborRequirement;
                      return (
                        <div key={rfq.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-slate-800">{rfq.rfqNumber || rfq.id}</span>
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getStatusColor(rfq.status)}`}>
                                {b(['ACCEPTED','ASSIGNED'].includes(rfq.status) ? 'AWARDED' : rfq.status)}
                              </span>
                              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                {b(isMat ? 'MATERIAL' : 'LABOR')}
                              </span>
                            </div>
                            <p className="font-bold text-sm text-slate-900">
                              {isMat ? (b(mat?.materialName) || 'Material Requirement') : (b(lab?.laborType) || 'Labor Contract')}
                            </p>
                            <p className="text-xs text-slate-500">
                              {workQuantity(rfq, b) || t('Quantity not specified', 'मात्रा दर्ज नहीं')}
                              {isMat && mat?.specification && ' • ' + mat.specification}
                            </p>
                          </div>

                          <div className="flex items-center gap-3 shrink-0 justify-between sm:justify-end">
                            <div className="text-right">
                              <p className="text-[10px] uppercase font-bold text-slate-400">{t('Your Quote', 'आपकी बोली')}</p>
                              <p className="font-mono font-black text-sm text-slate-950">
                                {rfq.quotedPrice ? `₹${Number(rfq.quotedPrice).toLocaleString('en-IN')}` : t('Awaiting Quote', 'कोटेशन बकाया')}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setActiveTab('rfqs')}
                              className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-800"
                            >
                              {['SENT','VIEWED'].includes(rfq.status) ? t('Quote Now', 'कोटेशन दें') : t('View RFQ', 'RFQ देखें')}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PROCUREMENT RFQS TAB */}
          {isVendorApproved && activeTab === 'rfqs' && (
            <div className="space-y-5">
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="font-heading font-semibold text-base text-slate-800">{b("Material & Labor RFQs")}</h2>
                <button
                  onClick={fetchVendorRFQs}
                  className="px-3.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 transition-all inline-flex items-center gap-1.5 shadow-xs"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> {b("Refresh")}
                </button>
              </div>

              {vendorRFQs.length === 0 && inboxError ? null : vendorRFQs.length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200/80 p-12 text-center shadow-xs">
                  <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3 text-slate-400">
                    <Package className="w-6 h-6" />
                  </div>
                  <h3 className="font-bold text-slate-700 text-sm">{b("No RFQs right now")}</h3>
                  <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                    {b("Material or labor requirements matching your work category will appear here.")}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {vendorRFQs.map((rfq) => {
                    const isMaterial = rfq.type === 'MATERIAL';
                    const mat = rfq.materialRequirement;
                    const lab = rfq.laborRequirement;
                    const lead = mat?.requirementAnalysis?.lead || lab?.requirementAnalysis?.lead;
                    const isPending = ['SENT','VIEWED'].includes(rfq.status);

                    return (
                      <div
                        key={rfq.id}
                        className={`bg-white rounded-xl border transition-all p-5 shadow-xs flex flex-col justify-between ${
                          isPending ? 'border-amber-300 ring-1 ring-amber-200' : 'border-slate-200'
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  isMaterial ? 'bg-cyan-50 text-cyan-700 border border-cyan-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                }`}>
                                  {b(isMaterial ? 'MATERIAL' : 'LABOR')}
                                </span>
                                <span className="font-mono text-xs font-bold text-slate-800">{rfq.rfqNumber}</span>
                              </div>
                              <h3 className="font-bold text-sm text-slate-800 mt-1">
                                {isMaterial ? b(mat?.materialName) : b(lab?.laborType)}
                              </h3>
                              <p className="text-[11px] text-slate-500">
                                {b("Category:")} {b(isMaterial ? mat?.materialCategory : lab?.laborCategory)}
                              </p>
                            </div>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              ['ACCEPTED','ASSIGNED'].includes(rfq.status) ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' :
                              rfq.status === 'QUOTED' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                              'bg-amber-100 text-amber-800 border border-amber-300 animate-pulse'
                            }`}>
                              {b(['ACCEPTED','ASSIGNED'].includes(rfq.status) ? 'AWARDED' : rfq.status)}
                            </span>
                          </div>

                          <div className="bg-slate-50 rounded-lg p-3 text-xs space-y-1.5 border border-slate-100">
                            {isMaterial ? (
                              <>
                                <div className="flex justify-between gap-2">
                                  <span className="text-slate-500 shrink-0">{b("Requested Quantity:")}</span>
                                  <span className="font-bold text-slate-800 text-right">{mat?.quantity} {b(mat?.unit)}</span>
                                </div>
                                {mat?.specification && (
                                  <div className="flex justify-between gap-2">
                                    <span className="text-slate-500 shrink-0">{b("Specifications:")}</span>
                                    <span className="font-medium text-slate-700 text-right break-words">{mat?.specification}</span>
                                  </div>
                                )}
                              </>
                            ) : (
                              <>
                                <div className="flex justify-between gap-2">
                                  <span className="text-slate-500 shrink-0">{b("Required Workers:")}</span>
                                  <span className="font-bold text-slate-800 text-right">{lab?.numberOfWorkers} {b("workers")}</span>
                                </div>
                                <div className="flex justify-between gap-2">
                                  <span className="text-slate-500 shrink-0">{b("Duration:")}</span>
                                  <span className="font-medium text-slate-700 text-right">{lab?.durationDays == null ? '—' : lab.durationDays + ' ' + b(lab.durationDays === 1 ? 'day' : 'days')}</span>
                                </div>
                                <div className="flex justify-between gap-2">
                                  <span className="text-slate-500 shrink-0">{b("Skill Level:")}</span>
                                  <span className="font-medium text-slate-700 text-right">{b(lab?.skillLevel)}</span>
                                </div>
                              </>
                            )}
                            {lead && (
                              <div className="flex justify-between gap-2 pt-1 border-t border-slate-200/60">
                                <span className="text-slate-500 shrink-0">{b("Project / City:")}</span>
                                <span className="font-medium text-slate-700 text-right">{lead.city || 'Standard Hub'}</span>
                              </div>
                            )}
                          </div>

                          {!['SENT','VIEWED'].includes(rfq.status) && (
                            <div className="bg-emerald-50/60 border border-emerald-200 rounded-lg p-3 text-xs space-y-1">
                              <div className="flex justify-between items-center gap-2">
                                <span className="text-emerald-700 font-medium">{b("Your Quoted Price:")}</span>
                                <span className="font-bold text-emerald-900 font-mono text-sm">
                                  ₹{rfq.quotedPrice?.toLocaleString('en-IN')}
                                </span>
                              </div>
                              {rfq.quotedTimeline && (
                                <div className="flex justify-between gap-2 text-[11px] text-emerald-700">
                                  <span>{b("Timeline:")}</span>
                                  <span className="font-medium text-right">{rfq.quotedTimeline}</span>
                                </div>
                              )}
                              {rfq.qualityDetails && (
                                <div className="text-[11px] text-emerald-700 pt-1 border-t border-emerald-200/60">
                                  <span className="font-semibold">{b("Quality Details:")}</span> {rfq.qualityDetails}
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="pt-4 mt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10px] text-slate-400">
                            {b("Sent:")} {new Date(rfq.lastResentAt || rfq.sentAt).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </span>
                          {isPending ? (
                            <button
                              onClick={() => {
                                setRespondingRFQ(rfq);
                                setRfqQuotedPrice(isMaterial ? (mat?.estimatedRate ? (mat.estimatedRate * mat.quantity).toString() : '') : (lab?.estimatedRate ? (lab.estimatedRate * lab.numberOfWorkers * lab.durationDays).toString() : ''));
                                setRfqQualityDetails('');
                                setRfqQuotedNotes('');
                                setRfqModalOpen(true);
                              }}
                              className="px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-all inline-flex items-center gap-1.5"
                            >
                              <Send className="w-3.5 h-3.5" /> {b("Submit Quotation")}
                            </button>
                          ) : (
                            <span className="text-xs font-semibold text-slate-600">
                              {['ACCEPTED','ASSIGNED'].includes(rfq.status) ? b("🎉 Winning Contract") : b("Quote Submitted")}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ASSIGNED JOBS TAB */}
          {isVendorApproved && activeTab === 'assigned' && (
            <div className="space-y-5">
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-heading font-semibold text-base text-slate-800">{b("Assigned Jobs")}</h2>
                  <p className="text-[11px] text-slate-400">{b("Jobs confirmed and assigned to you.")}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {jobsError ? (
                  <div role="alert" className="col-span-full p-5 bg-white rounded-xl">
                    {b("Could not load assigned jobs.")} <button className="font-bold underline" onClick={fetchAssignedJobs}>{b("Retry")}</button>
                  </div>
                ) : jobsLoading && !assignedJobs.length ? (
                  <p className="col-span-full text-sm text-slate-500">{b("Loading assignments…")}</p>
                ) : assignedJobs.length === 0 ? (
                  <div className="col-span-full py-16 text-center bg-white rounded-xl border border-slate-200/80 shadow-xs">
                    <Award className="w-12 h-12 mx-auto text-slate-300 mb-4" />
                    <p className="font-semibold text-sm text-slate-600">{b("No assigned jobs yet")}</p>
                    <p className="text-xs text-slate-400">{b("When a job is assigned to you, it will appear here.")}</p>
                  </div>
                ) : (
                  assignedJobs.map(job => (
                    <div key={job.id} className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-sm">
                      <div className="flex items-start justify-between gap-2 mb-4">
                        <div className="min-w-0">
                          {(() => {
                            const st = String(job.status || 'ASSIGNED').toUpperCase();
                            const cls = st === 'COMPLETED'
                              ? 'bg-slate-900 text-white border-slate-900'
                              : st === 'IN_PROGRESS'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-blue-50 text-[#007AFF] border-blue-200';
                            const label = st === 'COMPLETED' ? t('Completed', 'पूरा हुआ') : st === 'IN_PROGRESS' ? t('Work Started', 'काम चालू') : t('Assigned', 'असाइन किया गया');
                            return <span className={`px-2 py-1 rounded-full text-[10px] font-bold border mb-2 inline-block ${cls}`}>{label}</span>;
                          })()}
                          <h3 className="font-heading font-bold text-base text-slate-900 break-words">{b(job.serviceName) || 'Repair Job'}</h3>
                          {job.awardId && (
                            <div className="mt-2 mb-1 inline-flex flex-wrap items-center gap-x-2 rounded-lg bg-blue-50 px-3 py-2 text-blue-800">
                              <span className="text-xs font-medium">{job.numberOfWorkers != null ? t('Crew required','ज़रूरी कारीगर') : t('Quantity','मात्रा')}</span>
                              <strong className="text-sm tabular-nums break-words">{workQuantity(job, b) || t('Not specified','दर्ज नहीं')}</strong>
                            </div>
                          )}
                          <div className="text-xs sm:text-sm text-slate-500 font-mono mt-0.5 truncate">{b("Request #")}{job.requestNumber || job.requestId}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="tabular-nums font-bold text-lg sm:text-xl text-[#1C1C1E]">{job.quotePrice == null ? '—' : '₹' + job.quotePrice.toLocaleString('en-IN')}</div>
                          <div className="text-[10px] text-success-600 font-medium">{job.budgetOnly ? b("Budget") : b("Assigned Price")}</div>
                        </div>
                      </div>
                      <div className="space-y-3">
                        {!job.awardId && <>
                        <div className="flex items-center gap-2"><User className="w-3.5 h-3.5 text-slate-400" /><span className="text-sm text-slate-700">{job.customerName || job.projectName || 'Admin assignment'}</span></div>
                        <div className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5 text-slate-400" /><span className="text-sm text-slate-700 truncate">{job.addressline || 'Address to be confirmed'}</span></div>
                        <div className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-slate-400" /><a href={`tel:${job.customerPhone || ''}`} className="text-sm text-slate-700 font-medium">{job.customerPhone || 'N/A'}</a></div>
                          {!job.dispatchId &&                         <div className="flex items-center gap-2"><Calendar className="w-3.5 h-3.5 text-slate-400" /><span className="text-sm text-slate-700">{job.preferredDate || 'TBD'}</span></div>
}
                        </>}
                        {(job.awardId || job.dispatchId) && (
                          <div className="rounded-xl bg-blue-50 p-3 space-y-2 text-sm text-slate-700">
                            <h4 className="font-semibold text-slate-900">{t('Work details','काम की जानकारी')}</h4>
                            {job.awardId && <>
                              <div className="flex flex-wrap justify-between gap-1">
                                <span>{t('Purchaser','खरीदार')}</span><strong>{job.purchaserName || '—'}</strong>
                              </div>
                              <div className="flex flex-wrap justify-between gap-1">
                                <span>{t('Purchaser phone','खरीदार का फोन')}</span>
                                {job.purchaserPhone ? <a className="font-semibold text-blue-700 underline" href={'tel:' + job.purchaserPhone}>{job.purchaserPhone}</a> : '—'}
                              </div>
                            </>}
                            <div className="flex flex-wrap justify-between gap-1">
                              <span>{t('Work started','काम शुरू')}</span>
                              <strong>{job.workStartedAt ? workDate(job.workStartedAt) :
                                ['IN_PROGRESS','COMPLETED','ACTIVE'].includes(job.status) ? t('Not recorded','दर्ज नहीं') : t('Not started','शुरू नहीं हुआ')}</strong>
                            </div>
                            <div className="flex flex-wrap justify-between gap-1">
                              <span>{t('Complete by','पूरा करने की तारीख')}</span>
                              <strong>{job.workDueDate ? workDate(job.workDueDate) : t('Not set','तय नहीं')}</strong>
                            </div>
                            {job.awardId && job.workStartedAt && (
                              <button type="button" onClick={()=>setActiveTab('payments')} className="w-full py-2 text-blue-700 font-semibold">
                                {t('Invoices & payments','बिल और भुगतान')} →
                              </button>
                            )}
                            {job.awardId && job.status === 'VENDOR_ASSIGNED' && !job.workStartedAt && (
                              <button type="button" disabled={!!startingWork} onClick={() => startAward(job.awardId)}
                                className="w-full py-3 rounded-xl bg-blue-600 text-white font-semibold disabled:opacity-50">
                                {startingWork === job.awardId ? '…' : t('Mark Work Started','काम शुरू करें')}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="mt-5 pt-4 border-t border-slate-100">
                        {job.scope && <p className="text-sm text-slate-700 whitespace-pre-wrap break-words mb-3">{job.scope}</p>}
                        {job.dispatchId && ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(job.status) && (
                          <button className="w-full rounded-xl bg-slate-900 text-white mb-2 py-3 text-xs font-bold" type="button"
                            onClick={() => handleMarkDispatchStatus(job.dispatchId, job.status === 'IN_PROGRESS' ? 'COMPLETED' : 'IN_PROGRESS')}>
                            {job.status === 'IN_PROGRESS' ? 'Mark Work Completed' : 'Mark Work Started'}
                          </button>
                        )}
                        <div className="grid grid-cols-2 gap-2 mb-2.5">
                          {job.customerPhone ? (
                            <a
                              href={`tel:${job.customerPhone}`}
                              className="py-2.5 px-3 rounded-xl bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-1.5"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>{t('Call', 'कॉल')}</span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setActiveTab('support')}
                              className="py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>{t('Support', 'सपोर्ट')}</span>
                            </button>
                          )}
                          {job.sitePinAvailable && job.status !== 'COMPLETED' ? (
                            <button type="button" onClick={() => openJobPin(job)}
                              className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 text-xs font-bold text-blue-700 flex items-center justify-center gap-1.5">
                              <MapPin className="w-4 h-4" />{t('Open GPS pin', 'जीपीएस पिन खोलें')}
                            </button>
                          ) : null}
                        </div>

                        {job.type === 'DIRECT_BOOKING' && job.bookingId && String(job.status || '').toUpperCase() === 'ASSIGNED' && (
                          <button
                            type="button"
                            disabled={jobActionBusyId === job.bookingId}
                            onClick={() => handleStartDirectBookingWork(job.bookingId)}
                            className="w-full py-2.5 rounded-xl bg-[#1C1C1E] hover:bg-black disabled:opacity-60 text-white text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-2"
                          >
                            <span>{jobActionBusyId === job.bookingId ? t('Starting...', 'शुरू हो रहा है...') : t('Start Work', 'काम शुरू करें')}</span>
                          </button>
                        )}

                        {job.type === 'DIRECT_BOOKING' && job.bookingId && String(job.status || '').toUpperCase() === 'IN_PROGRESS' && (
                          <div className="space-y-2 pt-1">
                            {otpJobId === job.bookingId ? (
                              <div className="p-3 rounded-xl bg-[#F2F2F7] border border-slate-200 space-y-2 overflow-hidden">
                                <div className="text-[11px] font-bold text-[#1C1C1E]">
                                  {t('Enter 4-digit Completion OTP from customer', 'ग्राहक से मिला 4 अंकों का OTP दर्ज करें')}
                                </div>
                                <div className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={4}
                                    value={completionOtpInput}
                                    onChange={(e) => setCompletionOtpInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                                    placeholder="0000"
                                    className="flex-1 min-w-0 w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-center font-mono text-sm font-bold tracking-widest text-[#1C1C1E] focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                                  />
                                  <button
                                    type="button"
                                    disabled={jobActionBusyId === job.bookingId}
                                    onClick={() => handleVerifyCompletionOtp(job.bookingId)}
                                    className="shrink-0 whitespace-nowrap px-3.5 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] disabled:opacity-60 text-white text-xs font-bold"
                                  >
                                    {jobActionBusyId === job.bookingId ? '...' : t('Verify', 'सत्यापित')}
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => { setOtpJobId(null); setCompletionOtpInput(''); }}
                                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                                >
                                  {t('Cancel', 'रद्द करें')}
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => { setOtpJobId(job.bookingId); setCompletionOtpInput(''); }}
                                className="w-full py-2.5 rounded-xl bg-[#1C1C1E] hover:bg-black text-white text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-2"
                              >
                                <span>{t('Complete Job (Enter OTP)', 'काम पूरा करें (OTP दर्ज करें)')}</span>
                              </button>
                            )}
                          </div>
                        )}

                        {job.type === 'DIRECT_BOOKING' && String(job.status || '').toUpperCase() === 'COMPLETED' && (
                          <div className="w-full py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold text-center">
                            ✓ {t('Work Completed & OTP Verified', 'काम पूरा और OTP सत्यापित')}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* PAYMENTS & PAYOUTS TAB */}
          {activeTab === 'payments' && (
            <VendorPaymentsSection
              API_BASE={API_BASE}
              showToastMsg={showToastMsg}
              t={t}
            />
          )}

          {/* SUPPORT TAB - REAL-TIME SUPER ADMIN CHAT */}
          {activeTab === 'support' && (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-heading font-semibold text-base text-slate-800 flex items-center gap-2">
                    <MessageCircle className={`w-5 h-5 ${isAdventure ? 'text-blue-600' : 'text-brand-600'}`} />
                    <span>{isAdventure ? 'Adventure Support' : 'Partner Support'}</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Chat directly with our support team for help with requests, quotes, or payments.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fetchVendorChatMessages()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all self-start sm:self-auto"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${chatLoading ? 'animate-spin text-brand-600' : 'text-slate-500'}`} />
                  <span>Refresh</span>
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs flex flex-col h-[calc(100dvh-230px)] min-h-[380px] sm:h-[600px] overflow-hidden">
                {/* Header */}
                <div className="p-3 sm:p-4 border-b border-slate-100 flex items-center justify-between gap-2 bg-white shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
                      <Shield className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                        {isAdventure ? 'Hipro Adventure Support' : 'Hipro Partner Support'}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {vendorProfile.businessName || vendorProfile.name}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] sm:text-[11px] font-bold text-emerald-600 flex items-center gap-1.5 bg-emerald-50 px-2 sm:px-2.5 py-1 rounded-full border border-emerald-200 shrink-0 whitespace-nowrap">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    Support Online
                  </span>
                </div>

                {/* Message Stream */}
                <div className="flex-1 p-4 sm:p-5 overflow-y-auto bg-slate-50/70 space-y-3.5">
                  {/* Pinned Welcome Greeting */}
                  <div className="flex justify-start">
                    <div className="bg-white border border-slate-200/90 text-slate-800 p-3.5 rounded-2xl rounded-tl-xs text-xs max-w-[85%] sm:max-w-[75%] shadow-xs space-y-1">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        <Shield className="w-3 h-3 text-emerald-600" />
                        <span>Hipro Support</span>
                      </div>
                      <p className="leading-relaxed">
                        Hello <strong>{vendorProfile.name}</strong>! Message us here anytime for help with work requests, quotations, site visits, or payments.
                      </p>
                    </div>
                  </div>

                  {/* Real-time Dynamic Messages */}
                  {chatMessages.map(msg => {
                    const isFromVendor = msg.sender === 'vendor';
                    return (
                      <div
                        key={msg.id || msg.createdAt}
                        className={`flex flex-col ${isFromVendor ? 'items-end' : 'items-start'}`}
                      >
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-400 mb-1 px-1">
                          <span>{isFromVendor ? 'You' : (msg.senderName || 'Support Team')}</span>
                          <span>•</span>
                          <span>{msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Now'}</span>
                        </div>
                        <div
                          className={`max-w-[85%] sm:max-w-[75%] p-3.5 rounded-2xl text-xs sm:text-sm font-medium shadow-xs ${
                            isFromVendor
                              ? (isAdventure ? 'bg-blue-600 text-white rounded-tr-xs' : 'bg-brand-600 text-white rounded-tr-xs')
                              : 'bg-white border border-slate-200/90 text-slate-800 rounded-tl-xs'
                          }`}
                        >
                          <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                          {isFromVendor && (
                            <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-white/80">
                              <CheckCheck className="w-3 h-3" />
                              <span>Sent</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={chatMessagesEndRef} />
                </div>

                {/* Input Bar */}
                <div className="p-3 sm:p-4 bg-white border-t border-slate-200/80 shrink-0">
                  <form onSubmit={handleSendVendorMessage} className="flex gap-2">
                    <input
                      type="text"
                      value={chatInputText}
                      onChange={(e) => setChatInputText(e.target.value)}
                      placeholder={isAdventure ? "Message Adventure Support..." : "Type your message..."}
                      className="flex-1 min-w-0 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all font-medium"
                      disabled={isSendingChat}
                    />
                    <button
                      type="submit"
                      disabled={isSendingChat || !chatInputText.trim()}
                      className={`px-4 py-2.5 rounded-xl ${
                        isAdventure
                          ? 'bg-blue-600 hover:bg-blue-700'
                          : 'bg-brand-600 hover:bg-brand-700'
                      } disabled:opacity-50 text-white text-xs sm:text-sm font-bold transition-all shadow-xs flex items-center gap-1.5 shrink-0`}
                    >
                      {isSendingChat ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      <span>Send</span>
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* ADVENTURE & SPORTS PASSES TAB */}
          {isVendorApproved && activeTab === 'adventure' && (
            <div className="space-y-5">
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="p-2.5 rounded-xl bg-danger-50 text-danger-600 border border-danger-200">
                    <Compass className="w-6 h-6" />
                  </span>
                  <div>
                    <h2 className="font-heading font-bold text-base text-slate-800">
                      Adventure Passes & Customer Leads
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Real-time traveler bookings for {vendorProfile.businessName}. Dispatch directions and check travelers in upon arrival.
                    </p>
                  </div>
                </div>

                <button
                  onClick={fetchAdventureBookings}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all shadow-xs"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                  <span>Sync Passes</span>
                </button>
              </div>

              {/* Stats Overview */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
                  <div className="flex items-center justify-between text-slate-400 mb-1">
                    <span className="text-[11px] font-semibold uppercase">Total Passes</span>
                    <Ticket className="w-4 h-4 text-danger-500" />
                  </div>
                  <div className="text-xl font-heading font-bold text-slate-800">
                    {adventureBookings.length}
                  </div>
                  <span className="text-[10px] text-slate-400">Assigned bookings</span>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
                  <div className="flex items-center justify-between text-slate-400 mb-1">
                    <span className="text-[11px] font-semibold uppercase">Confirmed</span>
                    <CheckCircle2 className="w-4 h-4 text-primary-500" />
                  </div>
                  <div className="text-xl font-heading font-bold text-primary-600">
                    {adventureBookings.filter(b => (b.status || '').toUpperCase() === 'CONFIRMED').length}
                  </div>
                  <span className="text-[10px] text-slate-400">Awaiting arrival</span>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
                  <div className="flex items-center justify-between text-slate-400 mb-1">
                    <span className="text-[11px] font-semibold uppercase">Checked-In</span>
                    <UserCheck className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="text-xl font-heading font-bold text-emerald-600">
                    {adventureBookings.filter(b => (b.status || '').toUpperCase() === 'CHECKED_IN' || (b.status || '').toUpperCase() === 'COMPLETED').length}
                  </div>
                  <span className="text-[10px] text-slate-400">At base camp / done</span>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
                  <div className="flex items-center justify-between text-slate-400 mb-1">
                    <span className="text-[11px] font-semibold uppercase">Total Guests</span>
                    <Users className="w-4 h-4 text-indigo-500" />
                  </div>
                  <div className="text-xl font-heading font-bold text-indigo-600">
                    {adventureBookings.reduce((sum, b) => sum + (Number(b.guests) || 1), 0)}
                  </div>
                  <span className="text-[10px] text-slate-400">Travelers count</span>
                </div>
              </div>

              {/* Filters */}
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 flex-wrap w-full md:w-auto">
                  {['ALL', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED'].map((st) => (
                    <button
                      key={st}
                      onClick={() => setAdventureStatusFilter(st)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                        adventureStatusFilter === st
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {st === 'ALL' ? 'All Leads' : st.replace('_', ' ')}
                      <span className="ml-1.5 text-[10px] opacity-70">
                        ({st === 'ALL' ? adventureBookings.length : adventureBookings.filter(b => (b.status || '').toUpperCase() === st).length})
                      </span>
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={adventureSearch}
                    onChange={(e) => setAdventureSearch(e.target.value)}
                    placeholder="Search traveler, phone, pass code..."
                    className="w-full pl-9 pr-3 py-1.5 bg-slate-50 focus:bg-white text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-danger-500/20 focus:border-danger-500 font-medium"
                  />
                </div>
              </div>

              {/* Bookings List */}
              {(() => {
                const filtered = adventureBookings.filter((b) => {
                  const matchStatus = adventureStatusFilter === 'ALL' || (b.status || '').toUpperCase() === adventureStatusFilter;
                  const q = adventureSearch.toLowerCase();
                  const matchSearch = !adventureSearch ||
                    (b.bookingCode || '').toLowerCase().includes(q) ||
                    (b.travelerName || '').toLowerCase().includes(q) ||
                    (b.travelerPhone || '').includes(q) ||
                    (b.experienceTitle || '').toLowerCase().includes(q);
                  return matchStatus && matchSearch;
                });

                if (filtered.length === 0) {
                  return (
                    <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
                      <Compass className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                      <h4 className="font-heading font-semibold text-sm text-slate-700">No adventure passes found</h4>
                      <p className="text-xs text-slate-400 mt-1">Customer adventure bookings assigned to your operator profile will appear here with customer contact, time slot and check-in options.</p>
                    </div>
                  );
                }

                return (
                  <div className="space-y-3">
                    {filtered.map((b) => (
                      <div
                        key={b.id || b.bookingCode}
                        className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs hover:shadow-md transition-all flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4"
                      >
                        <div className="flex items-start gap-4">
                          <span className="w-12 h-12 rounded-2xl bg-danger-50 text-danger-600 flex items-center justify-center shrink-0 border border-danger-200 font-bold text-sm">
                            <Compass className="w-6 h-6" />
                          </span>

                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 px-2.5 py-0.5 rounded-md border border-slate-200">
                                {b.bookingCode || b.id}
                              </span>
                              <h3 className="font-heading font-bold text-sm text-slate-900">
                                {b.experienceTitle}
                              </h3>
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                b.status === 'CONFIRMED' ? 'bg-emerald-100 text-emerald-700' :
                                b.status === 'CHECKED_IN' ? 'bg-blue-100 text-blue-700' :
                                b.status === 'COMPLETED' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-600'
                              }`}>
                                {b.status || 'CONFIRMED'}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-1 text-xs text-slate-600 pt-1">
                              <div className="flex items-center gap-2">
                                <User className="w-4 h-4 text-slate-400" />
                                <span>Customer: <strong className="text-slate-900 font-semibold">{b.travelerName}</strong></span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Phone className="w-4 h-4 text-slate-400" />
                                <span>Mobile: <strong className="text-slate-900 font-semibold">{b.travelerPhone}</strong></span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Calendar className="w-4 h-4 text-slate-400" />
                                <span>Date: <strong className="text-slate-900 font-semibold">{b.travelDate}</strong></span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Clock className="w-4 h-4 text-slate-400" />
                                <span>Slot: <strong className="text-slate-900 font-semibold">{b.timeSlot}</strong></span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Users className="w-4 h-4 text-slate-400" />
                                <span>Party: <strong className="text-slate-900 font-semibold">{b.guests || 1} Travelers</strong></span>
                              </div>
                              <div className="flex items-center gap-2">
                                <CreditCard className="w-4 h-4 text-slate-400" />
                                <span>Amount: <strong className="text-emerald-700 font-bold">₹{b.totalAmount || b.price}</strong> ({b.paymentStatus || 'PAID'})</span>
                              </div>
                            </div>

                            {b.reportingPoint && (
                              <div className="flex items-center gap-1.5 text-xs text-slate-500 pt-1">
                                <MapPin className="w-3.5 h-3.5 text-danger-500 shrink-0" />
                                <span>Base Camp: {b.reportingPoint}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Direct Vendor Actions */}
                        <div className="flex flex-row lg:flex-col items-end gap-2 shrink-0 w-full lg:w-auto justify-between lg:justify-end border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-slate-400">Status:</span>
                            <select
                              value={b.status || 'CONFIRMED'}
                              onChange={(e) => handleUpdateAdventureStatus(b.id || b.bookingCode, e.target.value)}
                              className="text-xs px-2.5 py-1 font-semibold rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-danger-500"
                            >
                              <option value="CONFIRMED">CONFIRMED</option>
                              <option value="CHECKED_IN">CHECKED_IN</option>
                              <option value="COMPLETED">COMPLETED</option>
                              <option value="CANCELLED">CANCELLED</option>
                            </select>
                          </div>

                          <div className="flex items-center gap-2 flex-wrap">
                            <a
                              href={`tel:${b.travelerPhone}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl text-slate-700 bg-slate-100 hover:bg-slate-200 transition-all"
                            >
                              <PhoneCall className="w-3.5 h-3.5 text-slate-600" />
                              <span>Call</span>
                            </a>
                            <button
                              onClick={() => openWhatsAppTraveler(b)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl text-white bg-emerald-600 hover:bg-emerald-700 shadow-xs transition-all"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp Details</span>
                            </button>
                            {b.status !== 'CHECKED_IN' && b.status !== 'COMPLETED' && (
                              <button
                                onClick={() => handleUpdateAdventureStatus(b.id || b.bookingCode, 'CHECKED_IN')}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-xl text-primary-700 bg-primary-50 hover:bg-primary-100 border border-primary-200 transition-all"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Check-In</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          )}

          {/* ADVENTURE ACTIVITY CATALOG TAB */}
          {isAdventure && activeTab === 'experiences' && (
            <AdventureExperiencesCatalogTab
              vendorProfile={vendorProfile}
              adventureExperiences={adventureExperiences}
              adventureBookings={adventureBookings}
              onRefreshExperiences={fetchAdventureExperiences}
              apiBase={API_BASE}
              t={t}
            />
          )}

          {/* DOCUMENT VAULT TAB (matching Hipro-Web /empanelment/portal/documents) */}
          {activeTab === 'profile' && (
            <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
              <ProfileVerificationCard vendorProfile={vendorProfile} onSelectTab={setActiveTab}
                onRefreshProfile={fetchVendors} accent={isAdventure ? 'adventure' : 'construction'} t={t} />
              {!isAdventure && <PushSwitch api={API_BASE} t={t} vendorId={vendorProfile.id}/>}
              <div className="flex border-y border-slate-200 bg-slate-50 p-1 gap-1">
                {['details','documents'].map(key => (
                  <button key={key} type="button" aria-pressed={profileSection === key} onClick={() => setProfileSection(key)}
                    className={'flex-1 rounded-lg p-3 text-xs font-bold ' + (profileSection === key ? 'bg-white shadow-sm text-slate-950' : 'text-slate-500')}>
                    {key === 'details' ? t('Profile & ID card','प्रोफ़ाइल और आईडी') : t('Documents & KYC','दस्तावेज़ और KYC')}
                  </button>
                ))}
              </div>
              <div className="p-4">
                <div hidden={profileSection !== 'details'} className="[&>div>div]:border-0 [&>div>div]:rounded-none [&>div>div]:p-0 [&>div>div.grid>div]:border-0 [&>div>div.grid>div]:p-0">
                  <HiproCompanyProfileTab vendorProfile={vendorProfile} apiBase={API_BASE}
                    onOpenSmartCard={() => setSmartCardOpen(true)} onProfileUpdated={handleVendorProfileUpdated}
                    showToastMsg={showToastMsg} t={t} />
                  {isAdventure && (
                    <AdventureOperatorProfileExtras
                      vendorProfile={vendorProfile}
                      onSelectTab={setActiveTab}
                      onOpenSmartCard={() => setSmartCardOpen(true)}
                      t={t}
                    />
                  )}
                </div>
                <div hidden={profileSection !== 'documents'} className="[&>div>div:first-child]:border-0 [&>div>div:first-child]:p-0">
                  <HiproDocumentVaultTab vendorProfile={vendorProfile} apiBase={API_BASE}
                    showToastMsg={showToastMsg} onProfileUpdated={handleVendorProfileUpdated} t={t} />
                </div>
              </div>
            </section>
          )}

          {/* AUDIT TIMELINE TAB (matching Hipro-Web /empanelment/portal/activity) */}
          {activeTab === 'activity' && (
            <HiproActivityTimelineTab
              vendorProfile={vendorProfile}
              empanelmentDispatches={empanelmentDispatches}
              vendorQuotes={vendorQuotes}
              assignedJobs={assignedJobs}
              t={t}
            />
          )}

          </>}
        </main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION BAR (4 clean 1-tap tabs) */}
      <nav
        aria-label="Vendor navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 flex items-center justify-around shadow-[0_-2px_12px_rgba(15,23,42,0.06)]"
      >
        {(isAdventure
          ? [
              { id: 'dashboard', label: t('Home', 'होम'), icon: LayoutDashboard },
              { id: 'adventure', label: t('Bookings', 'बुकिंग'), icon: Ticket, badge: isVendorApproved ? adventureBookings.length : 0 },
              { id: 'experiences', label: t('Activities', 'एक्टिविटी'), icon: Compass, badge: adventureExperiences.length },
              { id: 'profile', label: t('Profile', 'प्रोफ़ाइल'), icon: Building2 },
            ]
          : [
              { id: 'dashboard', label: t('Home', 'होम'), icon: LayoutDashboard },
              { id: 'rfqs', label: t('RFQs', 'अनुरोध'), icon: Package, badge: isVendorApproved ? vendorRFQs.filter(r => r.status === 'SENT').length : 0 },
              { id: 'assigned', label: t('Jobs', 'कार्य'), icon: Briefcase, badge: assignedJobs.length },
              { id: 'profile', label: t('Profile', 'प्रोफ़ाइल'), icon: Building2 },
            ]
        ).map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const activeColor = isAdventure ? 'text-[#0F766E]' : 'text-[#007AFF]';
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                if (item.id === 'experiences') fetchAdventureExperiences();
                if (item.id === 'rfqs') fetchVendorRFQs();
              }}
              className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-bold transition-colors ${
                isActive ? activeColor : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="leading-tight truncate max-w-full">{item.label}</span>
              {item.badge > 0 && (
                <span className="absolute top-0.5 right-3 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[9px] font-black flex items-center justify-center">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* PHOTO LIGHTBOX MODAL */}
      {activePhotoModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2 font-heading font-medium text-slate-800 text-sm">
                <Camera className="w-4 h-4 text-brand-600" />
                <span>{activePhotoModal.title}</span>
              </div>
              <button onClick={() => setActivePhotoModal(null)} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-3">
              <div className="w-full h-80 sm:h-96 bg-slate-950 rounded-lg overflow-hidden flex items-center justify-center relative">
                {isVideoMedia(activePhotoModal.photos[activePhotoModal.index]) ? (
                  <video
                    key={activePhotoModal.photos[activePhotoModal.index]}
                    src={activePhotoModal.photos[activePhotoModal.index]}
                    controls
                    className="max-w-full max-h-full object-contain"
                    autoPlay
                  />
                ) : (
                  <img
                    src={activePhotoModal.photos[activePhotoModal.index]}
                    alt="Damage"
                    className="max-w-full max-h-full object-contain"
                  />
                )}
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {activePhotoModal.photos.map((p, i) => {
                  const isVid = isVideoMedia(p);
                  return (
                    <div
                      key={i}
                      onClick={() => setActivePhotoModal({ ...activePhotoModal, index: i })}
                      className={`w-14 h-14 rounded-md overflow-hidden border-2 cursor-pointer flex-shrink-0 relative ${activePhotoModal.index === i ? 'border-brand-600 ring-2 ring-brand-500/30' : 'border-slate-200'}`}
                    >
                      {isVid ? (
                        <div className="w-full h-full bg-slate-900 flex flex-col items-center justify-center text-white">
                          <Video className="w-4 h-4 text-primary-400" />
                          <span className="text-[8px] font-bold mt-0.5">Video</span>
                        </div>
                      ) : (
                        <img src={p} alt="Thumb" className="w-full h-full object-cover" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quotation Submission Modal */}
      {quoteModalOpen && (
        <div className="ios-sheet fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setQuoteModalOpen(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[92dvh] overflow-y-auto animate-in fade-in zoom-in duration-200">
            <div className="p-5 border-b border-slate-200/50 flex items-center justify-between">
              <h3 className="font-heading font-bold text-lg text-slate-900">Submit Quotation</h3>
              <button onClick={() => setQuoteModalOpen(false)} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-all">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitQuote} className="p-5 space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Quotation Price (₹)</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-mono">₹</span>
                  <input
                    type="number"
                    value={quotePrice}
                    onChange={(e) => setQuotePrice(e.target.value)}
                    placeholder="e.g. 8500"
                    className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Notes / Scope Details</label>
                <textarea
                  value={quoteNotes}
                  onChange={(e) => setQuoteNotes(e.target.value)}
                  placeholder="Describe your approach, materials, warranty..."
                  rows={3}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20 resize-none"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Estimated Timeline</label>
                <select
                  value={quoteTimeline}
                  onChange={(e) => setQuoteTimeline(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                >
                  <option value="1-2 Working Days">1-2 Working Days</option>
                  <option value="3-5 Working Days">3-5 Working Days</option>
                  <option value="1 Week">1 Week</option>
                  <option value="2 Weeks">2 Weeks</option>
                </select>
              </div>
              <div className="bg-brand-50 border border-brand-200 rounded-xl p-3">
                <div className="flex items-center gap-2 mb-1">
                  <MapPin className="w-4 h-4 text-brand-600" />
                  <span className="text-sm font-semibold text-slate-800">Customer Address:</span>
                </div>
                <p className="text-xs text-slate-600">
                  {vendorRequests.find(r => r.id === quotingRequestId)?.addressline || 'Address will be shared upon assignment'}
                </p>
              </div>
              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setQuoteModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 shadow-sm hover:shadow-md transition-all"
                >
                  Submit Quotation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RFQ RESPONSE MODAL */}
      {rfqModalOpen && respondingRFQ && (
        <div className="ios-sheet fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setRfqModalOpen(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[92dvh] overflow-y-auto border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-brand-600">
                  {respondingRFQ.type === 'MATERIAL' ? b("Material Supply Quotation") : b("Labor Contract Quotation")}
                </span>
                <h3 className="font-heading font-bold text-slate-800 text-base mt-0.5">
                  {b("Submit Quotation for")} {respondingRFQ.rfqNumber}
                </h3>
              </div>
              <button
                onClick={() => setRfqModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitRFQResponse} className="p-5 space-y-4">
              <div className="bg-slate-50 rounded-xl p-3 text-xs border border-slate-100 space-y-1">
                <div className="font-bold text-slate-800">
                  {respondingRFQ.type === 'MATERIAL'
                    ? b(respondingRFQ.materialRequirement?.materialName)
                    : b(respondingRFQ.laborRequirement?.laborType)}
                </div>
                <div className="text-slate-500 text-[11px]">
                  {respondingRFQ.type === 'MATERIAL' ? (
                    <>{b("Quantity Needed:")} <strong>{respondingRFQ.materialRequirement?.quantity} {b(respondingRFQ.materialRequirement?.unit)}</strong></>
                  ) : (
                    <>{b("Crew:")} <strong>{workQuantity(respondingRFQ, b) || '—'}</strong></>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {b("Total Quoted Price (₹) *")}
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-mono">₹</span>
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.01"
                    value={rfqQuotedPrice}
                    onChange={(e) => setRfqQuotedPrice(e.target.value)}
                    placeholder={b("Enter total competitive price")}
                    className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {b("Quality & Specification Details *")}
                </label>
                <textarea
                  rows={2}
                  required
                  value={rfqQualityDetails}
                  onChange={(e) => setRfqQualityDetails(e.target.value)}
                  placeholder={respondingRFQ.type === 'MATERIAL'
                    ? b("e.g., ISI marked Grade-A plywood, waterproof 19mm, Greenply / Century with 10 yr warranty")
                    : b("e.g., Certified skilled masons with minimum 6 yrs experience, safety PPE included")}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {b("Delivery / Mobilization Timeline")}
                </label>
                <input
                  type="text"
                  value={rfqQuotedTimeline}
                  onChange={(e) => setRfqQuotedTimeline(e.target.value)}
                  placeholder={b("e.g. 2-3 Days or Immediate")}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {b("Additional Notes (Optional)")}
                </label>
                <textarea
                  rows={2}
                  value={rfqQuotedNotes}
                  onChange={(e) => setRfqQuotedNotes(e.target.value)}
                  placeholder={b("Any terms, unloading details, or notes for the purchase manager...")}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRfqModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 transition-all"
                >
                  {b("Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingRFQQuote}
                  className="px-5 py-2 rounded-lg text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 shadow-sm transition-all disabled:opacity-50"
                >
                  {submittingRFQQuote ? b("Submitting...") : b("Submit Quotation")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADMIN QUOTATION DISPATCH RESPONSE MODAL */}
      {dispatchQuoteTarget && (
        <div className="ios-sheet fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4" onClick={() => setDispatchQuoteTarget(null)}>
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto p-4 sm:p-6 shadow-2xl border border-slate-200 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#007AFF]">
                  {dispatchQuoteTarget.dispatchNumber}
                </span>
                <h3 className="font-black text-base text-slate-950">{t('Send Quotation', 'कोटेशन भेजें')}</h3>
              </div>
              <button onClick={() => setDispatchQuoteTarget(null)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="font-bold text-slate-900">{dispatchQuoteTarget.title}</p>
              <p className="text-slate-600 line-clamp-3">{dispatchQuoteTarget.scopeOfWork}</p>
            </div>

            <form onSubmit={handleSubmitDispatchQuote} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t('Quoted Amount (₹)', 'कुल कोटेशन राशि (₹)')} <span className="text-blue-600">*</span>
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  value={dispatchQuoteAmount}
                  onChange={(e) => setDispatchQuoteAmount(e.target.value)}
                  placeholder="e.g. 45000"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t('Timeline / Material Remarks', 'समय और सामग्री विवरण')}
                </label>
                <textarea
                  rows={3}
                  value={dispatchQuoteNotes}
                  onChange={(e) => setDispatchQuoteNotes(e.target.value)}
                  placeholder={t('Include completion timeline, brand/grade details, and terms...', 'कार्य अवधि, सामग्री गुणवत्ता और शर्तें लिखें...')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setDispatchQuoteTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  {t('Cancel', 'रद्द करें')}
                </button>
                <button
                  type="submit"
                  disabled={submittingDispatchQuote}
                  className="px-5 py-2 rounded-xl bg-[#007AFF] hover:bg-[#005DC5] text-white text-xs font-bold disabled:opacity-50"
                >
                  {submittingDispatchQuote ? t('Submitting...', 'भेजा जा रहा है...') : t('Submit Quotation', 'कोटेशन भेजें')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VENDOR NOTIFICATIONS DRAWER */}
      {notifOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setNotifOpen(false)}
        >
          <div
            className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl max-h-[82vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/80">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-[#007AFF]" />
                <h2 className="text-base font-bold text-slate-900">
                  {t('Notifications', 'नोटिफिकेशन')}
                </h2>
                {unreadNotifCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#007AFF] text-xs font-semibold">
                    {unreadNotifCount} {t('new', 'नए')}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setNotifOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-white">
              {notifPerm === 'default' ? (
                <button
                  type="button"
                  onClick={requestNotifPermission}
                  className="px-3 py-1.5 rounded-lg bg-[#007AFF] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  <span>{t('Enable Push Alerts', 'अलर्ट चालू करें')}</span>
                </button>
              ) : (
                <span className="text-xs text-slate-500 font-medium">
                  {notifPerm === 'granted'
                    ? t('Push alerts are ON', 'अलर्ट चालू हैं')
                    : t('In-app alerts active', 'इन-ऐप अलर्ट सक्रिय')}
                </span>
              )}
              {unreadNotifCount > 0 && (
                <button
                  type="button"
                  onClick={markAllNotifsRead}
                  className="text-xs font-semibold text-[#007AFF] hover:underline"
                >
                  {t('Mark all read', 'सभी पढ़ें')}
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {vendorNotifications.length === 0 ? (
                <div className="py-12 px-6 text-center text-sm text-slate-500">
                  {t('No notifications yet. New jobs and quotation requests will appear here.', 'अभी कोई नोटिफिकेशन नहीं है। नए काम और अनुरोध यहाँ दिखेंगे।')}
                </div>
              ) : (
                vendorNotifications.map((n) => {
                  const isUnread = !seenNotifIds.includes(n.id);
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        markNotifRead(n.id);
                        setNotifOpen(false);
                        setActiveTab(n.tab);
                      }}
                      className={`w-full text-left px-5 py-3.5 flex items-start gap-3 transition-colors ${
                        isUnread ? 'bg-blue-50/50 hover:bg-blue-50' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${isUnread ? 'bg-[#007AFF]' : 'bg-transparent'}`} />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900 truncate">{n.title}</span>
                          {n.badge && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold uppercase shrink-0">
                              {n.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 line-clamp-2">{n.body}</p>
                        {n.time && (
                          <div className="text-[11px] text-slate-400">
                            {new Date(n.time).toLocaleString('en-IN')}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* OFFICIAL HINDUSTAN PROJECTS PVC SMART CARD MODAL */}
      <HiproSmartCardModal
        vendor={vendorProfile}
        isOpen={smartCardOpen}
        onClose={() => setSmartCardOpen(false)}
        t={t}
      />

      {/* Mobile Bottom Navigation Bar (separated for Adventure vs Construction) */}
      <nav aria-label="Vendor" className="ios-tabs md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-sm border-t border-slate-200 px-1.5 py-1.5 grid grid-cols-4 gap-1 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]">
        {[
          { key: 'dashboard', label: t('Home', 'होम'), icon: LayoutDashboard },
          { key: isAdventure ? 'adventure' : 'requests', label: isAdventure ? t('Passes', 'पास') : t('Requests', 'अनुरोध'), icon: isAdventure ? Ticket : ClipboardList },
          { key: isAdventure ? 'experiences' : 'builder', label: isAdventure ? t('Catalog', 'कैटलॉग') : 'BOQ', icon: isAdventure ? Compass : Calculator },
          { key: 'profile', label: t('Profile', 'प्रोफ़ाइल'), icon: Building2 },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.key || (item.key === 'profile' && activeTab === 'documents') || (item.key === 'dashboard' && ['assigned', 'quotes'].includes(activeTab));
          return (
            <button
              key={item.key}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => setActiveTab(item.key)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-bold transition-colors ${
                active
                  ? (isAdventure ? 'text-[#0F766E] bg-teal-50/90' : 'text-[#007AFF] bg-blue-50/80')
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[60px]">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-50 px-4 py-3 rounded-xl shadow-lg border transform transition-all duration-300 ${
          toast.type === 'success' ? 'bg-success-50 text-success-800 border-success-200' :
          toast.type === 'error' ? 'bg-danger-50 text-danger-800 border-danger-200' :
          'bg-brand-50 text-brand-800 border-brand-200'
        }`}>
          <div className="flex items-center gap-2">
            {toast.type === 'success' && <CheckCircle2 className="w-4 h-4" />}
            {toast.type === 'error' && <AlertCircle className="w-4 h-4" />}
            {toast.type === 'info' && <Info className="w-4 h-4" />}
            <span className="text-sm font-medium">{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}
