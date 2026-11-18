/**
 * authRoutes.js — Express routing for student & admin authentication.
 */

'use strict';

const express = require('express');
const router = express.Router();

const {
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
} = require('../controllers/authController');

const {
  registerValidator,
  verifyOtpValidator,
  resendOtpValidator,
  loginValidator,
  mentorLoginValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
  updateProfileValidator,
  changePasswordValidator,
} = require('../validators/authValidators');

const { validate } = require('../middleware/validateMiddleware');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const { authLimiter, otpLimiter } = require('../middleware/rateLimitMiddleware');

// Public endpoints
router.post('/register', authLimiter, registerValidator, validate, registerStudent);
router.post('/verify-otp', otpLimiter, verifyOtpValidator, validate, verifyOtp);
router.post('/resend-otp', otpLimiter, resendOtpValidator, validate, resendOtp);
router.post('/login', authLimiter, loginValidator, validate, loginUser);
router.post('/mentor/login', authLimiter, mentorLoginValidator, validate, loginMentor);
router.post('/forgot-password', otpLimiter, forgotPasswordValidator, validate, forgotPassword);
router.post('/reset-password', otpLimiter, resetPasswordValidator, validate, resetPassword);

// Authenticated endpoints
router.get('/me', protect, getMe);
router.put('/profile', protect, authorizeRoles('student'), updateProfileValidator, validate, updateProfile);
router.put('/change-password', protect, changePasswordValidator, validate, changePassword);

module.exports = router;
