/**
 * ResultsPage.jsx — Public multi-round results page for INNOVATHON 2026.
 * Displays only officially published results. Hides unpublished rounds safely.
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import resultService from '../../services/resultService';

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
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans">
      {/* Header / Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center space-x-3 text-indigo-600 font-extrabold text-xl tracking-tight">
            <span>INNOVATHON 2026</span>
          </Link>
          <div className="flex items-center space-x-2 sm:space-x-4">
            <Link
              to="/login"
              className="hidden sm:inline-block text-sm font-semibold text-slate-600 hover:text-indigo-600 transition"
            >
              Sign In
            </Link>
            <Link
              to="/apply"
              className="text-xs sm:text-sm font-semibold bg-indigo-600 text-white px-3 sm:px-4 py-2 rounded-lg hover:bg-indigo-700 shadow-sm transition"
            >
              <span className="sm:hidden">Portal</span>
              <span className="hidden sm:inline">Student Portal</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-purple-900 text-white py-12 px-4 sm:px-6 lg:px-8 text-center shadow-inner">
        <div className="max-w-3xl mx-auto">
          <span className="inline-block py-1 px-3 bg-indigo-500/30 text-indigo-200 rounded-full text-xs font-semibold tracking-wide uppercase mb-3 border border-indigo-400/30">
            Official Announcement
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            INNOVATHON 2026 Results
          </h1>
          <p className="mt-3 text-slate-200 text-base sm:text-lg">
            Review the officially published results, shortlisted teams, and grand finale awards.
          </p>
        </div>
      </div>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full">
        {/* Round Tabs */}
        <div className="flex flex-wrap gap-2 sm:gap-4 border-b border-slate-200 pb-4 mb-6">
          {ROUND_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveRound(tab.id)}
              className={`px-4 py-2.5 rounded-lg text-sm font-bold transition flex items-center space-x-2 ${
                activeRound === tab.id
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Content Body */}
        {loading ? (
          <div className="py-20 text-center">
            <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-indigo-600 border-t-transparent"></div>
            <p className="mt-4 text-slate-500 font-medium">Loading {activeRound} results...</p>
          </div>
        ) : !published ? (
          /* Unpublished / Under Evaluation State */
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-12 text-center max-w-2xl mx-auto my-8">
            <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold">
              ⏳
            </div>
            <h2 className="text-2xl font-bold text-slate-800">
              {activeRound} Results Under Review
            </h2>
            <p className="mt-3 text-slate-500 leading-relaxed">
              The evaluation panel is currently reviewing submissions for {activeRound}.
              Official results will be announced here once evaluations are completed and confirmed by the committee.
            </p>
            <div className="mt-6 flex justify-center space-x-3">
              <Link
                to="/login"
                className="inline-flex items-center text-sm font-semibold text-indigo-600 hover:text-indigo-700 bg-indigo-50 px-4 py-2 rounded-lg border border-indigo-100"
              >
                Log In to Check Your Team Dashboard &rarr;
              </Link>
            </div>
          </div>
        ) : (
          /* Published Results State */
          <div>
            {/* Round 3 Offline Grand Finale Banner */}
            {activeRound === 'Round 3' && (
              <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-indigo-500/10 border-2 border-amber-300 rounded-2xl p-5 mb-6 shadow-sm">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center text-lg shadow-sm">
                      📍
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-200">
                          Conducted Offline
                        </span>
                        <span className="text-xs font-semibold text-slate-500">24-Hour Hackathon</span>
                      </div>
                      <h2 className="text-base sm:text-lg font-black text-slate-900 mt-0.5">
                        On-Campus Grand Finale at Sri Ramakrishna Institute of Technology, Coimbatore
                      </h2>
                    </div>
                  </div>
                  <div className="text-xs text-slate-600 bg-white/90 border border-amber-200 px-3 py-1.5 rounded-lg shadow-xs">
                    <span className="font-semibold text-slate-800">Evaluation Mode:</span> 24-hour on-site jury review & prototype demo
                  </div>
                </div>
              </div>
            )}

            {/* Search & Filters */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm mb-6 flex flex-col md:flex-row gap-4 justify-between items-center">
              <div className="w-full md:w-96 relative">
                <input
                  type="text"
                  placeholder="Search by team, ID, domain, college..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                />
                <span className="absolute left-3 top-2.5 text-slate-400">🔍</span>
              </div>

              <div className="flex flex-wrap gap-2 w-full md:w-auto">
                <button
                  onClick={() => setStatusFilter('ALL')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                    statusFilter === 'ALL'
                      ? 'bg-slate-800 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  All ({results.length})
                </button>
                <button
                  onClick={() => setStatusFilter('SELECTED')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                    statusFilter === 'SELECTED'
                      ? 'bg-emerald-700 text-white'
                      : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  }`}
                >
                  Shortlisted / Selected
                </button>
                <button
                  onClick={() => setStatusFilter('AWARDS')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                    statusFilter === 'AWARDS'
                      ? 'bg-amber-600 text-white'
                      : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                  }`}
                >
                  Awards & Winners
                </button>
              </div>
            </div>

            {/* Results Table / Cards */}
            {filteredResults.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
                No matching teams found for "{search}".
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-slate-600">
                    <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200 text-xs uppercase tracking-wider">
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
                    <tbody className="divide-y divide-slate-100">
                      {filteredResults.map((team) => {
                        const isSelected = ['Selected', 'Qualified for Next Round', 'Finalist'].includes(team.status);
                        return (
                          <tr key={team._id} className="hover:bg-slate-50/80 transition">
                            <td className="py-3.5 px-4 font-mono font-semibold text-indigo-600">
                              {team.teamId}
                            </td>
                            <td className="py-3.5 px-4 font-medium text-slate-900">
                              {team.teamName}
                            </td>
                            <td className="py-3.5 px-4 text-slate-600">{team.domain}</td>
                            <td className="py-3.5 px-4 text-slate-500 max-w-xs truncate">
                              {team.college}
                            </td>
                            <td className="py-3.5 px-4 text-slate-500">{team.mentorName}</td>
                            <td className="py-3.5 px-4 text-center">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                  isSelected
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {team.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              {team.award ? (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                                  🏆 {team.award}
                                </span>
                              ) : (
                                <span className="text-slate-400 text-xs">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="bg-slate-50 border-t border-slate-200 px-4 py-3 text-xs text-slate-500 flex justify-between items-center">
                  <span>Showing {filteredResults.length} of {results.length} teams</span>
                  <span>Officially Verified Announcement</span>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        <p>&copy; 2026 INNOVATHON. Organized by Craffix Web Technologies. All rights reserved.</p>
      </footer>
    </div>
  );
}
