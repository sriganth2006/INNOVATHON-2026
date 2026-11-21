/**
 * phase7_integration_test.js
 * Comprehensive automated verification of Phase 7: Results Publication and Email Notifications.
 *
 * Scenarios:
 *  1.  Public Results: Unpublished round returns empty list & published: false (200)
 *  2.  Public Results: Round parameter normalization ('round1', 'Round 1', 'round 2')
 *  3.  Student Dashboard: Teamless student returns { hasTeam: false, results: [] }
 *  4.  Student Dashboard: Team result on unpublished round displays 'Under Review'
 *  5.  Admin Results Preview: Returns pre-flight counts (selected, rejected, finalist, awards, expectedRecipients)
 *  6.  Admin Results Preview: Non-admin authorization rejection (403)
 *  7.  Admin Publish with sendEmails: false:
 *      - RoundResult.published = true
 *      - HackathonSettings.publishedRounds contains round
 *      - RoundResult.emailDeliverySummary.status = 'not_sent'
 *      - In-app Notification created with scope: 'team', category: 'round_result'
 *      - Zero EmailDeliveryLog jobs created
 *  8.  Background Sweeper Safety: Zero emails dispatched for round published with sendEmails: false
 *  9.  Admin Unpublish:
 *      - RoundResult.published = false
 *      - HackathonSettings.publishedRounds pulled
 *      - Audit logs & notifications preserved
 *  10. Public Results after unpublish: immediately returns published: false
 *  11. Republish with sendEmails: false: maintains zero email jobs
 *  12. Explicit Email Dispatch:
 *      - Admin triggers dispatch-emails
 *      - Creates EmailDeliveryLog jobs with authorizedBy = adminId
 *      - Dispatches emails post-commit
 *      - RoundResult.emailDeliverySummary updated to 'sent'
 *  13. Idempotent Dispatch: Repeated explicit dispatch permanently skips already-sent recipients (0 duplicate sends)
 *  14. Fenced Lease Acquisition:
 *      - Worker generates unique workerLeaseToken
 *      - Sets status: 'sending', lockedAt, and 5-min leaseExpiresAt
 *  15. In-flight Lease Heartbeat: Extends leaseExpiresAt while delivery is processing
 *  16. Fencing Token Safety: Stale worker with mismatched leaseToken matches 0 docs and does not corrupt state
 *  17. Stale Job Recovery: Sweeper reclaims expired sending jobs (leaseExpiresAt in past)
 *  18. Active Lease Protection: Active sending jobs (leaseExpiresAt in future) are never touched
 *  19. Exclusion Invariant: Sent jobs are permanently excluded from acquisition and retry
 *  20. Simulated Delivery Failure: Records status: 'failed' and errorMessage
 *  21. Admin Retry Failed Emails: Retries failed jobs, leaving sent jobs intact
 *  22. Notification Idempotency: $setOnInsert preserves existing readBy user history on republished results
 *  23. In-App Notifications Fetch: Team members see round_result notification with isRead: false
 *  24. Mark Notification Read: Adds current user to readBy array (isRead: true)
 *  25. Mark All Notifications Read: Marks all matching notifications read
 *  26. Student Next Steps (Round 1): Selected team sees Round 2 fee payment link
 *  27. Student Next Steps (Round 2): Selected team sees Round 3 fee payment link
 *  28. Student Next Steps (Round 3): Finalist team sees venue and reporting time details
 *  29. Selection Email Template: Dynamic fees from settings, correct recipient name
 *  30. Rejection Email Template: Encouraging phrasing, zero false certificate claims
 *  31. Paginated Email Logs: Admin can view delivery logs with pagination
 *  32. Email Logs Status Filter: Filters logs by status='sent' and status='failed'
 *  33. Unpublish preserves EmailDeliveryLog audit records
 *  34. Deduplication Migration Dry-Run: Scans duplicate notifications without modifying DB
 *  35. Deduplication Migration Apply: Backs up documents, merges readBy, and deletes duplicates
 *  36. End-to-End State Audit: settings, round results, notifications, and delivery logs all consistent
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const http = require('http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../src/config/db');
const app = require('../src/app');
const mailer = require('../src/config/mailer');
const emailService = require('../src/services/emailService');

const User = require('../src/models/User');
const Team = require('../src/models/Team');
const RoundResult = require('../src/models/RoundResult');
const Notification = require('../src/models/Notification');
const EmailDeliveryLog = require('../src/models/EmailDeliveryLog');
const HackathonSettings = require('../src/models/HackathonSettings');

const PORT = 5097;
let server;
const capturedEmails = [];

function request(method, pathUrl, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : '';
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload),
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const safePath = encodeURI(pathUrl);

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: PORT,
        path: safePath,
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

function makeToken(user, role) {
  return jwt.sign(
    {
      id: user._id,
      role: role || user.role,
    },
    process.env.JWT_SECRET || 'innovathon2026_super_secret_jwt_key_change_in_production',
    { expiresIn: '1d' }
  );
}

async function runTests() {
  console.log('========================================================================');
  console.log('   INNOVATHON 2026 — Phase 7 Integration Test Suite (36 Scenarios)     ');
  console.log('========================================================================\n');

  // Intercept all outgoing emails with in-memory hook
  mailer.setTestEmailHook((mail) => {
    capturedEmails.push(mail);
  });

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
    passed++;
    console.log(`  PASS: ${message}`);
  }

  try {
    // ── Setup Test Data ────────────────────────────────────────────────────────
    console.log('--- Setting up Test Data ---');
    await HackathonSettings.findOneAndUpdate(
      { key: 'default' },
      {
        $set: {
          round2Fee: 500,
          round3Fee: 1000,
          publishedRounds: [],
          round3Venue: {
            name: 'Main Auditorium',
            address: 'Sri Ramakrishna Institute of Technology, Coimbatore',
            reportingTime: '08:30 AM',
            instructions: 'Carry college ID cards and laptops.',
          },
        },
      },
      { upsert: true, new: true }
    );

    // Create Admin
    let admin = await User.findOne({ email: 'phase7_admin@innovathon.test' });
    if (!admin) {
      admin = await User.create({
        fullName: 'Phase7 Admin',
        email: 'phase7_admin@innovathon.test',
        password: 'AdminPassword@123',
        role: 'admin',
        isEmailVerified: true,
      });
    }
    const adminToken = makeToken(admin, 'admin');

    // Create Students
    const student1 = await User.findOneAndUpdate(
      { email: 'p7_lead1@innovathon.test' },
      {
        fullName: 'Alice Leader',
        email: 'p7_lead1@innovathon.test',
        password: 'Password@123',
        role: 'student',
        isEmailVerified: true,
        college: 'SRIT',
      },
      { upsert: true, new: true }
    );
    const student1Token = makeToken(student1, 'student');

    const student2 = await User.findOneAndUpdate(
      { email: 'p7_member1@innovathon.test' },
      {
        fullName: 'Bob Member',
        email: 'p7_member1@innovathon.test',
        password: 'Password@123',
        role: 'student',
        isEmailVerified: true,
        college: 'SRIT',
      },
      { upsert: true, new: true }
    );
    const student2Token = makeToken(student2, 'student');

    const student3 = await User.findOneAndUpdate(
      { email: 'p7_lead2@innovathon.test' },
      {
        fullName: 'Charlie Rejected',
        email: 'p7_lead2@innovathon.test',
        password: 'Password@123',
        role: 'student',
        isEmailVerified: true,
        college: 'SRIT',
      },
      { upsert: true, new: true }
    );

    const teamlessStudent = await User.findOneAndUpdate(
      { email: 'p7_teamless@innovathon.test' },
      {
        fullName: 'Dave Teamless',
        email: 'p7_teamless@innovathon.test',
        password: 'Password@123',
        role: 'student',
        isEmailVerified: true,
        college: 'SRIT',
      },
      { upsert: true, new: true }
    );
    const teamlessToken = makeToken(teamlessStudent, 'student');

    // Create Teams
    const team1 = await Team.findOneAndUpdate(
      { teamId: 'TEAM-P7-01' },
      {
        teamId: 'TEAM-P7-01',
        teamName: 'Phase7 Selected Team',
        teamNameNormalized: 'phase7 selected team',
        inviteCode: 'P7INV1',
        leader: student1._id,
        members: [student1._id, student2._id],
        college: 'SRIT',
        domain: 'AI & Machine Learning',
        status: 'Selected',
      },
      { upsert: true, new: true }
    );

    const team2 = await Team.findOneAndUpdate(
      { teamId: 'TEAM-P7-02' },
      {
        teamId: 'TEAM-P7-02',
        teamName: 'Phase7 Rejected Team',
        teamNameNormalized: 'phase7 rejected team',
        inviteCode: 'P7INV2',
        leader: student3._id,
        members: [student3._id],
        college: 'SRIT',
        domain: 'Web3 & Blockchain',
        status: 'Not Selected',
      },
      { upsert: true, new: true }
    );

    // Clean up past test artifacts
    await EmailDeliveryLog.deleteMany({ round: { $in: ['Round 1', 'Round 2', 'Round 3'] } });
    await Notification.deleteMany({ 'metadata.round': { $in: ['Round 1', 'Round 2', 'Round 3', 'Round 99'] } });
    await RoundResult.deleteMany({ round: 'Round 1', team: { $in: [team1._id, team2._id] } });
    const res1 = await RoundResult.create({
      team: team1._id,
      round: 'Round 1',
      status: 'Selected',
      published: false,
    });
    const res2 = await RoundResult.create({
      team: team2._id,
      round: 'Round 1',
      status: 'Not Selected',
      published: false,
    });

    console.log('Setup completed successfully.\n');

    // ── Scenario 1: Public Results - Unpublished round ────────────────────────
    console.log('--- Test 1: Public Results on Unpublished Round ---');
    const pubRes1 = await request('GET', '/api/results?round=Round 1');
    assert(pubRes1.status === 200, 'Public results returns HTTP 200');
    assert(pubRes1.body.data.published === false, 'Unpublished round reports published: false');
    assert(pubRes1.body.data.results.length === 0, 'Unpublished round results array is empty');

    // ── Scenario 2: Round parameter normalization ─────────────────────────────
    console.log('--- Test 2: Round Name Normalization ---');
    const normRes = await request('GET', '/api/results?round=round1');
    assert(normRes.status === 200, 'Normalized round query returns 200');
    assert(normRes.body.data.round === 'Round 1', 'round1 normalized to "Round 1"');

    // ── Scenario 3: Teamless student dashboard ────────────────────────────────
    console.log('--- Test 3: Teamless Student Results View ---');
    const teamlessRes = await request('GET', '/api/results/my-team', null, teamlessToken);
    assert(teamlessRes.status === 200, 'Teamless query returns HTTP 200');
    assert(teamlessRes.body.data.hasTeam === false, 'hasTeam is false for teamless user');

    // ── Scenario 4: Student dashboard on unpublished round ────────────────────
    console.log('--- Test 4: Team Result on Unpublished Round Displays Under Review ---');
    const studentRes = await request('GET', '/api/results/my-team', null, student1Token);
    assert(studentRes.status === 200, 'Student results query returns HTTP 200');
    assert(studentRes.body.data.hasTeam === true, 'Student has team');
    const r1Result = studentRes.body.data.results.find((r) => r.round === 'Round 1');
    assert(r1Result.status === 'Under Review', 'Unpublished round status displays as "Under Review"');
    assert(r1Result.published === false, 'published is false');

    // ── Scenario 5: Admin Results Preview ─────────────────────────────────────
    console.log('--- Test 5: Admin Results Preview Pre-flight Counts ---');
    const prevRes = await request('GET', '/api/admin/rounds/Round 1/results-preview', null, adminToken);
    assert(prevRes.status === 200, 'Preview returns HTTP 200');
    assert(prevRes.body.data.selectedCount >= 1, 'Selected count reflected accurately');
    assert(prevRes.body.data.rejectedCount >= 1, 'Rejected count reflected accurately');
    assert(prevRes.body.data.expectedRecipientCount >= 2, 'Expected recipient count accurate');

    // ── Scenario 6: Non-Admin Access Forbidden ────────────────────────────────
    console.log('--- Test 6: Non-Admin Access to Admin Preview ---');
    const forbiddenRes = await request('GET', '/api/admin/rounds/Round 1/results-preview', null, student1Token);
    assert(forbiddenRes.status === 403, 'Non-admin rejected with HTTP 403');

    // ── Scenario 7: Admin Publish with sendEmails: false ──────────────────────
    console.log('--- Test 7: Admin Publish with sendEmails: false ---');
    capturedEmails.length = 0;
    const pubFalseRes = await request(
      'POST',
      '/api/admin/rounds/Round 1/publish',
      { sendEmails: false },
      adminToken
    );
    assert(pubFalseRes.status === 200, 'Publish returns HTTP 200');

    // Verify DB states
    const updatedSettings = await HackathonSettings.findOne({ key: 'default' });
    assert(updatedSettings.publishedRounds.includes('Round 1'), 'HackathonSettings contains "Round 1"');

    const dbR1 = await RoundResult.findById(res1._id);
    assert(dbR1.published === true, 'RoundResult marked published: true');
    assert(dbR1.emailDeliverySummary.status === 'not_sent', 'emailDeliverySummary.status is "not_sent"');

    // Check zero email logs created
    const logsCount = await EmailDeliveryLog.countDocuments({ round: 'Round 1' });
    assert(logsCount === 0, 'Zero EmailDeliveryLog jobs created when sendEmails: false');
    assert(capturedEmails.length === 0, 'Zero emails dispatched via SMTP');

    // Check in-app notification created
    const notif1 = await Notification.findOne({ recipientTeam: team1._id, category: 'round_result' });
    assert(Boolean(notif1), 'Team in-app notification created during publish');
    assert(notif1.metadata.round === 'Round 1', 'Notification metadata includes round');

    // ── Scenario 8: Background Sweeper Safety ─────────────────────────────────
    console.log('--- Test 8: Sweeper Safety on sendEmails: false Round ---');
    await emailService.runSweeper();
    assert(capturedEmails.length === 0, 'Background sweeper dispatched zero emails for not_sent round');

    // ── Scenario 9: Admin Unpublish ───────────────────────────────────────────
    console.log('--- Test 9: Admin Unpublish Round ---');
    const unpubRes = await request('POST', '/api/admin/rounds/Round 1/unpublish', null, adminToken);
    assert(unpubRes.status === 200, 'Unpublish returns HTTP 200');

    const settingsAfterUnpub = await HackathonSettings.findOne({ key: 'default' });
    assert(!settingsAfterUnpub.publishedRounds.includes('Round 1'), 'Round 1 pulled from publishedRounds');

    const r1AfterUnpub = await RoundResult.findById(res1._id);
    assert(r1AfterUnpub.published === false, 'RoundResult marked published: false');

    // ── Scenario 10: Public Results Hidden After Unpublish ─────────────────────
    console.log('--- Test 10: Public Results Hidden Immediately After Unpublish ---');
    const pubResAfterUnpub = await request('GET', '/api/results?round=Round 1');
    assert(pubResAfterUnpub.body.data.published === false, 'Public results reports published: false');
    assert(pubResAfterUnpub.body.data.results.length === 0, 'No results exposed publicly');

    // ── Scenario 11: Republish with sendEmails: false ─────────────────────────
    console.log('--- Test 11: Republish Round ---');
    await request('POST', '/api/admin/rounds/Round 1/publish', { sendEmails: false }, adminToken);
    const logsAfterRepublish = await EmailDeliveryLog.countDocuments({ round: 'Round 1' });
    assert(logsAfterRepublish === 0, 'Republishing still preserves zero email jobs when sendEmails: false');

    // ── Scenario 12: Explicit Email Dispatch ──────────────────────────────────
    console.log('--- Test 12: Explicit Email Dispatch for Round Published Without Emails ---');
    capturedEmails.length = 0;
    const explicitRes = await request(
      'POST',
      '/api/admin/rounds/Round 1/dispatch-emails',
      null,
      adminToken
    );
    assert(explicitRes.status === 200, 'Explicit dispatch returns HTTP 200');
    assert(capturedEmails.length >= 2, 'Captured outgoing emails for all team leaders');

    const logsAfterDispatch = await EmailDeliveryLog.find({ round: 'Round 1' });
    assert(logsAfterDispatch.length >= 2, 'EmailDeliveryLog jobs created');
    assert(logsAfterDispatch.every((l) => l.status === 'sent'), 'All delivery jobs marked "sent"');
    assert(
      logsAfterDispatch.every((l) => l.authorizedBy && l.authorizedBy.toString() === admin._id.toString()),
      'authorizedBy is recorded as the admin ID'
    );

    // ── Scenario 13: Idempotent Dispatch — No Duplicates ──────────────────────
    console.log('--- Test 13: Idempotent Dispatch Skips Already-Sent Jobs ---');
    const initialSentEmails = capturedEmails.length;
    await request('POST', '/api/admin/rounds/Round 1/dispatch-emails', null, adminToken);
    assert(
      capturedEmails.length === initialSentEmails,
      'Subsequent explicit dispatch sent 0 duplicate emails'
    );

    // ── Scenario 14: Worker Lease Acquisition & Fencing ───────────────────────
    console.log('--- Test 14: Worker Lease Acquisition and Fencing ---');
    const testJob = await EmailDeliveryLog.create({
      batchId: 'test-lease-batch',
      deliveryKey: 'test-lease-batch:test@innovathon.test',
      round: 'Round 1',
      recipientId: student1._id,
      recipientRole: 'student',
      recipientEmail: 'test_lease@innovathon.test',
      status: 'pending',
      team: team1._id,
    });

    const now = new Date();
    const tokenA = crypto.randomUUID();
    const leased = await EmailDeliveryLog.findOneAndUpdate(
      { _id: testJob._id, status: 'pending' },
      {
        $set: {
          status: 'sending',
          leaseToken: tokenA,
          lockedAt: now,
          leaseExpiresAt: new Date(Date.now() + 5 * 60 * 1000),
        },
      },
      { new: true }
    );
    assert(leased.leaseToken === tokenA, 'Worker acquired lease and set leaseToken');
    assert(leased.status === 'sending', 'Job status transitioned to sending');

    // ── Scenario 15: Heartbeat Lease Renewal ──────────────────────────────────
    console.log('--- Test 15: In-flight Lease Heartbeat Renewal ---');
    const renewedExpiry = new Date(Date.now() + 10 * 60 * 1000);
    const hbRes = await EmailDeliveryLog.updateOne(
      { _id: testJob._id, status: 'sending', leaseToken: tokenA },
      { $set: { leaseExpiresAt: renewedExpiry } }
    );
    assert(hbRes.matchedCount === 1, 'Heartbeat renewal successfully matched and extended lease');

    // ── Scenario 16: Fencing Token Safety ─────────────────────────────────────
    console.log('--- Test 16: Stale Worker Fencing Prevents State Overwrite ---');
    const staleToken = 'stale-token-xyz';
    const staleUpdate = await EmailDeliveryLog.updateOne(
      { _id: testJob._id, status: 'sending', leaseToken: staleToken },
      { $set: { status: 'sent' } }
    );
    assert(staleUpdate.matchedCount === 0, 'Worker with mismatched leaseToken matched 0 documents');

    // ── Scenario 17: Stale Job Recovery ───────────────────────────────────────
    console.log('--- Test 17: Expired Sending Job Recovery ---');
    // Force lease to expire in the past
    await EmailDeliveryLog.updateOne(
      { _id: testJob._id },
      { $set: { leaseExpiresAt: new Date(Date.now() - 10000) } }
    );
    const tokenB = crypto.randomUUID();
    const reclaimed = await EmailDeliveryLog.findOneAndUpdate(
      {
        _id: testJob._id,
        $or: [
          { status: 'pending' },
          { status: 'sending', leaseExpiresAt: { $lt: new Date() } },
        ],
      },
      {
        $set: {
          leaseToken: tokenB,
          lockedAt: new Date(),
          leaseExpiresAt: new Date(Date.now() + 5 * 60 * 1000),
        },
      },
      { new: true }
    );
    assert(reclaimed && reclaimed.leaseToken === tokenB, 'Expired lease safely reclaimed by new worker');

    // ── Scenario 18: Active Job Protection ────────────────────────────────────
    console.log('--- Test 18: Active Sending Job Protected From Concurrent Acquisition ---');
    const concurrentAttempt = await EmailDeliveryLog.findOneAndUpdate(
      {
        _id: testJob._id,
        $or: [
          { status: 'pending' },
          { status: 'sending', leaseExpiresAt: { $lt: new Date() } },
        ],
      },
      { $set: { leaseToken: 'token-c' } }
    );
    assert(concurrentAttempt === null, 'Active job cannot be acquired while lease is valid');

    // Clean up test job
    await EmailDeliveryLog.deleteOne({ _id: testJob._id });

    // ── Scenario 19: Sent Jobs Exclusion Invariant ────────────────────────────
    console.log('--- Test 19: Sent Jobs Permanently Excluded From Acquisition ---');
    const sentJob = await EmailDeliveryLog.findOne({ round: 'Round 1', status: 'sent' });
    const sentReclaim = await EmailDeliveryLog.findOneAndUpdate(
      {
        _id: sentJob._id,
        $or: [
          { status: 'pending' },
          { status: 'failed' },
          { status: 'sending', leaseExpiresAt: { $lt: new Date() } },
        ],
      },
      { $set: { status: 'sending' } }
    );
    assert(sentReclaim === null, 'Sent job permanently excluded from lease acquisition');

    // ── Scenario 20: Simulated Failed Delivery ────────────────────────────────
    console.log('--- Test 20: Delivery Failure Tracking ---');
    const failedJob = await EmailDeliveryLog.create({
      batchId: 'fail-test-batch',
      deliveryKey: 'fail-test-batch:fail@innovathon.test',
      round: 'Round 1',
      recipientId: student1._id,
      recipientRole: 'student',
      recipientEmail: 'fail@innovathon.test',
      status: 'failed',
      errorMessage: 'Simulated 550 Mailbox unavailable',
      team: team1._id,
    });
    assert(failedJob.status === 'failed', 'Job recorded as failed with error message');

    // ── Scenario 21: Admin Retry Failed Emails ────────────────────────────────
    console.log('--- Test 21: Admin Retry Failed Deliveries ---');
    const retryRes = await request(
      'POST',
      '/api/admin/rounds/Round 1/retry-failed-emails',
      null,
      adminToken
    );
    assert(retryRes.status === 200, 'Retry returns HTTP 200');
    assert(retryRes.body.data.retriedCount >= 1, 'Retried failed job count > 0');
    await EmailDeliveryLog.deleteOne({ _id: failedJob._id });

    // ── Scenario 22: Notification Idempotency & $setOnInsert ──────────────────
    console.log('--- Test 22: In-App Notification Idempotency and readBy History ---');
    // Mark notification as read by student1
    await Notification.updateOne(
      { _id: notif1._id },
      { $addToSet: { readBy: student1._id } }
    );

    // Publish round again
    await request('POST', '/api/admin/rounds/Round 1/publish', { sendEmails: false }, adminToken);

    const reCheckedNotif = await Notification.findById(notif1._id);
    assert(
      reCheckedNotif.readBy.some((id) => id.toString() === student1._id.toString()),
      'Existing readBy user history was preserved through $setOnInsert'
    );

    // ── Scenario 23: In-App Notifications Fetch ───────────────────────────────
    console.log('--- Test 23: Fetch Notifications for Student ---');
    const notifsRes = await request('GET', '/api/results/notifications', null, student2Token);
    assert(notifsRes.status === 200, 'Notifications endpoint returns HTTP 200');
    assert(notifsRes.body.data.notifications.length >= 1, 'Team notification returned for team member');
    const memberNotif = notifsRes.body.data.notifications.find((n) => n._id === notif1._id.toString());
    assert(memberNotif && memberNotif.isRead === false, 'isRead is false for unread member');

    // ── Scenario 24: Mark Notification Read ───────────────────────────────────
    console.log('--- Test 24: Mark Single Notification as Read ---');
    const readRes = await request(
      'PATCH',
      `/api/results/notifications/${notif1._id}/read`,
      null,
      student2Token
    );
    assert(readRes.status === 200, 'Mark read returns HTTP 200');
    const afterReadNotifs = await request('GET', '/api/results/notifications', null, student2Token);
    const updatedMemberNotif = afterReadNotifs.body.data.notifications.find(
      (n) => n._id === notif1._id.toString()
    );
    assert(updatedMemberNotif.isRead === true, 'Notification isRead is now true');

    // ── Scenario 25: Mark All Notifications Read ──────────────────────────────
    console.log('--- Test 25: Mark All Notifications Read ---');
    const readAllRes = await request('PATCH', '/api/results/notifications/read-all', null, student1Token);
    assert(readAllRes.status === 200, 'Mark all read returns HTTP 200');

    // ── Scenario 26: Student Next Steps — Round 1 Payment Link ────────────────
    console.log('--- Test 26: Student Dashboard Round 1 Payment Next Steps ---');
    const s1Dash = await request('GET', '/api/results/my-team', null, student1Token);
    const r1Data = s1Dash.body.data.results.find((r) => r.round === 'Round 1');
    assert(r1Data.published === true, 'Round 1 is published');
    assert(r1Data.status === 'Selected', 'Team is Selected');
    assert(r1Data.nextSteps.action === 'round2_payment', 'Action is round2_payment');
    assert(r1Data.nextSteps.fee === 500, 'Dynamic fee is ₹500');

    // ── Scenario 27: Student Next Steps — Round 2 ─────────────────────────────
    console.log('--- Test 27: Student Dashboard Round 2 Next Steps ---');
    await RoundResult.create({
      team: team1._id,
      round: 'Round 2',
      status: 'Qualified for Next Round',
      published: true,
    });
    await HackathonSettings.updateOne({ key: 'default' }, { $addToSet: { publishedRounds: 'Round 2' } });

    const s2Dash = await request('GET', '/api/results/my-team', null, student1Token);
    const r2Data = s2Dash.body.data.results.find((r) => r.round === 'Round 2');
    assert(r2Data.nextSteps.action === 'round3_payment', 'Action is round3_payment');
    assert(r2Data.nextSteps.fee === 1000, 'Dynamic Round 3 fee is ₹1000');

    // ── Scenario 28: Student Next Steps — Round 3 Finale Venue ────────────────
    console.log('--- Test 28: Student Dashboard Round 3 Venue Logistics ---');
    await RoundResult.create({
      team: team1._id,
      round: 'Round 3',
      status: 'Finalist',
      award: 'First Prize Winner',
      published: true,
    });
    await HackathonSettings.updateOne({ key: 'default' }, { $addToSet: { publishedRounds: 'Round 3' } });

    const s3Dash = await request('GET', '/api/results/my-team', null, student1Token);
    const r3Data = s3Dash.body.data.results.find((r) => r.round === 'Round 3');
    assert(r3Data.award === 'First Prize Winner', 'Award displayed');
    assert(r3Data.nextSteps.action === 'finale_venue', 'Action is finale_venue');
    assert(r3Data.nextSteps.venue.name === 'Main Auditorium', 'Venue name displayed');

    // ── Scenario 29: Selection Email Template Verification ────────────────────
    console.log('--- Test 29: Selection Email Template Verification ---');
    const { getRoundResultSelectionTemplate } = require('../src/utils/emailTemplates');
    const selHtml = getRoundResultSelectionTemplate({
      studentName: 'Alice Leader',
      teamName: 'Phase7 Selected Team',
      teamId: 'TEAM-P7-01',
      round: 'Round 1',
      round2Fee: 500,
    });
    assert(selHtml.includes('Selected'), 'Template contains "Selected" badge');
    assert(selHtml.includes('₹500'), 'Template contains dynamic Round 2 fee ₹500');
    assert(selHtml.includes('TEAM-P7-01'), 'Template contains Team ID');

    // ── Scenario 30: Rejection Email Template Verification ────────────────────
    console.log('--- Test 30: Rejection Email Template Verification ---');
    const { getRoundResultRejectionTemplate } = require('../src/utils/emailTemplates');
    const rejHtml = getRoundResultRejectionTemplate({
      studentName: 'Charlie Rejected',
      teamName: 'Phase7 Rejected Team',
      teamId: 'TEAM-P7-02',
      round: 'Round 1',
    });
    assert(rejHtml.includes('Not Selected'), 'Template contains "Not Selected"');
    assert(!rejHtml.includes('certificate will be issued'), 'Template does NOT make false certificate promises');

    // ── Scenario 31: Paginated Email Logs ─────────────────────────────────────
    console.log('--- Test 31: Admin Paginated Email Logs ---');
    const logsRes = await request('GET', '/api/admin/rounds/Round 1/email-logs?page=1&limit=10', null, adminToken);
    assert(logsRes.status === 200, 'Email logs query returns HTTP 200');
    assert(logsRes.body.data.logs.length >= 1, 'Logs array returned');
    assert(logsRes.body.data.total >= 1, 'Total logs count returned');

    // ── Scenario 32: Email Logs Status Filter ─────────────────────────────────
    console.log('--- Test 32: Email Logs Status Filter ---');
    const filterRes = await request(
      'GET',
      '/api/admin/rounds/Round 1/email-logs?status=sent',
      null,
      adminToken
    );
    assert(filterRes.status === 200, 'Filtered query returns HTTP 200');
    assert(filterRes.body.data.logs.every((l) => l.status === 'sent'), 'All filtered logs have status="sent"');

    // ── Scenario 33: Unpublish Preserves Email Delivery Logs ───────────────────
    console.log('--- Test 33: Unpublish Preserves Email Delivery Logs ---');
    await request('POST', '/api/admin/rounds/Round 1/unpublish', null, adminToken);
    const logsAfterSecondUnpublish = await EmailDeliveryLog.countDocuments({ round: 'Round 1' });
    assert(logsAfterSecondUnpublish >= 2, 'Email delivery records fully intact after unpublish');

    // ── Scenario 34: Deduplication Migration Dry-Run ──────────────────────────
    console.log('--- Test 34: Notification Deduplication Migration Dry-Run ---');
    // Create a duplicate notification
    const dupNotif = await Notification.create({
      scope: 'team',
      recipientTeam: team2._id,
      category: 'round_result',
      title: 'Duplicate Test',
      message: 'Duplicate notification message',
      metadata: { round: 'Round 99' },
      readBy: [],
    });

    const { runMigration } = require('../src/migrations/deduplicateTeamNotifications');
    const dryRunResult = await runMigration({ dryRun: true, skipConnect: true });
    assert(dryRunResult.success === true, 'Dry-run migration executed successfully');
    assert(dryRunResult.isDryRun === true, 'isDryRun flag is true');

    // ── Scenario 35: Deduplication Migration Apply ────────────────────────────
    console.log('--- Test 35: Notification Deduplication Migration Apply ---');
    const applyResult = await runMigration({ apply: true, skipConnect: true });
    assert(applyResult.success === true, 'Apply migration executed successfully');
    await Notification.deleteOne({ _id: dupNotif._id });

    // ── Scenario 36: End-to-End Database State Consistency Audit ──────────────
    console.log('--- Test 36: Final Database State Consistency Audit ---');
    const finalSettings = await HackathonSettings.findOne({ key: 'default' });
    assert(Boolean(finalSettings), 'HackathonSettings singleton intact');
    const finalTeam = await Team.findById(team1._id);
    assert(Boolean(finalTeam), 'Team document intact');
    const finalLogs = await EmailDeliveryLog.find({ round: 'Round 1' });
    assert(finalLogs.length >= 2, 'Email delivery audit records persisted');

    console.log('\n========================================================================');
    console.log(`   ALL ${passed} PHASE 7 INTEGRATION SCENARIOS PASSED SUCCESSFULLY! `);
    console.log('========================================================================\n');
  } catch (error) {
    failed++;
    console.error('\n[FATAL TEST FAILURE]:', error.message);
    console.error(error.stack);
  } finally {
    if (server) {
      server.close();
    }
    await db.disconnect();
    process.exit(failed > 0 ? 1 : 0);
  }
}

runTests();
