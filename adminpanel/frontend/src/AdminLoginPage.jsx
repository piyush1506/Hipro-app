import React, { useState } from 'react';
import {
  Briefcase, Lock, Phone, ArrowRight, Eye, EyeOff,
  ShieldCheck, AlertCircle, CheckCircle2, ChevronDown, Store, UserPlus
} from 'lucide-react';
import {
  clearLegacyRoleCache,
  clearStoredSession,
  getRoleDisplayName,
  getStaffPermissions,
  getStaffRoleName
} from './authUtils.js';
import { API_BASE } from './utils/apiConfig.js';

export default function AdminLoginPage({ onLoginSuccess, onSwitchToVendor }) {
  const [operatorCategory, setOperatorCategory] = useState('Staff');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const handleAdminSubmit = async (e) => {
    if (e) e.preventDefault();
    setError(null);

    const email = adminEmail.trim();
    const password = adminPassword.trim();

    if (!email || email.length < 10) {
      setError('Please enter your 10-digit mobile number.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);

    try {
      if (operatorCategory === 'Staff') {
        const res = await fetch(`${API_BASE}/api/v1/auth/staff/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: email, email, password }),
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok && data.success && data.token) {
          const userRole = getStaffRoleName(data.staff) || 'ADMIN';
          if (!userRole) {
            setError('Your account has no active role assigned. Contact the Super Administrator.');
            return;
          }

          const userRoleDisplay = getRoleDisplayName(data.staff) || userRole;
          const permissions = getStaffPermissions(data.staff);

          clearStoredSession();
          localStorage.setItem('hipro_auth_token', data.token);
          localStorage.setItem('hipro_user_role', userRole);
          localStorage.setItem('hipro_user_role_display', userRoleDisplay);
          localStorage.setItem('hipro_user', JSON.stringify(data.staff));
          localStorage.setItem('hipro_permissions', JSON.stringify(permissions));
          clearLegacyRoleCache();

          setSuccessMsg(`Access verified for ${data.staff?.name || 'Staff User'} (${userRoleDisplay}). Opening console...`);
          setTimeout(() => {
            if (onLoginSuccess) {
              onLoginSuccess(userRole, data);
            } else if (typeof window !== 'undefined') {
              window.location.reload();
            }
          }, 450);
          return;
        }

        setError(data.message || `Invalid credentials (HTTP ${res.status}).`);
        return;
      }

      // Partner / Vendor Login
      const vRes = await fetch(`${API_BASE}/api/v1/auth/vendor/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: email, email, passcode: password, category: operatorCategory }),
      });
      const vData = await vRes.json().catch(() => ({}));
      if (vRes.ok && vData.success && vData.token) {
        clearStoredSession();
        localStorage.setItem('hipro_auth_token', vData.token);
        localStorage.setItem('hipro_user_role', 'VENDOR');
        localStorage.setItem('hipro_vendor', JSON.stringify(vData.vendor));
        clearLegacyRoleCache();

        setSuccessMsg(`Welcome, ${vData.vendor?.businessName || vData.vendor?.name || 'Partner'}! Opening console...`);
        setTimeout(() => {
          if (onLoginSuccess) onLoginSuccess('VENDOR', vData);
          else window.location.href = '/';
        }, 450);
        return;
      }

      setError(vData.message || `Invalid credentials (HTTP ${vRes.status}).`);
    } catch (err) {
      console.error('Admin login network error:', err);
      setError(`Server unreachable (${err.message || 'connection failed'}) at ${API_BASE || (typeof window !== 'undefined' ? window.location.origin : '')}.`);
    } finally {
      setLoading(false);
    }
  };

  const getButtonLabel = () => {
    switch (operatorCategory) {
      case 'Staff':
        return 'Login →';
      case 'Adventure':
        return 'Adventure Login →';
      case 'Services':
        return 'Contractor Login →';
      case 'Material':
        return 'Supplier Login →';
      default:
        return 'Login →';
    }
  };

  return (
    <div className="min-h-[100dvh] overflow-x-hidden bg-[#F8FAFD] text-slate-800 flex flex-col justify-between font-sans antialiased relative">
      
      {/* Background Soft Ambient Light-Blue Glows */}
      <div className="absolute -top-32 -right-32 w-[520px] h-[520px] rounded-full bg-[#EBF3FE]/80 blur-3xl pointer-events-none"></div>
      <div className="absolute -bottom-32 -left-32 w-[480px] h-[480px] rounded-full bg-[#EEF5FF]/90 blur-3xl pointer-events-none"></div>

      {/* Top Navbar */}
      <header className="relative z-10 w-full px-4 sm:px-12 py-3.5 sm:py-5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-[32px] h-[32px] sm:w-[34px] sm:h-[34px] rounded-[10px] bg-[#007AFF] flex items-center justify-center font-bold text-white text-[16px] sm:text-[17px] shadow-sm tracking-tight shrink-0">
            H
          </div>
          <div className="flex items-center min-w-0">
            <span className="font-heading font-bold text-[18px] sm:text-[20px] text-[#0F172A] tracking-tight">Hipro</span>
            <span className="text-slate-300 font-light text-base mx-2 sm:mx-3">|</span>
            <span className="text-[12px] sm:text-[14px] font-normal text-slate-500 truncate">Staff Login</span>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="relative z-10 flex-1 max-w-6xl mx-auto w-full px-3 sm:px-6 py-4 sm:py-6 flex flex-col lg:flex-row items-center justify-center gap-8 lg:gap-20">
        
        {/* Left Side: Handshake Graphic + Stronger Together */}
        <div className="hidden lg:flex flex-col items-start text-left max-w-[360px] pl-4">
          
          {/* Handshake & City Skyline Illustration */}
          <div className="relative w-[340px] h-[220px] flex items-center justify-center mb-6">
            
            {/* City Skyline Outline Background */}
            <svg className="absolute top-2 left-6 w-[280px] h-[150px] text-slate-200/90 pointer-events-none" viewBox="0 0 240 130" fill="currentColor">
              <rect x="18" y="55" width="22" height="75" rx="2" opacity="0.45" />
              <rect x="44" y="30" width="28" height="100" rx="2.5" opacity="0.65" />
              <rect x="76" y="45" width="24" height="85" rx="2" opacity="0.55" />
              <rect x="105" y="12" width="34" height="118" rx="3" opacity="0.8" />
              <rect x="144" y="38" width="26" height="92" rx="2" opacity="0.6" />
              <rect x="174" y="24" width="28" height="106" rx="2.5" opacity="0.7" />
              <rect x="206" y="58" width="22" height="72" rx="2" opacity="0.45" />
              <circle cx="58" cy="42" r="1.6" fill="#FFFFFF" opacity="0.85" />
              <circle cx="58" cy="54" r="1.6" fill="#FFFFFF" opacity="0.85" />
              <circle cx="122" cy="24" r="1.8" fill="#FFFFFF" opacity="0.9" />
              <circle cx="122" cy="36" r="1.8" fill="#FFFFFF" opacity="0.9" />
              <circle cx="122" cy="48" r="1.8" fill="#FFFFFF" opacity="0.9" />
              <circle cx="188" cy="38" r="1.6" fill="#FFFFFF" opacity="0.85" />
              <circle cx="188" cy="50" r="1.6" fill="#FFFFFF" opacity="0.85" />
            </svg>

            {/* Swooshing Light Blue Wave */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 340 220" fill="none">
              <path
                d="M10 125 C 70 80, 160 170, 320 95"
                stroke="#E2EEFE"
                strokeWidth="32"
                strokeLinecap="round"
                opacity="0.8"
              />
            </svg>

            {/* Clean Flat Vector Handshake */}
            <div className="relative z-10 w-[140px] h-[140px] flex items-center justify-center">
              <svg className="w-[130px] h-[130px] drop-shadow-[0_4px_12px_rgba(37,99,235,0.18)]" viewBox="0 0 100 100" fill="none">
                <path d="M8 50 L26 34 L36 45 L18 61 Z" fill="#007AFF" />
                <path d="M24 32 L29 28 L39 39 L34 43 Z" fill="#93C5FD" />
                <path d="M92 50 L74 34 L64 45 L82 61 Z" fill="#3B82F6" />
                <path d="M76 32 L71 28 L61 39 L66 43 Z" fill="#93C5FD" />
                <path
                  d="M30 42 C32 40 37 40 40 43 L54 53 C57 55 57 59 54 62 C51 65 47 65 44 62 L30 51 C28 49 28 45 30 42 Z"
                  fill="#007AFF"
                />
                <path
                  d="M70 42 C68 40 63 40 60 43 L46 53 C43 55 43 59 46 62 C49 65 53 65 56 62 L70 51 C72 49 72 45 70 42 Z"
                  fill="#60A5FA"
                />
                <path d="M38 39 C41 36 46 38 47 42 L44 47 L37 42 Z" fill="#007AFF" />
                <path d="M62 39 C59 36 54 38 53 42 L56 47 L63 42 Z" fill="#93C5FD" />
                <path d="M48 57 C50 59 53 60 55 58" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M51 53 C53 55 56 56 58 54" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M54 49 C56 51 59 52 61 50" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </div>
          </div>

          {/* Heading */}
          <div className="space-y-1 pl-2">
            <h2 className="font-heading font-bold text-[22px] text-[#0F172A] tracking-tight">
              Hipro Operations
            </h2>
          </div>
        </div>

        {/* Right Side: The White Login Card */}
        <div className="w-full max-w-[430px]">
          <div className="bg-white rounded-2xl sm:rounded-[28px] px-4 sm:px-8 py-6 sm:py-8 shadow-[0_12px_45px_rgba(15,23,42,0.05)] border border-slate-100">

            {/* Top Icon */}
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#EBF3FE] flex items-center justify-center mx-auto mb-3.5">
              <Briefcase className="w-5 h-5 sm:w-6 sm:h-6 text-[#007AFF]" strokeWidth={2} />
            </div>

            {/* Title & Subtitle */}
            <div className="text-center mb-5">
              <h1 className="font-heading font-bold text-[20px] sm:text-[23px] text-[#0F172A] tracking-tight">
                Staff Login
              </h1>
              <p className="text-[12px] sm:text-[12.5px] text-slate-500 font-normal mt-1">
                Sign in with your mobile number.
              </p>
            </div>

            {/* Feedback Alerts */}
            {error && (
              <div className="mb-4 p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs flex items-center gap-2 animate-in fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="mb-4 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleAdminSubmit} className="space-y-4">
              <div>
                <label className="block text-[12px] font-semibold text-[#1F2937] mb-1.5">
                  Mobile Number *
                </label>
                <div className="relative">
                  <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                    <Phone className="w-4 h-4" strokeWidth={1.8} />
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    pattern="[0-9]{10}"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="Enter 10-digit mobile number"
                    className="w-full h-11 pl-10 pr-4 bg-white border border-[#E2E8F0] rounded-xl text-base sm:text-[12.5px] font-normal text-[#1E293B] placeholder:text-slate-400 focus:outline-none focus:border-[#007AFF] focus:ring-1 focus:ring-[#007AFF] transition-all hover:border-slate-300"
                  />
                </div>
              </div>

              {/* Field 3: Password / Security PIN */}
              <div>
                <label className="block text-[12px] font-semibold text-[#1F2937] mb-1.5">
                  Password *
                </label>
                <div className="relative">
                  <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" strokeWidth={1.8} />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full h-11 pl-10 pr-10 bg-white border border-[#E2E8F0] rounded-xl text-base sm:text-[12.5px] font-normal text-[#1E293B] placeholder:text-slate-400 focus:outline-none focus:border-[#007AFF] focus:ring-1 focus:ring-[#007AFF] transition-all hover:border-slate-300"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                  >
                    {showPassword ? <Eye className="w-4 h-4" strokeWidth={1.8} /> : <EyeOff className="w-4 h-4" strokeWidth={1.8} />}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 h-11 rounded-xl font-medium text-[13.5px] text-white bg-[#007AFF] hover:bg-[#0954D8] active:bg-[#0747B8] flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer shadow-xs"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : (
                  <span>{getButtonLabel()}</span>
                )}
              </button>
            </form>
          </div>
        </div>
      </main>

      <footer className="relative z-10 py-4 px-4 text-center">
        <button
          type="button"
          onClick={() => {
            if (onSwitchToVendor) onSwitchToVendor();
            else if (typeof window !== 'undefined') window.location.href = '/';
          }}
          className="text-[11px] font-normal text-slate-400/80 hover:text-slate-600 transition-colors cursor-pointer"
        >
          ← Vendor Login
        </button>
      </footer>
    </div>
  );
}
