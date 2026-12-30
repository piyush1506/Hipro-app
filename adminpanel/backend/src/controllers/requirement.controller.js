const { runTransaction, fail, report } = require('../services/procurementTransaction');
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

    if (!Array.isArray(materials) || !Array.isArray(labors)) fail(400, 'Invalid BOQ lines.');
    const engineerId = req.user.staffId || req.user.id;
    const engineerName = req.user.name || 'Civil Engineer';
    const materialCreateRows = materials.map((m) => ({
      materialName: m.materialName || 'Material Item',
      materialCategory: m.materialCategory || 'General',
      specification: m.specification || null,
      quantity: parseFloat(m.quantity) || 1,
      unit: m.unit || 'Pieces',
      estimatedRate: m.estimatedRate ? parseFloat(m.estimatedRate) : null,
      notes: m.notes || null,
      status: 'PENDING'
    }));
    const laborCreateRows = labors.map((l) => ({
      laborType: l.laborType || 'Mason',
      laborCategory: l.laborCategory || 'Civil',
      numberOfWorkers: parseInt(l.numberOfWorkers, 10) || 1,
      durationDays: l.durationDays ? parseInt(l.durationDays, 10) : null,
      skillLevel: l.skillLevel || 'Skilled',
      description: l.description || null,
      estimatedRate: l.estimatedRate ? parseFloat(l.estimatedRate) : null,
      status: 'PENDING'
    }));

    const analysis = await runTransaction(async (tx) => {
      const lines = { include: { _count: { select: { rfqs: true } } } };
      const existing = await tx.requirementAnalysis.findUnique({
        where: { leadId: lead.id },
        include: { materialRequirements: lines, laborRequirements: lines }
      });
      const version = req.body.analysisVersion;
      if (version !== undefined && (existing?.updatedAt.toISOString() ?? null) !== version)
        fail(409, 'This BOQ has changed. Reload it before saving.');
      const data = {
        engineerId,
        siteNotes: siteNotes || null,
        sitePhotos: Array.isArray(req.body.sitePhotos) ? sitePhotos : existing?.sitePhotos || [],
        siteVideos: Array.isArray(req.body.siteVideos) ? siteVideos : existing?.siteVideos || [],
        inspectionDate: inspectionDate ? new Date(inspectionDate) : existing?.inspectionDate || new Date(),
        estimatedBudget: estimatedBudget ? Number(estimatedBudget) : null,
        estimatedDuration: estimatedDuration || null
      };
      const include = {
        engineer: { select: { id: true, name: true, phone: true } },
        materialRequirements: true,
        laborRequirements: true
      };
      if (!existing) {
        if (!materials.length && !labors.length) fail(400, 'Enter a material or labour line.');
        if ([...materials, ...labors].some((row) => row.id))
          fail(409, 'BOQ lines belong to another lead. Reload the form.');
        const created = await tx.requirementAnalysis.create({
          data: {
            ...data,
            leadId: lead.id,
            materialRequirements: { create: materialCreateRows },
            laborRequirements: { create: laborCreateRows }
          },
          include
        });
        await tx.lead.update({
          where: { id: lead.id },
          data: {
            status: 'REQUIREMENTS_CREATED',
            statusHistory: {
              create: {
                fromStatus: lead.status,
                toStatus: 'REQUIREMENTS_CREATED',
                changedBy: engineerName,
                notes: 'Created material and labour BOQ'
              }
            }
          }
        });
        return created;
      }
      const awarded = [...existing.materialRequirements, ...existing.laborRequirements].some(
        (r) => r.assignedVendorId
      );
      async function reconcile(table, previous, submitted, rows) {
        const remaining = new Map(previous.map((row) => [row.id, row]));
        const locked = (r) => r._count.rfqs > 0 || r.assignedVendorId || r.status !== 'PENDING';
        for (const [index, row] of rows.entries()) {
          const id = submitted[index].id;
          if (!id) {
            if (awarded) fail(409, 'Cannot add new lines after a vendor award.');
            await table.create({ data: { ...row, requirementAnalysisId: existing.id } });
            continue;
          }
          const old = remaining.get(id);
          if (!old) fail(409, 'Unknown or repeated BOQ line. Reload the selected lead.');
          remaining.delete(id);
          const changes = { ...row };
          delete changes.status;
          if (locked(old)) {
            const changed = Object.entries(changes).some(([key, value]) => {
              if (key === 'skillLevel' && !old[key] && !submitted[index].skillLevel) return false;
              if (key === 'estimatedRate') return Number(old[key] ?? 0) !== Number(value ?? 0);
              return (old[key] ?? '') !== (value ?? '');
            });
            if (changed) fail(409, 'A line with an RFQ or award cannot be changed. Keep its original scope.');
          } else await table.update({ where: { id }, data: changes });
        }
        for (const old of remaining.values()) {
          if (locked(old) || awarded) fail(409, 'Cannot remove a line with RFQs or from an awarded BOQ.');
          await table.delete({ where: { id: old.id } });
        }
      }
      if (
        !(req.body.materials ?? existing.materialRequirements).length &&
        !(req.body.labors ?? existing.laborRequirements).length
      ) {
        if (
          existing.materialRequirements.some((r) => r._count.rfqs) ||
          existing.laborRequirements.some((r) => r._count.rfqs)
        )
          fail(409, 'Cannot remove lines with RFQs.');
        fail(400, 'Keep at least one BOQ line.');
      }
      if (Array.isArray(req.body.materials))
        await reconcile(tx.materialRequirement, existing.materialRequirements, materials, materialCreateRows);
      if (Array.isArray(req.body.labors))
        await reconcile(tx.laborRequirement, existing.laborRequirements, labors, laborCreateRows);
      return tx.requirementAnalysis.update({ where: { id: existing.id }, data, include });
    });

    // Sync linked ServiceRequest status if still awaiting estimation
    const targetRequestId = linkedRequest?.id || lead.originalRequestId;
    if (targetRequestId) {
      await prisma.serviceRequest
        .updateMany({
          where: {
            id: targetRequestId,
            status: { in: ['SUBMITTED', 'AUDIT_SCHEDULED', 'SITE_AUDIT'] }
          },
          data: { status: 'ESTIMATING' }
        })
        .catch(() => {});
    }

    // Notify Purchase Person & Super Admin in real-time
    try {
      const io = req.app.get('io');
      if (io) {
        io.to('procurement').emit('requirements_created', {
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
    if (error.httpStatus) return report(res, error);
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
                    vendor: {
                      select: { id: true, name: true, businessName: true, rating: true, phone: true }
                    }
                  }
                }
              }
            },
            laborRequirements: {
              include: {
                assignedVendor: { select: { id: true, name: true, businessName: true, phone: true } },
                rfqs: {
                  include: {
                    vendor: {
                      select: { id: true, name: true, businessName: true, rating: true, phone: true }
                    }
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
    const {
      laborType,
      laborCategory,
      numberOfWorkers,
      durationDays,
      skillLevel,
      description,
      estimatedRate
    } = req.body;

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
