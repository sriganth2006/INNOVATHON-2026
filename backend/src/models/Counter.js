/**
 * Counter.js — Auto-increment counter for generating sequential IDs.
 * Used for mentorId (mentor_2026) and teamId (team_2026).
 *
 * Usage: Counter.findByIdAndUpdate('mentor_2026', { $inc: { seq: 1 } }, { new: true, upsert: true })
 */

'use strict';

const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema(
  {
    // _id is the sequence name, e.g. 'mentor_2026' or 'team_2026'
    _id: {
      type: String,
    },

    /** Current sequence value — incremented atomically for each new ID */
    seq: {
      type: Number,
      default: 0,
    },
  }
  // No timestamps — keep this model as lightweight as possible
);

module.exports = mongoose.model('Counter', counterSchema);
