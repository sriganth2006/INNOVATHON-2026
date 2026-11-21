/**
 * AdminOverview.jsx — Streamlined Executive Overview for INNOVATHON 2026 Admin Portal.
 * Displays dynamically fetched Total Registered Teams and direct operational shortcuts.
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import adminService from '../../services/adminService';
import { toast } from 'react-hot-toast';
import {
  Users,
  Layers,
  Award,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
  FileText,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

const OFFICIAL_STREAMS = [
  {
    name: 'AI and Intelligent Automation',
    tag: 'Stream 1',
    icon: '🤖',
    color: 'from-blue-600 to-indigo-600',
    description: 'Intelligent systems, predictive models, and autonomous solutions using AI/ML.',
    tracks: [
      'AI-powered career readiness and skill-gap analysis',
      'Intelligent document processing',
      'Customer-support ticket triage',
      'Regional-language digital assistants',
      'AI meeting notes and action tracking',
      'Customer review and sentiment insights',
      'AI-assisted code quality and learning review',
    ],
  },
  {
    name: 'Smart Campus and Education',
    tag: 'Stream 2',
    icon: '🎓',
    color: 'from-emerald-600 to-teal-600',
    description: 'Transform collegiate learning, administrative efficiency, and campus life.',
    tracks: [
      'Student skill passports and employability tracking',
      'Campus complaint and maintenance portals',
      'Placement preparation and mock interviews',
      'Laboratory and campus resource booking',
      'Project-team and mentor matching',
      'Personalised learning progress and study planning',
    ],
  },
  {
    name: 'Business and Industry 4.0',
    tag: 'Stream 3',
    icon: '💼',
    color: 'from-amber-600 to-orange-600',
    description: 'Automated operations, operational intelligence, and financial workflows for enterprises.',
    tracks: [
      'Small-business operations platforms',
      'Inventory and demand forecasting',
      'Employee workload and task allocation',
      'Invoice reconciliation and payment follow-up',
      'Customer relationship and sales follow-up systems',
      'Business data analytics with natural-language insights',
    ],
  },
  {
    name: 'Social Impact and Sustainability',
    tag: 'Stream 4',
    icon: '🌱',
    color: 'from-purple-600 to-pink-600',
    description: 'Tackle societal challenges, environmental sustainability, and civic engagement.',
    tracks: [
      'Farmer-to-buyer produce marketplaces',
      'Waste collection and recycling coordination',
      'Accessible digital communication',
      'Community incident reporting and resource coordination',
      'Water usage monitoring and conservation',
      'Public grievance and civic issue tracking',
    ],
  },
];

export default function AdminOverview() {
  const [totalTeams, setTotalTeams] = useState(0);
  const [loading, setLoading] = useState(true);
  const [expandedStream, setExpandedStream] = useState(null);

  const fetchOverview = async () => {
    setLoading(true);
    try {
      const res = await adminService.getOverviewStats();
      if (res.success) {
        // totalTeams is provided at top level or in totals.teams
        const count = res.data?.totalTeams ?? res.data?.totals?.teams ?? 0;
        setTotalTeams(count);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load overview data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  const toggleStream = (name) => {
    setExpandedStream((prev) => (prev === name ? null : name));
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Top Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-lg">
        <div>
          <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <Sparkles className="w-4 h-4" />
            <span>Admin Executive Dashboard</span>
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Event Overview</h1>
          <p className="text-xs text-slate-400 mt-1">
            Live operational dashboard for INNOVATHON 2026. Teams are the primary participating units.
          </p>
        </div>
        <button
          onClick={fetchOverview}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-200 bg-slate-800 border border-slate-700 rounded-xl hover:bg-slate-700 transition shadow-sm self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-indigo-400' : ''}`} />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* Primary KPI Hero: Total Registered Teams */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 border border-indigo-500/30 shadow-2xl p-8 sm:p-10">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 -mb-8 w-64 h-64 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 mb-4">
              <ShieldCheck className="w-4 h-4 text-indigo-400" />
              <span>Verified Participating Unit Count</span>
            </div>
            <p className="text-sm font-medium text-slate-400 uppercase tracking-wider">
              Total Registered Teams
            </p>
            <div className="flex items-baseline gap-4 mt-2">
              <span className="text-6xl sm:text-7xl font-black text-white tracking-tight">
                {loading ? (
                  <span className="inline-block w-20 h-14 bg-slate-800 rounded animate-pulse" />
                ) : (
                  totalTeams
                )}
              </span>
              <span className="text-lg font-bold text-indigo-400">
                Registered Teams
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 mt-2 max-w-xl">
              Dynamically retrieved in real time from MongoDB Atlas across all 4 official challenge streams and 25 problem tracks.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 self-start md:self-center">
            <Link
              to="/admin/teams"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-lg shadow-indigo-600/30 transition"
            >
              <Users className="w-4 h-4" />
              <span>Browse Teams</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/admin/submissions"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-sm font-semibold transition"
            >
              <FileText className="w-4 h-4" />
              <span>Review Submissions</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Operational Quick Shortcuts */}
      <div>
        <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">
          Core Administrative Workflows
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <Link
            to="/admin/teams"
            className="group p-6 rounded-2xl bg-white border border-slate-200 hover:border-indigo-500 shadow-sm hover:shadow-md transition flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4 group-hover:scale-105 transition">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-base group-hover:text-indigo-600 transition">
                Teams Directory
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                View all registered teams, team leaders, faculty mentors, and deep-dive team rosters.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-semibold text-indigo-600 gap-1">
              <span>Manage Teams</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
            </div>
          </Link>

          <Link
            to="/admin/submissions"
            className="group p-6 rounded-2xl bg-white border border-slate-200 hover:border-indigo-500 shadow-sm hover:shadow-md transition flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4 group-hover:scale-105 transition">
                <FileText className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-base group-hover:text-blue-600 transition">
                Rounds & Submissions
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Inspect multi-round project abstracts, technical documents, code repositories, and links.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-semibold text-blue-600 gap-1">
              <span>View Submissions</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
            </div>
          </Link>

          <Link
            to="/admin/rounds"
            className="group p-6 rounded-2xl bg-white border border-slate-200 hover:border-indigo-500 shadow-sm hover:shadow-md transition flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-4 group-hover:scale-105 transition">
                <Layers className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-base group-hover:text-purple-600 transition">
                Rounds & Payments
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Shortlist teams for Round 2 & 3, configure registration fees, and verify payment receipts.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-semibold text-purple-600 gap-1">
              <span>Manage Rounds</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
            </div>
          </Link>

          <Link
            to="/admin/results"
            className="group p-6 rounded-2xl bg-white border border-slate-200 hover:border-indigo-500 shadow-sm hover:shadow-md transition flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4 group-hover:scale-105 transition">
                <Award className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-base group-hover:text-amber-600 transition">
                Results & Emails
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Publish round shortlists, declare final winners, and send official email announcements.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-semibold text-amber-600 gap-1">
              <span>Announce Results</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
            </div>
          </Link>
        </div>
      </div>

      {/* Official Challenge Streams & 25 Problem Tracks Section */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2 text-indigo-600 text-xs font-bold uppercase tracking-wider mb-1">
              <Layers className="w-4 h-4" />
              <span>Official Curriculum</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              4 Challenge Streams & 25 Problem Tracks
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Standardized problem domains governing team registrations and evaluation rubrics.
            </p>
          </div>
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 self-start sm:self-auto">
            Total 25 Active Tracks
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-6">
          {OFFICIAL_STREAMS.map((stream) => {
            const isExpanded = expandedStream === stream.name;
            return (
              <div
                key={stream.name}
                className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 hover:border-slate-300 transition"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{stream.icon}</span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-700">
                          {stream.tag}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500">
                          {stream.tracks.length} Tracks
                        </span>
                      </div>
                      <h3 className="font-bold text-slate-900 text-sm mt-1">
                        {stream.name}
                      </h3>
                    </div>
                  </div>
                  <button
                    onClick={() => toggleStream(stream.name)}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200 transition"
                    title={isExpanded ? 'Collapse tracks' : 'Expand tracks'}
                  >
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <p className="text-xs text-slate-600 mt-2">{stream.description}</p>

                {isExpanded && (
                  <div className="mt-4 pt-3 border-t border-slate-200">
                    <p className="text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                      Problem Tracks:
                    </p>
                    <ul className="space-y-1.5">
                      {stream.tracks.map((track, idx) => (
                        <li
                          key={idx}
                          className="text-xs text-slate-600 flex items-start gap-2 bg-white p-2 rounded-lg border border-slate-100"
                        >
                          <span className="font-mono text-[10px] text-indigo-500 font-bold mt-0.5">
                            {idx + 1}.
                          </span>
                          <span>{track}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
