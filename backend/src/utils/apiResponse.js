/**
 * apiResponse.js — Utility helpers for consistent API responses.
 * All responses follow the shape: { success, message, data }
 */

'use strict';

/**
 * Send a successful JSON response.
 *
 * @param {import('express').Response} res
 * @param {string} message      - Human-readable success message
 * @param {*}      [data=null]  - Response payload
 * @param {number} [statusCode=200]
 */
function sendSuccess(res, message, data = null, statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

/**
 * Send an error JSON response.
 *
 * @param {import('express').Response} res
 * @param {string} message      - Human-readable error message
 * @param {*}      [data=null]  - Additional error details
 * @param {number} [statusCode=400]
 */
function sendError(res, message, data = null, statusCode = 400) {
  return res.status(statusCode).json({
    success: false,
    message,
    data,
  });
}

module.exports = { sendSuccess, sendError };
