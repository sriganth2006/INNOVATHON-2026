/**
 * resultRoutes.js — Express routing for Results & Notifications.
 */

'use strict';

const express = require('express');
const router = express.Router();

const {
  getPublicResults,
  getMyTeamResults,
  getMentorAssignedResults,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} = require('../controllers/resultController');

const { protect, authorizeRoles } = require('../middleware/authMiddleware');

// Public route: view published round results
router.get('/', getPublicResults);

// Authenticated student route: view team result across rounds
router.get('/my-team', protect, getMyTeamResults);

// Authenticated mentor route: view assigned team results
router.get('/mentor-assigned', protect, authorizeRoles('mentor'), getMentorAssignedResults);

// Authenticated notifications routes
router.get('/notifications', protect, getNotifications);
router.patch('/notifications/read-all', protect, markAllNotificationsRead);
router.patch('/notifications/:id/read', protect, markNotificationRead);

module.exports = router;
