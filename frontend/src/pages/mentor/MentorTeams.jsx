/**
 * MentorTeams.jsx — Mentor portal page displaying all assigned teams and student rosters.
 */

import React, { useState, useEffect } from 'react';
import teamService from '../../services/teamService';
import { toast } from 'react-hot-toast';
import {
  Users,
  RefreshCw,
  Layers,
  School,
  Lock,
  Phone,
  Mail,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  UserCheck,
} from 'lucide-react';

export default function MentorTeams() {
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedTeamId, setExpandedTeamId] = useState(null);

  useEffect(() => {
    fetchTeams();
  }, []);

  const fetchTeams = async () => {
    setLoading(true);
    try {
      const res = await teamService.getMentorTeams();
      if (res.success) {
        setTeams(res.data.teams || []);
      } else {
        toast.error(res.message || 'Failed to load assigned teams');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load assigned teams');
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = (id) => {
    setExpandedTeamId(expandedTeamId === id ? null : id);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl">
        <div>
          <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <Users className="w-4 h-4" />
            <span>Mentorship Roster</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Assigned Student Teams</h1>
          <p className="text-xs text-slate-400 mt-1">
            Review student teams registered under your mentorship and monitor their submission status.
          </p>
        </div>
        <div>
          <button
            onClick={fetchTeams}
            disabled={loading}
            className="inline-flex items-center px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Teams Grid / Cards */}
      {loading ? (
        <div className="py-16 text-center text-slate-500 bg-slate-900 border border-slate-800 rounded-2xl">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
          <p className="text-xs">Loading assigned teams...</p>
        </div>
      ) : teams.length === 0 ? (
        <div className="py-16 text-center text-slate-500 bg-slate-900 border border-slate-800 rounded-2xl p-6">
          <div className="w-14 h-14 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-400">
            <Users className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-white mb-1">No Teams Assigned Yet</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            When student team leaders register using your Mentor ID, their teams and member rosters will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {teams.map((team) => {
            const isExpanded = expandedTeamId === team._id;
            const memberCount = team.members?.length || 0;
            const isReady = memberCount >= 4;

            return (
              <div
                key={team._id}
                className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-lg transition"
              >
                {/* Team Card Header */}
                <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <span className="font-mono text-xs font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                        {team.teamId}
                      </span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                        <Layers className="w-3 h-3 mr-1 text-indigo-400" />
                        {team.domain}
                      </span>
                      {team.isLocked ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                          <Lock className="w-3 h-3 mr-1" /> Locked
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-400 border border-slate-700">
                          Draft
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-white">{team.teamName}</h3>
                    <div className="flex items-center space-x-2 text-xs text-slate-400">
                      <School className="w-3.5 h-3.5 text-slate-500" />
                      <span>{team.leader?.college || 'N/A'}</span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3">
                    <div className="text-right">
                      <div className="text-xs font-bold text-slate-200">
                        {memberCount} / 5 Members
                      </div>
                      <div className={`text-[10px] font-semibold ${isReady ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {isReady ? 'Team Ready' : 'Incomplete Roster'}
                      </div>
                    </div>

                    <button
                      onClick={() => toggleExpand(team._id)}
                      className="inline-flex items-center px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium transition"
                    >
                      <span>{isExpanded ? 'Hide Members' : 'View Members'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5 ml-1" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 ml-1" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Expanded Members Roster */}
                {isExpanded && (
                  <div className="px-5 pb-5 pt-2 border-t border-slate-800/80 bg-slate-900/40">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                      Student Members
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {team.members?.map((m) => {
                        const isLeader =
                          (m._id || m.id)?.toString() ===
                          (team.leader?._id || team.leader?.id || team.leader)?.toString();
                        return (
                          <div
                            key={m._id || m.id}
                            className="p-3 rounded-xl bg-slate-800/50 border border-slate-800 text-xs space-y-1.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-white">{m.fullName}</span>
                              {isLeader && (
                                <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                                  Leader
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 flex items-center">
                              <Mail className="w-3 h-3 mr-1 text-slate-500" />
                              <span className="truncate">{m.email}</span>
                            </div>
                            {m.mobile && (
                              <div className="text-[11px] text-slate-400 flex items-center">
                                <Phone className="w-3 h-3 mr-1 text-slate-500" />
                                <span>{m.mobile}</span>
                              </div>
                            )}
                            <div className="text-[10px] text-slate-500 pt-1 border-t border-slate-800">
                              {m.college} • {m.department} (Year {m.year})
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
