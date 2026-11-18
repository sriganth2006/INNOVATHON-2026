/**
 * LoginPage.jsx — Multi-role login screen supporting Student, Mentor (placeholder notice for Phase 3), and Admin.
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import mentorService from '../../services/mentorService';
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
    const params = new URLSearchParams(location.search);
    if (params.get('role') === 'mentor') {
      setActiveTab('mentor');
    } else if (params.get('role') === 'admin') {
      setActiveTab('admin');
    }

    if (params.get('expired')) {
      toast.error('Your session has expired. Please log in again.');
    }
  }, [location]);

  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.role === 'admin') {
        navigate('/admin/overview');
      } else if (user.role === 'mentor') {
        if (user.mustChangePassword) {
          navigate('/mentor/force-change-password');
        } else {
          navigate('/mentor/dashboard');
        }
      } else {
        navigate('/dashboard');
      }
    }
  }, [isAuthenticated, user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (activeTab === 'mentor') {
        // Mentor login with Mentor ID + password
        const res = await mentorService.loginMentor(mentorId, password);
        if (res.success && res.data) {
          toast.success(res.message || 'Mentor login successful!');
          login(res.data.token, res.data.user);

          if (res.data.user.mustChangePassword) {
            navigate('/mentor/force-change-password');
          } else {
            navigate('/mentor/dashboard');
          }
        }
      } else {
        // Student or Admin login with email + password
        const res = await authService.login({
          email,
          password,
        });

        if (res.success && res.data) {
          toast.success(res.message || 'Login successful!');
          login(res.data.token, res.data.user);

          if (res.data.user.role === 'admin') {
            navigate('/admin/overview');
          } else {
            navigate('/dashboard');
          }
        } else {
          toast.error(res.message || 'Invalid credentials');
        }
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
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Official Mentor ID
                </label>
                <div className="relative">
                  <KeyRound className="w-5 h-5 absolute left-3 top-2.5 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={mentorId}
                    onChange={(e) => setMentorId(e.target.value.toUpperCase())}
                    placeholder="MEN-2026-001"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-10 pr-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-mono uppercase"
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Mentor ID provided in your official invitation email.
                </p>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-5 h-5 absolute left-3 top-2.5 text-slate-500" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={activeTab === 'admin' ? 'admin@innovathon2026.com' : 'you@example.com'}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-10 pr-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                  />
                </div>
              </div>
            )}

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
