/**
 * validateMiddleware.js — Validates express-validator results.
 * Returns consistent 400 with { success: false, message, data: errors }.
 */

'use strict';

const { validationResult } = require('express-validator');
const { sendError } = require('../utils/apiResponse');

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorList = errors.array().map((err) => ({
      field: err.path || err.param,
      message: err.msg,
    }));
    return sendError(res, errorList[0].message, errorList, 400);
  }
  next();
}

module.exports = { validate };
