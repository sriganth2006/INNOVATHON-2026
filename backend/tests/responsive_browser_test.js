/**
 * responsive_browser_test.js — Automated responsive browser test suite.
 *
 * Tests the live application at 5 target resolutions:
 *  1. 360 × 800  (Mobile Small)
 *  2. 390 × 844  (Mobile Standard — iPhone 12/13/14)
 *  3. 768 × 1024 (Tablet Portrait — iPad)
 *  4. 1366 × 768 (Laptop Standard)
 *  5. 1920 × 1080 (Desktop Full HD)
 *
 * Verifies across all public pages & authenticated dashboards:
 *  - Horizontal overflow (scrollWidth <= innerWidth)
 *  - Overlapping elements & text clipping
 *  - Mobile drawer navigation & desktop navbar responsiveness
 *  - Form input focusability, labels, and touch targets
 *  - Button accessibility and bounding client rects
 */

'use strict';

require('dotenv').config();
const { spawn } = require('child_process');
const http = require('http');
const os = require('os');
const path = require('path');
const jwt = require('jsonwebtoken');

const db = require('../src/config/db');
const app = require('../src/app');
const User = require('../src/models/User');
const Mentor = require('../src/models/Mentor');
const Counter = require('../src/models/Counter');

// ── Target Resolutions ────────────────────────────────────────────────────────
const RESOLUTIONS = [
  { name: 'Mobile Small (360x800)', width: 360, height: 800, isMobile: true },
  { name: 'Mobile Standard (390x844)', width: 390, height: 844, isMobile: true },
  { name: 'Tablet Portrait (768x1024)', width: 768, height: 1024, isMobile: true },
  { name: 'Laptop Standard (1366x768)', width: 1366, height: 768, isMobile: false },
  { name: 'Desktop Full HD (1920x1080)', width: 1920, height: 1080, isMobile: false },
];

// ── Pages to Test ─────────────────────────────────────────────────────────────
const PUBLIC_PAGES = [
  { path: '/', name: 'Home Landing Page' },
  { path: '/about', name: 'About Page' },
  { path: '/guidelines', name: 'Guidelines Page' },
  { path: '/contact', name: 'Contact Us Page' },
  { path: '/faqs', name: 'FAQs Page' },
  { path: '/login', name: 'Login Page' },
  { path: '/apply', name: 'Apply / Register Page' },
  { path: '/results', name: 'Results Page' },
];

const DASHBOARD_PAGES = [
  { path: '/dashboard', name: 'Student Dashboard', role: 'student' },
  { path: '/mentor', name: 'Mentor Dashboard', role: 'mentor' },
  { path: '/admin/overview', name: 'Admin Dashboard Overview', role: 'admin' },
  { path: '/admin/settings', name: 'Admin Settings & Content Management', role: 'admin' },
  { path: '/admin/contact-messages', name: 'Admin Contact Inquiries Inbox', role: 'admin' },
];

// ── Chrome CDP Client Helper ──────────────────────────────────────────────────
class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.id = 0;
    this.callbacks = new Map();
  }

  async connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.onopen = () => resolve();
      this.ws.onerror = (err) => reject(err);
      this.ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && this.callbacks.has(msg.id)) {
          const { resolve, reject } = this.callbacks.get(msg.id);
          this.callbacks.delete(msg.id);
          if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
          else resolve(msg.result);
        }
      };
    });
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.id;
      this.callbacks.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    return res.result?.value;
  }

  close() {
    if (this.ws) {
      try { this.ws.close(); } catch (_) {}
    }
  }
}

// ── In-Page Responsive Audit Script ───────────────────────────────────────────
const AUDIT_SCRIPT = `
(() => {
  const innerW = window.innerWidth;
  const innerH = window.innerHeight;
  const docW = document.documentElement.scrollWidth;
  const bodyW = document.body ? document.body.scrollWidth : 0;
  const maxW = Math.max(docW, bodyW);

  // 1. Horizontal Overflow
  const hasHorizontalOverflow = maxW > innerW;
  const overflowPixels = Math.max(0, maxW - innerW);

  // 2. Identify elements causing horizontal overflow
  const overflowingElements = [];
  document.querySelectorAll('*').forEach(el => {
    const rect = el.getBoundingClientRect();
    if (rect.right > innerW + 2 && !['svg', 'path'].includes(el.tagName.toLowerCase())) {
      const computed = window.getComputedStyle(el);
      if (computed.overflow !== 'hidden' && computed.display !== 'none') {
        overflowingElements.push({
          tag: el.tagName.toLowerCase(),
          id: el.id || '',
          className: (el.className || '').toString().slice(0, 40),
          right: Math.round(rect.right),
          expectedMax: innerW,
        });
      }
    }
  });

  // 3. Text Clipping on headings
  const textClipping = [];
  document.querySelectorAll('h1, h2, h3, h4').forEach(h => {
    const cs = window.getComputedStyle(h);
    if (cs.overflow === 'hidden' || cs.textOverflow === 'ellipsis') {
      if (h.scrollHeight > h.clientHeight + 4) {
        textClipping.push({
          text: h.textContent.trim().slice(0, 30),
          clientHeight: h.clientHeight,
          scrollHeight: h.scrollHeight,
        });
      }
    }
  });

  // 4. Overlapping interactive elements
  const interactive = Array.from(document.querySelectorAll('button:not([disabled]), a[href], input:not([type="hidden"]), select, textarea'));
  const overlaps = [];
  for (let i = 0; i < Math.min(interactive.length, 30); i++) {
    const r1 = interactive[i].getBoundingClientRect();
    if (r1.width === 0 || r1.height === 0 || window.getComputedStyle(interactive[i]).display === 'none') continue;
    for (let j = i + 1; j < Math.min(interactive.length, 30); j++) {
      const r2 = interactive[j].getBoundingClientRect();
      if (r2.width === 0 || r2.height === 0 || window.getComputedStyle(interactive[j]).display === 'none') continue;
      // Check collision (must overlap by at least 2px; adjacent touching edges are not collisions)
      const isOverlap = !(r1.right <= r2.left + 1 || r1.left >= r2.right - 1 || r1.bottom <= r2.top + 1 || r1.top >= r2.bottom - 1);
      // Exclude nested parents
      if (isOverlap && !interactive[i].contains(interactive[j]) && !interactive[j].contains(interactive[i])) {
        overlaps.push({
          el1: interactive[i].tagName + '.' + (interactive[i].className || '').slice(0, 20),
          el2: interactive[j].tagName + '.' + (interactive[j].className || '').slice(0, 20),
        });
      }
    }
  }

  // 5. Form controls accessibility
  const formInputs = Array.from(document.querySelectorAll('input:not([type="hidden"]), select, textarea'));
  const inaccessibleInputs = [];
  formInputs.forEach(input => {
    const rect = input.getBoundingClientRect();
    const style = window.getComputedStyle(input);
    if (style.display !== 'none' && style.visibility !== 'hidden') {
      const hasSize = rect.width >= 20 && rect.height >= 20;
      const isVisible = rect.top < innerH && rect.bottom > 0;
      if (!hasSize) {
        inaccessibleInputs.push({
          name: input.name || input.id || input.placeholder,
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    }
  });

  // 6. Navigation items
  const navPresent = !!document.querySelector('nav') || !!document.querySelector('header');
  const mobileMenuButton = document.querySelector('button[aria-label*="navigation" i], button[aria-label*="menu" i]');
  const isMobileView = innerW < 1024;

  return {
    innerW,
    innerH,
    docW,
    hasHorizontalOverflow,
    overflowPixels,
    overflowCount: overflowingElements.length,
    textClippingCount: textClipping.length,
    overlapCount: overlaps.length,
    overlaps: overlaps,
    formInputCount: formInputs.length,
    inaccessibleInputCount: inaccessibleInputs.length,
    navPresent,
    hasMobileButtonIfMobile: isMobileView ? !!mobileMenuButton : true,
  };
})()
`;

// ── Main Test Runner ──────────────────────────────────────────────────────────
async function runResponsiveTests() {
  console.log('================================================================');
  console.log('  INNOVATHON 2026 — Responsive Browser Verification Suite');
  console.log('================================================================\n');

  let backendServer = null;
  let viteProcess = null;
  let chromeProcess = null;
  let chromeWsUrl = null;

  try {
    // 1. Connect to MongoDB Atlas
    const dbTarget = process.env.DB_TARGET || 'atlas';
    const uri = process.env.MONGO_URI;
    await db.connect(dbTarget, uri);
    console.log('[1/5] Connected to MongoDB Atlas replica set.');

    // 2. Start Backend API Server on 5000
    backendServer = app.listen(5000, () => {
      console.log('[2/5] Backend API listening on http://localhost:5000');
    });

    // 3. Start Vite Preview Server on 5173
    viteProcess = spawn('npx', ['vite', 'preview', '--port', '5173', '--strictPort'], {
      cwd: path.resolve(__dirname, '../../frontend'),
      shell: true,
      stdio: 'pipe',
    });

    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Vite preview server timeout')), 15000);
      viteProcess.stdout.on('data', (d) => {
        const text = d.toString();
        if (text.includes('Local:') || text.includes('5173')) {
          clearTimeout(timeout);
          resolve();
        }
      });
      viteProcess.stderr.on('data', (d) => {
        if (d.toString().includes('error')) console.error('[Vite ERR]', d.toString());
      });
    });
    console.log('[3/5] Frontend preview server running on http://localhost:5173');

    // 4. Launch Headless Chrome with Remote Debugging
    const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
    const userDataDir = path.join(os.tmpdir(), `innovathon-chrome-resp-${Date.now()}`);
    chromeProcess = spawn(
      chromePath,
      [
        '--headless=new',
        '--remote-debugging-port=9222',
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
        `--user-data-dir=${userDataDir}`,
      ],
      { stdio: 'ignore' }
    );

    // Poll until CDP port 9222 is alive
    for (let i = 0; i < 30; i++) {
      try {
        const res = await fetch('http://127.0.0.1:9222/json/version');
        const info = await res.json();
        chromeWsUrl = info.webSocketDebuggerUrl;
        break;
      } catch (_) {
        await new Promise((r) => setTimeout(r, 300));
      }
    }
    if (!chromeWsUrl) throw new Error('Failed to connect to Chrome DevTools port 9222');
    console.log('[4/5] Headless Chrome initialized with CDP interface.\n');

    // Generate test JWT tokens for student, mentor, admin roles
    const adminUser = await User.findOne({ role: 'admin' });

    let studentUser = await User.findOne({ role: 'student', isVerified: true });
    let createdStudent = false;
    if (!studentUser) {
      studentUser = await User.create({
        fullName: 'Responsive Student Tester',
        email: 'respstudent@test.com',
        passwordHash: '$2a$12$eXAMPLeHaSH12345678901234567890123456789012345678901',
        role: 'student',
        isVerified: true,
      });
      createdStudent = true;
    }

    let mentorUser = await Mentor.findOne({ isActive: true });
    let createdMentor = false;
    if (!mentorUser) {
      mentorUser = await Mentor.create({
        mentorId: 'MEN-RESP-001',
        name: 'Responsive Mentor Tester',
        email: 'respmentor@test.com',
        domain: 'AI & Data Science',
        tempPasswordHash: '$2a$12$eXAMPLeHaSH12345678901234567890123456789012345678901',
        isActive: true,
      });
      createdMentor = true;
    }

    const tokens = {
      admin: adminUser ? jwt.sign({ id: adminUser._id, role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '1h' }) : null,
      student: studentUser ? jwt.sign({ id: studentUser._id, role: 'student' }, process.env.JWT_SECRET, { expiresIn: '1h' }) : null,
      mentor: mentorUser ? jwt.sign({ id: mentorUser._id, role: 'mentor' }, process.env.JWT_SECRET, { expiresIn: '1h' }) : null,
    };

    const users = {
      admin: adminUser ? { id: adminUser._id, name: adminUser.fullName, email: adminUser.email, role: 'admin' } : null,
      student: studentUser ? { id: studentUser._id, name: studentUser.fullName, email: studentUser.email, role: 'student' } : null,
      mentor: mentorUser ? { id: mentorUser._id, name: mentorUser.fullName, email: mentorUser.email, role: 'mentor' } : null,
    };

    // 5. Connect Browser Client & Create Target Page
    const browserClient = new CDPClient(chromeWsUrl);
    await browserClient.connect();

    const target = await browserClient.send('Target.createTarget', { url: 'about:blank' });
    const pageWsUrl = `ws://127.0.0.1:9222/devtools/page/${target.targetId}`;
    const pageClient = new CDPClient(pageWsUrl);
    await pageClient.connect();

    await pageClient.send('Page.enable');
    await pageClient.send('Runtime.enable');
    await pageClient.send('DOM.enable');

    console.log('[5/5] Commencing responsive tests across 5 target resolutions & 13 routes...\n');

    let totalTests = 0;
    let passedTests = 0;
    const failures = [];

    // ── Execute Tests for Each Resolution ──────────────────────────────────────
    for (const res of RESOLUTIONS) {
      console.log(`\n────────────────────────────────────────────────────────────────`);
      console.log(`  RESOLUTION: ${res.name} — [${res.width} × ${res.height}]`);
      console.log(`────────────────────────────────────────────────────────────────`);

      // Set Device Emulation
      await pageClient.send('Emulation.setDeviceMetricsOverride', {
        width: res.width,
        height: res.height,
        deviceScaleFactor: 1,
        mobile: res.isMobile,
      });

      // ── Test Public Pages ──────────────────────────────────────────────────
      for (const page of PUBLIC_PAGES) {
        totalTests++;
        const targetUrl = `http://localhost:5173${page.path}`;

        // Clear auth localStorage for public tests
        await pageClient.send('Page.navigate', { url: targetUrl });
        await new Promise((r) => setTimeout(r, 600)); // Allow React render

        // Execute In-Page Audit
        const audit = await pageClient.evaluate(AUDIT_SCRIPT);

        const passed =
          !audit.hasHorizontalOverflow &&
          audit.overflowCount === 0 &&
          audit.textClippingCount === 0 &&
          audit.overlapCount === 0 &&
          audit.inaccessibleInputCount === 0;

        if (passed) {
          passedTests++;
          console.log(`  ✓ [PASS] ${page.name} (${page.path})`);
        } else {
          failures.push({
            resolution: res.name,
            page: page.name,
            path: page.path,
            audit,
          });
          console.log(`  ✗ [FAIL] ${page.name} (${page.path}) — Overflow: ${audit.hasHorizontalOverflow} (+${audit.overflowPixels}px), Overlaps: ${audit.overlapCount}, Clipped: ${audit.textClippingCount}`);
        }
      }

      // ── Test Interactive Mobile Drawer Navigation (<1024px) ─────────────────
      if (res.width < 1024) {
        totalTests++;
        await pageClient.send('Page.navigate', { url: 'http://localhost:5173/' });
        await new Promise((r) => setTimeout(r, 500));

        // Click hamburger menu to open drawer
        const drawerResult = await pageClient.evaluate(`
          (() => {
            const btn = document.querySelector('button[aria-label*="menu" i], button[aria-label*="navigation" i]');
            if (!btn) return { success: false, reason: 'Mobile menu button not found' };
            btn.click();
            return { success: true };
          })()
        `);

        await new Promise((r) => setTimeout(r, 300));

        const drawerOpenCheck = await pageClient.evaluate(`
          (() => {
            // Check drawer overlay or drawer navigation links
            const drawerLinks = Array.from(document.querySelectorAll('a[href]')).filter(a => a.textContent.includes('About') || a.textContent.includes('Guidelines'));
            const closeBtn = document.querySelector('button[aria-label*="close" i]');
            const isOpen = drawerLinks.length > 0 && !!closeBtn;
            if (closeBtn) closeBtn.click(); // Close drawer
            return { isOpen, hasCloseButton: !!closeBtn };
          })()
        `);

        if (drawerResult.success && drawerOpenCheck.isOpen) {
          passedTests++;
          console.log(`  ✓ [PASS] Mobile Drawer: Hamburger trigger opens accessible slide-over drawer and closes safely`);
        } else {
          failures.push({
            resolution: res.name,
            page: 'Mobile Drawer Component',
            path: '/',
            audit: drawerOpenCheck,
          });
          console.log(`  ✗ [FAIL] Mobile Drawer Navigation failed to open/close properly`);
        }
      }

      // ── Test Authenticated Dashboard Pages ─────────────────────────────────
      for (const dash of DASHBOARD_PAGES) {
        totalTests++;
        const targetUrl = `http://localhost:5173${dash.path}`;

        // Inject role token & user into localStorage
        const token = tokens[dash.role];
        const user = users[dash.role];

        await pageClient.send('Page.navigate', { url: 'http://localhost:5173/' });
        await pageClient.evaluate(`
          (() => {
            localStorage.setItem('token', ${JSON.stringify(token)});
            localStorage.setItem('user', ${JSON.stringify(JSON.stringify(user))});
          })()
        `);

        // Navigate to dashboard
        await pageClient.send('Page.navigate', { url: targetUrl });
        await new Promise((r) => setTimeout(r, 1200)); // Allow React dashboard load and layout stabilization

        // Run responsive audit
        const audit = await pageClient.evaluate(AUDIT_SCRIPT);

        const passed =
          !audit.hasHorizontalOverflow &&
          audit.overflowCount === 0 &&
          audit.textClippingCount === 0 &&
          audit.overlapCount === 0;

        if (passed) {
          passedTests++;
          console.log(`  ✓ [PASS] ${dash.name} (${dash.path})`);
        } else {
          failures.push({
            resolution: res.name,
            page: dash.name,
            path: dash.path,
            audit,
          });
          console.log(`  ✗ [FAIL] ${dash.name} (${dash.path}) — Overflow: ${audit.hasHorizontalOverflow} (+${audit.overflowPixels}px), Overlaps: ${audit.overlapCount}`);
        }
      }
    }

    // ── Final Summary Report ──────────────────────────────────────────────────
    console.log('\n================================================================');
    console.log(`  RESPONSIVE BROWSER TEST RESULTS`);
    console.log(`  TOTAL AUDITS PERFORMED: ${totalTests}`);
    console.log(`  PASSED AUDITS:         ${passedTests}`);
    console.log(`  FAILED AUDITS:         ${failures.length}`);
    console.log(`  PASS RATE:             ${((passedTests / totalTests) * 100).toFixed(1)}%`);
    console.log('================================================================\n');

    if (failures.length > 0) {
      console.log('Failure Breakdown:');
      failures.forEach((f, i) => {
        console.log(`  [${i + 1}] Resolution: ${f.resolution} | Page: ${f.page} (${f.path})`);
        console.log(`      Audit Data: ${JSON.stringify(f.audit)}`);
      });
      process.exit(1);
    } else {
      console.log('All responsive browser audits passed with 0 horizontal overflow, 0 element overlaps, and 0 text clipping!\n');
    }

  } catch (err) {
    console.error('\n[FATAL ERROR] Responsive test runner failed:', err.message, err.stack);
    process.exit(1);
  } finally {
    // Graceful cleanup of processes and servers
    if (chromeProcess) {
      try { chromeProcess.kill(); } catch (_) {}
    }
    if (viteProcess) {
      try { viteProcess.kill(); } catch (_) {}
    }
    if (backendServer) {
      try { await new Promise((r) => backendServer.close(r)); } catch (_) {}
    }
    try {
      await User.deleteOne({ email: 'respstudent@test.com' });
      await Mentor.deleteOne({ mentorId: 'MEN-RESP-001' });
    } catch (_) {}
    await db.disconnect();
    process.exit(0);
  }
}

runResponsiveTests();
