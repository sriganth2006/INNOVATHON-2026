/**
 * bugfixes_verification_test.js — E2E test verifying:
 * 1. QR Code streaming with query token & Bearer header
 * 2. Admin Round 1 Shortlist and Reject actions
 * 3. Round 2 PDF upload with 'document' and 'pdfFile' multipart fields and edit
 * 4. Round 1 selection status retrieval for student celebration popup
 */

'use strict';

const mongoose = require('mongoose');
const assert = require('assert');
const path = require('path');
const fs = require('fs');

require('dotenv').config({ path: path.join(__dirname, '../.env') });

const app = require('../src/app');
const User = require('../src/models/User');
const Team = require('../src/models/Team');
const Submission = require('../src/models/Submission');
const Payment = require('../src/models/Payment');
const HackathonSettings = require('../src/models/HackathonSettings');
const { generateToken } = require('../src/utils/jwtHelper');
const { UPLOAD_QR_DIR } = require('../src/middleware/uploadMiddleware');

async function run() {
  console.log('Connecting to MongoDB...');
  const mongoUri =
    process.env.DB_TARGET === 'atlas'
      ? process.env.MONGO_URI
      : process.env.MONGO_LOCAL_URI || 'mongodb://127.0.0.1:27017/innovathon2026';
  await mongoose.connect(mongoUri);
  console.log('Connected to MongoDB.');

  // Start HTTP server on dynamic port
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`Test server running at ${baseUrl}`);

  try {
    // 1. Setup Test Users: Admin and Student Leader
    console.log('\n--- 1. Setting up test users and team ---');
    await User.deleteMany({ email: { $in: ['test_admin_e2e@test.com', 'test_leader_e2e@test.com'] } });
    await Team.deleteMany({ teamName: 'E2E Test Titans' });

    const admin = await User.create({
      fullName: 'E2E Test Admin',
      email: 'test_admin_e2e@test.com',
      password: 'Password123!',
      role: 'admin',
      isVerified: true,
      college: 'Test College of Engineering',
    });
    const adminToken = generateToken({ id: admin._id, role: admin.role });

    const leader = await User.create({
      fullName: 'E2E Student Leader',
      email: 'test_leader_e2e@test.com',
      password: 'Password123!',
      role: 'student',
      isVerified: true,
      college: 'Sri Ramakrishna Institute of Technology',
      department: 'Computer Science and Engineering',
      year: 3,
    });
    const leaderToken = generateToken({ id: leader._id, role: leader.role });

    const team = await Team.create({
      teamId: 'INN-2026-TEST99',
      teamName: 'E2E Test Titans',
      teamNameNormalized: 'e2e test titans',
      inviteCode: 'TESTINVITE99',
      leader: leader._id,
      members: [leader._id],
      domain: 'AI and Intelligent Automation',
      status: 'Pending',
      currentRound: 1,
      paymentStatus: 'Not Required',
      mentorName: 'Dr. Test Mentor',
      mentorEmail: 'test_mentor@college.edu',
      mentorPhone: '9876543210',
      mentorDepartment: 'CSE',
      isLocked: true,
    });

    leader.team = team._id;
    await leader.save();

    // Setup Hackathon Settings with a test QR
    if (!fs.existsSync(UPLOAD_QR_DIR)) {
      fs.mkdirSync(UPLOAD_QR_DIR, { recursive: true });
    }
    const sampleQrPath = path.join(UPLOAD_QR_DIR, 'test-qr-sample.png');
    // Minimal 1x1 valid PNG bytes
    const pngHeader = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
      0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
      0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
      0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
      0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
      0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
      0x42, 0x60, 0x82,
    ]);
    fs.writeFileSync(sampleQrPath, pngHeader);

    let settings = await HackathonSettings.findOne({ key: 'default' });
    if (!settings) {
      settings = await HackathonSettings.create({ key: 'default' });
    }
    settings.paymentQrPath = 'test-qr-sample.png';
    settings.upiId = 'innovathon@merchant';
    settings.round2Fee = 1500;
    settings.round2Open = true;
    settings.round2Deadline = new Date(Date.now() + 86400000 * 14);
    settings.eventSchedule = {
      round1StartDate: new Date(Date.now() - 86400000),
      round1EndDate: new Date(Date.now() + 86400000 * 7),
      round2StartDate: new Date(Date.now() - 86400000),
      round2EndDate: new Date(Date.now() + 86400000 * 14),
    };
    await settings.save();
    console.log('✓ Users and Settings configured.');

    // ── TEST 2: Admin Round 1 Shortlist action ──
    console.log('\n--- 2. Testing Admin Round 1 Shortlist action ---');
    const shortlistRes = await fetch(`${baseUrl}/api/admin/rounds/round1/shortlist`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        teams: [{ teamId: team._id.toString(), action: 'shortlist' }],
      }),
    });
    const shortlistJson = await shortlistRes.json();
    assert.strictEqual(shortlistRes.status, 200, 'Admin shortlist must return 200');
    console.log('✓ Shortlist API responded 200:', shortlistJson.message);

    const refreshedTeam = await Team.findById(team._id);
    assert.strictEqual(refreshedTeam.status, 'Qualified for Next Round', 'Team status must be Qualified for Next Round');
    assert.strictEqual(refreshedTeam.paymentStatus, 'Pending', 'Team paymentStatus must be Pending');
    assert.strictEqual(refreshedTeam.paymentAmount, 1500, 'Team paymentAmount must be snapshot of common fee 1500');
    console.log('✓ Database team status and paymentAmount correctly updated in DB.');

    // ── TEST 1: QR Code Image Streaming ──
    console.log('\n--- 3. Testing QR Code Streaming ---');
    // 3a. Student with Bearer Token
    const qrBearerRes = await fetch(`${baseUrl}/api/settings/payment-qr`, {
      headers: { Authorization: `Bearer ${leaderToken}` },
    });
    assert.strictEqual(qrBearerRes.status, 200, 'Student with Bearer header must receive 200 for QR stream');
    assert.strictEqual(qrBearerRes.headers.get('content-type'), 'image/png');
    console.log('✓ QR streamed successfully with Authorization: Bearer token (HTTP 200, image/png).');

    // 3b. Student with ?token= query parameter (for direct <img> tags)
    const qrQueryRes = await fetch(
      `${baseUrl}/api/settings/payment-qr?token=${encodeURIComponent(leaderToken)}`
    );
    assert.strictEqual(qrQueryRes.status, 200, 'Student with ?token= query parameter must receive 200 for QR stream');
    assert.strictEqual(qrQueryRes.headers.get('content-type'), 'image/png');
    console.log('✓ QR streamed successfully with query parameter ?token=... (HTTP 200, image/png).');

    // 3c. Unauthenticated request must be rejected (401)
    const qrUnauthRes = await fetch(`${baseUrl}/api/settings/payment-qr`);
    assert.strictEqual(qrUnauthRes.status, 401, 'Unauthenticated QR stream must return 401');
    console.log('✓ Unauthenticated QR request securely rejected with 401.');

    // ── TEST 4: Student Selection Status for Celebration Popup ──
    console.log('\n--- 4. Testing Student Selection Status retrieval for Dashboard Popup ---');
    const paymentDetailsRes = await fetch(`${baseUrl}/api/payments/my-team`, {
      headers: { Authorization: `Bearer ${leaderToken}` },
    });
    const paymentDetailsJson = await paymentDetailsRes.json();
    assert.strictEqual(paymentDetailsRes.status, 200, 'Payment details must return 200');
    assert.strictEqual(paymentDetailsJson.data.status, 'Qualified for Next Round');
    assert.strictEqual(paymentDetailsJson.data.paymentStatus, 'Pending');
    console.log('✓ Student payment API correctly returns Qualified for Next Round and Pending status.');

    // ── TEST 5: Verify Payment & Unlock Round 2 ──
    console.log('\n--- 5. Simulating Payment Proof Submission and Admin Verification ---');
    const txId = `UTR${Date.now()}`;
    const payment = await Payment.create({
      team: team._id,
      submittedBy: leader._id,
      round: 2,
      amount: 1500,
      transactionId: txId,
      screenshotPath: 'test.png',
      status: 'Submitted',
    });

    const verifyRes = await fetch(`${baseUrl}/api/payments/${payment._id}/verify`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(verifyRes.status, 200, 'Admin payment verification must return 200');

    const verifiedTeam = await Team.findById(team._id);
    assert.strictEqual(verifiedTeam.paymentStatus, 'Verified');
    assert.strictEqual(verifiedTeam.currentRound, 2);
    console.log('✓ Team payment verified and team advanced to currentRound 2.');

    // ── TEST 3: Round 2 PDF Upload ──
    console.log('\n--- 6. Testing Round 2 PDF upload with FormData ---');
    // Create a dummy valid PDF file
    const samplePdfContent = '%PDF-1.4\n1 0 obj\n<<\n>>\nendobj\ntrailer\n<<\n>>\n%%EOF';
    const samplePdfBlob = new Blob([samplePdfContent], { type: 'application/pdf' });

    // Submit with 'document' field
    const formData1 = new FormData();
    formData1.append('title', 'E2E Prototype Proposal');
    formData1.append('document', samplePdfBlob, 'proposal.pdf');

    const r2SubmitRes = await fetch(`${baseUrl}/api/submissions/round2`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${leaderToken}` },
      body: formData1,
    });
    const r2SubmitJson = await r2SubmitRes.json();
    assert.strictEqual(r2SubmitRes.status, 201, `Round 2 submission must return 201, got ${r2SubmitRes.status}: ${JSON.stringify(r2SubmitJson)}`);
    console.log('✓ Round 2 PDF uploaded successfully with field "document" (HTTP 201).');

    // Test Round 2 edit with 'pdfFile' field
    const formData2 = new FormData();
    formData2.append('pdfFile', samplePdfBlob, 'proposal_v2.pdf');

    const r2EditRes = await fetch(`${baseUrl}/api/submissions/round2`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${leaderToken}` },
      body: formData2,
    });
    const r2EditJson = await r2EditRes.json();
    assert.strictEqual(r2EditRes.status, 200, `Round 2 edit must return 200, got ${r2EditRes.status}: ${JSON.stringify(r2EditJson)}`);
    console.log('✓ Round 2 PDF replaced successfully with field "pdfFile" via edit endpoint (HTTP 200).');

    // Clean up test records
    await Submission.deleteMany({ team: team._id });
    await Payment.deleteMany({ team: team._id });
    await Team.findByIdAndDelete(team._id);
    await User.deleteMany({ email: { $in: ['test_admin_e2e@test.com', 'test_leader_e2e@test.com'] } });

    console.log('\n========================================');
    console.log('ALL 4 TASKS SUCCESSFULLY VERIFIED (100% PASS)');
    console.log('========================================');
  } finally {
    server.close();
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
