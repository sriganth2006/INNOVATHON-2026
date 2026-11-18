/**
 * User.js — Mongoose model for student and admin accounts.
 */

'use strict';

const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    /** Student's or admin's full name */
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },

    /** Unique login email (also used for OTP verification) */
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },

    /** Contact mobile number */
    mobile: {
      type: String,
      trim: true,
    },

    /** College / institution name */
    college: {
      type: String,
      trim: true,
    },

    /** Department or branch */
    department: {
      type: String,
      trim: true,
    },

    /** Current year of study (1–5) */
    year: {
      type: Number,
      min: 1,
      max: 5,
    },

    /**
     * Hashed password — not returned in queries by default.
     * Use .select('+passwordHash') explicitly when you need it.
     */
    passwordHash: {
      type: String,
      select: false,
    },

    /** Set when the user changes their password (used to invalidate old JWTs) */
    passwordChangedAt: {
      type: Date,
    },

    /** Access role */
    role: {
      type: String,
      enum: ['student', 'admin'],
      default: 'student',
    },

    /** True once the student has verified their email via OTP */
    isVerified: {
      type: Boolean,
      default: false,
    },

    /** Reference to the team the student belongs to (null if no team yet) */
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      default: null,
    },
  },
  {
    timestamps: true, // adds createdAt and updatedAt automatically
  }
);

module.exports = mongoose.model('User', userSchema);
