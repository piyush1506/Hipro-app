const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const prisma = require('../prisma');
const { listVendorJobs } = require('../services/vendorJobs');
const {
  authenticate,
  requireAdmin,
  requireVendor,
  preventVendorIDOR,
} = require('../middleware/auth');

function getWeekendPayoutInfo(now = new Date()) {
  // Evaluate payout window in IST (Asia/Kolkata)
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istNow = new Date(now.getTime() + istOffsetMs);
  const day = istNow.getUTCDay(); // 0 = Sun, 6 = Sat
  const isPayoutWindowOpen = day === 0 || day === 6;
  const daysUntilSat = isPayoutWindowOpen ? 0 : (6 - day);
  const nextDate = new Date(istNow.getTime() + daysUntilSat * 24 * 60 * 60 * 1000);
  const nextPayoutDate = nextDate.toISOString().slice(0, 10);
  return { isPayoutWindowOpen, nextPayoutDate, schedule: "WEEKLY_WEEKEND" };
}

function maskAccountNumber(num) {
  const s = String(num || '').trim();
  if (s.length <= 4) return s;
  return '•'.repeat(Math.max(0, s.length - 4)) + s.slice(-4);
}

async function computeVendorPaymentSummary(vendorId) {
  const [vendor, jobs, payouts] = await Promise.all([
    prisma.vendor.findUnique({
      where: { id: vendorId },
      select: {
        id: true,
        name: true,
        businessName: true,
        phone: true,
        bankName: true,
        accountNumber: true,
        ifscCode: true,
      },
    }),
    listVendorJobs(prisma, vendorId),
    prisma.$queryRawUnsafe(
      `SELECT id, "vendorId", amount, status, "bankName", "accountNumber", "ifscCode", "referenceNo", note, "requestedAt", "processedAt"
       FROM "VendorPayout"
       WHERE "vendorId" = $1
       ORDER BY "requestedAt" DESC`,
      vendorId
    ).catch(() => []),
  ]);

  let totalEarnings = 0;
  let pendingJobsAmount = 0;
  let completedJobsCount = 0;

  const earningsHistory = jobs.map((j) => {
    const amount = Number(j.quotePrice) || 0;
    const status = String(j.status || '').toUpperCase();
    if (status === 'COMPLETED') {
      totalEarnings += amount;
      completedJobsCount += 1;
    } else if (['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(status)) {
      pendingJobsAmount += amount;
    }
    return {
      id: j.id,
      requestNumber: j.requestNumber || j.bookingId || j.id,
      type: j.type || 'JOB',
      serviceName: j.serviceName || 'Assigned Work',
      customerName: j.customerName || '',
      status,
      amount,
      date: j.updatedAt || j.createdAt || null,
    };
  });

  const normalizedPayouts = (Array.isArray(payouts) ? payouts : []).map((p) => ({
    ...p,
    amount: Number(p.amount) || 0,
    maskedAccount: maskAccountNumber(p.accountNumber),
  }));

  const totalPaidOut = normalizedPayouts
    .filter((p) => String(p.status).toUpperCase() === 'PAID')
    .reduce((sum, p) => sum + p.amount, 0);

  const pendingPayoutAmount = normalizedPayouts
    .filter((p) => ['PENDING', 'APPROVED'].includes(String(p.status).toUpperCase()))
    .reduce((sum, p) => sum + p.amount, 0);

  const payoutInfo = getWeekendPayoutInfo();
  const settledBalance = Math.max(
    0,
    Number((totalEarnings - totalPaidOut - pendingPayoutAmount).toFixed(2))
  );
  // Earnings after OTP completion stay held until the weekend payout window (Sat-Sun IST)
  const onHoldUntilWeekend = payoutInfo.isPayoutWindowOpen ? 0 : settledBalance;
  const availableBalance = payoutInfo.isPayoutWindowOpen ? settledBalance : 0;

  return {
    vendor,
    payoutPolicy: payoutInfo,
    summary: {
      totalEarnings: Number(totalEarnings.toFixed(2)),
      pendingJobsAmount: Number(pendingJobsAmount.toFixed(2)),
      totalPaidOut: Number(totalPaidOut.toFixed(2)),
      pendingPayoutAmount: Number(pendingPayoutAmount.toFixed(2)),
      settledBalance,
      onHoldUntilWeekend,
      availableBalance,
      completedJobsCount,
      totalJobsCount: jobs.length,
    },
    bankAccount: {
      bankName: vendor?.bankName || '',
      accountNumber: vendor?.accountNumber || '',
      maskedAccount: maskAccountNumber(vendor?.accountNumber),
      ifscCode: vendor?.ifscCode || '',
      isComplete: Boolean(
        vendor?.bankName && vendor?.accountNumber && vendor?.ifscCode
      ),
    },
    payouts: normalizedPayouts,
    earningsHistory,
  };
}

// GET /api/v1/vendor-payments/me — Vendor payment summary, bank details & history
router.get('/me', authenticate, requireVendor, preventVendorIDOR, async (req, res) => {
  try {
    const vendorId = req.vendorId || req.user?.vendorId || req.user?.id;
    const data = await computeVendorPaymentSummary(vendorId);
    if (!data.vendor) {
      return res.status(404).json({ success: false, message: 'Vendor not found' });
    }
    return res.json({ success: true, ...data });
  } catch (err) {
    console.error('[vendor-payments/me]', err);
    return res.status(500).json({ success: false, message: 'Failed to load payment details' });
  }
});

// PATCH /api/v1/vendor-payments/bank — Save or update vendor bank details
router.patch('/bank', authenticate, requireVendor, preventVendorIDOR, async (req, res) => {
  try {
    const vendorId = req.vendorId || req.user?.vendorId || req.user?.id;
    const bankName = String(req.body?.bankName || '').trim();
    const accountNumber = String(req.body?.accountNumber || '').replace(/\s+/g, '').trim();
    const ifscCode = String(req.body?.ifscCode || '').trim().toUpperCase();

    if (!bankName || !accountNumber || !ifscCode) {
      return res.status(400).json({
        success: false,
        message: 'Bank name, account number, and IFSC code are required',
      });
    }
    if (accountNumber.length < 8 || accountNumber.length > 22) {
      return res.status(400).json({
        success: false,
        message: 'Enter a valid bank account number',
      });
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode)) {
      return res.status(400).json({
        success: false,
        message: 'Enter a valid 11-character IFSC code (e.g. HDFC0001234)',
      });
    }

    const updated = await prisma.vendor.update({
      where: { id: vendorId },
      data: { bankName, accountNumber, ifscCode },
      select: { bankName: true, accountNumber: true, ifscCode: true },
    });

    return res.json({
      success: true,
      message: 'Bank details saved successfully',
      bankAccount: {
        ...updated,
        maskedAccount: maskAccountNumber(updated.accountNumber),
        isComplete: true,
      },
    });
  } catch (err) {
    console.error('[vendor-payments/bank]', err);
    return res.status(500).json({ success: false, message: 'Failed to save bank details' });
  }
});

// POST /api/v1/vendor-payments/payout-request — Request payout from available balance
router.post('/payout-request', authenticate, requireVendor, preventVendorIDOR, async (req, res) => {
  try {
    const vendorId = req.vendorId || req.user?.vendorId || req.user?.id;
    const amount = Number(req.body?.amount);
    const note = String(req.body?.note || '').trim().slice(0, 300);

    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Enter a valid payout amount' });
    }

    const data = await computeVendorPaymentSummary(vendorId);
    if (!data.vendor) {
      return res.status(404).json({ success: false, message: 'Vendor not found' });
    }
    if (!data.payoutPolicy?.isPayoutWindowOpen) {
      return res.status(400).json({
        success: false,
        code: 'WEEKEND_PAYOUT_ONLY',
        nextPayoutDate: data.payoutPolicy?.nextPayoutDate,
        message: `Completed job earnings are not immediately withdrawable. Payouts are released on weekends (Sat–Sun). Next payout date: ${data.payoutPolicy?.nextPayoutDate}.`,
      });
    }
    if (!data.bankAccount.isComplete) {
      return res.status(400).json({
        success: false,
        message: 'Please save your Bank Name, Account Number, and IFSC code first',
      });
    }
    if (amount > data.summary.availableBalance) {
      return res.status(400).json({
        success: false,
        message: `Amount exceeds available balance (₹${data.summary.availableBalance.toLocaleString('en-IN')})`,
      });
    }

    const id = 'payout_' + crypto.randomUUID();
    await prisma.$executeRawUnsafe(
      `INSERT INTO "VendorPayout" (id, "vendorId", amount, status, "bankName", "accountNumber", "ifscCode", note, "requestedAt")
       VALUES ($1, $2, $3, 'PENDING', $4, $5, $6, $7, NOW())`,
      id,
      vendorId,
      Number(amount.toFixed(2)),
      data.bankAccount.bankName,
      data.bankAccount.accountNumber,
      data.bankAccount.ifscCode,
      note || null
    );

    const io = req.app.get('io');
    if (io) {
      io.to('admin_room').emit('vendor_payout_requested', {
        id,
        vendorId,
        vendorName: data.vendor.businessName || data.vendor.name,
        amount: Number(amount.toFixed(2)),
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Payout request submitted successfully',
      payoutId: id,
    });
  } catch (err) {
    console.error('[vendor-payments/payout-request]', err);
    return res.status(500).json({ success: false, message: 'Failed to submit payout request' });
  }
});

// GET /api/v1/vendor-payments/admin — List all vendor payout requests (Admin)
router.get('/admin', authenticate, requireAdmin, async (req, res) => {
  try {
    const statusFilter = String(req.query.status || '').trim().toUpperCase();
    const rows = await prisma.$queryRawUnsafe(
      `SELECT p.id, p."vendorId", p.amount, p.status, p."bankName", p."accountNumber", p."ifscCode",
              p."referenceNo", p.note, p."requestedAt", p."processedAt",
              v.name AS "vendorName", v."businessName", v.phone AS "vendorPhone"
       FROM "VendorPayout" p
       LEFT JOIN "Vendor" v ON v.id = p."vendorId"
       ORDER BY p."requestedAt" DESC`
    );
    const filtered = ['PENDING', 'APPROVED', 'PAID', 'REJECTED'].includes(statusFilter)
      ? rows.filter((r) => String(r.status).toUpperCase() === statusFilter)
      : rows;
    return res.json({
      success: true,
      total: filtered.length,
      data: filtered.map((r) => ({ ...r, amount: Number(r.amount) || 0 })),
    });
  } catch (err) {
    console.error('[vendor-payments/admin]', err);
    return res.status(500).json({ success: false, message: 'Failed to load payout requests' });
  }
});

// PATCH /api/v1/vendor-payments/admin/:id — Approve, mark Paid, or Reject payout
router.patch('/admin/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const status = String(req.body?.status || '').trim().toUpperCase();
    const referenceNo = String(req.body?.referenceNo || '').trim().slice(0, 120);
    const note = String(req.body?.note || '').trim().slice(0, 300);

    if (!['APPROVED', 'PAID', 'REJECTED'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be APPROVED, PAID, or REJECTED',
      });
    }

    await prisma.$executeRawUnsafe(
      `UPDATE "VendorPayout"
       SET status = $1,
           "referenceNo" = COALESCE(NULLIF($2, ''), "referenceNo"),
           note = COALESCE(NULLIF($3, ''), note),
           "processedAt" = CASE WHEN $1 IN ('PAID', 'REJECTED') THEN NOW() ELSE "processedAt" END
       WHERE id = $4`,
      status,
      referenceNo,
      note,
      id
    );

    return res.json({
      success: true,
      message: `Payout marked as ${status}`,
      id,
      status,
    });
  } catch (err) {
    console.error('[vendor-payments/admin/:id]', err);
    return res.status(500).json({ success: false, message: 'Failed to update payout status' });
  }
});

module.exports = router;
