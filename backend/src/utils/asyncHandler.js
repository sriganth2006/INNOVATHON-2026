/**
 * asyncHandler.js — Wraps async route handlers to forward errors to Express.
 * Usage: router.get('/path', asyncHandler(async (req, res, next) => { ... }))
 */

'use strict';

/**
 * Wraps an async Express handler so any thrown error is passed to next().
 *
 * @param {Function} fn - Async (req, res, next) => Promise
 * @returns {Function}  - Standard Express middleware
 */
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

module.exports = asyncHandler;
