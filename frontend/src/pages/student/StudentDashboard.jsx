/**
 * StudentDashboard.jsx — Student dashboard shell with profile view, edit modal, and password change.
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import resultService from '../../services/resultService';
import TeamManagement from './TeamManagement';
import toast from 'react-hot-toast';
import { User, LogOut, Edit2, Lock, ShieldCheck, Users, Award, BookOpen, School, Phone, Calendar, CreditCard, Layers, MapPin } from 'lucide-react';

export default function StudentDashboard() {
  const { user, logout, refreshUser } = useAuth();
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
  const [loadingResults, setLoadingResults] = useState(false);

  useEffect(() => {
    loadMyResults();
  }, []);

  const loadMyResults = async () => {
    setLoadingResults(true);
    try {
      const res = await resultService.getMyTeamResults();
      if (res.success && res.data) {
        setMyResults(res.data.results || []);
      }
    } catch {
      // Non-blocking if student has no team yet
    } finally {
      setLoadingResults(false);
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
        toast.success('Profile updated successfully!');
        await refreshUser();
        setShowEditModal(false);
      } else {
        toast.error(res.message || 'Update failed');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (passwordData.newPassword !== passwordData.confirmNewPassword) {
      toast.error('New passwords do not match');
      return;
    }

    setSaving(true);
    try {
      const res = await authService.changePassword({
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword,
      });
      if (res.success) {
        toast.success('Password changed successfully!');
        setPasswordData({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
        setShowPasswordModal(false);
      } else {
        toast.error(res.message || 'Password change failed');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Could not change password');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navbar */}
      <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="text-xl font-bold tracking-tight text-white">
              INNOVATHON <span className="text-indigo-500">2026</span>
            </span>
            <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
              Student Portal
            </span>
          </div>

          <div className="flex items-center space-x-4">
            <div className="text-right hidden sm:block">
              <div className="text-sm font-semibold text-slate-200">{user?.fullName}</div>
              <div className="text-xs text-slate-400">{user?.email}</div>
            </div>
            <button
              onClick={logout}
              className="inline-flex items-center px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
            >
              <LogOut className="w-3.5 h-3.5 mr-1.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Banner */}
        <div className="bg-gradient-to-r from-indigo-900/60 to-slate-900 border border-indigo-500/30 rounded-2xl p-6 sm:p-8 mb-8 shadow-xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Verified Participant</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                Welcome back, {user?.fullName}!
              </h1>
              <p className="mt-1 text-sm text-slate-300 max-w-2xl">
                Round 1 concept submissions are completely FREE. Form your team or join an existing team to begin.
              </p>
            </div>

            <div className="flex items-center space-x-3">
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
                className="inline-flex items-center px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white shadow-sm transition"
              >
                <Edit2 className="w-3.5 h-3.5 mr-1.5" />
                Edit Profile
              </button>
              <button
                onClick={() => setShowPasswordModal(true)}
                className="inline-flex items-center px-4 py-2 rounded-lg bg-indigo-600/80 hover:bg-indigo-600 border border-indigo-500/50 text-xs font-semibold text-white shadow-sm transition"
              >
                <Lock className="w-3.5 h-3.5 mr-1.5" />
                Security
              </button>
            </div>
          </div>
        </div>

        {/* Student Navigation Bar */}
        <div className="flex flex-wrap gap-2.5 mb-8">
          <Link
            to="/dashboard"
            className="inline-flex items-center px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold transition shadow-lg shadow-indigo-600/30"
          >
            <Users className="w-3.5 h-3.5 mr-1.5" />
            My Team & Dashboard
          </Link>
          <Link
            to="/student/payment"
            className="inline-flex items-center px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs font-semibold transition"
          >
            <CreditCard className="w-3.5 h-3.5 mr-1.5 text-emerald-400" />
            Round 2 Payment Proof
          </Link>
          <Link
            to="/student/round2"
            className="inline-flex items-center px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs font-semibold transition"
          >
            <Layers className="w-3.5 h-3.5 mr-1.5 text-purple-400" />
            Round 2 Technical Submission
          </Link>
          <Link
            to="/student/round3"
            className="inline-flex items-center px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs font-semibold transition"
          >
            <MapPin className="w-3.5 h-3.5 mr-1.5 text-amber-400" />
            Round 3 On-Site Logistics
          </Link>
          <Link
            to="/results"
            className="inline-flex items-center px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs font-semibold transition"
          >
            <Award className="w-3.5 h-3.5 mr-1.5 text-indigo-400" />
            Official Public Results
          </Link>
        </div>

        {/* Official Team Results Banner */}
        {myResults.length > 0 && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl mb-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-400" />
                  Official Team Results & Round Status
                </h2>
                <p className="text-xs text-slate-400">
                  Real-time evaluated outcomes confirmed by the evaluation committee.
                </p>
              </div>
              <Link
                to="/results"
                className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold transition"
              >
                View Public Results Board &rarr;
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {myResults.map((r) => {
                const isSelected = ['Selected', 'Qualified for Next Round', 'Finalist'].includes(r.status);
                const isUnderReview = r.status === 'Under Review' || !r.published;

                return (
                  <div
                    key={r.round}
                    className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/60 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-slate-200">{r.round}</span>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                            isUnderReview
                              ? 'bg-slate-700 text-slate-300'
                              : isSelected
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                              : 'bg-red-500/20 text-red-400 border border-red-500/30'
                          }`}
                        >
                          {r.status}
                        </span>
                      </div>

                      {r.award && (
                        <div className="mt-2 text-xs font-bold text-amber-300 bg-amber-500/10 border border-amber-500/30 p-1.5 rounded-lg text-center">
                          🏆 {r.award}
                        </div>
                      )}
                    </div>

                    {/* Next step actions */}
                    {r.nextSteps && isSelected && (
                      <div className="mt-4 pt-3 border-t border-slate-700/50">
                        {r.nextSteps.action === 'round2_payment' && (
                          <Link
                            to="/student/payment"
                            className="block w-full py-1.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold text-center transition"
                          >
                            Pay Round 2 Fee (₹{r.nextSteps.fee}) &rarr;
                          </Link>
                        )}
                        {r.nextSteps.action === 'round3_payment' && (
                          <Link
                            to="/student/payment"
                            className="block w-full py-1.5 px-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold text-center transition"
                          >
                            Confirm Round 3 (₹{r.nextSteps.fee}) &rarr;
                          </Link>
                        )}
                        {r.nextSteps.action === 'finale_venue' && (
                          <Link
                            to="/student/round3"
                            className="block w-full py-1.5 px-3 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-bold text-center transition"
                          >
                            View Finale Venue & Time &rarr;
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

        {/* Dashboard Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Profile Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg">
            <h3 className="text-sm font-semibold text-slate-200 uppercase tracking-wider mb-4 flex items-center">
              <User className="w-4 h-4 mr-2 text-indigo-400" />
              Academic Profile
            </h3>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-800">
                <span className="text-slate-400">Full Name</span>
                <span className="font-semibold text-slate-200">{user?.fullName}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-800">
                <span className="text-slate-400">Email</span>
                <span className="font-semibold text-slate-200">{user?.email}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-800">
                <span className="text-slate-400">Mobile</span>
                <span className="font-semibold text-slate-200">{user?.mobile || 'Not provided'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-800">
                <span className="text-slate-400">College</span>
                <span className="font-semibold text-slate-200">{user?.college}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-800">
                <span className="text-slate-400">Department</span>
                <span className="font-semibold text-slate-200">{user?.department}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-400">Year</span>
                <span className="font-semibold text-slate-200">Year {user?.year}</span>
              </div>
            </div>
          </div>

          {/* Team Status Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg">
            <h3 className="text-sm font-semibold text-slate-200 uppercase tracking-wider mb-4 flex items-center">
              <Users className="w-4 h-4 mr-2 text-indigo-400" />
              Team Status
            </h3>
            <div className="flex flex-col items-center justify-center py-4 text-center">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-3 ${
                user?.team ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
              }`}>
                <Users className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-200">
                {user?.team ? 'Team Assigned' : 'Teamless'}
              </p>
              <p className="text-xs text-slate-400 mt-1 max-w-xs">
                {user?.team
                  ? 'Your team is registered. Manage your roster and invitations below.'
                  : 'You have not joined a team yet. Form a team or accept an invite below.'}
              </p>
            </div>
          </div>

          {/* Competition Status Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg">
            <h3 className="text-sm font-semibold text-slate-200 uppercase tracking-wider mb-4 flex items-center">
              <Award className="w-4 h-4 mr-2 text-indigo-400" />
              Competition Roadmap
            </h3>
            <div className="space-y-4">
              <div className="flex items-start space-x-3 p-3 bg-slate-800/40 rounded-lg border border-slate-700/40">
                <div className="w-2 h-2 mt-1.5 rounded-full bg-indigo-400 animate-pulse"></div>
                <div>
                  <div className="text-xs font-semibold text-slate-200">Round 1: Idea Concept</div>
                  <div className="text-[11px] text-slate-400">Free concept paper submission (PDF/Drive).</div>
                </div>
              </div>
              <Link to="/student/payment" className="block hover:opacity-90 transition">
                <div className="flex items-start space-x-3 p-3 bg-slate-800/40 rounded-lg border border-slate-800 hover:border-slate-700">
                  <div className="w-2 h-2 mt-1.5 rounded-full bg-emerald-400"></div>
                  <div>
                    <div className="text-xs font-semibold text-emerald-400 flex items-center space-x-1">
                      <span>Round 2: Prototype & Payment</span>
                    </div>
                    <div className="text-[11px] text-slate-400">Shortlisted teams submit UPI proof & prototype.</div>
                  </div>
                </div>
              </Link>
              <Link to="/student/round3" className="block hover:opacity-90 transition">
                <div className="flex items-start space-x-3 p-3 bg-slate-800/40 rounded-lg border border-slate-800 hover:border-slate-700">
                  <div className="w-2 h-2 mt-1.5 rounded-full bg-purple-400"></div>
                  <div>
                    <div className="text-xs font-semibold text-purple-400">Round 3: Grand Finale</div>
                    <div className="text-[11px] text-slate-400">24-hour on-campus hackathon at Sri Ramakrishna Institute of Technology, Coimbatore.</div>
                  </div>
                </div>
              </Link>
            </div>
          </div>
        </div>

        {/* Phase 4: Team Management Section */}
        <div className="mt-8">
          <TeamManagement onTeamStateChange={refreshUser} />
        </div>
      </main>

      {/* Edit Profile Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-4">Edit Profile</h3>
            <form onSubmit={handleProfileUpdate} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={profileData.fullName}
                  onChange={(e) => setProfileData({ ...profileData, fullName: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Mobile Number</label>
                <input
                  type="tel"
                  value={profileData.mobile}
                  onChange={(e) => setProfileData({ ...profileData, mobile: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">College</label>
                <input
                  type="text"
                  required
                  value={profileData.college}
                  onChange={(e) => setProfileData({ ...profileData, college: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Department</label>
                  <input
                    type="text"
                    required
                    value={profileData.department}
                    onChange={(e) => setProfileData({ ...profileData, department: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Year</label>
                  <select
                    value={profileData.year}
                    onChange={(e) => setProfileData({ ...profileData, year: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="1">1st Year</option>
                    <option value="2">2nd Year</option>
                    <option value="3">3rd Year</option>
                    <option value="4">4th Year</option>
                    <option value="5">5th Year</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-4">Change Password</h3>
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Current Password</label>
                <input
                  type="password"
                  required
                  value={passwordData.currentPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={passwordData.newPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Confirm New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={passwordData.confirmNewPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, confirmNewPassword: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white disabled:opacity-50"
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
