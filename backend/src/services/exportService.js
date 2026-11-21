/**
 * exportService.js — High-performance data export and report generation service.
 * Supports:
 * 1. RFC-4180 streaming CSV exports with formula injection defense (CWE-1236)
 *    and UTF-8 BOM encoding for seamless Microsoft Excel compatibility.
 * 2. Branded vector PDF reports via PDFKit with dynamic Page X of Y footers.
 * 3. Dynamic Hackathon Guidelines PDF generated from real-time HackathonSettings.
 */

'use strict';

const PDFDocument = require('pdfkit');

/**
 * Regex matching spreadsheet formula trigger characters (=, +, -, @, \t, \r)
 * even when preceded by arbitrary whitespace or ASCII control characters.
 */
const FORMULA_TRIGGER_REGEX = /^[\s\u0000-\u001f]*[=+\-@\t\r]/;

/**
 * Sanitizes an individual CSV cell value against CSV Formula Injection (CWE-1236).
 * 
 * Rules:
 * 1. Genuine JavaScript numeric types (typeof value === 'number' && Number.isFinite(value))
 *    are preserved as raw numbers (no quotation, no single-quote prefix).
 * 2. Booleans are converted to 'Yes' / 'No'.
 * 3. Dates are formatted as ISO strings.
 * 4. Untrusted text strings starting with formula trigger characters (=, +, -, @, \t, \r),
 *    including negative-looking strings (e.g. "-500", "-10.5", "-cmd|..."), are treated
 *    as potentially dangerous and escaped with a leading single-quote (').
 * 
 * @param {*} value
 * @returns {number|string}
 */
function sanitizeCsvCell(value) {
  if (value === null || value === undefined) {
    return '';
  }

  // Preserve genuine JavaScript numbers
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : '';
  }

  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map(sanitizeCsvCell).join('; ');
  }

  if (typeof value === 'object') {
    return JSON.stringify(value);
  }

  const str = String(value);

  // Untrusted text starting with formula triggers: escape with leading single-quote
  if (FORMULA_TRIGGER_REGEX.test(str)) {
    return "'" + str;
  }

  return str;
}

/**
 * Formats a row of values into an RFC-4180 compliant CSV line.
 * Escapes fields containing commas, double-quotes, newlines, or carriage returns.
 * 
 * @param {Array} rowValues
 * @returns {string}
 */
function formatCsvRow(rowValues) {
  return (
    rowValues
      .map((val) => {
        const sanitized = sanitizeCsvCell(val);
        if (typeof sanitized === 'number') {
          return String(sanitized);
        }
        const str = String(sanitized);
        if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      })
      .join(',') + '\r\n'
  );
}

/**
 * Streams data from a Mongoose cursor as an RFC-4180 compliant CSV directly to the HTTP response.
 * Memory complexity: O(1) constant memory.
 * 
 * @param {import('express').Response} res
 * @param {import('mongoose').QueryCursor} cursor
 * @param {Array<{ label: string, path?: string, value?: (doc: any) => any }>} fieldDefinitions
 * @param {string} filename
 */
async function streamCsv(res, cursor, fieldDefinitions, filename) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  // Write UTF-8 BOM so Excel opens Indian names & unicode properly
  res.write('\ufeff');

  // Header row
  const headerLabels = fieldDefinitions.map((f) => f.label);
  res.write(formatCsvRow(headerLabels));

  // Stream each record one-by-one
  for await (const doc of cursor) {
    const rowValues = fieldDefinitions.map((f) => {
      if (typeof f.value === 'function') {
        return f.value(doc);
      }
      if (f.path && doc[f.path] !== undefined) {
        return doc[f.path];
      }
      return '';
    });
    res.write(formatCsvRow(rowValues));
  }

  res.end();
}

/**
 * Generates an executive PDF report using PDFKit with Page X of Y footers.
 * Memory complexity: Scales linearly O(P) with total page count due to bufferPages: true.
 * Bounded by MAX_PDF_RECORDS in exportController.
 * 
 * @param {import('express').Response} res
 * @param {Object} options
 * @param {string} options.title
 * @param {string} [options.subtitle]
 * @param {string} [options.filterSummary]
 * @param {number} [options.count]
 * @param {string} [options.filename]
 * @param {'portrait'|'landscape'} [options.orientation='landscape']
 * @param {Array<{ label: string, width: number, align?: string, value: (doc: any) => string|number }>} options.columns
 * @param {import('mongoose').QueryCursor} options.cursor
 */
async function generatePdfReport(res, options) {
  const {
    title,
    subtitle = 'Organized by Craffix Web Technologies',
    filterSummary = 'All Records',
    count = 0,
    filename = 'innovathon-report.pdf',
    orientation = 'landscape',
    columns = [],
    cursor,
  } = options;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  const doc = new PDFDocument({
    bufferPages: true,
    autoFirstPage: true,
    margin: 36,
    size: 'A4',
    layout: orientation,
  });

  doc.pipe(res);

  const startX = 36;
  const contentWidth = doc.page.width - 72;
  const bottomMargin = 45;

  const drawHeader = () => {
    // Top banner
    doc.rect(startX, 36, contentWidth, 3).fill('#4f46e5');

    doc.fillColor('#1e1b4b').fontSize(16).font('Helvetica-Bold').text(`INNOVATHON 2026 — ${title}`, startX, 46);
    doc.fillColor('#64748b').fontSize(9).font('Helvetica').text(subtitle, startX, 66);

    const metaText = `Generated: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST  |  Filter: ${filterSummary}  |  Total Records: ${count}`;
    doc.fillColor('#475569').fontSize(8).font('Helvetica').text(metaText, startX, 78);

    doc.moveTo(startX, 92).lineTo(startX + contentWidth, 92).strokeColor('#e2e8f0').lineWidth(0.5).stroke();
    doc.y = 100;
  };

  const drawTableHeader = () => {
    const headerHeight = 20;
    const y = doc.y;

    doc.rect(startX, y, contentWidth, headerHeight).fill('#f1f5f9');
    doc.strokeColor('#cbd5e1').lineWidth(0.5).rect(startX, y, contentWidth, headerHeight).stroke();

    let curX = startX;
    columns.forEach((col) => {
      doc
        .fillColor('#334155')
        .fontSize(8)
        .font('Helvetica-Bold')
        .text(col.label, curX + 4, y + 5, {
          width: col.width - 8,
          align: col.align || 'left',
          lineBreak: false,
          ellipsis: true,
        });
      curX += col.width;
    });

    doc.y = y + headerHeight;
  };

  drawHeader();
  drawTableHeader();

  let rowIndex = 0;
  const rowHeight = 18;

  for await (const record of cursor) {
    // Check page break
    if (doc.y + rowHeight > doc.page.height - bottomMargin) {
      doc.addPage();
      drawHeader();
      drawTableHeader();
    }

    const y = doc.y;
    const isAlt = rowIndex % 2 === 1;

    if (isAlt) {
      doc.rect(startX, y, contentWidth, rowHeight).fill('#f8fafc');
    }
    doc.strokeColor('#f1f5f9').lineWidth(0.5).rect(startX, y, contentWidth, rowHeight).stroke();

    let curX = startX;
    columns.forEach((col) => {
      const val = col.value ? col.value(record) : '';
      const textVal = val !== null && val !== undefined ? String(val) : '';
      doc
        .fillColor('#1e293b')
        .fontSize(7.5)
        .font('Helvetica')
        .text(textVal, curX + 4, y + 4, {
          width: col.width - 8,
          align: col.align || 'left',
          lineBreak: false,
          ellipsis: true,
        });
      curX += col.width;
    });

    doc.y = y + rowHeight;
    rowIndex++;
  }

  if (rowIndex === 0) {
    doc.y += 10;
    doc.fillColor('#94a3b8').fontSize(9).font('Helvetica-Oblique').text('No records found matching criteria.', startX, doc.y, { align: 'center', width: contentWidth });
  }

  // Backfill Page X of Y footers
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);

    // Footer divider
    doc.moveTo(startX, doc.page.height - 30).lineTo(startX + contentWidth, doc.page.height - 30).strokeColor('#e2e8f0').lineWidth(0.5).stroke();

    // Footer content
    doc
      .fontSize(7.5)
      .font('Helvetica')
      .fillColor('#94a3b8')
      .text('INNOVATHON 2026 Official Administrative Report  |  Confidential', startX, doc.page.height - 22, { align: 'left', width: contentWidth / 2 });

    doc
      .fontSize(7.5)
      .font('Helvetica')
      .fillColor('#64748b')
      .text(`Page ${i + 1} of ${range.count}`, startX + contentWidth / 2, doc.page.height - 22, { align: 'right', width: contentWidth / 2 });
  }

  doc.end();
}

/**
 * Generates an official, beautifully styled INNOVATHON 2026 Guidelines Booklet PDF.
 * Uses real-time HackathonSettings values with safe fallbacks.
 * 
 * @param {import('express').Response} res
 * @param {Object} settings
 */
async function generateDynamicGuidelinesPdf(res, settings = {}) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="INNOVATHON_2026_Guidelines.pdf"');

  const doc = new PDFDocument({
    bufferPages: true,
    autoFirstPage: true,
    margin: 40,
    size: 'A4',
  });

  doc.pipe(res);

  const startX = 40;
  const contentWidth = doc.page.width - 80;

  const eventName = settings.eventName || 'INNOVATHON 2026';
  const tagline = settings.tagline || 'Innovate. Build. Transform.';
  const organizer = settings.organizer || 'Craffix Web Technologies';
  const aboutText = settings.aboutText || 'INNOVATHON 2026 is an inter-college technical hackathon designed to foster technological innovation, collaborative problem-solving, and hands-on software development among student innovators across institutions.';
  const teamMin = settings.teamSize?.min || 4;
  const teamMax = settings.teamSize?.max || 5;
  const round2Fee = typeof settings.round2Fee === 'number' ? settings.round2Fee : 500;
  const round3Fee = typeof settings.round3Fee === 'number' ? settings.round3Fee : 1000;
  const upiId = settings.upiId || 'craffix@upi';

  // Helper section header
  const sectionTitle = (title) => {
    if (doc.y > doc.page.height - 100) {
      doc.addPage();
    }
    doc.moveDown(0.8);
    doc.fillColor('#4338ca').fontSize(13).font('Helvetica-Bold').text(title, startX);
    doc.moveTo(startX, doc.y + 2).lineTo(startX + contentWidth, doc.y + 2).strokeColor('#c7d2fe').lineWidth(1).stroke();
    doc.moveDown(0.6);
  };

  // ── Cover Banner / Header ────────────────────────────────────────────────
  doc.rect(startX, 40, contentWidth, 70).fill('#1e1b4b');
  doc.fillColor('#ffffff').fontSize(22).font('Helvetica-Bold').text(eventName, startX + 16, 52);
  doc.fillColor('#a5b4fc').fontSize(11).font('Helvetica').text(tagline, startX + 16, 78);
  doc.fillColor('#cbd5e1').fontSize(8.5).font('Helvetica').text(organizer, startX + 16, 94);

  doc.y = 125;

  // ── 1. About the Hackathon ───────────────────────────────────────────────
  sectionTitle('1. About the Hackathon');
  doc.fillColor('#334155').fontSize(9.5).font('Helvetica').text(aboutText, startX, doc.y, { width: contentWidth, lineGap: 3 });

  // ── 2. Team Size & Eligibility ───────────────────────────────────────────
  sectionTitle('2. Team Composition & Eligibility Rules');
  doc.fillColor('#334155').fontSize(9.5).font('Helvetica');
  doc.text(`• Team Size: Each team must consist of exactly ${teamMin} to ${teamMax} eligible undergraduate student members.`);
  doc.text('• Team Leader: One designated student acts as team leader responsible for team submissions and official notifications.');
  doc.text('• Department & College: Cross-department teams within the same or partner colleges are permitted.');
  
  if (Array.isArray(settings.teamRules) && settings.teamRules.length > 0) {
    settings.teamRules.forEach((rule) => {
      doc.text(`• ${rule}`);
    });
  } else {
    doc.text('• Code of Conduct: All submissions must represent original work created for INNOVATHON 2026.');
    doc.text('• Hardware & Laptops: Participants advancing to the Grand Finale must bring their own development laptops and chargers.');
  }

  // ── 3. Hackathon Domains ─────────────────────────────────────────────────
  sectionTitle('3. Hackathon Problem Domains');
  const domains = Array.isArray(settings.domains) && settings.domains.length > 0
    ? settings.domains
    : [
        { name: 'AI and Intelligent Automation', description: 'Intelligent systems, predictive models, and autonomous solutions using AI/ML and workflow automation.' },
        { name: 'Smart Campus and Education', description: 'Transform collegiate learning, administrative efficiency, and campus life through modern platforms.' },
        { name: 'Business and Industry 4.0', description: 'Automated operations, operational intelligence, and financial workflows for enterprises.' },
        { name: 'Social Impact and Sustainability', description: 'Societal challenges, environmental sustainability, civic engagement, and community wellbeing.' },
      ];

  domains.forEach((dom) => {
    doc.fillColor('#1e293b').fontSize(9.5).font('Helvetica-Bold').text(`• ${dom.name}: `, { continued: true });
    doc.fillColor('#475569').font('Helvetica').text(dom.description || '');
  });

  // ── 4. Multi-Round Structure & Submission Guidelines ─────────────────────
  sectionTitle('4. Multi-Round Structure & Submission Instructions');

  const instructions = settings.submissionInstructions || {
    round1: 'Submit an abstract concept paper (PDF, PPT, or Word document) or a Google Drive link. Optional 2-minute video pitch.',
    round2: 'Submit technical architecture, framework selections, programming languages, and prototyping document/archive.',
    round3: '24-hour on-campus development sprint at Sri Ramakrishna Institute of Technology, Coimbatore. Bring college ID cards and personal development hardware.',
  };

  doc.fillColor('#1e1b4b').fontSize(10).font('Helvetica-Bold').text('Round 1: Idea Abstract Submission (Online & 100% Free)');
  doc.fillColor('#475569').fontSize(9).font('Helvetica').text(instructions.round1 || '', { width: contentWidth, lineGap: 2 });
  doc.moveDown(0.4);

  doc.fillColor('#1e1b4b').fontSize(10).font('Helvetica-Bold').text(`Round 2: Technical Prototype & Feasibility (Shortlisted Teams — Fee: ₹${round2Fee})`);
  doc.fillColor('#475569').fontSize(9).font('Helvetica').text(instructions.round2 || '', { width: contentWidth, lineGap: 2 });
  doc.moveDown(0.4);

  doc.fillColor('#1e1b4b').fontSize(10).font('Helvetica-Bold').text(`Round 3: Grand Finale — 24-Hour Offline Hackathon (Finalists — Fee: ₹${round3Fee})`);
  doc.fillColor('#475569').fontSize(9).font('Helvetica').text(instructions.round3 || '', { width: contentWidth, lineGap: 2 });

  // ── 5. Payment Policy & Guidelines ───────────────────────────────────────
  sectionTitle('5. Payment & Registration Fee Rules');
  const paymentRules = Array.isArray(settings.paymentRules) && settings.paymentRules.length > 0
    ? settings.paymentRules
    : [
        'Round 1 idea abstract submission is 100% FREE for all participating student teams.',
        `Round 2 registration fee is ₹${round2Fee} per team, payable only by teams shortlisted after Round 1 evaluation.`,
        'Payment is made by scanning the official UPI QR code in the team dashboard (UPI ID: ' + upiId + ').',
        'The team leader must submit the 12-digit UTR / Transaction ID and payment screenshot for administrative verification.',
        `Round 3 Grand Finale registration fee is ₹${round3Fee} per team, covering 24-hour meals, mentor support, and lab access.`,
        'All fees are strictly non-refundable once payment verification has been approved by the organizing committee.',
      ];

  paymentRules.forEach((rule) => {
    doc.fillColor('#334155').fontSize(9).font('Helvetica').text(`• ${rule}`, { width: contentWidth, lineGap: 2 });
  });

  // ── 6. Grand Finale Venue & Logistics ────────────────────────────────────
  sectionTitle('6. Grand Finale (Round 3) Logistics');
  const venue = settings.round3Venue || {};
  doc.fillColor('#1e293b').fontSize(9).font('Helvetica-Bold').text('Venue: ', { continued: true });
  doc.fillColor('#475569').font('Helvetica').text(venue.name || 'Sri Ramakrishna Institute of Technology, Coimbatore');
  doc.fillColor('#1e293b').fontSize(9).font('Helvetica-Bold').text('Address: ', { continued: true });
  doc.fillColor('#475569').font('Helvetica').text(venue.address || 'Sri Ramakrishna Institute of Technology, Vattamalaipalayam, NGGO Colony Post, Coimbatore, Tamil Nadu - 641022');
  if (venue.reportingTime) {
    doc.fillColor('#1e293b').fontSize(9).font('Helvetica-Bold').text('Reporting Time: ', { continued: true });
    doc.fillColor('#475569').font('Helvetica').text(venue.reportingTime);
  }
  if (venue.instructions) {
    doc.fillColor('#1e293b').fontSize(9).font('Helvetica-Bold').text('Venue Instructions: ', { continued: true });
    doc.fillColor('#475569').font('Helvetica').text(venue.instructions);
  }

  // ── 7. Prizes & Accreditations ───────────────────────────────────────────
  sectionTitle('7. Awards & Accreditations');
  if (Array.isArray(settings.prizes) && settings.prizes.length > 0) {
    settings.prizes.forEach((p) => {
      doc.fillColor('#1e293b').fontSize(9).font('Helvetica-Bold').text(`• ${p.position}: `, { continued: true });
      doc.fillColor('#16a34a').font('Helvetica-Bold').text(p.reward || 'Cash Prize & Certificate');
    });
  } else {
    doc.fillColor('#1e293b').fontSize(9).font('Helvetica').text('• 1st Place (Champion): Grand Trophy, Certificate of Excellence & Cash Prize');
    doc.fillColor('#1e293b').fontSize(9).font('Helvetica').text('• 2nd Place (First Runner-Up): Certificate of Excellence & Cash Prize');
    doc.fillColor('#1e293b').fontSize(9).font('Helvetica').text('• 3rd Place (Second Runner-Up): Certificate of Excellence & Cash Prize');
    doc.fillColor('#1e293b').fontSize(9).font('Helvetica').text('• All Grand Finale Participants: Official Participation Certificate accredited by Craffix Web Technologies');
  }

  // ── 8. Contact & Support ─────────────────────────────────────────────────
  sectionTitle('8. Inquiries & Support');
  const contact = settings.contactInfo || {};
  doc.fillColor('#475569').fontSize(9).font('Helvetica');
  doc.text(`Organizer: ${contact.companyName || organizer}`);
  doc.text(`Email: ${contact.email || 'support@innovathon2026.com'}`);
  if (contact.phone) doc.text(`Phone / WhatsApp: ${contact.phone}`);
  if (contact.address) doc.text(`Office: ${contact.address}`);

  // Backfill Page X of Y footers
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);

    // Running header (skip page 0)
    if (i > 0) {
      doc.fontSize(7.5).font('Helvetica').fillColor('#94a3b8').text(`${eventName} — Official Guidelines & Rulebook`, startX, 24, { align: 'left', width: contentWidth / 2 });
      doc.fontSize(7.5).font('Helvetica').fillColor('#94a3b8').text('Confidential & Proprietary', startX + contentWidth / 2, 24, { align: 'right', width: contentWidth / 2 });
      doc.moveTo(startX, 34).lineTo(startX + contentWidth, 34).strokeColor('#e2e8f0').lineWidth(0.5).stroke();
    }

    // Running footer
    doc.moveTo(startX, doc.page.height - 30).lineTo(startX + contentWidth, doc.page.height - 30).strokeColor('#e2e8f0').lineWidth(0.5).stroke();
    doc.fontSize(7.5).font('Helvetica').fillColor('#94a3b8').text(`${eventName} | Organized by Craffix Web Technologies | Venue: Sri Ramakrishna Institute of Technology, Coimbatore`, startX, doc.page.height - 22, { align: 'left', width: contentWidth / 2 });
    doc.fontSize(7.5).font('Helvetica').fillColor('#64748b').text(`Page ${i + 1} of ${range.count}`, startX + contentWidth / 2, doc.page.height - 22, { align: 'right', width: contentWidth / 2 });
  }

  doc.end();
}

module.exports = {
  FORMULA_TRIGGER_REGEX,
  sanitizeCsvCell,
  formatCsvRow,
  streamCsv,
  generatePdfReport,
  generateDynamicGuidelinesPdf,
};
