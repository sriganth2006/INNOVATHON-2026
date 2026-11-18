/**
 * jwtHelper.js — JSON Web Token generation and verification.
 */

'use strict';

const jwt = require('jsonwebtoken');

/**
 * Generate a JWT for an authenticated user or mentor.
 * @param {Object} payload - { id, role }
 * @returns {string}
 */
function generateToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

/**
 * Verify a JWT.
 * @param {string} token 
 * @returns {Object} decoded payload
 */
function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

module.exports = {
  generateToken,
  verifyToken,
};
