/**
 * uploadMiddleware.js — Multer configuration for Round 1 concept document uploads:
 * - 10 MB maximum file size limit
 * - Safe server-generated filename format (concept-<timestamp>-<randomHex>.pdf)
 * - Extension and MIME filtering (PDF only)
 * - Automatic destination directory creation
 * - Friendly error handling wrapper conforming to { success, message, data }
 */

'use strict';

const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { sendError } = require('../utils/apiResponse');

const UPLOAD_DIR = path.resolve(__dirname, '../../uploads/submissions/round1');

// Ensure destination directory exists at startup
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
    cb(null, `concept-${uniqueSuffix}.pdf`);
  },
});

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (ext === '.pdf' && (mime === 'application/pdf' || mime === 'application/x-pdf')) {
    return cb(null, true);
  }

  const err = new Error('Invalid file type. Only PDF documents (.pdf) are permitted.');
  err.code = 'INVALID_FILE_TYPE';
  return cb(err, false);
}

const multerUpload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB strict limit
    files: 1,
  },
  fileFilter,
});

/**
 * Express middleware wrapper for single document upload named 'document'
 */
function uploadConceptDocument(req, res, next) {
  const upload = multerUpload.single('document');

  upload(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return sendError(res, 'File size exceeds maximum allowed limit of 10 MB.', null, 400);
        }
        return sendError(res, `Upload error: ${err.message}`, null, 400);
      }
      if (err.code === 'INVALID_FILE_TYPE') {
        return sendError(res, err.message, null, 400);
      }
      return sendError(res, err.message || 'File upload failed.', null, 400);
    }
    next();
  });
}

module.exports = {
  uploadConceptDocument,
  UPLOAD_DIR,
};
