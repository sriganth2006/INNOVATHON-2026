/**
 * AdminSettings.jsx — Admin configuration page for INNOVATHON 2026:
 * - Guidelines PDF management (Upload custom PDF, Download, Revert to dynamic auto-generated)
 * - Submission Instructions per round
 * - Hackathon Payment & Fee Rules
 * - Executive PDF Reports generator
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
} from 'lucide-react';
import settingsService from '../../services/settingsService';
import { downloadSummaryReport } from '../../services/exportService';

export default function AdminSettings() {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [revertingPdf, setRevertingPdf] = useState(false);
  const [savingRules, setSavingRules] = useState(false);
  const [generatingReport, setGeneratingReport] = useState(null);

  // Instructions & Rules Form State
  const [instructions, setInstructions] = useState({
    round1: '',
    round2: '',
    round3: '',
  });
  const [paymentRules, setPaymentRules] = useState([]);
  const [newRule, setNewRule] = useState('');

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await settingsService.getPublicSettings();
      if (res.success && res.data) {
        setSettings(res.data);
        if (res.data.submissionInstructions) {
          setInstructions({
            round1: res.data.submissionInstructions.round1 || '',
            round2: res.data.submissionInstructions.round2 || '',
            round3: res.data.submissionInstructions.round3 || '',
          });
        }
        if (Array.isArray(res.data.paymentRules)) {
          setPaymentRules(res.data.paymentRules);
        }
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

  // Upload Custom Guidelines PDF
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

  // Revert to Dynamic Auto-Generated Guidelines
  const handleRevertPdf = async () => {
    if (!window.confirm('Are you sure you want to remove the custom guidelines PDF and revert to the dynamic auto-generated guidelines?')) {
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

  // Save Submission Instructions & Payment Rules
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

  // Add a new payment rule
  const handleAddRule = () => {
    if (!newRule.trim()) return;
    setPaymentRules([...paymentRules, newRule.trim()]);
    setNewRule('');
  };

  // Remove a payment rule
  const handleRemoveRule = (index) => {
    setPaymentRules(paymentRules.filter((_, i) => i !== index));
  };

  // Generate Executive Summary Report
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
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Hackathon Settings & Guidelines</h1>
        <p className="text-sm text-slate-400 mt-1">
          Configure event guidelines, customize the participant booklet, update submission rules, and generate executive PDF summaries.
        </p>
      </div>

      {/* Grid: Guidelines PDF + Executive Summary Reports */}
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
                    ? 'bg-purple-950/80 text-purple-300 border border-purple-800/80'
                    : 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/80'
                }`}
              >
                {hasCustom ? 'Custom PDF Active' : 'Dynamic Auto-Generated (Default)'}
              </span>
            </div>

            <p className="text-xs text-slate-400 mt-2">
              Participants and visitors can download the official INNOVATHON 2026 guidelines. You can either use the real-time dynamic PDF compiled from system settings or upload a custom-designed PDF booklet.
            </p>

            {/* Custom PDF Metadata (if uploaded) */}
            {hasCustom && (
              <div className="mt-4 p-3 bg-slate-950/50 border border-slate-800 rounded-lg text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-400">File Name:</span>
                  <span className="text-slate-200 font-mono truncate max-w-[200px]">{meta.originalName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">File Size:</span>
                  <span className="text-slate-200">{meta.fileSize ? `${(meta.fileSize / 1024).toFixed(1)} KB` : '-'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Uploaded At:</span>
                  <span className="text-slate-200">{meta.uploadedAt ? new Date(meta.uploadedAt).toLocaleString('en-IN') : '-'}</span>
                </div>
              </div>
            )}
          </div>

          {/* Action Controls */}
          <div className="mt-6 pt-4 border-t border-slate-800/80 flex flex-wrap items-center gap-3">
            {/* Download Link */}
            <a
              href={settingsService.getGuidelinesDownloadUrl()}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg text-white bg-indigo-600 hover:bg-indigo-500 transition shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Active PDF</span>
            </a>

            {/* Upload Custom Button */}
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg text-slate-200 bg-slate-800 hover:bg-slate-700 transition cursor-pointer border border-slate-700">
              <Upload className="w-3.5 h-3.5 text-indigo-400" />
              <span>{uploadingPdf ? 'Uploading...' : 'Upload Custom PDF'}</span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={handlePdfUpload}
                disabled={uploadingPdf}
              />
            </label>

            {/* Revert Button (only if custom is active) */}
            {hasCustom && (
              <button
                type="button"
                onClick={handleRevertPdf}
                disabled={revertingPdf}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-rose-300 bg-rose-950/60 border border-rose-800/80 hover:bg-rose-900/60 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{revertingPdf ? 'Reverting...' : 'Revert to Auto-Generated'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Executive Summary PDF Reports Card */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-emerald-400" />
              <h2 className="text-lg font-semibold text-white">Executive PDF Reports</h2>
            </div>
            <p className="text-xs text-slate-400 mt-2">
              Generate formatted multi-page PDF summary booklets with running headers, accreditation, and Page X of Y footers for institutional review.
            </p>

            <div className="mt-4 space-y-2.5">
              {/* Submissions Summary */}
              <div className="p-3 bg-slate-950/50 border border-slate-800 rounded-lg flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-200">Submissions & Review Summary</div>
                  <div className="text-[11px] text-slate-400">Round 1 concepts vs Round 2 technical proposals</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadReport('submissions-summary')}
                  disabled={!!generatingReport}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded text-indigo-300 bg-indigo-950/60 border border-indigo-800 hover:bg-indigo-900/60 transition"
                >
                  <Download className="w-3 h-3" />
                  <span>{generatingReport === 'submissions-summary' ? 'Exporting...' : 'PDF'}</span>
                </button>
              </div>

              {/* Payments Summary */}
              <div className="p-3 bg-slate-950/50 border border-slate-800 rounded-lg flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-200">Financial Revenue & Payments Ledger</div>
                  <div className="text-[11px] text-slate-400">Verified collections, UTR logs & fee totals</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadReport('payments-summary')}
                  disabled={!!generatingReport}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded text-emerald-300 bg-emerald-950/60 border border-emerald-800 hover:bg-emerald-900/60 transition"
                >
                  <Download className="w-3 h-3" />
                  <span>{generatingReport === 'payments-summary' ? 'Exporting...' : 'PDF'}</span>
                </button>
              </div>

              {/* Finalists Summary */}
              <div className="p-3 bg-slate-950/50 border border-slate-800 rounded-lg flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-200">Grand Finale Finalists & Laureates</div>
                  <div className="text-[11px] text-slate-400">Round 3 qualifiers, award distinctions & ranks</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadReport('finalists-summary')}
                  disabled={!!generatingReport}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded text-amber-300 bg-amber-950/60 border border-amber-800 hover:bg-amber-900/60 transition"
                >
                  <Download className="w-3 h-3" />
                  <span>{generatingReport === 'finalists-summary' ? 'Exporting...' : 'PDF'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Rules & Submission Instructions Editor */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 shadow-sm space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-white">Guidelines Content & Submission Rules</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              These instructions and rules are automatically rendered in the dynamic Guidelines PDF and shown to participants.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSaveRules}
            disabled={savingRules}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg text-white bg-indigo-600 hover:bg-indigo-500 transition shadow-sm disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingRules ? 'Saving Changes...' : 'Save All Rules'}</span>
          </button>
        </div>

        {/* Round Submission Instructions */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">Round 1 Submission Instructions</label>
            <textarea
              rows={4}
              value={instructions.round1}
              onChange={(e) => setInstructions({ ...instructions, round1: e.target.value })}
              className="w-full bg-slate-950/60 border border-slate-800 rounded-lg p-3 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              placeholder="e.g. Submit an abstract concept paper or Google Drive link..."
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">Round 2 Submission Instructions</label>
            <textarea
              rows={4}
              value={instructions.round2}
              onChange={(e) => setInstructions({ ...instructions, round2: e.target.value })}
              className="w-full bg-slate-950/60 border border-slate-800 rounded-lg p-3 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              placeholder="e.g. Submit technical architecture, GitHub repository link, and demo video..."
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">Round 3 Grand Finale Instructions</label>
            <textarea
              rows={4}
              value={instructions.round3}
              onChange={(e) => setInstructions({ ...instructions, round3: e.target.value })}
              className="w-full bg-slate-950/60 border border-slate-800 rounded-lg p-3 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              placeholder="e.g. 24-hour on-campus development sprint at SRIT. Bring personal hardware..."
            />
          </div>
        </div>

        {/* Payment Rules List Editor */}
        <div className="space-y-3 pt-4 border-t border-slate-800/80">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-slate-300">Hackathon Payment & Fee Rules (Bullet List)</label>
            <span className="text-[11px] text-slate-500">{paymentRules.length} active rules</span>
          </div>

          {/* List of active rules */}
          <div className="space-y-2">
            {paymentRules.map((rule, idx) => (
              <div
                key={idx}
                className="flex items-start justify-between gap-3 p-2.5 bg-slate-950/40 border border-slate-800/80 rounded-lg text-xs text-slate-200"
              >
                <div className="flex items-start gap-2">
                  <span className="text-indigo-400 font-semibold">•</span>
                  <span>{rule}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveRule(idx)}
                  className="text-slate-500 hover:text-rose-400 transition"
                  title="Remove rule"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Add new rule input */}
          <div className="flex items-center gap-2 pt-2">
            <input
              type="text"
              value={newRule}
              onChange={(e) => setNewRule(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddRule())}
              placeholder="Type a new payment rule and press Add or Enter..."
              className="flex-1 bg-slate-950/60 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={handleAddRule}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg text-slate-200 bg-slate-800 hover:bg-slate-700 transition border border-slate-700"
            >
              <Plus className="w-3.5 h-3.5 text-indigo-400" />
              <span>Add Rule</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
