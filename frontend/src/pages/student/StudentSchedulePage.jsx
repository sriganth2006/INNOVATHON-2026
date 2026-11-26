/**
 * StudentSchedulePage.jsx — Dedicated Event Schedule & Timeline for INNOVATHON 2026.
 * Reuses existing HackathonSettings event schedule data and SubmissionCountdown component.
 * Standardized on Asia/Kolkata (IST).
 * Theme: Sky Blue & White modern, minimal, premium design.
 */

import React, { useState, useEffect } from 'react';
import settingsService from '../../services/settingsService';
import SubmissionCountdown, { getSubmissionWindowStatus, formatToIST } from '../../components/common/SubmissionCountdown';
import { toast } from 'react-hot-toast';
import {
  CalendarClock,
  Clock,
  CheckCircle2,
  AlertCircle,
  XCircle,
  MapPin,
  FileText,
  Code2,
  Award,
  RefreshCw,
  Sparkles,
} from 'lucide-react';

export default function StudentSchedulePage() {
  const [loading, setLoading] = useState(true);
  const [eventSchedule, setEventSchedule] = useState({
    round1StartDate: null,
    round1EndDate: null,
    round1Description: 'Free concept paper submission (PDF/Drive).',
    round2StartDate: null,
    round2EndDate: null,
    round2Description: 'Shortlisted teams complete one-time ₹1,500 team fee to unlock prototype submission.',
    round3Day1Date: null,
    round3Day2Date: null,
    round3ReportingTime: '08:30 AM IST',
    round3Description: '24-hour on-campus hackathon at Sri Ramakrishna Institute of Technology, Coimbatore.',
  });

  const fetchSchedule = async () => {
    setLoading(true);
    try {
      const res = await settingsService.getEventSchedule();
      if (res.success && res.data?.eventSchedule) {
        setEventSchedule(res.data.eventSchedule);
      }
    } catch (err) {
      toast.error('Failed to load event schedule.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSchedule();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-8 h-8 animate-spin text-sky-500" />
          <p className="text-xs text-slate-500 font-medium">Loading hackathon schedule...</p>
        </div>
      </div>
    );
  }

  const r1Window = getSubmissionWindowStatus(eventSchedule?.round1StartDate, eventSchedule?.round1EndDate);
  const r2Window = getSubmissionWindowStatus(eventSchedule?.round2StartDate, eventSchedule?.round2EndDate);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <CalendarClock className="w-4 h-4" />
            <span>Master Timeline</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Event Schedule &amp; Deadlines
          </h1>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Live opening windows, submission deadlines, and on-campus reporting schedules standardized on Indian Standard Time (Asia/Kolkata).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono text-cyan-400 bg-[#0A0F1D] border border-slate-800 px-3 py-1 rounded-full shadow-xs">
            Timezone: Asia/Kolkata (IST)
          </span>
        </div>
      </div>

      {/* Rounds Timeline */}
      <div className="space-y-6">
        {/* ROUND 1 */}
        <div className="bg-[#151E34] border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-5">
          <SubmissionCountdown
            startDate={eventSchedule?.round1StartDate}
            endDate={eventSchedule?.round1EndDate}
            roundName="Round 1 Concept Submission"
          />

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-cyan-400 uppercase tracking-wider mb-1">
                <FileText className="w-4 h-4" />
                <span>Round 1: Concept Paper &amp; Project Abstract</span>
              </div>
              <h2 className="text-xl font-bold text-white">Idea Screening &amp; Evaluation</h2>
              <p className="text-xs text-slate-400 mt-1 max-w-xl">
                {eventSchedule?.round1Description || 'Free concept paper submission (PDF/Drive).'}
              </p>
            </div>

            <div className="text-right flex flex-col items-start md:items-end gap-1">
              <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                Registration Fee: FREE
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
            <div className="p-3.5 bg-[#0A0F1D] rounded-xl border border-slate-800 space-y-1">
              <span className="text-slate-400 font-sans uppercase font-bold text-[10px]">
                Submissions Open
              </span>
              <div className="text-white font-semibold">
                {formatToIST(eventSchedule?.round1StartDate)}
              </div>
            </div>

            <div className="p-3.5 bg-[#0A0F1D] rounded-xl border border-slate-800 space-y-1">
              <span className="text-slate-400 font-sans uppercase font-bold text-[10px]">
                Submission Deadline
              </span>
              <div className="text-white font-semibold">
                {formatToIST(eventSchedule?.round1EndDate)}
              </div>
            </div>
          </div>
        </div>

        {/* ROUND 2 */}
        <div className="bg-[#151E34] border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-5">
          <SubmissionCountdown
            startDate={eventSchedule?.round2StartDate}
            endDate={eventSchedule?.round2EndDate}
            roundName="Round 2 Technical Prototype"
          />

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-cyan-400 uppercase tracking-wider mb-1">
                <Code2 className="w-4 h-4" />
                <span>Round 2: Technical Prototype Review</span>
              </div>
              <h2 className="text-xl font-bold text-white">Code &amp; Architecture Submission</h2>
              <p className="text-xs text-slate-400 mt-1 max-w-xl">
                {eventSchedule?.round2Description || 'Shortlisted teams complete one-time ₹1,500 team fee to unlock prototype submission.'}
              </p>
            </div>

            <div className="text-right flex flex-col items-start md:items-end gap-1">
              <span className="text-xs font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 rounded-full">
                Team Fee: ₹1,500 (One-Time)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
            <div className="p-3.5 bg-[#0A0F1D] rounded-xl border border-slate-800 space-y-1">
              <span className="text-slate-400 font-sans uppercase font-bold text-[10px]">
                Submissions Open
              </span>
              <div className="text-white font-semibold">
                {formatToIST(eventSchedule?.round2StartDate)}
              </div>
            </div>

            <div className="p-3.5 bg-[#0A0F1D] rounded-xl border border-slate-800 space-y-1">
              <span className="text-slate-400 font-sans uppercase font-bold text-[10px]">
                Submission Deadline
              </span>
              <div className="text-white font-semibold">
                {formatToIST(eventSchedule?.round2EndDate)}
              </div>
            </div>
          </div>
        </div>

        {/* ROUND 3 */}
        <div className="bg-[#151E34] border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider mb-1">
                <Award className="w-4 h-4" />
                <span>Round 3: Grand Finale &amp; On-Campus Hackathon</span>
              </div>
              <h2 className="text-xl font-bold text-white">24-Hour Live Hackathon</h2>
              <p className="text-xs text-slate-400 mt-1 max-w-xl">
                {eventSchedule?.round3Description || '24-hour on-campus hackathon at Sri Ramakrishna Institute of Technology, Coimbatore.'}
              </p>
            </div>

            <div className="text-right flex flex-col items-start md:items-end gap-1">
              <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                No Extra Fee for Finalists
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-mono">
            <div className="p-3.5 bg-[#0A0F1D] rounded-xl border border-slate-800 space-y-1">
              <span className="text-slate-400 font-sans uppercase font-bold text-[10px]">
                Day 1 Event Date
              </span>
              <div className="text-white font-semibold">
                {formatToIST(eventSchedule?.round3Day1Date)}
              </div>
            </div>

            <div className="p-3.5 bg-[#0A0F1D] rounded-xl border border-slate-800 space-y-1">
              <span className="text-slate-400 font-sans uppercase font-bold text-[10px]">
                Day 2 Event Date
              </span>
              <div className="text-white font-semibold">
                {formatToIST(eventSchedule?.round3Day2Date)}
              </div>
            </div>

            <div className="p-3.5 bg-[#0A0F1D] rounded-xl border border-slate-800 space-y-1">
              <span className="text-slate-400 font-sans uppercase font-bold text-[10px]">
                Reporting Time
              </span>
              <div className="text-amber-400 font-semibold">
                {eventSchedule?.round3ReportingTime || '08:30 AM IST'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
