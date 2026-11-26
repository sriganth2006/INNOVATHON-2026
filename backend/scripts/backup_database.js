/**
 * backup_database.js
 * Creates a complete JSON backup of all MongoDB collections and uploaded files
 * into a timestamped directory before any reset operation.
 */

'use strict';

const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const db = require('../src/config/db');

async function createBackup() {
  const target = process.env.DB_TARGET || 'atlas';
  const uri = target === 'atlas' ? process.env.MONGO_URI : process.env.MONGO_LOCAL_URI;

  console.log(`[BACKUP] Connecting to ${target}...`);
  await db.connect(target, uri);

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.resolve(__dirname, `../../backups/backup_${target}_${timestamp}`);
  fs.mkdirSync(backupDir, { recursive: true });

  console.log(`[BACKUP] Saving snapshot to: ${backupDir}`);

  const collections = await mongoose.connection.db.listCollections().toArray();
  const summary = {};

  for (const col of collections) {
    const colName = col.name;
    const data = await mongoose.connection.db.collection(colName).find({}).toArray();
    const filePath = path.join(backupDir, `${colName}.json`);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    summary[colName] = data.length;
    console.log(`  ✓ Exported ${colName}: ${data.length} documents`);
  }

  // Backup uploads folder
  const uploadsSource = path.resolve(__dirname, '../uploads');
  const uploadsBackup = path.join(backupDir, 'uploads');
  if (fs.existsSync(uploadsSource)) {
    fs.cpSync(uploadsSource, uploadsBackup, { recursive: true });
    console.log(`  ✓ Uploads directory backed up to ${uploadsBackup}`);
  }

  const metadata = {
    target,
    timestamp: new Date().toISOString(),
    collections: summary,
    backupDir,
  };
  fs.writeFileSync(path.join(backupDir, 'backup_manifest.json'), JSON.stringify(metadata, null, 2), 'utf8');

  console.log('\n[BACKUP] Completed successfully!');
  console.log(JSON.stringify(metadata, null, 2));

  await db.disconnect();
  return metadata;
}

if (require.main === module) {
  createBackup()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[BACKUP ERROR]:', err);
      process.exit(1);
    });
}

module.exports = { createBackup };
