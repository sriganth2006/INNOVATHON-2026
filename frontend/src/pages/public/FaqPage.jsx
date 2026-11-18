/**
 * FaqPage.jsx — Public Frequently Asked Questions page for INNOVATHON 2026.
 */

import React, { useState } from 'react';
import { HelpCircle, Search, ChevronDown, MessageSquare } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSettings } from '../../context/SettingsContext';

const FAQ_CATEGORIES = [
  'All',
  'Registration',
  'Eligibility',
  'Submissions',
  'Payments & Rounds',
  'Logistics',
  'General',
];

export default function FaqPage() {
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

  const allFaqs = settings?.faqs || [];

  const filteredFaqs = allFaqs.filter((item) => {
    const matchesCategory =
      selectedCategory === 'All' || item.category === selectedCategory;
    const matchesSearch =
      !searchQuery ||
      item.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.answer.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const toggleAccordion = (idx) => {
    setOpenIndex(openIndex === idx ? null : idx);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-12">
      {/* ── Page Header ──────────────────────────────────────────────────────── */}
      <div className="text-center space-y-4 max-w-2xl mx-auto">
        <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20">
          Knowledge Base
        </span>
        <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
          Frequently Asked Questions
        </h1>
        <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
          Find answers to common questions about eligibility, registration, evaluation stages, and logistics.
        </p>
      </div>

      {/* ── Filter Bar & Search ──────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-slate-800 pb-6">
        {/* Categories */}
        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          {FAQ_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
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
            placeholder="Search questions..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-800/80 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 transition"
          />
        </div>
      </div>

      {/* ── FAQs Accordion List ──────────────────────────────────────────────── */}
      <div className="space-y-4">
        {filteredFaqs.length > 0 ? (
          filteredFaqs.map((faq, idx) => (
            <div
              key={faq._id || idx}
              className="bg-slate-800/40 border border-slate-800 hover:border-slate-700 rounded-2xl overflow-hidden transition"
            >
              <button
                onClick={() => toggleAccordion(idx)}
                className="w-full px-6 py-5 flex items-center justify-between text-left focus:outline-none"
                aria-expanded={openIndex === idx}
              >
                <div>
                  <h3 className="text-base font-bold text-white tracking-tight">{faq.question}</h3>
                  <span className="text-[11px] font-semibold text-indigo-400 uppercase tracking-wider mt-1 block">
                    {faq.category}
                  </span>
                </div>
                <ChevronDown
                  className={`w-5 h-5 text-slate-400 shrink-0 ml-4 transition-transform duration-200 ${
                    openIndex === idx ? 'rotate-180 text-indigo-400' : ''
                  }`}
                />
              </button>

              {openIndex === idx && (
                <div className="px-6 pb-6 pt-2 border-t border-slate-800/60 text-sm text-slate-300 leading-relaxed">
                  <p className="whitespace-pre-line">{faq.answer}</p>
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="p-12 text-center bg-slate-800/20 border border-slate-800 rounded-2xl">
            <HelpCircle className="w-8 h-8 text-slate-500 mx-auto mb-2" />
            <div className="text-sm font-semibold text-slate-400">No matching questions found</div>
            <p className="text-xs text-slate-500 mt-1">Try another search term or ask the organizing team directly.</p>
          </div>
        )}
      </div>

      {/* ── Still have questions card ────────────────────────────────────────── */}
      <div className="p-8 bg-slate-800/30 border border-slate-800 rounded-3xl text-center space-y-4">
        <MessageSquare className="w-8 h-8 text-indigo-400 mx-auto" />
        <h3 className="text-lg font-bold text-white">Still have questions?</h3>
        <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
          Cannot find what you are looking for? Reach out directly to the coordinators and faculty coordinators.
        </p>
        <Link
          to="/contact"
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-md shadow-indigo-600/30"
        >
          <span>Contact Organizing Team</span>
        </Link>
      </div>
    </div>
  );
}
