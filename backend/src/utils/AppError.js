/**
 * AppError.js — Custom operational error class.
 * Throw AppError for known, expected errors (validation failures, 404s, etc.).
 * The error middleware checks isOperational to decide response format.
 */

'use strict';

class AppError extends Error {
  /**
   * @param {string} message    - Human-readable error message
   * @param {number} statusCode - HTTP status code to send
   */
  constructor(message, statusCode) {
    super(message);

    this.statusCode = statusCode;
    // Mark as an operational (expected) error — not a programmer bug
    this.isOperational = true;

    // Capture a clean stack trace (excludes this constructor call)
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
