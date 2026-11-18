/**
 * AdminDashboard.jsx — Admin dashboard shell for Phase 2 RBAC verification.
 */

import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { LogOut, ShieldAlert, CheckCircle, Database } from 'lucide-react';

export default function AdminDashboard() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="text-xl font-bold tracking-tight text-white">
              INNOVATHON <span className="text-indigo-500">2026</span>
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/20 text-rose-400 border border-rose-500/30">
              Admin Portal
            </span>
          </div>

          <div className="flex items-center space-x-4">
            <div className="text-right hidden sm:block">
              <div className="text-sm font-semibold text-slate-200">{user?.fullName}</div>
              <div className="text-xs text-slate-400">{user?.email}</div>
            </div>
            <button
              onClick={logout}
              className="inline-flex items-center px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
            >
              <LogOut className="w-3.5 h-3.5 mr-1.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-xl max-w-2xl mx-auto text-center">
          <div className="mx-auto w-12 h-12 bg-rose-500/10 border border-rose-500/30 rounded-full flex items-center justify-center mb-4">
            <ShieldAlert className="w-6 h-6 text-rose-400" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Administrator Console</h2>
          <p className="text-sm text-slate-300 mb-6">
            Signed in as authorized company administrator: <span className="text-white font-semibold">{user?.email}</span>
          </p>

          <div className="p-4 bg-slate-800/60 rounded-xl border border-slate-700/60 text-left text-xs space-y-2 mb-6">
            <div className="flex items-center text-emerald-400 font-semibold mb-1">
              <CheckCircle className="w-4 h-4 mr-1.5" />
              <span>Role-Based Access Control Active</span>
            </div>
            <p className="text-slate-400">
              Admin account verification successful. Full Admin features (Mentor Management, Round Management, Email Center, CSV/PDF Exports, and Settings Editor) will activate in subsequent phases per the implementation plan.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
