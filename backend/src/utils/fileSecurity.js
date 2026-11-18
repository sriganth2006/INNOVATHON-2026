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
 * Verify that the file at `filePath` begins with valid image magic bytes (PNG, JPEG, or WEBP)
 * @param {string} filePath - Absolute path to the file on disk
 * @returns {Promise<boolean>} True if magic bytes match a supported image format
 */
async function verifyImageMagicBytes(filePath) {
  let handle;
  try {
    handle = await fs.promises.open(filePath, 'r');
    const buffer = Buffer.alloc(12);
    const { bytesRead } = await handle.read(buffer, 0, 12, 0);
    if (bytesRead < 4) return false;

    // PNG: 89 50 4E 47 (0x89 0x50 0x4e 0x47)
    if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
      return true;
    }

    // JPEG / JPG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return true;
    }

    // WEBP: 'RIFF' .... 'WEBP' (bytes 0-3 = RIFF, bytes 8-11 = WEBP)
    if (bytesRead >= 12) {
      const isRiff = buffer.subarray(0, 4).toString('ascii') === 'RIFF';
      const isWebp = buffer.subarray(8, 12).toString('ascii') === 'WEBP';
      if (isRiff && isWebp) return true;
    }

    return false;
  } catch {
    return false;
  } finally {
    if (handle) {
      await handle.close().catch(() => {});
    }
  }
}

/**
 * Verify Round 2 document signatures based on file extension:
 * - PDF: %PDF- (0x25 0x50 0x44 0x46 0x2D)
 * - PPTX, DOCX, ZIP: PK zip container (0x50 0x4B 0x03 0x04)
 * - DOC, PPT: Compound File Binary Format (0xD0 0xCF 0x11 0xE0 0xA1 0xB1 0x1A 0xE1)
 * @param {string} filePath - Absolute path on disk
 * @param {string} originalName - Original uploaded filename
 * @returns {Promise<boolean>}
 */
async function verifyRound2DocumentMagicBytes(filePath, originalName) {
  let handle;
  try {
    const ext = path.extname(originalName || '').toLowerCase();
    handle = await fs.promises.open(filePath, 'r');
    const buffer = Buffer.alloc(8);
    const { bytesRead } = await handle.read(buffer, 0, 8, 0);
    if (bytesRead < 4) return false;

    // PDF
    if (ext === '.pdf') {
      return buffer.subarray(0, 5).toString('utf-8') === '%PDF-';
    }

    // Modern OpenXML (DOCX, PPTX) & ZIP archives: PK\x03\x04
    if (ext === '.docx' || ext === '.pptx' || ext === '.zip') {
      return buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
    }

    // Legacy Office (DOC, PPT): D0 CF 11 E0 A1 B1 1A E1
    if (ext === '.doc' || ext === '.ppt') {
      if (bytesRead < 8) return false;
      return (
        buffer[0] === 0xd0 &&
        buffer[1] === 0xcf &&
        buffer[2] === 0x11 &&
        buffer[3] === 0xe0 &&
        buffer[4] === 0xa1 &&
        buffer[5] === 0xb1 &&
        buffer[6] === 0x1a &&
        buffer[7] === 0xe1
      );
    }

    return false;
  } catch {
    return false;
  } finally {
    if (handle) {
      await handle.close().catch(() => {});
    }
  }
}

/**
 * Validates that storedName contains no path separators and resolves strictly inside baseDir.
 * @param {string} baseDir - Permitted root directory
 * @param {string} storedFilename - Server-generated filename from database
 * @returns {string} Fully resolved and contained absolute file path
 * @throws {Error} If filename is malformed or attempts path traversal
 */
function resolveContainedFilePath(baseDir, storedFilename) {
  if (!storedFilename || typeof storedFilename !== 'string') {
    throw new Error('Invalid stored filename.');
  }

  // Reject directory separators or null bytes anywhere in storedFilename
  if (storedFilename.includes('/') || storedFilename.includes('\\') || storedFilename.includes('\0')) {
    throw new Error('Directory separators are not permitted in stored filename.');
  }

  // Verify server-generated naming format (alphanumeric, dashes, underscores, and extension)
  if (!/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(storedFilename)) {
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
 * @param {string} defaultName
 * @returns {string} Sanitized filename
 */
function sanitizeDownloadFilename(originalName, defaultName = 'document') {
  const base = (originalName || defaultName).trim();
  const cleaned = base.replace(/[^a-zA-Z0-9_.-]/g, '_').replace(/\.{2,}/g, '.');
  return cleaned.length > 0 ? cleaned : defaultName;
}

module.exports = {
  verifyPdfMagicBytes,
  verifyImageMagicBytes,
  verifyRound2DocumentMagicBytes,
  validateGoogleDriveUrl,
  resolveContainedFilePath,
  sanitizeDownloadFilename,
};
