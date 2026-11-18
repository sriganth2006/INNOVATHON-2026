/**
 * contactValidators.js — Validation rules for public contact form submissions
 * and administrative contact message management.
 */

'use strict';

const { body, param, query } = require('express-validator');

const submitContactValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required.')
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters.'),

  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email address is required.')
    .isEmail()
    .withMessage('Please provide a valid email address.')
    .normalizeEmail(),

  body('subject')
    .trim()
    .notEmpty()
    .withMessage('Subject line is required.')
    .isLength({ min: 3, max: 150 })
    .withMessage('Subject must be between 3 and 150 characters.'),

  body('message')
    .trim()
    .notEmpty()
    .withMessage('Message body is required.')
    .isLength({ min: 10, max: 2000 })
    .withMessage('Message must be between 10 and 2000 characters.'),
];

const updateContactValidator = [
  param('id')
    .isMongoId()
    .withMessage('Invalid contact message ID format.'),

  body('status')
    .optional()
    .isIn(['New', 'Read', 'Replied'])
    .withMessage("Status must be one of: 'New', 'Read', 'Replied'."),

  body('adminNotes')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Admin notes cannot exceed 1000 characters.'),
];

const listContactQueryValidator = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer.'),

  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100.'),

  query('status')
    .optional()
    .isIn(['ALL', 'New', 'Read', 'Replied'])
    .withMessage("Status filter must be 'ALL', 'New', 'Read', or 'Replied'."),
];

module.exports = {
  submitContactValidator,
  updateContactValidator,
  listContactQueryValidator,
};
