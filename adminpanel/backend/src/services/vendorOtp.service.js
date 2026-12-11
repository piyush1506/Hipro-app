const crypto = require('crypto');
const axios = require('axios');

const otpStore = new Map();

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_ATTEMPTS = 5;
const TOKEN_TTL_MS = 30 * 60 * 1000;

function getOtpSecret() {
  return process.env.JWT_SECRET || process.env.SESSION_SECRET || 'hipro-vendor-otp-secret';
}

function normalizeIndianPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

function isValidIndianPhone(phone) {
  return /^[6-9]\d{9}$/.test(phone);
}

function hashOtp(phone, otp) {
  return crypto
    .createHmac('sha256', getOtpSecret())
    .update(`${phone}:${otp}`)
    .digest('hex');
}

function signVerificationToken(phone) {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const payload = `${phone}:${expiresAt}`;
  const sig = crypto
    .createHmac('sha256', getOtpSecret())
    .update(payload)
    .digest('hex');
  return Buffer.from(`${payload}:${sig}`).toString('base64url');
}

function verifyOtpToken(token, expectedPhone) {
  try {
    if (!token) return false;
    const decoded = Buffer.from(token, 'base64url').toString('utf8');
    const [phone, expStr, sig] = decoded.split(':');
    if (!phone || !expStr || !sig) return false;
    if (phone !== normalizeIndianPhone(expectedPhone)) return false;
    if (Date.now() > Number(expStr)) return false;

    const expectedSig = crypto
      .createHmac('sha256', getOtpSecret())
      .update(`${phone}:${expStr}`)
      .digest('hex');
    return crypto.timingSafeEqual(
      Buffer.from(sig, 'hex'),
      Buffer.from(expectedSig, 'hex')
    );
  } catch {
    return false;
  }
}

async function sendPhoneOtp(rawPhone) {
  const phone = normalizeIndianPhone(rawPhone);
  if (!isValidIndianPhone(phone)) {
    throw new Error('Please enter a valid 10-digit Indian mobile number.');
  }

  const now = Date.now();
  const existing = otpStore.get(phone);
  if (existing && now - existing.lastSentAt < RESEND_COOLDOWN_MS) {
    const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
    throw new Error(`Please wait ${waitSec} seconds before requesting a new OTP.`);
  }

  const msg91AuthKey = process.env.MSG91_AUTH_KEY?.trim().replace(/^["']|["']$/g, '');
  const msg91TemplateId = process.env.MSG91_TEMPLATE_ID?.trim().replace(/^["']|["']$/g, '');
  const msg91TokenAuth = process.env.MSG91_TOKEN_AUTH?.trim().replace(/^["']|["']$/g, '');
  const msg91WidgetId =
    process.env.MSG91_WIDGET_ID?.trim().replace(/^["']|["']$/g, '') ||
    '366b426d6d35343439373933';

  if (msg91AuthKey && msg91TemplateId) {
    const otp = String(Math.floor(1000 + Math.random() * 9000));
    const url = new URL('https://control.msg91.com/api/v5/otp');
    url.searchParams.set('template_id', msg91TemplateId);
    url.searchParams.set('mobile', `91${phone}`);
    url.searchParams.set('otp', otp);
    url.searchParams.set('otp_expiry', '5');

    const resp = await axios.post(url.toString(), null, {
      headers: { authkey: msg91AuthKey, 'Content-Type': 'application/json' },
      timeout: 12000,
      validateStatus: () => true,
    });
    if (resp.status >= 400 || resp.data?.type !== 'success') {
      throw new Error(resp.data?.message || 'Failed to send SMS OTP via MSG91.');
    }

    otpStore.set(phone, {
      otpHash: hashOtp(phone, otp),
      mode: 'DEMO',
      expiresAt: now + OTP_TTL_MS,
      lastSentAt: now,
      attempts: 0,
    });

    return {
      phone,
      smsMode: 'LIVE',
      provider: 'MSG91',
      cooldownSeconds: 30,
    };
  }

  if ((msg91AuthKey || msg91TokenAuth) && msg91WidgetId) {
    let resp = await axios.post(
      'https://api.msg91.com/api/v5/widget/sendOtp',
      {
        widgetId: msg91WidgetId,
        identifier: `91${phone}`,
        ...(msg91TokenAuth && !msg91AuthKey ? { tokenAuth: msg91TokenAuth } : {}),
      },
      {
        headers: {
          ...(msg91AuthKey ? { authkey: msg91AuthKey } : {}),
          'Content-Type': 'application/json',
        },
        timeout: 12000,
        validateStatus: () => true,
      }
    );

    if ((resp.status >= 400 || resp.data?.type !== 'success') && msg91TokenAuth && msg91AuthKey) {
      resp = await axios.post(
        'https://api.msg91.com/api/v5/widget/sendOtp',
        {
          widgetId: msg91WidgetId,
          tokenAuth: msg91TokenAuth,
          identifier: `91${phone}`,
        },
        {
          headers: { 'Content-Type': 'application/json' },
          timeout: 12000,
          validateStatus: () => true,
        }
      );
    }

    if (resp.status >= 400 || resp.data?.type !== 'success') {
      throw new Error(resp.data?.message || 'Failed to send SMS OTP via MSG91.');
    }

    const reqId = typeof resp.data?.message === 'string' ? resp.data.message : resp.data?.reqId || '';
    otpStore.set(phone, {
      reqId,
      mode: 'MSG91_WIDGET',
      expiresAt: now + OTP_TTL_MS,
      lastSentAt: now,
      attempts: 0,
    });

    return {
      phone,
      smsMode: 'LIVE',
      provider: 'MSG91',
      cooldownSeconds: 30,
    };
  }

  // Fallback demo OTP when MSG91 is not configured
  const otp = String(Math.floor(1000 + Math.random() * 9000));
  otpStore.set(phone, {
    otpHash: hashOtp(phone, otp),
    mode: 'DEMO',
    expiresAt: now + OTP_TTL_MS,
    lastSentAt: now,
    attempts: 0,
  });

  return {
    phone,
    smsMode: 'DEMO',
    provider: 'DEMO',
    demoOtp: otp,
    cooldownSeconds: 30,
  };
}

async function verifyPhoneOtp(rawPhone, rawOtp) {
  const phone = normalizeIndianPhone(rawPhone);
  const otp = String(rawOtp || '').trim();

  if (!isValidIndianPhone(phone)) {
    throw new Error('Invalid mobile number.');
  }
  if (!/^\d{4,8}$/.test(otp)) {
    throw new Error('Please enter the valid numeric OTP.');
  }

  const entry = otpStore.get(phone);
  if (!entry) {
    throw new Error('No OTP found for this number. Please click Send OTP first.');
  }
  if (Date.now() > entry.expiresAt) {
    otpStore.delete(phone);
    throw new Error('OTP has expired. Please request a new OTP.');
  }
  if (entry.attempts >= MAX_ATTEMPTS) {
    otpStore.delete(phone);
    throw new Error('Too many invalid attempts. Please request a new OTP.');
  }

  entry.attempts += 1;

  if (entry.mode === 'MSG91_WIDGET') {
    const msg91AuthKey = process.env.MSG91_AUTH_KEY?.trim().replace(/^["']|["']$/g, '');
    const msg91TokenAuth = process.env.MSG91_TOKEN_AUTH?.trim().replace(/^["']|["']$/g, '');
    const msg91WidgetId =
      process.env.MSG91_WIDGET_ID?.trim().replace(/^["']|["']$/g, '') ||
      '366b426d6d35343439373933';

    const resp = await axios.post(
      'https://api.msg91.com/api/v5/widget/verifyOtp',
      {
        widgetId: msg91WidgetId,
        reqId: entry.reqId,
        otp,
        ...(msg91TokenAuth && !msg91AuthKey ? { tokenAuth: msg91TokenAuth } : {}),
      },
      {
        headers: {
          ...(msg91AuthKey ? { authkey: msg91AuthKey } : {}),
          'Content-Type': 'application/json',
        },
        timeout: 12000,
        validateStatus: () => true,
      }
    );

    if (resp.status >= 400 || resp.data?.type !== 'success') {
      throw new Error(resp.data?.message || 'Incorrect OTP. Please check and try again.');
    }

    otpStore.delete(phone);
    return { phone, otpToken: signVerificationToken(phone) };
  }

  const candidateHash = hashOtp(phone, otp);
  const match =
    entry.otpHash &&
    crypto.timingSafeEqual(Buffer.from(candidateHash, 'hex'), Buffer.from(entry.otpHash, 'hex'));

  if (!match) {
    throw new Error('Incorrect OTP. Please check and try again.');
  }

  otpStore.delete(phone);
  return { phone, otpToken: signVerificationToken(phone) };
}

async function verifyMsg91WidgetToken(accessToken, expectedPhone) {
  const authkey = process.env.MSG91_AUTH_KEY?.trim();
  if (!authkey) {
    throw new Error('MSG91_AUTH_KEY is not configured on the backend.');
  }

  const cleanToken = String(accessToken || '').trim();
  if (!cleanToken) {
    throw new Error('MSG91 access-token is required.');
  }

  const resp = await axios.post(
    'https://control.msg91.com/api/v5/widget/verifyAccessToken',
    { authkey, 'access-token': cleanToken },
    {
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      timeout: 12000,
      validateStatus: () => true,
    }
  );

  if (resp.status >= 400 || resp.data?.type !== 'success') {
    throw new Error(resp.data?.message || 'MSG91 OTP token verification failed.');
  }

  const rawIdentifier = resp.data?.data?.identifier || resp.data?.identifier || resp.data?.message || '';
  const verifiedPhoneFromMsg91 = normalizeIndianPhone(String(rawIdentifier));
  const cleanExpected = expectedPhone ? normalizeIndianPhone(expectedPhone) : '';

  if (
    cleanExpected &&
    isValidIndianPhone(verifiedPhoneFromMsg91) &&
    verifiedPhoneFromMsg91 !== cleanExpected
  ) {
    throw new Error('Verified mobile number does not match the entered number.');
  }

  const finalPhone = isValidIndianPhone(verifiedPhoneFromMsg91)
    ? verifiedPhoneFromMsg91
    : cleanExpected;

  if (!isValidIndianPhone(finalPhone)) {
    throw new Error('Could not determine a valid verified Indian mobile number.');
  }

  return { phone: finalPhone, otpToken: signVerificationToken(finalPhone) };
}

module.exports = {
  normalizeIndianPhone,
  isValidIndianPhone,
  sendPhoneOtp,
  verifyPhoneOtp,
  verifyOtpToken,
  verifyMsg91WidgetToken,
};
