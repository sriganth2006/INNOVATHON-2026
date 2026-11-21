/**
 * AdminRoundManagement.jsx — Unified administrator dashboard for:
 * 1. Round 1 shortlisting with dynamic common fee snapshot
 * 2. Payment verification audit, duplicate UTR protection, history drawer & UPI QR setup
 * 3. Round 2 technical evaluation & advancement to Round 3
 * 4. Round 3 on-site hackathon logistics & finalist award management
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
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
  Search,
  Copy,
  Check,
  ExternalLink,
  History,
  Lock,
  AlertCircle,
  Sparkles,
  Download,
} from 'lucide-react';

export default function AdminRoundManagement() {
  const [activeTab, setActiveTab] = useState('round1'); // 'round1', 'payments', 'round2', 'round3'
  const [loading, setLoading] = useState(false);

  // ── Tab 1: Round 1 Data ──────────────────────────────────────────────────────
  const [round1Submissions, setRound1Submissions] = useState([]);
  const [selectedTeamsForShortlist, setSelectedTeamsForShortlist] = useState([]);
  const [shortlistModalOpen, setShortlistModalOpen] = useState(false);
  const [commonRound2Fee, setCommonRound2Fee] = useState(500);
  const [savingFee, setSavingFee] = useState(false);
  const [round1Search, setRound1Search] = useState('');
  const [round1DomainFilter, setRound1DomainFilter] = useState('');
  const [round1StatusFilter, setRound1StatusFilter] = useState('');
  const [selectedR1Submission, setSelectedR1Submission] = useState(null);

  // ── Tab 2: Payments Data & Settings ──────────────────────────────────────────
  const [payments, setPayments] = useState([]);
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [paymentRoundFilter, setPaymentRoundFilter] = useState(''); // '', '2', '3'
  const [paymentSearch, setPaymentSearch] = useState('');
  const [copiedTxId, setCopiedTxId] = useState('');
  const [commonRound3Fee, setCommonRound3Fee] = useState(1000);
  const [savingRound3Fee, setSavingRound3Fee] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [qrFile, setQrFile] = useState(null);
  const [qrUpiId, setQrUpiId] = useState('');
  const [qrUploading, setQrUploading] = useState(false);
  const [screenshotModalOpen, setScreenshotModalOpen] = useState(false);
  const [screenshotBlobUrl, setScreenshotBlobUrl] = useState(null);

  // Payment History Drawer / Modal
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyTeam, setHistoryTeam] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [paymentHistoryList, setPaymentHistoryList] = useState([]);

  // ── Tab 3: Round 2 Data ──────────────────────────────────────────────────────
  const [round2Submissions, setRound2Submissions] = useState([]);
  const [selectedR2Submission, setSelectedR2Submission] = useState(null);
  const [r2Search, setR2Search] = useState('');

  // ── Tab 4: Round 3 Data ──────────────────────────────────────────────────────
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
          submissionService.getAllSubmissions({ round: 1, limit: 100 }),
          paymentService.getRound2Fee().catch(() => ({ data: { round2Fee: 500 } })),
        ]);
        if (subRes.success) {
          setRound1Submissions(subRes.data.submissions || []);
        }
        if (feeRes?.data?.round2Fee !== undefined) {
          setCommonRound2Fee(feeRes.data.round2Fee);
        }
      } else if (activeTab === 'payments') {
        const params = {};
        if (paymentStatusFilter) params.status = paymentStatusFilter;
        if (paymentRoundFilter) params.round = paymentRoundFilter;

        const [payRes, r2FeeRes, r3FeeRes] = await Promise.all([
          paymentService.listPayments(params),
          paymentService.getRound2Fee().catch(() => ({ data: { round2Fee: 500 } })),
          paymentService.getRound3Fee().catch(() => ({ data: { round3Fee: 1000 } })),
        ]);

        if (payRes.success) {
          setPayments(payRes.data.payments || []);
        }
        if (r2FeeRes?.data) {
          setCommonRound2Fee(r2FeeRes.data.round2Fee);
        }
        if (r3FeeRes?.data) {
          setCommonRound3Fee(r3FeeRes.data.round3Fee);
        }
      } else if (activeTab === 'round2') {
        const [r2SubRes, feeRes] = await Promise.all([
          submissionService.getAllSubmissions({ round: 2, limit: 100 }),
          paymentService.getRound3Fee().catch(() => ({ data: { round3Fee: 1000 } })),
        ]);
        if (r2SubRes.success) {
          setRound2Submissions(r2SubRes.data.submissions || []);
        }
        if (feeRes?.data?.round3Fee !== undefined) {
          setCommonRound3Fee(feeRes.data.round3Fee);
        }
      } else if (activeTab === 'round3') {
        const [venueRes, r2Res] = await Promise.all([
          paymentService.getRound3Venue(),
          submissionService.getAllSubmissions({ round: 2, limit: 100 }),
        ]);
        if (venueRes.success && (venueRes.data?.round3Venue || venueRes.data?.settings)) {
          const s = venueRes.data.round3Venue || venueRes.data.settings;
          setVenueConfig({
            venue: s.name || s.round3Venue || s.venue || '',
            address: s.address || s.round3Address || '',
            reportingTime: s.reportingTime || (s.round3ReportingTime ? new Date(s.round3ReportingTime).toISOString().slice(0, 16) : ''),
            instructions: s.instructions || s.round3Instructions || '',
          });
        }
        if (r2Res.success) {
          const subs = r2Res.data.submissions || [];
          const r3 = subs
            .filter((s) => s.team?.currentRound >= 3 || s.team?.status === 'Finalist' || s.team?.status === 'Qualified for Next Round')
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

  // ── TAB 1 ACTIONS: ROUND 1 SHORTLISTING ──────────────────────────────────────
  const handleToggleSelectTeam = (teamId) => {
    setSelectedTeamsForShortlist((prev) =>
      prev.includes(teamId) ? prev.filter((id) => id !== teamId) : [...prev, teamId]
    );
  };

  const handleSelectAllFiltered = (filtered) => {
    const ids = filtered.map((sub) => sub.team?._id).filter(Boolean);
    if (ids.length === 0) return;
    const allSelected = ids.every((id) => selectedTeamsForShortlist.includes(id));
    if (allSelected) {
      setSelectedTeamsForShortlist((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setSelectedTeamsForShortlist((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const handleSaveCommonFee = async () => {
    if (isNaN(Number(commonRound2Fee)) || Number(commonRound2Fee) < 0) {
      toast.error('Please enter a valid non-negative fee amount');
      return;
    }
    setSavingFee(true);
    try {
      const res = await paymentService.updateRound2Fee(Number(commonRound2Fee));
      if (res.success) {
        toast.success(res.message || `Common Round 2 fee updated to ₹${commonRound2Fee}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update Round 2 fee');
    } finally {
      setSavingFee(false);
    }
  };

  const handleSingleShortlist = async (teamId, action = 'shortlist') => {
    try {
      const res = await paymentService.shortlistRound1([{ teamId, action }]);
      if (res.success) {
        toast.success(
          action === 'shortlist'
            ? `Team shortlisted for Round 2 with fee snapshot ₹${commonRound2Fee}`
            : 'Team marked Not Selected'
        );
        loadTabData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Evaluation update failed');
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

  // ── TAB 2 ACTIONS: PAYMENTS AUDIT & VERIFICATION ─────────────────────────────
  const handleFilterPayments = async (status, round) => {
    const newStatus = status !== undefined ? status : paymentStatusFilter;
    const newRound = round !== undefined ? round : paymentRoundFilter;
    setPaymentStatusFilter(newStatus);
    setPaymentRoundFilter(newRound);
    setLoading(true);
    try {
      const params = {};
      if (newStatus && newStatus !== 'All') params.status = newStatus;
      if (newRound && newRound !== 'All') params.round = newRound;
      const res = await paymentService.listPayments(params);
      if (res.success) setPayments(res.data.payments || []);
    } catch (err) {
      toast.error('Failed to filter payments');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyUtr = (utr) => {
    if (!utr) return;
    navigator.clipboard.writeText(utr);
    setCopiedTxId(utr);
    toast.success(`Copied UTR: ${utr}`);
    setTimeout(() => setCopiedTxId(''), 2000);
  };

  const handleSaveCommonRound3Fee = async () => {
    if (isNaN(Number(commonRound3Fee)) || Number(commonRound3Fee) < 0) {
      toast.error('Please enter a valid non-negative fee amount');
      return;
    }
    setSavingRound3Fee(true);
    try {
      const res = await paymentService.updateRound3Fee(Number(commonRound3Fee));
      if (res.success) {
        toast.success(res.message || `Common Round 3 fee updated to ₹${commonRound3Fee}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update Round 3 fee');
    } finally {
      setSavingRound3Fee(false);
    }
  };

  const handleVerifyPayment = async (paymentId) => {
    if (!window.confirm('Are you sure you want to verify this payment? This will unlock the next round for this team.')) {
      return;
    }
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
      toast.error('Please enter a mandatory rejection reason');
      return;
    }
    try {
      const res = await paymentService.rejectPayment(selectedPayment._id, rejectionReason.trim());
      if (res.success) {
        toast.success('Payment proof rejected. Team notified to re-submit.');
        setRejectModalOpen(false);
        setRejectionReason('');
        setSelectedPayment(null);
        loadTabData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Rejection failed');
    }
  };

  const handleViewScreenshot = (payment) => {
    setSelectedPayment(payment);
    const token = localStorage.getItem('token');
    const url = `/api/payments/${payment._id}/screenshot?token=${encodeURIComponent(token || '')}`;
    setScreenshotBlobUrl(url);
    setScreenshotModalOpen(true);
  };

  const handleInspectPaymentHistory = async (team) => {
    if (!team?._id) return;
    setHistoryTeam(team);
    setHistoryModalOpen(true);
    setHistoryLoading(true);
    try {
      const res = await paymentService.getTeamPaymentHistory(team._id);
      if (res.success) {
        setPaymentHistoryList(res.data.payments || []);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load payment history');
    } finally {
      setHistoryLoading(false);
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
        toast.success('Payment QR and UPI ID updated successfully!');
        setQrFile(null);
        setQrUpiId('');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to upload QR code');
    } finally {
      setQrUploading(false);
    }
  };

  // ── TAB 3 ACTIONS: ROUND 2 EVALUATION ────────────────────────────────────────
  const handleEvaluateRound2 = async (teamId, result) => {
    try {
      const action = result === 'Selected for Round 3' ? 'advance' : 'reject';
      const res = await paymentService.evaluateRound2([{ teamId, action }]);
      if (res.success) {
        toast.success(
          action === 'advance'
            ? `Team advanced to Round 3 with fee snapshot ₹${commonRound3Fee}`
            : 'Team marked Not Selected'
        );
        setSelectedR2Submission(null);
        loadTabData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Evaluation update failed');
    }
  };

  // ── TAB 4 ACTIONS: ROUND 3 ON-SITE & FINALISTS ──────────────────────────────
  const handleSaveVenue = async (e) => {
    e.preventDefault();
    setSavingVenue(true);
    try {
      const res = await paymentService.updateRound3Venue({
        name: venueConfig.venue,
        venue: venueConfig.venue,
        address: venueConfig.address,
        reportingTime: venueConfig.reportingTime || '08:30 AM IST',
        date: new Date().toISOString(),
        instructions: venueConfig.instructions,
      });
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
      const action = awardText.trim() ? 'award' : 'finalist';
      const res = await paymentService.evaluateRound3([
        {
          teamId: awardModalTeam._id,
          action,
          award: awardText.trim() || 'Finalist',
        },
      ]);
      if (res.success) {
        toast.success('Finalist award recorded successfully!');
        setAwardModalTeam(null);
        loadTabData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record finalist award');
    }
  };

  // ── Filtered Collections ─────────────────────────────────────────────────────
  const filteredRound1 = round1Submissions.filter((sub) => {
    const t = sub.team || {};
    const matchesSearch =
      !round1Search ||
      t.teamName?.toLowerCase().includes(round1Search.toLowerCase()) ||
      t.teamId?.toLowerCase().includes(round1Search.toLowerCase()) ||
      t.leader?.fullName?.toLowerCase().includes(round1Search.toLowerCase()) ||
      sub.title?.toLowerCase().includes(round1Search.toLowerCase());

    const matchesDomain = !round1DomainFilter || t.domain === round1DomainFilter;
    const matchesStatus =
      !round1StatusFilter ||
      (round1StatusFilter === 'Qualified' && t.status === 'Qualified for Next Round') ||
      (round1StatusFilter === 'Not Selected' && t.status === 'Not Selected') ||
      (round1StatusFilter === 'Pending' && t.status !== 'Qualified for Next Round' && t.status !== 'Not Selected');

    return matchesSearch && matchesDomain && matchesStatus;
  });

  const filteredPayments = payments.filter((p) => {
    if (!paymentSearch) return true;
    const s = paymentSearch.toLowerCase();
    const tId = p.team?.teamId?.toLowerCase() || '';
    const tName = p.team?.teamName?.toLowerCase() || '';
    const tx = p.transactionId?.toLowerCase() || '';
    return tId.includes(s) || tName.includes(s) || tx.includes(s);
  });

  const filteredRound2 = round2Submissions.filter((sub) => {
    if (!r2Search) return true;
    const s = r2Search.toLowerCase();
    const t = sub.team || {};
    return (
      t.teamId?.toLowerCase().includes(s) ||
      t.teamName?.toLowerCase().includes(s) ||
      sub.title?.toLowerCase().includes(s)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl">
        <div>
          <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <Layers className="w-4 h-4" />
            <span>Hackathon Operations</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Rounds, Payments & Shortlisting
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Centrally manage Round 1 abstract evaluations, student fee audits, Round 2 technical selections, and on-site Round 3 finalist awards.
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
            <ExportButtons resource="round2-submissions" title="Round 2 Submissions" />
          )}
          {activeTab === 'round3' && (
            <ExportButtons resource="results" filters={{ round: 'Round 3' }} title="Finalists" />
          )}
          <button
            onClick={loadTabData}
            disabled={loading}
            className="inline-flex items-center px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab('round1')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center space-x-2 ${
            activeTab === 'round1'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Round 1 – Shortlisting</span>
        </button>

        <button
          onClick={() => setActiveTab('payments')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center space-x-2 ${
            activeTab === 'payments'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>Payment Verification & QR</span>
        </button>

        <button
          onClick={() => setActiveTab('round2')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center space-x-2 ${
            activeTab === 'round2'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Round 2 – Evaluation</span>
        </button>

        <button
          onClick={() => setActiveTab('round3')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center space-x-2 ${
            activeTab === 'round3'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>Round 3 – Finalists & Logistics</span>
        </button>
      </div>

      {/* ================= TAB 1: ROUND 1 SHORTLISTING ================= */}
      {activeTab === 'round1' && (
        <div className="space-y-4">
          {/* Common Fee Configuration Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
            <div>
              <div className="flex items-center space-x-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-1">
                <CreditCard className="w-4 h-4" />
                <span>Round 2 Common Registration Fee</span>
              </div>
              <h3 className="text-base font-bold text-white">Configured Round 2 Fee: ₹{commonRound2Fee}</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Applied to all teams newly shortlisted for Round 2. Previously shortlisted teams retain their stored fee snapshot.
              </p>
            </div>
            <div className="flex items-center space-x-2">
              <div className="relative">
                <span className="absolute left-3 top-2 text-slate-400 text-xs font-mono">₹</span>
                <input
                  type="number"
                  min="0"
                  max="50000"
                  value={commonRound2Fee}
                  onChange={(e) => setCommonRound2Fee(e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-xl pl-7 pr-3 py-1.5 text-xs text-white font-mono w-28 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <button
                onClick={handleSaveCommonFee}
                disabled={savingFee}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold transition shadow-sm"
              >
                {savingFee ? 'Saving...' : 'Update Fee'}
              </button>
            </div>
          </div>

          {/* Search, Filter & Batch Control Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-900/70 border border-slate-800 p-4 rounded-xl">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-[220px]">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search team, leader, title..."
                  value={round1Search}
                  onChange={(e) => setRound1Search(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <select
                value={round1DomainFilter}
                onChange={(e) => setRound1DomainFilter(e.target.value)}
                className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">All Domains</option>
                <option value="Generative AI & Intelligent Systems">Gen AI</option>
                <option value="Smart Automation, IoT & Robotics">Smart IoT & Robotics</option>
                <option value="Next-Gen Web, Cloud & Cyber Security">Web, Cloud & Security</option>
                <option value="Open Innovation for Social Good">Open Innovation</option>
              </select>

              <select
                value={round1StatusFilter}
                onChange={(e) => setRound1StatusFilter(e.target.value)}
                className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">All Statuses</option>
                <option value="Qualified">Qualified for Next Round</option>
                <option value="Pending">Pending Evaluation</option>
                <option value="Not Selected">Not Selected</option>
              </select>

              <span className="text-xs text-slate-400">
                Selected: <strong className="text-indigo-400">{selectedTeamsForShortlist.length}</strong>
              </span>
            </div>

            <div className="flex items-center space-x-3">
              <button
                onClick={() => setShortlistModalOpen(true)}
                disabled={selectedTeamsForShortlist.length === 0}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold transition shadow-lg shadow-emerald-600/20"
              >
                Shortlist Selected ({selectedTeamsForShortlist.length})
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

          {/* Round 1 Table */}
          {loading ? (
            <div className="py-16 text-center text-slate-500 bg-slate-900 border border-slate-800 rounded-2xl">
              <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              <p className="text-xs">Loading Round 1 submissions...</p>
            </div>
          ) : filteredRound1.length === 0 ? (
            <div className="py-16 text-center text-slate-500 bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <FileText className="w-10 h-10 mx-auto text-slate-600 mb-2" />
              <p className="text-sm font-semibold text-slate-300">No Round 1 Submissions Matching Filter</p>
            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-800/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-800">
                    <tr>
                      <th className="p-4 w-12 text-center">
                        <button
                          onClick={() => handleSelectAllFiltered(filteredRound1)}
                          className="text-slate-400 hover:text-white"
                          title="Select / Deselect All Visible"
                        >
                          <CheckSquare className="w-4 h-4" />
                        </button>
                      </th>
                      <th className="p-4">Team</th>
                      <th className="p-4">Submission Abstract</th>
                      <th className="p-4">Leader & College</th>
                      <th className="p-4">Mentor</th>
                      <th className="p-4">Domain</th>
                      <th className="p-4">Status & Payment</th>
                      <th className="p-4 font-mono text-center">Fee</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {filteredRound1.map((sub) => {
                      const team = sub.team || {};
                      const isSelected = selectedTeamsForShortlist.includes(team._id);
                      const isPaymentLocked = ['Submitted', 'Verified'].includes(team.paymentStatus);
                      const isQualified = team.status === 'Qualified for Next Round';
                      const isNotSelected = team.status === 'Not Selected';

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
                            <Link
                              to={`/admin/teams/${team._id}`}
                              className="font-mono font-bold text-indigo-400 hover:underline block"
                            >
                              {team.teamId}
                            </Link>
                            <span className="text-white font-medium">{team.teamName}</span>
                          </td>
                          <td className="p-4 max-w-xs">
                            <div className="font-medium text-white truncate" title={sub.title}>
                              {sub.title}
                            </div>
                            <button
                              onClick={() => setSelectedR1Submission(sub)}
                              className="inline-flex items-center text-[11px] text-indigo-400 hover:text-indigo-300 mt-1"
                            >
                              <Eye className="w-3 h-3 mr-1" />
                              Inspect Abstract
                            </button>
                          </td>
                          <td className="p-4">
                            <div className="text-slate-200 font-medium">
                              {sub.submittedBy?.fullName || team.leader?.fullName || '—'}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate max-w-[150px]">{team.college}</div>
                          </td>
                          <td className="p-4">
                            <span className="text-slate-300">
                              {team.mentorName || team.mentor?.fullName || '—'}
                            </span>
                          </td>
                          <td className="p-4">
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] border border-slate-700">
                              {team.domain}
                            </span>
                          </td>
                          <td className="p-4 space-y-1">
                            <div>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  isQualified
                                    ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                                    : isNotSelected
                                    ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                                    : 'bg-slate-800 text-slate-400 border-slate-700'
                                }`}
                              >
                                {isQualified ? 'Qualified for Round 2' : team.status}
                              </span>
                            </div>
                            {team.paymentStatus && team.paymentStatus !== 'Not Required' && (
                              <div className="flex items-center space-x-1">
                                <span
                                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded font-semibold ${
                                    team.paymentStatus === 'Verified'
                                      ? 'text-emerald-400 bg-emerald-950/60'
                                      : team.paymentStatus === 'Submitted'
                                      ? 'text-amber-400 bg-amber-950/60'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  Payment: {team.paymentStatus}
                                </span>
                              </div>
                            )}
                          </td>
                          <td className="p-4 text-center font-mono font-bold text-slate-200">
                            {team.paymentAmount ? `₹${team.paymentAmount}` : '—'}
                          </td>
                          <td className="p-4 text-right space-x-2">
                            {!isQualified && (
                              <button
                                onClick={() => handleSingleShortlist(team._id, 'shortlist')}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition"
                              >
                                Shortlist
                              </button>
                            )}
                            <button
                              onClick={() => handleSingleShortlist(team._id, 'reject')}
                              disabled={isPaymentLocked}
                              title={isPaymentLocked ? 'Payment is in progress/verified; cannot deselect' : ''}
                              className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-[11px] font-bold transition"
                            >
                              Reject
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Shortlist Batch Modal */}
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
                      Each shortlisted team will receive this exact common fee snapshot.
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

          {/* Inspect Round 1 Abstract Modal */}
          {selectedR1Submission && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
              <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl my-8 space-y-5">
                <div className="flex items-start justify-between pb-3 border-b border-slate-800">
                  <div>
                    <span className="font-mono text-xs font-bold text-indigo-400">
                      {selectedR1Submission.team?.teamId} — {selectedR1Submission.team?.teamName}
                    </span>
                    <h2 className="text-xl font-bold text-white mt-1">{selectedR1Submission.title}</h2>
                  </div>
                  <button onClick={() => setSelectedR1Submission(null)} className="text-slate-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-4 text-xs">
                  <div>
                    <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-1">Problem Statement</h4>
                    <div className="bg-slate-800/40 p-3 rounded-xl border border-slate-800 text-slate-200 whitespace-pre-wrap">
                      {selectedR1Submission.problemStatement}
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-1">Proposed Solution</h4>
                    <div className="bg-slate-800/40 p-3 rounded-xl border border-slate-800 text-slate-200 whitespace-pre-wrap">
                      {selectedR1Submission.proposedSolution}
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-1">Abstract Summary</h4>
                    <div className="bg-slate-800/40 p-3 rounded-xl border border-slate-800 text-slate-200 whitespace-pre-wrap">
                      {selectedR1Submission.abstract}
                    </div>
                  </div>

                  {selectedR1Submission.documents && selectedR1Submission.documents.length > 0 && (
                    <div>
                      <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-2">Uploaded Document(s)</h4>
                      <div className="flex flex-wrap gap-2">
                        {selectedR1Submission.documents.map((doc, idx) => (
                          <a
                            key={idx}
                            href={`/api/submissions/${selectedR1Submission._id}/document?fileIndex=${idx}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-indigo-400 font-mono text-xs transition"
                          >
                            <Download className="w-3.5 h-3.5 mr-1.5" />
                            <span>{doc.originalName || `Document-${idx + 1}.pdf`}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex justify-end pt-3 border-t border-slate-800">
                  <button
                    onClick={() => setSelectedR1Submission(null)}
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

      {/* ================= TAB 2: PAYMENTS AUDIT & QR ================= */}
      {activeTab === 'payments' && (
        <div className="space-y-6">
          {/* Dual Fee Configuration Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Round 2 Fee */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider">
                  <CreditCard className="w-4 h-4" />
                  <span>Round 2 Common Fee</span>
                </div>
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
                  value={commonRound2Fee}
                  onChange={(e) => setCommonRound2Fee(e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-mono w-28 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  onClick={handleSaveCommonFee}
                  disabled={savingFee}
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
                  value={commonRound3Fee}
                  onChange={(e) => setCommonRound3Fee(e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-mono w-28 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
                <button
                  onClick={handleSaveCommonRound3Fee}
                  disabled={savingRound3Fee}
                  className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white text-xs font-bold transition"
                >
                  {savingRound3Fee ? 'Saving...' : 'Update'}
                </button>
              </div>
            </div>
          </div>

          {/* QR Upload Section */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-2">
              <QrCode className="w-4 h-4" />
              <span>Static UPI QR Code</span>
            </div>
            <h2 className="text-lg font-bold text-white mb-2">Update Payment QR Code & UPI ID</h2>
            <p className="text-xs text-slate-400 max-w-2xl mb-4">
              Upload the official payment QR code image (PNG, JPEG, WEBP) and specify the UPI ID displayed to student leaders.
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
                  UPI ID (e.g. college@upi)
                </label>
                <input
                  type="text"
                  placeholder="craffix@upi"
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

          {/* Payment List Header, Search & Filter */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-900/60 border border-slate-800 p-4 rounded-xl">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-[220px]">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search team, ID, UTR..."
                  value={paymentSearch}
                  onChange={(e) => setPaymentSearch(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500 font-semibold uppercase">Round:</span>
                <button
                  onClick={() => handleFilterPayments(paymentStatusFilter, 'All')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                    paymentRoundFilter === '' || paymentRoundFilter === 'All'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white bg-slate-800'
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
              </div>

              <span className="text-slate-700">|</span>

              <div className="flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <button
                  onClick={() => handleFilterPayments('All', paymentRoundFilter)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                    paymentStatusFilter === '' || paymentStatusFilter === 'All'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white bg-slate-800'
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

            <div className="text-xs text-slate-400 font-semibold">
              Showing: <strong className="text-white">{filteredPayments.length}</strong> payments
            </div>
          </div>

          {/* Payments Table */}
          {loading ? (
            <div className="py-16 text-center text-slate-500 bg-slate-900 border border-slate-800 rounded-2xl">
              <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              <p className="text-xs">Loading payments audit...</p>
            </div>
          ) : filteredPayments.length === 0 ? (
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
                      <th className="p-4">Status & Audit</th>
                      <th className="p-4">Submitted At</th>
                      <th className="p-4">Proof</th>
                      <th className="p-4">History</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {filteredPayments.map((p) => {
                      const isVerified = p.status === 'Verified';
                      const isRejected = p.status === 'Rejected';
                      const isSubmitted = p.status === 'Submitted';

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
                            <Link
                              to={`/admin/teams/${p.team?._id}`}
                              className="font-mono font-bold text-indigo-400 hover:underline block"
                            >
                              {p.team?.teamId}
                            </Link>
                            <span className="text-white font-medium">{p.team?.teamName}</span>
                          </td>
                          <td className="p-4 font-mono font-bold text-slate-200">
                            <div className="flex items-center space-x-1.5">
                              <span>{p.transactionId}</span>
                              <button
                                onClick={() => handleCopyUtr(p.transactionId)}
                                className="text-slate-500 hover:text-indigo-400 transition"
                                title="Copy UTR"
                              >
                                {copiedTxId === p.transactionId ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </td>
                          <td className="p-4 font-mono font-bold text-emerald-400">₹{p.amount}</td>
                          <td className="p-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                                isVerified
                                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                                  : isRejected
                                  ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                                  : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                              }`}
                            >
                              {p.status}
                            </span>
                            {isVerified && p.verifiedBy && (
                              <p className="text-[10px] text-slate-400 mt-0.5">
                                by {p.verifiedBy.fullName || 'Admin'}
                              </p>
                            )}
                            {isRejected && p.rejectionReason && (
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
                          <td className="p-4">
                            <button
                              onClick={() => handleInspectPaymentHistory(p.team)}
                              className="inline-flex items-center px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold transition"
                              title="View all attempts for this team"
                            >
                              <History className="w-3.5 h-3.5 mr-1 text-indigo-400" />
                              Attempts
                            </button>
                          </td>
                          <td className="p-4 text-right space-x-2">
                            {isSubmitted && (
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
                            {isVerified && (
                              <span className="inline-flex items-center text-xs text-emerald-400 font-semibold">
                                <Lock className="w-3.5 h-3.5 mr-1 text-emerald-500" />
                                Verified & Locked
                              </span>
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

          {/* Secure Screenshot Preview Modal */}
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

          {/* Payment Attempt History Modal */}
          {historyModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center space-x-2">
                      <History className="w-4 h-4 text-indigo-400" />
                      <span>Payment Attempt History</span>
                    </h3>
                    <p className="text-xs text-slate-400">
                      Team: <strong className="text-white">{historyTeam?.teamName}</strong> ({historyTeam?.teamId})
                    </p>
                  </div>
                  <button onClick={() => setHistoryModalOpen(false)} className="text-slate-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {historyLoading ? (
                  <div className="py-8 text-center text-slate-500 text-xs">Loading attempt history...</div>
                ) : paymentHistoryList.length === 0 ? (
                  <div className="py-8 text-center text-slate-500 text-xs">No prior payment attempts recorded.</div>
                ) : (
                  <div className="space-y-3">
                    {paymentHistoryList.map((item, idx) => (
                      <div
                        key={item._id}
                        className="bg-slate-800/50 border border-slate-700/60 rounded-xl p-4 text-xs space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-white">
                            Attempt #{paymentHistoryList.length - idx} (Round {item.round})
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold text-[10px] border ${
                              item.status === 'Verified'
                                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                                : item.status === 'Rejected'
                                ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                                : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-slate-400">
                          <div>
                            UTR: <span className="font-mono text-slate-200">{item.transactionId}</span>
                          </div>
                          <div>
                            Amount: <span className="font-mono text-emerald-400 font-bold">₹{item.amount}</span>
                          </div>
                          <div>
                            Submitted: {new Date(item.submittedAt || item.createdAt).toLocaleString('en-IN')}
                          </div>
                          <div>
                            {item.verifiedAt && `Audited: ${new Date(item.verifiedAt).toLocaleString('en-IN')}`}
                          </div>
                        </div>
                        {item.rejectionReason && (
                          <div className="bg-rose-950/40 border border-rose-900/40 rounded p-2 text-rose-300 text-[11px]">
                            <strong>Rejection Reason:</strong> {item.rejectionReason}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex justify-end pt-3 border-t border-slate-800">
                  <button
                    onClick={() => setHistoryModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
                  >
                    Close
                  </button>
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
                  Provide an explanation why this payment was rejected (e.g. UTR mismatch, invalid screenshot, incorrect amount). The student team will receive this feedback and can submit a fresh attempt.
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
                    Rejection Reason (Mandatory)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Enter rejection reason..."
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
          <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl text-xs text-slate-400 flex items-center justify-between">
            <div>
              Review detailed technical implementations submitted by teams that verified payment. Advance qualified teams to Round 3 (On-Site 24-hr Hackathon).
            </div>
            <div className="relative min-w-[200px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                placeholder="Search Round 2..."
                value={r2Search}
                onChange={(e) => setR2Search(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-16 text-center text-slate-500 bg-slate-900 border border-slate-800 rounded-2xl">
              <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              <p className="text-xs">Loading Round 2 submissions...</p>
            </div>
          ) : filteredRound2.length === 0 ? (
            <div className="py-16 text-center text-slate-500 bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <Layers className="w-10 h-10 mx-auto text-slate-600 mb-2" />
              <p className="text-sm font-semibold text-slate-300">No Round 2 Submissions Found</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredRound2.map((sub) => {
                const team = sub.team || {};
                const isRound2PaymentVerified = team.paymentStatus === 'Verified';

                return (
                  <div
                    key={sub._id}
                    className="bg-slate-900 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition space-y-4 shadow-lg"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center space-x-2 mb-1">
                          <Link
                            to={`/admin/teams/${team._id}`}
                            className="font-mono text-xs font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20 hover:underline"
                          >
                            {team.teamId}
                          </Link>
                          <span className="font-semibold text-white text-xs">{team.teamName}</span>
                          <span className="text-slate-500 text-xs">•</span>
                          <span className="text-xs text-slate-400">{team.domain}</span>
                          <span className="text-slate-500 text-xs">•</span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold border ${
                              isRound2PaymentVerified
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                            }`}
                          >
                            Payment: {team.paymentStatus || 'Not Verified'}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-white">{sub.title}</h3>
                        <p className="text-xs text-slate-400 mt-1">
                          Languages: <span className="font-mono text-slate-200">{sub.languages || '—'}</span> •
                          Frameworks: <span className="font-mono text-slate-200">{sub.frameworks || '—'}</span>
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
                          disabled={!isRound2PaymentVerified}
                          title={!isRound2PaymentVerified ? 'Round 2 payment must be verified before advancing' : ''}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold transition shadow-sm"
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

          {/* Detailed Round 2 Modal */}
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
                    <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Implementation Approach
                    </h4>
                    <div className="bg-slate-800/40 p-3 rounded-xl border border-slate-800 text-slate-200 whitespace-pre-wrap">
                      {selectedR2Submission.implementationApproach || 'No approach notes provided.'}
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Technical Architecture
                    </h4>
                    <div className="bg-slate-800/40 p-3 rounded-xl border border-slate-800 text-slate-200 whitespace-pre-wrap">
                      {selectedR2Submission.technicalArchitecture || 'No architecture notes provided.'}
                    </div>
                  </div>

                  {selectedR2Submission.demoLink && (
                    <div>
                      <h4 className="font-semibold uppercase tracking-wider text-slate-400 mb-1">Demo / Repo Link</h4>
                      <a
                        href={selectedR2Submission.demoLink}
                        target="_blank"
                        rel="noreferrer"
                        className="text-indigo-400 underline font-mono flex items-center gap-1"
                      >
                        <span>{selectedR2Submission.demoLink}</span>
                        <ExternalLink className="w-3 h-3" />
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
          {/* Offline Notice Alert */}
          <div className="bg-indigo-950/40 border border-indigo-800/50 rounded-2xl p-4 flex items-start gap-3 text-xs text-indigo-300">
            <Sparkles className="w-5 h-5 text-indigo-400 flex-shrink-0 mt-0.5" />
            <div>
              <strong className="text-white block mb-0.5">Offline 24-Hour Hackathon Format</strong>
              Round 3 is an on-site, physical event conducted at Sri Ramakrishna Institute of Technology, Coimbatore. No online submission upload is required. Final judging, presentation, and award designations occur on-site.
            </div>
          </div>

          {/* Venue Configuration Form */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-2">
              <MapPin className="w-4 h-4" />
              <span>Round 3 On-Site Logistics</span>
            </div>
            <h2 className="text-lg font-bold text-white mb-2">Configure On-Site Venue & 24-Hour Instructions</h2>
            <p className="text-xs text-slate-400 max-w-2xl mb-4">
              Enter the campus venue, address, mandatory reporting date & time, and essential guidelines for Round 3 qualifiers.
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
                  placeholder="e.g. Sri Ramakrishna Institute of Technology, Vattamalaipalayam, NGGO Colony Post, Coimbatore, Tamil Nadu - 641022"
                  value={venueConfig.address}
                  onChange={(e) => setVenueConfig({ ...venueConfig, address: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
                  24-Hour Hackathon Rules & Logistics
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
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Award Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {round3Teams.map((t) => (
                      <tr key={t._id} className="hover:bg-slate-800/40 transition">
                        <td className="p-3">
                          <Link
                            to={`/admin/teams/${t._id}`}
                            className="font-mono font-bold text-indigo-400 hover:underline block"
                          >
                            {t.teamId}
                          </Link>
                          <span className="text-white font-medium">{t.teamName}</span>
                        </td>
                        <td className="p-3">{t.domain}</td>
                        <td className="p-3 text-slate-400">{t.college}</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-500/10 text-purple-300 border border-purple-500/30">
                            {t.status === 'Finalist' ? 'Official Finalist' : 'Round 3 Qualified'}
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
