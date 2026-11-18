/**
 * settingsRoutes.js — Express routing for hackathon settings.
 */

'use strict';

const express = require('express');
const router = express.Router();

const {
  getPublicSettings,
  uploadPaymentQr,
  streamPaymentQr,
  updateRound3Venue,
  getRound3Venue,
  updateRound2Fee,
  getRound2Fee,
  updateRound3Fee,
  getRound3Fee,
  uploadGuidelinesPdf,
  deleteCustomGuidelinesPdf,
  downloadGuidelinesPdf,
  updateGuidelinesRules,
} = require('../controllers/settingsController');

const { round3VenueValidator } = require('../validators/paymentValidators');
const { validate } = require('../middleware/validateMiddleware');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  uploadPaymentQr: uploadQrMiddleware,
  uploadGuidelinesFile: uploadGuidelinesMiddleware,
} = require('../middleware/uploadMiddleware');

// ── Public Routes ─────────────────────────────────────────────────────────────
router.get('/public', getPublicSettings);
router.get('/guidelines/download', downloadGuidelinesPdf);

// ── Guidelines PDF Routes ─────────────────────────────────────────────────────
router.post(
  '/guidelines',
  protect,
  authorizeRoles('admin'),
  uploadGuidelinesMiddleware,
  uploadGuidelinesPdf
);
router.delete(
  '/guidelines',
  protect,
  authorizeRoles('admin'),
  deleteCustomGuidelinesPdf
);
router.put(
  '/guidelines/rules',
  protect,
  authorizeRoles('admin'),
  updateGuidelinesRules
);

// ── Payment QR Routes ─────────────────────────────────────────────────────────
router.post(
  '/payment-qr',
  protect,
  authorizeRoles('admin'),
  uploadQrMiddleware,
  uploadPaymentQr
);

router.get('/payment-qr', protect, streamPaymentQr);

// ── Round 3 Venue Routes ───────────────────────────────────────────────────────
router.put(
  '/round3-venue',
  protect,
  authorizeRoles('admin'),
  round3VenueValidator,
  validate,
  updateRound3Venue
);

router.get('/round3-venue', protect, getRound3Venue);

// ── Round 2 Common Fee Routes ───────────────────────────────────────────────
router.get('/round2-fee', protect, getRound2Fee);
router.put('/round2-fee', protect, authorizeRoles('admin'), updateRound2Fee);

// ── Round 3 Common Fee Routes ───────────────────────────────────────────────
router.get('/round3-fee', protect, getRound3Fee);
router.put('/round3-fee', protect, authorizeRoles('admin'), updateRound3Fee);

module.exports = router;
