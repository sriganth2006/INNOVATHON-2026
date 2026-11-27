/**
 * paymentService.js — Payment Service Layer with pluggable provider architecture.
 *
 * Implements an abstract PaymentProvider interface and concrete ManualUpiPaymentProvider.
 * Allows dropping in RazorpayPaymentProvider or other gateways in the future
 * with zero changes to controllers, routes, or frontend contracts.
 */

'use strict';

const Payment = require('../models/Payment');
const Team = require('../models/Team');
const HackathonSettings = require('../models/HackathonSettings');
const Notification = require('../models/Notification');

/**
 * Abstract Payment Provider Interface
 */
class PaymentProvider {
  async getPaymentDetails(teamId) {
    throw new Error('getPaymentDetails() must be implemented by provider.');
  }

  async submitProof(params) {
    throw new Error('submitProof() must be implemented by provider.');
  }

  async verifyPayment(params) {
    throw new Error('verifyPayment() must be implemented by provider.');
  }

  async rejectPayment(params) {
    throw new Error('rejectPayment() must be implemented by provider.');
  }
}

/**
 * Concrete Manual UPI Payment Provider
 */
class ManualUpiPaymentProvider extends PaymentProvider {
  /**
   * Retrieve payment requirement, QR code info, and history for a team
   */
  async getPaymentDetails(teamId, requestedRound) {
    const [team, settings, paymentHistory] = await Promise.all([
      Team.findById(teamId),
      HackathonSettings.findOne({ key: 'default' }),
      Payment.find({ team: teamId }).sort({ createdAt: -1 }),
    ]);

    if (!team) {
      const err = new Error('Team not found.');
      err.statusCode = 404;
      throw err;
    }

    const latestPayment = paymentHistory[0] || null;
    const isEligible = team.status === 'Qualified for Next Round' || team.paymentStatus !== 'Not Required';
    const paymentAmount = team.paymentAmount || settings?.round2Fee || 1500;

    let displayStatus = 'Not Eligible';
    if (!isEligible) {
      displayStatus = 'Not Eligible';
    } else if (team.paymentStatus === 'Verified') {
      displayStatus = 'Payment Successful';
    } else if (team.paymentStatus === 'Submitted') {
      displayStatus = 'Under Review';
    } else if (team.paymentStatus === 'Rejected') {
      displayStatus = 'Payment Failed';
    } else {
      displayStatus = 'Payment Pending';
    }

    return {
      teamId: team.teamId,
      teamName: team.teamName,
      status: team.status,
      currentRound: team.currentRound,
      isEligible,
      displayStatus,
      paymentStatus: team.paymentStatus,
      paymentAmount,
      // Backward-compatible Round 3 fields (no payment required after Round 2)
      round3PaymentStatus: 'Not Required',
      round3PaymentAmount: 0,
      round2: {
        paymentStatus: team.paymentStatus,
        paymentAmount,
        latestPayment,
        paymentHistory,
      },
      round3: {
        paymentStatus: 'Not Required',
        paymentAmount: 0,
        latestPayment: null,
        paymentHistory: [],
      },
      upiId: settings?.upiId || null,
      paymentInstructions:
        settings?.paymentInstructions ||
        '1. Scan the official UPI QR code or copy the UPI ID.\n2. Complete a single one-time ₹1,500 registration payment for your team via any UPI app.\n3. Note down the 12-digit UPI Transaction ID / UTR number from the bank confirmation.\n4. Upload the payment receipt screenshot and submit proof for admin review.',
      hasQr: !!(settings?.paymentQrUrl || settings?.paymentQrPath),
      qrUrl: (settings?.paymentQrUrl || settings?.paymentQrPath)
        ? '/api/settings/payment-qr'
        : null,
      latestPayment,
      paymentHistory,
    };
  }

  /**
   * Submit payment proof (Transaction ID + Screenshot) for one-time registration fee
   */
  async submitProof({ team, student, transactionId, file, round }) {
    // Round 3 fee is strictly deprecated - registration is one-time ₹1,500 before Round 2
    if (round && parseInt(round, 10) === 3) {
      const err = new Error('No payment is required for Round 3. Registration is a one-time ₹1,500 payment before Round 2.');
      err.statusCode = 400;
      throw err;
    }

    // Eligibility check: only Round 1 shortlisted teams can pay
    if (team.status !== 'Qualified for Next Round' && team.paymentStatus === 'Not Required') {
      const err = new Error('Payment is only required for Round 1 shortlisted teams.');
      err.statusCode = 400;
      throw err;
    }

    if (team.paymentStatus === 'Verified') {
      const err = new Error('Registration payment has already been verified for this team. No additional payment is required.');
      err.statusCode = 400;
      throw err;
    }

    if (team.paymentStatus === 'Submitted') {
      const err = new Error('A payment submission is already under review for this team.');
      err.statusCode = 400;
      throw err;
    }

    const normalizedTxId = (transactionId || '').trim().toUpperCase();

    // Pre-check duplicate active/verified transaction ID across ALL payments
    const existingActive = await Payment.findOne({
      transactionId: normalizedTxId,
      status: { $in: ['Submitted', 'Verified'] },
    });

    if (existingActive) {
      const err = new Error('This transaction ID has already been submitted or verified.');
      err.statusCode = 409;
      throw err;
    }

    const screenshotData = {
      originalName: file.originalname,
      storedName: file.filename,
      subfolder: 'payments',
      mimeType: file.mimetype,
      uploadedAt: new Date(),
    };

    // Strict server-enforced amount (defaults to 1500)
    const settings = await HackathonSettings.findOne({ key: 'default' });
    const paymentAmount = team.paymentAmount || settings?.round2Fee || 1500;

    const payment = await Payment.create({
      team: team._id,
      round: 2,
      amount: paymentAmount,
      transactionId: normalizedTxId,
      screenshot: screenshotData,
      status: 'Submitted',
      gatewayProvider: 'manual_upi',
      submittedBy: student._id,
      submittedAt: new Date(),
    });

    team.paymentStatus = 'Submitted';
    team.paymentAmount = paymentAmount;
    team.round3PaymentStatus = 'Not Required';
    team.round3PaymentAmount = 0;
    await team.save();

    return payment;
  }

  /**
   * Verify payment inside a multi-document transaction
   */
  async verifyPayment({ paymentId, adminId, session }) {
    const payment = await Payment.findById(paymentId).session(session);
    if (!payment) {
      const err = new Error('Payment record not found.');
      err.statusCode = 404;
      throw err;
    }

    if (payment.status === 'Verified') {
      const err = new Error('This payment is already verified.');
      err.statusCode = 400;
      throw err;
    }

    const team = await Team.findById(payment.team).session(session);
    if (!team) {
      const err = new Error('Associated team not found.');
      err.statusCode = 404;
      throw err;
    }

    payment.status = 'Verified';
    payment.verifiedBy = adminId;
    payment.verifiedAt = new Date();
    await payment.save({ session });

    // Mark team one-time registration as verified & unlock Round 2
    team.paymentStatus = 'Verified';
    team.round3PaymentStatus = 'Not Required';
    team.round3PaymentAmount = 0;
    if (team.currentRound < 2) {
      team.currentRound = 2;
    }
    await team.save({ session });

    return { payment, team };
  }

  /**
   * Reject payment inside a multi-document transaction
   */
  async rejectPayment({ paymentId, adminId, rejectionReason, session }) {
    const payment = await Payment.findById(paymentId).session(session);
    if (!payment) {
      const err = new Error('Payment record not found.');
      err.statusCode = 404;
      throw err;
    }

    if (payment.status === 'Verified') {
      const err = new Error('Cannot reject a payment that has already been verified.');
      err.statusCode = 400;
      throw err;
    }

    const team = await Team.findById(payment.team).session(session);
    if (!team) {
      const err = new Error('Associated team not found.');
      err.statusCode = 404;
      throw err;
    }

    payment.status = 'Rejected';
    payment.rejectionReason = rejectionReason.trim();
    payment.verifiedBy = adminId;
    payment.verifiedAt = new Date();
    await payment.save({ session });

    if (payment.round === 3) {
      team.round3PaymentStatus = 'Rejected';
    } else {
      team.paymentStatus = 'Rejected';
    }
    await team.save({ session });

    return { payment, team };
  }
}

/**
 * Unified Payment Service orchestrator
 */
class PaymentService {
  constructor() {
    this.providers = {
      manual_upi: new ManualUpiPaymentProvider(),
    };
    this.defaultProvider = 'manual_upi';
  }

  getProvider(name = this.defaultProvider) {
    const provider = this.providers[name];
    if (!provider) {
      throw new Error(`Payment provider '${name}' is not registered.`);
    }
    return provider;
  }

  async getPaymentDetails(teamId, requestedRound, providerName) {
    return this.getProvider(providerName).getPaymentDetails(teamId, requestedRound);
  }

  async submitProof(params, providerName) {
    return this.getProvider(providerName).submitProof(params);
  }

  async verifyPayment(params, providerName) {
    return this.getProvider(providerName).verifyPayment(params);
  }

  async rejectPayment(params, providerName) {
    return this.getProvider(providerName).rejectPayment(params);
  }
}

module.exports = new PaymentService();
