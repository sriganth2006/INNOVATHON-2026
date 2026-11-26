/**
 * MobileDrawer.jsx — Accessible responsive mobile navigation drawer (<1024px).
 * Theme: Taste 2.5 Dark Tech System (Midnight Navy & Dark Slate, zero pure-white).
 */

import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { X, LogIn, LayoutDashboard, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import craffixwebLogo from '../../pages/public/images/craffixweb_logo.png';

export default function MobileDrawer({ isOpen, onClose, navLinks }) {
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Mobile Navigation"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <div className="fixed inset-y-0 right-0 w-full max-w-xs bg-[#0F172A] border-l border-slate-800 shadow-2xl p-6 flex flex-col justify-between overflow-y-auto">
        <div>
          {/* Header */}
          <div className="flex items-center justify-between pb-6 border-b border-slate-800">
            <Link
              to="/"
              onClick={onClose}
              className="flex items-center gap-2.5 font-bold text-white"
            >
              <div className="w-8 h-8 rounded-xl bg-white p-1 flex items-center justify-center shadow-md shadow-cyan-500/20 shrink-0">
                <img src={craffixwebLogo} alt="Craffixweb Logo" className="w-full h-full object-contain" />
              </div>
              <div>
                <div className="leading-tight font-extrabold text-sm">
                  INNOVATHON <span className="text-cyan-400">2026</span>
                </div>
                <div className="text-[9px] font-semibold tracking-wider uppercase text-slate-400">
                  CRAFFIX WEB TECHNOLOGIES
                </div>
              </div>
            </Link>

            <button
              onClick={onClose}
              className="w-10 h-10 min-h-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Links */}
          <nav className="py-6 space-y-1">
            {navLinks.map((link) => {
              const isActive = location.pathname === link.path;
              return (
                <Link
                  key={link.name}
                  to={link.path}
                  onClick={onClose}
                  className={`min-h-[44px] flex items-center px-4 py-2.5 rounded-xl text-sm font-semibold transition ${
                    isActive
                      ? 'text-cyan-400 bg-cyan-950/40 font-bold border border-cyan-800/60'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                  }`}
                >
                  {link.name}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Footer Actions */}
        <div className="pt-6 border-t border-slate-800 space-y-3">
          {isAuthenticated ? (
            <Link
              to={user?.role === 'admin' ? '/admin/overview' : '/dashboard'}
              onClick={onClose}
              className="min-h-[44px] w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 text-white rounded-xl text-sm font-bold shadow-md shadow-cyan-500/20"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Portal Dashboard</span>
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                onClick={onClose}
                className="min-h-[44px] w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1E293B] hover:bg-[#334155] text-slate-200 border border-slate-700 rounded-xl text-sm font-semibold"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In</span>
              </Link>
              <Link
                to="/apply"
                onClick={onClose}
                className="min-h-[44px] w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 text-white rounded-xl text-sm font-bold shadow-md shadow-cyan-500/20"
              >
                <span>Register Your Team</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
