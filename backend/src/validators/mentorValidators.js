/**
 * mentorValidators.js — Validation rules for Mentor endpoints.
 */

'use strict';

const { body, param } = require('express-validator');

const updateMentorProfileValidator = [
  body('mobile')
    .optional({ checkFalsy: true })
    .trim()
    .matches(/^[0-9+ -]{10,15}$/)
    .withMessage('Please provide a valid mobile number (10-15 digits)'),
  body('department')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Department cannot be empty'),
  body('designation')
    .optional()
    .trim(),
  body('organization')
    .optional()
    .trim(),
];

const lookupMentorValidator = [
  param('mentorId')
    .trim()
    .notEmpty()
    .withMessage('Mentor ID is required')
    .matches(/^MEN-\d{4}-\d{3,}$/)
    .withMessage('Invalid Mentor ID format (e.g. MEN-2026-001)'),
];

module.exports = {
  updateMentorProfileValidator,
  lookupMentorValidator,
};
