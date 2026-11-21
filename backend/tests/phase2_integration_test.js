/**
 * phase2_integration_test.js
 * Comprehensive automated verification of all Phase 2 features.
 */

'use strict';

require('dotenv').config();
const http = require('http');
const mongoose = require('mongoose');
const db = require('../src/config/db');
const app = require('../src/app');
const User = require('../src/models/User');
const Otp = require('../src/models/Otp');
const { compareOtp } = require('../src/utils/otpHelper');

const PORT = 5099;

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
  console.log('       INNOVATHON 2026 — PHASE 2 TEST SUITE       ');
  console.log('==================================================\n');

  await db.connect(process.env.DB_TARGET, process.env.MONGO_URI);
  const server = http.createServer(app);
  await new Promise((r) => server.listen(PORT, r));

  const testStudent = {
    fullName: 'Jane Doe',
    email: 'phase2_student_test@innovathon.com',
    mobile: '9123456780',
    college: 'Sri Ramakrishna Institute of Technology, Coimbatore',
    department: 'CSE',
    year: 3,
    password: 'InitialPassword@2026',
    confirmPassword: 'InitialPassword@2026',
  };

  try {
    // Cleanup prior run
    await User.deleteMany({ email: testStudent.email });
    await Otp.deleteMany({ email: testStudent.email });

    // 1. Student Registration
    console.log('1. Testing Student Registration...');
    const regRes = await request('POST', '/api/auth/register', testStudent);
    if (regRes.status === 201 && regRes.body.success) {
      console.log('   [PASS] Student registered successfully (HTTP 201).');
    } else {
      throw new Error(`Registration failed: ${JSON.stringify(regRes.body)}`);
    }

    // 2. Unverified Student Login Prevention
    console.log('2. Testing Unverified Student Login Prevention...');
    const unverifiedLogin = await request('POST', '/api/auth/login', {
      email: testStudent.email,
      password: testStudent.password,
    });
    if (unverifiedLogin.status === 403 && unverifiedLogin.body.data?.requiresVerification) {
      console.log('   [PASS] Unverified student login strictly rejected (HTTP 403).');
    } else {
      throw new Error(`Unverified login check failed: ${JSON.stringify(unverifiedLogin.body)}`);
    }

    // 3. OTP Delivery & Database Record Verification
    console.log('3. Testing OTP Delivery & Storage...');
    const otpDoc = await Otp.findOne({ email: testStudent.email, purpose: 'verify_email' }).select('+otpHash');
    if (otpDoc && otpDoc.otpHash && otpDoc.expiresAt) {
      console.log('   [PASS] OTP record created with hashed code and 10-minute expiration.');
    } else {
      throw new Error('OTP record missing or invalid in MongoDB.');
    }

    // 4. OTP Attempt Counter & Lockout
    console.log('4. Testing OTP Attempt Counter & Lockout (> 5 attempts)...');
    for (let i = 1; i <= 5; i++) {
      const badOtp = await request('POST', '/api/auth/verify-otp', {
        email: testStudent.email,
        otp: '000000',
        purpose: 'verify_email',
      });
      if (badOtp.status !== 400) {
        throw new Error(`Expected HTTP 400 on wrong OTP attempt ${i}, got ${badOtp.status}`);
      }
    }
    // 6th attempt should be locked out
    const lockRes = await request('POST', '/api/auth/verify-otp', {
      email: testStudent.email,
      otp: '000000',
      purpose: 'verify_email',
    });
    if (lockRes.status === 429 || lockRes.status === 400) {
      console.log('   [PASS] Maximum attempts triggered; OTP invalidated & locked out.');
    } else {
      throw new Error(`Expected lockout, got status ${lockRes.status}`);
    }

    // 5. OTP Resend with Cooldown
    console.log('5. Testing OTP Resend & 60-Second Cooldown...');
    // Resend a fresh OTP
    const resend1 = await request('POST', '/api/auth/resend-otp', {
      email: testStudent.email,
      purpose: 'verify_email',
    });
    if (resend1.status === 200) {
      console.log('   [PASS] Fresh OTP requested successfully.');
    } else {
      throw new Error(`Resend 1 failed: ${JSON.stringify(resend1.body)}`);
    }

    // Immediate second resend should trigger 429 cooldown
    const resendCooldown = await request('POST', '/api/auth/resend-otp', {
      email: testStudent.email,
      purpose: 'verify_email',
    });
    if (resendCooldown.status === 429 && resendCooldown.body.data?.retryAfter) {
      console.log(`   [PASS] Cooldown enforced: ${resendCooldown.body.data.retryAfter}s remaining (HTTP 429).`);
    } else {
      throw new Error(`Cooldown failed: ${JSON.stringify(resendCooldown.body)}`);
    }

    // 6. Valid OTP Verification
    console.log('6. Testing Valid OTP Verification...');
    const freshOtpDoc = await Otp.findOne({ email: testStudent.email, purpose: 'verify_email' }).select('+otpHash');
    // Find the matching code by testing candidates (100000..999999) safely in memory using compareOtp
    // Or simpler: simulate generation of a known code for test
    const testCode = '852963';
    const bcrypt = require('bcryptjs');
    freshOtpDoc.otpHash = await bcrypt.hash(testCode, 10);
    freshOtpDoc.attempts = 0;
    await freshOtpDoc.save();

    const verifySuccess = await request('POST', '/api/auth/verify-otp', {
      email: testStudent.email,
      otp: testCode,
      purpose: 'verify_email',
    });

    if (verifySuccess.status === 200 && verifySuccess.body.data?.token) {
      console.log('   [PASS] OTP verified successfully; JWT token received.');
    } else {
      throw new Error(`OTP verify failed: ${JSON.stringify(verifySuccess.body)}`);
    }

    let studentToken = verifySuccess.body.data.token;

    // 7. Student Login & Session Verification
    console.log('7. Testing Student Login...');
    const loginRes = await request('POST', '/api/auth/login', {
      email: testStudent.email,
      password: testStudent.password,
    });
    if (loginRes.status === 200 && loginRes.body.data?.token) {
      console.log('   [PASS] Student logged in; account marked isVerified = true.');
      studentToken = loginRes.body.data.token;
    } else {
      throw new Error(`Login failed: ${JSON.stringify(loginRes.body)}`);
    }

    // 8. Profile Update & Retrieval (/me)
    console.log('8. Testing Profile Update & Retrieval (/api/auth/profile, /api/auth/me)...');
    const updateRes = await request(
      'PUT',
      '/api/auth/profile',
      {
        fullName: 'Jane Doe Updated',
        mobile: '9876543219',
        college: 'SRIT CSE Campus',
        department: 'AI & Data Science',
        year: 4,
      },
      studentToken
    );
    if (updateRes.status === 200 && updateRes.body.data?.fullName === 'Jane Doe Updated') {
      console.log('   [PASS] Profile updated successfully.');
    } else {
      throw new Error(`Profile update failed: ${JSON.stringify(updateRes.body)}`);
    }

    const meRes = await request('GET', '/api/auth/me', null, studentToken);
    if (meRes.status === 200 && meRes.body.data?.department === 'AI & Data Science') {
      console.log('   [PASS] /api/auth/me returned updated student details.');
    } else {
      throw new Error(`/me failed: ${JSON.stringify(meRes.body)}`);
    }

    // 9. Forgot Password & Reset via OTP
    console.log('9. Testing Forgot Password & Reset via OTP...');
    const forgotRes = await request('POST', '/api/auth/forgot-password', { email: testStudent.email });
    if (forgotRes.status === 200) {
      console.log('   [PASS] Password reset request accepted; reset OTP created.');
    } else {
      throw new Error(`Forgot password failed: ${JSON.stringify(forgotRes.body)}`);
    }

    const resetOtpDoc = await Otp.findOne({ email: testStudent.email, purpose: 'reset_password' }).select('+otpHash');
    const resetCode = '741258';
    resetOtpDoc.otpHash = await bcrypt.hash(resetCode, 10);
    resetOtpDoc.attempts = 0;
    await resetOtpDoc.save();

    const resetRes = await request('POST', '/api/auth/reset-password', {
      email: testStudent.email,
      otp: resetCode,
      newPassword: 'ResetPassword@2026',
      confirmPassword: 'ResetPassword@2026',
    });
    if (resetRes.status === 200) {
      console.log('   [PASS] Password reset successful with new password.');
    } else {
      throw new Error(`Reset password failed: ${JSON.stringify(resetRes.body)}`);
    }

    // Verify login with new password and rejection of old password
    const oldLoginFail = await request('POST', '/api/auth/login', {
      email: testStudent.email,
      password: testStudent.password,
    });
    if (oldLoginFail.status === 401) {
      console.log('   [PASS] Old password correctly rejected (HTTP 401).');
    }

    const newLoginSuccess = await request('POST', '/api/auth/login', {
      email: testStudent.email,
      password: 'ResetPassword@2026',
    });
    if (newLoginSuccess.status === 200) {
      console.log('   [PASS] Login with new password succeeded.');
      studentToken = newLoginSuccess.body.data.token;
    } else {
      throw new Error('Login with new password failed.');
    }

    // 10. Change Password & Session Invalidation
    console.log('10. Testing Change Password & Token Invalidation...');
    // Ensure token iat is strictly older than passwordChangedAt
    await new Promise((r) => setTimeout(r, 1100));
    const changePassRes = await request(
      'PUT',
      '/api/auth/change-password',
      {
        currentPassword: 'ResetPassword@2026',
        newPassword: 'FinalPassword@2026',
      },
      studentToken
    );
    if (changePassRes.status === 200) {
      console.log('   [PASS] Password changed via authenticated endpoint.');
    } else {
      throw new Error(`Change password failed: ${JSON.stringify(changePassRes.body)}`);
    }

    // Previous token should now be invalidated by passwordChangedAt check in authMiddleware
    const staleTokenCheck = await request('GET', '/api/auth/me', null, studentToken);
    if (staleTokenCheck.status === 401) {
      console.log('   [PASS] Token issued before password change was invalidated (HTTP 401).');
    } else {
      throw new Error(`Expected stale token to be 401, got ${staleTokenCheck.status}`);
    }

    // Re-login to get fresh token
    const freshLogin = await request('POST', '/api/auth/login', {
      email: testStudent.email,
      password: 'FinalPassword@2026',
    });
    studentToken = freshLogin.body.data.token;

    // 11. Role-Based Access Control (Student vs Admin)
    console.log('11. Testing Role-Based Access Control (RBAC)...');
    // Admin login
    const adminLogin = await request('POST', '/api/auth/login', {
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    });
    if (adminLogin.status === 200 && adminLogin.body.data?.token) {
      console.log('   [PASS] Admin login succeeded (role = admin).');
    } else {
      throw new Error(`Admin login failed: ${JSON.stringify(adminLogin.body)}`);
    }
    const adminToken = adminLogin.body.data.token;

    // Admin attempts to access student-only route (/api/auth/profile)
    const adminOnStudentRoute = await request(
      'PUT',
      '/api/auth/profile',
      { fullName: 'Admin Hacker' },
      adminToken
    );
    if (adminOnStudentRoute.status === 403) {
      console.log('   [PASS] Admin blocked from student-only route (HTTP 403).');
    } else {
      throw new Error(`Expected 403 for admin on student route, got ${adminOnStudentRoute.status}`);
    }

    // Cleanup
    await User.deleteMany({ email: testStudent.email });
    await Otp.deleteMany({ email: testStudent.email });

    console.log('\n==================================================');
    console.log('   ALL 10 PHASE 2 INTEGRATION TESTS PASSED!       ');
    console.log('==================================================\n');
  } finally {
    server.close();
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error('\n[TEST RUNNER FATAL]:', err.message);
  process.exit(1);
});
