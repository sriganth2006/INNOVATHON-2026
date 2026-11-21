/**
 * MentorDashboard.jsx — Mentor portal home screen.
 */

import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { Link } from 'react-router-dom';
import {
  GraduationCap,
  Layers,
  Award,
  CheckCircle,
  Clock,
  ArrowRight,
  User,
} from 'lucide-react';

export default function MentorDashboard() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="p-6 bg-gradient-to-r from-blue-900 to-indigo-900 text-white rounded-2xl shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="font-mono text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-400/30">
                {user?.mentorId}
              </span>
              <span className="text-xs text-blue-200">Official Mentor</span>
            </div>
            <h2 className="text-2xl font-extrabold text-white">
              Welcome, {user?.fullName}!
            </h2>
            <p className="text-sm text-blue-200 mt-1">
              Department of {user?.department || 'Engineering'} • {user?.organization || 'Sri Ramakrishna Institute of Technology, Coimbatore'}
            </p>
          </div>
          <Link
            to="/mentor/profile"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 rounded-lg border border-white/20 transition-colors self-start sm:self-auto"
          >
            <User className="w-4 h-4" />
            <span>Profile & Settings</span>
          </Link>
        </div>
      </div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Assigned Teams</span>
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
          </div>
          <h3 className="text-2xl font-bold text-slate-900 mt-2">0</h3>
          <p className="text-xs text-slate-400 mt-1">Teams under your mentorship</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Round 1 Reviews</span>
            <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <h3 className="text-2xl font-bold text-slate-900 mt-2">0</h3>
          <p className="text-xs text-slate-400 mt-1">Submissions awaiting feedback</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Account Status</span>
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle className="w-5 h-5" />
            </div>
          </div>
          <h3 className="text-lg font-bold text-emerald-600 mt-2">Active & Verified</h3>
          <p className="text-xs text-slate-400 mt-1">Permanent credentials active</p>
        </div>
      </div>

      {/* Assigned Teams Section */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-bold text-slate-900 text-base">Mentored Teams</h3>
            <p className="text-xs text-slate-500">Student teams that have selected you as their guide.</p>
          </div>
        </div>

        <div className="py-10 text-center text-slate-400">
          <Layers className="w-10 h-10 mx-auto text-slate-300 mb-2" />
          <p className="text-sm font-medium text-slate-600">No teams assigned yet.</p>
          <p className="text-xs text-slate-400 mt-1">
            When students form a team in Phase 4 and input your Mentor ID (<code className="font-mono text-indigo-600 font-bold">{user?.mentorId}</code>), they will appear here.
          </p>
        </div>
      </div>
    </div>
  );
}
