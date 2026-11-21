/**
 * AdminTeams.jsx — Administrator Team Management Directory.
 * Displays: Team Name, Team Leader, Mentor Name, Domain, and View Details.
 * Clicking a row or "View Details" navigates directly to /admin/teams/:id.
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
  ArrowRight,
  Eye,
  Edit,
  X,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';

const OFFICIAL_DOMAINS = [
  'AI and Intelligent Automation',
  'Smart Campus and Education',
  'Business and Industry 4.0',
  'Social Impact and Sustainability',
];

export default function AdminTeams() {
  const navigate = useNavigate();
  const [teams, setTeams] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedDomain, setSelectedDomain] = useState('');
  const [publicSettings, setPublicSettings] = useState(null);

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

  const handleRowClick = (team) => {
    navigate(`/admin/teams/${team.teamId || team._id}`);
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

  // Compile unique domain options
  const domainOptions = Array.from(
    new Set([
      ...OFFICIAL_DOMAINS,
      ...(publicSettings?.domains?.map((d) => (typeof d === 'string' ? d : d.name)) || []),
    ])
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-md">
        <div>
          <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <Users className="w-4 h-4" />
            <span>Participating Unit Registry</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Registered Teams</h1>
          <p className="text-xs text-slate-400 mt-1">
            Teams are the primary participating units. Inspect rosters, leader profiles, and mentor assignments.
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <ExportButtons
            resource="teams"
            filters={{
              search: search.trim() || undefined,
              domain: selectedDomain || undefined,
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
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-sm">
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
            <option value="">All Streams / Domains</option>
            {domainOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Teams Table: Team Name | Team Leader | Mentor Name | Domain | Action */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-800/80 uppercase tracking-wider text-[11px] font-semibold text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3.5 px-5">Team Name</th>
                <th className="py-3.5 px-5">Team Leader</th>
                <th className="py-3.5 px-5">Mentor Name</th>
                <th className="py-3.5 px-5">Domain</th>
                <th className="py-3.5 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan="5" className="py-12 text-center text-slate-500">
                    <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    Loading teams directory...
                  </td>
                </tr>
              ) : teams.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-12 text-center text-slate-500">
                    No teams found matching the search criteria.
                  </td>
                </tr>
              ) : (
                teams.map((t) => (
                  <tr
                    key={t._id}
                    onClick={() => handleRowClick(t)}
                    className="hover:bg-slate-800/60 transition cursor-pointer group"
                  >
                    {/* Team Name */}
                    <td className="py-3.5 px-5">
                      <div className="font-bold text-white text-sm group-hover:text-indigo-400 transition">
                        {t.teamName}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="font-mono text-[11px] text-indigo-400 font-semibold">
                          {t.teamId}
                        </span>
                        {t.isLocked && (
                          <span className="inline-flex items-center text-[10px] text-amber-400">
                            <Lock className="w-2.5 h-2.5 mr-0.5" /> Locked
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Team Leader */}
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-slate-200">
                        {t.leader?.fullName || 'N/A'}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate max-w-xs">
                        {t.leader?.college || t.college || '—'}
                      </div>
                    </td>

                    {/* Mentor Name */}
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-slate-200">
                        {t.mentorName || t.mentor?.fullName || 'Not Assigned'}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {t.mentorDepartment || t.mentor?.department || t.mentorEmail || '—'}
                      </div>
                    </td>

                    {/* Domain */}
                    <td className="py-3.5 px-5">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                        {t.domain || 'Unassigned'}
                      </span>
                    </td>

                    {/* Action */}
                    <td className="py-3.5 px-5 text-right space-x-2" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => navigate(`/admin/teams/${t.teamId || t._id}`)}
                        className="inline-flex items-center px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition"
                      >
                        <Eye className="w-3.5 h-3.5 mr-1" />
                        <span>View Details</span>
                      </button>

                      <button
                        onClick={() => {
                          setReassignModalTeam(t);
                          setNewMentorId('');
                          setVerifiedMentor(null);
                          setMentorError('');
                        }}
                        className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-medium transition"
                        title="Reassign Faculty Mentor"
                      >
                        <Edit className="w-3 h-3 text-slate-400" />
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
                className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300 transition"
              >
                Previous
              </button>
              <button
                disabled={pagination.page >= pagination.pages}
                onClick={() => fetchTeams(pagination.page + 1)}
                className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300 transition"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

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
                {reassignModalTeam.mentorName || reassignModalTeam.mentor?.fullName || 'None'} ({reassignModalTeam.mentor?.mentorId || reassignModalTeam.mentorEmail || '—'})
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
