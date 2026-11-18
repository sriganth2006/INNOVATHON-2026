/**
 * exportService.js — Client service for executing administrative binary exports (CSV/PDF)
 * and triggering browser downloads.
 */

import api from './api';

/**
 * Triggers a native browser file download from a Blob.
 * 
 * @param {Blob} blob
 * @param {string} filename
 */
function triggerBlobDownload(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.parentNode.removeChild(link);
  window.URL.revokeObjectURL(url);
}

/**
 * Extracts filename from Content-Disposition header, or returns fallback.
 * 
 * @param {string} dispositionHeader
 * @param {string} fallback
 * @returns {string}
 */
function extractFilename(dispositionHeader, fallback) {
  if (!dispositionHeader) return fallback;
  const match = dispositionHeader.match(/filename="?([^"]+)"?/i);
  return match && match[1] ? match[1] : fallback;
}

/**
 * Downloads an administrative resource export (CSV or PDF).
 * 
 * @param {string} resource - 'students' | 'mentors' | 'teams' | 'round1-submissions' | 'round2-submissions' | 'payments' | 'results'
 * @param {Object} [params] - Query parameters (format: 'csv'|'pdf', all: true, search, status, etc.)
 */
export async function downloadResourceExport(resource, params = {}) {
  try {
    const format = params.format || 'csv';
    const queryParams = {
      all: 'true',
      format,
      ...params,
    };

    const res = await api.get(`/admin/export/${resource}`, {
      params: queryParams,
      responseType: 'blob',
    });

    const fallbackName = `innovathon-${resource}.${format}`;
    const filename = extractFilename(res.headers['content-disposition'], fallbackName);

    triggerBlobDownload(res.data, filename);
    return { success: true, filename };
  } catch (err) {
    // If response was blob, attempt to extract JSON error message
    if (err.response && err.response.data instanceof Blob) {
      try {
        const text = await err.response.data.text();
        const json = JSON.parse(text);
        throw new Error(json.message || 'Export failed.');
      } catch (parseErr) {
        if (parseErr.message && !parseErr.message.includes('JSON')) {
          throw parseErr;
        }
      }
    }
    throw new Error(err.response?.data?.message || err.message || 'Export request failed.');
  }
}

/**
 * Downloads a specialized PDF summary report.
 * 
 * @param {string} reportType - 'submissions-summary' | 'payments-summary' | 'finalists-summary'
 */
export async function downloadSummaryReport(reportType) {
  try {
    const res = await api.get(`/admin/export/reports/${reportType}`, {
      responseType: 'blob',
    });

    const fallbackName = `innovathon-${reportType}.pdf`;
    const filename = extractFilename(res.headers['content-disposition'], fallbackName);

    triggerBlobDownload(res.data, filename);
    return { success: true, filename };
  } catch (err) {
    if (err.response && err.response.data instanceof Blob) {
      try {
        const text = await err.response.data.text();
        const json = JSON.parse(text);
        throw new Error(json.message || 'Report generation failed.');
      } catch (parseErr) {
        if (parseErr.message && !parseErr.message.includes('JSON')) {
          throw parseErr;
        }
      }
    }
    throw new Error(err.response?.data?.message || err.message || 'Report generation failed.');
  }
}

export default {
  downloadResourceExport,
  downloadSummaryReport,
};
