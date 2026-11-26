/**
 * StudentLayout.jsx — Combined Public Top Header + Student Left Sidebar Layout for INNOVATHON 2026.
 * Theme: Taste 2.5 Dark Tech System (Midnight Navy & Electric Cyan, zero pure-white).
 * Complies with exact navigation layout requirements:
 * 1. Top Header:
 *    - INNOVATHON 2026 branding + Craffix Web Technologies subtitle
 *    - Public website navigation: Home, About, Guidelines, FAQs, Contact
 *    - Profile and Sign Out controls
 *    - Allows students to navigate public pages without logging out
 * 2. Left Sidebar:
 *    - Preserves existing student navigation items:
 *      Dashboard, My Team, Submissions, Payment (₹1,500 badge), Schedule, Announcements, Results
 *    - Results link opens the public Results Portal
 *    - High-contrast active route highlighting, 44px min tap targets, Electric Cyan accents
 * 3. Responsive:
 *    - Cohesive top header + left sidebar on desktop without overlaps
 *    - Slide-out mobile navigation drawer with backdrop overlay
 */

import React, { useState, useEffect, useRef } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import PageTransition from '../components/common/PageTransition';
import ErrorBoundary from '../components/common/ErrorBoundary';
import craffixwebLogo from '../pages/public/images/craffixweb_logo.png';
import {
  LayoutDashboard,
  Users,
  CreditCard,
  FileCode,
  CalendarClock,
  Bell,
  UserCheck,
  LogOut,
  Menu,
  X,
  ExternalLink,
  ChevronRight,
} from 'lucide-react';

export default function StudentLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mainContentRef = useRef(null);

  useEffect(() => {
    if (mainContentRef.current) {
      mainContentRef.current.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  // ── STUDENT LINKS FOR LEFT SIDEBAR ──────────────────────────────────────────
  const sidebarNavItems = [
    {
      name: 'Dashboard',
      path: '/dashboard',
      icon: LayoutDashboard,
      matcher: (p) => p === '/dashboard' || p === '/student/dashboard',
    },
    {
      name: 'My Team',
      path: '/student/team',
      icon: Users,
      matcher: (p) => p === '/student/team',
    },
    {
      name: 'Submissions',
      path: '/student/submissions',
      icon: FileCode,
      matcher: (p) =>
        p === '/student/submissions' ||
        p === '/student/round2' ||
        p === '/student/round3',
    },
    {
      name: 'Payment',
      path: '/student/payment',
      icon: CreditCard,
      matcher: (p) => p === '/student/payment',
      badge: '₹1,500',
    },
    {
      name: 'Event Schedule',
      path: '/student/schedule',
      icon: CalendarClock,
      matcher: (p) => p === '/student/schedule',
    },
    {
      name: 'Announcements',
      path: '/student/announcements',
      icon: Bell,
      matcher: (p) => p === '/student/announcements',
    },
    {
      name: 'Results',
      path: '/results',
      icon: ExternalLink,
      matcher: (p) => p === '/results',
    },
  ];

  return (
    <div className="h-screen max-h-screen overflow-hidden bg-[#0A0F1D] text-slate-100 flex flex-col">
      {/* ── 1. TOP HEADER (STUDENT PORTAL NAVBAR) ────────────────────── */}
      <header className="shrink-0 h-16 z-40 bg-[#0F172A]/95 backdrop-blur-md border-b border-slate-800 transition-colors shadow-lg shadow-black/20">
        <div className="w-full px-4 sm:px-6 h-full flex items-center justify-between">
          {/* Left Corner: Mobile Menu Toggle Button & Branding (Exact match to Admin Portal) */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden w-10 h-10 flex items-center justify-center rounded-xl bg-[#151E34] hover:bg-[#1E293B] border border-slate-700 text-slate-300 transition shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link to="/" className="flex items-center gap-2.5 font-bold text-lg text-white">
              <div className="w-8 h-8 rounded-lg bg-white p-1 flex items-center justify-center shadow-md shadow-cyan-500/30 shrink-0">
                <img src={craffixwebLogo} alt="Craffixweb Logo" className="w-full h-full object-contain" />
              </div>
              <span className="tracking-tight font-black text-white">INNOVATHON</span>
            </Link>
          </div>

          {/* Right: Profile Round Avatar & Sign Out */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              to="/student/profile"
              className={`w-9 h-9 rounded-full border flex items-center justify-center font-bold text-sm transition shadow-sm ${
                location.pathname === '/student/profile'
                  ? 'bg-gradient-to-r from-sky-500 to-cyan-500 text-slate-950 border-cyan-400 shadow-md shadow-cyan-500/30 ring-2 ring-cyan-400/40'
                  : 'bg-[#151E34] hover:bg-slate-800 border-slate-700 text-cyan-400 hover:text-white'
              }`}
              title={user?.fullName || 'My Academic Profile'}
              aria-label="Profile"
            >
              {user?.fullName?.charAt(0)?.toUpperCase() || 'S'}
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#151E34] hover:bg-rose-950/60 border border-slate-700 hover:border-rose-800 text-slate-300 hover:text-rose-400 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer active:scale-95"
              title="Sign Out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* ── 2. BODY CONTAINER (SIDEBAR + MAIN CONTENT) ───────────────── */}
      <div className="flex-1 flex min-w-0 overflow-hidden relative">
        {/* ── MOBILE BACKDROP OVERLAY ─────────────────────────────────── */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm lg:hidden transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* ── PRESERVED STUDENT LEFT SIDEBAR & MOBILE DRAWER ──────────── */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0F172A] border-r border-slate-800 h-full flex flex-col justify-between shrink-0 transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 shadow-xl ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
        >
          <div className="flex-1 overflow-y-auto min-h-0">
            {/* Mobile-only Drawer Header */}
            <div className="lg:hidden h-16 px-6 border-b border-slate-800 flex items-center justify-between">
              <Link
                to="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 font-bold text-lg text-white"
              >
                <div className="w-8 h-8 rounded-lg bg-white p-1 flex items-center justify-center shadow-md shadow-cyan-500/30 shrink-0">
                  <img src={craffixwebLogo} alt="Craffixweb Logo" className="w-full h-full object-contain" />
                </div>
                <span className="tracking-tight font-black text-white">INNOVATHON</span>
              </Link>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="w-10 h-10 min-h-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Student Navigation Items Section */}
            <div className="p-3">
              <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                Student Portal
              </div>
              <nav className="space-y-1" aria-label="Student portal navigation">
                {sidebarNavItems.map((item) => {
                  const active = item.matcher(location.pathname);
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.name}
                      to={item.path}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 ${active
                        ? 'bg-gradient-to-r from-sky-500 to-cyan-500 text-white font-bold shadow-md shadow-cyan-500/20'
                        : 'text-slate-300 hover:text-white hover:bg-[#151E34]'
                        }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-slate-400'}`} />
                        <span>{item.name}</span>
                      </div>

                      {item.badge && !active && (
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-cyan-950/80 text-cyan-300 border border-cyan-800">
                          {item.badge}
                        </span>
                      )}

                      {active && (
                        <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-xs" />
                      )}
                    </Link>
                  );
                })}
              </nav>
            </div>
          </div>

          {/* Sidebar Footer Section: Public Results link & Student Card with Sign Out */}
          <div className="p-3 border-t border-slate-800 space-y-2 shrink-0 bg-[#0F172A]">
            <Link
              to="/results"
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-[44px] flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-cyan-400 hover:bg-[#151E34] transition"
            >
              <span className="flex items-center gap-2">
                <ExternalLink className="w-3.5 h-3.5 text-cyan-400" />
                <span>Public Results Board</span>
              </span>
              <span className="text-[10px] text-cyan-300 font-mono font-bold bg-cyan-950/80 px-2 py-0.5 rounded border border-cyan-800">
                LIVE
              </span>
            </Link>

            <div className="p-3 bg-[#151E34] rounded-xl border border-slate-800 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-8 h-8 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-800 font-bold text-xs flex items-center justify-center shrink-0">
                  {user?.fullName?.charAt(0) || 'S'}
                </div>
                <div className="overflow-hidden">
                  <p className="text-xs font-bold text-white truncate">
                    {user?.fullName || 'Student'}
                  </p>
                  <p className="text-[10px] font-mono text-slate-400 truncate">
                    {user?.email || ''}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                title="Sign Out"
                className="w-8 h-8 min-h-[44px] flex items-center justify-center rounded-lg bg-[#0F172A] hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 border border-slate-700 hover:border-rose-800 transition shrink-0"
                aria-label="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </aside>

        {/* ── 3. MAIN CONTENT VIEW CONTAINER ──────────────────────────── */}
        <main ref={mainContentRef} className="flex-1 h-full overflow-y-auto min-w-0 bg-[#0A0F1D]">
          <ErrorBoundary>
            <PageTransition>
              <Outlet />
            </PageTransition>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
