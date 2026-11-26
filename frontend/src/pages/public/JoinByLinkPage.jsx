/**
 * JoinByLinkPage.jsx — Public landing page for shareable team invitation links (/join/:inviteCode).
 * Displays team preview, checks auth status, and allows eligible students to send a join request.
 */

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import teamService from '../../services/teamService';
import { toast } from 'react-hot-toast';
import {
  Users,
  ShieldCheck,
  UserPlus,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Lock,
  School,
  GraduationCap,
  Layers,
} from 'lucide-react';

export default function JoinByLinkPage() {
  const { inviteCode } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const [loading, setLoading] = useState(true);
  const [team, setTeam] = useState(null);
  const [error, setError] = useState('');
  const [requesting, setRequesting] = useState(false);
  const [requestSent, setRequestSent] = useState(false);

  useEffect(() => {
    fetchTeamPreview();
  }, [inviteCode]);

  const fetchTeamPreview = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await teamService.lookupTeam(inviteCode);
      if (res.success && res.data?.team) {
        setTeam(res.data.team);
      } else {
        setError(res.message || 'Invitation link is invalid or expired.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid or expired invitation link.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestJoin = async () => {
    if (!isAuthenticated) {
      navigate(`/login?redirect=/join/${inviteCode}`);
      return;
    }

    if (user?.role !== 'student') {
      toast.error('Only students can join hackathon teams');
      return;
    }

    if (user?.team) {
      toast.error('You are already registered with a team');
      return;
    }

    setRequesting(true);
    try {
      const res = await teamService.joinTeam({ inviteCode });
      if (res.success) {
        toast.success(res.message || 'Join request sent to team leader!');
        setRequestSent(true);
      } else {
        toast.error(res.message || 'Failed to submit join request');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit join request');
    } finally {
      setRequesting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center px-4 py-12">
      {/* Brand Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-3">
          <Users className="w-3.5 h-3.5" />
          <span>Team Invitation</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
          INNOVATHON <span className="text-indigo-500">2026</span>
        </h1>
        <p className="mt-2 text-sm text-slate-400 max-w-md mx-auto">
          INNOVATHON 2026 Hackathon Portal | Craffix Web Technologies
        </p>
      </div>

      {/* Main Content Card */}
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
        {loading ? (
          <div className="py-12 text-center text-slate-400">
            <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
            <p className="text-sm">Verifying invitation code...</p>
          </div>
        ) : error ? (
          <div className="text-center py-8">
            <div className="w-14 h-14 bg-rose-500/10 border border-rose-500/30 rounded-full flex items-center justify-center mx-auto mb-4 text-rose-400">
              <AlertCircle className="w-7 h-7" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Invalid Invitation</h2>
            <p className="text-sm text-slate-400 mb-6">{error}</p>
            <Link
              to="/dashboard"
              className="inline-flex items-center px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white transition"
            >
              Go to Dashboard
            </Link>
          </div>
        ) : (
          <div>
            {/* Team Found */}
            <div className="text-center mb-6 pb-6 border-b border-slate-800">
              <span className="text-xs font-mono font-bold text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded-md border border-indigo-500/20">
                {team?.teamId}
              </span>
              <h2 className="text-2xl font-extrabold text-white mt-3">{team?.teamName}</h2>
              <div className="flex items-center justify-center space-x-2 text-xs text-slate-400 mt-1">
                <School className="w-3.5 h-3.5 text-slate-500" />
                <span>{team?.college}</span>
              </div>
            </div>

            {/* Team Attributes */}
            <div className="space-y-3 mb-6 text-sm">
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-800/40 border border-slate-800">
                <span className="text-slate-400 flex items-center text-xs">
                  <Layers className="w-3.5 h-3.5 mr-2 text-indigo-400" />
                  Domain
                </span>
                <span className="font-semibold text-white text-xs">{team?.domain}</span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-800/40 border border-slate-800">
                <span className="text-slate-400 flex items-center text-xs">
                  <Users className="w-3.5 h-3.5 mr-2 text-indigo-400" />
                  Team Leader
                </span>
                <span className="font-semibold text-white text-xs">{team?.leaderName}</span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-800/40 border border-slate-800">
                <span className="text-slate-400 flex items-center text-xs">
                  <GraduationCap className="w-3.5 h-3.5 mr-2 text-indigo-400" />
                  Faculty Mentor
                </span>
                <span className="font-semibold text-white text-xs">
                  {team?.mentorName} {team?.mentorDesignation ? `(${team.mentorDesignation})` : ''}
                </span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-800/40 border border-slate-800">
                <span className="text-slate-400 flex items-center text-xs">
                  <Users className="w-3.5 h-3.5 mr-2 text-indigo-400" />
                  Current Members
                </span>
                <span className="font-semibold text-white text-xs">
                  {team?.memberCount} member{team?.memberCount === 1 ? '' : 's'}
                </span>
              </div>
            </div>

            {/* Status Message / Actions */}
            {team?.isLocked || team?.isMembershipLocked ? (
              <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center space-x-3 mb-4">
                <Lock className="w-4 h-4 flex-shrink-0" />
                <span>
                  {team?.membershipLockReason ||
                    'Team membership is locked because Round 1 submissions have started.'}
                </span>
              </div>
            ) : requestSent ? (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs text-center space-y-3">
                <div className="flex items-center justify-center space-x-2 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Join Request Submitted!</span>
                </div>
                <p className="text-slate-300">
                  The team leader ({team?.leaderName}) has been notified and will review your request.
                </p>
                <Link
                  to="/dashboard"
                  className="inline-block mt-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs"
                >
                  View My Requests on Dashboard
                </Link>
              </div>
            ) : !isAuthenticated ? (
              <div className="space-y-3 pt-2">
                <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs text-center">
                  Sign in with your student account to request to join this team.
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Link
                    to={`/login?redirect=/join/${inviteCode}`}
                    className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs text-center transition shadow-lg"
                  >
                    Sign In
                  </Link>
                  <Link
                    to={`/register?redirect=/join/${inviteCode}`}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs text-center transition"
                  >
                    Register
                  </Link>
                </div>
              </div>
            ) : user?.role !== 'student' ? (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs text-center">
                You are signed in as an {user.role}. Hackathon teams are for students only.
              </div>
            ) : user?.team ? (
              <div className="p-4 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-300 text-xs text-center space-y-2">
                <p className="font-semibold text-white">You already belong to a registered team.</p>
                <p className="text-slate-400">
                  Students may belong to only one team per competition rules.
                </p>
                <Link
                  to="/dashboard"
                  className="inline-block mt-2 px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold"
                >
                  Go to Dashboard
                </Link>
              </div>
            ) : (
              <div className="pt-2">
                <button
                  onClick={handleRequestJoin}
                  disabled={requesting}
                  className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center space-x-2 shadow-lg shadow-indigo-600/30 transition"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{requesting ? 'Submitting Request...' : 'Send Request to Join Team'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <p className="mt-8 text-xs text-slate-500">
        &copy; 2026 INNOVATHON. Organized by Craffix Web Technologies.
      </p>
    </div>
  );
}
