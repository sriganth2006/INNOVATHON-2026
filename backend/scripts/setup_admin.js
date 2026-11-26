/**
 * setup_admin.js
 * Creates or updates the Admin account in MongoDB using backend/.env credentials.
 */
'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../src/models/User');

async function main() {
  const dbTarget = process.env.DB_TARGET || 'local';
  const uri = dbTarget === 'atlas' ? process.env.MONGO_URI : process.env.MONGO_LOCAL_URI;

  if (!uri) {
    console.error('[SETUP_ADMIN] Error: No MongoDB URI found in backend/.env');
    process.exit(1);
  }

  const adminName = process.env.ADMIN_NAME || 'Admin';
  const adminEmail = process.env.ADMIN_EMAIL ? process.env.ADMIN_EMAIL.toLowerCase().trim() : null;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    console.error('[SETUP_ADMIN] Error: ADMIN_EMAIL or ADMIN_PASSWORD missing in backend/.env');
    process.exit(1);
  }

  console.log(`[SETUP_ADMIN] Connecting to MongoDB (${dbTarget})...`);
  await mongoose.connect(uri);
  console.log('[SETUP_ADMIN] Connected to MongoDB.');

  const passwordHash = await bcrypt.hash(adminPassword, 12);

  let admin = await User.findOne({ email: adminEmail }).select('+passwordHash');

  if (admin) {
    console.log(`[SETUP_ADMIN] Existing user record found for ${adminEmail}. Updating to Admin role & resetting password...`);
    admin.fullName = adminName;
    admin.role = 'admin';
    admin.isVerified = true;
    admin.passwordHash = passwordHash;
    await admin.save();
    console.log(`[SETUP_ADMIN] Admin account updated successfully!`);
  } else {
    console.log(`[SETUP_ADMIN] No user found for ${adminEmail}. Creating new Admin account...`);
    admin = await User.create({
      fullName: adminName,
      email: adminEmail,
      passwordHash,
      role: 'admin',
      isVerified: true,
    });
    console.log(`[SETUP_ADMIN] Admin account created successfully!`);
  }

  // Verification step
  const verifyAdmin = await User.findOne({ email: adminEmail }).select('+passwordHash');
  const isMatch = await bcrypt.compare(adminPassword, verifyAdmin.passwordHash);

  console.log('\n--- ADMIN ACCOUNT SUMMARY ---');
  console.log('ID:        ', verifyAdmin._id.toString());
  console.log('Full Name: ', verifyAdmin.fullName);
  console.log('Email:     ', verifyAdmin.email);
  console.log('Role:      ', verifyAdmin.role);
  console.log('Verified:  ', verifyAdmin.isVerified);
  console.log('Password verified with bcrypt:', isMatch ? 'YES (Valid)' : 'NO (Failed)');
  console.log('------------------------------\n');

  await mongoose.disconnect();
  console.log('[SETUP_ADMIN] Disconnected from MongoDB cleanly.');
}

main().catch((err) => {
  console.error('[SETUP_ADMIN] Fatal error:', err);
  process.exit(1);
});
