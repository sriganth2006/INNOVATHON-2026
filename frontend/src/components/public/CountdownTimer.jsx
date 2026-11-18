/**
 * CountdownTimer.jsx — Interactive countdown timer for INNOVATHON 2026.
 * Decoupled from submission cutoff deadlines; transitions gracefully when elapsed.
 */

import React, { useState, useEffect } from 'react';
import { Clock } from 'lucide-react';

export default function CountdownTimer({ countdownTarget }) {
  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isElapsed: false,
  });

  const title = countdownTarget?.title || 'Hackathon Grand Launch';
  const isEnabled = countdownTarget?.isEnabled !== false;
  const fallbackMessage = countdownTarget?.fallbackMessage || 'Registrations Open';
  const targetDateStr = countdownTarget?.targetDate;

  useEffect(() => {
    if (!targetDateStr || !isEnabled) {
      setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isElapsed: true });
      return;
    }

    const targetTime = new Date(targetDateStr).getTime();
    if (isNaN(targetTime)) {
      setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isElapsed: true });
      return;
    }

    const calculateTime = () => {
      const now = Date.now();
      const diff = targetTime - now;

      if (diff <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isElapsed: true });
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const minutes = Math.floor((diff / (1000 * 60)) % 60);
      const seconds = Math.floor((diff / 1000) % 60);

      setTimeLeft({
        days,
        hours,
        minutes,
        seconds,
        isElapsed: false,
      });
    };

    calculateTime();
    const interval = setInterval(calculateTime, 1000);

    return () => clearInterval(interval);
  }, [targetDateStr, isEnabled]);

  const pad = (val) => String(val).padStart(2, '0');

  if (!isEnabled) return null;

  return (
    <div
      className="inline-flex flex-col items-center bg-slate-900/80 backdrop-blur-md border border-indigo-500/30 rounded-2xl p-4 sm:p-5 shadow-2xl"
      aria-live="polite"
      aria-atomic="true"
    >
      <div className="flex items-center gap-2 text-indigo-300 text-xs sm:text-sm font-semibold uppercase tracking-wider mb-3">
        <Clock className="w-4 h-4 text-indigo-400 animate-pulse" />
        <span>{title}</span>
      </div>

      {timeLeft.isElapsed ? (
        <div className="py-2 px-6 bg-indigo-600/20 border border-indigo-400/40 rounded-xl text-indigo-200 font-bold text-base sm:text-lg animate-fade-in">
          {fallbackMessage}
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-2 sm:gap-3 text-center">
          {/* Days */}
          <div className="flex flex-col items-center bg-slate-800/90 border border-slate-700/60 rounded-xl px-3 py-2 min-w-[58px] sm:min-w-[72px]">
            <span className="text-xl sm:text-3xl font-extrabold text-white tracking-tight">
              {pad(timeLeft.days)}
            </span>
            <span className="text-[10px] sm:text-xs font-medium text-slate-400 uppercase mt-0.5">
              Days
            </span>
          </div>

          {/* Hours */}
          <div className="flex flex-col items-center bg-slate-800/90 border border-slate-700/60 rounded-xl px-3 py-2 min-w-[58px] sm:min-w-[72px]">
            <span className="text-xl sm:text-3xl font-extrabold text-white tracking-tight">
              {pad(timeLeft.hours)}
            </span>
            <span className="text-[10px] sm:text-xs font-medium text-slate-400 uppercase mt-0.5">
              Hours
            </span>
          </div>

          {/* Minutes */}
          <div className="flex flex-col items-center bg-slate-800/90 border border-slate-700/60 rounded-xl px-3 py-2 min-w-[58px] sm:min-w-[72px]">
            <span className="text-xl sm:text-3xl font-extrabold text-white tracking-tight">
              {pad(timeLeft.minutes)}
            </span>
            <span className="text-[10px] sm:text-xs font-medium text-slate-400 uppercase mt-0.5">
              Mins
            </span>
          </div>

          {/* Seconds */}
          <div className="flex flex-col items-center bg-slate-800/90 border border-slate-700/60 rounded-xl px-3 py-2 min-w-[58px] sm:min-w-[72px]">
            <span className="text-xl sm:text-3xl font-extrabold text-indigo-400 tracking-tight">
              {pad(timeLeft.seconds)}
            </span>
            <span className="text-[10px] sm:text-xs font-medium text-slate-400 uppercase mt-0.5">
              Secs
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
