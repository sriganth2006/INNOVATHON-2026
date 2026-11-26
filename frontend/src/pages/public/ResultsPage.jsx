/**
 * ResultsPage.jsx — Public multi-round results page for INNOVATHON 2026.
 * Displays only officially published results. Hides unpublished rounds safely.
 * Theme: Taste 2.5 Dark Tech System (Midnight Navy & Electric Cyan, zero pure-white).
 * Open to the public without login requirement.
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import resultService from '../../services/resultService';
import { Trophy, Clock, Search, MapPin, CheckCircle, ExternalLink, ShieldCheck } from 'lucide-react';

const ROUND_TABS = [
  { id: 'Round 1', label: 'Round 1: Idea Shortlisting' },
  { id: 'Round 2', label: 'Round 2: Technical Architecture' },
  { id: 'Round 3', label: 'Round 3: Grand Finale' },
];

export default function ResultsPage() {
  const [activeRound, setActiveRound] = useState('Round 1');
  const [loading, setLoading] = useState(true);
  const [published, setPublished] = useState(false);
  const [results, setResults] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchResults(activeRound);
  }, [activeRound]);

  const fetchResults = async (round) => {
    setLoading(true);
    setError(null);
    try {
      const res = await resultService.getPublicResults(round);
      if (res.success && res.data) {
        setPublished(Boolean(res.data.published));
        setResults(res.data.results || []);
      } else {
        setPublished(false);
        setResults([]);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load round results.');
      setPublished(false);
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredResults = results.filter((r) => {
    const matchesSearch =
      (r.teamName || '').toLowerCase().includes(search.toLowerCase()) ||
      (r.teamId || '').toLowerCase().includes(search.toLowerCase()) ||
      (r.domain || '').toLowerCase().includes(search.toLowerCase()) ||
      (r.college || '').toLowerCase().includes(search.toLowerCase());

    if (!matchesSearch) return false;
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'SELECTED') {
      return ['Selected', 'Qualified for Next Round', 'Finalist'].includes(r.status);
    }
    if (statusFilter === 'AWARDS') {
      return Boolean(r.award);
    }
    return r.status === statusFilter;
  });

  return (
    <div className="min-h-screen bg-[#0A0F1D] text-slate-100 flex flex-col font-sans pb-16">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-sky-950 via-blue-900 to-slate-900 border-b border-cyan-500/20 text-white py-12 px-4 sm:px-6 lg:px-8 text-center shadow-xl">
        <div className="max-w-3xl mx-auto">
          <span className="inline-block py-1 px-3.5 bg-cyan-950/60 text-cyan-300 rounded-full text-xs font-semibold tracking-wide uppercase mb-3 border border-cyan-800/80">
            Official Announcement
          </span>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
            INNOVATHON 2026 Results Board
          </h1>
          <p className="mt-3 text-slate-300 text-base sm:text-lg">
            Review officially published scores, shortlisted teams, and grand finale awards.
          </p>
        </div>
      </div>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full">
        {/* Round Tabs */}
        <div className="flex flex-wrap gap-2 sm:gap-4 border-b border-slate-800 pb-4 mb-6">
          {ROUND_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveRound(tab.id)}
              className={`px-4 py-2.5 rounded-xl text-sm font-bold transition flex items-center space-x-2 ${
                activeRound === tab.id
                  ? 'bg-gradient-to-r from-sky-500 to-cyan-500 text-white shadow-md shadow-cyan-500/20'
                  : 'bg-[#151E34] text-slate-300 hover:text-white hover:bg-[#1E293B] border border-slate-700'
              }`}
            >
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Content Body */}
        {loading ? (
          <div className="py-20 text-center">
            <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-cyan-400 border-t-transparent"></div>
            <p className="mt-4 text-slate-400 font-medium">Loading {activeRound} standings...</p>
          </div>
        ) : !published ? (
          /* Unpublished / Under Evaluation State */
          <div className="bg-[#151E34] rounded-2xl border border-slate-800 shadow-xl p-12 text-center max-w-2xl mx-auto my-8">
            <div className="w-16 h-16 bg-cyan-950/60 text-cyan-400 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold border border-cyan-800/80">
              <Clock className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-bold text-white">
              {activeRound} Results Under Review
            </h2>
            <p className="mt-3 text-slate-400 leading-relaxed text-sm">
              The jury panel is currently evaluating submitted proposals for {activeRound}.
              Official standings will be posted here once verified by the academic committee.
            </p>
            <div className="mt-6 flex justify-center space-x-3">
              <Link
                to="/login"
                className="inline-flex items-center text-xs font-bold text-cyan-400 hover:text-cyan-300 bg-[#0A0F1D] px-4 py-2.5 rounded-xl border border-slate-700 hover:border-cyan-400 transition"
              >
                Log In to Check Team Dashboard &rarr;
              </Link>
            </div>
          </div>
        ) : (
          /* Published Results State */
          <div>
            {/* Round 3 Offline Grand Finale Banner */}
            {activeRound === 'Round 3' && (
              <div className="bg-[#151E34] border border-amber-500/40 rounded-2xl p-5 mb-6 shadow-lg">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center text-lg">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-amber-300 bg-amber-950/60 px-2.5 py-0.5 rounded-full border border-amber-700">
                          Conducted Offline
                        </span>
                        <span className="text-xs font-semibold text-slate-400">24-Hour Hackathon</span>
                      </div>
                      <h2 className="text-base sm:text-lg font-black text-white mt-0.5">
                        On-Campus Grand Finale at Sri Ramakrishna Institute of Technology, Coimbatore
                      </h2>
                    </div>
                  </div>
                  <div className="text-xs text-slate-300 bg-[#0A0F1D] border border-slate-800 px-3 py-1.5 rounded-lg">
                    <span className="font-semibold text-cyan-400">Evaluation Mode:</span> 24-hour on-site jury review
                  </div>
                </div>
              </div>
            )}

            {/* Search & Filters */}
            <div className="bg-[#151E34] p-4 rounded-2xl border border-slate-800 shadow-lg mb-6 flex flex-col md:flex-row gap-4 justify-between items-center">
              <div className="w-full md:w-96 relative">
                <input
                  type="text"
                  placeholder="Search by team name, ID, domain, college..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-[#0A0F1D] border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-400 transition"
                />
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              </div>

              <div className="flex flex-wrap gap-2 w-full md:w-auto">
                <button
                  onClick={() => setStatusFilter('ALL')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    statusFilter === 'ALL'
                      ? 'bg-cyan-500 text-slate-900 font-bold'
                      : 'bg-[#0A0F1D] text-slate-300 hover:bg-[#1E293B] border border-slate-700'
                  }`}
                >
                  All ({results.length})
                </button>
                <button
                  onClick={() => setStatusFilter('SELECTED')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    statusFilter === 'SELECTED'
                      ? 'bg-emerald-500 text-slate-900 font-bold'
                      : 'bg-[#0A0F1D] text-emerald-400 hover:bg-[#1E293B] border border-slate-700'
                  }`}
                >
                  Shortlisted / Selected
                </button>
                <button
                  onClick={() => setStatusFilter('AWARDS')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    statusFilter === 'AWARDS'
                      ? 'bg-amber-500 text-slate-900 font-bold'
                      : 'bg-[#0A0F1D] text-amber-400 hover:bg-[#1E293B] border border-slate-700'
                  }`}
                >
                  Awards &amp; Winners
                </button>
              </div>
            </div>

            {/* Results Table */}
            {filteredResults.length === 0 ? (
              <div className="bg-[#151E34] rounded-2xl border border-slate-800 p-8 text-center text-slate-400 text-sm">
                No matching teams found for "{search}".
              </div>
            ) : (
              <div className="bg-[#151E34] rounded-2xl border border-slate-800 shadow-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-slate-300">
                    <thead className="bg-[#0A0F1D] text-slate-400 font-bold border-b border-slate-800 text-xs uppercase tracking-wider">
                      <tr>
                        <th className="py-3.5 px-4">Team ID</th>
                        <th className="py-3.5 px-4">Team Name</th>
                        <th className="py-3.5 px-4">Domain</th>
                        <th className="py-3.5 px-4">Institution / College</th>
                        <th className="py-3.5 px-4">Mentor</th>
                        <th className="py-3.5 px-4 text-center">Status</th>
                        <th className="py-3.5 px-4 text-center">Prize / Award</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {filteredResults.map((team) => {
                        const isSelected = ['Selected', 'Qualified for Next Round', 'Finalist'].includes(team.status);
                        return (
                          <tr key={team._id} className="hover:bg-[#1E293B]/60 transition">
                            <td className="py-3.5 px-4 font-mono font-semibold text-cyan-400">
                              {team.teamId}
                            </td>
                            <td className="py-3.5 px-4 font-bold text-white">
                              {team.teamName}
                            </td>
                            <td className="py-3.5 px-4 text-slate-300">{team.domain}</td>
                            <td className="py-3.5 px-4 text-slate-400 max-w-xs truncate">
                              {team.college}
                            </td>
                            <td className="py-3.5 px-4 text-slate-400">{team.mentorName || '—'}</td>
                            <td className="py-3.5 px-4 text-center">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                  isSelected
                                    ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/80'
                                    : 'bg-slate-800 text-slate-300 border border-slate-700'
                                }`}
                              >
                                {team.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              {team.award ? (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-950/60 text-amber-300 border border-amber-700">
                                  🏆 {team.award}
                                </span>
                              ) : (
                                <span className="text-slate-500 text-xs">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="bg-[#0A0F1D] border-t border-slate-800 px-4 py-3 text-xs text-slate-500 flex justify-between items-center">
                  <span>Showing {filteredResults.length} of {results.length} teams</span>
                  <span className="flex items-center gap-1 text-cyan-400">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Officially Verified Announcement</span>
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
