/**
 * HomePage.jsx — Modern, smooth & premium public landing page for INNOVATHON 2026.
 * Theme: Taste 2.5 Dark Tech System (Midnight Navy & Electric Cyan, zero pure-white).
 * Animations:
 * - Lenis smooth scrolling (active EXCLUSIVELY on HomePage, destroyed on unmount)
 * - Framer Motion viewport scroll-reveal, staggered entrances & spring-physics hover effects
 * - Full compliance with prefers-reduced-motion accessibility
 * - 100% data-driven via MongoDB SettingsContext
 * - All other routes & dashboards remain completely isolated and untouched
 */

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, AnimatePresence } from 'framer-motion';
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
  Zap,
  LogIn,
  LayoutDashboard,
} from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';
import CountdownTimer from '../../components/public/CountdownTimer';
import { getApiUrl } from '../../services/api';
import {
  useHomeSmoothScroll,
  homeViewportConfig,
  staggerContainer,
  fadeUpVariant,
  scaleInVariant,
  buttonMotionProps,
  secondaryButtonMotionProps,
  homeCardMotionProps,
} from '../../components/public/homeMotionVariants';
import craffixwebLogo from './images/craffixweb_logo.png';
import sritLogo from './images/srit_logo.png';
import tekaceLogo from './images/tekace_logo.png';

export default function HomePage() {
  const { settings, loading } = useSettings();
  const { user } = useAuth();
  const [openFaqIndex, setOpenFaqIndex] = useState(null);
  const shouldReduceMotion = useReducedMotion();

  // Initialize Lenis smooth scroll EXCLUSIVELY for the HomePage
  useHomeSmoothScroll();

  const toggleFaq = (index) => {
    setOpenFaqIndex(openFaqIndex === index ? null : index);
  };

  const domainIcons = {
    0: Cpu,
    1: Globe,
    2: ShieldCheck,
    3: Code2,
  };

  const domainGradients = [
    'from-sky-500 to-cyan-500',
    'from-cyan-500 to-blue-600',
    'from-blue-600 to-indigo-600',
    'from-sky-600 to-teal-500',
  ];

  if (loading && !settings) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-10 h-10 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const domains = settings?.domains || [];
  const rounds = settings?.rounds || [];
  const prizes = settings?.prizes || [];
  const faqs = (settings?.faqs || []).slice(0, 4);
  const teamSize = settings?.teamSize
    ? { min: settings.teamSize.min || 3, max: Math.min(settings.teamSize.max || 4, 4) }
    : { min: 3, max: 4 };

  return (
    <div className="pb-20 selection:bg-cyan-500/30 selection:text-cyan-200">
      {/* ── 1. Minimal Header (Logo and Brand Name on Left, Login on Right) ─────── */}
      <header className="bg-[#0A0F1D]/90 backdrop-blur-md border-b border-slate-800/80 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-white p-1 flex items-center justify-center shadow-md shadow-cyan-500/20 group-hover:scale-105 transition-transform duration-200 shrink-0">
              <img src={craffixwebLogo} alt="Craffixweb" className="w-full h-full object-contain" />
            </div>
            <span className="font-extrabold tracking-tight text-white text-base sm:text-lg">
              INNOVATHON <span className="text-cyan-400">2026</span>
            </span>
          </Link>

          {/* Login Button at top-right corner */}
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 hover:from-sky-400 hover:to-cyan-300 text-slate-950 font-bold text-xs sm:text-sm shadow-md shadow-cyan-500/20 transition-all duration-200 cursor-pointer active:scale-95"
          >
            <LogIn className="w-4 h-4 text-slate-950" />
            <span>Login</span>
          </Link>
        </div>
      </header>

      {/* ── 2. Redesigned Hero Section & Prize Pool (Zero Space Above Organization Section) ── */}
      <section className="relative overflow-hidden pt-0 pb-12 sm:pb-16 lg:pb-20 bg-gradient-to-b from-[#0A0F1D] via-[#0E172E] to-[#0A0F1D]">
        {/* Subtle Tech Pattern Overlays (zero floating badges) */}
        <div className="absolute inset-0 bg-tech-dots opacity-40 pointer-events-none -z-10" />
        <div className="absolute inset-0 bg-tech-grid opacity-30 pointer-events-none -z-10" />

        {/* Glow backdrop effects */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] sm:w-[680px] h-[220px] sm:h-[380px] bg-cyan-500/15 blur-[140px] rounded-full pointer-events-none -z-10" />
        <div className="absolute top-1/3 left-1/4 w-[240px] sm:w-[360px] h-[180px] sm:h-[280px] bg-sky-500/15 blur-[120px] rounded-full pointer-events-none -z-10" />
        <div className="absolute top-1/3 right-1/4 w-[220px] sm:w-[320px] h-[160px] sm:h-[260px] bg-blue-600/15 blur-[120px] rounded-full pointer-events-none -z-10" />

        {/* Hero Content Container */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10 pt-1 sm:pt-2">
          {/* ── Compact Organization Section (Strict Order: 1. Craffixweb, 2. SRIT, 3. TEKACE — Zero Space Above & Below, No Box, Smaller Font) ── */}
          <div className="mb-2 max-w-4xl mx-auto pt-0 mt-0">
            <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1.5 block">
              Organized &amp; Presented By
            </span>
            <div className="flex flex-wrap items-center justify-center gap-x-6 sm:gap-x-10 gap-y-2 py-1">
              {/* 1. Craffixweb Technologies (First) — CW Logo in White Box */}
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 sm:w-9 sm:h-9 bg-white rounded-lg p-1 flex items-center justify-center shrink-0 shadow-sm border border-slate-700/60">
                  <img
                    src={craffixwebLogo}
                    alt="Craffixweb Technologies Logo"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="text-left">
                  <p className="text-[11px] sm:text-xs font-semibold text-slate-200 tracking-wide leading-tight">Craffixweb Technologies</p>
                  <p className="text-[9px] sm:text-[10px] text-cyan-400/90 font-medium leading-none mt-0.5">Industry Partner</p>
                </div>
              </div>

              {/* Subtle separator on desktop */}
              <span className="hidden sm:inline-block w-1 h-1 rounded-full bg-slate-700" />

              {/* 2. SRIT CSE (Next) — Logo in White Box */}
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 sm:w-9 sm:h-9 bg-white rounded-lg p-1 flex items-center justify-center shrink-0 shadow-sm border border-slate-700/60">
                  <img
                    src={sritLogo}
                    alt="SRIT CSE Logo"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="text-left">
                  <p className="text-[11px] sm:text-xs font-semibold text-slate-200 tracking-wide leading-tight">SRIT CSE</p>
                  <p className="text-[9px] sm:text-[10px] text-cyan-400/90 font-medium leading-none mt-0.5">Department of Computer Science</p>
                </div>
              </div>

              {/* Subtle separator on desktop */}
              <span className="hidden sm:inline-block w-1 h-1 rounded-full bg-slate-700" />

              {/* 3. TEKACE Association (Next Only) — Logo in White Box */}
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 sm:w-9 sm:h-9 bg-white rounded-lg p-1 flex items-center justify-center shrink-0 shadow-sm border border-slate-700/60">
                  <img
                    src={tekaceLogo}
                    alt="TEKACE Association Logo"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="text-left">
                  <p className="text-[11px] sm:text-xs font-semibold text-slate-200 tracking-wide leading-tight">TEKACE Association</p>
                  <p className="text-[9px] sm:text-[10px] text-cyan-400/90 font-medium leading-none mt-0.5">Student Association</p>
                </div>
              </div>
            </div>
          </div>

          {/* Main INNOVATHON 2026 Heading (Directly below organizations with zero space) */}
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black text-white tracking-tight leading-[1.05] max-w-5xl mx-auto mt-0 pt-0">
            <span className="inline-block">
              INNOVATHON{' '}
              <span className="bg-gradient-to-r from-sky-400 via-cyan-400 to-blue-500 bg-clip-text text-transparent">
                2026
              </span>
            </span>
          </h1>

          {/* Subtitle */}
          <p className="mt-4 text-xl sm:text-2xl font-black bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-400 bg-clip-text text-transparent max-w-3xl mx-auto tracking-tight">
            Innovate. Build. Transform.
          </p>

          {/* Description */}
          <p className="mt-3 text-slate-300 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            An innovation competition where students turn ideas into impactful solutions.
          </p>

          {/* ── 3. Prize Pool Cards (1st: 10k, 2nd: 5k, 3rd: 3k — Motion Frames as in Domains) ── */}
          <motion.div
            className="mt-10 sm:mt-12 max-w-5xl mx-auto"
            initial="hidden"
            whileInView="visible"
            viewport={homeViewportConfig}
            variants={staggerContainer(0.12)}
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
              {/* 2nd Prize Card: 5k */}
              <motion.div
                variants={scaleInVariant}
                whileHover={
                  shouldReduceMotion
                    ? {}
                    : {
                        y: -8,
                        scale: 1.02,
                        transition: { duration: 0.25, ease: 'easeOut' },
                      }
                }
                className="order-2 md:order-1 p-6 rounded-2xl bg-[#151E34]/90 border border-slate-600/50 hover:border-slate-400 transition-all shadow-lg text-left relative group hover:shadow-2xl hover:shadow-cyan-500/10"
              >
                <div className="flex items-center justify-between mb-4">
                  <span className="text-3xl">🥈</span>
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-500/20 text-slate-300 border border-slate-500/40 uppercase tracking-wider">
                    2nd Prize
                  </span>
                </div>
                <h3 className="text-lg font-bold text-white group-hover:text-cyan-400 transition-colors">
                  {prizes[1]?.position || '2nd Prize'}
                </h3>
                <div className="text-2xl sm:text-3xl font-black text-slate-200 mt-2 font-mono">
                  {prizes[1]?.cash || (prizes[1]?.reward ? prizes[1].reward.split('+')[0].trim() : '₹5,000')}
                </div>
                <p className="text-xs text-slate-400 mt-2">
                  {prizes[1]?.reward || '₹5,000 Cash + Trophy + Official Certificates'}
                </p>
              </motion.div>

              {/* 1st Prize Card — 10k (Grand Champion) */}
              <motion.div
                variants={scaleInVariant}
                whileHover={
                  shouldReduceMotion
                    ? {}
                    : {
                        y: -10,
                        scale: 1.03,
                        transition: { duration: 0.25, ease: 'easeOut' },
                      }
                }
                className="order-1 md:order-2 p-7 sm:p-8 rounded-3xl bg-gradient-to-b from-amber-500/15 via-[#151E34] to-[#151E34] border-2 border-amber-400 shadow-2xl shadow-amber-500/20 text-left relative transform md:-translate-y-2 ring-1 ring-amber-400/50 group hover:shadow-amber-500/30"
              >
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-xs tracking-wider uppercase shadow-md shadow-amber-500/30">
                  ★ Grand Champion ★
                </div>
                <div className="flex items-center justify-between mb-4 mt-1">
                  <span className="text-4xl animate-bounce">🥇</span>
                  <span className="text-xs font-black px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/50 uppercase tracking-wider">
                    1st Prize
                  </span>
                </div>
                <h3 className="text-xl font-black text-white group-hover:text-amber-300 transition-colors">
                  {prizes[0]?.position || '1st Prize'}
                </h3>
                <div className="text-3xl sm:text-4xl font-black text-amber-400 mt-2 font-mono">
                  {prizes[0]?.cash || (prizes[0]?.reward ? prizes[0].reward.split('+')[0].trim() : '₹10,000')}
                </div>
                <p className="text-xs text-slate-300 mt-2 font-medium">
                  {prizes[0]?.reward || '₹10,000 Cash + Grand Trophy + Winner Certificates'}
                </p>
              </motion.div>

              {/* 3rd Prize Card: 3k */}
              <motion.div
                variants={scaleInVariant}
                whileHover={
                  shouldReduceMotion
                    ? {}
                    : {
                        y: -8,
                        scale: 1.02,
                        transition: { duration: 0.25, ease: 'easeOut' },
                      }
                }
                className="order-3 md:order-3 p-6 rounded-2xl bg-[#151E34]/90 border border-amber-900/40 hover:border-amber-700/60 transition-all shadow-lg text-left relative group hover:shadow-2xl hover:shadow-amber-500/10"
              >
                <div className="flex items-center justify-between mb-4">
                  <span className="text-3xl">🥉</span>
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-900/20 text-amber-400 border border-amber-800/40 uppercase tracking-wider">
                    3rd Prize
                  </span>
                </div>
                <h3 className="text-lg font-bold text-white group-hover:text-cyan-400 transition-colors">
                  {prizes[2]?.position || '3rd Prize'}
                </h3>
                <div className="text-2xl sm:text-3xl font-black text-amber-500 mt-2 font-mono">
                  {prizes[2]?.cash || (prizes[2]?.reward ? prizes[2].reward.split('+')[0].trim() : '₹3,000')}
                </div>
                <p className="text-xs text-slate-400 mt-2">
                  {prizes[2]?.reward || '₹3,000 Cash + Trophy + Official Certificates'}
                </p>
              </motion.div>
            </div>
          </motion.div>

          {/* ── 4. Registration CTA & Guidelines CTA ────────────────────────────── */}
          <div className="mt-10 sm:mt-12 flex flex-col sm:flex-row items-center justify-center gap-4 max-w-md mx-auto">
            <Link
              to="/apply"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-gradient-to-r from-sky-500 via-sky-600 to-cyan-500 hover:from-sky-600 hover:to-cyan-600 text-white rounded-xl font-bold text-base shadow-lg shadow-cyan-500/25 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <span>Register Team</span>
              <ArrowRight className="w-5 h-5" />
            </Link>

            <Link
              to="/guidelines"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-[#151E34] hover:bg-[#1E293B] text-slate-200 rounded-xl font-bold text-base border border-slate-700 shadow-sm hover:border-cyan-400/80 hover:text-white transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <span>View Guidelines</span>
              <ExternalLink className="w-4 h-4 text-slate-400" />
            </Link>
          </div>

          <div className="mt-4 text-xs text-slate-400">
            Round 1 concept submission is completely <strong className="text-emerald-400 font-bold">FREE</strong>. Teams of {teamSize.min}–{teamSize.max} students.
          </div>

          {/* Countdown Timer */}
          <div className="mt-8 flex justify-center">
            <CountdownTimer countdownTarget={settings?.countdownTarget} />
          </div>
        </div>
      </section>

      {/* ── Lower Content Sections (Taste 2.5 Structured Spacing) ───────────── */}
      <div className="space-y-16 lg:space-y-24 mt-16 lg:mt-24">
        {/* ── 2. Highlights & Stats Ribbon with Staggered Scroll Reveal ──────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6"
          initial="hidden"
          whileInView="visible"
          viewport={homeViewportConfig}
          variants={staggerContainer(0.1)}
        >
          <motion.div
            variants={fadeUpVariant}
            whileHover={shouldReduceMotion ? {} : { y: -6, scale: 1.02 }}
            className="bg-[#151E34] border border-slate-800 rounded-2xl p-6 text-center shadow-lg hover:border-cyan-500/60 transition-colors duration-200"
          >
            <div className="w-12 h-12 rounded-xl bg-cyan-950/60 border border-cyan-800/60 text-cyan-400 flex items-center justify-center mx-auto mb-3 shadow-sm">
              <Users className="w-6 h-6" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white">
              {teamSize.min === teamSize.max ? `${teamSize.max}` : `${teamSize.min}–${teamSize.max}`}
            </div>
            <div className="text-xs sm:text-sm text-slate-400 mt-1 font-medium">
              Members per Team
            </div>
          </motion.div>

          <motion.div
            variants={fadeUpVariant}
            whileHover={shouldReduceMotion ? {} : { y: -6, scale: 1.02 }}
            className="bg-[#151E34] border border-slate-800 rounded-2xl p-6 text-center shadow-lg hover:border-emerald-500/60 transition-colors duration-200"
          >
            <div className="w-12 h-12 rounded-xl bg-emerald-950/60 border border-emerald-800/60 text-emerald-400 flex items-center justify-center mx-auto mb-3 shadow-sm">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white">
              ₹0 Free
            </div>
            <div className="text-xs sm:text-sm text-slate-400 mt-1 font-medium">
              Round 1 Entry Fee
            </div>
          </motion.div>

          <motion.div
            variants={fadeUpVariant}
            whileHover={shouldReduceMotion ? {} : { y: -6, scale: 1.02 }}
            className="bg-[#151E34] border border-slate-800 rounded-2xl p-6 text-center shadow-lg hover:border-cyan-500/60 transition-colors duration-200"
          >
            <div className="w-12 h-12 rounded-xl bg-cyan-950/60 border border-cyan-800/60 text-cyan-400 flex items-center justify-center mx-auto mb-3 shadow-sm">
              <Layers className="w-6 h-6" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white">
              {domains.length || 4} Domains
            </div>
            <div className="text-xs sm:text-sm text-slate-400 mt-1 font-medium">
              Diverse Problem Sets
            </div>
          </motion.div>

          <motion.div
            variants={fadeUpVariant}
            whileHover={shouldReduceMotion ? {} : { y: -6, scale: 1.02 }}
            className="bg-[#151E34] border border-slate-800 rounded-2xl p-6 text-center shadow-lg hover:border-amber-500/60 transition-colors duration-200"
          >
            <div className="w-12 h-12 rounded-xl bg-amber-950/60 border border-amber-800/60 text-amber-400 flex items-center justify-center mx-auto mb-3 shadow-sm">
              <Trophy className="w-6 h-6" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white">
              Grand Awards
            </div>
            <div className="text-xs sm:text-sm text-slate-400 mt-1 font-medium">
              Prizes &amp; Mentorship
            </div>
          </motion.div>
        </motion.div>
      </section>

      {/* ── 3. Four Domain Showcases with Staggered Scroll Reveal ───────────── */}
      <section id="domains" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          className="text-center max-w-3xl mx-auto mb-12"
          initial="hidden"
          whileInView="visible"
          viewport={homeViewportConfig}
          variants={fadeUpVariant}
        >
          <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider">
            Explore Problem Spaces
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mt-2">
            Four Hackathon Domains
          </h2>
          <p className="text-slate-400 text-sm sm:text-base mt-3">
            Choose your battleground. Teams select one dedicated domain to conceptualize, architect, and prototype throughout the competition.
          </p>
        </motion.div>

        <motion.div
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
          initial="hidden"
          whileInView="visible"
          viewport={homeViewportConfig}
          variants={staggerContainer(0.12)}
        >
          {domains.map((domain, idx) => {
            const IconComponent = domainIcons[idx % 4] || Code2;
            const gradientClass = domainGradients[idx % 4];

            return (
              <motion.div
                key={domain.name || idx}
                variants={scaleInVariant}
                whileHover={
                  shouldReduceMotion
                    ? {}
                    : {
                        y: -8,
                        scale: 1.02,
                        transition: { duration: 0.25, ease: 'easeOut' },
                      }
                }
                className="bg-[#151E34] border border-slate-800 hover:border-cyan-400/80 rounded-2xl p-6 transition-colors duration-200 flex flex-col justify-between group shadow-lg hover:shadow-2xl hover:shadow-cyan-500/10"
              >
                <div>
                  <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${gradientClass} text-white flex items-center justify-center mb-5 text-xl font-bold shadow-md shadow-cyan-500/20 group-hover:scale-110 transition-transform duration-200`}>
                    {domain.icon ? (
                      <span>{domain.icon}</span>
                    ) : (
                      <IconComponent className="w-7 h-7" />
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-white mb-2 group-hover:text-cyan-400 transition-colors">
                    {domain.name}
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    {domain.description}
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between text-xs font-semibold text-cyan-400">
                  <span className="px-2.5 py-1 rounded-md bg-[#0A0F1D] text-cyan-300 font-bold border border-slate-800">
                    Track #{idx + 1}
                  </span>
                  <Link
                    to="/apply"
                    className="hover:text-cyan-300 font-bold flex items-center gap-1 transition-transform group-hover:translate-x-1"
                  >
                    <span>Apply Track</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      </section>

      {/* ── 4. Three Rounds Roadmap with Scroll Reveal ───────────────────────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          className="text-center max-w-3xl mx-auto mb-14"
          initial="hidden"
          whileInView="visible"
          viewport={homeViewportConfig}
          variants={fadeUpVariant}
        >
          <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider">
            Evaluation Roadmap
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mt-2">
            The Three-Stage Journey
          </h2>
          <p className="text-slate-400 text-sm sm:text-base mt-3">
            From abstract idea validation to on-campus live sprint, see how teams advance to the Grand Finale.
          </p>
        </motion.div>

        <motion.div
          className="grid grid-cols-1 md:grid-cols-3 gap-8 relative"
          initial="hidden"
          whileInView="visible"
          viewport={homeViewportConfig}
          variants={staggerContainer(0.14)}
        >
          {rounds.map((round) => (
            <motion.div
              key={round.number}
              variants={fadeUpVariant}
              whileHover={
                shouldReduceMotion
                  ? {}
                  : {
                      y: -8,
                      scale: 1.02,
                      transition: { duration: 0.25, ease: 'easeOut' },
                    }
              }
              className="bg-[#151E34] border border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden shadow-lg hover:shadow-2xl hover:shadow-cyan-500/10 hover:border-cyan-500/60 transition-colors duration-300 group"
            >
              <div className="absolute top-0 right-0 w-28 h-28 bg-gradient-to-bl from-cyan-500/10 to-transparent rounded-bl-full pointer-events-none -z-0" />
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-4">
                  <span className="px-3.5 py-1.5 rounded-lg text-xs font-extrabold uppercase bg-cyan-950/60 text-cyan-300 border border-cyan-800/80">
                    Round {round.number}
                  </span>
                  <span
                    className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                      round.isFree
                        ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/80'
                        : 'bg-amber-950/60 text-amber-400 border border-amber-800/80'
                    }`}
                  >
                    {round.isFree ? '100% Free' : 'Shortlisted Fee'}
                  </span>
                </div>
                <h3 className="text-xl font-bold text-white mb-3 group-hover:text-cyan-400 transition-colors">
                  {round.name}
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  {round.description}
                </p>
              </div>

              <div className="mt-8 pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 relative z-10">
                <span>Stage {round.number} of 3</span>
                {round.number === 1 && <span className="text-cyan-400 font-bold">Online Submission</span>}
                {round.number === 2 && <span className="text-cyan-400 font-bold">Technical Architecture</span>}
                {round.number === 3 && <span className="text-sky-400 font-bold">24-Hr Offline Hackathon</span>}
              </div>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* ── 6. FAQ Preview Section ───────────────────────────────────────────── */}
      {faqs.length > 0 && (
        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            className="text-center mb-10"
            initial="hidden"
            whileInView="visible"
            viewport={homeViewportConfig}
            variants={fadeUpVariant}
          >
            <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider">
              Got Questions?
            </span>
            <h2 className="text-3xl font-extrabold text-white tracking-tight mt-2">
              Frequently Asked Questions
            </h2>
          </motion.div>

          <motion.div
            className="space-y-4"
            initial="hidden"
            whileInView="visible"
            viewport={homeViewportConfig}
            variants={staggerContainer(0.08)}
          >
            {faqs.map((faq, idx) => (
              <motion.div
                key={faq._id || idx}
                variants={fadeUpVariant}
                whileHover={shouldReduceMotion ? {} : { scale: 1.008 }}
                className="bg-[#151E34] border border-slate-800 rounded-2xl overflow-hidden transition-all duration-200 shadow-md hover:shadow-lg hover:border-cyan-500/50"
              >
                <button
                  onClick={() => toggleFaq(idx)}
                  className="w-full text-left px-6 py-4 flex items-center justify-between text-base font-bold text-white hover:text-cyan-400 transition-colors"
                  aria-expanded={openFaqIndex === idx}
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-400 shrink-0 ml-4 transition-transform duration-200 ${
                      openFaqIndex === idx ? 'rotate-180 text-cyan-400' : ''
                    }`}
                  />
                </button>
                <AnimatePresence>
                  {openFaqIndex === idx && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: 'easeInOut' }}
                      className="overflow-hidden"
                    >
                      <div className="px-6 pb-5 pt-1 text-sm text-slate-400 border-t border-slate-800/80 leading-relaxed">
                        {faq.answer}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </motion.div>

          <motion.div
            className="mt-8 text-center"
            initial="hidden"
            whileInView="visible"
            viewport={homeViewportConfig}
            variants={fadeUpVariant}
          >
            <motion.div {...secondaryButtonMotionProps} className="inline-block">
              <Link
                to="/faqs"
                className="inline-flex items-center gap-2 text-cyan-400 hover:text-cyan-300 font-bold text-sm transition"
              >
                <span>Explore all frequently asked questions</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </motion.div>
          </motion.div>
        </section>
      )}

      {/* ── 7. Call To Action Banner with Scroll Reveal ──────────────────────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={homeViewportConfig}
          variants={scaleInVariant}
          className="relative rounded-3xl bg-gradient-to-r from-sky-950 via-blue-900 to-slate-900 border border-cyan-500/30 p-8 sm:p-14 text-center overflow-hidden shadow-2xl shadow-black/50"
        >
          <div className="absolute inset-0 bg-tech-dots opacity-20 pointer-events-none" />
          <div className="max-w-3xl mx-auto relative z-10 space-y-6">
            <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
              Ready to Innovate, Build &amp; Transform?
            </h2>
            <p className="text-slate-300 text-base sm:text-lg max-w-xl mx-auto leading-relaxed">
              Gather your team, select a domain, and submit your concept today. Join collegiate developers shaping tomorrow.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
              <motion.div {...buttonMotionProps} className="w-full sm:w-auto">
                <Link
                  to="/apply"
                  className="w-full sm:w-auto inline-flex items-center justify-center px-8 py-4 bg-gradient-to-r from-sky-500 to-cyan-500 text-white hover:from-sky-600 hover:to-cyan-600 rounded-xl font-bold text-base shadow-xl transition-colors"
                >
                  Register Your Team Now
                </Link>
              </motion.div>

              <motion.div {...secondaryButtonMotionProps} className="w-full sm:w-auto">
                <a
                  href={getApiUrl('/settings/guidelines/download')}
                  className="w-full sm:w-auto px-7 py-4 bg-[#151E34] hover:bg-[#1E293B] text-slate-200 rounded-xl font-semibold text-base border border-slate-700 transition-colors flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Guidelines PDF</span>
                </a>
              </motion.div>
            </div>
          </div>
        </motion.div>
      </section>
      </div>
    </div>
  );
}
