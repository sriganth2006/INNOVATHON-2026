/**
 * FaqPage.jsx — Public Frequently Asked Questions repository.
 * Theme: Taste 2.5 Dark Tech System (Midnight Navy & Electric Cyan, zero pure-white).
 */

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, ChevronDown, Search, ArrowRight, Mail } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';

const FAQ_CATEGORIES = ['All', 'Registration', 'Submissions', 'Evaluation', 'Finale & Venue', 'Payment'];

export default function FaqPage() {
  const { settings, loading } = useSettings();
  const [selectedCat, setSelectedCat] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [openIndex, setOpenIndex] = useState(null);

  if (loading && !settings) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-10 h-10 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const allFaqs = settings?.faqs || [];

  const filteredFaqs = allFaqs.filter((faq) => {
    const matchesCat = selectedCat === 'All' || faq.category === selectedCat;
    const matchesSearch =
      !searchQuery ||
      faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.answer.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const toggleFaq = (idx) => {
    setOpenIndex(openIndex === idx ? null : idx);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-12">
      {/* Header */}
      <div className="text-center space-y-4 max-w-2xl mx-auto">
        <span className="text-xs font-bold text-cyan-300 uppercase tracking-wider px-3.5 py-1.5 rounded-full bg-cyan-950/60 border border-cyan-800/80">
          Knowledge Base
        </span>
        <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
          Frequently Asked Questions
        </h1>
        <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
          Find instant answers to questions regarding eligibility, rounds, fees, deadlines, and grand finale attendance.
        </p>
      </div>

      {/* Filter and Search */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
          <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            {FAQ_CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCat(cat)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                  selectedCat === cat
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
              placeholder="Search questions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#151E34] border border-slate-700 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-400 transition"
            />
          </div>
        </div>

        {/* Accordions */}
        <div className="space-y-3 pt-2">
          {filteredFaqs.length === 0 ? (
            <div className="text-center py-12 bg-[#151E34] border border-slate-800 rounded-2xl text-slate-400 text-sm">
              No matching questions found. Reach out to our organizing team below.
            </div>
          ) : (
            filteredFaqs.map((faq, idx) => (
              <div
                key={faq._id || idx}
                className="bg-[#151E34] border border-slate-800 rounded-xl overflow-hidden shadow-sm hover:border-slate-700 transition"
              >
                <button
                  onClick={() => toggleFaq(idx)}
                  className="w-full px-6 py-4 flex items-center justify-between text-left text-sm font-bold text-white hover:text-cyan-400 transition"
                  aria-expanded={openIndex === idx}
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 ml-4 transition-transform duration-200 ${
                      openIndex === idx ? 'rotate-180 text-cyan-400' : ''
                    }`}
                  />
                </button>
                {openIndex === idx && (
                  <div className="px-6 pb-5 pt-2 text-sm text-slate-300 border-t border-slate-800/80 leading-relaxed">
                    {faq.answer}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Support CTA */}
      <div className="bg-[#151E34] border border-slate-800 rounded-2xl p-6 sm:p-8 text-center space-y-4">
        <h3 className="text-base font-bold text-white">Still have questions?</h3>
        <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
          Can't find what you're looking for? Contact our helpdesk directly and our team will get back to you within 24 hours.
        </p>
        <div>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1E293B] hover:bg-[#334155] text-cyan-400 border border-slate-700 hover:border-cyan-400 rounded-xl text-xs font-bold transition"
          >
            <Mail className="w-4 h-4" />
            <span>Contact Support Desk</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
