(function () {
  'use strict';

  const Store = window.HW.Store;
  const StrokeFont = window.HW.StrokeFont;

  const SAMPLE_NOTES = [
    'The kidneys are two bean-shaped organs located below the rib cage.',
    'Each kidney contains about 1 million tiny filtering units called nephrons!',
    'Blood enters through the renal artery, where water, salts & urea are filtered.',
    'Useful glucose and 99% of the water are reabsorbed back into the blood.',
    'Excess fluid and waste leave as urine: roughly 1.5 litres per day.',
    'Stay hydrated (6-8 glasses of water) to keep your kidneys healthy!'
  ].join('\n');

  let appCtx = null;
  let textarea = null;
  let canvas = null;
  let bannerEl = null;
  let styleSummaryEl = null;
  let statsEl = null;

  let fontSlider = null;
  let fontValEl = null;
  let lineSlider = null;
  let lineValEl = null;
  let marginCheckbox = null;
  let inferCheckbox = null;

  let lastRenderInfo = {
    totalChars: 0,
    writtenCount: 0,
    inferredCount: 0,
    inferredStrokeCount: 0,
    inferredCjkCount: 0,
    missingChars: [],
    inferActive: false,
    profile: null,
    lineCount: 0
  };

  function init(context) {
    appCtx = context;
    textarea = document.getElementById('notes-textarea');
    canvas = document.getElementById('notes-canvas');
    bannerEl = document.getElementById('notes-status-banner');
    styleSummaryEl = document.getElementById('notes-style-summary');
    statsEl = document.getElementById('notes-stats-text');

    fontSlider = document.getElementById('note-font-size');
    fontValEl = document.getElementById('note-font-size-val');
    lineSlider = document.getElementById('note-line-height');
    lineValEl = document.getElementById('note-line-height-val');
    marginCheckbox = document.getElementById('toggle-margin-line');
    inferCheckbox = document.getElementById('toggle-infer-style');

    textarea.value = SAMPLE_NOTES;
    syncControlsFromSettings();

    textarea.addEventListener('input', () => {
      render();
    });

    document.getElementById('btn-reset-sample').addEventListener('click', () => {
      textarea.value = SAMPLE_NOTES;
      render();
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
  }

  function syncControlsFromSettings() {
    const s = appCtx.state.settings;
    fontSlider.value = String(s.fontSize);
    fontValEl.textContent = `${s.fontSize} px`;
    lineSlider.value = String(s.lineHeight);
    lineValEl.textContent = Number(s.lineHeight).toFixed(2);
    marginCheckbox.checked = Boolean(s.showMargin);
    if (inferCheckbox) {
      inferCheckbox.checked = Boolean(s.inferStyle);
    }

    document.querySelectorAll('#ink-swatches .swatch-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.color === s.inkColor);
    });

    document.querySelectorAll('#paper-style-btns .seg-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.paper === s.paperStyle);
    });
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
    const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
    const lines = [];

    for (const para of paragraphs) {
      if (para.length === 0) {
        lines.push([]);
        continue;
      }

      // Tokenize into words, whitespace runs, and individual CJK characters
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
            // Very long single word: break character by character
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
            currLine.push({ ch: chars[i], w: widths[i] });
          }
          currWidth = tokWidth;
        }
      }

      lines.push(currLine);
    }

    return lines;
  }

  function renderNotesToCanvas(targetCanvas, opts) {
    const options = opts || {};
    const text = typeof options.text === 'string' ? options.text : (textarea ? textarea.value : SAMPLE_NOTES);
    const settings = appCtx.state.settings;
    const glyphs = appCtx.state.glyphs;

    const logicalWidth = options.logicalWidth || 820;
    const scale = options.scale || Math.min(window.devicePixelRatio || 1, 2);
    const fontSize = settings.fontSize || 28;
    const lineStep = Math.round(fontSize * (settings.lineHeight || 1.85));
    const showMargin = Boolean(settings.showMargin);
    const leftPad = showMargin ? 74 : 42;
    const rightPad = 36;
    const topPad = 48;
    const bottomPad = 48;
    const usableWidth = logicalWidth - leftPad - rightPad;

    const profile = Store.computeStyleProfile(glyphs, { penWidth: settings.penWidth });
    const totalGlyphsWritten = Object.keys(glyphs).length;
    const inferActive = Boolean(settings.inferStyle) && totalGlyphsWritten > 0;
    const styleCtx = { inferActive, profile };

    const measureCanvas = document.createElement('canvas');
    const measureCtx = measureCanvas.getContext('2d');
    const lines = layoutParagraphs(text, usableWidth, fontSize, glyphs, measureCtx, styleCtx);

    const minRows = 9;
    const totalRows = Math.max(minRows, lines.length);
    const logicalHeight = topPad + totalRows * lineStep + bottomPad;

    targetCanvas.width = Math.round(logicalWidth * scale);
    targetCanvas.height = Math.round(logicalHeight * scale);

    const c = targetCanvas.getContext('2d');
    c.setTransform(scale, 0, 0, scale, 0, 0);

    // Paper background
    c.fillStyle = '#FFFDF7';
    c.fillRect(0, 0, logicalWidth, logicalHeight);

    // Subtle top header tint
    c.fillStyle = 'rgba(246, 239, 226, 0.36)';
    c.fillRect(0, 0, logicalWidth, topPad - 12);

    // Paper pattern
    if (settings.paperStyle === 'lined') {
      c.strokeStyle = '#D7E3F0';
      c.lineWidth = 1.1;
      for (let row = 0; row < totalRows; row++) {
        const y = topPad + (row + 0.78) * lineStep;
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(logicalWidth, y);
        c.stroke();
      }
    } else if (settings.paperStyle === 'grid') {
      const gridStep = Math.max(20, Math.round(lineStep / 2));
      c.strokeStyle = 'rgba(205, 220, 235, 0.62)';
      c.lineWidth = 1;
      for (let gx = gridStep; gx < logicalWidth; gx += gridStep) {
        c.beginPath();
        c.moveTo(gx, 0);
        c.lineTo(gx, logicalHeight);
        c.stroke();
      }
      for (let gy = gridStep; gy < logicalHeight; gy += gridStep) {
        c.beginPath();
        c.moveTo(0, gy);
        c.lineTo(logicalWidth, gy);
        c.stroke();
      }
    }

    // Optional red margin line
    if (showMargin) {
      c.strokeStyle = 'rgba(214, 103, 103, 0.62)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(leftPad - 18, 0);
      c.lineTo(leftPad - 18, logicalHeight);
      c.stroke();
    }

    // Render characters
    const inkColor = settings.inkColor || '#1B498A';
    const boxSize = fontSize * 1.15;
    const strokeWidth = Math.max(1.3, fontSize * 0.085);
    const missingSet = new Set();
    const missingList = [];
    let totalVisibleChars = 0;
    let writtenCount = 0;
    let inferredCount = 0;
    let inferredStrokeCount = 0;
    let inferredCjkCount = 0;
    let visibleCharIdx = 0;

    for (let row = 0; row < lines.length; row++) {
      const lineItems = lines[row];
      const baselineY = topPad + (row + 0.78) * lineStep;
      let cursorX = leftPad;

      for (const item of lineItems) {
        const ch = item.ch;
        if (ch === ' ' || ch === '\t') {
          cursorX += item.w;
          continue;
        }

        totalVisibleChars++;
        const glyph = glyphs[ch];

        if (glyph && glyph.strokes && glyph.strokes.length > 0) {
          writtenCount++;
          const jitterY = seededSigned(visibleCharIdx, 11) * 1.5;
          const rotRad = (seededSigned(visibleCharIdx, 23) * 1.2 * Math.PI) / 180;

          // Align fitted glyph's internal baseline (0.78 * boxSize) onto paper baselineY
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
        } else {
          if (!missingSet.has(ch)) {
            missingSet.add(ch);
            missingList.push(ch);
          }

          if (StrokeFont && StrokeFont.hasChar(ch)) {
            if (inferActive) {
              inferredCount++;
              inferredStrokeCount++;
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
            // Unwritten Chinese / fallback glyphs: apply style transforms + layered ink-roughness texture
            inferredCount++;
            inferredCjkCount++;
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

            // Layered offset ink passes to break clean digital vector edges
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
        }

        cursorX += item.w;
        visibleCharIdx++;
      }
    }

    return {
      totalChars: totalVisibleChars,
      writtenCount,
      inferredCount,
      inferredStrokeCount,
      inferredCjkCount,
      missingChars: missingList,
      inferActive,
      profile,
      lineCount: lines.length,
      width: targetCanvas.width,
      height: targetCanvas.height
    };
  }

  function renderStyleSummaryBar(profile) {
    if (!styleSummaryEl || !profile) return;
    styleSummaryEl.innerHTML = '';

    const title = document.createElement('span');
    title.className = 'style-summary-title';
    title.textContent = '字跡風格';

    const row = document.createElement('div');
    row.className = 'style-chip-row';

    for (const line of profile.summaryLines) {
      const chip = document.createElement('span');
      chip.className = `style-chip${profile.ready ? '' : ' is-pending'}`;
      chip.textContent = line;
      row.appendChild(chip);
    }

    const note = document.createElement('p');
    note.className = 'style-honest-note';
    note.textContent = '未寫嘅英文、數字同符號會按你嘅傾斜、筆粗、字寬同抖動參數以筆劃生成；寫多啲字會越嚟越似你（未寫中文暫以墨跡風格模擬）。';

    styleSummaryEl.append(title, row, note);
  }

  function updateBanner(info) {
    lastRenderInfo = info;
    const totalGlyphsWritten = Object.keys(appCtx.state.glyphs).length;
    const inferOn = Boolean(appCtx.state.settings.inferStyle);

    bannerEl.innerHTML = '';
    bannerEl.classList.remove('is-warn', 'is-success');

    if (totalGlyphsWritten === 0) {
      bannerEl.classList.add('is-warn');
      const p = document.createElement('p');
      p.className = 'status-banner-msg';
      p.textContent = '你仲未寫任何字，暫時用預設筆劃示範預覽；去字帖寫低你嘅字跡啦';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary btn-sm';
      btn.textContent = '去字帖';
      btn.addEventListener('click', () => appCtx.openTab('grid'));
      bannerEl.append(p, btn);
      statsEl.textContent = `共 ${info.totalChars} 字（親筆 0 / 預設示範 ${info.totalChars}）`;
    } else if (info.missingChars.length === 0) {
      bannerEl.classList.add('is-success');
      const p = document.createElement('p');
      p.className = 'status-banner-msg';
      p.textContent = '太好喇！呢篇筆記入面全部字都已經係你嘅親筆字跡 ✓';
      bannerEl.appendChild(p);
      statsEl.textContent = `共 ${info.totalChars} 字（親筆 ${info.writtenCount} / 根據你字跡生成 0）`;
    } else if (inferOn) {
      bannerEl.classList.add('is-success');
      const p = document.createElement('p');
      p.className = 'status-banner-msg';
      const cjkSuffix = info.inferredCjkCount > 0 ? '（含中文墨跡模擬）' : '';
      p.textContent = `親筆 ${info.writtenCount} / 根據你字跡生成 ${info.inferredCount}${cjkSuffix} · 寫多啲字會更貼近你手勢`;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary btn-sm';
      btn.textContent = '去寫埋佢';
      btn.addEventListener('click', () => {
        const firstMissing = info.missingChars[0];
        if (!Store.BASE_SET.has(firstMissing) && !appCtx.state.customChars.includes(firstMissing)) {
          appCtx.state.customChars.push(firstMissing);
          Store.saveState(appCtx.state);
          appCtx.onDataChanged();
        }
        appCtx.openWrite(firstMissing, 'notes');
      });
      bannerEl.append(p, btn);
      statsEl.textContent = `共 ${info.totalChars} 字（親筆 ${info.writtenCount} / 根據你字跡生成 ${info.inferredCount}）`;
    } else {
      bannerEl.classList.add('is-warn');
      const previewList = info.missingChars.slice(0, 18).join(' ');
      const suffix = info.missingChars.length > 18 ? '…' : '';
      const p = document.createElement('p');
      p.className = 'status-banner-msg';
      p.textContent = `仲有 ${info.missingChars.length} 個字未寫：${previewList}${suffix}`;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary btn-sm';
      btn.textContent = '去寫埋佢';
      btn.addEventListener('click', () => {
        const firstMissing = info.missingChars[0];
        if (!Store.BASE_SET.has(firstMissing) && !appCtx.state.customChars.includes(firstMissing)) {
          appCtx.state.customChars.push(firstMissing);
          Store.saveState(appCtx.state);
          appCtx.onDataChanged();
        }
        appCtx.openWrite(firstMissing, 'notes');
      });
      bannerEl.append(p, btn);
      statsEl.textContent = `共 ${info.totalChars} 字（親筆 ${info.writtenCount} / 未寫 ${info.totalChars - info.writtenCount}）`;
    }

    renderStyleSummaryBar(info.profile);
  }

  function render() {
    if (!canvas || !appCtx) return;
    const info = renderNotesToCanvas(canvas, { logicalWidth: 820 });
    updateBanner(info);
    return info;
  }

  function exportPNG() {
    const offscreen = document.createElement('canvas');
    renderNotesToCanvas(offscreen, { logicalWidth: 900, scale: 2 });
    const dataUrl = offscreen.toDataURL('image/png');

    return new Promise((resolve) => {
      offscreen.toBlob((blob) => {
        if (!blob) {
          resolve({ blobSize: 0, dataUrlLength: dataUrl.length });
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
        appCtx.UI.toast('已下載手寫筆記圖片 (PNG)');
        resolve({
          blobSize: blob.size,
          dataUrlLength: dataUrl.length,
          width: offscreen.width,
          height: offscreen.height
        });
      }, 'image/png');
    });
  }

  function setText(value) {
    if (textarea) {
      textarea.value = value;
    }
    return render();
  }

  window.HW = window.HW || {};
  window.HW.Notes = {
    SAMPLE_NOTES,
    init,
    render,
    exportPNG,
    setText,
    syncControlsFromSettings,
    getLastRenderInfo: () => lastRenderInfo
  };
})();
