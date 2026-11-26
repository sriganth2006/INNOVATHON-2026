/**
 * PageTransition.jsx — Smooth page entrance transition using key={location.pathname}.
 * Eliminates state-caching and timer race conditions so pages render immediately on navigation.
 * Respects prefers-reduced-motion.
 */

import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

export default function PageTransition({ children }) {
  const location = useLocation();

  useEffect(() => {
    // Scroll to top on route change
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [location.pathname]);

  return (
    <div key={location.pathname} className="w-full animate-fadeIn">
      {children}
    </div>
  );
}
