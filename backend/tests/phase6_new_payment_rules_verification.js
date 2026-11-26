/**
 * phase6_new_payment_rules_verification.js
 * Verification script for INNOVATHON 2026 One-Time ₹1,500 Payment Rules:
 *
 * 1. Non-shortlisted team is rejected when attempting to submit payment (HTTP 400).
 * 2. Shortlisted team successfully retrieves payment details with ₹1,500 fee.
 * 3. Payment submission creates Payment record and updates team status to 'Submitted'.
 * 4. Failed payment ('Rejected') does not unlock Round 2.
 * 5. Duplicate UTR submission across teams is rejected (HTTP 409).
 * 6. Successful payment verification sets paymentStatus = 'Verified', advances team to Round 2.
 * 7. Once verified, team cannot submit another payment (prevented with HTTP 400).
 * 8. Advancing verified team to Round 3 sets currentRound = 3, status = 'Finalist', and round3PaymentStatus = 'Not Required' (0 second payment).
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

const PORT = 5099;

function request(method, reqPath, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : '';
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload),
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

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
            resolve({ status: res.statusCode, body: JSON.parse(raw || '{}') });
          } catch (e) {
            resolve({ status: res.statusCode, body: { raw } });
          }
        });
      }
    );

    req.on('error', reject);
    if (payload) req.write(payload);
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

async function runVerification() {
  console.log('================================================================');
  console.log('INNOVATHON 2026: ONE-TIME ₹1,500 PAYMENT MODULE VERIFICATION');
  console.log('================================================================\n');

  const dbTarget = process.env.DB_TARGET || 'atlas';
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
  let originalSettings = null;

  try {
    const jwtSecret = process.env.JWT_SECRET || 'test_jwt_secret_dev';

    // 1. Create Test Admin
    const adminUser = await User.create({
      fullName: 'Test Payment Admin',
      email: `test_admin_${Date.now()}@test.com`,
      passwordHash: 'HashedTestPassword123!',
      role: 'admin',
      isVerified: true,
    });
    createdUserIds.push(adminUser._id);
    const adminToken = jwt.sign({ id: adminUser._id, role: adminUser.role }, jwtSecret, { expiresIn: '1h' });

    // 2. Create Test Student Leader for Team 1 (Shortlisted)
    const leader1 = await User.create({
      fullName: 'Test Leader One',
      email: `test_leader1_${Date.now()}@test.com`,
      passwordHash: 'HashedTestPassword123!',
      role: 'student',
      isVerified: true,
    });
    createdUserIds.push(leader1._id);
    const leader1Token = jwt.sign({ id: leader1._id, role: leader1.role }, jwtSecret, { expiresIn: '1h' });

    // 3. Create Test Student Member for Team 1
    const member1 = await User.create({
      fullName: 'Test Member One',
      email: `test_member1_${Date.now()}@test.com`,
      passwordHash: 'HashedTestPassword123!',
      role: 'student',
      isVerified: true,
    });
    createdUserIds.push(member1._id);
    const member1Token = jwt.sign({ id: member1._id, role: member1.role }, jwtSecret, { expiresIn: '1h' });

    // 4. Create Test Team 1 (Initially registered, not shortlisted yet)
    const team1 = await Team.create({
      teamName: `Test Team Alpha ${Date.now()}`,
      teamNameNormalized: `test team alpha ${Date.now()}`,
      teamId: `TEAM-TST-${Date.now().toString().slice(-4)}`,
      inviteCode: `INV-${Date.now()}-1`,
      leader: leader1._id,
      members: [leader1._id, member1._id],
      domain: 'Artificial Intelligence',
      college: 'Test Engineering College',
      status: 'Pending',
      currentRound: 1,
      paymentStatus: 'Not Required',
      paymentAmount: 0,
      round3PaymentStatus: 'Not Required',
      round3PaymentAmount: 0,
    });
    createdTeamIds.push(team1._id);
    leader1.team = team1._id;
    member1.team = team1._id;
    await leader1.save();
    await member1.save();

    // 5. Create Test Team 2 (For duplicate UTR testing and rejection checks)
    const leader2 = await User.create({
      fullName: 'Test Leader Two',
      email: `test_leader2_${Date.now()}@test.com`,
      passwordHash: 'HashedTestPassword123!',
      role: 'student',
      isVerified: true,
    });
    createdUserIds.push(leader2._id);
    const leader2Token = jwt.sign({ id: leader2._id, role: leader2.role }, jwtSecret, { expiresIn: '1h' });

    const team2 = await Team.create({
      teamName: `Test Team Beta ${Date.now()}`,
      teamNameNormalized: `test team beta ${Date.now()}`,
      teamId: `TEAM-TST-${(Date.now() + 1).toString().slice(-4)}`,
      inviteCode: `INV-${Date.now()}-2`,
      leader: leader2._id,
      members: [leader2._id],
      domain: 'Web3 & Blockchain',
      college: 'Test Tech Institute',
      status: 'Pending',
      currentRound: 1,
      paymentStatus: 'Not Required',
      paymentAmount: 0,
      round3PaymentStatus: 'Not Required',
      round3PaymentAmount: 0,
    });
    createdTeamIds.push(team2._id);
    leader2.team = team2._id;
    await leader2.save();

    // Backup original hackathon settings
    originalSettings = await HackathonSettings.findOne({ key: 'default' }).lean();

    // Ensure settings has round2Fee set to 1500 and round3Fee to 0
    await HackathonSettings.findOneAndUpdate(
      { key: 'default' },
      { key: 'default', round2Fee: 1500, round3Fee: 0 },
      { upsert: true, new: true }
    );

    console.log('\n--- SCENARIO 1: NON-SHORTLISTED TEAM PAYMENT ELIGIBILITY & SUBMISSION BLOCK ---');
    // Team 1 is not shortlisted yet
    const payDetailsNonShortlisted = await request('GET', '/api/payments/my-team', null, leader1Token);
    assert(payDetailsNonShortlisted.status === 200, 'Payment details retrieved for registered team');
    assert(
      payDetailsNonShortlisted.body?.data?.isEligible === false,
      'Non-shortlisted team isEligible is FALSE'
    );
    assert(
      payDetailsNonShortlisted.body?.data?.displayStatus === 'Not Eligible',
      'Non-shortlisted team displayStatus is "Not Eligible"'
    );

    // Direct service attempt or API submission before shortlisting must be rejected
    const paymentService = require('../src/services/paymentService');
    try {
      await paymentService.submitProof({
        team: team1,
        student: leader1,
        transactionId: 'TEST-TX-NONSHORTLISTED',
        file: { originalname: 'p.png', filename: 'p.png', mimetype: 'image/png' },
      });
      assert(false, 'Non-shortlisted team should have been rejected');
    } catch (err) {
      assert(
        err.message?.includes('shortlisted teams are required to pay') || err.statusCode === 400,
        'Direct submission correctly rejects non-shortlisted team with HTTP 400'
      );
    }

    console.log('\n--- SCENARIO 2: SHORTLISTED TEAM GETS ₹1,500 ONE-TIME PAYMENT REQUIREMENT ---');
    // Shortlist Team 1 via Admin API
    const shortlistRes = await request(
      'POST',
      '/api/admin/rounds/round1/shortlist',
      { teams: [{ teamId: team1.teamId, action: 'shortlist' }] },
      adminToken
    );
    assert(shortlistRes.status === 200, 'Admin successfully shortlists Team 1 for Round 2');

    const refreshedTeam1 = await Team.findById(team1._id);
    assert(
      refreshedTeam1.paymentStatus === 'Pending',
      'Team 1 paymentStatus is updated to "Pending"'
    );
    assert(
      refreshedTeam1.paymentAmount === 1500,
      'Team 1 paymentAmount snapshot is exactly ₹1,500'
    );
    assert(
      refreshedTeam1.round3PaymentStatus === 'Not Required',
      'Team 1 round3PaymentStatus is explicitly "Not Required"'
    );

    // Query student payment details as Leader
    const payDetailsLeader = await request('GET', '/api/payments/my-team', null, leader1Token);
    assert(payDetailsLeader.status === 200, 'Leader retrieved payment details');
    assert(
      payDetailsLeader.body?.data?.isEligible === true,
      'Shortlisted team isEligible is TRUE'
    );
    assert(
      payDetailsLeader.body?.data?.displayStatus === 'Payment Pending',
      'Shortlisted team displayStatus is "Payment Pending"'
    );
    assert(
      payDetailsLeader.body?.data?.paymentAmount === 1500,
      'Fee displayed to student is ₹1,500'
    );

    // Query student payment details as Member (shows same team payment state)
    const payDetailsMember = await request('GET', '/api/payments/my-team', null, member1Token);
    assert(payDetailsMember.status === 200, 'Team member retrieved payment details');
    assert(
      payDetailsMember.body?.data?.isEligible === true &&
        payDetailsMember.body?.data?.paymentAmount === 1500 &&
        payDetailsMember.body?.data?.isLeader === false,
      'Team member sees same ₹1,500 team fee requirement and isLeader = false'
    );

    console.log('\n--- SCENARIO 3: PAYMENT PROOF SUBMISSION UPDATES STATUS TO SUBMITTED ---');
    const dummyFile = {
      originalname: 'proof_receipt.png',
      filename: 'stored_proof_receipt_1.png',
      mimetype: 'image/png',
    };

    const submittedPayment = await paymentService.submitProof({
      team: refreshedTeam1,
      student: leader1,
      transactionId: 'TX-INNOVATHON-1001',
      file: dummyFile,
      round: 2,
    });
    createdPaymentIds.push(submittedPayment._id);

    assert(submittedPayment.amount === 1500, 'Payment record amount is locked to ₹1,500');
    assert(submittedPayment.status === 'Submitted', 'Payment record status is "Submitted"');

    const teamAfterSubmit = await Team.findById(team1._id);
    assert(
      teamAfterSubmit.paymentStatus === 'Submitted',
      'Team paymentStatus updated to "Submitted"'
    );

    const payDetailsAfterSubmit = await paymentService.getPaymentDetails(team1._id);
    assert(
      payDetailsAfterSubmit.displayStatus === 'Under Review',
      'Display status is now "Under Review"'
    );

    console.log('\n--- SCENARIO 4: PAYMENT REJECTION & ACCESS GATING ---');
    // Reject payment with mandatory reason
    const rejectRes = await request(
      'PATCH',
      `/api/payments/${submittedPayment._id}/reject`,
      { rejectionReason: 'Screenshot unreadable and UTR mismatch' },
      adminToken
    );
    assert(rejectRes.status === 200, 'Admin rejects payment with reason');

    const paymentAfterReject = await Payment.findById(submittedPayment._id);
    assert(
      paymentAfterReject.status === 'Rejected' &&
        paymentAfterReject.rejectionReason === 'Screenshot unreadable and UTR mismatch',
      'Historical payment record preserved with status "Rejected" and audit reason'
    );

    const teamAfterReject = await Team.findById(team1._id);
    assert(
      teamAfterReject.paymentStatus === 'Rejected',
      'Team paymentStatus is "Rejected"'
    );
    assert(
      teamAfterReject.currentRound === 1,
      'Team currentRound remains 1 (Round 2 NOT unlocked)'
    );

    const payDetailsRejected = await paymentService.getPaymentDetails(team1._id);
    assert(
      payDetailsRejected.displayStatus === 'Payment Failed',
      'Display status is "Payment Failed" allowing student to re-attempt'
    );

    // Resubmit fresh attempt with new valid UTR
    const submittedPayment2 = await paymentService.submitProof({
      team: teamAfterReject,
      student: leader1,
      transactionId: 'TX-INNOVATHON-1002',
      file: { originalname: 'proof2.png', filename: 'stored_proof_2.png', mimetype: 'image/png' },
      round: 2,
    });
    createdPaymentIds.push(submittedPayment2._id);
    assert(submittedPayment2.status === 'Submitted', 'Fresh payment attempt submitted');

    console.log('\n--- SCENARIO 5: DUPLICATE UTR SUBMISSION ACROSS TEAMS REJECTED ---');
    // Shortlist Team 2
    await request(
      'POST',
      '/api/admin/rounds/round1/shortlist',
      { teams: [{ teamId: team2.teamId, action: 'shortlist' }] },
      adminToken
    );
    const refreshedTeam2 = await Team.findById(team2._id);

    try {
      await paymentService.submitProof({
        team: refreshedTeam2,
        student: leader2,
        transactionId: 'TX-INNOVATHON-1002', // duplicate of Team 1's active payment
        file: { originalname: 'proof_dup.png', filename: 'stored_dup.png', mimetype: 'image/png' },
        round: 2,
      });
      assert(false, 'Duplicate UTR should have thrown an error');
    } catch (dupErr) {
      assert(
        dupErr.statusCode === 409 || dupErr.message?.includes('already been submitted'),
        'Duplicate UTR across teams is correctly blocked with HTTP 409'
      );
    }

    console.log('\n--- SCENARIO 6: SUCCESSFUL PAYMENT VERIFICATION UNLOCKS ROUND 2 ---');
    const verifyRes = await request(
      'PATCH',
      `/api/payments/${submittedPayment2._id}/verify`,
      null,
      adminToken
    );
    assert(verifyRes.status === 200, 'Admin verifies Team 1 payment');

    const verifiedPayment = await Payment.findById(submittedPayment2._id);
    assert(
      verifiedPayment.status === 'Verified' &&
        verifiedPayment.verifiedBy.toString() === adminUser._id.toString(),
      'Payment record is Verified with admin audit attribution'
    );

    const teamAfterVerify = await Team.findById(team1._id);
    assert(
      teamAfterVerify.paymentStatus === 'Verified',
      'Team paymentStatus is "Verified"'
    );
    assert(
      teamAfterVerify.currentRound === 2,
      'Team currentRound is advanced to 2 (Round 2 UNLOCKED for all team members)'
    );

    const payDetailsVerified = await paymentService.getPaymentDetails(team1._id);
    assert(
      payDetailsVerified.displayStatus === 'Payment Successful',
      'Display status is "Payment Successful"'
    );
    assert(
      payDetailsVerified.round3PaymentStatus === 'Not Required',
      'round3PaymentStatus remains "Not Required"'
    );

    console.log('\n--- SCENARIO 7: PREVENT DUPLICATE PAYMENT ONCE VERIFIED ---');
    try {
      await paymentService.submitProof({
        team: teamAfterVerify,
        student: leader1,
        transactionId: 'TX-INNOVATHON-1003',
        file: { originalname: 'proof3.png', filename: 'stored_proof_3.png', mimetype: 'image/png' },
        round: 2,
      });
      assert(false, 'Additional payment attempt should have been rejected');
    } catch (rePayErr) {
      assert(
        rePayErr.statusCode === 400 && rePayErr.message?.includes('already been verified'),
        'Payment submission rejected for already verified team with HTTP 400'
      );
    }

    console.log('\n--- SCENARIO 8: ROUND 3 ADVANCEMENT HAS ZERO SECOND PAYMENT ---');
    // Advance verified Team 1 from Round 2 to Round 3
    const advanceRes = await request(
      'POST',
      '/api/admin/rounds/round2/evaluate',
      { teams: [{ teamId: team1.teamId, action: 'advance' }] },
      adminToken
    );
    assert(advanceRes.status === 200, 'Team 1 successfully advanced to Round 3');

    const teamRound3Finalist = await Team.findById(team1._id);
    assert(
      teamRound3Finalist.currentRound === 3,
      'Team currentRound is 3'
    );
    assert(
      teamRound3Finalist.status === 'Finalist',
      'Team status is "Finalist"'
    );
    assert(
      teamRound3Finalist.round3PaymentStatus === 'Not Required',
      'round3PaymentStatus is explicitly "Not Required"'
    );
    assert(
      teamRound3Finalist.round3PaymentAmount === 0,
      'round3PaymentAmount is ₹0 (Zero second payment)'
    );

    // Publish Round 2 so participant results include nextSteps
    await HackathonSettings.findOneAndUpdate(
      { key: 'default' },
      { publishedRounds: ['Round 1', 'Round 2'] }
    );

    // Verify nextSteps for Round 3 in resultController / my-team
    const r2ResultRes = await request('GET', '/api/results/my-team', null, leader1Token);
    assert(r2ResultRes.status === 200, 'Student results endpoint retrieved');

    const r2ResultObj = r2ResultRes.body?.data?.results?.find((r) => r.round === 'Round 2');
    assert(
      r2ResultObj?.nextSteps?.action === 'finale_venue' &&
        r2ResultObj?.nextSteps?.paymentRequired === false,
      'Student nextSteps directs to finale_venue with paymentRequired = false (No second payment)'
    );

    // Check Admin Payment stats aggregation
    const paymentListRes = await request('GET', '/api/payments', null, adminToken);
    assert(paymentListRes.status === 200, 'Admin payment listing retrieved');
    assert(
      paymentListRes.body?.data?.stats != null,
      'Payment aggregate stats object is returned for Admin dashboard'
    );
    assert(
      paymentListRes.body?.data?.stats?.totalShortlisted >= 1,
      'Admin stats includes totalShortlisted count'
    );
    assert(
      paymentListRes.body?.data?.stats?.totalSuccessful >= 1,
      'Admin stats includes totalSuccessful payments count'
    );

    console.log('\n================================================================');
    console.log('ALL 8 VERIFICATION SCENARIOS PASSED SUCCESSFULLY!');
    console.log('================================================================\n');
  } finally {
    console.log('[CLEANUP] Cleaning up isolated test records...');
    if (originalSettings) {
      await HackathonSettings.updateOne({ key: 'default' }, originalSettings);
      console.log('[CLEANUP] Restored original HackathonSettings.');
    }
    if (createdResultIds.length) await RoundResult.deleteMany({ _id: { $in: createdResultIds } });
    if (createdPaymentIds.length) await Payment.deleteMany({ _id: { $in: createdPaymentIds } });
    if (createdTeamIds.length) {
      await Team.deleteMany({ _id: { $in: createdTeamIds } });
      await RoundResult.deleteMany({ team: { $in: createdTeamIds } });
    }
    if (createdUserIds.length) await User.deleteMany({ _id: { $in: createdUserIds } });

    if (server) {
      server.close();
      console.log('[TEST-SERVER] Server stopped.');
    }
    await mongoose.connection.close();
    console.log('[CLEANUP] Database connection closed.');
  }
}

runVerification().catch((err) => {
  console.error('[ERROR] Verification failed:', err);
  process.exit(1);
});
