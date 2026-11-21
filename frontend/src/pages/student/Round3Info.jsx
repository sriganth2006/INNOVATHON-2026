/**
 * Round3Info.jsx — On-Site 24-Hour Hackathon Logistics & Finalist Information:
 * Displays venue address, reporting time, event schedule, 24-hour guidelines,
 * and finalist/award recognition.
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import paymentService from '../../services/paymentService';
import teamService from '../../services/teamService';
import { toast } from 'react-hot-toast';
import {
  MapPin,
  Calendar,
  Clock,
  Award,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  FileText,
  RefreshCw,
  Lock,
  ExternalLink,
  ChevronRight,
  Terminal,
  ArrowRight,
} from 'lucide-react';

export default function Round3Info() {
  const [loading, setLoading] = useState(true);
  const [venueData, setVenueData] = useState(null);
  const [teamData, setTeamData] = useState(null);

  const fetchLogistics = async () => {
    setLoading(true);
    try {
      const [teamRes, venueRes] = await Promise.all([
        teamService.getMyTeam(),
        paymentService.getRound3Venue().catch(() => ({ success: false })),
      ]);

      if (teamRes.success) {
        setTeamData(teamRes.data);
      }
      if (venueRes.success && venueRes.data?.round3Venue) {
        setVenueData(venueRes.data.round3Venue);
      }
    } catch (err) {
      toast.error('Failed to load Round 3 event logistics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogistics();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-8 h-8 animate-spin text-indigo-600" />
          <p className="text-sm text-slate-500 font-medium">Loading Round 3 logistics...</p>
        </div>
      </div>
    );
  }

  const team = teamData?.team;
  const isRound3Qualified = team?.currentRound >= 3 || team?.status === 'Finalist';

  // ── 1. Locked State ──────────────────────────────────────────────────────────
  if (!isRound3Qualified) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl p-8 sm:p-12 border border-slate-200 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto border border-slate-200">
            <Lock className="w-8 h-8" />
          </div>
          <div className="max-w-md mx-auto space-y-2">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Round 3 On-Site Hackathon
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Round 3 venue logistics, reporting schedules, and 24-hour instructions will be unlocked for teams selected from Round 2 technical evaluation.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ── 2. Payment Required Gating ──────────────────────────────────────────────
  if (team?.round3PaymentStatus !== 'Verified' && team?.status !== 'Finalist') {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl p-8 sm:p-12 border border-amber-200 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-200">
            <Lock className="w-8 h-8" />
          </div>
          <div className="max-w-md mx-auto space-y-2">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Round 3 Registration Payment Pending
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Your team has advanced to Round 3! Please submit and verify your common Round 3 registration fee (₹{team?.round3PaymentAmount || 1000}) to unlock venue logistics, reporting schedules, and 24-hour on-site hackathon instructions.
            </p>
            <div className="pt-2">
              <Link
                to="/student/payment"
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-md transition"
              >
                <span>Go to Payment Portal</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── 2. Qualified Round 3 / Finalist View ──────────────────────────────────────
  const { name, address, reportingTime, date, instructions } = venueData || {
    name: 'Sri Ramakrishna Institute of Technology, Coimbatore — Main Auditorium',
    address: 'Sri Ramakrishna Institute of Technology, Vattamalaipalayam, NGGO Colony Post, Coimbatore, Tamil Nadu 641022',
    reportingTime: '08:30 AM IST',
    date: new Date('2026-12-05T09:00:00Z'),
    instructions: '1. Bring college ID card and laptop with development tools pre-installed.\n2. Wi-Fi credentials will be issued upon check-in.\n3. Continuous 24-hour on-site mentorship and refreshment schedules.\n4. Final jury evaluation and live prototype demo on Day 2.',
  };

  const isFinalist = team?.status === 'Finalist';

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      {/* Banner */}
      <div className="bg-gradient-to-r from-amber-950 via-slate-900 to-indigo-950 text-white rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-800">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Round 3: 24-Hour On-Site Hackathon</h1>
            </div>
            <p className="text-sm text-slate-300">
              Congratulations! Your team has advanced to the live grand finale round of INNOVATHON 2026.
            </p>
          </div>

          {isFinalist && (
            <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-amber-400 text-slate-950 shadow-sm uppercase tracking-wider">
              <Award className="w-4 h-4 text-slate-950" />
              Designated Finalist
            </span>
          )}
        </div>
      </div>

      {/* Logistics Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Date & Time */}
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm space-y-2">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Calendar className="w-5 h-5" />
          </div>
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Event Date</h3>
          <p className="text-sm font-black text-slate-900">
            {date ? new Date(date).toLocaleDateString('en-IN', { dateStyle: 'full' }) : 'December 5, 2026'}
          </p>
        </div>

        {/* Reporting Time */}
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm space-y-2">
          <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Reporting Time</h3>
          <p className="text-sm font-black text-slate-900">{reportingTime || '08:30 AM IST'}</p>
        </div>

        {/* Venue */}
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm space-y-2">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <MapPin className="w-5 h-5" />
          </div>
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Venue Location</h3>
          <p className="text-sm font-black text-slate-900">{name || 'Sri Ramakrishna Institute of Technology, Coimbatore'}</p>
        </div>
      </div>

      {/* Venue Address Box */}
      <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <MapPin className="w-4 h-4 text-indigo-600" />
          <span>Full Campus Address</span>
        </h2>
        <p className="text-sm text-slate-700 leading-relaxed font-medium bg-slate-50 p-4 rounded-lg border border-slate-200">
          {address}
        </p>
      </div>

      {/* 24-Hour Hackathon Rules & Guidelines */}
      <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Terminal className="w-5 h-5 text-indigo-600" />
          <span>24-Hour Hackathon Instructions & Guidelines</span>
        </h2>

        <div className="p-4 rounded-xl bg-slate-900 text-slate-200 font-mono text-xs leading-relaxed whitespace-pre-line border border-slate-800">
          {instructions}
        </div>
      </div>
    </div>
  );
}
