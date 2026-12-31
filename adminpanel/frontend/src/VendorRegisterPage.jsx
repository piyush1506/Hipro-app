import React, { useState, useEffect, useCallback } from 'react';
import {
  Phone,
  ShieldCheck,
  User,
  Briefcase,
  Upload,
  FileCheck2,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Copy,
  Check,
  Edit3,
  Trash2,
  Users,
  Clock,
  Layers,
  CreditCard,
  MapPin,
  Lock,
  Languages,
  Search,
  RefreshCw,
  Compass,
  Package,
  Building2,
  X,
} from 'lucide-react';

import { API_BASE as LOCAL_API_BASE, HIPRO_WEB_API_BASE } from './utils/apiConfig.js';

async function safeParseJsonResponse(res) {
  const text = await res.text();
  try {
    return { isJson: true, data: JSON.parse(text), text };
  } catch {
    return { isJson: false, data: null, text };
  }
}

async function empanelmentRequest(path, options = {}) {
  const bases = [LOCAL_API_BASE];
  if (HIPRO_WEB_API_BASE && HIPRO_WEB_API_BASE !== LOCAL_API_BASE) {
    bases.push(HIPRO_WEB_API_BASE);
  }

  let lastNonJsonStatus = null;
  let lastError = null;

  for (const base of bases) {
    try {
      const res = await fetch(`${base}/api/empanelment${path}`, options);
      const parsed = await safeParseJsonResponse(res);
      if (parsed.isJson) {
        return { res, json: parsed.data };
      }
      lastNonJsonStatus = res.status;
    } catch (err) {
      lastError = err;
    }
  }

  if (lastNonJsonStatus !== null) {
    throw new Error(`Empanelment API returned a non-JSON response (HTTP ${lastNonJsonStatus}).`);
  }
  throw lastError || new Error('Unable to reach Hindustan Projects empanelment API.');
}

const EMPTY_FORM_CONFIG = {
  vendorTypes: [],
  supplierTypes: [],
  experienceOptions: [],
  teamSizeOptions: [],
  projectScaleOptions: [],
  supplierScaleOptions: [],
  states: [],
  defaultState: '',
  allowCustomCategory: true,
  allowCustomSupplierType: true,
  allowUploadLater: true,
  allowNoPan: true,
  multiSelectSubcategories: true,
};

function normalizeFormConfig(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  return {
    vendorTypes: Array.isArray(obj.vendorTypes) ? obj.vendorTypes : [],
    supplierTypes: Array.isArray(obj.supplierTypes) ? obj.supplierTypes : [],
    experienceOptions: Array.isArray(obj.experienceOptions) ? obj.experienceOptions : [],
    teamSizeOptions: Array.isArray(obj.teamSizeOptions) ? obj.teamSizeOptions : [],
    projectScaleOptions: Array.isArray(obj.projectScaleOptions) ? obj.projectScaleOptions : [],
    supplierScaleOptions: Array.isArray(obj.supplierScaleOptions) ? obj.supplierScaleOptions : [],
    states: Array.isArray(obj.states) ? obj.states : [],
    defaultState: typeof obj.defaultState === 'string' ? obj.defaultState.trim() : '',
    allowCustomCategory: obj.allowCustomCategory !== false,
    allowCustomSupplierType: obj.allowCustomSupplierType !== false,
    allowUploadLater: obj.allowUploadLater !== false,
    allowNoPan: obj.allowNoPan !== false,
    multiSelectSubcategories: obj.multiSelectSubcategories !== false,
  };
}

const COPY = {
  en: {
    badge: 'Vendor Registration',
    title: 'Partner with Hindustan Projects',
    tabs: ['Mobile OTP', 'Contact', 'Work Details', 'Documents', 'Preview'],
    t1Tag: 'Tab 1 • Mobile Verification',
    t1Title: 'Verify Your Mobile Number',
    t1Sub: 'Enter your 10-digit mobile number to receive a 4-digit OTP.',
    mobileLabel: 'Mobile Number',
    sendOtp: 'Send OTP',
    resendOtp: 'Resend OTP',
    sending: 'Sending...',
    enterOtp: 'Enter OTP',
    verifyOtp: 'Verify with OTP',
    verifying: 'Verifying...',
    verifiedMsg: 'verified!',
    change: 'Change',
    nextContact: 'Next: Contact Details',
    t2Tag: 'Tab 2 • Vendor Contact Details',
    t2Title: 'Your Name & Address',
    t2Sub: 'Select your vendor type and enter your address details.',
    vendorType: 'Vendor Type / Business Profile',
    fullName: 'Full Name',
    firmName: 'Business / Firm Name',
    supplierFirmName: 'Shop / Firm / Business Name',
    gstinLabel: 'GSTIN Number',
    optional: '(Optional)',
    email: 'Email',
    address: 'Full Address',
    pin: 'PIN Code',
    district: 'District / City',
    state: 'State',
    nextWork: 'Next: Work Details',
    nextSupply: 'Next: Supply Details',
    t3Tag: 'Tab 3 • Work Details',
    t3SupplyTag: 'Tab 3 • Supplier & Supply Details',
    t3Title: 'Work Category, Experience & Capacity',
    t3SupplyTitle: 'Supplier Type, Materials & Supply Capacity',
    supplierTypeLabel: 'What type of Supplier are you?',
    supplierTypePh: '-- Select Supplier Type --',
    customSupplierLabel: 'Specify Your Supplier Type',
    customSupplierPh: 'e.g. RMC Plant, Stone Crusher, Transport Fleet, Timber Depot',
    catLabel: 'What work do you do? (Category)',
    catSupplyLabel: 'What materials / products do you supply? (Category)',
    catPlaceholder: '-- Select Work Category --',
    catSupplyPlaceholder: '-- Select Supply Category --',
    otherCat: 'Other (Type your work)',
    otherSupplyCat: 'Other (Type materials you supply)',
    customWorkLabel: 'Type Your Work / Trade',
    customSupplyLabel: 'Type Materials / Products You Supply',
    customWorkPh: 'e.g. Painting, Tiles, Welding, Borewell, Waterproofing',
    customSupplyPh: 'e.g. Ready-Mix Concrete, Construction Chemicals, UPVC Doors, Safety Gear',
    supplierItemsLabel: 'Brands / Specific Materials Supplied',
    supplierItemsPh: 'e.g. UltraTech Cement, JSW TMT Bars, River Sand, Fly-Ash Bricks',
    expLabel: 'Experience (How long?)',
    expSupplyLabel: 'Years in Supply Business',
    expPh: '-- Select Experience --',
    teamLabel: 'Team Size',
    teamPh: '-- Select Team Size --',
    scaleLabel: 'Projects / Services You Handle',
    scaleSupplyLabel: 'Order / Supply Capacity You Handle',
    nextDocs: 'Next: Upload Documents',
    t4Tag: 'Tab 4 • Upload Documents',
    t4Title: 'Aadhaar Card & PAN Card',
    t4SupplyTitle: 'Aadhaar, PAN & Business KYC Documents',
    t4Sub: 'Upload clear photos or PDFs of your Aadhaar Card (Front & Back) and PAN Card.',
    t4SupplySub: 'Upload your Aadhaar Card, PAN Card, and GST Certificate / Cancelled Cheque (if applicable).',
    aadharFront: 'Aadhaar Front',
    aadharBack: 'Aadhaar Back',
    uploadFront: 'Upload Front',
    uploadBack: 'Upload Back',
    noPanLabel: "I don't have a PAN Card right now",
    panNumber: 'PAN Number',
    panPhoto: 'PAN Card Photo / PDF',
    uploadPan: 'Tap to Upload PAN Card',
    gstCertLabel: 'GST Registration Certificate',
    uploadGstCert: 'Tap to Upload GST Certificate',
    bankChequeLabel: 'Cancelled Cheque / Bank Passbook',
    uploadBankCheque: 'Tap to Upload Cancelled Cheque',
    uploadLaterLabel: 'I will upload documents later',
    uploadLaterSub: 'You can submit registration now and upload your Aadhaar & PAN anytime from the Vendor Portal.',
    uploadLaterBadge: 'Upload Later',
    uploadLaterBanner: 'Documents can be uploaded anytime from your Vendor Portal dashboard. Click Next to continue.',
    nextPreview: 'Next: Preview Form',
    t5Tag: 'Step 5 • Preview & User Consent',
    t5Title: 'Review Your Details Before Submitting',
    t5Sub: 'Verify all information below. Click Edit on any section to make changes.',
    edit: 'Edit',
    consentPrefix: 'User Consent & Declaration:',
    consentText:
      'I confirm that all personal, work, and document details submitted above are true and authentic. I authorize Hindustan Projects to verify my credentials for vendor empanelment.',
    submitBtn: 'Submit Registration',
    submitting: 'Submitting...',
    back: 'Back',
    successBadge: 'Registration Submitted',
    thankYou: 'Thank You,',
    successMsg:
      'Your vendor registration has been received. Your account is active — open your dashboard or save your Tracking ID below.',
    trackingLabel: 'Application Tracking ID',
    goDashboard: 'Go to Vendor Dashboard',
    trackStatus: 'Track Status',
  },
  hi: {
    badge: 'वेंडर रजिस्ट्रेशन',
    title: 'हिन्दुस्तान प्रोजेक्ट्स से जुड़ें',
    tabs: ['मोबाइल OTP', 'संपर्क', 'काम की जानकारी', 'दस्तावेज़', 'प्रीव्यू'],
    t1Tag: 'स्टेप 1 • मोबाइल सत्यापन',
    t1Title: 'अपना मोबाइल नंबर सत्यापित करें',
    t1Sub: '4-अंकों का OTP प्राप्त करने के लिए अपना 10-अंकों का मोबाइल नंबर दर्ज करें।',
    mobileLabel: 'मोबाइल नंबर',
    sendOtp: 'OTP भेजें',
    resendOtp: 'OTP दोबारा भेजें',
    sending: 'भेजा जा रहा है...',
    enterOtp: 'OTP दर्ज करें',
    verifyOtp: 'OTP सत्यापित करें',
    verifying: 'जाँच हो रही है...',
    verifiedMsg: 'सत्यापित हो गया!',
    change: 'बदलें',
    nextContact: 'आगे: संपर्क जानकारी',
    t2Tag: 'स्टेप 2 • संपर्क एवं पता',
    t2Title: 'आपका नाम और पता',
    t2Sub: 'अपनी श्रेणी चुनें और पूरा पता भरें।',
    vendorType: 'आप किस तरह काम करते हैं?',
    fullName: 'पूरा नाम',
    firmName: 'बिजनेस / फर्म का नाम',
    supplierFirmName: 'दुकान / फर्म / कंपनी का नाम',
    gstinLabel: 'GSTIN नंबर',
    optional: '(वैकल्पिक)',
    email: 'ईमेल',
    address: 'पूरा पता',
    pin: 'पिन कोड',
    district: 'जिला / शहर',
    state: 'राज्य',
    nextWork: 'आगे: काम की जानकारी',
    nextSupply: 'आगे: सप्लाई की जानकारी',
    t3Tag: 'स्टेप 3 • काम की जानकारी',
    t3SupplyTag: 'स्टेप 3 • सप्लायर एवं सामग्री जानकारी',
    t3Title: 'काम की श्रेणी, अनुभव और टीम',
    t3SupplyTitle: 'सप्लायर का प्रकार, सामग्री और क्षमता',
    supplierTypeLabel: 'आप किस तरह के सप्लायर हैं?',
    supplierTypePh: '-- सप्लायर का प्रकार चुनें --',
    customSupplierLabel: 'अपना सप्लायर प्रकार लिखें',
    customSupplierPh: 'जैसे: RMC प्लांट, स्टोन क्रशर, ट्रांसपोर्ट फ्लीट, टिम्बर डिपो',
    catLabel: 'आप क्या काम करते हैं? (श्रेणी)',
    catSupplyLabel: 'आप क्या सामग्री / सामान सप्लाई करते हैं? (श्रेणी)',
    catPlaceholder: '-- अपने काम की श्रेणी चुनें --',
    catSupplyPlaceholder: '-- सामग्री सप्लाई की श्रेणी चुनें --',
    otherCat: 'अन्य (अपना काम खुद लिखें)',
    otherSupplyCat: 'अन्य (अपनी सप्लाई सामग्री खुद लिखें)',
    customWorkLabel: 'अपना काम लिखें',
    customSupplyLabel: 'आप कौन-सी सामग्री सप्लाई करते हैं लिखें',
    customWorkPh: 'जैसे: पेंटिंग, टाइल्स, वेल्डिंग, बोरवेल, वाटरप्रूफिंग',
    customSupplyPh: 'जैसे: रेडी-मिक्स कंक्रीट, कंस्ट्रक्शन केमिकल, UPVC दरवाजे, सेफ्टी सामान',
    supplierItemsLabel: 'ब्रांड / मुख्य सप्लाई आइटम्स',
    supplierItemsPh: 'जैसे: अल्ट्राटेक सीमेंट, JSW सरिया, बजरी, फ्लाई ऐश ईंटें',
    expLabel: 'कितने समय से काम कर रहे हैं?',
    expSupplyLabel: 'सप्लाई बिजनेस का अनुभव',
    expPh: '-- अनुभव चुनें --',
    teamLabel: 'टीम साइज (कितने लोग हैं)',
    teamPh: '-- टीम साइज चुनें --',
    scaleLabel: 'आप किस तरह के प्रोजेक्ट संभाल सकते हैं?',
    scaleSupplyLabel: 'आप किस स्तर के सप्लाई ऑर्डर संभाल सकते हैं?',
    nextDocs: 'आगे: दस्तावेज़ अपलोड करें',
    t4Tag: 'स्टेप 4 • दस्तावेज़ अपलोड',
    t4Title: 'आधार कार्ड और पैन कार्ड',
    t4SupplyTitle: 'आधार, पैन और बिजनेस दस्तावेज़',
    t4Sub: 'अपने आधार कार्ड (आगे और पीछे) और पैन कार्ड की साफ फोटो या PDF अपलोड करें।',
    t4SupplySub: 'अपने आधार कार्ड, पैन कार्ड और GST सर्टिफिकेट / कैंसिल चेक (यदि उपलब्ध हो) की फोटो या PDF अपलोड करें।',
    aadharFront: 'आधार (आगे)',
    aadharBack: 'आधार (पीछे)',
    uploadFront: 'आगे की फोटो',
    uploadBack: 'पीछे की फोटो',
    noPanLabel: 'मेरे पास अभी पैन कार्ड नहीं है',
    panNumber: 'पैन नंबर',
    panPhoto: 'पैन कार्ड फोटो / PDF',
    uploadPan: 'पैन कार्ड अपलोड करें',
    gstCertLabel: 'GST रजिस्ट्रेशन सर्टिफिकेट',
    uploadGstCert: 'GST सर्टिफिकेट अपलोड करें',
    bankChequeLabel: 'कैंसिल चेक / बैंक पासबुक',
    uploadBankCheque: 'कैंसिल चेक अपलोड करें',
    uploadLaterLabel: 'दस्तावेज़ बाद में अपलोड करेंगे',
    uploadLaterSub: 'आप अभी रजिस्ट्रेशन जमा कर सकते हैं और लॉगिन के बाद वेंडर पोर्टल से आधार/पैन अपलोड कर सकते हैं।',
    uploadLaterBadge: 'बाद में अपलोड करेंगे',
    uploadLaterBanner: "आप लॉगिन के बाद वेंडर पोर्टल से कभी भी दस्तावेज़ अपलोड कर सकते हैं। आगे बढ़ने के लिए 'आगे: फॉर्म प्रीव्यू देखें' दबाएं।",
    nextPreview: 'आगे: फॉर्म प्रीव्यू देखें',
    t5Tag: 'स्टेप 5 • प्रीव्यू और सहमति',
    t5Title: 'सबमिट करने से पहले जानकारी जांचें',
    t5Sub: 'नीचे दी गई जानकारी जांच लें। किसी भी हिस्से को बदलने के लिए Edit दबाएं।',
    edit: 'बदलें',
    consentPrefix: 'सहमति एवं घोषणा:',
    consentText:
      'मैं पुष्टि करता हूँ कि ऊपर दी गई सभी जानकारी और दस्तावेज़ बिल्कुल सही हैं। मैं हिन्दुस्तान प्रोजेक्ट्स को सत्यापन की अनुमति देता हूँ।',
    submitBtn: 'रजिस्ट्रेशन सबमिट करें',
    submitting: 'सबमिट हो रहा है...',
    back: 'पीछे',
    successBadge: 'रजिस्ट्रेशन सफल',
    thankYou: 'धन्यवाद,',
    successMsg:
      'आपका रजिस्ट्रेशन प्राप्त हो गया है। आपका अकाउंट सक्रिय है — नीचे से डैशबोर्ड खोलें या ट्रैकिंग ID सेव करें।',
    trackingLabel: 'एप्लीकेशन ट्रैकिंग ID',
    goDashboard: 'वेंडर डैशबोर्ड खोलें',
    trackStatus: 'स्टेटस देखें',
  },
};

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const PHONE_REGEX = /^[6-9]\d{9}$/;
const PIN_REGEX = /^\d{6}$/;

async function compressFileToDataUrl(file) {
  if (file.type === 'application/pdf') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read PDF file.'));
      reader.readAsDataURL(file);
    });
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(ev.target?.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.src = String(ev.target?.result || '');
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Empanelment Registration & Application Tracking Portal matching Hipro-Web (/empanelment/apply & /empanelment/track).
 */
export default function VendorRegisterPage({
  initialCategory = '',
  onRegisterSuccess,
  onSwitchToLogin,
}) {
  const [portalView, setPortalView] = useState('apply'); // 'apply' | 'track'
  const [regDomain, setRegDomain] = useState(() =>
    String(initialCategory || '').toLowerCase().includes('adventure') ? 'Adventure' : 'Construction'
  );
  const isAdventureReg = regDomain === 'Adventure';
  const [lang, setLang] = useState('en');
  const [step, setStep] = useState(1);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(''), 4500);
    return () => clearTimeout(timer);
  }, [error]);
  const [submitting, setSubmitting] = useState(false);
  const [successData, setSuccessData] = useState(null);
  const [copiedId, setCopiedId] = useState(false);
  const [advPasscode, setAdvPasscode] = useState('');

  useEffect(() => {
    if (String(initialCategory || '').toLowerCase().includes('adventure')) {
      setRegDomain('Adventure');
    }
  }, [initialCategory]);

  const switchRegDomain = (next) => {
    setRegDomain(next);
    setError('');
    setCategory('');
    setSelectedSubcategoryIds([]);
    setCustomSubcategoryText('');
    setCustomWorkType('');
    setProjectScale([]);
    if (next === 'Adventure' && isSupplier) {
      const firstContractorType = formConfig.vendorTypes.find((v) => v.isActive !== false && !v.isSupplierFlow);
      setEntityType(firstContractorType?.value || '');
      setSupplierType('');
      setCustomSupplierType('');
      setSupplierItems('');
    }
  };

  const t = COPY[lang];
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState('');
  const [adventureCategories, setAdventureCategories] = useState([]);
  const [adventureCategoriesLoading, setAdventureCategoriesLoading] = useState(false);
  const [adventureCategoriesError, setAdventureCategoriesError] = useState('');
  const [formConfig, setFormConfig] = useState(EMPTY_FORM_CONFIG);
  const [formConfigLoading, setFormConfigLoading] = useState(true);
  const [formConfigError, setFormConfigError] = useState('');

  // Track Application state (from Hipro-Web /empanelment/track)
  const [trackQuery, setTrackQuery] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [trackResult, setTrackResult] = useState(null);

  // Tab 1: Mobile & OTP
  const [phone, setPhone] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpToken, setOtpToken] = useState('');
  const [alreadyRegistered, setAlreadyRegistered] = useState(false);
  const [demoOtpHint, setDemoOtpHint] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Tab 2: Contact Details
  const [entityType, setEntityType] = useState('');
  const [contactName, setContactName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [gstin, setGstin] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [pincode, setPincode] = useState('');
  const [district, setDistrict] = useState('');
  const [apiCities, setApiCities] = useState([]);
  const [loadingCities, setLoadingCities] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoadingCities(true);
      try {
        const res = await fetch(`${API_BASE}/api/v1/cities`);
        const data = await res.json().catch(() => ({}));
        const list = Array.isArray(data.data) ? data.data : (Array.isArray(data.cities) ? data.cities : []);
        if (alive) setApiCities(list.filter((c) => c && c.name && c.isActive !== false));
      } catch (_) {
        // leave empty so text input fallback stays usable
      } finally {
        if (alive) setLoadingCities(false);
      }
    })();
    return () => { alive = false; };
  }, []);
  const [stateName, setStateName] = useState('');
  const [stateTouched, setStateTouched] = useState(false);

  // Tab 3: Work / Supply Details
  const [supplierType, setSupplierType] = useState('');
  const [customSupplierType, setCustomSupplierType] = useState('');
  const [supplierItems, setSupplierItems] = useState('');
  const [category, setCategory] = useState('');
  const [selectedSubcategoryIds, setSelectedSubcategoryIds] = useState([]);
  const [customSubcategoryText, setCustomSubcategoryText] = useState('');
  const [customWorkType, setCustomWorkType] = useState('');
  const [experienceYears, setExperienceYears] = useState('');
  const [teamSize, setTeamSize] = useState('');
  const [projectScale, setProjectScale] = useState([]);

  // Tab 4: Upload Documents
  const [uploadLater, setUploadLater] = useState(false);
  const [aadharFrontUrl, setAadharFrontUrl] = useState('');
  const [aadharBackUrl, setAadharBackUrl] = useState('');
  const [hasPan, setHasPan] = useState(true);
  const [pan, setPan] = useState('');
  const [panCardUrl, setPanCardUrl] = useState('');
  const [gstCertificateUrl, setGstCertificateUrl] = useState('');
  const [bankChequeUrl, setBankChequeUrl] = useState('');
  const [uploadingField, setUploadingField] = useState(null);

  const activeVendorTypes = formConfig.vendorTypes
    .filter((v) => v.isActive !== false && (!isAdventureReg || !v.isSupplierFlow))
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  const activeVendorConfig = activeVendorTypes.find((v) => v.value === entityType) || activeVendorTypes[0];
  const isSupplier = !isAdventureReg && Boolean(activeVendorConfig?.isSupplierFlow || entityType === 'SUPPLIER');
  const requireFirmName = Boolean(activeVendorConfig?.requireFirmName);
  const showFirmNameField = activeVendorConfig
    ? (Boolean(activeVendorConfig.requireFirmName) || activeVendorConfig.value !== 'INDIVIDUAL_WORKER')
    : (entityType && entityType !== 'INDIVIDUAL_WORKER');
  const showGstinField = !isAdventureReg && Boolean(activeVendorConfig?.showGstin);
  const showTeamSizeField = isAdventureReg || (activeVendorConfig ? activeVendorConfig.showTeamSize !== false : !isSupplier);

  const activeSupplierTypes = formConfig.supplierTypes
    .filter((s) => s.isActive !== false)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  const activeExperienceOptions = formConfig.experienceOptions
    .filter((o) => o.isActive !== false)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  const activeTeamSizeOptions = formConfig.teamSizeOptions
    .filter((o) => o.isActive !== false)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  const activeScaleOptions = (isSupplier ? formConfig.supplierScaleOptions : formConfig.projectScaleOptions)
    .filter((o) => o.isActive !== false)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  // Tab 5: Consent
  const [termsAgreed, setTermsAgreed] = useState(false);

  const loadDynamicFormSetup = useCallback(async () => {
    setCategoriesLoading(true);
    setCategoriesError('');
    setFormConfigLoading(true);
    setFormConfigError('');
    setAdventureCategoriesLoading(true);
    setAdventureCategoriesError('');

    const [catsResult, cfgResult, advResult] = await Promise.allSettled([
      empanelmentRequest('/categories', { cache: 'no-store' }),
      empanelmentRequest('/form-config', { cache: 'no-store' }),
      fetch(`${LOCAL_API_BASE}/api/v1/ent/categories`, { cache: 'no-store' }).then(async (res) => {
        const parsed = await safeParseJsonResponse(res);
        return { res, json: parsed.data };
      }),
    ]);

    if (catsResult.status === 'fulfilled' && catsResult.value.res.ok && catsResult.value.json?.success && Array.isArray(catsResult.value.json.categories)) {
      setCategories(
        catsResult.value.json.categories.map((c) => ({
          id: c.id || c.slug || c.name,
          slug: c.slug || c.id || c.name,
          name: c.name,
          hi: c.nameHindi || c.name,
          audience: String(c.audience || 'ALL').toUpperCase(),
          subcategories: Array.isArray(c.subcategories) ? c.subcategories : [],
        }))
      );
    } else {
      const msg = catsResult.status === 'rejected'
        ? catsResult.reason?.message
        : catsResult.value?.json?.error;
      setCategories([]);
      setCategoriesError(msg || 'Could not load registration categories from API.');
    }
    setCategoriesLoading(false);

    if (cfgResult.status === 'fulfilled' && cfgResult.value.res.ok && cfgResult.value.json?.success && cfgResult.value.json.config) {
      const normalized = normalizeFormConfig(cfgResult.value.json.config);
      setFormConfig(normalized);
    } else {
      const msg = cfgResult.status === 'rejected'
        ? cfgResult.reason?.message
        : cfgResult.value?.json?.error;
      setFormConfig(EMPTY_FORM_CONFIG);
      setFormConfigError(msg || 'Could not load dynamic form options from API.');
    }
    setFormConfigLoading(false);

    if (advResult.status === 'fulfilled' && advResult.value.res.ok && advResult.value.json?.success) {
      const list = Array.isArray(advResult.value.json.data)
        ? advResult.value.json.data
        : Array.isArray(advResult.value.json.items)
        ? advResult.value.json.items
        : [];
      setAdventureCategories(
        list.map((c) => ({
          id: c.id || c.name,
          name: c.name,
          hi: c.nameHindi || c.name,
        }))
      );
    } else {
      const msg = advResult.status === 'rejected'
        ? advResult.reason?.message
        : advResult.value?.json?.error;
      setAdventureCategories([]);
      setAdventureCategoriesError(msg || 'Could not load Adventure categories from API.');
    }
    setAdventureCategoriesLoading(false);
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('hipro_vendor_lang');
      if (saved === 'hi' || saved === 'en') setLang(saved);
    } catch (_) { }

    loadDynamicFormSetup();
  }, [loadDynamicFormSetup]);

  useEffect(() => {
    if (!stateTouched && formConfig.defaultState && !stateName) {
      setStateName(formConfig.defaultState);
    } else if (!stateTouched && !stateName && formConfig.states.length > 0) {
      setStateName(formConfig.states[0]);
    }
  }, [formConfig, stateTouched, stateName]);

  useEffect(() => {
    const typeParam = (typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('type') ||
        new URLSearchParams(window.location.search).get('vendorType')
      : '') || '';
    const cleanType = typeParam.trim().toLowerCase();
    if (cleanType && activeVendorTypes.length > 0) {
      const matched = activeVendorTypes.find(
        (v) => v.value.toLowerCase() === cleanType || (cleanType === 'supplier' && v.isSupplierFlow)
      );
      if (matched) {
        setEntityType(matched.value);
        return;
      }
    }
    if (activeVendorTypes.length > 0 && !activeVendorTypes.some((v) => v.value === entityType)) {
      setEntityType(activeVendorTypes[0].value);
    }
  }, [activeVendorTypes, entityType]);

  useEffect(() => {
    const param = (typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('category') ||
      new URLSearchParams(window.location.search).get('cat')
      : '') || initialCategory;
    if (!param || categories.length === 0) return;
    const cleanParam = String(param).trim().toLowerCase();
    const matched = categories.find((c) => {
      const cName = c.name.toLowerCase();
      const cId = String(c.id || '').toLowerCase();
      const cSlug = String(c.slug || '').toLowerCase();
      return (
        cName === cleanParam ||
        cId === cleanParam ||
        cSlug === cleanParam ||
        cleanParam.includes(cSlug) ||
        cleanParam.includes(cId) ||
        cName.includes(cleanParam)
      );
    });
    if (matched) setCategory(matched.name);
  }, [initialCategory, categories]);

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
    } catch (_) { }
  };

  const handleTrack = useCallback(async (overrideId) => {
    const q = (overrideId || trackQuery).trim();
    if (!q) {
      setTrackError('Please enter your Tracking ID or registered Phone Number.');
      return;
    }
    setTrackLoading(true);
    setTrackError('');
    try {
      const { res, json } = await empanelmentRequest(`/track/${encodeURIComponent(q)}`, {
        cache: 'no-store',
      });
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'No empanelment application found for this reference.');
      }
      setTrackResult(json.application);
    } catch (err) {
      setTrackError(err.message || 'Could not track application.');
      setTrackResult(null);
    } finally {
      setTrackLoading(false);
    }
  }, [trackQuery]);

  const handleSendOtp = async () => {
    setError('');
    setAlreadyRegistered(false);
    const cleanPhone = phone.replace(/\D/g, '');
    if (!PHONE_REGEX.test(cleanPhone)) {
      setError(
        lang === 'hi'
          ? 'कृपया 10-अंकों का सही मोबाइल नंबर दर्ज करें।'
          : 'Please enter a valid 10-digit Indian mobile number.'
      );
      return;
    }

    setSendingOtp(true);
    try {
      try {
        const { res: checkRes, json: checkJson } = await empanelmentRequest(
          `/check-phone?phone=${encodeURIComponent(cleanPhone)}`,
          { cache: 'no-store' }
        );
        if (checkRes.ok && checkJson?.alreadyRegistered) {
          setPhone(cleanPhone);
          setAlreadyRegistered(true);
          setSendingOtp(false);
          return;
        }
      } catch (_) { }

      const { res, json } = await empanelmentRequest('/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone }),
      });
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to send OTP.');
      }
      setPhone(cleanPhone);
      setOtpSent(true);
      setOtpVerified(false);
      setOtpToken('');
      setResendCooldown(json.cooldownSeconds || 30);
      setDemoOtpHint(json.demoOtp || '');
    } catch (err) {
      setError(err.message || 'Could not send OTP.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    if (!/^\d{4,6}$/.test(otpInput.trim())) {
      setError(lang === 'hi' ? 'कृपया सही OTP दर्ज करें।' : 'Please enter the 4–6 digit OTP.');
      return;
    }

    setVerifyingOtp(true);
    try {
      const { res, json } = await empanelmentRequest('/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, otp: otpInput.trim() }),
      });
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Invalid OTP.');
      }
      setOtpVerified(true);
      setOtpToken(json.otpToken || '');
      setDemoOtpHint('');
      setStep(2);
    } catch (err) {
      setError(err.message || 'OTP verification failed.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleFileUpload = async (e, field) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setError(lang === 'hi' ? 'फ़ाइल 8 MB से कम होनी चाहिए।' : 'File size must be under 8 MB.');
      return;
    }
    setError('');
    setUploadingField(field);
    try {
      const dataUrl = await compressFileToDataUrl(file);
      if (field === 'aadharFront') setAadharFrontUrl(dataUrl);
      if (field === 'aadharBack') setAadharBackUrl(dataUrl);
      if (field === 'panCard') setPanCardUrl(dataUrl);
      if (field === 'gstCertificate') setGstCertificateUrl(dataUrl);
      if (field === 'bankCheque') setBankChequeUrl(dataUrl);
    } catch (err) {
      setError(err.message || 'Failed to process document.');
    } finally {
      setUploadingField(null);
    }
  };

  const toggleProjectScale = (val) => {
    setProjectScale((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val]
    );
  };

  const toggleSubcategoryId = (subId) => {
    setSelectedSubcategoryIds((prev) =>
      prev.includes(subId) ? prev.filter((item) => item !== subId) : [...prev, subId]
    );
  };

  const validateAndNext = (currentStep) => {
    setError('');
    if (currentStep === 1) {
      if (!otpVerified) {
        setError(
          lang === 'hi'
            ? 'कृपया पहले OTP से मोबाइल नंबर सत्यापित करें।'
            : 'Please verify your mobile number with OTP first.'
        );
        return;
      }
      setStep(2);
      return;
    }
    if (currentStep === 2) {
      if (!contactName.trim()) {
        setError(lang === 'hi' ? 'कृपया अपना पूरा नाम लिखें।' : 'Please enter your full name.');
        return;
      }
      if (requireFirmName && !companyName.trim()) {
        setError(
          lang === 'hi'
            ? isSupplier
              ? 'कृपया अपनी दुकान / फर्म / कंपनी का नाम लिखें।'
              : 'कृपया अपने बिजनेस/फर्म का नाम लिखें।'
            : isSupplier
            ? 'Please enter your Shop / Firm / Business name.'
            : 'Please enter your Business / Firm name.'
        );
        return;
      }
      if (!isAdventureReg && gstin.trim().length > 0 && !GSTIN_REGEX.test(gstin.trim().toUpperCase())) {
        setError(
          lang === 'hi'
            ? 'कृपया 15-अक्षरों का सही GSTIN नंबर दर्ज करें (या खाली छोड़ें)।'
            : 'Please enter a valid 15-character GSTIN (e.g. 08ABCDE1234F1Z5), or leave blank.'
        );
        return;
      }
      if (!address.trim()) {
        setError(lang === 'hi' ? 'कृपया अपना पूरा पता लिखें।' : 'Please enter your complete address.');
        return;
      }
      if (!PIN_REGEX.test(pincode.trim())) {
        setError(lang === 'hi' ? 'कृपया 6-अंकों का सही पिन कोड डालें।' : 'Please enter a valid 6-digit PIN code.');
        return;
      }
      if (!district.trim()) {
        setError(lang === 'hi' ? 'कृपया अपना जिला / शहर लिखें।' : 'Please enter your District / City.');
        return;
      }
      if (!stateName.trim()) {
        setError(lang === 'hi' ? 'कृपया अपना राज्य चुनें।' : 'Please select your State.');
        return;
      }
      setStep(3);
      return;
    }
    if (currentStep === 3) {
      if (isSupplier) {
        if (!supplierType) {
          setError(lang === 'hi' ? 'कृपया चुनें कि आप किस तरह के सप्लायर हैं।' : 'Please select what type of supplier you are.');
          return;
        }
        if (supplierType === '__OTHER_SUPPLIER__' && !customSupplierType.trim()) {
          setError(lang === 'hi' ? 'कृपया अपना सप्लायर प्रकार लिखें।' : 'Please specify your supplier type.');
          return;
        }
      }
      if (!category) {
        setError(
          lang === 'hi'
            ? (isSupplier ? 'कृपया सप्लाई की जाने वाली सामग्री की श्रेणी चुनें।' : 'कृपया अपने काम की श्रेणी चुनें।')
            : (isSupplier ? 'Please select what materials / products you supply (Category).' : 'Please select what work/service you do (Category).')
        );
        return;
      }
      if (category === '__OTHER__' && !customWorkType.trim()) {
        setError(
          lang === 'hi'
            ? (isSupplier ? 'कृपया लिखें कि आप कौन-सी सामग्री सप्लाई करते हैं।' : 'कृपया अपना काम लिखें।')
            : (isSupplier ? 'Please type the materials / products you supply.' : 'Please type/describe the work you do.')
        );
        return;
      }
      if (!experienceYears) {
        setError(lang === 'hi' ? 'कृपया अपना अनुभव चुनें।' : 'Please select your experience.');
        return;
      }
      if (showTeamSizeField && !teamSize) {
        setError(lang === 'hi' ? 'कृपया अपनी टीम साइज चुनें।' : 'Please select your team size.');
        return;
      }
      if (activeScaleOptions.length > 0 && projectScale.length === 0) {
        setError(
          lang === 'hi'
            ? (isSupplier ? 'कृपया कम से कम एक सप्लाई ऑर्डर क्षमता चुनें।' : 'कृपया कम से कम एक प्रोजेक्ट प्रकार चुनें।')
            : (isSupplier ? 'Please select at least one order / supply capacity you handle.' : 'Please select at least one project/service type you can handle.')
        );
        return;
      }
      setStep(4);
      return;
    }
    if (currentStep === 4) {
      const effectiveAllowUploadLater = formConfig.allowUploadLater !== false;
      const effectiveHasPan = formConfig.allowNoPan === false ? true : hasPan;
      if (!effectiveAllowUploadLater || !uploadLater) {
        if (!aadharFrontUrl || !aadharBackUrl) {
          setError(
            lang === 'hi'
              ? 'कृपया आधार कार्ड की आगे और पीछे दोनों फोटो अपलोड करें (या बाद में अपलोड करें चुनें)।'
              : "Please upload both Front and Back sides of your Aadhaar Card (or check 'I will upload documents later')."
          );
          return;
        }
        if (effectiveHasPan) {
          const cleanPan = pan.trim().toUpperCase();
          if (!PAN_REGEX.test(cleanPan)) {
            setError(
              lang === 'hi'
                ? 'कृपया सही 10-अक्षरों का पैन नंबर डालें।'
                : 'Please enter a valid 10-character PAN number (e.g. ABCDE1234F).'
            );
            return;
          }
          if (!panCardUrl) {
            setError(
              lang === 'hi'
                ? 'कृपया पैन कार्ड अपलोड करें।'
                : "Please upload your PAN Card photo or PDF, or check 'I don't have a PAN Card'."
            );
            return;
          }
        }
        if (!isAdventureReg && gstin.trim().length > 0 && !gstCertificateUrl) {
          setError(
            lang === 'hi'
              ? "आपने GSTIN दर्ज किया है — कृपया GST सर्टिफिकेट अपलोड करें (या 'दस्तावेज़ बाद में अपलोड करेंगे' चुनें)।"
              : "You entered a GSTIN — please upload your GST Certificate (or check 'I will upload documents later')."
          );
          return;
        }
      } else if (effectiveHasPan && pan.trim().length > 0 && !PAN_REGEX.test(pan.trim().toUpperCase())) {
        setError(
          lang === 'hi'
            ? 'कृपया सही 10-अक्षरों का पैन फॉर्मेट दर्ज करें।'
            : 'Please enter a valid 10-character PAN format.'
        );
        return;
      }
      setStep(5);
    }
  };

  const handleSubmit = async () => {
    setError('');
    if (!termsAgreed) {
      setError(
        lang === 'hi'
          ? 'कृपया सबमिट करने से पहले सहमति बॉक्स पर टिक करें।'
          : 'Please accept the user consent & declaration before submitting.'
      );
      return;
    }

    const isCustomCategory = category === '__OTHER__';
    setSubmitting(true);
    try {
      if (isAdventureReg) {
        const res = await fetch(`${LOCAL_API_BASE}/api/v1/auth/vendor/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: contactName.trim(),
            businessName:
              entityType === 'INDIVIDUAL_WORKER'
                ? contactName.trim()
                : companyName.trim() || contactName.trim(),
            phone,
            email: email.trim() || undefined,
            state: stateName.trim(),
            city: district.trim(),
            district: district.trim(),
            pincode: pincode.trim(),
            category: 'Adventure',
            specialization: isCustomCategory ? customWorkType.trim() : category,
            experience: experienceYears,
            passcode: advPasscode.trim() || String(Math.floor(100000 + Math.random() * 900000)),
            panNumber: hasPan && pan.trim() ? pan.trim().toUpperCase() : undefined,
            aadhaarFile: aadharFrontUrl || undefined,
            panFile: hasPan && panCardUrl ? panCardUrl : undefined,
          }),
        });
        const parsed = await safeParseJsonResponse(res);
        if (!parsed.isJson || !res.ok || !parsed.data?.success) {
          throw new Error(parsed.data?.message || `Registration failed (HTTP ${res.status}).`);
        }

        try {
          if (parsed.data.token) {
            localStorage.setItem('vendor_token', parsed.data.token);
            localStorage.setItem('hipro_vendor_token', parsed.data.token);
            localStorage.setItem('hipro_auth_token', parsed.data.token);
          }
          localStorage.setItem('hipro_user_role', 'VENDOR');
          if (parsed.data.vendor) {
            localStorage.setItem('hipro_vendor', JSON.stringify(parsed.data.vendor));
          }
        } catch (_) {}

        const advTrackingId = parsed.data.vendor?.id?.slice(0, 8)?.toUpperCase() || 'ADV-REG';
        setSuccessData({
          trackingId: advTrackingId,
          businessName: parsed.data.vendor?.businessName,
          rawPayload: parsed.data,
        });
        return;
      }

      const matchedCat = !isCustomCategory ? categories.find((c) => c.name === category) : undefined;
      const resolvedSupplierType = isSupplier
        ? (supplierType === '__OTHER_SUPPLIER__' ? customSupplierType.trim() : supplierType.trim())
        : undefined;
      const combinedSkills = [
        isCustomCategory ? customWorkType.trim() : '',
        !isCustomCategory && customSubcategoryText.trim() ? customSubcategoryText.trim() : '',
        isSupplier && supplierItems.trim() ? supplierItems.trim() : '',
      ].filter(Boolean).join(' • ');
      const effectiveHasPan = formConfig.allowNoPan === false ? true : hasPan;
      const effectiveUploadLater = formConfig.allowUploadLater !== false ? uploadLater : false;

      const applyPayload = {
        phone,
        otpToken,
        entityType,
        supplierType: resolvedSupplierType || undefined,
        contactName: contactName.trim(),
        companyName:
          !showFirmNameField
            ? contactName.trim()
            : companyName.trim() || contactName.trim(),
        email: email.trim() || undefined,
        gstin: gstin.trim() ? gstin.trim().toUpperCase() : undefined,
        address: address.trim(),
        pincode: pincode.trim(),
        district: district.trim(),
        city: district.trim(),
        state: stateName.trim(),
        category: isCustomCategory ? undefined : category,
        categoryId: !isCustomCategory && matchedCat?.id ? matchedCat.id : undefined,
        subcategoryIds: !isCustomCategory && selectedSubcategoryIds.length > 0 ? selectedSubcategoryIds : undefined,
        primaryRole: isCustomCategory
          ? customWorkType.trim()
          : (isSupplier && resolvedSupplierType ? `${resolvedSupplierType} — ${category}` : category),
        specialization: resolvedSupplierType || '',
        skillsDetails: combinedSkills,
        experienceYears,
        teamSize: showTeamSizeField ? teamSize : undefined,
        projectScale,
        aadharFrontUrl: aadharFrontUrl || undefined,
        aadharBackUrl: aadharBackUrl || undefined,
        hasPan: effectiveUploadLater && !pan.trim() ? false : effectiveHasPan,
        pan: (effectiveUploadLater && !pan.trim()) || !effectiveHasPan ? 'NOT_PROVIDED' : pan.trim().toUpperCase(),
        panCardUrl: effectiveHasPan && panCardUrl ? panCardUrl : undefined,
        gstCertificateUrl: gstCertificateUrl || undefined,
        bankChequeUrl: bankChequeUrl || undefined,
        uploadLater: effectiveUploadLater,
        termsAgreed: true,
      };

      const { res, json } = await empanelmentRequest('/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(applyPayload),
      });

      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to submit registration.');
      }

      // Mirror registration directly into App backend (creates/updates Vendor row, issues JWT, notifies Super Admin)
      const createdTrackingId = json.trackingId || json.application?.trackingId;
      let localSynced = json;
      if (!json.vendor && LOCAL_API_BASE !== HIPRO_WEB_API_BASE) {
        try {
          const mirrorRes = await fetch(`${LOCAL_API_BASE}/api/empanelment/apply`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...applyPayload,
              forwardToHiproWeb: false,
              trackingId: createdTrackingId,
              remoteApplication: json.application || null,
            }),
          });
          const mirrorParsed = await safeParseJsonResponse(mirrorRes);
          if (mirrorRes.ok && mirrorParsed.isJson && mirrorParsed.data?.success) {
            localSynced = {
              ...json,
              token: mirrorParsed.data.token || json.token,
              vendor: mirrorParsed.data.vendor || json.vendor,
            };
          }
        } catch (_) { }
      }

      try {
        if (localSynced.token) {
          localStorage.setItem('vendor_token', localSynced.token);
          localStorage.setItem('hipro_vendor_token', localSynced.token);
          localStorage.setItem('hipro_auth_token', localSynced.token);
        }
        localStorage.setItem('hipro_user_role', 'VENDOR');
        if (localSynced.vendor) {
          localStorage.setItem('hipro_vendor', JSON.stringify(localSynced.vendor));
        }
      } catch (_) { }

      setSuccessData({
        ...(json.application || { trackingId: createdTrackingId }),
        rawPayload: localSynced,
      });
    } catch (err) {
      setError(err.message || 'Submission failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyTrackingId = () => {
    if (!successData?.trackingId) return;
    navigator.clipboard?.writeText(successData.trackingId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const tabs = [
    { num: 1, label: t.tabs[0], icon: Phone },
    { num: 2, label: t.tabs[1], icon: User },
    { num: 3, label: isSupplier ? (lang === 'hi' ? 'सप्लाई जानकारी' : 'Supply Details') : t.tabs[2], icon: isSupplier ? Package : Briefcase },
    { num: 4, label: t.tabs[3], icon: Upload },
    { num: 5, label: t.tabs[4], icon: FileCheck2 },
  ];

  // Empanelment Navbar matching Hipro-Web's EmpanelmentNavbar
  const navbar = (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-5xl mx-auto px-3 sm:px-6 py-2.5 sm:py-0 sm:h-16 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex flex-col min-w-0">
          <div className="text-sm sm:text-xl font-black tracking-tight text-slate-950 flex items-center whitespace-nowrap">
            HINDUSTAN&nbsp;<span className="text-[#007AFF]">PROJECTS</span>
          </div>
          <span className="text-[8.5px] sm:text-[10px] font-medium tracking-wide text-slate-500 uppercase truncate max-w-[210px] sm:max-w-none">
            Engineering · Construction · Infrastructure
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => { setPortalView('apply'); setSuccessData(null); }}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors ${portalView === 'apply' ? 'bg-slate-900 text-white' : 'text-slate-600 bg-slate-100 sm:bg-transparent hover:bg-slate-100'
              }`}
          >
            Apply / Register
          </button>
          <button
            type="button"
            onClick={() => setPortalView('track')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors ${portalView === 'track' ? 'bg-slate-900 text-white' : 'text-slate-600 bg-slate-100 sm:bg-transparent hover:bg-slate-100'
              }`}
          >
            Track Status
          </button>
          {onSwitchToLogin && (
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-blue-50 text-[#007AFF] border border-blue-200 hover:bg-blue-100 text-[11px] sm:text-xs font-bold whitespace-nowrap"
            >
              Vendor Login
            </button>
          )}
        </div>
      </div>
    </header>
  );

  if (portalView === 'track') {
    return (
      <div className="min-h-[100dvh] overflow-x-hidden bg-[#F8FAFD]">
        {navbar}
        <div className="max-w-2xl mx-auto px-3 sm:px-4 py-6 sm:py-8 space-y-5">
          <div className="text-center space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-[#007AFF] border border-blue-200 text-[10px] font-mono font-bold uppercase tracking-wider">
              <ShieldCheck className="w-3 h-3" /><span>Application Tracking</span>
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-slate-950">Track Empanelment Status</h1>
            <p className="text-xs text-slate-500">Enter your HP-EMP Tracking ID or registered 10-digit mobile number.</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={trackQuery}
              onChange={(e) => setTrackQuery(e.target.value)}
              placeholder="e.g. HP-EMP-849201 or 9829012345"
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm font-mono font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
            />
            <button
              type="button"
              disabled={trackLoading}
              onClick={() => handleTrack()}
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {trackLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              <span>{trackLoading ? 'Checking...' : 'Check Status'}</span>
            </button>
          </div>

          {trackError && (
            <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-blue-800 flex items-center gap-2 text-xs font-medium">
              <AlertCircle className="w-4 h-4 text-blue-600 shrink-0" /><span>{trackError}</span>
            </div>
          )}

          {trackResult && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Tracking ID</div>
                  <div className="text-base sm:text-lg font-mono font-black text-slate-950 break-all">{trackResult.trackingId}</div>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-bold border ${trackResult.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
                  {trackResult.status}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div><span className="text-slate-400">Company / Firm:</span> <span className="font-bold text-slate-900 block">{trackResult.companyName}</span></div>
                <div><span className="text-slate-400">Applicant:</span> <span className="font-bold text-slate-900 block">{trackResult.contactName}</span></div>
                <div><span className="text-slate-400">Category:</span> <span className="font-bold text-slate-900 block">{trackResult.category || 'General'}</span></div>
                <div><span className="text-slate-400">Tier &amp; Location:</span> <span className="font-bold text-slate-900 block">{trackResult.tier || 'PROVISIONAL'} • {[trackResult.city, trackResult.state].filter(Boolean).join(', ')}</span></div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (successData) {
    return (
      <div className="min-h-[100dvh] overflow-x-hidden bg-[#F8FAFD]">
        {navbar}
        <div className="max-w-2xl mx-auto px-3 sm:px-4 py-6 sm:py-10">
          <div className="bg-white rounded-3xl border border-emerald-200 p-6 sm:p-10 text-center space-y-6 shadow-sm">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div className="space-y-2">
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold uppercase tracking-wider">
                {t.successBadge}
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight">
                {t.thankYou} {contactName}!
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                {t.successMsg}
              </p>
            </div>

            <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3 max-w-md mx-auto">
              <div className="text-left">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{t.trackingLabel}</div>
                <div className="text-lg sm:text-xl font-mono font-black text-slate-950">{successData.trackingId}</div>
              </div>
              <button
                type="button"
                onClick={handleCopyTrackingId}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId ? 'Copied' : 'Copy ID'}</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onRegisterSuccess?.('VENDOR', successData.rawPayload)}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#007AFF] hover:bg-[#005DC5] text-white font-bold text-xs flex items-center justify-center gap-2"
              >
                <span>{t.goDashboard}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setTrackQuery(successData.trackingId || '');
                  setPortalView('track');
                  handleTrack(successData.trackingId);
                }}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
              >
                {t.trackStatus}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] overflow-x-hidden bg-[#F8FAFD]">
      {navbar}
      <div className="max-w-2xl mx-auto px-3 sm:px-6 py-4 sm:py-9 space-y-4">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-[#007AFF] border border-blue-200 text-[10px] font-mono font-bold uppercase tracking-wider">
              <ShieldCheck className="w-3 h-3" />
              <span>{t.badge}</span>
            </span>

            <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-200/70 border border-slate-300/70 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => toggleLanguage('en')}
                className={`px-2.5 py-1 rounded-lg flex items-center gap-1 transition-all ${lang === 'en' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
              >
                <Languages className="w-3 h-3" />
                <span>English</span>
              </button>
              <button
                type="button"
                onClick={() => toggleLanguage('hi')}
                className={`px-2.5 py-1 rounded-lg transition-all ${lang === 'hi' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
              >
                <span>हिन्दी</span>
              </button>
            </div>
          </div>

          <h1 className="text-lg sm:text-2xl font-black text-slate-950 tracking-tight">
            {isAdventureReg
              ? (lang === 'hi' ? 'एडवेंचर ऑपरेटर रजिस्ट्रेशन' : 'Register Adventure Operator')
              : t.title}
          </h1>

          {/* 2-Category Registration Switcher */}
          <div className="w-full grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => switchRegDomain('Construction')}
              className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors ${!isAdventureReg
                ? 'bg-[#007AFF] text-white border-[#007AFF]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
            >
              <Briefcase className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{lang === 'hi' ? 'कंस्ट्रक्शन पार्टनर' : 'Construction Partner'}</span>
            </button>
            <button
              type="button"
              onClick={() => switchRegDomain('Adventure')}
              className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors ${isAdventureReg
                ? 'bg-[#0F766E] text-white border-[#0F766E]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
            >
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{lang === 'hi' ? 'एडवेंचर ऑपरेटर' : 'Adventure Operator'}</span>
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-2 sm:p-3 overflow-x-auto">
          <div className="flex sm:grid sm:grid-cols-5 gap-1.5 sm:gap-2 overflow-x-auto pb-0.5">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = step === tab.num;
              const isDone = step > tab.num;
              const canClick = tab.num <= step || (tab.num === 2 && otpVerified);
              const tabLabel = tab.num === 3 && isAdventureReg
                ? (lang === 'hi' ? 'एक्टिविटी विवरण' : 'Activity Details')
                : tab.label;
              return (
                <button
                  key={tab.num}
                  type="button"
                  disabled={!canClick}
                  onClick={() => canClick && setStep(tab.num)}
                  className={`shrink-0 sm:shrink flex items-center justify-center gap-1.5 py-2 px-3 sm:px-2.5 rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap transition-all ${isActive
                    ? (isAdventureReg ? 'bg-[#0F766E] text-white' : 'bg-slate-900 text-white')
                    : isDone
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'text-slate-500 bg-slate-50/80'
                    } disabled:cursor-not-allowed`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tabLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            aria-live="assertive"
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] w-[calc(100%-2rem)] max-w-md px-4 py-3 rounded-2xl bg-red-600 text-white shadow-xl flex items-start gap-2.5 text-xs font-medium"
          >
            <AlertCircle className="w-4 h-4 text-white shrink-0 mt-0.5" />
            <span className="flex-1 leading-relaxed">{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              aria-label="Close error message"
              className="shrink-0 p-0.5 -mr-1 -mt-0.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-4 sm:p-7 space-y-4">
            {step === 1 && (
              <div className="space-y-4">
                <div className="space-y-0.5">
                  <div className={`text-[11px] font-mono font-bold uppercase tracking-wider ${isAdventureReg ? 'text-[#0F766E]' : 'text-[#007AFF]'}`}>{t.t1Tag}</div>
                  <h2 className="text-base sm:text-xl font-black text-slate-950">{t.t1Title}</h2>
                  <p className="text-xs text-slate-500">{t.t1Sub}</p>
                </div>

                <div className="space-y-3.5">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700">{t.mobileLabel} <span className="text-blue-600">*</span></label>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <div className="flex items-center flex-1 rounded-xl border border-slate-300 bg-slate-50/60 focus-within:border-slate-900 focus-within:bg-white overflow-hidden">
                        <span className="px-3 py-3 text-xs font-bold text-slate-500 border-r border-slate-200 bg-slate-100/70">+91</span>
                        <input
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          value={phone}
                          disabled={otpVerified}
                          onChange={(e) => {
                            setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                            setOtpSent(false);
                            setOtpInput('');
                          }}
                          placeholder="e.g. 9829012345"
                          className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm font-semibold text-slate-900 bg-transparent focus:outline-none disabled:opacity-60"
                        />
                      </div>
                      {!otpVerified && (
                        <button
                          type="button"
                          onClick={handleSendOtp}
                          disabled={sendingOtp || resendCooldown > 0}
                          className="px-5 py-3 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold shrink-0 disabled:opacity-50"
                        >
                          {sendingOtp ? t.sending : resendCooldown > 0 ? `${resendCooldown}s` : otpSent ? t.resendOtp : t.sendOtp}
                        </button>
                      )}
                    </div>
                  </div>

                  {alreadyRegistered && (
                    <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3">
                      <div className="text-xs font-bold text-amber-900">
                        {lang === 'hi'
                          ? `मोबाइल नंबर +91 ${phone} पहले से रजिस्टर्ड है! कृपया अपने वेंडर पोर्टल में लॉगिन करें।`
                          : `Mobile number +91 ${phone} is already registered! Please log in to your Vendor Portal.`}
                      </div>
                      {onSwitchToLogin && (
                        <button
                          type="button"
                          onClick={onSwitchToLogin}
                          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold"
                        >
                          <span>{lang === 'hi' ? 'लॉगिन पेज पर जाएं' : 'Go to Vendor Login'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}

                  {otpSent && !otpVerified && (
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <label className="text-xs font-bold text-slate-800">{t.enterOtp} <span className="text-blue-600">*</span></label>
                        {demoOtpHint && (
                          <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-mono font-bold">
                            OTP: {demoOtpHint}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="4-digit OTP"
                          className="flex-1 px-4 py-3 rounded-xl border border-slate-300 bg-white text-center font-mono text-base font-black tracking-[0.35em] text-slate-900 focus:outline-none focus:border-slate-900"
                        />
                        <button
                          type="button"
                          onClick={handleVerifyOtp}
                          disabled={verifyingOtp || otpInput.length < 4}
                          className="px-6 py-3 rounded-xl bg-[#007AFF] hover:bg-[#005DC5] text-white text-xs font-bold disabled:opacity-50"
                        >
                          {verifyingOtp ? t.verifying : t.verifyOtp}
                        </button>
                      </div>
                    </div>
                  )}

                  {otpVerified && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 text-emerald-800 text-xs font-bold">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                        <span>+91 {phone} {t.verifiedMsg}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => { setOtpVerified(false); setOtpSent(false); setOtpInput(''); setOtpToken(''); }}
                        className="text-[11px] font-bold text-emerald-700 underline"
                      >
                        {t.change}
                      </button>
                    </div>
                  )}
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => validateAndNext(1)}
                    disabled={!otpVerified}
                    className="w-full sm:w-auto px-6 py-3 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-40"
                  >
                    <span>{t.nextContact}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="space-y-0.5">
                  <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#007AFF]">{t.t2Tag}</div>
                  <h2 className="text-base sm:text-xl font-black text-slate-950">{t.t2Title}</h2>
                  <p className="text-xs text-slate-500">{t.t2Sub}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1 sm:col-span-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-xs font-bold text-slate-700">{t.vendorType} <span className="text-blue-600">*</span></label>
                      {formConfigError && (
                        <button type="button" onClick={loadDynamicFormSetup} className="inline-flex items-center gap-1 text-[11px] font-bold text-[#007AFF] hover:underline">
                          <RefreshCw className="w-3 h-3" /><span>{lang === 'hi' ? 'पुनः लोड करें' : 'Reload'}</span>
                        </button>
                      )}
                    </div>
                    <select
                      value={entityType}
                      disabled={formConfigLoading || activeVendorTypes.length === 0}
                      onChange={(e) => {
                        const nextType = e.target.value;
                        setEntityType(nextType);
                        const nextCfg = activeVendorTypes.find((v) => v.value === nextType);
                        if (!nextCfg?.isSupplierFlow) {
                          setSupplierType('');
                          setCustomSupplierType('');
                          setSupplierItems('');
                        }
                        setProjectScale([]);
                      }}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm font-semibold text-slate-900 bg-white focus:outline-none focus:border-slate-900 disabled:bg-slate-100"
                    >
                      {formConfigLoading && <option value="">{lang === 'hi' ? 'विकल्प लोड हो रहे हैं...' : 'Loading vendor types...'}</option>}
                      {!formConfigLoading && activeVendorTypes.length === 0 && <option value="">{lang === 'hi' ? 'कोई विकल्प उपलब्ध नहीं' : 'No vendor types loaded'}</option>}
                      {activeVendorTypes.map((opt) => (
                        <option key={opt.value} value={opt.value}>{lang === 'hi' ? opt.hi : opt.en}</option>
                      ))}
                    </select>
                    {formConfigError && <p className="text-[11px] text-blue-600 font-medium">{formConfigError}</p>}
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700">{t.fullName} <span className="text-blue-600">*</span></label>
                    <input type="text" value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder="e.g. Ramesh Kumar Sharma" className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm text-slate-900 focus:outline-none focus:border-slate-900" />
                  </div>

                  {showFirmNameField && (
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-700">
                        {isSupplier ? t.supplierFirmName : t.firmName} {requireFirmName ? <span className="text-blue-600">*</span> : <span className="text-slate-400 font-normal">{t.optional}</span>}
                      </label>
                      <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder={isSupplier ? 'e.g. Sharma Building Materials & Hardware' : 'e.g. Sharma Civil Works'} className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm text-slate-900 focus:outline-none focus:border-slate-900" />
                    </div>
                  )}

                  <div className={`space-y-1 ${!showFirmNameField && !isAdventureReg ? 'sm:col-span-2' : ''}`}>
                    <label className="block text-xs font-bold text-slate-700">{t.email} <span className="text-slate-400 font-normal">{t.optional}</span></label>
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={isAdventureReg ? 'e.g. operator@camp.com' : 'e.g. ramesh@company.com'} className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm text-slate-900 focus:outline-none focus:border-slate-900" />
                  </div>

                  {showGstinField && (
                    <div className="space-y-1 sm:col-span-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="block text-xs font-bold text-slate-700">
                          {t.gstinLabel} <span className="text-slate-400 font-normal">{t.optional}</span>
                        </label>
                        {gstin.trim().length > 0 && (
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${GSTIN_REGEX.test(gstin.trim().toUpperCase()) ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-700'}`}>
                            {GSTIN_REGEX.test(gstin.trim().toUpperCase()) ? 'Valid GSTIN ✓' : '15-char GSTIN'}
                          </span>
                        )}
                      </div>
                      <input type="text" maxLength={15} value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="e.g. 08ABCDE1234F1Z5" className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-mono uppercase text-base sm:text-sm text-slate-900 focus:outline-none focus:border-slate-900" />
                    </div>
                  )}

                  {isAdventureReg && (
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-700">
                        {lang === 'hi' ? 'सुरक्षा PIN (वैकल्पिक)' : 'Security Login PIN'} <span className="text-slate-400 font-normal">{t.optional}</span>
                      </label>
                      <input type="password" value={advPasscode} onChange={(e) => setAdvPasscode(e.target.value)} placeholder={lang === 'hi' ? 'कम से कम 4 अक्षर' : 'Min 4 chars for PIN login'} className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm text-slate-900 focus:outline-none focus:border-[#0F766E]" />
                    </div>
                  )}

                  <div className="space-y-1 sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700">{t.address} <span className="text-blue-600">*</span></label>
                    <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder={lang === 'hi' ? 'मकान/प्लॉट नं., गली, मोहल्ला / गांव' : 'House / Plot No, Street, Area / Village'} className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm text-slate-900 focus:outline-none focus:border-slate-900" />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-700">{t.pin} <span className="text-blue-600">*</span></label>
                    <input type="text" inputMode="numeric" maxLength={6} value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="311001" className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-mono text-base sm:text-sm text-slate-900 focus:outline-none focus:border-slate-900" />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-700">{t.district} <span className="text-blue-600">*</span></label>
                    {apiCities.length > 0 ? (
                    <select
                      value={district}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDistrict(val);
                        const matched = apiCities.find((c) => String(c.name).toLowerCase() === String(val).toLowerCase());
                        if (matched?.state && typeof setStateName === 'function') setStateName(matched.state);
                      }}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-slate-900 focus:outline-none focus:border-slate-900"
                    >
                      <option value="">{loadingCities ? (lang === 'hi' ? 'शहर लोड हो रहे हैं...' : 'Loading cities...') : (lang === 'hi' ? 'शहर चुनें' : 'Select city')}</option>
                      {apiCities.map((c) => (
                        <option key={c.id || c.name} value={c.name}>
                          {c.name}{c.state ? ` (${c.state})` : ''}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input type="text" value={district} onChange={(e) => setDistrict(e.target.value)} placeholder={lang === 'hi' ? 'जैसे: भीलवाड़ा' : 'e.g. Bhilwara'} className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm text-slate-900 focus:outline-none focus:border-slate-900" />
                  )}
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700">{t.state} <span className="text-blue-600">*</span></label>
                    <select value={stateName} disabled={formConfigLoading || formConfig.states.length === 0} onChange={(e) => { setStateName(e.target.value); setStateTouched(true); }} className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm text-slate-900 bg-white focus:outline-none focus:border-slate-900 disabled:bg-slate-100">
                      {formConfig.states.length === 0 && <option value="">{formConfigLoading ? 'Loading states...' : 'States unavailable'}</option>}
                      {formConfig.states.map((st) => <option key={st} value={st}>{st}</option>)}
                    </select>
                  </div>
                </div>

                <div className="pt-2 flex flex-col-reverse sm:flex-row justify-between gap-2.5">
                  <button type="button" onClick={() => setStep(1)} className="px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-2"><ArrowLeft className="w-4 h-4" /><span>{t.back}</span></button>
                  <button type="button" onClick={() => validateAndNext(2)} className="px-6 py-3 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center justify-center gap-2"><span>{isSupplier ? t.nextSupply : t.nextWork}</span><ArrowRight className="w-4 h-4" /></button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="space-y-0.5">
                  <div className={`text-[11px] font-mono font-bold uppercase tracking-wider ${isAdventureReg ? 'text-[#0F766E]' : 'text-[#007AFF]'}`}>
                    {isSupplier ? t.t3SupplyTag : t.t3Tag}
                  </div>
                  <h2 className="text-base sm:text-xl font-black text-slate-950">
                    {isAdventureReg
                      ? (lang === 'hi' ? 'एडवेंचर एक्टिविटी, अनुभव और टीम' : 'Adventure Activity, Experience & Team')
                      : (isSupplier ? t.t3SupplyTitle : t.t3Title)}
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {isSupplier && (
                    <div className="space-y-1 sm:col-span-2">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        <span>{t.supplierTypeLabel} <span className="text-blue-600">*</span></span>
                      </label>
                      <select value={supplierType} disabled={formConfigLoading} onChange={(e) => setSupplierType(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-900 bg-white focus:outline-none focus:border-slate-900 disabled:bg-slate-100">
                        <option value="">{t.supplierTypePh}</option>
                        {activeSupplierTypes.map((opt) => <option key={opt.value} value={opt.value}>{lang === 'hi' ? opt.hi : opt.en}</option>)}
                        {formConfig.allowCustomSupplierType !== false && (
                          <option value="__OTHER_SUPPLIER__">{lang === 'hi' ? 'अन्य सप्लायर प्रकार (खुद लिखें)' : 'Other Supplier Type (Specify)'}</option>
                        )}
                      </select>
                    </div>
                  )}

                  {isSupplier && supplierType === '__OTHER_SUPPLIER__' && (
                    <div className="space-y-1 sm:col-span-2">
                      <label className="block text-xs font-bold text-slate-700">{t.customSupplierLabel} <span className="text-blue-600">*</span></label>
                      <input type="text" value={customSupplierType} onChange={(e) => setCustomSupplierType(e.target.value)} placeholder={t.customSupplierPh} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-slate-900" />
                    </div>
                  )}

                  <div className="space-y-1 sm:col-span-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-xs font-bold text-slate-700">
                        {isAdventureReg
                          ? (lang === 'hi' ? 'मुख्य एडवेंचर एक्टिविटी चुनें' : 'Select Primary Adventure Activity')
                          : (isSupplier ? t.catSupplyLabel : t.catLabel)}{' '}
                        <span className="text-blue-600">*</span>
                      </label>
                      {((!isAdventureReg && categoriesError) || (isAdventureReg && adventureCategoriesError)) && (
                        <button
                          type="button"
                          onClick={loadDynamicFormSetup}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#007AFF] hover:underline"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>{lang === 'hi' ? 'पुनः प्रयास करें' : 'Retry'}</span>
                        </button>
                      )}
                    </div>
                    <select
                      value={category}
                      disabled={isAdventureReg ? adventureCategoriesLoading : categoriesLoading}
                      onChange={(e) => { setCategory(e.target.value); setSelectedSubcategoryIds([]); setCustomSubcategoryText(''); }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-900 bg-white focus:outline-none focus:border-slate-900 disabled:bg-slate-100"
                    >
                      <option value="">
                        {(isAdventureReg ? adventureCategoriesLoading : categoriesLoading)
                          ? (lang === 'hi' ? 'श्रेणियाँ लोड हो रही हैं...' : 'Loading categories...')
                          : (isAdventureReg
                              ? (lang === 'hi' ? '-- अपनी एडवेंचर श्रेणी चुनें --' : '-- Select Adventure Activity --')
                              : (isSupplier ? t.catSupplyPlaceholder : t.catPlaceholder))}
                      </option>
                      {(isAdventureReg
                        ? adventureCategories
                        : (() => {
                            const audienceFiltered = categories.filter((c) => {
                              const aud = (c.audience || 'ALL').toUpperCase();
                              if (aud === 'ALL') return true;
                              return isSupplier ? aud === 'SUPPLIER' : aud === 'CONTRACTOR';
                            });
                            const baseList = audienceFiltered.length > 0 ? audienceFiltered : categories;
                            return isSupplier
                              ? [...baseList].sort((a, b) => {
                                  const aPri = a.audience === 'SUPPLIER' ? -2 : a.name.toLowerCase().includes('material') ? -1 : 0;
                                  const bPri = b.audience === 'SUPPLIER' ? -2 : b.name.toLowerCase().includes('material') ? -1 : 0;
                                  return aPri - bPri;
                                })
                              : baseList;
                          })()
                      ).map((cat) => (
                        <option key={cat.id} value={cat.name}>{lang === 'hi' ? cat.hi || cat.name : cat.name}</option>
                      ))}
                      {formConfig.allowCustomCategory !== false && (
                        <option value="__OTHER__">{isSupplier ? t.otherSupplyCat : t.otherCat}</option>
                      )}
                    </select>
                    {!isAdventureReg && categoriesError && (
                      <p className="text-[11px] text-blue-600 font-medium">{categoriesError}</p>
                    )}
                    {isAdventureReg && adventureCategoriesError && (
                      <p className="text-[11px] text-blue-600 font-medium">{adventureCategoriesError}</p>
                    )}
                  </div>

                  {!isAdventureReg && (() => {
                    const activeCat = categories.find((c) => c.name === category);
                    const subs = activeCat?.subcategories || [];
                    if (category && category !== '__OTHER__' && subs.length > 0) {
                      return (
                        <div className="space-y-2 sm:col-span-2 p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/80">
                          <div className="flex items-center justify-between gap-2">
                            <label className="block text-xs font-bold text-slate-800">
                              {isSupplier
                                ? (lang === 'hi' ? 'मुख्य सामग्री / प्रोडक्ट चुनें (एक या अधिक)' : 'Materials / Products You Supply (Select One or More)')
                                : (lang === 'hi' ? 'विशिष्ट कार्य चुनें (एक या अधिक)' : 'Specialized Scopes (Select One or More)')}
                            </label>
                            {selectedSubcategoryIds.length > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold">
                                {selectedSubcategoryIds.length} Selected
                              </span>
                            )}
                          </div>

                          {formConfig.multiSelectSubcategories !== false ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {subs.map((sub) => {
                                const isPicked = selectedSubcategoryIds.includes(sub.id);
                                return (
                                  <button
                                    key={sub.id}
                                    type="button"
                                    onClick={() => toggleSubcategoryId(sub.id)}
                                    className={`px-3 py-2 rounded-xl border text-left text-xs font-semibold flex items-center justify-between gap-2 transition-all ${
                                      isPicked
                                        ? 'bg-blue-50/90 border-[#007AFF] text-slate-950 ring-1 ring-[#007AFF]'
                                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                                    }`}
                                  >
                                    <span className="truncate">{lang === 'hi' ? sub.nameHindi || sub.name : sub.name}</span>
                                    <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${isPicked ? 'bg-[#007AFF] border-[#007AFF] text-white' : 'border-slate-300 bg-white'}`}>
                                      {isPicked && <Check className="w-3 h-3" />}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <select
                              value={selectedSubcategoryIds[0] || ''}
                              onChange={(e) => setSelectedSubcategoryIds(e.target.value ? [e.target.value] : [])}
                              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-900 bg-white focus:outline-none focus:border-slate-900"
                            >
                              <option value="">{lang === 'hi' ? '-- सभी / सामान्य --' : '-- All / General --'}</option>
                              {subs.map((sub) => <option key={sub.id} value={sub.id}>{lang === 'hi' ? sub.nameHindi || sub.name : sub.name}</option>)}
                            </select>
                          )}

                          <input
                            type="text"
                            value={customSubcategoryText}
                            onChange={(e) => setCustomSubcategoryText(e.target.value)}
                            placeholder={lang === 'hi' ? 'इसके अलावा कोई अन्य विशिष्ट कार्य / सामग्री हो तो लिखें (वैकल्पिक)' : 'Any other specific scope / material under this category? (Optional)'}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:border-slate-900"
                          />
                        </div>
                      );
                    }
                    return null;
                  })()}

                  {category === '__OTHER__' && (
                    <div className="space-y-1 sm:col-span-2">
                      <label className="block text-xs font-bold text-slate-700">{isSupplier ? t.customSupplyLabel : t.customWorkLabel} <span className="text-blue-600">*</span></label>
                      <input type="text" value={customWorkType} onChange={(e) => setCustomWorkType(e.target.value)} placeholder={isAdventureReg ? (lang === 'hi' ? 'जैसे: बंजी जंपिंग, स्कीइंग, क्वाड बाइक' : 'e.g. Bungee Jumping, Skiing, ATV Rides') : (isSupplier ? t.customSupplyPh : t.customWorkPh)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-slate-900" />
                    </div>
                  )}

                  {isSupplier && (
                    <div className="space-y-1 sm:col-span-2">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <Package className="w-3.5 h-3.5 text-slate-400" />
                        <span>{t.supplierItemsLabel} <span className="text-slate-400 font-normal">{t.optional}</span></span>
                      </label>
                      <input type="text" value={supplierItems} onChange={(e) => setSupplierItems(e.target.value)} placeholder={t.supplierItemsPh} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-slate-900" />
                    </div>
                  )}

                  <div className={`space-y-1 ${!showTeamSizeField ? 'sm:col-span-2' : ''}`}>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700"><Clock className="w-3.5 h-3.5 text-slate-400" /><span>{isSupplier ? t.expSupplyLabel : t.expLabel} <span className="text-blue-600">*</span></span></label>
                    <select value={experienceYears} disabled={formConfigLoading} onChange={(e) => setExperienceYears(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-900 bg-white focus:outline-none focus:border-slate-900 disabled:bg-slate-100">
                      <option value="">{t.expPh}</option>
                      {activeExperienceOptions.map((exp) => <option key={exp.value} value={exp.value}>{lang === 'hi' ? exp.hi : exp.en}</option>)}
                    </select>
                  </div>

                  {showTeamSizeField && (
                    <div className="space-y-1">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700"><Users className="w-3.5 h-3.5 text-slate-400" /><span>{isAdventureReg ? (lang === 'hi' ? 'गाइड व स्टाफ की संख्या' : 'Guides & Crew Size') : t.teamLabel} <span className="text-blue-600">*</span></span></label>
                      <select value={teamSize} disabled={formConfigLoading} onChange={(e) => setTeamSize(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-900 bg-white focus:outline-none focus:border-slate-900 disabled:bg-slate-100">
                        <option value="">{t.teamPh}</option>
                        {activeTeamSizeOptions.map((opt) => <option key={opt.value} value={opt.value}>{lang === 'hi' ? opt.hi : opt.en}</option>)}
                      </select>
                    </div>
                  )}
                </div>

                {activeScaleOptions.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                      <Layers className="w-3.5 h-3.5 text-slate-400" />
                      <span>{isAdventureReg ? (lang === 'hi' ? 'आप किस तरह के ग्रुप संभाल सकते हैं?' : 'What group sizes & packages do you operate?') : (isSupplier ? t.scaleSupplyLabel : t.scaleLabel)} <span className="text-blue-600">*</span></span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {activeScaleOptions.map((sc) => {
                        const selected = projectScale.includes(sc.value);
                        return (
                          <button key={sc.value} type="button" onClick={() => toggleProjectScale(sc.value)} className={`p-2.5 sm:p-3 rounded-xl border text-left transition-all ${selected ? (isAdventureReg ? 'bg-teal-50/80 border-[#0F766E] ring-1 ring-[#0F766E]' : 'bg-blue-50/80 border-[#007AFF] ring-1 ring-[#007AFF]') : 'bg-slate-50/70 border-slate-200 hover:border-slate-400'}`}>
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-black text-slate-900">{lang === 'hi' ? sc.hi : sc.en}</span>
                              <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${selected ? (isAdventureReg ? 'bg-[#0F766E] border-[#0F766E] text-white' : 'bg-[#007AFF] border-[#007AFF] text-white') : 'border-slate-300 bg-white'}`}>{selected && <Check className="w-3 h-3" />}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="pt-2 flex flex-col-reverse sm:flex-row justify-between gap-2.5">
                  <button type="button" onClick={() => setStep(2)} className="px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-2"><ArrowLeft className="w-4 h-4" /><span>{t.back}</span></button>
                  <button type="button" onClick={() => validateAndNext(3)} className="px-6 py-3 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center justify-center gap-2"><span>{t.nextDocs}</span><ArrowRight className="w-4 h-4" /></button>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <div className="space-y-0.5">
                  <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#007AFF]">{t.t4Tag}</div>
                  <h2 className="text-base sm:text-xl font-black text-slate-950">{isSupplier ? t.t4SupplyTitle : t.t4Title}</h2>
                  <p className="text-xs text-slate-500">{isSupplier ? t.t4SupplySub : t.t4Sub}</p>
                </div>

                {formConfig.allowUploadLater !== false && (
                  <div onClick={() => setUploadLater(!uploadLater)} className={`p-3.5 sm:p-4 rounded-2xl border cursor-pointer transition-all ${uploadLater ? 'bg-amber-50/90 border-amber-300 ring-2 ring-amber-400' : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'}`}>
                    <div className="flex items-start gap-3">
                      <input type="checkbox" checked={uploadLater} onChange={(e) => setUploadLater(e.target.checked)} onClick={(e) => e.stopPropagation()} className="mt-0.5 w-4 h-4 accent-[#007AFF] rounded shrink-0 cursor-pointer" />
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2"><span className="text-xs sm:text-sm font-bold text-slate-900">{t.uploadLaterLabel}</span><span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">{t.uploadLaterBadge}</span></div>
                        <p className="text-[11px] sm:text-xs text-slate-600">{t.uploadLaterSub}</p>
                      </div>
                    </div>
                  </div>
                )}

                {formConfig.allowUploadLater !== false && uploadLater && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium flex items-center gap-2"><Clock className="w-4 h-4 text-amber-700 shrink-0" /><span>{t.uploadLaterBanner}</span></div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  {[
                    ['aadharFront', t.aadharFront, t.uploadFront, aadharFrontUrl, setAadharFrontUrl],
                    ['aadharBack', t.aadharBack, t.uploadBack, aadharBackUrl, setAadharBackUrl],
                  ].map(([fieldKey, label, uploadTxt, val, setter]) => (
                    <div key={fieldKey} className="p-2.5 sm:p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] sm:text-xs font-bold text-slate-800 truncate">{label} {(!uploadLater || formConfig.allowUploadLater === false) && <span className="text-blue-600">*</span>}</span>
                        {val && <button type="button" onClick={() => setter('')} className="text-blue-600 hover:text-blue-700 text-[10px] font-bold flex items-center gap-0.5 shrink-0"><Trash2 className="w-3 h-3" /></button>}
                      </div>
                      {val ? (
                        val.startsWith('data:application/pdf') ? (
                          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /><span>PDF Ready</span></div>
                        ) : (
                          <img src={val} alt={label} className="w-full h-24 sm:h-32 object-cover rounded-xl border border-slate-200" />
                        )
                      ) : (
                        <label className="flex flex-col items-center justify-center h-24 sm:h-32 rounded-xl border-2 border-dashed border-slate-300 hover:border-slate-500 bg-white cursor-pointer p-2 text-center">
                          <Upload className="w-5 h-5 text-slate-400 mb-1" />
                          <span className="text-[11px] font-bold text-slate-700">{uploadingField === fieldKey ? '...' : uploadTxt}</span>
                          <input type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => handleFileUpload(e, fieldKey)} />
                        </label>
                      )}
                    </div>
                  ))}
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3.5">
                  {formConfig.allowNoPan !== false && (
                    <label className="flex items-center gap-2.5 cursor-pointer select-none">
                      <input type="checkbox" checked={!hasPan} onChange={(e) => setHasPan(!e.target.checked)} className="w-4 h-4 accent-[#007AFF] rounded" />
                      <span className="text-xs font-bold text-slate-700">{t.noPanLabel}</span>
                    </label>
                  )}

                  {(formConfig.allowNoPan === false || hasPan) && (
                    <>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700"><CreditCard className="w-3.5 h-3.5 text-slate-400" /><span>{t.panNumber} {(!uploadLater || formConfig.allowUploadLater === false) && <span className="text-blue-600">*</span>}</span></label>
                          {pan.length > 0 && <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${PAN_REGEX.test(pan.trim().toUpperCase()) ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-700'}`}>{PAN_REGEX.test(pan.trim().toUpperCase()) ? 'Valid ✓' : 'ABCDE1234F'}</span>}
                        </div>
                        <input type="text" maxLength={10} value={pan} onChange={(e) => setPan(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="e.g. ABCDE1234F" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-mono text-xs sm:text-sm font-bold uppercase text-slate-900 focus:outline-none focus:border-slate-900" />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-800">{t.panPhoto} {(!uploadLater || formConfig.allowUploadLater === false) && <span className="text-blue-600">*</span>}</span>
                          {panCardUrl && <button type="button" onClick={() => setPanCardUrl('')} className="text-blue-600 hover:text-blue-700 text-[11px] font-bold flex items-center gap-1"><Trash2 className="w-3.5 h-3.5" /></button>}
                        </div>
                        {panCardUrl ? (
                          panCardUrl.startsWith('data:application/pdf') ? (
                            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600" /><span>PAN Card PDF Uploaded</span></div>
                          ) : (
                            <img src={panCardUrl} alt="PAN Card" className="w-full max-w-sm h-28 object-cover rounded-xl border border-slate-200" />
                          )
                        ) : (
                          <label className="flex flex-col items-center justify-center h-24 rounded-xl border-2 border-dashed border-slate-300 hover:border-slate-500 bg-white cursor-pointer p-3 text-center">
                            <Upload className="w-5 h-5 text-slate-400 mb-1" />
                            <span className="text-xs font-bold text-slate-700">{uploadingField === 'panCard' ? '...' : t.uploadPan}</span>
                            <input type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => handleFileUpload(e, 'panCard')} />
                          </label>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {(showGstinField || (!isAdventureReg && gstin.trim().length > 0)) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    {[
                      ['gstCertificate', `${t.gstCertLabel} ${gstin.trim() ? (!uploadLater ? '*' : '') : t.optional}`, t.uploadGstCert, gstCertificateUrl, setGstCertificateUrl],
                      ['bankCheque', `${t.bankChequeLabel} ${t.optional}`, t.uploadBankCheque, bankChequeUrl, setBankChequeUrl],
                    ].map(([fieldKey, label, uploadTxt, val, setter]) => (
                      <div key={fieldKey} className="p-2.5 sm:p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] sm:text-xs font-bold text-slate-800 truncate">{label}</span>
                          {val && <button type="button" onClick={() => setter('')} className="text-blue-600 hover:text-blue-700 text-[10px] font-bold flex items-center gap-0.5 shrink-0"><Trash2 className="w-3 h-3" /></button>}
                        </div>
                        {val ? (
                          val.startsWith('data:application/pdf') ? (
                            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /><span>PDF Ready</span></div>
                          ) : (
                            <img src={val} alt={label} className="w-full h-24 sm:h-32 object-cover rounded-xl border border-slate-200" />
                          )
                        ) : (
                          <label className="flex flex-col items-center justify-center h-24 sm:h-32 rounded-xl border-2 border-dashed border-slate-300 hover:border-slate-500 bg-white cursor-pointer p-2 text-center">
                            <Upload className="w-5 h-5 text-slate-400 mb-1" />
                            <span className="text-[11px] font-bold text-slate-700">{uploadingField === fieldKey ? '...' : uploadTxt}</span>
                            <input type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => handleFileUpload(e, fieldKey)} />
                          </label>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2 flex flex-col-reverse sm:flex-row justify-between gap-2.5">
                  <button type="button" onClick={() => setStep(3)} className="px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-2"><ArrowLeft className="w-4 h-4" /><span>{t.back}</span></button>
                  <button type="button" onClick={() => validateAndNext(4)} className="px-6 py-3 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center justify-center gap-2"><span>{t.nextPreview}</span><ArrowRight className="w-4 h-4" /></button>
                </div>
              </div>
            )}

            {step === 5 && (
              <div className="space-y-4">
                <div className="space-y-0.5">
                  <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#007AFF]">{t.t5Tag}</div>
                  <h2 className="text-base sm:text-xl font-black text-slate-950">{t.t5Title}</h2>
                  <p className="text-xs text-slate-500">{t.t5Sub}</p>
                </div>

                <div className="space-y-2.5">
                  <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{t.mobileLabel}</div>
                      <div className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2 mt-0.5">
                        <span>+91 {phone}</span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">OTP ✓</span>
                      </div>
                    </div>
                    <button type="button" onClick={() => setStep(1)} className="text-xs font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1"><Edit3 className="w-3.5 h-3.5" /><span>{t.edit}</span></button>
                  </div>

                  <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{t.tabs[1]}</div>
                      <button type="button" onClick={() => setStep(2)} className="text-xs font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1"><Edit3 className="w-3.5 h-3.5" /><span>{t.edit}</span></button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                      <div className="sm:col-span-2">
                        <span className="text-slate-400">{t.vendorType}:</span>{' '}
                        <span className="font-bold text-slate-900">
                          {(() => {
                            const vt = formConfig.vendorTypes.find((o) => o.value === entityType);
                            return vt ? (lang === 'hi' ? vt.hi : vt.en) : entityType;
                          })()}
                        </span>
                      </div>
                      <div><span className="text-slate-400">{t.fullName}:</span> <span className="font-bold text-slate-900">{contactName}</span></div>
                      {showFirmNameField && companyName && (
                        <div><span className="text-slate-400">{isSupplier ? t.supplierFirmName : t.firmName}:</span> <span className="font-bold text-slate-900">{companyName}</span></div>
                      )}
                      {gstin.trim() && (
                        <div><span className="text-slate-400">GSTIN:</span> <span className="font-mono font-bold text-slate-900">{gstin.trim().toUpperCase()}</span></div>
                      )}
                      <div className="sm:col-span-2 flex items-start gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                        <span className="font-semibold text-slate-800">{address}, {district}, {stateName} — {pincode}</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{isSupplier ? (lang === 'hi' ? 'सप्लाई जानकारी' : 'Supply Details') : t.tabs[2]}</div>
                      <button type="button" onClick={() => setStep(3)} className="text-xs font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1"><Edit3 className="w-3.5 h-3.5" /><span>{t.edit}</span></button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                      {isSupplier && supplierType && (
                        <div className="sm:col-span-2"><span className="text-slate-400">Supplier Type:</span> <span className="font-bold text-slate-900">{supplierType === '__OTHER_SUPPLIER__' ? customSupplierType : supplierType}</span></div>
                      )}
                      <div><span className="text-slate-400">{isSupplier ? 'Supply:' : 'Work:'}</span> <span className="font-bold text-slate-900">{category === '__OTHER__' ? customWorkType : category}</span></div>
                      {(selectedSubcategoryIds.length > 0 || customSubcategoryText.trim()) && (
                        <div className="sm:col-span-2">
                          <span className="text-slate-400">{lang === 'hi' ? 'विशिष्ट श्रेणी / सामग्री:' : 'Specializations / Materials:'}</span>{' '}
                          <span className="font-bold text-slate-900">
                            {[
                              ...selectedSubcategoryIds.map((id) => {
                                const catObj = categories.find((c) => c.name === category);
                                const subObj = catObj?.subcategories?.find((s) => s.id === id);
                                return subObj ? (lang === 'hi' ? subObj.nameHindi || subObj.name : subObj.name) : id;
                              }),
                              ...(customSubcategoryText.trim() ? [customSubcategoryText.trim()] : []),
                            ].join(', ')}
                          </span>
                        </div>
                      )}
                      <div><span className="text-slate-400">Exp:</span> <span className="font-bold text-slate-900">{experienceYears}</span></div>
                      {showTeamSizeField && <div><span className="text-slate-400">Team:</span> <span className="font-bold text-slate-900">{teamSize}</span></div>}
                      {projectScale.length > 0 && <div><span className="text-slate-400">Scale:</span> <span className="font-bold text-slate-900">{projectScale.join(', ')}</span></div>}
                      {isSupplier && supplierItems.trim() && (
                        <div className="sm:col-span-2"><span className="text-slate-400">Items/Brands:</span> <span className="font-bold text-slate-900">{supplierItems}</span></div>
                      )}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{t.tabs[3]} (PAN: {hasPan && pan.trim() ? pan.trim() : 'Not Provided'})</div>
                      <button type="button" onClick={() => setStep(4)} className="text-xs font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1"><Edit3 className="w-3.5 h-3.5" /><span>{t.edit}</span></button>
                    </div>
                    <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                      {uploadLater && !aadharFrontUrl && !aadharBackUrl ? (
                        <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 flex items-center gap-1"><Clock className="w-3.5 h-3.5" /><span>{t.uploadLaterBadge}</span></span>
                      ) : (
                        <>
                          <span className={`px-2.5 py-1 rounded-lg ${aadharFrontUrl ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{t.aadharFront} {aadharFrontUrl ? '✓' : 'Pending'}</span>
                          <span className={`px-2.5 py-1 rounded-lg ${aadharBackUrl ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{t.aadharBack} {aadharBackUrl ? '✓' : 'Pending'}</span>
                        </>
                      )}
                      <span className={`px-2.5 py-1 rounded-lg ${!hasPan ? 'bg-slate-100 text-slate-700' : panCardUrl ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                        {!hasPan ? 'PAN Skipped' : panCardUrl ? 'PAN Card ✓' : 'PAN Pending'}
                      </span>
                    </div>
                  </div>
                </div>

                <label className="p-3.5 rounded-2xl border border-slate-200 bg-amber-50/60 flex items-start gap-3 cursor-pointer">
                  <input type="checkbox" checked={termsAgreed} onChange={(e) => setTermsAgreed(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#007AFF] rounded shrink-0" />
                  <span className="text-xs text-slate-700 leading-relaxed"><strong>{t.consentPrefix}</strong> {t.consentText}</span>
                </label>

                <div className="pt-2 flex flex-col-reverse sm:flex-row justify-between gap-2.5">
                  <button type="button" onClick={() => setStep(4)} className="px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-2"><ArrowLeft className="w-4 h-4" /><span>{t.back}</span></button>
                  <button type="button" onClick={handleSubmit} disabled={submitting || !termsAgreed} className={`px-7 py-3 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50 ${isAdventureReg ? 'bg-[#0F766E] hover:bg-[#0D9488]' : 'bg-[#007AFF] hover:bg-[#005DC5]'}`}>
                    <Lock className="w-3.5 h-3.5" /><span>{submitting ? t.submitting : t.submitBtn}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
      </div>
    </div>
  );
}
