/**
 * ContactPage.jsx — Public Contact Us page with organizer directory & validated message form.
 */

import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import {
  Mail,
  Phone,
  MapPin,
  Clock,
  Send,
  CheckCircle2,
  AlertCircle,
  UserCheck,
  Building,
} from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import settingsService from '../../services/settingsService';

export default function ContactPage() {
  const { settings, loading } = useSettings();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  if (loading && !settings) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const contactInfo = settings?.contactInfo || {};
  const organizers = contactInfo.organizers || [];
  const mapEmbedUrl = contactInfo.mapEmbedUrl;

  const validate = () => {
    const errors = {};
    if (!formData.name.trim() || formData.name.trim().length < 2) {
      errors.name = 'Name must be at least 2 characters.';
    }
    if (!formData.email.trim() || !/^\S+@\S+\.\S+$/.test(formData.email.trim())) {
      errors.email = 'Please provide a valid email address.';
    }
    if (!formData.subject.trim() || formData.subject.trim().length < 3) {
      errors.subject = 'Subject must be at least 3 characters.';
    }
    if (!formData.message.trim() || formData.message.trim().length < 10) {
      errors.message = 'Message must be at least 10 characters.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      const res = await settingsService.submitContact(formData);
      if (res.success) {
        setSubmitted(true);
        toast.success(res.message || 'Message submitted successfully!');
        setFormData({ name: '', email: '', subject: '', message: '' });
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to submit contact message. Please try again.';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-16">
      {/* ── Page Header ──────────────────────────────────────────────────────── */}
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20">
          Get in Touch
        </span>
        <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
          Contact the Organizing Committee
        </h1>
        <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
          Have queries regarding registration, guidelines, technical tracks, or logistics? We are here to help.
        </p>
      </div>

      {/* ── Two Column Grid: Directory & Contact Form ────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left Column: Contact Details & Organizers Directory (5 Cols) */}
        <div className="lg:col-span-5 space-y-8">
          {/* General Information Card */}
          <div className="bg-slate-800/40 border border-slate-800 rounded-2xl p-6 sm:p-7 space-y-5">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Building className="w-5 h-5 text-indigo-400" />
              <span>Event Secretariat</span>
            </h2>

            <div className="space-y-4 text-sm text-slate-300">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-white">Campus Location</div>
                  <div className="text-slate-400 text-xs mt-0.5 leading-relaxed">
                    {contactInfo.address || 'Sri Ramakrishna Institute of Technology, Vattamalaipalayam, NGGO Colony Post, Coimbatore, Tamil Nadu - 641022'}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-white">Official Email</div>
                  <a
                    href={`mailto:${contactInfo.email || 'support@innovathon2026.com'}`}
                    className="text-indigo-400 text-xs hover:underline mt-0.5 block"
                  >
                    {contactInfo.email || 'support@innovathon2026.com'}
                  </a>
                </div>
              </div>

              {contactInfo.phone && (
                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">Phone Support</div>
                    <a
                      href={`tel:${contactInfo.phone}`}
                      className="text-slate-400 text-xs hover:text-white mt-0.5 block"
                    >
                      {contactInfo.phone}
                    </a>
                  </div>
                </div>
              )}

              {contactInfo.supportHours && (
                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">Desk Support Hours</div>
                    <div className="text-slate-400 text-xs mt-0.5">
                      {contactInfo.supportHours}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Organizing Committee Personnel */}
          {organizers.length > 0 && (
            <div className="bg-slate-800/40 border border-slate-800 rounded-2xl p-6 sm:p-7 space-y-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-indigo-400" />
                <span>Coordinators Directory</span>
              </h2>

              <div className="space-y-3.5">
                {organizers.map((org, idx) => (
                  <div
                    key={org._id || idx}
                    className="p-3.5 bg-slate-900/80 border border-slate-800 rounded-xl space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white text-sm">{org.name}</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 bg-indigo-500/10 text-indigo-300 rounded border border-indigo-500/20">
                        {org.role}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 pt-1">
                      {org.email && (
                        <a href={`mailto:${org.email}`} className="hover:text-indigo-400 flex items-center gap-1">
                          <Mail className="w-3.5 h-3.5" />
                          <span>{org.email}</span>
                        </a>
                      )}
                      {org.phone && (
                        <a href={`tel:${org.phone}`} className="hover:text-indigo-400 flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5" />
                          <span>{org.phone}</span>
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Google Maps Embed (if provided) */}
          {mapEmbedUrl && (
            <div className="bg-slate-800/40 border border-slate-800 rounded-2xl p-3 overflow-hidden shadow-sm">
              <iframe
                title="Sri Ramakrishna Institute of Technology Venue Map"
                src={mapEmbedUrl}
                width="100%"
                height="220"
                style={{ border: 0, borderRadius: '12px' }}
                allowFullScreen=""
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          )}
        </div>

        {/* Right Column: Contact Message Form (7 Cols) */}
        <div className="lg:col-span-7">
          <div className="bg-slate-800/40 border border-slate-800 rounded-2xl p-6 sm:p-10 shadow-xl relative overflow-hidden">
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight mb-2">
              Send an Inquiry
            </h2>
            <p className="text-sm text-slate-400 mb-8">
              Fill out the form below and our organizing team will review and respond promptly.
            </p>

            {submitted ? (
              <div className="py-12 px-6 text-center space-y-4 bg-indigo-600/10 border border-indigo-500/30 rounded-2xl">
                <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
                <h3 className="text-xl font-bold text-white">Thank you for reaching out!</h3>
                <p className="text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
                  Your message has been safely logged in our system. A coordinator will review your query and reply via email.
                </p>
                <button
                  onClick={() => setSubmitted(false)}
                  className="mt-4 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                {/* Name */}
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                    Full Name <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    placeholder="e.g. John Doe"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className={`w-full px-4 py-3 bg-slate-900 border rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none transition ${
                      fieldErrors.name
                        ? 'border-rose-500 focus:ring-1 focus:ring-rose-500'
                        : 'border-slate-700 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500'
                    }`}
                  />
                  {fieldErrors.name && (
                    <p className="mt-1 text-xs text-rose-400 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>{fieldErrors.name}</span>
                    </p>
                  )}
                </div>

                {/* Email */}
                <div>
                  <label htmlFor="contact-email" className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                    Email Address <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    placeholder="e.g. participant@college.edu"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className={`w-full px-4 py-3 bg-slate-900 border rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none transition ${
                      fieldErrors.email
                        ? 'border-rose-500 focus:ring-1 focus:ring-rose-500'
                        : 'border-slate-700 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500'
                    }`}
                  />
                  {fieldErrors.email && (
                    <p className="mt-1 text-xs text-rose-400 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>{fieldErrors.email}</span>
                    </p>
                  )}
                </div>

                {/* Subject */}
                <div>
                  <label htmlFor="contact-subject" className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                    Subject Line <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    placeholder="e.g. Query regarding Round 1 concept submission"
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    className={`w-full px-4 py-3 bg-slate-900 border rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none transition ${
                      fieldErrors.subject
                        ? 'border-rose-500 focus:ring-1 focus:ring-rose-500'
                        : 'border-slate-700 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500'
                    }`}
                  />
                  {fieldErrors.subject && (
                    <p className="mt-1 text-xs text-rose-400 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>{fieldErrors.subject}</span>
                    </p>
                  )}
                </div>

                {/* Message */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="contact-message" className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                      Message Body <span className="text-rose-400">*</span>
                    </label>
                    <span className="text-[11px] text-slate-500">
                      {formData.message.length}/2000 chars
                    </span>
                  </div>
                  <textarea
                    id="contact-message"
                    rows={5}
                    placeholder="Describe your query or assistance request in detail..."
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    maxLength={2000}
                    className={`w-full px-4 py-3 bg-slate-900 border rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none transition ${
                      fieldErrors.message
                        ? 'border-rose-500 focus:ring-1 focus:ring-rose-500'
                        : 'border-slate-700 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500'
                    }`}
                  />
                  {fieldErrors.message && (
                    <p className="mt-1 text-xs text-rose-400 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>{fieldErrors.message}</span>
                    </p>
                  )}
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 px-6 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-600/50 text-white rounded-xl font-bold text-sm shadow-lg shadow-indigo-600/30 transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  {submitting ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Submit Inquiry</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
