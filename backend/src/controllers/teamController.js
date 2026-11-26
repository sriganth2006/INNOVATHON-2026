/**
 * teamController.js — Controller managing the complete Team lifecycle:
 * Team creation, dynamic size validation, public lookup, join requests,
 * transactional atomic acceptance, cancellations, member removals, and domain updates.
 */

'use strict';

const crypto = require('crypto');
const Team = require('../models/Team');
const User = require('../models/User');
const Mentor = require('../models/Mentor');
const JoinRequest = require('../models/JoinRequest');
const HackathonSettings = require('../models/HackathonSettings');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { generateTeamId } = require('../utils/idGenerator');
const { runInTransaction } = require('../utils/transactionHelper');

/**
 * Helper to check if team membership is locked based on Round 1 submission opening date.
 * Reuses HackathonSettings.eventSchedule.round1StartDate in Asia/Kolkata timezone.
 */
function isTeamMembershipLocked(settings) {
  const startDate = settings?.eventSchedule?.round1StartDate;
  if (!startDate) return false;
  const startTime = new Date(startDate).getTime();
  if (isNaN(startTime)) return false;
  return Date.now() >= startTime;
}

/**
 * @desc    Create a new team (caller becomes Team Leader)
 * @route   POST /api/teams
 * @access  Auth (Student)
 */
const createTeam = asyncHandler(async (req, res) => {
  const {
    teamName,
    domain,
    mentorName,
    mentorEmail,
    mentorPhone,
    mentorDepartment,
    mentorCollege,
    members = [],
    mentorId,
  } = req.body;
  const user = req.user;

  // 1. Authoritative membership check
  if (user.team) {
    return sendError(
      res,
      'You already belong to a team. Students cannot create or join multiple teams.',
      null,
      400
    );
  }

  // 2. Email verification check
  if (!user.isVerified) {
    return sendError(
      res,
      'Please verify your email via OTP before creating a team.',
      null,
      403
    );
  }

  // 3. Normalized team name uniqueness check
  const normalizedName = teamName.trim().toLowerCase();
  const existingTeam = await Team.findOne({ teamNameNormalized: normalizedName });
  if (existingTeam) {
    return sendError(
      res,
      'A team with this name already exists. Please choose a different name.',
      null,
      409
    );
  }

  // 4. Domain validation against HackathonSettings
  const settings = await HackathonSettings.findOne({ key: 'default' });
  const validDomains = settings?.domains?.map((d) => d.name) || [];
  if (validDomains.length > 0 && !validDomains.includes(domain.trim())) {
    return sendError(
      res,
      `Invalid domain. Must be one of: ${validDomains.join(', ')}`,
      null,
      400
    );
  }

  // 5. Team size limit validation (Maximum 4 students: 1 Leader + up to 3 Members)
  const maxTeamLimit = Math.min(settings?.teamSize?.max || 4, 4);
  const totalTeamSize = 1 + (Array.isArray(members) ? members.length : 0);
  if (totalTeamSize > maxTeamLimit) {
    return sendError(
      res,
      `Team exceeds maximum allowed size of ${maxTeamLimit} members (1 Leader + up to ${maxTeamLimit - 1} Members).`,
      null,
      400
    );
  }

  // 6. Mentor details (direct team-associated fields, optional)
  const finalMentorName = (mentorName || '').trim();
  const finalMentorEmail = (mentorEmail || '').trim().toLowerCase();
  const finalMentorPhone = (mentorPhone || '').trim();
  const finalMentorDepartment = (mentorDepartment || '').trim();
  const finalMentorCollege = (mentorCollege || user.college || '').trim();

  // Sanitize team members array
  const formattedTeamMembers = Array.isArray(members)
    ? members.map((m) => ({
        fullName: (m.fullName || '').trim(),
        email: (m.email || '').trim().toLowerCase(),
        phone: (m.phone || m.mobile || '').trim(),
        department: (m.department || '').trim(),
        college: (m.college || user.college || '').trim(),
        year: m.year ? parseInt(m.year, 10) : undefined,
      }))
    : [];

  // 7. Generate sequential Team ID & 8-character invite code
  const teamId = await generateTeamId();
  const inviteCode = crypto.randomBytes(4).toString('hex').toUpperCase();

  // 8. Transactional team creation & User.team assignment
  const newTeam = await runInTransaction(async (session) => {
    const [createdTeam] = await Team.create(
      [
        {
          teamId,
          teamName: teamName.trim(),
          teamNameNormalized: normalizedName,
          inviteCode,
          leader: user._id,
          members: [user._id],
          teamMembers: formattedTeamMembers,
          mentorName: finalMentorName,
          mentorEmail: finalMentorEmail,
          mentorPhone: finalMentorPhone,
          mentorDepartment: finalMentorDepartment,
          mentorCollege: finalMentorCollege,
          domain: domain.trim(),
          college: user.college || '',
          currentRound: 1,
          status: 'Pending',
        },
      ],
      { session }
    );

    // Atomically set User.team
    await User.findByIdAndUpdate(user._id, { team: createdTeam._id }, { session });

    // Cancel any outgoing join requests
    await JoinRequest.updateMany(
      { student: user._id, status: 'Pending' },
      { status: 'Cancelled' },
      { session }
    );

    return createdTeam;
  });

  const populatedTeam = await Team.findById(newTeam._id)
    .populate('leader', 'fullName email mobile college department year')
    .populate('members', 'fullName email mobile college department year')
    .populate('mentor', 'mentorId fullName email department designation organization');

  return sendSuccess(res, 'Team created successfully. You are the Team Leader.', {
    team: populatedTeam,
  }, 201);
});

/**
 * @desc    Get current student's team details, roster, or outgoing requests
 * @route   GET /api/teams/my-team
 * @access  Auth (Student)
 */
const getMyTeam = asyncHandler(async (req, res) => {
  const student = await User.findById(req.user._id);

  // If student has no team, return outgoing pending requests
  if (!student.team) {
    const outgoingRequests = await JoinRequest.find({ student: student._id })
      .populate('team', 'teamId teamName domain college status isLocked')
      .sort({ createdAt: -1 });

    return sendSuccess(res, 'Student is not in a team.', {
      hasTeam: false,
      team: null,
      isLeader: false,
      outgoingRequests,
    });
  }

  // Fetch populated team
  const team = await Team.findById(student.team)
    .populate('leader', 'fullName email mobile college department year')
    .populate('members', 'fullName email mobile college department year')
    .populate('mentor', 'mentorId fullName email department designation organization');

  if (!team) {
    // Stale reference safeguard: reset User.team to null if team document is missing
    student.team = null;
    await student.save();
    return sendSuccess(res, 'No team found. Session reference cleaned.', {
      hasTeam: false,
      team: null,
      isLeader: false,
      outgoingRequests: [],
    });
  }

  const isLeader = team.leader?._id.toString() === student._id.toString();

  let joinRequests = [];
  if (isLeader) {
    joinRequests = await JoinRequest.find({ team: team._id, status: 'Pending' })
      .populate('student', 'fullName email mobile college department year')
      .sort({ createdAt: -1 });
  }

  // Fetch settings for dynamic size limits
  const settings = await HackathonSettings.findOne({ key: 'default' });
  const isMembershipLocked = isTeamMembershipLocked(settings);
  const teamSize = {
    min: settings?.teamSize?.min || 3,
    max: Math.min(settings?.teamSize?.max || 4, 4),
  };

  let userMembersCount = 1;
  if (Array.isArray(team.members) && team.members.length > 0) {
    const leaderIdStr = team.leader ? (team.leader._id || team.leader).toString() : '';
    const distinct = new Set(team.members.map((m) => ((m && m._id) || m).toString()).filter(Boolean));
    if (leaderIdStr) distinct.add(leaderIdStr);
    userMembersCount = distinct.size;
  }
  const embeddedCount = team.teamMembers?.length || 0;
  const totalMemberCount = Math.max(userMembersCount, 1 + embeddedCount);
  const isReady = totalMemberCount >= teamSize.min;

  return sendSuccess(res, 'Team details retrieved.', {
    hasTeam: true,
    isLeader,
    team: {
      ...team.toObject(),
      totalMemberCount,
      isReady,
      isMembershipLocked,
      isLocked: isMembershipLocked || team.isLocked,
    },
    isReady,
    teamSize,
    joinRequests,
    isMembershipLocked,
    membershipLockReason: isMembershipLocked
      ? 'Team membership is locked because Round 1 submissions have started.'
      : null,
  });
});

/**
 * @desc    Public / safe lookup of a team by Team ID or Invite Code
 * @route   GET /api/teams/lookup/:code
 * @access  Public / Auth
 */
const lookupTeamByCode = asyncHandler(async (req, res) => {
  const code = (req.params.code || '').trim().toUpperCase();

  const team = await Team.findOne({
    $or: [{ teamId: code }, { inviteCode: code }],
  })
    .populate('leader', 'fullName college department')
    .populate('mentor', 'mentorId fullName department');

  if (!team) {
    return sendError(res, 'No team found with this Team ID or Invite Code.', null, 404);
  }

  const settings = await HackathonSettings.findOne({ key: 'default' });
  const isMembershipLocked = isTeamMembershipLocked(settings);
  const maxLimit = settings?.teamSize?.max || 5;

  const teamPreview = {
    teamId: team.teamId,
    teamName: team.teamName,
    domain: team.domain,
    college: team.college,
    leaderName: team.leader?.fullName,
    mentor: team.mentor ? {
      mentorId: team.mentor.mentorId,
      fullName: team.mentor.fullName,
      department: team.mentor.department,
    } : null,
    mentorName: team.mentor?.fullName,
    memberCount: team.members.length,
    maxMembers: maxLimit,
    isFull: team.members.length >= maxLimit,
    isLocked: team.isLocked || isMembershipLocked,
    isMembershipLocked,
    membershipLockReason: isMembershipLocked
      ? 'Team membership is locked because Round 1 submissions have started.'
      : null,
  };

  return sendSuccess(res, 'Team preview verified.', {
    team: teamPreview,
    ...teamPreview,
  });
});

/**
 * @desc    Submit a request to join a team
 * @route   POST /api/teams/join
 * @access  Auth (Student)
 */
const sendJoinRequest = asyncHandler(async (req, res) => {
  const code = (req.body.code || req.body.teamId || req.body.inviteCode || '').toString().trim();
  const user = req.user;

  // 1. Schedule membership lock check
  const settings = await HackathonSettings.findOne({ key: 'default' });
  if (isTeamMembershipLocked(settings)) {
    return sendError(
      res,
      'Team membership is locked because Round 1 submissions have started.',
      null,
      400
    );
  }

  // Authoritative checks
  if (user.team) {
    return sendError(res, 'You already belong to a team. Students cannot join multiple teams.', null, 400);
  }

  if (!user.isVerified) {
    return sendError(res, 'Please verify your email before requesting to join a team.', null, 403);
  }

  const trimmedCode = (code || '').trim().toUpperCase();
  const team = await Team.findOne({
    $or: [{ teamId: trimmedCode }, { inviteCode: trimmedCode }],
  });

  if (!team) {
    return sendError(res, 'Team not found with the provided Team ID or Invite Code.', null, 404);
  }

  if (team.isLocked) {
    return sendError(res, 'This team is locked for evaluation and cannot accept new members.', null, 400);
  }

  // Dynamic capacity check (Maximum 4 students: 1 Leader + up to 3 Members)
  const maxLimit = Math.min(settings?.teamSize?.max || 4, 4);
  const currentMembersCount = (team.teamMembers && team.teamMembers.length > 0)
    ? 1 + team.teamMembers.length
    : (team.members ? team.members.length : 1);
  if (currentMembersCount >= maxLimit) {
    return sendError(res, `This team has already reached its maximum capacity of ${maxLimit} members (1 Leader + up to ${maxLimit - 1} Members).`, null, 409);
  }

  // Check if already a member
  if (team.members.some((m) => m.toString() === user._id.toString())) {
    return sendError(res, 'You are already a member of this team.', null, 400);
  }

  // Check duplicate pending request
  const existingPending = await JoinRequest.findOne({
    team: team._id,
    student: user._id,
    status: 'Pending',
  });
  if (existingPending) {
    return sendError(res, 'You already have a pending join request for this team.', null, 409);
  }

  const joinRequest = await JoinRequest.create({
    team: team._id,
    student: user._id,
    status: 'Pending',
  });

  return sendSuccess(
    res,
    `Join request submitted to team "${team.teamName}". The team leader will review your request.`,
    { joinRequest, request: joinRequest },
    201
  );
});

/**
 * @desc    Cancel an outgoing join request
 * @route   DELETE /api/teams/requests/:requestId
 * @access  Auth (Student)
 */
const cancelJoinRequest = asyncHandler(async (req, res) => {
  const { requestId } = req.params;
  const user = req.user;

  const joinRequest = await JoinRequest.findById(requestId);
  if (!joinRequest) {
    return sendError(res, 'Join request not found.', null, 404);
  }

  // Only the creator can cancel their request
  if (joinRequest.student.toString() !== user._id.toString()) {
    return sendError(res, 'You are not authorized to cancel this request.', null, 403);
  }

  // Only Pending requests can be cancelled
  if (joinRequest.status !== 'Pending') {
    return sendError(res, `Cannot cancel request with status "${joinRequest.status}".`, null, 400);
  }

  joinRequest.status = 'Cancelled';
  await joinRequest.save();

  return sendSuccess(res, 'Join request cancelled successfully.');
});

/**
 * @desc    Leader responds (Accept / Reject) to a pending join request
 * @route   PATCH /api/teams/requests/:requestId
 * @access  Auth (Student Leader)
 */
const respondJoinRequest = asyncHandler(async (req, res) => {
  const { requestId } = req.params;
  const { action } = req.body;
  const user = req.user;

  if (action === 'reject') {
    const joinRequest = await JoinRequest.findById(requestId).populate('team');
    if (!joinRequest) {
      return sendError(res, 'Join request not found.', null, 404);
    }

    if (!joinRequest.team || joinRequest.team.leader.toString() !== user._id.toString()) {
      return sendError(res, 'Only the Team Leader can reject join requests.', null, 403);
    }

    if (joinRequest.status !== 'Pending') {
      return sendError(res, `This request is already ${joinRequest.status.toLowerCase()}.`, null, 400);
    }

    joinRequest.status = 'Rejected';
    joinRequest.respondedBy = user._id;
    joinRequest.respondedAt = new Date();
    await joinRequest.save();

    return sendSuccess(res, 'Join request rejected.');
  }

  if (action === 'accept') {
    // Transactional atomic acceptance enforcing dynamic capacity
    await runInTransaction(async (session) => {
      // 1. Fetch dynamic settings inside transaction & verify membership lock
      const settings = await HackathonSettings.findOne({ key: 'default' }).session(session);
      if (isTeamMembershipLocked(settings)) {
        throw new AppError('Team membership is locked because Round 1 submissions have started.', 400);
      }
      const maxLimit = Math.min(settings?.teamSize?.max || 4, 4);

      // 2. Fetch and re-validate join request
      const joinRequest = await JoinRequest.findById(requestId).session(session);
      if (!joinRequest) {
        throw new AppError('Join request not found.', 404);
      }
      if (joinRequest.status !== 'Pending') {
        throw new AppError(`This join request is already ${joinRequest.status.toLowerCase()}.`, 400);
      }

      // 3. Fetch and re-validate team & leader authority
      const team = await Team.findById(joinRequest.team).session(session);
      if (!team) {
        throw new AppError('Target team not found.', 404);
      }
      if (team.leader.toString() !== user._id.toString()) {
        throw new AppError('Only the Team Leader can accept join requests.', 403);
      }
      if (team.isLocked) {
        throw new AppError('Team is locked for evaluation and cannot accept new members.', 400);
      }

      // 4. Dynamic capacity check inside transaction (Maximum 4 students: 1 Leader + up to 3 Members)
      const currentMembersCount = (team.teamMembers && team.teamMembers.length > 0)
        ? 1 + team.teamMembers.length
        : (team.members ? team.members.length : 1);
      if (currentMembersCount >= maxLimit) {
        throw new AppError(`Team has reached maximum capacity of ${maxLimit} members (1 Leader + up to ${maxLimit - 1} Members).`, 409);
      }

      // 5. Re-validate applicant student
      const student = await User.findById(joinRequest.student).session(session);
      if (!student) {
        throw new AppError('Applicant student account not found.', 404);
      }
      if (student.team) {
        throw new AppError('Student has already joined another team.', 409);
      }

      // 6. Atomically push to Team.members & set User.team with race-condition guard
      const updatedTeam = await Team.findOneAndUpdate(
        {
          _id: team._id,
          $expr: {
            $lt: [
              {
                $cond: [
                  { $gt: [{ $size: { $ifNull: ["$teamMembers", []] } }, 0] },
                  { $add: [1, { $size: { $ifNull: ["$teamMembers", []] } }] },
                  { $size: { $ifNull: ["$members", []] } }
                ]
              },
              maxLimit
            ]
          }
        },
        { $addToSet: { members: student._id } },
        { session, new: true }
      );
      if (!updatedTeam) {
        throw new AppError(`Team has reached maximum capacity of ${maxLimit} members.`, 409);
      }

      await User.findByIdAndUpdate(
        student._id,
        { team: team._id },
        { session }
      );

      // 7. Mark this request Accepted
      joinRequest.status = 'Accepted';
      joinRequest.respondedBy = user._id;
      joinRequest.respondedAt = new Date();
      await joinRequest.save({ session });

      // 8. Automatically cancel all other pending requests for this student
      await JoinRequest.updateMany(
        { student: student._id, status: 'Pending' },
        { status: 'Cancelled' },
        { session }
      );
    });

    return sendSuccess(res, 'Join request accepted. New member added to your team.');
  }

  return sendError(res, 'Invalid action. Must be "accept" or "reject".', null, 400);
});

/**
 * @desc    Remove a member from the team (Leader only, before lock)
 * @route   DELETE /api/teams/:teamId/members/:memberId
 * @access  Auth (Student Leader)
 */
const removeMember = asyncHandler(async (req, res) => {
  const user = req.user;
  const teamId = req.params.teamId || user.team;
  const { memberId } = req.params;

  const team = await Team.findById(teamId);
  if (!team) {
    return sendError(res, 'Team not found.', null, 404);
  }

  // 1. Leader authority check
  if (team.leader.toString() !== user._id.toString()) {
    return sendError(res, 'Only the Team Leader can remove team members.', null, 403);
  }

  // 2. Leader cannot remove themselves
  if (memberId === team.leader.toString()) {
    return sendError(res, 'The Team Leader cannot be removed from the team.', null, 400);
  }

  // 3. Schedule membership lock check
  const settings = await HackathonSettings.findOne({ key: 'default' });
  if (isTeamMembershipLocked(settings)) {
    return sendError(
      res,
      'Team membership is locked because Round 1 submissions have started.',
      null,
      400
    );
  }

  // 4. Submission lock check
  if (team.isLocked) {
    return sendError(res, 'Cannot remove members after submission has been locked.', null, 400);
  }

  // 5. Verify membership (check both team.members user references and team.teamMembers embedded array)
  const isUserMember = team.members.some((m) => m.toString() === memberId);
  const embeddedIndex = (team.teamMembers || []).findIndex(
    (m) => (m._id && m._id.toString() === memberId) || m.email === memberId.toLowerCase()
  );

  if (!isUserMember && embeddedIndex === -1) {
    return sendError(res, 'Student is not a member of this team.', null, 404);
  }

  // 6. Transactional removal & reset User.team = null if user reference
  await runInTransaction(async (session) => {
    if (isUserMember) {
      await Team.findByIdAndUpdate(
        team._id,
        { $pull: { members: memberId } },
        { session }
      );

      await User.findByIdAndUpdate(
        memberId,
        { team: null },
        { session }
      );
    } else if (embeddedIndex !== -1) {
      team.teamMembers.splice(embeddedIndex, 1);
      await team.save({ session });
    }
  });

  return sendSuccess(res, 'Member removed from team successfully.');
});

/**
 * @desc    Add a member to the team (Leader only, before membership lock)
 * @route   POST /api/teams/members or POST /api/teams/:teamId/members
 * @access  Auth (Student Leader)
 */
const addMember = asyncHandler(async (req, res) => {
  const user = req.user;
  const teamId = req.params.teamId || user.team;
  const { fullName, email, phone, mobile, department, college, year } = req.body;

  if (!teamId) {
    return sendError(res, 'You do not belong to a team.', null, 400);
  }

  const team = await Team.findById(teamId);
  if (!team) {
    return sendError(res, 'Team not found.', null, 404);
  }

  // 1. Leader authority check
  if (team.leader.toString() !== user._id.toString()) {
    return sendError(res, 'Only the Team Leader can add team members.', null, 403);
  }

  // 2. Schedule membership lock check
  const settings = await HackathonSettings.findOne({ key: 'default' });
  if (isTeamMembershipLocked(settings)) {
    return sendError(
      res,
      'Team membership is locked because Round 1 submissions have started.',
      null,
      400
    );
  }

  // 3. Submission lock check
  if (team.isLocked) {
    return sendError(res, 'Cannot add members after submission has been locked.', null, 400);
  }

  // 4. Dynamic capacity check (Maximum 4 students: 1 Leader + up to 3 Members)
  const maxLimit = Math.min(settings?.teamSize?.max || 4, 4);
  const totalCount = (team.teamMembers && team.teamMembers.length > 0)
    ? 1 + team.teamMembers.length
    : (team.members ? team.members.length : 1);

  if (totalCount >= maxLimit) {
    return sendError(res, `Team has already reached its maximum capacity of ${maxLimit} members (1 Leader + up to ${maxLimit - 1} Members).`, null, 400);
  }

  const normalizedEmail = (email || '').trim().toLowerCase();
  if (!normalizedEmail) {
    return sendError(res, 'Member email is required.', null, 400);
  }

  // Check if member already exists in team
  const isAlreadyInTeam =
    (team.teamMembers && team.teamMembers.some((m) => m.email === normalizedEmail)) ||
    (team.members && team.members.some((m) => m.toString() === user._id.toString() && user.email === normalizedEmail));

  if (isAlreadyInTeam) {
    return sendError(res, 'This member is already part of the team.', null, 400);
  }

  // Check if email belongs to registered user who already has another team
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser && existingUser.team && existingUser.team.toString() !== team._id.toString()) {
    return sendError(res, 'Student is already registered with another team.', null, 400);
  }

  // Add member
  if (!team.teamMembers) team.teamMembers = [];
  team.teamMembers.push({
    fullName: (fullName || existingUser?.fullName || 'Team Member').trim(),
    email: normalizedEmail,
    phone: (phone || mobile || existingUser?.mobile || '').trim(),
    department: (department || existingUser?.department || '').trim(),
    college: (college || existingUser?.college || team.college || '').trim(),
    year: year ? parseInt(year, 10) : existingUser?.year,
  });

  if (existingUser) {
    existingUser.team = team._id;
    await existingUser.save();
    if (!team.members.some((m) => m.toString() === existingUser._id.toString())) {
      team.members.push(existingUser._id);
    }
  }

  await team.save();

  return sendSuccess(
    res,
    'Member added to team successfully.',
    {
      team,
      totalMemberCount: (team.teamMembers?.length || 0) + 1,
    },
    201
  );
});

/**
 * @desc    Update team domain (Leader only, before lock)
 * @route   PUT /api/teams/domain
 * @access  Auth (Student Leader)
 */
const updateTeamDomain = asyncHandler(async (req, res) => {
  const { domain } = req.body;
  const user = req.user;

  if (!user.team) {
    return sendError(res, 'You do not belong to a team.', null, 400);
  }

  const team = await Team.findById(user.team);
  if (!team) {
    return sendError(res, 'Team not found.', null, 404);
  }

  if (team.leader.toString() !== user._id.toString()) {
    return sendError(res, 'Only the Team Leader can update the team domain.', null, 403);
  }

  // Schedule membership lock check
  const settings = await HackathonSettings.findOne({ key: 'default' });
  if (isTeamMembershipLocked(settings)) {
    return sendError(
      res,
      'Team membership is locked because Round 1 submissions have started.',
      null,
      400
    );
  }

  if (team.isLocked) {
    return sendError(res, 'Domain cannot be changed after submission is locked.', null, 400);
  }

  const validDomains = settings?.domains?.map((d) => d.name) || [];
  if (!validDomains.includes(domain.trim())) {
    return sendError(res, `Invalid domain. Must be one of: ${validDomains.join(', ')}`, null, 400);
  }

  team.domain = domain.trim();
  await team.save();

  return sendSuccess(res, 'Team domain updated successfully.', { domain: team.domain });
});

/**
 * @desc    Update team mentor details (Team Leader only, before submission lock)
 * @route   PUT /api/teams/mentor
 * @access  Auth (Student)
 */
const updateTeamMentor = asyncHandler(async (req, res) => {
  const { mentorName, mentorEmail, mentorPhone, mentorDepartment, mentorCollege } = req.body;
  const user = req.user;

  const team = await Team.findOne({ leader: user._id });
  if (!team) {
    return sendError(res, 'Only the team leader can update mentor information.', null, 403);
  }

  const settings = await HackathonSettings.findOne({ key: 'default' });
  if (team.isLocked || isTeamMembershipLocked(settings)) {
    return sendError(
      res,
      'Team details are locked because Round 1 submissions have started.',
      null,
      400
    );
  }

  team.mentorName = (mentorName || '').trim();
  team.mentorEmail = (mentorEmail || '').trim().toLowerCase();
  team.mentorPhone = (mentorPhone || '').trim();
  team.mentorDepartment = (mentorDepartment || '').trim();
  if (mentorCollege !== undefined) team.mentorCollege = (mentorCollege || '').trim();

  await team.save();

  return sendSuccess(res, 'Team mentor details updated successfully.', { team });
});

module.exports = {
  createTeam,
  getMyTeam,
  lookupTeamByCode,
  sendJoinRequest,
  cancelJoinRequest,
  respondJoinRequest,
  removeMember,
  addMember,
  updateTeamDomain,
  updateTeamMentor,
  isTeamMembershipLocked,
};
