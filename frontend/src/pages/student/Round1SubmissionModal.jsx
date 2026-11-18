/**
 * Round1SubmissionModal.jsx — Modal component for Round 1 concept submission & editing.
 */

import React, { useState, useEffect } from 'react';
import submissionService from '../../services/submissionService';
import { toast } from 'react-hot-toast';
import {
  FileText,
  Upload,
  Link as LinkIcon,
  AlertTriangle,
  CheckCircle2,
  X,
  Lock,
  Layers,
  Info,
} from 'lucide-react';

export default function Round1SubmissionModal({
  isOpen,
  onClose,
  existingSubmission,
  onSuccess,
}) {
  const isEditMode = !!existingSubmission;

  const [form, setForm] = useState({
    title: '',
    abstract: '',
    problemStatement: '',
    proposedSolution: '',
    techStack: '',
    driveLink: '',
  });

  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (existingSubmission) {
      setForm({
        title: existingSubmission.title || '',
        abstract: existingSubmission.abstract || '',
        problemStatement: existingSubmission.problemStatement || '',
        proposedSolution: existingSubmission.proposedSolution || '',
        techStack: existingSubmission.techStack || '',
        driveLink: existingSubmission.driveLink || '',
      });
      setFile(null);
    } else {
      setForm({
        title: '',
        abstract: '',
        problemStatement: '',
        proposedSolution: '',
        techStack: '',
        driveLink: '',
      });
      setFile(null);
    }
  }, [existingSubmission, isOpen]);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const selected = e.target.files[0];
    if (!selected) {
      setFile(null);
      return;
    }

    if (!selected.name.toLowerCase().endsWith('.pdf')) {
      toast.error('Only PDF documents (.pdf) are permitted.');
      e.target.value = '';
      return;
    }

    if (selected.size > 10 * 1024 * 1024) {
      toast.error('File size exceeds the 10 MB limit.');
      e.target.value = '';
      return;
    }

    setFile(selected);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Check that at least one document source exists
    const hasPdf = !!file;
    const hasExistingPdf = isEditMode && existingSubmission.files?.length > 0;
    const hasDrive = !!form.driveLink.trim();

    if (!hasPdf && !hasExistingPdf && !hasDrive) {
      toast.error('At least one concept document source is required: upload a PDF document (max 10 MB) or provide a Google Drive link.');
      return;
    }

    const formData = new FormData();
    formData.append('title', form.title.trim());
    formData.append('abstract', form.abstract.trim());
    formData.append('problemStatement', form.problemStatement.trim());
    formData.append('proposedSolution', form.proposedSolution.trim());
    formData.append('techStack', form.techStack.trim());
    if (form.driveLink.trim()) {
      formData.append('driveLink', form.driveLink.trim());
    }
    if (file) {
      formData.append('document', file);
    }

    setSubmitting(true);
    try {
      let res;
      if (isEditMode) {
        res = await submissionService.editRound1(formData);
      } else {
        res = await submissionService.submitRound1(formData);
      }

      if (res.success) {
        toast.success(res.message || 'Submission saved successfully!');
        if (onSuccess) onSuccess();
        onClose();
      } else {
        toast.error(res.message || 'Submission failed');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl my-8">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-1">
              <FileText className="w-3.5 h-3.5" />
              <span>Round 1 Submission</span>
            </div>
            <h3 className="text-xl font-bold text-white">
              {isEditMode ? 'Edit Concept Submission' : 'Submit Round 1 Concept'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Warning / Notice Banner */}
        {!isEditMode ? (
          <div className="mt-4 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-start space-x-2.5">
            <Lock className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Team Roster Lock Notice:</span> Submitting your concept locks your team roster. You will not be able to add or remove members after submitting.
            </div>
          </div>
        ) : (
          <div className="mt-4 p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs flex items-start space-x-2.5">
            <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Submission Revision:</span> Updating your concept resets status to <strong>Under Review</strong>. Previous mentor feedback remains preserved in your review history.
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-xs">
          {/* Project Title */}
          <div>
            <label className="block font-semibold uppercase text-slate-400 mb-1">
              Project Title *
            </label>
            <input
              type="text"
              required
              minLength={5}
              maxLength={150}
              placeholder="e.g. AI-Powered Smart Microgrid Monitoring System"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Abstract */}
          <div>
            <label className="block font-semibold uppercase text-slate-400 mb-1">
              Executive Abstract * (50–1000 characters)
            </label>
            <textarea
              required
              rows={3}
              minLength={50}
              maxLength={1000}
              placeholder="Provide a concise summary of the concept, objectives, and targeted benefits..."
              value={form.abstract}
              onChange={(e) => setForm({ ...form, abstract: e.target.value })}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="text-right text-[10px] text-slate-500 mt-1">
              {form.abstract.length}/1000 characters
            </div>
          </div>

          {/* Problem Statement */}
          <div>
            <label className="block font-semibold uppercase text-slate-400 mb-1">
              Problem Statement * (50–2000 characters)
            </label>
            <textarea
              required
              rows={4}
              minLength={50}
              maxLength={2000}
              placeholder="Describe the real-world problem, context, and current limitations being addressed..."
              value={form.problemStatement}
              onChange={(e) => setForm({ ...form, problemStatement: e.target.value })}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="text-right text-[10px] text-slate-500 mt-1">
              {form.problemStatement.length}/2000 characters
            </div>
          </div>

          {/* Proposed Solution */}
          <div>
            <label className="block font-semibold uppercase text-slate-400 mb-1">
              Proposed Solution & Innovation * (50–2000 characters)
            </label>
            <textarea
              required
              rows={4}
              minLength={50}
              maxLength={2000}
              placeholder="Detail your solution, technical architecture, uniqueness, and feasibility..."
              value={form.proposedSolution}
              onChange={(e) => setForm({ ...form, proposedSolution: e.target.value })}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="text-right text-[10px] text-slate-500 mt-1">
              {form.proposedSolution.length}/2000 characters
            </div>
          </div>

          {/* Tech Stack */}
          <div>
            <label className="block font-semibold uppercase text-slate-400 mb-1">
              Technology Stack * (5–500 characters)
            </label>
            <input
              type="text"
              required
              minLength={5}
              maxLength={500}
              placeholder="e.g. React, Node.js, Express, MongoDB, PyTorch, Docker, ESP32"
              value={form.techStack}
              onChange={(e) => setForm({ ...form, techStack: e.target.value })}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Concept Document Upload */}
          <div className="pt-2 border-t border-slate-800">
            <label className="block font-semibold uppercase text-slate-400 mb-1">
              Concept Document (PDF, Maximum 10 MB)
            </label>
            <div className="border-2 border-dashed border-slate-700 rounded-xl p-4 text-center hover:border-indigo-500/50 transition">
              <Upload className="w-6 h-6 mx-auto text-slate-400 mb-2" />
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileChange}
                className="text-xs text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-600 file:text-white hover:file:bg-indigo-500 cursor-pointer"
              />
              {file && (
                <p className="mt-2 text-xs font-semibold text-emerald-400 flex items-center justify-center">
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                  Selected: {file.name} ({(file.size / (1024 * 1024)).toFixed(2)} MB)
                </p>
              )}
              {isEditMode && existingSubmission.files?.length > 0 && !file && (
                <p className="mt-2 text-[11px] text-slate-400">
                  Currently submitted: <span className="text-white">{existingSubmission.files[0].originalName}</span>. Leave unselected to keep existing document.
                </p>
              )}
            </div>
          </div>

          {/* Google Drive Link */}
          <div>
            <label className="block font-semibold uppercase text-slate-400 mb-1">
              Google Drive Link (Alternative / Secondary Source)
            </label>
            <div className="relative">
              <LinkIcon className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="url"
                placeholder="https://drive.google.com/file/d/.../view or https://docs.google.com/..."
                value={form.driveLink}
                onChange={(e) => setForm({ ...form, driveLink: e.target.value })}
                className="w-full pl-9 pr-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <p className="mt-1.5 text-[11px] text-amber-400/90 leading-relaxed">
              <strong>Important Sharing Requirement:</strong> Set sharing permissions to <em>'Anyone with the link can view'</em> (or share with your mentor). A valid link format does not guarantee evaluator access.
            </p>
          </div>

          {/* Submit Actions */}
          <div className="pt-4 flex items-center justify-end space-x-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold transition shadow-lg shadow-indigo-600/30 flex items-center space-x-2"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{submitting ? 'Saving...' : isEditMode ? 'Save Changes' : 'Submit Concept'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
