/**
 * rateLimitMiddleware.js — Rate limiters for auth and OTP endpoints.
 */

'use strict';

const rateLimit = require('express-rate-limit');
const { sendError } = require('../utils/apiResponse');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // max 30 attempts per IP
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    return sendError(res, 'Too many login attempts. Please try again after 15 minutes.', null, 429);
  },
});

const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    return sendError(res, 'Too many OTP requests. Please wait a few minutes before trying again.', null, 429);
  },
});

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // max 5 messages per 15 minutes per IP
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    return sendError(res, 'Too many contact messages submitted. Please try again after 15 minutes.', null, 429);
  },
});

module.exports = {
  authLimiter,
  otpLimiter,
  contactLimiter,
};
