/**
 * AdminStudents.jsx — Paginated, searchable, and filterable student registry.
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Student Directory</h2>
          <p className="text-sm text-slate-500 mt-1">
            Total {total} students registered across all participating colleges.
          </p>
        </div>
        <div className="flex items-center gap-3 self-start sm:self-auto">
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
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors shadow-sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-indigo-600' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by student name, email, or mobile number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            Search
          </button>
        </form>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-xs">
          <select
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="px-3 py-1.5 border border-slate-200 rounded-lg text-slate-700 bg-slate-50 focus:bg-white"
          >
            <option value="">All Years</option>
            <option value="1">1st Year</option>
            <option value="2">2nd Year</option>
            <option value="3">3rd Year</option>
            <option value="4">4th Year</option>
          </select>

          <select
            value={isVerified}
            onChange={(e) => setIsVerified(e.target.value)}
            className="px-3 py-1.5 border border-slate-200 rounded-lg text-slate-700 bg-slate-50 focus:bg-white"
          >
            <option value="">All Verification</option>
            <option value="true">Verified (Email Confirmed)</option>
            <option value="false">Unverified</option>
          </select>

          <select
            value={hasTeam}
            onChange={(e) => setHasTeam(e.target.value)}
            className="px-3 py-1.5 border border-slate-200 rounded-lg text-slate-700 bg-slate-50 focus:bg-white"
          >
            <option value="">All Team Status</option>
            <option value="true">In a Team</option>
            <option value="false">Without Team</option>
          </select>

          <button
            type="button"
            onClick={handleResetFilters}
            className="px-3 py-1.5 text-slate-500 hover:text-slate-800 font-medium hover:underline text-center"
          >
            Clear Filters
          </button>
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[11px] font-semibold border-b border-slate-200">
              <tr>
                <th className="px-6 py-3.5">Student</th>
                <th className="px-6 py-3.5">College & Dept</th>
                <th className="px-6 py-3.5">Year</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Team</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
                    Loading students...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-slate-400">
                    No students found matching your criteria.
                  </td>
                </tr>
              ) : (
                students.map((student) => (
                  <tr key={student._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900">{student.fullName}</div>
                      <div className="text-xs text-slate-500 font-mono">{student.email}</div>
                      {student.mobile && (
                        <div className="text-[11px] text-slate-400">{student.mobile}</div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-slate-800 font-medium">{student.college || '—'}</div>
                      <div className="text-xs text-slate-500">{student.department || '—'}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700">
                        Year {student.year || '—'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {student.isVerified ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                          <XCircle className="w-3.5 h-3.5" />
                          Unverified
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {student.team ? (
                        <div>
                          <div className="text-xs font-bold text-indigo-600">
                            {student.team.teamName}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {student.team.teamId}
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 italic">No team yet</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between text-sm">
          <p className="text-xs text-slate-500">
            Showing Page <span className="font-semibold text-slate-800">{page}</span> of{' '}
            <span className="font-semibold text-slate-800">{totalPages}</span> ({total} total)
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => fetchStudents(page - 1)}
              disabled={page <= 1 || loading}
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>
            <button
              onClick={() => fetchStudents(page + 1)}
              disabled={page >= totalPages || loading}
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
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
