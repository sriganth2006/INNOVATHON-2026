/**
 * authMiddleware.js — JWT protection and Role-Based Access Control (RBAC).
 */

'use strict';

const { verifyToken } = require('../utils/jwtHelper');
const { sendError } = require('../utils/apiResponse');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');

// ── In-Memory Auth User Cache (Eliminates repeated Atlas network latency) ──────
const userCache = new Map();
const USER_CACHE_TTL_MS = 20 * 1000; // 20 seconds cache

function getCachedUser(id) {
  const entry = userCache.get(String(id));
  if (entry && Date.now() - entry.time < USER_CACHE_TTL_MS) {
    return entry.user;
  }
  return null;
}

function setCachedUser(id, user) {
  userCache.set(String(id), { user, time: Date.now() });
  // Prevent unbounded growth
  if (userCache.size > 2000) {
    const oldestKey = userCache.keys().next().value;
    userCache.delete(oldestKey);
  }
}

function invalidateUserCache(id) {
  if (id) userCache.delete(String(id));
}

/**
 * Protect middleware — verifies Bearer JWT and loads user/mentor.
 */
const protect = asyncHandler(async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.query && req.query.token) {
    token = req.query.token;
  }

  if (!token) {
    return sendError(res, 'Authentication required. No token provided.', null, 401);
  }

  let decoded;
  try {
    decoded = verifyToken(token);
  } catch (err) {
    return sendError(res, 'Invalid or expired session. Please log in again.', null, 401);
  }

  // Load user (strictly student or admin)
  if (decoded.role === 'mentor') {
    return sendError(res, 'The Mentor portal has been discontinued.', null, 403);
  }

  let user = getCachedUser(decoded.id);
  if (!user) {
    user = await User.findById(decoded.id);
    if (!user) {
      return sendError(res, 'User account no longer exists.', null, 401);
    }
    setCachedUser(decoded.id, user);
  }

  if (user.passwordChangedAt) {
    const changedTimestamp = parseInt(user.passwordChangedAt.getTime() / 1000, 10);
    if (decoded.iat < changedTimestamp) {
      invalidateUserCache(decoded.id);
      return sendError(res, 'Password changed recently. Please log in again.', null, 401);
    }
  }
  req.user = user;
  req.userRole = user.role;

  next();
});

/**
 * RBAC authorization middleware.
 * @param  {...string} roles - e.g. 'student', 'admin', 'mentor'
 */
function authorizeRoles(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.userRole)) {
      return sendError(
        res,
        `Access denied. Your role (${req.userRole}) is not authorized to access this resource.`,
        null,
        403
      );
    }
    next();
  };
}

/**
 * Legacy gate (no-op retained for backwards compatibility).
 */
function requirePasswordChanged(req, res, next) {
  next();
}

module.exports = {
  protect,
  authorizeRoles,
  requirePasswordChanged,
  invalidateUserCache,
};
