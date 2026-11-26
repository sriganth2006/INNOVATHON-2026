/**
 * Navbar.jsx — Main responsive public navigation bar for INNOVATHON 2026.
 * Theme: Taste 2.5 Dark Tech System (Midnight Navy & Electric Cyan, zero pure-white).
 */

import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Layers, Menu, LogIn, LayoutDashboard, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import MobileDrawer from './MobileDrawer';
import craffixwebLogo from '../../pages/public/images/craffixweb_logo.png';

const NAV_LINKS = [
  { name: 'Home', path: '/' },
  { name: 'About', path: '/about' },
  { name: 'Guidelines', path: '/guidelines' },
  { name: 'FAQs', path: '/faqs' },
  { name: 'Results', path: '/results' },
  { name: 'Contact', path: '/contact' },
];

export default function Navbar() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();

  const getDashboardPath = () => {
    if (!user) return '/dashboard';
    if (user.role === 'admin') return '/admin/overview';
    return '/dashboard';
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#0A0F1D]/90 backdrop-blur-md border-b border-slate-800 transition-colors shadow-lg shadow-black/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          {/* Logo & Identity */}
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-white p-1.5 flex items-center justify-center shadow-md shadow-cyan-500/20 group-hover:scale-105 transition-transform duration-200 shrink-0">
              <img src={craffixwebLogo} alt="Craffixweb Logo" className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="font-extrabold text-xl text-white tracking-tight leading-none group-hover:text-cyan-400 transition-colors">
                INNOVATHON <span className="text-cyan-400">2026</span>
              </div>
              <div className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase mt-1">
                Craffix Web Technologies
              </div>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center space-x-1" aria-label="Main Navigation">
            {NAV_LINKS.map((link) => {
              const isActive = location.pathname === link.path;
              return (
                <Link
                  key={link.name}
                  to={link.path}
                  className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition-all duration-150 ${
                    isActive
                      ? 'text-cyan-400 bg-cyan-950/50 font-bold border border-cyan-800/80 shadow-xs'
                      : 'text-slate-300 hover:text-cyan-400 hover:bg-slate-800/50'
                  }`}
                >
                  {link.name}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Right Actions */}
          <div className="hidden lg:flex items-center gap-3">
            {isAuthenticated ? (
              <Link
                to={getDashboardPath()}
                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-600 hover:to-cyan-600 text-white rounded-xl text-sm font-bold shadow-md shadow-cyan-500/20 transition-all duration-150 hover:shadow-lg"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Dashboard</span>
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="flex items-center gap-1.5 px-3.5 py-2 text-slate-300 hover:text-cyan-400 text-sm font-semibold rounded-xl hover:bg-slate-800/50 transition"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Login</span>
                </Link>
                <Link
                  to="/apply"
                  className="flex items-center gap-1.5 px-5 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-600 hover:to-cyan-600 text-white rounded-xl text-sm font-bold shadow-md shadow-cyan-500/20 transition-all duration-150 hover:shadow-lg"
                >
                  <span>Apply Now</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>

          {/* Mobile Hamburger Toggle */}
          <div className="flex lg:hidden items-center gap-2">
            <button
              onClick={() => setDrawerOpen(true)}
              className="p-2.5 text-slate-300 hover:text-white rounded-xl hover:bg-slate-800 border border-slate-700/80 transition"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      <MobileDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        navLinks={NAV_LINKS}
        isAuthenticated={isAuthenticated}
        user={user}
        getDashboardPath={getDashboardPath}
      />
    </>
  );
}
