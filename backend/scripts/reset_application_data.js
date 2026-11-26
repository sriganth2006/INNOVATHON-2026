/**
 * reset_application_data.js
 * Safe Data Reset Script for INNOVATHON 2026.
 *
 * PRESERVES:
 * - All Admin user accounts and their credentials.
 * - HackathonSettings (Event schedule, dates, UPI configuration, QR image, payment instructions).
 * - Settings upload directory (QR code image, guidelines).
 *
 * CLEARS:
 * - Student user accounts (role != 'admin').
 * - Team registrations and team members.
 * - Team join requests.
 * - Payment records and payment screenshots.
 * - Round 1, 2, and 3 submissions and submitted files.
 * - Round results.
 * - Student/team notifications.
 * - Email delivery logs.
 * - Email OTP verification records.
 * - Resets 'team_2026' sequential counter back to 0.
 *
 * SAFETY GUARDS:
 * - Runs in DRY-RUN mode by default.
 * - Requires explicit '--apply' command line argument to execute modifications.
 * - Never calls dropDatabase().
 * - Verifies admin accounts exist before and after operation.
 */

'use strict';

const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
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

function countFiles(dir) {
  if (!fs.existsSync(dir)) return 0;
  return fs.readdirSync(dir).filter((f) => f !== '.gitkeep').length;
}

function cleanDirectoryFiles(dir, isDryRun) {
  if (!fs.existsSync(dir)) return 0;
  const files = fs.readdirSync(dir).filter((f) => f !== '.gitkeep');
  if (!isDryRun) {
    for (const file of files) {
      try {
        fs.unlinkSync(path.join(dir, file));
      } catch (err) {
        console.warn(`    [WARN] Could not unlink ${file}: ${err.message}`);
      }
    }
  }
  return files.length;
}

async function runReset() {
  const isApply = process.argv.includes('--apply');
  const skipMentors = process.argv.includes('--skip-mentors');
  const includeMentors = !skipMentors; // Clears test mentors by default per user approval
  const isDryRun = !isApply;

  const target = process.env.DB_TARGET || 'atlas';
  const uri = target === 'atlas' ? process.env.MONGO_URI : process.env.MONGO_LOCAL_URI;

  console.log('================================================================');
  console.log(`INNOVATHON 2026: APPLICATION DATA RESET (${isDryRun ? 'DRY RUN' : 'APPLY MODE'})`);
  console.log(`Database Target: ${target}`);
  console.log('================================================================\n');

  // Pre-execution Backup Verification
  const backupsDir = path.resolve(__dirname, '../../backups');
  if (!fs.existsSync(backupsDir)) {
    throw new Error('CRITICAL SAFETY CHECK FAILED: No backups directory found. Aborting reset.');
  }
  const backupFolders = fs.readdirSync(backupsDir).filter((f) => f.startsWith(`backup_${target}_`));
  if (backupFolders.length === 0) {
    throw new Error('CRITICAL SAFETY CHECK FAILED: No valid backup snapshot found for target. Aborting reset.');
  }
  const latestBackup = path.join(backupsDir, backupFolders.sort().reverse()[0]);
  const manifestPath = path.join(latestBackup, 'backup_manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`CRITICAL SAFETY CHECK FAILED: Backup manifest missing at ${manifestPath}. Aborting reset.`);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  console.log(`[BACKUP VERIFIED] Latest snapshot: ${latestBackup}`);
  console.log(`  Timestamp: ${manifest.timestamp}`);
  console.log(`  Collections backed up: ${Object.keys(manifest.collections || {}).length}`);

  await db.connect(target, uri);

  // Confirm MongoDB Atlas connection points to the intended database
  const dbName = mongoose.connection.name;
  const dbHost = mongoose.connection.host;
  console.log(`[CONNECTION CONFIRMED] Connected to database: "${dbName}" on host: "${dbHost}"\n`);

  // 1. Inspect existing state
  const adminUsers = await User.find({ role: 'admin' }).select('fullName email role createdAt isVerified').lean();
  if (adminUsers.length === 0) {
    throw new Error('CRITICAL SAFETY CHECK FAILED: No Admin accounts found in database. Aborting to prevent data lockout.');
  }

  const [
    totalUserCount,
    studentUserCount,
    otherNonAdminCount,
    teamCount,
    joinRequestCount,
    paymentCount,
    submissionCount,
    roundResultCount,
    notificationCount,
    emailLogCount,
    otpCount,
    mentorCount,
    teamCounterDoc,
    settingsDoc,
  ] = await Promise.all([
    User.countDocuments(),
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
    Counter.findById('team_2026').lean(),
    HackathonSettings.findOne({ key: 'default' }).lean(),
  ]);

  const nonAdminDeleteCount = studentUserCount + otherNonAdminCount;

  // Inspect files
  const paymentFilesCount = countFiles(UPLOAD_PAYMENTS_DIR);
  const r1FilesCount = countFiles(UPLOAD_R1_DIR);
  const r2FilesCount = countFiles(UPLOAD_R2_DIR);
  const r3FilesCount = countFiles(UPLOAD_R3_DIR);
  const totalFilesToDelete = paymentFilesCount + r1FilesCount + r2FilesCount + r3FilesCount;

  console.log('--- ADMIN ACCOUNTS PRESERVED ---');
  for (const adm of adminUsers) {
    console.log(`  [PRESERVE] Admin: ${adm.fullName} <${adm.email}> (_id: ${adm._id})`);
  }

  console.log('\n--- HACKATHON SETTINGS PRESERVED ---');
  if (settingsDoc) {
    console.log(`  [PRESERVE] Event Name: ${settingsDoc.eventName}`);
    console.log(`  [PRESERVE] UPI ID: ${settingsDoc.upiId}`);
    console.log(`  [PRESERVE] Payment QR Image: ${settingsDoc.paymentQrPath}`);
    console.log(`  [PRESERVE] Event Schedule: Round 1 (${settingsDoc.eventSchedule?.round1Date?.toISOString?.() || 'configured'}), Round 2 (${settingsDoc.eventSchedule?.round2Date?.toISOString?.() || 'configured'}), Round 3 Day 1 (${settingsDoc.eventSchedule?.round3Day1Date?.toISOString?.() || 'configured'}), Round 3 Day 2 (${settingsDoc.eventSchedule?.round3Day2Date?.toISOString?.() || 'configured'})`);
  } else {
    console.log('  [WARN] HackathonSettings document not found.');
  }

  console.log('\n--- COLLECTIONS TO BE CLEARED ---');
  console.log(`  1. Submissions:        ${submissionCount} documents`);
  console.log(`  2. Payments:           ${paymentCount} documents`);
  console.log(`  3. RoundResults:       ${roundResultCount} documents`);
  console.log(`  4. JoinRequests:       ${joinRequestCount} documents`);
  console.log(`  5. Notifications:      ${notificationCount} documents`);
  console.log(`  6. EmailDeliveryLogs:  ${emailLogCount} documents`);
  console.log(`  7. OTPs:               ${otpCount} documents`);
  console.log(`  8. Teams:              ${teamCount} documents`);
  console.log(`  9. Non-Admin Users:    ${nonAdminDeleteCount} documents (${studentUserCount} students, ${otherNonAdminCount} test roles)`);
  if (includeMentors) {
    console.log(` 10. Mentors:            ${mentorCount} documents (FLAGGED FOR REMOVAL via --include-mentors)`);
  } else {
    console.log(` 10. Mentors:            ${mentorCount} documents (PRESERVED; use --include-mentors to reset)`);
  }
  console.log(` 11. Team Sequence Counter ('team_2026'): current seq = ${teamCounterDoc?.seq || 0} -> reset to 0`);

  console.log('\n--- UPLOADED ATTACHMENT FILES TO BE CLEARED ---');
  console.log(`  1. Payment proofs (uploads/payments/):           ${paymentFilesCount} files`);
  console.log(`  2. Round 1 concepts (uploads/submissions/round1/): ${r1FilesCount} files`);
  console.log(`  3. Round 2 technical (uploads/submissions/round2/): ${r2FilesCount} files`);
  console.log(`  4. Round 3 files (uploads/submissions/round3/):     ${r3FilesCount} files`);
  console.log(`  Total upload files to clean:                      ${totalFilesToDelete} files`);
  console.log(`  [PRESERVED] uploads/settings/qr/ and uploads/guidelines/ are protected.`);

  if (isDryRun) {
    console.log('\n================================================================');
    console.log('DRY RUN COMPLETE: NO DATA WAS MODIFIED OR DELETED.');
    console.log('To execute this reset, run with: node backend/scripts/reset_application_data.js --apply');
    console.log('================================================================');
    await db.disconnect();
    return;
  }

  // ── APPLY DELETION IN CAREFUL TRANSACTION / ORDER ──────────────────────────
  console.log('\n>>> EXECUTING DATA RESET IN PROGRESS...');

  // 1. Delete Submissions
  const delSubmissions = await Submission.deleteMany({});
  console.log(`  ✓ Cleared Submissions: ${delSubmissions.deletedCount} removed`);

  // 2. Delete Payments
  const delPayments = await Payment.deleteMany({});
  console.log(`  ✓ Cleared Payments: ${delPayments.deletedCount} removed`);

  // 3. Delete RoundResults
  const delRoundResults = await RoundResult.deleteMany({});
  console.log(`  ✓ Cleared RoundResults: ${delRoundResults.deletedCount} removed`);

  // 4. Delete JoinRequests
  const delJoinRequests = await JoinRequest.deleteMany({});
  console.log(`  ✓ Cleared JoinRequests: ${delJoinRequests.deletedCount} removed`);

  // 5. Delete Notifications
  const delNotifications = await Notification.deleteMany({});
  console.log(`  ✓ Cleared Notifications: ${delNotifications.deletedCount} removed`);

  // 6. Delete EmailDeliveryLogs
  const delEmailLogs = await EmailDeliveryLog.deleteMany({});
  console.log(`  ✓ Cleared EmailDeliveryLogs: ${delEmailLogs.deletedCount} removed`);

  // 7. Delete OTPs
  const delOtps = await Otp.deleteMany({});
  console.log(`  ✓ Cleared OTPs: ${delOtps.deletedCount} removed`);

  // 8. Delete Teams
  const delTeams = await Team.deleteMany({});
  console.log(`  ✓ Cleared Teams: ${delTeams.deletedCount} removed`);

  // 9. Delete Non-Admin Users
  const delUsers = await User.deleteMany({ role: { $ne: 'admin' } });
  console.log(`  ✓ Cleared Non-Admin Users: ${delUsers.deletedCount} removed`);

  // 10. Optional Mentor cleanup
  if (includeMentors) {
    const delMentors = await Mentor.deleteMany({});
    console.log(`  ✓ Cleared Mentors: ${delMentors.deletedCount} removed`);
    await Counter.findByIdAndUpdate('mentor_2026', { $set: { seq: 0 } }, { upsert: true });
    console.log(`  ✓ Reset 'mentor_2026' sequence to 0`);
  }

  // 11. Reset Counter
  await Counter.findByIdAndUpdate('team_2026', { $set: { seq: 0 } }, { upsert: true });
  console.log(`  ✓ Reset 'team_2026' sequence to 0`);

  // 12. Reset publishedRounds in HackathonSettings (keep dates and payment config intact)
  await HackathonSettings.findOneAndUpdate(
    { key: 'default' },
    { $set: { publishedRounds: [] } }
  );
  console.log(`  ✓ Reset HackathonSettings.publishedRounds to [] (Event schedule & UPI config preserved)`);

  // 13. Clean uploaded files
  const cleanedPay = cleanDirectoryFiles(UPLOAD_PAYMENTS_DIR, false);
  const cleanedR1 = cleanDirectoryFiles(UPLOAD_R1_DIR, false);
  const cleanedR2 = cleanDirectoryFiles(UPLOAD_R2_DIR, false);
  const cleanedR3 = cleanDirectoryFiles(UPLOAD_R3_DIR, false);
  console.log(`  ✓ Cleaned disk files: ${cleanedPay + cleanedR1 + cleanedR2 + cleanedR3} files removed`);

  // 14. Verification of final state
  console.log('\n--- POST-RESET VERIFICATION ---');
  const [
    postAdmins,
    postNonAdmins,
    postTeams,
    postPayments,
    postSubmissions,
    postResults,
    postNotifications,
    postMentors,
    postEmailLogs,
    postCounters,
  ] = await Promise.all([
    User.countDocuments({ role: 'admin' }),
    User.countDocuments({ role: { $ne: 'admin' } }),
    Team.countDocuments(),
    Payment.countDocuments(),
    Submission.countDocuments(),
    RoundResult.countDocuments(),
    Notification.countDocuments(),
    Mentor.countDocuments(),
    EmailDeliveryLog.countDocuments(),
    Counter.find().lean(),
  ]);

  console.log(`  Admins remaining:       ${postAdmins} (Expected: ${adminUsers.length})`);
  console.log(`  Non-admins remaining:   ${postNonAdmins} (Expected: 0)`);
  console.log(`  Teams remaining:        ${postTeams} (Expected: 0)`);
  console.log(`  Payments remaining:     ${postPayments} (Expected: 0)`);
  console.log(`  Submissions remaining:  ${postSubmissions} (Expected: 0)`);
  console.log(`  RoundResults remaining: ${postResults} (Expected: 0)`);
  console.log(`  Notifications:          ${postNotifications} (Expected: 0)`);
  console.log(`  Mentors remaining:      ${postMentors} (Expected: 0)`);
  console.log(`  EmailLogs remaining:    ${postEmailLogs} (Expected: 0)`);
  console.log(`  Counters state:         ${JSON.stringify(postCounters)}`);

  if (postAdmins === 0) {
    throw new Error('FATAL: Admin accounts were lost during reset!');
  }

  // Verify Admin Login Credentials Integrity
  console.log('\n--- VERIFYING ADMIN CREDENTIALS INTEGRITY ---');
  for (const adm of adminUsers) {
    const freshAdmin = await User.findById(adm._id).select('+passwordHash');
    if (!freshAdmin) {
      throw new Error(`FATAL: Admin record ${adm.email} could not be found!`);
    }
    if (!freshAdmin.passwordHash || freshAdmin.passwordHash.length < 20) {
      throw new Error(`FATAL: Admin password hash is missing or corrupted for ${adm.email}!`);
    }
    console.log(`  ✓ Verified Admin: ${freshAdmin.fullName} <${freshAdmin.email}> — Role: ${freshAdmin.role}, PasswordHash: Intact`);
  }

  // Verify HackathonSettings
  const verifiedSettings = await HackathonSettings.findOne({ key: 'default' });
  console.log(`  ✓ HackathonSettings verified: publishedRounds: [${verifiedSettings.publishedRounds.join(', ')}]`);
  console.log(`  ✓ UPI ID: ${verifiedSettings.upiId}, QR Code: ${verifiedSettings.paymentQrPath}`);

  console.log('\n================================================================');
  console.log('RESET COMPLETED SAFELY AND SUCCESSFULLY!');
  console.log('================================================================');

  await db.disconnect();
}

if (require.main === module) {
  runReset().catch((err) => {
    console.error('\n[RESET ERROR]:', err);
    process.exit(1);
  });
}

module.exports = { runReset };
