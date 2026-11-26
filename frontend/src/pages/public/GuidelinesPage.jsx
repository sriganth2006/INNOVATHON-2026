/**
 * GuidelinesPage.jsx — Public Hackathon Guidelines & Rulebook.
 * Displays categorized guidelines stored in MongoDB and provides official PDF download.
 * Theme: Taste 2.5 Dark Tech System (Midnight Navy & Electric Cyan, zero pure-white).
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
import { getApiUrl } from '../../services/api';

const CATEGORIES = ['All', 'Eligibility', 'Submission', 'General', 'Evaluation', 'Code of Conduct'];

export default function GuidelinesPage() {
  const { settings, loading } = useSettings();
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [openIndex, setOpenIndex] = useState(null);

  if (loading && !settings) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-10 h-10 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin" />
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
        <span className="text-xs font-bold text-cyan-300 uppercase tracking-wider px-3.5 py-1.5 rounded-full bg-cyan-950/60 border border-cyan-800/80">
          Official Rulebook
        </span>
        <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
          Guidelines &amp; Regulations
        </h1>
        <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
          Review the competition standards, submission instructions, and codes of conduct governing INNOVATHON 2026.
        </p>

        <div className="pt-2">
          <a
            href={getApiUrl('/settings/guidelines/download')}
            className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-600 hover:to-cyan-600 text-white rounded-xl text-sm font-bold shadow-lg shadow-cyan-500/20 transition transform hover:-translate-y-0.5"
          >
            <Download className="w-4 h-4" />
            <span>Download Official Guidelines (PDF)</span>
          </a>
        </div>
      </div>

      {/* ── Team Composition Rules Banner ───────────────────────────────────── */}
      {teamRules.length > 0 && (
        <div className="bg-[#151E34] border border-cyan-800/60 rounded-2xl p-6 sm:p-8 space-y-4 shadow-xl">
          <div className="flex items-center gap-3">
            <Users className="w-6 h-6 text-cyan-400 shrink-0" />
            <h2 className="text-lg font-bold text-white">Team Composition Standards</h2>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-slate-300 pt-2">
            {teamRules.map((rule, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{rule}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* ── Category Filters & Search ───────────────────────────────────────── */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
          <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                  selectedCategory === cat
                    ? 'bg-cyan-500 text-slate-900 font-bold shadow-md shadow-cyan-500/20'
                    : 'bg-[#151E34] text-slate-300 hover:bg-[#1E293B] border border-slate-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Search rulebook..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#151E34] border border-slate-700 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-400 transition"
            />
          </div>
        </div>

        {/* ── Guidelines List Accordions ──────────────────────────────────────── */}
        <div className="space-y-3 pt-2">
          {filteredGuidelines.length === 0 ? (
            <div className="text-center py-12 bg-[#151E34] border border-slate-800 rounded-2xl text-slate-400 text-sm">
              No matching guidelines found for your search query.
            </div>
          ) : (
            filteredGuidelines.map((item, idx) => (
              <div
                key={item._id || idx}
                className="bg-[#151E34] border border-slate-800 rounded-xl overflow-hidden shadow-sm hover:border-slate-700 transition"
              >
                <button
                  onClick={() => toggleAccordion(idx)}
                  className="w-full px-6 py-4 flex items-center justify-between text-left text-sm font-bold text-white hover:text-cyan-400 transition"
                  aria-expanded={openIndex === idx}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0" />
                    <span>{item.title}</span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 ml-4 transition-transform duration-200 ${
                      openIndex === idx ? 'rotate-180 text-cyan-400' : ''
                    }`}
                  />
                </button>
                {openIndex === idx && (
                  <div className="px-6 pb-5 pt-2 text-sm text-slate-300 border-t border-slate-800/80 leading-relaxed">
                    {item.content}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
