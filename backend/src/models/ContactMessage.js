/**
 * ContactMessage.js — Mongoose model for public contact-form submissions.
 */

'use strict';

const mongoose = require('mongoose');

const contactMessageSchema = new mongoose.Schema(
  {
    /** Sender's name */
    name: {
      type: String,
      required: true,
      trim: true,
    },

    /** Sender's email */
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    /** Subject line */
    subject: {
      type: String,
      required: true,
      trim: true,
    },

    /** Message body */
    message: {
      type: String,
      required: true,
      trim: true,
    },

    /** Admin-facing status */
    status: {
      type: String,
      enum: ['New', 'Read', 'Replied'],
      default: 'New',
    },

    /** Private admin notes (not shown to the sender) */
    adminNotes: {
      type: String,
      trim: true,
    },

    /** Whether a notification email has been sent to the admin */
    emailSentToAdmin: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('ContactMessage', contactMessageSchema);
