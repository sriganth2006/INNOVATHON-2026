/**
 * mentorRoutes.js — Express routing for Mentor operations.
 */

'use strict';

const express = require('express');
const router = express.Router();

const {
  lookupMentorById,
  getMentorProfile,
  updateMentorProfile,
  getAssignedTeams,
  getAssignedSubmissions,
  getSubmissionDetails,
  addMentorFeedback,
} = require('../controllers/mentorController');

const {
  lookupMentorValidator,
  updateMentorProfileValidator,
} = require('../validators/mentorValidators');

const {
  mentorFeedbackValidator,
  submissionIdParamValidator,
} = require('../validators/submissionValidators');

const { validate } = require('../middleware/validateMiddleware');
const { protect, authorizeRoles, requirePasswordChanged } = require('../middleware/authMiddleware');

// Public safe lookup (used during team creation)
router.get('/lookup/:mentorId', lookupMentorValidator, validate, lookupMentorById);

// Protected mentor routes (require login, 'mentor' role, and mandatory first-login password change completed)
router.use(protect, authorizeRoles('mentor'), requirePasswordChanged);

router.get('/profile', getMentorProfile);
router.put('/profile', updateMentorProfileValidator, validate, updateMentorProfile);
router.get('/teams', getAssignedTeams);

// Submission reviews
router.get('/submissions', getAssignedSubmissions);
router.get('/submissions/:submissionId', submissionIdParamValidator, validate, getSubmissionDetails);
router.post('/submissions/:submissionId/feedback', submissionIdParamValidator, mentorFeedbackValidator, validate, addMentorFeedback);

module.exports = router;
