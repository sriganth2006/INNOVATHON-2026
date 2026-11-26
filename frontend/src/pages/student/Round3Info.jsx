/**
 * Round3Info.jsx — On-Site 24-Hour Hackathon Logistics & Finalist Information:
 * Displays venue address, reporting time, event schedule, 24-hour guidelines,
 * and finalist/award recognition.
 * Theme: Sky Blue & White modern, minimal, premium design.
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import paymentService from '../../services/paymentService';
import teamService from '../../services/teamService';
import settingsService from '../../services/settingsService';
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
  CheckCircle2,
  Navigation,
  Coffee,
  Wifi,
  Laptop,
} from 'lucide-react';

export default function Round3Info() {
  const [loading, setLoading] = useState(true);
  const [venueData, setVenueData] = useState(null);
  const [teamData, setTeamData] = useState(null);
  const [scheduleData, setScheduleData] = useState(null);

  const fetchLogistics = async () => {
    setLoading(true);
    try {
      const [teamRes, venueRes, scheduleRes] = await Promise.all([
        teamService.getMyTeam(),
        paymentService.getRound3Venue().catch(() => ({ success: false })),
        settingsService.getEventSchedule().catch(() => ({ success: false })),
      ]);

      if (teamRes.success) {
        setTeamData(teamRes.data);
      }
      if (venueRes.success && venueRes.data?.round3Venue) {
        setVenueData(venueRes.data.round3Venue);
      }
      if (scheduleRes.success && scheduleRes.data?.eventSchedule) {
        setScheduleData(scheduleRes.data.eventSchedule);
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
          <RefreshCw className="w-8 h-8 animate-spin text-sky-500" />
          <p className="text-xs text-slate-500 font-medium">Loading Round 3 logistics...</p>
        </div>
      </div>
    );
  }

  const team = teamData?.team;
  const isRound3Qualified = team?.currentRound >= 3 || team?.status === 'Finalist';

  // ── 1. Locked State: Not Qualified for Round 3 ───────────────────────────────
  if (!isRound3Qualified) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
        <div className="bg-[#151E34] border border-slate-800 rounded-3xl p-8 sm:p-12 text-center space-y-5 shadow-xl">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <div className="max-w-md mx-auto space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
              <Award className="w-3.5 h-3.5 text-amber-400" />
              Finalist Round
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Round 3 On-Site Hackathon
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Round 3 venue logistics, reporting schedules, and 24-hour hackathon instructions will be unlocked for teams selected from Round 2 technical evaluation.
            </p>
          </div>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              to="/student/submissions"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950 rounded-xl text-xs font-bold transition shadow-md shadow-cyan-500/25"
            >
              <span>View Submissions Status</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ── 2. Qualified Round 3 / Finalist View ─────────────────────────────────────
  const { name, address, reportingTime, date, instructions } = venueData || {
    name: 'Sri Ramakrishna Institute of Technology, Coimbatore — Main Auditorium',
    address: 'Sri Ramakrishna Institute of Technology, Vattamalaipalayam, NGGO Colony Post, Coimbatore, Tamil Nadu 641022',
    reportingTime: '08:30 AM IST',
    date: new Date('2026-12-21T09:00:00+05:30'),
    instructions: '1. Bring college ID card and laptop with development tools pre-installed.\n2. Wi-Fi credentials will be issued upon check-in.\n3. Continuous 24-hour on-site mentorship and refreshment schedules.\n4. Final jury evaluation and live prototype demo on Day 2.',
  };

  const isFinalist = team?.status === 'Finalist';

  const formatScheduleDate = (isoStr) => {
    if (!isoStr) return null;
    const d = new Date(isoStr);
    return isNaN(d.getTime()) ? null : d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const day1Str = formatScheduleDate(scheduleData?.round3Day1Date);
  const day2Str = formatScheduleDate(scheduleData?.round3Day2Date);
  const scheduleDateRange = day1Str && day2Str ? `${day1Str} – ${day2Str}` : day1Str || null;
  const displayDate = scheduleDateRange || (date ? new Date(date).toLocaleDateString('en-IN', { dateStyle: 'full' }) : 'December 21, 2026 – December 22, 2026');
  const finalReportingTime = scheduleData?.round3ReportingTime || reportingTime || '08:30 AM IST';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-[#151E34] border border-slate-800 p-6 sm:p-8 shadow-xl">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Grand Finale Finalist
              </span>
              <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                Zero Additional Fee
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Round 3: 24-Hour On-Site Hackathon
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Congratulations! Your team has advanced to the live grand finale of INNOVATHON 2026. Review your reporting schedule, venue directions, and on-site checklist below.
            </p>
          </div>

          <div className="shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30 shadow-xs">
              <Award className="w-4 h-4 text-amber-400" />
              Finalist Team Qualified
            </span>
          </div>
        </div>
      </div>

      {/* ── Key Logistics Grid ────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1: Reporting Date & Time */}
        <div className="bg-[#151E34] border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Reporting Schedule</span>
              <span className="text-sm font-bold text-white">{displayDate}</span>
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0A0F1D] border border-slate-800 space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Reporting Time:</span>
              <span className="font-mono font-bold text-amber-400">{finalReportingTime}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Hackathon Duration:</span>
              <span className="font-semibold text-slate-200">24 Hours Continuous</span>
            </div>
          </div>
        </div>

        {/* Card 2: Campus Venue */}
        <div className="bg-[#151E34] border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Host Institution</span>
              <span className="text-sm font-bold text-white">SRIT Coimbatore</span>
            </div>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
            {name}
          </p>
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Sri Ramakrishna Institute of Technology Coimbatore')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-400 hover:text-cyan-300 transition"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Open in Google Maps &rarr;</span>
          </a>
        </div>

        {/* Card 3: Free Finalist Amenities */}
        <div className="bg-[#151E34] border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Finalist Coverage</span>
              <span className="text-sm font-bold text-emerald-400">₹0 Additional Fee</span>
            </div>
          </div>
          <div className="space-y-1.5 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <Coffee className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Full meals, tea &amp; refreshments provided</span>
            </div>
            <div className="flex items-center gap-2">
              <Wifi className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>High-speed dedicated Wi-Fi credentials</span>
            </div>
            <div className="flex items-center gap-2">
              <Terminal className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Hardware power benches &amp; mentorship access</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Venue Full Address & Guidelines ──────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-[#151E34] border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <MapPin className="w-5 h-5 text-cyan-400" />
            <span>Venue Address &amp; Directions</span>
          </h2>
          <div className="p-4 rounded-xl bg-[#0A0F1D] border border-slate-800 text-xs text-slate-300 space-y-2">
            <p className="font-semibold text-white leading-relaxed">{name}</p>
            <p className="text-slate-400 leading-relaxed">{address}</p>
          </div>
          <div className="text-xs text-slate-400 leading-relaxed">
            Located at Vattamalaipalayam, accessible via Coimbatore North Railway Station (14 km) and Gandhipuram Central Bus Stand (16 km). Local bus connectivity is available along the Mettupalayam highway.
          </div>
        </div>

        <div className="lg:col-span-6 bg-[#151E34] border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Laptop className="w-5 h-5 text-amber-400" />
            <span>Participant Instructions &amp; Checklist</span>
          </h2>
          <div className="p-4 rounded-xl bg-[#0A0F1D] border border-slate-800 text-xs text-slate-300 leading-relaxed whitespace-pre-line font-normal space-y-2">
            {instructions}
          </div>
        </div>
      </div>
    </div>
  );
}
