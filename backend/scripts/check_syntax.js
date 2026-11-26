// backend/scripts/check_syntax.js
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

let errors = 0;
function checkDir(dir) {
  if (!fs.existsSync(dir)) return;
  const files = fs.readdirSync(dir);
  for (const f of files) {
    const full = path.join(dir, f);
    if (fs.statSync(full).isDirectory()) {
      checkDir(full);
    } else if (full.endsWith('.js') || full.endsWith('.jsx')) {
      try {
        execSync(`node --check "${full}"`, { stdio: 'pipe' });
      } catch (err) {
        console.error('SYNTAX/PARSE ERROR IN:', full);
        console.error(err.stderr ? err.stderr.toString() : err.message);
        errors++;
      }
    }
  }
}

console.log('Checking backend/src...');
checkDir(path.resolve(__dirname, '../src'));
console.log('Checking backend/tests...');
checkDir(path.resolve(__dirname, '../tests'));

if (errors === 0) {
  console.log('✓ All backend files parsed with zero syntax errors.');
} else {
  console.error(`✗ Found ${errors} files with syntax errors.`);
}
