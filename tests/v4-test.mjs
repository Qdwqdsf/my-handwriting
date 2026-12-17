import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const SCRATCH_DIR = '/home/hatch/.gemini/antigravity-cli/brain/d02480ca-caa1-4a63-a45f-999e36507045/scratch';

function resolvePlaywright() {
  const candidates = [
    'playwright-core',
    'playwright',
    '/opt/hatch/skills/spaces/ts-runtime/dist/node_modules/playwright-core/index.js',
    '/opt/muse/assets/spaces/ts-runtime/dist/node_modules/playwright-core/index.js'
  ];
  for (const id of candidates) {
    try {
      return require(id);
    } catch (_) {
      // try next
    }
  }
  throw new Error('Could not resolve playwright-core or playwright');
}

function resolveChromeExecutable() {
  const candidates = [
    '/home/hatch/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome',
    '/opt/meta-chromium/chrome'
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      const safeRel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
      const fullPath = path.resolve(rootDir, safeRel);
      if (!fullPath.startsWith(rootDir)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      fs.readFile(fullPath, (err, data) => {
        if (err) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const ext = path.extname(fullPath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function makeSlantedGlyphs(slantDeg, pressure) {
  const tan = Math.tan((slantDeg * Math.PI) / 180);
  const shear = (x, y) => Math.max(0.05, Math.min(0.95, x + (0.78 - y) * tan));
  const pt = (x, y) => ({ x: shear(x, y), y, p: pressure });
  return {
    A: [
      [pt(0.26, 0.78), pt(0.45, 0.22)],
      [pt(0.45, 0.22), pt(0.64, 0.78)],
      [pt(0.34, 0.54), pt(0.56, 0.54)]
    ],
    H: [
      [pt(0.30, 0.22), pt(0.30, 0.78)],
      [pt(0.62, 0.22), pt(0.62, 0.78)],
      [pt(0.30, 0.50), pt(0.62, 0.50)]
    ],
    E: [
      [pt(0.30, 0.22), pt(0.30, 0.78)],
      [pt(0.30, 0.22), pt(0.60, 0.22)],
      [pt(0.30, 0.50), pt(0.55, 0.50)],
      [pt(0.30, 0.78), pt(0.61, 0.78)]
    ],
    l: [
      [pt(0.46, 0.22), pt(0.46, 0.78), pt(0.52, 0.76)]
    ],
    o: [
      [
        pt(0.48, 0.44),
        pt(0.35, 0.50),
        pt(0.34, 0.68),
        pt(0.48, 0.78),
        pt(0.62, 0.68),
        pt(0.61, 0.50),
        pt(0.48, 0.44)
      ]
    ]
  };
}

function buildStatePayload({ slantDeg, penWidth, pressure, inferStyle = true, paperStyle = 'lined', showMargin = true }) {
  const raw = makeSlantedGlyphs(slantDeg, pressure);
  const glyphs = {};
  for (const [ch, strokes] of Object.entries(raw)) {
    glyphs[ch] = { strokes, penWidth, updatedAt: 1700000000000 };
  }
  return {
    glyphs,
    customChars: [],
    settings: {
      penWidth,
      fontSize: 28,
      lineHeight: 1.85,
      inkColor: '#1B498A',
      paperStyle,
      showMargin,
      penOnly: false,
      penDetected: false,
      inferStyle
    }
  };
}

async function analyzeCanvasInk(page, mode = 'blue') {
  return page.evaluate((inkMode) => {
    const canvas = document.getElementById('notes-canvas');
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    const img = ctx.getImageData(0, 0, width, height);
    const data = img.data;
    const dpr = width / 820;

    const isInk = (idx) => {
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];
      if (a < 180) return false;
      if (inkMode === 'blue') {
        return b - r > 45 && r < 140;
      }
      // non-paper ink (any dark/colored pixel away from #FFFDF7 / #F6EFE2)
      return r < 225 || g < 220 || b < 215;
    };

    let inkCount = 0;
    let minX = width;
    let maxX = -1;
    let minY = height;
    let maxY = -1;
    const colCounts = new Int32Array(width);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        if (isInk(idx)) {
          inkCount++;
          colCounts[x]++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    // Segment horizontal glyph clusters (gap >= 4px)
    const clusters = [];
    let inCluster = false;
    let cStart = 0;
    let gap = 0;
    for (let x = 0; x < width; x++) {
      if (colCounts[x] > 0) {
        if (!inCluster) {
          inCluster = true;
          cStart = x;
        }
        gap = 0;
      } else if (inCluster) {
        gap++;
        if (gap >= 4) {
          clusters.push({ x0: cStart, x1: x - gap });
          inCluster = false;
        }
      }
    }
    if (inCluster) clusters.push({ x0: cStart, x1: width - 1 });

    // Compute per-cluster tight bbox + slant (top 30% vs bottom 30% centroid x)
    const clusterStats = clusters.map((cl) => {
      let cMinY = height;
      let cMaxY = -1;
      let cMinX = cl.x1;
      let cMaxX = cl.x0;
      let cCount = 0;
      for (let y = 0; y < height; y++) {
        for (let x = cl.x0; x <= cl.x1; x++) {
          if (isInk((y * width + x) * 4)) {
            cCount++;
            if (y < cMinY) cMinY = y;
            if (y > cMaxY) cMaxY = y;
            if (x < cMinX) cMinX = x;
            if (x > cMaxX) cMaxX = x;
          }
        }
      }
      const ch = cMaxY - cMinY + 1;
      const topEnd = cMinY + Math.max(1, Math.floor(ch * 0.3));
      const botStart = cMaxY - Math.max(1, Math.floor(ch * 0.3)) + 1;
      let topSumX = 0, topSumY = 0, topN = 0;
      let botSumX = 0, botSumY = 0, botN = 0;
      for (let y = cMinY; y <= cMaxY; y++) {
        for (let x = cMinX; x <= cMaxX; x++) {
          if (!isInk((y * width + x) * 4)) continue;
          if (y <= topEnd) {
            topSumX += x;
            topSumY += y;
            topN++;
          }
          if (y >= botStart) {
            botSumX += x;
            botSumY += y;
            botN++;
          }
        }
      }
      let slantDeg = 0;
      if (topN > 0 && botN > 0) {
        const topX = topSumX / topN;
        const topY = topSumY / topN;
        const botX = botSumX / botN;
        const botY = botSumY / botN;
        if (botY - topY > 2) {
          slantDeg = Math.atan2(topX - botX, botY - topY) * (180 / Math.PI);
        }
      }
      return {
        minX: cMinX,
        maxX: cMaxX,
        minY: cMinY,
        maxY: cMaxY,
        widthPx: cMaxX - cMinX + 1,
        heightPx: ch,
        inkPixels: cCount,
        slantDeg
      };
    });

    // Compare first two clusters pixel-by-pixel if available
    let pairDiff = null;
    if (clusterStats.length >= 2) {
      const a = clusterStats[0];
      const b = clusterStats[1];
      const cmpW = Math.max(a.widthPx, b.widthPx);
      const cmpH = Math.max(a.heightPx, b.heightPx);
      let diffPx = 0;
      for (let dy = 0; dy < cmpH; dy++) {
        for (let dx = 0; dx < cmpW; dx++) {
          const aInk = dx < a.widthPx && dy < a.heightPx && isInk(((a.minY + dy) * width + (a.minX + dx)) * 4);
          const bInk = dx < b.widthPx && dy < b.heightPx && isInk(((b.minY + dy) * width + (b.minX + dx)) * 4);
          if (aInk !== bInk) diffPx++;
        }
      }
      pairDiff = {
        diffPixels: diffPx,
        unionArea: cmpW * cmpH,
        diffRatio: cmpW * cmpH > 0 ? diffPx / (cmpW * cmpH) : 0
      };
    }

    return {
      canvasWidth: width,
      canvasHeight: height,
      dpr,
      inkCount,
      bboxHeightPx: maxY >= minY ? maxY - minY + 1 : 0,
      bboxHeightCss: maxY >= minY ? (maxY - minY + 1) / dpr : 0,
      bboxWidthCss: maxX >= minX ? (maxX - minX + 1) / dpr : 0,
      clusters: clusterStats,
      pairDiff,
      rawHash: (() => {
        // Simple deterministic checksum of ink positions
        let h = 2166136261;
        for (let i = 0; i < data.length; i += 16) {
          h ^= data[i] + data[i + 1] + data[i + 2];
          h = Math.imul(h, 16777619);
        }
        return h >>> 0;
      })()
    };
  }, mode);
}

async function main() {
  const { chromium } = resolvePlaywright();
  const executablePath = resolveChromeExecutable();
  const { server, baseUrl } = await startStaticServer(PROJECT_ROOT);

  const consoleErrors = [];
  const pageErrors = [];
  let blockedFontRequests = 0;
  let externalRequests = [];

  const browser = await chromium.launch({
    headless: true,
    executablePath,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  try {
    // 1. iPad 1180x820 DPR=2
    const context = await browser.newContext({
      viewport: { width: 1180, height: 820 },
      deviceScaleFactor: 2
    });

    await context.route('**/*', (route) => {
      const url = route.request().url();
      if (/fonts\.(googleapis|gstatic)\.com/i.test(url)) {
        blockedFontRequests++;
        return route.abort();
      }
      if (!url.startsWith(baseUrl) && !url.startsWith('data:') && !url.startsWith('blob:')) {
        externalRequests.push(url);
      }
      return route.continue();
    });

    const page = await context.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(String(err));
    });

    // Seed localStorage with slanted+thick profile (5 glyphs: A, H, E, l, o)
    const slantedState = buildStatePayload({
      slantDeg: 20,
      penWidth: 10,
      pressure: 0.85,
      inferStyle: true,
      paperStyle: 'lined',
      showMargin: true
    });

    await page.goto(`${baseUrl}/?debug=1`, { waitUntil: 'networkidle' });
    await page.evaluate((payload) => {
      localStorage.setItem('my_handwriting_v1', JSON.stringify(payload));
    }, slantedState);
    await page.goto(`${baseUrl}/?debug=1`, { waitUntil: 'networkidle' });

    // Check Grid view + v4.0 copy + screenshot-grid-v4.png
    const gridMeta = await page.evaluate(() => ({
      progressText: document.getElementById('progress-text').textContent,
      footerVersion: document.querySelector('.app-footer-version')?.textContent,
      settingsVersion: document.querySelector('.version-pill')?.textContent,
      overflowX: document.documentElement.scrollWidth > window.innerWidth
    }));
    assert.equal(gridMeta.footerVersion, '我嘅字跡 v4.0');
    assert.equal(gridMeta.settingsVersion, '版本 v4.0');
    assert.equal(gridMeta.overflowX, false);
    await page.screenshot({ path: path.join(PROJECT_ROOT, 'screenshot-grid-v4.png') });

    // Open Notes tab for realistic screenshot + UI checks
    await page.click('.tab-btn[data-tab="notes"]');
    await page.waitForTimeout(150);

    const notesUi = await page.evaluate(() => ({
      bannerText: document.getElementById('notes-status-banner').textContent,
      statsText: document.getElementById('notes-stats-text').textContent,
      styleTitle: document.querySelector('.style-summary-title')?.textContent,
      honestNote: document.querySelector('.style-honest-note')?.textContent,
      chips: Array.from(document.querySelectorAll('#notes-style-summary .style-chip')).map((c) => c.textContent),
      info: window.__hw.getNotesInfo(),
      toggleLabel: document.querySelector('label[for="toggle-infer-style"] span')?.textContent
    }));

    assert.ok(notesUi.bannerText.includes('親筆'), 'Banner should include 親筆');
    assert.ok(notesUi.bannerText.includes('根據你字跡生成'), 'Banner should include 根據你字跡生成');
    assert.ok(!notesUi.bannerText.includes('推測'), 'Banner must not use 推測 wording');
    assert.ok(!notesUi.statsText.includes('推測'), 'Stats must not use 推測 wording');
    assert.equal(notesUi.styleTitle, '字跡風格');
    assert.ok(notesUi.honestNote && notesUi.honestNote.includes('寫多啲字'), 'Honest note must be visible');
    assert.ok(notesUi.info.inferredStrokeCount > 200, 'Sample notes should generate >200 stroke chars');

    await page.screenshot({ path: path.join(PROJECT_ROOT, 'screenshot-notes-v4.png') });

    // Capture scratch contact sheet of all 79 BASE_CHARS + Chinese for visual inspection
    fs.mkdirSync(SCRATCH_DIR, { recursive: true });
    await page.evaluate(() => {
      const sheet = [
        'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
        'abcdefghijklmnopqrstuvwxyz',
        '0123456789  .,!?\'"-:;()&%$+=/',
        'The quick brown fox jumps over the lazy dog!',
        '腎臟每天過濾約 1.5 公升尿液。'
      ].join('\n');
      window.__hw.renderNotes(sheet);
    });
    await page.waitForTimeout(80);
    await page.locator('#notes-canvas').screenshot({
      path: path.join(SCRATCH_DIR, 'contact-sheet-v4.png')
    });

    // Switch to blank paper + no margin for exact pixel measurements
    await page.click('#paper-style-btns .seg-btn[data-paper="blank"]');
    const marginChecked = await page.isChecked('#toggle-margin-line');
    if (marginChecked) await page.click('#toggle-margin-line');

    // A: Unwritten Latin sentence renders with fonts blocked
    await page.evaluate(() => window.__hw.renderNotes('The quick brown fox jumps over every sleepy dog. 12345!'));
    const sentenceInk = await analyzeCanvasInk(page, 'blue');
    assert.ok(sentenceInk.inkCount > 1000, `Expected >1000 ink pixels, got ${sentenceInk.inkCount}`);

    // Purely unwritten chars check
    await page.evaluate(() => window.__hw.renderNotes('bcdfgjkmnpqrstuvwxyz 0123456789'));
    const pureUnwrittenInk = await analyzeCanvasInk(page, 'blue');
    assert.ok(pureUnwrittenInk.inkCount > 800, `Expected >800 pure unwritten ink pixels, got ${pureUnwrittenInk.inkCount}`);

    // B: Ink height vs fontSize (28px)
    await page.evaluate(() => window.__hw.renderNotes('BDGKMPQ'));
    const upperInk = await analyzeCanvasInk(page, 'blue');
    const upperRatio = upperInk.bboxHeightCss / 28;
    assert.ok(
      upperRatio >= 0.60 && upperRatio <= 1.10,
      `Uppercase ink height ratio ${(upperRatio * 100).toFixed(1)}% out of [60%, 110%] (${upperInk.bboxHeightCss.toFixed(1)}px / 28px)`
    );

    await page.evaluate(() => window.__hw.renderNotes('acmnrsuvwxz'));
    const lowerInk = await analyzeCanvasInk(page, 'blue');
    const lowerRatio = lowerInk.bboxHeightCss / 28;
    assert.ok(lowerRatio >= 0.35 && lowerRatio <= 0.85, `Lowercase height ratio ${(lowerRatio * 100).toFixed(1)}%`);

    // C: Repeated same letter ('e') differs + deterministic re-render
    await page.evaluate(() => window.__hw.renderNotes('e   e'));
    const repeat1 = await analyzeCanvasInk(page, 'blue');
    assert.ok(repeat1.clusters.length >= 2, `Expected 2 separated 'e' clusters, found ${repeat1.clusters.length}`);
    assert.ok(repeat1.pairDiff && repeat1.pairDiff.diffPixels > 0, 'Repeated e crops should differ (pixel diff > 0)');

    await page.evaluate(() => window.__hw.renderNotes('e   e'));
    const repeat2 = await analyzeCanvasInk(page, 'blue');
    assert.equal(repeat1.rawHash, repeat2.rawHash, 'Same seed must produce identical deterministic canvas render');

    // D: Slant & thickness comparison (Slanted+Thick vs Upright+Thin)
    await page.evaluate(() => window.__hw.renderNotes('IFKLT'));
    const slantedProbe = await analyzeCanvasInk(page, 'blue');
    const slantedAvgDeg = slantedProbe.clusters.reduce((s, c) => s + c.slantDeg, 0) / slantedProbe.clusters.length;
    const slantedProfile = await page.evaluate(() => window.__hw.computeStyleProfile());

    // Now inject Upright + Thin profile
    const uprightState = buildStatePayload({
      slantDeg: 0,
      penWidth: 3,
      pressure: 0.35,
      inferStyle: true,
      paperStyle: 'blank',
      showMargin: false
    });
    await page.evaluate((payload) => {
      localStorage.setItem('my_handwriting_v1', JSON.stringify(payload));
    }, uprightState);
    await page.goto(`${baseUrl}/?debug=1`, { waitUntil: 'networkidle' });
    await page.click('.tab-btn[data-tab="notes"]');
    await page.evaluate(() => window.__hw.renderNotes('IFKLT'));
    const uprightProbe = await analyzeCanvasInk(page, 'blue');
    const uprightAvgDeg = uprightProbe.clusters.reduce((s, c) => s + c.slantDeg, 0) / uprightProbe.clusters.length;
    const uprightProfile = await page.evaluate(() => window.__hw.computeStyleProfile());

    assert.ok(slantedProfile.slantDeg > 10, `Expected slanted profile > 10 deg, got ${slantedProfile.slantDeg}`);
    assert.ok(Math.abs(uprightProfile.slantDeg) < 3, `Expected upright profile ~0 deg, got ${uprightProfile.slantDeg}`);
    assert.ok(
      slantedAvgDeg - uprightAvgDeg >= 8,
      `Expected measurable slant diff >= 8 deg: slanted=${slantedAvgDeg.toFixed(1)}°, upright=${uprightAvgDeg.toFixed(1)}°`
    );
    assert.ok(
      slantedProbe.inkCount > uprightProbe.inkCount * 1.25,
      `Expected thick profile ink > 1.25x thin profile: thick=${slantedProbe.inkCount}, thin=${uprightProbe.inkCount}`
    );

    // Restore slanted+thick profile for remaining checks
    await page.evaluate((payload) => {
      localStorage.setItem('my_handwriting_v1', JSON.stringify(payload));
    }, { ...slantedState, settings: { ...slantedState.settings, paperStyle: 'blank', showMargin: false } });
    await page.goto(`${baseUrl}/?debug=1`, { waitUntil: 'networkidle' });
    await page.click('.tab-btn[data-tab="notes"]');

    // E: Chinese fallback with ink-roughness
    await page.evaluate(() => window.__hw.renderNotes('腎臟過濾水分'));
    const cjkInk = await analyzeCanvasInk(page, 'blue');
    const cjkInfo = await page.evaluate(() => window.__hw.getNotesInfo());
    assert.equal(cjkInfo.inferredCjkCount, 6);

    // F: All 79 BASE_CHARS coverage in StrokeFont
    const baseCoverage = await page.evaluate(() => {
      const chars = [
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
        ...'abcdefghijklmnopqrstuvwxyz',
        ...'0123456789',
        '.', ',', '!', '?', "'", '"', '-', ':', ';', '(', ')', '&', '%', '$', '+', '=', '/'
      ];
      const missing = chars.filter((c) => !window.__hw.strokeFont.hasChar(c));
      return { total: chars.length, missing };
    });
    assert.equal(baseCoverage.total, 79);
    assert.deepEqual(baseCoverage.missing, []);

    // G: Infer toggle OFF -> ON
    await page.evaluate(() => window.__hw.renderNotes('BCDFG'));
    const beforeOff = await analyzeCanvasInk(page, 'blue');
    assert.ok(beforeOff.inkCount > 200);

    await page.click('#toggle-infer-style');
    const offBanner = await page.textContent('#notes-status-banner');
    const offBlueInk = await analyzeCanvasInk(page, 'blue');
    const offAllInk = await analyzeCanvasInk(page, 'all');
    assert.ok(offBanner.includes('仲有'), 'Toggle OFF should show missing-char banner');
    assert.equal(offBlueInk.inkCount, 0, 'Toggle OFF should draw no blue ink for unwritten chars');
    assert.ok(offAllInk.inkCount > 100, 'Toggle OFF should draw pale placeholder strokes');

    await page.click('#toggle-infer-style');
    const backOnBlueInk = await analyzeCanvasInk(page, 'blue');
    assert.ok(backOnBlueInk.inkCount > 200, 'Toggle ON should restore blue stroke generation');

    // H: 2x PNG export on sample notes
    await page.click('#paper-style-btns .seg-btn[data-paper="lined"]');
    await page.click('#toggle-margin-line');
    await page.click('#btn-reset-sample');
    const exportMeta = await page.evaluate(() => window.__hw.exportNotesPNG());
    assert.ok(exportMeta.blobSize > 10000, `PNG blob too small: ${exportMeta.blobSize}`);
    assert.equal(exportMeta.width, 1800);

    await context.close();

    // 2. Phone check: 390x844 DPR=2
    const phoneCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2
    });
    await phoneCtx.route('**/*', (route) => {
      const url = route.request().url();
      if (/fonts\.(googleapis|gstatic)\.com/i.test(url)) {
        blockedFontRequests++;
        return route.abort();
      }
      return route.continue();
    });
    const phonePage = await phoneCtx.newPage();
    phonePage.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    phonePage.on('pageerror', (err) => {
      pageErrors.push(String(err));
    });

    await phonePage.goto(`${baseUrl}/?debug=1`, { waitUntil: 'networkidle' });
    await phonePage.evaluate((payload) => {
      localStorage.setItem('my_handwriting_v1', JSON.stringify(payload));
    }, slantedState);
    await phonePage.goto(`${baseUrl}/?debug=1`, { waitUntil: 'networkidle' });

    const phoneGridOverflow = await phonePage.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    await phonePage.click('.tab-bar--bottom .tab-btn[data-tab="notes"]');
    await phonePage.waitForTimeout(100);
    const phoneNotesOverflow = await phonePage.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    const phoneNotesInk = await analyzeCanvasInk(phonePage, 'blue');
    await phonePage.click('.tab-bar--bottom .tab-btn[data-tab="settings"]');
    const phoneSettingsOverflow = await phonePage.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    await phoneCtx.close();

    assert.equal(phoneGridOverflow, false, 'Phone Grid horizontal overflow');
    assert.equal(phoneNotesOverflow, false, 'Phone Notes horizontal overflow');
    assert.equal(phoneSettingsOverflow, false, 'Phone Settings horizontal overflow');
    assert.ok(phoneNotesInk.inkCount > 1000, 'Phone Notes should render inferred ink');

    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join('; ')}`);
    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join('; ')}`);

    console.log('=== v4 Pixel-Measured Verification Results ===');
    console.log(`Google Fonts requests seen/blocked: ${blockedFontRequests} (external=${externalRequests.length})`);
    console.log(`Console errors: ${consoleErrors.length}, Page errors: ${pageErrors.length}`);
    console.log(`iPad Grid (1180x820): overflow=${gridMeta.overflowX}, footer="${gridMeta.footerVersion}", settings="${gridMeta.settingsVersion}"`);
    console.log(`Notes UI banner: "${notesUi.bannerText}"`);
    console.log(`Notes UI stats: "${notesUi.statsText}" | styleHeading="${notesUi.styleTitle}"`);
    console.log(`Style chips (slanted+thick): ${notesUi.chips.join(' | ')} (slantDeg=${slantedProfile.slantDeg}°, thickness=${slantedProfile.thicknessFactor}x)`);
    console.log(`Unwritten Latin sentence ink pixels (fonts blocked): ${sentenceInk.inkCount} px (pure unwritten: ${pureUnwrittenInk.inkCount} px)`);
    console.log(`Uppercase BDGKMPQ ink height (fontSize=28): ${upperInk.bboxHeightCss.toFixed(1)} px (${(upperRatio * 100).toFixed(1)}% of fontSize)`);
    console.log(`Lowercase x-height acmnrsuvwxz ink height: ${lowerInk.bboxHeightCss.toFixed(1)} px (${(lowerRatio * 100).toFixed(1)}% of fontSize)`);
    console.log(`Repeated "e   e" pixel diff: ${repeat1.pairDiff.diffPixels} px (${(repeat1.pairDiff.diffRatio * 100).toFixed(1)}% of crop union); deterministic re-render hash match: ${repeat1.rawHash === repeat2.rawHash}`);
    console.log(`Slant & thickness on IFKLT: slanted=${slantedAvgDeg.toFixed(1)}° (${slantedProbe.inkCount} px) vs upright=${uprightAvgDeg.toFixed(1)}° (${uprightProbe.inkCount} px) | delta=${(slantedAvgDeg - uprightAvgDeg).toFixed(1)}°, thicknessRatio=${(slantedProbe.inkCount / uprightProbe.inkCount).toFixed(2)}x`);
    console.log(`Chinese "腎臟過濾水分" inferred ink pixels: ${cjkInk.inkCount} px (inferredCjkCount=${cjkInfo.inferredCjkCount})`);
    console.log(`BASE_CHARS StrokeFont coverage: ${baseCoverage.total}/79`);
    console.log(`Infer toggle OFF->ON: offBlueInk=${offBlueInk.inkCount}, offPlaceholderInk=${offAllInk.inkCount}, restoredBlueInk=${backOnBlueInk.inkCount}`);
    console.log(`2x PNG export: ${exportMeta.width}x${exportMeta.height}, ${exportMeta.blobSize} bytes`);
    console.log(`Phone (390x844): gridOverflow=${phoneGridOverflow}, notesOverflow=${phoneNotesOverflow}, settingsOverflow=${phoneSettingsOverflow}, notesInk=${phoneNotesInk.inkCount} px`);
    console.log('ALL V4 ASSERTIONS PASSED.');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
