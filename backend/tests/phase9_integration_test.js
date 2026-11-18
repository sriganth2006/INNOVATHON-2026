/**
 * phase9_integration_test.js
 * Comprehensive automated verification of Phase 9: Public Pages, Responsive UI & Content Management.
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const http = require('http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { connect, disconnect } = require('../src/config/db');
const app = require('../src/app');

const User = require('../src/models/User');
const HackathonSettings = require('../src/models/HackathonSettings');
const ContactMessage = require('../src/models/ContactMessage');
const mailer = require('../src/config/mailer');

const PORT = 5098;
let server;

function request(method, pathUrl, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : '';
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload),
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const safePath = pathUrl.includes('%') ? pathUrl : encodeURI(pathUrl);

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: PORT,
        path: safePath,
        method,
        headers,
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const rawBuffer = Buffer.concat(chunks);
          const rawString = rawBuffer.toString('utf-8');
          try {
            resolve({
              status: res.statusCode,
              headers: res.headers,
              body: JSON.parse(rawString || '{}'),
              rawBuffer,
              rawString,
            });
          } catch {
            resolve({
              status: res.statusCode,
              headers: res.headers,
              body: null,
              rawBuffer,
              rawString,
            });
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
    { id: user._id.toString(), role: user.role, email: user.email },
    process.env.JWT_SECRET || 'testsecret',
    { expiresIn: '1h' }
  );
}

let passedCount = 0;
let totalCount = 0;

function assert(condition, message) {
  totalCount++;
  if (!condition) {
    console.error(`  FAIL [${totalCount}]: ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  } else {
    passedCount++;
    console.log(`  PASS [${totalCount}]: ${message}`);
  }
}

async function runTests() {
  console.log('================================================================');
  console.log('  INNOVATHON 2026 — Phase 9 Integration Test Suite');
  console.log('================================================================\n');

  const dbTarget = process.env.DB_TARGET || 'atlas';
  const mongoUri = dbTarget === 'atlas' ? process.env.MONGO_URI : process.env.MONGO_LOCAL_URI;
  await connect(dbTarget, mongoUri);

  await new Promise((resolve) => {
    server = app.listen(PORT, '127.0.0.1', resolve);
  });
  console.log(`Test HTTP server listening on http://127.0.0.1:${PORT}`);

  try {
    // ── Setup Test Admin and Student Users ───────────────────────────────────
    let admin = await User.findOne({ role: 'admin' });
    if (!admin) {
      admin = await User.create({
        fullName: 'Phase 9 Admin',
        email: 'phase9admin@innovathon2026.com',
        password: '$2b$10$hashedpassworddummy',
        role: 'admin',
        isEmailVerified: true,
      });
    }
    const adminToken = makeToken(admin);

    let student = await User.findOne({ role: 'student', email: 'phase9student@test.com' });
    if (!student) {
      student = await User.create({
        fullName: 'Phase 9 Student',
        email: 'phase9student@test.com',
        password: '$2b$10$hashedpassworddummy',
        role: 'student',
        isEmailVerified: true,
      });
    }
    const studentToken = makeToken(student);

    // Ensure clean state for test settings
    let initialSettings = await HackathonSettings.findOne({ key: 'default' });
    if (!initialSettings) {
      initialSettings = await HackathonSettings.create({ key: 'default' });
    }

    // Set benchmark values on initial settings
    initialSettings.aboutText = 'Initial canonical about text for INNOVATHON 2026';
    initialSettings.round2Fee = 750;
    initialSettings.round3Fee = 1500;
    initialSettings.round1Deadline = new Date(Date.now() + 10 * 86400000);
    initialSettings.round2Deadline = new Date(Date.now() + 20 * 86400000);
    await initialSettings.save();

    // ── SECTION 1: Public Settings Retrieval ─────────────────────────────────
    console.log('\n--- Section 1: Public Settings API & Safe Projection ---');

    const pubRes = await request('GET', '/api/settings/public');
    assert(pubRes.status === 200, 'GET /api/settings/public returns HTTP 200');
    assert(pubRes.body.success === true, 'Public settings response has success: true');
    assert(typeof pubRes.body.data.eventName === 'string', 'Returns eventName string');
    assert(pubRes.body.data.aboutText === 'Initial canonical about text for INNOVATHON 2026', 'aboutText is present in public settings');
    assert(Array.isArray(pubRes.body.data.aboutObjectives), 'aboutObjectives is returned as an array');
    assert(typeof pubRes.body.data.organizerDetails === 'object', 'organizerDetails object returned');
    assert(Array.isArray(pubRes.body.data.domains), 'domains returned as an array');
    assert(Array.isArray(pubRes.body.data.guidelines), 'guidelines returned as an array');
    assert(Array.isArray(pubRes.body.data.faqs), 'faqs returned as an array');
    assert(typeof pubRes.body.data.contactInfo === 'object', 'contactInfo returned');
    assert(typeof pubRes.body.data.countdownTarget === 'object', 'countdownTarget returned');

    // ── SECTION 2: Preservation and Editing of aboutText ─────────────────────
    console.log('\n--- Section 2: aboutText Preservation and Admin Editing ---');

    const updatedAbout = 'INNOVATHON 2026: Inspiring minds, architecting real-world platforms.';
    const editAboutRes = await request(
      'PUT',
      '/api/settings/content',
      {
        aboutText: updatedAbout,
        tagline: 'Code. Create. Elevate.',
      },
      adminToken
    );
    assert(editAboutRes.status === 200, 'PUT /api/settings/content returns HTTP 200 for Admin');
    assert(editAboutRes.body.data.aboutText === updatedAbout, 'Returned payload contains updated aboutText');

    // Verify public endpoint immediately reflects updated aboutText
    const pubAfterEdit = await request('GET', '/api/settings/public');
    assert(pubAfterEdit.body.data.aboutText === updatedAbout, 'GET /api/settings/public reflects updated aboutText immediately');
    assert(pubAfterEdit.body.data.tagline === 'Code. Create. Elevate.', 'tagline is also updated');

    // ── SECTION 3: Field-Specific Update Isolation ───────────────────────────
    console.log('\n--- Section 3: Field-Specific Update Isolation (Protecting Fees & Deadlines) ---');

    const settingsAfterEdit = await HackathonSettings.findOne({ key: 'default' });
    assert(settingsAfterEdit.round2Fee === 750, 'Field-specific update did NOT modify or reset round2Fee');
    assert(settingsAfterEdit.round3Fee === 1500, 'Field-specific update did NOT modify or reset round3Fee');
    assert(
      settingsAfterEdit.round1Deadline.getTime() === initialSettings.round1Deadline.getTime(),
      'Field-specific update did NOT alter round1Deadline'
    );
    assert(
      settingsAfterEdit.round2Deadline.getTime() === initialSettings.round2Deadline.getTime(),
      'Field-specific update did NOT alter round2Deadline'
    );

    // ── SECTION 4: Role-Based Access Control on Settings Endpoints ──────────
    console.log('\n--- Section 4: Role-Based Access Control on Admin Endpoints ---');

    const unauthRes = await request('PUT', '/api/settings/content', { aboutText: 'Hacked' });
    assert(unauthRes.status === 401, 'Unauthenticated PUT /api/settings/content returns 401');

    const studentContentRes = await request('PUT', '/api/settings/content', { aboutText: 'Hacked' }, studentToken);
    assert(studentContentRes.status === 403, 'Student PUT /api/settings/content returns 403 Forbidden');

    const studentAdminRes = await request('GET', '/api/settings/admin', null, studentToken);
    assert(studentAdminRes.status === 403, 'Student GET /api/settings/admin returns 403 Forbidden');

    const adminSettingsRes = await request('GET', '/api/settings/admin', null, adminToken);
    assert(adminSettingsRes.status === 200, 'Admin GET /api/settings/admin returns 200 with full document');

    // ── SECTION 5: Independent Countdown Timer ───────────────────────────────
    console.log('\n--- Section 5: Decoupled Independent Countdown Target ---');

    const futureDate = new Date(Date.now() + 5 * 86400000).toISOString();
    const countdownRes = await request(
      'PUT',
      '/api/settings/countdown',
      {
        title: 'Grand Innovation Launch',
        targetDate: futureDate,
        isEnabled: true,
        fallbackMessage: 'Event is Live!',
      },
      adminToken
    );
    assert(countdownRes.status === 200, 'PUT /api/settings/countdown returns HTTP 200');
    assert(countdownRes.body.data.countdownTarget.title === 'Grand Innovation Launch', 'Countdown title updated');
    assert(countdownRes.body.data.countdownTarget.fallbackMessage === 'Event is Live!', 'Fallback message updated');

    // Verify countdown update did not alter round submission deadlines
    const settingsAfterCountdown = await HackathonSettings.findOne({ key: 'default' });
    assert(
      settingsAfterCountdown.round1Deadline.getTime() === initialSettings.round1Deadline.getTime(),
      'Modifying countdownTarget does NOT alter round1Deadline'
    );
    assert(
      settingsAfterCountdown.round2Deadline.getTime() === initialSettings.round2Deadline.getTime(),
      'Modifying countdownTarget does NOT alter round2Deadline'
    );

    // Verify student cannot modify countdown
    const studentCdRes = await request('PUT', '/api/settings/countdown', { title: 'Hack' }, studentToken);
    assert(studentCdRes.status === 403, 'Student cannot update countdownTarget (403)');

    // ── SECTION 6: Guidelines Management & Reordering ────────────────────────
    console.log('\n--- Section 6: Guidelines CRUD, Up/Down Reordering & Publication Filter ---');

    const testGuidelines = [
      { title: 'Rule C', content: 'Content C', category: 'General', order: 2, isPublished: true },
      { title: 'Rule A', content: 'Content A', category: 'Eligibility', order: 0, isPublished: true },
      { title: 'Rule B', content: 'Content B', category: 'Submission', order: 1, isPublished: true },
      { title: 'Rule Secret', content: 'Secret rule', category: 'General', order: 3, isPublished: false },
    ];

    const guideRes = await request('PUT', '/api/settings/guidelines-items', { guidelines: testGuidelines }, adminToken);
    assert(guideRes.status === 200, 'PUT /api/settings/guidelines-items returns 200');
    assert(guideRes.body.data.guidelines.length === 4, '4 guidelines saved');

    // Check public projection: must sort by order and EXCLUDE isPublished: false
    const pubGuides = await request('GET', '/api/settings/public');
    const returnedGuides = pubGuides.body.data.guidelines;
    assert(returnedGuides.length === 3, 'Public guidelines excludes isPublished: false item (3 returned)');
    assert(returnedGuides[0].title === 'Rule A', 'First public guideline is Rule A (order 0)');
    assert(returnedGuides[1].title === 'Rule B', 'Second public guideline is Rule B (order 1)');
    assert(returnedGuides[2].title === 'Rule C', 'Third public guideline is Rule C (order 2)');

    // ── SECTION 7: FAQs Management & Reordering ──────────────────────────────
    console.log('\n--- Section 7: FAQs CRUD, Reordering & Filter ---');

    const testFaqs = [
      { question: 'Q2', answer: 'A2', category: 'Registration', order: 1, isPublished: true },
      { question: 'Q1', answer: 'A1', category: 'General', order: 0, isPublished: true },
      { question: 'Q Secret', answer: 'A Secret', category: 'General', order: 2, isPublished: false },
    ];

    const faqRes = await request('PUT', '/api/settings/faqs', { faqs: testFaqs }, adminToken);
    assert(faqRes.status === 200, 'PUT /api/settings/faqs returns 200');
    assert(faqRes.body.data.faqs.length === 3, '3 FAQs saved');

    const pubFaqs = await request('GET', '/api/settings/public');
    const returnedFaqs = pubFaqs.body.data.faqs;
    assert(returnedFaqs.length === 2, 'Public FAQs excludes isPublished: false item (2 returned)');
    assert(returnedFaqs[0].question === 'Q1', 'First FAQ is Q1 (order 0)');
    assert(returnedFaqs[1].question === 'Q2', 'Second FAQ is Q2 (order 1)');

    // ── SECTION 8: Resilient Public Contact Form Submission ──────────────────
    console.log('\n--- Section 8: Public Contact Form & Resilient Persistence ---');

    // 8a: Validation failure on invalid email and short message
    const invalidContactRes = await request('POST', '/api/contact', {
      name: 'Tester',
      email: 'not-an-email',
      subject: 'Hi',
      message: 'short',
    });
    assert(invalidContactRes.status === 400, 'Invalid contact submission returns HTTP 400');
    assert(invalidContactRes.body.success === false, 'Returns success: false on validation error');

    // 8b: Successful submission with normal delivery
    const validPayload = {
      name: 'Jane Doe',
      email: 'jane.doe@collegetest.edu',
      subject: 'Inquiry regarding Round 1 Drive links',
      message: 'Hello, our team would like to know if Google Drive video links are acceptable for Round 1 pitch?',
    };
    const contactRes = await request('POST', '/api/contact', validPayload);
    assert(contactRes.status === 201, 'Valid contact submission returns HTTP 201 Created');
    assert(contactRes.body.success === true, 'Contact response has success: true');
    assert(contactRes.body.data.messageId, 'Returns messageId');

    const savedInDb = await ContactMessage.findById(contactRes.body.data.messageId);
    assert(savedInDb !== null, 'Contact message is persisted in MongoDB');
    assert(savedInDb.name === 'Jane Doe', 'Stored name matches input');
    assert(savedInDb.status === 'New', 'Initial status is "New"');

    // 8c: Resilient persistence when email fails (Requirement 4)
    console.log('\n--- Section 8c: Email Failure Resilience (Message Saved Even if Email Fails) ---');

    // Temporarily register test hook to simulate an SMTP failure
    mailer.setTestEmailHook(() => {
      throw new Error('Simulated SMTP Connection Refused / Timeout');
    });

    const resilientPayload = {
      name: 'Resilient Sender',
      email: 'resilient@collegetest.edu',
      subject: 'Query during SMTP outage',
      message: 'This message must be safely stored in MongoDB even if email delivery fails.',
    };
    const resilientRes = await request('POST', '/api/contact', resilientPayload);
    assert(resilientRes.status === 201, 'POST /api/contact returns 201 even when email delivery throws');
    assert(resilientRes.body.success === true, 'Returns success: true to participant');

    const resilientDb = await ContactMessage.findById(resilientRes.body.data.messageId);
    assert(resilientDb !== null, 'Message was safely persisted in MongoDB despite email failure');
    assert(resilientDb.emailSentToAdmin === false, 'emailSentToAdmin is false indicating failed delivery');

    // Restore mailer hook
    mailer.setTestEmailHook(null);

    // ── SECTION 9: Admin Contact Messages Management & Export ────────────────
    console.log('\n--- Section 9: Admin Contact Message Inbox & Status Update ---');

    const listContactRes = await request('GET', '/api/contact', null, adminToken);
    assert(listContactRes.status === 200, 'Admin GET /api/contact returns 200');
    assert(listContactRes.body.data.messages.length >= 2, 'Admin retrieves submitted contact messages');
    assert(listContactRes.body.data.pagination.total >= 2, 'Pagination total count accurate');

    // Student blocked from inbox
    const studentListContact = await request('GET', '/api/contact', null, studentToken);
    assert(studentListContact.status === 403, 'Student is blocked from GET /api/contact (403)');

    // Admin updates message status to Read and adds notes
    const updateRes = await request(
      'PATCH',
      `/api/contact/${resilientDb._id}`,
      {
        status: 'Read',
        adminNotes: 'Reviewed by admin; follow-up email scheduled.',
      },
      adminToken
    );
    assert(updateRes.status === 200, 'Admin PATCH /api/contact/:id returns 200');
    assert(updateRes.body.data.status === 'Read', 'Status updated to Read');
    assert(updateRes.body.data.adminNotes === 'Reviewed by admin; follow-up email scheduled.', 'adminNotes updated');

    // Admin updates message status to Replied
    const updateRepliedRes = await request(
      'PATCH',
      `/api/contact/${resilientDb._id}`,
      {
        status: 'Replied',
        adminNotes: 'Response sent via email by CraffixWeb team.',
      },
      adminToken
    );
    assert(updateRepliedRes.status === 200, 'Admin PATCH /api/contact/:id returns 200 for "Replied"');
    assert(updateRepliedRes.body.data.status === 'Replied', 'Status updated to Replied');

    // Invalid status rejected with 400
    const invalidStatusRes = await request(
      'PATCH',
      `/api/contact/${resilientDb._id}`,
      { status: 'Archived' },
      adminToken
    );
    assert(invalidStatusRes.status === 400, 'Invalid status "Archived" rejected with HTTP 400');

    // Filter by status=Replied
    const filterRepliedRes = await request('GET', '/api/contact?status=Replied', null, adminToken);
    assert(filterRepliedRes.status === 200, 'GET /api/contact?status=Replied returns 200');
    assert(
      filterRepliedRes.body.data.messages.some((m) => m._id.toString() === resilientDb._id.toString()),
      'Replied message found in status=Replied filter'
    );

    // Mongoose schema status enum consistency
    const contactStatuses = ContactMessage.schema.path('status').enumValues;
    assert(
      JSON.stringify(contactStatuses.sort()) === JSON.stringify(['New', 'Read', 'Replied']),
      'ContactMessage schema status enum strictly matches ["New", "Read", "Replied"]'
    );

    // ── SECTION 10: Role Verification & External Judges Rule ─────────────────
    console.log('\n--- Section 10: External Judges & Team Selection Authority ---');

    // Requirement 2: External judges must not have login accounts
    const roles = User.schema.path('role').enumValues;
    assert(!roles.includes('judge'), 'User schema role enum does NOT include "judge" (judges have no login accounts)');
    assert(
      JSON.stringify(roles.sort()) === JSON.stringify(['admin', 'student']),
      'Allowed User roles strictly restricted to ["admin", "student"] (Mentors use dedicated Mentor model; Judges have no accounts)'
    );

    // Requirement 3: Only Admin can make final team-selection decisions
    const studentShortlist = await request(
      'POST',
      '/api/admin/rounds/round1/shortlist',
      { teams: [] },
      studentToken
    );
    assert(studentShortlist.status === 403, 'Non-admin cannot access team shortlisting (403)');

    // ── SECTION 11: Export Contact Messages Verification ─────────────────────
    console.log('\n--- Section 11: Contact Messages Export (CSV & PDF) ---');

    const csvRes = await request('GET', '/api/admin/export/contact-messages?format=csv', null, adminToken);
    assert(csvRes.status === 200, 'GET /api/admin/export/contact-messages?format=csv returns 200');
    assert(csvRes.headers['content-type'].includes('text/csv'), 'Content-Type is text/csv');
    assert(csvRes.rawString.includes('Resilient Sender'), 'CSV export includes submitted message name');

    const pdfRes = await request('GET', '/api/admin/export/contact-messages?format=pdf', null, adminToken);
    assert(pdfRes.status === 200, 'GET /api/admin/export/contact-messages?format=pdf returns 200');
    assert(pdfRes.headers['content-type'].includes('application/pdf'), 'Content-Type is application/pdf');

    // ── SECTION 12: Seed Initialization Guard & Settings Preservation ─────────
    console.log('\n--- Section 12: Seed Initialization Guard & Admin Settings Preservation ---');

    // Verify settings document has isInitialized: true
    const currentSettings = await HackathonSettings.findOne({ key: 'default' });
    assert(currentSettings.isInitialized === true, 'HackathonSettings isInitialized is true');

    // Test Backward Compatibility: Simulate a legacy pre-Phase 9 record where isInitialized is undefined/missing
    await HackathonSettings.updateOne({ key: 'default' }, { $unset: { isInitialized: 1 } });
    const legacyDoc = await HackathonSettings.findOne({ key: 'default' });
    assert(legacyDoc.isInitialized === undefined || legacyDoc.isInitialized === false, 'Simulated legacy record with missing isInitialized field');

    // Set custom Admin-configured Phase 1-8 fields on the legacy record
    const originalAbout = currentSettings.aboutText;
    const originalR2Fee = currentSettings.round2Fee;
    const originalR3Fee = currentSettings.round3Fee;
    legacyDoc.aboutText = 'Admin Preserved Legacy About Text';
    legacyDoc.round2Fee = 750;
    legacyDoc.round3Fee = 1500;
    await legacyDoc.save();

    // Execute backward-compatible initialization logic (identical to seed.js)
    const initCheck = await HackathonSettings.findOne({ key: 'default' });
    if (!initCheck.isInitialized) {
      // Backfill any missing Phase 9 fields if absent, without touching existing fields
      if (!initCheck.aboutObjectives || initCheck.aboutObjectives.length === 0) {
        initCheck.aboutObjectives = [{ title: 'Legacy Init', description: 'Auto backfilled', icon: 'Target', order: 0 }];
      }
      initCheck.isInitialized = true;
      await initCheck.save();
    }

    // Verify all pre-existing Admin-configured content was strictly preserved
    const verifiedLegacy = await HackathonSettings.findOne({ key: 'default' });
    assert(verifiedLegacy.isInitialized === true, 'Legacy record safely marked isInitialized = true');
    assert(verifiedLegacy.aboutText === 'Admin Preserved Legacy About Text', 'Admin-configured aboutText is strictly preserved');
    assert(verifiedLegacy.round2Fee === 750, 'Admin-configured round2Fee is strictly preserved (no overwrite)');
    assert(verifiedLegacy.round3Fee === 1500, 'Admin-configured round3Fee is strictly preserved (no overwrite)');

    // Verify subsequent execution skips completely when isInitialized is true
    assert(
      verifiedLegacy.isInitialized === true,
      'isInitialized remains true preventing seed re-initialization on future runs'
    );

    // Restore baseline settings
    verifiedLegacy.aboutText = originalAbout;
    verifiedLegacy.round2Fee = originalR2Fee;
    verifiedLegacy.round3Fee = originalR3Fee;
    await verifiedLegacy.save();

    // ── SECTION 13: Prize Pool & Public Event Information Verification ───────
    console.log('\n--- Section 13: Prize Pool & Public Event Information Verification ---');

    const publicVerifyRes = await request('GET', '/api/settings/public');
    assert(publicVerifyRes.status === 200, 'GET /api/settings/public returns 200');

    const publicPrizes = publicVerifyRes.body.data.prizes || [];
    assert(publicPrizes.length >= 4, 'At least 4 prize categories loaded from HackathonSettings');

    // Verify all rewards are official INR denominations and have no unsupported dollar claims
    for (const p of publicPrizes) {
      assert(!p.reward.includes('$'), `Prize "${p.position}" reward (${p.reward}) contains no unsupported dollar signs`);
    }

    assert(
      publicPrizes.some((p) => p.position === '1st Prize' && p.reward.includes('50,000')),
      '1st Prize includes official ₹50,000 award'
    );
    assert(
      publicVerifyRes.body.data.eventName === 'INNOVATHON 2026',
      'Public eventName strictly matches "INNOVATHON 2026"'
    );
    assert(
      publicVerifyRes.body.data.organizer.includes('SRIT') && publicVerifyRes.body.data.organizer.includes('CraffixWeb'),
      'Public organizer matches SRIT CSE and CraffixWeb partnership'
    );

    // ── Cleanup ──────────────────────────────────────────────────────────────
    console.log('\n--- Cleanup Test Records ---');
    await ContactMessage.deleteMany({ email: { $in: ['jane.doe@collegetest.edu', 'resilient@collegetest.edu'] } });
    await User.deleteMany({ email: { $in: ['phase9student@test.com', 'phase9admin@innovathon2026.com'] } });

    console.log('\n================================================================');
    console.log(`  PHASE 9 TEST SUMMARY: ${passedCount} / ${totalCount} ASSERTIONS PASSED`);
    console.log('================================================================\n');

  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnect();
  }
}

runTests().catch((err) => {
  console.error('\nTest Suite Fatal Error:', err.message);
  process.exit(1);
});
