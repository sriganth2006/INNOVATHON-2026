/**
 * homeMotionVariants.js — Framer Motion animation configurations and hook.
 * EXCLUSIVELY used on the public Home page of INNOVATHON 2026.
 * All animations respect prefers-reduced-motion and use hardware-accelerated
 * transforms (opacity, translateY, scale) to prevent layout shifts.
 */

import { useEffect } from 'react';
import Lenis from 'lenis';

/**
 * Hook to initialize Lenis smooth scrolling exclusively for the HomePage.
 * Safely destroyed on unmount when navigating to any other route (Dashboard, Admin, Login, etc.).
 */
export function useHomeSmoothScroll() {
  useEffect(() => {
    // Check user preference for reduced motion
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) return;

    let lenis = null;
    let rafId = null;

    try {
      lenis = new Lenis({
        duration: 1.2,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: 'vertical',
        smoothWheel: true,
        wheelMultiplier: 1.0,
        touchMultiplier: 1.5,
      });

      function raf(time) {
        if (lenis) {
          lenis.raf(time);
          rafId = requestAnimationFrame(raf);
        }
      }
      rafId = requestAnimationFrame(raf);

      // Handle in-page anchor links (e.g., href="#domains") smoothly
      const handleAnchorClick = (e) => {
        const anchor = e.target.closest('a[href^="#"]');
        if (anchor) {
          const targetId = anchor.getAttribute('href');
          if (targetId && targetId !== '#') {
            const targetElement = document.querySelector(targetId);
            if (targetElement && lenis) {
              e.preventDefault();
              lenis.scrollTo(targetElement, { offset: -70 });
            }
          }
        }
      };

      document.addEventListener('click', handleAnchorClick);

      return () => {
        if (rafId) cancelAnimationFrame(rafId);
        document.removeEventListener('click', handleAnchorClick);
        if (lenis) {
          lenis.destroy();
          lenis = null;
        }
      };
    } catch (err) {
      console.warn('[Lenis] Smooth scroll initialization skipped:', err);
    }
  }, []);
}

/**
 * Standard Viewport trigger config for Home page sections
 */
export const homeViewportConfig = {
  once: true,
  margin: '-60px 0px',
};

/**
 * Stagger container variant
 */
export const staggerContainer = (staggerChildren = 0.1, delayChildren = 0) => ({
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren,
      delayChildren,
    },
  },
});

/**
 * Fade up entrance variant
 */
export const fadeUpVariant = {
  hidden: { opacity: 0, y: 26 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.65,
      ease: [0.22, 1, 0.36, 1], // Smooth cubic bezier easing
    },
  },
};

/**
 * Fade in scale variant
 */
export const scaleInVariant = {
  hidden: { opacity: 0, scale: 0.94, y: 16 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1],
    },
  },
};

/**
 * Button hover & tap interaction variants
 */
export const buttonMotionProps = {
  whileHover: { scale: 1.03, y: -2, transition: { duration: 0.2, ease: 'easeOut' } },
  whileTap: { scale: 0.97, y: 0 },
};

/**
 * Secondary button hover & tap interaction variants
 */
export const secondaryButtonMotionProps = {
  whileHover: { scale: 1.02, y: -1, transition: { duration: 0.2, ease: 'easeOut' } },
  whileTap: { scale: 0.98, y: 0 },
};

/**
 * Homepage Card hover animation
 */
export const homeCardMotionProps = {
  whileHover: {
    y: -6,
    scale: 1.015,
    transition: { duration: 0.25, ease: 'easeOut' },
  },
  whileTap: { scale: 0.99 },
};
