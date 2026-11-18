/**
 * PublicLayout.jsx — Unified layout container for all public portal views.
 */

import React from 'react';
import { Outlet } from 'react-router-dom';
import { SettingsProvider } from '../context/SettingsContext';
import Navbar from '../components/public/Navbar';
import Footer from '../components/public/Footer';

export default function PublicLayout() {
  return (
    <SettingsProvider>
      <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col selection:bg-indigo-600 selection:text-white">
        <Navbar />
        <main className="flex-1">
          <Outlet />
        </main>
        <Footer />
      </div>
    </SettingsProvider>
  );
}
