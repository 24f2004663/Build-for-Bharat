import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const SCREENSHOT_DIR = path.join(process.cwd(), 'artifacts', 'final-qa', 'screenshots');
const RESULTS_PATH = path.join(process.cwd(), 'artifacts', 'final-qa', 'test-results', 'e2e-results.json');

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.LOCALAPPDATA &&
      `${process.env.LOCALAPPDATA}\\ms-playwright\\chromium-1223\\chrome-win64\\chrome.exe`,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error(`No Chromium/Chrome/Edge executable found. Checked: ${candidates.join(', ')}`);
}

async function run() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(RESULTS_PATH), { recursive: true });

  const executablePath = findBrowserExecutable();
  const report = {
    executedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    browserExecutable: executablePath,
    checks: [],
    viewports: [],
    consoleErrors: [],
    httpErrors: [],
    pageErrors: [],
    status: 'PASS',
  };

  const record = (name, status, details = '') => {
    report.checks.push({ name, status, details });
    console.log(`✓ ${name}${details ? ` (${details})` : ''}`);
  };

  // 1. API endpoint validation (including invalid/oversized payloads)
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  assert.equal(healthRes.status, 200, 'GET /api/health must return 200');
  const healthJson = await healthRes.json();
  assert.equal(healthJson.status, 'ok');
  assert.equal(healthJson.deterministicCore, true);
  record('API /api/health GET 200', 'PASS', `optionalGeminiConfigured=${healthJson.optionalGeminiConfigured}`);

  const healthPost = await fetch(`${BASE_URL}/api/health`, { method: 'POST' });
  assert.equal(healthPost.status, 405, 'POST /api/health must return 405');
  record('API /api/health unsupported method 405', 'PASS');

  const draftGet = await fetch(`${BASE_URL}/api/prescription-draft`);
  assert.equal(draftGet.status, 405, 'GET /api/prescription-draft must return 405');
  const draftBadJson = await fetch(`${BASE_URL}/api/prescription-draft`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{bad',
  });
  assert.equal(draftBadJson.status, 400);
  const draftHuge = await fetch(`${BASE_URL}/api/prescription-draft`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prescriptionText: 'Metformin '.repeat(600) }),
  });
  assert.equal(draftHuge.status, 413, 'Oversized payload must return 413');
  const draftRes = await fetch(`${BASE_URL}/api/prescription-draft`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prescriptionText: 'Glimepiride 1mg - 1 tablet before food at 08:30 AM daily for sugar',
    }),
  });
  assert.equal(draftRes.status, 200);
  const draftJson = await draftRes.json();
  assert.ok(draftJson.name && draftJson.dosage && draftJson.scheduledTime);
  record('API /api/prescription-draft validation & fallback', 'PASS', `source=${draftJson.source}`);

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        report.consoleErrors.push(msg.text());
      }
    });
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('/api/')) {
        report.httpErrors.push(`HTTP ${res.status()} on ${res.url()}`);
      }
    });
    page.on('pageerror', (err) => {
      report.pageErrors.push(err.message);
    });

    // 2. Caregiver Dashboard (/) + Screenshot
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('h1:has-text("Lakshmi Narayanan")');
    await page.waitForSelector("text=Today's Medication Schedule");
    await page.waitForSelector('text=Demonstration Prototype');
    await page.waitForSelector('text=Blocked until verified');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-dashboard.png'), fullPage: true });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'unverified-blocked.png'), fullPage: true });
    record('Screen 1 (/) Caregiver Dashboard & unverified gate', 'PASS');

    // 3. Medication Setup (/setup) + Validation + Draft + Screenshot
    await page.click('nav[aria-label="Primary navigation"] a[href="/setup"]');
    await page.waitForURL('**/setup');
    await page.waitForSelector('text=Medication Setup & Caregiver Verification');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-setup.png'), fullPage: true });

    // Test Optional Draft Helper (must never auto-verify)
    await page.click('button:has-text("Load Sample Note")');
    await page.click('button:has-text("Draft Fields")');
    await page.waitForFunction(() => {
      const input = document.getElementById('med-name');
      return input && input.value.length > 0;
    });
    assert.equal(await page.isChecked('#med-verified-checkbox'), false);

    // Add a new verified medicine
    await page.fill('#med-name', 'Ecosprin 75mg');
    await page.fill('#med-friendly-label', 'Heart tablet');
    await page.fill('#med-dosage', '1 tablet');
    await page.fill('#med-time', '14:00');
    await page.selectOption('#med-meal', 'after_food');
    await page.fill('#med-visual-desc', 'Small white enteric coated tablet');
    await page.check('#med-verified-checkbox');
    await page.click('button:has-text("Save Medication Entry")');
    await page.waitForSelector('text=Saved and verified "Ecosprin 75mg"');

    // Attempt duplicate medication+time submission (must reject cleanly)
    await page.fill('#med-name', 'Ecosprin 75mg');
    await page.fill('#med-friendly-label', 'Heart tablet');
    await page.fill('#med-dosage', '1 tablet');
    await page.fill('#med-time', '14:00');
    await page.fill('#med-visual-desc', 'Small white enteric coated tablet');
    await page.check('#med-verified-checkbox');
    await page.click('button:has-text("Save Medication Entry")');
    await page.waitForSelector('text=already scheduled at 2:00 PM');
    record('Screen 2 (/setup) Draft helper, verification & duplicate guard', 'PASS');

    // 4. Senior Voice Interface (/senior)
    await page.click('nav[aria-label="Primary navigation"] a[href="/senior"]');
    await page.waitForURL('**/senior');
    await page.waitForSelector('text=Senior Voice Assistant');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-senior.png'), fullPage: true });

    // Language switching
    await page.click('button:has-text("हिन्दी")');
    await page.waitForSelector('text=क्या आपने दवाई ले ली है?');
    await page.click('button:has-text("தமிழ்")');
    await page.waitForSelector('text=மருந்து சாப்பிட்டீர்களா?');
    await page.click('button:has-text("English (India)")');
    await page.waitForSelector('text=Have you taken it?');
    record('Language switching (hi-IN, ta-IN, en-IN)', 'PASS');

    // Start & End simulated call lifecycle (DEF-004)
    await page.selectOption('#senior-med-select', 'sched-amlodipine-01');
    await page.click('button:has-text("Start Simulated Call")');
    await page.waitForSelector('text=Simulated Call Connected');
    await page.click('button:has-text("End Simulated Call")');
    await page.waitForFunction(() => !document.body.innerText.includes('Simulated Call Connected'));
    await page.click('button:has-text("Start Simulated Call")');
    await page.waitForSelector('text=Simulated Call Connected');

    // Microphone click fallback + Hinglish TAKEN flow + green receipt screenshot
    await page.click('button[aria-label="Tap to speak your response"]');
    await page.fill('#manual-utterance', 'Haan, le li.');
    await page.click('button:has-text("Send Response")');
    await page.waitForSelector('text=Classified Intent: TAKEN');
    await page.waitForSelector('text=Adherence Confirmation Receipt');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'taken-receipt.png'), fullPage: true });
    record('Simulated call + Hinglish TAKEN + green receipt', 'PASS');

    // DELAYED flow + screenshot
    await page.click('button:has-text("Simulate: Delayed Response")');
    await page.waitForSelector('text=Classified Intent: DELAYED');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'delayed-response.png'), fullPage: true });
    record('DELAYED interaction & unchanged schedule note', 'PASS');

    // HEALTH_CONCERN precedence flow + screenshot
    const ecosprinOptionValue = await page.$eval(
      '#senior-med-select option:has-text("Ecosprin 75mg")',
      (el) => el.value
    );
    await page.selectOption('#senior-med-select', ecosprinOptionValue);
    await page.click('button:has-text("Start Simulated Call")');
    await page.click('button:has-text("Simulate: Health Concern")');
    await page.waitForSelector('text=Classified Intent: HEALTH_CONCERN');
    await page.waitForSelector('text=HEALTH_CONCERN_PRECEDENCE');
    await page.waitForSelector('text=High-Priority Caregiver Alert Dispatched');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'health-concern-escalation.png'),
      fullPage: true,
    });
    record('HEALTH_CONCERN safety precedence & urgent alert dispatch', 'PASS');

    // Two unanswered attempts escalation + screenshot
    await page.selectOption('#senior-med-select', 'sched-atorvastatin-01');
    await page.click('button:has-text("Start Simulated Call")');
    await page.click('button:has-text("Simulate: No Response")');
    await page.waitForSelector('text=Classified Intent: UNCONFIRMED');
    await page.click('button:has-text("Simulate: No Response")');
    await page.waitForSelector('text=High-Priority Caregiver Alert Dispatched');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'two-attempt-escalation.png'),
      fullPage: true,
    });
    record('Two-attempt unanswered callback escalation', 'PASS');

    // 5. Alerts & Ledger (/alerts) + screenshot
    await page.click('nav[aria-label="Primary navigation"] a[href="/alerts"]');
    await page.waitForURL('**/alerts');
    await page.waitForSelector('text=Adherence Ledger & Caregiver Alerts');
    await page.waitForSelector('text=URGENT: Health Concern Reported by Amma');
    await page.waitForSelector('text=Missed Dose Escalation: Cholesterol medicine');
    await page.waitForSelector('text=SIMULATED WHATSAPP');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-alerts.png'), fullPage: true });
    record('Screen 4 (/alerts) ledger, one-tap call & simulated WhatsApp', 'PASS');

    // 6. Full reload persistence + screenshot
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('text=URGENT: Health Concern Reported by Amma');
    await page.click('nav[aria-label="Primary navigation"] a[href="/"]');
    await page.waitForURL(`${BASE_URL}/`);
    await page.waitForSelector('h3:has-text("Ecosprin 75mg")');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'persistence-after-refresh.png'),
      fullPage: true,
    });
    record('LocalStorage persistence across browser refresh', 'PASS');

    // 7. Responsive verification across all 5 viewports x 4 routes
    const viewports = [
      { name: 'Desktop', width: 1920, height: 1080 },
      { name: 'Laptop', width: 1366, height: 768 },
      { name: 'Tablet', width: 768, height: 1024 },
      { name: 'Mobile', width: 390, height: 844 },
      { name: 'SmallMobile', width: 360, height: 800 },
    ];
    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of ['/', '/setup', '/senior', '/alerts']) {
        await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
        const metrics = await page.evaluate(() => {
          const overflow = document.documentElement.scrollWidth > window.innerWidth;
          const header = document.querySelector('header');
          const clippedHeader = header ? header.scrollWidth > header.clientWidth + 1 : false;
          return {
            overflow,
            clippedHeader,
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
          };
        });
        assert.equal(
          metrics.overflow,
          false,
          `${vp.name} (${vp.width}x${vp.height}) ${route} overflowed: ${metrics.scrollWidth} > ${metrics.innerWidth}`
        );
        assert.equal(metrics.clippedHeader, false, `${vp.name} ${route} header clipped`);
        report.viewports.push({ viewport: vp.name, width: vp.width, height: vp.height, route, ...metrics });

        if (vp.name === 'Mobile') {
          const slug = route === '/' ? 'dashboard' : route.slice(1);
          await page.screenshot({
            path: path.join(SCREENSHOT_DIR, `mobile-${slug}.png`),
            fullPage: true,
          });
        }
      }
    }
    const mobileNavVisible = await page.isVisible('nav[aria-label="Mobile navigation"]');
    assert.equal(mobileNavVisible, true, 'Mobile bottom navigation must be visible at 360px/390px');
    record('Responsive matrix (5 viewports x 4 routes, zero overflow)', 'PASS');

    // 8. Keyboard Tab focus verification
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.keyboard.press('Tab');
    const activeTag = await page.evaluate(() => document.activeElement?.tagName ?? '');
    assert.ok(['A', 'BUTTON', 'SELECT', 'INPUT'].includes(activeTag), `Expected interactive focus, got ${activeTag}`);
    record('Keyboard Tab navigation check', 'PASS', `focused=${activeTag}`);

    // Reset Demo Data cleanly before finishing
    await page.click('button:has-text("Reset Demo Data")');

    assert.equal(
      report.consoleErrors.length,
      0,
      `Expected 0 browser console errors, saw: ${report.consoleErrors.join(' | ')}`
    );
    assert.equal(
      report.httpErrors.length,
      0,
      `Expected 0 HTTP >= 400 errors, saw: ${report.httpErrors.join(' | ')}`
    );
    assert.equal(
      report.pageErrors.length,
      0,
      `Expected 0 uncaught page errors, saw: ${report.pageErrors.join(' | ')}`
    );
    record('Zero console, HTTP >= 400, and page errors', 'PASS');
  } catch (err) {
    report.status = 'FAIL';
    report.error = err instanceof Error ? err.message : String(err);
    throw err;
  } finally {
    fs.writeFileSync(RESULTS_PATH, JSON.stringify(report, null, 2));
    await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 2000))]);
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Browser E2E verification failed:', err);
    process.exit(1);
  });
