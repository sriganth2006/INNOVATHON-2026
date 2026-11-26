import React from 'react';
import { Trophy, Sparkles, Coins, Banknote } from 'lucide-react';

export default function FloatingPrizeBadge() {
  return (
    <div className="relative inline-block group">
      {/* ── Splitting / Flying Money Particles (Visible around the badge) ── */}
      {/* Flying rupee bill flying to left */}
      <div className="absolute top-2 left-6 pointer-events-none z-20 animate-split-left opacity-0">
        <div className="flex items-center gap-0.5 px-2 py-0.5 rounded bg-emerald-500/90 text-white font-extrabold text-[10px] shadow-lg shadow-emerald-500/50 border border-emerald-300 backdrop-blur-sm">
          <Banknote className="w-3 h-3 text-emerald-100" />
          <span>₹</span>
        </div>
      </div>

      {/* Flying rupee bill flying to right */}
      <div className="absolute top-3 right-6 pointer-events-none z-20 animate-split-right opacity-0">
        <div className="flex items-center gap-0.5 px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-black text-[10px] shadow-lg shadow-amber-400/50 border border-yellow-200 backdrop-blur-sm">
          <span>₹8K</span>
        </div>
      </div>

      {/* Bursting golden coin upwards */}
      <div className="absolute -top-1 left-1/2 -translate-x-1/2 pointer-events-none z-20 animate-split-top opacity-0">
        <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-amber-500 via-yellow-300 to-amber-600 text-slate-950 font-black text-[11px] flex items-center justify-center shadow-lg shadow-amber-400/60 border border-yellow-200">
          🪙
        </div>
      </div>

      {/* Bursting prize coin downwards right */}
      <div className="absolute bottom-1 right-8 pointer-events-none z-20 animate-split-bottom opacity-0">
        <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-yellow-400 to-amber-500 text-slate-950 font-black text-[10px] flex items-center justify-center shadow-md shadow-yellow-500/50 border border-amber-200">
          ₹
        </div>
      </div>

      {/* ── Main Enlarged Floating Badge ── */}
      <div className="relative flex items-center gap-3.5 px-6 py-3.5 sm:px-7 sm:py-4 rounded-3xl bg-gradient-to-r from-[#151E34]/95 via-[#1A2542]/95 to-[#151E34]/95 backdrop-blur-xl border-2 border-amber-400/60 shadow-[0_10px_35px_-5px_rgba(245,158,11,0.35)] hover:border-amber-400 hover:shadow-[0_15px_45px_-5px_rgba(245,158,11,0.5)] transition-all duration-300 transform group-hover:scale-105 cursor-pointer">
        {/* Ambient background glow inside the card */}
        <div className="absolute inset-0 bg-gradient-to-r from-amber-500/15 via-yellow-500/20 to-amber-500/10 rounded-3xl blur-md pointer-events-none -z-10" />

        {/* Trophy icon with glowing circular ring */}
        <div className="relative flex items-center justify-center shrink-0">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-600 flex items-center justify-center shadow-lg shadow-amber-500/40 text-slate-950 font-black">
            <Trophy className="w-6 h-6 sm:w-6.5 sm:h-6.5 text-slate-950 drop-shadow-sm" />
          </div>
          <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-cyan-400 text-slate-950 flex items-center justify-center text-[9px] font-black animate-pulse">
            ★
          </div>
        </div>

        {/* Text Content */}
        <div className="flex flex-col text-left">
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-extrabold uppercase tracking-widest text-amber-300">
            <span>Grand Prize Pool</span>
            <Sparkles className="w-3.5 h-3.5 text-yellow-300 animate-spin" style={{ animationDuration: '6s' }} />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black tracking-tight shimmer-text drop-shadow-[0_2px_10px_rgba(245,158,11,0.4)]">
              ₹15,000
            </span>
            <span className="text-xs font-bold text-slate-300 bg-amber-500/15 border border-amber-400/30 px-2 py-0.5 rounded-full">
              Cash + Awards
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
