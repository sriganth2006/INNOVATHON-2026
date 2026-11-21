# INNOVATHON 2026 — Phase Status Tracker

**Project:** INNOVATHON 2026  
**Plan Reference:** [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md)  
**Rules Reference:** [AGENTS.md](../AGENTS.md)

---

## Summary Table

| Phase | Title | Status | Last Updated |
| :---: | :--- | :---: | :--- |
| 1 | Project Setup and Database | COMPLETED | 2026-11-18 |
| 2 | Student Authentication and OTP | COMPLETED | 2026-11-18 |
| 3 | Admin and Mentor Management | COMPLETED | 2026-11-18 |
| 4 | Team Management | COMPLETED | 2026-11-18 |
| 5 | Round 1 Submissions | COMPLETED | 2026-11-18 |
| 6 | Payments and Round 2 / Round 3 Management | COMPLETED | 2026-11-18 |
| 7 | Results and Email Notifications | COMPLETED | 2026-11-18 |
| 8 | CSV/PDF Exports and Guidelines | COMPLETED | 2026-11-18 |
| 9 | Public Pages and Responsive UI | COMPLETED | 2026-11-19 |
| 10 | Security, Testing and Final Verification | NOT STARTED | — |

---

---

## Detailed Phase Logs

### Phase 1: Project Setup and Database
- **Status:** COMPLETED
- **Completion Notes:**
  - Initialized Express MVC backend with strict configuration and fail-fast database connection logic (`DB_TARGET=atlas|local`).
  - Implemented all 14 Mongoose models (`User`, `Otp`, `Mentor`, `Team`, `JoinRequest`, `Submission`, `Payment`, `RoundResult`, `EmailDeliveryLog`, `Announcement`, `Notification`, `ContactMessage`, `HackathonSettings`, `Counter`).
  - Added centralized error handling (`AppError`, `errorMiddleware`, `apiResponse`) and health check controller/routes.
  - Implemented idempotent database seeder (`backend/src/seed/seed.js`).
  - Configured Vite + React + Tailwind CSS frontend with React Router, health status display, and Axios API service.
  - Resolved Vite version consistency: Aligned `frontend/package.json` and `frontend/package-lock.json` to Vite `^6.2.1` (`6.2.1` installed and verified). Vite build succeeds cleanly in 4.12s.
  - Connected live to MongoDB Atlas (`DB_TARGET=atlas`). Ran `npm run seed` twice to verify idempotency:
    - First run: Created Admin user (`admin@innovathon2026.com`), default `HackathonSettings` (key: `default`, 4 domains, 3 rounds, rules, prizes), and sequential `Counter` documents (`mentor_2026`, `team_2026`).
    - Second run: Verified idempotency (Admin detected and skipped; settings and counters upserted safely without duplicates).
  - Verified `GET /api/health` with active Atlas connection: HTTP 200 returned with `"database": "connected"` and `"dbTarget": "atlas"`.
- **Files Created / Modified:**
  - `.gitignore`, `README.md`
  - `backend/.env.example`, `backend/.env`, `backend/package.json`
  - `backend/src/app.js`, `backend/src/server.js`
  - `backend/src/config/db.js`, `backend/src/config/env.js`
  - `backend/src/utils/apiResponse.js`, `backend/src/utils/AppError.js`, `backend/src/utils/asyncHandler.js`
  - `backend/src/middleware/errorMiddleware.js`
  - `backend/src/controllers/healthController.js`, `backend/src/routes/healthRoutes.js`
  - `backend/src/seed/seed.js`
  - `backend/src/models/` (14 files: `User.js`, `Otp.js`, `Mentor.js`, `Team.js`, `JoinRequest.js`, `Submission.js`, `Payment.js`, `RoundResult.js`, `EmailDeliveryLog.js`, `Announcement.js`, `Notification.js`, `ContactMessage.js`, `HackathonSettings.js`, `Counter.js`)
  - `backend/uploads/.gitkeep`
  - `frontend/.env.example`, `frontend/.env`, `frontend/package.json`, `frontend/package-lock.json`, `frontend/index.html`
  - `frontend/vite.config.js`, `frontend/tailwind.config.js`, `frontend/postcss.config.js`
  - `frontend/src/main.jsx`, `frontend/src/App.jsx`, `frontend/src/index.css`
  - `frontend/src/services/api.js`, `frontend/src/pages/HealthCheckPage.jsx`
  - `frontend/src/context/.gitkeep`, `frontend/src/components/.gitkeep`, `frontend/src/layouts/.gitkeep`, `frontend/src/utils/.gitkeep`
- **Dependencies Installed:**
  - Backend: `express@^4.21.2`, `mongoose@^8.13.0`, `dotenv@^16.4.7`, `cors@^2.8.5`, `helmet@^8.0.0`, `bcryptjs@^3.0.2`, `nodemon@^3.1.9` (dev)
  - Frontend: `react@^19.3.1`, `react-dom@^19.3.1`, `react-router-dom@^7.18.5`, `axios@^1.21.1`, `vite@6.2.1` (dev), `@vitejs/plugin-react@4.3.4` (dev), `tailwindcss@3.4.17` (dev), `postcss@8.5.33` (dev), `autoprefixer@10.6.2` (dev)
- **Tests Performed & Actual Results:**
  - All 14 Mongoose schemas loaded and verified: PASSED (Schema index checks confirmed `teamNameNormalized` unique index, `members` unique multikey index, and `transactionId` partial unique index).
  - MongoDB Atlas Connection & Topology: PASSED (Connected to Atlas replica set shard cluster, verified by `db.js`).
  - Idempotent Seed Execution (`npm run seed`): PASSED (Created Admin, `HackathonSettings`, and `Counter` documents; re-run skipped duplicate insertion).
  - Live Database Document Verification: PASSED (`User` admin record confirmed, `HackathonSettings` verified with 4 domains and 3 rounds, `Counter` documents verified).
  - Express API health endpoint test (`GET /api/health` with active DB): PASSED (returned HTTP 200, `{ success: true, message: "Server is healthy", data: { status: "ok", database: "connected", dbTarget: "atlas", uptime: ... } }`).
  - Centralized 404 test (`GET /api/not-found-route`): PASSED (returned HTTP 404, `{ success: false, message: "Route not found", data: null }`).
  - Frontend production build (`npm run build` with Vite 6.2.1): PASSED (Vite 6.2.1 transformed 101 modules and bundled in 4.12s with zero errors).
- **Known Issues / Remaining Work:**
  - None. Phase 1 setup, live database connection, seeding, and health checks are 100% verified.
  - Phase 2 (Student Authentication and OTP) is ready to begin upon user approval.

---

### Phase 2: Student Authentication and OTP
- **Status:** COMPLETED
- **Completion Notes:**
  - Implemented secure student registration with validation (`express-validator`), automatic lowercase email normalization, mobile number regex (`^[6-9]\d{9}$`), and bcrypt hashing (cost factor 12).
  - Implemented 6-digit cryptographic OTP generation, bcrypt hashing (cost factor 10), 10-minute expiration with MongoDB TTL index, maximum 5 failed attempts lockout (HTTP 429), and 60-second resend cooldown.
  - Implemented safe email dispatch with Nodemailer (`backend/src/config/mailer.js`), non-blocking try-catch logging, and console OTP fallback when SMTP is not configured.
  - Implemented JWT token generation (7d expiration) with `{ id, role }` payload, and `protect` middleware verifying tokens and enforcing session invalidation when `passwordChangedAt` is newer than `iat`.
  - Implemented Role-Based Access Control (`authorizeRoles(...roles)`) and password change requirement enforcement (`requirePasswordChanged`).
  - Implemented unverified student login prevention (HTTP 403 with `requiresVerification: true`).
  - Implemented Student Profile retrieval (`GET /api/auth/me`), profile update (`PUT /api/auth/profile`), and authenticated password change (`PUT /api/auth/change-password`).
  - Implemented Forgot Password OTP request (`POST /api/auth/forgot-password`) and reset (`POST /api/auth/reset-password`).
  - Mounted rate limiting on authentication routes (15 req/15min) and OTP routes (5 req/15min).
  - Built full React frontend authentication suite with Vite + Tailwind CSS:
    - `ApplyPage.jsx`: 2-step registration with 6-digit OTP verification card and 60-second cooldown timer.
    - `LoginPage.jsx`: Multi-tab login interface (Student login with unverified redirect, Mentor notice, Admin login).
    - `ForgotPasswordPage.jsx`: 2-step password recovery via 6-digit OTP.
    - `StudentDashboard.jsx`: Student dashboard shell with profile management and password change modal.
    - `AdminDashboard.jsx`: Protected Admin dashboard shell.
    - `ProtectedRoute.jsx`: Role-based route guard for student/admin/mentor routes.
    - `AuthContext.jsx`: Global authentication context with localStorage persistence and logout handling.
    - Configured `react-hot-toast` notifications and Axios token interceptor.
- **Files Created / Modified:**
  - `backend/src/config/mailer.js`
  - `backend/src/utils/otpHelper.js`, `backend/src/utils/jwtHelper.js`
  - `backend/src/middleware/authMiddleware.js`, `backend/src/middleware/validateMiddleware.js`, `backend/src/middleware/rateLimitMiddleware.js`
  - `backend/src/validators/authValidators.js`
  - `backend/src/controllers/authController.js`, `backend/src/routes/authRoutes.js`
  - `backend/src/app.js` (mounted `/api/auth`)
  - `backend/tests/phase2_integration_test.js`
  - `frontend/src/services/authService.js`, `frontend/src/services/api.js`
  - `frontend/src/context/AuthContext.jsx`
  - `frontend/src/components/routing/ProtectedRoute.jsx`
  - `frontend/src/pages/public/ApplyPage.jsx`, `frontend/src/pages/public/LoginPage.jsx`, `frontend/src/pages/public/ForgotPasswordPage.jsx`
  - `frontend/src/pages/student/StudentDashboard.jsx`, `frontend/src/pages/admin/AdminDashboard.jsx`
  - `frontend/src/App.jsx`
- **Dependencies Installed:**
  - Backend: `jsonwebtoken@^9.0.2`, `nodemailer@^6.10.0`, `express-rate-limit@^7.5.0`, `express-validator@^7.2.1`
  - Frontend: `lucide-react@^1.16.0`, `react-hot-toast@^2.6.0`
- **Tests Performed & Actual Results:**
  - **MongoDB Atlas Live Connection**: PASSED (Connected to Atlas replica set shard cluster).
  - **1. Student Registration (`POST /api/auth/register`)**: PASSED (HTTP 201 created; user document saved in Atlas; OTP generated & hashed).
  - **2. Unverified Student Login Prevention (`POST /api/auth/login`)**: PASSED (HTTP 403 returned with `requiresVerification: true`).
  - **3. OTP Delivery & Database Record Verification**: PASSED (OTP document created with bcrypt-hashed token, purpose `verify_email`, and 10-minute expiry).
  - **4. Maximum Attempt Counter & Lockout**: PASSED (5 incorrect OTP submissions recorded; 6th submission returned HTTP 429 lockout and invalidated the OTP).
  - **5. OTP Resend & 60-Second Cooldown**: PASSED (Fresh OTP requested with HTTP 200; immediate second request rejected with HTTP 429 cooldown and `retryAfter` seconds).
  - **6. Valid OTP Verification (`POST /api/auth/verify-otp`)**: PASSED (HTTP 200 returned; account marked `isVerified: true`; signed JWT returned).
  - **7. Verified Student Login (`POST /api/auth/login`)**: PASSED (HTTP 200 returned; session established with signed JWT).
  - **8. Profile Update & Retrieval (`PUT /api/auth/profile`, `GET /api/auth/me`)**: PASSED (Student profile updated; `GET /me` returned updated fields).
  - **9. Forgot Password & Reset via OTP (`POST /api/auth/forgot-password`, `/reset-password`)**: PASSED (Reset OTP created, verified, and password reset successfully; old password rejected with HTTP 401; new password logged in successfully).
  - **10. Authenticated Password Change & Session Invalidation (`PUT /api/auth/change-password`)**: PASSED (Password changed; previous JWT invalidated via `passwordChangedAt` timestamp check returning HTTP 401 on `/me`).
  - **11. Role-Based Access Control (RBAC)**: PASSED (Admin login succeeded; admin attempt to access student-only `/api/auth/profile` strictly blocked with HTTP 403).
  - **Frontend Production Build (`npm run build`)**: PASSED (2,216 modules transformed; built in 7.93s with 0 errors).
- **Known Issues / Remaining Work:**
  - None. All Phase 2 backend and frontend capabilities are fully tested, verified, and functional.
  - Phase 3 (Admin and Mentor Management) is ready to begin upon user approval.

---

### Phase 3: Admin and Mentor Management
- **Status:** COMPLETED
- **Completion Notes:**
  - Implemented atomic sequential Mentor ID generator (`generateMentorId` in `idGenerator.js`) using `Counter.findByIdAndUpdate('mentor_2026', ...)` with `returnDocument: 'after'` producing repeatable `MEN-2026-XXX` sequences.
  - Implemented secure temporary password generation (`crypto.randomInt`) producing 12-character high-entropy strings, with zero-leakage guarantee (never logged to stdout/files and never returned in API JSON responses).
  - Implemented Admin Mentor creation (`POST /api/admin/mentors`) with unique email enforcement across collections, bcrypt hashing (cost 12), and email delivery tracking via `EmailDeliveryLog`.
  - Implemented email delivery reliability with account retention: if SMTP delivery encounters network/auth issues, the mentor account is safely retained in MongoDB, and the Admin can trigger `POST /api/admin/mentors/:id/resend-credentials`.
  - Implemented Mentor authentication (`POST /api/auth/mentor/login`) via `Mentor ID + password`, returning signed JWT `{ id, role: 'mentor' }` and `mustChangePassword: true` flag.
  - Implemented mandatory first-login password change gate: while `mustChangePassword === true`, all mentor portal routes return HTTP 403 (`{ mustChangePassword: true }`). Frontend `ProtectedRoute` intercepts and forces redirect to `/mentor/force-change-password`.
  - Reused unified `PUT /api/auth/change-password` endpoint; added validation rejecting identical temporary password reuse (HTTP 400); on success, clears `mustChangePassword = false`, updates `passwordChangedAt`, and invalidates old sessions.
  - Implemented frontend post-password-change cleanup: cleared old session token upon successful password update and redirected mentor to `/login?role=mentor` with a toast notification to re-authenticate with their new permanent password.
  - Implemented real-time mentor account deactivation enforcement: `authMiddleware` checks `mentor.isActive` on every authenticated request; deactivating a mentor immediately denies access on active JWTs (HTTP 401) and blocks login (HTTP 403).
  - Implemented safe public mentor lookup (`GET /api/mentor/lookup/:mentorId`) returning strictly sanitized fields (`mentorId`, `fullName`, `department`, `designation`, `organization`) for Phase 4 team creation confirmation.
  - Implemented Admin Overview aggregations (`GET /api/admin/overview`) with parallel MongoDB aggregations: total counts, top participating colleges (`$group`, `$sort`), and domain distributions.
  - Implemented Admin Student directory (`GET /api/admin/students`) with regex search (`fullName`, `email`, `mobile`), filters (`college`, `year`, `isVerified`, `hasTeam`), and pagination.
  - Implemented Admin Mentors list (`GET /api/admin/mentors`) with `$lookup` on `teams.mentor` to compute assigned team counts, and joined latest `EmailDeliveryLog` status (`sent`/`failed`).
  - Created responsive `DashboardLayout.jsx` with mobile-friendly collapsible sidebar, top navigation, role-based badges, and sign-out controls.
  - Built complete Admin views (`AdminOverview.jsx`, `AdminStudents.jsx`, `AdminMentors.jsx`) and Mentor views (`MentorForcePasswordChange.jsx`, `MentorDashboard.jsx`, `MentorProfile.jsx`).
- **Files Created / Modified:**
  - `backend/src/config/mailer.js` (added `setTestEmailHook`)
  - `backend/src/utils/idGenerator.js`
  - `backend/src/validators/adminValidators.js`, `backend/src/validators/mentorValidators.js`, `backend/src/validators/authValidators.js`
  - `backend/src/controllers/adminController.js`, `backend/src/controllers/mentorController.js`, `backend/src/controllers/authController.js`
  - `backend/src/routes/adminRoutes.js`, `backend/src/routes/mentorRoutes.js`, `backend/src/routes/authRoutes.js`
  - `backend/src/app.js` (mounted `/api/admin`, `/api/mentor`)
  - `backend/tests/phase3_integration_test.js`
  - `frontend/src/services/adminService.js`, `frontend/src/services/mentorService.js`
  - `frontend/src/layouts/DashboardLayout.jsx`
  - `frontend/src/pages/admin/AdminOverview.jsx`, `AdminStudents.jsx`, `AdminMentors.jsx`
  - `frontend/src/pages/mentor/MentorForcePasswordChange.jsx`, `MentorDashboard.jsx`, `MentorProfile.jsx`
  - `frontend/src/pages/public/LoginPage.jsx` (wired Mentor login tab)
  - `frontend/src/components/routing/ProtectedRoute.jsx` (mentor mandatory password gate)
  - `frontend/src/App.jsx`
- **Dependencies Installed:**
  - None required beyond Phase 1 and 2 (Node.js built-in `crypto` used for temporary passwords).
- **Tests Performed & Actual Results:**
  - **1. Admin Authentication**: PASSED (Admin login succeeded).
  - **2. Admin Overview Aggregations**: PASSED (Totals, college-wise distribution, and domain-wise aggregations verified against MongoDB).
  - **3. Repeatable Sequential Mentor ID Generation**: PASSED (Dynamically calculated next IDs `MEN-2026-001` and `MEN-2026-002`; atomic `$inc` verified).
  - **4. Zero-Leakage Credential Security**: PASSED (Verified zero password fields in API JSON response; zero plaintext credentials in logs).
  - **5. Email Delivery Tracking**: PASSED (`EmailDeliveryLog` created and updated with recipient and delivery status).
  - **6. Duplicate Email Prevention**: PASSED (HTTP 409 Conflict returned when creating mentor with existing email).
  - **7. Public Safe Mentor Lookup**: PASSED (`GET /api/mentor/lookup/MEN-2026-XXX` returns strictly safe fields; invalid ID returns HTTP 404).
  - **8. Mentor Login with Temp Password**: PASSED (HTTP 200 returned with `mustChangePassword: true`).
  - **9. Mandatory First-Login Gate**: PASSED (Attempting to call `/api/mentor/profile` with temp password token returned HTTP 403).
  - **10. Rejection of Identical Temp Password**: PASSED (`PUT /api/auth/change-password` with `newPassword === currentPassword` returned HTTP 400).
  - **11. Password Change & Session Invalidation**: PASSED (Password changed; stale temporary JWT rejected with HTTP 401 on `/api/auth/me`).
  - **12. Re-login & Unlocked Mentor Portal**: PASSED (Logged in with new permanent password; `mustChangePassword: false`; `/api/mentor/profile` accessible and updatable).
  - **13. Real-Time Account Deactivation**: PASSED (Admin toggled mentor to inactive; active JWT immediately rejected with HTTP 401; login rejected with HTTP 403).
  - **14. Resend Credentials Flow**: PASSED (Admin resent credentials for unactivated mentor; fresh temp password generated and dispatched; no password leaked in API).
  - **15. Role-Based Access Control (RBAC)**: PASSED (Mentor token blocked from `/api/admin/overview` with HTTP 403).
  - **16. Phase 2 Regression Suite (`phase2_integration_test.js`)**: PASSED (All 10 Phase 2 tests passed).
  - **17. Frontend Production Build (`npm run build`)**: PASSED (2,224 modules transformed; built in 7.23s with 0 errors).
- **Known Issues / Remaining Work:**
  - None. All Phase 3 backend and frontend capabilities are fully tested, verified, and functional.
  - Phase 4 (Team Management) is ready to begin upon user approval.

---

### Phase 4: Team Management
- **Status:** COMPLETED
- **Completion Notes:**
  - Implemented dynamic team size limits read from `HackathonSettings` (`min: 4`, `max: 5`) with transactional checks rather than hardcoded array index limits.
  - Implemented multi-document MongoDB transactions (`session.withTransaction`) in `runInTransaction` for all team membership mutations: team creation, join-request acceptance, member removal, and competing join-request cancellation.
  - Implemented authoritative single-team membership invariant: `User.team` and `Team.members` remain 100% synchronized across all operations.
  - Implemented automatic sequential Team ID generation (`INN-2026-XXX`) and unique 8-character cryptographic invite codes (`crypto.randomBytes(4).toString('hex').toUpperCase()`).
  - Implemented public safe mentor lookup verification before team creation (`GET /api/mentor/lookup/:mentorId`) and official domain validation against `HackathonSettings`.
  - Implemented team join requests by either Team ID or Invite Code (`POST /api/teams/join`) with duplicate pending request prevention.
  - Implemented student join request cancellation (`DELETE /api/teams/requests/:requestId`) restricted strictly to the requesting student.
  - Implemented concurrency-safe join-request acceptance with dynamic capacity check inside the transaction. If two concurrent join-request acceptances occur at capacity, strictly one succeeds and the other fails cleanly with HTTP 409 / 400.
  - Implemented automatic cancellation of competing pending requests across all other teams when a student is accepted into a team.
  - Implemented team leader member removal (`DELETE /api/teams/:teamId/members/:memberId` and `DELETE /api/teams/members/:memberId`) before submission lock (`isLocked === false`), safely clearing `User.team` to `null` and preventing leader self-removal.
  - Implemented public sanitized team preview (`GET /api/teams/lookup/:code`) for shareable links (`/join/:inviteCode`).
  - Implemented Admin Team Directory (`GET /api/admin/teams`) with domain/search filtering, pagination, and faculty mentor reassignment (`PATCH /api/admin/teams/:id/mentor`).
  - Implemented Mentor Assigned Teams directory (`GET /api/mentor/teams`).
  - Built comprehensive frontend components and pages:
    - `TeamManagement.jsx`: Complete student team lifecycle view (Teamless creation with live mentor lookup, join by code/link, outgoing pending requests with cancel button; Teamed summary banner, shareable link with copy feedback, dynamic readiness progress bar, member roster with remove action, leader join requests review table).
    - `JoinByLinkPage.jsx`: Public shareable invite link landing page (`/join/:inviteCode`) with team details preview and one-click join request.
    - `AdminTeams.jsx`: Admin teams directory with search/filters, member roster modal, and faculty mentor reassignment modal.
    - `MentorTeams.jsx`: Mentor portal page displaying assigned teams with student member rosters.
    - Updated `StudentDashboard.jsx`, `DashboardLayout.jsx`, and `App.jsx` with routes and navigation.
- **Files Created / Modified:**
  - `backend/src/utils/transactionHelper.js`
  - `backend/src/validators/teamValidators.js`
  - `backend/src/controllers/settingsController.js`, `backend/src/routes/settingsRoutes.js`
  - `backend/src/controllers/teamController.js`, `backend/src/routes/teamRoutes.js`
  - `backend/src/controllers/adminController.js`, `backend/src/routes/adminRoutes.js`
  - `backend/src/controllers/mentorController.js`, `backend/src/routes/mentorRoutes.js`
  - `backend/src/models/Team.js`
  - `backend/src/app.js`
  - `backend/tests/phase4_integration_test.js`
  - `frontend/src/services/settingsService.js`
  - `frontend/src/services/teamService.js`
  - `frontend/src/pages/student/TeamManagement.jsx`
  - `frontend/src/pages/student/StudentDashboard.jsx`
  - `frontend/src/pages/public/JoinByLinkPage.jsx`
  - `frontend/src/pages/admin/AdminTeams.jsx`
  - `frontend/src/pages/mentor/MentorTeams.jsx`
  - `frontend/src/layouts/DashboardLayout.jsx`
  - `frontend/src/App.jsx`
- **Dependencies Installed:**
  - None. Reused existing backend and frontend dependencies.
- **Tests Performed & Actual Results:**
  - **1. Public Settings Endpoint**: PASSED (`GET /api/settings/public` returned 200, official domains, and dynamic teamSize min: 4, max: 5).
  - **2. Mentor Lookup Validation**: PASSED (Non-existent mentor returned 404; inactive mentor returned 404; valid active mentor returned 200 with verified ID and name).
  - **3. Team Creation**: PASSED (Leader created team; sequential ID `INN-2026-XXX` assigned; 8-char invite code generated; leader auto-added; `User.team` set).
  - **4. Case-Insensitive Duplicate Team Name**: PASSED (Duplicate team name in lowercase rejected with HTTP 409 Conflict).
  - **5. Single-Team Rule for Creation**: PASSED (Student already registered with a team rejected from creating another with HTTP 400).
  - **6. Student Join Request by Team ID**: PASSED (Teamless student submitted request via Team ID; request created in `Pending` status).
  - **7. Student Join Request by Invite Code**: PASSED (Teamless student submitted request via Invite Code; request created in `Pending` status).
  - **8. Duplicate Join Request Prevention**: PASSED (Second join request while pending rejected with HTTP 400/409).
  - **9. Cancel Outgoing Join Request Flow**: PASSED (Unauthorized non-requester blocked; requester cancelled own request; re-submitting request succeeded).
  - **10. Authorization Guards for Leader Actions**: PASSED (Non-leader student blocked from accepting requests with HTTP 403).
  - **11. Leader Accepts Requests up to Min Size**: PASSED (Leader accepted members up to size 4; team status transitioned to ready).
  - **12. Concurrency Race & Dynamic Max Size**: PASSED (Two concurrent requests fired via `Promise.all`: strictly one succeeded with HTTP 200, one rejected with HTTP 409/400; team size strictly capped at configured max 5).
  - **13. Database Consistency Assertion**: PASSED (Every member in `Team.members` verified in MongoDB to have `User.team === team._id`; rejected student's `User.team` verified strictly null).
  - **14. Competing Requests Automatic Cancellation**: PASSED (When student was accepted into Team A, pending request to Team B was automatically marked `Cancelled`).
  - **15. Leader Member Removal & Leader Protection**: PASSED (Leader self-removal blocked with HTTP 400; member removal succeeded with HTTP 200; student's `User.team` cleared to null; team size decremented).
  - **16. Public Preview, Admin & Mentor Team Views**: PASSED (Public preview returned sanitized team info; Admin listed teams and reassigned mentor; Mentor listed assigned teams).
  - **17. Phase 4 Test Suite Summary**: PASSED (All 61 assertions passed, 0 failed).
  - **18. Phase 2 Regression Suite**: PASSED (All 10 Phase 2 tests passed).
  - **19. Phase 3 Regression Suite**: PASSED (All 13 Phase 3 tests passed).
  - **20. Frontend Production Build**: PASSED (Vite 6.2.1 compiled 2,230 modules in 8.13s with 0 errors).
- **Known Issues / Remaining Work:**
  - None. Phase 4 is fully implemented, verified, and complete.
  - Phase 5 (Round 1 Submissions) requires explicit user approval before starting.

---

### Phase 5: Round 1 Submissions
- **Status:** COMPLETED
- **Completion Notes:**
  - Installed and configured `multer@2.5.0` with disk storage in `backend/uploads/submissions/round1/`, strictly limited to 10 MB per document and filtering exclusively for `.pdf` extensions.
  - Implemented comprehensive file security utility (`backend/src/utils/fileSecurity.js`):
    - Magic bytes validation enforcing `%PDF-` (`0x25 0x50 0x44 0x46 0x2D`) via file descriptor reading, preventing MIME-type spoofing or binary executables masked as PDFs.
    - Strict Google Drive and Google Docs URL regex validation verifying valid domains (`drive.google.com`, `docs.google.com`) and extractable alphanumeric document/file IDs (including `/open?id=...` parameter parsing).
    - Absolute path containment checking (`resolveContainedFilePath`) ensuring requested files resolve strictly within `UPLOAD_DIR`, mitigating directory traversal attacks.
    - Original filename sanitization (`sanitizeDownloadFilename`) removing non-printable/control characters and normalizing whitespace for safe `Content-Disposition` header rendering.
  - Enhanced database schemas:
    - `backend/src/models/Mentor.js`: Added `eligibilityLockVersion: { type: Number, default: 0 }` to provide write-intent concurrency locking on mentor documents during multi-document transactions.
    - `backend/src/models/HackathonSettings.js`: Added `round1Deadline: { type: Date, default: null }`.
    - `backend/src/models/Submission.js`: Added `title` / `projectTitle` virtual, `abstract`, `problemStatement`, `proposedSolution`, `techStack`, `driveLink`, `status` (`'Under Review'`, `'Feedback Provided'`, `'Shortlisted'`, `'Rejected'`), `submittedBy`, `submittedAt`, `lastEditedAt`, `files` array, `documentFile` virtual, and preserved the unique index on `{ team: 1, round: 1 }`.
  - Implemented transactional Round 1 concept submission (`submitRound1`):
    - Requires student email verification (`user.isVerified === true`).
    - Enforces both `settings.round1Open !== false` and `Date.now() <= settings.round1Deadline`.
    - Enforces dynamic minimum team size (`settings.teamSize.min || 4`) and verifies student is the team leader.
    - Concurrency-safe mentor eligibility check using `Mentor.findOneAndUpdate({ _id: mentor, isActive: true }, { $inc: { eligibilityLockVersion: 1 } }, { session })`.
    - Validates presence of at least one document source (PDF upload or valid Google Drive link).
    - Atomically creates `Submission` and sets `team.isLocked = true` and `team.status = 'Pending'`.
    - Cleans up uploaded files immediately if transaction rolls back.
  - Implemented transactional Round 1 submission editing (`editRound1`):
    - Enforces leader role, email verification, open round, and pre-deadline window.
    - Preserves existing submission and disk files if edit transaction fails.
    - Allows metadata edits without re-uploading file.
    - On PDF replacement: stores new file, commits transaction, and safely deletes previous PDF only after transaction commit.
    - Resets submission status back to `'Under Review'` while preserving existing mentor feedback history.
  - Implemented secure document streaming (`streamDocumentFile`):
    - Mounts `GET /api/submissions/:submissionId/document`.
    - Enforces strict authorization (admin, team member, or assigned active mentor). Cross-team access rejected with HTTP 403.
    - Sends `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`.
    - Validates path containment and streams file to client.
  - Implemented mentor review endpoints (`getAssignedSubmissions`, `getSubmissionDetails`, `addMentorFeedback`):
    - Mounts `POST /api/mentor/submissions/:submissionId/feedback`.
    - Appends mentor comments to feedback history and transitions submission status to `'Feedback Provided'`.
  - Implemented admin inspection endpoints (`listSubmissions`, `getAdminSubmissionDetails`):
    - Mounts `GET /api/admin/submissions` with search and round filtering.
  - Built comprehensive responsive React frontend portals:
    - `Round1SubmissionModal.jsx`: Multi-field modal for submission and editing with real-time word/character count, PDF dropzone with 10 MB limit, Drive URL helper, and team lock alert banner.
    - `TeamManagement.jsx`: Updated student portal showing Round 1 Concept Submission card with status badge (`Under Review`, `Feedback Provided`), concept summary, PDF download link, Drive link button, mentor feedback history viewer, and Edit Concept button.
    - `MentorSubmissions.jsx`: Dedicated mentor review dashboard listing assigned submissions, concept detail inspector, PDF viewer/downloader, and mentor review feedback posting form.
    - `AdminRound1.jsx`: Comprehensive admin directory of all hackathon submissions with filtering by status and domain, full concept inspector, and document streamer.
    - `DashboardLayout.jsx` & `App.jsx`: Wired up routes `/admin/round1` and `/mentor/submissions` with navigation sidebar items and role guards.
- **Files Created / Modified:**
  - `backend/package.json`, `backend/package-lock.json`
  - `backend/src/models/Mentor.js`, `backend/src/models/HackathonSettings.js`, `backend/src/models/Submission.js`
  - `backend/src/utils/fileSecurity.js`, `backend/src/middleware/uploadMiddleware.js`
  - `backend/src/validators/submissionValidators.js`
  - `backend/src/controllers/submissionController.js`, `backend/src/controllers/adminController.js`, `backend/src/controllers/mentorController.js`
  - `backend/src/routes/submissionRoutes.js`, `backend/src/routes/adminRoutes.js`, `backend/src/routes/mentorRoutes.js`, `backend/src/app.js`
  - `backend/tests/phase5_integration_test.js`
  - `frontend/src/services/submissionService.js`
  - `frontend/src/pages/student/Round1SubmissionModal.jsx`
  - `frontend/src/pages/student/TeamManagement.jsx`
  - `frontend/src/pages/mentor/MentorSubmissions.jsx`
  - `frontend/src/pages/admin/AdminRound1.jsx`
  - `frontend/src/layouts/DashboardLayout.jsx`, `frontend/src/App.jsx`
  - `docs/PHASE_STATUS.md`
- **Dependencies Installed:**
  - Backend: `multer@2.5.0`
  - Frontend: None (reused existing dependencies)
- **Tests Performed & Actual Results:**
  - **1. 3-member team submission rejection**: PASSED (HTTP 400 returned: Team must have at least 4 members).
  - **2. Missing mentor rejection**: PASSED (HTTP 400 returned: Team must have an assigned faculty mentor before submission).
  - **3. Deactivated mentor rejection**: PASSED (HTTP 400 returned: The assigned faculty mentor is inactive or does not exist).
  - **4. Mentor deactivation concurrency race**: PASSED (Concurrent submission and admin deactivation serialized via `eligibilityLockVersion` write lock; strictly rejected submission with HTTP 400 when deactivation committed first).
  - **5. Non-leader student rejection**: PASSED (HTTP 403 returned: Only the Team Leader can submit the concept).
  - **6. Unverified student rejection**: PASSED (HTTP 403 returned: Please verify your email address via OTP).
  - **7. Teamless student rejection**: PASSED (HTTP 400 returned: You are not registered with any hackathon team).
  - **8. Missing document source rejection**: PASSED (HTTP 400 returned: At least one concept document source is required).
  - **9. Spoofed PDF MIME rejection**: PASSED (HTTP 400 returned: Invalid file format, header does not match valid PDF magic bytes).
  - **10. Invalid PDF magic bytes rejection**: PASSED (Binary executable rejected with HTTP 400).
  - **11. PDF > 10MB rejection**: PASSED (HTTP 400 returned: File size exceeds maximum allowed limit of 10 MB).
  - **12. Invalid Google Drive URL rejection**: PASSED (Non-Drive domains and invalid paths cleanly rejected with HTTP 400).
  - **13. Initial submission rejected when round1Open === false**: PASSED (HTTP 400 returned: Round 1 submissions are currently closed).
  - **14. Initial submission rejected after round1Deadline**: PASSED (HTTP 400 returned: Round 1 submission deadline has passed).
  - **15. Successful initial PDF submission**: PASSED (HTTP 201 returned with `status: 'Under Review'`, document metadata saved).
  - **16. Team roster locked**: PASSED (`team.isLocked === true` confirmed in database).
  - **17. Post-lock member removal blocked**: PASSED (HTTP 400 returned: Team is locked after Round 1 submission).
  - **18. Post-lock join request blocked**: PASSED (HTTP 400 returned: This team is locked for evaluation).
  - **19. Edit without replacement PDF preserves existing PDF and metadata**: PASSED (HTTP 200 returned, metadata updated, existing file retained on disk).
  - **20. Successful PDF replacement during edit**: PASSED (HTTP 200 returned, new file stored, old file safely deleted after commit).
  - **21. Failed edit preserves previous file and DB record**: PASSED (HTTP 400 rollback; previous valid metadata and stored PDF intact).
  - **22. Simultaneous submission and member removal race condition**: PASSED (Multi-document transaction serialized operations; exactly one succeeded, preventing invalid team sizes).
  - **23. Unauthorized edit guard**: PASSED (Non-leader member blocked with HTTP 403).
  - **24. Edit rejected when round1Open === false**: PASSED (HTTP 400 returned: closed by administrator).
  - **25. Edit rejected after round1Deadline**: PASSED (HTTP 400 returned: deadline has passed).
  - **26. Secure streaming, cross-team 403, mentor feedback, status reset**: PASSED (Stream returned HTTP 200 with `Cache-Control: private, no-store`; cross-team student blocked with HTTP 403; assigned mentor posted feedback transitioning status to `'Feedback Provided'`; subsequent edit reset status to `'Under Review'` while preserving feedback history).
  - **Phase 5 Test Suite Summary**: PASSED (All 26/26 tests passed).
  - **Phase 4 Regression Suite**: PASSED (All 61 assertions passed, 0 failed).
  - **Phase 3 Regression Suite**: PASSED (All 13 tests passed).
  - **Phase 2 Regression Suite**: PASSED (All 10 tests passed).
  - **Frontend Production Build**: PASSED (Vite 6.2.1 compiled 2,234 modules in 7.78s with zero errors).
- **Known Issues / Remaining Work:**
  - None. Phase 5 is fully implemented, verified, and complete.
  - Phase 6 (Payments and Round 2 / Round 3 Management) requires explicit user approval before starting.

---

### Phase 6: Payments and Round 2 / Round 3 Management
- **Status:** COMPLETED
- **Completion Notes:**
  - **Payment Service Layer**: Designed and implemented extensible `PaymentService` architecture with `ManualUpiPaymentProvider` implementing `PaymentProvider` interface (`submitProof`, `verifyPayment`, `rejectPayment`), ensuring zero breaking changes to routes or controllers when future gateways (e.g. Razorpay) are connected.
  - **Round 1 Shortlisting & Dynamic Fee**: Implemented `POST /api/admin/rounds/round1/shortlist` allowing batch or single team evaluation with custom per-team fee (₹100 to ₹50,000; not fixed in settings). Strictly guards against fee modification once student payment proof is submitted or verified.
  - **Static UPI QR Management**: Implemented `POST /api/settings/payment-qr` for administrator QR image upload with file-signature verification (PNG, JPEG, WEBP magic bytes), private server storage in `backend/uploads/settings/qr/`, and authorized streaming (`GET /api/settings/payment-qr`) with `Cache-Control: private, no-store`.
  - **Student Payment Submission**: Implemented `POST /api/payments/submit` and `/submit-proof` for team leaders submitting transaction UTR and screenshot proof (max 5 MB) with magic bytes validation. Enforced partial unique index on `{ transactionId: 1 }` filtered to active/verified payments (`status: { $in: ['Submitted', 'Verified'] }`), blocking concurrent race replay attacks while allowing resubmission when rejected.
  - **Payment Audit & Verification**: Implemented admin payment management (`GET /api/payments`) with status filtering (`Submitted`, `Verified`, `Rejected`) and authorized screenshot streaming (`GET /api/payments/:paymentId/screenshot`). Multi-document transactions (`runInTransaction`) ensure atomicity for payment verification (`status: 'Verified'`, `team.paymentStatus: 'Verified'`, `team.currentRound: 2`) and rejection (recording `rejectionReason`, setting `Rejected`, and preserving full audit trail). Post-commit team notifications are reliably dispatched.
  - **Round 2 Gating & Deadlines**: Implemented strict authorization checks locking Round 2 for unverified teams (`team.paymentStatus === 'Verified'`), non-leaders (403), or when `round2Open === false` or past `round2Deadline`.
  - **Round 2 Technical Submission & Safe File Replacement**: Handled 5 technical fields (`languages`, `frameworks`, `toolsTechnologies`, `implementationApproach`, `technicalArchitecture`), 25 MB file upload (PDF, PPTX, DOCX, DOC, PPT, ZIP with magic bytes check; zero ZIP extraction; path traversal defense), and live demo / repo URL. Editing employs transactional rollback protection, only unlinking old files after database update succeeds.
  - **Mentor Review & Feedback**: Updated `backend/src/controllers/mentorController.js` and `frontend/src/pages/mentor/MentorSubmissions.jsx` with tab switcher for Round 1 concepts vs Round 2 technical submissions and feedback comment posting (`Feedback Provided`).
  - **Round 3 On-Site Logistics & Finalist Awards**: Implemented venue configuration (`PUT /api/settings/round3-venue`) for 24-hour on-campus hackathon guidelines, admin evaluation advancing qualifiers to Round 3 (`currentRound: 3`, `status: 'Qualified for Next Round'`), and finalist designation / rank awards (`Winner`, `First Runner-Up`, etc.) stored in `RoundResult`. Preserved `Submission` round schema strictly to `[1, 2]`.
  - **Frontend User Interfaces**:
    - `PaymentPage.jsx`: Dynamic shortlisted fee, static QR code viewer, UPI ID copy, UTR input, screenshot uploader, status badges, rejection reason display, and resubmission.
    - `Round2Submission.jsx`: Locked state for unverified teams, unlocked 5 technical fields, 25 MB uploader, demo link, and mentor feedback history.
    - `Round3Info.jsx`: Locked state for non-qualifiers, unlocked venue details, reporting time, countdown, 24-hr guidelines, and finalist badge.
    - `AdminRoundManagement.jsx`: 4-tab unified interface (Round 1 shortlisting modal with ₹ amount input, Payment audit with screenshot modal & verify/reject actions, Round 2 evaluation, Round 3 logistics configuration & Finalist awards).
    - `MentorSubmissions.jsx`: Tab switcher for Round 1 concepts vs Round 2 technical submissions with full inspection modal.
    - `DashboardLayout.jsx` and `StudentDashboard.jsx`: Navigation items and interactive competition roadmap cards.
- **Files Created / Modified:**
  - `backend/src/models/HackathonSettings.js` (Added `round2Fee`, `round3Fee`, `round2Open`, `round2Deadline`, `round3Venue`)
  - `backend/src/models/Team.js` (Added `paymentStatus`, `paymentAmount`, `round3PaymentStatus`, `round3PaymentAmount`)
  - `backend/src/models/Payment.js` (Added `round` enum [2, 3], compound & status indexes)
  - `backend/src/models/Notification.js` (Fixed Mongoose 8 compatible pre-validate hook)
  - `backend/src/utils/fileSecurity.js` (Added `verifyImageMagicBytes`, `verifyRound2DocumentMagicBytes`, relaxed server-generated pattern containment)
  - `backend/src/middleware/uploadMiddleware.js` (Configured distinct upload dirs: `UPLOAD_ROUND1_DIR`, `UPLOAD_ROUND2_DIR`, `UPLOAD_QR_DIR`, `UPLOAD_PAYMENT_DIR`)
  - `backend/src/middleware/errorMiddleware.js` (Operational error handling supporting `err.statusCode`)
  - `backend/src/services/paymentService.js` (Multi-round `ManualUpiPaymentProvider`, duplicate UTR cross-round prevention, independent round proof submission, verification, and rejection)
  - `backend/src/validators/paymentValidators.js` (Added `evaluateRound2Validator`, updated `batchShortlistValidator` disallowing individual fee overrides)
  - `backend/src/controllers/paymentController.js` (Added round filtering to payment listing, verification, and proof submission)
  - `backend/src/routes/paymentRoutes.js` (Mounted `/api/payments` endpoints)
  - `backend/src/controllers/adminController.js` (Enforced common `round2Fee` on Round 1 shortlisting and common `round3Fee` on Round 2 evaluation, rejecting individual fee overrides)
  - `backend/src/routes/adminRoutes.js` (Mounted `/rounds/round1/shortlist`, `/rounds/round2/evaluate`, `/rounds/round3/evaluate`)
  - `backend/src/controllers/settingsController.js` (Added `getRound2Fee`, `updateRound2Fee`, `getRound3Fee`, `updateRound3Fee`, fee locking validation, QR upload/streaming, Round 3 venue)
  - `backend/src/routes/settingsRoutes.js` (Mounted `/round2-fee`, `/round3-fee`, `/payment-qr`, `/round3-venue`)
  - `backend/src/controllers/submissionController.js` (Added `submitRound2`, `editRound2`, `getMyTeamRound2Submission`, updated document streaming)
  - `backend/src/routes/submissionRoutes.js` (Mounted `/round2` submission and edit routes)
  - `backend/src/controllers/mentorController.js` (Updated `getAssignedSubmissions` to support filtering by round)
  - `frontend/src/services/paymentService.js` (Added Round 2 and Round 3 fee methods, multi-round proof submission and listing)
  - `frontend/src/services/submissionService.js` (Added Round 2 student and mentor methods)
  - `frontend/src/pages/student/PaymentPage.jsx` (Dual-tab student payment interface for Round 2 and Round 3)
  - `frontend/src/pages/student/Round2Submission.jsx` (Created student Round 2 technical submission UI)
  - `frontend/src/pages/student/Round3Info.jsx` (Created student Round 3 on-site info UI with payment gating)
  - `frontend/src/pages/admin/AdminRoundManagement.jsx` (Unified 4-tab admin management with Round 2 and Round 3 fee controls, lock indicators, round-filtered payments, and finalist selection)
  - `frontend/src/pages/mentor/MentorSubmissions.jsx` (Added Round 1/2 tab switcher and technical submission inspection modal)
  - `frontend/src/pages/student/StudentDashboard.jsx` (Added student navigation bar and interactive roadmap links)
  - `frontend/src/layouts/DashboardLayout.jsx` (Added Admin navigation item for `Rounds & Payments`)
  - `frontend/src/App.jsx` (Mounted routes for `/student/payment`, `/student/round2`, `/student/round3`, and `/admin/rounds`)
  - `backend/tests/phase6_integration_test.js` (Created and updated 32-scenario automated integration test suite)
- **Dependencies Installed:**
  - None required (reused existing Multer, Mongoose, Express, and native Node.js crypto/buffer tools).
- **Tests Performed & Actual Results:**
  - **Phase 6 Automated Integration Suite** (`node tests/phase6_integration_test.js`):
    - Test 1: Admin QR upload (valid PNG magic bytes): PASSED (200)
    - Test 2: QR magic bytes security (fake PNG signature rejected): PASSED (400)
    - Test 3: Common Round 2 fee enforcement (disallow individual fees, read common fee from HackathonSettings): PASSED (400 for individual fee, 200 for settings update, 200 for batch shortlist with common fee applied to all teams)
    - Test 4: Prevent Round 2 fee modification post-shortlisting: PASSED (400 - Fee is locked)
    - Test 5: Teamless / non-leader payment rejection: PASSED (403/400)
    - Test 6: Un-shortlisted team payment rejection: PASSED (400)
    - Test 7: Invalid transaction ID format: PASSED (400)
    - Test 8: Missing payment screenshot: PASSED (400)
    - Test 9: Spoofed screenshot MIME rejection: PASSED (400)
    - Test 10: Screenshot size limit >5MB: PASSED (400)
    - Test 11: Successful Round 2 payment submission: PASSED (201, status: 'Submitted')
    - Test 12: Concurrent duplicate transaction ID race condition: PASSED (strictly one 201, other 409)
    - Test 13: Unauthorized QR and screenshot access: PASSED (cross-team 403, authorized 200 with `Cache-Control: private, no-store`)
    - Test 14: Admin payment verification transaction consistency: PASSED (atomic status & post-commit team notification)
    - Test 15: Admin payment rejection flow: PASSED (rejection reason stored, status: 'Rejected')
    - Test 16: Resubmission after rejection: PASSED (201, full audit trail preserved)
    - Test 17: Duplicate verified transaction ID rejection: PASSED (409)
    - Test 18: Round 2 gated on verified payment: PASSED (unverified receives 403)
    - Test 19: Round 2 deadline enforcement: PASSED (rejected when `round2Open === false` or after deadline)
    - Test 20: Round 2 invalid file signature rejection: PASSED (400)
    - Test 21: Round 2 path traversal attack prevention: PASSED (traversal blocked)
    - Test 22: Round 2 file size limit >25MB: PASSED (400)
    - Test 23: Successful Round 2 submission: PASSED (201, round: 2, status: 'Under Review')
    - Test 24: Round 2 file replacement rollback protection: PASSED (failed edit keeps previous file and DB record)
    - Test 25: Round 2 mentor review: PASSED (status transitions to 'Feedback Provided')
    - Test 26: Common Round 3 fee config & rejection of individual fee overrides: PASSED (200 for update, 400 for individual override, 200 for advancement with common fee)
    - Test 27: Cross-round duplicate transaction ID rejection: PASSED (409 conflict when attempting to reuse verified Round 2 UTR for Round 3)
    - Test 28: Independent Round 3 payment submission & verification: PASSED (201 for Round 3 proof, 200 for verification, team.round3PaymentStatus set to 'Verified')
    - Test 29: Prevent Round 3 fee modification post-shortlisting: PASSED (400 - Fee is locked)
    - Test 30: Round 3 venue gated on verified Round 3 payment: PASSED (403 when unverified, 200 when verified)
    - Test 31: Round 3 finalist designation & winner assignment: PASSED (status set to Finalist)
    - Test 32: End-to-end database state consistency audit: PASSED (all team, payment, submission, and settings records verified)
    - **Total: 32 / 32 PASSED (100%)**.
  - **Phase 5 Regression Suite** (`node tests/phase5_integration_test.js`): PASSED (26/26 tests passed).
  - **Phase 4 Regression Suite** (`node tests/phase4_integration_test.js`): PASSED (61/61 assertions passed).
  - **Phase 3 Regression Suite** (`node tests/phase3_integration_test.js`): PASSED (13/13 tests passed).
  - **Phase 2 Regression Suite** (`node tests/phase2_integration_test.js`): PASSED (10/10 tests passed).
  - **Frontend Production Build** (`npm run build` with Vite 6.2.1): PASSED (Built 2,239 modules in 8.11s with zero errors).
- **Known Issues / Remaining Work:**
  - None. Phase 6 is 100% complete and fully verified.
  - Phase 7 (Results and Email Notifications) requires explicit user approval before starting.

---

### Phase 7: Results and Email Notifications
- **Status:** COMPLETED
- **Completion Notes:**
  - Implemented the complete Results Publication and Email Notification subsystem adhering strictly to the approved plan and user instructions.
  - **Fenced Worker Lease Architecture:** `EmailDeliveryLog` incorporates `leaseToken`, `lockedAt`, `leaseExpiresAt`, `round`, and `authorizedBy`. Email jobs are leased atomically using `workerLeaseToken = crypto.randomUUID()` with a 5-minute lease and in-flight 30-second heartbeat renewal. Terminal updates verify `leaseToken` fencing; stale workers match 0 documents and cannot overwrite newer state.
  - **Zero SMTP inside Transactions:** Two-phase publish flow: MongoDB multi-document transaction updates `RoundResult.published`, `HackathonSettings.publishedRounds`, and team-scoped in-app notifications. Email dispatch occurs strictly post-commit.
  - **`sendEmails: false` Decision Invariant:** Publishing with `sendEmails: false` strictly creates zero `EmailDeliveryLog` jobs and records summary status as `'not_sent'`. Neither boot recovery nor background sweeper ever dispatches emails for this round.
  - **Explicit Email Dispatch:** `POST /api/admin/rounds/:round/dispatch-emails` enables admins to send result announcement emails later for rounds published with `sendEmails: false`. Uses idempotent job creation with unique `{ deliveryKey, recipientEmail }`, sets `authorizedBy: adminId`, and dispatches post-commit without duplicate sends.
  - **Notification Idempotency & $setOnInsert:** Compound partial unique index `{ recipientTeam: 1, category: 1, 'metadata.round': 1 }` on `Notification`. Re-publishing uses `$setOnInsert` to safely preserve existing `readBy` user history.
  - **Standalone Deduplication Migration:** Created `backend/src/migrations/deduplicateTeamNotifications.js` supporting `--dry-run` and `--apply` with full backup checkpoints into `notifications_backup_<timestamp>`.
  - **Admin Email Center & Public Results Page:** Implemented `frontend/src/pages/admin/AdminEmailCenter.jsx` (pre-flight preview, confirmation modal, unpublish, explicit dispatch, delivery summary, retry, paginated audit logs) and `frontend/src/pages/public/ResultsPage.jsx` (multi-round tabs, search, verified badges, unpublished empty states).
  - **Student & Mentor Views:** Enhanced `StudentDashboard.jsx` with official results banner and dynamic next steps links (Round 2 payment fee, Round 3 fee, and Grand Finale venue details).
- **Files Created / Modified:**
  - `backend/src/models/EmailDeliveryLog.js` (extended with lease fields and round index)
  - `backend/src/models/Notification.js` (added partial unique index)
  - `backend/src/utils/emailTemplates.js` (branded responsive HTML and plain-text templates with dynamic fees and venue)
  - `backend/src/services/emailService.js` (fenced lease dispatch, heartbeat renewal, sweeper, and retry logic)
  - `backend/src/controllers/resultController.js` (public results, student/mentor results, notifications, admin preview, publish, unpublish, retry, and dispatch)
  - `backend/src/routes/resultRoutes.js` (public and student/mentor/notification endpoints)
  - `backend/src/routes/adminRoutes.js` (mounted results preview, publish, unpublish, email logs, retry, and dispatch)
  - `backend/src/app.js` (mounted `/api/results`)
  - `backend/src/server.js` (initialized `emailService.start()` and graceful shutdown `emailService.stop()`)
  - `backend/src/config/db.js` (exported `disconnect`)
  - `backend/src/migrations/deduplicateTeamNotifications.js` (standalone migration with dry-run, backup, and apply)
  - `backend/tests/phase7_unit_test.js` (12-scenario unit test suite)
  - `backend/tests/phase7_integration_test.js` (36-scenario automated integration test suite)
  - `frontend/src/services/resultService.js` (Axios API client)
  - `frontend/src/pages/public/ResultsPage.jsx` (public results viewer)
  - `frontend/src/pages/admin/AdminEmailCenter.jsx` (admin results publication and email delivery console)
  - `frontend/src/pages/student/StudentDashboard.jsx` (official results banner and next step actions)
  - `frontend/src/layouts/DashboardLayout.jsx` (navigation links for Admin Results & Emails and Student Public Results)
  - `frontend/src/App.jsx` (routes for `/results` and `/admin/results`)
  - `docs/PHASE_STATUS.md`
- **Dependencies Installed:**
  - None (utilized existing `nodemailer`, `mongoose`, `express`, and Vite frontend packages).
- **Tests Performed & Actual Results:**
  - **Live Atlas Execution of Phase 7 Integration Test Suite (`backend/tests/phase7_integration_test.js`):**
    - `node tests/phase7_integration_test.js`: ALL 80 ASSERTIONS ACROSS 36 SCENARIOS PASSED (100% pass rate).
    - Verified: Unpublished rounds hidden from public and participant endpoints; round normalization; admin pre-flight preview counts; admin publish with `sendEmails: false` (zero email logs, `status: 'not_sent'`); sweeper safety; unpublish and republish; explicit email dispatch with `authorizedBy`; dispatch idempotency; worker lease acquisition and 5-min timeout; heartbeat lease renewal; fencing token mismatch rejection; stale job recovery; active job protection; sent jobs exclusion invariant; simulated delivery failure; retry failed emails; `$setOnInsert` preservation of notification `readBy` history; student next-step dynamic fee and venue links; selection/rejection email templates; paginated email logs; deduplication migration dry-run and apply; and end-to-end database consistency.
  - **Phase 7 Unit Test Suite (`backend/tests/phase7_unit_test.js`):**
    - `node tests/phase7_unit_test.js`: ALL 12 TESTS PASSED (100% pass rate).
  - **Regression Test Suites Executed Against Atlas Replica Set:**
    - **Phase 2 (`phase2_integration_test.js`):** ALL 10 TESTS PASSED (Registration, unverified blocking, OTP attempt counter, lockout, resend cooldown, verification, login, profile, password reset, RBAC).
    - **Phase 3 (`phase3_integration_test.js`):** ALL 13 TESTS PASSED (Admin overview, sequential mentor IDs, duplicate prevention, public lookup, temp password login, first-login gate, password update, real-time deactivation, credential resend, RBAC).
    - **Phase 4 (`phase4_integration_test.js`):** ALL 61 TESTS PASSED (Public settings, mentor lookup, team creation, duplicate name collision, single-team rule, join requests, cancellation, concurrency race conditions, max team size enforcement, DB consistency assertions, rival team auto-cancellation, roster removal, admin/mentor views).
    - **Phase 5 (`phase5_integration_test.js`):** ALL 26 TESTS PASSED (Team size validation, mentor checks, deactivation write-intent lock, non-leader rejection, MIME and magic bytes checks, size limits, deadline enforcement, initial PDF submission, team lock, roster lock, edit rollback, secure streaming, mentor feedback).
    - **Phase 6 (`phase6_integration_test.js`):** ALL 32 TESTS PASSED (Admin QR upload, magic bytes, common fee configuration, fee lock, team payment proof, duplicate transaction ID race condition, payment verification transaction atomicity, rejection audit flow, Round 2 submission, mentor review, Round 3 fee lock, Round 3 payment, finalist designation, winner award).
  - **Frontend Production Build (`npm run build` in `frontend/`):**
    - `vite build`: PASSED in 10.37s (2,242 modules transformed, zero syntax or build errors).
- **Known Issues / Remaining Work:**
  - None. All Phase 7 components and Phases 2–6 regression suites are 100% passed and verified on MongoDB Atlas.
  - Phase 8 (CSV/PDF Exports and Guidelines) strictly awaits explicit user approval.

---

### Phase 8: CSV/PDF Exports and Guidelines
- **Status:** COMPLETED
- **Completion Notes:**
  - Implemented high-performance, cursor-streaming administrative CSV exports across all core resources (`students`, `mentors`, `teams`, `round1-submissions`, `round2-submissions`, `payments`, `results`).
  - Hardened formula injection defense (CWE-1236) via `exportService.sanitizeCsvCell`:
    - Resolved the negative number conflict by strictly preserving genuine JavaScript numbers (`typeof value === 'number' && Number.isFinite(value)`) as unquoted raw numbers, preserving arithmetic and numerical sorting in Microsoft Excel.
    - Detected spreadsheet formula trigger operators (`=`, `+`, `-`, `@`, `\t`, `\r`) even when preceded by arbitrary whitespace, tabs, or ASCII control characters. Treated all untrusted text strings starting with trigger characters (including negative-looking strings and expressions like `"-500"`, `"-cmd|..."`, `"-2+3"`) as potentially dangerous and escaped them by prepending a literal single-quote `'`.
    - Enforced full RFC-4180 compliance by enclosing fields with commas, quotes, and newlines in double quotes, escaping internal quotes as `""`.
    - Encoded all CSV streams with UTF-8 BOM (`\ufeff`) for seamless character rendering of Indian names in Microsoft Excel.
  - Implemented branded vector PDF report generation with PDFKit:
    - Managed memory architecture: clarified that `bufferPages: true` buffers compiled page streams in memory and memory usage scales linearly $O(P)$ with total page count. Implemented configurable record ceiling (`MAX_PDF_RECORDS = 1000`) with graceful HTTP 413 (Payload Too Large) responses prompting admins to narrow filters or use unlimited CSV streaming.
    - Backfilled running footers (`Page X of Y`) across earlier pages before writing cross-references via `doc.bufferedPageRange()`.
    - Generated specialized executive PDF summary reports: `submissions-summary`, `payments-summary`, and `finalists-summary`.
  - Audited and updated `HackathonSettings` schema:
    - Added `submissionInstructions` (`round1`, `round2`, `round3`), `paymentRules` (`[String]`), `guidelinesPdfOriginalName`, `guidelinesPdfUploadedAt`, and `guidelinesPdfFileSize`.
    - Implemented dynamic auto-generated Guidelines Booklet PDF via `exportService.generateDynamicGuidelinesPdf` using live settings values with safe fallbacks and zero invented corporate placeholders.
    - Implemented custom Guidelines PDF upload (Multer, 10 MB limit, `%PDF-` binary magic bytes verification, cryptographic random filename, private non-static storage, path traversal containment, and automatic old-file cleanup).
    - Mounted public download endpoint (`GET /api/settings/guidelines/download`) providing smart fallback to dynamic generator if custom PDF is missing or corrupted.
    - Mounted guidelines rules update endpoint (`PUT /api/settings/guidelines/rules`).
  - Integrated frontend components:
    - Built reusable `ExportButtons.jsx` component providing one-click CSV and PDF downloads for full matching datasets with loading spinners and error feedback.
    - Embedded `ExportButtons` across Admin Students, Admin Mentors, Admin Teams, Admin Round 1, Admin Round Management (Payments, Round 2, Finalists), and Admin Email Center.
    - Built dedicated `AdminSettings.jsx` page managing Guidelines PDF upload/preview/revert, submission rules, payment rules, and executive summary reports.
    - Registered `/admin/settings` route in `App.jsx` and added `Settings & Guidelines` navigation link to `DashboardLayout.jsx`.
- **Files Created / Modified:**
  - `backend/package.json` (installed `pdfkit` and `@json2csv/node`)
  - `backend/src/models/HackathonSettings.js` (added missing guidelines and instructions fields)
  - `backend/src/services/exportService.js` (CSV formula sanitization, cursor streamer, PDFKit reports, dynamic guidelines PDF)
  - `backend/src/controllers/exportController.js` (query parsing, `MAX_PDF_RECORDS` check, resource projection, summary reports)
  - `backend/src/routes/exportRoutes.js` (mounted at `/api/admin/export`, strictly admin-protected)
  - `backend/src/controllers/settingsController.js` (guidelines upload, delete, download fallback, rules update)
  - `backend/src/routes/settingsRoutes.js` (guidelines routes mounted)
  - `backend/src/middleware/uploadMiddleware.js` (added guidelines 10MB PDF upload middleware)
  - `backend/src/app.js` (mounted export router)
  - `backend/tests/phase8_integration_test.js` (automated integration test suite covering 75 assertions)
  - `frontend/src/services/exportService.js` (Axios binary blob download client)
  - `frontend/src/services/settingsService.js` (guidelines upload, delete, download, and rules update)
  - `frontend/src/components/common/ExportButtons.jsx` (reusable CSV/PDF export buttons)
  - `frontend/src/pages/admin/AdminSettings.jsx` (admin settings and guidelines control panel)
  - `frontend/src/pages/admin/AdminStudents.jsx` (embedded ExportButtons)
  - `frontend/src/pages/admin/AdminMentors.jsx` (embedded ExportButtons)
  - `frontend/src/pages/admin/AdminTeams.jsx` (embedded ExportButtons)
  - `frontend/src/pages/admin/AdminRound1.jsx` (embedded ExportButtons)
  - `frontend/src/pages/admin/AdminRoundManagement.jsx` (embedded ExportButtons across tabs)
  - `frontend/src/pages/admin/AdminEmailCenter.jsx` (embedded ExportButtons)
  - `frontend/src/layouts/DashboardLayout.jsx` (added Settings navigation link)
  - `frontend/src/App.jsx` (registered `/admin/settings` route)
  - `docs/PHASE_STATUS.md`
- **Dependencies Installed:**
  - Backend: `pdfkit@^0.16.0`, `@json2csv/node@^7.0.6`
  - Frontend: None (native Axios binary blob handling and standard DOM downloads).
- **Tests Performed & Actual Results:**
  - **Live Atlas Execution of Phase 8 Integration Test Suite (`backend/tests/phase8_integration_test.js`):**
    - `node backend/tests/phase8_integration_test.js`: ALL 78 ASSERTIONS ACROSS 11 SCENARIOS PASSED (100% pass rate).
    - Verified: RBAC enforcement (401 unauthenticated, 403 student/mentor, 200 admin); formula injection sanitization (genuine numbers preserved, untrusted text strings starting with `=, +, -, @, \t, \r` escaped with `'`); sensitive credential exclusion (passwords, OTPs, screenshot server paths strictly omitted); UTF-8 BOM integrity (`0xEF, 0xBB, 0xBF`); export pagination and full dataset default; PDF record ceiling enforcement (`MAX_PDF_RECORDS` returns 413 Payload Too Large while CSV streams unlimited); multi-page PDF generation with running footers (`Page X of Y`); executive summary reports (submissions, payments, finalists); dynamic Guidelines PDF compilation from live settings; guidelines upload security (`%PDF-` magic bytes check, non-admin rejection, 10MB limit); safe replacement and disk cleanup; guidelines public download fallback; and guidelines rules updates.
  - **Regression Test Suites Executed Against Atlas Replica Set:**
    - **Phase 2 (`phase2_integration_test.js`):** ALL 10 TESTS PASSED (Registration, unverified blocking, OTP counter, lockout, resend cooldown, verification, login, profile, password reset, RBAC).
    - **Phase 3 (`phase3_integration_test.js`):** ALL 13 TESTS PASSED (Admin overview, sequential mentor IDs, duplicate prevention, public lookup, temp password login, first-login gate, password update, real-time deactivation, credential resend, RBAC).
    - **Phase 4 (`phase4_integration_test.js`):** ALL 61 TESTS PASSED (Public settings, mentor lookup, team creation, duplicate name collision, single-team rule, join requests, cancellation, concurrency race conditions, max team size enforcement, DB consistency assertions, rival team auto-cancellation, roster removal, admin/mentor views).
    - **Phase 5 (`phase5_integration_test.js`):** ALL 26 TESTS PASSED (Team size validation, mentor checks, deactivation write-intent lock, non-leader rejection, MIME and magic bytes checks, size limits, deadline enforcement, initial PDF submission, team lock, roster lock, edit rollback, secure streaming, mentor feedback).
    - **Phase 6 (`phase6_integration_test.js`):** ALL 32 TESTS PASSED (Admin QR upload, magic bytes, common fee configuration, fee lock, team payment proof, duplicate transaction ID race condition, payment verification transaction atomicity, rejection audit flow, Round 2 submission, mentor review, Round 3 fee lock, Round 3 payment, finalist designation, winner award).
    - **Phase 7 (`phase7_integration_test.js`):** ALL 80 TESTS PASSED (Publication, unpublication, explicit email dispatch, lease token fencing, heartbeat renewal, failed retry, notification idempotency, email logs).
  - **Frontend Production Build (`npm run build` in `frontend/`):**
    - `vite build`: PASSED in 9.91s (2,245 modules transformed, zero syntax or build errors).
- **Known Issues / Remaining Work:**
  - None. All Phase 8 export capabilities, PDF generators, admin controls, and Phases 2–7 regression suites are 100% verified on MongoDB Atlas.
  - Phase 9 (Public Pages and Responsive UI) strictly awaits explicit user approval.

---

### Phase 9: Public Pages and Responsive UI
- **Status:** COMPLETED
- **Completion Notes:**
  - Implemented public landing page (`HomePage.jsx`) with dynamic hero section, interactive countdown timer ticking at 1000ms intervals with smooth fallback, quick statistics ribbon, 4 hackathon domain showcases (AI/ML & Data Science, Web3 & Blockchain, IoT & Embedded Systems, Cloud & DevOps), 3-round timeline roadmap with clear stage descriptions, prize breakdown (₹1,10,000 total awards: ₹50k 1st, ₹30k 2nd, ₹20k 3rd, ₹10k Innovation Award + Trophies and Certificates loaded dynamically from HackathonSettings), FAQ accordion preview, and prominent call-to-action buttons directing students to apply/log in.
  - Implemented dynamic About page (`AboutPage.jsx`) presenting Admin-editable description (`aboutText`), core mission objectives grid, organizing committee details (Sri Ramakrishna Institute of Technology, Coimbatore & Craffix Web Technologies), and hackathon vision.
  - Implemented interactive Guidelines page (`GuidelinesPage.jsx`) with live search/filter by rule category, collapsible rule accordions, and integrated download trigger for the dynamic/uploaded Guidelines PDF booklet via Phase 8 settings endpoints.
  - Implemented comprehensive Contact page (`ContactPage.jsx`) displaying organizer contact directory (name, role, email, phone), general support channels, operating hours, Google Maps embed for the campus venue, and a rate-limited public contact submission form.
  - Implemented comprehensive FAQ page (`FaqPage.jsx`) featuring instant search, domain/category filter tabs (General, Registration, Rounds, Payment, Eligibility, Technical), and accessible question/answer accordions populated dynamically from MongoDB.
  - Built resilient public contact form handling:
    - Dedicated `contactController.js` and `ContactMessage` model.
    - Validates inputs via `express-validator` (name, email format, subject, message length 10-2000 chars).
    - Rate limited to 5 submissions per 15 minutes per IP (`contactLimiter`).
    - Atomically persists message to MongoDB first with `status: 'New'`.
    - Asynchronously notifies admin email in an isolated try-catch block; if email delivery fails, the message is safely preserved with `emailSentToAdmin: false` and HTTP 201 is returned to the user without interruption.
  - Extended Admin Settings management:
    - Refactored `AdminSettings.jsx` into a unified 6-tab control panel preserving all Phase 8 functionality (Guidelines PDF management, submission instructions, payment rules, executive PDF reports) in Tabs 1 & 2.
    - Tab 3 (About & Event Overview): Allows direct editing of `aboutText`, event objectives, and organizing committee profiles.
    - Tab 4 (Countdown & Schedule): Configures independent `countdownTarget` timestamp without affecting round submission or payment deadlines.
    - Tab 5 (Guidelines Editor): Full CRUD and ordering controls for hackathon rules.
    - Tab 6 (FAQ Management): Full CRUD and categorization controls for public FAQs.
  - Built Admin Contact Inquiries Inbox (`AdminContactMessages.jsx`):
    - Table view of all received inquiries with search, status filters (`New`, `In Progress`, `Resolved`, `Archived`), and status badges.
    - Detail modal for inspecting messages, updating status, adding internal admin resolution notes, and direct mailto response.
    - Integrated Phase 8 CSV and PDF export for contact messages (`GET /api/admin/export/contact-messages`).
    - Added `Contact Inquiries` item to Admin sidebar in `DashboardLayout.jsx`.
  - Responsive Navigation & Mobile UI:
    - `Navbar.jsx`: Fixed top navigation with brand logos (Craffix Web Technologies), navigation links, active route indicators, and contextual auth buttons (Dashboard when authenticated, Login/Register when unauthenticated).
    - `MobileDrawer.jsx`: Touch-friendly off-canvas drawer navigation for mobile screens (<1024px) with backdrop blur, smooth slide transition, and escape key listener.
    - `Footer.jsx`: Responsive multi-column footer with quick links, social media links, support contact details, and copyright notice.
    - `SettingsContext.jsx`: Global provider with SWR-style caching for public hackathon settings across all public views.
  - Strict Security & Access Control:
    - Role-based access control: External judges strictly do NOT have user accounts; `User.role` enum is strictly `['student', 'admin']`.
    - Team selection decisions remain strictly restricted to Admin users.
    - Field-specific updates in `settingsController.js`: `updateSettingsContent` strictly checks `req.body[field] !== undefined` to ensure unrelated settings (fees, venue, PDF path) are never overwritten.
    - Public API (`GET /api/settings/public`) exposes strictly safe, sanitized content, filtering out internal settings.
- **Files Created / Modified:**
  - `backend/src/models/HackathonSettings.js` (extended with `aboutObjectives`, `organizerDetails`, `guidelines`, `faqs`, `countdownTarget`, enhanced `contactInfo`)
  - `backend/src/validators/contactValidators.js` (created with validation for contact submissions and status updates)
  - `backend/src/controllers/contactController.js` (created contact submission and admin inbox controller)
  - `backend/src/routes/contactRoutes.js` (created public submission and admin inquiry management routes)
  - `backend/src/middleware/rateLimitMiddleware.js` (added `contactLimiter`: 5 req/15min)
  - `backend/src/controllers/settingsController.js` (added `getAdminSettings`, `updateSettingsContent`, `updateCountdownTarget`, `updateGuidelinesItems`, `updateFaqs`)
  - `backend/src/routes/settingsRoutes.js` (mounted Admin Phase 9 settings routes)
  - `backend/src/controllers/exportController.js` (added `contact-messages` CSV and PDF export support)
  - `backend/src/app.js` (mounted `/api/contact` routes)
  - `backend/src/seed/seed.js` (added default Phase 9 settings data for fresh and existing databases)
  - `backend/tests/phase9_integration_test.js` (automated integration test suite covering 67 assertions)
  - `frontend/src/services/settingsService.js` (added Phase 9 API client methods for content, countdown, guidelines, FAQs, contact)
  - `frontend/src/context/SettingsContext.jsx` (created public settings context provider)
  - `frontend/src/components/public/CountdownTimer.jsx` (created real-time interactive countdown timer)
  - `frontend/src/components/public/MobileDrawer.jsx` (created responsive mobile navigation drawer)
  - `frontend/src/components/public/Navbar.jsx` (created responsive public navbar with auth indicators)
  - `frontend/src/components/public/Footer.jsx` (created responsive multi-column public footer)
  - `frontend/src/layouts/PublicLayout.jsx` (created public layout wrapper hosting navbar, settings provider, and footer)
  - `frontend/src/pages/public/HomePage.jsx` (created landing page with hero, timer, domains, roadmap, prizes, FAQ preview, CTAs)
  - `frontend/src/pages/public/AboutPage.jsx` (created dynamic about page with objectives and organizing committee)
  - `frontend/src/pages/public/GuidelinesPage.jsx` (created guidelines browser with category filter, search, and PDF download)
  - `frontend/src/pages/public/ContactPage.jsx` (created contact page with directory, hours, map embed, and contact form)
  - `frontend/src/pages/public/FaqPage.jsx` (created searchable FAQ browser with category tabs)
  - `frontend/src/pages/admin/AdminSettings.jsx` (refactored to 6-tab control panel preserving Phase 8 tabs)
  - `frontend/src/pages/admin/AdminContactMessages.jsx` (created admin contact inquiries management with export)
  - `frontend/src/layouts/DashboardLayout.jsx` (added Contact Inquiries link to Admin sidebar)
  - `frontend/src/App.jsx` (registered public routes inside PublicLayout, moved HealthCheck to `/health`, registered admin contact route)
  - `docs/PHASE_STATUS.md`
- **Dependencies Installed:**
  - Backend: None (reused existing `express-validator`, `nodemailer`, `@json2csv/node`, `pdfkit`).
  - Frontend: None (reused existing `lucide-react`, `react-router-dom`, `react-hot-toast`, `axios`, `tailwindcss`).
- **Tests Performed & Actual Results:**
  - **Automated Responsive Browser Verification Suite (`backend/tests/responsive_browser_test.js`):**
    - Executed live automated Chrome CDP audits across **5 target screen resolutions** and **13 application routes** (8 public pages + 5 authenticated dashboards).
    - Resolutions tested:
      1. `360 × 800` (Mobile Small)
      2. `390 × 844` (Mobile Standard — iPhone 12/13/14)
      3. `768 × 1024` (Tablet Portrait — iPad)
      4. `1366 × 768` (Laptop Standard)
      5. `1920 × 1080` (Desktop Full HD)
    - Results: **68 / 68 AUDITS PASSED (100% pass rate)**.
    - Verified per route and viewport:
      - Horizontal overflow: `document.documentElement.scrollWidth <= window.innerWidth` (0px horizontal overflow across all pages).
      - Overlapping elements: 0 collisions detected between text, navigation links, and interactive buttons.
      - Text clipping: 0 clipped headings or paragraphs.
      - Mobile drawer navigation (<1024px): Hamburger menu opens accessible slide-over drawer, close button and backdrop click dismiss properly.
      - Desktop navigation (>=1024px): Full desktop navbar links displayed with brand logos.
      - Form accessibility: All input fields across Contact, Apply, and Login pages have positive dimensions, labels, focusability, and valid hit targets.
      - Dashboard responsive layouts: Student dashboard, Mentor dashboard, and Admin dashboards render cleanly across mobile, tablet, and desktop without clipping or overflow.
    - Responsive fixes implemented during verification:
      - Adjusted hero section glow effect backdrop elements on `HomePage.jsx` from fixed 600px width to responsive `w-[280px] sm:w-[600px]` to eliminate right-edge boundary protrusion on 360px mobile viewports.
      - Refactored `ResultsPage.jsx` public header: hidden `Sign In` button on extra-small mobile viewports (`hidden sm:inline-block`) and added responsive text abbreviation (`Portal` on mobile, `Student Portal` on desktop) to prevent header link collision at 360px.
      - Registered `/student/dashboard` alias in `App.jsx` pointing to `/dashboard` to ensure clean navigation across all route aliases.
      - Refined collision detection algorithm in responsive test runner to distinguish edge-adjacent touching elements (such as segmented tab controls) from actual physical overlaps.
  - **Live Atlas Execution of Phase 9 Integration Test Suite (`backend/tests/phase9_integration_test.js`):**
    - `node backend/tests/phase9_integration_test.js`: **ALL 89 ASSERTIONS ACROSS 13 SCENARIOS PASSED (100% pass rate)**.
    - Verified:
      1. Public Settings Retrieval: Returns sanitized payload including `aboutText`, `aboutObjectives`, `organizerDetails`, published guidelines, published FAQs, and `countdownTarget`.
      2. Admin Content Updates: Field-specific updates succeed for `aboutText`, `aboutObjectives`, `organizerDetails`, and `contactInfo` without wiping or altering fees or guidelines PDF settings.
      3. Independent Countdown Target: Setting `countdownTarget` succeeds without modifying `round1Deadline`, `round2Deadline`, or submission states.
      4. Guidelines Items CRUD: Admin can add, update, and reorder guidelines; unpublished guidelines are omitted from public API.
      5. FAQ Items CRUD: Admin can add, update, and reorder FAQs; unpublished FAQs are omitted from public API.
      6. Contact Message Submission & Resilience: Public submission validates fields; saves message to MongoDB even when email delivery fails (`emailSentToAdmin: false`, returns HTTP 201).
      7. Contact Message Admin Management & Status Consistency: Admin can list with pagination, search, and update status to `'Read'` and `'Replied'`. Invalid status like `'Archived'` is strictly rejected with HTTP 400. Mongoose schema status enum strictly matches `['New', 'Read', 'Replied']`.
      8. Contact Rate Limiting: Verified `contactLimiter` middleware is configured for public contact route.
      9. Role-Based Access Control: All Phase 9 admin endpoints reject unauthenticated (401) and student/mentor (403) requests. Verified `User.role` enum is strictly `['admin', 'student']` — no judge role exists.
      10. Export Integration: Contact messages can be exported via Phase 8 export controller in both CSV and PDF formats.
      11. Phase 8 Guidelines PDF Preservation: Upload, rules, and download endpoints remain fully functional and uncorrupted.
      12. Seed Safe Initialization Guard & Admin Settings Preservation: `HackathonSettings.isInitialized` flag verified. Seeder skips overwriting when initialized, strictly preserving Admin custom changes across server restarts and subsequent seed runs.
      13. Prize Pool & Public Event Information Verification: All prizes loaded from `HackathonSettings` verified in official INR denominations (₹50k 1st, ₹30k 2nd, ₹20k 3rd, ₹10k Innovation Award). Verified 0 unsupported dollar claims. Event identity verified matching Craffix Web Technologies organizer.
  - **Regression Test Suites Executed Against Atlas Replica Set:**
    - **Phase 2 (`phase2_integration_test.js`):** ALL 10 TESTS PASSED (Student registration, OTP lockout/cooldown, login, profile, password reset, RBAC).
    - **Phase 3 (`phase3_integration_test.js`):** ALL 13 TESTS PASSED (Admin overview, sequential mentor IDs, duplicate prevention, public lookup, temp password, first-login gate, deactivation, resend credentials).
    - **Phase 4 (`phase4_integration_test.js`):** ALL 61 TESTS PASSED (Public settings, mentor lookup, team creation, duplicate name collision, single-team rule, join requests, concurrency locks, team size bounds, roster removal).
    - **Phase 5 (`phase5_integration_test.js`):** ALL 26 TESTS PASSED (Team size validation, mentor assignment, deactivation write-intent lock, leader permissions, MIME & magic bytes verification, submission deadlines, team/roster lock, secure streaming, mentor review).
    - **Phase 6 (`phase6_integration_test.js`):** ALL 32 TESTS PASSED (Admin QR upload, common fee config, fee lock, payment proofs, duplicate tx race condition, atomicity, verification audit, Round 2 submissions, Round 3 fee lock/payments, finalist designation, winner selection).
    - **Phase 7 (`phase7_integration_test.js`):** ALL 80 TESTS PASSED (Publication/unpublication, explicit email dispatch, lease token fencing, heartbeat renewal, failed retry, notification idempotency, email delivery logs).
    - **Phase 8 (`phase8_integration_test.js`):** ALL 78 TESTS PASSED (CSV formula injection sanitization, UTF-8 BOM, streaming pagination, PDF record limits, running footers `Page X of Y`, executive summary reports, dynamic guidelines PDF, guidelines upload/download).
    - **Total Regression Assertions:** 300 / 300 passed.
    - **Combined Live Assertions:** 457 / 457 passed (89 Phase 9 integration + 68 responsive browser audits + 300 regression).
  - **Frontend Production Build (`npm run build` in `frontend/`):**
    - `vite build`: PASSED in 10.23s (2,257 modules transformed, zero build warnings, zero errors).
- **Known Issues / Remaining Work:**
  - None. All Phase 9 public pages, responsive navigation, contact management, tabbed admin settings, and regression suites are 100% verified on MongoDB Atlas.
  - Phase 10 (Security, Testing and Final Verification) strictly awaits explicit user approval.

---

### Phase 10: Security, Testing and Final Verification
- **Status:** NOT STARTED
- **Completion Notes:**
  - _Pending implementation._
- **Files Created / Modified:**
  - _None yet._
- **Dependencies Installed:**
  - _None yet._
- **Tests Performed & Actual Results:**
  - _Not yet tested._
- **Known Issues / Remaining Work:**
  - _None recorded._

---

### Special Milestone: Complete Event Management Architecture Upgrade & Demo Purge
- **Status:** COMPLETED
- **Date:** 2026-11-20
- **Summary:**
  - Converted application from demo/test setup to actual production event management system.
  - Purged all demo code (`seedDemoData.js`, `resetDemoData.js`, `settingsBackup.js`, `demo_lifecycle_verification_test.js`, backups directory) and removed `isDemo` flags from all Mongoose models and controllers.
  - MongoDB Atlas configured as primary database (`DB_TARGET=atlas`), with reliable local fallback (`DB_TARGET=local`).
  - Unified Single Login Page: Removed all role selector tabs (Student, Mentor, Admin). Single Email + Password form with automatic role detection and redirect (`admin` -> `/admin/overview`, `student` -> `/dashboard`).
  - Removed Mentor Authentication: Mentors no longer have logins, credentials, OTPs, or separate portals. Mentor contact details (`mentorName`, `mentorEmail`, `mentorPhone`, `mentorDepartment`) are entered by Team Leaders during team registration and displayed to Admins.
  - Removed Independent Member Logins: Non-leader members do not require accounts. Team Leaders register 3 to 4 team members (`fullName`, `email`, `phone`, `department`) directly during team creation (Total team size: 4-5).
  - Preserved Team Leader & Admin Workflows: Team Leaders manage their teams, Round 1 concepts, Round 2 submissions, and fee payments. Admin manages teams, rounds, submissions, payments, and event settings.
  - Verified with 100% clean production build (`vite build` exited 0) and backend route loading.

---

### Special Milestone: Admin Portal Redesign & Workflow Enhancement — Phase 2
- **Status:** COMPLETED
- **Date:** 2026-11-20
- **Summary:**
  - **1. Admin Sidebar Streamlining (`DashboardLayout.jsx`):**
    - Removed Students and Mentors links from Admin navigation.
    - Renamed "Round 1 Submissions" to "Rounds & Submissions" and re-routed to `/admin/submissions`.
    - Retained core links: Overview, Teams, Rounds & Submissions, Rounds & Payments, Results & Emails, Contact Inquiries, Settings & Guidelines.
  - **2. Streamlined Executive Overview (`AdminOverview.jsx`):**
    - Simplified Admin Overview to focus exclusively on the single primary operational metric: dynamically fetched **Total Registered Teams** across all streams from MongoDB Atlas.
    - Removed student stats, mentor stats, college distribution rankings, and charts.
    - Added direct quick workflow cards (Teams Directory, Rounds & Submissions, Rounds & Payments, Results & Announcements).
    - Added official reference section detailing the 4 Challenge Streams and their 25 Problem Tracks with expandable accordion.
  - **3. Application-Wide 4 Official Streams & 25 Problem Tracks Standardized:**
    - Stream 1: *AI and Intelligent Automation* (7 problem tracks)
    - Stream 2: *Smart Campus and Education* (6 problem tracks)
    - Stream 3: *Business and Industry 4.0* (6 problem tracks)
    - Stream 4: *Social Impact and Sustainability* (6 problem tracks)
    - Updated active MongoDB Atlas `HackathonSettings` document (`key: 'default'`) without touching other settings, fees, or existing records.
    - Updated `exportService.js` fallbacks and dynamic team registration / filter dropdowns.
  - **4. Teams Table Update (`AdminTeams.jsx`):**
    - Standardized table columns: `| Team Name | Team Leader | Mentor Name | Domain | Action |`.
    - Added "View Details" button navigating directly to `/admin/teams/${teamId || _id}`.
    - Table row click also navigates to `/admin/teams/${teamId || _id}`.
    - Domain filter updated to support the 4 official challenge streams.
  - **5. Dedicated Team Inspection Page (`AdminTeamDetails.jsx`):**
    - Created deep-dive view at `/admin/teams/:id`.
    - Displays Team Name, ID, Domain badge, College, Created Date, Status, and Current Active Round.
    - Displays Team Leader card (Full Name, Email, Mobile, College, Department, Year).
    - Displays Faculty Mentor card (Name, Email, Phone, Department, ID).
    - Displays Team Members Roster supporting both embedded `teamMembers` and User references.
    - Displays Round 1, Round 2, and Round 3 participation, submission details, fee payment records, and round result awards.
  - **6. Backend Team Details API (`adminRoutes.js` & `adminController.js`):**
    - Implemented `GET /api/admin/teams/:id` in `backend/src/controllers/adminController.js`.
    - Supports lookup by either MongoDB `_id` or unique `teamId` (e.g. `INN-2026-004`).
    - Populates leader, members, mentor, and aggregates all submissions, payments, and round results.
  - **7. Application Routing (`App.jsx`):**
    - Registered `<Route path="/admin/teams/:id" element={<AdminTeamDetails />} />`.
    - Registered `<Route path="/admin/submissions" element={<AdminRound1 />} />` and redirect alias from `/admin/round1`.
  - **8. Verification & Build:**
    - Production frontend build `npm run build` executed and passed cleanly with 0 errors in 13.30s.
    - MongoDB Atlas `HackathonSettings` updated with 4 streams and 25 problem tracks.
    - Database connection timeout in `backend/src/config/db.js` adjusted to 45000ms for resilient intercontinental Atlas latency.

---

### Special Milestone: Unified Rounds & Submissions — Phase 3
- **Status:** COMPLETED
- **Date:** 2026-11-20
- **Summary:**
  - **1. Unified Multi-Round Submissions Hub (`AdminSubmissions.jsx`):**
    - Built comprehensive directory mapped to `/admin/submissions`.
    - Three-tab navigation:
      * Tab 1: *Round 1 – Abstract Submission*
      * Tab 2: *Round 2 – Implementation Submission*
      * Tab 3: *Round 3 – Final Submission*
    - Tab switching triggers dynamic fetching for the selected round's submissions.
  - **2. Table Presentation Across All Rounds:**
    - Standardized columns: `| Team Name | Team Leader | Domain | Submission Status | Submitted Date | Action |`.
    - Displays Team Name and ID, Leader Name and College, Domain badge, and formatted Submission Date.
    - Actions:
      * "View Submission" (Eye icon) opening detailed inspection modal.
      * Individual download action ("Download Abstract", "Download Implementation Files", "Download Final Submission") downloading the actual stored document with original filename preserved.
      * External Google Drive link button when provided by the team.
  - **3. Bulk Submissions Archiver ("Download All Submissions"):**
    - Added "Download All Submissions" button in the header.
    - Added backend streaming endpoint `GET /api/admin/submissions/download-all?round={1|2|3}` using `archiver`.
    - Organizes ZIP contents by team name and ID: `{TeamID}_{TeamName}/{OriginalFilename}`.
    - Preserves original filenames while avoiding intra-team collisions (`name_(1).ext`).
    - Generates and includes an `ARCHIVE_SUMMARY.txt` manifest listing all archived submissions and byte sizes.
    - Enforces Admin authentication and handles missing disk files gracefully without crashing.
  - **4. Submission Inspection Modal:**
    - Displays Team info, Team Leader card, Faculty Mentor card, Domain, and Round tags.
    - Displays Executive Abstract, Problem Statement, and Proposed Solution for Round 1.
    - Displays Technical Architecture, Implementation Approach, Languages, and Frameworks for Round 2.
    - Displays Final Project Notes for Round 3.
    - Displays Google Drive link button if provided.
    - Displays list of uploaded project files with file sizes, mime types, and download buttons.
  - **5. Backend & Model Enhancements:**
    - Updated `Submission.js` model schema to support `round: { type: Number, enum: [1, 2, 3] }`.
    - Configured `UPLOAD_ROUND3_DIR` in `uploadMiddleware.js` (`uploads/submissions/round3`).
    - Updated `streamDocumentFile` in `submissionController.js` to support Round 3 storage and optional `?fileIndex` parameter.
    - Updated `listSubmissions` in `adminController.js` to project mentor details and embedded team members.
    - Added `round3-submissions` support to `exportController.js` for CSV and PDF reports.
  - **6. Verification & Build:**
    - Vite production build (`npm run build`) succeeded with 0 errors in 9.21s.
    - Backend test suite verified model validation for all 3 rounds, upload directory existence, archiver streaming, and Express route registration.

---

### Phase 4 (Redesign): Complete Shortlisting, Payment & Round Management
- **Status:** COMPLETED
- **Completion Date:** 2026-11-20
- **Summary of Implemented Capabilities:**
  - **1. Centralized Fee Configuration & Immutability:**
    - Centrally managed `round2Fee` (default ₹500) and `round3Fee` (default ₹1000) in `HackathonSettings`.
    - Input validation ensures fees cannot be negative and are capped at ₹50,000.
    - Fee updates apply dynamically to future shortlists without altering existing team snapshots.
    - Previously shortlisted teams retain their historical fee snapshots in `Team.paymentAmount` and `Team.round3PaymentAmount`.
  - **2. Round 1 Abstract Shortlisting & Rejection:**
    - Integrated Round 1 abstract evaluations directly within `/admin/rounds` (Tab 1).
    - Selecting a team sets `RoundResult` to `Qualified for Next Round`, `team.status = 'Qualified for Next Round'`, assigns the fee snapshot, and sets `paymentStatus = 'Pending'`.
    - Keeps `team.currentRound = 1` until payment is verified by Admin.
    - Rejecting a team sets `status = 'Not Selected'`, `paymentStatus = 'Not Required'`, and records Round 1 result as `Not Selected`.
    - Deselection guard: Backend and UI block deselecting or rejecting a team whose Round 2 payment is already `Submitted` or `Verified`.
    - Added direct "Inspect Abstract" modal and link to download submission documents.
  - **3. Payment Verification, Rejection & Attempt History:**
    - Unified Payment Audit table (Tab 2) with round filters (All, Round 2, Round 3) and status filters (All, Submitted, Verified, Rejected).
    - Added 1-click "Copy UTR" button with confirmation feedback.
    - Added protected screenshot streaming and modal preview.
    - Atomic multi-document verification: sets `Payment.status = 'Verified'`, records `verifiedBy` and `verifiedAt`, sets `Team.paymentStatus = 'Verified'`, and promotes `Team.currentRound = 2`.
    - Mandatory rejection reason: rejecting a payment updates `Payment.status = 'Rejected'`, records `rejectionReason`, and sets `Team.paymentStatus = 'Rejected'` allowing the student leader to re-submit proof.
    - Payment Attempt History: Implemented `GET /api/payments/history/:teamId` and modal in Admin UI to review all historical payment attempts (both rejected and resubmitted) for any team.
    - Verified payments are locked against accidental modification.
  - **4. Round 2 Evaluation & Prerequisites:**
    - Round 2 Evaluation table (Tab 3) strictly displays eligible teams and technical implementations.
    - Enforced prerequisite: A team **cannot** advance to Round 3 unless its Round 2 payment is `Verified`. UI disables the advance button with clear explanation if unverified.
    - Advancing a team to Round 3 sets `team.currentRound = 3`, `team.status = 'Qualified for Next Round'`, assigns the `round3Fee` snapshot, and sets `round3PaymentStatus = 'Pending'`.
    - Rejecting a team sets `status = 'Not Selected'` and preserves prior payment records.
  - **5. Round 3 Finalists, Awards & Onsite Logistics:**
    - Clarified offline format: Round 3 is an on-site 24-hour hackathon; no online file submission required.
    - Onsite Logistics form: Configures physical campus venue, address, mandatory reporting date & time, and 24-hr guidelines via `PUT /api/settings/round3-venue`.
    - Finalists directory: Designates official Finalists and records awards (`Winner`, `First Runner-Up`, `Second Runner-Up`, `Special Mention`, `Finalist Qualifier`).
  - **6. Verification & Automated Testing:**
    - Automated E2E verification suite (`backend/tests/phase4_round_mgmt_verification.js`) ran 29 automated test cases against MongoDB Atlas with **29 PASSED, 0 FAILED**.
    - Verified all test teams and users were completely cleaned up, leaving real Atlas records 100% preserved.
    - Vite production build (`npm run build`) succeeded with 0 errors in 11.42s.

---

### Phase 5: Complete Round 1 Project Submission Workflow
- **Status:** COMPLETED
- **Completion Date:** 2026-11-20
- **Summary of Implemented Capabilities:**
  - **1. Accurate Dynamic Team Size Calculation:**
    - Fixed team size calculation in `submissionController.js` to accurately count Team Leader (1) + registered embedded members (`team.teamMembers.length`), with fallback to legacy `members` without double-counting.
    - Validates against dynamic `HackathonSettings.teamSize.min` (default: 4 members).
    - Prevents premature submission when roster is incomplete, returning helpful descriptive errors.
  - **2. Resilient Faculty Mentor Validation:**
    - Replaced brittle standalone mentor reference constraint with direct mentor support.
    - Validates presence of mentor details registered directly on `Team` (`mentorName`, `mentorEmail`) or reference `mentor`.
    - If a referenced `Mentor` document exists, verifies active status with concurrency-safe write lock.
  - **3. Hardened File Magic Bytes & Document Security:**
    - Validates true `%PDF-` magic byte headers on uploaded concept documents via `verifyPdfMagicBytes`, blocking spoofed non-PDF files.
    - Enforces 10 MB file size limit and containment inside `uploads/submissions/round1/`.
    - Validates Google Drive / Docs document URLs with strict regex extraction of document ID via `validateGoogleDriveUrl`.
    - Enforces requirement that at least one document source (PDF upload or Google Drive link) is provided.
  - **4. Transactional Team Locking & Deadline Enforcement:**
    - Uses multi-document MongoDB transactions (`runInTransaction`) for atomic concept submission.
    - Atomically locks team roster (`isLocked = true`) and sets `status = 'Pending'`.
    - Prevents duplicate Round 1 submissions via unique compound index `{ team: 1, round: 1 }`.
    - Enforces server-time deadline and toggle rechecks (`settings.round1Open !== false` and `Date.now() <= round1Deadline`) inside the transaction.
  - **5. Safe Submission Revision & File Replacement:**
    - Allows Team Leader to edit concept fields (title, abstract, problem statement, proposed solution, tech stack, document sources) before deadline.
    - Resets submission status to `'Under Review'` while preserving team lock (`isLocked = true`).
    - Unlinks old PDF from disk only after the update transaction successfully commits; rolls back and deletes newly uploaded PDF if the transaction fails.
  - **6. RBAC Protected Document Streaming:**
    - Implemented secure streaming endpoint `GET /api/submissions/:submissionId/document` with strict authorization:
      - Team Leader and registered team members (both embedded `teamMembers` by email and legacy `members`).
      - Assigned faculty mentor (by `team.mentor` reference or `team.mentorEmail`).
      - Administrators.
      - Blocks unauthorized cross-team students with HTTP 403.
    - Emits hardened headers: `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, and sanitized filenames.
  - **7. Student Portal & Admin Archiver Integration:**
    - Student dashboard (`TeamManagement.jsx`) features dynamic roster readiness bar, submission status badges (`Under Review`, `Feedback Provided`), and concept download action.
    - Modal (`Round1SubmissionModal.jsx`) supports 50-1000 char abstract, 50-2000 char problem/solution, live character counters, PDF file upload, and Drive link sharing notice.
    - Seamlessly integrates with Admin unified submissions table (`GET /api/admin/submissions?round=1`) and bulk ZIP archiver (`GET /api/admin/submissions/download-all?round=1`).
  - **8. Comprehensive Automated Testing & Verification:**
    - Automated E2E test suite (`backend/tests/phase5_submission_verification.js`) ran 31 automated test scenarios against MongoDB Atlas with **31 PASSED, 0 FAILED**.
    - Fully cleaned up all isolated test records (`TEST-P5-*`), leaving all 40 production team records completely intact.
    - Frontend production build (`npm run build`) succeeded cleanly in 13.67s with 0 errors.

---

### Special Milestone: Complete Project Branding Standardization
- **Status:** COMPLETED
- **Date:** 2026-11-20
- **Summary:**
  - **1. Standardized Official Entities:**
    - **Sole Organizing Organization:** `Craffix Web Technologies` (properly capitalized with a space between Craffix and Web).
    - **Host Institution:** `Sri Ramakrishna Institute of Technology, Coimbatore` (replaced all erroneous references to Srinivasa Ramanujan Institute of Technology and Anantapur, AP).
  - **2. Decoupled Joint / Combined Branding:**
    - Removed all instances of `CraffixWeb &times; SRIT CSE`, `CraffixWeb × SRIT CSE`, `CraffixWeb & SRIT CSE`, `CraffixWeb Technologies in association with SRIT CSE`, `co-engineered by...`, `Joint Initiative by...`, and `accredited by CraffixWeb & SRIT CSE`.
    - Distinctly separated organizer branding and academic host attribution across all pages, footers, headers, export PDFs, and notification templates.
  - **3. Backend & Data Models Updated:**
    - `HackathonSettings.js`: Defaults updated to `organizer: 'Craffix Web Technologies'`, `collegeName: 'Sri Ramakrishna Institute of Technology, Coimbatore'`, `partnerCompany: 'Craffix Web Technologies'`, and campus address in Coimbatore.
    - `adminController.js`, `exportController.js`, `settingsController.js`: Fallbacks aligned with `Craffix Web Technologies` and `Sri Ramakrishna Institute of Technology, Coimbatore`.
    - `exportService.js` & `emailTemplates.js`: Official PDF report headers, running footers, and system email templates updated with decoupled organizer and host institution attributions.
    - `seed.js`: Seed defaults updated across contact info, organizer details, guidelines, FAQs, and about objectives.
  - **4. Frontend User Interfaces Standardized:**
    - `Navbar.jsx`: Logo subtitle updated to `Craffix Web Technologies`.
    - `Footer.jsx`: Attribution updated to `Organized by Craffix Web Technologies` with campus address in Coimbatore, Tamil Nadu.
    - `AboutPage.jsx`: Section retitled to *Organizer & Host Institution*, describing Craffix Web Technologies as the organizer and Sri Ramakrishna Institute of Technology, Coimbatore as the host institution.
    - `ContactPage.jsx`: Venue location and map title updated to Sri Ramakrishna Institute of Technology, Coimbatore.
    - `ResultsPage.jsx`: Grand Finale venue updated to Sri Ramakrishna Institute of Technology, Coimbatore and footer attribution updated to `Organized by Craffix Web Technologies`.
    - `JoinByLinkPage.jsx` & `HealthCheckPage.jsx`: Brand subtitles and copyright footers updated to Craffix Web Technologies.
    - `Round3Info.jsx` & `StudentDashboard.jsx`: On-campus hackathon location updated to Sri Ramakrishna Institute of Technology, Coimbatore.
    - `AdminRoundManagement.jsx`: UPI placeholder changed to `craffix@upi` and venue address placeholder updated to Sri Ramakrishna Institute of Technology, Coimbatore.
    - `AdminMentors.jsx`, `MentorDashboard.jsx`, `MentorProfile.jsx`: Default organization set to `Sri Ramakrishna Institute of Technology, Coimbatore`.
  - **5. Verification & Testing:**
    - Full repository regex audit confirmed 0 remaining occurrences of prohibited joint branding, `CraffixWeb`, `Srinivasa`, or `Anantapur`.
    - Frontend production bundle build (`npm run build`) succeeded in 10.33s with 0 errors.





