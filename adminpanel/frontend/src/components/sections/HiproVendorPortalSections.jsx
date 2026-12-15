import React, { useState, useEffect } from 'react';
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
  Lock,
  Upload,
  Save,
  Camera,
  Trash2,
  Download,
  Check,
  ChevronDown,
  Layers,
} from 'lucide-react';
import { API_BASE } from '../../utils/apiConfig.js';

const CANONICAL_HOST = 'https://www.hindustanprojects.in';

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Invalid file')));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

async function persistVendorProfileImage({ vendorProfile, imageUrl, apiBase = '', onProfileUpdated, showToastMsg, t, successMsg }) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${apiBase}/api/v1/vendors/${encodeURIComponent(vendorProfile.id)}/documents`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ imageUrl }),
  });
  const data = await res.json().catch(() => ({}));
  if (data.success && data.vendor) {
    onProfileUpdated?.(data.vendor);
    showToastMsg?.(successMsg, 'success');
    return true;
  }
  showToastMsg?.(data.message || data.error || t('Failed to update profile image', 'प्रोफ़ाइल फोटो अपडेट करने में त्रुटि'), 'error');
  return false;
}

/**
 * Reusable vendor profile image preview + upload control for Dashboard and Profile tab.
 */
export function VendorProfileImageControl({
  vendorProfile,
  apiBase = '',
  onProfileUpdated,
  showToastMsg,
  variant = 'dashboard', // 'dashboard' | 'section'
  accent = 'construction',
  t,
}) {
  const [uploading, setUploading] = useState(false);

  if (!vendorProfile) return null;

  const displayName = vendorProfile.businessName || vendorProfile.name || 'Partner';
  const initial = displayName.trim().charAt(0).toUpperCase() || 'P';
  const accentBtn =
    accent === 'adventure'
      ? 'bg-[#0F766E] hover:bg-[#0D9488] text-white'
      : 'bg-[#0F2C59] hover:bg-[#0B2545] text-white';

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !vendorProfile?.id) return;

    if (!file.type || !file.type.startsWith('image/')) {
      showToastMsg?.(t('Please select an image file (JPG, PNG, or WEBP).', 'कृपया केवल फोटो फ़ाइल (JPG, PNG, WEBP) चुनें।'), 'error');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      showToastMsg?.(t('Image size must be under 4 MB.', 'फोटो का आकार 4 MB से कम होना चाहिए।'), 'error');
      return;
    }

    setUploading(true);
    try {
      let nextImageUrl = null;
      const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;

      if (token) {
        try {
          const formData = new FormData();
          formData.append('file', file);
          formData.append('folder', '/vendors');
          const uploadRes = await fetch(`${apiBase}/api/v1/upload`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
            body: formData,
          });
          const uploadData = await uploadRes.json().catch(() => ({}));
          if (uploadRes.ok && uploadData?.success && uploadData?.data?.url) {
            nextImageUrl = uploadData.data.url;
          }
        } catch (_) {}
      }

      if (!nextImageUrl) {
        nextImageUrl = await fileToDataUrl(file);
      }

      await persistVendorProfileImage({
        vendorProfile,
        imageUrl: nextImageUrl,
        apiBase,
        onProfileUpdated,
        showToastMsg,
        t,
        successMsg: t('Profile image updated!', 'प्रोफ़ाइल फोटो अपडेट हो गई!'),
      });
    } catch (_) {
      showToastMsg?.(t('Failed to upload profile image.', 'प्रोफ़ाइल फोटो अपलोड करने में त्रुटि।'), 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveImage = async () => {
    if (!vendorProfile?.id || uploading) return;
    setUploading(true);
    try {
      await persistVendorProfileImage({
        vendorProfile,
        imageUrl: null,
        apiBase,
        onProfileUpdated,
        showToastMsg,
        t,
        successMsg: t('Profile image removed.', 'प्रोफ़ाइल फोटो हटाई गई।'),
      });
    } catch (_) {
      showToastMsg?.(t('Failed to remove profile image.', 'प्रोफ़ाइल फोटो हटाने में त्रुटि।'), 'error');
    } finally {
      setUploading(false);
    }
  };

  if (variant === 'section') {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0 relative">
            {vendorProfile.imageUrl ? (
              <img src={vendorProfile.imageUrl} alt={displayName} className="w-full h-full object-cover" />
            ) : (
              <span className="text-2xl font-black text-slate-400">{initial}</span>
            )}
            {uploading && (
              <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
                <RotateCw className="w-5 h-5 text-slate-700 animate-spin" />
              </div>
            )}
          </div>
          <div className="space-y-1 min-w-0">
            <h3 className="font-black text-sm sm:text-base text-slate-950">
              {t('Profile Image', 'प्रोफ़ाइल फोटो')}
            </h3>
            <p className="text-xs text-slate-500">
              {t(
                'Upload your photo or business logo. It appears on your dashboard and Partner ID card.',
                'अपना फोटो या बिज़नेस लोगो अपलोड करें। यह आपके डैशबोर्ड और ID कार्ड पर दिखेगा।'
              )}
            </p>
            <p className="text-[11px] text-slate-400">
              {t('JPG, PNG or WEBP • Max 4 MB', 'JPG, PNG या WEBP • अधिकतम 4 MB')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${accentBtn} ${uploading ? 'opacity-60 pointer-events-none' : ''}`}>
            {uploading ? <RotateCw className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
            <span>
              {uploading
                ? t('Uploading...', 'अपलोड हो रहा है...')
                : vendorProfile.imageUrl
                ? t('Change Photo', 'फोटो बदलें')
                : t('Upload Photo', 'फोटो अपलोड करें')}
            </span>
            <input type="file" accept="image/*" onChange={handleImageChange} disabled={uploading} className="hidden" />
          </label>

          {vendorProfile.imageUrl && (
            <button
              type="button"
              disabled={uploading}
              onClick={handleRemoveImage}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 hover:bg-red-50 hover:text-red-700 hover:border-red-200 text-xs font-bold text-slate-600 inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t('Remove', 'हटाएं')}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1.5 shrink-0">
      <label
        title={t('Upload profile image', 'प्रोफ़ाइल फोटो अपलोड करें')}
        className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden cursor-pointer group ${uploading ? 'opacity-70 pointer-events-none' : ''}`}
      >
        {vendorProfile.imageUrl ? (
          <img src={vendorProfile.imageUrl} alt={displayName} className="w-full h-full object-cover" />
        ) : (
          <span className="text-xl sm:text-2xl font-black text-slate-400">{initial}</span>
        )}
        <span className="absolute bottom-1 right-1 w-6 h-6 rounded-lg bg-slate-900/85 text-white flex items-center justify-center shadow-xs group-hover:bg-slate-950 transition-colors">
          {uploading ? <RotateCw className="w-3 h-3 animate-spin" /> : <Camera className="w-3 h-3" />}
        </span>
        <input type="file" accept="image/*" onChange={handleImageChange} disabled={uploading} className="hidden" />
      </label>
      <label className={`text-[11px] font-bold cursor-pointer hover:underline ${accent === 'adventure' ? 'text-[#0F766E]' : 'text-[#dc2626]'} ${uploading ? 'opacity-60 pointer-events-none' : ''}`}>
        {uploading
          ? t('Uploading...', 'अपलोड...')
          : vendorProfile.imageUrl
          ? t('Change Photo', 'फोटो बदलें')
          : t('Upload Photo', 'फोटो अपलोड')}
        <input type="file" accept="image/*" onChange={handleImageChange} disabled={uploading} className="hidden" />
      </label>
    </div>
  );
}

function formatInr(amount) {
  const num = Number(amount || 0);
  return `₹${(Number.isFinite(num) ? num : 0).toLocaleString('en-IN')}`;
}

function EmvSmartChip({ className = '', style }) {
  return (
    <svg viewBox="0 0 36 26" className={`${className} shrink-0 overflow-hidden shadow-xs`} style={style} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="hiproVendorChipGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="45%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id="hiproVendorChipCenter" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#CA8A04" />
        </linearGradient>
      </defs>
      <rect x="0.5" y="0.5" width="35" height="25" rx="4" fill="url(#hiproVendorChipGold)" stroke="#FEF9C3" strokeWidth="0.9" />
      <rect x="11" y="5" width="14" height="16" rx="2.5" fill="url(#hiproVendorChipCenter)" stroke="#92400E" strokeWidth="0.9" />
      <line x1="0.5" y1="9" x2="11" y2="9" stroke="#92400E" strokeWidth="0.9" />
      <line x1="0.5" y1="17" x2="11" y2="17" stroke="#92400E" strokeWidth="0.9" />
      <line x1="25" y1="9" x2="35.5" y2="9" stroke="#92400E" strokeWidth="0.9" />
      <line x1="25" y1="17" x2="35.5" y2="17" stroke="#92400E" strokeWidth="0.9" />
      <line x1="18" y1="0.5" x2="18" y2="5" stroke="#92400E" strokeWidth="0.9" />
      <line x1="18" y1="21" x2="18" y2="25.5" stroke="#92400E" strokeWidth="0.9" />
    </svg>
  );
}

function ContactlessNfc({ className = '', style }) {
  return (
    <svg viewBox="0 0 16 16" className={`${className} shrink-0 text-amber-400`} style={style} fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M4 11.5C5.5 10 5.5 6 4 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M7 13.5C9.5 11 9.5 5 7 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M10 15C13.5 12 13.5 4 10 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function CardPinSvg({ style }) {
  return (
    <svg viewBox="0 0 24 24" style={style} className="shrink-0" fill="#D9232A" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5S10.62 6.5 12 6.5s2.5 1.12 2.5 2.5S13.38 11.5 12 11.5z" />
    </svg>
  );
}

function CardShieldSvg({ style }) {
  return (
    <svg viewBox="0 0 24 24" style={style} className="shrink-0" fill="none" stroke="#FFFFFF" strokeWidth="2.2" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="rgba(255,255,255,0.16)" />
      <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CardGlobeSvg({ style, stroke = '#FFFFFF' }) {
  return (
    <svg viewBox="0 0 24 24" style={style} className="shrink-0" fill="none" stroke={stroke} strokeWidth="2" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="9.5" />
      <ellipse cx="12" cy="12" rx="4.2" ry="9.5" />
      <line x1="2.5" y1="12" x2="21.5" y2="12" />
    </svg>
  );
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function loadCorsImage(src, timeoutMs = 4500) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    if (!String(src).startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = src;
  });
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawTruncatedText(ctx, text, x, y, maxWidth) {
  const str = String(text ?? '');
  if (ctx.measureText(str).width <= maxWidth) {
    ctx.fillText(str, x, y);
    return;
  }
  let clipped = str;
  while (clipped.length > 1 && ctx.measureText(`${clipped}...`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  ctx.fillText(`${clipped}...`, x, y);
}

function buildSinglePagePdfBlob(jpegBytes, imgWidth, imgHeight) {
  const enc = new TextEncoder();
  const pageW = 595.28;
  const pageH = 841.89;
  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
  const contentLen = enc.encode(contentStream).length;

  const chunks = [];
  const offsets = [0];
  let bytePos = 0;

  const pushBytes = (u8) => {
    chunks.push(u8);
    bytePos += u8.length;
  };
  const pushStr = (s) => pushBytes(enc.encode(s));

  pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  offsets.push(bytePos);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  offsets.push(bytePos);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  offsets.push(bytePos);
  pushStr(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`);

  offsets.push(bytePos);
  pushStr(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`);
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  offsets.push(bytePos);
  pushStr(`5 0 obj\n<< /Length ${contentLen} >>\nstream\n${contentStream}endstream\nendobj\n`);

  const xrefOffset = bytePos;
  pushStr(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i += 1) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  return new Blob(chunks, { type: 'application/pdf' });
}

function UnifiedCardFront({
  companyName,
  contactName,
  trackingId,
  category,
  locationDisplay,
  currentTier,
  issueDate,
  validThru,
  qrUrl,
  officialWebsite,
  passportPhotoUrl,
}) {
  const hasDistinctFirm = Boolean(
    companyName &&
      contactName &&
      companyName.trim().toLowerCase() !== contactName.trim().toLowerCase() &&
      companyName.trim().toUpperCase() !== 'NOT_PROVIDED' &&
      companyName.trim().toUpperCase() !== 'N/A'
  );

  return (
    <div
      className="w-full h-full rounded-2xl bg-white text-slate-900 border border-slate-300 shadow-xl overflow-hidden flex flex-col justify-between select-none relative"
      style={{
        containerType: 'inline-size',
        aspectRatio: '85.6 / 53.98',
      }}
    >
      {/* Top Header Banner */}
      <div
        className="flex items-center justify-between text-white shrink-0 relative z-10 border-b border-[#D9232A]"
        style={{
          background: 'linear-gradient(135deg, #0A234E 0%, #0F2C59 70%, #081C3E 100%)',
          height: '14.8cqw',
          padding: '0 2.5cqw',
          borderBottomWidth: '0.55cqw',
        }}
      >
        <div className="flex items-center min-w-0" style={{ gap: '1.8cqw' }}>
          <div
            className="bg-white border border-slate-200 flex items-center justify-center shadow-xs shrink-0"
            style={{
              width: '10.2cqw',
              height: '10.2cqw',
              borderRadius: '1.6cqw',
              padding: '1cqw',
            }}
          >
            <img src="/hipro-logo.jpg" alt="HiPRO Official Logo" className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0">
            <div className="font-black tracking-wide leading-none whitespace-nowrap" style={{ fontSize: '3.55cqw' }}>
              HINDUSTAN<span className="text-[#D9232A]">PROJECTS</span>
            </div>
            <p
              className="tracking-wider text-sky-100 uppercase font-semibold leading-none whitespace-nowrap"
              style={{ fontSize: '1.42cqw', marginTop: '0.55cqw' }}
            >
              EPC &amp; INFRASTRUCTURE • VERIFIED CREDENTIAL
            </p>
          </div>
        </div>

        <div className="flex items-center shrink-0" style={{ gap: '1.3cqw' }}>
          <ContactlessNfc className="shrink-0 text-amber-400" style={{ width: '3.4cqw', height: '3.4cqw' }} />
          <EmvSmartChip className="shrink-0" style={{ width: '9.8cqw', height: '7.1cqw', borderRadius: '1.1cqw' }} />
        </div>
      </div>

      {/* Main Body */}
      <div
        className="flex-1 flex items-stretch justify-between relative z-10 overflow-hidden"
        style={{
          padding: '1.5cqw 2.4cqw',
          gap: '1.8cqw',
          background:
            'linear-gradient(122deg, #ffffff 0%, #ffffff 30%, #f1f5f9 42%, #ffffff 52%, #eff6ff 66%, #ffffff 78%, #f8fafc 100%)',
        }}
      >
        {/* 1. LEFT COLUMN */}
        <div className="shrink-0 flex flex-col justify-start z-10" style={{ width: '21.8cqw' }}>
          <div
            className="w-full aspect-[3/4] bg-slate-100 overflow-hidden shadow-xs relative"
            style={{ borderRadius: '1.2cqw', border: '0.48cqw solid #0A234E' }}
          >
            {passportPhotoUrl ? (
              <img src={passportPhotoUrl} alt={contactName} className="w-full h-full object-cover object-top" />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 gap-0.5">
                <svg viewBox="0 0 48 56" className="text-slate-400" style={{ width: '10cqw', height: '10cqw' }} fill="currentColor">
                  <circle cx="24" cy="16" r="11" />
                  <path d="M0 56c0-13.255 10.745-24 24-24s24 10.745 24 24" />
                </svg>
                <span className="font-bold text-slate-400 uppercase tracking-wider" style={{ fontSize: '1.2cqw' }}>
                  PHOTO
                </span>
              </div>
            )}
          </div>

          <div
            className="w-full bg-[#EEF4FB] text-center flex flex-col justify-center"
            style={{
              marginTop: '0.6cqw',
              height: '6.4cqw',
              borderRadius: '0.9cqw',
              border: '0.18cqw solid #CBD5E1',
              padding: '0.2cqw 0.6cqw',
            }}
          >
            <span
              className="block font-serif italic font-bold text-[#0A234E] leading-tight truncate"
              style={{ fontSize: '2.45cqw', fontFamily: "'Brush Script MT', 'Dancing Script', 'Caveat', Georgia, serif" }}
            >
              {contactName}
            </span>
            <span
              className="block font-mono text-slate-600 uppercase font-black tracking-wider leading-none whitespace-nowrap"
              style={{ fontSize: '1.05cqw', marginTop: '0.25cqw' }}
            >
              VERIFIED HOLDER
            </span>
          </div>
        </div>

        {/* 2. CENTER COLUMN */}
        <div className="flex-1 min-w-0 flex flex-col justify-between z-10 text-left" style={{ padding: '0 0.4cqw' }}>
          <div
            className="bg-[#0A234E] text-white flex items-center justify-between border border-[#071A3C] whitespace-nowrap"
            style={{ height: '6.2cqw', borderRadius: '1.5cqw', padding: '0 1.8cqw' }}
          >
            <span
              className="text-slate-200 font-mono font-bold tracking-wider uppercase whitespace-nowrap shrink-0"
              style={{ fontSize: '1.45cqw' }}
            >
              EMPANELMENT NO:
            </span>
            <span
              className="font-mono font-black text-[#FACC15] tracking-wider whitespace-nowrap shrink-0"
              style={{ fontSize: '2.85cqw' }}
            >
              {trackingId}
            </span>
          </div>

          {hasDistinctFirm ? (
            <>
              <div className="min-w-0">
                <span className="text-slate-600 font-bold uppercase tracking-wider block leading-none" style={{ fontSize: '1.28cqw' }}>
                  FIRM / COMPANY NAME
                </span>
                <h3 className="font-black text-[#0A234E] leading-tight truncate" style={{ fontSize: '2.95cqw', marginTop: '0.22cqw' }}>
                  {companyName}
                </h3>
              </div>

              <div className="min-w-0">
                <span className="text-slate-600 font-bold uppercase tracking-wider block leading-none" style={{ fontSize: '1.28cqw' }}>
                  AUTHORIZED PERSON / धारक
                </span>
                <p className="font-extrabold text-[#0A234E] leading-tight truncate" style={{ fontSize: '2.6cqw', marginTop: '0.22cqw' }}>
                  {contactName}
                </p>
              </div>
            </>
          ) : (
            <div className="min-w-0">
              <span className="text-slate-600 font-bold uppercase tracking-wider block leading-none" style={{ fontSize: '1.35cqw' }}>
                CONTRACTOR / धारक
              </span>
              <h3 className="font-black text-[#0A234E] leading-tight truncate" style={{ fontSize: '3.2cqw', marginTop: '0.28cqw' }}>
                {contactName || companyName}
              </h3>
            </div>
          )}

          <div className="min-w-0">
            <span className="text-slate-600 font-bold uppercase tracking-wider block leading-none" style={{ fontSize: '1.25cqw' }}>
              TRADE CATEGORY &amp; TIER
            </span>
            <p className="font-black leading-tight truncate flex items-center" style={{ fontSize: '2.35cqw', marginTop: '0.22cqw', gap: '0.5cqw' }}>
              <span className="text-[#0A234E] font-extrabold truncate">{category}</span>
              <span className="text-slate-400 font-normal">•</span>
              <span className="text-[#D9232A] font-black shrink-0">[{currentTier?.code || 'CLASS-C'}]</span>
            </p>
          </div>

          <div className="min-w-0">
            <span className="text-slate-600 font-bold uppercase tracking-wider block leading-none" style={{ fontSize: '1.25cqw' }}>
              VALIDITY &amp; REGISTERED LOCATION
            </span>
            <p className="font-bold text-slate-900 leading-tight truncate flex items-center" style={{ fontSize: '2.05cqw', marginTop: '0.22cqw', gap: '0.45cqw' }}>
              <span className="font-mono text-slate-800 font-extrabold shrink-0">
                VALID: {issueDate} - {validThru}
              </span>
              <span className="text-slate-400 shrink-0">•</span>
              <CardPinSvg style={{ width: '2.0cqw', height: '2.0cqw' }} />
              <span className="truncate">{locationDisplay}</span>
            </p>
          </div>
        </div>

        {/* 3. RIGHT COLUMN */}
        <div className="shrink-0 flex flex-col items-center justify-between z-10" style={{ width: '16.8cqw' }}>
          <div
            className="rounded-full shadow-xs shrink-0 flex items-center justify-center relative"
            style={{
              width: '13.4cqw',
              height: '13.4cqw',
              padding: '1.15cqw',
              background: 'conic-gradient(from 40deg, #FACC15, #EF4444, #9333EA, #1D4ED8, #06B6D4, #22C55E, #FACC15)',
            }}
          >
            <div className="w-full h-full rounded-full bg-white flex flex-col items-center justify-center p-0.5 leading-none text-center shadow-inner">
              <img src="/hipro-logo.jpg" alt="HiPRO Seal" style={{ width: '6.4cqw', height: 'auto', maxHeight: '4.6cqw' }} className="object-contain" />
              <span className="font-black text-[#D9232A] tracking-wider uppercase font-sans" style={{ fontSize: '1.12cqw', marginTop: '0.25cqw', lineHeight: 1 }}>
                VERIFIED
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center">
            <div
              className="bg-white overflow-hidden flex items-center justify-center"
              style={{
                width: '13.6cqw',
                height: '13.6cqw',
                border: '0.45cqw solid #0A234E',
                borderRadius: '1.3cqw',
                padding: '0.45cqw',
              }}
            >
              <img src={qrUrl} alt="Verification QR" className="w-full h-full object-contain" />
            </div>
            <span className="font-mono text-[#0A234E] font-extrabold uppercase tracking-wider whitespace-nowrap" style={{ fontSize: '1.18cqw', marginTop: '0.35cqw' }}>
              SCAN TO VERIFY
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Footer Bar */}
      <div
        className="bg-[#0A234E] border-t border-[#D9232A] flex items-center justify-between text-white shrink-0 relative z-10 font-mono whitespace-nowrap overflow-hidden"
        style={{ height: '6.4cqw', padding: '0 2.5cqw', borderTopWidth: '0.38cqw', fontSize: '1.42cqw' }}
      >
        <div className="flex items-center text-white font-semibold whitespace-nowrap shrink-0" style={{ gap: '0.85cqw' }}>
          <CardShieldSvg style={{ width: '2.3cqw', height: '2.3cqw' }} />
          <span>ISO 7810 ID-1 CR-80 COMPLIANT • OFFICIAL PROPERTY OF HINDUSTAN PROJECTS</span>
        </div>
        <div className="flex items-center whitespace-nowrap shrink-0" style={{ gap: '1cqw' }}>
          <span className="text-slate-400">|</span>
          <span className="font-bold text-white flex items-center" style={{ gap: '0.55cqw' }}>
            <CardGlobeSvg style={{ width: '2.1cqw', height: '2.1cqw' }} stroke="#FDE047" />
            <span className="text-[#FDE047]">{officialWebsite}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

function UnifiedCardBack({
  trackingId,
  issueDate,
  validThru,
  officialWebsite,
  officialAddress,
  officialHelpline,
  officialEmail,
  phone,
  pan,
  gstin,
}) {
  const vendorMeta = [
    phone ? `Mob: ${phone}` : null,
    pan && pan !== 'N/A' ? `PAN: ${pan}` : null,
    gstin ? `GST: ${gstin}` : null,
  ]
    .filter(Boolean)
    .join(' • ');

  return (
    <div
      className="w-full h-full rounded-2xl bg-white text-slate-900 border border-slate-300 shadow-xl overflow-hidden flex flex-col justify-between select-none relative"
      style={{
        containerType: 'inline-size',
        aspectRatio: '85.6 / 53.98',
      }}
    >
      <div className="bg-[#0A234E] w-full shrink-0 border-b border-[#D9232A]" style={{ height: '2.3cqw', borderBottomWidth: '0.48cqw' }} />

      <div className="bg-[#1E293B] w-full shrink-0 flex items-center relative" style={{ height: '8.2cqw', padding: '0 2.8cqw' }}>
        <div className="w-full bg-slate-600/60 rounded-sm" style={{ height: '1.9cqw' }} />
      </div>

      <div
        className="flex items-center justify-between border-b border-slate-200 whitespace-nowrap overflow-hidden text-slate-700 bg-white"
        style={{ padding: '0.85cqw 2.8cqw', fontSize: '1.45cqw' }}
      >
        <span className="truncate font-semibold">Official property of Hindustan Projects. Verify online via QR.</span>
        {vendorMeta && <span className="font-mono font-bold text-[#0A234E] shrink-0 ml-2">{vendorMeta}</span>}
      </div>

      <div
        className="my-auto flex-1 flex flex-col justify-evenly"
        style={{
          padding: '0.8cqw 2.8cqw',
          background: 'linear-gradient(122deg, #ffffff 0%, #ffffff 35%, #f1f5f9 48%, #ffffff 60%, #eff6ff 76%, #ffffff 100%)',
        }}
      >
        <div className="flex items-center" style={{ gap: '2cqw' }}>
          <div className="flex-1 bg-[#EEF4FB] rounded-md border border-slate-300 flex items-center justify-between shadow-inner" style={{ height: '8.4cqw', padding: '0 2.2cqw' }}>
            <span className="font-serif italic font-bold text-[#0A234E]" style={{ fontSize: '3.1cqw' }}>
              Hindustan Projects
            </span>
            <span className="font-mono text-slate-600 uppercase font-bold" style={{ fontSize: '1.28cqw' }}>
              Authorized Signatory
            </span>
          </div>
          <div className="rounded-md bg-[#0A234E] text-white border border-[#D9232A] flex flex-col items-center justify-center shrink-0 shadow-xs" style={{ height: '8.4cqw', padding: '0 2.2cqw', borderWidth: '0.28cqw' }}>
            <span className="text-sky-200 font-mono font-bold tracking-wider leading-none" style={{ fontSize: '1.22cqw' }}>
              VERIFIED VENDOR ID
            </span>
            <span className="font-mono font-black text-[#FACC15] tracking-wider leading-none" style={{ fontSize: '2.4cqw', marginTop: '0.4cqw' }}>
              {trackingId}
            </span>
          </div>
        </div>

        <div className="text-slate-800 font-medium leading-snug" style={{ fontSize: '1.46cqw', display: 'flex', flexDirection: 'column', gap: '0.35cqw' }}>
          <p>• Valid for Hindustan Projects commercial bidding, civil execution &amp; site entry.</p>
          <p>• Non-transferable. Misuse or unauthorized duplication will lead to immediate de-listing.</p>
          <p>• Scan front QR or visit {officialWebsite} for real-time status verification.</p>
        </div>

        <div className="bg-[#FEF9C3]/85 rounded-md border border-amber-400 flex items-center justify-between font-mono shrink-0" style={{ padding: '0.85cqw 2.2cqw', fontSize: '1.52cqw' }}>
          <div className="flex items-center text-slate-900" style={{ gap: '0.8cqw' }}>
            <span className="font-black text-[#0A234E]">ISSUED:</span>
            <span className="font-bold text-slate-900">{issueDate}</span>
          </div>
          <div className="w-[1px] bg-amber-400" style={{ height: '2.4cqw' }} />
          <div className="flex items-center text-slate-900" style={{ gap: '0.8cqw' }}>
            <span className="font-black text-[#D9232A]">VALID THRU:</span>
            <span className="font-black text-[#D9232A]">{validThru}</span>
          </div>
          <div className="w-[1px] bg-amber-400" style={{ height: '2.4cqw' }} />
          <div className="flex items-center text-emerald-700 font-black" style={{ gap: '0.5cqw' }}>
            <span>✔</span> ACTIVE
          </div>
        </div>
      </div>

      <div className="border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0" style={{ padding: '1.0cqw 2.8cqw', gap: '2cqw' }}>
        <div className="bg-white rounded-md flex flex-col items-center border border-slate-300 shrink-0" style={{ width: '35cqw', padding: '0.65cqw 1.2cqw' }}>
          <div className="w-full flex items-center justify-between overflow-hidden" style={{ height: '4.1cqw' }}>
            {Array.from({ length: 32 }).map((_, idx) => (
              <span
                key={idx}
                className="h-full bg-black"
                style={{
                  width: idx % 3 === 0 ? '2px' : idx % 5 === 0 ? '3px' : '1px',
                  marginRight: '1px',
                }}
              />
            ))}
          </div>
          <span className="font-mono font-extrabold text-black tracking-widest leading-none" style={{ fontSize: '1.5cqw', marginTop: '0.4cqw' }}>
            *{trackingId}*
          </span>
          <span className="text-slate-600 font-mono font-bold leading-none" style={{ fontSize: '1.08cqw', marginTop: '0.18cqw' }}>
            ISO 7810 ID-1 CR-80
          </span>
        </div>

        <div className="flex-1 text-right text-slate-800 min-w-0" style={{ fontSize: '1.34cqw', display: 'flex', flexDirection: 'column', gap: '0.28cqw' }}>
          <p className="font-black text-[#0A234E] leading-tight" style={{ fontSize: '2.05cqw' }}>
            HINDUSTAN <span className="text-[#D9232A]">PROJECTS</span>
          </p>
          <p className="leading-tight line-clamp-2 flex items-start justify-end" style={{ gap: '0.4cqw' }}>
            <CardPinSvg style={{ width: '1.5cqw', height: '1.5cqw', marginTop: '0.1cqw' }} />
            <span>{officialAddress}</span>
          </p>
          <p className="font-mono font-bold text-[#D9232A] leading-tight flex items-center justify-end" style={{ fontSize: '1.42cqw', gap: '0.4cqw' }}>
            <CardGlobeSvg style={{ width: '1.5cqw', height: '1.5cqw' }} stroke="#0A234E" />
            <span>{officialWebsite}</span>
          </p>
          <p className="leading-tight truncate font-medium">Tel: {officialHelpline} • Email: {officialEmail}</p>
        </div>
      </div>

      <div className="flex w-full shrink-0" style={{ height: '1.7cqw' }}>
        <div className="bg-[#0A234E] flex-1" />
        <div className="bg-[#D9232A] w-1/3" />
      </div>
    </div>
  );
}

function buildStandalonePrintHtml(props, logoUrl, baseHref) {
  const vendorMeta = [
    props.phone ? `Mob: ${props.phone}` : null,
    props.pan && props.pan !== 'N/A' ? `PAN: ${props.pan}` : null,
    props.gstin ? `GST: ${props.gstin}` : null,
  ]
    .filter(Boolean)
    .join(' • ');

  const photoHtml = props.passportPhotoUrl
    ? `<img src="${escapeHtml(props.passportPhotoUrl)}" alt="${escapeHtml(props.contactName)}" class="photo-img" />`
    : `<div class="photo-fallback">
        <svg viewBox="0 0 48 56" width="26" height="26" fill="#94a3b8">
          <circle cx="24" cy="16" r="11" />
          <path d="M0 56c0-13.255 10.745-24 24-24s24 10.745 24 24" />
        </svg>
        <span>PHOTO</span>
      </div>`;

  const barcodeBars = Array.from({ length: 32 })
    .map((_, idx) => {
      const w = idx % 3 === 0 ? '0.62mm' : idx % 5 === 0 ? '0.9mm' : '0.34mm';
      return `<span style="display:inline-block;height:100%;background:#000;width:${w};margin-right:0.25mm;"></span>`;
    })
    .join('');

  const hasDistinctFirmPrint = Boolean(
    props.companyName &&
      props.contactName &&
      props.companyName.trim().toLowerCase() !== props.contactName.trim().toLowerCase() &&
      props.companyName.trim().toUpperCase() !== 'NOT_PROVIDED' &&
      props.companyName.trim().toUpperCase() !== 'N/A'
  );

  const identityBlock = hasDistinctFirmPrint
    ? `<div><span class="field-lbl">FIRM / COMPANY NAME</span><div class="field-firm">${escapeHtml(props.companyName)}</div></div>
       <div><span class="field-lbl">AUTHORIZED PERSON / धारक</span><div class="field-person">${escapeHtml(props.contactName)}</div></div>`
    : `<div><span class="field-lbl">CONTRACTOR / धारक</span><div class="field-firm" style="font-size:2.85mm;color:#0A234E;">${escapeHtml(props.contactName || props.companyName)}</div></div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <base href="${escapeHtml(baseHref)}" />
  <title>Hindustan Projects - Smart Partner Card - ${escapeHtml(props.trackingId)}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; color-adjust: exact !important; }
    html, body { width: 100%; height: auto; background: #ffffff !important; color: #0f172a; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; }
    body { padding-top: 4mm; }
    .sheet { width: 181mm; margin: 0 auto; page-break-inside: avoid; break-inside: avoid; }
    .sheet-header { display: flex; align-items: center; justify-content: space-between; border-bottom: 0.5mm solid #0F2C59; padding-bottom: 1.5mm; margin-bottom: 3mm; }
    .sheet-header-left { display: flex; align-items: center; gap: 2mm; }
    .sheet-header-logo { height: 6mm; width: auto; object-fit: contain; }
    .sheet-header-title { font-size: 3.1mm; font-weight: 900; color: #0F2C59; letter-spacing: 0.25mm; line-height: 1.1; }
    .sheet-header-title span { color: #D9232A; }
    .sheet-header-sub { font-size: 1.75mm; color: #475569; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; line-height: 1.2; }
    .sheet-header-id { font-size: 2.3mm; font-weight: 800; color: #334155; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .cards-row { display: flex; flex-direction: row; align-items: center; justify-content: center; gap: 1.8mm; width: 100%; page-break-inside: avoid; break-inside: avoid; }
    .card-cut-wrap { box-sizing: content-box; width: 85.6mm; height: 53.98mm; border: 0.35mm dashed #0F2C59; border-radius: 3.6mm; overflow: hidden; flex-shrink: 0; background: #ffffff; }
    .fold-divider { width: 4.2mm; height: 53.98mm; display: flex; flex-direction: column; align-items: center; justify-content: center; flex-shrink: 0; }
    .fold-line { flex: 1; width: 0; border-left: 0.3mm dashed #94a3b8; }
    .fold-label { writing-mode: vertical-rl; transform: rotate(180deg); font-size: 1.55mm; font-weight: 800; color: #64748b; letter-spacing: 0.25mm; padding: 1.2mm 0; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; white-space: nowrap; }
    .card { width: 85.6mm; height: 53.98mm; display: flex; flex-direction: column; justify-content: space-between; background: #ffffff; position: relative; overflow: hidden; }
    .front-header { height: 12.6mm; background: linear-gradient(135deg, #0A234E 0%, #0F2C59 70%, #081C3E 100%); border-bottom: 0.48mm solid #D9232A; padding: 0 2.15mm; display: flex; align-items: center; justify-content: space-between; color: #ffffff; flex-shrink: 0; }
    .front-brand { display: flex; align-items: center; gap: 1.55mm; min-width: 0; }
    .front-logo-pill { width: 8.7mm; height: 8.7mm; padding: 0.85mm; border-radius: 1.35mm; background: #ffffff; border: 0.15mm solid #e2e8f0; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .front-logo-pill img { width: 100%; height: 100%; object-fit: contain; }
    .front-title { font-size: 3.04mm; font-weight: 900; letter-spacing: 0.18mm; line-height: 1; white-space: nowrap; }
    .front-title span { color: #D9232A; }
    .front-sub { font-size: 1.22mm; color: #e0f2fe; font-weight: 700; letter-spacing: 0.12mm; margin-top: 0.48mm; line-height: 1; white-space: nowrap; text-transform: uppercase; }
    .front-chip-wrap { display: flex; align-items: center; gap: 1.1mm; flex-shrink: 0; }
    .front-body { flex: 1; min-height: 0; padding: 1.3mm 2.05mm; display: flex; align-items: stretch; justify-content: space-between; gap: 1.5mm; background: linear-gradient(122deg, #ffffff 0%, #ffffff 30%, #f1f5f9 42%, #ffffff 52%, #eff6ff 66%, #ffffff 78%, #f8fafc 100%); position: relative; }
    .left-col { width: 18.6mm; display: flex; flex-direction: column; justify-content: flex-start; flex-shrink: 0; position: relative; z-index: 2; }
    .photo-box { width: 18.6mm; height: 24.8mm; border-radius: 1.05mm; border: 0.42mm solid #0A234E; overflow: hidden; background: #f1f5f9; }
    .photo-img { width: 100%; height: 100%; object-fit: cover; object-position: top; display: block; }
    .photo-fallback { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.5mm; }
    .photo-fallback span { font-size: 1.05mm; font-weight: 800; color: #94a3b8; letter-spacing: 0.15mm; }
    .sign-strip { width: 100%; height: 5.5mm; margin-top: 0.5mm; border-radius: 0.8mm; border: 0.18mm solid #cbd5e1; background: #EEF4FB; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 0.2mm 0.55mm; text-align: center; }
    .sign-name { display: block; width: 100%; font-family: "Brush Script MT", "Dancing Script", "Caveat", Georgia, serif; font-style: italic; font-weight: 700; font-size: 2.2mm; color: #0A234E; line-height: 1.1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .sign-label { display: block; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.9mm; font-weight: 900; color: #475569; letter-spacing: 0.1mm; margin-top: 0.2mm; line-height: 1; white-space: nowrap; }
    .center-col { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; text-align: left; padding: 0 0.35mm; position: relative; z-index: 2; }
    .emp-pill { height: 5.3mm; background: #0A234E; border: 0.2mm solid #071A3C; border-radius: 1.28mm; padding: 0 1.55mm; display: flex; align-items: center; justify-content: space-between; white-space: nowrap; }
    .emp-label { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 1.28mm; font-weight: 700; color: #e2e8f0; letter-spacing: 0.14mm; text-transform: uppercase; }
    .emp-id { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 2.44mm; font-weight: 900; color: #FACC15; letter-spacing: 0.16mm; }
    .field-lbl { display: block; font-size: 1.1mm; font-weight: 700; color: #475569; letter-spacing: 0.12mm; text-transform: uppercase; line-height: 1; }
    .field-firm { font-size: 2.52mm; font-weight: 900; color: #0A234E; line-height: 1.15; margin-top: 0.2mm; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .field-person { font-size: 2.22mm; font-weight: 800; color: #0A234E; line-height: 1.15; margin-top: 0.2mm; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .field-cat { font-size: 2.18mm; font-weight: 900; color: #D9232A; line-height: 1.15; margin-top: 0.2mm; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .field-loc { font-size: 1.84mm; font-weight: 700; color: #0f172a; line-height: 1.15; margin-top: 0.2mm; display: flex; align-items: center; gap: 0.45mm; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .right-col { width: 14.4mm; display: flex; flex-direction: column; align-items: center; justify-content: space-between; flex-shrink: 0; position: relative; z-index: 2; }
    .seal-ring { width: 11.5mm; height: 11.5mm; border-radius: 50%; padding: 0.98mm; background: conic-gradient(from 40deg, #FACC15, #EF4444, #9333EA, #1D4ED8, #06B6D4, #22C55E, #FACC15); display: flex; align-items: center; justify-content: center; }
    .seal-inner { width: 100%; height: 100%; border-radius: 50%; background: #ffffff; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
    .seal-inner img { width: 5.5mm; height: auto; max-height: 4.0mm; object-fit: contain; }
    .seal-txt { font-size: 0.96mm; font-weight: 900; color: #D9232A; letter-spacing: 0.12mm; margin-top: 0.2mm; line-height: 1; }
    .qr-wrap { display: flex; flex-direction: column; align-items: center; }
    .qr-frame { width: 11.6mm; height: 11.6mm; border-radius: 1.1mm; background: #ffffff; padding: 0.38mm; border: 0.38mm solid #0A234E; display: flex; align-items: center; justify-content: center; }
    .qr-img { width: 100%; height: 100%; object-fit: contain; display: block; }
    .qr-txt { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 1.0mm; font-weight: 800; color: #0A234E; letter-spacing: 0.08mm; margin-top: 0.3mm; white-space: nowrap; }
    .front-footer { height: 5.5mm; background: #0A234E; border-top: 0.35mm solid #D9232A; padding: 0 2.15mm; display: flex; align-items: center; justify-content: space-between; color: #ffffff; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 1.22mm; font-weight: 600; white-space: nowrap; flex-shrink: 0; }
    .back-top-trim { height: 1.95mm; background: #0A234E; border-bottom: 0.42mm solid #D9232A; flex-shrink: 0; }
    .mag-stripe { height: 7.0mm; background: #1E293B; padding: 0 2.4mm; display: flex; align-items: center; flex-shrink: 0; }
    .mag-inner { width: 100%; height: 1.6mm; background: rgba(100, 116, 139, 0.55); }
    .back-notice { padding: 0.72mm 2.4mm; border-bottom: 0.18mm solid #e2e8f0; display: flex; align-items: center; justify-content: space-between; font-size: 1.24mm; font-weight: 600; color: #334155; background: #ffffff; white-space: nowrap; overflow: hidden; }
    .back-notice-meta { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-weight: 700; color: #0A234E; margin-left: 1.5mm; flex-shrink: 0; }
    .back-mid { padding: 0.65mm 2.4mm; margin: auto 0; flex: 1; display: flex; flex-direction: column; justify-content: space-evenly; background: linear-gradient(122deg, #ffffff 0%, #ffffff 35%, #f1f5f9 48%, #ffffff 60%, #eff6ff 76%, #ffffff 100%); }
    .back-sig-row { display: flex; align-items: center; gap: 1.7mm; }
    .back-sig-box { flex: 1; height: 7.2mm; background: #EEF4FB; border-radius: 0.9mm; border: 0.22mm solid #cbd5e1; padding: 0 1.85mm; display: flex; align-items: center; justify-content: space-between; }
    .back-sig-script { font-family: Georgia, serif; font-style: italic; font-weight: 700; font-size: 2.65mm; color: #0A234E; }
    .back-sig-lbl { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 1.1mm; color: #475569; font-weight: 700; text-transform: uppercase; }
    .back-ver-box { height: 7.2mm; padding: 0 1.85mm; border-radius: 0.9mm; background: #0A234E; border: 0.25mm solid #D9232A; display: flex; flex-direction: column; align-items: center; justify-content: center; flex-shrink: 0; }
    .back-ver-lbl { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 1.05mm; color: #bae6fd; font-weight: 700; line-height: 1; }
    .back-ver-id { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 2.05mm; color: #FACC15; font-weight: 900; line-height: 1; margin-top: 0.32mm; }
    .back-terms { font-size: 1.25mm; font-weight: 500; color: #1e293b; line-height: 1.3; text-align: left; display: flex; flex-direction: column; gap: 0.3mm; }
    .back-validity { padding: 0.72mm 1.9mm; background: #FEF9C3; border: 0.24mm solid #f59e0b; border-radius: 0.85mm; display: flex; align-items: center; justify-content: space-between; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 1.3mm; color: #0f172a; }
    .back-bottom { padding: 0.85mm 2.4mm; gap: 1.8mm; border-top: 0.22mm solid #e2e8f0; background: #f8fafc; display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; }
    .barcode-box { width: 30.0mm; padding: 0.52mm 1.0mm; background: #ffffff; border: 0.22mm solid #cbd5e1; border-radius: 0.85mm; display: flex; flex-direction: column; align-items: center; flex-shrink: 0; }
    .barcode-bars { width: 100%; height: 3.5mm; display: flex; align-items: center; justify-content: space-between; overflow: hidden; }
    .barcode-id { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 1.28mm; font-weight: 800; color: #000000; letter-spacing: 0.2mm; margin-top: 0.32mm; line-height: 1; }
    .barcode-iso { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.92mm; font-weight: 700; color: #475569; line-height: 1; margin-top: 0.15mm; }
    .back-hq { flex: 1; min-width: 0; text-align: right; font-size: 1.15mm; color: #1e293b; display: flex; flex-direction: column; gap: 0.24mm; line-height: 1.2; }
    .back-hq-title { font-size: 1.75mm; font-weight: 900; color: #0A234E; }
    .back-hq-title span { color: #D9232A; }
    .back-hq-line { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .back-ribbon { height: 1.45mm; display: flex; width: 100%; flex-shrink: 0; }
    .sheet-footer { margin-top: 2.5mm; text-align: center; }
    .sheet-footer-main { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 2mm; font-weight: 800; color: #1e293b; }
    .sheet-footer-sub { font-size: 1.75mm; color: #64748b; margin-top: 0.5mm; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="sheet-header">
      <div class="sheet-header-left">
        <img src="${escapeHtml(logoUrl)}" alt="HiPRO Logo" class="sheet-header-logo" />
        <div>
          <div class="sheet-header-title">HINDUSTAN <span>PROJECTS</span></div>
          <div class="sheet-header-sub">OFFICIAL SMART PARTNER CARD (ISO 7810 ID-1 CR-80)</div>
        </div>
      </div>
      <div class="sheet-header-id">ID: ${escapeHtml(props.trackingId)}</div>
    </div>

    <div class="cards-row">
      <div class="card-cut-wrap">
        <div class="card">
          <div class="front-header">
            <div class="front-brand">
              <div class="front-logo-pill"><img src="${escapeHtml(logoUrl)}" alt="HiPRO Official Logo" /></div>
              <div>
                <div class="front-title">HINDUSTAN<span>PROJECTS</span></div>
                <div class="front-sub">EPC &amp; INFRASTRUCTURE • VERIFIED CREDENTIAL</div>
              </div>
            </div>
            <div class="front-chip-wrap">
              <svg viewBox="0 0 16 16" style="width:2.9mm;height:2.9mm;color:#FACC15;" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M4 11.5C5.5 10 5.5 6 4 4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
                <path d="M7 13.5C9.5 11 9.5 5 7 2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
                <path d="M10 15C13.5 12 13.5 4 10 1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
              </svg>
              <svg viewBox="0 0 36 26" style="width:8.4mm;height:6.1mm;border-radius:0.9mm;" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="pChipGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FEF08A" /><stop offset="45%" stop-color="#F59E0B" /><stop offset="100%" stop-color="#D97706" /></linearGradient>
                  <linearGradient id="pChipCenter" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FDE047" /><stop offset="100%" stop-color="#CA8A04" /></linearGradient>
                </defs>
                <rect x="0.5" y="0.5" width="35" height="25" rx="4" fill="url(#pChipGold)" stroke="#FEF9C3" stroke-width="0.9" />
                <rect x="11" y="5" width="14" height="16" rx="2.5" fill="url(#pChipCenter)" stroke="#92400E" stroke-width="0.9" />
                <line x1="0.5" y1="9" x2="11" y2="9" stroke="#92400E" stroke-width="0.9" /><line x1="0.5" y1="17" x2="11" y2="17" stroke="#92400E" stroke-width="0.9" />
                <line x1="25" y1="9" x2="35.5" y2="9" stroke="#92400E" stroke-width="0.9" /><line x1="25" y1="17" x2="35.5" y2="17" stroke="#92400E" stroke-width="0.9" />
                <line x1="18" y1="0.5" x2="18" y2="5" stroke="#92400E" stroke-width="0.9" /><line x1="18" y1="21" x2="18" y2="25.5" stroke="#92400E" stroke-width="0.9" />
              </svg>
            </div>
          </div>

          <div class="front-body">
            <div class="left-col">
              <div class="photo-box">${photoHtml}</div>
              <div class="sign-strip">
                <span class="sign-name">${escapeHtml(props.contactName)}</span>
                <span class="sign-label">VERIFIED HOLDER</span>
              </div>
            </div>

            <div class="center-col">
              <div class="emp-pill">
                <span class="emp-label">EMPANELMENT NO:</span>
                <span class="emp-id">${escapeHtml(props.trackingId)}</span>
              </div>
              ${identityBlock}
              <div>
                <span class="field-lbl">TRADE CATEGORY &amp; TIER</span>
                <div class="field-cat">
                  <span style="color:#0A234E;font-weight:800;">${escapeHtml(props.category)}</span>
                  <span style="color:#64748b;margin:0 0.8mm;">•</span>
                  <span style="color:#D9232A;font-weight:900;">[${escapeHtml(props.currentTier?.code || 'CLASS-C')}]</span>
                </div>
              </div>
              <div>
                <span class="field-lbl">VALIDITY &amp; REGISTERED LOCATION</span>
                <div class="field-loc">
                  <span style="font-family:monospace;font-weight:800;color:#1e293b;margin-right:0.8mm;">VALID: ${escapeHtml(props.issueDate)} - ${escapeHtml(props.validThru)}</span>
                  <span style="color:#94a3b8;margin-right:0.8mm;">•</span>
                  <svg viewBox="0 0 24 24" style="width:1.8mm;height:1.8mm;flex-shrink:0;" fill="#D9232A" xmlns="http://www.w3.org/2000/svg"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5S10.62 6.5 12 6.5s2.5 1.12 2.5 2.5S13.38 11.5 12 11.5z"/></svg>
                  <span style="overflow:hidden;text-overflow:ellipsis;">${escapeHtml(props.locationDisplay)}</span>
                </div>
              </div>
            </div>

            <div class="right-col">
              <div class="seal-ring">
                <div class="seal-inner">
                  <img src="${escapeHtml(logoUrl)}" alt="HiPRO Seal" />
                  <span class="seal-txt">VERIFIED</span>
                </div>
              </div>
              <div class="qr-wrap">
                <div class="qr-frame"><img src="${escapeHtml(props.qrUrl)}" alt="Verification QR" class="qr-img" /></div>
                <span class="qr-txt">SCAN TO VERIFY</span>
              </div>
            </div>
          </div>

          <div class="front-footer">
            <span style="display:flex;align-items:center;gap:0.75mm;">
              <svg viewBox="0 0 24 24" style="width:1.95mm;height:1.95mm;flex-shrink:0;" fill="none" stroke="#FFFFFF" stroke-width="2.2" xmlns="http://www.w3.org/2000/svg"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="rgba(255,255,255,0.16)"/><path d="M9 12l2 2 4-4" stroke-linecap="round" stroke-linejoin="round"/></svg>
              <span>ISO 7810 ID-1 CR-80 COMPLIANT • OFFICIAL PROPERTY OF HINDUSTAN PROJECTS</span>
            </span>
            <span style="display:flex;align-items:center;gap:0.6mm;color:#FDE047;font-weight:700;">
              <span style="color:#64748b;margin-right:0.35mm;">|</span>
              <svg viewBox="0 0 24 24" style="width:1.8mm;height:1.8mm;flex-shrink:0;" fill="none" stroke="#FDE047" stroke-width="2" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.2" ry="9.5"/><line x1="2.5" y1="12" x2="21.5" y2="12"/></svg>
              <span>${escapeHtml(props.officialWebsite)}</span>
            </span>
          </div>
        </div>
      </div>

      <div class="fold-divider">
        <div class="fold-line"></div>
        <span class="fold-label">✂ FOLD &amp; CUT ✂</span>
        <div class="fold-line"></div>
      </div>

      <div class="card-cut-wrap">
        <div class="card">
          <div class="back-top-trim"></div>
          <div class="mag-stripe"><div class="mag-inner"></div></div>
          <div class="back-notice">
            <span>Official property of Hindustan Projects. Verify online via QR.</span>
            ${vendorMeta ? `<span class="back-notice-meta">${escapeHtml(vendorMeta)}</span>` : ''}
          </div>
          <div class="back-mid">
            <div class="back-sig-row">
              <div class="back-sig-box">
                <span class="back-sig-script">Hindustan Projects</span>
                <span class="back-sig-lbl">Authorized Signatory</span>
              </div>
              <div class="back-ver-box">
                <span class="back-ver-lbl">VERIFIED VENDOR ID</span>
                <span class="back-ver-id">${escapeHtml(props.trackingId)}</span>
              </div>
            </div>
            <div class="back-terms">
              <div>• Valid for Hindustan Projects commercial bidding, civil execution &amp; site entry.</div>
              <div>• Non-transferable. Misuse or unauthorized duplication will lead to immediate de-listing.</div>
              <div>• Scan front QR or visit ${escapeHtml(props.officialWebsite)} for real-time status verification.</div>
            </div>
            <div class="back-validity">
              <div><strong style="color:#0A234E;">ISSUED:</strong> <span>${escapeHtml(props.issueDate)}</span></div>
              <div style="width:0.25mm;height:2mm;background:#f59e0b;"></div>
              <div><strong style="color:#D9232A;">VALID THRU:</strong> <strong style="color:#D9232A;">${escapeHtml(props.validThru)}</strong></div>
              <div style="width:0.25mm;height:2mm;background:#f59e0b;"></div>
              <div style="color:#047857;font-weight:900;">✔ ACTIVE</div>
            </div>
          </div>
          <div class="back-bottom">
            <div class="barcode-box">
              <div class="barcode-bars">${barcodeBars}</div>
              <div class="barcode-id">*${escapeHtml(props.trackingId)}*</div>
              <div class="barcode-iso">ISO 7810 ID-1 CR-80</div>
            </div>
            <div class="back-hq">
              <div class="back-hq-title">HINDUSTAN <span>PROJECTS</span></div>
              <div style="line-height:1.15;display:flex;align-items:flex-start;justify-content:flex-end;gap:0.35mm;">
                <svg viewBox="0 0 24 24" style="width:1.3mm;height:1.3mm;flex-shrink:0;margin-top:0.1mm;" fill="#D9232A" xmlns="http://www.w3.org/2000/svg"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5S10.62 6.5 12 6.5s2.5 1.12 2.5 2.5S13.38 11.5 12 11.5z"/></svg>
                <span>${escapeHtml(props.officialAddress)}</span>
              </div>
              <div class="back-hq-line" style="font-family:monospace;font-weight:700;color:#D9232A;display:flex;align-items:center;justify-content:flex-end;gap:0.35mm;">
                <svg viewBox="0 0 24 24" style="width:1.3mm;height:1.3mm;flex-shrink:0;" fill="none" stroke="#0A234E" stroke-width="2" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.2" ry="9.5"/><line x1="2.5" y1="12" x2="21.5" y2="12"/></svg>
                <span>${escapeHtml(props.officialWebsite)}</span>
              </div>
              <div class="back-hq-line">Tel: ${escapeHtml(props.officialHelpline)} • Email: ${escapeHtml(props.officialEmail)}</div>
            </div>
          </div>
          <div class="back-ribbon">
            <div style="flex:1;background:#0A234E;"></div>
            <div style="width:33.33%;background:#D9232A;"></div>
          </div>
        </div>
      </div>
    </div>

    <div class="sheet-footer">
      <div class="sheet-footer-main">★ PRINT AT 100% SCALE (ACTUAL SIZE / DO NOT SCALE)</div>
      <div class="sheet-footer-sub">Dimensions: 85.60 mm × 53.98 mm (CR-80). Cut along outer dashed lines &amp; fold along center line for PVC lamination.</div>
    </div>
  </div>
</body>
</html>`;
}

async function renderSmartCardCanvas(props, mode = 'pdf') {
  const cardWidth = 1012;
  const cardHeight = 638;

  const [logoImg, qrImg, photoImg] = await Promise.all([
    loadCorsImage('/hipro-logo.jpg'),
    loadCorsImage(props.qrUrl),
    loadCorsImage(props.passportPhotoUrl),
  ]);

  const drawFront = (ctx, dx, dy) => {
    ctx.save();
    drawRoundedRect(ctx, dx, dy, cardWidth, cardHeight, 36);
    ctx.clip();

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(dx, dy, cardWidth, cardHeight);

    const bannerHeight = 126;
    const bannerGrad = ctx.createLinearGradient(dx, dy, dx + cardWidth, dy + bannerHeight);
    bannerGrad.addColorStop(0, '#0F2C59');
    bannerGrad.addColorStop(0.7, '#0B2545');
    bannerGrad.addColorStop(1, '#091D36');
    ctx.fillStyle = bannerGrad;
    ctx.fillRect(dx, dy, cardWidth, bannerHeight);

    ctx.fillStyle = '#D9232A';
    ctx.fillRect(dx, dy + bannerHeight - 6, cardWidth, 6);

    const logoX = dx + 44;
    const logoY = dy + 22;
    const logoW = 86;
    const logoH = 82;
    if (logoImg) {
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, logoX, logoY, logoW, logoH, 12);
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.drawImage(logoImg, logoX + 6, logoY + 6, logoW - 12, logoH - 12);
    }

    const textOffsetX = logoImg ? logoX + logoW + 20 : logoX + 14;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 26px Arial, Helvetica, sans-serif';
    ctx.fillText('HINDUSTAN', textOffsetX, dy + 56);
    const hW = ctx.measureText('HINDUSTAN').width;
    ctx.fillStyle = '#D9232A';
    ctx.fillText('PROJECTS', textOffsetX + hW + 6, dy + 56);

    ctx.fillStyle = '#93C5FD';
    ctx.font = '700 12px monospace';
    ctx.fillText('EPC & INFRASTRUCTURE • VERIFIED CREDENTIAL', textOffsetX, dy + 82);

    const chipX = dx + cardWidth - 146;
    const chipY = dy + 28;
    const chipW = 96;
    const chipH = 74;
    const chipGrad = ctx.createLinearGradient(chipX, chipY, chipX + chipW, chipY + chipH);
    chipGrad.addColorStop(0, '#FDE68A');
    chipGrad.addColorStop(0.5, '#D97706');
    chipGrad.addColorStop(1, '#FEF3C7');
    ctx.fillStyle = chipGrad;
    drawRoundedRect(ctx, chipX, chipY, chipW, chipH, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(120, 53, 15, 0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(chipX + 22, chipY + 14, 52, 46);
    ctx.beginPath();
    ctx.moveTo(chipX, chipY + 37);
    ctx.lineTo(chipX + 22, chipY + 37);
    ctx.moveTo(chipX + 74, chipY + 37);
    ctx.lineTo(chipX + chipW, chipY + 37);
    ctx.stroke();

    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(chipX - 26, chipY + 37, 14, -0.6, 0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(chipX - 26, chipY + 37, 22, -0.6, 0.6);
    ctx.stroke();

    if (logoImg) {
      ctx.save();
      ctx.globalAlpha = 0.035;
      ctx.drawImage(logoImg, dx + cardWidth / 2 - 130, dy + cardHeight / 2 - 130, 260, 260);
      ctx.restore();
    }

    const pX = dx + 38;
    const pW = 204;
    const pH = 272;
    const pY = dy + 144;

    ctx.save();
    drawRoundedRect(ctx, pX, pY, pW, pH, 12);
    ctx.fillStyle = '#F1F5F9';
    ctx.fill();
    ctx.clip();
    if (photoImg) {
      const scale = Math.max(pW / photoImg.width, pH / photoImg.height);
      const drawW = photoImg.width * scale;
      const drawH = photoImg.height * scale;
      ctx.drawImage(photoImg, pX + (pW - drawW) / 2, pY, drawW, drawH);
    } else {
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.arc(pX + pW / 2, pY + 100, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.ellipse(pX + pW / 2, pY + 240, 76, 60, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#64748B';
      ctx.font = '700 16px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PHOTO', pX + pW / 2, pY + pH - 16);
      ctx.textAlign = 'left';
    }
    ctx.restore();

    ctx.strokeStyle = '#0F2C59';
    ctx.lineWidth = 3.5;
    drawRoundedRect(ctx, pX, pY, pW, pH, 12);
    ctx.stroke();

    const signBoxY = pY + pH + 12;
    const signBoxH = 66;
    ctx.fillStyle = '#EEF4FB';
    drawRoundedRect(ctx, pX, signBoxY, pW, signBoxH, 8);
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#0F2C59';
    ctx.font = 'italic bold 22px Georgia, serif';
    ctx.textAlign = 'center';
    drawTruncatedText(ctx, props.contactName, pX + pW / 2, signBoxY + 30, pW - 18);
    ctx.fillStyle = '#64748B';
    ctx.font = '800 11px monospace';
    ctx.fillText('VERIFIED HOLDER', pX + pW / 2, signBoxY + 52);
    ctx.textAlign = 'left';

    const cX = dx + 266;
    const cW = 504;
    const pillY = dy + 144;
    const pillH = 58;
    ctx.fillStyle = '#0F2C59';
    drawRoundedRect(ctx, cX, pillY, cW, pillH, 14);
    ctx.fill();
    ctx.strokeStyle = '#0B2545';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '700 14px monospace';
    ctx.fillText('EMPANELMENT NO:', cX + 20, pillY + 35);
    ctx.fillStyle = '#FACC15';
    ctx.font = '900 26px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(props.trackingId, cX + cW - 20, pillY + 38);
    ctx.textAlign = 'left';

    const hasDistinctFirmCanvas = Boolean(
      props.companyName &&
        props.contactName &&
        props.companyName.trim().toLowerCase() !== props.contactName.trim().toLowerCase() &&
        props.companyName.trim().toUpperCase() !== 'NOT_PROVIDED' &&
        props.companyName.trim().toUpperCase() !== 'N/A'
    );

    if (hasDistinctFirmCanvas) {
      const r2Y = dy + 226;
      ctx.fillStyle = '#64748B';
      ctx.font = '700 13px Arial, sans-serif';
      ctx.fillText('FIRM / COMPANY NAME', cX, r2Y);
      ctx.fillStyle = '#0A234E';
      ctx.font = '900 28px Arial, sans-serif';
      drawTruncatedText(ctx, props.companyName, cX, r2Y + 32, cW);

      const r3Y = dy + 304;
      ctx.fillStyle = '#64748B';
      ctx.font = '700 13px Arial, sans-serif';
      ctx.fillText('AUTHORIZED PERSON / धारक', cX, r3Y);
      ctx.fillStyle = '#0A234E';
      ctx.font = '800 25px Arial, sans-serif';
      drawTruncatedText(ctx, props.contactName, cX, r3Y + 30, cW);

      const r4Y = dy + 380;
      ctx.fillStyle = '#64748B';
      ctx.font = '700 13px Arial, sans-serif';
      ctx.fillText('TRADE CATEGORY & TIER', cX, r4Y);
      ctx.fillStyle = '#0A234E';
      ctx.font = '900 23px Arial, sans-serif';
      const tierStr = ` • [${props.currentTier?.code || 'CLASS-C'}]`;
      const tierW = ctx.measureText(tierStr).width;
      drawTruncatedText(ctx, props.category, cX, r4Y + 30, Math.max(120, cW - tierW - 10));
      const catRenderedW = Math.min(ctx.measureText(props.category).width, Math.max(120, cW - tierW - 10));
      ctx.fillStyle = '#D9232A';
      ctx.fillText(tierStr, cX + catRenderedW, r4Y + 30);

      const r5Y = dy + 456;
      ctx.fillStyle = '#64748B';
      ctx.font = '700 13px Arial, sans-serif';
      ctx.fillText('VALIDITY & REGISTERED LOCATION', cX, r5Y);
      ctx.fillStyle = '#0A234E';
      ctx.font = '700 19px monospace';
      drawTruncatedText(ctx, `VALID: ${props.issueDate} - ${props.validThru} • ${props.locationDisplay}`, cX, r5Y + 28, cW);
    } else {
      const r2Y = dy + 236;
      ctx.fillStyle = '#64748B';
      ctx.font = '700 13px Arial, sans-serif';
      ctx.fillText('CONTRACTOR / धारक', cX, r2Y);
      ctx.fillStyle = '#0A234E';
      ctx.font = '900 32px Arial, sans-serif';
      drawTruncatedText(ctx, props.contactName || props.companyName, cX, r2Y + 34, cW);

      const r3Y = dy + 328;
      ctx.fillStyle = '#64748B';
      ctx.font = '700 13px Arial, sans-serif';
      ctx.fillText('TRADE CATEGORY & TIER', cX, r3Y);
      ctx.fillStyle = '#0A234E';
      ctx.font = '900 25px Arial, sans-serif';
      const tierStr = ` • [${props.currentTier?.code || 'CLASS-C'}]`;
      const tierW = ctx.measureText(tierStr).width;
      drawTruncatedText(ctx, props.category, cX, r3Y + 32, Math.max(120, cW - tierW - 10));
      const catRenderedW = Math.min(ctx.measureText(props.category).width, Math.max(120, cW - tierW - 10));
      ctx.fillStyle = '#D9232A';
      ctx.fillText(tierStr, cX + catRenderedW, r3Y + 32);

      const r4Y = dy + 420;
      ctx.fillStyle = '#64748B';
      ctx.font = '700 13px Arial, sans-serif';
      ctx.fillText('VALIDITY & REGISTERED LOCATION', cX, r4Y);
      ctx.fillStyle = '#0A234E';
      ctx.font = '700 20px monospace';
      drawTruncatedText(ctx, `VALID: ${props.issueDate} - ${props.validThru} • ${props.locationDisplay}`, cX, r4Y + 30, cW);
    }

    const rX = dx + cardWidth - 196;
    const rW = 160;
    const rMidX = rX + rW / 2;
    const sealY = dy + 216;
    ctx.save();
    ctx.beginPath();
    ctx.arc(rMidX, sealY, 62, 0, Math.PI * 2);
    const sealGrad = ctx.createLinearGradient(rMidX - 62, sealY - 62, rMidX + 62, sealY + 62);
    sealGrad.addColorStop(0, '#F59E0B');
    sealGrad.addColorStop(0.3, '#D9232A');
    sealGrad.addColorStop(0.7, '#0F2C59');
    sealGrad.addColorStop(1, '#10B981');
    ctx.fillStyle = sealGrad;
    ctx.fill();
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(rMidX, sealY, 52, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    if (logoImg) {
      ctx.drawImage(logoImg, rMidX - 28, sealY - 28, 56, 36);
    }
    ctx.fillStyle = '#D9232A';
    ctx.font = '900 11px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VERIFIED', rMidX, sealY + 24);
    ctx.textAlign = 'left';
    ctx.restore();

    const qrSize = 140;
    const qrX = rMidX - qrSize / 2;
    const qrY = dy + 312;
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, qrX, qrY, qrSize, qrSize, 10);
    ctx.fill();
    ctx.strokeStyle = '#0A234E';
    ctx.lineWidth = 3;
    ctx.stroke();
    if (qrImg) {
      ctx.drawImage(qrImg, qrX + 8, qrY + 8, qrSize - 16, qrSize - 16);
    } else {
      ctx.fillStyle = '#0A234E';
      ctx.font = '700 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('VERIFY ID', rMidX, qrY + qrSize / 2);
      ctx.textAlign = 'left';
    }
    ctx.fillStyle = '#0A234E';
    ctx.font = '900 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SCAN TO VERIFY', rMidX, qrY + qrSize + 22);
    ctx.textAlign = 'left';

    const footY = dy + cardHeight - 58;
    ctx.fillStyle = '#0F2C59';
    ctx.fillRect(dx, footY, cardWidth, 58);
    ctx.fillStyle = '#D9232A';
    ctx.fillRect(dx, footY, cardWidth, 4);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 13px monospace';
    ctx.fillText('ISO 7810 ID-1 CR-80 COMPLIANT • OFFICIAL PROPERTY OF HINDUSTAN PROJECTS', dx + 38, footY + 36);
    ctx.fillStyle = '#FDE047';
    ctx.font = '800 14.5px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`|  ${props.officialWebsite}`, dx + cardWidth - 38, footY + 36);
    ctx.textAlign = 'left';

    ctx.restore();
  };

  const drawBack = (ctx, dx, dy) => {
    ctx.save();
    drawRoundedRect(ctx, dx, dy, cardWidth, cardHeight, 36);
    ctx.clip();

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(dx, dy, cardWidth, cardHeight);

    ctx.fillStyle = '#0F2C59';
    ctx.fillRect(dx, dy, cardWidth, 22);
    ctx.fillStyle = '#D9232A';
    ctx.fillRect(dx, dy + 22, cardWidth, 4);

    ctx.fillStyle = '#1E293B';
    ctx.fillRect(dx, dy + 32, cardWidth, 76);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(dx, dy + 62, cardWidth, 16);

    ctx.fillStyle = '#475569';
    ctx.font = '600 14px Arial, sans-serif';
    ctx.fillText('Official property of Hindustan Projects. Verify online via QR.', dx + 40, dy + 136);

    const vendorMetaCanvas = [
      props.phone ? `Mob: ${props.phone}` : null,
      props.pan && props.pan !== 'N/A' ? `PAN: ${props.pan}` : null,
      props.gstin ? `GST: ${props.gstin}` : null,
    ]
      .filter(Boolean)
      .join(' • ');
    if (vendorMetaCanvas) {
      ctx.fillStyle = '#0F2C59';
      ctx.font = '700 14px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(vendorMetaCanvas, dx + cardWidth - 40, dy + 136);
      ctx.textAlign = 'left';
    }

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(dx + 40, dy + 148);
    ctx.lineTo(dx + cardWidth - 40, dy + 148);
    ctx.stroke();

    const sigW = 600;
    const sigH = 78;
    const sigY = dy + 162;
    ctx.fillStyle = '#EEF4FB';
    drawRoundedRect(ctx, dx + 40, sigY, sigW, sigH, 10);
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#0F2C59';
    ctx.font = 'italic bold 28px Georgia, serif';
    ctx.fillText('Hindustan Projects', dx + 60, sigY + 46);
    ctx.fillStyle = '#475569';
    ctx.font = '700 12px monospace';
    ctx.fillText('AUTHORIZED SIGNATORY', dx + sigW - 195, sigY + 44);

    const verX = dx + 40 + sigW + 20;
    const verW = cardWidth - 40 - verX;
    ctx.fillStyle = '#0F2C59';
    drawRoundedRect(ctx, verX, sigY, verW, sigH, 10);
    ctx.fill();
    ctx.strokeStyle = '#D9232A';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#BAE6FD';
    ctx.font = '800 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('VERIFIED VENDOR ID', verX + verW / 2, sigY + 30);
    ctx.fillStyle = '#FACC15';
    ctx.font = '900 22px monospace';
    ctx.fillText(props.trackingId, verX + verW / 2, sigY + 60);
    ctx.textAlign = 'left';

    const termsY = sigY + sigH + 30;
    ctx.fillStyle = '#334155';
    ctx.font = '600 14.5px Arial, sans-serif';
    [
      '• Valid for Hindustan Projects commercial bidding, civil execution & site entry.',
      '• Non-transferable. Misuse or unauthorized duplication will lead to immediate de-listing.',
      `• Scan front QR or visit ${props.officialWebsite} for real-time status verification.`,
    ].forEach((line, i) => {
      ctx.fillText(line, dx + 40, termsY + i * 24);
    });

    const valStripY = termsY + 72;
    const valStripH = 42;
    ctx.fillStyle = '#FEF9C3';
    drawRoundedRect(ctx, dx + 40, valStripY, cardWidth - 80, valStripH, 8);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.font = 'bold 15px monospace';
    ctx.fillStyle = '#0F2C59';
    ctx.fillText(`ISSUED: ${props.issueDate}`, dx + 58, valStripY + 26);
    ctx.fillStyle = '#D9232A';
    ctx.fillText(`VALID THRU: ${props.validThru}`, dx + 350, valStripY + 26);
    ctx.fillStyle = '#047857';
    ctx.fillText('✔ ACTIVE', dx + cardWidth - 155, valStripY + 26);

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(dx + 40, dy + 420);
    ctx.lineTo(dx + cardWidth - 40, dy + 420);
    ctx.stroke();

    const barX = dx + 40;
    const barY = dy + 432;
    const barW = 370;
    const barH = 148;
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, barX, barY, barW, barH, 8);
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#000000';
    let currX = barX + 18;
    for (let b = 0; b < 48; b += 1) {
      const w = b % 4 === 0 || b % 7 === 0 ? 5.5 : b % 3 === 0 ? 3.5 : 2.2;
      ctx.fillRect(currX, barY + 14, w, 64);
      currX += w + (b % 2 === 0 ? 4 : 5);
      if (currX > barX + barW - 22) break;
    }

    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`*${props.trackingId}*`, barX + barW / 2, barY + 106);
    ctx.fillStyle = '#475569';
    ctx.font = '700 11.5px monospace';
    ctx.fillText('ISO 7810 ID-1 CR-80', barX + barW / 2, barY + 130);
    ctx.textAlign = 'left';

    const infoX = dx + 440;
    const infoY = dy + 452;
    ctx.fillStyle = '#0F2C59';
    ctx.font = '900 20px Arial, sans-serif';
    ctx.fillText('HINDUSTAN PROJECTS', infoX, infoY);
    ctx.fillStyle = '#334155';
    ctx.font = '600 13.5px Arial, sans-serif';
    drawTruncatedText(ctx, props.officialAddress, infoX, infoY + 30, cardWidth - 40 - infoX);
    ctx.fillStyle = '#D9232A';
    ctx.font = '700 14.5px monospace';
    ctx.fillText(props.officialWebsite, infoX, infoY + 56);
    ctx.fillStyle = '#334155';
    ctx.font = '600 13.5px Arial, sans-serif';
    drawTruncatedText(ctx, `Tel: ${props.officialHelpline} • Email: ${props.officialEmail}`, infoX, infoY + 84, cardWidth - 40 - infoX);

    ctx.fillStyle = '#0F2C59';
    ctx.fillRect(dx, dy + cardHeight - 8, cardWidth * 0.7, 8);
    ctx.fillStyle = '#D9232A';
    ctx.fillRect(dx + cardWidth * 0.7, dy + cardHeight - 8, cardWidth * 0.3, 8);

    ctx.restore();
  };

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  if (mode === 'front') {
    canvas.width = cardWidth;
    canvas.height = cardHeight;
    drawFront(ctx, 0, 0);
    return { canvas, logoImg };
  }

  if (mode === 'back') {
    canvas.width = cardWidth;
    canvas.height = cardHeight;
    drawBack(ctx, 0, 0);
    return { canvas, logoImg };
  }

  if (mode === 'both') {
    const sheetPadding = 60;
    const gap = 84;
    canvas.width = cardWidth * 2 + sheetPadding * 2 + gap;
    canvas.height = cardHeight + 190;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#0F2C59';
    ctx.font = '900 24px Arial, sans-serif';
    ctx.fillText('HINDUSTAN PROJECTS — PVC SMART PARTNER CARD SPECIFICATION', sheetPadding, 48);
    ctx.fillStyle = '#D9232A';
    ctx.font = '700 13px monospace';
    ctx.fillText(`CR-80 ISO 7810 COMPLIANT (85.60 × 53.98 MM) • ID: ${props.trackingId} • ${props.officialWebsite}`, sheetPadding, 76);

    drawFront(ctx, sheetPadding, 115);
    const cutX = sheetPadding + cardWidth + gap / 2;
    ctx.save();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(cutX, 115);
    ctx.lineTo(cutX, 115 + cardHeight);
    ctx.stroke();
    ctx.restore();
    drawBack(ctx, sheetPadding + cardWidth + gap, 115);

    ctx.fillStyle = '#64748B';
    ctx.font = '600 14px Arial, sans-serif';
    ctx.fillText(`PRINT AT 100% SCALE • ${props.officialAddress} | Support: ${props.officialHelpline}`, sheetPadding, canvas.height - 28);
    return { canvas, logoImg };
  }

  // mode === 'pdf': A4 portrait sheet matching the exact side-by-side print sheet screenshot
  const W = 2480;
  const H = 3508;
  canvas.width = W;
  canvas.height = H;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  const marginX = 140;
  const topY = 140;
  const contentW = W - marginX * 2; // 2200

  // Header
  if (logoImg) {
    ctx.drawImage(logoImg, marginX, topY, 72, 72);
  }
  const headTextX = logoImg ? marginX + 92 : marginX;
  ctx.fillStyle = '#0F2C59';
  ctx.font = '900 36px Arial, sans-serif';
  ctx.fillText('HINDUSTAN ', headTextX, topY + 34);
  const hw = ctx.measureText('HINDUSTAN ').width;
  ctx.fillStyle = '#D9232A';
  ctx.fillText('PROJECTS', headTextX + hw, topY + 34);

  ctx.fillStyle = '#475569';
  ctx.font = '600 20px monospace';
  ctx.fillText('OFFICIAL SMART PARTNER CARD (ISO 7810 ID-1 CR-80)', headTextX, topY + 64);

  ctx.fillStyle = '#334155';
  ctx.font = '700 26px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`ID: ${props.trackingId}`, W - marginX, topY + 52);
  ctx.textAlign = 'left';

  ctx.strokeStyle = '#0F2C59';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(marginX, topY + 92);
  ctx.lineTo(W - marginX, topY + 92);
  ctx.stroke();

  const rowY = topY + 130;
  const gap = 96;
  const frontX = marginX;
  const backX = marginX + cardWidth + gap;

  // Outer dashed cut boxes matching print layout
  ctx.save();
  ctx.strokeStyle = '#0F2C59';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 8]);
  drawRoundedRect(ctx, frontX - 4, rowY - 4, cardWidth + 8, cardHeight + 8, 38);
  ctx.stroke();
  drawRoundedRect(ctx, backX - 4, rowY - 4, cardWidth + 8, cardHeight + 8, 38);
  ctx.stroke();

  const midX = frontX + cardWidth + gap / 2;
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(midX, rowY);
  ctx.lineTo(midX, rowY + cardHeight);
  ctx.stroke();
  ctx.restore();

  drawFront(ctx, frontX, rowY);
  drawBack(ctx, backX, rowY);

  // Footer
  ctx.fillStyle = '#1E293B';
  ctx.font = '800 24px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('★ PRINT AT 100% SCALE (ACTUAL SIZE / DO NOT SCALE)', W / 2, rowY + cardHeight + 60);
  ctx.fillStyle = '#64748B';
  ctx.font = '500 20px Arial, sans-serif';
  ctx.fillText('Dimensions: 85.60 mm × 53.98 mm (CR-80). Cut along outer dashed lines & fold along center line for PVC lamination.', W / 2, rowY + cardHeight + 96);
  ctx.textAlign = 'left';

  void contentW;
  return { canvas, logoImg };
}

async function generateSmartCardPdfBlob(props) {
  const { canvas } = await renderSmartCardCanvas(props, 'pdf');
  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.94);
  const base64 = jpegDataUrl.split(',')[1];
  const binStr = atob(base64);
  const jpegBytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i += 1) {
    jpegBytes[i] = binStr.charCodeAt(i);
  }
  return buildSinglePagePdfBlob(jpegBytes, canvas.width, canvas.height);
}

/**
 * Official HINDUSTAN PROJECTS PVC Smart Card preview, PDF download & print modal matching Hipro-Web.
 */
export function HiproSmartCardModal({ vendor, isOpen, onClose, t }) {
  const [activeSide, setActiveSide] = useState('front');
  const [showBothSides, setShowBothSides] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState('');
  const [cmsMeta, setCmsMeta] = useState({
    phone: '+91 98765 43210',
    email: 'procurement@hindustanprojects.in',
    address: 'Opp. Mukherji Park, Above Bhagwati Coffee House, Bhopal Ganj, Bhilwara - 311001, Rajasthan, India',
  });

  useEffect(() => {
    if (!isOpen) return;
    setActiveSide('front');
    setShowBothSides(false);
    setDownloadSuccess('');
    setDownloadMenuOpen(false);
    fetch(`${API_BASE}/api/empanelment/content`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && json.content) {
          setCmsMeta((prev) => ({
            phone: json.content.phone || prev.phone,
            email: json.content.email || prev.email,
            address: json.content.address || prev.address,
          }));
        }
      })
      .catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !vendor) return null;

  const trackingId = vendor.empanelmentTrackingId || `HP-LOC-${String(vendor.id || '000000').slice(0, 8).toUpperCase()}`;
  const companyName = vendor.businessName || vendor.name || 'Registered Partner';
  const contactName = vendor.name || vendor.businessName || 'Authorized Signatory';
  const category = vendor.specialization || vendor.category || 'General Trade';
  const city = vendor.city || vendor.district || '';
  const state = vendor.state || '';
  const pin = vendor.pincode || vendor.pinCode || vendor.postalCode || '';
  const locationDisplay =
    (city && pin ? `${city} - ${pin}` : null) ||
    (city && state ? `${city}, ${state}` : null) ||
    city ||
    state ||
    'BHILWARA, Rajasthan';

  const tierKey = String(
    vendor.empanelmentTier ||
      (vendor.capacity === 'LARGE' ? 'CLASS_A' : vendor.capacity === 'MEDIUM' ? 'CLASS_B' : 'CLASS_C')
  ).toUpperCase();

  const tierConfig = {
    TIER_A: { code: 'CLASS-A' },
    CLASS_A: { code: 'CLASS-A' },
    TIER_B: { code: 'CLASS-B' },
    CLASS_B: { code: 'CLASS-B' },
    TIER_C: { code: 'CLASS-C' },
    CLASS_C: { code: 'CLASS-C' },
    TIER_D: { code: 'CLASS-D' },
    CLASS_D: { code: 'CLASS-D' },
  };
  const currentTier = tierConfig[tierKey] || tierConfig.CLASS_C;

  const rawBaseDate = vendor.approvedAt || vendor.createdAt || vendor.created_at;
  const baseIssueDate = rawBaseDate && !Number.isNaN(new Date(rawBaseDate).getTime()) ? new Date(rawBaseDate) : new Date();
  const issueDate = baseIssueDate.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }).toUpperCase();
  const expiryDateObj = new Date(baseIssueDate);
  expiryDateObj.setFullYear(expiryDateObj.getFullYear() + 2);
  const validThru = expiryDateObj.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }).toUpperCase();

  const qrVerifyUrl = `${CANONICAL_HOST}/empanelment/verify-partner?id=${encodeURIComponent(trackingId)}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(qrVerifyUrl)}`;

  const cardProps = {
    companyName,
    contactName,
    trackingId,
    category,
    city,
    state,
    locationDisplay,
    currentTier,
    issueDate,
    validThru,
    qrUrl,
    officialWebsite: 'www.hindustanprojects.in',
    officialAddress: cmsMeta.address,
    officialHelpline: cmsMeta.phone,
    officialEmail: cmsMeta.email,
    phone: vendor.phone || null,
    pan: vendor.panNumber || vendor.pan || null,
    gstin: vendor.gstinNumber || vendor.gstin || null,
    passportPhotoUrl: vendor.imageUrl || vendor.passportPhotoUrl || null,
  };

  const handlePrintCard = () => {
    const baseHref = document.baseURI || '/';
    const logoAbsUrl = new URL('/hipro-logo.jpg', baseHref).href;
    const html = buildStandalonePrintHtml(cardProps, logoAbsUrl, baseHref);

    let iframe = document.getElementById('hipro-print-iframe');
    if (iframe && iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
    iframe = document.createElement('iframe');
    iframe.id = 'hipro-print-iframe';
    iframe.style.position = 'fixed';
    iframe.style.left = '-10000px';
    iframe.style.top = '0';
    iframe.style.width = '210mm';
    iframe.style.height = '297mm';
    iframe.style.border = 'none';
    iframe.style.pointerEvents = 'none';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      window.print();
      return;
    }

    doc.open();
    doc.write(html);
    doc.close();

    let triggered = false;
    const triggerIframePrint = () => {
      if (triggered) return;
      triggered = true;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          try {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
          } catch (_) {
            window.print();
          }
        });
      });
    };

    const images = Array.from(doc.images || []);
    if (images.length === 0) {
      setTimeout(triggerIframePrint, 80);
      return;
    }

    const imagePromises = images.map((img) => {
      if (img.complete) {
        return typeof img.decode === 'function' ? img.decode().catch(() => {}) : Promise.resolve();
      }
      return new Promise((resolve) => {
        img.addEventListener('load', () => resolve(), { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      });
    });

    const safetyTimeout = setTimeout(triggerIframePrint, 2500);
    Promise.all(imagePromises).then(() => {
      clearTimeout(safetyTimeout);
      triggerIframePrint();
    });
  };

  const handleSavePdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    setDownloadMenuOpen(false);
    try {
      const pdfBlob = await generateSmartCardPdfBlob(cardProps);
      const url = URL.createObjectURL(pdfBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `HindustanProjects-SmartCard-${trackingId}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setDownloadSuccess(t('Downloaded Official Partner ID Card (PDF)!', 'पार्टनर ID कार्ड (PDF) डाउनलोड हो गया!'));
      setTimeout(() => setDownloadSuccess(''), 4000);
    } catch (_) {
      handlePrintCard();
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadPng = async (type) => {
    if (isDownloading) return;
    setIsDownloading(true);
    setDownloadMenuOpen(false);
    try {
      const { canvas } = await renderSmartCardCanvas(cardProps, type);
      const dataUrl = canvas.toDataURL('image/png', 1.0);
      const link = document.createElement('a');
      link.download =
        type === 'front'
          ? `HindustanProjects-Card-Front-${trackingId}.png`
          : type === 'back'
          ? `HindustanProjects-Card-Back-${trackingId}.png`
          : `HindustanProjects-SmartCard-DualSheet-${trackingId}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setDownloadSuccess(t(`Downloaded ${type.toUpperCase()} PNG (300 DPI)!`, `${type.toUpperCase()} फोटो डाउनलोड हो गई!`));
      setTimeout(() => setDownloadSuccess(''), 4000);
    } catch (_) {
      handlePrintCard();
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto" onClick={onClose}>
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" />
      <div
        className="relative z-10 w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden text-xs flex flex-col max-h-[94vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-3.5 border-b border-slate-100 bg-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#0F2C59] p-1 flex items-center justify-center shadow-md border border-[#0B2545] shrink-0">
              <img src="/hipro-logo.jpg" alt="HiPRO Logo" className="h-full w-auto object-contain rounded-xl" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-black text-[#0F2C59] tracking-tight truncate">
                  Official PVC Smart Partner Card
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-red-50 text-[#D9232A] border border-red-200">
                  Verified
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium truncate">
                Standard CR-80 (85.60 × 53.98 mm) partner smart identity
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="px-4 sm:px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => { setActiveSide('front'); setShowBothSides(false); }}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                activeSide === 'front' && !showBothSides ? 'bg-[#0F2C59] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Front Side
            </button>
            <button
              type="button"
              onClick={() => { setActiveSide('back'); setShowBothSides(false); }}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                activeSide === 'back' && !showBothSides ? 'bg-[#0F2C59] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Back Side
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowBothSides(!showBothSides)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                showBothSides ? 'bg-[#0F2C59] text-white border-[#0F2C59]' : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{showBothSides ? 'Single Card' : 'Both Sides'}</span>
            </button>

            {!showBothSides && (
              <button
                type="button"
                onClick={() => setActiveSide(activeSide === 'front' ? 'back' : 'front')}
                className="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-[#D9232A] font-bold text-xs border border-red-200 flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Flip ↷</span>
              </button>
            )}
          </div>
        </div>

        {/* Viewing Stage */}
        <div className="p-4 sm:p-6 bg-slate-100/70 flex-1 overflow-y-auto flex flex-col items-center justify-center min-h-[280px]">
          {downloadSuccess && (
            <div className="mb-4 w-full p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{downloadSuccess}</span>
            </div>
          )}

          {!showBothSides ? (
            <div className="w-full max-w-[450px] flex flex-col items-center">
              <div
                className="w-full aspect-[85.6/53.98] cursor-pointer relative"
                style={{ perspective: '1400px' }}
                onClick={() => setActiveSide(activeSide === 'front' ? 'back' : 'front')}
                title="Click card to flip"
              >
                <div
                  className="w-full h-full relative transition-transform duration-700 rounded-2xl"
                  style={{
                    transformStyle: 'preserve-3d',
                    transform: activeSide === 'back' ? 'rotateY(180deg)' : 'rotateY(0deg)',
                  }}
                >
                  <div className="absolute inset-0 w-full h-full" style={{ backfaceVisibility: 'hidden' }}>
                    <UnifiedCardFront {...cardProps} />
                  </div>
                  <div className="absolute inset-0 w-full h-full" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
                    <UnifiedCardBack {...cardProps} />
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 mt-3 text-center flex items-center gap-1.5">
                <RotateCw className="w-3.5 h-3.5 text-[#D9232A]" />
                <span>{t('Tap the card or click Flip to see Front & Back.', 'Front और Back देखने के लिए कार्ड पर क्लिक करें।')}</span>
              </p>
            </div>
          ) : (
            <div className="w-full max-w-[450px] space-y-4">
              <div className="space-y-1">
                <p className="text-[10.5px] font-bold text-slate-700">Front Side</p>
                <div className="w-full aspect-[85.6/53.98]">
                  <UnifiedCardFront {...cardProps} />
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-[10.5px] font-bold text-slate-700">Back Side</p>
                <div className="w-full aspect-[85.6/53.98]">
                  <UnifiedCardBack {...cardProps} />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-4 border-t border-slate-200 bg-white flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] text-slate-500">ISO 7810 ID-1 PVC (85.60 × 53.98 mm)</p>

          <div className="flex flex-wrap items-center justify-end gap-2 relative">
            <button
              type="button"
              onClick={handleSavePdf}
              disabled={downloadingPdf}
              className="px-3.5 py-2.5 rounded-2xl bg-red-50 hover:bg-red-100 text-[#D9232A] border border-red-200 font-black text-xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            >
              {downloadingPdf ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              <span>{downloadingPdf ? t('Saving PDF...', 'PDF बन रहा है...') : t('Save as PDF', 'PDF सेव करें')}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setDownloadMenuOpen(!downloadMenuOpen)}
                disabled={isDownloading}
                className="px-3.5 py-2.5 rounded-2xl bg-[#D9232A] hover:bg-[#B91C1C] text-white font-black text-xs shadow-md flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isDownloading ? '...' : 'PNG'}</span>
                <ChevronDown className="w-3 h-3" />
              </button>

              {downloadMenuOpen && (
                <div className="absolute right-0 bottom-full mb-2 w-52 bg-white rounded-2xl shadow-xl border border-slate-200 p-1.5 z-20 space-y-1">
                  <button
                    type="button"
                    onClick={() => handleDownloadPng('front')}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center justify-between cursor-pointer"
                  >
                    <span>Front (PNG)</span>
                    <span className="text-[10px] text-slate-400 font-mono">300 DPI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPng('back')}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center justify-between cursor-pointer"
                  >
                    <span>Back (PNG)</span>
                    <span className="text-[10px] text-slate-400 font-mono">300 DPI</span>
                  </button>
                  <div className="h-[1px] bg-slate-100 my-1" />
                  <button
                    type="button"
                    onClick={() => handleDownloadPng('both')}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#D9232A] bg-red-50 hover:bg-red-100 flex items-center justify-between cursor-pointer"
                  >
                    <span>Both Sides (PNG)</span>
                    <span className="text-[10px] text-[#D9232A] font-mono">Sheet</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handlePrintCard}
              className="px-4 py-2.5 rounded-2xl bg-[#0F2C59] hover:bg-[#0B2545] text-white font-black text-xs shadow-md flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-amber-400" />
              <span>{t('Print PVC Card', 'कार्ड प्रिंट करें')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Compute normalized profile verification state from a vendor record.
 */
export function getVendorVerificationState(vendorProfile = {}) {
  const empStatus = String(
    vendorProfile.empanelmentStatus ||
      (vendorProfile.documentsVerified ? 'APPROVED' : 'PENDING_VERIFICATION')
  ).toUpperCase();
  const accountStatus = String(vendorProfile.status || '').toLowerCase();
  const isBlocked =
    ['inactive', 'blocked', 'suspended'].includes(accountStatus) ||
    ['REJECTED', 'BLACKLISTED'].includes(empStatus);
  const isApproved = !isBlocked && (empStatus === 'APPROVED' || Boolean(vendorProfile.documentsVerified));
  const isDocsRequested = empStatus === 'DOCS_REQUESTED' || empStatus === 'REVISION_REQUESTED';
  const isRejected = empStatus === 'REJECTED' || empStatus === 'BLACKLISTED';
  const isPendingReview = !isApproved && !isDocsRequested && !isRejected;

  const isAdventure = String(vendorProfile.category || '').toLowerCase().includes('adventure');
  const hasIdentity = Boolean(vendorProfile.phone);
  const hasKycDocs = Boolean(
    (vendorProfile.aadhaarUrl || vendorProfile.aadhaarNumber) &&
      (vendorProfile.panUrl || vendorProfile.panNumber)
  );
  const hasOperationalSetup = isAdventure
    ? Boolean(vendorProfile.city && vendorProfile.specialization)
    : Boolean(vendorProfile.gstinNumber || vendorProfile.accountNumber || vendorProfile.specialization);

  const checklist = [
    {
      key: 'identity',
      labelEn: 'Basic Registration',
      labelHi: 'पंजीकरण विवरण',
      done: hasIdentity,
    },
    {
      key: 'kyc',
      labelEn: 'Aadhaar & PAN Upload',
      labelHi: 'आधार और पैन अपलोड',
      done: hasKycDocs,
    },
    {
      key: 'ops',
      labelEn: isAdventure ? 'Location & Activity Info' : 'Bank & Work Details',
      labelHi: isAdventure ? 'लोकेशन और एक्टिविटी विवरण' : 'बैंक और कार्य विवरण',
      done: hasOperationalSetup,
    },
    {
      key: 'admin',
      labelEn: 'Admin Approval',
      labelHi: 'एडमिन स्वीकृति',
      done: isApproved,
    },
  ];
  const completedCount = checklist.filter((c) => c.done).length;

  return {
    empStatus,
    isBlocked,
    isApproved,
    isDocsRequested,
    isRejected,
    isPendingReview,
    isAdventure,
    checklist,
    completedCount,
    totalCount: checklist.length,
    progressPct: Math.round((completedCount / checklist.length) * 100),
  };
}

/**
 * Reusable live Profile Verification Status panel shown on Construction, Adventure & Profile tabs.
 */
export function ProfileVerificationCard({ vendorProfile, onSelectTab, onRefreshProfile, accent = 'construction', t }) {
  const state = getVendorVerificationState(vendorProfile);
  const accentBtn = accent === 'adventure' ? 'bg-[#0F766E] hover:bg-[#0D9488]' : 'bg-[#0F2C59] hover:bg-[#0B2545]';

  const statusMeta = state.isApproved
    ? {
        badgeBg: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        border: 'border-emerald-200 bg-emerald-50/40',
        labelEn: 'VERIFIED',
        labelHi: 'सत्यापित',
        titleEn: 'Account Verified',
        titleHi: 'अकाउंट सत्यापित है',
        descEn: state.isAdventure
          ? 'Your profile is verified. You can manage bookings and guest check-ins.'
          : 'Your profile is verified. You can now send quotes and accept work.',
        descHi: state.isAdventure
          ? 'आपका प्रोफ़ाइल सत्यापित है। अब आप बुकिंग और चेक-इन संभाल सकते हैं।'
          : 'आपका प्रोफ़ाइल सत्यापित है। अब आप कोटेशन भेज सकते हैं और काम स्वीकार कर सकते हैं।',
      }
    : state.isDocsRequested
    ? {
        badgeBg: 'bg-amber-100 text-amber-900 border-amber-300',
        border: 'border-amber-300 bg-amber-50/70',
        labelEn: 'DOCS REQUESTED',
        labelHi: 'दस्तावेज़ मांगे गए',
        titleEn: 'Please Re-upload Documents',
        titleHi: 'कृपया दस्तावेज़ दोबारा अपलोड करें',
        descEn: 'Please upload clear photos of your Aadhaar, PAN, or GST in Documents.',
        descHi: 'सत्यापन पूरा करने के लिए कृपया दस्तावेज़ टैब में स्पष्ट फोटो अपलोड करें।',
      }
    : state.isRejected || state.isBlocked
    ? {
        badgeBg: 'bg-red-100 text-red-800 border-red-200',
        border: 'border-red-200 bg-red-50/70',
        labelEn: state.empStatus.replace(/_/g, ' ') || 'RESTRICTED',
        labelHi: 'अस्वीकृत / निलंबित',
        titleEn: 'Account Restricted',
        titleHi: 'अकाउंट निलंबित / अस्वीकृत',
        descEn: 'Please contact Support to resolve your account verification.',
        descHi: 'समस्या सुलझाने के लिए कृपया सहायता डेस्क से संपर्क करें।',
      }
    : {
        badgeBg: 'bg-amber-100 text-amber-900 border-amber-200',
        border: 'border-amber-200 bg-amber-50/50',
        labelEn: state.empStatus.replace(/_/g, ' '),
        labelHi: 'जांच लंबित',
        titleEn: 'Verification in Progress',
        titleHi: 'सत्यापन प्रक्रिया में है',
        descEn: 'We are reviewing your profile and documents. Quotation features will unlock once approved.',
        descHi: 'आपकी प्रोफ़ाइल और दस्तावेज़ों की जांच चल रही है। स्वीकृति के बाद कोटेशन सुविधा शुरू हो जाएगी।',
      };

  return (
    <div className={`rounded-2xl sm:rounded-3xl border p-4 sm:p-5 space-y-4 ${statusMeta.border}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${statusMeta.badgeBg}`}>
              {t(statusMeta.labelEn, statusMeta.labelHi)}
            </span>
            <span className="text-[11px] font-mono font-bold text-slate-600">
              {state.completedCount}/{state.totalCount} {t('Checks Completed', 'जांच पूरी')} ({state.progressPct}%)
            </span>
          </div>
          <h2 className="text-sm sm:text-base font-black text-slate-950">{t(statusMeta.titleEn, statusMeta.titleHi)}</h2>
          <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed">{t(statusMeta.descEn, statusMeta.descHi)}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {onRefreshProfile && (
            <button
              type="button"
              onClick={onRefreshProfile}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{t('Check Status', 'स्थिति जांचें')}</span>
            </button>
          )}
          {!state.isApproved && onSelectTab && (
            <button
              type="button"
              onClick={() => onSelectTab('documents')}
              className={`px-4 py-2 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${accentBtn}`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>{t('Open Document Vault', 'दस्तावेज़ वॉल्ट')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Verification Progress Bar + 4-Step Checklist */}
      <div className="space-y-2.5">
        <div className="h-1.5 w-full rounded-full bg-white/90 border border-slate-200/80 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${state.isApproved ? 'bg-emerald-600' : accent === 'adventure' ? 'bg-[#0F766E]' : 'bg-[#dc2626]'}`}
            style={{ width: `${state.progressPct}%` }}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {state.checklist.map((step) => (
            <div
              key={step.key}
              className={`px-3 py-2 rounded-xl border text-[11px] flex items-center gap-2 bg-white ${
                step.done ? 'border-emerald-200 text-slate-900' : 'border-slate-200 text-slate-500'
              }`}
            >
              {step.done ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              ) : (
                <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              )}
              <span className="font-semibold truncate">{t(step.labelEn, step.labelHi)}</span>
            </div>
          ))}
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
  apiBase = '',
  onSelectTab,
  onOpenSmartCard,
  onOpenDispatchQuote,
  onRefreshProfile,
  onProfileUpdated,
  showToastMsg,
  t,
}) {
  const empStatus = String(
    vendorProfile.empanelmentStatus ||
      (vendorProfile.documentsVerified ? 'APPROVED' : 'PENDING_VERIFICATION')
  ).toUpperCase();
  const isBlockedStatus =
    ['inactive', 'blocked', 'suspended'].includes(String(vendorProfile.status || '').toLowerCase()) ||
    ['REJECTED', 'BLACKLISTED'].includes(empStatus);
  const isApproved = !isBlockedStatus && (empStatus === 'APPROVED' || Boolean(vendorProfile.documentsVerified));
  const isDocsRequested = empStatus === 'DOCS_REQUESTED' || empStatus === 'REVISION_REQUESTED';

  const trackingId = vendorProfile.empanelmentTrackingId || '';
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
      {/* Live Profile Verification Tracker */}
      <ProfileVerificationCard
        vendorProfile={vendorProfile}
        onSelectTab={onSelectTab}
        onRefreshProfile={onRefreshProfile}
        accent={isAdventure ? 'adventure' : 'construction'}
        t={t}
      />

      {/* 1. WELCOME HEADER */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <VendorProfileImageControl
              vendorProfile={vendorProfile}
              apiBase={apiBase}
              onProfileUpdated={onProfileUpdated}
              showToastMsg={showToastMsg}
              variant="dashboard"
              accent="construction"
              t={t}
            />
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                {trackingId && (
                  <span className="font-mono text-xs font-bold text-[#dc2626] bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-lg">
                    {trackingId}
                  </span>
                )}
                <span
                  className={`px-2.5 py-0.5 rounded-lg text-xs font-black uppercase tracking-wider ${
                    isApproved
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      : isDocsRequested
                      ? 'bg-purple-100 text-purple-800 border border-purple-200'
                      : 'bg-amber-100 text-amber-800 border border-amber-200'
                  }`}
                >
                  {empStatus.replace(/_/g, ' ')}
                </span>
                {vendorProfile.empanelmentSource === 'HIPRO_WEB' && isApproved && (
                  <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase bg-slate-900 text-white">
                    Hindustan Projects
                  </span>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight truncate">
                {vendorProfile.businessName || vendorProfile.name || t('Vendor Dashboard', 'वेंडर डैशबोर्ड')}
              </h1>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 sm:gap-2.5 pt-2 lg:pt-0">
            <button
              type="button"
              onClick={onOpenSmartCard}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center justify-center gap-2 transition-all"
            >
              <Printer className="w-4 h-4 text-amber-400" />
              <span>{t('Partner ID Card', 'पार्टनर ID कार्ड')}</span>
            </button>

            {vendorProfile.empanelmentTrackingId && (
              <a
                href={`${CANONICAL_HOST}/empanelment/verify-partner?id=${encodeURIComponent(vendorProfile.empanelmentTrackingId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-bold flex items-center justify-center gap-2 transition-all"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>{t('Verify ID Online', 'ऑनलाइन सत्यापन')}</span>
                <ExternalLink className="w-3 h-3 text-slate-400" />
              </a>
            )}

            {!isApproved ? (
              <button
                type="button"
                onClick={() => onSelectTab('profile')}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold flex items-center justify-center gap-2 transition-all"
              >
                <Lock className="w-4 h-4 text-amber-600" />
                <span>{t('Approval Pending', 'स्वीकृति लंबित')}</span>
              </button>
            ) : !isAdventure ? (
              <button
                type="button"
                onClick={() => onSelectTab('builder')}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center justify-center gap-2 transition-all"
              >
                <Calculator className="w-4 h-4" />
                <span>{t('Build BOQ Quote', 'BOQ कोटेशन बनाएं')}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSelectTab('adventure')}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center justify-center gap-2 transition-all"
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
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{t('Partner Tier', 'पार्टनर श्रेणी')}</span>
              <Award className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-black text-slate-950">{tierLabel}</div>
              <p className="text-[11px] text-slate-500 mt-0.5 truncate">{vendorProfile.specialization || t('Construction Partner', 'निर्माण पार्टनर')}</p>
            </div>
            <div className={`text-[10px] font-bold flex items-center gap-1 ${isApproved ? 'text-emerald-600' : 'text-amber-600'}`}>
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isApproved ? t('Verified Account', 'सत्यापित अकाउंट') : t('Verification Pending', 'सत्यापन बाकी')}</span>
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
                {totalRequestsCount === 0
                  ? t('No open requests', 'कोई अनुरोध नहीं')
                  : `${empanelmentDispatches.length} ${t('Direct', 'सीधे')} • ${vendorRequests.length} ${t('Customer', 'ग्राहक')}`}
              </p>
            </div>
            <div className="text-[10px] font-bold text-blue-600 flex items-center gap-1">
              <span>{t('Open Requests', 'अनुरोध देखें')}</span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('quotes')}
            className="text-left bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between space-y-3 hover:border-red-300 transition-colors group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{t('My Quotations', 'मेरे कोटेशन')}</span>
              <TrendingUp className="w-5 h-5 text-purple-500 group-hover:scale-110 transition-transform" />
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-black text-slate-950">{vendorQuotes.length + vendorRFQs.length}</div>
              <p className="text-[11px] text-slate-500 mt-0.5">{t('Total Value', 'कुल मूल्य')}: {formatInr(totalQuotesValue)}</p>
            </div>
            <div className="text-[10px] font-bold text-purple-600 flex items-center gap-1">
              <span>{t('View All', 'सभी देखें')}</span>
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
              <p className="text-[11px] text-slate-500 mt-0.5">{t('Confirmed jobs', 'स्वीकृत कार्य')}</p>
            </div>
            <div className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
              <span>{t('Open Work', 'कार्य देखें')}</span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>
        </div>
      )}

      {/* 3. DUAL COLUMN: QUICK ACTIONS & QUOTATION REQUESTS + PVC SMART CARD & ACTIVITY */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Quick Actions */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {t('Quick Actions', 'त्वरित कार्य')}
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
                    {isAdventure ? t('Adventure Passes', 'एडवेंचर पास') : t('Quotation Requests', 'कोटेशन अनुरोध')}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {isAdventure
                      ? t('Check bookings and guest check-ins.', 'बुकिंग और गेस्ट चेक-इन देखें।')
                      : t('View project scopes and send quotes.', 'काम देखें और कोटेशन भेजें।')}
                  </p>
                </div>
              </button>

              {!isApproved ? (
                <button
                  type="button"
                  onClick={() => onSelectTab('profile')}
                  className="text-left p-4 rounded-2xl border border-amber-200 bg-amber-50/50 hover:bg-amber-50 transition-all flex flex-col justify-between space-y-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-amber-950">
                      {t('Build Quotation (Locked)', 'कोटेशन बनाएं (लॉक)')}
                    </h3>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      {t('Unlocks after your profile is approved.', 'प्रोफ़ाइल स्वीकृत होने के बाद खुलेगा।')}
                    </p>
                  </div>
                </button>
              ) : !isAdventure ? (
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
                      {t('Create Quotation', 'कोटेशन बनाएं')}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {t('Make an itemized quote with GST.', 'आइटम और GST के साथ कोटेशन बनाएं।')}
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
                      {t('View business and bank details.', 'कंपनी और बैंक विवरण देखें।')}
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
                    {t('Documents & KYC', 'दस्तावेज़ और KYC')}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {t('Upload Aadhaar, PAN, GST & bank details.', 'आधार, पैन, GST और बैंक विवरण अपलोड करें।')}
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Recent Requests & Quotes */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-sm text-slate-950 tracking-tight">
                {t('Recent Requests & Quotes', 'हाल के अनुरोध और कोटेशन')}
              </h2>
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
                <span className="font-mono text-xs font-black text-[#0F2C59]">{t('PARTNER ID CARD', 'पार्टनर ID कार्ड')}</span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-black uppercase">
                {empStatus.replace(/_/g, ' ')}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                {vendorProfile.imageUrl ? (
                  <img src={vendorProfile.imageUrl} alt={vendorProfile.businessName || vendorProfile.name} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-base font-black text-[#0F2C59]">
                    {(vendorProfile.businessName || vendorProfile.name || 'P').charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[10px] text-slate-500 uppercase font-mono font-semibold">
                  {t('Registered Partner', 'पंजीकृत पार्टनर')}
                </p>
                <h3 className="font-black text-sm text-[#0F2C59] mt-0.5 truncate">
                  {vendorProfile.businessName || vendorProfile.name}
                </h3>
                <p className="text-xs text-[#D9232A] font-bold mt-1 truncate">
                  {tierLabel} • {vendorProfile.specialization || vendorProfile.category}
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-mono">
              <span className="font-bold text-slate-800 truncate">ID: {trackingId || vendorProfile.id}</span>
              <span className="truncate">{vendorProfile.city || 'India'}</span>
            </div>

            <button
              type="button"
              onClick={onOpenSmartCard}
              className="w-full py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#0B2545] text-white text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-amber-400" />
              <span>{t('View & Print ID Card', 'ID कार्ड देखें और प्रिंट करें')}</span>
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
                      <p className="font-semibold text-slate-800">
                        {log.action === 'WORK_ASSIGNED'
                          ? t('Work Assigned', 'कार्य सौंपा गया')
                          : log.action === 'QUOTATION_SUBMITTED'
                          ? t('Quotation Sent', 'कोटेशन भेजा गया')
                          : t('Quotation Requested', 'कोटेशन अनुरोध')}
                      </p>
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
          <h2 className="font-black text-sm sm:text-base text-slate-950">
            {t('Direct Quotation Requests', 'सीधे कोटेशन अनुरोध')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('Work scopes shared directly with you by Hindustan Projects.', 'हिन्दुस्तान प्रोजेक्ट्स द्वारा सीधे भेजे गए कार्य।')}
          </p>
        </div>
        <span className="px-3 py-1 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold shrink-0">
          {dispatches.length} {t('Requests', 'अनुरोध')}
        </span>
      </div>

      {dispatches.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
          {t('No direct requests right now. Customer requests are shown below.', 'अभी कोई सीधा अनुरोध नहीं है। ग्राहक अनुरोध नीचे दिखेंगे।')}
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
 * Document Vault & Management Tab matching Hipro-Web /empanelment/portal/documents.
 * Allows vendors to inspect, edit reference numbers, upload KYC scans, and preview PDFs/images directly.
 */
export function HiproDocumentVaultTab({ vendorProfile, apiBase = '', onProfileUpdated, showToastMsg, t }) {
  const [previewDoc, setPreviewDoc] = useState(null);
  const [editingKey, setEditingKey] = useState(null);
  const [savingKey, setSavingKey] = useState(null);
  const [docForm, setDocForm] = useState({
    aadhaarNumber: vendorProfile?.aadhaarNumber || '',
    aadhaarUrl: vendorProfile?.aadhaarUrl || '',
    panNumber: vendorProfile?.panNumber || '',
    panUrl: vendorProfile?.panUrl || '',
    gstinNumber: vendorProfile?.gstinNumber || '',
    gstCertificateUrl: vendorProfile?.gstCertificateUrl || '',
    bankName: vendorProfile?.bankName || '',
    accountNumber: vendorProfile?.accountNumber || '',
    ifscCode: vendorProfile?.ifscCode || '',
    bankPassbookUrl: vendorProfile?.bankPassbookUrl || '',
    msmeUdyamNo: vendorProfile?.msmeUdyamNo || '',
  });

  React.useEffect(() => {
    setDocForm({
      aadhaarNumber: vendorProfile?.aadhaarNumber || '',
      aadhaarUrl: vendorProfile?.aadhaarUrl || '',
      panNumber: vendorProfile?.panNumber || '',
      panUrl: vendorProfile?.panUrl || '',
      gstinNumber: vendorProfile?.gstinNumber || '',
      gstCertificateUrl: vendorProfile?.gstCertificateUrl || '',
      bankName: vendorProfile?.bankName || '',
      accountNumber: vendorProfile?.accountNumber || '',
      ifscCode: vendorProfile?.ifscCode || '',
      bankPassbookUrl: vendorProfile?.bankPassbookUrl || '',
      msmeUdyamNo: vendorProfile?.msmeUdyamNo || '',
    });
  }, [vendorProfile?.id, vendorProfile?.aadhaarNumber, vendorProfile?.aadhaarUrl, vendorProfile?.panNumber, vendorProfile?.panUrl, vendorProfile?.gstinNumber, vendorProfile?.gstCertificateUrl, vendorProfile?.bankName, vendorProfile?.accountNumber, vendorProfile?.ifscCode, vendorProfile?.bankPassbookUrl, vendorProfile?.msmeUdyamNo]);

  const docs = [
    {
      key: 'aadhaar',
      title: t('Aadhaar Card (KYC Proof)', 'आधार कार्ड (KYC पहचान)'),
      required: true,
      numberField: 'aadhaarNumber',
      urlField: 'aadhaarUrl',
      numberLabel: t('Aadhaar Number', 'आधार नंबर'),
      placeholder: '12-digit Aadhaar (e.g. 1234 5678 9012)',
      number: vendorProfile?.aadhaarNumber,
      url: vendorProfile?.aadhaarUrl,
    },
    {
      key: 'pan',
      title: t('PAN Card', 'पैन कार्ड'),
      required: true,
      numberField: 'panNumber',
      urlField: 'panUrl',
      numberLabel: t('PAN Number', 'पैन नंबर'),
      placeholder: 'e.g. ABCDE1234F',
      number: vendorProfile?.panNumber,
      url: vendorProfile?.panUrl,
    },
    {
      key: 'gst',
      title: t('GST & MSME Certificate', 'GST और MSME प्रमाणपत्र'),
      required: false,
      numberField: 'gstinNumber',
      urlField: 'gstCertificateUrl',
      numberLabel: t('GSTIN Number', 'GSTIN नंबर'),
      placeholder: '15-char GSTIN (e.g. 08ABCDE1234F1Z5)',
      number: vendorProfile?.gstinNumber,
      url: vendorProfile?.gstCertificateUrl,
    },
    {
      key: 'bank',
      title: t('Cancelled Cheque / Bank Passbook', 'बैंक पासबुक / रद्द चेक'),
      required: false,
      numberField: 'accountNumber',
      urlField: 'bankPassbookUrl',
      numberLabel: t('Bank Account Number', 'बैंक खाता संख्या'),
      placeholder: 'Account Number',
      number: vendorProfile?.accountNumber ? `A/C ••••${String(vendorProfile.accountNumber).slice(-4)}` : null,
      url: vendorProfile?.bankPassbookUrl,
    },
  ];

  const uploadedCount = docs.filter((d) => Boolean(d.url || d.number)).length;

  const handleFileSelect = (urlField, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      showToastMsg?.(t('File size must be under 4 MB.', 'फ़ाइल का आकार 4 MB से कम होना चाहिए।'), 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDocForm((prev) => ({ ...prev, [urlField]: reader.result }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveDoc = async (doc) => {
    if (!vendorProfile?.id) return;
    setSavingKey(doc.key);
    try {
      const payload = {};
      if (doc.key === 'aadhaar') {
        payload.aadhaarNumber = docForm.aadhaarNumber.trim() || null;
        payload.aadhaarUrl = docForm.aadhaarUrl.trim() || null;
      } else if (doc.key === 'pan') {
        payload.panNumber = docForm.panNumber.trim().toUpperCase() || null;
        payload.panUrl = docForm.panUrl.trim() || null;
      } else if (doc.key === 'gst') {
        payload.gstinNumber = docForm.gstinNumber.trim().toUpperCase() || null;
        payload.gstCertificateUrl = docForm.gstCertificateUrl.trim() || null;
        payload.msmeUdyamNo = docForm.msmeUdyamNo.trim().toUpperCase() || null;
      } else if (doc.key === 'bank') {
        payload.bankName = docForm.bankName.trim() || null;
        payload.accountNumber = docForm.accountNumber.trim() || null;
        payload.ifscCode = docForm.ifscCode.trim().toUpperCase() || null;
        payload.bankPassbookUrl = docForm.bankPassbookUrl.trim() || null;
      }

      const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${apiBase}/api/v1/vendors/${encodeURIComponent(vendorProfile.id)}/documents`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (data.success && data.vendor) {
        onProfileUpdated?.(data.vendor);
        setEditingKey(null);
        showToastMsg?.(t('Document saved and synced with Super Admin!', 'दस्तावेज़ सहेजा गया और सुपर एडमिन से सिंक हो गया!'), 'success');
      } else {
        showToastMsg?.(data.error || t('Failed to save document', 'दस्तावेज़ सहेजने में त्रुटि'), 'error');
      }
    } catch (err) {
      showToastMsg?.(t('Network error saving document', 'दस्तावेज़ सहेजते समय नेटवर्क त्रुटि'), 'error');
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-slate-950">{t('Documents & KYC', 'दस्तावेज़ और KYC')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t(
              'Upload your Aadhaar, PAN, GST, and bank details for verification.',
              'सत्यापन के लिए आधार, पैन, GST और बैंक विवरण अपलोड करें।'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <span className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
            vendorProfile?.documentsVerified
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-amber-50 text-amber-800 border-amber-200'
          }`}>
            {vendorProfile?.documentsVerified
              ? t('KYC Verified', 'KYC सत्यापित')
              : t(`${uploadedCount}/4 Docs Uploaded`, `${uploadedCount}/4 दस्तावेज़ अपलोड`)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {docs.map((doc) => {
          const uploaded = Boolean(doc.url || doc.number);
          const isEditing = editingKey === doc.key;
          const isSaving = savingKey === doc.key;
          return (
            <div key={doc.key} className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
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
                      {doc.key === 'bank' && (vendorProfile?.bankName || vendorProfile?.ifscCode) && (
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {[vendorProfile.bankName, vendorProfile.ifscCode].filter(Boolean).join(' • ')}
                        </p>
                      )}
                      {doc.key === 'gst' && vendorProfile?.msmeUdyamNo && (
                        <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                          MSME Udyam: {vendorProfile.msmeUdyamNo}
                        </p>
                      )}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                      vendorProfile?.documentsVerified
                        ? 'bg-emerald-100 text-emerald-800'
                        : uploaded
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {vendorProfile?.documentsVerified ? t('VERIFIED', 'सत्यापित') : uploaded ? t('ON FILE', 'उपलब्ध') : t('PENDING', 'बकाया')}
                  </span>
                </div>

                {isEditing && (
                  <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 space-y-3 text-xs">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">{doc.numberLabel}</label>
                      <input
                        type="text"
                        value={docForm[doc.numberField]}
                        onChange={(e) => setDocForm((prev) => ({ ...prev, [doc.numberField]: e.target.value }))}
                        placeholder={doc.placeholder}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-mono text-xs focus:outline-none focus:border-slate-900"
                      />
                    </div>

                    {doc.key === 'gst' && (
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          {t('MSME / Udyam Number (Optional)', 'MSME / उद्यम नंबर (वैकल्पिक)')}
                        </label>
                        <input
                          type="text"
                          value={docForm.msmeUdyamNo}
                          onChange={(e) => setDocForm((prev) => ({ ...prev, msmeUdyamNo: e.target.value }))}
                          placeholder="UDYAM-XX-00-0000000"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-mono text-xs focus:outline-none focus:border-slate-900"
                        />
                      </div>
                    )}

                    {doc.key === 'bank' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">{t('Bank Name', 'बैंक का नाम')}</label>
                          <input
                            type="text"
                            value={docForm.bankName}
                            onChange={(e) => setDocForm((prev) => ({ ...prev, bankName: e.target.value }))}
                            placeholder="e.g. State Bank of India"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs focus:outline-none focus:border-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">{t('IFSC Code', 'IFSC कोड')}</label>
                          <input
                            type="text"
                            value={docForm.ifscCode}
                            onChange={(e) => setDocForm((prev) => ({ ...prev, ifscCode: e.target.value }))}
                            placeholder="e.g. SBIN0001234"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-mono text-xs uppercase focus:outline-none focus:border-slate-900"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        {t('Upload Scan (Image or PDF, max 4 MB)', 'स्कैन अपलोड करें (फोटो या PDF, अधिकतम 4 MB)')}
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{docForm[doc.urlField] ? t('Replace File', 'फ़ाइल बदलें') : t('Choose File', 'फ़ाइल चुनें')}</span>
                          <input
                            type="file"
                            accept="image/*,application/pdf"
                            onChange={(e) => handleFileSelect(doc.urlField, e)}
                            className="hidden"
                          />
                        </label>
                        {docForm[doc.urlField] && (
                          <span className="text-[11px] font-semibold text-emerald-700">
                            {t('File attached and ready to save', 'फ़ाइल संलग्न है')}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingKey(null)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-600 font-bold text-xs hover:bg-slate-100"
                      >
                        {t('Cancel', 'रद्द करें')}
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleSaveDoc(doc)}
                        className="px-3.5 py-1.5 rounded-lg bg-[#0F2C59] hover:bg-slate-900 text-white font-bold text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{isSaving ? t('Saving...', 'सहेजा जा रहा है...') : t('Save Document', 'दस्तावेज़ सहेजें')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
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
                    {uploaded ? t('Reference number on record', 'दस्तावेज़ नंबर रिकॉर्ड में दर्ज है') : t('No scan uploaded yet', 'अभी कोई स्कैन अपलोड नहीं')}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => setEditingKey(isEditing ? null : doc.key)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploaded ? t('Update / Replace', 'अपडेट / बदलें') : t('Upload Document', 'दस्तावेज़ अपलोड करें')}</span>
                </button>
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
              {String(previewDoc.url).startsWith('data:application/pdf') || String(previewDoc.url).toLowerCase().includes('.pdf') ? (
                <iframe src={previewDoc.url} title={previewDoc.name} className="w-full h-[62vh] rounded-xl bg-white" />
              ) : (
                <img src={previewDoc.url} alt={previewDoc.name} className="max-w-full max-h-[62vh] object-contain rounded-xl" />
              )}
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
export function HiproCompanyProfileTab({ vendorProfile, apiBase = '', onOpenSmartCard, onProfileUpdated, showToastMsg, t }) {
  const rows = [
    { label: t('Business Name', 'व्यवसाय का नाम'), value: vendorProfile.businessName },
    { label: t('Contact Person', 'संपर्क व्यक्ति'), value: vendorProfile.name },
    { label: t('Mobile Number', 'मोबाइल नंबर'), value: vendorProfile.phone },
    { label: t('Email Address', 'ईमेल पता'), value: vendorProfile.email || '—' },
    { label: t('Work Category', 'कार्य श्रेणी'), value: `${vendorProfile.category || ''}${vendorProfile.specialization ? ` • ${vendorProfile.specialization}` : ''}` },
    { label: t('Experience & Team Size', 'अनुभव और टीम'), value: `${vendorProfile.experience || '—'}${vendorProfile.teamSize ? ` (${vendorProfile.teamSize})` : ''}` },
    { label: t('Address & Pincode', 'पता एवं पिनकोड'), value: [vendorProfile.address, vendorProfile.district || vendorProfile.city, vendorProfile.state, vendorProfile.pincode].filter(Boolean).join(', ') || vendorProfile.city || '—' },
    { label: t('Partner ID & Tier', 'पार्टनर ID और श्रेणी'), value: `${vendorProfile.empanelmentTrackingId || vendorProfile.id} • ${(vendorProfile.empanelmentTier || vendorProfile.capacity || 'CLASS C').replace(/_/g, ' ')}` },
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
          <h2 className="text-lg sm:text-xl font-black text-slate-950">{t('Company Profile', 'कंपनी प्रोफ़ाइल')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('Your business, service area, and bank details.', 'आपकी कंपनी, कार्यक्षेत्र और बैंक विवरण।')}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSmartCard}
          className="px-4 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#0B2545] text-white text-xs font-bold inline-flex items-center gap-2 shrink-0"
        >
          <Printer className="w-4 h-4 text-amber-400" />
          <span>{t('View ID Card', 'ID कार्ड देखें')}</span>
        </button>
      </div>

      <VendorProfileImageControl
        vendorProfile={vendorProfile}
        apiBase={apiBase}
        onProfileUpdated={onProfileUpdated}
        showToastMsg={showToastMsg}
        variant="section"
        accent={String(vendorProfile?.category || '').toLowerCase().includes('adventure') ? 'adventure' : 'construction'}
        t={t}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-slate-900 border-b border-slate-100 pb-3">
            <Building2 className="w-4 h-4 text-[#dc2626]" />
            <h3 className="font-black text-sm">{t('Business Details', 'कंपनी विवरण')}</h3>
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
            <h3 className="font-black text-sm">{t('Tax & Bank Details', 'कर एवं बैंक विवरण')}</h3>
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
      badge: String(d.status || '').replace(/_/g, ' '),
      title: `Direct Request: ${d.title}`,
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
      badge: String(vendorProfile.empanelmentStatus || vendorProfile.status || 'ACTIVE').replace(/_/g, ' '),
      title: t('Partner Profile Active', 'पार्टनर प्रोफ़ाइल सक्रिय'),
      sub: `${vendorProfile.empanelmentTrackingId || vendorProfile.id} • ${vendorProfile.businessName}`,
      date: vendorProfile.syncedAt || vendorProfile.created_at,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6">
        <h2 className="text-lg sm:text-xl font-black text-slate-950">{t('Activity History', 'गतिविधि इतिहास')}</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          {t('Your quotation requests, submitted quotes, and assigned jobs.', 'आपके कोटेशन अनुरोध, भेजे गए कोटेशन और सौंपे गए कार्य।')}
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
