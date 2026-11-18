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
import JoinByLinkPage from './pages/public/JoinByLinkPage';
import ResultsPage from './pages/public/ResultsPage';
import StudentDashboard from './pages/student/StudentDashboard';
import PaymentPage from './pages/student/PaymentPage';
import Round2Submission from './pages/student/Round2Submission';
import Round3Info from './pages/student/Round3Info';

import DashboardLayout from './layouts/DashboardLayout';
import AdminOverview from './pages/admin/AdminOverview';
import AdminStudents from './pages/admin/AdminStudents';
import AdminMentors from './pages/admin/AdminMentors';
import AdminTeams from './pages/admin/AdminTeams';
import AdminRound1 from './pages/admin/AdminRound1';
import AdminRoundManagement from './pages/admin/AdminRoundManagement';
import AdminEmailCenter from './pages/admin/AdminEmailCenter';
import AdminSettings from './pages/admin/AdminSettings';
import AdminContactMessages from './pages/admin/AdminContactMessages';

import MentorForcePasswordChange from './pages/mentor/MentorForcePasswordChange';
import MentorDashboard from './pages/mentor/MentorDashboard';
import MentorProfile from './pages/mentor/MentorProfile';
import MentorTeams from './pages/mentor/MentorTeams';
import MentorSubmissions from './pages/mentor/MentorSubmissions';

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
        <Routes>
          {/* Public Portal Views (wrapped in PublicLayout) */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/guidelines" element={<GuidelinesPage />} />
            <Route path="/faqs" element={<FaqPage />} />
            <Route path="/contact" element={<ContactPage />} />
          </Route>

          {/* Standalone Public Pages (Preserved) */}
          <Route path="/health" element={<HealthCheckPage />} />
          <Route path="/results" element={<ResultsPage />} />
          <Route path="/apply" element={<ApplyPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/join/:inviteCode" element={<JoinByLinkPage />} />

          {/* Student Protected Routes */}
          <Route path="/student/dashboard" element={<Navigate to="/dashboard" replace />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <StudentDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/payment"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <PaymentPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/round2"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <Round2Submission />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/round3"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <Round3Info />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/dashboard"
            element={<Navigate to="/dashboard" replace />}
          />

          {/* Mentor Force Password Change (No sidebar layout) */}
          <Route
            path="/mentor/force-change-password"
            element={
              <ProtectedRoute allowedRoles={['mentor']}>
                <MentorForcePasswordChange />
              </ProtectedRoute>
            }
          />

          {/* Mentor Portal (With DashboardLayout) */}
          <Route
            element={
              <ProtectedRoute allowedRoles={['mentor']}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/mentor/dashboard" element={<MentorDashboard />} />
            <Route path="/mentor/teams" element={<MentorTeams />} />
            <Route path="/mentor/submissions" element={<MentorSubmissions />} />
            <Route path="/mentor/profile" element={<MentorProfile />} />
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
            <Route path="/admin/mentors" element={<AdminMentors />} />
            <Route path="/admin/teams" element={<AdminTeams />} />
            <Route path="/admin/round1" element={<AdminRound1 />} />
            <Route path="/admin/rounds" element={<AdminRoundManagement />} />
            <Route path="/admin/results" element={<AdminEmailCenter />} />
            <Route path="/admin/contact-messages" element={<AdminContactMessages />} />
            <Route path="/admin/settings" element={<AdminSettings />} />
            <Route path="/admin/dashboard" element={<Navigate to="/admin/overview" replace />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
