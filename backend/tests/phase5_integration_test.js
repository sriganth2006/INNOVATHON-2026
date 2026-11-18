/**
 * phase5_integration_test.js
 * Comprehensive automated verification of all Phase 5 features:
 * Test 1:  3-member team submission rejection (400)
 * Test 2:  Missing mentor rejection (400)
 * Test 3:  Deactivated mentor rejection (400)
 * Test 4:  Mentor deactivation concurrency race (eligibilityLockVersion write lock)
 * Test 5:  Non-leader student rejection (403)
 * Test 6:  Unverified student rejection (403)
 * Test 7:  Teamless student rejection (400)
 * Test 8:  Missing document source rejection (neither PDF nor driveLink) (400)
 * Test 9:  Spoofed PDF MIME rejection (magic bytes check) (400)
 * Test 10: Invalid PDF magic bytes rejection (400)
 * Test 11: PDF > 10MB rejection (400)
 * Test 12: Invalid Google Drive URL rejection (hostname/path) (400)
 * Test 13: Initial submission rejected when round1Open === false (400)
 * Test 14: Initial submission rejected after round1Deadline (400)
 * Test 15: Successful initial PDF submission (201, status: 'Under Review')
 * Test 16: Team roster locked (team.isLocked === true)
 * Test 17: Post-lock member removal blocked (400)
 * Test 18: Post-lock join request blocked (400)
 * Test 19: Edit without replacement PDF preserves existing PDF and metadata (200)
 * Test 20: Successful PDF replacement during edit (old PDF deleted, new stored) (200)
 * Test 21: Failed edit preserves previous file and DB record (400)
 * Test 22: Simultaneous submission and member removal race condition (strictly one succeeds)
 * Test 23: Unauthorized edit guard (403)
 * Test 24: Edit rejected when round1Open === false (400)
 * Test 25: Edit rejected after round1Deadline (400)
 * Test 26: Secure streaming (Cache-Control, containment, cross-team 403), mentor review & feedback ('Feedback Provided'), editing resets to 'Under Review' preserving history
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
const HackathonSettings = require('../src/models/HackathonSettings');

const PORT = 5095;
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
    let header = `--${boundary}${crlf}Content-Disposition: form-data; name="${file.fieldname}"; filename="${file.filename}"${crlf}Content-Type: ${file.contentType || 'application/pdf'}${crlf}${crlf}`;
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
              body: JSON.parse(rawStr),
              rawBuffer: fullBuf,
            });
          } catch {
            resolve({
              status: res.statusCode,
              headers: res.headers,
              raw: rawStr,
              rawBuffer: fullBuf,
            });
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
    { id: user._id, role: role || user.role },
    process.env.JWT_SECRET || 'dev_secret_key_123',
    { expiresIn: '1h' }
  );
}

// Generates a mock valid PDF buffer
function makeValidPdfBuffer(content = 'Test PDF concept content') {
  return Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Contents 4 0 R>>endobj\n4 0 obj<</Length 44>>stream\nBT /F1 12 Tf 100 700 Td (${content}) Tj ET\nendstream\nendobj\nxref\n0 5\n0000000000 65535 f\n0000000009 00000 n\n0000000058 00000 n\n0000000115 00000 n\n0000000196 00000 n\ntrailer<</Size 5/Root 1 0 R>>\nstartxref\n290\n%%EOF\n`);
}

async function runTests() {
  console.log('--- STARTING PHASE 5 COMPREHENSIVE INTEGRATION SUITE ---');

  const dbTarget = process.env.DB_TARGET || 'atlas';
  const uri = dbTarget === 'atlas' ? process.env.MONGO_URI : process.env.MONGO_LOCAL_URI;
  await db.connect(dbTarget, uri);
  server = app.listen(PORT);
  await new Promise((res) => setTimeout(res, 300));

  let passed = 0;
  let total = 26;

  try {
    // 0. Environment Setup
    console.log('[Setup] Cleaning up test data & ensuring baseline settings...');
    await User.deleteMany({ email: /@phase5test\.com$/ });
    await Mentor.deleteMany({ email: /@phase5test\.com$/ });
    await Team.deleteMany({ teamName: /Phase 5/ });
    await Submission.deleteMany({ projectTitle: /Phase 5/ });

    let settings = await HackathonSettings.findOne();
    if (!settings) {
      settings = await HackathonSettings.create({
        currentRound: 'Round 1',
        round1Open: true,
        teamSize: { min: 4, max: 5 },
        round1Deadline: new Date(Date.now() + 86400000), // 24 hours in future
      });
    } else {
      settings.currentRound = 'Round 1';
      settings.round1Open = true;
      settings.teamSize = { min: 4, max: 5 };
      settings.round1Deadline = new Date(Date.now() + 86400000);
      await settings.save();
    }

    const dummyHash = '$2a$10$wE4QkC3k2d8rFwYq2U0z0eX1kL9iR0pT9zQ.8Z7V1wP6c5X4y3Z2a';

    // Create Admin
    const adminUser = await User.create({
      fullName: 'Admin P5',
      email: 'admin@phase5test.com',
      passwordHash: dummyHash,
      role: 'admin',
      isVerified: true,
    });
    const adminToken = makeToken(adminUser, 'admin');

    // Create Mentor
    const mentorUser = await Mentor.create({
      fullName: 'Dr. Mentor P5',
      email: 'mentor@phase5test.com',
      passwordHash: dummyHash,
      mentorId: 'MEN-2026-901',
      department: 'Computer Science',
      designation: 'Professor',
      organization: 'SRIT CSE',
      isActive: true,
      mustChangePassword: false,
      eligibilityLockVersion: 0,
    });
    const mentorToken = makeToken(mentorUser, 'mentor');

    // Create Students
    const studentLeader = await User.create({
      fullName: 'Student Leader P5',
      email: 'leader@phase5test.com',
      passwordHash: dummyHash,
      role: 'student',
      isVerified: true,
    });
    const leaderToken = makeToken(studentLeader, 'student');

    const studentM1 = await User.create({
      fullName: 'Student Member 1',
      email: 'm1@phase5test.com',
      passwordHash: dummyHash,
      role: 'student',
      isVerified: true,
    });
    const m1Token = makeToken(studentM1, 'student');

    const studentM2 = await User.create({
      fullName: 'Student Member 2',
      email: 'm2@phase5test.com',
      passwordHash: dummyHash,
      role: 'student',
      isVerified: true,
    });

    const studentM3 = await User.create({
      fullName: 'Student Member 3',
      email: 'm3@phase5test.com',
      passwordHash: dummyHash,
      role: 'student',
      isVerified: true,
    });

    const studentM4 = await User.create({
      fullName: 'Student Member 4',
      email: 'm4@phase5test.com',
      passwordHash: dummyHash,
      role: 'student',
      isVerified: true,
    });

    // Create Team for Student Leader (currently 3 members: leader, m1, m2)
    const team = await Team.create({
      teamId: 'INN-2026-P51',
      teamName: 'Phase 5 Test Team Alpha',
      leader: studentLeader._id,
      members: [studentLeader._id, studentM1._id, studentM2._id],
      mentor: mentorUser._id,
      domain: 'Artificial Intelligence',
      inviteCode: 'P5ALPHA1',
      isLocked: false,
    });
    await User.updateMany(
      { _id: { $in: [studentLeader._id, studentM1._id, studentM2._id] } },
      { team: team._id }
    );

    // --- TEST 1: 3-member team submission rejection (400) ---
    console.log('[Test 1] 3-member team submission rejection...');
    const validFields = {
      projectTitle: 'Phase 5 AI Assistant',
      abstract: 'An automated assistant utilizing deep learning models for high efficiency.',
      problemStatement: 'Manual grading is slow and error-prone.',
      proposedSolution: 'AI-assisted automated code verification pipeline.',
      techStack: 'Node.js, React, PyTorch, MongoDB',
    };
    const validPdfFile = {
      fieldname: 'document',
      filename: 'concept.pdf',
      buffer: makeValidPdfBuffer(),
      contentType: 'application/pdf',
    };

    let res1 = await uploadRequest('POST', '/api/submissions/round1', validFields, validPdfFile, leaderToken);
    if (res1.status === 400 && res1.body?.message?.includes('at least 4 members')) {
      console.log('✓ Test 1 Passed: 3-member submission rejected with 400 (minimum required: 4).');
      passed++;
    } else {
      throw new Error(`Test 1 Failed: Expected 400 min members error, got ${res1.status} - ${JSON.stringify(res1.body)}`);
    }

    // Add 4th member to reach required team size (4)
    team.members.push(studentM3._id);
    await team.save();
    studentM3.team = team._id;
    await studentM3.save();

    // --- TEST 2: Missing mentor rejection (400) ---
    console.log('[Test 2] Missing mentor rejection...');
    const savedMentorId = team.mentor;
    team.mentor = null;
    await team.save();

    let res2 = await uploadRequest('POST', '/api/submissions/round1', validFields, validPdfFile, leaderToken);
    if (res2.status === 400 && res2.body?.message?.includes('assigned faculty mentor')) {
      console.log('✓ Test 2 Passed: Missing mentor rejected with 400.');
      passed++;
    } else {
      throw new Error(`Test 2 Failed: Expected 400 missing mentor, got ${res2.status} - ${JSON.stringify(res2.body)}`);
    }

    // Restore mentor
    team.mentor = savedMentorId;
    await team.save();

    // --- TEST 3: Deactivated mentor rejection (400) ---
    console.log('[Test 3] Deactivated mentor rejection...');
    await Mentor.updateOne({ _id: mentorUser._id }, { isActive: false });

    let res3 = await uploadRequest('POST', '/api/submissions/round1', validFields, validPdfFile, leaderToken);
    if (res3.status === 400 && res3.body?.message?.includes('inactive')) {
      console.log('✓ Test 3 Passed: Deactivated mentor rejected with 400.');
      passed++;
    } else {
      throw new Error(`Test 3 Failed: Expected 400 inactive mentor, got ${res3.status} - ${JSON.stringify(res3.body)}`);
    }

    // Re-activate mentor
    await Mentor.updateOne({ _id: mentorUser._id }, { isActive: true });

    // --- TEST 4: Mentor deactivation concurrency race (eligibilityLockVersion write lock) ---
    console.log('[Test 4] Mentor deactivation concurrency race (write-intent lock)...');
    // We launch concurrent submission and admin mentor deactivation
    const [subOutcome, deactOutcome] = await Promise.all([
      uploadRequest('POST', '/api/submissions/round1', validFields, validPdfFile, leaderToken),
      request('PATCH', `/api/admin/mentors/${mentorUser._id}/status`, {}, adminToken),
    ]);

    // Check valid serial outcome:
    // If deactivation won the race: subOutcome must be 400 (inactive mentor)
    // If submission won the race: subOutcome is 201 and deactOutcome is 200
    const mentorDoc = await Mentor.findById(mentorUser._id);
    const subCreated = await Submission.findOne({ team: team._id });
    if (subCreated) {
      // Submission won
      console.log(`✓ Test 4 Passed: Submission committed before deactivation (Status: ${subOutcome.status}, Deactivation: ${deactOutcome.status}, LockVersion: ${mentorDoc.eligibilityLockVersion}).`);
      passed++;
      // Clean up submission to resume tests cleanly
      await Submission.deleteOne({ _id: subCreated._id });
      team.isLocked = false;
      await team.save();
    } else {
      // Deactivation won
      if (subOutcome.status === 400) {
        console.log(`✓ Test 4 Passed: Deactivation committed before submission, rejecting submission cleanly (Status: 400, Deactivation: ${deactOutcome.status}, LockVersion: ${mentorDoc.eligibilityLockVersion}).`);
        passed++;
      } else {
        throw new Error(`Test 4 Failed: Inconsistent race outcome: ${subOutcome.status} / ${deactOutcome.status}`);
      }
    }

    // Re-enable mentor for subsequent tests
    await Mentor.updateOne({ _id: mentorUser._id }, { isActive: true });

    // --- TEST 5: Non-leader student rejection (403) ---
    console.log('[Test 5] Non-leader student rejection (403)...');
    let res5 = await uploadRequest('POST', '/api/submissions/round1', validFields, validPdfFile, m1Token);
    if (res5.status === 403 && /team leader/i.test(res5.body?.message)) {
      console.log('✓ Test 5 Passed: Non-leader rejected with 403.');
      passed++;
    } else {
      throw new Error(`Test 5 Failed: Expected 403, got ${res5.status} - ${JSON.stringify(res5.body)}`);
    }

    // --- TEST 6: Unverified student rejection (403) ---
    console.log('[Test 6] Unverified student rejection (403)...');
    studentLeader.isVerified = false;
    await studentLeader.save();

    let res6 = await uploadRequest('POST', '/api/submissions/round1', validFields, validPdfFile, leaderToken);
    if (res6.status === 403 && res6.body?.message?.includes('verify your email')) {
      console.log('✓ Test 6 Passed: Unverified student rejected with 403.');
      passed++;
    } else {
      throw new Error(`Test 6 Failed: Expected 403, got ${res6.status} - ${JSON.stringify(res6.body)}`);
    }

    studentLeader.isVerified = true;
    await studentLeader.save();

    // --- TEST 7: Teamless student rejection (400) ---
    console.log('[Test 7] Teamless student rejection (400)...');
    const teamlessStudent = await User.create({
      fullName: 'Teamless Student P5',
      email: 'teamless@phase5test.com',
      passwordHash: dummyHash,
      role: 'student',
      isVerified: true,
    });
    const teamlessToken = makeToken(teamlessStudent, 'student');

    let res7 = await uploadRequest('POST', '/api/submissions/round1', validFields, validPdfFile, teamlessToken);
    if (res7.status === 400 && res7.body?.message?.includes('registered with any hackathon team')) {
      console.log('✓ Test 7 Passed: Teamless student rejected with 400.');
      passed++;
    } else {
      throw new Error(`Test 7 Failed: Expected 400, got ${res7.status} - ${JSON.stringify(res7.body)}`);
    }

    // --- TEST 8: Missing document source rejection (neither PDF nor driveLink) (400) ---
    console.log('[Test 8] Missing document source rejection (neither PDF nor driveLink) (400)...');
    let res8 = await uploadRequest('POST', '/api/submissions/round1', validFields, null, leaderToken);
    if (res8.status === 400 && res8.body?.message?.includes('concept document source is required')) {
      console.log('✓ Test 8 Passed: Missing document source rejected with 400.');
      passed++;
    } else {
      throw new Error(`Test 8 Failed: Expected 400, got ${res8.status} - ${JSON.stringify(res8.body)}`);
    }

    // --- TEST 9: Spoofed PDF MIME rejection (magic bytes check) (400) ---
    console.log('[Test 9] Spoofed PDF MIME rejection (magic bytes check)...');
    const spoofedFile = {
      fieldname: 'document',
      filename: 'fake.pdf',
      buffer: Buffer.from('Plain text contents that claim to be a PDF file.'),
      contentType: 'application/pdf',
    };
    let res9 = await uploadRequest('POST', '/api/submissions/round1', validFields, spoofedFile, leaderToken);
    if (res9.status === 400 && res9.body?.message?.includes('PDF magic bytes')) {
      console.log('✓ Test 9 Passed: Spoofed MIME rejected by magic bytes verification.');
      passed++;
    } else {
      throw new Error(`Test 9 Failed: Expected 400 corrupted PDF, got ${res9.status} - ${JSON.stringify(res9.body)}`);
    }

    // --- TEST 10: Invalid PDF magic bytes rejection (400) ---
    console.log('[Test 10] Invalid PDF magic bytes rejection (400)...');
    const binaryFile = {
      fieldname: 'document',
      filename: 'executable.pdf',
      buffer: Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00]), // Windows EXE header 'MZ...'
      contentType: 'application/pdf',
    };
    let res10 = await uploadRequest('POST', '/api/submissions/round1', validFields, binaryFile, leaderToken);
    if (res10.status === 400 && res10.body?.message?.includes('PDF magic bytes')) {
      console.log('✓ Test 10 Passed: Binary executable masked as PDF rejected with 400.');
      passed++;
    } else {
      throw new Error(`Test 10 Failed: Expected 400 invalid magic bytes, got ${res10.status} - ${JSON.stringify(res10.body)}`);
    }

    // --- TEST 11: PDF > 10MB rejection (400) ---
    console.log('[Test 11] PDF > 10MB rejection (400)...');
    const oversizeBuffer = Buffer.alloc(10.5 * 1024 * 1024, '%PDF-1.4\n' + '0'.repeat(100));
    const oversizeFile = {
      fieldname: 'document',
      filename: 'large.pdf',
      buffer: oversizeBuffer,
      contentType: 'application/pdf',
    };
    let res11 = await uploadRequest('POST', '/api/submissions/round1', validFields, oversizeFile, leaderToken);
    if (res11.status === 400 && /10\s*MB/i.test(res11.body?.message)) {
      console.log('✓ Test 11 Passed: File exceeding 10MB limit rejected with 400.');
      passed++;
    } else {
      throw new Error(`Test 11 Failed: Expected 400 >10MB, got ${res11.status} - ${JSON.stringify(res11.body)}`);
    }

    // --- TEST 12: Invalid Google Drive URL rejection (hostname/path) (400) ---
    console.log('[Test 12] Invalid Google Drive URL rejection (400)...');
    const invalidDriveUrls = [
      'https://malicious-site.com/file/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/view',
      'https://drive.google.com/evil/path',
      'https://drive.google.com/open?wrong=123',
    ];
    let allInvalidRejected = true;
    for (const url of invalidDriveUrls) {
      let r = await uploadRequest(
        'POST',
        '/api/submissions/round1',
        { ...validFields, driveLink: url },
        null,
        leaderToken
      );
      if (r.status !== 400) {
        allInvalidRejected = false;
        console.error(`Failed on URL: ${url} with status ${r.status}`);
      }
    }
    if (allInvalidRejected) {
      console.log('✓ Test 12 Passed: Invalid Google Drive hostnames/paths cleanly rejected with 400.');
      passed++;
    } else {
      throw new Error('Test 12 Failed: One or more invalid Google Drive links were accepted');
    }

    // --- TEST 13: Initial submission rejected when round1Open === false (400) ---
    console.log('[Test 13] Initial submission rejected when round1Open === false (400)...');
    await HackathonSettings.updateOne({}, { round1Open: false });

    let res13 = await uploadRequest('POST', '/api/submissions/round1', validFields, validPdfFile, leaderToken);
    if (res13.status === 400 && res13.body?.message?.includes('closed')) {
      console.log('✓ Test 13 Passed: Submission rejected when round1Open is false.');
      passed++;
    } else {
      throw new Error(`Test 13 Failed: Expected 400 closed, got ${res13.status} - ${JSON.stringify(res13.body)}`);
    }

    await HackathonSettings.updateOne({}, { round1Open: true });

    // --- TEST 14: Initial submission rejected after round1Deadline (400) ---
    console.log('[Test 14] Initial submission rejected after round1Deadline (400)...');
    await HackathonSettings.updateOne({}, { round1Deadline: new Date(Date.now() - 3600000) }); // 1 hr ago

    let res14 = await uploadRequest('POST', '/api/submissions/round1', validFields, validPdfFile, leaderToken);
    if (res14.status === 400 && res14.body?.message?.includes('deadline')) {
      console.log('✓ Test 14 Passed: Submission rejected when round1Deadline has passed.');
      passed++;
    } else {
      throw new Error(`Test 14 Failed: Expected 400 deadline, got ${res14.status} - ${JSON.stringify(res14.body)}`);
    }

    // Restore deadline to future
    await HackathonSettings.updateOne({}, { round1Deadline: new Date(Date.now() + 86400000) });

    // --- TEST 15: Successful initial PDF submission (201, status: 'Under Review') ---
    console.log('[Test 15] Successful initial PDF submission (201)...');
    let res15 = await uploadRequest('POST', '/api/submissions/round1', validFields, validPdfFile, leaderToken);
    const subObj = res15.body?.data?.submission;
    if (res15.status === 201 && res15.body?.success && subObj?.status === 'Under Review') {
      console.log(`✓ Test 15 Passed: Submission created with 201 and initial status "Under Review" (ID: ${subObj._id}).`);
      passed++;
    } else {
      throw new Error(`Test 15 Failed: Expected 201, got ${res15.status} - ${JSON.stringify(res15.body)}`);
    }

    const createdSubmission = subObj;

    // --- TEST 16: Team roster locked (team.isLocked === true) ---
    console.log('[Test 16] Team roster locked (team.isLocked === true)...');
    const lockedTeam = await Team.findById(team._id);
    if (lockedTeam.isLocked === true) {
      console.log('✓ Test 16 Passed: Team locked flag successfully set to true.');
      passed++;
    } else {
      throw new Error(`Test 16 Failed: team.isLocked is ${lockedTeam.isLocked}`);
    }

    // --- TEST 17: Post-lock member removal blocked (400) ---
    console.log('[Test 17] Post-lock member removal blocked (400)...');
    let res17 = await request('DELETE', `/api/teams/members/${studentM3._id}`, null, leaderToken);
    if (res17.status === 400 && res17.body?.message?.includes('locked')) {
      console.log('✓ Test 17 Passed: Member removal on locked team rejected with 400.');
      passed++;
    } else {
      throw new Error(`Test 17 Failed: Expected 400 locked team, got ${res17.status} - ${JSON.stringify(res17.body)}`);
    }

    // --- TEST 18: Post-lock join request blocked (400) ---
    console.log('[Test 18] Post-lock join request blocked (400)...');
    let res18 = await request('POST', '/api/teams/join', { teamId: lockedTeam.teamId }, teamlessToken);
    if (res18.status === 400 && res18.body?.message?.includes('locked')) {
      console.log('✓ Test 18 Passed: Join request to locked team rejected with 400.');
      passed++;
    } else {
      throw new Error(`Test 18 Failed: Expected 400 locked team join, got ${res18.status} - ${JSON.stringify(res18.body)}`);
    }

    // --- TEST 19: Edit without replacement PDF preserves existing PDF and metadata (200) ---
    console.log('[Test 19] Edit without replacement PDF preserves existing PDF and metadata (200)...');
    const updateFields = {
      projectTitle: 'Phase 5 AI Assistant (Edited)',
      abstract: 'Updated abstract content with enhanced neural pipeline descriptions.',
      problemStatement: 'Manual grading is slow and error-prone.',
      proposedSolution: 'AI-assisted automated code verification pipeline v2.',
      techStack: 'Node.js, React, PyTorch, MongoDB, Redis',
    };
    let res19 = await uploadRequest('PUT', '/api/submissions/round1', updateFields, null, leaderToken);
    const sub19 = res19.body?.data?.submission;
    if (
      res19.status === 200 &&
      sub19?.projectTitle === 'Phase 5 AI Assistant (Edited)' &&
      sub19?.documentFile?.storedName === createdSubmission.documentFile.storedName
    ) {
      console.log('✓ Test 19 Passed: Metadata updated, existing PDF filename preserved on disk.');
      passed++;
    } else {
      throw new Error(`Test 19 Failed: Expected 200 preserving file, got ${res19.status} - ${JSON.stringify(res19.body)}`);
    }

    // --- TEST 20: Successful PDF replacement during edit (old PDF deleted, new stored) (200) ---
    console.log('[Test 20] Successful PDF replacement during edit...');
    const oldStoredName = sub19.documentFile.storedName;
    const oldFilePath = path.join(__dirname, '../uploads/submissions/round1', oldStoredName);
    const oldFileExisted = fs.existsSync(oldFilePath);

    const replacementPdf = {
      fieldname: 'document',
      filename: 'concept_v2.pdf',
      buffer: makeValidPdfBuffer('Replacement PDF concept content v2'),
      contentType: 'application/pdf',
    };

    let res20 = await uploadRequest('PUT', '/api/submissions/round1', updateFields, replacementPdf, leaderToken);
    const sub20 = res20.body?.data?.submission;
    const newStoredName = sub20?.documentFile?.storedName;
    const newFilePath = path.join(__dirname, '../uploads/submissions/round1', newStoredName);

    const oldFileDeleted = !fs.existsSync(oldFilePath);
    const newFileExists = fs.existsSync(newFilePath);

    if (
      res20.status === 200 &&
      newStoredName !== oldStoredName &&
      oldFileDeleted &&
      newFileExists
    ) {
      console.log('✓ Test 20 Passed: Old PDF safely deleted after commit, new PDF stored on disk.');
      passed++;
    } else {
      throw new Error(`Test 20 Failed: File replacement check failed. Status: ${res20.status}, oldDeleted: ${oldFileDeleted}, newExists: ${newFileExists}`);
    }

    // --- TEST 21: Failed edit preserves previous file and DB record (400) ---
    console.log('[Test 21] Failed edit preserves previous file and DB record (400)...');
    const invalidEditFields = {
      projectTitle: '', // invalid empty title
      abstract: 'Short',
    };
    let res21 = await uploadRequest('PUT', '/api/submissions/round1', invalidEditFields, null, leaderToken);
    const afterFailedDoc = await Submission.findById(createdSubmission._id);
    const afterFailedFilePath = path.join(__dirname, '../uploads/submissions/round1', newStoredName);

    if (
      res21.status === 400 &&
      afterFailedDoc.projectTitle === 'Phase 5 AI Assistant (Edited)' &&
      fs.existsSync(afterFailedFilePath)
    ) {
      console.log('✓ Test 21 Passed: Failed edit cleanly rolled back; previous file & metadata preserved.');
      passed++;
    } else {
      throw new Error(`Test 21 Failed: Expected 400 rollback, got ${res21.status} - ${JSON.stringify(res21.body)}`);
    }

    // --- TEST 22: Simultaneous submission and member removal race condition (strictly one succeeds) ---
    console.log('[Test 22] Simultaneous submission and member removal race condition...');
    // Create 4 fresh students for Team Beta to respect unique membership index
    const betaL = await User.create({
      fullName: 'Beta Leader',
      email: 'betal@phase5test.com',
      passwordHash: dummyHash,
      role: 'student',
      isVerified: true,
    });
    const betaLToken = makeToken(betaL, 'student');

    const betaM1 = await User.create({
      fullName: 'Beta M1',
      email: 'betam1@phase5test.com',
      passwordHash: dummyHash,
      role: 'student',
      isVerified: true,
    });

    const betaM2 = await User.create({
      fullName: 'Beta M2',
      email: 'betam2@phase5test.com',
      passwordHash: dummyHash,
      role: 'student',
      isVerified: true,
    });

    const betaM3 = await User.create({
      fullName: 'Beta M3',
      email: 'betam3@phase5test.com',
      passwordHash: dummyHash,
      role: 'student',
      isVerified: true,
    });

    // Create a fresh 4-member unlocked team
    const teamBeta = await Team.create({
      teamId: 'INN-2026-P52',
      teamName: 'Phase 5 Test Team Beta',
      leader: betaL._id,
      members: [betaL._id, betaM1._id, betaM2._id, betaM3._id],
      mentor: mentorUser._id,
      domain: 'Artificial Intelligence',
      inviteCode: 'P5BETA01',
      isLocked: false,
    });
    await User.updateMany(
      { _id: { $in: [betaL._id, betaM1._id, betaM2._id, betaM3._id] } },
      { team: teamBeta._id }
    );

    const betaFields = {
      projectTitle: 'Phase 5 Beta Concept',
      abstract: 'Valid abstract for beta team submission testing.',
      problemStatement: 'Problem statement beta testing.',
      proposedSolution: 'Solution beta testing.',
      techStack: 'Python, FastAPI, BigQuery',
    };
    const betaPdf = {
      fieldname: 'document',
      filename: 'beta.pdf',
      buffer: makeValidPdfBuffer('Beta content'),
      contentType: 'application/pdf',
    };

    // Concurrently launch submission and removal of beta member 3
    const [raceSub, raceRemove] = await Promise.all([
      uploadRequest('POST', '/api/submissions/round1', betaFields, betaPdf, betaLToken),
      request('DELETE', `/api/teams/members/${betaM3._id}`, null, betaLToken),
    ]);

    // Either:
    // Option A: submission succeeds (201), team becomes locked, removal fails (400)
    // Option B: removal succeeds (200), members drops to 3, submission fails (400)
    const betaSub = await Submission.findOne({ team: teamBeta._id });
    const betaTeamFresh = await Team.findById(teamBeta._id);

    if (raceSub.status === 201 && raceRemove.status === 400) {
      console.log('✓ Test 22 Passed: Submission committed first (201), member removal rejected due to lock (400).');
      passed++;
    } else if (raceSub.status === 400 && raceRemove.status === 200) {
      console.log('✓ Test 22 Passed: Member removal committed first (200), submission rejected due to <4 members (400).');
      passed++;
    } else {
      throw new Error(`Test 22 Failed: Invalid race condition outcome: Sub: ${raceSub.status}, Rem: ${raceRemove.status}`);
    }

    // --- TEST 23: Unauthorized edit guard (403) ---
    console.log('[Test 23] Unauthorized edit guard (403)...');
    let res23 = await uploadRequest('PUT', '/api/submissions/round1', updateFields, null, m1Token);
    // m1 is not leader of team Alpha
    if (res23.status === 403 && /team leader/i.test(res23.body?.message)) {
      console.log('✓ Test 23 Passed: Non-leader editing rejected with 403.');
      passed++;
    } else {
      throw new Error(`Test 23 Failed: Expected 403 non-leader edit, got ${res23.status} - ${JSON.stringify(res23.body)}`);
    }

    // --- TEST 24: Edit rejected when round1Open === false (400) ---
    console.log('[Test 24] Edit rejected when round1Open === false (400)...');
    await HackathonSettings.updateOne({}, { round1Open: false });
    let res24 = await uploadRequest('PUT', '/api/submissions/round1', updateFields, null, leaderToken);
    if (res24.status === 400 && res24.body?.message?.includes('closed')) {
      console.log('✓ Test 24 Passed: Edit rejected when round1Open is false.');
      passed++;
    } else {
      throw new Error(`Test 24 Failed: Expected 400 closed edit, got ${res24.status} - ${JSON.stringify(res24.body)}`);
    }
    await HackathonSettings.updateOne({}, { round1Open: true });

    // --- TEST 25: Edit rejected after round1Deadline (400) ---
    console.log('[Test 25] Edit rejected after round1Deadline (400)...');
    await HackathonSettings.updateOne({}, { round1Deadline: new Date(Date.now() - 3600000) });
    let res25 = await uploadRequest('PUT', '/api/submissions/round1', updateFields, null, leaderToken);
    if (res25.status === 400 && res25.body?.message?.includes('deadline')) {
      console.log('✓ Test 25 Passed: Edit rejected when deadline has passed.');
      passed++;
    } else {
      throw new Error(`Test 25 Failed: Expected 400 deadline edit, got ${res25.status} - ${JSON.stringify(res25.body)}`);
    }
    await HackathonSettings.updateOne({}, { round1Deadline: new Date(Date.now() + 86400000) });

    // --- TEST 26: Secure streaming, containment, cross-team 403, mentor feedback, status reset ---
    console.log('[Test 26] Secure streaming, cross-team 403, mentor feedback, status reset...');
    const currentSub = await Submission.findById(createdSubmission._id);

    // 1. Cross-team student attempt to download document
    let resCrossTeam = await request('GET', `/api/submissions/${currentSub._id}/document`, null, teamlessToken);
    if (resCrossTeam.status !== 403) {
      throw new Error(`Test 26 Failed: Cross-team student download was not rejected with 403 (got ${resCrossTeam.status})`);
    }

    // 2. Authorized Leader download document
    let resLeaderStream = await request('GET', `/api/submissions/${currentSub._id}/document`, null, leaderToken);
    if (
      resLeaderStream.status !== 200 ||
      resLeaderStream.headers['cache-control'] !== 'private, no-store' ||
      !resLeaderStream.headers['content-disposition']?.includes('filename=')
    ) {
      throw new Error(`Test 26 Failed: Leader stream check failed (Status: ${resLeaderStream.status}, Cache-Control: ${resLeaderStream.headers['cache-control']}, Disposition: ${resLeaderStream.headers['content-disposition']})`);
    }

    // 3. Assigned Mentor download document
    let resMentorStream = await request('GET', `/api/submissions/${currentSub._id}/document`, null, mentorToken);
    if (resMentorStream.status !== 200) {
      throw new Error(`Test 26 Failed: Assigned mentor download failed with status ${resMentorStream.status}`);
    }

    // 4. Mentor submits review and feedback
    let resFeedback = await request(
      'POST',
      `/api/mentor/submissions/${currentSub._id}/feedback`,
      { comment: 'Impressive concept document. Please elaborate on model validation.' },
      mentorToken
    );
    const subFeedback = resFeedback.body?.data?.submission;
    if (
      resFeedback.status === 200 &&
      subFeedback?.status === 'Feedback Provided' &&
      subFeedback?.mentorFeedback?.length === 1
    ) {
      console.log('✓ Mentor feedback submitted and recorded.');
    } else {
      throw new Error(`Test 26 Failed: Mentor feedback posting failed: ${resFeedback.status} - ${JSON.stringify(resFeedback.body)}`);
    }

    // 5. Leader edits submission after feedback
    let resEditAfterFeedback = await uploadRequest(
      'PUT',
      '/api/submissions/round1',
      { ...updateFields, projectTitle: 'Phase 5 AI Assistant (With Mentor Edits)' },
      null,
      leaderToken
    );
    const subAfterEdit = resEditAfterFeedback.body?.data?.submission;
    if (
      resEditAfterFeedback.status === 200 &&
      subAfterEdit?.status === 'Under Review' &&
      subAfterEdit?.mentorFeedback?.length === 1
    ) {
      console.log('✓ Edit after feedback successfully reset status to "Under Review" while preserving feedback history.');
    } else {
      throw new Error(`Test 26 Failed: Edit after feedback did not reset status to "Under Review" or preserve feedback history: ${JSON.stringify(resEditAfterFeedback.body)}`);
    }

    console.log('✓ Test 26 Passed: Secure streaming (Cache-Control: private, no-store), 403 cross-team guard, mentor feedback transition to "Feedback Provided", and leader edit resetting to "Under Review" while preserving feedback history verified.');
    passed++;

    // Summary
    console.log(`\n======================================================`);
    console.log(`PHASE 5 INTEGRATION SUITE SUMMARY: ${passed}/${total} TESTS PASSED`);
    console.log(`======================================================\n`);

    if (passed === total) {
      process.exitCode = 0;
    } else {
      process.exitCode = 1;
    }
  } catch (err) {
    console.error('\n❌ Phase 5 Integration Test Error:', err);
    process.exitCode = 1;
  } finally {
    if (server) {
      server.close();
    }
    await mongoose.disconnect();
    process.exit(process.exitCode || 0);
  }
}

runTests();
