/**
 * AdminRoundManagement.jsx — Unified administrator dashboard for:
 * 1. Round 1 shortlisting with dynamic per-team payment amount
 * 2. Payment verification audit & UPI QR code management
 * 3. Round 2 technical evaluation & advancement to Round 3
 * 4. Round 3 on-site hackathon logistics & finalist award management
 */

import React, { useState, useEffect } from 'react';
import paymentService from '../../services/paymentService';
import submissionService from '../../services/submissionService';
import ExportButtons from '../../components/common/ExportButtons';
import { toast } from 'react-hot-toast';
import {
  Layers,
  CreditCard,
  CheckCircle2,
  XCircle,
  Clock,
  QrCode,
  Upload,
  Eye,
  Award,
  MapPin,
  Calendar,
  Filter,
  RefreshCw,
  X,
  FileText,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  CheckSquare,
  Square,
} from 'lucide-react';

export default function AdminRoundManagement() {
  const [activeTab, setActiveTab] = useState('round1'); // 'round1', 'payments', 'round2', 'round3'
  const [loading, setLoading] = useState(false);

  // Tab 1: Round 1 Data
  const [round1Submissions, setRound1Submissions] = useState([]);
  const [selectedTeamsForShortlist, setSelectedTeamsForShortlist] = useState([]);
  const [shortlistModalOpen, setShortlistModalOpen] = useState(false);
  const [commonRound2Fee, setCommonRound2Fee] = useState(500);
  const [round2FeeLocked, setRound2FeeLocked] = useState(false);
  const [savingFee, setSavingFee] = useState(false);

  // Tab 2: Payments Data & Common Fees
  const [payments, setPayments] = useState([]);
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [paymentRoundFilter, setPaymentRoundFilter] = useState(''); // '', '2', '3'
  const [commonRound3Fee, setCommonRound3Fee] = useState(1000);
  const [round3FeeLocked, setRound3FeeLocked] = useState(false);
  const [savingRound3Fee, setSavingRound3Fee] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [qrFile, setQrFile] = useState(null);
  const [qrUpiId, setQrUpiId] = useState('');
  const [qrUploading, setQrUploading] = useState(false);
  const [screenshotModalOpen, setScreenshotModalOpen] = useState(false);
  const [screenshotBlobUrl, setScreenshotBlobUrl] = useState(null);

  // Tab 3: Round 2 Data
  const [round2Submissions, setRound2Submissions] = useState([]);
  const [selectedR2Submission, setSelectedR2Submission] = useState(null);

  // Tab 4: Round 3 Data
  const [round3Teams, setRound3Teams] = useState([]);
  const [venueConfig, setVenueConfig] = useState({
    venue: '',
    address: '',
    reportingTime: '',
    instructions: '',
  });
  const [savingVenue, setSavingVenue] = useState(false);
  const [awardModalTeam, setAwardModalTeam] = useState(null);
  const [awardText, setAwardText] = useState('Winner');
  const [isFinalistCheck, setIsFinalistCheck] = useState(true);

  useEffect(() => {
    loadTabData();
  }, [activeTab]);

  const loadTabData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'round1') {
        const [subRes, feeRes] = await Promise.all([
          submissionService.getAllSubmissions({ round: 1 }),
          paymentService.getRound2Fee().catch(() => ({ data: { round2Fee: 500, isLocked: false } })),
        ]);
        if (subRes.success) {
          setRound1Submissions(subRes.data.submissions || []);
        }
        if (feeRes?.data?.round2Fee !== undefined) {
          setCommonRound2Fee(feeRes.data.round2Fee);
          setRound2FeeLocked(!!feeRes.data.isLocked);
        }
      } else if (activeTab === 'payments') {
        const params = {};
        if (paymentStatusFilter) params.status = paymentStatusFilter;
        if (paymentRoundFilter) params.round = paymentRoundFilter;

        const [payRes, r2FeeRes, r3FeeRes] = await Promise.all([
          paymentService.listPayments(params),
          paymentService.getRound2Fee().catch(() => ({ data: { round2Fee: 500, isLocked: false } })),
          paymentService.getRound3Fee().catch(() => ({ data: { round3Fee: 1000, isLocked: false } })),
        ]);

        if (payRes.success) {
          setPayments(payRes.data.payments || []);
        }
        if (r2FeeRes?.data) {
          setCommonRound2Fee(r2FeeRes.data.round2Fee);
          setRound2FeeLocked(!!r2FeeRes.data.isLocked);
        }
        if (r3FeeRes?.data) {
          setCommonRound3Fee(r3FeeRes.data.round3Fee);
          setRound3FeeLocked(!!r3FeeRes.data.isLocked);
        }
      } else if (activeTab === 'round2') {
        const [r2SubRes, feeRes] = await Promise.all([
          submissionService.getAllSubmissions({ round: 2 }),
          paymentService.getRound3Fee().catch(() => ({ data: { round3Fee: 1000, isLocked: false } })),
        ]);
        if (r2SubRes.success) {
          setRound2Submissions(r2SubRes.data.submissions || []);
        }
        if (feeRes?.data?.round3Fee !== undefined) {
          setCommonRound3Fee(feeRes.data.round3Fee);
          setRound3FeeLocked(!!feeRes.data.isLocked);
        }
      } else if (activeTab === 'round3') {
        if (res.success) {
          setRound2Submissions(res.data.submissions || []);
        }
      } else if (activeTab === 'round3') {
        const [venueRes, r2Res] = await Promise.all([
          paymentService.getRound3Venue(),
          submissionService.getAllSubmissions({ round: 2 }),
        ]);
        if (venueRes.success && venueRes.data.settings) {
          const s = venueRes.data.settings;
          setVenueConfig({
            venue: s.round3Venue || '',
            address: s.round3Address || '',
            reportingTime: s.round3ReportingTime ? new Date(s.round3ReportingTime).toISOString().slice(0, 16) : '',
            instructions: s.round3Instructions || '',
          });
        }
        if (r2Res.success) {
          const subs = r2Res.data.submissions || [];
          // Filter to teams that reached Round 3 or are selected
          const r3 = subs
            .filter((s) => s.team?.currentRound >= 3 || s.team?.status === 'Round 2 Qualified')
            .map((s) => s.team);
          setRound3Teams(r3);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load round data');
    } finally {
      setLoading(false);
    }
  };

  // --- TAB 1 ACTIONS ---
  const handleToggleSelectTeam = (teamId) => {
    setSelectedTeamsForShortlist((prev) =>
      prev.includes(teamId) ? prev.filter((id) => id !== teamId) : [...prev, teamId]
    );
  };

  const handleSaveCommonFee = async () => {
    setSavingFee(true);
    try {
      const res = await paymentService.updateRound2Fee(Number(commonRound2Fee));
      if (res.success) {
        toast.success(`Common Round 2 fee updated to ₹${commonRound2Fee}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update Round 2 fee');
    } finally {
      setSavingFee(false);
    }
  };

  const handleBatchShortlist = async (status = 'Selected for Round 2') => {
    if (selectedTeamsForShortlist.length === 0) {
      toast.error('Select at least one team');
      return;
    }

    try {
      const teams = selectedTeamsForShortlist.map((teamId) => ({
        teamId,
        action: status === 'Selected for Round 2' ? 'shortlist' : 'reject',
      }));

      const res = await paymentService.shortlistRound1(teams);
      if (res.success) {
        toast.success(res.message || 'Teams evaluated successfully');
        setSelectedTeamsForShortlist([]);
        setShortlistModalOpen(false);
        loadTabData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to evaluate teams');
    }
  };

  // --- TAB 2 ACTIONS ---
  const handleFilterPayments = async (status, round) => {
    const newStatus = status !== undefined ? status : paymentStatusFilter;
    const newRound = round !== undefined ? round : paymentRoundFilter;
    setPaymentStatusFilter(newStatus);
    setPaymentRoundFilter(newRound);
    setLoading(true);
    try {
      const params = {};
      if (newStatus) params.status = newStatus;
      if (newRound) params.round = newRound;
      const res = await paymentService.listPayments(params);
      if (res.success) setPayments(res.data.payments || []);
    } catch (err) {
      toast.error('Failed to filter payments');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCommonRound3Fee = async () => {
    setSavingRound3Fee(true);
    try {
      const res = await paymentService.updateRound3Fee(Number(commonRound3Fee));
      if (res.success) {
        toast.success(`Common Round 3 fee updated to ₹${commonRound3Fee}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update Round 3 fee');
    } finally {
      setSavingRound3Fee(false);
    }
  };

  const handleVerifyPayment = async (paymentId) => {
    if (!window.confirm('Are you sure you want to verify this payment?')) return;
    try {
      const res = await paymentService.verifyPayment(paymentId);
      if (res.success) {
        toast.success(res.message || 'Payment verified successfully!');
        loadTabData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Verification failed');
    }
  };

  const handleRejectPayment = async () => {
    if (!rejectionReason.trim()) {
      toast.error('Please enter a rejection reason');
      return;
    }
    try {
      const res = await paymentService.rejectPayment(selectedPayment._id, {
        rejectionReason: rejectionReason.trim(),
      });
      if (res.success) {
        toast.success('Payment rejected. Team notified to re-submit.');
        setRejectModalOpen(false);
        setRejectionReason('');
        setSelectedPayment(null);
        loadTabData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Rejection failed');
    }
  };

  const handleViewScreenshot = async (payment) => {
    try {
      toast.loading('Fetching screenshot securely...', { id: 'screenshot' });
      const res = await paymentService.streamPaymentScreenshot(payment._id);
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'image/jpeg' }));
      setScreenshotBlobUrl(url);
      setSelectedPayment(payment);
      setScreenshotModalOpen(true);
      toast.success('Screenshot loaded', { id: 'screenshot' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to stream screenshot', { id: 'screenshot' });
    }
  };

  const handleUploadQr = async (e) => {
    e.preventDefault();
    if (!qrFile) {
      toast.error('Please choose a QR code image (PNG, JPEG, WEBP)');
      return;
    }
    setQrUploading(true);
    try {
      const formData = new FormData();
      formData.append('qrImage', qrFile);
      if (qrUpiId.trim()) formData.append('upiId', qrUpiId.trim());

      const res = await paymentService.uploadPaymentQr(formData);
      if (res.success) {
        toast.success('Payment QR updated successfully!');
        setQrFile(null);
        setQrUpiId('');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to upload QR code');
    } finally {
      setQrUploading(false);
    }
  };

  // --- TAB 3 ACTIONS ---
  const handleEvaluateRound2 = async (teamId, result) => {
    try {
      const action = result === 'Selected for Round 3' ? 'advance' : 'reject';
      const res = await paymentService.evaluateRound2([
        { teamId, action },
      ]);
      if (res.success) {
        toast.success(
          action === 'advance'
            ? `Team advanced to Round 3 with fee ₹${commonRound3Fee}`
            : 'Team marked Not Selected'
        );
        setSelectedR2Submission(null);
        loadTabData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Evaluation update failed');
    }
  };

  // --- TAB 4 ACTIONS ---
  const handleSaveVenue = async (e) => {
    e.preventDefault();
    setSavingVenue(true);
    try {
      const res = await paymentService.updateRound3Venue(venueConfig);
      if (res.success) {
        toast.success('Round 3 venue and instructions updated successfully!');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save venue details');
    } finally {
      setSavingVenue(false);
    }
  };

  const handleAwardFinalist = async () => {
    if (!awardModalTeam) return;
    try {
      const res = await paymentService.manageRound3Finalists({
        results: [
          {
            teamId: awardModalTeam._id,
            isFinalist: isFinalistCheck,
            award: awardText.trim() || undefined,
          },
        ],
      });
      if (res.success) {
        toast.success('Finalist award recorded successfully!');
        setAwardModalTeam(null);
        loadTabData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record finalist award');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl">
        <div>
          <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <Layers className="w-4 h-4" />
            <span>Hackathon Operations</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Rounds & Payments Management
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Shortlist Round 1 concepts, audit student UPI payments, evaluate Round 2 implementations, and manage Round 3 on-site finalists.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start md:self-auto">
          {activeTab === 'round1' && (
            <ExportButtons resource="round1-submissions" title="Round 1 Submissions" />
          )}
          {activeTab === 'payments' && (
            <ExportButtons
              resource="payments"
              filters={{
                status: paymentStatusFilter || undefined,
                round: paymentRoundFilter || undefined,
              }}
              title="Payments"
            />
          )}
          {activeTab === 'round2' && (
            <ExportButtons
              resource="round2-submissions"
              title="Round 2 Submissions"
            />
          )}
          {activeTab === 'round3' && (
            <ExportButtons
              resource="results"
              filters={{ round: 'Round 3' }}
              title="Finalists"
            />
          )}
          <button
            onClick={loadTabData}
            disabled={loading}
            className="inline-flex items-center px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab('round1')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-2 ${
            activeTab === 'round1'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Round 1 Shortlisting</span>
        </button>

        <button
          onClick={() => setActiveTab('payments')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-2 ${
            activeTab === 'payments'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>Payments Audit</span>
        </button>

        <button
          onClick={() => setActiveTab('round2')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-2 ${
            activeTab === 'round2'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Round 2 Evaluation</span>
        </button>

        <button
          onClick={() => setActiveTab('round3')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-2 ${
            activeTab === 'round3'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>Round 3 On-Site Logistics</span>
        </button>
      </div>

      {/* ================= TAB 1: ROUND 1 SHORTLISTING ================= */}
      {activeTab === 'round1' && (
        <div className="space-y-4">
          {/* Common Round 2 Fee Configuration Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
            <div>
              <div className="flex items-center space-x-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-1">
                <CreditCard className="w-4 h-4" />
                <span>Common Round 2 Payment Fee</span>
                {round2FeeLocked && (
                  <span className="bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] px-2 py-0.5 rounded font-mono font-bold">
                    LOCKED (Shortlisting Started)
                  </span>
                )}
              </div>
              <h3 className="text-base font-bold text-white">Configured Round 2 Fee: ₹{commonRound2Fee}</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Every team shortlisted for Round 2 will receive this exact configured amount. Individual team payment amounts are not permitted.
              </p>
            </div>
            <div className="flex items-center space-x-2">
              <div className="relative">
                <span className="absolute left-3 top-2 text-slate-400 text-xs font-mono">₹</span>
                <input
                  type="number"
                  min="0"
                  max="50000"
                  disabled={round2FeeLocked}
                  value={commonRound2Fee}
                  onChange={(e) => setCommonRound2Fee(e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-xl pl-7 pr-3 py-1.5 text-xs text-white font-mono w-28 focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-50"
                />
              </div>
              <button
                onClick={handleSaveCommonFee}
                disabled={savingFee || round2FeeLocked}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold transition shadow-sm"
              >
                {savingFee ? 'Saving...' : 'Update Fee'}
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900/60 border border-slate-800 p-4 rounded-xl">
            <div className="text-xs text-slate-400">
              Selected: <strong className="text-indigo-400">{selectedTeamsForShortlist.length}</strong> teams
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={() => setShortlistModalOpen(true)}
                disabled={selectedTeamsForShortlist.length === 0}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold transition shadow-lg shadow-emerald-600/20"
              >
                Shortlist for Round 2 ({selectedTeamsForShortlist.length})
              </button>
              <button
                onClick={() => handleBatchShortlist('Not Selected')}
                disabled={selectedTeamsForShortlist.length === 0}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-xs font-bold transition"
              >
                Mark Not Selected
              </button>
            </div>
          </div>

          {loading ? (
            <div className="py-16 text-center text-slate-500 bg-slate-900 border border-slate-800 rounded-2xl">
              <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              <p className="text-xs">Loading Round 1 submissions...</p>
            </div>
          ) : round1Submissions.length === 0 ? (
            <div className="py-16 text-center text-slate-500 bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <FileText className="w-10 h-10 mx-auto text-slate-600 mb-2" />
              <p className="text-sm font-semibold text-slate-300">No Round 1 Submissions Found</p>
            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-800/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-800">
                    <tr>
                      <th className="p-4 w-12 text-center">Select</th>
                      <th className="p-4">Team</th>
                      <th className="p-4">Project Title</th>
                      <th className="p-4">Leader / College</th>
                      <th className="p-4">Domain</th>
                      <th className="p-4">Shortlist Status</th>
                      <th className="p-4">Assigned Fee</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {round1Submissions.map((sub) => {
                      const team = sub.team || {};
                      const isSelected = selectedTeamsForShortlist.includes(team._id);
                      return (
                        <tr key={sub._id} className="hover:bg-slate-800/40 transition">
                          <td className="p-4 text-center">
                            <button
                              onClick={() => handleToggleSelectTeam(team._id)}
                              className="text-slate-400 hover:text-white"
                            >
                              {isSelected ? (
                                <CheckSquare className="w-4 h-4 text-indigo-400" />
                              ) : (
                                <Square className="w-4 h-4" />
                              )}
                            </button>
                          </td>
                          <td className="p-4">
                            <span className="font-mono font-bold text-indigo-400 block">{team.teamId}</span>
                            <span className="text-white font-medium">{team.teamName}</span>
                          </td>
                          <td className="p-4 max-w-xs truncate font-medium text-white">{sub.title}</td>
                          <td className="p-4">
                            <div className="text-slate-200">{sub.submittedBy?.fullName || team.leader?.fullName}</div>
                            <div className="text-[11px] text-slate-500">{team.college}</div>
                          </td>
                          <td className="p-4">
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[11px] border border-slate-700">
                              {team.domain}
                            </span>
                          </td>
                          <td className="p-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                                team.status === 'Round 1 Shortlisted'
                                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                                  : team.status === 'Round 1 Rejected'
                                  ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                                  : 'bg-slate-800 text-slate-400 border-slate-700'
                              }`}
                            >
                              {team.status}
                            </span>
                          </td>
                          <td className="p-4 font-mono font-bold text-slate-200">
                            {team.paymentAmount ? `₹${team.paymentAmount}` : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Shortlist Modal */}
          {shortlistModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <h3 className="text-lg font-bold text-white flex items-center space-x-2">
                    <ShieldCheck className="w-5 h-5 text-emerald-400" />
                    <span>Shortlist Teams for Round 2</span>
                  </h3>
                  <button onClick={() => setShortlistModalOpen(false)} className="text-slate-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="text-xs text-slate-400 space-y-3">
                  <p>
                    You are shortlisting <strong className="text-white">{selectedTeamsForShortlist.length}</strong> teams for Round 2.
                  </p>
                  <div className="p-3 bg-slate-800/60 rounded-xl border border-slate-700/60 text-slate-200">
                    <span className="text-[11px] text-slate-400 uppercase tracking-wider block">Assigned Round 2 Fee</span>
                    <span className="font-mono text-xl font-bold text-emerald-400">₹{commonRound2Fee}</span>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Each shortlisted team will receive this exact common fee. Individual team fees cannot be set.
                    </p>
                  </div>
                </div>

                <div className="flex justify-end space-x-3 pt-3 border-t border-slate-800">
                  <button
                    onClick={() => setShortlistModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleBatchShortlist('Selected for Round 2')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-lg shadow-emerald-600/30"
                  >
                    Confirm Shortlisting (₹{commonRound2Fee})
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: PAYMENTS AUDIT & QR ================= */}
      {activeTab === 'payments' && (
        <div className="space-y-6">
          {/* QR Upload Section */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-2">
              <QrCode className="w-4 h-4" />
              <span>Static UPI QR Code</span>
            </div>
            <h2 className="text-lg font-bold text-white mb-2">Update Payment QR Code & UPI ID</h2>
            <p className="text-xs text-slate-400 max-w-2xl mb-4">
              Upload the official payment QR code image (PNG, JPEG, WEBP) and specify the college/trustee UPI VPA ID displayed to shortlisted teams.
            </p>

            <form onSubmit={handleUploadQr} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
                  QR Image (Max 5 MB)
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => setQrFile(e.target.files[0])}
                  className="w-full text-xs text-slate-400 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-slate-800 file:text-indigo-400 hover:file:bg-slate-700 cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
                  UPI VPA ID (Optional)
                </label>
                <input
                  type="text"
                  placeholder="innovathon2026@srit"
                  value={qrUpiId}
                  onChange={(e) => setQrUpiId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                />
              </div>

              <div>
                <button
                  type="submit"
                  disabled={qrUploading || !qrFile}
                  className="w-full px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold transition flex items-center justify-center space-x-2 shadow-lg shadow-indigo-600/30"
                >
                  <Upload className="w-4 h-4" />
                  <span>{qrUploading ? 'Uploading...' : 'Save QR & UPI'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Common Fees Configuration Dual-Card */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Round 2 Fee */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider">
                  <CreditCard className="w-4 h-4" />
                  <span>Round 2 Common Fee</span>
                </div>
                {round2FeeLocked && (
                  <span className="bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] px-2 py-0.5 rounded font-mono font-bold">
                    LOCKED
                  </span>
                )}
              </div>
              <div>
                <span className="text-xl font-bold font-mono text-white">₹{commonRound2Fee}</span>
                <p className="text-[11px] text-slate-400 mt-0.5">Applied to all teams shortlisted for Round 2.</p>
              </div>
              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="number"
                  min="0"
                  max="50000"
                  disabled={round2FeeLocked}
                  value={commonRound2Fee}
                  onChange={(e) => setCommonRound2Fee(e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-mono w-28 focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-50"
                />
                <button
                  onClick={handleSaveCommonFee}
                  disabled={savingFee || round2FeeLocked}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold transition"
                >
                  {savingFee ? 'Saving...' : 'Update'}
                </button>
              </div>
            </div>

            {/* Round 3 Fee */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-purple-400 text-xs font-semibold uppercase tracking-wider">
                  <Sparkles className="w-4 h-4" />
                  <span>Round 3 Common Fee</span>
                </div>
                {round3FeeLocked && (
                  <span className="bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] px-2 py-0.5 rounded font-mono font-bold">
                    LOCKED
                  </span>
                )}
              </div>
              <div>
                <span className="text-xl font-bold font-mono text-white">₹{commonRound3Fee}</span>
                <p className="text-[11px] text-slate-400 mt-0.5">Applied to all teams advanced to Round 3.</p>
              </div>
              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="number"
                  min="0"
                  max="50000"
                  disabled={round3FeeLocked}
                  value={commonRound3Fee}
                  onChange={(e) => setCommonRound3Fee(e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-mono w-28 focus:outline-none focus:ring-2 focus:ring-purple-500 disabled:opacity-50"
                />
                <button
                  onClick={handleSaveCommonRound3Fee}
                  disabled={savingRound3Fee || round3FeeLocked}
                  className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white text-xs font-bold transition"
                >
                  {savingRound3Fee ? 'Saving...' : 'Update'}
                </button>
              </div>
            </div>
          </div>

          {/* Payment List Header & Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/60 border border-slate-800 p-4 rounded-xl">
            <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider">
              Payments Directory ({payments.length})
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-slate-500 font-semibold uppercase">Round:</span>
              <button
                onClick={() => handleFilterPayments(paymentStatusFilter, '')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  paymentRoundFilter === '' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white bg-slate-800'
                }`}
              >
                All
              </button>
              <button
                onClick={() => handleFilterPayments(paymentStatusFilter, '2')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  paymentRoundFilter === '2' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white bg-slate-800'
                }`}
              >
                Round 2
              </button>
              <button
                onClick={() => handleFilterPayments(paymentStatusFilter, '3')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  paymentRoundFilter === '3' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white bg-slate-800'
                }`}
              >
                Round 3
              </button>

              <span className="text-slate-700">|</span>

              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <button
                onClick={() => handleFilterPayments('', paymentRoundFilter)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  paymentStatusFilter === '' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white bg-slate-800'
                }`}
              >
                All
              </button>
              <button
                onClick={() => handleFilterPayments('Submitted', paymentRoundFilter)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  paymentStatusFilter === 'Submitted' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white bg-slate-800'
                }`}
              >
                Submitted
              </button>
              <button
                onClick={() => handleFilterPayments('Verified', paymentRoundFilter)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  paymentStatusFilter === 'Verified' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white bg-slate-800'
                }`}
              >
                Verified
              </button>
              <button
                onClick={() => handleFilterPayments('Rejected', paymentRoundFilter)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  paymentStatusFilter === 'Rejected' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white bg-slate-800'
                }`}
              >
                Rejected
              </button>
            </div>
          </div>

          {/* Payments Table */}
          {loading ? (
            <div className="py-16 text-center text-slate-500 bg-slate-900 border border-slate-800 rounded-2xl">
              <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              <p className="text-xs">Loading payments audit...</p>
            </div>
          ) : payments.length === 0 ? (
            <div className="py-16 text-center text-slate-500 bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <CreditCard className="w-10 h-10 mx-auto text-slate-600 mb-2" />
              <p className="text-sm font-semibold text-slate-300">No Payments Matching Filter</p>
            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-800/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-800">
                    <tr>
                      <th className="p-4">Round</th>
                      <th className="p-4">Team</th>
                      <th className="p-4">Transaction UTR</th>
                      <th className="p-4">Amount</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Submitted At</th>
                      <th className="p-4">Proof Screenshot</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {payments.map((p) => {
                      return (
                        <tr key={p._id} className="hover:bg-slate-800/40 transition">
                          <td className="p-4">
                            {p.round === 3 ? (
                              <span className="px-2 py-0.5 rounded bg-purple-500/10 border border-purple-500/20 text-purple-400 font-mono text-[10px] font-bold">
                                Round 3
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-blue-500/10 border border-blue-500/20 text-blue-400 font-mono text-[10px] font-bold">
                                Round 2
                              </span>
                            )}
                          </td>
                          <td className="p-4">
                            <span className="font-mono font-bold text-indigo-400 block">{p.team?.teamId}</span>
                            <span className="text-white font-medium">{p.team?.teamName}</span>
                          </td>
                          <td className="p-4 font-mono font-bold text-slate-200">{p.transactionId}</td>
                          <td className="p-4 font-mono font-bold text-emerald-400">₹{p.amount}</td>
                          <td className="p-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                                p.status === 'Verified'
                                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                                  : p.status === 'Rejected'
                                  ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                                  : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                              }`}
                            >
                              {p.status}
                            </span>
                            {p.status === 'Rejected' && p.rejectionReason && (
                              <p className="text-[10px] text-rose-400 mt-1 max-w-xs">{p.rejectionReason}</p>
                            )}
                          </td>
                          <td className="p-4 text-slate-400">
                            {new Date(p.submittedAt || p.createdAt).toLocaleString('en-IN')}
                          </td>
                          <td className="p-4">
                            <button
                              onClick={() => handleViewScreenshot(p)}
                              className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition"
                            >
                              <Eye className="w-3.5 h-3.5 mr-1" />
                              View
                            </button>
                          </td>
                          <td className="p-4 text-right space-x-2">
                            {p.status === 'Submitted' && (
                              <>
                                <button
                                  onClick={() => handleVerifyPayment(p._id)}
                                  className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-sm"
                                >
                                  Verify
                                </button>
                                <button
                                  onClick={() => {
                                    setSelectedPayment(p);
                                    setRejectModalOpen(true);
                                  }}
                                  className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition shadow-sm"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Screenshot Modal */}
          {screenshotModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div>
                    <h3 className="text-base font-bold text-white">Payment Screenshot</h3>
                    <p className="text-xs text-slate-400">
                      UTR: <span className="font-mono text-indigo-400">{selectedPayment?.transactionId}</span>
                    </p>
                  </div>
                  <button onClick={() => setScreenshotModalOpen(false)} className="text-slate-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="rounded-2xl overflow-hidden bg-black flex items-center justify-center max-h-[60vh]">
                  {screenshotBlobUrl ? (
                    <img src={screenshotBlobUrl} alt="Payment Proof" className="max-h-[60vh] object-contain" />
                  ) : (
                    <p className="p-8 text-xs text-slate-500">Loading screenshot...</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Reject Reason Modal */}
          {rejectModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <h3 className="text-base font-bold text-white flex items-center space-x-2 text-rose-400">
                    <XCircle className="w-5 h-5" />
                    <span>Reject Payment Proof</span>
                  </h3>
                  <button onClick={() => setRejectModalOpen(false)} className="text-slate-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="text-xs text-slate-400">
                  Provide an explanation why this payment was rejected (e.g. UTR mismatch, invalid screenshot, incorrect amount). The student team will receive this feedback and may resubmit.
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
                    Rejection Reason
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Enter reason..."
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                <div className="flex justify-end space-x-3 pt-3 border-t border-slate-800">
                  <button
                    onClick={() => setRejectModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleRejectPayment}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition"
                  >
                    Confirm Rejection
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: ROUND 2 EVALUATION ================= */}
      {activeTab === 'round2' && (
        <div className="space-y-4">
          <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl text-xs text-slate-400">
            Review detailed technical implementations submitted by teams that verified payment. Advance qualified teams to Round 3 (On-Site 24-hr Hackathon).
          </div>

          {/* Common Round 3 Fee Configuration Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
            <div>
              <div className="flex items-center space-x-2 text-purple-400 text-xs font-semibold uppercase tracking-wider mb-1">
                <CreditCard className="w-4 h-4" />
                <span>Common Round 3 Registration Fee</span>
                {round3FeeLocked && (
                  <span className="bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] px-2 py-0.5 rounded font-mono font-bold">
                    LOCKED (Round 3 Started)
                  </span>
                )}
              </div>
              <h3 className="text-base font-bold text-white">Configured Round 3 Fee: ₹{commonRound3Fee}</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Every team selected and advanced to Round 3 will receive this exact common fee. Individual team fee overrides are not permitted.
              </p>
            </div>
            <div className="flex items-center space-x-2">
              <div className="relative">
                <span className="absolute left-3 top-2 text-slate-400 text-xs font-mono">₹</span>
                <input
                  type="number"
                  min="0"
                  max="50000"
                  disabled={round3FeeLocked}
                  value={commonRound3Fee}
                  onChange={(e) => setCommonRound3Fee(e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-xl pl-7 pr-3 py-1.5 text-xs text-white font-mono w-28 focus:outline-none focus:ring-2 focus:ring-purple-500 disabled:opacity-50"
                />
              </div>
              <button
                onClick={handleSaveCommonRound3Fee}
                disabled={savingRound3Fee || round3FeeLocked}
                className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white text-xs font-bold transition shadow-sm"
              >
                {savingRound3Fee ? 'Saving...' : 'Update Fee'}
              </button>
            </div>
          </div>

          {loading ? (
            <div className="py-16 text-center text-slate-500 bg-slate-900 border border-slate-800 rounded-2xl">
              <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              <p className="text-xs">Loading Round 2 submissions...</p>
            </div>
          ) : round2Submissions.length === 0 ? (
            <div className="py-16 text-center text-slate-500 bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <Layers className="w-10 h-10 mx-auto text-slate-600 mb-2" />
              <p className="text-sm font-semibold text-slate-300">No Round 2 Submissions Found</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {round2Submissions.map((sub) => {
                const team = sub.team || {};
                return (
                  <div
                    key={sub._id}
                    className="bg-slate-900 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition space-y-4"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center space-x-2 mb-1">
                          <span className="font-mono text-xs font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                            {team.teamId}
                          </span>
                          <span className="font-semibold text-white text-xs">{team.teamName}</span>
                          <span className="text-slate-500 text-xs">•</span>
                          <span className="text-xs text-slate-400">{team.domain}</span>
                        </div>
                        <h3 className="text-base font-bold text-white">{sub.title}</h3>
                        <p className="text-xs text-slate-400 mt-1">
                          Languages: <span className="font-mono text-slate-200">{sub.languages}</span> • Frameworks: <span className="font-mono text-slate-200">{sub.frameworks}</span>
                        </p>
                      </div>

                      <div className="flex items-center space-x-3">
                        <button
                          onClick={() => setSelectedR2Submission(sub)}
                          className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition flex items-center space-x-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect</span>
                        </button>
                        <button
                          onClick={() => handleEvaluateRound2(team._id, 'Selected for Round 3')}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-sm"
                        >
                          Select for Round 3
                        </button>
                        <button
                          onClick={() => handleEvaluateRound2(team._id, 'Not Selected')}
                          className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition shadow-sm"
                        >
                          Not Selected
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Detailed Modal */}
          {selectedR2Submission && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
              <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl my-8 space-y-5">
                <div className="flex items-start justify-between pb-3 border-b border-slate-800">
                  <div>
                    <span className="font-mono text-xs font-bold text-indigo-400">
                      {selectedR2Submission.team?.teamId} — {selectedR2Submission.team?.teamName}
                    </span>
                    <h2 className="text-xl font-bold text-white mt-1">{selectedR2Submission.title}</h2>
                  </div>
                  <button onClick={() => setSelectedR2Submission(null)} className="text-slate-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-1">Implementation Approach</h4>
                    <div className="bg-slate-800/40 p-3 rounded-xl border border-slate-800 text-slate-200 whitespace-pre-wrap">
                      {selectedR2Submission.implementationApproach}
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-1">Technical Architecture</h4>
                    <div className="bg-slate-800/40 p-3 rounded-xl border border-slate-800 text-slate-200 whitespace-pre-wrap">
                      {selectedR2Submission.technicalArchitecture}
                    </div>
                  </div>

                  {selectedR2Submission.demoLink && (
                    <div>
                      <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-1">Demo / Repo Link</h4>
                      <a
                        href={selectedR2Submission.demoLink}
                        target="_blank"
                        rel="noreferrer"
                        className="text-indigo-400 underline font-mono"
                      >
                        {selectedR2Submission.demoLink}
                      </a>
                    </div>
                  )}
                </div>

                <div className="flex justify-end pt-3 border-t border-slate-800">
                  <button
                    onClick={() => setSelectedR2Submission(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 4: ROUND 3 ON-SITE & FINALISTS ================= */}
      {activeTab === 'round3' && (
        <div className="space-y-6">
          {/* Venue Configuration Form */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-2">
              <MapPin className="w-4 h-4" />
              <span>Round 3 On-Site Logistics</span>
            </div>
            <h2 className="text-lg font-bold text-white mb-2">Configure On-Site Venue & 24-Hour Instructions</h2>
            <p className="text-xs text-slate-400 max-w-2xl mb-4">
              Enter the physical campus venue, address, mandatory reporting date & time, and essential instructions for Round 3 qualifiers.
            </p>

            <form onSubmit={handleSaveVenue} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
                    Venue Name / Hall
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CSE Seminar Hall & Innovation Hub"
                    value={venueConfig.venue}
                    onChange={(e) => setVenueConfig({ ...venueConfig, venue: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
                    Reporting Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    value={venueConfig.reportingTime}
                    onChange={(e) => setVenueConfig({ ...venueConfig, reportingTime: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
                  Full Campus Address
                </label>
                <input
                  type="text"
                  placeholder="e.g. Srinivasa Ramanujan Institute of Technology, Rotary Nagar, Anantapur, AP - 515701"
                  value={venueConfig.address}
                  onChange={(e) => setVenueConfig({ ...venueConfig, address: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
                  24-Hour Hackathon Rules & Guidelines
                </label>
                <textarea
                  rows={4}
                  placeholder="Enter Wi-Fi access info, hardware checklist, food arrangements, code evaluation criteria..."
                  value={venueConfig.instructions}
                  onChange={(e) => setVenueConfig({ ...venueConfig, instructions: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingVenue}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold transition flex items-center space-x-2 shadow-lg shadow-indigo-600/30"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{savingVenue ? 'Saving Logistics...' : 'Save Logistics'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Finalists & Awards Directory */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider">
              <Award className="w-4 h-4" />
              <span>Round 3 Qualifiers & Finalist Awards</span>
            </div>
            <h2 className="text-lg font-bold text-white">Designate Finalists & Final Standings</h2>

            {round3Teams.length === 0 ? (
              <div className="py-8 text-center text-slate-500 text-xs">
                No teams have advanced to Round 3 yet. Use the Round 2 tab to evaluate and advance qualifiers.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-800/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-800">
                    <tr>
                      <th className="p-3">Team</th>
                      <th className="p-3">Domain</th>
                      <th className="p-3">College</th>
                      <th className="p-3">Finalist Status</th>
                      <th className="p-3 text-right">Award Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {round3Teams.map((t) => (
                      <tr key={t._id} className="hover:bg-slate-800/40 transition">
                        <td className="p-3">
                          <span className="font-mono font-bold text-indigo-400 block">{t.teamId}</span>
                          <span className="text-white font-medium">{t.teamName}</span>
                        </td>
                        <td className="p-3">{t.domain}</td>
                        <td className="p-3 text-slate-400">{t.college}</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-500/10 text-purple-300 border border-purple-500/30">
                            Round 3 Qualified
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => {
                              setAwardModalTeam(t);
                              setIsFinalistCheck(true);
                              setAwardText('Winner');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition shadow-sm flex items-center space-x-1.5 ml-auto"
                          >
                            <Award className="w-3.5 h-3.5" />
                            <span>Assign Award</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Award Modal */}
          {awardModalTeam && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <h3 className="text-base font-bold text-white flex items-center space-x-2 text-amber-400">
                    <Award className="w-5 h-5" />
                    <span>Assign Award & Designation</span>
                  </h3>
                  <button onClick={() => setAwardModalTeam(null)} className="text-slate-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="text-xs text-slate-400">
                  Assigning award for team <strong className="text-white">{awardModalTeam.teamName}</strong> ({awardModalTeam.teamId}).
                </div>

                <div className="space-y-3">
                  <label className="flex items-center space-x-2 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isFinalistCheck}
                      onChange={(e) => setIsFinalistCheck(e.target.checked)}
                      className="rounded bg-slate-800 border-slate-700 text-indigo-600 focus:ring-0"
                    />
                    <span>Designate as Official INNOVATHON 2026 Finalist</span>
                  </label>

                  <div>
                    <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
                      Award Rank / Title
                    </label>
                    <select
                      value={awardText}
                      onChange={(e) => setAwardText(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="Winner">Winner (1st Place)</option>
                      <option value="First Runner-Up">First Runner-Up (2nd Place)</option>
                      <option value="Second Runner-Up">Second Runner-Up (3rd Place)</option>
                      <option value="Special Mention">Special Mention / Best Innovation</option>
                      <option value="Finalist Qualifier">Finalist Qualifier</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end space-x-3 pt-3 border-t border-slate-800">
                  <button
                    onClick={() => setAwardModalTeam(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleAwardFinalist}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition shadow-lg shadow-amber-600/30"
                  >
                    Record Award
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
