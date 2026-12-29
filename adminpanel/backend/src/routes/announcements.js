const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const prisma = require('../prisma');
const { authenticate, requireAdmin } = require('../middleware/auth');

const ALLOWED_TYPES = new Set(['INFO', 'WARNING', 'PROMO', 'MAINTENANCE']);
const ALLOWED_SECTIONS = new Set(['all', 'hipro', 'services', 'freshinbasket', 'adventure']);

function normalizeType(val) {
  const v = String(val || 'INFO').trim().toUpperCase();
  return ALLOWED_TYPES.has(v) ? v : 'INFO';
}

function normalizeSection(val) {
  const v = String(val || 'all').trim().toLowerCase();
  if (v === 'service') return 'services';
  if (v === 'ent' || v === 'entertainment') return 'adventure';
  if (v === 'grocery') return 'freshinbasket';
  return ALLOWED_SECTIONS.has(v) ? v : 'all';
}

async function ensureTable() {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "Announcement" (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      "titleHi" TEXT,
      message TEXT NOT NULL,
      "messageHi" TEXT,
      type TEXT NOT NULL DEFAULT 'INFO',
      section TEXT NOT NULL DEFAULT 'all',
      city TEXT,
      "ctaLabel" TEXT,
      "ctaRoute" TEXT,
      dismissible BOOLEAN NOT NULL DEFAULT true,
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      priority INTEGER NOT NULL DEFAULT 0,
      "startsAt" TIMESTAMP(3),
      "endsAt" TIMESTAMP(3),
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

// GET /api/v1/announcements/active?city=Bhilwara&section=hipro (Public for mobile app)
router.get('/active', async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    await ensureTable();
    const city = String(req.query.city || '').trim().toLowerCase();
    const section = normalizeSection(req.query.section || 'all');

    const rows = await prisma.$queryRawUnsafe(`
      SELECT * FROM "Announcement"
      WHERE "isActive" = true
        AND ("startsAt" IS NULL OR "startsAt" <= NOW())
        AND ("endsAt" IS NULL OR "endsAt" >= NOW())
      ORDER BY priority DESC, "createdAt" DESC
    `);

    const filtered = rows.filter((a) => {
      const aSec = normalizeSection(a.section);
      const secMatch = aSec === 'all' || section === 'all' || aSec === section || (aSec === 'services' && section === 'hipro') || (aSec === 'hipro' && section === 'services');
      const aCity = String(a.city || '').trim().toLowerCase();
      const cityMatch = !aCity || aCity === 'all' || !city || city.includes(aCity) || aCity.includes(city);
      return secMatch && cityMatch;
    });

    res.json({ success: true, data: filtered });
  } catch (err) {
    console.error('Error fetching active announcements:', err);
    res.status(500).json({ success: false, message: 'Failed to load announcements' });
  }
});

// GET /api/v1/announcements (Admin list all)
router.get('/', authenticate, requireAdmin, async (req, res) => {
  try {
    await ensureTable();
    const rows = await prisma.$queryRawUnsafe(`
      SELECT * FROM "Announcement"
      ORDER BY priority DESC, "createdAt" DESC
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Error listing announcements:', err);
    res.status(500).json({ success: false, message: 'Failed to list announcements' });
  }
});

// POST /api/v1/announcements (Admin create)
router.post('/', authenticate, requireAdmin, async (req, res) => {
  try {
    await ensureTable();
    const {
      title,
      titleHi = null,
      message,
      messageHi = null,
      type = 'INFO',
      section = 'all',
      city = null,
      ctaLabel = null,
      ctaRoute = null,
      dismissible = true,
      isActive = true,
      priority = 0,
      startsAt = null,
      endsAt = null,
    } = req.body || {};

    if (!String(title || '').trim() || !String(message || '').trim()) {
      return res.status(400).json({ success: false, message: 'Title and message are required' });
    }

    const id = 'ann_' + crypto.randomUUID();
    const cleanCity = city && String(city).trim() ? String(city).trim() : null;
    const cleanStarts = startsAt ? new Date(startsAt) : null;
    const cleanEnds = endsAt ? new Date(endsAt) : null;

    await prisma.$executeRawUnsafe(
      `INSERT INTO "Announcement" (
        id, title, "titleHi", message, "messageHi", type, section, city,
        "ctaLabel", "ctaRoute", dismissible, "isActive", priority, "startsAt", "endsAt", "createdAt", "updatedAt"
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,NOW(),NOW())`,
      id,
      String(title).trim(),
      titleHi ? String(titleHi).trim() : null,
      String(message).trim(),
      messageHi ? String(messageHi).trim() : null,
      normalizeType(type),
      normalizeSection(section),
      cleanCity,
      ctaLabel ? String(ctaLabel).trim() : null,
      ctaRoute ? String(ctaRoute).trim() : null,
      Boolean(dismissible),
      Boolean(isActive),
      Number.isFinite(Number(priority)) ? parseInt(priority, 10) : 0,
      cleanStarts && !Number.isNaN(cleanStarts.getTime()) ? cleanStarts : null,
      cleanEnds && !Number.isNaN(cleanEnds.getTime()) ? cleanEnds : null
    );

    const [created] = await prisma.$queryRawUnsafe(`SELECT * FROM "Announcement" WHERE id = $1`, id);
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    console.error('Error creating announcement:', err);
    res.status(500).json({ success: false, message: 'Failed to create announcement' });
  }
});

// PATCH /api/v1/announcements/:id (Admin update / toggle)
router.patch('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    await ensureTable();
    const { id } = req.params;
    const existingRows = await prisma.$queryRawUnsafe(`SELECT * FROM "Announcement" WHERE id = $1`, id);
    if (!existingRows.length) {
      return res.status(404).json({ success: false, message: 'Announcement not found' });
    }
    const cur = existingRows[0];
    const b = req.body || {};

    const nextTitle = b.title !== undefined ? String(b.title).trim() : cur.title;
    const nextTitleHi = b.titleHi !== undefined ? (b.titleHi ? String(b.titleHi).trim() : null) : cur.titleHi;
    const nextMessage = b.message !== undefined ? String(b.message).trim() : cur.message;
    const nextMessageHi = b.messageHi !== undefined ? (b.messageHi ? String(b.messageHi).trim() : null) : cur.messageHi;
    const nextType = b.type !== undefined ? normalizeType(b.type) : cur.type;
    const nextSection = b.section !== undefined ? normalizeSection(b.section) : cur.section;
    const nextCity = b.city !== undefined ? (b.city && String(b.city).trim() ? String(b.city).trim() : null) : cur.city;
    const nextCtaLabel = b.ctaLabel !== undefined ? (b.ctaLabel ? String(b.ctaLabel).trim() : null) : cur.ctaLabel;
    const nextCtaRoute = b.ctaRoute !== undefined ? (b.ctaRoute ? String(b.ctaRoute).trim() : null) : cur.ctaRoute;
    const nextDismissible = b.dismissible !== undefined ? Boolean(b.dismissible) : cur.dismissible;
    const nextActive = b.isActive !== undefined ? Boolean(b.isActive) : cur.isActive;
    const nextPriority = b.priority !== undefined ? (Number.isFinite(Number(b.priority)) ? parseInt(b.priority, 10) : 0) : cur.priority;
    const nextStarts = b.startsAt !== undefined ? (b.startsAt ? new Date(b.startsAt) : null) : cur.startsAt;
    const nextEnds = b.endsAt !== undefined ? (b.endsAt ? new Date(b.endsAt) : null) : cur.endsAt;

    await prisma.$executeRawUnsafe(
      `UPDATE "Announcement"
       SET title=$1, "titleHi"=$2, message=$3, "messageHi"=$4, type=$5, section=$6, city=$7,
           "ctaLabel"=$8, "ctaRoute"=$9, dismissible=$10, "isActive"=$11, priority=$12,
           "startsAt"=$13, "endsAt"=$14, "updatedAt"=NOW()
       WHERE id=$15`,
      nextTitle, nextTitleHi, nextMessage, nextMessageHi, nextType, nextSection, nextCity,
      nextCtaLabel, nextCtaRoute, nextDismissible, nextActive, nextPriority,
      nextStarts && !Number.isNaN(new Date(nextStarts).getTime()) ? new Date(nextStarts) : null,
      nextEnds && !Number.isNaN(new Date(nextEnds).getTime()) ? new Date(nextEnds) : null,
      id
    );

    const [updated] = await prisma.$queryRawUnsafe(`SELECT * FROM "Announcement" WHERE id = $1`, id);
    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('Error updating announcement:', err);
    res.status(500).json({ success: false, message: 'Failed to update announcement' });
  }
});

// DELETE /api/v1/announcements/:id (Admin delete)
router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    await ensureTable();
    await prisma.$executeRawUnsafe(`DELETE FROM "Announcement" WHERE id = $1`, req.params.id);
    res.json({ success: true, deleted: true });
  } catch (err) {
    console.error('Error deleting announcement:', err);
    res.status(500).json({ success: false, message: 'Failed to delete announcement' });
  }
});

module.exports = router;
