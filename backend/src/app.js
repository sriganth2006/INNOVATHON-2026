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
const teamRouter = require('./routes/teamRoutes');
const settingsRouter = require('./routes/settingsRoutes');
const submissionRouter = require('./routes/submissionRoutes');
const paymentRouter = require('./routes/paymentRoutes');
const resultRouter = require('./routes/resultRoutes');
const exportRouter = require('./routes/exportRoutes');
const contactRouter = require('./routes/contactRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');
const { sanitizeInput } = require('./middleware/sanitizeMiddleware');

const app = express();
app.set('trust proxy', 1);

// ── Security headers ──────────────────────────────────────────────────────────
app.use(helmet());

// ── CORS ──────────────────────────────────────────────────────────────────────
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
  'http://localhost:3000',
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, or server-side tools)
      if (!origin) return callback(null, true);
      if (
        allowedOrigins.includes(origin) ||
        /^http:\/\/localhost(:\d+)?$/.test(origin) ||
        /^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);

// ── Body parsers & Sanitization ───────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(sanitizeInput);

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);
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
