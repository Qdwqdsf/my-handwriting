(function () {
  'use strict';

  const Store = window.HW.Store;
  const StrokeFont = window.HW.StrokeFont;

  const LOGICAL_WIDTH = 820;
  const MIN_LOGICAL_HEIGHT = 900;
  const BOX_PAD_X = 10;
  const BOX_PAD_TOP = 10;
  const BOX_PAD_BOTTOM = 12;

  let appCtx = null;
  let stageEl = null;
  let bgCanvas = null;
  let boxesLayerEl = null;
  let typedBlockEl = null;
  let typedTextareaEl = null;
  let tthTextareaEl = null;

  let honestCountsEl = null;
  let cjkNoteEl = null;
  let styleSummaryEl = null;
  let missingWrapEl = null;
  let missingChipsEl = null;
  let boxCountEl = null;
  let activeFontBadgeEl = null;
  let restoreTypedBtn = null;

  let fontSlider = null;
  let fontValEl = null;
  let lineSlider = null;
  let lineValEl = null;
  let marginCheckbox = null;
  let inferCheckbox = null;

  let selectedBoxId = null;
  let displayScale = 1;
  let measureCtxCache = null;

  let lastAnalysisInfo = {
    totalChars: 0,
    writtenCount: 0,
    inferredCount: 0,
    inferredStrokeCount: 0,
    inferredCjkCount: 0,
    missingChars: [],
    inferActive: false,
    profile: null
  };

  function getMeasureCtx() {
    if (!measureCtxCache) {
      const c = document.createElement('canvas');
      measureCtxCache = c.getContext('2d');
    }
    return measureCtxCache;
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function getTypedRect(showMargin) {
    return {
      x: showMargin ? 68 : 34,
      y: 26,
      width: 324
    };
  }

  function getTypedBlockLogicalHeight() {
    if (!appCtx || !appCtx.state.showTypedNote) return 0;
    const text = appCtx.state.typedNote || '';
    if (!text.trim() && !typedTextareaEl) return 150;
    if (typedTextareaEl && typedBlockEl && !typedBlockEl.hidden) {
      const domH = typedBlockEl.offsetHeight;
      if (domH > 20 && displayScale > 0) {
        return Math.max(130, Math.round(domH / displayScale));
      }
    }
    const lineCount = Math.max(3, text.split('\n').length + Math.ceil(text.length / 36));
    return Math.max(140, 44 + lineCount * 22);
  }

  function computeLogicalHeight() {
    const state = appCtx.state;
    let maxBottom = MIN_LOGICAL_HEIGHT;
    if (state.showTypedNote) {
      const rect = getTypedRect(state.settings.showMargin);
      maxBottom = Math.max(maxBottom, rect.y + getTypedBlockLogicalHeight() + 48);
    }
    for (const box of state.boxes || []) {
      maxBottom = Math.max(maxBottom, box.y + box.height + 64);
    }
    return Math.ceil(maxBottom);
  }

  // Deterministic pseudo-random helper in [-1, 1] seeded by character index
  function seededSigned(index, salt) {
    let h = ((index + 1) * 374761393 + salt * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = (h ^ (h >>> 16)) >>> 0;
    return (h / 4294967295) * 2 - 1;
  }

  function isCJK(ch) {
    const code = ch.codePointAt(0) || 0;
    return (
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3400 && code <= 0x4dbf) ||
      (code >= 0x3000 && code <= 0x303f) ||
      (code >= 0xff00 && code <= 0xffef)
    );
  }

  function getFallbackFontSpec(ch, fontSize, profile, inferActive) {
    const cjk = isCJK(ch);
    const drawFontSize = cjk ? Math.round(fontSize * 0.96) : Math.round(fontSize * 1.0);
    const fontStack = cjk
      ? '"Kaiti TC", "STKaiti", "BiauKai", "DFKai-SB", "Songti TC", "PingFang HK", "Noto Serif TC", "Noto Sans TC", serif'
      : '"PingFang HK", "Noto Sans TC", sans-serif';
    let weight = 500;
    if (inferActive && profile) {
      if (profile.thicknessFactor >= 1.2) weight = 600;
      else if (profile.thicknessFactor <= 0.82) weight = 400;
    }
    return {
      cjk,
      drawFontSize,
      font: `${weight} ${drawFontSize}px ${fontStack}`
    };
  }

  function getCharAdvance(ch, fontSize, glyphs, measureCtx, styleCtx) {
    if (ch === ' ') return fontSize * 0.44;
    if (ch === '\t') return fontSize * 1.1;

    const glyph = glyphs[ch];
    if (glyph && glyph.strokes && glyph.strokes.length > 0) {
      const boxSize = fontSize * 1.15;
      const fit = Store.computeFitTransform(glyph.strokes, ch, 0, 0, boxSize, boxSize, {
        mode: 'notes',
        alignX: 'left'
      });
      const pad = isCJK(ch) ? fontSize * 0.14 : fontSize * 0.13;
      return Math.max(fontSize * 0.24, fit.fittedWidth + pad);
    }

    const inferActive = Boolean(styleCtx && styleCtx.inferActive);
    const profile = styleCtx && styleCtx.profile;

    if (StrokeFont && StrokeFont.hasChar(ch)) {
      return StrokeFont.getAdvance(ch, fontSize, profile, inferActive);
    }

    const spec = getFallbackFontSpec(ch, fontSize, profile, inferActive);
    measureCtx.font = spec.font;
    const m = measureCtx.measureText(ch);
    let adv = spec.cjk
      ? Math.max(fontSize * 0.90, m.width + fontSize * 0.06)
      : Math.max(fontSize * 0.36, m.width + fontSize * 0.05);

    if (inferActive && profile) {
      const slantRad = (profile.slantDeg * Math.PI) / 180;
      const effectiveScaleX = spec.cjk ? Math.max(0.86, profile.scaleX) : profile.scaleX;
      adv = adv * effectiveScaleX + Math.abs(Math.tan(slantRad)) * fontSize * 0.06;
    }
    return adv;
  }

  function layoutParagraphs(text, maxWidth, fontSize, glyphs, measureCtx, styleCtx) {
    const paragraphs = String(text || '').replace(/\r\n/g, '\n').split('\n');
    const lines = [];

    for (const para of paragraphs) {
      if (para.length === 0) {
        lines.push([]);
        continue;
      }

      const tokens = [];
      let buf = '';
      for (const ch of Array.from(para)) {
        if (ch === ' ' || ch === '\t') {
          if (buf) {
            tokens.push(buf);
            buf = '';
          }
          tokens.push(ch);
        } else if (isCJK(ch)) {
          if (buf) {
            tokens.push(buf);
            buf = '';
          }
          tokens.push(ch);
        } else {
          buf += ch;
        }
      }
      if (buf) tokens.push(buf);

      let currLine = [];
      let currWidth = 0;

      for (const tok of tokens) {
        const chars = Array.from(tok);
        const widths = chars.map((c) => getCharAdvance(c, fontSize, glyphs, measureCtx, styleCtx));
        const tokWidth = widths.reduce((sum, w) => sum + w, 0);

        if (tok === ' ' || tok === '\t') {
          if (currLine.length === 0) continue;
          if (currWidth + tokWidth <= maxWidth) {
            currLine.push({ ch: tok, w: tokWidth });
            currWidth += tokWidth;
          } else {
            lines.push(currLine);
            currLine = [];
            currWidth = 0;
          }
          continue;
        }

        if (currWidth + tokWidth <= maxWidth || currLine.length === 0) {
          if (tokWidth <= maxWidth) {
            for (let i = 0; i < chars.length; i++) {
              currLine.push({ ch: chars[i], w: widths[i] });
            }
            currWidth += tokWidth;
          } else {
            for (let i = 0; i < chars.length; i++) {
              if (currWidth + widths[i] > maxWidth && currLine.length > 0) {
                lines.push(currLine);
                currLine = [];
                currWidth = 0;
              }
              currLine.push({ ch: chars[i], w: widths[i] });
              currWidth += widths[i];
            }
          }
        } else {
          lines.push(currLine);
          currLine = [];
          currWidth = 0;
          for (let i = 0; i < chars.length; i++) {
            if (currWidth + widths[i] > maxWidth && currLine.length > 0) {
              lines.push(currLine);
              currLine = [];
              currWidth = 0;
            }
            currLine.push({ ch: chars[i], w: widths[i] });
            currWidth += widths[i];
          }
        }
      }

      lines.push(currLine);
    }

    return lines;
  }

  function measureHandwritingBlock(text, boxWidth, fontSize, lineHeight, font, settings) {
    const glyphs = (font && font.glyphs) || {};
    const profile = Store.computeStyleProfile(glyphs, { penWidth: settings.penWidth });
    const totalGlyphsWritten = Object.keys(glyphs).length;
    const inferActive = Boolean(settings.inferStyle) && totalGlyphsWritten > 0;
    const styleCtx = { inferActive, profile };
    const usableWidth = Math.max(80, boxWidth - BOX_PAD_X * 2);
    const lines = layoutParagraphs(text, usableWidth, fontSize, glyphs, getMeasureCtx(), styleCtx);
    const lineStep = Math.round(fontSize * (lineHeight || 1.85));
    const contentHeight = Math.max(68, BOX_PAD_TOP + Math.max(1, lines.length) * lineStep + BOX_PAD_BOTTOM);

    const missingSet = new Set();
    const missingChars = [];
    let totalChars = 0;
    let writtenCount = 0;
    let inferredCount = 0;
    let inferredStrokeCount = 0;
    let inferredCjkCount = 0;

    for (const line of lines) {
      for (const item of line) {
        const ch = item.ch;
        if (ch === ' ' || ch === '\t') continue;
        totalChars++;
        const glyph = glyphs[ch];
        if (glyph && glyph.strokes && glyph.strokes.length > 0) {
          writtenCount++;
        } else {
          if (!missingSet.has(ch)) {
            missingSet.add(ch);
            missingChars.push(ch);
          }
          if (StrokeFont && StrokeFont.hasChar(ch)) {
            if (inferActive) {
              inferredCount++;
              inferredStrokeCount++;
            }
          } else if (inferActive) {
            inferredCount++;
            if (isCJK(ch)) {
              inferredCjkCount++;
            }
          }
        }
      }
    }

    return {
      lines,
      lineStep,
      contentHeight,
      totalChars,
      writtenCount,
      inferredCount,
      inferredStrokeCount,
      inferredCjkCount,
      missingChars,
      inferActive,
      profile
    };
  }

  function renderHandwritingBlock(c, box, font, settings) {
    const glyphs = (font && font.glyphs) || {};
    const fontSize = box.fontSize || settings.fontSize || 28;
    const lineHeight = box.lineHeight || settings.lineHeight || 1.85;
    const inkColor = box.inkColor || settings.inkColor || '#1B498A';

    const info = measureHandwritingBlock(box.text, box.width, fontSize, lineHeight, font, settings);
    const { lines, lineStep, inferActive, profile } = info;
    const boxSize = fontSize * 1.15;
    const strokeWidth = Math.max(1.3, fontSize * 0.085);
    let visibleCharIdx = 0;

    for (let row = 0; row < lines.length; row++) {
      const lineItems = lines[row];
      const baselineY = BOX_PAD_TOP + (row + 0.78) * lineStep;
      let cursorX = BOX_PAD_X;

      for (const item of lineItems) {
        const ch = item.ch;
        if (ch === ' ' || ch === '\t') {
          cursorX += item.w;
          continue;
        }

        const glyph = glyphs[ch];
        if (glyph && glyph.strokes && glyph.strokes.length > 0) {
          const jitterY = seededSigned(visibleCharIdx, 11) * 1.5;
          const rotRad = (seededSigned(visibleCharIdx, 23) * 1.2 * Math.PI) / 180;
          const boxTop = baselineY - 0.78 * boxSize + jitterY;
          const boxLeft = cursorX + fontSize * 0.05;
          const fit = Store.computeFitTransform(glyph.strokes, ch, boxLeft, boxTop, boxSize, boxSize, {
            mode: 'notes',
            alignX: 'left'
          });
          const cx = (fit.drawMinX + fit.drawMaxX) / 2;
          const cy = (fit.drawMinY + fit.drawMaxY) / 2;

          const penFactor = Math.max(0.65, Math.min(1.55, (glyph.penWidth || settings.penWidth || 5) / 5));
          const cjkFactor = isCJK(ch) ? 0.85 : 1;
          const glyphStrokeW = Math.max(1.4, strokeWidth * penFactor * cjkFactor);

          c.save();
          c.translate(cx, cy);
          c.rotate(rotRad);
          c.translate(-cx, -cy);
          Store.drawStrokesCanvas(c, glyph.strokes, boxLeft, boxTop, boxSize, boxSize, {
            color: inkColor,
            baseWidth: glyphStrokeW,
            minWidth: 1.4,
            fit: true,
            char: ch,
            fitMode: 'notes',
            alignX: 'left'
          });
          c.restore();
        } else if (StrokeFont && StrokeFont.hasChar(ch)) {
          if (inferActive) {
            const jitterY = seededSigned(visibleCharIdx, 11) * profile.baselineJitterPx;
            const rawShiftY = profile.baselineOffset * boxSize;
            const baseShiftY = Math.max(-fontSize * 0.14, Math.min(fontSize * 0.14, rawShiftY));
            StrokeFont.drawChar(c, ch, cursorX + fontSize * 0.04, baselineY, fontSize, {
              color: inkColor,
              profile,
              seed: visibleCharIdx,
              offsetY: baseShiftY + jitterY,
              neutral: false
            });
          } else {
            StrokeFont.drawChar(c, ch, cursorX + fontSize * 0.04, baselineY, fontSize, {
              color: 'rgba(115, 118, 124, 0.55)',
              profile: null,
              seed: visibleCharIdx,
              offsetY: 0,
              neutral: true
            });
          }
        } else if (inferActive) {
          const jitterY = seededSigned(visibleCharIdx, 11) * profile.baselineJitterPx;
          const rotRad = (seededSigned(visibleCharIdx, 23) * profile.rotationJitterDeg * Math.PI) / 180;
          const slantRad = (profile.slantDeg * 0.85 * Math.PI) / 180;
          const spec = getFallbackFontSpec(ch, fontSize, profile, true);
          const charScaleX = (spec.cjk ? Math.max(0.86, profile.scaleX) : profile.scaleX)
            * (1 + seededSigned(visibleCharIdx, 31) * 0.035);
          const charScaleY = profile.scaleY * (1 + seededSigned(visibleCharIdx, 37) * 0.03);
          const rawShiftY = profile.baselineOffset * boxSize;
          const baseShiftY = Math.max(-fontSize * 0.14, Math.min(fontSize * 0.14, rawShiftY));

          const roughScale = Math.max(0.7, fontSize / 28);
          const ox1 = seededSigned(visibleCharIdx, 43) * 0.65 * roughScale;
          const oy1 = seededSigned(visibleCharIdx, 47) * 0.65 * roughScale;
          const ox2 = seededSigned(visibleCharIdx, 53) * 0.55 * roughScale;
          const oy2 = seededSigned(visibleCharIdx, 59) * 0.55 * roughScale;

          c.save();
          c.translate(cursorX + item.w * 0.5, baselineY + baseShiftY + jitterY);
          c.rotate(rotRad);
          c.transform(1, 0, -Math.tan(slantRad), 1, 0, 0);
          c.scale(charScaleX, charScaleY);

          c.font = spec.font;
          c.textAlign = 'center';
          c.textBaseline = 'alphabetic';
          c.fillStyle = inkColor;
          c.strokeStyle = inkColor;
          c.lineJoin = 'round';
          c.lineCap = 'round';

          c.globalAlpha = 0.34;
          c.fillText(ch, ox1, oy1);
          c.globalAlpha = 0.28;
          c.fillText(ch, ox2, oy2);

          if (profile.thicknessFactor >= 0.95) {
            const strokeRatio = spec.cjk ? 0.038 : 0.05;
            const maxRatio = spec.cjk ? 0.065 : 0.075;
            const edgeW = Math.max(0.45, Math.min(fontSize * maxRatio, profile.thicknessFactor * fontSize * strokeRatio));
            c.lineWidth = edgeW;
            c.globalAlpha = 0.55;
            c.strokeText(ch, ox1 * 0.4, oy1 * 0.4);
          }

          c.globalAlpha = 0.90;
          c.fillText(ch, 0, 0);
          c.restore();
        } else {
          const spec = getFallbackFontSpec(ch, fontSize, null, false);
          c.save();
          c.font = spec.font;
          c.textBaseline = 'alphabetic';
          c.fillStyle = 'rgba(115, 118, 124, 0.62)';
          c.fillText(ch, cursorX, baselineY);
          c.restore();
        }

        cursorX += item.w;
        visibleCharIdx++;
      }
    }

    return info;
  }

  function drawPaperBackground(c, logicalW, logicalH, settings) {
    c.fillStyle = '#FFFDF7';
    c.fillRect(0, 0, logicalW, logicalH);

    // Subtle top header tint
    c.fillStyle = 'rgba(246, 239, 226, 0.36)';
    c.fillRect(0, 0, logicalW, 34);

    const lineStep = Math.round((settings.fontSize || 28) * (settings.lineHeight || 1.85));
    const topPad = 42;

    if (settings.paperStyle === 'lined') {
      c.strokeStyle = '#D7E3F0';
      c.lineWidth = 1.1;
      for (let y = topPad + lineStep * 0.78; y < logicalH - 18; y += lineStep) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(logicalW, y);
        c.stroke();
      }
    } else if (settings.paperStyle === 'grid') {
      const gridStep = Math.max(22, Math.round(lineStep / 2));
      c.strokeStyle = 'rgba(205, 220, 235, 0.62)';
      c.lineWidth = 1;
      for (let gx = gridStep; gx < logicalW; gx += gridStep) {
        c.beginPath();
        c.moveTo(gx, 0);
        c.lineTo(gx, logicalH);
        c.stroke();
      }
      for (let gy = gridStep; gy < logicalH; gy += gridStep) {
        c.beginPath();
        c.moveTo(0, gy);
        c.lineTo(logicalW, gy);
        c.stroke();
      }
    }

    if (settings.showMargin) {
      c.strokeStyle = 'rgba(214, 103, 103, 0.62)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(56, 0);
      c.lineTo(56, logicalH);
      c.stroke();
    }
  }

  function wrapTypedLines(c, text, maxW) {
    const paragraphs = String(text || '').replace(/\r\n/g, '\n').split('\n');
    const out = [];
    for (const para of paragraphs) {
      if (!para) {
        out.push('');
        continue;
      }
      let line = '';
      for (const ch of Array.from(para)) {
        const test = line + ch;
        if (c.measureText(test).width > maxW && line.length > 0) {
          out.push(line);
          line = ch === ' ' ? '' : ch;
        } else {
          line = test;
        }
      }
      out.push(line);
    }
    return out;
  }

  function drawTypedNoteToCanvas(c, text, rect) {
    c.save();
    c.font = '500 14px "PingFang HK", "Noto Sans TC", sans-serif';
    const innerPadX = 12;
    const innerW = rect.width - innerPadX * 2;
    const lines = wrapTypedLines(c, text, innerW);
    const lineH = 22;
    const cardH = Math.max(120, 38 + lines.length * lineH + 12);

    // Card background + dashed border
    c.fillStyle = 'rgba(255, 253, 247, 0.90)';
    c.strokeStyle = '#CEBFA6';
    c.lineWidth = 1.4;
    c.setLineDash([5, 4]);
    c.beginPath();
    if (typeof c.roundRect === 'function') {
      c.roundRect(rect.x, rect.y, rect.width, cardH, 10);
    } else {
      c.rect(rect.x, rect.y, rect.width, cardH);
    }
    c.fill();
    c.stroke();
    c.setLineDash([]);

    // Label
    c.font = '700 11px "PingFang HK", "Noto Sans TC", sans-serif';
    c.fillStyle = '#657183';
    c.fillText('打字原文 · Typed', rect.x + innerPadX, rect.y + 20);

    // Text lines
    c.font = '500 14px "PingFang HK", "Noto Sans TC", sans-serif';
    c.fillStyle = '#222B38';
    for (let i = 0; i < lines.length; i++) {
      c.fillText(lines[i], rect.x + innerPadX, rect.y + 42 + i * lineH);
    }
    c.restore();
  }

  function init(context) {
    appCtx = context;
    stageEl = document.getElementById('note-paper-stage');
    bgCanvas = document.getElementById('note-paper-bg');
    boxesLayerEl = document.getElementById('note-boxes-layer');
    typedBlockEl = document.getElementById('typed-note-block');
    typedTextareaEl = document.getElementById('typed-note-textarea');
    tthTextareaEl = document.getElementById('tth-textarea');

    honestCountsEl = document.getElementById('tth-honest-counts');
    cjkNoteEl = document.getElementById('tth-cjk-note');
    styleSummaryEl = document.getElementById('tth-style-summary');
    missingWrapEl = document.getElementById('tth-missing-wrap');
    missingChipsEl = document.getElementById('tth-missing-chips');
    boxCountEl = document.getElementById('note-box-count');
    activeFontBadgeEl = document.getElementById('note-active-font-badge');
    restoreTypedBtn = document.getElementById('btn-restore-typed');

    fontSlider = document.getElementById('note-font-size');
    fontValEl = document.getElementById('note-font-size-val');
    lineSlider = document.getElementById('note-line-height');
    lineValEl = document.getElementById('note-line-height-val');
    marginCheckbox = document.getElementById('toggle-margin-line');
    inferCheckbox = document.getElementById('toggle-infer-style');

    tthTextareaEl.value = appCtx.state.typedNote || Store.DEFAULT_TYPED_NOTE;
    typedTextareaEl.value = appCtx.state.typedNote || '';

    syncControlsFromSettings();

    tthTextareaEl.addEventListener('input', () => {
      updateTthAnalysis();
    });

    typedTextareaEl.addEventListener('input', () => {
      appCtx.state.typedNote = typedTextareaEl.value;
      Store.saveState(appCtx.state);
      autoSizeTypedTextarea();
      syncStagePaper();
    });

    document.getElementById('btn-delete-typed').addEventListener('click', () => {
      appCtx.state.showTypedNote = false;
      appCtx.state.typedNote = '';
      typedTextareaEl.value = '';
      Store.saveState(appCtx.state);
      render();
      appCtx.UI.toast('已移除打字對照區塊');
    });

    if (restoreTypedBtn) {
      restoreTypedBtn.addEventListener('click', () => {
        appCtx.state.showTypedNote = true;
        if (!appCtx.state.typedNote) {
          appCtx.state.typedNote = (tthTextareaEl && tthTextareaEl.value.trim()) || Store.DEFAULT_TYPED_NOTE;
        }
        typedTextareaEl.value = appCtx.state.typedNote;
        Store.saveState(appCtx.state);
        render();
      });
    }

    document.getElementById('btn-load-sample').addEventListener('click', () => {
      tthTextareaEl.value = Store.DEFAULT_TYPED_NOTE;
      updateTthAnalysis();
    });

    document.getElementById('btn-convert').addEventListener('click', () => {
      convertTextToBox();
    });

    stageEl.addEventListener('pointerdown', (e) => {
      if (e.target === stageEl || e.target === bgCanvas || e.target === boxesLayerEl) {
        if (selectedBoxId !== null) {
          selectedBoxId = null;
          updateSelectionClasses();
        }
      }
    });

    fontSlider.addEventListener('input', () => {
      appCtx.state.settings.fontSize = parseFloat(fontSlider.value) || 28;
      fontValEl.textContent = `${appCtx.state.settings.fontSize} px`;
      Store.saveState(appCtx.state);
      render();
    });

    lineSlider.addEventListener('input', () => {
      appCtx.state.settings.lineHeight = parseFloat(lineSlider.value) || 1.85;
      lineValEl.textContent = appCtx.state.settings.lineHeight.toFixed(2);
      Store.saveState(appCtx.state);
      render();
    });

    document.getElementById('ink-swatches').addEventListener('click', (e) => {
      const btn = e.target.closest('.swatch-btn');
      if (!btn) return;
      appCtx.state.settings.inkColor = btn.dataset.color;
      Store.saveState(appCtx.state);
      syncControlsFromSettings();
      render();
    });

    document.getElementById('paper-style-btns').addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      appCtx.state.settings.paperStyle = btn.dataset.paper;
      Store.saveState(appCtx.state);
      syncControlsFromSettings();
      render();
    });

    marginCheckbox.addEventListener('change', () => {
      appCtx.state.settings.showMargin = marginCheckbox.checked;
      Store.saveState(appCtx.state);
      render();
    });

    if (inferCheckbox) {
      inferCheckbox.addEventListener('change', () => {
        appCtx.state.settings.inferStyle = inferCheckbox.checked;
        Store.saveState(appCtx.state);
        render();
      });
    }

    document.getElementById('btn-export-png').addEventListener('click', () => {
      exportPNG();
    });

    if (typeof ResizeObserver !== 'undefined' && stageEl) {
      const ro = new ResizeObserver(() => {
        if (appCtx.getActiveView() === 'notes') renderStage();
      });
      ro.observe(stageEl);
    } else {
      window.addEventListener('resize', () => {
        if (appCtx.getActiveView() === 'notes') renderStage();
      });
    }
  }

  function syncControlsFromSettings() {
    const s = appCtx.state.settings;
    if (fontSlider) {
      fontSlider.value = String(s.fontSize);
      fontValEl.textContent = `${s.fontSize} px`;
    }
    if (lineSlider) {
      lineSlider.value = String(s.lineHeight);
      lineValEl.textContent = Number(s.lineHeight).toFixed(2);
    }
    if (marginCheckbox) marginCheckbox.checked = Boolean(s.showMargin);
    if (inferCheckbox) inferCheckbox.checked = Boolean(s.inferStyle);

    document.querySelectorAll('#ink-swatches .swatch-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.color === s.inkColor);
    });

    document.querySelectorAll('#paper-style-btns .seg-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.paper === s.paperStyle);
    });
  }

  function autoSizeTypedTextarea() {
    if (!typedTextareaEl) return;
    typedTextareaEl.style.height = 'auto';
    typedTextareaEl.style.height = `${Math.max(84, typedTextareaEl.scrollHeight)}px`;
  }

  function syncStagePaper() {
    if (!stageEl || !bgCanvas || !appCtx) return;
    const rawW = stageEl.clientWidth;
    const stageW = rawW >= 120 ? rawW : LOGICAL_WIDTH;
    displayScale = stageW / LOGICAL_WIDTH;
    const logicalH = computeLogicalHeight();
    const stageH = Math.round(logicalH * displayScale);

    stageEl.style.height = `${stageH}px`;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    bgCanvas.width = Math.max(1, Math.round(stageW * dpr));
    bgCanvas.height = Math.max(1, Math.round(stageH * dpr));
    const ctx = bgCanvas.getContext('2d');
    ctx.setTransform(bgCanvas.width / LOGICAL_WIDTH, 0, 0, bgCanvas.height / logicalH, 0, 0);
    drawPaperBackground(ctx, LOGICAL_WIDTH, logicalH, appCtx.state.settings);

    if (typedBlockEl) {
      const showTyped = Boolean(appCtx.state.showTypedNote);
      typedBlockEl.hidden = !showTyped;
      if (restoreTypedBtn) restoreTypedBtn.hidden = showTyped;
      if (showTyped) {
        const rect = getTypedRect(appCtx.state.settings.showMargin);
        typedBlockEl.style.left = `${Math.round(rect.x * displayScale)}px`;
        typedBlockEl.style.top = `${Math.round(rect.y * displayScale)}px`;
        typedBlockEl.style.width = `${Math.round(rect.width * displayScale)}px`;
        if (typedTextareaEl) {
          typedTextareaEl.style.fontSize = `${Math.max(11, Math.round(14 * displayScale * 10) / 10)}px`;
          autoSizeTypedTextarea();
        }
      }
    }
  }

  function updateSelectionClasses() {
    if (!boxesLayerEl) return;
    boxesLayerEl.querySelectorAll('.hw-box').forEach((el) => {
      el.classList.toggle('is-selected', el.dataset.boxId === selectedBoxId);
    });
  }

  function drawSingleBoxCanvas(boxEl, box) {
    const canvasEl = boxEl.querySelector('.hw-box-canvas');
    if (!canvasEl) return;
    const font = Store.getFontById(appCtx.state, box.fontId);
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const cssW = Math.max(20, box.width * displayScale);
    const cssH = Math.max(20, box.height * displayScale);
    canvasEl.width = Math.max(1, Math.round(cssW * dpr));
    canvasEl.height = Math.max(1, Math.round(cssH * dpr));
    const ctx = canvasEl.getContext('2d');
    ctx.setTransform(canvasEl.width / box.width, 0, 0, canvasEl.height / box.height, 0, 0);
    ctx.clearRect(0, 0, box.width, box.height);
    renderHandwritingBlock(ctx, box, font, appCtx.state.settings);
  }

  function positionBoxElement(boxEl, box) {
    boxEl.style.left = `${Math.round(box.x * displayScale)}px`;
    boxEl.style.top = `${Math.round(box.y * displayScale)}px`;
    boxEl.style.width = `${Math.round(box.width * displayScale)}px`;
    boxEl.style.height = `${Math.round(box.height * displayScale)}px`;
  }

  function wireBoxInteractions(boxEl, box) {
    const deleteBtn = boxEl.querySelector('.hw-box-delete');
    const resizeBtn = boxEl.querySelector('.hw-box-resize');

    deleteBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    deleteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteBox(box.id);
    });

    // Drag to move box
    boxEl.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.hw-box-delete') || e.target.closest('.hw-box-resize')) return;
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      e.stopPropagation();

      selectedBoxId = box.id;
      updateSelectionClasses();
      boxEl.classList.add('is-dragging');

      const startClientX = e.clientX;
      const startClientY = e.clientY;
      const startX = box.x;
      const startY = box.y;
      const pid = e.pointerId;

      try {
        boxEl.setPointerCapture(pid);
      } catch (_) {
        // Synthetic environments may not have active pointer capture
      }

      const onMove = (ev) => {
        if (ev.pointerId !== pid) return;
        ev.preventDefault();
        const scale = displayScale > 0 ? displayScale : 1;
        const dx = (ev.clientX - startClientX) / scale;
        const dy = (ev.clientY - startClientY) / scale;
        box.x = Math.round(clamp(startX + dx, 8, Math.max(8, LOGICAL_WIDTH - box.width - 8)));
        box.y = Math.round(clamp(startY + dy, 8, 3500));
        positionBoxElement(boxEl, box);
      };

      const onEnd = (ev) => {
        if (ev.pointerId !== pid) return;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onEnd);
        boxEl.classList.remove('is-dragging');
        try {
          boxEl.releasePointerCapture(pid);
        } catch (_) {
          // Ignore
        }
        Store.saveState(appCtx.state);
        syncStagePaper();
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onEnd);
      window.addEventListener('pointercancel', onEnd);
    });

    // Resize via bottom-right handle (scales text & reflows)
    resizeBtn.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      e.stopPropagation();

      selectedBoxId = box.id;
      updateSelectionClasses();

      const startClientX = e.clientX;
      const startClientY = e.clientY;
      const startW = box.width;
      const startH = box.height;
      const startFontSize = box.fontSize || appCtx.state.settings.fontSize || 28;
      const pid = e.pointerId;

      try {
        resizeBtn.setPointerCapture(pid);
      } catch (_) {
        // Ignore
      }

      const onMove = (ev) => {
        if (ev.pointerId !== pid) return;
        ev.preventDefault();
        const scale = displayScale > 0 ? displayScale : 1;
        const dx = (ev.clientX - startClientX) / scale;
        const dy = (ev.clientY - startClientY) / scale;

        const newWidth = Math.round(clamp(startW + dx, 140, LOGICAL_WIDTH - box.x - 10));
        const newFontSize = clamp(Math.round(startFontSize * (newWidth / startW) * 10) / 10, 14, 72);
        const font = Store.getFontById(appCtx.state, box.fontId);
        const measured = measureHandwritingBlock(
          box.text,
          newWidth,
          newFontSize,
          box.lineHeight || appCtx.state.settings.lineHeight,
          font,
          appCtx.state.settings
        );
        const newHeight = Math.round(Math.max(64, startH + dy, measured.contentHeight));

        box.width = newWidth;
        box.height = newHeight;
        box.fontSize = newFontSize;
        positionBoxElement(boxEl, box);
        drawSingleBoxCanvas(boxEl, box);
      };

      const onEnd = (ev) => {
        if (ev.pointerId !== pid) return;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onEnd);
        try {
          resizeBtn.releasePointerCapture(pid);
        } catch (_) {
          // Ignore
        }
        Store.saveState(appCtx.state);
        syncStagePaper();
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onEnd);
      window.addEventListener('pointercancel', onEnd);
    });
  }

  function renderBoxes() {
    if (!boxesLayerEl || !appCtx) return;
    const boxes = appCtx.state.boxes || [];
    boxesLayerEl.innerHTML = '';

    for (const box of boxes) {
      const font = Store.getFontById(appCtx.state, box.fontId);
      const boxEl = document.createElement('div');
      boxEl.className = `hw-box${box.id === selectedBoxId ? ' is-selected' : ''}`;
      boxEl.dataset.boxId = box.id;
      boxEl.setAttribute('role', 'group');
      boxEl.setAttribute('aria-label', `手寫文字框（${font ? font.name : '字型'}）`);

      const toolbar = document.createElement('div');
      toolbar.className = 'hw-box-toolbar';

      const fontTag = document.createElement('span');
      fontTag.className = 'hw-box-font-tag';
      fontTag.textContent = font ? font.name : '我嘅字型';

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'hw-box-delete';
      delBtn.textContent = '×';
      delBtn.title = '刪除手寫框';
      delBtn.setAttribute('aria-label', '刪除手寫框');

      toolbar.append(fontTag, delBtn);

      const cTL = document.createElement('span');
      cTL.className = 'hw-box-corner hw-box-corner--tl';
      const cTR = document.createElement('span');
      cTR.className = 'hw-box-corner hw-box-corner--tr';
      const cBL = document.createElement('span');
      cBL.className = 'hw-box-corner hw-box-corner--bl';

      const resizeBtn = document.createElement('button');
      resizeBtn.type = 'button';
      resizeBtn.className = 'hw-box-resize';
      resizeBtn.textContent = '⤢';
      resizeBtn.title = '拉動調整大小';
      resizeBtn.setAttribute('aria-label', '調整手寫框大小');

      const boxCanvas = document.createElement('canvas');
      boxCanvas.className = 'hw-box-canvas';

      boxEl.append(boxCanvas, toolbar, cTL, cTR, cBL, resizeBtn);
      positionBoxElement(boxEl, box);
      boxesLayerEl.appendChild(boxEl);
      drawSingleBoxCanvas(boxEl, box);
      wireBoxInteractions(boxEl, box);
    }

    if (boxCountEl) {
      boxCountEl.textContent = `${boxes.length} 個手寫框`;
    }
  }

  function renderStage() {
    if (!appCtx) return;
    const activeFont = Store.getActiveFont(appCtx.state);
    if (activeFontBadgeEl && activeFont) {
      activeFontBadgeEl.textContent = `使用字型：${activeFont.name}`;
    }
    if (typedTextareaEl && document.activeElement !== typedTextareaEl) {
      typedTextareaEl.value = appCtx.state.typedNote || '';
    }
    syncStagePaper();
    renderBoxes();
  }

  function deleteBox(boxId) {
    appCtx.state.boxes = (appCtx.state.boxes || []).filter((b) => b.id !== boxId);
    if (selectedBoxId === boxId) selectedBoxId = null;
    Store.saveState(appCtx.state);
    renderStage();
    appCtx.UI.toast('已刪除手寫文字框');
  }

  function convertTextToBox(customText) {
    const raw = typeof customText === 'string'
      ? customText
      : (tthTextareaEl ? tthTextareaEl.value : '');
    const text = raw.replace(/\r\n/g, '\n');
    if (!text.trim()) {
      appCtx.UI.toast('請先輸入或貼上想轉換嘅文字');
      return null;
    }

    if (typeof customText === 'string' && tthTextareaEl) {
      tthTextareaEl.value = text;
    }

    const state = appCtx.state;
    const settings = state.settings;
    const activeFont = Store.getActiveFont(state);

    // Keep typed reference side-by-side on paper
    state.typedNote = text;
    state.showTypedNote = true;
    if (typedTextareaEl) typedTextareaEl.value = text;

    const existingBoxes = state.boxes || [];
    const boxX = 412;
    const boxWidth = 376;
    let boxY = 26;
    if (existingBoxes.length > 0) {
      let maxBottom = 26;
      for (const b of existingBoxes) {
        maxBottom = Math.max(maxBottom, b.y + b.height);
      }
      boxY = maxBottom + 20;
    }

    const fontSize = settings.fontSize || 28;
    const lineHeight = settings.lineHeight || 1.85;
    const measured = measureHandwritingBlock(text, boxWidth, fontSize, lineHeight, activeFont, settings);

    const newBox = {
      id: `box_${Date.now()}_${existingBoxes.length + 1}`,
      text,
      fontId: activeFont ? activeFont.id : state.activeFontId,
      x: boxX,
      y: boxY,
      width: boxWidth,
      height: Math.round(measured.contentHeight),
      fontSize,
      lineHeight,
      inkColor: null
    };

    state.boxes.push(newBox);
    selectedBoxId = newBox.id;
    Store.saveState(state);

    render();
    if (typeof appCtx.closePanelSheet === 'function') {
      appCtx.closePanelSheet();
    }
    appCtx.UI.toast('已轉換成手寫文字框，可拖動或拉角縮放');
    return newBox;
  }

  function updateTthAnalysis() {
    if (!appCtx || !tthTextareaEl) return lastAnalysisInfo;
    const text = tthTextareaEl.value || '';
    const activeFont = Store.getActiveFont(appCtx.state);
    const settings = appCtx.state.settings;
    const info = measureHandwritingBlock(text, 376, settings.fontSize || 28, settings.lineHeight || 1.85, activeFont, settings);
    lastAnalysisInfo = info;

    const totalGlyphsWritten = Object.keys((activeFont && activeFont.glyphs) || {}).length;
    if (honestCountsEl) {
      if (info.totalChars === 0) {
        honestCountsEl.textContent = '輸入或貼上筆記後，即刻計算親筆與生成字數';
      } else if (totalGlyphsWritten === 0) {
        honestCountsEl.textContent = `親筆 0 / 暫未有字跡（預設示範 ${info.totalChars} 字）`;
      } else if (settings.inferStyle) {
        honestCountsEl.textContent = `親筆 ${info.writtenCount} / 根據你字跡生成 ${info.inferredCount}`;
      } else {
        honestCountsEl.textContent = `親筆 ${info.writtenCount} / 未寫 ${info.totalChars - info.writtenCount}`;
      }
    }

    if (cjkNoteEl) {
      cjkNoteEl.hidden = !(info.inferredCjkCount > 0 && info.inferActive);
    }

    if (styleSummaryEl && info.profile) {
      styleSummaryEl.innerHTML = '';
      for (const line of info.profile.summaryLines) {
        const chip = document.createElement('span');
        chip.className = `style-chip${info.profile.ready ? '' : ' is-pending'}`;
        chip.textContent = line;
        styleSummaryEl.appendChild(chip);
      }
    }

    if (missingWrapEl && missingChipsEl) {
      missingChipsEl.innerHTML = '';
      if (info.missingChars.length === 0) {
        missingWrapEl.hidden = true;
      } else {
        missingWrapEl.hidden = false;
        const previewMissing = info.missingChars.slice(0, 24);
        for (const ch of previewMissing) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'missing-char-chip';
          btn.textContent = ch;
          btn.title = `去寫「${ch}」`;
          btn.addEventListener('click', () => {
            const af = Store.getActiveFont(appCtx.state);
            if (af && !Store.BASE_SET.has(ch) && !af.customChars.includes(ch)) {
              af.customChars.push(ch);
              Store.saveState(appCtx.state);
              appCtx.onDataChanged();
            }
            if (typeof appCtx.closePanelSheet === 'function') {
              appCtx.closePanelSheet();
            }
            appCtx.openWrite(ch, 'notes');
          });
          missingChipsEl.appendChild(btn);
        }
      }
    }

    return info;
  }

  function render() {
    if (!appCtx) return lastAnalysisInfo;
    renderStage();
    return updateTthAnalysis();
  }

  function exportPNG() {
    const state = appCtx.state;
    const logicalWidth = LOGICAL_WIDTH;
    const logicalHeight = computeLogicalHeight();
    const scale = 2;

    const offscreen = document.createElement('canvas');
    offscreen.width = Math.round(logicalWidth * scale);
    offscreen.height = Math.round(logicalHeight * scale);

    const c = offscreen.getContext('2d');
    c.setTransform(scale, 0, 0, scale, 0, 0);

    drawPaperBackground(c, logicalWidth, logicalHeight, state.settings);

    if (state.showTypedNote && state.typedNote && state.typedNote.trim()) {
      drawTypedNoteToCanvas(c, state.typedNote, getTypedRect(state.settings.showMargin));
    }

    for (const box of state.boxes || []) {
      const font = Store.getFontById(state, box.fontId);
      c.save();
      c.translate(box.x, box.y);
      c.beginPath();
      c.rect(0, 0, box.width, box.height);
      c.clip();
      renderHandwritingBlock(c, box, font, state.settings);
      c.restore();
    }

    const dataUrl = offscreen.toDataURL('image/png');

    return new Promise((resolve) => {
      offscreen.toBlob((blob) => {
        if (!blob) {
          resolve({
            blobSize: 0,
            dataUrlLength: dataUrl.length,
            width: offscreen.width,
            height: offscreen.height,
            logicalWidth,
            logicalHeight
          });
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = '我嘅字跡-筆記.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        appCtx.UI.toast('已匯出 2x 手寫筆記圖片 (PNG)');
        resolve({
          blobSize: blob.size,
          dataUrlLength: dataUrl.length,
          width: offscreen.width,
          height: offscreen.height,
          logicalWidth,
          logicalHeight
        });
      }, 'image/png');
    });
  }

  function setText(value) {
    if (tthTextareaEl) {
      tthTextareaEl.value = value;
    }
    return updateTthAnalysis();
  }

  function selectBox(boxId) {
    selectedBoxId = boxId;
    updateSelectionClasses();
  }

  window.HW = window.HW || {};
  window.HW.Notes = {
    LOGICAL_WIDTH,
    init,
    render,
    renderStage,
    updateTthAnalysis,
    convertTextToBox,
    deleteBox,
    selectBox,
    exportPNG,
    setText,
    syncControlsFromSettings,
    getLastRenderInfo: () => lastAnalysisInfo,
    getSelectedBoxId: () => selectedBoxId
  };
})();
