/**
 * The single source of truth for what a sub-service costs.
 *
 * The customer is quoted one figure and charged another whenever this rule
 * exists in more than one place, so every paid flow reads it from here.
 */

/**
 * The payable amount for a sub-service: the visiting charge plus every
 * charge that is not free.
 *
 * The visiting charge falls back to 199 when the record has no usable value,
 * and the charge list is read from the same keys the admin panel writes, so
 * the app, the order and the booking always agree.
 */
function computeSubServiceAmount(subService) {
  if (!subService) return 0;

  let base = parseFloat(subService.visitingCharge || 199.0);
  if (isNaN(base) || base < 0) base = 199.0;

  let extra = 0;
  if (subService.requiredFields) {
    try {
      const rf =
        typeof subService.requiredFields === 'string'
          ? JSON.parse(subService.requiredFields)
          : subService.requiredFields;
      const charges =
        rf.charges ||
        rf.additionalCharges ||
        (Array.isArray(rf)
          ? rf.filter(
              (f) =>
                f.fieldType === 'charge' ||
                f.fieldType === 'fee' ||
                f.isCharge === true
            )
          : []);
      if (Array.isArray(charges)) {
        for (const c of charges) {
          const amt = parseFloat(c.amount || 0);
          if (!isNaN(amt) && !c.isFree) extra += amt;
        }
      }
    } catch (_) {}
  }

  return base + extra;
}

module.exports = { computeSubServiceAmount };
