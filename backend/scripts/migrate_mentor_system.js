/**
 * migrate_mentor_system.js — Safe Database Migration & Backup Script.
 *
 * Removes dependency on the Mentor account collection by backfilling team-associated
 * mentor fields (mentorName, mentorPhone, mentorEmail, mentorDepartment) into Team documents.
 *
 * Safety guarantees:
 * - Creates a full JSON snapshot backup in backend/backups/ before modifying any record.
 * - Idempotent and safe to rerun multiple times.
 * - Never deletes or drops any collection (leaves Mentor collection intact for archival).
 * - Reports all migrated, intact, and incomplete teams.
 */

'use strict';

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const Team = require('../src/models/Team');
const Mentor = require('../src/models/Mentor');

async function runMigration() {
  console.log('====================================================');
  console.log(' INNOVATHON 2026: Mentor System Removal Migration');
  console.log('====================================================');

  const uri = process.env.DB_TARGET === 'local' 
    ? process.env.MONGO_LOCAL_URI 
    : process.env.MONGO_URI;

  if (!uri) {
    console.error('[ERROR] No MongoDB URI found in environment.');
    process.exit(1);
  }

  console.log(`[1/4] Connecting to MongoDB (${process.env.DB_TARGET || 'atlas'})...`);
  await mongoose.connect(uri);
  console.log('✓ Connected successfully.');

  // Ensure backups directory exists
  const backupDir = path.resolve(__dirname, '../backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  // Step 1: Pre-migration backup
  console.log('\n[2/4] Creating pre-migration backup of Teams and Mentors collections...');
  const allTeams = await Team.find({}).lean();
  const allMentors = await Mentor.find({}).lean();

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFilePath = path.join(backupDir, `backup_pre_mentor_removal_${timestamp}.json`);

  const backupData = {
    createdAt: new Date().toISOString(),
    teamsCount: allTeams.length,
    mentorsCount: allMentors.length,
    teams: allTeams,
    mentors: allMentors,
  };

  fs.writeFileSync(backupFilePath, JSON.stringify(backupData, null, 2), 'utf-8');
  console.log(`✓ Backup successfully written to:\n  ${backupFilePath}`);

  // Step 2: Scan and backfill Team records
  console.log('\n[3/4] Scanning teams and backfilling direct mentor information...');
  let totalTeams = allTeams.length;
  let alreadyCompleteCount = 0;
  let backfilledCount = 0;
  let incompleteTeams = [];

  for (const team of allTeams) {
    const hasName = Boolean(team.mentorName && team.mentorName.trim());
    const hasEmail = Boolean(team.mentorEmail && team.mentorEmail.trim());
    const hasPhone = Boolean(team.mentorPhone && team.mentorPhone.trim());
    const hasDept = Boolean(team.mentorDepartment && team.mentorDepartment.trim());

    if (hasName && hasEmail && hasPhone && hasDept) {
      alreadyCompleteCount++;
      continue;
    }

    // Attempt backfill from referenced Mentor document
    let mentorDoc = null;
    if (team.mentor) {
      mentorDoc = await Mentor.findById(team.mentor).lean();
    }

    const updates = {};
    if (!hasName && mentorDoc?.fullName) updates.mentorName = mentorDoc.fullName;
    if (!hasEmail && mentorDoc?.email) updates.mentorEmail = mentorDoc.email;
    if (!hasPhone && (mentorDoc?.mobile || mentorDoc?.phone)) {
      updates.mentorPhone = mentorDoc.mobile || mentorDoc.phone;
    }
    if (!hasDept && mentorDoc?.department) updates.mentorDepartment = mentorDoc.department;

    if (Object.keys(updates).length > 0) {
      await Team.findByIdAndUpdate(team._id, { $set: updates });
      backfilledCount++;
    }

    // Check if team is still incomplete after backfill attempt
    const finalName = updates.mentorName || team.mentorName;
    const finalEmail = updates.mentorEmail || team.mentorEmail;
    const finalPhone = updates.mentorPhone || team.mentorPhone;
    const finalDept = updates.mentorDepartment || team.mentorDepartment;

    if (!finalName || !finalEmail || !finalPhone || !finalDept) {
      incompleteTeams.push({
        teamId: team.teamId,
        teamName: team.teamName,
        missingFields: [
          !finalName && 'mentorName',
          !finalEmail && 'mentorEmail',
          !finalPhone && 'mentorPhone',
          !finalDept && 'mentorDepartment',
        ].filter(Boolean),
        hasMentorRef: Boolean(team.mentor),
      });
    }
  }

  // Step 3: Migration Summary Report
  console.log('\n[4/4] Migration Summary:');
  console.log(`- Total Teams Evaluated:            ${totalTeams}`);
  console.log(`- Teams Already Complete:           ${alreadyCompleteCount}`);
  console.log(`- Teams Successfully Backfilled:    ${backfilledCount}`);
  console.log(`- Teams with Missing Mentor Fields: ${incompleteTeams.length}`);
  console.log(`- Total Mentors Preserved:          ${allMentors.length}`);

  if (incompleteTeams.length > 0) {
    console.log('\n[NOTICE] The following teams have missing mentor information:');
    incompleteTeams.forEach((t) => {
      console.log(`  * [${t.teamId}] "${t.teamName}": missing [${t.missingFields.join(', ')}]`);
    });
  } else {
    console.log('\n✓ All teams have 100% complete mentor information!');
  }

  await mongoose.disconnect();
  console.log('\n✓ Migration finished successfully. Disconnected from database.');

  return {
    backupFilePath,
    totalTeams,
    alreadyCompleteCount,
    backfilledCount,
    incompleteTeams,
  };
}

if (require.main === module) {
  runMigration()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[FATAL] Migration failed:', err);
      process.exit(1);
    });
}

module.exports = runMigration;
