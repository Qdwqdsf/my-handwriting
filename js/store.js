(function () {
  'use strict';

  const STORAGE_KEY = 'my_handwriting_v1';

  const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const LOWER = 'abcdefghijklmnopqrstuvwxyz'.split('');
  const DIGITS = '0123456789'.split('');
  // All 17 punctuation symbols specified in SPEC.md
  const PUNCT = ['.', ',', '!', '?', "'", '"', '-', ':', ';', '(', ')', '&', '%', '$', '+', '=', '/'];
  const BASE_CHARS = [...LOWER, ...UPPER, ...DIGITS, ...PUNCT];
  const BASE_SET = new Set(BASE_CHARS);

  const GROUPS = [
    { key: 'lower', label: 'a–z 細楷', chars: LOWER },
    { key: 'upper', label: 'A–Z 大楷', chars: UPPER },
    { key: 'digit', label: '0–9 數字', chars: DIGITS },
    { key: 'punct', label: '標點符號', chars: PUNCT }
  ];

  const DEFAULT_TYPED_NOTE = [
    'The kidneys are two bean-shaped organs located below the rib cage.',
    'Each kidney contains about 1 million tiny filtering units called nephrons!',
    'Stay hydrated (6-8 glasses of water) to keep your kidneys healthy.'
  ].join('\n');

  const DEFAULT_SETTINGS = {
    penWidth: 5,
    fontSize: 28,
    lineHeight: 1.85,
    inkColor: '#1B498A',
    paperStyle: 'lined',
    showMargin: true,
    penOnly: false,
    penDetected: false,
    inferStyle: true
  };

  function createEmptyFont(id, name, createdAt) {
    return {
      id: id || 'font_1',
      name: name || '我嘅字型 1',
      glyphs: {},
      customChars: [],
      createdAt: typeof createdAt === 'number' ? createdAt : Date.now()
    };
  }

  function createEmptyState() {
    const firstFont = createEmptyFont('font_1', '我嘅字型 1');
    return {
      version: 5,
      activeFontId: firstFont.id,
      fonts: [firstFont],
      glyphs: firstFont.glyphs,
      customChars: firstFont.customChars,
      settings: { ...DEFAULT_SETTINGS },
      typedNote: DEFAULT_TYPED_NOTE,
      showTypedNote: true,
      boxes: []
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
    if (typeof raw.penOnly === 'boolean') {
      s.penOnly = raw.penOnly;
    }
    if (typeof raw.penDetected === 'boolean') {
      s.penDetected = raw.penDetected;
    }
    if (typeof raw.inferStyle === 'boolean') {
      s.inferStyle = raw.inferStyle;
    }
    return s;
  }

  function sanitizeGlyphMap(raw) {
    const glyphs = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return glyphs;
    for (const [char, entry] of Object.entries(raw)) {
      if (typeof char !== 'string' || Array.from(char).length !== 1) continue;
      if (!entry || typeof entry !== 'object') continue;
      const strokes = normalizeStrokes(entry.strokes);
      if (strokes.length === 0) continue;
      glyphs[char] = {
        strokes,
        updatedAt: typeof entry.updatedAt === 'number' ? entry.updatedAt : Date.now()
      };
      if (typeof entry.penWidth === 'number' && Number.isFinite(entry.penWidth)) {
        glyphs[char].penWidth = clamp(entry.penWidth, 2, 14);
      }
    }
    return glyphs;
  }

  function sanitizeFont(raw, fallbackIdx) {
    const idx = typeof fallbackIdx === 'number' ? fallbackIdx : 1;
    const obj = raw && typeof raw === 'object' ? raw : {};
    const id = typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim().slice(0, 64)
      : `font_${idx}_${Date.now()}`;
    const name = typeof obj.name === 'string' && obj.name.trim()
      ? obj.name.trim().slice(0, 40)
      : `我嘅字型 ${idx}`;
    const glyphs = sanitizeGlyphMap(obj.glyphs);
    const customChars = sanitizeCustomChars(obj.customChars);
    const customSet = new Set(customChars);
    for (const ch of Object.keys(glyphs)) {
      if (!BASE_SET.has(ch) && !customSet.has(ch)) {
        customSet.add(ch);
        customChars.push(ch);
      }
    }
    return {
      id,
      name,
      glyphs,
      customChars,
      createdAt: typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? obj.createdAt : Date.now()
    };
  }

  function sanitizeBoxes(rawBoxes, settings) {
    if (!Array.isArray(rawBoxes)) return [];
    const s = settings || DEFAULT_SETTINGS;
    const out = [];
    const seenIds = new Set();
    for (let i = 0; i < rawBoxes.length; i++) {
      const b = rawBoxes[i];
      if (!b || typeof b !== 'object') continue;
      if (typeof b.text !== 'string' || !b.text.trim()) continue;
      let id = typeof b.id === 'string' && b.id.trim() ? b.id.trim().slice(0, 64) : `box_${i + 1}`;
      if (seenIds.has(id)) id = `${id}_${i}`;
      seenIds.add(id);

      const x = typeof b.x === 'number' && Number.isFinite(b.x) ? clamp(b.x, 0, 700) : 412;
      const y = typeof b.y === 'number' && Number.isFinite(b.y) ? clamp(b.y, 0, 4000) : 26;
      const width = typeof b.width === 'number' && Number.isFinite(b.width) ? clamp(b.width, 120, 800) : 376;
      const height = typeof b.height === 'number' && Number.isFinite(b.height) ? clamp(b.height, 56, 2000) : 160;
      const fontSize = typeof b.fontSize === 'number' && Number.isFinite(b.fontSize) ? clamp(b.fontSize, 14, 72) : s.fontSize;
      const lineHeight = typeof b.lineHeight === 'number' && Number.isFinite(b.lineHeight) ? clamp(b.lineHeight, 1.3, 2.5) : s.lineHeight;
      const inkColor = typeof b.inkColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(b.inkColor) ? b.inkColor : null;
      const fontId = typeof b.fontId === 'string' && b.fontId.trim() ? b.fontId.trim() : null;

      out.push({
        id,
        text: b.text,
        fontId,
        x: Math.round(x),
        y: Math.round(y),
        width: Math.round(width),
        height: Math.round(height),
        fontSize: Math.round(fontSize * 10) / 10,
        lineHeight: Math.round(lineHeight * 100) / 100,
        inkColor
      });
    }
    return out;
  }

  function getActiveFont(state) {
    if (!state || !Array.isArray(state.fonts) || state.fonts.length === 0) return null;
    return state.fonts.find((f) => f.id === state.activeFontId) || state.fonts[0];
  }

  function getFontById(state, fontId) {
    if (!state || !Array.isArray(state.fonts) || state.fonts.length === 0) return null;
    if (fontId) {
      const found = state.fonts.find((f) => f.id === fontId);
      if (found) return found;
    }
    return getActiveFont(state);
  }

  function syncActiveFontMirror(state) {
    if (!state) return state;
    if (!Array.isArray(state.fonts) || state.fonts.length === 0) {
      const first = createEmptyFont('font_1', '我嘅字型 1');
      if (state.glyphs && typeof state.glyphs === 'object') {
        first.glyphs = sanitizeGlyphMap(state.glyphs);
      }
      if (Array.isArray(state.customChars)) {
        first.customChars = sanitizeCustomChars(state.customChars);
      }
      state.fonts = [first];
    }
    const active = getActiveFont(state) || state.fonts[0];
    state.activeFontId = active.id;
    state.glyphs = active.glyphs;
    state.customChars = active.customChars;
    return state;
  }

  function setActiveFont(state, fontId) {
    if (!state || !Array.isArray(state.fonts)) return false;
    const found = state.fonts.find((f) => f.id === fontId);
    if (!found) return false;
    state.activeFontId = found.id;
    syncActiveFontMirror(state);
    return true;
  }

  function createFont(state, name) {
    if (!state) return null;
    if (!Array.isArray(state.fonts)) state.fonts = [];
    const existingIds = new Set(state.fonts.map((f) => f.id));
    let n = state.fonts.length + 1;
    let id = `font_${Date.now()}_${n}`;
    while (existingIds.has(id)) {
      n++;
      id = `font_${Date.now()}_${n}`;
    }
    const cleanName = typeof name === 'string' && name.trim()
      ? name.trim().slice(0, 40)
      : `我嘅字型 ${state.fonts.length + 1}`;
    const font = createEmptyFont(id, cleanName);
    state.fonts.push(font);
    state.activeFontId = font.id;
    syncActiveFontMirror(state);
    return font;
  }

  function renameFont(state, fontId, newName) {
    const font = getFontById(state, fontId);
    if (!font) return false;
    const trimmed = typeof newName === 'string' ? newName.trim().slice(0, 40) : '';
    if (!trimmed) return false;
    font.name = trimmed;
    return true;
  }

  function deleteFont(state, fontId) {
    if (!state || !Array.isArray(state.fonts) || state.fonts.length <= 1) {
      return { ok: false, error: '最少要保留一個字型' };
    }
    const idx = state.fonts.findIndex((f) => f.id === fontId);
    if (idx < 0) return { ok: false, error: '搵唔到該字型' };
    state.fonts.splice(idx, 1);
    if (state.activeFontId === fontId) {
      state.activeFontId = state.fonts[0].id;
    }
    syncActiveFontMirror(state);
    return { ok: true };
  }

  function loadState() {
    const fallback = createEmptyState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;

      const settings = sanitizeSettings(parsed.settings);
      let fonts = [];
      let activeFontId = null;
      let migratedFromLegacy = false;

      if (Array.isArray(parsed.fonts) && parsed.fonts.length > 0) {
        const usedIds = new Set();
        for (let i = 0; i < parsed.fonts.length; i++) {
          const f = sanitizeFont(parsed.fonts[i], i + 1);
          if (usedIds.has(f.id)) f.id = `${f.id}_${i + 1}`;
          usedIds.add(f.id);
          fonts.push(f);
        }
        activeFontId = typeof parsed.activeFontId === 'string' && usedIds.has(parsed.activeFontId)
          ? parsed.activeFontId
          : fonts[0].id;

        // Round-trip safety if v4 overwrote top-level glyphs on single-font store
        if (fonts.length === 1 && Object.keys(fonts[0].glyphs).length === 0 && parsed.glyphs) {
          const legacyGlyphs = sanitizeGlyphMap(parsed.glyphs);
          if (Object.keys(legacyGlyphs).length > 0) {
            fonts[0].glyphs = legacyGlyphs;
            const cSet = new Set(fonts[0].customChars);
            for (const ch of sanitizeCustomChars(parsed.customChars)) {
              if (!cSet.has(ch)) {
                cSet.add(ch);
                fonts[0].customChars.push(ch);
              }
            }
            for (const ch of Object.keys(legacyGlyphs)) {
              if (!BASE_SET.has(ch) && !cSet.has(ch)) {
                cSet.add(ch);
                fonts[0].customChars.push(ch);
              }
            }
          }
        }
      } else {
        // Legacy v1-v4 migration into fonts[0]
        const glyphs = sanitizeGlyphMap(parsed.glyphs);
        const customChars = sanitizeCustomChars(parsed.customChars);
        const customSet = new Set(customChars);
        for (const ch of Object.keys(glyphs)) {
          if (!BASE_SET.has(ch) && !customSet.has(ch)) {
            customSet.add(ch);
            customChars.push(ch);
          }
        }
        fonts = [{
          id: 'font_1',
          name: '我嘅字型 1',
          glyphs,
          customChars,
          createdAt: Date.now()
        }];
        activeFontId = 'font_1';
        migratedFromLegacy = true;
      }

      const state = {
        version: 5,
        activeFontId,
        fonts,
        glyphs: {},
        customChars: [],
        settings,
        typedNote: typeof parsed.typedNote === 'string' ? parsed.typedNote : DEFAULT_TYPED_NOTE,
        showTypedNote: typeof parsed.showTypedNote === 'boolean' ? parsed.showTypedNote : true,
        boxes: sanitizeBoxes(parsed.boxes, settings)
      };

      syncActiveFontMirror(state);
      if (migratedFromLegacy) {
        saveState(state);
      }
      return state;
    } catch (err) {
      return fallback;
    }
  }

  function saveState(state) {
    try {
      syncActiveFontMirror(state);
      const payload = JSON.stringify({
        version: 5,
        activeFontId: state.activeFontId,
        fonts: state.fonts,
        // Keep top-level mirror of active font for v4 backward compatibility
        glyphs: state.glyphs,
        customChars: state.customChars,
        settings: state.settings,
        typedNote: typeof state.typedNote === 'string' ? state.typedNote : '',
        showTypedNote: typeof state.showTypedNote === 'boolean' ? state.showTypedNote : true,
        boxes: Array.isArray(state.boxes) ? state.boxes : []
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

    const settings = obj.settings ? sanitizeSettings(obj.settings) : null;

    if (Array.isArray(obj.fonts) && obj.fonts.length > 0) {
      const fonts = [];
      const usedIds = new Set();
      let totalGlyphs = 0;
      let totalCustom = 0;
      for (let i = 0; i < obj.fonts.length; i++) {
        const f = sanitizeFont(obj.fonts[i], i + 1);
        if (usedIds.has(f.id)) f.id = `${f.id}_${i + 1}`;
        usedIds.add(f.id);
        totalGlyphs += Object.keys(f.glyphs).length;
        totalCustom += f.customChars.length;
        fonts.push(f);
      }
      const activeFontId = typeof obj.activeFontId === 'string' && usedIds.has(obj.activeFontId)
        ? obj.activeFontId
        : fonts[0].id;
      const activeFont = fonts.find((f) => f.id === activeFontId) || fonts[0];
      const boxes = Array.isArray(obj.boxes) ? sanitizeBoxes(obj.boxes, settings || DEFAULT_SETTINGS) : null;

      return {
        valid: true,
        data: {
          isMultiFont: true,
          fonts,
          activeFontId,
          glyphs: activeFont.glyphs,
          customChars: activeFont.customChars,
          totalGlyphs,
          totalCustom,
          settings,
          typedNote: typeof obj.typedNote === 'string' ? obj.typedNote : null,
          showTypedNote: typeof obj.showTypedNote === 'boolean' ? obj.showTypedNote : null,
          boxes
        }
      };
    }

    if (!obj.glyphs || typeof obj.glyphs !== 'object' || Array.isArray(obj.glyphs)) {
      return { valid: false, error: '缺少有效的 glyphs 或 fonts 資料' };
    }

    const glyphs = sanitizeGlyphMap(obj.glyphs);
    const glyphCount = Object.keys(glyphs).length;
    const customChars = sanitizeCustomChars(obj.customChars);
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
        isMultiFont: false,
        fonts: null,
        activeFontId: null,
        glyphs,
        customChars,
        totalGlyphs: glyphCount,
        totalCustom: customChars.length,
        settings,
        typedNote: null,
        showTypedNote: null,
        boxes: null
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

  function getAllChars(state, font) {
    const target = font || getActiveFont(state) || state || {};
    return [...LOWER, ...UPPER, ...DIGITS, ...PUNCT, ...(target.customChars || [])];
  }

  function computeGlyphMetrics(strokes) {
    if (!Array.isArray(strokes) || strokes.length === 0) {
      return {
        minX: 0.25,
        maxX: 0.75,
        minY: 0.22,
        maxY: 0.78,
        width: 0.5,
        height: 0.56,
        maxDim: 0.56,
        pathLength: 0,
        pointCount: 0,
        strokeCount: 0,
        isEmpty: true
      };
    }

    let minX = 1;
    let maxX = 0;
    let minY = 1;
    let maxY = 0;
    let pointCount = 0;
    let strokeCount = 0;
    let pathLength = 0;

    for (const stroke of strokes) {
      if (!Array.isArray(stroke) || stroke.length === 0) continue;
      strokeCount++;
      for (let i = 0; i < stroke.length; i++) {
        const pt = stroke[i];
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
        pointCount++;
        if (i > 0) {
          const prev = stroke[i - 1];
          pathLength += Math.hypot(pt.x - prev.x, pt.y - prev.y);
        }
      }
    }

    if (pointCount === 0) {
      return {
        minX: 0.25,
        maxX: 0.75,
        minY: 0.22,
        maxY: 0.78,
        width: 0.5,
        height: 0.56,
        maxDim: 0.56,
        pathLength: 0,
        pointCount: 0,
        strokeCount: 0,
        isEmpty: true
      };
    }

    const width = Math.max(0, maxX - minX);
    const height = Math.max(0, maxY - minY);
    return {
      minX,
      maxX,
      minY,
      maxY,
      width,
      height,
      maxDim: Math.max(width, height),
      pathLength,
      pointCount,
      strokeCount,
      isEmpty: false
    };
  }

  function computeGlyphBounds(strokes) {
    const m = computeGlyphMetrics(strokes);
    return { minX: m.minX, maxX: m.maxX, minY: m.minY, maxY: m.maxY };
  }

  function isTruncatedGlyph(strokes) {
    const m = computeGlyphMetrics(strokes);
    return !m.isEmpty && m.maxDim < 0.10 && m.pathLength < 0.30;
  }

  function getCharFitSpec(char, mode) {
    const isGrid = mode !== 'notes';
    const baseY = isGrid ? 0.82 : 0.78;
    const capH = isGrid ? 0.70 : 0.68;
    const maxW = isGrid ? 0.84 : 1.15;

    if (!char || UPPER.includes(char) || DIGITS.includes(char)) {
      return { targetH: capH, targetBottom: baseY, alignV: 'bottom', maxW };
    }

    if (ASCENDER_LOWER.has(char)) {
      return {
        targetH: char === 't' ? capH * 0.86 : capH * 0.96,
        targetBottom: baseY,
        alignV: 'bottom',
        maxW
      };
    }

    if (DESCENDER_LOWER.has(char)) {
      return {
        targetH: char === 'j' ? capH * 1.0 : capH * 0.92,
        targetBottom: Math.min(0.97, baseY + capH * 0.30),
        alignV: 'bottom',
        maxW
      };
    }

    if (char === 'i') {
      return { targetH: capH * 0.82, targetBottom: baseY, alignV: 'bottom', maxW };
    }

    if (XHEIGHT_LOWER.has(char)) {
      return { targetH: capH * 0.64, targetBottom: baseY, alignV: 'bottom', maxW };
    }

    if (PUNCT_SET.has(char)) {
      if (char === '.') {
        return { targetH: capH * 0.20, targetBottom: baseY, alignV: 'bottom', maxW: capH * 0.25 };
      }
      if (char === ',') {
        return { targetH: capH * 0.28, targetBottom: Math.min(0.95, baseY + capH * 0.10), alignV: 'bottom', maxW: capH * 0.30 };
      }
      if (char === "'" || char === '"') {
        return { targetH: capH * 0.30, targetTop: Math.max(0.06, baseY - capH), alignV: 'top', maxW: capH * 0.45 };
      }
      if (char === '-') {
        return { targetH: capH * 0.18, centerY: baseY - capH * 0.34, alignV: 'middle', maxW: capH * 0.50, fitByMaxDim: true };
      }
      if (char === '+' || char === '=') {
        return { targetH: capH * 0.52, centerY: baseY - capH * 0.34, alignV: 'middle', maxW: capH * 0.60 };
      }
      if (char === ':' || char === ';') {
        return {
          targetH: capH * 0.55,
          targetBottom: char === ';' ? Math.min(0.94, baseY + capH * 0.08) : baseY,
          alignV: 'bottom',
          maxW: capH * 0.40
        };
      }
      return { targetH: capH * 0.92, targetBottom: baseY, alignV: 'bottom', maxW };
    }

    // CJK or custom characters
    return {
      targetH: capH * 1.02,
      targetBottom: Math.min(0.94, baseY + capH * 0.05),
      alignV: 'bottom',
      maxW: Math.min(isGrid ? 0.86 : 1.05, capH * 1.12)
    };
  }

  function computeFitTransform(strokes, char, boxX, boxY, boxW, boxH, opts) {
    const m = computeGlyphMetrics(strokes);
    const options = opts || {};
    const mode = options.mode || 'grid';
    const alignX = options.alignX || 'center';
    const spec = getCharFitSpec(char || 'A', mode);

    const MIN_SCALE = 0.45;
    const MAX_UPSCALE = 6.5;

    let scale = 1.0;
    if (m.maxDim < 0.012) {
      scale = 1.0;
    } else if (spec.fitByMaxDim) {
      if (m.width > m.height * 2) {
        scale = clamp(spec.maxW / Math.max(m.width, 0.001), MIN_SCALE, MAX_UPSCALE);
      } else {
        const sX = spec.maxW / Math.max(m.width, 0.001);
        const sY = spec.targetH / Math.max(m.height, 0.001);
        scale = clamp(Math.min(sX, sY), MIN_SCALE, MAX_UPSCALE);
      }
    } else {
      const scaleY = m.height > 0.005 ? spec.targetH / m.height : MAX_UPSCALE;
      const scaleX = m.width > 0.005 ? spec.maxW / m.width : MAX_UPSCALE;
      scale = clamp(Math.min(scaleX, scaleY), MIN_SCALE, MAX_UPSCALE);
    }

    const normW = m.width * scale;
    const normH = m.height * scale;

    let drawTop;
    if (spec.alignV === 'top') {
      drawTop = spec.targetTop;
    } else if (spec.alignV === 'middle') {
      drawTop = spec.centerY - normH / 2;
    } else {
      drawTop = spec.targetBottom - normH;
    }

    if (mode !== 'notes') {
      if (drawTop < 0.06) drawTop = 0.06;
      if (drawTop + normH > 0.94) drawTop = Math.max(0.06, 0.94 - normH);
    } else {
      if (drawTop < -0.15) drawTop = -0.15;
      if (drawTop + normH > 1.15) drawTop = Math.max(-0.15, 1.15 - normH);
    }

    const drawLeft = alignX === 'left' ? 0 : (1 - normW) / 2;
    const strokeScale = clamp(Math.pow(scale, 0.12), 0.85, 1.25);

    const mapX = (x) => boxX + (drawLeft + (x - m.minX) * scale) * boxW;
    const mapY = (y) => boxY + (drawTop + (y - m.minY) * scale) * boxH;

    return {
      scale,
      strokeScale,
      drawLeft,
      drawTop,
      normW,
      normH,
      fittedWidth: normW * boxW,
      fittedHeight: normH * boxH,
      drawMinX: boxX + drawLeft * boxW,
      drawMaxX: boxX + (drawLeft + normW) * boxW,
      drawMinY: boxY + drawTop * boxH,
      drawMaxY: boxY + (drawTop + normH) * boxH,
      mapX,
      mapY,
      metrics: m
    };
  }

  function drawStrokesCanvas(ctx, strokes, boxX, boxY, boxW, boxH, options) {
    if (!Array.isArray(strokes) || strokes.length === 0) return;
    const opts = options || {};
    const color = opts.color || '#1E3A5F';
    const rawBaseWidth = typeof opts.baseWidth === 'number' ? opts.baseWidth : 4;
    const useFit = Boolean(opts.fit);

    let mapX;
    let mapY;
    let baseWidth = rawBaseWidth;

    if (useFit) {
      const tf = computeFitTransform(strokes, opts.char, boxX, boxY, boxW, boxH, {
        mode: opts.fitMode || 'grid',
        alignX: opts.alignX || 'center'
      });
      mapX = tf.mapX;
      mapY = tf.mapY;
      baseWidth = Math.max(opts.minWidth || 1.3, rawBaseWidth * tf.strokeScale);
    } else {
      mapX = (x) => boxX + x * boxW;
      mapY = (y) => boxY + y * boxH;
    }

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.fillStyle = color;
    ctx.strokeStyle = color;

    for (const stroke of strokes) {
      if (!Array.isArray(stroke) || stroke.length === 0) continue;

      if (stroke.length === 1) {
        const pt = stroke[0];
        const px = mapX(pt.x);
        const py = mapY(pt.y);
        const r = Math.max(0.8, (baseWidth * (0.55 + 0.85 * (pt.p || 0.5))) / 2);
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      // Draw variable-width smooth quadratic segments using midpoints
      let prevMidX = mapX(stroke[0].x);
      let prevMidY = mapY(stroke[0].y);

      for (let i = 1; i < stroke.length; i++) {
        const curr = stroke[i];
        const prev = stroke[i - 1];
        const cx = mapX(prev.x);
        const cy = mapY(prev.y);
        const nx = mapX(curr.x);
        const ny = mapY(curr.y);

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

  function strokesToSvgHtml(strokes, inkColor, options) {
    const color = inkColor || '#1E3A5F';
    if (!Array.isArray(strokes) || strokes.length === 0) return '';
    const opts = options || {};
    const useFit = opts.fit !== false;

    let mapX;
    let mapY;
    let strokeW = 5.2;
    let dotR = 2.8;

    if (useFit) {
      const tf = computeFitTransform(strokes, opts.char || 'A', 0, 0, 100, 100, {
        mode: 'grid',
        alignX: 'center'
      });
      mapX = tf.mapX;
      mapY = tf.mapY;
      const penFactor = typeof opts.penWidth === 'number' && Number.isFinite(opts.penWidth)
        ? clamp(opts.penWidth / 5, 0.68, 1.55)
        : 1;
      const cjkFactor = opts.char && isCJKChar(opts.char) ? 0.82 : 1;
      strokeW = clamp(4.6 * penFactor * cjkFactor * tf.strokeScale, 2.8, 7.8);
      dotR = Math.max(1.8, strokeW / 2);
    } else {
      mapX = (x) => x * 100;
      mapY = (y) => y * 100;
    }

    const parts = [];
    for (const stroke of strokes) {
      if (!Array.isArray(stroke) || stroke.length === 0) continue;
      if (stroke.length === 1) {
        const x = mapX(stroke[0].x).toFixed(2);
        const y = mapY(stroke[0].y).toFixed(2);
        parts.push(`<circle cx="${x}" cy="${y}" r="${dotR.toFixed(2)}" fill="${color}" />`);
        continue;
      }

      const p0x = mapX(stroke[0].x).toFixed(2);
      const p0y = mapY(stroke[0].y).toFixed(2);
      let d = `M ${p0x} ${p0y}`;

      for (let i = 1; i < stroke.length; i++) {
        const prev = stroke[i - 1];
        const curr = stroke[i];
        const cx = mapX(prev.x);
        const cy = mapY(prev.y);
        const nx = mapX(curr.x);
        const ny = mapY(curr.y);
        const isLast = i === stroke.length - 1;
        const mx = isLast ? nx : (cx + nx) / 2;
        const my = isLast ? ny : (cy + ny) / 2;
        d += ` Q ${cx.toFixed(2)} ${cy.toFixed(2)} ${mx.toFixed(2)} ${my.toFixed(2)}`;
      }

      parts.push(
        `<path d="${d}" fill="none" stroke="${color}" stroke-width="${strokeW.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" />`
      );
    }

    return `<svg class="glyph-cell-svg" viewBox="0 0 100 100" aria-hidden="true">${parts.join('')}</svg>`;
  }

  const ASCENDER_LOWER = new Set(['b', 'd', 'f', 'h', 'k', 'l', 't']);
  const DESCENDER_LOWER = new Set(['g', 'j', 'p', 'q', 'y']);
  const XHEIGHT_LOWER = new Set(['a', 'c', 'e', 'm', 'n', 'o', 'r', 's', 'u', 'v', 'w', 'x', 'z']);
  const NARROW_CHARS = new Set(['I', 'i', 'l', 'j', '1', '!', '|', 't', 'f', 'r']);
  const WIDE_CHARS = new Set(['M', 'W', 'm', 'w']);
  const PUNCT_SET = new Set(PUNCT);

  function isCJKChar(ch) {
    const code = ch.codePointAt(0) || 0;
    return (
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3400 && code <= 0x4dbf) ||
      (code >= 0x3000 && code <= 0x303f) ||
      (code >= 0xff00 && code <= 0xffef)
    );
  }

  function splitMonotonicYRuns(stroke) {
    if (!Array.isArray(stroke) || stroke.length < 2) return [];
    const runs = [];
    let current = [stroke[0]];
    let dir = 0; // 1 = down, -1 = up
    let extremumY = stroke[0].y;

    for (let i = 1; i < stroke.length; i++) {
      const pt = stroke[i];
      const prev = current[current.length - 1];
      const dy = pt.y - prev.y;

      if (dir === 0) {
        current.push(pt);
        if (Math.abs(pt.y - current[0].y) >= 0.03) {
          dir = pt.y > current[0].y ? 1 : -1;
          extremumY = pt.y;
        }
        continue;
      }

      if (dir === 1) {
        if (pt.y > extremumY) extremumY = pt.y;
        if (pt.y < extremumY - 0.03 && dy < 0) {
          if (current.length >= 2) runs.push(current);
          current = [prev, pt];
          dir = -1;
          extremumY = pt.y;
        } else {
          current.push(pt);
        }
      } else {
        if (pt.y < extremumY) extremumY = pt.y;
        if (pt.y > extremumY + 0.03 && dy > 0) {
          if (current.length >= 2) runs.push(current);
          current = [prev, pt];
          dir = 1;
          extremumY = pt.y;
        } else {
          current.push(pt);
        }
      }
    }

    if (current.length >= 2) runs.push(current);
    return runs;
  }

  function computeStrokeLength(stroke) {
    let total = 0;
    for (let i = 1; i < stroke.length; i++) {
      const dx = stroke[i].x - stroke[i - 1].x;
      const dy = stroke[i].y - stroke[i - 1].y;
      total += Math.hypot(dx, dy);
    }
    return total;
  }

  function computeStyleProfile(glyphs, options) {
    const opts = options || {};
    const defaultPenWidth = typeof opts.penWidth === 'number' && Number.isFinite(opts.penWidth)
      ? clamp(opts.penWidth, 2, 14)
      : DEFAULT_SETTINGS.penWidth;

    const entries = [];
    if (glyphs && typeof glyphs === 'object') {
      for (const [char, entry] of Object.entries(glyphs)) {
        if (entry && Array.isArray(entry.strokes) && entry.strokes.length > 0) {
          entries.push({ char, entry });
        }
      }
    }

    const glyphCount = entries.length;
    const ready = glyphCount >= 3;

    let slantSum = 0;
    let slantWeight = 0;

    let pressureSum = 0;
    let pressureCount = 0;
    let penWidthSum = 0;
    let penWidthCount = 0;

    let actualHSum = 0;
    let actualHCount = 0;
    let heightRatioSum = 0;
    let heightRatioCount = 0;

    let rawWHSum = 0;
    let whCount = 0;
    let relWSum = 0;
    let relWCount = 0;

    let capHSum = 0;
    let capCount = 0;
    let xHSum = 0;
    let xCount = 0;
    let rawCapHSum = 0;
    let rawCapCount = 0;
    let rawXHSum = 0;
    let rawXCount = 0;

    const baseOffsets = [];

    let angleSum = 0;
    let angleCount = 0;

    const validGeomEntries = [];
    for (const item of entries) {
      const m = computeGlyphMetrics(item.entry.strokes);
      if (m.maxDim >= 0.02 && !isTruncatedGlyph(item.entry.strokes)) {
        validGeomEntries.push(item);
      }
    }
    const geomEntries = validGeomEntries.length > 0
      ? validGeomEntries
      : entries.filter((item) => computeGlyphMetrics(item.entry.strokes).maxDim >= 0.02);

    const fittedMap = new Map();
    for (const { char, entry } of entries) {
      const tf = computeFitTransform(entry.strokes, char, 0, 0, 1, 1, {
        mode: 'notes',
        alignX: 'center'
      });
      const fittedStrokes = entry.strokes.map((stroke) =>
        stroke.map((pt) => ({
          x: tf.mapX(pt.x),
          y: tf.mapY(pt.y),
          p: pt.p
        }))
      );
      fittedMap.set(char, { raw: entry.strokes, fitted: fittedStrokes });
    }

    for (const { char, entry } of entries) {
      const entryPen = typeof entry.penWidth === 'number' && Number.isFinite(entry.penWidth)
        ? clamp(entry.penWidth, 2, 14)
        : defaultPenWidth;
      penWidthSum += entryPen;
      penWidthCount++;

      for (const stroke of entry.strokes) {
        if (!Array.isArray(stroke) || stroke.length === 0) continue;
        for (const pt of stroke) {
          const p = typeof pt.p === 'number' && Number.isFinite(pt.p) ? clamp(pt.p, 0.1, 1) : 0.5;
          pressureSum += p;
          pressureCount++;
        }
      }
    }

    for (const { char, entry } of geomEntries) {
      const strokes = (fittedMap.get(char) && fittedMap.get(char).fitted) || entry.strokes;
      const b = computeGlyphBounds(strokes);
      const rawB = computeGlyphBounds(entry.strokes);
      const rawH = Math.max(0, rawB.maxY - rawB.minY);
      const h = Math.max(0, b.maxY - b.minY);
      const isPunct = PUNCT_SET.has(char);
      const cjk = isCJKChar(char);

      for (const stroke of strokes) {
        if (!Array.isArray(stroke) || stroke.length === 0) continue;

        // 1. Slant via monotonic-y runs on non-trivial strokes (using fitted coordinates)
        if (computeStrokeLength(stroke) >= 0.08) {
          const runs = splitMonotonicYRuns(stroke);
          for (const run of runs) {
            let minY = run[0].y;
            let maxY = run[0].y;
            for (const pt of run) {
              if (pt.y < minY) minY = pt.y;
              if (pt.y > maxY) maxY = pt.y;
            }
            const dySpan = Math.max(Math.abs(run[run.length - 1].y - run[0].y), maxY - minY);
            if (dySpan < 0.12) continue;

            let sumX = 0;
            let sumY = 0;
            for (const pt of run) {
              sumX += pt.x;
              sumY += pt.y;
            }
            const meanX = sumX / run.length;
            const meanY = sumY / run.length;

            let varY = 0;
            let covYX = 0;
            for (const pt of run) {
              const dy = pt.y - meanY;
              varY += dy * dy;
              covYX += dy * (pt.x - meanX);
            }
            if (varY < 1e-6) continue;

            const slopeXonY = covYX / varY;
            if (Math.abs(slopeXonY) > 1.25) continue;

            const lean = -slopeXonY;
            const weight = dySpan * dySpan;
            slantSum += weight * lean;
            slantWeight += weight;
          }
        }

        // 6. Curvature / turning angles along stroke triples (using fitted coordinates)
        for (let i = 1; i < stroke.length - 1; i++) {
          const p0 = stroke[i - 1];
          const p1 = stroke[i];
          const p2 = stroke[i + 1];
          const vx1 = p1.x - p0.x;
          const vy1 = p1.y - p0.y;
          const vx2 = p2.x - p1.x;
          const vy2 = p2.y - p1.y;
          const len1 = Math.hypot(vx1, vy1);
          const len2 = Math.hypot(vx2, vy2);
          if (len1 >= 0.015 && len2 >= 0.015) {
            const dot = clamp((vx1 * vx2 + vy1 * vy2) / (len1 * len2), -1, 1);
            angleSum += Math.acos(dot);
            angleCount++;
          }
        }
      }

      if (!isPunct && h >= 0.10) {
        let expectedH = 0.44;
        if (UPPER.includes(char) || DIGITS.includes(char) || cjk || ASCENDER_LOWER.has(char)) {
          expectedH = 0.68;
        } else if (DESCENDER_LOWER.has(char)) {
          expectedH = 0.62;
        }
        actualHSum += h;
        actualHCount++;
        heightRatioSum += h / expectedH;
        heightRatioCount++;
      }

      if (UPPER.includes(char) && h >= 0.10) {
        capHSum += h;
        capCount++;
        if (rawH >= 0.16) {
          rawCapHSum += rawH;
          rawCapCount++;
        }
      } else if (XHEIGHT_LOWER.has(char) && h >= 0.08) {
        xHSum += h;
        xCount++;
        if (rawH >= 0.10) {
          rawXHSum += rawH;
          rawXCount++;
        }
      }

      if (!isPunct && !DESCENDER_LOWER.has(char) && rawH >= 0.25) {
        baseOffsets.push(rawB.maxY - 0.78);
      }
    }

    const rawSlantDeg = slantWeight > 0 ? Math.atan(slantSum / slantWeight) * (180 / Math.PI) : 0;
    const slantDeg = Math.round(clamp(rawSlantDeg, -25, 25) * 10) / 10;

    // De-shear horizontal width by detected slant so slanted glyphs aren't misread as wide
    const tanSlant = Math.tan((slantDeg * Math.PI) / 180);
    for (const { char, entry } of geomEntries) {
      const isPunct = PUNCT_SET.has(char);
      if (isPunct || NARROW_CHARS.has(char)) continue;
      const strokes = (fittedMap.get(char) && fittedMap.get(char).fitted) || entry.strokes;
      const b = computeGlyphBounds(strokes);
      const h = Math.max(0, b.maxY - b.minY);
      if (h < 0.12) continue;
      let minDX = Infinity;
      let maxDX = -Infinity;
      for (const stroke of strokes) {
        for (const pt of stroke) {
          const dx = pt.x - (0.78 - pt.y) * tanSlant;
          if (dx < minDX) minDX = dx;
          if (dx > maxDX) maxDX = dx;
        }
      }
      const w = Math.max(0, maxDX - minDX);
      if (w < 0.04) continue;
      const cjk = isCJKChar(char);
      let expectedRatio = 0.72;
      if (WIDE_CHARS.has(char)) {
        expectedRatio = 1.05;
      } else if (cjk) {
        expectedRatio = 0.95;
      } else if (XHEIGHT_LOWER.has(char)) {
        expectedRatio = 0.90;
      } else if (ASCENDER_LOWER.has(char) || DESCENDER_LOWER.has(char)) {
        expectedRatio = 0.62;
      }
      const actualRatio = w / h;
      rawWHSum += actualRatio;
      whCount++;
      relWSum += actualRatio / expectedRatio;
      relWCount++;
    }

    const meanPressure = pressureCount > 0 ? pressureSum / pressureCount : 0.55;
    const avgPenWidth = penWidthCount > 0 ? penWidthSum / penWidthCount : defaultPenWidth;
    const meanGlyphHeight = actualHCount > 0 ? actualHSum / actualHCount : 0.58;
    const heightScale = heightRatioCount > 0 ? clamp(heightRatioSum / heightRatioCount, 0.92, 1.08) : 1.0;

    const normStrokeW = (avgPenWidth / 340) * (0.52 + 0.88 * meanPressure);
    const strokeWidthRatio = round4(normStrokeW / Math.max(0.18, meanGlyphHeight));
    const thicknessFactor = Math.round(
      clamp((avgPenWidth / 5) * (0.52 + 0.88 * meanPressure), 0.55, 1.95) * 100
    ) / 100;

    const widthHeightRatio = Math.round((whCount > 0 ? rawWHSum / whCount : 0.75) * 100) / 100;
    const scaleX = Math.round(clamp(relWCount > 0 ? relWSum / relWCount : 1.0, 0.72, 1.32) * 100) / 100;
    const scaleY = Math.round(clamp(heightScale, 0.92, 1.08) * 100) / 100;

    const capH = capCount > 0 ? capHSum / capCount : 0;
    const xH = xCount > 0 ? xHSum / xCount : 0;
    const capToXRatio = rawCapCount > 0 && rawXCount > 0
      ? Math.round(clamp((rawCapHSum / rawCapCount) / Math.max(0.08, rawXHSum / rawXCount), 1.15, 2.2) * 100) / 100
      : (capCount > 0 && xCount > 0
        ? Math.round(clamp(capH / Math.max(0.12, xH), 1.1, 2.4) * 100) / 100
        : 1.56);
    const upperScaleY = Math.round(clamp(capCount > 0 ? capH / 0.68 : scaleY, 0.92, 1.08) * 100) / 100;
    const lowerScaleY = Math.round(clamp(xCount > 0 ? xH / 0.435 : scaleY, 0.92, 1.08) * 100) / 100;

    let meanBaseOffset = 0;
    let baselineStd = 0;
    if (baseOffsets.length > 0) {
      meanBaseOffset = baseOffsets.reduce((a, b) => a + b, 0) / baseOffsets.length;
      const variance = baseOffsets.reduce((acc, v) => acc + (v - meanBaseOffset) * (v - meanBaseOffset), 0) / baseOffsets.length;
      baselineStd = Math.sqrt(variance);
    }
    const baselineOffset = round4(clamp(meanBaseOffset, -0.04, 0.04));

    const curvature = Math.round((angleCount > 0 ? angleSum / angleCount : 0.28) * 1000) / 1000;
    const rotationJitterDeg = Math.round(clamp(0.75 + curvature * 2.2 + baselineStd * 16, 0.6, 3.8) * 100) / 100;
    const baselineJitterPx = Math.round(clamp(0.95 + baselineStd * 20 + curvature * 0.8, 0.8, 3.2) * 100) / 100;

    const summaryLines = [];
    if (!ready) {
      summaryLines.push('寫多幾隻字，生成會更準');
    } else {
      if (slantDeg >= 2.5) {
        summaryLines.push(`向右斜 ${Math.round(slantDeg)}°`);
      } else if (slantDeg <= -2.5) {
        summaryLines.push(`向左斜 ${Math.round(Math.abs(slantDeg))}°`);
      } else {
        summaryLines.push('字體端正');
      }

      if (thicknessFactor >= 1.14) {
        summaryLines.push('筆畫偏粗');
      } else if (thicknessFactor <= 0.86) {
        summaryLines.push('筆畫偏幼');
      } else {
        summaryLines.push('筆畫適中');
      }

      if (scaleX <= 0.88) {
        summaryLines.push('字形偏窄');
      } else if (scaleX >= 1.12) {
        summaryLines.push('字形偏闊');
      } else {
        summaryLines.push('字寬適中');
      }
    }

    return {
      glyphCount,
      ready,
      slantDeg,
      meanPressure: round4(meanPressure),
      avgPenWidth: Math.round(avgPenWidth * 10) / 10,
      strokeWidthRatio,
      thicknessFactor,
      widthHeightRatio,
      scaleX,
      scaleY,
      capToXRatio,
      upperScaleY,
      lowerScaleY,
      baselineOffset,
      curvature,
      rotationJitterDeg,
      baselineJitterPx,
      summaryLines
    };
  }

  window.HW = window.HW || {};
  window.HW.computeStyleProfile = computeStyleProfile;
  window.HW.Store = {
    STORAGE_KEY,
    UPPER,
    LOWER,
    DIGITS,
    PUNCT,
    BASE_CHARS,
    BASE_SET,
    GROUPS,
    DEFAULT_TYPED_NOTE,
    DEFAULT_SETTINGS,
    createEmptyFont,
    createEmptyState,
    loadState,
    saveState,
    syncActiveFontMirror,
    getActiveFont,
    getFontById,
    setActiveFont,
    createFont,
    renameFont,
    deleteFont,
    sanitizeBoxes,
    normalizeStrokes,
    validateImportData,
    getCategory,
    getCategoryLabel,
    getAllChars,
    computeGlyphBounds,
    computeGlyphMetrics,
    isTruncatedGlyph,
    computeFitTransform,
    computeStyleProfile,
    drawStrokesCanvas,
    strokesToSvgHtml
  };
})();
