/**
 * AdminSubmissions.jsx — Unified Multi-Round Submissions Directory (/admin/submissions).
 * Features:
 * - 3 Tabs: Round 1 (Abstract), Round 2 (Implementation), Round 3 (Final / Offline)
 * - Table layout: Team Name | Team Leader | Domain | Submission Status | Submitted Date | Action
 * - Individual download for abstracts, implementation files, and final docs
 * - "Download All Submissions" bulk ZIP archiver for active round
 * - Comprehensive submission inspection modal
 */

import React, { useState, useEffect } from 'react';
import submissionService from '../../services/submissionService';
import settingsService from '../../services/settingsService';
import ExportButtons from '../../components/common/ExportButtons';
import { toast } from 'react-hot-toast';
import {
  FileText,
  Search,
  RefreshCw,
  Download,
  ExternalLink,
  Eye,
  CheckCircle2,
  Clock,
  Layers,
  School,
  X,
  Users,
  Archive,
  GraduationCap,
  Calendar,
  Code2,
  FolderArchive,
  AlertCircle,
  FileCode,
  FileSpreadsheet,
} from 'lucide-react';

const OFFICIAL_DOMAINS = [
  'Agentic AI',
  'Smart Campus and Education',
  'Business and Industry 4.0',
  'Social Impact and Sustainability',
];

const ROUND_TABS = [
  {
    round: 1,
    title: 'Round 1 – Abstract Submission',
    shortTitle: 'Round 1 Abstract',
    description: 'Initial concept abstracts, problem statements, and proposed solutions.',
    downloadLabel: 'Download Abstract',
  },
  {
    round: 2,
    title: 'Round 2 – Implementation Submission',
    shortTitle: 'Round 2 Implementation',
    description: 'Technical prototypes, system architecture, tech stacks, and source archives.',
    downloadLabel: 'Download Implementation Files',
  },
  {
    round: 3,
    title: 'Round 3 – Final Submission',
    shortTitle: 'Round 3 Final',
    description: 'On-campus grand finale project documents, code links, and evaluation notes.',
    downloadLabel: 'Download Final Submission',
  },
];

export default function AdminSubmissions() {
  const [activeRound, setActiveRound] = useState(1);
  const [submissions, setSubmissions] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedDomain, setSelectedDomain] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [publicSettings, setPublicSettings] = useState(null);

  // Inspecting submission modal
  const [inspectingSub, setInspectingSub] = useState(null);

  // Bulk ZIP download state
  const [downloadingZip, setDownloadingZip] = useState(false);

  // Individual file downloading state (by subId)
  const [downloadingFileId, setDownloadingFileId] = useState(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  useEffect(() => {
    fetchSubmissions(1);
  }, [activeRound, selectedDomain, selectedStatus]);

  const fetchSettings = async () => {
    try {
      const res = await settingsService.getPublicSettings();
      if (res.success) {
        setPublicSettings(res.data);
      }
    } catch {
      // Non-blocking
    }
  };

  const fetchSubmissions = async (page = 1) => {
    setLoading(true);
    try {
      const res = await submissionService.getAdminSubmissions({
        round: activeRound,
        page,
        limit: 15,
        search: search.trim() || undefined,
        domain: selectedDomain || undefined,
        status: selectedStatus || undefined,
      });
      if (res.success) {
        setSubmissions(res.data.submissions || []);
        setPagination(res.data.pagination || { page: 1, limit: 15, total: 0, pages: 1 });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to fetch submissions');
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchSubmissions(1);
  };

  const handleTabChange = (roundNum) => {
    if (activeRound === roundNum) return;
    setActiveRound(roundNum);
    setSearch('');
    setSelectedStatus('');
  };

  // Individual file download handler
  const handleDownloadFile = async (subId, customFilename, fileIndex = 0) => {
    setDownloadingFileId(subId);
    try {
      toast.loading('Preparing document stream...', { id: 'file-download' });
      const response = await submissionService.downloadDocument(subId, fileIndex);

      // Extract filename from header or fallback
      let filename = customFilename || 'submission_document';
      const disposition = response.headers['content-disposition'];
      if (disposition && disposition.includes('filename=')) {
        const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
        if (match && match[1]) {
          filename = match[1].replace(/['"]/g, '');
        }
      }

      const blob = new Blob([response.data], {
        type: response.headers['content-type'] || 'application/octet-stream',
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success('Document downloaded successfully', { id: 'file-download' });
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to download document';
      toast.error(msg, { id: 'file-download' });
    } finally {
      setDownloadingFileId(null);
    }
  };

  // Bulk ZIP download handler
  const handleBulkDownload = async () => {
    setDownloadingZip(true);
    try {
      toast.loading(`Building Round ${activeRound} ZIP archive...`, { id: 'bulk-zip' });
      const response = await submissionService.downloadAllSubmissionsArchive(activeRound);

      const blob = new Blob([response.data], { type: 'application/zip' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `INNOVATHON_2026_Round_${activeRound}_Submissions.zip`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success(`Round ${activeRound} submissions archive downloaded!`, { id: 'bulk-zip' });
    } catch (err) {
      let errMsg = 'Failed to download submission archive';
      if (err.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const json = JSON.parse(text);
          if (json.message) errMsg = json.message;
        } catch {
          // ignore
        }
      } else if (err.response?.data?.message) {
        errMsg = err.response.data.message;
      }
      toast.error(errMsg, { id: 'bulk-zip' });
    } finally {
      setDownloadingZip(false);
    }
  };

  const currentTabInfo = ROUND_TABS.find((t) => t.round === activeRound) || ROUND_TABS[0];

  const domainOptions = Array.from(
    new Set([
      ...OFFICIAL_DOMAINS,
      ...(publicSettings?.domains?.map((d) => (typeof d === 'string' ? d : d.name)) || []),
    ])
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#151E34] border border-slate-800 p-6 rounded-3xl shadow-sm">
        <div>
          <div className="flex items-center space-x-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <FileText className="w-4 h-4" />
            <span>Submission Evaluation Hub</span>
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">Rounds &amp; Submissions</h1>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Unified directory to review, inspect, and bulk-download team project files across all three hackathon rounds.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleBulkDownload}
            disabled={downloadingZip || loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 disabled:opacity-40 text-white text-xs font-bold shadow-md shadow-cyan-500/25 transition"
            title={`Download all available Round ${activeRound} files organized by team in one ZIP archive`}
          >
            <FolderArchive className={`w-4 h-4 ${downloadingZip ? 'animate-bounce' : ''}`} />
            <span>{downloadingZip ? 'Archiving...' : 'Download All Submissions'}</span>
          </button>
          <ExportButtons
            resource={`round${activeRound}-submissions`}
            filters={{
              search: search.trim() || undefined,
              status: selectedStatus || undefined,
              domain: selectedDomain || undefined,
            }}
            title={`Round ${activeRound} Submissions`}
          />
          <button
            onClick={() => fetchSubmissions(pagination.page)}
            disabled={loading}
            className="inline-flex items-center px-3.5 py-2.5 rounded-xl bg-[#0A0F1D] hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs font-semibold transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin text-cyan-400' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Unified Multi-Round Navigation Tabs */}
      <div className="flex p-1.5 space-x-1.5 bg-[#0A0F1D] border border-slate-800 rounded-2xl">
        {ROUND_TABS.map((tab) => {
          const isActive = activeRound === tab.round;
          return (
            <button
              key={tab.round}
              onClick={() => handleTabChange(tab.round)}
              className={`flex-1 py-3 px-4 text-xs font-bold rounded-xl transition-all duration-200 flex items-center justify-center gap-2 ${
                isActive
                  ? 'bg-gradient-to-r from-sky-500 to-cyan-500 text-white shadow-md shadow-cyan-500/20'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <span className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-black ${
                isActive ? 'bg-cyan-500/20 text-cyan-300' : 'bg-slate-800 text-slate-400'
              }`}>
                {tab.round}
              </span>
              <span className="hidden sm:inline">{tab.title}</span>
              <span className="sm:hidden">{tab.shortTitle}</span>
            </button>
          );
        })}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-[#151E34] border border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-sm">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex items-center space-x-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by Team ID (INN-2026-...) or Team Name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-[#0A0F1D] border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-white text-xs font-semibold transition shadow-sm"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          {/* Domain Filter */}
          <select
            value={selectedDomain}
            onChange={(e) => setSelectedDomain(e.target.value)}
            className="bg-[#0A0F1D] border border-slate-700 text-xs text-white rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-cyan-400"
          >
            <option value="">All Streams / Domains</option>
            {domainOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="bg-[#0A0F1D] border border-slate-700 text-xs text-white rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-cyan-400"
          >
            <option value="">All Statuses</option>
            <option value="Under Review">Under Review</option>
            <option value="Shortlisted">Shortlisted</option>
            <option value="Feedback Provided">Feedback Provided</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>
      </div>

      {/* Submissions Table */}
      <div className="bg-[#151E34] border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-[#0A0F1D] uppercase tracking-wider text-[11px] font-semibold text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3.5 px-4">Team Name</th>
                <th className="py-3.5 px-4">Team Leader</th>
                <th className="py-3.5 px-4">Domain</th>
                <th className="py-3.5 px-4 text-center">Submission Status</th>
                <th className="py-3.5 px-4">Submitted Date</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan="6" className="py-16 text-center text-slate-400">
                    <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    Loading Round {activeRound} submissions...
                  </td>
                </tr>
              ) : submissions.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-16 text-center">
                    {activeRound === 3 ? (
                      <div className="max-w-md mx-auto space-y-2 text-slate-400">
                        <Users className="w-10 h-10 text-cyan-400 mx-auto mb-2 opacity-80" />
                        <p className="text-sm font-bold text-white">
                          No Round 3 Submissions Found
                        </p>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          Round 3 is conducted as an on-campus offline 24-hour hackathon sprint at Srinivasa Ramanujan Institute of Technology (SRIT). If teams submit final digital assets through the portal, they will appear here.
                        </p>
                      </div>
                    ) : (
                      <div className="max-w-sm mx-auto space-y-1 text-slate-400">
                        <FileText className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                        <p className="text-sm font-semibold text-white">No submissions found</p>
                        <p className="text-xs text-slate-400">
                          No submissions matched your filter criteria for Round {activeRound}.
                        </p>
                      </div>
                    )}
                  </td>
                </tr>
              ) : (
                submissions.map((sub) => {
                  const hasFile = sub.files && sub.files.length > 0;
                  const firstFile = hasFile ? sub.files[0] : null;
                  const hasDrive = !!sub.driveLink;

                  return (
                    <tr key={sub._id} className="hover:bg-slate-800/40 transition">
                      {/* Team Name */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-white text-sm">
                          {sub.team?.teamName || sub.title || 'Untitled Team'}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="font-mono text-[11px] text-cyan-400 font-semibold">
                            {sub.team?.teamId || 'TEAM'}
                          </span>
                          <span className="text-[11px] text-slate-400 truncate max-w-xs">
                            "{sub.title}"
                          </span>
                        </div>
                      </td>

                      {/* Team Leader */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-white">
                          {sub.team?.leader?.fullName || sub.submittedBy?.fullName || 'N/A'}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate max-w-xs">
                          {sub.team?.college || sub.team?.leader?.college || '—'}
                        </div>
                      </td>

                      {/* Domain */}
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                          {sub.team?.domain || 'General'}
                        </span>
                      </td>

                      {/* Submission Status */}
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                            sub.status === 'Shortlisted'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : sub.status === 'Feedback Provided'
                              ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'
                              : sub.status === 'Rejected'
                              ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                              : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          }`}
                        >
                          {sub.status === 'Shortlisted' ? (
                            <CheckCircle2 className="w-3 h-3 mr-1" />
                          ) : sub.status === 'Under Review' ? (
                            <Clock className="w-3 h-3 mr-1" />
                          ) : null}
                          {sub.status || 'Under Review'}
                        </span>
                      </td>

                      {/* Submitted Date */}
                      <td className="py-3.5 px-4 text-slate-300">
                        <div className="font-medium text-xs">
                          {sub.submittedAt
                            ? new Date(sub.submittedAt).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '—'}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {sub.submittedAt
                            ? new Date(sub.submittedAt).toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : ''}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right space-x-2">
                        {/* View Submission */}
                        <button
                          onClick={() => setInspectingSub(sub)}
                          className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-[#0A0F1D] hover:bg-slate-800 text-slate-300 text-xs font-semibold transition border border-slate-700"
                          title="View Submission Details"
                        >
                          <Eye className="w-3.5 h-3.5 mr-1 text-slate-400" />
                          <span>View</span>
                        </button>

                        {/* Download Document Action */}
                        {hasFile && (
                          <button
                            onClick={() => handleDownloadFile(sub._id, firstFile.originalName, 0)}
                            disabled={downloadingFileId === sub._id}
                            className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 disabled:opacity-40 text-white text-xs font-semibold shadow-sm transition"
                            title={currentTabInfo.downloadLabel}
                          >
                            <Download className={`w-3.5 h-3.5 mr-1 ${downloadingFileId === sub._id ? 'animate-bounce' : ''}`} />
                            <span>
                              {activeRound === 1
                                ? 'Abstract'
                                : activeRound === 2
                                ? 'Implementation'
                                : 'Document'}
                            </span>
                          </button>
                        )}

                        {/* External Drive Link Fallback / Secondary */}
                        {hasDrive && (
                          <a
                            href={sub.driveLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center px-2 py-1.5 rounded-lg bg-[#0A0F1D] hover:bg-slate-800 text-cyan-400 text-xs font-medium transition border border-slate-700"
                            title="Open Google Drive Link"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {pagination.pages > 1 && (
          <div className="p-4 bg-[#0A0F1D] border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <div>
              Showing page {pagination.page} of {pagination.pages} ({pagination.total} submissions)
            </div>
            <div className="flex space-x-2">
              <button
                disabled={pagination.page <= 1}
                onClick={() => fetchSubmissions(pagination.page - 1)}
                className="px-3 py-1 rounded-lg bg-[#151E34] border border-slate-700 hover:bg-slate-800 disabled:opacity-40 text-slate-300 transition"
              >
                Previous
              </button>
              <button
                disabled={pagination.page >= pagination.pages}
                onClick={() => fetchSubmissions(pagination.page + 1)}
                className="px-3 py-1 rounded-lg bg-[#151E34] border border-slate-700 hover:bg-slate-800 disabled:opacity-40 text-slate-300 transition"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Submission Details Inspection Modal ──────────────────────────────── */}
      {inspectingSub && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#151E34] border border-slate-800 rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-6 my-8 text-white relative">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-4 border-b border-slate-800">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                    {inspectingSub.team?.teamId || 'TEAM'}
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-sky-500/10 text-sky-400 border border-sky-500/20">
                    Round {inspectingSub.round || activeRound}
                  </span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                    {inspectingSub.team?.domain || 'General'}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-white tracking-tight">
                  {inspectingSub.team?.teamName || 'Untitled Team'}
                </h2>
                <p className="text-xs text-cyan-400 font-semibold mt-0.5">
                  Project: "{inspectingSub.title}"
                </p>
              </div>
              <button
                onClick={() => setInspectingSub(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Team Leader & Faculty Mentor Mini Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#0A0F1D] border border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400">Team Leader</span>
                <p className="font-bold text-white text-sm">
                  {inspectingSub.team?.leader?.fullName || inspectingSub.submittedBy?.fullName || '—'}
                </p>
                <p className="text-slate-400 font-mono text-[11px]">
                  {inspectingSub.team?.leader?.email || inspectingSub.submittedBy?.email || '—'}
                </p>
                <p className="text-slate-400">
                  {inspectingSub.team?.college || inspectingSub.team?.leader?.college || '—'}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#0A0F1D] border border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400">Faculty Mentor</span>
                <p className="font-bold text-white text-sm">
                  {inspectingSub.team?.mentorName || inspectingSub.team?.mentor?.fullName || 'Not Assigned'}
                </p>
                <p className="text-slate-400 font-mono text-[11px]">
                  {inspectingSub.team?.mentorEmail || inspectingSub.team?.mentor?.email || '—'}
                </p>
                <p className="text-slate-400">
                  {inspectingSub.team?.mentorDepartment || inspectingSub.team?.mentor?.department || '—'}
                </p>
              </div>
            </div>

            {/* Content Body Based on Round */}
            <div className="space-y-4 text-xs max-h-[40vh] overflow-y-auto pr-2">
              {/* Round 1 Fields */}
              {inspectingSub.round === 1 && (
                <>
                  <div>
                    <h4 className="font-bold uppercase tracking-wider text-[11px] text-slate-400 mb-1">
                      Executive Abstract
                    </h4>
                    <p className="bg-[#0A0F1D] border border-slate-800 p-3 rounded-xl text-slate-300 leading-relaxed whitespace-pre-wrap">
                      {inspectingSub.abstract || 'No abstract provided.'}
                    </p>
                  </div>

                  {inspectingSub.problemStatement && (
                    <div>
                      <h4 className="font-bold uppercase tracking-wider text-[11px] text-slate-400 mb-1">
                        Problem Statement
                      </h4>
                      <p className="bg-[#0A0F1D] border border-slate-800 p-3 rounded-xl text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {inspectingSub.problemStatement}
                      </p>
                    </div>
                  )}

                  {inspectingSub.proposedSolution && (
                    <div>
                      <h4 className="font-bold uppercase tracking-wider text-[11px] text-slate-400 mb-1">
                        Proposed Solution
                      </h4>
                      <p className="bg-[#0A0F1D] border border-slate-800 p-3 rounded-xl text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {inspectingSub.proposedSolution}
                      </p>
                    </div>
                  )}

                  {inspectingSub.techStack && (
                    <div>
                      <h4 className="font-bold uppercase tracking-wider text-[11px] text-slate-400 mb-1">
                        Tech Stack
                      </h4>
                      <p className="bg-[#0A0F1D] border border-slate-800 p-3 rounded-xl text-cyan-400 font-mono">
                        {inspectingSub.techStack}
                      </p>
                    </div>
                  )}
                </>
              )}

              {/* Round 2 Fields */}
              {inspectingSub.round === 2 && (
                <>
                  {inspectingSub.technicalArchitecture && (
                    <div>
                      <h4 className="font-bold uppercase tracking-wider text-[11px] text-slate-400 mb-1">
                        Technical Architecture
                      </h4>
                      <p className="bg-[#0A0F1D] border border-slate-800 p-3 rounded-xl text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {inspectingSub.technicalArchitecture}
                      </p>
                    </div>
                  )}

                  {inspectingSub.implementationApproach && (
                    <div>
                      <h4 className="font-bold uppercase tracking-wider text-[11px] text-slate-400 mb-1">
                        Implementation Approach
                      </h4>
                      <p className="bg-[#0A0F1D] border border-slate-800 p-3 rounded-xl text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {inspectingSub.implementationApproach}
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {inspectingSub.languages && (
                      <div className="p-3 rounded-xl bg-[#0A0F1D] border border-slate-800">
                        <span className="text-[10px] uppercase font-bold text-slate-400">Languages</span>
                        <p className="font-mono text-cyan-400 mt-1">{inspectingSub.languages}</p>
                      </div>
                    )}
                    {inspectingSub.frameworks && (
                      <div className="p-3 rounded-xl bg-[#0A0F1D] border border-slate-800">
                        <span className="text-[10px] uppercase font-bold text-slate-400">Frameworks</span>
                        <p className="font-mono text-cyan-400 mt-1">{inspectingSub.frameworks}</p>
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* Round 3 Fields */}
              {inspectingSub.round === 3 && (
                <div>
                  <h4 className="font-bold uppercase tracking-wider text-[11px] text-slate-400 mb-1">
                    Project Submission Notes
                  </h4>
                  <p className="bg-[#0A0F1D] border border-slate-800 p-3 rounded-xl text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {inspectingSub.abstract || inspectingSub.implementationApproach || 'Final on-campus project documentation.'}
                  </p>
                </div>
              )}

              {/* Google Drive Link */}
              {inspectingSub.driveLink && (
                <div className="p-3 rounded-xl bg-cyan-950/20 border border-cyan-500/30 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-cyan-400">Google Drive Alternative Link</span>
                    <p className="font-mono text-[11px] text-cyan-300 truncate max-w-sm">
                      {inspectingSub.driveLink}
                    </p>
                  </div>
                  <a
                    href={inspectingSub.driveLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-white font-semibold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Drive</span>
                  </a>
                </div>
              )}

              {/* Uploaded Files Section */}
              <div>
                <h4 className="font-bold uppercase tracking-wider text-[11px] text-slate-400 mb-2">
                  Uploaded Project Files ({inspectingSub.files?.length || 0})
                </h4>
                {inspectingSub.files && inspectingSub.files.length > 0 ? (
                  <div className="space-y-2">
                    {inspectingSub.files.map((file, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-[#0A0F1D] border border-slate-800 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2.5">
                          <FileText className="w-5 h-5 text-cyan-400 flex-shrink-0" />
                          <div>
                            <p className="font-semibold text-white">{file.originalName}</p>
                            <p className="text-[10px] text-slate-400 font-mono">
                              {file.size ? `${(file.size / 1024).toFixed(1)} KB` : 'Unknown size'} • {file.mimeType || 'Document'}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => handleDownloadFile(inspectingSub._id, file.originalName, idx)}
                          disabled={downloadingFileId === inspectingSub._id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 disabled:opacity-40 text-white font-semibold transition"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500 italic p-3 bg-[#0A0F1D] rounded-xl border border-slate-800">
                    No physical file uploaded. Concept is linked via external URL.
                  </p>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
              <span className="text-[11px] text-slate-400">
                Submitted:{' '}
                {inspectingSub.submittedAt
                  ? new Date(inspectingSub.submittedAt).toLocaleString('en-IN')
                  : '—'}
              </span>
              <button
                onClick={() => setInspectingSub(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
