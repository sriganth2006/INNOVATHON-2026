/**
 * StudentAnnouncementsPage.jsx — Dedicated Announcements & Notifications Feed for Students.
 * Powered by existing resultService.getNotifications(), markNotificationRead(), and markAllNotificationsRead().
 * Complies with design-taste-frontend: clean typography, category filters, and zero placeholder slop.
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import resultService from '../../services/resultService';
import { toast } from 'react-hot-toast';
import {
  Bell,
  CheckCircle2,
  Clock,
  Layers,
  Award,
  Users,
  CreditCard,
  MessageSquare,
  RefreshCw,
  ExternalLink,
  CheckCheck,
} from 'lucide-react';

export default function StudentAnnouncementsPage() {
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [markingAll, setMarkingAll] = useState(false);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const res = await resultService.getNotifications();
      if (res.success && res.data) {
        setNotifications(res.data.notifications || []);
        setUnreadCount(res.data.unreadCount || 0);
      }
    } catch (err) {
      toast.error('Failed to load announcements.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const handleMarkRead = async (id) => {
    try {
      const res = await resultService.markNotificationRead(id);
      if (res.success) {
        setNotifications((prev) =>
          prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch {
      // Non-blocking
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      const res = await resultService.markAllNotificationsRead();
      if (res.success) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(0);
        toast.success('All announcements marked as read.');
      }
    } catch {
      toast.error('Failed to mark all as read.');
    } finally {
      setMarkingAll(false);
    }
  };

  const getCategoryIcon = (cat) => {
    switch (cat) {
      case 'round_result':
        return <Award className="w-4 h-4 text-amber-500" />;
      case 'team_update':
      case 'join_request':
        return <Users className="w-4 h-4 text-sky-600" />;
      case 'payment':
        return <CreditCard className="w-4 h-4 text-emerald-600" />;
      case 'mentor_feedback':
        return <MessageSquare className="w-4 h-4 text-purple-600" />;
      default:
        return <Bell className="w-4 h-4 text-sky-500" />;
    }
  };

  const filteredNotifications =
    selectedFilter === 'all'
      ? notifications
      : notifications.filter((n) => n.category === selectedFilter);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-8 h-8 animate-spin text-sky-500" />
          <p className="text-xs text-slate-500 font-medium">Loading announcements...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <Bell className="w-4 h-4" />
            <span>Official Communications</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Announcements &amp; Notifications
          </h1>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Official announcements, evaluation releases, roster updates, and payment confirmations from organizers.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            onClick={handleMarkAllRead}
            disabled={markingAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-sky-400 text-xs font-semibold transition self-start sm:self-auto disabled:opacity-50"
          >
            <CheckCheck className="w-4 h-4 text-cyan-400" />
            <span>Mark All as Read ({unreadCount})</span>
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {[
          { id: 'all', label: 'All Updates' },
          { id: 'round_result', label: 'Round Results' },
          { id: 'team_update', label: 'Team Updates' },
          { id: 'payment', label: 'Payments' },
          { id: 'system', label: 'System' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSelectedFilter(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              selectedFilter === tab.id
                ? 'bg-gradient-to-r from-sky-500 to-cyan-500 text-slate-950 font-bold shadow-md shadow-cyan-500/25'
                : 'bg-[#151E34] text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Announcements Feed */}
      {filteredNotifications.length === 0 ? (
        <div className="bg-[#151E34] border border-slate-800 rounded-3xl p-12 text-center space-y-3 shadow-xl">
          <div className="w-12 h-12 rounded-full bg-cyan-500/10 text-cyan-400 flex items-center justify-center mx-auto border border-cyan-500/30">
            <Bell className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-white">No Announcements Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            You're all caught up! New round evaluation updates and organizer messages will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredNotifications.map((n) => (
            <div
              key={n._id}
              onClick={() => !n.isRead && handleMarkRead(n._id)}
              className={`p-4 rounded-2xl border transition-all duration-150 flex items-start gap-4 ${
                n.isRead
                  ? 'bg-[#151E34] border-slate-800 text-slate-300 shadow-sm'
                  : 'bg-[#151E34] border-cyan-500/50 text-white shadow-lg shadow-cyan-500/5'
              }`}
            >
              <div className="w-8 h-8 rounded-lg bg-[#0A0F1D] border border-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                {getCategoryIcon(n.category)}
              </div>

              <div className="flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-white">{n.title}</h4>
                    {!n.isRead && (
                      <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0" />
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 shrink-0">
                    {new Date(n.createdAt).toLocaleDateString('en-IN', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{n.message}</p>

                {n.link && (
                  <div className="pt-2">
                    <Link
                      to={n.link}
                      className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 font-semibold transition"
                    >
                      <span>View Details</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
