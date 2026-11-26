/**
 * AdminOverview.jsx — Comprehensive Executive Dashboard for INNOVATHON 2026 Admin Portal.
 * Features:
 * - High-level KPI operational statistics (Students, Teams, Payments, Revenue, Mentors)
 * - Domain participation & collegiate distribution analytics
 * - Dedicated ₹1,500 Payment & Collection overview
 * - Multi-Round Submission progress tracking
 * - Real-time recent teams & payment activity feeds
 * - Quick administrative action shortcuts to all 8 core workflows
 * - Preserves 4 Challenge Streams & 25 Problem Tracks reference
 * Adheres strictly to design-taste-frontend and MVC data contracts.
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import adminService from '../../services/adminService';
import paymentService from '../../services/paymentService';
import teamService from '../../services/teamService';
import submissionService from '../../services/submissionService';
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
  CreditCard,
  CheckCircle2,
  Clock,
  XCircle,
  GraduationCap,
  School,
  Settings,
  Mail,
  Activity,
  AlertCircle,
  ExternalLink,
  DollarSign,
  TrendingUp,
} from 'lucide-react';

const OFFICIAL_STREAMS = [
  {
    name: 'Agentic AI',
    tag: 'Stream 1',
    icon: '🤖',
    color: 'from-blue-600 to-indigo-600',
    description: 'Intelligent systems, predictive models, autonomous agents, and multi-agent workflows using AI/ML.',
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
  const [loading, setLoading] = useState(true);
  const [lastRefreshed, setLastRefreshed] = useState(null);
  const [expandedStream, setExpandedStream] = useState(null);
  const [activityTab, setActivityTab] = useState('teams'); // 'teams' | 'payments'

  // Overview Data States
  const [overviewData, setOverviewData] = useState(null);
  const [paymentStats, setPaymentStats] = useState(null);
  const [recentPayments, setRecentPayments] = useState([]);
  const [recentTeams, setRecentTeams] = useState([]);
  const [r1Stats, setR1Stats] = useState({ total: 0, underReview: 0, shortlisted: 0 });
  const [r2Stats, setR2Stats] = useState({ total: 0 });

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [overviewRes, paymentRes, teamsRes, r1Res, r2Res] = await Promise.allSettled([
        adminService.getOverviewStats(),
        paymentService.listPayments({ limit: 6 }),
        teamService.getAdminTeams({ limit: 6 }),
        submissionService.getAdminSubmissions({ round: 1, limit: 1 }),
        submissionService.getAdminSubmissions({ round: 2, limit: 1 }),
      ]);

      if (overviewRes.status === 'fulfilled' && overviewRes.value.success) {
        setOverviewData(overviewRes.value.data);
      }

      if (paymentRes.status === 'fulfilled' && paymentRes.value.success) {
        setPaymentStats(paymentRes.value.data?.stats || null);
        setRecentPayments(paymentRes.value.data?.payments || []);
      }

      if (teamsRes.status === 'fulfilled' && teamsRes.value.success) {
        setRecentTeams(teamsRes.value.data?.teams || []);
      }

      if (r1Res.status === 'fulfilled' && r1Res.value.success) {
        const total = r1Res.value.data?.pagination?.total || 0;
        setR1Stats((prev) => ({ ...prev, total }));
      }

      if (r2Res.status === 'fulfilled' && r2Res.value.success) {
        const total = r2Res.value.data?.pagination?.total || 0;
        setR2Stats({ total });
      }

      setLastRefreshed(new Date());
    } catch (err) {
      toast.error('Failed to load complete dashboard metrics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const toggleStream = (name) => {
    setExpandedStream((prev) => (prev === name ? null : name));
  };

  const totalTeams = overviewData?.totalTeams ?? overviewData?.totals?.teams ?? 0;
  const totals = overviewData?.totals || {};
  const domainDist = overviewData?.domainDistribution || [];
  const collegeDist = overviewData?.collegeDistribution || [];

  // Calculate domain max count for percentage bars
  const maxDomainCount = Math.max(...domainDist.map((d) => d.count), 1);
  const maxCollegeCount = Math.max(...collegeDist.map((c) => c.count), 1);

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* ── 1. Top Header Banner ────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-6 sm:p-8 rounded-2xl shadow-xl">
        <div>
          <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-1.5">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <span>INNOVATHON 2026 Admin Operations</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Administrative Operations Center
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
            Live operational intelligence across student registrations, teams, multi-round evaluations, and ₹1,500 team fee verifications.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          {lastRefreshed && (
            <span className="text-[11px] font-mono text-slate-400">
              Synced: {lastRefreshed.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          )}
          <button
            onClick={fetchDashboardData}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-200 bg-slate-800 border border-slate-700 rounded-xl hover:bg-slate-700 transition shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-indigo-400' : ''}`} />
            <span>Refresh Dashboard</span>
          </button>
        </div>
      </div>

      {/* ── 2. Primary KPI Executive Grid ───────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {/* KPI 1: Teams */}
        <div className="p-5 rounded-2xl bg-[#151E34] border border-slate-800 shadow-xl flex flex-col justify-between hover:border-cyan-400/50 transition">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Teams</span>
              <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-white">
              {loading ? <span className="inline-block w-12 h-7 bg-slate-800 rounded animate-pulse" /> : totalTeams}
            </div>
            <p className="text-xs text-slate-400 mt-1 truncate">
              {paymentStats?.totalShortlisted || 0} Shortlisted Teams
            </p>
          </div>
          <Link
            to="/admin/teams"
            className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between text-xs font-semibold text-cyan-400 hover:text-cyan-300"
          >
            <span>Teams Directory</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* KPI 2: Students */}
        <div className="p-5 rounded-2xl bg-[#151E34] border border-slate-800 shadow-xl flex flex-col justify-between hover:border-cyan-400/50 transition">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Students</span>
              <div className="w-8 h-8 rounded-lg bg-sky-500/10 text-sky-400 flex items-center justify-center">
                <GraduationCap className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-white">
              {loading ? <span className="inline-block w-12 h-7 bg-slate-800 rounded animate-pulse" /> : totals.students || 0}
            </div>
            <p className="text-xs text-emerald-400 font-medium mt-1 truncate">
              {totals.verifiedStudents || 0} Verified Students
            </p>
          </div>
          <Link
            to="/admin/students"
            className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between text-xs font-semibold text-cyan-400 hover:text-cyan-300"
          >
            <span>Students Registry</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* KPI 3: Verified Payments */}
        <div className="p-5 rounded-2xl bg-[#151E34] border border-slate-800 shadow-xl flex flex-col justify-between hover:border-cyan-400/50 transition">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Verified Fees</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-white">
              {loading ? <span className="inline-block w-12 h-7 bg-slate-800 rounded animate-pulse" /> : paymentStats?.totalSuccessful || 0}
            </div>
            <p className="text-xs text-slate-400 mt-1 truncate">
              {paymentStats?.totalPending || 0} Pending Verification
            </p>
          </div>
          <Link
            to="/admin/rounds"
            className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between text-xs font-semibold text-emerald-400 hover:text-emerald-300"
          >
            <span>Review Payments</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* KPI 4: Total Collection */}
        <div className="p-5 rounded-2xl bg-[#151E34] border border-slate-800 shadow-xl flex flex-col justify-between hover:border-cyan-400/50 transition">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Fee Collection</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                <CreditCard className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-white">
              {loading ? (
                <span className="inline-block w-16 h-7 bg-slate-800 rounded animate-pulse" />
              ) : (
                `₹${((paymentStats?.totalRevenue ?? (paymentStats?.totalSuccessful || 0) * 1500)).toLocaleString('en-IN')}`
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1 truncate">
              ₹1,500 / Shortlisted Team
            </p>
          </div>
          <Link
            to="/admin/rounds"
            className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between text-xs font-semibold text-emerald-400 hover:text-emerald-300"
          >
            <span>Fee Records</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* KPI 5: Round 1 Submissions */}
        <div className="p-5 rounded-2xl bg-[#151E34] border border-slate-800 shadow-xl flex flex-col justify-between hover:border-cyan-400/50 transition">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">R1 Concepts</span>
              <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center">
                <FileText className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-white">
              {loading ? <span className="inline-block w-12 h-7 bg-slate-800 rounded animate-pulse" /> : r1Stats.total}
            </div>
            <p className="text-xs text-slate-400 mt-1 truncate">
              R2: {r2Stats.total} Submissions
            </p>
          </div>
          <Link
            to="/admin/submissions"
            className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between text-xs font-semibold text-cyan-400 hover:text-cyan-300"
          >
            <span>Submissions Hub</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* KPI 6: Faculty Mentors */}
        <div className="p-5 rounded-2xl bg-[#151E34] border border-slate-800 shadow-xl flex flex-col justify-between hover:border-cyan-400/50 transition">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Mentored Teams</span>
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center">
                <Award className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-white">
              {loading ? <span className="inline-block w-12 h-7 bg-slate-800 rounded animate-pulse" /> : totals.mentors || 0}
            </div>
            <p className="text-xs text-slate-400 mt-1 truncate">
              Teams with Faculty Guide
            </p>
          </div>
          <Link
            to="/admin/teams"
            className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between text-xs font-semibold text-amber-400 hover:text-amber-300"
          >
            <span>View Teams &amp; Mentors</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* ── 3. Operational Quick Action Workflows ───────────────────────────── */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold text-slate-600 uppercase tracking-wider">
            Administrative Management Suites
          </h2>
          <span className="text-xs text-slate-500">8 Integrated Control Panels</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            to="/admin/teams"
            className="group p-5 rounded-3xl bg-[#151E34] border border-slate-800 hover:border-cyan-400/50 shadow-xl transition flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center group-hover:scale-105 transition">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-white text-sm group-hover:text-cyan-400 transition">
                Teams Directory
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Inspect teams, manage leaders, rosters, and assign faculty mentors.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-semibold text-cyan-400 gap-1">
              <span>Open Teams</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
            </div>
          </Link>

          <Link
            to="/admin/submissions"
            className="group p-5 rounded-3xl bg-[#151E34] border border-slate-800 hover:border-cyan-400/50 shadow-xl transition flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-400 flex items-center justify-center group-hover:scale-105 transition">
                <FileText className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-white text-sm group-hover:text-cyan-400 transition">
                Rounds &amp; Submissions
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Review multi-round abstracts, prototype reports, and download ZIP archives.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-semibold text-cyan-400 gap-1">
              <span>Inspect Submissions</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
            </div>
          </Link>

          <Link
            to="/admin/rounds"
            className="group p-5 rounded-3xl bg-[#151E34] border border-slate-800 hover:border-cyan-400/50 shadow-xl transition flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center group-hover:scale-105 transition">
                <CreditCard className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-white text-sm group-hover:text-emerald-400 transition">
                Payment Verification &amp; Rounds
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Audit ₹1,500 UTR proofs, verify screenshots, and shortlist teams.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-semibold text-emerald-400 gap-1">
              <span>Audit Payments</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
            </div>
          </Link>

          <Link
            to="/admin/students"
            className="group p-5 rounded-3xl bg-[#151E34] border border-slate-800 hover:border-cyan-400/50 shadow-xl transition flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center group-hover:scale-105 transition">
                <GraduationCap className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-white text-sm group-hover:text-purple-400 transition">
                Students Registry
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Search individual students, verify email statuses, and view colleges.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-semibold text-purple-400 gap-1">
              <span>View Registry</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
            </div>
          </Link>

          <Link
            to="/admin/teams"
            className="group p-5 rounded-3xl bg-[#151E34] border border-slate-800 hover:border-cyan-400/50 shadow-xl transition flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center group-hover:scale-105 transition">
                <Award className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-white text-sm group-hover:text-amber-400 transition">
                Teams &amp; Mentors
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Inspect participating teams, roster compositions, and team faculty guides.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-semibold text-amber-400 gap-1">
              <span>View Teams Roster</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
            </div>
          </Link>

          <Link
            to="/admin/results"
            className="group p-5 rounded-3xl bg-[#151E34] border border-slate-800 hover:border-cyan-400/50 shadow-xl transition flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center group-hover:scale-105 transition">
                <Mail className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-white text-sm group-hover:text-rose-400 transition">
                Results &amp; Email Center
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Publish round outcomes, dispatch notifications, and retry failed emails.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-semibold text-rose-400 gap-1">
              <span>Email Dispatch</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
            </div>
          </Link>

          <Link
            to="/admin/contact-messages"
            className="group p-5 rounded-3xl bg-[#151E34] border border-slate-800 hover:border-cyan-400/50 shadow-xl transition flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center group-hover:scale-105 transition">
                <Mail className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-white text-sm group-hover:text-cyan-400 transition">
                Contact Inquiries
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Review and respond to inquiries submitted through the public portal.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-semibold text-cyan-400 gap-1">
              <span>Support Inbox</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
            </div>
          </Link>

          <Link
            to="/admin/settings"
            className="group p-5 rounded-3xl bg-[#151E34] border border-slate-800 hover:border-cyan-400/50 shadow-xl transition flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-slate-800 text-slate-300 flex items-center justify-center group-hover:scale-105 transition border border-slate-700">
                <Settings className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-white text-sm group-hover:text-white transition">
                Settings &amp; Guidelines
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Configure event dates in IST, UPI merchant ID/QR, and rules.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-semibold text-slate-300 gap-1">
              <span>Event Controls</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
            </div>
          </Link>
        </div>
      </div>

      {/* ── 4. Participation Analytics (Domain & Collegiate Breakdown) ─────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Challenge Stream / Domain Breakdown */}
        <div className="lg:col-span-6 bg-[#151E34] rounded-2xl p-6 border border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-cyan-400" />
                <span>Domain Participation Distribution</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">Team count across official challenge streams</p>
            </div>
            <span className="text-xs font-bold text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 px-2.5 py-1 rounded-lg">
              {domainDist.length} Active Domains
            </span>
          </div>

          {domainDist.length > 0 ? (
            <div className="space-y-3.5">
              {domainDist.map((d) => {
                const percentage = Math.round((d.count / (totalTeams || 1)) * 100);
                const barWidth = Math.round((d.count / maxDomainCount) * 100);
                return (
                  <div key={d.domain} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-300 truncate max-w-[280px]" title={d.domain}>
                        {d.domain}
                      </span>
                      <span className="font-mono text-cyan-400 font-bold">
                        {d.count} teams ({percentage}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400 transition-all duration-300"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8 text-xs text-slate-400">
              No domain registrations recorded yet.
            </div>
          )}
        </div>

        {/* Collegiate Breakdown */}
        <div className="lg:col-span-6 bg-[#151E34] rounded-2xl p-6 border border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <School className="w-4 h-4 text-sky-400" />
                <span>Top Institutional Participation</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">Student registrations grouped by college</p>
            </div>
            <span className="text-xs font-bold text-sky-300 bg-sky-500/10 border border-sky-500/20 px-2.5 py-1 rounded-lg">
              {collegeDist.length} Colleges
            </span>
          </div>

          {collegeDist.length > 0 ? (
            <div className="space-y-3.5">
              {collegeDist.slice(0, 6).map((c) => {
                const barWidth = Math.round((c.count / maxCollegeCount) * 100);
                return (
                  <div key={c.college} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-300 truncate max-w-[280px]" title={c.college}>
                        {c.college}
                      </span>
                      <span className="font-mono text-sky-400 font-bold">
                        {c.count} students
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-sky-400 transition-all duration-300"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8 text-xs text-slate-400">
              No college distributions recorded yet.
            </div>
          )}
        </div>
      </div>

      {/* ── 5. Recent Operational Feeds (Teams & Payments) ─────────────────── */}
      <div className="bg-[#151E34] rounded-2xl border border-slate-800 shadow-sm p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              <span>Recent Operational Activity</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">Real-time records from MongoDB Atlas database</p>
          </div>

          <div className="flex items-center gap-2 bg-[#0A0F1D] border border-slate-800 p-1 rounded-xl self-start sm:self-auto">
            <button
              onClick={() => setActivityTab('teams')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                activityTab === 'teams'
                  ? 'bg-slate-800 text-cyan-400 shadow-sm border border-slate-700'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Recent Teams ({recentTeams.length})
            </button>
            <button
              onClick={() => setActivityTab('payments')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                activityTab === 'payments'
                  ? 'bg-slate-800 text-cyan-400 shadow-sm border border-slate-700'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Recent Payments ({recentPayments.length})
            </button>
          </div>
        </div>

        {/* Tab 1: Recent Teams */}
        {activityTab === 'teams' && (
          <div className="overflow-x-auto">
            {recentTeams.length > 0 ? (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[10px]">
                    <th className="pb-3 font-semibold">Team Name / ID</th>
                    <th className="pb-3 font-semibold">Team Leader</th>
                    <th className="pb-3 font-semibold">Domain</th>
                    <th className="pb-3 font-semibold">Faculty Mentor</th>
                    <th className="pb-3 font-semibold">Status</th>
                    <th className="pb-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {recentTeams.map((team) => (
                    <tr key={team._id} className="hover:bg-slate-800/40 transition">
                      <td className="py-3 pr-3">
                        <div className="font-bold text-white">{team.teamName}</div>
                        <div className="text-[10px] font-mono text-cyan-400">{team.teamId}</div>
                      </td>
                      <td className="py-3 pr-3 text-slate-300">
                        {team.leader?.fullName || '—'}
                      </td>
                      <td className="py-3 pr-3 text-slate-300 truncate max-w-[200px]" title={team.domain}>
                        {team.domain || 'Unassigned'}
                      </td>
                      <td className="py-3 pr-3 text-slate-300">
                        {team.mentorName || team.mentor?.fullName || (
                          <span className="text-amber-400 font-medium text-[11px]">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 uppercase">
                          {team.status || 'Active'}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <Link
                          to={`/admin/teams/${team._id}`}
                          className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1"
                        >
                          <span>Details</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="text-center py-8 text-xs text-slate-400">
                No team records found.
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Recent Payments */}
        {activityTab === 'payments' && (
          <div className="overflow-x-auto">
            {recentPayments.length > 0 ? (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[10px]">
                    <th className="pb-3 font-semibold">Team Name / ID</th>
                    <th className="pb-3 font-semibold">Transaction ID / UTR</th>
                    <th className="pb-3 font-semibold">Amount</th>
                    <th className="pb-3 font-semibold">Status</th>
                    <th className="pb-3 font-semibold">Submitted At</th>
                    <th className="pb-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {recentPayments.map((p) => (
                    <tr key={p._id} className="hover:bg-slate-800/40 transition">
                      <td className="py-3 pr-3">
                        <div className="font-bold text-white">{p.team?.teamName || 'Team'}</div>
                        <div className="text-[10px] font-mono text-cyan-400">{p.team?.teamId}</div>
                      </td>
                      <td className="py-3 pr-3 font-mono text-slate-300">
                        {p.transactionId}
                      </td>
                      <td className="py-3 pr-3 font-bold text-white">
                        ₹{p.amount || 1500}
                      </td>
                      <td className="py-3 pr-3">
                        {p.status === 'Verified' && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            Verified
                          </span>
                        )}
                        {p.status === 'Submitted' && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                            Pending Review
                          </span>
                        )}
                        {p.status === 'Rejected' && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20">
                            Rejected
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-slate-400 text-[11px]">
                        {p.createdAt ? new Date(p.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                      </td>
                      <td className="py-3 text-right">
                        <Link
                          to="/admin/rounds"
                          className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1"
                        >
                          <span>Review</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="text-center py-8 text-xs text-slate-400">
                No payment submission records found.
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── 6. Official Challenge Streams & 25 Problem Tracks Section ─────── */}
      <div className="bg-[#151E34] rounded-2xl border border-slate-800 shadow-sm p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold uppercase tracking-wider mb-1">
              <Layers className="w-4 h-4" />
              <span>Official Curriculum</span>
            </div>
            <h2 className="text-xl font-bold text-white">
              4 Challenge Streams &amp; 25 Problem Tracks
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Standardized problem domains governing team registrations and evaluation rubrics.
            </p>
          </div>
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 self-start sm:self-auto">
            Total 25 Active Tracks
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-6">
          {OFFICIAL_STREAMS.map((stream) => {
            const isExpanded = expandedStream === stream.name;
            return (
              <div
                key={stream.name}
                className="rounded-2xl border border-slate-800 bg-[#0A0F1D] p-5 hover:border-slate-700 transition"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{stream.icon}</span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                          {stream.tag}
                        </span>
                        <span className="text-[11px] font-medium text-slate-400">
                          {stream.tracks.length} Tracks
                        </span>
                      </div>
                      <h3 className="font-bold text-white text-sm mt-1">
                        {stream.name}
                      </h3>
                    </div>
                  </div>
                  <button
                    onClick={() => toggleStream(stream.name)}
                    className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
                    title={isExpanded ? 'Collapse tracks' : 'Expand tracks'}
                  >
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <p className="text-xs text-slate-400 mt-2">{stream.description}</p>

                {isExpanded && (
                  <div className="mt-4 pt-3 border-t border-slate-800">
                    <p className="text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-2">
                      Problem Tracks:
                    </p>
                    <ul className="space-y-1.5">
                      {stream.tracks.map((track, idx) => (
                        <li
                          key={idx}
                          className="text-xs text-slate-300 flex items-start gap-2 bg-[#151E34] p-2 rounded-lg border border-slate-800"
                        >
                          <span className="font-mono text-[10px] text-cyan-400 font-bold mt-0.5">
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
