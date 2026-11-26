/**
 * PublicLayout.jsx — Unified layout container for all public portal views.
 * Theme: Taste 2.5 Dark Tech System (Midnight Navy & Dark Slate with zero pure-white).
 */

import React from 'react';
import { Outlet } from 'react-router-dom';
import { SettingsProvider } from '../context/SettingsContext';
import Footer from '../components/public/Footer';
import PageTransition from '../components/common/PageTransition';

export default function PublicLayout() {
  return (
    <SettingsProvider>
      <div className="min-h-screen bg-[#0A0F1D] text-slate-100 flex flex-col selection:bg-cyan-500 selection:text-slate-900">
        <main className="flex-1">
          <PageTransition>
            <Outlet />
          </PageTransition>
        </main>
        <Footer />
      </div>
    </SettingsProvider>
  );
}
