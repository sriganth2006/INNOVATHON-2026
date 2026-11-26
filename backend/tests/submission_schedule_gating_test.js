/**
 * submission_schedule_gating_test.js
 * Comprehensive automated verification for INNOVATHON 2026:
 * Admin Event Schedule Management & Dynamic Submission Window Gating.
 *
 * Verifies:
 * 1. Admin saves complete schedule with start and end times for all rounds.
 * 2. Validation rejection when end time <= start time (Round 1, Round 2, Round 3).
 * 3. Non-admin student modification blocked with HTTP 403 Forbidden.
 * 4. GET /api/settings/schedule and GET /api/settings/public return configured schedule & live status.
 * 5. Round 1 submission blocked before start time (now < start) with HTTP 400 ("not opened yet").
 * 6. Round 1 submission accepted during window (start <= now <= end) with HTTP 201.
 * 7. Round 1 submission blocked after end time (now > end) with HTTP 400 ("window has closed").
 * 8. Round 2 submission blocked before start time (now < start) with HTTP 400 ("not opened yet").
 * 9. Round 2 submission accepted during window (start <= now <= end) with HTTP 201.
 * 10. Round 2 submission blocked after end time (now > end) with HTTP 400 ("window has closed").
 * 11. Cleanup test records and restore default event schedule.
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
const Submission = require('../src/models/Submission');
const Payment = require('../src/models/Payment');
const HackathonSettings = require('../src/models/HackathonSettings');

const PORT = 5099;

// Mock 1x1 PNG Buffer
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

// Mock Valid PDF Buffer
const VALID_PDF_BUFFER = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');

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

function generateToken(user) {
  return jwt.sign(
    { id: user._id, role: user.role, email: user.email },
    process.env.JWT_SECRET || 'innovathon_secret_key_2026',
    { expiresIn: '2h' }
  );
}

let server;
let adminToken;
let studentToken;
let studentUser;
let testTeam;

async function runTests() {
  console.log('\n================================================================');
  console.log('   INNOVATHON 2026: SUBMISSION SCHEDULE GATING TEST SUITE');
  console.log('================================================================\n');

  const isLocal = process.argv.includes('--local') || process.env.DB_TARGET === 'local';
  const dbTarget = isLocal ? 'local' : (process.env.DB_TARGET || 'atlas');
  const uri = dbTarget === 'atlas' ? process.env.MONGO_URI : process.env.MONGO_LOCAL_URI;
  await db.connect(dbTarget, uri);

  // Start HTTP server
  await new Promise((resolve) => {
    server = http.createServer(app).listen(PORT, '127.0.0.1', resolve);
  });
  console.log(`[Setup] Test server listening on http://127.0.0.1:${PORT}`);

  // Fetch or verify admin
  const adminUser = await User.findOne({ role: 'admin' });
  if (!adminUser) {
    throw new Error('No admin user found in database. Please ensure admin user exists.');
  }
  adminToken = generateToken(adminUser);
  console.log(`[Setup] Admin user found: ${adminUser.email}`);

  // Create temporary test student user & team
  const testEmail = `schedule_test_${Date.now()}@srit.ac.in`;
  studentUser = await User.create({
    fullName: 'Schedule Test Student',
    email: testEmail,
    password: 'Password@123',
    role: 'student',
    mobile: '9876543210',
    college: 'Sri Ramakrishna Institute of Technology',
    department: 'CSE',
    year: 3,
    isVerified: true,
  });
  studentToken = generateToken(studentUser);

  testTeam = await Team.create({
    teamName: `Schedule-Test-Team-${Date.now()}`,
    teamNameNormalized: `schedule-test-team-${Date.now()}`,
    teamId: `TM-${Date.now().toString().slice(-4)}`,
    inviteCode: `INV-${Date.now()}`,
    leader: studentUser._id,
    members: [studentUser._id],
    teamMembers: [
      { fullName: 'Member Two', email: `m2_${Date.now()}@srit.ac.in`, phone: '9876543211', department: 'CSE' },
      { fullName: 'Member Three', email: `m3_${Date.now()}@srit.ac.in`, phone: '9876543212', department: 'CSE' },
      { fullName: 'Member Four', email: `m4_${Date.now()}@srit.ac.in`, phone: '9876543213', department: 'CSE' },
    ],
    domain: 'Artificial Intelligence',
    college: 'Sri Ramakrishna Institute of Technology',
    mentorName: 'Dr. Test Mentor',
    mentorEmail: 'mentor@srit.ac.in',
    mentorPhone: '9876543219',
    mentorDepartment: 'CSE',
    status: 'Pending',
    currentRound: 1,
    round1Qualified: false,
    paymentStatus: 'Not Required',
  });
  studentUser.teamId = testTeam._id;
  await studentUser.save();
  console.log(`[Setup] Created test team "${testTeam.teamName}" for ${studentUser.email}`);

  let passedCount = 0;
  let failedCount = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  PASS: ${message}`);
      passedCount++;
    } else {
      console.error(`  FAIL: ${message}`);
      failedCount++;
    }
  }

  try {
    // ── TEST 1: Admin saves complete schedule with start and end times ──────
    console.log('\n[Test 1] Admin updates full schedule with start & end times');
    const updatePayload = {
      round1StartDate: '2026-11-20T09:00',
      round1EndDate: '2026-12-10T18:00',
      round1Description: 'Free concept paper submission (PDF/Drive).',
      round2StartDate: '2026-12-11T09:00',
      round2EndDate: '2026-12-18T18:00',
      round2Description: 'Prototype review for shortlisted teams.',
      round3Day1Date: '2026-12-21',
      round3Day2Date: '2026-12-22',
      round3ReportingTime: '08:30 AM IST',
      round3Description: '24-hour on-campus hackathon at SRIT Coimbatore.',
    };

    const res1 = await request('PUT', '/api/settings/schedule', updatePayload, adminToken);
    assert(res1.status === 200 && res1.body.success, 'Schedule updated successfully with HTTP 200');
    assert(
      res1.body.data?.eventSchedule?.round3ReportingTime === '08:30 AM IST',
      'Reporting time persisted correctly'
    );
    assert(
      new Date(res1.body.data?.eventSchedule?.round1EndDate).getTime() >
        new Date(res1.body.data?.eventSchedule?.round1StartDate).getTime(),
      'Round 1 end date is strictly later than start date'
    );

    // ── TEST 2: Validation rejection when end time <= start time ─────────────
    console.log('\n[Test 2] Schedule validation rejection when end <= start');
    // 2A: Round 1 end <= start
    const invalidR1 = {
      round1StartDate: '2026-12-10T18:00',
      round1EndDate: '2026-12-10T09:00', // earlier!
      round2StartDate: '2026-12-11T09:00',
      round2EndDate: '2026-12-18T18:00',
    };
    const res2a = await request('PUT', '/api/settings/schedule', invalidR1, adminToken);
    assert(
      res2a.status === 400 && res2a.body.message.includes('must be later than Start Date'),
      `Round 1 end <= start rejected with HTTP 400: "${res2a.body.message}"`
    );

    // 2B: Round 2 end <= start
    const invalidR2 = {
      round1StartDate: '2026-12-01T09:00',
      round1EndDate: '2026-12-10T18:00',
      round2StartDate: '2026-12-18T18:00',
      round2EndDate: '2026-12-18T18:00', // equal!
    };
    const res2b = await request('PUT', '/api/settings/schedule', invalidR2, adminToken);
    assert(
      res2b.status === 400 && res2b.body.message.includes('must be later than Start Date'),
      `Round 2 end <= start rejected with HTTP 400: "${res2b.body.message}"`
    );

    // 2C: Round 3 Day 2 < Day 1
    const invalidR3 = {
      round1StartDate: '2026-12-01T09:00',
      round1EndDate: '2026-12-10T18:00',
      round2StartDate: '2026-12-11T09:00',
      round2EndDate: '2026-12-18T18:00',
      round3Day1Date: '2026-12-25',
      round3Day2Date: '2026-12-24', // earlier!
    };
    const res2c = await request('PUT', '/api/settings/schedule', invalidR3, adminToken);
    assert(
      res2c.status === 400 && res2c.body.message.includes('must be on or after Day 1'),
      `Round 3 Day 2 < Day 1 rejected with HTTP 400: "${res2c.body.message}"`
    );

    // ── TEST 3: Non-admin student modification blocked ──────────────────────
    console.log('\n[Test 3] Student attempting schedule update blocked with HTTP 403');
    const res3 = await request('PUT', '/api/settings/schedule', updatePayload, studentToken);
    assert(res3.status === 403, `Non-admin update blocked with HTTP 403 Forbidden`);

    // ── TEST 4: Schedule endpoints return updated schedule and live status ──
    console.log('\n[Test 4] GET endpoints return updated schedule & window status');
    const res4Schedule = await request('GET', '/api/settings/schedule', null, studentToken);
    assert(
      res4Schedule.status === 200 && res4Schedule.body.data?.eventSchedule?.round1StartDate,
      'GET /api/settings/schedule returns configured schedule fields'
    );
    assert(
      res4Schedule.body.data?.round1Status?.status !== undefined,
      `Calculated round1Status returned: ${res4Schedule.body.data?.round1Status?.status}`
    );

    const res4Public = await request('GET', '/api/settings/public');
    assert(
      res4Public.status === 200 && res4Public.body.data?.eventSchedule?.round3ReportingTime === '08:30 AM IST',
      'GET /api/settings/public returns updated reportingTime'
    );

    // ── TEST 5: Round 1 submission blocked before start time (now < start) ────
    console.log('\n[Test 5] Round 1 submission blocked before start time (now < start)');
    const futureDate = new Date(Date.now() + 2 * 3600 * 1000); // +2 hours
    const futureEndDate = new Date(Date.now() + 10 * 3600 * 1000); // +10 hours
    await request(
      'PUT',
      '/api/settings/schedule',
      {
        round1StartDate: futureDate.toISOString(),
        round1EndDate: futureEndDate.toISOString(),
      },
      adminToken
    );

    const r1Fields = {
      title: 'AI Smart Irrigation System',
      abstract: 'An automated IoT smart irrigation system.',
      problemStatement: 'Water wastage in agricultural fields.',
      proposedSolution: 'Soil sensors coupled with edge intelligence.',
      techStack: 'Node.js, Python, Arduino, React',
      driveLink: 'https://drive.google.com/file/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/view',
    };

    const res5 = await multipartRequest(
      '/api/submissions/round1',
      r1Fields,
      null,
      studentToken
    );
    assert(
      res5.status === 400 && res5.body.message.includes('not opened yet'),
      `Submission blocked before start time with HTTP 400: "${res5.body.message}"`
    );

    // ── TEST 6: Round 1 submission accepted during active window ─────────────
    console.log('\n[Test 6] Round 1 submission accepted during active window (start <= now <= end)');
    const pastStartDate = new Date(Date.now() - 2 * 3600 * 1000); // -2 hours
    await request(
      'PUT',
      '/api/settings/schedule',
      {
        round1StartDate: pastStartDate.toISOString(),
        round1EndDate: futureEndDate.toISOString(),
      },
      adminToken
    );

    const res6 = await multipartRequest(
      '/api/submissions/round1',
      r1Fields,
      {
        name: 'document',
        filename: 'concept.pdf',
        contentType: 'application/pdf',
        data: Buffer.from('%PDF-1.4\n%mock concept paper pdf content\n%%EOF'),
      },
      studentToken
    );
    assert(
      res6.status === 201 && res6.body.success,
      `Submission accepted during active window with HTTP 201: "${res6.body.message}"`
    );

    // ── TEST 7: Round 1 submission blocked after end time (now > end) ────────
    console.log('\n[Test 7] Round 1 submission blocked after end time (now > end)');
    const pastEndDate = new Date(Date.now() - 30 * 60 * 1000); // -30 minutes
    await request(
      'PUT',
      '/api/settings/schedule',
      {
        round1StartDate: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
        round1EndDate: pastEndDate.toISOString(),
      },
      adminToken
    );

    const res7 = await multipartRequest(
      '/api/submissions/round1',
      {
        title: 'AI Smart Irrigation Updated',
        abstract: 'An updated automated IoT smart irrigation system.',
        problemStatement: 'Updated water wastage in agricultural fields.',
        proposedSolution: 'Updated soil sensors coupled with edge intelligence.',
        techStack: 'Node.js, Python, Arduino, React',
        driveLink: 'https://drive.google.com/file/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/view',
      },
      null,
      studentToken
    );
    assert(
      res7.status === 400 && res7.body.message.includes('closed'),
      `Submission edit blocked after deadline with HTTP 400: "${res7.body.message}"`
    );

    // ── Setup for Round 2 tests: Promote team & verify payment ──────────────
    console.log('\n[Setup for Round 2] Shortlisting team and verifying payment');
    testTeam.round1Qualified = true;
    testTeam.currentRound = 2;
    testTeam.paymentStatus = 'Verified';
    await testTeam.save();

    await HackathonSettings.findOneAndUpdate({}, { $set: { round1Open: true, round2Open: true } });

    await Payment.create({
      team: testTeam._id,
      amount: 1500,
      utr: 'TESTUTR' + Date.now(),
      screenshotUrl: 'uploads/payments/test.png',
      status: 'Verified',
      submittedBy: studentUser._id,
      verifiedBy: adminUser._id,
      verifiedAt: new Date(),
    });

    // ── TEST 8: Round 2 submission blocked before start time (now < start) ───
    console.log('\n[Test 8] Round 2 submission blocked before start time (now < start)');
    const futureR2Start = new Date(Date.now() + 3 * 3600 * 1000); // +3 hours
    const futureR2End = new Date(Date.now() + 24 * 3600 * 1000); // +24 hours
    await request(
      'PUT',
      '/api/settings/schedule',
      {
        round2StartDate: futureR2Start.toISOString(),
        round2EndDate: futureR2End.toISOString(),
      },
      adminToken
    );

    const r2Fields = {
      languages: 'TypeScript, Python',
      frameworks: 'React, Express, TensorFlow',
      toolsTechnologies: 'Docker, GitHub, MongoDB',
      implementationApproach: 'Edge computing pipeline with automated data synchronization.',
      technicalArchitecture: 'Microservices architecture with real-time websocket updates.',
      driveLink: 'https://github.com/innovathon/smart-irrigation',
    };

    const pdfFile = {
      name: 'document',
      filename: 'proposal.pdf',
      contentType: 'application/pdf',
      data: VALID_PDF_BUFFER,
    };

    const res8 = await multipartRequest(
      '/api/submissions/round2',
      r2Fields,
      pdfFile,
      studentToken
    );
    assert(
      res8.status === 400 && res8.body.message.includes('not opened yet'),
      `Round 2 blocked before start time with HTTP 400: "${res8.body.message}"`
    );

    // ── TEST 9: Round 2 submission accepted during active window ────────────
    console.log('\n[Test 9] Round 2 submission accepted during active window');
    const pastR2Start = new Date(Date.now() - 2 * 3600 * 1000); // -2 hours
    await request(
      'PUT',
      '/api/settings/schedule',
      {
        round2StartDate: pastR2Start.toISOString(),
        round2EndDate: futureR2End.toISOString(),
      },
      adminToken
    );

    const res9 = await multipartRequest(
      '/api/submissions/round2',
      r2Fields,
      pdfFile,
      studentToken
    );
    assert(
      res9.status === 201 && res9.body.success,
      `Round 2 accepted during active window with HTTP 201: "${res9.body.message}"`
    );

    // ── TEST 10: Round 2 submission blocked after end time (now > end) ───────
    console.log('\n[Test 10] Round 2 submission blocked after deadline (now > end)');
    const pastR2End = new Date(Date.now() - 15 * 60 * 1000); // -15 minutes
    await request(
      'PUT',
      '/api/settings/schedule',
      {
        round2StartDate: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
        round2EndDate: pastR2End.toISOString(),
      },
      adminToken
    );

    const res10 = await multipartRequest(
      '/api/submissions/round2',
      {
        ...r2Fields,
        implementationApproach: 'Updated edge computing pipeline with automated data synchronization.',
      },
      pdfFile,
      studentToken
    );
    assert(
      res10.status === 400 && res10.body.message.includes('closed'),
      `Round 2 edit blocked after deadline with HTTP 400: "${res10.body.message}"`
    );

  } catch (err) {
    console.error('Unexpected test exception:', err);
    failedCount++;
  } finally {
    // ── CLEANUP: Remove test records & restore default schedule ─────────────
    console.log('\n[Cleanup] Cleaning up test records and restoring baseline schedule...');
    try {
      if (testTeam) {
        await Submission.deleteMany({ team: testTeam._id });
        await Payment.deleteMany({ team: testTeam._id });
        await Team.deleteOne({ _id: testTeam._id });
      }
      if (studentUser) {
        await User.deleteOne({ _id: studentUser._id });
      }

      // Restore official baseline event schedule
      await HackathonSettings.findOneAndUpdate(
        {},
        {
          $set: {
            'eventSchedule.round1StartDate': new Date('2026-12-01T09:00:00+05:30'),
            'eventSchedule.round1EndDate': new Date('2026-12-09T23:59:59+05:30'),
            'eventSchedule.round1Date': new Date('2026-12-09T23:59:59+05:30'),
            'eventSchedule.round1Description': 'Free concept paper submission (PDF/Drive).',
            'eventSchedule.round2StartDate': new Date('2026-12-10T09:00:00+05:30'),
            'eventSchedule.round2EndDate': new Date('2026-12-16T23:59:59+05:30'),
            'eventSchedule.round2Date': new Date('2026-12-16T23:59:59+05:30'),
            'eventSchedule.round2Description':
              'Shortlisted teams complete one-time ₹1,500 team fee to unlock prototype submission.',
            'eventSchedule.round3Day1Date': new Date('2026-12-21T09:00:00+05:30'),
            'eventSchedule.round3Day2Date': new Date('2026-12-22T17:00:00+05:30'),
            'eventSchedule.round3ReportingTime': '08:30 AM IST',
            'eventSchedule.round3Description':
              '24-hour on-campus hackathon at Sri Ramakrishna Institute of Technology, Coimbatore (No additional fee).',
            'eventSchedule.round3ReportingInfo':
              'Venue: Sri Ramakrishna Institute of Technology, Coimbatore. Bring college ID and laptop.',
          },
        }
      );
      console.log('Baseline schedule successfully restored.');
    } catch (cleanErr) {
      console.error('Error during test cleanup:', cleanErr);
    }

    if (server) {
      await new Promise((resolve) => server.close(resolve));
      console.log('Test server closed.');
    }

    await mongoose.connection.close();
    console.log('Database connection closed.');
  }

  console.log('\n================================================================');
  console.log(`   TEST SUMMARY: ${passedCount} PASSED, ${failedCount} FAILED`);
  console.log('================================================================\n');

  if (failedCount > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch((err) => {
  console.error('Fatal error in test runner:', err);
  process.exit(1);
});
