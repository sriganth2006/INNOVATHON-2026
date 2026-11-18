/**
 * settingsController.js — Public and administrative hackathon configuration:
 * - Public settings retrieval
 * - Admin UPI QR image upload & secure authorized streaming
 * - Round 3 venue logistics configuration & authorized participant viewing
 */

'use strict';

const fs = require('fs');
const path = require('path');
const HackathonSettings = require('../models/HackathonSettings');
const Team = require('../models/Team');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const {
  verifyImageMagicBytes,
  verifyPdfMagicBytes,
  resolveContainedFilePath,
  sanitizeDownloadFilename,
} = require('../utils/fileSecurity');
const { UPLOAD_QR_DIR, UPLOAD_GUIDELINES_DIR } = require('../middleware/uploadMiddleware');
const exportService = require('../services/exportService');

/**
 * @desc    Fetch public event settings (domains, teamSize rules, etc.)
 * @route   GET /api/settings/public
 * @access  Public
 */
const getPublicSettings = asyncHandler(async (req, res) => {
  const settings = await HackathonSettings.findOne({ key: 'default' });

  if (!settings) {
    return sendError(res, 'Hackathon settings not initialized.', null, 404);
  }

  return sendSuccess(res, 'Public settings retrieved.', {
    eventName: settings.eventName,
    tagline: settings.tagline,
    organizer: settings.organizer,
    aboutText: settings.aboutText,
    teamSize: {
      min: settings.teamSize?.min || 4,
      max: settings.teamSize?.max || 5,
    },
    domains: settings.domains || [],
    rounds: settings.rounds || [],
    importantDates: settings.importantDates || [],
    teamRules: settings.teamRules || [],
    prizes: settings.prizes || [],
    submissionInstructions: settings.submissionInstructions || {},
    paymentRules: settings.paymentRules || [],
    hasCustomGuidelines: !!settings.guidelinesPdfPath,
    guidelinesMetadata: {
      hasCustomGuidelines: !!settings.guidelinesPdfPath,
      originalName: settings.guidelinesPdfOriginalName || null,
      fileSize: settings.guidelinesPdfFileSize || null,
      uploadedAt: settings.guidelinesPdfUploadedAt || null,
    },
    round1Open: settings.round1Open,
    round1Deadline: settings.round1Deadline,
    round2Open: settings.round2Open,
    round2Deadline: settings.round2Deadline,
    round2Fee: settings.round2Fee ?? 500,
    round3Fee: settings.round3Fee ?? 1000,
  });
});

/**
 * @desc    Upload or update static UPI QR code image and UPI ID
 * @route   POST /api/settings/payment-qr
 * @access  Auth (Admin)
 */
const uploadPaymentQr = asyncHandler(async (req, res) => {
  if (!req.file) {
    return sendError(res, 'QR image file is required.', null, 400);
  }

  const isValidImage = await verifyImageMagicBytes(req.file.path);
  if (!isValidImage) {
    await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'Invalid file format: QR code must be a valid PNG, JPG, or WEBP image.', null, 400);
  }

  let settings = await HackathonSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await HackathonSettings.create({ key: 'default' });
  }

  // Delete previous QR file if it existed
  if (settings.paymentQrPath) {
    const oldPath = path.join(UPLOAD_QR_DIR, settings.paymentQrPath);
    if (fs.existsSync(oldPath)) {
      await fs.promises.unlink(oldPath).catch(() => {});
    }
  }

  settings.paymentQrPath = req.file.filename;
  if (req.body.upiId) {
    settings.upiId = req.body.upiId.trim();
  }
  await settings.save();

  return sendSuccess(res, 'UPI QR code uploaded successfully.', {
    qrFilename: settings.paymentQrPath,
    upiId: settings.upiId,
  });
});

/**
 * @desc    Stream UPI QR image with access authorization
 * @route   GET /api/settings/payment-qr
 * @access  Auth (Admin, or Student belonging to a shortlisted team)
 */
const streamPaymentQr = asyncHandler(async (req, res) => {
  const settings = await HackathonSettings.findOne({ key: 'default' });
  if (!settings || !settings.paymentQrPath) {
    return sendError(res, 'UPI QR code has not been uploaded by the administrator.', null, 404);
  }

  const user = req.user;
  const userRole = req.userRole || user.role;

  if (userRole !== 'admin') {
    // Student authorization: must belong to a team with payment requirement
    const team = await Team.findOne({ members: user._id });
    if (!team) {
      return sendError(res, 'Access denied: you do not belong to any hackathon team.', null, 403);
    }
    if (team.paymentStatus === 'Not Required' && team.status !== 'Qualified for Next Round') {
      return sendError(res, 'Access denied: your team is not currently required to make a payment.', null, 403);
    }
  }

  let resolvedPath;
  try {
    resolvedPath = resolveContainedFilePath(UPLOAD_QR_DIR, settings.paymentQrPath);
    await fs.promises.access(resolvedPath, fs.constants.R_OK);
  } catch {
    return sendError(res, 'QR image file not found on storage server.', null, 404);
  }

  const ext = path.extname(settings.paymentQrPath).toLowerCase();
  const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  const downloadName = sanitizeDownloadFilename(settings.paymentQrPath, 'upi-qr.png');

  res.setHeader('Content-Type', mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${downloadName}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const stream = fs.createReadStream(resolvedPath);
  stream.pipe(res);
});

/**
 * @desc    Update Round 3 venue logistics
 * @route   PUT /api/settings/round3-venue
 * @access  Auth (Admin)
 */
const updateRound3Venue = asyncHandler(async (req, res) => {
  const { name, address, reportingTime, date, instructions } = req.body;

  let settings = await HackathonSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await HackathonSettings.create({ key: 'default' });
  }

  settings.round3Venue = {
    name: name.trim(),
    address: address.trim(),
    reportingTime: reportingTime.trim(),
    date: new Date(date),
    instructions: instructions.trim(),
  };

  await settings.save();

  return sendSuccess(res, 'Round 3 venue logistics updated successfully.', {
    round3Venue: settings.round3Venue,
  });
});

/**
 * @desc    Get Round 3 venue logistics
 * @route   GET /api/settings/round3-venue
 * @access  Auth (Admin, or Student qualified for Round 3 / Finalist)
 */
const getRound3Venue = asyncHandler(async (req, res) => {
  const settings = await HackathonSettings.findOne({ key: 'default' });
  if (!settings || !settings.round3Venue) {
    return sendError(res, 'Round 3 venue details have not been published yet.', null, 404);
  }

  const user = req.user;
  const userRole = req.userRole || user.role;

  if (userRole !== 'admin') {
    const team = await Team.findOne({ members: user._id });
    if (!team) {
      return sendError(res, 'Access denied: you do not belong to any team.', null, 403);
    }
    if (team.currentRound < 3 && team.status !== 'Finalist') {
      return sendError(res, 'Access denied: this information is reserved for teams advancing to Round 3.', null, 403);
    }
    if (team.round3PaymentStatus !== 'Verified' && team.status !== 'Finalist') {
      return sendError(
        res,
        'Access denied: Round 3 registration fee must be verified before accessing Round 3 logistics.',
        null,
        403
      );
    }
  }

  return sendSuccess(res, 'Round 3 venue logistics retrieved.', {
    round3Venue: settings.round3Venue,
  });
});

/**
 * @desc    Configure common Round 2 payment amount for all shortlisted teams
 * @route   PUT /api/settings/round2-fee
 * @access  Auth (Admin)
 */
const updateRound2Fee = asyncHandler(async (req, res) => {
  // Lock the fee once Round 2 shortlisting begins
  const isLocked = await Team.exists({
    $or: [
      { paymentStatus: { $in: ['Pending', 'Submitted', 'Verified', 'Rejected'] } },
      { currentRound: { $gte: 2 } },
    ],
  });

  if (isLocked) {
    return sendError(
      res,
      'Cannot modify Round 2 fee after Round 2 shortlisting has begun. Fee is locked.',
      null,
      400
    );
  }

  const { round2Fee } = req.body;
  const feeNum = Number(round2Fee);

  if (isNaN(feeNum) || feeNum < 0 || feeNum > 50000) {
    return sendError(res, 'Valid Round 2 fee between ₹0 and ₹50,000 is required.', null, 400);
  }

  let settings = await HackathonSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await HackathonSettings.create({ key: 'default' });
  }

  settings.round2Fee = feeNum;
  await settings.save();

  return sendSuccess(res, `Round 2 common payment fee updated to ₹${feeNum}.`, {
    round2Fee: settings.round2Fee,
    isLocked: false,
  });
});

/**
 * @desc    Get configured common Round 2 payment amount and lock status
 * @route   GET /api/settings/round2-fee
 * @access  Auth (Admin, Student)
 */
const getRound2Fee = asyncHandler(async (req, res) => {
  const isLocked = await Team.exists({
    $or: [
      { paymentStatus: { $in: ['Pending', 'Submitted', 'Verified', 'Rejected'] } },
      { currentRound: { $gte: 2 } },
    ],
  });

  const settings = await HackathonSettings.findOne({ key: 'default' });
  const round2Fee = settings?.round2Fee ?? 500;

  return sendSuccess(res, 'Round 2 fee retrieved.', {
    round2Fee,
    isLocked: !!isLocked,
  });
});

/**
 * @desc    Configure common Round 3 registration fee for all teams selected for Round 3
 * @route   PUT /api/settings/round3-fee
 * @access  Auth (Admin)
 */
const updateRound3Fee = asyncHandler(async (req, res) => {
  // Lock the Round 3 fee once Round 3 shortlisting begins
  const isLocked = await Team.exists({
    $or: [
      { round3PaymentStatus: { $in: ['Pending', 'Submitted', 'Verified', 'Rejected'] } },
      { currentRound: { $gte: 3 } },
      { status: 'Finalist' },
    ],
  });

  if (isLocked) {
    return sendError(
      res,
      'Cannot modify Round 3 fee after Round 3 shortlisting has begun. Fee is locked.',
      null,
      400
    );
  }

  const { round3Fee } = req.body;
  const feeNum = Number(round3Fee);

  if (isNaN(feeNum) || feeNum < 0 || feeNum > 50000) {
    return sendError(res, 'Valid Round 3 fee between ₹0 and ₹50,000 is required.', null, 400);
  }

  let settings = await HackathonSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await HackathonSettings.create({ key: 'default' });
  }

  settings.round3Fee = feeNum;
  await settings.save();

  return sendSuccess(res, `Round 3 common payment fee updated to ₹${feeNum}.`, {
    round3Fee: settings.round3Fee,
    isLocked: false,
  });
});

/**
 * @desc    Get configured common Round 3 payment amount and lock status
 * @route   GET /api/settings/round3-fee
 * @access  Auth (Admin, Student)
 */
const getRound3Fee = asyncHandler(async (req, res) => {
  const isLocked = await Team.exists({
    $or: [
      { round3PaymentStatus: { $in: ['Pending', 'Submitted', 'Verified', 'Rejected'] } },
      { currentRound: { $gte: 3 } },
      { status: 'Finalist' },
    ],
  });

  const settings = await HackathonSettings.findOne({ key: 'default' });
  const round3Fee = settings?.round3Fee ?? 1000;

  return sendSuccess(res, 'Round 3 fee retrieved.', {
    round3Fee,
    isLocked: !!isLocked,
  });
});

/**
 * @desc    Upload official hackathon guidelines PDF
 * @route   POST /api/settings/guidelines
 * @access  Auth (Admin)
 */
const uploadGuidelinesPdf = asyncHandler(async (req, res) => {
  if (!req.file) {
    return sendError(res, 'Guidelines PDF file is required.', null, 400);
  }

  const isValidPdf = await verifyPdfMagicBytes(req.file.path);
  if (!isValidPdf) {
    await fs.promises.unlink(req.file.path).catch(() => {});
    return sendError(res, 'Invalid file format: File must be a valid PDF document with %PDF- header.', null, 400);
  }

  let settings = await HackathonSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await HackathonSettings.create({ key: 'default' });
  }

  const oldFilename = settings.guidelinesPdfPath;

  settings.guidelinesPdfPath = req.file.filename;
  settings.guidelinesPdfOriginalName = req.file.originalname;
  settings.guidelinesPdfUploadedAt = new Date();
  settings.guidelinesPdfFileSize = req.file.size;
  await settings.save();

  // Safely delete previous custom guidelines PDF
  if (oldFilename && oldFilename !== req.file.filename) {
    const oldPath = path.join(UPLOAD_GUIDELINES_DIR, oldFilename);
    if (fs.existsSync(oldPath)) {
      await fs.promises.unlink(oldPath).catch(() => {});
    }
  }

  return sendSuccess(res, 'Guidelines PDF uploaded and activated successfully.', {
    hasCustomGuidelines: true,
    originalName: settings.guidelinesPdfOriginalName,
    fileSize: settings.guidelinesPdfFileSize,
    uploadedAt: settings.guidelinesPdfUploadedAt,
  });
});

/**
 * @desc    Revert custom guidelines PDF to dynamic auto-generated PDF
 * @route   DELETE /api/settings/guidelines
 * @access  Auth (Admin)
 */
const deleteCustomGuidelinesPdf = asyncHandler(async (req, res) => {
  let settings = await HackathonSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await HackathonSettings.create({ key: 'default' });
  }

  if (settings.guidelinesPdfPath) {
    const filePath = path.join(UPLOAD_GUIDELINES_DIR, settings.guidelinesPdfPath);
    if (fs.existsSync(filePath)) {
      await fs.promises.unlink(filePath).catch(() => {});
    }
  }

  settings.guidelinesPdfPath = null;
  settings.guidelinesPdfOriginalName = null;
  settings.guidelinesPdfUploadedAt = null;
  settings.guidelinesPdfFileSize = null;
  await settings.save();

  return sendSuccess(res, 'Custom guidelines removed. Reverted to dynamic auto-generated guidelines.', {
    hasCustomGuidelines: false,
  });
});

/**
 * @desc    Download official hackathon guidelines PDF (Public)
 *          Serves uploaded custom PDF if valid, or falls back to dynamic generator.
 * @route   GET /api/settings/guidelines/download
 * @access  Public
 */
const downloadGuidelinesPdf = asyncHandler(async (req, res) => {
  const settings = await HackathonSettings.findOne({ key: 'default' });

  // 1. If custom PDF is set, check disk presence and magic bytes
  if (settings && settings.guidelinesPdfPath) {
    try {
      const resolvedPath = resolveContainedFilePath(UPLOAD_GUIDELINES_DIR, settings.guidelinesPdfPath);
      await fs.promises.access(resolvedPath, fs.constants.R_OK);

      const isValid = await verifyPdfMagicBytes(resolvedPath);
      if (isValid) {
        const downloadName = sanitizeDownloadFilename(
          settings.guidelinesPdfOriginalName || 'INNOVATHON_2026_Guidelines.pdf',
          'INNOVATHON_2026_Guidelines.pdf'
        );
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
        const stream = fs.createReadStream(resolvedPath);
        return stream.pipe(res);
      }
      console.warn('[Guidelines] Custom file corrupted or invalid magic bytes. Falling back to dynamic PDF.');
    } catch (err) {
      console.warn('[Guidelines] Custom file missing on disk. Falling back to dynamic PDF:', err?.message);
    }
  }

  // 2. Fallback: generate dynamic Guidelines PDF from live settings
  await exportService.generateDynamicGuidelinesPdf(res, settings || {});
});

/**
 * @desc    Update submission instructions and payment rules
 * @route   PUT /api/settings/guidelines/rules
 * @access  Auth (Admin)
 */
const updateGuidelinesRules = asyncHandler(async (req, res) => {
  const { submissionInstructions, paymentRules } = req.body;

  let settings = await HackathonSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await HackathonSettings.create({ key: 'default' });
  }

  if (submissionInstructions && typeof submissionInstructions === 'object') {
    settings.submissionInstructions = {
      round1: submissionInstructions.round1 !== undefined ? String(submissionInstructions.round1).trim() : settings.submissionInstructions?.round1,
      round2: submissionInstructions.round2 !== undefined ? String(submissionInstructions.round2).trim() : settings.submissionInstructions?.round2,
      round3: submissionInstructions.round3 !== undefined ? String(submissionInstructions.round3).trim() : settings.submissionInstructions?.round3,
    };
  }

  if (Array.isArray(paymentRules)) {
    settings.paymentRules = paymentRules.map((r) => String(r).trim()).filter(Boolean);
  }

  await settings.save();

  return sendSuccess(res, 'Guidelines rules updated successfully.', {
    submissionInstructions: settings.submissionInstructions,
    paymentRules: settings.paymentRules,
  });
});

module.exports = {
  getPublicSettings,
  uploadPaymentQr,
  streamPaymentQr,
  updateRound3Venue,
  getRound3Venue,
  updateRound2Fee,
  getRound2Fee,
  updateRound3Fee,
  getRound3Fee,
  uploadGuidelinesPdf,
  deleteCustomGuidelinesPdf,
  downloadGuidelinesPdf,
  updateGuidelinesRules,
};
