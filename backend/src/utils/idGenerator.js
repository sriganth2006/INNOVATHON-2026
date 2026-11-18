/**
 * idGenerator.js — Atomic sequential ID and temporary password generators.
 */

'use strict';

const crypto = require('crypto');
const Counter = require('../models/Counter');

/**
 * Atomically generates the next sequential Mentor ID, e.g. MEN-2026-001.
 * Uses Counter collection with upsert to prevent duplicates during concurrent calls.
 *
 * @returns {Promise<string>} Next Mentor ID
 */
async function generateMentorId() {
  const counter = await Counter.findByIdAndUpdate(
    'mentor_2026',
    { $inc: { seq: 1 } },
    { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true }
  );

  const paddedSeq = String(counter.seq).padStart(3, '0');
  return `MEN-2026-${paddedSeq}`;
}

/**
 * Atomically generates the next sequential Team ID, e.g. INN-2026-001.
 *
 * @returns {Promise<string>} Next Team ID
 */
async function generateTeamId() {
  const counter = await Counter.findByIdAndUpdate(
    'team_2026',
    { $inc: { seq: 1 } },
    { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true }
  );

  const paddedSeq = String(counter.seq).padStart(3, '0');
  return `INN-2026-${paddedSeq}`;
}

/**
 * Generates a cryptographically strong 12-character temporary password.
 * Contains uppercase, lowercase, numbers, and allowed symbols.
 *
 * @returns {string} 12-character random password
 */
function generateTempPassword() {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*';

  // Ensure at least one character from each set
  let password = [
    upper[crypto.randomInt(0, upper.length)],
    lower[crypto.randomInt(0, lower.length)],
    digits[crypto.randomInt(0, digits.length)],
    symbols[crypto.randomInt(0, symbols.length)],
  ];

  const allChars = upper + lower + digits + symbols;
  for (let i = password.length; i < 12; i++) {
    password.push(allChars[crypto.randomInt(0, allChars.length)]);
  }

  // Shuffle securely
  for (let i = password.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [password[i], password[j]] = [password[j], password[i]];
  }

  return password.join('');
}

module.exports = {
  generateMentorId,
  generateTeamId,
  generateTempPassword,
};
