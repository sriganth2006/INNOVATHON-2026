/**
 * authController.js — Controller handling Student and Admin auth, OTP, profile, and password management.
 */

'use strict';

const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Mentor = require('../models/Mentor');
const Otp = require('../models/Otp');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { generateOtp, hashOtp, compareOtp } = require('../utils/otpHelper');
const { generateToken } = require('../utils/jwtHelper');
const { sendMail } = require('../config/mailer');

/**
 * @desc    Register a new student & dispatch 6-digit email OTP
 * @route   POST /api/auth/register
 * @access  Public
 */
const registerStudent = asyncHandler(async (req, res) => {
  const { fullName, email, mobile, college, department, year, password } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const existingUser = await User.findOne({ email: normalizedEmail });

  if (existingUser) {
    if (existingUser.isVerified) {
      return sendError(
        res,
        'An account with this email already exists. Please log in.',
        null,
        409
      );
    }

    existingUser.fullName = fullName;
    existingUser.mobile = mobile;
    existingUser.college = college;
    existingUser.department = department;
    existingUser.year = year;
    existingUser.passwordHash = await bcrypt.hash(password, 12);

    await existingUser.save();
  } else {
    const passwordHash = await bcrypt.hash(password, 12);

    await User.create({
      fullName,
      email: normalizedEmail,
      mobile,
      college,
      department,
      year,
      passwordHash,
      role: 'student',
      isVerified: false,
    });
  }

  await Otp.deleteMany({
    email: normalizedEmail,
    purpose: 'verify_email',
  });

  const rawOtp = generateOtp();
  const otpHash = await hashOtp(rawOtp);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await Otp.create({
    email: normalizedEmail,
    otpHash,
    purpose: 'verify_email',
    attempts: 0,
    lastSentAt: new Date(),
    expiresAt,
  });

  // Send verification email
  const emailResult = await sendMail({
    to: normalizedEmail,
    subject: 'INNOVATHON 2026 — Verify Your Email',
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px; background-color: #f8fafc; color: #1e293b;">
        <h2 style="color: #4f46e5;">Welcome to INNOVATHON 2026</h2>
        <p>Hi ${fullName},</p>
        <p>Thank you for registering. Use the 6-digit code below to verify your email address. It is valid for 10 minutes.</p>
        <div style="margin: 24px 0; padding: 16px; background-color: #e0e7ff; border-radius: 8px; font-size: 28px; font-weight: bold; letter-spacing: 6px; text-align: center; color: #3730a3;">
          ${rawOtp}
        </div>
        <p style="font-size: 13px; color: #64748b;">If you did not request this, please disregard this email.</p>
      </div>
    `,
    text: `Welcome to INNOVATHON 2026. Your email verification code is: ${rawOtp}. Valid for 10 minutes.`,
  });

  if (!emailResult.success) {
    return sendError(
      res,
      'Registration saved, but the verification email could not be sent. Please try again later.',
      null,
      503
    );
  }

  return sendSuccess(
    res,
    'Registration successful. Please enter the 6-digit OTP sent to your email to verify your account.',
    { email: normalizedEmail },
    201
  );
});

/**
 * @desc    Verify email registration OTP
 * @route   POST /api/auth/verify-otp
 * @access  Public
 */
const verifyOtp = asyncHandler(async (req, res) => {
  const { email, otp, purpose = 'verify_email' } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const otpRecord = await Otp.findOne({
    email: normalizedEmail,
    purpose,
  }).select('+otpHash');

  if (!otpRecord) {
    return sendError(
      res,
      'OTP has expired or is invalid. Please request a new code.',
      null,
      400
    );
  }

  if (otpRecord.attempts >= 5) {
    await Otp.deleteOne({ _id: otpRecord._id });

    return sendError(
      res,
      'Maximum failed attempts reached. This OTP has been invalidated. Please request a new one.',
      null,
      429
    );
  }

  const isValid = await compareOtp(otp, otpRecord.otpHash);

  if (!isValid) {
    otpRecord.attempts += 1;
    await otpRecord.save();

    const remaining = 5 - otpRecord.attempts;

    return sendError(
      res,
      `Invalid OTP code. ${remaining} attempt(s) remaining.`,
      null,
      400
    );
  }

  await Otp.deleteOne({ _id: otpRecord._id });

  if (purpose === 'verify_email') {
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return sendError(res, 'User record not found.', null, 404);
    }

    user.isVerified = true;
    await user.save();

    const token = generateToken({
      id: user._id,
      role: user.role,
    });

    return sendSuccess(
      res,
      'Email verified successfully. Welcome to INNOVATHON 2026!',
      {
        token,
        user: {
          id: user._id,
          fullName: user.fullName,
          email: user.email,
          role: user.role,
          isVerified: user.isVerified,
          college: user.college,
          department: user.department,
          year: user.year,
          team: user.team,
        },
      }
    );
  }

  return sendSuccess(
    res,
    'OTP verified successfully.',
    {
      email: normalizedEmail,
      verified: true,
    }
  );
});

/**
 * @desc    Resend OTP with 60-second cooldown
 * @route   POST /api/auth/resend-otp
 * @access  Public
 */
const resendOtp = asyncHandler(async (req, res) => {
  const { email, purpose } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const existingOtp = await Otp.findOne({
    email: normalizedEmail,
    purpose,
  });

  if (existingOtp && existingOtp.lastSentAt) {
    const elapsedSeconds = Math.floor(
      (Date.now() - existingOtp.lastSentAt.getTime()) / 1000
    );

    if (elapsedSeconds < 60) {
      const waitTime = 60 - elapsedSeconds;

      return sendError(
        res,
        `Please wait ${waitTime} second(s) before requesting another OTP.`,
        { retryAfter: waitTime },
        429
      );
    }
  }

  await Otp.deleteMany({
    email: normalizedEmail,
    purpose,
  });

  const rawOtp = generateOtp();
  const otpHash = await hashOtp(rawOtp);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await Otp.create({
    email: normalizedEmail,
    otpHash,
    purpose,
    attempts: 0,
    lastSentAt: new Date(),
    expiresAt,
  });

  const subject =
    purpose === 'verify_email'
      ? 'INNOVATHON 2026 — New Email Verification Code'
      : 'INNOVATHON 2026 — Password Reset Code';

  const emailResult = await sendMail({
    to: normalizedEmail,
    subject,
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px; background-color: #f8fafc; color: #1e293b;">
        <h2 style="color: #4f46e5;">INNOVATHON 2026 Security Code</h2>
        <p>Your requested 6-digit code is below. It expires in 10 minutes.</p>
        <div style="margin: 24px 0; padding: 16px; background-color: #e0e7ff; border-radius: 8px; font-size: 28px; font-weight: bold; letter-spacing: 6px; text-align: center; color: #3730a3;">
          ${rawOtp}
        </div>
        <p style="font-size: 13px; color: #64748b;">If you did not request this code, no action is needed.</p>
      </div>
    `,
    text: `Your INNOVATHON 2026 code is: ${rawOtp}. Valid for 10 minutes.`,
  });

  if (!emailResult.success) {
    return sendError(
      res,
      'The email could not be sent. Please try again later.',
      null,
      503
    );
  }

  return sendSuccess(
    res,
    'A fresh 6-digit code has been sent to your email.'
  );
});

/**
 * @desc    Login for Student and Admin
 * @route   POST /api/auth/login
 * @access  Public
 */
const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const user = await User.findOne({
    email: normalizedEmail,
  }).select('+passwordHash');

  if (!user) {
    return sendError(res, 'Invalid email or password.', null, 401);
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);

  if (!isMatch) {
    return sendError(res, 'Invalid email or password.', null, 401);
  }

  if (user.role === 'student' && !user.isVerified) {
    return sendError(
      res,
      'Your account is not verified. Please verify your email with the OTP sent during registration.',
      {
        requiresVerification: true,
        email: user.email,
      },
      403
    );
  }

  const token = generateToken({
    id: user._id,
    role: user.role,
  });

  return sendSuccess(res, 'Login successful.', {
    token,
    user: {
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      isVerified: user.isVerified,
      college: user.college,
      department: user.department,
      year: user.year,
      team: user.team,
    },
  });
});

/**
 * @desc    Decommissioned Mentor Login
 * @route   POST /api/auth/mentor/login
 * @access  Public
 */
const loginMentor = asyncHandler(async (req, res) => {
  return sendError(
    res,
    'The Mentor portal has been decommissioned. Mentor accounts and login are no longer supported.',
    null,
    403
  );
});

/**
 * @desc    Request password reset OTP
 * @route   POST /api/auth/forgot-password
 * @access  Public
 */
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const user = await User.findOne({
    email: normalizedEmail,
  });

  if (!user) {
    return sendSuccess(
      res,
      'If an account is associated with this email, a 6-digit password reset code has been sent.'
    );
  }

  await Otp.deleteMany({
    email: normalizedEmail,
    purpose: 'reset_password',
  });

  const rawOtp = generateOtp();
  const otpHash = await hashOtp(rawOtp);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await Otp.create({
    email: normalizedEmail,
    otpHash,
    purpose: 'reset_password',
    attempts: 0,
    lastSentAt: new Date(),
    expiresAt,
  });

  const emailResult = await sendMail({
    to: normalizedEmail,
    subject: 'INNOVATHON 2026 — Password Reset Code',
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px; background-color: #f8fafc; color: #1e293b;">
        <h2 style="color: #4f46e5;">Password Reset Request</h2>
        <p>Use the code below to reset your password. It is valid for 10 minutes.</p>
        <div style="margin: 24px 0; padding: 16px; background-color: #fef3c7; border-radius: 8px; font-size: 28px; font-weight: bold; letter-spacing: 6px; text-align: center; color: #b45309;">
          ${rawOtp}
        </div>
        <p style="font-size: 13px; color: #64748b;">If you did not request this code, please ensure your account is secure.</p>
      </div>
    `,
    text: `Your INNOVATHON 2026 password reset code is: ${rawOtp}. Valid for 10 minutes.`,
  });

  if (!emailResult.success) {
    return sendError(
      res,
      'The password reset email could not be sent. Please try again later.',
      null,
      503
    );
  }

  return sendSuccess(
    res,
    'If an account is associated with this email, a 6-digit password reset code has been sent.'
  );
});

/**
 * @desc    Verify OTP and reset password
 * @route   POST /api/auth/reset-password
 * @access  Public
 */
const resetPassword = asyncHandler(async (req, res) => {
  const { email, otp, newPassword } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const otpRecord = await Otp.findOne({
    email: normalizedEmail,
    purpose: 'reset_password',
  }).select('+otpHash');

  if (!otpRecord) {
    return sendError(
      res,
      'Reset code has expired or is invalid. Please request a new code.',
      null,
      400
    );
  }

  if (otpRecord.attempts >= 5) {
    await Otp.deleteOne({ _id: otpRecord._id });

    return sendError(
      res,
      'Maximum failed attempts reached. Please request a new password reset code.',
      null,
      429
    );
  }

  const isValid = await compareOtp(otp, otpRecord.otpHash);

  if (!isValid) {
    otpRecord.attempts += 1;
    await otpRecord.save();

    return sendError(res, 'Invalid reset code.', null, 400);
  }

  await Otp.deleteOne({ _id: otpRecord._id });

  const newPasswordHash = await bcrypt.hash(newPassword, 12);

  const user = await User.findOne({
    email: normalizedEmail,
  });

  if (!user) {
    return sendError(res, 'Account not found.', null, 404);
  }

  user.passwordHash = newPasswordHash;
  user.passwordChangedAt = new Date();

  await user.save();

  return sendSuccess(
    res,
    'Your password has been reset successfully. Please log in with your new password.'
  );
});

/**
 * @desc    Get currently logged in profile (/me)
 * @route   GET /api/auth/me
 * @access  Auth (Student / Admin / Mentor)
 */
const getMe = asyncHandler(async (req, res) => {
  const user = req.user;

  return sendSuccess(res, 'Profile retrieved.', {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    role: req.userRole,
    mobile: user.mobile,
    college: user.college,
    department: user.department,
    year: user.year,
    team: user.team,
    isVerified: user.isVerified,
    mentorId: user.mentorId,
    organization: user.organization,
    designation: user.designation,
    mustChangePassword: user.mustChangePassword,
  });
});

/**
 * @desc    Update student editable profile fields
 * @route   PUT /api/auth/profile
 * @access  Auth (Student)
 */
const updateProfile = asyncHandler(async (req, res) => {
  const { fullName, mobile, college, department, year } = req.body;
  const user = req.user;

  if (fullName !== undefined) user.fullName = fullName;
  if (mobile !== undefined) user.mobile = mobile;
  if (college !== undefined) user.college = college;
  if (department !== undefined) user.department = department;
  if (year !== undefined) user.year = year;

  await user.save();

  return sendSuccess(res, 'Profile updated successfully.', {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    mobile: user.mobile,
    college: user.college,
    department: user.department,
    year: user.year,
    team: user.team,
  });
});

/**
 * @desc    Change password after verifying current password
 * @route   PUT /api/auth/change-password
 * @access  Auth (Student / Admin)
 */
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = req.user;

  const entity = await User.findById(user._id).select('+passwordHash');

  if (!entity) {
    return sendError(res, 'User account not found.', null, 404);
  }

  const isMatch = await bcrypt.compare(
    currentPassword,
    entity.passwordHash
  );

  if (!isMatch) {
    return sendError(
      res,
      'Current password does not match.',
      null,
      400
    );
  }

  entity.passwordHash = await bcrypt.hash(newPassword, 12);
  entity.passwordChangedAt = new Date();

  await entity.save();

  return sendSuccess(
    res,
    'Password changed successfully. Old sessions have been invalidated.'
  );
});

module.exports = {
  registerStudent,
  verifyOtp,
  resendOtp,
  loginUser,
  loginMentor,
  forgotPassword,
  resetPassword,
  getMe,
  updateProfile,
  changePassword,
};