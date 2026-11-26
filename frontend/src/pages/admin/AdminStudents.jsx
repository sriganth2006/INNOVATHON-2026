/**
 * AdminStudents.jsx — Paginated, searchable, and filterable student registry.
 * Executive UI with KPI metrics, advanced filter bar, avatar badges, and responsive table.
 */

import React, { useState, useEffect } from 'react';
import adminService from '../../services/adminService';
import ExportButtons from '../../components/common/ExportButtons';
import { toast } from 'react-hot-toast';
import {
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Users,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  GraduationCap,
  Building,
  Calendar,
  ShieldCheck,
  ShieldAlert,
  RotateCcw,
} from 'lucide-react';

export default function AdminStudents() {
  const [students, setStudents] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [college, setCollege] = useState('');
  const [year, setYear] = useState('');
  const [isVerified, setIsVerified] = useState('');
  const [hasTeam, setHasTeam] = useState('');

  const fetchStudents = async (currentPage = page) => {
    setLoading(true);
    try {
      const params = { page: currentPage, limit: 10 };
      if (search.trim()) params.search = search.trim();
      if (college.trim()) params.college = college.trim();
      if (year) params.year = year;
      if (isVerified !== '') params.isVerified = isVerified;
      if (hasTeam !== '') params.hasTeam = hasTeam;

      const res = await adminService.getStudents(params);
      if (res.success) {
        setStudents(res.data.students || []);
        setTotal(res.data.total || 0);
        setPage(res.data.page || 1);
        setTotalPages(res.data.totalPages || 1);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to fetch student list');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents(1);
  }, [college, year, isVerified, hasTeam]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchStudents(1);
  };

  const handleResetFilters = () => {
    setSearch('');
    setCollege('');
    setYear('');
    setIsVerified('');
    setHasTeam('');
    fetchStudents(1);
  };

  // Compute page-level stats for visual feedback
  const verifiedCount = students.filter((s) => s.isVerified).length;
  const inTeamCount = students.filter((s) => s.team).length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Executive Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#151E34] border border-slate-800 p-6 sm:p-7 rounded-2xl shadow-sm">
        <div>
          <div className="flex items-center space-x-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-1.5">
            <GraduationCap className="w-4 h-4" />
            <span>Participant Registry &amp; Directory</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Student Directory</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Browse, search, and verify all registered participants across universities.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <ExportButtons
            resource="students"
            filters={{
              search: search.trim() || undefined,
              college: college.trim() || undefined,
              year: year || undefined,
            }}
            title="Students"
          />
          <button
            onClick={() => fetchStudents(page)}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-[#0A0F1D] hover:bg-slate-800 border border-slate-800 text-slate-300 transition shadow-sm disabled:opacity-50 min-h-[44px]"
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
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Enrolled</p>
            <p className="text-2xl font-extrabold text-white mt-0.5">{total}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Across all institutions</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#151E34] p-4 rounded-xl border border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Current Page</p>
            <p className="text-2xl font-extrabold text-cyan-400 mt-0.5">{students.length}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Showing 10 per page</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold">
            <GraduationCap className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#151E34] p-4 rounded-xl border border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Page Verified</p>
            <p className="text-2xl font-extrabold text-emerald-400 mt-0.5">{verifiedCount}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Email confirmed</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#151E34] p-4 rounded-xl border border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">In Teams</p>
            <p className="text-2xl font-extrabold text-amber-400 mt-0.5">{inTeamCount}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Assigned to a roster</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center font-bold">
            <Users className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-[#151E34] p-4 sm:p-5 rounded-2xl border border-slate-800 shadow-sm space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by student name, email, or mobile number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm border border-slate-700 rounded-xl bg-[#0A0F1D] text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400 transition min-h-[44px]"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-5 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-white rounded-xl text-xs sm:text-sm font-semibold transition shadow-sm min-h-[44px]"
            >
              Search
            </button>
            {(search || college || year || isVerified !== '' || hasTeam !== '') && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 border border-slate-700 hover:bg-slate-800 text-slate-300 rounded-xl text-xs sm:text-sm font-medium transition min-h-[44px]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-3 border-t border-slate-800 text-xs">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Academic Year
            </label>
            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full px-3 py-2 border border-slate-700 rounded-xl text-white bg-[#0A0F1D] focus:ring-2 focus:ring-cyan-400 min-h-[40px]"
            >
              <option value="">All Academic Years</option>
              <option value="1">1st Year</option>
              <option value="2">2nd Year</option>
              <option value="3">3rd Year</option>
              <option value="4">4th Year</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Verification Status
            </label>
            <select
              value={isVerified}
              onChange={(e) => setIsVerified(e.target.value)}
              className="w-full px-3 py-2 border border-slate-700 rounded-xl text-white bg-[#0A0F1D] focus:ring-2 focus:ring-cyan-400 min-h-[40px]"
            >
              <option value="">All Verification States</option>
              <option value="true">Verified (Email Confirmed)</option>
              <option value="false">Unverified</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Team Affiliation
            </label>
            <select
              value={hasTeam}
              onChange={(e) => setHasTeam(e.target.value)}
              className="w-full px-3 py-2 border border-slate-700 rounded-xl text-white bg-[#0A0F1D] focus:ring-2 focus:ring-cyan-400 min-h-[40px]"
            >
              <option value="">All Team Statuses</option>
              <option value="true">Affiliated (In a Team)</option>
              <option value="false">Solo / Unassigned</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Institution Filter
            </label>
            <input
              type="text"
              placeholder="Filter by college name..."
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              className="w-full px-3 py-2 border border-slate-700 rounded-xl text-white bg-[#0A0F1D] placeholder-slate-500 focus:ring-2 focus:ring-cyan-400 min-h-[40px]"
            />
          </div>
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-[#151E34] rounded-2xl border border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-[#0A0F1D] text-slate-400 uppercase tracking-wider text-[11px] font-bold border-b border-slate-800">
              <tr>
                <th className="px-6 py-4">Student Participant</th>
                <th className="px-6 py-4">Institution &amp; Dept</th>
                <th className="px-6 py-4">Year</th>
                <th className="px-6 py-4">Verification</th>
                <th className="px-6 py-4">Team Affiliation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan="5" className="px-6 py-16 text-center text-slate-400">
                    <RefreshCw className="w-8 h-8 animate-spin mx-auto text-cyan-400 mb-2" />
                    <p className="text-xs font-semibold text-slate-400">Loading student directory...</p>
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-16 text-center text-slate-400">
                    <GraduationCap className="w-10 h-10 mx-auto text-slate-600 mb-2" />
                    <p className="text-sm font-semibold text-white">No students found</p>
                    <p className="text-xs text-slate-500 mt-1">Try relaxing your search terms or filters.</p>
                  </td>
                </tr>
              ) : (
                students.map((student) => {
                  const initials = student.fullName
                    ? student.fullName
                        .split(' ')
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()
                    : 'ST';

                  return (
                    <tr key={student._id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-500 to-cyan-500 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-sm">
                            {initials}
                          </div>
                          <div>
                            <div className="font-bold text-white">{student.fullName}</div>
                            <div className="text-xs text-slate-400 font-mono">{student.email}</div>
                            {student.mobile && (
                              <div className="text-[11px] text-slate-500 mt-0.5">{student.mobile}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-start gap-1.5">
                          <Building className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <div>
                            <div className="text-slate-200 font-semibold">{student.college || '—'}</div>
                            <div className="text-xs text-slate-400">{student.department || '—'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                          Year {student.year || '—'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {student.isVerified ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20">
                            <XCircle className="w-3.5 h-3.5 text-amber-400" />
                            Unverified
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {student.team ? (
                          <div>
                            <div className="text-xs font-bold text-cyan-400">
                              {student.team.teamName}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                              {student.team.teamId}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic bg-slate-800 px-2 py-0.5 rounded border border-slate-700">No team yet</span>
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
        <div className="px-6 py-4 border-t border-slate-800 bg-[#0A0F1D] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm">
          <p className="text-slate-400">
            Showing Page <span className="font-bold text-white">{page}</span> of{' '}
            <span className="font-bold text-white">{totalPages}</span> ({total} total registered students)
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => fetchStudents(page - 1)}
              disabled={page <= 1 || loading}
              className="inline-flex items-center gap-1 px-3.5 py-2 border border-slate-700 rounded-xl text-xs font-semibold text-slate-300 bg-[#151E34] hover:bg-slate-800 transition shadow-sm disabled:opacity-40 disabled:cursor-not-allowed min-h-[38px]"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>
            <button
              onClick={() => fetchStudents(page + 1)}
              disabled={page >= totalPages || loading}
              className="inline-flex items-center gap-1 px-3.5 py-2 border border-slate-700 rounded-xl text-xs font-semibold text-slate-300 bg-[#151E34] hover:bg-slate-800 transition shadow-sm disabled:opacity-40 disabled:cursor-not-allowed min-h-[38px]"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
