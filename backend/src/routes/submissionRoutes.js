/**
 * submissionRoutes.js — Express routes for hackathon round submissions:
 * - Round 1 concept submission & editing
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
  streamDocumentFile,
} = require('../controllers/submissionController');

const {
  conceptSubmissionValidator,
  submissionIdParamValidator,
} = require('../validators/submissionValidators');

const { uploadConceptDocument } = require('../middleware/uploadMiddleware');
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

router.get('/my-team', getMyTeamSubmission);
router.post('/round1', uploadConceptDocument, conceptSubmissionValidator, validate, submitRound1);
router.put('/round1', uploadConceptDocument, conceptSubmissionValidator, validate, editRound1);

module.exports = router;
