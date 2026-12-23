const crypto = require('crypto');
const axios = require('axios');
const prisma = require('../prisma');
const { resolveCity } = require('../utils/city');

// =========================================================================
// Hindustan Projects (Hipro-Web) Empanelment Constants & Live Sync Helpers
// Default endpoint: https://hindustanprojects.in
// =========================================================================

const DEFAULT_HIPRO_WEB_URL = (
  process.env.HIPRO_WEB_API_URL ||
  process.env.HIPRO_VENDOR_API_URL ||
  'https://hindustanprojects.in'
).replace(/\/+$/, '');

const APPROVED_VENDOR_CATEGORIES = [
  'Civil Construction',
  'Electrical & MEP',
  'Plumbing & Sanitation',
  'Fabrication & PEB',
  'Flooring & Finishing',
  'Material Supply',
];

const ALLOWED_TEAM_SIZE_BRACKETS = [
  '1-5',
  '6-15',
  '16-50',
  '50+',
  '1-10',
  '11-50',
  '51-200',
  '200+',
];

const ALLOWED_TURNOVER_BRACKETS = [
  'Under ₹10 Lakh',
  '₹10 Lakh – ₹50 Lakh',
  '₹50 Lakh – ₹2 Crore',
  'Above ₹2 Crore',
];

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

const GST_STATE_MAP = {
  '01': 'Jammu & Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '26': 'Dadra & Nagar Haveli and Daman & Diu',
  '27': 'Maharashtra',
  '29': 'Karnataka',
  '30': 'Goa',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '34': 'Puducherry',
  '36': 'Telangana',
  '37': 'Andhra Pradesh',
  '38': 'Ladakh',
};

const ENTITY_TYPE_MAP = {
  C: 'Company (Private or Public Ltd)',
  P: 'Proprietorship (Individual)',
  F: 'Partnership / LLP Firm',
  H: 'Hindu Undivided Family (HUF)',
  A: 'Association of Persons (AOP)',
  T: 'Trust',
  B: 'Body of Individuals (BOI)',
  L: 'Local Authority',
  J: 'Artificial Juridical Person',
  G: 'Government Agency',
};

// In-memory cache of Hipro-Web admin session cookie/token per baseUrl
const remoteAuthCache = new Map();
// In-memory cache of remote server clock skew (remoteMs - Date.now()) per baseUrl
const remoteClockOffsetCache = new Map();
// In-memory throttle for automatic background external vendor sync
let lastExternalSyncAt = 0;
let inFlightExternalSync = null;
let cachedExternalVendors = [];
let cachedExternalVendorsAt = 0;

function hasExternalVendorCredentials(options = {}) {
  const apiKey = String(options.externalApiKey || process.env.EXTERNAL_VENDOR_API_KEY || '').trim();
  const apiSecret = String(options.externalApiSecret || process.env.EXTERNAL_VENDOR_API_SECRET || '').trim();
  return Boolean(apiKey || apiSecret);
}

function buildExternalVendorHeaders(method, apiPath, options = {}, clockOffsetMs = 0) {
  const apiKey = String(options.externalApiKey || process.env.EXTERNAL_VENDOR_API_KEY || '').trim();
  const apiSecret = String(options.externalApiSecret || process.env.EXTERNAL_VENDOR_API_SECRET || '').trim();
  const secretToken = apiKey || apiSecret;
  if (!secretToken) {
    throw new Error('EXTERNAL_VENDOR_API_KEY or EXTERNAL_VENDOR_API_SECRET is not configured');
  }
  const timestamp = Math.floor((Date.now() + clockOffsetMs) / 1000).toString();
  const headers = {
    Accept: 'application/json',
    'x-api-key': secretToken,
    'x-api-timestamp': timestamp,
  };
  if (apiSecret) {
    const payload = `${timestamp}:${String(method || 'GET').toUpperCase()}:${apiPath}`;
    headers['x-api-signature'] = crypto.createHmac('sha256', apiSecret).update(payload).digest('hex');
  }
  return headers;
}

/**
 * Fetches live vendors directly from Hipro-Web's authenticated External Vendors API
 * (`GET /api/external/vendors`) using Factor-1 (x-api-key) + Factor-2 (HMAC-SHA256) auth.
 */
async function fetchExternalVendors(options = {}) {
  const baseUrl = normalizeUrl(options.apiUrl);
  const apiPath = '/api/external/vendors';
  const allVendors = [];
  let page = 1;
  const limit = 50;

  while (true) {
    const params = new URLSearchParams();
    if (options.status && options.status !== 'ALL') params.set('status', options.status);
    if (options.category && options.category !== 'ALL') params.set('category', options.category);
    if (options.tier && options.tier !== 'ALL') params.set('tier', options.tier);
    if (options.search) params.set('search', options.search);
    params.set('page', String(page));
    params.set('limit', String(limit));
    const qs = params.toString();
    const signedPath = qs ? `${apiPath}?${qs}` : apiPath;

    let clockOffsetMs = remoteClockOffsetCache.get(baseUrl) || 0;
    let res = await axios.get(`${baseUrl}${signedPath}`, {
      headers: buildExternalVendorHeaders('GET', signedPath, options, clockOffsetMs),
      timeout: 20000,
      validateStatus: () => true,
    });

    // Auto-calibrate clock offset if local machine clock differs from Hipro-Web server time
    if (res.status === 401 && res.headers?.date) {
      const serverMs = Date.parse(res.headers.date);
      if (Number.isFinite(serverMs)) {
        clockOffsetMs = serverMs - Date.now();
        remoteClockOffsetCache.set(baseUrl, clockOffsetMs);
        res = await axios.get(`${baseUrl}${signedPath}`, {
          headers: buildExternalVendorHeaders('GET', signedPath, options, clockOffsetMs),
          timeout: 20000,
          validateStatus: () => true,
        });
      }
    }

    if (res.status >= 400 || !res.data?.success || !Array.isArray(res.data?.vendors)) {
      throw new Error(
        res.data?.error || `External vendor API error (${res.status}) from ${baseUrl}${apiPath}`
      );
    }

    allVendors.push(...res.data.vendors);
    const total = Number(res.data.total || allVendors.length);
    if (res.data.vendors.length < limit || allVendors.length >= total || page >= 20) {
      break;
    }
    page += 1;
  }

  if (!options.status && !options.category && !options.tier && !options.search) {
    cachedExternalVendors = allVendors;
    cachedExternalVendorsAt = Date.now();
  }
  return allVendors;
}

/**
 * Extracts extended business, financial, subcategory & compliance fields from /api/external/vendors.
 */
function extractExternalVendorDetails(app) {
  if (!app || typeof app !== 'object') return null;
  const subList = Array.isArray(app.subcategories)
    ? app.subcategories
        .map((s) => s?.subcategory?.name || s?.name || '')
        .filter(Boolean)
    : [];
  return {
    id: app.id || null,
    trackingId: app.trackingId || null,
    status: app.status || null,
    currentStage: app.currentStage || null,
    tier: app.tier || null,
    entityType: app.entityType || null,
    supplierType: app.supplierType || null,
    primaryRole: app.primaryRole || null,
    establishmentYear: app.establishmentYear || null,
    ownerName: app.ownerName || null,
    ownerContact: app.ownerContact || null,
    contactName: app.contactName || null,
    designation: app.designation || null,
    phoneVerified: Boolean(app.phoneVerified),
    projectScale: app.projectScale || null,
    turnoverBracket: app.turnoverBracket || null,
    turnoverYear1: app.turnoverYear1 || null,
    turnoverYear2: app.turnoverYear2 || null,
    turnoverYear3: app.turnoverYear3 || null,
    largestOrderValue: app.largestOrderValue || null,
    existingEmpanelments: app.existingEmpanelments || null,
    msmeUdyamNo: app.msmeUdyamNo || null,
    msmeDocUrl: app.msmeDocUrl || null,
    workExperienceDocUrl: app.workExperienceDocUrl || null,
    digitalCertificateUrl: app.digitalCertificateUrl || null,
    gstCertificateUrl: app.gstCertificateUrl || null,
    passportPhotoUrl: app.passportPhotoUrl || null,
    ceoSigned: Boolean(app.ceoSigned),
    ceoSignedDate: app.ceoSignedDate || null,
    signatoryName: app.signatoryName || null,
    submittedAt: app.submittedAt || null,
    approvedAt: app.approvedAt || null,
    primaryCategory: app.primaryCategory?.name || app.category || null,
    subcategories: subList,
  };
}

/**
 * Returns a lookup map keyed by remote id, trackingId, and normalized phone for enriching Vendor records.
 */
async function getExternalVendorDetailsMap(options = {}) {
  if (!hasExternalVendorCredentials(options)) return new Map();
  let list = cachedExternalVendors;
  const stale = Date.now() - cachedExternalVendorsAt > 60000;
  if (options.force || list.length === 0 || stale) {
    list = await fetchExternalVendors(options).catch(() => cachedExternalVendors || []);
  }
  const map = new Map();
  for (const app of list) {
    const details = extractExternalVendorDetails(app);
    if (!details) continue;
    if (app.id) map.set(`id:${app.id}`, details);
    if (app.trackingId) map.set(`track:${String(app.trackingId).trim().toUpperCase()}`, details);
    const ph = normalizeIndianPhone(app.phone || app.ownerContact);
    if (ph) map.set(`phone:${ph}`, details);
  }
  return map;
}

/**
 * Decodes a 15-digit Indian GSTIN into PAN, state, and entity classification.
 */
function decodeGstin(rawGstin) {
  const gstin = String(rawGstin || '').trim().toUpperCase();
  if (!gstin || gstin.length !== 15 || !GSTIN_REGEX.test(gstin)) {
    return {
      valid: false,
      error: 'Invalid 15-digit GSTIN format. Example: 08AAAAA0000A1Z5',
    };
  }
  const stateCode = gstin.substring(0, 2);
  const pan = gstin.substring(2, 12);
  const entityChar = pan.charAt(3);
  return {
    valid: true,
    gstin,
    pan,
    stateCode,
    state: GST_STATE_MAP[stateCode] || 'Other / Union Territory',
    entityType: ENTITY_TYPE_MAP[entityChar] || 'Commercial Enterprise',
    isRajasthan: stateCode === '08',
  };
}

/**
 * Normalizes an Indian mobile number to 10 digits when applicable.
 */
function normalizeIndianPhone(rawPhone) {
  if (!rawPhone) return '';
  const digits = String(rawPhone).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  if (digits.length > 10) return digits.slice(-10);
  return digits || String(rawPhone).trim();
}

function normalizeUrl(baseUrl) {
  const cleaned = String(baseUrl || DEFAULT_HIPRO_WEB_URL).trim().replace(/\/+$/, '');
  if (!cleaned.startsWith('http://') && !cleaned.startsWith('https://')) {
    throw new Error('Hipro-Web API URL must start with http:// or https://');
  }
  return cleaned;
}

/**
 * Maps Hipro-Web VendorApplication tier to our App VendorCapacity enum.
 */
function mapTierToCapacity(tier) {
  const t = String(tier || '').toUpperCase();
  if (t === 'CLASS_A') return { capacity: 'LARGE', maxConcurrentJobs: 20 };
  if (t === 'CLASS_B') return { capacity: 'MEDIUM', maxConcurrentJobs: 8 };
  return { capacity: 'SMALL', maxConcurrentJobs: 5 };
}

/**
 * Maps Hipro-Web category & specialization to our App vendor classification fields.
 */
function classifyTrade(category, specialization, skillsDetails, extra = {}) {
  const cat = String(category || '').trim();
  const spec = String(specialization || '').trim();
  const entityType = String(extra.entityType || '').trim().toUpperCase();
  const supplierType = String(extra.supplierType || '').trim();
  const primaryRole = String(extra.primaryRole || '').trim();
  const combined = `${cat} ${spec} ${skillsDetails || ''} ${supplierType} ${primaryRole}`.toLowerCase();

  const isAdventure =
    combined.includes('adventure') ||
    combined.includes('paragliding') ||
    combined.includes('safari') ||
    combined.includes('rafting');

  const appCategory = isAdventure ? 'Adventure' : 'Services';

  let vendorType = 'LABOR';
  const isMaterial =
    entityType === 'SUPPLIER' ||
    Boolean(supplierType) ||
    combined.includes('supplier') ||
    combined.includes('material supply') ||
    combined.includes('निर्माण सामग्री') ||
    combined.includes('wholesaler') ||
    combined.includes('stockist') ||
    combined.includes('dealer') ||
    combined.includes('distributor') ||
    combined.includes('hardware store') ||
    combined.includes('cement') ||
    combined.includes('tmt') ||
    combined.includes('aggregates') ||
    combined.includes('brick');
  const isLabor =
    combined.includes('civil') ||
    combined.includes('mep') ||
    combined.includes('electrical') ||
    combined.includes('plumbing') ||
    combined.includes('fabrication') ||
    combined.includes('flooring') ||
    combined.includes('waterproof') ||
    combined.includes('mason') ||
    combined.includes('rajmistri') ||
    combined.includes('thekedar') ||
    combined.includes('labor') ||
    combined.includes('contractor');

  if (entityType === 'SUPPLIER' && !combined.includes('contractor') && !combined.includes('mason')) {
    vendorType = 'MATERIAL';
  } else if (isMaterial && isLabor) {
    vendorType = 'BOTH';
  } else if (isMaterial) {
    vendorType = 'MATERIAL';
  }

  const resolvedSpec = spec || supplierType || cat || primaryRole || 'Civil Construction';
  const tradeCat = cat || supplierType || primaryRole || '';
  return {
    category: appCategory,
    specialization: resolvedSpec,
    vendorType,
    laborCategories: vendorType !== 'MATERIAL' && tradeCat ? [tradeCat] : [],
    materialCategories: vendorType !== 'LABOR' && tradeCat ? [tradeCat] : [],
  };
}

/**
 * Converts a live Hipro-Web VendorApplication object into Prisma Vendor fields.
 */
function mapEmpanelmentToVendor(app) {
  const contactName =
    String(app.contactName || app.ownerName || app.companyName || '').trim() ||
    'Empaneled Partner';
  const businessName = String(app.companyName || contactName).trim();
  const phone = normalizeIndianPhone(app.phone || app.ownerContact);
  const email =
    app.email && String(app.email).trim()
      ? String(app.email).trim().toLowerCase()
      : null;

  const subNames = Array.isArray(app.subcategories)
    ? app.subcategories
        .map((s) => s?.subcategory?.name || s?.name || '')
        .filter(Boolean)
    : [];
  const { capacity, maxConcurrentJobs } = mapTierToCapacity(app.tier);
  const trade = classifyTrade(
    app.category || app.primaryCategory?.name,
    app.specialization || subNames.join(', ') || app.supplierType || app.primaryRole,
    app.skillsDetails || subNames.join(', '),
    {
      entityType: app.entityType,
      supplierType: app.supplierType,
      primaryRole: app.primaryRole,
    }
  );

  const experience = app.experienceYears
    ? (String(app.experienceYears).toLowerCase().includes('year')
        ? String(app.experienceYears).trim()
        : `${app.experienceYears} Years`)
    : 'Verified Partner';

  const empStatus = String(app.status || 'SUBMITTED').trim().toUpperCase();
  const isBlocked = ['REJECTED', 'BLACKLISTED', 'SUSPENDED', 'BLOCKED'].includes(empStatus);

  return {
    name: contactName,
    businessName,
    phone,
    email,
    state: app.state ? String(app.state).trim() : null,
    city: String(app.city || app.district || 'Bhilwara').trim(),
    district: app.district ? String(app.district).trim() : null,
    address: app.address ? String(app.address).trim() : null,
    pincode: app.pincode ? String(app.pincode).trim() : null,
    category: trade.category,
    specialization: trade.specialization,
    experience,
    status: isBlocked ? 'inactive' : 'active',
    capacity,
    maxConcurrentJobs,
    vendorType: trade.vendorType,
    laborCategories: trade.laborCategories,
    materialCategories: trade.materialCategories,
    gstinNumber: app.gstin ? String(app.gstin).trim().toUpperCase() : null,
    isGstVerified: Boolean(app.isGstVerified),
    panNumber:
      app.pan && app.pan !== 'NOT_PROVIDED'
        ? String(app.pan).trim().toUpperCase()
        : null,
    aadhaarNumber: app.aadharNo ? String(app.aadharNo).trim() : null,
    msmeUdyamNo: app.msmeUdyamNo ? String(app.msmeUdyamNo).trim() : null,
    aadhaarUrl: app.aadharFrontUrl || null,
    panUrl: app.panCardUrl || null,
    bankPassbookUrl: app.bankChequeUrl || null,
    gstCertificateUrl: app.gstCertificateUrl || null,
    imageUrl: app.passportPhotoUrl || null,
    documentsVerified: empStatus === 'APPROVED',
    empanelmentTrackingId: app.trackingId
      ? String(app.trackingId).trim().toUpperCase()
      : null,
    hiproWebApplicationId: app.id ? String(app.id) : null,
    empanelmentSource: 'HIPRO_WEB',
    empanelmentStatus: empStatus,
    empanelmentTier: app.tier ? String(app.tier).toUpperCase() : 'PROVISIONAL',
    eligibilityScore:
      typeof app.eligibilityScore === 'number'
        ? app.eligibilityScore
        : app.eligibilityScore
        ? parseInt(String(app.eligibilityScore), 10) || null
        : null,
    primaryRole: app.primaryRole ? String(app.primaryRole).trim() : null,
    skillsDetails:
      app.skillsDetails && String(app.skillsDetails).trim()
        ? String(app.skillsDetails).trim()
        : subNames.length > 0
        ? subNames.join(', ')
        : null,
    teamSize: app.teamSize ? String(app.teamSize).trim() : null,
    bankName: app.bankName ? String(app.bankName).trim() : null,
    accountNumber: app.accountNumber ? String(app.accountNumber).trim() : null,
    ifscCode: app.ifscCode ? String(app.ifscCode).trim().toUpperCase() : null,
    syncedAt: new Date(),
  };
}

/**
 * Completes Hipro-Web 2FA step (/api/auth/login/verify-2fa) and caches the resulting admin_session cookie.
 */
async function verifyHiproWeb2FA({ apiUrl, tempToken, code } = {}) {
  const baseUrl = normalizeUrl(apiUrl);
  const cleanCode = String(code || '').trim();
  if (!tempToken || !cleanCode) {
    throw new Error('2FA temporary token and 6-digit authenticator code are required');
  }

  const verifyRes = await axios.post(
    `${baseUrl}/api/auth/login/verify-2fa`,
    { tempToken: String(tempToken).trim(), code: cleanCode },
    { timeout: 15000, validateStatus: (s) => s < 500 }
  );

  if (verifyRes.status >= 400 || !verifyRes.data?.success) {
    throw new Error(
      verifyRes.data?.error ||
        verifyRes.data?.message ||
        `Hipro-Web 2FA verification failed (${verifyRes.status})`
    );
  }

  const headers = {};
  const setCookie = verifyRes.headers['set-cookie'];
  if (Array.isArray(setCookie) && setCookie.length > 0) {
    headers.Cookie = setCookie.map((c) => c.split(';')[0]).join('; ');
  }
  const token = verifyRes.data?.token || verifyRes.data?.sessionToken;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (!headers.Cookie && !headers.Authorization) {
    throw new Error('2FA succeeded without returning an admin session cookie');
  }

  remoteAuthCache.set(baseUrl, {
    headers,
    expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });

  const adminCookieMatch = headers.Cookie?.match(/admin_session=([^;]+)/i);
  return {
    headers,
    sessionToken: token || (adminCookieMatch ? adminCookieMatch[1] : null),
  };
}

/**
 * Resolves auth headers (Bearer token or session Cookie) for Hipro-Web admin APIs.
 */
async function getHiproWebAuthHeaders(options = {}) {
  const baseUrl = normalizeUrl(options.apiUrl);
  const directToken = (
    options.adminToken ||
    process.env.HIPRO_WEB_ADMIN_TOKEN ||
    ''
  ).trim();

  if (directToken) {
    const cookieHeader = directToken.includes('=')
      ? directToken
      : `admin_session=${directToken}; staff_session=${directToken}; hipro_admin_session=${directToken}`;
    return {
      Authorization: `Bearer ${directToken}`,
      Cookie: cookieHeader,
    };
  }

  const cached = remoteAuthCache.get(baseUrl);
  if (cached && cached.expiresAt > Date.now() && !options.forceLogin) {
    return cached.headers;
  }

  const email = (
    options.adminEmail ||
    process.env.HIPRO_WEB_ADMIN_EMAIL ||
    ''
  ).trim();
  const password = (
    options.adminPassword ||
    process.env.HIPRO_WEB_ADMIN_PASSWORD ||
    ''
  ).trim();

  if (!email || !password) {
    return null;
  }

  const loginRes = await axios.post(
    `${baseUrl}/api/auth/login`,
    { email, password },
    { timeout: 15000, validateStatus: (s) => s < 500 }
  );

  if (loginRes.status >= 400 || !loginRes.data?.success) {
    throw new Error(
      loginRes.data?.error ||
        loginRes.data?.message ||
        `Hipro-Web admin login failed (${loginRes.status})`
    );
  }

  if (loginRes.data?.requires2FA || loginRes.data?.requires2fa) {
    const twoFactorCode = (
      options.twoFactorCode ||
      process.env.HIPRO_WEB_ADMIN_2FA_CODE ||
      ''
    ).trim();
    if (twoFactorCode && loginRes.data?.tempToken) {
      const verified = await verifyHiproWeb2FA({
        apiUrl: baseUrl,
        tempToken: loginRes.data.tempToken,
        code: twoFactorCode,
      });
      return verified.headers;
    }
    const err = new Error(
      '2FA is enabled on this Hipro-Web admin account. Enter your 6-digit Google Authenticator code (or backup code) to connect.'
    );
    err.requires2FA = true;
    err.tempToken = loginRes.data?.tempToken || null;
    throw err;
  }

  const headers = {};
  const setCookie = loginRes.headers['set-cookie'];
  if (Array.isArray(setCookie) && setCookie.length > 0) {
    headers.Cookie = setCookie.map((c) => c.split(';')[0]).join('; ');
  }
  const token = loginRes.data?.token || loginRes.data?.sessionToken;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (!headers.Cookie && !headers.Authorization) {
    throw new Error('Hipro-Web login succeeded without returning a session token or cookie');
  }

  remoteAuthCache.set(baseUrl, {
    headers,
    expiresAt: Date.now() + 20 * 60 * 1000,
  });
  return headers;
}

/**
 * Fetches live VendorApplication records from Hipro-Web.
 * Prefers HMAC External Vendor API (/api/external/vendors) when keys are configured,
 * falling back to admin session login/token when manual credentials are provided.
 */
async function fetchRemoteApplications(options = {}) {
  const hasManualAdminCreds = Boolean(
    options.adminToken || options.adminEmail || options.adminPassword
  );

  if (!hasManualAdminCreds && hasExternalVendorCredentials(options)) {
    return fetchExternalVendors(options);
  }

  const baseUrl = normalizeUrl(options.apiUrl);
  const authHeaders = await getHiproWebAuthHeaders(options);

  if (!authHeaders) {
    if (hasExternalVendorCredentials(options)) {
      return fetchExternalVendors(options);
    }
    throw new Error(
      'Hipro-Web external keys or admin credentials are not configured. Set EXTERNAL_VENDOR_API_KEY & EXTERNAL_VENDOR_API_SECRET or HIPRO_WEB_ADMIN_EMAIL & HIPRO_WEB_ADMIN_PASSWORD.'
    );
  }

  const params = {};
  if (options.status && options.status !== 'ALL') params.status = options.status;
  if (options.category && options.category !== 'ALL') params.category = options.category;
  if (options.tier && options.tier !== 'ALL') params.tier = options.tier;
  if (options.search) params.search = options.search;

  const res = await axios.get(`${baseUrl}/api/empanelment/admin/applications`, {
    params,
    headers: { Accept: 'application/json', ...authHeaders },
    timeout: 20000,
  });

  if (!res.data?.success || !Array.isArray(res.data?.applications)) {
    throw new Error(
      res.data?.error || 'Unexpected response from Hipro-Web /admin/applications'
    );
  }

  return res.data.applications;
}

/**
 * Fetches a single vendor live from Hipro-Web public /track + /verify endpoints
 * using a Tracking ID (e.g. HP-EMP-849201) or phone number.
 */
async function fetchRemoteByTrackingOrPhone(trackingOrPhone, apiUrl) {
  const baseUrl = normalizeUrl(apiUrl);
  const key = encodeURIComponent(String(trackingOrPhone || '').trim());
  if (!key) throw new Error('Tracking ID or phone number is required');

  const trackRes = await axios.get(`${baseUrl}/api/empanelment/track/${key}`, {
    headers: { Accept: 'application/json' },
    timeout: 15000,
    validateStatus: (s) => s < 500,
  });

  if (trackRes.status === 404 || !trackRes.data?.success || !trackRes.data?.application) {
    throw new Error(
      trackRes.data?.error || `No Hindustan Projects vendor found for '${trackingOrPhone}'`
    );
  }

  let app = trackRes.data.application;

  if (app.trackingId) {
    try {
      const verifyRes = await axios.get(
        `${baseUrl}/api/empanelment/verify/${encodeURIComponent(app.trackingId)}`,
        { headers: { Accept: 'application/json' }, timeout: 10000 }
      );
      if (verifyRes.data?.success && verifyRes.data?.application) {
        app = { ...app, ...verifyRes.data.application };
      }
    } catch (_) {}
  }

  if (!app.phone && /^\d{10,12}$/.test(String(trackingOrPhone).replace(/\D/g, ''))) {
    app.phone = normalizeIndianPhone(trackingOrPhone);
  }

  return app;
}

/**
 * Upserts a mapped Hipro-Web vendor into our App's Prisma Vendor table.
 */
async function upsertSyncedVendor(app, fallbackPhone) {
  const mapped = mapEmpanelmentToVendor(app);
  const resolvedCity = await resolveCity(mapped.city);
  if (resolvedCity.exists) {
    mapped.city = resolvedCity.name;
    mapped.cityId = resolvedCity.id;
  }
  if (!mapped.phone && fallbackPhone) {
    mapped.phone = normalizeIndianPhone(fallbackPhone);
  }
  if (!mapped.phone) {
    throw new Error(
      `Vendor ${mapped.businessName} (${mapped.empanelmentTrackingId || 'unknown'}) has no phone number. Provide phone or configure Hipro-Web admin sync token.`
    );
  }

  const orMatchers = [];
  if (mapped.empanelmentTrackingId) {
    orMatchers.push({ empanelmentTrackingId: mapped.empanelmentTrackingId });
  }
  if (mapped.phone) {
    orMatchers.push({ phone: mapped.phone });
  }
  if (mapped.email) {
    orMatchers.push({ email: mapped.email });
  }

  const existing = orMatchers.length
    ? await prisma.vendor.findFirst({ where: { OR: orMatchers } })
    : null;

  if (mapped.email) {
    const emailOwner = await prisma.vendor.findUnique({
      where: { email: mapped.email },
      select: { id: true },
    });
    if (emailOwner && (!existing || emailOwner.id !== existing.id)) {
      mapped.email = null;
    }
  }

  if (existing) {
    const updatePayload = {};
    for (const [k, v] of Object.entries(mapped)) {
      if (v !== null && v !== undefined && !(Array.isArray(v) && v.length === 0)) {
        updatePayload[k] = v;
      }
    }
    // Preserve explicit Admin classification unless remote record is a SUPPLIER upgrading default LABOR
    if (existing.vendorType && mapped.vendorType !== 'MATERIAL') {
      delete updatePayload.vendorType;
      delete updatePayload.laborCategories;
      delete updatePayload.materialCategories;
    }
    // Import profile fields independently. Test ownership at write time so an
    // approval or revocation during a remote fetch cannot be overwritten.
    const { empanelmentStatus, documentsVerified, status, ...profile } = updatePayload;
    const denied = ['REJECTED', 'BLACKLISTED', 'SUSPENDED', 'BLOCKED'].includes(empanelmentStatus);
    const vendor = await prisma.$transaction(async (tx) => {
      const id = existing.id;
      if (denied) {
        // A remote restriction takes precedence and requires a fresh review.
        Object.assign(profile, { status: 'inactive', empanelmentStatus, documentsVerified: false });
      } else {
        await tx.vendor.updateMany({
          where: { id, verificationManagedByAdmin: false },
          data: { empanelmentStatus, documentsVerified },
        });
      }
      // A routine import must never reactivate a disabled account.
      return tx.vendor.update({ where: { id }, data: profile });
    });
    return { action: 'updated', vendor };
  }

  const vendor = await prisma.vendor.create({ data: mapped });
  return { action: 'created', vendor };
}

/**
 * Throttled background/auto-sync from Hipro-Web `/api/external/vendors` for Super Admin views.
 */
async function ensureExternalVendorsSynced({ force = false, maxAgeMs = 45000 } = {}) {
  if (!hasExternalVendorCredentials()) {
    return { synced: false, reason: 'External API keys not configured' };
  }
  const now = Date.now();
  if (!force && now - lastExternalSyncAt < maxAgeMs) {
    return { synced: true, cached: true };
  }
  if (inFlightExternalSync) {
    return inFlightExternalSync;
  }

  inFlightExternalSync = (async () => {
    try {
      const result = await syncAllFromHiproWeb({});
      lastExternalSyncAt = Date.now();
      return { synced: true, ...result };
    } finally {
      inFlightExternalSync = null;
    }
  })();

  return inFlightExternalSync;
}

/**
 * Pulls live vendor applications from Hipro-Web and upserts them into our App DB.
 */
async function syncAllFromHiproWeb(options = {}) {
  const apps = await fetchRemoteApplications(options);
  const results = { totalRemote: apps.length, created: 0, updated: 0, skipped: 0, vendors: [] };

  for (const app of apps) {
    try {
      const res = await upsertSyncedVendor(app);
      if (res.action === 'created') results.created += 1;
      else results.updated += 1;
      results.vendors.push(res.vendor);
    } catch (err) {
      results.skipped += 1;
      console.warn('[EmpanelmentSync] Skipped vendor:', err.message);
    }
  }

  return results;
}

/**
 * Optionally mirrors an Admin-dispatched requirement back to Hipro-Web as a VendorWorkOrder.
 */
async function pushWorkOrderToHiproWeb(dispatch, vendor, options = {}) {
  if (!vendor?.hiproWebApplicationId) {
    return { synced: false, reason: 'Vendor does not have a Hipro-Web application ID' };
  }
  const authHeaders = await getHiproWebAuthHeaders(options).catch(() => null);
  if (!authHeaders) {
    return { synced: false, reason: 'Hipro-Web admin credentials not configured' };
  }

  const baseUrl = normalizeUrl(options.apiUrl);
  const res = await axios.post(
    `${baseUrl}/api/empanelment/admin/work-orders`,
    {
      vendorId: vendor.hiproWebApplicationId,
      projectName: dispatch.projectName || dispatch.city || 'Hipro App Work Order',
      packageTitle: dispatch.title,
      contractAmount: dispatch.budgetAmount || 0,
      startDate: new Date().toISOString(),
      completionTargetDate: dispatch.targetDate ? new Date(dispatch.targetDate).toISOString() : null,
    },
    {
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...authHeaders,
      },
      timeout: 15000,
    }
  );

  if (res.data?.success && res.data?.workOrder) {
    return {
      synced: true,
      workOrderId: res.data.workOrder.id,
      workOrderNo: res.data.workOrder.workOrderNo,
    };
  }
  return { synced: false, reason: 'Remote work order API did not confirm creation' };
}

module.exports = {
  DEFAULT_HIPRO_WEB_URL,
  APPROVED_VENDOR_CATEGORIES,
  ALLOWED_TEAM_SIZE_BRACKETS,
  ALLOWED_TURNOVER_BRACKETS,
  PAN_REGEX,
  GSTIN_REGEX,
  decodeGstin,
  normalizeIndianPhone,
  mapEmpanelmentToVendor,
  fetchRemoteApplications,
  fetchExternalVendors,
  extractExternalVendorDetails,
  getExternalVendorDetailsMap,
  hasExternalVendorCredentials,
  ensureExternalVendorsSynced,
  fetchRemoteByTrackingOrPhone,
  upsertSyncedVendor,
  syncAllFromHiproWeb,
  pushWorkOrderToHiproWeb,
  verifyHiproWeb2FA,
};
