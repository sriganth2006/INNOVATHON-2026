/**
 * Notification.js — Mongoose model for in-app notifications.
 * Scope can be 'student' (single user) or 'team' (all team members).
 */

'use strict';

const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    /** Whether this notification targets an individual student or a whole team */
    scope: {
      type: String,
      enum: ['student', 'team'],
      required: true,
    },

    /**
     * Target user (required when scope === 'student').
     * Validated in the pre-validate hook.
     */
    recipientUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },

    /**
     * Target team (required when scope === 'team').
     * All team members are considered recipients.
     */
    recipientTeam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
    },

    /** Notification category for filtering/icon purposes */
    category: {
      type: String,
      enum: ['join_request', 'team_update', 'mentor_feedback', 'payment', 'round_result', 'system'],
      required: true,
    },

    /** Short notification title */
    title: {
      type: String,
      required: true,
      trim: true,
    },

    /** Full notification body */
    message: {
      type: String,
      required: true,
      trim: true,
    },

    /** Arbitrary extra data (e.g. join request ID, payment ID) for deep-linking */
    metadata: {
      type: mongoose.Schema.Types.Mixed,
    },

    /** List of users who have marked this notification as read */
    readBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
  },
  {
    timestamps: true,
  }
);

// ── Pre-validate hook: enforce conditional required fields ────────────────────
notificationSchema.pre('validate', function (next) {
  if (this.scope === 'student' && !this.recipientUser) {
    const err = new Error('recipientUser is required when scope is "student"');
    if (typeof next === 'function') return next(err);
    throw err;
  }
  if (this.scope === 'team' && !this.recipientTeam) {
    const err = new Error('recipientTeam is required when scope is "team"');
    if (typeof next === 'function') return next(err);
    throw err;
  }
  if (typeof next === 'function') next();
});

// ── Indexes ───────────────────────────────────────────────────────────────────

// Efficient fetch of notifications for a specific user, newest first
notificationSchema.index({ recipientUser: 1, createdAt: -1 });

// Efficient fetch of notifications for a specific team, newest first
notificationSchema.index({ recipientTeam: 1, createdAt: -1 });

// Partial unique index: guarantees exactly one notification per team per round result
notificationSchema.index(
  { recipientTeam: 1, category: 1, 'metadata.round': 1 },
  {
    unique: true,
    partialFilterExpression: {
      scope: 'team',
      category: 'round_result',
      'metadata.round': { $exists: true },
    },
  }
);

module.exports = mongoose.model('Notification', notificationSchema);
