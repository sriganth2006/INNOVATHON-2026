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
  validateGoogleDriveUrl,
  resolveContainedFilePath,
  sanitizeDownloadFilename,
} = require('../utils/fileSecurity');
const { UPLOAD_DIR } = require('../middleware/uploadMiddleware');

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
  const team = await Team.findOne({ members: user._id });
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

      // Check dynamic minimum team size
      const minRequired = deadlineStatus.settings?.teamSize?.min || 4;
      if (freshTeam.members.length < minRequired) {
        const err = new Error(`Team must have at least ${minRequired} members to submit (currently has ${freshTeam.members.length}).`);
        err.statusCode = 400;
        throw err;
      }

      // Check assigned mentor existence
      if (!freshTeam.mentor) {
        const err = new Error('Team must have an assigned faculty mentor before submission.');
        err.statusCode = 400;
        throw err;
      }

      // Concurrency-safe mentor write lock & active status check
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
  const team = await Team.findOne({ members: user._id });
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

      // Re-verify mentor is active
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
  const team = await Team.findOne({ members: user._id });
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

  const file = submission.files[0];
  const team = await Team.findById(submission.team);
  if (!team) {
    return sendError(res, 'Associated team not found.', null, 404);
  }

  // Authorization checks
  const isAdmin = req.userRole === 'admin';
  const isTeamMember =
    req.userRole === 'student' &&
    Array.isArray(team.members) &&
    team.members.some((m) => m.toString() === req.user._id.toString());

  const mentorRef = team.mentor?._id || team.mentor;
  const isAssignedMentor =
    req.userRole === 'mentor' &&
    mentorRef != null &&
    mentorRef.toString() === req.user._id.toString();

  if (!isAdmin && !isTeamMember && !isAssignedMentor) {
    return sendError(res, 'Access denied: you are not authorized to view this document.', null, 403);
  }

  // Resolve and verify filesystem containment
  let resolvedPath;
  try {
    resolvedPath = resolveContainedFilePath(UPLOAD_DIR, file.storedName);
    await fs.promises.access(resolvedPath, fs.constants.R_OK);
  } catch (err) {
    return sendError(res, 'Document file not found on storage server.', null, 404);
  }

  const downloadName = sanitizeDownloadFilename(file.originalName);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${downloadName}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const fileStream = fs.createReadStream(resolvedPath);
  fileStream.pipe(res);
});

module.exports = {
  submitRound1,
  editRound1,
  getMyTeamSubmission,
  streamDocumentFile,
};
