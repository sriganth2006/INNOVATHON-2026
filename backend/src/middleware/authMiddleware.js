/**
 * authMiddleware.js — JWT protection and Role-Based Access Control (RBAC).
 */

'use strict';

const { verifyToken } = require('../utils/jwtHelper');
const { sendError } = require('../utils/apiResponse');
const User = require('../models/User');
const Mentor = require('../models/Mentor');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Protect middleware — verifies Bearer JWT and loads user/mentor.
 */
const protect = asyncHandler(async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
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

  // Load user based on role
  if (decoded.role === 'mentor') {
    const mentor = await Mentor.findById(decoded.id);
    if (!mentor || !mentor.isActive) {
      return sendError(res, 'Mentor account not found or deactivated.', null, 401);
    }
    // Check if token was issued before password change
    if (mentor.passwordChangedAt) {
      const changedTimestamp = parseInt(mentor.passwordChangedAt.getTime() / 1000, 10);
      if (decoded.iat < changedTimestamp) {
        return sendError(res, 'Password changed recently. Please log in again.', null, 401);
      }
    }
    req.user = mentor;
    req.userRole = 'mentor';
  } else {
    // student or admin
    const user = await User.findById(decoded.id);
    if (!user) {
      return sendError(res, 'User account no longer exists.', null, 401);
    }
    if (user.passwordChangedAt) {
      const changedTimestamp = parseInt(user.passwordChangedAt.getTime() / 1000, 10);
      if (decoded.iat < changedTimestamp) {
        return sendError(res, 'Password changed recently. Please log in again.', null, 401);
      }
    }
    req.user = user;
    req.userRole = user.role;
  }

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
 * Gate for mentors who have not changed temporary password.
 */
function requirePasswordChanged(req, res, next) {
  if (req.userRole === 'mentor' && req.user.mustChangePassword) {
    return sendError(
      res,
      'Password change required before accessing mentor portal.',
      { mustChangePassword: true },
      403
    );
  }
  next();
}

module.exports = {
  protect,
  authorizeRoles,
  requirePasswordChanged,
};
