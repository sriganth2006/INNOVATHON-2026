/**
 * AdminTeams.jsx — Administrator Team Management Directory.
 * Displays: Team Name, Team Leader, Mentor Name, Domain, and View Details.
 * Clicking a row or "View Details" navigates directly to /admin/teams/:id.
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import teamService from '../../services/teamService';
import settingsService from '../../services/settingsService';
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
  'Agentic AI',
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

  // Edit Mentor Details Modal
  const [mentorModalTeam, setMentorModalTeam] = useState(null);
  const [mentorForm, setMentorForm] = useState({
    mentorName: '',
    mentorPhone: '',
    mentorEmail: '',
    mentorDepartment: '',
    mentorCollege: '',
  });
  const [savingMentor, setSavingMentor] = useState(false);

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

  const openMentorModal = (team) => {
    setMentorModalTeam(team);
    setMentorForm({
      mentorName: team.mentorName || team.mentor?.fullName || '',
      mentorPhone: team.mentorPhone || team.mentor?.mobile || '',
      mentorEmail: team.mentorEmail || team.mentor?.email || '',
      mentorDepartment: team.mentorDepartment || team.mentor?.department || '',
      mentorCollege: team.mentorCollege || team.mentor?.college || team.mentor?.organization || team.college || '',
    });
  };

  const handleSaveMentor = async (e) => {
    e.preventDefault();
    if (!mentorModalTeam) return;
    if (
      !mentorForm.mentorName.trim() ||
      !mentorForm.mentorEmail.trim() ||
      !mentorForm.mentorPhone.trim() ||
      !mentorForm.mentorDepartment.trim()
    ) {
      toast.error('All mentor fields are required (Name, Phone, Email, Department).');
      return;
    }
    setSavingMentor(true);
    try {
      const res = await teamService.updateAdminTeamMentor(mentorModalTeam._id, mentorForm);
      if (res.success) {
        toast.success(res.message || 'Mentor details updated successfully!');
        setMentorModalTeam(null);
        fetchTeams(pagination.page);
      } else {
        toast.error(res.message || 'Failed to update mentor details');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update mentor details');
    } finally {
      setSavingMentor(false);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#151E34] border border-slate-800 p-6 rounded-2xl shadow-sm">
        <div>
          <div className="flex items-center space-x-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <Users className="w-4 h-4" />
            <span>Participating Unit Registry</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Registered Teams</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Teams are the primary participating units. Inspect rosters, leader profiles, and mentor assignments.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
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
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#0A0F1D] hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs font-semibold transition min-h-[44px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-cyan-400' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Metric Summary Ribbon */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#151E34] p-4 rounded-xl border border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Teams</p>
            <p className="text-2xl font-extrabold text-white mt-0.5">{pagination.total}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">All registered units</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#151E34] p-4 rounded-xl border border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Page Teams</p>
            <p className="text-2xl font-extrabold text-cyan-400 mt-0.5">{teams.length}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Showing 15 per page</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#151E34] p-4 rounded-xl border border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Mentored Teams</p>
            <p className="text-2xl font-extrabold text-emerald-400 mt-0.5">
              {teams.filter((t) => t.mentorName || t.mentor).length}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">With faculty guide</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold">
            <GraduationCap className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#151E34] p-4 rounded-xl border border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Locked Rosters</p>
            <p className="text-2xl font-extrabold text-amber-400 mt-0.5">
              {teams.filter((t) => t.isLocked).length}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Finalized rosters</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center font-bold">
            <Lock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-[#151E34] border border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-sm">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex items-center space-x-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by Team ID (INN-2026-...), Team Name, or Leader..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-[#0A0F1D] border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400"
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
      <div className="bg-[#151E34] border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-[#0A0F1D] uppercase tracking-wider text-[11px] font-semibold text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3.5 px-5">Team Name</th>
                <th className="py-3.5 px-5">Team Leader</th>
                <th className="py-3.5 px-5">Mentor Name</th>
                <th className="py-3.5 px-5">Domain</th>
                <th className="py-3.5 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan="5" className="py-12 text-center text-slate-400">
                    <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    Loading teams directory...
                  </td>
                </tr>
              ) : teams.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-12 text-center text-slate-400">
                    No teams found matching the search criteria.
                  </td>
                </tr>
              ) : (
                teams.map((t) => (
                  <tr
                    key={t._id}
                    onClick={() => handleRowClick(t)}
                    className="hover:bg-slate-800/40 transition cursor-pointer group"
                  >
                    {/* Team Name */}
                    <td className="py-3.5 px-5">
                      <div className="font-bold text-white text-sm group-hover:text-cyan-400 transition">
                        {t.teamName}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="font-mono text-[11px] text-cyan-400 font-semibold">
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
                      <div className="font-semibold text-white">
                        {t.leader?.fullName || 'N/A'}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate max-w-xs">
                        {t.leader?.college || t.college || '—'}
                      </div>
                    </td>

                    {/* Mentor Name */}
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-white">
                        {t.mentorName || t.mentor?.fullName || 'Not Assigned'}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {t.mentorDepartment || t.mentor?.department || '—'}
                        {(t.mentorCollege || t.mentor?.college || t.mentor?.organization || t.college) && (
                          <span className="text-slate-500"> • {t.mentorCollege || t.mentor?.college || t.mentor?.organization || t.college}</span>
                        )}
                      </div>
                    </td>

                    {/* Domain */}
                    <td className="py-3.5 px-5">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                        {t.domain || 'Unassigned'}
                      </span>
                    </td>

                    {/* Action */}
                    <td className="py-3.5 px-5 text-right space-x-2" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => navigate(`/admin/teams/${t.teamId || t._id}`)}
                        className="inline-flex items-center px-3 py-1.5 rounded-lg bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-white text-xs font-semibold shadow-sm transition"
                      >
                        <Eye className="w-3.5 h-3.5 mr-1" />
                        <span>View Details</span>
                      </button>

                      <button
                        onClick={() => openMentorModal(t)}
                        className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-[#0A0F1D] hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-medium transition"
                        title="Edit Faculty Mentor Details"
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
          <div className="p-4 bg-[#0A0F1D] border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <div>
              Showing page {pagination.page} of {pagination.pages} ({pagination.total} teams)
            </div>
            <div className="flex space-x-2">
              <button
                disabled={pagination.page <= 1}
                onClick={() => fetchTeams(pagination.page - 1)}
                className="px-3 py-1 rounded-lg bg-[#151E34] border border-slate-700 hover:bg-slate-800 disabled:opacity-40 text-slate-300 transition"
              >
                Previous
              </button>
              <button
                disabled={pagination.page >= pagination.pages}
                onClick={() => fetchTeams(pagination.page + 1)}
                className="px-3 py-1 rounded-lg bg-[#151E34] border border-slate-700 hover:bg-slate-800 disabled:opacity-40 text-slate-300 transition"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Edit Faculty Mentor Details Modal */}
      {mentorModalTeam && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#151E34] border border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-white">Edit Faculty Mentor Details</h3>
                <p className="text-xs text-slate-400">
                  Team: <span className="text-cyan-400 font-semibold">{mentorModalTeam.teamName}</span> ({mentorModalTeam.teamId})
                </p>
              </div>
              <button
                onClick={() => setMentorModalTeam(null)}
                className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMentor} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                  Mentor Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. K. Ramanathan"
                  value={mentorForm.mentorName}
                  onChange={(e) => setMentorForm({ ...mentorForm, mentorName: e.target.value })}
                  className="w-full min-h-[44px] bg-[#0A0F1D] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                  Mentor Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  placeholder="e.g. 9876543210"
                  value={mentorForm.mentorPhone}
                  onChange={(e) => setMentorForm({ ...mentorForm, mentorPhone: e.target.value })}
                  className="w-full min-h-[44px] bg-[#0A0F1D] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                  Mentor Email *
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. mentor@college.edu"
                  value={mentorForm.mentorEmail}
                  onChange={(e) => setMentorForm({ ...mentorForm, mentorEmail: e.target.value })}
                  className="w-full min-h-[44px] bg-[#0A0F1D] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                  Mentor Department *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Computer Science and Engineering"
                  value={mentorForm.mentorDepartment}
                  onChange={(e) => setMentorForm({ ...mentorForm, mentorDepartment: e.target.value })}
                  className="w-full min-h-[44px] bg-[#0A0F1D] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                  Mentor College / Institution *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sri Ramakrishna Institute of Technology"
                  value={mentorForm.mentorCollege}
                  onChange={(e) => setMentorForm({ ...mentorForm, mentorCollege: e.target.value })}
                  className="w-full min-h-[44px] bg-[#0A0F1D] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400"
                />
              </div>

              <div className="pt-3 flex justify-end space-x-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setMentorModalTeam(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMentor}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 disabled:opacity-40 text-xs font-semibold text-white transition flex items-center gap-1.5 shadow-sm"
                >
                  {savingMentor ? 'Saving...' : 'Save Mentor Details'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
