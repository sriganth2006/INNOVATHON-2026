/**
 * settingsController.js — Public and administrative hackathon configuration.
 */

'use strict';

const HackathonSettings = require('../models/HackathonSettings');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');

/**
 * @desc    Fetch public event settings (domains, teamSize rules, etc.)
 * @route   GET /api/settings/public
 * @access  Public
 */
const getPublicSettings = asyncHandler(async (req, res) => {
  const settings = await HackathonSettings.findOne({ key: 'default' });

  if (!settings) {
    return sendError(res, 'Hackathon settings not initialized.', null, 404);
  }

  return sendSuccess(res, 'Public settings retrieved.', {
    eventName: settings.eventName,
    tagline: settings.tagline,
    organizer: settings.organizer,
    aboutText: settings.aboutText,
    teamSize: {
      min: settings.teamSize?.min || 4,
      max: settings.teamSize?.max || 5,
    },
    domains: settings.domains || [],
    rounds: settings.rounds || [],
    importantDates: settings.importantDates || [],
  });
});

module.exports = {
  getPublicSettings,
};
