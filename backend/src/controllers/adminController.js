/**
 * adminController.js — Controller handling Administrative operations:
 * Overview aggregations, student management, mentor lifecycle, and credential dispatch.
 */

'use strict';

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const archiver = require('archiver');
const User = require('../models/User');
const Mentor = require('../models/Mentor');
const Team = require('../models/Team');
const Submission = require('../models/Submission');
const Payment = require('../models/Payment');
const RoundResult = require('../models/RoundResult');
const HackathonSettings = require('../models/HackathonSettings');
const EmailDeliveryLog = require('../models/EmailDeliveryLog');
const emailService = require('../services/emailService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { runInTransaction } = require('../utils/transactionHelper');
const { generateMentorId, generateTempPassword } = require('../utils/idGenerator');
const { sendMail } = require('../config/mailer');
const {
  UPLOAD_ROUND1_DIR,
  UPLOAD_ROUND2_DIR,
  UPLOAD_ROUND3_DIR,
} = require('../middleware/uploadMiddleware');
const {
  resolveContainedFilePath,
  sanitizeDownloadFilename,
} = require('../utils/fileSecurity');
const { escapeRegex } = require('../middleware/sanitizeMiddleware');

// ── In-Memory Overview Stats Cache (15s TTL for ultra-fast dashboard transitions) ──
let cachedOverviewData = null;
let cachedOverviewTime = 0;
const OVERVIEW_CACHE_TTL_MS = 15 * 1000;

function invalidateOverviewCache() {
  cachedOverviewData = null;
  cachedOverviewTime = 0;
}

/**
 * @desc    Get dashboard overview statistics and aggregations
 * @route   GET /api/admin/overview
 * @access  Auth (Admin)
 */
const getOverviewStats = asyncHandler(async (req, res) => {
  if (cachedOverviewData && Date.now() - cachedOverviewTime < OVERVIEW_CACHE_TTL_MS) {
    return sendSuccess(res, 'Overview statistics retrieved.', cachedOverviewData);
  }

  const [
    totalStudents,
    verifiedStudents,
    totalTeams,
    teamsWithMentors,
    collegeDistribution,
    domainDistribution,
  ] = await Promise.all([
    User.countDocuments({ role: 'student' }),
    User.countDocuments({ role: 'student', isVerified: true }),
    Team.countDocuments(),
    Team.countDocuments({ mentorName: { $exists: true, $ne: '' } }),
    User.aggregate([
      { $match: { role: 'student', college: { $ne: null, $ne: '' } } },
      { $group: { _id: '$college', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 15 },
    ]),
    Team.aggregate([
      { $match: { domain: { $ne: null, $ne: '' } } },
      { $group: { _id: '$domain', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
  ]);

  const overviewPayload = {
    totalTeams,
    totals: {
      students: totalStudents,
      verifiedStudents,
      teams: totalTeams,
      mentors: teamsWithMentors,
      activeMentors: teamsWithMentors,
    },
    collegeDistribution: collegeDistribution.map((item) => ({
      college: item._id,
      count: item.count,
    })),
    domainDistribution: domainDistribution.map((item) => ({
      domain: item._id,
      count: item.count,
    })),
  };

  cachedOverviewData = overviewPayload;
  cachedOverviewTime = Date.now();

  return sendSuccess(res, 'Overview statistics retrieved.', overviewPayload);
});

/**
 * @desc    List and search students with filters and pagination
 * @route   GET /api/admin/students
 * @access  Auth (Admin)
 */
const listStudents = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const skip = (page - 1) * limit;

  const query = { role: 'student' };

  if (req.query.search) {
    const s = escapeRegex(req.query.search.trim());
    query.$or = [
      { fullName: { $regex: s, $options: 'i' } },
      { email: { $regex: s, $options: 'i' } },
      { mobile: { $regex: s, $options: 'i' } },
    ];
  }

  if (req.query.college) {
    query.college = { $regex: escapeRegex(req.query.college.trim()), $options: 'i' };
  }

  if (req.query.department) {
    query.department = { $regex: escapeRegex(req.query.department.trim()), $options: 'i' };
  }

  if (req.query.year) {
    query.year = parseInt(req.query.year, 10);
  }

  if (req.query.isVerified !== undefined) {
    query.isVerified = req.query.isVerified === 'true' || req.query.isVerified === true;
  }

  if (req.query.hasTeam === 'true') {
    query.team = { $ne: null };
  } else if (req.query.hasTeam === 'false') {
    query.team = null;
  }

  const [students, total] = await Promise.all([
    User.find(query)
      .select('-passwordHash')
      .populate('team', 'teamId teamName domain status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    User.countDocuments(query),
  ]);

  return sendSuccess(res, 'Students retrieved successfully.', {
    students,
    total,
    page,
    totalPages: Math.ceil(total / limit) || 1,
  });
});

/**
 * @desc    Create a new mentor account and dispatch credentials
 * @route   POST /api/admin/mentors
 * @access  Auth (Admin)
 */
const createMentor = asyncHandler(async (req, res) => {
  const { fullName, email, mobile, department, designation, organization } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  // Check email uniqueness across both collections
  const [existingMentor, existingUser] = await Promise.all([
    Mentor.findOne({ email: normalizedEmail }),
    User.findOne({ email: normalizedEmail }),
  ]);

  if (existingMentor || existingUser) {
    return sendError(res, 'An account with this email address already exists.', null, 409);
  }

  // Atomically generate unique sequential Mentor ID
  const mentorId = await generateMentorId();

  // Generate strong temporary password in local memory
  const tempPassword = generateTempPassword();
  const passwordHash = await bcrypt.hash(tempPassword, 12);

  const mentor = await Mentor.create({
    mentorId,
    fullName: fullName.trim(),
    email: normalizedEmail,
    mobile: mobile ? mobile.trim() : '',
    department: department.trim(),
    designation: designation ? designation.trim() : 'Mentor',
    organization: organization ? organization.trim() : 'Sri Ramakrishna Institute of Technology, Coimbatore',
    passwordHash,
    mustChangePassword: true,
    isActive: true,
    createdBy: req.user._id,
  });

  // Track delivery log
  const deliveryKey = `mentor-credentials:${normalizedEmail}:${Date.now()}`;
  const deliveryLog = await EmailDeliveryLog.create({
    batchId: 'mentor-credentials',
    deliveryKey,
    recipientId: mentor._id,
    recipientRole: 'mentor',
    recipientEmail: normalizedEmail,
    subject: 'INNOVATHON 2026 — Your Mentor Account Credentials',
    templateType: 'mentor_welcome',
    status: 'pending',
    attempts: 1,
    lastAttemptAt: new Date(),
  });

  // Dispatch credential email safely
  const mailResult = await sendMail({
    to: normalizedEmail,
    subject: 'INNOVATHON 2026 — Your Mentor Account Credentials',
    html: `
      <div style="font-family: Arial, sans-serif; padding: 24px; background-color: #f8fafc; color: #1e293b;">
        <h2 style="color: #4f46e5; margin-bottom: 8px;">Welcome to INNOVATHON 2026</h2>
        <p style="font-size: 15px; margin-top: 0;">Dear ${fullName},</p>
        <p>You have been registered as an official Hackathon Mentor by the administrative team.</p>
        
        <div style="margin: 20px 0; padding: 18px; background-color: #ffffff; border-radius: 8px; border: 1px solid #e2e8f0;">
          <p style="margin: 6px 0;"><strong>Official Mentor ID:</strong> <code style="color: #4f46e5; font-size: 16px;">${mentorId}</code></p>
          <p style="margin: 6px 0;"><strong>Temporary Password:</strong> <code style="color: #0f172a; font-size: 16px;">${tempPassword}</code></p>
        </div>

        <p style="color: #b91c1c; font-size: 14px;"><strong>Important:</strong> You must change this temporary password upon your first login before you can access the mentor portal.</p>
        <p style="font-size: 13px; color: #64748b; margin-top: 24px;">Please keep these credentials secure and do not share them with students.</p>
      </div>
    `,
    text: `Welcome to INNOVATHON 2026. Dear ${fullName}, your Mentor ID is: ${mentorId} and your Temporary Password: ${tempPassword}. You must change your password on first login.`,
  });

  if (mailResult.success) {
    deliveryLog.status = 'sent';
    deliveryLog.sentAt = new Date();
    deliveryLog.messageId = mailResult.messageId;
    await deliveryLog.save();
  } else {
    deliveryLog.status = 'failed';
    deliveryLog.errorMessage = mailResult.error;
    await deliveryLog.save();
  }

  // STRICT RULE: Never expose tempPassword in API response or console
  return sendSuccess(
    res,
    'Mentor account created successfully. Credential email dispatched.',
    {
      mentor: {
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
      },
      emailDelivery: {
        status: deliveryLog.status,
      },
    },
    201
  );
});

/**
 * @desc    List and search mentors with assigned team counts
 * @route   GET /api/admin/mentors
 * @access  Auth (Admin)
 */
const listMentors = asyncHandler(async (req, res) => {
  const search = req.query.search ? escapeRegex(req.query.search.trim()) : '';

  const matchQuery = {};
  if (search) {
    matchQuery.$or = [
      { fullName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { mentorId: { $regex: search, $options: 'i' } },
      { department: { $regex: search, $options: 'i' } },
    ];
  }

  // Aggregate with team count using Team.mentor reference
  const mentors = await Mentor.aggregate([
    { $match: matchQuery },
    {
      $lookup: {
        from: 'teams',
        localField: '_id',
        foreignField: 'mentor',
        as: 'assignedTeams',
      },
    },
    {
      $project: {
        mentorId: 1,
        fullName: 1,
        email: 1,
        mobile: 1,
        department: 1,
        designation: 1,
        organization: 1,
        isActive: 1,
        mustChangePassword: 1,
        createdAt: 1,
        assignedTeamsCount: { $size: '$assignedTeams' },
      },
    },
    { $sort: { createdAt: -1 } },
  ]);

  // Fetch recent email delivery statuses for mentors who haven't changed password
  const mentorIds = mentors.map((m) => m._id);
  const deliveryLogs = await EmailDeliveryLog.find({
    recipientId: { $in: mentorIds },
    batchId: 'mentor-credentials',
  }).sort({ createdAt: -1 });

  const deliveryMap = {};
  for (const log of deliveryLogs) {
    if (!deliveryMap[log.recipientId.toString()]) {
      deliveryMap[log.recipientId.toString()] = log.status;
    }
  }

  const enrichedMentors = mentors.map((m) => ({
    ...m,
    id: m._id,
    emailDeliveryStatus: deliveryMap[m._id.toString()] || 'unknown',
  }));

  return sendSuccess(res, 'Mentors retrieved successfully.', { mentors: enrichedMentors });
});

/**
 * @desc    Toggle mentor active status (activate / deactivate)
 * @route   PATCH /api/admin/mentors/:id/status
 * @access  Auth (Admin)
 */
const toggleMentorStatus = asyncHandler(async (req, res) => {
  const mentor = await Mentor.findById(req.params.id);
  if (!mentor) {
    return sendError(res, 'Mentor not found.', null, 404);
  }

  mentor.isActive = !mentor.isActive;
  mentor.eligibilityLockVersion = (mentor.eligibilityLockVersion || 0) + 1;
  await mentor.save();

  return sendSuccess(res, `Mentor account ${mentor.isActive ? 'activated' : 'deactivated'} successfully.`, {
    id: mentor._id,
    mentorId: mentor.mentorId,
    fullName: mentor.fullName,
    isActive: mentor.isActive,
  });
});

/**
 * @desc    Resend temporary credentials to a mentor who has not changed password
 * @route   POST /api/admin/mentors/:id/resend-credentials
 * @access  Auth (Admin)
 */
const resendMentorCredentials = asyncHandler(async (req, res) => {
  const mentor = await Mentor.findById(req.params.id);
  if (!mentor) {
    return sendError(res, 'Mentor not found.', null, 404);
  }

  if (!mentor.mustChangePassword) {
    return sendError(
      res,
      'Cannot resend temporary credentials: this mentor has already logged in and configured their permanent password.',
      null,
      400
    );
  }

  // Generate fresh temporary password in local memory
  const tempPassword = generateTempPassword();
  mentor.passwordHash = await bcrypt.hash(tempPassword, 12);
  mentor.passwordChangedAt = new Date();
  await mentor.save();

  // Log delivery attempt
  const deliveryKey = `mentor-credentials-resend:${mentor.email}:${Date.now()}`;
  const deliveryLog = await EmailDeliveryLog.create({
    batchId: 'mentor-credentials',
    deliveryKey,
    recipientId: mentor._id,
    recipientRole: 'mentor',
    recipientEmail: mentor.email,
    subject: 'INNOVATHON 2026 — Your Mentor Account Credentials (Resent)',
    templateType: 'mentor_welcome',
    status: 'pending',
    attempts: 1,
    lastAttemptAt: new Date(),
  });

  const mailResult = await sendMail({
    to: mentor.email,
    subject: 'INNOVATHON 2026 — Your Mentor Account Credentials (Resent)',
    html: `
      <div style="font-family: Arial, sans-serif; padding: 24px; background-color: #f8fafc; color: #1e293b;">
        <h2 style="color: #4f46e5; margin-bottom: 8px;">INNOVATHON 2026 Credentials Resent</h2>
        <p style="font-size: 15px; margin-top: 0;">Dear ${mentor.fullName},</p>
        <p>A fresh temporary password has been issued for your mentor account by the event administrator.</p>
        
        <div style="margin: 20px 0; padding: 18px; background-color: #ffffff; border-radius: 8px; border: 1px solid #e2e8f0;">
          <p style="margin: 6px 0;"><strong>Official Mentor ID:</strong> <code style="color: #4f46e5; font-size: 16px;">${mentor.mentorId}</code></p>
          <p style="margin: 6px 0;"><strong>Temporary Password:</strong> <code style="color: #0f172a; font-size: 16px;">${tempPassword}</code></p>
        </div>

        <p style="color: #b91c1c; font-size: 14px;"><strong>Important:</strong> You must change this temporary password upon logging in before you can access the mentor portal.</p>
      </div>
    `,
    text: `INNOVATHON 2026 Credentials Resent. Mentor ID: ${mentor.mentorId} and Temporary Password: ${tempPassword}. You must change this password upon first login.`,
  });

  if (mailResult.success) {
    deliveryLog.status = 'sent';
    deliveryLog.sentAt = new Date();
    deliveryLog.messageId = mailResult.messageId;
    await deliveryLog.save();
  } else {
    deliveryLog.status = 'failed';
    deliveryLog.errorMessage = mailResult.error;
    await deliveryLog.save();
  }

  // STRICT RULE: Never expose tempPassword in response or console
  return sendSuccess(res, 'New temporary credentials dispatched to mentor email.', {
    mentorId: mentor.mentorId,
    email: mentor.email,
    emailDelivery: {
      status: deliveryLog.status,
    },
  });
});

/**
 * @desc    Get detailed activity and assigned teams for a mentor
 * @route   GET /api/admin/mentors/:id/activity
 * @access  Auth (Admin)
 */
const getMentorActivity = asyncHandler(async (req, res) => {
  const mentor = await Mentor.findById(req.params.id);
  if (!mentor) {
    return sendError(res, 'Mentor not found.', null, 404);
  }

  const assignedTeams = await Team.find({ mentor: mentor._id })
    .populate('leader', 'fullName email mobile college')
    .populate('members', 'fullName email college')
    .sort({ createdAt: -1 });

  return sendSuccess(res, 'Mentor activity details retrieved.', {
    mentor: {
      id: mentor._id,
      mentorId: mentor.mentorId,
      fullName: mentor.fullName,
      email: mentor.email,
      department: mentor.department,
      designation: mentor.designation,
      organization: mentor.organization,
      isActive: mentor.isActive,
    },
    teams: assignedTeams,
    totalTeams: assignedTeams.length,
  });
});

/**
 * @desc    List and search all teams with filters and pagination
 * @route   GET /api/admin/teams
 * @access  Auth (Admin)
 */
const listTeams = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const skip = (page - 1) * limit;

  const query = {};

  if (req.query.search) {
    const s = escapeRegex(req.query.search.trim());
    query.$or = [
      { teamName: { $regex: s, $options: 'i' } },
      { teamId: { $regex: s, $options: 'i' } },
    ];
  }

  if (req.query.domain) {
    query.domain = { $regex: escapeRegex(req.query.domain.trim()), $options: 'i' };
  }

  if (req.query.college) {
    query.college = { $regex: escapeRegex(req.query.college.trim()), $options: 'i' };
  }

  if (req.query.status) {
    query.status = req.query.status.trim();
  }

  const [teams, total] = await Promise.all([
    Team.find(query)
      .populate('leader', 'fullName email mobile college')
      .populate('members', 'fullName email college')
      .populate('mentor', 'mentorId fullName department')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Team.countDocuments(query),
  ]);

  return sendSuccess(res, 'Teams retrieved successfully.', {
    teams,
    total,
    page,
    totalPages: Math.ceil(total / limit) || 1,
  });
});

/**
 * @desc    Admin updates mentor details for a team
 * @route   PATCH /api/admin/teams/:id/mentor
 * @access  Auth (Admin)
 */
const reassignTeamMentor = asyncHandler(async (req, res) => {
  const { mentorName, mentorEmail, mentorPhone, mentorDepartment, mentorCollege, mentorId } = req.body;
  const team = await Team.findById(req.params.id);

  if (!team) {
    return sendError(res, 'Team not found.', null, 404);
  }

  if (mentorName) team.mentorName = mentorName.trim();
  if (mentorEmail) team.mentorEmail = mentorEmail.trim().toLowerCase();
  if (mentorPhone) team.mentorPhone = mentorPhone.trim();
  if (mentorDepartment) team.mentorDepartment = mentorDepartment.trim();
  if (mentorCollege !== undefined) team.mentorCollege = mentorCollege.trim();

  // Legacy fallback if mentorId provided and no direct mentorName
  if (mentorId && !mentorName) {
    const query = {};
    if (mongoose.Types.ObjectId.isValid(mentorId)) {
      query.$or = [{ mentorId: (mentorId || '').trim().toUpperCase() }, { _id: mentorId }];
    } else {
      query.mentorId = (mentorId || '').trim().toUpperCase();
    }
    const legacyMentor = await Mentor.findOne(query);
    if (legacyMentor) {
      team.mentorName = legacyMentor.fullName;
      team.mentorEmail = legacyMentor.email;
      team.mentorPhone = legacyMentor.mobile || legacyMentor.phone;
      team.mentorDepartment = legacyMentor.department;
    }
  }

  await team.save();

  return sendSuccess(res, 'Team mentor details updated successfully.', { team });
});

/**
 * @desc    Get complete individual team details (roster, submissions, payments, results)
 * @route   GET /api/admin/teams/:id
 * @access  Auth (Admin)
 */
const getTeamDetails = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const isObjectId = mongoose.Types.ObjectId.isValid(id);
  const team = await Team.findOne({
    $or: [
      ...(isObjectId ? [{ _id: id }] : []),
      { teamId: id.toString().trim().toUpperCase() },
      { teamId: id.toString().trim() },
    ],
  })
    .populate('leader', 'fullName email mobile college department year')
    .populate('members', 'fullName email mobile college department year')
    .populate('mentor', 'mentorId fullName email mobile department designation organization');

  if (!team) {
    return sendError(res, 'Team not found.', null, 404);
  }

  // Fetch submissions across all rounds for this team
  const submissions = await Submission.find({ team: team._id }).sort({ round: 1 });

  // Fetch payments across all rounds for this team
  const payments = await Payment.find({ team: team._id }).sort({ round: 1 });

  // Fetch round results across all rounds for this team
  const results = await RoundResult.find({ team: team._id }).sort({ round: 1 });

  return sendSuccess(res, 'Team details retrieved successfully.', {
    team,
    submissions,
    payments,
    results,
  });
});

/**
 * @desc    List all Round 1 submissions with filtering and pagination
 * @route   GET /api/admin/submissions
 * @access  Auth (Admin)
 */
const listSubmissions = asyncHandler(async (req, res) => {
  const { round = 1, domain, college, status, search, page = 1, limit = 15 } = req.query;

  const query = { round: Number(round) };
  if (status) {
    query.status = status;
  }

  // If domain, college, or search specified, find matching teams first
  const teamQuery = {};
  if (domain) teamQuery.domain = domain;
  if (college) teamQuery.college = new RegExp(college.trim(), 'i');
  if (search) {
    teamQuery.$or = [
      { teamName: new RegExp(search.trim(), 'i') },
      { teamId: new RegExp(search.trim().toUpperCase(), 'i') },
    ];
  }

  if (domain || college || search) {
    const matchingTeams = await Team.find(teamQuery).select('_id');
    query.team = { $in: matchingTeams.map((t) => t._id) };
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 15));
  const skip = (pageNum - 1) * limitNum;

  const [submissions, total] = await Promise.all([
    Submission.find(query)
      .populate({
        path: 'team',
        select: 'teamId teamName domain college leader members mentor mentorName mentorEmail mentorPhone mentorDepartment teamMembers isLocked status paymentAmount paymentStatus round3PaymentAmount round3PaymentStatus currentRound award',
        populate: [
          { path: 'leader', select: 'fullName email mobile college' },
          { path: 'mentor', select: 'mentorId fullName department designation' },
        ],
      })
      .populate('submittedBy', 'fullName email')
      .populate('mentorFeedback.mentor', 'mentorId fullName department')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    Submission.countDocuments(query),
  ]);

  let enrichedSubmissions = submissions;
  if (Number(round) === 2) {
    const teamIds = submissions.map((s) => s.team?._id).filter(Boolean);
    const payments = await Payment.find({ team: { $in: teamIds }, round: 2 });
    const paymentMap = new Map();
    payments.forEach((p) => paymentMap.set(p.team.toString(), p));

    enrichedSubmissions = submissions.map((s) => {
      const subObj = s.toObject();
      const teamIdStr = s.team?._id?.toString();
      subObj.payment = paymentMap.get(teamIdStr) || null;
      return subObj;
    });
  }

  return sendSuccess(res, 'Submissions retrieved successfully.', {
    submissions: enrichedSubmissions,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      pages: Math.ceil(total / limitNum) || 1,
    },
  });
});

/**
 * @desc    Get detailed submission view for admin
 * @route   GET /api/admin/submissions/:submissionId
 * @access  Auth (Admin)
 */
const getAdminSubmissionDetails = asyncHandler(async (req, res) => {
  const { submissionId } = req.params;

  const submission = await Submission.findById(submissionId)
    .populate({
      path: 'team',
      populate: [
        { path: 'leader', select: 'fullName email mobile college department year' },
        { path: 'members', select: 'fullName email mobile college department year' },
        { path: 'mentor', select: 'mentorId fullName department designation organization' },
      ],
    })
    .populate('submittedBy', 'fullName email mobile')
    .populate('mentorFeedback.mentor', 'mentorId fullName department designation');

  if (!submission) {
    return sendError(res, 'Submission not found.', null, 404);
  }

  return sendSuccess(res, 'Submission details retrieved.', { submission });
});

/**
 * @desc    Bulk download all submission files for a round as a structured ZIP archive
 * @route   GET /api/admin/submissions/download-all
 * @access  Auth (Admin)
 */
const downloadAllSubmissions = asyncHandler(async (req, res) => {
  const round = parseInt(req.query.round, 10) || 1;
  if (![1, 2, 3].includes(round)) {
    return sendError(res, 'Invalid round specified. Must be 1, 2, or 3.', null, 400);
  }

  const submissions = await Submission.find({ round })
    .populate('team', 'teamId teamName')
    .lean();

  const baseDir = round === 3 ? UPLOAD_ROUND3_DIR : (round === 2 ? UPLOAD_ROUND2_DIR : UPLOAD_ROUND1_DIR);

  // Collect valid files to archive
  const validFiles = [];

  for (const sub of submissions) {
    if (!sub.files || sub.files.length === 0) continue;

    const rawTeamName = sub.team?.teamName || 'Unknown_Team';
    const rawTeamId = sub.team?.teamId || 'TEAM';
    // Clean folder name: alphanumeric, dashes, underscores
    const safeFolderName = `${rawTeamId}_${rawTeamName}`.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_');

    // Keep track of filename uniqueness within each team folder
    const usedFilenamesInFolder = new Set();

    for (let i = 0; i < sub.files.length; i++) {
      const file = sub.files[i];
      if (!file.storedName) continue;

      let resolvedPath;
      try {
        resolvedPath = resolveContainedFilePath(baseDir, file.storedName);
        if (!fs.existsSync(resolvedPath)) continue;
      } catch {
        continue;
      }

      // Preserve original filename or fallback
      let originalName = sanitizeDownloadFilename(file.originalName, `document_${i + 1}`);
      if (usedFilenamesInFolder.has(originalName.toLowerCase())) {
        const ext = path.extname(originalName);
        const nameWithoutExt = path.basename(originalName, ext);
        originalName = `${nameWithoutExt}_(${i + 1})${ext}`;
      }
      usedFilenamesInFolder.add(originalName.toLowerCase());

      const archivePath = `${safeFolderName}/${originalName}`;
      validFiles.push({
        diskPath: resolvedPath,
        archivePath,
        teamId: rawTeamId,
        teamName: rawTeamName,
        originalName,
        size: file.size || 0,
      });
    }
  }

  if (validFiles.length === 0) {
    return sendError(res, `No uploaded submission files found on disk for Round ${round}.`, null, 404);
  }

  // Support both functional archiver('zip') and class-based ZipArchive
  let archive;
  if (typeof archiver === 'function') {
    archive = archiver('zip', { zlib: { level: 6 } });
  } else if (archiver.ZipArchive) {
    archive = new archiver.ZipArchive({ zlib: { level: 6 } });
  } else if (archiver.default && typeof archiver.default === 'function') {
    archive = archiver.default('zip', { zlib: { level: 6 } });
  } else {
    throw new Error('Unsupported archiver module format');
  }

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="INNOVATHON_2026_Round_${round}_Submissions.zip"`);
  res.setHeader('Cache-Control', 'no-cache');

  archive.on('error', (err) => {
    console.error('[BULK DOWNLOAD ERROR]', err);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: 'Failed to create zip archive' });
    }
  });

  archive.pipe(res);

  for (const item of validFiles) {
    archive.file(item.diskPath, { name: item.archivePath });
  }

  // Create manifest summary
  const manifest = [
    `INNOVATHON 2026 — Round ${round} Submissions Archive`,
    `Generated At: ${new Date().toLocaleString('en-IN')}`,
    `Total Submissions Found: ${submissions.length}`,
    `Total Files Archived: ${validFiles.length}`,
    '',
    'Archived Files by Team:',
    ...validFiles.map((f, idx) => `${idx + 1}. [${f.teamId}] ${f.teamName} -> ${f.archivePath} (${(f.size / 1024).toFixed(1)} KB)`),
  ].join('\n');

  archive.append(manifest, { name: 'ARCHIVE_SUMMARY.txt' });

  await archive.finalize();
});

/**
 * @desc    Shortlist or reject teams after Round 1 evaluation with dynamic payment amount
 * @route   POST /api/admin/rounds/round1/shortlist
 * @access  Auth (Admin)
 */
const shortlistRound1Teams = asyncHandler(async (req, res) => {
  const { teams } = req.body;
  const adminId = req.user._id;

  if (!Array.isArray(teams) || teams.length === 0) {
    return sendError(res, 'Please provide an array of teams to evaluate.', null, 400);
  }

  // 1. Guard: Do not allow individual team payment amounts in payload
  for (const item of teams) {
    if (item.paymentAmount !== undefined && item.paymentAmount !== null) {
      return sendError(
        res,
        'Individual team payment amounts are not allowed. Please configure the common Round 2 fee in Settings.',
        null,
        400
      );
    }
  }

  // 2. Load configured common Round 2 payment amount from HackathonSettings
  const settings = await HackathonSettings.findOne({ key: 'default' });
  const commonFee = settings?.round2Fee ?? 1500;

  const results = [];

  await runInTransaction(async (session) => {
    for (const item of teams) {
      const { teamId, action } = item;
      const team = await Team.findOne({
        $or: [
          { teamId: (teamId || '').trim().toUpperCase() },
          { _id: mongoose.isValidObjectId(teamId) ? teamId : null },
        ],
      }).session(session);

      if (!team) {
        const err = new Error(`Team not found: ${teamId}`);
        err.statusCode = 404;
        throw err;
      }

      // Guard: Cannot alter payment amount once payment is already submitted or verified
      if (['Submitted', 'Verified'].includes(team.paymentStatus)) {
        const err = new Error(
          `Cannot modify payment amount or status for team ${team.teamId} because payment is already ${team.paymentStatus.toLowerCase()}.`
        );
        err.statusCode = 400;
        throw err;
      }

      if (action === 'shortlist') {
        team.status = 'Qualified for Next Round';
        team.paymentAmount = commonFee;
        team.paymentStatus = 'Pending';
        team.round3PaymentStatus = 'Not Required';
        team.round3PaymentAmount = 0;
        team.currentRound = 1;
        await team.save({ session });

        await RoundResult.findOneAndUpdate(
          { team: team._id, round: 'Round 1' },
          {
            team: team._id,
            round: 'Round 1',
            status: 'Qualified for Next Round',
            confirmedBy: adminId,
          },
          { upsert: true, returnDocument: 'after', session }
        );

        results.push({ teamId: team.teamId, status: team.status, paymentAmount: team.paymentAmount });
      } else if (action === 'reject') {
        team.status = 'Not Selected';
        team.paymentStatus = 'Not Required';
        await team.save({ session });

        await RoundResult.findOneAndUpdate(
          { team: team._id, round: 'Round 1' },
          {
            team: team._id,
            round: 'Round 1',
            status: 'Not Selected',
            confirmedBy: adminId,
          },
          { upsert: true, returnDocument: 'after', session }
        );

        results.push({ teamId: team.teamId, status: team.status });
      } else {
        const err = new Error(`Invalid action '${action}' for team ${team.teamId}.`);
        err.statusCode = 400;
        throw err;
      }
    }
  });

  // Automated email notification dispatch to team leaders upon official selection or non-selection
  let emailDelivery = { dispatchedCount: 0, failedCount: 0, skippedCount: 0 };
  try {
    emailDelivery = await emailService.dispatchEvaluationEmails({
      evaluations: teams.map((t) => ({ teamId: t.teamId, action: t.action })),
      round: 'Round 1',
      adminId,
    });
  } catch (emailErr) {
    console.error('[ADMIN_SHORTLIST] Failed to dispatch evaluation emails:', emailErr.message);
  }

  return sendSuccess(res, 'Round 1 teams evaluated successfully.', {
    results,
    appliedFee: commonFee,
    emailDelivery,
  });
});

/**
 * @desc    Evaluate Round 2 teams: select for Round 3 or mark Not Selected
 * @route   POST /api/admin/rounds/round2/evaluate
 * @access  Auth (Admin)
 */
const evaluateRound2Teams = asyncHandler(async (req, res) => {
  const { teams } = req.body;
  const adminId = req.user._id;

  if (!Array.isArray(teams) || teams.length === 0) {
    return sendError(res, 'Please provide an array of teams to evaluate for Round 2.', null, 400);
  }

  // 1. Reject any individual team-wise fee overrides in batch payload
  for (const item of teams) {
    if (item.paymentAmount !== undefined || item.round3PaymentAmount !== undefined) {
      return sendError(
        res,
        'Individual team payment amounts are not allowed. Please configure the common Round 3 fee in Settings.',
        null,
        400
      );
    }
  }

  // 2. Load configured common Round 3 payment amount from HackathonSettings (deprecated/0)
  const settings = await HackathonSettings.findOne({ key: 'default' });
  const commonRound3Fee = settings?.round3Fee ?? 0;

  const results = [];

  await runInTransaction(async (session) => {
    for (const item of teams) {
      const { teamId, action } = item;
      const team = await Team.findOne({
        $or: [
          { teamId: (teamId || '').trim().toUpperCase() },
          { _id: mongoose.isValidObjectId(teamId) ? teamId : null },
        ],
      }).session(session);

      if (!team) {
        const err = new Error(`Team not found: ${teamId}`);
        err.statusCode = 404;
        throw err;
      }

      if (action === 'advance' || action === 'shortlist') {
        team.currentRound = 3;
        team.status = 'Finalist';
        team.paymentStatus = 'Verified';
        team.round3PaymentAmount = 0;
        team.round3PaymentStatus = 'Not Required';
        await team.save({ session });

        await Payment.findOneAndUpdate(
          { team: team._id, round: 2 },
          { status: 'Verified', verifiedBy: adminId, verifiedAt: new Date() },
          { session }
        );

        await Submission.findOneAndUpdate(
          { team: team._id, round: 2 },
          { status: 'Shortlisted' },
          { session }
        );

        await RoundResult.findOneAndUpdate(
          { team: team._id, round: 'Round 2' },
          {
            team: team._id,
            round: 'Round 2',
            status: 'Qualified for Next Round',
            confirmedBy: adminId,
          },
          { upsert: true, returnDocument: 'after', session }
        );

        results.push({
          teamId: team.teamId,
          currentRound: team.currentRound,
          status: team.status,
          round3PaymentAmount: 0,
          round3PaymentStatus: 'Not Required',
        });
      } else if (action === 'reject') {
        team.status = 'Not Selected';
        team.round3PaymentStatus = 'Not Required';
        await team.save({ session });

        const reason = item.rejectionReason || item.reason || '';

        await Payment.findOneAndUpdate(
          { team: team._id, round: 2 },
          { status: 'Rejected', rejectionReason: reason, verifiedBy: adminId, verifiedAt: new Date() },
          { session }
        );

        await Submission.findOneAndUpdate(
          { team: team._id, round: 2 },
          { status: 'Rejected', rejectionReason: reason },
          { session }
        );

        await RoundResult.findOneAndUpdate(
          { team: team._id, round: 'Round 2' },
          {
            team: team._id,
            round: 'Round 2',
            status: 'Not Selected',
            confirmedBy: adminId,
          },
          { upsert: true, returnDocument: 'after', session }
        );

        results.push({ teamId: team.teamId, status: team.status, rejectionReason: reason });
      } else {
        const err = new Error(`Invalid action '${action}' for team ${team.teamId}.`);
        err.statusCode = 400;
        throw err;
      }
    }
  });

  // Automated email notification dispatch to team leaders upon Round 2 evaluation
  let emailDelivery = { dispatchedCount: 0, failedCount: 0, skippedCount: 0 };
  try {
    emailDelivery = await emailService.dispatchEvaluationEmails({
      evaluations: teams.map((t) => ({
        teamId: t.teamId,
        action: t.action === 'advance' || t.action === 'shortlist' ? 'shortlist' : 'reject',
        rejectionReason: t.rejectionReason || '',
      })),
      round: 'Round 2',
      adminId,
    });
  } catch (emailErr) {
    console.error('[ADMIN_ROUND2_EVALUATE] Failed to dispatch evaluation emails:', emailErr.message);
  }

  return sendSuccess(res, 'Round 2 teams evaluated successfully.', {
    results,
    appliedRound3Fee: commonRound3Fee,
    emailDelivery,
  });
});

/**
 * @desc    Manage Round 3 finalists and award final ranks
 * @route   POST /api/admin/rounds/round3/evaluate
 * @access  Auth (Admin)
 */
const manageRound3Finalists = asyncHandler(async (req, res) => {
  const { teams } = req.body;
  const adminId = req.user._id;

  if (!Array.isArray(teams) || teams.length === 0) {
    return sendError(res, 'Please provide an array of teams for Round 3 / Finalist management.', null, 400);
  }

  const results = [];

  await runInTransaction(async (session) => {
    for (const item of teams) {
      const { teamId, action, award } = item;
      const team = await Team.findOne({
        $or: [
          { teamId: (teamId || '').trim().toUpperCase() },
          { _id: mongoose.isValidObjectId(teamId) ? teamId : null },
        ],
      }).session(session);

      if (!team) {
        const err = new Error(`Team not found: ${teamId}`);
        err.statusCode = 404;
        throw err;
      }

      if (action === 'finalist') {
        team.status = 'Finalist';
        await team.save({ session });

        await RoundResult.findOneAndUpdate(
          { team: team._id, round: 'Round 3' },
          {
            team: team._id,
            round: 'Round 3',
            status: 'Finalist',
            confirmedBy: adminId,
          },
          { upsert: true, returnDocument: 'after', session }
        );

        results.push({ teamId: team.teamId, status: team.status });
      } else if (action === 'award') {
        const finalAward = (award || '1st Prize').trim();
        team.status = 'Finalist';
        team.award = finalAward;
        await team.save({ session });

        await RoundResult.findOneAndUpdate(
          { team: team._id, round: 'Round 3' },
          {
            team: team._id,
            round: 'Round 3',
            status: 'Finalist',
            award: finalAward,
            confirmedBy: adminId,
          },
          { upsert: true, returnDocument: 'after', session }
        );

        results.push({ teamId: team.teamId, status: team.status, award: finalAward });
      } else {
        const err = new Error(`Invalid action '${action}' for team ${team.teamId}.`);
        err.statusCode = 400;
        throw err;
      }
    }
  });

  // Automated email notification dispatch to team leaders upon Round 3 finalist selection
  let emailDelivery = { dispatchedCount: 0, failedCount: 0, skippedCount: 0 };
  try {
    emailDelivery = await emailService.dispatchEvaluationEmails({
      evaluations: teams.map((t) => ({ teamId: t.teamId, action: t.action })),
      round: 'Round 3',
      adminId,
    });
  } catch (emailErr) {
    console.error('[ADMIN_ROUND3_EVALUATE] Failed to dispatch evaluation emails:', emailErr.message);
  }

  return sendSuccess(res, 'Round 3 / Finalists updated successfully.', { results, emailDelivery });
});

module.exports = {
  getOverviewStats,
  listStudents,
  createMentor,
  listMentors,
  toggleMentorStatus,
  resendMentorCredentials,
  getMentorActivity,
  listTeams,
  getTeamDetails,
  reassignTeamMentor,
  listSubmissions,
  getAdminSubmissionDetails,
  downloadAllSubmissions,
  shortlistRound1Teams,
  evaluateRound2Teams,
  manageRound3Finalists,
};
