/**
 * RoundResult.js — Mongoose model for per-team per-round results.
 * Published results are visible publicly; unpublished results are admin-only.
 */

'use strict';

const mongoose = require('mongoose');

const roundResultSchema = new mongoose.Schema(
  {
    /** The team this result belongs to */
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
    },

    /** The round this result is for */
    round: {
      type: String,
      enum: ['Round 1', 'Round 2', 'Round 3', 'Final'],
      required: true,
    },

    /** Outcome for this team in this round */
    status: {
      type: String,
      enum: ['Pending', 'Selected', 'Not Selected', 'Qualified for Next Round', 'Finalist'],
    },

    /** Award or prize label (e.g. 'Winner', 'Runner-up') */
    award: {
      type: String,
      trim: true,
    },

    /** Whether this result has been published publicly */
    published: {
      type: Boolean,
      default: false,
    },

    /** When the result was published */
    publishedAt: {
      type: Date,
    },

    /** Admin who confirmed/published the result */
    confirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },

    /** Summary of email delivery for this result announcement */
    emailDeliverySummary: {
      total: { type: Number, default: 0 },
      sent: { type: Number, default: 0 },
      failed: { type: Number, default: 0 },
      status: {
        type: String,
        enum: ['not_sent', 'partial', 'sent', 'failed'],
        default: 'not_sent',
      },
      lastAttemptAt: { type: Date },
    },
  },
  {
    timestamps: true,
  }
);

// ── Indexes ───────────────────────────────────────────────────────────────────

// A team can have only one result per round
roundResultSchema.index({ team: 1, round: 1 }, { unique: true });

// Efficient querying of published results for a given round
roundResultSchema.index({ round: 1, published: 1 });

module.exports = mongoose.model('RoundResult', roundResultSchema);
