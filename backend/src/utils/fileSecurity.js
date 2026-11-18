/**
 * fileSecurity.js — Hardened file security utilities for INNOVATHON 2026:
 * - PDF magic bytes verification (%PDF-)
 * - Google Drive exact hostname, pathname, and document-ID validation
 * - Secure server-generated filename format and directory path containment checks
 * - Safe download filename sanitization
 */

'use strict';

const fs = require('fs');
const path = require('path');

/**
 * Verify that the file at `filePath` begins with the PDF magic bytes (%PDF-)
 * Byte sequence: 0x25 0x50 0x44 0x46 0x2D
 * @param {string} filePath - Absolute path to the file on disk
 * @returns {Promise<boolean>} True if magic bytes match, false otherwise
 */
async function verifyPdfMagicBytes(filePath) {
  let handle;
  try {
    handle = await fs.promises.open(filePath, 'r');
    const buffer = Buffer.alloc(5);
    const { bytesRead } = await handle.read(buffer, 0, 5, 0);
    if (bytesRead < 5) return false;
    return buffer.toString('utf-8') === '%PDF-';
  } catch (err) {
    return false;
  } finally {
    if (handle) {
      await handle.close().catch(() => {});
    }
  }
}

/**
 * Validates a Google Drive or Google Docs URL using parsed URL components.
 * Enforces exact hostnames and requires valid, extractable document IDs.
 * @param {string} rawUrl - URL string provided by student
 * @returns {boolean} True if URL is a valid Google Drive/Docs link with an ID
 */
function validateGoogleDriveUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;

  try {
    const parsed = new URL(rawUrl.trim());

    // 1. Strict protocol and hostname check
    if (parsed.protocol !== 'https:') return false;
    const hostname = parsed.hostname.toLowerCase();
    if (hostname !== 'drive.google.com' && hostname !== 'docs.google.com') {
      return false;
    }

    const pathname = parsed.pathname;

    // Case A: /open?id=...
    if (hostname === 'drive.google.com' && pathname === '/open') {
      const fileId = parsed.searchParams.get('id');
      return !!(fileId && /^[a-zA-Z0-9_-]{10,}$/.test(fileId));
    }

    // Case B: /file/d/{fileId}/...
    const fileMatch = pathname.match(/^\/file\/d\/([a-zA-Z0-9_-]{10,})/);
    if (hostname === 'drive.google.com' && fileMatch) {
      return true;
    }

    // Case C: /drive/folders/{folderId}...
    const folderMatch = pathname.match(/^\/drive\/folders\/([a-zA-Z0-9_-]{10,})/);
    if (hostname === 'drive.google.com' && folderMatch) {
      return true;
    }

    // Case D: /document/d/{docId}, /presentation/d/{presId}, /spreadsheets/d/{sheetId}
    const docsMatch = pathname.match(/^\/(document|presentation|spreadsheets)\/d\/([a-zA-Z0-9_-]{10,})/);
    if (hostname === 'docs.google.com' && docsMatch) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

/**
 * Validates that storedName contains no path separators and resolves strictly inside baseDir.
 * @param {string} baseDir - Permitted root directory (e.g. backend/uploads/submissions/round1)
 * @param {string} storedFilename - Server-generated filename from database
 * @returns {string} Fully resolved and contained absolute file path
 * @throws {Error} If filename is malformed or attempts path traversal
 */
function resolveContainedFilePath(baseDir, storedFilename) {
  if (!storedFilename || typeof storedFilename !== 'string') {
    throw new Error('Invalid stored filename.');
  }

  // Reject directory separators anywhere in storedFilename
  if (storedFilename.includes('/') || storedFilename.includes('\\')) {
    throw new Error('Directory separators are not permitted in stored filename.');
  }

  // Verify server-generated naming format
  if (!/^concept-[a-zA-Z0-9_-]+\.pdf$/.test(storedFilename)) {
    throw new Error('Stored filename does not match expected server-generated pattern.');
  }

  const normalizedBase = path.resolve(baseDir);
  const resolvedPath = path.resolve(normalizedBase, storedFilename);

  // Must remain strictly within normalizedBase
  if (!resolvedPath.startsWith(normalizedBase + path.sep)) {
    throw new Error('Path traversal detected.');
  }

  return resolvedPath;
}

/**
 * Sanitizes original filename before placing in Content-Disposition header
 * @param {string} originalName
 * @returns {string} Sanitized filename
 */
function sanitizeDownloadFilename(originalName) {
  const base = (originalName || 'concept.pdf').trim();
  const cleaned = base.replace(/[^a-zA-Z0-9_.-]/g, '_').replace(/\.{2,}/g, '.');
  return cleaned.endsWith('.pdf') ? cleaned : `${cleaned}.pdf`;
}

module.exports = {
  verifyPdfMagicBytes,
  validateGoogleDriveUrl,
  resolveContainedFilePath,
  sanitizeDownloadFilename,
};
