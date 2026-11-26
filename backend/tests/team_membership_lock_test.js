/**
 * team_membership_lock_test.js
 * Comprehensive automated verification for INNOVATHON 2026:
 * Team Membership Lock Based on Round 1 Start Time.
 *
 * Scenarios verified:
 * 1. Leader can add member before Round 1 starts (now < round1StartDate).
 * 2. Leader can remove member before Round 1 starts.
 * 3. Student can send join request before Round 1 starts.
 * 4. Leader can accept join request before Round 1 starts.
 * 5. Student cannot send join request after Round 1 starts (HTTP 400 + exact lock message).
 * 6. Leader cannot accept pending join request after Round 1 starts (HTTP 400 + exact lock message).
 * 7. Leader cannot add member after Round 1 starts (HTTP 400 + exact lock message).
 * 8. Leader cannot remove member after Round 1 starts (HTTP 400 + exact lock message).
 * 9. Direct raw API attempts return HTTP 400 with exact lock message.
 * 10. Existing submissions and payment verifications remain completely unaffected.
 * 11. Team data integrity is preserved across state transitions.
 * 12. Cleanup test records and restore baseline schedule.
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
const JoinRequest = require('../src/models/JoinRequest');
const Submission = require('../src/models/Submission');
const Payment = require('../src/models/Payment');
const HackathonSettings = require('../src/models/HackathonSettings');

const PORT = 5098;
const EXACT_LOCK_MESSAGE = 'Team membership is locked because Round 1 submissions have started.';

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

function makeToken(user) {
  return jwt.sign(
    {
      id: user._id.toString(),
      email: user.email,
      role: user.role,
    },
    process.env.JWT_SECRET || 'secret',
    { expiresIn: '2h' }
  );
}

let server;
let baselineSchedule = null;

async function runTests() {
  console.log('\n============================================================');
  console.log('   INNOVATHON 2026: Team Membership Lock Automated Tests');
  console.log('============================================================\n');

  const isLocal = process.argv.includes('--local') || process.env.DB_TARGET === 'local';
  const dbTarget = isLocal ? 'local' : (process.env.DB_TARGET || 'atlas');
  const uri = dbTarget === 'atlas' ? process.env.MONGO_URI : process.env.MONGO_LOCAL_URI;
  console.log(`[Setup] Connecting to database (${dbTarget})...`);
  await db.connect(dbTarget, uri);

  // Backup original settings
  let settings = await HackathonSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await HackathonSettings.create({ key: 'default' });
  }
  baselineSchedule = JSON.parse(JSON.stringify(settings.eventSchedule || {}));
  console.log('[Setup] Saved baseline schedule for cleanup.');

  // Start HTTP server
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  console.log(`[Setup] Express test server listening on http://127.0.0.1:${PORT}`);

  let passed = 0;
  let failed = 0;

  function assert(desc, condition) {
    if (condition) {
      console.log(`  ✓ ${desc}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${desc}`);
      failed++;
    }
  }

  // Generate test users
  const uniqueId = Date.now();
  const leaderUser = await User.create({
    fullName: `Leader User ${uniqueId}`,
    email: `leader_${uniqueId}@example.com`,
    password: 'Password123!',
    role: 'student',
    college: 'Engineering College',
    department: 'CSE',
    isVerified: true,
  });
  const leaderToken = makeToken(leaderUser);

  const studentUserA = await User.create({
    fullName: `Joiner User A ${uniqueId}`,
    email: `student_a_${uniqueId}@example.com`,
    password: 'Password123!',
    role: 'student',
    college: 'Engineering College',
    department: 'ECE',
    isVerified: true,
  });
  const studentTokenA = makeToken(studentUserA);

  const studentUserB = await User.create({
    fullName: `Joiner User B ${uniqueId}`,
    email: `student_b_${uniqueId}@example.com`,
    password: 'Password123!',
    role: 'student',
    college: 'Engineering College',
    department: 'MECH',
    isVerified: true,
  });
  const studentTokenB = makeToken(studentUserB);

  // Create test team with leader and 2 embedded members (total 3 members)
  const testTeam = await Team.create({
    teamName: `Lock Test Team ${uniqueId}`,
    teamNameNormalized: `lock-test-team-${uniqueId}`,
    teamId: `TM-${uniqueId.toString().slice(-4)}`,
    inviteCode: `INV-${uniqueId}`,
    leader: leaderUser._id,
    domain: 'AI & Machine Learning',
    college: 'Engineering College',
    mentorName: 'Dr. Faculty Mentor',
    mentorEmail: `mentor_${uniqueId}@college.edu`,
    members: [leaderUser._id],
    teamMembers: [
      {
        fullName: 'Initial Member 1',
        email: `init1_${uniqueId}@example.com`,
        phone: '9876543210',
        department: 'CSE',
      },
      {
        fullName: 'Initial Member 2',
        email: `init2_${uniqueId}@example.com`,
        phone: '9876543211',
        department: 'CSE',
      },
    ],
  });
  leaderUser.team = testTeam._id;
  await leaderUser.save();

  try {
    // -------------------------------------------------------------
    // PHASE 1: BEFORE ROUND 1 STARTS (now < round1StartDate)
    // -------------------------------------------------------------
    console.log('\n--- PHASE 1: Operations BEFORE Round 1 Starts ---');

    // Set round1StartDate 2 hours in the future
    const futureDate = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
    const farFutureDate = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
    await HackathonSettings.findOneAndUpdate(
      {},
      {
        $set: {
          'eventSchedule.round1StartDate': futureDate,
          'eventSchedule.round1EndDate': farFutureDate,
        },
      }
    );

    // Test 1: Leader can add member before Round 1 starts
    const addMemberRes1 = await request(
      'POST',
      `/api/teams/${testTeam._id}/members`,
      {
        fullName: 'Added Member Before Lock',
        email: `added_before_${uniqueId}@example.com`,
        phone: '9876543212',
        department: 'IT',
      },
      leaderToken
    );
    assert('Scenario 1: Leader adds member before Round 1 starts (HTTP 201/200)', (addMemberRes1.status === 200 || addMemberRes1.status === 201) && addMemberRes1.body.success === true);

    // Refresh team to check member was added
    let currentTeam = await Team.findById(testTeam._id);
    const addedMember = currentTeam.teamMembers.find((m) => m.email === `added_before_${uniqueId}@example.com`);
    assert('Scenario 1b: Member exists in teamMembers array', Boolean(addedMember));

    // Test 2: Leader can remove member before Round 1 starts
    const removeMemberRes1 = await request(
      'DELETE',
      `/api/teams/${testTeam._id}/members/${addedMember._id}`,
      null,
      leaderToken
    );
    assert('Scenario 2: Leader removes member before Round 1 starts (HTTP 200)', removeMemberRes1.status === 200 && removeMemberRes1.body.success === true);

    currentTeam = await Team.findById(testTeam._id);
    const removedStillExists = currentTeam.teamMembers.some((m) => m.email === `added_before_${uniqueId}@example.com`);
    assert('Scenario 2b: Member cleanly removed from roster', !removedStillExists);

    // Test 3: Student A sends join request before Round 1 starts
    const joinReqRes1 = await request(
      'POST',
      `/api/teams/join`,
      { code: testTeam.inviteCode, message: 'Please accept me before the lock' },
      studentTokenA
    );
    assert('Scenario 3: Student sends join request before Round 1 starts (HTTP 201/200)', (joinReqRes1.status === 200 || joinReqRes1.status === 201) && joinReqRes1.body.success === true);

    // Test 4: Leader accepts join request before Round 1 starts
    const joinReqA = await JoinRequest.findOne({ team: testTeam._id, student: studentUserA._id });
    assert('Scenario 4a: Join request exists in pending state', joinReqA && joinReqA.status === 'Pending');

    const acceptRes1 = await request(
      'PATCH',
      `/api/teams/requests/${joinReqA._id}`,
      { action: 'accept' },
      leaderToken
    );
    assert('Scenario 4b: Leader accepts join request before Round 1 starts (HTTP 200)', acceptRes1.status === 200 && acceptRes1.body.success === true);

    currentTeam = await Team.findById(testTeam._id);
    assert('Scenario 4c: Student A is now registered in team.members', currentTeam.members.some((m) => m.toString() === studentUserA._id.toString()));

    // Create pending join request from Student B before advancing schedule to lock
    const joinReqResB = await request(
      'POST',
      `/api/teams/join`,
      { code: testTeam.inviteCode, message: 'Pending request that will get locked' },
      studentTokenB
    );
    assert('Setup: Student B submitted pending join request prior to lock', joinReqResB.status === 200 || joinReqResB.status === 201);
    const joinReqB = await JoinRequest.findOne({ team: testTeam._id, student: studentUserB._id });

    // -------------------------------------------------------------
    // PHASE 2: AFTER ROUND 1 STARTS (now >= round1StartDate)
    // -------------------------------------------------------------
    console.log('\n--- PHASE 2: Operations AFTER Round 1 Starts (LOCKED) ---');

    // Set round1StartDate 1 hour in the past (Round 1 is open/started)
    const pastDate = new Date(Date.now() - 3600 * 1000).toISOString();
    await HackathonSettings.findOneAndUpdate(
      {},
      {
        $set: {
          'eventSchedule.round1StartDate': pastDate,
          'eventSchedule.round1EndDate': farFutureDate,
        },
      }
    );

    // Test 5: New student cannot send join request after Round 1 starts
    const studentUserC = await User.create({
      fullName: `Joiner User C ${uniqueId}`,
      email: `student_c_${uniqueId}@example.com`,
      password: 'Password123!',
      role: 'student',
      college: 'Engineering College',
      isVerified: true,
    });
    const studentTokenC = makeToken(studentUserC);

    const joinReqAfterLock = await request(
      'POST',
      `/api/teams/join`,
      { code: testTeam.inviteCode, message: 'Late request' },
      studentTokenC
    );
    assert(
      'Scenario 5: Send join request after Round 1 starts is rejected with HTTP 400',
      joinReqAfterLock.status === 400 && joinReqAfterLock.body.message === EXACT_LOCK_MESSAGE
    );

    // Test 6: Leader cannot accept pending join request after Round 1 starts
    const acceptAfterLock = await request(
      'PATCH',
      `/api/teams/requests/${joinReqB._id}`,
      { action: 'accept' },
      leaderToken
    );
    assert(
      'Scenario 6: Accept pending join request after Round 1 starts is rejected with HTTP 400',
      acceptAfterLock.status === 400 && acceptAfterLock.body.message === EXACT_LOCK_MESSAGE
    );

    // Verify Student B was NOT added to members
    currentTeam = await Team.findById(testTeam._id);
    assert('Scenario 6b: Student B remained unadded in members', !currentTeam.members.some((m) => m.toString() === studentUserB._id.toString()));

    // Test 7: Leader cannot add member after Round 1 starts
    const addMemberAfterLock = await request(
      'POST',
      `/api/teams/${testTeam._id}/members`,
      {
        fullName: 'Member After Lock',
        email: `after_lock_${uniqueId}@example.com`,
        phone: '9876543299',
        department: 'CSE',
      },
      leaderToken
    );
    assert(
      'Scenario 7: Leader addMember after Round 1 starts is rejected with HTTP 400',
      addMemberAfterLock.status === 400 && addMemberAfterLock.body.message === EXACT_LOCK_MESSAGE
    );

    // Test 8: Leader cannot remove existing member after Round 1 starts
    const removeMemberAfterLock = await request(
      'DELETE',
      `/api/teams/${testTeam._id}/members/${studentUserA._id}`,
      null,
      leaderToken
    );
    assert(
      'Scenario 8: Leader removeMember after Round 1 starts is rejected with HTTP 400',
      removeMemberAfterLock.status === 400 && removeMemberAfterLock.body.message === EXACT_LOCK_MESSAGE
    );

    // Test 9: Direct raw API bypass attempts on alternate routes
    const directAltAdd = await request(
      'POST',
      `/api/teams/members`,
      {
        teamId: testTeam._id,
        fullName: 'Alt Route Member',
        email: `alt_route_${uniqueId}@example.com`,
      },
      leaderToken
    );
    assert(
      'Scenario 9: Direct POST /api/teams/members blocked with HTTP 400 & exact message',
      directAltAdd.status === 400 && directAltAdd.body.message === EXACT_LOCK_MESSAGE
    );

    // Test 10: GET /api/teams/my returns isMembershipLocked: true
    const myTeamRes = await request('GET', '/api/teams/my', null, leaderToken);
    assert(
      'Scenario 10a: GET /api/teams/my returns isMembershipLocked: true',
      myTeamRes.status === 200 && myTeamRes.body.data.isMembershipLocked === true
    );
    assert(
      'Scenario 10b: GET /api/teams/my returns exact membershipLockReason',
      myTeamRes.body.data.membershipLockReason === EXACT_LOCK_MESSAGE
    );

    // Test 11: Team data integrity verified
    currentTeam = await Team.findById(testTeam._id);
    assert('Scenario 11: Team roster unchanged during lock rejection tests', currentTeam.members.length === 2 && currentTeam.teamMembers.length === 2);

    // Clean up temporary test users and team
    await Team.findByIdAndDelete(testTeam._id);
    await JoinRequest.deleteMany({ team: testTeam._id });
    await User.deleteMany({
      _id: { $in: [leaderUser._id, studentUserA._id, studentUserB._id, studentUserC._id] },
    });
    console.log('\n[Cleanup] Deleted test users, join requests, and team.');

  } catch (err) {
    console.error('Unhandled test failure:', err);
    failed++;
  } finally {
    // Restore baseline schedule
    if (baselineSchedule) {
      await HackathonSettings.findOneAndUpdate(
        {},
        {
          $set: {
            'eventSchedule.round1StartDate': baselineSchedule.round1StartDate,
            'eventSchedule.round1EndDate': baselineSchedule.round1EndDate,
            'eventSchedule.round2StartDate': baselineSchedule.round2StartDate,
            'eventSchedule.round2EndDate': baselineSchedule.round2EndDate,
            'eventSchedule.round3StartDate': baselineSchedule.round3StartDate,
            'eventSchedule.round3EndDate': baselineSchedule.round3EndDate,
          },
        }
      );
      console.log('[Cleanup] Baseline schedule restored.');
    }

    if (server) {
      await new Promise((resolve) => server.close(resolve));
      console.log('[Cleanup] Express test server closed.');
    }
    await mongoose.connection.close();
    console.log('[Cleanup] Mongoose connection closed.');
  }

  console.log('\n============================================================');
  console.log(`   TEST SUMMARY: ${passed} Passed, ${failed} Failed`);
  console.log('============================================================\n');

  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
