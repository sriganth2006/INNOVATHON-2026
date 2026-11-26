/**
 * AdminEmailCenter.jsx — Admin Results Publication & Email Delivery Operations.
 * Pre-flight preview, atomic publication confirmation, explicit dispatch, and delivery log viewer.
 */

import React, { useState, useEffect } from 'react';
import resultService from '../../services/resultService';
import ExportButtons from '../../components/common/ExportButtons';

const ROUNDS = ['Round 1', 'Round 2', 'Round 3'];

export default function AdminEmailCenter() {
  const [selectedRound, setSelectedRound] = useState('Round 1');
  const [preview, setPreview] = useState(null);
  const [logs, setLogs] = useState([]);
  const [logsTotal, setLogsTotal] = useState(0);
  const [logsPage, setLogsPage] = useState(1);
  const [logsStatusFilter, setLogsStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [logsLoading, setLogsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Modals
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [sendEmailsCheckbox, setSendEmailsCheckbox] = useState(true);
  const [showUnpublishModal, setShowUnpublishModal] = useState(false);
  const [showDispatchModal, setShowDispatchModal] = useState(false);

  useEffect(() => {
    loadRoundData(selectedRound);
  }, [selectedRound]);

  useEffect(() => {
    loadLogs(selectedRound, logsPage, logsStatusFilter);
  }, [selectedRound, logsPage, logsStatusFilter]);

  const loadRoundData = async (round) => {
    setLoading(true);
    setError(null);
    try {
      const res = await resultService.getAdminResultsPreview(round);
      if (res.success) {
        setPreview(res.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load results preview.');
    } finally {
      setLoading(false);
    }
  };

  const loadLogs = async (round, page, status) => {
    setLogsLoading(true);
    try {
      const res = await resultService.getRoundEmailLogs(round, {
        page,
        limit: 15,
        status: status || undefined,
      });
      if (res.success && res.data) {
        setLogs(res.data.logs || []);
        setLogsTotal(res.data.total || 0);
      }
    } catch (err) {
      console.error('Failed to load email logs:', err);
    } finally {
      setLogsLoading(false);
    }
  };

  const handlePublish = async () => {
    setActionLoading(true);
    setError(null);
    try {
      const res = await resultService.publishRoundResults(selectedRound, sendEmailsCheckbox);
      if (res.success) {
        setSuccessMessage(`${selectedRound} results published successfully!`);
        setShowPublishModal(false);
        loadRoundData(selectedRound);
        loadLogs(selectedRound, 1, logsStatusFilter);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to publish results.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleUnpublish = async () => {
    setActionLoading(true);
    setError(null);
    try {
      const res = await resultService.unpublishRoundResults(selectedRound);
      if (res.success) {
        setSuccessMessage(`${selectedRound} results have been unpublished. Public visibility is now hidden.`);
        setShowUnpublishModal(false);
        loadRoundData(selectedRound);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to unpublish results.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleExplicitDispatch = async () => {
    setActionLoading(true);
    setError(null);
    try {
      const res = await resultService.dispatchEmailsExplicit(selectedRound);
      if (res.success) {
        setSuccessMessage(`Email dispatch completed for ${selectedRound}!`);
        setShowDispatchModal(false);
        loadRoundData(selectedRound);
        loadLogs(selectedRound, 1, logsStatusFilter);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to dispatch emails.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRetryFailed = async () => {
    setActionLoading(true);
    setError(null);
    try {
      const res = await resultService.retryFailedEmails(selectedRound);
      if (res.success) {
        setSuccessMessage(`Retry initiated! Retried ${res.data?.retriedCount || 0} failed emails.`);
        loadRoundData(selectedRound);
        loadLogs(selectedRound, 1, logsStatusFilter);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to retry failed emails.');
    } finally {
      setActionLoading(false);
    }
  };

  const summary = preview?.emailDeliverySummary || {};
  const isPublished = Boolean(preview?.isAlreadyPublished);
  const isEmailNotSent = summary.total === 0 || summary.sent === 0;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Results Publication &amp; Email Center
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Preview, publish, and audit results announcements and email notifications.
          </p>
        </div>

        {/* Export & Round Switcher */}
        <div className="flex flex-wrap items-center gap-3">
          <ExportButtons
            resource="results"
            filters={{ round: selectedRound }}
            title={`${selectedRound} Results`}
          />
          <div className="inline-flex rounded-xl border border-slate-800 bg-[#0A0F1D] p-1 shadow-sm">
          {ROUNDS.map((r) => (
            <button
              key={r}
              onClick={() => {
                setSelectedRound(r);
                setLogsPage(1);
              }}
              className={`px-4 py-2 text-sm font-semibold rounded-lg transition ${
                selectedRound === r
                  ? 'bg-gradient-to-r from-sky-500 to-cyan-500 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              {r}
            </button>
          ))}
          </div>
        </div>
      </div>

      {/* Notifications / Alerts */}
      {error && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 text-sm flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="font-bold ml-4">&times;</button>
        </div>
      )}
      {successMessage && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 text-sm flex items-center justify-between">
          <span>{successMessage}</span>
          <button onClick={() => setSuccessMessage(null)} className="font-bold ml-4">&times;</button>
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-slate-400">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-cyan-400 border-t-transparent mb-2"></div>
          <p>Loading {selectedRound} data...</p>
        </div>
      ) : (
        <>
          {/* Status & Action Control Card */}
          <div className="bg-[#151E34] rounded-2xl border border-slate-800 shadow-sm p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center space-x-3">
                <span
                  className={`w-3.5 h-3.5 rounded-full ${
                    isPublished ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'
                  }`}
                ></span>
                <div>
                  <div className="text-xs uppercase tracking-wider text-slate-400 font-bold">
                    Official Status for {selectedRound}
                  </div>
                  <div className="text-lg font-bold text-white">
                    {isPublished ? (
                      <span className="text-emerald-400">Published to Public</span>
                    ) : (
                      <span className="text-slate-400">Unpublished (Private / Under Review)</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3">
                {!isPublished ? (
                  <button
                    onClick={() => {
                      setSendEmailsCheckbox(true);
                      setShowPublishModal(true);
                    }}
                    className="px-5 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 text-white rounded-xl text-sm font-semibold hover:from-sky-400 hover:to-cyan-400 shadow-sm transition flex items-center space-x-2"
                  >
                    <span>🚀 Publish {selectedRound} Results</span>
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => setShowUnpublishModal(true)}
                      className="px-4 py-2 border border-amber-500/30 text-amber-400 bg-amber-500/10 rounded-xl text-sm font-semibold hover:bg-amber-500/20 transition"
                    >
                      Hide / Unpublish
                    </button>
                    {isEmailNotSent && (
                      <button
                        onClick={() => setShowDispatchModal(true)}
                        className="px-4 py-2 bg-gradient-to-r from-sky-500 to-cyan-500 text-white rounded-xl text-sm font-semibold hover:from-sky-400 hover:to-cyan-400 shadow-sm transition"
                      >
                        ✉️ Send Results Emails Now
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Pre-Flight Preview Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="bg-[#151E34] p-4 rounded-xl border border-slate-800 shadow-sm">
              <div className="text-xs text-slate-400 font-medium">Total Evaluated</div>
              <div className="text-2xl font-bold text-white mt-1">
                {preview?.totalTeams || 0}
              </div>
            </div>
            <div className="bg-[#151E34] p-4 rounded-xl border border-slate-800 shadow-sm">
              <div className="text-xs text-emerald-400 font-medium">Selected / Qualified</div>
              <div className="text-2xl font-bold text-emerald-400 mt-1">
                {preview?.selectedCount || 0}
              </div>
            </div>
            <div className="bg-[#151E34] p-4 rounded-xl border border-slate-800 shadow-sm">
              <div className="text-xs text-slate-400 font-medium">Not Selected</div>
              <div className="text-2xl font-bold text-slate-300 mt-1">
                {preview?.rejectedCount || 0}
              </div>
            </div>
            <div className="bg-[#151E34] p-4 rounded-xl border border-slate-800 shadow-sm">
              <div className="text-xs text-purple-400 font-medium">Finalists</div>
              <div className="text-2xl font-bold text-purple-400 mt-1">
                {preview?.finalistCount || 0}
              </div>
            </div>
            <div className="bg-[#151E34] p-4 rounded-xl border border-slate-800 shadow-sm">
              <div className="text-xs text-amber-400 font-medium">Awards / Prizes</div>
              <div className="text-2xl font-bold text-amber-400 mt-1">
                {preview?.awardsCount || 0}
              </div>
            </div>
            <div className="bg-[#151E34] p-4 rounded-xl border border-slate-800 shadow-sm">
              <div className="text-xs text-cyan-400 font-medium">Expected Recipients</div>
              <div className="text-2xl font-bold text-cyan-400 mt-1">
                {preview?.expectedRecipientCount || 0}
              </div>
            </div>
          </div>

          {/* Email Delivery Pipeline Summary Card */}
          <div className="bg-[#151E34] rounded-2xl border border-slate-800 shadow-sm p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="text-base font-bold text-white">
                  Email Delivery Summary for {selectedRound}
                </h2>
                <p className="text-xs text-slate-400">
                  Automated delivery tracking, worker lease fencing, and retry metrics.
                </p>
              </div>

              {summary.failed > 0 && (
                <button
                  onClick={handleRetryFailed}
                  disabled={actionLoading}
                  className="px-4 py-2 bg-amber-500 text-slate-950 font-bold rounded-lg text-xs hover:bg-amber-400 transition shadow-sm"
                >
                  🔄 Retry {summary.failed} Failed Deliveries
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-3 bg-[#0A0F1D] rounded-xl border border-slate-800">
                <div className="text-xs text-slate-400 font-medium">Total Tracked Jobs</div>
                <div className="text-xl font-bold text-white mt-0.5">{summary.total || 0}</div>
              </div>
              <div className="p-3 bg-emerald-500/10 rounded-xl border border-emerald-500/20">
                <div className="text-xs text-emerald-400 font-medium">Delivered (Sent)</div>
                <div className="text-xl font-bold text-emerald-400 mt-0.5">{summary.sent || 0}</div>
              </div>
              <div className="p-3 bg-rose-500/10 rounded-xl border border-rose-500/20">
                <div className="text-xs text-rose-400 font-medium">Failed</div>
                <div className="text-xl font-bold text-rose-400 mt-0.5">{summary.failed || 0}</div>
              </div>
              <div className="p-3 bg-cyan-500/10 rounded-xl border border-cyan-500/20">
                <div className="text-xs text-cyan-400 font-medium">In Flight / Pending</div>
                <div className="text-xl font-bold text-cyan-400 mt-0.5">
                  {(summary.pending || 0) + (summary.sending || 0)}
                </div>
              </div>
            </div>
          </div>

          {/* Paginated Delivery Logs Table */}
          <div className="bg-[#151E34] rounded-2xl border border-slate-800 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-white">
                Email Delivery Audit Log ({logsTotal} records)
              </h3>

              {/* Status Filter */}
              <div className="flex items-center space-x-2">
                <span className="text-xs text-slate-400">Filter status:</span>
                <select
                  value={logsStatusFilter}
                  onChange={(e) => {
                    setLogsStatusFilter(e.target.value);
                    setLogsPage(1);
                  }}
                  className="text-xs border border-slate-700 rounded-lg px-2.5 py-1 bg-[#0A0F1D] text-white focus:outline-none focus:ring-1 focus:ring-cyan-400"
                >
                  <option value="">All Statuses</option>
                  <option value="sent">Sent</option>
                  <option value="failed">Failed</option>
                  <option value="sending">Sending (Leased)</option>
                  <option value="pending">Pending</option>
                </select>
              </div>
            </div>

            {logsLoading ? (
              <div className="py-12 text-center text-slate-400 text-xs">Loading delivery logs...</div>
            ) : logs.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                No email delivery records found for this filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-[#0A0F1D] text-slate-400 font-semibold border-b border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Recipient</th>
                      <th className="py-3 px-4">Team</th>
                      <th className="py-3 px-4">Template</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4 text-center">Attempts</th>
                      <th className="py-3 px-4">Last Attempt</th>
                      <th className="py-3 px-4">Details / Error</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {logs.map((log) => (
                      <tr key={log._id} className="hover:bg-slate-800/40 transition">
                        <td className="py-3 px-4 font-mono text-cyan-400">
                          {log.recipientEmail}
                        </td>
                        <td className="py-3 px-4 font-medium text-white">
                          {log.team?.teamName || log.team?.teamId || '—'}
                        </td>
                        <td className="py-3 px-4 capitalize text-slate-300">{log.templateType || '—'}</td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full font-bold uppercase tracking-wider text-[10px] border ${
                              log.status === 'sent'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                : log.status === 'failed'
                                ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                                : log.status === 'sending'
                                ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 animate-pulse'
                                : 'bg-slate-800 text-slate-300 border border-slate-700'
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-semibold text-white">{log.attempts || 0}</td>
                        <td className="py-3 px-4 text-slate-400">
                          {log.lastAttemptAt ? new Date(log.lastAttemptAt).toLocaleTimeString() : '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-400 max-w-xs truncate">
                          {log.errorMessage ? (
                            <span className="text-rose-400">{log.errorMessage}</span>
                          ) : log.messageId ? (
                            <span className="font-mono text-[10px] text-slate-500">{log.messageId}</span>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Controls */}
            {logsTotal > 15 && (
              <div className="p-3 bg-[#0A0F1D] border-t border-slate-800 flex justify-between items-center text-xs text-slate-400">
                <span>Page {logsPage} of {Math.ceil(logsTotal / 15)}</span>
                <div className="space-x-2">
                  <button
                    disabled={logsPage <= 1}
                    onClick={() => setLogsPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1 bg-[#151E34] border border-slate-700 text-slate-300 hover:bg-slate-800 rounded disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    disabled={logsPage >= Math.ceil(logsTotal / 15)}
                    onClick={() => setLogsPage((p) => p + 1)}
                    className="px-2.5 py-1 bg-[#151E34] border border-slate-700 text-slate-300 hover:bg-slate-800 rounded disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Confirmation Modal: Publish */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <div className="bg-[#151E34] border border-slate-800 text-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-white">
              Confirm {selectedRound} Results Publication
            </h3>
            <p className="text-sm text-slate-300">
              You are about to make the evaluation results for <strong>{selectedRound}</strong> publicly visible.
            </p>

            <div className="bg-[#0A0F1D] p-4 rounded-xl border border-slate-800 text-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-400">Selected Teams:</span>
                <span className="font-bold text-emerald-400">{preview?.selectedCount || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Not Selected Teams:</span>
                <span className="font-bold text-slate-300">{preview?.rejectedCount || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Total Teams:</span>
                <span className="font-bold text-white">{preview?.totalTeams || 0}</span>
              </div>
            </div>

            <div className="flex items-center space-x-3 pt-2">
              <input
                type="checkbox"
                id="sendEmailsCheckbox"
                checked={sendEmailsCheckbox}
                onChange={(e) => setSendEmailsCheckbox(e.target.checked)}
                className="w-4 h-4 text-cyan-400 rounded border-slate-700 bg-[#0A0F1D] focus:ring-cyan-400"
              />
              <label htmlFor="sendEmailsCheckbox" className="text-sm font-semibold text-slate-300">
                Send selection / rejection emails to team leaders
              </label>
            </div>
            {!sendEmailsCheckbox && (
              <p className="text-xs text-amber-400 bg-amber-500/10 p-2.5 rounded-lg border border-amber-500/20">
                ⚠️ Emails will not be sent. You can manually dispatch them later using the "Send Results Emails" button.
              </p>
            )}

            <div className="flex justify-end space-x-3 pt-4 border-t border-slate-800">
              <button
                onClick={() => setShowPublishModal(false)}
                className="px-4 py-2 border border-slate-700 rounded-xl text-sm font-semibold text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={handlePublish}
                disabled={actionLoading}
                className="px-5 py-2 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-white rounded-xl text-sm font-semibold shadow-sm"
              >
                {actionLoading ? 'Publishing...' : 'Yes, Confirm & Publish'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Unpublish */}
      {showUnpublishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <div className="bg-[#151E34] border border-slate-800 text-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-white">
              Unpublish {selectedRound} Results?
            </h3>
            <p className="text-sm text-slate-300">
              This action immediately hides {selectedRound} results from the public results page and student dashboards.
              All past email delivery audit records will be completely preserved.
            </p>

            <div className="flex justify-end space-x-3 pt-4 border-t border-slate-800">
              <button
                onClick={() => setShowUnpublishModal(false)}
                className="px-4 py-2 border border-slate-700 rounded-xl text-sm font-semibold text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={handleUnpublish}
                disabled={actionLoading}
                className="px-5 py-2 bg-amber-500 text-slate-950 rounded-xl text-sm font-bold hover:bg-amber-400 shadow-sm"
              >
                {actionLoading ? 'Unpublishing...' : 'Confirm Unpublish'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Explicit Dispatch */}
      {showDispatchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <div className="bg-[#151E34] border border-slate-800 text-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-white">
              Dispatch Results Emails for {selectedRound}
            </h3>
            <p className="text-sm text-slate-300">
              This will queue and dispatch result announcement emails to eligible team leaders
              who have not yet received them. Previously sent emails will not be duplicated.
            </p>

            <div className="flex justify-end space-x-3 pt-4 border-t border-slate-800">
              <button
                onClick={() => setShowDispatchModal(false)}
                className="px-4 py-2 border border-slate-700 rounded-xl text-sm font-semibold text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={handleExplicitDispatch}
                disabled={actionLoading}
                className="px-5 py-2 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-white rounded-xl text-sm font-semibold shadow-sm"
              >
                {actionLoading ? 'Dispatching...' : 'Dispatch Emails Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
