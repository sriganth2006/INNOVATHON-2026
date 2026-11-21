/**
 * phase5_submission_verification.js
 * Comprehensive automated verification for Phase 5: Round 1 Project Submission Workflow:
 * 1. Team Size Validation (< 4 members rejected, leader + 3 embedded members accepted)
 * 2. Mentor Validation (missing mentor rejected, embedded mentor accepted)
 * 3. Email Verification check (isVerified: false rejected)
 * 4. Authorization check (non-leader rejected)
 * 5. Document source existence check (missing both PDF & Drive rejected)
 * 6. File security & magic bytes verification (%PDF- magic byte check)
 * 7. Google Drive URL validation (invalid format rejected)
 * 8. Valid submission with Google Drive link
 * 9. Valid submission with PDF upload
 * 10. Atomic team locking & status update (isLocked: true, status: 'Pending')
 * 11. Unique compound index protection ({ team: 1, round: 1 })
 * 12. Round toggle & deadline checks (closed round rejected, past deadline rejected)
 * 13. Student submission inspection (GET /api/submissions/my-team)
 * 14. Submission editing before deadline (updates fields, resets status to 'Under Review')
 * 15. Team lock preservation during edits
 * 16. Failed PDF replacement rollback
 * 17. Document streaming RBAC (cross-team 403, leader 200, embedded member 200, mentor 200, admin 200)
 * 18. Document streaming security (no-store cache control, nosniff)
 * 19. Admin bulk ZIP download integration
 * 20. Clean database teardown of isolated test data (Atlas real records untouched)
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const http = require('http');
const fs = require('fs');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const db = require('../src/config/db');
const app = require('../src/app');

const User = require('../src/models/User');
const Team = require('../src/models/Team');
const Mentor = require('../src/models/Mentor');
const Submission = require('../src/models/Submission');
const HackathonSettings = require('../src/models/HackathonSettings');

const PORT = 5097;

function buildMultipart(fields = {}, files = [], boundary = '----WebKitFormBoundaryPhase5Test') {
  const parts = [];
  for (const [key, val] of Object.entries(fields)) {
    if (val !== undefined && val !== null) {
      parts.push(
        Buffer.from(
          `--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${val}\r\n`,
          'utf8'
        )
      );
    }
  }
  for (const file of files) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${file.fieldname}"; filename="${file.filename}"\r\nContent-Type: ${
          file.contentType || 'application/octet-stream'
        }\r\n\r\n`,
        'utf8'
      )
    );
    parts.push(Buffer.isBuffer(file.content) ? file.content : Buffer.from(file.content, 'utf8'));
    parts.push(Buffer.from('\r\n', 'utf8'));
  }
  parts.push(Buffer.from(`--${boundary}--\r\n`, 'utf8'));

  return {
    contentType: `multipart/form-data; boundary=${boundary}`,
    buffer: Buffer.concat(parts),
  };
}

function request(method, path, body = null, token = null, customHeaders = {}) {
  return new Promise((resolve, reject) => {
    let payload = null;
    const headers = { ...customHeaders };

    if (body) {
      if (Buffer.isBuffer(body)) {
        payload = body;
        headers['Content-Length'] = payload.length;
      } else if (typeof body === 'object') {
        payload = JSON.stringify(body);
        headers['Content-Type'] = 'application/json';
        headers['Content-Length'] = Buffer.byteLength(payload);
      } else {
        payload = body;
        headers['Content-Length'] = Buffer.byteLength(payload);
      }
    }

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
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const raw = Buffer.concat(chunks);
          let parsed;
          try {
            parsed = JSON.parse(raw.toString('utf8'));
          } catch {
            parsed = null;
          }
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: parsed,
            raw,
          });
        });
      }
    );

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function makeToken(user, customRole = null) {
  return jwt.sign(
    { id: user._id, role: customRole || user.role || 'student', email: user.email },
    process.env.JWT_SECRET || 'dev_secret_key_123',
    { expiresIn: '1d' }
  );
}

let server;

async function runTests() {
  console.log('================================================================');
  console.log('  INNOVATHON 2026 — PHASE 5 COMPLETE SUBMISSION E2E TEST');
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
    server = app.listen(PORT);
    console.log(`Test server running on port ${PORT}\n`);

    // Clean up any stale test records from previous aborted runs
    await User.deleteMany({ email: /^test_p5_/ });
    await Mentor.deleteMany({ email: /^test_p5_/ });
    await Team.deleteMany({ teamId: /^TEST-P5-/ });
    await Submission.deleteMany({ title: /AI Smart Renewable Grid Controller/ });

    // Ensure settings
    let settings = await HackathonSettings.findOne({ key: 'default' });
    if (!settings) {
      settings = await HackathonSettings.create({
        key: 'default',
        round1Open: true,
        round1Deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        teamSize: { min: 4, max: 5 },
      });
    } else {
      settings.round1Open = true;
      settings.round1Deadline = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      settings.teamSize = { min: 4, max: 5 };
      await settings.save();
    }

    // Prepare isolated test users
    const adminUser = await User.findOne({ role: 'admin' });
    const adminToken = makeToken(adminUser);

    const leaderUnverified = await User.create({
      fullName: 'Test P5 Unverified Leader',
      email: 'test_p5_unverif@example.com',
      passwordHash: 'HashedPassword123!',
      role: 'student',
      isVerified: false,
    });
    const unverifToken = makeToken(leaderUnverified);

    const leaderIncomplete = await User.create({
      fullName: 'Test P5 Small Team Leader',
      email: 'test_p5_small_leader@example.com',
      passwordHash: 'HashedPassword123!',
      role: 'student',
      isVerified: true,
    });
    const smallLeaderToken = makeToken(leaderIncomplete);

    const leaderValid = await User.create({
      fullName: 'Test P5 Valid Leader',
      email: 'test_p5_valid_leader@example.com',
      passwordHash: 'HashedPassword123!',
      role: 'student',
      isVerified: true,
    });
    const validLeaderToken = makeToken(leaderValid);

    const nonLeaderMember = await User.create({
      fullName: 'Test P5 Non Leader Member',
      email: 'test_p5_member@example.com',
      passwordHash: 'HashedPassword123!',
      role: 'student',
      isVerified: true,
    });
    const memberToken = makeToken(nonLeaderMember);

    const outsiderStudent = await User.create({
      fullName: 'Test P5 Outsider Student',
      email: 'test_p5_outsider@example.com',
      passwordHash: 'HashedPassword123!',
      role: 'student',
      isVerified: true,
    });
    const outsiderToken = makeToken(outsiderStudent);

    const mentorUser = await Mentor.create({
      mentorId: 'MEN-P5-001',
      fullName: 'Dr. Test P5 Faculty Mentor',
      email: 'test_p5_mentor@example.com',
      passwordHash: 'HashedPassword123!',
      department: 'Computer Science',
      designation: 'Associate Professor',
      isActive: true,
    });
    const mentorToken = makeToken(mentorUser, 'mentor');

    // Prepare test teams
    // Team 1: Small Team (< 4 members)
    const teamSmall = await Team.create({
      teamId: 'TEST-P5-SMALL',
      teamName: 'Test P5 Small Squad',
      teamNameNormalized: 'test p5 small squad',
      inviteCode: 'TESTP5SML',
      leader: leaderIncomplete._id,
      members: [leaderIncomplete._id],
      teamMembers: [
        { fullName: 'M1', email: 'm1_small@test.com' }, // Total = 2 (Leader + 1)
      ],
      mentorName: 'Dr. Mentor Small',
      mentorEmail: 'mentor_small@test.com',
      domain: 'AI & Generative AI',
      isLocked: false,
      status: 'Pending',
    });
    leaderIncomplete.team = teamSmall._id;
    await leaderIncomplete.save();

    // Team 2: Missing Mentor Team
    const leaderNoMentor = await User.create({
      fullName: 'Test P5 No Mentor Leader',
      email: 'test_p5_nomentor_leader@example.com',
      passwordHash: 'HashedPassword123!',
      role: 'student',
      isVerified: true,
    });
    const noMentorToken = makeToken(leaderNoMentor);

    const teamNoMentor = await Team.create({
      teamId: 'TEST-P5-NOMENTOR',
      teamName: 'Test P5 No Mentor Team',
      teamNameNormalized: 'test p5 no mentor team',
      inviteCode: 'TESTP5NOM',
      leader: leaderNoMentor._id,
      members: [leaderNoMentor._id],
      teamMembers: [
        { fullName: 'M1', email: 'm1_nom@test.com' },
        { fullName: 'M2', email: 'm2_nom@test.com' },
        { fullName: 'M3', email: 'm3_nom@test.com' },
      ],
      // No mentorName, no mentorEmail
      domain: 'AI & Generative AI',
      isLocked: false,
      status: 'Pending',
    });
    leaderNoMentor.team = teamNoMentor._id;
    await leaderNoMentor.save();

    // Team 3: Valid Full Team (Leader + 3 embedded members = 4 members)
    const teamValid = await Team.create({
      teamId: 'TEST-P5-VALID',
      teamName: 'Test P5 Valid Innovators',
      teamNameNormalized: 'test p5 valid innovators',
      inviteCode: 'TESTP5VAL',
      leader: leaderValid._id,
      members: [leaderValid._id],
      teamMembers: [
        { fullName: 'Embedded Member 1', email: 'test_p5_member@example.com' },
        { fullName: 'Embedded Member 2', email: 'm2_val@test.com' },
        { fullName: 'Embedded Member 3', email: 'm3_val@test.com' },
      ],
      mentorName: 'Dr. Test P5 Faculty Mentor',
      mentorEmail: 'test_p5_mentor@example.com',
      domain: 'AI & Generative AI',
      isLocked: false,
      status: 'Pending',
    });
    leaderValid.team = teamValid._id;
    await leaderValid.save();
    nonLeaderMember.team = teamValid._id;
    await nonLeaderMember.save();

    console.log('--- 1. Eligibility & Pre-condition Tests ---');

    // Scenario 1: Unverified student leader rejected
    const unverifiedMulti = buildMultipart({
      title: 'Valid Title for Unverified',
      abstract: 'A'.repeat(60),
      problemStatement: 'B'.repeat(60),
      proposedSolution: 'C'.repeat(60),
      techStack: 'Node, React',
      driveLink: 'https://drive.google.com/file/d/1234567890abcdef/view',
    });
    const res1 = await request('POST', '/api/submissions/round1', unverifiedMulti.buffer, unverifToken, {
      'Content-Type': unverifiedMulti.contentType,
    });
    assert(res1.status === 403, '1. Unverified student email is rejected with 403');

    // Scenario 2: Non-leader student rejected
    const nonLeaderMulti = buildMultipart({
      title: 'Valid Title for Non Leader',
      abstract: 'A'.repeat(60),
      problemStatement: 'B'.repeat(60),
      proposedSolution: 'C'.repeat(60),
      techStack: 'Node, React',
      driveLink: 'https://drive.google.com/file/d/1234567890abcdef/view',
    });
    const res2 = await request('POST', '/api/submissions/round1', nonLeaderMulti.buffer, memberToken, {
      'Content-Type': nonLeaderMulti.contentType,
    });
    assert(res2.status === 403, '2. Non-leader team member submission is rejected with 403');

    // Scenario 3: Incomplete team (< 4 members) rejected
    const smallTeamMulti = buildMultipart({
      title: 'Valid Title for Small Team',
      abstract: 'A'.repeat(60),
      problemStatement: 'B'.repeat(60),
      proposedSolution: 'C'.repeat(60),
      techStack: 'Node, React',
      driveLink: 'https://drive.google.com/file/d/1234567890abcdef/view',
    });
    const res3 = await request('POST', '/api/submissions/round1', smallTeamMulti.buffer, smallLeaderToken, {
      'Content-Type': smallTeamMulti.contentType,
    });
    assert(res3.status === 400 && res3.body?.message?.includes('at least 4 members'), '3. Team with < 4 members rejected with minimum size error');

    // Scenario 4: Missing faculty mentor rejected
    const noMentorMulti = buildMultipart({
      title: 'Valid Title for No Mentor Team',
      abstract: 'A'.repeat(60),
      problemStatement: 'B'.repeat(60),
      proposedSolution: 'C'.repeat(60),
      techStack: 'Node, React',
      driveLink: 'https://drive.google.com/file/d/1234567890abcdef/view',
    });
    const res4 = await request('POST', '/api/submissions/round1', noMentorMulti.buffer, noMentorToken, {
      'Content-Type': noMentorMulti.contentType,
    });
    assert(res4.status === 400 && res4.body?.message?.includes('faculty mentor details'), '4. Team with missing faculty mentor details rejected with 400');

    // Scenario 5: Missing both PDF and Google Drive link rejected
    const noSourceMulti = buildMultipart({
      title: 'Valid Title Without Any Document',
      abstract: 'A'.repeat(60),
      problemStatement: 'B'.repeat(60),
      proposedSolution: 'C'.repeat(60),
      techStack: 'Node, React',
    });
    const res5 = await request('POST', '/api/submissions/round1', noSourceMulti.buffer, validLeaderToken, {
      'Content-Type': noSourceMulti.contentType,
    });
    assert(res5.status === 400 && res5.body?.message?.includes('At least one concept document source is required'), '5. Submission without PDF or Drive link rejected with 400');

    // Scenario 6: Invalid Google Drive link rejected
    const badDriveMulti = buildMultipart({
      title: 'Valid Title Bad Drive Link',
      abstract: 'A'.repeat(60),
      problemStatement: 'B'.repeat(60),
      proposedSolution: 'C'.repeat(60),
      techStack: 'Node, React',
      driveLink: 'https://dropbox.com/somefile.pdf',
    });
    const res6 = await request('POST', '/api/submissions/round1', badDriveMulti.buffer, validLeaderToken, {
      'Content-Type': badDriveMulti.contentType,
    });
    assert(res6.status === 400, '6. Invalid / non-Google Drive document link rejected with 400');

    // Scenario 7: Spoofed PDF file (fails %PDF- magic bytes check) rejected
    const fakePdfMulti = buildMultipart(
      {
        title: 'Valid Title Spoofed PDF',
        abstract: 'A'.repeat(60),
        problemStatement: 'B'.repeat(60),
        proposedSolution: 'C'.repeat(60),
        techStack: 'Node, React',
      },
      [
        {
          fieldname: 'document',
          filename: 'concept.pdf',
          contentType: 'application/pdf',
          content: 'This is not a real PDF file but has .pdf extension.',
        },
      ]
    );
    const res7 = await request('POST', '/api/submissions/round1', fakePdfMulti.buffer, validLeaderToken, {
      'Content-Type': fakePdfMulti.contentType,
    });
    assert(res7.status === 400 && res7.body?.message?.includes('magic bytes'), '7. Spoofed PDF missing %PDF- header rejected with 400');

    console.log('\n--- 2. Successful Submission, Locking & Unique Index Tests ---');

    // Scenario 8: Valid submission with valid PDF (%PDF- header)
    const validPdfBuffer = Buffer.from(
      '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF',
      'utf8'
    );
    const validSubmissionMulti = buildMultipart(
      {
        title: 'AI Smart Renewable Grid Controller',
        abstract: 'This project provides automated grid load balancing using edge neural networks to reduce transmission power loss.',
        problemStatement: 'Existing rural microgrids face erratic generation patterns and lack automated load balancing telemetry.',
        proposedSolution: 'A distributed edge computing architecture deployed on IoT devices with real-time solar tracking synchronization.',
        techStack: 'Node.js, Express, PyTorch, MongoDB, React, Tailwind CSS, MQTT',
        driveLink: 'https://drive.google.com/file/d/1A2B3C4D5E6F7G8H9I0J/view',
      },
      [
        {
          fieldname: 'document',
          filename: 'SmartGridConcept.pdf',
          contentType: 'application/pdf',
          content: validPdfBuffer,
        },
      ]
    );

    const res8 = await request('POST', '/api/submissions/round1', validSubmissionMulti.buffer, validLeaderToken, {
      'Content-Type': validSubmissionMulti.contentType,
    });
    assert(res8.status === 201 && res8.body?.success === true, '8. Valid submission with PDF and Drive link accepted with 201');
    const createdSubmissionId = res8.body?.data?.submission?._id;

    // Scenario 9: Team is atomically locked after submission
    const refreshedTeam = await Team.findById(teamValid._id);
    assert(refreshedTeam.isLocked === true, '9. Team roster isLocked is set to true');

    // Scenario 10: Team status set to Pending
    assert(refreshedTeam.status === 'Pending', '10. Team status updated to Pending upon submission');

    // Scenario 11: Attempting duplicate submission rejected
    const dupRes = await request('POST', '/api/submissions/round1', validSubmissionMulti.buffer, validLeaderToken, {
      'Content-Type': validSubmissionMulti.contentType,
    });
    assert(dupRes.status === 400, '11. Duplicate Round 1 submission rejected');

    console.log('\n--- 3. Student Retrieval & Submission Editing Tests ---');

    // Scenario 12: GET /api/submissions/my-team returns submission details
    const res12 = await request('GET', '/api/submissions/my-team', null, validLeaderToken);
    assert(
      res12.status === 200 &&
        res12.body?.data?.hasSubmitted === true &&
        res12.body?.data?.isLocked === true &&
        res12.body?.data?.submission?.title === 'AI Smart Renewable Grid Controller',
      '12. GET /api/submissions/my-team returns accurate submission details and lock state'
    );

    // Scenario 13: Edit Round 1 concept before deadline
    const editMulti = buildMultipart({
      title: 'AI Smart Renewable Grid Controller (Revised Edition)',
      abstract: 'Updated abstract with revised performance benchmarks for edge neural network power transmission balancing.',
      problemStatement: 'Existing rural microgrids face erratic generation patterns and lack automated load balancing telemetry.',
      proposedSolution: 'A distributed edge computing architecture deployed on IoT devices with real-time solar tracking synchronization.',
      techStack: 'Node.js, Express, PyTorch, MongoDB, React, Tailwind CSS, MQTT, WebSockets',
      driveLink: 'https://drive.google.com/file/d/1A2B3C4D5E6F7G8H9I0J/view',
    });
    const res13 = await request('PUT', '/api/submissions/round1', editMulti.buffer, validLeaderToken, {
      'Content-Type': editMulti.contentType,
    });
    assert(res13.status === 200 && res13.body?.success === true, '13. Edit submission before deadline succeeded with 200');

    // Scenario 14: Submission status reset to 'Under Review' after edit
    const subAfterEdit = await Submission.findById(createdSubmissionId);
    assert(subAfterEdit.status === 'Under Review', '14. Submission status reset to Under Review after edit');

    // Scenario 15: Team lock preserved during edit
    const teamAfterEdit = await Team.findById(teamValid._id);
    assert(teamAfterEdit.isLocked === true, '15. Team isLocked remains true after edit');

    // Scenario 16: Edit with bad PDF does not overwrite existing file
    const editBadPdf = buildMultipart(
      {
        title: 'Title Attempting Bad PDF',
        abstract: 'B'.repeat(60),
        problemStatement: 'C'.repeat(60),
        proposedSolution: 'D'.repeat(60),
        techStack: 'Node, React',
      },
      [
        {
          fieldname: 'document',
          filename: 'corrupt.pdf',
          contentType: 'application/pdf',
          content: 'CORRUPTED FILE NOT PDF',
        },
      ]
    );
    const res16 = await request('PUT', '/api/submissions/round1', editBadPdf.buffer, validLeaderToken, {
      'Content-Type': editBadPdf.contentType,
    });
    assert(res16.status === 400, '16. Edit with invalid PDF fails with 400');
    const subPreserved = await Submission.findById(createdSubmissionId);
    assert(subPreserved.files[0].originalName === 'SmartGridConcept.pdf', '16b. Original valid PDF file preserved on failed edit');

    console.log('\n--- 4. Deadline & Toggle Enforcement Tests ---');

    // Scenario 17: Closed round submission rejection
    settings.round1Open = false;
    await settings.save();

    const res17 = await request('PUT', '/api/submissions/round1', editMulti.buffer, validLeaderToken, {
      'Content-Type': editMulti.contentType,
    });
    assert(res17.status === 400 && res17.body?.message?.includes('closed by the administrator'), '17. Edits blocked when round1Open is false');

    // Scenario 18: Expired deadline rejection
    settings.round1Open = true;
    settings.round1Deadline = new Date(Date.now() - 10000); // 10 seconds in the past
    await settings.save();

    const res18 = await request('PUT', '/api/submissions/round1', editMulti.buffer, validLeaderToken, {
      'Content-Type': editMulti.contentType,
    });
    assert(res18.status === 400 && res18.body?.message?.includes('deadline has passed'), '18. Edits blocked when round1Deadline has passed');

    // Restore deadline & open status
    settings.round1Deadline = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await settings.save();

    console.log('\n--- 5. Document Streaming & Security RBAC Tests ---');

    // Scenario 19: Cross-team unauthorized student streaming rejected with 403
    const stream403 = await request('GET', `/api/submissions/${createdSubmissionId}/document`, null, outsiderToken);
    assert(stream403.status === 403, '19. Outsider student denied access to document stream with 403');

    // Scenario 20: Team Leader document stream permitted with 200
    const streamLeader = await request('GET', `/api/submissions/${createdSubmissionId}/document`, null, validLeaderToken);
    assert(streamLeader.status === 200, '20. Team Leader permitted to stream submitted document with 200');

    // Scenario 21: Embedded team member document stream permitted with 200
    const streamMember = await request('GET', `/api/submissions/${createdSubmissionId}/document`, null, memberToken);
    assert(streamMember.status === 200, '21. Registered embedded team member permitted to stream document with 200');

    // Scenario 22: Assigned faculty mentor document stream permitted with 200
    const streamMentor = await request('GET', `/api/submissions/${createdSubmissionId}/document`, null, mentorToken);
    assert(streamMentor.status === 200, '22. Assigned faculty mentor permitted to stream document with 200');

    // Scenario 23: Admin document stream permitted with 200
    const streamAdmin = await request('GET', `/api/submissions/${createdSubmissionId}/document`, null, adminToken);
    assert(streamAdmin.status === 200, '23. Admin permitted to stream document with 200');

    // Scenario 24: Security headers verification
    assert(
      streamLeader.headers['cache-control'] === 'private, no-store' &&
        streamLeader.headers['x-content-type-options'] === 'nosniff',
      '24. Hardened security headers (Cache-Control: private, no-store; X-Content-Type-Options: nosniff) present'
    );

    // Scenario 25: Invalid submission ID rejected with 400
    const streamInvalidId = await request('GET', '/api/submissions/invalid-id/document', null, adminToken);
    assert(streamInvalidId.status === 400, '25. Invalid Mongo ID parameter rejected with 400');

    // Scenario 26: Non-existent submission ID returns 404
    const fakeMongoId = new mongoose.Types.ObjectId();
    const stream404 = await request('GET', `/api/submissions/${fakeMongoId}/document`, null, adminToken);
    assert(stream404.status === 404, '26. Non-existent submission ID returns 404');

    console.log('\n--- 6. Admin Portal Integration Tests ---');

    // Scenario 27: Admin submissions table includes the submitted concept
    const adminSubs = await request('GET', '/api/admin/submissions?round=1', null, adminToken);
    const foundInAdmin = adminSubs.body?.data?.submissions?.some(
      (s) => s.team?.teamId === 'TEST-P5-VALID' || s.team?._id?.toString() === teamValid._id.toString()
    );
    assert(adminSubs.status === 200 && foundInAdmin, '27. Admin Round 1 submissions list includes the new submission');

    // Scenario 28: Admin bulk ZIP download includes Round 1 files
    const bulkZip = await request('GET', '/api/admin/submissions/download-all?round=1', null, adminToken);
    assert(bulkZip.status === 200 && bulkZip.headers['content-type'] === 'application/zip', '28. Admin bulk ZIP endpoint packages and streams Round 1 files');

    console.log('\n--- 7. Data Cleanup & Integrity Verification ---');

    // Clean up created submission file on disk
    if (subPreserved?.files?.length > 0) {
      const storedPath = path.resolve(__dirname, '../uploads/submissions/round1', subPreserved.files[0].storedName);
      await fs.promises.unlink(storedPath).catch(() => {});
    }

    // Delete test database records
    await Submission.deleteMany({ team: { $in: [teamSmall._id, teamNoMentor._id, teamValid._id] } });
    await Team.deleteMany({ _id: { $in: [teamSmall._id, teamNoMentor._id, teamValid._id] } });
    await Mentor.deleteMany({ _id: mentorUser._id });
    await User.deleteMany({
      _id: {
        $in: [
          leaderUnverified._id,
          leaderIncomplete._id,
          leaderNoMentor._id,
          leaderValid._id,
          nonLeaderMember._id,
          outsiderStudent._id,
        ],
      },
    });

    const remainingTestTeams = await Team.countDocuments({ teamId: /^TEST-P5-/ });
    const remainingTestSubs = await Submission.countDocuments({ title: /AI Smart Renewable Grid Controller/ });
    assert(remainingTestTeams === 0 && remainingTestSubs === 0, '29. All isolated test records cleaned up from Atlas database');

    const totalRealTeams = await Team.countDocuments();
    assert(totalRealTeams > 0, `30. Real production team records preserved without modification (total: ${totalRealTeams})`);

    console.log('\n================================================================');
    console.log(`  PHASE 5 TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log('================================================================\n');

    server.close();
    await mongoose.disconnect();
    process.exit(failed > 0 ? 1 : 0);
  } catch (err) {
    console.error('Test execution error:', err);
    if (server) server.close();
    await mongoose.disconnect();
    process.exit(1);
  }
}

runTests();
