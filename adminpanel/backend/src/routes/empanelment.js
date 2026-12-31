const express = require('express');
const crypto = require('crypto');
const axios = require('axios');
const jwt = require('jsonwebtoken');
const prisma = require('../prisma');
const { authenticate, requireAdmin, isVendorApproved } = require('../middleware/auth');
const { addNotification } = require('./notifications');
const { canonicalCityName } = require('../utils/city');
const {
  DEFAULT_HIPRO_WEB_URL,
  ALLOWED_TEAM_SIZE_BRACKETS,
  ALLOWED_TURNOVER_BRACKETS,
  PAN_REGEX,
  decodeGstin,
  normalizeIndianPhone,
  fetchRemoteApplications,
  fetchExternalVendors,
  hasExternalVendorCredentials,
  ensureExternalVendorsSynced,
  fetchRemoteByTrackingOrPhone,
  upsertSyncedVendor,
  syncAllFromHiproWeb,
  pushWorkOrderToHiproWeb,
  verifyHiproWeb2FA,
} = require('../services/empanelmentSync.service');
const {
  sendPhoneOtp,
  verifyPhoneOtp,
  verifyOtpToken,
  verifyMsg91WidgetToken,
} = require('../services/vendorOtp.service');

const router = express.Router();

async function fetchLiveCategoriesFromHiproWeb() {
  const remoteRes = await axios.get(`${DEFAULT_HIPRO_WEB_URL}/api/empanelment/categories`, {
    timeout: 8000,
    headers: { Accept: 'application/json' },
  });
  if (remoteRes?.data?.success && Array.isArray(remoteRes.data.categories)) {
    return remoteRes.data;
  }
  throw new Error('Invalid categories payload from Hipro-Web');
}

async function fetchLiveFormConfigFromHiproWeb() {
  const remoteRes = await axios.get(`${DEFAULT_HIPRO_WEB_URL}/api/empanelment/form-config`, {
    timeout: 8000,
    headers: { Accept: 'application/json' },
  });
  if (remoteRes?.data?.success && remoteRes.data.config) {
    return remoteRes.data;
  }
  throw new Error('Invalid form-config payload from Hipro-Web');
}

function findSubcategoryName(subIds, categories = []) {
  if (!Array.isArray(subIds) || subIds.length === 0 || !Array.isArray(categories)) return null;
  const targets = new Set(subIds.map((id) => String(id)));
  const names = [];
  for (const cat of categories) {
    const subs = Array.isArray(cat?.subcategories) ? cat.subcategories : [];
    for (const s of subs) {
      if (targets.has(String(s.id)) || targets.has(String(s.name))) {
        names.push(s.name);
      }
    }
  }
  return names.length > 0 ? names.join(', ') : null;
}

// =========================================================================
// 1. PUBLIC HINDUSTAN PROJECTS EMPANELMENT ENDPOINTS
//    Mirrors Hipro-Web /api/empanelment/* contracts
// =========================================================================

// GET /api/empanelment/categories
router.get('/categories', async (req, res) => {
  try {
    const payload = await fetchLiveCategoriesFromHiproWeb();
    const audienceParam = String(req.query.audience || req.query.type || '').trim().toUpperCase();
    if (audienceParam === 'SUPPLIER' || audienceParam === 'CONTRACTOR') {
      const filtered = payload.categories.filter((c) => {
        const aud = String(c?.audience || 'ALL').toUpperCase();
        return aud === 'ALL' || aud === audienceParam;
      });
      return res.json({ ...payload, categories: filtered.length > 0 ? filtered : payload.categories });
    }
    return res.json(payload);
  } catch (err) {
    return res.status(502).json({
      success: false,
      error: `Failed to fetch dynamic categories from ${DEFAULT_HIPRO_WEB_URL}: ${err.message}`,
      categories: [],
    });
  }
});

// GET /api/empanelment/form-config
router.get('/form-config', async (_req, res) => {
  try {
    const payload = await fetchLiveFormConfigFromHiproWeb();
    return res.json(payload);
  } catch (err) {
    return res.status(502).json({
      success: false,
      error: `Failed to fetch dynamic form configuration from ${DEFAULT_HIPRO_WEB_URL}: ${err.message}`,
    });
  }
});

// GET /api/empanelment/otp/config
router.get('/otp/config', (_req, res) => {
  const widgetId = process.env.MSG91_WIDGET_ID?.trim() || '366b426d6d35343439373933';
  const tokenAuth = process.env.MSG91_TOKEN_AUTH?.trim() || '';
  return res.json({
    success: true,
    enabled: Boolean(widgetId && tokenAuth),
    widgetId,
    tokenAuth,
  });
});

// GET /api/empanelment/check-phone?phone=...
const TEST_UNLIMITED_PHONES = new Set(['7742467106']);

router.get('/check-phone', async (req, res) => {
  try {
    const cleanPhone = normalizeIndianPhone(String(req.query.phone || ''));
    if (!cleanPhone || TEST_UNLIMITED_PHONES.has(cleanPhone)) {
      return res.json({ success: true, alreadyRegistered: false });
    }

    const existing = await prisma.vendor.findFirst({
      where: {
        OR: [{ phone: cleanPhone }, { phone: `+91${cleanPhone}` }],
      },
      select: {
        id: true,
        empanelmentTrackingId: true,
        empanelmentStatus: true,
        status: true,
      },
    });

    if (existing) {
      return res.json({
        success: true,
        alreadyRegistered: true,
        status: existing.empanelmentStatus || existing.status || 'SUBMITTED',
        trackingId: existing.empanelmentTrackingId || existing.id,
      });
    }

    // Check Hipro-Web remote backend if available
    try {
      const remoteRes = await axios.get(
        `${DEFAULT_HIPRO_WEB_URL}/api/empanelment/check-phone`,
        { params: { phone: cleanPhone }, timeout: 5000 }
      );
      if (remoteRes.data?.alreadyRegistered) {
        return res.json(remoteRes.data);
      }
    } catch (_) {}

    return res.json({ success: true, alreadyRegistered: false });
  } catch {
    return res.json({ success: true, alreadyRegistered: false });
  }
});

// POST /api/empanelment/otp/send (Proxies hindustanprojects.in with local fallback)
router.post('/otp/send', async (req, res) => {
  try {
    try {
      const remoteRes = await axios.post(
        `${DEFAULT_HIPRO_WEB_URL}/api/empanelment/otp/send`,
        req.body,
        {
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          timeout: 12000,
          validateStatus: () => true,
        }
      );
      if (remoteRes.status < 500 && remoteRes.data && typeof remoteRes.data.success === 'boolean') {
        return res.status(remoteRes.status).json(remoteRes.data);
      }
    } catch (_) {}

    const result = await sendPhoneOtp(req.body?.phone);
    return res.json({
      success: true,
      message:
        result.smsMode === 'LIVE'
          ? `OTP sent to +91 ${result.phone}`
          : `OTP generated for +91 ${result.phone}`,
      ...result,
    });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message || 'Failed to send OTP' });
  }
});

// POST /api/empanelment/otp/verify (Proxies hindustanprojects.in with local fallback)
router.post('/otp/verify', async (req, res) => {
  try {
    try {
      const remoteRes = await axios.post(
        `${DEFAULT_HIPRO_WEB_URL}/api/empanelment/otp/verify`,
        req.body,
        {
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          timeout: 12000,
          validateStatus: () => true,
        }
      );
      if (remoteRes.status < 500 && remoteRes.data && typeof remoteRes.data.success === 'boolean') {
        return res.status(remoteRes.status).json(remoteRes.data);
      }
    } catch (_) {}

    const result = await verifyPhoneOtp(req.body?.phone, req.body?.otp);
    return res.json({
      success: true,
      message: 'Mobile number verified successfully.',
      ...result,
    });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message || 'Invalid OTP' });
  }
});

// POST /api/empanelment/otp/verify-widget
router.post('/otp/verify-widget', async (req, res) => {
  try {
    try {
      const remoteRes = await axios.post(
        `${DEFAULT_HIPRO_WEB_URL}/api/empanelment/otp/verify-widget`,
        req.body,
        {
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          timeout: 12000,
          validateStatus: () => true,
        }
      );
      if (remoteRes.status < 500 && remoteRes.data && typeof remoteRes.data.success === 'boolean') {
        return res.status(remoteRes.status).json(remoteRes.data);
      }
    } catch (_) {}

    const { phone, accessToken } = req.body || {};
    const result = await verifyMsg91WidgetToken(accessToken, phone);
    return res.json({
      success: true,
      message: 'Mobile number verified via MSG91 successfully.',
      ...result,
    });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message || 'MSG91 verification failed' });
  }
});

// POST /api/empanelment/gst-verify
router.post('/gst-verify', async (req, res) => {
  try {
    const remoteRes = await axios.post(
      `${DEFAULT_HIPRO_WEB_URL}/api/empanelment/gst-verify`,
      req.body,
      {
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        timeout: 10000,
        validateStatus: () => true,
      }
    );
    if (remoteRes.status < 500 && remoteRes.data) {
      return res.status(remoteRes.status).json(remoteRes.data);
    }
  } catch (_) {}

  const result = decodeGstin(req.body?.gstin);
  if (!result.valid) {
    return res.status(400).json({ success: false, valid: false, error: result.error });
  }
  return res.json({ success: true, ...result });
});

// POST /api/empanelment/apply (Exact Hipro-Web 5-Step Vendor Registration)
router.post('/apply', async (req, res) => {
  try {
    const data = req.body || {};
    const contactName = typeof data.contactName === 'string' ? data.contactName.trim() : '';
    const companyName =
      typeof data.companyName === 'string' && data.companyName.trim().length > 0
        ? data.companyName.trim()
        : contactName;
    const phone = normalizeIndianPhone(data.phone || '');
    const email =
      typeof data.email === 'string' && data.email.trim().length > 0
        ? data.email.trim().toLowerCase()
        : null;

    const rawPan = typeof data.pan === 'string' ? data.pan.trim().toUpperCase() : '';
    const hasPan = data.hasPan !== false && rawPan !== 'NOT_PROVIDED' && rawPan !== '';
    const pan = hasPan ? rawPan : 'NOT_PROVIDED';

    if (!contactName || !phone) {
      return res.status(400).json({
        success: false,
        error: 'Mandatory fields missing (Vendor Name and Mobile Number are required)',
      });
    }

    if (hasPan && !PAN_REGEX.test(pan)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid PAN number format. Must be 10 characters (e.g. ABCDE1234F).',
      });
    }

    if (data.termsAgreed !== true) {
      return res.status(400).json({
        success: false,
        error: 'You must agree to the user consent & declaration before submitting.',
      });
    }

    let remoteApplication =
      data.remoteApplication && typeof data.remoteApplication === 'object'
        ? data.remoteApplication
        : null;
    let trackingId =
      (typeof data.trackingId === 'string' && data.trackingId.trim()) ||
      remoteApplication?.trackingId ||
      `HP-EMP-${Math.floor(100000 + Math.random() * 900000)}`;

    const phoneVerified = Boolean(
      (typeof data.otpToken === 'string' && data.otpToken.trim().length > 0 && verifyOtpToken(data.otpToken.trim(), phone)) ||
      remoteApplication?.trackingId ||
      (typeof data.trackingId === 'string' && data.trackingId.trim().length > 0)
    );

    const liveCategories = await fetchLiveCategoriesFromHiproWeb()
      .then((d) => d.categories || [])
      .catch(() => []);
    const subSpecName = findSubcategoryName(data.subcategoryIds || data.subcategories, liveCategories);
    const categoryLabel =
      (typeof data.category === 'string' && data.category.trim()) ||
      (typeof data.primaryRole === 'string' && data.primaryRole.trim()) ||
      remoteApplication?.category ||
      'General';
    const specializationLabel =
      subSpecName ||
      (typeof data.specialization === 'string' && data.specialization.trim()) ||
      (typeof data.supplierType === 'string' && data.supplierType.trim()) ||
      (typeof data.skillsDetails === 'string' && data.skillsDetails.trim()) ||
      remoteApplication?.specialization ||
      categoryLabel;

    // Forward registration to hindustanprojects.in by default so vendor data stays live on Hipro-Web
    if (!remoteApplication && process.env.HIPRO_WEB_FORWARD_APPLY !== 'false' && data.forwardToHiproWeb !== false) {
      try {
        const remoteRes = await axios.post(
          `${DEFAULT_HIPRO_WEB_URL}/api/empanelment/apply`,
          data,
          {
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            timeout: 15000,
            validateStatus: () => true,
          }
        );
        if (remoteRes.data?.success && remoteRes.data?.application) {
          remoteApplication = remoteRes.data.application;
          if (remoteApplication.trackingId) trackingId = remoteApplication.trackingId;
        }
      } catch (fwdErr) {
        console.warn('[Empanelment] Hipro-Web forward apply warning:', fwdErr.message);
      }
    }

    // Score & tier calculation matching Hipro-Web rules
    let score = 35;
    if (phoneVerified) score += 10;
    if (data.aadharFrontUrl && data.aadharBackUrl) score += 15;
    if (hasPan && PAN_REGEX.test(pan)) score += 10;
    if (data.gstin) score += 15;
    if (data.experienceYears && String(data.experienceYears).includes('5')) score += 10;
    if (data.teamSize === '50+') score += 15;
    score = Math.min(100, score);

    const tier = score >= 75 ? 'CLASS_A' : score >= 50 ? 'CLASS_B' : 'CLASS_C';

    const appPayload = {
      ...(remoteApplication || {}),
      id: remoteApplication?.id || null,
      trackingId,
      status: remoteApplication?.status || 'SUBMITTED',
      tier: remoteApplication?.tier || tier,
      eligibilityScore: remoteApplication?.eligibilityScore || score,
      contactName,
      companyName,
      phone,
      email,
      address: data.address || '',
      city: data.city || data.district || 'Bhilwara',
      district: data.district || data.city || '',
      state: data.state || 'Rajasthan',
      pincode: data.pincode || '',
      category: categoryLabel,
      entityType: data.entityType || remoteApplication?.entityType || 'PROPRIETORSHIP',
      supplierType: data.supplierType || remoteApplication?.supplierType || null,
      primaryRole: data.primaryRole || categoryLabel,
      specialization: specializationLabel,
      skillsDetails: data.skillsDetails || '',
      experienceYears: data.experienceYears || '1-3 Years',
      teamSize: data.teamSize || (data.entityType === 'SUPPLIER' ? null : '1-5'),
      pan,
      gstin: data.gstin || null,
      isGstVerified: false,
      aadharNo: data.aadharNo || null,
      aadharFrontUrl: data.aadharFrontUrl || null,
      panCardUrl: data.panCardUrl || null,
      bankChequeUrl: data.bankChequeUrl || null,
      gstCertificateUrl: data.gstCertificateUrl || null,
      passportPhotoUrl: data.passportPhotoUrl || null,
    };

    const { vendor } = await upsertSyncedVendor(appPayload, phone);

    // Issue JWT so registered vendor can immediately access VendorPanel dashboard
    const jwtSecret = process.env.JWT_SECRET;
    let token = null;
    if (jwtSecret) {
      token = jwt.sign(
        {
          id: vendor.id,
          vendorId: vendor.id,
          phone: vendor.phone,
          role: 'VENDOR',
        },
        jwtSecret,
        { expiresIn: '7d' }
      );
    }

    try {
      const io = req.app.get('io');
      if (io) {
        io.to('admin').emit('vendor_synced', {
          source: 'EMPANELMENT_APPLY',
          vendor,
          trackingId,
        });
      }
      await addNotification(
        {
          title: 'New Empaneled Vendor Registered',
          description: `${vendor.businessName} (${vendor.name}) registered via Empanelment (${trackingId}) in ${vendor.city}.`,
          type: 'VENDOR',
          referenceId: vendor.id,
          unread: true,
          timestamp: new Date().toISOString(),
        },
        io
      );
    } catch (_) {}

    return res.status(201).json({
      success: true,
      trackingId,
      token,
      vendor,
      application: {
        ...appPayload,
        vendorId: vendor.id,
      },
    });
  } catch (err) {
    console.error('[Empanelment] Apply error:', err);
    return res.status(500).json({
      success: false,
      error: err.message || 'Failed to submit registration',
    });
  }
});

// GET /api/empanelment/track/:trackingId
router.get('/track/:trackingId', async (req, res) => {
  try {
    const raw = String(req.params.trackingId || '').trim();
    if (!raw) {
      return res.status(400).json({ success: false, error: 'Tracking ID or Phone is required' });
    }

    const cleanPhone = normalizeIndianPhone(raw);
    const local = await prisma.vendor.findFirst({
      where: {
        OR: [
          { empanelmentTrackingId: { equals: raw.toUpperCase(), mode: 'insensitive' } },
          ...(cleanPhone ? [{ phone: cleanPhone }] : []),
        ],
      },
      select: {
        id: true,
        name: true,
        businessName: true,
        category: true,
        specialization: true,
        city: true,
        state: true,
        pincode: true,
        status: true,
        documentsVerified: true,
        empanelmentTrackingId: true,
        empanelmentStatus: true,
        empanelmentTier: true,
        eligibilityScore: true,
        isGstVerified: true,
        imageUrl: true,
        created_at: true,
      },
    });

    if (local) {
      return res.json({
        success: true,
        application: {
          id: local.id,
          trackingId: local.empanelmentTrackingId || local.id,
          status: local.empanelmentStatus || (local.documentsVerified ? 'APPROVED' : 'SUBMITTED'),
          tier: local.empanelmentTier || 'PROVISIONAL',
          category: local.specialization || local.category,
          companyName: local.businessName,
          contactName: local.name,
          city: local.city,
          state: local.state,
          pincode: local.pincode,
          isGstVerified: local.isGstVerified,
          eligibilityScore: local.eligibilityScore,
          passportPhotoUrl: local.imageUrl,
          submittedAt: local.created_at,
        },
      });
    }

    const remoteApp = await fetchRemoteByTrackingOrPhone(raw);
    return res.json({ success: true, application: remoteApp });
  } catch (err) {
    return res.status(404).json({
      success: false,
      error: err.message || 'No empanelment record found.',
    });
  }
});

// GET /api/empanelment/verify/:trackingId
router.get('/verify/:trackingId', async (req, res) => {
  try {
    const raw = String(req.params.trackingId || '').trim();
    const local = await prisma.vendor.findFirst({
      where: { empanelmentTrackingId: { equals: raw, mode: 'insensitive' } },
      select: {
        empanelmentTrackingId: true,
        empanelmentStatus: true,
        businessName: true,
        name: true,
        specialization: true,
        empanelmentTier: true,
        city: true,
        state: true,
        pincode: true,
        imageUrl: true,
      },
    });

    if (local) {
      return res.json({
        success: true,
        application: {
          trackingId: local.empanelmentTrackingId,
          status: local.empanelmentStatus || 'SUBMITTED',
          companyName: local.businessName,
          contactName: local.name,
          category: local.specialization,
          tier: local.empanelmentTier || 'PROVISIONAL',
          city: local.city,
          state: local.state,
          pincode: local.pincode,
          passportPhotoUrl: local.imageUrl,
        },
      });
    }

    const remoteApp = await fetchRemoteByTrackingOrPhone(raw);
    return res.json({ success: true, application: remoteApp });
  } catch (err) {
    return res.status(404).json({ success: false, error: err.message });
  }
});

// =========================================================================
// 2. LIVE SYNC WEBHOOK (Hipro-Web -> App Backend)
// =========================================================================

router.post('/webhook', async (req, res) => {
  try {
    const secret = process.env.EMPANELMENT_WEBHOOK_SECRET?.trim();
    const providedSecret =
      req.headers['x-empanelment-secret'] ||
      req.headers['x-webhook-secret'] ||
      '';

    let authorized = false;
    if (secret && providedSecret) {
      const a = Buffer.from(String(secret));
      const b = Buffer.from(String(providedSecret));
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        authorized = true;
      }
    }

    if (!authorized) {
      // Fallback: check admin Bearer JWT
      const authHeader = req.headers.authorization || '';
      if (authHeader.startsWith('Bearer ') && process.env.JWT_SECRET) {
        try {
          const decoded = jwt.verify(authHeader.slice(7), process.env.JWT_SECRET);
          if (['ADMIN', 'SUPER_ADMIN'].includes(String(decoded.role || '').toUpperCase())) {
            authorized = true;
          }
        } catch (_) {}
      }
    }

    if (!authorized) {
      return res.status(401).json({ success: false, error: 'Unauthorized webhook request' });
    }

    const app = req.body?.application || req.body?.vendor || req.body;
    if (!app || typeof app !== 'object') {
      return res.status(400).json({ success: false, error: 'Vendor application payload is required' });
    }

    const result = await upsertSyncedVendor(app);

    try {
      const io = req.app.get('io');
      if (io) {
        io.to('admin').emit('vendor_synced', {
          source: 'HIPRO_WEB_WEBHOOK',
          action: result.action,
          vendor: result.vendor,
        });
      }
    } catch (_) {}

    return res.json({
      success: true,
      action: result.action,
      vendor: result.vendor,
    });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// =========================================================================
// 3. ADMIN API: READ LIVE VENDORS FROM HIPRO-WEB, SYNC, AND ASK FOR QUOTATION
// =========================================================================

async function handleReadLiveVendors(req, res) {
  try {
    const options = {
      status: req.query.status || req.body?.status,
      category: req.query.category || req.body?.category,
      tier: req.query.tier || req.body?.tier,
      search: req.query.search || req.body?.search,
      apiUrl: req.headers['x-hipro-web-url'] || req.query.apiUrl || req.body?.apiUrl,
      adminToken: req.headers['x-hipro-web-token'] || req.body?.adminToken,
      adminEmail: req.headers['x-hipro-web-email'] || req.body?.adminEmail,
      adminPassword: req.headers['x-hipro-web-password'] || req.body?.adminPassword,
      twoFactorCode: req.body?.twoFactorCode || req.query.twoFactorCode,
    };

    const applications = await fetchRemoteApplications(options);

    // Match against local Vendor records so Admin sees which vendors are already synced
    const trackingIds = applications.map((a) => a.trackingId).filter(Boolean);
    const phones = applications.map((a) => normalizeIndianPhone(a.phone)).filter(Boolean);

    const localMatches = await prisma.vendor.findMany({
      where: {
        OR: [
          ...(trackingIds.length ? [{ empanelmentTrackingId: { in: trackingIds } }] : []),
          ...(phones.length ? [{ phone: { in: phones } }] : []),
        ],
      },
      select: {
        id: true,
        phone: true,
        empanelmentTrackingId: true,
        empanelmentStatus: true,
        syncedAt: true,
        status: true,
      },
    });

    const byTrack = new Map(
      localMatches.filter((v) => v.empanelmentTrackingId).map((v) => [v.empanelmentTrackingId.toUpperCase(), v])
    );
    const byPhone = new Map(localMatches.map((v) => [normalizeIndianPhone(v.phone), v]));

    const enriched = applications.map((app) => {
      const localMatch =
        (app.trackingId && byTrack.get(String(app.trackingId).toUpperCase())) ||
        byPhone.get(normalizeIndianPhone(app.phone)) ||
        null;
      return {
        ...app,
        isSyncedToApp: Boolean(localMatch),
        appVendorId: localMatch?.id || null,
        appVendorStatus: localMatch?.status || null,
        appSyncedAt: localMatch?.syncedAt || null,
      };
    });

    return res.json({
      success: true,
      source: 'HIPRO_WEB',
      count: enriched.length,
      applications: enriched,
    });
  } catch (err) {
    return res.status(err.requires2FA ? 401 : 400).json({
      success: false,
      requires2FA: Boolean(err.requires2FA),
      tempToken: err.tempToken || undefined,
      error: err.message || 'Could not fetch live vendors from Hipro-Web',
    });
  }
}

// Verify Hipro-Web Google Authenticator 2FA code and cache admin_session cookie
router.post('/verify-hipro-2fa', authenticate, requireAdmin, async (req, res) => {
  try {
    const { apiUrl, tempToken, code } = req.body || {};
    const result = await verifyHiproWeb2FA({ apiUrl, tempToken, code });
    return res.json({
      success: true,
      message: '2FA verified! Hipro-Web session connected (valid up to 7 days).',
      sessionToken: result.sessionToken || undefined,
    });
  } catch (err) {
    return res.status(400).json({
      success: false,
      error: err.message || 'Invalid 2FA verification code',
    });
  }
});

// Read live vendors directly via External Vendor API (Zero 2FA required)
router.get('/external-vendors', authenticate, requireAdmin, async (req, res) => {
  try {
    const syncResult = await ensureExternalVendorsSynced({
      force: req.query.sync === 'true' || req.query.sync === '1',
    }).catch(() => null);
    const vendors = await fetchExternalVendors({
      status: req.query.status,
      category: req.query.category,
      tier: req.query.tier,
      search: req.query.search,
    });
    return res.json({
      success: true,
      configured: hasExternalVendorCredentials(),
      source: 'https://hindustanprojects.in/api/external/vendors',
      count: vendors.length,
      syncResult,
      vendors,
    });
  } catch (err) {
    return res.status(400).json({
      success: false,
      configured: hasExternalVendorCredentials(),
      error: err.message || 'Could not load external vendors from Hindustan Projects',
    });
  }
});

// Read live vendors from Hipro-Web API (both paths supported)
router.get('/live-vendors', authenticate, requireAdmin, handleReadLiveVendors);
router.post('/live-vendors', authenticate, requireAdmin, handleReadLiveVendors);
router.get('/admin/applications', authenticate, requireAdmin, handleReadLiveVendors);

// Sync all live vendors from Hipro-Web API into App Vendor table
router.post('/sync-from-web', authenticate, requireAdmin, async (req, res) => {
  try {
    const result = await syncAllFromHiproWeb({
      status: req.body?.status,
      category: req.body?.category,
      tier: req.body?.tier,
      search: req.body?.search,
      apiUrl: req.body?.apiUrl,
      adminToken: req.body?.adminToken,
      adminEmail: req.body?.adminEmail,
      adminPassword: req.body?.adminPassword,
      twoFactorCode: req.body?.twoFactorCode,
    });

    try {
      const io = req.app.get('io');
      if (io) {
        io.to('admin').emit('vendor_synced', {
          source: 'HIPRO_WEB_PULL',
          created: result.created,
          updated: result.updated,
        });
      }
    } catch (_) {}

    return res.json({
      success: true,
      message: `Synced ${result.created + result.updated} vendor(s) from Hindustan Projects (${result.created} new, ${result.updated} updated).`,
      ...result,
    });
  } catch (err) {
    return res.status(err.requires2FA ? 401 : 400).json({
      success: false,
      requires2FA: Boolean(err.requires2FA),
      tempToken: err.tempToken || undefined,
      error: err.message || 'Failed to sync vendors from Hipro-Web',
    });
  }
});

// Sync a single Hipro-Web vendor application payload or Tracking ID / Phone into App DB
router.post('/import-tracking', authenticate, requireAdmin, async (req, res) => {
  try {
    const { trackingId, phone, apiUrl, application } = req.body || {};
    let app = application || null;

    if (!app) {
      const query = String(trackingId || phone || '').trim();
      if (!query) {
        return res.status(400).json({
          success: false,
          error: 'Tracking ID (e.g. HP-EMP-849201) or mobile phone is required',
        });
      }
      app = await fetchRemoteByTrackingOrPhone(query, apiUrl);
    }

    const result = await upsertSyncedVendor(app, phone);
    return res.json({
      success: true,
      message: `Vendor ${result.vendor.businessName} ${result.action} from Hindustan Projects.`,
      action: result.action,
      vendor: result.vendor,
    });
  } catch (err) {
    return res.status(400).json({
      success: false,
      error: err.message || 'Failed to import vendor by tracking ID',
    });
  }
});

// Live-refresh an already synced vendor's latest data from Hipro-Web
router.post('/refresh-vendor/:vendorId', authenticate, requireAdmin, async (req, res) => {
  try {
    const vendor = await prisma.vendor.findUnique({ where: { id: req.params.vendorId } });
    if (!vendor) {
      return res.status(404).json({ success: false, message: 'Vendor not found' });
    }
    const key = vendor.empanelmentTrackingId || vendor.phone;
    const remoteApp = await fetchRemoteByTrackingOrPhone(key, req.body?.apiUrl);
    const result = await upsertSyncedVendor(remoteApp, vendor.phone);
    return res.json({
      success: true,
      message: `Live data refreshed for ${result.vendor.businessName}`,
      vendor: result.vendor,
    });
  } catch (err) {
    return res.status(400).json({
      success: false,
      error: err.message || 'Could not refresh live vendor data',
    });
  }
});

// List quotation / requirement dispatches sent to vendors
router.get('/requirements', authenticate, async (req, res) => {
  try {
    const { vendorId, status } = req.query;
    const isAdmin = ['ADMIN', 'SUPER_ADMIN'].includes(String(req.user?.role || '').toUpperCase());

    const where = {};
    if (isAdmin) {
      if (vendorId) where.vendorId = String(vendorId);
    } else {
      const callerVendorId = req.user?.vendorId || req.user?.id;
      const vendor = callerVendorId
        ? await prisma.vendor.findUnique({
            where: { id: String(callerVendorId) },
            select: { id: true, status: true, empanelmentStatus: true, documentsVerified: true },
          })
        : null;
      if (!isVendorApproved(vendor)) {
        return res.json({
          success: true,
          dispatches: [],
          approvalRequired: true,
          empanelmentStatus: vendor?.empanelmentStatus || 'PENDING_VERIFICATION',
          message: 'Your vendor profile must be approved before viewing procurement requirements.',
        });
      }
      where.vendorId = callerVendorId;
    }
    if (status && status !== 'ALL') {
      where.status = String(status).toUpperCase();
    }

    const dispatches = await prisma.vendorRequirementDispatch.findMany({
      where,
      include: {
        vendor: {
          select: {
            id: true,
            name: true,
            businessName: true,
            phone: true,
            email: true,
            city: true,
            specialization: true,
            empanelmentTrackingId: true,
            empanelmentTier: true,
            empanelmentSource: true,
          },
        },
        serviceRequest: {
          select: {
            id: true,
            requestNumber: true,
            servicecode: true,
            location: true,
            status: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.json({ success: true, dispatches });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/empanelment/ask-quotation
// Admin asks a vendor (local or live Hipro-Web vendor) for a quotation / assigns requirement
router.post('/ask-quotation', authenticate, requireAdmin, async (req, res) => {
  try {
    const {
      vendorId,
      hiproWebApplication,
      serviceRequestId,
      title,
      projectName,
      category,
      scopeOfWork,
      city,
      location,
      budgetAmount,
      targetDate,
      priority,
      notes,
      mode, // 'QUOTE_REQUESTED' (Ask for Quotation) | 'ASSIGNED' (Direct Requirement Assignment)
      syncWorkOrderToHiproWeb,
      apiUrl,
      adminToken,
      adminEmail,
      adminPassword,
    } = req.body || {};

    let targetVendor = null;
    if (vendorId) {
      targetVendor = await prisma.vendor.findUnique({ where: { id: String(vendorId) } });
    }

    if (!targetVendor && hiproWebApplication) {
      const synced = await upsertSyncedVendor(hiproWebApplication);
      targetVendor = synced.vendor;
    }

    if (!targetVendor) {
      return res.status(400).json({
        success: false,
        error: 'A valid vendorId or live Hipro-Web vendor payload is required',
      });
    }

    const isApprovedVendor = targetVendor.status === 'active' && isVendorApproved(targetVendor);
    if (!isApprovedVendor) {
      return res.status(403).json({
        success: false,
        error: 'Vendor profile must be verified and approved before requesting quotations.',
      });
    }

    if (!title || !scopeOfWork) {
      return res.status(400).json({
        success: false,
        error: 'Requirement title and scope of work are required',
      });
    }

    const initialStatus =
      String(mode || 'QUOTE_REQUESTED').toUpperCase() === 'ASSIGNED'
        ? 'ASSIGNED'
        : 'QUOTE_REQUESTED';

    const dispatchNumber = `RFQ-DISP-${Date.now().toString().slice(-6)}-${Math.floor(
      100 + Math.random() * 900
    )}`;

    const dispatch = await prisma.vendorRequirementDispatch.create({
      data: {
        dispatchNumber,
        vendorId: targetVendor.id,
        serviceRequestId: serviceRequestId || null,
        title: String(title).trim(),
        projectName: projectName ? String(projectName).trim() : null,
        category: category ? String(category).trim() : targetVendor.specialization,
        scopeOfWork: String(scopeOfWork).trim(),
        city: await canonicalCityName(city || targetVendor.city, targetVendor.city),
        location: location ? String(location).trim() : null,
        budgetAmount:
          budgetAmount !== undefined && budgetAmount !== '' && !Number.isNaN(Number(budgetAmount))
            ? parseFloat(budgetAmount)
            : null,
        targetDate: targetDate ? new Date(targetDate) : null,
        priority: ['NORMAL', 'HIGH', 'URGENT'].includes(String(priority || '').toUpperCase())
          ? String(priority).toUpperCase()
          : 'NORMAL',
        status: initialStatus,
        assignedBy: req.user?.name || req.user?.role || 'Super Admin',
        notes: notes ? String(notes).trim() : null,
      },
      include: {
        vendor: {
          select: {
            id: true,
            name: true,
            businessName: true,
            phone: true,
            email: true,
            city: true,
            empanelmentTrackingId: true,
            hiproWebApplicationId: true,
          },
        },
        serviceRequest: {
          select: { id: true, requestNumber: true, servicecode: true },
        },
      },
    });

    // If tied to an existing customer ServiceRequest, also bind VendorSharedRequest so VendorPanel shows it in Quotes Inbox
    if (serviceRequestId) {
      try {
        await prisma.vendorSharedRequest.upsert({
          where: {
            requestId_vendorId: {
              requestId: String(serviceRequestId),
              vendorId: targetVendor.id,
            },
          },
          update: {
            notes: scopeOfWork,
            sharedBy: req.user?.name || 'Super Admin',
          },
          create: {
            requestId: String(serviceRequestId),
            vendorId: targetVendor.id,
            notes: scopeOfWork,
            sharedBy: req.user?.name || 'Super Admin',
            status: 'PENDING',
          },
        });

        await prisma.serviceRequest.updateMany({
          where: {
            id: String(serviceRequestId),
            status: { in: ['SUBMITTED', 'ESTIMATING'] },
          },
          data: { status: 'QUOTE_REQUESTED' },
        });
      } catch (linkErr) {
        console.warn('[Empanelment] SharedRequest link warning:', linkErr.message);
      }
    }

    void require('../services/vendorPush').notifyVendor(targetVendor.id,initialStatus === 'ASSIGNED' ? 'assigned' : 'requests');
    // Optionally mirror work order back to Hipro-Web when requested & configured
    let remoteSyncResult = null;
    if (syncWorkOrderToHiproWeb === true) {
      try {
        remoteSyncResult = await pushWorkOrderToHiproWeb(dispatch, targetVendor, {
          apiUrl,
          adminToken,
          adminEmail,
          adminPassword,
        });
        if (remoteSyncResult?.synced) {
          await prisma.vendorRequirementDispatch.update({
            where: { id: dispatch.id },
            data: {
              syncedToHiproWeb: true,
              hiproWebWorkOrderId: remoteSyncResult.workOrderId || null,
              hiproWebWorkOrderNo: remoteSyncResult.workOrderNo || null,
            },
          });
        }
      } catch (syncErr) {
        console.warn('[Empanelment] Remote work order mirror warning:', syncErr.message);
      }
    }

    try {
      const io = req.app.get('io');
      if (io) {
        io.to(`vendor_${targetVendor.id}`).emit('new_quotation_request', dispatch);
        io.to('admin').emit('vendor_requirement_dispatched', dispatch);
      }
      await addNotification(
        {
          title: initialStatus === 'ASSIGNED' ? 'Work Assigned to Vendor' : 'Quotation Requested from Vendor',
          description: `${dispatch.title} sent to ${targetVendor.businessName} (${targetVendor.name}${
            targetVendor.empanelmentTrackingId ? ` • ${targetVendor.empanelmentTrackingId}` : ''
          }).`,
          type: 'ASSIGNMENT',
          referenceId: dispatch.id,
          unread: true,
          timestamp: new Date().toISOString(),
        },
        io
      );
    } catch (_) {}

    return res.status(201).json({
      success: true,
      message:
        initialStatus === 'ASSIGNED'
          ? `Requirement assigned to ${targetVendor.businessName}`
          : `Quotation request sent to ${targetVendor.businessName}`,
      dispatch,
      remoteSyncResult,
    });
  } catch (err) {
    console.error('[Empanelment] Ask quotation error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// PATCH /api/v1/empanelment/requirements/:id/status
router.patch('/requirements/:id/status', authenticate, async (req, res) => {
  try {
    const { status, budgetAmount, notes } = req.body || {};
    const validStatuses = ['QUOTE_REQUESTED', 'QUOTED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];
    const nextStatus = status ? String(status).toUpperCase() : undefined;

    if (nextStatus && !validStatuses.includes(nextStatus)) {
      return res.status(400).json({ success: false, error: 'Invalid dispatch status' });
    }

    const isAdmin = ['ADMIN', 'SUPER_ADMIN'].includes(String(req.user?.role || '').toUpperCase());
    if (!isAdmin) {
      const callerVendorId = req.user?.vendorId || req.user?.id;
      const vendor = callerVendorId
        ? await prisma.vendor.findUnique({
            where: { id: String(callerVendorId) },
            select: { id: true, status: true, empanelmentStatus: true, documentsVerified: true },
          })
        : null;
      if (!isVendorApproved(vendor)) {
        return res.status(403).json({
          success: false,
          code: 'VENDOR_APPROVAL_REQUIRED',
          empanelmentStatus: vendor?.empanelmentStatus || 'PENDING_VERIFICATION',
          error: 'Only approved vendor profiles can submit quotations or update requirement status.',
        });
      }
    }

    const allowedFrom = {
      QUOTED: ['QUOTE_REQUESTED', 'QUOTED'],
      IN_PROGRESS: ['ASSIGNED', 'ACCEPTED'],
      COMPLETED: ['IN_PROGRESS'],
    };
    if (!isAdmin && (req.user.role !== 'VENDOR' || !Array.isArray(allowedFrom[nextStatus]) ||
        (nextStatus !== 'QUOTED' && budgetAmount !== undefined))) {
      return res.status(403).json({ success: false, error: 'Invalid vendor work update' });
    }
    const updated = await prisma.vendorRequirementDispatch.update({
      where: {
        id: req.params.id,
        ...(nextStatus === 'IN_PROGRESS' ? { workStartedAt: null } : {}),
        ...(!isAdmin ? { vendorId: req.user.vendorId || req.user.id, status: { in: allowedFrom[nextStatus] } } : {}),
      },
      data: {
        ...(nextStatus ? { status: nextStatus } : {}),
        ...(nextStatus === 'IN_PROGRESS' ? { workStartedAt: new Date() } : {}),
        ...(nextStatus === 'ASSIGNED' ? { workStartedAt: null } : {}),
        ...(budgetAmount !== undefined && budgetAmount !== '' ? { budgetAmount: parseFloat(budgetAmount) } : {}),
        ...(notes !== undefined ? { notes: String(notes) } : {}),
      },
      include: {
        vendor: {
          select: { id: true, name: true, businessName: true, phone: true, empanelmentTrackingId: true },
        },
      },
    });

    if (isAdmin && nextStatus === 'ASSIGNED') void require('../services/vendorPush').notifyVendor(updated.vendorId,'assigned');
    return res.json({ success: true, dispatch: updated });
  } catch (err) {
    if (err.code === 'P2025') {
      return res.status(404).json({ success: false, error: 'Requirement dispatch not found' });
    }
    return res.status(500).json({ success: false, error: err.message });
  }
});

// =========================================================================
// 4. VENDOR PORTAL MOBILE OTP LOGIN (Matches Hipro-Web /api/vendor/auth/*)
// =========================================================================

// GET /api/v1/empanelment/vendor-login/check-registered?phone=...
router.get('/vendor-login/check-registered', async (req, res) => {
  try {
    const cleanPhone = normalizeIndianPhone(String(req.query.phone || ''));
    if (!cleanPhone) {
      return res.json({ success: true, registered: false });
    }

    let remoteRegistered = false;
    try {
      const remoteRes = await axios.get(
        `${DEFAULT_HIPRO_WEB_URL}/api/vendor/auth/check-registered`,
        {
          params: { phone: cleanPhone },
          headers: { Accept: 'application/json' },
          timeout: 8000,
          validateStatus: () => true,
        }
      );
      if (remoteRes.status < 500 && remoteRes.data?.success && remoteRes.data?.registered) {
        remoteRegistered = true;
      }
    } catch (_) {}

    const localVendor = await prisma.vendor.findFirst({
      where: { OR: [{ phone: cleanPhone }, { phone: `+91${cleanPhone}` }] },
      select: {
        id: true,
        category: true,
        documentsVerified: true,
        empanelmentStatus: true,
      },
    });

    return res.json({
      success: true,
      registered: Boolean(remoteRegistered || localVendor),
      source: remoteRegistered ? 'HIPRO_WEB' : localVendor ? 'LOCAL' : null,
      category: localVendor?.category || null,
      empanelmentStatus: localVendor?.empanelmentStatus || null,
      documentsVerified: Boolean(localVendor?.documentsVerified),
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

function isExpectedCategoryMismatch(vendorCategory, expectedPortalCategory) {
  if (!expectedPortalCategory || expectedPortalCategory === 'All') return false;
  const expectedAdv = String(expectedPortalCategory).trim().toLowerCase() === 'adventure';
  const actualAdv = String(vendorCategory || 'Services').trim().toLowerCase().includes('adventure');
  return expectedAdv !== actualAdv;
}

// POST /api/v1/empanelment/vendor-login/otp/send
router.post('/vendor-login/otp/send', async (req, res) => {
  try {
    const cleanPhone = normalizeIndianPhone(req.body?.phone);
    const expectedCategory = req.body?.category || null;
    if (!cleanPhone || cleanPhone.length !== 10) {
      return res.status(400).json({ success: false, error: 'Valid 10-digit mobile number is required.' });
    }

    const localPreCheck = await prisma.vendor.findFirst({
      where: { OR: [{ phone: cleanPhone }, { phone: `+91${cleanPhone}` }] },
      select: { id: true, name: true, phone: true, category: true },
    });

    if (localPreCheck && expectedCategory && isExpectedCategoryMismatch(localPreCheck.category, expectedCategory)) {
      const actualLabel = String(localPreCheck.category || '').toLowerCase().includes('adventure') ? 'Adventure' : 'Services';
      return res.status(403).json({
        success: false,
        registeredCategory: actualLabel,
        error: actualLabel === 'Adventure'
          ? 'This mobile number is registered under Adventure & Sports Operators. Please use the Adventure Partner Login page.'
          : 'This mobile number is registered under Construction & Home Services. Please use the Construction Partner Login page.',
      });
    }

    let remoteStatus = 0;
    let remoteData = null;
    try {
      const remoteRes = await axios.post(
        `${DEFAULT_HIPRO_WEB_URL}/api/vendor/auth/otp/send`,
        { phone: cleanPhone },
        {
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          timeout: 12000,
          validateStatus: () => true,
        }
      );
      remoteStatus = remoteRes.status;
      remoteData = remoteRes.data;
      if (remoteStatus < 500 && remoteData?.success) {
        return res.status(remoteStatus).json(remoteData);
      }
    } catch (_) {}

    if (!localPreCheck) {
      return res.status(remoteStatus === 404 ? 404 : 404).json({
        success: false,
        error: remoteData?.error || 'No vendor account found for this mobile number. Please register first.',
      });
    }

    const result = await sendPhoneOtp(cleanPhone);
    return res.json({
      success: true,
      message:
        result.smsMode === 'LIVE'
          ? `Login OTP sent to +91 ${result.phone}`
          : `Login OTP generated for +91 ${result.phone}`,
      ...result,
    });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message || 'Failed to send login OTP' });
  }
});

// POST /api/v1/empanelment/vendor-login/otp/verify
router.post('/vendor-login/otp/verify', async (req, res) => {
  try {
    const cleanPhone = normalizeIndianPhone(req.body?.phone);
    const otp = String(req.body?.otp || '').trim();
    const expectedCategory = req.body?.category || null;
    if (!cleanPhone || !otp) {
      return res.status(400).json({ success: false, error: 'Mobile number and OTP are required.' });
    }

    let remoteVerified = false;
    let remoteData = null;
    let remoteError = null;

    try {
      const remoteRes = await axios.post(
        `${DEFAULT_HIPRO_WEB_URL}/api/vendor/auth/otp/verify`,
        { phone: cleanPhone, otp },
        {
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          timeout: 15000,
          validateStatus: () => true,
        }
      );
      if (remoteRes.status < 500 && remoteRes.data?.success) {
        remoteVerified = true;
        remoteData = remoteRes.data.data || remoteRes.data;
      } else if (remoteRes.data?.error) {
        remoteError = remoteRes.data.error;
      }
    } catch (_) {}

    if (!remoteVerified) {
      try {
        await verifyPhoneOtp(cleanPhone, otp);
      } catch (localErr) {
        return res.status(401).json({
          success: false,
          error: remoteError || localErr.message || 'Invalid OTP. Please try again.',
        });
      }
    }

    // Sync Hipro-Web application into local Vendor DB so App JWT & VendorPanel work seamlessly
    let vendor = null;
    let remoteApp = remoteData?.application || remoteData?.vendor || null;
    if (remoteVerified && (!remoteApp || (!remoteApp.phone && !remoteApp.ownerContact))) {
      try {
        const fetchedRemote = await fetchRemoteByTrackingOrPhone(cleanPhone);
        if (fetchedRemote) {
          remoteApp = { ...(remoteApp || {}), ...fetchedRemote, phone: fetchedRemote.phone || cleanPhone };
        }
      } catch (_) {}
    }
    if (remoteApp) {
      try {
        const synced = await upsertSyncedVendor(remoteApp, cleanPhone);
        vendor = synced.vendor;
      } catch (syncErr) {
        console.warn('[Empanelment Login] Sync warning:', syncErr.message);
      }
    }

    if (!vendor) {
      vendor = await prisma.vendor.findFirst({
        where: { OR: [{ phone: cleanPhone }, { phone: `+91${cleanPhone}` }] },
      });
    }

    if (!vendor) {
      return res.status(404).json({
        success: false,
        error: 'Vendor profile could not be loaded for this mobile number. Please register first.',
      });
    }

    if (expectedCategory && isExpectedCategoryMismatch(vendor.category, expectedCategory)) {
      const actualLabel = String(vendor.category || '').toLowerCase().includes('adventure') ? 'Adventure' : 'Services';
      return res.status(403).json({
        success: false,
        registeredCategory: actualLabel,
        error: actualLabel === 'Adventure'
          ? 'This account belongs to Adventure & Sports Operators. Please sign in from the Adventure Partner Login page.'
          : 'This account belongs to Construction & Civil Services. Please sign in from the Construction Partner Login page.',
      });
    }

    if (vendor.status && vendor.status.toLowerCase() === 'inactive') {
      return res.status(403).json({
        success: false,
        error: 'Access Denied: Your vendor account is currently inactive. Contact Super Admin desk.',
      });
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      return res.status(500).json({ success: false, error: 'Authentication secret not configured on server.' });
    }

    const token = jwt.sign(
      {
        id: vendor.id,
        vendorId: vendor.id,
        name: vendor.name,
        businessName: vendor.businessName,
        phone: vendor.phone,
        category: vendor.category || 'Services',
        role: 'VENDOR',
      },
      jwtSecret,
      { expiresIn: '7d' }
    );

    return res.json({
      success: true,
      message: 'Vendor authenticated successfully via Mobile OTP',
      token,
      hiproWebToken: remoteData?.token || null,
      vendor: {
        ...vendor,
        role: 'VENDOR',
      },
      application: remoteApp,
    });
  } catch (err) {
    console.error('[Empanelment] Vendor OTP verify error:', err);
    return res.status(500).json({ success: false, error: err.message || 'OTP verification failed' });
  }
});

module.exports = router;
