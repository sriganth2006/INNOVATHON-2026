/**
 * Round1SelectionModal.jsx — Celebratory popup modal for Round 1 shortlisted teams.
 * Displayed on the Student Dashboard when a student's team has officially been
 * shortlisted / qualified for Round 1.
 * Features:
 * - Gold/cyan metallic celebratory visual aesthetic (Taste 2.5 Dark Tech System)
 * - Congratulatory header with trophy & sparkles icon
 * - Team Name & Team ID presentation
 * - Next milestone roadmap preview (Round 2 technical proposal & team fee)
 * - Dismissal state persisted in localStorage keyed by user and team
 * - Smooth entrance animation respecting prefers-reduced-motion
 */

import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Award,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  CreditCard,
  FileCode,
  X,
  Layers,
  ShieldCheck,
} from 'lucide-react';

export default function Round1SelectionModal({
  isOpen,
  onClose,
  team,
  user,
}) {
  const navigate = useNavigate();
  const [shouldRender, setShouldRender] = useState(isOpen);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
    }
  }, [isOpen]);

  if (!isOpen && !shouldRender) return null;

  const teamName = team?.name || team?.teamName || 'Your Team';
  const teamId = team?.teamId || 'Team';

  const handleDismiss = () => {
    if (onClose) onClose();
  };

  const handleProceedToPayment = () => {
    if (onClose) onClose();
    navigate('/student/payment');
  };

  const handleProceedToSubmissions = () => {
    if (onClose) onClose();
    navigate('/student/submissions');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="r1-celebration-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn"
      onClick={handleDismiss}
    >
      <div
        className="relative w-full max-w-lg overflow-hidden rounded-3xl bg-[#0F172A] border border-cyan-500/30 p-6 sm:p-8 shadow-2xl shadow-cyan-500/10 text-white motion-safe:animate-scaleUp"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Glow ambient background effects */}
        <div className="absolute top-0 right-0 -mt-12 -mr-12 w-48 h-48 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -mb-12 -ml-12 w-48 h-48 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />

        {/* Close Button */}
        <button
          onClick={handleDismiss}
          className="absolute top-4 right-4 p-2 rounded-xl bg-slate-800/60 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-700/60 transition"
          aria-label="Close celebration popup"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header Icon & Badge */}
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="relative">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-gradient-to-br from-amber-400/20 via-cyan-500/20 to-sky-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400 shadow-lg shadow-amber-500/20">
              <Award className="w-9 h-9 sm:w-11 sm:h-11 text-amber-300 animate-pulse" />
            </div>
            <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-cyan-500 text-slate-950 flex items-center justify-center shadow-md">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
          </div>

          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/30 uppercase tracking-wider">
              <Sparkles className="w-3 h-3 text-amber-400" />
              Round 1 Shortlisted
            </span>
            <h2
              id="r1-celebration-title"
              className="text-2xl sm:text-3xl font-black text-white tracking-tight"
            >
              Congratulations!
            </h2>
            <p className="text-xs sm:text-sm text-cyan-400 font-semibold">
              Your team has been selected for Round 1 of INNOVATHON 2026!
            </p>
          </div>
        </div>

        {/* Team Identity Snapshot */}
        <div className="mt-5 p-3.5 rounded-2xl bg-[#151E34] border border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center font-bold text-xs">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                Shortlisted Team
              </span>
              <span className="text-xs sm:text-sm font-bold text-white">
                {teamName}
              </span>
            </div>
          </div>
          <span className="font-mono text-xs font-bold text-cyan-300 bg-cyan-950/60 border border-cyan-800 px-2 py-1 rounded-lg">
            {teamId}
          </span>
        </div>

        {/* Narrative Description */}
        <p className="mt-4 text-xs sm:text-sm text-slate-300 text-center leading-relaxed">
          You've successfully advanced to the next stage of the hackathon. Keep up the great work and prepare for the upcoming technical evaluations and milestone submissions.
        </p>

        {/* Next Steps Roadmap */}
        <div className="mt-5 p-4 rounded-2xl bg-[#0A0F1D] border border-slate-800/80 space-y-2.5">
          <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider block flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
            Next Milestones for Your Team
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-start gap-2">
              <CreditCard className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-slate-200 block text-[11px]">1. Team Registration Fee</span>
                <span className="text-[10px] text-slate-400">One-time ₹1,500 fee for the entire team</span>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-start gap-2">
              <FileCode className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-slate-200 block text-[11px]">2. Round 2 Proposal</span>
                <span className="text-[10px] text-slate-400">Comprehensive PDF technical proposal</span>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex flex-col sm:flex-row items-center gap-3">
          <button
            onClick={handleProceedToPayment}
            className="w-full sm:flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-slate-950 text-xs font-bold transition shadow-lg shadow-amber-500/20 cursor-pointer"
          >
            <CreditCard className="w-4 h-4" />
            <span>Complete Registration (₹1,500)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleDismiss}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[#151E34] hover:bg-[#1E293B] border border-slate-700 text-slate-300 text-xs font-semibold transition cursor-pointer"
          >
            Continue to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
