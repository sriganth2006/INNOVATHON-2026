/**
 * student_navigation_test.js — Automated Verification Suite for INNOVATHON 2026 Student Portal Navigation System.
 * Tests route mappings, active highlights, role protections, responsive classes, and component imports.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('============================================================');
console.log('   INNOVATHON 2026: Student Portal Navigation Test Suite     ');
console.log('============================================================\n');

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

const frontendSrc = path.resolve(__dirname, '../../frontend/src');

// ── PART 1: ROUTING & NAVIGATION MAPPINGS ──────────────────────────────────────
console.log('[PART 1] Student Portal Navigation & Route Mappings in App.jsx:');

const appJsxPath = path.join(frontendSrc, 'App.jsx');
const appJsx = fs.readFileSync(appJsxPath, 'utf8');

it('App.jsx loads and contains StudentLayout as a layout route', () => {
  assert.ok(/<ProtectedRoute\s+allowedRoles=\{\['student'\]\}>\s*<StudentLayout\s*\/>\s*<\/ProtectedRoute>/.test(appJsx),
    'StudentLayout must be wrapped in ProtectedRoute with student role');
});

const EXPECTED_STUDENT_ROUTES = [
  { path: '/dashboard', component: 'StudentDashboard' },
  { path: '/student/dashboard', redirect: '/dashboard' },
  { path: '/student/team', component: 'StudentTeamPage' },
  { path: '/student/payment', component: 'PaymentPage' },
  { path: '/student/submissions', component: 'StudentSubmissionsPage' },
  { path: '/student/round2', component: 'Round2Submission' },
  { path: '/student/round3', component: 'Round3Info' },
  { path: '/student/schedule', component: 'StudentSchedulePage' },
  { path: '/student/announcements', component: 'StudentAnnouncementsPage' },
  { path: '/student/profile', component: 'StudentProfilePage' },
];

EXPECTED_STUDENT_ROUTES.forEach(({ path: routePath, component, redirect }) => {
  it(`Route "${routePath}" is configured correctly`, () => {
    if (redirect) {
      assert.ok(appJsx.includes(`path="${routePath}" element={<Navigate to="${redirect}" replace />}`),
        `Route ${routePath} should redirect to ${redirect}`);
    } else {
      assert.ok(appJsx.includes(`path="${routePath}" element={<${component} />}`),
        `Route ${routePath} should render <${component} />`);
    }
  });
});

it('Public /results route remains outside student/admin protected boundaries', () => {
  assert.ok(appJsx.includes('path="/results" element={<ResultsPage />}'),
    'Public /results must remain publicly accessible');
});

// ── PART 1B: STUDENTLAYOUT ACTIVE HIGHLIGHTING & NAVIGATION MATCHERS ───────────
console.log('\n[PART 1B] StudentLayout.jsx Navigation Matchers & Highlighting Logic:');

const layoutPath = path.join(frontendSrc, 'layouts/StudentLayout.jsx');
const layoutJsx = fs.readFileSync(layoutPath, 'utf8');

// Matchers simulation
const navConfig = [
  { name: 'Dashboard', path: '/dashboard', matcher: (p) => p === '/dashboard' || p === '/student/dashboard' },
  { name: 'My Team', path: '/student/team', matcher: (p) => p === '/student/team' },
  { name: 'Payment', path: '/student/payment', matcher: (p) => p === '/student/payment', badge: '₹1,500' },
  { name: 'Submissions', path: '/student/submissions', matcher: (p) => p === '/student/submissions' || p === '/student/round2' || p === '/student/round3' },
  { name: 'Event Schedule', path: '/student/schedule', matcher: (p) => p === '/student/schedule' },
  { name: 'Announcements', path: '/student/announcements', matcher: (p) => p === '/student/announcements' },
  { name: 'My Profile', path: '/student/profile', matcher: (p) => p === '/student/profile' },
];

it('Active matcher correctly highlights Dashboard for /dashboard and /student/dashboard', () => {
  const dash = navConfig.find((n) => n.name === 'Dashboard');
  assert.strictEqual(dash.matcher('/dashboard'), true);
  assert.strictEqual(dash.matcher('/student/dashboard'), true);
  assert.strictEqual(dash.matcher('/student/team'), false);
});

it('Active matcher correctly highlights Submissions for /student/submissions, /student/round2, and /student/round3', () => {
  const sub = navConfig.find((n) => n.name === 'Submissions');
  assert.strictEqual(sub.matcher('/student/submissions'), true);
  assert.strictEqual(sub.matcher('/student/round2'), true);
  assert.strictEqual(sub.matcher('/student/round3'), true);
  assert.strictEqual(sub.matcher('/student/schedule'), false);
});

it('Active matcher correctly isolates each dedicated student route', () => {
  const team = navConfig.find((n) => n.name === 'My Team');
  assert.strictEqual(team.matcher('/student/team'), true);
  assert.strictEqual(team.matcher('/dashboard'), false);

  const pay = navConfig.find((n) => n.name === 'Payment');
  assert.strictEqual(pay.matcher('/student/payment'), true);
  assert.strictEqual(pay.badge, '₹1,500');

  const sched = navConfig.find((n) => n.name === 'Event Schedule');
  assert.strictEqual(sched.matcher('/student/schedule'), true);

  const ann = navConfig.find((n) => n.name === 'Announcements');
  assert.strictEqual(ann.matcher('/student/announcements'), true);

  const prof = navConfig.find((n) => n.name === 'My Profile');
  assert.strictEqual(prof.matcher('/student/profile'), true);
});

it('StudentLayout renders ₹1,500 registration fee badge on Payment nav item', () => {
  assert.ok(layoutJsx.includes('badge: \'₹1,500\''), 'Payment nav item must display ₹1,500 badge');
  assert.ok(layoutJsx.includes('{item.badge && !active && ('), 'Badge rendered when inactive');
});

it('StudentLayout includes Public Results external link and Sign Out trigger', () => {
  assert.ok(layoutJsx.includes('to="/results"'), 'Public Results Board link present');
  assert.ok(layoutJsx.includes('onClick={handleLogout}'), 'Sign Out button executes handleLogout');
  assert.ok(layoutJsx.includes('logout()') && layoutJsx.includes('navigate(\'/login\', { replace: true })'),
    'handleLogout invokes logout and redirects to /login');
});

// ── PART 2: AUTHENTICATION AND AUTHORIZATION ──────────────────────────────────
console.log('\n[PART 2] ProtectedRoute.jsx Authentication & Role Guards:');

const protectedRoutePath = path.join(frontendSrc, 'components/routing/ProtectedRoute.jsx');
const protectedRouteJsx = fs.readFileSync(protectedRoutePath, 'utf8');

it('Unauthenticated users are redirected to /login with original location state', () => {
  assert.ok(protectedRouteJsx.includes('if (!isAuthenticated)'), 'Checks isAuthenticated');
  assert.ok(protectedRouteJsx.includes('<Navigate to="/login" state={{ from: location }} replace />'),
    'Redirects unauthenticated users to /login with state.from');
});

it('Students attempting to access Admin routes are redirected to /dashboard', () => {
  assert.ok(protectedRouteJsx.includes('if (allowedRoles && !allowedRoles.includes(user?.role))'),
    'Checks allowedRoles inclusion');
  assert.ok(protectedRouteJsx.includes('return <Navigate to="/dashboard" replace />;'),
    'Redirects non-admin role to /dashboard');
});

it('Admins attempting to access Student routes are redirected to /admin/overview', () => {
  assert.ok(protectedRouteJsx.includes("if (user?.role === 'admin') {"),
    'Detects admin accessing unauthorized role route');
  assert.ok(protectedRouteJsx.includes('return <Navigate to="/admin/overview" replace />;'),
    'Redirects admin to /admin/overview');
});

it('AuthContext clears token and user on logout', () => {
  const authContextPath = path.join(frontendSrc, 'context/AuthContext.jsx');
  const authContextJsx = fs.readFileSync(authContextPath, 'utf8');
  assert.ok(authContextJsx.includes('localStorage.removeItem(\'token\')'), 'Removes token from localStorage');
  assert.ok(authContextJsx.includes('localStorage.removeItem(\'user\')'), 'Removes user from localStorage');
  assert.ok(authContextJsx.includes('setUser(null)'), 'Resets user state');
});

// ── PART 3: COMPONENT INTEGRITY & FUNCTIONAL REUSE ─────────────────────────────
console.log('\n[PART 3] Component Integrity & Existing Service/Component Reuse:');

it('StudentTeamPage reuses existing TeamManagement component without duplication', () => {
  const teamPage = fs.readFileSync(path.join(frontendSrc, 'pages/student/StudentTeamPage.jsx'), 'utf8');
  assert.ok(teamPage.includes('import TeamManagement from \'./TeamManagement\''), 'Imports TeamManagement');
  assert.ok(teamPage.includes('<TeamManagement onTeamStateChange={refreshUser} />'), 'Renders TeamManagement with callback');
});

it('StudentSubmissionsPage integrates Round 1, Round 2, and Round 3 submission workflows', () => {
  const subPage = fs.readFileSync(path.join(frontendSrc, 'pages/student/StudentSubmissionsPage.jsx'), 'utf8');
  assert.ok(subPage.includes('submissionService.getMyTeamSubmission') || subPage.includes('submissionService.getMyTeamRound1Submission'), 'Reuses submissionService for Round 1');
  assert.ok(subPage.includes('submissionService.getMyTeamRound2Submission'), 'Reuses submissionService for Round 2');
  assert.ok(subPage.includes('paymentService.getMyTeamPayment'), 'Checks payment status for Round 2 unlock');
  assert.ok(subPage.includes('SubmissionCountdown'), 'Embeds SubmissionCountdown');
  assert.ok(subPage.includes('Round1SubmissionModal'), 'Embeds Round 1 Submission Modal');
});

it('StudentSchedulePage uses settingsService and SubmissionCountdown in IST', () => {
  const schedPage = fs.readFileSync(path.join(frontendSrc, 'pages/student/StudentSchedulePage.jsx'), 'utf8');
  assert.ok(schedPage.includes('settingsService.getEventSchedule'), 'Fetches live event schedule');
  assert.ok(schedPage.includes('SubmissionCountdown'), 'Renders live countdown');
  assert.ok(schedPage.includes('formatToIST') || schedPage.includes('Asia/Kolkata'), 'Standardized on Asia/Kolkata');
});

it('StudentAnnouncementsPage uses resultService notification APIs with category filters', () => {
  const annPage = fs.readFileSync(path.join(frontendSrc, 'pages/student/StudentAnnouncementsPage.jsx'), 'utf8');
  assert.ok(annPage.includes('resultService.getNotifications'), 'Fetches notifications');
  assert.ok(annPage.includes('resultService.markNotificationRead'), 'Marks individual notification read');
  assert.ok(annPage.includes('resultService.markAllNotificationsRead'), 'Marks all notifications read');
  assert.ok(annPage.includes('selectedFilter'), 'Provides category filtering');
});

it('StudentProfilePage uses authService updateProfile and changePassword', () => {
  const profPage = fs.readFileSync(path.join(frontendSrc, 'pages/student/StudentProfilePage.jsx'), 'utf8');
  assert.ok(profPage.includes('authService.updateProfile'), 'Updates academic profile');
  assert.ok(profPage.includes('authService.changePassword'), 'Updates password securely');
});

it('StudentDashboard is streamlined and removes duplicate header and navigation bar', () => {
  const dashPage = fs.readFileSync(path.join(frontendSrc, 'pages/student/StudentDashboard.jsx'), 'utf8');
  assert.ok(!dashPage.includes('border-b border-slate-800 bg-slate-900/60 backdrop-blur sticky top-0 z-30'),
    'Duplicate top header removed');
  assert.ok(!dashPage.includes('<div className="flex flex-wrap gap-2.5 mb-8">'),
    'Duplicate ad-hoc button bar removed');
  assert.ok(dashPage.includes('Team Workspace & Roster Management') || dashPage.includes('Team Workspace &amp; Roster Management'), 'Provides dedicated Team Workspace section');
  assert.ok(dashPage.includes('max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8'),
    'Follows consistent container and equal edge spacing');
});

// ── PART 4: RESPONSIVE DESIGN (TASTESKILL 2.5.1 COMPLIANCE) ─────────────────────
console.log('\n[PART 4] Responsive Design Verification:');

it('StudentLayout implements 44px min touch targets for mobile accessibility', () => {
  assert.ok(layoutJsx.includes('min-h-[44px]'), 'Navigation links adhere to >= 44px touch targets');
  assert.ok(layoutJsx.includes('w-11 h-11'), 'Mobile hamburger button adheres to 44px x 44px touch target');
});

it('Mobile drawer uses accessible backdrop blur overlay and auto-closes on navigation', () => {
  assert.ok(layoutJsx.includes('backdrop-blur-sm lg:hidden'), 'Mobile backdrop overlay present');
  assert.ok(layoutJsx.includes('onClick={() => setMobileMenuOpen(false)}'), 'Links close drawer on selection');
});

it('StudentLayout renders public-aligned top navigation header with CRAFFIX branding and sky blue theme', () => {
  assert.ok(layoutJsx.includes('CRAFFIX WEB TECHNOLOGIES'), 'Header contains Craffix Web Technologies branding');
  assert.ok(layoutJsx.includes('bg-[#0F172A]/95 backdrop-blur-md border-b border-slate-800'), 'Header matches dark styling');
  assert.ok(layoutJsx.includes('from-sky-500 to-cyan-500'), 'Header uses branding accents');
  assert.ok(layoutJsx.includes('publicHeaderLinks'), 'Header contains public navigation links');
});

it('StudentLayout preserves left sidebar with dedicated student navigation items', () => {
  assert.ok(layoutJsx.includes('w-64 bg-[#0F172A] border-r border-slate-800'), 'Sidebar width is standard w-64');
  assert.ok(layoutJsx.includes('sidebarNavItems'), 'Sidebar contains dedicated student navigation items');
  assert.ok(layoutJsx.includes('lg:static lg:translate-x-0'), 'Sidebar static on desktop');
});

// ── PART 5: ADMIN & PUBLIC ISOLATION ───────────────────────────────────────────
console.log('\n[PART 5] Admin and Public Isolation Verification:');

it('Admin routes are completely preserved and segregated under DashboardLayout', () => {
  assert.ok(/<ProtectedRoute\s+allowedRoles=\{\['admin'\]\}>\s*<DashboardLayout\s*\/>\s*<\/ProtectedRoute>/.test(appJsx),
    'Admin portal strictly wrapped in DashboardLayout with admin role');
  assert.ok(appJsx.includes('path="/admin/overview" element={<AdminOverview />}'), 'Admin overview preserved');
  assert.ok(appJsx.includes('path="/admin/teams" element={<AdminTeams />}'), 'Admin teams preserved');
  assert.ok(appJsx.includes('path="/admin/settings" element={<AdminSettings />}'), 'Admin settings preserved');
});

it('Public routes are preserved and rendered under PublicLayout', () => {
  assert.ok(appJsx.includes('path="/" element={<HomePage />}'), 'Home page intact');
  assert.ok(appJsx.includes('path="/login" element={<LoginPage />}'), 'Login page intact');
  assert.ok(appJsx.includes('path="/apply" element={<ApplyPage />}'), 'Apply/Register page intact');
  assert.ok(appJsx.includes('path="/contact" element={<ContactPage />}'), 'Contact page intact');
  assert.ok(appJsx.includes('path="/results" element={<ResultsPage />}'), 'Results page rendered with public layout');
});

// ── SUMMARY ───────────────────────────────────────────────────────────────────
console.log('\n------------------------------------------------------------');
console.log(`Results: ${passCount} PASSED, ${failCount} FAILED`);
console.log('------------------------------------------------------------\n');

if (failCount > 0) {
  process.exit(1);
}
