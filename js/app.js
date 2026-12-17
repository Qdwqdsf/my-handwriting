(function () {
  'use strict';

  const Store = window.HW.Store;
  const Write = window.HW.Write;
  const Notes = window.HW.Notes;

  let state = Store.loadState();
  let activeTab = 'grid';
  let activeView = 'grid';
  let activeFilter = 'all';

  let toastTimer = null;

  const UI = {
    isModalOpen() {
      const modal = document.getElementById('app-modal');
      return Boolean(modal && !modal.hidden);
    },

    toast(message) {
      const el = document.getElementById('app-toast');
      el.textContent = message;
      el.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        el.hidden = true;
      }, 2600);
    },

    closeModal() {
      const modal = document.getElementById('app-modal');
      modal.hidden = true;
    },

    openModal({ title, message, buttons }) {
      const modal = document.getElementById('app-modal');
      const titleEl = document.getElementById('modal-title');
      const msgEl = document.getElementById('modal-message');
      const actionsEl = document.getElementById('modal-actions');

      titleEl.textContent = title;
      msgEl.textContent = message;
      actionsEl.innerHTML = '';

      for (const b of buttons) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = b.className || 'btn btn-secondary';
        btn.textContent = b.label;
        btn.addEventListener('click', () => {
          UI.closeModal();
          if (b.onClick) b.onClick();
        });
        actionsEl.appendChild(btn);
      }

      modal.hidden = false;
    },

    confirm({ title, message, confirmText, danger, onConfirm }) {
      UI.openModal({
        title,
        message,
        buttons: [
          { label: '取消', className: 'btn btn-ghost' },
          {
            label: confirmText || '確定',
            className: danger ? 'btn btn-danger' : 'btn btn-primary',
            onClick: onConfirm
          }
        ]
      });
    }
  };

  const appCtx = {
    get state() {
      return state;
    },
    UI,
    getActiveView: () => activeView,
    openTab,
    openWrite,
    deleteCustomChar,
    onDataChanged
  };

  function openTab(tabName) {
    activeTab = tabName;
    activeView = tabName;

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const match = btn.dataset.tab === tabName;
      btn.classList.toggle('is-active', match);
      if (match) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    showView(tabName);

    if (tabName === 'grid') {
      renderGrid();
    } else if (tabName === 'notes') {
      Notes.syncControlsFromSettings();
      Notes.render();
    } else if (tabName === 'settings') {
      renderSettings();
    }
  }

  function openWrite(char, originTab) {
    activeView = 'write';
    showView('write');
    Write.open(char, originTab || activeTab);
  }

  function showView(viewName) {
    const views = ['grid', 'write', 'notes', 'settings'];
    for (const v of views) {
      const el = document.getElementById(`view-${v}`);
      if (!el) continue;
      const isCurrent = v === viewName;
      el.hidden = !isCurrent;
      el.classList.toggle('is-active', isCurrent);
    }
  }

  function getFilteredChars() {
    const all = Store.getAllChars(state);
    return all.filter((ch) => {
      const hasGlyph = Boolean(state.glyphs[ch]);
      if (activeFilter === 'all') return true;
      if (activeFilter === 'written') return hasGlyph;
      if (activeFilter === 'unwritten') return !hasGlyph;
      return Store.getCategory(ch) === activeFilter;
    });
  }

  function renderGrid() {
    const all = Store.getAllChars(state);
    const total = all.length;
    let doneCount = 0;
    for (const ch of all) {
      if (state.glyphs[ch]) doneCount++;
    }
    const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

    document.getElementById('progress-text').textContent = `已完成 ${doneCount} / ${total}（${pct}%）`;
    document.getElementById('progress-fill').style.width = `${pct}%`;
    document.getElementById('progress-bar-track').setAttribute('aria-valuenow', String(pct));

    const continueBtn = document.getElementById('btn-continue-write');
    const firstUnwritten = all.find((ch) => !state.glyphs[ch]);
    continueBtn.textContent = firstUnwritten ? `繼續書寫（${firstUnwritten}）` : '重溫字帖（A）';

    // Update filter chip active states
    document.querySelectorAll('#filter-chips .chip').forEach((chip) => {
      chip.classList.toggle('is-active', chip.dataset.filter === activeFilter);
    });

    const filtered = getFilteredChars();
    const gridEl = document.getElementById('glyph-grid');
    const emptyEl = document.getElementById('grid-empty-state');
    gridEl.innerHTML = '';

    if (filtered.length === 0) {
      emptyEl.hidden = false;
      return;
    }
    emptyEl.hidden = true;

    const inkColor = state.settings.inkColor || '#1B498A';
    const frag = document.createDocumentFragment();

    for (const ch of filtered) {
      const entry = state.glyphs[ch];
      const isDone = Boolean(entry);
      const isTruncated = isDone && Store.isTruncatedGlyph(entry.strokes);
      const isCustom = !Store.BASE_SET.has(ch);

      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = `glyph-cell${isDone ? ' is-done' : ''}${isTruncated ? ' is-truncated' : ''}`;
      cell.dataset.char = ch;
      cell.setAttribute(
        'aria-label',
        isTruncated ? `${ch}（太細，點擊重寫）` : `${ch}（${isDone ? '已寫' : '未寫'}）`
      );

      if (isCustom) {
        const tag = document.createElement('span');
        tag.className = 'glyph-cell-custom-tag';
        tag.textContent = '自訂';
        cell.appendChild(tag);
      }

      if (isDone) {
        const svgWrap = document.createElement('div');
        svgWrap.innerHTML = Store.strokesToSvgHtml(entry.strokes, inkColor, {
          char: ch,
          penWidth: entry.penWidth || state.settings.penWidth,
          fit: true
        });
        if (svgWrap.firstElementChild) {
          cell.appendChild(svgWrap.firstElementChild);
        }

        if (isTruncated) {
          const badge = document.createElement('span');
          badge.className = 'glyph-cell-rewrite-badge';
          badge.textContent = '太細·重寫';
          badge.title = '筆劃太細，點擊重寫';
          cell.appendChild(badge);
        } else {
          const tick = document.createElement('span');
          tick.className = 'glyph-cell-tick';
          tick.textContent = '✓';
          tick.setAttribute('aria-hidden', 'true');
          cell.appendChild(tick);
        }
      } else {
        const guide = document.createElement('span');
        guide.className = 'glyph-cell-guide';
        guide.textContent = ch;
        cell.appendChild(guide);
      }

      const label = document.createElement('span');
      label.className = 'glyph-cell-label';
      label.textContent = ch;
      cell.appendChild(label);

      cell.addEventListener('click', () => openWrite(ch, 'grid'));
      frag.appendChild(cell);
    }

    gridEl.appendChild(frag);
  }

  function addCustomChar(rawInput) {
    const trimmed = (rawInput || '').trim();
    if (!trimmed) {
      UI.toast('請輸入一個想新增嘅字元');
      return false;
    }
    const ch = Array.from(trimmed)[0];
    if (Store.BASE_SET.has(ch) || state.customChars.includes(ch)) {
      UI.toast(`「${ch}」已經喺字帖入面`);
      return false;
    }
    state.customChars.push(ch);
    Store.saveState(state);
    onDataChanged();
    UI.toast(`已新增自訂字「${ch}」`);
    return true;
  }

  function deleteCustomChar(char) {
    state.customChars = state.customChars.filter((c) => c !== char);
    delete state.glyphs[char];
    Store.saveState(state);
    onDataChanged();
    UI.toast(`已刪除自訂字「${char}」`);
  }

  function renderSettingsStyleProfile() {
    const container = document.getElementById('settings-style-profile');
    if (!container) return;
    container.innerHTML = '';

    const profile = Store.computeStyleProfile(state.glyphs, { penWidth: state.settings.penWidth });
    const row = document.createElement('div');
    row.className = 'style-chip-row';

    for (const line of profile.summaryLines) {
      const chip = document.createElement('span');
      chip.className = `style-chip${profile.ready ? '' : ' is-pending'}`;
      chip.textContent = line;
      row.appendChild(chip);
    }
    container.appendChild(row);

    const note = document.createElement('p');
    note.className = 'style-metrics-note';
    if (!profile.ready) {
      note.textContent = `目前已寫 ${profile.glyphCount} / 3 字。寫滿 3 個字元就會自動計算傾斜度、筆畫粗幼同比例。`;
    } else {
      note.textContent = `傾斜 ${profile.slantDeg}° · 粗幼 ${profile.thicknessFactor}x · 字寬 ${profile.scaleX}x · 大小楷比 ${profile.capToXRatio}`;
    }
    container.appendChild(note);
  }

  function renderSettings() {
    const glyphCount = Object.keys(state.glyphs).length;
    const jsonSize = JSON.stringify(state).length;
    const kb = (jsonSize / 1024).toFixed(1);
    document.getElementById('settings-storage-stats').textContent =
      `已儲存 ${glyphCount} 個字跡、${state.customChars.length} 個自訂字元（約 ${kb} KB）。所有資料均儲存在你嘅裝置本地瀏覽器內。`;

    renderSettingsStyleProfile();

    const listEl = document.getElementById('settings-custom-list');
    listEl.innerHTML = '';

    if (state.customChars.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'card-desc';
      empty.textContent = '暫時未有自訂字元。可以去「字帖」頁新增中文字或特別符號。';
      listEl.appendChild(empty);
      return;
    }

    for (const ch of state.customChars) {
      const item = document.createElement('div');
      item.className = 'custom-chip-item';

      const charBtn = document.createElement('button');
      charBtn.type = 'button';
      charBtn.className = 'custom-chip-char';
      charBtn.textContent = state.glyphs[ch] ? `${ch} ✓` : ch;
      charBtn.title = `書寫「${ch}」`;
      charBtn.addEventListener('click', () => openWrite(ch, 'settings'));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'custom-chip-del';
      delBtn.textContent = '×';
      delBtn.setAttribute('aria-label', `刪除自訂字 ${ch}`);
      delBtn.addEventListener('click', () => {
        UI.confirm({
          title: `刪除自訂字「${ch}」`,
          message: `確定要刪除自訂字「${ch}」同埋佢嘅手寫筆劃？`,
          confirmText: '刪除',
          danger: true,
          onConfirm: () => deleteCustomChar(ch)
        });
      });

      item.append(charBtn, delBtn);
      listEl.appendChild(item);
    }
  }

  function onDataChanged() {
    if (activeTab === 'grid' && activeView === 'grid') {
      renderGrid();
    } else if (activeTab === 'notes' && activeView === 'notes') {
      Notes.render();
    } else if (activeTab === 'settings' && activeView === 'settings') {
      renderSettings();
    }
  }

  function exportJSON() {
    const payload = {
      app: '我嘅字跡',
      version: '4.0',
      exportedAt: new Date().toISOString(),
      glyphs: state.glyphs,
      customChars: state.customChars,
      settings: state.settings
    };
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-handwriting-backup.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    UI.toast('已匯出字跡包 (JSON)');
  }

  function handleImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const check = Store.validateImportData(parsed);
        if (!check.valid) {
          UI.toast(`匯入失敗：${check.error}`);
          return;
        }
        const importedCount = Object.keys(check.data.glyphs).length;
        UI.openModal({
          title: '匯入字跡包',
          message: `偵測到 ${importedCount} 個字跡同 ${check.data.customChars.length} 個自訂字元。你想「合併」定係「完全取代」現有資料？`,
          buttons: [
            { label: '取消', className: 'btn btn-ghost' },
            {
              label: '合併（保留現有）',
              className: 'btn btn-secondary',
              onClick: () => applyImport(check.data, 'merge')
            },
            {
              label: '取代全部',
              className: 'btn btn-primary',
              onClick: () => applyImport(check.data, 'replace')
            }
          ]
        });
      } catch (_) {
        UI.toast('匯入失敗：無法解析 JSON 檔案');
      }
    };
    reader.readAsText(file);
  }

  function applyImport(data, mode) {
    if (mode === 'replace') {
      state.glyphs = data.glyphs;
      state.customChars = data.customChars;
      if (data.settings) state.settings = data.settings;
    } else {
      state.glyphs = { ...state.glyphs, ...data.glyphs };
      const set = new Set(state.customChars);
      for (const ch of data.customChars) {
        if (!Store.BASE_SET.has(ch) && !set.has(ch)) {
          set.add(ch);
          state.customChars.push(ch);
        }
      }
    }
    Store.saveState(state);
    Write.syncControlsFromSettings();
    Notes.syncControlsFromSettings();
    renderSettings();
    UI.toast(`成功匯入 ${Object.keys(data.glyphs).length} 個字跡`);
  }

  function wireEvents() {
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        openTab(btn.dataset.tab);
      });
    });

    document.getElementById('btn-continue-write').addEventListener('click', () => {
      const all = Store.getAllChars(state);
      const firstUnwritten = all.find((ch) => !state.glyphs[ch]) || all[0] || 'A';
      openWrite(firstUnwritten, 'grid');
    });

    document.getElementById('filter-chips').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      activeFilter = chip.dataset.filter;
      renderGrid();
    });

    document.getElementById('custom-char-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('custom-char-input');
      if (addCustomChar(input.value)) {
        input.value = '';
      }
    });

    document.getElementById('btn-export-json').addEventListener('click', exportJSON);

    const fileInput = document.getElementById('input-import-json');
    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      handleImportFile(file);
    });

    document.getElementById('btn-reset-all').addEventListener('click', () => {
      UI.confirm({
        title: '重置所有字跡',
        message: '呢個操作會永久清除你寫低嘅全部字跡同自訂字元，而且無法復原。確定繼續？',
        confirmText: '確認重置',
        danger: true,
        onConfirm: () => {
          state = {
            glyphs: {},
            customChars: [],
            settings: { ...Store.DEFAULT_SETTINGS }
          };
          Store.saveState(state);
          Write.syncControlsFromSettings();
          Notes.syncControlsFromSettings();
          renderSettings();
          UI.toast('已重置所有字跡資料');
        }
      });
    });

    document.getElementById('app-modal').addEventListener('click', (e) => {
      if (e.target.id === 'app-modal') UI.closeModal();
    });
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    const hadController = Boolean(navigator.serviceWorker.controller);
    let swReloading = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || swReloading) return;
      try {
        const lastReload = Number(sessionStorage.getItem('hw_sw_reload_ts') || '0');
        if (Date.now() - lastReload < 10000) return;
        sessionStorage.setItem('hw_sw_reload_ts', String(Date.now()));
      } catch (_) {
        // Ignore sessionStorage restrictions
      }
      swReloading = true;
      window.location.reload();
    });

    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {});
    });
  }

  function setupDebugHook() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('debug') !== '1') return;

    window.__hw = {
      setGlyph(char, strokes, penWidth) {
        if (typeof char !== 'string' || !char) return false;
        const ch = Array.from(char)[0];
        const clean = Store.normalizeStrokes(strokes);
        if (clean.length === 0) return false;
        if (!Store.BASE_SET.has(ch) && !state.customChars.includes(ch)) {
          state.customChars.push(ch);
        }
        const entry = { strokes: clean, updatedAt: Date.now() };
        if (typeof penWidth === 'number' && Number.isFinite(penWidth)) {
          entry.penWidth = Math.max(2, Math.min(14, penWidth));
        }
        state.glyphs[ch] = entry;
        Store.saveState(state);
        onDataChanged();
        return true;
      },
      getState() {
        return JSON.parse(JSON.stringify(state));
      },
      computeStyleProfile(glyphs, opts) {
        return Store.computeStyleProfile(
          glyphs || state.glyphs,
          opts || { penWidth: state.settings.penWidth }
        );
      },
      getWriteStrokes() {
        return Write.getStrokes();
      },
      clearWriteCanvas() {
        Write.clearCanvas();
      },
      getNotesInfo() {
        return Notes.getLastRenderInfo();
      },
      renderNotes(customText) {
        if (typeof customText === 'string') {
          return Notes.setText(customText);
        }
        return Notes.render();
      },
      exportNotesPNG() {
        return Notes.exportPNG();
      },
      openTab(tabName) {
        openTab(tabName);
      },
      openWrite(char) {
        openWrite(char, activeTab);
      },
      isTruncatedGlyph(strokes) {
        return Store.isTruncatedGlyph(strokes);
      },
      computeFitTransform(strokes, char, boxX, boxY, boxW, boxH, opts) {
        return Store.computeFitTransform(strokes, char, boxX, boxY, boxW, boxH, opts);
      },
      strokeFont: window.HW.StrokeFont
    };
  }

  function boot() {
    Write.init(appCtx);
    Notes.init(appCtx);
    wireEvents();
    setupDebugHook();
    registerServiceWorker();
    openTab('grid');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
