/**
 * sanitizeMiddleware.js — NoSQL Injection & Query Sanitization Middleware.
 *
 * Recursively cleans incoming request body, query parameters, and URL parameters:
 * - Strips object keys beginning with '$' (MongoDB query operators)
 * - Strips object keys containing '.' (nested property accessors)
 * - Provides escapeRegex helper to prevent ReDoS or malformed query crashes.
 */

'use strict';

/**
 * Escapes special characters for safe use in RegExp.
 * @param {string} str - User-supplied string
 * @returns {string} Sanitized string safe for new RegExp() or MongoDB $regex
 */
function escapeRegex(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Recursively strips keys starting with '$' or containing '.' from objects.
 * Arrays and primitives are traversed or returned unchanged.
 * @param {*} val - Any input value
 * @returns {*} Sanitized value
 */
function sanitize(val) {
  if (val === null || typeof val !== 'object') {
    return val;
  }

  if (Array.isArray(val)) {
    return val.map(sanitize);
  }

  const clean = {};
  for (const [key, item] of Object.entries(val)) {
    // Drop keys that start with '$' (NoSQL operator injection) or contain '.' (prototype/path traversal)
    if (!key.startsWith('$') && !key.includes('.')) {
      clean[key] = sanitize(item);
    }
  }
  return clean;
}

/**
 * Express middleware to sanitize req.body, req.query, and req.params.
 */
function sanitizeInput(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitize(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitize(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitize(req.params);
  }
  next();
}

module.exports = {
  sanitizeInput,
  sanitize,
  escapeRegex,
};
