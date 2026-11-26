// backend/scripts/verify_db_integrity.js
// READ-ONLY Database Connectivity & Integrity Inspection Script for INNOVATHON 2026
// This script performs zero write operations and does not expose credentials or PII.

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');

// Import models
const User = require('../src/models/User');
const Team = require('../src/models/Team');
const Mentor = require('../src/models/Mentor');
const Submission = require('../src/models/Submission');
const Payment = require('../src/models/Payment');

async function runVerification() {
  const targetDb = process.env.DB_TARGET === 'local' ? process.env.MONGO_LOCAL_URI : process.env.MONGO_URI;

  if (!targetDb) {
    console.error('ERROR: No database URI configured in environment variables.');
    process.exit(1);
  }

  console.log('Connecting to database...');
  const startTime = Date.now();

  try {
    await mongoose.connect(targetDb, {
      serverSelectionTimeoutMS: 15000,
    });
    const connectionLatency = Date.now() - startTime;

    const dbName = mongoose.connection.name;
    const dbHost = mongoose.connection.host;
    const readyState = mongoose.connection.readyState; // 1 = connected

    console.log('--- CONNECTION DETAILS ---');
    console.log(`Connection Status: ${readyState === 1 ? 'ACTIVE (Connected)' : 'INACTIVE'}`);
    console.log(`Database Name: ${dbName}`);
    console.log(`Host Type: ${dbHost.includes('mongodb.net') ? 'MongoDB Atlas Cluster' : 'Local MongoDB'}`);
    console.log(`Latency: ${connectionLatency}ms`);

    console.log('\n--- ALL DATABASE COLLECTIONS ---');
    const collections = await mongoose.connection.db.listCollections().toArray();
    for (const col of collections) {
      const count = await mongoose.connection.db.collection(col.name).countDocuments();
      console.log(`  - ${col.name}: ${count} document(s)`);
    }

    console.log('\n--- DATA INTEGRITY COUNTS ---');
    // 1. Students and Admins
    const totalStudents = await User.countDocuments({ role: 'student' }).lean();
    const totalAdmins = await User.countDocuments({ role: 'admin' }).lean();
    const otherUsers = await User.countDocuments({ role: { $nin: ['student', 'admin'] } }).lean();

    console.log(`Registered Students: ${totalStudents}`);
    console.log(`Admin Accounts: ${totalAdmins}`);
    if (otherUsers > 0) {
      console.log(`Other User Records (e.g. legacy/testing): ${otherUsers}`);
    }

    // 2. Teams
    const totalTeams = await Team.countDocuments().lean();
    console.log(`Teams: ${totalTeams}`);

    // 3. Historical Mentors
    // Check raw collection existence
    const hasMentorsCollection = collections.some(c => c.name === 'mentors');
    let historicalMentorCount = 0;
    if (hasMentorsCollection) {
      historicalMentorCount = await mongoose.connection.db.collection('mentors').countDocuments();
    }
    console.log(`Historical Mentors Collection Exists: ${hasMentorsCollection ? 'YES' : 'NO'}`);
    console.log(`Historical Mentors Count: ${historicalMentorCount}`);

    // 4. Submissions
    const totalSubmissions = await Submission.countDocuments().lean();
    console.log(`Total Submissions: ${totalSubmissions}`);

    // Submissions broken down by round
    const round1Submissions = await Submission.countDocuments({ round: 1 }).lean();
    const round2Submissions = await Submission.countDocuments({ round: 2 }).lean();
    const round3Submissions = await Submission.countDocuments({ round: 3 }).lean();
    console.log(`  - Round 1: ${round1Submissions}`);
    console.log(`  - Round 2: ${round2Submissions}`);
    console.log(`  - Round 3: ${round3Submissions}`);

    // 5. Payments
    const totalPayments = await Payment.countDocuments().lean();
    console.log(`Total Payments: ${totalPayments}`);
    const verifiedPayments = await Payment.countDocuments({ status: 'verified' }).lean();
    const pendingPayments = await Payment.countDocuments({ status: 'pending' }).lean();
    const rejectedPayments = await Payment.countDocuments({ status: 'rejected' }).lean();
    console.log(`  - Verified: ${verifiedPayments}`);
    console.log(`  - Pending: ${pendingPayments}`);
    console.log(`  - Rejected: ${rejectedPayments}`);

    console.log('\n--- MENTOR MIGRATION VERIFICATION ---');
    // Fetch teams read-only
    const teams = await Team.find({}).select('teamName teamCode mentorName mentorPhone mentorEmail mentorDepartment mentor').lean();

    let completeMentorCount = 0;
    let missingAnyCount = 0;
    const teamsWithMissingDetails = [];

    for (const team of teams) {
      const hasName = typeof team.mentorName === 'string' && team.mentorName.trim().length > 0;
      const hasPhone = typeof team.mentorPhone === 'string' && team.mentorPhone.trim().length > 0;
      const hasEmail = typeof team.mentorEmail === 'string' && team.mentorEmail.trim().length > 0;
      const hasDept = typeof team.mentorDepartment === 'string' && team.mentorDepartment.trim().length > 0;

      if (hasName && hasPhone && hasEmail && hasDept) {
        completeMentorCount++;
      } else {
        missingAnyCount++;
        const missingFields = [];
        if (!hasName) missingFields.push('mentorName');
        if (!hasPhone) missingFields.push('mentorPhone');
        if (!hasEmail) missingFields.push('mentorEmail');
        if (!hasDept) missingFields.push('mentorDepartment');
        teamsWithMissingDetails.push({
          teamName: team.teamName,
          teamCode: team.teamCode,
          missingFields,
          hasLegacyMentorRef: !!team.mentor,
        });
      }
    }

    console.log(`Teams with ALL 4 mentor fields complete: ${completeMentorCount}/${totalTeams}`);
    console.log(`Teams missing one or more mentor fields: ${missingAnyCount}/${totalTeams}`);

    if (teamsWithMissingDetails.length > 0) {
      console.log('Detailed list of teams missing mentor details:');
      teamsWithMissingDetails.forEach((t, idx) => {
        console.log(`  ${idx + 1}. Team "${t.teamName}" (${t.teamCode || 'No Code'}): Missing [${t.missingFields.join(', ')}] (Legacy Ref: ${t.hasLegacyMentorRef ? 'Yes' : 'None'})`);
      });
    }

    console.log('\n--- HISTORICAL MENTOR FEEDBACK VERIFICATION ---');
    // Inspect mentor feedback in Submissions
    const submissionsWithFeedback = await Submission.find({
      $or: [
        { mentorFeedback: { $exists: true, $not: { $size: 0 } } },
        { 'feedback.mentor': { $exists: true } },
      ],
    }).select('_id team round mentorFeedback feedback').lean();

    console.log(`Submissions with mentor feedback: ${submissionsWithFeedback.length}`);
    if (submissionsWithFeedback.length > 0) {
      console.log('Sample feedback integrity check:');
      submissionsWithFeedback.slice(0, 3).forEach((sub, i) => {
        const feedbackEntries = Array.isArray(sub.mentorFeedback) ? sub.mentorFeedback.length : 0;
        console.log(`  ${i + 1}. Submission ID: ${sub._id}, Round: ${sub.round}, Feedback entries: ${feedbackEntries}`);
      });
    }

    console.log('\n=== VERIFICATION SUMMARY ===');
    console.log('Status: READ-ONLY CHECK COMPLETED SUCCESSFULLY.');
    console.log('Zero mutations were made to the database.');
  } catch (err) {
    console.error('VERIFICATION ERROR:', err.message);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from database.');
  }
}

runVerification();
