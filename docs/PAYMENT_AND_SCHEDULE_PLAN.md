# INNOVATHON 2026 – Payment & Event Schedule Updates Implementation Plan

## Overview & Current State Inspection

Following inspection of the existing codebase:
1. **Payment Foundation**:
   - The one-time team registration fee (₹1,500) has already been established in `HackathonSettings`, `paymentService`, and controllers.
   - The backend enforces ₹1,500 server-side, blocks non-shortlisted teams, prevents duplicate UTRs, and gates Round 2 access exclusively on admin verification.
   - Screenshot uploads and magic bytes verification are securely handled in `backend/uploads/payments/`.
2. **Current Payment Gaps to Address**:
   - `PaymentPage.jsx` needs dynamic admin-configured payment instructions instead of static text.
   - In the "Under Review" state, the submitted date and screenshot preview status need explicit display.
   - Admin UPI configuration in `AdminRoundManagement.jsx` allows uploading QR and setting UPI ID, but needs a field to edit `paymentInstructions` and an API endpoint to update them without requiring re-uploading an image every time.
   - Admin Payments table should explicitly display team leader details (name, email, mobile) alongside team info.
3. **Event Schedule State**:
   - Event dates currently have hardcoded fallbacks in student components (e.g. `Round3Info.jsx` with `December 5, 2026`, and static roadmap items in `StudentDashboard.jsx`).
   - `HackathonSettings` contains general `importantDates: [{ label, date }]` and `countdownTarget`, but lacks a structured, admin-editable `eventSchedule` object with the requested defaults:
     - **Round 1**: December 9, 2026
     - **Round 2**: December 16, 2026
     - **Round 3 – Day 1**: December 21, 2026
     - **Round 3 – Day 2**: December 22, 2026
   - No dedicated admin date-picker interface currently exists for modifying these 4 event dates.

---

## Architecture & Proposed Changes

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                             ADMIN CONTROLS                                  │
│                                                                             │
│  [AdminSettings / AdminRoundManagement]                                     │
│   ├── Event Schedule Manager (Date Pickers: R1, R2, R3-Day1, R3-Day2)       │
│   ├── Event Descriptions & Reporting Info                                   │
│   └── UPI Configuration (UPI ID, QR Image Upload, Payment Instructions)     │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                            BACKEND (EXPRESS)                                │
│                                                                             │
│  [HackathonSettings Model]                                                  │
│   ├── eventSchedule: { round1Date, round2Date, round3Day1Date, ... }        │
│   ├── upiId, paymentQrPath, paymentInstructions                             │
│   └── importantDates (auto-synced)                                          │
│                                                                             │
│  [API Endpoints]                                                            │
│   ├── GET  /api/settings/schedule         (Public/Student read)             │
│   ├── PUT  /api/settings/schedule         (Admin only, Asia/Kolkata valid.) │
│   ├── PUT  /api/settings/payment-config   (Admin only, UPI ID + instruct.)  │
│   └── POST /api/settings/payment-qr       (Admin only, QR upload + instruct)│
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                           STUDENT DASHBOARD & UI                            │
│                                                                             │
│  [Student Views]                                                            │
│   ├── StudentDashboard: Dynamic Competition Roadmap & next steps from admin │
│   ├── PaymentPage: Dynamic QR, UPI ID, instructions, UTR, date & status     │
│   ├── Round3Info: Dynamic Round 3 dates (Dec 21 & 22), venue & reporting    │
│   └── Countdown & Public Timeline: Auto-synced with admin schedule          │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Detailed Implementation Breakdown

### PART 1: Manual UPI Payment System

#### 1. Backend Updates:
1. **`HackathonSettings.js`**:
   - Add `paymentInstructions: { type: String, default: '1. Scan the official UPI QR code or copy the UPI ID.\n2. Pay ₹1,500 using any UPI app (GPay, PhonePe, Paytm, BHIM).\n3. Copy the 12-digit UTR / Transaction ID from your payment receipt.\n4. Upload the screenshot receipt and submit payment proof.' }`.
2. **`settingsController.js` & `settingsRoutes.js`**:
   - Add `PUT /api/settings/payment-config` (Admin only) to update `upiId` and `paymentInstructions` without requiring re-upload of a QR image.
   - Update `POST /api/settings/payment-qr` to also persist `paymentInstructions` if supplied in the form data.
   - Include `paymentInstructions` in `getPublicSettings` and `paymentService.getPaymentDetails`.
3. **`paymentController.js`**:
   - In `listPayments`, populate `team.leader` with `fullName email mobile` so the admin payments table receives complete leader details.
   - Ensure the student `getMyTeamPayment` response provides `submittedAt` and screenshot details for the latest payment.

#### 2. Frontend Updates:
1. **`PaymentPage.jsx`**:
   - **Display Registration Fee**: Highlighted ₹1,500 one-time fee per team.
   - **UPI Details**: Display UPI ID with one-click copy button, and merchant QR code viewer.
   - **Dynamic Instructions**: Render admin-configured payment instructions (`paymentData.paymentInstructions`).
   - **Submission Form**: UTR / Transaction ID text input + screenshot file uploader (PNG, JPG, WEBP, max 5 MB) with live preview.
   - **Under Review Card**: Display:
     - Status: "Payment Pending / Under Review"
     - Submitted UTR number
     - Submitted Date & Time (formatted with `en-IN` locale)
     - Payment Screenshot Status (e.g. "Screenshot uploaded & securely stored") with a "View Uploaded Proof" thumbnail modal.
2. **`AdminRoundManagement.jsx`**:
   - In the UPI Configuration form, add a `paymentInstructions` textarea so the admin can edit and save instructions.
   - In the Payments Table:
     - Display Team Name, Team ID, and Team Leader details (Name, Email, Mobile).
     - Display Payment Amount (₹1,500).
     - Display UTR / Transaction ID with copy button.
     - Display Screenshot thumbnail with full preview modal.
     - Display Submission Date & Time.
     - Display Status badge with Verify and Reject (mandatory reason modal) buttons.

---

### PART 2: Admin-Controlled Event Schedule

#### 1. Backend Updates:
1. **`HackathonSettings.js`**:
   - Add `eventSchedule` subdocument:
     ```javascript
     eventSchedule: {
       round1Date: {
         type: Date,
         default: () => new Date('2026-12-09T00:00:00.000+05:30'),
       },
       round2Date: {
         type: Date,
         default: () => new Date('2026-12-16T00:00:00.000+05:30'),
       },
       round3Day1Date: {
         type: Date,
         default: () => new Date('2026-12-21T00:00:00.000+05:30'),
       },
       round3Day2Date: {
         type: Date,
         default: () => new Date('2026-12-22T00:00:00.000+05:30'),
       },
       round1Description: {
         type: String,
         default: 'Online Abstract & Concept Paper Submission',
       },
       round2Description: {
         type: String,
         default: 'Online Prototype & Architecture Review (Shortlisted Teams)',
       },
       round3Description: {
         type: String,
         default: '24-Hour On-Campus Grand Finale Hackathon',
       },
       round3ReportingInfo: {
         type: String,
         default: 'Reporting Time: 08:30 AM IST. Sri Ramakrishna Institute of Technology, Coimbatore.',
       },
     }
     ```
2. **`settingsController.js`**:
   - `getEventSchedule`: Public/participant read endpoint returning `eventSchedule`.
   - `updateEventSchedule`: Admin-only endpoint validating date formats (`Asia/Kolkata` time zone), updating `eventSchedule`, syncing with `importantDates` array and `round3Venue.date`, and saving.
   - Include `eventSchedule` in `getPublicSettings`.
3. **`settingsRoutes.js`**:
   - Mount `GET /api/settings/schedule` (Public/Participant).
   - Mount `PUT /api/settings/schedule` (Protected, Admin only).

#### 2. Frontend Updates:
1. **`settingsService.js`**:
   - Add `getEventSchedule()` and `updateEventSchedule(data)`.
   - Add `updatePaymentConfig({ upiId, paymentInstructions })`.
2. **Admin Dashboard UI (`AdminSettings.jsx` & `AdminRoundManagement.jsx`)**:
   - In `AdminSettings.jsx` tab `countdown_schedule` (or renamed to `event_schedule`):
     - Date-pickers for:
       - **Round 1 Date** (Default: `2026-12-09`)
       - **Round 2 Date** (Default: `2026-12-16`)
       - **Round 3 – Day 1 Date** (Default: `2026-12-21`)
       - **Round 3 – Day 2 Date** (Default: `2026-12-22`)
     - Text inputs for round descriptions & Round 3 reporting information.
     - "Save Event Schedule" action with instant toast notification.
     - Schedule summary preview card showing how dates appear to students.
   - In `AdminRoundManagement.jsx`:
     - Display a schedule snapshot card in the Rounds header.
3. **Student Dashboard & Participant Views**:
   - **`StudentDashboard.jsx`**:
     - Fetch `eventSchedule` on mount (or via `settingsService.getPublicSettings`).
     - Render dynamic dates in the **Competition Roadmap**:
       - Round 1 card: dynamic date (e.g., Dec 9, 2026).
       - Round 2 card: dynamic date (e.g., Dec 16, 2026).
       - Round 3 card: dynamic dates (e.g., Dec 21 – Dec 22, 2026).
   - **`Round3Info.jsx`**:
     - Replace hardcoded fallback date with dynamic `round3Day1Date` and `round3Day2Date`.
     - Display dynamic reporting time and instructions.
   - **`CountdownTimer.jsx` / Public Pages**:
     - Connect to the dynamic dates so homepage countdown and dates update automatically when the admin changes them.

---

## Testing Plan (13 Scenarios)

We will write and execute an automated verification script (`backend/tests/schedule_and_payment_verification.js`) plus browser & API tests covering:

| # | Test Scenario | Expected Outcome |
|---|---|---|
| 1 | Non-shortlisted team attempts payment | HTTP 400 rejection; UI displays "Not Eligible" |
| 2 | Shortlisted team views payment page | UI displays ₹1,500 fee, QR code, UPI ID, dynamic instructions |
| 3 | Student submits UTR & screenshot | Payment created (`status: 'Submitted'`); UI displays UTR, date, screenshot status |
| 4 | Admin previews payment screenshot | Admin streams authorized image (`Cache-Control: private, no-store`) |
| 5 | Admin verifies or rejects payment | Verify sets status to `Verified`; Reject records reason and sets `Rejected` |
| 6 | Verified payment unlocks Round 2 | All team members gain access to Round 2 submission |
| 7 | Duplicate UTR submissions blocked | Cross-team reuse of same active/verified UTR returns HTTP 409 |
| 8 | No second payment for Round 3 | Round 3 finalists access venue without any payment request |
| 9 | Admin changes Round 1 date | Date successfully saved in `HackathonSettings` via `PUT /api/settings/schedule` |
| 10 | Admin changes Round 2 date | Date successfully saved and validated |
| 11 | Admin changes both Round 3 dates | Both Day 1 and Day 2 dates updated and stored |
| 12 | Updated dates appear on Student Dashboard | Student API and dashboard reflect updated schedule |
| 13 | Student attempts to modify event dates | HTTP 403 Forbidden (Admin role strictly enforced) |

---

## Safety & Data Preservation Assurances

- **Zero Hardcoding**: Personal UPI credentials and event dates will never be hardcoded in frontend files.
- **No Third-Party Gateways**: No Razorpay, Stripe, or other paid gateway SDKs. Pure manual UPI QR + UTR verification.
- **No Production Record Alteration**: Existing registered teams, submissions, payment records, and user credentials remain intact.
- **Fail-Safe Rollback**: In tests, isolated records with cleanup routines will be used to protect existing database state.
