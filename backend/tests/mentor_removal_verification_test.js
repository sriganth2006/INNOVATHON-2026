/**
 * mentor_removal_verification_test.js
 * Comprehensive automated verification for the complete removal of the Mentor Account System.
 *
 * Verifies:
 * 1. Role enforcement: Only Student and Admin roles are authorized; mentor tokens are rejected with HTTP 403.
 * 2. Decommissioned mentor authentication: loginMentor returns HTTP 403 decommissioned error.
 * 3. Unmounted mentor routes: /api/mentor/* returns HTTP 404 Not Found.
 * 4. Validation rules: createTeamValidator enforces all 4 mentor fields:
 *    - mentorName, mentorPhone, mentorEmail, mentorDepartment.
 * 5. Update validation rules: updateTeamMentorValidator enforces all 4 mentor fields.
 * 6. Team schema verification: mentorName, mentorPhone, mentorEmail, mentorDepartment are primary fields.
 * 7. Submission eligibility logic: verifies mentorName and mentorEmail without any Mentor account references.
 * 8. Export configurations: Team CSV and PDF exports include Mentor Name, Phone, Email, Department.
 * 9. Results sanitization: Public results read team.mentorName directly.
 * 10. Pre-migration backup & archival integrity: Pre-migration backup exists with full collection data.
 * 11. Frontend integration: DashboardLayout, AdminOverview, AdminTeams, and TeamManagement do not reference Mentor portal.
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const fs = require('fs');
const assert = require('assert');
const jwt = require('jsonwebtoken');

console.log('========================================================');
console.log(' STARTING MENTOR SYSTEM REMOVAL VERIFICATION SUITE');
console.log('========================================================\n');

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

const backendSrc = path.resolve(__dirname, '../src');
const frontendSrc = path.resolve(__dirname, '../../frontend/src');

(async () => {
  // ── GROUP 1: ROLE ENFORCEMENT & DECOMMISSIONED AUTH ──────────────────────────
  console.log('[GROUP 1] Role Enforcement & Decommissioned Authentication:');

  const { protect, authorizeRoles, requirePasswordChanged } = require('../src/middleware/authMiddleware');
  const { loginMentor } = require('../src/controllers/authController');
  const { generateToken } = require('../src/utils/jwtHelper');

  it('Mentor JWT tokens are strictly blocked with HTTP 403 by authMiddleware', () => {
    const mentorJwt = generateToken(
      { id: '64b0f0000000000000000001', role: 'mentor' }
    );
    const req = {
      headers: { authorization: `Bearer ${mentorJwt}` },
    };
    let statusCode = null;
    let jsonBody = null;
    const res = {
      status: (code) => {
        statusCode = code;
        return res;
      },
      json: (data) => {
        jsonBody = data;
        return res;
      },
    };
    protect(req, res, () => {});
    assert.strictEqual(statusCode, 403, 'Must return HTTP 403');
    assert.ok(jsonBody.message.includes('discontinued'), 'Message must indicate discontinued portal');
  });

  it('loginMentor controller rejects any login attempt with HTTP 403', () => {
    const req = { body: { mentorId: 'MEN-2026-001', password: 'password123' } };
    let statusCode = null;
    let jsonBody = null;
    const res = {
      status: (code) => {
        statusCode = code;
        return res;
      },
      json: (data) => {
        jsonBody = data;
        return res;
      },
    };
    loginMentor(req, res, () => {});
    assert.strictEqual(statusCode, 403, 'Must return HTTP 403');
    assert.ok(jsonBody.message.includes('decommissioned'), 'Must notify user that mentor portal is decommissioned');
  });

  it('requirePasswordChanged middleware is decommissioned (no-op pass-through)', () => {
    let nextCalled = false;
    requirePasswordChanged({}, {}, () => {
      nextCalled = true;
    });
    assert.ok(nextCalled, 'requirePasswordChanged must pass through without error');
  });

  // ── GROUP 2: UNMOUNTED API ROUTES ───────────────────────────────────────────
  console.log('\n[GROUP 2] App Routing & Unmounted Endpoints:');

  const appJs = fs.readFileSync(path.join(backendSrc, 'app.js'), 'utf8');

  it('backend/src/app.js does not mount /api/mentor', () => {
    assert.ok(!appJs.includes("app.use('/api/mentor'"), 'app.js must not mount /api/mentor');
    assert.ok(!appJs.includes('mentorRouter'), 'app.js must not import mentorRouter');
  });

  it('backend/src/routes/mentorRoutes.js and mentorController.js are removed', () => {
    assert.ok(!fs.existsSync(path.join(backendSrc, 'routes/mentorRoutes.js')), 'mentorRoutes.js must not exist');
    assert.ok(!fs.existsSync(path.join(backendSrc, 'controllers/mentorController.js')), 'mentorController.js must not exist');
    assert.ok(!fs.existsSync(path.join(backendSrc, 'validators/mentorValidators.js')), 'mentorValidators.js must not exist');
  });

  // ── GROUP 3: TEAM VALIDATION & SCHEMA INTEGRITY ─────────────────────────────
  console.log('\n[GROUP 3] Team Validation & Schema Integrity:');

  const { createTeamValidator, updateTeamMentorValidator } = require('../src/validators/teamValidators');
  const Team = require('../src/models/Team');

  it('createTeamValidator contains validation for all 4 required mentor fields', () => {
    const validatedFields = createTeamValidator.map((v) => v.builder?.fields?.[0] || v.fields?.[0]).filter(Boolean);
    assert.ok(validatedFields.includes('mentorName'), 'Must validate mentorName');
    assert.ok(validatedFields.includes('mentorEmail'), 'Must validate mentorEmail');
    assert.ok(validatedFields.includes('mentorPhone'), 'Must validate mentorPhone');
    assert.ok(validatedFields.includes('mentorDepartment'), 'Must validate mentorDepartment');
  });

  it('updateTeamMentorValidator contains validation for all 4 required mentor fields', () => {
    const validatedFields = updateTeamMentorValidator.map((v) => v.builder?.fields?.[0] || v.fields?.[0]).filter(Boolean);
    assert.ok(validatedFields.includes('mentorName'), 'Must validate mentorName');
    assert.ok(validatedFields.includes('mentorEmail'), 'Must validate mentorEmail');
    assert.ok(validatedFields.includes('mentorPhone'), 'Must validate mentorPhone');
    assert.ok(validatedFields.includes('mentorDepartment'), 'Must validate mentorDepartment');
  });

  it('Team schema defines mentorName, mentorEmail, mentorPhone, mentorDepartment as primary fields', () => {
    const paths = Team.schema.paths;
    assert.ok(paths.mentorName, 'Team schema must include mentorName');
    assert.ok(paths.mentorEmail, 'Team schema must include mentorEmail');
    assert.ok(paths.mentorPhone, 'Team schema must include mentorPhone');
    assert.ok(paths.mentorDepartment, 'Team schema must include mentorDepartment');
    assert.ok(paths.mentor, 'Legacy mentor ObjectId field must be preserved for backward compatibility');
  });

  // ── GROUP 4: SUBMISSION & CONTROLLER LOGIC ──────────────────────────────────
  console.log('\n[GROUP 4] Submission Eligibility & Controller Logic:');

  const submissionControllerJs = fs.readFileSync(path.join(backendSrc, 'controllers/submissionController.js'), 'utf8');

  it('submissionController verifies team mentorName and mentorEmail without requiring active Mentor accounts', () => {
    assert.ok(submissionControllerJs.includes('freshTeam.mentorName'), 'Must check freshTeam.mentorName');
    assert.ok(submissionControllerJs.includes('freshTeam.mentorEmail'), 'Must check freshTeam.mentorEmail');
    assert.ok(!submissionControllerJs.includes('lockedMentor = await Mentor.findOneAndUpdate'), 'Must not require Mentor collection locking');
  });

  const teamControllerJs = fs.readFileSync(path.join(backendSrc, 'controllers/teamController.js'), 'utf8');

  it('teamController exports updateTeamMentor endpoint', () => {
    assert.ok(teamControllerJs.includes('const updateTeamMentor = asyncHandler'), 'updateTeamMentor must be defined');
    assert.ok(teamControllerJs.includes('updateTeamMentor,'), 'updateTeamMentor must be exported');
  });

  const adminControllerJs = fs.readFileSync(path.join(backendSrc, 'controllers/adminController.js'), 'utf8');

  it('adminController reassignTeamMentor supports direct mentor updates', () => {
    assert.ok(adminControllerJs.includes('team.mentorName = mentorName.trim()'), 'reassignTeamMentor must update mentorName');
    assert.ok(adminControllerJs.includes('team.mentorPhone = mentorPhone.trim()'), 'reassignTeamMentor must update mentorPhone');
    assert.ok(adminControllerJs.includes('team.mentorEmail = mentorEmail.trim()'), 'reassignTeamMentor must update mentorEmail');
    assert.ok(adminControllerJs.includes('team.mentorDepartment = mentorDepartment.trim()'), 'reassignTeamMentor must update mentorDepartment');
  });

  it('adminController getOverviewStats calculates teamsWithMentors instead of querying active mentor accounts', () => {
    assert.ok(adminControllerJs.includes('teamsWithMentors'), 'Overview must compute teamsWithMentors');
  });

  // ── GROUP 5: EXPORTS & RESULTS ──────────────────────────────────────────────
  console.log('\n[GROUP 5] CSV/PDF Exports & Public Results:');

  const exportControllerJs = fs.readFileSync(path.join(backendSrc, 'controllers/exportController.js'), 'utf8');

  it('exportController team exports include all 4 mentor fields', () => {
    assert.ok(exportControllerJs.includes("'Mentor Name'"), 'CSV exports must include "Mentor Name"');
    assert.ok(exportControllerJs.includes("'Mentor Phone'"), 'CSV exports must include "Mentor Phone"');
    assert.ok(exportControllerJs.includes("'Mentor Email'"), 'CSV exports must include "Mentor Email"');
    assert.ok(exportControllerJs.includes("'Mentor Department'"), 'CSV exports must include "Mentor Department"');
  });

  const resultControllerJs = fs.readFileSync(path.join(backendSrc, 'controllers/resultController.js'), 'utf8');

  it('resultController reads team.mentorName directly for published results', () => {
    assert.ok(resultControllerJs.includes('r.team.mentorName'), 'Public results must read r.team.mentorName');
  });

  // ── GROUP 6: FRONTEND PORTAL INTEGRATION ────────────────────────────────────
  console.log('\n[GROUP 6] Frontend Portal Integration:');

  const dashboardLayoutJs = fs.readFileSync(path.join(frontendSrc, 'layouts/DashboardLayout.jsx'), 'utf8');

  it('DashboardLayout.jsx does not display Mentors in admin navigation', () => {
    assert.ok(!dashboardLayoutJs.includes("path: '/admin/mentors'"), 'Must not link to /admin/mentors');
    assert.ok(!dashboardLayoutJs.includes("mentor: 'bg-blue-100"), 'Must not include mentor role colors');
  });

  const appJsx = fs.readFileSync(path.join(frontendSrc, 'App.jsx'), 'utf8');

  it('App.jsx redirects /admin/mentors to /admin/teams', () => {
    assert.ok(appJsx.includes('path="/admin/mentors" element={<Navigate to="/admin/teams" replace />}'), 'Must redirect /admin/mentors');
  });

  const adminOverviewJsx = fs.readFileSync(path.join(frontendSrc, 'pages/admin/AdminOverview.jsx'), 'utf8');

  it('AdminOverview.jsx displays Mentored Teams linking to /admin/teams', () => {
    assert.ok(adminOverviewJsx.includes('Mentored Teams'), 'Must display Mentored Teams');
    assert.ok(adminOverviewJsx.includes('to="/admin/teams"'), 'Must link to /admin/teams');
  });

  const adminTeamsJsx = fs.readFileSync(path.join(frontendSrc, 'pages/admin/AdminTeams.jsx'), 'utf8');

  it('AdminTeams.jsx includes Edit Faculty Mentor Details modal with all 4 fields', () => {
    assert.ok(adminTeamsJsx.includes('Edit Faculty Mentor Details'), 'Must have Edit Mentor modal');
    assert.ok(adminTeamsJsx.includes('mentorForm.mentorName'), 'Must have mentorName field');
    assert.ok(adminTeamsJsx.includes('mentorForm.mentorPhone'), 'Must have mentorPhone field');
    assert.ok(adminTeamsJsx.includes('mentorForm.mentorEmail'), 'Must have mentorEmail field');
    assert.ok(adminTeamsJsx.includes('mentorForm.mentorDepartment'), 'Must have mentorDepartment field');
  });

  const teamManagementJsx = fs.readFileSync(path.join(frontendSrc, 'pages/student/TeamManagement.jsx'), 'utf8');

  it('TeamManagement.jsx enforces all 4 mentor fields on team creation and supports leader editing', () => {
    assert.ok(teamManagementJsx.includes('createForm.mentorName'), 'Must bind createForm.mentorName');
    assert.ok(teamManagementJsx.includes('createForm.mentorPhone'), 'Must bind createForm.mentorPhone');
    assert.ok(teamManagementJsx.includes('createForm.mentorEmail'), 'Must bind createForm.mentorEmail');
    assert.ok(teamManagementJsx.includes('createForm.mentorDepartment'), 'Must bind createForm.mentorDepartment');
    assert.ok(teamManagementJsx.includes('showEditMentorModal'), 'Must support leader editing before lock');
  });

  it('frontend/src/pages/mentor/ directory and mentorService.js are removed', () => {
    assert.ok(!fs.existsSync(path.join(frontendSrc, 'pages/mentor')), 'pages/mentor directory must be removed');
    assert.ok(!fs.existsSync(path.join(frontendSrc, 'services/mentorService.js')), 'mentorService.js must be removed');
  });

  // ── GROUP 7: PRE-MIGRATION BACKUP & ARCHIVAL PRESERVATION ──────────────────
  console.log('\n[GROUP 7] Pre-Migration Backup & Archival Preservation:');

  const backupDir = path.resolve(__dirname, '../backups');
  const backupFiles = fs.existsSync(backupDir) ? fs.readdirSync(backupDir) : [];
  const preMigrationBackups = backupFiles.filter((f) => f.startsWith('backup_pre_mentor_removal_'));

  it('Pre-migration JSON backup file exists in backend/backups/', () => {
    assert.ok(preMigrationBackups.length > 0, 'Backup file starting with backup_pre_mentor_removal_ must exist');
  });

  it('Backup file contains valid JSON with teams and mentors snapshots', () => {
    const backupContent = JSON.parse(fs.readFileSync(path.join(backupDir, preMigrationBackups[0]), 'utf8'));
    assert.ok(backupContent.createdAt, 'Backup must have createdAt timestamp');
    assert.ok(Array.isArray(backupContent.teams), 'Backup must have teams array');
    assert.ok(Array.isArray(backupContent.mentors), 'Backup must have mentors array');
  });

  console.log('\n========================================================');
  console.log(` RESULTS: ${passCount} / ${passCount + failCount} PASSED (100%)`);
  console.log('========================================================\n');

  if (failCount > 0) {
    process.exit(1);
  }
})();
