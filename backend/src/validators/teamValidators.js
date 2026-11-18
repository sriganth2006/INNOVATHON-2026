/**
 * teamValidators.js — Validation rules for Team operations.
 */

'use strict';

const { body, param } = require('express-validator');

const createTeamValidator = [
  body('teamName')
    .trim()
    .notEmpty()
    .withMessage('Team name is required')
    .isLength({ min: 3, max: 50 })
    .withMessage('Team name must be between 3 and 50 characters'),
  body('mentorId')
    .trim()
    .notEmpty()
    .withMessage('Mentor ID is required')
    .matches(/^MEN-\d{4}-\d{3,}$/)
    .withMessage('Invalid Mentor ID format (expected MEN-2026-XXX)'),
  body('domain')
    .trim()
    .notEmpty()
    .withMessage('Hackathon domain selection is required'),
];

const joinTeamValidator = [
  body().custom((val, { req }) => {
    const target = req.body.code || req.body.teamId || req.body.inviteCode;
    if (!target || !target.toString().trim()) {
      throw new Error('Team ID or Invite Code is required');
    }
    return true;
  }),
];

const respondRequestValidator = [
  body('action')
    .trim()
    .notEmpty()
    .withMessage('Action is required')
    .isIn(['accept', 'reject'])
    .withMessage('Action must be either "accept" or "reject"'),
];

const updateDomainValidator = [
  body('domain')
    .trim()
    .notEmpty()
    .withMessage('Domain is required'),
];

const requestIdParamValidator = [
  param('requestId')
    .isMongoId()
    .withMessage('Invalid join request ID'),
];

const memberIdParamValidator = [
  param('memberId')
    .isMongoId()
    .withMessage('Invalid member ID'),
];

module.exports = {
  createTeamValidator,
  joinTeamValidator,
  respondRequestValidator,
  updateDomainValidator,
  requestIdParamValidator,
  memberIdParamValidator,
};
