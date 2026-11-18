/**
 * Round2Submission.jsx — Round 2 Technical Implementation Portal:
 * Gated strictly on verified registration payment.
 * Fields: languages, frameworks, tools/tech, implementation approach,
 * technical architecture, live repository link, and 25MB document upload.
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import submissionService from '../../services/submissionService';
import paymentService from '../../services/paymentService';
import { toast } from 'react-hot-toast';
import {
  Code2,
  Lock,
  ArrowRight,
  Upload,
  CheckCircle2,
  AlertCircle,
  FileText,
  Clock,
  ExternalLink,
  MessageSquare,
  RefreshCw,
  Cpu,
  Layers,
  Save,
  Download,
} from 'lucide-react';

export default function Round2Submission() {
  const [loading, setLoading] = useState(true);
  const [paymentData, setPaymentData] = useState(null);
  const [subData, setSubData] = useState(null);
  const [formData, setFormData] = useState({
    languages: '',
    frameworks: '',
    toolsTechnologies: '',
    implementationApproach: '',
    technicalArchitecture: '',
    driveLink: '',
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [payRes, round2Res] = await Promise.all([
        paymentService.getMyTeamPayment(),
        submissionService.getMyTeamRound2Submission().catch(() => ({ success: false })),
      ]);

      if (payRes.success) {
        setPaymentData(payRes.data);
      }

      if (round2Res.success && round2Res.data?.submission) {
        const sub = round2Res.data.submission;
        setSubData(sub);
        setFormData({
          languages: sub.languages || '',
          frameworks: sub.frameworks || '',
          toolsTechnologies: sub.toolsTechnologies || '',
          implementationApproach: sub.implementationApproach || '',
          technicalArchitecture: sub.technicalArchitecture || '',
          driveLink: sub.driveLink || '',
        });
      }
    } catch (err) {
      toast.error('Failed to load Round 2 status.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 25 * 1024 * 1024) {
      toast.error('File size exceeds maximum allowed limit of 25 MB.');
      return;
    }

    const validExts = ['.pdf', '.pptx', '.docx', '.doc', '.ppt', '.zip'];
    const ext = '.' + file.name.split('.').pop().toLowerCase();
    if (!validExts.includes(ext)) {
      toast.error('Invalid file format. Allowed: PDF, PPTX, DOCX, DOC, PPT, ZIP.');
      return;
    }

    setSelectedFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.languages.trim() || !formData.frameworks.trim() || !formData.toolsTechnologies.trim()) {
      toast.error('Please specify your languages, frameworks, and tools.');
      return;
    }

    if (formData.implementationApproach.trim().length < 20) {
      toast.error('Implementation approach must be at least 20 characters.');
      return;
    }

    if (formData.technicalArchitecture.trim().length < 20) {
      toast.error('Technical architecture overview must be at least 20 characters.');
      return;
    }

    if (!subData && !selectedFile && !formData.driveLink.trim()) {
      toast.error('Please upload a technical document (max 25 MB) or provide a demo/repo link.');
      return;
    }

    setSubmitting(true);
    try {
      const data = new FormData();
      data.append('languages', formData.languages.trim());
      data.append('frameworks', formData.frameworks.trim());
      data.append('toolsTechnologies', formData.toolsTechnologies.trim());
      data.append('implementationApproach', formData.implementationApproach.trim());
      data.append('technicalArchitecture', formData.technicalArchitecture.trim());
      if (formData.driveLink.trim()) {
        data.append('driveLink', formData.driveLink.trim());
      }
      if (selectedFile) {
        data.append('document', selectedFile);
      }

      let res;
      if (subData) {
        res = await submissionService.editRound2(data);
      } else {
        res = await submissionService.submitRound2(data);
      }

      if (res.success) {
        toast.success(res.message || 'Round 2 technical details saved successfully!');
        setSelectedFile(null);
        setIsEditing(false);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit Round 2 details.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-8 h-8 animate-spin text-indigo-600" />
          <p className="text-sm text-slate-500 font-medium">Checking Round 2 status...</p>
        </div>
      </div>
    );
  }

  const { paymentStatus, isLeader } = paymentData || {};
  const isPaymentVerified = paymentStatus === 'Verified';

  // ── 1. Locked State: Payment Not Verified ─────────────────────────────────────
  if (!isPaymentVerified) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl p-8 sm:p-12 border border-slate-200 text-center space-y-5 shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-100 shadow-sm">
            <Lock className="w-8 h-8" />
          </div>

          <div className="max-w-md mx-auto space-y-2">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Round 2 is Currently Locked
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Access to Round 2 Technical Implementation requires verified registration payment.
              {paymentStatus === 'Submitted' && ' Your payment proof is currently under review by administrators.'}
              {paymentStatus === 'Pending' && ' Please complete your team registration fee to unlock this stage.'}
              {paymentStatus === 'Rejected' && ' Your previous payment proof was rejected. Please resubmit.'}
              {paymentStatus === 'Not Required' && ' Teams will be invited to pay once Round 1 evaluations are published.'}
            </p>
          </div>

          <div className="pt-2">
            <Link
              to="/student/payment"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition shadow-sm"
            >
              <span>View Payment Status</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ── 2. Unlocked State: Round 2 Portal ─────────────────────────────────────────
  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      {/* Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-800">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
                <Code2 className="w-5 h-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Round 2: Technical Implementation</h1>
            </div>
            <p className="text-sm text-slate-400">
              Submit your technical stack, architecture diagrams, and implementation approach.
            </p>
          </div>

          {subData && (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              <CheckCircle2 className="w-4 h-4" />
              {subData.status || 'Under Review'}
            </span>
          )}
        </div>
      </div>

      {/* Mentor Feedback Section if present */}
      {subData?.mentorFeedback?.length > 0 && (
        <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-indigo-600" />
            <span>Faculty Mentor Feedback (Round 2)</span>
          </h2>
          <div className="space-y-2.5">
            {subData.mentorFeedback.map((fb, idx) => (
              <div key={idx} className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">{fb.mentor?.fullName || 'Faculty Mentor'}</span>
                  <span>{new Date(fb.givenAt).toLocaleString('en-IN')}</span>
                </div>
                <p className="text-xs text-slate-800 leading-relaxed">{fb.comment}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Submission Form / View */}
      <div className="bg-white rounded-xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Cpu className="w-5 h-5 text-indigo-600" />
            <span>{subData && !isEditing ? 'Submitted Architecture Details' : 'Technical Specification Form'}</span>
          </h2>
          {subData && !isEditing && isLeader && (
            <button
              onClick={() => setIsEditing(true)}
              className="text-xs font-bold text-indigo-600 hover:underline"
            >
              Edit Submission
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Row 1: Languages & Frameworks */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Programming Languages <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                disabled={subData && !isEditing}
                required
                value={formData.languages}
                onChange={(e) => setFormData({ ...formData, languages: e.target.value })}
                placeholder="e.g. Python, TypeScript, C++"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Frameworks & Libraries <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                disabled={subData && !isEditing}
                required
                value={formData.frameworks}
                onChange={(e) => setFormData({ ...formData, frameworks: e.target.value })}
                placeholder="e.g. React, PyTorch, FastAPI, Tailwind CSS"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>
          </div>

          {/* Tools & Technologies */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">
              Tools, Databases & Infrastructure <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              disabled={subData && !isEditing}
              required
              value={formData.toolsTechnologies}
              onChange={(e) => setFormData({ ...formData, toolsTechnologies: e.target.value })}
              placeholder="e.g. MongoDB Atlas, Redis, Docker, GCP Cloud Run, Git"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 disabled:bg-slate-50 disabled:text-slate-600"
            />
          </div>

          {/* Implementation Approach */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">
              Implementation Approach & Methodology <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={4}
              disabled={subData && !isEditing}
              required
              value={formData.implementationApproach}
              onChange={(e) => setFormData({ ...formData, implementationApproach: e.target.value })}
              placeholder="Describe your execution plan, module breakdown, algorithm design, and data pipeline flow..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 disabled:bg-slate-50 disabled:text-slate-600"
            />
          </div>

          {/* Technical Architecture */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">
              System Architecture & Component Flow <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={4}
              disabled={subData && !isEditing}
              required
              value={formData.technicalArchitecture}
              onChange={(e) => setFormData({ ...formData, technicalArchitecture: e.target.value })}
              placeholder="Explain system topology, client-server interaction, state management, and security guards..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 disabled:bg-slate-50 disabled:text-slate-600"
            />
          </div>

          {/* Live Repository / Demo URL */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">
              Git Repository or Live Demo URL <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <input
              type="url"
              disabled={subData && !isEditing}
              value={formData.driveLink}
              onChange={(e) => setFormData({ ...formData, driveLink: e.target.value })}
              placeholder="https://github.com/organization/project or deployed demo link"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 disabled:bg-slate-50 disabled:text-slate-600"
            />
          </div>

          {/* Document Upload / Existing File */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700">
              Architecture Document / Technical Presentation Archive
            </label>

            {subData?.files && subData.files.length > 0 && !isEditing && (
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <FileText className="w-4 h-4 text-indigo-600" />
                  <span className="text-xs font-medium text-slate-800">{subData.files[0].originalName}</span>
                </div>
                <a
                  href={`/api/submissions/${subData._id}/document`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-indigo-600 hover:underline flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>
              </div>
            )}

            {(!subData || isEditing) && (
              <div className="border-2 border-dashed border-slate-200 rounded-xl p-5 text-center hover:border-indigo-400 transition bg-slate-50/50">
                {selectedFile ? (
                  <div className="flex items-center justify-center gap-3">
                    <FileText className="w-5 h-5 text-indigo-600" />
                    <span className="text-xs font-bold text-slate-800">{selectedFile.name}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedFile(null)}
                      className="text-xs text-rose-600 hover:underline font-semibold"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <label htmlFor="round2-doc" className="cursor-pointer block space-y-2">
                    <Upload className="w-6 h-6 text-indigo-600 mx-auto" />
                    <div className="text-xs text-slate-600">
                      <span className="font-semibold text-indigo-600 hover:underline">Upload technical document</span> (PDF, PPTX, DOCX, ZIP)
                    </div>
                    <p className="text-[11px] text-slate-400">Maximum allowed file size: 25 MB</p>
                  </label>
                )}
                <input
                  id="round2-doc"
                  type="file"
                  accept=".pdf,.pptx,.docx,.doc,.ppt,.zip"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
            )}
          </div>

          {/* Form Actions */}
          {(!subData || isEditing) && (
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              {isEditing && (
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition shadow-sm"
              >
                {submitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Saving Round 2...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>{subData ? 'Update Round 2' : 'Submit Round 2 Technical Details'}</span>
                  </>
                )}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
