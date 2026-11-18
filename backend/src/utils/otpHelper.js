/**
 * otpHelper.js — Crypto-secure 6-digit OTP generator, bcrypt hashing, and TTL verify.
 */

'use strict';

const crypto = require('crypto');
const bcrypt = require('bcryptjs');

/**
 * Generate a random 6-digit numeric OTP.
 * @returns {string} e.g. "849201"
 */
function generateOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Hash an OTP using bcrypt.
 * @param {string} otp 
 * @returns {Promise<string>}
 */
async function hashOtp(otp) {
  return bcrypt.hash(otp, 10);
}

/**
 * Compare plain OTP against stored hash.
 * @param {string} plainOtp 
 * @param {string} hashedOtp 
 * @returns {Promise<boolean>}
 */
async function compareOtp(plainOtp, hashedOtp) {
  return bcrypt.compare(plainOtp, hashedOtp);
}

module.exports = {
  generateOtp,
  hashOtp,
  compareOtp,
};
