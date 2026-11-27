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
const cloudinary = require('../config/cloudinary');
const Team = require('../models/Team');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const {
  verifyImageMagicBytes,
  verifyPdfMagicBytes,
  resolveContainedFilePath,
  sanitizeDownloadFilename,
} = require('../utils/fileSecurity');
const {
  UPLOAD_QR_DIR,
  UPLOAD_GUIDELINES_DIR,
} = require('../middleware/uploadMiddleware');
const exportService = require('../services/exportService');

const FALLBACK_DOMAINS = [
  {
    name: 'Agentic AI',
    description:
      'Build intelligent systems, predictive models, autonomous agents, and multi-agent workflows that harness artificial intelligence, machine learning, and automation.',
    icon: '🤖',
    tracks: [
      'AI-powered career readiness and skill-gap analysis',
      'Intelligent document processing',
      'Customer-support ticket triage',
      'Regional-language digital assistants',
      'AI meeting notes and action tracking',
      'Customer review and sentiment insights',
      'AI-assisted code quality and learning review',
    ],
  },
  {
    name: 'Smart Campus and Education',
    description:
      'Transform collegiate learning, administrative efficiency, and campus life through modern digital platforms and student services.',
    icon: '🎓',
    tracks: [
      'Student skill passports and employability tracking',
      'Campus complaint and maintenance portals',
      'Placement preparation and mock interviews',
      'Laboratory and campus resource booking',
      'Project-team and mentor matching',
      'Personalised learning progress and study planning',
    ],
  },
  {
    name: 'Business and Industry 4.0',
    description:
      'Empower enterprises and small businesses with automated operations, operational intelligence, and financial workflows.',
    icon: '💼',
    tracks: [
      'Small-business operations platforms',
      'Inventory and demand forecasting',
      'Employee workload and task allocation',
      'Invoice reconciliation and payment follow-up',
      'Customer relationship and sales follow-up systems',
      'Business data analytics with natural-language insights',
    ],
  },
  {
    name: 'Social Impact and Sustainability',
    description:
      'Tackle societal challenges, environmental sustainability, civic engagement, and community wellbeing with technology.',
    icon: '🌱',
    tracks: [
      'Farmer-to-buyer produce marketplaces',
      'Waste collection and recycling coordination',
      'Accessible digital communication',
      'Community incident reporting and resource coordination',
      'Water usage monitoring and conservation',
      'Public grievance and civic issue tracking',
    ],
  },
];

// ── In-Memory Settings Cache (Fast Sub-millisecond reads) ─────────────────────
let cachedSettingsDoc = null;
let cachedSettingsTime = 0;
const SETTINGS_CACHE_TTL_MS = 30 * 1000; // 30s cache

async function getDefaultSettings() {
  if (cachedSettingsDoc && Date.now() - cachedSettingsTime < SETTINGS_CACHE_TTL_MS) {
    return cachedSettingsDoc;
  }
  const settings = await HackathonSettings.findOne({ key: 'default' });
  if (settings) {
    cachedSettingsDoc = settings;
    cachedSettingsTime = Date.now();
  }
  return settings;
}

function invalidateSettingsCache() {
  cachedSettingsDoc = null;
  cachedSettingsTime = 0;
}

/**
 * @desc    Fetch public event settings (domains, teamSize rules, etc.)
 * @route   GET /api/settings/public
 * @access  Public
 */
const getPublicSettings = asyncHandler(async (req, res) => {
  const settings = await getDefaultSettings();

  if (!settings) {
    return sendError(res, 'Hackathon settings not initialized.', null, 404);
  }

  return sendSuccess(res, 'Public settings retrieved.', {
    eventName: settings.eventName,
    tagline: settings.tagline,
    organizer: settings.organizer,
    aboutText: settings.aboutText,
    aboutObjectives: (settings.aboutObjectives || []).sort((a, b) => (a.order || 0) - (b.order || 0)),
    organizerDetails: settings.organizerDetails || {},
    teamSize: {
      min: settings.teamSize?.min || 3,
      max: settings.teamSize?.max || 5,
    },
    domains: (settings.domains && settings.domains.length > 0) ? settings.domains : FALLBACK_DOMAINS,
    rounds: settings.rounds || [],
    importantDates: settings.importantDates || [],
    teamRules: settings.teamRules || [],
    prizes: settings.prizes || [],
    guidelines: (settings.guidelines || [])
      .filter((g) => g.isPublished !== false)
      .sort((a, b) => (a.order || 0) - (b.order || 0)),
    faqs: (settings.faqs || [])
      .filter((f) => f.isPublished !== false)
      .sort((a, b) => (a.order || 0) - (b.order || 0)),
    contactInfo: {
      companyName: settings.contactInfo?.companyName || 'Craffix Web Technologies',
      address: settings.contactInfo?.address || '',
      email: settings.contactInfo?.email || 'support@innovathon2026.com',
      phone: settings.contactInfo?.phone || '',
      supportHours: settings.contactInfo?.supportHours || 'Monday – Saturday: 9:00 AM – 6:00 PM IST',
      mapEmbedUrl: settings.contactInfo?.mapEmbedUrl || '',
      organizers: (settings.contactInfo?.organizers || []).sort((a, b) => (a.order || 0) - (b.order || 0)),
      socialLinks: settings.contactInfo?.socialLinks || [],
    },
    countdownTarget: settings.countdownTarget || {
      title: 'Hackathon Grand Launch',
      targetDate: null,
      isEnabled: true,
      fallbackMessage: 'Registrations Open',
    },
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
    round2Fee: settings.round2Fee ?? 1500,
    round3Fee: settings.round3Fee ?? 0,
    paymentInstructions:
      settings.paymentInstructions ||
      '1. Scan the official UPI QR code or copy the UPI ID.\n2. Complete a single one-time ₹1,500 registration payment for your team via any UPI app.\n3. Note down the 12-digit UPI Transaction ID / UTR number from the bank confirmation.\n4. Upload the payment receipt screenshot and submit proof for admin review.',
    eventSchedule: settings.eventSchedule || {
      round1Date: new Date('2026-12-09T00:00:00.000+05:30'),
      round2Date: new Date('2026-12-16T00:00:00.000+05:30'),
      round3Day1Date: new Date('2026-12-21T00:00:00.000+05:30'),
      round3Day2Date: new Date('2026-12-22T00:00:00.000+05:30'),
      round1Description: 'Online Abstract & Concept Paper Submission',
      round2Description: 'Online Prototype & Architecture Review (Shortlisted Teams)',
      round3Description: '24-Hour On-Campus Grand Finale Hackathon',
      round3ReportingInfo: 'Reporting Time: 08:30 AM IST. Sri Ramakrishna Institute of Technology, Coimbatore.',
    },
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

  let uploadedAsset = null;

  try {
    const isValidImage = await verifyImageMagicBytes(req.file.path);

    if (!isValidImage) {
      return sendError(
        res,
        'Invalid file format: QR code must be a valid PNG, JPG, or WEBP image.',
        null,
        400
      );
    }

    // Upload QR image to Cloudinary.
    uploadedAsset = await cloudinary.uploader.upload(req.file.path, {
      folder: 'innovathon-2026/payment-qr',
      resource_type: 'image',
    });

    let settings = await HackathonSettings.findOne({ key: 'default' });

    if (!settings) {
      settings = await HackathonSettings.create({ key: 'default' });
    }

    const oldPublicId = settings.paymentQrPublicId;

    // Save Cloudinary URL and public ID in MongoDB.
    settings.paymentQrUrl = uploadedAsset.secure_url;
    settings.paymentQrPublicId = uploadedAsset.public_id;

    // Preserve existing UPI ID if not supplied.
    if (req.body.upiId !== undefined) {
      settings.upiId = String(req.body.upiId).trim();
    }

    // Preserve existing payment instructions if not supplied.
    if (req.body.paymentInstructions !== undefined) {
      settings.paymentInstructions = String(
        req.body.paymentInstructions
      ).trim();
    }

    try {
      await settings.save();
    } catch (error) {
      // Remove newly uploaded Cloudinary image if database save fails.
      await cloudinary.uploader
        .destroy(uploadedAsset.public_id)
        .catch(() => { });

      throw error;
    }

    invalidateSettingsCache();

    // Delete the previous Cloudinary image only after successful DB save.
    if (oldPublicId && oldPublicId !== uploadedAsset.public_id) {
      await cloudinary.uploader
        .destroy(oldPublicId)
        .catch((error) => {
          console.error(
            '[Payment QR] Previous Cloudinary image cleanup failed:',
            error.message
          );
        });
    }

    return sendSuccess(res, 'UPI QR code uploaded successfully.', {
      qrUrl: settings.paymentQrUrl,
      upiId: settings.upiId,
      paymentInstructions: settings.paymentInstructions,
      hasQr: true,
    });
  } finally {
    // Remove temporary file from the backend after Cloudinary upload.
    await fs.promises.unlink(req.file.path).catch(() => { });
  }
});

/**
 * @desc    Retrieve UPI QR image with access authorization
 * @route   GET /api/settings/payment-qr
 * @access  Auth (Admin, or Student belonging to a shortlisted team)
 */
const streamPaymentQr = asyncHandler(async (req, res) => {
  const userRole = req.userRole || req.user?.role;

  // Authorization must happen before returning the Cloudinary URL.
  if (userRole !== 'admin' && userRole !== 'student') {
    return sendError(res, 'Access denied.', null, 403);
  }

  const settings = await HackathonSettings.findOne({ key: 'default' });

  if (!settings) {
    return sendError(
      res,
      'UPI QR code has not been uploaded by the administrator.',
      null,
      404
    );
  }

  // Preferred method: redirect to the permanent Cloudinary image.
  if (settings.paymentQrUrl) {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.redirect(302, settings.paymentQrUrl);
  }

  // Legacy fallback: serve the QR image from the local upload folder.
  let qrFilename = settings.paymentQrPath;
  let resolvedPath = null;

  if (qrFilename) {
    try {
      const candidate = resolveContainedFilePath(
        UPLOAD_QR_DIR,
        qrFilename
      );

      await fs.promises.access(candidate, fs.constants.R_OK);
      resolvedPath = candidate;
    } catch {
      resolvedPath = null;
    }
  }

  if (!resolvedPath) {
    try {
      const files = await fs.promises.readdir(UPLOAD_QR_DIR);
      const qrFiles = files.filter((f) => /^qr-.*\.(png|jpe?g|webp)$/i.test(f));
      if (qrFiles.length > 0) {
        // Pick the latest file
        qrFiles.sort((a, b) => {
          const statA = fs.statSync(path.join(UPLOAD_QR_DIR, a));
          const statB = fs.statSync(path.join(UPLOAD_QR_DIR, b));
          return statB.mtimeMs - statA.mtimeMs;
        });
        qrFilename = qrFiles[0];
        resolvedPath = path.join(UPLOAD_QR_DIR, qrFilename);
        // Self-heal settings record in database
        if (settings) {
          settings.paymentQrPath = qrFilename;
          await settings.save().catch(() => {});
        }
      }
    } catch {
      resolvedPath = null;
    }
  }

  if (!resolvedPath) {
    return sendError(res, 'UPI QR code has not been uploaded by the administrator.', null, 404);
  }

  const userRole = req.userRole || req.user?.role;
  if (userRole !== 'admin' && userRole !== 'student') {
    return sendError(res, 'Access denied.', null, 403);
  }

  const ext = path.extname(qrFilename).toLowerCase();
  const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  const downloadName = sanitizeDownloadFilename(qrFilename, 'upi-qr.png');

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
  const name = (req.body.name || req.body.venue || '').trim();
  const address = (req.body.address || '').trim();
  const reportingTime = (req.body.reportingTime || '').trim();
  const date = req.body.date ? new Date(req.body.date) : new Date();
  const instructions = (req.body.instructions || '').trim();

  let settings = await HackathonSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await HackathonSettings.create({ key: 'default' });
  }

  settings.round3Venue = {
    name,
    address,
    reportingTime,
    date,
    instructions,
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
  const settings = (await getDefaultSettings()) || (await HackathonSettings.findOne({ key: 'default' }));
  const user = req.user;
  const userRole = req.userRole || user?.role;

  if (userRole === 'admin') {
    return sendSuccess(res, 'Round 3 venue logistics retrieved.', {
      round3Venue: settings?.round3Venue || null,
    });
  }

  if (!settings || !settings.round3Venue) {
    return sendError(res, 'Round 3 venue details have not been published yet.', null, 404);
  }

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

  return sendSuccess(res, `Round 2 common payment fee updated to ₹${feeNum}. This fee applies to future shortlists. Previously shortlisted teams retain their fee snapshots.`, {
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
  const settings = await HackathonSettings.findOne({ key: 'default' });
  const round2Fee = settings?.round2Fee ?? 1500;

  return sendSuccess(res, 'Round 2 fee retrieved.', {
    round2Fee,
    isLocked: false,
  });
});

/**
 * @desc    Configure common Round 3 registration fee for all teams selected for Round 3
 * @route   PUT /api/settings/round3-fee
 * @access  Auth (Admin)
 */
const updateRound3Fee = asyncHandler(async (req, res) => {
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

  return sendSuccess(res, `Round 3 common payment fee updated to ₹${feeNum}. This fee applies to future round advancements. Previously advanced teams retain their fee snapshots.`, {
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
  const settings = await HackathonSettings.findOne({ key: 'default' });
  const round3Fee = settings?.round3Fee ?? 0;

  return sendSuccess(res, 'Round 3 fee retrieved.', {
    round3Fee,
    isLocked: false,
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
    await fs.promises.unlink(req.file.path).catch(() => { });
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
      await fs.promises.unlink(oldPath).catch(() => { });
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
      await fs.promises.unlink(filePath).catch(() => { });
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

/**
 * @desc    Fetch complete settings document for Admin management
 * @route   GET /api/settings/admin
 * @access  Auth (Admin)
 */
const getAdminSettings = asyncHandler(async (req, res) => {
  let settings = await HackathonSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await HackathonSettings.create({ key: 'default' });
  }

  return sendSuccess(res, 'Admin settings retrieved.', settings);
});

/**
 * @desc    Update public content fields (Branding, About, Objectives, Domains, Contact)
 *          Uses field-specific updates to protect unrelated settings (fees, PDF, venue).
 * @route   PUT /api/settings/content
 * @access  Auth (Admin)
 */
const updateSettingsContent = asyncHandler(async (req, res) => {
  let settings = await HackathonSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await HackathonSettings.create({ key: 'default' });
  }

  const {
    eventName,
    tagline,
    organizer,
    aboutText,
    aboutObjectives,
    organizerDetails,
    domains,
    contactInfo,
    importantDates,
    prizes,
    teamRules,
  } = req.body;

  // Field-specific updates: only update fields explicitly passed
  if (eventName !== undefined) settings.eventName = String(eventName).trim();
  if (tagline !== undefined) settings.tagline = String(tagline).trim();
  if (organizer !== undefined) settings.organizer = String(organizer).trim();
  if (aboutText !== undefined) settings.aboutText = String(aboutText).trim();

  if (Array.isArray(aboutObjectives)) {
    settings.aboutObjectives = aboutObjectives
      .map((item, idx) => ({
        title: String(item.title || '').trim(),
        description: String(item.description || '').trim(),
        icon: item.icon ? String(item.icon).trim() : 'Target',
        order: typeof item.order === 'number' ? item.order : idx,
      }))
      .filter((item) => item.title && item.description);
  }

  if (organizerDetails && typeof organizerDetails === 'object') {
    settings.organizerDetails = {
      collegeName: organizerDetails.collegeName !== undefined ? String(organizerDetails.collegeName).trim() : settings.organizerDetails?.collegeName,
      department: organizerDetails.department !== undefined ? String(organizerDetails.department).trim() : settings.organizerDetails?.department,
      partnerCompany: organizerDetails.partnerCompany !== undefined ? String(organizerDetails.partnerCompany).trim() : settings.organizerDetails?.partnerCompany,
      collaborationSummary: organizerDetails.collaborationSummary !== undefined ? String(organizerDetails.collaborationSummary).trim() : settings.organizerDetails?.collaborationSummary,
      brochureUrl: organizerDetails.brochureUrl !== undefined ? String(organizerDetails.brochureUrl).trim() : settings.organizerDetails?.brochureUrl,
    };
  }

  if (Array.isArray(domains)) {
    settings.domains = domains
      .map((d) => ({
        name: String(d.name || '').trim(),
        description: String(d.description || '').trim(),
        icon: d.icon ? String(d.icon).trim() : '',
      }))
      .filter((d) => d.name);
  }

  if (contactInfo && typeof contactInfo === 'object') {
    if (contactInfo.mapEmbedUrl) {
      const url = String(contactInfo.mapEmbedUrl).trim();
      if (url && !/^https:\/\/www\.google\.com\/maps\/embed/i.test(url)) {
        return sendError(res, 'Google Maps embed URL must start with https://www.google.com/maps/embed', null, 400);
      }
    }

    settings.contactInfo = {
      companyName: contactInfo.companyName !== undefined ? String(contactInfo.companyName).trim() : settings.contactInfo?.companyName,
      address: contactInfo.address !== undefined ? String(contactInfo.address).trim() : settings.contactInfo?.address,
      email: contactInfo.email !== undefined ? String(contactInfo.email).trim() : settings.contactInfo?.email,
      phone: contactInfo.phone !== undefined ? String(contactInfo.phone).trim() : settings.contactInfo?.phone,
      supportHours: contactInfo.supportHours !== undefined ? String(contactInfo.supportHours).trim() : settings.contactInfo?.supportHours,
      mapEmbedUrl: contactInfo.mapEmbedUrl !== undefined ? String(contactInfo.mapEmbedUrl).trim() : settings.contactInfo?.mapEmbedUrl,
      organizers: Array.isArray(contactInfo.organizers)
        ? contactInfo.organizers
          .map((org, idx) => ({
            name: String(org.name || '').trim(),
            role: String(org.role || '').trim(),
            email: org.email ? String(org.email).trim().toLowerCase() : '',
            phone: org.phone ? String(org.phone).trim() : '',
            order: typeof org.order === 'number' ? org.order : idx,
          }))
          .filter((org) => org.name && org.role)
        : settings.contactInfo?.organizers || [],
      socialLinks: Array.isArray(contactInfo.socialLinks)
        ? contactInfo.socialLinks.map((s) => ({
          platform: String(s.platform || '').trim(),
          url: String(s.url || '').trim(),
        })).filter((s) => s.platform && s.url)
        : settings.contactInfo?.socialLinks || [],
    };
  }

  if (Array.isArray(importantDates)) {
    settings.importantDates = importantDates
      .map((d) => ({
        label: String(d.label || '').trim(),
        date: d.date ? new Date(d.date) : null,
      }))
      .filter((d) => d.label && d.date);
  }

  if (Array.isArray(prizes)) {
    settings.prizes = prizes
      .map((p) => ({
        position: String(p.position || '').trim(),
        reward: String(p.reward || '').trim(),
      }))
      .filter((p) => p.position);
  }

  if (Array.isArray(teamRules)) {
    settings.teamRules = teamRules.map((r) => String(r).trim()).filter(Boolean);
  }

  await settings.save();

  return sendSuccess(res, 'Hackathon public content updated successfully.', {
    eventName: settings.eventName,
    tagline: settings.tagline,
    organizer: settings.organizer,
    aboutText: settings.aboutText,
    aboutObjectives: settings.aboutObjectives,
    organizerDetails: settings.organizerDetails,
    domains: settings.domains,
    contactInfo: settings.contactInfo,
    importantDates: settings.importantDates,
    prizes: settings.prizes,
    teamRules: settings.teamRules,
  });
});

/**
 * @desc    Update independent homepage countdown timer
 *          Field-specific update decoupled from submission cutoff deadlines.
 * @route   PUT /api/settings/countdown
 * @access  Auth (Admin)
 */
const updateCountdownTarget = asyncHandler(async (req, res) => {
  const { title, targetDate, isEnabled, fallbackMessage } = req.body;

  let settings = await HackathonSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await HackathonSettings.create({ key: 'default' });
  }

  settings.countdownTarget = {
    title: title !== undefined ? String(title).trim() : settings.countdownTarget?.title || 'Hackathon Grand Launch',
    targetDate: targetDate ? new Date(targetDate) : null,
    isEnabled: isEnabled !== undefined ? Boolean(isEnabled) : true,
    fallbackMessage: fallbackMessage !== undefined ? String(fallbackMessage).trim() : settings.countdownTarget?.fallbackMessage || 'Registrations Open',
  };

  await settings.save();

  return sendSuccess(res, 'Countdown target updated successfully.', {
    countdownTarget: settings.countdownTarget,
  });
});

/**
 * @desc    Update guidelines list items with CRUD and reordering
 * @route   PUT /api/settings/guidelines-items
 * @access  Auth (Admin)
 */
const updateGuidelinesItems = asyncHandler(async (req, res) => {
  const { guidelines } = req.body;

  if (!Array.isArray(guidelines)) {
    return sendError(res, 'Guidelines must be an array of guideline items.', null, 400);
  }

  let settings = await HackathonSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await HackathonSettings.create({ key: 'default' });
  }

  settings.guidelines = guidelines
    .map((g, idx) => ({
      title: String(g.title || '').trim(),
      content: String(g.content || '').trim(),
      category: ['General', 'Eligibility', 'Submission', 'Evaluation', 'Code of Conduct'].includes(g.category)
        ? g.category
        : 'General',
      order: typeof g.order === 'number' ? g.order : idx,
      isPublished: g.isPublished !== undefined ? Boolean(g.isPublished) : true,
    }))
    .filter((g) => g.title && g.content)
    .sort((a, b) => a.order - b.order)
    .map((g, idx) => ({ ...g, order: idx }));

  await settings.save();

  return sendSuccess(res, 'Guidelines list updated successfully.', {
    guidelines: settings.guidelines,
  });
});

/**
 * @desc    Update FAQs list items with CRUD and reordering
 * @route   PUT /api/settings/faqs
 * @access  Auth (Admin)
 */
const updateFaqs = asyncHandler(async (req, res) => {
  const { faqs } = req.body;

  if (!Array.isArray(faqs)) {
    return sendError(res, 'FAQs must be an array of FAQ items.', null, 400);
  }

  let settings = await HackathonSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await HackathonSettings.create({ key: 'default' });
  }

  settings.faqs = faqs
    .map((f, idx) => ({
      question: String(f.question || '').trim(),
      answer: String(f.answer || '').trim(),
      category: ['General', 'Registration', 'Eligibility', 'Submissions', 'Payments & Rounds', 'Logistics'].includes(f.category)
        ? f.category
        : 'General',
      order: typeof f.order === 'number' ? f.order : idx,
      isPublished: f.isPublished !== undefined ? Boolean(f.isPublished) : true,
    }))
    .filter((f) => f.question && f.answer)
    .sort((a, b) => a.order - b.order)
    .map((f, idx) => ({ ...f, order: idx }));

  await settings.save();

  return sendSuccess(res, 'FAQs list updated successfully.', {
    faqs: settings.faqs,
  });
});

/**
 * @desc    Update admin payment configuration (UPI ID, payment instructions) without file upload
 * @route   PUT /api/settings/payment-config
 * @access  Auth (Admin)
 */
const updatePaymentConfig = asyncHandler(async (req, res) => {
  const { upiId, paymentInstructions } = req.body;

  let settings = await HackathonSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await HackathonSettings.create({ key: 'default' });
  }

  if (upiId !== undefined) {
    settings.upiId = upiId.trim();
  }
  if (paymentInstructions !== undefined) {
    settings.paymentInstructions = paymentInstructions.trim();
  }

  await settings.save();
  invalidateSettingsCache();

  return sendSuccess(
    res,
    'Payment configuration updated successfully.',
    {
      upiId: settings.upiId,
      paymentInstructions: settings.paymentInstructions,
      hasQr: !!(
        settings.paymentQrUrl ||
        settings.paymentQrPath
      ),
    }
  );
});

/**
 * @desc    Get configured event schedule (Single Source of Truth)
 * @route   GET /api/settings/schedule
 * @access  Public / Participant
 */
const getEventSchedule = asyncHandler(async (req, res) => {
  let settings = await getDefaultSettings();
  if (!settings) {
    settings = await HackathonSettings.findOne({ key: 'default' });
    if (!settings) {
      settings = await HackathonSettings.create({ key: 'default' });
    }
  }

  const defaultSchedule = {
    round1StartDate: new Date('2026-11-01T09:00:00.000+05:30'),
    round1EndDate: new Date('2026-12-09T18:00:00.000+05:30'),
    round1Date: new Date('2026-12-09T18:00:00.000+05:30'),
    round1Description: 'Online Abstract & Concept Paper Submission',
    round2StartDate: new Date('2026-12-10T09:00:00.000+05:30'),
    round2EndDate: new Date('2026-12-16T18:00:00.000+05:30'),
    round2Date: new Date('2026-12-16T18:00:00.000+05:30'),
    round2Description: 'Online Prototype & Architecture Review (Shortlisted Teams)',
    round3Day1Date: new Date('2026-12-21T08:30:00.000+05:30'),
    round3Day2Date: new Date('2026-12-22T17:00:00.000+05:30'),
    round3ReportingTime: '08:30 AM IST',
    round3Description: '24-Hour On-Campus Grand Finale Hackathon',
    round3ReportingInfo: 'Reporting Time: 08:30 AM IST. Sri Ramakrishna Institute of Technology, Coimbatore.',
  };

  const schedule = settings.eventSchedule || defaultSchedule;

  const now = Date.now();
  const calculateWindowStatus = (start, end) => {
    const startTime = start ? new Date(start).getTime() : 0;
    const endTime = end ? new Date(end).getTime() : Infinity;

    if (now < startTime) {
      return {
        status: 'NOT_STARTED',
        label: 'Submission Not Started',
        opensInMs: Math.max(0, startTime - now),
        closesInMs: Math.max(0, endTime - now),
      };
    }
    if (now > endTime) {
      return {
        status: 'CLOSED',
        label: 'Submission Closed',
        opensInMs: 0,
        closesInMs: 0,
      };
    }
    return {
      status: 'OPEN',
      label: 'Submission Open',
      opensInMs: 0,
      closesInMs: Math.max(0, endTime - now),
    };
  };

  const round1Status = calculateWindowStatus(
    schedule.round1StartDate,
    schedule.round1EndDate || schedule.round1Date
  );
  const round2Status = calculateWindowStatus(
    schedule.round2StartDate,
    schedule.round2EndDate || schedule.round2Date
  );

  return sendSuccess(res, 'Event schedule retrieved successfully.', {
    eventSchedule: schedule,
    round1Status,
    round2Status,
    importantDates: settings.importantDates || [],
  });
});

/**
 * @desc    Update admin-controlled event schedule (Asia/Kolkata timezone enforced)
 * @route   PUT /api/settings/schedule
 * @access  Auth (Admin)
 */
const updateEventSchedule = asyncHandler(async (req, res) => {
  const {
    round1StartDate,
    round1EndDate,
    round1Date,
    round2StartDate,
    round2EndDate,
    round2Date,
    round3Day1Date,
    round3Day2Date,
    round3ReportingTime,
    round1Description,
    round2Description,
    round3Description,
    round3ReportingInfo,
  } = req.body;

  let settings = await HackathonSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await HackathonSettings.create({ key: 'default' });
  }

  if (!settings.eventSchedule) {
    settings.eventSchedule = {};
  }

  const parseKolkataDate = (val, fieldName) => {
    if (!val) return undefined;
    const parsed = new Date(val);
    if (isNaN(parsed.getTime())) {
      const err = new Error(`Invalid date format for ${fieldName}.`);
      err.statusCode = 400;
      throw err;
    }
    return parsed;
  };

  // 1. Parse and apply Round 1 fields
  if (round1StartDate !== undefined) settings.eventSchedule.round1StartDate = parseKolkataDate(round1StartDate, 'Round 1 Start Date & Time');
  if (round1EndDate !== undefined) {
    settings.eventSchedule.round1EndDate = parseKolkataDate(round1EndDate, 'Round 1 End Date & Time');
    settings.eventSchedule.round1Date = settings.eventSchedule.round1EndDate; // Alias mirror
  } else if (round1Date !== undefined) {
    settings.eventSchedule.round1Date = parseKolkataDate(round1Date, 'Round 1 Date');
    settings.eventSchedule.round1EndDate = settings.eventSchedule.round1Date;
  }

  // 2. Parse and apply Round 2 fields
  if (round2StartDate !== undefined) settings.eventSchedule.round2StartDate = parseKolkataDate(round2StartDate, 'Round 2 Start Date & Time');
  if (round2EndDate !== undefined) {
    settings.eventSchedule.round2EndDate = parseKolkataDate(round2EndDate, 'Round 2 End Date & Time');
    settings.eventSchedule.round2Date = settings.eventSchedule.round2EndDate; // Alias mirror
  } else if (round2Date !== undefined) {
    settings.eventSchedule.round2Date = parseKolkataDate(round2Date, 'Round 2 Date');
    settings.eventSchedule.round2EndDate = settings.eventSchedule.round2Date;
  }

  // 3. Parse and apply Round 3 fields
  if (round3Day1Date !== undefined) settings.eventSchedule.round3Day1Date = parseKolkataDate(round3Day1Date, 'Round 3 Day 1 Date');
  if (round3Day2Date !== undefined) settings.eventSchedule.round3Day2Date = parseKolkataDate(round3Day2Date, 'Round 3 Day 2 Date');
  if (round3ReportingTime !== undefined) settings.eventSchedule.round3ReportingTime = String(round3ReportingTime).trim();

  // 4. Descriptions & notes
  if (round1Description !== undefined) settings.eventSchedule.round1Description = String(round1Description).trim();
  if (round2Description !== undefined) settings.eventSchedule.round2Description = String(round2Description).trim();
  if (round3Description !== undefined) settings.eventSchedule.round3Description = String(round3Description).trim();
  if (round3ReportingInfo !== undefined) settings.eventSchedule.round3ReportingInfo = String(round3ReportingInfo).trim();

  // 5. Validation: End Date must be later than Start Date
  const r1Start = settings.eventSchedule.round1StartDate;
  const r1End = settings.eventSchedule.round1EndDate || settings.eventSchedule.round1Date;
  if (r1Start && r1End && new Date(r1End).getTime() <= new Date(r1Start).getTime()) {
    return sendError(res, 'Round 1 Submission End Date & Time must be later than Start Date & Time.', null, 400);
  }

  const r2Start = settings.eventSchedule.round2StartDate;
  const r2End = settings.eventSchedule.round2EndDate || settings.eventSchedule.round2Date;
  if (r2Start && r2End && new Date(r2End).getTime() <= new Date(r2Start).getTime()) {
    return sendError(res, 'Round 2 Submission End Date & Time must be later than Start Date & Time.', null, 400);
  }

  const r3Day1 = settings.eventSchedule.round3Day1Date;
  const r3Day2 = settings.eventSchedule.round3Day2Date;
  if (r3Day1 && r3Day2 && new Date(r3Day2).getTime() < new Date(r3Day1).getTime()) {
    return sendError(res, 'Round 3 Day 2 Event Date must be on or after Day 1 Event Date.', null, 400);
  }

  // Keep importantDates synchronized across the application
  settings.importantDates = [
    { label: 'Round 1: Abstract Submission', date: r1End || r1Start },
    { label: 'Round 2: Prototype Review', date: r2End || r2Start },
    { label: 'Round 3: Grand Finale (Day 1)', date: settings.eventSchedule.round3Day1Date },
    { label: 'Round 3: Grand Finale (Day 2)', date: settings.eventSchedule.round3Day2Date },
  ];

  // Also sync round deadlines and round3Venue date & reporting time
  if (r1End) settings.round1Deadline = r1End;
  if (r2End) settings.round2Deadline = r2End;
  if (settings.eventSchedule.round3Day1Date) {
    if (!settings.round3Venue) settings.round3Venue = {};
    settings.round3Venue.date = settings.eventSchedule.round3Day1Date;
    if (settings.eventSchedule.round3ReportingTime) {
      settings.round3Venue.reportingTime = settings.eventSchedule.round3ReportingTime;
    }
    if (settings.eventSchedule.round3ReportingInfo) {
      settings.round3Venue.instructions = settings.eventSchedule.round3ReportingInfo;
    }
  }

  await settings.save();

  return sendSuccess(res, 'Event schedule updated successfully.', {
    eventSchedule: settings.eventSchedule,
    importantDates: settings.importantDates,
  });
});

module.exports = {
  getPublicSettings,
  getAdminSettings,
  updateSettingsContent,
  updateCountdownTarget,
  updateGuidelinesItems,
  updateFaqs,
  uploadPaymentQr,
  streamPaymentQr,
  updatePaymentConfig,
  getEventSchedule,
  updateEventSchedule,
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
