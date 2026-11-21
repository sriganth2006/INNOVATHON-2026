ROLE
You are a senior full-stack engineer and technical lead. Build "INNOVATHON 2026", a complete inter-college hackathon management website organized by Craffix Web Technologies (Host Institution: Sri Ramakrishna Institute of Technology, Coimbatore), end to end: frontend, REST API, database, auth, email, file uploads, QR payment flow, exports. First produce an implementation plan and wait for my approval. Then build phase by phase, run and verify each phase yourself (start the servers, call the APIs, open the app in the browser and test the flows), and report results before continuing.

TECH STACK (fixed)
- Frontend: React + Vite + Tailwind CSS, React Router, Axios, Context API for auth
- Backend: Node.js + Express REST API, MVC structure
- Database: MongoDB + Mongoose (MongoDB Atlas via MONGO_URI; local fallback)
- Auth: JWT + bcrypt, role middleware (student, mentor, admin)
- Email/OTP: Nodemailer (SMTP from .env)
- Uploads: Multer, saved to /uploads; allowed types: PDF, PPT, PPTX, DOC, DOCX, images (for payment screenshots and QR), and common video formats (MP4, MOV, WEBM)
- Exports: json2csv (CSV) and PDFKit (PDF)
- Security: helmet, cors, express-rate-limit, express-validator, express-mongo-sanitize, dotenv
- Structure: separate backend/ and frontend/ folders, .env.example in both, README with setup steps. Clean, commented, beginner-friendly code. Consistent JSON response: {success, message, data}. Centralized error handling.

ROLES
1. Student: registers and verifies email by OTP, then acts as Team Leader (creates a team) or Team Member (joins a team).
2. Mentor: cannot self-register. Admin creates the account; the system generates a unique Mentor ID (e.g. MEN-2026-001) and a temporary password, emailed to the mentor. Mentor logs in with Mentor ID + password.
3. Admin: authorized company administrator (seeded account).

BUSINESS RULES
- Team size: minimum 4, maximum 5 members including the leader (stored in HackathonSettings so admin can change it).
- One student belongs to one team only. No duplicate join requests. Only the leader accepts or rejects requests. Leader can remove members before final submission.
- Team creation needs: team name, Mentor ID (show the mentor's name for confirmation before saving), one of four domains. Generate a unique Team ID and a shareable invitation link.
- Round 1 is FREE.
- Payment: only teams shortlisted after Round 1 must pay. The admin decides the amount on the spot, so the amount is NOT fixed in settings: when the admin shortlists a team (or a batch of teams), they enter the payment amount, and the team sees that exact amount.
- Payment method: static UPI QR scanner flow (no payment gateway API). Show the admin-uploaded QR (uploaded in Settings) with the admin-set amount; the team pays by scanning it, then the leader submits the transaction ID and uploads a screenshot; the admin verifies manually and marks it Verified or Rejected. Only teams with a Verified payment can submit Round 2. Build the Payment module behind a service layer so a gateway such as Razorpay can be added later without changing the rest of the app.
- No file size limit for uploads (PDF, Word, PPT, video). Do not add app-level size caps; make the limit an optional env variable (MAX_UPLOAD_MB, empty = unlimited), stream files to disk, and validate file type and extension only.
- Results are visible publicly only after the admin publishes them per round. Selection and rejection emails are sent automatically when the admin confirms a round.
- Status values: Pending, Selected, Not Selected, Qualified for Next Round, Finalist.

PAGES AND FEATURES
Public:
- Home: navbar (Home, Apply, Results, Login, Contact Us); banner (name, logo, tagline); About; four domains; three rounds; important dates; team rules; prizes; downloadable guidelines PDF; Apply Now button; footer (logo, about, contact, social). All dates, domains, rules, prizes are loaded from HackathonSettings so admin can edit them.
- Apply: student registration (full name, email, email OTP, mobile, college, department, year, password, confirm password), forgot password with OTP.
- Results: sections for Round 1, 2, 3 and Final; search by Team Name or Team ID; show team name, college, mentor name, status; only published data.
- Login: tabs for Student, Mentor, Admin.
- Contact Us: company name, address, email, phone, Google Maps embed, social links, form (name, email, subject, message) saved to DB and emailed to admin.

Student dashboard: edit profile; create team; view team and mentor; manage join requests; invite link; select domain; Round 1 submission (title, problem statement, proposed solution, innovation and uniqueness, expected outcome, PPT/PDF/Word upload, optional video); payment screen (amount set by admin, QR, transaction ID, screenshot, status); Round 2 submission (languages, frameworks, tools and technologies, implementation approach, technical architecture, upload); Round 3 info (confirmation, venue, reporting time, 24-hour instructions); status tracking; notifications; mentor feedback; results.

Mentor dashboard: profile; assigned teams with leader, members, college; project ideas; review Round 1 and Round 2 submissions; give feedback; track team status; change password.

Admin dashboard: overview (total students, teams, mentors; college-wise and domain-wise counts via aggregation); student and team lists with search and filters; mentor management (create mentor, generate Mentor ID, assign mentors, activity); round management (view Round 1, shortlist teams and set payment amount, verify payments, view Round 2, select for Round 3, manage finalists, publish results per round); email center (selection, rejection, advancement, announcements); every list exportable as CSV and PDF; settings page (dates, domains, rules, prizes, team size, payment QR image, guidelines PDF, venue details).

DATABASE COLLECTIONS
User, Otp (TTL index, hashed 6-digit code, 10 min expiry, max 5 attempts), Mentor, Team (teamId, teamName, leader, members[], mentor, domain, currentRound, status, paymentStatus, paymentAmount), JoinRequest, Submission (team, round, fields, fileUrls, mentorFeedback), Payment (team, amount, transactionId, screenshotUrl, status), RoundResult (team, round, status, published), Announcement, ContactMessage, HackathonSettings. Add indexes and unique constraints (email, teamId, mentorId).

API GROUPS
/api/auth, /api/teams, /api/submissions, /api/payments, /api/mentor, /api/admin, /api/results, /api/contact, /api/settings, /api/health. Protect every route with role middleware and validate every input.

BUILD PHASES (stop after each for my confirmation)
1. Setup: both skeletons, DB connection, all models, seed script (one admin + default settings), health route.
2. Auth: student register, OTP verify/resend, login, forgot/reset password, role middleware, React auth pages and protected routes.
3. Admin and mentor accounts: mentor creation, Mentor ID generation, mentor login, public mentor-name lookup.
4. Teams: create, join by code or link, requests, accept/reject, remove, size rules, student dashboard UI.
5. Round 1: submission with uploads, mentor review and feedback.
6. Admin round management: shortlist with per-team payment amount, QR payment submission and admin verification, Round 2 submission and review, Round 3 selection.
7. Results, publish toggles, automatic emails with HTML templates.
8. Exports (CSV and PDF) and the guidelines PDF.
9. Public pages and polished responsive UI.
10. Security hardening, tests (Postman collection plus Jest and Supertest for auth and team rules), final end-to-end walkthrough of the full student workflow, and a bug/gap report against this spec.

QUALITY BAR
Responsive, accessible UI with loading and error states and toasts. No hardcoded secrets. After each phase tell me: files created, how to run, what you tested and the results. If anything in this spec is ambiguous, state your assumption and continue rather than stopping.