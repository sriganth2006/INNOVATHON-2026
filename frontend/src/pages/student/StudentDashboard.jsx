/**
 * StudentDashboard.jsx — Streamlined Student Dashboard for INNOVATHON 2026.
 * Integrated seamlessly within StudentLayout with executive metrics, roadmap,
 * announcements, profile snapshot, and interactive team workspace.
 * Theme: Taste 2.5 Dark Tech System (Midnight Navy & Electric Cyan, zero pure-white).
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import resultService from '../../services/resultService';
import settingsService from '../../services/settingsService';
import paymentService from '../../services/paymentService';
import teamService from '../../services/teamService';
import TeamManagement from './TeamManagement';
import { getSubmissionWindowStatus, formatToIST } from '../../components/common/SubmissionCountdown';
import toast from 'react-hot-toast';
import {
  User,
  Edit2,
  Lock,
  ShieldCheck,
  Users,
  Award,
  Trophy,
  Calendar,
  CreditCard,
  Layers,
  MapPin,
  Bell,
  ArrowRight,
  CheckCircle2,
  Clock,
  Sparkles,
  ChevronRight,
  AlertCircle,
  FileText,
  School,
  BookOpen,
  X,
} from 'lucide-react';

export default function StudentDashboard() {
  const { user, refreshUser } = useAuth();
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  // Edit Profile Form State
  const [profileData, setProfileData] = useState({
    fullName: user?.fullName || '',
    mobile: user?.mobile || '',
    college: user?.college || '',
    department: user?.department || '',
    year: user?.year || 1,
  });

  // Change Password Form State
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });

  const [saving, setSaving] = useState(false);
  const [myResults, setMyResults] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [paymentInfo, setPaymentInfo] = useState(null);
  const [teamData, setTeamData] = useState(null);
  const [showR1Congrats, setShowR1Congrats] = useState(false);
  const [showR2Congrats, setShowR2Congrats] = useState(false);
  const [eventSchedule, setEventSchedule] = useState({
    round1Date: '2026-12-09',
    round2Date: '2026-12-16',
    round3Day1Date: '2026-12-21',
    round3Day2Date: '2026-12-22',
    round1Description: 'Free concept paper submission (PDF/Drive).',
    round2Description: 'Shortlisted teams complete one-time ₹1,500 team fee to unlock prototype submission.',
    round3Description:
      '24-hour on-campus hackathon at Sri Ramakrishna Institute of Technology, Coimbatore (No additional fee).',
  });

  const loadDashboardData = async () => {
    try {
      const [resResults, resSchedule, resNotifs, resPayment, resTeam] = await Promise.allSettled([
        resultService.getMyTeamResults(),
        settingsService.getEventSchedule(),
        resultService.getNotifications(),
        paymentService.getMyTeamPayment(),
        teamService.getMyTeam(),
      ]);

      if (resResults.status === 'fulfilled' && resResults.value?.success && resResults.value.data?.results) {
        setMyResults(resResults.value.data.results);
      }
      if (resSchedule.status === 'fulfilled' && resSchedule.value?.success && resSchedule.value.data?.eventSchedule) {
        setEventSchedule(resSchedule.value.data.eventSchedule);
      }
      if (resNotifs.status === 'fulfilled' && resNotifs.value?.success && resNotifs.value.data?.notifications) {
        setNotifications(resNotifs.value.data.notifications.slice(0, 3));
      }
      if (resPayment.status === 'fulfilled' && resPayment.value?.success && resPayment.value.data) {
        setPaymentInfo(resPayment.value.data);
      }
      if (resTeam.status === 'fulfilled' && resTeam.value?.success && resTeam.value.data) {
        setTeamData(resTeam.value.data);
      }
    } catch {
      // Non-blocking fallback
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadTeamData = async () => {
    try {
      const res = await teamService.getMyTeam();
      if (res.success && res.data) {
        setTeamData(res.data);
      }
    } catch {
      // Non-blocking fallback
    }
  };

  const loadSchedule = async () => {
    try {
      const res = await settingsService.getEventSchedule();
      if (res.success && res.data?.eventSchedule) {
        setEventSchedule(res.data.eventSchedule);
      }
    } catch {
      // Non-blocking fallback
    }
  };

  const loadNotifications = async () => {
    try {
      const res = await resultService.getNotifications();
      if (res.success && res.data?.notifications) {
        setNotifications(res.data.notifications.slice(0, 3));
      }
    } catch {
      // Non-blocking fallback
    }
  };

  const loadPaymentInfo = async () => {
    try {
      const res = await paymentService.getMyTeamPayment();
      if (res.success && res.data) {
        setPaymentInfo(res.data);
      }
    } catch {
      // Non-blocking fallback
    }
  };

  const loadMyResults = async () => {
    try {
      const res = await resultService.getMyTeamResults();
      if (res.success && res.data?.results) {
        setMyResults(res.data.results);
      }
    } catch {
      // Non-blocking fallback
    }
  };

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authService.updateProfile({
        ...profileData,
        year: parseInt(profileData.year, 10),
      });
      if (res.success) {
        toast.success('Academic profile updated successfully.');
        setShowEditModal(false);
        refreshUser();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (passwordData.newPassword !== passwordData.confirmNewPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      const res = await authService.changePassword({
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword,
      });
      if (res.success) {
        toast.success('Password updated successfully.');
        setShowPasswordModal(false);
        setPasswordData({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password.');
    } finally {
      setSaving(false);
    }
  };

  const hasTeam = Boolean(user?.team);
  const teamName = typeof user?.team === 'object' ? user?.team?.name : null;

  const isRound1Shortlisted = Boolean(
    paymentInfo?.status === 'Qualified for Next Round' ||
    (paymentInfo?.paymentStatus && paymentInfo.paymentStatus !== 'Not Required') ||
    teamData?.team?.status === 'Qualified for Next Round' ||
    teamData?.team?.status === 'Shortlisted' ||
    (Array.isArray(myResults) &&
      myResults.some(
        (r) =>
          r?.round === 'Round 1' &&
          (r?.status === 'Qualified for Next Round' || r?.status === 'Shortlisted')
      ))
  );

  const isRound2Selected = Boolean(
    teamData?.team?.currentRound === 2 ||
    paymentInfo?.paymentStatus === 'Verified' ||
    teamData?.team?.paymentStatus === 'Verified'
  );

  const isRound3Selected = Boolean(
    teamData?.team?.currentRound === 3 ||
    teamData?.team?.status === 'Finalist' ||
    (Array.isArray(myResults) &&
      myResults.some(
        (r) =>
          r?.round === 'Round 2' &&
          (r?.status === 'Qualified for Next Round' || r?.status === 'Shortlisted')
      ))
  );

  const activeTeamId =
    paymentInfo?.teamId ||
    teamData?.team?.teamId ||
    teamData?.team?._id ||
    (typeof user?.team === 'object' ? user?.team?.teamId || user?.team?._id : user?.team) ||
    'team';
  const userId = user?._id || user?.id || 'student';

  useEffect(() => {
    // 1. Round 1 Shortlist: Show once only (persisted in localStorage)
    if (isRound1Shortlisted && !isRound2Selected && !isRound3Selected) {
      const r1DismissKey = `r1_shortlist_dismissed_${userId}_${activeTeamId}`;
      if (!localStorage.getItem(r1DismissKey)) {
        setShowR1Congrats(true);
      }
    } else {
      setShowR1Congrats(false);
    }

    // 2. Round 2 Selected: Show congrats and remove after some time (auto-dismiss after 8s)
    if (isRound2Selected && !isRound3Selected) {
      const r2DismissKey = `r2_congrats_dismissed_${userId}_${activeTeamId}`;
      if (!localStorage.getItem(r2DismissKey)) {
        setShowR2Congrats(true);
        const timer = setTimeout(() => {
          setShowR2Congrats(false);
          localStorage.setItem(r2DismissKey, 'true');
        }, 8000); // Auto remove after 8 seconds
        return () => clearTimeout(timer);
      }
    } else {
      setShowR2Congrats(false);
    }
  }, [isRound1Shortlisted, isRound2Selected, isRound3Selected, userId, activeTeamId]);

  const handleDismissR1Congrats = () => {
    localStorage.setItem(`r1_shortlist_dismissed_${userId}_${activeTeamId}`, 'true');
    setShowR1Congrats(false);
  };

  const handleDismissR2Congrats = () => {
    localStorage.setItem(`r2_congrats_dismissed_${userId}_${activeTeamId}`, 'true');
    setShowR2Congrats(false);
  };

  const r1Window = getSubmissionWindowStatus(
    eventSchedule.round1StartDate,
    eventSchedule.round1EndDate || eventSchedule.round1Date
  );
  const r2Window = getSubmissionWindowStatus(
    eventSchedule.round2StartDate,
    eventSchedule.round2EndDate || eventSchedule.round2Date
  );

  const formatScheduleDate = (dateStr) => {
    if (!dateStr) return null;
    return new Date(dateStr).toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 text-slate-100">
      {/* ── 1. Executive Welcome & Academic Header ─────────────────────────── */}
      <div className="bg-[#151E34] border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-950/60 text-emerald-400 border border-emerald-800">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                Verified Student Participant
              </span>
              {hasTeam ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-cyan-950/60 text-cyan-300 border border-cyan-800">
                  <Users className="w-3 h-3 text-cyan-400" />
                  {teamName || 'Team Assigned'}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-950/60 text-amber-300 border border-amber-800">
                  <AlertCircle className="w-3 h-3 text-amber-400" />
                  Action Required: Form / Join Team
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Welcome back, {user?.fullName || 'Innovator'}!
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Round 1 concept paper submissions are completely <strong className="text-emerald-400 font-bold">FREE</strong>. Form your roster, submit before the deadline, and track your evaluation updates in real time.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap shrink-0">
            <button
              onClick={() => {
                setProfileData({
                  fullName: user?.fullName || '',
                  mobile: user?.mobile || '',
                  college: user?.college || '',
                  department: user?.department || '',
                  year: user?.year || 1,
                });
                setShowEditModal(true);
              }}
              className="inline-flex items-center px-3.5 py-2 rounded-xl bg-[#0A0F1D] hover:bg-[#1E293B] border border-slate-700 text-xs font-semibold text-slate-200 transition shadow-sm"
            >
              <Edit2 className="w-3.5 h-3.5 mr-1.5 text-slate-400" />
              Edit Profile
            </button>
            <button
              onClick={() => setShowPasswordModal(true)}
              className="inline-flex items-center px-3.5 py-2 rounded-xl bg-[#0A0F1D] hover:bg-[#1E293B] border border-slate-700 text-xs font-semibold text-slate-200 transition shadow-sm"
            >
              <Lock className="w-3.5 h-3.5 mr-1.5 text-slate-400" />
              Security
            </button>
            <Link
              to="/student/profile"
              className="inline-flex items-center px-3.5 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-600 hover:to-cyan-600 text-xs font-bold text-white transition shadow-md shadow-cyan-500/20"
            >
              Full Profile
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </div>
        </div>
      </div>

      {/* ── Round 3 Finalist Celebratory Banner (In Dashboard, NO Alerts) ── */}
      {isRound3Selected && (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-amber-500/20 via-[#151E34] to-emerald-500/20 border border-amber-400/50 p-6 sm:p-7 shadow-2xl shadow-amber-500/15 animate-fadeIn">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400/30 to-emerald-500/30 border border-amber-400/50 text-amber-300 flex items-center justify-center shrink-0 shadow-lg">
                <Trophy className="w-8 h-8 text-amber-300 animate-bounce" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-3 py-0.5 rounded-full text-[11px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/50 uppercase tracking-wider">
                    🏆 Grand Finale Finalist (Round 3)
                  </span>
                  <span className="text-xs text-slate-300 font-mono font-bold">
                    {teamData?.team?.teamId || ''}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  Congratulations! Your Team Advanced to the Grand Finale!
                </h2>
                <p className="text-xs sm:text-sm text-slate-200 max-w-3xl leading-relaxed">
                  Outstanding achievement! Your technical proposal was selected for the final stage. Join us for the 24-hour physical on-campus hackathon at Sri Ramakrishna Institute of Technology, Coimbatore. Reporting time is <strong>08:30 AM IST sharp</strong> with zero additional fee.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Link
                to="/student/round3"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-bold text-xs shadow-lg shadow-amber-500/25 transition cursor-pointer"
              >
                <MapPin className="w-4 h-4" />
                <span>View On-Campus Logistics</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ── Round 2 Selected Celebratory Banner (Auto-removes after some time, NO Alerts) ── */}
      {showR2Congrats && (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-sky-500/20 via-[#151E34] to-cyan-500/20 border border-cyan-400/50 p-6 sm:p-7 shadow-xl shadow-cyan-500/10 animate-fadeIn">
          <button
            type="button"
            onClick={handleDismissR2Congrats}
            className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition cursor-pointer"
            title="Dismiss notice"
            aria-label="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pr-8">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-400/20 to-cyan-500/20 border border-cyan-400/40 text-cyan-300 flex items-center justify-center shrink-0 shadow-md">
                <Sparkles className="w-6 h-6 text-cyan-400 animate-pulse" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 uppercase tracking-wider">
                    Round 2 Selected
                  </span>
                  <span className="text-xs text-slate-400 font-mono">
                    {teamData?.team?.teamId || ''}
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-black text-white">
                  Congratulations! Your Team is Selected for Round 2!
                </h2>
                <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
                  Your registration fee has been verified. You have officially unlocked Round 2 Technical Proposal submission. Upload your architecture and proposal PDF before the deadline.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Link
                to="/student/round2"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950 font-bold text-xs shadow-md shadow-cyan-500/20 transition cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>Go to Round 2 Portal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ── Round 1 Shortlist Banner (Shown only once, dismissible permanently) ── */}
      {showR1Congrats && (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-amber-500/15 via-[#151E34] to-cyan-500/15 border border-amber-500/40 p-6 sm:p-7 shadow-xl shadow-amber-500/10 animate-fadeIn">
          <button
            type="button"
            onClick={handleDismissR1Congrats}
            className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition cursor-pointer"
            title="Dismiss notice"
            aria-label="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pr-8">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400/20 to-cyan-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0 shadow-md">
                <Award className="w-6 h-6 animate-pulse" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase tracking-wider">
                    Round 1 Selected
                  </span>
                  <span className="text-xs text-slate-400 font-mono">
                    {paymentInfo?.teamId || teamData?.team?.teamId || ''}
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-black text-white">
                  Congratulations! Your Team is Shortlisted for Round 1
                </h2>
                <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
                  Your team has successfully advanced from Round 1. Complete your one-time team registration payment (₹1,500) to unlock Round 2 technical proposal submission.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Link
                to="/student/payment"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-bold text-xs shadow-md shadow-amber-500/20 transition cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                <span>Team Payment Portal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ── 2. Official Team Results Banner (Conditional) ───────────────────── */}
      {myResults.length > 0 && (
        <div className="bg-[#151E34] border border-slate-800 rounded-2xl p-6 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-400" />
                Official Team Results &amp; Round Status
              </h2>
              <p className="text-xs text-slate-400">
                Official evaluated outcomes confirmed by the evaluation committee.
              </p>
            </div>
            <Link
              to="/results"
              className="inline-flex items-center text-xs text-cyan-400 hover:text-cyan-300 font-semibold transition"
            >
              View Public Results Board
              <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {myResults.map((r) => {
              const isSelected = ['Selected', 'Qualified for Next Round', 'Finalist'].includes(r.status);
              const isUnderReview = r.status === 'Under Review' || !r.published;

              return (
                <div
                  key={r.round}
                  className="p-4 rounded-xl bg-[#0A0F1D] border border-slate-800 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-white">{r.round}</span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                          isUnderReview
                            ? 'bg-slate-800 text-slate-300'
                            : isSelected
                            ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800'
                            : 'bg-rose-950/60 text-rose-400 border border-rose-800'
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>

                    {r.award && (
                      <div className="mt-2 text-xs font-bold text-amber-300 bg-amber-950/60 border border-amber-800 p-1.5 rounded-lg text-center">
                        🏆 {r.award}
                      </div>
                    )}
                  </div>

                  {/* Next step actions */}
                  {r.nextSteps && isSelected && (
                    <div className="mt-4 pt-3 border-t border-slate-800">
                      {r.nextSteps.action === 'round2_payment' && (
                        <Link
                          to="/student/payment"
                          className="block w-full py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold text-center transition shadow-sm"
                        >
                          Pay One-Time Team Fee (₹{r.nextSteps.fee || 1500}) &rarr;
                        </Link>
                      )}
                      {r.nextSteps.action === 'round2_submission' && (
                        <Link
                          to="/student/round2"
                          className="block w-full py-1.5 px-3 bg-gradient-to-r from-sky-500 to-cyan-500 text-white rounded-lg text-xs font-bold text-center transition shadow-sm"
                        >
                          Proceed to Round 2 Submission &rarr;
                        </Link>
                      )}
                      {r.nextSteps.action === 'finale_venue' && (
                        <Link
                          to="/student/round3"
                          className="block w-full py-1.5 px-3 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold text-center transition shadow-sm"
                        >
                          View Grand Finale Logistics &amp; Venue &rarr;
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── 3. Executive 4-Card Overview Grid ──────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Team & Roster */}
        <div className="bg-[#151E34] border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col justify-between hover:border-cyan-500/50 transition">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">My Team</span>
              <div className="w-8 h-8 rounded-lg bg-cyan-950/60 border border-cyan-800/60 flex items-center justify-center text-cyan-400">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="text-lg font-bold text-white truncate">
              {teamName || (hasTeam ? 'Team Registered' : 'Teamless')}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {hasTeam ? 'Manage members & view roster status.' : 'Create a team or join via invite code.'}
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-800">
            <Link
              to="/student/team"
              className="inline-flex items-center text-xs font-semibold text-cyan-400 hover:text-cyan-300 transition"
            >
              Team Workspace
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </div>
        </div>

        {/* Card 2: Payment & Eligibility */}
        <div className="bg-[#151E34] border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col justify-between hover:border-emerald-500/50 transition">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Registration Fee</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-950/60 border border-emerald-800/60 flex items-center justify-center text-emerald-400">
                <CreditCard className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold text-white">Round 1: Free</span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {paymentInfo?.status === 'verified'
                ? 'Round 2 Fee Verified (₹1,500)'
                : paymentInfo?.status === 'pending_verification'
                ? 'Payment Under Review (₹1,500)'
                : '₹1,500 only for Round 2 shortlisted teams.'}
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-800">
            <Link
              to="/student/payment"
              className="inline-flex items-center text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition"
            >
              View Payment Portal
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </div>
        </div>

        {/* Card 3: Submissions Status */}
        <div className="bg-[#151E34] border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col justify-between hover:border-cyan-500/50 transition">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Submissions</span>
              <div className="w-8 h-8 rounded-lg bg-cyan-950/60 border border-cyan-800/60 flex items-center justify-center text-cyan-400">
                <FileText className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold text-white">Round 1</span>
              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                  r1Window.status === 'OPEN'
                    ? 'bg-emerald-950/60 text-emerald-400 border-emerald-800'
                    : r1Window.status === 'NOT_STARTED'
                    ? 'bg-amber-950/60 text-amber-300 border-amber-800'
                    : 'bg-rose-950/60 text-rose-400 border-rose-800'
                }`}
              >
                {r1Window.label}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {r1Window.status === 'OPEN' ? 'Concept paper submission is active.' : 'Follow the event timeline.'}
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-800">
            <Link
              to="/student/submissions"
              className="inline-flex items-center text-xs font-semibold text-cyan-400 hover:text-cyan-300 transition"
            >
              Submissions Hub
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </div>
        </div>

        {/* Card 4: Event Timeline */}
        <div className="bg-[#151E34] border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col justify-between hover:border-cyan-500/50 transition">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Timeline</span>
              <div className="w-8 h-8 rounded-lg bg-cyan-950/60 border border-cyan-800/60 flex items-center justify-center text-cyan-400">
                <Calendar className="w-4 h-4" />
              </div>
            </div>
            <div className="text-lg font-bold text-white truncate">
              {formatScheduleDate(eventSchedule.round1StartDate || eventSchedule.round1Date) || 'Dec 09, 2026'}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Round 1 Submissions Start Date
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-800">
            <Link
              to="/student/schedule"
              className="inline-flex items-center text-xs font-semibold text-cyan-400 hover:text-cyan-300 transition"
            >
              Full Event Schedule
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </div>
        </div>
      </div>

      {/* ── 4. Main Section: Competition Roadmap & Student Activity Hub ───── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 spans): Competition Roadmap */}
        <div className="lg:col-span-2 bg-[#151E34] border border-slate-800 rounded-2xl p-6 shadow-xl">
          <div className="flex items-center justify-between mb-5 border-b border-slate-800 pb-3">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Award className="w-4 h-4 text-cyan-400" />
              Competition Stages &amp; Milestones
            </h3>
            <Link
              to="/student/schedule"
              className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 transition inline-flex items-center"
            >
              View Detailed Schedule
              <ChevronRight className="w-3 h-3 ml-0.5" />
            </Link>
          </div>

          <div className="space-y-4">
            {/* Round 1 Item */}
            <div className="p-4 rounded-xl bg-[#0A0F1D] border border-slate-800 hover:border-cyan-500/50 transition">
              <div className="flex items-start justify-between gap-3 flex-wrap sm:flex-nowrap">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
                    <span className="text-sm font-bold text-white">Round 1: Idea Concept Paper</span>
                    <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-800">
                      FREE Entry
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {eventSchedule.round1Description || 'Free concept paper submission (PDF/Drive). Submit PPT/PDF explaining innovation and social impact.'}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className="text-[10px] font-mono text-cyan-300 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-800">
                    {formatScheduleDate(eventSchedule.round1StartDate)} – {formatScheduleDate(eventSchedule.round1EndDate || eventSchedule.round1Date)}
                  </span>
                  <span
                    className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${
                      r1Window.status === 'OPEN'
                        ? 'text-emerald-400 bg-emerald-950/60 border-emerald-800'
                        : r1Window.status === 'NOT_STARTED'
                        ? 'text-amber-300 bg-amber-950/60 border-amber-800'
                        : 'text-rose-400 bg-rose-950/60 border-rose-800'
                    }`}
                  >
                    {r1Window.label}
                  </span>
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-800 flex justify-end">
                <Link
                  to="/student/submissions"
                  className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 inline-flex items-center"
                >
                  Go to Round 1 Submission &rarr;
                </Link>
              </div>
            </div>

            {/* Round 2 Item */}
            <div className="p-4 rounded-xl bg-[#0A0F1D] border border-slate-800 hover:border-emerald-500/50 transition">
              <div className="flex items-start justify-between gap-3 flex-wrap sm:flex-nowrap">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    <span className="text-sm font-bold text-white">Round 2: Prototype &amp; Architecture Review</span>
                    <span className="text-[10px] font-semibold text-slate-300 bg-[#1E293B] px-2 py-0.5 rounded-full border border-slate-700">
                      ₹1,500 Team Fee
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {eventSchedule.round2Description ||
                      'Shortlisted teams complete one-time ₹1,500 team fee to unlock prototype submission.'}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800">
                    {formatScheduleDate(eventSchedule.round2StartDate)} – {formatScheduleDate(eventSchedule.round2EndDate || eventSchedule.round2Date)}
                  </span>
                  <span
                    className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${
                      r2Window.status === 'OPEN'
                        ? 'text-emerald-400 bg-emerald-950/60 border-emerald-800'
                        : r2Window.status === 'NOT_STARTED'
                        ? 'text-amber-300 bg-amber-950/60 border-amber-800'
                        : 'text-rose-400 bg-rose-950/60 border-rose-800'
                    }`}
                  >
                    {r2Window.label}
                  </span>
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-800 flex justify-end gap-4">
                <Link
                  to="/student/payment"
                  className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 inline-flex items-center"
                >
                  Payment Portal &rarr;
                </Link>
                <Link
                  to="/student/submissions"
                  className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 inline-flex items-center"
                >
                  Round 2 Submission &rarr;
                </Link>
              </div>
            </div>

            {/* Round 3 Item */}
            <div className="p-4 rounded-xl bg-[#0A0F1D] border border-slate-800 hover:border-amber-500/50 transition">
              <div className="flex items-start justify-between gap-3 flex-wrap sm:flex-nowrap">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    <span className="text-sm font-bold text-white">Round 3: 24-Hour Grand Finale</span>
                    <span className="text-[10px] font-semibold text-amber-300 bg-amber-950/60 px-2 py-0.5 rounded-full border border-amber-800">
                      On-Campus SRIT
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {eventSchedule.round3Description ||
                      '24-hour on-campus hackathon at Sri Ramakrishna Institute of Technology, Coimbatore. Food, accommodation, and mentorship included at zero additional cost.'}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className="text-[10px] font-mono text-amber-300 bg-amber-950/60 px-2 py-0.5 rounded border border-amber-800">
                    {formatScheduleDate(eventSchedule.round3Day1Date)}
                    {eventSchedule.round3Day2Date && ` – ${formatScheduleDate(eventSchedule.round3Day2Date)}`}
                  </span>
                  {eventSchedule.round3ReportingTime && (
                    <span className="text-[10px] text-amber-300 font-mono">
                      Report: {eventSchedule.round3ReportingTime}
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-800 flex justify-end">
                <Link
                  to="/student/round3"
                  className="text-xs font-semibold text-amber-400 hover:text-amber-300 inline-flex items-center"
                >
                  Venue &amp; Travel Logistics &rarr;
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (1 span): Announcements & Profile Snapshot */}
        <div className="space-y-6">
          {/* Announcements Card */}
          <div className="bg-[#151E34] border border-slate-800 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-400" />
                Latest Notices
              </h3>
              <Link
                to="/student/announcements"
                className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 transition inline-flex items-center"
              >
                View All
                <ChevronRight className="w-3 h-3 ml-0.5" />
              </Link>
            </div>

            {notifications.length > 0 ? (
              <div className="space-y-3">
                {notifications.map((n) => (
                  <div
                    key={n._id || n.id}
                    className="p-3 rounded-xl bg-[#0A0F1D] border border-slate-800 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white truncate">{n.title}</span>
                      <span className="text-[10px] text-slate-500 shrink-0 font-mono">
                        {n.createdAt ? new Date(n.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }) : ''}
                      </span>
                    </div>
                    <p className="text-slate-400 text-[11px] line-clamp-2">{n.message}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-6">
                <Bell className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-xs text-slate-400">No new announcements at this moment.</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Check back for updates during round reviews.</p>
              </div>
            )}
          </div>

          {/* Academic Profile Snapshot Card */}
          <div className="bg-[#151E34] border border-slate-800 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <School className="w-4 h-4 text-cyan-400" />
                Academic Snapshot
              </h3>
              <Link
                to="/student/profile"
                className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 transition inline-flex items-center"
              >
                Full Profile
                <ChevronRight className="w-3 h-3 ml-0.5" />
              </Link>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-800">
                <span className="text-slate-400">Student</span>
                <span className="font-medium text-white text-right">{user?.fullName}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-800">
                <span className="text-slate-400">College</span>
                <span className="font-medium text-white text-right truncate max-w-[180px]">{user?.college || 'Not set'}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-800">
                <span className="text-slate-400">Department</span>
                <span className="font-medium text-white text-right truncate max-w-[180px]">{user?.department || 'Not set'}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-400">Year of Study</span>
                <span className="font-medium text-white">Year {user?.year || 1}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── 5. Team Workspace Section ─────────────────────────────────────── */}
      <div className="border-t border-slate-800 pt-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-cyan-400" />
              Team Workspace &amp; Roster Management
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Create your team, send or manage join requests, and maintain your roster. Team roster locks automatically once Round 1 submissions open.
            </p>
          </div>
          <Link
            to="/student/team"
            className="inline-flex items-center px-4 py-2 rounded-xl bg-[#151E34] hover:bg-[#1E293B] border border-slate-700 text-xs font-semibold text-slate-200 transition shrink-0 shadow-sm"
          >
            Dedicated Team Page
            <ArrowRight className="w-3.5 h-3.5 ml-1.5 text-cyan-400" />
          </Link>
        </div>

        <TeamManagement onTeamStateChange={refreshUser} />
      </div>

      {/* ── 6. Edit Profile Modal ─────────────────────────────────────────── */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#151E34] border border-slate-700 rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
              <h3 className="text-lg font-bold text-white">Edit Profile</h3>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
                aria-label="Close edit profile modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleProfileUpdate} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={profileData.fullName}
                  onChange={(e) => setProfileData({ ...profileData, fullName: e.target.value })}
                  className="w-full min-h-[44px] bg-[#0A0F1D] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-400 transition"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">Mobile Number</label>
                <input
                  type="tel"
                  value={profileData.mobile}
                  onChange={(e) => setProfileData({ ...profileData, mobile: e.target.value })}
                  className="w-full min-h-[44px] bg-[#0A0F1D] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-400 transition"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">College</label>
                <input
                  type="text"
                  required
                  value={profileData.college}
                  onChange={(e) => setProfileData({ ...profileData, college: e.target.value })}
                  className="w-full min-h-[44px] bg-[#0A0F1D] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-400 transition"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">Department</label>
                  <input
                    type="text"
                    required
                    value={profileData.department}
                    onChange={(e) => setProfileData({ ...profileData, department: e.target.value })}
                    className="w-full min-h-[44px] bg-[#0A0F1D] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-400 transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">Year</label>
                  <select
                    value={profileData.year}
                    onChange={(e) => setProfileData({ ...profileData, year: e.target.value })}
                    className="w-full min-h-[44px] bg-[#0A0F1D] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-400 transition"
                  >
                    <option value="1">1st Year</option>
                    <option value="2">2nd Year</option>
                    <option value="3">3rd Year</option>
                    <option value="4">4th Year</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0A0F1D] hover:bg-slate-800 text-xs font-semibold text-slate-300 border border-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 text-xs font-bold text-white disabled:opacity-50 transition shadow-md shadow-cyan-500/20"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── 7. Change Password Modal ──────────────────────────────────────── */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#151E34] border border-slate-700 rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
              <h3 className="text-lg font-bold text-white">Change Password</h3>
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
                aria-label="Close change password modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">Current Password</label>
                <input
                  type="password"
                  required
                  value={passwordData.currentPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                  className="w-full min-h-[44px] bg-[#0A0F1D] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-400 transition"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={passwordData.newPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                  className="w-full min-h-[44px] bg-[#0A0F1D] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-400 transition"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">Confirm New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={passwordData.confirmNewPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, confirmNewPassword: e.target.value })}
                  className="w-full min-h-[44px] bg-[#0A0F1D] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-400 transition"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0A0F1D] hover:bg-slate-800 text-xs font-semibold text-slate-300 border border-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 text-xs font-bold text-white disabled:opacity-50 transition shadow-md shadow-cyan-500/20"
                >
                  {saving ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
