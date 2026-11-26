/**
 * inspect_db_for_reset.js
 * Read-only inspection of the database to prepare the complete data reset plan.
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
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
const Announcement = require('../src/models/Announcement');
const ContactMessage = require('../src/models/ContactMessage');
const Counter = require('../src/models/Counter');
const HackathonSettings = require('../src/models/HackathonSettings');

async function inspect() {
  const target = process.env.DB_TARGET || 'atlas';
  const uri = target === 'atlas' ? process.env.MONGO_URI : process.env.MONGO_LOCAL_URI;
  await db.connect(target, uri);

  console.log(`Connected to target: ${target}`);

  const [
    totalUsers,
    adminUsers,
    studentUsers,
    otherUsers,
    teams,
    joinRequests,
    payments,
    submissions,
    roundResults,
    notifications,
    emailLogs,
    otps,
    mentors,
    announcements,
    contactMessages,
    counters,
    settings
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'admin' }),
    User.countDocuments({ role: 'student' }),
    User.countDocuments({ role: { $nin: ['admin', 'student'] } }),
    Team.countDocuments(),
    JoinRequest.countDocuments(),
    Payment.countDocuments(),
    Submission.countDocuments(),
    RoundResult.countDocuments(),
    Notification.countDocuments(),
    EmailDeliveryLog.countDocuments(),
    Otp.countDocuments(),
    Mentor.countDocuments(),
    Announcement.countDocuments(),
    ContactMessage.countDocuments(),
    Counter.countDocuments(),
    HackathonSettings.countDocuments(),
  ]);

  console.log('\n--- COLLECTION RECORD COUNTS ---');
  console.log(JSON.stringify({
    dbTarget: target,
    counts: {
      totalUsers,
      adminUsers,
      studentUsers,
      otherUsers,
      teams,
      joinRequests,
      payments,
      submissions,
      roundResults,
      notifications,
      emailLogs,
      otps,
      mentors,
      announcements,
      contactMessages,
      counters,
      settings
    }
  }, null, 2));

  console.log('\n--- ADMIN ACCOUNTS (TO PRESERVE) ---');
  const admins = await User.find({ role: 'admin' }).select('fullName email role createdAt isVerified');
  console.log(JSON.stringify(admins, null, 2));

  console.log('\n--- HACKATHON SETTINGS (TO PRESERVE) ---');
  const hackathonSettings = await HackathonSettings.findOne({ key: 'default' }).select(
    'key eventName upiId paymentQrPath paymentInstructions eventSchedule importantDates publishedRounds round1Deadline round2Deadline round3Venue'
  );
  console.log(JSON.stringify(hackathonSettings, null, 2));

  console.log('\n--- NON-ADMIN NON-STUDENT USERS ---');
  const other = await User.find({ role: { $nin: ['admin', 'student'] } }).lean();
  console.log(JSON.stringify(other, null, 2));

  console.log('\n--- MENTOR ACCOUNTS SAMPLE ---');
  const mentorSample = await Mentor.find().limit(5).select('mentorId fullName email organization').lean();
  console.log(JSON.stringify(mentorSample, null, 2));

  await db.disconnect();
}

inspect().catch((err) => {
  console.error('Inspection failed:', err);
  process.exit(1);
});
