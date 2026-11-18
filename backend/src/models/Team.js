/**
 * Team.js — Mongoose model for hackathon teams.
 */

'use strict';

const mongoose = require('mongoose');

const teamSchema = new mongoose.Schema(
  {
    /** System-generated unique Team ID, e.g. TEAM-2026-001 */
    teamId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    /** Display name chosen by the leader */
    teamName: {
      type: String,
      required: true,
      trim: true,
      // NOTE: no unique index here — uniqueness is enforced via teamNameNormalized
    },

    /**
     * Lowercase, trimmed version of teamName used for unique enforcement.
     * Populated by the pre-validate hook below.
     */
    teamNameNormalized: {
      type: String,
      required: true,
      trim: true,
    },

    /** Shareable invite code for joining the team */
    inviteCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    /** The student who created the team (team leader) */
    leader: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true, // a student can lead only one team
    },

    /** All team members (including the leader) */
    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],

    /** Assigned mentor */
    mentor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Mentor',
    },

    /** Hackathon domain chosen by the team */
    domain: {
      type: String,
      trim: true,
    },

    /** College / institution of the team */
    college: {
      type: String,
      trim: true,
    },

    /** Current active round number */
    currentRound: {
      type: Number,
      default: 1,
    },

    /** Overall team status in the hackathon */
    status: {
      type: String,
      enum: ['Pending', 'Selected', 'Not Selected', 'Qualified for Next Round', 'Finalist'],
      default: 'Pending',
    },

    /** Payment status (for teams shortlisted after Round 1 to enter Round 2) */
    paymentStatus: {
      type: String,
      enum: ['Not Required', 'Pending', 'Submitted', 'Verified', 'Rejected'],
      default: 'Not Required',
    },

    /**
     * Round 2 payment amount set from common Round 2 fee.
     */
    paymentAmount: {
      type: Number,
    },

    /** Round 3 payment status (for teams advanced to Round 3 on-site hackathon) */
    round3PaymentStatus: {
      type: String,
      enum: ['Not Required', 'Pending', 'Submitted', 'Verified', 'Rejected'],
      default: 'Not Required',
    },

    /** Round 3 payment amount set from common Round 3 fee */
    round3PaymentAmount: {
      type: Number,
    },

    /** When true, team composition cannot be changed */
    isLocked: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// ── Pre-validate hook: normalize team name ────────────────────────────────────
teamSchema.pre('validate', function () {
  if (this.teamName) {
    this.teamNameNormalized = this.teamName.trim().toLowerCase();
  }
});

// ── Indexes ───────────────────────────────────────────────────────────────────

// Unique case-insensitive team name
teamSchema.index({ teamNameNormalized: 1 }, { unique: true });

// Each student can be in at most one team
teamSchema.index({ members: 1 }, { unique: true });

module.exports = mongoose.model('Team', teamSchema);
