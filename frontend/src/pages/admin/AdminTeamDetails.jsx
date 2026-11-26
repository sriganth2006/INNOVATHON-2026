/**
 * AdminTeamDetails.jsx — Dedicated Deep-Dive Team Inspection Page (/admin/teams/:id).
 * Shows Team Details, Leader Info, Roster Members, Mentor Details, and Multi-Round Status.
 */

import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import teamService from '../../services/teamService';
import { toast } from 'react-hot-toast';
import {
  ArrowLeft,
  Users,
  Shield,
  GraduationCap,
  FileText,
  CheckCircle2,
  Clock,
  AlertCircle,
  Phone,
  Mail,
  School,
  Building,
  Calendar,
  DollarSign,
  Award,
  ExternalLink,
  RefreshCw,
  Lock,
  UserCheck,
} from 'lucide-react';

export default function AdminTeamDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const fetchDetails = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await teamService.getAdminTeamDetails(id);
      if (res.success) {
        setData(res.data);
      } else {
        setError(res.message || 'Team not found');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch team details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchDetails();
    }
  }, [id]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" />
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          Loading team profile...
        </p>
      </div>
    );
  }

  if (error || !data?.team) {
    return (
      <div className="max-w-3xl mx-auto py-12 px-4">
        <div className="bg-[#151E34] p-8 rounded-2xl border border-rose-500/30 shadow-sm text-center">
          <AlertCircle className="w-12 h-12 text-rose-400 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-white">Team Not Found</h2>
          <p className="text-sm text-slate-400 mt-1">{error || 'No matching team could be located.'}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to="/admin/teams"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-slate-800 text-white hover:bg-slate-700 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Teams Directory</span>
            </Link>
            <button
              onClick={fetchDetails}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 transition"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { team, submissions = [], payments = [], results = [] } = data;

  // Build unified member list (embedded teamMembers + any legacy members)
  const rosterMembers = [];
  if (Array.isArray(team.teamMembers) && team.teamMembers.length > 0) {
    team.teamMembers.forEach((m) => {
      rosterMembers.push({
        fullName: m.fullName,
        email: m.email,
        phone: m.phone || '—',
        department: m.department || '—',
        college: m.college || team.college || '—',
        year: m.year ? `Year ${m.year}` : '—',
      });
    });
  } else if (Array.isArray(team.members) && team.members.length > 0) {
    team.members.forEach((m) => {
      rosterMembers.push({
        fullName: m.fullName,
        email: m.email,
        phone: m.mobile || '—',
        department: m.department || '—',
        college: m.college || team.college || '—',
        year: m.year ? `Year ${m.year}` : '—',
      });
    });
  }

  // Round 1 Submission
  const r1Sub = submissions.find((s) => s.round === 1);
  const r2Sub = submissions.find((s) => s.round === 2);
  const r3Sub = submissions.find((s) => s.round === 3);

  // Round Payments
  const r2Payment = payments.find((p) => p.round === 'Round 2' || p.round === 2);
  const r3Payment = payments.find((p) => p.round === 'Round 3' || p.round === 3);

  // Round Results
  const r1Result = results.find((r) => r.round === 'Round 1' || r.round === 1);
  const r2Result = results.find((r) => r.round === 'Round 2' || r.round === 2);
  const r3Result = results.find((r) => r.round === 'Round 3' || r.round === 3);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Navigation & Breadcrumbs */}
      <div className="flex items-center justify-between">
        <Link
          to="/admin/teams"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-cyan-400 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Teams Directory</span>
        </Link>
        <button
          onClick={fetchDetails}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#0A0F1D] border border-slate-800 text-slate-300 hover:bg-slate-800 transition shadow-sm"
        >
          <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Team Profile Header Card */}
      <div className="bg-[#151E34] border border-slate-800 rounded-3xl p-6 sm:p-8 text-white shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                {team.teamId}
              </span>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/20">
                {team.domain || 'Unassigned Stream'}
              </span>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${
                  team.status === 'Selected' || team.status === 'Finalist' || team.status === 'Qualified for Next Round'
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                    : team.status === 'Not Selected'
                    ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                    : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                }`}
              >
                {team.status || 'Pending'}
              </span>
              {team.isLocked && (
                <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 border border-slate-700 inline-flex items-center gap-1">
                  <Lock className="w-3 h-3 text-amber-400" />
                  <span>Roster Locked</span>
                </span>
              )}
            </div>

            <h1 className="text-3xl font-extrabold text-white tracking-tight">
              {team.teamName}
            </h1>

            <div className="flex flex-wrap items-center gap-y-2 gap-x-6 text-xs text-slate-400 mt-3">
              <span className="flex items-center gap-1.5">
                <School className="w-4 h-4 text-slate-400" />
                {team.college || team.leader?.college || 'Institution Not Specified'}
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-slate-400" />
                Registered: {team.createdAt ? new Date(team.createdAt).toLocaleDateString() : '—'}
              </span>
              <span className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-slate-400" />
                {1 + rosterMembers.length} Members Total
              </span>
            </div>
          </div>

          <div className="bg-[#0A0F1D] border border-slate-800 rounded-2xl p-4 self-start md:self-auto min-w-[200px]">
            <p className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider">
              Current Active Round
            </p>
            <p className="text-2xl font-black text-cyan-400 mt-1">
              Round {team.currentRound || 1}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              Payment Status: <span className="font-semibold text-white capitalize">{team.paymentStatus || 'None'}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Two Column Grid: Leader & Mentor Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Team Leader Card */}
        <div className="bg-[#151E34] rounded-2xl border border-slate-800 shadow-sm p-6">
          <div className="flex items-center gap-2 pb-4 border-b border-slate-800">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-white text-base">Team Leader</h2>
              <p className="text-xs text-slate-400">Primary point of contact</p>
            </div>
          </div>

          <div className="space-y-3 mt-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Full Name</span>
              <span className="font-bold text-white text-sm">{team.leader?.fullName || '—'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Email Address</span>
              <span className="font-mono text-slate-300">{team.leader?.email || '—'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Mobile Phone</span>
              <span className="font-mono text-slate-300">{team.leader?.mobile || '—'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">College</span>
              <span className="text-slate-200 font-medium">{team.leader?.college || team.college || '—'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Department</span>
              <span className="text-slate-200 font-medium">{team.leader?.department || '—'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Academic Year</span>
              <span className="text-slate-200 font-medium">{team.leader?.year ? `Year ${team.leader.year}` : '—'}</span>
            </div>
          </div>
        </div>

        {/* Faculty Mentor Card */}
        <div className="bg-[#151E34] rounded-2xl border border-slate-800 shadow-sm p-6">
          <div className="flex items-center gap-2 pb-4 border-b border-slate-800">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-white text-base">Faculty Mentor</h2>
              <p className="text-xs text-slate-400">Institutional guide or advisor</p>
            </div>
          </div>

          <div className="space-y-3 mt-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Mentor Name</span>
              <span className="font-bold text-white text-sm">
                {team.mentorName || team.mentor?.fullName || 'Not Assigned'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Email Address</span>
              <span className="font-mono text-slate-300">
                {team.mentorEmail || team.mentor?.email || '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Contact Number</span>
              <span className="font-mono text-slate-300">
                {team.mentorPhone || team.mentor?.mobile || '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Department</span>
              <span className="text-slate-200 font-medium">
                {team.mentorDepartment || team.mentor?.department || '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">College / Institution</span>
              <span className="text-slate-200 font-medium">
                {team.mentorCollege || team.mentor?.college || team.mentor?.organization || team.college || '—'}
              </span>
            </div>
            {team.mentor?.mentorId && (
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Mentor ID (Legacy)</span>
                <span className="font-mono text-cyan-400 font-bold">{team.mentor.mentorId}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Team Members Roster */}
      <div className="bg-[#151E34] rounded-2xl border border-slate-800 shadow-sm p-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-white text-base">Team Members Roster</h2>
              <p className="text-xs text-slate-400">Registered student participants in this team</p>
            </div>
          </div>
          <span className="px-3 py-1 text-xs font-bold rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
            {1 + rosterMembers.length} / 5 Members
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0A0F1D] uppercase text-[10px] font-bold text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3">Full Name</th>
                <th className="py-2.5 px-3">Email Address</th>
                <th className="py-2.5 px-3">Phone</th>
                <th className="py-2.5 px-3">College</th>
                <th className="py-2.5 px-3">Department</th>
                <th className="py-2.5 px-3">Year</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {/* Leader Row */}
              <tr className="bg-cyan-950/20 font-medium">
                <td className="py-3 px-3">
                  <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400 font-bold text-[10px]">
                    Leader
                  </span>
                </td>
                <td className="py-3 px-3 font-bold text-white">{team.leader?.fullName || '—'}</td>
                <td className="py-3 px-3 font-mono text-slate-300">{team.leader?.email || '—'}</td>
                <td className="py-3 px-3 font-mono text-slate-400">{team.leader?.mobile || '—'}</td>
                <td className="py-3 px-3 text-slate-200 font-semibold">{team.leader?.college || team.college || '—'}</td>
                <td className="py-3 px-3 text-slate-300">{team.leader?.department || '—'}</td>
                <td className="py-3 px-3 text-slate-300">{team.leader?.year ? `Year ${team.leader.year}` : '—'}</td>
              </tr>

              {/* Other Members */}
              {rosterMembers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-6 text-center text-slate-500 italic">
                    No additional team members registered.
                  </td>
                </tr>
              ) : (
                rosterMembers.map((m, idx) => (
                  <tr key={idx} className="hover:bg-slate-800/40 transition">
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-semibold text-[10px]">
                        Member {idx + 1}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-semibold text-white">{m.fullName}</td>
                    <td className="py-3 px-3 font-mono text-slate-300">{m.email}</td>
                    <td className="py-3 px-3 font-mono text-slate-400">{m.phone}</td>
                    <td className="py-3 px-3 text-slate-200">{m.college || team.college || '—'}</td>
                    <td className="py-3 px-3 text-slate-300">{m.department}</td>
                    <td className="py-3 px-3 text-slate-300">{m.year}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Multi-Round Lifecycle Cards */}
      <div>
        <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">
          Multi-Round Participation & Status
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Round 1 Card */}
          <div className="bg-[#151E34] rounded-2xl border border-slate-800 shadow-sm p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold text-xs">
                    R1
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-sm">Round 1</h3>
                    <p className="text-[10px] text-slate-400">Concept Abstract (Free)</p>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded ${r1Result?.status === 'Selected'
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    : r1Result?.status === 'Not Selected'
                      ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                      : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                    }`}
                >
                  {r1Result?.status || (r1Sub ? 'Submitted' : 'Pending')}
                </span>
              </div>

              {r1Sub ? (
                <div className="mt-4 space-y-2.5 text-xs">
                  <div>
                    <span className="text-slate-400 text-[10px] uppercase font-bold">Project Title</span>
                    <p className="font-semibold text-white">{r1Sub.title || 'Untitled Concept'}</p>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px] uppercase font-bold">Abstract</span>
                    <p className="text-slate-300 line-clamp-3 mt-0.5">{r1Sub.abstract || 'No abstract text.'}</p>
                  </div>
                  {r1Sub.techStack && (
                    <div>
                      <span className="text-slate-400 text-[10px] uppercase font-bold">Tech Stack</span>
                      <p className="text-slate-300">{r1Sub.techStack}</p>
                    </div>
                  )}
                  {r1Sub.documentUrl && (
                    <div className="pt-2">
                      <a
                        href={r1Sub.documentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-cyan-400 hover:text-cyan-300 font-semibold"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>View Concept Document</span>
                      </a>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-8 text-center text-slate-500 text-xs italic">
                  No Round 1 concept submitted yet.
                </div>
              )}
            </div>
            <div className="mt-4 pt-3 border-t border-slate-800 text-[11px] text-slate-400 flex justify-between">
              <span>Fee: Free (₹0)</span>
              <span>Result: {r1Result?.status || 'Pending'}</span>
            </div>
          </div>

          {/* Round 2 Card */}
          <div className="bg-[#151E34] rounded-2xl border border-slate-800 shadow-sm p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center font-bold text-xs">
                    R2
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-sm">Round 2</h3>
                    <p className="text-[10px] text-slate-400">Technical Prototype</p>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded ${r2Result?.status === 'Finalist' || r2Result?.status === 'Selected'
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    : 'bg-slate-800 text-slate-300 border border-slate-700'
                    }`}
                >
                  {r2Result?.status || 'Awaiting'}
                </span>
              </div>

              <div className="mt-4 space-y-2.5 text-xs">
                {/* Payment status */}
                <div className="p-3 rounded-xl bg-[#0A0F1D] border border-slate-800">
                  <span className="text-slate-400 text-[10px] uppercase font-bold">Payment Status</span>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-bold text-white">
                      ₹{r2Payment?.amount || '—'}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded ${r2Payment?.status === 'verified'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : r2Payment?.status === 'rejected'
                          ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                          : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}
                    >
                      {r2Payment?.status || 'Not Paid'}
                    </span>
                  </div>
                  {r2Payment?.transactionId && (
                    <p className="font-mono text-[10px] text-slate-400 mt-1">
                      UTR: {r2Payment.transactionId}
                    </p>
                  )}
                </div>

                {r2Sub ? (
                  <div>
                    <span className="text-slate-400 text-[10px] uppercase font-bold">Prototype</span>
                    <p className="font-semibold text-white">{r2Sub.title || 'Prototype Submission'}</p>
                    {r2Sub.documentUrl && (
                      <a
                        href={r2Sub.documentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300 font-semibold mt-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>View Technical Architecture</span>
                      </a>
                    )}
                  </div>
                ) : (
                  <p className="text-slate-500 italic text-[11px]">Prototype not submitted yet.</p>
                )}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800 text-[11px] text-slate-400 flex justify-between">
              <span>Status: {team.currentRound >= 2 ? 'Active' : 'Locked'}</span>
              <span>Result: {r2Result?.status || 'Pending'}</span>
            </div>
          </div>

          {/* Round 3 Card */}
          <div className="bg-[#151E34] rounded-2xl border border-slate-800 shadow-sm p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center font-bold text-xs">
                    R3
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-sm">Round 3</h3>
                    <p className="text-[10px] text-slate-400">Grand Finale (Offline)</p>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded ${r3Result?.award === 'Winner'
                    ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                    : r3Result?.award === 'Runner-up'
                      ? 'bg-sky-500/10 text-sky-300 border border-sky-500/20'
                      : r3Result?.status === 'Finalist'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'bg-slate-800 text-slate-300 border border-slate-700'
                    }`}
                >
                  {r3Result?.award || r3Result?.status || 'Awaiting'}
                </span>
              </div>

              <div className="mt-4 space-y-2.5 text-xs">
                {/* Round 3 Payment status */}
                <div className="p-3 rounded-xl bg-[#0A0F1D] border border-slate-800">
                  <span className="text-slate-400 text-[10px] uppercase font-bold">Finale Registration</span>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-bold text-white">
                      ₹{r3Payment?.amount || '—'}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded ${r3Payment?.status === 'verified'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}
                    >
                      {r3Payment?.status || 'Not Paid'}
                    </span>
                  </div>
                  {r3Payment?.transactionId && (
                    <p className="font-mono text-[10px] text-slate-400 mt-1">
                      UTR: {r3Payment.transactionId}
                    </p>
                  )}
                </div>

                {r3Result?.award && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 flex items-center gap-2">
                    <Award className="w-5 h-5 text-amber-400 flex-shrink-0" />
                    <div>
                      <p className="font-bold text-xs">Official Distinction</p>
                      <p className="text-sm font-black">{r3Result.award}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800 text-[11px] text-slate-400 flex justify-between">
              <span>Venue: SRIT Campus</span>
              <span>Award: {r3Result?.award || '—'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
