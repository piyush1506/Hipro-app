// Build the same work list for the authenticated vendor and admin detail page.
async function listVendorJobs(db, vendorId) {
  if (!vendorId) throw new Error('Vendor identity required');
  const contact = {select:{name:true, phone:true, isActive:true, role:{select:{name:true}}}};
  const [requests, orders, awards, directBookings] = await Promise.all([
    db.serviceRequest.findMany({
      where: { vendorId },
      select: {
        id: true, requestNumber: true, status: true, servicecode: true,
        preferredDate: true, issueDescription: true, addressline: true, location: true, assignedQuotePrice: true,
        created_at: true, updated_at: true, service: { select: { name: true } },
        subService: { select: { titleEn: true } },
        user: { select: { name: true, phoneNumber: true } },
      },
    }),
    db.vendorRequirementDispatch.findMany({
      where: { vendorId, status: { in: ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED'] } },
      orderBy: { updatedAt: 'desc' },
    }),
    db.rFQ.findMany({
      where: { vendorId, status: 'ACCEPTED' },
      include: { materialRequirement: true, laborRequirement: true, purchaser: contact, sentBy: contact },
    }),
    db.directBooking?.findMany
      ? db.directBooking.findMany({
          where: { technicianId: vendorId, status: { not: 'CANCELLED' } },
          select: {
            id: true, bookingNumber: true, status: true, serviceName: true, subServiceName: true,
            subServiceDesc: true, customerName: true, customerPhone: true, customerAddress: true,
            city: true, landmark: true, pincode: true, latitude: true, longitude: true, scheduledDate: true, scheduledSlot: true,
            totalAmount: true, onlinePaidAmount: true, notes: true, assignedAt: true,
            created_at: true, updated_at: true,
          },
        })
      : Promise.resolve([]),
  ]);
  const linked = new Map(requests.map(r => [r.id, {
    id: r.id, requestNumber: r.requestNumber, status: r.status,
    serviceName: r.subService?.titleEn || r.service?.name || r.servicecode,
    preferredDate: r.preferredDate, scope: r.issueDescription, customerName: r.user?.name, customerPhone: r.user?.phoneNumber,
    addressline: r.addressline || r.location, quotePrice: r.assignedQuotePrice,
    createdAt: r.created_at, updatedAt: r.updated_at,
  }]));
  const jobs = orders.map(d => {
    const request = linked.get(d.serviceRequestId);
    if (request) linked.delete(d.serviceRequestId);
    return {
      ...request, id: 'dispatch-' + d.id, dispatchId: d.id, workStartedAt: d.workStartedAt, workDueDate: d.targetDate?.toISOString().slice(0,10), requestNumber: d.dispatchNumber,
      serviceName: d.title, scope: d.scopeOfWork, status: d.status,
      preferredDate: d.targetDate?.toISOString().slice(0, 10) || request?.preferredDate, projectName: d.projectName, addressline: d.location || request?.addressline || d.city,
      quotePrice: request?.quotePrice ?? d.budgetAmount, budgetOnly: request?.quotePrice == null,
      createdAt: d.createdAt, updatedAt: d.updatedAt,
    };
  });
  jobs.push(...linked.values());
  for (const b of directBookings) {
    jobs.push({
      id: 'booking-' + b.id,
      bookingId: b.id,
      type: 'DIRECT_BOOKING',
      requestNumber: b.bookingNumber,
      status: b.status,
      serviceName: b.subServiceName || b.serviceName,
      scope: [b.serviceName, b.scheduledSlot, b.subServiceDesc, b.notes].filter(Boolean).join(' • '),
      customerName: b.customerName,
      customerPhone: b.customerPhone,
      addressline: [b.customerAddress, b.landmark, b.city, b.pincode].filter(Boolean).join(', '),
      latitude: b.latitude ?? null,
      longitude: b.longitude ?? null,
      preferredDate: b.scheduledDate,
      preferredTime: b.scheduledSlot,
      quotePrice: b.totalAmount ?? b.onlinePaidAmount ?? 0,
      createdAt: b.assignedAt || b.created_at,
      updatedAt: b.updated_at || b.assignedAt || b.created_at,
    });
  }
  for (const award of awards) {
    const req = award.materialRequirement || award.laborRequirement;
    if (req?.assignedVendorId !== vendorId || req.status === 'CANCELLED') continue;
    const buyer = award.purchaser || award.sentBy;
    const showBuyer = buyer?.isActive && buyer.role?.name === 'PURCHASE_PERSON';
    jobs.push({
      id: 'rfq-' + award.id, requestNumber: award.rfqNumber, awardId: award.id,
      purchaserName: showBuyer ? buyer.name : null, purchaserPhone: showBuyer ? buyer.phone : null,
      workDueDate: award.workDueDate, workStartedAt: award.workStartedAt,
      status: req.status === 'VENDOR_ASSIGNED' && award.workStartedAt ? 'IN_PROGRESS' :
        ['DELIVERED','COMPLETED'].includes(req.status) ? 'COMPLETED' : req.status,
      ...(award.materialRequirement
        ? { quantity: req.quantity, unit: req.unit }
        : { numberOfWorkers: req.numberOfWorkers, durationDays: req.durationDays }),
      serviceName: req.materialName || req.laborType, scope: req.specification || req.description,
      quotePrice: req.assignedPrice ?? award.quotedPrice, createdAt: req.assignedAt || award.sentAt,
      updatedAt: req.updatedAt || award.updatedAt,
    });
  }
  return jobs.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

module.exports = { listVendorJobs };