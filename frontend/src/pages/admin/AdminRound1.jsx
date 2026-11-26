/**
 * AdminRound1.jsx — Administrative directory for Round 1 concept submissions:
 * Monitor submission influx, domain breakdown, filter by college/domain, and inspect concepts.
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
  MessageSquare,
} from 'lucide-react';

export default function AdminRound1() {
  const [submissions, setSubmissions] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedDomain, setSelectedDomain] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [publicSettings, setPublicSettings] = useState(null);
  const [inspectingSub, setInspectingSub] = useState(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  useEffect(() => {
    fetchSubmissions(1);
  }, [selectedDomain, selectedStatus]);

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
        round: 1,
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

  const handleDownload = async (subId, filename) => {
    try {
      toast.loading('Preparing document stream...', { id: 'download' });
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

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#151E34] border border-slate-800 p-6 rounded-2xl shadow-sm">
        <div>
          <div className="flex items-center space-x-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <FileText className="w-4 h-4" />
            <span>Round 1 Management</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Concept Submissions</h1>
          <p className="text-xs text-slate-400 mt-1">
            Inspect Round 1 submissions across colleges and domains, audit faculty mentor evaluations, and verify documents.
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <ExportButtons
            resource="round1-submissions"
            filters={{
              search: search.trim() || undefined,
              status: selectedStatus || undefined,
            }}
            title="Round 1 Submissions"
          />
          <button
            onClick={() => fetchSubmissions(pagination.page)}
            disabled={loading}
            className="inline-flex items-center px-3.5 py-2 rounded-xl bg-[#0A0F1D] hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs font-semibold transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin text-cyan-400' : ''}`} />
            Refresh
          </button>
        </div>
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

        <div className="flex items-center space-x-2">
          <select
            value={selectedDomain}
            onChange={(e) => setSelectedDomain(e.target.value)}
            className="bg-[#0A0F1D] border border-slate-700 text-xs text-white rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-cyan-400"
          >
            <option value="">All Domains</option>
            {publicSettings?.domains?.map((d) => {
              const name = typeof d === 'string' ? d : d.name;
              return (
                <option key={name} value={name}>
                  {name}
                </option>
              );
            })}
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="bg-[#0A0F1D] border border-slate-700 text-xs text-white rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-cyan-400"
          >
            <option value="">All Statuses</option>
            <option value="Under Review">Under Review</option>
            <option value="Feedback Provided">Feedback Provided</option>
          </select>
        </div>
      </div>

      {/* Submissions Table */}
      <div className="bg-[#151E34] border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-[#0A0F1D] uppercase tracking-wider text-[11px] font-semibold text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3.5 px-4">Team</th>
                <th className="py-3.5 px-4">Domain</th>
                <th className="py-3.5 px-4">Project Title</th>
                <th className="py-3.5 px-4">Faculty Mentor</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-center">Submitted At</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400">
                    <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    Loading submissions...
                  </td>
                </tr>
              ) : submissions.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400">
                    No concept submissions found matching criteria.
                  </td>
                </tr>
              ) : (
                submissions.map((sub) => (
                  <tr key={sub._id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-white text-sm">{sub.team?.teamName}</div>
                      <div className="font-mono text-[11px] text-cyan-400 font-semibold">{sub.team?.teamId}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                        {sub.team?.domain}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="font-semibold text-white truncate">{sub.title}</div>
                      <div className="text-[11px] text-slate-400">{sub.team?.college}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-200">
                        {sub.team?.mentorName || sub.team?.mentor?.fullName || 'Not Assigned'}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {sub.team?.mentorDepartment || sub.team?.mentor?.department || '—'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          sub.status === 'Feedback Provided'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center text-[11px] text-slate-400">
                      {new Date(sub.submittedAt || sub.createdAt).toLocaleDateString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => setInspectingSub(sub)}
                        className="inline-flex items-center px-2.5 py-1 rounded-lg bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-white text-xs font-medium transition shadow-sm"
                      >
                        <Eye className="w-3.5 h-3.5 mr-1" />
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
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
                className="px-3 py-1 rounded bg-[#151E34] border border-slate-700 hover:bg-slate-800 disabled:opacity-40 text-slate-300"
              >
                Previous
              </button>
              <button
                disabled={pagination.page >= pagination.pages}
                onClick={() => fetchSubmissions(pagination.page + 1)}
                className="px-3 py-1 rounded bg-[#151E34] border border-slate-700 hover:bg-slate-800 disabled:opacity-40 text-slate-300"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Inspect Modal */}
      {inspectingSub && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#151E34] border border-slate-800 rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl my-8 space-y-6 text-white">
            <div className="flex items-start justify-between pb-4 border-b border-slate-800">
              <div>
                <span className="font-mono text-xs font-bold text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">
                  {inspectingSub.team?.teamId} — {inspectingSub.team?.teamName}
                </span>
                <h2 className="text-2xl font-extrabold text-white mt-2">
                  {inspectingSub.title}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Domain: {inspectingSub.team?.domain} • College: {inspectingSub.team?.college}
                </p>
              </div>
              <button
                onClick={() => setInspectingSub(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Document Sources */}
            <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-xl bg-[#0A0F1D] border border-slate-800 text-xs">
              <span className="text-slate-400 font-semibold uppercase">Documents:</span>
              {inspectingSub.files?.length > 0 && (
                <button
                  onClick={() =>
                    handleDownload(inspectingSub._id, inspectingSub.files[0].originalName)
                  }
                  className="inline-flex items-center px-3 py-1.5 rounded-lg bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-white font-medium transition shadow-sm"
                >
                  <Download className="w-3.5 h-3.5 mr-1.5" />
                  Download PDF ({inspectingSub.files[0].originalName})
                </button>
              )}
              {inspectingSub.driveLink && (
                <a
                  href={inspectingSub.driveLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center px-3 py-1.5 rounded-lg bg-[#151E34] hover:bg-slate-800 border border-slate-700 text-cyan-400 font-medium transition"
                >
                  <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                  Open Google Drive Link
                </a>
              )}
            </div>

            {/* Content Details */}
            <div className="space-y-4 text-xs">
              <div>
                <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Abstract
                </h4>
                <div className="bg-[#0A0F1D] p-3.5 rounded-xl border border-slate-800 text-slate-300 whitespace-pre-wrap leading-relaxed">
                  {inspectingSub.abstract}
                </div>
              </div>

              <div>
                <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Problem Statement
                </h4>
                <div className="bg-[#0A0F1D] p-3.5 rounded-xl border border-slate-800 text-slate-300 whitespace-pre-wrap leading-relaxed">
                  {inspectingSub.problemStatement || <span className="text-slate-500 italic">Not provided</span>}
                </div>
              </div>

              <div>
                <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Proposed Solution
                </h4>
                <div className="bg-[#0A0F1D] p-3.5 rounded-xl border border-slate-800 text-slate-300 whitespace-pre-wrap leading-relaxed">
                  {inspectingSub.proposedSolution || <span className="text-slate-500 italic">Not provided</span>}
                </div>
              </div>

              <div>
                <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Technology Stack
                </h4>
                <div className="bg-[#0A0F1D] p-3 rounded-xl border border-slate-800 text-cyan-400 font-mono">
                  {inspectingSub.techStack || <span className="text-slate-500 italic font-sans">Not specified</span>}
                </div>
              </div>
            </div>

            {/* Mentor Feedback History */}
            <div className="pt-4 border-t border-slate-800 space-y-3">
              <h4 className="font-semibold uppercase tracking-wider text-slate-400 text-xs">
                Faculty Mentor Review History ({inspectingSub.mentorFeedback?.length || 0})
              </h4>
              {inspectingSub.mentorFeedback?.length === 0 ? (
                <p className="text-xs text-slate-500 italic">No feedback provided yet by mentor.</p>
              ) : (
                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                  {inspectingSub.mentorFeedback.map((fb, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-[#0A0F1D] border border-slate-800 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-cyan-400">
                          {fb.mentor?.fullName || 'Faculty Mentor'} ({fb.mentor?.mentorId})
                        </span>
                        <span className="text-slate-500">
                          {new Date(fb.givenAt).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-slate-300 whitespace-pre-wrap">{fb.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 flex justify-end">
              <button
                onClick={() => setInspectingSub(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition"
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
