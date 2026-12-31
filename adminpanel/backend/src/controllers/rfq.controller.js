const prisma = require('../prisma');
const { isVendorApproved } = require('../middleware/auth');

const { runTransaction, fail, report } = require('../services/procurementTransaction');
const { randomUUID } = require('node:crypto');
const openStatuses = ['SENT', 'VIEWED', 'QUOTED'];
const normalize = (value) =>
  String(value || '')
    .trim()
    .toLowerCase();
const closed = (line) =>
  line.assignedVendorId || !['PENDING', 'RFQ_SENT', 'QUOTATIONS_RECEIVED'].includes(line.status);
// Empanelment uses trade families while the BOQ uses item categories.
// Broad suppliers require an explicit purchaser selection, never automatic dispatch.
function tradeMatch(vendor, type, line) {
  const material = type === 'MATERIAL';
  const category = normalize(material ? line.materialCategory : line.laborCategory);
  const labels = (material ? vendor.materialCategories : vendor.laborCategories)?.map(normalize) || [];
  if (!category) return null;
  if (labels.includes(category)) return 'Category match';
  if (!material && category === 'civil' && labels.includes('civil construction')) return 'Civil Construction';
  if (!material && category === 'carpentry') {
    const skills = [vendor.specialization, vendor.primaryRole, vendor.skillsDetails].filter(Boolean).join(' ');
    if (/\b(carpenter|carpenters|carpentry|woodwork|woodworking|badhai)\b|बढ़ई/i.test(skills))
      return 'Carpentry skill';
  }
  if (material && category === 'cement & concrete' && /\b(cement|concrete)\b/i.test(vendor.specialization || ''))
    return 'Cement & Concrete';
  if (material && labels.includes('material supply')) return 'General supplier · confirm item availability';
  return null;
}

function eligible(vendor, type, line) {
  const material = type === 'MATERIAL';
  const category = normalize(material ? line.materialCategory : line.laborCategory);
  return (
    normalize(vendor.status) === 'active' &&
    isVendorApproved(vendor) &&
    !normalize(vendor.category).includes('adventure') &&
    [type, 'BOTH'].includes(vendor.vendorType) &&
    !!category &&
    Boolean(tradeMatch(vendor, type, line))
  );
}

async function requirement(db, type, id) {
  if (!['MATERIAL', 'LABOR'].includes(type) || !id) fail(400, 'Select a material or labour requirement.');
  const material = type === 'MATERIAL';
  const table = material ? db.materialRequirement : db.laborRequirement;
  const where = material ? { materialRequirementId: id } : { laborRequirementId: id };
  const line = await table.findUnique({
    where: { id },
    include: {
      requirementAnalysis: { include: { lead: true } },
      rfqs: { select: { id: true, status: true, vendorId: true, expiresAt: true } }
    }
  });
  if (!line) fail(404, 'Requirement not found.');
  return { line, table, where, lead: line.requirementAnalysis.lead };
}
function active(r) {
  return openStatuses.includes(r.status) && (!r.expiresAt || r.expiresAt > new Date());
}
async function candidates(db, type, line, ids) {
  const vendors = await db.vendor.findMany({
    where: { vendorType: { in: [type, 'BOTH'] }, ...(ids ? { id: { in: ids } } : {}) },
    select: {
      id: true,
      businessName: true,
      name: true,
      city: true,
      phone: true,
      experience: true,
      rating: true,
      category: true,
      vendorType: true,
      status: true,
      empanelmentStatus: true,
      documentsVerified: true,
      specialization: true,
      primaryRole: true,
      skillsDetails: true,
      materialCategories: true,
      laborCategories: true
    }
  });
  const invited = new Set(line.rfqs.filter(active).map((r) => r.vendorId));
  return vendors.filter((v) => eligible(v, type, line) && !invited.has(v.id));
}
async function matchingVendors(req, res) {
  try {
    const { type, requirementId } = req.query;
    const { line } = await requirement(prisma, type, requirementId);
    const vendors = closed(line) ? [] : await candidates(prisma, type, line);
    return res.json({ success: true, vendors: vendors.map(v => ({
      id:v.id, name:v.name, businessName:v.businessName, city:v.city, vendorType:v.vendorType,
      rating:v.rating, experience:v.experience, specialization:v.specialization, matchLabel: tradeMatch(v, type, line)
    })) });
  } catch (error) {
    return report(res, error);
  }
}
function signal(req, room, event, payload) {
  try {
    req.app.get('io')?.to(room).emit(event, payload);
  } catch (error) {
    console.warn('RFQ notification failed', error.message);
  }
}

function notifyInbox(req, r) {
  signal(req, 'vendor_' + r.vendorId, 'new_rfq', {id:r.id});
  Promise.resolve().then(() => require('../services/vendorPush').notifyVendor(r.vendorId, 'rfqs'))
    .catch(error => console.warn('RFQ push unavailable', error.message));
}

// A receipt confirms that the vendor app loaded this send, not that a person read it.
async function receiveRFQs(req, res) {
  try {
    const receipts = req.body?.receipts;
    if (!req.vendorId || !Array.isArray(receipts) || !receipts.length || receipts.length > 100 ||
        receipts.some(r => !r || typeof r.id !== 'string' || !r.id || !Number.isSafeInteger(r.version) || r.version < 0))
      fail(400, 'Invalid RFQ receipts.');
    const now = new Date();
    const result = await prisma.rFQ.updateMany({
      where: {
        vendorId:req.vendorId, receivedAt:null, status:{in:['SENT','VIEWED']},
        AND: [
          {OR:receipts.map(r=>({id:r.id,resendCount:r.version}))},
          {OR:[{expiresAt:null},{expiresAt:{gt:now}}]}
        ]
      },
      data:{receivedAt:now}
    });
    if (result.count) signal(req,'procurement','rfq_changed',{});
    return res.json({success:true,count:result.count});
  } catch(error) {return report(res,error);}
}

async function resendRFQ(req,res) {
  try {
    const version = req.body?.version;
    if (!Number.isSafeInteger(version) || version < 0) fail(400,'Refresh RFQ details.');
    const updated = await runTransaction(async db => {
      const r = await db.rFQ.findUnique({where:{id:req.params.id}, include:{vendor:true}});
      if (!r) fail(404,'RFQ not found.');
      if (r.type !== req.body.type) fail(400,'Incorrect RFQ type.');
      const requirementId = r.materialRequirementId || r.laborRequirementId;
      const {line} = await requirement(db,r.type,requirementId);
      if (closed(line) || !active(r) || !['SENT','VIEWED'].includes(r.status) ||
          line.rfqs.some(other=>other.status==='ACCEPTED'))
        fail(409,'Only pending RFQs can be resent.');
      if (!eligible(r.vendor,r.type,line)) fail(409,'Vendor is no longer eligible.');
      if (r.resendCount !== version) fail(409,'Already resent. Refresh RFQ details.');
      return db.rFQ.update({
        where:{id:r.id},
        data:{lastResentAt:new Date(),resendCount:{increment:1},receivedAt:null,status:'SENT'},
        select:{id:true,rfqNumber:true,vendorId:true,materialRequirementId:true,laborRequirementId:true,
          lastResentAt:true,resendCount:true,status:true,receivedAt:true}
      });
    });
    notifyInbox(req,updated);
    signal(req,'procurement','rfq_changed',{requirementId:updated.materialRequirementId || updated.laborRequirementId});
    return res.json({success:true,rfq:updated});
  } catch(error) {return report(res,error);}
}

async function sendRFQ(req, res) {
  try {
    const { type, requirementId, vendorIds, expiresAt } = req.body;
    if (
      !Array.isArray(vendorIds) ||
      !vendorIds.length ||
      vendorIds.some((id) => typeof id !== 'string' || !id.trim())
    )
      fail(400, 'Select at least one vendor.');
    const ids = [...new Set(vendorIds)];
    const expiry = expiresAt ? new Date(expiresAt) : null;
    if (expiry && !(expiry > new Date())) fail(400, 'Choose a future expiry.');
    const rfqs = await runTransaction(async (db) => {
      const { line, table, lead, where } = await requirement(db, type, requirementId);
      if (closed(line)) fail(409, 'This requirement is closed.');
      const staffId = req.user.staffId || req.user.id;
      const select = { id: true };
      let staff = staffId && (await db.staffMember.findUnique({ where: { id: staffId }, select }));
      if (!staff && req.user.email)
        staff = await db.staffMember.findUnique({ where: { email: req.user.email }, select });
      if (!staff) fail(403, 'Sign in with a staff account.');
      const vendors = await candidates(db, type, line, ids);
      if (!vendors.length)
        fail(409, 'No new eligible vendors. Check approval, category and prior invitations.');
      // Close timed-out invitations before opening a fresh round.
      const stale = line.rfqs.filter((r) => openStatuses.includes(r.status) && !active(r));
      if (stale.length)
        await db.rFQ.updateMany({
          where: { id: { in: stale.map((r) => r.id) } },
          data: { status: 'EXPIRED' }
        });
      const created = [];
      for (const vendor of vendors) {
        created.push(
          await db.rFQ.create({
            data: {
              ...where,
              type,
              sentById: staff.id,
              vendorId: vendor.id,
              rfqNumber: 'RFQ-' + randomUUID().slice(0, 18).toUpperCase(),
              status: 'SENT',
              expiresAt: expiry
            }
          })
        );
      }
      if (line.status === 'PENDING')
        await table.update({ where: { id: line.id }, data: { status: 'RFQ_SENT' } });
      if (lead.status === 'REQUIREMENTS_CREATED') {
        await db.lead.update({
          where: { id: lead.id },
          data: {
            status: 'PROCUREMENT_IN_PROGRESS',
            statusHistory: {
              create: {
                fromStatus: lead.status,
                toStatus: 'PROCUREMENT_IN_PROGRESS',
                changedBy: req.user.name || 'Purchaser',
                notes: `Sent ${created.length} RFQ(s)`
              }
            }
          }
        });
      }
      return created;
    });
    for (const r of rfqs) notifyInbox(req, r);
    signal(req, 'procurement', 'rfq_changed', { requirementId });
    const skipped = vendorIds.length - rfqs.length;
    return res
      .status(201)
      .json({
        success: true,
        rfqs,
        skipped,
        message: `Saved in ${rfqs.length} vendor inbox(es).${skipped ? ` Skipped ${skipped} duplicate or ineligible selection(s).` : ''}`
      });
  } catch (error) {
    return report(res, error);
  }
}

async function respondToRFQ(req, res) {
  try {
    const { id } = req.params;
    const { quotedPrice, quotedTimeline, quotedNotes, qualityDetails, attachments } = req.body;
    const price = Number(quotedPrice);
    if (!['number', 'string'].includes(typeof quotedPrice) || !Number.isFinite(price) || price <= 0)
      fail(400, 'Enter a positive quoted price.');
    const rfq = await runTransaction(async (db) => {
      const r = await db.rFQ.findUnique({ where: { id }, include: { vendor: true } });
      if (!r) fail(404, 'RFQ not found.');
      if ((req.vendorId || req.user.vendorId || req.user.id) !== r.vendorId || !isVendorApproved(r.vendor))
        fail(403, 'An approved invited vendor is required.');
      const { line, table } = await requirement(db, r.type, r.materialRequirementId || r.laborRequirementId);
      if (!active(r) || closed(line)) fail(409, 'This RFQ is closed or expired.');
      const updated = await db.rFQ.update({
        where: { id },
        data: {
          status: 'QUOTED',
          quotedPrice: price,
          quotedTimeline: quotedTimeline || null,
          quotedNotes: quotedNotes || null,
          qualityDetails: qualityDetails || null,
          attachments: Array.isArray(attachments) ? attachments : [],
          quotedAt: new Date()
        }
      });
      await table.update({ where: { id: line.id }, data: { status: 'QUOTATIONS_RECEIVED' } });
      return updated;
    });
    signal(req, 'procurement', 'rfq_quoted', {
      requirementId: rfq.materialRequirementId || rfq.laborRequirementId
    });
    signal(req, 'vendor_' + rfq.vendorId, 'rfq_changed', { id });
    return res.json({ success: true, rfq, message: 'Quotation submitted successfully' });
  } catch (error) {
    return report(res, error);
  }
}

async function assignVendorRFQ(req, res) {
  try {
    const workDueDate = req.body?.workDueDate ?? null;
    if (!require('../services/workSchedule').validDeadline(workDueDate))
      fail(400, 'Choose today or a future completion date.');
    const purchaserId = req.user?.role === 'PURCHASE_PERSON' ? req.user.staffId : undefined;
    const { id } = req.params;
    const result = await runTransaction(async (db) => {
      const r = await db.rFQ.findUnique({ where: { id }, include: { vendor: true } });
      if (!r) fail(404, 'RFQ not found.');
      const { line, where, table, lead } = await requirement(
        db,
        r.type,
        r.materialRequirementId || r.laborRequirementId
      );
      if (
        r.status !== 'QUOTED' ||
        !active(r) ||
        closed(line) ||
        !(r.quotedPrice > 0) ||
        !isVendorApproved(r.vendor) ||
        line.rfqs.some((other) => other.status === 'ACCEPTED')
      )
        fail(409, 'Select a current quotation from an approved vendor.');
      await db.rFQ.update({ where: { id }, data: { status: 'ACCEPTED', workDueDate: workDueDate || null, purchaserId } });
      await db.rFQ.updateMany({
        where: { ...where, id: { not: id }, status: { in: openStatuses } },
        data: { status: 'REJECTED' }
      });
      await table.update({
        where: { id: line.id },
        data: {
          assignedVendorId: r.vendorId,
          assignedPrice: r.quotedPrice,
          assignedAt: new Date(),
          status: 'VENDOR_ASSIGNED'
        }
      });
      const analysis = await db.requirementAnalysis.findUnique({
        where: { leadId: lead.id },
        include: { materialRequirements: true, laborRequirements: true }
      });
      const lines = [...analysis.materialRequirements, ...analysis.laborRequirements].filter(
        (item) => item.status !== 'CANCELLED'
      );
      const complete = lines.length > 0 && lines.every((item) => item.assignedVendorId);
      if (complete) {
        const actor = req.user.name || 'Purchaser';
        await db.lead.update({
          where: { id: lead.id },
          data: {
            status: 'VENDORS_ASSIGNED',
            statusHistory: {
              create: {
                fromStatus: lead.status,
                toStatus: 'VENDORS_ASSIGNED',
                changedBy: actor,
                notes: 'All BOQ lines awarded.'
              }
            }
          }
        });
        if (lead.originalRequestId) {
          // An independently assigned main contractor must keep ownership of the request.
          const supplierIds = new Set(lines.map((item) => item.assignedVendorId));
          const total = lines.reduce((sum, item) => sum + Math.round(item.assignedPrice * 100), 0) / 100;
          const original = await db.serviceRequest.findUnique({ where: { id: lead.originalRequestId } });
          if (original && !['CANCELLED', 'COMPLETED'].includes(original.status)) {
            const independent = Boolean(original.vendorId);
            const vendorFields = independent
              ? {}
              : supplierIds.size === 1
                ? { vendorId: r.vendorId, assignedVendorName: r.vendor.businessName || r.vendor.name }
                : { vendorId: null, assignedVendorName: `${supplierIds.size} BOQ vendors` };
            await db.serviceRequest.update({
              where: { id: original.id },
              data: {
                ...vendorFields,
                assignedQuotePrice: total,
                ...(!independent ? { assignedBy: actor } : {}),
                ...(!['IN_PROGRESS', 'ACTIVE'].includes(original.status) ? { status: 'ASSIGNED' } : {})
              }
            });
          }
        }
      }
      return { r, line, complete };
    });
    const { r, line, complete } = result;
    for (const vendorId of new Set(line.rfqs.map((x) => x.vendorId))) {
      signal(req, 'vendor_' + vendorId, vendorId === r.vendorId ? 'rfq_accepted' : 'rfq_changed', {
        requirementId: line.id
      });
    }
    signal(req, 'procurement', 'requirement_vendor_assigned', { requirementId: line.id });
    Promise.resolve()
      .then(() => require('../services/vendorPush').notifyVendor(r.vendorId, 'assigned'))
      .catch((error) => console.warn('Vendor notification failed', error.message));
    return res.json({
      success: true,
      message: 'Vendor assigned successfully',
      rfq: { id: r.id, status: 'ACCEPTED', vendorId: r.vendorId, quotedPrice: r.quotedPrice },
      allAssigned: complete
    });
  } catch (error) {
    return report(res, error);
  }
}

async function getVendorRFQs(req, res) {
  try {
    const vendorId = req.vendorId || req.user?.vendorId || req.user?.id;
    if (!vendorId || (req.query.vendorId && req.query.vendorId !== vendorId)) {
      return res.status(403).json({success:false,message:'Sign in again with the selected vendor account.'});
    }
    res.set?.('Cache-Control', 'private, no-store');
    const { status, type } = req.query;

    const isAdmin = req.user?.role === 'ADMIN' || req.user?.role === 'SUPER_ADMIN';
    if (!isAdmin && vendorId) {
      const vendor = await prisma.vendor.findUnique({
        where: { id: String(vendorId) },
        select: { id: true, status: true, empanelmentStatus: true, documentsVerified: true }
      });
      if (!isVendorApproved(vendor)) {
        return res.status(200).json({
          success: true,
          count: 0,
          rfqs: [],
          approvalRequired: true,
          empanelmentStatus: vendor?.empanelmentStatus || 'PENDING_VERIFICATION',
          message: 'Your vendor profile must be approved before viewing procurement RFQs.'
        });
      }
    }

    const where = { vendorId };
    if (status) where.status = status.toUpperCase();
    if (type) where.type = type.toUpperCase();

    const rfqs = await prisma.rFQ.findMany({
      where,
      include: {
        materialRequirement: {
          include: {
            requirementAnalysis: {
              include: {
                lead: {
                  select: {
                    leadNumber: true,
                    city: true,
                    preferredDate: true
                  }
                }
              }
            }
          }
        },
        laborRequirement: {
          include: {
            requirementAnalysis: {
              include: {
                lead: {
                  select: {
                    leadNumber: true,
                    city: true,
                    preferredDate: true
                  }
                }
              }
            }
          }
        }
      },
      orderBy: { sentAt: 'desc' }
    });

    return res.status(200).json({
      success: true,
      count: rfqs.length,
      rfqs: rfqs.sort((a,b) => (b.lastResentAt || b.sentAt) - (a.lastResentAt || a.sentAt))
        .map((r) => (openStatuses.includes(r.status) && !active(r) ? { ...r, status: 'EXPIRED' } : r))
    });
  } catch (error) {
    console.error('Get vendor RFQs error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch RFQs',
      error: error.message
    });
  }
}

async function compareRFQsForRequirement(req, res) {
  try {
    const { requirementId } = req.params;
    const { type } = req.query; // "MATERIAL" | "LABOR"

    if (type && !['MATERIAL', 'LABOR'].includes(type))
      return res.status(400).json({ success: false, message: 'Invalid requirement type' });
    const isMaterial = !type || type === 'MATERIAL';

    const where = isMaterial
      ? { materialRequirementId: requirementId }
      : { laborRequirementId: requirementId };

    const rfqs = await prisma.rFQ.findMany({
      where,
      include: {
        vendor: {
          select: {
            id: true,
            name: true,
            businessName: true,
            rating: true,
            ratingsCount: true,
            experience: true,
            city: true,
            phone: true,
            vendorType: true,
            materialCategories: true,
            laborCategories: true
          }
        }
      },
      orderBy: [{ status: 'asc' }, { quotedPrice: 'asc' }]
    });

    return res.status(200).json({
      success: true,
      count: rfqs.length,
      rfqs: rfqs
        .map((r) => (openStatuses.includes(r.status) && !active(r) ? { ...r, status: 'EXPIRED' } : r))
        .sort((a, b) => Number(b.status === 'QUOTED') - Number(a.status === 'QUOTED'))
    });
  } catch (error) {
    console.error('Compare RFQs error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to compare quotations',
      error: error.message
    });
  }
}

module.exports = {
  receiveRFQs, resendRFQ,
  matchingVendors,
  sendRFQ,
  getVendorRFQs,
  respondToRFQ,
  compareRFQsForRequirement,
  assignVendorRFQ
};
