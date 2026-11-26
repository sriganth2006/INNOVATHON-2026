/**
 * mentor_optional_and_payment_audit_test.js
 * Verification of:
 * 1. Mentor details optional on team creation
 * 2. Mentor details optional on Round 1 submission
 * 3. Payment audit endpoints (list payments with status=All / no status)
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const mongoose = require('mongoose');
const User = require('../src/models/User');
const Team = require('../src/models/Team');
const Submission = require('../src/models/Submission');
const Payment = require('../src/models/Payment');
const { generateToken } = require('../src/utils/jwtHelper');
const app = require('../src/app');

async function runTests() {
  console.log('🚀 Starting Verification Tests: Mentor Optional & Payment Audit...');
  const mongoUri =
    process.env.DB_TARGET === 'atlas'
      ? process.env.MONGO_URI
      : process.env.MONGO_LOCAL_URI || 'mongodb://127.0.0.1:27017/innovathon2026';
  await mongoose.connect(mongoUri);
  console.log('📦 Connected to MongoDB');

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`Test server running at ${baseUrl}`);

  try {
    // 1. Create a verified student user
    const testEmail = `test_student_nomentor_${Date.now()}@innovathon2026.com`;
    const student = await User.create({
      fullName: 'No Mentor Student',
      email: testEmail,
      password: 'Password@123',
      college: 'Test College',
      mobile: '9876543210',
      isVerified: true,
      role: 'student',
    });
    const studentToken = generateToken({ id: student._id, role: 'student', email: student.email });

    // 2. Test Team Creation WITHOUT mentor details
    console.log('\n--- Test 1: Team Creation without mentor details ---');
    const teamPayload = {
      teamName: `Team No Mentor ${Date.now()}`,
      domain: 'AI and Intelligent Automation',
      members: [],
      // No mentorName, mentorEmail, mentorPhone, mentorDepartment
    };

    const createTeamRes = await fetch(`${baseUrl}/api/teams`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify(teamPayload),
    });
    const createTeamJson = await createTeamRes.json();

    console.log('Create Team Response Status:', createTeamRes.status);
    console.log('Create Team Response Message:', createTeamJson.message);
    if (createTeamRes.status !== 201) {
      throw new Error(`Team creation without mentor failed: ${JSON.stringify(createTeamJson)}`);
    }
    console.log('✅ PASS: Team created successfully without mentor details');

    const createdTeam = createTeamJson.data.team;

    // 3. Test Team Creation with optional mentor details (provided)
    console.log('\n--- Test 2: Team Creation with optional mentor details provided ---');
    const student2 = await User.create({
      fullName: 'With Mentor Student',
      email: `test_student_withmentor_${Date.now()}@innovathon2026.com`,
      password: 'Password@123',
      college: 'Test College',
      mobile: '9876543211',
      isVerified: true,
      role: 'student',
    });
    const student2Token = generateToken({ id: student2._id, role: 'student', email: student2.email });

    const teamWithMentorPayload = {
      teamName: `Team With Mentor ${Date.now()}`,
      domain: 'Smart Campus and Education',
      mentorName: 'Dr. John Mentor',
      mentorEmail: 'mentor.john@college.edu',
      mentorPhone: '9876543299',
      mentorDepartment: 'CSE',
      members: [],
    };

    const createTeam2Res = await fetch(`${baseUrl}/api/teams`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student2Token}`,
      },
      body: JSON.stringify(teamWithMentorPayload),
    });
    const createTeam2Json = await createTeam2Res.json();

    console.log('Create Team 2 Response Status:', createTeam2Res.status);
    if (createTeam2Res.status !== 201) {
      throw new Error(`Team creation with mentor failed: ${JSON.stringify(createTeam2Json)}`);
    }
    console.log('✅ PASS: Team created successfully with optional mentor details');

    // 4. Test Round 1 Submission for team with 4 members WITHOUT mentor
    console.log('\n--- Test 3: Round 1 Submission for team WITHOUT mentor ---');
    // Add 3 members to createdTeam so total is 4
    await Team.findByIdAndUpdate(createdTeam._id, {
      teamMembers: [
        { fullName: 'Member 2', email: 'm2@test.com', phone: '9876543202', department: 'CSE' },
        { fullName: 'Member 3', email: 'm3@test.com', phone: '9876543203', department: 'CSE' },
        { fullName: 'Member 4', email: 'm4@test.com', phone: '9876543204', department: 'CSE' },
      ],
    });
    const HackathonSettings = require('../src/models/HackathonSettings');
    let settings = await HackathonSettings.findOne({ key: 'default' });
    if (!settings) {
      settings = await HackathonSettings.create({ key: 'default' });
    }
    if (!settings.eventSchedule) settings.eventSchedule = {};
    const originalR1End = settings.eventSchedule.round1EndDate;
    const originalR1Deadline = settings.round1Deadline;
    // Set future deadline for test
    settings.eventSchedule.round1EndDate = new Date(Date.now() + 86400000 * 7);
    settings.round1Deadline = new Date(Date.now() + 86400000 * 7);
    settings.round1Open = true;
    settings.markModified('eventSchedule');
    await settings.save();

    const r1Payload = {
      title: 'Decentralized Solar AI',
      problemStatement: 'Inefficient local distribution of renewable power across microgrids.',
      proposedSolution: 'Automated predictive microgrid load balancing with smart meters.',
      abstract: 'A comprehensive algorithmic solution for distributed energy resource routing in real-time.',
    };

    const submitR1Res = await fetch(`${baseUrl}/api/submissions/round1`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify(r1Payload),
    });
    const submitR1Json = await submitR1Res.json();

    // Restore deadline
    settings.eventSchedule.round1EndDate = originalR1End;
    settings.round1Deadline = originalR1Deadline;
    settings.markModified('eventSchedule');
    await settings.save();

    console.log('Submit Round 1 Status:', submitR1Res.status);
    console.log('Submit Round 1 Message:', submitR1Json.message);
    if (submitR1Res.status !== 201) {
      throw new Error(`Round 1 submission failed: ${JSON.stringify(submitR1Json)}`);
    }
    console.log('✅ PASS: Round 1 abstract submitted without faculty mentor');

    // 5. Test Payment Audit List (Admin)
    console.log('\n--- Test 4: Admin Payment Audit List ---');
    let admin = await User.findOne({ role: 'admin' });
    let adminToken;
    if (admin) {
      adminToken = generateToken({ id: admin._id, role: 'admin', email: admin.email });
    } else {
      admin = await User.create({
        fullName: 'Test Admin',
        email: `admin_${Date.now()}@innovathon2026.com`,
        password: 'AdminPassword@123',
        role: 'admin',
        isVerified: true,
      });
      adminToken = generateToken({ id: admin._id, role: 'admin', email: admin.email });
    }

    // Call GET /api/payments with status=All
    const allPaymentsRes = await fetch(`${baseUrl}/api/payments?status=All`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const allPaymentsJson = await allPaymentsRes.json();

    console.log('All Payments Response Status:', allPaymentsRes.status);
    console.log('All Payments Count:', allPaymentsJson?.data?.payments?.length);
    if (allPaymentsRes.status !== 200 || !allPaymentsJson.success) {
      throw new Error(`GET /api/payments?status=All failed: ${JSON.stringify(allPaymentsJson)}`);
    }
    console.log('✅ PASS: Admin Payment audit returns all payments with status=All');

    // Call GET /api/payments with no status param
    const noParamPaymentsRes = await fetch(`${baseUrl}/api/payments`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const noParamPaymentsJson = await noParamPaymentsRes.json();

    console.log('No Param Payments Response Status:', noParamPaymentsRes.status);
    if (noParamPaymentsRes.status !== 200 || !noParamPaymentsJson.success) {
      throw new Error(`GET /api/payments failed: ${JSON.stringify(noParamPaymentsJson)}`);
    }
    console.log('✅ PASS: Admin Payment audit returns all payments with no status param');

    // Clean up created test entities
    await Submission.deleteMany({ team: { $in: [createdTeam._id, createTeam2Json.data.team._id] } });
    await Team.deleteMany({ _id: { $in: [createdTeam._id, createTeam2Json.data.team._id] } });
    await User.deleteMany({ _id: { $in: [student._id, student2._id] } });

    console.log('\n🎉 ALL TESTS PASSED SUCCESSFULLY! Both issues verified.');
  } finally {
    server.close();
    await mongoose.disconnect();
    console.log('📦 Disconnected from MongoDB');
  }
}

runTests().catch((err) => {
  console.error('❌ Test execution failed:', err);
  process.exit(1);
});
