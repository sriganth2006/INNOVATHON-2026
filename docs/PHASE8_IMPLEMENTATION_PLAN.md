# INNOVATHON 2026 — Phase 8 Implementation Plan
## Exports (CSV and PDF) and Hackathon Guidelines

**Target Phase:** Phase 8  
**Reference Documents:** `PROJECT_SPEC.md`, `AGENTS.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/PHASE_STATUS.md`  
**Current Date:** 2026-11-18  
**Status:** PROPOSED (Awaiting User Approval — Implementation Has NOT Started)

---

## 1. Executive Summary & Objectives

The primary objective of Phase 8 is to deliver enterprise-grade data export capabilities and automated document generation for **INNOVATHON 2026**.

Phase 8 provides:
1. **Administrative CSV Exports (RFC-4180 Compliant with Hardened Formula Injection Defense & Numeric Resolution)**:
   - High-performance, cursor-streaming exports for: Students, Mentors, Teams & Rosters, Round 1 Submissions & Review Status, Round 2 Submissions & Review Status, Payments (Round 2 & 3), and Round Results / Finalists.
   - Comprehensive sanitization against CSV Formula Injection (CWE-1236) by detecting formula trigger symbols (`=`, `+`, `-`, `@`, `\t`, `\r`) even when preceded by leading whitespace or control characters.
   - Clean resolution of the negative number / formula conflict: genuine JavaScript numeric types (`typeof value === 'number' && Number.isFinite(value)`) originating from schema numeric fields are strictly preserved as unquoted raw numbers, while untrusted text strings starting with formula trigger characters (including negative-looking strings and expressions) are escaped by prepending a literal single-quote `'`.
   - Strict exclusion of all sensitive fields (passwords, OTPs, JWT secrets, local server file paths, internal IDs).
   - UTF-8 BOM encoding (`\ufeff`) for seamless display of Indian names and non-ASCII characters in Microsoft Excel.
   - Unlimited cursor streaming: CSV exports stream directly to the response socket with constant $O(1)$ memory without silent record truncation.
2. **Administrative PDF Reports (Branded Vector Layouts via PDFKit with Managed Memory & Record Limits)**:
   - Professional PDF reports featuring the INNOVATHON 2026 event header, organizer accreditation ("Craffix Web Technologies"), timestamped audit stamps, applied filter criteria summaries, clean tabular layouts with alternating row fills, and dynamic multi-page numbering (`Page X of Y`).
   - Managed memory architecture: clarifies that PDFKit `bufferPages: true` buffers page streams in Node.js heap memory to backfill total page counts across earlier pages before writing cross-references, meaning memory usage scales linearly $O(P)$ with total page count. Does not claim constant memory for PDF generation.
   - Configurable export safety ceiling: enforces a configurable record limit (`MAX_PDF_RECORDS = parseInt(process.env.MAX_PDF_RECORDS, 10) || 1000`). If a PDF export request matches more records than the ceiling, it returns a clean `400 Bad Request` informing the admin to refine filters or export as CSV.
   - Specialized executive summaries:
     - Student & Team Master Rosters
     - Round 1 and Round 2 Submission Evaluation Summaries
     - Payment & Revenue Audit Summaries (verified vs pending amounts)
     - Finalist & Winner Distinction Reports
3. **Official Hackathon Guidelines PDF System & Settings Audit**:
   - Detailed audit of the existing `HackathonSettings` model, specifying explicit schema additions (`submissionInstructions`, `paymentRules`, `guidelinesPdfOriginalName`, `guidelinesPdfUploadedAt`, `guidelinesPdfFileSize`) to eliminate hardcoded placeholders and prevent inventing fictitious event details.
   - Automated dynamic generation of a publication-ready Guidelines PDF via `PDFKit` using live configurations stored in `HackathonSettings` (About summary, 4 Domains, 3 Rounds structure, dynamic min/max team size, dynamic Round 2/3 fee structures, prizes, team rules, Round 3 venue logistics, and contact information).
   - Secure custom Guidelines PDF upload restricted to 10 MB, validated by MIME, extension, and `%PDF-` binary magic bytes, stored in a private non-static directory with random filenames, path traversal containment, and automatic old-file cleanup.
   - Public download endpoint (`GET /api/settings/guidelines/download`) providing smart fallback: serves the uploaded custom PDF if present on disk; otherwise dynamically compiles and streams the real-time settings-driven Guidelines PDF with zero exposure of server filesystem paths.
4. **Admin Dashboard Frontend Integration**:
   - Reusable `ExportButtons` component in `frontend/src/components/common/ExportButtons.jsx` providing one-click CSV and PDF exports of **all matching records** (defaulting to the full filtered dataset rather than truncating to the active 10-row dashboard table page).
   - Dedicated `AdminSettings.jsx` page managing event branding, rules, fees, venue logistics, and guidelines PDF upload/preview/revert controls.

---

## 2. Technical Architecture & Security Controls

### 2.1 Backend Request & Streaming Flow

```
                           [Incoming Request]
                                    |
          +-------------------------+-------------------------+
          |                                                   |
[GET /api/settings/guidelines/download]         [GET /api/admin/export/:resource]
  (Public Access — Binary PDF Only)             (Admin Only: protect + authorizeRoles('admin'))
          |                                                   |
  Has Custom PDF on Disk?                        Query Filter Extraction & Count Check
    /              \                             (college, domain, status, round, all=true)
  YES               NO                                        |
   |                 |                           +------------+------------+
Stream Custom   Generate Dynamic PDF via         |                         |
File via        exportService.generateGuidelines format === 'csv'          format === 'pdf'
res.download    (Real-time HackathonSettings)    |                         |
   |                 |                           Stream Cursor ($O(1) RAM) Count > MAX_PDF_RECORDS?
   +--------+--------+                           1. Type Check (Num/Str)    /            \
            |                                    2. Formula Trigger Regex YES             NO
  [Client PDF Download]                          3. RFC-4180 Escaping      |               |
                                                 4. UTF-8 BOM (\ufeff)   HTTP 400      PDFKit Stream
                                                 5. res.write(chunk)     Refine filter (bufferPages: true)
                                                                         or use CSV    doc.pipe(res)
```

---

### 2.2 Deep Security Controls

#### A. CSV Formula Injection Defense & Numeric Resolution (CWE-1236)
Spreadsheet applications (Microsoft Excel, LibreOffice Calc, Apple Numbers, Google Sheets) interpret cells starting with formula symbols (`=`, `+`, `-`, `@`, `\t`, `\r`) as executable expressions. Attackers exploit this by prepending spaces, tabs, carriage returns, or formula operators (e.g. `"   =cmd|' /C calc'!A0"`, `"-2+3+cmd|' /C calc'!A0"`, or `"\r\n+cmd"`), which spreadsheet parsers trim and evaluate.

**Conflict Resolution: Genuine Numbers vs Untrusted Negative-Looking Text:**
The trigger characters `-` (minus) and `+` (plus) create a critical tension: legitimate numbers can be negative (e.g. negative adjustments, balance differences, or numeric offsets), but malicious formula payloads also frequently begin with `-` or `+` (e.g. `"-2+3+cmd|..."` or `"-cmd|..."`).

To resolve this conflict cleanly without compromising security:
1. **Preserve Genuine JavaScript Numeric Values**:
   - If `typeof value === 'number' && Number.isFinite(value)`: The value originated as an actual numeric field from Mongoose/MongoDB (e.g. `amount: 500`, `attempts: 1`, `year: 3`, `score: 85`). These values are emitted directly as unquoted raw numbers (e.g. `500`, `-50`, `0`, `12.5`). Excel recognizes them as native numbers, preserving numerical formatting, formulas, and sorting.
2. **Treat Untrusted Text Beginning with Formula Trigger Characters as Potentially Dangerous**:
   - If `typeof value === 'string'`:
     - Detection regex: `const FORMULA_TRIGGER_REGEX = /^[\s\u0000-\u001f]*[=+\-@\t\r]/;`
     - Matches formula operators even when preceded by arbitrary whitespace, tabs, carriage returns, or ASCII control characters.
     - Any untrusted text field (e.g. `fullName`, `teamName`, `title`, `description`, `notes`, `department`, `college`, `transactionId`, `remarks`) that matches `FORMULA_TRIGGER_REGEX` is treated as potentially dangerous.
     - **Even if an untrusted string in a text field looks like a negative number (e.g. `title: "-500"` or `description: "-10.5"`), it is escaped by prepending a single quote `'` (e.g. `'-500'`, `'-10.5'`).** This prevents formula execution if the string contains hidden expression operators (`"-1+1"`, `"-2+3+cmd|..."`) or if Excel coerces text into a formula execution context.
     - Text fields should never be evaluated as formulas; prepending `'` instructs Excel to display the text verbatim while completely neutralizing formula evaluation.
3. **RFC-4180 Compliance & Escaping Pipeline**:
   - After formula sanitization, strings containing commas, quotes, or newlines are wrapped in double quotes, with internal quotes escaped as `""`.
   - Pipeline order:
     `Raw Value -> Type Check (if number, return raw number) -> If string: Formula Trigger Check & Prefix Escape (') -> RFC-4180 Escaping -> Stream to Client`.

#### B. PDF Pagination Architecture & Heap Memory Management
1. **PDFKit Memory Characteristics (`bufferPages: true`)**:
   - Unlike CSV streaming where records are written to the HTTP response and discarded immediately (constant $O(1)$ memory), PDFKit with `bufferPages: true` **buffers compiled page stream contents in Node.js heap memory** until `doc.end()` is invoked. This buffering is required so that the application can loop over compiled pages (`doc.switchToPage(i)`) to backfill the total page count in `Page X of Y` footers before writing cross-references.
   - **Memory Scaling**: Memory usage grows linearly with total page count ($O(P)$) and graphical/text density. A 10-page PDF consumes ~150–250 KB, but an unchecked export of 10,000 records across 500+ pages could consume hundreds of megabytes of RAM and risk triggering Node.js V8 heap out-of-memory (OOM) crashes under concurrent admin requests.
   - **Explicit Architecture Rule**: We do **NOT** claim PDF generation has constant memory usage. PDF memory grows with page count.
2. **Configurable Record Ceiling for PDF Reports**:
   - To guarantee server stability and prevent memory exhaustion, PDF report generation enforces a configurable record limit:
     `const MAX_PDF_RECORDS = parseInt(process.env.MAX_PDF_RECORDS, 10) || 1000;`
   - If an admin requests `format=pdf` for a query matching more than `MAX_PDF_RECORDS`:
     - The server performs a fast `countDocuments(filter)` check before starting PDFKit compilation.
     - If count exceeds `MAX_PDF_RECORDS`, it responds immediately with `400 Bad Request` (or `413 Payload Too Large`):
       ```json
       {
         "success": false,
         "message": "Export dataset contains 1,450 records, which exceeds the maximum PDF report limit of 1,000 records. Please refine your search filters or use CSV export for full, unlimited dataset streaming."
       }
       ```
3. **Uncapped Streaming for CSV Exports**:
   - In sharp contrast to PDF reports, CSV exports have **no record ceiling** and are **never silently truncated**.
   - CSV serialization streams directly through a Mongoose cursor into the HTTP response socket, maintaining true constant $O(1)$ memory regardless of whether 100 or 50,000 records are exported.
4. **Two-Pass Stream Rendering within Memory Bounds**:
   - Records within the `MAX_PDF_RECORDS` limit are read via Mongoose cursor:
     `const cursor = Model.find(filter).lean().cursor();`
   - For each cursor document, rows are drawn into the active PDF table.
   - Once the cursor finishes, `doc.bufferedPageRange()` backfills `Page ${i + 1} of ${range.count}` footers.
   - `doc.end()` writes the cross-reference table and finalizes the stream to `res`.

#### C. Guidelines PDF Upload & Storage Hardening
1. **Private Storage Location**:
   Files are saved to `backend/uploads/guidelines/` (`process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads/guidelines')`). This directory is strictly **not** served by Express static middleware (`express.static`), preventing unauthenticated URL enumeration.
2. **File Size Limit**:
   Enforced at the Multer stream level: `limits: { fileSize: 10 * 1024 * 1024 }` (strictly 10 MB). Exceeding files are rejected with `400 Bad Request`.
3. **Multi-Stage Content Validation**:
   - Extension check: case-insensitive `.pdf`.
   - MIME type check: `application/pdf`.
   - Deep magic bytes check: `await verifyPdfMagicBytes(tempPath)` verifying that the first 5 bytes are exactly `%PDF-` (`0x25 0x50 0x44 0x46 0x2D`). Any file failing this check is immediately deleted from disk and rejected with `400 Bad Request`.
4. **Server-Generated Cryptographic Filenames**:
   Files are stored as:
   `const safeFilename = 'guidelines_' + Date.now() + '_' + crypto.randomBytes(8).toString('hex') + '.pdf';`
   Zero user-supplied characters are used in the filesystem filename.
5. **Path Traversal Prevention**:
   Path containment is verified using `resolveContainedFilePath(GUIDELINES_DIR, safeFilename)` from `fileSecurity.js`.
6. **Safe Replacement & Cleanup**:
   When a new guidelines PDF is uploaded, the transaction updates `HackathonSettings`. Once committed, the previous file on disk is deleted asynchronously:
   ```javascript
   if (oldFilename && oldFilename !== newFilename) {
     fs.promises.unlink(resolveContainedFilePath(GUIDELINES_DIR, oldFilename)).catch(() => {});
   }
   ```
7. **Zero Filesystem Exposure**:
   All API responses return sanitized metadata only:
   ```json
   {
     "success": true,
     "message": "Guidelines PDF updated successfully",
     "data": {
       "hasCustomGuidelines": true,
       "originalName": "Official_Guidelines_v2.pdf",
       "fileSize": 1420500,
       "uploadedAt": "2026-11-18T22:45:00.000Z"
     }
   }
   ```
   Absolute server paths (`C:\Users\...`, `/var/www/...`) are never returned.
8. **Corrupted / Missing File Fallback**:
   In `downloadGuidelinesPdf`: if a custom file is configured in `HackathonSettings` but is missing from disk or fails magic byte verification, the system logs a warning and automatically falls back to generating the dynamic PDF on the fly. The user is never presented with an unhandled 500 error.

---

## 3. HackathonSettings Audit & Schema Changes

### 3.1 Schema Audit Matrix

| Settings Field | Existing in Schema? | Required for Guidelines PDF? | Plan & Action |
| :--- | :---: | :---: | :--- |
| `eventName` | **YES** (default: 'INNOVATHON 2026') | **YES** | Header title in PDF |
| `tagline` | **YES** (default: 'Innovate. Build. Transform.') | **YES** | Header subtitle |
| `organizer` | **YES** (Craffix Web Technologies) | **YES** | Organizer attribution |
| `aboutText` | **YES** (String) | **YES** | About section in booklet (fallback if empty) |
| `teamSize.min` & `teamSize.max` | **YES** (default: 4, 5) | **YES** | Team participation rules section |
| `domains` (`[{ name, description, icon }]`) | **YES** | **YES** | Domains directory table in booklet |
| `rounds` (`[{ number, name, description, isFree }]`) | **YES** | **YES** | Multi-round structure roadmap |
| `importantDates` (`[{ label, date }]`) | **YES** | **YES** | Key dates & schedule table |
| `teamRules` (`[{ type: String }]`) | **YES** | **YES** | Code of conduct and participation rules |
| `prizes` (`[{ position, reward }]`) | **YES** | **YES** | Prize pool showcase |
| `round2Fee` & `round3Fee` | **YES** (default: 500, 1000) | **YES** | Fee payment policy section |
| `round3Venue` (`{ name, address, reportingTime, date, instructions }`) | **YES** | **YES** | Grand Finale venue & logistics section |
| `contactInfo` (`{ companyName, address, email, phone, mapEmbedUrl }`) | **YES** | **YES** | Support & inquiry footer section |
| `guidelinesPdfPath` | **YES** (String) | **YES** | Stores server filename of uploaded PDF |
| `publishedRounds` | **YES** (`[String]`) | NO | Publication status (used in Phase 7) |
| `submissionInstructions` | **NO (MISSING)** | **YES** | **Add to Schema:** Detailed submission instructions per round |
| `paymentRules` | **NO (MISSING)** | **YES** | **Add to Schema:** Clear bulleted UPI payment guidelines |
| `guidelinesPdfOriginalName` | **NO (MISSING)** | **YES** | **Add to Schema:** Human-readable uploaded filename |
| `guidelinesPdfUploadedAt` | **NO (MISSING)** | **YES** | **Add to Schema:** Upload timestamp for UI status |
| `guidelinesPdfFileSize` | **NO (MISSING)** | **YES** | **Add to Schema:** Uploaded file size in bytes for UI status |

### 3.2 Exact Schema Modifications in `backend/src/models/HackathonSettings.js`

Add the following fields to `hackathonSettingsSchema`:
```javascript
// ── Submission Instructions (Missing) ──────────────────────────────────
submissionInstructions: {
  round1: {
    type: String,
    default: 'Submit an abstract concept paper (PDF, PPT, or Word document) or a Google Drive link. Optional 2-minute video pitch.',
  },
  round2: {
    type: String,
    default: 'Submit technical architecture, framework selections, programming languages, and prototyping document/archive.',
  },
  round3: {
    type: String,
    default: '24-hour on-campus development sprint at Sri Ramakrishna Institute of Technology, Coimbatore. Bring college ID cards and personal development hardware.',
  },
},

// ── Payment Rules (Missing) ─────────────────────────────────────────────
paymentRules: [
  {
    type: String,
    default: [
      'Round 1 idea submission is 100% FREE for all participating student teams.',
      'Only teams shortlisted for Round 2 pay the standard registration fee via static UPI QR scan.',
      'Payment proof (UTR / Transaction ID and screenshot) must be verified by the admin before Round 2 submission is unlocked.',
      'Teams qualifying for the Round 3 Grand Finale pay the on-site hackathon fee covering 24-hour meals, mentor support, and lab access.',
    ],
  },
],

// ── Guidelines PDF Metadata (Missing) ──────────────────────────────────
guidelinesPdfOriginalName: { type: String, trim: true },
guidelinesPdfUploadedAt: { type: Date },
guidelinesPdfFileSize: { type: Number },
```

### 3.3 Safe Fallbacks (No Invented Placeholders)
When generating the dynamic Guidelines PDF:
- If `aboutText` is empty, fallback to: `"INNOVATHON 2026 is an inter-college technical hackathon fostering student innovation."`
- If `round3Venue.name` is not configured, fallback to: `"Sri Ramakrishna Institute of Technology, Coimbatore / To be announced in student dashboard"`.
- If `contactInfo.email` is not configured, fallback to: `"support@innovathon2026.com"`.
- Never invent fictitious corporate sponsors, fake prize amounts, or false certificate promises.

---

## 4. REST API Endpoints Specification

### 4.1 Universal Data Export Endpoint
- **URL**: `GET /api/admin/export/:resource`
- **Access**: Strictly Admin-only (`protect, authorizeRoles('admin')`)
- **Route Definition**: Defined in `backend/src/routes/exportRoutes.js`, mounted at `/api/admin/export`.
- **Query Parameters**:
  - `format`: `'csv'` | `'pdf'` (required, default: `'csv'`)
  - `all`: `'true'` | `'false'` (default: `'true'`. Exports all matching records without pagination truncation)
  - `page`: integer (optional, default: 1)
  - `limit`: integer (optional, max: 50,000 for CSV; capped at `MAX_PDF_RECORDS` for PDF)
  - `search`: string (optional search keyword)
  - `status`: string (optional status filter)
  - `round`: string (optional round filter: `'Round 1'`, `'Round 2'`, `'Round 3'`)
  - `domain`: string (optional domain filter)
  - `college`: string (optional college filter)
- **Supported Resources**:
  - `students`: exports student directory
  - `mentors`: exports mentor roster
  - `teams`: exports team master list with member columns
  - `round1-submissions`: exports Round 1 idea proposals
  - `round2-submissions`: exports Round 2 technical proposals
  - `payments`: exports Round 2/3 payment transactions (**strictly excludes screenshot server paths**)
  - `results`: exports round results and awards
- **Record Ceiling Behavior**:
  - For `format=pdf`: If the matching record count exceeds `MAX_PDF_RECORDS` (default: 1,000), request is rejected with `400 Bad Request` with an actionable message prompting filter refinement or CSV export.
  - For `format=csv`: No record limit is imposed; cursor streams all records directly to client with constant memory.
- **Response Headers**:
  - For CSV:
    `Content-Type: text/csv; charset=utf-8`  
    `Content-Disposition: attachment; filename="innovathon-<resource>-<YYYY-MM-DD>.csv"`
  - For PDF:
    `Content-Type: application/pdf`  
    `Content-Disposition: attachment; filename="innovathon-<resource>-<YYYY-MM-DD>.pdf"`

### 4.2 Specialized PDF Summary Reports
- **URL**: `GET /api/admin/export/reports/:reportType`
- **Access**: Strictly Admin-only (`protect, authorizeRoles('admin')`)
- **Supported Types**:
  - `submissions-summary`: executive review status report across rounds
  - `payments-summary`: financial revenue ledger (verified vs pending amounts)
  - `finalists-summary`: Grand Finale qualifiers and award winners

### 4.3 Guidelines PDF Upload Endpoint
- **URL**: `POST /api/settings/guidelines`
- **Access**: Strictly Admin-only (`protect, authorizeRoles('admin')`)
- **Content-Type**: `multipart/form-data` (Field: `guidelinesPdf`)
- **Validation**:
  - Maximum size: 10 MB (`10 * 1024 * 1024` bytes)
  - File extension: `.pdf`
  - MIME type: `application/pdf`
  - Binary magic bytes: `%PDF-`
- **Response (`200 OK`)**:
  ```json
  {
    "success": true,
    "message": "Guidelines PDF uploaded and activated successfully",
    "data": {
      "hasCustomGuidelines": true,
      "originalName": "Official_Guidelines_v2.pdf",
      "fileSize": 1420500,
      "uploadedAt": "2026-11-18T22:45:00.000Z"
    }
  }
  ```

### 4.4 Guidelines Revert to Auto-Generated Endpoint
- **URL**: `DELETE /api/settings/guidelines`
- **Access**: Strictly Admin-only (`protect, authorizeRoles('admin')`)
- **Action**: Deletes custom file on disk, sets `guidelinesPdfPath = null`, `guidelinesPdfOriginalName = null`, restoring the dynamic generator.
- **Response (`200 OK`)**:
  ```json
  {
    "success": true,
    "message": "Custom guidelines removed. Reverted to dynamic auto-generated guidelines.",
    "data": {
      "hasCustomGuidelines": false
    }
  }
  ```

### 4.5 Guidelines Rules Update Endpoint
- **URL**: `PUT /api/settings/guidelines/rules`
- **Access**: Strictly Admin-only (`protect, authorizeRoles('admin')`)
- **Body**: `{ submissionInstructions: { round1, round2, round3 }, paymentRules: [...] }`
- **Response (`200 OK`)**:
  ```json
  {
    "success": true,
    "message": "Guidelines rules updated successfully.",
    "data": { ... }
  }
  ```

### 4.6 Public Guidelines Download Endpoint
- **URL**: `GET /api/settings/guidelines/download`
- **Access**: **PUBLIC** (No authentication required)
- **Behavior**:
  - If custom PDF exists on disk and passes `%PDF-` validation: streams the file with `res.download`.
  - If missing or not uploaded: dynamically compiles and streams the real-time Guidelines PDF via `exportService.generateDynamicGuidelinesPdf`.
- **Response**: Binary PDF stream (`Content-Type: application/pdf`). Zero server filesystem paths exposed.

---

## 5. Dependency Review & Technical Justification

### 5.1 `@json2csv/node` (or `json2csv` v6/v7)
- **Role**: Streaming RFC-4180 CSV serializer.
- **Version Compatibility**: `@json2csv/node` `^7.0.6` or `json2csv` `^6.0.0` (Node 18+ compatible).
- **Justification**:
  - Provides a Node.js `Transform` stream pipeline (`new AsyncParser().parse(cursor).pipe(res)`).
  - Handles complex field mappings, automatic header generation, and robust escaping of commas, quotes, and newlines.
  - Constant $O(1)$ memory consumption when streaming from Mongoose cursors.
  - Zero vulnerability footprint.

### 5.2 `pdfkit`
- **Role**: Pure JavaScript vector PDF generation engine.
- **Version Compatibility**: `pdfkit` `^0.16.0` (Node 18+ compatible).
- **Justification**:
  - Specified directly in `PROJECT_SPEC.md` line 11.
  - Requires zero system dependencies (no Chromium, Puppeteer, or C++ build tools like Cairo).
  - Native streaming API (`doc.pipe(res)`) with page buffering support (`bufferPages: true`) for dynamic `Page X of Y` footers.
  - Linear $O(P)$ memory footprint safely bounded by `MAX_PDF_RECORDS` limit.

*No additional frontend packages are required.* Frontend uses native Axios binary blob handling and standard DOM `URL.createObjectURL(blob)` downloads.

---

## 6. Frontend Component Architecture & Admin Settings

### 6.1 Reusable `ExportButtons.jsx` Component
- **Location**: `frontend/src/components/common/ExportButtons.jsx`
- **Props**:
  - `resource`: string (`'students'`, `'teams'`, `'mentors'`, `'round1-submissions'`, `'payments'`, `'round2-submissions'`, `'results'`)
  - `filters`: object containing active search terms, status filters, round, domain, college
  - `title`: string for toast notification display
- **Behavior**:
  - Displays two buttons: **Export CSV** (with spreadsheet icon) and **Export PDF** (with document icon).
  - Includes loading spinners while binary download is in flight.
  - Passes `all=true` along with the current search and filter parameters to export the complete filtered dataset.
  - If PDF export fails with 400 (record ceiling exceeded), displays an alert toast informing the user to narrow filters or choose CSV.

### 6.2 Frontend Admin Settings (`AdminSettings.jsx`)
- **Location**: `frontend/src/pages/admin/AdminSettings.jsx`
- **Route**: Mounted under `/admin/settings` in `App.jsx` and added to `DashboardLayout.jsx` navigation.
- **Dedicated Guidelines Management Card**:
  - **Status Badge**: Displays `Dynamic Auto-Generated (Default)` or `Custom File Active`.
  - **File Metadata**: Displays original filename, upload date, and formatted file size (e.g. `1.2 MB`).
  - **Preview / Download Action**: "Download Current Guidelines PDF" button opening `/api/settings/guidelines/download`.
  - **Upload Control**: Drag-and-drop zone and file picker accepting `.pdf` up to 10 MB with clear error feedback.
  - **Revert Action**: "Revert to Default Auto-Generated PDF" button.
  - **Submission Instructions Editor**: Textareas for Round 1, Round 2, and Round 3 submission rules.
  - **Payment Rules Editor**: Dynamic bullet list editor for hackathon payment policies.

---

## 7. Exact Files to Create or Modify

### 7.1 Backend Files to Create
1. [`backend/src/services/exportService.js`](file:///c:/Users/A/Documents/INNOVATHON-2026/backend/src/services/exportService.js):
   - `sanitizeCsvCell(value)`: Formula injection mitigation preserving genuine JavaScript numbers (`typeof value === 'number' && Number.isFinite(value)`) while escaping untrusted text matching formula triggers with `'`.
   - `streamCsv(res, cursor, fieldDefinitions, filename)`: RFC-4180 CSV cursor streamer with UTF-8 BOM and constant memory.
   - `generatePdfReport(res, options)`: PDFKit multi-page report renderer with `bufferPages: true` for `Page X of Y`.
   - `generateDynamicGuidelinesPdf(res, settings)`: Complete booklet generator using live `HackathonSettings`.
2. [`backend/src/controllers/exportController.js`](file:///c:/Users/A/Documents/INNOVATHON-2026/backend/src/controllers/exportController.js):
   - Query filter extraction, `MAX_PDF_RECORDS` count validation for PDF requests, Mongoose cursor queries, stream dispatch for CSV and PDF.
3. [`backend/src/routes/exportRoutes.js`](file:///c:/Users/A/Documents/INNOVATHON-2026/backend/src/routes/exportRoutes.js):
   - Express router mounted under `/api/admin/export` protected via `protect, authorizeRoles('admin')`.
4. [`backend/tests/phase8_integration_test.js`](file:///c:/Users/A/Documents/INNOVATHON-2026/backend/tests/phase8_integration_test.js):
   - Comprehensive 35+ scenario integration test runner for Phase 8.

### 7.2 Backend Files to Modify
1. [`backend/package.json`](file:///c:/Users/A/Documents/INNOVATHON-2026/backend/package.json):
   - Add `@json2csv/node` and `pdfkit` dependencies.
2. [`backend/src/models/HackathonSettings.js`](file:///c:/Users/A/Documents/INNOVATHON-2026/backend/src/models/HackathonSettings.js):
   - Add `submissionInstructions`, `paymentRules`, `guidelinesPdfOriginalName`, `guidelinesPdfUploadedAt`, `guidelinesPdfFileSize`.
3. [`backend/src/controllers/settingsController.js`](file:///c:/Users/A/Documents/INNOVATHON-2026/backend/src/controllers/settingsController.js):
   - Add `uploadGuidelinesPdf`, `deleteCustomGuidelinesPdf`, `downloadGuidelinesPdf`, `updateGuidelinesRules`.
4. [`backend/src/routes/settingsRoutes.js`](file:///c:/Users/A/Documents/INNOVATHON-2026/backend/src/routes/settingsRoutes.js):
   - Mount `POST /guidelines`, `DELETE /guidelines`, `PUT /guidelines/rules`, `GET /guidelines/download`.
5. [`backend/src/app.js`](file:///c:/Users/A/Documents/INNOVATHON-2026/backend/src/app.js):
   - Mount `app.use('/api/admin/export', exportRouter)`.

### 7.3 Frontend Files to Create
1. [`frontend/src/services/exportService.js`](file:///c:/Users/A/Documents/INNOVATHON-2026/frontend/src/services/exportService.js):
   - Axios client executing authenticated binary blob downloads with file prompts.
2. [`frontend/src/components/common/ExportButtons.jsx`](file:///c:/Users/A/Documents/INNOVATHON-2026/frontend/src/components/common/ExportButtons.jsx):
   - Reusable UI component rendering CSV & PDF download buttons with loading states.
3. [`frontend/src/pages/admin/AdminSettings.jsx`](file:///c:/Users/A/Documents/INNOVATHON-2026/frontend/src/pages/admin/AdminSettings.jsx):
   - Admin settings control panel with Guidelines PDF upload, preview, revert, and rules editor.

### 7.4 Frontend Files to Modify
1. [`frontend/src/services/settingsService.js`](file:///c:/Users/A/Documents/INNOVATHON-2026/frontend/src/services/settingsService.js):
   - Add `uploadGuidelinesPdf`, `deleteCustomGuidelinesPdf`, `downloadGuidelinesPdfUrl`, `updateGuidelinesRules`.
2. [`frontend/src/pages/admin/AdminStudents.jsx`](file:///c:/Users/A/Documents/INNOVATHON-2026/frontend/src/pages/admin/AdminStudents.jsx):
   - Embed `ExportButtons` forwarding search, department, college filters.
3. [`frontend/src/pages/admin/AdminMentors.jsx`](file:///c:/Users/A/Documents/INNOVATHON-2026/frontend/src/pages/admin/AdminMentors.jsx):
   - Embed `ExportButtons` forwarding department, status filters.
4. [`frontend/src/pages/admin/AdminTeams.jsx`](file:///c:/Users/A/Documents/INNOVATHON-2026/frontend/src/pages/admin/AdminTeams.jsx):
   - Embed `ExportButtons` forwarding domain, status filters.
5. [`frontend/src/pages/admin/AdminRound1.jsx`](file:///c:/Users/A/Documents/INNOVATHON-2026/frontend/src/pages/admin/AdminRound1.jsx):
   - Embed `ExportButtons` for Round 1 submissions list.
6. [`frontend/src/pages/admin/AdminRoundManagement.jsx`](file:///c:/Users/A/Documents/INNOVATHON-2026/frontend/src/pages/admin/AdminRoundManagement.jsx):
   - Embed `ExportButtons` across Payments, Round 2, and Finalists tabs.
7. [`frontend/src/pages/admin/AdminEmailCenter.jsx`](file:///c:/Users/A/Documents/INNOVATHON-2026/frontend/src/pages/admin/AdminEmailCenter.jsx):
   - Embed `ExportButtons` for results and email delivery logs.
8. [`frontend/src/layouts/DashboardLayout.jsx`](file:///c:/Users/A/Documents/INNOVATHON-2026/frontend/src/layouts/DashboardLayout.jsx):
   - Add `Settings` navigation item to Admin menu.
9. [`frontend/src/App.jsx`](file:///c:/Users/A/Documents/INNOVATHON-2026/frontend/src/App.jsx):
   - Mount `<Route path="/admin/settings" element={<AdminSettings />} />`.
10. [`docs/PHASE_STATUS.md`](file:///c:/Users/A/Documents/INNOVATHON-2026/docs/PHASE_STATUS.md):
    - Update Phase 8 tracking, deliverables, and test results.

---

## 8. Detailed Testing Strategy

The test suite `backend/tests/phase8_integration_test.js` will execute against the live MongoDB Atlas replica set to verify:

1. **Role-Based Access Control (RBAC)**:
   - Non-admin student token receives `403 Forbidden` on `/api/admin/export/*`.
   - Mentor token receives `403 Forbidden` on `/api/admin/export/*`.
   - Unauthenticated request receives `401 Unauthorized`.
   - Admin token successfully streams export with `200 OK`.
2. **Formula Injection Sanitization & Numeric Resolution**:
   - **Legitimate JavaScript numbers**: `{ amount: -50 }` -> CSV outputs raw `-50` (unquoted, no `'` escape).
   - **Legitimate positive JavaScript numbers**: `{ amount: 500, year: 3 }` -> CSV outputs raw `500`, `3`.
   - **Untrusted negative numeric string in text field**: `{ title: "-500" }` -> CSV outputs `"'-500'"`.
   - **Untrusted negative decimal string in text field**: `{ description: "-10.5" }` -> CSV outputs `"'-10.5'"`.
   - **Malicious formula strings starting with `-` or `+`**:
     - `{ fullName: "-2+3+cmd|' /C calc'!A0" }` -> CSV outputs `"'-2+3+cmd|' /C calc'!A0'"`.
     - `{ title: "+cmd" }` -> CSV outputs `"'+cmd'"`.
     - `{ notes: "  -cmd" }` -> CSV outputs `"'  -cmd'"`.
     - `{ remarks: " -1+1" }` -> CSV outputs `"' -1+1'"`.
     - `{ teamName: "\t-5" }` -> CSV outputs `"'\t-5'"`.
     - `{ teamName: "  =cmd|' /C calc'!A0" }` -> CSV outputs `"'  =cmd|' /C calc'!A0'"`.
     - `{ teamName: "\r\n@SUM(1+1)*cmd" }` -> CSV outputs `"'\r\n@SUM(1+1)*cmd'"`.
3. **Sensitive Data Exclusion**:
   - Verify `students` export contains zero `password`, `resetPasswordOtp`, `emailVerificationOtp`, or `jwtToken` keys.
   - Verify `mentors` export contains zero `tempPassword` or raw credential hashes.
   - Verify `payments` export contains zero `screenshotPath`, `qrImagePath`, or raw filesystem paths.
4. **UTF-8 BOM Integrity**:
   - Verify exported CSV bytes begin with `0xEF, 0xBB, 0xBF` (`\ufeff`).
5. **Export Pagination & Full Dataset Default**:
   - Seed 25 test records.
   - Admin export without `page`/`limit` (or with `all=true`) streams all 25 records.
   - Admin export with explicit `page=1&limit=10` streams exactly 10 records.
6. **PDF Memory Management & Export Record Limits**:
   - Configure `MAX_PDF_RECORDS = 5` for testing and seed 10 records.
   - Request `GET /api/admin/export/students?format=pdf` -> returns `400 Bad Request` with an actionable message stating dataset has 10 records exceeding the limit of 5, prompting filter refinement or CSV export.
   - Request `GET /api/admin/export/students?format=csv` on the same dataset -> returns `200 OK` and successfully streams all 10 records without truncation.
   - Request `GET /api/admin/export/students?format=pdf&limit=5` (within limit) -> returns `200 OK` with valid multi-page PDF and correct `Page X of Y` footers.
7. **Multi-Page PDF Report Pagination (`Page X of Y`)**:
   - Seed enough records to generate a 3-page PDF report within the safe record limit.
   - Verify document begins with `%PDF-`.
   - Verify compiled PDF contains headers and running footers with correct `Page 1 of 3`, `Page 2 of 3`, `Page 3 of 3`.
8. **Dynamic Guidelines PDF Generation**:
   - Call public `GET /api/settings/guidelines/download` with no custom PDF uploaded -> verify `200 OK` and `%PDF-` buffer.
   - Verify dynamic settings values (Round 2 fee, Round 3 fee, domain titles, venue name) are rendered.
9. **Guidelines PDF Upload Security**:
   - Non-admin upload rejected with `403 Forbidden`.
   - Upload exceeding 10 MB rejected with `400 Bad Request`.
   - Fake `.pdf` file with invalid magic bytes rejected with `400 Bad Request`.
   - Valid PDF uploaded -> `HackathonSettings.guidelinesPdfPath` updated with safe random filename.
   - Calling `GET /api/settings/guidelines/download` streams the uploaded custom PDF.
   - Admin deleting custom guidelines reverts system to dynamic PDF generation.
10. **Phase 2–7 Regression Test Suites**:
    - Execute all regression suites (`phase2` through `phase7`) to verify 100% pass rates.
11. **Frontend Production Build**:
    - Verify `npm run build` succeeds cleanly.

---

## 9. Assumptions & Final Review

1. **Orientation**: Tabular data exports will use Landscape orientation for wide tables (teams, submissions) and Portrait for summary booklets.
2. **Public Access**: Downloading the Guidelines PDF is public (`GET /api/settings/guidelines/download`) to allow prospective students to inspect rules before registering. Administrative exports remain strictly admin-only.
3. **Excel Compatibility**: UTF-8 BOM prefixing (`\ufeff`) is standard and universally supported across Microsoft Excel on Windows and macOS.
4. **Memory Scaling**: Memory usage in PDF generation grows with page count because PDFKit buffers pages to backfill `Page X of Y`. Hard-bounding PDF exports to `MAX_PDF_RECORDS` guarantees server stability, while CSV remains the uncapped streaming pathway.

---

## 10. Confirmation & Current State

- **Plan Updated**: `docs/PHASE8_IMPLEMENTATION_PLAN.md` has been completely revised with both final refinements (PDF memory management & configurable record ceiling; CSV numeric handling & formula resolution).
- **Application Code**: **ZERO APPLICATION CODE HAS BEEN MODIFIED OR WRITTEN.**
- **Dependencies**: **ZERO DEPENDENCIES HAVE BEEN INSTALLED.**
- **Configuration**: **ZERO CONFIGURATION FILES HAVE BEEN ALTERED.**
- **Implementation State**: **IMPLEMENTATION HAS NOT STARTED.** Awaiting your explicit approval to proceed.
