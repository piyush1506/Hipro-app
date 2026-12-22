const prisma = require('../prisma');
const { isAdventureItem } = require('../utils/domainScope');
const { canonicalCityName } = require('../utils/city');

/**
 * Civil Engineer creates Requirement Analysis for a Lead after site visit
 * Splits work into Material Requirements and Labor Requirements
 */
async function createRequirementAnalysis(req, res) {
  try {
    const {
      leadId,
      requestId,
      siteNotes,
      sitePhotos = [],
      siteVideos = [],
      inspectionDate,
      estimatedBudget,
      estimatedDuration,
      materials = [],
      labors = []
    } = req.body;

    if (!leadId && !requestId) {
      return res.status(400).json({ success: false, message: 'Lead ID or Request ID is required' });
    }

    let lead = leadId
      ? await prisma.lead.findUnique({
          where: { id: leadId },
          include: {
            service: { select: { id: true, name: true, code: true } },
            subService: { select: { id: true, titleEn: true, titleHi: true } }
          }
        })
      : null;

    // Allow selecting a ServiceRequest directly (auto-resolve or create linked Lead)
    const reqLookupId = requestId || (!lead ? leadId : null);
    let linkedRequest = null;
    if (!lead && reqLookupId) {
      linkedRequest = await prisma.serviceRequest.findFirst({
        where: { OR: [{ id: reqLookupId }, { requestNumber: reqLookupId }] },
        include: {
          user: { select: { id: true, name: true, email: true, phoneNumber: true } },
          service: { select: { id: true, name: true, code: true } },
          subService: { select: { id: true, titleEn: true, titleHi: true } },
          vendor: { select: { id: true, category: true } }
        }
      });

      if (linkedRequest) {
        if (isAdventureItem(linkedRequest)) {
          return res.status(400).json({
            success: false,
            message: 'Site Engineers never work in the Adventure category.'
          });
        }

        lead = await prisma.lead.findFirst({
          where: { originalRequestId: linkedRequest.id },
          include: {
            service: { select: { id: true, name: true, code: true } },
            subService: { select: { id: true, titleEn: true, titleHi: true } }
          }
        });

        if (!lead) {
          lead = await prisma.lead.create({
            data: {
              leadNumber: `LEAD-${Date.now().toString().slice(-8)}-${Math.floor(100 + Math.random() * 900)}`,
              source: 'INSPECTION',
              customerId: linkedRequest.userId || null,
              customerName: linkedRequest.user?.name || 'Customer',
              customerPhone: linkedRequest.user?.phoneNumber || '',
              customerEmail: linkedRequest.user?.email || null,
              customerAddress: linkedRequest.addressline || linkedRequest.location || null,
              serviceId: linkedRequest.serviceId || null,
              subServiceId: linkedRequest.subServiceId || null,
              serviceName: linkedRequest.servicecode || 'Construction Inspection',
              subServiceName: linkedRequest.subServiceCode || null,
              issueDescription: linkedRequest.issueDescription || null,
              mediaUrl: Array.isArray(linkedRequest.mediaUrl) ? linkedRequest.mediaUrl : [],
              propertyType: linkedRequest.propertyType || null,
              propertySize: linkedRequest.propertySize || null,
              location: linkedRequest.location || linkedRequest.addressline || null,
              city: await canonicalCityName(linkedRequest.city, 'Bhilwara'),
              latitude: linkedRequest.latitude ?? null,
              longitude: linkedRequest.longitude ?? null,
              preferredDate: linkedRequest.preferredDate || null,
              preferredTime: linkedRequest.preferredTime || null,
              status: 'SITE_VISITED',
              originalRequestId: linkedRequest.id,
              assignedToId: req.user.staffId || req.user.id,
              assignedAt: new Date(),
              statusHistory: {
                create: {
                  fromStatus: 'NONE',
                  toStatus: 'SITE_VISITED',
                  changedBy: req.user.name || 'Civil Engineer',
                  notes: `Lead auto-linked from request ${linkedRequest.requestNumber} during BOQ creation`
                }
              }
            },
            include: {
              service: { select: { id: true, name: true, code: true } },
              subService: { select: { id: true, titleEn: true, titleHi: true } }
            }
          });
        }
      }
    }

    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead or inspection request not found' });
    }

    if (isAdventureItem(lead)) {
      return res.status(400).json({
        success: false,
        message: 'Site Engineers never work in the Adventure category.'
      });
    }

    const engineerId = req.user.staffId || req.user.id;
    const engineerName = req.user.name || 'Civil Engineer';
    const materialCreateRows = materials.map(m => ({
      materialName: m.materialName || 'Material Item',
      materialCategory: m.materialCategory || 'General',
      specification: m.specification || null,
      quantity: parseFloat(m.quantity) || 1,
      unit: m.unit || 'Pieces',
      estimatedRate: m.estimatedRate ? parseFloat(m.estimatedRate) : null,
      notes: m.notes || null,
      status: 'PENDING'
    }));
    const laborCreateRows = labors.map(l => ({
      laborType: l.laborType || 'Mason',
      laborCategory: l.laborCategory || 'Civil',
      numberOfWorkers: parseInt(l.numberOfWorkers, 10) || 1,
      durationDays: l.durationDays ? parseInt(l.durationDays, 10) : null,
      skillLevel: l.skillLevel || 'Skilled',
      description: l.description || null,
      estimatedRate: l.estimatedRate ? parseFloat(l.estimatedRate) : null,
      status: 'PENDING'
    }));

    const existingAnalysis = await prisma.requirementAnalysis.findUnique({
      where: { leadId: lead.id }
    });

    const analysis = existingAnalysis
      ? await prisma.$transaction(async (tx) => {
          await tx.materialRequirement.deleteMany({ where: { requirementAnalysisId: existingAnalysis.id } });
          await tx.laborRequirement.deleteMany({ where: { requirementAnalysisId: existingAnalysis.id } });
          return tx.requirementAnalysis.update({
            where: { id: existingAnalysis.id },
            data: {
              engineerId,
              siteNotes: siteNotes || null,
              sitePhotos: Array.isArray(sitePhotos) ? sitePhotos : existingAnalysis.sitePhotos,
              siteVideos: Array.isArray(siteVideos) ? siteVideos : existingAnalysis.siteVideos,
              inspectionDate: inspectionDate ? new Date(inspectionDate) : new Date(),
              estimatedBudget: estimatedBudget ? parseFloat(estimatedBudget) : null,
              estimatedDuration: estimatedDuration || null,
              materialRequirements: { create: materialCreateRows },
              laborRequirements: { create: laborCreateRows }
            },
            include: {
              engineer: { select: { id: true, name: true, phone: true } },
              materialRequirements: true,
              laborRequirements: true
            }
          });
        })
      : await prisma.requirementAnalysis.create({
          data: {
            leadId: lead.id,
            engineerId,
            siteNotes: siteNotes || null,
            sitePhotos: Array.isArray(sitePhotos) ? sitePhotos : [],
            siteVideos: Array.isArray(siteVideos) ? siteVideos : [],
            inspectionDate: inspectionDate ? new Date(inspectionDate) : new Date(),
            estimatedBudget: estimatedBudget ? parseFloat(estimatedBudget) : null,
            estimatedDuration: estimatedDuration || null,
            materialRequirements: { create: materialCreateRows },
            laborRequirements: { create: laborCreateRows }
          },
          include: {
            engineer: { select: { id: true, name: true, phone: true } },
            materialRequirements: true,
            laborRequirements: true
          }
        });

    // Advance Lead status to REQUIREMENTS_CREATED
    await prisma.lead.update({
      where: { id: lead.id },
      data: {
        status: 'REQUIREMENTS_CREATED',
        statusHistory: {
          create: {
            fromStatus: lead.status,
            toStatus: 'REQUIREMENTS_CREATED',
            changedBy: engineerName,
            notes: `Requirement analysis created by Civil Engineer ${engineerName} (${materials.length} material items, ${labors.length} labor trades)`
          }
        }
      }
    });

    // Sync linked ServiceRequest status if still awaiting estimation
    const targetRequestId = linkedRequest?.id || lead.originalRequestId;
    if (targetRequestId) {
      await prisma.serviceRequest.updateMany({
        where: {
          id: targetRequestId,
          status: { in: ['SUBMITTED', 'AUDIT_SCHEDULED', 'SITE_AUDIT'] }
        },
        data: { status: 'ESTIMATING' }
      }).catch(() => {});
    }

    // Notify Purchase Person & Super Admin in real-time
    try {
      const io = req.app.get('io');
      if (io) {
        io.emit('requirements_created', {
          leadId: lead.id,
          leadNumber: lead.leadNumber,
          engineerName,
          materialCount: materials.length,
          laborCount: labors.length
        });
      }
    } catch (e) {}

    return res.status(201).json({
      success: true,
      message: 'Requirement analysis created successfully and routed to Purchase Person & Labor teams',
      analysis
    });
  } catch (error) {
    console.error('Create requirement analysis error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create requirement analysis',
      error: error.message
    });
  }
}

/**
 * Get Requirement Analysis by Lead ID
 */
async function getRequirementsByLead(req, res) {
  try {
    const { leadId } = req.params;

    let resolvedLeadId = leadId;
    let analysis = await prisma.requirementAnalysis.findUnique({
      where: { leadId: resolvedLeadId },
      include: {
        engineer: { select: { id: true, name: true, phone: true, email: true } },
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
    });

    if (!analysis) {
      const linkedLead = await prisma.lead.findFirst({ where: { originalRequestId: leadId } });
      if (linkedLead) {
        analysis = await prisma.requirementAnalysis.findUnique({
          where: { leadId: linkedLead.id },
          include: {
            engineer: { select: { id: true, name: true, phone: true, email: true } },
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
        });
      }
    }

    if (!analysis) {
      return res.status(200).json({
        success: true,
        analysis: null,
        message: 'No requirement analysis found for this lead'
      });
    }

    return res.status(200).json({
      success: true,
      analysis
    });
  } catch (error) {
    console.error('Get requirements error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch requirements',
      error: error.message
    });
  }
}

/**
 * Add items to existing requirement analysis
 */
async function addMaterialItem(req, res) {
  try {
    const { analysisId } = req.params;
    const { materialName, materialCategory, specification, quantity, unit, estimatedRate, notes } = req.body;

    const item = await prisma.materialRequirement.create({
      data: {
        requirementAnalysisId: analysisId,
        materialName,
        materialCategory: materialCategory || 'General',
        specification: specification || null,
        quantity: parseFloat(quantity) || 1,
        unit: unit || 'Pieces',
        estimatedRate: estimatedRate ? parseFloat(estimatedRate) : null,
        notes: notes || null
      }
    });

    return res.status(201).json({ success: true, item });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

async function addLaborItem(req, res) {
  try {
    const { analysisId } = req.params;
    const { laborType, laborCategory, numberOfWorkers, durationDays, skillLevel, description, estimatedRate } = req.body;

    const item = await prisma.laborRequirement.create({
      data: {
        requirementAnalysisId: analysisId,
        laborType,
        laborCategory: laborCategory || 'Civil',
        numberOfWorkers: parseInt(numberOfWorkers, 10) || 1,
        durationDays: durationDays ? parseInt(durationDays, 10) : null,
        skillLevel: skillLevel || 'Skilled',
        description: description || null,
        estimatedRate: estimatedRate ? parseFloat(estimatedRate) : null
      }
    });

    return res.status(201).json({ success: true, item });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = {
  createRequirementAnalysis,
  getRequirementsByLead,
  addMaterialItem,
  addLaborItem
};

