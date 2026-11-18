/**
 * TeamManagement.jsx — Full-lifecycle Student Team Management component:
 * Creation with live mentor verification, join-by-code/link, dynamic size progress bar,
 * leader applicant review, cancel outgoing request, and member removal.
 */

import React, { useState, useEffect } from 'react';
import teamService from '../../services/teamService';
import settingsService from '../../services/settingsService';
import mentorService from '../../services/mentorService';
import submissionService from '../../services/submissionService';
import Round1SubmissionModal from './Round1SubmissionModal';
import { toast } from 'react-hot-toast';
import {
  Users,
  UserPlus,
  Plus,
  Copy,
  Check,
  ShieldCheck,
  AlertCircle,
  XCircle,
  CheckCircle2,
  Trash2,
  Search,
  RefreshCw,
  Layers,
  GraduationCap,
  ExternalLink,
  ChevronRight,
  FileText,
  Download,
  Edit3,
  Clock,
  Lock,
} from 'lucide-react';

export default function TeamManagement({ onTeamStateChange }) {
  const [loading, setLoading] = useState(true);
  const [teamData, setTeamData] = useState(null); // { hasTeam, isLeader, team, teamSize, joinRequests, outgoingRequests }
  const [publicSettings, setPublicSettings] = useState(null);

  // Teamless View Tabs: 'create' | 'join'
  const [activeTab, setActiveTab] = useState('create');

  // Create Team Form State
  const [createForm, setCreateForm] = useState({
    teamName: '',
    mentorId: '',
    domain: '',
  });
  const [verifiedMentor, setVerifiedMentor] = useState(null);
  const [checkingMentor, setCheckingMentor] = useState(false);
  const [mentorError, setMentorError] = useState('');
  const [creatingTeam, setCreatingTeam] = useState(false);

  // Join Team State
  const [joinCode, setJoinCode] = useState('');
  const [previewTeam, setPreviewTeam] = useState(null);
  const [searchingTeam, setSearchingTeam] = useState(false);
  const [sendingJoin, setSendingJoin] = useState(false);

  // Copy Link State
  const [copiedLink, setCopiedLink] = useState(false);

  // Round 1 Submission State
  const [submissionData, setSubmissionData] = useState(null);
  const [showSubmissionModal, setShowSubmissionModal] = useState(false);

  const fetchTeamDetails = async () => {
    setLoading(true);
    try {
      const [teamRes, settingsRes] = await Promise.all([
        teamService.getMyTeam(),
        settingsService.getPublicSettings(),
      ]);

      if (teamRes.success) {
        setTeamData(teamRes.data);
        if (onTeamStateChange) {
          onTeamStateChange(teamRes.data.hasTeam);
        }

        // If team exists, also load submission status
        if (teamRes.data?.hasTeam) {
          try {
            const subRes = await submissionService.getMyTeamSubmission();
            if (subRes.success) {
              setSubmissionData(subRes.data);
            }
          } catch {
            // Non-blocking
          }
        }
      }
      if (settingsRes.success) {
        setPublicSettings(settingsRes.data);
        if (settingsRes.data?.domains?.length > 0 && !createForm.domain) {
          setCreateForm((prev) => ({ ...prev, domain: settingsRes.data.domains[0].name }));
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load team data');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadDocument = async (subId, filename) => {
    try {
      toast.loading('Downloading document...', { id: 'download' });
      const response = await submissionService.downloadDocument(subId);
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename || 'concept.pdf');
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success('Document downloaded', { id: 'download' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to download document', { id: 'download' });
    }
  };

  useEffect(() => {
    fetchTeamDetails();
  }, []);

  // Debounced/Button Mentor ID Verification
  const verifyMentorId = async (idToVerify) => {
    const trimmed = (idToVerify || createForm.mentorId).trim().toUpperCase();
    if (!trimmed) {
      setVerifiedMentor(null);
      setMentorError('');
      return;
    }
    setCheckingMentor(true);
    setMentorError('');
    try {
      const res = await mentorService.lookupMentor(trimmed);
      if (res.success && res.data) {
        setVerifiedMentor(res.data);
        setMentorError('');
      }
    } catch (err) {
      setVerifiedMentor(null);
      setMentorError(err.response?.data?.message || 'Invalid or inactive Mentor ID');
    } finally {
      setCheckingMentor(false);
    }
  };

  const handleCreateTeamSubmit = async (e) => {
    e.preventDefault();
    if (!verifiedMentor) {
      toast.error('Please verify your Mentor ID before creating the team.');
      return;
    }

    setCreatingTeam(true);
    try {
      const res = await teamService.createTeam({
        teamName: createForm.teamName,
        mentorId: verifiedMentor.mentorId,
        domain: createForm.domain,
      });

      if (res.success) {
        toast.success(res.message || 'Team created successfully! You are the Team Leader.');
        fetchTeamDetails();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create team');
    } finally {
      setCreatingTeam(false);
    }
  };

  const handleLookupTeam = async (e) => {
    e.preventDefault();
    if (!joinCode.trim()) return;

    setSearchingTeam(true);
    setPreviewTeam(null);
    try {
      const res = await teamService.lookupTeam(joinCode.trim());
      if (res.success && res.data) {
        setPreviewTeam(res.data);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Team not found with this code');
    } finally {
      setSearchingTeam(false);
    }
  };

  const handleSendJoinRequest = async () => {
    if (!previewTeam) return;
    setSendingJoin(true);
    try {
      const res = await teamService.sendJoinRequest(previewTeam.teamId);
      if (res.success) {
        toast.success(res.message || 'Join request submitted successfully!');
        setPreviewTeam(null);
        setJoinCode('');
        fetchTeamDetails();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send join request');
    } finally {
      setSendingJoin(false);
    }
  };

  const handleCancelRequest = async (requestId) => {
    try {
      const res = await teamService.cancelJoinRequest(requestId);
      if (res.success) {
        toast.success('Join request cancelled.');
        fetchTeamDetails();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel request');
    }
  };

  const handleRespondRequest = async (requestId, action) => {
    try {
      const res = await teamService.respondToRequest(requestId, action);
      if (res.success) {
        toast.success(res.message || `Request ${action}ed successfully.`);
        fetchTeamDetails();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to ${action} request`);
    }
  };

  const handleRemoveMember = async (memberId, memberName) => {
    if (!window.confirm(`Are you sure you want to remove ${memberName} from the team?`)) {
      return;
    }
    try {
      const res = await teamService.removeMember(teamData.team._id, memberId);
      if (res.success) {
        toast.success('Member removed from team.');
        fetchTeamDetails();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove member');
    }
  };

  const copyInviteLink = () => {
    if (!teamData?.team?.inviteCode) return;
    const url = `${window.location.origin}/join/${teamData.team.inviteCode}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    toast.success('Shareable invitation link copied to clipboard!');
    setTimeout(() => setCopiedLink(false), 2500);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // VIEW 1: STUDENT HAS A TEAM
  // ─────────────────────────────────────────────────────────────────────────────
  if (teamData?.hasTeam && teamData.team) {
    const team = teamData.team;
    const isLeader = teamData.isLeader;
    const teamSize = teamData.teamSize || { min: 4, max: 5 };
    const memberCount = team.members?.length || 1;
    const minRequired = teamSize.min;
    const maxCapacity = teamSize.max;
    const meetsMinSize = memberCount >= minRequired;
    const progressPercent = Math.min(100, Math.round((memberCount / maxCapacity) * 100));

    return (
      <div className="space-y-6">
        {/* Team Banner / Summary Card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="font-mono text-xs font-bold text-indigo-600 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-full">
                  {team.teamId}
                </span>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                  {team.domain}
                </span>
                {isLeader && (
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                    Team Leader
                  </span>
                )}
              </div>
              <h2 className="text-2xl font-black text-slate-900">{team.teamName}</h2>
              <p className="text-xs text-slate-500 mt-1">
                College: <strong className="text-slate-700">{team.college || '—'}</strong>
              </p>
            </div>

            {/* Shareable Invite Action */}
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                onClick={copyInviteLink}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors shadow-sm"
              >
                {copiedLink ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                <span>{copiedLink ? 'Copied Link!' : 'Copy Invite Link'}</span>
              </button>
            </div>
          </div>

          {/* Details Row: Mentor & Size Readiness */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6">
            {/* Mentor info */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/60 flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Assigned Faculty Mentor</span>
                <h4 className="text-sm font-bold text-slate-900 mt-0.5">{team.mentor?.fullName || 'Assigned Mentor'}</h4>
                <p className="text-xs text-slate-600">{team.mentor?.department} • {team.mentor?.organization}</p>
                <span className="font-mono text-[10px] text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200 mt-1 inline-block">
                  {team.mentor?.mentorId}
                </span>
              </div>
            </div>

            {/* Dynamic Team Size Readiness Bar */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/60 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-500 uppercase tracking-wider">Team Capacity & Readiness</span>
                <span className="font-mono font-bold text-slate-900">
                  {memberCount} / {maxCapacity} Members
                </span>
              </div>

              <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden my-2">
                <div
                  className={`h-2.5 rounded-full transition-all duration-500 ${
                    meetsMinSize ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Min {minRequired} required for Round 1</span>
                {meetsMinSize ? (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Ready for Round 1
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                    <AlertCircle className="w-3.5 h-3.5" /> Need {minRequired - memberCount} more member(s)
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Phase 5: Round 1 Concept Submission Section */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl text-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-1">
                <FileText className="w-4 h-4" />
                <span>Round 1: Concept Submission (FREE)</span>
              </div>
              <h3 className="text-xl font-bold text-white">
                {submissionData?.hasSubmitted ? submissionData.submission.title : 'Concept Paper & Project Abstract'}
              </h3>
            </div>

            <div>
              {submissionData?.hasSubmitted ? (
                <div className="flex items-center space-x-2">
                  <span
                    className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${
                      submissionData.submission.status === 'Feedback Provided'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 mr-1.5" />
                    {submissionData.submission.status}
                  </span>
                  {isLeader && (
                    <button
                      onClick={() => setShowSubmissionModal(true)}
                      className="inline-flex items-center px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-sm"
                    >
                      <Edit3 className="w-3.5 h-3.5 mr-1" />
                      Edit Concept
                    </button>
                  )}
                </div>
              ) : (
                <div>
                  {meetsMinSize && team.mentor ? (
                    isLeader ? (
                      <button
                        onClick={() => setShowSubmissionModal(true)}
                        className="inline-flex items-center px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-lg shadow-indigo-600/30"
                      >
                        <FileText className="w-4 h-4 mr-1.5" />
                        Submit Concept Document
                      </button>
                    ) : (
                      <span className="text-xs text-amber-400 italic">
                        Team ready. Waiting for Team Leader ({team.leader?.fullName}) to submit.
                      </span>
                    )
                  ) : (
                    <span className="text-xs text-slate-500 italic">
                      Locked — Complete roster (min {minRequired}) & faculty mentor required to submit.
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Submission Details or Placeholder */}
          {submissionData?.hasSubmitted ? (
            <div className="pt-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-slate-800/40 p-3.5 rounded-xl border border-slate-800 space-y-1">
                  <span className="text-slate-400 uppercase tracking-wider font-semibold text-[10px]">
                    Executive Abstract
                  </span>
                  <p className="text-slate-300 leading-relaxed line-clamp-3">
                    {submissionData.submission.abstract}
                  </p>
                </div>
                <div className="bg-slate-800/40 p-3.5 rounded-xl border border-slate-800 space-y-1">
                  <span className="text-slate-400 uppercase tracking-wider font-semibold text-[10px]">
                    Technology Stack
                  </span>
                  <p className="text-slate-300 font-mono">
                    {submissionData.submission.techStack}
                  </p>
                </div>
              </div>

              {/* Document Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                {submissionData.submission.files?.length > 0 && (
                  <button
                    onClick={() =>
                      handleDownloadDocument(
                        submissionData.submission._id,
                        submissionData.submission.files[0].originalName
                      )
                    }
                    className="inline-flex items-center px-3 py-1.5 rounded-lg bg-indigo-600/80 hover:bg-indigo-600 text-white font-medium text-xs transition"
                  >
                    <Download className="w-3.5 h-3.5 mr-1.5" />
                    Download Submitted PDF ({submissionData.submission.files[0].originalName})
                  </button>
                )}
                {submissionData.submission.driveLink && (
                  <a
                    href={submissionData.submission.driveLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium text-xs transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                    Open Google Drive Link
                  </a>
                )}
                {submissionData.submission.lastEditedAt && (
                  <span className="text-[11px] text-slate-500 ml-auto">
                    Last edited: {new Date(submissionData.submission.lastEditedAt).toLocaleString('en-IN')}
                  </span>
                )}
              </div>

              {/* Mentor Feedback History */}
              {submissionData.submission.mentorFeedback?.length > 0 && (
                <div className="pt-4 border-t border-slate-800 space-y-2.5">
                  <span className="text-slate-400 uppercase tracking-wider font-semibold text-[10px]">
                    Faculty Mentor Review Feedback ({submissionData.submission.mentorFeedback.length})
                  </span>
                  <div className="space-y-2">
                    {submissionData.submission.mentorFeedback.map((fb, idx) => {
                      const isPriorRevision =
                        submissionData.submission.lastEditedAt &&
                        new Date(fb.givenAt) < new Date(submissionData.submission.lastEditedAt);

                      return (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-slate-800/40 border border-slate-800 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-indigo-400">
                              {fb.mentor?.fullName || 'Faculty Mentor'}
                            </span>
                            <div className="flex items-center space-x-2">
                              {isPriorRevision ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                                  Previous Revision Feedback
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                                  Current Revision Feedback
                                </span>
                              )}
                              <span className="text-slate-500">
                                {new Date(fb.givenAt).toLocaleString('en-IN')}
                              </span>
                            </div>
                          </div>
                          <p className="text-slate-300 whitespace-pre-wrap">{fb.comment}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="pt-4 text-xs text-slate-400 flex items-center justify-between">
              <p>
                Round 1 concept submission requires a project title, abstract, problem statement, proposed solution, tech stack, and concept document (PDF or Google Drive link).
              </p>
            </div>
          )}
        </div>

        {/* Members Roster Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Team Roster</h3>
              <p className="text-xs text-slate-500">Official registered members representing your team.</p>
            </div>
            <span className="font-mono text-xs font-bold px-2 py-0.5 bg-slate-100 text-slate-700 rounded-full">
              {memberCount} of {maxCapacity} slots filled
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[11px] font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3.5">Student</th>
                  <th className="px-6 py-3.5">College & Dept</th>
                  <th className="px-6 py-3.5">Year</th>
                  <th className="px-6 py-3.5">Role</th>
                  {isLeader && <th className="px-6 py-3.5 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {team.members?.map((member) => {
                  const isMemberLeader = member._id === team.leader?._id;
                  return (
                    <tr key={member._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-900">{member.fullName}</div>
                        <div className="text-xs text-slate-500 font-mono">{member.email}</div>
                        {member.mobile && <div className="text-[11px] text-slate-400">{member.mobile}</div>}
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-slate-800 font-medium">{member.college || team.college}</div>
                        <div className="text-xs text-slate-500">{member.department || '—'}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700">
                          Year {member.year || '—'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {isMemberLeader ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                            Leader
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                            Member
                          </span>
                        )}
                      </td>
                      {isLeader && (
                        <td className="px-6 py-4 text-right">
                          {!isMemberLeader && !team.isLocked && (
                            <button
                              onClick={() => handleRemoveMember(member._id, member.fullName)}
                              className="text-xs font-semibold text-rose-600 hover:text-rose-800 inline-flex items-center gap-1 p-1 hover:bg-rose-50 rounded"
                              title="Remove member from team"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Join Requests Queue (Visible Only to Team Leader) */}
        {isLeader && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Pending Join Requests</h3>
                <p className="text-xs text-slate-500">Students requesting to join your team.</p>
              </div>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                {teamData.joinRequests?.length || 0} Pending
              </span>
            </div>

            {teamData.joinRequests?.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center italic">
                No pending join requests right now. Share your team code or invite link to recruit members!
              </p>
            ) : (
              <div className="space-y-3">
                {teamData.joinRequests.map((req) => (
                  <div
                    key={req._id}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">{req.student?.fullName}</h4>
                      <div className="text-xs text-slate-600 flex flex-wrap gap-2 mt-0.5">
                        <span className="font-mono text-slate-500">{req.student?.email}</span>
                        <span>•</span>
                        <span>{req.student?.college}</span>
                        <span>•</span>
                        <span>{req.student?.department} (Year {req.student?.year})</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-auto">
                      <button
                        onClick={() => handleRespondRequest(req._id, 'reject')}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
                      >
                        Reject
                      </button>
                      <button
                        onClick={() => handleRespondRequest(req._id, 'accept')}
                        disabled={memberCount >= maxCapacity}
                        className="px-3.5 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm disabled:opacity-50"
                      >
                        {memberCount >= maxCapacity ? 'Team Full' : 'Accept Member'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // VIEW 2: STUDENT HAS NO TEAM (CREATE OR JOIN TABS)
  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Title */}
      <div className="text-center">
        <h2 className="text-2xl font-black text-slate-900">Team Workspace</h2>
        <p className="text-sm text-slate-500 mt-1">
          Every participant must belong to a team (minimum 4, maximum 5 members) to submit Round 1.
        </p>
      </div>

      {/* Mode Selector Tabs */}
      <div className="flex bg-slate-200/80 p-1.5 rounded-xl text-sm font-bold max-w-md mx-auto">
        <button
          onClick={() => setActiveTab('create')}
          className={`flex-1 py-2 rounded-lg transition-all flex items-center justify-center gap-2 ${
            activeTab === 'create'
              ? 'bg-white text-indigo-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Plus className="w-4 h-4" />
          <span>Create New Team</span>
        </button>
        <button
          onClick={() => setActiveTab('join')}
          className={`flex-1 py-2 rounded-lg transition-all flex items-center justify-center gap-2 ${
            activeTab === 'join'
              ? 'bg-white text-indigo-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <UserPlus className="w-4 h-4" />
          <span>Join Existing Team</span>
        </button>
      </div>

      {/* TAB A: CREATE TEAM */}
      {activeTab === 'create' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Form a New Team</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              You will automatically become the Team Leader. You can invite up to 4 other members.
            </p>
          </div>

          <form onSubmit={handleCreateTeamSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Team Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Quantum Pioneers"
                value={createForm.teamName}
                onChange={(e) => setCreateForm({ ...createForm, teamName: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Hackathon Domain *
              </label>
              <select
                required
                value={createForm.domain}
                onChange={(e) => setCreateForm({ ...createForm, domain: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white"
              >
                {publicSettings?.domains?.map((d) => (
                  <option key={d.name} value={d.name}>
                    {d.name} — {d.description || ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Faculty Mentor ID * (e.g. MEN-2026-001)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  placeholder="MEN-2026-001"
                  value={createForm.mentorId}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase();
                    setCreateForm({ ...createForm, mentorId: val });
                    setVerifiedMentor(null);
                    setMentorError('');
                  }}
                  className="flex-1 px-3.5 py-2.5 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => verifyMentorId()}
                  disabled={checkingMentor || !createForm.mentorId.trim()}
                  className="px-4 py-2.5 text-xs font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors disabled:opacity-50"
                >
                  {checkingMentor ? 'Checking...' : 'Verify Mentor'}
                </button>
              </div>

              {/* Verified Mentor Confirmation Card */}
              {verifiedMentor && (
                <div className="mt-3 p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <h5 className="text-xs font-bold text-emerald-900">
                      Confirmed: {verifiedMentor.fullName}
                    </h5>
                    <p className="text-[11px] text-emerald-700">
                      {verifiedMentor.department} • {verifiedMentor.designation || 'Mentor'} ({verifiedMentor.organization || 'SRIT'})
                    </p>
                  </div>
                </div>
              )}

              {mentorError && (
                <div className="mt-2 text-xs text-rose-600 flex items-center gap-1 font-medium">
                  <XCircle className="w-4 h-4" />
                  <span>{mentorError}</span>
                </div>
              )}
            </div>

            <div className="pt-4">
              <button
                type="submit"
                disabled={creatingTeam || !verifiedMentor}
                className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <span>{creatingTeam ? 'Registering Team...' : 'Create Team & Become Leader'}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB B: JOIN EXISTING TEAM */}
      {activeTab === 'join' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Find & Join a Team</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Enter a Team ID (e.g. <code className="font-mono text-indigo-600">INN-2026-001</code>) or the 8-character Invite Code shared by a leader.
              </p>
            </div>

            <form onSubmit={handleLookupTeam} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  placeholder="Enter Team ID or Invite Code..."
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="w-full pl-10 pr-4 py-2.5 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={searchingTeam || !joinCode.trim()}
                className="px-5 py-2.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm disabled:opacity-50"
              >
                {searchingTeam ? 'Finding...' : 'Preview Team'}
              </button>
            </form>

            {/* Team Lookup Preview Card */}
            {previewTeam && (
              <div className="mt-4 p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-mono text-xs font-bold text-indigo-600 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                      {previewTeam.teamId}
                    </span>
                    <h4 className="text-lg font-bold text-slate-900 mt-1">{previewTeam.teamName}</h4>
                    <p className="text-xs text-slate-500">{previewTeam.domain} • {previewTeam.college}</p>
                    <p className="text-xs text-slate-600 mt-1">
                      Team Leader: <strong>{previewTeam.leaderName}</strong>
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-mono font-bold px-2 py-1 rounded bg-slate-200 text-slate-800">
                      {previewTeam.memberCount} / {previewTeam.maxMembers} Members
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 flex justify-end">
                  <button
                    onClick={handleSendJoinRequest}
                    disabled={sendingJoin || previewTeam.isFull || previewTeam.isLocked}
                    className="px-4 py-2 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm disabled:opacity-50"
                  >
                    {previewTeam.isFull ? 'Team is Full' : previewTeam.isLocked ? 'Team Locked' : 'Request to Join Team'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Outgoing Requests Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Your Sent Join Requests ({teamData?.outgoingRequests?.length || 0})
            </h4>

            {teamData?.outgoingRequests?.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center italic">
                You have not submitted any join requests yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {teamData.outgoingRequests.map((req) => (
                  <div
                    key={req._id}
                    className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-sm"
                  >
                    <div>
                      <div className="font-bold text-slate-900">
                        {req.team?.teamName || 'Team'} <span className="font-mono text-xs text-slate-500">({req.team?.teamId})</span>
                      </div>
                      <div className="text-xs text-slate-500">{req.team?.domain} • {req.team?.college}</div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                          req.status === 'Pending'
                            ? 'bg-amber-100 text-amber-800'
                            : req.status === 'Accepted'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {req.status}
                      </span>

                      {req.status === 'Pending' && (
                        <button
                          onClick={() => handleCancelRequest(req._id)}
                          className="text-xs font-semibold text-rose-600 hover:underline"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Round 1 Concept Submission Modal */}
      <Round1SubmissionModal
        isOpen={showSubmissionModal}
        onClose={() => setShowSubmissionModal(false)}
        existingSubmission={submissionData?.submission}
        onSuccess={fetchTeamDetails}
      />
    </div>
  );
}
