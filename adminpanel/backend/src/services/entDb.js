const prisma = require('../prisma');

// DB persistence for Entertainment/Adventures.
// Replaces the JSON-file storage (ent_experiences.json etc.) while keeping
// the exact object shapes the routes/handlers already work with: typed
// columns hold known fields, anything else round-trips through `data`.

function parseDate(value) {
  if (!value) return undefined;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function strArray(value) {
  return Array.isArray(value) ? value.map((v) => String(v)) : [];
}

function plainObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function extrasOf(item, typedKeys) {
  const out = {};
  for (const [key, value] of Object.entries(item || {})) {
    if (!typedKeys.has(key)) out[key] = value;
  }
  return out;
}

// ---------------------------------------------------------------- categories
const CATEGORY_KEYS = new Set([
  'id', 'name', 'slug', 'tagline', 'icon', 'color', 'imageUrl',
  'displayOrder', 'isActive', 'createdAt', 'updatedAt',
]);

function toDbCategory(item) {
  return {
    id: item.id,
    name: item.name || '',
    slug: item.slug || '',
    tagline: item.tagline || '',
    icon: item.icon || '',
    color: item.color || '',
    imageUrl: item.imageUrl || '',
    displayOrder: Number(item.displayOrder) || 0,
    isActive: item.isActive !== false,
    data: extrasOf(item, CATEGORY_KEYS),
    _createdAt: parseDate(item.createdAt),
    _updatedAt: parseDate(item.updatedAt),
  };
}

function serializeCategory(row) {
  return {
    ...plainObject(row.data),
    id: row.id,
    name: row.name,
    slug: row.slug,
    tagline: row.tagline,
    icon: row.icon,
    color: row.color,
    imageUrl: row.imageUrl,
    displayOrder: row.displayOrder,
    isActive: row.isActive,
    createdAt: row.createdAt ? row.createdAt.toISOString() : undefined,
    updatedAt: row.updatedAt ? row.updatedAt.toISOString() : undefined,
  };
}

async function loadCategories() {
  const rows = await prisma.entCategory.findMany({
    orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
  });
  return rows.map(serializeCategory);
}

async function saveCategories(categories) {
  const list = Array.isArray(categories) ? categories : [];
  await prisma.$transaction(async (tx) => {
    const ids = list.map((c) => c.id).filter(Boolean);
    await tx.entCategory.deleteMany({ where: { id: { notIn: ids } } });
    for (const item of list) {
      const { _createdAt, _updatedAt, ...data } = toDbCategory(item);
      await tx.entCategory.upsert({
        where: { id: data.id },
        create: { ...data, ...(_createdAt ? { createdAt: _createdAt } : {}) },
        update: { ...data, ...(_updatedAt ? { updatedAt: _updatedAt } : {}) },
      });
    }
  });
}

// ---------------------------------------------------------------- experiences
const EXPERIENCE_KEYS = new Set([
  'id', 'title', 'tagline', 'city', 'cityId', 'locationDetails', 'categoryId',
  'category', 'rating', 'reviewsCount', 'startingPrice', 'originalPrice',
  'discountBadge', 'duration', 'groupSize', 'minAge', 'difficulty', 'imageUrl',
  'gallery', 'inclusions', 'safetyGuidelines', 'slots', 'reportingPoint',
  'vendorId', 'vendorName', 'vendorBusiness', 'vendorPhone', 'isFeatured',
  'isActive', 'createdAt', 'updatedAt',
]);

function toDbExperience(item) {
  return {
    id: item.id,
    title: item.title || '',
    tagline: item.tagline || '',
    city: item.city || '',
    cityId: item.cityId || null,
    locationDetails: item.locationDetails || '',
    categoryId: item.categoryId || null,
    category: item.category || '',
    rating: Number(item.rating) || 0,
    reviewsCount: Number(item.reviewsCount) || 0,
    startingPrice: Number(item.startingPrice) || 0,
    originalPrice: item.originalPrice == null ? null : Number(item.originalPrice),
    discountBadge: item.discountBadge || '',
    duration: item.duration || '',
    groupSize: item.groupSize || '',
    minAge: item.minAge == null ? null : Number(item.minAge),
    difficulty: item.difficulty || '',
    imageUrl: item.imageUrl || '',
    gallery: strArray(item.gallery),
    inclusions: strArray(item.inclusions),
    safetyGuidelines: strArray(item.safetyGuidelines),
    slots: strArray(item.slots),
    reportingPoint: item.reportingPoint || '',
    vendorId: item.vendorId || null,
    vendorName: item.vendorName || '',
    vendorBusiness: item.vendorBusiness || '',
    vendorPhone: item.vendorPhone || '',
    isFeatured: !!item.isFeatured,
    isActive: item.isActive !== false,
    data: extrasOf(item, EXPERIENCE_KEYS),
    _createdAt: parseDate(item.createdAt),
    _updatedAt: parseDate(item.updatedAt),
  };
}

function serializeExperience(row) {
  return {
    ...plainObject(row.data),
    id: row.id,
    title: row.title,
    tagline: row.tagline,
    city: row.city,
    cityId: row.cityId,
    locationDetails: row.locationDetails,
    categoryId: row.categoryId,
    category: row.category,
    rating: row.rating,
    reviewsCount: row.reviewsCount,
    startingPrice: row.startingPrice,
    originalPrice: row.originalPrice,
    discountBadge: row.discountBadge,
    duration: row.duration,
    groupSize: row.groupSize,
    minAge: row.minAge,
    difficulty: row.difficulty,
    imageUrl: row.imageUrl,
    gallery: row.gallery || [],
    inclusions: row.inclusions || [],
    safetyGuidelines: row.safetyGuidelines || [],
    slots: row.slots || [],
    reportingPoint: row.reportingPoint,
    vendorId: row.vendorId,
    vendorName: row.vendorName,
    vendorBusiness: row.vendorBusiness,
    vendorPhone: row.vendorPhone,
    isFeatured: row.isFeatured,
    isActive: row.isActive,
    createdAt: row.createdAt ? row.createdAt.toISOString() : undefined,
    updatedAt: row.updatedAt ? row.updatedAt.toISOString() : undefined,
  };
}

// Experiences may reference a categoryId that has no category row yet
// (e.g. admin typed a free-text category name). Create a stub category so
// the FK stays valid instead of failing the whole save.
async function ensureCategoriesForExperiences(tx, items) {
  const referenced = new Map();
  for (const item of items) {
    if (item.categoryId && !referenced.has(item.categoryId)) {
      referenced.set(item.categoryId, item.category || '');
    }
  }
  if (!referenced.size) return;
  const existing = await tx.entCategory.findMany({
    where: { id: { in: [...referenced.keys()] } },
    select: { id: true, slug: true },
  });
  const existingIds = new Set(existing.map((c) => c.id));
  const usedSlugs = new Set(existing.map((c) => c.slug));
  for (const [id, name] of referenced) {
    if (existingIds.has(id)) continue;
    let slug =
      String(id).replace(/^cat_/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-') ||
      'category';
    if (usedSlugs.has(slug)) slug = `${slug}-${id}`;
    usedSlugs.add(slug);
    await tx.entCategory.create({
      data: { id, name: name || slug, slug },
    });
  }
}

async function loadEntItems() {
  const rows = await prisma.entExperience.findMany({
    orderBy: { createdAt: 'desc' },
  });
  const items = rows.map(serializeExperience);

  // Ensure every experience is formally linked to categoryId and category
  // (same auto-linking the JSON loader performed).
  const categories = await loadCategories();
  let updated = false;
  items.forEach((item) => {
    if (!item.categoryId && item.category) {
      const found = categories.find(
        (c) => c.name.toLowerCase() === item.category.toLowerCase()
      );
      if (found) {
        item.categoryId = found.id;
        updated = true;
      }
    } else if (item.categoryId && !item.category) {
      const found = categories.find(
        (c) => c.id === item.categoryId || c.slug === item.categoryId
      );
      if (found) {
        item.category = found.name;
        updated = true;
      }
    }
  });
  if (updated) {
    await saveEntItems(items);
  }
  return items;
}

async function saveEntItems(items) {
  const list = Array.isArray(items) ? items : [];
  await prisma.$transaction(async (tx) => {
    await ensureCategoriesForExperiences(tx, list);
    const cityRows = await tx.city.findMany({ select: { id: true } });
    const cityIds = new Set(cityRows.map((c) => c.id));

    const ids = list.map((i) => i.id).filter(Boolean);
    await tx.entExperience.deleteMany({ where: { id: { notIn: ids } } });
    for (const item of list) {
      const { _createdAt, _updatedAt, ...data } = toDbExperience(item);
      // Respect the City FK: unknown/empty cityIds are stored as null.
      if (data.cityId && !cityIds.has(data.cityId)) data.cityId = null;
      await tx.entExperience.upsert({
        where: { id: data.id },
        create: { ...data, ...(_createdAt ? { createdAt: _createdAt } : {}) },
        update: { ...data, ...(_updatedAt ? { updatedAt: _updatedAt } : {}) },
      });
    }
  });
}

// ---------------------------------------------------------------- bookings
const BOOKING_KEYS = new Set([
  'id', 'bookingCode', 'entId', 'experienceId', 'experienceTitle', 'title',
  'city', 'cityId', 'category', 'imageUrl', 'reportingPoint', 'vendorId',
  'vendorName', 'vendorBusiness', 'vendorPhone', 'userId', 'travelerName',
  'travelerPhone', 'travelDate', 'timeSlot', 'guestsCount', 'unitPrice',
  'baseAmount', 'taxGST', 'totalAmount', 'currency', 'notes',
  'razorpayPaymentId', 'razorpayOrderId', 'status', 'paymentStatus',
  'cancelReason', 'refundStatus', 'cancelledAt', 'createdAt', 'updatedAt',
]);

function toDbBooking(item) {
  return {
    id: item.id,
    bookingCode: item.bookingCode || item.id,
    entId: item.entId || item.experienceId || null,
    experienceTitle: item.experienceTitle || item.title || '',
    title: item.title || item.experienceTitle || '',
    city: item.city || '',
    cityId: item.cityId || null,
    category: item.category || '',
    imageUrl: item.imageUrl || '',
    reportingPoint: item.reportingPoint || '',
    vendorId: item.vendorId || '',
    vendorName: item.vendorName || '',
    vendorBusiness: item.vendorBusiness || '',
    vendorPhone: item.vendorPhone || '',
    userId: String(item.userId || ''),
    travelerName: String(item.travelerName || ''),
    travelerPhone: String(item.travelerPhone || ''),
    travelDate: String(item.travelDate || ''),
    timeSlot: String(item.timeSlot || ''),
    guestsCount: Number(item.guestsCount) || 1,
    unitPrice: Number(item.unitPrice) || 0,
    baseAmount: Number(item.baseAmount) || 0,
    taxGST: Number(item.taxGST) || 0,
    totalAmount: Number(item.totalAmount) || 0,
    currency: item.currency || 'INR',
    notes: item.notes || '',
    razorpayPaymentId: item.razorpayPaymentId || null,
    razorpayOrderId: item.razorpayOrderId || null,
    status: item.status || 'CONFIRMED',
    paymentStatus: item.paymentStatus || 'PAID',
    cancelReason: item.cancelReason || null,
    refundStatus: item.refundStatus || null,
    cancelledAt: parseDate(item.cancelledAt) || null,
    data: extrasOf(item, BOOKING_KEYS),
    _createdAt: parseDate(item.createdAt),
    _updatedAt: parseDate(item.updatedAt),
  };
}

function serializeBooking(row) {
  return {
    ...plainObject(row.data),
    id: row.id,
    bookingCode: row.bookingCode,
    entId: row.entId,
    experienceId: row.entId,
    experienceTitle: row.experienceTitle,
    title: row.title,
    city: row.city,
    cityId: row.cityId,
    category: row.category,
    imageUrl: row.imageUrl,
    reportingPoint: row.reportingPoint,
    vendorId: row.vendorId,
    vendorName: row.vendorName,
    vendorBusiness: row.vendorBusiness,
    vendorPhone: row.vendorPhone,
    userId: row.userId,
    travelerName: row.travelerName,
    travelerPhone: row.travelerPhone,
    travelDate: row.travelDate,
    timeSlot: row.timeSlot,
    guestsCount: row.guestsCount,
    unitPrice: row.unitPrice,
    baseAmount: row.baseAmount,
    taxGST: row.taxGST,
    totalAmount: row.totalAmount,
    currency: row.currency,
    notes: row.notes,
    razorpayPaymentId: row.razorpayPaymentId,
    razorpayOrderId: row.razorpayOrderId,
    status: row.status,
    paymentStatus: row.paymentStatus,
    cancelReason: row.cancelReason,
    refundStatus: row.refundStatus,
    cancelledAt: row.cancelledAt ? row.cancelledAt.toISOString() : null,
    createdAt: row.createdAt ? row.createdAt.toISOString() : undefined,
    updatedAt: row.updatedAt ? row.updatedAt.toISOString() : undefined,
  };
}

async function loadBookings() {
  const rows = await prisma.entBooking.findMany({
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(serializeBooking);
}

async function saveBookings(bookings) {
  const list = Array.isArray(bookings) ? bookings : [];
  await prisma.$transaction(async (tx) => {
    const cityRows = await tx.city.findMany({ select: { id: true } });
    const cityIds = new Set(cityRows.map((c) => c.id));
    const expRows = await tx.entExperience.findMany({ select: { id: true } });
    const expIds = new Set(expRows.map((e) => e.id));

    const ids = list.map((b) => b.id).filter(Boolean);
    await tx.entBooking.deleteMany({ where: { id: { notIn: ids } } });
    for (const item of list) {
      const { _createdAt, _updatedAt, ...data } = toDbBooking(item);
      if (data.cityId && !cityIds.has(data.cityId)) data.cityId = null;
      if (data.entId && !expIds.has(data.entId)) data.entId = null;
      await tx.entBooking.upsert({
        where: { id: data.id },
        create: { ...data, ...(_createdAt ? { createdAt: _createdAt } : {}) },
        update: { ...data, ...(_updatedAt ? { updatedAt: _updatedAt } : {}) },
      });
    }
  });
}

// ---------------------------------------------------------------- reviews
function serializeReview(row) {
  return {
    id: row.id,
    entId: row.entId,
    experienceId: row.entId,
    userName: row.userName,
    rating: row.rating,
    comment: row.comment,
    createdAt: row.createdAt ? row.createdAt.toISOString() : undefined,
  };
}

async function loadReviews() {
  const rows = await prisma.entReview.findMany({
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(serializeReview);
}

async function saveReviews(reviews) {
  const list = Array.isArray(reviews) ? reviews : [];
  await prisma.$transaction(async (tx) => {
    const ids = list.map((r) => r.id).filter(Boolean);
    await tx.entReview.deleteMany({ where: { id: { notIn: ids } } });
    for (const item of list) {
      const entId = item.entId || item.experienceId;
      if (!entId) continue;
      const createdAt = parseDate(item.createdAt);
      await tx.entReview.upsert({
        where: { id: item.id },
        create: {
          id: item.id,
          entId,
          userName: item.userName || '',
          rating: Number(item.rating) || 0,
          comment: item.comment || '',
          ...(createdAt ? { createdAt } : {}),
        },
        update: {
          entId,
          userName: item.userName || '',
          rating: Number(item.rating) || 0,
          comment: item.comment || '',
        },
      });
    }
  });
}

module.exports = {
  loadCategories,
  saveCategories,
  loadEntItems,
  saveEntItems,
  loadBookings,
  saveBookings,
  loadReviews,
  saveReviews,
};
