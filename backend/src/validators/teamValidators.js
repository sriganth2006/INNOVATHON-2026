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
  body('domain')
    .trim()
    .notEmpty()
    .withMessage('Hackathon domain selection is required'),
  body('mentorName')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Mentor name must be between 2 and 100 characters'),
  body('mentorEmail')
    .optional({ checkFalsy: true })
    .trim()
    .isEmail()
    .withMessage('Please provide a valid mentor email address'),
  body('mentorPhone')
    .optional({ checkFalsy: true })
    .trim(),
  body('mentorDepartment')
    .optional({ checkFalsy: true })
    .trim(),
  body('mentorCollege')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ min: 2, max: 150 })
    .withMessage('Mentor college must be between 2 and 150 characters'),
  body('members')
    .optional()
    .isArray({ max: 3 })
    .withMessage('A team can have at most 3 additional members (maximum 4 students total)'),
];

const updateTeamMentorValidator = [
  body('mentorName')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Mentor name must be between 2 and 100 characters'),
  body('mentorEmail')
    .optional({ checkFalsy: true })
    .trim()
    .isEmail()
    .withMessage('Please provide a valid mentor email address'),
  body('mentorPhone')
    .optional({ checkFalsy: true })
    .trim(),
  body('mentorDepartment')
    .optional({ checkFalsy: true })
    .trim(),
  body('mentorCollege')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ min: 2, max: 150 })
    .withMessage('Mentor college must be between 2 and 150 characters'),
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
    .notEmpty()
    .withMessage('Member ID is required'),
];

const addMemberValidator = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Member email is required')
    .isEmail()
    .withMessage('Please provide a valid member email address'),
  body('fullName')
    .optional()
    .trim(),
  body('phone')
    .optional()
    .trim(),
  body('department')
    .optional()
    .trim(),
  body('college')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ min: 2, max: 150 })
    .withMessage('College must be between 2 and 150 characters'),
  body('year')
    .optional({ checkFalsy: true })
    .isInt({ min: 1, max: 4 })
    .withMessage('Year must be between 1 and 4'),
];

module.exports = {
  createTeamValidator,
  updateTeamMentorValidator,
  joinTeamValidator,
  respondRequestValidator,
  updateDomainValidator,
  requestIdParamValidator,
  memberIdParamValidator,
  addMemberValidator,
};
