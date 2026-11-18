/**
 * Otp.js — Mongoose model for email OTP verification tokens.
 * Uses a TTL index so MongoDB automatically deletes expired documents.
 */

'use strict';

const mongoose = require('mongoose');

const otpSchema = new mongoose.Schema({
  /** Email address this OTP was sent to */
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
  },

  /**
   * Bcrypt-hashed OTP code — never store plain-text OTPs.
   * select:false keeps it out of normal queries.
   */
  otpHash: {
    type: String,
    required: true,
    select: false,
  },

  /** Reason the OTP was generated */
  purpose: {
    type: String,
    enum: ['verify_email', 'reset_password'],
    required: true,
  },

  /** Number of verification attempts made against this OTP */
  attempts: {
    type: Number,
    default: 0,
  },

  /** Timestamp of the last time an OTP was sent to this address for this purpose */
  lastSentAt: {
    type: Date,
  },

  /**
   * Hard expiry date — MongoDB TTL index removes the document at this time.
   * Pass expireAfterSeconds:0 so MongoDB deletes when expiresAt is reached.
   */
  expiresAt: {
    type: Date,
    required: true,
  },
  // Note: NO timestamps:true — keep this model lightweight
});

// TTL index: document is deleted by MongoDB when expiresAt passes
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Compound index for efficient lookup of an email+purpose pair
otpSchema.index({ email: 1, purpose: 1 });

module.exports = mongoose.model('Otp', otpSchema);
