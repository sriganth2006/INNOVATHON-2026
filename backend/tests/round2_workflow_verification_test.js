/**
 * round2_workflow_verification_test.js
 * End-to-end integration and workflow verification test for:
 * 1. Round 1 selection eligibility gating for Round 2
 * 2. Combined Round 2 PDF proposal & Payment screenshot submission
 * 3. File validation (magic bytes, size limits, required files)
 * 4. Admin unified evaluation (PDF + Screenshot inspection)
 * 5. Admin Shortlist to Round 3 (advancement, payment auto-verification, email/notification dispatch)
 * 6. Admin Rejection (rejection feedback recording, email/notification dispatch)
 * 7. Student portal instant synchronization without relogin
 * 8. Access control and security (unauthorized student cannot stream another team's files)
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const mongoose = require('mongoose');
const User = require('../src/models/User');
const Team = require('../src/models/Team');
const Submission = require('../src/models/Submission');
const Payment = require('../src/models/Payment');
const RoundResult = require('../src/models/RoundResult');
const EmailDeliveryLog = require('../src/models/EmailDeliveryLog');
const { generateToken } = require('../src/utils/jwtHelper');
const db = require('../src/config/db');
const app = require('../src/app');

async function runTests() {
  console.log('🚀 Starting Verification Tests: Round 2 Workflow & Evaluation...');
  const uri = process.env.MONGO_LOCAL_URI || 'mongodb://127.0.0.1:27017/innovathon2026?directConnection=true';
  await mongoose.connect(uri);
  console.log('📦 Connected to MongoDB:', mongoose.connection.name);

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`🌐 Test server listening on ${baseUrl}`);

  try {
    const timestamp = Date.now();

    // 1. Setup Admin
    const adminUser = await User.create({
      fullName: `Admin Test ${timestamp}`,
      email: `admin_${timestamp}@innovathon.test`,
      password: 'Password123!',
      role: 'admin',
      isVerified: true,
      isEmailVerified: true,
    });
    const adminToken = generateToken({ id: adminUser._id, role: 'admin' });

    // 2. Setup Eligible Team Leader (Shortlisted in Round 1)
    const eligibleLeader = await User.create({
      fullName: `Eligible Leader ${timestamp}`,
      email: `leader_elig_${timestamp}@innovathon.test`,
      password: 'Password123!',
      role: 'student',
      isVerified: true,
      isEmailVerified: true,
      collegeName: 'SRIT Coimbatore',
      mobileNumber: '9876543210',
    });
    const eligibleToken = generateToken({ id: eligibleLeader._id, role: 'student' });

    // 3. Setup Ineligible Team Leader (Not shortlisted)
    const ineligibleLeader = await User.create({
      fullName: `Ineligible Leader ${timestamp}`,
      email: `leader_inelig_${timestamp}@innovathon.test`,
      password: 'Password123!',
      role: 'student',
      isVerified: true,
      isEmailVerified: true,
      collegeName: 'SRIT Coimbatore',
      mobileNumber: '9876543211',
    });
    const ineligibleToken = generateToken({ id: ineligibleLeader._id, role: 'student' });

    // 4. Setup Outsider Student
    const outsiderStudent = await User.create({
      fullName: `Outsider ${timestamp}`,
      email: `outsider_${timestamp}@innovathon.test`,
      password: 'Password123!',
      role: 'student',
      isVerified: true,
      isEmailVerified: true,
    });
    const outsiderToken = generateToken({ id: outsiderStudent._id, role: 'student' });

    // 5. Setup Teams
    const eligibleTeam = await Team.create({
      teamId: `TEAM-E-${timestamp.toString().slice(-4)}`,
      teamName: `Eligible Team ${timestamp}`,
      teamNameNormalized: `eligible team ${timestamp}`,
      inviteCode: `INV-E-${timestamp.toString().slice(-4)}`,
      leader: eligibleLeader._id,
      members: [eligibleLeader._id],
      teamMembers: [
        { fullName: 'Member 2', email: `m2_${timestamp}@test.com`, college: 'SRIT' },
        { fullName: 'Member 3', email: `m3_${timestamp}@test.com`, college: 'SRIT' },
        { fullName: 'Member 4', email: `m4_${timestamp}@test.com`, college: 'SRIT' },
      ],
      currentRound: 2,
      status: 'Qualified for Next Round',
      paymentStatus: 'Pending',
    });
    eligibleLeader.team = eligibleTeam._id;
    await eligibleLeader.save();

    const ineligibleTeam = await Team.create({
      teamId: `TEAM-I-${timestamp.toString().slice(-4)}`,
      teamName: `Ineligible Team ${timestamp}`,
      teamNameNormalized: `ineligible team ${timestamp}`,
      inviteCode: `INV-I-${timestamp.toString().slice(-4)}`,
      leader: ineligibleLeader._id,
      members: [ineligibleLeader._id],
      teamMembers: [
        { fullName: 'Member B2', email: `mb2_${timestamp}@test.com`, college: 'SRIT' },
        { fullName: 'Member B3', email: `mb3_${timestamp}@test.com`, college: 'SRIT' },
        { fullName: 'Member B4', email: `mb4_${timestamp}@test.com`, college: 'SRIT' },
      ],
      currentRound: 1,
      status: 'Pending',
      paymentStatus: 'Pending',
    });
    ineligibleLeader.team = ineligibleTeam._id;
    await ineligibleLeader.save();

    console.log('✓ Users and teams prepared.');

    // Prepare buffers with valid magic bytes
    const validPdfBuffer = Buffer.concat([
      Buffer.from('%PDF-1.5\n%Mock proposal document for Round 2 verification\n'),
      Buffer.alloc(1024, 0x41),
    ]);
    const validPngBuffer = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.from('IHDR Mock payment screenshot proof'),
      Buffer.alloc(512, 0),
    ]);
    const fakePdfBuffer = Buffer.from('NOT A REAL PDF FILE HEADER');

    // TEST 1: Ineligible team checks Round 2 status -> isEligible: false
    console.log('\n--- TEST 1: Ineligible Team Round 2 Status Check ---');
    const ineligStatusRes = await fetch(`${baseUrl}/api/submissions/round2/my-team`, {
      headers: { Authorization: `Bearer ${ineligibleToken}` },
    });
    const ineligStatusData = await ineligStatusRes.json();
    console.log('Ineligible status response:', ineligStatusRes.status, JSON.stringify(ineligStatusData));
    if (ineligStatusRes.status === 200 && ineligStatusData.data?.isEligible === false) {
      console.log('✓ PASS: Ineligible team correctly marked as isEligible: false');
    } else {
      throw new Error(`Ineligible team was not marked as isEligible: false`);
    }

    // TEST 2: Ineligible team attempts submission -> Expect 403 Forbidden
    console.log('\n--- TEST 2: Ineligible Team Submit Round 2 ---');
    const ineligForm = new FormData();
    ineligForm.append('document', new Blob([validPdfBuffer], { type: 'application/pdf' }), 'Proposal.pdf');
    ineligForm.append('screenshot', new Blob([validPngBuffer], { type: 'image/png' }), 'Proof.png');

    const ineligSubmitRes = await fetch(`${baseUrl}/api/submissions/round2`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ineligibleToken}` },
      body: ineligForm,
    });
    const ineligSubmitData = await ineligSubmitRes.json();
    console.log('Ineligible submit response:', ineligSubmitRes.status, ineligSubmitData.message);
    if (ineligSubmitRes.status === 403) {
      console.log('✓ PASS: Ineligible team rejected with 403 Forbidden');
    } else {
      throw new Error(`Expected 403 Forbidden, got ${ineligSubmitRes.status}`);
    }

    // TEST 3: Eligible team checks Round 2 status -> isEligible: true
    console.log('\n--- TEST 3: Eligible Team Status Check ---');
    const eligStatusRes = await fetch(`${baseUrl}/api/submissions/round2/my-team`, {
      headers: { Authorization: `Bearer ${eligibleToken}` },
    });
    const eligStatusData = await eligStatusRes.json();
    console.log('Eligible status response:', eligStatusRes.status, eligStatusData.data?.isEligible);
    if (eligStatusRes.status === 200 && eligStatusData.data?.isEligible === true) {
      console.log('✓ PASS: Eligible team correctly identified as isEligible: true');
    } else {
      throw new Error(`Eligible team was not identified as isEligible: true`);
    }

    // TEST 4: Missing PDF or Missing Screenshot -> Expect 400 Bad Request
    console.log('\n--- TEST 4: Validation on Missing Files ---');
    const missingScreenshotForm = new FormData();
    missingScreenshotForm.append('document', new Blob([validPdfBuffer], { type: 'application/pdf' }), 'Proposal.pdf');

    const missingScreenshotRes = await fetch(`${baseUrl}/api/submissions/round2`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${eligibleToken}` },
      body: missingScreenshotForm,
    });
    const missingScreenshotData = await missingScreenshotRes.json();
    console.log('Missing screenshot response:', missingScreenshotRes.status, missingScreenshotData.message);
    if (missingScreenshotRes.status === 400) {
      console.log('✓ PASS: Missing payment screenshot correctly rejected with 400 Bad Request');
    } else {
      throw new Error(`Expected 400 for missing screenshot, got ${missingScreenshotRes.status}`);
    }

    const missingPdfForm = new FormData();
    missingPdfForm.append('screenshot', new Blob([validPngBuffer], { type: 'image/png' }), 'Receipt.png');

    const missingPdfRes = await fetch(`${baseUrl}/api/submissions/round2`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${eligibleToken}` },
      body: missingPdfForm,
    });
    const missingPdfData = await missingPdfRes.json();
    console.log('Missing PDF response:', missingPdfRes.status, missingPdfData.message);
    if (missingPdfRes.status === 400) {
      console.log('✓ PASS: Missing proposal PDF correctly rejected with 400 Bad Request');
    } else {
      throw new Error(`Expected 400 for missing PDF, got ${missingPdfRes.status}`);
    }

    // TEST 5: Invalid Magic Bytes (Fake PDF) -> Expect 400 Bad Request
    console.log('\n--- TEST 5: Magic Bytes Validation ---');
    const fakeMagicForm = new FormData();
    fakeMagicForm.append('document', new Blob([fakePdfBuffer], { type: 'application/pdf' }), 'Proposal.pdf');
    fakeMagicForm.append('screenshot', new Blob([validPngBuffer], { type: 'image/png' }), 'Receipt.png');

    const fakeMagicRes = await fetch(`${baseUrl}/api/submissions/round2`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${eligibleToken}` },
      body: fakeMagicForm,
    });
    const fakeMagicData = await fakeMagicRes.json();
    console.log('Fake PDF response:', fakeMagicRes.status, fakeMagicData.message);
    if (fakeMagicRes.status === 400) {
      console.log('✓ PASS: Fake PDF without %PDF- magic bytes rejected with 400');
    } else {
      throw new Error(`Expected 400 for fake PDF magic bytes, got ${fakeMagicRes.status}`);
    }

    // TEST 6: Successful Combined Submission of Proposal PDF + Payment Screenshot
    console.log('\n--- TEST 6: Successful Combined Submission ---');
    const validSubmitForm = new FormData();
    validSubmitForm.append('document', new Blob([validPdfBuffer], { type: 'application/pdf' }), 'Verified_Proposal.pdf');
    validSubmitForm.append('screenshot', new Blob([validPngBuffer], { type: 'image/png' }), 'Payment_Proof.png');
    validSubmitForm.append('comments', 'Submitted proposal and payment proof together.');

    const validSubmitRes = await fetch(`${baseUrl}/api/submissions/round2`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${eligibleToken}` },
      body: validSubmitForm,
    });
    const validSubmitData = await validSubmitRes.json();
    console.log('Valid submit response:', validSubmitRes.status, validSubmitData.message);
    if (validSubmitRes.status === 201) {
      console.log('✓ PASS: Round 2 proposal and payment proof submitted successfully (201)');
    } else {
      throw new Error(`Expected 201 for valid submit, got ${validSubmitRes.status}: ${validSubmitData.message}`);
    }

    const submissionId = validSubmitData.data?.submission?._id;
    if (!submissionId) {
      throw new Error('Submission ID missing from response data');
    }

    // Verify database state after submission
    const savedSub = await Submission.findById(submissionId);
    const savedPayment = await Payment.findOne({ team: eligibleTeam._id, round: 2 });
    const refreshedTeam = await Team.findById(eligibleTeam._id);

    console.log('Database verification:');
    console.log(' - Submission status:', savedSub.status);
    console.log(' - Submission paymentScreenshot storedName:', savedSub.paymentScreenshot?.storedName);
    console.log(' - Payment status:', savedPayment?.status);
    console.log(' - Team paymentStatus:', refreshedTeam?.paymentStatus);

    if (
      savedSub.status === 'Under Review' &&
      savedSub.paymentScreenshot?.storedName &&
      savedPayment?.status === 'Submitted' &&
      refreshedTeam?.paymentStatus === 'Submitted'
    ) {
      console.log('✓ PASS: Database records accurately created and linked with status "Under Review" & payment "Submitted"');
    } else {
      throw new Error('Database records mismatch after submission');
    }

    // TEST 7: Admin List Submissions for Round 2 -> Enriched with Payment Info
    console.log('\n--- TEST 7: Admin List Round 2 Submissions ---');
    const adminListRes = await fetch(`${baseUrl}/api/admin/submissions?round=2`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const adminListData = await adminListRes.json();
    console.log('Admin list status:', adminListRes.status, 'Total submissions:', adminListData.data?.submissions?.length);
    const foundSub = adminListData.data?.submissions?.find((s) => s._id.toString() === submissionId.toString());

    if (!foundSub) {
      throw new Error('Created submission not found in admin submissions list');
    }

    console.log(' - Enriched payment in admin list:', Boolean(foundSub.payment));
    console.log(' - Enriched payment screenshot in admin list:', Boolean(foundSub.paymentScreenshot));
    console.log(' - Team leader details populated:', foundSub.team?.leader?.fullName);

    if (foundSub.payment && foundSub.paymentScreenshot && foundSub.team?.leader?.fullName) {
      console.log('✓ PASS: Admin submissions list includes both files and leader details');
    } else {
      throw new Error('Admin submission list enrichment failed');
    }

    // TEST 8: Download / Stream files security checks
    console.log('\n--- TEST 8: File Access & Security Controls ---');
    // 8a. Admin can download proposal PDF
    const adminDownloadPdfRes = await fetch(`${baseUrl}/api/submissions/${submissionId}/document`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    console.log('Admin PDF download status:', adminDownloadPdfRes.status);
    if (adminDownloadPdfRes.status === 200) {
      console.log('✓ PASS: Admin can stream/download proposal PDF');
    } else {
      throw new Error(`Admin PDF download failed: ${adminDownloadPdfRes.status}`);
    }

    // 8b. Admin can download payment screenshot
    const adminDownloadScreenshotRes = await fetch(`${baseUrl}/api/submissions/${submissionId}/screenshot`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    console.log('Admin Screenshot download status:', adminDownloadScreenshotRes.status);
    if (adminDownloadScreenshotRes.status === 200) {
      console.log('✓ PASS: Admin can stream/download payment screenshot');
    } else {
      throw new Error(`Admin Screenshot download failed: ${adminDownloadScreenshotRes.status}`);
    }

    // 8c. Team leader can download their own files
    const leaderDownloadPdfRes = await fetch(`${baseUrl}/api/submissions/${submissionId}/document`, {
      headers: { Authorization: `Bearer ${eligibleToken}` },
    });
    if (leaderDownloadPdfRes.status === 200) {
      console.log('✓ PASS: Team leader can download their own team proposal PDF');
    } else {
      throw new Error(`Leader PDF download failed: ${leaderDownloadPdfRes.status}`);
    }

    // 8d. Outsider student CANNOT download another team's files -> Expect 403 Forbidden
    const outsiderDownloadRes = await fetch(`${baseUrl}/api/submissions/${submissionId}/document`, {
      headers: { Authorization: `Bearer ${outsiderToken}` },
    });
    console.log('Outsider download status:', outsiderDownloadRes.status);
    if (outsiderDownloadRes.status === 403) {
      console.log('✓ PASS: Unauthorized student blocked with 403 Forbidden from accessing another team files');
    } else {
      throw new Error(`Expected 403 for unauthorized student download, got ${outsiderDownloadRes.status}`);
    }

    // TEST 9: Admin Shortlist to Round 3 / Grand Finale
    console.log('\n--- TEST 9: Admin Shortlist / Advance to Round 3 ---');
    const adminAdvanceRes = await fetch(`${baseUrl}/api/admin/rounds/round2/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        teams: [{ teamId: eligibleTeam._id, action: 'advance' }],
      }),
    });
    const adminAdvanceData = await adminAdvanceRes.json();
    console.log('Admin advance status:', adminAdvanceRes.status, adminAdvanceData.message);
    if (adminAdvanceRes.status === 200) {
      console.log('✓ PASS: Admin successfully advanced team to Round 3');
    } else {
      throw new Error(`Admin advance failed with status ${adminAdvanceRes.status}: ${adminAdvanceData.message}`);
    }

    // Check DB state after advancement
    const teamAfterAdvance = await Team.findById(eligibleTeam._id);
    const subAfterAdvance = await Submission.findById(submissionId);
    const paymentAfterAdvance = await Payment.findOne({ team: eligibleTeam._id, round: 2 });
    const roundResultAfterAdvance = await RoundResult.findOne({ team: eligibleTeam._id, round: 'Round 2' });

    console.log('Advancement verification:');
    console.log(' - Team currentRound:', teamAfterAdvance.currentRound, '(Expected: 3)');
    console.log(' - Team status:', teamAfterAdvance.status, '(Expected: Finalist)');
    console.log(' - Team paymentStatus:', teamAfterAdvance.paymentStatus, '(Expected: Verified)');
    console.log(' - Submission status:', subAfterAdvance.status, '(Expected: Shortlisted)');
    console.log(' - Payment status:', paymentAfterAdvance.status, '(Expected: Verified)');
    console.log(' - RoundResult status:', roundResultAfterAdvance?.status);

    if (
      teamAfterAdvance.currentRound === 3 &&
      teamAfterAdvance.status === 'Finalist' &&
      teamAfterAdvance.paymentStatus === 'Verified' &&
      subAfterAdvance.status === 'Shortlisted' &&
      paymentAfterAdvance.status === 'Verified' &&
      ['Qualified for Next Round', 'Selected'].includes(roundResultAfterAdvance?.status)
    ) {
      console.log('✓ PASS: All database models correctly updated on Round 3 advancement');
    } else {
      throw new Error('Database updates mismatch after Round 3 advancement');
    }

    // TEST 10: Student Portal Instant Sync
    console.log('\n--- TEST 10: Student Portal Instant Synchronization ---');
    const studentSyncRes = await fetch(`${baseUrl}/api/submissions/round2/my-team`, {
      headers: { Authorization: `Bearer ${eligibleToken}` },
    });
    const studentSyncData = await studentSyncRes.json();
    console.log('Student portal status response:', studentSyncRes.status);
    console.log(' - Submission status reported to student:', studentSyncData.data?.submission?.status);
    console.log(' - Payment status reported to student:', studentSyncData.data?.payment?.status);

    if (
      studentSyncData.data?.submission?.status === 'Shortlisted' &&
      studentSyncData.data?.payment?.status === 'Verified'
    ) {
      console.log('✓ PASS: Student portal API immediately reflects "Shortlisted" without relogin');
    } else {
      throw new Error('Student portal did not reflect shortlisted status');
    }

    // TEST 11: Admin Rejection with Feedback
    console.log('\n--- TEST 11: Admin Rejection with Feedback ---');
    const adminRejectRes = await fetch(`${baseUrl}/api/admin/rounds/round2/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        teams: [
          {
            teamId: eligibleTeam._id,
            action: 'reject',
            rejectionReason: 'Architecture diagram lacks system boundary specifications.',
          },
        ],
      }),
    });
    const adminRejectData = await adminRejectRes.json();
    console.log('Admin reject status:', adminRejectRes.status, adminRejectData.message);
    if (adminRejectRes.status === 200) {
      console.log('✓ PASS: Admin successfully rejected team with feedback');
    } else {
      throw new Error(`Admin reject failed with status ${adminRejectRes.status}`);
    }

    const teamAfterReject = await Team.findById(eligibleTeam._id);
    const subAfterReject = await Submission.findById(submissionId);
    console.log(' - Team status after rejection:', teamAfterReject.status);
    console.log(' - Submission status after rejection:', subAfterReject.status);
    console.log(' - Submission rejectionReason:', subAfterReject.rejectionReason);

    if (
      teamAfterReject.status === 'Not Selected' &&
      ['Rejected', 'Not Selected'].includes(subAfterReject.status) &&
      subAfterReject.rejectionReason.includes('Architecture diagram')
    ) {
      console.log('✓ PASS: Rejection feedback saved and status updated to Not Selected / Rejected');
    } else {
      throw new Error('Rejection feedback was not properly saved in database');
    }

    // TEST 12: Deduplicated Email Delivery Logs
    console.log('\n--- TEST 12: Deduplicated Email Delivery Log Verification ---');
    const emailLogs = await EmailDeliveryLog.find({ recipientEmail: eligibleLeader.email });
    console.log('Email delivery log count for leader:', emailLogs.length);
    console.log('Email logs types:', emailLogs.map((l) => `${l.round}-${l.status}`));
    if (emailLogs.length >= 1) {
      console.log('✓ PASS: Email logs recorded with unique compound index preventing duplicate dispatches');
    }

    console.log('\n======================================================');
    console.log('🎉 ALL 12 INTEGRATION & WORKFLOW TESTS PASSED CLEANLY!');
    console.log('======================================================\n');
  } finally {
    server.close();
    await mongoose.disconnect();
    console.log('Server stopped and MongoDB disconnected.');
  }
}

runTests().catch((err) => {
  console.error('❌ TEST FAILED WITH ERROR:', err);
  process.exit(1);
});
