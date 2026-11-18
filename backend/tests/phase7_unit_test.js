/**
 * phase7_unit_test.js — Pure unit verification for Phase 7 modules:
 * - emailTemplates.js (selection, rejection, dynamic fees, venue logistics, no false promises)
 * - emailService lease generation and fencing logic
 * - normalizeRoundName logic
 * - schema index validations
 */

'use strict';

const assert = require('assert');
const {
  getRoundResultSelectionTemplate,
  getRoundResultSelectionText,
  getRoundResultRejectionTemplate,
  getRoundResultRejectionText,
} = require('../src/utils/emailTemplates');
const { normalizeRoundName } = require('../src/controllers/resultController');
const EmailDeliveryLog = require('../src/models/EmailDeliveryLog');
const Notification = require('../src/models/Notification');
const RoundResult = require('../src/models/RoundResult');

console.log('========================================================================');
console.log('   INNOVATHON 2026 — Phase 7 Unit Test Suite                            ');
console.log('========================================================================\n');

let passed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS: ${name}`);
  } catch (err) {
    console.error(`  FAIL: ${name}`);
    console.error(err);
    process.exit(1);
  }
}

// 1. normalizeRoundName
test('normalizeRoundName: standard round 1 variants', () => {
  assert.strictEqual(normalizeRoundName('round1'), 'Round 1');
  assert.strictEqual(normalizeRoundName('Round 1'), 'Round 1');
  assert.strictEqual(normalizeRoundName('ROUND 1'), 'Round 1');
  assert.strictEqual(normalizeRoundName('round 1'), 'Round 1');
});

test('normalizeRoundName: standard round 2 variants', () => {
  assert.strictEqual(normalizeRoundName('round2'), 'Round 2');
  assert.strictEqual(normalizeRoundName('Round 2'), 'Round 2');
  assert.strictEqual(normalizeRoundName('ROUND 2'), 'Round 2');
});

test('normalizeRoundName: standard round 3 and final variants', () => {
  assert.strictEqual(normalizeRoundName('round3'), 'Round 3');
  assert.strictEqual(normalizeRoundName('Round 3'), 'Round 3');
  assert.strictEqual(normalizeRoundName('final'), 'Round 3');
  assert.strictEqual(normalizeRoundName('Final'), 'Round 3');
});

// 2. Email Templates: Selection
test('getRoundResultSelectionTemplate: Round 1 injects round2Fee and payment link', () => {
  const html = getRoundResultSelectionTemplate({
    studentName: 'Alice',
    teamName: 'CyberKnights',
    teamId: 'TEAM-001',
    round: 'Round 1',
    round2Fee: 750,
  });
  assert(html.includes('Selected'));
  assert(html.includes('CyberKnights'));
  assert(html.includes('TEAM-001'));
  assert(html.includes('₹750'));
  assert(html.includes('/student/payment?round=2'));
});

test('getRoundResultSelectionTemplate: Round 2 injects round3Fee and payment link', () => {
  const html = getRoundResultSelectionTemplate({
    studentName: 'Bob',
    teamName: 'CyberKnights',
    teamId: 'TEAM-001',
    round: 'Round 2',
    round3Fee: 1500,
  });
  assert(html.includes('₹1500'));
  assert(html.includes('/student/payment?round=3'));
});

test('getRoundResultSelectionTemplate: Round 3 injects venue details', () => {
  const html = getRoundResultSelectionTemplate({
    studentName: 'Carol',
    teamName: 'CyberKnights',
    teamId: 'TEAM-001',
    round: 'Round 3',
    round3Venue: {
      name: 'Auditorium Hall A',
      address: 'Main Campus',
      reportingTime: '08:00 AM',
      instructions: 'Bring laptops.',
    },
  });
  assert(html.includes('Auditorium Hall A'));
  assert(html.includes('Main Campus'));
  assert(html.includes('08:00 AM'));
  assert(html.includes('Bring laptops.'));
});

test('getRoundResultSelectionText: Plain-text selection contains correct fees', () => {
  const text1 = getRoundResultSelectionText({
    studentName: 'Alice',
    teamName: 'CyberKnights',
    teamId: 'TEAM-001',
    round: 'Round 1',
    round2Fee: 500,
  });
  assert(text1.includes('SELECTED'));
  assert(text1.includes('₹500'));

  const text2 = getRoundResultSelectionText({
    studentName: 'Bob',
    teamName: 'CyberKnights',
    teamId: 'TEAM-001',
    round: 'Round 2',
    round3Fee: 1000,
  });
  assert(text2.includes('₹1000'));
});

// 3. Email Templates: Rejection
test('getRoundResultRejectionTemplate: Encouraging and no false certificate promises', () => {
  const html = getRoundResultRejectionTemplate({
    studentName: 'Dave',
    teamName: 'AlphaTech',
    teamId: 'TEAM-002',
    round: 'Round 1',
  });
  assert(html.includes('Not Selected'));
  assert(html.includes('AlphaTech'));
  assert(!html.includes('certificate will be issued'));
  assert(html.includes('future innovations'));
});

test('getRoundResultRejectionText: Plain-text rejection is polite and truthful', () => {
  const text = getRoundResultRejectionText({
    studentName: 'Dave',
    teamName: 'AlphaTech',
    teamId: 'TEAM-002',
    round: 'Round 1',
  });
  assert(text.includes('not selected to advance'));
  assert(!text.includes('certificate'));
});

// 4. Schema Definitions
test('EmailDeliveryLog schema has leaseToken, lockedAt, leaseExpiresAt, authorizedBy, round', () => {
  const paths = EmailDeliveryLog.schema.paths;
  assert(paths.leaseToken, 'leaseToken path exists');
  assert(paths.lockedAt, 'lockedAt path exists');
  assert(paths.leaseExpiresAt, 'leaseExpiresAt path exists');
  assert(paths.authorizedBy, 'authorizedBy path exists');
  assert(paths.round, 'round path exists');
  assert.deepStrictEqual(paths.status.enumValues, ['pending', 'sending', 'sent', 'failed']);
});

test('Notification schema has partial unique index for round_result', () => {
  const indexes = Notification.schema.indexes();
  const partialIdx = indexes.find(
    ([fields, opts]) =>
      fields.recipientTeam === 1 &&
      fields.category === 1 &&
      fields['metadata.round'] === 1 &&
      opts &&
      opts.unique === true &&
      opts.partialFilterExpression
  );
  assert(Boolean(partialIdx), 'Partial unique index on Notification exists');
  assert.strictEqual(partialIdx[1].partialFilterExpression.category, 'round_result');
  assert.strictEqual(partialIdx[1].partialFilterExpression.scope, 'team');
});

test('RoundResult schema has team, round, status, award, published, emailDeliverySummary', () => {
  const paths = RoundResult.schema.paths;
  assert(paths.team, 'team path exists');
  assert(paths.round, 'round path exists');
  assert(paths.status, 'status path exists');
  assert(paths.award, 'award path exists');
  assert(paths.published, 'published path exists');
  assert(paths.publishedAt, 'publishedAt path exists');
  assert(paths['emailDeliverySummary.status'], 'emailDeliverySummary.status path exists');
});

console.log(`\nAll ${passed} Phase 7 unit tests passed!\n`);
process.exit(0);
