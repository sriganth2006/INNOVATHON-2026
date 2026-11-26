/**
 * DashboardLayout.jsx — Unified responsive dashboard layout for Admin, Mentor, and Student.
 */

import React, { useState, useEffect, useRef } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import PageTransition from '../components/common/PageTransition';
import craffixwebLogo from '../pages/public/images/craffixweb_logo.png';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  Award,
  User,
  LogOut,
  Menu,
  X,
  Shield,
  Layers,
  FileText,
  Settings,
  Mail,
} from 'lucide-react';

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const mainContentRef = useRef(null);

  useEffect(() => {
    if (mainContentRef.current) {
      mainContentRef.current.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, [location.pathname]);

  const role = user?.role || 'student';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = {
    admin: [
      { name: 'Overview', path: '/admin/overview', icon: LayoutDashboard },
      { name: 'Teams', path: '/admin/teams', icon: Shield },
      { name: 'Students', path: '/admin/students', icon: GraduationCap },
      { name: 'Rounds & Submissions', path: '/admin/submissions', icon: FileText },
      { name: 'Rounds & Payments', path: '/admin/rounds', icon: Layers },
      { name: 'Results & Emails', path: '/admin/results', icon: Award },
      { name: 'Contact Inquiries', path: '/admin/contact-messages', icon: Mail },
      { name: 'Settings & Guidelines', path: '/admin/settings', icon: Settings },
    ],
    student: [
      { name: 'My Dashboard', path: '/dashboard', icon: LayoutDashboard },
      { name: 'Public Results', path: '/results', icon: Award },
    ],
  };

  const currentNav = navItems[role] || navItems.student;

  const roleColors = {
    admin: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
    student: 'bg-sky-500/10 text-sky-400 border-sky-500/30',
  };

  return (
    <div className="h-screen max-h-screen overflow-hidden bg-[#0A0F1D] flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 h-full bg-[#0F172A] border-r border-slate-800 text-white flex flex-col justify-between shrink-0 transition-transform duration-200 ease-in-out shadow-xl ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand header */}
        <div className="h-16 shrink-0 flex items-center justify-between px-6 border-b border-slate-800">
          <Link to="/" className="flex items-center gap-2.5 font-bold text-lg text-white">
            <div className="w-8 h-8 rounded-lg bg-white p-1 flex items-center justify-center shadow-md shadow-cyan-500/30 shrink-0">
              <img src={craffixwebLogo} alt="Craffixweb Logo" className="w-full h-full object-contain" />
            </div>
            <span className="tracking-tight font-black text-white">INNOVATHON</span>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden w-11 h-11 flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            aria-label="Close sidebar menu"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* User Card */}
        <div className="p-4 mx-4 mt-4 shrink-0 rounded-2xl bg-[#151E34] border border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-r from-sky-500 to-cyan-500 text-slate-950 flex items-center justify-center font-bold text-base shadow-sm">
              {user?.fullName?.charAt(0) || 'A'}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-semibold truncate text-white">{user?.fullName || 'Administrator'}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider border ${roleColors[role] || 'bg-slate-800 text-slate-300 border-slate-700'}`}>
                  {role}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto min-h-0" aria-label="Admin navigation">
          {currentNav.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={`min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-gradient-to-r from-sky-500 to-cyan-500 text-slate-950 shadow-md shadow-cyan-500/25 font-bold'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'text-slate-950' : 'text-slate-400'}`} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>

        {/* Footer actions */}
        <div className="p-4 border-t border-slate-800 shrink-0 bg-[#0F172A]">
          <button
            onClick={handleLogout}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 transition-colors border border-rose-500/30"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Topbar */}
        <header className="h-16 shrink-0 bg-[#0F172A]/95 backdrop-blur-md border-b border-slate-800 px-4 sm:px-6 flex items-center justify-between z-30 text-white">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden w-11 h-11 flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
              aria-label="Open sidebar navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-bold text-white capitalize">
              {role} Portal
            </h1>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-white">{user?.fullName}</p>
              <p className="text-xs text-slate-400">{user?.email}</p>
            </div>
            <div className="w-9 h-9 rounded-full bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 font-semibold text-sm">
              {user?.fullName?.charAt(0) || 'A'}
            </div>
          </div>
        </header>

        {/* Outlet Content */}
        <main ref={mainContentRef} className="flex-1 h-full overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl w-full mx-auto">
            <PageTransition>
              <Outlet />
            </PageTransition>
          </div>
        </main>
      </div>
    </div>
  );
}
