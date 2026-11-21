/**
 * Submission.js — Mongoose model for round submissions.
 * Covers both Round 1 (concept fields) and Round 2 (technical fields).
 */

'use strict';

const mongoose = require('mongoose');

/** Sub-schema for uploaded files */
const fileSchema = new mongoose.Schema(
  {
    originalName: String, // filename as uploaded by user
    storedName: String,   // server-generated unique filename on disk
    subfolder: String,    // subfolder inside /uploads (e.g. 'submissions/round1')
    mimeType: String,     // e.g. 'application/pdf'
    size: Number,         // file size in bytes
    uploadedAt: Date,
  },
  { _id: false }
);

/** Sub-schema for mentor feedback entries */
const mentorFeedbackSchema = new mongoose.Schema(
  {
    mentor: { type: mongoose.Schema.Types.ObjectId, ref: 'Mentor' },
    comment: String,
    givenAt: Date,
  },
  { _id: false }
);

const submissionSchema = new mongoose.Schema(
  {
    /** Team making the submission */
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
    },

    /** Round number (1, 2, or 3) */
    round: {
      type: Number,
      enum: [1, 2, 3],
      required: true,
    },

    // ── Round 1 fields ──────────────────────────────────────────────────────
    /** Project title */
    title: { type: String, trim: true, required: true },

    /** Executive abstract */
    abstract: { type: String, trim: true, required: true },

    /** Problem being addressed */
    problemStatement: { type: String, trim: true, required: true },

    /** Proposed solution description */
    proposedSolution: { type: String, trim: true, required: true },

    /** Technology stack */
    techStack: { type: String, trim: true, required: true },

    /** Google Drive alternative link */
    driveLink: { type: String, trim: true, default: null },

    /** What makes the idea innovative and unique */
    innovationUniqueness: { type: String, trim: true },

    /** Expected outcome / impact */
    expectedOutcome: { type: String, trim: true },

    // ── Round 2 fields ──────────────────────────────────────────────────────
    /** Programming languages used */
    languages: { type: String, trim: true },

    /** Frameworks used */
    frameworks: { type: String, trim: true },

    /** Tools and technologies used */
    toolsTechnologies: { type: String, trim: true },

    /** How the team will implement the solution */
    implementationApproach: { type: String, trim: true },

    /** Architecture overview */
    technicalArchitecture: { type: String, trim: true },

    // ── Uploaded files ──────────────────────────────────────────────────────
    files: [fileSchema],

    // ── Mentor feedback (populated after review) ────────────────────────────
    mentorFeedback: [mentorFeedbackSchema],

    // ── Submission Status Lifecycle ─────────────────────────────────────────
    status: {
      type: String,
      enum: ['Under Review', 'Feedback Provided', 'Shortlisted', 'Rejected'],
      default: 'Under Review',
    },

    /** User who made the submission (team leader) */
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },

    /** Timestamp of submission */
    submittedAt: {
      type: Date,
      default: Date.now,
    },

    /** Timestamp of latest edit */
    lastEditedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// ── Virtuals ──────────────────────────────────────────────────────────────────
submissionSchema.virtual('documentFile').get(function () {
  return this.files && this.files.length > 0 ? this.files[0] : null;
});

submissionSchema.virtual('projectTitle').get(function () {
  return this.title;
}).set(function (val) {
  this.title = val;
});

submissionSchema.set('toJSON', { virtuals: true });
submissionSchema.set('toObject', { virtuals: true });

// ── Indexes ───────────────────────────────────────────────────────────────────

// A team can submit only once per round
submissionSchema.index({ team: 1, round: 1 }, { unique: true });

module.exports = mongoose.model('Submission', submissionSchema);
