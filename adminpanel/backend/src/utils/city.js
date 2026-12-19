const prisma = require('../prisma');

function cleanCityName(raw) {
  if (raw === null || raw === undefined) return '';
  return String(raw).trim().replace(/\s+/g, ' ');
}

function isAllCities(raw) {
  const cleaned = cleanCityName(raw).toLowerCase();
  return !cleaned || cleaned === 'all' || cleaned === 'all cities';
}

/**
 * Resolves a raw city input against the City master table (case-insensitive).
 * Returns { name, id, all, exists } where name is the canonical DB spelling.
 */
async function resolveCity(raw) {
  const cleaned = cleanCityName(raw);
  if (!cleaned) return { name: '', id: null, all: false, exists: false };
  if (isAllCities(cleaned)) {
    return { name: 'All', id: null, all: true, exists: false };
  }
  try {
    const byId = await prisma.city.findFirst({
      where: { id: cleaned },
      select: { id: true, name: true, state: true, isActive: true },
    });
    if (byId) return { name: byId.name, id: byId.id, all: false, exists: true };

    const byName = await prisma.city.findFirst({
      where: { name: { equals: cleaned, mode: 'insensitive' } },
      select: { id: true, name: true, state: true, isActive: true },
    });
    if (byName) return { name: byName.name, id: byName.id, all: false, exists: true };
  } catch (err) {
    console.warn('City lookup warning:', err.message);
  }
  return { name: cleaned, id: null, all: false, exists: false };
}

/**
 * Resolves an array (or comma-separated string) of city names into canonical
 * City table spellings. Unknown entries are kept as trimmed input.
 */
async function resolveCityList(raw) {
  const { names } = await resolveCityListDetailed(raw);
  return names;
}

/**
 * Same as resolveCityList but reports which entries have no City master row,
 * so callers can reject typos instead of silently creating dead content.
 */
async function resolveCityListDetailed(raw) {
  let list = [];
  if (Array.isArray(raw)) list = raw;
  else if (typeof raw === 'string' && raw.trim()) {
    list = raw.split(',').map((s) => s.trim());
  }
  const names = [];
  const unknown = [];
  for (const item of list) {
    const resolved = await resolveCity(item);
    if (!resolved.name || resolved.all) continue;
    if (!resolved.exists) unknown.push(resolved.name);
    if (!names.some((n) => n.toLowerCase() === resolved.name.toLowerCase())) {
      names.push(resolved.name);
    }
  }
  return { names, unknown };
}

/**
 * Checks whether a record's cities array applies to the requested city.
 * Empty arrays mean "available everywhere".
 */
function cityMatches(cities, cityName) {
  if (!Array.isArray(cities) || cities.length === 0) return true;
  if (!cityName) return true;
  const target = cleanCityName(cityName).toLowerCase();
  if (!target || target === 'all') return true;
  return cities.some((c) => cleanCityName(c).toLowerCase() === target);
}

/**
 * Resolves the city a transaction belongs to. Accepts a city id, a city name,
 * or an object carrying either. Returns the canonical name plus the City id.
 */
async function resolveTransactionCity(source) {
  if (!source) return { name: '', id: null, all: false, exists: false };
  if (typeof source === 'object') {
    const raw = source.cityId ? source.cityId : source.city;
    return resolveCity(raw);
  }
  return resolveCity(source);
}

/**
 * Canonicalises a city name for storage on records that only carry free text
 * (Lead, CustomerActivity, UserAddress...). Known cities come back with the
 * exact City master spelling; unknown ones are returned as-is so no data is
 * lost, but callers that must only accept real cities should check `exists`.
 */
async function canonicalCityName(raw, fallback = null) {
  const resolved = await resolveCity(raw);
  if (!resolved.name || resolved.all) return fallback;
  return resolved.name;
}

/**
 * Verifies that a service/subservice catalogue entry is offered in a city.
 * Entries with an empty cities array are available everywhere.
 */
function isOfferedInCity(entity, cityName) {
  if (!entity) return false;
  if (!entity.isActive) return false;
  return cityMatches(entity.cities, cityName);
}

module.exports = {
  cleanCityName,
  isAllCities,
  resolveCity,
  resolveCityList,
  resolveCityListDetailed,
  resolveTransactionCity,
  canonicalCityName,
  cityMatches,
  isOfferedInCity,
};
