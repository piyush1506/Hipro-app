// A legacy boolean is authoritative only for profiles without an explicit decision.
export function verificationCode(vendor) {
  return String(vendor?.empanelmentStatus || '').trim().toUpperCase() ||
    (vendor?.documentsVerified === true ? 'APPROVED' : 'PENDING_VERIFICATION');
}

export function canAccessVendorWork(vendor) {
  return verificationCode(vendor) === 'APPROVED' &&
    !['inactive', 'blocked', 'suspended'].includes(String(vendor?.status || '').trim().toLowerCase());
}
