/**
 * SubmissionCountdown.jsx — Reusable countdown & live submission window banner.
 * Displays:
 * - "Submission Not Started" + countdown to opening when now < startDate
 * - "Submission Open" + countdown to deadline when startDate <= now <= endDate
 * - "Submission Closed" + deadline timestamp when now > endDate
 * Standardized on Asia/Kolkata (IST).
 */

import React, { useState, useEffect } from 'react';
import { Clock, Calendar, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';

/**
 * Helper to determine submission window status given ISO date strings or Date objects.
 */
export function getSubmissionWindowStatus(startDate, endDate) {
  const now = new Date();
  const start = startDate ? new Date(startDate) : null;
  const end = endDate ? new Date(endDate) : null;

  if (start && !isNaN(start.getTime()) && now < start) {
    return {
      status: 'NOT_STARTED',
      label: 'Submission Not Started',
      targetDate: start,
      remainingMs: Math.max(0, start.getTime() - now.getTime()),
    };
  }

  if (end && !isNaN(end.getTime()) && now > end) {
    return {
      status: 'CLOSED',
      label: 'Submission Closed',
      targetDate: end,
      remainingMs: 0,
    };
  }

  return {
    status: 'OPEN',
    label: 'Submission Open',
    targetDate: end && !isNaN(end.getTime()) ? end : null,
    remainingMs: end && !isNaN(end.getTime()) ? Math.max(0, end.getTime() - now.getTime()) : null,
  };
}

/**
 * Format date in Asia/Kolkata (IST)
 */
export function formatToIST(dateVal) {
  if (!dateVal) return 'To be announced';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return 'To be announced';
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }) + ' IST';
}

function formatRemaining(ms) {
  if (ms === null || ms === undefined || ms <= 0) return '00d 00h 00m 00s';
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n) => String(n).padStart(2, '0');
  if (days > 0) {
    return `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  }
  return `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
}

export default function SubmissionCountdown({
  startDate,
  endDate,
  roundName = 'Submission',
  onStatusChange,
  className = '',
}) {
  const [windowInfo, setWindowInfo] = useState(() => getSubmissionWindowStatus(startDate, endDate));

  useEffect(() => {
    const update = () => {
      const info = getSubmissionWindowStatus(startDate, endDate);
      setWindowInfo(info);
      if (onStatusChange) {
        onStatusChange(info);
      }
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [startDate, endDate, onStatusChange]);

  const { status, label, targetDate, remainingMs } = windowInfo;

  // Render variations based on status
  if (status === 'NOT_STARTED') {
    return (
      <div
        className={`bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-amber-200 ${className}`}
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded border border-amber-500/30">
                  {label}
                </span>
                <span className="text-sm font-semibold text-white">{roundName}</span>
              </div>
              <p className="text-xs text-amber-300/80 mt-0.5 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 inline text-amber-400" />
                <span>Opens on: <strong className="text-white">{formatToIST(startDate)}</strong></span>
              </p>
            </div>
          </div>

          <div className="w-full sm:w-auto bg-slate-900/80 border border-amber-500/30 rounded-lg px-3.5 py-2 text-right">
            <span className="block text-[10px] uppercase font-bold tracking-wider text-amber-400">
              Opens In
            </span>
            <span className="text-sm sm:text-base font-mono font-extrabold text-amber-200">
              {formatRemaining(remainingMs)}
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'CLOSED') {
    return (
      <div
        className={`bg-rose-500/10 border border-rose-500/30 rounded-xl p-4 text-rose-200 ${className}`}
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
              <XCircle className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold uppercase tracking-wider text-rose-400 bg-rose-500/20 px-2 py-0.5 rounded border border-rose-500/30">
                  {label}
                </span>
                <span className="text-sm font-semibold text-white">{roundName}</span>
              </div>
              <p className="text-xs text-rose-300/80 mt-0.5 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 inline text-rose-400" />
                <span>Submission closed on: <strong className="text-white">{formatToIST(endDate)}</strong></span>
              </p>
            </div>
          </div>

          <div className="w-full sm:w-auto bg-slate-900/80 border border-rose-500/30 rounded-lg px-3.5 py-2 text-right">
            <span className="block text-[10px] uppercase font-bold tracking-wider text-rose-400">
              Window Status
            </span>
            <span className="text-xs sm:text-sm font-mono font-bold text-rose-300">
              Submissions Closed
            </span>
          </div>
        </div>
      </div>
    );
  }

  // OPEN
  return (
    <div
      className={`bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 text-emerald-200 ${className}`}
    >
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded border border-emerald-500/30">
                {label}
              </span>
              <span className="text-sm font-semibold text-white">{roundName}</span>
            </div>
            <p className="text-xs text-emerald-300/80 mt-0.5 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 inline text-emerald-400" />
              <span>
                Deadline: <strong className="text-white">{endDate ? formatToIST(endDate) : 'Ongoing'}</strong>
              </span>
            </p>
          </div>
        </div>

        {remainingMs !== null && (
          <div className="w-full sm:w-auto bg-slate-900/80 border border-emerald-500/30 rounded-lg px-3.5 py-2 text-right">
            <span className="block text-[10px] uppercase font-bold tracking-wider text-emerald-400">
              Closes In
            </span>
            <span className="text-sm sm:text-base font-mono font-extrabold text-emerald-300">
              {formatRemaining(remainingMs)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
