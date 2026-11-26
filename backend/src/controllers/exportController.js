/**
 * exportController.js — Controller for administrative exports (CSV/PDF) and summary reports.
 * Enforces:
 * - Admin authorization
 * - Selective field projection (zero sensitive credentials or internal paths)
 * - Safe formula sanitization via exportService
 * - Configurable MAX_PDF_RECORDS limit for PDF reports
 * - Unlimited cursor streaming for CSV exports
 */

'use strict';

const User = require('../models/User');
const Mentor = require('../models/Mentor');
const Team = require('../models/Team');
const Submission = require('../models/Submission');
const Payment = require('../models/Payment');
const RoundResult = require('../models/RoundResult');
const ContactMessage = require('../models/ContactMessage');
const exportService = require('../services/exportService');

function getMaxPdfRecords() {
  return parseInt(process.env.MAX_PDF_RECORDS, 10) || 1000;
}

/**
 * GET /api/admin/export/:resource
 * Exports administrative dataset as CSV or PDF.
 */
async function exportResource(req, res, next) {
  try {
    const { resource } = req.params;
    const {
      format = 'csv',
      all = 'true',
      page = 1,
      limit = 50000,
      search,
      status,
      round,
      domain,
      college,
      department,
    } = req.query;

    const isAll = all === 'true' || all === true;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 50000);

    let query = {};
    let Model;
    let fieldDefinitions = [];
    let pdfColumns = [];
    let reportTitle = '';
    let populateFields = [];
    let sortField = { createdAt: -1 };

    switch (resource) {
      case 'students': {
        Model = User;
        query = { role: 'student' };
        reportTitle = 'Registered Students Directory';

        if (college) query.college = new RegExp(college, 'i');
        if (department) query.department = new RegExp(department, 'i');
        if (search) {
          query.$or = [
            { fullName: new RegExp(search, 'i') },
            { email: new RegExp(search, 'i') },
            { college: new RegExp(search, 'i') },
          ];
        }

        populateFields = [{ path: 'team', select: 'teamName teamId' }];

        fieldDefinitions = [
          { label: 'Full Name', path: 'fullName' },
          { label: 'Email', path: 'email' },
          { label: 'Mobile', path: 'mobile' },
          { label: 'College', path: 'college' },
          { label: 'Department', path: 'department' },
          { label: 'Year', path: 'year' },
          {
            label: 'Team Name',
            value: (doc) => (doc.team ? doc.team.teamName : 'None'),
          },
          {
            label: 'Team ID',
            value: (doc) => (doc.team ? doc.team.teamId : 'None'),
          },
          {
            label: 'Email Verified',
            value: (doc) => (doc.isVerified ? 'Yes' : 'No'),
          },
          {
            label: 'Registered At',
            value: (doc) => (doc.createdAt ? new Date(doc.createdAt).toISOString() : ''),
          },
        ];

        pdfColumns = [
          { label: 'Full Name', width: 130, value: (d) => d.fullName },
          { label: 'Email', width: 160, value: (d) => d.email },
          { label: 'College', width: 140, value: (d) => d.college || '-' },
          { label: 'Dept / Yr', width: 80, value: (d) => `${d.department || '-'} (${d.year || '-'})` },
          { label: 'Team', width: 110, value: (d) => (d.team ? d.team.teamName : 'None') },
          { label: 'Registered', width: 110, value: (d) => (d.createdAt ? new Date(d.createdAt).toLocaleDateString('en-IN') : '-') },
        ];
        break;
      }

      case 'mentors': {
        Model = Mentor;
        query = {};
        reportTitle = 'Faculty & Industry Mentors Roster';

        if (department) query.department = new RegExp(department, 'i');
        if (search) {
          query.$or = [
            { fullName: new RegExp(search, 'i') },
            { email: new RegExp(search, 'i') },
            { organization: new RegExp(search, 'i') },
          ];
        }

        populateFields = [{ path: 'assignedTeams', select: 'teamName teamId' }];

        fieldDefinitions = [
          { label: 'Mentor ID', path: 'mentorId' },
          { label: 'Full Name', path: 'fullName' },
          { label: 'Email', path: 'email' },
          { label: 'Mobile', path: 'mobile' },
          { label: 'Department', path: 'department' },
          { label: 'Designation', path: 'designation' },
          { label: 'Organization', path: 'organization' },
          {
            label: 'Assigned Teams',
            value: (doc) =>
              Array.isArray(doc.assignedTeams)
                ? doc.assignedTeams.map((t) => t.teamName || t.teamId).join('; ')
                : '',
          },
          {
            label: 'Active',
            value: (doc) => (doc.isActive ? 'Yes' : 'No'),
          },
          {
            label: 'Created At',
            value: (doc) => (doc.createdAt ? new Date(doc.createdAt).toISOString() : ''),
          },
        ];

        pdfColumns = [
          { label: 'Mentor ID', width: 80, value: (d) => d.mentorId },
          { label: 'Full Name', width: 130, value: (d) => d.fullName },
          { label: 'Email', width: 160, value: (d) => d.email },
          { label: 'Designation / Org', width: 150, value: (d) => `${d.designation || '-'}, ${d.organization || '-'}` },
          { label: 'Teams Count', width: 70, align: 'center', value: (d) => (Array.isArray(d.assignedTeams) ? d.assignedTeams.length : 0) },
          { label: 'Status', width: 60, align: 'center', value: (d) => (d.isActive ? 'Active' : 'Inactive') },
        ];
        break;
      }

      case 'teams': {
        Model = Team;
        query = {};
        reportTitle = 'Participating Teams Master Roster';

        if (status) query.status = status;
        if (domain) query.domain = new RegExp(domain, 'i');
        if (search) {
          query.$or = [
            { teamName: new RegExp(search, 'i') },
            { teamId: new RegExp(search, 'i') },
          ];
        }

        populateFields = [
          { path: 'leader', select: 'fullName email mobile college department' },
          { path: 'members', select: 'fullName email mobile college department year' },
          { path: 'assignedMentor', select: 'fullName email' },
        ];

        fieldDefinitions = [
          { label: 'Team ID', path: 'teamId' },
          { label: 'Team Name', path: 'teamName' },
          { label: 'Domain', path: 'domain' },
          { label: 'Status', path: 'status' },
          { label: 'Round 1 Status', path: 'round1Status' },
          { label: 'Round 2 Status', path: 'round2Status' },
          { label: 'Round 3 Status', path: 'round3Status' },
          { label: 'Leader Name', value: (d) => (d.leader ? d.leader.fullName : '') },
          { label: 'Leader Email', value: (d) => (d.leader ? d.leader.email : '') },
          { label: 'Leader College', value: (d) => (d.leader ? d.leader.college : '') },
          {
            label: 'Member Count',
            value: (d) => (Array.isArray(d.members) ? d.members.length : 0),
          },
          {
            label: 'Member Names',
            value: (d) =>
              Array.isArray(d.members) ? d.members.map((m) => m.fullName).join('; ') : '',
          },
          {
            label: 'Mentor Name',
            value: (d) => d.mentorName || 'None',
          },
          {
            label: 'Mentor Phone',
            value: (d) => d.mentorPhone || 'None',
          },
          {
            label: 'Mentor Email',
            value: (d) => d.mentorEmail || 'None',
          },
          {
            label: 'Mentor Department',
            value: (d) => d.mentorDepartment || 'None',
          },
          {
            label: 'Created At',
            value: (d) => (d.createdAt ? new Date(d.createdAt).toISOString() : ''),
          },
        ];

        pdfColumns = [
          { label: 'Team ID', width: 75, value: (d) => d.teamId },
          { label: 'Team Name', width: 120, value: (d) => d.teamName },
          { label: 'Domain', width: 100, value: (d) => d.domain || '-' },
          { label: 'Leader', width: 110, value: (d) => (d.leader ? `${d.leader.fullName} (${d.leader.college || '-'})` : '-') },
          { label: 'Mentor', width: 110, value: (d) => (d.mentorName ? `${d.mentorName} (${d.mentorDepartment || '-'})` : '-') },
          { label: 'Members', width: 50, align: 'center', value: (d) => (Array.isArray(d.members) ? d.members.length : 0) },
          { label: 'R1 Status', width: 70, value: (d) => d.round1Status || '-' },
          { label: 'R2 Status', width: 70, value: (d) => d.round2Status || '-' },
        ];
        break;
      }

      case 'round1-submissions': {
        Model = Submission;
        query = { round: 1 };
        reportTitle = 'Round 1 Abstract Submissions & Review Ledger';

        if (status) query.status = status;
        if (search) {
          query.$or = [
            { title: new RegExp(search, 'i') },
            { abstract: new RegExp(search, 'i') },
          ];
        }

        populateFields = [
          {
            path: 'team',
            select: 'teamId teamName domain leader',
            populate: { path: 'leader', select: 'fullName email college' },
          },
        ];

        fieldDefinitions = [
          { label: 'Team ID', value: (d) => (d.team ? d.team.teamId : '') },
          { label: 'Team Name', value: (d) => (d.team ? d.team.teamName : '') },
          { label: 'Leader Name', value: (d) => (d.team && d.team.leader ? d.team.leader.fullName : '') },
          { label: 'Leader Email', value: (d) => (d.team && d.team.leader ? d.team.leader.email : '') },
          { label: 'College', value: (d) => (d.team && d.team.leader ? d.team.leader.college : '') },
          { label: 'Project Title', path: 'title' },
          { label: 'Domain', value: (d) => (d.team ? d.team.domain : '') },
          { label: 'Abstract', path: 'abstract' },
          { label: 'Drive Link', path: 'driveLink' },
          { label: 'Status', path: 'status' },
          { label: 'Score', path: 'score' },
          { label: 'Admin Feedback', path: 'adminFeedback' },
          {
            label: 'Submitted At',
            value: (d) => (d.submittedAt ? new Date(d.submittedAt).toISOString() : ''),
          },
        ];

        pdfColumns = [
          { label: 'Team Name', width: 130, value: (d) => (d.team ? d.team.teamName : '-') },
          { label: 'Project Title', width: 180, value: (d) => d.title },
          { label: 'College', width: 140, value: (d) => (d.team && d.team.leader ? d.team.leader.college : '-') },
          { label: 'Status', width: 90, value: (d) => d.status },
          { label: 'Score', width: 50, align: 'center', value: (d) => (d.score !== undefined && d.score !== null ? d.score : '-') },
          { label: 'Submitted', width: 90, value: (d) => (d.submittedAt ? new Date(d.submittedAt).toLocaleDateString('en-IN') : '-') },
        ];
        break;
      }

      case 'round2-submissions': {
        Model = Submission;
        query = { round: 2 };
        reportTitle = 'Round 2 Technical Proposals & Review Ledger';

        if (status) query.status = status;
        if (search) {
          query.$or = [
            { title: new RegExp(search, 'i') },
            { techStack: new RegExp(search, 'i') },
          ];
        }

        populateFields = [
          {
            path: 'team',
            select: 'teamId teamName domain leader',
            populate: { path: 'leader', select: 'fullName email college' },
          },
        ];

        fieldDefinitions = [
          { label: 'Team ID', value: (d) => (d.team ? d.team.teamId : '') },
          { label: 'Team Name', value: (d) => (d.team ? d.team.teamName : '') },
          { label: 'Leader Name', value: (d) => (d.team && d.team.leader ? d.team.leader.fullName : '') },
          { label: 'Leader Email', value: (d) => (d.team && d.team.leader ? d.team.leader.email : '') },
          { label: 'College', value: (d) => (d.team && d.team.leader ? d.team.leader.college : '') },
          { label: 'Project Title', path: 'title' },
          { label: 'Tech Stack', path: 'techStack' },
          { label: 'GitHub Link', path: 'githubLink' },
          { label: 'Live Demo URL', path: 'liveDemoUrl' },
          { label: 'Status', path: 'status' },
          { label: 'Score', path: 'score' },
          { label: 'Admin Feedback', path: 'adminFeedback' },
          {
            label: 'Submitted At',
            value: (d) => (d.submittedAt ? new Date(d.submittedAt).toISOString() : ''),
          },
        ];

        pdfColumns = [
          { label: 'Team Name', width: 130, value: (d) => (d.team ? d.team.teamName : '-') },
          { label: 'Project Title', width: 170, value: (d) => d.title },
          { label: 'Tech Stack', width: 140, value: (d) => d.techStack || '-' },
          { label: 'Status', width: 90, value: (d) => d.status },
          { label: 'Score', width: 50, align: 'center', value: (d) => (d.score !== undefined && d.score !== null ? d.score : '-') },
          { label: 'Submitted', width: 90, value: (d) => (d.submittedAt ? new Date(d.submittedAt).toLocaleDateString('en-IN') : '-') },
        ];
        break;
      }

      case 'round3-submissions': {
        Model = Submission;
        query = { round: 3 };
        reportTitle = 'Round 3 Final Submissions & Project Ledger';

        if (status) query.status = status;
        if (search) {
          query.$or = [
            { title: new RegExp(search, 'i') },
            { techStack: new RegExp(search, 'i') },
          ];
        }

        populateFields = [
          {
            path: 'team',
            select: 'teamId teamName domain leader',
            populate: { path: 'leader', select: 'fullName email college' },
          },
        ];

        fieldDefinitions = [
          { label: 'Team ID', value: (d) => (d.team ? d.team.teamId : '') },
          { label: 'Team Name', value: (d) => (d.team ? d.team.teamName : '') },
          { label: 'Leader Name', value: (d) => (d.team && d.team.leader ? d.team.leader.fullName : '') },
          { label: 'Leader Email', value: (d) => (d.team && d.team.leader ? d.team.leader.email : '') },
          { label: 'College', value: (d) => (d.team && d.team.leader ? d.team.leader.college : '') },
          { label: 'Project Title', path: 'title' },
          { label: 'Tech Stack', path: 'techStack' },
          { label: 'Status', path: 'status' },
          { label: 'Score', path: 'score' },
          { label: 'Admin Feedback', path: 'adminFeedback' },
          {
            label: 'Submitted At',
            value: (d) => (d.submittedAt ? new Date(d.submittedAt).toISOString() : ''),
          },
        ];

        pdfColumns = [
          { label: 'Team Name', width: 130, value: (d) => (d.team ? d.team.teamName : '-') },
          { label: 'Project Title', width: 170, value: (d) => d.title },
          { label: 'Tech Stack', width: 140, value: (d) => d.techStack || '-' },
          { label: 'Status', width: 90, value: (d) => d.status },
          { label: 'Score', width: 50, align: 'center', value: (d) => (d.score !== undefined && d.score !== null ? d.score : '-') },
          { label: 'Submitted', width: 90, value: (d) => (d.submittedAt ? new Date(d.submittedAt).toLocaleDateString('en-IN') : '-') },
        ];
        break;
      }

      case 'payments': {
        Model = Payment;
        query = {};
        reportTitle = 'Hackathon Registration Payments Audit Ledger';

        if (status) query.status = status;
        if (round) {
          const rNum = parseInt(round.replace(/\D/g, ''), 10);
          if (rNum === 2 || rNum === 3) query.round = rNum;
        }
        if (search) {
          query.transactionId = new RegExp(search, 'i');
        }

        populateFields = [
          {
            path: 'team',
            select: 'teamId teamName domain leader',
            populate: { path: 'leader', select: 'fullName email college' },
          },
        ];

        // CRITICAL: Strictly excludes screenshot file paths, local paths, or internal server tokens
        fieldDefinitions = [
          { label: 'Team ID', value: (d) => (d.team ? d.team.teamId : '') },
          { label: 'Team Name', value: (d) => (d.team ? d.team.teamName : '') },
          { label: 'Leader Name', value: (d) => (d.team && d.team.leader ? d.team.leader.fullName : '') },
          { label: 'Leader Email', value: (d) => (d.team && d.team.leader ? d.team.leader.email : '') },
          { label: 'Leader College', value: (d) => (d.team && d.team.leader ? d.team.leader.college : '') },
          { label: 'Round', value: (d) => `Round ${d.round}` },
          { label: 'Amount (INR)', path: 'amount' },
          { label: 'Transaction ID (UTR)', path: 'transactionId' },
          { label: 'Payment Status', path: 'status' },
          {
            label: 'Verified At',
            value: (d) => (d.verifiedAt ? new Date(d.verifiedAt).toISOString() : ''),
          },
          { label: 'Rejection Reason', path: 'rejectionReason' },
          {
            label: 'Created At',
            value: (d) => (d.createdAt ? new Date(d.createdAt).toISOString() : ''),
          },
        ];

        pdfColumns = [
          { label: 'Team Name', width: 140, value: (d) => (d.team ? d.team.teamName : '-') },
          { label: 'Leader & College', width: 180, value: (d) => (d.team && d.team.leader ? `${d.team.leader.fullName} (${d.team.leader.college || '-'})` : '-') },
          { label: 'Round', width: 60, align: 'center', value: (d) => `Round ${d.round}` },
          { label: 'Amount', width: 70, align: 'right', value: (d) => `Rs ${d.amount}` },
          { label: 'UTR / Txn ID', width: 120, value: (d) => d.transactionId || 'None' },
          { label: 'Status', width: 70, align: 'center', value: (d) => d.status },
          { label: 'Date', width: 80, value: (d) => (d.createdAt ? new Date(d.createdAt).toLocaleDateString('en-IN') : '-') },
        ];
        break;
      }

      case 'results': {
        Model = RoundResult;
        query = {};
        reportTitle = 'Round Results, Awards & Finalist Distinction Report';

        if (round) query.round = round;
        if (status) query.status = status;

        populateFields = [
          {
            path: 'team',
            select: 'teamId teamName domain leader',
            populate: { path: 'leader', select: 'fullName email college' },
          },
        ];

        fieldDefinitions = [
          { label: 'Round', path: 'round' },
          { label: 'Team ID', value: (d) => (d.team ? d.team.teamId : '') },
          { label: 'Team Name', value: (d) => (d.team ? d.team.teamName : '') },
          { label: 'Domain', value: (d) => (d.team ? d.team.domain : '') },
          { label: 'Leader Name', value: (d) => (d.team && d.team.leader ? d.team.leader.fullName : '') },
          { label: 'Leader College', value: (d) => (d.team && d.team.leader ? d.team.leader.college : '') },
          { label: 'Result Status', path: 'status' },
          { label: 'Award', path: 'award' },
          { label: 'Published', value: (d) => (d.published ? 'Yes' : 'No') },
          {
            label: 'Published At',
            value: (d) => (d.publishedAt ? new Date(d.publishedAt).toISOString() : ''),
          },
          {
            label: 'Created At',
            value: (d) => (d.createdAt ? new Date(d.createdAt).toISOString() : ''),
          },
        ];

        pdfColumns = [
          { label: 'Round', width: 70, value: (d) => d.round },
          { label: 'Team ID', width: 80, value: (d) => (d.team ? d.team.teamId : '-') },
          { label: 'Team Name', width: 140, value: (d) => (d.team ? d.team.teamName : '-') },
          { label: 'Leader & College', width: 180, value: (d) => (d.team && d.team.leader ? `${d.team.leader.fullName} (${d.team.leader.college || '-'})` : '-') },
          { label: 'Status', width: 100, value: (d) => d.status },
          { label: 'Award / Distinction', width: 110, value: (d) => d.award || '-' },
        ];
        break;
      }

      case 'contact-messages': {
        Model = ContactMessage;
        query = {};
        reportTitle = 'Public Contact Inquiries Directory';

        if (status && status !== 'ALL') {
          query.status = status;
        }

        if (search) {
          const term = search.trim();
          query.$or = [
            { name: new RegExp(term, 'i') },
            { email: new RegExp(term, 'i') },
            { subject: new RegExp(term, 'i') },
            { message: new RegExp(term, 'i') },
          ];
        }

        fieldDefinitions = [
          { label: 'Sender Name', path: 'name' },
          { label: 'Email', path: 'email' },
          { label: 'Subject', path: 'subject' },
          { label: 'Message', path: 'message' },
          { label: 'Status', path: 'status' },
          { label: 'Admin Notes', path: 'adminNotes' },
          {
            label: 'Emailed to Admin',
            value: (doc) => (doc.emailSentToAdmin ? 'Yes' : 'No'),
          },
          {
            label: 'Submitted At',
            value: (doc) => (doc.createdAt ? new Date(doc.createdAt).toISOString() : ''),
          },
        ];

        pdfColumns = [
          {
            header: 'Date',
            width: 65,
            value: (doc) => (doc.createdAt ? new Date(doc.createdAt).toLocaleDateString() : ''),
          },
          {
            header: 'Sender',
            width: 110,
            value: (doc) => `${doc.name || ''}\n${doc.email || ''}`,
          },
          { header: 'Subject', width: 130, path: 'subject' },
          { header: 'Status', width: 55, path: 'status' },
          {
            header: 'Message Snippet',
            width: 150,
            value: (doc) => (doc.message ? String(doc.message).substring(0, 80) : ''),
          },
        ];
        break;
      }

      default:
        return res.status(400).json({
          success: false,
          message: `Unknown export resource: ${resource}. Supported: students, mentors, teams, round1-submissions, round2-submissions, round3-submissions, payments, results, contact-messages.`,
        });
    }

    const totalCount = await Model.countDocuments(query);
    const dateStamp = new Date().toISOString().split('T')[0];

    // Build Mongoose query
    let mongooseQuery = Model.find(query).sort(sortField);
    populateFields.forEach((p) => {
      mongooseQuery = mongooseQuery.populate(p);
    });

    if (!isAll) {
      mongooseQuery = mongooseQuery.skip((pageNum - 1) * limitNum).limit(limitNum);
    }

    // PDF Memory Management: enforce MAX_PDF_RECORDS
    if (format.toLowerCase() === 'pdf') {
      const maxPdfLimit = getMaxPdfRecords();
      const recordsToExport = isAll ? totalCount : Math.min(totalCount, limitNum);

      if (recordsToExport > maxPdfLimit) {
        return res.status(413).json({
          success: false,
          message: `Export dataset contains ${recordsToExport} records, which exceeds the maximum PDF report limit of ${maxPdfLimit} records. Please refine your search filters or use CSV export for full, unlimited dataset streaming.`,
        });
      }

      const cursor = mongooseQuery.lean().cursor();
      const filterSummary = Object.keys(query).length > 0 ? JSON.stringify(query) : 'All Matching Records';

      await exportService.generatePdfReport(res, {
        title: reportTitle,
        subtitle: 'Organized by Craffix Web Technologies | Sri Ramakrishna Institute of Technology, Coimbatore',
        filterSummary,
        count: recordsToExport,
        filename: `innovathon-${resource}-${dateStamp}.pdf`,
        orientation: 'landscape',
        columns: pdfColumns,
        cursor,
      });
      return;
    }

    // CSV format: unlimited cursor streaming directly to response with O(1) memory
    const cursor = mongooseQuery.lean().cursor();
    await exportService.streamCsv(
      res,
      cursor,
      fieldDefinitions,
      `innovathon-${resource}-${dateStamp}.csv`
    );
  } catch (err) {
    if (res.headersSent) {
      return res.end();
    }
    next(err);
  }
}

/**
 * GET /api/admin/export/reports/:reportType
 * Exports specialized PDF summary reports (submissions-summary, payments-summary, finalists-summary).
 */
async function exportSummaryReport(req, res, next) {
  try {
    const { reportType } = req.params;
    const dateStamp = new Date().toISOString().split('T')[0];

    switch (reportType) {
      case 'submissions-summary': {
        const r1Count = await Submission.countDocuments({ round: 1 });
        const r2Count = await Submission.countDocuments({ round: 2 });
        const r1Accepted = await Submission.countDocuments({ round: 1, status: 'accepted' });
        const r2Accepted = await Submission.countDocuments({ round: 2, status: 'accepted' });

        const cursor = Submission.find({})
          .sort({ round: 1, createdAt: -1 })
          .populate({ path: 'team', select: 'teamName teamId domain' })
          .lean()
          .cursor();

        await exportService.generatePdfReport(res, {
          title: 'Submissions & Review Executive Summary',
          subtitle: `R1 Total: ${r1Count} (Accepted: ${r1Accepted})  |  R2 Total: ${r2Count} (Accepted: ${r2Accepted})`,
          filterSummary: 'Executive Submissions Audit',
          count: r1Count + r2Count,
          filename: `innovathon-submissions-summary-${dateStamp}.pdf`,
          orientation: 'landscape',
          columns: [
            { label: 'Round', width: 60, value: (d) => `Round ${d.round}` },
            { label: 'Team ID', width: 80, value: (d) => (d.team ? d.team.teamId : '-') },
            { label: 'Team Name', width: 140, value: (d) => (d.team ? d.team.teamName : '-') },
            { label: 'Title', width: 180, value: (d) => d.title },
            { label: 'Status', width: 100, value: (d) => d.status },
            { label: 'Score', width: 60, align: 'center', value: (d) => (d.score !== undefined && d.score !== null ? d.score : '-') },
          ],
          cursor,
        });
        break;
      }

      case 'payments-summary': {
        const verifiedCount = await Payment.countDocuments({ status: 'Verified' });
        const pendingCount = await Payment.countDocuments({ status: { $in: ['Pending', 'Submitted'] } });
        const verifiedSums = await Payment.aggregate([
          { $match: { status: 'Verified' } },
          { $group: { _id: '$round', total: { $sum: '$amount' } } },
        ]);

        let sumText = verifiedSums.map((s) => `Round ${s._id}: Rs ${s.total}`).join('  |  ');
        if (!sumText) sumText = 'No verified payments yet';

        const count = await Payment.countDocuments({});
        const cursor = Payment.find({})
          .sort({ createdAt: -1 })
          .populate({ path: 'team', select: 'teamName teamId leader', populate: { path: 'leader', select: 'fullName email' } })
          .lean()
          .cursor();

        await exportService.generatePdfReport(res, {
          title: 'Financial Revenue & Payment Audit Summary',
          subtitle: `Verified Collections: ${sumText} (Verified: ${verifiedCount}, Pending: ${pendingCount})`,
          filterSummary: 'Executive Financial Audit',
          count,
          filename: `innovathon-payments-summary-${dateStamp}.pdf`,
          orientation: 'landscape',
          columns: [
            { label: 'Team Name', width: 140, value: (d) => (d.team ? d.team.teamName : '-') },
            { label: 'Leader', width: 140, value: (d) => (d.team && d.team.leader ? d.team.leader.fullName : '-') },
            { label: 'Round', width: 60, align: 'center', value: (d) => `Round ${d.round}` },
            { label: 'Amount', width: 80, align: 'right', value: (d) => `Rs ${d.amount}` },
            { label: 'UTR / Txn ID', width: 130, value: (d) => d.transactionId || 'None' },
            { label: 'Status', width: 80, align: 'center', value: (d) => d.status },
            { label: 'Verified At', width: 90, value: (d) => (d.verifiedAt ? new Date(d.verifiedAt).toLocaleDateString('en-IN') : '-') },
          ],
          cursor,
        });
        break;
      }

      case 'finalists-summary': {
        const query = {
          $or: [
            { status: 'Finalist' },
            { round: { $in: ['Round 3', 'Final'] } },
            { award: { $exists: true, $ne: '' } },
          ],
        };
        const count = await RoundResult.countDocuments(query);
        const cursor = RoundResult.find(query)
          .sort({ round: 1, rank: 1 })
          .populate({ path: 'team', select: 'teamName teamId domain leader', populate: { path: 'leader', select: 'fullName email college' } })
          .lean()
          .cursor();

        await exportService.generatePdfReport(res, {
          title: 'Grand Finale Qualifiers & Award Winners Summary',
          subtitle: 'Official INNOVATHON 2026 Distinction Register',
          filterSummary: 'Grand Finale Finalists & Laureates',
          count,
          filename: `innovathon-finalists-summary-${dateStamp}.pdf`,
          orientation: 'landscape',
          columns: [
            { label: 'Round', width: 70, value: (d) => d.round },
            { label: 'Team ID', width: 80, value: (d) => (d.team ? d.team.teamId : '-') },
            { label: 'Team Name', width: 150, value: (d) => (d.team ? d.team.teamName : '-') },
            { label: 'Leader & College', width: 180, value: (d) => (d.team && d.team.leader ? `${d.team.leader.fullName} (${d.team.leader.college || '-'})` : '-') },
            { label: 'Status', width: 100, value: (d) => d.status },
            { label: 'Award', width: 120, value: (d) => d.award || '-' },
          ],
          cursor,
        });
        break;
      }

      case 'contact-messages': {
        Model = ContactMessage;
        query = {};
        reportTitle = 'Public Contact Inquiries Directory';

        if (status && status !== 'ALL') {
          query.status = status;
        }

        if (search) {
          const term = search.trim();
          query.$or = [
            { name: new RegExp(term, 'i') },
            { email: new RegExp(term, 'i') },
            { subject: new RegExp(term, 'i') },
            { message: new RegExp(term, 'i') },
          ];
        }

        fieldDefinitions = [
          { label: 'Sender Name', path: 'name' },
          { label: 'Email', path: 'email' },
          { label: 'Subject', path: 'subject' },
          { label: 'Message', path: 'message' },
          { label: 'Status', path: 'status' },
          { label: 'Admin Notes', path: 'adminNotes' },
          {
            label: 'Emailed to Admin',
            value: (doc) => (doc.emailSentToAdmin ? 'Yes' : 'No'),
          },
          {
            label: 'Submitted At',
            value: (doc) => (doc.createdAt ? new Date(doc.createdAt).toISOString() : ''),
          },
        ];

        pdfColumns = [
          {
            header: 'Date',
            width: 65,
            value: (doc) => (doc.createdAt ? new Date(doc.createdAt).toLocaleDateString() : ''),
          },
          {
            header: 'Sender',
            width: 110,
            value: (doc) => `${doc.name || ''}\n${doc.email || ''}`,
          },
          { header: 'Subject', width: 130, path: 'subject' },
          { header: 'Status', width: 55, path: 'status' },
          {
            header: 'Message Snippet',
            width: 150,
            value: (doc) => (doc.message ? String(doc.message).substring(0, 80) : ''),
          },
        ];
        break;
      }

      default:
        return res.status(400).json({
          success: false,
          message: `Unknown summary report type: ${reportType}. Supported: submissions-summary, payments-summary, finalists-summary.`,
        });
    }
  } catch (err) {
    if (res.headersSent) {
      return res.end();
    }
    next(err);
  }
}

module.exports = {
  exportResource,
  exportSummaryReport,
  getMaxPdfRecords,
};
