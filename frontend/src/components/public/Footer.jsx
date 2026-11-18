/**
 * Footer.jsx — Comprehensive responsive footer for INNOVATHON 2026.
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { Layers, Mail, Phone, MapPin, ExternalLink, Shield } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';

export default function Footer() {
  const { settings } = useSettings();
  const currentYear = new Date().getFullYear();

  const contactInfo = settings?.contactInfo || {};
  const organizer = settings?.organizer || 'CraffixWeb Technologies in association with SRIT CSE';

  return (
    <footer className="bg-slate-950 text-slate-400 border-t border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-8">
          {/* Column 1: Brand & Mission */}
          <div className="space-y-4">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-600/30">
                <Layers className="w-5 h-5" />
              </div>
              <span className="font-extrabold text-xl text-white tracking-tight">
                INNOVATHON <span className="text-indigo-500">2026</span>
              </span>
            </Link>
            <p className="text-sm text-slate-400 leading-relaxed">
              {settings?.tagline || 'Innovate. Build. Transform.'} An inter-college premier hackathon bridging academia and industry to nurture breakthrough technological innovations.
            </p>
            <div className="pt-2 text-xs text-slate-500 border-t border-slate-900">
              Joint Initiative by <strong className="text-slate-300">{organizer}</strong>
            </div>
          </div>

          {/* Column 2: Navigation Links */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4">
              Explore
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/" className="hover:text-indigo-400 transition">
                  Home Overview
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-indigo-400 transition">
                  About the Hackathon
                </Link>
              </li>
              <li>
                <Link to="/guidelines" className="hover:text-indigo-400 transition">
                  Guidelines & Rulebook
                </Link>
              </li>
              <li>
                <Link to="/faqs" className="hover:text-indigo-400 transition">
                  Frequently Asked Questions
                </Link>
              </li>
              <li>
                <Link to="/results" className="hover:text-indigo-400 transition">
                  Official Results
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-indigo-400 transition">
                  Contact & Support
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Portals & Access */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4">
              Participants & Portals
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/apply" className="hover:text-indigo-400 transition flex items-center gap-1.5">
                  <span>Student Registration</span>
                  <span className="text-[10px] bg-indigo-500/20 text-indigo-300 px-1.5 py-0.5 rounded font-bold">
                    Round 1 Free
                  </span>
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-indigo-400 transition">
                  Student & Mentor Login
                </Link>
              </li>
              <li>
                <a
                  href="/api/settings/guidelines/download"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-indigo-400 transition flex items-center gap-1"
                >
                  <span>Download Guidelines (PDF)</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </li>
              <li>
                <Link to="/health" className="hover:text-slate-300 transition text-xs text-slate-500 flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5" />
                  <span>Platform Status</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Support & Contact Snippet */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4">
              Direct Contact
            </h4>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-indigo-400 mt-0.5 shrink-0" />
                <span>{contactInfo.address || 'SRIT Campus, Anantapur, Andhra Pradesh, India'}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-indigo-400 shrink-0" />
                <a
                  href={`mailto:${contactInfo.email || 'support@innovathon2026.com'}`}
                  className="hover:text-white transition"
                >
                  {contactInfo.email || 'support@innovathon2026.com'}
                </a>
              </li>
              {contactInfo.phone && (
                <li className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-indigo-400 shrink-0" />
                  <a href={`tel:${contactInfo.phone}`} className="hover:text-white transition">
                    {contactInfo.phone}
                  </a>
                </li>
              )}
            </ul>
            {contactInfo.supportHours && (
              <div className="mt-4 p-3 bg-slate-900 rounded-xl border border-slate-800 text-xs text-slate-400">
                <div className="font-semibold text-slate-300">Desk Hours:</div>
                <div className="mt-0.5">{contactInfo.supportHours}</div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-8 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
          <p>
            &copy; {currentYear} INNOVATHON 2026. All rights reserved. Developed with CraffixWeb Technologies &amp; SRIT CSE.
          </p>
          <div className="flex items-center space-x-6">
            <Link to="/guidelines" className="hover:text-slate-400 transition">
              Terms &amp; Code of Conduct
            </Link>
            <Link to="/contact" className="hover:text-slate-400 transition">
              Help Center
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
