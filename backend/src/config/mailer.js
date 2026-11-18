/**
 * mailer.js — Nodemailer SMTP transporter.
 * Never logs credentials, emails with passwords, or OTP secrets.
 */

'use strict';

const nodemailer = require('nodemailer');

let transporter = null;
let testEmailHook = null;

/**
 * Register an in-memory email listener for test environments.
 * Allows tests to capture sent emails without logging credentials to stdout.
 * @param {Function|null} fn - ({ to, subject, html, text }) => void
 */
function setTestEmailHook(fn) {
  testEmailHook = fn;
}

function getTransporter() {
  if (!transporter) {
    if (process.env.SMTP_HOST && process.env.SMTP_USER) {
      transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT, 10) || 587,
        secure: parseInt(process.env.SMTP_PORT, 10) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
    } else {
      // Fallback dev transporter (e.g. mock / test stream)
      transporter = nodemailer.createTransport({
        streamTransport: true,
        newline: 'windows',
      });
    }
  }
  return transporter;
}

/**
 * Send an email safely.
 * @param {Object} options - { to, subject, html, text }
 */
async function sendMail({ to, subject, html, text }) {
  const mailClient = getTransporter();
  const mailOptions = {
    from: process.env.SMTP_FROM || 'INNOVATHON 2026 <noreply@innovathon2026.com>',
    to,
    subject,
    html,
    text,
  };

  try {
    if (typeof testEmailHook === 'function') {
      const hookRes = testEmailHook({ to, subject, html, text });
      if (hookRes && hookRes.success === false) {
        return { success: false, error: hookRes.error || 'Simulated SMTP delivery failure' };
      }
      return { success: true, messageId: `<mock-${Date.now()}@innovathon2026.test>` };
    }
    const info = await mailClient.sendMail(mailOptions);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error(`[MAILER] Failed to deliver mail to ${to.replace(/(?<=.{2}).(?=[^@]*?@)/g, '*')}: ${error.message}`);
    // Non-blocking in dev if SMTP is dummy/unconfigured
    return { success: false, error: error.message };
  }
}

module.exports = { sendMail, setTestEmailHook };
