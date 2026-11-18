/**
 * ProtectedRoute.jsx — Route guard enforcing authentication and allowed roles.
 */

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-400"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Mentor mandatory first-login password change gate
  if (user?.role === 'mentor') {
    const isChangePasswordPage = location.pathname === '/mentor/force-change-password';
    if (user.mustChangePassword && !isChangePasswordPage) {
      return <Navigate to="/mentor/force-change-password" replace />;
    }
    if (!user.mustChangePassword && isChangePasswordPage) {
      return <Navigate to="/mentor/dashboard" replace />;
    }
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    if (user.role === 'admin') {
      return <Navigate to="/admin/overview" replace />;
    }
    if (user.role === 'mentor') {
      return <Navigate to="/mentor/dashboard" replace />;
    }
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
