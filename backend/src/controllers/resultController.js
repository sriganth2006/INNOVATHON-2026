/**
 * resultController.js — Controller for Results Publication and Email Notifications.
 * Handles public results, student/mentor views, notifications, and administrative publish workflows.
 * Zero SMTP calls inside MongoDB transactions.
 */

'use strict';

const mongoose = require('mongoose');
const RoundResult = require('../models/RoundResult');
const Team = require('../models/Team');
const Mentor = require('../models/Mentor');
const Notification = require('../models/Notification');
const EmailDeliveryLog = require('../models/EmailDeliveryLog');
const HackathonSettings = require('../models/HackathonSettings');
const emailService = require('../services/emailService');
const { runInTransaction } = require('../utils/transactionHelper');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

/**
 * Normalize round parameter to standardized string: 'Round 1', 'Round 2', 'Round 3'
 * @param {string} roundParam
 * @returns {string}
 */
function normalizeRoundName(roundParam) {
  if (!roundParam) return 'Round 1';
  const clean = roundParam.toString().trim();
  if (/^round\s*1$/i.test(clean)) return 'Round 1';
  if (/^round\s*2$/i.test(clean)) return 'Round 2';
  if (/^round\s*3$/i.test(clean)) return 'Round 3';
  if (/^final$/i.test(clean)) return 'Round 3';
  return clean;
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. PUBLIC RESULTS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/results
 * Public results endpoint.
 * Returns results only if the requested round is officially published in HackathonSettings.
 */
const getPublicResults = asyncHandler(async (req, res) => {
  const round = normalizeRoundName(req.query.round || 'Round 1');
  const settings = (await HackathonSettings.findOne({ key: 'default' })) || {};
  const publishedRounds = settings.publishedRounds || [];

  if (!publishedRounds.includes(round)) {
    return sendSuccess(res, 'Results for this round have not been published yet.', {
      round,
      published: false,
      results: [],
    });
  }

  const results = await RoundResult.find({ round, published: true })
    .populate({
      path: 'team',
      select: 'teamId teamName college domain mentor mentorName',
      populate: {
        path: 'mentor',
        select: 'name fullName',
      },
    })
    .sort({ award: -1, status: 1, createdAt: 1 });

  const sanitized = results
    .filter((r) => r.team)
    .map((r) => ({
      _id: r._id,
      teamId: r.team.teamId,
      teamName: r.team.teamName,
      college: r.team.college || '—',
      domain: r.team.domain || 'General',
      mentorName: r.team.mentorName || (r.team.mentor ? (r.team.mentor.fullName || r.team.mentor.name) : '—'),
      status: r.status,
      award: r.award || null,
      publishedAt: r.publishedAt,
    }));

  return sendSuccess(res, `${round} results retrieved successfully.`, {
    round,
    published: true,
    count: sanitized.length,
    results: sanitized,
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. PARTICIPANT RESULTS & DASHBOARD
// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/results/my-team
 * Student team result view across all rounds.
 * Unpublished rounds display as 'Under Review'.
 */
const getMyTeamResults = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  // Find the team where this user is leader or a member
  const team = await Team.findOne({
    $or: [{ leader: userId }, { members: userId }],
  }).populate('mentor', 'name');

  if (!team) {
    return sendSuccess(res, 'User is not part of any team.', {
      hasTeam: false,
      results: [],
    });
  }

  const settings = (await HackathonSettings.findOne({ key: 'default' })) || {};
  const publishedRounds = settings.publishedRounds || [];

  const allRoundResults = await RoundResult.find({ team: team._id });
  const resultMap = new Map();
  allRoundResults.forEach((r) => resultMap.set(r.round, r));

  const standardRounds = ['Round 1', 'Round 2', 'Round 3'];
  const results = standardRounds.map((roundName) => {
    const isPublished = publishedRounds.includes(roundName);
    const existingResult = resultMap.get(roundName);

    if (!isPublished) {
      return {
        round: roundName,
        status: 'Under Review',
        published: false,
        award: null,
      };
    }

    const status = existingResult ? existingResult.status : 'Pending';
    const award = existingResult ? existingResult.award : null;
    const isSelected = ['Selected', 'Qualified for Next Round', 'Finalist'].includes(status);

    let nextSteps = null;
    if (isSelected && roundName === 'Round 1') {
      nextSteps = {
        action: team.paymentStatus === 'Verified' ? 'round2_submission' : 'round2_payment',
        fee: settings.round2Fee || 1500,
        paymentRequired: team.paymentStatus !== 'Verified',
      };
    } else if (isSelected && (roundName === 'Round 2' || roundName === 'Round 3')) {
      nextSteps = {
        action: 'finale_venue',
        venue: settings.round3Venue,
        paymentRequired: false,
      };
    }

    return {
      round: roundName,
      status,
      award,
      published: true,
      publishedAt: existingResult?.publishedAt || null,
      nextSteps,
    };
  });

  return sendSuccess(res, 'Team results retrieved successfully.', {
    hasTeam: true,
    team: {
      _id: team._id,
      teamId: team.teamId,
      teamName: team.teamName,
      domain: team.domain,
      status: team.status,
      currentRound: team.currentRound,
    },
    results,
  });
});

/**
 * GET /api/results/mentor-assigned
 * Mentor results view for assigned teams.
 */
const getMentorAssignedResults = asyncHandler(async (req, res) => {
  const mentorDoc = await Mentor.findOne({ user: req.user._id });
  if (!mentorDoc) {
    throw new AppError('Mentor profile not found.', 404);
  }

  const assignedTeams = await Team.find({ mentor: mentorDoc._id });
  const teamIds = assignedTeams.map((t) => t._id);

  const settings = (await HackathonSettings.findOne({ key: 'default' })) || {};
  const publishedRounds = settings.publishedRounds || [];

  const roundResults = await RoundResult.find({
    team: { $in: teamIds },
    round: { $in: publishedRounds },
    published: true,
  }).populate('team', 'teamId teamName domain college');

  return sendSuccess(res, 'Assigned team results retrieved successfully.', {
    teamsCount: assignedTeams.length,
    results: roundResults,
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. IN-APP NOTIFICATIONS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/results/notifications
 * In-app notifications for the logged-in user.
 */
const getNotifications = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const team = await Team.findOne({
    $or: [{ leader: userId }, { members: userId }],
  }).select('_id');

  const query = {
    $or: [
      { scope: 'student', recipientUser: userId },
      ...(team ? [{ scope: 'team', recipientTeam: team._id }] : []),
    ],
  };

  const notifications = await Notification.find(query).sort({ createdAt: -1 }).limit(50);

  const mapped = notifications.map((n) => ({
    _id: n._id,
    title: n.title,
    message: n.message,
    category: n.category,
    metadata: n.metadata,
    createdAt: n.createdAt,
    isRead: Array.isArray(n.readBy) && n.readBy.some((id) => id.toString() === userId.toString()),
  }));

  const unreadCount = mapped.filter((n) => !n.isRead).length;

  return sendSuccess(res, 'Notifications retrieved successfully.', {
    unreadCount,
    notifications: mapped,
  });
});

/**
 * PATCH /api/results/notifications/:id/read
 * Mark a single notification as read by current user.
 */
const markNotificationRead = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const notificationId = req.params.id;

  const updated = await Notification.findByIdAndUpdate(
    notificationId,
    { $addToSet: { readBy: userId } },
    { new: true }
  );

  if (!updated) {
    throw new AppError('Notification not found.', 404);
  }

  return sendSuccess(res, 'Notification marked as read.', { id: notificationId });
});

/**
 * PATCH /api/results/notifications/read-all
 * Mark all notifications as read for current user.
 */
const markAllNotificationsRead = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const team = await Team.findOne({
    $or: [{ leader: userId }, { members: userId }],
  }).select('_id');

  const query = {
    $or: [
      { scope: 'student', recipientUser: userId },
      ...(team ? [{ scope: 'team', recipientTeam: team._id }] : []),
    ],
  };

  await Notification.updateMany(query, { $addToSet: { readBy: userId } });

  return sendSuccess(res, 'All notifications marked as read.');
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. ADMIN RESULTS PREVIEW & PUBLICATION WORKFLOWS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/admin/rounds/:round/results-preview
 * Pre-flight preview before publication.
 */
const getAdminResultsPreview = asyncHandler(async (req, res) => {
  const round = normalizeRoundName(req.params.round);

  const settings = (await HackathonSettings.findOne({ key: 'default' })) || {};
  const isAlreadyPublished = (settings.publishedRounds || []).includes(round);

  const results = await RoundResult.find({ round }).populate({
    path: 'team',
    populate: { path: 'leader', select: 'email' },
  });

  const totalTeams = results.length;
  let selectedCount = 0;
  let rejectedCount = 0;
  let pendingCount = 0;
  let finalistCount = 0;
  let awardsCount = 0;

  const expectedRecipients = new Set();

  for (const r of results) {
    if (['Selected', 'Qualified for Next Round'].includes(r.status)) {
      selectedCount++;
    } else if (r.status === 'Finalist') {
      selectedCount++;
      finalistCount++;
    } else if (r.status === 'Not Selected') {
      rejectedCount++;
    } else {
      pendingCount++;
    }

    if (r.award) {
      awardsCount++;
    }

    if (r.team?.leader?.email) {
      expectedRecipients.add(r.team.leader.email.toLowerCase().trim());
    }
  }

  const logs = await EmailDeliveryLog.find({ round });
  const deliverySummary = {
    total: logs.length,
    sent: logs.filter((l) => l.status === 'sent').length,
    failed: logs.filter((l) => l.status === 'failed').length,
    sending: logs.filter((l) => l.status === 'sending').length,
    pending: logs.filter((l) => l.status === 'pending').length,
  };

  return sendSuccess(res, 'Results preview generated successfully.', {
    round,
    isAlreadyPublished,
    totalTeams,
    selectedCount,
    rejectedCount,
    pendingCount,
    finalistCount,
    awardsCount,
    expectedRecipientCount: expectedRecipients.size,
    emailDeliverySummary: deliverySummary,
  });
});

/**
 * POST /api/admin/rounds/:round/publish
 * Two-phase publish:
 * Phase 1: MongoDB Transaction updates RoundResult.published, HackathonSettings, and team Notifications.
 * Phase 2: Post-commit asynchronous email dispatch. Zero SMTP inside transaction.
 */
const publishRoundResults = asyncHandler(async (req, res) => {
  const round = normalizeRoundName(req.params.round);
  const sendEmails = req.body.sendEmails !== false;
  const adminId = req.user._id;

  // Maximum 3 transaction retries for transient conflicts or 11000 races
  let maxRetries = 3;
  let transactionCommitted = false;

  while (maxRetries > 0 && !transactionCommitted) {
    try {
      await runInTransaction(async (session) => {
        const now = new Date();

        // 1. Mark all RoundResults for this round as published
        await RoundResult.updateMany(
          { round },
          {
            $set: {
              published: true,
              publishedAt: now,
              confirmedBy: adminId,
            },
          },
          { session }
        );

        // 2. Add round to publishedRounds in HackathonSettings
        await HackathonSettings.updateOne(
          { key: 'default' },
          { $addToSet: { publishedRounds: round } },
          { session }
        );

        // 3. Atomically upsert in-app notifications for each team result using $setOnInsert (preserves readBy history)
        const teamResults = await RoundResult.find({ round }).populate('team').session(session);

        for (const tr of teamResults) {
          if (!tr.team) continue;

          const isSelected = ['Selected', 'Qualified for Next Round', 'Finalist'].includes(tr.status);
          const notificationTitle = isSelected
            ? `${round} Results: Team Selected!`
            : `${round} Results Announced`;

          const notificationMsg = isSelected
            ? `Congratulations! Team ${tr.team.teamName} has been selected in ${round}. Please view your student dashboard for next steps.`
            : `Results for ${round} have been announced. Team ${tr.team.teamName} was not selected. Thank you for your participation.`;

          await Notification.updateOne(
            {
              recipientTeam: tr.team._id,
              category: 'round_result',
              'metadata.round': round,
            },
            {
              $setOnInsert: {
                scope: 'team',
                recipientTeam: tr.team._id,
                category: 'round_result',
                title: notificationTitle,
                message: notificationMsg,
                metadata: {
                  round,
                  status: tr.status,
                  award: tr.award || null,
                },
                readBy: [],
              },
            },
            { upsert: true, session }
          );
        }

        // 4. If sendEmails === false, explicitly set summary status to 'not_sent' inside transaction
        if (!sendEmails) {
          await RoundResult.updateMany(
            { round },
            {
              $set: {
                emailDeliverySummary: {
                  total: 0,
                  sent: 0,
                  failed: 0,
                  status: 'not_sent',
                  lastAttemptAt: now,
                },
              },
            },
            { session }
          );
        }
      });

      transactionCommitted = true;
    } catch (err) {
      maxRetries--;
      if (maxRetries === 0) {
        throw err;
      }
      // Wait 100ms before retrying transaction
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  // Phase 2: Post-commit asynchronous dispatch (Zero SMTP inside MongoDB transaction)
  if (sendEmails) {
    emailService
      .dispatchRoundEmails({ round, sendEmails: true, adminId })
      .catch((err) => console.error(`[EMAIL_DISPATCH] Post-publish dispatch failed for ${round}:`, err.message));
  }

  return sendSuccess(res, `${round} results published successfully.`, {
    round,
    published: true,
    sendEmails,
  });
});

/**
 * POST /api/admin/rounds/:round/unpublish
 * Immediately hides round results from public view.
 * Completely preserves EmailDeliveryLog audit history and notifications.
 */
const unpublishRoundResults = asyncHandler(async (req, res) => {
  const round = normalizeRoundName(req.params.round);

  await runInTransaction(async (session) => {
    // 1. Mark RoundResults as unpublished
    await RoundResult.updateMany(
      { round },
      { $set: { published: false } },
      { session }
    );

    // 2. Remove round from publishedRounds in HackathonSettings
    await HackathonSettings.updateOne(
      { key: 'default' },
      { $pull: { publishedRounds: round } },
      { session }
    );
  });

  return sendSuccess(res, `${round} results unpublished successfully.`, {
    round,
    published: false,
  });
});

/**
 * GET /api/admin/rounds/:round/email-logs
 * Paginated email delivery logs for a given round.
 */
const getRoundEmailLogs = asyncHandler(async (req, res) => {
  const round = normalizeRoundName(req.params.round);
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;
  const statusFilter = req.query.status;

  const query = { round };
  if (statusFilter && ['pending', 'sending', 'sent', 'failed'].includes(statusFilter)) {
    query.status = statusFilter;
  }

  const total = await EmailDeliveryLog.countDocuments(query);
  const logs = await EmailDeliveryLog.find(query)
    .populate('team', 'teamId teamName')
    .populate('authorizedBy', 'name email')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  return sendSuccess(res, 'Email delivery logs retrieved.', {
    round,
    total,
    page,
    pages: Math.ceil(total / limit) || 1,
    logs,
  });
});

/**
 * POST /api/admin/rounds/:round/retry-failed-emails
 * Retry delivery for all failed emails for this round.
 * Sent jobs are permanently excluded.
 */
const retryRoundFailedEmails = asyncHandler(async (req, res) => {
  const round = normalizeRoundName(req.params.round);
  const adminId = req.user._id;

  const result = await emailService.retryFailedRoundEmails({ round, adminId });

  return sendSuccess(res, 'Retry initiated for failed emails.', {
    round,
    retriedCount: result.retriedCount,
    summary: result.summary,
  });
});

/**
 * POST /api/admin/rounds/:round/dispatch-emails
 * Explicit email dispatch for rounds originally published with sendEmails: false.
 */
const dispatchRoundEmailsExplicit = asyncHandler(async (req, res) => {
  const round = normalizeRoundName(req.params.round);
  const adminId = req.user._id;

  const result = await emailService.dispatchExplicitRoundEmails({ round, adminId });

  return sendSuccess(res, `Explicit email dispatch completed for ${round}.`, {
    round,
    dispatchedCount: result.count,
    summary: result.summary,
  });
});

module.exports = {
  normalizeRoundName,
  getPublicResults,
  getMyTeamResults,
  getMentorAssignedResults,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getAdminResultsPreview,
  publishRoundResults,
  unpublishRoundResults,
  getRoundEmailLogs,
  retryRoundFailedEmails,
  dispatchRoundEmailsExplicit,
};
