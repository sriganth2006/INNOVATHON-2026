/**
 * Footer.jsx — Comprehensive responsive footer for INNOVATHON 2026.
 * Theme: Taste 2.5 Dark Tech System (Deep Obsidian Ground, zero pure-white).
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { Layers, Mail, Phone, MapPin, ExternalLink } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { getApiUrl } from '../../services/api';
import craffixwebLogo from '../../pages/public/images/craffixweb_logo.png';

export default function Footer() {
  const { settings } = useSettings();
  const currentYear = new Date().getFullYear();

  const contactInfo = settings?.contactInfo || {};
  const organizer = settings?.organizer || 'Craffix Web Technologies';

  return (
    <footer className="bg-[#070B16] text-slate-400 border-t border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 lg:gap-8">
          {/* Column 1: Brand & Mission */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white p-1.5 flex items-center justify-center shadow-md shadow-cyan-500/20 shrink-0">
                <img src={craffixwebLogo} alt="Craffixweb Logo" className="w-full h-full object-contain" />
              </div>
              <span className="font-extrabold text-xl text-white tracking-tight">
                INNOVATHON <span className="text-cyan-400">2026</span>
              </span>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              {settings?.tagline || 'Innovate. Build. Transform.'} A premier hackathon bridging academia and industry to nurture breakthrough technological innovations.
            </p>
            <div className="pt-2 text-xs text-slate-500 border-t border-slate-800">
              Organized by <strong className="text-slate-300">{organizer}</strong>
            </div>
          </div>

          {/* Column 2: Portal Access */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4">
              Portal Access
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/apply" className="hover:text-cyan-400 transition">
                  Team Leader Registration
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-cyan-400 transition">
                  Participant &amp; Admin Sign In
                </Link>
              </li>
              <li>
                <a
                  href={getApiUrl('/settings/guidelines/download')}
                  className="inline-flex items-center gap-1.5 text-cyan-400 hover:text-cyan-300 font-semibold transition"
                >
                  <span>Download Guidelines PDF</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Contact Channels */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4">
              Institution &amp; Support
            </h4>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <span>
                  {contactInfo.address || 'Sri Ramakrishna Institute of Technology, Coimbatore'}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-cyan-400 shrink-0" />
                <a
                  href={`mailto:${contactInfo.email || 'support@craffixweb.com'}`}
                  className="hover:text-cyan-400 transition"
                >
                  {contactInfo.email || 'support@craffixweb.com'}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-cyan-400 shrink-0" />
                <a
                  href={`tel:${contactInfo.phone || '+91 98765 43210'}`}
                  className="hover:text-cyan-400 transition"
                >
                  {contactInfo.phone || '+91 98765 43210'}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
          <p>
            &copy; {currentYear} INNOVATHON 2026. Built by Craffix Web Technologies. All rights reserved.
          </p>
          <div className="flex items-center gap-6">
            <Link to="/login" className="hover:text-slate-400 transition">
              Portal Login
            </Link>
            <Link to="/apply" className="hover:text-slate-400 transition">
              Team Registration
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
