/**
 * submissionValidators.js — Input validation rules for Round 1 submissions and reviews.
 */

'use strict';

const { body, param } = require('express-validator');
const { validateGoogleDriveUrl } = require('../utils/fileSecurity');

const conceptSubmissionValidator = [
  body('title')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ min: 3, max: 150 })
    .withMessage('Project title must be between 3 and 150 characters'),

  body('projectTitle')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ min: 3, max: 150 })
    .withMessage('Project title must be between 3 and 150 characters'),

  body('abstract')
    .trim()
    .notEmpty()
    .withMessage('Idea abstract is required')
    .isLength({ min: 20, max: 3000 })
    .withMessage('Idea abstract must be between 20 and 3,000 characters'),

  body('problemStatement')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 3000 })
    .withMessage('Problem statement cannot exceed 3000 characters'),

  body('proposedSolution')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 3000 })
    .withMessage('Proposed solution cannot exceed 3000 characters'),

  body('techStack')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Technology stack cannot exceed 1000 characters'),

  body('driveLink')
    .optional({ checkFalsy: true })
    .trim()
    .custom((val) => {
      if (val && !validateGoogleDriveUrl(val)) {
        throw new Error('Invalid document link. Only valid Google Drive or Google Docs URLs are permitted.');
      }
      return true;
    }),
];

const mentorFeedbackValidator = [
  body('comment')
    .trim()
    .notEmpty()
    .withMessage('Feedback comment is required')
    .isLength({ min: 3, max: 2000 })
    .withMessage('Feedback comment must be between 3 and 2000 characters'),
];

const submissionIdParamValidator = [
  param('submissionId')
    .isMongoId()
    .withMessage('Invalid submission ID format'),
];

module.exports = {
  conceptSubmissionValidator,
  mentorFeedbackValidator,
  submissionIdParamValidator,
};
