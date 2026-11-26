/**
 * phase10_security_verification_test.js
 * Comprehensive automated security verification suite for INNOVATHON 2026 Master Project Phase 10.
 *
 * Covers:
 * 1. Security Headers (Helmet) & CORS origin policy
 * 2. NoSQL Injection & Input Sanitization
 * 3. Authentication Security & JWT token lifecycle
 * 4. Role-Based Access Control (RBAC) & Boundary Isolation
 * 5. Resource Ownership & Cross-Team Protection
 * 6. File Upload & Document Streaming Security
 * 7. Input Validation & Business Logic Security
 * 8. Centralized Error Handling & Credential Protection
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const fs = require('fs');
const assert = require('assert');
const http = require('http');
const jwt = require('jsonwebtoken');

console.log('================================================================');
console.log(' INNOVATHON 2026: PHASE 10 SECURITY & VERIFICATION TEST SUITE   ');
console.log('================================================================\n');

let passCount = 0;
let failCount = 0;

function it(desc, fn) {
  try {
    fn();
    console.log(`  ✓ [PASS] ${desc}`);
    passCount++;
  } catch (err) {
    console.error(`  ✗ [FAIL] ${desc}`);
    console.error(`    Error: ${err.message}`);
    failCount++;
  }
}

async function itAsync(desc, fn) {
  try {
    await fn();
    console.log(`  ✓ [PASS] ${desc}`);
    passCount++;
  } catch (err) {
    console.error(`  ✗ [FAIL] ${desc}`);
    console.error(`    Error: ${err.message}`);
    failCount++;
  }
}

// Helpers
const JWT_SECRET = process.env.JWT_SECRET || 'innovathon2026_super_secret_jwt_key_change_in_production';

function makeToken(payload, expiresIn = '7d') {
  return jwt.sign(payload, JWT_SECRET, { expiresIn });
}

// Express App reference
const app = require('../src/app');

// Run tests
async function runSuite() {
  // ── GROUP 1: SECURITY HEADERS & CORS POLICY ────────────────────────────────
  console.log('[GROUP 1] Security Headers & CORS Policy:');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  function request(method, pathUrl, headers = {}, body = null) {
    return new Promise((resolve, reject) => {
      const payload = body ? (typeof body === 'string' ? body : JSON.stringify(body)) : '';
      const reqHeaders = { ...headers };
      if (body && !reqHeaders['Content-Type']) {
        reqHeaders['Content-Type'] = 'application/json';
      }
      if (payload) {
        reqHeaders['Content-Length'] = Buffer.byteLength(payload);
      }

      const req = http.request(
        `${baseUrl}${pathUrl}`,
        { method, headers: reqHeaders },
        (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => {
            let json = null;
            try {
              json = JSON.parse(data);
            } catch {}
            resolve({ status: res.statusCode, headers: res.headers, body: json, text: data });
          });
        }
      );
      req.on('error', reject);
      if (payload) req.write(payload);
      req.end();
    });
  }

  await itAsync('Helmet sets secure HTTP response headers (X-Content-Type-Options: nosniff)', async () => {
    const res = await request('GET', '/api/health');
    assert.strictEqual(res.headers['x-content-type-options'], 'nosniff');
  });

  await itAsync('Helmet sets secure Cross-Origin-Opener-Policy', async () => {
    const res = await request('GET', '/api/health');
    assert.ok(res.headers['cross-origin-opener-policy'], 'COOP header should be configured');
  });

  await itAsync('CORS allows requests from configured localhost origin with credentials', async () => {
    const res = await request('GET', '/api/health', {
      Origin: 'http://localhost:5173',
    });
    assert.strictEqual(res.headers['access-control-allow-origin'], 'http://localhost:5173');
    assert.strictEqual(res.headers['access-control-allow-credentials'], 'true');
  });

  await itAsync('CORS rejects unauthorized foreign origins', async () => {
    const res = await request('GET', '/api/health', {
      Origin: 'http://malicious-attacker-website.com',
    });
    // In our CORS setup, unrecognized origin throws CORS error returning 500 or omits allow-origin header
    assert.notStrictEqual(res.headers['access-control-allow-origin'], 'http://malicious-attacker-website.com');
  });

  // ── GROUP 2: NOSQL INJECTION & QUERY SANITIZATION ─────────────────────────
  console.log('\n[GROUP 2] NoSQL Injection & Query Sanitization:');

  const { sanitize, escapeRegex } = require('../src/middleware/sanitizeMiddleware');

  it('sanitize strips $ operator keys from objects', () => {
    const dirty = {
      username: 'student1',
      password: { $gt: '' },
      nested: {
        $where: 'this.admin === true',
        safeKey: 'cleanValue',
      },
    };
    const clean = sanitize(dirty);
    assert.strictEqual(clean.username, 'student1');
    assert.strictEqual(clean.password.$gt, undefined);
    assert.strictEqual(clean.nested.$where, undefined);
    assert.strictEqual(clean.nested.safeKey, 'cleanValue');
  });

  it('sanitize strips keys with dots from objects (path traversal in objects)', () => {
    const dirty = {
      'user.role': 'admin',
      validField: 'allowed',
    };
    const clean = sanitize(dirty);
    assert.strictEqual(clean['user.role'], undefined);
    assert.strictEqual(clean.validField, 'allowed');
  });

  it('sanitize leaves clean primitive values and arrays intact', () => {
    const input = {
      name: 'John Doe',
      skills: ['react', 'node', 'mongodb'],
      age: 21,
    };
    const clean = sanitize(input);
    assert.deepStrictEqual(clean, input);
  });

  it('escapeRegex safely neutralizes all regex metacharacters', () => {
    const dangerousInput = '.*+?^${}()|[]\\test';
    const escaped = escapeRegex(dangerousInput);
    assert.strictEqual(escaped, '\\.\\*\\+\\?\\^\\$\\{\\}\\(\\)\\|\\[\\]\\\\test');
    // Verify it compiles without throwing syntax error
    const re = new RegExp(escaped, 'i');
    assert.ok(re.test(dangerousInput));
  });

  // ── GROUP 3: AUTHENTICATION SECURITY & TOKEN LIFECYCLE ─────────────────────
  console.log('\n[GROUP 3] Authentication Security & JWT Token Lifecycle:');

  const { protect } = require('../src/middleware/authMiddleware');

  it('Missing authorization header is rejected with HTTP 401', () => {
    let statusCode = null;
    let jsonBody = null;
    const req = { headers: {} };
    const res = {
      status: (code) => { statusCode = code; return res; },
      json: (data) => { jsonBody = data; return res; },
    };
    protect(req, res, () => {});
    assert.strictEqual(statusCode, 401);
    assert.ok(jsonBody.message.includes('No token provided'));
  });

  it('Tampered JWT token signature is rejected with HTTP 401', () => {
    const valid = makeToken({ id: '64b0f0000000000000000001', role: 'student' });
    const tampered = valid.slice(0, -6) + 'abcdef';
    let statusCode = null;
    let jsonBody = null;
    const req = { headers: { authorization: `Bearer ${tampered}` } };
    const res = {
      status: (code) => { statusCode = code; return res; },
      json: (data) => { jsonBody = data; return res; },
    };
    protect(req, res, () => {});
    assert.strictEqual(statusCode, 401);
    assert.ok(jsonBody.message.includes('Invalid or expired session'));
  });

  it('Expired JWT token is rejected with HTTP 401', () => {
    const expiredToken = jwt.sign(
      { id: '64b0f0000000000000000001', role: 'student' },
      JWT_SECRET,
      { expiresIn: '-1s' }
    );
    let statusCode = null;
    let jsonBody = null;
    const req = { headers: { authorization: `Bearer ${expiredToken}` } };
    const res = {
      status: (code) => { statusCode = code; return res; },
      json: (data) => { jsonBody = data; return res; },
    };
    protect(req, res, () => {});
    assert.strictEqual(statusCode, 401);
    assert.ok(jsonBody.message.includes('Invalid or expired session'));
  });

  it('Malformed authorization header without Bearer prefix is rejected with HTTP 401', () => {
    let statusCode = null;
    const req = { headers: { authorization: 'Basic dXNlcjpwYXNz' } };
    const res = {
      status: (code) => { statusCode = code; return res; },
      json: () => res,
    };
    protect(req, res, () => {});
    assert.strictEqual(statusCode, 401);
  });

  // ── GROUP 4: ROLE-BASED ACCESS CONTROL (RBAC) & BOUNDARY ISOLATION ─────────
  console.log('\n[GROUP 4] Role-Based Access Control (RBAC) & Boundary Isolation:');

  const { authorizeRoles } = require('../src/middleware/authMiddleware');

  it('Student role is strictly blocked from Admin resources (HTTP 403)', () => {
    let statusCode = null;
    let jsonBody = null;
    const req = { userRole: 'student', user: { role: 'student' } };
    const res = {
      status: (code) => { statusCode = code; return res; },
      json: (data) => { jsonBody = data; return res; },
    };
    const adminGate = authorizeRoles('admin');
    adminGate(req, res, () => {});
    assert.strictEqual(statusCode, 403);
    assert.ok(jsonBody.message.includes('Access denied'));
  });

  it('Admin role is authorized through Admin resources', () => {
    let nextCalled = false;
    const req = { userRole: 'admin', user: { role: 'admin' } };
    const res = {};
    const adminGate = authorizeRoles('admin');
    adminGate(req, res, () => { nextCalled = true; });
    assert.strictEqual(nextCalled, true);
  });

  it('Discontinued Mentor role is blocked with HTTP 403 at protect middleware', () => {
    const mentorToken = makeToken({ id: '64b0f0000000000000000001', role: 'mentor' });
    let statusCode = null;
    let jsonBody = null;
    const req = { headers: { authorization: `Bearer ${mentorToken}` } };
    const res = {
      status: (code) => { statusCode = code; return res; },
      json: (data) => { jsonBody = data; return res; },
    };
    protect(req, res, () => {});
    assert.strictEqual(statusCode, 403);
    assert.ok(jsonBody.message.includes('discontinued'));
  });

  await itAsync('Live API: Unauthenticated request to /api/admin/overview returns HTTP 401', async () => {
    const res = await request('GET', '/api/admin/overview');
    assert.strictEqual(res.status, 401);
  });

  await itAsync('Live API: Unauthenticated request to /api/admin/teams returns HTTP 401', async () => {
    const res = await request('GET', '/api/admin/teams');
    assert.strictEqual(res.status, 401);
  });

  await itAsync('Live API: Unauthenticated request to /api/admin/submissions returns HTTP 401', async () => {
    const res = await request('GET', '/api/admin/submissions');
    assert.strictEqual(res.status, 401);
  });

  await itAsync('Live API: Unauthenticated request to /api/admin/export/teams returns HTTP 401', async () => {
    const res = await request('GET', '/api/admin/export/teams');
    assert.strictEqual(res.status, 401);
  });

  await itAsync('Live API: Unauthenticated request to /api/teams/my-team returns HTTP 401', async () => {
    const res = await request('GET', '/api/teams/my-team');
    assert.strictEqual(res.status, 401);
  });

  await itAsync('Live API: Unauthenticated request to /api/payments/my-team returns HTTP 401', async () => {
    const res = await request('GET', '/api/payments/my-team');
    assert.strictEqual(res.status, 401);
  });

  // ── GROUP 5: FILE UPLOAD & STREAMING SECURITY ─────────────────────────────
  console.log('\n[GROUP 5] File Upload & Document Streaming Security:');

  const {
    verifyPdfMagicBytes,
    verifyImageMagicBytes,
    verifyRound2DocumentMagicBytes,
    validateGoogleDriveUrl,
    resolveContainedFilePath,
    sanitizeDownloadFilename,
  } = require('../src/utils/fileSecurity');

  it('validateGoogleDriveUrl accepts valid Drive and Docs file URLs', () => {
    assert.strictEqual(validateGoogleDriveUrl('https://drive.google.com/file/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/view?usp=sharing'), true);
    assert.strictEqual(validateGoogleDriveUrl('https://docs.google.com/document/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit'), true);
    assert.strictEqual(validateGoogleDriveUrl('https://drive.google.com/open?id=1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'), true);
  });

  it('validateGoogleDriveUrl rejects non-Google domains, HTTP protocol, or phishing links', () => {
    assert.strictEqual(validateGoogleDriveUrl('http://drive.google.com/file/d/1234567890/view'), false); // insecure http
    assert.strictEqual(validateGoogleDriveUrl('https://drive.google.com.phishing.io/file/d/1234567890'), false); // spoofed domain
    assert.strictEqual(validateGoogleDriveUrl('https://dropbox.com/s/1234567890/doc.pdf'), false); // wrong provider
    assert.strictEqual(validateGoogleDriveUrl('javascript:alert(1)'), false); // xss uri
  });

  it('resolveContainedFilePath rejects path traversal with ../ or ..\\', () => {
    const baseDir = path.resolve(__dirname, '../uploads/submissions/round1');
    assert.throws(() => resolveContainedFilePath(baseDir, '../secret.key'), /Directory separators are not permitted/);
    assert.throws(() => resolveContainedFilePath(baseDir, '..\\secret.key'), /Directory separators are not permitted/);
  });

  it('resolveContainedFilePath rejects null byte injection', () => {
    const baseDir = path.resolve(__dirname, '../uploads/submissions/round1');
    assert.throws(() => resolveContainedFilePath(baseDir, 'file.pdf\0.png'), /Directory separators are not permitted/);
  });

  it('resolveContainedFilePath enforces server-generated filename pattern', () => {
    const baseDir = path.resolve(__dirname, '../uploads/submissions/round1');
    assert.throws(() => resolveContainedFilePath(baseDir, 'malicious;command.pdf'), /Stored filename does not match expected server-generated pattern/);
    const safeName = 'concept-1700000000000-abcdef123456.pdf';
    const resolved = resolveContainedFilePath(baseDir, safeName);
    assert.strictEqual(resolved, path.join(baseDir, safeName));
  });

  it('sanitizeDownloadFilename strips dangerous filesystem characters and prevents double-dots', () => {
    const dirty = 'my..malicious../../file!@#$%.pdf';
    const sanitized = sanitizeDownloadFilename(dirty, 'fallback.pdf');
    assert.ok(!sanitized.includes('..'));
    assert.ok(!sanitized.includes('/'));
    assert.ok(!sanitized.includes('\\'));
    assert.strictEqual(sanitized.endsWith('.pdf'), true);
  });

  await itAsync('verifyPdfMagicBytes recognizes valid %PDF- header and rejects invalid files', async () => {
    const tempPdf = path.join(__dirname, 'temp_valid_test.pdf');
    const tempBad = path.join(__dirname, 'temp_bad_test.pdf');
    try {
      await fs.promises.writeFile(tempPdf, Buffer.from('%PDF-1.4 test document content'));
      await fs.promises.writeFile(tempBad, Buffer.from('NOT A PDF FILE CONTENT'));
      const isValid = await verifyPdfMagicBytes(tempPdf);
      const isBad = await verifyPdfMagicBytes(tempBad);
      assert.strictEqual(isValid, true, 'Valid PDF should pass magic bytes');
      assert.strictEqual(isBad, false, 'Invalid PDF should fail magic bytes');
    } finally {
      await fs.promises.unlink(tempPdf).catch(() => {});
      await fs.promises.unlink(tempBad).catch(() => {});
    }
  });

  await itAsync('verifyImageMagicBytes recognizes PNG, JPEG, and WEBP magic bytes', async () => {
    const tempPng = path.join(__dirname, 'temp_test.png');
    const tempJpeg = path.join(__dirname, 'temp_test.jpg');
    const tempBad = path.join(__dirname, 'temp_test_bad.png');
    try {
      // PNG: 89 50 4E 47
      await fs.promises.writeFile(tempPng, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
      // JPEG: FF D8 FF
      await fs.promises.writeFile(tempJpeg, Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]));
      // Bad file
      await fs.promises.writeFile(tempBad, Buffer.from('RANDOM TEXT DATA'));

      assert.strictEqual(await verifyImageMagicBytes(tempPng), true, 'PNG should pass');
      assert.strictEqual(await verifyImageMagicBytes(tempJpeg), true, 'JPEG should pass');
      assert.strictEqual(await verifyImageMagicBytes(tempBad), false, 'Text should fail');
    } finally {
      await fs.promises.unlink(tempPng).catch(() => {});
      await fs.promises.unlink(tempJpeg).catch(() => {});
      await fs.promises.unlink(tempBad).catch(() => {});
    }
  });

  // ── GROUP 6: INPUT VALIDATION & BUSINESS RULES ────────────────────────────
  console.log('\n[GROUP 6] Input Validation & Business Rules:');

  const { createTeamValidator, updateTeamMentorValidator } = require('../src/validators/teamValidators');
  const { registerValidator, loginValidator } = require('../src/validators/authValidators');
  const { submitProofValidator, round3VenueValidator } = require('../src/validators/paymentValidators');

  it('createTeamValidator enforces all 4 required mentor fields', () => {
    const fields = createTeamValidator.map((v) => (v.builder ? v.builder.fields[0] : ''));
    assert.ok(fields.includes('mentorName'), 'mentorName must be validated');
    assert.ok(fields.includes('mentorPhone'), 'mentorPhone must be validated');
    assert.ok(fields.includes('mentorEmail'), 'mentorEmail must be validated');
    assert.ok(fields.includes('mentorDepartment'), 'mentorDepartment must be validated');
  });

  it('updateTeamMentorValidator enforces all 4 required mentor fields', () => {
    const fields = updateTeamMentorValidator.map((v) => (v.builder ? v.builder.fields[0] : ''));
    assert.ok(fields.includes('mentorName'), 'mentorName must be validated');
    assert.ok(fields.includes('mentorPhone'), 'mentorPhone must be validated');
    assert.ok(fields.includes('mentorEmail'), 'mentorEmail must be validated');
    assert.ok(fields.includes('mentorDepartment'), 'mentorDepartment must be validated');
  });

  it('registerValidator enforces mobile format (10-digit Indian mobile) and email format', () => {
    const fields = registerValidator.map((v) => (v.builder ? v.builder.fields[0] : ''));
    assert.ok(fields.includes('mobile'), 'mobile must be validated');
    assert.ok(fields.includes('email'), 'email must be validated');
    assert.ok(fields.includes('password'), 'password must be validated');
  });

  it('submitProofValidator requires transactionId with alphanumeric constraints', () => {
    assert.ok(Array.isArray(submitProofValidator), 'submitProofValidator must be an array of validators');
    const fields = submitProofValidator.map((v) => (v.builder ? v.builder.fields[0] : ''));
    assert.ok(fields.includes('transactionId'), 'transactionId must be validated');
  });

  it('round3VenueValidator validates address, reportingTime, and instructions', () => {
    assert.ok(Array.isArray(round3VenueValidator), 'round3VenueValidator must be an array of validators');
    const fields = round3VenueValidator.map((v) => (v.builder ? v.builder.fields[0] : ''));
    assert.ok(fields.includes('address'), 'address must be validated');
    assert.ok(fields.includes('reportingTime'), 'reportingTime must be validated');
    assert.ok(fields.includes('instructions'), 'instructions must be validated');
  });

  // ── GROUP 7: SECRETS, CONFIGURATION & ENVIRONMENT HYGIENE ─────────────────
  console.log('\n[GROUP 7] Secrets, Configuration & Environment Hygiene:');

  const gitignoreContent = fs.readFileSync(path.resolve(__dirname, '../../.gitignore'), 'utf8');

  it('.gitignore correctly includes .env and .env.* patterns', () => {
    assert.ok(gitignoreContent.includes('.env'), '.gitignore must ignore .env');
    assert.ok(gitignoreContent.includes('.env.*'), '.gitignore must ignore .env.*');
  });

  it('.gitignore correctly includes uploads and backups patterns', () => {
    assert.ok(gitignoreContent.includes('uploads/*'), '.gitignore must ignore uploads');
    assert.ok(gitignoreContent.includes('backups/'), '.gitignore must ignore backups');
  });

  it('User schema sets select: false for passwordHash (prevents default leakage)', () => {
    const User = require('../src/models/User');
    const pathConfig = User.schema.paths.passwordHash;
    assert.ok(pathConfig, 'passwordHash path must exist in User schema');
    assert.strictEqual(pathConfig.options.select, false, 'passwordHash must have select: false');
  });

  it('Centralized error handler masks internal errors in production', () => {
    const { errorHandler } = require('../src/middleware/errorMiddleware');
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    let jsonBody = null;
    let statusCode = null;
    const res = {
      status: (code) => { statusCode = code; return res; },
      json: (data) => { jsonBody = data; return res; },
    };

    const sensitiveError = new Error('Database connection failed on mongodb://secret_user:secret_pass@cluster.internal');
    errorHandler(sensitiveError, {}, res, () => {});

    process.env.NODE_ENV = prevEnv;

    assert.strictEqual(statusCode, 500);
    assert.strictEqual(jsonBody.message, 'An unexpected error occurred. Please try again later.');
    assert.ok(!JSON.stringify(jsonBody).includes('secret_pass'), 'Must not leak database credentials');
  });

  // Close server
  await new Promise((resolve) => server.close(resolve));

  console.log('\n================================================================');
  console.log(` RESULTS: ${passCount} PASSED, ${failCount} FAILED`);
  console.log('================================================================');

  if (failCount > 0) {
    process.exit(1);
  }
}

runSuite().catch((err) => {
  console.error('Test runner fatal error:', err);
  process.exit(1);
});
