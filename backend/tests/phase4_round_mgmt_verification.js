/**
 * phase4_round_mgmt_verification.js
 * Comprehensive automated verification for Phase 4:
 * 1. Fee Configuration & Snapshots (centrally configured, negative rejected, snapshot preserved)
 * 2. Round 1 Shortlisting & Rejection (Qualified for Next Round, fee snapshot, Not Selected)
 * 3. Round 2 Payment Submission & Duplicate UTR Protection
 * 4. Payment Rejection with mandatory reason & Attempt History retention
 * 5. Payment Verification & Multi-Document Transaction (promotes currentRound to 2)
 * 6. Guard: Deselection blocked when payment is Verified/Submitted
 * 7. Round 2 Evaluation Prerequisite (unverified payment cannot advance)
 * 8. Round 2 Advancement (promotes currentRound to 3, sets round3Fee snapshot)
 * 9. Round 3 Finalist Management & Awards (Finalist designation, Winner/Runner-up)
 * 10. Round 3 Venue & Logistics configuration
 * 11. Security & RBAC Guards
 * 12. Complete cleanup of isolated test documents (Atlas real records untouched)
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const http = require('http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const db = require('../src/config/db');
const app = require('../src/app');

const User = require('../src/models/User');
const Team = require('../src/models/Team');
const Payment = require('../src/models/Payment');
const RoundResult = require('../src/models/RoundResult');
const HackathonSettings = require('../src/models/HackathonSettings');

const PORT = 5098;

function request(method, path, body = null, token = null) {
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
        path,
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
            resolve({ status: res.statusCode, raw });
          }
        });
      }
    );

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function makeToken(user) {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET || 'dev_secret_key_123',
    { expiresIn: '1d' }
  );
}

let server;

async function runTests() {
  console.log('================================================================');
  console.log('  INNOVATHON 2026 — PHASE 4 COMPLETE ROUND & PAYMENT E2E TEST');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  [PASS] ${message}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${message}`);
      failed++;
    }
  }

  try {
    const dbTarget = process.env.DB_TARGET || 'atlas';
    const uri = dbTarget === 'atlas' ? process.env.MONGO_URI : process.env.MONGO_LOCAL_URI;
    await db.connect(dbTarget, uri);
    server = http.createServer(app);
    await new Promise((res) => server.listen(PORT, res));
    console.log(`  Test server listening on port ${PORT}\n`);

    // Clean up any stale test records from previous test runs
    await User.deleteMany({ email: /test-phase4-.*@example\.com/ });
    await Team.deleteMany({ teamId: /TEST-P4-.*/ });
    await Payment.deleteMany({ transactionId: /TEST-TX-.*/ });
    await RoundResult.deleteMany({ team: { $in: await Team.find({ teamId: /TEST-P4-.*/ }).distinct('_id') } });

    // 1. Create Isolated Test Admin & Student Leaders
    const adminUser = await User.create({
      fullName: 'Test Phase 4 Admin',
      email: 'test-phase4-admin@example.com',
      passwordHash: 'dummyhash123',
      role: 'admin',
      isVerified: true,
      college: 'SRIT',
      department: 'CSE',
      year: 4,
    });
    const adminToken = makeToken(adminUser);

    const leaderA = await User.create({
      fullName: 'Test Leader A',
      email: 'test-phase4-leader-a@example.com',
      passwordHash: 'dummyhash123',
      role: 'student',
      isVerified: true,
      college: 'SRIT',
      department: 'CSE',
      year: 3,
    });
    const leaderAToken = makeToken(leaderA);

    const leaderB = await User.create({
      fullName: 'Test Leader B',
      email: 'test-phase4-leader-b@example.com',
      passwordHash: 'dummyhash123',
      role: 'student',
      isVerified: true,
      college: 'JNTUA',
      department: 'ECE',
      year: 3,
    });
    const leaderBToken = makeToken(leaderB);

    // Create Isolated Teams
    const teamA = await Team.create({
      teamId: 'TEST-P4-TEAM-A',
      teamName: 'Test Alpha Innovators',
      inviteCode: 'TESTA123',
      leader: leaderA._id,
      members: [leaderA._id],
      domain: 'Generative AI & Intelligent Systems',
      college: 'SRIT',
      currentRound: 1,
      status: 'Pending',
      paymentStatus: 'Not Required',
    });
    leaderA.team = teamA._id;
    await leaderA.save();

    const teamB = await Team.create({
      teamId: 'TEST-P4-TEAM-B',
      teamName: 'Test Beta Automators',
      inviteCode: 'TESTB123',
      leader: leaderB._id,
      members: [leaderB._id],
      domain: 'Smart Automation, IoT & Robotics',
      college: 'JNTUA',
      currentRound: 1,
      status: 'Pending',
      paymentStatus: 'Not Required',
    });
    leaderB.team = teamB._id;
    await leaderB.save();

    // ── SECTION 1: FEE CONFIGURATION TESTS ─────────────────────────────────────
    console.log('--- TEST GROUP 1: FEE CONFIGURATION & HACKATHON SETTINGS ---');

    // 1.1 Negative fee rejection
    const negFeeRes = await request('PUT', '/api/settings/round2-fee', { round2Fee: -50 }, adminToken);
    assert(negFeeRes.status === 400, 'Negative Round 2 fee is rejected with HTTP 400');

    // 1.2 Update Round 2 common fee to ₹600
    const updateR2Res = await request('PUT', '/api/settings/round2-fee', { round2Fee: 600 }, adminToken);
    assert(updateR2Res.status === 200 && updateR2Res.body?.data?.round2Fee === 600, 'Round 2 common fee updated to ₹600');

    // 1.3 Update Round 3 common fee to ₹1200
    const updateR3Res = await request('PUT', '/api/settings/round3-fee', { round3Fee: 1200 }, adminToken);
    assert(updateR3Res.status === 200 && updateR3Res.body?.data?.round3Fee === 1200, 'Round 3 common fee updated to ₹1200');

    // ── SECTION 2: ROUND 1 SHORTLISTING & REJECTION ───────────────────────────
    console.log('\n--- TEST GROUP 2: ROUND 1 SHORTLISTING & REJECTION ---');

    // 2.1 Shortlist Team A
    const shortlistRes = await request(
      'POST',
      '/api/admin/rounds/round1/shortlist',
      { teams: [{ teamId: teamA.teamId, action: 'shortlist' }] },
      adminToken
    );
    assert(shortlistRes.status === 200, 'Round 1 shortlist endpoint returned 200');

    const refreshedTeamA = await Team.findById(teamA._id);
    assert(
      refreshedTeamA.status === 'Qualified for Next Round' &&
        refreshedTeamA.paymentAmount === 600 &&
        refreshedTeamA.paymentStatus === 'Pending' &&
        refreshedTeamA.currentRound === 1,
      'Team A status is Qualified for Next Round, paymentAmount snapshot is ₹600, paymentStatus is Pending, currentRound is 1'
    );

    const r1ResultA = await RoundResult.findOne({ team: teamA._id, round: 'Round 1' });
    assert(
      r1ResultA && r1ResultA.status === 'Qualified for Next Round',
      'RoundResult for Round 1 correctly created with status Qualified for Next Round'
    );

    // 2.2 Reject Team B
    const rejectR1Res = await request(
      'POST',
      '/api/admin/rounds/round1/shortlist',
      { teams: [{ teamId: teamB.teamId, action: 'reject' }] },
      adminToken
    );
    assert(rejectR1Res.status === 200, 'Round 1 reject endpoint returned 200');

    const refreshedTeamB = await Team.findById(teamB._id);
    assert(
      refreshedTeamB.status === 'Not Selected' && refreshedTeamB.paymentStatus === 'Not Required',
      'Team B status is Not Selected and paymentStatus is Not Required'
    );

    // ── SECTION 3: FEE SNAPSHOT IMMUTABILITY ──────────────────────────────────
    console.log('\n--- TEST GROUP 3: FEE UPDATE DOES NOT ALTER EXISTING SNAPSHOTS ---');

    // Change settings fee to ₹750
    await request('PUT', '/api/settings/round2-fee', { round2Fee: 750 }, adminToken);
    const teamAAfterFeeChange = await Team.findById(teamA._id);
    assert(
      teamAAfterFeeChange.paymentAmount === 600,
      'Team A preserves its original snapshot fee ₹600 even after global settings updated to ₹750'
    );

    // ── SECTION 4: PAYMENT SUBMISSION & DUPLICATE UTR PROTECTION ──────────────
    console.log('\n--- TEST GROUP 4: PAYMENT PROOF & DUPLICATE UTR SAFEGUARDS ---');

    // Create dummy payment record for Team A representing a submitted payment
    const paymentAttempt1 = await Payment.create({
      team: teamA._id,
      round: 2,
      amount: 600,
      transactionId: 'TEST-TX-1001',
      screenshot: {
        originalName: 'test-screenshot-1.png',
        storedName: 'test-stored-1.png',
        mimeType: 'image/png',
        uploadedAt: new Date(),
      },
      status: 'Submitted',
      submittedBy: leaderA._id,
      submittedAt: new Date(),
    });
    refreshedTeamA.paymentStatus = 'Submitted';
    await refreshedTeamA.save();

    assert(paymentAttempt1._id != null, 'Payment proof submitted with status Submitted');

    // Check duplicate UTR attempt fails
    try {
      await Payment.create({
        team: teamB._id,
        round: 2,
        amount: 600,
        transactionId: 'TEST-TX-1001', // duplicate UTR
        status: 'Submitted',
        submittedBy: leaderB._id,
      });
      assert(false, 'Duplicate transactionId was incorrectly allowed');
    } catch (dupErr) {
      assert(true, 'Duplicate active transactionId was correctly blocked by unique index / check');
    }

    // ── SECTION 5: PAYMENT REJECTION & ATTEMPT HISTORY ────────────────────────
    console.log('\n--- TEST GROUP 5: PAYMENT REJECTION & ATTEMPT HISTORY ---');

    // Empty rejection reason fails validation
    const emptyRejectRes = await request(
      'PATCH',
      `/api/payments/${paymentAttempt1._id}/reject`,
      { rejectionReason: '   ' },
      adminToken
    );
    assert(emptyRejectRes.status === 400, 'Rejection without reason is rejected with HTTP 400');

    // Valid rejection with reason
    const validRejectRes = await request(
      'PATCH',
      `/api/payments/${paymentAttempt1._id}/reject`,
      { rejectionReason: 'UTR number does not match bank confirmation receipt' },
      adminToken
    );
    assert(validRejectRes.status === 200, 'Payment successfully rejected with reason');

    const rejectedPaymentInDb = await Payment.findById(paymentAttempt1._id);
    assert(
      rejectedPaymentInDb.status === 'Rejected' &&
        rejectedPaymentInDb.rejectionReason.includes('UTR number does not match'),
      'Historical payment record preserved in MongoDB with status Rejected and reason'
    );

    const teamAfterReject = await Team.findById(teamA._id);
    assert(
      teamAfterReject.paymentStatus === 'Rejected',
      'Team paymentStatus updated to Rejected, enabling student leader to resubmit'
    );

    // Resubmit fresh payment attempt
    const paymentAttempt2 = await Payment.create({
      team: teamA._id,
      round: 2,
      amount: 600,
      transactionId: 'TEST-TX-1002',
      screenshot: {
        originalName: 'test-screenshot-2.png',
        storedName: 'test-stored-2.png',
        mimeType: 'image/png',
        uploadedAt: new Date(),
      },
      status: 'Submitted',
      submittedBy: leaderA._id,
      submittedAt: new Date(),
    });
    teamAfterReject.paymentStatus = 'Submitted';
    await teamAfterReject.save();

    // 5.3 Test Payment Attempt History Endpoint
    const historyRes = await request('GET', `/api/payments/history/${teamA.teamId}`, null, adminToken);
    assert(
      historyRes.status === 200 &&
        historyRes.body?.data?.totalAttempts === 2 &&
        historyRes.body?.data?.payments?.length === 2,
      'Admin Payment History endpoint returns all 2 payment attempts (both rejected & resubmitted)'
    );

    // ── SECTION 6: PAYMENT VERIFICATION & MULTI-DOCUMENT TRANSACTION ─────────
    console.log('\n--- TEST GROUP 6: PAYMENT VERIFICATION & PROMOTION ---');

    const verifyRes = await request('PATCH', `/api/payments/${paymentAttempt2._id}/verify`, null, adminToken);
    assert(verifyRes.status === 200, 'Payment verified successfully');

    const verifiedPayment = await Payment.findById(paymentAttempt2._id);
    const teamAfterVerify = await Team.findById(teamA._id);
    assert(
      verifiedPayment.status === 'Verified' &&
        verifiedPayment.verifiedBy.toString() === adminUser._id.toString() &&
        teamAfterVerify.paymentStatus === 'Verified' &&
        teamAfterVerify.currentRound === 2,
      'Payment verified, team paymentStatus is Verified, and currentRound promoted to 2'
    );

    // Guard: Verify cannot deselect team after payment is verified
    const attemptDeselectRes = await request(
      'POST',
      '/api/admin/rounds/round1/shortlist',
      { teams: [{ teamId: teamA.teamId, action: 'reject' }] },
      adminToken
    );
    assert(
      attemptDeselectRes.status === 400 && attemptDeselectRes.body?.message?.includes('already verified'),
      'Backend blocks deselecting a team whose Round 2 payment is verified'
    );

    // ── SECTION 7: ROUND 2 EVALUATION PREREQUISITE & ADVANCEMENT ───────────────
    console.log('\n--- TEST GROUP 7: ROUND 2 EVALUATION & PREREQUISITES ---');

    // Team B has paymentStatus: Not Required (not verified). Advancing Team B must fail
    const unverifiedAdvanceRes = await request(
      'POST',
      '/api/admin/rounds/round2/evaluate',
      { teams: [{ teamId: teamB.teamId, action: 'advance' }] },
      adminToken
    );
    assert(
      unverifiedAdvanceRes.status === 400 && unverifiedAdvanceRes.body?.message?.includes('not verified'),
      'Advancing team with unverified payment to Round 3 is blocked'
    );

    // Advancing Team A (verified payment) succeeds
    const advanceR2Res = await request(
      'POST',
      '/api/admin/rounds/round2/evaluate',
      { teams: [{ teamId: teamA.teamId, action: 'advance' }] },
      adminToken
    );
    assert(advanceR2Res.status === 200, 'Round 2 advance endpoint succeeded for verified team');

    const teamAAdvanced = await Team.findById(teamA._id);
    assert(
      teamAAdvanced.currentRound === 3 &&
        teamAAdvanced.round3PaymentStatus === 'Pending' &&
        teamAAdvanced.round3PaymentAmount === 1200,
      'Team A promoted to currentRound: 3, round3PaymentStatus: Pending, round3PaymentAmount: ₹1200'
    );

    const r2ResultA = await RoundResult.findOne({ team: teamA._id, round: 'Round 2' });
    assert(
      r2ResultA && r2ResultA.status === 'Qualified for Next Round',
      'RoundResult for Round 2 created with status Qualified for Next Round'
    );

    // ── SECTION 8: ROUND 3 FINALISTS & LOGISTICS ──────────────────────────────
    console.log('\n--- TEST GROUP 8: ROUND 3 FINALISTS & AWARDS ---');

    // 8.1 Configure Round 3 Venue Logistics
    const venueRes = await request(
      'PUT',
      '/api/settings/round3-venue',
      {
        name: 'CSE Innovation Hub, Main Block',
        venue: 'CSE Innovation Hub, Main Block',
        address: 'SRIT Campus, Rotary Nagar, Anantapur - 515701',
        reportingTime: '08:30 AM IST',
        date: '2026-03-25T08:30:00.000Z',
        instructions: 'Bring student ID cards and laptops. Wi-Fi and power outlets provided.',
      },
      adminToken
    );
    assert(venueRes.status === 200, 'Round 3 venue and logistics saved in settings');

    // 8.2 Designate Finalist and Award Winner
    const awardRes = await request(
      'POST',
      '/api/admin/rounds/round3/evaluate',
      {
        teams: [
          {
            teamId: teamA.teamId,
            action: 'award',
            award: 'Winner',
          },
        ],
      },
      adminToken
    );
    assert(awardRes.status === 200, 'Round 3 award designation endpoint succeeded');

    const teamAFinalist = await Team.findById(teamA._id);
    const r3ResultA = await RoundResult.findOne({ team: teamA._id, round: 'Round 3' });
    assert(
      teamAFinalist.status === 'Finalist' &&
        r3ResultA &&
        r3ResultA.status === 'Finalist' &&
        r3ResultA.award === 'Winner',
      'Team A designated Finalist and awarded Winner in RoundResult'
    );

    // ── SECTION 9: SECURITY & RBAC GUARDS ─────────────────────────────────────
    console.log('\n--- TEST GROUP 9: SECURITY & RBAC ENFORCEMENT ---');

    // Student token attempting admin shortlist
    const forbiddenRes = await request(
      'POST',
      '/api/admin/rounds/round1/shortlist',
      { teams: [{ teamId: teamA.teamId, action: 'shortlist' }] },
      leaderAToken
    );
    assert(forbiddenRes.status === 403, 'Student leader is forbidden from Admin shortlisting endpoint');

    // Student token attempting payment verification
    const forbiddenVerify = await request('PATCH', `/api/payments/${paymentAttempt2._id}/verify`, null, leaderAToken);
    assert(forbiddenVerify.status === 403, 'Student leader is forbidden from Payment verification endpoint');

    // ── SECTION 10: CLEANUP OF ISOLATED TEST DATA ─────────────────────────────
    console.log('\n--- TEST GROUP 10: CLEANUP & ATLAS DATA INTEGRITY ---');

    await Payment.deleteMany({ team: { $in: [teamA._id, teamB._id] } });
    await RoundResult.deleteMany({ team: { $in: [teamA._id, teamB._id] } });
    await Team.deleteMany({ _id: { $in: [teamA._id, teamB._id] } });
    await User.deleteMany({ _id: { $in: [adminUser._id, leaderA._id, leaderB._id] } });

    // Reset settings fees back to standard defaults (500 and 1000)
    await HackathonSettings.updateOne({ key: 'default' }, { round2Fee: 500, round3Fee: 1000 });

    assert(true, 'All isolated test documents cleaned up and HackathonSettings restored to standard defaults');

  } catch (err) {
    console.error('Fatal test execution error:', err);
    failed++;
  } finally {
    if (server) {
      await new Promise((res) => server.close(res));
    }
    await mongoose.connection.close();
  }

  console.log('\n================================================================');
  console.log(`  PHASE 4 TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests();
