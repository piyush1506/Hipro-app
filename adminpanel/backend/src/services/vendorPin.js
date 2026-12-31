const closed = new Set(['COMPLETED','CANCELLED','REJECTED','DELIVERED','CLOSED','REFUNDED','EXPIRED']);
function hasPin(row) {
  return Number.isFinite(row?.latitude) && Math.abs(row.latitude) <= 90 &&
    Number.isFinite(row.longitude) && Math.abs(row.longitude) <= 180;
}
function canShare(row) {
  return hasPin(row) && !!row.status && !closed.has(row.status);
}
function jobPin(row, jobId, status, requestedId) {
  if (!row?.shareVendorPin || !canShare(row) || !status || closed.has(status)) return {};
  return {
    sitePinAvailable: true,
    ...(requestedId === jobId ? {sitePin: {lat:row.latitude, lng:row.longitude}} : {})
  };
}

// Booking/request payloads and nested lead data must not bypass the job-specific pin endpoint.
function withoutCoordinates(data) {
  if (Array.isArray(data)) return data.map(withoutCoordinates);
  if (!data || typeof data !== 'object' || Object.getPrototypeOf(data) !== Object.prototype) return data;
  return Object.fromEntries(Object.entries(data)
    .filter(([key]) => !['latitude','longitude','shareVendorPin'].includes(key))
    .map(([key,value]) => [key, withoutCoordinates(value)]));
}
function vendorPrivacy(req,res,next) {
  const send = res.json.bind(res);
  res.json = data => {
    if (req.user?.role !== 'VENDOR') return send(data);
    res.set('Cache-Control','private, no-store');
    return send(withoutCoordinates(data));
  };
  next();
}
module.exports = {hasPin, canShare, jobPin, vendorPrivacy, withoutCoordinates};
