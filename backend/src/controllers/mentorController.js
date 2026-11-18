/**
 * mentorController.js — Controller handling Mentor portal endpoints:
 * Public safe lookup, profile view, and non-sensitive profile updates.
 */

'use strict';

const Mentor = require('../models/Mentor');
const Team = require('../models/Team');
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

module.exports = {
  lookupMentorById,
  getMentorProfile,
  updateMentorProfile,
  getAssignedTeams,
};
