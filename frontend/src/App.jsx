import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/routing/ProtectedRoute';

import HealthCheckPage from './pages/HealthCheckPage';
import PublicLayout from './layouts/PublicLayout';
import HomePage from './pages/public/HomePage';
import AboutPage from './pages/public/AboutPage';
import GuidelinesPage from './pages/public/GuidelinesPage';
import FaqPage from './pages/public/FaqPage';
import ContactPage from './pages/public/ContactPage';
import ApplyPage from './pages/public/ApplyPage';
import LoginPage from './pages/public/LoginPage';
import ForgotPasswordPage from './pages/public/ForgotPasswordPage';
import ResultsPage from './pages/public/ResultsPage';
import StudentDashboard from './pages/student/StudentDashboard';
import PaymentPage from './pages/student/PaymentPage';
import Round2Submission from './pages/student/Round2Submission';
import Round3Info from './pages/student/Round3Info';
import StudentTeamPage from './pages/student/StudentTeamPage';
import StudentSubmissionsPage from './pages/student/StudentSubmissionsPage';
import StudentSchedulePage from './pages/student/StudentSchedulePage';
import StudentAnnouncementsPage from './pages/student/StudentAnnouncementsPage';
import StudentProfilePage from './pages/student/StudentProfilePage';
import StudentLayout from './layouts/StudentLayout';
import ErrorBoundary from './components/common/ErrorBoundary';

import DashboardLayout from './layouts/DashboardLayout';
import AdminOverview from './pages/admin/AdminOverview';
import AdminStudents from './pages/admin/AdminStudents';
import AdminTeams from './pages/admin/AdminTeams';
import AdminTeamDetails from './pages/admin/AdminTeamDetails';
import AdminRound1 from './pages/admin/AdminRound1';
import AdminSubmissions from './pages/admin/AdminSubmissions';
import AdminRoundManagement from './pages/admin/AdminRoundManagement';
import AdminEmailCenter from './pages/admin/AdminEmailCenter';
import AdminSettings from './pages/admin/AdminSettings';
import AdminContactMessages from './pages/admin/AdminContactMessages';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#1e293b',
              color: '#f8fafc',
              border: '1px solid #334155',
            },
          }}
        />
        <ErrorBoundary>
          <Routes>
          {/* Public Portal Views (wrapped in PublicLayout) */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/guidelines" element={<GuidelinesPage />} />
            <Route path="/faqs" element={<FaqPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/results" element={<ResultsPage />} />
          </Route>

          {/* Standalone Public Pages (Preserved) */}
          <Route path="/health" element={<HealthCheckPage />} />
          <Route path="/apply" element={<ApplyPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          {/* Student Protected Portal (wrapped in StudentLayout) */}
          <Route
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <StudentLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<StudentDashboard />} />
            <Route path="/student/dashboard" element={<Navigate to="/dashboard" replace />} />
            <Route path="/student/team" element={<StudentTeamPage />} />
            <Route path="/student/payment" element={<PaymentPage />} />
            <Route path="/student/submissions" element={<StudentSubmissionsPage />} />
            <Route path="/student/round2" element={<Round2Submission />} />
            <Route path="/student/round3" element={<Round3Info />} />
            <Route path="/student/schedule" element={<StudentSchedulePage />} />
            <Route path="/student/announcements" element={<StudentAnnouncementsPage />} />
            <Route path="/student/profile" element={<StudentProfilePage />} />
          </Route>

          {/* Admin Portal (With DashboardLayout) */}
          <Route
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/admin/overview" element={<AdminOverview />} />
            <Route path="/admin/students" element={<AdminStudents />} />
            <Route path="/admin/mentors" element={<Navigate to="/admin/teams" replace />} />
            <Route path="/admin/teams" element={<AdminTeams />} />
            <Route path="/admin/teams/:id" element={<AdminTeamDetails />} />
            <Route path="/admin/submissions" element={<AdminSubmissions />} />
            <Route path="/admin/round1" element={<Navigate to="/admin/submissions" replace />} />
            <Route path="/admin/rounds" element={<AdminRoundManagement />} />
            <Route path="/admin/results" element={<AdminEmailCenter />} />
            <Route path="/admin/contact-messages" element={<AdminContactMessages />} />
            <Route path="/admin/settings" element={<AdminSettings />} />
            <Route path="/admin/dashboard" element={<Navigate to="/admin/overview" replace />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ErrorBoundary>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
