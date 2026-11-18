/**
 * AdminOverview.jsx — Main executive overview with MongoDB aggregation stats.
 */

import React, { useState, useEffect } from 'react';
import adminService from '../../services/adminService';
import { toast } from 'react-hot-toast';
import {
  Users,
  UserCheck,
  Layers,
  GraduationCap,
  RefreshCw,
  Building2,
  PieChart,
} from 'lucide-react';

export default function AdminOverview() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchOverview = async () => {
    setLoading(true);
    try {
      const res = await adminService.getOverviewStats();
      if (res.success) {
        setStats(res.data);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load overview statistics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  if (loading && !stats) {
    return (
      <div className="flex items-center justify-center py-20">
        <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  const totals = stats?.totals || {
    students: 0,
    verifiedStudents: 0,
    teams: 0,
    mentors: 0,
    activeMentors: 0,
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Event Overview</h2>
          <p className="text-sm text-slate-500 mt-1">
            Real-time platform metrics and distribution statistics.
          </p>
        </div>
        <button
          onClick={fetchOverview}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors shadow-sm self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-indigo-600' : ''}`} />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Students</p>
            <h3 className="text-3xl font-extrabold text-slate-900 mt-2">{totals.students}</h3>
            <p className="text-xs text-emerald-600 font-medium mt-1">
              {totals.verifiedStudents} verified ({totals.students ? Math.round((totals.verifiedStudents / totals.students) * 100) : 0}%)
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Verified Students</p>
            <h3 className="text-3xl font-extrabold text-slate-900 mt-2">{totals.verifiedStudents}</h3>
            <p className="text-xs text-slate-500 mt-1">Eligible for team creation</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <UserCheck className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Registered Teams</p>
            <h3 className="text-3xl font-extrabold text-slate-900 mt-2">{totals.teams}</h3>
            <p className="text-xs text-slate-500 mt-1">Across all 4 domains</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
            <Layers className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Mentors</p>
            <h3 className="text-3xl font-extrabold text-slate-900 mt-2">{totals.activeMentors}</h3>
            <p className="text-xs text-slate-500 mt-1">{totals.mentors} total registered</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <GraduationCap className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Aggregation Charts & Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* College-wise Distribution */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
            <Building2 className="w-5 h-5 text-indigo-600" />
            <h3 className="font-bold text-slate-900 text-base">Top Participating Colleges</h3>
          </div>
          {stats?.collegeDistribution?.length > 0 ? (
            <div className="space-y-4">
              {stats.collegeDistribution.map((item, idx) => {
                const maxCount = stats.collegeDistribution[0]?.count || 1;
                const percent = Math.round((item.count / maxCount) * 100);
                return (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-slate-800 truncate max-w-xs">{item.college}</span>
                      <span className="text-slate-500 font-mono">{item.count} students</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-indigo-600 h-2 rounded-full transition-all duration-500"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-400 py-6 text-center">No college participation data yet.</p>
          )}
        </div>

        {/* Domain-wise Distribution */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
            <PieChart className="w-5 h-5 text-purple-600" />
            <h3 className="font-bold text-slate-900 text-base">Domain Distribution</h3>
          </div>
          {stats?.domainDistribution?.length > 0 ? (
            <div className="space-y-4">
              {stats.domainDistribution.map((item, idx) => {
                const colors = ['bg-indigo-500', 'bg-purple-500', 'bg-blue-500', 'bg-emerald-500'];
                const color = colors[idx % colors.length];
                return (
                  <div key={idx} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="flex items-center gap-3">
                      <div className={`w-3.5 h-3.5 rounded-full ${color}`} />
                      <span className="text-sm font-semibold text-slate-800">{item.domain}</span>
                    </div>
                    <span className="text-sm font-bold text-slate-700 font-mono">{item.count} teams</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-400 py-6 text-center">No team domains registered yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
