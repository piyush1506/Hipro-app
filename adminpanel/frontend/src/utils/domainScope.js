export const ADVENTURE_KEYWORDS = [
  'adventure',
  'entertainment',
  'desert safari',
  'dune bashing',
  'paragliding',
  'zipline',
  'zip line',
  'hot air balloon',
  'bungee',
  'river rafting',
  'kayaking',
  'parasailing',
  'quad biking',
  'atv ride',
  'camel safari',
  'jeep safari',
  'scuba diving',
  'rock climbing',
  'water sports',
  'theme park',
  'amusement',
];

export function isAdventureText(value) {
  if (!value) return false;
  const normalized = String(value).trim().toLowerCase();
  if (!normalized) return false;
  if (normalized === 'ent') return true;
  return ADVENTURE_KEYWORDS.some((kw) => normalized.includes(kw));
}

export function isAdventureVendor(vendor) {
  if (!vendor || typeof vendor !== 'object') return false;
  return isAdventureText(vendor.category);
}

export function isAdventureItem(item) {
  if (!item || typeof item !== 'object') return false;
  const source = String(item.source || '').trim().toUpperCase();
  if (source === 'ENT' || source === 'ADVENTURE') return true;

  const candidates = [
    item.category,
    item.serviceCategory,
    item.servicecode,
    item.subServiceCode,
    item.serviceName,
    item.subServiceName,
    item.service?.name,
    item.service?.code,
    item.service?.category,
    item.subService?.titleEn,
    item.subService?.titleHi,
    item.vendor?.category,
  ];
  return candidates.some((val) => isAdventureText(val));
}
