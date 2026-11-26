/**
 * Mentor.js — Mongoose model for mentor accounts.
 * Mentors are created by admins, not self-registered.
 */

'use strict';

const mongoose = require('mongoose');

const mentorSchema = new mongoose.Schema(
  {
    /** System-generated unique ID, e.g. MEN-2026-001 */
    mentorId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    /** Mentor's full name */
    fullName: {
      type: String,
      required: true,
      trim: true,
    },

    /** Mentor's email (also used for communications) */
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    /** Contact mobile number */
    mobile: {
      type: String,
      trim: true,
    },

    /** Department or discipline */
    department: {
      type: String,
      trim: true,
    },

    /** Job title / designation */
    designation: {
      type: String,
      trim: true,
    },

    /** Organization or institution */
    organization: {
      type: String,
      trim: true,
    },

    /** College name */
    college: {
      type: String,
      trim: true,
    },

    /**
     * Bcrypt-hashed password.
     * select:false keeps it out of normal queries.
     */
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },

    /** True when the mentor must change their temporary password on first login */
    mustChangePassword: {
      type: Boolean,
      default: true,
    },

    /** Set when the mentor changes their password (invalidates old JWTs) */
    passwordChangedAt: {
      type: Date,
    },

    /** Whether this mentor account is active */
    isActive: {
      type: Boolean,
      default: true,
    },

    /** Monotonically incremented on every eligibility check and admin status change */
    eligibilityLockVersion: {
      type: Number,
      default: 0,
    },

    /** Admin user who created this mentor record */
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Mentor', mentorSchema);
