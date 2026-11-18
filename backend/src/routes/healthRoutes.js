/**
 * healthRoutes.js — Routes for the health-check endpoint.
 */

'use strict';

const express = require('express');
const { getHealth } = require('../controllers/healthController');

const router = express.Router();

// GET /api/health
router.get('/', getHealth);

module.exports = router;
