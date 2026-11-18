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
} = require('../controllers/adminController');

const {
  createMentorValidator,
  toggleMentorStatusValidator,
  mentorIdParamValidator,
  studentListQueryValidator,
} = require('../validators/adminValidators');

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

module.exports = router;
