# INNOVATHON 2026 — Project Specification

## ROLE

You are a senior full-stack engineer and technical lead. Build **INNOVATHON 2026**, a complete inter-college hackathon management website organized by Craffix Web Technologies (Host Institution: Sri Ramakrishna Institute of Technology, Coimbatore).

Build the complete application end to end, including frontend, REST API, database, authentication, email, file uploads, QR payment flow, and exports.

First produce an implementation plan and wait for my approval. Then build phase by phase. Run and verify each phase yourself wherever the environment permits: start the servers, call the APIs, open the app in a browser, and test the workflows. Report the results before continuing to the next phase.

Do not claim that a feature or workflow has been tested unless it has actually been tested.

---

## TECH STACK (FIXED)

- **Frontend:** React + Vite + Tailwind CSS, React Router, Axios, Context API for authentication.
- **Backend:** Node.js + Express REST API, MVC architecture.
- **Database:** MongoDB + Mongoose (MongoDB Atlas via `MONGO_URI`; local MongoDB fallback).
- **Authentication:** JWT + bcrypt, role-based middleware (`student`, `admin`).
- **Email/OTP:** Nodemailer (SMTP configuration through `.env`).
- **File Uploads:** Multer disk storage under `backend/uploads`.
  - Round 1 submissions: PDF only, maximum 10 MB per file.
  - Round 2 submissions: PDF only, maximum 25 MB per file.
  - Payment QR images: PNG, JPG, JPEG, WEBP, maximum 15 MB.
  - Payment screenshots: PNG, JPG, JPEG, WEBP, maximum 5 MB through the dedicated payment upload endpoint.
  - Guidelines: PDF only, maximum 10 MB.
  - Validate file extensions and MIME types.
  - Store files using generated unique filenames.
  - Serve files through the appropriate backend controllers and protected routes wherever access requires authorization.
- **Exports:** `json2csv` for CSV and PDFKit for PDF.
- **Security:** Helmet, CORS, express-rate-limit, express-validator, express-mongo-sanitize, dotenv.
- **Project Structure:** Separate `backend/` and `frontend/` folders, `.env.example` in both, and a README containing setup instructions.
- **Code Quality:** Clean, commented, beginner-friendly code with consistent JSON responses:
  `{ success, message, data }`.
- **Error Handling:** Centralized error-handling middleware.

---

## ROLES

### 1. Student

- Registers and verifies their email using OTP.
- Can create a team and become its Team Leader.
- Can join an existing team as a Team Member.
- Can manage team-related activities according to their permissions.
- Only the Team Leader can perform leader-specific actions.

### 2. Admin

- Authorized company administrator.
- Admin account is created through the seed/setup process.
- Has access to the administrative dashboard and management features.

### Mentor Information — Important

The account-based Mentor portal and Mentor login system have been removed.

Faculty mentor information is collected directly from the student Team Leader during team registration and stored as team-associated information.

The following four fields must be maintained:

- Mentor Name
- Mentor Phone Number
- Mentor Email
- Mentor Department

Mentors do not register, log in, access dashboards, review submissions, or manage teams through separate accounts.

Admin users can view and update the mentor information associated with each team.

---

## BUSINESS RULES

### Team Management

- Team size: minimum 4 and maximum 5 members, including the Team Leader.
- Team size limits must be stored in `HackathonSettings` so the Admin can change them.
- One student can belong to only one team.
- Duplicate join requests are not allowed.
- Only the Team Leader can accept or reject join requests.
- The Team Leader can remove team members before final submission.
- Team creation requires:
  - Team Name
  - Domain
  - Mentor Name
  - Mentor Phone Number
  - Mentor Email
  - Mentor Department
- Generate a unique Team ID.
- Generate a shareable team invitation link or invitation code.

### Round 1

- Round 1 is FREE.
- Students submit their project idea and supporting details.
- Round 1 submission accepts PDF files only, with a maximum file size of 10 MB per file.
- No separate Mentor account or Mentor review workflow is required.

### Payment

- Only teams shortlisted after Round 1 must pay.
- The Admin decides the payment amount when shortlisting a team or a batch of teams.
- Payment amount is not fixed in the general settings.
- The exact amount entered by the Admin must be displayed to the shortlisted team.
- Payment uses a static UPI QR scanner flow. No payment gateway API is required.
- The QR image is uploaded and managed by the Admin through Settings.
- The Team Leader:
  1. Views the payment amount.
  2. Scans the Admin-uploaded UPI QR.
  3. Completes the payment.
  4. Enters the transaction ID.
  5. Uploads the payment screenshot.
- The Admin manually verifies the payment and marks it as `Verified` or `Rejected`.
- Only teams with `Verified` payment status can submit Round 2.
- Build the Payment module behind a service layer so a gateway such as Razorpay can be integrated later without changing the rest of the application.

### File Upload Rules

All uploads use Multer disk storage under `backend/uploads`.

| Upload Category | Allowed File Type | Maximum File Size |
|---|---|---:|
| Round 1 submission | PDF | 10 MB |
| Round 2 submission | PDF | 25 MB per file |
| Payment QR image | PNG, JPG, JPEG, WEBP | 15 MB |
| Payment screenshot — dedicated payment endpoint | PNG, JPG, JPEG, WEBP | 5 MB |
| Guidelines document | PDF | 10 MB |

- Validate file extensions and MIME types.
- Generate unique filenames to avoid overwriting existing files.
- Do not expose sensitive uploaded files through unrestricted public static routes.
- Use appropriate backend controllers and authorization checks to serve uploaded files.
- Ensure rejected or incomplete uploads are handled safely.
- Do not describe the application as supporting unlimited uploads.

### Results and Notifications

- Results are visible publicly only after the Admin publishes them for the relevant round.
- Selection and rejection emails are sent automatically when the Admin confirms a round.
- Advancement and announcement emails should be supported.

### Status Values

Use consistent status values throughout the application:

- Pending
- Selected
- Not Selected
- Qualified for Next Round
- Finalist

Payment status must be maintained separately, including:

- Pending
- Verified
- Rejected

---

## PAGES AND FEATURES

### A. Public Website

#### Home Page

Include:

- Navbar: Home, Apply, Results, Login, Contact Us.
- Banner containing event name, logo, and tagline.
- About section.
- Four hackathon domains.
- Three-round explanation.
- Important dates.
- Team rules.
- Prizes.
- Downloadable guidelines PDF.
- Apply Now button.
- Footer with logo, about information, contact details, and social links.

All configurable information, including dates, domains, rules, and prizes, must be loaded from `HackathonSettings` so the Admin can update it.

#### Apply Page

Student registration must include:

- Full Name
- Email
- Email OTP verification
- Mobile Number
- College
- Department
- Year of Study
- Password
- Confirm Password

Also include forgot-password and password-reset functionality using OTP.

#### Results Page

Display sections for:

- Round 1
- Round 2
- Round 3
- Final Results

Provide search by Team Name or Team ID.

Display:

- Team Name
- Team ID
- College
- Faculty Mentor Name
- Status

Only published results must be visible publicly.

#### Login Page

- Unified login for Student and Admin.
- Determine the user's role automatically after successful authentication.
- Redirect users to the appropriate dashboard.

#### Contact Us Page

Include:

- Company Name
- Address
- Email
- Phone
- Google Maps embed
- Social links
- Contact form containing Name, Email, Subject, and Message.

Contact messages must be saved in the database and emailed to the Admin.

---

### B. Student Dashboard

Include the following features:

#### Profile Management

- View and edit student profile.
- Display personal and academic details.

#### Team Management

- Create a team.
- Enter team name and select domain.
- Enter all four faculty mentor details:
  - Mentor Name
  - Mentor Phone Number
  - Mentor Email
  - Mentor Department
- View team information.
- View team members and Team Leader details.
- View faculty mentor information.
- Manage incoming join requests if the student is the Team Leader.
- Accept or reject join requests.
- Remove members according to the team rules.
- Generate and share an invitation link or code.

#### Round 1 Submission

Collect:

- Project Title
- Problem Statement
- Proposed Solution
- Innovation and Uniqueness
- Expected Outcome
- PDF upload (maximum 10 MB).

Only PDF uploads are supported for Round 1.

#### Payment Screen

Display:

- Payment amount set by the Admin.
- Admin-uploaded UPI QR image.
- Transaction ID input.
- Payment screenshot upload.
- Payment verification status.

Only the Team Leader should be able to submit payment details.

#### Round 2 Submission

Accessible only after payment is verified.

Collect:

- Programming Languages
- Frameworks
- Tools and Technologies
- Implementation Approach
- Technical Architecture
- PDF upload (maximum 25 MB per file).

#### Round 3 Information

Display:

- Qualification confirmation.
- Venue.
- Reporting time.
- 24-hour hackathon instructions.
- Other relevant event information.

#### Additional Features

- Round status tracking.
- Notifications.
- Published results.
- Team and submission history.

---

### C. Admin Dashboard

#### Overview

Display:

- Total Students
- Total Teams
- Teams with Faculty Mentor Information
- College-wise counts using aggregation.
- Domain-wise counts using aggregation.
- Round-wise statistics.
- Payment statistics.

#### Student and Team Management

- Student list with search and filters.
- Team list with search and filters.
- View team rosters.
- View Team Leader details.
- View faculty mentor details:
  - Mentor Name
  - Mentor Phone Number
  - Mentor Email
  - Mentor Department
- Update faculty mentor information associated with a team.
- View team domain and submission status.

#### Round Management

The Admin must be able to:

1. View Round 1 submissions.
2. Shortlist teams after Round 1.
3. Enter a payment amount for each shortlisted team.
4. View payment transaction IDs and screenshots.
5. Verify or reject payments manually.
6. View Round 2 submissions.
7. Select teams for Round 3.
8. Manage finalists.
9. Publish results separately for each round.

#### Email Center

Support:

- Selection emails.
- Rejection emails.
- Round advancement emails.
- Announcements.
- Other event-related notifications.

#### Exports

Every relevant Admin list should support CSV and PDF exports.

Team exports must include all four faculty mentor fields:

- Mentor Name
- Mentor Phone Number
- Mentor Email
- Mentor Department

#### Settings Page

The Admin must be able to manage:

- Important dates.
- Domains.
- Team rules.
- Minimum and maximum team size.
- Prizes.
- Payment QR image.
- Guidelines PDF.
- Venue details.
- Reporting time.
- Round-related information.
- Public contact and event information.

Payment amounts remain team-specific and are entered during shortlisting, not configured as a fixed general setting.

---

## DATABASE COLLECTIONS

Implement the required MongoDB collections using Mongoose.

### 1. User

Stores student and Admin account information.

Use role values:

- `student`
- `admin`

Apply unique constraints and indexes where appropriate, especially for email.

### 2. Otp

- TTL index.
- Hashed six-digit OTP.
- Ten-minute expiry.
- Maximum five verification attempts.

### 3. Team

Include:

- teamId
- teamName
- leader
- members[]
- teamMembers[]
- mentorName
- mentorEmail
- mentorPhone
- mentorDepartment
- domain
- currentRound
- status
- paymentStatus
- paymentAmount

Apply a unique constraint to Team ID.

Mentor information must be stored directly in the Team document. Do not create a separate Mentor account workflow.

### 4. JoinRequest

Stores student join requests, team references, request status, and timestamps.

### 5. Submission

Include:

- team
- round
- submission fields
- fileUrls
- timestamps

Do not implement a separate Mentor feedback workflow.

### 6. Payment

Include:

- team
- amount
- transactionId
- screenshotUrl
- status
- verification details
- timestamps

### 7. RoundResult

Include:

- team
- round
- status
- published
- timestamps

### 8. Announcement

Stores Admin announcements and publication information.

### 9. ContactMessage

Stores contact form submissions.

### 10. HackathonSettings

Stores configurable event information, including:

- Dates
- Domains
- Team size rules
- Prizes
- Payment QR path
- Guidelines PDF path
- Venue details
- Reporting time
- Public contact information

### Legacy Mentor Collection

The old `Mentor` collection is archived legacy functionality only.

- Do not create Mentor accounts.
- Do not implement Mentor login.
- Do not expose Mentor APIs or dashboards.
- Do not use the legacy collection in current application workflows.
- Preserve existing database records unless an explicitly approved migration or cleanup requires otherwise.

Add appropriate indexes, validation, references, and unique constraints.

---

## API GROUPS

Implement REST APIs under:

- `/api/auth`
- `/api/teams`
- `/api/submissions`
- `/api/payments`
- `/api/admin`
- `/api/results`
- `/api/contact`
- `/api/settings`
- `/api/health`

Requirements:

- Protect routes using authentication and role middleware.
- Student routes must enforce ownership and Team Leader permissions.
- Admin routes must require Admin authorization.
- Validate every input.
- Use consistent JSON responses.
- Handle errors centrally.
- Do not create Mentor account, login, or management API endpoints.

---

## BUILD PHASES

Stop after each phase and wait for my confirmation before continuing.

### Phase 1 — Setup

- Create backend and frontend skeletons.
- Configure MongoDB connection.
- Create required models.
- Implement Admin seed script.
- Create default HackathonSettings.
- Implement health-check route.
- Configure environment variables and `.env.example` files.

### Phase 2 — Authentication

- Student registration.
- OTP verification.
- OTP resend.
- Login.
- Forgot password.
- Reset password.
- JWT authentication.
- Role middleware.
- React authentication pages.
- Protected routes.

### Phase 3 — Admin and Team-Associated Mentor Information

- Admin account creation and management.
- Admin authorization.
- Team schema support for all four faculty mentor fields.
- Validation of mentor details during team creation.
- Admin ability to view and update team-associated mentor information.
- Ensure no separate Mentor account, login, dashboard, or public Mentor lookup exists.

### Phase 4 — Teams

- Create teams.
- Join using invitation code or link.
- Join requests.
- Accept and reject requests.
- Remove team members.
- Enforce team-size rules.
- Enforce one-team-per-student rule.
- Student dashboard team UI.
- Display faculty mentor information with team details.

### Phase 5 — Round 1

- Round 1 submission form.
- PDF-only upload (maximum 10 MB).
- File validation.
- Secure file storage.
- Protected file downloads.
- Student submission status.
- Admin visibility into Round 1 submissions.

### Phase 6 — Admin Round Management and Payments

- Admin Round 1 management.
- Shortlist teams.
- Set individual payment amounts during shortlisting.
- Display payment amount to shortlisted teams.
- Display Admin-uploaded QR image.
- Student payment transaction ID submission.
- Payment screenshot upload.
- Admin payment verification and rejection.
- Restrict Round 2 submission to teams with verified payments.
- Round 2 submission and PDF upload (maximum 25 MB per file).
- Admin Round 2 review.
- Round 3 selection and management.

### Phase 7 — Results and Notifications

- Round-wise results.
- Admin publication controls.
- Public results visibility.
- Search by Team Name and Team ID.
- Automatic selection emails.
- Automatic rejection emails.
- Advancement emails.
- HTML email templates.
- Announcements and notification support.

### Phase 8 — Exports and Guidelines

- CSV exports.
- PDF exports.
- Student exports.
- Team exports.
- Submission exports.
- Payment exports.
- Include all four faculty mentor fields in team exports.
- Guidelines PDF upload and download.

### Phase 9 — Public Pages and UI

- Home page.
- About section.
- Domains.
- Rounds.
- Important dates.
- Team rules.
- Prizes.
- Apply page.
- Login page.
- Results page.
- Contact Us page.
- Responsive design.
- Admin and Student dashboard polish.

### Phase 10 — Security, Testing, and Final Verification

- Security hardening.
- Input validation.
- Authentication and authorization testing.
- File upload security testing.
- Payment workflow testing.
- Team rule testing.
- Postman collection.
- Jest and Supertest tests for authentication and team rules.
- Final end-to-end walkthrough of the complete student workflow.
- Verify Admin workflows.
- Verify public result publication.
- Verify email and export workflows where configured.
- Prepare a final bug and gap report comparing the implementation against this specification.

---

## QUALITY BAR

- Responsive and accessible UI.
- Consistent design across all pages.
- Loading states.
- Error states.
- Toast notifications.
- No hardcoded secrets.
- Environment-based configuration.
- Secure authentication and authorization.
- Proper validation on both frontend and backend.
- Reliable file upload and download handling.
- Maintainable code and clear folder structure.

After each phase, report:

1. Files created or modified.
2. Features implemented.
3. How to run the application.
4. Tests performed.
5. Actual test results.
6. Known issues or incomplete items.

Do not proceed to the next phase without my confirmation.

If anything in this specification is ambiguous, state your assumption and continue rather than stopping unnecessarily.