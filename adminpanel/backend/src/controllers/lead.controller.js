const prisma = require('../prisma');
const { isAdventureItem, buildNonAdventureAndConditions } = require('../utils/domainScope');
const { canonicalCityName } = require('../utils/city');

/**
 * Generate human-friendly Lead Number: LEAD-YYMMDD-XXXX
 */
function generateLeadNumber() {
  const dateStr = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `LEAD-${dateStr}-${rand}`;
}

/**
 * List Leads (Role-Aware Filtering)
 */
async function listLeads(req, res) {
  try {
    const {
      status,
      source,
      city,
      assignedToId,
      verifiedById,
      search,
      page = 1,
      limit = 50
    } = req.query;

    const where = {};
    const andConditions = [];

    // Role-based visibility enforcement
    const userRole = (req.user?.role || '').toUpperCase();
    const permissions = req.user?.permissions || [];
    const isSuperAdmin = userRole === 'SUPER_ADMIN' || userRole === 'ADMIN' || permissions.includes('*');
    const isCivilEngineer = userRole === 'CIVIL_ENGINEER' || userRole.includes('ENGINEER');

    if (!isSuperAdmin) {
      if (userRole === 'TELECALLER') {
        // Telecallers primarily work on early pipeline stages, but can view all unless filtered
        if (status) {
          where.status = status;
        }
      } else if (isCivilEngineer) {
        // Site/Civil Engineers strictly work in Construction only — never Adventure
        andConditions.push(...buildNonAdventureAndConditions(['serviceName', 'subServiceName', 'source'], ['serviceName', 'subServiceName']));
        if (!assignedToId && !status) {
          andConditions.push({
            OR: [
              { assignedToId: req.user.staffId || req.user.id },
              { status: { in: ['VERIFIED', 'SITE_VISIT_SCHEDULED', 'SITE_VISITED', 'REQUIREMENTS_CREATED', 'PROCUREMENT_IN_PROGRESS', 'VENDORS_ASSIGNED', 'PROJECT_STARTED', 'IN_PROGRESS'] } }
            ]
          });
        }
      } else if (userRole === 'PURCHASE_PERSON') {
        // Purchase person sees Construction leads with requirements created or in procurement
        andConditions.push(...buildNonAdventureAndConditions(['serviceName', 'subServiceName', 'source'], ['serviceName', 'subServiceName']));
        if (!status) {
          where.status = {
            in: ['REQUIREMENTS_CREATED', 'PROCUREMENT_IN_PROGRESS', 'QUOTATIONS_RECEIVED', 'VENDORS_ASSIGNED', 'PROJECT_STARTED', 'IN_PROGRESS']
          };
        }
      }
    }

    // Explicit query filters
    if (status && !where.status) {
      const statusList = String(status)
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
      if (statusList.length > 1) {
        where.status = { in: statusList };
      } else if (statusList.length === 1) {
        where.status = statusList[0];
      }
    }
    if (source) where.source = source.toUpperCase();
    if (city) where.city = { contains: city, mode: 'insensitive' };
    if (assignedToId) where.assignedToId = assignedToId;
    if (verifiedById) where.verifiedById = verifiedById;

    if (search && search.trim()) {
      const q = search.trim();
      andConditions.push({
        OR: [
          { leadNumber: { contains: q, mode: 'insensitive' } },
          { customerName: { contains: q, mode: 'insensitive' } },
          { customerPhone: { contains: q } },
          { serviceName: { contains: q, mode: 'insensitive' } },
          { city: { contains: q, mode: 'insensitive' } }
        ]
      });
    }

    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const take = parseInt(limit, 10);

    const rawLeads = await prisma.lead.findMany({
      where,
      include: {
        service: { select: { id: true, name: true, code: true } },
        subService: { select: { id: true, titleEn: true, titleHi: true } },
        verifiedBy: {
          select: { id: true, name: true, email: true }
        },
        assignedTo: {
          select: { id: true, name: true, email: true, phone: true }
        },
        requirementAnalysis: {
          select: {
            id: true,
            estimatedBudget: true,
            estimatedDuration: true,
            _count: {
              select: {
                materialRequirements: true,
                laborRequirements: true
              }
            }
          }
        },
        project: {
          select: { id: true, projectNumber: true, status: true }
        }
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take
    });
    const totalRaw = rawLeads.length < take && skip === 0
      ? rawLeads.length
      : await prisma.lead.count({ where });

    // Stage counts for Kanban / Quick Filters (scoped for Civil Engineers)
    const stageWhere = isCivilEngineer
      ? { AND: buildNonAdventureAndConditions(['serviceName', 'subServiceName', 'source'], ['serviceName', 'subServiceName']) }
      : undefined;
    const stageCounts = await prisma.lead.groupBy({
      by: ['status'],
      ...(stageWhere ? { where: stageWhere } : {}),
      _count: { status: true }
    });

    const leads = isCivilEngineer ? rawLeads.filter((l) => !isAdventureItem(l)) : rawLeads;
    const total = isCivilEngineer ? Math.max(0, totalRaw - (rawLeads.length - leads.length)) : totalRaw;

    const statusMap = {};
    stageCounts.forEach(s => {
      statusMap[s.status] = s._count.status;
    });

    return res.status(200).json({
      success: true,
      total,
      page: parseInt(page, 10),
      limit: take,
      hasMore: take > 0 && skip + take < totalRaw,
      countsByStatus: statusMap,
      leads
    });
  } catch (error) {
    console.error('List leads error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch leads',
      error: error.message
    });
  }
}

/**
 * Get single Lead detail with full history and requirement breakdown
 */
async function getLeadById(req, res) {
  try {
    const { id } = req.params;

    const lead = await prisma.lead.findUnique({
      where: { id },
      include: {
        customer: {
          select: { id: true, name: true, email: true, phoneNumber: true, photoUrl: true }
        },
        service: true,
        subService: true,
        verifiedBy: {
          select: { id: true, name: true, email: true, phone: true }
        },
        assignedTo: {
          select: { id: true, name: true, email: true, phone: true }
        },
        statusHistory: {
          orderBy: { createdAt: 'desc' }
        },
        requirementAnalysis: {
          include: {
            engineer: { select: { id: true, name: true, phone: true } },
            materialRequirements: {
              include: {
                assignedVendor: { select: { id: true, name: true, businessName: true, phone: true } },
                rfqs: {
                  include: {
                    vendor: { select: { id: true, name: true, businessName: true, rating: true, phone: true } }
                  }
                }
              }
            },
            laborRequirements: {
              include: {
                assignedVendor: { select: { id: true, name: true, businessName: true, phone: true } },
                rfqs: {
                  include: {
                    vendor: { select: { id: true, name: true, businessName: true, rating: true, phone: true } }
                  }
                }
              }
            }
          }
        },
        project: true
      }
    });

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: 'Lead not found'
      });
    }

    if ((req.user?.role || '').toUpperCase() === 'CIVIL_ENGINEER' && isAdventureItem(lead)) {
      return res.status(403).json({
        success: false,
        message: 'Site Engineers do not work in the Adventure category.'
      });
    }

    return res.status(200).json({
      success: true,
      lead
    });
  } catch (error) {
    console.error('Get lead error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch lead details',
      error: error.message
    });
  }
}

/**
 * Create a new Lead (Manual entry by Telecaller or Super Admin)
 */
async function createLead(req, res) {
  try {
    const {
      customerName,
      customerPhone,
      customerEmail,
      customerAddress,
      serviceId,
      subServiceId,
      serviceName,
      subServiceName,
      issueDescription,
      propertyType,
      propertySize,
      location,
      city,
      preferredDate,
      preferredTime,
      source = 'MANUAL'
    } = req.body;

    if (!customerName || !customerPhone) {
      return res.status(400).json({
        success: false,
        message: 'Customer name and phone number are required'
      });
    }

    const leadNumber = generateLeadNumber();
    const canonicalCity = await canonicalCityName(city, 'Bhilwara');

    const newLead = await prisma.lead.create({
      data: {
        leadNumber,
        source: source.toUpperCase(),
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail ? customerEmail.trim() : null,
        customerAddress: customerAddress ? customerAddress.trim() : null,
        serviceId: serviceId || null,
        subServiceId: subServiceId || null,
        serviceName: serviceName || 'General Service',
        subServiceName: subServiceName || null,
        issueDescription: issueDescription || null,
        propertyType: propertyType || null,
        propertySize: propertySize || null,
        location: location || customerAddress || null,
        city: canonicalCity,
        preferredDate: preferredDate || null,
        preferredTime: preferredTime || null,
        status: 'NEW',
        statusHistory: {
          create: {
            fromStatus: 'NONE',
            toStatus: 'NEW',
            changedBy: req.user?.name || 'Staff',
            notes: 'Lead created manually in admin portal'
          }
        }
      }
    });

    // Notify real-time via Socket.IO
    try {
      const io = req.app.get('io');
      if (io) {
        io.emit('new_lead', {
          id: newLead.id,
          leadNumber: newLead.leadNumber,
          customerName: newLead.customerName,
          serviceName: newLead.serviceName,
          city: newLead.city,
          createdAt: newLead.createdAt
        });
      }
    } catch (e) {}

    return res.status(201).json({
      success: true,
      message: `Lead ${newLead.leadNumber} created successfully`,
      lead: newLead
    });
  } catch (error) {
    console.error('Create lead error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create lead',
      error: error.message
    });
  }
}

/**
 * Telecaller verifies and qualifies a Lead
 * Sets status to VERIFIED and records telecaller notes
 */
async function verifyLead(req, res) {
  try {
    const { id } = req.params;
    const { telecallerNotes, preferredDate, preferredTime, urgency } = req.body;

    const lead = await prisma.lead.findUnique({ where: { id } });
    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found' });
    }

    const previousStatus = lead.status;
    const staffId = req.user.staffId || req.user.id;
    const staffName = req.user.name || 'Telecaller';

    const updatedLead = await prisma.lead.update({
      where: { id },
      data: {
        status: 'VERIFIED',
        verifiedById: staffId,
        verifiedAt: new Date(),
        telecallerNotes: telecallerNotes ? telecallerNotes.trim() : lead.telecallerNotes,
        preferredDate: preferredDate || lead.preferredDate,
        preferredTime: preferredTime || lead.preferredTime,
        statusHistory: {
          create: {
            fromStatus: previousStatus,
            toStatus: 'VERIFIED',
            changedBy: staffName,
            notes: telecallerNotes || 'Lead verified and qualified for site inspection'
          }
        }
      },
      include: {
        verifiedBy: { select: { id: true, name: true, email: true } }
      }
    });

    // Socket notification: Notify civil engineers of qualified lead
    try {
      const io = req.app.get('io');
      if (io) {
        io.emit('lead_verified', {
          id: updatedLead.id,
          leadNumber: updatedLead.leadNumber,
          customerName: updatedLead.customerName,
          serviceName: updatedLead.serviceName,
          verifiedBy: staffName
        });
      }
    } catch (e) {}

    return res.status(200).json({
      success: true,
      message: `Lead ${updatedLead.leadNumber} verified successfully and queued for Civil Engineer inspection`,
      lead: updatedLead
    });
  } catch (error) {
    console.error('Verify lead error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to verify lead',
      error: error.message
    });
  }
}

/**
 * Assign Lead to Civil Engineer for site inspection visit
 */
async function assignLeadToEngineer(req, res) {
  try {
    const { id } = req.params;
    const { engineerId, scheduledDate, scheduledTime, notes } = req.body;

    if (!engineerId) {
      return res.status(400).json({
        success: false,
        message: 'Civil Engineer ID is required'
      });
    }

    const engineer = await prisma.staffMember.findUnique({
      where: { id: engineerId },
      include: { role: true }
    });

    if (!engineer) {
      return res.status(404).json({ success: false, message: 'Engineer staff account not found' });
    }

    const lead = await prisma.lead.findUnique({
      where: { id },
      include: {
        service: { select: { id: true, name: true, code: true } },
        subService: { select: { id: true, titleEn: true, titleHi: true } }
      }
    });
    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found' });
    }
    if (isAdventureItem(lead)) {
      return res.status(400).json({
        success: false,
        message: 'Site Engineers never work in the Adventure category. Cannot assign a Civil Engineer to an Adventure lead.'
      });
    }

    const previousStatus = lead.status;
    const staffName = req.user.name || 'Coordinator';

    const updatedLead = await prisma.lead.update({
      where: { id },
      data: {
        assignedToId: engineerId,
        assignedAt: new Date(),
        preferredDate: scheduledDate || lead.preferredDate,
        preferredTime: scheduledTime || lead.preferredTime,
        status: 'SITE_VISIT_SCHEDULED',
        statusHistory: {
          create: {
            fromStatus: previousStatus,
            toStatus: 'SITE_VISIT_SCHEDULED',
            changedBy: staffName,
            notes: notes || `Site visit assigned to Civil Engineer ${engineer.name}`
          }
        }
      },
      include: {
        assignedTo: { select: { id: true, name: true, email: true, phone: true } }
      }
    });

    // Notify engineer via socket
    try {
      const io = req.app.get('io');
      if (io) {
        io.emit('lead_assigned', {
          id: updatedLead.id,
          leadNumber: updatedLead.leadNumber,
          engineerId,
          engineerName: engineer.name,
          customerName: updatedLead.customerName,
          location: updatedLead.location
        });
      }
    } catch (e) {}

    return res.status(200).json({
      success: true,
      message: `Lead ${updatedLead.leadNumber} assigned to Civil Engineer ${engineer.name}`,
      lead: updatedLead
    });
  } catch (error) {
    console.error('Assign lead error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to assign lead',
      error: error.message
    });
  }
}

/**
 * Telecaller marks lead as contacted
 */
async function contactLead(req, res) {
  try {
    const { id } = req.params;
    const { notes } = req.body;

    const lead = await prisma.lead.findUnique({ where: { id } });
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found' });

    const updated = await prisma.lead.update({
      where: { id },
      data: {
        status: 'CONTACTED',
        telecallerNotes: notes || lead.telecallerNotes,
        statusHistory: {
          create: {
            fromStatus: lead.status,
            toStatus: 'CONTACTED',
            changedBy: req.user?.name || 'Telecaller',
            notes: notes || 'Customer contacted via telephone'
          }
        }
      }
    });

    return res.status(200).json({
      success: true,
      message: 'Lead status updated to Contacted',
      lead: updated
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Telecaller or Admin rejects lead (Not interested, duplicate, invalid number, out of service area)
 */
async function rejectLead(req, res) {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const lead = await prisma.lead.findUnique({ where: { id } });
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found' });

    const updated = await prisma.lead.update({
      where: { id },
      data: {
        status: 'REJECTED',
        telecallerNotes: reason || lead.telecallerNotes,
        statusHistory: {
          create: {
            fromStatus: lead.status,
            toStatus: 'REJECTED',
            changedBy: req.user?.name || 'Telecaller',
            notes: reason || 'Lead rejected during telecaller verification'
          }
        }
      }
    });

    return res.status(200).json({
      success: true,
      message: `Lead ${lead.leadNumber} rejected`,
      lead: updated
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Update custom preferred inspection date/time on a Lead
 */
async function updateLeadSchedule(req, res) {
  try {
    const { id } = req.params;
    const { preferredDate, preferredTime, notes } = req.body;

    if (!preferredDate || !String(preferredDate).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Custom inspection date is required'
      });
    }

    const lead = await prisma.lead.findUnique({ where: { id } });
    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found' });
    }

    const cleanDate = String(preferredDate).trim();
    const cleanTime = preferredTime !== undefined && String(preferredTime).trim()
      ? String(preferredTime).trim()
      : lead.preferredTime;

    const updated = await prisma.lead.update({
      where: { id },
      data: {
        preferredDate: cleanDate,
        preferredTime: cleanTime || null,
        statusHistory: {
          create: {
            fromStatus: lead.status,
            toStatus: lead.status,
            changedBy: req.user?.name || 'Admin',
            notes: notes || `Inspection schedule updated to ${cleanDate}${cleanTime ? ` (${cleanTime})` : ''}`
          }
        }
      }
    });

    // Sync updated site visit schedule to the linked customer ServiceRequest
    try {
      const syncWhere = [];
      if (lead.serviceRequestId) syncWhere.push({ id: lead.serviceRequestId });
      if (lead.leadNumber && lead.leadNumber.startsWith('LEAD-')) {
        syncWhere.push({ requestNumber: lead.leadNumber.replace(/^LEAD-/, 'REQ-') });
      }
      if (syncWhere.length > 0) {
        await prisma.serviceRequest.updateMany({
          where: { OR: syncWhere },
          data: {
            preferredDate: cleanDate,
            ...(cleanTime !== undefined ? { preferredTime: cleanTime || '' } : {}),
          },
        });
      }
    } catch (syncErr) {
      console.warn('updateLeadSchedule ServiceRequest sync warning:', syncErr.message);
    }

    return res.status(200).json({
      success: true,
      message: `Inspection date updated to ${cleanDate}`,
      lead: updated
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Delete a Lead (Super Admin / Admin cleanup for duplicates or test entries)
 */
async function deleteLead(req, res) {
  try {
    const { id } = req.params;
    const lead = await prisma.lead.findUnique({
      where: { id },
      include: {
        service: { select: { id: true, name: true, code: true } },
        subService: { select: { id: true, titleEn: true, titleHi: true } }
      }
    });
    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found' });
    }
    if (isAdventureItem(lead)) {
      return res.status(400).json({
        success: false,
        message: 'Site Engineers never work in the Adventure category. Cannot assign a Civil Engineer to an Adventure lead.'
      });
    }

    await prisma.lead.delete({ where: { id } });

    return res.status(200).json({
      success: true,
      message: `Lead ${lead.leadNumber} deleted`
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = {
  listLeads,
  getLeadById,
  createLead,
  verifyLead,
  assignLeadToEngineer,
  contactLead,
  rejectLead,
  updateLeadSchedule,
  deleteLead
};

