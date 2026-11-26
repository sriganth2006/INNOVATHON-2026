/**
 * teamRoutes.js — Express routing for student team management.
 */

'use strict';

const express = require('express');
const router = express.Router();

const {
  createTeam,
  getMyTeam,
  lookupTeamByCode,
  sendJoinRequest,
  cancelJoinRequest,
  respondJoinRequest,
  removeMember,
  addMember,
  updateTeamDomain,
  updateTeamMentor,
} = require('../controllers/teamController');

const {
  createTeamValidator,
  updateTeamMentorValidator,
  joinTeamValidator,
  respondRequestValidator,
  updateDomainValidator,
  requestIdParamValidator,
  memberIdParamValidator,
  addMemberValidator,
} = require('../validators/teamValidators');

const { validate } = require('../middleware/validateMiddleware');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

// Public / Safe team preview lookup
router.get('/lookup/:code', lookupTeamByCode);

// Protected routes (Student role required)
router.use(protect, authorizeRoles('student'));

router.post('/', createTeamValidator, validate, createTeam);
router.get('/my-team', getMyTeam);
router.get('/my', getMyTeam);
router.post('/join', joinTeamValidator, validate, sendJoinRequest);
router.delete('/requests/:requestId', requestIdParamValidator, validate, cancelJoinRequest);
router.patch('/requests/:requestId', requestIdParamValidator, respondRequestValidator, validate, respondJoinRequest);
router.post('/:teamId/members', addMemberValidator, validate, addMember);
router.post('/members', addMemberValidator, validate, addMember);
router.delete('/:teamId/members/:memberId', memberIdParamValidator, validate, removeMember);
router.delete('/members/:memberId', memberIdParamValidator, validate, removeMember);
router.put('/domain', updateDomainValidator, validate, updateTeamDomain);
router.put('/mentor', updateTeamMentorValidator, validate, updateTeamMentor);

module.exports = router;
