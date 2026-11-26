/**
 * AboutPage.jsx — Public About page for INNOVATHON 2026.
 * Displays Admin-editable aboutText, objectives, and organizer details.
 * Theme: Taste 2.5 Dark Tech System (Midnight Navy & Electric Cyan, zero pure-white).
 */

import React from 'react';
import { Link } from 'react-router-dom';
import {
  Target,
  Lightbulb,
  GraduationCap,
  Cpu,
  Trophy,
  Building,
  ArrowRight,
  Shield,
  Layers,
  Award,
} from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';

const OBJECTIVE_ICON_MAP = {
  Target: Target,
  Lightbulb: Lightbulb,
  GraduationCap: GraduationCap,
  Cpu: Cpu,
  Trophy: Trophy,
  Building: Building,
  Shield: Shield,
  Award: Award,
};

export default function AboutPage() {
  const { settings, loading } = useSettings();

  if (loading && !settings) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-10 h-10 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const aboutText =
    settings?.aboutText ||
    'INNOVATHON 2026 is a premier innovation hackathon organized by Craffix Web Technologies and hosted at Sri Ramakrishna Institute of Technology, Coimbatore. The hackathon provides an elite platform for student developers to showcase their creative engineering, architectural acumen, and problem-solving prowess across critical computing domains.';

  const objectives = settings?.aboutObjectives || [];
  const organizerDetails = settings?.organizerDetails || {};

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-20">
      {/* ── 1. Page Header & Hero Description ──────────────────────────────── */}
      <div className="max-w-3xl mx-auto text-center space-y-4">
        <span className="text-xs font-bold text-cyan-300 uppercase tracking-wider px-3.5 py-1.5 rounded-full bg-cyan-950/60 border border-cyan-800/80">
          Our Vision &amp; Mission
        </span>
        <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
          About <span className="bg-gradient-to-r from-sky-400 via-cyan-400 to-blue-500 bg-clip-text text-transparent">INNOVATHON 2026</span>
        </h1>
        <p className="text-slate-300 text-base sm:text-lg leading-relaxed pt-2">
          {aboutText}
        </p>
      </div>

      {/* ── 2. Core Objectives Grid ─────────────────────────────────────────── */}
      {objectives.length > 0 && (
        <section className="space-y-10">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider">
              Strategic Goals
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-1">
              Hackathon Objectives
            </h2>
            <p className="text-sm text-slate-400 mt-2">
              Cultivating the next generation of engineers through rigorous practical challenges.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {objectives.map((obj, idx) => {
              const IconComp = OBJECTIVE_ICON_MAP[obj.icon] || Target;
              return (
                <div
                  key={obj._id || idx}
                  className="bg-[#151E34] border border-slate-800 rounded-2xl p-6 hover:border-cyan-500/60 transition shadow-lg hover:shadow-cyan-500/10 flex flex-col justify-between"
                >
                  <div>
                    <div className="w-12 h-12 rounded-xl bg-cyan-950/60 border border-cyan-800/60 text-cyan-400 flex items-center justify-center mb-4">
                      <IconComp className="w-6 h-6" />
                    </div>
                    <h3 className="text-lg font-bold text-white mb-2">{obj.title}</h3>
                    <p className="text-sm text-slate-400 leading-relaxed">
                      {obj.description}
                    </p>
                  </div>
                  <div className="mt-6 pt-3 border-t border-slate-800 text-[11px] font-semibold text-slate-500 uppercase">
                    Objective #{idx + 1}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ── 3. Organizing Entity Profile ────────────────────────────────────── */}
      <section className="bg-[#151E34] border border-slate-800 rounded-3xl p-8 sm:p-12 shadow-xl">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider">
              Host &amp; Convener
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {organizerDetails.name || 'Craffix Web Technologies'}
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              {organizerDetails.about ||
                'Craffix Web Technologies is a technology powerhouse specializing in cutting-edge web development, cloud solutions, and enterprise software engineering. In collaboration with top educational institutions, Craffix organizes INNOVATHON to scout elite engineering talent and foster student innovation.'}
            </p>
            <div className="pt-2">
              <a
                href={organizerDetails.website || 'https://craffixweb.com'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-cyan-400 hover:text-cyan-300 font-bold text-sm transition"
              >
                <span>Visit Official Organizer Portal</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>

          <div className="bg-[#0A0F1D] border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Building className="w-5 h-5 text-cyan-400" />
              <span>Event Venue &amp; Hosting Campus</span>
            </h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Grand Finale physical hackathon (Round 3) will be held at:
            </p>
            <div className="p-4 bg-[#151E34] border border-slate-800 rounded-xl text-sm font-semibold text-slate-200">
              Sri Ramakrishna Institute of Technology (SRIT)
              <div className="text-xs font-normal text-slate-400 mt-1">
                Perur Pachapalayam, Coimbatore, Tamil Nadu 641010
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
