/**
 * StudentSubmissionsPage.jsx — Submissions Hub for INNOVATHON 2026 Student Portal.
 * Features a comprehensive Round Details section outlining submission deliverables for all 3 rounds:
 * - Round 1: Idea Submission (manual text entry abstract only, no PDF, no tech stack)
 * - Round 2: Idea Evaluation (PDF proposal document only, max 25 MB, ₹1,500 payment gated)
 * - Round 3: Grand Finale (24-hour on-campus physical hackathon, 08:30 AM IST reporting)
 * Theme: Sky Blue & White modern, minimal, premium design.
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import submissionService from '../../services/submissionService';
import paymentService from '../../services/paymentService';
import settingsService from '../../services/settingsService';
import teamService from '../../services/teamService';
import Round1SubmissionModal from './Round1SubmissionModal';
import SubmissionCountdown, { getSubmissionWindowStatus, formatToIST } from '../../components/common/SubmissionCountdown';
import { toast } from 'react-hot-toast';
import {
  FileText,
  Code2,
  MapPin,
  Lock,
  Clock,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Download,
  Edit3,
  RefreshCw,
  ArrowRight,
  Layers,
  ChevronRight,
  HelpCircle,
  Sparkles,
  Check,
  FileCheck,
} from 'lucide-react';

export default function StudentSubmissionsPage() {
  const [loading, setLoading] = useState(true);
  const [round1Sub, setRound1Sub] = useState(null);
  const [round2Sub, setRound2Sub] = useState(null);
  const [round2Eligibility, setRound2Eligibility] = useState({ isEligible: false, reason: '' });
  const [paymentData, setPaymentData] = useState(null);
  const [teamData, setTeamData] = useState(null);
  const [eventSchedule, setEventSchedule] = useState(null);
  const [showRound1Modal, setShowRound1Modal] = useState(false);

  const fetchSubmissionsData = async (isBackground = false) => {
    if (!isBackground) setLoading(true);
    try {
      const [r1Res, r2Res, payRes, teamRes, scheduleRes] = await Promise.all([
        submissionService.getMyTeamSubmission().catch(() => ({ success: false })),
        submissionService.getMyTeamRound2Submission().catch(() => ({ success: false })),
        paymentService.getMyTeamPayment().catch(() => ({ success: false })),
        teamService.getMyTeam().catch(() => ({ success: false })),
        settingsService.getEventSchedule().catch(() => ({ success: false })),
      ]);

      if (r1Res.success && r1Res.data) {
        setRound1Sub(r1Res.data);
      }
      if (r2Res.success && r2Res.data) {
        if (r2Res.data.submission) {
          setRound2Sub({ hasSubmitted: true, submission: r2Res.data.submission });
        }
        setRound2Eligibility({
          isEligible: Boolean(r2Res.data.isEligible),
          reason: r2Res.data.ineligibilityReason || '',
        });
      }
      if (payRes.success && payRes.data) {
        setPaymentData(payRes.data);
      }
      if (teamRes.success && teamRes.data) {
        setTeamData(teamRes.data);
      }
      if (scheduleRes.success && scheduleRes.data?.eventSchedule) {
        setEventSchedule(scheduleRes.data.eventSchedule);
      }
    } catch (err) {
      if (!isBackground) {
        toast.error('Failed to load submissions overview.');
      }
    } finally {
      if (!isBackground) setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmissionsData();

    // Auto-refresh every 8s in background to sync admin shortlist/rejection decisions
    const interval = setInterval(() => {
      fetchSubmissionsData(true);
    }, 8000);

    const handleFocus = () => {
      fetchSubmissionsData(true);
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  const handleDownloadR1Document = async (subId, filename) => {
    try {
      toast.loading('Downloading document...', { id: 'dl' });
      const response = await submissionService.downloadDocument(subId);
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename || 'round1-document.pdf');
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success('Document downloaded', { id: 'dl' });
    } catch {
      toast.error('Failed to download document', { id: 'dl' });
    }
  };

  const handleDownloadR2Document = async (subId, filename) => {
    try {
      toast.loading('Downloading proposal...', { id: 'dl' });
      const response = await submissionService.downloadDocument(subId);
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename || 'round2-proposal.pdf');
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success('Proposal downloaded', { id: 'dl' });
    } catch {
      toast.error('Failed to download proposal', { id: 'dl' });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-8 h-8 animate-spin text-sky-500" />
          <p className="text-xs text-slate-500 font-medium">Loading submissions overview...</p>
        </div>
      </div>
    );
  }

  const isLeader = teamData?.isLeader;
  const isPaymentVerified = paymentData?.paymentStatus === 'Verified';
  const r1Window = getSubmissionWindowStatus(eventSchedule?.round1StartDate, eventSchedule?.round1EndDate);
  const r2Window = getSubmissionWindowStatus(eventSchedule?.round2StartDate, eventSchedule?.round2EndDate);

  const calculateTotalMembers = (team) => {
    if (!team) return 0;
    if (typeof team.totalMemberCount === 'number') return team.totalMemberCount;
    const embeddedCount = Array.isArray(team.teamMembers) ? team.teamMembers.length : 0;
    let userMembersCount = 1;
    if (Array.isArray(team.members) && team.members.length > 0) {
      const leaderIdStr = (team.leader?._id || team.leader || '').toString();
      const distinct = new Set(team.members.map((m) => (m?._id || m || '').toString()).filter(Boolean));
      if (leaderIdStr) distinct.add(leaderIdStr);
      userMembersCount = distinct.size;
    }
    return Math.max(userMembersCount, 1 + embeddedCount);
  };

  const totalMemberCount = teamData?.hasTeam ? calculateTotalMembers(teamData.team) : 0;
  const minRequired = teamData?.teamSize?.min || 3;
  const maxCapacity = teamData?.teamSize?.max || 4;
  const isTeamSizeSufficient = totalMemberCount >= minRequired;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* ── PAGE HEADER ──────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <Layers className="w-4 h-4" />
            <span>Hackathon Milestones &amp; Submissions</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Submissions &amp; Round Guidelines
          </h1>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Review detailed submission instructions, submission formats, and live deadlines for each hackathon round.
          </p>
        </div>
      </div>

      {/* ── ROUND DETAILS SECTION ────────────────────────────────────── */}
      <div className="bg-[#151E34] border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-400 mb-1">
            <Sparkles className="w-4 h-4" />
            <span>What to Submit in Each Round</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
            Round-by-Round Deliverables &amp; Requirements
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Understand the submission method, content requirements, and eligibility conditions before submitting.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: Round 1 */}
          <div className="p-5 rounded-2xl bg-[#0A0F1D] border border-slate-800 flex flex-col justify-between space-y-4 hover:border-cyan-400/40 transition">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/30">
                  Round 1: Idea Submission
                </span>
                <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
                  FREE
                </span>
              </div>
              <h3 className="text-base font-bold text-white">Idea Abstract (Text Only)</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Describe your project idea, the specific problem being addressed, your proposed solution, and who will benefit from it.
              </p>

              <div className="space-y-1.5 pt-2 border-t border-slate-800 text-[11px]">
                <div className="flex items-center gap-2 text-slate-300">
                  <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span><strong>Method:</strong> Single Idea Abstract textarea</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span><strong>Length:</strong> 20 to 3,000 characters</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span><strong>No PDF upload:</strong> Text-only submission</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span><strong>Eligibility:</strong> Min 4 members (Faculty mentor optional)</span>
                </div>
              </div>
            </div>

            <div className="pt-2">
              {round1Sub?.hasSubmitted ? (
                <span className="inline-flex items-center text-xs font-bold text-emerald-400 gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  Submitted &amp; Under Review
                </span>
              ) : (
                <span className="text-[11px] text-slate-400">
                  Submit via the Round 1 card below
                </span>
              )}
            </div>
          </div>

          {/* Card 2: Round 2 */}
          <div className="p-5 rounded-2xl bg-[#0A0F1D] border border-slate-800 flex flex-col justify-between space-y-4 hover:border-cyan-400/40 transition">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/30">
                  Round 2: Idea Evaluation
                </span>
                <span className="text-[10px] font-mono font-bold text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/30">
                  ₹1,500 Fee
                </span>
              </div>
              <h3 className="text-base font-bold text-white">Technical Proposal (PDF Only)</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Shortlisted teams upload a detailed PDF proposal document covering architecture, technology stack, target users, and MVP roadmap.
              </p>

              <div className="space-y-1.5 pt-2 border-t border-slate-800 text-[11px]">
                <div className="flex items-center gap-2 text-slate-300">
                  <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span><strong>Method:</strong> Proposal PDF &amp; Payment Screenshot</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span><strong>Limits:</strong> PDF max 25 MB, Screenshot max 5 MB</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span><strong>Workflow:</strong> Both files submitted together</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span><strong>Eligibility:</strong> Round 1 Shortlisted Teams</span>
                </div>
              </div>
            </div>

            <div className="pt-2">
              {round2Eligibility.isEligible ? (
                <Link
                  to="/student/round2"
                  className="inline-flex items-center text-xs font-bold text-cyan-400 hover:text-cyan-300 gap-1.5"
                >
                  <span>{round2Sub?.hasSubmitted ? 'View / Update Round 2' : 'Open Round 2 Portal'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              ) : (
                <span className="text-[11px] text-amber-400 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  Locked for Round 1 Shortlisted Teams
                </span>
              )}
            </div>
          </div>

          {/* Card 3: Round 3 */}
          <div className="p-5 rounded-2xl bg-[#0A0F1D] border border-slate-800 flex flex-col justify-between space-y-4 hover:border-amber-400/40 transition">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30">
                  Round 3: Grand Finale
                </span>
                <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
                  Zero Extra Fee
                </span>
              </div>
              <h3 className="text-base font-bold text-white">24-Hour Physical Hackathon</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Finalist teams build and demonstrate their working software/hardware prototypes live before an expert industry evaluation jury.
              </p>

              <div className="space-y-1.5 pt-2 border-t border-slate-800 text-[11px]">
                <div className="flex items-center gap-2 text-slate-300">
                  <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span><strong>Format:</strong> On-site physical hackathon</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span><strong>Reporting:</strong> 08:30 AM IST sharp</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span><strong>Venue:</strong> SRIT Campus, Coimbatore</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span><strong>Deliverable:</strong> Working demo + jury pitch</span>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <Link
                to="/student/round3"
                className="inline-flex items-center text-xs font-bold text-amber-400 hover:text-amber-300 gap-1.5"
              >
                <span>View On-Campus Logistics</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* ── WORKFLOW & SUBMISSION CARDS ──────────────────────────────── */}
      <div className="grid grid-cols-1 gap-8">
        {/* ── ROUND 1 WORKFLOW CARD ────────────────────────────────────── */}
        <div className="bg-[#151E34] border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
          <SubmissionCountdown
            startDate={eventSchedule?.round1StartDate}
            endDate={eventSchedule?.round1EndDate}
            roundName="Round 1 Idea Submission"
          />

          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-cyan-400 uppercase tracking-wider mb-1">
                <FileText className="w-4 h-4" />
                <span>Round 1: Idea Submission (FREE)</span>
              </div>
              <h2 className="text-xl font-bold text-white">
                {round1Sub?.hasSubmitted ? (round1Sub?.submission?.title || 'Idea Abstract Submitted') : 'Idea Abstract Submission'}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Describe the problem statement, proposed solution, innovation, and target beneficiaries directly via manual text entry.
              </p>
            </div>

              <div>
                {round1Sub?.hasSubmitted ? (
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                      Submitted
                    </span>
                    {r1Window.status === 'OPEN' ? (
                      <button
                        type="button"
                        onClick={() => setShowRound1Modal(true)}
                        className="inline-flex items-center px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950 text-xs font-bold transition shadow-md shadow-cyan-500/25 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5 mr-1.5" />
                        Edit Abstract
                      </button>
                    ) : (
                      <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-800 text-slate-400 border border-slate-700">
                        Editing Closed
                      </span>
                    )}
                  </div>
                ) : (
                  r1Window.status === 'OPEN' ? (
                    <button
                      type="button"
                      onClick={() => setShowRound1Modal(true)}
                      className="inline-flex items-center px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950 text-xs font-bold transition shadow-lg shadow-cyan-500/25 cursor-pointer"
                    >
                      <FileText className="w-4 h-4 mr-1.5" />
                      Submit Abstract
                    </button>
                  ) : (
                    <span className="px-3.5 py-1.5 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/30 text-xs font-semibold">
                      Submission Closed
                    </span>
                  )
                )}
              </div>
          </div>

          {round1Sub?.hasSubmitted && round1Sub?.submission ? (
            <div className="space-y-4 text-xs">
              {round1Sub.submission?.title && (
                <div className="bg-[#0A0F1D] p-4 rounded-2xl border border-slate-800 space-y-1">
                  <span className="text-[11px] uppercase font-bold text-cyan-400 tracking-wider">
                    Project Title
                  </span>
                  <p className="text-white font-semibold text-base">
                    {round1Sub.submission.title}
                  </p>
                </div>
              )}

              {round1Sub.submission?.problemStatement && (
                <div className="bg-[#0A0F1D] p-4 rounded-2xl border border-slate-800 space-y-1">
                  <span className="text-[11px] uppercase font-bold text-cyan-400 tracking-wider">
                    Problem Statement
                  </span>
                  <p className="text-slate-300 leading-relaxed whitespace-pre-line text-xs">
                    {round1Sub.submission.problemStatement}
                  </p>
                </div>
              )}

              {round1Sub.submission?.proposedSolution && (
                <div className="bg-[#0A0F1D] p-4 rounded-2xl border border-slate-800 space-y-1">
                  <span className="text-[11px] uppercase font-bold text-cyan-400 tracking-wider">
                    Proposed Solution
                  </span>
                  <p className="text-slate-300 leading-relaxed whitespace-pre-line text-xs">
                    {round1Sub.submission.proposedSolution}
                  </p>
                </div>
              )}

              <div className="bg-[#0A0F1D] p-5 rounded-2xl border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase font-bold text-cyan-400 tracking-wider">
                    Idea Abstract
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    {round1Sub.submission?.abstract?.length || 0} characters
                  </span>
                </div>
                <p className="text-slate-200 leading-relaxed whitespace-pre-line text-sm">
                  {round1Sub.submission?.abstract}
                </p>
              </div>

              {round1Sub.submission?.files?.length > 0 && (
                <div className="pt-2 flex items-center gap-3">
                  <button
                    onClick={() =>
                      handleDownloadR1Document(
                        round1Sub.submission?._id,
                        round1Sub.submission?.files?.[0]?.originalName
                      )
                    }
                    className="inline-flex items-center px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition"
                  >
                    <Download className="w-3.5 h-3.5 mr-1.5 text-cyan-400" />
                    Download Legacy Document ({round1Sub.submission?.files?.[0]?.originalName})
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs text-slate-400 p-5 bg-[#0A0F1D] rounded-2xl border border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-slate-300 font-semibold text-sm">No abstract submitted yet for your team.</p>
                  <p className="text-slate-400 text-xs mt-0.5">
                    Round 1 idea submission is completely free. Describe your project title, problem statement, solution, abstract, and optionally attach a concept PDF.
                  </p>
                </div>
                {r1Window.status === 'OPEN' ? (
                  <button
                    type="button"
                    onClick={() => setShowRound1Modal(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950 font-bold text-xs shadow-md shadow-cyan-500/25 transition cursor-pointer shrink-0"
                  >
                    <FileText className="w-4 h-4" />
                    <span>Submit Idea Abstract Now</span>
                  </button>
                ) : (
                  <span className="px-4 py-2 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/30 text-xs font-semibold shrink-0">
                    Round 1 Deadline Closed
                  </span>
                )}
              </div>

              {/* Helpful Pre-Submission Status Checks */}
              <div className="pt-3 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#151E34] border border-slate-800">
                  <div className="flex items-center gap-2 text-slate-300">
                    <span className="w-2 h-2 rounded-full bg-cyan-400" />
                    <span>Team Roster Status</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`font-mono font-bold ${isTeamSizeSufficient ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {totalMemberCount} / {maxCapacity} Members
                    </span>
                    {!isTeamSizeSufficient && (
                      <Link
                        to="/student/team"
                        className="text-cyan-400 hover:text-cyan-300 font-semibold underline underline-offset-2 ml-1"
                      >
                        Add &rarr;
                      </Link>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#151E34] border border-slate-800">
                  <div className="flex items-center gap-2 text-slate-300">
                    <span className="w-2 h-2 rounded-full bg-cyan-400" />
                    <span>Submission Permission</span>
                  </div>
                  <span className="font-semibold text-slate-200">
                    {isLeader ? (
                      <span className="text-emerald-400 font-bold">Team Leader (Authorized)</span>
                    ) : (
                      <span className="text-slate-400">Leader: {teamData?.team?.leader?.fullName || 'Team Leader'}</span>
                    )}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── ROUND 2 WORKFLOW CARD ────────────────────────────────────── */}
        <div className="bg-[#151E34] border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
          <SubmissionCountdown
            startDate={eventSchedule?.round2StartDate}
            endDate={eventSchedule?.round2EndDate}
            roundName="Round 2 Idea Evaluation"
          />

          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-cyan-400 uppercase tracking-wider mb-1">
                <Code2 className="w-4 h-4" />
                <span>Round 2: Idea Evaluation</span>
              </div>
              <h2 className="text-xl font-bold text-white">
                {round2Sub?.hasSubmitted ? 'Technical Proposal Document Submitted' : 'Technical Proposal PDF Submission'}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Upload your comprehensive proposal PDF including technology stack, architecture diagrams, target users, and MVP roadmap.
              </p>
            </div>

            <div>
              {round2Eligibility.isEligible ? (
                r2Window.status === 'CLOSED' ? (
                  <span className="inline-flex items-center px-4 py-2 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/30 text-xs font-semibold">
                    <Clock className="w-3.5 h-3.5 mr-1.5 text-rose-400" />
                    Round 2 Deadline Closed
                  </span>
                ) : (
                  <Link
                    to="/student/round2"
                    className="inline-flex items-center px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950 text-xs font-bold transition shadow-lg shadow-cyan-500/25"
                  >
                    <FileCheck className="w-4 h-4 mr-1.5" />
                    {round2Sub?.hasSubmitted ? 'View / Update Round 2 Submission' : 'Open Round 2 Submission'}
                    <ChevronRight className="w-3.5 h-3.5 ml-1" />
                  </Link>
                )
              ) : (
                <span className="inline-flex items-center px-4 py-2 rounded-xl bg-slate-800 text-slate-400 border border-slate-700 text-xs font-semibold">
                  <Lock className="w-3.5 h-3.5 mr-1.5 text-amber-400" />
                  Round 1 Shortlist Required
                </span>
              )}
            </div>
          </div>

          {!round2Eligibility.isEligible ? (
            <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-center gap-3 text-xs text-amber-300">
              <Lock className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <span className="font-bold">Eligibility Notice: </span>
                {round2Eligibility.reason || 'Round 2 submission and registration payment are reserved exclusively for teams shortlisted from Round 1.'}
              </div>
            </div>
          ) : round2Sub?.hasSubmitted ? (
            <div className="p-4 rounded-2xl bg-[#0A0F1D] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <span className="font-bold text-white block">
                    {round2Sub.submission?.fileName || round2Sub.submission?.files?.[0]?.originalName || 'Round 2 Proposal PDF'}
                  </span>
                  <span className="text-slate-400 text-[11px]">
                    Status: <strong className="text-cyan-400">{round2Sub.submission?.status || 'Submitted'}</strong> • Submitted {round2Sub.submission?.submittedAt || round2Sub.submission?.createdAt ? new Date(round2Sub.submission?.submittedAt || round2Sub.submission?.createdAt).toLocaleDateString('en-IN') : 'Recently'}
                  </span>
                </div>
              </div>
              <Link
                to="/student/round2"
                className="inline-flex items-center px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold transition"
              >
                <span>View Full Submission Details</span>
                <ChevronRight className="w-3.5 h-3.5 ml-1" />
              </Link>
            </div>
          ) : (
            <div className="text-xs text-slate-400 p-4 bg-[#0A0F1D] rounded-2xl border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-emerald-400 font-semibold">Your team is shortlisted for Round 2!</span>
                <p className="text-slate-400 text-[11px] mt-0.5">Pay the ₹1,500 registration fee and upload your technical proposal PDF and payment proof together.</p>
              </div>
              <Link
                to="/student/round2"
                className="inline-flex items-center px-4 py-2 bg-gradient-to-r from-sky-500 to-cyan-500 text-slate-950 font-bold rounded-xl text-xs hover:from-sky-400 hover:to-cyan-400 transition shadow shrink-0"
              >
                Go to Round 2 Form &rarr;
              </Link>
            </div>
          )}
        </div>

        {/* ── ROUND 3 WORKFLOW CARD ────────────────────────────────────── */}
        <div className="bg-[#151E34] border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider mb-1">
                <MapPin className="w-4 h-4" />
                <span>Round 3: Grand Finale &amp; On-Site Hackathon</span>
              </div>
              <h2 className="text-xl font-bold text-white">
                24-Hour Physical Hackathon &amp; Jury Evaluation
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Finalist teams build and demonstrate working software/hardware prototypes live before an expert industry evaluation jury.
              </p>
            </div>

            <div>
              <Link
                to="/student/round3"
                className="inline-flex items-center px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold transition"
              >
                <MapPin className="w-4 h-4 mr-1.5 text-amber-400" />
                View Venue Logistics
                <ChevronRight className="w-3.5 h-3.5 ml-1" />
              </Link>
            </div>
          </div>

          <div className="p-4 bg-[#0A0F1D] rounded-2xl border border-slate-800 text-xs text-slate-300 space-y-1.5">
            <div className="font-bold text-white flex items-center gap-2">
              <span>Sri Ramakrishna Institute of Technology, Coimbatore</span>
              <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/30">
                Reporting: 08:30 AM IST
              </span>
            </div>
            <p className="text-slate-400 leading-relaxed">
              Zero additional registration fee for Round 3 finalists. Reporting instructions, Wi-Fi access, hardware benches, and presentation guidelines are accessible in the on-site portal.
            </p>
          </div>
        </div>
      </div>

      {/* Round 1 Concept Submission Modal */}
      <Round1SubmissionModal
        isOpen={showRound1Modal}
        onClose={() => setShowRound1Modal(false)}
        existingSubmission={round1Sub?.submission}
        onSuccess={fetchSubmissionsData}
        submissionWindow={r1Window}
        isLeader={isLeader}
        teamData={teamData}
      />
    </div>
  );
}
