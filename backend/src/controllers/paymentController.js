/**
 * paymentController.js — Controller managing hackathon fee payments:
 * - Student payment status, QR lookup & payment submission
 * - File magic bytes validation & protected screenshot streaming
 * - Multi-document transaction for verification and rejection
 * - Post-commit team notifications and immutable audit trail preservation
 */

'use strict';

const fs = require('fs');
const path = require('path');
const Payment = require('../models/Payment');
const Team = require('../models/Team');
const Notification = require('../models/Notification');
const paymentService = require('../services/paymentService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { runInTransaction } = require('../utils/transactionHelper');
const {
  verifyImageMagicBytes,
  resolveContainedFilePath,
  sanitizeDownloadFilename,
} = require('../utils/fileSecurity');
const { UPLOAD_PAYMENT_DIR } = require('../middleware/uploadMiddleware');

/**
 * @desc    Get current student's team payment requirement & status
 * @route   GET /api/payments/my-team
 * @access  Auth (Student)
 */
const getMyTeamPayment = asyncHandler(async (req, res) => {
  const user = req.user;

  const team = await Team.findOne({ members: user._id });
  if (!team) {
    return sendError(res, 'You are not registered with any hackathon team.', null, 400);
  }

  const requestedRound = req.query.round ? parseInt(req.query.round, 10) : undefined;
  const isLeader = team.leader.toString() === user._id.toString();
  const paymentDetails = await paymentService.getPaymentDetails(team._id, requestedRound);

  return sendSuccess(res, 'Team payment details retrieved.', {
    ...paymentDetails,
    isLeader,
  });
});

/**
 * @desc    Submit payment proof (Transaction ID + Screenshot)
 * @route   POST /api/payments/submit
 * @access  Auth (Student Leader, verified email)
 */
const submitPaymentProof = asyncHandler(async (req, res) => {
  const user = req.user;

  if (!user.isVerified) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'Please verify your email address before submitting payment proof.', null, 403);
  }

  const team = await Team.findOne({ members: user._id });
  if (!team) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'You are not registered with any hackathon team.', null, 400);
  }

  if (team.leader.toString() !== user._id.toString()) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'Access denied. Only the Team Leader can submit payment proof.', null, 403);
  }

  if (!req.file) {
    return sendError(res, 'Payment screenshot proof is required.', null, 400);
  }

  // Validate image magic bytes
  const isValidImage = await verifyImageMagicBytes(req.file.path);
  if (!isValidImage) {
    await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'Invalid image format: screenshot must be a valid PNG, JPG, or WEBP image.', null, 400);
  }

  const { transactionId, round } = req.body;

  try {
    const payment = await paymentService.submitProof({
      team,
      student: user,
      transactionId,
      file: req.file,
      round,
    });

    return sendSuccess(res, 'Payment proof submitted successfully. Your payment is now under review.', {
      payment,
    }, 201);
  } catch (err) {
    // Delete newly uploaded file on failure
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});

    if (err.code === 11000) {
      return sendError(res, 'This transaction ID has already been submitted or verified by another team.', null, 409);
    }
    const status = err.statusCode || 400;
    return sendError(res, err.message || 'Payment submission failed.', null, status);
  }
});

/**
 * @desc    Securely stream payment screenshot image
 * @route   GET /api/payments/:paymentId/screenshot
 * @access  Auth (Team Member, Assigned Mentor, or Admin)
 */
const streamPaymentScreenshot = asyncHandler(async (req, res) => {
  const { paymentId } = req.params;

  const payment = await Payment.findById(paymentId).populate('team');
  if (!payment) {
    return sendError(res, 'Payment record not found.', null, 404);
  }

  let screenshot = payment.screenshot;
  if (!screenshot || !screenshot.storedName) {
    const Submission = require('../models/Submission');
    const sub = await Submission.findOne({ team: payment.team?._id || payment.team, round: payment.round || 2 });
    if (sub && sub.paymentScreenshot && sub.paymentScreenshot.storedName) {
      screenshot = sub.paymentScreenshot;
    }
  }

  if (!screenshot || !screenshot.storedName) {
    return sendError(res, 'Payment screenshot record not found.', null, 404);
  }

  const team = payment.team;
  const user = req.user;
  const userRole = req.userRole || user.role;

  const isAdmin = userRole === 'admin';
  const isLeader = team?.leader?.toString() === user._id.toString();
  const isMember = Array.isArray(team?.members) && team.members.some((m) => (m._id || m).toString() === user._id.toString());
  const isTeamMember = userRole === 'student' && (isLeader || isMember);

  const mentorRef = team?.mentor?._id || team?.mentor;
  const isAssignedMentor =
    userRole === 'mentor' &&
    mentorRef != null &&
    mentorRef.toString() === user._id.toString();

  if (!isAdmin && !isTeamMember && !isAssignedMentor) {
    return sendError(res, 'Access denied: you are not authorized to view this payment proof.', null, 403);
  }

  let resolvedPath;
  try {
    resolvedPath = resolveContainedFilePath(UPLOAD_PAYMENT_DIR, screenshot.storedName);
    await fs.promises.access(resolvedPath, fs.constants.R_OK);
  } catch {
    return sendError(res, 'Payment screenshot file not found on storage server.', null, 404);
  }

  const downloadName = sanitizeDownloadFilename(payment.screenshot.originalName, 'payment-screenshot.png');

  res.setHeader('Content-Type', payment.screenshot.mimeType || 'image/png');
  res.setHeader('Content-Disposition', `inline; filename="${downloadName}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const stream = fs.createReadStream(resolvedPath);
  stream.pipe(res);
});

/**
 * @desc    List and filter all payments
 * @route   GET /api/admin/payments
 * @access  Auth (Admin)
 */
const listPayments = asyncHandler(async (req, res) => {
  const { status, round, search } = req.query;

  const query = {};
  if (status && status !== 'All') {
    query.status = status;
  }
  if (round && round !== 'All') {
    query.round = parseInt(round, 10);
  }

  let payments = await Payment.find(query)
    .populate({
      path: 'team',
      select:
        'teamId teamName domain college leader paymentAmount paymentStatus round3PaymentAmount round3PaymentStatus currentRound',
      populate: { path: 'leader', select: 'fullName email mobile' },
    })
    .populate('submittedBy', 'fullName email mobile')
    .populate('verifiedBy', 'fullName email')
    .sort({ createdAt: -1 });

  if (search) {
    const s = search.toLowerCase().trim();
    payments = payments.filter((p) => {
      const tId = p.team?.teamId?.toLowerCase() || '';
      const tName = p.team?.teamName?.toLowerCase() || '';
      const tx = p.transactionId?.toLowerCase() || '';
      return tId.includes(s) || tName.includes(s) || tx.includes(s);
    });
  }

  // Aggregate metrics for Admin Dashboard
  const [totalShortlisted, pendingTeamsCount, allVerifiedPayments, allRejectedPayments] = await Promise.all([
    Team.countDocuments({
      $or: [
        { status: 'Qualified for Next Round' },
        { paymentStatus: { $ne: 'Not Required' } },
      ],
    }),
    Team.countDocuments({ paymentStatus: 'Pending' }),
    Payment.find({ status: 'Verified' }),
    Payment.find({ status: 'Rejected' }),
  ]);

  const totalRevenue = allVerifiedPayments.reduce((sum, p) => sum + (p.amount || 1500), 0);

  return sendSuccess(res, 'Payments retrieved successfully.', {
    count: payments.length,
    payments,
    stats: {
      totalShortlisted,
      totalSuccessful: allVerifiedPayments.length,
      totalPending: pendingTeamsCount,
      totalFailed: allRejectedPayments.length,
      totalRevenue,
    },
  });
});

/**
 * @desc    Verify payment inside multi-document transaction
 * @route   PATCH /api/admin/payments/:paymentId/verify
 * @access  Auth (Admin)
 */
const verifyPayment = asyncHandler(async (req, res) => {
  const { paymentId } = req.params;
  const adminId = req.user._id;

  let resultTeam;
  let resultPayment;

  await runInTransaction(async (session) => {
    const result = await paymentService.verifyPayment({ paymentId, adminId, session });
    resultPayment = result.payment;
    resultTeam = result.team;
  });

  const notifTitle = 'Registration Payment Verified';
  const notifMsg = `Your team registration fee of ₹${resultPayment.amount} has been verified by the administrator. Round 2 technical submission is now unlocked!`;

  // Post-commit notification to the team
  try {
    await Notification.create({
      scope: 'team',
      recipientTeam: resultTeam._id,
      category: 'payment',
      title: notifTitle,
      message: notifMsg,
      metadata: { paymentId: resultPayment._id, round: resultPayment.round },
    });
  } catch (notifErr) {
    console.error('[NOTIF ERROR]', notifErr.message);
  }

  return sendSuccess(
    res,
    'Payment verified successfully. Team registration confirmed and Round 2 unlocked.',
    {
      payment: resultPayment,
      team: resultTeam,
    }
  );
});

/**
 * @desc    Reject payment inside multi-document transaction
 * @route   PATCH /api/admin/payments/:paymentId/reject
 * @access  Auth (Admin)
 */
const rejectPayment = asyncHandler(async (req, res) => {
  const { paymentId } = req.params;
  const { rejectionReason } = req.body;
  const adminId = req.user._id;

  let resultTeam;
  let resultPayment;

  await runInTransaction(async (session) => {
    const result = await paymentService.rejectPayment({
      paymentId,
      adminId,
      rejectionReason,
      session,
    });
    resultPayment = result.payment;
    resultTeam = result.team;
  });

  const isRound3 = resultPayment.round === 3;
  const notifTitle = isRound3 ? 'Round 3 Payment Proof Rejected' : 'Payment Proof Rejected';
  const notifMsg = `Your Round ${resultPayment.round || 2} payment proof was rejected. Reason: "${rejectionReason.trim()}". Please submit a fresh payment attempt with clear proof.`;

  // Post-commit notification to the team
  try {
    await Notification.create({
      scope: 'team',
      recipientTeam: resultTeam._id,
      category: 'payment',
      title: notifTitle,
      message: notifMsg,
      metadata: { paymentId: resultPayment._id, rejectionReason, round: resultPayment.round },
    });
  } catch (notifErr) {
    console.error('[NOTIF ERROR]', notifErr.message);
  }

  return sendSuccess(res, 'Payment rejected. Team notified to submit a fresh payment attempt.', {
    payment: resultPayment,
    team: resultTeam,
  });
});

/**
 * @desc    Get complete payment history for a team (including rejected attempts)
 * @route   GET /api/payments/history/:teamId
 * @access  Auth (Admin)
 */
const getTeamPaymentHistory = asyncHandler(async (req, res) => {
  const { teamId } = req.params;
  const mongoose = require('mongoose');
  const team = await Team.findOne({
    $or: [
      { _id: mongoose.isValidObjectId(teamId) ? teamId : null },
      { teamId: (teamId || '').trim().toUpperCase() },
    ],
  }).select('teamId teamName paymentStatus round3PaymentStatus paymentAmount round3PaymentAmount currentRound');

  if (!team) {
    return sendError(res, 'Team not found.', null, 404);
  }

  const payments = await Payment.find({ team: team._id })
    .populate('submittedBy', 'fullName email mobile')
    .populate('verifiedBy', 'fullName email')
    .sort({ createdAt: -1 });

  return sendSuccess(res, 'Team payment history retrieved.', {
    team,
    totalAttempts: payments.length,
    payments,
  });
});

module.exports = {
  getMyTeamPayment,
  submitPaymentProof,
  streamPaymentScreenshot,
  listPayments,
  getTeamPaymentHistory,
  verifyPayment,
  rejectPayment,
};
