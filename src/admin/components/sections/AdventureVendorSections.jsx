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
} from 'lucide-react';
import {
  ProfileVerificationCard,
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
  apiBase = '',
  onSelectTab,
  onOpenSmartCard,
  onRefreshProfile,
  onProfileUpdated,
  onUpdateBookingStatus,
  onOpenWhatsAppTraveler,
  showToastMsg,
  t,
}) {
  const verState = getVendorVerificationState(vendorProfile);
  const trackingId = vendorProfile.empanelmentTrackingId || '';

  const confirmedBookings = adventureBookings.filter(
    (b) => String(b.status || 'CONFIRMED').toUpperCase() === 'CONFIRMED'
  );
  const completedBookings = adventureBookings.filter((b) =>
    ['CHECKED_IN', 'COMPLETED'].includes(String(b.status || '').toUpperCase())
  );
  const totalTravelers = adventureBookings.reduce(
    (sum, b) => sum + (Number(b.guests) || 1),
    0
  );
  const totalRevenue = adventureBookings.reduce(
    (sum, b) => sum + (Number(b.totalAmount || b.price) || 0),
    0
  );

  const operatorExperiences = adventureExperiences.filter((exp) => {
    if (exp.vendorId && vendorProfile.id && exp.vendorId === vendorProfile.id) return true;
    const vCity = String(vendorProfile.city || '').trim().toLowerCase();
    const eCity = String(exp.city || '').trim().toLowerCase();
    return Boolean(vCity && eCity && eCity.includes(vCity));
  });

  return (
    <div className="space-y-6">
      {/* Live Profile Verification Status Banner & 4-Step Checklist */}
      <ProfileVerificationCard
        vendorProfile={vendorProfile}
        onSelectTab={onSelectTab}
        onRefreshProfile={onRefreshProfile}
        accent="adventure"
        t={t}
      />

      {/* 1. ADVENTURE OPERATOR HEADER CARD (Minimal pine-teal + navy palette, no gradients) */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-4 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <VendorProfileImageControl
              vendorProfile={vendorProfile}
              apiBase={apiBase}
              onProfileUpdated={onProfileUpdated}
              showToastMsg={showToastMsg}
              variant="dashboard"
              accent="adventure"
              t={t}
            />
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                {trackingId && (
                  <span className="font-mono text-xs font-bold text-[#0F766E] bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-lg">
                    {trackingId}
                  </span>
                )}
                <span
                  className={`px-2.5 py-0.5 rounded-lg text-xs font-black uppercase tracking-wider border ${
                    verState.isApproved
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : verState.isDocsRequested
                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                      : 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  {verState.isApproved
                    ? t('VERIFIED OPERATOR', 'सत्यापित ऑपरेटर')
                    : verState.empStatus.replace(/_/g, ' ')}
                </span>
                <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase bg-slate-900 text-white inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-teal-400" />
                  <span>{vendorProfile.city || 'Base Camp'}</span>
                </span>
              </div>

              <h1 className="text-xl sm:text-2xl font-black text-[#0F2C59] tracking-tight truncate">
                {vendorProfile.businessName || vendorProfile.name || t('Adventure Dashboard', 'एडवेंचर डैशबोर्ड')}
              </h1>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 pt-2 lg:pt-0 shrink-0">
            <button
              type="button"
              onClick={onOpenSmartCard}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#0B2545] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <Printer className="w-4 h-4 text-teal-300" />
              <span>{t('Operator Smart ID', 'ऑपरेटर स्मार्ट ID')}</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('experiences')}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <Compass className="w-4 h-4 text-[#0F766E]" />
              <span>{t('Activity Catalog', 'एक्टिविटी कैटलॉग')}</span>
            </button>

            {verState.isApproved ? (
              <button
                type="button"
                onClick={() => onSelectTab('adventure')}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D9488] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Ticket className="w-4 h-4" />
                <span>{t('Manage Passes & Check-In', 'पास और चेक-इन देखें')}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSelectTab('documents')}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Lock className="w-4 h-4 text-amber-600" />
                <span>{t('Complete Verification', 'सत्यापन पूरा करें')}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. ADVENTURE KPI METRICS GRID (4 flat white cards) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onSelectTab('adventure')}
          className="text-left bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between space-y-3 hover:border-teal-300 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t('Total Passes', 'कुल पास')}
            </span>
            <Ticket className="w-5 h-5 text-[#0F766E]" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-[#0F2C59]">{adventureBookings.length}</div>
            <p className="text-[11px] text-slate-500 mt-0.5">{totalTravelers} {t('Total Travelers', 'कुल यात्री')}</p>
          </div>
          <div className="text-[10px] font-bold text-[#0F766E] flex items-center gap-1">
            <span>{t('Open Guest Passes', 'सभी पास देखें')}</span>
            <ArrowRight className="w-3 h-3" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('adventure')}
          className="text-left bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between space-y-3 hover:border-teal-300 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t('Awaiting Arrival', 'चेक-इन बकाया')}
            </span>
            <Clock className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-slate-950">{confirmedBookings.length}</div>
            <p className="text-[11px] text-slate-500 mt-0.5">{t('Confirmed slots due', 'पुष्ट स्लॉट बुकिंग')}</p>
          </div>
          <div className="text-[10px] font-bold text-amber-700">{t('Ready at base camp', 'बेस-कैंप पर स्वागत करें')}</div>
        </button>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t('Checked-In / Done', 'चेक-इन पूर्ण')}
            </span>
            <UserCheck className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-emerald-700">{completedBookings.length}</div>
            <p className="text-[11px] text-slate-500 mt-0.5">{t('Completed sessions', 'पूर्ण किए गए सत्र')}</p>
          </div>
          <div className="text-[10px] font-bold text-slate-600">
            ★ {vendorProfile.rating || 4.8} {t('Guest Rating', 'यात्री रेटिंग')}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t('Pass Revenue', 'कुल पास आय')}
            </span>
            <Banknote className="w-5 h-5 text-[#0F2C59]" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-slate-950">{formatInr(totalRevenue)}</div>
            <p className="text-[11px] text-slate-500 mt-0.5">{operatorExperiences.length} {t('Listed Activities', 'सूचीबद्ध एक्टिविटी')}</p>
          </div>
          <div className="text-[10px] font-bold text-[#0F2C59]">{t('Live settlements', 'लाइव बुकिंग राशि')}</div>
        </div>
      </div>

      {/* 3. OPERATIONS WORKSPACE + CREDENTIAL SIDEBAR */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Quick Adventure Workflows */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-4 sm:p-6 space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {t('Operator Workflows', 'ऑपरेटर कार्य')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => onSelectTab('adventure')}
                className="text-left p-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 hover:bg-teal-50/50 hover:border-teal-200 transition-colors flex flex-col justify-between space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#0F766E] border border-teal-200 flex items-center justify-center">
                  <Ticket className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-xs text-slate-900">{t('Guest Check-Ins', 'यात्री चेक-इन')}</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {t('Scan pass ID, confirm slot arrival & send camp directions.', 'पास नंबर देखें और यात्रियों को चेक-इन करें।')}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onSelectTab('experiences')}
                className="text-left p-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 hover:bg-teal-50/50 hover:border-teal-200 transition-colors flex flex-col justify-between space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#0F2C59] border border-slate-200 flex items-center justify-center">
                  <Compass className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-xs text-slate-900">{t('Activity Listings', 'एक्टिविटी लिस्टिंग')}</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {t('View base prices, reporting camp details & daily slots.', 'एक्टिविटी दरें, स्लॉट और बेस-कैंप देखें।')}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onSelectTab('documents')}
                className="text-left p-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 hover:bg-teal-50/50 hover:border-teal-200 transition-colors flex flex-col justify-between space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center">
                  <FolderOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-xs text-slate-900">{t('Safety & KYC Vault', 'KYC और सेफ्टी दस्तावेज़')}</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {t('Review Aadhaar, PAN & verification clearance.', 'आधार, पैन और सत्यापन स्थिति जांचें।')}
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Upcoming Guest Arrivals Queue */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-black text-sm text-[#0F2C59]">
                  {t('Guest Arrivals & Live Pass Queue', 'आगामी यात्री और पास कतार')}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {t('Fast check-in & WhatsApp reporting instructions for active bookings.', 'सक्रिय बुकिंग के लिए त्वरित चेक-इन और संपर्क।')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectTab('adventure')}
                className="text-xs font-bold text-[#0F766E] hover:underline shrink-0"
              >
                {t('View All →', 'सभी देखें →')}
              </button>
            </div>

            {!verState.isApproved ? (
              <div className="p-6 rounded-2xl border border-dashed border-amber-300 bg-amber-50/40 text-center space-y-2 text-xs">
                <Lock className="w-6 h-6 text-amber-600 mx-auto" />
                <p className="font-bold text-slate-900">
                  {t('Guest Pass Queue Unlocks After Operator Verification', 'प्रोफ़ाइल सत्यापन के बाद यात्री पास खुलेंगे')}
                </p>
                <p className="text-slate-600">
                  {t('Once Admin verifies your KYC & safety record, traveler bookings will sync here live.', 'एडमिन द्वारा सत्यापन पूर्ण होते ही आपकी बुकिंग यहाँ दिखने लगेंगी।')}
                </p>
              </div>
            ) : adventureBookings.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                <Ticket className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                {t('No traveler bookings assigned yet.', 'अभी कोई यात्री बुकिंग आवंटित नहीं है।')}
              </div>
            ) : (
              <div className="space-y-2.5">
                {adventureBookings.slice(0, 4).map((b) => {
                  const statusUp = String(b.status || 'CONFIRMED').toUpperCase();
                  return (
                    <div
                      key={b.id || b.bookingCode}
                      className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[10px] font-bold text-[#0F2C59] bg-white border border-slate-200 px-2 py-0.5 rounded">
                            {b.bookingCode || b.id}
                          </span>
                          <span className="font-bold text-slate-900 truncate">{b.experienceTitle}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              statusUp === 'CONFIRMED'
                                ? 'bg-amber-100 text-amber-800'
                                : statusUp === 'CHECKED_IN'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {statusUp}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                          <span><strong>{b.travelerName}</strong> ({b.guests || 1} Guests)</span>
                          <span>• {b.travelDate} ({b.timeSlot})</span>
                          <span className="font-mono font-bold text-[#0F766E]">{formatInr(b.totalAmount || b.price)}</span>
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
        </div>

        {/* Right Column: Operator Smart ID + Listed Activities */}
        <div className="space-y-6">
          {/* Operator Credential Card (flat colors, zero gradients) */}
          <div className="bg-white rounded-2xl sm:rounded-3xl p-5 space-y-4 border border-slate-200 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1.5 flex">
              <div className="bg-[#0F2C59] flex-1" />
              <div className="bg-[#0F766E] w-1/3" />
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-[#0F766E] text-white flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </span>
                <span className="font-mono text-xs font-black text-[#0F2C59]">OPERATOR CREDENTIAL</span>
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
              <p className="text-[10px] text-slate-500 uppercase font-mono font-semibold">
                {t('Adventure Partner', 'एडवेंचर पार्टनर')}
              </p>
              <h3 className="font-black text-sm text-[#0F2C59] mt-0.5 truncate">
                {vendorProfile.businessName || vendorProfile.name}
              </h3>
              <p className="text-xs text-[#0F766E] font-bold mt-1 truncate">
                {vendorProfile.specialization || 'Adventure Activities'} • {vendorProfile.city || 'Base Camp'}
              </p>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-mono">
              <span className="font-bold text-slate-800 truncate">ID: {trackingId}</span>
              <span>★ {vendorProfile.rating || 4.8} Rating</span>
            </div>

            <button
              type="button"
              onClick={onOpenSmartCard}
              className="w-full py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#0B2545] text-white text-xs font-black flex items-center justify-center gap-2 transition-colors"
            >
              <Printer className="w-3.5 h-3.5 text-teal-300" />
              <span>{t('View & Print Smart Card', 'स्मार्ट कार्ड देखें')}</span>
            </button>
          </div>

          {/* Listed Experiences Quick Preview */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-sm text-[#0F2C59]">{t('Your Base Camp Activities', 'आपकी एक्टिविटीज़')}</h2>
              <button
                type="button"
                onClick={() => onSelectTab('experiences')}
                className="text-xs font-bold text-[#0F766E] hover:underline"
              >
                {t('Catalog →', 'सभी देखें →')}
              </button>
            </div>

            {operatorExperiences.length === 0 ? (
              <p className="text-xs text-slate-400">
                {t('No matching adventure listings linked to this city yet.', 'इस शहर के लिए कोई एक्टिविटी लिस्टिंग नहीं मिली।')}
              </p>
            ) : (
              <div className="space-y-2.5">
                {operatorExperiences.slice(0, 4).map((exp) => (
                  <div
                    key={exp.id}
                    className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center gap-3 text-xs"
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
                      <p className="font-bold text-slate-900 truncate">{exp.title}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {exp.city} • {exp.duration || 'Half Day'}
                      </p>
                    </div>
                    <span className="font-mono font-bold text-[#0F766E] shrink-0">
                      {formatInr(exp.startingPrice || exp.price)}
                    </span>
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
 * Adventure Catalog & Slot Availability Tab (`experiences` in Adventure Sidebar).
 */
export function AdventureExperiencesCatalogTab({
  vendorProfile,
  adventureExperiences = [],
  adventureBookings = [],
  onRefreshExperiences,
  t,
}) {
  const [scopeFilter, setScopeFilter] = useState('MATCHED'); // 'MATCHED' | 'ALL'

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

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#0F766E]">
            ADVENTURE CATALOG &amp; REPORTING SLOTS
          </span>
          <h2 className="text-lg sm:text-xl font-black text-[#0F2C59]">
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
                scopeFilter === 'MATCHED' ? 'bg-white text-[#0F2C59] shadow-xs' : 'text-slate-600'
              }`}
            >
              {t('My Region / Trade', 'मेरा क्षेत्र')}
            </button>
            <button
              type="button"
              onClick={() => setScopeFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                scopeFilter === 'ALL' ? 'bg-white text-[#0F2C59] shadow-xs' : 'text-slate-600'
              }`}
            >
              {t('All Platform', 'सभी एक्टिविटी')} ({adventureExperiences.length})
            </button>
          </div>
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

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2 text-xs text-slate-500">
          <Compass className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="font-bold text-slate-700">{t('No experiences found in this view', 'इस श्रेणी में कोई एक्टिविटी नहीं मिली')}</p>
          <p>{t('Switch to "All Platform" or contact Super Admin to link new experiences to your operator ID.', 'सभी एक्टिविटी देखने के लिए ऊपर टैब बदलें या सुपर एडमिन से संपर्क करें।')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((exp) => {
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
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-white/95 text-[#0F2C59] border border-slate-200">
                      {exp.category || 'Adventure'}
                    </span>
                    <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#0F766E] text-white">
                      {formatInr(exp.startingPrice || exp.price)} / Guest
                    </span>
                  </div>

                  <div className="p-4 space-y-2">
                    <h3 className="font-black text-sm text-[#0F2C59] line-clamp-1">{exp.title}</h3>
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
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {t('Active Listing', 'सक्रिय')}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
