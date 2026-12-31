const today = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Kolkata'});
function validDeadline(date, now = new Date()) {
  if (date == null || date === '') return true;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today.format(now)) return false;
  const day = new Date(date + 'T00:00:00Z');
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0,10) === date;
}

async function startAward(db, vendorId, id) {
  if (!vendorId || !id) return false;
  const owned = { assignedVendorId: vendorId, status: 'VENDOR_ASSIGNED' };
  const result = await db.rFQ.updateMany({
    where: {
      id, vendorId, status: 'ACCEPTED', workStartedAt: null,
      OR: [{materialRequirement: {is: owned}}, {laborRequirement: {is: owned}}]
    },
    data: { workStartedAt: new Date() }
  });
  return result.count === 1;
}
module.exports = {validDeadline, startAward};
