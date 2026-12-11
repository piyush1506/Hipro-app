import React, { useState } from 'react';
import {
  ShieldCheck,
  Award,
  FileCheck2,
  FolderOpen,
  Building2,
  Clock,
  ArrowRight,
  TrendingUp,
  Printer,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  Calculator,
  Briefcase,
  Package,
  MapPin,
  Phone,
  Mail,
  CreditCard,
  FileText,
  Eye,
  X,
  Send,
  Calendar,
  Zap,
  RotateCw,
  HardHat,
  Compass,
  Ticket,
  Users,
  Banknote,
} from 'lucide-react';

const CANONICAL_HOST = 'https://www.hindustanprojects.in';

function formatInr(amount) {
  const num = Number(amount || 0);
  return `₹${(Number.isFinite(num) ? num : 0).toLocaleString('en-IN')}`;
}

function EmvSmartChip() {
  return (
    <svg viewBox="0 0 36 26" className="w-9 h-6 shrink-0" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="hiproVendorChipGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="45%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <rect x="0.5" y="0.5" width="35" height="25" rx="4" fill="url(#hiproVendorChipGold)" stroke="#FEF9C3" strokeWidth="0.9" />
      <rect x="11" y="5" width="14" height="16" rx="2.5" fill="#FDE047" stroke="#92400E" strokeWidth="0.9" />
      <line x1="0.5" y1="9" x2="11" y2="9" stroke="#92400E" strokeWidth="0.9" />
      <line x1="0.5" y1="17" x2="11" y2="17" stroke="#92400E" strokeWidth="0.9" />
      <line x1="25" y1="9" x2="35.5" y2="9" stroke="#92400E" strokeWidth="0.9" />
      <line x1="25" y1="17" x2="35.5" y2="17" stroke="#92400E" strokeWidth="0.9" />
      <line x1="18" y1="0.5" x2="18" y2="5" stroke="#92400E" strokeWidth="0.9" />
      <line x1="18" y1="21" x2="18" y2="25.5" stroke="#92400E" strokeWidth="0.9" />
    </svg>
  );
}

/**
 * Official HINDUSTAN PROJECTS PVC Smart Card preview & print modal matching Hipro-Web.
 */
export function HiproSmartCardModal({ vendor, isOpen, onClose, t }) {
  const [flipped, setFlipped] = useState(false);
  if (!isOpen || !vendor) return null;

  const trackingId = vendor.empanelmentTrackingId || `HP-LOC-${String(vendor.id || '000000').slice(0, 8).toUpperCase()}`;
  const tierRaw = vendor.empanelmentTier || (vendor.capacity === 'LARGE' ? 'CLASS_A' : vendor.capacity === 'MEDIUM' ? 'CLASS_B' : 'CLASS_C');
  const tierLabel = tierRaw.replace(/_/g, ' ');
  const qrVerifyUrl = `${CANONICAL_HOST}/empanelment/verify-partner?id=${encodeURIComponent(trackingId)}`;
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(qrVerifyUrl)}`;
  const locationText = [vendor.district || vendor.city, vendor.state].filter(Boolean).join(', ') || 'India';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#dc2626]">
              ISO 7810 ID-1 • CR-80 SMART CREDENTIAL
            </span>
            <h3 className="text-base font-black text-slate-950">
              {t('Official PVC Smart ID Card', 'आधिकारिक PVC स्मार्ट ID कार्ड')}
            </h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* CR-80 Card Frame */}
        <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-lg bg-white">
          <div className="h-2 flex">
            <div className="bg-[#0F2C59] flex-1" />
            <div className="bg-[#D9232A] w-1/3" />
          </div>

          {!flipped ? (
            <div className="p-5 space-y-4 bg-gradient-to-br from-white via-slate-50/70 to-slate-100/60">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-black tracking-tight text-[#0F2C59]">
                    HINDUSTAN <span className="text-[#D9232A]">PROJECTS</span>
                  </div>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                    Empanelled Partner Smart Credential
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {vendor.empanelmentStatus || vendor.status || 'VERIFIED'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <EmvSmartChip />
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase font-mono text-slate-400">Authorized Firm / Partner</p>
                    <p className="text-sm font-black text-[#0F2C59] truncate">{vendor.businessName || vendor.name}</p>
                    <p className="text-xs font-semibold text-slate-600 truncate">{vendor.name}</p>
                  </div>
                </div>
                <img
                  src={qrImageUrl}
                  alt="Partner QR"
                  className="w-16 h-16 rounded-lg border border-slate-200 bg-white p-0.5 shrink-0"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/80 text-[11px]">
                <div>
                  <span className="text-[9px] uppercase font-mono text-slate-400 block">Empanelment ID</span>
                  <span className="font-mono font-bold text-[#D9232A]">{trackingId}</span>
                </div>
                <div>
                  <span className="text-[9px] uppercase font-mono text-slate-400 block">Tier & Trade</span>
                  <span className="font-bold text-slate-800 truncate block">{tierLabel} • {vendor.specialization || vendor.category}</span>
                </div>
                <div>
                  <span className="text-[9px] uppercase font-mono text-slate-400 block">Location</span>
                  <span className="font-semibold text-slate-700 truncate block">{locationText}</span>
                </div>
                <div>
                  <span className="text-[9px] uppercase font-mono text-slate-400 block">Eligibility Score</span>
                  <span className="font-bold text-emerald-700">{vendor.eligibilityScore || 85} / 100</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-5 space-y-3.5 bg-slate-900 text-white">
              <div className="h-7 -mx-5 bg-black/80 flex items-center px-5">
                <span className="text-[9px] font-mono tracking-widest text-slate-400">HINDUSTAN PROJECTS PROCUREMENT VERIFIED</span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-[11px]">
                <div>
                  <span className="text-[9px] font-mono uppercase text-slate-400 block">Registered Mobile</span>
                  <span className="font-mono font-bold">{vendor.phone || '—'}</span>
                </div>
                <div>
                  <span className="text-[9px] font-mono uppercase text-slate-400 block">GSTIN / PAN</span>
                  <span className="font-mono font-bold">{vendor.gstinNumber || vendor.panNumber || 'On File'}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-[9px] font-mono uppercase text-slate-400 block">Verification URL</span>
                  <span className="text-[10px] font-mono text-amber-300 break-all">{qrVerifyUrl}</span>
                </div>
              </div>
              <p className="text-[10px] text-slate-400 border-t border-slate-800 pt-2">
                This credential confirms empanelment status for engineering, supply, and civil project dispatches.
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setFlipped((prev) => !prev)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>{flipped ? t('Show Front', 'सामने देखें') : t('Flip Card', 'पीछे देखें')}</span>
          </button>

          <div className="flex items-center gap-2">
            {vendor.empanelmentTrackingId && (
              <a
                href={qrVerifyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{t('Verify Online', 'ऑनलाइन जांचें')}</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#0B2545] text-white text-xs font-black inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5 text-amber-400" />
              <span>{t('Print Smart Card', 'कार्ड प्रिंट करें')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Hipro-Web Vendor Portal Overview Dashboard (app/empanelment/portal/page.tsx layout & visuals).
 */
export function HiproVendorDashboardOverview({
  vendorProfile,
  isAdventure,
  empanelmentDispatches = [],
  vendorRequests = [],
  vendorQuotes = [],
  vendorRFQs = [],
  assignedJobs = [],
  adventureBookings = [],
  onSelectTab,
  onOpenSmartCard,
  onOpenDispatchQuote,
  t,
}) {
  const empStatus = String(vendorProfile.empanelmentStatus || vendorProfile.status || 'ACTIVE').toUpperCase();
  const isApproved = empStatus === 'APPROVED' || empStatus === 'ACTIVE';
  const isDocsRequested = empStatus === 'DOCS_REQUESTED';
  const isPendingReview = ['SUBMITTED', 'UNDER_VERIFICATION', 'PENDING'].includes(empStatus);
  const documentsPending = !vendorProfile.documentsVerified && (!vendorProfile.aadhaarUrl || !vendorProfile.panUrl);

  const trackingId = vendorProfile.empanelmentTrackingId || `HP-${String(vendorProfile.id || 'VENDOR').slice(0, 8).toUpperCase()}`;
  const tierLabel = (vendorProfile.empanelmentTier || (vendorProfile.capacity === 'LARGE' ? 'CLASS_A' : vendorProfile.capacity === 'MEDIUM' ? 'CLASS_B' : 'CLASS_C')).replace(/_/g, ' ');
  const totalQuotesValue = vendorQuotes.reduce((sum, q) => sum + (Number(q.quotePrice) || 0), 0);
  const totalRequestsCount = empanelmentDispatches.length + vendorRequests.length;
  const activeAssignedCount = assignedJobs.length + empanelmentDispatches.filter((d) => ['ASSIGNED', 'IN_PROGRESS'].includes(d.status)).length;
  const totalAdventureRevenue = adventureBookings.reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0);

  const recentActivity = [
    ...empanelmentDispatches.slice(0, 3).map((d) => ({
      id: `disp_${d.id}`,
      action: d.status === 'ASSIGNED' ? 'WORK_ASSIGNED' : 'QUOTATION_REQUESTED',
      details: `${d.title} (${d.dispatchNumber})`,
      date: d.createdAt,
    })),
    ...vendorQuotes.slice(0, 3).map((q) => ({
      id: `q_${q.id}`,
      action: 'QUOTATION_SUBMITTED',
      details: `${q.requestNumber || q.requestId} • ${formatInr(q.quotePrice)}`,
      date: q.createdAt || q.created_at,
    })),
  ].slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Complete KYC Documents Reminder Banner (from Hipro-Web portal overview) */}
      {documentsPending && (
        <div className="bg-amber-50/95 border border-amber-300 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-amber-900">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <h2 className="text-xs sm:text-sm font-black text-amber-950">
                {t('Action Required: Complete KYC Document Verification', 'आवश्यक सूचना: अपने KYC दस्तावेज़ जांचें और पूरा करें')}
              </h2>
            </div>
            <p className="text-[11px] sm:text-xs text-amber-800">
              {t(
                'Ensure Aadhaar Card, PAN, and GST details are updated in your Document Vault for instant approval and Smart Card activation.',
                'त्वरित वेरिफिकेशन और स्मार्ट कार्ड एक्टिवेशन के लिए दस्तावेज़ वॉल्ट में आधार, पैन और GST विवरण जांचें।'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectTab('documents')}
            className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 transition-colors"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>{t('Open Document Vault', 'दस्तावेज़ वॉल्ट खोलें')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Pending / Revision Status Banner */}
      {(isDocsRequested || isPendingReview) && (
        <div
          className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isDocsRequested
              ? 'bg-purple-50 border-purple-200 text-purple-950'
              : 'bg-blue-50/80 border-blue-200 text-slate-900'
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <AlertCircle className={`w-4 h-4 shrink-0 ${isDocsRequested ? 'text-purple-700' : 'text-blue-600'}`} />
              <h2 className="text-xs sm:text-sm font-black">
                {isDocsRequested
                  ? t('Document Revision Requested', 'दस्तावेज़ दोबारा अपलोड करने का अनुरोध')
                  : t('Verification in Progress — What Happens Next?', 'वेरिफिकेशन चल रहा है — आगे क्या होगा?')}
              </h2>
            </div>
            <p className="text-[11px] sm:text-xs opacity-90">
              {isDocsRequested
                ? t('Please upload clear copies of your requested KYC documents in Document Vault.', 'कृपया डॉक्यूमेंट वॉल्ट में मांगे गए KYC दस्तावेज़ अपलोड करें।')
                : t(
                    'Our procurement team is reviewing your empanelment application. You can still view incoming quotation requests and submit quotes.',
                    'हमारी टीम आपके आवेदन की जांच कर रही है। आप अभी भी कोटेशन अनुरोध देख सकते हैं और बोली भेज सकते हैं।'
                  )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectTab(isDocsRequested ? 'documents' : 'support')}
            className={`px-4 py-2 rounded-xl text-xs font-bold shrink-0 text-center transition-colors ${
              isDocsRequested ? 'bg-purple-700 hover:bg-purple-800 text-white' : 'bg-slate-900 hover:bg-black text-white'
            }`}
          >
            {isDocsRequested ? t('Upload Docs', 'दस्तावेज़ अपलोड करें') : t('Need Help?', 'सहायता चाहिए?')}
          </button>
        </div>
      )}

      {/* 1. WELCOME BANNER & STATUS (matching Hipro-Web app/empanelment/portal/page.tsx) */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-bold text-[#dc2626] bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-lg">
                {trackingId}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-lg text-xs font-black uppercase tracking-wider ${
                  isApproved
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    : isDocsRequested
                    ? 'bg-purple-100 text-purple-800 border border-purple-200'
                    : 'bg-amber-100 text-amber-800 border border-amber-200'
                }`}
              >
                {empStatus}
              </span>
              {vendorProfile.empanelmentSource === 'HIPRO_WEB' && (
                <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase bg-slate-900 text-white">
                  Hindustan Projects Verified
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
              {vendorProfile.businessName || vendorProfile.name || t('Vendor Dashboard', 'वेंडर डैशबोर्ड')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              {isAdventure
                ? t(
                    'Welcome to the HiPRO Partner Portal. Manage confirmed adventure passes, slot check-ins, and guest dispatches.',
                    'HiPRO पार्टनर पोर्टल में आपका स्वागत है। यहाँ से एडवेंचर पास, स्लॉट और बुकिंग मैनेज करें।'
                  )
                : t(
                    'Welcome to the official HiPRO vendor portal. Manage quotation requests, BOQ bids, RFQs, and assigned work.',
                    'HiPRO वेंडर पोर्टल में आपका स्वागत है। यहाँ से कोटेशन अनुरोध, BOQ बोली, दस्तावेज़ और कार्य मैनेज करें।'
                  )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2 lg:pt-0">
            <button
              type="button"
              onClick={onOpenSmartCard}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center gap-2 transition-all"
            >
              <Printer className="w-4 h-4 text-amber-400" />
              <span>{t('PVC Smart Card', 'PVC स्मार्ट कार्ड')}</span>
            </button>

            {vendorProfile.empanelmentTrackingId && (
              <a
                href={`${CANONICAL_HOST}/empanelment/verify-partner?id=${encodeURIComponent(vendorProfile.empanelmentTrackingId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-bold flex items-center gap-2 transition-all"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>{t('Public QR Mirror', 'पब्लिक QR मिरर')}</span>
                <ExternalLink className="w-3 h-3 text-slate-400" />
              </a>
            )}

            {!isAdventure ? (
              <button
                type="button"
                onClick={() => onSelectTab('builder')}
                className="px-4 py-2.5 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center gap-2 transition-all"
              >
                <Calculator className="w-4 h-4" />
                <span>{t('Build BOQ Quote', 'BOQ कोटेशन बनाएं')}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSelectTab('adventure')}
                className="px-4 py-2.5 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center gap-2 transition-all"
              >
                <Ticket className="w-4 h-4" />
                <span>{t('View Adventure Passes', 'एडवेंचर पास देखें')}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. KPI METRICS GRID (4 clean white cards matching Hipro-Web) */}
      {isAdventure ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{t('Activity Category', 'एक्टिविटी श्रेणी')}</span>
              <Compass className="w-5 h-5 text-[#dc2626]" />
            </div>
            <div>
              <div className="text-lg sm:text-xl font-black text-slate-950 truncate">{vendorProfile.specialization || 'Adventure'}</div>
              <p className="text-[11px] text-slate-500 mt-0.5">{vendorProfile.city || 'Base Camp'}</p>
            </div>
            <div className="text-[10px] font-bold text-amber-600">★ {vendorProfile.rating || 4.8} Operator Rating</div>
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('adventure')}
            className="text-left bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between space-y-3 hover:border-red-300 transition-colors group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{t('Assigned Passes', 'आवंटित पास')}</span>
              <Ticket className="w-5 h-5 text-blue-500 group-hover:scale-110 transition-transform" />
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-black text-slate-950">{adventureBookings.length}</div>
              <p className="text-[11px] text-slate-500 mt-0.5">{t('Confirmed & active bookings', 'पुष्ट और सक्रिय बुकिंग')}</p>
            </div>
            <div className="text-[10px] font-bold text-blue-600 flex items-center gap-1">
              <span>{t('Manage Passes', 'पास मैनेज करें')}</span>
              <ArrowRight className="w-3 h-3" />
            </div>
          </button>

          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{t('Total Travelers', 'कुल यात्री')}</span>
              <Users className="w-5 h-5 text-emerald-500" />
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-black text-slate-950">
                {adventureBookings.reduce((sum, b) => sum + (Number(b.guests) || 1), 0)}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">{t('Scheduled guests count', 'निर्धारित मेहमान')}</p>
            </div>
            <div className="text-[10px] font-bold text-emerald-600">{t('Ready for check-in', 'चेक-इन के लिए तैयार')}</div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{t('Booking Value', 'कुल बुकिंग मूल्य')}</span>
              <Banknote className="w-5 h-5 text-purple-500" />
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-black text-slate-950">{formatInr(totalAdventureRevenue)}</div>
              <p className="text-[11px] text-slate-500 mt-0.5">{t('Assigned pass revenue', 'कुल बुकिंग राशि')}</p>
            </div>
            <div className="text-[10px] font-bold text-purple-600">{t('Updated live', 'लाइव अपडेट')}</div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{t('Capacity Tier', 'क्षमता श्रेणी')}</span>
              <Award className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-black text-slate-950">{tierLabel}</div>
              <p className="text-[11px] text-slate-500 mt-0.5 truncate">{vendorProfile.specialization || t('Registered Trade', 'पंजीकृत कार्य')}</p>
            </div>
            <div className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{t('Score', 'स्कोर')}: {vendorProfile.eligibilityScore || 85}/100</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('requests')}
            className="text-left bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between space-y-3 hover:border-red-300 transition-colors group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{t('Quotation Requests', 'कोटेशन अनुरोध')}</span>
              <FileCheck2 className="w-5 h-5 text-blue-500 group-hover:scale-110 transition-transform" />
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-black text-slate-950">{totalRequestsCount}</div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {empanelmentDispatches.length} Admin • {vendorRequests.length} Customer
              </p>
            </div>
            <div className="text-[10px] font-bold text-blue-600 flex items-center gap-1">
              <span>{t('Review & Quote', 'देखें और बोली भेजें')}</span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('quotes')}
            className="text-left bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between space-y-3 hover:border-red-300 transition-colors group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{t('Submitted Bids', 'भेजी गई बोलियां')}</span>
              <TrendingUp className="w-5 h-5 text-purple-500 group-hover:scale-110 transition-transform" />
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-black text-slate-950">{vendorQuotes.length + vendorRFQs.length}</div>
              <p className="text-[11px] text-slate-500 mt-0.5">{t('Value', 'कुल मूल्य')}: {formatInr(totalQuotesValue)}</p>
            </div>
            <div className="text-[10px] font-bold text-purple-600 flex items-center gap-1">
              <span>{t('View Submissions', 'बोलियां देखें')}</span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('assigned')}
            className="text-left bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between space-y-3 hover:border-red-300 transition-colors group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{t('Assigned Work', 'सौंपे गए कार्य')}</span>
              <Briefcase className="w-5 h-5 text-emerald-500 group-hover:scale-110 transition-transform" />
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-black text-slate-950">{activeAssignedCount}</div>
              <p className="text-[11px] text-slate-500 mt-0.5">{t('Approved work orders', 'स्वीकृत कार्य आदेश')}</p>
            </div>
            <div className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
              <span>{t('Open Work Queue', 'कार्य सूची देखें')}</span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>
        </div>
      )}

      {/* 3. DUAL COLUMN: QUICK ACTIONS & QUOTATION REQUESTS + PVC SMART CARD & ACTIVITY */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Quick Action Workflows */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {t('Vendor Portal Workflows', 'त्वरित कार्य (Quick Actions)')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => onSelectTab(isAdventure ? 'adventure' : 'requests')}
                className="text-left p-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 hover:bg-slate-100 hover:border-slate-300 transition-all flex flex-col justify-between space-y-3 group"
              >
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-xs text-slate-900 group-hover:text-[#dc2626] transition-colors">
                    {isAdventure ? t('Adventure Leads & Passes', 'एडवेंचर पास देखें') : t('Quotation Requests', 'कोटेशन अनुरोध देखें')}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {isAdventure
                      ? t('Check slot schedules and check in guests.', 'बुकिंग स्लॉट देखें और चेक-इन करें।')
                      : t('Review admin & customer work scopes and submit quotes.', 'काम के विवरण देखें और कोटेशन भेजें।')}
                  </p>
                </div>
              </button>

              {!isAdventure ? (
                <button
                  type="button"
                  onClick={() => onSelectTab('builder')}
                  className="text-left p-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 hover:bg-slate-100 hover:border-slate-300 transition-all flex flex-col justify-between space-y-3 group"
                >
                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <Calculator className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-slate-900 group-hover:text-[#dc2626] transition-colors">
                      {t('Build Detailed BOQ', 'BOQ कोटेशन बनाएं')}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {t('Create itemized rate & GST quotes for work orders.', 'आइटम रेट और GST के साथ कोटेशन बनाएं।')}
                    </p>
                  </div>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectTab('profile')}
                  className="text-left p-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 hover:bg-slate-100 hover:border-slate-300 transition-all flex flex-col justify-between space-y-3 group"
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-slate-900 group-hover:text-[#dc2626] transition-colors">
                      {t('Company Profile', 'कंपनी प्रोफ़ाइल')}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {t('Inspect base camp details, GSTIN, and credentials.', 'कंपनी विवरण और बैंक जानकारी देखें।')}
                    </p>
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() => onSelectTab('documents')}
                className="text-left p-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 hover:bg-slate-100 hover:border-slate-300 transition-all flex flex-col justify-between space-y-3 group"
              >
                <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                  <FolderOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-xs text-slate-900 group-hover:text-[#dc2626] transition-colors">
                    {t('Document Vault', 'दस्तावेज़ वॉल्ट')}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {t('Inspect Aadhaar, PAN, GSTIN, and compliance status.', 'आधार, पैन, GST और बैंक दस्तावेज़ देखें।')}
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Incoming Admin Quotation Dispatches & Recent Quotes */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-black text-sm text-slate-950 tracking-tight">
                  {t('Admin Quotation Requests & Recent Bids', 'प्रशासक कोटेशन अनुरोध और हाल की बोलियां')}
                </h2>
                <p className="text-xs text-slate-500">
                  {t('Requirements dispatched from Hindustan Projects Admin Desk', 'हिन्दुस्तान प्रोजेक्ट्स एडमिन से भेजे गए कार्य अनुरोध')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectTab('requests')}
                className="text-xs font-bold text-[#dc2626] hover:underline flex items-center gap-1"
              >
                <span>{t('View All', 'सभी देखें')}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {empanelmentDispatches.length === 0 && vendorQuotes.length === 0 ? (
              <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 text-slate-400 text-xs">
                {t('No quotation requests or bids recorded yet. Check', 'अभी कोई कोटेशन अनुरोध या बोली दर्ज नहीं है।')}{' '}
                <button type="button" onClick={() => onSelectTab('requests')} className="text-[#dc2626] font-bold underline">
                  {t('Quotation Requests', 'कोटेशन अनुरोध')}
                </button>{' '}
                {t('to view incoming assignments.', 'देखें।')}
              </div>
            ) : (
              <div className="space-y-2.5">
                {empanelmentDispatches.slice(0, 4).map((disp) => (
                  <div
                    key={disp.id}
                    className="p-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[10px] font-bold text-[#dc2626] bg-red-50 border border-red-200 px-2 py-0.5 rounded">
                          {disp.dispatchNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                          {disp.status}
                        </span>
                        {disp.priority === 'URGENT' && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-black bg-red-600 text-white">URGENT</span>
                        )}
                      </div>
                      <p className="font-bold text-slate-900 truncate">{disp.title}</p>
                      <p className="text-[11px] text-slate-500 line-clamp-1">{disp.scopeOfWork}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {disp.budgetAmount ? (
                        <span className="font-mono font-bold text-slate-900">{formatInr(disp.budgetAmount)}</span>
                      ) : null}
                      {disp.status === 'QUOTE_REQUESTED' && onOpenDispatchQuote && (
                        <button
                          type="button"
                          onClick={() => onOpenDispatchQuote(disp)}
                          className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-black text-white text-[11px] font-bold"
                        >
                          {t('Send Quote', 'कोटेशन भेजें')}
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {vendorQuotes.slice(0, 3).map((bid) => (
                  <div
                    key={bid.id}
                    className="p-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 line-clamp-1">{bid.serviceName || 'Service Quotation'}</p>
                      <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                        Ref: {bid.requestNumber || bid.requestId} • {bid.estimatedTimeline || 'Standard Timeline'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono font-bold text-slate-900">{formatInr(bid.quotePrice)}</p>
                      <span className="inline-block mt-0.5 px-2 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800">
                        {bid.status || 'SUBMITTED'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Official PVC Smart Card Widget + Activity Feed */}
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-5 sm:p-6 space-y-4 border border-slate-200 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1.5 flex">
              <div className="bg-[#0F2C59] flex-1" />
              <div className="bg-[#D9232A] w-1/3" />
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-[#0F2C59] text-white flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </span>
                <span className="font-mono text-xs font-black text-[#0F2C59]">PVC SMART CARD</span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-black uppercase">
                {empStatus}
              </span>
            </div>

            <div>
              <p className="text-[10px] text-slate-500 uppercase font-mono font-semibold">
                {t('Empanelled Partner', 'पंजीकृत वेंडर पार्टनर')}
              </p>
              <h3 className="font-black text-sm text-[#0F2C59] mt-0.5 truncate">
                {vendorProfile.businessName || vendorProfile.name}
              </h3>
              <p className="text-xs text-[#D9232A] font-bold mt-1 truncate">
                {tierLabel} • {vendorProfile.specialization || vendorProfile.category}
              </p>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-mono">
              <span className="font-bold text-slate-800 truncate">ID: {trackingId}</span>
              <span>ISO 7810 ID-1 CR-80</span>
            </div>

            <button
              type="button"
              onClick={onOpenSmartCard}
              className="w-full py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#0B2545] text-white text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-amber-400" />
              <span>{t('View & Print PVC Card', 'PVC कार्ड देखें और प्रिंट करें')}</span>
            </button>
          </div>

          {/* Partner Snapshot & Recent Activity */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-sm text-slate-950 tracking-tight">{t('Recent Activity', 'हाल की गतिविधि')}</h2>
              <button
                type="button"
                onClick={() => onSelectTab('activity')}
                className="text-xs font-bold text-[#dc2626] hover:underline"
              >
                {t('All →', 'सभी →')}
              </button>
            </div>

            {recentActivity.length === 0 ? (
              <p className="text-xs text-slate-400">{t('No recent activity logged yet.', 'अभी कोई गतिविधि दर्ज नहीं है।')}</p>
            ) : (
              <div className="space-y-3">
                {recentActivity.map((log) => (
                  <div key={log.id} className="flex items-start gap-2.5 text-xs">
                    <div className="w-2 h-2 rounded-full bg-[#dc2626] mt-1.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800">{log.action.replace(/_/g, ' ')}</p>
                      <p className="text-[11px] text-slate-500 line-clamp-1">{log.details}</p>
                      {log.date && (
                        <p className="text-[10px] text-slate-400 font-mono">
                          {new Date(log.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Admin Quotation Requests Section inside Requests tab (/api/v1/empanelment/requirements).
 */
export function AdminQuotationDispatchesBlock({ dispatches = [], onOpenRespondModal, onMarkStatus, t }) {
  return (
    <div className="space-y-4">
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-red-50 text-[#dc2626] border border-red-200">
              HINDUSTAN PROJECTS DISPATCH
            </span>
            <h2 className="font-black text-sm sm:text-base text-slate-950">
              {t('Admin Quotation Requests & Assigned Scopes', 'प्रशासक से प्राप्त कोटेशन अनुरोध')}
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {t(
              'Direct requirement dispatches and quotation requests sent by the Admin team to your partner profile.',
              'एडमिन द्वारा आपके पार्टनर प्रोफ़ाइल पर भेजे गए कोटेशन अनुरोध और कार्य आदेश।'
            )}
          </p>
        </div>
        <span className="px-3 py-1 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold shrink-0">
          {dispatches.length} {t('Dispatches', 'अनुरोध')}
        </span>
      </div>

      {dispatches.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
          {t('No direct admin quotation dispatches yet. Customer repair requests shared with you appear below.', 'अभी एडमिन से कोई सीधा कोटेशन अनुरोध नहीं आया है।')}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {dispatches.map((disp) => {
            const isQuotePending = disp.status === 'QUOTE_REQUESTED';
            return (
              <div key={disp.id} className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-3.5 flex flex-col justify-between">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-[#dc2626] bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-lg">
                      {disp.dispatchNumber}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                          disp.priority === 'URGENT'
                            ? 'bg-red-100 text-red-700'
                            : disp.priority === 'HIGH'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {disp.priority}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase ${
                          disp.status === 'ASSIGNED' || disp.status === 'COMPLETED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : disp.status === 'QUOTED'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {disp.status}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-black text-sm sm:text-base text-slate-950">{disp.title}</h3>
                    {disp.projectName && <p className="text-xs font-semibold text-slate-600 mt-0.5">{disp.projectName}</p>}
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700 leading-relaxed">
                    {disp.scopeOfWork}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 pt-1">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{[disp.location, disp.city].filter(Boolean).join(', ') || 'On Site'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Banknote className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-bold text-slate-900">
                        {disp.budgetAmount ? formatInr(disp.budgetAmount) : t('Open Quote', 'कोटेशन अपेक्षित')}
                      </span>
                    </div>
                    {disp.targetDate && (
                      <div className="flex items-center gap-1.5 col-span-2">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>Target: {new Date(disp.targetDate).toLocaleDateString('en-IN')}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                  {isQuotePending ? (
                    <button
                      type="button"
                      onClick={() => onOpenRespondModal(disp)}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{t('Submit Quotation Price', 'अपना कोटेशन भेजें')}</span>
                    </button>
                  ) : disp.status === 'ASSIGNED' ? (
                    <button
                      type="button"
                      onClick={() => onMarkStatus(disp.id, 'IN_PROGRESS')}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold"
                    >
                      {t('Mark Work Started', 'कार्य शुरू करें')}
                    </button>
                  ) : disp.status === 'IN_PROGRESS' ? (
                    <button
                      type="button"
                      onClick={() => onMarkStatus(disp.id, 'COMPLETED')}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      {t('Mark Work Completed', 'कार्य पूर्ण करें')}
                    </button>
                  ) : (
                    <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{t('Status Updated', 'स्थिति अपडेटेड')}: {disp.status}</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Document Vault Tab matching Hipro-Web /empanelment/portal/documents.
 */
export function HiproDocumentVaultTab({ vendorProfile, t }) {
  const [previewDoc, setPreviewDoc] = useState(null);

  const docs = [
    {
      key: 'aadhaar',
      title: t('Aadhaar Card (KYC Proof)', 'आधार कार्ड (KYC पहचान)'),
      required: true,
      number: vendorProfile.aadhaarNumber,
      url: vendorProfile.aadhaarUrl,
    },
    {
      key: 'pan',
      title: t('PAN Card', 'पैन कार्ड'),
      required: true,
      number: vendorProfile.panNumber,
      url: vendorProfile.panUrl,
    },
    {
      key: 'gst',
      title: t('GST Registration Certificate', 'GST पंजीकरण प्रमाणपत्र'),
      required: false,
      number: vendorProfile.gstinNumber,
      url: vendorProfile.gstCertificateUrl,
    },
    {
      key: 'bank',
      title: t('Cancelled Cheque / Bank Passbook', 'बैंक पासबुक / रद्द चेक'),
      required: false,
      number: vendorProfile.accountNumber ? `A/C ••••${String(vendorProfile.accountNumber).slice(-4)}` : null,
      url: vendorProfile.bankPassbookUrl,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#dc2626]">
            KYC & COMPLIANCE VAULT
          </span>
          <h2 className="text-lg sm:text-xl font-black text-slate-950">{t('Document Vault', 'दस्तावेज़ वॉल्ट')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t(
              'Review your submitted KYC, PAN, GSTIN, and bank verification records synced with Hindustan Projects.',
              'हिन्दुस्तान प्रोजेक्ट्स के साथ सिंक किए गए अपने KYC, पैन, GST और बैंक दस्तावेज़ देखें।'
            )}
          </p>
        </div>

        <a
          href={`${CANONICAL_HOST}/empanelment/portal/documents`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold inline-flex items-center gap-2 shrink-0"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>{t('Manage on Hindustan Projects', 'Hindustan Projects पर अपडेट करें')}</span>
        </a>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {docs.map((doc) => {
          const uploaded = Boolean(doc.url || doc.number);
          return (
            <div key={doc.key} className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${uploaded ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-slate-950">{doc.title}</h3>
                    <p className="text-xs font-mono text-slate-500 mt-0.5">
                      {doc.number ? `Ref: ${doc.number}` : doc.required ? t('Mandatory KYC Document', 'अनिवार्य KYC दस्तावेज़') : t('Optional Compliance Proof', 'वैकल्पिक दस्तावेज़')}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    vendorProfile.documentsVerified
                      ? 'bg-emerald-100 text-emerald-800'
                      : uploaded
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {vendorProfile.documentsVerified ? t('VERIFIED', 'सत्यापित') : uploaded ? t('ON FILE', 'उपलब्ध') : t('PENDING', 'बकाया')}
                </span>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                {doc.url ? (
                  <button
                    type="button"
                    onClick={() => setPreviewDoc({ name: doc.title, url: doc.url })}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{t('Preview Document', 'दस्तावेज़ देखें')}</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400">
                    {uploaded ? t('Reference number verified on record', 'दस्तावेज़ नंबर रिकॉर्ड में दर्ज है') : t('Not uploaded yet', 'अभी अपलोड नहीं किया गया')}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4" onClick={() => setPreviewDoc(null)}>
          <div className="bg-white rounded-3xl max-w-2xl w-full p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-sm text-slate-950">{previewDoc.name}</h3>
              <button onClick={() => setPreviewDoc(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-[70vh] overflow-auto rounded-2xl bg-slate-100 flex items-center justify-center p-3">
              <img src={previewDoc.url} alt={previewDoc.name} className="max-w-full max-h-[62vh] object-contain rounded-xl" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Company Profile & Bank Details Tab matching Hipro-Web /empanelment/portal/profile.
 */
export function HiproCompanyProfileTab({ vendorProfile, onOpenSmartCard, t }) {
  const rows = [
    { label: t('Enterprise / Business Name', 'कंपनी / व्यवसाय नाम'), value: vendorProfile.businessName },
    { label: t('Authorized Contact', 'संपर्क व्यक्ति'), value: vendorProfile.name },
    { label: t('Mobile Number', 'मोबाइल नंबर'), value: vendorProfile.phone },
    { label: t('Email Address', 'ईमेल पता'), value: vendorProfile.email || '—' },
    { label: t('Trade Category & Specialization', 'कार्य श्रेणी'), value: `${vendorProfile.category || ''} • ${vendorProfile.specialization || ''}` },
    { label: t('Experience & Team Size', 'अनुभव और टीम'), value: `${vendorProfile.experience || '—'}${vendorProfile.teamSize ? ` (${vendorProfile.teamSize})` : ''}` },
    { label: t('Address & Pincode', 'पता एवं पिनकोड'), value: [vendorProfile.address, vendorProfile.district || vendorProfile.city, vendorProfile.state, vendorProfile.pincode].filter(Boolean).join(', ') || vendorProfile.city || '—' },
    { label: t('Empanelment ID & Tier', 'एम्पैनलमेंट ID और श्रेणी'), value: `${vendorProfile.empanelmentTrackingId || vendorProfile.id} • ${(vendorProfile.empanelmentTier || vendorProfile.capacity || 'CLASS C').replace(/_/g, ' ')}` },
  ];

  const taxBankRows = [
    { label: 'GSTIN Number', value: vendorProfile.gstinNumber || t('Not Provided', 'उपलब्ध नहीं') },
    { label: t('GST Verification Status', 'GST सत्यापन स्थिति'), value: vendorProfile.isGstVerified ? t('Verified', 'सत्यापित') : t('Pending', 'लंबित') },
    { label: 'PAN Number', value: vendorProfile.panNumber || t('Not Provided', 'उपलब्ध नहीं') },
    { label: 'MSME / Udyam', value: vendorProfile.msmeUdyamNo || '—' },
    { label: t('Bank Name', 'बैंक का नाम'), value: vendorProfile.bankName || '—' },
    { label: t('Account Number', 'खाता संख्या'), value: vendorProfile.accountNumber || '—' },
    { label: 'IFSC Code', value: vendorProfile.ifscCode || '—' },
    { label: t('Minimum Base Charge', 'न्यूनतम शुल्क'), value: formatInr(vendorProfile.minCharge) },
  ];

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#dc2626]">
            PARTNER RECORD & CREDENTIALS
          </span>
          <h2 className="text-lg sm:text-xl font-black text-slate-950">{t('Company Profile', 'कंपनी प्रोफ़ाइल')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('Synced Hindustan Projects empanelment profile, service territory, and payout details.', 'हिन्दुस्तान प्रोजेक्ट्स के साथ सिंक किया गया कंपनी और बैंक विवरण।')}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSmartCard}
          className="px-4 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#0B2545] text-white text-xs font-bold inline-flex items-center gap-2 shrink-0"
        >
          <Printer className="w-4 h-4 text-amber-400" />
          <span>{t('Open PVC Smart Card', 'PVC स्मार्ट कार्ड खोलें')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-slate-900 border-b border-slate-100 pb-3">
            <Building2 className="w-4 h-4 text-[#dc2626]" />
            <h3 className="font-black text-sm">{t('Enterprise & Territory Info', 'कंपनी और कार्यक्षेत्र जानकारी')}</h3>
          </div>
          <div className="space-y-3">
            {rows.map((r) => (
              <div key={r.label} className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-slate-50 pb-2 text-xs">
                <span className="text-slate-500 font-medium">{r.label}</span>
                <span className="font-bold text-slate-900 sm:text-right">{r.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-slate-900 border-b border-slate-100 pb-3">
            <CreditCard className="w-4 h-4 text-[#0F2C59]" />
            <h3 className="font-black text-sm">{t('Tax, GSTIN & Bank Details', 'कर, GST एवं बैंक विवरण')}</h3>
          </div>
          <div className="space-y-3">
            {taxBankRows.map((r) => (
              <div key={r.label} className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-slate-50 pb-2 text-xs">
                <span className="text-slate-500 font-medium">{r.label}</span>
                <span className="font-bold text-slate-900 font-mono sm:text-right">{r.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Audit & Activity Timeline Tab matching Hipro-Web /empanelment/portal/activity.
 */
export function HiproActivityTimelineTab({
  vendorProfile,
  empanelmentDispatches = [],
  vendorQuotes = [],
  assignedJobs = [],
  t,
}) {
  const events = [
    ...assignedJobs.map((j) => ({
      id: `job_${j.id}`,
      badge: 'ASSIGNED',
      title: `Work Assigned: ${j.serviceName || j.requestNumber}`,
      sub: `${formatInr(j.quotePrice)} • ${j.customerName || 'Client'}`,
      date: j.updatedAt || j.createdAt,
    })),
    ...empanelmentDispatches.map((d) => ({
      id: `disp_${d.id}`,
      badge: d.status,
      title: `Admin Dispatch: ${d.title}`,
      sub: `${d.dispatchNumber}${d.budgetAmount ? ` • ${formatInr(d.budgetAmount)}` : ''}`,
      date: d.updatedAt || d.createdAt,
    })),
    ...vendorQuotes.map((q) => ({
      id: `quote_${q.id}`,
      badge: q.status || 'QUOTED',
      title: `Submitted Quotation (${q.requestNumber || q.requestId})`,
      sub: `${q.serviceName || 'Repair Work'} • ${formatInr(q.quotePrice)}`,
      date: q.createdAt || q.created_at,
    })),
    {
      id: 'emp_sync',
      badge: vendorProfile.empanelmentStatus || vendorProfile.status || 'ACTIVE',
      title: t('Vendor Empanelment Profile Active', 'वेंडर पार्टनर प्रोफ़ाइल सक्रिय'),
      sub: `${vendorProfile.empanelmentTrackingId || vendorProfile.id} • ${vendorProfile.businessName}`,
      date: vendorProfile.syncedAt || vendorProfile.created_at,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6">
        <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#dc2626]">AUDIT TIMELINE</span>
        <h2 className="text-lg sm:text-xl font-black text-slate-950">{t('Activity & Work Audit Timeline', 'गतिविधि इतिहास')}</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          {t('Live log of quotation dispatches, submitted bids, assignments, and empanelment milestones.', 'कोटेशन अनुरोध, बोलियां, कार्य आवंटन और एम्पैनलमेंट स्थिति का लाइव इतिहास।')}
        </p>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
        {events.map((ev) => (
          <div key={ev.id} className="flex items-start gap-3.5 pb-4 border-b border-slate-100 last:border-0 last:pb-0">
            <div className="w-8 h-8 rounded-xl bg-red-50 text-[#dc2626] flex items-center justify-center shrink-0 mt-0.5">
              <Clock className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-xs sm:text-sm font-bold text-slate-950">{ev.title}</h3>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-slate-100 text-slate-700">
                  {ev.badge}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">{ev.sub}</p>
              {ev.date && (
                <p className="text-[10px] font-mono text-slate-400 mt-1">
                  {new Date(ev.date).toLocaleString('en-IN')}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
