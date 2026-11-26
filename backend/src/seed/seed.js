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

const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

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
          isInitialized: true,
          eventName: 'INNOVATHON 2026',
          tagline: 'Innovate. Build. Transform.',
          organizer: 'Craffix Web Technologies',
          aboutText:
            'INNOVATHON 2026 is an innovation hackathon designed to identify and nurture budding innovators. ' +
            'Teams compete across multiple rounds, showcasing creativity, technical skill, and problem-solving ability.',

          teamSize: { min: 3, max: 5 },

          domains: [
            {
              name: 'Agentic AI',
              description:
                'Build intelligent systems, predictive models, autonomous agents, and multi-agent workflows that harness artificial intelligence, machine learning, and automation.',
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
            'Each team must have a minimum of 3 and a maximum of 5 members, including the team leader.',
            'All team members must be enrolled students at a recognized college or university.',
            'Each student can be part of only one team.',
            'The team leader is responsible for all submissions and communications.',
            'Teams must choose exactly one domain and may not change it after Round 1 submission.',
            'Plagiarism or use of fully pre-built projects is strictly prohibited.',
          ],

          prizes: [
            { position: '1st Prize', reward: '₹10,000 + Grand Trophy + Certificates' },
            { position: '2nd Prize', reward: '₹5,000 + Trophy + Certificates' },
            { position: '3rd Prize', reward: '₹3,000 + Trophy + Certificates' },
          ],

          contactInfo: {
            companyName: 'Craffix Web Technologies',
            address: 'Sri Ramakrishna Institute of Technology, Coimbatore, Tamil Nadu, India',
            email: contactEmail,
            phone: contactPhone,
            supportHours: 'Monday – Saturday: 9:00 AM – 6:00 PM IST',
            mapEmbedUrl: '',
            organizers: [
              {
                name: 'Dr. K. Srinivas',
                role: 'Head of Department, CSE (SRIT Coimbatore)',
                email: 'cse@srit.ac.in',
                phone: '+91 98765 43210',
                order: 0,
              },
              {
                name: 'Faculty Coordinator',
                role: 'Assistant Professor, CSE (SRIT Coimbatore)',
                email: 'coordinator@srit.ac.in',
                phone: '+91 98765 43211',
                order: 1,
              },
              {
                name: 'Craffix Web Support Desk',
                role: 'Industry Partner Lead',
                email: 'support@innovathon2026.com',
                phone: '+91 98765 43212',
                order: 2,
              },
            ],
            socialLinks: [],
          },

          aboutObjectives: [
            {
              title: 'Fostering Innovation',
              description: 'Encouraging students to think outside the box and solve real-world problems with modern tech.',
              icon: 'Lightbulb',
              order: 0,
            },
            {
              title: 'Industry Mentorship',
              description: 'Connecting collegiate innovators with industry mentors from Craffix Web Technologies and partner networks.',
              icon: 'GraduationCap',
              order: 1,
            },
            {
              title: 'Practical Prototyping',
              description: 'Transforming abstract concepts into working software, hardware, and scalable architectures.',
              icon: 'Cpu',
              order: 2,
            },
            {
              title: 'Grand Finale Sprint',
              description: 'A 24-hour on-campus development sprint at Sri Ramakrishna Institute of Technology, Coimbatore to build and showcase complete solutions.',
              icon: 'Trophy',
              order: 3,
            },
          ],

          organizerDetails: {
            collegeName: 'Sri Ramakrishna Institute of Technology, Coimbatore',
            department: 'Department of Computer Science and Engineering',
            partnerCompany: 'Craffix Web Technologies',
            collaborationSummary: 'A premier academia-industry partnership empowering collegiate developers.',
            brochureUrl: '',
          },

          guidelines: [
            {
              title: 'Team Formation & Eligibility',
              content: 'Each team must consist of 4 to 5 members including the leader. All members must be actively enrolled collegiate students.',
              category: 'Eligibility',
              order: 0,
              isPublished: true,
            },
            {
              title: 'Round 1 Concept Submission',
              content: 'Submit an abstract concept paper (PDF, PPT, Word) or Google Drive link detailing problem statement, architecture, and expected impact. Round 1 is 100% FREE.',
              category: 'Submission',
              order: 1,
              isPublished: true,
            },
            {
              title: 'Round 2 Technical Architecture',
              content: 'Shortlisted teams pay the admin-assigned fee and submit technical stack, system diagrams, and working prototype archive.',
              category: 'Submission',
              order: 2,
              isPublished: true,
            },
            {
              title: 'Round 3 Offline Grand Finale',
              content: 'Finalists attend an intensive 24-hour on-campus hackathon sprint at Sri Ramakrishna Institute of Technology, Coimbatore. Bring college ID and development hardware.',
              category: 'General',
              order: 3,
              isPublished: true,
            },
            {
              title: 'Code of Conduct & Plagiarism',
              content: 'All submitted code and architecture must be original. Plagiarism or submission of completely pre-built projects results in immediate disqualification.',
              category: 'Code of Conduct',
              order: 4,
              isPublished: true,
            },
          ],

          faqs: [
            {
              question: 'What is the team size requirement?',
              answer: 'Each team must have a minimum of 3 and a maximum of 5 members, including the team leader.',
              category: 'Registration',
              order: 0,
              isPublished: true,
            },
            {
              question: 'Is there any registration fee for Round 1?',
              answer: 'No, Round 1 is completely FREE for all participating student teams.',
              category: 'Registration',
              order: 1,
              isPublished: true,
            },
            {
              question: 'Can students from different branches or colleges form a team?',
              answer: 'Yes! Cross-department and collaborative teams are encouraged as long as all participants are bona fide students.',
              category: 'Eligibility',
              order: 2,
              isPublished: true,
            },
            {
              question: 'How do shortlisted teams make Round 2 payment?',
              answer: 'Shortlisted teams will see their admin-assigned fee on their dashboard, scan the official UPI QR code, and submit the UTR transaction ID with payment proof.',
              category: 'Payments & Rounds',
              order: 3,
              isPublished: true,
            },
            {
              question: 'Where will the Grand Finale take place?',
              answer: 'The Grand Finale (Round 3) will be held on-campus at Sri Ramakrishna Institute of Technology, Coimbatore.',
              category: 'Logistics',
              order: 4,
              isPublished: true,
            },
          ],

          countdownTarget: {
            title: 'Round 1 Submission Deadline',
            targetDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days from now
            isEnabled: true,
            fallbackMessage: 'Submissions in Progress',
          },

          publishedRounds: [],
          registrationOpen: true,
          round1Open: true,
          round2Open: false,
        },
      },
      { upsert: true, returnDocument: 'after' }
    );

    // Safe initialization guard: If settings exist and were already initialized,
    // NEVER overwrite Admin-configured content on server restart or subsequent seed runs.
    const existing = await HackathonSettings.findOne({ key: 'default' });
    if (existing) {
      if (existing.isInitialized) {
        log('HackathonSettings already initialized — skipping content overwrite to preserve Admin configuration.');
        return;
      }

      let needsSave = false;
      if (!existing.aboutObjectives || existing.aboutObjectives.length === 0) {
        existing.aboutObjectives = [
          {
            title: 'Fostering Innovation',
            description: 'Encouraging students to think outside the box and solve real-world problems with modern tech.',
            icon: 'Lightbulb',
            order: 0,
          },
          {
            title: 'Industry Mentorship',
            description: 'Connecting collegiate innovators with industry mentors from Craffix Web Technologies and partner networks.',
            icon: 'GraduationCap',
            order: 1,
          },
          {
            title: 'Practical Prototyping',
            description: 'Transforming abstract concepts into working software, hardware, and scalable architectures.',
            icon: 'Cpu',
            order: 2,
          },
          {
            title: 'Grand Finale Sprint',
            description: 'A 24-hour on-campus development sprint at Sri Ramakrishna Institute of Technology, Coimbatore to build and showcase complete solutions.',
            icon: 'Trophy',
            order: 3,
          },
        ];
        needsSave = true;
      }
      if (!existing.guidelines || existing.guidelines.length === 0) {
        existing.guidelines = [
          {
            title: 'Team Formation & Eligibility',
            content: 'Each team must consist of 4 to 5 members including the leader. All members must be actively enrolled collegiate students.',
            category: 'Eligibility',
            order: 0,
            isPublished: true,
          },
          {
            title: 'Round 1 Concept Submission',
            content: 'Submit an abstract concept paper (PDF, PPT, Word) or Google Drive link detailing problem statement, architecture, and expected impact. Round 1 is 100% FREE.',
            category: 'Submission',
            order: 1,
            isPublished: true,
          },
          {
            title: 'Round 2 Technical Architecture',
            content: 'Shortlisted teams pay the admin-assigned fee and submit technical stack, system diagrams, and working prototype archive.',
            category: 'Submission',
            order: 2,
            isPublished: true,
          },
          {
            title: 'Round 3 Offline Grand Finale',
            content: 'Finalists attend an intensive 24-hour on-campus hackathon sprint at Sri Ramakrishna Institute of Technology, Coimbatore. Bring college ID and development hardware.',
            category: 'General',
            order: 3,
            isPublished: true,
          },
          {
            title: 'Code of Conduct & Plagiarism',
            content: 'All submitted code and architecture must be original. Plagiarism or submission of completely pre-built projects results in immediate disqualification.',
            category: 'Code of Conduct',
            order: 4,
            isPublished: true,
          },
        ];
        needsSave = true;
      }
      if (!existing.faqs || existing.faqs.length === 0) {
        existing.faqs = [
          {
            question: 'What is the team size requirement?',
            answer: 'Each team must have a minimum of 3 and a maximum of 5 members, including the team leader.',
            category: 'Registration',
            order: 0,
            isPublished: true,
          },
          {
            question: 'Is there any registration fee for Round 1?',
            answer: 'No, Round 1 is completely FREE for all participating student teams.',
            category: 'Registration',
            order: 1,
            isPublished: true,
          },
          {
            question: 'Can students from different branches or colleges form a team?',
            answer: 'Yes! Cross-department and collaborative teams are encouraged as long as all participants are bona fide students.',
            category: 'Eligibility',
            order: 2,
            isPublished: true,
          },
          {
            question: 'How do shortlisted teams make Round 2 payment?',
            answer: 'Shortlisted teams will see their admin-assigned fee on their dashboard, scan the official UPI QR code, and submit the UTR transaction ID with payment proof.',
            category: 'Payments & Rounds',
            order: 3,
            isPublished: true,
          },
          {
            question: 'Where will the Grand Finale take place?',
            answer: 'The Grand Finale (Round 3) will be held on-campus at Sri Ramakrishna Institute of Technology, Coimbatore.',
            category: 'Logistics',
            order: 4,
            isPublished: true,
          },
        ];
        needsSave = true;
      }
      if (!existing.countdownTarget || !existing.countdownTarget.targetDate) {
        existing.countdownTarget = {
          title: 'Round 1 Submission Deadline',
          targetDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          isEnabled: true,
          fallbackMessage: 'Submissions in Progress',
        };
        needsSave = true;
      }
      if (!existing.organizerDetails || !existing.organizerDetails.collegeName) {
        existing.organizerDetails = {
          collegeName: 'Sri Ramakrishna Institute of Technology, Coimbatore',
          department: 'Department of Computer Science and Engineering',
          partnerCompany: 'Craffix Web Technologies',
          collaborationSummary: 'A premier academia-industry partnership empowering collegiate developers.',
          brochureUrl: '',
        };
        needsSave = true;
      }
      if (!existing.contactInfo?.organizers || existing.contactInfo.organizers.length === 0) {
        if (!existing.contactInfo) existing.contactInfo = {};
        existing.contactInfo.supportHours = 'Monday – Saturday: 9:00 AM – 6:00 PM IST';
        existing.contactInfo.organizers = [
          {
            name: 'Dr. K. Srinivas',
            role: 'Head of Department, CSE (SRIT Coimbatore)',
            email: 'cse@srit.ac.in',
            phone: '+91 98765 43210',
            order: 0,
          },
          {
            name: 'Faculty Coordinator',
            role: 'Assistant Professor, CSE (SRIT Coimbatore)',
            email: 'coordinator@srit.ac.in',
            phone: '+91 98765 43211',
            order: 1,
          },
          {
            name: 'Craffix Web Support Desk',
            role: 'Industry Partner Lead',
            email: 'support@innovathon2026.com',
            phone: '+91 98765 43212',
            order: 2,
          },
        ];
        needsSave = true;
      }

      if (needsSave) {
        existing.isInitialized = true;
        await existing.save();
        log('HackathonSettings updated with default Phase 9 content and marked initialized.');
      } else if (!existing.isInitialized) {
        existing.isInitialized = true;
        await existing.save();
        log('HackathonSettings marked initialized.');
      }
    }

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
        { upsert: true, returnDocument: 'after' }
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
