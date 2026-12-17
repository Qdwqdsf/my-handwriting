(function () {
  'use strict';

  const Store = window.HW.Store;

  const GUIDE_LINES = {
    cap: 0.22,
    xHeight: 0.44,
    baseline: 0.78
  };

  let appCtx = null;
  let canvas = null;
  let ctx = null;
  let wrapEl = null;

  let currentChar = 'A';
  let returnTab = 'grid';
  let strokes = [];
  let activeStroke = null;
  let activePointerId = null;
  let canvasCssSize = 400;

  let elCharDisplay = null;
  let elPosition = null;
  let elDoneBadge = null;
  let elFontPill = null;
  let elCategory = null;
  let elDeleteCustom = null;
  let elRemoveGlyph = null;
  let elUndo = null;
  let elClear = null;
  let elPrev = null;
  let elNext = null;
  let elSave = null;
  let elSaveNext = null;
  let elPenSlider = null;
  let elPenValue = null;
  let elPenDot = null;
  let elPenOnlyToggle = null;
  let elModeHint = null;

  function init(context) {
    appCtx = context;
    canvas = document.getElementById('write-canvas');
    ctx = canvas.getContext('2d');
    wrapEl = document.getElementById('write-canvas-wrap');

    elCharDisplay = document.getElementById('write-char-display');
    elPosition = document.getElementById('write-position');
    elDoneBadge = document.getElementById('write-done-badge');
    elFontPill = document.getElementById('write-font-pill');
    elCategory = document.getElementById('write-category-label');
    elDeleteCustom = document.getElementById('btn-delete-custom-char');
    elRemoveGlyph = document.getElementById('btn-remove-glyph');

    elUndo = document.getElementById('btn-undo');
    elClear = document.getElementById('btn-clear');
    elPrev = document.getElementById('btn-prev-char');
    elNext = document.getElementById('btn-next-char');
    elSave = document.getElementById('btn-save-char');
    elSaveNext = document.getElementById('btn-save-next');
    elPenSlider = document.getElementById('pen-width-slider');
    elPenValue = document.getElementById('pen-width-value');
    elPenDot = document.getElementById('pen-width-dot');
    elPenOnlyToggle = document.getElementById('toggle-pen-only');
    elModeHint = document.getElementById('write-mode-hint');

    document.getElementById('btn-write-back').addEventListener('click', () => {
      appCtx.openView(returnTab || 'grid');
    });

    elUndo.addEventListener('click', undo);
    elClear.addEventListener('click', clearCanvas);
    elPrev.addEventListener('click', () => stepChar(-1));
    elNext.addEventListener('click', () => stepChar(1));
    elSave.addEventListener('click', () => saveCurrent(false));
    elSaveNext.addEventListener('click', () => saveCurrent(true));
    elRemoveGlyph.addEventListener('click', handleRemoveGlyph);
    elDeleteCustom.addEventListener('click', handleDeleteCustom);

    syncControlsFromSettings();

    elPenOnlyToggle.addEventListener('change', () => {
      appCtx.state.settings.penOnly = elPenOnlyToggle.checked;
      Store.saveState(appCtx.state);
      syncControlsFromSettings();
    });

    elPenSlider.addEventListener('input', () => {
      const val = parseFloat(elPenSlider.value) || 5;
      appCtx.state.settings.penWidth = val;
      Store.saveState(appCtx.state);
      updatePenPreview(val);
      redraw();
    });

    // Pointer Events only (supports Apple Pencil, touch, mouse)
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => resizeCanvas());
      ro.observe(wrapEl);
    } else {
      window.addEventListener('resize', resizeCanvas);
    }

    document.addEventListener('keydown', onKeyDown);
  }

  function syncControlsFromSettings() {
    if (!appCtx) return;
    const s = appCtx.state.settings;
    const penWidth = s.penWidth || 5;
    if (elPenSlider) elPenSlider.value = String(penWidth);
    updatePenPreview(penWidth);

    const penOnly = Boolean(s.penOnly);
    if (elPenOnlyToggle) elPenOnlyToggle.checked = penOnly;
    const settingsPenToggle = document.getElementById('settings-toggle-pen-only');
    if (settingsPenToggle) settingsPenToggle.checked = penOnly;
    if (elModeHint) {
      elModeHint.textContent = penOnly
        ? '✏️ 只接受 Apple Pencil，手掌掂到唔會畫'
        : '👆 手指/滑鼠都寫得';
      elModeHint.classList.toggle('is-pen-only', penOnly);
    }
  }

  function updatePenPreview(val) {
    elPenValue.textContent = String(val);
    const dotSize = Math.max(4, Math.min(20, val * 1.6));
    elPenDot.style.width = `${dotSize}px`;
    elPenDot.style.height = `${dotSize}px`;
  }

  function open(char, originTab) {
    const all = Store.getAllChars(appCtx.state);
    if (!all.includes(char)) {
      currentChar = all[0] || 'A';
    } else {
      currentChar = char;
    }
    if (originTab) {
      returnTab = originTab;
    }

    const existing = appCtx.state.glyphs[currentChar];
    strokes = existing ? existing.strokes.map((s) => s.map((pt) => ({ ...pt }))) : [];
    activeStroke = null;
    activePointerId = null;

    syncControlsFromSettings();
    syncHeader();
    resizeCanvas();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resizeCanvas());
    }
  }

  function syncHeader() {
    const all = Store.getAllChars(appCtx.state);
    const idx = all.indexOf(currentChar);
    const isSaved = Boolean(appCtx.state.glyphs[currentChar]);
    const isCustom = !Store.BASE_SET.has(currentChar);

    elCharDisplay.textContent = currentChar;
    elPosition.textContent = `${idx >= 0 ? idx + 1 : 1} / ${all.length}`;
    elCategory.textContent = Store.getCategoryLabel(currentChar);
    if (elFontPill) {
      const af = Store.getActiveFont(appCtx.state);
      elFontPill.textContent = af ? af.name : '我嘅字型 1';
    }

    if (isSaved) {
      elDoneBadge.textContent = '已寫';
      elDoneBadge.classList.remove('is-empty');
      elDoneBadge.classList.add('is-done');
    } else {
      elDoneBadge.textContent = '未寫';
      elDoneBadge.classList.remove('is-done');
      elDoneBadge.classList.add('is-empty');
    }

    elDeleteCustom.hidden = !isCustom;
    elRemoveGlyph.hidden = !isSaved;
    updateActionButtons();
  }

  function updateActionButtons() {
    const hasStrokes = strokes.length > 0;
    elUndo.disabled = !hasStrokes;
    elClear.disabled = !hasStrokes;
  }

  function resizeCanvas() {
    if (!wrapEl || !canvas) return;
    const canvasRect = canvas.getBoundingClientRect();
    const rawW = canvasRect.width >= 10 ? canvasRect.width : (wrapEl.clientWidth || 400);
    const cssSize = Math.max(220, Math.round(rawW));
    canvasCssSize = cssSize;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);

    canvas.width = Math.round(cssSize * dpr);
    canvas.height = Math.round(cssSize * dpr);
    ctx.setTransform(canvas.width / cssSize, 0, 0, canvas.height / cssSize, 0, 0);
    redraw();
  }

  function drawGuides() {
    const w = canvasCssSize;
    const h = canvasCssSize;

    // Cream paper fill
    ctx.fillStyle = '#FFFDF9';
    ctx.fillRect(0, 0, w, h);

    // Subtle vertical center guide
    ctx.save();
    ctx.strokeStyle = 'rgba(206, 191, 166, 0.32)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(w / 2, 16);
    ctx.lineTo(w / 2, h - 16);
    ctx.stroke();

    // Horizontal typography guides: 大楷高 / 細楷高 / 基線
    const lines = [
      { y: GUIDE_LINES.cap * h, label: '大楷高', color: 'rgba(130, 160, 196, 0.55)', dash: [6, 5] },
      { y: GUIDE_LINES.xHeight * h, label: '細楷高', color: 'rgba(130, 160, 196, 0.45)', dash: [4, 5] },
      { y: GUIDE_LINES.baseline * h, label: '基線', color: 'rgba(214, 103, 103, 0.55)', dash: [] }
    ];

    ctx.font = '600 12px "Noto Sans TC", sans-serif';
    ctx.textBaseline = 'bottom';

    for (const line of lines) {
      ctx.setLineDash(line.dash);
      ctx.strokeStyle = line.color;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(10, line.y);
      ctx.lineTo(w - 10, line.y);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(101, 113, 131, 0.78)';
      ctx.fillText(line.label, 12, line.y - 4);
    }

    // Faint template character aligned to baseline / cap-height
    const capPx = GUIDE_LINES.cap * h;
    const basePx = GUIDE_LINES.baseline * h;
    const spanPx = basePx - capPx;
    const templateFontSize = Math.round(spanPx * 1.18);

    ctx.font = `500 ${templateFontSize}px "Noto Sans TC", "PingFang HK", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(30, 58, 95, 0.11)';

    const isCustom = !Store.BASE_SET.has(currentChar);
    const drawY = isCustom ? basePx - spanPx * 0.06 : basePx;
    ctx.fillText(currentChar, w / 2, drawY);
    ctx.restore();
  }

  function redraw() {
    if (!ctx) return;
    drawGuides();
    const baseWidth = (appCtx.state.settings.penWidth || 5) * (canvasCssSize / 340);
    const allStrokes = activeStroke ? [...strokes, activeStroke] : strokes;
    Store.drawStrokesCanvas(ctx, allStrokes, 0, 0, canvasCssSize, canvasCssSize, {
      color: appCtx.state.settings.inkColor || '#1B498A',
      baseWidth
    });
  }

  function getPointFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || canvasCssSize;
    const h = rect.height || canvasCssSize;
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / w));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / h));

    let p = 0.5;
    if (typeof e.pressure === 'number' && e.pressure > 0) {
      // Pen reports real pressure; mouse/touch often report 0.5 default
      p = e.pointerType === 'pen' ? e.pressure : (e.pressure !== 0.5 ? e.pressure : 0.52);
    }
    return { x, y, p };
  }

  function onPointerDown(e) {
    // Ignore secondary simultaneous pointers while a stroke is active
    if (activePointerId !== null) return;

    // Auto-enable penOnly the first time a pen pointer is detected
    if (e.pointerType === 'pen' && !appCtx.state.settings.penDetected) {
      appCtx.state.settings.penDetected = true;
      appCtx.state.settings.penOnly = true;
      Store.saveState(appCtx.state);
      syncControlsFromSettings();
    }

    if (appCtx.state.settings.penOnly && e.pointerType !== 'pen') {
      if (e.pointerType === 'touch') e.preventDefault();
      return;
    }

    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();

    activePointerId = e.pointerId;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (_) {
      // Ignore synthetic PointerEvent environments without active pointer IDs
    }

    activeStroke = [getPointFromEvent(e)];
    redraw();
  }

  function onPointerMove(e) {
    if (activePointerId === null || e.pointerId !== activePointerId || !activeStroke) return;
    e.preventDefault();
    const coalesced = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : null;
    const events = coalesced && coalesced.length > 0 ? coalesced : [e];
    let added = false;
    for (const ev of events) {
      const pt = getPointFromEvent(ev);
      const prev = activeStroke[activeStroke.length - 1];
      const dx = pt.x - prev.x;
      const dy = pt.y - prev.y;
      if (dx * dx + dy * dy < 0.000004) continue;
      activeStroke.push(pt);
      added = true;
    }
    if (added) redraw();
  }

  function finishStroke(e, isCancel) {
    if (activePointerId === null || !e || e.pointerId !== activePointerId) return;
    if (!isCancel && activeStroke && activeStroke.length > 0 && typeof e.clientX === 'number') {
      const pt = getPointFromEvent(e);
      const prev = activeStroke[activeStroke.length - 1];
      const dx = pt.x - prev.x;
      const dy = pt.y - prev.y;
      if (dx * dx + dy * dy >= 0.000001) {
        activeStroke.push(pt);
      }
    }
    if (activeStroke && activeStroke.length > 0) {
      strokes.push(activeStroke);
    }
    activeStroke = null;
    try {
      canvas.releasePointerCapture(activePointerId);
    } catch (_) {
      // Ignore
    }
    activePointerId = null;
    updateActionButtons();
    redraw();
  }

  function onPointerUp(e) {
    finishStroke(e, false);
  }

  function onPointerCancel(e) {
    finishStroke(e, true);
  }

  function undo() {
    if (strokes.length === 0) return;
    strokes.pop();
    updateActionButtons();
    redraw();
  }

  function clearCanvas() {
    strokes = [];
    activeStroke = null;
    updateActionButtons();
    redraw();
  }

  function stepChar(delta) {
    const all = Store.getAllChars(appCtx.state);
    if (all.length === 0) return;
    const idx = all.indexOf(currentChar);
    const nextIdx = (idx + delta + all.length) % all.length;
    open(all[nextIdx]);
  }

  function saveCurrent(goNext) {
    const normalized = Store.normalizeStrokes(strokes);
    if (normalized.length === 0) {
      appCtx.UI.toast('畫板仲係空白，請先寫低字跡先儲存');
      return false;
    }

    appCtx.state.glyphs[currentChar] = {
      strokes: normalized,
      updatedAt: Date.now(),
      penWidth: appCtx.state.settings.penWidth || 5
    };

    const res = Store.saveState(appCtx.state);
    if (!res.ok) {
      appCtx.UI.toast('儲存失敗：瀏覽器空間不足');
      return false;
    }

    appCtx.onDataChanged();
    syncHeader();

    if (goNext) {
      appCtx.UI.toast(`已儲存「${currentChar}」`);
      stepChar(1);
    } else {
      appCtx.UI.toast(`已儲存「${currentChar}」字跡`);
    }
    return true;
  }

  function handleRemoveGlyph() {
    if (!appCtx.state.glyphs[currentChar]) return;
    delete appCtx.state.glyphs[currentChar];
    Store.saveState(appCtx.state);
    strokes = [];
    appCtx.onDataChanged();
    syncHeader();
    redraw();
    appCtx.UI.toast(`已移除「${currentChar}」嘅字跡`);
  }

  function handleDeleteCustom() {
    if (Store.BASE_SET.has(currentChar)) return;
    const target = currentChar;
    appCtx.UI.confirm({
      title: `刪除自訂字「${target}」`,
      message: `確定要由字帖刪除自訂字「${target}」同埋佢嘅筆劃資料？`,
      confirmText: '確認刪除',
      danger: true,
      onConfirm: () => {
        appCtx.deleteCustomChar(target);
        appCtx.openView(returnTab || 'grid');
      }
    });
  }

  function onKeyDown(e) {
    if (!appCtx || appCtx.getActiveView() !== 'write') return;
    if (appCtx.UI.isModalOpen()) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      undo();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepChar(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepChar(1);
    }
  }

  window.HW = window.HW || {};
  window.HW.Write = {
    init,
    open,
    resizeCanvas,
    syncControlsFromSettings,
    clearCanvas,
    getStrokes: () => strokes.map((s) => s.map((pt) => ({ ...pt }))),
    getCurrentChar: () => currentChar
  };
})();
