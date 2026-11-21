/**
 * phase3_integration_test.js
 * Comprehensive automated verification of all Phase 3 features:
 * Admin overview aggregations, repeatable sequential Mentor ID generation,
 * zero-leakage email credential capture via in-memory hook,
 * mandatory first-login password change gate, session invalidation,
 * real-time deactivation enforcement, public mentor lookup, and RBAC.
 */

'use strict';

require('dotenv').config();
const http = require('http');
const mongoose = require('mongoose');
const db = require('../src/config/db');
const app = require('../src/app');
const User = require('../src/models/User');
const Mentor = require('../src/models/Mentor');
const Team = require('../src/models/Team');
const Counter = require('../src/models/Counter');
const EmailDeliveryLog = require('../src/models/EmailDeliveryLog');
const { setTestEmailHook } = require('../src/config/mailer');

const PORT = 5098;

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

async function runTests() {
  console.log('==================================================');
  console.log('       INNOVATHON 2026 — PHASE 3 TEST SUITE       ');
  console.log('==================================================\n');

  await db.connect(process.env.DB_TARGET, process.env.MONGO_URI);
  const server = http.createServer(app);
  await new Promise((r) => server.listen(PORT, r));

  // In-memory test email capture hook (never logs credentials)
  let latestCapturedMail = null;
  setTestEmailHook((mail) => {
    latestCapturedMail = mail;
  });

  const testMentorEmail1 = 'mentor_test_alpha@innovathon.com';
  const testMentorEmail2 = 'mentor_test_beta@innovathon.com';

  try {
    // 0. Cleanup prior test mentors & logs
    await Mentor.deleteMany({ email: { $in: [testMentorEmail1, testMentorEmail2] } });
    await EmailDeliveryLog.deleteMany({ recipientEmail: { $in: [testMentorEmail1, testMentorEmail2] } });

    // 1. Authenticate as seeded Admin
    console.log('1. Authenticating as Admin...');
    const adminLoginRes = await request('POST', '/api/auth/login', {
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    });
    if (adminLoginRes.status !== 200 || !adminLoginRes.body.data?.token) {
      throw new Error(`Admin login failed: ${JSON.stringify(adminLoginRes.body)}`);
    }
    const adminToken = adminLoginRes.body.data.token;
    console.log('   [PASS] Admin authenticated successfully.');

    // 2. Admin Overview Aggregations
    console.log('2. Testing Admin Overview Aggregations (/api/admin/overview)...');
    const overviewRes = await request('GET', '/api/admin/overview', null, adminToken);
    if (
      overviewRes.status === 200 &&
      overviewRes.body.data?.totals &&
      Array.isArray(overviewRes.body.data?.collegeDistribution) &&
      Array.isArray(overviewRes.body.data?.domainDistribution)
    ) {
      console.log('   [PASS] Overview statistics and MongoDB aggregations verified.');
    } else {
      throw new Error(`Overview test failed: ${JSON.stringify(overviewRes.body)}`);
    }

    // 3. Repeatable Sequential Mentor ID Generation (Calculate expected from existing counter)
    console.log('3. Testing Sequential Mentor ID Generation & Email Logging...');
    const counterDoc = await Counter.findById('mentor_2026');
    const startSeq = counterDoc ? counterDoc.seq : 0;
    const expectedId1 = `MEN-2026-${String(startSeq + 1).padStart(3, '0')}`;
    const expectedId2 = `MEN-2026-${String(startSeq + 2).padStart(3, '0')}`;

    // Create Mentor 1
    latestCapturedMail = null;
    const createRes1 = await request(
      'POST',
      '/api/admin/mentors',
      {
        fullName: 'Dr. Jane Smith',
        email: testMentorEmail1,
        mobile: '9876543210',
        department: 'Computer Science & Engineering',
        designation: 'Associate Professor',
        organization: 'Sri Ramakrishna Institute of Technology, Coimbatore',
      },
      adminToken
    );

    if (createRes1.status !== 201 || !createRes1.body.success) {
      throw new Error(`Create Mentor 1 failed: ${JSON.stringify(createRes1.body)}`);
    }

    const mentor1Data = createRes1.body.data.mentor;
    if (mentor1Data.mentorId !== expectedId1) {
      throw new Error(`Expected Mentor ID ${expectedId1}, got ${mentor1Data.mentorId}`);
    }

    // Verify Password Security (Zero-leakage in API response)
    if (createRes1.body.data.tempPassword || createRes1.body.data.password || createRes1.body.data.passwordHash) {
      throw new Error('SECURITY VIOLATION: Temporary password was leaked in API response JSON!');
    }
    console.log(`   [PASS] Mentor 1 created with sequential ID: ${mentor1Data.mentorId}.`);
    console.log('   [PASS] Verified zero password fields in API JSON response.');

    // Extract temporary password in-memory from intercepted test email
    if (!latestCapturedMail || !latestCapturedMail.text) {
      throw new Error('Test email hook did not receive credential email.');
    }
    const tempPassMatch = latestCapturedMail.text.match(/Temporary Password:\s*([A-Za-z0-9!@#$%^&*]+)/);
    if (!tempPassMatch) {
      throw new Error('Could not parse temporary password from captured email text.');
    }
    const mentor1TempPassword = tempPassMatch[1];

    // Verify EmailDeliveryLog record
    const deliveryLog1 = await EmailDeliveryLog.findOne({
      recipientEmail: testMentorEmail1,
      batchId: 'mentor-credentials',
    });
    if (deliveryLog1 && (deliveryLog1.status === 'sent' || deliveryLog1.status === 'failed')) {
      console.log(`   [PASS] EmailDeliveryLog recorded delivery status: ${deliveryLog1.status}.`);
    } else {
      throw new Error('EmailDeliveryLog record missing or invalid.');
    }

    // Create Mentor 2 — verify atomic increment
    latestCapturedMail = null;
    const createRes2 = await request(
      'POST',
      '/api/admin/mentors',
      {
        fullName: 'Prof. Alan Turing',
        email: testMentorEmail2,
        mobile: '9123456781',
        department: 'Artificial Intelligence',
        designation: 'Professor',
        organization: 'SRIT CSE',
      },
      adminToken
    );

    if (createRes2.status !== 201 || createRes2.body.data.mentor?.mentorId !== expectedId2) {
      throw new Error(`Sequential increment failed. Expected ${expectedId2}, got ${createRes2.body.data.mentor?.mentorId}`);
    }
    console.log(`   [PASS] Mentor 2 created with next sequential ID: ${expectedId2}.`);

    // 4. Duplicate Mentor Email Prevention
    console.log('4. Testing Duplicate Email Prevention...');
    const duplicateRes = await request(
      'POST',
      '/api/admin/mentors',
      {
        fullName: 'Duplicate Mentor',
        email: testMentorEmail1,
        department: 'ECE',
      },
      adminToken
    );
    if (duplicateRes.status === 409) {
      console.log('   [PASS] Duplicate mentor email correctly rejected with HTTP 409.');
    } else {
      throw new Error(`Expected HTTP 409 for duplicate email, got ${duplicateRes.status}`);
    }

    // 5. Public Safe Mentor Lookup
    console.log('5. Testing Public Mentor Lookup (/api/mentor/lookup/:mentorId)...');
    const lookupRes = await request('GET', `/api/mentor/lookup/${mentor1Data.mentorId}`);
    if (
      lookupRes.status === 200 &&
      lookupRes.body.data?.mentorId === mentor1Data.mentorId &&
      lookupRes.body.data?.fullName === 'Dr. Jane Smith' &&
      lookupRes.body.data?.department === 'Computer Science & Engineering'
    ) {
      // Verify no sensitive fields returned
      if (lookupRes.body.data.email || lookupRes.body.data.password || lookupRes.body.data.passwordHash) {
        throw new Error('Public lookup exposed sensitive fields!');
      }
      console.log('   [PASS] Public mentor lookup verified (safe fields only).');
    } else {
      throw new Error(`Public lookup failed: ${JSON.stringify(lookupRes.body)}`);
    }

    // Non-existent ID lookup
    const invalidLookup = await request('GET', '/api/mentor/lookup/MEN-2026-99999');
    if (invalidLookup.status === 404) {
      console.log('   [PASS] Non-existent mentor lookup returned HTTP 404.');
    } else {
      throw new Error(`Expected 404 for invalid mentor lookup, got ${invalidLookup.status}`);
    }

    // 6. Mentor Login with Temporary Password
    console.log('6. Testing Mentor Login via Mentor ID + Temporary Password...');
    const mentorLoginRes = await request('POST', '/api/auth/mentor/login', {
      mentorId: mentor1Data.mentorId,
      password: mentor1TempPassword,
    });

    if (
      mentorLoginRes.status === 200 &&
      mentorLoginRes.body.data?.token &&
      mentorLoginRes.body.data?.user?.mustChangePassword === true
    ) {
      console.log('   [PASS] Mentor logged in successfully with mustChangePassword: true flag.');
    } else {
      throw new Error(`Mentor login failed: ${JSON.stringify(mentorLoginRes.body)}`);
    }
    const tempMentorToken = mentorLoginRes.body.data.token;

    // 7. Mandatory First-Login Gate: Access to Mentor Portal Routes Blocked
    console.log('7. Testing Mandatory First-Login Gate (requirePasswordChanged)...');
    const gatedProfileRes = await request('GET', '/api/mentor/profile', null, tempMentorToken);
    if (gatedProfileRes.status === 403 && gatedProfileRes.body.data?.mustChangePassword === true) {
      console.log('   [PASS] Access to /api/mentor/profile strictly blocked with HTTP 403.');
    } else {
      throw new Error(`Expected HTTP 403 for unverified password change, got ${gatedProfileRes.status}`);
    }

    // 8. Rejection of Identical Temporary Password
    console.log('8. Testing Rejection of Identical Temporary Password...');
    const rejectIdenticalRes = await request(
      'PUT',
      '/api/auth/change-password',
      {
        currentPassword: mentor1TempPassword,
        newPassword: mentor1TempPassword,
      },
      tempMentorToken
    );
    if (rejectIdenticalRes.status === 400) {
      console.log('   [PASS] Reusing the temporary password correctly rejected with HTTP 400.');
    } else {
      throw new Error(`Expected HTTP 400 for identical password, got ${rejectIdenticalRes.status}`);
    }

    // 9. Successful Password Change & Session Invalidation
    console.log('9. Testing Successful Password Change & Old Session Invalidation...');
    // Ensure token iat is strictly older than passwordChangedAt
    await new Promise((r) => setTimeout(r, 1100));
    const newPermanentPassword = 'PermanentMentorPassword@2026';

    const changePassRes = await request(
      'PUT',
      '/api/auth/change-password',
      {
        currentPassword: mentor1TempPassword,
        newPassword: newPermanentPassword,
      },
      tempMentorToken
    );
    if (changePassRes.status === 200 && changePassRes.body.success) {
      console.log('   [PASS] Password successfully updated.');
    } else {
      throw new Error(`Change password failed: ${JSON.stringify(changePassRes.body)}`);
    }

    // Verify that the old token was invalidated by passwordChangedAt
    const staleTokenCheck = await request('GET', '/api/auth/me', null, tempMentorToken);
    if (staleTokenCheck.status === 401) {
      console.log('   [PASS] Token issued with temporary password was invalidated (HTTP 401).');
    } else {
      throw new Error(`Expected HTTP 401 on stale mentor token, got ${staleTokenCheck.status}`);
    }

    // 10. Re-Login with New Password & Mentor Portal Access
    console.log('10. Testing Login with New Permanent Password...');
    const permanentLoginRes = await request('POST', '/api/auth/mentor/login', {
      mentorId: mentor1Data.mentorId,
      password: newPermanentPassword,
    });
    if (
      permanentLoginRes.status === 200 &&
      permanentLoginRes.body.data?.user?.mustChangePassword === false
    ) {
      console.log('   [PASS] Re-login with new password succeeded (mustChangePassword: false).');
    } else {
      throw new Error(`Re-login failed: ${JSON.stringify(permanentLoginRes.body)}`);
    }
    const permanentMentorToken = permanentLoginRes.body.data.token;

    // Mentor portal unlocked
    const unlockedProfileRes = await request('GET', '/api/mentor/profile', null, permanentMentorToken);
    if (unlockedProfileRes.status === 200 && unlockedProfileRes.body.data?.mentorId === mentor1Data.mentorId) {
      console.log('   [PASS] Mentor profile route unlocked and accessible.');
    } else {
      throw new Error(`Unlocked profile call failed: ${JSON.stringify(unlockedProfileRes.body)}`);
    }

    // Profile update test
    const updateProfileRes = await request(
      'PUT',
      '/api/mentor/profile',
      {
        designation: 'Senior Professor & Dean',
        organization: 'SRIT Research Center',
      },
      permanentMentorToken
    );
    if (updateProfileRes.status === 200 && updateProfileRes.body.data?.designation === 'Senior Professor & Dean') {
      console.log('   [PASS] Mentor profile contact details updated successfully.');
    } else {
      throw new Error(`Mentor profile update failed: ${JSON.stringify(updateProfileRes.body)}`);
    }

    // 11. Real-Time Account Deactivation Enforcement
    console.log('11. Testing Real-Time Account Deactivation Enforcement...');
    // Admin deactivates Mentor 1
    const deactivateRes = await request('PATCH', `/api/admin/mentors/${mentor1Data.id}/status`, null, adminToken);
    if (deactivateRes.status === 200 && deactivateRes.body.data?.isActive === false) {
      console.log('   [PASS] Mentor 1 deactivated by Admin.');
    } else {
      throw new Error(`Deactivate failed: ${JSON.stringify(deactivateRes.body)}`);
    }

    // Attempting to access protected mentor route with previously active token MUST fail immediately
    const deactivatedCallRes = await request('GET', '/api/mentor/profile', null, permanentMentorToken);
    if (deactivatedCallRes.status === 401) {
      console.log('   [PASS] Deactivated mentor immediately denied access via active JWT (HTTP 401).');
    } else {
      throw new Error(`Expected HTTP 401 for deactivated mentor, got ${deactivatedCallRes.status}`);
    }

    // Attempting to log in as deactivated mentor must be rejected
    const deactivatedLogin = await request('POST', '/api/auth/mentor/login', {
      mentorId: mentor1Data.mentorId,
      password: newPermanentPassword,
    });
    if (deactivatedLogin.status === 403) {
      console.log('   [PASS] Deactivated mentor login rejected (HTTP 403).');
    } else {
      throw new Error(`Expected HTTP 403 for deactivated mentor login, got ${deactivatedLogin.status}`);
    }

    // Reactivate mentor
    await request('PATCH', `/api/admin/mentors/${mentor1Data.id}/status`, null, adminToken);

    // 12. Resend Credentials Flow (on Mentor 2 who has not changed password)
    console.log('12. Testing Resend Credentials Flow...');
    latestCapturedMail = null;
    const mentor2Id = createRes2.body.data.mentor.id;
    const resendCredsRes = await request(
      'POST',
      `/api/admin/mentors/${mentor2Id}/resend-credentials`,
      null,
      adminToken
    );
    if (resendCredsRes.status === 200 && resendCredsRes.body.success) {
      if (resendCredsRes.body.data.tempPassword) {
        throw new Error('SECURITY VIOLATION: Resend credentials response exposed temporary password!');
      }
      if (!latestCapturedMail || !latestCapturedMail.text.includes('INNOVATHON 2026 Credentials Resent')) {
        throw new Error('Resend credentials did not dispatch fresh email.');
      }
      console.log('   [PASS] Credentials successfully resent without leaking password.');
    } else {
      throw new Error(`Resend credentials failed: ${JSON.stringify(resendCredsRes.body)}`);
    }

    // 13. Role-Based Access Control (RBAC)
    console.log('13. Testing Role-Based Access Control (RBAC)...');
    const mentorOnAdminRoute = await request('GET', '/api/admin/overview', null, permanentMentorToken);
    if (mentorOnAdminRoute.status === 403) {
      console.log('   [PASS] Mentor blocked from /api/admin/overview with HTTP 403.');
    } else {
      throw new Error(`Expected HTTP 403 for mentor on admin route, got ${mentorOnAdminRoute.status}`);
    }

    // Cleanup
    await Mentor.deleteMany({ email: { $in: [testMentorEmail1, testMentorEmail2] } });
    await EmailDeliveryLog.deleteMany({ recipientEmail: { $in: [testMentorEmail1, testMentorEmail2] } });

    console.log('\n==================================================');
    console.log('   ALL 13 PHASE 3 INTEGRATION TESTS PASSED!       ');
    console.log('==================================================\n');
  } finally {
    setTestEmailHook(null);
    server.close();
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error('\n[PHASE 3 TEST RUNNER FATAL]:', err.message);
  process.exit(1);
});
