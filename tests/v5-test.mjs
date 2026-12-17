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
const SCRATCH_DIR = '/home/hatch/.gemini/antigravity-cli/brain/e33f3f3f-a3a0-40a3-9c87-bdbfd0312113/scratch';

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

// Legacy v4 tiny off-center glyphs (occupying ~12% in top-left corner)
function buildTinyV4State() {
  const tiny = (pts) => pts.map(([x, y]) => ({ x: 0.08 + x * 0.12, y: 0.08 + y * 0.12, p: 0.65 }));
  return {
    glyphs: {
      A: {
        strokes: [tiny([[0.15, 0.95], [0.5, 0.05], [0.85, 0.95]]), tiny([[0.28, 0.60], [0.72, 0.60]])],
        penWidth: 6,
        updatedAt: 1700000000001
      },
      B: {
        strokes: [
          tiny([[0.2, 0.05], [0.2, 0.95]]),
          tiny([[0.2, 0.05], [0.75, 0.25], [0.2, 0.50], [0.8, 0.72], [0.2, 0.95]])
        ],
        penWidth: 6,
        updatedAt: 1700000000002
      },
      C: {
        strokes: [tiny([[0.82, 0.18], [0.5, 0.05], [0.18, 0.3], [0.18, 0.7], [0.5, 0.95], [0.82, 0.82]])],
        penWidth: 6,
        updatedAt: 1700000000003
      },
      D: {
        strokes: [
          tiny([[0.2, 0.05], [0.2, 0.95]]),
          tiny([[0.2, 0.05], [0.75, 0.25], [0.82, 0.5], [0.75, 0.75], [0.2, 0.95]])
        ],
        penWidth: 6,
        updatedAt: 1700000000004
      }
    },
    customChars: ['永'],
    settings: {
      penWidth: 6,
      fontSize: 28,
      lineHeight: 1.85,
      inkColor: '#1B498A',
      paperStyle: 'lined',
      showMargin: true,
      penOnly: false,
      penDetected: false,
      inferStyle: true
    }
  };
}

// Natural-looking sample glyphs for rich v5 screenshots
function buildRichSampleGlyphs() {
  const mk = (strokes) => ({
    strokes: strokes.map((s) => s.map(([x, y, p = 0.62]) => ({ x, y, p }))),
    penWidth: 5.5,
    updatedAt: 1700000005000
  });
  return {
    a: mk([[[0.58, 0.48], [0.44, 0.44], [0.33, 0.53], [0.33, 0.70], [0.45, 0.78], [0.58, 0.70], [0.60, 0.46], [0.62, 0.76], [0.68, 0.78]]]),
    c: mk([[[0.62, 0.48], [0.50, 0.44], [0.36, 0.50], [0.32, 0.65], [0.40, 0.76], [0.56, 0.78], [0.64, 0.72]]]),
    d: mk([[[0.58, 0.49], [0.45, 0.44], [0.34, 0.53], [0.34, 0.70], [0.46, 0.78], [0.58, 0.68]], [[0.60, 0.20], [0.59, 0.55], [0.60, 0.78]]]),
    e: mk([[[0.34, 0.60], [0.56, 0.58], [0.60, 0.49], [0.49, 0.44], [0.36, 0.50], [0.34, 0.66], [0.44, 0.77], [0.60, 0.75]]]),
    g: mk([[[0.58, 0.48], [0.45, 0.44], [0.34, 0.53], [0.35, 0.69], [0.48, 0.76], [0.59, 0.66]], [[0.60, 0.45], [0.60, 0.84], [0.52, 0.94], [0.38, 0.92]]]),
    h: mk([[[0.36, 0.20], [0.35, 0.52], [0.35, 0.78]], [[0.36, 0.54], [0.47, 0.44], [0.59, 0.48], [0.61, 0.66], [0.62, 0.78]]]),
    i: mk([[[0.49, 0.45], [0.49, 0.74], [0.54, 0.78]], [[0.50, 0.28]]]),
    k: mk([[[0.36, 0.20], [0.36, 0.78]], [[0.60, 0.44], [0.38, 0.60]], [[0.44, 0.56], [0.62, 0.78]]]),
    l: mk([[[0.48, 0.20], [0.47, 0.72], [0.54, 0.78]]]),
    m: mk([[[0.24, 0.45], [0.24, 0.78]], [[0.24, 0.52], [0.35, 0.44], [0.47, 0.50], [0.47, 0.78]], [[0.47, 0.52], [0.59, 0.44], [0.71, 0.50], [0.72, 0.78]]]),
    n: mk([[[0.36, 0.45], [0.36, 0.78]], [[0.36, 0.53], [0.47, 0.44], [0.59, 0.48], [0.61, 0.78]]]),
    o: mk([[[0.48, 0.44], [0.35, 0.51], [0.34, 0.68], [0.47, 0.78], [0.61, 0.70], [0.62, 0.52], [0.48, 0.44]]]),
    r: mk([[[0.39, 0.45], [0.39, 0.78]], [[0.39, 0.54], [0.48, 0.45], [0.60, 0.47]]]),
    s: mk([[[0.58, 0.47], [0.46, 0.44], [0.36, 0.49], [0.42, 0.58], [0.57, 0.64], [0.56, 0.75], [0.42, 0.78], [0.34, 0.73]]]),
    t: mk([[[0.48, 0.27], [0.48, 0.72], [0.56, 0.78], [0.63, 0.74]], [[0.35, 0.45], [0.62, 0.45]]]),
    u: mk([[[0.36, 0.45], [0.36, 0.70], [0.46, 0.78], [0.58, 0.70], [0.60, 0.45], [0.61, 0.78]]]),
    y: mk([[[0.36, 0.45], [0.47, 0.72]], [[0.62, 0.45], [0.46, 0.85], [0.36, 0.94]]]),
    A: mk([[[0.26, 0.78], [0.50, 0.22], [0.74, 0.78]], [[0.35, 0.55], [0.65, 0.55]]]),
    E: mk([[[0.32, 0.22], [0.32, 0.78]], [[0.32, 0.22], [0.65, 0.22]], [[0.32, 0.50], [0.58, 0.50]], [[0.32, 0.78], [0.66, 0.78]]]),
    H: mk([[[0.32, 0.22], [0.32, 0.78]], [[0.66, 0.22], [0.66, 0.78]], [[0.32, 0.50], [0.66, 0.50]]]),
    S: mk([[[0.64, 0.28], [0.50, 0.21], [0.35, 0.28], [0.38, 0.43], [0.62, 0.55], [0.63, 0.71], [0.46, 0.78], [0.32, 0.72]]]),
    T: mk([[[0.26, 0.22], [0.74, 0.22]], [[0.50, 0.22], [0.50, 0.78]]])
  };
}

async function analyzeBoxCanvasInk(page, boxIndex = 0) {
  return page.evaluate((idx) => {
    const canvases = document.querySelectorAll('.hw-box-canvas');
    const canvas = canvases[idx];
    if (!canvas) return { inkCount: 0, width: 0, height: 0, bboxHeightCss: 0 };
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    const img = ctx.getImageData(0, 0, width, height);
    const data = img.data;
    const rect = canvas.getBoundingClientRect();
    const scaleY = rect.height > 0 ? height / rect.height : 1;

    let inkCount = 0;
    let minY = height;
    let maxY = -1;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (data[i + 3] > 60) {
          inkCount++;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    return {
      inkCount,
      width,
      height,
      bboxHeightPx: maxY >= minY ? maxY - minY + 1 : 0,
      bboxHeightCss: maxY >= minY ? (maxY - minY + 1) / scaleY : 0
    };
  }, boxIndex);
}

async function dispatchPointerStroke(page, selector, points, pointerType = 'pen', pointerId = 21) {
  await page.evaluate(({ sel, pts, pType, pid }) => {
    const el = document.querySelector(sel);
    if (!el) throw new Error(`Missing element: ${sel}`);
    const rect = el.getBoundingClientRect();
    const toClient = (pt) => ({
      clientX: rect.left + pt.x * rect.width,
      clientY: rect.top + pt.y * rect.height
    });

    const first = toClient(pts[0]);
    el.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      pointerId: pid,
      pointerType: pType,
      isPrimary: true,
      button: 0,
      buttons: 1,
      pressure: pts[0].p ?? 0.72,
      ...first
    }));

    for (let i = 1; i < pts.length; i++) {
      const c = toClient(pts[i]);
      el.dispatchEvent(new PointerEvent('pointermove', {
        bubbles: true,
        cancelable: true,
        pointerId: pid,
        pointerType: pType,
        isPrimary: true,
        buttons: 1,
        pressure: pts[i].p ?? 0.72,
        ...c
      }));
    }

    const last = toClient(pts[pts.length - 1]);
    el.dispatchEvent(new PointerEvent('pointerup', {
      bubbles: true,
      cancelable: true,
      pointerId: pid,
      pointerType: pType,
      isPrimary: true,
      button: 0,
      buttons: 0,
      pressure: 0,
      ...last
    }));
  }, { sel: selector, pts: points, pType: pointerType, pid: pointerId });
}

async function dispatchPointerDrag(page, selector, dx, dy, pointerType = 'touch', pointerId = 31) {
  await page.evaluate(({ sel, deltaX, deltaY, pType, pid }) => {
    const el = document.querySelector(sel);
    if (!el) throw new Error(`Missing drag element: ${sel}`);
    const rect = el.getBoundingClientRect();
    const startX = rect.left + rect.width / 2;
    const startY = rect.top + rect.height / 2;

    el.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      pointerId: pid,
      pointerType: pType,
      isPrimary: true,
      button: 0,
      buttons: 1,
      clientX: startX,
      clientY: startY
    }));

    const steps = 6;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      window.dispatchEvent(new PointerEvent('pointermove', {
        bubbles: true,
        cancelable: true,
        pointerId: pid,
        pointerType: pType,
        isPrimary: true,
        buttons: 1,
        clientX: startX + deltaX * t,
        clientY: startY + deltaY * t
      }));
    }

    window.dispatchEvent(new PointerEvent('pointerup', {
      bubbles: true,
      cancelable: true,
      pointerId: pid,
      pointerType: pType,
      isPrimary: true,
      button: 0,
      buttons: 0,
      clientX: startX + deltaX,
      clientY: startY + deltaY
    }));
  }, { sel: selector, deltaX: dx, deltaY: dy, pType: pointerType, pid: pointerId });
}

async function main() {
  const { chromium } = resolvePlaywright();
  const executablePath = resolveChromeExecutable();
  const { server, baseUrl } = await startStaticServer(PROJECT_ROOT);
  fs.mkdirSync(SCRATCH_DIR, { recursive: true });

  const consoleErrors = [];
  const pageErrors = [];
  let blockedFontRequests = 0;
  const externalRequests = [];

  const browser = await chromium.launch({
    headless: true,
    executablePath,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  try {
    // =========================================================================
    // 1. iPad Landscape (1180x820 DPR=2): Migration, Multi-Font, Full Flow, Export
    // =========================================================================
    const context = await browser.newContext({
      viewport: { width: 1180, height: 820 },
      deviceScaleFactor: 2,
      acceptDownloads: true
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

    // Check fresh empty state first
    await page.goto(`${baseUrl}/?debug=1`, { waitUntil: 'networkidle' });
    const freshCheck = await page.evaluate(() => ({
      emptyVisible: !document.getElementById('font-empty-state').hidden,
      emptyText: document.getElementById('font-empty-state').textContent,
      hasForbiddenBrand: new RegExp('free' + 'notes', 'i').test(document.documentElement.innerHTML),
      overflowX: document.documentElement.scrollWidth > window.innerWidth
    }));
    assert.equal(freshCheck.emptyVisible, true, 'Empty state prompt must show when no glyphs exist');
    assert.ok(freshCheck.emptyText.includes('Create a font to turn text into your own handwriting'));
    assert.equal(freshCheck.hasForbiddenBrand, false, 'Must never mention forbidden brand name');
    assert.equal(freshCheck.overflowX, false, 'Fresh 1180x820 overflow');

    // Test 1: Legacy v4 migration with tiny off-center A B C D
    const v4Payload = buildTinyV4State();
    await page.evaluate((payload) => {
      localStorage.setItem('my_handwriting_v1', JSON.stringify(payload));
    }, v4Payload);
    await page.goto(`${baseUrl}/?debug=1`, { waitUntil: 'networkidle' });

    const migrated = await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem('my_handwriting_v1'));
      const st = window.__hw.getState();
      return {
        fontsLen: st.fonts.length,
        activeFontId: st.activeFontId,
        fontName: st.fonts[0]?.name,
        mirrorKeys: Object.keys(raw.glyphs || {}).sort(),
        mirrorCustom: raw.customChars
      };
    });
    assert.equal(migrated.fontsLen, 1);
    assert.equal(migrated.activeFontId, 'font_1');
    assert.deepEqual(migrated.mirrorKeys, ['A', 'B', 'C', 'D']);
    assert.deepEqual(migrated.mirrorCustom, ['永']);

    // Check letter grid bbox-fit for tiny A B C D
    await page.click('#btn-quick-edit-font');
    await page.waitForTimeout(100);
    const gridBBox = await page.evaluate(() => {
      const out = {};
      for (const ch of ['A', 'B', 'C', 'D']) {
        const svg = document.querySelector(`.glyph-cell[data-char="${ch}"] svg`);
        if (svg) {
          const b = svg.getBBox();
          out[ch] = { h: b.height, w: b.width };
        }
      }
      return {
        boxes: out,
        overflowX: document.documentElement.scrollWidth > window.innerWidth
      };
    });
    for (const ch of ['A', 'B', 'C', 'D']) {
      assert.ok(gridBBox.boxes[ch] && gridBBox.boxes[ch].h >= 40, `Grid bbox height too small for ${ch}: ${JSON.stringify(gridBBox.boxes[ch])}`);
    }
    assert.equal(gridBBox.overflowX, false);

    // Return to notes & Convert "ABCD" -> check ink height is normal (not tiny dot)
    await page.click('#btn-grid-back-notes');
    await page.fill('#tth-textarea', 'ABCD');
    await page.click('#btn-convert');
    await page.waitForTimeout(120);
    const abcdBoxInk = await analyzeBoxCanvasInk(page, 0);
    assert.ok(abcdBoxInk.inkCount > 300, `Converted ABCD box ink too low: ${abcdBoxInk.inkCount}`);
    assert.ok(abcdBoxInk.bboxHeightCss >= 14, `Converted ABCD height too tiny: ${abcdBoxInk.bboxHeightCss}px`);

    // Delete test box before multi-font CRUD
    await page.click('.hw-box-delete');

    // Test 2: Multi-font CRUD (Create, Rename, Switch, Delete with confirm, block last delete)
    await page.click('#btn-new-font');
    await page.fill('#modal-input', '筆記字型 B');
    await page.click('#modal-actions .btn-primary');
    await page.waitForTimeout(80);
    assert.equal(await page.textContent('#grid-font-name'), '筆記字型 B');
    await page.click('#btn-grid-back-notes');

    const fontCountAfterCreate = await page.locator('#font-list .font-card').count();
    assert.equal(fontCountAfterCreate, 2);

    // Rename font B -> 英文速寫
    await page.click('.font-card:not([data-font-id="font_1"]) .font-mini-btn:nth-child(2)');
    await page.fill('#modal-input', '英文速寫');
    await page.click('#modal-actions .btn-primary');
    await page.waitForTimeout(60);
    const hasRenamed = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.font-card-name')).some((el) => el.textContent === '英文速寫')
    );
    assert.equal(hasRenamed, true, 'Renamed font must appear in chooser');

    // Switch to font_1 and delete second font
    await page.click('.font-card[data-font-id="font_1"]');
    await page.click('.font-card:not([data-font-id="font_1"]) .font-mini-btn--danger');
    await page.click('#modal-actions .btn-danger');
    await page.waitForTimeout(80);
    assert.equal(await page.locator('#font-list .font-card').count(), 1);
    const lastDeleteDisabled = await page.isDisabled('.font-card .font-mini-btn--danger');
    assert.equal(lastDeleteDisabled, true, 'Cannot delete last remaining font');

    // Test 3: Full Reel Flow (Grid -> + Add languages -> Write 'a' with Pen + Palm Rejection -> Save -> Grid -> Notes -> Convert -> Drag -> Resize -> Reload -> Delete -> Convert -> Export 2x PNG)
    await page.click('#btn-quick-edit-font');
    await page.click('#btn-add-languages');
    await page.fill('#modal-input', '水');
    await page.click('#modal-actions .btn-primary');
    await page.waitForTimeout(80);
    const hasWaterCell = await page.locator('.glyph-cell[data-char="水"]').count();
    assert.equal(hasWaterCell, 1, 'Custom char 水 should appear in grid');

    // Open 'a' in writing canvas
    await page.click('.glyph-cell[data-char="a"]');
    await page.waitForTimeout(100);
    if (await page.isEnabled('#btn-clear')) {
      await page.click('#btn-clear');
    }

    // Draw 'a' with synthetic pen PointerEvent (also triggers auto penOnly)
    await dispatchPointerStroke(page, '#write-canvas', [
      { x: 0.58, y: 0.46, p: 0.68 },
      { x: 0.44, y: 0.44, p: 0.72 },
      { x: 0.34, y: 0.55, p: 0.78 },
      { x: 0.36, y: 0.72, p: 0.80 },
      { x: 0.52, y: 0.76, p: 0.74 },
      { x: 0.60, y: 0.58, p: 0.68 },
      { x: 0.62, y: 0.78, p: 0.65 }
    ], 'pen', 11);

    const strokesAfterPen = await page.evaluate(() => ({
      strokeCount: window.__hw.getWriteStrokes().length,
      penOnly: window.__hw.getState().settings.penOnly
    }));
    assert.equal(strokesAfterPen.strokeCount, 1);
    assert.equal(strokesAfterPen.penOnly, true, 'First pen event should auto-enable penOnly');

    // Touch event should be ignored while penOnly is true (palm rejection)
    await dispatchPointerStroke(page, '#write-canvas', [
      { x: 0.2, y: 0.2, p: 0.5 },
      { x: 0.8, y: 0.8, p: 0.5 }
    ], 'touch', 12);
    const strokesAfterTouch = await page.evaluate(() => window.__hw.getWriteStrokes().length);
    assert.equal(strokesAfterTouch, 1, 'Touch event must be ignored when penOnly is enabled');

    await page.click('#btn-save-char');
    await page.waitForTimeout(80);
    await page.click('#btn-write-back');
    await page.waitForTimeout(100);

    const aCellDone = await page.locator('.glyph-cell[data-char="a"].is-done svg').count();
    assert.equal(aCellDone, 1, 'Saved char "a" must show SVG thumbnail in grid');

    // Back to Notes -> enter English + Chinese -> check honest counts & missing chips -> Convert
    await page.click('#btn-grid-back-notes');
    await page.fill('#tth-textarea', 'apple and 水');
    await page.waitForTimeout(80);

    const tthHonest = await page.evaluate(() => ({
      counts: document.getElementById('tth-honest-counts').textContent,
      cjkNoteVisible: !document.getElementById('tth-cjk-note').hidden,
      cjkNote: document.getElementById('tth-cjk-note').textContent,
      missingChips: Array.from(document.querySelectorAll('#tth-missing-chips .missing-char-chip')).map((b) => b.textContent)
    }));
    assert.ok(tthHonest.counts.includes('親筆'));
    assert.ok(tthHonest.counts.includes('根據你字跡生成'));
    assert.equal(tthHonest.cjkNoteVisible, true);
    assert.ok(tthHonest.cjkNote.includes('未寫中文暫以墨跡風格模擬'));
    assert.ok(tthHonest.missingChips.includes('p') && tthHonest.missingChips.includes('水'));

    await page.click('#btn-convert');
    await page.waitForTimeout(120);

    const boxAfterConvert = await page.evaluate(() => {
      const boxes = window.__hw.getBoxes();
      return {
        count: boxes.length,
        box: boxes[0],
        selectedCount: document.querySelectorAll('.hw-box.is-selected').length,
        typedVisible: !document.getElementById('typed-note-block').hidden,
        typedValue: document.getElementById('typed-note-textarea').value
      };
    });
    assert.equal(boxAfterConvert.count, 1);
    assert.equal(boxAfterConvert.selectedCount, 1);
    assert.equal(boxAfterConvert.typedVisible, true);
    assert.equal(boxAfterConvert.typedValue, 'apple and 水');

    const boxInkInitial = await analyzeBoxCanvasInk(page, 0);
    assert.ok(boxInkInitial.inkCount > 500, `Expected >500 ink pixels in box, got ${boxInkInitial.inkCount}`);

    // Drag box to move
    await dispatchPointerDrag(page, '.hw-box', -90, 70, 'touch', 41);
    await page.waitForTimeout(80);
    const boxAfterDrag = await page.evaluate(() => window.__hw.getBoxes()[0]);
    assert.ok(boxAfterDrag.x !== boxAfterConvert.box.x || boxAfterDrag.y !== boxAfterConvert.box.y, 'Box position must change on drag');
    assert.ok(boxAfterDrag.y > boxAfterConvert.box.y + 30, `Expected box.y increase after drag: ${boxAfterConvert.box.y} -> ${boxAfterDrag.y}`);

    // Resize box via bottom-right handle
    await dispatchPointerDrag(page, '.hw-box-resize', 90, 45, 'pen', 42);
    await page.waitForTimeout(100);
    const boxAfterResize = await page.evaluate(() => window.__hw.getBoxes()[0]);
    assert.ok(boxAfterResize.width > boxAfterDrag.width + 40, `Expected width increase: ${boxAfterDrag.width} -> ${boxAfterResize.width}`);
    assert.ok(boxAfterResize.fontSize > boxAfterDrag.fontSize, `Expected fontSize scale up: ${boxAfterDrag.fontSize} -> ${boxAfterResize.fontSize}`);

    // Reload and verify box & typed note persisted
    await page.goto(`${baseUrl}/?debug=1`, { waitUntil: 'networkidle' });
    const afterReload = await page.evaluate(() => ({
      boxes: window.__hw.getBoxes(),
      typedValue: document.getElementById('typed-note-textarea').value
    }));
    assert.equal(afterReload.boxes.length, 1);
    assert.equal(afterReload.boxes[0].x, boxAfterResize.x);
    assert.equal(afterReload.boxes[0].y, boxAfterResize.y);
    assert.equal(afterReload.boxes[0].width, boxAfterResize.width);
    assert.equal(afterReload.typedValue, 'apple and 水');

    // Select & delete box
    await page.click('.hw-box');
    await page.click('.hw-box-delete');
    await page.waitForTimeout(80);
    assert.equal((await page.evaluate(() => window.__hw.getBoxes())).length, 0);

    // Re-convert & export 2x PNG via download button
    await page.fill('#tth-textarea', 'The quick brown fox jumps over the lazy dog.\nStay hydrated daily!');
    await page.click('#btn-convert');
    await page.waitForTimeout(120);

    const downloadPromise = page.waitForEvent('download');
    await page.click('#btn-export-png');
    const download = await downloadPromise;
    const pngPath = path.join(SCRATCH_DIR, 'exported-v5-test.png');
    await download.saveAs(pngPath);
    const pngBuf = fs.readFileSync(pngPath);
    assert.ok(pngBuf.length > 10000, `Exported PNG too small: ${pngBuf.length}`);
    // Parse PNG IHDR (width at bytes 16..20, height at 20..24)
    assert.equal(pngBuf.toString('ascii', 12, 16), 'IHDR');
    const pngW = pngBuf.readUInt32BE(16);
    const pngH = pngBuf.readUInt32BE(20);
    assert.equal(pngW, 1640, `Expected 2x logicalWidth 1640, got ${pngW}`);
    assert.ok(pngH >= 1800, `Expected 2x height >= 1800, got ${pngH}`);

    // Verify exported PNG contains actual blue ink pixels
    const pngInkCheck = await page.evaluate(async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
      });
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      let blueInk = 0;
      let darkText = 0;
      for (let i = 0; i < data.length; i += 16) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        if (b - r > 45 && r < 140) blueInk++;
        if (r < 90 && g < 90 && b < 90) darkText++;
      }
      return { blueInk, darkText };
    }, pngBuf.toString('base64'));
    assert.ok(pngInkCheck.blueInk > 500, `Exported PNG must have handwriting blue ink, got ${pngInkCheck.blueInk}`);
    assert.ok(pngInkCheck.darkText > 100, `Exported PNG must have typed comparison text, got ${pngInkCheck.darkText}`);

    // Check settings drawer overflow on 1180x820
    await page.click('#btn-open-settings');
    await page.waitForTimeout(80);
    const settingsOverflow1180 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(settingsOverflow1180, false);
    await page.click('#btn-close-settings');

    // =========================================================================
    // 2. Seed rich realistic state & Capture Desktop/iPad Screenshots
    // =========================================================================
    const richGlyphs = buildRichSampleGlyphs();
    const richNoteText = [
      'Biology Revision — Kidneys',
      'Nephrons filter water, salts & urea.',
      'Drink 6-8 glasses of water daily!'
    ].join('\n');
    const richState = {
      version: 5,
      activeFontId: 'font_1',
      fonts: [
        {
          id: 'font_1',
          name: '日常筆記體',
          glyphs: richGlyphs,
          customChars: ['水'],
          createdAt: 1700000000000
        },
        {
          id: 'font_2',
          name: '英文速寫',
          glyphs: { A: richGlyphs.A, a: richGlyphs.a, e: richGlyphs.e },
          customChars: [],
          createdAt: 1700000001000
        }
      ],
      glyphs: richGlyphs,
      customChars: ['水'],
      settings: {
        penWidth: 5.5,
        fontSize: 28,
        lineHeight: 1.85,
        inkColor: '#1B498A',
        paperStyle: 'lined',
        showMargin: true,
        penOnly: false,
        penDetected: false,
        inferStyle: true
      },
      typedNote: richNoteText,
      showTypedNote: true,
      boxes: []
    };

    await page.evaluate((payload) => {
      localStorage.setItem('my_handwriting_v1', JSON.stringify(payload));
    }, richState);
    await page.goto(`${baseUrl}/?debug=1`, { waitUntil: 'networkidle' });
    await page.fill('#tth-textarea', richNoteText);
    await page.click('#btn-convert');
    await page.waitForTimeout(160);
    await page.evaluate(() => {
      const t = document.getElementById('app-toast');
      if (t) t.hidden = true;
    });

    // Screenshot 1: Box selected state (1180x820)
    await page.screenshot({ path: path.join(PROJECT_ROOT, 'screenshot-v5-box.png') });

    // Deselect box by tapping empty paper for main note overview screenshot
    await page.evaluate(() => {
      const stage = document.getElementById('note-paper-stage');
      stage.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 100, clientY: 500 }));
    });
    await page.waitForTimeout(100);
    await page.screenshot({ path: path.join(PROJECT_ROOT, 'screenshot-v5-note.png') });

    // Screenshot 2: Letter Grid (1180x820)
    await page.click('#btn-quick-edit-font');
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(PROJECT_ROOT, 'screenshot-v5-grid.png') });

    // Screenshot 3: Writing Canvas on 'a' (1180x820)
    await page.click('.glyph-cell[data-char="a"]');
    await page.waitForTimeout(140);
    await page.screenshot({ path: path.join(PROJECT_ROOT, 'screenshot-v5-write.png') });

    await context.close();

    // =========================================================================
    // 3. iPad Portrait (820x1180 DPR=2)
    // =========================================================================
    const portraitCtx = await browser.newContext({
      viewport: { width: 820, height: 1180 },
      deviceScaleFactor: 2
    });
    const portraitPage = await portraitCtx.newPage();
    portraitPage.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    portraitPage.on('pageerror', (err) => {
      pageErrors.push(String(err));
    });

    await portraitPage.goto(`${baseUrl}/?debug=1`, { waitUntil: 'networkidle' });
    await portraitPage.evaluate((payload) => {
      localStorage.setItem('my_handwriting_v1', JSON.stringify(payload));
    }, richState);
    await portraitPage.goto(`${baseUrl}/?debug=1`, { waitUntil: 'networkidle' });
    await portraitPage.waitForTimeout(100);

    const portraitClosedOverflow = await portraitPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    await portraitPage.click('#btn-toggle-panel');
    await portraitPage.waitForTimeout(260);
    const portraitOpenOverflow = await portraitPage.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      panelOpen: document.getElementById('tth-panel').classList.contains('is-open')
    }));
    await portraitPage.click('#btn-convert');
    await portraitPage.waitForTimeout(150);
    const portraitAfterConvert = await portraitPage.evaluate(() => ({
      boxCount: window.__hw.getBoxes().length,
      panelOpen: document.getElementById('tth-panel').classList.contains('is-open')
    }));
    assert.equal(portraitClosedOverflow, false, '820x1180 closed sheet overflow');
    assert.equal(portraitOpenOverflow.overflow, false, '820x1180 open sheet overflow');
    assert.equal(portraitOpenOverflow.panelOpen, true, '820x1180 sheet must open');
    assert.equal(portraitAfterConvert.boxCount, 1, '820x1180 convert must create box');
    assert.equal(portraitAfterConvert.panelOpen, false, '820x1180 sheet should close after convert');
    await portraitCtx.close();

    // =========================================================================
    // 4. Phone (390x844 DPR=2) + screenshot-v5-phone.png
    // =========================================================================
    const phoneCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2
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
    }, richState);
    await phonePage.goto(`${baseUrl}/?debug=1`, { waitUntil: 'networkidle' });
    await phonePage.click('#btn-toggle-panel');
    await phonePage.waitForTimeout(260);
    await phonePage.fill('#tth-textarea', richNoteText);
    await phonePage.click('#btn-convert');
    await phonePage.waitForTimeout(260);

    const phoneClosedOverflow = await phonePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    // Open sheet for phone screenshot so the Text to Handwriting sheet flow is also visible
    await phonePage.click('#btn-toggle-panel');
    await phonePage.waitForTimeout(280);
    await phonePage.evaluate(() => {
      const t = document.getElementById('app-toast');
      if (t) t.hidden = true;
    });
    const phoneOpenOverflow = await phonePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    await phonePage.screenshot({ path: path.join(PROJECT_ROOT, 'screenshot-v5-phone.png') });

    await phonePage.click('#btn-close-panel');
    await phonePage.click('#btn-quick-edit-font');
    await phonePage.waitForTimeout(100);
    const phoneGridOverflow = await phonePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);

    await phonePage.click('.glyph-cell[data-char="a"]');
    await phonePage.waitForTimeout(100);
    const phoneWriteOverflow = await phonePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);

    await phonePage.click('#btn-open-settings');
    await phonePage.waitForTimeout(100);
    const phoneSettingsOverflow = await phonePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);

    assert.equal(phoneClosedOverflow, false, '390x844 notes overflow');
    assert.equal(phoneOpenOverflow, false, '390x844 sheet open overflow');
    assert.equal(phoneGridOverflow, false, '390x844 grid overflow');
    assert.equal(phoneWriteOverflow, false, '390x844 write overflow');
    assert.equal(phoneSettingsOverflow, false, '390x844 settings overflow');
    await phoneCtx.close();

    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join('; ')}`);
    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join('; ')}`);
    assert.equal(externalRequests.length, 0, `Unexpected external requests: ${externalRequests.join(', ')}`);

    console.log('=== v5.0 Automated Verification Results ===');
    console.log(`Console errors: ${consoleErrors.length}, Page errors: ${pageErrors.length}, Blocked Google Fonts: ${blockedFontRequests}, External requests: ${externalRequests.length}`);
    console.log(`Legacy v4 migration: fonts=${migrated.fontsLen}, activeFontId=${migrated.activeFontId}, name="${migrated.fontName}", top-level mirror=[${migrated.mirrorKeys.join(',')}], custom=[${migrated.mirrorCustom.join(',')}]`);
    console.log(`Legacy tiny A-D grid bbox heights (viewBox 100): A=${gridBBox.boxes.A.h.toFixed(1)}, B=${gridBBox.boxes.B.h.toFixed(1)}, C=${gridBBox.boxes.C.h.toFixed(1)}, D=${gridBBox.boxes.D.h.toFixed(1)}`);
    console.log(`Legacy tiny ABCD converted box: ink=${abcdBoxInk.inkCount} px, height=${abcdBoxInk.bboxHeightCss.toFixed(1)} CSS px`);
    console.log(`Pen stroke + Palm rejection: strokesAfterPen=${strokesAfterPen.strokeCount}, penOnly=${strokesAfterPen.penOnly}, strokesAfterTouch=${strokesAfterTouch}`);
    console.log(`Box Convert -> Drag -> Resize: initial=(${boxAfterConvert.box.x},${boxAfterConvert.box.y},${boxAfterConvert.box.width}x${boxAfterConvert.box.height}) -> drag=(${boxAfterDrag.x},${boxAfterDrag.y}) -> resize=(${boxAfterResize.width}x${boxAfterResize.height}, fontSize=${boxAfterResize.fontSize})`);
    console.log(`2x PNG Export: ${pngW}x${pngH}, ${pngBuf.length} bytes, blueInk=${pngInkCheck.blueInk}, darkTyped=${pngInkCheck.darkText}`);
    console.log(`Responsive zero horizontal overflow: 1180x820=PASS, 820x1180(closed/open)=PASS, 390x844(note/sheet/grid/write/settings)=PASS`);
    console.log('ALL V5 ASSERTIONS PASSED.');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
