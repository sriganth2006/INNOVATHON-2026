/**
 * Payment.js — Mongoose model for team payment records.
 * Implements a manual UPI QR flow with a service-layer design for future gateway integration.
 */

'use strict';

const mongoose = require('mongoose');

/** Sub-schema for uploaded payment screenshot */
const screenshotSchema = new mongoose.Schema(
  {
    originalName: String,
    storedName: String,
    subfolder: String,
    mimeType: String,
    uploadedAt: Date,
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    /** The team making the payment */
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
    },

    /** Round this payment applies to: 2 (Round 2) or 3 (Round 3) */
    round: {
      type: Number,
      enum: [2, 3],
      default: 2,
      required: true,
    },

    /** Amount the admin set for this team (in INR) */
    amount: {
      type: Number,
      required: true,
    },

    /** UPI transaction ID submitted by the team leader */
    transactionId: {
      type: String,
      trim: true,
    },

    /** Screenshot of the payment uploaded by the leader */
    screenshot: screenshotSchema,

    /** Current status of this payment record */
    status: {
      type: String,
      enum: ['Pending', 'Submitted', 'Verified', 'Rejected'],
      default: 'Pending',
    },

    /** Payment method / gateway used (default: manual UPI) */
    gatewayProvider: {
      type: String,
      default: 'manual_upi',
    },

    /**
     * Arbitrary gateway-specific metadata.
     * Reserved for future gateway integrations (e.g. Razorpay order/payment objects).
     */
    gatewayMetadata: {
      type: mongoose.Schema.Types.Mixed,
    },

    /** Student who submitted the payment details */
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },

    /** When the payment details were submitted */
    submittedAt: {
      type: Date,
    },

    /** Admin who verified or rejected the payment */
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },

    /** When the admin acted on the payment */
    verifiedAt: {
      type: Date,
    },

    /** Reason provided by admin when rejecting */
    rejectionReason: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// ── Indexes ───────────────────────────────────────────────────────────────────

/**
 * Partial unique index on transactionId:
 * Only Submitted/Verified payments must have a unique transactionId.
 * Pending and Rejected records are excluded so the field can remain empty/null.
 */
paymentSchema.index(
  { transactionId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      transactionId: { $type: 'string' },
      status: { $in: ['Submitted', 'Verified'] },
    },
  }
);

paymentSchema.index({ team: 1, round: 1, createdAt: -1 });
paymentSchema.index({ round: 1, status: 1 });

module.exports = mongoose.model('Payment', paymentSchema);
