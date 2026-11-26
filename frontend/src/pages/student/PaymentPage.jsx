/**
 * PaymentPage.jsx — Student Payment Portal for Shortlisted Hackathon Teams:
 * One-time team registration fee of ₹1,500 (per team, not per student).
 * Required strictly after Round 1 shortlisting and before Round 2 begins.
 * No additional payment is required for Round 2 or Round 3.
 * Theme: Sky Blue & White modern, minimal, premium design.
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import paymentService from '../../services/paymentService';
import { toast } from 'react-hot-toast';
import {
  CreditCard,
  QrCode,
  CheckCircle2,
  Clock,
  XCircle,
  Copy,
  Check,
  ArrowRight,
  RefreshCw,
  FileText,
  ShieldCheck,
  Users,
  AlertCircle,
  ChevronRight,
  Info,
  Lock,
} from 'lucide-react';

export default function PaymentPage() {
  const [loading, setLoading] = useState(true);
  const [paymentData, setPaymentData] = useState(null);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [qrBlobUrl, setQrBlobUrl] = useState(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState(false);

  const fetchPaymentDetails = async () => {
    setLoading(true);
    try {
      const res = await paymentService.getMyTeamPayment();
      if (res.success) {
        setPaymentData(res.data);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load payment details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPaymentDetails();
  }, []);

  useEffect(() => {
    let active = true;
    let objectUrl = null;

    if (paymentData?.hasQr) {
      setQrLoading(true);
      setQrError(false);
      paymentService
        .getPaymentQrBlob()
        .then((res) => {
          if (!active) return;
          const blob = new Blob([res.data], {
            type: res.headers?.['content-type'] || 'image/png',
          });
          objectUrl = URL.createObjectURL(blob);
          setQrBlobUrl(objectUrl);
        })
        .catch((err) => {
          if (!active) return;
          console.error('[QR LOAD ERROR]', err);
          // Fallback to query token URL if blob fails
          const fallbackUrl = paymentService.getPaymentQrUrl();
          setQrBlobUrl(fallbackUrl);
        })
        .finally(() => {
          if (active) setQrLoading(false);
        });
    } else {
      setQrBlobUrl(null);
    }

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [paymentData?.hasQr]);

  const handleCopyUpi = () => {
    if (!paymentData?.upiId) return;
    navigator.clipboard.writeText(paymentData.upiId);
    setCopiedUpi(true);
    toast.success('UPI ID copied to clipboard!');
    setTimeout(() => setCopiedUpi(false), 2500);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-8 h-8 animate-spin text-sky-500" />
          <p className="text-xs text-slate-500 font-medium">Loading payment status...</p>
        </div>
      </div>
    );
  }

  const isLeader = paymentData?.isLeader;
  const upiId = paymentData?.upiId;
  const hasQr = paymentData?.hasQr;
  const teamStatus = paymentData?.status;
  const rawStatus = paymentData?.paymentStatus || 'Not Required';
  const feeAmount = paymentData?.paymentAmount || 1500;
  const latestPayment = paymentData?.latestPayment;

  // Eligibility: Only Round 1 shortlisted teams are required/eligible to pay
  const isShortlisted = teamStatus === 'Qualified for Next Round' || rawStatus !== 'Not Required';

  // Business Status determination
  let businessStatus = 'Not Eligible';
  if (!isShortlisted) {
    businessStatus = 'Not Eligible';
  } else if (rawStatus === 'Verified') {
    businessStatus = 'Payment Successful';
  } else if (rawStatus === 'Submitted') {
    businessStatus = 'Under Review';
  } else if (rawStatus === 'Rejected') {
    businessStatus = 'Payment Failed';
  } else {
    businessStatus = 'Payment Pending';
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* ── Header Banner ─────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-3xl bg-[#151E34] border border-slate-800 p-6 sm:p-8 shadow-xl">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/30">
                <CreditCard className="w-3.5 h-3.5 text-cyan-400" />
                Team Registration Fee (₹{feeAmount})
              </span>
              <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                One-Time per Team
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Team Registration Payment Portal
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              A single one-time payment of ₹{feeAmount} covers all members of your team (up to 4 students). Round 1 concept paper was <strong className="text-emerald-400 font-bold">100% Free</strong>. No additional fee is required for Round 2 or Round 3.
            </p>
          </div>

          {/* Current Status Pill */}
          <div className="shrink-0">
            {businessStatus === 'Payment Successful' && (
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 shadow-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Payment Verified
              </span>
            )}
            {businessStatus === 'Under Review' && (
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30 shadow-xs">
                <Clock className="w-4 h-4 text-amber-400 animate-pulse" />
                Proof Under Review
              </span>
            )}
            {businessStatus === 'Payment Failed' && (
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-rose-500/10 text-rose-400 border border-rose-500/30 shadow-xs">
                <XCircle className="w-4 h-4 text-rose-400" />
                Verification Failed
              </span>
            )}
            {businessStatus === 'Payment Pending' && (
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-sky-500/10 text-sky-400 border border-sky-500/30 shadow-xs">
                <Clock className="w-4 h-4 text-sky-400" />
                Payment Pending
              </span>
            )}
            {businessStatus === 'Not Eligible' && (
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 text-slate-400 border border-slate-700">
                <Info className="w-4 h-4 text-slate-400" />
                Not Eligible for Payment
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── Case 1: Non-shortlisted team (Not Eligible) ────────────────────── */}
      {!isShortlisted && (
        <div className="bg-[#151E34] border border-slate-800 rounded-3xl p-8 sm:p-12 text-center space-y-4 shadow-xl">
          <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center mx-auto">
            <FileText className="w-7 h-7" />
          </div>
          <div className="max-w-md mx-auto space-y-2">
            <h2 className="text-xl font-bold text-white">Payment Not Required at This Stage</h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Round 1 concept paper submission is completely <strong className="text-emerald-400 font-bold">FREE</strong>. The ₹{feeAmount} team registration fee is only required after your team is officially shortlisted following Round 1 evaluation.
            </p>
          </div>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              to="/student/submissions"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950 rounded-xl text-xs font-bold transition shadow-md shadow-cyan-500/25"
            >
              <span>Go to Submissions Hub</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* ── Case 2: Shortlisted team ───────────────────────────────────────── */}
      {isShortlisted && (
        <div className="space-y-6">
          {/* Status Alert Banners */}
          {businessStatus === 'Payment Successful' && (
            <div className="p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-4 shadow-xl">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0 mt-0.5">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">
                      Payment Verified — Team Registered for Round 2
                    </h3>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                      Your one-time team registration fee of ₹{feeAmount} has been verified by the administrator. Round 2 Technical Submission is unlocked for all team members.
                    </p>
                  </div>
                </div>
                <Link
                  to="/student/round2"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-bold transition shadow-md shadow-emerald-500/25 shrink-0"
                >
                  <span>Proceed to Round 2 Submission</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              {/* Verified Transaction Details Card */}
              <div className="bg-[#0A0F1D] rounded-xl p-4 border border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 block text-[11px] uppercase font-semibold">Amount Paid</span>
                  <span className="font-bold text-white text-sm">₹{feeAmount} (One-Time)</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px] uppercase font-semibold">Transaction ID / UTR</span>
                  <span className="font-mono font-bold text-emerald-400">{latestPayment?.transactionId || 'Verified Record'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px] uppercase font-semibold">Team Coverage</span>
                  <span className="font-semibold text-emerald-400 flex items-center gap-1 mt-0.5">
                    <Users className="w-3.5 h-3.5" /> All Team Members Active
                  </span>
                </div>
              </div>

              <div className="text-[11px] text-emerald-400 flex items-center gap-1.5 pt-1">
                <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>Zero additional fee required for Round 2 prototype review or Round 3 Grand Finale.</span>
              </div>
            </div>
          )}

          {businessStatus === 'Under Review' && (
            <div className="p-6 rounded-2xl bg-amber-500/10 border border-amber-500/30 shadow-xl space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Clock className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-white">Payment Proof Under Review</h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase tracking-wider">
                      Pending Verification
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    Your team payment proof for transaction <span className="font-mono font-bold text-amber-400">{latestPayment?.transactionId}</span> has been received and is being verified against our merchant bank statement. Round 2 access will be activated immediately once approved.
                  </p>
                </div>
              </div>

              {/* Audit Details Card */}
              <div className="bg-[#0A0F1D] rounded-xl p-4 border border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 block text-[11px] font-semibold uppercase">Submitted UTR / Transaction ID</span>
                  <span className="font-mono font-bold text-white text-sm">{latestPayment?.transactionId || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px] font-semibold uppercase">Submitted Date &amp; Time</span>
                  <span className="font-semibold text-slate-300">
                    {latestPayment?.submittedAt
                      ? new Date(latestPayment.submittedAt).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })
                      : 'Recently Submitted'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px] font-semibold uppercase">Payment Screenshot</span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Uploaded &amp; Stored Securely
                  </span>
                </div>
              </div>
            </div>
          )}

          {businessStatus === 'Payment Failed' && (
            <div className="p-6 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-4 shadow-xl">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center shrink-0 mt-0.5">
                  <XCircle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-white">Payment Verification Rejected</h3>
                  <p className="text-xs text-rose-300">
                    <span className="font-semibold text-rose-200">Reason from Administrator:</span> "
                    {latestPayment?.rejectionReason || 'Screenshot unclear or transaction ID does not match records.'}"
                  </p>
                  <p className="text-xs text-slate-400">
                    Please ensure the transaction amount is exactly ₹{feeAmount} and the 12-digit UTR is visible in the receipt.
                  </p>
                </div>
              </div>
              {isLeader && (
                <div className="pt-2 flex justify-end">
                  <Link
                    to="/student/round2"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold transition shadow-sm"
                  >
                    <span>Re-upload Payment Proof in Round 2</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Payment Information Section */}
          {businessStatus !== 'Payment Successful' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: QR Code & Bank Details */}
              <div className="lg:col-span-5 bg-[#151E34] border border-slate-800 rounded-3xl p-6 shadow-xl space-y-5">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <QrCode className="w-5 h-5 text-cyan-400" />
                    <span>Official Merchant UPI QR</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">Scan via Google Pay, PhonePe, Paytm, or BHIM</p>
                </div>

                {/* Amount Highlight */}
                <div className="p-4 rounded-xl bg-[#0A0F1D] border border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-semibold text-cyan-400 block">Team Registration Fee</span>
                    <span className="text-[11px] text-slate-400">One-time payment for entire team</span>
                  </div>
                  <span className="text-2xl font-black text-white tracking-tight">₹{feeAmount}</span>
                </div>

                {/* QR Code Container */}
                <div className="flex flex-col items-center justify-center p-4 bg-[#0A0F1D] rounded-xl border border-slate-800">
                  {hasQr ? (
                    qrLoading ? (
                      <div className="w-52 h-52 flex flex-col items-center justify-center text-slate-400 gap-2 border border-slate-700 rounded-lg bg-slate-900/60">
                        <RefreshCw className="w-6 h-6 animate-spin text-cyan-400" />
                        <span className="text-xs font-medium">Loading UPI QR Code...</span>
                      </div>
                    ) : qrError || !qrBlobUrl ? (
                      <div className="w-52 h-52 flex flex-col items-center justify-center text-slate-400 gap-2 border border-rose-500/30 rounded-lg p-3 text-center bg-rose-500/5">
                        <AlertCircle className="w-8 h-8 text-rose-400" />
                        <span className="text-xs font-semibold text-rose-300">Unable to load QR Code image</span>
                        <p className="text-[11px] text-slate-400">Please use the official Merchant UPI ID below</p>
                        <button
                          type="button"
                          onClick={() => {
                            setQrLoading(true);
                            setQrError(false);
                            paymentService
                              .getPaymentQrBlob()
                              .then((res) => {
                                const url = URL.createObjectURL(new Blob([res.data]));
                                setQrBlobUrl(url);
                              })
                              .catch(() => setQrError(true))
                              .finally(() => setQrLoading(false));
                          }}
                          className="mt-1 px-2.5 py-1 text-[11px] font-semibold text-cyan-400 hover:text-white bg-slate-800 rounded border border-slate-700 transition"
                        >
                          Retry Loading
                        </button>
                      </div>
                    ) : (
                      <img
                        src={qrBlobUrl}
                        alt="Official UPI Payment QR"
                        onError={() => setQrError(true)}
                        className="w-52 h-52 object-contain rounded-lg shadow-md border border-slate-700 bg-white p-2"
                      />
                    )
                  ) : (
                    <div className="w-52 h-52 flex flex-col items-center justify-center text-slate-400 gap-2 border-2 border-dashed border-slate-700 rounded-lg">
                      <QrCode className="w-10 h-10 text-slate-500" />
                      <span className="text-xs font-medium">QR code not loaded</span>
                    </div>
                  )}
                  <p className="text-[11px] text-slate-400 mt-2 font-medium">Scan with any verified UPI application</p>
                </div>

                {/* UPI ID Copy Field */}
                {upiId && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">Merchant UPI ID</label>
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#0A0F1D] border border-slate-700">
                      <span className="text-xs font-mono font-bold text-cyan-400 flex-1 truncate">{upiId}</span>
                      <button
                        onClick={handleCopyUpi}
                        className="text-xs flex items-center gap-1 text-slate-300 hover:text-white font-semibold px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 transition"
                      >
                        {copiedUpi ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: Payment Instructions & Submission Guidance */}
              <div className="lg:col-span-7 space-y-6">
                <div className="bg-[#151E34] border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
                  <div className="flex items-center space-x-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider">
                    <FileText className="w-4 h-4" />
                    <span>Payment Instructions</span>
                  </div>
                  <h2 className="text-lg font-bold text-white">How to Complete Your Payment</h2>
                  <div className="p-4 rounded-xl bg-[#0A0F1D] border border-slate-800 text-xs text-slate-300 leading-relaxed whitespace-pre-line font-normal">
                    {paymentData?.paymentInstructions ||
                      '1. Scan the official UPI QR code or copy the UPI ID.\n2. Complete a single one-time ₹1,500 registration payment for your team via any UPI app.\n3. Take a clear screenshot of the payment confirmation showing the 12-digit UTR/Transaction ID.\n4. Upload your payment screenshot alongside your Round 2 Technical Proposal PDF on the Round 2 submission page.'}
                  </div>
                </div>

                <div className="bg-[#151E34] border border-cyan-500/30 rounded-3xl p-6 shadow-xl space-y-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0 mt-0.5">
                      <Info className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white">Submitting Payment Proof</h3>
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                        Payment verification is submitted together with your Round 2 Technical Proposal. Once you have transferred the ₹{feeAmount} registration fee, save the transaction screenshot and submit it directly through the Round 2 submission portal.
                      </p>
                    </div>
                  </div>
                  <div className="pt-2 flex justify-start">
                    <Link
                      to="/student/round2"
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950 rounded-xl text-xs font-bold transition shadow-md shadow-cyan-500/25"
                    >
                      <span>Go to Round 2 Submission</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
