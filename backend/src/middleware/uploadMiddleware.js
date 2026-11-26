/**
 * uploadMiddleware.js — Multer configuration for file uploads:
 * 1. Round 1 concept document (10 MB max, PDF only) -> uploads/submissions/round1/
 * 2. Round 2 technical document/archive (25 MB max, PDF/PPTX/DOCX/DOC/PPT/ZIP) -> uploads/submissions/round2/
 * 3. Payment QR code image (15 MB max, PNG/JPG/JPEG/WEBP) -> uploads/settings/qr/
 * 4. Payment proof screenshot (5 MB max, PNG/JPG/JPEG/WEBP) -> uploads/payments/
 */

'use strict';

const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { sendError } = require('../utils/apiResponse');

// ── Destination Directories ───────────────────────────────────────────────────
const UPLOAD_ROUND1_DIR = path.resolve(__dirname, '../../uploads/submissions/round1');
const UPLOAD_ROUND2_DIR = path.resolve(__dirname, '../../uploads/submissions/round2');
const UPLOAD_ROUND3_DIR = path.resolve(__dirname, '../../uploads/submissions/round3');
const UPLOAD_QR_DIR = path.resolve(__dirname, '../../uploads/settings/qr');
const UPLOAD_PAYMENT_DIR = path.resolve(__dirname, '../../uploads/payments');
const UPLOAD_GUIDELINES_DIR = path.resolve(__dirname, '../../uploads/guidelines');

const directories = [UPLOAD_ROUND1_DIR, UPLOAD_ROUND2_DIR, UPLOAD_ROUND3_DIR, UPLOAD_QR_DIR, UPLOAD_PAYMENT_DIR, UPLOAD_GUIDELINES_DIR];
for (const dir of directories) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// ── Helper to build Multer disk storages ───────────────────────────────────────
function createDiskStorage(destDir, prefix) {
  return multer.diskStorage({
    destination: (req, file, cb) => cb(null, destDir),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
      cb(null, `${prefix}-${uniqueSuffix}${ext}`);
    },
  });
}

// ── 1. Round 1 Concept Document (PDF only, 10MB) ──────────────────────────────
const round1Storage = createDiskStorage(UPLOAD_ROUND1_DIR, 'concept');
function round1Filter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();
  if (ext === '.pdf' && (mime === 'application/pdf' || mime === 'application/x-pdf')) {
    return cb(null, true);
  }
  const err = new Error('Invalid file type. Only PDF documents (.pdf) are permitted.');
  err.code = 'INVALID_FILE_TYPE';
  return cb(err, false);
}

const multerRound1 = multer({
  storage: round1Storage,
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: round1Filter,
});

function uploadConceptDocument(req, res, next) {
  if (!req.is('multipart/form-data')) {
    return next();
  }
  multerRound1.single('document')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return sendError(res, 'File size exceeds maximum allowed limit of 10 MB.', null, 400);
        }
        return sendError(res, `Upload error: ${err.message}`, null, 400);
      }
      return sendError(res, err.message || 'File upload failed.', null, 400);
    }
    next();
  });
}

// ── 2. Round 2 Technical Document (PDF only, 25MB) ───────────────────────────
const round2Storage = createDiskStorage(UPLOAD_ROUND2_DIR, 'tech');
const ALLOWED_R2_EXTS = ['.pdf'];
const ALLOWED_R2_MIMES = [
  'application/pdf',
  'application/x-pdf',
];

function round2Filter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (ALLOWED_R2_EXTS.includes(ext) && ALLOWED_R2_MIMES.includes(mime)) {
    return cb(null, true);
  }

  const err = new Error('Invalid file type. Only PDF documents (.pdf) are permitted.');
  err.code = 'INVALID_FILE_TYPE';
  return cb(err, false);
}

const multerRound2 = multer({
  storage: round2Storage,
  limits: { fileSize: 25 * 1024 * 1024, files: 5 }, // 25 MB limit
  fileFilter: round2Filter,
});

const uploadRound2Fields = multerRound2.fields([
  { name: 'document', maxCount: 1 },
  { name: 'pdfFile', maxCount: 1 },
  { name: 'file', maxCount: 1 },
]);

function uploadRound2Document(req, res, next) {
  uploadRound2Fields(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return sendError(res, 'File size exceeds maximum allowed limit of 25 MB.', null, 400);
        }
        return sendError(res, `Upload error: ${err.message}`, null, 400);
      }
      return sendError(res, err.message || 'File upload failed.', null, 400);
    }
    // Normalize uploaded file from any of the accepted field names
    if (req.files) {
      req.file =
        req.files.document?.[0] ||
        req.files.pdfFile?.[0] ||
        req.files.file?.[0] ||
        null;
    }
    next();
  });
}

// ── 2B. Round 2 Technical Document + Payment Screenshot Combined ───────────────
const round2CombinedStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === 'screenshot' || file.fieldname === 'paymentScreenshot') {
      cb(null, UPLOAD_PAYMENT_DIR);
    } else {
      cb(null, UPLOAD_ROUND2_DIR);
    }
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
    const prefix =
      file.fieldname === 'screenshot' || file.fieldname === 'paymentScreenshot' ? 'pay' : 'tech';
    cb(null, `${prefix}-${uniqueSuffix}${ext}`);
  },
});

function round2CombinedFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (file.fieldname === 'screenshot' || file.fieldname === 'paymentScreenshot') {
    if (ALLOWED_IMG_EXTS.includes(ext) && ALLOWED_IMG_MIMES.includes(mime)) {
      return cb(null, true);
    }
    const err = new Error(
      'Invalid payment screenshot. Only PNG, JPG, JPEG, and WEBP images are permitted.'
    );
    err.code = 'INVALID_FILE_TYPE';
    return cb(err, false);
  }

  if (ALLOWED_R2_EXTS.includes(ext) && ALLOWED_R2_MIMES.includes(mime)) {
    return cb(null, true);
  }
  const err = new Error('Invalid document file. Only PDF documents (.pdf) are permitted for Round 2 proposal.');
  err.code = 'INVALID_FILE_TYPE';
  return cb(err, false);
}

const multerRound2Combined = multer({
  storage: round2CombinedStorage,
  limits: { fileSize: 25 * 1024 * 1024, files: 5 },
  fileFilter: round2CombinedFilter,
});

const uploadRound2CombinedFields = multerRound2Combined.fields([
  { name: 'document', maxCount: 1 },
  { name: 'pdfFile', maxCount: 1 },
  { name: 'file', maxCount: 1 },
  { name: 'screenshot', maxCount: 1 },
  { name: 'paymentScreenshot', maxCount: 1 },
]);

function uploadRound2WithPayment(req, res, next) {
  uploadRound2CombinedFields(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return sendError(res, 'File size exceeds maximum allowed limit of 25 MB.', null, 400);
        }
        return sendError(res, `Upload error: ${err.message}`, null, 400);
      }
      return sendError(res, err.message || 'File upload failed.', null, 400);
    }
    if (req.files) {
      req.file =
        req.files.document?.[0] ||
        req.files.pdfFile?.[0] ||
        req.files.file?.[0] ||
        null;
      req.screenshotFile =
        req.files.screenshot?.[0] ||
        req.files.paymentScreenshot?.[0] ||
        null;
    }
    next();
  });
}

// ── 3. Image Filter for QR & Payment Proof (PNG, JPG, JPEG, WEBP, 5MB) ─────────
const ALLOWED_IMG_EXTS = ['.png', '.jpg', '.jpeg', '.webp'];
const ALLOWED_IMG_MIMES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

function imageFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (ALLOWED_IMG_EXTS.includes(ext) && ALLOWED_IMG_MIMES.includes(mime)) {
    return cb(null, true);
  }

  const err = new Error('Invalid image type. Allowed formats: PNG, JPG, JPEG, WEBP.');
  err.code = 'INVALID_FILE_TYPE';
  return cb(err, false);
}

// QR Uploader
const qrStorage = createDiskStorage(UPLOAD_QR_DIR, 'qr');
const multerQr = multer({
  storage: qrStorage,
  limits: { fileSize: 15 * 1024 * 1024, files: 1 }, // 15 MB
  fileFilter: imageFilter,
});

function uploadPaymentQr(req, res, next) {
  multerQr.single('qrImage')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return sendError(res, 'QR image size exceeds 15 MB limit.', null, 400);
        }
        return sendError(res, `Upload error: ${err.message}`, null, 400);
      }
      return sendError(res, err.message || 'Image upload failed.', null, 400);
    }
    next();
  });
}

// Payment Screenshot Uploader
const paymentStorage = createDiskStorage(UPLOAD_PAYMENT_DIR, 'pay');
const multerPayment = multer({
  storage: paymentStorage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 }, // 5 MB
  fileFilter: imageFilter,
});

function uploadPaymentScreenshot(req, res, next) {
  multerPayment.single('screenshot')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return sendError(res, 'Screenshot size exceeds 5 MB limit.', null, 400);
        }
        return sendError(res, `Upload error: ${err.message}`, null, 400);
      }
      return sendError(res, err.message || 'Image upload failed.', null, 400);
    }
    next();
  });
}

// Guidelines PDF Uploader (10 MB max, PDF only)
const guidelinesStorage = createDiskStorage(UPLOAD_GUIDELINES_DIR, 'guidelines');
function guidelinesFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();
  if (ext === '.pdf' && (mime === 'application/pdf' || mime === 'application/x-pdf')) {
    return cb(null, true);
  }
  const err = new Error('Invalid file type. Only PDF documents (.pdf) are permitted.');
  err.code = 'INVALID_FILE_TYPE';
  return cb(err, false);
}

const multerGuidelines = multer({
  storage: guidelinesStorage,
  limits: { fileSize: 10 * 1024 * 1024, files: 1 }, // 10 MB
  fileFilter: guidelinesFilter,
});

function uploadGuidelinesFile(req, res, next) {
  multerGuidelines.single('guidelinesPdf')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return sendError(res, 'File size exceeds maximum allowed limit of 10 MB.', null, 400);
        }
        return sendError(res, `Upload error: ${err.message}`, null, 400);
      }
      return sendError(res, err.message || 'File upload failed.', null, 400);
    }
    next();
  });
}

module.exports = {
  uploadConceptDocument,
  uploadRound2Document,
  uploadRound2WithPayment,
  uploadPaymentQr,
  uploadPaymentScreenshot,
  uploadGuidelinesFile,
  UPLOAD_DIR: UPLOAD_ROUND1_DIR,
  UPLOAD_ROUND1_DIR,
  UPLOAD_ROUND2_DIR,
  UPLOAD_ROUND3_DIR,
  UPLOAD_QR_DIR,
  UPLOAD_PAYMENT_DIR,
  UPLOAD_GUIDELINES_DIR,
};
