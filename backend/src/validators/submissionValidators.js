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
    .isLength({ min: 5, max: 150 })
    .withMessage('Project title must be between 5 and 150 characters'),

  body('projectTitle')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ min: 5, max: 150 })
    .withMessage('Project title must be between 5 and 150 characters'),

  body().custom((val, { req }) => {
    const t = req.body.title || req.body.projectTitle;
    if (!t || !t.trim()) {
      throw new Error('Project title is required');
    }
    if (t.trim().length < 5 || t.trim().length > 150) {
      throw new Error('Project title must be between 5 and 150 characters');
    }
    return true;
  }),

  body('abstract')
    .trim()
    .notEmpty()
    .withMessage('Project abstract is required')
    .isLength({ min: 10, max: 2000 })
    .withMessage('Project abstract must be between 10 and 2000 characters'),

  body('problemStatement')
    .trim()
    .notEmpty()
    .withMessage('Problem statement is required')
    .isLength({ min: 10, max: 2000 })
    .withMessage('Problem statement must be between 10 and 2000 characters'),

  body('proposedSolution')
    .trim()
    .notEmpty()
    .withMessage('Proposed solution is required')
    .isLength({ min: 10, max: 2000 })
    .withMessage('Proposed solution must be between 10 and 2000 characters'),

  body('techStack')
    .trim()
    .notEmpty()
    .withMessage('Technology stack is required')
    .isLength({ min: 3, max: 500 })
    .withMessage('Technology stack must be between 3 and 500 characters'),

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
