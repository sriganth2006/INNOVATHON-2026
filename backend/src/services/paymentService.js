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

    const round2History = paymentHistory.filter((p) => (p.round || 2) === 2);
    const round3History = paymentHistory.filter((p) => p.round === 3);

    const latestPayment = paymentHistory[0] || null;

    return {
      teamId: team.teamId,
      teamName: team.teamName,
      status: team.status,
      currentRound: team.currentRound,
      // Backward compatible Round 2 fields
      paymentStatus: team.paymentStatus,
      paymentAmount: team.paymentAmount || 0,
      // Round 3 specific fields
      round3PaymentStatus: team.round3PaymentStatus || 'Not Required',
      round3PaymentAmount: team.round3PaymentAmount || 0,
      round2: {
        paymentStatus: team.paymentStatus,
        paymentAmount: team.paymentAmount || 0,
        latestPayment: round2History[0] || null,
        paymentHistory: round2History,
      },
      round3: {
        paymentStatus: team.round3PaymentStatus || 'Not Required',
        paymentAmount: team.round3PaymentAmount || 0,
        latestPayment: round3History[0] || null,
        paymentHistory: round3History,
      },
      upiId: settings?.upiId || null,
      hasQr: !!settings?.paymentQrPath,
      qrUrl: settings?.paymentQrPath ? '/api/settings/payment-qr' : null,
      latestPayment,
      paymentHistory,
    };
  }

  /**
   * Submit payment proof (Transaction ID + Screenshot) for Round 2 or Round 3
   */
  async submitProof({ team, student, transactionId, file, round }) {
    const targetRound = round
      ? parseInt(round, 10)
      : team.currentRound === 3 && team.round3PaymentStatus !== 'Not Required'
      ? 3
      : 2;

    if (targetRound === 2) {
      if (team.status !== 'Qualified for Next Round' && team.paymentStatus === 'Not Required') {
        const err = new Error('Payment is only required for teams shortlisted for Round 2.');
        err.statusCode = 400;
        throw err;
      }

      if (team.paymentStatus === 'Verified') {
        const err = new Error('Payment has already been verified for this team.');
        err.statusCode = 400;
        throw err;
      }

      if (team.paymentStatus === 'Submitted') {
        const err = new Error('A payment submission is already under review for this team.');
        err.statusCode = 400;
        throw err;
      }
    } else if (targetRound === 3) {
      // Must have Round 2 payment verified first
      if (team.paymentStatus !== 'Verified') {
        const err = new Error('Round 2 payment must be verified before submitting Round 3 payment proof.');
        err.statusCode = 400;
        throw err;
      }

      // Must be eligible for Round 3
      if (team.currentRound < 3 || team.round3PaymentStatus === 'Not Required') {
        const err = new Error('Round 3 payment is only required for teams advancing to Round 3.');
        err.statusCode = 400;
        throw err;
      }

      if (team.round3PaymentStatus === 'Verified') {
        const err = new Error('Round 3 payment has already been verified for this team.');
        err.statusCode = 400;
        throw err;
      }

      if (team.round3PaymentStatus === 'Submitted') {
        const err = new Error('A Round 3 payment submission is already under review for this team.');
        err.statusCode = 400;
        throw err;
      }
    } else {
      const err = new Error('Invalid payment round specified.');
      err.statusCode = 400;
      throw err;
    }

    const normalizedTxId = (transactionId || '').trim().toUpperCase();

    // Pre-check duplicate active/verified transaction ID across ALL payments (cross-round & cross-team)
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

    const paymentAmount = targetRound === 3 ? team.round3PaymentAmount || 0 : team.paymentAmount || 0;

    const payment = await Payment.create({
      team: team._id,
      round: targetRound,
      amount: paymentAmount,
      transactionId: normalizedTxId,
      screenshot: screenshotData,
      status: 'Submitted',
      gatewayProvider: 'manual_upi',
      submittedBy: student._id,
      submittedAt: new Date(),
    });

    if (targetRound === 3) {
      team.round3PaymentStatus = 'Submitted';
    } else {
      team.paymentStatus = 'Submitted';
    }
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

    if (payment.round === 3) {
      team.round3PaymentStatus = 'Verified';
      if (team.currentRound < 3) {
        team.currentRound = 3;
      }
    } else {
      team.paymentStatus = 'Verified';
      if (team.currentRound < 2) {
        team.currentRound = 2;
      }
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
