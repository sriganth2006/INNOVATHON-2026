import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  FileText,
  Upload,
  AlertCircle,
  CheckCircle,
  Clock,
  ArrowLeft,
  XCircle,
  QrCode,
  DollarSign,
  Eye,
  Download,
  RefreshCw,
  Info,
  ShieldCheck,
  Check
} from 'lucide-react';
import submissionService from '../../services/submissionService';
import paymentService from '../../services/paymentService';
import { useAuth } from '../../context/AuthContext';

const Round2Submission = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Eligibility & Round 2 context
  const [isEligible, setIsEligible] = useState(false);
  const [ineligibilityReason, setIneligibilityReason] = useState('');
  const [team, setTeam] = useState(null);
  const [existingSubmission, setExistingSubmission] = useState(null);
  const [existingPayment, setExistingPayment] = useState(null);
  const [config, setConfig] = useState(null);

  // Files & inputs
  const [pdfFile, setPdfFile] = useState(null);
  const [screenshotFile, setScreenshotFile] = useState(null);
  const [screenshotPreview, setScreenshotPreview] = useState(null);
  const [comments, setComments] = useState('');
  const [isEditMode, setIsEditMode] = useState(false);

  // QR preview modal / full screenshot modal
  const [showQrModal, setShowQrModal] = useState(false);
  const [showScreenshotModal, setShowScreenshotModal] = useState(false);

  // QR code blob & loading state
  const [qrBlobUrl, setQrBlobUrl] = useState(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState(false);
  const qrBlobUrlRef = useRef(null);
  qrBlobUrlRef.current = qrBlobUrl;

  const pdfInputRef = useRef(null);
  const screenshotInputRef = useRef(null);

  // Fetch status callback for initial load & automatic sync (8s polling)
  const fetchStatus = useCallback(async (isBackground = false) => {
    if (!isBackground) setLoading(true);
    try {
      const response = await submissionService.getMyTeamRound2Submission();
      if (response && response.success) {
        const { isEligible, ineligibilityReason, team, submission, payment, config } = response.data;
        setIsEligible(Boolean(isEligible));
        setIneligibilityReason(ineligibilityReason || '');
        setTeam(team || null);
        setExistingSubmission(submission || null);
        setExistingPayment(payment || null);
        setConfig(config || null);
        if (submission?.comments && !isEditMode) {
          setComments(submission.comments);
        }
      }
    } catch (err) {
      if (!isBackground) {
        setErrorMessage(err.response?.data?.message || err.message || 'Failed to load Round 2 status');
      }
    } finally {
      if (!isBackground) setLoading(false);
    }
  }, [isEditMode]);

  useEffect(() => {
    fetchStatus();

    // Auto-refresh every 8 seconds in background
    const interval = setInterval(() => {
      fetchStatus(true);
    }, 8000);

    // Refresh when user returns to tab
    const handleFocus = () => {
      fetchStatus(true);
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
    };
  }, [fetchStatus]);

  // Clean up object URLs
  useEffect(() => {
    return () => {
      if (screenshotPreview && screenshotPreview.startsWith('blob:')) {
        URL.revokeObjectURL(screenshotPreview);
      }
    };
  }, [screenshotPreview]);

  // Fetch active payment QR code as an authenticated Blob
  const fetchQrBlob = useCallback(async () => {
    setQrLoading(true);
    setQrError(false);
    try {
      const res = await paymentService.getPaymentQrBlob();
      const blob = new Blob([res.data], {
        type: res.headers?.['content-type'] || 'image/png',
      });
      const objectUrl = URL.createObjectURL(blob);
      setQrBlobUrl((prevUrl) => {
        if (prevUrl) URL.revokeObjectURL(prevUrl);
        return objectUrl;
      });
    } catch (err) {
      console.error('[ROUND 2 QR LOAD ERROR]', err);
      setQrError(true);
    } finally {
      setQrLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchQrBlob();
    return () => {
      if (qrBlobUrlRef.current) {
        URL.revokeObjectURL(qrBlobUrlRef.current);
      }
    };
  }, [fetchQrBlob]);

  // Handle PDF file selection
  const handlePdfChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMessage('Please select a valid PDF document.');
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      setErrorMessage('Proposal PDF size must not exceed 25 MB.');
      return;
    }

    setErrorMessage('');
    setPdfFile(file);
  };

  // Handle Screenshot file selection
  const handleScreenshotChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setErrorMessage('Please select a valid image (JPEG, PNG, or WebP) for the payment screenshot.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage('Payment screenshot size must not exceed 5 MB.');
      return;
    }

    setErrorMessage('');
    setScreenshotFile(file);
    const objectUrl = URL.createObjectURL(file);
    setScreenshotPreview(objectUrl);
  };

  // Submit / Edit handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!isEditMode && !existingSubmission) {
      if (!pdfFile) {
        setErrorMessage('Round 2 proposal PDF document is required.');
        return;
      }
      if (!screenshotFile) {
        setErrorMessage('Payment confirmation screenshot is required.');
        return;
      }
    } else {
      // Editing
      if (!pdfFile && !screenshotFile && comments === (existingSubmission?.comments || '')) {
        setErrorMessage('No changes were made to the submission.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      if (pdfFile) {
        formData.append('document', pdfFile);
      }
      if (screenshotFile) {
        formData.append('screenshot', screenshotFile);
      }
      if (comments) {
        formData.append('comments', comments);
      }

      let response;
      if (existingSubmission && isEditMode) {
        response = await submissionService.editRound2(formData);
      } else {
        response = await submissionService.submitRound2(formData);
      }

      if (response && response.success) {
        setSuccessMessage(response.message || 'Round 2 proposal and payment submitted successfully!');
        setIsEditMode(false);
        setPdfFile(null);
        setScreenshotFile(null);
        setScreenshotPreview(null);
        await fetchStatus();
      } else {
        setErrorMessage(response?.message || 'Submission could not be completed.');
      }
    } catch (err) {
      setErrorMessage(err.response?.data?.message || err.message || 'An error occurred during submission.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!existingSubmission?._id) return;
    try {
      await submissionService.downloadProposal(existingSubmission._id, existingSubmission.fileName || 'Round2_Proposal.pdf');
    } catch (err) {
      setErrorMessage('Failed to download PDF proposal.');
    }
  };

  const handleDownloadScreenshot = async () => {
    if (!existingSubmission?._id) return;
    try {
      await submissionService.downloadScreenshot(existingSubmission._id, 'Payment_Screenshot.png');
    } catch (err) {
      setErrorMessage('Failed to download payment screenshot.');
    }
  };

  const paymentAmount = config?.amount || 1500;
  const upiId = config?.upiId || 'innovathon2026@upi';
  const instructions = config?.instructions || 'Pay the registration fee using UPI QR and take a screenshot.';

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0F172A] text-slate-100 flex items-center justify-center p-4">
        <div className="flex items-center space-x-3 text-cyan-400">
          <RefreshCw className="w-6 h-6 animate-spin" />
          <span className="font-medium text-lg">Loading Round 2 details...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0F172A] text-slate-100 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Navigation & Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <Link
              to="/student/submissions"
              className="inline-flex items-center text-sm text-cyan-400 hover:text-cyan-300 font-medium mb-2 transition-colors"
            >
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to Submissions
            </Link>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-3">
              Round 2: Detailed Idea & Payment Submission
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Submit your detailed project proposal PDF and payment proof together for review.
            </p>
          </div>

          {team && (
            <div className="bg-[#151E34] border border-slate-800 rounded-xl px-4 py-2.5 text-right sm:text-left shadow-sm">
              <span className="text-xs text-slate-400 uppercase tracking-wider block">Team</span>
              <span className="text-sm font-semibold text-white">{team.name}</span>
              <span className="text-xs text-slate-400 block font-mono">{team.teamCode || team._id}</span>
            </div>
          )}
        </div>

        {/* Global Alerts */}
        {errorMessage && (
          <div className="p-4 bg-red-950/40 border border-red-800/60 rounded-xl text-red-200 flex items-start space-x-3">
            <AlertCircle className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
            <div className="text-sm">{errorMessage}</div>
          </div>
        )}
        {successMessage && (
          <div className="p-4 bg-emerald-950/40 border border-emerald-800/60 rounded-xl text-emerald-200 flex items-start space-x-3">
            <CheckCircle className="w-5 h-5 text-emerald-400 mt-0.5 flex-shrink-0" />
            <div className="text-sm">{successMessage}</div>
          </div>
        )}

        {/* Eligibility Check: If team is NOT shortlisted in Round 1 */}
        {!isEligible ? (
          <div className="bg-[#151E34] border border-amber-900/50 rounded-2xl p-8 text-center space-y-5">
            <div className="w-16 h-16 bg-amber-500/10 border border-amber-500/20 rounded-full flex items-center justify-center mx-auto text-amber-400">
              <AlertCircle className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-white">Round 2 Submission Locked</h2>
              <p className="text-slate-300 text-sm max-w-lg mx-auto">
                {ineligibilityReason ||
                  'Your team has not been shortlisted for Round 2 yet. Round 2 submission is exclusively open to teams shortlisted from Round 1 evaluation.'}
              </p>
            </div>
            <div className="pt-2">
              <Link
                to="/student/dashboard"
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-medium text-white transition-all shadow"
              >
                Return to Student Dashboard
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Shortlisted Banner */}
            <div className="bg-gradient-to-r from-emerald-950/40 via-[#151E34] to-cyan-950/30 border border-emerald-800/40 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center space-x-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 flex-shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-emerald-300">Round 1 Shortlisted Team</h3>
                  <p className="text-xs text-slate-300">
                    Your team successfully qualified for Round 2. Pay the registration fee and upload your proposal PDF.
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold uppercase tracking-wider">
                Eligible for Round 2
              </div>
            </div>

            {/* Rejection Warning if previously rejected by Admin */}
            {existingSubmission?.status === 'Not Selected' && (
              <div className="bg-red-950/40 border border-red-800/60 rounded-2xl p-5 space-y-2">
                <div className="flex items-center space-x-2 text-red-400 font-semibold text-sm">
                  <XCircle className="w-5 h-5" />
                  <span>Proposal Review Outcome: Not Selected for Grand Finale</span>
                </div>
                {existingSubmission.rejectionReason && (
                  <p className="text-xs text-red-200 pl-7">
                    <strong className="text-red-300">Feedback / Reason:</strong> {existingSubmission.rejectionReason}
                  </p>
                )}
              </div>
            )}

            {/* If Already Submitted and NOT in Edit Mode -> Display Summary */}
            {existingSubmission && !isEditMode ? (
              <div className="bg-[#151E34] border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-cyan-400">Status</span>
                    <h2 className="text-xl font-bold text-white mt-0.5">Round 2 Submission Received</h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Submitted on {new Date(existingSubmission.updatedAt || existingSubmission.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider border ${
                        existingSubmission.status === 'Shortlisted' || existingSubmission.status === 'Selected'
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                          : existingSubmission.status === 'Not Selected'
                          ? 'bg-red-500/10 border-red-500/30 text-red-400'
                          : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5 mr-1.5" />
                      {existingSubmission.status === 'Shortlisted' || existingSubmission.status === 'Selected'
                        ? 'Shortlisted for Grand Finale'
                        : existingSubmission.status === 'Not Selected'
                        ? 'Not Selected'
                        : 'Under Admin Review'}
                    </span>
                  </div>
                </div>

                {/* Submitted Files Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Proposal PDF Card */}
                  <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4">
                    <div className="flex items-start space-x-3.5">
                      <div className="w-10 h-10 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 flex-shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-xs text-slate-400 block font-medium uppercase tracking-wider">
                          Project Proposal PDF
                        </span>
                        <p className="text-sm font-semibold text-white truncate mt-0.5">
                          {existingSubmission.fileName || 'Round 2 Proposal Document'}
                        </p>
                        {existingSubmission.fileSize && (
                          <span className="text-xs text-slate-500 block mt-0.5">
                            {(existingSubmission.fileSize / (1024 * 1024)).toFixed(2)} MB
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleDownloadPdf}
                      className="w-full inline-flex items-center justify-center space-x-2 py-2 px-3 bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-semibold rounded-lg border border-slate-700 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Proposal PDF</span>
                    </button>
                  </div>

                  {/* Payment Proof Card */}
                  <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4">
                    <div className="flex items-start space-x-3.5">
                      <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 flex-shrink-0">
                        <CheckCircle className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-xs text-slate-400 block font-medium uppercase tracking-wider">
                          Payment Proof Screenshot
                        </span>
                        <p className="text-sm font-semibold text-white truncate mt-0.5">
                          {existingPayment?.paymentScreenshot?.fileName ||
                            existingSubmission.paymentScreenshot?.fileName ||
                            'Payment_Receipt_Screenshot.png'}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs text-emerald-400 font-medium">₹{paymentAmount}</span>
                          <span className="text-xs text-slate-400">•</span>
                          <span className="text-xs text-slate-400">
                            Status: {existingPayment?.status || 'Submitted'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadScreenshot}
                        className="flex-1 inline-flex items-center justify-center space-x-2 py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download Screenshot</span>
                      </button>
                    </div>
                  </div>
                </div>

                {existingSubmission.comments && (
                  <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-4">
                    <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-1">
                      Submitted Notes
                    </span>
                    <p className="text-xs text-slate-300 whitespace-pre-wrap">{existingSubmission.comments}</p>
                  </div>
                )}

                {/* Edit Action if allowed before deadline */}
                <div className="flex justify-end pt-2 border-t border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => setIsEditMode(true)}
                    className="inline-flex items-center px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition-all shadow"
                  >
                    Edit / Re-upload Files
                  </button>
                </div>
              </div>
            ) : (
              /* Submission Form (New or Edit Mode) */
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* PART A: Payment Instructions & QR */}
                <div className="bg-[#151E34] border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                    <div className="flex items-center space-x-3">
                      <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
                        <DollarSign className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-lg font-bold text-white">Step 1: Complete Round 2 Registration Payment</h2>
                        <p className="text-xs text-slate-400">Scan QR code or use UPI ID to transfer ₹{paymentAmount}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-slate-400 block uppercase">Registration Fee</span>
                      <span className="text-lg font-bold text-cyan-400">₹{paymentAmount}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                    {/* QR Code Container */}
                    <div className="flex flex-col items-center justify-center p-4 bg-[#0F172A] rounded-xl border border-slate-800">
                      {qrLoading ? (
                        <div className="w-40 h-40 flex flex-col items-center justify-center bg-slate-800/60 rounded-lg border border-slate-700 text-slate-400 gap-2">
                          <RefreshCw className="w-6 h-6 animate-spin text-cyan-400" />
                          <span className="text-xs font-medium">Loading QR...</span>
                        </div>
                      ) : qrBlobUrl && !qrError ? (
                        <div
                          className="relative group cursor-pointer"
                          onClick={() => setShowQrModal(true)}
                          title="Click to expand QR Code"
                        >
                          <img
                            src={qrBlobUrl}
                            alt="Payment QR Code"
                            className="w-40 h-40 object-contain rounded-lg border border-slate-700 bg-white p-2 transition-transform group-hover:scale-105"
                            onError={() => setQrError(true)}
                          />
                          <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 flex items-center justify-center rounded-lg transition-opacity">
                            <Eye className="w-6 h-6 text-white" />
                          </div>
                        </div>
                      ) : (
                        <div className="w-40 h-40 flex flex-col items-center justify-center bg-slate-800/60 rounded-lg border border-dashed border-rose-500/40 text-slate-400 p-2 text-center">
                          <AlertCircle className="w-8 h-8 text-rose-400 mb-1" />
                          <span className="text-xs font-semibold text-rose-300">QR Unavailable</span>
                          <button
                            type="button"
                            onClick={fetchQrBlob}
                            className="mt-2 text-[11px] text-cyan-400 hover:underline flex items-center gap-1"
                          >
                            <RefreshCw className="w-3 h-3" /> Retry
                          </button>
                        </div>
                      )}
                      <span className="text-[11px] text-slate-400 mt-2 text-center">Scan to Pay via any UPI App</span>
                    </div>

                    {/* Payment Info */}
                    <div className="md:col-span-2 space-y-3.5">
                      <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-slate-400 uppercase font-medium">Official UPI ID</span>
                          <span className="text-xs font-mono font-bold text-cyan-300">{upiId}</span>
                        </div>
                        <div className="flex items-center justify-between border-t border-slate-800/80 pt-2">
                          <span className="text-xs text-slate-400 uppercase font-medium">Amount to Pay</span>
                          <span className="text-sm font-bold text-emerald-400">₹{paymentAmount}</span>
                        </div>
                      </div>

                      <div className="text-xs text-slate-300 space-y-1.5 bg-slate-900/50 p-3.5 rounded-xl border border-slate-800/80">
                        <div className="font-semibold text-cyan-300 flex items-center gap-1.5">
                          <Info className="w-4 h-4 text-cyan-400" /> Instructions for Payment:
                        </div>
                        <p className="leading-relaxed text-slate-300">{instructions}</p>
                        <p className="text-slate-400">
                          After making the transfer, take a clear screenshot showing the transaction ID, amount, and
                          date/time, then upload it below alongside your project proposal PDF.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* PART B: Combined Upload Section */}
                <div className="bg-[#151E34] border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xl">
                  <div className="flex items-center space-x-3 border-b border-slate-800 pb-4">
                    <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
                      <Upload className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-white">Step 2: Upload Proposal PDF & Payment Screenshot</h2>
                      <p className="text-xs text-slate-400">Both files are submitted together for unified admin evaluation</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* File 1: Round 2 Proposal PDF */}
                    <div className="space-y-3">
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                        1. Project Proposal PDF <span className="text-cyan-400">*</span>
                      </label>

                      <div
                        onClick={() => pdfInputRef.current?.click()}
                        className={`cursor-pointer border-2 border-dashed rounded-xl p-5 text-center transition-all flex flex-col items-center justify-center min-h-[180px] ${
                          pdfFile
                            ? 'border-cyan-500/60 bg-cyan-950/10'
                            : 'border-slate-700 hover:border-slate-600 bg-[#0F172A]'
                        }`}
                      >
                        <input
                          ref={pdfInputRef}
                          type="file"
                          accept=".pdf,application/pdf"
                          onChange={handlePdfChange}
                          className="hidden"
                        />

                        {pdfFile ? (
                          <div className="space-y-2">
                            <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 mx-auto">
                              <FileText className="w-6 h-6" />
                            </div>
                            <p className="text-xs font-semibold text-white truncate max-w-[200px]">{pdfFile.name}</p>
                            <span className="text-[11px] text-cyan-400 font-medium block">
                              {(pdfFile.size / (1024 * 1024)).toFixed(2)} MB • Ready to upload
                            </span>
                            <span className="text-[10px] text-slate-400 underline block">Click to change PDF</span>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="w-12 h-12 rounded-xl bg-slate-800/80 border border-slate-700 flex items-center justify-center text-slate-400 mx-auto">
                              <FileText className="w-6 h-6" />
                            </div>
                            <p className="text-xs font-medium text-slate-300">
                              <span className="text-cyan-400 font-semibold">Click to select PDF</span> or drag & drop
                            </p>
                            <span className="text-[11px] text-slate-500 block">PDF document only (max 25 MB)</span>
                            {isEditMode && existingSubmission?.fileName && (
                              <span className="text-[10px] text-slate-400 block pt-1">
                                Current file: {existingSubmission.fileName}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* File 2: Payment Proof Screenshot */}
                    <div className="space-y-3">
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                        2. Payment Proof Screenshot <span className="text-cyan-400">*</span>
                      </label>

                      <div
                        onClick={() => screenshotInputRef.current?.click()}
                        className={`cursor-pointer border-2 border-dashed rounded-xl p-5 text-center transition-all flex flex-col items-center justify-center min-h-[180px] ${
                          screenshotFile
                            ? 'border-emerald-500/60 bg-emerald-950/10'
                            : 'border-slate-700 hover:border-slate-600 bg-[#0F172A]'
                        }`}
                      >
                        <input
                          ref={screenshotInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleScreenshotChange}
                          className="hidden"
                        />

                        {screenshotPreview ? (
                          <div className="space-y-2 flex flex-col items-center">
                            <img
                              src={screenshotPreview}
                              alt="Screenshot Preview"
                              className="w-24 h-24 object-cover rounded-lg border border-emerald-500/40"
                            />
                            <p className="text-xs font-semibold text-white truncate max-w-[200px]">
                              {screenshotFile?.name}
                            </p>
                            <span className="text-[11px] text-emerald-400 font-medium block">
                              {((screenshotFile?.size || 0) / (1024 * 1024)).toFixed(2)} MB • Ready
                            </span>
                            <span className="text-[10px] text-slate-400 underline block">Click to change image</span>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="w-12 h-12 rounded-xl bg-slate-800/80 border border-slate-700 flex items-center justify-center text-slate-400 mx-auto">
                              <Upload className="w-6 h-6" />
                            </div>
                            <p className="text-xs font-medium text-slate-300">
                              <span className="text-cyan-400 font-semibold">Click to select screenshot</span>
                            </p>
                            <span className="text-[11px] text-slate-500 block">PNG, JPEG, or WebP (max 5 MB)</span>
                            {isEditMode && existingPayment?.paymentScreenshot?.fileName && (
                              <span className="text-[10px] text-slate-400 block pt-1">
                                Current receipt: {existingPayment.paymentScreenshot.fileName}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Notes / Comments */}
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Additional Notes / Transaction Details (Optional)
                    </label>
                    <textarea
                      rows={3}
                      value={comments}
                      onChange={(e) => setComments(e.target.value)}
                      placeholder="e.g., UTR / Transaction ID, remarks on architecture, or any questions for the organizers..."
                      className="w-full bg-[#0F172A] border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition-colors"
                    />
                  </div>

                  {/* Submit / Cancel Actions */}
                  <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-4 border-t border-slate-800">
                    {isEditMode && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsEditMode(false);
                          setPdfFile(null);
                          setScreenshotFile(null);
                          setScreenshotPreview(null);
                        }}
                        className="w-full sm:w-auto px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl border border-slate-700 transition-colors"
                      >
                        Cancel Edit
                      </button>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-6 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-bold rounded-xl transition-all shadow-lg shadow-cyan-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {submitting ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Submitting Round 2 Proposal...</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-4 h-4" />
                          <span>{isEditMode ? 'Update Round 2 Submission' : 'Submit Proposal & Payment Proof'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </>
        )}
      </div>

      {/* QR Code Modal */}
      {showQrModal && qrBlobUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="bg-[#151E34] border border-slate-800 rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white">Payment UPI QR Code</h3>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="text-slate-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>
            <div className="bg-white p-4 rounded-xl flex items-center justify-center shadow-inner">
              <img src={qrBlobUrl} alt="Full QR Code" className="w-64 h-64 object-contain" />
            </div>
            <div className="text-center space-y-1">
              <p className="text-xs font-mono font-semibold text-cyan-400">{upiId}</p>
              <p className="text-xs text-slate-400">Amount: ₹{paymentAmount}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Round2Submission;
