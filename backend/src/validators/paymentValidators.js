/**
 * paymentValidators.js — Validation rules for payments and round management.
 */

'use strict';

const { body, param, query } = require('express-validator');

const submitProofValidator = [
  body('transactionId')
    .trim()
    .notEmpty()
    .withMessage('Transaction ID / UTR is required')
    .isLength({ min: 6, max: 35 })
    .withMessage('Transaction ID must be between 6 and 35 alphanumeric characters')
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('Transaction ID can only contain letters, numbers, hyphens, and underscores'),
];

const verifyPaymentValidator = [
  param('paymentId')
    .isMongoId()
    .withMessage('Invalid payment ID format'),
];

const rejectPaymentValidator = [
  param('paymentId')
    .isMongoId()
    .withMessage('Invalid payment ID format'),
  body('rejectionReason')
    .trim()
    .notEmpty()
    .withMessage('Rejection reason is required')
    .isLength({ min: 5, max: 500 })
    .withMessage('Rejection reason must be between 5 and 500 characters'),
];

const batchShortlistValidator = [
  body('teams')
    .isArray({ min: 1 })
    .withMessage('At least one team must be included in the batch operation'),
  body('teams.*.teamId')
    .trim()
    .notEmpty()
    .withMessage('Team ID is required for each entry'),
  body('teams.*.action')
    .isIn(['shortlist', 'reject'])
    .withMessage("Action must be either 'shortlist' or 'reject'"),
  body('teams.*.paymentAmount')
    .custom((val) => {
      if (val !== undefined && val !== null) {
        throw new Error(
          'Individual team payment amounts are not allowed. Please configure the common Round 2 fee in Settings.'
        );
      }
      return true;
    }),
];

const evaluateRound2Validator = [
  body('teams')
    .isArray({ min: 1 })
    .withMessage('At least one team must be included in the batch operation'),
  body('teams.*.teamId')
    .trim()
    .notEmpty()
    .withMessage('Team ID is required for each entry'),
  body('teams.*.action')
    .isIn(['advance', 'shortlist', 'reject'])
    .withMessage("Action must be 'advance', 'shortlist', or 'reject'"),
  body('teams.*.rejectionReason')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Rejection reason cannot exceed 1000 characters'),
  body('teams.*.paymentAmount')
    .custom((val) => {
      if (val !== undefined && val !== null) {
        throw new Error(
          'Individual team payment amounts are not allowed. Please configure the common Round 3 fee in Settings.'
        );
      }
      return true;
    }),
  body('teams.*.round3PaymentAmount')
    .custom((val) => {
      if (val !== undefined && val !== null) {
        throw new Error(
          'Individual team payment amounts are not allowed. Please configure the common Round 3 fee in Settings.'
        );
      }
      return true;
    }),
];

const round2SubmissionValidator = [
  body('languages')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 500 })
    .withMessage('Languages cannot exceed 500 characters'),

  body('frameworks')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 500 })
    .withMessage('Frameworks cannot exceed 500 characters'),

  body('toolsTechnologies')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 500 })
    .withMessage('Tools & technologies cannot exceed 500 characters'),

  body('implementationApproach')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 3000 })
    .withMessage('Implementation approach cannot exceed 3,000 characters'),

  body('technicalArchitecture')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 3000 })
    .withMessage('Technical architecture cannot exceed 3,000 characters'),

  body('driveLink')
    .optional({ checkFalsy: true })
    .trim()
    .isURL()
    .withMessage('Demo or repository link must be a valid URL'),
];

const round3VenueValidator = [
  body('name')
    .custom((val, { req }) => {
      const v = (val || req.body.venue || '').trim();
      if (!v || v.length < 3 || v.length > 150) {
        throw new Error('Venue name must be between 3 and 150 characters');
      }
      return true;
    }),
  body('address')
    .trim()
    .notEmpty()
    .withMessage('Venue address is required')
    .isLength({ min: 5, max: 300 })
    .withMessage('Venue address must be between 5 and 300 characters'),
  body('reportingTime')
    .trim()
    .notEmpty()
    .withMessage('Reporting time is required (e.g. 08:30 AM IST)'),
  body('date')
    .optional({ nullable: true })
    .isISO8601()
    .withMessage('Event date must be a valid ISO 8601 date'),
  body('instructions')
    .trim()
    .notEmpty()
    .withMessage('24-hour hackathon instructions are required')
    .isLength({ min: 10, max: 5000 })
    .withMessage('Instructions must be between 10 and 5,000 characters'),
];

module.exports = {
  submitProofValidator,
  verifyPaymentValidator,
  rejectPaymentValidator,
  batchShortlistValidator,
  evaluateRound2Validator,
  round2SubmissionValidator,
  round3VenueValidator,
};
