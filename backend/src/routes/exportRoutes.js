/**
 * exportRoutes.js — Express router for administrative data exports and PDF reports.
 * Mounted at /api/admin/export.
 * Strictly protected: admin role required.
 */

'use strict';

const express = require('express');
const router = express.Router();

const { exportResource, exportSummaryReport } = require('../controllers/exportController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

// All export routes require admin authorization
router.use(protect, authorizeRoles('admin'));

// Specialized executive summary reports (PDF)
router.get('/reports/:reportType', exportSummaryReport);

// General resource export (CSV or PDF)
router.get('/:resource', exportResource);

module.exports = router;
