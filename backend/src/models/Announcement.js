/**
 * Announcement.js — Mongoose model for admin announcements.
 * Can optionally trigger bulk emails to a target audience.
 */

'use strict';

const mongoose = require('mongoose');

const announcementSchema = new mongoose.Schema(
  {
    /** Short title of the announcement */
    title: {
      type: String,
      required: true,
      trim: true,
    },

    /** Full announcement body */
    message: {
      type: String,
      required: true,
      trim: true,
    },

    /** Who this announcement is meant for */
    targetAudience: {
      type: String,
      enum: ['all', 'students', 'mentors', 'shortlisted', 'round2', 'round3', 'finalists'],
      required: true,
    },

    /** Whether to send this announcement as an email to the target audience */
    sendEmail: {
      type: Boolean,
      default: false,
    },

    /** Summary of email delivery for this announcement */
    emailDeliverySummary: {
      total: { type: Number },
      sent: { type: Number },
      failed: { type: Number },
      status: {
        type: String,
        enum: ['not_sent', 'partial', 'sent', 'failed'],
      },
    },

    /**
     * Tracks which users have read this announcement.
     * Each entry records the user ID and their role at time of reading.
     */
    readBy: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId },
        role: { type: String },
        _id: false,
      },
    ],

    /** Admin who created the announcement */
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Announcement', announcementSchema);
