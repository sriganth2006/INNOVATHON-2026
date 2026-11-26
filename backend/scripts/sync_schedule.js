/**
 * sync_schedule.js
 * Updates HackathonSettings in MongoDB to ensure Round 1 submission window is OPEN.
 */
'use strict';

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const HackathonSettings = require('../src/models/HackathonSettings');

async function main() {
  const dbTarget = process.env.DB_TARGET || 'local';
  const uri = dbTarget === 'atlas' ? process.env.MONGO_URI : (process.env.MONGO_LOCAL_URI || process.env.MONGO_URI);
  if (!uri) {
    console.error('Database URI not found in environment');
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log('Connected to MongoDB');

  let settings = await HackathonSettings.findOne({ key: 'default' });
  if (!settings) {
    console.log('Creating default settings document...');
    settings = await HackathonSettings.create({ key: 'default' });
  }

  if (!settings.eventSchedule) {
    settings.eventSchedule = {};
  }

  // Set Round 1 start date to 2026-11-01 (before current date 2026-11-24)
  settings.eventSchedule.round1StartDate = new Date('2026-11-01T09:00:00.000+05:30');
  settings.eventSchedule.round1EndDate = new Date('2026-12-09T18:00:00.000+05:30');
  settings.eventSchedule.round1Date = new Date('2026-12-09T18:00:00.000+05:30');
  settings.round1Open = true;

  await settings.save();
  console.log('Successfully updated HackathonSettings eventSchedule:');
  console.log('round1StartDate:', settings.eventSchedule.round1StartDate);
  console.log('round1EndDate:', settings.eventSchedule.round1EndDate);
  console.log('round1Open:', settings.round1Open);

  await mongoose.disconnect();
  console.log('MongoDB disconnected cleanly.');
}

main().catch((err) => {
  console.error('Sync failed:', err);
  process.exit(1);
});
