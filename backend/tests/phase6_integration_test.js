/**
 * phase6_integration_test.js
 * Comprehensive automated verification of all 32 Phase 6 scenarios:
 *
 * Test 1:  Admin QR upload (200, valid PNG magic bytes)
 * Test 2:  QR magic bytes security (400, fake PNG signature)
 * Test 3:  Common Round 2 fee configuration & batch shortlisting (disallow individual fees, lock fee on start)
 * Test 4:  Prevent fee modification post-submission (400)
 * Test 5:  Teamless / non-leader payment rejection (403)
 * Test 6:  Un-shortlisted team payment rejection (400)
 * Test 7:  Invalid transaction ID format (400)
 * Test 8:  Missing payment screenshot (400)
 * Test 9:  Spoofed screenshot MIME rejection (400)
 * Test 10: Screenshot size limit >5MB (400)
 * Test 11: Successful payment submission (201, status: 'Submitted')
 * Test 12: Concurrent duplicate transaction ID race condition (strictly one 201, other 409)
 * Test 13: Unauthorized QR and screenshot access (cross-team 403, authorized 200 with private, no-store)
 * Test 14: Admin payment verification transaction consistency (atomicity of payment + team, post-commit notification)
 * Test 15: Admin payment rejection flow (rejection reason stored, status: 'Rejected')
 * Test 16: Resubmission after rejection (fresh transaction ID succeeds 201; audit record preserved)
 * Test 17: Duplicate verified transaction ID rejection (409)
 * Test 18: Round 2 gated on verified payment (unverified receives 403)
 * Test 19: Round 2 deadline enforcement (rejected when round2Open === false or after round2Deadline)
 * Test 20: Round 2 invalid file signature rejection (400)
 * Test 21: Round 2 path traversal attack prevention
 * Test 22: Round 2 file size limit >25MB (400)
 * Test 23: Successful Round 2 submission (201, round: 2, status: 'Under Review')
 * Test 24: Round 2 file replacement rollback protection (failed edit keeps previous file and DB record)
 * Test 25: Round 2 mentor review (status transitions to 'Feedback Provided')
 * Test 26: Common Round 3 fee configuration & Round 2 evaluation (disallow individual fees, apply common fee, lock fee)
 * Test 27: Round 3 payment eligibility & cross-round duplicate UTR rejection (400, 409)
 * Test 28: Round 3 payment submission & independent audit trail (201, round: 3)
 * Test 29: Round 3 payment rejection, resubmission, and admin verification
 * Test 30: Round 3 venue logistics payment gating (403 unverified, 200 verified)
 * Test 31: Round 3 finalist designation & winner award
 * Test 32: End-to-end database state consistency audit (Round 2 & 3 payments verified, amounts preserved)
 */

'use strict';

require('dotenv').config();
const http = require('http');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const db = require('../src/config/db');
const app = require('../src/app');

const User = require('../src/models/User');
const Mentor = require('../src/models/Mentor');
const Team = require('../src/models/Team');
const Submission = require('../src/models/Submission');
const Payment = require('../src/models/Payment');
const RoundResult = require('../src/models/RoundResult');
const Notification = require('../src/models/Notification');
const HackathonSettings = require('../src/models/HackathonSettings');

const PORT = 5096;
let server;

function request(method, pathUrl, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : '';
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload),
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: PORT,
        path: pathUrl,
        method,
        headers,
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(raw || '{}') });
          } catch {
            resolve({ status: res.statusCode, headers: res.headers, raw });
          }
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function uploadRequest(method, pathUrl, fields, file, token) {
  const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);
  const crlf = '\r\n';
  let parts = [];

  for (const [k, v] of Object.entries(fields || {})) {
    if (v === undefined || v === null) continue;
    let part = `--${boundary}${crlf}Content-Disposition: form-data; name="${k}"${crlf}${crlf}${v}${crlf}`;
    parts.push(Buffer.from(part, 'utf8'));
  }

  if (file) {
    let header = `--${boundary}${crlf}Content-Disposition: form-data; name="${file.fieldname}"; filename="${file.filename}"${crlf}Content-Type: ${file.contentType || 'application/octet-stream'}${crlf}${crlf}`;
    parts.push(Buffer.from(header, 'utf8'));
    parts.push(Buffer.isBuffer(file.buffer) ? file.buffer : Buffer.from(file.buffer));
    parts.push(Buffer.from(crlf, 'utf8'));
  }

  parts.push(Buffer.from(`--${boundary}--${crlf}`, 'utf8'));
  const bodyBuffer = Buffer.concat(parts);

  const headers = {
    'Content-Type': `multipart/form-data; boundary=${boundary}`,
    'Content-Length': bodyBuffer.length,
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: PORT,
        path: pathUrl,
        method,
        headers,
      },
      (res) => {
        let rawChunks = [];
        res.on('data', (chunk) => rawChunks.push(chunk));
        res.on('end', () => {
          const fullBuf = Buffer.concat(rawChunks);
          const rawStr = fullBuf.toString('utf8');
          try {
            resolve({
              status: res.statusCode,
              headers: res.headers,
              body: JSON.parse(rawStr || '{}'),
              buffer: fullBuf,
            });
          } catch {
            resolve({ status: res.statusCode, headers: res.headers, raw: rawStr, buffer: fullBuf });
          }
        });
      }
    );
    req.on('error', reject);
    req.write(bodyBuffer);
    req.end();
  });
}

function makeToken(user, role) {
  return jwt.sign(
    {
      id: user._id,
      role: role || user.role,
    },
    process.env.JWT_SECRET || 'dev_secret_key_123',
    { expiresIn: '1d' }
  );
}

// Magic bytes generator helpers
function makeValidPngBuffer() {
  return Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
    0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06,
    0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44,
    0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00, 0x05, 0x00, 0x01, 0x0d,
    0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42,
    0x60, 0x82,
  ]);
}

function makeValidZipBuffer() {
  return Buffer.from([
    0x50, 0x4b, 0x03, 0x04, 0x0a, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x21,
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x04, 0x00, 0x00, 0x00, 0x74, 0x65, 0x73, 0x74, 0x50, 0x4b, 0x01, 0x02, 0x3f,
    0x00, 0x0a, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x21, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x20, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x74, 0x65, 0x73, 0x74, 0x50, 0x4b, 0x05, 0x06, 0x00, 0x00, 0x00,
    0x00, 0x01, 0x00, 0x01, 0x00, 0x32, 0x00, 0x00, 0x00, 0x26, 0x00, 0x00, 0x00,
    0x00, 0x00,
  ]);
}

function makeValidPdfBuffer(content = 'Test PDF concept content') {
  return Buffer.from(
    `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Contents 4 0 R>>endobj\n4 0 obj<</Length 44>>stream\nBT /F1 12 Tf 100 700 Td (${content}) Tj ET\nendstream\nendobj\nxref\n0 5\n0000000000 65535 f\n0000000009 00000 n\n0000000058 00000 n\n0000000115 00000 n\n0000000196 00000 n\ntrailer<</Size 5/Root 1 0 R>>\nstartxref\n290\n%%EOF\n`
  );
}

async function runTests() {
  console.log('===============================================================');
  console.log('   INNOVATHON 2026 — Phase 6 Integration Test Suite (32 Tests) ');
  console.log('===============================================================\n');

  const dbTarget = process.env.DB_TARGET || 'atlas';
  const uri = dbTarget === 'atlas' ? process.env.MONGO_URI : process.env.MONGO_LOCAL_URI;
  await db.connect(dbTarget, uri);

  server = app.listen(PORT);
  await new Promise((resolve) => server.once('listening', resolve));
  console.log(`[TEST-RUNNER] Server online at http://127.0.0.1:${PORT}\n`);

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (!condition) {
      console.error(`  FAIL: ${message}`);
      throw new Error(message);
    }
  }

  try {
    // -------------------------------------------------------------
    // PREPARATION & SEEDING TEST FIXTURES
    // -------------------------------------------------------------
    console.log('[SETUP] Cleaning test collections and seeding test data...');
    const testEmailPrefix = 'phase6_';
    await User.deleteMany({ email: new RegExp(`^${testEmailPrefix}`) });
    await Mentor.deleteMany({ mentorId: /^M-P6-/ });
    await Team.deleteMany({ teamId: /^T-P6-/ });
    await Submission.deleteMany({ title: /^P6-/ });
    await Payment.deleteMany({ transactionId: /^P6-UTR-/ });
    await RoundResult.deleteMany({});

    const dummyHash = '$2a$10$wE4QkC3k2d8rFwYq2U0z0eX1kL9iR0pT9zQ.8Z7V1wP6c5X4y3Z2a';

    // Ensure settings
    let settings = await HackathonSettings.findOne({ key: 'default' });
    if (!settings) {
      settings = await HackathonSettings.create({ key: 'default' });
    }
    settings.teamSize = { min: 4, max: 4 };
    settings.round1Open = true;
    settings.round1Deadline = null;
    settings.round2Open = true;
    settings.round2Deadline = null;
    await settings.save();

    // Create Admin User
    const adminUser = await User.create({
      fullName: 'P6 Admin Director',
      email: `${testEmailPrefix}admin@innovathon.srit.ac.in`,
      passwordHash: dummyHash,
      role: 'admin',
      isVerified: true,
      college: 'SRIT',
      department: 'CSE',
      year: 4,
    });
    const adminToken = makeToken(adminUser);

    // Create Faculty Mentor
    const mentorUser = await User.create({
      fullName: 'Dr. P6 Mentor',
      email: `${testEmailPrefix}mentor@srit.ac.in`,
      passwordHash: dummyHash,
      role: 'student', // User record role
      isVerified: true,
      college: 'SRIT',
      department: 'CSE',
      year: 4,
    });
    const mentorRecord = await Mentor.create({
      user: mentorUser._id,
      mentorId: 'M-P6-01',
      fullName: mentorUser.fullName,
      email: mentorUser.email,
      department: 'CSE',
      designation: 'Associate Professor',
      isActive: true,
      eligibilityLockVersion: 0,
      mustChangePassword: false,
      passwordHash: dummyHash,
    });
    const mentorToken = makeToken(mentorRecord, 'mentor');

    // Create Team 1 (Leader + 3 members) -> will be shortlisted for ₹500
    const leader1 = await User.create({
      fullName: 'Team 1 Leader',
      email: `${testEmailPrefix}t1_ldr@srit.ac.in`,
      passwordHash: dummyHash,
      role: 'student',
      isVerified: true,
      college: 'SRIT',
      department: 'CSE',
      year: 3,
    });
    const mem1_1 = await User.create({ fullName: 'Mem 1.1', email: `${testEmailPrefix}m11@srit.ac.in`, passwordHash: dummyHash, role: 'student', isVerified: true, college: 'SRIT', department: 'CSE', year: 3 });
    const mem1_2 = await User.create({ fullName: 'Mem 1.2', email: `${testEmailPrefix}m12@srit.ac.in`, passwordHash: dummyHash, role: 'student', isVerified: true, college: 'SRIT', department: 'CSE', year: 3 });
    const mem1_3 = await User.create({ fullName: 'Mem 1.3', email: `${testEmailPrefix}m13@srit.ac.in`, passwordHash: dummyHash, role: 'student', isVerified: true, college: 'SRIT', department: 'CSE', year: 3 });

    const team1 = await Team.create({
      teamId: 'T-P6-01',
      teamName: 'P6 Team Alpha',
      teamNameNormalized: 'p6 team alpha',
      inviteCode: 'P6INV1',
      domain: 'AI / Machine Learning',
      college: 'SRIT',
      leader: leader1._id,
      members: [leader1._id, mem1_1._id, mem1_2._id, mem1_3._id],
      mentor: mentorRecord._id,
      isLocked: true,
      currentRound: 1,
      status: 'Pending',
    });
    leader1.team = team1._id; await leader1.save();
    mem1_1.team = team1._id; await mem1_1.save();
    mem1_2.team = team1._id; await mem1_2.save();
    mem1_3.team = team1._id; await mem1_3.save();
    const leader1Token = makeToken(leader1);
    const mem1Token = makeToken(mem1_1);

    // Create Round 1 Submission for Team 1
    const sub1 = await Submission.create({
      team: team1._id,
      round: 1,
      title: 'P6 Alpha Smart AI Vision',
      abstract: 'AI vision automation for agricultural crop health monitoring.',
      problemStatement: 'Crop diseases cause 40% loss before detection.',
      proposedSolution: 'Edge AI inference on drone camera feed.',
      techStack: 'Python, PyTorch, React, Node.js',
      submittedBy: leader1._id,
      status: 'Under Review',
    });

    // Create Team 2 -> will be shortlisted for ₹750
    const leader2 = await User.create({
      fullName: 'Team 2 Leader',
      email: `${testEmailPrefix}t2_ldr@srit.ac.in`,
      passwordHash: dummyHash,
      role: 'student',
      isVerified: true,
      college: 'SRIT',
      department: 'ECE',
      year: 3,
    });
    const team2 = await Team.create({
      teamId: 'T-P6-02',
      teamName: 'P6 Team Beta',
      teamNameNormalized: 'p6 team beta',
      inviteCode: 'P6INV2',
      domain: 'IoT & Embedded',
      college: 'SRIT',
      leader: leader2._id,
      members: [leader2._id],
      mentor: mentorRecord._id,
      isLocked: true,
      currentRound: 1,
      status: 'Pending',
    });
    leader2.team = team2._id; await leader2.save();
    const leader2Token = makeToken(leader2);

    const sub2 = await Submission.create({
      team: team2._id,
      round: 1,
      title: 'P6 Beta LoRa Mesh Network',
      abstract: 'Smart energy grid telemetry mesh.',
      problemStatement: 'Power outage delays.',
      proposedSolution: 'Sub-gigahertz RF mesh nodes.',
      techStack: 'C++, ESP32, MQTT',
      submittedBy: leader2._id,
      status: 'Under Review',
    });

    // Create Team 3 -> will be marked 'Not Selected'
    const leader3 = await User.create({
      fullName: 'Team 3 Leader',
      email: `${testEmailPrefix}t3_ldr@srit.ac.in`,
      passwordHash: dummyHash,
      role: 'student',
      isVerified: true,
      college: 'SRIT',
      department: 'MECH',
      year: 3,
    });
    const team3 = await Team.create({
      teamId: 'T-P6-03',
      teamName: 'P6 Team Gamma',
      teamNameNormalized: 'p6 team gamma',
      inviteCode: 'P6INV3',
      domain: 'Robotics',
      college: 'SRIT',
      leader: leader3._id,
      members: [leader3._id],
      mentor: mentorRecord._id,
      isLocked: true,
      currentRound: 1,
      status: 'Pending',
    });
    leader3.team = team3._id; await leader3.save();
    const leader3Token = makeToken(leader3);

    // Teamless Student
    const teamlessStudent = await User.create({
      fullName: 'P6 Teamless Student',
      email: `${testEmailPrefix}teamless@srit.ac.in`,
      passwordHash: dummyHash,
      role: 'student',
      isVerified: true,
      college: 'SRIT',
      department: 'CSE',
      year: 2,
    });
    const teamlessToken = makeToken(teamlessStudent);

    console.log('[SETUP] Seed completed successfully.\n');

    // -------------------------------------------------------------
    // TEST 1: Admin QR upload (200, valid PNG magic bytes)
    // -------------------------------------------------------------
    {
      console.log('Running Test 1: Admin QR upload (200, valid PNG magic bytes)...');
      const pngBuf = makeValidPngBuffer();
      const res = await uploadRequest(
        'POST',
        '/api/settings/payment-qr',
        { upiId: 'innovathon2026@srit' },
        { fieldname: 'qrImage', filename: 'official_qr.png', contentType: 'image/png', buffer: pngBuf },
        adminToken
      );

      assert(res.status === 200, `Expected 200 but got ${res.status} (${JSON.stringify(res.body)})`);
      assert(res.body.success === true, 'Expected res.body.success to be true');
      assert(res.body.data.qrFilename, 'Expected qrFilename returned');
      assert(res.body.data.upiId === 'innovathon2026@srit', 'Expected upiId to match');
      console.log('  PASS: Admin QR uploaded and settings updated.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 2: QR magic bytes security (400, fake PNG signature)
    // -------------------------------------------------------------
    {
      console.log('Running Test 2: QR magic bytes security (400, fake PNG signature)...');
      const fakeBuf = Buffer.from('NOT_A_REAL_PNG_FILE_JUST_PLAIN_TEXT_PAYLOAD');
      const res = await uploadRequest(
        'POST',
        '/api/settings/payment-qr',
        {},
        { fieldname: 'qrImage', filename: 'fake.png', contentType: 'image/png', buffer: fakeBuf },
        adminToken
      );

      assert(res.status === 400, `Expected 400 for fake PNG signature but got ${res.status}`);
      assert(res.body.success === false, 'Expected success === false');
      console.log('  PASS: Fake PNG signature rejected with 400.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 3: Common Round 2 fee configuration & batch shortlisting (200)
    // -------------------------------------------------------------
    {
      console.log('Running Test 3: Common Round 2 fee configuration & batch shortlisting (200)...');
      // Subtest A: Reject attempt to pass individual team payment amount
      const badPayload = {
        teams: [
          { teamId: team1._id.toString(), action: 'shortlist', paymentAmount: 900 },
        ],
      };
      const badRes = await request('POST', '/api/admin/rounds/round1/shortlist', badPayload, adminToken);
      assert(badRes.status === 400, `Expected 400 for individual team payment amount, got ${badRes.status}`);

      // Subtest B: Admin configures common Round 2 fee = ₹500 in settings
      const feeRes = await request('PUT', '/api/settings/round2-fee', { round2Fee: 500 }, adminToken);
      assert(feeRes.status === 200, `Expected 200 for common fee update, got ${feeRes.status}`);
      assert(feeRes.body.data.round2Fee === 500, 'Expected round2Fee === 500');

      // Subtest C: Batch shortlist teams using common fee
      const payload = {
        teams: [
          { teamId: team1._id.toString(), action: 'shortlist' },
          { teamId: team2._id.toString(), action: 'shortlist' },
          { teamId: team3._id.toString(), action: 'reject' },
        ],
      };

      const res = await request('POST', '/api/admin/rounds/round1/shortlist', payload, adminToken);
      assert(res.status === 200, `Expected 200 but got ${res.status} (${JSON.stringify(res.body)})`);
      assert(res.body.success === true, 'Expected success === true');
      assert(res.body.data.results.length === 3, 'Expected 3 processed results');

      // Verify DB states: both shortlisted teams receive exact common fee of ₹500
      const t1Fresh = await Team.findById(team1._id);
      assert(t1Fresh.status === 'Qualified for Next Round', 'Expected Team 1 status Qualified for Next Round');
      assert(t1Fresh.paymentAmount === 500, `Expected Team 1 fee ₹500, got ${t1Fresh.paymentAmount}`);
      assert(t1Fresh.paymentStatus === 'Pending', 'Expected paymentStatus Pending');

      const t2Fresh = await Team.findById(team2._id);
      assert(t2Fresh.status === 'Qualified for Next Round', 'Expected Team 2 status Qualified for Next Round');
      assert(t2Fresh.paymentAmount === 500, `Expected Team 2 fee ₹500, got ${t2Fresh.paymentAmount}`);
      assert(t2Fresh.paymentStatus === 'Pending', 'Expected paymentStatus Pending');

      const t3Fresh = await Team.findById(team3._id);
      assert(t3Fresh.status === 'Not Selected', 'Expected Team 3 status Not Selected');

      // Subtest D: Fee locking: once shortlisting has begun, Round 2 fee cannot be changed
      const lockAttempt = await request('PUT', '/api/settings/round2-fee', { round2Fee: 600 }, adminToken);
      assert(lockAttempt.status === 400, `Expected 400 for updating locked Round 2 fee, got ${lockAttempt.status}`);
      const feeQuery = await request('GET', '/api/settings/round2-fee', null, adminToken);
      assert(feeQuery.status === 200, `Expected 200 for fee query, got ${feeQuery.status}`);
      assert(feeQuery.body.data.isLocked === true, 'Expected isLocked === true for Round 2 fee');

      console.log('  PASS: Common fee configured in settings, applied to all shortlisted teams, and locked.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 4: Prevent fee modification post-submission (400)
    // -------------------------------------------------------------
    {
      console.log('Running Test 4: Prevent fee modification post-submission (400)...');
      // Simulate team with payment submitted
      const dummyPayment = await Payment.create({
        team: team2._id,
        submittedBy: leader2._id,
        transactionId: 'P6-UTR-DUMMY-999',
        amount: 500,
        screenshot: {
          originalName: 'dummy.jpg',
          storedName: 'pay-dummy.jpg',
          subfolder: 'payments',
          mimeType: 'image/jpeg',
          uploadedAt: new Date(),
        },
        status: 'Submitted',
      });
      team2.paymentStatus = 'Submitted';
      await team2.save();

      // Attempt to re-evaluate/change fee for Team 2 while payment is submitted
      const payload = {
        teams: [{ teamId: team2._id.toString(), action: 'shortlist' }],
      };
      const res = await request('POST', '/api/admin/rounds/round1/shortlist', payload, adminToken);
      assert(res.status === 400, `Expected 400 for tampering fee post-submission but got ${res.status}`);

      // Clean up dummy payment
      await Payment.findByIdAndDelete(dummyPayment._id);
      team2.paymentStatus = 'Pending';
      await team2.save();

      console.log('  PASS: Tampering fee after payment submission rejected with 400.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 5: Teamless / non-leader payment rejection (403)
    // -------------------------------------------------------------
    {
      console.log('Running Test 5: Teamless / non-leader payment rejection (403)...');
      const pngBuf = makeValidPngBuffer();

      // Teamless attempt
      const resTeamless = await uploadRequest(
        'POST',
        '/api/payments/submit-proof',
        { transactionId: 'P6-UTR-TEST5-001' },
        { fieldname: 'screenshot', filename: 'ss.png', contentType: 'image/png', buffer: pngBuf },
        teamlessToken
      );
      assert([400, 403].includes(resTeamless.status), `Expected 400 or 403 for teamless student, got ${resTeamless.status}`);

      // Member (not leader) attempt
      const resMember = await uploadRequest(
        'POST',
        '/api/payments/submit-proof',
        { transactionId: 'P6-UTR-TEST5-002' },
        { fieldname: 'screenshot', filename: 'ss.png', contentType: 'image/png', buffer: pngBuf },
        mem1Token
      );
      assert(resMember.status === 403, `Expected 403 for non-leader member, got ${resMember.status}`);
      console.log('  PASS: Teamless and non-leader members blocked from submitting payment proof.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 6: Un-shortlisted team payment rejection (400)
    // -------------------------------------------------------------
    {
      console.log('Running Test 6: Un-shortlisted team payment rejection (400)...');
      const pngBuf = makeValidPngBuffer();
      // Team 3 is 'Not Selected'
      const res = await uploadRequest(
        'POST',
        '/api/payments/submit-proof',
        { transactionId: 'P6-UTR-TEST6-001' },
        { fieldname: 'screenshot', filename: 'ss.png', contentType: 'image/png', buffer: pngBuf },
        leader3Token
      );
      assert(res.status === 400, `Expected 400 for un-shortlisted team, got ${res.status}`);
      console.log('  PASS: Un-shortlisted team rejected with 400.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 7: Invalid transaction ID format (400)
    // -------------------------------------------------------------
    {
      console.log('Running Test 7: Invalid transaction ID format (400)...');
      const pngBuf = makeValidPngBuffer();
      const res = await uploadRequest(
        'POST',
        '/api/payments/submit-proof',
        { transactionId: 'inv@lid!' }, // contains invalid chars
        { fieldname: 'screenshot', filename: 'ss.png', contentType: 'image/png', buffer: pngBuf },
        leader1Token
      );
      assert(res.status === 400, `Expected 400 for invalid transaction ID format, got ${res.status}`);
      console.log('  PASS: Invalid transaction ID format rejected with 400.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 8: Missing payment screenshot (400)
    // -------------------------------------------------------------
    {
      console.log('Running Test 8: Missing payment screenshot (400)...');
      const res = await uploadRequest(
        'POST',
        '/api/payments/submit-proof',
        { transactionId: 'P6-UTR-TEST8-VALID' },
        null,
        leader1Token
      );
      assert(res.status === 400, `Expected 400 for missing screenshot, got ${res.status}`);
      console.log('  PASS: Missing screenshot rejected with 400.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 9: Spoofed screenshot MIME rejection (400)
    // -------------------------------------------------------------
    {
      console.log('Running Test 9: Spoofed screenshot MIME rejection (400)...');
      const fakeImageBuf = Buffer.from('FAKE_IMAGE_BYTES_THAT_ARE_NOT_JPEG_OR_PNG');
      const res = await uploadRequest(
        'POST',
        '/api/payments/submit-proof',
        { transactionId: 'P6-UTR-TEST9-SPOOF' },
        { fieldname: 'screenshot', filename: 'proof.png', contentType: 'image/png', buffer: fakeImageBuf },
        leader1Token
      );
      assert(res.status === 400, `Expected 400 for spoofed screenshot magic bytes, got ${res.status}`);
      console.log('  PASS: Spoofed screenshot magic bytes rejected with 400.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 10: Screenshot size limit >5MB (400)
    // -------------------------------------------------------------
    {
      console.log('Running Test 10: Screenshot size limit >5MB (400)...');
      const oversizedBuf = Buffer.alloc(5.5 * 1024 * 1024); // 5.5 MB
      oversizedBuf[0] = 0x89; oversizedBuf[1] = 0x50; oversizedBuf[2] = 0x4e; oversizedBuf[3] = 0x47;
      const res = await uploadRequest(
        'POST',
        '/api/payments/submit-proof',
        { transactionId: 'P6-UTR-TEST10-OVER' },
        { fieldname: 'screenshot', filename: 'big.png', contentType: 'image/png', buffer: oversizedBuf },
        leader1Token
      );
      assert(res.status === 400, `Expected 400 for >5MB screenshot, got ${res.status}`);
      console.log('  PASS: >5MB screenshot rejected with 400.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 11: Successful payment submission (201, status: 'Submitted')
    // -------------------------------------------------------------
    let team1PaymentId = null;
    {
      console.log('Running Test 11: Successful payment submission (201, status: Submitted)...');
      const pngBuf = makeValidPngBuffer();
      const res = await uploadRequest(
        'POST',
        '/api/payments/submit-proof',
        { transactionId: 'P6-UTR-VALID-1001' },
        { fieldname: 'screenshot', filename: 'utr_proof.png', contentType: 'image/png', buffer: pngBuf },
        leader1Token
      );

      assert(res.status === 201, `Expected 201 but got ${res.status} (${JSON.stringify(res.body)})`);
      assert(res.body.success === true, 'Expected success === true');
      assert(res.body.data.payment.status === 'Submitted', 'Expected status Submitted');
      assert(res.body.data.payment.amount === 500, 'Expected amount 500');
      team1PaymentId = res.body.data.payment._id;

      // Verify DB
      const t1Fresh = await Team.findById(team1._id);
      assert(t1Fresh.paymentStatus === 'Submitted', 'Expected team.paymentStatus === Submitted');
      console.log('  PASS: Payment proof successfully submitted.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 12: Concurrent duplicate transaction ID race condition (strictly one 201, other 409)
    // -------------------------------------------------------------
    {
      console.log('Running Test 12: Concurrent duplicate transaction ID race condition...');
      const pngBuf = makeValidPngBuffer();
      const targetUtr = 'P6-UTR-RACE-DUPLICATE';

      // Launch 2 parallel requests with the same UTR from Team 2
      const [p1, p2] = await Promise.all([
        uploadRequest(
          'POST',
          '/api/payments/submit-proof',
          { transactionId: targetUtr },
          { fieldname: 'screenshot', filename: 'p1.png', contentType: 'image/png', buffer: pngBuf },
          leader2Token
        ),
        uploadRequest(
          'POST',
          '/api/payments/submit-proof',
          { transactionId: targetUtr },
          { fieldname: 'screenshot', filename: 'p2.png', contentType: 'image/png', buffer: pngBuf },
          leader2Token
        ),
      ]);

      const statuses = [p1.status, p2.status].sort();
      assert(
        statuses[0] === 201 && statuses[1] === 409,
        `Expected exactly one 201 and one 409, got ${statuses[0]} and ${statuses[1]}`
      );
      console.log('  PASS: Concurrent duplicate transaction ID strictly yielded one 201 and one 409.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 13: Unauthorized QR and screenshot access (cross-team 403, authorized 200 with private, no-store)
    // -------------------------------------------------------------
    {
      console.log('Running Test 13: Unauthorized QR and screenshot access...');
      // Cross-team screenshot access: Leader 3 tries to stream Team 1's payment screenshot
      const crossRes = await request('GET', `/api/payments/${team1PaymentId}/screenshot`, null, leader3Token);
      assert(crossRes.status === 403, `Expected 403 for cross-team screenshot access, got ${crossRes.status}`);

      // Authorized screenshot access by Team 1 leader
      const authRes = await request('GET', `/api/payments/${team1PaymentId}/screenshot`, null, leader1Token);
      assert(authRes.status === 200, `Expected 200 for authorized team leader, got ${authRes.status}`);
      assert(
        authRes.headers['cache-control'] === 'private, no-store',
        `Expected Cache-Control: private, no-store, got ${authRes.headers['cache-control']}`
      );

      // Authorized QR access
      const qrRes = await request('GET', '/api/settings/payment-qr', null, leader1Token);
      assert(qrRes.status === 200, `Expected 200 for QR access, got ${qrRes.status}`);
      assert(
        qrRes.headers['cache-control'] === 'private, no-store',
        `Expected Cache-Control: private, no-store, got ${qrRes.headers['cache-control']}`
      );
      console.log('  PASS: Protected assets enforce access control and private, no-store caching.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 14: Admin payment verification transaction consistency (atomicity of payment + team)
    // -------------------------------------------------------------
    {
      console.log('Running Test 14: Admin payment verification transaction consistency...');
      const res = await request('PATCH', `/api/payments/${team1PaymentId}/verify`, {}, adminToken);
      assert(res.status === 200, `Expected 200 for verification, got ${res.status}`);
      assert(res.body.success === true, 'Expected success === true');
      assert(res.body.data.payment.status === 'Verified', 'Expected payment status Verified');

      // Verify Team atomic update
      const t1Fresh = await Team.findById(team1._id);
      assert(t1Fresh.paymentStatus === 'Verified', 'Expected team.paymentStatus === Verified');
      assert(t1Fresh.currentRound === 2, `Expected team.currentRound === 2, got ${t1Fresh.currentRound}`);

      // Verify post-commit Notification created
      const notif = await Notification.findOne({
        recipientTeam: team1._id,
        category: 'payment',
      });
      assert(notif !== null, 'Expected post-commit team notification for verified payment');
      console.log('  PASS: Payment verification atomic commit & notification confirmed.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 15: Admin payment rejection flow (rejection reason stored, status: 'Rejected')
    // -------------------------------------------------------------
    let team2Payment = await Payment.findOne({ team: team2._id, status: 'Submitted' });
    {
      console.log('Running Test 15: Admin payment rejection flow...');
      assert(team2Payment !== null, 'Expected Team 2 payment from Test 12');

      const res = await request(
        'PATCH',
        `/api/payments/${team2Payment._id}/reject`,
        { rejectionReason: 'UTR screenshot is blurred and transaction reference is unreadable.' },
        adminToken
      );

      assert(res.status === 200, `Expected 200 for rejection, got ${res.status}`);
      assert(res.body.data.payment.status === 'Rejected', 'Expected status Rejected');
      assert(
        res.body.data.payment.rejectionReason.includes('blurred'),
        'Expected rejectionReason stored'
      );

      const t2Fresh = await Team.findById(team2._id);
      assert(t2Fresh.paymentStatus === 'Rejected', 'Expected team.paymentStatus === Rejected');
      console.log('  PASS: Payment rejection audit flow completed.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 16: Resubmission after rejection (fresh transaction ID succeeds 201; audit record preserved)
    // -------------------------------------------------------------
    {
      console.log('Running Test 16: Resubmission after rejection...');
      const pngBuf = makeValidPngBuffer();
      const res = await uploadRequest(
        'POST',
        '/api/payments/submit-proof',
        { transactionId: 'P6-UTR-RESUBMIT-FRESH' },
        { fieldname: 'screenshot', filename: 'fresh_utr.png', contentType: 'image/png', buffer: pngBuf },
        leader2Token
      );

      assert(res.status === 201, `Expected 201 for resubmission, got ${res.status}`);

      // Confirm both payments exist in DB for audit trail
      const team2Payments = await Payment.find({ team: team2._id }).sort({ createdAt: 1 });
      assert(team2Payments.length === 2, `Expected 2 payment records, found ${team2Payments.length}`);
      assert(team2Payments[0].status === 'Rejected', 'First record preserved as Rejected');
      assert(team2Payments[1].status === 'Submitted', 'Second record stored as Submitted');

      // Now verify this second payment so Team 2 can also reach Round 2
      await request('PATCH', `/api/payments/${team2Payments[1]._id}/verify`, {}, adminToken);

      console.log('  PASS: Resubmission succeeded and full audit trail preserved.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 17: Duplicate verified transaction ID rejection (409)
    // -------------------------------------------------------------
    {
      console.log('Running Test 17: Duplicate verified transaction ID rejection (409)...');
      const pngBuf = makeValidPngBuffer();

      // Create Team 4 (pending payment) to attempt submitting the already verified UTR
      const leader4 = await User.create({
        fullName: 'Team 4 Leader',
        email: `${testEmailPrefix}t4_ldr@srit.ac.in`,
        passwordHash: dummyHash,
        role: 'student',
        isVerified: true,
        college: 'SRIT',
        department: 'CSE',
        year: 3,
      });
      const team4 = await Team.create({
        teamId: 'T-P6-04',
        teamName: 'P6 Team Delta',
        teamNameNormalized: 'p6 team delta',
        inviteCode: 'P6INV4',
        domain: 'Cloud',
        college: 'SRIT',
        leader: leader4._id,
        members: [leader4._id],
        isLocked: true,
        currentRound: 1,
        status: 'Qualified for Next Round',
        paymentStatus: 'Pending',
        paymentAmount: 500,
      });
      leader4.team = team4._id;
      await leader4.save();
      const leader4Token = makeToken(leader4);

      // Try to submit Team 1's already verified transaction ID
      const res = await uploadRequest(
        'POST',
        '/api/payments/submit-proof',
        { transactionId: 'P6-UTR-VALID-1001' },
        { fieldname: 'screenshot', filename: 'replay.png', contentType: 'image/png', buffer: pngBuf },
        leader4Token
      );
      assert(res.status === 409, `Expected 409 for reusing verified UTR, got ${res.status}`);
      console.log('  PASS: Replay of verified transaction ID rejected with 409.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 18: Round 2 gated on verified payment (unverified receives 403)
    // -------------------------------------------------------------
    {
      console.log('Running Test 18: Round 2 gated on verified payment (403)...');
      const zipBuf = makeValidZipBuffer();
      // Team 3 has NOT verified payment
      const res = await uploadRequest(
        'POST',
        '/api/submissions/round2',
        {
          title: 'Unverified Team Round 2',
          languages: 'Python',
          frameworks: 'Flask',
          toolsTechnologies: 'Docker',
          implementationApproach: 'This is a detailed implementation approach with over twenty characters.',
          technicalArchitecture: 'This is a detailed technical architecture with over twenty characters.',
        },
        { fieldname: 'document', filename: 'proto.zip', contentType: 'application/zip', buffer: zipBuf },
        leader3Token
      );
      assert(res.status === 403, `Expected 403 for unverified payment team, got ${res.status}`);
      console.log('  PASS: Unverified team strictly gated out of Round 2 with 403.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 19: Round 2 deadline enforcement (400)
    // -------------------------------------------------------------
    {
      console.log('Running Test 19: Round 2 deadline enforcement...');
      const zipBuf = makeValidZipBuffer();
      const fields = {
        title: 'P6 Alpha Prototype',
        languages: 'Python, TypeScript',
        frameworks: 'FastAPI, React',
        toolsTechnologies: 'Docker, AWS',
        implementationApproach: 'Full prototype architecture ready with extensive background inference pipelines.',
        technicalArchitecture: 'Microservices architecture with Redis queue and distributed worker nodes.',
      };

      // Part A: round2Open === false
      settings.round2Open = false;
      await settings.save();

      const resClosed = await uploadRequest(
        'POST',
        '/api/submissions/round2',
        fields,
        { fieldname: 'document', filename: 'proto.zip', contentType: 'application/zip', buffer: zipBuf },
        leader1Token
      );
      assert(resClosed.status === 400, `Expected 400 when round2Open === false, got ${resClosed.status}`);

      // Part B: past round2Deadline
      settings.round2Open = true;
      settings.round2Deadline = new Date(Date.now() - 3600000); // 1 hour ago
      await settings.save();

      const resPast = await uploadRequest(
        'POST',
        '/api/submissions/round2',
        fields,
        { fieldname: 'document', filename: 'proto.zip', contentType: 'application/zip', buffer: zipBuf },
        leader1Token
      );
      assert(resPast.status === 400, `Expected 400 after round2Deadline, got ${resPast.status}`);

      // Restore open deadline
      settings.round2Deadline = null;
      await settings.save();

      console.log('  PASS: Round 2 deadline and closed status enforced with 400.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 20: Round 2 invalid file signature rejection (400)
    // -------------------------------------------------------------
    {
      console.log('Running Test 20: Round 2 invalid file signature rejection (400)...');
      const fakeZipBuf = Buffer.from('NOT_A_VALID_ZIP_OR_PDF_OR_DOCX_FILE');
      const res = await uploadRequest(
        'POST',
        '/api/submissions/round2',
        {
          title: 'P6 Alpha Prototype',
          languages: 'Python',
          frameworks: 'Django',
          toolsTechnologies: 'PostgreSQL',
          implementationApproach: 'Approach details with sufficient length for valid payload verification.',
          technicalArchitecture: 'Architecture details with sufficient length for valid payload verification.',
        },
        { fieldname: 'document', filename: 'corrupted.zip', contentType: 'application/zip', buffer: fakeZipBuf },
        leader1Token
      );
      assert(res.status === 400, `Expected 400 for invalid file signature, got ${res.status}`);
      console.log('  PASS: Invalid file signature rejected with 400.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 21: Round 2 path traversal attack prevention
    // -------------------------------------------------------------
    {
      console.log('Running Test 21: Round 2 path traversal attack prevention...');
      const { resolveContainedFilePath } = require('../src/utils/fileSecurity');
      const uploadDir = path.resolve(__dirname, '../uploads/submissions/round2');

      let thrown = false;
      try {
        resolveContainedFilePath(uploadDir, '../../etc/passwd');
      } catch (err) {
        thrown = true;
      }
      assert(thrown === true, 'Expected path traversal to throw security error');
      console.log('  PASS: Path traversal attempts strictly blocked.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 22: Round 2 file size limit >25MB (400)
    // -------------------------------------------------------------
    {
      console.log('Running Test 22: Round 2 file size limit >25MB (400)...');
      const hugeBuf = Buffer.alloc(26 * 1024 * 1024); // 26 MB
      hugeBuf[0] = 0x50; hugeBuf[1] = 0x4b; hugeBuf[2] = 0x03; hugeBuf[3] = 0x04;
      const res = await uploadRequest(
        'POST',
        '/api/submissions/round2',
        {
          title: 'P6 Alpha Huge Prototype',
          languages: 'Python',
          frameworks: 'Django',
          toolsTechnologies: 'PostgreSQL',
          implementationApproach: 'Approach details with sufficient length for valid payload verification.',
          technicalArchitecture: 'Architecture details with sufficient length for valid payload verification.',
        },
        { fieldname: 'document', filename: 'huge.zip', contentType: 'application/zip', buffer: hugeBuf },
        leader1Token
      );
      assert(res.status === 400, `Expected 400 for >25MB file, got ${res.status}`);
      console.log('  PASS: >25MB file rejected with 400.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 23: Successful Round 2 submission (201, round: 2, status: 'Under Review')
    // -------------------------------------------------------------
    let r2SubmissionId = null;
    {
      console.log('Running Test 23: Successful Round 2 submission (201)...');
      const zipBuf = makeValidZipBuffer();
      const res = await uploadRequest(
        'POST',
        '/api/submissions/round2',
        {
          title: 'P6 Alpha Prototype Implementation',
          languages: 'Python, JavaScript',
          frameworks: 'React, Node.js, PyTorch',
          toolsTechnologies: 'Docker, MongoDB Atlas',
          implementationApproach: 'Edge processing implemented using OpenCV and PyTorch mobile runtime.',
          technicalArchitecture: 'End-to-end telemetry and inference microservice pipeline with secure stream.',
          demoLink: 'https://github.com/innovathon-2026/p6-alpha-demo',
        },
        { fieldname: 'document', filename: 'prototype_v1.zip', contentType: 'application/zip', buffer: zipBuf },
        leader1Token
      );

      assert(res.status === 201, `Expected 201 but got ${res.status} (${JSON.stringify(res.body)})`);
      assert(res.body.success === true, 'Expected success === true');
      assert(res.body.data.submission.round === 2, 'Expected round === 2');
      assert(res.body.data.submission.status === 'Under Review', 'Expected status Under Review');
      assert(res.body.data.submission.files.length === 1, 'Expected 1 stored file');
      r2SubmissionId = res.body.data.submission._id;

      console.log('  PASS: Round 2 submission created with all technical fields and file.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 24: Round 2 file replacement rollback protection (failed edit keeps previous file and DB record)
    // -------------------------------------------------------------
    {
      console.log('Running Test 24: Round 2 file replacement rollback protection...');
      const r2Initial = await Submission.findById(r2SubmissionId);
      const initialStoredFile = r2Initial.files[0].storedName;

      // Attempt edit with invalid file signature
      const fakeBuf = Buffer.from('FAKE_SIGNATURE_SHOULD_FAIL');
      const res = await uploadRequest(
        'PUT',
        '/api/submissions/round2',
        {
          title: 'P6 Alpha Prototype Updated',
          languages: 'Python, Rust',
          frameworks: 'FastAPI',
          toolsTechnologies: 'Docker',
          implementationApproach: 'Updated approach with sufficient length for valid payload verification.',
          technicalArchitecture: 'Updated architecture with sufficient length for valid payload verification.',
        },
        { fieldname: 'document', filename: 'corrupted.zip', contentType: 'application/zip', buffer: fakeBuf },
        leader1Token
      );

      assert(res.status === 400, `Expected 400 for corrupted edit file, got ${res.status}`);

      // Verify that database record still holds the original file and title
      const r2AfterFailed = await Submission.findById(r2SubmissionId);
      assert(r2AfterFailed.title === 'P6 Alpha Prototype Implementation', 'Original title preserved');
      assert(r2AfterFailed.files[0].storedName === initialStoredFile, 'Original stored file preserved');

      console.log('  PASS: Failed edit rolled back safely preserving previous valid submission.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 25: Round 2 mentor review (status transitions to 'Feedback Provided')
    // -------------------------------------------------------------
    {
      console.log('Running Test 25: Round 2 mentor review and feedback...');
      const res = await request(
        'POST',
        `/api/mentor/submissions/${r2SubmissionId}/feedback`,
        { comment: 'Outstanding progress on the PyTorch inference optimization. Edge latency is very low.' },
        mentorToken
      );

      assert(res.status === 200, `Expected 200 for mentor feedback, got ${res.status}`);
      assert(res.body.data.submission.status === 'Feedback Provided', 'Expected status Feedback Provided');
      assert(res.body.data.submission.mentorFeedback.length === 1, 'Expected 1 feedback entry');
      console.log('  PASS: Mentor feedback added and submission transitioned to Feedback Provided.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 26: Common Round 3 fee configuration & Round 2 evaluation (200)
    // -------------------------------------------------------------
    {
      console.log('Running Test 26: Common Round 3 fee configuration & Round 2 evaluation (200)...');
      // Subtest A: Reject individual fee override in batch evaluation payload
      const badPayload = {
        teams: [
          { teamId: team1._id.toString(), action: 'advance', paymentAmount: 1500 },
        ],
      };
      const badRes = await request('POST', '/api/admin/rounds/round2/evaluate', badPayload, adminToken);
      assert(badRes.status === 400, `Expected 400 for individual team payment amount, got ${badRes.status}`);

      // Subtest B: Configure common Round 3 fee = ₹1000 in settings
      const feeRes = await request('PUT', '/api/settings/round3-fee', { round3Fee: 1000 }, adminToken);
      assert(feeRes.status === 200, `Expected 200 for common Round 3 fee update, got ${feeRes.status} (${JSON.stringify(feeRes.body)})`);
      assert(feeRes.body.data.round3Fee === 1000, 'Expected round3Fee === 1000');

      // Subtest C: Advance Team 1 to Round 3 using common fee
      const payload = {
        teams: [
          { teamId: team1._id.toString(), action: 'advance' },
        ],
      };
      const res = await request('POST', '/api/admin/rounds/round2/evaluate', payload, adminToken);
      assert(res.status === 200, `Expected 200 for evaluation, got ${res.status}`);

      const t1Fresh = await Team.findById(team1._id);
      assert(t1Fresh.currentRound === 3, `Expected team.currentRound === 3, got ${t1Fresh.currentRound}`);
      assert(t1Fresh.status === 'Qualified for Next Round', `Expected Qualified for Next Round, got ${t1Fresh.status}`);
      assert(t1Fresh.round3PaymentAmount === 1000, `Expected round3PaymentAmount 1000, got ${t1Fresh.round3PaymentAmount}`);
      assert(t1Fresh.round3PaymentStatus === 'Pending', `Expected round3PaymentStatus Pending, got ${t1Fresh.round3PaymentStatus}`);

      // Subtest D: Fee locking: once Round 3 advancement has begun, Round 3 fee cannot be changed
      const lockAttempt = await request('PUT', '/api/settings/round3-fee', { round3Fee: 1200 }, adminToken);
      assert(lockAttempt.status === 400, `Expected 400 for updating locked Round 3 fee, got ${lockAttempt.status}`);
      const feeQuery = await request('GET', '/api/settings/round3-fee', null, adminToken);
      assert(feeQuery.status === 200, `Expected 200 for fee query, got ${feeQuery.status}`);
      assert(feeQuery.body.data.isLocked === true, 'Expected isLocked === true for Round 3 fee');

      console.log('  PASS: Common Round 3 fee configured, applied on advancement, and locked.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 27: Round 3 payment eligibility & cross-round duplicate UTR rejection
    // -------------------------------------------------------------
    {
      console.log('Running Test 27: Round 3 payment eligibility & cross-round duplicate UTR rejection...');
      const pngBuf = makeValidPngBuffer();

      // Subtest A: Non-Round 3 team attempts to submit Round 3 payment (400)
      const resIneligible = await uploadRequest(
        'POST',
        '/api/payments/submit',
        { transactionId: 'P6-UTR-R3-INELIGIBLE', round: '3' },
        { fieldname: 'screenshot', filename: 'ss.png', contentType: 'image/png', buffer: pngBuf },
        leader3Token
      );
      assert(resIneligible.status === 400, `Expected 400 for non-Round 3 team payment, got ${resIneligible.status}`);

      // Subtest B: Cross-round duplicate transaction ID rejection (reusing Round 2 verified UTR P6-UTR-VALID-1001 in Round 3)
      const resDuplicateCrossRound = await uploadRequest(
        'POST',
        '/api/payments/submit',
        { transactionId: 'P6-UTR-VALID-1001', round: '3' },
        { fieldname: 'screenshot', filename: 'ss.png', contentType: 'image/png', buffer: pngBuf },
        leader1Token
      );
      assert(resDuplicateCrossRound.status === 409, `Expected 409 for reusing verified UTR across rounds, got ${resDuplicateCrossRound.status}`);

      console.log('  PASS: Ineligible Round 3 payment and cross-round duplicate UTRs properly rejected.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 28: Round 3 payment submission & independent audit trail (201, round: 3)
    // -------------------------------------------------------------
    let r3PaymentId;
    {
      console.log('Running Test 28: Round 3 payment submission & independent audit trail (201, round: 3)...');
      const pngBuf = makeValidPngBuffer();
      const res = await uploadRequest(
        'POST',
        '/api/payments/submit',
        { transactionId: 'P6-UTR-R3-TX1', round: '3' },
        { fieldname: 'screenshot', filename: 'r3_receipt.png', contentType: 'image/png', buffer: pngBuf },
        leader1Token
      );

      assert(res.status === 201, `Expected 201 for Round 3 payment submission, got ${res.status}`);
      assert(res.body.data.payment.round === 3, 'Expected payment.round === 3');
      assert(res.body.data.payment.amount === 1000, `Expected amount 1000, got ${res.body.data.payment.amount}`);
      assert(res.body.data.payment.status === 'Submitted', 'Expected status Submitted');
      r3PaymentId = res.body.data.payment._id;

      const t1Fresh = await Team.findById(team1._id);
      assert(t1Fresh.round3PaymentStatus === 'Submitted', 'Expected team.round3PaymentStatus === Submitted');
      // Preserved Round 2 paymentStatus
      assert(t1Fresh.paymentStatus === 'Verified', 'Expected Round 2 paymentStatus to remain Verified');

      // Verify Student query returns independent round status
      const resDetails = await request('GET', '/api/payments/my-team?round=3', null, leader1Token);
      assert(resDetails.status === 200, `Expected 200 for details query, got ${resDetails.status}`);
      assert(resDetails.body.data.round3PaymentStatus === 'Submitted', 'Expected round3PaymentStatus Submitted in query');
      assert(resDetails.body.data.round3.paymentAmount === 1000, 'Expected round3 amount 1000');

      console.log('  PASS: Round 3 payment submitted with separate record and audit trail.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 29: Round 3 payment rejection, resubmission, and admin verification
    // -------------------------------------------------------------
    {
      console.log('Running Test 29: Round 3 payment rejection, resubmission, and admin verification...');
      // Subtest A: Admin filters payments by round=3
      const resListR3 = await request('GET', '/api/payments?round=3', null, adminToken);
      assert(resListR3.status === 200, `Expected 200 for listing Round 3 payments, got ${resListR3.status}`);
      assert(resListR3.body.data.payments.some((p) => p._id.toString() === r3PaymentId.toString()), 'Found R3 payment');

      // Subtest B: Admin rejects Round 3 payment
      const resReject = await request(
        'PATCH',
        `/api/payments/${r3PaymentId}/reject`,
        { rejectionReason: 'Screenshot unreadable or blurred.' },
        adminToken
      );
      assert(resReject.status === 200, `Expected 200 for Round 3 rejection, got ${resReject.status}`);
      const t1AfterReject = await Team.findById(team1._id);
      assert(t1AfterReject.round3PaymentStatus === 'Rejected', 'Expected team.round3PaymentStatus === Rejected');

      // Subtest C: Team 1 leader resubmits fresh Round 3 payment
      const pngBuf = makeValidPngBuffer();
      const resResubmit = await uploadRequest(
        'POST',
        '/api/payments/submit',
        { transactionId: 'P6-UTR-R3-TX2', round: '3' },
        { fieldname: 'screenshot', filename: 'r3_clear_proof.png', contentType: 'image/png', buffer: pngBuf },
        leader1Token
      );
      assert(resResubmit.status === 201, `Expected 201 for R3 resubmission, got ${resResubmit.status}`);
      const freshR3Id = resResubmit.body.data.payment._id;

      // Subtest D: Admin verifies Round 3 payment
      const resVerify = await request('PATCH', `/api/payments/${freshR3Id}/verify`, null, adminToken);
      assert(resVerify.status === 200, `Expected 200 for Round 3 verification, got ${resVerify.status}`);
      const t1AfterVerify = await Team.findById(team1._id);
      assert(t1AfterVerify.round3PaymentStatus === 'Verified', 'Expected team.round3PaymentStatus === Verified');

      console.log('  PASS: Round 3 payment rejection, resubmission, and verification verified.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 30: Round 3 venue logistics payment gating (403 when unverified, 200 when verified)
    // -------------------------------------------------------------
    {
      console.log('Running Test 30: Round 3 venue logistics payment gating (403 unverified, 200 verified)...');
      // Admin configures venue
      const venuePayload = {
        name: 'CSE Innovation Lab & Central Auditorium',
        address: 'Srinivasa Ramanujan Institute of Technology, Anantapur, AP - 515701',
        reportingTime: '08:30 AM IST',
        date: new Date(Date.now() + 86400000 * 7).toISOString(),
        instructions: 'Bring your student ID cards, development laptops, and extension cords for the 24-hr event.',
      };
      const resVenue = await request('PUT', '/api/settings/round3-venue', venuePayload, adminToken);
      assert(resVenue.status === 200, `Expected 200 for venue update, got ${resVenue.status}`);

      // Subtest A: Gating verification - Team with unverified Round 3 payment is blocked
      const dummyLeader = await User.create({
        fullName: 'Dummy R3 Leader',
        email: `${testEmailPrefix}dummy_r3@srit.ac.in`,
        passwordHash: dummyHash,
        role: 'student',
        isVerified: true,
        college: 'SRIT',
        department: 'CSE',
        year: 3,
      });
      const dummyTeam = await Team.create({
        teamId: 'T-P6-DUMMY',
        teamName: 'P6 Dummy Team',
        teamNameNormalized: 'p6 dummy team',
        inviteCode: 'P6INVD',
        domain: 'AI',
        college: 'SRIT',
        leader: dummyLeader._id,
        members: [dummyLeader._id],
        isLocked: true,
        currentRound: 3,
        status: 'Qualified for Next Round',
        paymentStatus: 'Verified',
        round3PaymentStatus: 'Pending', // Unverified!
      });
      const dummyToken = makeToken(dummyLeader);

      const resBlocked = await request('GET', '/api/settings/round3-venue', null, dummyToken);
      assert(resBlocked.status === 403, `Expected 403 for unverified Round 3 team, got ${resBlocked.status}`);

      // Clean up dummy team
      await Team.findByIdAndDelete(dummyTeam._id);
      await User.findByIdAndDelete(dummyLeader._id);

      // Subtest B: Team 1 (with verified Round 3 payment) accesses venue details successfully
      const resStudentVenue = await request('GET', '/api/settings/round3-venue', null, leader1Token);
      assert(resStudentVenue.status === 200, `Expected 200 for verified team venue query, got ${resStudentVenue.status}`);
      assert(resStudentVenue.body.data.round3Venue.name.includes('Innovation Lab'), 'Venue name matches');

      console.log('  PASS: Round 3 logistics strictly gated on verified Round 3 payment.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 31: Round 3 finalist designation & winner award
    // -------------------------------------------------------------
    {
      console.log('Running Test 31: Round 3 finalist designation & winner award...');
      const resFinalist = await request(
        'POST',
        '/api/admin/rounds/round3/evaluate',
        {
          teams: [
            { teamId: team1._id.toString(), action: 'finalist' },
            { teamId: team1._id.toString(), action: 'award', award: 'Winner' },
          ],
        },
        adminToken
      );
      assert(resFinalist.status === 200, `Expected 200 for finalist designation, got ${resFinalist.status}`);

      const roundResult = await RoundResult.findOne({ team: team1._id, round: 'Round 3' });
      assert(roundResult !== null, 'Expected RoundResult document for Round 3');
      assert(roundResult.status === 'Finalist', 'Expected status === Finalist');

      const finalResult = await RoundResult.findOne({ team: team1._id, round: 'Final' });
      assert(finalResult !== null, 'Expected RoundResult document for Final');
      assert(finalResult.award === 'Winner', 'Expected award === Winner');

      console.log('  PASS: Round 3 finalist designation and winner award recorded.\n');
      passed++;
    }

    // -------------------------------------------------------------
    // TEST 32: End-to-end database state consistency audit
    // -------------------------------------------------------------
    {
      console.log('Running Test 32: End-to-end database state consistency audit...');
      // 1. Verify Submission records strictly adhere to round 1 & 2
      const allP6Subs = await Submission.find({ team: { $in: [team1._id, team2._id, team3._id] } });
      for (const s of allP6Subs) {
        assert([1, 2].includes(s.round), `Unexpected round ${s.round} in submission`);
      }

      // 2. Verify Payments: Team 1 has distinct verified payments for Round 2 and Round 3
      const t1Payments = await Payment.find({ team: team1._id });
      const r2Payments = t1Payments.filter((p) => p.round === 2);
      const r3Payments = t1Payments.filter((p) => p.round === 3);

      assert(r2Payments.some((p) => p.status === 'Verified' && p.amount === 500), 'Round 2 payment verified with ₹500');
      assert(r3Payments.some((p) => p.status === 'Verified' && p.amount === 1000), 'Round 3 payment verified with ₹1000');

      // 3. Verify Team 1 state
      const t1Audit = await Team.findById(team1._id);
      assert(t1Audit.currentRound === 3, 'Team 1 in round 3');
      assert(t1Audit.paymentStatus === 'Verified', 'Team 1 Round 2 paymentStatus verified');
      assert(t1Audit.round3PaymentStatus === 'Verified', 'Team 1 Round 3 paymentStatus verified');
      assert(t1Audit.isLocked === true, 'Team 1 roster locked');

      console.log('  PASS: Full database state consistency audit confirmed across both rounds.\n');
      passed++;
    }

    console.log('===============================================================');
    console.log(`  Phase 6 Test Results: ${passed} PASSED, ${failed} FAILED (Total: 32)`);
    console.log('===============================================================\n');
  } catch (err) {
    console.error('\n[FATAL TEST ERROR]', err);
    failed++;
  } finally {
    if (server) server.close();
    await mongoose.connection.close();
    process.exit(failed > 0 ? 1 : 0);
  }
}

runTests();
