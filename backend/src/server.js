/**
 * server.js — Application entry point.
 *
 * Boot order:
 *  1. Load and validate environment variables (exit on error)
 *  2. Connect to MongoDB (exit on error or non-replica-set topology)
 *  3. Start the HTTP server
 */

'use strict';

// Step 1: Validate env vars FIRST — before any other require that might read them
require('dotenv').config();
const { validateEnv } = require('./config/env');
validateEnv();

const app = require('./app');
const db = require('./config/db');

const PORT = process.env.PORT || 5000;

// ── Determine which MongoDB URI to use ────────────────────────────────────────
const dbTarget = process.env.DB_TARGET;
const uri = dbTarget === 'atlas' ? process.env.MONGO_URI : process.env.MONGO_LOCAL_URI;

// ── Graceful startup ──────────────────────────────────────────────────────────
async function start() {
  // Step 2: Connect to MongoDB (exits on failure)
  await db.connect(dbTarget, uri);

  // Step 3: Start HTTP server only after DB is ready
  const server = app.listen(PORT, () => {
    console.log(`[SERVER] INNOVATHON 2026 API running on port ${PORT} (${process.env.NODE_ENV})`);
  });

  return server;
}

// ── Unhandled rejection / exception guards ────────────────────────────────────
process.on('unhandledRejection', (reason) => {
  console.error('[PROCESS] Unhandled Promise Rejection:', reason);
  process.exit(1);
});

process.on('uncaughtException', (err) => {
  console.error('[PROCESS] Uncaught Exception:', err);
  process.exit(1);
});

start();
