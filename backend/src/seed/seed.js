/**
 * seed.js — Idempotent database seeder.
 *
 * Creates:
 *  1. One Admin user (from env vars — no duplicates on re-run)
 *  2. One HackathonSettings document (key='default') with sample data
 *  3. Counter documents for 'mentor_2026' and 'team_2026'
 *
 * Safe to run multiple times — uses upsert / findOneAndUpdate patterns.
 * Never throws — logs errors and continues.
 */

'use strict';

require('dotenv').config();

const { validateEnv } = require('../config/env');
validateEnv();

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const db = require('../config/db');
const User = require('../models/User');
const HackathonSettings = require('../models/HackathonSettings');
const Counter = require('../models/Counter');

// ── Helpers ───────────────────────────────────────────────────────────────────

function log(msg) {
  console.log(`[SEED] ${msg}`);
}

function warn(msg) {
  console.warn(`[SEED] WARN: ${msg}`);
}

// ── Seed functions ────────────────────────────────────────────────────────────

async function seedAdmin() {
  try {
    const email = process.env.ADMIN_EMAIL.toLowerCase().trim();
    const existing = await User.findOne({ email });

    if (existing) {
      log(`Admin already exists (${email}) — skipping.`);
      return;
    }

    const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);

    await User.create({
      fullName: process.env.ADMIN_NAME,
      email,
      passwordHash,
      role: 'admin',
      isVerified: true,
    });

    log(`Admin created: ${email}`);
  } catch (err) {
    warn(`Failed to seed admin: ${err.message}`);
  }
}

async function seedHackathonSettings() {
  try {
    const contactEmail = process.env.CONTACT_EMAIL || 'contact@innovathon2026.com';
    const contactPhone = process.env.CONTACT_PHONE || '+91 00000 00000';

    await HackathonSettings.findOneAndUpdate(
      { key: 'default' },
      {
        $setOnInsert: {
          key: 'default',
          eventName: 'INNOVATHON 2026',
          tagline: 'Innovate. Build. Transform.',
          organizer: 'CraffixWeb Technologies in association with SRIT CSE',
          aboutText:
            'INNOVATHON 2026 is an inter-college hackathon designed to identify and nurture budding innovators. ' +
            'Teams compete across multiple rounds, showcasing creativity, technical skill, and problem-solving ability.',

          teamSize: { min: 4, max: 5 },

          domains: [
            {
              name: 'AI & Data Science',
              description:
                'Build intelligent systems, predictive models, and data-driven solutions that harness the power of machine learning and analytics.',
              icon: '🤖',
            },
            {
              name: 'Web & Cloud Systems',
              description:
                'Design scalable, modern web applications and cloud-native architectures that solve real-world problems.',
              icon: '🌐',
            },
            {
              name: 'Cybersecurity & FinTech',
              description:
                'Create secure financial technology solutions and tools that protect digital assets and transactions.',
              icon: '🔐',
            },
            {
              name: 'Smart Campus & Sustainability',
              description:
                'Develop IoT, automation, or green-tech solutions that make campuses smarter and more sustainable.',
              icon: '🌱',
            },
          ],

          rounds: [
            {
              number: 1,
              name: 'Round 1 — Concept Submission',
              description:
                'Teams submit a project concept including problem statement, proposed solution, and expected outcome. This round is completely FREE.',
              isFree: true,
            },
            {
              number: 2,
              name: 'Round 2 — Technical Prototype',
              description:
                'Shortlisted teams submit a technical prototype with implementation approach, architecture, and working demo. Payment required.',
              isFree: false,
            },
            {
              number: 3,
              name: 'Round 3 — Grand Finale',
              description:
                'Finalists present their complete project at the venue. Prizes and certificates awarded.',
              isFree: true,
            },
          ],

          teamRules: [
            'Each team must have a minimum of 4 and a maximum of 5 members, including the team leader.',
            'All team members must be enrolled students at a recognized college or university.',
            'Each student can be part of only one team.',
            'The team leader is responsible for all submissions and communications.',
            'Teams must choose exactly one domain and may not change it after Round 1 submission.',
            'Plagiarism or use of fully pre-built projects is strictly prohibited.',
          ],

          prizes: [
            { position: '1st Prize', reward: '₹50,000 + Trophy + Certificates' },
            { position: '2nd Prize', reward: '₹30,000 + Trophy + Certificates' },
            { position: '3rd Prize', reward: '₹20,000 + Trophy + Certificates' },
            { position: 'Best Innovation Award', reward: '₹10,000 + Certificate' },
          ],

          contactInfo: {
            companyName: 'CraffixWeb Technologies',
            address: 'SRIT Campus, Anantapur, Andhra Pradesh, India',
            email: contactEmail,
            phone: contactPhone,
            mapEmbedUrl: '',
            socialLinks: [],
          },

          publishedRounds: [],
          registrationOpen: true,
          round1Open: true,
          round2Open: false,
        },
      },
      { upsert: true, new: true }
    );

    log('HackathonSettings upserted (key=default).');
  } catch (err) {
    warn(`Failed to seed HackathonSettings: ${err.message}`);
  }
}

async function seedCounters() {
  const counters = ['mentor_2026', 'team_2026'];

  for (const id of counters) {
    try {
      // findByIdAndUpdate with upsert — only inserts if the counter doesn't exist
      await Counter.findByIdAndUpdate(
        id,
        { $setOnInsert: { _id: id, seq: 0 } },
        { upsert: true, new: true }
      );
      log(`Counter '${id}' ready.`);
    } catch (err) {
      warn(`Failed to seed counter '${id}': ${err.message}`);
    }
  }
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  log('Starting seed...');

  const dbTarget = process.env.DB_TARGET;
  const uri = dbTarget === 'atlas' ? process.env.MONGO_URI : process.env.MONGO_LOCAL_URI;

  // db.connect exits on failure — no need to catch here
  await db.connect(dbTarget, uri);

  await seedAdmin();
  await seedHackathonSettings();
  await seedCounters();

  log('Seed complete. Disconnecting...');
  await mongoose.disconnect();
  log('Done.');
}

main();
