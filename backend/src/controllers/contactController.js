/**
 * contactController.js — Public contact submissions and administrative management.
 * Guarantees message persistence even when email dispatch fails.
 */

'use strict';

const ContactMessage = require('../models/ContactMessage');
const HackathonSettings = require('../models/HackathonSettings');
const { sendMail } = require('../config/mailer');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { escapeRegex } = require('../middleware/sanitizeMiddleware');

/**
 * @desc    Submit public contact inquiry
 * @route   POST /api/contact
 * @access  Public (Rate-limited)
 */
const submitContactMessage = asyncHandler(async (req, res) => {
  const { name, email, subject, message } = req.body;

  // 1. Create and persist message in MongoDB first
  const contact = await ContactMessage.create({
    name: name.trim(),
    email: email.trim().toLowerCase(),
    subject: subject.trim(),
    message: message.trim(),
    status: 'New',
    emailSentToAdmin: false,
  });

  // 2. Attempt admin email alert in isolated try-catch (non-blocking)
  try {
    const settings = await HackathonSettings.findOne({ key: 'default' });
    const adminEmail = settings?.contactInfo?.email || process.env.ADMIN_EMAIL || 'admin@innovathon2026.com';

    const mailRes = await sendMail({
      to: adminEmail,
      subject: `[INNOVATHON 2026] New Contact Inquiry: ${contact.subject}`,
      html: `
        <div style="font-family: sans-serif; color: #1e293b; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; padding: 24px;">
          <h2 style="color: #4f46e5; margin-top: 0;">New Contact Inquiry</h2>
          <p>A new inquiry was submitted through the INNOVATHON 2026 public contact form.</p>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 16px 0;" />
          <p><strong>Sender Name:</strong> ${contact.name}</p>
          <p><strong>Email Address:</strong> <a href="mailto:${contact.email}">${contact.email}</a></p>
          <p><strong>Subject:</strong> ${contact.subject}</p>
          <p><strong>Message:</strong></p>
          <div style="background-color: #f8fafc; border-left: 4px solid #4f46e5; padding: 12px; margin: 12px 0; white-space: pre-wrap;">${contact.message}</div>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 16px 0;" />
          <p style="font-size: 12px; color: #64748b;">Received at ${contact.createdAt.toISOString()} via INNOVATHON 2026 Portal.</p>
        </div>
      `,
      text: `New Contact Inquiry from ${contact.name} (${contact.email}):\nSubject: ${contact.subject}\n\n${contact.message}`,
    });

    if (mailRes && mailRes.success) {
      contact.emailSentToAdmin = true;
      await contact.save();
    } else {
      console.warn('[ContactController] Admin email delivery unacknowledged:', mailRes?.error);
    }
  } catch (emailErr) {
    // Crucial requirement: Contact message is preserved even if email fails
    console.error('[ContactController] Admin email delivery failed (message still saved safely):', emailErr?.message);
  }

  return sendSuccess(
    res,
    'Thank you for reaching out! Your message has been received and our team will get back to you shortly.',
    {
      messageId: contact._id,
      emailSentToAdmin: contact.emailSentToAdmin,
    },
    201
  );
});

/**
 * @desc    List contact messages with search, filter, and pagination
 * @route   GET /api/contact
 * @access  Auth (Admin)
 */
const listContactMessages = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const { status, search } = req.query;
  const filter = {};

  if (status && status !== 'ALL') {
    filter.status = status;
  }

  if (search) {
    const term = escapeRegex(search.trim());
    filter.$or = [
      { name: { $regex: term, $options: 'i' } },
      { email: { $regex: term, $options: 'i' } },
      { subject: { $regex: term, $options: 'i' } },
      { message: { $regex: term, $options: 'i' } },
    ];
  }

  const [messages, total] = await Promise.all([
    ContactMessage.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ContactMessage.countDocuments(filter),
  ]);

  return sendSuccess(res, 'Contact messages retrieved.', {
    messages,
    pagination: {
      total,
      page,
      limit,
      pages: Math.ceil(total / limit) || 1,
    },
  });
});

/**
 * @desc    Update contact message status and internal admin notes
 * @route   PATCH /api/contact/:id
 * @access  Auth (Admin)
 */
const updateContactMessage = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, adminNotes } = req.body;

  const contact = await ContactMessage.findById(id);
  if (!contact) {
    return sendError(res, 'Contact message not found.', null, 404);
  }

  if (status !== undefined) {
    if (!['New', 'Read', 'Replied'].includes(status)) {
      return sendError(res, "Status must be 'New', 'Read', or 'Replied'.", null, 400);
    }
    contact.status = status;
  }

  if (adminNotes !== undefined) {
    contact.adminNotes = String(adminNotes).trim();
  }

  await contact.save();

  return sendSuccess(res, 'Contact message updated successfully.', contact);
});

module.exports = {
  submitContactMessage,
  listContactMessages,
  updateContactMessage,
};
