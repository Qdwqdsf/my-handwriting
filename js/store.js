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
    showMargin: true,
    penOnly: false,
    penDetected: false,
    inferStyle: true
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
          if (typeof entry.penWidth === 'number' && Number.isFinite(entry.penWidth)) {
            glyphs[char].penWidth = clamp(entry.penWidth, 2, 14);
          }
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
      if (typeof entry.penWidth === 'number' && Number.isFinite(entry.penWidth)) {
        glyphs[char].penWidth = clamp(entry.penWidth, 2, 14);
      }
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

    const baseOffsets = [];

    let angleSum = 0;
    let angleCount = 0;

    for (const { char, entry } of entries) {
      const strokes = entry.strokes;
      const b = computeGlyphBounds(strokes);
      const w = Math.max(0, b.maxX - b.minX);
      const h = Math.max(0, b.maxY - b.minY);
      const isPunct = PUNCT_SET.has(char);
      const cjk = isCJKChar(char);

      const entryPen = typeof entry.penWidth === 'number' && Number.isFinite(entry.penWidth)
        ? clamp(entry.penWidth, 2, 14)
        : defaultPenWidth;
      penWidthSum += entryPen;
      penWidthCount++;

      for (const stroke of strokes) {
        if (!Array.isArray(stroke) || stroke.length === 0) continue;
        for (const pt of stroke) {
          const p = typeof pt.p === 'number' && Number.isFinite(pt.p) ? clamp(pt.p, 0.1, 1) : 0.5;
          pressureSum += p;
          pressureCount++;
        }

        // 1. Slant via monotonic-y runs on non-trivial strokes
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

        // 6. Curvature / turning angles along stroke triples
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
        let expectedH = 0.34;
        if (UPPER.includes(char) || DIGITS.includes(char) || cjk || ASCENDER_LOWER.has(char)) {
          expectedH = 0.56;
        } else if (DESCENDER_LOWER.has(char)) {
          expectedH = 0.48;
        }
        actualHSum += h;
        actualHCount++;
        heightRatioSum += h / expectedH;
        heightRatioCount++;
      }

      if (UPPER.includes(char) && h >= 0.10) {
        capHSum += h;
        capCount++;
      } else if (XHEIGHT_LOWER.has(char) && h >= 0.08) {
        xHSum += h;
        xCount++;
      }

      if (!isPunct && !DESCENDER_LOWER.has(char)) {
        baseOffsets.push(b.maxY - 0.78);
      }
    }

    const rawSlantDeg = slantWeight > 0 ? Math.atan(slantSum / slantWeight) * (180 / Math.PI) : 0;
    const slantDeg = Math.round(clamp(rawSlantDeg, -25, 25) * 10) / 10;

    // De-shear horizontal width by detected slant so slanted glyphs aren't misread as wide
    const tanSlant = Math.tan((slantDeg * Math.PI) / 180);
    for (const { char, entry } of entries) {
      const isPunct = PUNCT_SET.has(char);
      if (isPunct || NARROW_CHARS.has(char)) continue;
      const b = computeGlyphBounds(entry.strokes);
      const h = Math.max(0, b.maxY - b.minY);
      if (h < 0.12) continue;
      let minDX = Infinity;
      let maxDX = -Infinity;
      for (const stroke of entry.strokes) {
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
    const meanGlyphHeight = actualHCount > 0 ? actualHSum / actualHCount : 0.45;
    const heightScale = heightRatioCount > 0 ? clamp(heightRatioSum / heightRatioCount, 0.65, 1.45) : 1.0;

    const normStrokeW = (avgPenWidth / 340) * (0.52 + 0.88 * meanPressure);
    const strokeWidthRatio = round4(normStrokeW / Math.max(0.18, meanGlyphHeight));
    const thicknessFactor = Math.round(
      clamp(((avgPenWidth / 5) * (0.52 + 0.88 * meanPressure)) / Math.pow(heightScale, 0.35), 0.55, 1.95) * 100
    ) / 100;

    const widthHeightRatio = Math.round((whCount > 0 ? rawWHSum / whCount : 0.75) * 100) / 100;
    const scaleX = Math.round(clamp(relWCount > 0 ? relWSum / relWCount : 1.0, 0.72, 1.32) * 100) / 100;
    const scaleY = Math.round(clamp(heightScale, 0.78, 1.25) * 100) / 100;

    const capH = capCount > 0 ? capHSum / capCount : 0;
    const xH = xCount > 0 ? xHSum / xCount : 0;
    const capToXRatio = capCount > 0 && xCount > 0
      ? Math.round(clamp(capH / Math.max(0.12, xH), 1.1, 2.4) * 100) / 100
      : 1.65;
    const upperScaleY = Math.round(clamp(capCount > 0 ? capH / 0.56 : scaleY, 0.78, 1.25) * 100) / 100;
    const lowerScaleY = Math.round(clamp(xCount > 0 ? xH / 0.34 : scaleY, 0.78, 1.25) * 100) / 100;

    let meanBaseOffset = 0;
    let baselineStd = 0;
    if (baseOffsets.length > 0) {
      meanBaseOffset = baseOffsets.reduce((a, b) => a + b, 0) / baseOffsets.length;
      const variance = baseOffsets.reduce((acc, v) => acc + (v - meanBaseOffset) * (v - meanBaseOffset), 0) / baseOffsets.length;
      baselineStd = Math.sqrt(variance);
    }
    const baselineOffset = round4(clamp(meanBaseOffset, -0.12, 0.12));

    const curvature = Math.round((angleCount > 0 ? angleSum / angleCount : 0.28) * 1000) / 1000;
    const rotationJitterDeg = Math.round(clamp(0.75 + curvature * 2.2 + baselineStd * 16, 0.6, 3.8) * 100) / 100;
    const baselineJitterPx = Math.round(clamp(0.95 + baselineStd * 20 + curvature * 0.8, 0.8, 3.2) * 100) / 100;

    const summaryLines = [];
    if (!ready) {
      summaryLines.push('寫多幾隻字，推測會更準');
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
    DEFAULT_SETTINGS,
    loadState,
    saveState,
    normalizeStrokes,
    validateImportData,
    getCategory,
    getCategoryLabel,
    getAllChars,
    computeGlyphBounds,
    computeStyleProfile,
    drawStrokesCanvas,
    strokesToSvgHtml
  };
})();
