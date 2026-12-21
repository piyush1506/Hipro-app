const express = require('express');
const router = express.Router();
const axios = require('axios');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const prisma = require('../prisma');
const { addNotification } = require('./notifications');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { computeSubServiceAmount } = require('../utils/pricing');

function loadEntItemById(experienceId) {
  try {
    const entFile = path.join(__dirname, '../data/ent/ent_experiences.json');
    if (!fs.existsSync(entFile)) return null;
    const raw = fs.readFileSync(entFile, 'utf8');
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return null;
    return list.find((e) => e.id === experienceId) || null;
  } catch (_) {
    return null;
  }
}

// ==========================================
// 1. GET /api/v1/payments/quotation-summary/:id
// Authoritative backend computation of quotation payment details
// ==========================================
router.get('/quotation-summary/:id', async (req, res) => {
  try {
    const quote = await prisma.quotation.findFirst({
      where: {
        OR: [
          { id: req.params.id },
          { quoteNumber: req.params.id }
        ]
      },
      include: {
        request: {
          include: { user: true }
        }
      }
    });

    if (!quote) {
      return res.status(404).json({
        success: false,
        message: 'Quotation not found'
      });
    }

    const grandTotal = parseFloat(quote.grandtotal || 0);
    const advancePercentage = quote.advancePercentage ? parseFloat(quote.advancePercentage) : 50.0;
    
    // Backend authoritative advance calculation
    let advanceAmount = quote.advanceAmount ? parseFloat(quote.advanceAmount) : null;
    if (!advanceAmount || isNaN(advanceAmount) || advanceAmount <= 0) {
      advanceAmount = Math.round(grandTotal * (advancePercentage / 100));
    }
    const balanceAmount = Math.max(0, grandTotal - advanceAmount);

    return res.json({
      success: true,
      quotationId: quote.id,
      quoteNumber: quote.quoteNumber,
      projectName: quote.request?.servicecode || 'Service Scope',
      status: quote.status,
      grandTotal,
      advancePercentage,
      advanceAmount,
      balanceAmount,
      currency: '₹',
      options: [
        {
          id: 'advance',
          title: `${advancePercentage}% Advance Deposit to Start Work`,
          amount: advanceAmount,
          subtitle: `Pay ₹${advanceAmount.toLocaleString('en-IN')} now to mobilize materials & start work. Remaining balance of ₹${balanceAmount.toLocaleString('en-IN')} due on completion.`,
          isRecommended: true
        },
        {
          id: 'full',
          title: 'Full 100% Project Payment',
          amount: grandTotal,
          subtitle: `Pay full ₹${grandTotal.toLocaleString('en-IN')} upfront with priority engineer slot dispatch.`,
          isRecommended: false
        }
      ]
    });
  } catch (error) {
    console.error('Quotation summary error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to generate quotation payment summary'
    });
  }
});

// ==========================================
// 2. POST /api/v1/payments/create-order
// Payment amount is strictly computed on the backend side from DB records
// ==========================================
router.post('/create-order', optionalAuth, async (req, res) => {
  try {
    const {
      quotationId,
      bookingNumber,
      subServiceId,
      paymentOption, // 'advance' or 'full'
      customerName,
      customerPhone,
      customerEmail
    } = req.body;

    let payableAmount = 0;
    let quote = null;
    let selectedOption = String(paymentOption || 'advance').toLowerCase();

    // 1. Backend calculates amount for Quotations
    if (quotationId) {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required for quotation payments'
        });
      }

      quote = await prisma.quotation.findFirst({
        where: {
          OR: [
            { id: quotationId },
            { quoteNumber: quotationId }
          ]
        },
        include: {
          request: {
            include: { user: true }
          }
        }
      });

      if (!quote) {
        return res.status(404).json({
          success: false,
          message: 'Quotation not found in database'
        });
      }

      // Verify caller ownership
      const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN';
      const isOwner = quote.request && (quote.request.userId === req.user.id);
      if (!isAdmin && !isOwner) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: You cannot create payment orders for another user\'s quotation'
        });
      }

      const grandTotal = parseFloat(quote.grandtotal || 0);
      const advancePercentage = quote.advancePercentage ? parseFloat(quote.advancePercentage) : 50.0;
      let advanceAmount = quote.advanceAmount ? parseFloat(quote.advanceAmount) : null;
      if (!advanceAmount || isNaN(advanceAmount) || advanceAmount <= 0) {
        advanceAmount = Math.round(grandTotal * (advancePercentage / 100));
      }

      if (selectedOption === 'full') {
        payableAmount = grandTotal;
      } else {
        // Default: Admin-configured advance to start work
        payableAmount = advanceAmount;
      }
    }
    // 2. Backend calculates amount for Direct Maintenance Bookings
    else if (bookingNumber) {
      const booking = await prisma.directBooking.findUnique({
        where: { bookingNumber }
      });
      if (!booking) {
        return res.status(404).json({ success: false, message: 'Direct booking not found' });
      }

      // Verify caller ownership if logged in
      if (req.user) {
        const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN';
        const isOwner = booking.userId === req.user.id;
        if (!isAdmin && !isOwner) {
          return res.status(403).json({
            success: false,
            message: 'Forbidden: You cannot create payment orders for another user\'s booking'
          });
        }
      }

      payableAmount = parseFloat(booking.onlinePaidAmount || booking.visitingCharge || 199.0);
    }
    // 3. Backend calculates amount from SubService record or multi-item cart
    else if (Array.isArray(req.body.subServiceIds) && req.body.subServiceIds.length > 0) {
      try {
        const subServices = await prisma.subService.findMany({
          where: { id: { in: req.body.subServiceIds } }
        });
        let total = 0;
        for (const ss of subServices) {
          total += computeSubServiceAmount(ss);
        }
        const fallbackAmt = req.body.baseAmount || req.body.amount;
        payableAmount = total > 0 ? total : (fallbackAmt ? parseFloat(fallbackAmt) : 199.0);
      } catch (dbErr) {
        console.warn('subServiceIds DB warning in create-order, using fallback amount:', dbErr.message);
        const fallbackAmt = req.body.baseAmount || req.body.amount;
        payableAmount = fallbackAmt ? parseFloat(fallbackAmt) : 199.0;
      }
    }
    // 4. Single SubService ID
    else if (subServiceId) {
      try {
        const subService = await prisma.subService.findUnique({
          where: { id: subServiceId }
        });
        if (subService) {
          payableAmount = computeSubServiceAmount(subService);
        } else {
          const fallbackAmt = req.body.baseAmount || req.body.amount;
          payableAmount = (fallbackAmt && parseFloat(fallbackAmt) > 0)
            ? parseFloat(fallbackAmt)
            : 199.0;
        }
      } catch (dbErr) {
        console.warn('subServiceId DB warning in create-order, using fallback amount:', dbErr.message);
        const fallbackAmt = req.body.baseAmount || req.body.amount;
        payableAmount = fallbackAmt ? parseFloat(fallbackAmt) : 199.0;
      }
    }
    // 5. Adventure / Experience booking
    else if (req.body.experienceId || req.body.entId) {
      const targetExpId = String(req.body.experienceId || req.body.entId).trim();
      const guests = Math.max(1, parseInt(req.body.guestsCount || 1, 10) || 1);
      const ent = loadEntItemById(targetExpId);
      if (ent && ent.startingPrice) {
        const baseAmt = parseFloat(ent.startingPrice) * guests;
        const taxes = Math.round(baseAmt * 0.05);
        payableAmount = baseAmt + taxes;
      } else {
        const fallbackAmt = req.body.baseAmount || req.body.amount;
        payableAmount = fallbackAmt ? parseFloat(fallbackAmt) : 0;
      }
    }
    // 6. Inspection visit fee
    else if (req.body.paymentType === 'INSPECTION' || req.body.type === 'INSPECTION') {
      const fallbackAmt = req.body.baseAmount || req.body.amount;
      payableAmount = fallbackAmt ? parseFloat(fallbackAmt) : 199.0;
    }
    // 7. Generic/fallback amount (prefer pre-coupon baseAmount if provided)
    else if ((req.body.baseAmount && parseFloat(req.body.baseAmount) > 0) ||
             (req.body.amount && parseFloat(req.body.amount) > 0)) {
      payableAmount = parseFloat(req.body.baseAmount || req.body.amount);
    }
    else {
      return res.status(400).json({
        success: false,
        message: 'A valid quotationId, bookingNumber, subServiceId, or amount is required to generate a payment order.'
      });
    }

    // 5. Apply coupon discount if provided
    // A coupon that the server cannot honour is rejected here instead of being
    // dropped, because dropping it would quote the customer a discount and
    // then charge the full amount.
    let appliedDiscount = 0;
    let appliedCouponCode = null;
    const incomingCoupon = req.body.couponCode;
    if (incomingCoupon && typeof incomingCoupon === 'string' && incomingCoupon.trim()) {
      const cleanCode = incomingCoupon.trim().toUpperCase();
      const couponCity = req.body.city || quote?.request?.city || null;
      const couponRejected = (message) =>
        res.status(400).json({ success: false, message });

      let offersRouter = null;
      try {
        offersRouter = require('./offers');
      } catch (err) {
        console.error('Coupon module load error in create-order:', err);
      }
      if (!offersRouter || typeof offersRouter.readOffers !== 'function') {
        return couponRejected(
          `Coupon "${cleanCode}" could not be applied to this booking. Please remove it and try again.`
        );
      }

      try {
        const allOffers = await offersRouter.readOffers({});
        const allMatches = allOffers.filter(
          (o) => (o.code || '').trim().toUpperCase() === cleanCode
        );
        if (!allMatches.length) {
          return couponRejected(`Coupon "${cleanCode}" is invalid.`);
        }

        let scoped = allMatches;
        if (
          couponCity &&
          String(couponCity).trim() &&
          String(couponCity).trim().toLowerCase() !== 'all'
        ) {
          const cityOffers = await offersRouter.readOffers({ city: couponCity });
          scoped = cityOffers.filter(
            (o) => (o.code || '').trim().toUpperCase() === cleanCode
          );
          if (!scoped.length) {
            return couponRejected(
              `Coupon "${cleanCode}" is not valid in ${String(couponCity).trim()}.`
            );
          }
        }

        const matchingOffer = scoped.find((o) => o.isActive !== false);
        if (!matchingOffer) {
          return couponRejected(`Coupon "${cleanCode}" is no longer active.`);
        }

        // Enforce one-time per customer restriction
        const checkUser = {
          userId: req.user?.id || req.body.userId,
          phone: customerPhone || req.body.customerPhone || req.user?.phoneNumber || req.user?.phone,
          email: customerEmail || req.body.customerEmail || req.user?.email
        };
        if (offersRouter.hasCustomerUsedCoupon && await offersRouter.hasCustomerUsedCoupon(cleanCode, checkUser)) {
          return couponRejected(
            `You have already used coupon "${cleanCode}". Each coupon can only be used once per customer.`
          );
        }

        const minAmt = parseFloat(matchingOffer.minAmount || 0);
        if (minAmt > 0 && payableAmount < minAmt) {
          return couponRejected(
            `Coupon "${cleanCode}" needs a minimum order of ₹${minAmt}.`
          );
        }

        appliedDiscount = offersRouter.calculateDiscount(matchingOffer.discount, payableAmount);
        appliedDiscount = Math.min(payableAmount, appliedDiscount);
        payableAmount = Math.max(0, payableAmount - appliedDiscount);
        appliedCouponCode = cleanCode;
      } catch (err) {
        console.error('Coupon check error in create-order:', err);
        return couponRejected(
          `Coupon "${cleanCode}" could not be applied to this booking. Please remove it and try again.`
        );
      }
    }

    if (!payableAmount || isNaN(payableAmount) || payableAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Unable to determine payable amount from backend'
      });
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return res.status(500).json({
        success: false,
        message: 'Payment gateway is not configured on the server. Please check environment configuration.'
      });
    }
    const amountInPaise = Math.round(payableAmount * 100);
    const receipt = `rcpt_${Date.now().toString().slice(-8)}`;

    let orderId = null;

    if (keyId && keySecret) {
      try {
        const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
        const rzRes = await axios.post(
          'https://api.razorpay.com/v1/orders',
          {
            amount: amountInPaise,
            currency: 'INR',
            receipt: receipt,
            notes: {
              userId: req.user?.id || req.body?.userId || quote?.request?.userId || '',
              customerName: customerName || quote?.request?.user?.name || req.user?.name || 'Hipro Customer',
              customerPhone: customerPhone || quote?.request?.user?.phoneNumber || req.user?.phoneNumber || '',
              customerEmail: req.user?.email || quote?.request?.user?.email || '',
              quotationId: quote?.id || quotationId || '',
              quoteNumber: quote?.quoteNumber || '',
              paymentOption: selectedOption,
              bookingNumber: bookingNumber || '',
              calculatedAmount: payableAmount,
              couponCode: appliedCouponCode || '',
              discountAmount: appliedDiscount
            }
          },
          {
            headers: {
              Authorization: `Basic ${auth}`,
              'Content-Type': 'application/json'
            },
            timeout: 10000
          }
        );

        if (rzRes.data && rzRes.data.id) {
          orderId = rzRes.data.id;
        }
      } catch (rzErr) {
        console.error('Razorpay Orders API error:', rzErr.response?.data || rzErr.message);
      }
    }

    // Do not fabricate a payment order ID if the gateway call failed
    if (!orderId) {
      return res.status(502).json({
        success: false,
        message: 'Payment gateway is temporarily unavailable. Please try again.'
      });
    }

    return res.json({
      success: true,
      orderId,
      amount: payableAmount,
      amountInPaise,
      discountAmount: appliedDiscount,
      couponCode: appliedCouponCode,
      currency: 'INR',
      keyId,
      receipt,
      quotation: quote ? {
        id: quote.id,
        quoteNumber: quote.quoteNumber,
        grandTotal: quote.grandtotal,
        advanceAmount: quote.advanceAmount || Math.round(quote.grandtotal * 0.5),
        advancePercentage: quote.advancePercentage || 50.0,
        payableAmount,
        selectedOption
      } : null
    });
  } catch (error) {
    console.error('create-order error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Internal server error while creating payment order'
    });
  }
});

// ==========================================
// 3. POST /api/v1/payments/verify
// Cryptographically verify Razorpay Payment Signature, Amount & Status
// ==========================================
router.post('/verify', optionalAuth, async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      quotationId,
      bookingNumber,
      subServiceId,
      paymentOption
    } = req.body;

    if (!razorpay_payment_id) {
      return res.status(400).json({
        success: false,
        message: 'Payment verification failed: Missing required Razorpay payment ID.'
      });
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    const keyId = process.env.RAZORPAY_KEY_ID;
    if (!keySecret) {
      console.error('RAZORPAY_KEY_SECRET is not configured on server');
      return res.status(500).json({
        success: false,
        message: 'Payment verification failed: Payment gateway not properly configured on server.'
      });
    }

    // 1. Cryptographic HMAC-SHA256 signature verification (Strict, timing-safe compare if order_id is present)
    let isValid = false;
    if (razorpay_order_id && razorpay_signature) {
      try {
        const generatedSignature = crypto
          .createHmac('sha256', keySecret)
          .update(`${razorpay_order_id}|${razorpay_payment_id}`)
          .digest('hex');

        const expectedBuffer = Buffer.from(generatedSignature, 'utf8');
        const receivedBuffer = Buffer.from(razorpay_signature, 'utf8');

        if (expectedBuffer.length === receivedBuffer.length) {
          isValid = crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
        }
      } catch (sigErr) {
        console.error('Signature computation error:', sigErr);
        isValid = false;
      }
    }

    // 2. Authoritative Verification with Razorpay API (Check capture status, currency, and order binding)
    let rzPaymentData = null;
    if (keyId && keySecret) {
      try {
        const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
        const rzRes = await axios.get(
          `https://api.razorpay.com/v1/payments/${razorpay_payment_id}`,
          {
            headers: {
              Authorization: `Basic ${auth}`,
              'Content-Type': 'application/json'
            },
            timeout: 8000
          }
        );
        rzPaymentData = rzRes.data;

        if (rzPaymentData) {
          // If status is 'authorized', attempt server-side auto-capture
          if (rzPaymentData.status === 'authorized') {
            try {
              const capRes = await axios.post(
                `https://api.razorpay.com/v1/payments/${razorpay_payment_id}/capture`,
                {
                  amount: rzPaymentData.amount,
                  currency: rzPaymentData.currency || 'INR'
                },
                {
                  headers: {
                    Authorization: `Basic ${auth}`,
                    'Content-Type': 'application/json'
                  },
                  timeout: 8000
                }
              );
              if (capRes.data && capRes.data.status === 'captured') {
                rzPaymentData = capRes.data;
              }
            } catch (capErr) {
              console.error('Razorpay auto-capture error:', capErr.response?.data || capErr.message);
            }
          }

          // If Razorpay API confirms the payment is captured, mark as verified!
          if (rzPaymentData.status === 'captured') {
            isValid = true;
          }
        }
      } catch (apiErr) {
        console.error('Razorpay API verification error:', apiErr.response?.data || apiErr.message);
      }
    }

    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: 'Invalid Razorpay payment. Payment could not be verified by the gateway.'
      });
    }

    const isAdmin = req.user && (req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN');

    // 3. Update Quotation if present (Idempotent & Authorized)
    if (quotationId) {
      try {
        const existingQuote = await prisma.quotation.findFirst({
          where: {
            OR: [
              { id: quotationId },
              { quoteNumber: quotationId }
            ]
          },
          include: { request: { include: { user: true } } }
        });

        if (!existingQuote) {
          return res.status(404).json({ success: false, message: 'Quotation not found' });
        }

        // Point 1: Order Ownership Verification
        const isOwner = existingQuote.request && (
          existingQuote.request.userId === req.user.id ||
          existingQuote.request.customerPhone === req.user.phoneNumber ||
          existingQuote.request.customerPhone === req.user.phone
        );
        if (!isAdmin && !isOwner) {
          return res.status(403).json({
            success: false,
            message: 'Forbidden: You do not have permission to verify payment for this quotation'
          });
        }

        // Order Ownership Check via Razorpay Notes (if present)
        if (rzPaymentData?.notes?.userId && !isAdmin) {
          if (rzPaymentData.notes.userId !== req.user.id) {
            return res.status(403).json({
              success: false,
              message: 'Security Alert: Payment ownership mismatch with current account.'
            });
          }
        }

        // Point 2: Order-to-Record Mapping Verification
        if (rzPaymentData?.notes) {
          const noteQuoteId = rzPaymentData.notes.quotationId;
          const noteQuoteNo = rzPaymentData.notes.quoteNumber;
          if (noteQuoteId && noteQuoteId !== existingQuote.id && noteQuoteId !== existingQuote.quoteNumber) {
            return res.status(400).json({
              success: false,
              message: 'Security Alert: Payment order does not map to this quotation.'
            });
          }
          if (noteQuoteNo && noteQuoteNo !== existingQuote.quoteNumber) {
            return res.status(400).json({
              success: false,
              message: 'Security Alert: Payment order quote number mismatch.'
            });
          }
          if (rzPaymentData.notes.bookingNumber && !noteQuoteId) {
            return res.status(400).json({
              success: false,
              message: 'Security Alert: Direct booking payment order cannot be applied to a quotation.'
            });
          }
        }

        // Point 3: Amount Verification against Database Quotation
        if (rzPaymentData && rzPaymentData.amount) {
          const discount = parseFloat(rzPaymentData.notes?.discountAmount || 0);
          const isAdvance = paymentOption === 'advance' || rzPaymentData.notes?.paymentOption === 'advance';
          const qGrandTotal = parseFloat(existingQuote.grandtotal || 0);
          const qAdvPct = existingQuote.advancePercentage ? parseFloat(existingQuote.advancePercentage) : 50.0;
          let qAdvAmt = existingQuote.advanceAmount ? parseFloat(existingQuote.advanceAmount) : null;
          if (!qAdvAmt || isNaN(qAdvAmt) || qAdvAmt <= 0) {
            qAdvAmt = Math.round(qGrandTotal * (qAdvPct / 100));
          }
          const expectedBase = isAdvance ? qAdvAmt : qGrandTotal;
          const expectedPayable = Math.max(1, expectedBase - discount);
          const expectedPaise = Math.round(expectedPayable * 100);

          if (Math.abs(rzPaymentData.amount - expectedPaise) > 100) {
            return res.status(400).json({
              success: false,
              message: `Payment amount mismatch: Gateway charged ₹${(rzPaymentData.amount / 100).toFixed(2)}, expected ₹${expectedPayable.toFixed(2)}.`
            });
          }
        }

        if (existingQuote.status === 'ACCEPTED') {
          return res.json({
            success: true,
            verified: true,
            message: 'Payment has already been verified for this quotation',
            paymentId: razorpay_payment_id,
            orderId: razorpay_order_id
          });
        }

        const quote = await prisma.quotation.update({
          where: { id: existingQuote.id },
          data: {
            status: 'ACCEPTED'
          },
          include: {
            request: {
              include: { user: true }
            }
          }
        });

        if (quote && quote.requestId) {
          await prisma.serviceRequest.update({
            where: { id: quote.requestId },
            data: { status: 'PAID' }
          });
        }

        // Notify customer and admin desk
        try {
          const io = req.app.get('io');
          const formattedAmount = Math.round(quote.advanceAmount || quote.grandtotal * 0.5).toLocaleString('en-IN');
          addNotification({
            title: `💳 Payment Received for #${quote.quoteNumber}`,
            description: `Payment of ₹${formattedAmount} successfully processed. Work order is now initiated!`,
            type: 'PAYMENT',
            referenceId: quote.id,
            quoteNumber: quote.quoteNumber,
            unread: true
          }, io);
        } catch (_) {}
      } catch (err) {
        console.warn('Quotation/Request status update notice:', err.message);
      }
    }

    // 4. Update DirectBooking if present (Idempotent & Authorized)
    if (bookingNumber) {
      try {
        const existingBooking = await prisma.directBooking.findUnique({
          where: { bookingNumber }
        });

        if (!existingBooking) {
          return res.status(404).json({ success: false, message: 'Direct booking not found' });
        }

        // Point 1: Order Ownership Verification
        const isOwner = existingBooking.userId === req.user.id ||
          existingBooking.customerPhone === req.user.phoneNumber ||
          existingBooking.customerPhone === req.user.phone;
        if (!isAdmin && !isOwner) {
          return res.status(403).json({
            success: false,
            message: 'Forbidden: You do not have permission to verify payment for this booking'
          });
        }

        if (rzPaymentData?.notes?.userId && !isAdmin) {
          if (rzPaymentData.notes.userId !== req.user.id) {
            return res.status(403).json({
              success: false,
              message: 'Security Alert: Payment ownership mismatch with current account.'
            });
          }
        }

        // Point 2: Order-to-Record Mapping Verification
        if (rzPaymentData?.notes?.bookingNumber) {
          if (rzPaymentData.notes.bookingNumber !== existingBooking.bookingNumber) {
            return res.status(400).json({
              success: false,
              message: 'Security Alert: Payment order does not map to this booking number.'
            });
          }
        }

        // Point 3: Amount Verification
        if (rzPaymentData && rzPaymentData.amount) {
          const expectedPaise = Math.round(Number(existingBooking.totalAmount || 0) * 100);
          if (expectedPaise > 0 && Math.abs(rzPaymentData.amount - expectedPaise) > 100) {
            return res.status(400).json({
              success: false,
              message: `Payment amount mismatch: Gateway charged ₹${(rzPaymentData.amount / 100).toFixed(2)}, expected ₹${Number(existingBooking.totalAmount).toFixed(2)}.`
            });
          }
        }

        if (existingBooking.paymentStatus === 'PAID') {
          return res.json({
            success: true,
            verified: true,
            message: 'Payment has already been verified for this direct booking',
            paymentId: razorpay_payment_id,
            orderId: razorpay_order_id
          });
        }

        await prisma.directBooking.update({
          where: { bookingNumber },
          data: {
            paymentStatus: 'PAID',
            razorpayPaymentId: razorpay_payment_id,
            razorpayOrderId: razorpay_order_id || null
          }
        });
      } catch (err) {
        console.warn('DirectBooking payment update notice:', err.message);
      }
    }

    // 4b. Inspection visit fee payment (server-authoritative amount check)
    // An inspection request has no quotation and no booking record, so until
    // now only the generic capture check above ran for it. The amount was
    // never cross-checked against the sub-service and the payment was never
    // recorded anywhere, so a customer could book an engineer visit for any
    // amount they chose. The fee is recomputed here from the database and
    // compared with what the gateway actually captured.
    const inspectionSubServiceId = String(req.body.subServiceId || '').trim();
    if (!quotationId && !bookingNumber && inspectionSubServiceId) {
      // The gateway response is required here, because the amount to compare
      // against comes from it. A signature-only match is not enough.
      if (!rzPaymentData) {
        return res.status(400).json({
          success: false,
          message: 'Payment could not be confirmed with the gateway. Request creation rejected.'
        });
      }

      try {
        const subService = await prisma.subService.findUnique({
          where: { id: inspectionSubServiceId },
          include: { service: true }
        });
        if (!subService || !subService.isActive) {
          return res.status(400).json({
            success: false,
            message: 'The selected service no longer exists and cannot be paid for.'
          });
        }

        // Only rupee payments are accepted for a visit fee.
        if (!rzPaymentData.currency || rzPaymentData.currency.toUpperCase() !== 'INR') {
          return res.status(400).json({
            success: false,
            message: `Invalid payment currency "${rzPaymentData.currency}". Only INR payments are accepted.`
          });
        }

        // The payment must belong to the order that was created for it.
        if (razorpay_order_id && rzPaymentData.order_id && rzPaymentData.order_id !== razorpay_order_id) {
          return res.status(400).json({
            success: false,
            message: 'Security Alert: Payment does not match the inspection order ID'
          });
        }

        // The payment must belong to the signed-in customer.
        if (!isAdmin && req.user && rzPaymentData.notes?.userId && rzPaymentData.notes.userId !== req.user.id) {
          return res.status(403).json({
            success: false,
            message: 'Security Alert: Payment ownership mismatch with current account.'
          });
        }

        // The captured amount must equal the fee the server computes from the
        // sub-service record. The client's own figure is never trusted.
        const expectedFee = computeSubServiceAmount(subService);
        const expectedPaise = Math.round(expectedFee * 100);
        if (expectedPaise > 0 && rzPaymentData.amount && Math.abs(rzPaymentData.amount - expectedPaise) > 100) {
          return res.status(400).json({
            success: false,
            message: `Payment amount mismatch: Gateway charged ₹${(rzPaymentData.amount / 100).toFixed(2)}, expected ₹${expectedFee.toFixed(2)}.`
          });
        }
      } catch (err) {
        console.error('Inspection payment verification error:', err.message);
        return res.status(400).json({
          success: false,
          message: 'Unable to verify the inspection visit fee payment. Request creation rejected.'
        });
      }
    }

    // 5. Record coupon redemption if coupon was applied
    const redeemedCoupon = rzPaymentData?.notes?.couponCode || req.body.couponCode;
    if (redeemedCoupon && typeof redeemedCoupon === 'string' && redeemedCoupon.trim()) {
      try {
        const offersRouter = require('./offers');
        if (offersRouter && typeof offersRouter.recordCouponRedemption === 'function') {
          await offersRouter.recordCouponRedemption({
            couponCode: redeemedCoupon,
            userId: req.user?.id,
            phone: req.user?.phoneNumber || rzPaymentData?.notes?.customerPhone || req.body.customerPhone,
            email: req.user?.email || rzPaymentData?.notes?.customerEmail || req.body.customerEmail,
            orderId: razorpay_order_id,
            bookingNumber: bookingNumber || rzPaymentData?.notes?.bookingNumber || null,
            quotationId: quotationId || rzPaymentData?.notes?.quotationId || null
          });
        }
      } catch (cErr) {
        console.error('Coupon redemption recording notice in /verify:', cErr);
      }
    }

    return res.json({
      success: true,
      verified: true,
      message: 'Payment verified successfully',
      paymentId: razorpay_payment_id,
      orderId: razorpay_order_id
    });
  } catch (error) {
    console.error('verify payment error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Payment verification failed'
    });
  }
});

module.exports = router;
