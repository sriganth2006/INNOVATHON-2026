/**
 * Round1SubmissionModal.jsx — Modal component for Round 1 Idea Submission:
 * - Manual text entry ONLY:
 *   1. Project Title (required, 3-150 chars)
 *   2. Problem Statement (required, 10-3000 chars)
 *   3. Proposed Solution (required, 10-3000 chars)
 *   4. Idea Abstract (required, 20-3000 chars)
 * - Live character counters for textareas
 * - Clear validation messages and loading indicator
 * - Disables submit button while submitting
 * - Team roster lock notice & deadline-aware submission
 * - Taste 2.5.1 dark styling (Midnight navy, dark slate, electric cyan)
 */

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import submissionService from '../../services/submissionService';
import { toast } from 'react-hot-toast';
import {
  FileText,
  AlertTriangle,
  X,
  Lock,
  Info,
  Send,
  Save,
  CheckCircle2,
  RefreshCw,
  Upload,
  Paperclip,
  FileUp,
  Users,
} from 'lucide-react';

export default function Round1SubmissionModal({
  isOpen,
  onClose,
  existingSubmission,
  onSuccess,
  submissionWindow,
  isLeader = true,
  teamData = null,
}) {
  const isEditMode = !!existingSubmission;
  const isWindowClosed = submissionWindow?.status === 'CLOSED';
  const isWindowNotStarted = submissionWindow?.status === 'NOT_STARTED';

  const calculateTotalMembers = (team) => {
    if (!team) return 1;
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

  const totalMemberCount = teamData?.team
    ? calculateTotalMembers(teamData.team)
    : (typeof teamData?.totalMemberCount === 'number' ? teamData.totalMemberCount : 1);
  const minRequired = teamData?.teamSize?.min || 3;
  const isTeamSizeSufficient = totalMemberCount >= minRequired;

  const [title, setTitle] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [proposedSolution, setProposedSolution] = useState('');
  const [abstract, setAbstract] = useState('');
  const [documentFile, setDocumentFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (existingSubmission) {
      setTitle(existingSubmission.title || '');
      setProblemStatement(existingSubmission.problemStatement || '');
      setProposedSolution(existingSubmission.proposedSolution || '');
      setAbstract(existingSubmission.abstract || '');
      setDocumentFile(null);
    } else {
      setTitle('');
      setProblemStatement('');
      setProposedSolution('');
      setAbstract('');
      setDocumentFile(null);
    }
  }, [existingSubmission, isOpen]);

  if (!isOpen) return null;

  const abstractLength = abstract.length;
  const problemLength = problemStatement.length;
  const solutionLength = proposedSolution.length;

  const isAbstractMinMet = abstractLength >= 20;
  const isAbstractMaxMet = abstractLength <= 3000;

  const isProblemMinMet = problemLength >= 10;
  const isProblemMaxMet = problemLength <= 3000;

  const isSolutionMinMet = solutionLength >= 10;
  const isSolutionMaxMet = solutionLength <= 3000;

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isWindowNotStarted) {
      toast.error('Round 1 submissions have not opened yet according to the event schedule.');
      return;
    }

    if (isWindowClosed) {
      toast.error('Round 1 submission window has closed. Modifications are no longer accepted.');
      return;
    }

    // 1. Validate Project Title
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      toast.error('Project Title is required.');
      return;
    }
    if (trimmedTitle.length < 3) {
      toast.error('Project Title must be at least 3 characters.');
      return;
    }
    if (trimmedTitle.length > 150) {
      toast.error('Project Title cannot exceed 150 characters.');
      return;
    }

    // 2. Validate Problem Statement
    const trimmedProblem = problemStatement.trim();
    if (!trimmedProblem) {
      toast.error('Problem Statement is required.');
      return;
    }
    if (trimmedProblem.length < 10) {
      toast.error('Problem Statement must be at least 10 characters.');
      return;
    }
    if (trimmedProblem.length > 3000) {
      toast.error('Problem Statement cannot exceed 3,000 characters.');
      return;
    }

    // 3. Validate Proposed Solution
    const trimmedSolution = proposedSolution.trim();
    if (!trimmedSolution) {
      toast.error('Proposed Solution is required.');
      return;
    }
    if (trimmedSolution.length < 10) {
      toast.error('Proposed Solution must be at least 10 characters.');
      return;
    }
    if (trimmedSolution.length > 3000) {
      toast.error('Proposed Solution cannot exceed 3,000 characters.');
      return;
    }

    // 4. Validate Idea Abstract
    const trimmedAbstract = abstract.trim();
    if (!trimmedAbstract) {
      toast.error('Idea Abstract is required.');
      return;
    }
    if (trimmedAbstract.length < 20) {
      toast.error('Idea Abstract must be at least 20 characters.');
      return;
    }
    if (trimmedAbstract.length > 3000) {
      toast.error('Idea Abstract cannot exceed 3,000 characters.');
      return;
    }

    setSubmitting(true);
    try {
      let payload;
      if (documentFile) {
        const formData = new FormData();
        formData.append('title', trimmedTitle);
        formData.append('problemStatement', trimmedProblem);
        formData.append('proposedSolution', trimmedSolution);
        formData.append('abstract', trimmedAbstract);
        formData.append('document', documentFile);
        payload = formData;
      } else {
        payload = {
          title: trimmedTitle,
          problemStatement: trimmedProblem,
          proposedSolution: trimmedSolution,
          abstract: trimmedAbstract,
        };
      }

      let res;
      if (isEditMode) {
        res = await submissionService.editRound1(payload);
      } else {
        res = await submissionService.submitRound1(payload);
      }

      if (res && res.success) {
        toast.success(res.message || (isEditMode ? 'Round 1 abstract updated successfully!' : 'Round 1 abstract submitted successfully!'));
        if (onSuccess) onSuccess();
        onClose();
      } else {
        toast.error(res?.message || 'Submission failed. Please verify your details.');
      }
    } catch (err) {
      const errorMsg =
        err.response?.data?.message ||
        err.response?.data?.errors?.[0]?.msg ||
        err.message ||
        'Submission failed. Please check your connection and try again.';
      toast.error(errorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#151E34] border border-slate-800 rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl my-8 text-white animate-fadeIn max-h-[92vh] overflow-y-auto relative">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center space-x-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-1">
              <FileText className="w-4 h-4" />
              <span>Round 1: Idea Submission</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-white">
              {isEditMode ? 'Edit Round 1 Abstract' : 'Submit Round 1 Abstract'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/60 transition disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Non-Leader Guard Banner */}
        {!isLeader && (
          <div className="mt-4 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-start space-x-2.5">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-400" />
            <div>
              <span className="font-bold text-white">Team Member Notice:</span> You are currently viewing this form as a team member. In accordance with hackathon rules, only your Team Leader ({teamData?.team?.leader?.fullName || 'Team Leader'}) can officially submit the abstract. You can prepare and discuss the draft here.
            </div>
          </div>
        )}

        {/* Team Size Warning Banner */}
        {!isTeamSizeSufficient && (
          <div className="mt-4 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start space-x-2.5">
              <Users className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-400" />
              <div>
                <span className="font-bold text-white">Team Minimum ({minRequired} Members):</span> Your team currently has {totalMemberCount} of {minRequired} required members. Add your teammates under My Team to submit.
              </div>
            </div>
            <Link
              to="/student/team"
              onClick={onClose}
              className="inline-flex items-center px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] shrink-0 transition"
            >
              Go to My Team &rarr;
            </Link>
          </div>
        )}

        {/* Warning / Notice Banner */}
        {!isEditMode ? (
          <div className="mt-4 p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-200 text-xs flex items-start space-x-2.5">
            <Lock className="w-4 h-4 flex-shrink-0 mt-0.5 text-cyan-400" />
            <div>
              <span className="font-bold text-white">Team Roster Lock Notice:</span> Submitting your Round 1 idea abstract will lock your team roster for evaluation. No further members may be added or removed.
            </div>
          </div>
        ) : (
          <div className="mt-4 p-3.5 rounded-xl bg-slate-800/60 border border-slate-700 text-slate-300 text-xs flex items-start space-x-2.5">
            <Info className="w-4 h-4 flex-shrink-0 mt-0.5 text-cyan-400" />
            <div>
              <span className="font-bold text-white">Submission Revision:</span> Updating your idea abstract resets your submission status to <strong>Under Review</strong>.
            </div>
          </div>
        )}

        {/* Submission Window Alerts */}
        {isWindowNotStarted && (
          <div className="mt-4 p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-center space-x-2 text-xs text-amber-300">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Round 1 submissions have not opened yet according to the event schedule.</span>
          </div>
        )}
        {isWindowClosed && (
          <div className="mt-4 p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center space-x-2 text-xs text-rose-300">
            <Lock className="w-4 h-4 text-rose-400 shrink-0" />
            <span>Round 1 submission window has closed. Modifications are no longer accepted.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5 text-xs">
          {/* Project Title */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-semibold uppercase text-slate-300 text-xs">
                Project Title <span className="text-rose-400">*</span>
              </label>
              <span className="text-[11px] font-mono text-slate-400">
                {title.length}/150
              </span>
            </div>
            <input
              type="text"
              required
              maxLength={150}
              placeholder="e.g. Next-Gen Decentralized IoT Energy Grid"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-[#0A0F1D] border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 transition"
            />
          </div>

          {/* Problem Statement */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-semibold uppercase text-slate-300 text-xs">
                Problem Statement <span className="text-rose-400">*</span>
              </label>
              <div className="flex items-center gap-2">
                <span
                  className={`text-[11px] font-mono font-medium ${
                    problemLength === 0
                      ? 'text-slate-400'
                      : !isProblemMinMet
                      ? 'text-amber-400 font-semibold'
                      : isProblemMaxMet
                      ? 'text-emerald-400 font-semibold'
                      : 'text-rose-400 font-semibold'
                  }`}
                >
                  {problemLength}/3000 chars
                </span>
                {isProblemMinMet && isProblemMaxMet && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                )}
              </div>
            </div>
            <textarea
              required
              rows={3}
              minLength={10}
              maxLength={3000}
              placeholder="Clearly describe the problem or challenge your project addresses, including who is affected and why existing solutions are inadequate..."
              value={problemStatement}
              onChange={(e) => setProblemStatement(e.target.value)}
              className="w-full bg-[#0A0F1D] border border-slate-700 rounded-xl p-3.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 transition leading-relaxed"
            />
            <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
              <span>Specific problem, current limitations, and target beneficiaries.</span>
              {!isProblemMinMet && problemLength > 0 && (
                <span className="text-amber-400 font-medium">
                  {10 - problemLength} more characters required
                </span>
              )}
            </div>
          </div>

          {/* Proposed Solution */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-semibold uppercase text-slate-300 text-xs">
                Proposed Solution <span className="text-rose-400">*</span>
              </label>
              <div className="flex items-center gap-2">
                <span
                  className={`text-[11px] font-mono font-medium ${
                    solutionLength === 0
                      ? 'text-slate-400'
                      : !isSolutionMinMet
                      ? 'text-amber-400 font-semibold'
                      : isSolutionMaxMet
                      ? 'text-emerald-400 font-semibold'
                      : 'text-rose-400 font-semibold'
                  }`}
                >
                  {solutionLength}/3000 chars
                </span>
                {isSolutionMinMet && isSolutionMaxMet && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                )}
              </div>
            </div>
            <textarea
              required
              rows={3}
              minLength={10}
              maxLength={3000}
              placeholder="Explain your proposed technological solution, core methodology, and how it solves the stated problem..."
              value={proposedSolution}
              onChange={(e) => setProposedSolution(e.target.value)}
              className="w-full bg-[#0A0F1D] border border-slate-700 rounded-xl p-3.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 transition leading-relaxed"
            />
            <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
              <span>Key technical solution approach and methodology.</span>
              {!isSolutionMinMet && solutionLength > 0 && (
                <span className="text-amber-400 font-medium">
                  {10 - solutionLength} more characters required
                </span>
              )}
            </div>
          </div>

          {/* Idea Abstract */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-semibold uppercase text-slate-300 text-xs">
                Idea Abstract <span className="text-rose-400">*</span>
              </label>
              <div className="flex items-center gap-2">
                <span
                  className={`text-[11px] font-mono font-medium ${
                    abstractLength === 0
                      ? 'text-slate-400'
                      : !isAbstractMinMet
                      ? 'text-amber-400 font-semibold'
                      : isAbstractMaxMet
                      ? 'text-emerald-400 font-semibold'
                      : 'text-rose-400 font-semibold'
                  }`}
                >
                  {abstractLength}/3000 chars
                </span>
                {isAbstractMinMet && isAbstractMaxMet && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                )}
              </div>
            </div>

            <textarea
              required
              rows={5}
              minLength={20}
              maxLength={3000}
              placeholder="Provide a comprehensive abstract of your project idea, its innovativeness, and the expected real-world impact..."
              value={abstract}
              onChange={(e) => setAbstract(e.target.value)}
              className="w-full bg-[#0A0F1D] border border-slate-700 rounded-xl p-3.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 transition leading-relaxed"
            />

            <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
              <span>Comprehensive summary (min 20, max 3000 characters).</span>
              {!isAbstractMinMet && abstractLength > 0 && (
                <span className="text-amber-400 font-medium">
                  {20 - abstractLength} more characters required
                </span>
              )}
            </div>
          </div>

          {/* Optional Concept Paper PDF Upload */}
          <div className="pt-2">
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-semibold uppercase text-slate-300 text-xs flex items-center gap-1.5">
                <FileUp className="w-3.5 h-3.5 text-cyan-400" />
                <span>Concept Document / PPT PDF (Optional)</span>
              </label>
              <span className="text-[11px] text-slate-400 font-mono">Max 25 MB (PDF)</span>
            </div>

            <div className="p-4 bg-[#0A0F1D] border border-dashed border-slate-700 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 hover:border-cyan-500/50 transition">
              <div className="flex items-center gap-3 overflow-hidden">
                <div className="w-10 h-10 rounded-xl bg-cyan-950/60 border border-cyan-800/60 text-cyan-400 flex items-center justify-center shrink-0">
                  <Paperclip className="w-5 h-5" />
                </div>
                <div className="overflow-hidden">
                  <p className="text-xs font-semibold text-white truncate">
                    {documentFile ? documentFile.name : existingSubmission?.files?.[0]?.originalName ? `Current: ${existingSubmission.files[0].originalName}` : 'Attach concept slides or proposal (PDF)'}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {documentFile ? `${(documentFile.size / (1024 * 1024)).toFixed(2)} MB • Ready to upload` : 'Single PDF document up to 25MB'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {documentFile && (
                  <button
                    type="button"
                    onClick={() => setDocumentFile(null)}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-950/60 text-rose-400 border border-rose-800/80 hover:bg-rose-900 text-xs font-semibold transition"
                  >
                    Remove
                  </button>
                )}
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#151E34] hover:bg-slate-800 border border-slate-700 text-cyan-400 hover:text-cyan-300 text-xs font-bold cursor-pointer transition">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{documentFile ? 'Change File' : 'Browse PDF'}</span>
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
                        toast.error('Only PDF documents are accepted.');
                        return;
                      }
                      if (file.size > 25 * 1024 * 1024) {
                        toast.error('File size exceeds the 25 MB limit.');
                        return;
                      }
                      setDocumentFile(file);
                      toast.success(`Attached ${file.name}`);
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="pt-4 flex items-center justify-end space-x-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 font-semibold transition text-xs border border-slate-700 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || isWindowClosed || isWindowNotStarted || (!isLeader && !isEditMode) || !isTeamSizeSufficient}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 disabled:opacity-50 text-slate-950 font-bold transition shadow-lg shadow-cyan-500/25 flex items-center space-x-2 text-xs"
            >
              {submitting ? (
                <RefreshCw className="w-4 h-4 animate-spin text-slate-950" />
              ) : isEditMode ? (
                <Save className="w-4 h-4" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>
                {submitting
                  ? isEditMode
                    ? 'Updating Abstract...'
                    : 'Submitting Abstract...'
                  : !isLeader
                  ? 'Only Team Leader Can Submit'
                  : !isTeamSizeSufficient
                  ? `Requires ${minRequired} Team Members`
                  : isEditMode
                  ? 'Update Abstract'
                  : 'Submit Abstract'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
