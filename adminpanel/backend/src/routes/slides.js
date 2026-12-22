const express = require('express');
const router = express.Router();
const prisma = require('../prisma');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { resolveCity, resolveCityListDetailed, cityMatches } = require('../utils/city');
const { loadCategories, loadEntItems } = require('../services/entDb');

const CORE_APP_ROUTES = [
  { value: 'create_inspection', label: 'Book Inspection Screen', group: 'App Screens' },
  { value: 'home', label: 'Home Screen', group: 'App Screens' },
  { value: 'services', label: 'Services Catalog Tab', group: 'App Screens' },
  { value: 'bookings', label: 'My Bookings Tab', group: 'App Screens' },
  { value: 'requests', label: 'Site Visits / Requests Tab', group: 'App Screens' },
  { value: 'quotations', label: 'Quotations Tab', group: 'App Screens' },
  { value: 'offers', label: 'Offers & Coupons Screen', group: 'App Screens' },
  { value: 'freshinbasket', label: 'FreshInBasket Grocery Store', group: 'App Screens' },
  { value: 'adventure', label: 'Adventure Club Tab', group: 'App Screens' },
  { value: 'profile', label: 'User Profile Tab', group: 'App Screens' },
];

function normalizeSection(raw) {
  const sec = String(raw || '').toLowerCase().trim();
  if (sec === 'service') return 'services';
  if (sec === 'ent' || sec === 'entertainment') return 'adventure';
  if (sec === 'grocery') return 'freshinbasket';
  return sec;
}

// GET /api/v1/slides - Public endpoint for mobile app (Active slides, city-scoped)
router.get('/', async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    const { section, city } = req.query;
    const normalizedSection = section ? normalizeSection(section) : '';

    const where = {
      isActive: true,
      ...(normalizedSection ? { section: normalizedSection } : {}),
    };

    let slides = await prisma.slide.findMany({
      where,
      orderBy: { order: 'asc' },
    });

    // City scoping: slides with an empty cities array apply everywhere.
    if (city && String(city).trim() && String(city).trim().toLowerCase() !== 'all') {
      const resolved = await resolveCity(city);
      const cityName = resolved.name || String(city).trim();
      slides = slides.filter((s) => cityMatches(s.cities, cityName));
    }

    res.json({
      success: true,
      data: slides,
    });
  } catch (error) {
    console.error('Error fetching slides:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch slides',
    });
  }
});

// GET /api/v1/slides/routes - Dynamic slide/offer target route catalog from DB
router.get('/routes', async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    const [services, offers, slides, categories, experiences] = await Promise.all([
      prisma.service.findMany({
        where: { isActive: true },
        include: {
          subServices: {
            where: { isActive: true },
            orderBy: { created_at: 'asc' },
          },
        },
        orderBy: { created_at: 'asc' },
      }),
      prisma.offer.findMany({ where: { isActive: true }, orderBy: { order: 'asc' } }),
      prisma.slide.findMany({ select: { targetRoute: true } }),
      loadCategories().catch(() => []),
      loadEntItems().catch(() => []),
    ]);

    const routes = [...CORE_APP_ROUTES];
    const seen = new Set(routes.map((r) => r.value));
    const pushRoute = (value, label, group) => {
      const clean = String(value || '').trim();
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      routes.push({ value: clean, label: label || clean, group });
    };

    for (const s of services) {
      pushRoute(`service:${s.name}`, `Service: ${s.name}`, 'Services');
      pushRoute(`inspection:${s.name}`, `Inspection: ${s.name}`, 'Service Inspections');
      for (const sub of s.subServices || []) {
        const subTitle = sub.titleEn || sub.name;
        if (subTitle) {
          pushRoute(`subservice:${s.name}::${subTitle}`, `${s.name} → ${subTitle}`, 'Sub-Services');
        }
      }
    }

    for (const c of categories || []) {
      if (c?.id || c?.name) {
        pushRoute(`adventure:cat:${c.id || c.name}`, `Adventure Category: ${c.name || c.id}`, 'Adventure');
      }
    }

    for (const exp of experiences || []) {
      if (exp?.id || exp?.title) {
        pushRoute(`adventure:exp:${exp.id || exp.title}`, `Activity: ${exp.title || exp.id}`, 'Adventure');
      }
    }

    for (const off of offers || []) {
      if (off?.code) {
        pushRoute(`offer:${off.code}`, `Offer: ${off.code} (${off.discount || off.title})`, 'Offers');
      }
      if (off?.targetRoute) {
        pushRoute(off.targetRoute, `Custom: ${off.targetRoute}`, 'Custom Routes');
      }
    }

    for (const sl of slides || []) {
      if (sl?.targetRoute) {
        pushRoute(sl.targetRoute, `Custom: ${sl.targetRoute}`, 'Custom Routes');
      }
    }

    res.json({ success: true, routes });
  } catch (error) {
    console.error('Error building dynamic slide routes:', error);
    res.status(500).json({ success: false, message: 'Failed to load dynamic slide routes' });
  }
});

// GET /api/v1/slides/admin - List all slides for admin panel
router.get('/admin', authenticate, requireAdmin, async (req, res) => {
  try {
    const { city } = req.query;

    let slides = await prisma.slide.findMany({
      orderBy: { order: 'asc' },
    });

    if (city && String(city).trim() && String(city).trim().toLowerCase() !== 'all') {
      const resolved = await resolveCity(city);
      const cityName = resolved.name || String(city).trim();
      slides = slides.filter((s) => cityMatches(s.cities, cityName));
    }

    res.json({
      success: true,
      data: slides,
    });
  } catch (error) {
    console.error('Error fetching admin slides:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch admin slides',
    });
  }
});

// POST /api/v1/slides/admin - Create a new slide
router.post('/admin', authenticate, requireAdmin, async (req, res) => {
  try {
    const { title, subtitle, imageUrl, targetRoute, badgeText, section, order, isActive, cities } = req.body;

    if (!title || !imageUrl) {
      return res.status(400).json({
        success: false,
        message: 'Title and Image URL are required',
      });
    }

    const { names: parsedCities, unknown: unknownCities } = await resolveCityListDetailed(cities || []);
    if (unknownCities.length) {
      return res.status(400).json({
        success: false,
        message: `Unknown city: ${unknownCities.join(', ')}. Add it under City Master first.`,
      });
    }

    const newSlide = await prisma.slide.create({
      data: {
        title: title.trim(),
        subtitle: (subtitle || '').trim() || null,
        imageUrl: imageUrl.trim(),
        targetRoute: (targetRoute || '').trim(),
        badgeText: (badgeText || '').trim().toUpperCase(),
        section: normalizeSection(section) || 'services',
        cities: parsedCities,
        isActive: isActive !== false,
        order: typeof order === 'number' ? order : Number(order) || 0,
      },
    });

    res.status(201).json({
      success: true,
      message: 'Slide created successfully',
      data: newSlide,
    });
  } catch (error) {
    console.error('Error creating slide:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create slide',
    });
  }
});

// PUT /api/v1/slides/admin/:id - Update an existing slide
router.put('/admin/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, subtitle, imageUrl, targetRoute, badgeText, section, order, isActive, cities } = req.body;

    const existing = await prisma.slide.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Slide not found',
      });
    }

    let updatedCities = existing.cities;
    if (cities !== undefined) {
      const { names, unknown } = await resolveCityListDetailed(cities);
      if (unknown.length) {
        return res.status(400).json({
          success: false,
          message: `Unknown city: ${unknown.join(', ')}. Add it under City Master first.`,
        });
      }
      updatedCities = names;
    }

    const updated = await prisma.slide.update({
      where: { id },
      data: {
        title: title !== undefined ? title.trim() : existing.title,
        subtitle: subtitle !== undefined ? (subtitle.trim() || null) : existing.subtitle,
        imageUrl: imageUrl !== undefined ? imageUrl.trim() : existing.imageUrl,
        targetRoute: targetRoute !== undefined ? targetRoute.trim() : existing.targetRoute,
        badgeText: badgeText !== undefined ? badgeText.trim().toUpperCase() : existing.badgeText,
        section: section !== undefined ? (normalizeSection(section) || existing.section) : existing.section,
        cities: updatedCities,
        isActive: isActive !== undefined ? Boolean(isActive) : existing.isActive,
        order: order !== undefined ? Number(order) : existing.order,
      },
    });

    res.json({
      success: true,
      message: 'Slide updated successfully',
      data: updated,
    });
  } catch (error) {
    console.error('Error updating slide:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update slide',
    });
  }
});

// DELETE /api/v1/slides/admin/:id - Delete a slide
router.delete('/admin/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await prisma.slide.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Slide not found',
      });
    }

    await prisma.slide.delete({ where: { id } });

    res.json({
      success: true,
      message: 'Slide deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting slide:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete slide',
    });
  }
});

// Root aliases for convenience (e.g. POST /api/v1/slides)
router.post('/', authenticate, requireAdmin, (req, res, next) => {
  req.url = '/admin';
  router.handle(req, res, next);
});

router.put('/:id', authenticate, requireAdmin, (req, res, next) => {
  req.url = `/admin/${req.params.id}`;
  router.handle(req, res, next);
});

router.delete('/:id', authenticate, requireAdmin, (req, res, next) => {
  req.url = `/admin/${req.params.id}`;
  router.handle(req, res, next);
});

module.exports = router;
