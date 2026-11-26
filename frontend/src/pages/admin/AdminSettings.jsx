/**
 * AdminSettings.jsx — Comprehensive Admin configuration center for INNOVATHON 2026:
 * - Tab 1: Guidelines PDF & Reports (Preserved Phase 8)
 * - Tab 2: Submission Instructions & Payment Rules (Preserved Phase 8)
 * - Tab 3: Event Identity & About (Editable aboutText, objectives, organizer details)
 * - Tab 4: Countdown & Schedule (Independent countdownTarget)
 * - Tab 5: Guidelines & FAQs Manager (Interactive CRUD and Up/Down reordering)
 * - Tab 6: Domains & Contact Information (4 domains, contactInfo, support hours, organizers)
 */

import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import {
  FileText,
  Upload,
  Download,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Save,
  BarChart3,
  Calendar,
  DollarSign,
  ShieldAlert,
  Layers,
  Clock,
  HelpCircle,
  Phone,
  ArrowUp,
  ArrowDown,
  Edit2,
  X,
  Target,
} from 'lucide-react';
import settingsService from '../../services/settingsService';
import { downloadSummaryReport } from '../../services/exportService';

const toDatetimeLocal = (dVal, fallback = '') => {
  if (!dVal) return fallback;
  const dt = new Date(dVal);
  if (isNaN(dt.getTime())) return fallback;
  const pad = (n) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
};

const toDateInput = (dVal, fallback = '') => {
  if (!dVal) return fallback;
  const dt = new Date(dVal);
  if (isNaN(dt.getTime())) return fallback;
  const pad = (n) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
};

export default function AdminSettings() {
  const [activeTab, setActiveTab] = useState('pdf_reports');
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState(null);

  // ── Preserved Phase 8 State ────────────────────────────────────────────────
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [revertingPdf, setRevertingPdf] = useState(false);
  const [savingRules, setSavingRules] = useState(false);
  const [generatingReport, setGeneratingReport] = useState(null);

  const [instructions, setInstructions] = useState({
    round1: '',
    round2: '',
    round3: '',
  });
  const [paymentRules, setPaymentRules] = useState([]);
  const [newRule, setNewRule] = useState('');

  // ── Phase 9 Identity & About State ─────────────────────────────────────────
  const [identityForm, setIdentityForm] = useState({
    eventName: '',
    tagline: '',
    organizer: '',
    aboutText: '',
  });
  const [objectives, setObjectives] = useState([]);
  const [newObjective, setNewObjective] = useState({ title: '', description: '', icon: 'Target' });
  const [organizerDetails, setOrganizerDetails] = useState({
    collegeName: '',
    department: '',
    partnerCompany: '',
    collaborationSummary: '',
  });
  const [savingIdentity, setSavingIdentity] = useState(false);

  // ── Event Schedule State (Single Source of Truth) ───────────────────────────
  const [scheduleForm, setScheduleForm] = useState({
    round1StartDate: '2026-12-01T09:00',
    round1EndDate: '2026-12-09T18:00',
    round1Description: 'Online Abstract & Concept Paper Submission',
    round2StartDate: '2026-12-10T09:00',
    round2EndDate: '2026-12-16T18:00',
    round2Description: 'Online Prototype & Architecture Review (Shortlisted Teams)',
    round3Day1Date: '2026-12-21',
    round3Day2Date: '2026-12-22',
    round3ReportingTime: '08:30 AM IST',
    round3Description: '24-Hour On-Campus Grand Finale Hackathon',
    round3ReportingInfo: 'Reporting Time: 08:30 AM IST. Sri Ramakrishna Institute of Technology, Coimbatore.',
  });
  const [savingSchedule, setSavingSchedule] = useState(false);

  // ── Phase 9 Countdown State ────────────────────────────────────────────────
  const [countdownForm, setCountdownForm] = useState({
    title: '',
    targetDate: '',
    isEnabled: true,
    fallbackMessage: '',
  });
  const [savingCountdown, setSavingCountdown] = useState(false);

  // ── Phase 9 Guidelines State ───────────────────────────────────────────────
  const [guidelinesList, setGuidelinesList] = useState([]);
  const [newGuideline, setNewGuideline] = useState({
    title: '',
    category: 'General',
    content: '',
    isPublished: true,
  });
  const [savingGuidelines, setSavingGuidelines] = useState(false);

  // ── Phase 9 FAQs State ─────────────────────────────────────────────────────
  const [faqsList, setFaqsList] = useState([]);
  const [newFaq, setNewFaq] = useState({
    question: '',
    category: 'General',
    answer: '',
    isPublished: true,
  });
  const [savingFaqs, setSavingFaqs] = useState(false);

  // ── Phase 9 Domains & Contact State ────────────────────────────────────────
  const [domainsList, setDomainsList] = useState([]);
  const [contactForm, setContactForm] = useState({
    companyName: '',
    address: '',
    email: '',
    phone: '',
    supportHours: '',
    mapEmbedUrl: '',
  });
  const [organizersList, setOrganizersList] = useState([]);
  const [newOrganizer, setNewOrganizer] = useState({
    name: '',
    role: '',
    email: '',
    phone: '',
  });
  const [savingContact, setSavingContact] = useState(false);

  // ── Data Fetching ──────────────────────────────────────────────────────────
  const fetchSettings = async () => {
    setLoading(true);
    try {
      // Use getAdminSettings to fetch complete document with unpublished items
      const res = await settingsService.getAdminSettings();
      if (res.success && res.data) {
        const d = res.data;
        setSettings(d);

        // Populate Phase 8 Preserved state
        if (d.submissionInstructions) {
          setInstructions({
            round1: d.submissionInstructions.round1 || '',
            round2: d.submissionInstructions.round2 || '',
            round3: d.submissionInstructions.round3 || '',
          });
        }
        if (Array.isArray(d.paymentRules)) {
          setPaymentRules(d.paymentRules);
        }

        // Populate Phase 9 Identity & About
        setIdentityForm({
          eventName: d.eventName || '',
          tagline: d.tagline || '',
          organizer: d.organizer || '',
          aboutText: d.aboutText || '',
        });
        setObjectives(Array.isArray(d.aboutObjectives) ? d.aboutObjectives : []);
        setOrganizerDetails(
          d.organizerDetails || {
            collegeName: '',
            department: '',
            partnerCompany: '',
            collaborationSummary: '',
          }
        );

        // Populate Event Schedule
        const es = d.eventSchedule || {};
        setScheduleForm({
          round1StartDate: toDatetimeLocal(es.round1StartDate, '2026-12-01T09:00'),
          round1EndDate: toDatetimeLocal(es.round1EndDate || es.round1Date, '2026-12-09T18:00'),
          round1Description: es.round1Description || 'Online Abstract & Concept Paper Submission',
          round2StartDate: toDatetimeLocal(es.round2StartDate, '2026-12-10T09:00'),
          round2EndDate: toDatetimeLocal(es.round2EndDate || es.round2Date, '2026-12-16T18:00'),
          round2Description: es.round2Description || 'Online Prototype & Architecture Review (Shortlisted Teams)',
          round3Day1Date: toDateInput(es.round3Day1Date, '2026-12-21'),
          round3Day2Date: toDateInput(es.round3Day2Date, '2026-12-22'),
          round3ReportingTime: es.round3ReportingTime || '08:30 AM IST',
          round3Description: es.round3Description || '24-Hour On-Campus Grand Finale Hackathon',
          round3ReportingInfo:
            es.round3ReportingInfo ||
            'Reporting Time: 08:30 AM IST. Sri Ramakrishna Institute of Technology, Coimbatore.',
        });

        // Populate Phase 9 Countdown (Using toDatetimeLocal to preserve local time without UTC distortion)
        const cd = d.countdownTarget || {};
        setCountdownForm({
          title: cd.title || 'Hackathon Grand Launch',
          targetDate: toDatetimeLocal(cd.targetDate, ''),
          isEnabled: cd.isEnabled !== false,
          fallbackMessage: cd.fallbackMessage || 'Registrations Open',
        });

        // Populate Phase 9 Guidelines & FAQs
        setGuidelinesList(Array.isArray(d.guidelines) ? d.guidelines : []);
        setFaqsList(Array.isArray(d.faqs) ? d.faqs : []);

        // Populate Phase 9 Domains & Contact
        setDomainsList(Array.isArray(d.domains) ? d.domains : []);
        const ci = d.contactInfo || {};
        setContactForm({
          companyName: ci.companyName || '',
          address: ci.address || '',
          email: ci.email || '',
          phone: ci.phone || '',
          supportHours: ci.supportHours || '',
          mapEmbedUrl: ci.mapEmbedUrl || '',
        });
        setOrganizersList(Array.isArray(ci.organizers) ? ci.organizers : []);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load hackathon settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  // ── Preserved Phase 8 Handlers ─────────────────────────────────────────────
  const handlePdfUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      toast.error('Only PDF documents (.pdf) are allowed.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File size exceeds the 10 MB limit.');
      return;
    }

    const formData = new FormData();
    formData.append('guidelinesPdf', file);

    setUploadingPdf(true);
    try {
      const res = await settingsService.uploadGuidelinesPdf(formData);
      if (res.success) {
        toast.success('Guidelines PDF uploaded and activated successfully!');
        fetchSettings();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to upload guidelines PDF.');
    } finally {
      setUploadingPdf(false);
      e.target.value = '';
    }
  };

  const handleRevertPdf = async () => {
    if (
      !window.confirm(
        'Are you sure you want to remove the custom guidelines PDF and revert to the dynamic auto-generated guidelines?'
      )
    ) {
      return;
    }

    setRevertingPdf(true);
    try {
      const res = await settingsService.deleteCustomGuidelinesPdf();
      if (res.success) {
        toast.success('Reverted to dynamic auto-generated guidelines.');
        fetchSettings();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to revert guidelines PDF.');
    } finally {
      setRevertingPdf(false);
    }
  };

  const handleSaveRules = async () => {
    setSavingRules(true);
    try {
      const res = await settingsService.updateGuidelinesRules({
        submissionInstructions: instructions,
        paymentRules,
      });
      if (res.success) {
        toast.success('Guidelines rules and instructions saved successfully.');
        fetchSettings();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save rules.');
    } finally {
      setSavingRules(false);
    }
  };

  const handleAddRule = () => {
    if (!newRule.trim()) return;
    setPaymentRules([...paymentRules, newRule.trim()]);
    setNewRule('');
  };

  const handleRemoveRule = (index) => {
    setPaymentRules(paymentRules.filter((_, i) => i !== index));
  };

  const handleDownloadReport = async (reportType) => {
    setGeneratingReport(reportType);
    try {
      await downloadSummaryReport(reportType);
      toast.success('Report downloaded successfully.');
    } catch (err) {
      toast.error(err.message || 'Failed to generate report.');
    } finally {
      setGeneratingReport(null);
    }
  };

  // ── Phase 9 Handlers: Identity & About ─────────────────────────────────────
  const handleSaveIdentity = async () => {
    setSavingIdentity(true);
    try {
      const res = await settingsService.updateSettingsContent({
        eventName: identityForm.eventName,
        tagline: identityForm.tagline,
        organizer: identityForm.organizer,
        aboutText: identityForm.aboutText,
        aboutObjectives: objectives,
        organizerDetails,
      });
      if (res.success) {
        toast.success('Event identity and About details updated successfully!');
        fetchSettings();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update identity.');
    } finally {
      setSavingIdentity(false);
    }
  };

  const handleAddObjective = () => {
    if (!newObjective.title.trim() || !newObjective.description.trim()) {
      toast.error('Title and description are required for an objective.');
      return;
    }
    setObjectives([
      ...objectives,
      {
        title: newObjective.title.trim(),
        description: newObjective.description.trim(),
        icon: newObjective.icon || 'Target',
        order: objectives.length,
      },
    ]);
    setNewObjective({ title: '', description: '', icon: 'Target' });
  };

  const handleRemoveObjective = (index) => {
    setObjectives(objectives.filter((_, i) => i !== index));
  };

  // ── Event Schedule Handlers (Single Source of Truth) ────────────────────────
  const handleSaveSchedule = async () => {
    // Validate Round 1 End > Start
    if (scheduleForm.round1StartDate && scheduleForm.round1EndDate) {
      if (new Date(scheduleForm.round1EndDate).getTime() <= new Date(scheduleForm.round1StartDate).getTime()) {
        toast.error('Round 1 Submission End Date & Time must be later than Start Date & Time.');
        return;
      }
    }

    // Validate Round 2 End > Start
    if (scheduleForm.round2StartDate && scheduleForm.round2EndDate) {
      if (new Date(scheduleForm.round2EndDate).getTime() <= new Date(scheduleForm.round2StartDate).getTime()) {
        toast.error('Round 2 Submission End Date & Time must be later than Start Date & Time.');
        return;
      }
    }

    // Validate Round 3 Day 2 >= Day 1
    if (scheduleForm.round3Day1Date && scheduleForm.round3Day2Date) {
      if (new Date(scheduleForm.round3Day2Date).getTime() < new Date(scheduleForm.round3Day1Date).getTime()) {
        toast.error('Round 3 Day 2 Event Date must be on or after Day 1 Event Date.');
        return;
      }
    }

    setSavingSchedule(true);
    try {
      const res = await settingsService.updateEventSchedule({
        ...scheduleForm,
        // Mirror aliases for backward-compatibility
        round1Date: scheduleForm.round1EndDate,
        round2Date: scheduleForm.round2EndDate,
      });
      if (res.success) {
        toast.success(res.message || 'Event schedule updated successfully!');
        fetchSettings();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update event schedule');
    } finally {
      setSavingSchedule(false);
    }
  };

  // ── Phase 9 Handlers: Countdown Timer ──────────────────────────────────────
  const handleSaveCountdown = async () => {
    setSavingCountdown(true);
    try {
      const res = await settingsService.updateCountdownTarget({
        title: countdownForm.title,
        targetDate: countdownForm.targetDate ? new Date(countdownForm.targetDate) : null,
        isEnabled: countdownForm.isEnabled,
        fallbackMessage: countdownForm.fallbackMessage,
      });
      if (res.success) {
        toast.success('Countdown target updated successfully.');
        fetchSettings();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update countdown.');
    } finally {
      setSavingCountdown(false);
    }
  };

  // ── Phase 9 Handlers: Guidelines Manager ───────────────────────────────────
  const moveGuideline = (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= guidelinesList.length) return;
    const updated = [...guidelinesList];
    const temp = updated[index];
    updated[index] = updated[targetIdx];
    updated[targetIdx] = temp;
    // Normalize order
    setGuidelinesList(updated.map((g, idx) => ({ ...g, order: idx })));
  };

  const handleAddGuideline = () => {
    if (!newGuideline.title.trim() || !newGuideline.content.trim()) {
      toast.error('Guideline title and content are required.');
      return;
    }
    setGuidelinesList([
      ...guidelinesList,
      {
        title: newGuideline.title.trim(),
        category: newGuideline.category,
        content: newGuideline.content.trim(),
        order: guidelinesList.length,
        isPublished: true,
      },
    ]);
    setNewGuideline({ title: '', category: 'General', content: '', isPublished: true });
  };

  const handleRemoveGuideline = (index) => {
    setGuidelinesList(
      guidelinesList.filter((_, i) => i !== index).map((g, idx) => ({ ...g, order: idx }))
    );
  };

  const handleSaveGuidelines = async () => {
    setSavingGuidelines(true);
    try {
      const res = await settingsService.updateGuidelinesItems(guidelinesList);
      if (res.success) {
        toast.success('Guidelines list updated successfully.');
        fetchSettings();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update guidelines.');
    } finally {
      setSavingGuidelines(false);
    }
  };

  // ── Phase 9 Handlers: FAQs Manager ─────────────────────────────────────────
  const moveFaq = (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= faqsList.length) return;
    const updated = [...faqsList];
    const temp = updated[index];
    updated[index] = updated[targetIdx];
    updated[targetIdx] = temp;
    setFaqsList(updated.map((f, idx) => ({ ...f, order: idx })));
  };

  const handleAddFaq = () => {
    if (!newFaq.question.trim() || !newFaq.answer.trim()) {
      toast.error('FAQ question and answer are required.');
      return;
    }
    setFaqsList([
      ...faqsList,
      {
        question: newFaq.question.trim(),
        category: newFaq.category,
        answer: newFaq.answer.trim(),
        order: faqsList.length,
        isPublished: true,
      },
    ]);
    setNewFaq({ question: '', category: 'General', answer: '', isPublished: true });
  };

  const handleRemoveFaq = (index) => {
    setFaqsList(faqsList.filter((_, i) => i !== index).map((f, idx) => ({ ...f, order: idx })));
  };

  const handleSaveFaqs = async () => {
    setSavingFaqs(true);
    try {
      const res = await settingsService.updateFaqs(faqsList);
      if (res.success) {
        toast.success('FAQs list updated successfully.');
        fetchSettings();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update FAQs.');
    } finally {
      setSavingFaqs(false);
    }
  };

  // ── Phase 9 Handlers: Domains & Contact ────────────────────────────────────
  const handleSaveContactAndDomains = async () => {
    setSavingContact(true);
    try {
      const res = await settingsService.updateSettingsContent({
        domains: domainsList,
        contactInfo: {
          ...contactForm,
          organizers: organizersList,
        },
      });
      if (res.success) {
        toast.success('Domains and contact information updated successfully.');
        fetchSettings();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update contact info.');
    } finally {
      setSavingContact(false);
    }
  };

  const handleAddOrganizer = () => {
    if (!newOrganizer.name.trim() || !newOrganizer.role.trim()) {
      toast.error('Organizer name and role are required.');
      return;
    }
    setOrganizersList([
      ...organizersList,
      {
        name: newOrganizer.name.trim(),
        role: newOrganizer.role.trim(),
        email: newOrganizer.email.trim(),
        phone: newOrganizer.phone.trim(),
        order: organizersList.length,
      },
    ]);
    setNewOrganizer({ name: '', role: '', email: '', phone: '' });
  };

  const handleRemoveOrganizer = (index) => {
    setOrganizersList(organizersList.filter((_, i) => i !== index));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const meta = settings?.guidelinesMetadata || {};
  const hasCustom = meta.hasCustomGuidelines;

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* ── Page Header ──────────────────────────────────────────────────────── */}
      <div className="bg-[#151E34] border border-slate-800 p-6 rounded-2xl shadow-sm">
        <h1 className="text-2xl font-bold text-white tracking-tight">Hackathon Settings &amp; Content</h1>
        <p className="text-sm text-slate-400 mt-1">
          Configure public portal content, guidelines booklet, countdown timer, FAQs, and executive PDF reports.
        </p>
      </div>

      {/* ── Tabbed Navigation ────────────────────────────────────────────────── */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab('pdf_reports')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
            activeTab === 'pdf_reports'
              ? 'bg-gradient-to-r from-sky-500 to-cyan-500 text-white shadow-sm'
              : 'bg-[#151E34] border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Guidelines PDF &amp; Reports</span>
        </button>

        <button
          onClick={() => setActiveTab('rules_instructions')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
            activeTab === 'rules_instructions'
              ? 'bg-gradient-to-r from-sky-500 to-cyan-500 text-white shadow-sm'
              : 'bg-[#151E34] border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <DollarSign className="w-4 h-4" />
          <span>Submission &amp; Payment Rules</span>
        </button>

        <button
          onClick={() => setActiveTab('identity_about')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
            activeTab === 'identity_about'
              ? 'bg-gradient-to-r from-sky-500 to-cyan-500 text-white shadow-sm'
              : 'bg-[#151E34] border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Target className="w-4 h-4" />
          <span>Identity &amp; About Editor</span>
        </button>

        <button
          onClick={() => setActiveTab('countdown_schedule')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
            activeTab === 'countdown_schedule'
              ? 'bg-gradient-to-r from-sky-500 to-cyan-500 text-white shadow-sm'
              : 'bg-[#151E34] border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Countdown Timer</span>
        </button>

        <button
          onClick={() => setActiveTab('guidelines_faqs')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
            activeTab === 'guidelines_faqs'
              ? 'bg-gradient-to-r from-sky-500 to-cyan-500 text-white shadow-sm'
              : 'bg-[#151E34] border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <HelpCircle className="w-4 h-4" />
          <span>Guidelines &amp; FAQs Manager</span>
        </button>

        <button
          onClick={() => setActiveTab('domains_contact')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
            activeTab === 'domains_contact'
              ? 'bg-gradient-to-r from-sky-500 to-cyan-500 text-white shadow-sm'
              : 'bg-[#151E34] border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Phone className="w-4 h-4" />
          <span>Domains &amp; Contact Info</span>
        </button>
      </div>

      {/* ── TAB 1: Guidelines PDF & Reports (Preserved Phase 8) ──────────────── */}
      {activeTab === 'pdf_reports' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Guidelines PDF Management Card */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-indigo-400" />
                  <h2 className="text-lg font-semibold text-white">Official Guidelines Document</h2>
                </div>
                <span
                  className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                    hasCustom
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                  }`}
                >
                  {hasCustom ? 'Custom PDF Active' : 'Dynamic Auto-Generated'}
                </span>
              </div>

              <p className="text-xs text-slate-400 mt-2">
                This document is served to participants via the public &quot;Download Guidelines PDF&quot; button. You can upload an official PDF brochure or rely on the system&apos;s auto-generated PDF.
              </p>

              {/* Status info */}
              <div className="mt-5 p-4 rounded-lg bg-slate-800/50 border border-slate-700/50 space-y-2 text-xs">
                {hasCustom ? (
                  <>
                    <div className="flex items-center gap-2 text-emerald-400 font-medium">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Custom document uploaded and active</span>
                    </div>
                    <div className="text-slate-300">
                      <span className="text-slate-400">File: </span>
                      <strong className="text-white">{meta.originalName || 'guidelines.pdf'}</strong>
                    </div>
                    {meta.fileSize && (
                      <div className="text-slate-300">
                        <span className="text-slate-400">Size: </span>
                        {(meta.fileSize / 1024).toFixed(1)} KB
                      </div>
                    )}
                    {meta.uploadedAt && (
                      <div className="text-slate-300">
                        <span className="text-slate-400">Uploaded: </span>
                        {new Date(meta.uploadedAt).toLocaleString()}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex items-start gap-2 text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-indigo-400 mt-0.5 shrink-0" />
                    <div>
                      <span className="font-medium text-white">Auto-generated PDF active:</span>
                      <p className="text-slate-400 mt-0.5">
                        Generated on-the-fly using the latest event details, rules, domains, rounds, prizes, and submission instructions from settings.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="mt-6 pt-4 border-t border-slate-800 flex flex-wrap items-center gap-3">
              <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-medium transition shadow-sm">
                <Upload className="w-4 h-4" />
                <span>{uploadingPdf ? 'Uploading...' : 'Upload Custom PDF'}</span>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={handlePdfUpload}
                  disabled={uploadingPdf}
                  className="hidden"
                />
              </label>

              <a
                href={settingsService.getGuidelinesDownloadUrl()}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium border border-slate-700 transition"
              >
                <Download className="w-4 h-4" />
                <span>Preview Current PDF</span>
              </a>

              {hasCustom && (
                <button
                  type="button"
                  onClick={handleRevertPdf}
                  disabled={revertingPdf}
                  className="inline-flex items-center gap-2 px-3 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 rounded-lg text-xs font-medium transition ml-auto"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{revertingPdf ? 'Reverting...' : 'Revert to Auto-Generated'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Executive Summary Reports Card */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-indigo-400" />
                <h2 className="text-lg font-semibold text-white">Executive PDF Reports</h2>
              </div>
              <p className="text-xs text-slate-400 mt-2">
                Generate and download comprehensive, branded executive reports summarizing multi-round hackathon metrics, shortlisted teams, and financial audits.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                <button
                  onClick={() => handleDownloadReport('students')}
                  disabled={!!generatingReport}
                  className="p-3 bg-slate-800/40 hover:bg-slate-800 border border-slate-700/60 rounded-lg text-left text-xs transition"
                >
                  <div className="font-semibold text-white">Student Enrollment</div>
                  <div className="text-slate-400 text-[11px] mt-0.5">Full student demographic summary</div>
                </button>

                <button
                  onClick={() => handleDownloadReport('teams')}
                  disabled={!!generatingReport}
                  className="p-3 bg-slate-800/40 hover:bg-slate-800 border border-slate-700/60 rounded-lg text-left text-xs transition"
                >
                  <div className="font-semibold text-white">Team Rosters</div>
                  <div className="text-slate-400 text-[11px] mt-0.5">Teams, leaders &amp; assigned mentors</div>
                </button>

                <button
                  onClick={() => handleDownloadReport('round1')}
                  disabled={!!generatingReport}
                  className="p-3 bg-slate-800/40 hover:bg-slate-800 border border-slate-700/60 rounded-lg text-left text-xs transition"
                >
                  <div className="font-semibold text-white">Round 1 Summary</div>
                  <div className="text-slate-400 text-[11px] mt-0.5">Idea concept submissions status</div>
                </button>

                <button
                  onClick={() => handleDownloadReport('round2')}
                  disabled={!!generatingReport}
                  className="p-3 bg-slate-800/40 hover:bg-slate-800 border border-slate-700/60 rounded-lg text-left text-xs transition"
                >
                  <div className="font-semibold text-white">Round 2 Prototype</div>
                  <div className="text-slate-400 text-[11px] mt-0.5">Architecture &amp; prototype audit</div>
                </button>

                <button
                  onClick={() => handleDownloadReport('round3-finalists')}
                  disabled={!!generatingReport}
                  className="p-3 bg-slate-800/40 hover:bg-slate-800 border border-slate-700/60 rounded-lg text-left text-xs transition"
                >
                  <div className="font-semibold text-white">Finalists Report</div>
                  <div className="text-slate-400 text-[11px] mt-0.5">Qualified teams for Grand Finale</div>
                </button>

                <button
                  onClick={() => handleDownloadReport('payments')}
                  disabled={!!generatingReport}
                  className="p-3 bg-slate-800/40 hover:bg-slate-800 border border-slate-700/60 rounded-lg text-left text-xs transition"
                >
                  <div className="font-semibold text-white">Financial Summary</div>
                  <div className="text-slate-400 text-[11px] mt-0.5">Verified payment audits (Round 2 &amp; 3)</div>
                </button>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800 text-[11px] text-slate-500">
              * Reports respect maximum pagination buffer limit (MAX_PDF_RECORDS = 500) to ensure predictable server memory.
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 2: Submission Instructions & Payment Rules (Preserved Phase 8) ─ */}
      {activeTab === 'rules_instructions' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Submission Instructions Card */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-indigo-400" />
              <h2 className="text-lg font-semibold text-white">Round-wise Submission Instructions</h2>
            </div>
            <p className="text-xs text-slate-400">
              These instructions are embedded inside the auto-generated guidelines booklet and displayed to participants on their respective submission screens.
            </p>

            <div className="space-y-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Round 1: Concept Paper &amp; Abstract
                </label>
                <textarea
                  rows={3}
                  value={instructions.round1}
                  onChange={(e) => setInstructions({ ...instructions, round1: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Round 2: Technical Prototype &amp; Architecture
                </label>
                <textarea
                  rows={3}
                  value={instructions.round2}
                  onChange={(e) => setInstructions({ ...instructions, round2: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Round 3: Grand Finale Logistics
                </label>
                <textarea
                  rows={3}
                  value={instructions.round3}
                  onChange={(e) => setInstructions({ ...instructions, round3: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={handleSaveRules}
                disabled={savingRules}
                className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg text-xs font-medium transition cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{savingRules ? 'Saving...' : 'Save Instructions & Rules'}</span>
              </button>
            </div>
          </div>

          {/* Payment & Fee Rules Card */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 shadow-sm space-y-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-indigo-400" />
                <h2 className="text-lg font-semibold text-white">Hackathon Payment &amp; Fee Rules</h2>
              </div>
              <p className="text-xs text-slate-400">
                Configure payment guidelines included in the guidelines booklet and displayed to shortlisted teams on their payment screen.
              </p>

              {/* Add New Rule */}
              <div className="mt-4 flex gap-2">
                <input
                  type="text"
                  placeholder="e.g., Payment must be completed within 48 hours of shortlisting..."
                  value={newRule}
                  onChange={(e) => setNewRule(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddRule())}
                  className="flex-1 px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={handleAddRule}
                  className="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-medium transition flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add</span>
                </button>
              </div>

              {/* Rules List */}
              <div className="mt-4 space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {paymentRules.length === 0 ? (
                  <div className="text-xs text-slate-500 italic p-3 bg-slate-800/30 rounded-lg">
                    No custom payment rules configured. Default payment policies will be applied.
                  </div>
                ) : (
                  paymentRules.map((rule, idx) => (
                    <div
                      key={idx}
                      className="flex items-start justify-between gap-3 p-2.5 bg-slate-800/50 border border-slate-700/50 rounded-lg text-xs text-slate-200"
                    >
                      <span className="flex-1 leading-relaxed">{rule}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveRule(idx)}
                        className="text-slate-400 hover:text-rose-400 transition p-0.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span>{paymentRules.length} payment rules configured</span>
              <button
                type="button"
                onClick={handleSaveRules}
                disabled={savingRules}
                className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg text-xs font-medium transition cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Save Payment Rules</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 3: Event Identity & About Editor (Phase 9) ────────────────────── */}
      {activeTab === 'identity_about' && (
        <div className="space-y-6">
          {/* General Branding & Canonical aboutText */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Target className="w-5 h-5 text-indigo-400" />
              <span>Event Identity &amp; About Description</span>
            </h2>
            <p className="text-xs text-slate-400">
              Preserves and edits the canonical <code>HackathonSettings.aboutText</code> displayed across the hero banner and About page.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Event Title
                </label>
                <input
                  type="text"
                  value={identityForm.eventName}
                  onChange={(e) => setIdentityForm({ ...identityForm, eventName: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Tagline
                </label>
                <input
                  type="text"
                  value={identityForm.tagline}
                  onChange={(e) => setIdentityForm({ ...identityForm, tagline: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Organizer Label
                </label>
                <input
                  type="text"
                  value={identityForm.organizer}
                  onChange={(e) => setIdentityForm({ ...identityForm, organizer: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Canonical About Text (Hackathon Introduction)
              </label>
              <textarea
                rows={4}
                value={identityForm.aboutText}
                onChange={(e) => setIdentityForm({ ...identityForm, aboutText: e.target.value })}
                placeholder="Enter the primary hackathon introduction displayed on the home hero and about page..."
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500 leading-relaxed"
              />
            </div>
          </div>

          {/* About Objectives & Organizer Details Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Objectives Manager */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
              <h3 className="text-base font-bold text-white">Event Strategic Objectives</h3>
              <p className="text-xs text-slate-400">
                Add, edit, and organize the key pillars displayed on the About page.
              </p>

              {/* Add New Objective */}
              <div className="space-y-2 p-3 bg-slate-800/40 rounded-lg border border-slate-700/60">
                <input
                  type="text"
                  placeholder="Objective Title (e.g. Fostering Innovation)"
                  value={newObjective.title}
                  onChange={(e) => setNewObjective({ ...newObjective, title: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-indigo-500"
                />
                <textarea
                  rows={2}
                  placeholder="Brief description of the objective..."
                  value={newObjective.description}
                  onChange={(e) => setNewObjective({ ...newObjective, description: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={handleAddObjective}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Objective</span>
                </button>
              </div>

              {/* Objectives List */}
              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                {objectives.map((obj, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-slate-800/50 border border-slate-700/60 rounded-lg flex items-start justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-white">{obj.title}</div>
                      <div className="text-slate-400 text-[11px] mt-0.5">{obj.description}</div>
                    </div>
                    <button
                      onClick={() => handleRemoveObjective(idx)}
                      className="text-slate-400 hover:text-rose-400 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Organizer Partnership Details */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
              <h3 className="text-base font-bold text-white">Collaboration &amp; Accreditation Details</h3>
              <p className="text-xs text-slate-400">
                Institutional host and industry partner profile data.
              </p>

              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 uppercase mb-1">
                    College Name
                  </label>
                  <input
                    type="text"
                    value={organizerDetails.collegeName || ''}
                    onChange={(e) =>
                      setOrganizerDetails({ ...organizerDetails, collegeName: e.target.value })
                    }
                    className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 uppercase mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={organizerDetails.department || ''}
                    onChange={(e) =>
                      setOrganizerDetails({ ...organizerDetails, department: e.target.value })
                    }
                    className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 uppercase mb-1">
                    Partner Company
                  </label>
                  <input
                    type="text"
                    value={organizerDetails.partnerCompany || ''}
                    onChange={(e) =>
                      setOrganizerDetails({ ...organizerDetails, partnerCompany: e.target.value })
                    }
                    className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 uppercase mb-1">
                    Collaboration Summary
                  </label>
                  <textarea
                    rows={2}
                    value={organizerDetails.collaborationSummary || ''}
                    onChange={(e) =>
                      setOrganizerDetails({
                        ...organizerDetails,
                        collaborationSummary: e.target.value,
                      })
                    }
                    className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              onClick={handleSaveIdentity}
              disabled={savingIdentity}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md transition cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{savingIdentity ? 'Saving...' : 'Save Identity & About Settings'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ── TAB 4: Event Schedule & Countdown ───────────────────────────────── */}
      {activeTab === 'countdown_schedule' && (
        <div className="space-y-8">
          {/* Section 1: Event Schedule Management (Single Source of Truth) */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-indigo-400" />
                  <h2 className="text-lg font-bold text-white">Event Schedule Management</h2>
                </div>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Single source of truth for hackathon milestones. All student timelines, countdowns, submission gates, and venue schedules update automatically when modified here. (Enforced in Asia/Kolkata).
                </p>
              </div>
              <button
                onClick={handleSaveSchedule}
                disabled={savingSchedule}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md transition cursor-pointer self-start sm:self-auto shrink-0"
              >
                <Save className="w-4 h-4" />
                <span>{savingSchedule ? 'Saving...' : 'Save Event Schedule'}</span>
              </button>
            </div>

            {/* Event Dates & Windows Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Event 1: Round 1 Submission Window */}
              <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-400"></span>
                    <span className="text-xs font-bold text-white uppercase tracking-wider">Round 1 Submission Window</span>
                  </div>
                  {(() => {
                    const now = Date.now();
                    const start = scheduleForm.round1StartDate ? new Date(scheduleForm.round1StartDate).getTime() : 0;
                    const end = scheduleForm.round1EndDate ? new Date(scheduleForm.round1EndDate).getTime() : 0;
                    if (now < start) {
                      return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">Not Started</span>;
                    }
                    if (now > end) {
                      return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">Closed</span>;
                    }
                    return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Open Now</span>;
                  })()}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Submission Start Date &amp; Time <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="datetime-local"
                      style={{ colorScheme: 'dark' }}
                      required
                      value={scheduleForm.round1StartDate}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, round1StartDate: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Submission End Date &amp; Time <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="datetime-local"
                      style={{ colorScheme: 'dark' }}
                      required
                      value={scheduleForm.round1EndDate}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, round1EndDate: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">Round 1 Description</label>
                  <input
                    type="text"
                    value={scheduleForm.round1Description}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, round1Description: e.target.value })}
                    className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Event 2: Round 2 Submission Window */}
              <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-400"></span>
                    <span className="text-xs font-bold text-white uppercase tracking-wider">Round 2 Submission Window</span>
                  </div>
                  {(() => {
                    const now = Date.now();
                    const start = scheduleForm.round2StartDate ? new Date(scheduleForm.round2StartDate).getTime() : 0;
                    const end = scheduleForm.round2EndDate ? new Date(scheduleForm.round2EndDate).getTime() : 0;
                    if (now < start) {
                      return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">Not Started</span>;
                    }
                    if (now > end) {
                      return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">Closed</span>;
                    }
                    return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Open Now</span>;
                  })()}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Submission Start Date &amp; Time <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="datetime-local"
                      style={{ colorScheme: 'dark' }}
                      required
                      value={scheduleForm.round2StartDate}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, round2StartDate: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Submission End Date &amp; Time <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="datetime-local"
                      style={{ colorScheme: 'dark' }}
                      required
                      value={scheduleForm.round2EndDate}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, round2EndDate: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">Round 2 Description</label>
                  <input
                    type="text"
                    value={scheduleForm.round2Description}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, round2Description: e.target.value })}
                    className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Event 3: Round 3 Day 1 & Day 2 (Full Width) */}
              <div className="md:col-span-2 bg-slate-800/40 border border-slate-700/60 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-purple-400"></span>
                    <span className="text-xs font-bold text-white uppercase tracking-wider">Round 3 Grand Finale &amp; Reporting Logistics</span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20">
                    On-Site Hackathon
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Day 1 Event Date <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={scheduleForm.round3Day1Date}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, round3Day1Date: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Day 2 Event Date <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={scheduleForm.round3Day2Date}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, round3Day2Date: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Reporting Time <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 08:30 AM IST"
                      value={scheduleForm.round3ReportingTime}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, round3ReportingTime: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">Grand Finale Description</label>
                    <input
                      type="text"
                      value={scheduleForm.round3Description}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, round3Description: e.target.value })}
                      className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">Reporting &amp; Logistics Notes</label>
                    <input
                      type="text"
                      value={scheduleForm.round3ReportingInfo}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, round3ReportingInfo: e.target.value })}
                      className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Live Schedule Preview Bar */}
            <div className="bg-slate-800/30 border border-slate-800 rounded-xl p-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                Live Participant Schedule Summary:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-[10px] font-bold uppercase">Round 1 Window</span>
                    {(() => {
                      const now = Date.now();
                      const start = scheduleForm.round1StartDate ? new Date(scheduleForm.round1StartDate).getTime() : 0;
                      const end = scheduleForm.round1EndDate ? new Date(scheduleForm.round1EndDate).getTime() : 0;
                      return now < start ? (
                        <span className="text-amber-400 font-bold text-[10px]">Not Started</span>
                      ) : now > end ? (
                        <span className="text-rose-400 font-bold text-[10px]">Closed</span>
                      ) : (
                        <span className="text-emerald-400 font-bold text-[10px]">Open</span>
                      );
                    })()}
                  </div>
                  <div className="text-white font-mono text-[11px]">
                    {scheduleForm.round1StartDate ? new Date(scheduleForm.round1StartDate).toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                    {' → '}
                    {scheduleForm.round1EndDate ? new Date(scheduleForm.round1EndDate).toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-[10px] font-bold uppercase">Round 2 Window</span>
                    {(() => {
                      const now = Date.now();
                      const start = scheduleForm.round2StartDate ? new Date(scheduleForm.round2StartDate).getTime() : 0;
                      const end = scheduleForm.round2EndDate ? new Date(scheduleForm.round2EndDate).getTime() : 0;
                      return now < start ? (
                        <span className="text-amber-400 font-bold text-[10px]">Not Started</span>
                      ) : now > end ? (
                        <span className="text-rose-400 font-bold text-[10px]">Closed</span>
                      ) : (
                        <span className="text-emerald-400 font-bold text-[10px]">Open</span>
                      );
                    })()}
                  </div>
                  <div className="text-white font-mono text-[11px]">
                    {scheduleForm.round2StartDate ? new Date(scheduleForm.round2StartDate).toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                    {' → '}
                    {scheduleForm.round2EndDate ? new Date(scheduleForm.round2EndDate).toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-[10px] font-bold uppercase">Round 3 Finale</span>
                    <span className="text-purple-400 font-bold text-[10px]">{scheduleForm.round3ReportingTime || '08:30 AM'}</span>
                  </div>
                  <div className="text-white font-mono text-[11px]">
                    {scheduleForm.round3Day1Date ? new Date(scheduleForm.round3Day1Date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }) : '—'}
                    {' – '}
                    {scheduleForm.round3Day2Date ? new Date(scheduleForm.round3Day2Date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Independent Countdown Timer */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 sm:p-8 shadow-sm space-y-6 max-w-2xl">
            <div>
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-indigo-400" />
                <h2 className="text-lg font-bold text-white">Independent Countdown Timer</h2>
              </div>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                Configure the public homepage countdown timer badge.
              </p>
            </div>

            <div className="space-y-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Timer Title Label
                </label>
                <input
                  type="text"
                  placeholder="e.g. Round 1 Submission Deadline or Grand Hackathon Launch"
                  value={countdownForm.title}
                  onChange={(e) => setCountdownForm({ ...countdownForm, title: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-3">
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
                  Target Deadline (Date &amp; Time)
                </label>

                {/* Date & Time Input Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Date Input */}
                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">
                      Target Date
                    </label>
                    <input
                      type="date"
                      style={{ colorScheme: 'dark' }}
                      value={countdownForm.targetDate ? countdownForm.targetDate.slice(0, 10) : ''}
                      onChange={(e) => {
                        const newDate = e.target.value;
                        if (!newDate) {
                          setCountdownForm({ ...countdownForm, targetDate: '' });
                          return;
                        }
                        const currentTime = countdownForm.targetDate && countdownForm.targetDate.length >= 16 
                          ? countdownForm.targetDate.slice(11, 16) 
                          : '09:00';
                        setCountdownForm({ ...countdownForm, targetDate: `${newDate}T${currentTime}` });
                      }}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>

                  {/* Time Input */}
                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">
                      Target Time (Click to edit or use buttons)
                    </label>
                    <input
                      type="time"
                      style={{ colorScheme: 'dark' }}
                      value={countdownForm.targetDate && countdownForm.targetDate.length >= 16 ? countdownForm.targetDate.slice(11, 16) : ''}
                      onChange={(e) => {
                        const newTime = e.target.value;
                        const currentDate = countdownForm.targetDate && countdownForm.targetDate.length >= 10
                          ? countdownForm.targetDate.slice(0, 10)
                          : new Date().toISOString().slice(0, 10);
                        setCountdownForm({ ...countdownForm, targetDate: `${currentDate}T${newTime || '09:00'}` });
                      }}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>
                </div>

                {/* Quick Click Time Presets */}
                <div>
                  <span className="text-[10px] text-slate-400 block mb-1.5 font-medium">
                    Quick Click Time Presets:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: '09:00 AM', time: '09:00' },
                      { label: '10:00 AM', time: '10:00' },
                      { label: '12:00 PM (Noon)', time: '12:00' },
                      { label: '03:00 PM', time: '15:00' },
                      { label: '06:00 PM', time: '18:00' },
                      { label: '09:00 PM', time: '21:00' },
                      { label: '11:59 PM (Midnight)', time: '23:59' },
                    ].map((preset) => {
                      const currentTime = countdownForm.targetDate && countdownForm.targetDate.length >= 16 
                        ? countdownForm.targetDate.slice(11, 16) 
                        : '';
                      const isSelected = currentTime === preset.time;
                      return (
                        <button
                          key={preset.time}
                          type="button"
                          onClick={() => {
                            const currentDate = countdownForm.targetDate && countdownForm.targetDate.length >= 10
                              ? countdownForm.targetDate.slice(0, 10)
                              : new Date().toISOString().slice(0, 10);
                            setCountdownForm({ ...countdownForm, targetDate: `${currentDate}T${preset.time}` });
                          }}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition cursor-pointer border ${
                            isSelected
                              ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                              : 'bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 border-slate-700'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Interactive Hour & Minute Dropdowns */}
                <div className="bg-slate-800/60 p-3 rounded-lg border border-slate-700/80 space-y-2">
                  <span className="text-[10px] text-slate-400 block font-medium">
                    Or select exact Hour &amp; Minute by clicking:
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-500 block mb-0.5">Hour</label>
                      <select
                        value={
                          countdownForm.targetDate && countdownForm.targetDate.length >= 16
                            ? countdownForm.targetDate.slice(11, 13)
                            : '09'
                        }
                        onChange={(e) => {
                          const newHour = e.target.value;
                          const currentMinute = countdownForm.targetDate && countdownForm.targetDate.length >= 16
                            ? countdownForm.targetDate.slice(14, 16)
                            : '00';
                          const currentDate = countdownForm.targetDate && countdownForm.targetDate.length >= 10
                            ? countdownForm.targetDate.slice(0, 10)
                            : new Date().toISOString().slice(0, 10);
                          setCountdownForm({ ...countdownForm, targetDate: `${currentDate}T${newHour}:${currentMinute}` });
                        }}
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
                      >
                        {Array.from({ length: 24 }).map((_, i) => {
                          const hStr = String(i).padStart(2, '0');
                          const h12 = i === 0 ? 12 : i > 12 ? i - 12 : i;
                          const ampm = i < 12 ? 'AM' : 'PM';
                          return (
                            <option key={hStr} value={hStr}>
                              {String(h12).padStart(2, '0')}:00 {ampm} ({hStr}:00)
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-500 block mb-0.5">Minute</label>
                      <select
                        value={
                          countdownForm.targetDate && countdownForm.targetDate.length >= 16
                            ? countdownForm.targetDate.slice(14, 16)
                            : '00'
                        }
                        onChange={(e) => {
                          const newMinute = e.target.value;
                          const currentHour = countdownForm.targetDate && countdownForm.targetDate.length >= 16
                            ? countdownForm.targetDate.slice(11, 13)
                            : '09';
                          const currentDate = countdownForm.targetDate && countdownForm.targetDate.length >= 10
                            ? countdownForm.targetDate.slice(0, 10)
                            : new Date().toISOString().slice(0, 10);
                          setCountdownForm({ ...countdownForm, targetDate: `${currentDate}T${currentHour}:${newMinute}` });
                        }}
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
                      >
                        {[
                          '00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55', '59'
                        ].map((m) => (
                          <option key={m} value={m}>
                            :{m}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Live Selected Target Confirmation Preview */}
                {countdownForm.targetDate ? (
                  <div className="p-2.5 bg-indigo-950/40 border border-indigo-800/60 rounded-lg flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 text-indigo-300">
                      <Clock className="w-4 h-4 text-indigo-400 shrink-0" />
                      <span>
                        Selected Target: <strong className="text-white font-semibold">
                          {new Date(countdownForm.targetDate).toLocaleDateString('en-IN', {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </strong> at <strong className="text-white font-semibold">
                          {new Date(countdownForm.targetDate).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true,
                          })}
                        </strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCountdownForm({ ...countdownForm, targetDate: '' })}
                      className="text-[11px] text-rose-400 hover:text-rose-300 underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-500 block">
                    No target set. Fallback status message will be displayed on the homepage.
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Fallback Status Text (When Elapsed or Disabled)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Submissions in Progress or Registrations Open"
                  value={countdownForm.fallbackMessage}
                  onChange={(e) =>
                    setCountdownForm({ ...countdownForm, fallbackMessage: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <input
                  type="checkbox"
                  id="timer-enable"
                  checked={countdownForm.isEnabled}
                  onChange={(e) =>
                    setCountdownForm({ ...countdownForm, isEnabled: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 bg-slate-800 border-slate-700"
                />
                <label htmlFor="timer-enable" className="text-xs text-slate-300 font-medium cursor-pointer">
                  Display countdown timer badge on public homepage
                </label>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800 flex justify-end">
              <button
                onClick={handleSaveCountdown}
                disabled={savingCountdown}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md transition cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{savingCountdown ? 'Saving...' : 'Save Countdown Settings'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 5: Guidelines & FAQs Manager (Phase 9 Interactive) ───────────── */}
      {activeTab === 'guidelines_faqs' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Sub-Card 1: Guidelines Editor & Reordering */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 shadow-sm space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-white">Guidelines Rulebook Manager</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Add, edit, remove, and reorder public rulebook items.
                  </p>
                </div>
                <span className="text-xs font-semibold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded">
                  {guidelinesList.length} items
                </span>
              </div>

              {/* Add New Guideline Box */}
              <div className="p-3.5 bg-slate-800/40 border border-slate-700/60 rounded-xl space-y-2.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Rule Title"
                    value={newGuideline.title}
                    onChange={(e) => setNewGuideline({ ...newGuideline, title: e.target.value })}
                    className="flex-1 px-3 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                  <select
                    value={newGuideline.category}
                    onChange={(e) => setNewGuideline({ ...newGuideline, category: e.target.value })}
                    className="px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="General">General</option>
                    <option value="Eligibility">Eligibility</option>
                    <option value="Submission">Submission</option>
                    <option value="Evaluation">Evaluation</option>
                    <option value="Code of Conduct">Code of Conduct</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  placeholder="Detailed rule description..."
                  value={newGuideline.content}
                  onChange={(e) =>
                    setNewGuideline({ ...newGuideline, content: e.target.value })
                  }
                  className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={handleAddGuideline}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Rule</span>
                </button>
              </div>

              {/* Ordered Guidelines List */}
              <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                {guidelinesList.map((g, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-slate-800/50 border border-slate-700/60 rounded-xl flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-indigo-400 font-bold">#{idx + 1}</span>
                        <span className="font-bold text-white">{g.title}</span>
                        <span className="text-[10px] text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">
                          {g.category}
                        </span>
                      </div>
                      <p className="text-slate-400 text-[11px] mt-1 line-clamp-2">{g.content}</p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => moveGuideline(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 hover:bg-slate-700 rounded text-slate-400 disabled:opacity-30"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => moveGuideline(idx, 1)}
                        disabled={idx === guidelinesList.length - 1}
                        className="p-1 hover:bg-slate-700 rounded text-slate-400 disabled:opacity-30"
                        title="Move Down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleRemoveGuideline(idx)}
                        className="p-1 hover:bg-rose-500/20 rounded text-rose-400 ml-1"
                        title="Delete Rule"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800 flex justify-end">
              <button
                onClick={handleSaveGuidelines}
                disabled={savingGuidelines}
                className="inline-flex items-center gap-1.5 px-5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Guidelines Reordering</span>
              </button>
            </div>
          </div>

          {/* Sub-Card 2: FAQs Editor & Reordering */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 shadow-sm space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-white">Frequently Asked Questions</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Manage and reorder questions displayed on public home and FAQ pages.
                  </p>
                </div>
                <span className="text-xs font-semibold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded">
                  {faqsList.length} FAQs
                </span>
              </div>

              {/* Add New FAQ Box */}
              <div className="p-3.5 bg-slate-800/40 border border-slate-700/60 rounded-xl space-y-2.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Question Text"
                    value={newFaq.question}
                    onChange={(e) => setNewFaq({ ...newFaq, question: e.target.value })}
                    className="flex-1 px-3 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                  <select
                    value={newFaq.category}
                    onChange={(e) => setNewFaq({ ...newFaq, category: e.target.value })}
                    className="px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="General">General</option>
                    <option value="Registration">Registration</option>
                    <option value="Eligibility">Eligibility</option>
                    <option value="Submissions">Submissions</option>
                    <option value="Payments & Rounds">Payments &amp; Rounds</option>
                    <option value="Logistics">Logistics</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  placeholder="Answer explanation..."
                  value={newFaq.answer}
                  onChange={(e) => setNewFaq({ ...newFaq, answer: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={handleAddFaq}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add FAQ</span>
                </button>
              </div>

              {/* Ordered FAQs List */}
              <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                {faqsList.map((f, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-slate-800/50 border border-slate-700/60 rounded-xl flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-indigo-400 font-bold">#{idx + 1}</span>
                        <span className="font-bold text-white">{f.question}</span>
                        <span className="text-[10px] text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">
                          {f.category}
                        </span>
                      </div>
                      <p className="text-slate-400 text-[11px] mt-1 line-clamp-2">{f.answer}</p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => moveFaq(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 hover:bg-slate-700 rounded text-slate-400 disabled:opacity-30"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => moveFaq(idx, 1)}
                        disabled={idx === faqsList.length - 1}
                        className="p-1 hover:bg-slate-700 rounded text-slate-400 disabled:opacity-30"
                        title="Move Down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleRemoveFaq(idx)}
                        className="p-1 hover:bg-rose-500/20 rounded text-rose-400 ml-1"
                        title="Delete FAQ"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800 flex justify-end">
              <button
                onClick={handleSaveFaqs}
                disabled={savingFaqs}
                className="inline-flex items-center gap-1.5 px-5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save FAQs Reordering</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 6: Domains & Contact Information (Phase 9) ──────────────────── */}
      {activeTab === 'domains_contact' && (
        <div className="space-y-6">
          {/* General Contact Info & Map Embed */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Phone className="w-5 h-5 text-indigo-400" />
              <span>Contact Information &amp; Support Info</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1.5">
                  Company / Organization
                </label>
                <input
                  type="text"
                  value={contactForm.companyName}
                  onChange={(e) => setContactForm({ ...contactForm, companyName: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1.5">
                  Official Email
                </label>
                <input
                  type="email"
                  value={contactForm.email}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1.5">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={contactForm.phone}
                  onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1.5">
                  Support Desk Hours
                </label>
                <input
                  type="text"
                  value={contactForm.supportHours}
                  onChange={(e) => setContactForm({ ...contactForm, supportHours: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1.5">
                  Campus Physical Address
                </label>
                <input
                  type="text"
                  value={contactForm.address}
                  onChange={(e) => setContactForm({ ...contactForm, address: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1.5">
                  Google Maps Embed URL (Must start with https://www.google.com/maps/embed)
                </label>
                <input
                  type="text"
                  placeholder="https://www.google.com/maps/embed?pb=..."
                  value={contactForm.mapEmbedUrl}
                  onChange={(e) => setContactForm({ ...contactForm, mapEmbedUrl: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
                />
              </div>
            </div>
          </div>

          {/* Coordinators Directory & Domains Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Organizing Committee Directory */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
              <h3 className="text-base font-bold text-white">Coordinators Directory</h3>
              <p className="text-xs text-slate-400">
                Personnel cards displayed on the public contact page.
              </p>

              {/* Add New Coordinator */}
              <div className="space-y-2 p-3 bg-slate-800/40 rounded-lg border border-slate-700/60">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Name (e.g. Dr. K. Srinivas)"
                    value={newOrganizer.name}
                    onChange={(e) => setNewOrganizer({ ...newOrganizer, name: e.target.value })}
                    className="px-3 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    placeholder="Role (e.g. Faculty Coordinator)"
                    value={newOrganizer.role}
                    onChange={(e) => setNewOrganizer({ ...newOrganizer, role: e.target.value })}
                    className="px-3 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="email"
                    placeholder="Email (optional)"
                    value={newOrganizer.email}
                    onChange={(e) => setNewOrganizer({ ...newOrganizer, email: e.target.value })}
                    className="px-3 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    placeholder="Phone (optional)"
                    value={newOrganizer.phone}
                    onChange={(e) => setNewOrganizer({ ...newOrganizer, phone: e.target.value })}
                    className="px-3 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddOrganizer}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Coordinator</span>
                </button>
              </div>

              {/* Coordinators List */}
              <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                {organizersList.map((org, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 bg-slate-800/50 border border-slate-700/60 rounded-lg flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold text-white">{org.name}</span>
                      <span className="text-indigo-400 text-[11px] ml-2 font-medium">({org.role})</span>
                      <div className="text-slate-400 text-[11px]">
                        {org.email} {org.phone && `• ${org.phone}`}
                      </div>
                    </div>
                    <button
                      onClick={() => handleRemoveOrganizer(idx)}
                      className="text-slate-400 hover:text-rose-400 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Domains Showcase Editor */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
              <h3 className="text-base font-bold text-white">Hackathon Domains Showcase</h3>
              <p className="text-xs text-slate-400">
                View and edit the 4 problem spaces displayed on the home page.
              </p>

              <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                {domainsList.map((domain, idx) => (
                  <div key={idx} className="p-3 bg-slate-800/50 border border-slate-700/60 rounded-lg space-y-2 text-xs">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={domain.name || ''}
                        onChange={(e) => {
                          const updated = [...domainsList];
                          updated[idx].name = e.target.value;
                          setDomainsList(updated);
                        }}
                        className="flex-1 px-2.5 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-white font-bold"
                      />
                      <input
                        type="text"
                        placeholder="Icon (e.g. 🤖)"
                        value={domain.icon || ''}
                        onChange={(e) => {
                          const updated = [...domainsList];
                          updated[idx].icon = e.target.value;
                          setDomainsList(updated);
                        }}
                        className="w-16 px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-white text-center"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={domain.description || ''}
                      onChange={(e) => {
                        const updated = [...domainsList];
                        updated[idx].description = e.target.value;
                        setDomainsList(updated);
                      }}
                      className="w-full px-2.5 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-slate-300"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              onClick={handleSaveContactAndDomains}
              disabled={savingContact}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md transition cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{savingContact ? 'Saving...' : 'Save Domains & Contact Info'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
