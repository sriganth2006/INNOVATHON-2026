/**
 * env.js — Environment variable validator
 * Called first in server.js to fail fast if any required variable is missing.
 */

'use strict';

function validateEnv() {
  const errors = [];

  // Always required
  const always = ['NODE_ENV', 'PORT', 'DB_TARGET', 'JWT_SECRET', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'ADMIN_NAME'];
  for (const key of always) {
    if (!process.env[key]) {
      errors.push(`Missing required env var: ${key}`);
    }
  }

  // DB_TARGET must be 'atlas' or 'local'
  const dbTarget = process.env.DB_TARGET;
  if (dbTarget && dbTarget !== 'atlas' && dbTarget !== 'local') {
    errors.push(`DB_TARGET must be 'atlas' or 'local', got: '${dbTarget}'`);
  }

  // Conditional URI requirement
  if (dbTarget === 'atlas' && !process.env.MONGO_URI) {
    errors.push(`MONGO_URI is required when DB_TARGET=atlas`);
  }
  if (dbTarget === 'local' && !process.env.MONGO_LOCAL_URI) {
    errors.push(`MONGO_LOCAL_URI is required when DB_TARGET=local`);
  }

  if (errors.length > 0) {
    console.error('[ENV] FATAL: Environment configuration errors:');
    errors.forEach((e) => console.error(`  - ${e}`));
    process.exit(1);
  }
}

module.exports = { validateEnv };
