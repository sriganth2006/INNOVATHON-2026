/**
 * MentorSubmissions.jsx — Faculty Mentor portal for reviewing Round 1 concept & Round 2 technical submissions:
 * Inspect project details, download/stream uploaded files, view architecture & implementation, and provide feedback.
 */

import React, { useState, useEffect } from 'react';
import submissionService from '../../services/submissionService';
import { toast } from 'react-hot-toast';
import {
  FileText,
  RefreshCw,
  Download,
  ExternalLink,
  MessageSquare,
  Clock,
  CheckCircle2,
  AlertCircle,
  Eye,
  Send,
  Layers,
  School,
  X,
  Code,
  Cpu,
  Terminal,
} from 'lucide-react';

export default function MentorSubmissions() {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [activeRoundTab, setActiveRoundTab] = useState('all'); // 'all', '1', '2'

  useEffect(() => {
    fetchSubmissions();
  }, [activeRoundTab]);

  const fetchSubmissions = async () => {
    setLoading(true);
    try {
      const roundParam = activeRoundTab === 'all' ? null : Number(activeRoundTab);
      const res = await submissionService.getMentorSubmissions(roundParam);
      if (res.success) {
        setSubmissions(res.data.submissions || []);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to fetch assigned submissions');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (subId, filename) => {
    try {
      toast.loading('Preparing document stream...', { id: 'download' });
      const response = await submissionService.downloadDocument(subId);
      const ext = filename?.split('.').pop()?.toLowerCase();
      const mimeTypes = {
        pdf: 'application/pdf',
        zip: 'application/zip',
        pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      };
      const contentType = mimeTypes[ext] || 'application/octet-stream';
      const url = window.URL.createObjectURL(new Blob([response.data], { type: contentType }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename || 'submission-file');
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success('Document downloaded', { id: 'download' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to download document', { id: 'download' });
    }
  };

  const handlePostFeedback = async (e) => {
    e.preventDefault();
    if (!feedbackComment.trim()) return;

    setSubmittingFeedback(true);
    try {
      const res = await submissionService.addMentorFeedback(
        selectedSubmission._id,
        feedbackComment.trim()
      );
      if (res.success) {
        toast.success('Feedback posted successfully!');
        setFeedbackComment('');
        setSelectedSubmission(res.data.submission);
        fetchSubmissions();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to post feedback');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl">
        <div>
          <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <Layers className="w-4 h-4" />
            <span>Submission Evaluation</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Mentored Submissions</h1>
          <p className="text-xs text-slate-400 mt-1">
            Review Round 1 concepts and Round 2 technical implementations submitted by teams assigned to your mentorship.
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <div className="inline-flex rounded-xl bg-slate-800 p-1 border border-slate-700">
            <button
              onClick={() => setActiveRoundTab('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeRoundTab === 'all'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setActiveRoundTab('1')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeRoundTab === '1'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Round 1
            </button>
            <button
              onClick={() => setActiveRoundTab('2')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeRoundTab === '2'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Round 2
            </button>
          </div>
          <button
            onClick={fetchSubmissions}
            disabled={loading}
            className="inline-flex items-center px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Submissions List */}
      {loading ? (
        <div className="py-16 text-center text-slate-500 bg-slate-900 border border-slate-800 rounded-2xl">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
          <p className="text-xs">Loading submissions...</p>
        </div>
      ) : submissions.length === 0 ? (
        <div className="py-16 text-center text-slate-500 bg-slate-900 border border-slate-800 rounded-2xl p-6">
          <FileText className="w-10 h-10 mx-auto text-slate-600 mb-3" />
          <h3 className="text-base font-bold text-white mb-1">No Submissions Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            When teams registered under your mentorship submit their work for this round, they will appear here for review.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {submissions.map((sub) => {
            const isRound2 = sub.round === 2;

            return (
              <div
                key={sub._id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center space-x-2 mb-1.5">
                      <span className="font-mono text-xs font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                        {sub.team?.teamId}
                      </span>
                      <span className="font-semibold text-slate-300 text-xs">
                        {sub.team?.teamName}
                      </span>
                      <span className="text-slate-500 text-xs">•</span>
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                        isRound2
                          ? 'bg-purple-500/10 text-purple-300 border-purple-500/30'
                          : 'bg-blue-500/10 text-blue-300 border-blue-500/30'
                      }`}>
                        Round {sub.round}
                      </span>
                      <span className="text-slate-500 text-xs">•</span>
                      <span className="text-xs text-slate-400">{sub.team?.domain}</span>
                    </div>
                    <h3 className="text-lg font-bold text-white">{sub.title}</h3>
                    <div className="flex items-center space-x-3 text-xs text-slate-400 mt-1">
                      <span>Submitted by: <strong className="text-slate-200">{sub.submittedBy?.fullName}</strong></span>
                      <span>•</span>
                      <span>College: <strong className="text-slate-200">{sub.team?.college}</strong></span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${
                        sub.status === 'Feedback Provided'
                          ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                          : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                      }`}
                    >
                      {sub.status === 'Feedback Provided' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 mr-1" />
                      )}
                      {sub.status}
                    </span>

                    <button
                      onClick={() => setSelectedSubmission(sub)}
                      className="inline-flex items-center px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
                    >
                      <Eye className="w-3.5 h-3.5 mr-1.5" />
                      Review {isRound2 ? 'Implementation' : 'Concept'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Review Modal */}
      {selectedSubmission && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl my-8 space-y-6">
            <div className="flex items-start justify-between pb-4 border-b border-slate-800">
              <div>
                <div className="flex items-center space-x-2">
                  <span className="font-mono text-xs font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                    {selectedSubmission.team?.teamId} — {selectedSubmission.team?.teamName}
                  </span>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                    selectedSubmission.round === 2
                      ? 'bg-purple-500/10 text-purple-300 border-purple-500/30'
                      : 'bg-blue-500/10 text-blue-300 border-blue-500/30'
                  }`}>
                    Round {selectedSubmission.round}
                  </span>
                </div>
                <h2 className="text-2xl font-extrabold text-white mt-2">
                  {selectedSubmission.title}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Domain: {selectedSubmission.team?.domain} • College: {selectedSubmission.team?.college}
                </p>
              </div>
              <button
                onClick={() => setSelectedSubmission(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Document Sources & Links */}
            <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-xl bg-slate-800/40 border border-slate-800 text-xs">
              <span className="text-slate-400 font-semibold uppercase">Artifacts:</span>
              {selectedSubmission.files?.length > 0 && (
                <button
                  onClick={() =>
                    handleDownload(selectedSubmission._id, selectedSubmission.files[0].originalName)
                  }
                  className="inline-flex items-center px-3 py-1.5 rounded-lg bg-indigo-600/80 hover:bg-indigo-600 text-white font-medium transition"
                >
                  <Download className="w-3.5 h-3.5 mr-1.5" />
                  Download File ({selectedSubmission.files[0].originalName})
                </button>
              )}
              {selectedSubmission.driveLink && (
                <a
                  href={selectedSubmission.driveLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium transition"
                >
                  <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                  Google Drive Link
                </a>
              )}
              {selectedSubmission.demoLink && (
                <a
                  href={selectedSubmission.demoLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center px-3 py-1.5 rounded-lg bg-emerald-800/40 hover:bg-emerald-800/60 border border-emerald-700/60 text-emerald-300 font-medium transition"
                >
                  <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                  Live Demo / Repository
                </a>
              )}
            </div>

            {/* Content Sections: Round 1 vs Round 2 */}
            {selectedSubmission.round === 2 ? (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-slate-800/30 p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] font-semibold uppercase text-slate-400 block mb-1">Languages</span>
                    <p className="text-slate-200 font-mono">{selectedSubmission.languages}</p>
                  </div>
                  <div className="bg-slate-800/30 p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] font-semibold uppercase text-slate-400 block mb-1">Frameworks</span>
                    <p className="text-slate-200 font-mono">{selectedSubmission.frameworks}</p>
                  </div>
                  <div className="bg-slate-800/30 p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] font-semibold uppercase text-slate-400 block mb-1">Tools & Platforms</span>
                    <p className="text-slate-200 font-mono">{selectedSubmission.toolsTechnologies}</p>
                  </div>
                </div>

                <div>
                  <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Implementation Approach & Progress
                  </h4>
                  <div className="bg-slate-800/30 p-3.5 rounded-xl border border-slate-800 text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {selectedSubmission.implementationApproach}
                  </div>
                </div>

                <div>
                  <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Technical Architecture & Data Flow
                  </h4>
                  <div className="bg-slate-800/30 p-3.5 rounded-xl border border-slate-800 text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {selectedSubmission.technicalArchitecture}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <div>
                  <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Abstract
                  </h4>
                  <div className="bg-slate-800/30 p-3.5 rounded-xl border border-slate-800 text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {selectedSubmission.abstract}
                  </div>
                </div>

                <div>
                  <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Problem Statement
                  </h4>
                  <div className="bg-slate-800/30 p-3.5 rounded-xl border border-slate-800 text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {selectedSubmission.problemStatement}
                  </div>
                </div>

                <div>
                  <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Proposed Solution
                  </h4>
                  <div className="bg-slate-800/30 p-3.5 rounded-xl border border-slate-800 text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {selectedSubmission.proposedSolution}
                  </div>
                </div>

                <div>
                  <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Technology Stack
                  </h4>
                  <div className="bg-slate-800/30 p-3 rounded-xl border border-slate-800 text-slate-200 font-mono">
                    {selectedSubmission.techStack}
                  </div>
                </div>
              </div>
            )}

            {/* Review History / Previous Feedback */}
            <div className="pt-4 border-t border-slate-800 space-y-3">
              <h4 className="font-semibold uppercase tracking-wider text-slate-400 text-xs">
                Feedback History ({selectedSubmission.mentorFeedback?.length || 0})
              </h4>
              {selectedSubmission.mentorFeedback?.length === 0 ? (
                <p className="text-xs text-slate-500 italic">No feedback provided yet.</p>
              ) : (
                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                  {selectedSubmission.mentorFeedback.map((fb, idx) => {
                    const isPriorRevision =
                      selectedSubmission.lastEditedAt &&
                      new Date(fb.givenAt) < new Date(selectedSubmission.lastEditedAt);

                    return (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-slate-800/40 border border-slate-800 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-indigo-400">
                            {fb.mentor?.fullName || 'Mentor'}
                          </span>
                          <div className="flex items-center space-x-2">
                            {isPriorRevision ? (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                                Previous Revision
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                                Current Revision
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
              )}
            </div>

            {/* Post Feedback Form */}
            <form onSubmit={handlePostFeedback} className="pt-2 border-t border-slate-800 space-y-3">
              <label className="block text-xs font-semibold uppercase text-slate-400">
                Add Faculty Feedback / Guidance
              </label>
              <textarea
                required
                rows={3}
                placeholder="Enter detailed suggestions, strengths, feasibility analysis, or technical improvements..."
                value={feedbackComment}
                onChange={(e) => setFeedbackComment(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submittingFeedback || !feedbackComment.trim()}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold transition flex items-center space-x-1.5 shadow-lg shadow-indigo-600/30"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submittingFeedback ? 'Posting...' : 'Post Feedback'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
