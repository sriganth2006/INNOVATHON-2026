/**
 * mentorController.js — Controller handling Mentor portal endpoints:
 * Public safe lookup, profile view, and non-sensitive profile updates.
 */

'use strict';

const Mentor = require('../models/Mentor');
const Team = require('../models/Team');
const Submission = require('../models/Submission');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');

/**
 * @desc    Safe public lookup of mentor by Mentor ID
 * @route   GET /api/mentor/lookup/:mentorId
 * @access  Public
 */
const lookupMentorById = asyncHandler(async (req, res) => {
  const { mentorId } = req.params;
  const trimmedId = (mentorId || '').trim().toUpperCase();

  const mentor = await Mentor.findOne({
    mentorId: trimmedId,
    isActive: true,
  }).select('mentorId fullName department designation organization');

  if (!mentor) {
    return sendError(res, 'No active mentor found with this Mentor ID.', null, 404);
  }

  const mentorData = {
    mentorId: mentor.mentorId,
    fullName: mentor.fullName,
    department: mentor.department,
    designation: mentor.designation,
    organization: mentor.organization,
  };

  return sendSuccess(res, 'Mentor verified successfully.', {
    mentor: mentorData,
    ...mentorData,
  });
});

/**
 * @desc    Get currently logged in mentor profile
 * @route   GET /api/mentor/profile
 * @access  Auth (Mentor, password changed)
 */
const getMentorProfile = asyncHandler(async (req, res) => {
  const mentor = req.user;

  return sendSuccess(res, 'Mentor profile retrieved.', {
    id: mentor._id,
    mentorId: mentor.mentorId,
    fullName: mentor.fullName,
    email: mentor.email,
    mobile: mentor.mobile,
    department: mentor.department,
    designation: mentor.designation,
    organization: mentor.organization,
    isActive: mentor.isActive,
    mustChangePassword: mentor.mustChangePassword,
  });
});

/**
 * @desc    Update mentor profile fields
 * @route   PUT /api/mentor/profile
 * @access  Auth (Mentor, password changed)
 */
const updateMentorProfile = asyncHandler(async (req, res) => {
  const { mobile, department, designation, organization } = req.body;
  const mentor = req.user;

  if (mobile !== undefined) mentor.mobile = mobile.trim();
  if (department !== undefined) mentor.department = department.trim();
  if (designation !== undefined) mentor.designation = designation.trim();
  if (organization !== undefined) mentor.organization = organization.trim();

  await mentor.save();

  return sendSuccess(res, 'Mentor profile updated successfully.', {
    id: mentor._id,
    mentorId: mentor.mentorId,
    fullName: mentor.fullName,
    email: mentor.email,
    mobile: mentor.mobile,
    department: mentor.department,
    designation: mentor.designation,
    organization: mentor.organization,
  });
});

/**
 * @desc    Get all teams assigned to the logged-in mentor
 * @route   GET /api/mentor/teams
 * @access  Auth (Mentor, password changed)
 */
const getAssignedTeams = asyncHandler(async (req, res) => {
  const teams = await Team.find({ mentor: req.user._id })
    .populate('leader', 'fullName email mobile college department year')
    .populate('members', 'fullName email mobile college department year')
    .sort({ createdAt: -1 });

  return sendSuccess(res, 'Assigned teams retrieved successfully.', { teams });
});

/**
 * @desc    Get all Round 1 submissions for teams assigned to the logged-in mentor
 * @route   GET /api/mentor/submissions
 * @access  Auth (Mentor, password changed)
 */
const getAssignedSubmissions = asyncHandler(async (req, res) => {
  const mentorId = req.user._id;

  const teams = await Team.find({ mentor: mentorId }).select('_id');
  const teamIds = teams.map((t) => t._id);

  const roundQuery = req.query.round ? { round: Number(req.query.round) } : {};

  const submissions = await Submission.find({ team: { $in: teamIds }, ...roundQuery })
    .populate('team', 'teamId teamName domain college leader members isLocked status')
    .populate('submittedBy', 'fullName email mobile college')
    .populate('mentorFeedback.mentor', 'mentorId fullName department')
    .sort({ createdAt: -1 });

  return sendSuccess(res, 'Assigned submissions retrieved successfully.', { submissions });
});

/**
 * @desc    Get details of an assigned team's submission
 * @route   GET /api/mentor/submissions/:submissionId
 * @access  Auth (Mentor, password changed)
 */
const getSubmissionDetails = asyncHandler(async (req, res) => {
  const { submissionId } = req.params;
  const mentorId = req.user._id;

  const submission = await Submission.findById(submissionId)
    .populate('team', 'teamId teamName domain college leader members mentor isLocked status')
    .populate('submittedBy', 'fullName email mobile college')
    .populate('mentorFeedback.mentor', 'mentorId fullName department');

  if (!submission) {
    return sendError(res, 'Submission not found.', null, 404);
  }

  const teamMentor = submission.team?.mentor?._id || submission.team?.mentor;
  if (!teamMentor || teamMentor.toString() !== mentorId.toString()) {
    return sendError(res, 'Access denied: this team is not assigned to you.', null, 403);
  }

  return sendSuccess(res, 'Submission details retrieved.', { submission });
});

/**
 * @desc    Add review feedback to an assigned team's submission
 * @route   POST /api/mentor/submissions/:submissionId/feedback
 * @access  Auth (Mentor, password changed)
 */
const addMentorFeedback = asyncHandler(async (req, res) => {
  const { submissionId } = req.params;
  const { comment } = req.body;
  const mentorId = req.user._id;

  const submission = await Submission.findById(submissionId).populate('team');
  if (!submission) {
    return sendError(res, 'Submission not found.', null, 404);
  }

  const teamMentor = submission.team?.mentor?._id || submission.team?.mentor;
  if (!teamMentor || teamMentor.toString() !== mentorId.toString()) {
    return sendError(res, 'Access denied: this team is not assigned to you.', null, 403);
  }

  // Append new feedback entry (preserving chronological history)
  submission.mentorFeedback.push({
    mentor: mentorId,
    comment: comment.trim(),
    givenAt: new Date(),
  });

  submission.status = 'Feedback Provided';
  await submission.save();

  const populated = await Submission.findById(submissionId)
    .populate('mentorFeedback.mentor', 'mentorId fullName department');

  return sendSuccess(res, 'Mentor feedback posted successfully.', {
    submission: populated,
    mentorFeedback: populated.mentorFeedback,
  });
});

module.exports = {
  lookupMentorById,
  getMentorProfile,
  updateMentorProfile,
  getAssignedTeams,
  getAssignedSubmissions,
  getSubmissionDetails,
  addMentorFeedback,
};
