/**
 * emailTemplates.js — Branded responsive HTML email templates for INNOVATHON 2026.
 * All amounts and venue details are dynamic and loaded from HackathonSettings.
 * Never promises certificates unless explicitly supported.
 */

'use strict';

/**
 * Base styling wrapper for INNOVATHON emails.
 */
function wrapTemplate(contentHtml) {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>INNOVATHON 2026</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0A0F1D; color: #1e293b; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 24px auto; background: #ffffff; border-radius: 14px; overflow: hidden; border: 1px solid #334155; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.4); }
    .header { background: linear-gradient(135deg, #0A0F1D 0%, #151E34 100%); color: #ffffff; padding: 32px 24px; text-align: center; border-bottom: 2px solid #22D3EE; }
    .header h1 { margin: 0; font-size: 26px; font-weight: 800; letter-spacing: -0.5px; }
    .header p { margin: 6px 0 0; font-size: 13px; color: #94a3b8; }
    .body { padding: 32px 24px; line-height: 1.6; font-size: 15px; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 9999px; font-weight: 600; font-size: 13px; text-transform: uppercase; }
    .badge-success { background: #dcfce7; color: #15803d; }
    .badge-neutral { background: #f1f5f9; color: #475569; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px; margin: 20px 0; }
    .card-title { font-weight: 700; color: #0f172a; margin-bottom: 8px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; }
    .button-container { text-align: center; margin: 28px 0 16px; }
    .button { background: linear-gradient(135deg, #0284c7 0%, #06b6d4 100%); color: #ffffff !important; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: 700; display: inline-block; font-size: 15px; box-shadow: 0 4px 12px rgba(6, 182, 212, 0.25); }
    .footer { background: #0F172A; border-top: 1px solid #1E293B; padding: 20px 24px; text-align: center; font-size: 12px; color: #94A3B8; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>INNOVATHON <span style="color: #22D3EE;">2026</span></h1>
      <p>Organized by Craffix Web Technologies | Sri Ramakrishna Institute of Technology, Coimbatore</p>
    </div>
    <div class="body">
      ${contentHtml}
    </div>
    <div class="footer">
      <p>&copy; 2026 INNOVATHON. All rights reserved.<br>This is an automated notification, please do not reply directly.</p>
    </div>
  </div>
</body>
</html>
  `.trim();
}

/**
 * Selection email template for teams that qualify / advance.
 */
function getRoundResultSelectionTemplate({
  studentName,
  teamName,
  teamId,
  domain,
  round,
  round2Fee = 500,
  round3Fee = 1000,
  round3Venue = null,
  frontendUrl = 'http://localhost:5173',
}) {
  let nextStepsHtml = '';

  if (round === 'Round 1') {
    nextStepsHtml = `
      <div class="card">
        <div class="card-title">Round 2 Registration Next Steps</div>
        <p style="margin: 0 0 10px;">Your team has been shortlisted to enter <strong>Round 2: Technical Architecture & Prototyping</strong>.</p>
        <p style="margin: 0 0 6px;"><strong>Round 2 Registration Fee:</strong> ₹${round2Fee}</p>
        <p style="margin: 0; font-size: 13px; color: #64748b;">All shortlisted teams pay this uniform registration amount. Please complete your fee payment via UPI to unlock Round 2 technical submission.</p>
      </div>
      <div class="button-container">
        <a href="${frontendUrl}/student/payment?round=2" class="button">Proceed to Round 2 Payment</a>
      </div>
    `;
  } else if (round === 'Round 2') {
    nextStepsHtml = `
      <div class="card">
        <div class="card-title">Round 3 Grand Finale Next Steps</div>
        <p style="margin: 0 0 10px;">Your technical implementation has qualified your team for <strong>Round 3: 24-Hour On-Campus Hackathon</strong>!</p>
        <p style="margin: 0 0 6px;"><strong>Round 3 On-Site Fee:</strong> ₹${round3Fee}</p>
        <p style="margin: 0; font-size: 13px; color: #64748b;">Complete Round 3 on-site registration to confirm your slot and view detailed reporting logistics.</p>
      </div>
      <div class="button-container">
        <a href="${frontendUrl}/student/payment?round=3" class="button">Proceed to Round 3 Payment</a>
      </div>
    `;
  } else if (round === 'Round 3' || round === 'Final') {
    const hasVenue = round3Venue && (round3Venue.name || round3Venue.address);
    nextStepsHtml = `
      <div class="card">
        <div class="card-title">Grand Finale Finalist Information</div>
        <p style="margin: 0 0 10px;">Congratulations on reaching the pinnacle of INNOVATHON 2026!</p>
        ${
          hasVenue
            ? `
          <p style="margin: 0 0 4px;"><strong>Venue:</strong> ${round3Venue.name || 'Campus Auditorium'}</p>
          <p style="margin: 0 0 4px;"><strong>Address:</strong> ${round3Venue.address || 'Sri Ramakrishna Institute of Technology, Coimbatore'}</p>
          <p style="margin: 0 0 4px;"><strong>Reporting Time:</strong> ${round3Venue.reportingTime || '08:30 AM'}</p>
          ${round3Venue.instructions ? `<p style="margin: 6px 0 0; font-size: 13px; color: #475569;"><strong>Instructions:</strong> ${round3Venue.instructions}</p>` : ''}
        `
            : `<p style="margin: 0; font-size: 13px; color: #64748b;">Venue and reporting schedule will be announced shortly in your student dashboard.</p>`
        }
      </div>
      <div class="button-container">
        <a href="${frontendUrl}/student/round3" class="button">View Finale Details</a>
      </div>
    `;
  }

  let headline = `We are thrilled to announce that your team has been <span class="badge badge-success">Selected</span> in <strong>${round}</strong> of <strong>INNOVATHON 2026</strong>!`;
  if (round === 'Round 1') {
    headline = `Congratulations! Your team has been shortlisted for Round 2 of <strong>INNOVATHON 2026</strong>.`;
  } else if (round === 'Round 2') {
    headline = `Congratulations! Your team has been shortlisted for Round 3 of <strong>INNOVATHON 2026</strong>.`;
  } else if (round === 'Round 3' || round === 'Final') {
    headline = `Congratulations! Your team has been selected for the Grand Finale of <strong>INNOVATHON 2026</strong>.`;
  }

  const content = `
    <p>Dear <strong>${studentName}</strong>,</p>
    <p>${headline}</p>
    
    <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px;">
      <tr><td style="padding: 6px 0; color: #64748b;">Team Name:</td><td style="padding: 6px 0; font-weight: 600;">${teamName}</td></tr>
      <tr><td style="padding: 6px 0; color: #64748b;">Team ID:</td><td style="padding: 6px 0; font-weight: 600;">${teamId}</td></tr>
      <tr><td style="padding: 6px 0; color: #64748b;">Evaluated Round:</td><td style="padding: 6px 0; font-weight: 600;">${round}</td></tr>
      <tr><td style="padding: 6px 0; color: #64748b;">Result:</td><td style="padding: 6px 0; font-weight: 600; color: #16a34a;">Shortlisted / Selected</td></tr>
      ${domain ? `<tr><td style="padding: 6px 0; color: #64748b;">Domain:</td><td style="padding: 6px 0; font-weight: 600;">${domain}</td></tr>` : ''}
    </table>

    ${nextStepsHtml}

    <p style="margin-top: 24px; font-size: 14px; color: #475569;">Keep innovating,<br>The INNOVATHON 2026 Organizing Committee</p>
  `;

  return wrapTemplate(content);
}

/**
 * Plain-text selection email.
 */
function getRoundResultSelectionText({ studentName, teamName, teamId, round, round2Fee = 500, round3Fee = 1000 }) {
  let feeText = '';
  let headline = `Congratulations! Your team (${teamName}, Team ID: ${teamId}) has been SELECTED in ${round} of INNOVATHON 2026!`;
  if (round === 'Round 1') {
    headline = `Congratulations! Your team has been shortlisted for Round 2 of INNOVATHON 2026.`;
    feeText = `\nRound 2 Fee: ₹${round2Fee}\nPlease log in to your dashboard to complete payment.`;
  } else if (round === 'Round 2') {
    headline = `Congratulations! Your team has been shortlisted for Round 3 of INNOVATHON 2026.`;
    feeText = `\nRound 3 Fee: ₹${round3Fee}\nPlease log in to your dashboard to complete payment.`;
  } else if (round === 'Round 3' || round === 'Final') {
    headline = `Congratulations! Your team has been selected for the Grand Finale of INNOVATHON 2026.`;
  }

  return `Dear ${studentName},

${headline}

Team Name: ${teamName}
Team ID: ${teamId}
Evaluated Round: ${round}
Result: Shortlisted / Selected
${feeText}

Please log in to your student portal for full instructions and next steps.

Best regards,
INNOVATHON 2026 Organizing Committee`;
}

/**
 * Rejection email template for teams that were not selected.
 */
function getRoundResultRejectionTemplate({ studentName, teamName, teamId, domain, round }) {
  const content = `
    <p>Dear <strong>${studentName}</strong>,</p>
    <p>Thank you for participating with team <strong>${teamName}</strong> (ID: <code>${teamId}</code>) in <strong>${round}</strong> of <strong>INNOVATHON 2026</strong>.</p>
    
    <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px;">
      <tr><td style="padding: 6px 0; color: #64748b;">Team Name:</td><td style="padding: 6px 0; font-weight: 600;">${teamName}</td></tr>
      <tr><td style="padding: 6px 0; color: #64748b;">Team ID:</td><td style="padding: 6px 0; font-weight: 600;">${teamId}</td></tr>
      <tr><td style="padding: 6px 0; color: #64748b;">Evaluated Round:</td><td style="padding: 6px 0; font-weight: 600;">${round}</td></tr>
      <tr><td style="padding: 6px 0; color: #64748b;">Result:</td><td style="padding: 6px 0; font-weight: 600; color: #64748b;">Not Selected</td></tr>
      ${domain ? `<tr><td style="padding: 6px 0; color: #64748b;">Domain:</td><td style="padding: 6px 0; font-weight: 600;">${domain}</td></tr>` : ''}
    </table>

    <div class="card">
      <p style="margin: 0 0 10px;">Our evaluation panel reviewed submissions across competitive criteria. While your team was not selected to advance to the next round, we were genuinely impressed by the creativity, passion, and effort demonstrated by your team.</p>
      <p style="margin: 0; font-size: 13px; color: #64748b;">Hackathons are iterative journeys of learning and growth. We sincerely thank you for your participation, encourage you to continue building your idea, and look forward to seeing your future innovations.</p>
    </div>

    <p style="margin-top: 24px; font-size: 14px; color: #475569;">Warm regards,<br>The INNOVATHON 2026 Organizing Committee</p>
  `;

  return wrapTemplate(content);
}

/**
 * Plain-text rejection email.
 */
function getRoundResultRejectionText({ studentName, teamName, teamId, round }) {
  return `Dear ${studentName},

Thank you for your participation with team ${teamName} (Team ID: ${teamId}) in ${round} of INNOVATHON 2026.

Team Name: ${teamName}
Team ID: ${teamId}
Evaluated Round: ${round}
Result: Not Selected

After careful review by our evaluation committee, your team was not selected to advance to the next round. We sincerely appreciate your hard work, creativity, and dedication.

Thank you for participating in INNOVATHON 2026!

Warm regards,
INNOVATHON 2026 Organizing Committee`;
}

/**
 * Abstract submission confirmation email template for Team Leader.
 */
function getAbstractSubmissionConfirmationTemplate({
  studentName,
  teamName,
  teamId,
  title,
  submittedAt,
  frontendUrl = 'http://localhost:5173',
}) {
  const formattedDate = submittedAt
    ? new Date(submittedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
    : new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });

  const content = `
    <p>Dear <strong>${studentName}</strong>,</p>
    <p>Your abstract has been successfully submitted to <strong>INNOVATHON 2026</strong>. Your submission is now awaiting evaluation. You will be notified about the results of Round 1 through email and your student portal.</p>
    
    <div class="card">
      <div class="card-title">Submission Confirmation Details</div>
      <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
        <tr><td style="padding: 6px 0; color: #64748b; width: 40%;">Team Name:</td><td style="padding: 6px 0; font-weight: 600;">${teamName}</td></tr>
        <tr><td style="padding: 6px 0; color: #64748b;">Team ID / Reg ID:</td><td style="padding: 6px 0; font-weight: 600; font-family: monospace;">${teamId}</td></tr>
        <tr><td style="padding: 6px 0; color: #64748b;">Team Leader:</td><td style="padding: 6px 0; font-weight: 600;">${studentName}</td></tr>
        <tr><td style="padding: 6px 0; color: #64748b;">Abstract Title:</td><td style="padding: 6px 0; font-weight: 600;">${title}</td></tr>
        <tr><td style="padding: 6px 0; color: #64748b;">Submission Timestamp:</td><td style="padding: 6px 0; font-weight: 600;">${formattedDate} IST</td></tr>
        <tr><td style="padding: 6px 0; color: #64748b;">Status:</td><td style="padding: 6px 0;"><span class="badge badge-success">Under Review</span></td></tr>
      </table>
    </div>

    <div class="button-container">
      <a href="${frontendUrl}/student/submissions" class="button">View Submission in Student Portal</a>
    </div>

    <p style="margin-top: 24px; font-size: 13px; color: #64748b;">
      Note: Results for Round 1 will be communicated directly to your registered email address and updated in your student portal.
    </p>

    <p style="margin-top: 20px; font-size: 14px; color: #475569;">Best regards,<br>The INNOVATHON 2026 Organizing Committee</p>
  `;

  return wrapTemplate(content);
}

/**
 * Plain-text abstract submission confirmation email for Team Leader.
 */
function getAbstractSubmissionConfirmationText({
  studentName,
  teamName,
  teamId,
  title,
  submittedAt,
}) {
  const formattedDate = submittedAt
    ? new Date(submittedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
    : new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });

  return `Dear ${studentName},

Your abstract has been successfully submitted to INNOVATHON 2026. Your submission is now awaiting evaluation. You will be notified about the results of Round 1 through email and your student portal.

Submission Confirmation Details:
- Team Name: ${teamName}
- Team ID: ${teamId}
- Team Leader: ${studentName}
- Abstract Title: ${title}
- Submission Date & Time: ${formattedDate} IST
- Status: Under Review

You can view your submission status anytime in your student portal. Results for Round 1 will be announced via email and your student portal.

Best regards,
INNOVATHON 2026 Organizing Committee`;
}

module.exports = {
  getRoundResultSelectionTemplate,
  getRoundResultSelectionText,
  getRoundResultRejectionTemplate,
  getRoundResultRejectionText,
  getAbstractSubmissionConfirmationTemplate,
  getAbstractSubmissionConfirmationText,
};
