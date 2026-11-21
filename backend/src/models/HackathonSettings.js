/**
 * HackathonSettings.js — Singleton settings document for INNOVATHON 2026.
 * Loaded via key='default'. Admin can update all fields through the settings page.
 */

'use strict';

const mongoose = require('mongoose');

const hackathonSettingsSchema = new mongoose.Schema(
  {
    /** Singleton document key — always 'default' */
    key: {
      type: String,
      default: 'default',
      unique: true,
    },

    /** Flag indicating default seed data has been initialized (prevents subsequent overwrites) */
    isInitialized: {
      type: Boolean,
      default: false,
    },

    // ── Event Identity ────────────────────────────────────────────────────────
    eventName: { type: String, default: 'INNOVATHON 2026' },
    tagline: { type: String, default: 'Innovate. Build. Transform.' },
    organizer: { type: String, default: 'Craffix Web Technologies' },
    aboutText: { type: String },

    // ── About Page Objectives & Organizer Details ─────────────────────────────
    aboutObjectives: [
      {
        title: { type: String, required: true, trim: true },
        description: { type: String, required: true, trim: true },
        icon: { type: String, default: 'Target' },
        order: { type: Number, default: 0 },
      },
    ],
    organizerDetails: {
      collegeName: { type: String, default: 'Sri Ramakrishna Institute of Technology, Coimbatore' },
      department: { type: String, default: 'Department of Computer Science and Engineering' },
      partnerCompany: { type: String, default: 'Craffix Web Technologies' },
      collaborationSummary: { type: String },
      brochureUrl: { type: String },
      _id: false,
    },

    // ── Guidelines Management (Admin Add, Edit, Delete, Reorder) ───────────────
    guidelines: [
      {
        title: { type: String, required: true, trim: true },
        content: { type: String, required: true, trim: true },
        category: {
          type: String,
          enum: ['General', 'Eligibility', 'Submission', 'Evaluation', 'Code of Conduct'],
          default: 'General',
        },
        order: { type: Number, default: 0 },
        isPublished: { type: Boolean, default: true },
      },
    ],

    // ── FAQs Management (Admin Add, Edit, Delete, Reorder) ────────────────────
    faqs: [
      {
        question: { type: String, required: true, trim: true },
        answer: { type: String, required: true, trim: true },
        category: {
          type: String,
          enum: ['General', 'Registration', 'Eligibility', 'Submissions', 'Payments & Rounds', 'Logistics'],
          default: 'General',
        },
        order: { type: Number, default: 0 },
        isPublished: { type: Boolean, default: true },
      },
    ],

    // ── Decoupled Homepage Countdown Timer ────────────────────────────────────
    // Strictly independent of round submission deadlines & payment deadlines
    countdownTarget: {
      title: { type: String, default: 'Hackathon Grand Launch' },
      targetDate: { type: Date, default: null },
      isEnabled: { type: Boolean, default: true },
      fallbackMessage: { type: String, default: 'Registrations Open' },
      _id: false,
    },

    // ── Team Size Rules ───────────────────────────────────────────────────────
    teamSize: {
      min: { type: Number, default: 4 },
      max: { type: Number, default: 5 },
    },

    // ── Hackathon Domains ─────────────────────────────────────────────────────
    domains: [
      {
        name: { type: String, required: true },
        description: { type: String },
        icon: { type: String },
        tracks: [{ type: String }],
        _id: false,
      },
    ],

    // ── Round Definitions ─────────────────────────────────────────────────────
    rounds: [
      {
        number: { type: Number },
        name: { type: String },
        description: { type: String },
        isFree: { type: Boolean },
        _id: false,
      },
    ],

    // ── Important Dates ───────────────────────────────────────────────────────
    importantDates: [
      {
        label: { type: String },
        date: { type: Date },
        _id: false,
      },
    ],

    // ── Team Rules ────────────────────────────────────────────────────────────
    teamRules: [{ type: String }],

    // ── Prizes ────────────────────────────────────────────────────────────────
    prizes: [
      {
        position: { type: String },
        reward: { type: String },
        _id: false,
      },
    ],

    // ── Payment ───────────────────────────────────────────────────────────────
    /** Common Round 2 registration fee (in INR) applied to all shortlisted teams */
    round2Fee: {
      type: Number,
      default: 500,
      min: [0, 'Round 2 fee cannot be negative'],
    },
    /** Common Round 3 registration fee (in INR) applied to all teams advancing to Round 3 */
    round3Fee: {
      type: Number,
      default: 1000,
      min: [0, 'Round 3 fee cannot be negative'],
    },
    /** File path / URL of the uploaded UPI QR image */
    paymentQrPath: { type: String },
    /** Admin UPI ID shown to participants */
    upiId: { type: String },

    // ── Guidelines PDF ────────────────────────────────────────────────────────
    guidelinesPdfPath: { type: String },
    guidelinesPdfOriginalName: { type: String, trim: true },
    guidelinesPdfUploadedAt: { type: Date },
    guidelinesPdfFileSize: { type: Number },

    // ── Submission Instructions ───────────────────────────────────────────────
    submissionInstructions: {
      round1: {
        type: String,
        default: 'Submit an abstract concept paper (PDF, PPT, or Word document) or a Google Drive link. Optional 2-minute video pitch.',
      },
      round2: {
        type: String,
        default: 'Submit technical architecture, framework selections, programming languages, and prototyping document/archive.',
      },
      round3: {
        type: String,
        default: '24-hour on-campus development sprint at Sri Ramakrishna Institute of Technology, Coimbatore. Bring college ID cards and personal development hardware.',
      },
      _id: false,
    },

    // ── Payment Rules ─────────────────────────────────────────────────────────
    paymentRules: [
      {
        type: String,
      },
    ],

    // ── Round 3 Venue ─────────────────────────────────────────────────────────
    round3Venue: {
      name: { type: String },
      address: { type: String },
      reportingTime: { type: String },
      date: { type: Date },
      instructions: { type: String },
      _id: false,
    },

    // ── Contact Info ──────────────────────────────────────────────────────────
    contactInfo: {
      companyName: { type: String, default: 'Craffix Web Technologies' },
      address: { type: String },
      email: { type: String, default: 'support@innovathon2026.com' },
      phone: { type: String },
      supportHours: { type: String, default: 'Monday – Saturday: 9:00 AM – 6:00 PM IST' },
      mapEmbedUrl: { type: String },
      organizers: [
        {
          name: { type: String, required: true, trim: true },
          role: { type: String, required: true, trim: true },
          email: { type: String, trim: true, lowercase: true },
          phone: { type: String, trim: true },
          order: { type: Number, default: 0 },
        },
      ],
      socialLinks: [
        {
          platform: { type: String },
          url: { type: String },
          _id: false,
        },
      ],
      _id: false,
    },

    // ── Round Publication State ───────────────────────────────────────────────
    /** List of round labels that have been published (e.g. ['Round 1']) */
    publishedRounds: [{ type: String }],

    // ── Registration Toggles ──────────────────────────────────────────────────
    registrationOpen: { type: Boolean, default: true },
    round1Open: { type: Boolean, default: true },
    round1Deadline: { type: Date, default: null },
    round2Open: { type: Boolean, default: true },
    round2Deadline: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('HackathonSettings', hackathonSettingsSchema);
