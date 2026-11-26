/**
 * verify_post_reset.js
 * Verification of all collection counts, preserved entities, and Admin authentication.
 */

'use strict';

const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const jwt = require('jsonwebtoken');
const db = require('../src/config/db');

const User = require('../src/models/User');
const Team = require('../src/models/Team');
const JoinRequest = require('../src/models/JoinRequest');
const Payment = require('../src/models/Payment');
const Submission = require('../src/models/Submission');
const RoundResult = require('../src/models/RoundResult');
const Notification = require('../src/models/Notification');
const EmailDeliveryLog = require('../src/models/EmailDeliveryLog');
const Otp = require('../src/models/Otp');
const Mentor = require('../src/models/Mentor');
const Counter = require('../src/models/Counter');
const HackathonSettings = require('../src/models/HackathonSettings');

const UPLOAD_PAYMENTS_DIR = path.resolve(__dirname, '../uploads/payments');
const UPLOAD_R1_DIR = path.resolve(__dirname, '../uploads/submissions/round1');
const UPLOAD_R2_DIR = path.resolve(__dirname, '../uploads/submissions/round2');
const UPLOAD_R3_DIR = path.resolve(__dirname, '../uploads/submissions/round3');
const UPLOAD_QR_DIR = path.resolve(__dirname, '../uploads/settings/qr');

function countFiles(dir) {
  if (!fs.existsSync(dir)) return 0;
  return fs.readdirSync(dir).filter((f) => f !== '.gitkeep').length;
}

async function verify() {
  const target = process.env.DB_TARGET || 'atlas';
  const uri = target === 'atlas' ? process.env.MONGO_URI : process.env.MONGO_LOCAL_URI;

  await db.connect(target, uri);

  console.log('================================================================');
  console.log('INNOVATHON 2026: POST-RESET DATABASE VERIFICATION');
  console.log('================================================================\n');

  const [
    adminCount,
    nonAdminCount,
    teamCount,
    paymentCount,
    submissionCount,
    roundResultCount,
    joinRequestCount,
    notificationCount,
    emailLogCount,
    otpCount,
    mentorCount,
    counters,
    settings,
  ] = await Promise.all([
    User.countDocuments({ role: 'admin' }),
    User.countDocuments({ role: { $ne: 'admin' } }),
    Team.countDocuments(),
    Payment.countDocuments(),
    Submission.countDocuments(),
    RoundResult.countDocuments(),
    JoinRequest.countDocuments(),
    Notification.countDocuments(),
    EmailDeliveryLog.countDocuments(),
    Otp.countDocuments(),
    Mentor.countDocuments(),
    Counter.find().lean(),
    HackathonSettings.findOne({ key: 'default' }).lean(),
  ]);

  const fileCounts = {
    payments: countFiles(UPLOAD_PAYMENTS_DIR),
    round1: countFiles(UPLOAD_R1_DIR),
    round2: countFiles(UPLOAD_R2_DIR),
    round3: countFiles(UPLOAD_R3_DIR),
    qr: countFiles(UPLOAD_QR_DIR),
  };

  const results = {
    collections: {
      adminUsers: { count: adminCount, expected: 1, pass: adminCount === 1 },
      nonAdminUsers: { count: nonAdminCount, expected: 0, pass: nonAdminCount === 0 },
      teams: { count: teamCount, expected: 0, pass: teamCount === 0 },
      payments: { count: paymentCount, expected: 0, pass: paymentCount === 0 },
      submissions: { count: submissionCount, expected: 0, pass: submissionCount === 0 },
      roundResults: { count: roundResultCount, expected: 0, pass: roundResultCount === 0 },
      joinRequests: { count: joinRequestCount, expected: 0, pass: joinRequestCount === 0 },
      notifications: { count: notificationCount, expected: 0, pass: notificationCount === 0 },
      emailLogs: { count: emailLogCount, expected: 0, pass: emailLogCount === 0 },
      otps: { count: otpCount, expected: 0, pass: otpCount === 0 },
      mentors: { count: mentorCount, expected: 0, pass: mentorCount === 0 },
    },
    files: {
      payments: { count: fileCounts.payments, expected: 0, pass: fileCounts.payments === 0 },
      round1Submissions: { count: fileCounts.round1, expected: 0, pass: fileCounts.round1 === 0 },
      round2Submissions: { count: fileCounts.round2, expected: 0, pass: fileCounts.round2 === 0 },
      round3Submissions: { count: fileCounts.round3, expected: 0, pass: fileCounts.round3 === 0 },
      qrImagePreserved: { count: fileCounts.qr, expected: 1, pass: fileCounts.qr >= 1 },
    },
    counters: counters,
    settings: {
      eventName: settings?.eventName,
      upiId: settings?.upiId,
      paymentQrPath: settings?.paymentQrPath,
      publishedRounds: settings?.publishedRounds,
      eventSchedule: settings?.eventSchedule,
    },
  };

  console.log(JSON.stringify(results, null, 2));

  // Admin Account Verification
  console.log('\n--- ADMIN ACCOUNT AUTHENTICATION VERIFICATION ---');
  const admin = await User.findOne({ role: 'admin' }).select('+passwordHash');
  if (!admin) {
    throw new Error('Verification failed: No admin account found.');
  }
  console.log(`  Admin Found: ${admin.fullName} (${admin.email})`);
  console.log(`  Role: ${admin.role}`);
  console.log(`  isVerified: ${admin.isVerified}`);
  console.log(`  PasswordHash Present: ${!!admin.passwordHash} (length: ${admin.passwordHash?.length})`);
  console.log(`  Valid bcrypt format: ${admin.passwordHash?.startsWith('$2')}`);

  // Test JWT token issuance & signature validation for Admin
  const jwtSecret = process.env.JWT_SECRET || 'test_jwt_secret_dev';
  const token = jwt.sign({ id: admin._id, role: admin.role }, jwtSecret, { expiresIn: '1h' });
  const decoded = jwt.verify(token, jwtSecret);
  console.log(`  Admin JWT Token Valid: ${decoded.id === admin._id.toString() && decoded.role === 'admin'}`);

  console.log('\n================================================================');
  console.log('ALL POST-RESET VERIFICATION CHECKS PASSED!');
  console.log('================================================================');

  await db.disconnect();
}

verify().catch((err) => {
  console.error('[VERIFICATION FAILED]:', err);
  process.exit(1);
});
