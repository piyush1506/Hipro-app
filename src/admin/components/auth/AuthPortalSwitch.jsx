import React from 'react';
import { Building2, Compass, ShieldCheck, Store } from 'lucide-react';

/**
 * Mobile-first switcher between Vendor/Partner Auth (Construction & Adventure)
 * and Internal Staff/Operations Login (Super Admin, Engineers, Telecallers, Purchaser).
 */
export default function AuthPortalSwitch({
  activePortal = 'vendor', // 'vendor' | 'staff'
  vendorDomain = 'construction', // 'construction' | 'adventure'
  lang = 'en',
  onSelectVendor,
  onSelectStaff,
  onSelectConstruction,
  onSelectAdventure,
}) {
  const isStaff = activePortal === 'staff';
  const isAdv = vendorDomain === 'adventure';
  const isHi = lang === 'hi';

  const handleVendorTap = () => {
    if (!isStaff) return;
    if (onSelectVendor) {
      onSelectVendor();
    } else if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  const handleStaffTap = () => {
    if (isStaff) return;
    if (onSelectStaff) {
      onSelectStaff();
    } else if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/master-console');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  return (
    <div className="w-full space-y-2">
      {/* Primary 2-Way Auth Role Switch */}
      <div
        role="tablist"
        aria-label="Login Portal Switcher"
        className="w-full grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100 border border-slate-200/90"
      >
        <button
          type="button"
          role="tab"
          aria-selected={!isStaff}
          onClick={handleVendorTap}
          className={`flex items-center gap-2 px-2.5 py-2.5 rounded-xl text-left transition-all cursor-pointer ${
            !isStaff
              ? isAdv
                ? 'bg-white text-slate-950 shadow-sm ring-1 ring-[#0F766E]/25'
                : 'bg-white text-slate-950 shadow-sm ring-1 ring-[#dc2626]/25'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
          }`}
        >
          <span
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
              !isStaff
                ? isAdv
                  ? 'bg-teal-50 text-[#0F766E]'
                  : 'bg-red-50 text-[#dc2626]'
                : 'bg-slate-200/70 text-slate-500'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-[11.5px] sm:text-xs font-extrabold truncate">
              {isHi ? 'वेंडर लॉगिन' : 'Vendor Login'}
            </span>
            <span className="block text-[9.5px] text-slate-500 font-medium truncate">
              {isHi ? 'पार्टनर और सप्लायर' : 'Partner & Supplier'}
            </span>
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={isStaff}
          onClick={handleStaffTap}
          className={`flex items-center gap-2 px-2.5 py-2.5 rounded-xl text-left transition-all cursor-pointer ${
            isStaff
              ? 'bg-white text-slate-950 shadow-sm ring-1 ring-[#0B63F6]/30'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
          }`}
        >
          <span
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
              isStaff ? 'bg-[#EBF3FE] text-[#0B63F6]' : 'bg-slate-200/70 text-slate-500'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-[11.5px] sm:text-xs font-extrabold truncate">
              {isHi ? 'स्टाफ लॉगिन' : 'Staff Login'}
            </span>
            <span className="block text-[9.5px] text-slate-500 font-medium truncate">
              {isHi ? 'इंजीनियर · एडमिन' : 'Engineer · Admin'}
            </span>
          </span>
        </button>
      </div>

      {/* Sub-Switch for Vendor Category (Construction vs Adventure) */}
      {!isStaff && (onSelectConstruction || onSelectAdventure) && (
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-50 border border-slate-200/70">
          <button
            type="button"
            onClick={() => isAdv && onSelectConstruction?.()}
            className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              !isAdv
                ? 'bg-[#dc2626] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#dc2626] hover:bg-white'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{isHi ? 'कंस्ट्रक्शन' : 'Construction'}</span>
          </button>
          <button
            type="button"
            onClick={() => !isAdv && onSelectAdventure?.()}
            className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              isAdv
                ? 'bg-[#0F766E] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#0F766E] hover:bg-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{isHi ? 'एडवेंचर' : 'Adventure'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
