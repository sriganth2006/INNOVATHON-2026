/**
 * HomePage.jsx — Dynamic public landing page for INNOVATHON 2026.
 * All content is 100% driven by MongoDB settings via useSettings.
 */

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Download,
  CheckCircle2,
  Trophy,
  Users,
  Layers,
  ChevronDown,
  Sparkles,
  ExternalLink,
  Code2,
  Cpu,
  Globe,
  ShieldCheck,
} from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import CountdownTimer from '../../components/public/CountdownTimer';

export default function HomePage() {
  const { settings, loading } = useSettings();
  const [openFaqIndex, setOpenFaqIndex] = useState(null);

  const toggleFaq = (index) => {
    setOpenFaqIndex(openFaqIndex === index ? null : index);
  };

  const domainIcons = {
    0: Cpu,
    1: Globe,
    2: ShieldCheck,
    3: Code2,
  };

  if (loading && !settings) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const domains = settings?.domains || [];
  const rounds = settings?.rounds || [];
  const prizes = settings?.prizes || [];
  const faqs = (settings?.faqs || []).slice(0, 4);
  const teamSize = settings?.teamSize || { min: 4, max: 5 };

  return (
    <div className="space-y-20 lg:space-y-28 pb-20">
      {/* ── 1. Hero Section ──────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden pt-12 sm:pt-20 lg:pt-24 pb-16 lg:pb-24">
        {/* Glow backdrop effects */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[280px] sm:w-[600px] h-[200px] sm:h-[350px] bg-indigo-600/20 blur-[100px] sm:blur-[130px] rounded-full pointer-events-none -z-10" />
        <div className="absolute top-1/3 left-1/4 w-[200px] sm:w-[300px] h-[150px] sm:h-[250px] bg-purple-600/15 blur-[80px] sm:blur-[100px] rounded-full pointer-events-none -z-10" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs sm:text-sm font-semibold tracking-wide mb-6">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <span>Official Inter-College Innovation Challenge</span>
          </div>

          {/* Main Title */}
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black text-white tracking-tight leading-[1.1] max-w-5xl mx-auto">
            {settings?.eventName || 'INNOVATHON 2026'}
          </h1>

          {/* Tagline */}
          <p className="mt-5 text-xl sm:text-2xl font-bold bg-gradient-to-r from-indigo-200 via-indigo-400 to-purple-300 bg-clip-text text-transparent max-w-3xl mx-auto">
            {settings?.tagline || 'Innovate. Build. Transform.'}
          </p>

          {/* Subtitle / Intro */}
          <p className="mt-4 text-slate-400 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
            {settings?.aboutText ||
              'A high-intensity multi-round hackathon where top engineering minds compete to build transformative solutions for real-world problems.'}
          </p>

          {/* Countdown Timer */}
          <div className="mt-8 mb-10 flex justify-center">
            <CountdownTimer countdownTarget={settings?.countdownTarget} />
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 max-w-md mx-auto">
            <Link
              to="/apply"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-base shadow-xl shadow-indigo-600/30 transition transform hover:-translate-y-0.5"
            >
              <span>Register Your Team</span>
              <ArrowRight className="w-5 h-5" />
            </Link>
            <Link
              to="/guidelines"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-4 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl font-semibold text-base border border-slate-700 transition"
            >
              <span>View Guidelines</span>
              <ExternalLink className="w-4 h-4 text-slate-400" />
            </Link>
          </div>

          <div className="mt-4 text-xs text-slate-500">
            Round 1 concept submission is completely <strong className="text-emerald-400">FREE</strong>. Teams of {teamSize.min}–{teamSize.max} students.
          </div>
        </div>
      </section>

      {/* ── 2. Highlights & Stats Ribbon ─────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <div className="bg-slate-800/40 border border-slate-800 rounded-2xl p-6 text-center shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mx-auto mb-3">
              <Users className="w-5 h-5" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white">
              {teamSize.min}–{teamSize.max}
            </div>
            <div className="text-xs sm:text-sm text-slate-400 mt-1 font-medium">
              Members per Team
            </div>
          </div>

          <div className="bg-slate-800/40 border border-slate-800 rounded-2xl p-6 text-center shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white">
              ₹0 Free
            </div>
            <div className="text-xs sm:text-sm text-slate-400 mt-1 font-medium">
              Round 1 Entry Fee
            </div>
          </div>

          <div className="bg-slate-800/40 border border-slate-800 rounded-2xl p-6 text-center shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center mx-auto mb-3">
              <Layers className="w-5 h-5" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white">
              {domains.length || 4} Domains
            </div>
            <div className="text-xs sm:text-sm text-slate-400 mt-1 font-medium">
              Diverse Problem Sets
            </div>
          </div>

          <div className="bg-slate-800/40 border border-slate-800 rounded-2xl p-6 text-center shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center mx-auto mb-3">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white">
              Grand Awards
            </div>
            <div className="text-xs sm:text-sm text-slate-400 mt-1 font-medium">
              Prizes &amp; Mentorship
            </div>
          </div>
        </div>
      </section>

      {/* ── 3. Four Domain Showcases ─────────────────────────────────────────── */}
      <section id="domains" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
            Explore Problem Spaces
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mt-2">
            Four Hackathon Domains
          </h2>
          <p className="text-slate-400 text-sm sm:text-base mt-3">
            Choose your battleground. Teams select one dedicated domain to conceptualize, architect, and prototype throughout the competition.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {domains.map((domain, idx) => {
            const IconComponent = domainIcons[idx % 4] || Code2;
            return (
              <div
                key={domain.name || idx}
                className="bg-slate-800/40 border border-slate-800 hover:border-indigo-500/40 rounded-2xl p-6 transition-all duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-indigo-500/5 flex flex-col justify-between"
              >
                <div>
                  <div className="w-12 h-12 rounded-xl bg-indigo-600/15 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mb-5 text-xl font-bold">
                    {domain.icon ? (
                      <span>{domain.icon}</span>
                    ) : (
                      <IconComponent className="w-6 h-6" />
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-white mb-2">{domain.name}</h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    {domain.description}
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs font-semibold text-indigo-400">
                  <span>Track #{idx + 1}</span>
                  <Link to="/apply" className="hover:text-indigo-300 transition">
                    Apply in Track &rarr;
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── 4. Three Rounds Roadmap ──────────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
            Evaluation Roadmap
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mt-2">
            The Three-Stage Journey
          </h2>
          <p className="text-slate-400 text-sm sm:text-base mt-3">
            From abstract idea validation to on-campus live sprint, see how teams advance to the Grand Finale.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
          {rounds.map((round) => (
            <div
              key={round.number}
              className="bg-slate-800/40 border border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-bl-full pointer-events-none" />
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="px-3 py-1 rounded-lg text-xs font-extrabold uppercase bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
                    Round {round.number}
                  </span>
                  <span
                    className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                      round.isFree
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                    }`}
                  >
                    {round.isFree ? '100% Free' : 'Shortlisted Fee'}
                  </span>
                </div>
                <h3 className="text-xl font-bold text-white mb-3">{round.name}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  {round.description}
                </p>
              </div>

              <div className="mt-8 pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                <span>Stage {round.number} of 3</span>
                {round.number === 1 && <span className="text-indigo-400 font-semibold">Online Submission</span>}
                {round.number === 2 && <span className="text-indigo-400 font-semibold">Technical Architecture</span>}
                {round.number === 3 && <span className="text-indigo-400 font-semibold">24-Hr Offline Hackathon</span>}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── 5. Prizes & Recognition ─────────────────────────────────────────── */}
      {prizes.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
              Rewards of Excellence
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mt-2">
              Prizes &amp; Honors
            </h2>
            <p className="text-slate-400 text-sm sm:text-base mt-3">
              Recognizing high-impact engineering, clean software design, and breakthrough innovation.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {prizes.map((prize, idx) => (
              <div
                key={prize.position || idx}
                className="bg-slate-800/40 border border-slate-800 rounded-2xl p-6 text-center hover:border-indigo-500/40 transition shadow-sm"
              >
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center mx-auto mb-4 text-xl">
                  {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '🎖️'}
                </div>
                <h3 className="text-base font-bold text-white mb-2">{prize.position}</h3>
                <div className="text-lg font-black text-indigo-300">{prize.reward}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── 6. FAQ Preview Section ───────────────────────────────────────────── */}
      {faqs.length > 0 && (
        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
              Got Questions?
            </span>
            <h2 className="text-3xl font-extrabold text-white tracking-tight mt-2">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, idx) => (
              <div
                key={faq._id || idx}
                className="bg-slate-800/40 border border-slate-800 rounded-xl overflow-hidden transition"
              >
                <button
                  onClick={() => toggleFaq(idx)}
                  className="w-full text-left px-6 py-4 flex items-center justify-between text-base font-bold text-white hover:text-indigo-400 transition"
                  aria-expanded={openFaqIndex === idx}
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-400 shrink-0 ml-4 transition-transform duration-200 ${
                      openFaqIndex === idx ? 'rotate-180 text-indigo-400' : ''
                    }`}
                  />
                </button>
                {openFaqIndex === idx && (
                  <div className="px-6 pb-5 pt-1 text-sm text-slate-400 border-t border-slate-800/60 leading-relaxed">
                    {faq.answer}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="mt-8 text-center">
            <Link
              to="/faqs"
              className="inline-flex items-center gap-2 text-indigo-400 hover:text-indigo-300 font-semibold text-sm transition"
            >
              <span>Explore all frequently asked questions</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      )}

      {/* ── 7. Call To Action Banner ─────────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl bg-gradient-to-r from-indigo-900 via-indigo-800 to-purple-900 border border-indigo-500/30 p-8 sm:p-14 text-center overflow-hidden shadow-2xl">
          <div className="max-w-3xl mx-auto relative z-10 space-y-6">
            <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
              Ready to Innovate, Build &amp; Transform?
            </h2>
            <p className="text-indigo-200 text-base sm:text-lg max-w-xl mx-auto">
              Gather your team, select a domain, and submit your concept today. Join collegiate developers shaping tomorrow.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to="/apply"
                className="w-full sm:w-auto px-8 py-4 bg-white text-indigo-900 hover:bg-slate-100 rounded-xl font-bold text-base shadow-xl transition transform hover:-translate-y-0.5"
              >
                Register Your Team Now
              </Link>
              <a
                href="/api/settings/guidelines/download"
                className="w-full sm:w-auto px-7 py-4 bg-indigo-950/60 hover:bg-indigo-950 text-white rounded-xl font-semibold text-base border border-indigo-400/30 transition flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Guidelines PDF</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
