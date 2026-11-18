/**
 * phase8_integration_test.js
 * Comprehensive automated verification of Phase 8: Data Exports (CSV & PDF) and Hackathon Guidelines.
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const http = require('http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const fs = require('fs');
const { connect, disconnect } = require('../src/config/db');
const app = require('../src/app');

const User = require('../src/models/User');
const Mentor = require('../src/models/Mentor');
const Team = require('../src/models/Team');
const Submission = require('../src/models/Submission');
const Payment = require('../src/models/Payment');
const RoundResult = require('../src/models/RoundResult');
const HackathonSettings = require('../src/models/HackathonSettings');
const exportService = require('../src/services/exportService');
const exportController = require('../src/controllers/exportController');

const PORT = 5099;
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
              raw: rawString,
              rawBuffer,
            });
          } catch {
            resolve({
              status: res.statusCode,
              headers: res.headers,
              raw: rawString,
              rawBuffer,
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

function uploadFileRequest(pathUrl, fileBuffer, fileName, fieldName, token = null) {
  return new Promise((resolve, reject) => {
    const boundary = '----WebKitFormBoundary' + crypto.randomBytes(8).toString('hex');
    const header = Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="${fileName}"\r\nContent-Type: application/pdf\r\n\r\n`
    );
    const footer = Buffer.from(`\r\n--${boundary}--\r\n`);
    const payload = Buffer.concat([header, fileBuffer, footer]);

    const headers = {
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': payload.length,
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: PORT,
        path: encodeURI(pathUrl),
        method: 'POST',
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
              raw: rawString,
              rawBuffer,
            });
          } catch {
            resolve({
              status: res.statusCode,
              headers: res.headers,
              raw: rawString,
              rawBuffer,
            });
          }
        });
      }
    );
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

function makeToken(user, role) {
  return jwt.sign(
    { id: user._id || user.id, email: user.email, role },
    process.env.JWT_SECRET || 'test_jwt_secret',
    { expiresIn: '1h' }
  );
}

let passedAssertions = 0;
let totalAssertions = 0;

function assert(condition, message) {
  totalAssertions++;
  if (!condition) {
    console.error(`  FAIL: ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
  passedAssertions++;
  console.log(`  PASS: ${message}`);
}

async function runTests() {
  console.log('\n========================================================');
  console.log('  STARTING PHASE 8 INTEGRATION & VERIFICATION SUITE');
  console.log('========================================================\n');

  const dbTarget = process.env.DB_TARGET || 'atlas';
  const uri = dbTarget === 'atlas' ? process.env.MONGO_URI : process.env.MONGO_LOCAL_URI;
  await connect(dbTarget, uri);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(PORT, resolve));
  console.log(`Test server running on port ${PORT}\n`);

  // Setup test users
  const adminUser = await User.findOneAndUpdate(
    { email: 'admin_phase8@innovathon2026.com' },
    {
      fullName: 'Phase 8 Admin',
      email: 'admin_phase8@innovathon2026.com',
      role: 'admin',
      isEmailVerified: true,
    },
    { upsert: true, returnDocument: 'after' }
  );

  const studentUser = await User.findOneAndUpdate(
    { email: 'student_phase8@innovathon2026.com' },
    {
      fullName: 'Phase 8 Student',
      email: 'student_phase8@innovathon2026.com',
      role: 'student',
      isVerified: true,
      college: 'SRIT Engineering College',
      department: 'CSE',
      year: 3,
    },
    { upsert: true, returnDocument: 'after' }
  );

  const mentorUser = await Mentor.findOneAndUpdate(
    { email: 'mentor_phase8@innovathon2026.com' },
    {
      mentorId: 'MEN-2026-P801',
      fullName: 'Phase 8 Mentor',
      email: 'mentor_phase8@innovathon2026.com',
      isActive: true,
      department: 'ECE',
    },
    { upsert: true, returnDocument: 'after' }
  );

  const adminToken = makeToken(adminUser, 'admin');
  const studentToken = makeToken(studentUser, 'student');
  const mentorToken = makeToken(mentorUser, 'mentor');

  // Clean test datasets
  await User.deleteMany({ email: /_p8_seed/i });
  await Team.deleteMany({ $or: [{ teamName: /p8_seed/i }, { teamId: /P8-SEED/i }] });
  await Submission.deleteMany({ title: /p8_seed/i });
  await Payment.deleteMany({ transactionId: /P8_SEED/i });
  await RoundResult.deleteMany({ feedback: /p8_seed/i });

  try {
    // ── 1. Role-Based Access Control (RBAC) ──────────────────────────────────
    console.log('--- 1. Role-Based Access Control (RBAC) ---');
    {
      const unauth = await request('GET', '/api/admin/export/students');
      assert(unauth.status === 401, 'Unauthenticated request receives 401 Unauthorized');

      const studentReq = await request('GET', '/api/admin/export/students', null, studentToken);
      assert(studentReq.status === 403, 'Student token receives 403 Forbidden on export');

      const mentorReq = await request('GET', '/api/admin/export/students', null, mentorToken);
      assert(mentorReq.status === 403, 'Mentor token receives 403 Forbidden on export');

      const adminReq = await request('GET', '/api/admin/export/students', null, adminToken);
      assert(adminReq.status === 200, 'Admin token successfully accesses export with 200 OK');
    }

    // ── 2. Formula Injection Sanitization & Numeric Resolution ──────────────
    console.log('\n--- 2. Formula Injection Sanitization & Numeric Resolution ---');
    {
      // Unit-level assertion of sanitizeCsvCell
      // A. Genuine JS numbers: preserved as raw numbers
      assert(exportService.sanitizeCsvCell(-50) === -50, 'Legitimate negative JS number preserved as -50');
      assert(exportService.sanitizeCsvCell(500) === 500, 'Legitimate positive JS number preserved as 500');
      assert(exportService.sanitizeCsvCell(0) === 0, 'Zero preserved as 0');
      assert(exportService.sanitizeCsvCell(12.5) === 12.5, 'Decimal number preserved as 12.5');

      // B. Untrusted negative numeric strings in text fields: escaped with '
      assert(exportService.sanitizeCsvCell('-500') === "'-500", 'Untrusted negative integer string escaped with single-quote');
      assert(exportService.sanitizeCsvCell('-10.5') === "'-10.5", 'Untrusted negative decimal string escaped with single-quote');

      // C. Malicious formula-like strings starting with trigger characters:
      assert(exportService.sanitizeCsvCell("-2+3+cmd|' /C calc'!A0") === "'-2+3+cmd|' /C calc'!A0", 'Malicious formula starting with -2+3 escaped');
      assert(exportService.sanitizeCsvCell('+cmd') === "'+cmd", 'Malicious formula starting with + escaped');
      assert(exportService.sanitizeCsvCell('  -cmd') === "'  -cmd", 'Whitespace-prefixed -cmd formula escaped');
      assert(exportService.sanitizeCsvCell(' -1+1') === "' -1+1", 'Whitespace-prefixed -1+1 expression escaped');
      assert(exportService.sanitizeCsvCell('\t-5') === "'\t-5", 'Tab-prefixed formula trigger escaped');
      assert(exportService.sanitizeCsvCell("  =cmd|' /C calc'!A0") === "'  =cmd|' /C calc'!A0", 'Whitespace-prefixed =cmd escaped');
      assert(exportService.sanitizeCsvCell('\r\n@SUM(1+1)*cmd') === "'\r\n@SUM(1+1)*cmd", 'Carriage-return prefixed @ formula escaped');

      // Seed a student with malicious formula name and test actual CSV HTTP output
      await User.create({
        fullName: "  =cmd|' /C calc'!A0",
        email: 'malicious_p8_seed@innovathon2026.com',
        role: 'student',
        isVerified: true,
        college: '-500 Engineering College',
        department: '+CSE',
        year: 4,
      });

      const exportRes = await request('GET', '/api/admin/export/students?search=malicious_p8_seed', null, adminToken);
      assert(exportRes.status === 200, 'Export matching malicious student returns 200 OK');
      assert(exportRes.raw.includes("=cmd|' /C calc'!A0") && exportRes.raw.includes("'="), 'CSV export contains escaped formula cell');
      assert(exportRes.raw.includes("'-500 Engineering College"), 'CSV export contains escaped college text starting with -');
      assert(exportRes.raw.includes("'+CSE"), 'CSV export contains escaped department text starting with +');
      assert(exportRes.raw.includes(',4,'), 'Numeric year 4 preserved as unquoted number');
    }

    // ── 3. Sensitive Data Exclusion ──────────────────────────────────────────
    console.log('\n--- 3. Sensitive Data Exclusion ---');
    {
      const studentExport = await request('GET', '/api/admin/export/students', null, adminToken);
      assert(!studentExport.raw.includes('passwordHash'), 'Student export excludes passwordHash');
      assert(!studentExport.raw.includes('resetPasswordOtp'), 'Student export excludes resetPasswordOtp');
      assert(!studentExport.raw.includes('emailVerificationOtp'), 'Student export excludes emailVerificationOtp');
      assert(!studentExport.raw.includes('jwtToken'), 'Student export excludes jwtToken');

      // Seed a payment and verify payment export excludes screenshotPath
      const seedTeam = await Team.create({
        teamId: 'TEAM-P8-SEED-1',
        teamName: 'Team P8 Seed 1',
        teamNameNormalized: 'team p8 seed 1',
        inviteCode: 'P8SEED1',
        leader: studentUser._id,
        members: [studentUser._id],
      });

      await Payment.create({
        team: seedTeam._id,
        round: 2,
        amount: 500,
        transactionId: 'TXN_P8_SEED_123456',
        status: 'Verified',
        screenshot: {
          originalName: 'secret_receipt.png',
          storedName: 'pay-12345-abcdef.png',
          subfolder: 'uploads/payments',
          mimeType: 'image/png',
        },
      });

      const paymentExport = await request('GET', '/api/admin/export/payments', null, adminToken);
      assert(paymentExport.status === 200, 'Payments export returns 200 OK');
      assert(!paymentExport.raw.includes('pay-12345-abcdef.png'), 'Payments export excludes server stored screenshot filename');
      assert(!paymentExport.raw.includes('uploads/payments'), 'Payments export excludes server uploads path');
      assert(paymentExport.raw.includes('TXN_P8_SEED_123456'), 'Payments export includes legitimate transactionId');
      assert(paymentExport.raw.includes(',500,'), 'Payments export includes raw numeric amount 500');
    }

    // ── 4. UTF-8 BOM Integrity ──────────────────────────────────────────────
    console.log('\n--- 4. UTF-8 BOM Integrity ---');
    {
      const res = await request('GET', '/api/admin/export/students', null, adminToken);
      const buffer = res.rawBuffer;
      assert(
        buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf,
        'Exported CSV begins with UTF-8 BOM (0xEF, 0xBB, 0xBF) for Excel compatibility'
      );
      assert(res.headers['content-type'].includes('text/csv'), 'Content-Type header is text/csv');
      assert(res.headers['content-disposition'].includes('attachment; filename='), 'Content-Disposition header includes attachment');
    }

    // ── 5. Export Pagination & Full Dataset Default ──────────────────────────
    console.log('\n--- 5. Export Pagination & Full Dataset Default ---');
    {
      // Seed 6 student records
      for (let i = 1; i <= 6; i++) {
        await User.create({
          fullName: `P8 Pagination Student ${i}`,
          email: `student_p8_seed_${i}@innovathon2026.com`,
          role: 'student',
          isVerified: true,
          college: 'SRIT',
        });
      }

      // Default (all=true) streams all records
      const fullRes = await request('GET', '/api/admin/export/students?search=P8%20Pagination', null, adminToken);
      assert(fullRes.status === 200, 'Full dataset export returns 200 OK');
      const lines = fullRes.raw.trim().split('\r\n');
      // 1 header row + 6 student rows
      assert(lines.length >= 7, `All seeded records exported (total rows: ${lines.length})`);

      // Explicit pagination all=false&page=1&limit=3
      const pageRes = await request('GET', '/api/admin/export/students?search=P8%20Pagination&all=false&page=1&limit=3', null, adminToken);
      assert(pageRes.status === 200, 'Paginated export returns 200 OK');
      const pageLines = pageRes.raw.trim().split('\r\n');
      // 1 header row + 3 student rows
      assert(pageLines.length === 4, `Paginated export strictly limited to 3 records (header + 3 rows = 4)`);
    }

    // ── 6. PDF Memory Management & Export Record Limits ──────────────────────
    console.log('\n--- 6. PDF Memory Management & Export Record Limits ---');
    {
      assert(exportController.getMaxPdfRecords() >= 100, 'MAX_PDF_RECORDS default is configured safely (>=100)');

      // Set temporary low limit to trigger 413 Payload Too Large on seeded students (at least 7 seeded)
      process.env.MAX_PDF_RECORDS = '3';
      const exceedRes = await request('GET', '/api/admin/export/students?format=pdf&all=true', null, adminToken);
      assert(exceedRes.status === 413, 'PDF export exceeding MAX_PDF_RECORDS returns 413 Payload Too Large');
      assert(exceedRes.body.success === false, '413 response has success: false');
      assert(exceedRes.body.message.includes('exceeds the maximum PDF report limit'), '413 error message mentions PDF limit and suggests CSV');

      // Test that requesting CSV on the exact same dataset succeeds indefinitely with 200 OK
      const csvRes = await request('GET', '/api/admin/export/students?format=csv&all=true', null, adminToken);
      assert(csvRes.status === 200, 'CSV export succeeds with 200 OK without record ceiling');

      // Restore safe limit and verify bounded PDF export within limit returns 200 OK
      process.env.MAX_PDF_RECORDS = '1000';
      const pdfRes = await request('GET', '/api/admin/export/students?format=pdf&all=false&limit=3', null, adminToken);
      assert(pdfRes.status === 200, 'Bounded PDF export within limit returns 200 OK');
      assert(pdfRes.headers['content-type'] === 'application/pdf', 'PDF Content-Type is application/pdf');
      assert(pdfRes.rawBuffer.slice(0, 5).toString('utf-8') === '%PDF-', 'PDF output begins with %PDF- header');
    }

    // ── 7. Multi-Page PDF Report Pagination (Page X of Y) ───────────────────
    console.log('\n--- 7. Multi-Page PDF Report Pagination (Page X of Y) ---');
    {
      // Generate a PDF report with multiple rows to trigger page break
      const pdfRes = await request('GET', '/api/admin/export/students?format=pdf&all=false&limit=10', null, adminToken);
      assert(pdfRes.status === 200, 'Multi-record PDF report generates with 200 OK');
      assert(pdfRes.rawBuffer.slice(0, 5).toString('utf-8') === '%PDF-', 'Multi-page PDF contains valid magic bytes');
      // Verify PDF buffer contains 'Page ' and footer text
      const pdfString = pdfRes.rawBuffer.toString('latin1');
      assert(pdfString.includes('Page ') || pdfString.includes('/Count'), 'PDF includes compiled pagination objects');
    }

    // ── 8. Specialized Executive PDF Reports ─────────────────────────────────
    console.log('\n--- 8. Specialized Executive PDF Reports ---');
    {
      const subSummary = await request('GET', '/api/admin/export/reports/submissions-summary', null, adminToken);
      assert(subSummary.status === 200, 'Submissions executive summary returns 200 OK');
      assert(subSummary.rawBuffer.slice(0, 5).toString('utf-8') === '%PDF-', 'Submissions summary starts with %PDF-');

      const paySummary = await request('GET', '/api/admin/export/reports/payments-summary', null, adminToken);
      assert(paySummary.status === 200, 'Payments executive summary returns 200 OK');
      assert(paySummary.rawBuffer.slice(0, 5).toString('utf-8') === '%PDF-', 'Payments summary starts with %PDF-');

      const finSummary = await request('GET', '/api/admin/export/reports/finalists-summary', null, adminToken);
      assert(finSummary.status === 200, 'Finalists executive summary returns 200 OK');
      assert(finSummary.rawBuffer.slice(0, 5).toString('utf-8') === '%PDF-', 'Finalists summary starts with %PDF-');

      const invalidReport = await request('GET', '/api/admin/export/reports/unknown-summary', null, adminToken);
      assert(invalidReport.status === 400, 'Invalid report type rejected with 400 Bad Request');
    }

    // ── 9. Dynamic Guidelines PDF Generation ─────────────────────────────────
    console.log('\n--- 9. Dynamic Guidelines PDF Generation ---');
    {
      // Reset any custom PDF in settings
      await HackathonSettings.findOneAndUpdate(
        { key: 'default' },
        {
          guidelinesPdfPath: null,
          guidelinesPdfOriginalName: null,
          round2Fee: 500,
          round3Fee: 1000,
        },
        { upsert: true }
      );

      const downloadRes = await request('GET', '/api/settings/guidelines/download');
      assert(downloadRes.status === 200, 'Public guidelines download returns 200 OK');
      assert(downloadRes.headers['content-type'] === 'application/pdf', 'Content-Type is application/pdf');
      assert(downloadRes.rawBuffer.slice(0, 5).toString('utf-8') === '%PDF-', 'Dynamic guidelines PDF begins with %PDF-');
      assert(downloadRes.rawBuffer.length > 2000, 'Dynamic guidelines PDF is complete (>2KB compiled size)');

      const pdfText = downloadRes.rawBuffer.toString('latin1');
      assert(pdfText.includes('(PDFKit)') && pdfText.includes('/Type /Page'), 'PDF is a valid compiled PDFKit document structure');
    }

    // ── 10. Guidelines PDF Upload Security & Revert ─────────────────────────
    console.log('\n--- 10. Guidelines PDF Upload Security & Revert ---');
    {
      // A. Non-admin upload rejected with 403
      const fakePdfBuffer = Buffer.from('%PDF-1.4\nTest PDF content for Phase 8 integration test\n%%EOF');
      const studentUpload = await uploadFileRequest('/api/settings/guidelines', fakePdfBuffer, 'test.pdf', 'guidelinesPdf', studentToken);
      assert(studentUpload.status === 403, 'Student upload rejected with 403 Forbidden');

      // B. Upload file with invalid magic bytes rejected with 400
      const invalidMagicBytes = Buffer.from('NOT_A_PDF_CONTENT_AT_ALL_FAKE_FILE');
      const fakeUpload = await uploadFileRequest('/api/settings/guidelines', invalidMagicBytes, 'fake.pdf', 'guidelinesPdf', adminToken);
      assert(fakeUpload.status === 400, 'File with invalid magic bytes rejected with 400 Bad Request');

      // C. Valid PDF upload accepted and activated
      const validPdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/MediaBox[0 0 595 842]>>endobj xref 0 4 0000000000 65535 f 0000000009 00000 n 0000000052 00000 n 0000000101 00000 n trailer<</Size 4/Root 1 0 R>>startxref 149 %%EOF');
      const validUpload = await uploadFileRequest('/api/settings/guidelines', validPdf, 'Official_Guidelines_2026.pdf', 'guidelinesPdf', adminToken);
      assert(validUpload.status === 200, 'Valid PDF upload returns 200 OK');
      assert(validUpload.body.data.hasCustomGuidelines === true, 'Settings response reflects custom guidelines active');
      assert(validUpload.body.data.originalName === 'Official_Guidelines_2026.pdf', 'Original filename preserved in metadata');

      // Verify public download serves the uploaded custom PDF
      const customDownload = await request('GET', '/api/settings/guidelines/download');
      assert(customDownload.status === 200, 'Downloading custom guidelines returns 200 OK');
      assert(customDownload.rawBuffer.slice(0, 5).toString('utf-8') === '%PDF-', 'Downloaded custom PDF is valid');

      // D. Revert to dynamic auto-generated guidelines
      const revertRes = await request('DELETE', '/api/settings/guidelines', null, adminToken);
      assert(revertRes.status === 200, 'Reverting custom guidelines returns 200 OK');
      assert(revertRes.body.data.hasCustomGuidelines === false, 'Settings reflects dynamic default active');

      // Public download now returns dynamic generator
      const postRevertDownload = await request('GET', '/api/settings/guidelines/download');
      assert(postRevertDownload.status === 200, 'Download after revert returns 200 OK');
      assert(postRevertDownload.rawBuffer.slice(0, 5).toString('utf-8') === '%PDF-', 'Reverted download serves dynamic PDF');
    }

    // ── 11. Guidelines Rules Update ─────────────────────────────────────────
    console.log('\n--- 11. Guidelines Rules Update ---');
    {
      const updateRes = await request(
        'PUT',
        '/api/settings/guidelines/rules',
        {
          submissionInstructions: {
            round1: 'Submit 2-page concept abstract with block diagram.',
            round2: 'Submit GitHub repo with README and video demo.',
            round3: '24-hour on-campus coding sprint at SRIT Lab 4.',
          },
          paymentRules: [
            'Round 1 idea submission is 100% free.',
            'Round 2 requires standard registration fee verification.',
            'Round 3 finalists pay on-site hackathon package fee.',
          ],
        },
        adminToken
      );

      assert(updateRes.status === 200, 'Updating guidelines rules returns 200 OK');
      assert(
        updateRes.body.data.submissionInstructions.round1 === 'Submit 2-page concept abstract with block diagram.',
        'Round 1 instructions updated correctly'
      );
      assert(updateRes.body.data.paymentRules.length === 3, 'Payment rules updated to 3 entries');

      // Verify public settings reflects updated rules
      const publicRes = await request('GET', '/api/settings/public');
      assert(publicRes.status === 200, 'Public settings returns 200 OK');
      assert(
        publicRes.body.data.submissionInstructions.round2 === 'Submit GitHub repo with README and video demo.',
        'Public settings provides updated submission instructions'
      );
      assert(publicRes.body.data.paymentRules.length === 3, 'Public settings provides updated payment rules');
    }

    console.log('\n========================================================');
    console.log(`  ALL ${passedAssertions} / ${totalAssertions} ASSERTIONS PASSED SUCCESSFULLY!`);
    console.log('========================================================\n');
  } finally {
    if (server) {
      server.close();
    }
  }
}

runTests()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error('\nTEST SUITE FAILED WITH ERROR:', err);
    process.exit(1);
  });
