# INNOVATHON 2026 — Master Implementation Plan

**Project:** INNOVATHON 2026 (Inter-College Hackathon Management Platform)  
**Client / Organizers:** Craffix Web Technologies | Host: Sri Ramakrishna Institute of Technology, Coimbatore  
**Reference Documents:** `PROJECT_SPEC.md`, `AGENTS.md`  
**Status:** Planning Complete — Awaiting Approval Before Phase 1

---

## 1. Executive Summary & Architecture Overview

INNOVATHON 2026 is a full-stack inter-college hackathon management web application supporting three user roles (**Student**, **Mentor**, **Admin**) plus public visitors across a three-round competition lifecycle (Free Round 1, Paid Round 2 via admin-set amount and manual UPI QR verification, and Offline 24-hour Round 3 / Finals).

### Fixed Technology Stack
- **Frontend:** React + Vite + Tailwind CSS, React Router, Axios, React Context API (Auth & Settings)
- **Backend:** Node.js + Express.js (REST API following MVC architecture)
- **Database:** MongoDB + Mongoose (explicit target selection via environment variables: `DB_TARGET=atlas` using `MONGO_URI` or `DB_TARGET=local` using `MONGO_LOCAL_URI`; **no silent fallback** — startup aborts with a clear error if the selected DB fails to connect)
- **Authentication & Authorization:** JWT + `bcrypt` + role-based middleware (`student`, `mentor`, `admin`)
- **Email & OTP:** Nodemailer (SMTP configured via `.env`)
- **File Uploads:** Multer streaming to local `/uploads` directory (extension + MIME validation; optional `MAX_UPLOAD_MB` env var, unlimited when unset)
- **Exports:** `json2csv` (CSV) and `PDFKit` (PDF)
- **Security:** `helmet`, `cors`, `express-rate-limit`, `express-validator`, `express-mongo-sanitize`, `dotenv`

### Core Architectural Conventions
1. **Separate Folders:** `backend/` and `frontend/` at repository root, plus `docs/` for project documentation.
2. **Consistent JSON Response Contract:**
   ```json
   {
     "success": true,
     "message": "Human-readable status message",
     "data": {}
   }
   ```
3. **Centralized Error Handling:** Custom `AppError` class + global Express error-handling middleware converting Mongoose validation errors, duplicate key (`11000`) errors, Multer errors, and JWT errors into consistent `{ success: false, message, data }` responses.
4. **Payment Service Layer:** Payment logic is encapsulated behind a `PaymentService` abstraction (`ManualUpiPaymentProvider` by default) so an online gateway such as Razorpay can be integrated later without modifying controllers, routes, or frontend status contracts.
5. **Protected File Storage:** Sensitive uploaded files (Round 1/2 documents, videos, payment screenshots) are stored outside unauthenticated static directories and served through an authorized file-download controller verifying JWT and resource ownership (owning team, assigned mentor, or admin). Only explicitly public assets (logo, guidelines PDF) are publicly downloadable; payment QR is accessible to authenticated shortlisted teams and admins.
6. **Dynamic Configuration:** Event dates, four domains, rules, prizes, team size limits (min 4, max 5 by default), UPI QR, guidelines PDF, contact details, and Round 3 venue details live in a singleton `HackathonSettings` collection editable by Admin.

---

## 2. Database Schema Overview (All Collections)

| Collection | Primary Purpose | Key Indexes & Constraints |
| :--- | :--- | :--- |
| `User` | Students and Admin accounts | `email` (unique), `role`, `college`, `team` |
| `Otp` | Hashed 6-digit OTPs for email verification & password reset | TTL index on `expiresAt` (10 min), `{ email, purpose }` |
| `Mentor` | Admin-created Mentor accounts | `mentorId` (unique, e.g. `MEN-2026-001`), `email` (unique) |
| `Team` | Student teams with domain, mentor, round & payment tracking | `teamId` (unique, e.g. `INN-2026-001`), `teamNameNormalized` (single unique index — `teamName` itself is non-unique display text), `inviteCode` (unique), `leader` (unique), `members` (multikey unique index enforcing 1-student-1-team at DB level), `mentor`, `domain`, `status` |
| `JoinRequest` | Pending/processed requests from students to join a team | Partial unique index `{ team: 1, student: 1 }` where `status: 'Pending'` |
| `Submission` | Round 1 & Round 2 submissions, file metadata, and mentor feedback | Compound unique index `{ team: 1, round: 1 }` |
| `Payment` | UPI QR payment attempts and admin verification records | `team`, partial unique index on `transactionId` where `status: { $in: ['Submitted', 'Verified'] }` (allows resubmission with a new ID after rejection while blocking reuse of active/verified IDs), `status` |
| `RoundResult` | Per-round team evaluation status, publish visibility, and aggregated email delivery summary | Compound unique index `{ team: 1, round: 1 }`, `{ round: 1, published: 1 }` |
| `EmailDeliveryLog` | Per-recipient email delivery status, error tracking, and idempotent retry ledger | Compound unique idempotency index `{ deliveryKey: 1, recipientEmail: 1 }`, `{ batchId: 1, status: 1 }`, `{ round: 1, status: 1 }` |
| `Announcement` | General and audience-targeted Admin broadcasts (`all`, `students`, `mentors`, `shortlisted`, `round2`, `round3`, `finalists`) | `targetAudience`, `createdAt` |
| `Notification` | Student-specific (`scope: 'student'`) and team-scoped (`scope: 'team'`) event notifications with per-user `readBy[]` tracking | `{ recipientUser: 1, createdAt: -1 }`, `{ recipientTeam: 1, createdAt: -1 }` |
| `ContactMessage` | Public Contact Us submissions | `status`, `createdAt` |
| `HackathonSettings` | Singleton dynamic configuration for public site, rules, QR, PDF, venue | `key: 'default'` (unique) |
| `Counter` | Atomic sequence generator for `mentorId` and `teamId` | `_id` (sequence name, e.g., `mentor_2026`, `team_2026`) |

---

## 3. Ten-Phase Implementation Plan

---

### Phase 1: Project Setup and Database

#### 1. Objective
Establish the clean, modular `backend/` and `frontend/` project skeletons, implement explicit environment-driven MongoDB connection handling (fail-fast with no silent fallback), define all Mongoose database models and indexes, build the idempotent seed script (one Admin + default `HackathonSettings`), expose the `/api/health` endpoint, and verify frontend-to-backend connectivity.

#### 2. Features to Implement
- Separate `backend/` (Express MVC) and `frontend/` (React + Vite + Tailwind CSS) workspaces.
- Explicit MongoDB connection manager controlled by environment variables (`DB_TARGET=atlas` selects `MONGO_URI`; `DB_TARGET=local` selects `MONGO_LOCAL_URI`). **Never silently falls back** to local MongoDB if Atlas fails; logs a clear, credential-free error and aborts server startup (`process.exit(1)`).
- All 14 Mongoose schemas (`User`, `Otp`, `Mentor`, `Team`, `JoinRequest`, `Submission`, `Payment`, `RoundResult`, `EmailDeliveryLog`, `Announcement`, `Notification`, `ContactMessage`, `HackathonSettings`, `Counter`) with indexes and validation constraints.
- Centralized response utility (`sendResponse`) and error-handling middleware (`errorHandler`, `notFoundHandler`, `AppError`).
- Idempotent seed script (`seed.js`) reading Admin credentials from `.env` and creating default `HackathonSettings`.
- Health check API endpoint returning server uptime and database connectivity status (and active `dbTarget` name without exposing URI/credentials).
- `.env.example` files for both backend and frontend, root `.gitignore` (excluding `.env`, `node_modules`, `/uploads/*`), and initial `README.md`.

#### 3. Backend Development Work
- Initialize `backend/package.json` with scripts (`dev`, `start`, `seed`).
- Build `config/env.js` to validate required environment variables on startup, including `DB_TARGET` (`atlas` | `local`) and the matching connection URI (`MONGO_URI` or `MONGO_LOCAL_URI`), failing fast with a descriptive message if missing or invalid.
- Build `config/db.js` to connect Mongoose exclusively to the explicitly selected database, detect whether the MongoDB deployment supports multi-document transactions (replica set / Atlas vs standalone), log the connection target & sanitized host cleanly (never logging credentials), and immediately terminate startup (`process.exit(1)`) on connection failure.
- Create `utils/apiResponse.js`, `utils/AppError.js`, `utils/asyncHandler.js`, and `middleware/errorMiddleware.js`.
- Define all Mongoose models under `backend/src/models/`.
- Create `controllers/healthController.js` and `routes/healthRoutes.js`.
- Create `seed/seed.js` (idempotent: creates initial Admin from `ADMIN_EMAIL`/`ADMIN_PASSWORD`/`ADMIN_NAME` if absent, seeds default `HackathonSettings` with 4 default domains, 3 rounds, team size 4–5, placeholder dates/prizes/rules/venue/contact info, and initializes `Counter` documents).
- Configure `app.js` (Express app with JSON parser, `helmet`, `cors`, health route, error middleware) and `server.js` (DB connection must succeed before `app.listen(...)` binds the port).

#### 4. Frontend Development Work
- Scaffold Vite + React app inside `frontend/` with Tailwind CSS configured.
- Configure `src/services/api.js` (Axios instance reading `VITE_API_BASE_URL` from `.env`).
- Set up React Router (`App.jsx`) with a minimal landing/status shell that calls `GET /api/health` and displays backend + DB status to verify end-to-end wiring.
- Establish base directory structure (`components/`, `pages/`, `context/`, `services/`, `utils/`, `layouts/`).

#### 5. Database Models and Changes
Create all initial models:
- `User.js`: `fullName`, `email` (unique), `mobile`, `college`, `department`, `year`, `passwordHash`, `passwordChangedAt`, `role` (`student` | `admin`), `isVerified`, `team` (ObjectId ref `Team`, default `null`), `timestamps`.
- `Otp.js`: `email`, `otpHash`, `purpose` (`verify_email` | `reset_password`), `attempts` (default 0, max 5), `lastSentAt`, `expiresAt` (TTL index `expireAfterSeconds: 0`).
- `Mentor.js`: `mentorId` (unique), `fullName`, `email` (unique), `mobile`, `department`, `designation`, `organization`, `passwordHash`, `mustChangePassword` (default `true`), `passwordChangedAt`, `isActive`, `createdBy`.
- `Team.js`: `teamId` (unique), `teamName` (display string — **no unique index**), `teamNameNormalized` (lowercased & trimmed via pre-validate hook — **single unique index**), `inviteCode` (unique), `leader` (ObjectId ref `User`, unique), `members[]` (array of `User` ObjectIds always containing `leader`, with a **unique multikey index** `{ members: 1 }` enforcing the one-student-one-team invariant at the database level), `mentor`, `domain`, `college`, `currentRound`, `status` (`Pending` | `Selected` | `Not Selected` | `Qualified for Next Round` | `Finalist`), `paymentStatus` (`Not Required` | `Pending` | `Submitted` | `Verified` | `Rejected`), `paymentAmount`, `isLocked`.
- `JoinRequest.js`: `team`, `student`, `status` (`Pending` | `Accepted` | `Rejected` | `Cancelled`), `respondedBy`, `respondedAt`; partial unique index `{ team: 1, student: 1 }` where `status: 'Pending'`.
- `Submission.js`: `team`, `round` (1 | 2), Round 1 fields (`title`, `problemStatement`, `proposedSolution`, `innovationUniqueness`, `expectedOutcome`), Round 2 fields (`languages`, `frameworks`, `toolsTechnologies`, `implementationApproach`, `technicalArchitecture`), `files[]` (structured metadata + paths), `mentorFeedback[]`, `submittedBy`, `submittedAt`; compound unique index `{ team: 1, round: 1 }`.
- `Payment.js`: `team`, `amount`, `transactionId` (trimmed & uppercased), `screenshot` (metadata + path), `status` (`Pending` | `Submitted` | `Verified` | `Rejected`), `gatewayProvider` (`manual_upi`), `gatewayMetadata`, `submittedBy`, `submittedAt`, `verifiedBy`, `verifiedAt`, `rejectionReason`. Includes a **partial unique index** on `{ transactionId: 1 }` with `partialFilterExpression: { transactionId: { $type: 'string' }, status: { $in: ['Submitted', 'Verified'] } }` so rejected attempts never block resubmitting a new transaction ID while submitted/verified transaction IDs can never be reused.
- `RoundResult.js`: `team`, `round` (`Round 1` | `Round 2` | `Round 3` | `Final`), `status`, `award`, `published`, `publishedAt`, `confirmedBy`, `emailDeliverySummary: { total, sent, failed, status: 'not_sent' | 'partial' | 'sent' | 'failed', lastAttemptAt }`.
- `EmailDeliveryLog.js`: `batchId`, `deliveryKey` (idempotency key, e.g. `round_confirm:Round 1:<teamId>` or `campaign:<announcementId>`), `roundResult` (optional ref), `announcement` (optional ref), `team` (optional ref), `recipientId`, `recipientRole` (`student` | `mentor` | `admin`), `recipientEmail`, `templateType`, `subject`, `status` (`pending` | `sent` | `failed`), `attempts`, `lastAttemptAt`, `sentAt`, `messageId`, `errorMessage`; compound unique index `{ deliveryKey: 1, recipientEmail: 1 }`.
- `Announcement.js`: `title`, `message`, `targetAudience` (`all` | `students` | `mentors` | `shortlisted` | `round2` | `round3` | `finalists`), `sendEmail`, `emailDeliverySummary`, `readBy[]` (array of `{ userId, role }` or User/Mentor ObjectIds), `createdBy`, `timestamps`.
- `Notification.js`: `scope` (`student` | `team`), `recipientUser` (ObjectId ref `User`, required when `scope === 'student'`), `recipientTeam` (ObjectId ref `Team`, required when `scope === 'team'`), `category` (`join_request` | `team_update` | `mentor_feedback` | `payment` | `round_result` | `system`), `title`, `message`, `metadata` (Mixed/structured refs), `readBy[]` (array of `User` ObjectIds tracking independent per-member read state), `timestamps`.
- `ContactMessage.js`: `name`, `email`, `subject`, `message`, `status`, `adminNotes`, `emailSentToAdmin`.
- `HackathonSettings.js`: Singleton (`key: 'default'`) containing event info, `teamSize: { min: 4, max: 5 }`, `domains[]`, `rounds[]`, `importantDates[]`, `teamRules[]`, `prizes[]`, `paymentQrPath`, `upiId`, `guidelinesPdfPath`, `round3Venue`, `contactInfo`, `publishedRounds`.
- `Counter.js`: `_id`, `seq`.

#### 6. REST API Endpoints
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Returns `{ success, message, data: { status, database, dbTarget, timestamp, uptime } }` |

#### 7. Expected Files and Folder Structure
```text
INNOVATHON-2026/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── config/
│   │   │   ├── db.js
│   │   │   └── env.js
│   │   ├── models/
│   │   │   ├── User.js
│   │   │   ├── Otp.js
│   │   │   ├── Mentor.js
│   │   │   ├── Team.js
│   │   │   ├── JoinRequest.js
│   │   │   ├── Submission.js
│   │   │   ├── Payment.js
│   │   │   ├── RoundResult.js
│   │   │   ├── EmailDeliveryLog.js
│   │   │   ├── Announcement.js
│   │   │   ├── Notification.js
│   │   │   ├── ContactMessage.js
│   │   │   ├── HackathonSettings.js
│   │   │   └── Counter.js
│   │   ├── controllers/
│   │   │   └── healthController.js
│   │   ├── routes/
│   │   │   └── healthRoutes.js
│   │   ├── middleware/
│   │   │   └── errorMiddleware.js
│   │   ├── utils/
│   │   │   ├── apiResponse.js
│   │   │   ├── AppError.js
│   │   │   └── asyncHandler.js
│   │   └── seed/
│   │       └── seed.js
│   └── uploads/
│       └── .gitkeep
└── frontend/
    ├── .env.example
    ├── package.json
    ├── index.html
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── index.css
        ├── services/
        │   └── api.js
        ├── context/
        ├── components/
        ├── layouts/
        ├── pages/
        │   └── HealthCheckPlaceholder.jsx
        └── utils/
```

#### 8. Dependencies Required
- **Backend:** `express` (v4.x), `mongoose`, `dotenv`, `cors`, `helmet`, `bcryptjs` (or `bcrypt`), `nodemon` (dev)
- **Frontend:** `react`, `react-dom`, `react-router-dom`, `axios`, `tailwindcss`, `postcss`, `autoprefixer`, `vite`, `@vitejs/plugin-react`

#### 9. Testing Procedure
1. Configure `.env` files from `.env.example` with explicit `DB_TARGET` (`atlas` or `local`).
2. **Fail-fast DB test:** Set `DB_TARGET=atlas` with an unreachable/invalid `MONGO_URI` while a local MongoDB instance is available -> start server -> verify startup **immediately aborts** (`exit code 1`) with a clear, credential-free error message and does **not** fall back to local MongoDB.
3. **Standalone topology rejection test:** Configure `DB_TARGET=local` with `MONGO_LOCAL_URI` pointing to a **standalone** `mongod` (no `replicaSet=` parameter) -> verify startup **immediately aborts** with error `"MongoDB replica set required for safe concurrent writes. See README.md."`, making the unsafe configuration impossible to run accidentally.
4. Configure valid `DB_TARGET` + replica-set URI and run `npm run seed` inside `backend/` twice to verify idempotency and confirm 1 Admin + 1 `HackathonSettings` document exist in MongoDB.
5. Inspect MongoDB collection indexes (`Team` has unique `teamNameNormalized` ONLY — no redundant unique index on `teamName`, plus unique multikey `members` and unique `leader`; `Payment` has partial unique `transactionId` for `Submitted`/`Verified`).
6. Start backend server (`npm run dev`) and call `GET http://localhost:5000/api/health` — verify HTTP `200`, `{ success: true, message, data: { database: "connected", dbTarget } }`.
7. Call an invalid route `GET /api/does-not-exist` — verify centralized 404 JSON format `{ success: false, message, data: null }`.
8. Start frontend server (`npm run dev`), open in browser, verify Tailwind renders properly, health check call succeeds without CORS or console errors.

#### 10. Completion Criteria
- Both `backend/` and `frontend/` start cleanly with zero errors when the explicitly selected database is reachable on a replica set, and backend fails fast without silent fallback when unreachable or when connected to a standalone `mongod`.
- All 14 models register their exact indexes without warnings or redundant indexes.
- Seed script is idempotent and never hardcodes credentials.
- `/api/health` passes and frontend renders live API status.
- `docs/PHASE_STATUS.md` updated.

---

### Phase 2: Student Authentication and OTP

#### 1. Objective
Implement complete student registration with 6-digit email OTP verification (10-minute TTL, max 5 attempts, resend cooldown), Student & Admin JWT authentication, forgot/reset password via OTP, student profile management, role-based access control middleware, and React authentication pages with protected routes.

#### 2. Features to Implement
- Student registration (`fullName`, `email`, `mobile`, `college`, `department`, `year`, `password`, `confirmPassword`) creating an unverified account and sending a hashed 6-digit OTP via Nodemailer.
- OTP verification with 10-minute expiry and maximum 5 failed attempts before invalidation.
- OTP resend with cooldown (e.g. 60 seconds) invalidating prior active OTPs.
- Student login (email + password, blocked until `isVerified === true`) and Admin login (email + password).
- Forgot password (sends reset OTP to registered email) and Reset password (verifies OTP + updates bcrypt-hashed password).
- Authenticated `/me` endpoint, student profile edit (`fullName`, `mobile`, `college`, `department`, `year`), and change password.
- Reusable JWT `protect` and `authorizeRoles(...roles)` middleware.
- React `AuthContext`, persistent session restore, toast notification system, Login page (with Student / Mentor / Admin tabs — Mentor tab wired in Phase 3), Apply/Register + OTP flow, Forgot/Reset Password flow, and Student Dashboard shell with Edit Profile.

#### 3. Backend Development Work
- Build `config/mailer.js` (Nodemailer SMTP transporter from `.env`, supporting local SMTP test inboxes like Mailpit/Ethereal without ever logging plaintext passwords or OTPs to stdout/files).
- Build `utils/otpHelper.js` (crypto-secure 6-digit code generator, bcrypt hash/compare, TTL calculation) and `utils/jwtHelper.js` (sign/verify token with `{ id, role }`).
- Build `middleware/authMiddleware.js` (`protect` resolving `User` or `Mentor` cleanly based on `decoded.role`, validating `isActive` and `passwordChangedAt`, plus `authorizeRoles(...roles)` and `requirePasswordChanged` middleware blocking mentors with `mustChangePassword === true` from accessing portal routes until changed).
- Build `middleware/validateMiddleware.js` wrapping `express-validator` results into standard `{ success: false, message, data: errors }` `400` responses.
- Implement `validators/authValidators.js`, `controllers/authController.js` (with `change-password` rejecting reuse of the current/temporary password and clearing `mustChangePassword = false`), and `routes/authRoutes.js`.
- Apply dedicated rate limiting on OTP and login routes (`express-rate-limit`).

#### 4. Frontend Development Work
- Create `context/AuthContext.jsx` (user state, token storage, `login`, `logout`, `refreshUser`, loading state) and `components/common/ToastProvider.jsx` (or `react-hot-toast`).
- Configure Axios request interceptor (attaches `Authorization: Bearer <token>`) and response interceptor (handles `401` session expiration cleanly).
- Build `components/routing/ProtectedRoute.jsx` (checks authentication and allowed roles; redirects unauthorized users cleanly).
- Build pages:
  - `pages/public/ApplyPage.jsx` (Student registration form + inline/step-2 OTP verification with countdown & Resend OTP button).
  - `pages/public/LoginPage.jsx` (Tabbed UI: Student, Mentor [placeholder notice until Phase 3], Admin + link to Forgot Password).
  - `pages/public/ForgotPasswordPage.jsx` (Request OTP -> Verify OTP & Set New Password).
  - `pages/student/StudentDashboard.jsx` (Dashboard shell + Profile Edit & Change Password modal/section).
  - `pages/admin/AdminDashboard.jsx` (Basic protected shell verifying Admin login & RBAC redirect).

#### 5. Database Models and Changes
- No schema restructuring needed if Phase 1 models are complete; add helper instance methods if helpful (`User.schema.methods.comparePassword`) and verify TTL index on `Otp.expiresAt`.

#### 6. REST API Endpoints
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register student & email 6-digit verification OTP |
| `POST` | `/api/auth/verify-otp` | Public | Verify registration OTP and mark student verified |
| `POST` | `/api/auth/resend-otp` | Public | Resend OTP (`verify_email` or `reset_password`) with cooldown |
| `POST` | `/api/auth/login` | Public | Login for Student (email+password) or Admin (email+password) |
| `POST` | `/api/auth/forgot-password` | Public | Send password-reset 6-digit OTP to registered email |
| `POST` | `/api/auth/reset-password` | Public | Verify reset OTP and set new password |
| `GET` | `/api/auth/me` | Auth (Any) | Return current logged-in user/mentor/admin profile |
| `PUT` | `/api/auth/profile` | Auth (`student`) | Update student editable profile fields |
| `PUT` | `/api/auth/change-password` | Auth (Any) | Change password after verifying current password |

#### 7. Expected Files and Folder Structure
- **Backend additions:**
  - `backend/src/config/mailer.js`
  - `backend/src/utils/otpHelper.js`, `backend/src/utils/jwtHelper.js`
  - `backend/src/middleware/authMiddleware.js`, `backend/src/middleware/validateMiddleware.js`, `backend/src/middleware/rateLimitMiddleware.js`
  - `backend/src/validators/authValidators.js`
  - `backend/src/controllers/authController.js`
  - `backend/src/routes/authRoutes.js`
- **Frontend additions:**
  - `frontend/src/context/AuthContext.jsx`
  - `frontend/src/services/authService.js`
  - `frontend/src/components/routing/ProtectedRoute.jsx`
  - `frontend/src/components/common/Spinner.jsx`, `Toast` setup
  - `frontend/src/pages/public/ApplyPage.jsx`, `LoginPage.jsx`, `ForgotPasswordPage.jsx`
  - `frontend/src/pages/student/StudentDashboard.jsx`, `StudentProfile.jsx`
  - `frontend/src/pages/admin/AdminDashboard.jsx`

#### 8. Dependencies Required
- **Backend:** `jsonwebtoken`, `nodemailer`, `express-validator`, `express-rate-limit`
- **Frontend:** `react-hot-toast` (or custom Tailwind toast context), `lucide-react` (clean icons)

#### 9. Testing Procedure
1. Register a new student via `POST /api/auth/register` and via the browser Apply page; confirm unverified login is blocked (`403`).
2. Test invalid OTP 5 times — verify attempt counter increments and 6th attempt is blocked (`429`/`400`).
3. Test `resend-otp` cooldown and verify new OTP works and old OTP is invalidated.
4. Login as verified Student -> access `/student/dashboard` -> edit profile -> reload page and confirm session + edits persist.
5. Attempt to access `/admin/dashboard` as Student -> verify `403`/redirect; login as seeded Admin -> verify access succeeds.
6. Run Forgot Password -> Reset Password -> login with new password and confirm old password fails.

#### 10. Completion Criteria
- Full student registration, OTP verification/expiry/attempts, login, forgot/reset password, and profile update work via API and browser.
- Role middleware strictly enforces `student` vs `admin` routes.
- Zero console/terminal errors; no plaintext OTPs or passwords stored in DB.

---

### Phase 3: Admin and Mentor Management

#### 1. Objective
Enable Admins to create and manage Mentor accounts (auto-generating unique Mentor IDs like `MEN-2026-001` and temporary passwords emailed to mentors without ever logging them), enforce mandatory first-login password change for mentors, expose a safe public Mentor ID lookup for team creation confirmation, and build the core Admin Overview (with MongoDB aggregations) and Student/Mentor management screens.

#### 2. Features to Implement
- **Admin Mentor Creation:** generates atomic sequential Mentor ID (`MEN-2026-001`), generates strong crypto-random temporary password, hashes and stores in `Mentor` with `mustChangePassword: true`, and emails credentials via Nodemailer. **Temporary passwords are NEVER logged** (not to console, error logs, or audit logs) and **NEVER returned in the API JSON response**.
- **Mentor Login & Mandatory First-Login Password Change:** Mentor logs in via `Mentor ID + password` (no self-registration). While `mustChangePassword === true`, the backend blocks all Mentor portal endpoints (except `GET /api/auth/me` and `PUT /api/auth/change-password`) with `403 Forbidden`, and the frontend forces redirect to a mandatory Change Password screen before allowing access to Mentor Dashboard. Reusing the temporary password is rejected.
- **Mentor Profile & Change Password:** Mentor views/updates safe profile fields and changes password.
- **Public Mentor Lookup (`GET /api/mentor/lookup/:mentorId`):** returns only safe fields (`mentorId`, `fullName`, `department`) so Team Leaders can verify a mentor's name before creating a team.
- **Admin Dashboard Overview:** total students, teams, mentors, plus **college-wise** and **domain-wise** counts calculated via MongoDB aggregation pipelines.
- **Admin Students Management:** searchable, filterable (college, department, year, verified status, team status) paginated student list.
- **Admin Mentors Management:** list/search mentors, activate/deactivate mentor accounts, view assigned team counts & mentor activity (feedback given, teams mentored).

#### 3. Backend Development Work
- Create `utils/idGenerator.js` using `Counter.findOneAndUpdate(..., { $inc: { seq: 1 } }, { upsert: true, new: true })` for atomic `MEN-2026-001` generation (and reusable for `INN-2026-001` in Phase 4).
- Add Mentor login endpoint in `authController.js` (`POST /api/auth/mentor/login`) supporting `mentorId` + `password`, verifying `isActive === true`, and returning `{ token, user: { ..., mustChangePassword } }`.
- Attach `requirePasswordChanged` middleware to all protected `/api/mentor/*` routes so mentors with `mustChangePassword === true` receive `403` (`{ success: false, message: "Password change required before accessing mentor portal", data: { mustChangePassword: true } }`).
- In `adminController.createMentor`, generate the temporary password in memory, bcrypt-hash it, save the Mentor record, send the credential email, and discard the plaintext variable immediately — strictly never passing it to `console.log`, logger utilities, error objects, or `res.json`.
- Create `controllers/mentorController.js` (`lookupMentorById`, `getMentorProfile`, `updateMentorProfile`) and `routes/mentorRoutes.js`.
- Create `controllers/adminController.js` (`getOverviewStats` with `$group` aggregations for college-wise & domain-wise counts, `listStudents`, `createMentor`, `listMentors`, `toggleMentorStatus`, `getMentorActivity`) and `routes/adminRoutes.js`.
- Create `validators/mentorValidators.js` and `validators/adminValidators.js`.

#### 4. Frontend Development Work
- Wire the **Mentor** tab on `LoginPage.jsx` (`mentorId` + `password`).
- Update `ProtectedRoute.jsx` so authenticated Mentors with `mustChangePassword === true` are automatically redirected to `/mentor/force-change-password` and cannot navigate to other Mentor Dashboard routes until completed.
- Create `layouts/DashboardLayout.jsx` (shared responsive sidebar/topbar shell for Admin, Mentor, and Student portals).
- Build Admin views:
  - `pages/admin/AdminOverview.jsx` (KPI cards + College-wise & Domain-wise summary tables/bars).
  - `pages/admin/AdminStudents.jsx` (Search + college/year/status filters + table).
  - `pages/admin/AdminMentors.jsx` (Create Mentor modal showing generated Mentor ID confirmation — never displaying or exposing password, mentor table with assigned teams count, activity modal, activate/deactivate toggle).
- Build Mentor views:
  - `pages/mentor/MentorForcePasswordChange.jsx` (Mandatory first-login password change screen).
  - `pages/mentor/MentorDashboard.jsx` (Welcome overview).
  - `pages/mentor/MentorProfile.jsx` (Profile details + Change Password form).

#### 5. Database Models and Changes
- Utilizes `Mentor` (`mustChangePassword: { type: Boolean, default: true }`, `passwordChangedAt`), `User`, `Team`, `Submission`, and `Counter` created in Phase 1. No breaking schema changes.

#### 6. REST API Endpoints
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/mentor/login` | Public | Authenticate mentor with `mentorId` and `password` (returns `mustChangePassword` flag) |
| `GET` | `/api/mentor/lookup/:mentorId` | Public / Auth | Safe lookup returning `{ mentorId, fullName, department }` |
| `GET` | `/api/mentor/profile` | Auth (`mentor`, password changed) | Fetch logged-in mentor profile |
| `PUT` | `/api/mentor/profile` | Auth (`mentor`, password changed) | Update non-sensitive mentor profile fields (mobile, designation) |
| `GET` | `/api/admin/overview` | Auth (`admin`) | Totals + college-wise & domain-wise MongoDB aggregations |
| `GET` | `/api/admin/students` | Auth (`admin`) | Search, filter, paginate students |
| `POST` | `/api/admin/mentors` | Auth (`admin`) | Create mentor, generate `MEN-2026-XXX` + temp password, email credentials (password never logged or returned) |
| `GET` | `/api/admin/mentors` | Auth (`admin`) | Search/list mentors with assigned teams count & activity summary |
| `PATCH` | `/api/admin/mentors/:id/status` | Auth (`admin`) | Activate or deactivate mentor account |
| `GET` | `/api/admin/mentors/:id/activity` | Auth (`admin`) | View mentor's assigned teams and feedback activity |

#### 7. Expected Files and Folder Structure
- **Backend additions:**
  - `backend/src/utils/idGenerator.js`
  - `backend/src/controllers/mentorController.js`, `backend/src/controllers/adminController.js`
  - `backend/src/routes/mentorRoutes.js`, `backend/src/routes/adminRoutes.js`
  - `backend/src/validators/mentorValidators.js`, `backend/src/validators/adminValidators.js`
- **Frontend additions:**
  - `frontend/src/layouts/DashboardLayout.jsx`
  - `frontend/src/services/mentorService.js`, `frontend/src/services/adminService.js`
  - `frontend/src/pages/admin/AdminOverview.jsx`, `AdminStudents.jsx`, `AdminMentors.jsx`
  - `frontend/src/pages/mentor/MentorForcePasswordChange.jsx`, `MentorDashboard.jsx`, `MentorProfile.jsx`

#### 8. Dependencies Required
- None beyond Phase 1 & 2 (uses Node built-in `crypto` for secure temporary password generation).

#### 9. Testing Procedure
1. Login as Admin -> open Admin Overview -> verify student/team/mentor counts and aggregations match DB.
2. Create two Mentors via Admin UI -> verify IDs increment (`MEN-2026-001`, `MEN-2026-002`), credential emails arrive in SMTP inbox, and **inspect both backend terminal logs and HTTP JSON response to confirm the temporary password is NEVER logged or returned**.
3. Call `GET /api/mentor/lookup/MEN-2026-001` -> verify only `mentorId`, `fullName`, `department` are exposed (no email/mobile/passwordHash).
4. Login as Mentor via Mentor tab with `MEN-2026-001` + temporary password:
   - Verify direct API call to `GET /api/mentor/profile` returns `403` (`mustChangePassword: true`).
   - Verify browser redirects to `/mentor/force-change-password` and blocks navigating to `/mentor/dashboard`.
   - Attempt setting the new password equal to the temporary password -> verify rejected (`400`).
   - Change to a new strong password -> verify `mustChangePassword` becomes `false`, Mentor Dashboard unlocks, and re-login works with the new password (while old temp password fails).
5. Verify Student cannot call `/api/admin/mentors` (`403`) and Mentor cannot call `/api/admin/overview` (`403`).

#### 10. Completion Criteria
- Mentors cannot self-register; Admin creation auto-generates unique sequential IDs and emails credentials without ever logging or returning temporary passwords.
- Mandatory first-login password change is enforced on both backend middleware and frontend routing.
- Mentor login, password change, and safe public Mentor ID lookup work end-to-end.
- Admin Overview aggregations and Students/Mentors lists work cleanly in UI and API.

---

### Phase 4: Team Management

#### 1. Objective
Implement the complete Team lifecycle enforcing all business rules at both the database and backend levels: team creation with live Mentor ID verification and domain selection, unique Team ID and shareable invitation link, join-by-code/link requests with no duplicates, concurrency-safe leader-only accept/reject and member removal, dynamic team size rules from `HackathonSettings` (default min 4, max 5), Admin team management/mentor reassignment, and Mentor assigned-teams view.

#### 2. Features to Implement
- **Create Team (Student -> becomes Team Leader):** requires unique team name (enforced via single normalized field `teamNameNormalized`), valid `mentorId` (displays mentor name for confirmation before submission), and one of the 4 domains from `HackathonSettings`; generates unique `teamId` (`INN-2026-001`) and `inviteCode` + shareable link (`/join/:inviteCode`).
- **One Student = One Team (Database + Backend Enforced):**
  - **`User.team` is the single authoritative source of truth** for which team a student belongs to. It is set atomically during team creation and join-request acceptance, cleared atomically on member removal, and always consistent with `Team.members` after any write completes. No other collection is queried to determine membership.
  - **Covers the leader-also-member gap:** `Team.leader` unique index prevents a student from leading two teams. The `Team.members` unique multikey index (`{ members: 1 }`) covers ALL members including the leader, preventing any student ObjectId from appearing in `Team.members` on two different teams simultaneously — whether as leader or member.
  - **Fully consistent pair:** every write that changes `Team.members` also changes `User.team` within the same atomic operation (transaction on replica set; guarded-atomic on standalone — see Backend Development Work). Reads that resolve team membership always consult `User.team` as the definitive field. Stale or partial states are treated as errors.
  - Backend guards on create-team (`User.team !== null`), send-join-request (`User.team !== null`), and accept-join-request (`User.team !== null`) reject already-teamed students before attempting DB writes, and translate any residual duplicate-key `11000` from the multikey index into a clean `409 Conflict` response.
- **Join Team (by Team ID or Invite Link):** student views team summary and sends a `JoinRequest`; prevents duplicate pending requests via partial unique index `{ team: 1, student: 1 }` (`status: 'Pending'`) and blocks joining teams at max capacity or locked teams.
- **Concurrency-Safe Leader Request Management:** only the Team Leader can view and accept/reject pending join requests. Accepting prevents concurrent requests from exceeding `max` team size:
  - **Primary path (required for production):** Uses **MongoDB multi-document transactions** (`session.withTransaction`) executing conditional team-size validation, `Team.members` push, `User.team` set, `JoinRequest` acceptance, and cancellation of the student's other pending requests as a single atomic operation. This guarantees that `User.team` and `Team.members` are always consistent: either both are updated or neither is.
  - **Local development:** A local replica set is **required** for safe concurrent writes. The `.env.example` documents `MONGO_LOCAL_URI` as a replica-set connection string (e.g. `mongodb://localhost:27017/innovathon?replicaSet=rs0`) with setup instructions in `README.md`. **Standalone `mongod` is explicitly unsupported** — `config/db.js` detects non-replica-set topology and exits with a clear error: `"MongoDB replica set required. See README.md for local replica set setup."` This eliminates the compensating-rollback path entirely, as the rollback approach cannot guarantee consistency under all failure modes (e.g. server crash between the two writes).
  - Emits student-specific notifications (`Notification`, `scope: 'student'`) on acceptance/rejection/removal and team-scoped notifications (`scope: 'team'`) on new join requests.
- **Remove Member:** Team Leader can remove a member before Round 1 submission / lock (`isLocked === false`); cannot remove themselves; atomically removes from `Team.members` and clears `User.team = null`.
- **Size Rules Enforcement:** dynamic `min`/`max` read from `HackathonSettings.teamSize` (default 4–5 including leader). UI displays live readiness indicator (e.g. `3 / 4 minimum members needed to submit Round 1`).
- **Admin Team List & Mentor Reassignment:** Admin searches/filters teams (by domain, college, round, status, payment status) and can reassign a team's mentor.
- **Mentor Assigned Teams View:** Mentor sees all teams assigned to them with leader, members, college, domain, and status.

#### 3. Backend Development Work
- Create `controllers/teamController.js` (`createTeam`, `getMyTeam`, `lookupTeamByCode`, `sendJoinRequest`, `getTeamRequests`, `respondJoinRequest`, `removeMember`, `updateTeamDomain`).
- Create `utils/transactionHelper.js` (`runWithTransaction`) that wraps `mongoose.startSession()` + `session.withTransaction(...)`. This is not a fallback helper — it assumes replica set availability and throws clearly if the session cannot be started, rather than silently downgrading to a weaker strategy.
- `config/db.js` performs a topology check after connecting. If the connected topology is `Single` (standalone), the server logs `"MongoDB replica set required for safe concurrent writes. Please configure a local replica set. See README.md."` and calls `process.exit(1)`, refusing to start in an unsafe mode.
- Create `routes/teamRoutes.js` and `validators/teamValidators.js`.
- Add read-only public settings subset endpoint (`GET /api/settings/public` returning domains and team size rules needed for team creation; full settings editor arrives in Phase 9).
- Add Admin team endpoints in `adminController.js` (`listTeams`, `getTeamDetails`, `reassignMentor`).
- Add Mentor endpoint in `mentorController.js` (`getAssignedTeams`).

#### 4. Frontend Development Work
- Build Student Team UI inside Student Dashboard:
  - `pages/student/TeamManagement.jsx`:
    - If student has no team: tabs to **Create Team** (with debounced/button Mentor ID verification displaying confirmed Mentor Name + Domain dropdown from settings) or **Join a Team** (enter Team ID or Invite Code, view pending outgoing requests).
    - If student has a team: Team Summary Card (`teamId`, `teamName`, domain, mentor details, copyable invite link button, member count progress bar against min/max), Members Table (with Remove button visible only to Leader before lock), and Join Requests Panel (visible only to Leader with Accept/Reject buttons).
  - `pages/student/JoinByLinkPage.jsx` (`/join/:inviteCode`): displays team info, prompts login/registration if unauthenticated (preserving redirect URL), and lets verified teamless student click "Request to Join".
- Build `pages/admin/AdminTeams.jsx` (Search, filters, view details drawer, reassign mentor modal).
- Build `pages/mentor/MentorTeams.jsx` (List assigned teams with leader, members, college, domain, status).

#### 5. Database Models and Changes
- Uses `Team`, `JoinRequest`, `User`, `Mentor`, `Notification`, `HackathonSettings`, `Counter`.
- **Single Normalized Team Name Index:** `Team.teamName` is stored purely as the display value (no unique index). Only `Team.teamNameNormalized` (trimmed & lowercased via pre-validate hook) carries `{ unique: true }`.
- **One-Student-One-Team DB Constraint:** `Team.members` carries a unique multikey index (`{ members: 1 }`, `{ unique: true }`) covering both leaders and members, and `Team.leader` carries `{ unique: true }`. Together these guarantee at the MongoDB layer that no student ObjectId appears in two teams in any role. `User.team` is kept strictly consistent with `Team.members` by all write paths using transactions.

#### 6. REST API Endpoints
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/settings/public` | Public | Fetch public hackathon config (domains, teamSize, etc.) |
| `POST` | `/api/teams` | Auth (`student`) | Create a team; caller becomes Leader |
| `GET` | `/api/teams/my-team` | Auth (`student`) | Get current student's team, members, mentor, and outgoing requests |
| `GET` | `/api/teams/lookup/:code` | Public / Auth | Preview team summary by `teamId` or `inviteCode` |
| `POST` | `/api/teams/join` | Auth (`student`) | Submit join request using `teamId` or `inviteCode` |
| `GET` | `/api/teams/:teamId/requests` | Auth (`student` Leader) | List pending join requests for leader's team |
| `PATCH` | `/api/teams/requests/:requestId` | Auth (`student` Leader) | Concurrency-safe accept or reject of a join request |
| `DELETE` | `/api/teams/:teamId/members/:memberId` | Auth (`student` Leader) | Remove a member before final submission |
| `GET` | `/api/mentor/teams` | Auth (`mentor`, password changed) | List teams assigned to the logged-in mentor |
| `GET` | `/api/admin/teams` | Auth (`admin`) | Search & filter all teams |
| `PATCH` | `/api/admin/teams/:id/mentor` | Auth (`admin`) | Reassign mentor to a team |

#### 7. Expected Files and Folder Structure
- **Backend additions:**
  - `backend/src/utils/transactionHelper.js`  - `backend/src/controllers/teamController.js`, `backend/src/controllers/settingsController.js` (initial public read)
  - `backend/src/routes/teamRoutes.js`, `backend/src/routes/settingsRoutes.js`
  - `backend/src/validators/teamValidators.js`
- **Frontend additions:**
  - `frontend/src/services/teamService.js`, `frontend/src/services/settingsService.js`
  - `frontend/src/pages/student/TeamManagement.jsx`, `JoinByLinkPage.jsx`
  - `frontend/src/pages/admin/AdminTeams.jsx`
  - `frontend/src/pages/mentor/MentorTeams.jsx`

#### 8. Dependencies Required
- None additional required.

#### 9. Testing Procedure
1. Student A creates a team `"Alpha Squad"`: enters invalid Mentor ID (blocked), enters valid `MEN-2026-001` (sees mentor name confirmed), selects domain, creates team -> receives `INN-2026-001` & invite link. Confirm `User.team === INN-2026-001` ObjectId for Student A immediately after creation.
2. Another student attempts to create `"  alpha squad  "` -> rejected (`409`) via the single unique index on `teamNameNormalized`; verify DB has NO redundant unique index on `teamName`.
3. **Authoritative source test:** Student A tries creating a second team -> verify backend reads `User.team !== null` and returns `400` before touching `Team`. Separately verify the `Team.leader` and `Team.members` unique indexes would also independently block the duplicate at the DB layer.
4. Students B, C, D, E, F send join requests (some via Team ID, some via `/join/:inviteCode`). Student B tries sending a duplicate request -> blocked (`409`).
5. Student B (non-leader) attempts to accept Student C -> blocked (`403`).
6. Leader accepts Students B, C, D (team now has 4/5 members). **Concurrency test (requires replica set):** send two parallel `PATCH /api/teams/requests/:id` requests simultaneously to accept Student E and Student F -> verify strictly **one** succeeds (team reaches 5 members), the other returns `409`, and **both `User.team` and `Team.members` are consistent** (no student left with `User.team` set but absent from `Team.members`, or vice versa). Check DB directly to confirm.
7. **Leader-is-also-member-of-another-team test:** while Student A leads `INN-2026-001`, send a join request from Student A's account to a different team -> verify rejected (`400`) because `User.team !== null`; also verify the `Team.members` multikey unique index would block the write independently.
8. Leader removes the 5th member -> confirm atomically within the same transaction: `Team.members` shrinks and removed student's `User.team` returns to `null`; student can now create/join another team.
9. Verify Mentor sees the assigned team and Admin can filter teams and reassign mentor.

#### 10. Completion Criteria
- Every team business rule (min/max size, 1 student = 1 team at DB & backend levels with `User.team` as authoritative source, single unique `teamNameNormalized` index, no duplicate requests, fully transactional acceptance, leader-is-also-member-of-another-team blocked at both layers, leader-only actions, mentor lookup confirmation, shareable invite link) passes API, concurrency, and browser tests.
- After every team-membership write, `User.team` and `Team.members` are verified to be consistent in the DB.

---

### Phase 5: Round 1 Submissions

#### 1. Objective
Implement Round 1 idea submissions (free round) with streaming disk file uploads (no hardcoded size limit; optional `MAX_UPLOAD_MB` env var; strict file type & extension checks for PPT/PDF/Word and optional MP4/MOV/WEBM video), protected file downloads, Mentor review and feedback, and Admin visibility into Round 1 submissions.

#### 2. Features to Implement
- **Multer Streaming Disk Upload Middleware:** streams files directly to `/uploads/submissions/round1/`, validates allowed MIME types and file extensions only, sanitizes filenames with UUIDs, and applies a size limit ONLY when `MAX_UPLOAD_MB` is set to a positive number in `.env` (empty = unlimited).
- **Round 1 Submission (Team Leader):**
  - Requires team to meet `HackathonSettings.teamSize.min` (default 4) and not exceed `max` (default 5).
  - Fields: `title`, `problemStatement`, `proposedSolution`, `innovationUniqueness`, `expectedOutcome`, required presentation/document upload (`PDF`, `PPT`, `PPTX`, `DOC`, `DOCX`), optional demo video (`MP4`, `MOV`, `WEBM`).
  - Allows updating submission until Round 1 is evaluated/shortlisted by Admin; locks member removal (`team.isLocked = true`) once submitted.
- **Protected File Access:** authenticated endpoint streams uploaded files only to owning team members, the team's assigned mentor, or an Admin (prevents unauthorized URL guessing and path traversal).
- **Mentor Review & Feedback:** Mentor views assigned teams' Round 1 submissions, downloads/views attached files, and posts structured feedback visible to the team (emitting a team-scoped `Notification` with `category: 'mentor_feedback'`).
- **Admin Round 1 View:** Admin views/searches/filters all Round 1 submissions and downloads attachments.

#### 3. Backend Development Work
- Build `middleware/uploadMiddleware.js` with configurable factory (`createUploadMiddleware({ subfolder, allowedExtensions, allowedMimeTypes })`) using `multer.diskStorage`, optional `limits.fileSize` derived from `process.env.MAX_UPLOAD_MB`, and safe file cleanup utility on validation failure.
- Build `controllers/submissionController.js` (`submitRound1`, `getTeamSubmissions`, `downloadSubmissionFile`).
- Build `routes/submissionRoutes.js` and `validators/submissionValidators.js`.
- Add Mentor endpoints (`getMentorSubmissions`, `addMentorFeedback`) in `mentorController.js` and `mentorRoutes.js`.
- Add Admin endpoint (`listRound1Submissions`) in `adminController.js`.
- Increase Express server request timeout slightly on upload routes so large streaming video uploads do not drop prematurely.

#### 4. Frontend Development Work
- Build `pages/student/Round1Submission.jsx`:
  - Checks team size eligibility (shows clear blocker alert if team has `< min` members).
  - Form for all 5 text fields + file pickers for document (required) and video (optional) with client-side extension check and Axios `onUploadProgress` progress bar.
  - Displays submitted details, downloadable uploaded files, and **Mentor Feedback** timeline for all team members (edit enabled for Leader while Round 1 is open).
- Build `pages/mentor/MentorSubmissions.jsx` (Round 1 tab): list assigned teams' Round 1 submissions, inspect full idea details, download/preview files via authorized blob fetch, submit feedback comments.
- Build `pages/admin/AdminRound1.jsx`: searchable/filterable list of Round 1 submissions with details drawer & attachment download.

#### 5. Database Models and Changes
- Uses `Submission` and `Team` (`isLocked`, `currentRound`, `status`).
- Verify unique compound index `{ team: 1, round: 1 }` on `Submission`.

#### 6. REST API Endpoints
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/submissions/round1` | Auth (`student` Leader) | Create or update Round 1 submission (`multipart/form-data`) |
| `GET` | `/api/submissions/my-team` | Auth (`student`) | Get current team's Round 1 (and later Round 2) submissions + mentor feedback |
| `GET` | `/api/submissions/:submissionId/files/:fileId` | Auth (Owning Team / Assigned Mentor / Admin) | Securely stream/download an uploaded submission file |
| `GET` | `/api/mentor/submissions` | Auth (`mentor`) | List Round 1 & Round 2 submissions for assigned teams |
| `POST` | `/api/mentor/submissions/:submissionId/feedback` | Auth (`mentor`) | Add feedback to an assigned team's submission |
| `GET` | `/api/admin/submissions` | Auth (`admin`) | List/filter submissions by `round`, `domain`, `college`, `status` |

#### 7. Expected Files and Folder Structure
- **Backend additions:**
  - `backend/src/middleware/uploadMiddleware.js`
  - `backend/src/utils/fileHelper.js`
  - `backend/src/controllers/submissionController.js`
  - `backend/src/routes/submissionRoutes.js`
  - `backend/src/validators/submissionValidators.js`
- **Frontend additions:**
  - `frontend/src/services/submissionService.js`
  - `frontend/src/pages/student/Round1Submission.jsx`
  - `frontend/src/pages/mentor/MentorSubmissions.jsx`
  - `frontend/src/pages/admin/AdminRound1.jsx`

#### 8. Dependencies Required
- **Backend:** `multer`, `uuid` (or Node built-in `crypto.randomUUID()`)
- **Frontend:** None additional required.

#### 9. Testing Procedure
1. Attempt Round 1 submission with a 3-member team -> verify blocked (`400` minimum 4 members required).
2. Attempt uploading a disallowed file (`.exe` or `.js` renamed or raw) -> verify rejected by Multer filter and no stray file left on disk.
3. Submit Round 1 as Team Leader with valid PDF/PPTX + optional MP4 video -> verify upload progress, disk streaming, DB record creation, and team member removal now locked.
4. Attempt downloading the uploaded file from an unrelated Student account -> verify `403 Forbidden`.
5. Login as assigned Mentor -> view submission, download file, post feedback -> login as Student Member and verify feedback appears.
6. Verify Admin can see and filter Round 1 submissions.

#### 10. Completion Criteria
- Streaming uploads work without artificial size caps (and respect `MAX_UPLOAD_MB` when configured).
- All uploaded files are access-controlled.
- Round 1 submission, mentor feedback, and admin listing work cleanly end-to-end.

---

### Phase 6: Payments and Round 2 / Round 3 Management

#### 1. Objective
Implement Admin Round 1 shortlisting with on-the-spot per-team (or batch) payment amount assignment, the Payment Service Layer with static UPI QR flow and manual Admin verification, payment-gated Round 2 submissions and Mentor review, and Admin Round 3 selection & Finalist management (including Round 3 venue/instructions screen for selected teams).

#### 2. Features to Implement
- **Payment Service Layer (`services/paymentService.js`):** defines provider interface (`initiatePayment`, `submitProof`, `verifyPayment`, `rejectPayment`, `getPaymentStatus`) with `ManualUpiPaymentProvider` implementation so Razorpay can be dropped in later with zero changes to routes/controllers.
- **Admin Round 1 Shortlisting & Dynamic Payment Amount:**
  - Admin shortlists a single team or a batch of teams from Round 1 and enters the exact payment amount on the spot (amount is NOT fixed in `HackathonSettings`).
  - Shortlisted team transitions to `Qualified for Next Round`, `paymentAmount = <adminAmount>`, `paymentStatus = 'Pending'`, and a `RoundResult` (`Round 1`) record is upserted.
  - Non-shortlisted teams can be marked `Not Selected`.
- **UPI QR Upload (Admin Settings):** Admin uploads the static UPI QR image (and optional UPI ID / payment note) in Settings.
- **Team Payment Submission (Team Leader):**
  - Shortlisted team sees the exact admin-set amount and the admin-uploaded QR code.
  - Leader submits `transactionId` (trimmed & uppercased) and uploads payment screenshot (image: PNG, JPG, JPEG, WEBP), creating a `Payment` document with `status: 'Submitted'`.
  - If Admin rejects with a reason, the prior `Payment` record remains preserved as `status: 'Rejected'` for audit history, and the Leader can submit a **new** `Payment` attempt with a new `transactionId` and screenshot.
  - **Duplicate Transaction ID Prevention:** a MongoDB **partial unique index** on `{ transactionId: 1 }` filtered to `status: { $in: ['Submitted', 'Verified'] }` (paired with backend pre-check) blocks reusing any already-submitted or verified transaction ID while permitting resubmission after rejection.
- **Admin Payment Verification:** Admin views pending/submitted payments, inspects uploaded screenshot via protected endpoint, and marks `Verified` or `Rejected` (with reason), emitting a team-scoped `Notification` (`scope: 'team'`, `category: 'payment'`).
- **Round 2 Submission (Gated on Verified Payment):**
  - Strictly blocked unless `team.paymentStatus === 'Verified'` and team is shortlisted for Round 2.
  - Fields: `languages`, `frameworks`, `toolsTechnologies`, `implementationApproach`, `technicalArchitecture`, plus technical document/archive upload (`PDF`, `PPT`, `PPTX`, `DOC`, `DOCX`).
  - Mentor reviews Round 2 submissions and provides feedback.
- **Round 3 Selection & Finalists Management:**
  - Admin reviews Round 2 submissions, selects teams for Round 3 (`Qualified for Next Round` / `Selected`, `currentRound = 3`), and later designates `Finalist` / final winners.
  - Admin configures Round 3 venue, reporting time, date, and 24-hour instructions in Settings.
  - Selected Round 3 teams see the **Round 3 Info** screen in Student Dashboard.

#### 3. Backend Development Work
- Build `services/paymentService.js` (abstract provider contract + `ManualUpiPaymentProvider`).
- Build `controllers/paymentController.js` (`getMyTeamPayment`, `submitPaymentProof`, `getPaymentScreenshot`, `listAllPayments`, `verifyOrRejectPayment`) and `routes/paymentRoutes.js` + `validators/paymentValidators.js`.
- Extend `submissionController.js` & `submissionRoutes.js` with `POST /api/submissions/round2` (verifying `team.paymentStatus === 'Verified'`).
- Extend `adminController.js` & `adminRoutes.js` with:
  - `shortlistRound1Teams` (single or batch team IDs + payment amount, or mark `Not Selected`)
  - `evaluateRound2Teams` (select for Round 3 or mark `Not Selected`)
  - `manageRound3Finalists` (mark `Finalist` / `Selected` / `Not Selected` + optional prize/rank)
- Extend `settingsController.js` & `settingsRoutes.js` with `POST /api/settings/payment-qr` (image upload) and `PUT /api/settings/round3-venue`.

#### 4. Frontend Development Work
- **Student Dashboard:**
  - `pages/student/PaymentPage.jsx`: shows payment requirement status, exact admin-set ₹ amount, QR code image, transaction ID form, screenshot uploader, current status badge (`Pending` / `Submitted` / `Verified` / `Rejected` with rejection reason & resubmit option).
  - `pages/student/Round2Submission.jsx`: locked banner until Payment is `Verified`; once unlocked, renders all 5 technical fields + file upload + Mentor Round 2 feedback section.
  - `pages/student/Round3Info.jsx`: displays Round 3 confirmation status, venue name/address, reporting time, date, and 24-hour hackathon instructions loaded from `HackathonSettings`.
- **Mentor Dashboard:**
  - Upgrade `MentorSubmissions.jsx` with Round 1 / Round 2 tabs so mentors review and comment on Round 2 submissions.
- **Admin Dashboard:**
  - `pages/admin/AdminRoundManagement.jsx`: unified round pipeline tabs:
    - Tab 1 (Round 1): select one or multiple teams -> "Shortlist & Set Payment Amount" modal -> enter exact ₹ amount; or mark `Not Selected`.
    - Tab 2 (Payments): list payments with filter (`Submitted`, `Verified`, `Rejected`), inspect screenshot modal, click Verify or Reject (with reason).
    - Tab 3 (Round 2): view Round 2 submissions -> select teams for Round 3 or mark `Not Selected`.
    - Tab 4 (Round 3 & Finalists): view Round 3 teams -> mark `Finalist` / Final status.
  - QR Upload & Round 3 Venue settings cards (integrated into `AdminSettings.jsx`).

#### 5. Database Models and Changes
- Uses `Payment`, `Team`, `Submission`, `RoundResult`, `Notification`, `HackathonSettings`.
- **Partial Unique Index on `Payment.transactionId`:**
  ```js
  PaymentSchema.index(
    { transactionId: 1 },
    {
      unique: true,
      partialFilterExpression: {
        transactionId: { $type: 'string' },
        status: { $in: ['Submitted', 'Verified'] },
      },
    }
  );
  ```
  - Rejected attempts (`status: 'Rejected'`) are excluded from the partial index, preserving full attempt history and allowing the team to submit a fresh `transactionId`.
  - Any attempt (same team or different team) to submit a `transactionId` that is already `Submitted` or `Verified` fails cleanly at both validation and database index levels (`409 Conflict`).

#### 6. REST API Endpoints
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/admin/rounds/round1/shortlist` | Auth (`admin`) | Shortlist single/batch teams with exact `paymentAmount` or mark `Not Selected` |
| `POST` | `/api/settings/payment-qr` | Auth (`admin`) | Upload static UPI QR image |
| `GET` | `/api/settings/payment-qr` | Auth (Shortlisted Student / Admin) | Retrieve payment QR image |
| `GET` | `/api/payments/my-team` | Auth (`student`) | Get team's payment amount, QR URL, status, and history |
| `POST` | `/api/payments/submit` | Auth (`student` Leader) | Submit `transactionId` + screenshot image (`multipart/form-data`) |
| `GET` | `/api/payments/:paymentId/screenshot` | Auth (Owning Team / Admin) | Protected download/view of payment screenshot |
| `GET` | `/api/admin/payments` | Auth (`admin`) | List/filter all payment submissions |
| `PATCH` | `/api/admin/payments/:paymentId/verify` | Auth (`admin`) | Mark payment `Verified` or `Rejected` (with `rejectionReason`) |
| `POST` | `/api/submissions/round2` | Auth (`student` Leader, Verified Payment) | Create/update Round 2 submission (`multipart/form-data`) |
| `POST` | `/api/admin/rounds/round2/evaluate` | Auth (`admin`) | Select teams for Round 3 or mark `Not Selected` |
| `POST` | `/api/admin/rounds/round3/evaluate` | Auth (`admin`) | Manage Finalists / Final winners |

#### 7. Expected Files and Folder Structure
- **Backend additions:**
  - `backend/src/services/paymentService.js`
  - `backend/src/controllers/paymentController.js`
  - `backend/src/routes/paymentRoutes.js`
  - `backend/src/validators/paymentValidators.js`
- **Frontend additions:**
  - `frontend/src/services/paymentService.js`
  - `frontend/src/pages/student/PaymentPage.jsx`, `Round2Submission.jsx`, `Round3Info.jsx`
  - `frontend/src/pages/admin/AdminRoundManagement.jsx`

#### 8. Dependencies Required
- None additional required.

#### 9. Testing Procedure
1. Admin uploads a UPI QR image in Settings.
2. Admin shortlists Team A with `paymentAmount: 500` and Team B with `paymentAmount: 750` (proving per-team dynamic amount); marks Team C `Not Selected`.
3. Team A Leader tries submitting Round 2 before paying -> verify `403 Forbidden`.
4. Team A Leader views Payment screen (sees ₹500 + QR), submits `transactionId: "UTR20260001"` + screenshot -> status becomes `Submitted`.
5. **Duplicate active transaction ID test:** Team B Leader attempts submitting `"utr20260001"` (same ID, lowercase) while Team A's payment is `Submitted` -> verify rejected (`409 Conflict`) via partial unique index.
6. **Rejection & resubmission test:** Admin rejects Team A's payment with reason `"Blurry screenshot"` -> verify rejected record stays in history, Team A sees reason and submits a **new** `transactionId: "UTR20260002"` + screenshot -> succeeds -> Admin verifies payment.
7. **Duplicate verified transaction ID test:** Team B Leader attempts submitting `"UTR20260002"` (Team A's verified ID) -> verify rejected (`409 Conflict`).
8. Team A Leader now submits Round 2 -> succeeds; assigned Mentor views Round 2 submission and adds feedback.
9. Admin selects Team A for Round 3 -> Team A views Round 3 Info screen with venue, reporting time, and 24-hour instructions.

#### 10. Completion Criteria
- Payment module runs cleanly through `PaymentService` abstraction.
- Per-team/batch dynamic amount works without hardcoding in settings.
- Partial unique index on `Payment.transactionId` blocks reusing `Submitted`/`Verified` IDs while cleanly supporting resubmission with a new ID after rejection.
- Round 2 is strictly locked until `paymentStatus === 'Verified'`.
- End-to-end Round 1 -> Payment -> Round 2 -> Round 3 workflow passes API and browser verification.

---

### Phase 7: Results and Email Notifications

#### 1. Objective
Implement per-round results confirmation with per-recipient email delivery tracking and idempotent failed-only retries, per-round public publish/unpublish toggles, the public Results API and page (strictly showing published data only), the Admin Email Center & Announcements system, and a clearly structured Notification system covering student-specific notifications, team-scoped notifications, and general announcements.

#### 2. Features to Implement
- **HTML Email Templates (`utils/emailTemplates.js`):** clean, responsive branded HTML email templates for:
  - Student OTP Verification & Password Reset (upgrade Phase 2 emails to unified branded template)
  - Mentor Account Credentials (never logged)
  - Round 1 / Round 2 / Round 3 / Final Selection & Advancement (including payment instructions & exact amount when shortlisted after Round 1, or Round 3 venue info when selected for Round 3)
  - Rejection (`Not Selected`)
  - Payment Verified / Payment Rejected
  - General Admin Announcements
- **Per-Recipient Email Delivery Tracking & Idempotent Retry (`EmailDeliveryLog`):**
  - Every outbound round-confirmation email or Admin Email Center campaign creates an individual `EmailDeliveryLog` entry per recipient keyed by `(deliveryKey, recipientEmail)` with `status: 'pending' | 'sent' | 'failed'`, `attempts`, `sentAt`, `messageId`, and `errorMessage`.
  - **Accurate Partial-Failure Reporting:** When confirming a round or running a campaign, if some recipients succeed and others fail (e.g. SMTP rejection/timeout), each recipient's exact outcome is recorded independently. The parent `RoundResult.emailDeliverySummary` (and `Announcement.emailDeliverySummary`) computes `{ total, sent, failed, status }` where `status` is `'sent'` ONLY when `failed === 0 && sent === total`, `'partial'` when some succeed and some fail, and `'failed'` when all fail — **never marking a batch/round as fully sent when any recipient failed**.
  - **Failed-Only Retry Without Duplicates:** Admin can trigger **Retry Failed Emails** for a round or campaign. The service queries ONLY `EmailDeliveryLog` documents with `status: 'failed'` (never re-sending to recipients already marked `'sent'`), increments `attempts`, and updates `emailDeliverySummary` accordingly.
- **Per-Round Publish Toggles:** Admin independently toggles visibility for `Round 1`, `Round 2`, `Round 3`, and `Final`. Unpublished rounds NEVER appear in `GET /api/results`.
- **Public Results API & Page:** sections/tabs for Round 1, Round 2, Round 3, and Final; search by `Team Name` or `Team ID`; displays `teamName`, `teamId`, `college`, `mentorName`, and `status` — strictly published rounds only.
- **Admin Email Center:** compose and send targeted emails/announcements to audiences (`all`, `students`, `mentors`, `shortlisted`, `round2`, `round3`, `finalists`, or specific team), inspect per-recipient delivery logs (`sent` vs `failed` with error reasons), and click **Retry Failed** for any partial/failed batch.
- **Clear Three-Tier Notification Architecture (Storage & Retrieval):**
  1. **Student-Specific Notifications (`Notification` collection, `scope: 'student'`, `recipientUser: userId`):** personal lifecycle events such as join request accepted/rejected, removed from team, or direct account alerts.
  2. **Team-Scoped Notifications (`Notification` collection, `scope: 'team'`, `recipientTeam: teamId`):** shared team events such as new join request received, Round 1/2 submission confirmation, mentor feedback posted, shortlisted with payment amount, payment verified/rejected, Round 3 selected, or round results confirmed. Stores `readBy[]` (array of `User` ObjectIds) so each team member tracks their own read/unread state independently.
  3. **General Announcements (`Announcement` collection, `targetAudience`):** Admin broadcasts targeted by audience (`all`, `students`, `mentors`, `shortlisted`, `round2`, `round3`, `finalists`) with per-user `readBy[]` tracking.
  - **Unified Retrieval (`GET /api/results/notifications`):** queries and merges (a) `Notification` where `scope === 'student' && recipientUser === req.user._id`, (b) `Notification` where `scope === 'team' && recipientTeam === req.user.team` (when user belongs to a team), and (c) `Announcement` matching the user's derived audience tags (based on role + team progression stage), sorted newest-first with pagination, `sourceType` (`student` | `team` | `announcement`), computed `isRead` boolean for the requesting user, and total `unreadCount`. Supports `PATCH /api/results/notifications/:sourceType/:id/read` and `PATCH /api/results/notifications/read-all`.

#### 3. Backend Development Work
- Build `utils/emailTemplates.js` and `services/emailService.js`:
  - Supports throttled/batched sending (e.g. concurrency chunks of 5) with per-recipient `Promise.allSettled` error isolation.
  - Upserts/reads `EmailDeliveryLog` per `(deliveryKey, recipientEmail)` so recipients with `status: 'sent'` are skipped automatically on re-runs or retries.
  - Exposes `dispatchBatchEmails(...)`, `retryFailedBatchEmails({ round | batchId })`, and `recalculateDeliverySummary(...)`.
- Build `services/notificationService.js` with clean helpers (`notifyStudent`, `notifyTeam`, `getUnifiedNotificationsForUser`, `markNotificationRead`, `markAllNotificationsRead`) reused by Phases 4–7 controllers.
- Build `controllers/resultController.js` (`getPublicResults`, `getMyTeamResults`, `getNotifications`, `markNotificationRead`, `markAllNotificationsRead`, `confirmRoundAndNotify`, `retryRoundFailedEmails`, `getRoundEmailLogs`, `toggleRoundPublish`) and `routes/resultRoutes.js`.
- Build announcement & email center endpoints in `adminController.js` (`sendEmailCampaign`, `retryCampaignFailedEmails`, `getEmailDeliveryLogs`, `listAnnouncements`).
- Wire automatic payment status emails + team notifications inside `paymentController.js` when Admin verifies or rejects a payment.

#### 4. Frontend Development Work
- Build `pages/public/ResultsPage.jsx`: Round 1 / Round 2 / Round 3 / Final tabs, search bar (Team Name or Team ID), clean result cards/table showing Team Name, Team ID, College, Mentor Name, Status badge; shows friendly "Results not yet published" empty state for unpublished rounds.
- Build `pages/admin/AdminEmailCenter.jsx`:
  - Tab 1 (**Confirm & Publish Rounds**): publish toggle switches, "Confirm Round & Send Emails" confirmation modal, live per-round delivery status badge (`Not Sent` / `Sent` / `Partial (X failed)` / `Failed`), expandable per-recipient delivery log drawer, and **Retry Failed Emails** button whenever `failed > 0`.
  - Tab 2 (**Email & Announcement Composer**): template selector, audience filter, subject, message body, announcement history with per-batch delivery summary and **Retry Failed** action.
- Enhance Student Dashboard with `pages/student/StudentNotifications.jsx`: unread badge counter, filter tabs (`All`, `Personal`, `Team`, `Announcements`), mark-as-read / mark-all-read actions, visual team status timeline, and published results view.

#### 5. Database Models and Changes
- Uses `RoundResult` (with `emailDeliverySummary`), `EmailDeliveryLog`, `Announcement`, `Notification`, `HackathonSettings.publishedRounds`, and `Team`.
- Compound unique index `{ deliveryKey: 1, recipientEmail: 1 }` on `EmailDeliveryLog` guarantees idempotent retries without duplicate sends.

#### 6. REST API Endpoints
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/results` | Public | Query published results (`?round=Round 1&search=...`) |
| `GET` | `/api/results/my-team` | Auth (`student`) | Get logged-in student's team published results & status timeline |
| `GET` | `/api/results/notifications` | Auth (`student`, `mentor`) | Unified paginated feed merging student-specific notifications, team notifications, and eligible general announcements + `unreadCount` |
| `PATCH` | `/api/results/notifications/:sourceType/:id/read` | Auth (`student`, `mentor`) | Mark a single notification or announcement as read for the current user |
| `PATCH` | `/api/results/notifications/read-all` | Auth (`student`, `mentor`) | Mark all visible notifications/announcements as read for the current user |
| `POST` | `/api/admin/rounds/:round/confirm` | Auth (`admin`) | Confirm round results, dispatch per-recipient emails, record `EmailDeliveryLog`, and emit team notifications |
| `POST` | `/api/admin/rounds/:round/retry-failed-emails` | Auth (`admin`) | Retry ONLY `failed` email deliveries for the specified round (skips `sent` recipients) |
| `GET` | `/api/admin/rounds/:round/email-logs` | Auth (`admin`) | Inspect per-recipient email delivery logs & failure reasons for a round |
| `PATCH` | `/api/admin/rounds/:round/publish` | Auth (`admin`) | Toggle public visibility (`published: true/false`) for a round |
| `POST` | `/api/admin/emails/send` | Auth (`admin`) | Send targeted email campaign with per-recipient tracking & optionally save as `Announcement` |
| `POST` | `/api/admin/emails/:batchId/retry-failed` | Auth (`admin`) | Retry ONLY failed recipients for a specific email campaign |
| `GET` | `/api/admin/announcements` | Auth (`admin`) | View sent announcements and per-batch delivery summaries |

#### 7. Expected Files and Folder Structure
- **Backend additions:**
  - `backend/src/utils/emailTemplates.js`
  - `backend/src/services/emailService.js`
  - `backend/src/services/notificationService.js`
  - `backend/src/controllers/resultController.js`
  - `backend/src/routes/resultRoutes.js`
- **Frontend additions:**
  - `frontend/src/services/resultService.js`
  - `frontend/src/pages/public/ResultsPage.jsx`
  - `frontend/src/pages/admin/AdminEmailCenter.jsx`
  - `frontend/src/pages/student/StudentNotifications.jsx`

#### 8. Dependencies Required
- None additional required (uses `nodemailer`).

#### 9. Testing Procedure
1. **Partial email failure & failed-only retry test:** Confirm Round 1 with 3 recipients where 1 recipient fails SMTP delivery (simulated via invalid recipient / test failure injection) -> verify `EmailDeliveryLog` stores 2 `sent` and 1 `failed` with `errorMessage`, `RoundResult.emailDeliverySummary.status` is `'partial'` (NOT `'sent'`). Fix the failing condition and call `POST /api/admin/rounds/Round%201/retry-failed-emails` -> verify ONLY the 1 previously failed recipient receives an email (zero duplicates to the 2 already-sent recipients) and summary transitions to `'sent'`.
2. Verify unpublished Round 1 results return empty / unpublished state on `GET /api/results?round=Round%201`.
3. Toggle Round 1 `published = true` -> open `/results` in browser without logging in -> verify only published Round 1 teams appear with Team Name, College, Mentor Name, Status; search by `Team ID` and partial `Team Name`.
4. Toggle Round 1 `published = false` -> verify results disappear immediately from public view.
5. **Three-tier notifications test:**
   - Trigger a student-specific notification (e.g. join accepted), a team notification (e.g. mentor feedback / payment verified), and a general audience announcement (e.g. `shortlisted`).
   - Verify Student A (in shortlisted team) sees all three; Student B (same team) sees the team notification and announcement (not Student A's personal notification); Student C (non-shortlisted team) does NOT see the `shortlisted` announcement.
   - Student A marks the team notification as read -> verify it becomes read for Student A while remaining **unread** for teammate Student B.

#### 10. Completion Criteria
- Unpublished results never leak via API or UI.
- Per-recipient email delivery tracking accurately reflects partial failures and supports idempotent failed-only retries with zero duplicate deliveries.
- Student-specific, team-scoped, and general announcement storage, filtering, and independent read-state retrieval work end-to-end.
- Public Results search and Admin Email Center work smoothly in API and browser.

---

### Phase 8: CSV/PDF Exports and Guidelines

#### 1. Objective
Implement CSV (`json2csv`) and branded PDF (`PDFKit`) export capabilities for every Admin data list (respecting active search/filter criteria), plus Admin Guidelines PDF upload and dynamic fallback PDF generation for public download.

#### 2. Features to Implement
- **Universal Export Service (`services/exportService.js`):**
  - `generateCsv(rows, fields)`: converts flattened records to RFC-4180 CSV with UTF-8 BOM for clean Excel opening and formula-injection sanitization (prefixing cells starting with `=`, `+`, `-`, `@`).
  - `generatePdf(title, subtitle, columns, rows)`: generates clean, branded multi-page PDFKit reports (INNOVATHON 2026 header, Craffix Web Technologies organizer attribution, Sri Ramakrishna Institute of Technology, Coimbatore host institution subtitle, generation timestamp, active filter summary, alternating row shading, page numbers).
- **Every Admin List Exportable (CSV & PDF):**
  1. Students (`students`)
  2. Teams (`teams`)
  3. Mentors (`mentors`)
  4. Round 1 Submissions (`round1-submissions`)
  5. Payments (`payments`)
  6. Round 2 Submissions (`round2-submissions`)
  7. Round 3 / Finalists (`round3-finalists`)
  8. Round Results (`results`)
  9. Contact Messages (`contact-messages`)
- **Guidelines PDF Management:**
  - Admin can upload an official Guidelines PDF (`POST /api/settings/guidelines`).
  - Public endpoint (`GET /api/settings/guidelines/download`) serves the uploaded PDF, OR automatically generates a formatted INNOVATHON 2026 Guidelines PDF via `PDFKit` from `HackathonSettings` (about, domains, 3 rounds, important dates, team rules, prizes, contact info) if Admin hasn't uploaded a custom file yet.

#### 3. Backend Development Work
- Build `services/exportService.js` (CSV + PDFKit table renderer + Guidelines PDF generator).
- Build `controllers/exportController.js` handling `GET /api/admin/export/:resource?format=csv|pdf&...filters` (reusing the exact query filter helpers from `adminController` so exported files match on-screen filters).
- Add export route in `adminRoutes.js`.
- Add Guidelines upload & public download endpoints in `settingsController.js` & `settingsRoutes.js`.

#### 4. Frontend Development Work
- Build reusable `components/common/ExportButtons.jsx` (`Export CSV` and `Export PDF` buttons that fetch authenticated `blob` responses via Axios and trigger browser file download with descriptive filenames like `innovathon-teams-2026-11-18.pdf`).
- Embed `ExportButtons` in every Admin list page (Students, Teams, Mentors, Round 1, Payments, Round 2, Round 3/Finalists, Results, Contact Messages), forwarding current search/filter state.
- Add Guidelines PDF upload & preview/download controls in Admin Settings.

#### 5. Database Models and Changes
- Uses `HackathonSettings.guidelinesPdfPath` and all existing collections (read-only queries for export).

#### 6. REST API Endpoints
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/export/:resource` | Auth (`admin`) | Export any list (`students`, `teams`, `mentors`, `round1-submissions`, `payments`, `round2-submissions`, `round3-finalists`, `results`, `contact-messages`) as `format=csv` or `format=pdf` |
| `POST` | `/api/settings/guidelines` | Auth (`admin`) | Upload custom Guidelines PDF (`multipart/form-data`, PDF only) |
| `GET` | `/api/settings/guidelines/download` | Public | Download Guidelines PDF (uploaded file or auto-generated fallback) |

#### 7. Expected Files and Folder Structure
- **Backend additions:**
  - `backend/src/services/exportService.js`
  - `backend/src/controllers/exportController.js`
- **Frontend additions:**
  - `frontend/src/components/common/ExportButtons.jsx`
  - `frontend/src/utils/downloadBlob.js`

#### 8. Dependencies Required
- **Backend:** `json2csv`, `pdfkit`
- **Frontend:** None additional required.

#### 9. Testing Procedure
1. Test `GET /api/settings/guidelines/download` before uploading a custom PDF -> verify valid auto-generated PDF opens cleanly.
2. Upload a custom Guidelines PDF as Admin -> download again -> verify uploaded PDF is served.
3. For each of the 9 Admin lists, click **Export CSV** and **Export PDF** in the browser -> verify non-empty downloads, valid CSV parsing, readable PDF formatting, and filter parity (filtered list exports only matching rows).
4. Verify non-Admin roles receive `403 Forbidden` on `/api/admin/export/*`.

#### 10. Completion Criteria
- All 9 Admin lists export accurately to both CSV and PDF.
- CSV export neutralizes spreadsheet formula injection.
- Guidelines PDF download works both before and after Admin upload.

---

### Phase 9: Public Pages and Responsive UI

#### 1. Objective
Deliver the complete, polished, responsive, and accessible public website (Home, Apply, Results, Login, Contact Us) driven 100% dynamically from `HackathonSettings`, complete the Admin Settings management page and Contact Messages inbox, and polish visual consistency across all student, mentor, and admin screens.

#### 2. Features to Implement
- **Public Navbar & Footer:**
  - Navbar: Logo, `Home`, `Apply`, `Results`, `Login`, `Contact Us` (plus contextual `Dashboard` / `Logout` button when logged in, and responsive mobile hamburger drawer).
  - Footer: Logo, About summary, Contact details, Social links — all loaded from `HackathonSettings`.
- **Home Page (100% Settings-Driven):**
  - Hero Banner: Event name, logo, tagline, primary `Apply Now` CTA, secondary `Download Guidelines PDF` button.
  - About Section (Craffix Web Technologies organizer profile & Sri Ramakrishna Institute of Technology, Coimbatore host institution).
  - Four Domains cards.
  - Three Rounds roadmap (highlighting Round 1 Free, Round 2 Shortlisted + Payment, Round 3 24-Hour Offline Finals).
  - Important Dates timeline.
  - Team Rules section (reflecting dynamic min/max team size).
  - Prizes showcase.
- **Contact Us Page:**
  - Company name, address, email, phone, Google Maps embed iframe, social links (all from `HackathonSettings`).
  - Contact Form (`name`, `email`, `subject`, `message`) validated, saved to `ContactMessage` collection, and emailed to Admin.
- **Full Admin Settings Page:**
  - Edit event branding/banner, About text, 4 domains, 3 rounds, important dates, team rules, prizes, team size (min/max), payment QR image, guidelines PDF, Round 3 venue/reporting time/24-hour instructions, and Contact Us / Map / Social links.
- **Admin Contact Messages Inbox:**
  - View, search, filter (`New`, `Read`, `Replied`), add notes, update status, and export Contact Messages.
- **UI/UX & Accessibility Polish:**
  - Responsive layouts across mobile (375px), tablet (768px), and desktop (1280px+).
  - Loading skeletons, empty states, error boundaries, form inline errors, accessible ARIA labels, keyboard navigation, and focus rings.

#### 3. Backend Development Work
- Build `controllers/contactController.js` (`submitContactMessage`, `listContactMessages`, `updateContactMessageStatus`) and `routes/contactRoutes.js` + `validators/contactValidators.js`.
- Complete `controllers/settingsController.js` (`getPublicSettings`, `getAdminSettings`, `updateSettings`, `uploadLogo`) and `validators/settingsValidators.js` (validate min <= max team size, valid URLs, sanitize Google Maps embed URL to allow only safe `https://www.google.com/maps/embed` prefixes).

#### 4. Frontend Development Work
- Build `layouts/PublicLayout.jsx` (`Navbar.jsx`, `Footer.jsx`) and `context/SettingsContext.jsx` (fetches `/api/settings/public` once and shares across public pages).
- Build `pages/public/HomePage.jsx` and `pages/public/ContactPage.jsx`.
- Build `pages/admin/AdminSettings.jsx` (tabbed settings editor: General & Branding, Domains & Rounds, Dates & Rules & Prizes, Team & Venue, Payment QR & Guidelines PDF, Contact & Social) and `pages/admin/AdminContacts.jsx`.
- Polish `ApplyPage`, `ResultsPage`, `LoginPage`, and all Dashboard layouts for responsiveness, accessibility, loading skeletons, and error boundary (`components/common/ErrorBoundary.jsx`).

#### 5. Database Models and Changes
- Uses `ContactMessage` and `HackathonSettings`. No schema changes required.

#### 6. REST API Endpoints
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/settings/public` | Public | Full public settings for Home, Contact, Footer, Guidelines |
| `GET` | `/api/admin/settings` | Auth (`admin`) | Full settings document for Admin editor |
| `PUT` | `/api/admin/settings` | Auth (`admin`) | Update hackathon settings (dates, domains, rules, prizes, team size, venue, contact) |
| `POST` | `/api/settings/logo` | Auth (`admin`) | Upload event/organizer logo image |
| `POST` | `/api/contact` | Public (Rate-limited) | Save contact message to DB and email Admin |
| `GET` | `/api/contact` | Auth (`admin`) | List/filter contact messages |
| `PATCH` | `/api/contact/:id` | Auth (`admin`) | Update status (`Read` / `Replied`) & admin notes |

#### 7. Expected Files and Folder Structure
- **Backend additions:**
  - `backend/src/controllers/contactController.js`
  - `backend/src/routes/contactRoutes.js`
  - `backend/src/validators/contactValidators.js`, `backend/src/validators/settingsValidators.js`
- **Frontend additions:**
  - `frontend/src/context/SettingsContext.jsx`
  - `frontend/src/layouts/PublicLayout.jsx`
  - `frontend/src/components/public/Navbar.jsx`, `Footer.jsx`
  - `frontend/src/components/common/ErrorBoundary.jsx`, `Skeleton.jsx`
  - `frontend/src/pages/public/HomePage.jsx`, `ContactPage.jsx`
  - `frontend/src/pages/admin/AdminSettings.jsx`, `AdminContacts.jsx`

#### 8. Dependencies Required
- None additional required.

#### 9. Testing Procedure
1. Load Home page at desktop (1280px) and mobile (375px) -> verify all sections render from `HackathonSettings`, Guidelines PDF downloads, and Apply Now navigates to `/apply`.
2. Update an important date, prize, and domain description in Admin Settings -> reload Home page -> verify live changes appear immediately.
3. Submit Contact Us form -> verify DB record created, Admin receives email, and message appears in Admin Contact Messages inbox (and exports via CSV/PDF).
4. Test responsive nav drawer, keyboard tab order, and zero console/network errors across all public and dashboard pages.

#### 10. Completion Criteria
- All public pages match `PROJECT_SPEC.md` and dynamically reflect `HackathonSettings`.
- Contact Us saves to DB and emails Admin.
- UI is responsive, accessible, and free of console warnings/errors.

---

### Phase 10: Security, Testing and Final Verification

#### 1. Objective
Harden application security across the full stack, build automated backend tests (Jest + Supertest covering Auth and Team rules), deliver an importable Postman collection for all API groups, execute a complete end-to-end walkthrough of the full hackathon lifecycle in the browser, verify production builds, and produce a comprehensive Bug/Gap Report against `PROJECT_SPEC.md`.

#### 2. Features to Implement
- **Security Hardening Pass:**
  - Enable `express-mongo-sanitize` globally to block NoSQL operator injection (`$gt`, `$ne`, `.`).
  - Audit `helmet` headers (configured safely for images/PDFs/Google Maps embed CSP).
  - Verify strict `cors` origin allowlist from `FRONTEND_URL` env var.
  - Verify tiered `express-rate-limit` policies (strict on `/api/auth/login`, `/api/auth/register`, `/api/auth/verify-otp`, `/api/auth/resend-otp`, `/api/auth/forgot-password`, `/api/contact`; moderate globally on `/api/*`).
  - Audit every route for `protect` + `authorizeRoles` + `express-validator` coverage.
  - Audit file upload and download endpoints for path traversal (`path.basename` + resolved-path prefix verification), MIME/extension matching, and RBAC ownership checks.
  - Audit repository for zero hardcoded secrets, clean `.gitignore`, accurate `.env.example` files.
- **Automated Test Suite (Jest + Supertest):**
  - Auth & Mentor tests: student register, OTP verification (valid, wrong, >5 attempts lockout, expired), OTP resend cooldown, unverified login rejection, student/mentor/admin login, forgot/reset password, RBAC `401`/`403` enforcement, **mandatory mentor first-login password change gate (`403` until changed, rejecting temp-password reuse)**, and verification that mentor creation never logs or returns temporary passwords.
  - Team rules & concurrency tests: create team with mentor lookup, **single unique `teamNameNormalized` enforcement** (case-insensitive collision check), **`User.team` as authoritative source** (create-team and join-request blocked when `User.team !== null`), **one-student-one-team at DB level for both leader and member roles** (verify `Team.leader` unique index + `Team.members` multikey unique index each independently block the duplicate), join by code & invite link, duplicate join request prevention, leader-only accept/reject/remove, **parallel concurrent join-request acceptance verifying max team size is never exceeded and `User.team`/`Team.members` are always consistent after each transaction**, **leader-also-member-of-another-team rejection**, dynamic min/max team size enforcement, and lock after Round 1 submission.
  - Payment & Email reliability tests: **partial unique `transactionId` enforcement** (blocking duplicate `Submitted`/`Verified` IDs while allowing resubmission with a new ID after `Rejected`), and **per-recipient email delivery partial failure + failed-only retry without duplicating successful sends**.
- **Postman Collection:**
  - Exportable `docs/INNOVATHON_2026.postman_collection.json` covering all 10 API groups (`/api/health`, `/api/auth`, `/api/teams`, `/api/submissions`, `/api/payments`, `/api/mentor`, `/api/admin`, `/api/results`, `/api/contact`, `/api/settings`) with auto-saved auth token variables.
- **Final End-to-End Walkthrough & Documentation:**
  - Complete browser walkthrough covering Public -> Student Register & OTP -> Mentor Creation -> Team Creation & Join Requests -> Round 1 Submit -> Mentor Review -> Admin Shortlist with Amount -> Payment Submit & Verify -> Round 2 Submit & Review -> Round 3 Select -> Confirm & Publish Results -> Public Results Search -> CSV/PDF Exports -> Contact Us.
  - Final `README.md` with complete local setup, Atlas setup, SMTP setup, seeding, running, and testing instructions.
  - `docs/BUG_AND_GAP_REPORT.md` auditing every requirement in `PROJECT_SPEC.md`.

#### 3. Backend Development Work
- Add/verify `express-mongo-sanitize` and tighten `helmet` + `cors` + rate-limiting configuration in `app.js`.
- Add Jest + Supertest configuration (`backend/jest.config.js`, test setup using `mongodb-memory-server` or dedicated `MONGO_TEST_URI`, email transport mock for tests).
- Write test files: `backend/tests/health.test.js`, `backend/tests/auth.test.js`, `backend/tests/teams.test.js`, `backend/tests/payments-and-emails.test.js`.
- Create `docs/INNOVATHON_2026.postman_collection.json`.

#### 4. Frontend Development Work
- Run `npm run build` inside `frontend/` to verify zero Vite/Tailwind/ESLint bundling issues.
- Fix any UI bugs, broken links, accessibility defects, or console errors found during full end-to-end browser verification.

#### 5. Database Models and Changes
- Audit all MongoDB indexes (`syncIndexes()` verification) and ensure no unindexed hot queries remain.

#### 6. REST API Endpoints
- No new endpoints; audit and test all existing endpoints across all 10 API groups.

#### 7. Expected Files and Folder Structure
- **Backend additions:**
  - `backend/jest.config.js`
  - `backend/tests/setup.js`
  - `backend/tests/health.test.js`, `backend/tests/auth.test.js`, `backend/tests/teams.test.js`, `backend/tests/payments-and-emails.test.js`
- **Docs additions:**
  - `docs/INNOVATHON_2026.postman_collection.json`
  - `docs/BUG_AND_GAP_REPORT.md`
  - Updated `README.md` and `docs/PHASE_STATUS.md`

#### 8. Dependencies Required
- **Backend (devDependencies):** `jest`, `supertest`, `mongodb-memory-server` (or dedicated test MongoDB instance), `express-mongo-sanitize` (dependency)
- **Frontend:** None additional required.

#### 9. Testing Procedure
1. Run `npm test` in `backend/` -> verify 100% of Jest + Supertest suites pass (including concurrent join-request acceptance, DB-level single-team constraint, partial unique `transactionId`, mandatory mentor first-login password change, and failed-only email retry idempotency).
2. Run fail-fast DB startup check (`DB_TARGET=atlas` with invalid URI) -> verify server exits cleanly with non-zero status and no fallback to local MongoDB.
3. Run `npm run build` in `frontend/` -> verify clean production bundle.
4. Run security checks (NoSQL injection payload like `{"email": {"$ne": null}}`, path traversal `../../.env` on file download, missing/tampered JWT, role escalation attempts, mentor pre-password-change bypass attempt, rate-limit trigger, log scan confirming zero leaked secrets/temp passwords).
5. Execute full end-to-end browser walkthrough from public visitor through Finalist publication and record results in `docs/BUG_AND_GAP_REPORT.md` and `docs/PHASE_STATUS.md`.

#### 10. Completion Criteria
- All automated Jest + Supertest tests pass.
- Security checklist verified with zero critical/high vulnerabilities.
- Postman collection covers all 10 API groups.
- Full end-to-end browser walkthrough passes with zero unresolved console/terminal errors.
- `docs/BUG_AND_GAP_REPORT.md`, `README.md`, and `docs/PHASE_STATUS.md` finalized.

---

## 4. Dependencies Between Phases

```mermaid
flowchart TD
    P1["Phase 1: Project Setup & DB"] --> P2["Phase 2: Student Auth & OTP"]
    P2 --> P3["Phase 3: Admin & Mentor Management"]
    P3 --> P4["Phase 4: Team Management"]
    P4 --> P5["Phase 5: Round 1 Submissions"]
    P5 --> P6["Phase 6: Payments & Round 2 / 3"]
    P6 --> P7["Phase 7: Results & Email Notifications"]
    P7 --> P8["Phase 8: CSV/PDF Exports & Guidelines"]
    P8 --> P9["Phase 9: Public Pages & Responsive UI"]
    P9 --> P10["Phase 10: Security, Testing & Verification"]
```

### Critical Inter-Phase Dependencies
- **Phase 1 -> All Phases:** Database schemas, response contract, error handling, and seed Admin/Settings are prerequisites for everything.
- **Phase 2 -> Phase 3–10:** JWT `protect`, `authorizeRoles`, `AuthContext`, and Nodemailer config are required by all authenticated portals and email features.
- **Phase 3 -> Phase 4:** Team creation requires a valid `Mentor ID` and public Mentor Name lookup, so Mentor creation and lookup must exist before Team Management.
- **Phase 4 -> Phase 5:** Round 1 submission enforces team membership, Leader-only submission, and `min/max` team size validation.
- **Phase 5 -> Phase 6:** Round 1 shortlisting & per-team payment amount depend on teams having Round 1 submissions; Round 2 submission depends on `paymentStatus === 'Verified'`.
- **Phase 6 -> Phase 7:** Publishing results and sending automatic selection/rejection emails rely on `RoundResult` entries populated during Round 1/2/3 evaluations.
- **Phase 7 -> Phase 8:** Exporting Results and Contact Messages (alongside Students, Teams, Mentors, Submissions, Payments) requires those data workflows to exist (note: Contact Messages export hook is wired cleanly with Phase 9's Contact form).
- **Phase 8 -> Phase 9:** Home Page includes the live Download Guidelines PDF button built in Phase 8.
- **Phase 9 -> Phase 10:** End-to-end walkthrough and gap analysis verify the completed public + authenticated application.

---

## 5. Technical Risks & Mitigations

| Risk | Severity | Impact | Mitigation |
| :--- | :---: | :--- | :--- |
| **Silent Database Fallback Misrouting Data** | High | Silently falling back to local MongoDB when Atlas fails can cause production/staging writes to go to the wrong database or mask outages. | Select the target explicitly via `DB_TARGET=atlas\|local` (`MONGO_URI` vs `MONGO_LOCAL_URI`). Never fall back automatically; abort server startup (`process.exit(1)`) with a clear, credential-free error if the selected DB fails to connect. |
| **Concurrent Race Conditions (Team Size & Single-Team Invariant)** | High | Simultaneous join-request acceptances could exceed max team size (5) or leave `User.team` and `Team.members` inconsistent; a student could become leader of one team and a member of another if the two DB writes are not atomic. | Require replica set for all environments (Atlas and local). Use MongoDB multi-document transactions exclusively — no compensating-rollback fallback. `config/db.js` detects standalone topology at startup and exits with a clear error. All membership writes (`Team.members` + `User.team`) execute within a single `session.withTransaction(...)`. The `Team.members` unique multikey index + `Team.leader` unique index provide a secondary DB-level defence covering both leader and member roles. |
| **Unlimited File Uploads (Large Videos)** | High | Disk exhaustion, HTTP request timeouts, or reverse-proxy body limits causing upload failures. | Stream directly to disk via Multer (`diskStorage`, never `memoryStorage`); support optional `MAX_UPLOAD_MB` env var; configure generous HTTP timeout on upload routes; clean up partial/rejected temp files immediately. |
| **MIME Type / Extension Spoofing** | High | Attackers uploading executable scripts renamed to `.pdf` or `.mp4`. | Validate BOTH file extension and MIME type; generate random UUID filenames on disk (never execute or serve with original filename); serve downloads with `X-Content-Type-Options: nosniff` and `Content-Disposition: attachment`. |
| **Express 5 + `express-mongo-sanitize` Incompatibility** | High | In Express 5, `req.query` is a read-only getter, which breaks `express-mongo-sanitize` at runtime. | **Pin Express to v4.x (`express@^4.21.2`)**, which is battle-tested and 100% compatible with `express-mongo-sanitize`, `multer`, and `express-validator`. |
| **Partial Bulk Email Failures & Duplicate Sends on Retry** | High | Marking an entire round as "sent" when individual recipients fail hides missed notifications; blindly re-running confirmation spams already-notified students. | Track every recipient individually in `EmailDeliveryLog` keyed by `(deliveryKey, recipientEmail)`. Compute aggregate status (`not_sent` / `partial` / `sent` / `failed`) from individual logs and expose failed-only retry endpoints that skip `status: 'sent'` records. |
| **Payment Transaction ID Collisions vs Rejected Retries** | Medium | A naive global unique index on `transactionId` can block retries or leak rejected attempts, while no unique index allows duplicate UTR reuse across teams. | Use a MongoDB partial unique index on `{ transactionId: 1 }` filtered to `status: { $in: ['Submitted', 'Verified'] }`, normalizing IDs (`trim().toUpperCase()`), preserving rejected attempts as history while letting teams submit a new transaction ID. |
| **Temporary Mentor Password Exposure or Stale Default Passwords** | Medium | Logging or returning plaintext temp passwords exposes credentials; mentors keeping temp passwords weakens account security. | Never log or return temporary passwords in console, error logs, or API responses; enforce `mustChangePassword: true` on both backend middleware (`403` on mentor routes until changed) and frontend redirect, disallowing reuse of the temporary password. |
| **Redundant Unique Indexes on Team Name** | Low | Indexing both `teamName` and `teamNameNormalized` uniquely wastes write/storage overhead and causes inconsistent case-sensitivity handling. | Maintain a single unique index on `teamNameNormalized` only (trimmed & lowercased via pre-validate hook); keep `teamName` as a plain display string. |
| **Team Notification Read-State Contention** | Low | Storing a single boolean `isRead` on team-scoped notifications causes one member reading a notification to mark it read for teammates. | Store per-user `readBy[]` arrays on `Notification` (`scope: 'team'`) and `Announcement`, while keeping student-specific notifications isolated under `scope: 'student'` with `recipientUser`. |
| **SMTP Credentials Unavailable Locally** | Medium | Developers/testers unable to verify OTP or mentor emails during local testing. | Support standard SMTP env vars plus an optional dev-only Mailpit/Ethereal SMTP test inbox documented in `.env.example` (never logging plaintext secrets/passwords to stdout). |
| **Windows File Path Separators (`\` vs `/`)** | Low | Stored Windows backslashes breaking URLs or cross-platform downloads. | Store relative POSIX-style paths or `{ subfolder, storedName }` in MongoDB and resolve paths exclusively via `path.join` + `path.resolve` boundary checks. |

---

## 6. Security Considerations

1. **Secrets & Configuration:** No hardcoded credentials, JWT secrets, SMTP passwords, or DB URIs. All secrets live in `.env` (gitignored); `.env.example` documents keys only. Database connection errors sanitize URIs so credentials are never printed.
2. **Password, Temporary Credential & OTP Security:**
   - Passwords hashed with `bcrypt` (cost factor 10–12).
   - 6-digit OTPs are cryptographically generated (`crypto.randomInt`), stored ONLY as bcrypt hashes, expire via MongoDB TTL in 10 minutes, and lock out after 5 failed attempts.
   - **Mentor Temporary Passwords:** Generated via `crypto`, emailed once, hashed immediately, **never logged anywhere** (stdout, files, error payloads), **never returned in API responses**, and **mandatory change enforced after first login** (`mustChangePassword: true` blocks all `/api/mentor/*` routes with `403` until changed to a distinct password).
3. **Role-Based Access Control (RBAC):** Every protected route uses `protect` + `authorizeRoles(...)`. Additionally, resource-level authorization verifies:
   - Only a Team's **Leader** can accept/reject join requests, remove members, submit Round 1/2, or submit payment proof.
   - Only a Team's **Assigned Mentor** (with `mustChangePassword === false`) can view that team's submissions and post feedback.
   - Only **Admins** can shortlist teams, verify payments, publish results, manage mentors, edit settings, or export lists.
4. **Protected Uploaded Files (per `AGENTS.md`):**
   - Submission files and payment screenshots are NEVER exposed via open `express.static('/uploads')`.
   - Served exclusively via authenticated controller endpoints that verify JWT, resource ownership, and `path.resolve` containment inside the uploads root (preventing directory traversal).
5. **Input Validation & Sanitization:** Every write route uses `express-validator` schemas; `express-mongo-sanitize` strips `$` and `.` keys to prevent NoSQL injection; CSV exports sanitize formula-injection prefixes (`=`, `+`, `-`, `@`).
6. **Abuse Prevention:** Tiered `express-rate-limit` on login, registration, OTP verify/resend, forgot password, and contact form endpoints.
7. **HTTP Security Headers & CORS:** `helmet` enabled globally; `cors` restricted to configured `FRONTEND_URL` origin(s).

---

## 7. Potential Problems with the Proposed Architecture

1. **Local Disk Storage (`/uploads`) Scalability & Persistence:**
   - Storing files on local server disk works well for a single-server college deployment or VPS, but will lose files on ephemeral PaaS platforms (e.g., Render free tier, Heroku) and won't share files across multiple load-balanced instances.
   - *Design Mitigation:* Keep file storage logic isolated in `utils/fileHelper.js` so swapping local disk for S3/Cloudflare R2/GCS later requires changing one module.
2. **MongoDB Transactions — Replica Set Required for All Environments:**
   - Multi-document transactions require a replica set (enabled by default on Atlas; requires explicit setup on local `mongod`).
   - **The compensating-rollback strategy has been removed.** A crash or timeout between two sequential single-document writes can leave `User.team` set but `Team.members` not updated (or vice versa), making the records inconsistent with no reliable recovery path. This risk is unacceptable for the core team-membership invariant.
   - *Design Decision:* Replica set is **required** for all environments. `config/db.js` detects standalone topology at startup and exits immediately with a clear error. `README.md` documents a one-command local replica set setup (e.g. `mongod --replSet rs0` + `rs.initiate()`). Atlas free tier already provides a replica set by default, so no extra setup is needed for production.
3. **Stateless JWT Without Token Revocation:**
   - Standard JWTs remain valid until expiry even if an Admin deactivates a Mentor or a user changes their password.
   - *Design Mitigation:* On `protect` middleware, re-fetch user/mentor lightweight status (`isActive`, `passwordChangedAt`, `mustChangePassword`) from MongoDB (fast primary-key lookup) and reject tokens issued before `passwordChangedAt` or for deactivated accounts.
4. **Two Separate Identity Collections (`User` vs `Mentor`):**
   - `PROJECT_SPEC.md` defines both `User` and `Mentor` collections. This requires care in `authMiddleware` and `populate()` calls.
   - *Design Mitigation:* Encode `{ id, role }` in the JWT payload; `protect` queries `Mentor` when `role === 'mentor'` and `User` when `role === 'student' | 'admin'`, normalizing `req.user` to a consistent shape (`{ _id, role, email, fullName, mustChangePassword, ... }`).
5. **Manual UPI Payment Fraud / Duplicate UTRs:**
   - Because there is no payment gateway callback, a team could attempt to reuse another team's transaction ID or upload a fabricated screenshot.
   - *Design Mitigation:* Enforce a partial unique index on normalized `transactionId` for `status: { $in: ['Submitted', 'Verified'] }`, preserve rejected payment attempts for audit history while permitting resubmission with a fresh transaction ID, show Admin the exact expected `paymentAmount` side-by-side with the screenshot, and record `verifiedBy` + `verifiedAt` audit metadata.
6. **No Background Job Queue (Redis/BullMQ):**
   - Large bulk email campaigns run in-process.
   - *Design Mitigation:* Chunked async Nodemailer batching with per-recipient `EmailDeliveryLog` persistence and failed-only retry endpoints keeps the architecture beginner-friendly and dependency-light while preventing silent partial failures or duplicate email blasts.

---

## 8. Missing Requirements & Ambiguities in `PROJECT_SPEC.md`

The following items are unspecified or slightly ambiguous in `PROJECT_SPEC.md`. Per the Quality Bar ("If anything in this spec is ambiguous, state your assumption and continue"), below are our proposed defaults for your confirmation before Phase 1:

| # | Ambiguity / Missing Detail | Proposed Default Assumption |
| :-: | :--- | :--- |
| 1 | **Exact names of the 4 domains, dates, prizes, team rules, and contact/map details** are not listed in the spec. | Seed sensible INNOVATHON 2026 defaults plus placeholder dates, prizes, rules, and Craffix Web Technologies / Sri Ramakrishna Institute of Technology, Coimbatore contact details in `HackathonSettings` so Admin can edit them anytime. |
| 2 | **Team ID format & invite link format** are not explicitly formatted (Mentor ID has `MEN-2026-001`). | Use sequential `INN-2026-001` for `teamId` and a random URL-safe `inviteCode` (e.g. 10-char token) for shareable links (`/join/:inviteCode`), supporting lookup by either `teamId` or `inviteCode`. |
| 3 | **Who can submit Round 1 / Round 2?** Spec explicitly assigns payment submission and join requests to Team Leader, but doesn't specify if members can submit rounds. | **Team Leader only** creates/updates Round 1 & Round 2 submissions and submits payment proof; **all team members** can view submissions, payment status, mentor feedback, and results. |
| 4 | **When are team edits and submissions locked?** Spec states "Leader can remove members before final submission." | Member removal and adding new members lock once Round 1 is submitted (`team.isLocked = true`). Round 1 submission remains editable by Leader until Admin evaluates/shortlists Round 1; Round 2 remains editable until Admin evaluates Round 2. |
| 5 | **Can a Mentor mentor multiple teams, and can Admin reassign mentors?** | Yes to both: one Mentor can be assigned to multiple teams, and Admin can reassign a team's mentor from Admin Teams management. |
| 6 | **Payment rejection & resubmission flow:** What happens when Admin marks a payment `Rejected`? | Admin provides an optional `rejectionReason`; the rejected `Payment` record stays archived as `Rejected` (excluded from the partial unique `transactionId` index), and the Team Leader submits a new `Payment` attempt with a new `transactionId` and screenshot. |
| 7 | **Mentor password reset / first-login flow:** Spec lists Change Password in Mentor Dashboard and Forgot Password on Apply page. | **Require** Mentors to change their temporary password after first login (`mustChangePassword: true` enforced on backend & frontend), never log or return temporary passwords, and allow Mentors to use Forgot Password via their registered email. |
| 8 | **Round 3 / Final status mapping:** Spec lists statuses (`Pending`, `Selected`, `Not Selected`, `Qualified for Next Round`, `Finalist`) and Results sections (`Round 1`, `2`, `3`, `Final`). | Round 1 & 2 passing teams -> `Qualified for Next Round`; Round 3 passing teams -> `Finalist`; Final winners -> `Selected` (with optional `award` label like 1st/2nd/3rd Prize); non-advancing teams -> `Not Selected`. |
| 9 | **Protected uploaded files vs public assets (`AGENTS.md` vs `PROJECT_SPEC.md`):** | Keep submissions and payment screenshots strictly private behind JWT + ownership checks; serve Guidelines PDF and event logo publicly; serve Payment QR to authenticated shortlisted students and Admins. |
| 10 | **Who receives automatic round emails & how are failures handled?** | Send automatic round confirmation emails to **all verified members of the team (leader + members)** tracked per recipient in `EmailDeliveryLog` (with failed-only retry), and create a team-scoped `Notification` (`scope: 'team'`). |
| 11 | **Notifications structure (personal vs team vs broadcasts):** | Store personal events in `Notification` (`scope: 'student'`, `recipientUser`), shared team events in `Notification` (`scope: 'team'`, `recipientTeam`, per-user `readBy[]`), and Admin broadcasts in `Announcement` (`targetAudience`, per-user `readBy[]`), merged cleanly by `GET /api/results/notifications`. |
| 12 | **Registration / Round deadline enforcement:** Are `HackathonSettings.importantDates` display-only or hard lockouts? | Display-driven by default, with optional boolean toggles in `HackathonSettings` (`registrationOpen`, `round1Open`, `round2Open`) so Admin has explicit, reliable control without timezone surprises. |
| 13 | **Mentor ID lookup authentication:** Spec calls it "public mentor-name lookup" (Phase 3). | Expose `GET /api/mentor/lookup/:mentorId` publicly (rate-limited) returning strictly `{ mentorId, fullName, department }` — zero private fields (no email/phone). |
| 14 | **Admin account count:** Spec mentions "seeded account". | Seed one initial Admin via `.env` (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`); no public Admin self-registration. |
| 15 | **Exact lists covered by "every list exportable as CSV and PDF":** | Support all 9 Admin tables: Students, Teams, Mentors, Round 1 Submissions, Payments, Round 2 Submissions, Round 3/Finalists, Round Results, and Contact Messages. |

---
## 9. Approval Gate

No application code has been written and no dependencies have been installed.  
Please review this implementation plan and confirm (or adjust any of the assumptions in Section 8) to proceed to **Phase 1: Project Setup and Database**.
