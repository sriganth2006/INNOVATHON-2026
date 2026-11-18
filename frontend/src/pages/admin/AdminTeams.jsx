/**
 * AdminTeams.jsx — Administrator Team Management directory:
 * View all teams, filter by domain/college, view team rosters, and reassign faculty mentors.
 */

import React, { useState, useEffect } from 'react';
import teamService from '../../services/teamService';
import settingsService from '../../services/settingsService';
import mentorService from '../../services/mentorService';
import ExportButtons from '../../components/common/ExportButtons';
import { toast } from 'react-hot-toast';
import {
  Users,
  Search,
  RefreshCw,
  Layers,
  GraduationCap,
  School,
  Lock,
  Eye,
  Edit,
  X,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Phone,
  Mail,
  UserCheck,
} from 'lucide-react';

export default function AdminTeams() {
  const [teams, setTeams] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedDomain, setSelectedDomain] = useState('');
  const [publicSettings, setPublicSettings] = useState(null);

  // View Members Modal
  const [viewingTeam, setViewingTeam] = useState(null);

  // Reassign Mentor Modal
  const [reassignModalTeam, setReassignModalTeam] = useState(null);
  const [newMentorId, setNewMentorId] = useState('');
  const [verifiedMentor, setVerifiedMentor] = useState(null);
  const [checkingMentor, setCheckingMentor] = useState(false);
  const [mentorError, setMentorError] = useState('');
  const [reassigning, setReassigning] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  useEffect(() => {
    fetchTeams(1);
  }, [selectedDomain]);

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

  const fetchTeams = async (page = 1) => {
    setLoading(true);
    try {
      const res = await teamService.getAdminTeams({
        page,
        limit: 15,
        search: search.trim() || undefined,
        domain: selectedDomain || undefined,
      });
      if (res.success) {
        setTeams(res.data.teams || []);
        setPagination(res.data.pagination || { page: 1, limit: 15, total: 0, pages: 1 });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to fetch teams');
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchTeams(1);
  };

  const handleVerifyMentor = async () => {
    if (!newMentorId.trim()) return;
    setCheckingMentor(true);
    setMentorError('');
    setVerifiedMentor(null);
    try {
      const res = await mentorService.lookupMentor(newMentorId.trim().toUpperCase());
      if (res.success && res.data.mentor) {
        setVerifiedMentor(res.data.mentor);
      } else {
        setMentorError(res.message || 'Mentor not found or inactive');
      }
    } catch (err) {
      setMentorError(err.response?.data?.message || 'Mentor not found');
    } finally {
      setCheckingMentor(false);
    }
  };

  const handleConfirmReassign = async () => {
    if (!reassignModalTeam || !verifiedMentor) return;
    setReassigning(true);
    try {
      const res = await teamService.reassignMentor(reassignModalTeam._id, verifiedMentor.mentorId);
      if (res.success) {
        toast.success(res.message || 'Mentor reassigned successfully!');
        setReassignModalTeam(null);
        setNewMentorId('');
        setVerifiedMentor(null);
        fetchTeams(pagination.page);
      } else {
        toast.error(res.message || 'Failed to reassign mentor');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reassign mentor');
    } finally {
      setReassigning(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl">
        <div>
          <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <Users className="w-4 h-4" />
            <span>Team Directory</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Registered Teams</h1>
          <p className="text-xs text-slate-400 mt-1">
            Browse registered teams, monitor member rosters, and manage faculty mentor assignments.
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <ExportButtons
            resource="teams"
            filters={{
              search: search.trim() || undefined,
              status: statusFilter || undefined,
              domain: domainFilter || undefined,
            }}
            title="Teams"
          />
          <button
            onClick={() => fetchTeams(pagination.page)}
            disabled={loading}
            className="inline-flex items-center px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex items-center space-x-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by Team ID (INN-2026-...), Team Name, or Leader..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
          >
            Search
          </button>
        </form>

        <div className="flex items-center space-x-2">
          <select
            value={selectedDomain}
            onChange={(e) => setSelectedDomain(e.target.value)}
            className="bg-slate-800 border border-slate-700 text-xs text-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Domains</option>
            {publicSettings?.domains?.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Teams Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-800/60 uppercase tracking-wider text-[11px] font-semibold text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3.5 px-4">Team</th>
                <th className="py-3.5 px-4">Domain</th>
                <th className="py-3.5 px-4">Leader & College</th>
                <th className="py-3.5 px-4 text-center">Members</th>
                <th className="py-3.5 px-4">Faculty Mentor</th>
                <th className="py-3.5 px-4 text-center">Submission</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-500">
                    <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    Loading teams...
                  </td>
                </tr>
              ) : teams.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-500">
                    No teams found matching the search criteria.
                  </td>
                </tr>
              ) : (
                teams.map((t) => (
                  <tr key={t._id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-white text-sm">{t.teamName}</div>
                      <div className="font-mono text-[11px] text-indigo-400">{t.teamId}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                        {t.domain}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-200">{t.leader?.fullName || 'N/A'}</div>
                      <div className="text-[11px] text-slate-400">{t.leader?.college || 'N/A'}</div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full font-bold text-[11px] ${
                          (t.members?.length || 0) >= 4
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}
                      >
                        {t.members?.length || 0} / 5
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-200">
                        {t.mentor?.fullName || 'Unassigned'}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400">
                        {t.mentor?.mentorId || '—'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {t.isLocked ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                          <Lock className="w-3 h-3 mr-1" /> Locked
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-700 text-slate-300">
                          Draft
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      <button
                        onClick={() => setViewingTeam(t)}
                        className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
                      >
                        <Eye className="w-3.5 h-3.5 mr-1 text-slate-400" />
                        Members
                      </button>
                      <button
                        onClick={() => {
                          setReassignModalTeam(t);
                          setNewMentorId('');
                          setVerifiedMentor(null);
                          setMentorError('');
                        }}
                        className="inline-flex items-center px-2.5 py-1 rounded-lg bg-indigo-600/80 hover:bg-indigo-600 text-white text-xs font-medium transition"
                      >
                        <Edit className="w-3.5 h-3.5 mr-1" />
                        Reassign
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
          <div className="p-4 bg-slate-800/40 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <div>
              Showing page {pagination.page} of {pagination.pages} ({pagination.total} teams)
            </div>
            <div className="flex space-x-2">
              <button
                disabled={pagination.page <= 1}
                onClick={() => fetchTeams(pagination.page - 1)}
                className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300"
              >
                Previous
              </button>
              <button
                disabled={pagination.page >= pagination.pages}
                onClick={() => fetchTeams(pagination.page + 1)}
                className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* View Members Modal */}
      {viewingTeam && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <span className="font-mono text-xs text-indigo-400">{viewingTeam.teamId}</span>
                <h3 className="text-lg font-bold text-white">{viewingTeam.teamName}</h3>
              </div>
              <button
                onClick={() => setViewingTeam(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Team Members ({viewingTeam.members?.length || 0})
              </h4>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {viewingTeam.members?.map((m) => {
                  const isLeader =
                    (m._id || m.id)?.toString() ===
                    (viewingTeam.leader?._id || viewingTeam.leader?.id || viewingTeam.leader)?.toString();
                  return (
                    <div
                      key={m._id || m.id}
                      className="p-3 rounded-xl bg-slate-800/50 border border-slate-800 flex items-center justify-between"
                    >
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-semibold text-white text-xs">{m.fullName}</span>
                          {isLeader && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                              Leader
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">{m.email}</div>
                        <div className="text-[10px] text-slate-500">
                          {m.college} • {m.department} (Year {m.year})
                        </div>
                      </div>
                      {m.mobile && (
                        <div className="text-right text-[11px] text-slate-400 flex items-center">
                          <Phone className="w-3 h-3 mr-1 text-slate-500" />
                          {m.mobile}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setViewingTeam(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reassign Mentor Modal */}
      {reassignModalTeam && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-white">Reassign Faculty Mentor</h3>
                <p className="text-xs text-slate-400">
                  Team: <span className="text-white font-semibold">{reassignModalTeam.teamName}</span> ({reassignModalTeam.teamId})
                </p>
              </div>
              <button
                onClick={() => setReassignModalTeam(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-300 bg-slate-800/40 p-3 rounded-xl border border-slate-800">
              <span className="text-slate-400">Current Mentor:</span>{' '}
              <span className="font-semibold text-white">
                {reassignModalTeam.mentor?.fullName || 'None'} ({reassignModalTeam.mentor?.mentorId || '—'})
              </span>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-semibold uppercase text-slate-400">
                New Mentor ID
              </label>
              <div className="flex space-x-2">
                <input
                  type="text"
                  placeholder="MEN-2026-XXX"
                  value={newMentorId}
                  onChange={(e) => {
                    setNewMentorId(e.target.value.toUpperCase());
                    setVerifiedMentor(null);
                    setMentorError('');
                  }}
                  className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={handleVerifyMentor}
                  disabled={checkingMentor || !newMentorId.trim()}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 disabled:opacity-40"
                >
                  {checkingMentor ? 'Checking...' : 'Verify'}
                </button>
              </div>

              {mentorError && (
                <p className="text-xs text-rose-400 flex items-center">
                  <AlertCircle className="w-3.5 h-3.5 mr-1" />
                  {mentorError}
                </p>
              )}

              {verifiedMentor && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs space-y-1">
                  <div className="flex items-center space-x-1 font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Verified: {verifiedMentor.fullName}</span>
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {verifiedMentor.designation}, {verifiedMentor.department} ({verifiedMentor.organization})
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 flex justify-end space-x-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setReassignModalTeam(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReassign}
                disabled={reassigning || !verifiedMentor}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-xs font-semibold text-white transition"
              >
                {reassigning ? 'Reassigning...' : 'Confirm Reassignment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
