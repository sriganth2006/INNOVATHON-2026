/**
 * errorMiddleware.js — Centralized Express error handling.
 *
 * Handles:
 *  - AppError (operational)        → err.statusCode
 *  - Mongoose ValidationError      → 422
 *  - Mongoose duplicate key (11000)→ 409
 *  - JWT errors                    → 401
 *  - Everything else               → 500
 *
 * Also exports notFoundHandler for unmatched routes.
 */

'use strict';

const { sendError } = require('../utils/apiResponse');

/**
 * Global error handler middleware.
 * Must be registered AFTER all routes with app.use(errorHandler).
 */
function errorHandler(err, req, res, next) {
  // ── Operational errors (thrown via AppError or with statusCode) ───────────────
  if (err.isOperational || err.statusCode) {
    return sendError(res, err.message, null, err.statusCode || 400);
  }

  // ── Mongoose Validation Error ────────────────────────────────────────────────
  if (err.name === 'ValidationError') {
    // Collect all field messages into a readable string
    const messages = Object.values(err.errors).map((e) => e.message).join('; ');
    return sendError(res, `Validation failed: ${messages}`, null, 422);
  }

  // ── Mongoose Duplicate Key ───────────────────────────────────────────────────
  if (err.code === 11000) {
    // Extract the field name from the keyValue object
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    return sendError(res, `Duplicate value for ${field}. Please use a different value.`, null, 409);
  }

  // ── JWT Errors ───────────────────────────────────────────────────────────────
  if (err.name === 'JsonWebTokenError') {
    return sendError(res, 'Invalid token. Please log in again.', null, 401);
  }
  if (err.name === 'TokenExpiredError') {
    return sendError(res, 'Your session has expired. Please log in again.', null, 401);
  }

  // ── Unknown / Programming Errors ─────────────────────────────────────────────
  // Log internally but do NOT expose internals to the client
  console.error('[ERROR]', err);

  const message =
    process.env.NODE_ENV === 'development'
      ? err.message
      : 'An unexpected error occurred. Please try again later.';

  return sendError(res, message, null, 500);
}

/**
 * 404 handler — place after all routes, before errorHandler.
 */
function notFoundHandler(req, res) {
  return sendError(res, 'Route not found', null, 404);
}

module.exports = { errorHandler, notFoundHandler };
