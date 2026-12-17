(function () {
  'use strict';

  const Store = window.HW.Store;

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
  let statsEl = null;

  let fontSlider = null;
  let fontValEl = null;
  let lineSlider = null;
  let lineValEl = null;
  let marginCheckbox = null;

  let lastRenderInfo = {
    totalChars: 0,
    writtenCount: 0,
    missingChars: [],
    lineCount: 0
  };

  function init(context) {
    appCtx = context;
    textarea = document.getElementById('notes-textarea');
    canvas = document.getElementById('notes-canvas');
    bannerEl = document.getElementById('notes-status-banner');
    statsEl = document.getElementById('notes-stats-text');

    fontSlider = document.getElementById('note-font-size');
    fontValEl = document.getElementById('note-font-size-val');
    lineSlider = document.getElementById('note-line-height');
    lineValEl = document.getElementById('note-line-height-val');
    marginCheckbox = document.getElementById('toggle-margin-line');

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

    document.getElementById('btn-export-png').addEventListener('click', () => {
      exportPNG();
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (appCtx.getActiveView() === 'notes') render();
      });
    }
  }

  function syncControlsFromSettings() {
    const s = appCtx.state.settings;
    fontSlider.value = String(s.fontSize);
    fontValEl.textContent = `${s.fontSize} px`;
    lineSlider.value = String(s.lineHeight);
    lineValEl.textContent = Number(s.lineHeight).toFixed(2);
    marginCheckbox.checked = Boolean(s.showMargin);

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

  function getCharAdvance(ch, fontSize, glyphs, measureCtx) {
    if (ch === ' ') return fontSize * 0.44;
    if (ch === '\t') return fontSize * 1.1;

    const glyph = glyphs[ch];
    if (glyph && glyph.strokes && glyph.strokes.length > 0) {
      const boxW = fontSize * 1.15;
      const b = Store.computeGlyphBounds(glyph.strokes);
      const strokeSpan = Math.max(0.06, b.maxX - b.minX);
      const pad = isCJK(ch) ? fontSize * 0.14 : fontSize * 0.12;
      return Math.max(fontSize * 0.20, strokeSpan * boxW + pad);
    }

    measureCtx.font = `500 ${Math.round(fontSize * 1.18)}px "Caveat", "Gaegu", "Noto Sans TC", cursive`;
    const m = measureCtx.measureText(ch);
    return Math.max(fontSize * 0.32, m.width + fontSize * 0.03);
  }

  function layoutParagraphs(text, maxWidth, fontSize, glyphs, measureCtx) {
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
        const widths = chars.map((c) => getCharAdvance(c, fontSize, glyphs, measureCtx));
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

    const measureCanvas = document.createElement('canvas');
    const measureCtx = measureCanvas.getContext('2d');
    const lines = layoutParagraphs(text, usableWidth, fontSize, glyphs, measureCtx);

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
    let charIndex = 0;

    for (let row = 0; row < lines.length; row++) {
      const lineItems = lines[row];
      const baselineY = topPad + (row + 0.78) * lineStep;
      let cursorX = leftPad;

      for (const item of lineItems) {
        const ch = item.ch;
        if (ch === ' ' || ch === '\t') {
          cursorX += item.w;
          charIndex++;
          continue;
        }

        totalVisibleChars++;
        const glyph = glyphs[ch];

        if (glyph && glyph.strokes && glyph.strokes.length > 0) {
          writtenCount++;
          const bounds = Store.computeGlyphBounds(glyph.strokes);
          const jitterY = seededSigned(charIndex, 11) * 1.5;
          const rotRad = (seededSigned(charIndex, 23) * 1.2 * Math.PI) / 180;

          // Align glyph's internal baseline (0.78 * boxSize) onto paper baselineY
          const boxTop = baselineY - 0.78 * boxSize + jitterY;
          const boxLeft = cursorX - bounds.minX * boxSize + fontSize * 0.04;
          const cx = boxLeft + ((bounds.minX + bounds.maxX) / 2) * boxSize;
          const cy = boxTop + 0.5 * boxSize;

          c.save();
          c.translate(cx, cy);
          c.rotate(rotRad);
          c.translate(-cx, -cy);
          Store.drawStrokesCanvas(c, glyph.strokes, boxLeft, boxTop, boxSize, boxSize, {
            color: inkColor,
            baseWidth: strokeWidth
          });
          c.restore();
        } else {
          if (!missingSet.has(ch)) {
            missingSet.add(ch);
            missingList.push(ch);
          }

          c.save();
          c.font = `500 ${Math.round(fontSize * 1.18)}px "Caveat", "Gaegu", "Noto Sans TC", cursive`;
          c.textBaseline = 'alphabetic';
          c.fillStyle = 'rgba(104, 115, 133, 0.72)';
          c.fillText(ch, cursorX, baselineY);
          c.restore();
        }

        cursorX += item.w;
        charIndex++;
      }
    }

    return {
      totalChars: totalVisibleChars,
      writtenCount,
      missingChars: missingList,
      lineCount: lines.length,
      width: targetCanvas.width,
      height: targetCanvas.height
    };
  }

  function updateBanner(info) {
    lastRenderInfo = info;
    const totalGlyphsWritten = Object.keys(appCtx.state.glyphs).length;

    bannerEl.innerHTML = '';
    bannerEl.classList.remove('is-warn', 'is-success');

    if (totalGlyphsWritten === 0) {
      bannerEl.classList.add('is-warn');
      const p = document.createElement('p');
      p.className = 'status-banner-msg';
      p.textContent = '你仲未寫任何字，暫時用示範字體預覽；去字帖寫低你嘅字跡啦';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary btn-sm';
      btn.textContent = '去字帖';
      btn.addEventListener('click', () => appCtx.openTab('grid'));
      bannerEl.append(p, btn);
    } else if (info.missingChars.length > 0) {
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
    } else {
      bannerEl.classList.add('is-success');
      const p = document.createElement('p');
      p.className = 'status-banner-msg';
      p.textContent = '太好喇！呢篇筆記入面全部字都已經係你嘅親筆字跡 ✓';
      bannerEl.appendChild(p);
    }

    statsEl.textContent = `共 ${info.totalChars} 字（親筆 ${info.writtenCount} / 示範字體 ${info.totalChars - info.writtenCount}）`;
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
