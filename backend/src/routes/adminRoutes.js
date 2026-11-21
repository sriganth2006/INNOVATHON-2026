/**
 * adminRoutes.js — Express routing for Administrative features.
 */

'use strict';

const express = require('express');
const router = express.Router();

const {
  getOverviewStats,
  listStudents,
  createMentor,
  listMentors,
  toggleMentorStatus,
  resendMentorCredentials,
  getMentorActivity,
  listTeams,
  getTeamDetails,
  reassignTeamMentor,
  listSubmissions,
  getAdminSubmissionDetails,
  downloadAllSubmissions,
  shortlistRound1Teams,
  evaluateRound2Teams,
  manageRound3Finalists,
} = require('../controllers/adminController');

const {
  getAdminResultsPreview,
  publishRoundResults,
  unpublishRoundResults,
  getRoundEmailLogs,
  retryRoundFailedEmails,
  dispatchRoundEmailsExplicit,
} = require('../controllers/resultController');

const {
  createMentorValidator,
  toggleMentorStatusValidator,
  mentorIdParamValidator,
  studentListQueryValidator,
} = require('../validators/adminValidators');
const {
  batchShortlistValidator,
  evaluateRound2Validator,
} = require('../validators/paymentValidators');

const { validate } = require('../middleware/validateMiddleware');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

// All admin routes require authentication and 'admin' role
router.use(protect, authorizeRoles('admin'));

router.get('/overview', getOverviewStats);
router.get('/students', studentListQueryValidator, validate, listStudents);
router.post('/mentors', createMentorValidator, validate, createMentor);
router.get('/mentors', listMentors);
router.patch('/mentors/:id/status', toggleMentorStatusValidator, validate, toggleMentorStatus);
router.post('/mentors/:id/resend-credentials', mentorIdParamValidator, validate, resendMentorCredentials);
router.get('/mentors/:id/activity', mentorIdParamValidator, validate, getMentorActivity);

// Team management
router.get('/teams', listTeams);
router.get('/teams/:id', getTeamDetails);
router.patch('/teams/:id/mentor', reassignTeamMentor);

// Submission management
router.get('/submissions', listSubmissions);
router.get('/submissions/download-all', downloadAllSubmissions);
router.get('/submissions/:submissionId', getAdminSubmissionDetails);

// Round management & Evaluation
router.post('/rounds/round1/shortlist', batchShortlistValidator, validate, shortlistRound1Teams);
router.post('/rounds/round2/evaluate', evaluateRound2Validator, validate, evaluateRound2Teams);
router.post('/rounds/round3/evaluate', manageRound3Finalists);

// Results Publication & Email Operations
router.get('/rounds/:round/results-preview', getAdminResultsPreview);
router.post('/rounds/:round/publish', publishRoundResults);
router.post('/rounds/:round/unpublish', unpublishRoundResults);
router.get('/rounds/:round/email-logs', getRoundEmailLogs);
router.post('/rounds/:round/retry-failed-emails', retryRoundFailedEmails);
router.post('/rounds/:round/dispatch-emails', dispatchRoundEmailsExplicit);

module.exports = router;
