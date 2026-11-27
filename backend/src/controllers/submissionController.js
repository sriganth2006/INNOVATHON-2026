/**
 * submissionController.js — Controller handling Round 1 concept submissions:
 * - Eligibility checks (minimum dynamic team size, active mentor lock)
 * - File magic bytes validation & Google Drive URL parsing
 * - Transactional roster locking upon submission
 * - Deadline-aware editing with review history preservation & safe file replacement
 * - Hardened document streaming with strict authorization and no-store headers
 */

'use strict';

const fs = require('fs');
const path = require('path');
const Submission = require('../models/Submission');
const Team = require('../models/Team');
const Payment = require('../models/Payment');
const RoundResult = require('../models/RoundResult');
const Mentor = require('../models/Mentor');
const HackathonSettings = require('../models/HackathonSettings');
const Notification = require('../models/Notification');
const EmailDeliveryLog = require('../models/EmailDeliveryLog');
const { sendMail } = require('../config/mailer');
const {
  getAbstractSubmissionConfirmationTemplate,
  getAbstractSubmissionConfirmationText,
} = require('../utils/emailTemplates');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { runInTransaction } = require('../utils/transactionHelper');
const {
  verifyPdfMagicBytes,
  verifyImageMagicBytes,
  verifyRound2DocumentMagicBytes,
  validateGoogleDriveUrl,
  resolveContainedFilePath,
  sanitizeDownloadFilename,
} = require('../utils/fileSecurity');
const {
  UPLOAD_DIR,
  UPLOAD_ROUND1_DIR,
  UPLOAD_ROUND2_DIR,
  UPLOAD_ROUND3_DIR,
  UPLOAD_PAYMENT_DIR,
} = require('../middleware/uploadMiddleware');

/**
 * Helper to look up authoritative team for student (by User.team, leader, members, or embedded email)
 */
async function findTeamForStudent(user) {
  if (user.team) {
    const t = await Team.findById(user.team);
    if (t) return t;
  }
  let t = await Team.findOne({ $or: [{ leader: user._id }, { members: user._id }] });
  if (t) return t;
  if (user.email) {
    t = await Team.findOne({ 'teamMembers.email': user.email.toLowerCase() });
  }
  return t;
}

/**
 * Helper to check Round 1 admin toggle and start/end window timestamps (Asia/Kolkata)
 */
async function checkRound1OpenAndDeadline() {
  const settings = await HackathonSettings.findOne({ key: 'default' });
  if (settings && settings.round1Open === false) {
    return {
      allowed: false,
      status: 'CLOSED',
      message: 'Round 1 submissions are currently closed by the administrator.',
    };
  }

  const schedule = settings?.eventSchedule || {};
  const now = Date.now();

  // 1. Check Submission Start Window
  if (schedule.round1StartDate) {
    const startTime = new Date(schedule.round1StartDate).getTime();
    if (now < startTime) {
      const formattedStart = new Date(startTime).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      return {
        allowed: false,
        status: 'NOT_STARTED',
        message: `Round 1 submissions have not opened yet. Submissions open on ${formattedStart} IST.`,
      };
    }
  }

  // 2. Check Submission End Window
  const effectiveDeadline = schedule.round1EndDate || schedule.round1Date || settings?.round1Deadline;
  if (effectiveDeadline) {
    const deadlineTime = new Date(effectiveDeadline).getTime();
    if (now > deadlineTime) {
      const formattedEnd = new Date(deadlineTime).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      return {
        allowed: false,
        status: 'CLOSED',
        message: `Round 1 submission window has closed. The deadline was ${formattedEnd} IST.`,
      };
    }
  }

  return { allowed: true, status: 'OPEN', settings };
}

/**
 * Helper to check Round 2 admin toggle and start/end window timestamps (Asia/Kolkata)
 */
async function checkRound2OpenAndDeadline() {
  const settings = await HackathonSettings.findOne({ key: 'default' });
  if (settings && settings.round2Open === false) {
    return {
      allowed: false,
      status: 'CLOSED',
      message: 'Round 2 submissions are currently closed by the administrator.',
    };
  }

  const schedule = settings?.eventSchedule || {};
  const now = Date.now();

  // 1. Check Submission Start Window
  if (schedule.round2StartDate) {
    const startTime = new Date(schedule.round2StartDate).getTime();
    if (now < startTime) {
      const formattedStart = new Date(startTime).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      return {
        allowed: false,
        status: 'NOT_STARTED',
        message: `Round 2 submissions have not opened yet. Submissions open on ${formattedStart} IST.`,
      };
    }
  }

  // 2. Check Submission End Window
  const effectiveDeadline = schedule.round2EndDate || schedule.round2Date || settings?.round2Deadline;
  if (effectiveDeadline) {
    const deadlineTime = new Date(effectiveDeadline).getTime();
    if (now > deadlineTime) {
      const formattedEnd = new Date(deadlineTime).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      return {
        allowed: false,
        status: 'CLOSED',
        message: `Round 2 submission window has closed. The deadline was ${formattedEnd} IST.`,
      };
    }
  }

  return { allowed: true, status: 'OPEN', settings };
}

/**
 * @desc    Submit initial Round 1 concept document
 * @route   POST /api/submissions/round1
 * @access  Auth (Student Leader, verified email)
 */
const submitRound1 = asyncHandler(async (req, res) => {
  const user = req.user;
  if (!user) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => { });
    return sendError(res, 'Authentication required. Please log in.', null, 401);
  }

  // 1. Email verification check
  if (!user.isVerified) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => { });
    return sendError(
      res,
      'Please verify your email address via OTP before submitting a concept.',
      null,
      403
    );
  }

  // 2. Deadline and round1Open check
  const deadlineStatus = await checkRound1OpenAndDeadline();
  if (!deadlineStatus.allowed) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => { });
    return sendError(res, deadlineStatus.message, null, 400);
  }

  // 3. Authoritative team lookup
  const team = await findTeamForStudent(user);
  if (!team) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => { });
    return sendError(res, 'You are not registered with any hackathon team.', null, 400);
  }

  // 4. Leader check
  const leaderId = (team.leader?._id || team.leader)?.toString();
  const userId = (user._id || user.id)?.toString();
  if (!leaderId || leaderId !== userId) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => { });
    return sendError(res, 'Access denied. Only the Team Leader can submit the concept.', null, 403);
  }

  // 5. Pre-check if team is already locked
  if (team.isLocked) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => { });
    return sendError(
      res,
      'This team has already submitted Round 1 and is locked for evaluation.',
      null,
      400
    );
  }

  // 6. Round 1 supports Idea Abstract with optional concept PDF document upload
  let files = [];
  if (req.file) {
    const isPdfValid = await verifyPdfMagicBytes(req.file.path);
    if (!isPdfValid) {
      await fs.promises.unlink(req.file.path).catch(() => {});
      return sendError(res, 'Uploaded document is not a valid PDF file.', null, 400);
    }
    files.push({
      originalName: req.file.originalname,
      storedName: req.file.filename,
      filePath: req.file.path,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      uploadedAt: new Date(),
    });
  }

  const abstract = (req.body.abstract || '').trim();
  if (!abstract) {
    return sendError(res, 'Idea abstract is required.', null, 400);
  }
  if (abstract.length < 20 || abstract.length > 3000) {
    return sendError(res, 'Idea abstract must be between 20 and 3,000 characters.', null, 400);
  }

  const title = (req.body.title || req.body.projectTitle || `${team.teamName} - Idea Abstract`).trim();
  const { problemStatement, proposedSolution, techStack } = req.body;

  // 7. Multi-document transaction for atomic submission & team locking
  let createdSubmission;
  try {
    await runInTransaction(async (session) => {
      // Re-read team with session lock
      const freshTeam = await Team.findById(team._id).session(session);
      if (!freshTeam) {
        throw new Error('Team record not found.');
      }

      // Recheck deadline and round1Open inside transaction using server time
      const txSettings = await HackathonSettings.findOne({ key: 'default' }).session(session);
      if (txSettings && txSettings.round1Open === false) {
        const err = new Error('Round 1 submissions are currently closed by the administrator.');
        err.statusCode = 400;
        throw err;
      }
      if (txSettings?.round1Deadline && Date.now() > new Date(txSettings.round1Deadline).getTime()) {
        const err = new Error(
          `Round 1 submission deadline has passed (${new Date(txSettings.round1Deadline).toLocaleString('en-IN')}).`
        );
        err.statusCode = 400;
        throw err;
      }

      // Check dynamic minimum team size (Leader [1] + teamMembers.length or legacy members)
      let totalMemberCount = 1;
      const embeddedCount = Array.isArray(freshTeam.teamMembers) ? freshTeam.teamMembers.length : 0;
      let userMembersCount = 1;
      if (Array.isArray(freshTeam.members) && freshTeam.members.length > 0) {
        const leaderIdStr = freshTeam.leader ? freshTeam.leader.toString() : '';
        const distinct = new Set(freshTeam.members.map((m) => (m._id || m).toString()));
        if (leaderIdStr) distinct.add(leaderIdStr);
        userMembersCount = distinct.size;
      }
      totalMemberCount = Math.max(userMembersCount, 1 + embeddedCount);

      const minRequired = txSettings?.teamSize?.min || deadlineStatus.settings?.teamSize?.min || 3;
      if (totalMemberCount < minRequired) {
        const err = new Error(
          `Team must have at least ${minRequired} members to submit (currently has ${totalMemberCount}).`
        );
        err.statusCode = 400;
        throw err;
      }

      // Create submission record (Round 1 is text-only idea abstract)
      const [submission] = await Submission.create(
        [
          {
            team: freshTeam._id,
            teamLeader: user._id,
            round: 1,
            title: title.trim(),
            abstract: abstract.trim(),
            problemStatement: (problemStatement || '').trim(),
            proposedSolution: (proposedSolution || '').trim(),
            techStack: (techStack || '').trim(),
            driveLink: (req.body.driveLink || '').trim() || null,
            files: files,
            mentorFeedback: [],
            status: 'Under Review',
            submittedBy: user._id,
            submittedAt: new Date(),
            lastEditedAt: null,
          },
        ],
        { session }
      );

      createdSubmission = submission;

      // Atomically lock team roster
      freshTeam.isLocked = true;
      freshTeam.status = 'Pending';
      await freshTeam.save({ session });
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return sendError(res, err.message || 'Submission failed.', null, status);
  }

  // 1. Create in-app portal notification for student team
  try {
    const existingNotif = await Notification.findOne({
      recipientTeam: team._id,
      title: 'Abstract Submitted Successfully',
    });
    if (!existingNotif) {
      await Notification.create({
        scope: 'team',
        recipientTeam: team._id,
        recipientUser: user._id,
        category: 'round_result',
        title: 'Abstract Submitted Successfully',
        message: `Your abstract "${createdSubmission.title || 'Idea Abstract'}" has been successfully submitted to INNOVATHON 2026. Your submission is now awaiting evaluation. You will be notified about the results of Round 1 through email and your student portal.`,
        metadata: { submissionId: createdSubmission._id, round: 'Round 1' },
      });
    }
  } catch (notifErr) {
    console.error('[SUBMISSION_NOTIFICATION] Non-fatal notification error:', notifErr.message);
  }

  // 2. Dispatch abstract submission confirmation email exclusively to the Team Leader
  try {
    const recipientEmail = (user.email || '').trim().toLowerCase();
    const deliveryKey = `submission-round1:${team._id}:${recipientEmail}`;
    const alreadySent = await EmailDeliveryLog.findOne({
      deliveryKey,
      recipientEmail,
      status: 'sent',
    });

    if (!alreadySent && recipientEmail) {
      const htmlContent = getAbstractSubmissionConfirmationTemplate({
        studentName: user.fullName || user.name || 'Team Leader',
        teamName: team.teamName || 'Innovators',
        teamId: team.teamId || 'TEAM',
        title: createdSubmission.title || 'Idea Abstract',
        submittedAt: createdSubmission.submittedAt || new Date(),
        frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
      });
      const textContent = getAbstractSubmissionConfirmationText({
        studentName: user.fullName || user.name || 'Team Leader',
        teamName: team.teamName || 'Innovators',
        teamId: team.teamId || 'TEAM',
        title: createdSubmission.title || 'Idea Abstract',
        submittedAt: createdSubmission.submittedAt || new Date(),
      });

      const mailRes = await sendMail({
        to: recipientEmail,
        subject: `INNOVATHON 2026 — Abstract Submitted Successfully (${team.teamName})`,
        html: htmlContent,
        text: textContent,
      });

      await EmailDeliveryLog.create({
        batchId: 'submission-round1',
        deliveryKey,
        round: 'Round 1',
        team: team._id,
        recipientId: user._id,
        recipientRole: 'student',
        recipientEmail,
        templateType: 'submission_confirmation',
        subject: `INNOVATHON 2026 — Abstract Submitted Successfully (${team.teamName})`,
        status: mailRes?.success ? 'sent' : 'failed',
        sentAt: mailRes?.success ? new Date() : null,
        errorMessage: mailRes?.success ? null : (mailRes?.error || 'Email delivery failed'),
        messageId: mailRes?.messageId || null,
      });
    }
  } catch (emailErr) {
    console.error('[SUBMISSION_EMAIL] Non-fatal email error:', emailErr.message);
  }

  return sendSuccess(
    res,
    'Round 1 idea abstract submitted successfully. Your team roster is now locked for evaluation.',
    {
      submission: createdSubmission,
    },
    201
  );
});

/**
 * @desc    Edit existing Round 1 concept document before deadline
 * @route   PUT /api/submissions/round1
 * @access  Auth (Student Leader, verified email)
 */
const editRound1 = asyncHandler(async (req, res) => {
  const user = req.user;
  if (!user) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => { });
    return sendError(res, 'Authentication required. Please log in.', null, 401);
  }

  // 1. Email verification check
  if (!user.isVerified) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => { });
    return sendError(
      res,
      'Please verify your email address via OTP before editing your concept.',
      null,
      403
    );
  }

  // 2. Deadline and round1Open check
  const deadlineStatus = await checkRound1OpenAndDeadline();
  if (!deadlineStatus.allowed) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => { });
    return sendError(res, deadlineStatus.message, null, 400);
  }

  // 3. Authoritative team lookup
  const team = await findTeamForStudent(user);
  if (!team) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => { });
    return sendError(res, 'You are not registered with any hackathon team.', null, 400);
  }

  // 4. Leader check
  const leaderId = (team.leader?._id || team.leader)?.toString();
  const userId = (user._id || user.id)?.toString();
  if (!leaderId || leaderId !== userId) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => { });
    return sendError(res, 'Access denied. Only the Team Leader can edit the concept.', null, 403);
  }

  // 5. Existing submission lookup
  const existingSubmission = await Submission.findOne({ team: team._id, round: 1 });
  if (!existingSubmission) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => { });
    return sendError(res, 'No initial Round 1 submission found to edit.', null, 404);
  }

  // 6. Round 1 supports Idea Abstract with optional concept PDF document upload
  let newFile = null;
  if (req.file) {
    const isPdfValid = await verifyPdfMagicBytes(req.file.path);
    if (!isPdfValid) {
      await fs.promises.unlink(req.file.path).catch(() => {});
      return sendError(res, 'Uploaded document is not a valid PDF file.', null, 400);
    }
    newFile = {
      originalName: req.file.originalname,
      storedName: req.file.filename,
      filePath: req.file.path,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      uploadedAt: new Date(),
    };
  }

  const abstract = (req.body.abstract || '').trim();
  if (!abstract) {
    return sendError(res, 'Idea abstract is required.', null, 400);
  }
  if (abstract.length < 20 || abstract.length > 3000) {
    return sendError(res, 'Idea abstract must be between 20 and 3,000 characters.', null, 400);
  }

  const title = req.body.title || req.body.projectTitle;
  const { problemStatement, proposedSolution, techStack } = req.body;

  let updatedSubmission;
  try {
    await runInTransaction(async (session) => {
      // Re-read team with session lock
      const freshTeam = await Team.findById(team._id).session(session);
      if (!freshTeam) {
        throw new Error('Team record not found.');
      }

      // Recheck deadline and round1Open inside transaction using server time
      const txSettings = await HackathonSettings.findOne({ key: 'default' }).session(session);
      if (txSettings && txSettings.round1Open === false) {
        const err = new Error('Round 1 submissions are currently closed by the administrator.');
        err.statusCode = 400;
        throw err;
      }
      if (txSettings?.round1Deadline && Date.now() > new Date(txSettings.round1Deadline).getTime()) {
        const err = new Error(
          `Round 1 submission deadline has passed (${new Date(txSettings.round1Deadline).toLocaleString('en-IN')}).`
        );
        err.statusCode = 400;
        throw err;
      }

      // Update submission: reset status to 'Under Review', update lastEditedAt
      existingSubmission.title = title ? title.trim() : existingSubmission.title;
      existingSubmission.abstract = abstract;
      if (problemStatement !== undefined) existingSubmission.problemStatement = problemStatement.trim();
      if (proposedSolution !== undefined) existingSubmission.proposedSolution = proposedSolution.trim();
      if (techStack !== undefined) existingSubmission.techStack = techStack.trim();
      if (newFile) {
        // Safe replacement of old files
        if (existingSubmission.files && existingSubmission.files.length > 0) {
          for (const oldFile of existingSubmission.files) {
            if (oldFile.filePath) {
              await fs.promises.unlink(oldFile.filePath).catch(() => {});
            }
          }
        }
        existingSubmission.files = [newFile];
      }
      existingSubmission.status = 'Under Review'; // Reset review status
      existingSubmission.lastEditedAt = new Date();

      await existingSubmission.save({ session });
      updatedSubmission = existingSubmission;

      // Keep team locked
      freshTeam.isLocked = true;
      await freshTeam.save({ session });
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return sendError(res, err.message || 'Edit failed. Previous submission preserved.', null, status);
  }

  return sendSuccess(
    res,
    'Round 1 idea abstract updated successfully. Submission status reset to Under Review.',
    { submission: updatedSubmission }
  );
});

/**
 * @desc    Get current student's team submission details
 * @route   GET /api/submissions/my-team
 * @access  Auth (Student Member or Leader)
 */
const getMyTeamSubmission = asyncHandler(async (req, res) => {
  const user = req.user;

  // Authoritative team lookup
  const team = await findTeamForStudent(user);
  if (!team) {
    return sendError(res, 'You are not registered with any hackathon team.', null, 400);
  }

  const submission = await Submission.findOne({ team: team._id, round: 1 })
    .populate('mentorFeedback.mentor', 'mentorId fullName department designation');

  const isLeader = team.leader.toString() === user._id.toString();

  return sendSuccess(res, 'Team submission retrieved.', {
    hasSubmitted: !!submission,
    isLeader,
    isLocked: team.isLocked,
    teamStatus: team.status,
    submission: submission || null,
  });
});

/**
 * @desc    Secure document streaming with authorization and traversal checks
 * @route   GET /api/submissions/:submissionId/document
 * @access  Auth (Team Member, Assigned Mentor, Admin)
 */
const streamDocumentFile = asyncHandler(async (req, res) => {
  const { submissionId } = req.params;

  const submission = await Submission.findById(submissionId);
  if (!submission) {
    return sendError(res, 'Submission not found.', null, 404);
  }

  if (!submission.files || submission.files.length === 0) {
    return sendError(res, 'No uploaded document file associated with this submission.', null, 404);
  }

  const fileIndex = Math.max(0, parseInt(req.query.fileIndex, 10) || 0);
  const file = submission.files[fileIndex] || submission.files[0];
  const team = await Team.findById(submission.team);
  if (!team) {
    return sendError(res, 'Associated team not found.', null, 404);
  }

  // Authorization checks
  const isAdmin = req.user?.role === 'admin' || req.userRole === 'admin';
  const isLeader = team.leader?.toString() === req.user?._id?.toString();
  const isInLegacyMembers =
    Array.isArray(team.members) &&
    team.members.some((m) => (m._id || m).toString() === req.user?._id?.toString());
  const isInTeamMembers =
    Array.isArray(team.teamMembers) &&
    team.teamMembers.some(
      (m) => m.email && req.user?.email && m.email.toLowerCase() === req.user.email.toLowerCase()
    );
  const isTeamMember =
    (req.user?.role === 'student' || req.userRole === 'student') &&
    (isLeader || isInLegacyMembers || isInTeamMembers);

  const mentorRef = team.mentor?._id || team.mentor;
  const isAssignedMentorRef =
    mentorRef != null && mentorRef.toString() === req.user?._id?.toString();
  const isAssignedMentorEmail = !!(
    team.mentorEmail &&
    req.user?.email &&
    team.mentorEmail.toLowerCase() === req.user.email.toLowerCase()
  );
  const isAssignedMentor =
    (req.user?.role === 'mentor' || req.userRole === 'mentor') &&
    (isAssignedMentorRef || isAssignedMentorEmail);

  if (!isAdmin && !isTeamMember && !isAssignedMentor) {
    return sendError(res, 'Access denied: you are not authorized to view this document.', null, 403);
  }

  // Resolve and verify filesystem containment based on round
  const baseDir = submission.round === 3 ? UPLOAD_ROUND3_DIR : (submission.round === 2 ? UPLOAD_ROUND2_DIR : UPLOAD_ROUND1_DIR);
  let resolvedPath;
  try {
    resolvedPath = resolveContainedFilePath(baseDir, file.storedName);
    await fs.promises.access(resolvedPath, fs.constants.R_OK);
  } catch (err) {
    return sendError(res, 'Document file not found on storage server.', null, 404);
  }

  const downloadName = sanitizeDownloadFilename(file.originalName, 'submission-document');

  res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', `inline; filename="${downloadName}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const fileStream = fs.createReadStream(resolvedPath);
  fileStream.pipe(res);
});

/**
 * @desc    Secure payment screenshot streaming for a submission
 * @route   GET /api/submissions/:submissionId/screenshot
 * @access  Auth (Team Member, Admin)
 */
const streamSubmissionScreenshot = asyncHandler(async (req, res) => {
  const { submissionId } = req.params;

  const submission = await Submission.findById(submissionId);
  if (!submission) {
    return sendError(res, 'Submission not found.', null, 404);
  }

  let screenshot = submission.paymentScreenshot;
  if (!screenshot || !screenshot.storedName) {
    const Payment = require('../models/Payment');
    const payment = await Payment.findOne({ team: submission.team, round: submission.round || 2 });
    if (payment && payment.screenshot && payment.screenshot.storedName) {
      screenshot = payment.screenshot;
    }
  }

  if (!screenshot || !screenshot.storedName) {
    return sendError(res, 'No payment screenshot associated with this submission.', null, 404);
  }

  const team = await Team.findById(submission.team);
  if (!team) {
    return sendError(res, 'Associated team not found.', null, 404);
  }

  // Authorization checks
  const isAdmin = req.user?.role === 'admin' || req.userRole === 'admin';
  const isLeader = team.leader?.toString() === req.user?._id?.toString();
  const isInLegacyMembers =
    Array.isArray(team.members) &&
    team.members.some((m) => (m._id || m).toString() === req.user?._id?.toString());
  const isInTeamMembers =
    Array.isArray(team.teamMembers) &&
    team.teamMembers.some(
      (m) => m.email && req.user?.email && m.email.toLowerCase() === req.user.email.toLowerCase()
    );
  const isTeamMember =
    (req.user?.role === 'student' || req.userRole === 'student') &&
    (isLeader || isInLegacyMembers || isInTeamMembers);

  if (!isAdmin && !isTeamMember) {
    return sendError(res, 'Access denied: you are not authorized to view this screenshot.', null, 403);
  }

  let resolvedPath;
  try {
    resolvedPath = resolveContainedFilePath(UPLOAD_PAYMENT_DIR, screenshot.storedName);
    await fs.promises.access(resolvedPath, fs.constants.R_OK);
  } catch (err) {
    return sendError(res, 'Screenshot file not found on storage server.', null, 404);
  }

  const downloadName = sanitizeDownloadFilename(
    screenshot.originalName || 'payment-screenshot.png',
    'payment-screenshot'
  );

  res.setHeader('Content-Type', screenshot.mimeType || 'image/png');
  res.setHeader('Content-Disposition', `inline; filename="${downloadName}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const fileStream = fs.createReadStream(resolvedPath);
  fileStream.pipe(res);
});

/**
 * @desc    Submit initial Round 2 proposal PDF and payment proof together
 * @route   POST /api/submissions/round2
 * @access  Auth (Student Leader, verified email, shortlisted in Round 1)
 */
const submitRound2 = asyncHandler(async (req, res) => {
  const user = req.user;
  if (!user) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    if (req.screenshotFile) await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
    return sendError(res, 'Authentication required. Please log in.', null, 401);
  }

  // 1. Email verification check
  if (!user.isVerified) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    if (req.screenshotFile) await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
    return sendError(
      res,
      'Please verify your email address via OTP before submitting Round 2.',
      null,
      403
    );
  }

  // 2. Deadline and round2Open check
  const deadlineStatus = await checkRound2OpenAndDeadline();
  if (!deadlineStatus.allowed) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    if (req.screenshotFile) await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
    return sendError(res, deadlineStatus.message, null, 400);
  }

  // 3. Authoritative team lookup
  const team = await findTeamForStudent(user);
  if (!team) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    if (req.screenshotFile) await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
    return sendError(res, 'You are not registered with any hackathon team.', null, 400);
  }

  // 4. Leader check
  const leaderId = (team.leader?._id || team.leader)?.toString();
  const userId = (user._id || user.id)?.toString();
  if (!leaderId || leaderId !== userId) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    if (req.screenshotFile) await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
    return sendError(res, 'Access denied. Only the Team Leader can submit Round 2.', null, 403);
  }

  // 5. Round 1 Selection / Round 2 Eligibility check
  const r1Result = await RoundResult.findOne({ team: team._id, round: 'Round 1' });
  const isShortlisted =
    team.status === 'Qualified for Next Round' ||
    team.status === 'Selected' ||
    team.currentRound >= 2 ||
    (r1Result && ['Qualified for Next Round', 'Selected'].includes(r1Result.status));

  if (!isShortlisted) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    if (req.screenshotFile) await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
    return sendError(
      res,
      'Access denied: Round 2 submission is available exclusively to teams shortlisted in Round 1.',
      null,
      403
    );
  }

  // 6. Check if Round 2 submission already exists
  const existingRound2 = await Submission.findOne({ team: team._id, round: 2 });
  if (existingRound2) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    if (req.screenshotFile) await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
    return sendError(
      res,
      'Round 2 has already been submitted for your team. Please use the edit endpoint to make updates.',
      null,
      400
    );
  }

  // 7. Both files are mandatory for initial submission
  if (!req.file || !req.screenshotFile) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    if (req.screenshotFile) await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
    return sendError(
      res,
      'Both the Round 2 proposal PDF and payment screenshot proof are mandatory.',
      null,
      400
    );
  }

  // 8. PDF magic bytes verification
  const isPdf = await verifyPdfMagicBytes(req.file.path);
  if (!isPdf) {
    await fs.promises.unlink(req.file.path).catch(() => {});
    if (req.screenshotFile) await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
    return sendError(
      res,
      'Invalid file format: proposal file must be a valid PDF document (%PDF-).',
      null,
      400
    );
  }

  // 9. Payment screenshot magic bytes verification
  const isValidImage = await verifyImageMagicBytes(req.screenshotFile.path);
  if (!isValidImage) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
    return sendError(
      res,
      'Invalid image format: payment screenshot must be a valid PNG, JPG, or WEBP image.',
      null,
      400
    );
  }

  const {
    languages,
    frameworks,
    toolsTechnologies,
    implementationApproach,
    technicalArchitecture,
    driveLink,
    transactionId,
  } = req.body;

  let submissionTitle = req.body.title || req.body.projectTitle;
  if (!submissionTitle) {
    const round1Sub = await Submission.findOne({ team: team._id, round: 1 });
    submissionTitle = round1Sub?.title || `${team.teamName} Technical Implementation`;
  }

  const pdfFileRecord = {
    originalName: req.file.originalname,
    storedName: req.file.filename,
    subfolder: 'submissions/round2',
    mimeType: 'application/pdf',
    size: req.file.size,
    uploadedAt: new Date(),
  };

  const screenshotRecord = {
    originalName: req.screenshotFile.originalname,
    storedName: req.screenshotFile.filename,
    subfolder: 'payments',
    mimeType: req.screenshotFile.mimetype,
    size: req.screenshotFile.size,
    uploadedAt: new Date(),
  };

  const settings = await HackathonSettings.findOne({ key: 'default' });
  const paymentAmount = team.paymentAmount || settings?.round2Fee || 1500;

  let createdSubmission;
  try {
    await runInTransaction(async (session) => {
      // 1. Create Round 2 submission
      const [submission] = await Submission.create(
        [
          {
            team: team._id,
            teamLeader: user._id,
            round: 2,
            title: submissionTitle.trim(),
            abstract: `Round 2 Technical Architecture: ${team.teamName}`,
            problemStatement: `Implementation for ${team.domain || 'hackathon track'}`,
            proposedSolution: (technicalArchitecture || 'See submitted PDF proposal').trim(),
            techStack: (
              req.body.techStack ||
              (languages && frameworks
                ? `${languages}, ${frameworks}`
                : 'Detailed inside submitted PDF proposal')
            ).trim(),
            languages: (languages || 'Inside PDF proposal').trim(),
            frameworks: (frameworks || 'Inside PDF proposal').trim(),
            toolsTechnologies: (toolsTechnologies || 'Inside PDF proposal').trim(),
            implementationApproach: (
              implementationApproach || 'Detailed in submitted PDF proposal'
            ).trim(),
            technicalArchitecture: (
              technicalArchitecture || 'Detailed in submitted PDF proposal'
            ).trim(),
            driveLink: driveLink ? driveLink.trim() : null,
            files: [pdfFileRecord],
            paymentScreenshot: screenshotRecord,
            mentorFeedback: [],
            status: 'Under Review',
            submittedBy: user._id,
            submittedAt: new Date(),
            lastEditedAt: null,
          },
        ],
        { session }
      );

      // 2. Create/Update payment record as 'Submitted' (do not auto-verify)
      const uniqueTxId = transactionId && transactionId.trim()
        ? transactionId.trim()
        : `UPI-${team.teamId || team._id}-${Date.now()}`;

      await Payment.findOneAndUpdate(
        { team: team._id, round: 2 },
        {
          team: team._id,
          round: 2,
          amount: paymentAmount,
          transactionId: uniqueTxId,
          screenshot: screenshotRecord,
          status: 'Submitted',
          submittedBy: user._id,
          submittedAt: new Date(),
        },
        { upsert: true, session }
      );

      // 3. Update team payment status to 'Submitted' and currentRound to 2
      team.paymentStatus = 'Submitted';
      team.currentRound = 2;
      await team.save({ session });

      createdSubmission = submission;
    });
  } catch (err) {
    await fs.promises.unlink(req.file.path).catch(() => {});
    await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
    const status = err.statusCode || 500;
    return sendError(res, err.message || 'Round 2 submission failed.', null, status);
  }

  return sendSuccess(
    res,
    'Round 2 proposal and payment proof submitted successfully. Your submission is now under review.',
    { submission: createdSubmission },
    201
  );
});

/**
 * @desc    Edit Round 2 technical submission before deadline
 * @route   PUT /api/submissions/round2
 * @access  Auth (Student Leader, verified email, shortlisted)
 */
const editRound2 = asyncHandler(async (req, res) => {
  const user = req.user;
  if (!user) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    if (req.screenshotFile) await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
    return sendError(res, 'Authentication required. Please log in.', null, 401);
  }

  if (!user.isVerified) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    if (req.screenshotFile) await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
    return sendError(res, 'Please verify your email address before editing Round 2.', null, 403);
  }

  const deadlineStatus = await checkRound2OpenAndDeadline();
  if (!deadlineStatus.allowed) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    if (req.screenshotFile) await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
    return sendError(res, deadlineStatus.message, null, 400);
  }

  const team = await findTeamForStudent(user);
  if (!team) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    if (req.screenshotFile) await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
    return sendError(res, 'You are not registered with any hackathon team.', null, 400);
  }

  const leaderId = (team.leader?._id || team.leader)?.toString();
  const userId = (user._id || user.id)?.toString();
  if (!leaderId || leaderId !== userId) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    if (req.screenshotFile) await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
    return sendError(res, 'Access denied. Only the Team Leader can edit Round 2.', null, 403);
  }

  const existingSubmission = await Submission.findOne({ team: team._id, round: 2 });
  if (!existingSubmission) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    if (req.screenshotFile) await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
    return sendError(res, 'No Round 2 submission found for your team.', null, 404);
  }

  const hasNewPdf = !!req.file;
  if (hasNewPdf) {
    const isPdf = await verifyPdfMagicBytes(req.file.path);
    if (!isPdf) {
      await fs.promises.unlink(req.file.path).catch(() => {});
      if (req.screenshotFile) await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
      return sendError(
        res,
        'Invalid file format: proposal file must be a valid PDF document (%PDF-).',
        null,
        400
      );
    }
  }

  const hasNewScreenshot = !!req.screenshotFile;
  if (hasNewScreenshot) {
    const isValidImage = await verifyImageMagicBytes(req.screenshotFile.path);
    if (!isValidImage) {
      if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
      await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
      return sendError(
        res,
        'Invalid image format: payment screenshot must be a valid PNG, JPG, or WEBP image.',
        null,
        400
      );
    }
  }

  const {
    languages,
    frameworks,
    toolsTechnologies,
    implementationApproach,
    technicalArchitecture,
    driveLink,
    transactionId,
  } = req.body;

  const oldPdfStored = existingSubmission.files?.[0]?.storedName;
  const oldScreenshotStored = existingSubmission.paymentScreenshot?.storedName;

  let updatedSubmission;
  try {
    await runInTransaction(async (session) => {
      const subToUpdate = await Submission.findById(existingSubmission._id).session(session);
      if (!subToUpdate) throw new Error('Submission record not found.');

      if (languages) subToUpdate.languages = languages.trim();
      if (frameworks) subToUpdate.frameworks = frameworks.trim();
      if (toolsTechnologies) subToUpdate.toolsTechnologies = toolsTechnologies.trim();
      if (implementationApproach) subToUpdate.implementationApproach = implementationApproach.trim();
      if (technicalArchitecture) subToUpdate.technicalArchitecture = technicalArchitecture.trim();
      if (driveLink !== undefined) subToUpdate.driveLink = driveLink ? driveLink.trim() : null;

      if (hasNewPdf) {
        subToUpdate.files = [
          {
            originalName: req.file.originalname,
            storedName: req.file.filename,
            subfolder: 'submissions/round2',
            mimeType: req.file.mimetype,
            size: req.file.size,
            uploadedAt: new Date(),
          },
        ];
      }

      if (hasNewScreenshot) {
        const screenshotRecord = {
          originalName: req.screenshotFile.originalname,
          storedName: req.screenshotFile.filename,
          subfolder: 'payments',
          mimeType: req.screenshotFile.mimetype,
          size: req.screenshotFile.size,
          uploadedAt: new Date(),
        };
        subToUpdate.paymentScreenshot = screenshotRecord;

        await Payment.findOneAndUpdate(
          { team: team._id, round: 2 },
          {
            screenshot: screenshotRecord,
            transactionId: (transactionId || 'MANUAL-UPI').trim(),
            status: 'Submitted',
            submittedAt: new Date(),
          },
          { upsert: true, session }
        );
        team.paymentStatus = 'Submitted';
        await team.save({ session });
      }

      subToUpdate.status = 'Under Review';
      subToUpdate.lastEditedAt = new Date();
      await subToUpdate.save({ session });
      updatedSubmission = subToUpdate;
    });

    if (hasNewPdf && oldPdfStored) {
      const oldFilePath = path.join(UPLOAD_ROUND2_DIR, oldPdfStored);
      await fs.promises.unlink(oldFilePath).catch(() => {});
    }
    if (hasNewScreenshot && oldScreenshotStored) {
      const oldScreenPath = path.join(UPLOAD_PAYMENT_DIR, oldScreenshotStored);
      await fs.promises.unlink(oldScreenPath).catch(() => {});
    }
  } catch (err) {
    if (hasNewPdf) await fs.promises.unlink(req.file.path).catch(() => {});
    if (hasNewScreenshot) await fs.promises.unlink(req.screenshotFile.path).catch(() => {});
    const status = err.statusCode || 500;
    return sendError(res, err.message || 'Round 2 edit failed.', null, status);
  }

  return sendSuccess(res, 'Round 2 proposal updated successfully.', {
    submission: updatedSubmission,
  });
});

/**
 * @desc    Get current student's team Round 2 submission details & eligibility
 * @route   GET /api/submissions/round2/my-team
 * @access  Auth (Student)
 */
const getMyTeamRound2Submission = asyncHandler(async (req, res) => {
  const user = req.user;

  const team = await findTeamForStudent(user);
  if (!team) {
    return sendError(res, 'You are not registered with any hackathon team.', null, 400);
  }

  const [submission, r1Result, payment, settings] = await Promise.all([
    Submission.findOne({ team: team._id, round: 2 }).populate(
      'mentorFeedback.mentor',
      'mentorId fullName department designation'
    ),
    RoundResult.findOne({ team: team._id, round: 'Round 1' }),
    Payment.findOne({ team: team._id, round: 2 }),
    HackathonSettings.findOne({ key: 'default' }),
  ]);

  const isShortlisted = Boolean(
    team.status === 'Qualified for Next Round' ||
    team.status === 'Selected' ||
    team.currentRound >= 2 ||
    (r1Result && ['Qualified for Next Round', 'Selected'].includes(r1Result.status))
  );

  const isLeader = team.leader.toString() === user._id.toString();
  const paymentAmount = team.paymentAmount || settings?.round2Fee || 1500;
  const ineligibilityReason = isShortlisted
    ? ''
    : 'Your team has not been shortlisted for Round 2 yet. Round 2 submission is open exclusively to teams shortlisted from Round 1.';

  return sendSuccess(res, 'Round 2 team submission retrieved.', {
    hasSubmitted: !!submission,
    isLeader,
    isEligible: isShortlisted,
    ineligibilityReason,
    team: {
      _id: team._id,
      name: team.teamName,
      teamName: team.teamName,
      teamCode: team.teamId,
      teamId: team.teamId,
      domain: team.domain,
      status: team.status,
      currentRound: team.currentRound,
    },
    teamName: team.teamName,
    teamId: team.teamId,
    paymentStatus: team.paymentStatus,
    paymentAmount,
    currentRound: team.currentRound,
    submission: submission || null,
    payment: payment || null,
    config: {
      amount: paymentAmount,
      upiId: settings?.upiId || 'innovathon2026@upi',
      instructions:
        settings?.paymentInstructions ||
        '1. Scan official UPI QR code.\n2. Complete one-time ₹1,500 registration payment for your team.\n3. Take a screenshot of the successful payment confirmation.\n4. Upload both your Round 2 Technical Proposal PDF and Payment Screenshot together.',
      qrCodeUrl: (settings?.paymentQrUrl || settings?.paymentQrPath)
        ? '/api/settings/payment-qr'
        : null,
    },
    upiId: settings?.upiId || null,
    paymentInstructions:
      settings?.paymentInstructions ||
      '1. Scan official UPI QR code.\n2. Complete one-time ₹1,500 registration payment for your team.\n3. Take a screenshot of the successful payment confirmation.\n4. Upload both your Round 2 Technical Proposal PDF and Payment Screenshot together.',
    hasQr: !!(settings?.paymentQrUrl || settings?.paymentQrPath),
    qrUrl: (settings?.paymentQrUrl || settings?.paymentQrPath)
      ? '/api/settings/payment-qr'
      : null,
  });
});

module.exports = {
  submitRound1,
  editRound1,
  getMyTeamSubmission,
  submitRound2,
  editRound2,
  getMyTeamRound2Submission,
  streamDocumentFile,
  streamSubmissionScreenshot,
};
