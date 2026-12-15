const fs = require('fs');
const path = require('path');

const ENT_CATEGORIES_FILE = path.join(__dirname, '../data/ent/ent_categories.json');
const ENT_EXPERIENCES_FILE = path.join(__dirname, '../data/ent/ent_experiences.json');

const ADVENTURE_KEYWORDS = [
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

function getDynamicAdventureTerms() {
  const terms = new Set(ADVENTURE_KEYWORDS);
  try {
    if (fs.existsSync(ENT_CATEGORIES_FILE)) {
      const cats = JSON.parse(fs.readFileSync(ENT_CATEGORIES_FILE, 'utf8') || '[]');
      if (Array.isArray(cats)) {
        for (const c of cats) {
          if (c?.name && String(c.name).trim()) terms.add(String(c.name).trim().toLowerCase());
          if (c?.slug && String(c.slug).trim()) terms.add(String(c.slug).trim().toLowerCase());
        }
      }
    }
  } catch {
    // ignore invalid/missing ent categories file
  }
  try {
    if (fs.existsSync(ENT_EXPERIENCES_FILE)) {
      const items = JSON.parse(fs.readFileSync(ENT_EXPERIENCES_FILE, 'utf8') || '[]');
      if (Array.isArray(items)) {
        for (const item of items) {
          if (item?.category && String(item.category).trim()) terms.add(String(item.category).trim().toLowerCase());
          if (item?.title && String(item.title).trim()) terms.add(String(item.title).trim().toLowerCase());
        }
      }
    }
  } catch {
    // ignore invalid/missing ent experiences file
  }
  return Array.from(terms).filter((t) => t.length >= 3);
}

function isAdventureText(value) {
  if (!value) return false;
  const normalized = String(value).trim().toLowerCase();
  if (!normalized) return false;
  if (normalized === 'ent' || normalized.includes('adventure') || normalized.includes('entertainment')) {
    return true;
  }
  return getDynamicAdventureTerms().some((term) => normalized.includes(term));
}

function isAdventureItem(record) {
  if (!record || typeof record !== 'object') return false;
  const source = String(record.source || '').trim().toUpperCase();
  if (source === 'ENT' || source === 'ADVENTURE') return true;

  const candidates = [
    record.category,
    record.serviceCategory,
    record.servicecode,
    record.subServiceCode,
    record.serviceName,
    record.subServiceName,
    record.service?.name,
    record.service?.code,
    record.service?.category,
    record.subService?.titleEn,
    record.subService?.titleHi,
    record.vendor?.category,
  ];
  return candidates.some((val) => isAdventureText(val));
}

function buildNonAdventureAndConditions(fields = ['serviceName', 'subServiceName'], nullableFields = []) {
  const terms = getDynamicAdventureTerms();
  const conditions = [];

  for (const field of fields) {
    if (field === 'source') {
      conditions.push({ source: { notIn: ['ENT', 'ADVENTURE'] } });
      continue;
    }

    if (terms.length === 0) continue;

    const matchAnyTerm = {
      OR: terms.map((term) => ({ [field]: { contains: term, mode: 'insensitive' } }))
    };

    if (nullableFields.includes(field)) {
      conditions.push({
        OR: [{ [field]: null }, { NOT: matchAnyTerm }]
      });
    } else {
      conditions.push({ NOT: matchAnyTerm });
    }
  }

  return conditions;
}

module.exports = {
  ADVENTURE_KEYWORDS,
  getDynamicAdventureTerms,
  isAdventureText,
  isAdventureItem,
  buildNonAdventureAndConditions,
};
