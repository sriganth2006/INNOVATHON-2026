/**
 * mailer.js — Gmail API email delivery service.
 * Uses HTTPS instead of SMTP for Render compatibility.
 */

'use strict';

const { google } = require('googleapis');

let gmailClient = null;
let testEmailHook = null;

function setTestEmailHook(fn) {
  testEmailHook = fn;
}

function getGmailClient() {
  if (gmailClient) return gmailClient;

  const {
    GMAIL_CLIENT_ID,
    GMAIL_CLIENT_SECRET,
    GMAIL_REFRESH_TOKEN,
  } = process.env;

  if (
    !GMAIL_CLIENT_ID ||
    !GMAIL_CLIENT_SECRET ||
    !GMAIL_REFRESH_TOKEN
  ) {
    throw new Error(
      'Gmail API environment variables are not configured'
    );
  }

  const oauth2Client = new google.auth.OAuth2(
    GMAIL_CLIENT_ID,
    GMAIL_CLIENT_SECRET,
    'https://developers.google.com/oauthplayground'
  );

  oauth2Client.setCredentials({
    refresh_token: GMAIL_REFRESH_TOKEN,
  });

  gmailClient = google.gmail({
    version: 'v1',
    auth: oauth2Client,
  });

  return gmailClient;
}

function encodeMessage(message) {
  return Buffer.from(message)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function encodeSubject(subject) {
  return `=?UTF-8?B?${Buffer.from(subject || '').toString('base64')}?=`;
}

async function sendMail({ to, subject, html, text }) {
  try {
    // Test hook for automated tests
    if (typeof testEmailHook === 'function') {
      const hookRes = testEmailHook({
        to,
        subject,
        html,
        text,
      });

      if (hookRes && hookRes.success === false) {
        return {
          success: false,
          error: hookRes.error || 'Simulated delivery failure',
        };
      }

      return {
        success: true,
        messageId: `<mock-${Date.now()}@innovathon2026.test>`,
      };
    }

    const sender = process.env.GMAIL_USER;

    if (!sender) {
      throw new Error(
        'GMAIL_USER environment variable is not configured'
      );
    }

    const gmail = getGmailClient();

    const boundary = `boundary_${Date.now()}`;

    const rawMessage = [
      `From: INNOVATHON 2026 <${sender}>`,
      `To: ${to}`,
      `Subject: ${encodeSubject(subject)}`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      Buffer.from(text || '').toString('base64'),
      `--${boundary}`,
      'Content-Type: text/html; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      Buffer.from(html || '').toString('base64'),
      `--${boundary}--`,
    ].join('\r\n');

    const response = await gmail.users.messages.send({
      userId: 'me',
      requestBody: {
        raw: encodeMessage(rawMessage),
      },
    });

    return {
      success: true,
      messageId: response.data.id,
    };
  } catch (error) {
    const maskedTo = String(to || '').replace(
      /(?<=.{2}).(?=[^@]*?@)/g,
      '*'
    );

    console.error(
      `[MAILER] Failed to deliver mail to ${maskedTo}: ${error.message}`
    );

    return {
      success: false,
      error: error.message,
    };
  }
}

module.exports = {
  sendMail,
  setTestEmailHook,
};