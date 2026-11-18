/**
 * deduplicateTeamNotifications.js
 * Standalone migration utility for team result notifications.
 *
 * Scans for duplicate { category: 'round_result', scope: 'team', 'metadata.round': round } documents,
 * backs up ALL affected documents to a recoverable backup collection, merges user readBy history into
 * the canonical earliest record, and removes redundant copies before creating the partial unique index.
 *
 * Usage:
 *   node src/migrations/deduplicateTeamNotifications.js --dry-run
 *   node src/migrations/deduplicateTeamNotifications.js --apply
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const db = require('../config/db');

async function runMigration(options = {}) {
  const isDryRun = options.dryRun !== undefined ? options.dryRun : process.argv.includes('--dry-run');
  const isApply = options.apply !== undefined ? options.apply : process.argv.includes('--apply');

  if (!isDryRun && !isApply) {
    console.error('Usage: node deduplicateTeamNotifications.js <--dry-run | --apply>');
    process.exit(1);
  }

  const shouldDisconnect = !options.skipConnect;
  if (!options.skipConnect) {
    const dbTarget = process.env.DB_TARGET || 'atlas';
    const uri = dbTarget === 'atlas' ? process.env.MONGO_URI : process.env.MONGO_LOCAL_URI;
    await db.connect(dbTarget, uri);
  }

  try {
    console.log(`[MIGRATION] Scanning for duplicate team result notifications (Mode: ${isDryRun ? 'DRY-RUN' : 'APPLY'})...`);

    // Aggregate duplicate groups by recipientTeam and metadata.round
    const duplicateGroups = await Notification.aggregate([
      {
        $match: {
          scope: 'team',
          category: 'round_result',
          'metadata.round': { $exists: true, $ne: null },
        },
      },
      {
        $group: {
          _id: { recipientTeam: '$recipientTeam', round: '$metadata.round' },
          count: { $sum: 1 },
          docs: { $push: { _id: '$_id', readBy: '$readBy', createdAt: '$createdAt' } },
        },
      },
      {
        $match: {
          count: { $gt: 1 },
        },
      },
    ]);

    console.log(`[MIGRATION] Found ${duplicateGroups.length} duplicate group(s).`);

    const report = {
      success: true,
      isDryRun,
      duplicateGroupsCount: duplicateGroups.length,
      totalDuplicatesToRemove: 0,
      backupCollectionName: null,
      groups: [],
    };

    if (duplicateGroups.length === 0) {
      console.log('[MIGRATION] Database is clean. No duplicate team result notifications found.');
      return report;
    }

    const allCandidateIds = [];
    for (const group of duplicateGroups) {
      // Sort docs by createdAt ascending: first is canonical
      const sorted = group.docs.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      const canonical = sorted[0];
      const duplicates = sorted.slice(1);

      allCandidateIds.push(...sorted.map((d) => d._id));
      report.totalDuplicatesToRemove += duplicates.length;

      // Collect union of readBy user IDs
      const mergedReadBySet = new Set();
      sorted.forEach((d) => {
        (d.readBy || []).forEach((uId) => mergedReadBySet.add(uId.toString()));
      });

      report.groups.push({
        teamId: group._id.recipientTeam,
        round: group._id.round,
        canonicalId: canonical._id,
        duplicateIds: duplicates.map((d) => d._id),
        mergedReadByCount: mergedReadBySet.size,
      });
    }

    if (isDryRun) {
      console.log('[MIGRATION DRY-RUN REPORT]:');
      console.dir(report, { depth: null });
      return report;
    }

    // Apply Phase:
    // 1. Back up ALL affected documents (canonical + duplicates)
    const backupCollectionName = `notifications_backup_${Date.now()}`;
    report.backupCollectionName = backupCollectionName;
    console.log(`[MIGRATION] Creating backup checkpoint in collection: ${backupCollectionName}...`);

    const allCandidateDocs = await Notification.find({ _id: { $in: allCandidateIds } }).lean();
    if (allCandidateDocs.length !== allCandidateIds.length) {
      throw new Error(
        `Backup verification mismatch: expected ${allCandidateIds.length} docs, found ${allCandidateDocs.length}`
      );
    }

    const backupCollection = mongoose.connection.collection(backupCollectionName);
    await backupCollection.insertMany(allCandidateDocs);

    const verifiedBackupCount = await backupCollection.countDocuments();
    if (verifiedBackupCount !== allCandidateIds.length) {
      throw new Error(
        `Backup verification failed: ${verifiedBackupCount} inserted vs ${allCandidateIds.length} expected. Aborting.`
      );
    }
    console.log(`[MIGRATION] Backup verified: ${verifiedBackupCount} documents safely archived.`);

    // 2. Perform atomic updates and removal
    const duplicatesToDelete = [];
    for (const groupInfo of report.groups) {
      const mergedUserObjectIds = Array.from(
        new Set(
          allCandidateDocs
            .filter((d) => groupInfo.duplicateIds.concat([groupInfo.canonicalId]).map(String).includes(d._id.toString()))
            .flatMap((d) => (d.readBy || []).map(String))
        )
      ).map((id) => new mongoose.Types.ObjectId(id));

      await Notification.updateOne(
        { _id: groupInfo.canonicalId },
        { $set: { readBy: mergedUserObjectIds } }
      );

      duplicatesToDelete.push(...groupInfo.duplicateIds);
    }

    if (duplicatesToDelete.length > 0) {
      const deleteResult = await Notification.deleteMany({ _id: { $in: duplicatesToDelete } });
      console.log(`[MIGRATION] Successfully deleted ${deleteResult.deletedCount} duplicate notification(s).`);
    }

    console.log('[MIGRATION] Deduplication migration completed successfully.');
    return report;
  } finally {
    if (shouldDisconnect) {
      await mongoose.disconnect();
    }
  }
}

if (require.main === module) {
  runMigration().then(() => process.exit(0)).catch((err) => {
    console.error('[MIGRATION FATAL ERROR]', err);
    process.exit(1);
  });
}

module.exports = { runMigration };
