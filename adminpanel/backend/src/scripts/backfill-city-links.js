/**
 * Backfills City links that pre-date the city-scoped backend.
 *
 * - Service / SubService: canonicalise the cities[] array against the City master
 * - Vendor: resolve the free-text city to the City master and persist the FK
 * - DirectBooking: resolve the stored city name to the City master and persist the FK
 * - ServiceRequest: canonicalise the stored city name
 *
 * Safe to re-run: every step is a no-op when the value is already canonical.
 */
const prisma = require('../prisma');

// City values that were stored corrupted and cannot be resolved by name.
const CITY_ALIASES = {
  '1efd': 'Bhilwara',
};

const clean = (v) => (v === null || v === undefined ? '' : String(v).trim().replace(/\s+/g, ' '));

async function loadCities() {
  const rows = await prisma.city.findMany({ select: { id: true, name: true } });
  const byLower = new Map(rows.map((c) => [c.name.toLowerCase(), c]));
  return { rows, byLower };
}

async function main() {
  const { rows: cityRows, byLower } = await loadCities();
  const report = {
    services: { updated: 0, unknownCities: [] },
    subServices: { updated: 0, unknownCities: [] },
    vendors: { updated: 0, unresolved: [] },
    directBookings: { updated: 0, unresolved: [] },
    serviceRequests: { updated: 0, unresolved: [] },
  };

  const resolveName = (raw) => {
    const value = clean(raw);
    if (!value) return { city: null, label: '' };
    const alias = CITY_ALIASES[value.toLowerCase()];
    const lookup = alias || value;
    const match = byLower.get(lookup.toLowerCase());
    if (!match) return { city: null, label: lookup };
    return { city: match, label: match.name };
  };

  const canonicalizeList = async (list, bucket) => {
    const out = [];
    for (const raw of Array.isArray(list) ? list : []) {
      const { city, label } = resolveName(raw);
      if (!city) {
        if (label) bucket.unknownCities.push(label);
        if (!out.includes(clean(raw))) out.push(clean(raw));
        continue;
      }
      if (!out.includes(city.name)) out.push(city.name);
    }
    return out;
  };

  const services = await prisma.service.findMany({ select: { id: true, name: true, cities: true } });
  for (const s of services) {
    const canonical = await canonicalizeList(s.cities, report.services);
    if (canonical.join('|') !== (s.cities || []).join('|')) {
      await prisma.service.update({ where: { id: s.id }, data: { cities: canonical } });
      report.services.updated += 1;
    }
  }

  const subServices = await prisma.subService.findMany({ select: { id: true, titleEn: true, cities: true } });
  for (const s of subServices) {
    const canonical = await canonicalizeList(s.cities, report.subServices);
    if (canonical.join('|') !== (s.cities || []).join('|')) {
      await prisma.subService.update({ where: { id: s.id }, data: { cities: canonical } });
      report.subServices.updated += 1;
    }
  }

  const vendors = await prisma.vendor.findMany({ select: { id: true, name: true, city: true, cityId: true } });
  for (const v of vendors) {
    if (v.cityId) continue;
    const { city, label } = resolveName(v.city);
    if (!city) {
      report.vendors.unresolved.push({ id: v.id, name: v.name, city: v.city });
      continue;
    }
    await prisma.vendor.update({
      where: { id: v.id },
      data: { cityId: city.id, city: city.name },
    });
    report.vendors.updated += 1;
  }

  const bookings = await prisma.directBooking.findMany({ select: { id: true, bookingNumber: true, city: true, cityId: true } });
  for (const b of bookings) {
    if (b.cityId) continue;
    const { city, label } = resolveName(b.city);
    if (!city) {
      report.directBookings.unresolved.push({ id: b.id, bookingNumber: b.bookingNumber, city: b.city });
      continue;
    }
    await prisma.directBooking.update({
      where: { id: b.id },
      data: { cityId: city.id, city: city.name },
    });
    report.directBookings.updated += 1;
  }

  const requests = await prisma.serviceRequest.findMany({ select: { id: true, city: true, cityId: true } });
  for (const r of requests) {
    const { city, label } = resolveName(r.city);
    if (!city) {
      if (label) report.serviceRequests.unresolved.push({ id: r.id, city: r.city });
      continue;
    }
    if (r.city !== city.name || r.cityId !== city.id) {
      await prisma.serviceRequest.update({
        where: { id: r.id },
        data: { city: city.name, cityId: city.id },
      });
      report.serviceRequests.updated += 1;
    }
  }

  console.log(JSON.stringify({ cityMaster: cityRows.map((c) => c.name), report }, null, 2));
}

main()
  .catch((err) => {
    console.error('Backfill failed:', err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
