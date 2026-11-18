/**
 * submissionRoutes.js — Express routes for hackathon round submissions:
 * - Round 1 concept submission & editing
 * - Round 2 technical submission & editing
 * - Student team submission status retrieval
 * - Hardened document streaming
 */

'use strict';

const express = require('express');
const router = express.Router();

const {
  submitRound1,
  editRound1,
  getMyTeamSubmission,
  submitRound2,
  editRound2,
  getMyTeamRound2Submission,
  streamDocumentFile,
} = require('../controllers/submissionController');

const {
  conceptSubmissionValidator,
  submissionIdParamValidator,
} = require('../validators/submissionValidators');
const { round2SubmissionValidator } = require('../validators/paymentValidators');

const {
  uploadConceptDocument,
  uploadRound2Document,
} = require('../middleware/uploadMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

// Document streaming: accessible to Team Members, Assigned Mentor, and Admin
router.get(
  '/:submissionId/document',
  protect,
  submissionIdParamValidator,
  validate,
  streamDocumentFile
);

// Student protected routes
router.use(protect, authorizeRoles('student'));

// ── Round 1 Routes ────────────────────────────────────────────────────────────
router.get('/my-team', getMyTeamSubmission);
router.post('/round1', uploadConceptDocument, conceptSubmissionValidator, validate, submitRound1);
router.put('/round1', uploadConceptDocument, conceptSubmissionValidator, validate, editRound1);

// ── Round 2 Routes ────────────────────────────────────────────────────────────
router.get('/round2/my-team', getMyTeamRound2Submission);
router.post('/round2', uploadRound2Document, round2SubmissionValidator, validate, submitRound2);
router.put('/round2', uploadRound2Document, editRound2);

module.exports = router;
