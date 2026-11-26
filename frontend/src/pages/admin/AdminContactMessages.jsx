/**
 * AdminContactMessages.jsx — Administrative inbox for participant contact inquiries.
 * Supports status tracking, search, private notes, and CSV/PDF exports.
 */

import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import {
  Mail,
  Search,
  MessageSquare,
  Clock,
  Eye,
  CheckCircle,
  X,
  Save,
  Filter,
} from 'lucide-react';
import settingsService from '../../services/settingsService';
import ExportButtons from '../../components/common/ExportButtons';

export default function AdminContactMessages() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });

  // Detail Modal State
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [modalStatus, setModalStatus] = useState('New');
  const [modalNotes, setModalNotes] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  const fetchMessages = async () => {
    setLoading(true);
    try {
      const res = await settingsService.listContactMessages({
        page,
        limit: 15,
        status: statusFilter,
        search,
      });
      if (res.success && res.data) {
        setMessages(res.data.messages || []);
        setPagination(res.data.pagination || { total: 0, pages: 1 });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load contact messages.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMessages();
  }, [page, statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchMessages();
  };

  const openMessageModal = (msg) => {
    setSelectedMessage(msg);
    setModalStatus(msg.status || 'New');
    setModalNotes(msg.adminNotes || '');
  };

  const closeMessageModal = () => {
    setSelectedMessage(null);
  };

  const handleSaveModal = async () => {
    if (!selectedMessage) return;
    setSavingStatus(true);
    try {
      const res = await settingsService.updateContactMessage(selectedMessage._id, {
        status: modalStatus,
        adminNotes: modalNotes,
      });
      if (res.success) {
        toast.success('Message updated successfully.');
        setMessages(
          messages.map((m) =>
            m._id === selectedMessage._id
              ? { ...m, status: modalStatus, adminNotes: modalNotes }
              : m
          )
        );
        closeMessageModal();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update message.');
    } finally {
      setSavingStatus(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'New':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
            New
          </span>
        );
      case 'Read':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
            Read
          </span>
        );
      case 'Replied':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            Replied
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Page Header ──────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-[#151E34] border border-slate-800 p-6 rounded-2xl shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            <Mail className="w-6 h-6 text-cyan-400" />
            <span>Contact Messages &amp; Inquiries</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Review and respond to messages submitted through the public portal contact form.
          </p>
        </div>

        {/* Export Buttons */}
        <ExportButtons
          resource="contact-messages"
          title="Contact Messages"
          filters={{ status: statusFilter, search }}
        />
      </div>

      {/* ── KPI Metric Summary Ribbon ────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#151E34] border border-slate-800 p-4 rounded-xl shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Inquiries</p>
            <p className="text-2xl font-extrabold text-white mt-0.5">{pagination.total}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Participant queries</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold">
            <Mail className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#151E34] border border-slate-800 p-4 rounded-xl shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">New Inquiries</p>
            <p className="text-2xl font-extrabold text-cyan-400 mt-0.5">
              {messages.filter((m) => m.status === 'New').length}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Awaiting triage</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold">
            <MessageSquare className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#151E34] border border-slate-800 p-4 rounded-xl shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Read Inquiries</p>
            <p className="text-2xl font-extrabold text-amber-400 mt-0.5">
              {messages.filter((m) => m.status === 'Read').length}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Under evaluation</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center font-bold">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#151E34] border border-slate-800 p-4 rounded-xl shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Replied</p>
            <p className="text-2xl font-extrabold text-emerald-400 mt-0.5">
              {messages.filter((m) => m.status === 'Replied').length}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Resolved inquiries</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold">
            <CheckCircle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* ── Controls: Search & Status Filter ──────────────────────────────────── */}
      <div className="bg-[#151E34] border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        {/* Search */}
        <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by name, email, subject, content..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-[#0A0F1D] border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 transition"
          />
        </form>

        {/* Status Filter */}
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400" />
          <span className="text-xs text-slate-400 font-medium">Status:</span>
          {['ALL', 'New', 'Read', 'Replied'].map((st) => (
            <button
              key={st}
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                statusFilter === st
                  ? 'bg-gradient-to-r from-sky-500 to-cyan-500 text-white shadow-sm'
                  : 'bg-[#0A0F1D] text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* ── Messages Table ───────────────────────────────────────────────────── */}
      <div className="bg-[#151E34] border border-slate-800 rounded-xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="py-20 text-center">
            <div className="w-8 h-8 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="mt-3 text-xs text-slate-400">Loading messages...</p>
          </div>
        ) : messages.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <MessageSquare className="w-10 h-10 text-slate-600 mx-auto mb-3" />
            <div className="text-sm font-semibold text-white">No contact messages found</div>
            <p className="text-xs text-slate-500 mt-1">
              {statusFilter !== 'ALL' || search
                ? 'Try adjusting your search criteria or status filter.'
                : 'Participant inquiries will appear here.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0A0F1D] text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-800">
                <tr>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Sender</th>
                  <th className="py-3.5 px-4">Subject</th>
                  <th className="py-3.5 px-4">Message Snippet</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {messages.map((msg) => (
                  <tr key={msg._id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4 text-slate-400 whitespace-nowrap">
                      {new Date(msg.createdAt).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-white">{msg.name}</div>
                      <div className="text-[11px] text-cyan-400 font-mono">{msg.email}</div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-200 font-medium max-w-xs truncate">
                      {msg.subject}
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 max-w-sm truncate">
                      {msg.message}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {getStatusBadge(msg.status)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => openMessageModal(msg)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 rounded-lg text-xs font-semibold transition"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Inspect</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {pagination.pages > 1 && (
          <div className="px-4 py-3 bg-[#0A0F1D] border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <div>
              Showing page <span className="font-bold text-white">{page}</span> of <span className="font-bold text-white">{pagination.pages}</span> ({pagination.total} total)
            </div>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="px-3 py-1 bg-[#151E34] border border-slate-700 hover:bg-slate-800 disabled:opacity-40 text-slate-300 rounded font-medium transition"
              >
                Previous
              </button>
              <button
                disabled={page >= pagination.pages}
                onClick={() => setPage(page + 1)}
                className="px-3 py-1 bg-[#151E34] border border-slate-700 hover:bg-slate-800 disabled:opacity-40 text-slate-300 rounded font-medium transition"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Detail / Reply Modal ─────────────────────────────────────────────── */}
      {selectedMessage && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#151E34] border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 sm:p-7 space-y-6 text-white">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-800 pb-4">
              <div>
                <span className="text-xs text-cyan-400 font-bold uppercase tracking-wider">
                  Contact Message Inspection
                </span>
                <h3 className="text-lg font-bold text-white mt-1">
                  {selectedMessage.subject}
                </h3>
              </div>
              <button
                onClick={closeMessageModal}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sender Information */}
            <div className="grid grid-cols-2 gap-4 bg-[#0A0F1D] p-4 rounded-xl border border-slate-800 text-xs">
              <div>
                <span className="text-slate-400 block">Sender Name:</span>
                <span className="font-bold text-white text-sm mt-0.5 block">
                  {selectedMessage.name}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Sender Email:</span>
                <a
                  href={`mailto:${selectedMessage.email}`}
                  className="font-bold text-cyan-400 text-sm mt-0.5 block hover:underline"
                >
                  {selectedMessage.email}
                </a>
              </div>
              <div>
                <span className="text-slate-400 block">Received At:</span>
                <span className="text-slate-300 mt-0.5 block">
                  {new Date(selectedMessage.createdAt).toLocaleString()}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Notification Status:</span>
                <span className="text-slate-300 mt-0.5 block">
                  {selectedMessage.emailSentToAdmin
                    ? '✓ Admin alert emailed'
                    : '⚠ Admin alert not delivered'}
                </span>
              </div>
            </div>

            {/* Full Message Body */}
            <div>
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-2">
                Inquiry Message:
              </span>
              <div className="p-4 bg-[#0A0F1D] rounded-xl border border-slate-800 text-sm text-slate-300 whitespace-pre-wrap leading-relaxed">
                {selectedMessage.message}
              </div>
            </div>

            {/* Status & Admin Notes */}
            <div className="space-y-4 pt-2 border-t border-slate-800">
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                  Update Processing Status:
                </label>
                <select
                  value={modalStatus}
                  onChange={(e) => setModalStatus(e.target.value)}
                  className="px-3.5 py-2 bg-[#0A0F1D] border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
                >
                  <option value="New">New (Unread)</option>
                  <option value="Read">Read (Under Review)</option>
                  <option value="Replied">Replied (Completed)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                  Internal Administrative Notes (Private):
                </label>
                <textarea
                  rows={3}
                  value={modalNotes}
                  onChange={(e) => setModalNotes(e.target.value)}
                  placeholder="Add notes regarding follow-up call, response date, resolution..."
                  className="w-full px-4 py-2.5 bg-[#0A0F1D] border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400"
                />
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                onClick={closeMessageModal}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition"
              >
                Close
              </button>
              <button
                onClick={handleSaveModal}
                disabled={savingStatus}
                className="inline-flex items-center gap-1.5 px-5 py-2 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md shadow-cyan-500/25 transition cursor-pointer"
              >
                {savingStatus ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
