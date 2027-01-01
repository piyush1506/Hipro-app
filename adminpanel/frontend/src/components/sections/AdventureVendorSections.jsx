import React, { useState } from 'react';
import {
  Compass,
  Ticket,
  Users,
  Banknote,
  Calendar,
  Clock,
  MapPin,
  PhoneCall,
  MessageCircle,
  UserCheck,
  Printer,
  ShieldCheck,
  ExternalLink,
  ArrowRight,
  FolderOpen,
  Star,
  CheckCircle2,
  Lock,
  Layers,
  Plus,
  X,
} from 'lucide-react';
import {
  VendorProfileImageControl,
  getVendorVerificationState,
} from './HiproVendorPortalSections.jsx';

const CANONICAL_HOST = 'https://www.hindustanprojects.in';

function formatInr(amount) {
  const num = Number(amount || 0);
  return `₹${(Number.isFinite(num) ? num : 0).toLocaleString('en-IN')}`;
}

/**
 * Distinct Adventure & Tourism Operator Dashboard (completely separate from Construction Dashboard).
 */
export function AdventureVendorDashboardOverview({
  vendorProfile,
  adventureBookings = [],
  adventureExperiences = [],
  onSelectTab,
  onUpdateBookingStatus,
  onOpenWhatsAppTraveler,
  t,
}) {
  const verState = getVendorVerificationState(vendorProfile);
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL | CONFIRMED | CHECKED_IN | COMPLETED | CANCELLED
  const [sortBy, setSortBy] = useState('NEWEST'); // NEWEST | DATE | AMOUNT_DESC | AMOUNT_ASC | GUESTS
  const [searchQuery, setSearchQuery] = useState('');

  const normStatus = (b) => String(b.status || 'CONFIRMED').toUpperCase();
  const amountOf = (b) => Number(b.totalAmount || b.price) || 0;
  const guestsOf = (b) => Number(b.guests || b.guestsCount) || 1;

  const confirmedBookings = adventureBookings.filter((b) => normStatus(b) === 'CONFIRMED');
  const checkedInBookings = adventureBookings.filter((b) => normStatus(b) === 'CHECKED_IN');
  const pastBookings = adventureBookings.filter((b) =>
    ['COMPLETED', 'CHECKED_IN'].includes(normStatus(b))
  );
  const totalTravelers = adventureBookings.reduce((sum, b) => sum + guestsOf(b), 0);
  const checkedInTravelers = pastBookings.reduce((sum, b) => sum + guestsOf(b), 0);
  const totalRevenue = adventureBookings
    .filter((b) => normStatus(b) !== 'CANCELLED')
    .reduce((sum, b) => sum + amountOf(b), 0);
  const pastRevenue = pastBookings.reduce((sum, b) => sum + amountOf(b), 0);

  const operatorExperiences = adventureExperiences.filter((exp) => {
    if (exp.vendorId && vendorProfile?.id && exp.vendorId === vendorProfile.id) return true;
    const vCity = String(vendorProfile?.city || '').trim().toLowerCase();
    const eCity = String(exp.city || '').trim().toLowerCase();
    return Boolean(vCity && eCity && eCity.includes(vCity));
  });

  const filteredBookings = adventureBookings
    .filter((b) => {
      if (statusFilter === 'PAST') {
        if (!['COMPLETED', 'CHECKED_IN'].includes(normStatus(b))) return false;
      } else if (statusFilter !== 'ALL' && normStatus(b) !== statusFilter) {
        return false;
      }
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        String(b.bookingCode || b.id || '').toLowerCase().includes(q) ||
        String(b.experienceTitle || '').toLowerCase().includes(q) ||
        String(b.travelerName || '').toLowerCase().includes(q) ||
        String(b.travelerPhone || '').toLowerCase().includes(q) ||
        String(b.travelDate || '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'AMOUNT_DESC':
          return amountOf(b) - amountOf(a);
        case 'AMOUNT_ASC':
          return amountOf(a) - amountOf(b);
        case 'GUESTS':
          return guestsOf(b) - guestsOf(a);
        case 'DATE':
          return String(b.travelDate || '').localeCompare(String(a.travelDate || ''));
        case 'NEWEST':
        default:
          return String(b.createdAt || b.travelDate || b.id || '').localeCompare(
            String(a.createdAt || a.travelDate || a.id || '')
          );
      }
    });

  return (
    <div className="space-y-5">
      {/* 1. CLEAN KPI SUMMARY (Total Passes, Awaiting Check-In, Checked-In/Past, Revenue) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className="text-left bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between space-y-2 hover:border-teal-300 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t('Total Passes', 'कुल पास')}
            </span>
            <Ticket className="w-5 h-5 text-[#0F766E]" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-[#007AFF]">{adventureBookings.length}</div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {totalTravelers} {t('Total Travelers', 'कुल यात्री')}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('CONFIRMED')}
          className="text-left bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between space-y-2 hover:border-amber-300 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t('Awaiting Check-In', 'चेक-इन बकाया')}
            </span>
            <Clock className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-slate-950">{confirmedBookings.length}</div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {t('Upcoming confirmed', 'आगामी बुकिंग')}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('PAST')}
          className="text-left bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between space-y-2 hover:border-emerald-300 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t('Checked-In / Past', 'चेक-इन पूर्ण')}
            </span>
            <UserCheck className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-emerald-700">{pastBookings.length}</div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {checkedInTravelers} {t('guests checked in', 'यात्री चेक-इन')} ({checkedInBookings.length} {t('active', 'सक्रिय')})
            </p>
          </div>
        </button>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t('Total Revenue', 'कुल आय')}
            </span>
            <Banknote className="w-5 h-5 text-[#007AFF]" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-slate-950">{formatInr(totalRevenue)}</div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {t('Past revenue:', 'पिछली आय:')} <span className="font-bold text-emerald-700">{formatInr(pastRevenue)}</span>
            </p>
          </div>
        </div>
      </div>

      {/* 2. BOOKINGS LIST (Filter + Sort + Search) */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-black text-sm sm:text-base text-[#007AFF]">
              {t('Bookings & Past Passes', 'बुकिंग और पिछले पास')} ({filteredBookings.length})
            </h2>
            <p className="text-[11px] text-slate-500">
              {t('Sort and filter upcoming, checked-in, and completed guest bookings.', 'आगामी, चेक-इन और पूरी हुई बुकिंग देखें और सॉर्ट करें।')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectTab('adventure')}
            className="text-xs font-bold text-[#0F766E] hover:underline shrink-0 self-start sm:self-auto"
          >
            {t('Open Full Passes →', 'सभी पास देखें →')}
          </button>
        </div>

        {/* Filter / Sort / Search Controls */}
        <div className="flex flex-col md:flex-row gap-2.5 md:items-center justify-between">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'ALL', label: t('All', 'सभी') },
              { id: 'CONFIRMED', label: t('Upcoming', 'आगामी') },
              { id: 'CHECKED_IN', label: t('Checked-In', 'चेक-इन') },
              { id: 'PAST', label: t('Past / Done', 'पूर्ण') },
              { id: 'CANCELLED', label: t('Cancelled', 'रद्द') },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors ${
                  statusFilter === pill.id
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('Search pass, guest, activity...', 'पास, यात्री, एक्टिविटी खोजें...')}
              className="w-full sm:w-48 px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#0F766E]"
            />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort bookings"
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-[#0F766E]"
            >
              <option value="NEWEST">{t('Sort: Newest', 'नया पहले')}</option>
              <option value="DATE">{t('Sort: Travel Date', 'यात्रा तिथि')}</option>
              <option value="AMOUNT_DESC">{t('Sort: Amount High → Low', 'राशि ज्यादा → कम')}</option>
              <option value="AMOUNT_ASC">{t('Sort: Amount Low → High', 'राशि कम → ज्यादा')}</option>
              <option value="GUESTS">{t('Sort: Most Guests', 'अधिक यात्री')}</option>
            </select>
          </div>
        </div>

        {!verState.isApproved ? (
          <div className="p-6 rounded-2xl border border-dashed border-amber-300 bg-amber-50/40 text-center space-y-2 text-xs">
            <Lock className="w-6 h-6 text-amber-600 mx-auto" />
            <p className="font-bold text-slate-900">
              {t('Bookings Unlock After Operator Verification', 'प्रोफ़ाइल सत्यापन के बाद बुकिंग खुलेंगी')}
            </p>
            <p className="text-slate-600">
              {t('Complete your KYC in the Profile tab to receive traveler bookings.', 'यात्री बुकिंग प्राप्त करने के लिए प्रोफ़ाइल टैब में KYC पूरा करें।')}
            </p>
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="p-8 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
            <Ticket className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            {t('No bookings match this filter.', 'इस फ़िल्टर में कोई बुकिंग नहीं मिली।')}
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredBookings.map((b) => {
              const statusUp = normStatus(b);
              return (
                <div
                  key={b.id || b.bookingCode}
                  className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[10px] font-bold text-[#007AFF] bg-white border border-slate-200 px-2 py-0.5 rounded">
                        {b.bookingCode || b.id}
                      </span>
                      <span className="font-bold text-slate-900 truncate">{b.experienceTitle}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          statusUp === 'CONFIRMED'
                            ? 'bg-amber-100 text-amber-800'
                            : statusUp === 'CHECKED_IN'
                            ? 'bg-emerald-100 text-emerald-800'
                            : statusUp === 'COMPLETED'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {statusUp}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                      <span><strong>{b.travelerName}</strong> ({guestsOf(b)} Guests)</span>
                      <span>• {b.travelDate} ({b.timeSlot})</span>
                      <span className="font-mono font-bold text-[#0F766E]">{formatInr(amountOf(b))}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                    {b.travelerPhone && (
                      <a
                        href={`tel:${b.travelerPhone}`}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <PhoneCall className="w-3 h-3" />
                        <span>Call</span>
                      </a>
                    )}
                    {onOpenWhatsAppTraveler && (
                      <button
                        type="button"
                        onClick={() => onOpenWhatsAppTraveler(b)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>WhatsApp</span>
                      </button>
                    )}
                    {statusUp === 'CONFIRMED' && onUpdateBookingStatus && (
                      <button
                        type="button"
                        onClick={() => onUpdateBookingStatus(b.id || b.bookingCode, 'CHECKED_IN')}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#0D9488] text-white text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <UserCheck className="w-3 h-3" />
                        <span>Check-In</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. RECENT ACTIVITIES */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-4 sm:p-6 space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="font-black text-sm text-[#007AFF]">{t('Recent Activities', 'हाल की एक्टिविटीज़')}</h2>
          <button
            type="button"
            onClick={() => onSelectTab('experiences')}
            className="text-xs font-bold text-[#0F766E] hover:underline"
          >
            {t('Manage Catalog →', 'कैटलॉग देखें →')}
          </button>
        </div>

        {operatorExperiences.length === 0 ? (
          <p className="text-xs text-slate-400">
            {t('No activities listed yet. Add one from the Activity Catalog tab.', 'अभी कोई एक्टिविटी नहीं है। कैटलॉग टैब से जोड़ें।')}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {operatorExperiences.slice(0, 6).map((exp) => {
              const expBookings = adventureBookings.filter(
                (b) => b.experienceId === exp.id || (b.experienceTitle && b.experienceTitle === exp.title)
              );
              const expGuests = expBookings.reduce((sum, b) => sum + guestsOf(b), 0);
              return (
                <div
                  key={exp.id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center gap-3 text-xs"
                >
                  {exp.imageUrl ? (
                    <img
                      src={exp.imageUrl}
                      alt={exp.title}
                      className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-lg bg-teal-50 text-[#0F766E] flex items-center justify-center shrink-0">
                      <Compass className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="font-bold text-slate-900 truncate">{exp.title}</p>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                          exp.isActive === false
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {exp.isActive === false ? t('Pending', 'लंबित') : t('Live', 'लाइव')}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      {exp.city} • {expBookings.length} {t('passes', 'पास')} • {expGuests} {t('guests', 'यात्री')}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-[#0F766E] shrink-0">
                    {formatInr(exp.startingPrice || exp.price)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Operator Smart ID Card + Quick Workflows — shifted to the Profile tab.
 */
export function AdventureOperatorProfileExtras({
  vendorProfile,
  onSelectTab,
  onOpenSmartCard,
  t,
}) {
  const verState = getVendorVerificationState(vendorProfile);
  const trackingId = vendorProfile?.empanelmentTrackingId || '';

  return (
    <div className="space-y-4 mt-4 pt-4 border-t border-slate-200">
      {/* Operator Smart ID Card */}
      <div className="bg-slate-50 rounded-2xl p-4 sm:p-5 space-y-3 border border-slate-200 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1.5 flex">
          <div className="bg-[#007AFF] flex-1" />
          <div className="bg-[#0F766E] w-1/3" />
        </div>
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[#0F766E] text-white flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <span className="font-mono text-xs font-black text-[#007AFF]">OPERATOR SMART ID</span>
          </div>
          <span
            className={`px-2 py-0.5 rounded-full border text-[9px] font-black uppercase ${
              verState.isApproved
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {verState.isApproved ? 'VERIFIED' : verState.empStatus}
          </span>
        </div>
        <div>
          <h3 className="font-black text-sm text-[#007AFF] truncate">
            {vendorProfile?.businessName || vendorProfile?.name}
          </h3>
          <p className="text-xs text-[#0F766E] font-bold mt-0.5 truncate">
            {vendorProfile?.specialization || 'Adventure Activities'} • {vendorProfile?.city || 'Base Camp'}
          </p>
        </div>
        <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600 font-mono">
          <span className="font-bold text-slate-800 truncate">ID: {trackingId || '—'}</span>
          {Number(vendorProfile?.rating) > 0 && <span>★ {vendorProfile.rating}</span>}
        </div>
        <button
          type="button"
          onClick={onOpenSmartCard}
          className="w-full py-2.5 rounded-xl bg-[#007AFF] hover:bg-blue-700 text-white text-xs font-black flex items-center justify-center gap-2 transition-colors"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>{t('View & Print Smart Card', 'स्मार्ट कार्ड देखें')}</span>
        </button>
      </div>

      {/* Operator Workflows */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          {t('Operator Workflows', 'ऑपरेटर कार्य')}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => onSelectTab('adventure')}
            className="text-left p-3.5 rounded-xl border border-slate-200 bg-white hover:border-teal-300 flex items-center gap-3 text-xs font-bold text-slate-800"
          >
            <Ticket className="w-4 h-4 text-[#0F766E] shrink-0" />
            <span>{t('Guest Check-Ins', 'यात्री चेक-इन')}</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('experiences')}
            className="text-left p-3.5 rounded-xl border border-slate-200 bg-white hover:border-teal-300 flex items-center gap-3 text-xs font-bold text-slate-800"
          >
            <Compass className="w-4 h-4 text-[#007AFF] shrink-0" />
            <span>{t('Activity Listings', 'एक्टिविटी लिस्टिंग')}</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('documents')}
            className="text-left p-3.5 rounded-xl border border-slate-200 bg-white hover:border-teal-300 flex items-center gap-3 text-xs font-bold text-slate-800"
          >
            <FolderOpen className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{t('Documents & KYC', 'दस्तावेज़ और KYC')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Adventure Catalog & Slot Availability Tab (`experiences` in Adventure Sidebar).
 */
export function AdventureExperiencesCatalogTab({
  vendorProfile,
  adventureExperiences = [],
  adventureBookings = [],
  onRefreshExperiences,
  apiBase = '',
  t,
}) {
  const [scopeFilter, setScopeFilter] = useState('MATCHED'); // 'MATCHED' | 'ALL'
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'LIVE' | 'PENDING'
  const [sortBy, setSortBy] = useState('NEWEST'); // 'NEWEST' | 'PRICE_ASC' | 'PRICE_DESC' | 'NAME' | 'PASSES'
  const [catalogSearch, setCatalogSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState({ type: '', text: '' });
  const [form, setForm] = useState({
    title: '',
    category: vendorProfile?.specialization || 'Adventure',
    city: vendorProfile?.city || '',
    startingPrice: '',
    originalPrice: '',
    duration: '',
    reportingPoint: '',
    slots: '',
    tagline: '',
    imageUrl: '',
  });

  const handleSubmitActivity = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.city.trim() || !form.startingPrice || Number(form.startingPrice) <= 0) {
      setFormMsg({ type: 'error', text: t('Title, city, and a valid price are required.', 'शीर्षक, शहर और सही मूल्य दर्ज करें।') });
      return;
    }
    setSubmitting(true);
    setFormMsg({ type: '', text: '' });
    try {
      const res = await fetch(`${apiBase}/api/v1/ent/vendor/experiences`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.title.trim(),
          category: form.category.trim(),
          city: form.city.trim(),
          startingPrice: Number(form.startingPrice),
          originalPrice: form.originalPrice ? Number(form.originalPrice) : undefined,
          duration: form.duration.trim(),
          reportingPoint: form.reportingPoint.trim(),
          slots: form.slots.split(',').map((s) => s.trim()).filter(Boolean),
          tagline: form.tagline.trim(),
          imageUrl: form.imageUrl.trim(),
        }),
      });
      const rawText = await res.text();
      let data = null;
      try { data = JSON.parse(rawText); } catch (_) {}
      if (!data) {
        setFormMsg({ type: 'error', text: res.status === 404 ? t('Backend is not updated yet (404). Please deploy the latest backend on Render.', 'बैकएंड अपडेट नहीं है (404)। कृपया Render पर लेटेस्ट कोड डिप्लॉय करें।') : t(`Server error (HTTP ${res.status}). Please retry.`, `सर्वर त्रुटि (HTTP ${res.status})। पुनः प्रयास करें।`) });
        return;
      }
      if (!res.ok || !data.success) {
        setFormMsg({ type: 'error', text: data.message || t('Failed to submit activity.', 'एक्टिविटी सबमिट नहीं हुई।') });
        return;
      }
      setFormMsg({ type: 'success', text: data.message || t('Submitted for Super Admin approval!', 'सुपर एडमिन की मंजूरी के लिए भेज दिया गया!') });
      setForm({
        title: '',
        category: vendorProfile?.specialization || 'Adventure',
        city: vendorProfile?.city || '',
        startingPrice: '',
        originalPrice: '',
        duration: '',
        reportingPoint: '',
        slots: '',
        tagline: '',
        imageUrl: '',
      });
      if (onRefreshExperiences) onRefreshExperiences();
      setTimeout(() => { setShowAddModal(false); setFormMsg({ type: '', text: '' }); }, 1400);
    } catch (err) {
      setFormMsg({ type: 'error', text: err.message || t('Network error. Please retry.', 'नेटवर्क त्रुटि। पुनः प्रयास करें।') });
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = scopeFilter === 'ALL'
    ? adventureExperiences
    : adventureExperiences.filter((exp) => {
        if (exp.vendorId && vendorProfile?.id && exp.vendorId === vendorProfile.id) return true;
        const vCity = String(vendorProfile?.city || '').trim().toLowerCase();
        const eCity = String(exp.city || '').trim().toLowerCase();
        const vSpec = String(vendorProfile?.specialization || '').trim().toLowerCase();
        const eCat = String(exp.category || exp.title || '').trim().toLowerCase();
        return Boolean(
          (vCity && eCity && eCity.includes(vCity)) ||
          (vSpec && eCat && (vSpec.includes(eCat) || eCat.includes(vSpec.split(' ')[0])))
        );
      });

  const passesFor = (exp) => adventureBookings.filter(
    (b) => b.experienceId === exp.id || (b.experienceTitle && b.experienceTitle === exp.title)
  ).length;
  const filteredSorted = filtered
    .filter((exp) => {
      if (statusFilter === 'LIVE' && exp.isActive === false) return false;
      if (statusFilter === 'PENDING' && exp.isActive !== false) return false;
      const q = catalogSearch.trim().toLowerCase();
      if (!q) return true;
      return String(exp.title || '').toLowerCase().includes(q) || String(exp.city || '').toLowerCase().includes(q) || String(exp.category || '').toLowerCase().includes(q);
    })
    .sort((a, b) => {
      if (sortBy === 'PRICE_ASC') return (Number(a.startingPrice || a.price) || 0) - (Number(b.startingPrice || b.price) || 0);
      if (sortBy === 'PRICE_DESC') return (Number(b.startingPrice || b.price) || 0) - (Number(a.startingPrice || a.price) || 0);
      if (sortBy === 'NAME') return String(a.title || '').localeCompare(String(b.title || ''));
      if (sortBy === 'PASSES') return passesFor(b) - passesFor(a);
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#0F766E]">
            ADVENTURE CATALOG &amp; REPORTING SLOTS
          </span>
          <h2 className="text-lg sm:text-xl font-black text-[#007AFF]">
            {t('Activity Catalog & Time Slots', 'एक्टिविटी कैटलॉग और स्लॉट')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t(
              'Live adventure experiences, per-person pricing, durations & guest booking counts.',
              'लाइव एडवेंचर एक्टिविटीज़, प्रति व्यक्ति मूल्य और स्लॉट समय।'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs font-bold">
            <button
              type="button"
              onClick={() => setScopeFilter('MATCHED')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                scopeFilter === 'MATCHED' ? 'bg-white text-[#007AFF] shadow-xs' : 'text-slate-600'
              }`}
            >
              {t('My Region / Trade', 'मेरा क्षेत्र')}
            </button>
            <button
              type="button"
              onClick={() => setScopeFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                scopeFilter === 'ALL' ? 'bg-white text-[#007AFF] shadow-xs' : 'text-slate-600'
              }`}
            >
              {t('All Platform', 'सभी एक्टिविटी')} ({adventureExperiences.length})
            </button>
          </div>
          <button
            type="button"
            onClick={() => { setFormMsg({ type: '', text: '' }); setShowAddModal(true); }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-xs font-bold text-white shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            {t('Add Activity', 'एक्टिविटी जोड़ें')}
          </button>
          {onRefreshExperiences && (
            <button
              type="button"
              onClick={onRefreshExperiences}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
            >
              {t('Sync Catalog', 'सिंक करें')}
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 justify-between">
        <div className="flex items-center gap-1.5">
          {[['ALL', t('All', 'सभी')], ['LIVE', t('Live', 'लाइव')], ['PENDING', t('Pending Approval', 'लंबित')]].map(([id, lbl]) => (
            <button key={id} type="button" onClick={() => setStatusFilter(id)} className={`px-3 py-1.5 rounded-full text-[11px] font-bold border ${statusFilter === id ? 'bg-[#0F766E] text-white border-[#0F766E]' : 'bg-white text-slate-600 border-slate-200'}`}>{lbl}</button>
          ))}
        </div>
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap w-full sm:w-auto">
          <input type="search" value={catalogSearch} onChange={(e) => setCatalogSearch(e.target.value)} placeholder={t('Search activity, city...', 'एक्टिविटी, शहर खोजें...')} className="flex-1 sm:w-48 px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0F766E]" />
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort activities" className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-700">
            <option value="NEWEST">{t('Sort: Newest', 'नया पहले')}</option>
            <option value="PRICE_ASC">{t('Sort: Price Low → High', 'मूल्य कम → ज्यादा')}</option>
            <option value="PRICE_DESC">{t('Sort: Price High → Low', 'मूल्य ज्यादा → कम')}</option>
            <option value="PASSES">{t('Sort: Most Passes', 'अधिक पास')}</option>
            <option value="NAME">{t('Sort: Name A–Z', 'नाम A–Z')}</option>
          </select>
        </div>
      </div>

      {filteredSorted.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2 text-xs text-slate-500">
          <Compass className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="font-bold text-slate-700">{t('No experiences found in this view', 'इस श्रेणी में कोई एक्टिविटी नहीं मिली')}</p>
          <p>{t('Switch to "All Platform" or contact Super Admin to link new experiences to your operator ID.', 'सभी एक्टिविटी देखने के लिए ऊपर टैब बदलें या सुपर एडमिन से संपर्क करें।')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSorted.map((exp) => {
            const bookingsForExp = adventureBookings.filter(
              (b) => b.experienceId === exp.id || (b.experienceTitle && b.experienceTitle === exp.title)
            ).length;
            const slots = Array.isArray(exp.slots) ? exp.slots : [];
            return (
              <div
                key={exp.id}
                className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="h-36 bg-slate-100 relative overflow-hidden">
                    {exp.imageUrl ? (
                      <img src={exp.imageUrl} alt={exp.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <Compass className="w-8 h-8" />
                      </div>
                    )}
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-white/95 text-[#007AFF] border border-slate-200">
                      {exp.category || 'Adventure'}
                    </span>
                    <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#0F766E] text-white">
                      {formatInr(exp.startingPrice || exp.price)} / Guest
                    </span>
                  </div>

                  <div className="p-4 space-y-2">
                    <h3 className="font-black text-sm text-[#007AFF] line-clamp-1">{exp.title}</h3>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#0F766E]" />
                        {exp.city}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {exp.duration || 'Flexible'}
                      </span>
                      {exp.rating && (
                        <span className="inline-flex items-center gap-0.5 text-amber-600 font-bold">
                          <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                          {exp.rating}
                        </span>
                      )}
                    </div>

                    {slots.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {slots.slice(0, 4).map((s, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-semibold"
                          >
                            {typeof s === 'string' ? s : s.time || s.label || 'Slot'}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-semibold flex items-center gap-1">
                    <Ticket className="w-3.5 h-3.5 text-[#0F766E]" />
                    {bookingsForExp} {t('Passes Issued', 'जारी पास')}
                  </span>
                  {exp.isActive === false ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                      <Clock className="w-3.5 h-3.5" />
                      {exp.approvalStatus === 'PENDING_APPROVAL' ? t('Pending Approval', 'मंजूरी लंबित') : t('Hidden', 'छुपा हुआ')}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {t('Live', 'लाइव')}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-slate-900">{t('Add New Adventure Activity', 'नई एडवेंचर एक्टिविटी जोड़ें')}</h3>
                <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-1.5">
                  {t('This activity will stay hidden from customers until Super Admin reviews and approves it.', 'यह एक्टिविटी सुपर एडमिन की मंजूरी के बाद ही ग्राहकों को दिखेगी।')}
                </p>
              </div>
              <button type="button" onClick={() => setShowAddModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>

            {formMsg.text && (
              <div className={`text-xs font-semibold px-3 py-2 rounded-xl border ${formMsg.type === 'success' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
                {formMsg.text}
              </div>
            )}

            <form onSubmit={handleSubmitActivity} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('Activity Title *', 'एक्टिविटी का नाम *')}</label>
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Rishikesh River Rafting 16km" className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-[#0F766E]" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('Category', 'श्रेणी')}</label>
                  <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="River Rafting" className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-[#0F766E]" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('City *', 'शहर *')}</label>
                  <input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Rishikesh" className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-[#0F766E]" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('Price per Guest (₹) *', 'प्रति व्यक्ति मूल्य (₹) *')}</label>
                  <input required type="number" min="1" value={form.startingPrice} onChange={(e) => setForm({ ...form, startingPrice: e.target.value })} placeholder="999" className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-[#0F766E]" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('Original Price (₹)', 'MRP (₹)')}</label>
                  <input type="number" min="1" value={form.originalPrice} onChange={(e) => setForm({ ...form, originalPrice: e.target.value })} placeholder="1499" className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-[#0F766E]" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('Duration', 'अवधि')}</label>
                  <input value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder="2 Hours" className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-[#0F766E]" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('Reporting Point', 'रिपोर्टिंग पॉइंट')}</label>
                  <input value={form.reportingPoint} onChange={(e) => setForm({ ...form, reportingPoint: e.target.value })} placeholder="Shivpuri Base Camp" className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-[#0F766E]" />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('Time Slots (comma-separated)', 'समय स्लॉट (कॉमा से अलग करें)')}</label>
                <input value={form.slots} onChange={(e) => setForm({ ...form, slots: e.target.value })} placeholder="07:00 AM, 10:30 AM, 02:30 PM" className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-[#0F766E]" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('Short Description / Tagline', 'संक्षिप्त विवरण')}</label>
                <textarea rows={2} value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} placeholder="Thrilling Grade III-IV rapids with certified guides" className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-[#0F766E]" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('Cover Image URL (optional)', 'इमेज लिंक (वैकल्पिक)')}</label>
                <input type="url" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="https://..." className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-[#0F766E]" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAddModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50">{t('Cancel', 'रद्द करें')}</button>
                <button type="submit" disabled={submitting} className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] disabled:opacity-60 font-bold text-white">
                  {submitting ? t('Submitting...', 'भेजा जा रहा है...') : t('Submit for Approval', 'मंजूरी के लिए भेजें')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
