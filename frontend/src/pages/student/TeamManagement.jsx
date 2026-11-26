/**
 * TeamManagement.jsx — Student Team Management component:
 * - Direct registration of Team Name, Domain, Faculty Mentor details, and 3-4 Team Members.
 * - Team Leader dashboard view displaying official roster (Leader + Members) and Mentor information.
 * - Round 1 concept document submission integration.
 */

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import teamService from '../../services/teamService';
import settingsService from '../../services/settingsService';
import submissionService from '../../services/submissionService';
import Round1SubmissionModal from './Round1SubmissionModal';
import SubmissionCountdown, { getSubmissionWindowStatus, formatToIST } from '../../components/common/SubmissionCountdown';
import { toast } from 'react-hot-toast';
import {
  Users,
  Plus,
  Trash2,
  RefreshCw,
  GraduationCap,
  ExternalLink,
  ChevronRight,
  FileText,
  Download,
  Edit3,
  Clock,
  CheckCircle2,
  AlertCircle,
  Mail,
  Phone,
  Building,
  Lock,
  UserPlus,
  X,
  Copy,
} from 'lucide-react';

const DEFAULT_FALLBACK_DOMAINS = [
  {
    name: 'Agentic AI',
    description: 'Autonomous agents, multi-agent workflows, machine learning, and automation solutions.',
  },
  {
    name: 'Smart Campus and Education',
    description: 'Collegiate learning platforms, student services, and administrative automation.',
  },
  {
    name: 'Business and Industry 4.0',
    description: 'Enterprise operations, FinTech, analytics, and industrial workflows.',
  },
  {
    name: 'Social Impact and Sustainability',
    description: 'Environmental sustainability, civic technology, agriculture, and healthcare.',
  },
];

export default function TeamManagement({ onTeamStateChange }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [teamData, setTeamData] = useState(null);
  const [publicSettings, setPublicSettings] = useState(null);

  // Team Registration Form State
  const [createForm, setCreateForm] = useState({
    teamName: '',
    domain: DEFAULT_FALLBACK_DOMAINS[0].name,
    mentorName: '',
    mentorEmail: '',
    mentorPhone: '',
    mentorDepartment: '',
    mentorCollege: user?.college || '',
  });

  // Additional Members (up to 3 members -> maximum 4 total including leader)
  const [members, setMembers] = useState([
    { fullName: '', email: '', phone: '', department: '', college: user?.college || '' },
    { fullName: '', email: '', phone: '', department: '', college: user?.college || '' },
    { fullName: '', email: '', phone: '', department: '', college: user?.college || '' },
  ]);

  const [creatingTeam, setCreatingTeam] = useState(false);

  // Round 1 Submission State
  const [submissionData, setSubmissionData] = useState(null);
  const [showSubmissionModal, setShowSubmissionModal] = useState(false);
  const [eventSchedule, setEventSchedule] = useState(null);

  // Member Management State
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [addingMember, setAddingMember] = useState(false);
  const [newMemberForm, setNewMemberForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    department: '',
    college: user?.college || '',
  });

  // Edit Mentor Details Modal State
  const [showEditMentorModal, setShowEditMentorModal] = useState(false);
  const [editMentorForm, setEditMentorForm] = useState({
    mentorName: '',
    mentorPhone: '',
    mentorEmail: '',
    mentorDepartment: '',
    mentorCollege: '',
  });
  const [updatingMentor, setUpdatingMentor] = useState(false);

  const openEditMentorModal = () => {
    if (!teamData?.team) return;
    const t = teamData.team;
    setEditMentorForm({
      mentorName: t.mentorName || t.mentor?.fullName || '',
      mentorPhone: t.mentorPhone || t.mentor?.mobile || '',
      mentorEmail: t.mentorEmail || t.mentor?.email || '',
      mentorDepartment: t.mentorDepartment || t.mentor?.department || '',
      mentorCollege: t.mentorCollege || t.mentor?.college || t.mentor?.organization || t.college || '',
    });
    setShowEditMentorModal(true);
  };

  const handleUpdateMentorSubmit = async (e) => {
    e.preventDefault();
    if (editMentorForm.mentorEmail && editMentorForm.mentorEmail.trim() && !/\S+@\S+\.\S+/.test(editMentorForm.mentorEmail.trim())) {
      toast.error('Please enter a valid faculty mentor email address.');
      return;
    }
    setUpdatingMentor(true);
    try {
      const res = await teamService.updateMentor(editMentorForm);
      if (res.success) {
        toast.success(res.message || 'Faculty mentor details updated successfully!');
        setShowEditMentorModal(false);
        fetchTeamDetails();
      } else {
        toast.error(res.message || 'Failed to update mentor details.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update mentor details.');
    } finally {
      setUpdatingMentor(false);
    }
  };

  const isMembershipLocked = Boolean(
    teamData?.isMembershipLocked ||
    (eventSchedule?.round1StartDate && new Date() >= new Date(eventSchedule.round1StartDate))
  );

  const handleRemoveMember = async (memberId) => {
    if (isMembershipLocked) {
      toast.error('Team membership is locked because Round 1 submissions have started.');
      return;
    }
    if (!window.confirm('Are you sure you want to remove this member from the team?')) return;
    try {
      const res = await teamService.removeMember(teamData.team._id, memberId);
      if (res.success) {
        toast.success(res.message || 'Member removed successfully.');
        fetchTeamDetails();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove member.');
    }
  };

  const handleAddMemberSubmit = async (e) => {
    e.preventDefault();
    if (isMembershipLocked) {
      toast.error('Team membership is locked because Round 1 submissions have started.');
      return;
    }
    setAddingMember(true);
    try {
      const payload = {
        ...newMemberForm,
        college: (newMemberForm.college || teamData?.team?.college || user?.college || '').trim(),
      };
      const res = await teamService.addMember(payload, teamData.team._id);
      if (res.success) {
        toast.success(res.message || 'Member added successfully.');
        setShowAddMemberModal(false);
        setNewMemberForm({ fullName: '', email: '', phone: '', department: '', college: user?.college || '' });
        fetchTeamDetails();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add member.');
    } finally {
      setAddingMember(false);
    }
  };

  const handleRespondRequest = async (requestId, action) => {
    if (action === 'accept' && isMembershipLocked) {
      toast.error('Team membership is locked because Round 1 submissions have started.');
      return;
    }
    try {
      const res = await teamService.respondToRequest(requestId, action);
      if (res.success) {
        toast.success(res.message || `Request ${action}ed.`);
        fetchTeamDetails();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to ${action} request.`);
    }
  };

  const fetchTeamDetails = async () => {
    setLoading(true);
    try {
      const [teamRes, settingsRes, scheduleRes] = await Promise.all([
        teamService.getMyTeam(),
        settingsService.getPublicSettings(),
        settingsService.getEventSchedule().catch(() => ({ success: false })),
      ]);

      if (teamRes.success) {
        setTeamData(teamRes.data);
        if (onTeamStateChange) {
          onTeamStateChange(teamRes.data.hasTeam);
        }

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
        const domList =
          settingsRes.data?.domains && settingsRes.data.domains.length > 0
            ? settingsRes.data.domains
            : DEFAULT_FALLBACK_DOMAINS;
        setCreateForm((prev) => ({
          ...prev,
          domain: prev.domain || domList[0]?.name || '',
        }));
      }

      if (scheduleRes.success && scheduleRes.data?.eventSchedule) {
        setEventSchedule(scheduleRes.data.eventSchedule);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load team data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeamDetails();
  }, []);

  const handleMemberChange = (index, field, value) => {
    setMembers((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const addMemberField = () => {
    if (members.length >= 3) {
      toast.error('Maximum team size is 4 members (1 Team Leader + up to 3 Members).');
      return;
    }
    setMembers((prev) => [...prev, { fullName: '', email: '', phone: '', department: '', college: user?.college || '' }]);
  };

  const removeMemberField = (index) => {
    if (members.length <= 1) {
      toast.error('At least 1 additional member is required (Maximum team size is 4 students).');
      return;
    }
    setMembers((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCreateTeamSubmit = async (e) => {
    e.preventDefault();

    if (!createForm.teamName.trim()) {
      toast.error('Team name is required.');
      return;
    }

    if (!createForm.domain) {
      toast.error('Please select a hackathon domain.');
      return;
    }

    if (createForm.mentorEmail && createForm.mentorEmail.trim() && !/\S+@\S+\.\S+/.test(createForm.mentorEmail.trim())) {
      toast.error('Please enter a valid faculty mentor email address.');
      return;
    }

    // Validate that each member has at least a full name and email
    for (let i = 0; i < members.length; i++) {
      if (!members[i].fullName.trim() || !members[i].email.trim()) {
        toast.error(`Please complete full name and email for Member ${i + 1}.`);
        return;
      }
    }

    setCreatingTeam(true);
    try {
      const payload = {
        teamName: createForm.teamName.trim(),
        domain: createForm.domain.trim(),
        mentorName: createForm.mentorName.trim(),
        mentorEmail: createForm.mentorEmail.trim().toLowerCase(),
        mentorPhone: createForm.mentorPhone.trim(),
        mentorDepartment: createForm.mentorDepartment.trim(),
        mentorCollege: (createForm.mentorCollege || user?.college || '').trim(),
        members: members.map((m) => ({
          fullName: m.fullName.trim(),
          email: m.email.trim().toLowerCase(),
          phone: m.phone.trim(),
          department: m.department.trim(),
          college: (m.college || user?.college || '').trim(),
        })),
      };

      const res = await teamService.createTeam(payload);
      if (res.success) {
        toast.success(res.message || 'Team created successfully! You are the Team Leader.');
        fetchTeamDetails();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create team.');
    } finally {
      setCreatingTeam(false);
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
    const teamSize = teamData.teamSize || { min: 3, max: 4 };

    // Calculate total roster count (Leader + Members)
    const embeddedCount = team.teamMembers?.length || 0;
    let userMembersCount = 1;
    if (Array.isArray(team.members) && team.members.length > 0) {
      const leaderIdStr = (team.leader?._id || team.leader || '').toString();
      const distinct = new Set(team.members.map((m) => (m?._id || m || '').toString()).filter(Boolean));
      if (leaderIdStr) distinct.add(leaderIdStr);
      userMembersCount = distinct.size;
    }
    const memberCount = Math.max(userMembersCount, 1 + embeddedCount);
    const minRequired = teamSize.min || 3;
    const maxCapacity = Math.min(teamSize.max || 4, 4);
    const meetsMinSize = memberCount >= minRequired;
    const progressPercent = Math.min(100, Math.round((memberCount / maxCapacity) * 100));

    const hasMentor = !!(team.mentorName?.trim() || team.mentor?.fullName);
    const mentorName = hasMentor ? (team.mentorName || team.mentor?.fullName) : 'Not Registered (Optional)';
    const mentorEmail = team.mentorEmail || team.mentor?.email;
    const mentorPhone = team.mentorPhone || team.mentor?.mobile;
    const mentorDept = team.mentorDepartment || team.mentor?.department;
    const pendingRequests = team.joinRequests?.filter((r) => r.status === 'pending') || [];

    return (
      <div className="space-y-6">
        {/* Team Membership Lock Warning Banner */}
        {isMembershipLocked && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex items-center gap-3 text-amber-900">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-700 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-amber-900">
                Team membership is locked because Round 1 submissions have started.
              </h4>
              <p className="text-xs text-amber-700 mt-0.5">
                Adding members, removing members, and accepting new join requests are disabled across all teams.
              </p>
            </div>
          </div>
        )}

        {/* Team Banner / Summary Card */}
        <div className="bg-[#151E34] rounded-3xl border border-slate-800 shadow-xl p-6 text-white">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="font-mono text-xs font-bold text-cyan-400 bg-cyan-500/10 border border-cyan-500/30 px-2.5 py-0.5 rounded-full">
                  {team.teamId}
                </span>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                  {team.domain}
                </span>
                {isLeader && (
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30">
                    Team Leader
                  </span>
                )}
              </div>
              <h2 className="text-2xl font-black text-white">{team.teamName}</h2>
              <p className="text-xs text-slate-400 mt-1">
                College: <strong className="text-slate-200">{team.college || '—'}</strong>
              </p>
            </div>
          </div>

          {/* Details Row: Mentor & Size Readiness */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6">
            {/* Mentor info */}
            <div className="p-4 bg-[#0A0F1D] rounded-2xl border border-slate-800 flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Faculty Mentor
                  </span>
                  {isLeader && !isMembershipLocked && (
                    <button
                      type="button"
                      onClick={openEditMentorModal}
                      className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      title="Edit Mentor Details"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>{hasMentor ? 'Edit' : '+ Add'}</span>
                    </button>
                  )}
                </div>
                <h4 className="text-sm font-bold text-white mt-0.5">{mentorName}</h4>
                <div className="text-xs text-slate-300 font-medium">
                  {team.mentorCollege || team.mentor?.college || team.mentor?.organization || team.college || ''}
                </div>
                {mentorDept && <p className="text-xs text-slate-400">{mentorDept}</p>}
                <div className="text-[11px] text-slate-400 mt-1 space-y-0.5">
                  {mentorEmail && <div>{mentorEmail}</div>}
                  {mentorPhone && <div>{mentorPhone}</div>}
                </div>
              </div>
            </div>

            {/* Dynamic Team Size Readiness Bar */}
            <div className="p-4 bg-[#0A0F1D] rounded-2xl border border-slate-800 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-400 uppercase tracking-wider">Team Capacity</span>
                <span className="font-mono font-bold text-white">
                  {memberCount} / {maxCapacity} Members
                </span>
              </div>

              <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden my-2">
                <div
                  className={`h-2.5 rounded-full transition-all duration-500 ${
                    meetsMinSize ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Min {minRequired} required for Round 1</span>
                {meetsMinSize ? (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Team Complete
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-bold text-amber-400">
                    <AlertCircle className="w-3.5 h-3.5" /> Need {minRequired - memberCount} more member(s)
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Round 1 Concept Submission Section */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl text-slate-100">
          {/* Submission Schedule Countdown Banner */}
          <SubmissionCountdown
            startDate={eventSchedule?.round1StartDate}
            endDate={eventSchedule?.round1EndDate}
            roundName="Round 1 Concept Submission"
            className="mb-5"
          />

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
              {(() => {
                const round1Window = getSubmissionWindowStatus(
                  eventSchedule?.round1StartDate,
                  eventSchedule?.round1EndDate
                );
                const isWindowClosed = round1Window.status === 'CLOSED';
                const isWindowNotStarted = round1Window.status === 'NOT_STARTED';

                if (submissionData?.hasSubmitted) {
                  return (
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
                          onClick={() => {
                            if (isWindowClosed) {
                              toast.error('Round 1 submission window has closed.');
                              return;
                            }
                            if (isWindowNotStarted) {
                              toast.error('Round 1 submissions have not opened yet.');
                              return;
                            }
                            setShowSubmissionModal(true);
                          }}
                          disabled={isWindowClosed || isWindowNotStarted}
                          className="inline-flex items-center px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold transition shadow-sm"
                        >
                          <Edit3 className="w-3.5 h-3.5 mr-1" />
                          {isWindowClosed ? 'Submission Closed' : isWindowNotStarted ? 'Not Started' : 'Edit Concept'}
                        </button>
                      )}
                    </div>
                  );
                }

                // Not submitted yet
                if (!meetsMinSize) {
                  return (
                    <span className="text-xs text-slate-500 italic">
                      Locked — Complete team roster (min {minRequired}) required to submit.
                    </span>
                  );
                }

                if (!isLeader) {
                  return (
                    <span className="text-xs text-amber-400 italic">
                      Team ready. Waiting for Team Leader ({team.leader?.fullName}) to submit.
                    </span>
                  );
                }

                if (isWindowNotStarted) {
                  return (
                    <button
                      type="button"
                      disabled
                      className="inline-flex items-center px-4 py-2 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold cursor-not-allowed"
                    >
                      <Clock className="w-4 h-4 mr-1.5" />
                      Submission Not Started
                    </button>
                  );
                }

                if (isWindowClosed) {
                  return (
                    <button
                      type="button"
                      disabled
                      className="inline-flex items-center px-4 py-2 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-bold cursor-not-allowed"
                    >
                      <Clock className="w-4 h-4 mr-1.5" />
                      Submission Closed
                    </button>
                  );
                }

                return (
                  <button
                    type="button"
                    onClick={() => setShowSubmissionModal(true)}
                    className="inline-flex items-center px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950 text-xs font-bold transition shadow-lg shadow-cyan-500/25 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 mr-1.5" />
                    Submit Concept Document
                  </button>
                );
              })()}
            </div>
          </div>

          {/* Submission Details or Placeholder */}
          {submissionData?.hasSubmitted && submissionData?.submission ? (
            <div className="pt-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-slate-800/40 p-3.5 rounded-xl border border-slate-800 space-y-1">
                  <span className="text-slate-400 uppercase tracking-wider font-semibold text-[10px]">
                    Executive Abstract
                  </span>
                  <p className="text-slate-300 leading-relaxed line-clamp-3">
                    {submissionData.submission?.abstract || 'No abstract text entered.'}
                  </p>
                </div>
                <div className="bg-slate-800/40 p-3.5 rounded-xl border border-slate-800 space-y-1">
                  <span className="text-slate-400 uppercase tracking-wider font-semibold text-[10px]">
                    Technology Stack
                  </span>
                  <p className="text-slate-300 font-mono">
                    {submissionData.submission?.techStack || 'Specified in abstract'}
                  </p>
                </div>
              </div>

              {/* Document Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                {submissionData.submission?.files?.length > 0 && (
                  <button
                    onClick={() =>
                      handleDownloadDocument(
                        submissionData.submission?._id,
                        submissionData.submission?.files?.[0]?.originalName
                      )
                    }
                    className="inline-flex items-center px-3 py-1.5 rounded-lg bg-indigo-600/80 hover:bg-indigo-600 text-white font-medium text-xs transition"
                  >
                    <Download className="w-3.5 h-3.5 mr-1.5" />
                    Download Submitted PDF ({submissionData.submission?.files?.[0]?.originalName})
                  </button>
                )}
                {submissionData.submission?.driveLink && (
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
                {submissionData.submission?.lastEditedAt && (
                  <span className="text-[11px] text-slate-500 ml-auto">
                    Last edited: {new Date(submissionData.submission.lastEditedAt).toLocaleString('en-IN')}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="pt-4 text-xs text-slate-400">
              <p>
                Round 1 concept submission requires a project title, abstract, problem statement, proposed solution, tech stack, and concept document (PDF or Google Drive link).
              </p>
            </div>
          )}
        </div>

        {/* Members Roster Table */}
        <div className="bg-[#151E34] rounded-3xl border border-slate-800 shadow-xl overflow-hidden text-white">
          <div className="px-6 py-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white">Official Team Roster</h3>
              <p className="text-xs text-slate-400">Registered members representing this team.</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs font-bold px-2.5 py-0.5 bg-[#0A0F1D] text-cyan-400 border border-slate-700 rounded-full">
                {memberCount} of {maxCapacity} slots filled
              </span>
              {isLeader && (
                <button
                  type="button"
                  onClick={() => {
                    if (isMembershipLocked) {
                      toast.error('Team membership is locked because Round 1 submissions have started.');
                      return;
                    }
                    setShowAddMemberModal(true);
                  }}
                  disabled={isMembershipLocked || memberCount >= maxCapacity}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950 disabled:opacity-40 disabled:cursor-not-allowed shadow-md shadow-cyan-500/20"
                  title={isMembershipLocked ? 'Team membership is locked because Round 1 submissions have started.' : 'Add new member to team'}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add Member</span>
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#0A0F1D] text-slate-400 uppercase tracking-wider text-[11px] font-semibold border-b border-slate-800">
                <tr>
                  <th className="px-6 py-3.5">Member Name</th>
                  <th className="px-6 py-3.5">Contact Details</th>
                  <th className="px-6 py-3.5">Department</th>
                  <th className="px-6 py-3.5">Role</th>
                  {isLeader && <th className="px-6 py-3.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {/* Team Leader Row */}
                {team.leader && (
                  <tr className="bg-amber-500/5 hover:bg-amber-500/10 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-white">{team.leader.fullName}</div>
                      <div className="text-xs text-slate-400">{team.leader.college || team.college}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-xs font-mono text-slate-300">{team.leader.email}</div>
                      {team.leader.mobile && (
                        <div className="text-[11px] text-slate-400">{team.leader.mobile}</div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-300">
                      {team.leader.department || '—'} {team.leader.year ? `(Year ${team.leader.year})` : ''}
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                        Team Leader
                      </span>
                    </td>
                    {isLeader && <td className="px-6 py-4 text-right text-xs text-slate-500 font-mono">—</td>}
                  </tr>
                )}

                {/* Embedded Team Members */}
                {team.teamMembers && team.teamMembers.length > 0 ? (
                  team.teamMembers.map((m, idx) => (
                    <tr key={m._id || idx} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-white">{m.fullName}</div>
                        <div className="text-xs text-slate-400">
                          {m.college || team.college || `Member ${idx + 2}`}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-xs font-mono text-slate-300">{m.email}</div>
                        {m.phone && <div className="text-[11px] text-slate-400">{m.phone}</div>}
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-300">
                        {m.department || '—'} {m.year ? `(Year ${m.year})` : ''}
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-800 text-slate-300 border border-slate-700">
                          Member
                        </span>
                      </td>
                      {isLeader && (
                        <td className="px-6 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveMember(m._id || m.email)}
                            disabled={isMembershipLocked}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/30 disabled:opacity-40 disabled:cursor-not-allowed transition"
                            title={isMembershipLocked ? 'Team membership is locked because Round 1 submissions have started.' : 'Remove member'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                ) : (
                  /* Legacy User References fallback */
                  team.members
                    ?.filter((m) => m._id !== team.leader?._id)
                    .map((m) => (
                      <tr key={m._id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-semibold text-white">{m.fullName}</div>
                          <div className="text-xs text-slate-400">{m.college || team.college}</div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-xs font-mono text-slate-300">{m.email}</div>
                          {m.mobile && <div className="text-[11px] text-slate-400">{m.mobile}</div>}
                        </td>
                        <td className="px-6 py-4 text-xs text-slate-300">
                          {m.department || '—'}
                        </td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-800 text-slate-300 border border-slate-700">
                            Member
                          </span>
                        </td>
                        {isLeader && (
                          <td className="px-6 py-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(m._id)}
                              disabled={isMembershipLocked}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/30 disabled:opacity-40 disabled:cursor-not-allowed transition"
                              title={isMembershipLocked ? 'Team membership is locked because Round 1 submissions have started.' : 'Remove member'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pending Join Requests */}
        {isLeader && pendingRequests.length > 0 && (
          <div className="bg-[#151E34] rounded-3xl border border-slate-800 shadow-xl p-6 space-y-4 text-white">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-cyan-400" />
                  <span>Pending Join Requests ({pendingRequests.length})</span>
                </h3>
                <p className="text-xs text-slate-400">Students requesting to join your team.</p>
              </div>
            </div>

            <div className="space-y-3">
              {pendingRequests.map((req) => (
                <div
                  key={req._id}
                  className="p-3.5 bg-[#0A0F1D] rounded-xl border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-sm text-white">{req.user?.fullName || 'Student'}</div>
                    <div className="text-xs text-slate-400 flex items-center gap-2 mt-0.5">
                      <span>{req.user?.email}</span>
                      {req.user?.college && <span>• {req.user?.college}</span>}
                      {req.user?.department && <span>• {req.user?.department}</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRespondRequest(req._id, 'accept')}
                      disabled={isMembershipLocked || memberCount >= maxCapacity}
                      className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 text-xs font-bold rounded-lg transition"
                      title={isMembershipLocked ? 'Team membership is locked because Round 1 submissions have started.' : 'Accept student'}
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRespondRequest(req._id, 'reject')}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-lg transition"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Edit Mentor Details Modal */}
        {showEditMentorModal && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-[#151E34] rounded-3xl max-w-md w-full shadow-2xl border border-slate-800 p-6 space-y-4 text-white animate-fadeIn">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-cyan-400" />
                  <span>Edit Faculty Mentor</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowEditMentorModal(false)}
                  className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/60 transition"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleUpdateMentorSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Mentor Full Name (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Dr. K. Ramanathan"
                    value={editMentorForm.mentorName}
                    onChange={(e) => setEditMentorForm({ ...editMentorForm, mentorName: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#0A0F1D] text-white placeholder-slate-500 border border-slate-700 rounded-xl focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Mentor Email (Optional)
                  </label>
                  <input
                    type="email"
                    placeholder="mentor@college.edu"
                    value={editMentorForm.mentorEmail}
                    onChange={(e) => setEditMentorForm({ ...editMentorForm, mentorEmail: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#0A0F1D] text-white placeholder-slate-500 border border-slate-700 rounded-xl focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Mentor Phone Number (Optional)
                  </label>
                  <input
                    type="tel"
                    placeholder="e.g. 9876543210"
                    value={editMentorForm.mentorPhone}
                    onChange={(e) => setEditMentorForm({ ...editMentorForm, mentorPhone: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#0A0F1D] text-white placeholder-slate-500 border border-slate-700 rounded-xl focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Mentor Department (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Computer Science and Engineering"
                    value={editMentorForm.mentorDepartment}
                    onChange={(e) => setEditMentorForm({ ...editMentorForm, mentorDepartment: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#0A0F1D] text-white placeholder-slate-500 border border-slate-700 rounded-xl focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Mentor College / Institution (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. National Institute of Engineering"
                    value={editMentorForm.mentorCollege}
                    onChange={(e) => setEditMentorForm({ ...editMentorForm, mentorCollege: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#0A0F1D] text-white placeholder-slate-500 border border-slate-700 rounded-xl focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none transition"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowEditMentorModal(false)}
                    className="min-h-[44px] px-4 py-2 text-xs font-bold text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updatingMentor}
                    className="min-h-[44px] px-5 py-2 text-xs font-bold text-slate-950 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 rounded-xl shadow-md shadow-cyan-500/25 transition disabled:opacity-40"
                  >
                    {updatingMentor ? 'Saving...' : 'Save Mentor Details'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        {showAddMemberModal && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-[#151E34] rounded-3xl max-w-md w-full shadow-2xl border border-slate-800 p-6 space-y-4 text-white animate-fadeIn">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-cyan-400" />
                  <span>Add Team Member</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddMemberModal(false)}
                  className="text-slate-400 hover:text-white transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAddMemberSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. John Doe"
                    value={newMemberForm.fullName}
                    onChange={(e) => setNewMemberForm({ ...newMemberForm, fullName: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#0A0F1D] text-white placeholder-slate-500 border border-slate-700 rounded-xl focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="student@college.edu"
                    value={newMemberForm.email}
                    onChange={(e) => setNewMemberForm({ ...newMemberForm, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#0A0F1D] text-white placeholder-slate-500 border border-slate-700 rounded-xl focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    placeholder="e.g. 9876543210"
                    value={newMemberForm.phone}
                    onChange={(e) => setNewMemberForm({ ...newMemberForm, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#0A0F1D] text-white placeholder-slate-500 border border-slate-700 rounded-xl focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Computer Science"
                    value={newMemberForm.department}
                    onChange={(e) => setNewMemberForm({ ...newMemberForm, department: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#0A0F1D] text-white placeholder-slate-500 border border-slate-700 rounded-xl focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    College / Institution
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. National Institute of Engineering"
                    value={newMemberForm.college}
                    onChange={(e) => setNewMemberForm({ ...newMemberForm, college: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#0A0F1D] text-white placeholder-slate-500 border border-slate-700 rounded-xl focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none transition"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowAddMemberModal(false)}
                    className="px-4 py-2 text-xs font-bold text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={addingMember}
                    className="px-4 py-2 text-xs font-bold text-slate-950 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 rounded-xl shadow-md shadow-cyan-500/25 transition disabled:opacity-40"
                  >
                    {addingMember ? 'Adding...' : 'Add Member'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        {/* Round 1 Concept Submission Modal */}
        <Round1SubmissionModal
          isOpen={showSubmissionModal}
          onClose={() => setShowSubmissionModal(false)}
          existingSubmission={submissionData?.submission}
          onSuccess={fetchTeamDetails}
          submissionWindow={getSubmissionWindowStatus(
            eventSchedule?.round1StartDate,
            eventSchedule?.round1EndDate
          )}
          isLeader={isLeader}
          teamData={teamData}
        />
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // VIEW 2: STUDENT HAS NO TEAM -> REGISTRATION FORM
  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fadeIn">
      {/* Title */}
      <div className="text-center">
        <h2 className="text-2xl font-black text-white">Register Your Team</h2>
        <p className="text-sm text-slate-400 mt-1">
          As Team Leader, enter your team name, domain, faculty mentor details, and team member details.
        </p>
      </div>

      <div className="bg-[#151E34] rounded-3xl border border-slate-800 shadow-xl p-6 sm:p-8 space-y-8 text-white">
        <form onSubmit={handleCreateTeamSubmit} className="space-y-8">
          {/* Section 1: Team & Domain */}
          <div className="space-y-4">
            <div className="border-b border-slate-800 pb-2">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-cyan-400" />
                <span>1. Team Details</span>
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Team Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Quantum Pioneers"
                  value={createForm.teamName}
                  onChange={(e) => setCreateForm({ ...createForm, teamName: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#0A0F1D] text-white placeholder-slate-500 border border-slate-700 rounded-xl focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none transition"
                />
              </div>

              <div>
                <label htmlFor="hackathon-domain-select" className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Hackathon Domain <span className="text-rose-400">*</span>
                </label>
                <select
                  id="hackathon-domain-select"
                  required
                  value={createForm.domain}
                  onChange={(e) => setCreateForm({ ...createForm, domain: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-slate-700 rounded-xl focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none bg-[#0A0F1D] text-white transition cursor-pointer"
                >
                  <option value="" disabled className="bg-[#0A0F1D] text-slate-400">
                    -- Select a Hackathon Domain --
                  </option>
                  {(publicSettings?.domains && publicSettings.domains.length > 0
                    ? publicSettings.domains
                    : DEFAULT_FALLBACK_DOMAINS
                  ).map((d) => (
                    <option key={d.name} value={d.name} className="bg-[#0A0F1D] text-white py-1">
                      {d.name} {d.description ? `— ${d.description}` : ''}
                    </option>
                  ))}
                </select>
                {createForm.domain && (
                  <div className="mt-2 p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-xs text-cyan-300 flex items-start gap-2">
                    <span className="font-semibold text-white shrink-0">Selected:</span>
                    <span>
                      {(publicSettings?.domains && publicSettings.domains.length > 0
                        ? publicSettings.domains
                        : DEFAULT_FALLBACK_DOMAINS
                      ).find((d) => d.name === createForm.domain)?.description || createForm.domain}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: Faculty Mentor Details */}
          <div className="space-y-4">
            <div className="border-b border-slate-800 pb-2">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-cyan-400" />
                <span>2. Faculty Mentor Information (Optional)</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Optional: Enter your assigned college faculty mentor details if available.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Mentor Full Name (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Dr. K. Ramanathan"
                  value={createForm.mentorName}
                  onChange={(e) => setCreateForm({ ...createForm, mentorName: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#0A0F1D] text-white placeholder-slate-500 border border-slate-700 rounded-xl focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Mentor Email (Optional)
                </label>
                <input
                  type="email"
                  placeholder="mentor@college.edu"
                  value={createForm.mentorEmail}
                  onChange={(e) => setCreateForm({ ...createForm, mentorEmail: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#0A0F1D] text-white placeholder-slate-500 border border-slate-700 rounded-xl focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Mentor Phone Number (Optional)
                </label>
                <input
                  type="tel"
                  placeholder="e.g. 9876543210"
                  value={createForm.mentorPhone}
                  onChange={(e) => setCreateForm({ ...createForm, mentorPhone: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#0A0F1D] text-white placeholder-slate-500 border border-slate-700 rounded-xl focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Mentor Department (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Computer Science and Engineering"
                  value={createForm.mentorDepartment}
                  onChange={(e) => setCreateForm({ ...createForm, mentorDepartment: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#0A0F1D] text-white placeholder-slate-500 border border-slate-700 rounded-xl focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Mentor College / Institution (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. National Institute of Engineering"
                  value={createForm.mentorCollege}
                  onChange={(e) => setCreateForm({ ...createForm, mentorCollege: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#0A0F1D] text-white placeholder-slate-500 border border-slate-700 rounded-xl focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none transition"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Additional Team Members */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-cyan-400" />
                  <span>3. Additional Team Members ({members.length})</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  You are Member 1 (Team Leader). Provide details for up to 3 additional members (Maximum team size: 4 students total).
                </p>
              </div>

              {members.length < 3 && (
                <button
                  type="button"
                  onClick={addMemberField}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-cyan-400 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 rounded-lg transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Member</span>
                </button>
              )}
            </div>

            <div className="space-y-4">
              {members.map((member, idx) => (
                <div
                  key={idx}
                  className="p-4 bg-[#0A0F1D] rounded-2xl border border-slate-800 space-y-3 relative"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-cyan-400 bg-cyan-500/10 px-2.5 py-0.5 rounded-full border border-cyan-500/30">
                      Member {idx + 2} (Team Member)
                    </span>

                    {members.length > 1 && idx === members.length - 1 && (
                      <button
                        type="button"
                        onClick={() => removeMemberField(idx)}
                        className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1 font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Full name"
                        value={member.fullName}
                        onChange={(e) => handleMemberChange(idx, 'fullName', e.target.value)}
                        className="w-full min-h-[40px] px-3 py-2 text-xs border border-slate-700 rounded-lg focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none bg-[#151E34] text-white placeholder-slate-500 transition"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="student@college.edu"
                        value={member.email}
                        onChange={(e) => handleMemberChange(idx, 'email', e.target.value)}
                        className="w-full min-h-[40px] px-3 py-2 text-xs border border-slate-700 rounded-lg focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none bg-[#151E34] text-white placeholder-slate-500 transition"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                        Mobile Number
                      </label>
                      <input
                        type="tel"
                        placeholder="Mobile"
                        value={member.phone}
                        onChange={(e) => handleMemberChange(idx, 'phone', e.target.value)}
                        className="w-full min-h-[40px] px-3 py-2 text-xs border border-slate-700 rounded-lg focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none bg-[#151E34] text-white placeholder-slate-500 transition"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                        Department
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. CSE / IT"
                        value={member.department}
                        onChange={(e) => handleMemberChange(idx, 'department', e.target.value)}
                        className="w-full min-h-[40px] px-3 py-2 text-xs border border-slate-700 rounded-lg focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none bg-[#151E34] text-white placeholder-slate-500 transition"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                        College / Institution
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. NIE"
                        value={member.college || ''}
                        onChange={(e) => handleMemberChange(idx, 'college', e.target.value)}
                        className="w-full min-h-[40px] px-3 py-2 text-xs border border-slate-700 rounded-lg focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 focus:outline-none bg-[#151E34] text-white placeholder-slate-500 transition"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800">
            <button
              type="submit"
              disabled={creatingTeam}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950 font-bold text-sm rounded-xl shadow-lg shadow-cyan-500/25 transition flex items-center justify-center gap-2 disabled:opacity-40"
            >
              <span>{creatingTeam ? 'Registering Team...' : 'Register Complete Team (Leader + Members)'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>

      {/* Round 1 Concept Submission Modal */}
      <Round1SubmissionModal
        isOpen={showSubmissionModal}
        onClose={() => setShowSubmissionModal(false)}
        existingSubmission={submissionData?.submission}
        onSuccess={fetchTeamDetails}
        submissionWindow={getSubmissionWindowStatus(
          eventSchedule?.round1StartDate,
          eventSchedule?.round1EndDate
        )}
        isLeader={false}
        teamData={teamData}
      />
    </div>
  );
}
