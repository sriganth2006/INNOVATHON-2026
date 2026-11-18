/**
 * phase4_integration_test.js
 * Comprehensive automated verification of all Phase 4 features:
 * 1. Public Settings Endpoint (official domains + dynamic teamSize 4-5)
 * 2. Mentor Lookup Validation (active vs inactive vs non-existent)
 * 3. Team Creation (sequential INN-2026-XXX, 8-char inviteCode, leader auto-member, User.team linked)
 * 4. Case-Insensitive Duplicate Team Name Prevention
 * 5. Single-Team Rule for Creation (User with existing team rejected)
 * 6. Join Request by Team ID (creates Pending request)
 * 7. Join Request by Invite Code (creates Pending request)
 * 8. Duplicate Join Request Prevention (rejected with 400)
 * 9. Cancel Outgoing Join Request Flow (only requester can cancel pending request)
 * 10. Authorization Guards (Non-leader rejected on accept/reject/remove)
 * 11. Leader Accepts Requests up to Min Size (team size grows to 4, ready flag)
 * 12. Concurrency Race & Dynamic Max Size (parallel accepts: strictly one succeeds, max 5 strictly enforced)
 * 13. Database Consistency Assertion (User.team <-> Team.members exact match in MongoDB)
 * 14. Competing Requests Cancellation (acceptance auto-cancels requests to other teams)
 * 15. Leader Member Removal & Leader Protection (User.team cleared, cannot remove leader)
 * 16. Public Preview & Admin / Mentor Views (inviteCode lookup, admin directory + mentor reassign, mentor assigned teams)
 */

'use strict';

require('dotenv').config();
const http = require('http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const db = require('../src/config/db');
const app = require('../src/app');

const User = require('../src/models/User');
const Mentor = require('../src/models/Mentor');
const Team = require('../src/models/Team');
const JoinRequest = require('../src/models/JoinRequest');
const HackathonSettings = require('../src/models/HackathonSettings');

const PORT = 5096;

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
  console.log('====================================================');
  console.log('  INNOVATHON 2026 — PHASE 4 COMPLETE INTEGRATION SUITE');
  console.log('====================================================\n');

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
    await db.connect(process.env.DB_TARGET, process.env.MONGO_URI);
    server = app.listen(PORT);
    await new Promise((r) => setTimeout(r, 600));

    const testRunId = Date.now().toString().slice(-6);

    const domainObjects = [
      { name: 'AI & Machine Learning', description: 'Artificial Intelligence and ML solutions' },
      { name: 'Web & Mobile Development', description: 'Full stack and mobile apps' },
      { name: 'IoT & Embedded Systems', description: 'Connected hardware and smart devices' },
      { name: 'Blockchain & Cybersecurity', description: 'Decentralized and security tech' },
      { name: 'Open Innovation', description: 'Creative interdisciplinary hacks' },
    ];

    // 0. Setup Settings & Clean test collections
    let settings = await HackathonSettings.findOne();
    if (!settings) {
      settings = await HackathonSettings.create({
        name: 'INNOVATHON 2026',
        domains: domainObjects,
        teamSize: { min: 4, max: 5 },
      });
    } else {
      settings.domains = domainObjects;
      settings.teamSize = { min: 4, max: 5 };
      await settings.save();
    }

    // Clean any prior test teams/requests for testRunId
    await Team.deleteMany({ teamName: new RegExp(`P4_${testRunId}`, 'i') });
    await JoinRequest.deleteMany({});

    // Create Test Mentors with valid regex MEN-YYYY-XXX (pure digits)
    const mentorBaseNum = Math.floor(100 + Math.random() * 800);
    const activeMentor = await Mentor.create({
      mentorId: `MEN-2026-${mentorBaseNum + 1}`,
      fullName: `Dr. Alan Turing ${testRunId}`,
      email: `turing_${testRunId}@srit.ac.in`,
      passwordHash: '$2a$10$wE4QkC3k2d8rFwYq2U0z0eX1kL9iR0pT9zQ.8Z7V1wP6c5X4y3Z2a',
      department: 'Computer Science',
      designation: 'Professor',
      organization: 'SRIT CSE',
      isActive: true,
      mustChangePassword: false,
    });

    const secondMentor = await Mentor.create({
      mentorId: `MEN-2026-${mentorBaseNum + 2}`,
      fullName: `Dr. Ada Lovelace ${testRunId}`,
      email: `ada_${testRunId}@srit.ac.in`,
      passwordHash: '$2a$10$wE4QkC3k2d8rFwYq2U0z0eX1kL9iR0pT9zQ.8Z7V1wP6c5X4y3Z2a',
      department: 'Information Technology',
      designation: 'Associate Professor',
      organization: 'SRIT CSE',
      isActive: true,
      mustChangePassword: false,
    });

    const inactiveMentor = await Mentor.create({
      mentorId: `MEN-2026-${mentorBaseNum + 3}`,
      fullName: `Dr. Inactive Mentor ${testRunId}`,
      email: `inactive_${testRunId}@srit.ac.in`,
      passwordHash: '$2a$10$wE4QkC3k2d8rFwYq2U0z0eX1kL9iR0pT9zQ.8Z7V1wP6c5X4y3Z2a',
      department: 'Computer Science',
      designation: 'Assistant Professor',
      organization: 'SRIT CSE',
      isActive: false,
      mustChangePassword: false,
    });

    // Create Admin User
    const adminUser = await User.create({
      fullName: `Admin Phase4 ${testRunId}`,
      email: `admin_p4_${testRunId}@innovathon.test`,
      passwordHash: '$2a$10$wE4QkC3k2d8rFwYq2U0z0eX1kL9iR0pT9zQ.8Z7V1wP6c5X4y3Z2a',
      role: 'admin',
      isVerified: true,
    });
    const adminToken = makeToken(adminUser);

    // Mentor Auth Tokens
    const mentorToken = makeToken({ _id: activeMentor._id, role: 'mentor' });

    // Create 7 Student Users
    const students = [];
    for (let i = 1; i <= 7; i++) {
      const student = await User.create({
        fullName: `P4 Student ${i} - ${testRunId}`,
        email: `student${i}_${testRunId}@test.edu`,
        passwordHash: '$2a$10$wE4QkC3k2d8rFwYq2U0z0eX1kL9iR0pT9zQ.8Z7V1wP6c5X4y3Z2a',
        college: 'SRIT Autonomous',
        department: 'CSE',
        year: 3,
        role: 'student',
        isVerified: true,
        team: null,
      });
      students.push({
        user: student,
        token: makeToken(student),
      });
    }

    const [s1, s2, s3, s4, s5, s6, s7] = students;

    // -------------------------------------------------------------
    // SCENARIO 1: Public Settings Endpoint
    // -------------------------------------------------------------
    console.log('\n--- Scenario 1: Public Settings Endpoint ---');
    const resSettings = await request('GET', '/api/settings/public');
    assert(resSettings.status === 200, 'GET /api/settings/public returns 200');
    const domainNames = resSettings.body.data?.domains?.map((d) => (typeof d === 'string' ? d : d.name)) || [];
    assert(Array.isArray(resSettings.body.data?.domains) && domainNames.includes('AI & Machine Learning'), 'Returns official domains');
    assert(resSettings.body.data?.teamSize?.min === 4 && resSettings.body.data?.teamSize?.max === 5, 'Returns dynamic teamSize min: 4, max: 5');

    // -------------------------------------------------------------
    // SCENARIO 2: Mentor Lookup Validation
    // -------------------------------------------------------------
    console.log('\n--- Scenario 2: Mentor Lookup Validation ---');
    const resLookupNonexistent = await request('GET', '/api/mentor/lookup/MEN-2026-999');
    assert(resLookupNonexistent.status === 404, 'Non-existent mentor lookup returns 404');

    const resLookupInactive = await request('GET', `/api/mentor/lookup/${inactiveMentor.mentorId}`);
    assert(resLookupInactive.status === 404, 'Inactive mentor lookup returns 404 (not eligible)');

    const resLookupValid = await request('GET', `/api/mentor/lookup/${activeMentor.mentorId}`);
    assert(resLookupValid.status === 200, 'Valid active mentor lookup returns 200');
    assert(resLookupValid.body.data?.mentor?.mentorId === activeMentor.mentorId, 'Returns verified mentor ID');
    assert(resLookupValid.body.data?.mentor?.fullName === activeMentor.fullName, 'Returns mentor name');

    // -------------------------------------------------------------
    // SCENARIO 3: Team Creation
    // -------------------------------------------------------------
    console.log('\n--- Scenario 3: Team Creation ---');
    const teamName1 = `P4_TeamAlpha_${testRunId}`;
    const resCreateTeam = await request(
      'POST',
      '/api/teams',
      {
        teamName: teamName1,
        mentorId: activeMentor.mentorId,
        domain: 'AI & Machine Learning',
      },
      s1.token
    );
    assert(resCreateTeam.status === 201, 'Student 1 creates team successfully (201)');
    const createdTeam = resCreateTeam.body.data?.team;
    assert(createdTeam && createdTeam.teamId.startsWith('INN-2026-'), `Generated Team ID: ${createdTeam?.teamId}`);
    assert(createdTeam?.inviteCode && createdTeam.inviteCode.length === 8, `Generated invite code: ${createdTeam?.inviteCode}`);
    assert(createdTeam?.members?.length === 1, 'Leader is automatically added as first member');

    // DB Check for Scenario 3
    const s1UserDoc = await User.findById(s1.user._id);
    assert(s1UserDoc.team && s1UserDoc.team.toString() === createdTeam._id.toString(), 'User.team correctly points to created Team');

    // -------------------------------------------------------------
    // SCENARIO 4: Case-Insensitive Duplicate Team Name Prevention
    // -------------------------------------------------------------
    console.log('\n--- Scenario 4: Case-Insensitive Duplicate Team Name Prevention ---');
    const resDupName = await request(
      'POST',
      '/api/teams',
      {
        teamName: teamName1.toLowerCase(),
        mentorId: activeMentor.mentorId,
        domain: 'AI & Machine Learning',
      },
      s7.token
    );
    assert(resDupName.status === 409, 'Duplicate team name in lowercase rejected with 409 Conflict');

    // -------------------------------------------------------------
    // SCENARIO 5: Student Single-Team Creation Guard
    // -------------------------------------------------------------
    console.log('\n--- Scenario 5: Single-Team Rule for Creation ---');
    const resS1CreateAgain = await request(
      'POST',
      '/api/teams',
      {
        teamName: `P4_TeamAnother_${testRunId}`,
        mentorId: activeMentor.mentorId,
        domain: 'Web & Mobile Development',
      },
      s1.token
    );
    assert(resS1CreateAgain.status === 400, 'Student already on a team cannot create another (400)');

    // -------------------------------------------------------------
    // SCENARIO 6: Student Join Request by Team ID
    // -------------------------------------------------------------
    console.log('\n--- Scenario 6: Student Join Request by Team ID ---');
    const resJoinByTeamId = await request(
      'POST',
      '/api/teams/join',
      { teamId: createdTeam.teamId },
      s2.token
    );
    assert(resJoinByTeamId.status === 201, 'Student 2 submits join request via Team ID (201)');
    const reqS2 = resJoinByTeamId.body.data?.request;
    assert(reqS2 && reqS2.status === 'Pending', 'Join request is in Pending status');

    // -------------------------------------------------------------
    // SCENARIO 7: Student Join Request by Invite Code
    // -------------------------------------------------------------
    console.log('\n--- Scenario 7: Student Join Request by Invite Code ---');
    const resJoinByInvite = await request(
      'POST',
      '/api/teams/join',
      { inviteCode: createdTeam.inviteCode },
      s3.token
    );
    assert(resJoinByInvite.status === 201, 'Student 3 submits join request via Invite Code (201)');
    const reqS3 = resJoinByInvite.body.data?.request;
    assert(reqS3 && reqS3.status === 'Pending', 'Invite code request is in Pending status');

    // -------------------------------------------------------------
    // SCENARIO 8: Duplicate Join Request Prevention
    // -------------------------------------------------------------
    console.log('\n--- Scenario 8: Duplicate Join Request Prevention ---');
    const resDupJoin = await request(
      'POST',
      '/api/teams/join',
      { teamId: createdTeam.teamId },
      s2.token
    );
    assert(resDupJoin.status === 400 || resDupJoin.status === 409, 'Duplicate join request while pending rejected with 400/409');

    // -------------------------------------------------------------
    // SCENARIO 9: Cancel Outgoing Join Request Flow
    // -------------------------------------------------------------
    console.log('\n--- Scenario 9: Cancel Outgoing Join Request Flow ---');
    // Student 2 tries to cancel Student 3's request -> 403 / 404
    const resUnauthorizedCancel = await request(
      'DELETE',
      `/api/teams/requests/${reqS3._id}`,
      null,
      s2.token
    );
    assert(resUnauthorizedCancel.status === 403 || resUnauthorizedCancel.status === 404, 'Non-requester cannot cancel another student request');

    // Student 3 cancels their own request -> 200
    const resCancelS3 = await request(
      'DELETE',
      `/api/teams/requests/${reqS3._id}`,
      null,
      s3.token
    );
    assert(resCancelS3.status === 200, 'Student 3 cancels own join request successfully (200)');

    // Re-verify Student 3 can now submit a fresh request again
    const resRejoinS3 = await request(
      'POST',
      '/api/teams/join',
      { inviteCode: createdTeam.inviteCode },
      s3.token
    );
    assert(resRejoinS3.status === 201, 'Student 3 re-submits join request successfully');
    const freshReqS3 = resRejoinS3.body.data?.request;

    // -------------------------------------------------------------
    // SCENARIO 10: Authorization Guards for Leader Actions
    // -------------------------------------------------------------
    console.log('\n--- Scenario 10: Authorization Guards for Team Leader Actions ---');
    const resUnauthorizedAccept = await request(
      'PATCH',
      `/api/teams/requests/${reqS2._id}`,
      { action: 'accept' },
      s2.token
    );
    assert(resUnauthorizedAccept.status === 403, 'Non-leader cannot accept join requests (403)');

    // -------------------------------------------------------------
    // SCENARIO 11: Team Leader Accepts Requests up to Min Size
    // -------------------------------------------------------------
    console.log('\n--- Scenario 11: Team Leader Accepts Join Requests up to Min Size ---');
    // S4 submits request
    const resReqS4 = await request('POST', '/api/teams/join', { teamId: createdTeam.teamId }, s4.token);
    assert(resReqS4.status === 201, 'Student 4 submits join request');
    const reqS4 = resReqS4.body.data?.request;

    // Leader (s1) accepts S2, S3, S4
    const resAcceptS2 = await request('PATCH', `/api/teams/requests/${reqS2._id}`, { action: 'accept' }, s1.token);
    assert(resAcceptS2.status === 200, 'Leader accepts Student 2');

    const resAcceptS3 = await request('PATCH', `/api/teams/requests/${freshReqS3._id}`, { action: 'accept' }, s1.token);
    assert(resAcceptS3.status === 200, 'Leader accepts Student 3');

    const resAcceptS4 = await request('PATCH', `/api/teams/requests/${reqS4._id}`, { action: 'accept' }, s1.token);
    assert(resAcceptS4.status === 200, 'Leader accepts Student 4');

    // Query team from API
    const resTeamStatus = await request('GET', '/api/teams/my', null, s1.token);
    assert(resTeamStatus.status === 200, 'GET /api/teams/my returns 200');
    assert(resTeamStatus.body.data?.team?.members?.length === 4, 'Team members count reached min size 4');
    assert(resTeamStatus.body.data?.team?.isReady === true, 'Team status is ready for submission (min 4 reached)');

    // -------------------------------------------------------------
    // SCENARIO 12: Concurrency Race & Dynamic Max Size (5 members)
    // -------------------------------------------------------------
    console.log('\n--- Scenario 12: Concurrency Race Condition & Dynamic Max Team Size Enforcement ---');
    // Students 5 and 6 submit join requests to TeamAlpha (now at 4 members, capacity 5)
    const resReqS5 = await request('POST', '/api/teams/join', { teamId: createdTeam.teamId }, s5.token);
    const resReqS6 = await request('POST', '/api/teams/join', { teamId: createdTeam.teamId }, s6.token);
    assert(resReqS5.status === 201 && resReqS6.status === 201, 'Students 5 and 6 submitted join requests');

    const reqS5 = resReqS5.body.data?.request;
    const reqS6 = resReqS6.body.data?.request;

    // Send two concurrent accept requests simultaneously using Promise.all
    console.log('    Firing concurrent accept requests for Student 5 and Student 6...');
    const [resRace1, resRace2] = await Promise.all([
      request('PATCH', `/api/teams/requests/${reqS5._id}`, { action: 'accept' }, s1.token),
      request('PATCH', `/api/teams/requests/${reqS6._id}`, { action: 'accept' }, s1.token),
    ]);

    const statuses = [resRace1.status, resRace2.status].sort();
    assert(
      statuses[0] === 200 && (statuses[1] === 400 || statuses[1] === 409),
      `Strictly one accept succeeded (200) and the other was rejected (400/409): [${resRace1.status}, ${resRace2.status}]`
    );

    const checkMaxTeam = await Team.findById(createdTeam._id);
    assert(checkMaxTeam.members.length === 5, `Team member count is strictly capped at max 5 (actual: ${checkMaxTeam.members.length})`);

    // -------------------------------------------------------------
    // SCENARIO 13: Database Consistency Assertion
    // -------------------------------------------------------------
    console.log('\n--- Scenario 13: Database Consistency Assertion (User.team <-> Team.members) ---');
    for (const memberId of checkMaxTeam.members) {
      const uDoc = await User.findById(memberId);
      assert(
        uDoc.team && uDoc.team.toString() === checkMaxTeam._id.toString(),
        `Member ${uDoc.fullName} User.team matches team._id`
      );
    }

    // The student whose accept failed must still have User.team === null
    const failedStudentUser = statuses[0] === resRace1.status && resRace1.status === 200 ? s6.user : s5.user;
    const failedDoc = await User.findById(failedStudentUser._id);
    assert(failedDoc.team === null, `Rejected student ${failedDoc.fullName} User.team remains strictly null`);

    // -------------------------------------------------------------
    // SCENARIO 14: Competing Requests Automatic Cancellation
    // -------------------------------------------------------------
    console.log('\n--- Scenario 14: Competing Requests Automatic Cancellation ---');
    // Student 7 creates a rival team
    const resCreateTeam2 = await request(
      'POST',
      '/api/teams',
      {
        teamName: `P4_RivalTeam_${testRunId}`,
        mentorId: secondMentor.mentorId,
        domain: 'Blockchain & Cybersecurity',
      },
      s7.token
    );
    assert(resCreateTeam2.status === 201, 'Student 7 creates rival team');
    const rivalTeam = resCreateTeam2.body.data?.team;

    // Create a new fresh student 8 who sends join requests to BOTH TeamAlpha (if space permitted, or RivalTeam)
    const s8User = await User.create({
      fullName: `P4 Student 8 - ${testRunId}`,
      email: `student8_${testRunId}@test.edu`,
      passwordHash: '$2a$10$wE4QkC3k2d8rFwYq2U0z0eX1kL9iR0pT9zQ.8Z7V1wP6c5X4y3Z2a',
      college: 'SRIT Autonomous',
      department: 'ECE',
      year: 2,
      role: 'student',
      isVerified: true,
      team: null,
    });
    const s8Token = makeToken(s8User);

    // S8 sends join request to RivalTeam
    const resS8ToRival = await request('POST', '/api/teams/join', { teamId: rivalTeam.teamId }, s8Token);
    assert(resS8ToRival.status === 201, 'Student 8 sends join request to RivalTeam');
    const reqS8ToRival = resS8ToRival.body.data?.request;

    // Also create another rival team to test competing request
    const s9User = await User.create({
      fullName: `P4 Student 9 - ${testRunId}`,
      email: `student9_${testRunId}@test.edu`,
      passwordHash: '$2a$10$wE4QkC3k2d8rFwYq2U0z0eX1kL9iR0pT9zQ.8Z7V1wP6c5X4y3Z2a',
      college: 'SRIT Autonomous',
      department: 'CSE',
      year: 4,
      role: 'student',
      isVerified: true,
      team: null,
    });
    const s9Token = makeToken(s9User);

    const resCreateTeam3 = await request(
      'POST',
      '/api/teams',
      {
        teamName: `P4_TeamThree_${testRunId}`,
        mentorId: secondMentor.mentorId,
        domain: 'IoT & Embedded Systems',
      },
      s9Token
    );
    const team3 = resCreateTeam3.body.data?.team;

    // S8 also sends join request to Team 3
    const resS8ToTeam3 = await request('POST', '/api/teams/join', { teamId: team3.teamId }, s8Token);
    assert(resS8ToTeam3.status === 201, 'Student 8 sends competing join request to Team 3');
    const reqS8ToTeam3 = resS8ToTeam3.body.data?.request;

    // Now Leader 7 accepts S8 into RivalTeam
    const resAcceptS8 = await request('PATCH', `/api/teams/requests/${reqS8ToRival._id}`, { action: 'accept' }, s7.token);
    assert(resAcceptS8.status === 200, 'Leader 7 accepts Student 8 into RivalTeam');

    // Check that Student 8's request to Team 3 was automatically cancelled
    const checkTeam3Request = await JoinRequest.findById(reqS8ToTeam3._id);
    assert(
      checkTeam3Request.status === 'Cancelled',
      `Student 8 request to Team 3 is automatically Cancelled (status: ${checkTeam3Request.status})`
    );

    // -------------------------------------------------------------
    // SCENARIO 15: Leader Member Removal & Leader Protection
    // -------------------------------------------------------------
    console.log('\n--- Scenario 15: Team Leader Member Removal & Leader Protection ---');
    // Leader (s1) attempts to remove themselves -> 400
    const resRemoveSelf = await request(
      'DELETE',
      `/api/teams/members/${s1.user._id}`,
      null,
      s1.token
    );
    assert(resRemoveSelf.status === 400, 'Leader cannot remove themselves from team (400)');

    // Leader removes Student 4
    const resRemoveS4 = await request(
      'DELETE',
      `/api/teams/members/${s4.user._id}`,
      null,
      s1.token
    );
    assert(resRemoveS4.status === 200, 'Leader removes Student 4 successfully (200)');

    // Check DB: s4 User.team is cleared to null
    const s4AfterDoc = await User.findById(s4.user._id);
    assert(s4AfterDoc.team === null, 'Removed student User.team is set back to null');

    const teamAfterRemoval = await Team.findById(createdTeam._id);
    assert(
      !teamAfterRemoval.members.some((m) => m.toString() === s4.user._id.toString()),
      'Student 4 ID removed from Team.members array'
    );
    assert(teamAfterRemoval.members.length === 4, 'Team member count reduced to 4');

    // -------------------------------------------------------------
    // SCENARIO 16: Public Lookup Preview, Admin & Mentor Team Views
    // -------------------------------------------------------------
    console.log('\n--- Scenario 16: Public Preview, Admin & Mentor Team Views ---');
    // Public invite lookup
    const resPublicLookup = await request('GET', `/api/teams/lookup/${createdTeam.inviteCode}`);
    assert(resPublicLookup.status === 200, 'Public lookup by invite code returns 200');
    assert(resPublicLookup.body.data?.team?.teamId === createdTeam.teamId, 'Public preview has correct Team ID');
    assert(resPublicLookup.body.data?.team?.leaderName, 'Public preview includes leader name');
    assert(resPublicLookup.body.data?.team?.inviteCode === undefined, 'Public preview does not leak inviteCode unnecessarily');

    // Admin Directory
    const resAdminTeams = await request('GET', '/api/admin/teams', null, adminToken);
    assert(resAdminTeams.status === 200, 'GET /api/admin/teams returns 200');
    assert(Array.isArray(resAdminTeams.body.data?.teams), 'Admin receives teams list');
    assert(resAdminTeams.body.data?.teams.some((t) => t.teamId === createdTeam.teamId), 'Admin list contains created team');

    // Admin Reassign Mentor
    const resReassign = await request(
      'PATCH',
      `/api/admin/teams/${createdTeam._id}/mentor`,
      { mentorId: secondMentor.mentorId },
      adminToken
    );
    assert(resReassign.status === 200, 'Admin reassigns faculty mentor successfully (200)');
    const teamAfterReassign = await Team.findById(createdTeam._id).populate('mentor');
    assert(teamAfterReassign.mentor?.mentorId === secondMentor.mentorId, 'Team mentor updated to new mentor in DB');

    // Mentor Assigned Teams View (secondMentor was assigned to createdTeam)
    const secondMentorToken = makeToken({ _id: secondMentor._id, role: 'mentor' });

    const resMentorTeams = await request('GET', '/api/mentor/teams', null, secondMentorToken);
    assert(resMentorTeams.status === 200, 'GET /api/mentor/teams returns 200');
    assert(resMentorTeams.body.data?.teams?.some((t) => t.teamId === createdTeam.teamId), 'Mentor view contains assigned team');

  } catch (err) {
    console.error('Fatal error during test execution:', err);
    failed++;
  } finally {
    if (server) {
      server.close();
    }
    await mongoose.connection.close();

    console.log('\n====================================================');
    console.log(`  PHASE 4 TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log('====================================================\n');

    process.exit(failed > 0 ? 1 : 0);
  }
}

runTests();
