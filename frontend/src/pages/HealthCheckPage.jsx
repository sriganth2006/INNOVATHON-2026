import React, { useState, useEffect } from 'react';
import api from '../services/api';

export default function HealthCheckPage() {
  const [loading, setLoading] = useState(true);
  const [healthData, setHealthData] = useState(null);
  const [error, setError] = useState(null);

  const fetchHealth = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get('/health');
      if (response.data && response.data.success) {
        setHealthData(response.data.data);
      } else {
        setError(response.data.message || 'Invalid response format');
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        'Failed to connect to backend API'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col items-center justify-center p-6">
      <div className="max-w-xl w-full bg-slate-800 border border-slate-700 rounded-xl shadow-2xl p-8">
        <div className="flex items-center justify-between border-b border-slate-700 pb-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">INNOVATHON 2026</h1>
            <p className="text-sm text-slate-400">Phase 1: Project Setup & Health Verification</p>
          </div>
          <span className="px-3 py-1 text-xs font-semibold rounded-full bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
            Phase 1
          </span>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-12">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-400 mb-4"></div>
            <p className="text-sm text-slate-400">Pinging backend health endpoint (/api/health)...</p>
          </div>
        ) : error ? (
          <div className="bg-red-950/40 border border-red-500/40 rounded-lg p-5 mb-6 text-red-200">
            <div className="flex items-center space-x-2 mb-2 font-semibold text-red-400">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Backend Connection Error</span>
            </div>
            <p className="text-sm text-red-300">{error}</p>
          </div>
        ) : (
          <div className="space-y-4 mb-6">
            <div className="flex items-center justify-between p-4 bg-slate-700/50 rounded-lg border border-slate-600/50">
              <span className="text-slate-300 font-medium">Server Status</span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                <span className="w-2 h-2 mr-1.5 bg-emerald-400 rounded-full animate-pulse"></span>
                {healthData?.status || 'Online'}
              </span>
            </div>

            <div className="flex items-center justify-between p-4 bg-slate-700/50 rounded-lg border border-slate-600/50">
              <span className="text-slate-300 font-medium">Database</span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                {healthData?.database || 'Unknown'}
              </span>
            </div>

            <div className="flex items-center justify-between p-4 bg-slate-700/50 rounded-lg border border-slate-600/50">
              <span className="text-slate-300 font-medium">Target DB</span>
              <span className="text-slate-200 font-mono text-sm uppercase bg-slate-800 px-2 py-1 rounded">
                {healthData?.dbTarget || 'N/A'}
              </span>
            </div>

            <div className="flex items-center justify-between p-4 bg-slate-700/50 rounded-lg border border-slate-600/50">
              <span className="text-slate-300 font-medium">Uptime</span>
              <span className="text-slate-200 font-mono text-sm">
                {healthData?.uptime ? `${Math.floor(healthData.uptime)}s` : 'N/A'}
              </span>
            </div>

            <div className="flex items-center justify-between p-4 bg-slate-700/50 rounded-lg border border-slate-600/50">
              <span className="text-slate-300 font-medium">Timestamp</span>
              <span className="text-slate-400 text-xs font-mono">
                {healthData?.timestamp ? new Date(healthData.timestamp).toLocaleTimeString() : 'N/A'}
              </span>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-4 border-t border-slate-700">
          <button
            onClick={fetchHealth}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition disabled:opacity-50"
          >
            Refresh Status
          </button>
          <span className="text-xs text-slate-500">
            CraffixWeb Technologies & SRIT CSE
          </span>
        </div>
      </div>
    </div>
  );
}
