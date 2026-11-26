/**
 * emailService.js — Fenced, idempotent email delivery service for INNOVATHON 2026.
 * Implements token-based fencing, heartbeat lease renewal, and stale job recovery.
 * Never executes SMTP operations inside MongoDB transactions.
 */

'use strict';

const crypto = require('crypto');
const mailer = require('../config/mailer');
const EmailDeliveryLog = require('../models/EmailDeliveryLog');
const RoundResult = require('../models/RoundResult');
const HackathonSettings = require('../models/HackathonSettings');
const {
  getRoundResultSelectionTemplate,
  getRoundResultSelectionText,
  getRoundResultRejectionTemplate,
  getRoundResultRejectionText,
} = require('../utils/emailTemplates');

const LEASE_DURATION_MS = 5 * 60 * 1000; // 5 minutes
const HEARTBEAT_INTERVAL_MS = 30 * 1000; // 30 seconds
const SWEEPER_INTERVAL_MS = 60 * 1000;   // 60 seconds

let sweeperIntervalId = null;
let isSweeping = false;
let isShuttingDown = false;

/**
 * Safely update the emailDeliverySummary across all RoundResult documents for a given round.
 * @param {string} round
 */
async function updateRoundDeliverySummary(round) {
  try {
    const logs = await EmailDeliveryLog.find({ round });
    const total = logs.length;
    const sent = logs.filter((l) => l.status === 'sent').length;
    const failed = logs.filter((l) => l.status === 'failed').length;

    let status = 'not_sent';
    if (total > 0) {
      if (sent === total) {
        status = 'sent';
      } else if (failed === total) {
        status = 'failed';
      } else if (sent > 0 || failed > 0) {
        status = 'partial';
      }
    }

    const summary = {
      total,
      sent,
      failed,
      status,
      lastAttemptAt: new Date(),
    };

    await RoundResult.updateMany({ round }, { $set: { emailDeliverySummary: summary } });
    return summary;
  } catch (err) {
    console.error(`[EMAIL_SERVICE] Failed to update delivery summary for ${round}:`, err.message);
  }
}

/**
 * Process a single email job under worker lease ownership.
 * Uses atomic leaseToken fencing and in-flight lease heartbeat renewal.
 *
 * @param {Object} job - EmailDeliveryLog document (lean or mongoose)
 * @param {string} allowedStateMode - 'pending_or_stale' | 'failed_only' | 'any_eligible'
 * @returns {Promise<{ delivered: boolean, leaseLost: boolean, error?: string }>}
 */
async function processEmailJobWithLease(jobId, allowedStateMode = 'pending_or_stale') {
  if (isShuttingDown) {
    return { delivered: false, leaseLost: false, error: 'Service shutting down' };
  }

  const workerLeaseToken = crypto.randomUUID();
  const now = new Date();
  const leaseExpiresAt = new Date(Date.now() + LEASE_DURATION_MS);

  // Define acquisition filter based on mode.
  // CRITICAL: status: 'sent' is permanently excluded in all modes.
  let acquisitionFilter = { _id: jobId };

  if (allowedStateMode === 'failed_only') {
    acquisitionFilter.$or = [
      { status: 'failed' },
      { status: 'sending', leaseExpiresAt: { $lt: now } },
    ];
  } else if (allowedStateMode === 'any_eligible') {
    acquisitionFilter.$or = [
      { status: 'pending' },
      { status: 'failed' },
      { status: 'sending', leaseExpiresAt: { $lt: now } },
    ];
  } else {
    // Default: pending or stale sending (used during normal publish and background sweeper)
    acquisitionFilter.$or = [
      { status: 'pending' },
      { status: 'sending', leaseExpiresAt: { $lt: now } },
    ];
  }

  // Atomically acquire job and set leaseToken
  const leasedJob = await EmailDeliveryLog.findOneAndUpdate(
    acquisitionFilter,
    {
      $set: {
        status: 'sending',
        leaseToken: workerLeaseToken,
        lockedAt: now,
        leaseExpiresAt,
        lastAttemptAt: now,
      },
      $inc: { attempts: 1 },
    },
    { new: true }
  )
    .populate({
      path: 'team',
      populate: { path: 'leader', select: 'name email' },
    })
    .populate('roundResult');

  if (!leasedJob) {
    // Another worker acquired it, lease has not expired, or job was already sent
    return { delivered: false, leaseLost: false, skipped: true };
  }

  let heartbeatInterval = null;
  let heartbeatFailed = false;

  try {
    // Start lease renewal heartbeat while SMTP I/O is ongoing
    heartbeatInterval = setInterval(async () => {
      try {
        const renewed = await EmailDeliveryLog.updateOne(
          {
            _id: leasedJob._id,
            status: 'sending',
            leaseToken: workerLeaseToken,
          },
          {
            $set: {
              leaseExpiresAt: new Date(Date.now() + LEASE_DURATION_MS),
            },
          }
        );
        if (renewed.matchedCount === 0) {
          heartbeatFailed = true;
          clearInterval(heartbeatInterval);
        }
      } catch (hbErr) {
        console.warn(`[EMAIL_WORKER] Heartbeat error for job ${leasedJob._id}:`, hbErr.message);
      }
    }, HEARTBEAT_INTERVAL_MS);

    // Prepare email content
    const settings = (await HackathonSettings.findOne({ key: 'default' })) || {};
    const team = leasedJob.team || {};
    const studentName = team.leader?.name || team.leaderName || 'Team Leader';
    const isSelection = leasedJob.templateType === 'selection';

    let htmlContent = '';
    let textContent = '';

    if (isSelection) {
      htmlContent = getRoundResultSelectionTemplate({
        studentName,
        teamName: team.teamName || 'Innovators',
        teamId: team.teamId || 'TEAM',
        domain: team.domain || '',
        round: leasedJob.round || 'Round 1',
        round2Fee: settings.round2Fee,
        round3Fee: settings.round3Fee,
        round3Venue: settings.round3Venue,
        frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
      });
      textContent = getRoundResultSelectionText({
        studentName,
        teamName: team.teamName || 'Innovators',
        teamId: team.teamId || 'TEAM',
        round: leasedJob.round || 'Round 1',
        round2Fee: settings.round2Fee,
        round3Fee: settings.round3Fee,
      });
    } else {
      htmlContent = getRoundResultRejectionTemplate({
        studentName,
        teamName: team.teamName || 'Innovators',
        teamId: team.teamId || 'TEAM',
        domain: team.domain || '',
        round: leasedJob.round || 'Round 1',
      });
      textContent = getRoundResultRejectionText({
        studentName,
        teamName: team.teamName || 'Innovators',
        teamId: team.teamId || 'TEAM',
        round: leasedJob.round || 'Round 1',
      });
    }

    // Execute SMTP delivery
    const mailResult = await mailer.sendMail({
      to: leasedJob.recipientEmail,
      subject: leasedJob.subject || `INNOVATHON 2026 — ${leasedJob.round} Results`,
      html: htmlContent,
      text: textContent,
    });

    if (mailResult.success) {
      // Terminal update: mark 'sent' verifying leaseToken fencing
      const updateResult = await EmailDeliveryLog.updateOne(
        {
          _id: leasedJob._id,
          status: 'sending',
          leaseToken: workerLeaseToken,
        },
        {
          $set: {
            status: 'sent',
            sentAt: new Date(),
            messageId: mailResult.messageId || 'delivered',
            errorMessage: null,
          },
          $unset: {
            leaseToken: 1,
            lockedAt: 1,
            leaseExpiresAt: 1,
          },
        }
      );

      if (updateResult.matchedCount === 0) {
        console.warn(
          `[EMAIL_WORKER] Lost lease ownership for job ${leasedJob._id} during delivery; state not overwritten.`
        );
        return { delivered: true, leaseLost: true };
      }

      return { delivered: true, leaseLost: false };
    } else {
      // Terminal update: mark 'failed' verifying leaseToken fencing
      const failResult = await EmailDeliveryLog.updateOne(
        {
          _id: leasedJob._id,
          status: 'sending',
          leaseToken: workerLeaseToken,
        },
        {
          $set: {
            status: 'failed',
            errorMessage: mailResult.error || 'SMTP delivery rejected',
          },
          $unset: {
            leaseToken: 1,
            lockedAt: 1,
            leaseExpiresAt: 1,
          },
        }
      );

      return { delivered: false, leaseLost: failResult.matchedCount === 0, error: mailResult.error };
    }
  } catch (error) {
    try {
      await EmailDeliveryLog.updateOne(
        {
          _id: leasedJob._id,
          status: 'sending',
          leaseToken: workerLeaseToken,
        },
        {
          $set: {
            status: 'failed',
            errorMessage: error.message || 'Delivery error',
          },
          $unset: {
            leaseToken: 1,
            lockedAt: 1,
            leaseExpiresAt: 1,
          },
        }
      );
    } catch (saveErr) {
      console.error(`[EMAIL_WORKER] Failed to persist delivery error for ${leasedJob._id}:`, saveErr.message);
    }
    return { delivered: false, leaseLost: false, error: error.message };
  } finally {
    if (heartbeatInterval) clearInterval(heartbeatInterval);
  }
}

/**
 * Dispatch results emails for a round.
 * Called outside DB transactions post-publication.
 * If sendEmails is false, does nothing.
 *
 * @param {Object} options - { round, sendEmails, adminId }
 */
async function dispatchRoundEmails({ round, sendEmails = true, adminId = null }) {
  if (!sendEmails) {
    return { success: true, count: 0, status: 'not_sent' };
  }

  // 1. Fetch published RoundResults for this round
  const results = await RoundResult.find({ round, published: true })
    .populate({
      path: 'team',
      populate: { path: 'leader', select: 'name email' },
    });

  if (!results || results.length === 0) {
    return { success: true, count: 0, status: 'no_results' };
  }

  const roundSlug = round.replace(/\s+/g, '-').toLowerCase();
  const batchId = `results-${roundSlug}`;

  // 2. Create pending jobs idempotently
  const eligibleJobIds = [];

  for (const res of results) {
    const team = res.team;
    if (!team || !team.leader || !team.leader.email) continue;

    const recipientEmail = team.leader.email.toLowerCase().trim();
    const deliveryKey = `${batchId}:${team._id}:${recipientEmail}`;
    const isSelected = ['Selected', 'Qualified for Next Round', 'Finalist'].includes(res.status);
    const templateType = isSelected ? 'selection' : 'rejection';
    const subject = isSelected
      ? `INNOVATHON 2026 — Congratulations! Team Selected in ${round}`
      : `INNOVATHON 2026 — ${round} Result Announcement`;

    // Find or create pending job
    let existingLog = await EmailDeliveryLog.findOne({ deliveryKey, recipientEmail });
    if (!existingLog) {
      try {
        existingLog = await EmailDeliveryLog.create({
          batchId,
          deliveryKey,
          round,
          roundResult: res._id,
          team: team._id,
          recipientId: team.leader._id,
          recipientRole: 'student',
          recipientEmail,
          templateType,
          subject,
          status: 'pending',
          authorizedBy: adminId,
        });
      } catch (err) {
        if (err.code === 11000) {
          existingLog = await EmailDeliveryLog.findOne({ deliveryKey, recipientEmail });
        } else {
          console.error(`[EMAIL_SERVICE] Failed to create email log:`, err.message);
        }
      }
    }

    if (existingLog && existingLog.status !== 'sent') {
      eligibleJobIds.push(existingLog._id);
    }
  }

  // 3. Dispatch jobs sequentially or in small concurrency batches
  for (const jobId of eligibleJobIds) {
    await processEmailJobWithLease(jobId, 'pending_or_stale');
  }

  // 4. Update RoundResult emailDeliverySummary
  const summary = await updateRoundDeliverySummary(round);

  return { success: true, count: eligibleJobIds.length, summary };
}

/**
 * Explicitly dispatch emails for a round previously published with sendEmails: false.
 * Creates pending jobs with authorizedBy = adminId and sends them.
 *
 * @param {Object} options - { round, adminId }
 */
async function dispatchExplicitRoundEmails({ round, adminId }) {
  return dispatchRoundEmails({ round, sendEmails: true, adminId });
}

/**
 * Retry all failed emails for a round.
 * Excludes sent jobs permanently.
 *
 * @param {Object} options - { round, adminId }
 */
async function retryFailedRoundEmails({ round, adminId = null }) {
  const failedLogs = await EmailDeliveryLog.find({
    round,
    status: { $in: ['failed'] },
  });

  const retriedJobIds = [];

  for (const log of failedLogs) {
    if (adminId) {
      await EmailDeliveryLog.updateOne({ _id: log._id }, { $set: { authorizedBy: adminId } });
    }
    const result = await processEmailJobWithLease(log._id, 'failed_only');
    if (result.delivered || result.leaseLost || result.error) {
      retriedJobIds.push(log._id);
    }
  }

  const summary = await updateRoundDeliverySummary(round);
  return { success: true, retriedCount: retriedJobIds.length, summary };
}

/**
 * Sweeper: scans and recovers pending jobs and expired sending jobs across all rounds.
 * Strictly does NOT touch 'failed' or 'sent' jobs.
 */
async function runSweeper() {
  if (isSweeping || isShuttingDown) return;
  isSweeping = true;

  try {
    const now = new Date();
    const recoverableJobs = await EmailDeliveryLog.find({
      $or: [
        { status: 'pending' },
        { status: 'sending', leaseExpiresAt: { $lt: now } },
      ],
    }).limit(50);

    const affectedRounds = new Set();

    for (const job of recoverableJobs) {
      if (job.round) affectedRounds.add(job.round);
      await processEmailJobWithLease(job._id, 'pending_or_stale');
    }

    for (const round of affectedRounds) {
      await updateRoundDeliverySummary(round);
    }
  } catch (sweeperErr) {
    console.error('[EMAIL_SWEEPER] Error during recovery cycle:', sweeperErr.message);
  } finally {
    isSweeping = false;
  }
}

/**
 * Start the background sweeper and perform an immediate crash-recovery sweep.
 */
function start() {
  if (sweeperIntervalId) return;
  isShuttingDown = false;
  console.log('[EMAIL_SERVICE] Starting background email recovery sweeper...');

  // Immediate recovery sweep after startup
  runSweeper().catch((err) => console.error('[EMAIL_SERVICE] Initial sweeper run failed:', err.message));

  // Periodic sweeper interval
  sweeperIntervalId = setInterval(runSweeper, SWEEPER_INTERVAL_MS);
}

/**
 * Gracefully stop the background sweeper.
 */
function stop() {
  isShuttingDown = true;
  if (sweeperIntervalId) {
    clearInterval(sweeperIntervalId);
    sweeperIntervalId = null;
    console.log('[EMAIL_SERVICE] Email recovery sweeper stopped.');
  }
}

/**
 * Dispatch shortlisting/evaluation emails directly to team leaders upon status finalization.
 * Supports duplicate prevention: if an email for this round, team, and outcome was already sent, it will NOT re-send.
 * Ensures failures do not disrupt the caller.
 *
 * @param {Object} options
 * @param {Array<{ teamId: string, action: string }>} options.evaluations
 * @param {string} options.round - e.g. 'Round 1' or 'Round 2'
 * @param {string|mongoose.Types.ObjectId} [options.adminId]
 * @returns {Promise<{ dispatchedCount: number, failedCount: number, skippedCount: number, errors: Array }>}
 */
async function dispatchEvaluationEmails({ evaluations, round = 'Round 1', adminId = null }) {
  if (!Array.isArray(evaluations) || evaluations.length === 0) {
    return { dispatchedCount: 0, failedCount: 0, skippedCount: 0, errors: [] };
  }

  const Team = require('../models/Team');
  const Notification = require('../models/Notification');
  const mongoose = require('mongoose');
  const settings = (await HackathonSettings.findOne({ key: 'default' })) || {};
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';

  let dispatchedCount = 0;
  let failedCount = 0;
  let skippedCount = 0;
  const errors = [];

  const roundSlug = round.replace(/\s+/g, '-').toLowerCase();
  const batchId = `evaluation-${roundSlug}`;

  for (const item of evaluations) {
    const { teamId, action } = item;
    try {
      const team = await Team.findOne({
        $or: [
          { teamId: (teamId || '').trim().toUpperCase() },
          { _id: mongoose.isValidObjectId(teamId) ? teamId : null },
        ],
      }).populate('leader', 'fullName name email mobile');

      if (!team || !team.leader || !team.leader.email) {
        skippedCount++;
        continue;
      }

      const isSelected = ['shortlist', 'advance', 'finalist'].includes(action);
      const templateType = isSelected ? 'selection' : 'rejection';
      const recipientEmail = team.leader.email.trim().toLowerCase();
      const studentName = team.leader.fullName || team.leader.name || 'Team Leader';

      // 1. Create or update in-app notification in student portal
      try {
        let notifTitle = `${round} Result Update`;
        let notifMessage = `Thank you for your participation in ${round}. After evaluation, your team was not selected to advance to the next round.`;

        if (isSelected) {
          if (round === 'Round 1') {
            notifTitle = 'Round 1 Result: Shortlisted for Round 2';
            notifMessage = 'Congratulations! Your team has been shortlisted for Round 2. Your team is now eligible to participate in the next stage of INNOVATHON 2026.';
          } else if (round === 'Round 2') {
            notifTitle = 'Round 2 Result: Shortlisted for Round 3';
            notifMessage = 'Congratulations! Your team has been shortlisted for Round 3 of INNOVATHON 2026.';
          } else {
            notifTitle = 'Grand Finale Selection';
            notifMessage = 'Congratulations! Your team has been selected for the Grand Finale of INNOVATHON 2026.';
          }
        }

        await Notification.findOneAndUpdate(
          {
            recipientTeam: team._id,
            title: notifTitle,
            'metadata.round': round,
          },
          {
            scope: 'team',
            recipientTeam: team._id,
            recipientUser: team.leader._id,
            category: 'round_result',
            title: notifTitle,
            message: notifMessage,
            metadata: { round, outcome: isSelected ? 'shortlisted' : 'not_selected', action },
          },
          { upsert: true, returnDocument: 'after' }
        );
      } catch (notifErr) {
        console.error(`[NOTIFICATION_CREATE] Non-fatal notification error for team ${teamId}:`, notifErr.message);
      }

      // Duplicate prevention key: per batch + team + outcome template
      const deliveryKey = `${batchId}:${team._id}:${recipientEmail}:${templateType}`;

      // Check if already successfully sent
      const existingSent = await EmailDeliveryLog.findOne({
        deliveryKey,
        recipientEmail,
        status: 'sent',
      });
      if (existingSent) {
        skippedCount++;
        continue;
      }

      let emailLog = await EmailDeliveryLog.findOne({ deliveryKey, recipientEmail });
      const computedSubject = isSelected
        ? round === 'Round 1'
          ? 'INNOVATHON 2026 — Congratulations! Your Team Has Been Shortlisted for Round 2'
          : round === 'Round 2'
          ? 'INNOVATHON 2026 — Congratulations! Your Team Has Been Shortlisted for Round 3'
          : 'INNOVATHON 2026 — Congratulations! Your Team Has Been Selected for the Grand Finale'
        : `INNOVATHON 2026 — ${round} Result Update & Appreciation`;

      if (!emailLog) {
        try {
          emailLog = await EmailDeliveryLog.create({
            batchId,
            deliveryKey,
            round,
            team: team._id,
            recipientId: team.leader._id,
            recipientRole: 'student',
            recipientEmail,
            templateType,
            subject: computedSubject,
            status: 'pending',
            authorizedBy: adminId,
          });
        } catch (dbErr) {
          if (dbErr.code === 11000) {
            emailLog = await EmailDeliveryLog.findOne({ deliveryKey, recipientEmail });
          } else {
            throw dbErr;
          }
        }
      }

      if (emailLog && emailLog.status === 'sent') {
        skippedCount++;
        continue;
      }

      // Generate HTML & Plain text using branded templates
      let htmlContent = '';
      let textContent = '';
      const subject = computedSubject;

      if (isSelected) {
        htmlContent = getRoundResultSelectionTemplate({
          studentName,
          teamName: team.teamName || 'Innovators',
          teamId: team.teamId || 'TEAM',
          domain: team.domain || '',
          round,
          round2Fee: settings.round2Fee,
          round3Fee: settings.round3Fee,
          round3Venue: settings.round3Venue,
          frontendUrl,
        });
        textContent = getRoundResultSelectionText({
          studentName,
          teamName: team.teamName || 'Innovators',
          teamId: team.teamId || 'TEAM',
          round,
          round2Fee: settings.round2Fee,
          round3Fee: settings.round3Fee,
        });
      } else {
        htmlContent = getRoundResultRejectionTemplate({
          studentName,
          teamName: team.teamName || 'Innovators',
          teamId: team.teamId || 'TEAM',
          domain: team.domain || '',
          round,
        });
        textContent = getRoundResultRejectionText({
          studentName,
          teamName: team.teamName || 'Innovators',
          teamId: team.teamId || 'TEAM',
          round,
        });
      }

      // Update log to sending
      await EmailDeliveryLog.updateOne(
        { _id: emailLog._id },
        {
          $set: {
            status: 'sending',
            lastAttemptAt: new Date(),
          },
          $inc: { attempts: 1 },
        }
      );

      const mailRes = await mailer.sendMail({
        to: recipientEmail,
        subject,
        html: htmlContent,
        text: textContent,
      });

      if (mailRes.success) {
        await EmailDeliveryLog.updateOne(
          { _id: emailLog._id },
          {
            $set: {
              status: 'sent',
              sentAt: new Date(),
              messageId: mailRes.messageId,
              errorMessage: null,
            },
          }
        );
        dispatchedCount++;
      } else {
        await EmailDeliveryLog.updateOne(
          { _id: emailLog._id },
          {
            $set: {
              status: 'failed',
              errorMessage: mailRes.error || 'SMTP delivery failure',
            },
          }
        );
        failedCount++;
        errors.push({ teamId: team.teamId, error: mailRes.error });
      }
    } catch (err) {
      failedCount++;
      errors.push({ teamId, error: err.message });
      console.error(`[EVALUATION_EMAIL] Error dispatching to team ${teamId}:`, err.message);
    }
  }

  return { dispatchedCount, failedCount, skippedCount, errors };
}

module.exports = {
  processEmailJobWithLease,
  dispatchRoundEmails,
  dispatchExplicitRoundEmails,
  dispatchEvaluationEmails,
  retryFailedRoundEmails,
  updateRoundDeliverySummary,
  runSweeper,
  start,
  stop,
};
