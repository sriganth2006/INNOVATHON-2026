/**
 * schedule_and_payment_verification.js
 * Comprehensive automated verification for INNOVATHON 2026:
 * Manual UPI Payment System (₹1,500 One-Time Fee) & Admin-Controlled Event Schedule.
 *
 * Scenarios Tested:
 * 1.  Non-shortlisted team is rejected from submitting payment (HTTP 400, "Not Eligible").
 * 2.  Shortlisted team views ₹1,500 payment requirement, QR code, UPI ID, and dynamic instructions.
 * 3.  Student leader submits UTR & screenshot; payment created with status 'Submitted'.
 * 4.  Admin previews payment screenshot via authorized stream endpoint.
 * 5.  Admin verifies payment (status 'Verified') and rejects payment with mandatory reason (status 'Rejected').
 * 6.  Verified payment promotes team to currentRound = 2, unlocking Round 2 for all team members.
 * 7.  Duplicate UTR submissions across teams are blocked (HTTP 409).
 * 8.  No second payment requested for Round 3 finalists (round3PaymentStatus: 'Not Required', amount: 0).
 * 9.  Admin changes Round 1 date (PUT /api/settings/schedule).
 * 10. Admin changes Round 2 date and Round 2 submission deadline reflects it.
 * 11. Admin changes Round 3 Day 1 and Day 2 dates.
 * 12. Updated dates returned on GET /api/settings/schedule and GET /api/settings/public.
 * 13. Non-admin student cannot modify event schedule (HTTP 403 Forbidden).
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const http = require('http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const db = require('../src/config/db');
const app = require('../src/app');

const User = require('../src/models/User');
const Team = require('../src/models/Team');
const Payment = require('../src/models/Payment');
const RoundResult = require('../src/models/RoundResult');
const HackathonSettings = require('../src/models/HackathonSettings');

const PORT = 5098;

// Minimal valid 1x1 PNG Buffer for mock screenshot upload
const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82
]);

function request(method, reqPath, body = null, token = null) {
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
        path: reqPath,
        method,
        headers,
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(raw || '{}') });
          } catch (e) {
            resolve({ status: res.statusCode, headers: res.headers, body: { raw } });
          }
        });
      }
    );

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function multipartRequest(reqPath, fields, fileField, token = null) {
  return new Promise((resolve, reject) => {
    const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);
    const crlf = '\r\n';
    let bodyBuffer = Buffer.alloc(0);

    for (const [k, v] of Object.entries(fields)) {
      const part = Buffer.from(
        `--${boundary}${crlf}Content-Disposition: form-data; name="${k}"${crlf}${crlf}${v}${crlf}`
      );
      bodyBuffer = Buffer.concat([bodyBuffer, part]);
    }

    if (fileField) {
      const fileHeader = Buffer.from(
        `--${boundary}${crlf}Content-Disposition: form-data; name="${fileField.name}"; filename="${fileField.filename}"${crlf}Content-Type: ${fileField.contentType}${crlf}${crlf}`
      );
      const fileFooter = Buffer.from(crlf);
      bodyBuffer = Buffer.concat([bodyBuffer, fileHeader, fileField.data, fileFooter]);
    }

    const closing = Buffer.from(`--${boundary}--${crlf}`);
    bodyBuffer = Buffer.concat([bodyBuffer, closing]);

    const headers = {
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': bodyBuffer.length,
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: PORT,
        path: reqPath,
        method: 'POST',
        headers,
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(raw || '{}') });
          } catch (e) {
            resolve({ status: res.statusCode, headers: res.headers, body: { raw } });
          }
        });
      }
    );
    req.on('error', reject);
    req.write(bodyBuffer);
    req.end();
  });
}

function assert(condition, message) {
  if (!condition) {
    console.error(`  FAIL: ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
  console.log(`  PASS: ${message}`);
}

async function runAllScenarios() {
  console.log('================================================================');
  console.log('INNOVATHON 2026: MANUAL UPI PAYMENT & EVENT SCHEDULE VERIFICATION');
  console.log('================================================================\n');

  const isLocal = process.argv.includes('--local') || process.env.DB_TARGET === 'local';
  const dbTarget = isLocal ? 'local' : (process.env.DB_TARGET || 'atlas');
  const uri = dbTarget === 'atlas' ? process.env.MONGO_URI : process.env.MONGO_LOCAL_URI;
  await db.connect(dbTarget, uri);

  let server;
  await new Promise((resolve, reject) => {
    server = app.listen(PORT, (err) => {
      if (err) return reject(err);
      console.log(`[TEST-SERVER] Listening on http://127.0.0.1:${PORT}`);
      resolve();
    });
  });

  const createdUserIds = [];
  const createdTeamIds = [];
  const createdPaymentIds = [];
  const createdResultIds = [];
  let originalSettingsBackup = null;

  try {
    const jwtSecret = process.env.JWT_SECRET || 'test_jwt_secret_dev';

    // Backup settings
    const existingSettings = await HackathonSettings.findOne();
    if (existingSettings) {
      originalSettingsBackup = existingSettings.toObject();
    }

    // Configure test settings
    await HackathonSettings.findOneAndUpdate(
      { key: 'default' },
      {
        $set: {
          key: 'default',
          upiId: 'innovathon2026@upi',
          paymentInstructions: '1. Scan QR code or copy UPI ID.\n2. Enter exact fee ₹1,500.\n3. Enter UTR and upload screenshot.',
          publishedRounds: ['Round 1'],
          eventSchedule: {
            round1Date: new Date('2026-12-09T09:00:00+05:30'),
            round1Description: 'Ideation Submission Deadline & PPT Screening',
            round2Date: new Date('2026-12-16T18:00:00+05:30'),
            round2Description: 'Virtual Technical Evaluation & Video Demo',
            round3Day1Date: new Date('2026-12-21T08:30:00+05:30'),
            round3Day2Date: new Date('2026-12-22T16:00:00+05:30'),
            round3Description: '24-Hour On-Campus Grand Finale Hackathon',
            round3ReportingInfo: 'Report to Main Auditorium at 08:30 AM IST with valid student ID.',
          },
        },
      },
      { upsert: true, returnDocument: 'after' }
    );

    // 1. Create Admin User
    const admin = await User.create({
      fullName: 'Test Admin Verified',
      email: `test_admin_sched_${Date.now()}@test.com`,
      passwordHash: 'HashedTestPassword123!',
      role: 'admin',
      isVerified: true,
    });
    createdUserIds.push(admin._id);
    const adminToken = jwt.sign({ id: admin._id, role: admin.role }, jwtSecret, { expiresIn: '1h' });

    // 2. Create Student Leader & Member for Team A (Shortlisted)
    const leaderA = await User.create({
      fullName: 'Student Leader Alpha',
      email: `leader_alpha_${Date.now()}@test.com`,
      mobile: '9876543210',
      passwordHash: 'HashedTestPassword123!',
      role: 'student',
      isVerified: true,
    });
    createdUserIds.push(leaderA._id);
    const leaderAToken = jwt.sign({ id: leaderA._id, role: leaderA.role }, jwtSecret, { expiresIn: '1h' });

    const memberA = await User.create({
      fullName: 'Student Member Alpha',
      email: `member_alpha_${Date.now()}@test.com`,
      passwordHash: 'HashedTestPassword123!',
      role: 'student',
      isVerified: true,
    });
    createdUserIds.push(memberA._id);
    const memberAToken = jwt.sign({ id: memberA._id, role: memberA.role }, jwtSecret, { expiresIn: '1h' });

    const teamA = await Team.create({
      teamName: `Team Alpha ${Date.now()}`,
      teamNameNormalized: `team alpha ${Date.now()}`,
      teamId: `TEAM-A-${Date.now().toString().slice(-4)}`,
      inviteCode: `INV-A-${Date.now()}`,
      leader: leaderA._id,
      members: [leaderA._id, memberA._id],
      domain: 'Artificial Intelligence',
      college: 'Alpha Institute of Tech',
      status: 'Pending',
      currentRound: 1,
      paymentStatus: 'Not Required',
      paymentAmount: 1500,
    });
    createdTeamIds.push(teamA._id);

    // 3. Create Student Leader for Team B (Not Shortlisted)
    const leaderB = await User.create({
      fullName: 'Student Leader Beta',
      email: `leader_beta_${Date.now()}@test.com`,
      passwordHash: 'HashedTestPassword123!',
      role: 'student',
      isVerified: true,
    });
    createdUserIds.push(leaderB._id);
    const leaderBToken = jwt.sign({ id: leaderB._id, role: leaderB.role }, jwtSecret, { expiresIn: '1h' });

    const teamB = await Team.create({
      teamName: `Team Beta ${Date.now()}`,
      teamNameNormalized: `team beta ${Date.now()}`,
      teamId: `TEAM-B-${Date.now().toString().slice(-4)}`,
      inviteCode: `INV-B-${Date.now()}`,
      leader: leaderB._id,
      members: [leaderB._id],
      domain: 'Cloud Computing',
      college: 'Beta Institute of Tech',
      status: 'Pending',
      currentRound: 1,
      paymentStatus: 'Not Required',
      paymentAmount: 1500,
    });
    createdTeamIds.push(teamB._id);

    // ─────────────────────────────────────────────────────────────────────────
    // SCENARIO 1: Non-shortlisted team is rejected (HTTP 400, "Not Eligible")
    // ─────────────────────────────────────────────────────────────────────────
    console.log('--- SCENARIO 1: Non-shortlisted team payment rejection ---');
    const nonShortlistedAttempt = await multipartRequest(
      '/api/payments/submit',
      { transactionId: 'UTR111222333', round: 1 },
      { name: 'screenshot', filename: 'proof.png', contentType: 'image/png', data: VALID_PNG_BUFFER },
      leaderBToken
    );
    assert(nonShortlistedAttempt.status === 400, 'Non-shortlisted team gets HTTP 400 when attempting to pay');
    assert(
      nonShortlistedAttempt.body.message?.includes('shortlist') ||
      nonShortlistedAttempt.body.message?.includes('Not Eligible') ||
      nonShortlistedAttempt.body.message?.includes('not eligible'),
      `Rejection message indicates ineligibility: "${nonShortlistedAttempt.body.message}"`
    );

    // Shortlist Team A for Round 1
    teamA.status = 'Qualified for Next Round';
    teamA.paymentStatus = 'Pending';
    await teamA.save();
    await teamA.save();

    // ─────────────────────────────────────────────────────────────────────────
    // SCENARIO 2: Shortlisted team views ₹1,500 fee, UPI ID, QR, and instructions
    // ─────────────────────────────────────────────────────────────────────────
    console.log('\n--- SCENARIO 2: Shortlisted team views payment details ---');
    const detailsRes = await request('GET', '/api/payments/my-team', null, leaderAToken);
    assert(detailsRes.status === 200, 'Shortlisted team gets HTTP 200 on /api/payments/my-team');
    assert(detailsRes.body.data.isEligible === true, 'Team is marked eligible for payment');
    assert(detailsRes.body.data.paymentAmount === 1500, 'Payment fee is exactly ₹1,500');
    assert(detailsRes.body.data.upiId === 'innovathon2026@upi', 'UPI ID matches hackathon settings');
    assert(
      detailsRes.body.data.paymentInstructions?.includes('Scan QR code'),
      'Dynamic payment instructions returned to student'
    );

    // ─────────────────────────────────────────────────────────────────────────
    // SCENARIO 3: Student leader submits UTR & screenshot; status 'Submitted'
    // ─────────────────────────────────────────────────────────────────────────
    console.log('\n--- SCENARIO 3: Student leader submits UTR & screenshot ---');
    const utrAlpha = `UTR_ALPHA_${Date.now()}`;
    const submitRes = await multipartRequest(
      '/api/payments/submit',
      { transactionId: utrAlpha, round: 1 },
      { name: 'screenshot', filename: 'alpha_screenshot.png', contentType: 'image/png', data: VALID_PNG_BUFFER },
      leaderAToken
    );
    assert(submitRes.status === 201, `Submit payment proof succeeds with HTTP 201 (got ${submitRes.status})`);
    assert(submitRes.body.data.payment?.status === 'Submitted', 'Payment status is "Submitted"');
    assert(submitRes.body.data.payment?.amount === 1500, 'Submitted payment amount is ₹1,500');
    assert(submitRes.body.data.payment?.transactionId === utrAlpha, 'Submitted UTR matches');
    const paymentAId = submitRes.body.data.payment?._id;
    createdPaymentIds.push(paymentAId);

    // Verify team status updated to Submitted
    const updatedTeamA = await Team.findById(teamA._id);
    assert(updatedTeamA.paymentStatus === 'Submitted', 'Team paymentStatus updated to "Submitted"');

    // ─────────────────────────────────────────────────────────────────────────
    // SCENARIO 4: Admin previews payment screenshot via authorized stream endpoint
    // ─────────────────────────────────────────────────────────────────────────
    console.log('\n--- SCENARIO 4: Admin previews payment screenshot ---');
    const streamRes = await request('GET', `/api/payments/${paymentAId}/screenshot`, null, adminToken);
    assert(streamRes.status === 200, `Admin screenshot stream returns HTTP 200 (got ${streamRes.status})`);
    assert(
      streamRes.headers['content-type']?.includes('image'),
      `Content-Type is image/* (got ${streamRes.headers['content-type']})`
    );

    // ─────────────────────────────────────────────────────────────────────────
    // SCENARIO 5: Admin rejects payment with reason, then verifies re-submission
    // ─────────────────────────────────────────────────────────────────────────
    console.log('\n--- SCENARIO 5: Admin rejects payment with mandatory reason ---');
    // Test rejection without reason (fails validation)
    const rejectNoReason = await request('PATCH', `/api/payments/${paymentAId}/reject`, {}, adminToken);
    assert(rejectNoReason.status === 400, 'Rejection without reason returns HTTP 400');

    // Reject with reason
    const rejectionReason = 'Incorrect amount paid or blurry screenshot. Please resubmit.';
    const rejectRes = await request('PATCH', `/api/payments/${paymentAId}/reject`, { rejectionReason }, adminToken);
    assert(rejectRes.status === 200, 'Admin rejects payment with HTTP 200');
    assert(rejectRes.body.data.payment?.status === 'Rejected', 'Payment status marked "Rejected"');
    assert(
      rejectRes.body.data.payment?.rejectionReason === rejectionReason,
      'Rejection reason recorded on payment'
    );

    // Team paymentStatus is now Rejected, team remains in Round 1
    const rejectedTeamA = await Team.findById(teamA._id);
    assert(rejectedTeamA.paymentStatus === 'Rejected', 'Team paymentStatus is "Rejected"');
    assert(rejectedTeamA.currentRound === 1, 'Rejected team is not promoted to Round 2');

    // Re-submit payment proof
    const utrAlpha2 = `UTR_ALPHA2_${Date.now()}`;
    const resubmitRes = await multipartRequest(
      '/api/payments/submit',
      { transactionId: utrAlpha2, round: 1 },
      { name: 'screenshot', filename: 'alpha_clean.png', contentType: 'image/png', data: VALID_PNG_BUFFER },
      leaderAToken
    );
    assert(resubmitRes.status === 201, 'Re-submission succeeds with HTTP 201');
    const paymentA2Id = resubmitRes.body.data.payment?._id;
    createdPaymentIds.push(paymentA2Id);

    // Admin verifies payment
    const verifyRes = await request('PATCH', `/api/payments/${paymentA2Id}/verify`, {}, adminToken);
    assert(verifyRes.status === 200, 'Admin verifies payment with HTTP 200');
    assert(verifyRes.body.data.payment?.status === 'Verified', 'Payment status marked "Verified"');

    // ─────────────────────────────────────────────────────────────────────────
    // SCENARIO 6: Verified payment promotes team to Round 2; unlocks for all members
    // ─────────────────────────────────────────────────────────────────────────
    console.log('\n--- SCENARIO 6: Team promoted to Round 2; unlocks for leader and members ---');
    const verifiedTeamA = await Team.findById(teamA._id);
    assert(verifiedTeamA.paymentStatus === 'Verified', 'Team paymentStatus is "Verified"');
    assert(verifiedTeamA.currentRound === 2, 'Team currentRound promoted to 2');

    // Member checks payment status
    const memberCheck = await request('GET', '/api/payments/my-team', null, memberAToken);
    assert(memberCheck.status === 200, 'Team member accesses payment status with HTTP 200');
    assert(memberCheck.body.data.paymentStatus === 'Verified', 'Member sees status "Verified"');
    assert(memberCheck.body.data.displayStatus === 'Payment Successful', 'Member sees displayStatus: "Payment Successful"');

    // ─────────────────────────────────────────────────────────────────────────
    // SCENARIO 7: Duplicate UTR submissions across teams blocked (HTTP 409)
    // ─────────────────────────────────────────────────────────────────────────
    console.log('\n--- SCENARIO 7: Duplicate UTR submissions blocked ---');
    // Shortlist Team B
    teamB.status = 'Qualified for Next Round';
    teamB.paymentStatus = 'Pending';
    await teamB.save();

    // Leader B tries to reuse Leader A's verified UTR
    const duplicateAttempt = await multipartRequest(
      '/api/payments/submit',
      { transactionId: utrAlpha2, round: 1 },
      { name: 'screenshot', filename: 'fake_proof.png', contentType: 'image/png', data: VALID_PNG_BUFFER },
      leaderBToken
    );
    assert(duplicateAttempt.status === 409, `Duplicate UTR blocked with HTTP 409 (got ${duplicateAttempt.status})`);

    // ─────────────────────────────────────────────────────────────────────────
    // SCENARIO 8: Round 3 Finalists: zero second payment (round3PaymentStatus: 'Not Required')
    // ─────────────────────────────────────────────────────────────────────────
    console.log('\n--- SCENARIO 8: Round 3 Finalists have zero second payment ---');
    // Advance Team A to Round 3 as Finalist via round2 evaluation
    const evaluateR2Res = await request(
      'POST',
      '/api/admin/rounds/round2/evaluate',
      { teams: [{ teamId: teamA.teamId, action: 'advance' }] },
      adminToken
    );
    assert(evaluateR2Res.status === 200, 'Round 2 advance succeeds with HTTP 200');

    const finalistTeamA = await Team.findById(teamA._id);
    assert(finalistTeamA.currentRound === 3, 'Team advanced to currentRound = 3');
    assert(finalistTeamA.status === 'Finalist', 'Team status is "Finalist"');
    assert(
      finalistTeamA.round3PaymentStatus === 'Not Required',
      'round3PaymentStatus is explicitly "Not Required"'
    );
    assert(finalistTeamA.round3PaymentAmount === 0, 'round3PaymentAmount is 0 (No extra fee)');

    // Finalist accesses Round 3 venue logistics
    const venueCheck = await request('GET', '/api/settings/round3-venue', null, leaderAToken);
    assert(venueCheck.status === 200, 'Finalist accesses Round 3 venue logistics with HTTP 200');
    assert(venueCheck.body.data.round3Venue !== undefined, 'round3Venue data returned for Round 3 Finalist');

    // ─────────────────────────────────────────────────────────────────────────
    // SCENARIO 9: Admin changes Round 1 date (PUT /api/settings/schedule)
    // ─────────────────────────────────────────────────────────────────────────
    console.log('\n--- SCENARIO 9: Admin changes Round 1 date ---');
    const newR1Date = '2026-12-10T10:00:00+05:30';
    const scheduleUpdate1 = await request(
      'PUT',
      '/api/settings/schedule',
      {
        round1Date: newR1Date,
        round1Description: 'Updated Ideation Submission Deadline',
      },
      adminToken
    );
    assert(scheduleUpdate1.status === 200, 'Schedule update returns HTTP 200');
    assert(
      new Date(scheduleUpdate1.body.data.eventSchedule.round1Date).toISOString() === new Date(newR1Date).toISOString(),
      'Round 1 date updated in eventSchedule'
    );

    // ─────────────────────────────────────────────────────────────────────────
    // SCENARIO 10: Admin changes Round 2 date and Round 2 submission deadline reflects it
    // ─────────────────────────────────────────────────────────────────────────
    console.log('\n--- SCENARIO 10: Admin changes Round 2 date & deadline synchronization ---');
    const newR2Date = '2026-12-18T18:00:00+05:30';
    const scheduleUpdate2 = await request(
      'PUT',
      '/api/settings/schedule',
      {
        round2Date: newR2Date,
        round2Description: 'Updated Virtual Technical Evaluation & Video Demo',
      },
      adminToken
    );
    assert(scheduleUpdate2.status === 200, 'Round 2 schedule update returns HTTP 200');

    // Verify settingsController synchronized round 2 date
    const verifiedSettings = await HackathonSettings.findOne();
    assert(
      new Date(verifiedSettings.eventSchedule.round2Date).toISOString() === new Date(newR2Date).toISOString(),
      'eventSchedule.round2Date matches updated date'
    );
    const r2DeadlineFromImportantDates = verifiedSettings.importantDates.find((d) => d.label?.includes('Round 2'));
    assert(
      new Date(r2DeadlineFromImportantDates.date).toISOString() === new Date(newR2Date).toISOString(),
      'importantDates synchronized automatically for Round 2'
    );

    // ─────────────────────────────────────────────────────────────────────────
    // SCENARIO 11: Admin changes Round 3 Day 1 and Day 2 dates
    // ─────────────────────────────────────────────────────────────────────────
    console.log('\n--- SCENARIO 11: Admin changes Round 3 Day 1 and Day 2 dates ---');
    const newR3Day1 = '2026-12-22T08:30:00+05:30';
    const newR3Day2 = '2026-12-23T16:00:00+05:30';
    const scheduleUpdate3 = await request(
      'PUT',
      '/api/settings/schedule',
      {
        round3Day1Date: newR3Day1,
        round3Day2Date: newR3Day2,
        round3ReportingInfo: 'Report to Main Auditorium at 08:00 AM IST with ID cards.',
      },
      adminToken
    );
    assert(scheduleUpdate3.status === 200, 'Round 3 schedule update returns HTTP 200');
    assert(
      new Date(scheduleUpdate3.body.data.eventSchedule.round3Day1Date).toISOString() === new Date(newR3Day1).toISOString(),
      'Round 3 Day 1 date updated'
    );
    assert(
      new Date(scheduleUpdate3.body.data.eventSchedule.round3Day2Date).toISOString() === new Date(newR3Day2).toISOString(),
      'Round 3 Day 2 date updated'
    );
    assert(
      scheduleUpdate3.body.data.eventSchedule.round3ReportingInfo === 'Report to Main Auditorium at 08:00 AM IST with ID cards.',
      'Reporting info updated'
    );

    // ─────────────────────────────────────────────────────────────────────────
    // SCENARIO 12: Updated dates returned on GET /api/settings/schedule and public
    // ─────────────────────────────────────────────────────────────────────────
    console.log('\n--- SCENARIO 12: Updated dates verified via GET endpoints ---');
    const getScheduleRes = await request('GET', '/api/settings/schedule');
    assert(getScheduleRes.status === 200, 'GET /api/settings/schedule returns HTTP 200');
    assert(
      new Date(getScheduleRes.body.data.eventSchedule.round3Day1Date).toISOString() === new Date(newR3Day1).toISOString(),
      'GET /api/settings/schedule returns latest Round 3 Day 1 date'
    );

    const getPublicRes = await request('GET', '/api/settings/public');
    assert(getPublicRes.status === 200, 'GET /api/settings/public returns HTTP 200');
    assert(
      new Date(getPublicRes.body.data.eventSchedule.round3Day2Date).toISOString() === new Date(newR3Day2).toISOString(),
      'GET /api/settings/public returns latest Round 3 Day 2 date'
    );
    assert(
      getPublicRes.body.data.paymentInstructions?.includes('Scan QR code'),
      'GET /api/settings/public returns payment instructions'
    );

    // ─────────────────────────────────────────────────────────────────────────
    // SCENARIO 13: Non-admin student cannot modify event schedule (HTTP 403)
    // ─────────────────────────────────────────────────────────────────────────
    console.log('\n--- SCENARIO 13: Non-admin student cannot modify event schedule ---');
    const studentTamperAttempt = await request(
      'PUT',
      '/api/settings/schedule',
      { round1Date: '2027-01-01T00:00:00+05:30' },
      leaderAToken
    );
    assert(
      studentTamperAttempt.status === 403,
      `Student schedule tampering rejected with HTTP 403 (got ${studentTamperAttempt.status})`
    );

    console.log('\n================================================================');
    console.log('ALL 13 VERIFICATION SCENARIOS PASSED SUCCESSFULLY!');
    console.log('================================================================');
  } finally {
    // Cleanup created test records
    console.log('\n[CLEANUP] Cleaning up created test entities...');
    try {
      if (createdPaymentIds.length > 0) {
        await Payment.deleteMany({ _id: { $in: createdPaymentIds } });
      }
      if (createdTeamIds.length > 0) {
        await Team.deleteMany({ _id: { $in: createdTeamIds } });
      }
      if (createdUserIds.length > 0) {
        await User.deleteMany({ _id: { $in: createdUserIds } });
      }
      if (createdResultIds.length > 0) {
        await RoundResult.deleteMany({ _id: { $in: createdResultIds } });
      }

      // Restore original settings
      if (originalSettingsBackup) {
        delete originalSettingsBackup._id;
        delete originalSettingsBackup.__v;
        await HackathonSettings.findOneAndUpdate({}, { $set: originalSettingsBackup });
        console.log('[CLEANUP] HackathonSettings restored to original state.');
      }
    } catch (cleanErr) {
      console.error('[CLEANUP ERROR]:', cleanErr.message);
    }

    if (server) {
      await new Promise((resolve) => server.close(resolve));
      console.log('[TEST-SERVER] Closed.');
    }
    await db.disconnect();
    console.log('[DATABASE] Disconnected.');
  }
}

runAllScenarios()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Test Suite Failed:', err);
    process.exit(1);
  });
