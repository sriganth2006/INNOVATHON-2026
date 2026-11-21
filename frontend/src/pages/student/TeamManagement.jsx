/**
 * TeamManagement.jsx — Student Team Management component:
 * - Direct registration of Team Name, Domain, Faculty Mentor details, and 3-4 Team Members.
 * - Team Leader dashboard view displaying official roster (Leader + Members) and Mentor information.
 * - Round 1 concept document submission integration.
 */

import React, { useState, useEffect } from 'react';
import teamService from '../../services/teamService';
import settingsService from '../../services/settingsService';
import submissionService from '../../services/submissionService';
import Round1SubmissionModal from './Round1SubmissionModal';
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
} from 'lucide-react';

export default function TeamManagement({ onTeamStateChange }) {
  const [loading, setLoading] = useState(true);
  const [teamData, setTeamData] = useState(null);
  const [publicSettings, setPublicSettings] = useState(null);

  // Team Registration Form State
  const [createForm, setCreateForm] = useState({
    teamName: '',
    domain: '',
    mentorName: '',
    mentorEmail: '',
    mentorPhone: '',
    mentorDepartment: '',
  });

  // Additional Members (3 required, 1 optional -> total 4-5 including leader)
  const [members, setMembers] = useState([
    { fullName: '', email: '', phone: '', department: '' },
    { fullName: '', email: '', phone: '', department: '' },
    { fullName: '', email: '', phone: '', department: '' },
  ]);

  const [creatingTeam, setCreatingTeam] = useState(false);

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
    if (members.length >= 4) {
      toast.error('Maximum team size is 5 members (Team Leader + 4 members).');
      return;
    }
    setMembers((prev) => [...prev, { fullName: '', email: '', phone: '', department: '' }]);
  };

  const removeMemberField = (index) => {
    if (members.length <= 3) {
      toast.error('Minimum team size is 4 members (Team Leader + 3 members).');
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

    if (!createForm.mentorName.trim() || !createForm.mentorEmail.trim()) {
      toast.error('Faculty mentor name and email are required.');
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
        members: members.map((m) => ({
          fullName: m.fullName.trim(),
          email: m.email.trim().toLowerCase(),
          phone: m.phone.trim(),
          department: m.department.trim(),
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
    const teamSize = teamData.teamSize || { min: 4, max: 5 };

    // Calculate total roster count (Leader + Members)
    const embeddedCount = team.teamMembers?.length || 0;
    const legacyCount = team.members?.length || 1;
    const memberCount = embeddedCount > 0 ? 1 + embeddedCount : legacyCount;
    const minRequired = teamSize.min;
    const maxCapacity = teamSize.max;
    const meetsMinSize = memberCount >= minRequired;
    const progressPercent = Math.min(100, Math.round((memberCount / maxCapacity) * 100));

    const mentorName = team.mentorName || team.mentor?.fullName || 'Faculty Mentor';
    const mentorEmail = team.mentorEmail || team.mentor?.email;
    const mentorPhone = team.mentorPhone || team.mentor?.mobile;
    const mentorDept = team.mentorDepartment || team.mentor?.department;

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
          </div>

          {/* Details Row: Mentor & Size Readiness */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6">
            {/* Mentor info */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/60 flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Faculty Mentor
                </span>
                <h4 className="text-sm font-bold text-slate-900 mt-0.5">{mentorName}</h4>
                {mentorDept && <p className="text-xs text-slate-600">{mentorDept}</p>}
                <div className="text-[11px] text-slate-500 mt-1 space-y-0.5">
                  {mentorEmail && <div>{mentorEmail}</div>}
                  {mentorPhone && <div>{mentorPhone}</div>}
                </div>
              </div>
            </div>

            {/* Dynamic Team Size Readiness Bar */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/60 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-500 uppercase tracking-wider">Team Capacity</span>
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
                    <CheckCircle2 className="w-3.5 h-3.5" /> Team Complete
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

        {/* Round 1 Concept Submission Section */}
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
                  {meetsMinSize ? (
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
                      Locked — Complete team roster (min {minRequired}) required to submit.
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
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Official Team Roster</h3>
              <p className="text-xs text-slate-500">Registered members representing this team.</p>
            </div>
            <span className="font-mono text-xs font-bold px-2.5 py-0.5 bg-slate-100 text-slate-700 rounded-full">
              {memberCount} of {maxCapacity} slots filled
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[11px] font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3.5">Member Name</th>
                  <th className="px-6 py-3.5">Contact Details</th>
                  <th className="px-6 py-3.5">Department</th>
                  <th className="px-6 py-3.5">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {/* Team Leader Row */}
                {team.leader && (
                  <tr className="bg-amber-50/30 hover:bg-amber-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900">{team.leader.fullName}</div>
                      <div className="text-xs text-slate-500">{team.leader.college || team.college}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-xs font-mono text-slate-700">{team.leader.email}</div>
                      {team.leader.mobile && (
                        <div className="text-[11px] text-slate-500">{team.leader.mobile}</div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-700">
                      {team.leader.department || '—'} {team.leader.year ? `(Year ${team.leader.year})` : ''}
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                        Team Leader
                      </span>
                    </td>
                  </tr>
                )}

                {/* Embedded Team Members */}
                {team.teamMembers && team.teamMembers.length > 0 ? (
                  team.teamMembers.map((m, idx) => (
                    <tr key={m._id || idx} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-900">{m.fullName}</div>
                        <div className="text-xs text-slate-500">Member {idx + 2}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-xs font-mono text-slate-700">{m.email}</div>
                        {m.phone && <div className="text-[11px] text-slate-500">{m.phone}</div>}
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-700">
                        {m.department || '—'} {m.year ? `(Year ${m.year})` : ''}
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                          Member
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  /* Legacy User References fallback */
                  team.members
                    ?.filter((m) => m._id !== team.leader?._id)
                    .map((m) => (
                      <tr key={m._id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-semibold text-slate-900">{m.fullName}</div>
                          <div className="text-xs text-slate-500">{m.college || team.college}</div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-xs font-mono text-slate-700">{m.email}</div>
                          {m.mobile && <div className="text-[11px] text-slate-500">{m.mobile}</div>}
                        </td>
                        <td className="px-6 py-4 text-xs text-slate-700">
                          {m.department || '—'}
                        </td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                            Member
                          </span>
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // VIEW 2: STUDENT HAS NO TEAM -> REGISTRATION FORM
  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Title */}
      <div className="text-center">
        <h2 className="text-2xl font-black text-slate-900">Register Your Team</h2>
        <p className="text-sm text-slate-500 mt-1">
          As Team Leader, enter your team name, domain, faculty mentor details, and team member details.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-8">
        <form onSubmit={handleCreateTeamSubmit} className="space-y-8">
          {/* Section 1: Team & Domain */}
          <div className="space-y-4">
            <div className="border-b border-slate-200 pb-2">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-indigo-600" />
                <span>1. Team Details</span>
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                  className="w-full px-3.5 py-2.5 text-sm bg-white text-slate-900 placeholder-slate-400 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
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
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white text-slate-900"
                >
                  {publicSettings?.domains?.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name} — {d.description || ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Section 2: Faculty Mentor Details */}
          <div className="space-y-4">
            <div className="border-b border-slate-200 pb-2">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-indigo-600" />
                <span>2. Faculty Mentor Information</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Enter your assigned college faculty mentor details for team verification.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Mentor Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. K. Ramanathan"
                  value={createForm.mentorName}
                  onChange={(e) => setCreateForm({ ...createForm, mentorName: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Mentor Email *
                </label>
                <input
                  type="email"
                  required
                  placeholder="mentor@college.edu"
                  value={createForm.mentorEmail}
                  onChange={(e) => setCreateForm({ ...createForm, mentorEmail: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Mentor Phone Number
                </label>
                <input
                  type="tel"
                  placeholder="e.g. 9876543210"
                  value={createForm.mentorPhone}
                  onChange={(e) => setCreateForm({ ...createForm, mentorPhone: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Mentor Department
                </label>
                <input
                  type="text"
                  placeholder="e.g. Computer Science and Engineering"
                  value={createForm.mentorDepartment}
                  onChange={(e) => setCreateForm({ ...createForm, mentorDepartment: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Additional Team Members */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-indigo-600" />
                  <span>3. Additional Team Members ({members.length})</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  You are Member 1 (Team Leader). Provide details for 3 to 4 additional members (Total team size: 4–5).
                </p>
              </div>

              {members.length < 4 && (
                <button
                  type="button"
                  onClick={addMemberField}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add 4th Member</span>
                </button>
              )}
            </div>

            <div className="space-y-4">
              {members.map((member, idx) => (
                <div
                  key={idx}
                  className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 relative"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                      Member {idx + 2} {idx < 3 ? '(Required)' : '(Optional 5th Member)'}
                    </span>

                    {members.length > 3 && idx === members.length - 1 && (
                      <button
                        type="button"
                        onClick={() => removeMemberField(idx)}
                        className="text-xs text-rose-600 hover:text-rose-800 flex items-center gap-1 font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Full name"
                        value={member.fullName}
                        onChange={(e) => handleMemberChange(idx, 'fullName', e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="student@college.edu"
                        value={member.email}
                        onChange={(e) => handleMemberChange(idx, 'email', e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                        Mobile Number
                      </label>
                      <input
                        type="tel"
                        placeholder="Mobile"
                        value={member.phone}
                        onChange={(e) => handleMemberChange(idx, 'phone', e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                        Department
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. CSE / IT"
                        value={member.department}
                        onChange={(e) => handleMemberChange(idx, 'department', e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <button
              type="submit"
              disabled={creatingTeam}
              className="w-full py-3.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-xl shadow-md transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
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
      />
    </div>
  );
}
