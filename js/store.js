(function () {
  'use strict';

  const STORAGE_KEY = 'my_handwriting_v1';

  const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const LOWER = 'abcdefghijklmnopqrstuvwxyz'.split('');
  const DIGITS = '0123456789'.split('');
  // All 17 punctuation symbols specified in SPEC.md
  const PUNCT = ['.', ',', '!', '?', "'", '"', '-', ':', ';', '(', ')', '&', '%', '$', '+', '=', '/'];
  const BASE_CHARS = [...UPPER, ...LOWER, ...DIGITS, ...PUNCT];
  const BASE_SET = new Set(BASE_CHARS);

  const DEFAULT_SETTINGS = {
    penWidth: 5,
    fontSize: 28,
    lineHeight: 1.85,
    inkColor: '#1B498A',
    paperStyle: 'lined',
    showMargin: true
  };

  function createEmptyState() {
    return {
      glyphs: {},
      customChars: [],
      settings: { ...DEFAULT_SETTINGS }
    };
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function round4(val) {
    return Math.round(val * 10000) / 10000;
  }

  function normalizeStrokes(strokes) {
    if (!Array.isArray(strokes)) return [];
    const clean = [];
    for (const stroke of strokes) {
      if (!Array.isArray(stroke) || stroke.length === 0) continue;
      const pts = [];
      for (const pt of stroke) {
        if (!pt || typeof pt.x !== 'number' || typeof pt.y !== 'number') continue;
        if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
        const p = typeof pt.p === 'number' && Number.isFinite(pt.p) ? clamp(pt.p, 0.1, 1) : 0.5;
        pts.push({
          x: round4(clamp(pt.x, 0, 1)),
          y: round4(clamp(pt.y, 0, 1)),
          p: round4(p)
        });
      }
      if (pts.length > 0) clean.push(pts);
    }
    return clean;
  }

  function sanitizeCustomChars(list) {
    if (!Array.isArray(list)) return [];
    const out = [];
    const seen = new Set();
    for (const raw of list) {
      if (typeof raw !== 'string') continue;
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const ch = Array.from(trimmed)[0];
      if (!ch || BASE_SET.has(ch) || seen.has(ch)) continue;
      seen.add(ch);
      out.push(ch);
    }
    return out;
  }

  function sanitizeSettings(raw) {
    const s = { ...DEFAULT_SETTINGS };
    if (!raw || typeof raw !== 'object') return s;
    if (typeof raw.penWidth === 'number' && Number.isFinite(raw.penWidth)) {
      s.penWidth = clamp(raw.penWidth, 2, 14);
    }
    if (typeof raw.fontSize === 'number' && Number.isFinite(raw.fontSize)) {
      s.fontSize = clamp(raw.fontSize, 18, 44);
    }
    if (typeof raw.lineHeight === 'number' && Number.isFinite(raw.lineHeight)) {
      s.lineHeight = clamp(raw.lineHeight, 1.4, 2.5);
    }
    if (typeof raw.inkColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.inkColor)) {
      s.inkColor = raw.inkColor;
    }
    if (raw.paperStyle === 'lined' || raw.paperStyle === 'grid' || raw.paperStyle === 'blank') {
      s.paperStyle = raw.paperStyle;
    }
    if (typeof raw.showMargin === 'boolean') {
      s.showMargin = raw.showMargin;
    }
    return s;
  }

  function loadState() {
    const fallback = createEmptyState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;

      const customChars = sanitizeCustomChars(parsed.customChars);
      const settings = sanitizeSettings(parsed.settings);
      const glyphs = {};

      if (parsed.glyphs && typeof parsed.glyphs === 'object') {
        for (const [char, entry] of Object.entries(parsed.glyphs)) {
          if (typeof char !== 'string' || Array.from(char).length !== 1) continue;
          if (!entry || typeof entry !== 'object') continue;
          const strokes = normalizeStrokes(entry.strokes);
          if (strokes.length === 0) continue;
          glyphs[char] = {
            strokes,
            updatedAt: typeof entry.updatedAt === 'number' ? entry.updatedAt : Date.now()
          };
        }
      }

      return { glyphs, customChars, settings };
    } catch (err) {
      return fallback;
    }
  }

  function saveState(state) {
    try {
      const payload = JSON.stringify({
        glyphs: state.glyphs,
        customChars: state.customChars,
        settings: state.settings
      });
      localStorage.setItem(STORAGE_KEY, payload);
      return { ok: true, bytes: payload.length };
    } catch (err) {
      return { ok: false, error: err && err.name ? err.name : 'StorageError' };
    }
  }

  function validateImportData(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      return { valid: false, error: 'JSON 格式不正確' };
    }
    if (!obj.glyphs || typeof obj.glyphs !== 'object' || Array.isArray(obj.glyphs)) {
      return { valid: false, error: '缺少有效的 glyphs 資料' };
    }

    const glyphs = {};
    let glyphCount = 0;
    for (const [char, entry] of Object.entries(obj.glyphs)) {
      if (typeof char !== 'string' || Array.from(char).length !== 1) continue;
      if (!entry || typeof entry !== 'object') continue;
      const strokes = normalizeStrokes(entry.strokes);
      if (strokes.length === 0) continue;
      glyphs[char] = {
        strokes,
        updatedAt: typeof entry.updatedAt === 'number' ? entry.updatedAt : Date.now()
      };
      glyphCount++;
    }

    const customChars = sanitizeCustomChars(obj.customChars);
    // Also register any non-base glyph characters into customChars so they stay reachable
    const customSet = new Set(customChars);
    for (const ch of Object.keys(glyphs)) {
      if (!BASE_SET.has(ch) && !customSet.has(ch)) {
        customSet.add(ch);
        customChars.push(ch);
      }
    }

    if (glyphCount === 0 && customChars.length === 0) {
      return { valid: false, error: '檔案入面冇任何有效字跡或自訂字元' };
    }

    return {
      valid: true,
      data: {
        glyphs,
        customChars,
        settings: obj.settings ? sanitizeSettings(obj.settings) : null
      }
    };
  }

  function getCategory(char) {
    if (UPPER.includes(char)) return 'upper';
    if (LOWER.includes(char)) return 'lower';
    if (DIGITS.includes(char)) return 'digit';
    if (PUNCT.includes(char)) return 'punct';
    return 'custom';
  }

  function getCategoryLabel(char) {
    const cat = getCategory(char);
    switch (cat) {
      case 'upper': return '大楷英文字母';
      case 'lower': return '細楷英文字母';
      case 'digit': return '數字';
      case 'punct': return '標點符號';
      default: return '自訂字元';
    }
  }

  function getAllChars(state) {
    return [...BASE_CHARS, ...(state.customChars || [])];
  }

  function computeGlyphBounds(strokes) {
    if (!Array.isArray(strokes) || strokes.length === 0) {
      return { minX: 0.25, maxX: 0.75, minY: 0.22, maxY: 0.78 };
    }
    let minX = 1;
    let maxX = 0;
    let minY = 1;
    let maxY = 0;
    let count = 0;

    for (const stroke of strokes) {
      for (const pt of stroke) {
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
        count++;
      }
    }

    if (count === 0) {
      return { minX: 0.25, maxX: 0.75, minY: 0.22, maxY: 0.78 };
    }
    return { minX, maxX, minY, maxY };
  }

  function drawStrokesCanvas(ctx, strokes, boxX, boxY, boxW, boxH, options) {
    if (!Array.isArray(strokes) || strokes.length === 0) return;
    const opts = options || {};
    const color = opts.color || '#1E3A5F';
    const baseWidth = typeof opts.baseWidth === 'number' ? opts.baseWidth : 4;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.fillStyle = color;
    ctx.strokeStyle = color;

    for (const stroke of strokes) {
      if (!Array.isArray(stroke) || stroke.length === 0) continue;

      if (stroke.length === 1) {
        const pt = stroke[0];
        const px = boxX + pt.x * boxW;
        const py = boxY + pt.y * boxH;
        const r = Math.max(0.8, (baseWidth * (0.55 + 0.85 * (pt.p || 0.5))) / 2);
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      // Draw variable-width smooth quadratic segments using midpoints
      let prevMidX = boxX + stroke[0].x * boxW;
      let prevMidY = boxY + stroke[0].y * boxH;

      for (let i = 1; i < stroke.length; i++) {
        const curr = stroke[i];
        const prev = stroke[i - 1];
        const cx = boxX + prev.x * boxW;
        const cy = boxY + prev.y * boxH;
        const nx = boxX + curr.x * boxW;
        const ny = boxY + curr.y * boxH;

        const isLast = i === stroke.length - 1;
        const midX = isLast ? nx : (cx + nx) / 2;
        const midY = isLast ? ny : (cy + ny) / 2;

        const pressure = ((prev.p || 0.5) + (curr.p || 0.5)) / 2;
        ctx.lineWidth = Math.max(1, baseWidth * (0.52 + 0.88 * pressure));
        ctx.beginPath();
        ctx.moveTo(prevMidX, prevMidY);
        ctx.quadraticCurveTo(cx, cy, midX, midY);
        ctx.stroke();

        prevMidX = midX;
        prevMidY = midY;
      }
    }

    ctx.restore();
  }

  function strokesToSvgHtml(strokes, inkColor) {
    const color = inkColor || '#1E3A5F';
    if (!Array.isArray(strokes) || strokes.length === 0) return '';

    const parts = [];
    for (const stroke of strokes) {
      if (!Array.isArray(stroke) || stroke.length === 0) continue;
      if (stroke.length === 1) {
        const x = (stroke[0].x * 100).toFixed(2);
        const y = (stroke[0].y * 100).toFixed(2);
        parts.push(`<circle cx="${x}" cy="${y}" r="2.8" fill="${color}" />`);
        continue;
      }

      const p0x = (stroke[0].x * 100).toFixed(2);
      const p0y = (stroke[0].y * 100).toFixed(2);
      let d = `M ${p0x} ${p0y}`;

      for (let i = 1; i < stroke.length; i++) {
        const prev = stroke[i - 1];
        const curr = stroke[i];
        const cx = prev.x * 100;
        const cy = prev.y * 100;
        const nx = curr.x * 100;
        const ny = curr.y * 100;
        const isLast = i === stroke.length - 1;
        const mx = isLast ? nx : (cx + nx) / 2;
        const my = isLast ? ny : (cy + ny) / 2;
        d += ` Q ${cx.toFixed(2)} ${cy.toFixed(2)} ${mx.toFixed(2)} ${my.toFixed(2)}`;
      }

      parts.push(
        `<path d="${d}" fill="none" stroke="${color}" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round" />`
      );
    }

    return `<svg class="glyph-cell-svg" viewBox="0 0 100 100" aria-hidden="true">${parts.join('')}</svg>`;
  }

  window.HW = window.HW || {};
  window.HW.Store = {
    STORAGE_KEY,
    UPPER,
    LOWER,
    DIGITS,
    PUNCT,
    BASE_CHARS,
    BASE_SET,
    DEFAULT_SETTINGS,
    loadState,
    saveState,
    normalizeStrokes,
    validateImportData,
    getCategory,
    getCategoryLabel,
    getAllChars,
    computeGlyphBounds,
    drawStrokesCanvas,
    strokesToSvgHtml
  };
})();
