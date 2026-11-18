/**
 * ExportButtons.jsx — Reusable component providing one-click CSV and PDF exports
 * with loading indicators and error feedback.
 */

import React, { useState } from 'react';
import { downloadResourceExport } from '../../services/exportService';

export default function ExportButtons({ resource, filters = {}, title = 'Data', className = '' }) {
  const [loadingCsv, setLoadingCsv] = useState(false);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const handleExport = async (format) => {
    setErrorMessage(null);
    if (format === 'csv') setLoadingCsv(true);
    if (format === 'pdf') setLoadingPdf(true);

    try {
      await downloadResourceExport(resource, {
        format,
        all: true,
        ...filters,
      });
    } catch (err) {
      console.error(`Export failed for ${resource} (${format}):`, err);
      setErrorMessage(err.message || `Failed to export ${title} as ${format.toUpperCase()}.`);
    } finally {
      if (format === 'csv') setLoadingCsv(false);
      if (format === 'pdf') setLoadingPdf(false);
    }
  };

  return (
    <div className={`flex flex-col items-end gap-1 ${className}`}>
      <div className="flex items-center gap-2">
        {/* CSV Export Button */}
        <button
          type="button"
          onClick={() => handleExport('csv')}
          disabled={loadingCsv || loadingPdf}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-emerald-300 bg-emerald-950/60 border border-emerald-800/80 hover:bg-emerald-900/60 hover:text-emerald-200 hover:border-emerald-700 transition disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
          title={`Export all matching ${title} as CSV`}
        >
          {loadingCsv ? (
            <div className="w-3.5 h-3.5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
          ) : (
            <svg className="w-3.5 h-3.5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          )}
          <span>Export CSV</span>
        </button>

        {/* PDF Export Button */}
        <button
          type="button"
          onClick={() => handleExport('pdf')}
          disabled={loadingCsv || loadingPdf}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-indigo-300 bg-indigo-950/60 border border-indigo-800/80 hover:bg-indigo-900/60 hover:text-indigo-200 hover:border-indigo-700 transition disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
          title={`Export matching ${title} as PDF report (up to 1,000 records)`}
        >
          {loadingPdf ? (
            <div className="w-3.5 h-3.5 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
          ) : (
            <svg className="w-3.5 h-3.5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
            </svg>
          )}
          <span>Export PDF</span>
        </button>
      </div>

      {errorMessage && (
        <div className="text-xs text-rose-400 bg-rose-950/50 border border-rose-900/80 px-2.5 py-1 rounded max-w-sm text-right">
          {errorMessage}
        </div>
      )}
    </div>
  );
}
