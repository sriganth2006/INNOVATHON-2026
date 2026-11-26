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
const path = require('path');
const dotenv = require('dotenv');
// Try loading backend/.env first, then current working directory .env
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

const { validateEnv } = require('./config/env');
validateEnv();

const app = require('./app');
const db = require('./config/db');
const emailService = require('./services/emailService');

const PORT = process.env.PORT || 5000;

// ── Determine which MongoDB URI to use ────────────────────────────────────────
const dbTarget = process.env.DB_TARGET;
const uri = dbTarget === 'atlas' ? process.env.MONGO_URI : process.env.MONGO_LOCAL_URI;

// ── Graceful startup ──────────────────────────────────────────────────────────
async function start() {
  // Step 2: Connect to MongoDB (exits on failure)
  await db.connect(dbTarget, uri);

  // Step 3: Start email background recovery sweeper
  emailService.start();

  // Step 4: Start HTTP server only after DB is ready
  const server = app.listen(PORT, () => {
    console.log(`[SERVER] INNOVATHON 2026 API running on port ${PORT} (${process.env.NODE_ENV})`);
  });

  const shutdown = async () => {
    console.log('[SERVER] Shutting down gracefully...');
    emailService.stop();
    server.close(async () => {
      await db.disconnect();
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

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

process.on('exit', (code) => {
  console.log(`[PROCESS] Process exiting with exit code: ${code}`);
});

start();
