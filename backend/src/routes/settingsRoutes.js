/**
 * settingsRoutes.js — Express routing for hackathon settings.
 */

'use strict';

const express = require('express');
const router = express.Router();

const { getPublicSettings } = require('../controllers/settingsController');

// Public route to fetch domains and team rules
router.get('/public', getPublicSettings);

module.exports = router;
