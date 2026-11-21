/**
 * paymentRoutes.js — Express routing for payments.
 */

'use strict';

const express = require('express');
const router = express.Router();

const {
  getMyTeamPayment,
  submitPaymentProof,
  streamPaymentScreenshot,
  listPayments,
  getTeamPaymentHistory,
  verifyPayment,
  rejectPayment,
} = require('../controllers/paymentController');

const {
  submitProofValidator,
  verifyPaymentValidator,
  rejectPaymentValidator,
} = require('../validators/paymentValidators');

const { validate } = require('../middleware/validateMiddleware');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const { uploadPaymentScreenshot } = require('../middleware/uploadMiddleware');

// ── Student Payment Routes ───────────────────────────────────────────────────
router.get('/my-team', protect, authorizeRoles('student'), getMyTeamPayment);

router.post(
  '/submit',
  protect,
  authorizeRoles('student'),
  uploadPaymentScreenshot,
  submitProofValidator,
  validate,
  submitPaymentProof
);

router.post(
  '/submit-proof',
  protect,
  authorizeRoles('student'),
  uploadPaymentScreenshot,
  submitProofValidator,
  validate,
  submitPaymentProof
);

// Protected Screenshot Streaming (Team member, mentor, or admin)
router.get('/:paymentId/screenshot', protect, streamPaymentScreenshot);

// ── Admin Payment Routes ─────────────────────────────────────────────────────
router.get('/', protect, authorizeRoles('admin'), listPayments);
router.get('/history/:teamId', protect, authorizeRoles('admin'), getTeamPaymentHistory);

router.patch(
  '/:paymentId/verify',
  protect,
  authorizeRoles('admin'),
  verifyPaymentValidator,
  validate,
  verifyPayment
);

router.patch(
  '/:paymentId/reject',
  protect,
  authorizeRoles('admin'),
  rejectPaymentValidator,
  validate,
  rejectPayment
);

module.exports = router;
