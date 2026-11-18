/**
 * EmailDeliveryLog.js — Mongoose model for tracking individual email deliveries.
 * Supports idempotent bulk email sends (batch + deliveryKey uniqueness).
 */

'use strict';

const mongoose = require('mongoose');

const emailDeliveryLogSchema = new mongoose.Schema(
  {
    /** Identifies a bulk-send batch (e.g. 'round1-results-20261118') */
    batchId: {
      type: String,
      required: true,
      trim: true,
    },

    /**
     * Unique key for this individual delivery attempt within a batch.
     * Composed as `<batchId>:<recipientEmail>` to enable idempotent sends.
     */
    deliveryKey: {
      type: String,
      required: true,
      trim: true,
    },

    /** Associated Round (e.g. 'Round 1', 'Round 2', 'Round 3') */
    round: {
      type: String,
      trim: true,
    },

    /** Associated RoundResult document (if applicable) */
    roundResult: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RoundResult',
    },

    /** Associated Announcement document (if applicable) */
    announcement: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Announcement',
    },

    /** Associated Team (for round-result emails) */
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
    },

    /** MongoDB ObjectId of the recipient (User or Mentor) */
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },

    /** Role of the recipient — determines which model recipientId points to */
    recipientRole: {
      type: String,
      enum: ['student', 'mentor', 'admin'],
      required: true,
    },

    /** Email address the message was sent to */
    recipientEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    /** Email template name used (e.g. 'selection', 'rejection') */
    templateType: {
      type: String,
      trim: true,
    },

    /** Email subject line */
    subject: {
      type: String,
      trim: true,
    },

    /** Delivery status */
    status: {
      type: String,
      enum: ['pending', 'sending', 'sent', 'failed'],
      default: 'pending',
    },

    /** Unique token assigned to the worker holding the active delivery lease */
    leaseToken: {
      type: String,
      trim: true,
    },

    /** Timestamp when the current delivery lease was acquired */
    lockedAt: {
      type: Date,
    },

    /** Timestamp when the current delivery lease expires */
    leaseExpiresAt: {
      type: Date,
    },

    /** Admin user who authorized/triggered this delivery (if explicitly dispatched) */
    authorizedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },

    /** Number of send attempts made */
    attempts: {
      type: Number,
      default: 0,
    },

    /** Timestamp of the most recent attempt */
    lastAttemptAt: {
      type: Date,
    },

    /** Timestamp of successful delivery */
    sentAt: {
      type: Date,
    },

    /** SMTP message ID returned on success */
    messageId: {
      type: String,
      trim: true,
    },

    /** Error message from the last failed attempt */
    errorMessage: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// ── Indexes ───────────────────────────────────────────────────────────────────

// Idempotent delivery — same (deliveryKey, recipientEmail) must not be sent twice
emailDeliveryLogSchema.index({ deliveryKey: 1, recipientEmail: 1 }, { unique: true });

// Query pending/failed emails in a batch
emailDeliveryLogSchema.index({ batchId: 1, status: 1 });

// Query by round + status (note: field is 'batchId' contextually; kept as round for query flexibility)
emailDeliveryLogSchema.index({ round: 1, status: 1 });

module.exports = mongoose.model('EmailDeliveryLog', emailDeliveryLogSchema);
