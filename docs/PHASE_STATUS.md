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
| 7 | Results and Email Notifications | NOT STARTED | — |
| 8 | CSV/PDF Exports and Guidelines | NOT STARTED | — |
| 9 | Public Pages and Responsive UI | NOT STARTED | — |
| 10 | Security, Testing and Final Verification | NOT STARTED | — |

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

### Phase 8: CSV/PDF Exports and Guidelines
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

### Phase 9: Public Pages and Responsive UI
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
