/**
 * adminValidators.js — Validation rules for Admin operations.
 */

'use strict';

const { body, query, param } = require('express-validator');

const createMentorValidator = [
  body('fullName')
    .trim()
    .notEmpty()
    .withMessage('Full name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('mobile')
    .optional({ checkFalsy: true })
    .trim()
    .matches(/^[0-9+ -]{10,15}$/)
    .withMessage('Please provide a valid mobile number (10-15 digits)'),
  body('department')
    .trim()
    .notEmpty()
    .withMessage('Department is required'),
  body('designation')
    .optional({ checkFalsy: true })
    .trim(),
  body('organization')
    .optional({ checkFalsy: true })
    .trim(),
];

const toggleMentorStatusValidator = [
  param('id')
    .isMongoId()
    .withMessage('Invalid mentor ID parameter'),
];

const mentorIdParamValidator = [
  param('id')
    .isMongoId()
    .withMessage('Invalid mentor ID parameter'),
];

const studentListQueryValidator = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  query('college')
    .optional()
    .trim(),
  query('department')
    .optional()
    .trim(),
  query('year')
    .optional()
    .isInt({ min: 1, max: 5 })
    .withMessage('Year must be between 1 and 5'),
  query('isVerified')
    .optional()
    .isBoolean()
    .withMessage('isVerified must be a boolean'),
  query('search')
    .optional()
    .trim(),
];

module.exports = {
  createMentorValidator,
  toggleMentorStatusValidator,
  mentorIdParamValidator,
  studentListQueryValidator,
};
