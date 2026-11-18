/**
 * db.js — MongoDB connection with replica set enforcement.
 * connect(dbTarget, uri) connects to MongoDB and validates topology.
 */

'use strict';

const mongoose = require('mongoose');

/**
 * Connect to MongoDB.
 * Exits the process if the connection fails or if a standalone (non-replica-set) topology is detected.
 *
 * @param {string} dbTarget - 'atlas' or 'local' (used only for log messages)
 * @param {string} uri      - The MongoDB connection URI
 */
async function connect(dbTarget, uri) {
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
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
  } catch (err) {
    // Never log the URI — it may contain credentials
    console.error(`[DB] FATAL: could not connect to ${dbTarget} MongoDB.`);
    console.error(`[DB] Reason: ${err.message}`);
    process.exit(1);
  }
}

module.exports = { connect };
