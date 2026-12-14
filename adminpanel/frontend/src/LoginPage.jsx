import React, { useState, useEffect } from 'react';
import {
  Phone,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Languages,
  UserPlus,
  Lock,
  Eye,
  EyeOff,
  Building2,
  Compass,
  HardHat,
  Store,
  Wrench,
  ChevronDown,
} from 'lucide-react';
import { clearLegacyRoleCache, clearStoredSession } from './authUtils.js';

const API_BASE = (typeof window !== 'undefined' && (
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1' ||
  window.location.hostname.startsWith('192.168.') ||
  window.location.hostname.startsWith('10.') ||
  window.location.hostname.startsWith('172.') ||
  window.location.hostname.endsWith('.local')
))
  ? (import.meta.env.VITE_API_BASE_URL || '')
  : (import.meta.env.VITE_API_BASE_URL || 'https://app.hindustanprojects.in');

const PHONE_REGEX = /^[6-9]\d{9}$/;

const LOGIN_COPY = {
  en: {
    brandSub: 'Engineering · Construction · Infrastructure',
    registerNav: 'Register Vendor',
    trackNav: 'Track Status',
    adventureNav: 'Adventure Login',
    title: 'Construction Vendor Login',
    subtitle: 'Enter your registered contractor/supplier mobile number to log in with a quick OTP.',
    switchAdvBtn: 'Go to Adventure Operator Login →',
    pinSubtitle: 'Sign in using your registered mobile/email and security PIN.',
    mobileLabel: 'Registered Mobile Number',
    change: 'Change',
    enterOtp: 'Enter OTP',
    resendIn: 'Resend OTP in',
    resend: 'Resend OTP',
    sending: 'Sending OTP...',
    sendOtp: 'Send Login OTP',
    verifying: 'Verifying...',
    verifyLogin: 'Verify & Login',
    verifiedToast: 'OTP Verified! Opening your Vendor Dashboard...',
    newVendor: 'New contractor or supplier?',
    registerBtn: 'Register as Vendor',
    usePinLink: 'Have a security PIN? Login with PIN',
    useOtpLink: 'Use Mobile OTP Login instead',
    staffLabel: 'Hipro Staff / Admin Role?',
    staffLink: 'Staff Admin Login →',
  },
  hi: {
    brandSub: 'इंजीनियरिंग · निर्माण · इंफ्रास्ट्रक्चर',
    registerNav: 'नया रजिस्ट्रेशन',
    trackNav: 'आवेदन ट्रैक करें',
    adventureNav: 'एडवेंचर लॉगिन',
    title: 'कंस्ट्रक्शन वेंडर लॉगिन',
    subtitle: 'लॉगिन करने के लिए अपना रजिस्टर्ड कॉन्ट्रैक्टर मोबाइल नंबर दर्ज करें और OTP डालें।',
    switchAdvBtn: 'एडवेंचर ऑपरेटर लॉगिन पर जाएं →',
    pinSubtitle: 'अपने रजिस्टर्ड मोबाइल/ईमेल और सुरक्षा PIN से लॉगिन करें।',
    mobileLabel: 'रजिस्टर्ड मोबाइल नंबर',
    change: 'बदलें',
    enterOtp: 'OTP दर्ज करें',
    resendIn: 'OTP दोबारा भेजें',
    resend: 'OTP दोबारा भेजें',
    sending: 'OTP भेजा जा रहा है...',
    sendOtp: 'लॉगिन OTP भेजें',
    verifying: 'जाँच हो रही है...',
    verifyLogin: 'सत्यापित करें और लॉगिन करें',
    verifiedToast: 'OTP सत्यापित! आपका डैशबोर्ड खुल रहा है...',
    newVendor: 'नए ठेकेदार या सप्लायर हैं?',
    registerBtn: 'नया रजिस्ट्रेशन करें',
    usePinLink: 'PIN याद है? सुरक्षा PIN से लॉगिन करें',
    useOtpLink: 'मोबाइल OTP से लॉगिन करें',
    staffLabel: 'हिप्रो स्टाफ / एडमिन हैं?',
    staffLink: 'स्टाफ एडमिन लॉगिन →',
  },
};

async function safeParseJson(res) {
  const text = await res.text();
  try {
    return { isJson: true, data: JSON.parse(text), text };
  } catch {
    return { isJson: false, data: null, text };
  }
}

export default function LoginPage({ onLoginSuccess, onSwitchToRegister, onSwitchToAdventureLogin }) {
  const [lang, setLang] = useState('en');
  const [authMode, setAuthMode] = useState('otp'); // 'otp' (Hipro-Web default) | 'pin' (legacy PIN fallback)

  // OTP Login state (matching Hipro-Web /empanelment/login)
  const [phone, setPhone] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtpHint, setDemoOtpHint] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [mismatchCategory, setMismatchCategory] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');

  // PIN Fallback state (for local Adventure / PIN-based vendors)
  const [rootCategory, setRootCategory] = useState('Services');
  const [serviceSubCategory, setServiceSubCategory] = useState('Services');
  const effectiveCategory = rootCategory === 'Adventure' ? 'Adventure' : serviceSubCategory;
  const [vendorContact, setVendorContact] = useState('');
  const [vendorPasscode, setVendorPasscode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pinLoading, setPinLoading] = useState(false);

  const t = LOGIN_COPY[lang];

  useEffect(() => {
    try {
      const saved = localStorage.getItem('hipro_vendor_lang');
      if (saved === 'hi' || saved === 'en') setLang(saved);
    } catch (_) {}
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const toggleLanguage = (nextLang) => {
    setLang(nextLang);
    try {
      localStorage.setItem('hipro_vendor_lang', nextLang);
    } catch (_) {}
  };

  const handleLoginComplete = (role, data) => {
    if (typeof window !== 'undefined') {
      try {
        const params = new URLSearchParams(window.location.search);
        const redirect = params.get('redirect');
        if (redirect && redirect.startsWith('/')) {
          window.history.replaceState(null, '', redirect);
        }
      } catch (_) {}
    }
    if (onLoginSuccess) onLoginSuccess(role, data);
  };

  const persistVendorSession = (data) => {
    clearStoredSession();
    if (data?.token) {
      localStorage.setItem('hipro_auth_token', data.token);
      localStorage.setItem('vendor_token', data.hiproWebToken || data.token);
      localStorage.setItem('hipro_vendor_token', data.hiproWebToken || data.token);
    }
    if (data?.vendor) {
      localStorage.setItem('hipro_vendor', JSON.stringify(data.vendor));
    }
    localStorage.setItem('hipro_user_role', 'VENDOR');
    clearLegacyRoleCache();
  };

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setMismatchCategory(null);
    setSuccessMsg('');
    const cleanPhone = phone.replace(/\D/g, '');
    if (!PHONE_REGEX.test(cleanPhone)) {
      setError(
        lang === 'hi'
          ? 'कृपया अपना 10-अंकों का सही मोबाइल नंबर दर्ज करें।'
          : 'Please enter your valid 10-digit registered mobile number.'
      );
      return;
    }

    setSendingOtp(true);
    try {
      const checkRes = await fetch(
        `${API_BASE}/api/v1/empanelment/vendor-login/check-registered?phone=${encodeURIComponent(cleanPhone)}`,
        { cache: 'no-store' }
      );
      const checkParsed = await safeParseJson(checkRes);
      if (checkRes.ok && checkParsed.isJson && checkParsed.data?.success) {
        if (!checkParsed.data.registered) {
          throw new Error(
            lang === 'hi'
              ? `मोबाइल नंबर +91 ${cleanPhone} से कोई अकाउंट नहीं बना है। कृपया पहले नया रजिस्ट्रेशन करें।`
              : `No vendor account found for +91 ${cleanPhone}. Please register first.`
          );
        }
        if (checkParsed.data.category && String(checkParsed.data.category).toLowerCase().includes('adventure')) {
          setMismatchCategory('Adventure');
          throw new Error(
            lang === 'hi'
              ? 'यह नंबर एडवेंचर और टूरिज़्म ऑपरेटर के रूप में पंजीकृत है। कृपया एडवेंचर लॉगिन पेज उपयोग करें।'
              : 'This mobile number belongs to an Adventure & Tourism Operator account. Please use the dedicated Adventure Operator Login page.'
          );
        }
      }

      const res = await fetch(`${API_BASE}/api/v1/empanelment/vendor-login/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone, category: 'Services' }),
      });
      const parsed = await safeParseJson(res);
      if (!parsed.isJson) {
        throw new Error(`Login OTP API returned non-JSON response (HTTP ${res.status}).`);
      }
      if (!res.ok || !parsed.data?.success) {
        if (parsed.data?.registeredCategory) setMismatchCategory(parsed.data.registeredCategory);
        throw new Error(parsed.data?.error || 'Failed to send OTP.');
      }

      setPhone(cleanPhone);
      setOtpSent(true);
      setResendCooldown(parsed.data.cooldownSeconds || 30);
      setDemoOtpHint(parsed.data.demoOtp || '');
    } catch (err) {
      setError(err.message || 'Could not send OTP.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtpLogin = async (e) => {
    e.preventDefault();
    setError('');
    setMismatchCategory(null);
    if (!/^\d{4,6}$/.test(otpInput.trim())) {
      setError(lang === 'hi' ? 'कृपया सही OTP दर्ज करें।' : 'Please enter the 4–6 digit OTP.');
      return;
    }

    setVerifying(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/empanelment/vendor-login/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, otp: otpInput.trim(), category: 'Services' }),
      });
      const parsed = await safeParseJson(res);
      if (!parsed.isJson) {
        throw new Error(`Verify OTP API returned non-JSON response (HTTP ${res.status}).`);
      }
      if (!res.ok || !parsed.data?.success) {
        if (parsed.data?.registeredCategory) setMismatchCategory(parsed.data.registeredCategory);
        throw new Error(parsed.data?.error || 'Invalid OTP. Please try again.');
      }

      persistVendorSession(parsed.data);
      setSuccessMsg(t.verifiedToast);
      setTimeout(() => {
        handleLoginComplete('VENDOR', parsed.data);
      }, 400);
    } catch (err) {
      setError(err.message || 'Login failed. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  const handlePinLogin = async (e) => {
    if (e) e.preventDefault();
    setError('');
    const contact = vendorContact.trim();
    const passcode = vendorPasscode.trim();
    if (!contact) {
      setError('Please enter your registered mobile number or email.');
      return;
    }

    setPinLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/vendor/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: contact,
          email: contact,
          passcode,
          category: effectiveCategory,
        }),
      });
      const parsed = await safeParseJson(res);
      const data = parsed.data || {};
      if (res.ok && data.success && data.token) {
        persistVendorSession(data);
        setSuccessMsg(`Welcome, ${data.vendor?.businessName || data.vendor?.name || 'Partner'}! Opening console...`);
        setTimeout(() => {
          handleLoginComplete('VENDOR', data);
        }, 400);
        return;
      }
      setError(data.message || `Access Denied: Invalid contact or security PIN (HTTP ${res.status}).`);
    } catch (err) {
      setError('Connection failed: Unable to reach authentication server.');
    } finally {
      setPinLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] overflow-x-hidden bg-slate-50 text-slate-900 flex flex-col justify-between antialiased selection:bg-red-100 selection:text-red-900">
      {/* Hipro-Web Empanelment Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex flex-col min-w-0">
            <div className="text-sm sm:text-xl font-black tracking-tight text-slate-950 flex items-center whitespace-nowrap">
              HINDUSTAN&nbsp;<span className="text-[#dc2626]">PROJECTS</span>
            </div>
            <span className="text-[8.5px] sm:text-[10px] font-medium tracking-wide text-slate-500 uppercase truncate">
              {t.brandSub}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {onSwitchToAdventureLogin && (
              <button
                type="button"
                onClick={onSwitchToAdventureLogin}
                className="px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold bg-teal-50 text-[#0F766E] border border-teal-200 hover:bg-teal-100 whitespace-nowrap transition-colors inline-flex items-center gap-1"
              >
                <Compass className="w-3.5 h-3.5 hidden sm:inline" />
                <span>{t.adventureNav}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (onSwitchToRegister) onSwitchToRegister(effectiveCategory);
                else if (typeof window !== 'undefined') window.location.hash = '#register';
              }}
              className="px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold text-slate-700 bg-slate-100 sm:bg-transparent hover:bg-slate-100 whitespace-nowrap transition-colors"
            >
              {t.registerNav}
            </button>
            <a
              href="https://www.hindustanprojects.in/empanelment/track"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-100 whitespace-nowrap transition-colors"
            >
              {t.trackNav}
            </a>
          </div>
        </div>
      </header>

      {/* Main Centered Auth Card (matching Hipro-Web /empanelment/login) */}
      <main className="flex-1 flex items-center justify-center px-3 sm:px-4 py-5 sm:py-12">
        <div className="w-full max-w-md bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-200/40 p-4 sm:p-8">
          {/* Top Category Switcher Pill + Language Toggle */}
          <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
            {onSwitchToAdventureLogin ? (
              <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200 text-[10px] sm:text-[11px] font-bold">
                <span className="px-2.5 py-1 rounded-lg bg-white text-slate-900 shadow-xs inline-flex items-center gap-1">
                  <Building2 className="w-3 h-3 text-[#dc2626]" />
                  <span>Construction</span>
                </span>
                <button
                  type="button"
                  onClick={onSwitchToAdventureLogin}
                  className="px-2.5 py-1 rounded-lg text-slate-600 hover:text-[#0F766E] inline-flex items-center gap-1 transition-colors"
                >
                  <Compass className="w-3 h-3 text-[#0F766E]" />
                  <span>Adventure</span>
                </button>
              </div>
            ) : <span />}
            <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => toggleLanguage('en')}
                className={`px-2.5 py-1 rounded-lg flex items-center gap-1 transition-all ${
                  lang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Languages className="w-3 h-3" />
                <span>English</span>
              </button>
              <button
                type="button"
                onClick={() => toggleLanguage('hi')}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  lang === 'hi' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <span>हिन्दी</span>
              </button>
            </div>
          </div>

          {/* Header */}
          <div className="text-center space-y-2 mb-6">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-red-50 text-[#dc2626] mb-1">
              <ShieldCheck className="w-6 h-6 stroke-[2]" />
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">{t.title}</h1>
            <p className="text-xs sm:text-sm text-slate-500">
              {authMode === 'otp' ? t.subtitle : t.pinSubtitle}
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3.5 rounded-2xl bg-red-50 border border-red-200 space-y-2 text-red-700 text-xs">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#dc2626]" />
                <span className="font-medium leading-relaxed">{error}</span>
              </div>
              {mismatchCategory === 'Adventure' && onSwitchToAdventureLogin && (
                <button
                  type="button"
                  onClick={onSwitchToAdventureLogin}
                  className="w-full py-2 px-3 rounded-xl bg-white border border-teal-200 text-[#0F766E] font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-teal-50"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>{t.switchAdvBtn}</span>
                </button>
              )}
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-emerald-700 text-xs font-bold">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {authMode === 'otp' ? (
            <form onSubmit={otpSent ? handleVerifyOtpLogin : handleSendOtp} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">{t.mobileLabel}</label>
                <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50/70 focus-within:bg-white focus-within:border-[#dc2626] transition-all overflow-hidden">
                  <span className="px-3 py-3 text-xs font-bold text-slate-500 border-r border-slate-200 bg-slate-100/70">
                    +91
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    disabled={otpSent}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="e.g. 9829012345"
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-transparent text-base sm:text-sm font-semibold text-slate-900 focus:outline-none disabled:opacity-60"
                  />
                  {otpSent && (
                    <button
                      type="button"
                      onClick={() => {
                        setOtpSent(false);
                        setOtpInput('');
                        setDemoOtpHint('');
                        setError('');
                      }}
                      className="px-3 text-[11px] font-bold text-[#dc2626] shrink-0"
                    >
                      {t.change}
                    </button>
                  )}
                </div>
              </div>

              {otpSent && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label className="text-xs font-bold text-slate-800">{t.enterOtp}</label>
                    {demoOtpHint && (
                      <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-mono font-bold">
                        Test OTP: {demoOtpHint}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="4–6 digit OTP"
                    className="w-full px-3 sm:px-4 py-3 rounded-xl border border-slate-300 bg-white text-center font-mono text-base font-black tracking-[0.25em] sm:tracking-[0.35em] text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleSendOtp()}
                      disabled={sendingOtp || resendCooldown > 0}
                      className="text-[11px] font-bold text-slate-600 hover:text-slate-900 disabled:opacity-50"
                    >
                      {resendCooldown > 0 ? `${t.resendIn} ${resendCooldown}s` : t.resend}
                    </button>
                  </div>
                </div>
              )}

              {!otpSent ? (
                <button
                  type="submit"
                  disabled={sendingOtp}
                  className="w-full py-3.5 px-4 rounded-xl bg-slate-900 hover:bg-black text-white font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-sm disabled:opacity-50"
                >
                  <Phone className="w-4 h-4" />
                  <span>{sendingOtp ? t.sending : t.sendOtp}</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={verifying || Boolean(successMsg) || otpInput.length < 4}
                  className="w-full py-3.5 px-4 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-sm disabled:opacity-50"
                >
                  <span>{verifying ? t.verifying : t.verifyLogin}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </form>
          ) : (
            <form onSubmit={handlePinLogin} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Partner Category</label>
                <div className="relative">
                  <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                    {rootCategory === 'Adventure' ? (
                      <Compass className="w-4 h-4 text-[#dc2626]" />
                    ) : (
                      <Building2 className="w-4 h-4 text-[#dc2626]" />
                    )}
                  </div>
                  <select
                    value={rootCategory}
                    onChange={(e) => {
                      setRootCategory(e.target.value);
                      setError('');
                    }}
                    className="w-full h-11 pl-10 pr-9 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 appearance-none focus:outline-none focus:border-slate-900"
                  >
                    <option value="Services">Civil & Home Services</option>
                    <option value="Adventure">Adventure & Tourism Operator</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {rootCategory === 'Services' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Work Role</label>
                  <div className="relative">
                    <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                      {serviceSubCategory === 'Labor' ? (
                        <HardHat className="w-4 h-4 text-[#dc2626]" />
                      ) : serviceSubCategory === 'Material' ? (
                        <Store className="w-4 h-4 text-[#dc2626]" />
                      ) : (
                        <Wrench className="w-4 h-4 text-[#dc2626]" />
                      )}
                    </div>
                    <select
                      value={serviceSubCategory}
                      onChange={(e) => setServiceSubCategory(e.target.value)}
                      className="w-full h-11 pl-10 pr-9 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 appearance-none focus:outline-none focus:border-slate-900"
                    >
                      <option value="Services">Civil & Home Services Contractor</option>
                      <option value="Labor">Labor Contractor & Manpower</option>
                      <option value="Material">Material Supplier & Trader</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Mobile Number or Email</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={vendorContact}
                    onChange={(e) => setVendorContact(e.target.value)}
                    placeholder="Enter mobile number or email"
                    className="w-full h-11 pl-10 pr-4 bg-white border border-slate-200 rounded-xl text-base sm:text-xs font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Security PIN / Passcode</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={vendorPasscode}
                    onChange={(e) => setVendorPasscode(e.target.value)}
                    placeholder="Enter 4–6 digit PIN"
                    className="w-full h-11 pl-10 pr-10 bg-white border border-slate-200 rounded-xl text-base sm:text-xs font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={pinLoading}
                className="w-full py-3.5 px-4 rounded-xl bg-slate-900 hover:bg-black text-white font-bold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-50"
              >
                <span>{pinLoading ? t.verifying : t.verifyLogin}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* Switch Auth Mode + Register + Staff Admin Links */}
          <div className="mt-6 pt-5 border-t border-slate-100 text-center space-y-3">
            <button
              type="button"
              onClick={() => {
                setAuthMode((prev) => (prev === 'otp' ? 'pin' : 'otp'));
                setError('');
                setSuccessMsg('');
              }}
              className="text-xs font-bold text-slate-600 hover:text-slate-950 underline decoration-dotted underline-offset-2"
            >
              {authMode === 'otp' ? t.usePinLink : t.useOtpLink}
            </button>

            <div className="space-y-1.5">
              <p className="text-xs text-slate-500">{t.newVendor}</p>
              <button
                type="button"
                onClick={() => {
                  if (onSwitchToRegister) onSwitchToRegister(effectiveCategory);
                  else if (typeof window !== 'undefined') window.location.hash = '#register';
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-xs transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5 text-[#dc2626]" />
                <span>{t.registerBtn}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <p className="text-[11px] text-slate-400">
                {t.staffLabel}{' '}
                <a
                  href="/master-console"
                  onClick={(e) => {
                    if (typeof window !== 'undefined') {
                      e.preventDefault();
                      window.history.pushState(null, '', '/master-console');
                      window.dispatchEvent(new PopStateEvent('popstate'));
                    }
                  }}
                  className="text-[#dc2626] hover:underline font-bold"
                >
                  {t.staffLink}
                </a>
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-4 px-4 text-center text-[11px] text-slate-500 border-t border-slate-200/70 bg-white">
        HINDUSTAN PROJECTS • Vendor Partner Empanelment & Service Network
      </footer>
    </div>
  );
}
