/**
 * GuidelinesPage.jsx — Public Hackathon Guidelines & Rulebook.
 * Displays categorized guidelines stored in MongoDB and provides official PDF download.
 */

import React, { useState } from 'react';
import {
  FileText,
  Download,
  Search,
  ChevronDown,
  ShieldAlert,
  Users,
  CheckCircle,
  HelpCircle,
  ExternalLink,
} from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';

const CATEGORIES = ['All', 'Eligibility', 'Submission', 'General', 'Evaluation', 'Code of Conduct'];

export default function GuidelinesPage() {
  const { settings, loading } = useSettings();
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [openIndex, setOpenIndex] = useState(null);

  if (loading && !settings) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const allGuidelines = settings?.guidelines || [];
  const teamRules = settings?.teamRules || [];

  const filteredGuidelines = allGuidelines.filter((item) => {
    const matchesCategory =
      selectedCategory === 'All' || item.category === selectedCategory;
    const matchesSearch =
      !searchQuery ||
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.content.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const toggleAccordion = (idx) => {
    setOpenIndex(openIndex === idx ? null : idx);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-12">
      {/* ── Page Header ──────────────────────────────────────────────────────── */}
      <div className="text-center space-y-4 max-w-3xl mx-auto">
        <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20">
          Official Rulebook
        </span>
        <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
          Guidelines &amp; Regulations
        </h1>
        <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
          Review the competition standards, submission instructions, and codes of conduct governing INNOVATHON 2026.
        </p>

        <div className="pt-2">
          <a
            href="/api/settings/guidelines/download"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-bold shadow-lg shadow-indigo-600/30 transition transform hover:-translate-y-0.5"
          >
            <Download className="w-4 h-4" />
            <span>Download Official Guidelines (PDF)</span>
          </a>
        </div>
      </div>

      {/* ── Filter Bar & Search ──────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-slate-800 pb-6">
        {/* Categories */}
        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                selectedCategory === cat
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search guidelines..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-800/80 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 transition"
          />
        </div>
      </div>

      {/* ── Guidelines Accordion List ────────────────────────────────────────── */}
      <div className="space-y-4">
        {filteredGuidelines.length > 0 ? (
          filteredGuidelines.map((item, idx) => (
            <div
              key={item._id || idx}
              className="bg-slate-800/40 border border-slate-800 hover:border-slate-700 rounded-2xl overflow-hidden transition"
            >
              <button
                onClick={() => toggleAccordion(idx)}
                className="w-full px-6 py-5 flex items-center justify-between text-left focus:outline-none"
                aria-expanded={openIndex === idx}
              >
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-lg bg-indigo-600/15 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-xs shrink-0">
                    {idx + 1}
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-white tracking-tight">{item.title}</h3>
                    <span className="text-[11px] font-semibold text-indigo-400 uppercase tracking-wider">
                      {item.category}
                    </span>
                  </div>
                </div>
                <ChevronDown
                  className={`w-5 h-5 text-slate-400 shrink-0 ml-4 transition-transform duration-200 ${
                    openIndex === idx ? 'rotate-180 text-indigo-400' : ''
                  }`}
                />
              </button>

              {openIndex === idx && (
                <div className="px-6 pb-6 pt-2 border-t border-slate-800/60 text-sm text-slate-300 leading-relaxed">
                  <p className="whitespace-pre-line">{item.content}</p>
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="p-12 text-center bg-slate-800/20 border border-slate-800 rounded-2xl">
            <HelpCircle className="w-8 h-8 text-slate-500 mx-auto mb-2" />
            <div className="text-sm font-semibold text-slate-400">No matching guidelines found</div>
            <p className="text-xs text-slate-500 mt-1">Try searching for a different keyword or category.</p>
          </div>
        )}
      </div>

      {/* ── Team Rules Quick Checklist ───────────────────────────────────────── */}
      {teamRules.length > 0 && (
        <section className="bg-slate-800/30 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-white font-bold text-lg">
            <ShieldAlert className="w-5 h-5 text-amber-400" />
            <span>Essential Participant Checklist</span>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-slate-300">
            {teamRules.map((rule, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{rule}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
