/**
 * Extends the general service / sub-service catalogue to every active city in the
 * City master, so no operational city ends up with an empty catalogue.
 *
 * City-exclusive content (a service offered in exactly one city, e.g. "Textile &
 * Industrial Maintenance" for Bhilwara) is left untouched.
 *
 * Safe to re-run: only missing cities are appended.
 */
const prisma = require('../prisma');

const cityList = (rows) => rows.map((c) => c.name);

(async () => {
  const cities = await prisma.city.findMany({ where: { isActive: true }, select: { name: true } });
  const allCities = cityList(cities);
  console.log('Active cities:', allCities.join(', '));

  const services = await prisma.service.findMany({ select: { id: true, name: true, cities: true } });
  const generalServices = services.filter((s) => (s.cities || []).length > 1);
  const exclusiveServices = services.filter((s) => (s.cities || []).length <= 1);

  console.log(`General services: ${generalServices.length} | city-exclusive: ${exclusiveServices.length}`);

  let serviceUpdates = 0;
  for (const s of generalServices) {
    const missing = allCities.filter((c) => !(s.cities || []).includes(c));
    if (!missing.length) continue;
    await prisma.service.update({
      where: { id: s.id },
      data: { cities: [...s.cities, ...missing] },
    });
    serviceUpdates += 1;
    console.log(`  service "${s.name}" + ${missing.join(', ')}`);
  }

  const subServices = await prisma.subService.findMany({ select: { id: true, titleEn: true, cities: true } });
  const generalSubs = subServices.filter((s) => (s.cities || []).length > 1);

  let subUpdates = 0;
  for (const s of generalSubs) {
    const missing = allCities.filter((c) => !(s.cities || []).includes(c));
    if (!missing.length) continue;
    await prisma.subService.update({
      where: { id: s.id },
      data: { cities: [...s.cities, ...missing] },
    });
    subUpdates += 1;
  }

  console.log(`\nservices updated: ${serviceUpdates} | sub-services updated: ${subUpdates}`);
  console.log('city-exclusive content left untouched:', exclusiveServices.map((s) => `${s.name} (${s.cities.join(',')})`).join(' | '));
})()
  .catch((err) => {
    console.error('Coverage expansion failed:', err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
