/**
 * AdminMentors.jsx — Comprehensive Mentor administration panel:
 * Creation, sequential ID generation, status toggles, email delivery status, and credential resend.
 */

import React, { useState, useEffect } from 'react';
import adminService from '../../services/adminService';
import ExportButtons from '../../components/common/ExportButtons';
import { toast } from 'react-hot-toast';
import {
  GraduationCap,
  Plus,
  Search,
  CheckCircle,
  XCircle,
  Mail,
  RefreshCw,
  Send,
  Eye,
  X,
  Layers,
  ShieldAlert,
} from 'lucide-react';

export default function AdminMentors() {
  const [mentors, setMentors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createdMentorData, setCreatedMentorData] = useState(null);

  // Form fields
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    department: '',
    designation: 'Mentor',
    organization: 'Sri Ramakrishna Institute of Technology, Coimbatore',
  });

  // Activity modal
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [loadingActivity, setLoadingActivity] = useState(false);

  const fetchMentors = async () => {
    setLoading(true);
    try {
      const res = await adminService.getMentors({ search: search.trim() });
      if (res.success) {
        setMentors(res.data.mentors || []);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to fetch mentors');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMentors();
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchMentors();
  };

  const handleToggleStatus = async (mentor) => {
    try {
      const res = await adminService.toggleMentorStatus(mentor.id || mentor._id);
      if (res.success) {
        toast.success(res.message);
        fetchMentors();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    }
  };

  const handleResendCredentials = async (mentor) => {
    try {
      const res = await adminService.resendMentorCredentials(mentor.id || mentor._id);
      if (res.success) {
        toast.success(`Fresh credentials dispatched to ${mentor.email}`);
        fetchMentors();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to resend credentials');
    }
  };

  const handleCreateMentor = async (e) => {
    e.preventDefault();
    setCreateSubmitting(true);
    try {
      const res = await adminService.createMentor(form);
      if (res.success) {
        setCreatedMentorData(res.data);
        setShowCreateModal(false);
        setForm({
          fullName: '',
          email: '',
          mobile: '',
          department: '',
          designation: 'Mentor',
          organization: 'Sri Ramakrishna Institute of Technology, Coimbatore',
        });
        fetchMentors();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create mentor');
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleViewActivity = async (mentor) => {
    setLoadingActivity(true);
    try {
      const res = await adminService.getMentorActivity(mentor.id || mentor._id);
      if (res.success) {
        setSelectedActivity(res.data);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load activity');
    } finally {
      setLoadingActivity(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Mentor Administration</h2>
          <p className="text-sm text-slate-500 mt-1">
            Manage faculty mentors, auto-generate sequential IDs, and track team allocations.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <ExportButtons
            resource="mentors"
            filters={{ search: search.trim() || undefined }}
            title="Mentors"
          />
          <button
            onClick={() => fetchMentors()}
            disabled={loading}
            className="p-2 text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors shadow-sm"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-indigo-600' : ''}`} />
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Mentor</span>
          </button>
        </div>
      </div>

      {/* Creation Success Confirmation Banner (No Password Displayed) */}
      {createdMentorData && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
            <div>
              <h4 className="text-sm font-bold text-emerald-900">
                Mentor Account Created Successfully
              </h4>
              <p className="text-xs text-emerald-700 mt-1">
                Official Mentor ID: <strong className="font-mono">{createdMentorData.mentor?.mentorId}</strong> assigned to {createdMentorData.mentor?.fullName} ({createdMentorData.mentor?.email}).
              </p>
              <p className="text-xs text-emerald-800 font-medium mt-1">
                Temporary credentials have been dispatched directly to the mentor's email address.
              </p>
            </div>
          </div>
          <button
            onClick={() => setCreatedMentorData(null)}
            className="text-emerald-500 hover:text-emerald-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by mentor ID, name, email, or department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700"
          >
            Search
          </button>
        </form>
      </div>

      {/* Mentors Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[11px] font-semibold border-b border-slate-200">
              <tr>
                <th className="px-6 py-3.5">Mentor</th>
                <th className="px-6 py-3.5">Dept & Org</th>
                <th className="px-6 py-3.5">Assigned Teams</th>
                <th className="px-6 py-3.5">Email Delivery</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
                    Loading mentors...
                  </td>
                </tr>
              ) : mentors.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center text-slate-400">
                    No mentors found. Click "Add New Mentor" to create one.
                  </td>
                </tr>
              ) : (
                mentors.map((m) => (
                  <tr key={m._id || m.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900">{m.fullName}</div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="font-mono text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                          {m.mentorId}
                        </span>
                        <span className="text-xs text-slate-500">{m.email}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-slate-800 font-medium">{m.department}</div>
                      <div className="text-xs text-slate-500">{m.organization || m.designation}</div>
                    </td>
                    <td className="px-6 py-4">
                      <button
                        onClick={() => handleViewActivity(m)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                      >
                        <Layers className="w-3.5 h-3.5 text-slate-500" />
                        <span>{m.assignedTeamsCount || 0} Teams</span>
                      </button>
                    </td>
                    <td className="px-6 py-4">
                      {m.emailDeliveryStatus === 'sent' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          <CheckCircle className="w-3 h-3" />
                          Delivered
                        </span>
                      ) : m.emailDeliveryStatus === 'failed' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                          <XCircle className="w-3 h-3" />
                          Failed
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Sent</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          m.isActive
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {m.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      {m.mustChangePassword && (
                        <button
                          onClick={() => handleResendCredentials(m)}
                          className="p-1.5 text-indigo-600 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors"
                          title="Resend Credentials via Email"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => handleToggleStatus(m)}
                        className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
                          m.isActive
                            ? 'text-rose-600 bg-rose-50 hover:bg-rose-100'
                            : 'text-emerald-600 bg-emerald-50 hover:bg-emerald-100'
                        }`}
                      >
                        {m.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Mentor Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">Add New Mentor</h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateMentor} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. K. Ramesh"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Email Address * (Credentials will be sent here)
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. ramesh.cse@srit.ac.in"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    placeholder="9876543210"
                    value={form.mobile}
                    onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Department *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CSE / IT"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    placeholder="Associate Professor"
                    value={form.designation}
                    onChange={(e) => setForm({ ...form, designation: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Organization
                  </label>
                  <input
                    type="text"
                    placeholder="Sri Ramakrishna Institute of Technology, Coimbatore"
                    value={form.organization}
                    onChange={(e) => setForm({ ...form, organization: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createSubmitting}
                  className="px-4 py-2 text-sm text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg font-medium shadow-sm disabled:opacity-50"
                >
                  {createSubmitting ? 'Creating & Sending...' : 'Create Mentor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Activity Details Modal */}
      {selectedActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-xl border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {selectedActivity.mentor?.fullName}
                </h3>
                <p className="text-xs text-indigo-600 font-mono font-semibold">
                  {selectedActivity.mentor?.mentorId} — {selectedActivity.mentor?.department}
                </p>
              </div>
              <button
                onClick={() => setSelectedActivity(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Assigned Teams ({selectedActivity.totalTeams})
              </h4>
              {selectedActivity.teams?.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center italic">
                  No teams currently assigned to this mentor.
                </p>
              ) : (
                <div className="max-h-60 overflow-y-auto space-y-2">
                  {selectedActivity.teams.map((t) => (
                    <div
                      key={t._id}
                      className="p-3 bg-slate-50 border border-slate-100 rounded-lg flex items-center justify-between"
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-800">{t.teamName}</div>
                        <div className="text-xs text-slate-500 font-mono">{t.teamId} • {t.domain}</div>
                      </div>
                      <div className="text-right">
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                          {t.status || 'Pending'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setSelectedActivity(null)}
                className="px-4 py-2 text-sm text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
