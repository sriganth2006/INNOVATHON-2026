/**
 * contactRoutes.js — Express routing for public contact form and admin inbox.
 */

'use strict';

const express = require('express');
const router = express.Router();

const {
  submitContactMessage,
  listContactMessages,
  updateContactMessage,
} = require('../controllers/contactController');

const {
  submitContactValidator,
  updateContactValidator,
  listContactQueryValidator,
} = require('../validators/contactValidators');

const { validate } = require('../middleware/validateMiddleware');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const { contactLimiter } = require('../middleware/rateLimitMiddleware');

// ── Public submission (rate-limited) ──────────────────────────────────────────
router.post('/', contactLimiter, submitContactValidator, validate, submitContactMessage);

// ── Admin management ──────────────────────────────────────────────────────────
router.get('/', protect, authorizeRoles('admin'), listContactQueryValidator, validate, listContactMessages);
router.patch('/:id', protect, authorizeRoles('admin'), updateContactValidator, validate, updateContactMessage);

module.exports = router;
