/**
 * AdminMentors.jsx — Redirect component.
 * Mentor accounts have been decommissioned. Mentors are now managed directly with teams.
 */

import React from 'react';
import { Navigate } from 'react-router-dom';

export default function AdminMentors() {
  return <Navigate to="/admin/teams" replace />;
}
