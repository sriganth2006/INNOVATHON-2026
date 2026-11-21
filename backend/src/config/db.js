/**
 * db.js — MongoDB connection with replica set enforcement and resilient retry logic.
 * connect(dbTarget, uri) connects to MongoDB using system DNS and validates topology.
 */

'use strict';

const mongoose = require('mongoose');

/**
 * Sanitizes error messages by redacting any embedded connection strings,
 * credentials, or sensitive authentication details.
 *
 * @param {string} message
 * @returns {string}
 */
function sanitizeErrorMessage(message) {
  if (!message || typeof message !== 'string') return '';
  return message
    .replace(/mongodb(\+srv)?:\/\/[^\s@]+@/gi, 'mongodb$1://***:***@')
    .replace(/(password|secret|pwd)=[^&\s]+/gi, '$1=***');
}

/**
 * Checks whether an error is a non-transient, fatal error that should fail immediately.
 * Authentication failures, invalid credentials, malformed URIs, and configuration errors
 * must never be retried.
 *
 * @param {Error} err
 * @returns {boolean}
 */
function isFatalNonTransientError(err) {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  const name = err.name || '';
  const code = err.code;

  // Authentication and credential failures
  if (
    code === 18 || // AuthenticationFailed
    code === 8000 || // Atlas UserNotFound / Auth failed
    code === 13 || // Unauthorized
    msg.includes('auth failed') ||
    msg.includes('authentication failed') ||
    msg.includes('bad auth') ||
    msg.includes('invalid credentials') ||
    msg.includes('not authorized') ||
    msg.includes('unauthorized') ||
    name === 'MongoSecurityError'
  ) {
    return true;
  }

  // Malformed URIs, parser errors, or configuration/option errors
  if (
    name === 'MongoParseError' ||
    name === 'MongoInvalidArgumentError' ||
    name === 'TypeError' ||
    name === 'RangeError' ||
    msg.includes('invalid scheme') ||
    msg.includes('scheme must be') ||
    msg.includes('must start with mongodb') ||
    msg.includes('invalid connection string') ||
    msg.includes('configuration error') ||
    msg.includes('unsupported option') ||
    msg.includes('option is not supported')
  ) {
    return true;
  }

  return false;
}

/**
 * Checks whether text indicates a genuine transient DNS or network failure.
 *
 * @param {string} text
 * @returns {boolean}
 */
function hasTransientNetworkOrDnsPattern(text) {
  if (!text || typeof text !== 'string') return false;
  const lower = text.toLowerCase();
  return (
    lower.includes('etimeout') ||
    lower.includes('enotfound') ||
    lower.includes('econnrefused') ||
    lower.includes('econnreset') ||
    lower.includes('eai_again') ||
    lower.includes('ehostunreach') ||
    lower.includes('enetunreach') ||
    lower.includes('epipe') ||
    lower.includes('querysrv') ||
    lower.includes('timed out') ||
    lower.includes('timeout') ||
    lower.includes('socket closed') ||
    lower.includes('connection closed') ||
    lower.includes('tls handshake') ||
    lower.includes('network error')
  );
}

/**
 * Checks whether an error is a transient DNS or network failure suitable for retry.
 * For MongooseServerSelectionError / MongoServerSelectionError, only retries if
 * its underlying cause or server descriptions indicate a genuine transient failure.
 *
 * @param {Error} err
 * @returns {boolean}
 */
function isTransientError(err) {
  if (!err) return false;

  // Fatal errors must fail immediately
  if (isFatalNonTransientError(err)) {
    return false;
  }

  const name = err.name || '';
  const code = err.code || '';
  const msg = err.message || '';

  // Direct network or system error codes
  if (
    code === 'ETIMEOUT' ||
    code === 'ENOTFOUND' ||
    code === 'ECONNREFUSED' ||
    code === 'ECONNRESET' ||
    code === 'EAI_AGAIN' ||
    code === 'EHOSTUNREACH' ||
    code === 'ENETUNREACH' ||
    code === 'EPIPE'
  ) {
    return true;
  }

  // Direct MongoNetworkError or MongoNetworkTimeoutError
  if (name === 'MongoNetworkError' || name === 'MongoNetworkTimeoutError') {
    return true;
  }

  // MongooseServerSelectionError / MongoServerSelectionError:
  // Inspect underlying cause and topology description errors
  if (name === 'MongooseServerSelectionError' || name === 'MongoServerSelectionError') {
    // 1. Check cause or direct message
    if (err.cause && hasTransientNetworkOrDnsPattern(err.cause.message || String(err.cause))) {
      return true;
    }
    if (hasTransientNetworkOrDnsPattern(msg)) {
      return true;
    }

    // 2. Inspect underlying reason topology descriptions if available
    if (err.reason && err.reason.servers) {
      const servers =
        err.reason.servers instanceof Map
          ? Array.from(err.reason.servers.values())
          : Object.values(err.reason.servers);

      for (const server of servers) {
        if (server && server.error) {
          const sErr = server.error;
          if (isFatalNonTransientError(sErr)) {
            return false;
          }
          if (
            hasTransientNetworkOrDnsPattern(sErr.message) ||
            hasTransientNetworkOrDnsPattern(sErr.code)
          ) {
            return true;
          }
        }
      }
    }

    // No underlying transient network/DNS cause found
    return false;
  }

  // Fallback: Check if message contains transient network/DNS patterns
  return hasTransientNetworkOrDnsPattern(msg);
}

/**
 * Connect to MongoDB with bounded retries for transient DNS/network failures.
 * Exits the process if connection fails after retries or if a standalone (non-replica-set) topology is detected.
 *
 * @param {string} dbTarget - 'atlas' or 'local' (used only for log messages)
 * @param {string} uri      - The MongoDB connection URI
 * @param {number} maxRetries - Maximum retry attempts for transient failures (default: 3)
 */
async function connect(dbTarget, uri, maxRetries = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 45000,
        connectTimeoutMS: 45000,
      });

      // Check topology — replica set is required for safe concurrent writes
      const adminDb = mongoose.connection.db.admin();
      const result = await adminDb.command({ isMaster: 1 });

      // A standalone mongod has neither result.hosts nor result.setName
      if (!result.hosts && !result.setName) {
        console.error(
          '[DB] FATAL: MongoDB replica set required for safe concurrent writes. ' +
            'Please configure a local replica set. See README.md.'
        );
        process.exit(1);
      }

      // Log success without exposing the URI
      const hostname = mongoose.connection.host;
      console.log(`[DB] Connected to ${hostname} (target: ${dbTarget})`);
      return;
    } catch (err) {
      // Disconnect any partial connection state before retrying
      await mongoose.disconnect().catch(() => {});

      const sanitizedMsg = sanitizeErrorMessage(err.message);

      if (attempt < maxRetries && isTransientError(err)) {
        console.warn(
          `[DB] Transient connection failure on attempt ${attempt}/${maxRetries} (${sanitizedMsg}). Retrying in 2s...`
        );
        await new Promise((r) => setTimeout(r, 2000));
      } else {
        // Never log credentials or URI — sanitize all output
        console.error(`[DB] FATAL: could not connect to ${dbTarget} MongoDB.`);
        console.error(`[DB] Reason: ${sanitizedMsg}`);
        process.exit(1);
      }
    }
  }
}

async function disconnect() {
  await mongoose.disconnect().catch(() => {});
}

module.exports = { connect, disconnect, isTransientError, sanitizeErrorMessage };
