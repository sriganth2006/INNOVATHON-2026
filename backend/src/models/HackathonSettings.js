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

    // ── Event Identity ────────────────────────────────────────────────────────
    eventName: { type: String, default: 'INNOVATHON 2026' },
    tagline: { type: String, default: 'Innovate. Build. Transform.' },
    organizer: { type: String, default: 'CraffixWeb Technologies in association with SRIT CSE' },
    aboutText: { type: String },

    // ── Team Size Rules ───────────────────────────────────────────────────────
    teamSize: {
      min: { type: Number, default: 4 },
      max: { type: Number, default: 5 },
    },

    // ── Hackathon Domains ─────────────────────────────────────────────────────
    domains: [
      {
        name: { type: String },
        description: { type: String },
        icon: { type: String },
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
        default: '24-hour on-campus development sprint at SRIT. Bring college ID cards and personal development hardware.',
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
      companyName: { type: String },
      address: { type: String },
      email: { type: String },
      phone: { type: String },
      mapEmbedUrl: { type: String },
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
