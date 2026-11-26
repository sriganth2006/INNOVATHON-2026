/**
 * StudentTeamPage.jsx — Dedicated Team Workspace Page for INNOVATHON 2026 Student Portal.
 * Reuses existing TeamManagement component without duplicating team or roster logic.
 * Theme: Sky Blue & White modern, minimal, premium design.
 */

import React from 'react';
import { useAuth } from '../../context/AuthContext';
import TeamManagement from './TeamManagement';
import { Users, ShieldCheck } from 'lucide-react';

export default function StudentTeamPage() {
  const { user, refreshUser } = useAuth();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <Users className="w-4 h-4" />
            <span>Team Workspace</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            My Team &amp; Official Roster
          </h1>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Register your team, view faculty mentor details, manage member rosters, and monitor membership lock status.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/30">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Team Size: 4–5 Members</span>
          </span>
        </div>
      </div>

      {/* Embedded Existing Team Management Component */}
      <TeamManagement onTeamStateChange={refreshUser} />
    </div>
  );
}
