/**
 * populate_domains_and_settings.js
 * Ensures HackathonSettings has official domains, rounds, teamRules, and prizes populated.
 */
'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');

const DEFAULT_DOMAINS = [
  {
    name: 'AI and Intelligent Automation',
    description:
      'Build intelligent systems, predictive models, and autonomous solutions that harness artificial intelligence, machine learning, and workflow automation.',
    icon: '🤖',
    tracks: [
      'AI-powered career readiness and skill-gap analysis',
      'Intelligent document processing',
      'Customer-support ticket triage',
      'Regional-language digital assistants',
      'AI meeting notes and action tracking',
      'Customer review and sentiment insights',
      'AI-assisted code quality and learning review',
    ],
  },
  {
    name: 'Smart Campus and Education',
    description:
      'Transform collegiate learning, administrative efficiency, and campus life through modern digital platforms and student services.',
    icon: '🎓',
    tracks: [
      'Student skill passports and employability tracking',
      'Campus complaint and maintenance portals',
      'Placement preparation and mock interviews',
      'Laboratory and campus resource booking',
      'Project-team and mentor matching',
      'Personalised learning progress and study planning',
    ],
  },
  {
    name: 'Business and Industry 4.0',
    description:
      'Empower enterprises and small businesses with automated operations, operational intelligence, and financial workflows.',
    icon: '💼',
    tracks: [
      'Small-business operations platforms',
      'Inventory and demand forecasting',
      'Employee workload and task allocation',
      'Invoice reconciliation and payment follow-up',
      'Customer relationship and sales follow-up systems',
      'Business data analytics with natural-language insights',
    ],
  },
  {
    name: 'Social Impact and Sustainability',
    description:
      'Tackle societal challenges, environmental sustainability, civic engagement, and community wellbeing with technology.',
    icon: '🌱',
    tracks: [
      'Farmer-to-buyer produce marketplaces',
      'Waste collection and recycling coordination',
      'Accessible digital communication',
      'Community incident reporting and resource coordination',
      'Water usage monitoring and conservation',
      'Public grievance and civic issue tracking',
    ],
  },
];

const DEFAULT_ROUNDS = [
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
];

const DEFAULT_RULES = [
  'Each team must have a minimum of 4 members: 1 Team Leader and up to 3 Team Members.',
  'Only 1st, 2nd, and 3rd year undergraduate students are eligible to participate.',
  'Each student can be part of only one team.',
  'The team leader is responsible for all submissions and communications.',
  'Teams must choose exactly one domain and may not change it after Round 1 submission.',
  'Plagiarism or use of fully pre-built projects is strictly prohibited.',
];

const DEFAULT_PRIZES = [
  { position: '1st Prize', reward: '₹50,000 + Trophy + Certificates' },
  { position: '2nd Prize', reward: '₹30,000 + Trophy + Certificates' },
  { position: '3rd Prize', reward: '₹20,000 + Trophy + Certificates' },
  { position: 'Best Innovation Award', reward: '₹10,000 + Certificate' },
];

async function main() {
  const uri = process.env.DB_TARGET === 'atlas' ? process.env.MONGO_URI : process.env.MONGO_LOCAL_URI;
  await mongoose.connect(uri);
  console.log('Connected to MongoDB');

  const Settings = mongoose.connection.collection('hackathonsettings');
  const existing = await Settings.findOne({ key: 'default' });

  const updateFields = {};
  if (!existing?.domains || existing.domains.length === 0) {
    updateFields.domains = DEFAULT_DOMAINS;
  }
  if (!existing?.rounds || existing.rounds.length === 0) {
    updateFields.rounds = DEFAULT_ROUNDS;
  }
  if (!existing?.teamRules || existing.teamRules.length === 0) {
    updateFields.teamRules = DEFAULT_RULES;
  }
  if (!existing?.prizes || existing.prizes.length === 0) {
    updateFields.prizes = DEFAULT_PRIZES;
  }

  if (Object.keys(updateFields).length > 0) {
    await Settings.updateOne({ key: 'default' }, { $set: updateFields });
    console.log('Updated HackathonSettings with fields:', Object.keys(updateFields));
  } else {
    console.log('HackathonSettings already has all required fields populated.');
  }

  const updated = await Settings.findOne({ key: 'default' });
  console.log('Current domains in DB:', updated?.domains?.map((d) => d.name));
  await mongoose.disconnect();
}

main().catch(console.error);
