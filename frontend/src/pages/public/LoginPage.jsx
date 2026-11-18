/**
 * LoginPage.jsx — Multi-role login screen supporting Student, Mentor (placeholder notice for Phase 3), and Admin.
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import { Mail, Lock, UserCheck, ShieldAlert, ArrowRight, KeyRound } from 'lucide-react';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isAuthenticated, user } = useAuth();

  const [activeTab, setActiveTab] = useState('student'); // 'student' | 'mentor' | 'admin'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mentorId, setMentorId] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.role === 'admin') navigate('/admin/dashboard');
      else if (user.role === 'student') navigate('/student/dashboard');
      else navigate('/');
    }
  }, [isAuthenticated, user, navigate]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('expired')) {
      toast.error('Your session has expired. Please log in again.');
    }
  }, [location]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (activeTab === 'mentor') {
      toast('Mentor accounts are created by Admin. Mentor login activates in Phase 3.', {
        icon: 'ℹ️',
      });
      return;
    }

    setLoading(true);
    try {
      const res = await authService.login({
        email,
        password,
      });

      if (res.success && res.data) {
        toast.success(res.message || 'Login successful!');
        login(res.data.token, res.data.user);

        if (res.data.user.role === 'admin') {
          navigate('/admin/dashboard');
        } else {
          navigate('/student/dashboard');
        }
      } else {
        toast.error(res.message || 'Invalid credentials');
      }
    } catch (err) {
      if (err.response?.data?.data?.requiresVerification) {
        toast.error('Email not verified. Please complete OTP verification on the Apply page.');
      } else {
        toast.error(err.response?.data?.message || err.message || 'Login failed');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link to="/" className="inline-block">
          <span className="text-3xl font-extrabold tracking-tight text-white">
            INNOVATHON <span className="text-indigo-500">2026</span>
          </span>
        </Link>
        <h2 className="mt-4 text-xl font-bold tracking-tight text-slate-200">
          Sign in to your account
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          New student participant?{' '}
          <Link to="/apply" className="font-medium text-indigo-400 hover:text-indigo-300">
            Register for Free
          </Link>
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-slate-900 py-8 px-6 shadow-2xl rounded-2xl border border-slate-800 sm:px-10">
          {/* Role selector tabs */}
          <div className="flex border-b border-slate-800 pb-3 mb-6 space-x-2">
            <button
              type="button"
              onClick={() => setActiveTab('student')}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition ${
                activeTab === 'student'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200 bg-slate-800/50'
              }`}
            >
              Student
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('mentor')}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition ${
                activeTab === 'mentor'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200 bg-slate-800/50'
              }`}
            >
              Mentor
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition ${
                activeTab === 'admin'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200 bg-slate-800/50'
              }`}
            >
              Admin
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {activeTab === 'mentor' ? (
              <div className="p-4 bg-indigo-950/40 border border-indigo-500/30 rounded-lg text-xs text-indigo-200 space-y-2">
                <p className="font-semibold text-indigo-300">Mentor Portal Notice</p>
                <p>
                  Mentors cannot self-register. Accounts and Mentor IDs (e.g. MEN-2026-001) are issued by the Admin in Phase 3.
                </p>
              </div>
            ) : null}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                {activeTab === 'mentor' ? 'Mentor ID or Email' : 'Email Address'}
              </label>
              <div className="relative">
                <Mail className="w-5 h-5 absolute left-3 top-2.5 text-slate-500" />
                <input
                  type={activeTab === 'mentor' ? 'text' : 'email'}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={activeTab === 'admin' ? 'admin@innovathon2026.com' : 'you@example.com'}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-10 pr-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs text-indigo-400 hover:text-indigo-300 font-medium"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-5 h-5 absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-10 pr-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center items-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition disabled:opacity-50"
              >
                {loading ? 'Authenticating...' : `Sign in as ${activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}`}
                {!loading && <ArrowRight className="w-4 h-4 ml-2" />}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
