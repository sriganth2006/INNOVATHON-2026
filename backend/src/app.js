/**
 * app.js — Express application setup.
 *
 * NOTE: DB connection is intentionally NOT started here.
 * server.js connects to the DB before calling app.listen().
 */

'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');

const healthRouter = require('./routes/healthRoutes');
const authRouter = require('./routes/authRoutes');
const adminRouter = require('./routes/adminRoutes');
const mentorRouter = require('./routes/mentorRoutes');
const teamRouter = require('./routes/teamRoutes');
const settingsRouter = require('./routes/settingsRoutes');
const submissionRouter = require('./routes/submissionRoutes');
const paymentRouter = require('./routes/paymentRoutes');
const resultRouter = require('./routes/resultRoutes');
const exportRouter = require('./routes/exportRoutes');
const contactRouter = require('./routes/contactRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');

const app = express();

// ── Security headers ──────────────────────────────────────────────────────────
app.use(helmet());

// ── CORS ──────────────────────────────────────────────────────────────────────
app.use(
  cors({
    origin: process.env.FRONTEND_URL || '*',
    credentials: true,
  })
);

// ── Body parsers ──────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);
app.use('/api/mentor', mentorRouter);
app.use('/api/teams', teamRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/submissions', submissionRouter);
app.use('/api/payments', paymentRouter);
app.use('/api/results', resultRouter);
app.use('/api/admin/export', exportRouter);
app.use('/api/contact', contactRouter);

// ── 404 handler (must come after all routes) ──────────────────────────────────
app.use(notFoundHandler);

// ── Global error handler (must come last, with 4 params) ─────────────────────
app.use(errorHandler);

module.exports = app;
