/**
 * MobileDrawer.jsx — Accessible responsive mobile navigation drawer (<1024px).
 */

import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { X, Layers, LogIn, LayoutDashboard, LogOut, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function MobileDrawer({ isOpen, onClose, navLinks }) {
  const location = useLocation();
  const { user, isAuthenticated, logout } = useAuth();

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Lock body scroll when drawer is open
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
        className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <div className="fixed inset-y-0 right-0 w-full max-w-xs bg-slate-900 border-l border-slate-800 shadow-2xl p-6 flex flex-col justify-between overflow-y-auto">
        <div>
          {/* Header */}
          <div className="flex items-center justify-between pb-6 border-b border-slate-800">
            <Link
              to="/"
              onClick={onClose}
              className="flex items-center gap-2.5 font-bold text-lg text-white"
            >
              <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-600/30">
                <Layers className="w-5 h-5" />
              </div>
              <span className="tracking-tight">INNOVATHON</span>
            </Link>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
              aria-label="Close navigation menu"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Nav Links */}
          <nav className="mt-6 flex flex-col space-y-1">
            {navLinks.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.name}
                  to={item.path}
                  onClick={onClose}
                  className={`flex items-center justify-between px-4 py-3 rounded-xl text-base font-semibold transition min-h-[48px] ${
                    isActive
                      ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/30'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <span>{item.name}</span>
                  {isActive && <div className="w-1.5 h-1.5 rounded-full bg-indigo-400" />}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Footer Actions */}
        <div className="pt-6 border-t border-slate-800 mt-6 space-y-3">
          {isAuthenticated ? (
            <>
              <div className="px-4 py-2 bg-slate-800/60 rounded-xl text-xs text-slate-400 border border-slate-700/50">
                Logged in as <strong className="text-white">{user?.name || user?.email}</strong> (
                <span className="capitalize text-indigo-400">{user?.role}</span>)
              </div>
              <Link
                to={user?.role === 'admin' ? '/admin/overview' : user?.role === 'mentor' ? '/mentor/dashboard' : '/dashboard'}
                onClick={onClose}
                className="flex items-center justify-center gap-2 w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold shadow-lg shadow-indigo-600/30 transition min-h-[44px]"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Go to Dashboard</span>
              </Link>
              <button
                onClick={() => {
                  logout();
                  onClose();
                }}
                className="flex items-center justify-center gap-2 w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-semibold transition min-h-[44px]"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <>
              <Link
                to="/apply"
                onClick={onClose}
                className="flex items-center justify-center gap-2 w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold shadow-lg shadow-indigo-600/30 transition min-h-[44px]"
              >
                <span>Register Your Team</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/login"
                onClick={onClose}
                className="flex items-center justify-center gap-2 w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl font-semibold border border-slate-700 transition min-h-[44px]"
              >
                <LogIn className="w-4 h-4" />
                <span>Portal Login</span>
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
