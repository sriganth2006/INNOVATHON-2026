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
const Mentor = require('../models/Mentor');
const HackathonSettings = require('../models/HackathonSettings');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { runInTransaction } = require('../utils/transactionHelper');
const {
  verifyPdfMagicBytes,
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
 * Helper to check Round 1 admin toggle and deadline timestamp
 */
async function checkRound1OpenAndDeadline() {
  const settings = await HackathonSettings.findOne({ key: 'default' });
  if (settings && settings.round1Open === false) {
    return {
      allowed: false,
      message: 'Round 1 submissions are currently closed by the administrator.',
    };
  }

  if (settings?.round1Deadline) {
    const deadline = new Date(settings.round1Deadline);
    if (Date.now() > deadline.getTime()) {
      return {
        allowed: false,
        message: `Round 1 submission deadline has passed (${deadline.toLocaleString('en-IN')}).`,
      };
    }
  }

  return { allowed: true, settings };
}

/**
 * Helper to check Round 2 admin toggle and deadline timestamp
 */
async function checkRound2OpenAndDeadline() {
  const settings = await HackathonSettings.findOne({ key: 'default' });
  if (settings && settings.round2Open === false) {
    return {
      allowed: false,
      message: 'Round 2 submissions are currently closed by the administrator.',
    };
  }

  if (settings?.round2Deadline) {
    const deadline = new Date(settings.round2Deadline);
    if (Date.now() > deadline.getTime()) {
      return {
        allowed: false,
        message: `Round 2 submission deadline has passed (${deadline.toLocaleString('en-IN')}).`,
      };
    }
  }

  return { allowed: true, settings };
}

/**
 * @desc    Submit initial Round 1 concept document
 * @route   POST /api/submissions/round1
 * @access  Auth (Student Leader, verified email)
 */
const submitRound1 = asyncHandler(async (req, res) => {
  const user = req.user;

  // 1. Email verification check
  if (!user.isVerified) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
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
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, deadlineStatus.message, null, 400);
  }

  // 3. Authoritative team lookup
  const team = await findTeamForStudent(user);
  if (!team) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'You are not registered with any hackathon team.', null, 400);
  }

  // 4. Leader check
  if (team.leader.toString() !== user._id.toString()) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'Access denied. Only the Team Leader can submit the concept.', null, 403);
  }

  // 5. Pre-check if team is already locked
  if (team.isLocked) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(
      res,
      'This team has already submitted Round 1 and is locked for evaluation.',
      null,
      400
    );
  }

  // 6. Validate document source existence (PDF file OR Google Drive link)
  const hasPdfFile = !!req.file;
  const hasDriveLink = !!(req.body.driveLink && req.body.driveLink.trim());

  if (!hasPdfFile && !hasDriveLink) {
    return sendError(
      res,
      'At least one concept document source is required: upload a PDF document (max 10 MB) or provide a valid Google Drive link.',
      null,
      400
    );
  }

  // 7. Validate PDF magic bytes
  if (hasPdfFile) {
    const isPdf = await verifyPdfMagicBytes(req.file.path);
    if (!isPdf) {
      await fs.promises.unlink(req.file.path).catch(() => {});
      return sendError(
        res,
        'Invalid file format: file header does not match valid PDF magic bytes (%PDF-).',
        null,
        400
      );
    }
  }

  // 8. Validate Google Drive URL format
  if (hasDriveLink) {
    const validDrive = validateGoogleDriveUrl(req.body.driveLink.trim());
    if (!validDrive) {
      if (hasPdfFile) await fs.promises.unlink(req.file.path).catch(() => {});
      return sendError(
        res,
        'Invalid document link. Only valid Google Drive or Google Docs URLs with an extractable document ID are permitted.',
        null,
        400
      );
    }
  }

  const title = req.body.title || req.body.projectTitle;
  const { abstract, problemStatement, proposedSolution, techStack, driveLink } = req.body;

  // 9. Multi-document transaction for atomic submission & team locking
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
      if (Array.isArray(freshTeam.teamMembers) && freshTeam.teamMembers.length > 0) {
        totalMemberCount = 1 + freshTeam.teamMembers.length;
      } else if (Array.isArray(freshTeam.members) && freshTeam.members.length > 0) {
        const leaderIdStr = freshTeam.leader ? freshTeam.leader.toString() : '';
        const distinct = new Set(freshTeam.members.map((m) => (m._id || m).toString()));
        if (leaderIdStr) distinct.add(leaderIdStr);
        totalMemberCount = distinct.size;
      }

      const minRequired = txSettings?.teamSize?.min || deadlineStatus.settings?.teamSize?.min || 4;
      if (totalMemberCount < minRequired) {
        const err = new Error(
          `Team must have at least ${minRequired} members to submit (currently has ${totalMemberCount}).`
        );
        err.statusCode = 400;
        throw err;
      }

      // Check mentor validation (direct mentor details or assigned Mentor document)
      const hasMentor = !!((freshTeam.mentorName && freshTeam.mentorName.trim()) || freshTeam.mentor);
      if (!hasMentor) {
        const err = new Error('Team must have faculty mentor details registered before submission.');
        err.statusCode = 400;
        throw err;
      }

      if (freshTeam.mentor) {
        const lockedMentor = await Mentor.findOneAndUpdate(
          { _id: freshTeam.mentor, isActive: true },
          { $inc: { eligibilityLockVersion: 1 } },
          { session, returnDocument: 'after' }
        );

        if (!lockedMentor) {
          const err = new Error(
            'The assigned faculty mentor is inactive or does not exist. Please have the administrator reassign an active mentor.'
          );
          err.statusCode = 400;
          throw err;
        }
      }

      // Construct file descriptor if PDF uploaded
      const files = [];
      if (hasPdfFile) {
        files.push({
          originalName: req.file.originalname,
          storedName: req.file.filename,
          subfolder: 'submissions/round1',
          mimeType: 'application/pdf',
          size: req.file.size,
          uploadedAt: new Date(),
        });
      }

      // Create submission record
      const [submission] = await Submission.create(
        [
          {
            team: freshTeam._id,
            round: 1,
            title: title.trim(),
            abstract: abstract.trim(),
            problemStatement: problemStatement.trim(),
            proposedSolution: proposedSolution.trim(),
            techStack: techStack.trim(),
            driveLink: hasDriveLink ? driveLink.trim() : null,
            files,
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
    // Clean up newly uploaded file on transaction abort
    if (hasPdfFile) {
      await fs.promises.unlink(req.file.path).catch(() => {});
    }
    const status = err.statusCode || 500;
    return sendError(res, err.message || 'Submission failed.', null, status);
  }

  return sendSuccess(
    res,
    'Round 1 concept submitted successfully. Your team roster is now locked for evaluation.',
    {
      submission: createdSubmission,
      driveLinkNotice: hasDriveLink
        ? "Ensure Google Drive link sharing is set to 'Anyone with the link can view'."
        : null,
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

  // 1. Email verification check
  if (!user.isVerified) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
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
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, deadlineStatus.message, null, 400);
  }

  // 3. Authoritative team lookup
  const team = await findTeamForStudent(user);
  if (!team) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'You are not registered with any hackathon team.', null, 400);
  }

  // 4. Leader check
  if (team.leader.toString() !== user._id.toString()) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'Access denied. Only the Team Leader can edit the concept.', null, 403);
  }

  // 5. Existing submission lookup
  const existingSubmission = await Submission.findOne({ team: team._id, round: 1 });
  if (!existingSubmission) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'No initial Round 1 submission found to edit.', null, 404);
  }

  const hasNewPdfFile = !!req.file;
  const hasDriveLink = !!(req.body.driveLink && req.body.driveLink.trim());
  const hadExistingPdf = existingSubmission.files && existingSubmission.files.length > 0;

  // 6. Ensure at least one valid source is maintained
  if (!hasNewPdfFile && !hadExistingPdf && !hasDriveLink) {
    return sendError(
      res,
      'At least one concept document source is required: upload a PDF document (max 10 MB) or provide a valid Google Drive link.',
      null,
      400
    );
  }

  // 7. Magic bytes check if new file provided
  if (hasNewPdfFile) {
    const isPdf = await verifyPdfMagicBytes(req.file.path);
    if (!isPdf) {
      await fs.promises.unlink(req.file.path).catch(() => {});
      return sendError(
        res,
        'Invalid file format: file header does not match valid PDF magic bytes (%PDF-).',
        null,
        400
      );
    }
  }

  // 8. Validate Google Drive URL format if provided
  if (hasDriveLink) {
    const validDrive = validateGoogleDriveUrl(req.body.driveLink.trim());
    if (!validDrive) {
      if (hasNewPdfFile) await fs.promises.unlink(req.file.path).catch(() => {});
      return sendError(
        res,
        'Invalid document link. Only valid Google Drive or Google Docs URLs with an extractable document ID are permitted.',
        null,
        400
      );
    }
  }

  const title = req.body.title || req.body.projectTitle;
  const { abstract, problemStatement, proposedSolution, techStack, driveLink } = req.body;
  const oldStoredFilename = hadExistingPdf ? existingSubmission.files[0].storedName : null;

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

      // Re-verify mentor existence and status
      const hasMentor = !!((freshTeam.mentorName && freshTeam.mentorName.trim()) || freshTeam.mentor);
      if (!hasMentor) {
        const err = new Error('Team must have faculty mentor details registered before submission.');
        err.statusCode = 400;
        throw err;
      }

      if (freshTeam.mentor) {
        const lockedMentor = await Mentor.findOneAndUpdate(
          { _id: freshTeam.mentor, isActive: true },
          { $inc: { eligibilityLockVersion: 1 } },
          { session, returnDocument: 'after' }
        );

        if (!lockedMentor) {
          const err = new Error('The assigned faculty mentor is inactive or does not exist.');
          err.statusCode = 400;
          throw err;
        }
      }

      // Determine files array
      let filesToSave = existingSubmission.files;
      if (hasNewPdfFile) {
        filesToSave = [
          {
            originalName: req.file.originalname,
            storedName: req.file.filename,
            subfolder: 'submissions/round1',
            mimeType: 'application/pdf',
            size: req.file.size,
            uploadedAt: new Date(),
          },
        ];
      }

      // Update submission: reset status to 'Under Review', update lastEditedAt, preserve mentorFeedback history
      existingSubmission.title = title ? title.trim() : existingSubmission.title;
      existingSubmission.abstract = abstract ? abstract.trim() : existingSubmission.abstract;
      existingSubmission.problemStatement = problemStatement ? problemStatement.trim() : existingSubmission.problemStatement;
      existingSubmission.proposedSolution = proposedSolution ? proposedSolution.trim() : existingSubmission.proposedSolution;
      existingSubmission.techStack = techStack ? techStack.trim() : existingSubmission.techStack;
      existingSubmission.driveLink = hasDriveLink ? driveLink.trim() : existingSubmission.driveLink;
      existingSubmission.files = filesToSave;
      existingSubmission.status = 'Under Review'; // Reset review status
      existingSubmission.lastEditedAt = new Date();

      await existingSubmission.save({ session });
      updatedSubmission = existingSubmission;

      // Keep team locked
      freshTeam.isLocked = true;
      await freshTeam.save({ session });
    });

    // 9. AFTER SUCCESSFUL TRANSACTION: Unlink old PDF from disk if replaced
    if (hasNewPdfFile && oldStoredFilename && oldStoredFilename !== req.file.filename) {
      try {
        const oldPath = resolveContainedFilePath(UPLOAD_DIR, oldStoredFilename);
        await fs.promises.unlink(oldPath).catch(() => {});
      } catch (unlinkErr) {
        // Non-blocking log
        console.error('[CLEANUP] Could not remove old file:', unlinkErr.message);
      }
    }
  } catch (err) {
    // If edit transaction fails, delete newly uploaded replacement file
    if (hasNewPdfFile) {
      await fs.promises.unlink(req.file.path).catch(() => {});
    }
    const status = err.statusCode || 500;
    return sendError(res, err.message || 'Edit failed. Previous submission preserved.', null, status);
  }

  return sendSuccess(
    res,
    'Round 1 concept updated successfully. Submission status reset to Under Review.',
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
 * @desc    Submit initial Round 2 technical implementation & architecture
 * @route   POST /api/submissions/round2
 * @access  Auth (Student Leader, verified email, verified payment)
 */
const submitRound2 = asyncHandler(async (req, res) => {
  const user = req.user;

  // 1. Email verification check
  if (!user.isVerified) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'Please verify your email address via OTP before submitting Round 2.', null, 403);
  }

  // 2. Deadline and round2Open check
  const deadlineStatus = await checkRound2OpenAndDeadline();
  if (!deadlineStatus.allowed) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, deadlineStatus.message, null, 400);
  }

  // 3. Authoritative team lookup
  const team = await Team.findOne({ members: user._id });
  if (!team) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'You are not registered with any hackathon team.', null, 400);
  }

  // 4. Leader check
  if (team.leader.toString() !== user._id.toString()) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'Access denied. Only the Team Leader can submit Round 2.', null, 403);
  }

  // 5. Payment gate
  if (team.paymentStatus !== 'Verified') {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(
      res,
      'Access denied: Round 2 submission requires a verified registration payment.',
      null,
      403
    );
  }

  // 6. Round eligibility check
  if (team.currentRound < 2) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'Your team has not advanced to Round 2 yet.', null, 400);
  }

  // 7. Check if Round 2 submission already exists
  const existingRound2 = await Submission.findOne({ team: team._id, round: 2 });
  if (existingRound2) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(
      res,
      'Round 2 has already been submitted for your team. Please use the edit endpoint to make updates.',
      null,
      400
    );
  }

  // 8. Document source verification
  const hasFile = !!req.file;
  const hasDriveLink = !!(req.body.driveLink && req.body.driveLink.trim());

  if (!hasFile && !hasDriveLink) {
    return sendError(
      res,
      'At least one technical document source is required: upload an architecture document/archive (max 25 MB) or provide a valid demo/repository URL.',
      null,
      400
    );
  }

  // 9. Magic bytes verification for technical document
  if (hasFile) {
    const isValidFormat = await verifyRound2DocumentMagicBytes(req.file.path, req.file.originalname);
    if (!isValidFormat) {
      await fs.promises.unlink(req.file.path).catch(() => {});
      return sendError(
        res,
        'Invalid file format or signature for Round 2 document. Allowed: PDF, PPTX, DOCX, DOC, PPT, ZIP.',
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
  } = req.body;

  // Retrieve title from Round 1 submission if not passed
  let submissionTitle = req.body.title || req.body.projectTitle;
  if (!submissionTitle) {
    const round1Sub = await Submission.findOne({ team: team._id, round: 1 });
    submissionTitle = round1Sub?.title || `${team.teamName} Technical Implementation`;
  }

  const files = [];
  if (hasFile) {
    files.push({
      originalName: req.file.originalname,
      storedName: req.file.filename,
      subfolder: 'submissions/round2',
      mimeType: req.file.mimetype,
      size: req.file.size,
      uploadedAt: new Date(),
    });
  }

  let createdSubmission;
  try {
    await runInTransaction(async (session) => {
      const [submission] = await Submission.create(
        [
          {
            team: team._id,
            round: 2,
            title: submissionTitle.trim(),
            abstract: `Round 2 Technical Architecture: ${team.teamName}`,
            problemStatement: `Implementation for ${team.domain || 'hackathon track'}`,
            proposedSolution: technicalArchitecture.trim(),
            techStack: `${languages.trim()}, ${frameworks.trim()}`,
            languages: languages.trim(),
            frameworks: frameworks.trim(),
            toolsTechnologies: toolsTechnologies.trim(),
            implementationApproach: implementationApproach.trim(),
            technicalArchitecture: technicalArchitecture.trim(),
            driveLink: hasDriveLink ? driveLink.trim() : null,
            files,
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
    });
  } catch (err) {
    if (hasFile) {
      await fs.promises.unlink(req.file.path).catch(() => {});
    }
    const status = err.statusCode || 500;
    return sendError(res, err.message || 'Round 2 submission failed.', null, status);
  }

  return sendSuccess(
    res,
    'Round 2 technical submission created successfully.',
    { submission: createdSubmission },
    201
  );
});

/**
 * @desc    Edit Round 2 technical submission before deadline
 * @route   PUT /api/submissions/round2
 * @access  Auth (Student Leader, verified email, verified payment)
 */
const editRound2 = asyncHandler(async (req, res) => {
  const user = req.user;

  if (!user.isVerified) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'Please verify your email address before editing Round 2.', null, 403);
  }

  const deadlineStatus = await checkRound2OpenAndDeadline();
  if (!deadlineStatus.allowed) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, deadlineStatus.message, null, 400);
  }

  const team = await Team.findOne({ members: user._id });
  if (!team) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'You are not registered with any hackathon team.', null, 400);
  }

  if (team.leader.toString() !== user._id.toString()) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'Access denied. Only the Team Leader can edit Round 2.', null, 403);
  }

  if (team.paymentStatus !== 'Verified') {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'Access denied: Round 2 requires verified payment.', null, 403);
  }

  const existingSubmission = await Submission.findOne({ team: team._id, round: 2 });
  if (!existingSubmission) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'No Round 2 submission found for your team.', null, 404);
  }

  const hasNewFile = !!req.file;
  if (hasNewFile) {
    const isValidFormat = await verifyRound2DocumentMagicBytes(req.file.path, req.file.originalname);
    if (!isValidFormat) {
      await fs.promises.unlink(req.file.path).catch(() => {});
      return sendError(
        res,
        'Invalid file format or signature for Round 2 document. Allowed: PDF, PPTX, DOCX, DOC, PPT, ZIP.',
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
  } = req.body;

  const oldStoredFilename =
    existingSubmission.files && existingSubmission.files.length > 0
      ? existingSubmission.files[0].storedName
      : null;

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

      if (hasNewFile) {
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

      subToUpdate.status = 'Under Review';
      subToUpdate.lastEditedAt = new Date();
      await subToUpdate.save({ session });
      updatedSubmission = subToUpdate;
    });

    // Safely delete previous file ONLY after transaction commits
    if (hasNewFile && oldStoredFilename) {
      const oldFilePath = path.join(UPLOAD_ROUND2_DIR, oldStoredFilename);
      if (fs.existsSync(oldFilePath)) {
        await fs.promises.unlink(oldFilePath).catch(() => {});
      }
    }
  } catch (err) {
    if (hasNewFile) {
      await fs.promises.unlink(req.file.path).catch(() => {});
    }
    const status = err.statusCode || 500;
    return sendError(res, err.message || 'Round 2 edit failed.', null, status);
  }

  return sendSuccess(res, 'Round 2 technical submission updated successfully.', {
    submission: updatedSubmission,
  });
});

/**
 * @desc    Get current student's team Round 2 submission details
 * @route   GET /api/submissions/round2/my-team
 * @access  Auth (Student)
 */
const getMyTeamRound2Submission = asyncHandler(async (req, res) => {
  const user = req.user;

  const team = await Team.findOne({ members: user._id });
  if (!team) {
    return sendError(res, 'You are not registered with any hackathon team.', null, 400);
  }

  const submission = await Submission.findOne({ team: team._id, round: 2 }).populate(
    'mentorFeedback.mentor',
    'mentorId fullName department designation'
  );

  const isLeader = team.leader.toString() === user._id.toString();

  return sendSuccess(res, 'Round 2 team submission retrieved.', {
    hasSubmitted: !!submission,
    isLeader,
    paymentStatus: team.paymentStatus,
    currentRound: team.currentRound,
    submission,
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
};
