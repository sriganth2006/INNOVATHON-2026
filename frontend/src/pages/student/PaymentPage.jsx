/**
 * PaymentPage.jsx — Student payment portal for shortlisted hackathon teams:
 * Dynamic admin-configured fee, static UPI QR scanner, transaction ID input,
 * screenshot proof uploader, real-time status tracker, and resubmission on rejection.
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import paymentService from '../../services/paymentService';
import { toast } from 'react-hot-toast';
import {
  CreditCard,
  QrCode,
  Upload,
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  Copy,
  Check,
  ArrowRight,
  ShieldAlert,
  RefreshCw,
  FileText,
  Sparkles,
} from 'lucide-react';

export default function PaymentPage() {
  const [loading, setLoading] = useState(true);
  const [paymentData, setPaymentData] = useState(null);
  const [selectedRound, setSelectedRound] = useState(2);
  const [transactionId, setTransactionId] = useState('');
  const [screenshotFile, setScreenshotFile] = useState(null);
  const [screenshotPreview, setScreenshotPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [resubmitting, setResubmitting] = useState(false);

  const fetchPaymentDetails = async () => {
    setLoading(true);
    try {
      const res = await paymentService.getMyTeamPayment();
      if (res.success) {
        setPaymentData(res.data);
        if (res.data.currentRound >= 3 && res.data.round3?.paymentStatus !== 'Verified') {
          setSelectedRound(3);
        }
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

  const handleCopyUpi = () => {
    if (!paymentData?.upiId) return;
    navigator.clipboard.writeText(paymentData.upiId);
    setCopiedUpi(true);
    toast.success('UPI ID copied to clipboard!');
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error('File size exceeds maximum limit of 5 MB.');
      return;
    }

    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      toast.error('Invalid image type. Only PNG, JPG, JPEG, and WEBP are accepted.');
      return;
    }

    setScreenshotFile(file);
    const reader = new FileReader();
    reader.onload = () => setScreenshotPreview(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSubmitProof = async (e) => {
    e.preventDefault();

    if (!transactionId.trim()) {
      toast.error('Please enter the UPI Transaction ID / UTR.');
      return;
    }

    if (!screenshotFile) {
      toast.error('Please upload a screenshot of your payment confirmation.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('transactionId', transactionId.trim().toUpperCase());
      formData.append('screenshot', screenshotFile);
      formData.append('round', selectedRound);

      const res = await paymentService.submitPaymentProof(formData);
      if (res.success) {
        toast.success(res.message || 'Payment proof submitted successfully!');
        setTransactionId('');
        setScreenshotFile(null);
        setScreenshotPreview(null);
        setResubmitting(false);
        fetchPaymentDetails();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit payment proof.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-8 h-8 animate-spin text-indigo-600" />
          <p className="text-sm text-slate-500 font-medium">Loading payment status...</p>
        </div>
      </div>
    );
  }

  const currentRound = paymentData?.currentRound || 1;
  const isLeader = paymentData?.isLeader;
  const upiId = paymentData?.upiId;
  const hasQr = paymentData?.hasQr;
  const teamStatus = paymentData?.status;

  const r2Info = paymentData?.round2 || {
    paymentStatus: paymentData?.paymentStatus || 'Not Required',
    paymentAmount: paymentData?.paymentAmount || 500,
    latestPayment: paymentData?.latestPayment,
    paymentHistory: paymentData?.paymentHistory || [],
  };

  const r3Info = paymentData?.round3 || {
    paymentStatus: paymentData?.round3PaymentStatus || 'Not Required',
    paymentAmount: paymentData?.round3PaymentAmount || 1000,
    latestPayment: null,
    paymentHistory: [],
  };

  const activeRoundInfo = selectedRound === 3 ? r3Info : r2Info;
  const activeStatus = activeRoundInfo.paymentStatus || 'Not Required';
  const activeAmount = activeRoundInfo.paymentAmount || (selectedRound === 3 ? 1000 : 500);
  const activeLatest = activeRoundInfo.latestPayment || (selectedRound === 2 ? paymentData?.latestPayment : null);
  const isShortlisted = teamStatus === 'Qualified for Next Round' || currentRound >= 2;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-800">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
                <CreditCard className="w-5 h-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                {selectedRound === 3 ? 'Round 3 On-Site Hackathon Registration' : 'Round 2 Registration Payment'}
              </h1>
            </div>
            <p className="text-sm text-slate-400">
              {selectedRound === 3
                ? 'Submit your Round 3 registration fee to confirm attendance and unlock on-site logistics.'
                : 'Complete the registration fee to unlock Round 2 Technical Implementation.'}
            </p>
          </div>

          {/* Current Status Pill */}
          <div className="flex items-center gap-2">
            {activeStatus === 'Verified' && (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                <CheckCircle2 className="w-4 h-4" />
                Verified & Unlocked
              </span>
            )}
            {activeStatus === 'Submitted' && (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                <Clock className="w-4 h-4" />
                Audit Pending
              </span>
            )}
            {activeStatus === 'Rejected' && (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                <XCircle className="w-4 h-4" />
                Proof Rejected
              </span>
            )}
            {activeStatus === 'Pending' && (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                <Clock className="w-4 h-4" />
                Payment Required
              </span>
            )}
            {activeStatus === 'Not Required' && (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-slate-700 text-slate-300">
                Not Required
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Round Selection Tabs */}
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => {
            setSelectedRound(2);
            setResubmitting(false);
          }}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
            selectedRound === 2
              ? 'bg-indigo-600 text-white shadow-md'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>Round 2 Registration (₹{r2Info.paymentAmount})</span>
          <span
            className={`text-[10px] px-2 py-0.5 rounded font-mono ${
              r2Info.paymentStatus === 'Verified'
                ? 'bg-emerald-500/20 text-emerald-100 font-bold'
                : 'bg-slate-200 text-slate-700'
            }`}
          >
            {r2Info.paymentStatus}
          </span>
        </button>

        {currentRound >= 3 && (
          <button
            type="button"
            onClick={() => {
              setSelectedRound(3);
              setResubmitting(false);
            }}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              selectedRound === 3
                ? 'bg-purple-600 text-white shadow-md'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Round 3 On-Site Registration (₹{r3Info.paymentAmount})</span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded font-mono ${
                r3Info.paymentStatus === 'Verified'
                  ? 'bg-emerald-500/20 text-emerald-100 font-bold'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {r3Info.paymentStatus}
            </span>
          </button>
        )}
      </div>

      {/* Case 1: Team is NOT shortlisted for Round 2 yet */}
      {selectedRound === 2 && !isShortlisted && (
        <div className="bg-white rounded-xl p-8 border border-slate-200 text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <FileText className="w-7 h-7" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="text-lg font-bold text-slate-900">Round 1 Evaluation Underway</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Round 1 concept submission is free. Payment is only required for teams that are shortlisted by the evaluation panel for Round 2.
            </p>
          </div>
        </div>
      )}

      {/* Case 2: Team is in Round 3 but selected Round 3 not required */}
      {selectedRound === 3 && currentRound < 3 && (
        <div className="bg-white rounded-xl p-8 border border-slate-200 text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <FileText className="w-7 h-7" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="text-lg font-bold text-slate-900">Round 2 Evaluation In Progress</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Round 3 registration payment will be unlocked after your team is evaluated and selected from Round 2.
            </p>
          </div>
        </div>
      )}

      {/* Active Payment View */}
      {((selectedRound === 2 && isShortlisted) || (selectedRound === 3 && currentRound >= 3)) && (
        <div className="space-y-6">
          {/* Status Alert Banners */}
          {activeStatus === 'Verified' && (
            <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-emerald-950">
                    Round {selectedRound} Payment Verified Successfully
                  </h3>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    Your registration fee of ₹{activeAmount} has been verified by the administrator. Round {selectedRound}{' '}
                    {selectedRound === 3 ? 'on-site venue logistics are' : 'technical submission is'} now fully unlocked!
                  </p>
                </div>
              </div>
              <Link
                to={selectedRound === 3 ? '/student/round3' : '/student/round2'}
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 transition shadow-sm shrink-0"
              >
                <span>{selectedRound === 3 ? 'View Round 3 Venue' : 'Go to Round 2'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}

          {activeStatus === 'Submitted' && (
            <div className="p-5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3.5">
              <Clock className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-amber-950">Round {selectedRound} Payment Proof Under Review</h3>
                <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                  Your payment proof for transaction{' '}
                  <span className="font-mono font-bold text-amber-950">{activeLatest?.transactionId}</span> is currently
                  being verified by the company administrative desk.
                </p>
              </div>
            </div>
          )}

          {activeStatus === 'Rejected' && !resubmitting && (
            <div className="p-5 rounded-xl bg-rose-50 border border-rose-200 space-y-3">
              <div className="flex items-start gap-3.5">
                <XCircle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-rose-950">Round {selectedRound} Payment Verification Rejected</h3>
                  <p className="text-xs text-rose-800">
                    <span className="font-semibold">Reason from Administrator:</span> "
                    {activeLatest?.rejectionReason || 'Screenshot unclear or transaction ID does not match records.'}"
                  </p>
                </div>
              </div>
              {isLeader && (
                <div className="pt-2 flex justify-end">
                  <button
                    onClick={() => setResubmitting(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 text-white rounded-lg text-xs font-semibold hover:bg-rose-700 transition shadow-sm"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Submit New Payment Proof</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Payment Details & Submission Grid */}
          {(activeStatus === 'Pending' || resubmitting) && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: QR Code & Bank Details */}
              <div className="lg:col-span-5 bg-white rounded-xl p-6 border border-slate-200 shadow-sm space-y-5">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <QrCode className="w-5 h-5 text-indigo-600" />
                    <span>Scan to Pay (Round {selectedRound})</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">Scan via GPay, PhonePe, Paytm, or any UPI app</p>
                </div>

                {/* Amount Highlight */}
                <div className="p-4 rounded-xl bg-indigo-50/80 border border-indigo-100 flex items-center justify-between">
                  <span className="text-xs font-semibold text-indigo-900">Registration Amount</span>
                  <span className="text-2xl font-black text-indigo-600 tracking-tight">₹{activeAmount}</span>
                </div>

                {/* QR Code Container */}
                <div className="flex flex-col items-center justify-center p-4 bg-slate-50 rounded-xl border border-slate-200">
                  {hasQr ? (
                    <img
                      src="/api/settings/payment-qr"
                      alt="UPI Payment QR"
                      className="w-52 h-52 object-contain rounded-lg shadow-sm border border-slate-200 bg-white p-2"
                    />
                  ) : (
                    <div className="w-52 h-52 flex flex-col items-center justify-center text-slate-400 gap-2 border-2 border-dashed border-slate-200 rounded-lg">
                      <QrCode className="w-10 h-10" />
                      <span className="text-xs font-medium">QR code not loaded</span>
                    </div>
                  )}
                  <p className="text-[11px] text-slate-400 mt-2 font-medium">Static Merchant UPI QR Code</p>
                </div>

                {/* UPI ID Copy Field */}
                {upiId && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-600">Merchant UPI ID</label>
                    <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="text-xs font-mono font-bold text-slate-800 flex-1 truncate">{upiId}</span>
                      <button
                        onClick={handleCopyUpi}
                        className="text-xs flex items-center gap-1 text-indigo-600 hover:text-indigo-700 font-semibold"
                      >
                        {copiedUpi ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: Submission Form */}
              <div className="lg:col-span-7 bg-white rounded-xl p-6 border border-slate-200 shadow-sm space-y-6">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Upload className="w-5 h-5 text-indigo-600" />
                    <span>Submit Round {selectedRound} Payment Proof</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Enter the transaction reference number and upload the confirmation screenshot.
                  </p>
                </div>

                {!isLeader ? (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3">
                    <ShieldAlert className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Only the designated Team Leader can submit the payment proof on behalf of the team.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitProof} className="space-y-5">
                    {/* Transaction ID Input */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700">
                        UPI Transaction ID / UTR Number <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={transactionId}
                        onChange={(e) => setTransactionId(e.target.value)}
                        placeholder="e.g. 431256789012"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono tracking-wider focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                      />
                      <p className="text-[11px] text-slate-400">
                        12-digit UTR or alphanumeric reference number from your UPI app receipt.
                      </p>
                    </div>

                    {/* Screenshot Upload Dropzone */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700">
                        Payment Screenshot <span className="text-rose-500">*</span>
                      </label>
                      <div className="border-2 border-dashed border-slate-200 rounded-xl p-5 text-center hover:border-indigo-400 transition bg-slate-50/50">
                        {screenshotPreview ? (
                          <div className="space-y-3">
                            <img
                              src={screenshotPreview}
                              alt="Screenshot Preview"
                              className="max-h-48 mx-auto rounded-lg shadow-sm border border-slate-200"
                            />
                            <div className="flex items-center justify-center gap-3">
                              <span className="text-xs font-medium text-slate-600 truncate max-w-xs">
                                {screenshotFile?.name}
                              </span>
                              <label
                                htmlFor="screenshot-upload"
                                className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                              >
                                Replace
                              </label>
                            </div>
                          </div>
                        ) : (
                          <label htmlFor="screenshot-upload" className="cursor-pointer block space-y-2">
                            <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                              <Upload className="w-5 h-5" />
                            </div>
                            <div className="text-xs text-slate-600">
                              <span className="font-semibold text-indigo-600 hover:underline">Click to upload</span> or drag
                              and drop
                            </div>
                            <p className="text-[11px] text-slate-400">PNG, JPG, or WEBP up to 5 MB</p>
                          </label>
                        )}
                        <input
                          id="screenshot-upload"
                          type="file"
                          accept="image/png,image/jpeg,image/jpg,image/webp"
                          onChange={handleFileChange}
                          className="hidden"
                        />
                      </div>
                    </div>

                    {/* Submit Button */}
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition shadow-sm"
                    >
                      {submitting ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Submitting Proof...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Confirm & Submit Round {selectedRound} Payment</span>
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
