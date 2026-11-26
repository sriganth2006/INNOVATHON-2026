/**
 * settingsRoutes.js — Express routing for hackathon settings.
 */

'use strict';

const express = require('express');
const router = express.Router();

const {
  getPublicSettings,
  getAdminSettings,
  updateSettingsContent,
  updateCountdownTarget,
  updateGuidelinesItems,
  updateFaqs,
  uploadPaymentQr,
  streamPaymentQr,
  updatePaymentConfig,
  getEventSchedule,
  updateEventSchedule,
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

// ── Admin Content & Settings Routes ───────────────────────────────────────────
router.get('/admin', protect, authorizeRoles('admin'), getAdminSettings);
router.put('/content', protect, authorizeRoles('admin'), updateSettingsContent);
router.put('/countdown', protect, authorizeRoles('admin'), updateCountdownTarget);
router.put('/guidelines-items', protect, authorizeRoles('admin'), updateGuidelinesItems);
router.put('/faqs', protect, authorizeRoles('admin'), updateFaqs);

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

// ── Event Schedule Routes (Single Source of Truth) ───────────────────────────
router.get('/schedule', getEventSchedule);
router.put('/schedule', protect, authorizeRoles('admin'), updateEventSchedule);

// ── Payment QR & Configuration Routes ─────────────────────────────────────────
router.post(
  '/payment-qr',
  protect,
  authorizeRoles('admin'),
  uploadQrMiddleware,
  uploadPaymentQr
);
router.put('/payment-config', protect, authorizeRoles('admin'), updatePaymentConfig);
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
