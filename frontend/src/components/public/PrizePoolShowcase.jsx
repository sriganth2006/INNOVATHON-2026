/**
 * PrizePoolShowcase.jsx — Enhanced Grand Prize Pool Section for INNOVATHON 2026.
 * Exclusively used by HomePage.jsx.
 * Features:
 * - Animated count-up to ₹15,000 on scroll reveal
 * - Framer Motion viewport-based entrance animations
 * - Staggered podium cards with interactive hover elevation
 * - Subtle floating reward indicators and metallic trophy treatment
 * - Full prefers-reduced-motion compatibility
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Trophy, Award, Sparkles, Medal, Zap, Banknote, Coins } from 'lucide-react';
import {
  fadeUpVariant,
  scaleInVariant,
  staggerContainer,
  homeViewportConfig,
} from './homeMotionVariants';

export default function PrizePoolShowcase({ prizes = [] }) {
  const [displayAmount, setDisplayAmount] = useState(0);
  const targetAmount = 15000;
  const bannerRef = useRef(null);
  const animFrameRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (shouldReduceMotion) {
      setDisplayAmount(targetAmount);
      return;
    }

    const startCountUp = () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      setDisplayAmount(0);
      const duration = 1600; // 1.6s
      const startTime = performance.now();

      const animate = (currentTime) => {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const easeOutProgress = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
        const currentVal = Math.floor(easeOutProgress * targetAmount);
        setDisplayAmount(currentVal);

        if (progress < 1) {
          animFrameRef.current = requestAnimationFrame(animate);
        } else {
          setDisplayAmount(targetAmount);
        }
      };

      animFrameRef.current = requestAnimationFrame(animate);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            startCountUp();
          } else {
            if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
            setDisplayAmount(0);
          }
        });
      },
      { threshold: 0.25 }
    );

    if (bannerRef.current) {
      observer.observe(bannerRef.current);
    }

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      observer.disconnect();
    };
  }, [shouldReduceMotion]);

  const formattedAmount = '₹' + displayAmount.toLocaleString('en-IN');

  const defaultPodiums = [
    {
      position: '2nd Place (1st Runner-Up)',
      reward: '₹5,000 + Trophy + Certificates',
      cash: '₹5,000',
      rank: '2nd',
      medal: '🥈',
      borderColor: 'border-slate-500/40 hover:border-slate-400',
      badgeBg: 'bg-slate-400/10 text-slate-300 border-slate-500/30',
      trophyColor: 'text-slate-300',
      elevation: 'md:order-1',
    },
    {
      position: '1st Prize (Champion)',
      reward: '₹8,000 + Grand Trophy + Certificates',
      cash: '₹8,000',
      rank: '1st',
      medal: '👑',
      borderColor: 'border-amber-400/60 hover:border-amber-400 shadow-xl shadow-amber-500/10',
      badgeBg: 'bg-amber-400/15 text-amber-300 border-amber-400/40',
      trophyColor: 'text-amber-400',
      elevation: 'md:order-2 md:-translate-y-4 ring-1 ring-amber-400/40',
    },
    {
      position: '3rd Place (2nd Runner-Up)',
      reward: '₹2,000 + Trophy + Certificates',
      cash: '₹2,000',
      rank: '3rd',
      medal: '🥉',
      borderColor: 'border-amber-700/40 hover:border-amber-600',
      badgeBg: 'bg-amber-700/10 text-amber-200 border-amber-700/30',
      trophyColor: 'text-amber-600',
      elevation: 'md:order-3',
    },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
      {/* Background ambient gold/amber aura */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] sm:w-[600px] h-[300px] sm:h-[400px] bg-gradient-to-r from-amber-500/10 via-yellow-500/15 to-cyan-500/10 blur-[130px] rounded-full pointer-events-none -z-10" />

      {/* Header */}
      <motion.div
        className="text-center max-w-3xl mx-auto mb-10 sm:mb-14"
        initial="hidden"
        whileInView="visible"
        viewport={homeViewportConfig}
        variants={fadeUpVariant}
      >
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-950/40 border border-amber-500/30 text-amber-300 text-xs sm:text-sm font-bold tracking-wide mb-3">
          <Trophy className="w-4 h-4 text-amber-400" />
          <span>REWARDS OF EXCELLENCE</span>
        </div>
        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight">
          Prize Pool &amp; Recognition
        </h2>
        <p className="text-slate-400 text-sm sm:text-base mt-3">
          Competing for glory, trophies, and seed prize grants to power your engineering innovation.
        </p>
      </motion.div>

      {/* Hero Grand Prize Focal Banner */}
      <motion.div
        ref={bannerRef}
        initial="hidden"
        whileInView="visible"
        viewport={homeViewportConfig}
        variants={scaleInVariant}
        className="relative rounded-3xl bg-gradient-to-b from-[#151E34] via-[#10172B] to-[#0A0F1D] border border-amber-500/30 p-8 sm:p-12 lg:p-14 text-center overflow-hidden shadow-2xl shadow-amber-950/20 mb-12"
      >
        {/* Decorative corner glows */}
        <div className="absolute -top-16 -left-16 w-48 h-48 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -right-16 w-48 h-48 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />

        {/* Floating Money Badges */}
        <motion.div
          animate={shouldReduceMotion ? {} : { y: [0, -6, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-24 left-4 sm:left-12 pointer-events-none z-10 hidden sm:flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/80 backdrop-blur-md text-white font-black text-xs shadow-lg shadow-emerald-500/30 border border-emerald-300/60"
        >
          <Banknote className="w-3.5 h-3.5 text-emerald-100" />
          <span>₹8,000 Cash</span>
        </motion.div>

        <motion.div
          animate={shouldReduceMotion ? {} : { y: [0, -8, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
          className="absolute bottom-8 left-8 sm:left-20 pointer-events-none z-10 hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400/90 text-slate-950 font-black text-xs shadow-lg shadow-amber-400/40 border border-yellow-200"
        >
          <span>🪙 ₹2,000</span>
        </motion.div>

        <motion.div
          animate={shouldReduceMotion ? {} : { y: [0, -7, 0] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
          className="absolute top-24 right-4 sm:right-12 pointer-events-none z-10 hidden sm:flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-400/40 border border-yellow-200/80"
        >
          <Banknote className="w-3.5 h-3.5 text-slate-950" />
          <span>₹5,000 Cash</span>
        </motion.div>

        <motion.div
          animate={shouldReduceMotion ? {} : { y: [0, -6, 0] }}
          transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut', delay: 1.5 }}
          className="absolute bottom-8 right-8 sm:right-20 pointer-events-none z-10 hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-full bg-yellow-500/90 text-slate-950 font-black text-xs shadow-lg shadow-yellow-500/40 border border-yellow-200"
        >
          <span>🏆 Champion Kit</span>
        </motion.div>

        {/* Animated Cash Grants badge */}
        <div className="absolute top-6 left-6 sm:left-10 z-20">
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-950/70 border border-amber-500/40 text-amber-300 text-xs font-bold tracking-wide shadow-md shadow-amber-950/40 backdrop-blur-md hover:border-amber-400 transition-all cursor-default">
            <Coins className="w-4 h-4 text-amber-400 animate-pulse" />
            <span className="font-black text-amber-200">Cash Grants</span>
            <Sparkles className="w-3.5 h-3.5 text-yellow-300 animate-spin" style={{ animationDuration: '6s' }} />
          </div>
        </div>

        {/* Official Accreditations badge */}
        <div className="absolute top-6 right-6 sm:right-10 hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-cyan-950/60 border border-cyan-800/70 text-cyan-300 text-xs font-semibold backdrop-blur-md">
          <Award className="w-4 h-4 text-cyan-400" />
          <span>Official Accreditations</span>
        </div>

        <div className="relative z-10 max-w-3xl mx-auto">
          {/* Trophy Illustration Icon */}
          <motion.div
            className="relative inline-flex items-center justify-center mb-4"
            whileHover={shouldReduceMotion ? {} : { scale: 1.08, rotate: 2 }}
            transition={{ type: 'spring', stiffness: 300, damping: 15 }}
          >
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-br from-amber-400/20 to-yellow-600/10 border border-amber-400/40 flex items-center justify-center shadow-lg shadow-amber-500/20">
              <Trophy className="w-10 h-10 sm:w-12 sm:h-12 text-amber-400 drop-shadow-[0_0_15px_rgba(251,191,36,0.6)]" />
            </div>
            <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center text-xs font-black shadow-md">
              ★
            </div>
          </motion.div>

          <div className="text-xs sm:text-sm font-bold tracking-widest text-amber-400 uppercase mb-2">
            Total Hackathon Prize Pool
          </div>

          {/* Dominate Typography Display with animated counter */}
          <div className="text-5xl sm:text-7xl lg:text-8xl font-black tracking-tight leading-none text-white my-3">
            <span className="bg-gradient-to-r from-yellow-300 via-amber-400 to-yellow-500 bg-clip-text text-transparent drop-shadow-[0_4px_25px_rgba(245,158,11,0.3)]">
              {formattedAmount}
            </span>
          </div>

          <p className="text-slate-300 text-sm sm:text-base max-w-xl mx-auto mt-4 leading-relaxed">
            Direct cash rewards, coveted winner trophies, and verified participation certificates for all finalists and outstanding performers.
          </p>
        </div>
      </motion.div>

      {/* Staggered Podium Breakdown Cards */}
      <motion.div
        className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 items-end"
        initial="hidden"
        whileInView="visible"
        viewport={homeViewportConfig}
        variants={staggerContainer(0.12)}
      >
        {defaultPodiums.map((podium, idx) => (
          <motion.div
            key={idx}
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
            className={`bg-[#151E34] rounded-3xl border ${podium.borderColor} p-6 sm:p-8 flex flex-col justify-between shadow-xl transition-colors ${podium.elevation}`}
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border ${podium.badgeBg}`}>
                  {podium.rank} Place
                </span>
                <span className="text-2xl">{podium.medal}</span>
              </div>

              <h3 className="text-lg font-bold text-white mb-2">{podium.position}</h3>
              <div className="text-3xl font-black bg-gradient-to-r from-white to-slate-200 bg-clip-text text-transparent mb-3">
                {podium.cash}
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">
                {podium.reward}
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
              <span className="flex items-center gap-1.5 font-medium">
                <Medal className="w-3.5 h-3.5 text-amber-400" />
                Physical Trophy &amp; Kit
              </span>
              <span className="text-emerald-400 font-semibold">Verified</span>
            </div>
          </motion.div>
        ))}
      </motion.div>
    </section>
  );
}
