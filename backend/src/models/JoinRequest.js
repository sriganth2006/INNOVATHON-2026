/**
 * JoinRequest.js — Mongoose model for team join requests.
 * A student sends a request to join a team; the leader accepts or rejects it.
 */

'use strict';

const mongoose = require('mongoose');

const joinRequestSchema = new mongoose.Schema(
  {
    /** The team the student wants to join */
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
    },

    /** The student making the request */
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    /** Current state of the request */
    status: {
      type: String,
      enum: ['Pending', 'Accepted', 'Rejected', 'Cancelled'],
      default: 'Pending',
    },

    /** Admin or leader who acted on this request */
    respondedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },

    /** When the request was accepted/rejected */
    respondedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// ── Partial unique index ──────────────────────────────────────────────────────
// A student cannot have two PENDING requests to the same team.
// Completed (Accepted/Rejected/Cancelled) requests are excluded so history is preserved.
joinRequestSchema.index(
  { team: 1, student: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'Pending' },
  }
);

module.exports = mongoose.model('JoinRequest', joinRequestSchema);
