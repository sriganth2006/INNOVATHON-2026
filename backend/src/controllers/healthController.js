/**
 * healthController.js — Health-check controller.
 * GET /api/health  → returns server and database status.
 */

'use strict';

const mongoose = require('mongoose');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

/**
 * Health check endpoint.
 * Reports: overall status, DB connection state, dbTarget, server uptime, timestamp.
 */
const getHealth = asyncHandler(async (req, res) => {
  // mongoose.connection.readyState: 0=disconnected, 1=connected, 2=connecting, 3=disconnecting
  const dbConnected = mongoose.connection.readyState === 1;

  return sendSuccess(res, 'Server is healthy', {
    status: 'ok',
    database: dbConnected ? 'connected' : 'disconnected',
    dbTarget: process.env.DB_TARGET,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

module.exports = { getHealth };
