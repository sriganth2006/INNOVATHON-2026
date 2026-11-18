/**
 * AboutPage.jsx — Public About page for INNOVATHON 2026.
 * Displays Admin-editable aboutText, objectives, and organizer details.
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
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const aboutText =
    settings?.aboutText ||
    'INNOVATHON 2026 is a premier inter-college innovation hackathon organized by CraffixWeb Technologies in collaboration with the Department of Computer Science and Engineering at Srinivasa Ramanujan Institute of Technology (SRIT). The hackathon provides an elite platform for student developers to showcase their creative engineering, architectural acumen, and problem-solving prowess across critical computing domains.';

  const objectives = settings?.aboutObjectives || [];
  const organizerDetails = settings?.organizerDetails || {};

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-20">
      {/* ── 1. Page Header & Hero Description ──────────────────────────────── */}
      <div className="max-w-3xl mx-auto text-center space-y-4">
        <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20">
          Our Vision &amp; Mission
        </span>
        <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
          About INNOVATHON 2026
        </h1>
        <p className="text-slate-300 text-base sm:text-lg leading-relaxed pt-2">
          {aboutText}
        </p>
      </div>

      {/* ── 2. Core Objectives Grid ─────────────────────────────────────────── */}
      {objectives.length > 0 && (
        <section className="space-y-10">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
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
                  className="bg-slate-800/40 border border-slate-800 rounded-2xl p-6 hover:border-indigo-500/40 transition flex flex-col justify-between"
                >
                  <div>
                    <div className="w-12 h-12 rounded-xl bg-indigo-600/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center mb-4">
                      <IconComp className="w-6 h-6" />
                    </div>
                    <h3 className="text-lg font-bold text-white mb-2">{obj.title}</h3>
                    <p className="text-sm text-slate-400 leading-relaxed">
                      {obj.description}
                    </p>
                  </div>
                  <div className="mt-6 pt-3 border-t border-slate-800/80 text-[11px] font-semibold text-slate-500 uppercase">
                    Objective #{idx + 1}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ── 3. Academic & Industry Collaboration ────────────────────────────── */}
      <section className="bg-slate-800/30 border border-slate-800 rounded-3xl p-8 sm:p-12 relative overflow-hidden">
        <div className="max-w-3xl mx-auto text-center space-y-6">
          <div className="w-14 h-14 rounded-2xl bg-indigo-600/20 text-indigo-400 flex items-center justify-center mx-auto border border-indigo-500/30">
            <Building className="w-7 h-7" />
          </div>

          <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
            Industry &times; Academia Collaboration
          </h2>

          <p className="text-slate-300 text-base leading-relaxed">
            {organizerDetails.collaborationSummary ||
              'INNOVATHON 2026 is co-engineered by CraffixWeb Technologies and Srinivasa Ramanujan Institute of Technology (SRIT). By pairing industry-standard code architectures and live mentoring with collegiate talent, we create a real launchpad for student-led innovation.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 text-left max-w-xl mx-auto">
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5">
              <div className="text-xs text-indigo-400 font-bold uppercase tracking-wider mb-1">
                Academic Host
              </div>
              <div className="font-bold text-white text-base">
                {organizerDetails.collegeName || 'SRIT, Anantapur'}
              </div>
              <div className="text-xs text-slate-400 mt-1">
                {organizerDetails.department || 'Department of Computer Science and Engineering'}
              </div>
            </div>

            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5">
              <div className="text-xs text-indigo-400 font-bold uppercase tracking-wider mb-1">
                Industry Partner
              </div>
              <div className="font-bold text-white text-base">
                {organizerDetails.partnerCompany || 'CraffixWeb Technologies'}
              </div>
              <div className="text-xs text-slate-400 mt-1">
                Full-Stack Architecture &amp; Production Mentorship
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 4. Call to Action ────────────────────────────────────────────────── */}
      <div className="text-center pt-6">
        <Link
          to="/apply"
          className="inline-flex items-center gap-2 px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-base shadow-xl shadow-indigo-600/30 transition transform hover:-translate-y-0.5"
        >
          <span>Register for INNOVATHON 2026</span>
          <ArrowRight className="w-5 h-5" />
        </Link>
      </div>
    </div>
  );
}
