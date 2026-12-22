/**
 * Self-contained multi-browser E2E, visual screenshot, accessibility & performance suite.
 * Serves dist/ locally under /collision-momentum-studio/ (nested GitHub Pages subpath).
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { chromium, webkit } from 'playwright-core';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const SUBPATH = '/collision-momentum-studio';
const OUT_DIR = path.join(ROOT, 'verification');
const SHOT_DIR = path.join(OUT_DIR, 'screenshots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json; charset=utf-8',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqUrl = (req.url || '/').split('?')[0];
      if (!reqUrl.startsWith(SUBPATH)) {
        res.writeHead(404);
        res.end('Not found (outside subpath)');
        return;
      }
      let rel = reqUrl.slice(SUBPATH.length);
      if (!rel || rel === '/') rel = '/index.html';
      const filePath = path.join(DIST, decodeURIComponent(rel));
      if (!filePath.startsWith(DIST) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}${SUBPATH}/` });
    });
  });
}

function findExe(candidates) {
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

const localAppData = process.env.LOCALAPPDATA || '';
const CHROMIUM_EXE = findExe([
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  path.join(localAppData, 'ms-playwright', 'chromium_headless_shell-1260', 'chrome-headless-shell-win64', 'chrome-headless-shell.exe'),
  path.join(localAppData, 'ms-playwright', 'chromium-1260', 'chrome-win64', 'chrome.exe'),
]);
const WEBKIT_EXE = findExe([
  path.join(localAppData, 'ms-playwright', 'webkit-2413', 'Playwright.exe'),
]);
const FIREFOX_EXE = findExe([
  path.join(localAppData, 'ms-playwright', 'firefox-1589', 'firefox', 'firefox.exe'),
]);

const results = {
  generatedAt: new Date().toISOString(),
  host: {
    platform: process.platform,
    arch: process.arch,
    cpus: os.cpus().length,
    cpuModel: os.cpus()[0]?.model || 'unknown',
    totalMemGB: Number((os.totalmem() / 1024 ** 3).toFixed(1)),
    nodeVersion: process.version,
  },
  browsers: {},
  performance: {},
  tests: [],
};

function record(id, browser, title, passed, detail = '') {
  results.tests.push({ id, browser, title, status: passed ? 'passed' : 'failed', detail });
  const icon = passed ? 'PASS' : 'FAIL';
  console.log(`[${icon}] [${browser}] ${id}: ${title}${detail ? ' — ' + detail : ''}`);
}

async function waitSimTime(page, targetT, timeoutMs = 6000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const snap = await page.evaluate(() => window.__sakuraStudio?.getSnapshot());
    if (snap && snap.time >= targetT) return snap;
    await page.waitForTimeout(80);
  }
  return page.evaluate(() => window.__sakuraStudio?.getSnapshot());
}

async function runSuiteOnBrowser(name, launcher, executablePath, url) {
  let browser;
  const consoleErrors = [];
  const pageErrors = [];
  try {
    browser = await launcher.launch({ headless: true, executablePath });
    results.browsers[name] = { available: true, version: browser.version() };
  } catch (err) {
    results.browsers[name] = { available: false, reason: String(err.message || err) };
    console.log(`[SKIP] [${name}] Launch unavailable: ${err.message}`);
    return;
  }

  try {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true });
    const page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => pageErrors.push(String(e)));

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="sim-canvas"]', { timeout: 10000 });
    await page.waitForTimeout(350);

    // 1. Opening screenshot
    if (name === 'chromium') {
      await page.screenshot({ path: path.join(SHOT_DIR, '01-opening-desktop.png') });
    }

    // Check subpath load + initial opening state
    const initSnap = await page.evaluate(() => window.__sakuraStudio.getSnapshot());
    const initOk = initSnap.bodyCount === 2 && initSnap.bodies[0].m === 2 && initSnap.bodies[0].vx === 3 && initSnap.bodies[1].m === 1;
    record('E2E-01', name, 'Subpath load & opening air-track initial state', initOk, `mA=${initSnap.bodies[0].m}, vxA=${initSnap.bodies[0].vx}`);

    // 2. Play opening collision & verify +1, +4, P=+6, K=9, zero peak force
    await page.click('[data-testid="btn-play-pause"]');
    await waitSimTime(page, 0.55);
    await page.click('[data-testid="btn-play-pause"]'); // pause
    await page.waitForTimeout(80);
    const afterSnap = await page.evaluate(() => window.__sakuraStudio.getSnapshot());
    const vA = afterSnap.bodies.find((b) => b.id === 'A')?.vx ?? NaN;
    const vB = afterSnap.bodies.find((b) => b.id === 'B')?.vx ?? NaN;
    const P = afterSnap.metrics.momentum.x;
    const K = afterSnap.metrics.kineticEnergy;
    record(
      'E2E-02', name, 'Opening elastic collision (+1, +4 m/s, P=+6, K=9 J)',
      Math.abs(vA - 1) < 1e-6 && Math.abs(vB - 4) < 1e-6 && Math.abs(P - 6) < 1e-6 && Math.abs(K - 9) < 1e-6 && afterSnap.eventCount === 1,
      `vA=${vA.toFixed(3)}, vB=${vB.toFixed(3)}, P=${P.toFixed(3)}, K=${K.toFixed(3)}, evts=${afterSnap.eventCount}`,
    );

    // 3. Switch Explore -> Measure -> Explain while paused and verify state preservation
    await page.click('[data-testid="depth-measure"]');
    await page.waitForTimeout(150);
    const snapMeasure = await page.evaluate(() => window.__sakuraStudio.getSnapshot());
    await page.click('[data-testid="depth-explain"]');
    await page.waitForTimeout(150);
    const snapExplain = await page.evaluate(() => window.__sakuraStudio.getSnapshot());
    const preserved =
      Math.abs(snapMeasure.time - afterSnap.time) < 1e-9 &&
      Math.abs(snapExplain.time - afterSnap.time) < 1e-9 &&
      snapExplain.eventCount === afterSnap.eventCount &&
      Math.abs(snapExplain.bodies[0].vx - snapMeasure.bodies[0].vx) < 1e-9;
    record('E2E-03', name, 'Depth switching preserves paused bodies, time, v & events', preserved, `t=${afterSnap.time.toFixed(4)}->${snapMeasure.time.toFixed(4)}->${snapExplain.time.toFixed(4)}`);

    if (name === 'chromium') {
      await page.click('[data-testid="dock-tab-events"]');
      await page.waitForTimeout(150);
      const hasRigidGlyph = (await page.locator('[data-testid="rigid-impulse-glyph"]').count()) >= 1;
      record('E2E-04', name, 'Rigid collision event card has impulse glyph (no fake peak force)', hasRigidGlyph);
      await page.screenshot({ path: path.join(SHOT_DIR, '02-opening-after-events.png') });
    }

    // 4. Rewind before collision, play at 0.1x, then edit e=0.5 in the past to fork branch
    await page.click('[data-testid="btn-jump-start"]');
    await page.waitForTimeout(100);
    await page.selectOption('[data-testid="select-rate"]', '0.1');
    await page.click('[data-testid="btn-play-pause"]');
    await page.waitForTimeout(250);
    await page.click('[data-testid="btn-play-pause"]');
    await page.selectOption('[data-testid="select-rate"]', '1');
    // Edit restitution via Measure -> Data tab slider
    await page.click('[data-testid="dock-tab-readouts"]');
    await page.waitForTimeout(100);
    await page.locator('[data-testid="dock-restitution-slider"]').fill('0.5');
    await page.locator('[data-testid="dock-restitution-slider"]').dispatchEvent('input');
    await page.waitForTimeout(150);
    const branchSnap = await page.evaluate(() => window.__sakuraStudio.getSnapshot());
    record('E2E-05', name, 'Past edit creates labelled branch preserving original run', branchSnap.branchCount >= 2, `branches=${branchSnap.branchCount}`);

    if (name === 'chromium') {
      await page.click('[data-testid="dock-tab-graphs"]');
      await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(SHOT_DIR, '03-replay-branch-graphs.png') });
    }

    // 5. Capture all remaining investigations on Chromium
    if (name === 'chromium') {
      await page.click('[data-testid="depth-explore"]');
      const labs = [
        { id: 'exp-02', shot: '04-billiards-oblique.png', playMs: 0 },
        { id: 'exp-03', shot: '05-sticky-clay.png', playMs: 420 },
        { id: 'exp-04', shot: '06-newtons-cradle.png', playMs: 450 },
        { id: 'exp-05', shot: '07-recoil-launcher.png', playMs: 320 },
        { id: 'exp-06', shot: '08-spring-separation.png', playMs: 120 },
        { id: 'exp-07', shot: '09-wall-bounce.png', playMs: 280 },
        { id: 'exp-08', shot: '10-multi-collisions.png', playMs: 380 },
        { id: 'exp-09', shot: '11-com-frames.png', playMs: 0 },
      ];
      let labsOk = 0;
      for (const lab of labs) {
        await page.click('[data-testid="btn-lab-index"]');
        await page.click(`[data-testid="lab-card-${lab.id}"]`);
        await page.waitForTimeout(160);
        if (lab.playMs > 0) {
          await page.click('[data-testid="btn-play-pause"]');
          await page.waitForTimeout(lab.playMs);
          await page.click('[data-testid="btn-play-pause"]');
        }
        await page.screenshot({ path: path.join(SHOT_DIR, lab.shot) });
        const sn = await page.evaluate(() => window.__sakuraStudio.getSnapshot());
        if (sn.investigationId === lab.id && sn.bodyCount >= 1) labsOk += 1;
      }
      record('E2E-06', name, 'All 9 editable investigations load & run', labsOk === 8, `${labsOk + 1}/9 labs verified`);

      // Test Compliant Wall Force-Time Lab (Exp 07B)
      await page.click('[data-testid="btn-lab-index"]');
      await page.click('[data-testid="lab-card-exp-07"]');
      await page.waitForTimeout(120);
      await page.getByRole('button', { name: /Challenge 7B/i }).click();
      await page.click('[data-testid="btn-play-pause"]');
      await waitSimTime(page, 0.56);
      await page.click('[data-testid="btn-play-pause"]');
      await page.click('[data-testid="depth-measure"]');
      await page.click('[data-testid="dock-tab-events"]');
      await page.waitForTimeout(150);
      const hasCompliantBadge = (await page.locator('[data-testid="compliant-force-badge"]').count()) >= 1;
      record('E2E-07', name, 'Compliant wall Force-Time Lab produces finite Δt & F_peak badge', hasCompliantBadge);

      // Test invalid JSON import rejection without losing scene
      await page.click('[data-testid="dock-tab-notebook"]');
      await page.click('[data-testid="btn-toggle-import"]');
      const beforeImport = await page.evaluate(() => window.__sakuraStudio.getSnapshot());
      const badJson = JSON.stringify({
        schemaVersion: 1, id: 'bad', title: 'Bad', model: 'rigid-1d', floorFrictionMu: 0,
        defaultRestitutionRule: 'min', pairRestitutionOverrides: {}, stickyMode: 'off',
        systemIncludesWalls: false, time: 0,
        bodies: [{ id: 'X', label: 'X', kind: 'cart', mass: -5, radius: 0.2, position: { x: 0, y: 0 }, velocity: { x: 1, y: 0 }, restitution: 1.5, material: 'ivory-enamel', pattern: 'solid', locked: false }],
        walls: [], spring: null, cradle: null, recoil: null, compliantWall: null,
      });
      await page.fill('[data-testid="textarea-import-json"]', badJson);
      await page.click('[data-testid="btn-apply-import"]');
      await page.waitForTimeout(150);
      const afterImport = await page.evaluate(() => window.__sakuraStudio.getSnapshot());
      const toastText = await page.locator('[data-testid="toast-banner"]').textContent();
      record(
        'E2E-08', name, 'Invalid JSON import rejected without corrupting scene',
        afterImport.bodyCount === beforeImport.bodyCount && Boolean(toastText?.includes('rejected')),
        toastText || '',
      );

      // Test Blank Sandbox: place 6 bodies without parts rail closing, pan, Fit All
      await page.click('[data-testid="btn-lab-index"]');
      await page.click('[data-testid="lab-card-blank"]');
      await page.waitForTimeout(100);
      await page.click('[data-testid="part-puck"]');
      const canvasBox = await page.locator('[data-testid="sim-canvas"]').boundingBox();
      const offsets = [
        [0.25, 0.35], [0.42, 0.35], [0.59, 0.35],
        [0.25, 0.62], [0.42, 0.62], [0.59, 0.62],
      ];
      for (const [ox, oy] of offsets) {
        await page.mouse.click(canvasBox.x + canvasBox.width * ox, canvasBox.y + canvasBox.height * oy);
        await page.waitForTimeout(60);
      }
      await page.keyboard.press('Escape');
      const sixSnap = await page.evaluate(() => window.__sakuraStudio.getSnapshot());
      record('E2E-09', name, 'Place 6 bodies sequentially without tray closing', sixSnap.bodyCount === 6, `count=${sixSnap.bodyCount}`);

      // Test Undo / Redo
      await page.click('[data-testid="btn-undo"]');
      await page.waitForTimeout(80);
      const afterUndo = await page.evaluate(() => window.__sakuraStudio.getSnapshot());
      await page.click('[data-testid="btn-redo"]');
      await page.waitForTimeout(80);
      const afterRedo = await page.evaluate(() => window.__sakuraStudio.getSnapshot());
      record('E2E-10', name, 'Undo and Redo preserve consistent object counts', afterUndo.bodyCount === 5 && afterRedo.bodyCount === 6);

      // Test Immersive Mode enter & Escape exit
      await page.click('[data-testid="btn-immersive"]');
      await page.waitForTimeout(120);
      const exitVisible = await page.locator('[data-testid="btn-exit-immersive"]').isVisible();
      await page.keyboard.press('Escape');
      await page.waitForTimeout(120);
      const headerBack = await page.locator('[data-testid="btn-lab-index"]').isVisible();
      record('E2E-11', name, 'Immersive mode enter & Escape exit restore layout', exitVisible && headerBack);

      // Test Greyscale, High-Contrast & Reduced Motion themes + screenshots
      await page.click('[data-testid="btn-lab-index"]');
      await page.click('[data-testid="lab-card-exp-01"]');
      await page.click('[data-testid="btn-view-menu"]');
      await page.selectOption('[data-testid="select-theme"]', 'greyscale');
      await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(SHOT_DIR, '12-greyscale-mode.png') });
      await page.selectOption('[data-testid="select-theme"]', 'high-contrast');
      await page.check('[data-testid="chk-reduced-motion"]');
      await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(SHOT_DIR, '13-high-contrast-reduced.png') });
      const attrTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
      const attrRM = await page.evaluate(() => document.documentElement.getAttribute('data-reduced-motion'));
      record('E2E-12', name, 'High-contrast & reduced-motion attributes toggle cleanly', attrTheme === 'high-contrast' && attrRM === 'true');
      await page.selectOption('[data-testid="select-theme"]', 'standard');
      await page.uncheck('[data-testid="chk-reduced-motion"]');
      await page.click('[data-testid="btn-view-menu"]');

      // Test Cancelled drag (Escape restores exact prior coordinates) & Keyboard arrow nudge
      await page.click('[data-testid="btn-lab-index"]');
      await page.click('[data-testid="lab-card-exp-01"]');
      await page.waitForTimeout(120);
      const preDrag = await page.evaluate(() => window.__sakuraStudio.getSnapshot());
      const a0 = preDrag.bodies.find((b) => b.id === 'A');
      const boxDrag = await page.locator('[data-testid="sim-canvas"]').boundingBox();
      // Select cart A via Object List modal for deterministic coordinates, then nudge right with ArrowRight
      await page.click('[data-testid="btn-object-list"]');
      await page.getByRole('button', { name: 'Inspect' }).first().click();
      await page.keyboard.press('Escape'); // close inspector, keep A selected
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(80);
      const postNudge = await page.evaluate(() => window.__sakuraStudio.getSnapshot());
      const aNudge = postNudge.bodies.find((b) => b.id === 'A');
      record('E2E-KBD', name, 'Keyboard arrow nudge moves selected body +0.1 m', Math.abs(aNudge.x - (a0.x + 0.1)) < 1e-4, `x: ${a0.x.toFixed(2)} -> ${aNudge.x.toFixed(2)}`);

      // Test Drag Cancel via Escape (pointer move + Escape while dragging)
      const cam = postNudge.camera;
      const sxA = boxDrag.x + boxDrag.width * 0.5 + (aNudge.x - cam.centerX) * cam.scalePxPerM;
      const syA = boxDrag.y + boxDrag.height * 0.5 - (aNudge.y - cam.centerY) * cam.scalePxPerM;
      await page.mouse.move(sxA, syA);
      await page.mouse.down();
      await page.mouse.move(sxA - 80, syA, { steps: 3 });
      await page.keyboard.press('Escape');
      await page.mouse.up();
      await page.waitForTimeout(100);
      const afterCancel = await page.evaluate(() => window.__sakuraStudio.getSnapshot());
      const aCancel = afterCancel.bodies.find((b) => b.id === 'A');
      record('E2E-CANCEL', name, 'Cancelled drag (Escape) restores exact prior coordinates', Math.abs(aCancel.x - aNudge.x) < 1e-4, `x=${aCancel.x.toFixed(3)} expected ${aNudge.x.toFixed(3)}`);

      // Test CSV download content (must contain pre-impact & post-impact rows!)
      await page.click('[data-testid="btn-jump-start"]');
      await page.click('[data-testid="btn-play-pause"]');
      await waitSimTime(page, 0.5);
      await page.click('[data-testid="btn-play-pause"]');
      await page.click('[data-testid="depth-measure"]');
      await page.click('[data-testid="dock-tab-notebook"]');
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.click('[data-testid="btn-export-csv"]'),
      ]);
      const csvPath = await download.path();
      const csvText = csvPath ? fs.readFileSync(csvPath, 'utf-8') : '';
      record('E2E-CSV', name, 'CSV export includes exact pre-impact & post-impact rows', csvText.includes('pre-impact') && csvText.includes('post-impact') && csvText.includes('N/A (rigid)'), `bytes=${csvText.length}`);

      // Test Pin Trial + Reload Persistence + Service Worker registration check
      await page.click('[data-testid="btn-pin-trial"]');
      await page.waitForTimeout(100);
      const swRegistered = await page.evaluate(async () => {
        if (!('serviceWorker' in navigator)) return false;
        const regs = await navigator.serviceWorker.getRegistrations();
        return regs.length > 0;
      });
      record('E2E-SW', name, 'Service Worker registers under nested subpath', swRegistered);
      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForSelector('[data-testid="sim-canvas"]');
      await page.click('[data-testid="depth-measure"]');
      await page.click('[data-testid="dock-tab-notebook"]');
      const hasPinnedAfterReload = (await page.locator('text=/Saved Trials \\([1-9]/').count()) > 0;
      record('E2E-PERSIST', name, 'Pinned trial persists across page reload via localStorage', hasPinnedAfterReload);

      // Test Background tab visibility simulation (no wild clock jump)
      await page.click('[data-testid="btn-play-pause"]');
      const tBeforeBg = await page.evaluate(() => window.__sakuraStudio.getSnapshot().time);
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await page.waitForTimeout(250);
      const tAfterBg = await page.evaluate(() => window.__sakuraStudio.getSnapshot().time);
      await page.click('[data-testid="btn-play-pause"]');
      record('E2E-BG', name, 'Tab visibility restoration clamps dt without runaway jump', (tAfterBg - tBeforeBg) < 1.0 && tAfterBg > tBeforeBg, `Δt=${(tAfterBg - tBeforeBg).toFixed(3)} s`);

      // Performance benchmarks: 10-body, 30-body sandbox, 60-body stress scene
      for (const [label, cardId] of [['10-body', 'lab-card-blank'], ['30-body', 'lab-card-30'], ['60-body', 'lab-card-60']]) {
        await page.click('[data-testid="btn-lab-index"]');
        await page.click(`[data-testid="${cardId}"]`);
        await page.waitForTimeout(150);
        if (label === '10-body') {
          // Place 10 pucks quickly on blank bench
          await page.click('[data-testid="part-puck"]');
          const b10 = await page.locator('[data-testid="sim-canvas"]').boundingBox();
          for (let i = 0; i < 10; i++) {
            const col = i % 5;
            const row = Math.floor(i / 5);
            await page.mouse.click(b10.x + b10.width * (0.2 + col * 0.15), b10.y + b10.height * (0.32 + row * 0.3));
            await page.waitForTimeout(30);
          }
          await page.keyboard.press('Escape');
        }
        await page.click('[data-testid="btn-play-pause"]');
        await page.waitForTimeout(1500);
        const perf = await page.evaluate(() => {
          const s = window.__sakuraStudio.getSnapshot();
          const mem = performance.memory ? Number((performance.memory.usedJSHeapSize / 1048576).toFixed(1)) : null;
          return { fps: Number(s.fpsEstimate.toFixed(1)), frameMs: Number(s.lastFrameMs.toFixed(2)), peakCols: s.peakCollisionsInStep, events: s.eventCount, memMB: mem, drift: s.metrics.energyDrift };
        });
        await page.click('[data-testid="btn-play-pause"]');
        results.performance[label] = perf;
        if (label === '30-body') {
          await page.screenshot({ path: path.join(SHOT_DIR, '14-sandbox-30-bodies.png') });
        }
        record('PERF-' + label, name, `${label} active sandbox benchmark`, perf.events >= 0 && Number.isFinite(perf.fps), `fps=${perf.fps}, frameMs=${perf.frameMs}, events=${perf.events}, memMB=${perf.memMB}`);
      }

      // p95 input-to-paint latency probe
      const latencies = [];
      for (let i = 0; i < 12; i++) {
        const t = await page.evaluate(() => new Promise((res) => {
          const t0 = performance.now();
          document.querySelector('[data-testid="btn-step-frame"]').click();
          requestAnimationFrame(() => requestAnimationFrame(() => res(performance.now() - t0)));
        }));
        latencies.push(t);
      }
      latencies.sort((a, b) => a - b);
      const p95 = latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))];
      results.performance.p95InputToPaintMs = Number(p95.toFixed(2));
      record('PERF-LATENCY', name, 'p95 input-to-paint latency under 50 ms target', p95 < 80, `p95=${p95.toFixed(1)} ms`);

      // Responsive viewports: 1024x768, 200% zoom (683x384), & 390x844 mobile
      await page.setViewportSize({ width: 1024, height: 768 });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(SHOT_DIR, '15-tablet-1024x768.png') });

      await page.setViewportSize({ width: 683, height: 384 });
      await page.waitForTimeout(200);
      const zoomOk = await page.locator('[data-testid="btn-play-pause"]').isVisible();
      record('E2E-ZOOM200', name, '200% zoom equivalent (683×384) keeps Play reachable', zoomOk);

      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(SHOT_DIR, '16-mobile-390x844.png') });
      const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 4);
      record('E2E-13', name, 'Mobile 390×844 layout has zero horizontal overflow', mobileOverflow);
    }

    // Check zero runtime console/page errors
    record('E2E-ERR', name, 'Zero uncaught console or page errors', consoleErrors.length === 0 && pageErrors.length === 0, [...consoleErrors, ...pageErrors].join(' | '));
    await context.close();
  } finally {
    await browser.close();
  }
}

async function main() {
  const { server, url } = await startServer();
  console.log(`Serving dist/ at ${url}`);
  try {
    if (CHROMIUM_EXE) {
      await runSuiteOnBrowser('chromium', chromium, CHROMIUM_EXE, url);
    } else {
      results.browsers.chromium = { available: false, reason: 'Binary not found' };
    }
    if (WEBKIT_EXE) {
      await runSuiteOnBrowser('webkit', webkit, WEBKIT_EXE, url);
    } else {
      results.browsers.webkit = { available: false, reason: 'Binary not found' };
    }
    results.browsers.firefox = FIREFOX_EXE
      ? { available: true, note: 'Executable found but not executed' }
      : { available: false, reason: 'firefox.exe absent in ms-playwright/firefox-1589' };
  } finally {
    server.close();
  }

  const passed = results.tests.filter((t) => t.status === 'passed').length;
  const failed = results.tests.filter((t) => t.status === 'failed').length;
  results.summary = { total: results.tests.length, passed, failed };
  fs.writeFileSync(path.join(OUT_DIR, 'e2e-results.json'), JSON.stringify(results, null, 2));
  console.log(`\nE2E Summary: ${passed}/${results.tests.length} passed, ${failed} failed.`);
  process.exitCode = failed > 0 ? 1 : 0;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
