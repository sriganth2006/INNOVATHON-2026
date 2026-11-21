# Phase 9 Implementation Plan: Public Pages and Responsive UI (Revised)

## 1. Executive Summary & Scope

Phase 9 establishes the public-facing identity, responsive user experience, and public communication channels of **INNOVATHON 2026** organized by Craffix Web Technologies and hosted at Sri Ramakrishna Institute of Technology, Coimbatore. All content displayed across public pages is dynamic and driven 100% by MongoDB via the singleton `HackathonSettings` document, allowing administrators to customize event details, objectives, guidelines, domains, FAQs, and contact information without code changes.

### Core Architectural Principles & Refinement Commitments
1. **Preservation of `aboutText`**: The existing `HackathonSettings.aboutText` is preserved as the canonical core description and is directly editable in the Admin About editor.
2. **Extension of Existing `AdminSettings.jsx`**: The Phase 8 `AdminSettings.jsx` page is preserved and extended via a unified tabbed control center. Existing Guidelines PDF management, round-wise submission instructions, payment rules, and executive PDF summary reports remain 100% intact.
3. **Reuse of Settings API Routes & Controllers**: Reuses `backend/src/routes/settingsRoutes.js` and `backend/src/controllers/settingsController.js`. No duplicate settings models, redundant endpoints, or conflicting update logic.
4. **Resilient Contact Form Persistence**: Public contact messages are always saved to MongoDB with HTTP 201 confirmation even if the administrative notification email delivery fails or times out.
5. **Decoupled Homepage Countdown Target**: The homepage `countdownTarget` is completely decoupled from submission cutoff deadlines (`round1Deadline`, `round2Deadline`) and payment deadlines.
6. **Preservation of Completed Work (Phases 2–8)**: Zero regressions to student auth, mentor tracking, team management, round submissions, payments, results publication, email retries, or CSV/PDF exports.
7. **Comprehensive Verification**: Automated integration test suite covering all new requirements, failure modes, and Phase 2–8 regressions.

---

## 2. Database Models & Schema Extensions

### 2.1 Model Reuse Principles
- Reuses the singleton `HackathonSettings` (`key: 'default'`) collection.
- Reuses the existing `ContactMessage` collection (`backend/src/models/ContactMessage.js`).
- Zero duplicate or competing content models.

### 2.2 `HackathonSettings` Schema Enhancements (`backend/src/models/HackathonSettings.js`)
We will preserve all existing fields (including `aboutText`, `teamRules`, `submissionInstructions`, `paymentRules`, `guidelinesPdfPath`, `round1Deadline`, `round2Deadline`, `round2Fee`, `round3Fee`) and augment `HackathonSettings` with structured subdocuments:

```javascript
// ── Core About & Objectives (Preserving aboutText) ──────────────────────────
aboutText: {
  type: String, // Existing canonical text, editable via Admin About editor
},
aboutObjectives: [
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    icon: { type: String, default: 'Target' },
    order: { type: Number, default: 0 },
    _id: true,
  },
],
organizerDetails: {
  collegeName: { type: String, default: 'Sri Ramakrishna Institute of Technology, Coimbatore' },
  department: { type: String, default: 'Department of Computer Science and Engineering' },
  partnerCompany: { type: String, default: 'Craffix Web Technologies' },
  collaborationSummary: { type: String },
  brochureUrl: { type: String },
  _id: false,
},

// ── Guidelines Management (Admin Add, Edit, Delete, Reorder) ───────────────
guidelines: [
  {
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['General', 'Eligibility', 'Submission', 'Evaluation', 'Code of Conduct'],
      default: 'General',
    },
    order: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
    _id: true,
  },
],

// ── FAQs Management (Admin Add, Edit, Delete, Reorder) ────────────────────
faqs: [
  {
    question: { type: String, required: true, trim: true },
    answer: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['General', 'Registration', 'Submissions', 'Payments & Rounds', 'Logistics'],
      default: 'General',
    },
    order: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
    _id: true,
  },
],

// ── Enhanced Contact Information & Support Personnel ─────────────────────
contactInfo: {
  companyName: { type: String, default: 'Craffix Web Technologies' },
  address: { type: String },
  email: { type: String, default: 'support@innovathon2026.com' },
  phone: { type: String },
  supportHours: { type: String, default: 'Monday – Saturday: 9:00 AM – 6:00 PM IST' },
  mapEmbedUrl: { type: String },
  organizers: [
    {
      name: { type: String, required: true, trim: true },
      role: { type: String, required: true, trim: true }, // e.g. "Faculty Coordinator", "Student Lead"
      email: { type: String, trim: true, lowercase: true },
      phone: { type: String, trim: true },
      order: { type: Number, default: 0 },
      _id: true,
    },
  ],
  socialLinks: [
    {
      platform: { type: String },
      url: { type: String },
      _id: false,
    },
  ],
  _id: false,
},

// ── Decoupled Homepage Countdown Timer ────────────────────────────────────
// Strictly independent of round1Deadline, round2Deadline, and submission locks
countdownTarget: {
  title: { type: String, default: 'Hackathon Grand Launch' },
  targetDate: { type: Date, default: null },
  isEnabled: { type: Boolean, default: true },
  fallbackMessage: { type: String, default: 'Registrations Open' },
  _id: false,
},
```

### 2.3 `ContactMessage` Schema Verification (`backend/src/models/ContactMessage.js`)
Reused as-is without breaking schema changes:
- `name`: String, required, trimmed
- `email`: String, required, lowercase, trimmed
- `subject`: String, required, trimmed
- `message`: String, required, trimmed
- `status`: String, enum: `['New', 'Read', 'Replied']`, default: `'New'`
- `adminNotes`: String, trimmed
- `emailSentToAdmin`: Boolean, default: `false`
- `timestamps`: createdAt, updatedAt
- Compound index `{ createdAt: -1, status: 1 }` for high-performance Admin queries.

---

## 3. REST API Architecture & Route Reuse

### 3.1 Reuse of Settings Routes (`backend/src/routes/settingsRoutes.js`)
To avoid duplicate endpoints or conflicting update logic, all settings endpoints are registered directly in `settingsRoutes.js` (mounted at `/api/settings`):

| Method | Endpoint | Access | Handler | Purpose |
|---|---|---|---|---|
| `GET` | `/api/settings/public` | Public | `getPublicSettings` | Returns public event identity, `aboutText`, `aboutObjectives`, `organizerDetails`, `domains`, `rounds`, `importantDates`, `teamRules`, `prizes`, `guidelines`, `faqs`, `contactInfo`, `countdownTarget`, `submissionInstructions`, `paymentRules`, and guidelines metadata. Filters out unpublished items (`isPublished === false`). |
| `GET` | `/api/settings/guidelines/download` | Public | `downloadGuidelinesPdf` | Existing Phase 8 endpoint: streams uploaded custom PDF or falls back to dynamic PDFKit generator. |
| `POST` | `/api/settings/guidelines` | Auth (Admin) | `uploadGuidelinesPdf` | Existing Phase 8 endpoint: custom Guidelines PDF upload. |
| `DELETE` | `/api/settings/guidelines` | Auth (Admin) | `deleteCustomGuidelinesPdf` | Existing Phase 8 endpoint: revert to dynamic guidelines PDF. |
| `PUT` | `/api/settings/guidelines/rules` | Auth (Admin) | `updateGuidelinesRules` | Existing Phase 8 endpoint: update `submissionInstructions` & `paymentRules`. |
| `POST/GET` | `/api/settings/payment-qr` | Auth (Admin/Student) | `uploadPaymentQr` / `streamPaymentQr` | Existing Phase 6/8 endpoints: UPI QR management and streaming. |
| `PUT/GET` | `/api/settings/round3-venue` | Auth (Admin/Student) | `updateRound3Venue` / `getRound3Venue` | Existing Phase 6/8 endpoints: Round 3 logistics. |
| `PUT/GET` | `/api/settings/round2-fee` | Auth (Admin/Student) | `updateRound2Fee` / `getRound2Fee` | Existing Phase 6/8 endpoints: Round 2 fee locking & retrieval. |
| `PUT/GET` | `/api/settings/round3-fee` | Auth (Admin/Student) | `updateRound3Fee` / `getRound3Fee` | Existing Phase 6/8 endpoints: Round 3 fee locking & retrieval. |
| `GET` | `/api/settings/admin` | Auth (Admin) | `getAdminSettings` | **New Phase 9**: Returns complete settings document including unpublished items, admin fields, and metadata for the Admin editor. |
| `PUT` | `/api/settings/content` | Auth (Admin) | `updateSettingsContent` | **New Phase 9**: Updates event branding, `aboutText`, `aboutObjectives`, `organizerDetails`, `domains`, `contactInfo`, and `importantDates`. |
| `PUT` | `/api/settings/countdown` | Auth (Admin) | `updateCountdownTarget` | **New Phase 9**: Updates independent `countdownTarget` (title, targetDate, isEnabled, fallbackMessage). Zero impact on round submission cutoff dates. |
| `PUT` | `/api/settings/guidelines-items` | Auth (Admin) | `updateGuidelinesItems` | **New Phase 9**: Updates the guidelines array with full CRUD and reordered sequence. Distinct from `/guidelines/rules` to prevent route collision. |
| `PUT` | `/api/settings/faqs` | Auth (Admin) | `updateFaqs` | **New Phase 9**: Updates the FAQs array with full CRUD and reordered sequence. |

### 3.2 Contact Messages API (`backend/src/routes/contactRoutes.js` mounted at `/api/contact`)

| Method | Endpoint | Access | Handler | Purpose |
|---|---|---|---|---|
| `POST` | `/api/contact` | Public (Rate-limited) | `submitContactMessage` | Validates input, saves `ContactMessage` to MongoDB, attempts administrative email alert in an isolated `try...catch` block. Returns HTTP 201 regardless of email success/failure. |
| `GET` | `/api/contact` | Auth (Admin) | `listContactMessages` | Returns paginated contact messages with search (`name`, `email`, `subject`) and status filter (`New`, `Read`, `Replied`). |
| `PATCH` | `/api/contact/:id` | Auth (Admin) | `updateContactMessage` | Updates message `status` and `adminNotes`. |

### 3.3 Contact Email Resilience Architecture
```
[User Submits Form]
       │
       ▼
[Validate Input (name, email, subject, message)]
       │
       ▼
[MongoDB Insert: ContactMessage.create({ ..., status: 'New', emailSentToAdmin: false })]
       │  (Success guaranteed before email attempt)
       ▼
[Isolated Async Email Dispatch]
  ┌────┴──────────────────────────┐
  ▼                               ▼
(Email Sent Successfully)       (SMTP Offline / Auth Error)
  │                               │
  ├─► contact.emailSentToAdmin=true├─► Log warning with console.error
  └─► await contact.save()        └─► Leave contact.emailSentToAdmin=false
       │                               │
       └──────────────┬────────────────┘
                      ▼
[Return HTTP 201: { success: true, message: 'Message sent successfully.' }]
```
**Guarantee:** If email delivery fails, the user's message is NEVER lost or rejected. The contact record remains safely stored in MongoDB for the admin to inspect, manage, and reply to via the Admin Dashboard.

---

## 4. Frontend Component Architecture

### 4.1 Layouts & Navigation
- **`frontend/src/layouts/PublicLayout.jsx`**:
  - Global responsive public layout hosting `<Outlet />` with shared `SettingsProvider`.
  - Background styling aligned with modern dark/light slate aesthetics (`bg-slate-950 text-slate-50`).
- **`frontend/src/components/public/Navbar.jsx`**:
  - **Desktop Navigation:** Logo, `Home`, `About`, `Guidelines`, `Domains`, `FAQs`, `Results`, `Contact Us`.
  - **Authentication-Aware Action:**
    - Unauthenticated: `Apply Now` CTA button and `Login` link.
    - Authenticated: `Go to Dashboard` with role badge and `Logout` button.
  - **Mobile Hamburger Toggle:** Touch-friendly button triggering `MobileDrawer`.
- **`frontend/src/components/public/MobileDrawer.jsx`**:
  - Slide-in side drawer for viewport `< 1024px`.
  - Touch targets minimum 44x44px, backdrop blur, outside-click listener, `Esc` key handler, focus trap.
- **`frontend/src/components/public/Footer.jsx`**:
  - Branding, Craffix Web Technologies organizer attribution, Sri Ramakrishna Institute of Technology, Coimbatore host institution info, quick links, contact info, dynamic copyright.

### 4.2 Public Pages
1. **`frontend/src/pages/public/HomePage.jsx` (`/`)**:
   - Replaces `HealthCheckPage` at `/` (HealthCheckPage moved to `/health`, `/api/health` intact).
   - **Hero Section:** Event title, badge, tagline, dynamic `CountdownTimer`, primary CTA `Register Your Team` (`/apply`), secondary CTA `Guidelines & Rules` (`/guidelines` or PDF download).
   - **Event Stats Ribbon:** Team sizes (min 4, max 5), prize pool, round structure (Round 1 Free).
   - **Domain Showcase:** 4 domains (AI/ML & Data Science, Web3 & Blockchain, IoT & Smart Hardware, Cloud & Open Innovation) with icons, descriptions, and focus areas.
   - **Three Rounds Timeline:** Round 1 (Idea Abstract & Video), Round 2 (Technical Architecture & Prototyping), Round 3 (24-Hour Offline Hackathon at Sri Ramakrishna Institute of Technology, Coimbatore).
   - **Prizes Showcase:** 1st, 2nd, 3rd place cash awards + domain excellence rewards.
   - **FAQ Preview Section:** Top FAQs with accordion and link to full `/faqs`.
   - **CTA Section:** Urgency reminder with quick registration button.

2. **`frontend/src/pages/public/AboutPage.jsx` (`/about`)**:
   - Displays canonical `HackathonSettings.aboutText` at the top of the page.
   - Event Objectives & Mission cards (`aboutObjectives`).
   - Organizing Committee: Craffix Web Technologies (organizer) & Sri Ramakrishna Institute of Technology, Coimbatore (academic host).
   - Venue & Campus highlight for Round 3 (Sri Ramakrishna Institute of Technology, Coimbatore campus facilities).

3. **`frontend/src/pages/public/GuidelinesPage.jsx` (`/guidelines`)**:
   - Categorized rules viewer (`All`, `General`, `Eligibility`, `Submission`, `Evaluation`, `Code of Conduct`).
   - Accordion displaying rule details, team size enforcement, and code of conduct.
   - Prominent **Download Official PDF Guidelines** button (`/api/settings/guidelines/download`).

4. **`frontend/src/pages/public/ContactPage.jsx` (`/contact`)**:
   - Two-column responsive layout (Desktop: 50/50, Mobile: stacked).
   - Left Column: Organizing committee directory (faculty and student coordinators with name, role, email, phone), support hours, and sanitized Google Maps embed iframe.
   - Right Column: Public contact form with real-time validation, character limit countdowns, submit spinner, and resilient submission state.

5. **`frontend/src/pages/public/FaqPage.jsx` (`/faqs`)**:
   - Searchable, categorized accordion for questions and answers.

### 4.3 Extension of Existing `AdminSettings.jsx`
`frontend/src/pages/admin/AdminSettings.jsx` will be organized into an intuitive tabbed interface while **preserving all existing Phase 8 state variables, handlers, and UI cards**:

```
Admin Settings & Guidelines
├── Tab 1: Guidelines PDF & Reports (EXACT Phase 8 UI: PDF Upload/Download/Revert + 6 Summary Reports)
├── Tab 2: Submission Instructions & Payment Rules (EXACT Phase 8 UI: Round 1-3 Instructions + Payment Rules list)
├── Tab 3: Event Identity & About (Event Name, Tagline, aboutText textarea, Objectives CRUD, Organizer Details)
├── Tab 4: Countdown & Schedule (Independent countdownTarget configuration: title, targetDate, isEnabled, fallbackMessage)
├── Tab 5: Guidelines & FAQs Manager (Interactive CRUD + Up/Down reordering for guidelines and FAQs)
└── Tab 6: Domains & Contact Information (4 Domains editor, contactInfo, support hours, organizers directory, map URL)
```
- **Preserved Existing Handlers in `AdminSettings.jsx`:**
  - `handlePdfUpload`: Preserved exactly.
  - `handleDeleteCustomPdf`: Preserved exactly.
  - `handleSaveRules`: Preserved exactly (calls `PUT /api/settings/guidelines/rules`).
  - `handleAddRule` / `handleRemoveRule`: Preserved exactly.
  - `handleDownloadReport`: Preserved exactly (calls `downloadSummaryReport` for `students`, `teams`, `round1`, `round2`, `round3-finalists`, `payments`).
  - No existing button, toast message, or layout component is removed or broken.

### 4.4 Admin Contact Messages Inbox (`frontend/src/pages/admin/AdminContactMessages.jsx`)
- Mounted at `/admin/contact-messages` with link added to `DashboardLayout.jsx` Admin sidebar.
- Features: Search by sender name/email/subject, status filter badges (`New`, `Read`, `Replied`), detail view modal, admin notes editor, status updater, and Phase 8 `ExportButtons` (CSV and PDF exports).

---

## 5. Independent Countdown Timer Specification

- **Target Decoupling**: Driven exclusively by `HackathonSettings.countdownTarget`:
  - `title`: e.g. "Grand Hackathon Launch"
  - `targetDate`: Custom date set by Admin.
  - `isEnabled`: Boolean toggle to hide/show the timer.
  - `fallbackMessage`: Text displayed when `targetDate` has passed or is unset (e.g. "Registrations Open").
- **Zero Impact on Submission Rules**:
  - Modifying `countdownTarget` does NOT change `round1Deadline`, `round2Deadline`, or submission locks.
  - Aligned strictly with Phase 5/6 submission validators: submission availability is determined by `round1Open`/`round1Deadline` and `round2Open`/`round2Deadline`, never by `countdownTarget`.
- **Client Execution**:
  - `useEffect` interval ticking every 1,000ms.
  - Computes $\Delta = \text{targetTime} - \text{currentTime}$.
  - Zero-padded string output: `00d : 00h : 00m : 00s`.
  - When $\Delta \le 0$, gracefully transitions to `fallbackMessage` without negative numbers or `NaN`.

---

## 6. Guidelines & FAQ Reordering Mechanics

1. Each guideline and FAQ document possesses an integer `order` field.
2. In `AdminSettings.jsx`, items are sorted by `order` ascending.
3. The UI provides **Move Up** and **Move Down** buttons:
   - Moving an item swaps its `order` value with its adjacent neighbor.
   - All items are re-indexed (`order = index`).
   - Persisted via `PUT /api/settings/guidelines-items` or `PUT /api/settings/faqs`.
4. Public endpoints sort results by `{ order: 1 }` before serving.

---

## 7. Security, Validation & Input Sanitization

1. **Role-Based Access Control**: All Admin settings and contact management endpoints require `protect` and `authorizeRoles('admin')`.
2. **Rate Limiting**: `POST /api/contact` limited to maximum 5 requests per 15 minutes per IP via `express-rate-limit`.
3. **Google Maps Embed URL Validation**: Strictly validates that embed URLs start with `^https:\/\/www\.google\.com\/maps\/embed` to prevent malicious iframe injection.
4. **Input Sanitization**: Contact form fields are trimmed, validated for length and valid email format.
5. **Private Data Exclusion**: Unpublished items (`isPublished: false`) and private admin notes are excluded from public responses.

---

## 8. Responsive Design & Accessibility Matrix

| Viewport | Breakpoint | Adaptations |
|---|---|---|
| **Mobile** | `< 640px` | Single-column stack, full-width cards, slide-over drawer, 44px touch targets, responsive table cards. |
| **Tablet** | `640px – 1024px` | 2-column domain grid, condensed timeline, responsive contact form grid, collapsible sidebar/drawer. |
| **Desktop** | `> 1024px` | Full multi-column layout, horizontal topbar, 4-column domain showcase, split contact view (details + form side-by-side). |

- **Accessibility**: WCAG 2.1 AA contrast compliance, ARIA attributes (`aria-expanded`, `aria-controls`, `aria-live="polite"` on countdown), and full keyboard navigation (Tab order, Esc to close modals/drawer).

---

## 9. Preservation of Completed Phases (Phases 2–8)

1. **Phase 2 (Auth/OTP)**: Student registration, OTP verification, login, forgot password remain intact.
2. **Phase 3 (Mentors)**: Admin mentor creation, unique `MEN-` IDs, activity tracking preserved.
3. **Phase 4 (Teams)**: Team formation, join requests, size rules (4–5 members), invite links preserved.
4. **Phase 5 (Round 1)**: Submission uploads, file streaming, mentor feedback preserved.
5. **Phase 6 (Payments & Rounds 2/3)**: Shortlisting, UPI QR verification, Round 2 submissions, Round 3 venue logistics preserved.
6. **Phase 7 (Results & Notifications)**: Results publication/unpublication, email delivery logs, failed-only retry, explicit dispatch, 3-tier notifications preserved.
7. **Phase 8 (Exports & Guidelines PDF)**: CSV and PDF exports for all 9 admin lists, formula sanitization, MAX_PDF_RECORDS 413 handling, and custom Guidelines PDF upload/download/revert preserved.

---

## 10. Verification & Integration Testing Plan

### 10.1 Automated Integration Test Suite (`backend/tests/phase9_integration_test.js`)
An automated test suite running against MongoDB Atlas covering:
1. **Preservation & Editing of `aboutText`**:
   - `PUT /api/settings/content` successfully updates `aboutText`.
   - `GET /api/settings/public` returns the updated `aboutText` along with `aboutObjectives` and `organizerDetails`.
2. **Extension of Existing Admin Settings**:
   - Existing Phase 8 endpoints (`PUT /api/settings/guidelines/rules`, `GET /api/settings/guidelines/download`) remain functional and unmodified.
   - Guidelines PDF upload, download, and fallback generation work without regressions.
3. **Settings Route Reuse & No Duplication**:
   - Settings routes correctly respond under `/api/settings/*` without endpoint conflicts.
   - Unauthorized access to `/api/settings/admin` or `/api/settings/content` is rejected with 401/403.
4. **Resilient Contact Form Persistence**:
   - Submitting valid contact form (`POST /api/contact`) succeeds with HTTP 201.
   - Simulated email failure (offline/invalid SMTP) does NOT reject or roll back contact message: message is persisted in DB with `emailSentToAdmin: false`.
5. **Independent Countdown Timer**:
   - Updating `countdownTarget` via `PUT /api/settings/countdown` does NOT alter `round1Deadline`, `round2Deadline`, or submission availability.
6. **Guidelines & FAQs CRUD and Reordering**:
   - Adding, editing, deleting guidelines and FAQs via Admin endpoints.
   - Moving items up/down correctly updates the `order` field and public endpoint returns items sorted by `order`.
7. **Public Settings Filtering**:
   - Items with `isPublished: false` are excluded from `GET /api/settings/public` but included in `GET /api/settings/admin`.
8. **Contact Form Validation & Rate Limiting**:
   - Invalid email or missing required fields return HTTP 400.
   - Exceeding rate limit returns HTTP 429.
9. **Admin Contact Messages Management**:
   - Admin can list, filter by status (`New`, `Read`, `Replied`), and update message status/notes.
   - Contact messages list exportable via Phase 8 export endpoint (`/api/admin/export/contact-messages`).

### 10.2 Regression & Build Verification
1. Run all regression test suites:
   - Phase 2: `phase2_auth_test.js`
   - Phase 3: `phase3_mentor_test.js`
   - Phase 4: `phase4_teams_test.js`
   - Phase 5: `phase5_round1_test.js`
   - Phase 6: `phase6_integration_test.js`
   - Phase 7: `phase7_integration_test.js`
   - Phase 8: `phase8_integration_test.js`
2. Run frontend production build: `npm --prefix frontend run build` to verify 0 bundling errors.

---

## 11. Files to Create and Modify

### Backend Files
- **Modify:** `backend/src/models/HackathonSettings.js` (add `aboutObjectives`, `organizerDetails`, `guidelines`, `faqs`, `countdownTarget`, enhanced `contactInfo`, preserving `aboutText`).
- **Modify:** `backend/src/controllers/settingsController.js` (extend `getPublicSettings`, add `getAdminSettings`, `updateSettingsContent`, `updateCountdownTarget`, `updateGuidelinesItems`, `updateFaqs`).
- **Modify:** `backend/src/routes/settingsRoutes.js` (register new settings endpoints alongside existing ones).
- **Create:** `backend/src/controllers/contactController.js` (`submitContactMessage`, `listContactMessages`, `updateContactMessage`).
- **Create:** `backend/src/routes/contactRoutes.js` (`POST /`, `GET /`, `PATCH /:id`).
- **Create:** `backend/src/validators/contactValidators.js` (validation rules for contact submissions).
- **Modify:** `backend/src/app.js` (mount `/api/contact`).
- **Modify:** `backend/src/seed/seed.js` (seed initial FAQs, objectives, and sample guidelines).
- **Create:** `backend/tests/phase9_integration_test.js` (automated test suite).

### Frontend Files
- **Create:** `frontend/src/context/SettingsContext.jsx` (public settings state & provider).
- **Create:** `frontend/src/layouts/PublicLayout.jsx` (unified public shell).
- **Create:** `frontend/src/components/public/Navbar.jsx` (responsive navigation).
- **Create:** `frontend/src/components/public/MobileDrawer.jsx` (mobile slide-over menu).
- **Create:** `frontend/src/components/public/Footer.jsx` (footer with links & accreditation).
- **Create:** `frontend/src/components/public/CountdownTimer.jsx` (interactive countdown).
- **Create:** `frontend/src/pages/public/HomePage.jsx` (complete public landing page).
- **Create:** `frontend/src/pages/public/AboutPage.jsx` (about & objectives).
- **Create:** `frontend/src/pages/public/GuidelinesPage.jsx` (interactive guidelines).
- **Create:** `frontend/src/pages/public/ContactPage.jsx` (contact details, map & form).
- **Create:** `frontend/src/pages/public/FaqPage.jsx` (categorized FAQ browser).
- **Modify:** `frontend/src/pages/admin/AdminSettings.jsx` (tabbed settings management extending Phase 8).
- **Create:** `frontend/src/pages/admin/AdminContactMessages.jsx` (contact inbox).
- **Modify:** `frontend/src/layouts/DashboardLayout.jsx` (add Contact Messages navigation link).
- **Modify:** `frontend/src/App.jsx` (register Phase 9 public and admin routes, move HealthCheckPage to `/health`).
- **Modify:** `frontend/src/services/settingsService.js` (settings and contact API calls).

---

## 12. Potential Conflicts & Mitigations

1. **Root Route (`/`) Transition:**
   - *Conflict:* `/` currently points to `HealthCheckPage`.
   - *Mitigation:* Move `HealthCheckPage` to `/health` while keeping `/api/health` intact for backend monitoring. Mount `HomePage` at `/` inside `PublicLayout`.
2. **Preserving Phase 8 Settings Features:**
   - *Conflict:* `AdminSettings.jsx` has active controls for Guidelines PDF upload, download, revert, submission instructions, payment rules, and 6 executive PDF summary reports.
   - *Mitigation:* Tabs 1 & 2 of `AdminSettings.jsx` preserve the exact Phase 8 UI cards, state variables, and handlers without altering their behavior.
3. **Contact Email Delivery Failure:**
   - *Conflict:* SMTP timeouts or configuration issues could cause contact form submission failure.
   - *Mitigation:* Isolate email dispatch in a non-blocking `try...catch` block. The `ContactMessage` is always committed to MongoDB and returns HTTP 201.
4. **Countdown Target Interference:**
   - *Conflict:* Coupling the countdown target to round deadlines could prematurely lock submissions or confuse users.
   - *Mitigation:* The countdown timer is driven by an independent `countdownTarget` object that has zero connection to submission cutoff logic.
