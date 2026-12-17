(function () {
  'use strict';

  const Store = window.HW.Store;
  const Write = window.HW.Write;
  const Notes = window.HW.Notes;

  let state = Store.loadState();
  let activeView = 'notes';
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

    openModal({ title, message, inputValue, inputPlaceholder, buttons }) {
      const modal = document.getElementById('app-modal');
      const titleEl = document.getElementById('modal-title');
      const msgEl = document.getElementById('modal-message');
      const inputWrap = document.getElementById('modal-input-wrap');
      const inputEl = document.getElementById('modal-input');
      const actionsEl = document.getElementById('modal-actions');

      titleEl.textContent = title;
      msgEl.textContent = message || '';
      actionsEl.innerHTML = '';

      const hasInput = typeof inputValue === 'string';
      inputWrap.hidden = !hasInput;
      if (hasInput) {
        inputEl.value = inputValue;
        inputEl.placeholder = inputPlaceholder || '';
      }

      for (const b of buttons) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = b.className || 'btn btn-secondary';
        btn.textContent = b.label;
        btn.addEventListener('click', () => {
          const val = hasInput ? inputEl.value : undefined;
          UI.closeModal();
          if (b.onClick) b.onClick(val);
        });
        actionsEl.appendChild(btn);
      }

      modal.hidden = false;
      if (hasInput) {
        setTimeout(() => {
          inputEl.focus();
          inputEl.select();
        }, 20);
      }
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
    },

    prompt({ title, message, defaultValue, placeholder, confirmText, onConfirm }) {
      UI.openModal({
        title,
        message,
        inputValue: typeof defaultValue === 'string' ? defaultValue : '',
        inputPlaceholder: placeholder || '',
        buttons: [
          { label: '取消', className: 'btn btn-ghost' },
          {
            label: confirmText || '確定',
            className: 'btn btn-primary',
            onClick: (val) => {
              if (onConfirm) onConfirm(val);
            }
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
    openView,
    openTab: openView,
    openWrite,
    closePanelSheet,
    deleteCustomChar,
    onDataChanged
  };

  function openView(viewName) {
    activeView = viewName;
    const views = ['notes', 'grid', 'write'];
    for (const v of views) {
      const el = document.getElementById(`view-${v}`);
      if (!el) continue;
      const isCurrent = v === viewName;
      el.hidden = !isCurrent;
      el.classList.toggle('is-active', isCurrent);
    }

    const isNotes = viewName === 'notes';
    const sheetBtn = document.getElementById('btn-toggle-panel');
    const exportBtn = document.getElementById('btn-export-png');
    if (sheetBtn) sheetBtn.hidden = !isNotes;
    if (exportBtn) exportBtn.hidden = !isNotes;

    if (!isNotes) {
      closePanelSheet();
    }

    if (viewName === 'notes') {
      renderFontChooser();
      Notes.syncControlsFromSettings();
      Notes.render();
    } else if (viewName === 'grid') {
      renderGrid();
    }
  }

  function openWrite(char, originView) {
    activeView = 'write';
    const views = ['notes', 'grid', 'write'];
    for (const v of views) {
      const el = document.getElementById(`view-${v}`);
      if (!el) continue;
      const isCurrent = v === 'write';
      el.hidden = !isCurrent;
      el.classList.toggle('is-active', isCurrent);
    }
    const sheetBtn = document.getElementById('btn-toggle-panel');
    const exportBtn = document.getElementById('btn-export-png');
    if (sheetBtn) sheetBtn.hidden = true;
    if (exportBtn) exportBtn.hidden = true;
    closePanelSheet();
    Write.open(char, originView || 'grid');
  }

  function openPanelSheet() {
    const panel = document.getElementById('tth-panel');
    const backdrop = document.getElementById('tth-backdrop');
    const btn = document.getElementById('btn-toggle-panel');
    if (panel) panel.classList.add('is-open');
    if (backdrop) backdrop.hidden = false;
    if (btn) btn.setAttribute('aria-expanded', 'true');
  }

  function closePanelSheet() {
    const panel = document.getElementById('tth-panel');
    const backdrop = document.getElementById('tth-backdrop');
    const btn = document.getElementById('btn-toggle-panel');
    if (panel) panel.classList.remove('is-open');
    if (backdrop) backdrop.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function openSettings() {
    renderSettings();
    const drawer = document.getElementById('settings-drawer');
    const backdrop = document.getElementById('settings-backdrop');
    if (drawer) drawer.hidden = false;
    if (backdrop) backdrop.hidden = false;
  }

  function closeSettings() {
    const drawer = document.getElementById('settings-drawer');
    const backdrop = document.getElementById('settings-backdrop');
    if (drawer) drawer.hidden = true;
    if (backdrop) backdrop.hidden = true;
  }

  function renderFontChooser() {
    const listEl = document.getElementById('font-list');
    const emptyEl = document.getElementById('font-empty-state');
    if (!listEl) return;
    listEl.innerHTML = '';

    const fonts = state.fonts || [];
    const inkColor = state.settings.inkColor || '#1B498A';
    let totalGlyphsAllFonts = 0;
    for (const f of fonts) {
      totalGlyphsAllFonts += Object.keys(f.glyphs || {}).length;
    }

    if (emptyEl) {
      emptyEl.hidden = totalGlyphsAllFonts > 0;
    }

    for (const font of fonts) {
      const isActive = font.id === state.activeFontId;
      const glyphKeys = Object.keys(font.glyphs || {});
      const baseWritten = Store.BASE_CHARS.filter((ch) => Boolean(font.glyphs && font.glyphs[ch])).length;

      const card = document.createElement('div');
      card.className = `font-card${isActive ? ' is-active' : ''}`;
      card.dataset.fontId = font.id;
      card.setAttribute('role', 'radio');
      card.setAttribute('aria-checked', String(isActive));
      card.tabIndex = 0;

      const top = document.createElement('div');
      top.className = 'font-card-top';

      const nameWrap = document.createElement('div');
      nameWrap.className = 'font-card-name-wrap';

      const radio = document.createElement('span');
      radio.className = 'font-card-radio';
      radio.setAttribute('aria-hidden', 'true');

      const nameEl = document.createElement('span');
      nameEl.className = 'font-card-name';
      nameEl.textContent = font.name;

      nameWrap.append(radio, nameEl);

      const countEl = document.createElement('span');
      countEl.className = 'font-card-count';
      countEl.textContent = `${baseWritten} / 79`;

      top.append(nameWrap, countEl);

      const preview = document.createElement('div');
      preview.className = 'font-card-preview';
      if (glyphKeys.length === 0) {
        const emptyTxt = document.createElement('span');
        emptyTxt.className = 'font-card-unwritten';
        emptyTxt.textContent = '未寫 · 撳「編輯字型」開始寫';
        preview.appendChild(emptyTxt);
      } else {
        const sampleChars = glyphKeys.slice(0, 7);
        for (const ch of sampleChars) {
          const entry = font.glyphs[ch];
          const wrap = document.createElement('span');
          wrap.innerHTML = Store.strokesToSvgHtml(entry.strokes, inkColor, {
            char: ch,
            penWidth: entry.penWidth || state.settings.penWidth,
            fit: true
          });
          if (wrap.firstElementChild) {
            preview.appendChild(wrap.firstElementChild);
          }
        }
      }

      const actions = document.createElement('div');
      actions.className = 'font-card-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'font-mini-btn';
      editBtn.textContent = '編輯字型';
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        Store.setActiveFont(state, font.id);
        Store.saveState(state);
        openView('grid');
      });

      const renameBtn = document.createElement('button');
      renameBtn.type = 'button';
      renameBtn.className = 'font-mini-btn';
      renameBtn.textContent = '改名';
      renameBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        promptRenameFont(font.id);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'font-mini-btn font-mini-btn--danger';
      delBtn.textContent = '刪除';
      delBtn.disabled = fonts.length <= 1;
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.fonts.length <= 1) return;
        UI.confirm({
          title: `刪除字型「${font.name}」`,
          message: `確定要永久刪除「${font.name}」同埋入面全部 ${glyphKeys.length} 個字跡？`,
          confirmText: '確認刪除',
          danger: true,
          onConfirm: () => {
            const res = Store.deleteFont(state, font.id);
            if (!res.ok) {
              UI.toast(res.error || '無法刪除字型');
              return;
            }
            Store.saveState(state);
            renderFontChooser();
            Notes.render();
            UI.toast(`已刪除字型「${font.name}」`);
          }
        });
      });

      actions.append(editBtn, renameBtn, delBtn);

      card.append(top, preview, actions);
      card.addEventListener('click', () => {
        if (state.activeFontId !== font.id) {
          Store.setActiveFont(state, font.id);
          Store.saveState(state);
          renderFontChooser();
          Notes.render();
        }
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          card.click();
        }
      });

      listEl.appendChild(card);
    }
  }

  function promptNewFont() {
    const defaultName = `我嘅字型 ${state.fonts.length + 1}`;
    UI.prompt({
      title: '新增手寫字型 (+ New font)',
      message: '幫新字型起個名，建立後會入字母格寫低你嘅筆跡：',
      defaultValue: defaultName,
      placeholder: '例如：日常筆記體',
      confirmText: '建立字型',
      onConfirm: (val) => {
        const name = (val || '').trim() || defaultName;
        const font = Store.createFont(state, name);
        Store.saveState(state);
        renderFontChooser();
        UI.toast(`已建立新字型「${font.name}」`);
        openView('grid');
      }
    });
  }

  function promptRenameFont(fontId) {
    const font = Store.getFontById(state, fontId);
    if (!font) return;
    UI.prompt({
      title: '更改字型名稱',
      message: `輸入「${font.name}」嘅新名稱：`,
      defaultValue: font.name,
      placeholder: '輸入字型名稱',
      confirmText: '儲存名稱',
      onConfirm: (val) => {
        if (!Store.renameFont(state, font.id, val)) {
          UI.toast('字型名稱唔可以留空');
          return;
        }
        Store.saveState(state);
        renderFontChooser();
        if (activeView === 'grid') renderGrid();
        Notes.renderStage();
        UI.toast(`已改名為「${font.name}」`);
      }
    });
  }

  function buildGlyphCell(ch, inkColor) {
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
    return cell;
  }

  function renderGrid() {
    const activeFont = Store.getActiveFont(state);
    const fontNameEl = document.getElementById('grid-font-name');
    if (fontNameEl && activeFont) {
      fontNameEl.textContent = activeFont.name;
    }

    const all = Store.getAllChars(state);
    const baseDone = Store.BASE_CHARS.filter((ch) => Boolean(state.glyphs[ch])).length;
    const totalDone = all.filter((ch) => Boolean(state.glyphs[ch])).length;
    const pct = Math.round((baseDone / Store.BASE_CHARS.length) * 100);

    const extraText = state.customChars.length > 0
      ? `（含自訂共 ${totalDone} / ${all.length}）`
      : `（${pct}%）`;
    document.getElementById('progress-text').textContent = `已寫 ${baseDone} / 79 ${extraText}`;
    document.getElementById('progress-fill').style.width = `${pct}%`;
    document.getElementById('progress-bar-track').setAttribute('aria-valuenow', String(pct));

    const continueBtn = document.getElementById('btn-continue-write');
    const firstUnwritten = all.find((ch) => !state.glyphs[ch]);
    continueBtn.textContent = firstUnwritten ? `繼續書寫（${firstUnwritten}）` : '重溫字母格（a）';

    document.querySelectorAll('#filter-chips .chip').forEach((chip) => {
      chip.classList.toggle('is-active', chip.dataset.filter === activeFilter);
    });

    const groups = [
      ...Store.GROUPS,
      { key: 'custom', label: '自訂字 / 其他語言', chars: state.customChars || [] }
    ];

    const groupsContainer = document.getElementById('glyph-grid-groups');
    const emptyEl = document.getElementById('grid-empty-state');
    groupsContainer.innerHTML = '';

    const inkColor = state.settings.inkColor || '#1B498A';
    let renderedCount = 0;

    for (const grp of groups) {
      if (activeFilter !== 'all' && activeFilter !== 'written' && activeFilter !== 'unwritten' && activeFilter !== grp.key) {
        continue;
      }

      const matching = grp.chars.filter((ch) => {
        const hasGlyph = Boolean(state.glyphs[ch]);
        if (activeFilter === 'written') return hasGlyph;
        if (activeFilter === 'unwritten') return !hasGlyph;
        return true;
      });

      if (matching.length === 0) continue;
      renderedCount += matching.length;

      const section = document.createElement('section');
      section.className = 'glyph-group-section';

      const head = document.createElement('div');
      head.className = 'glyph-group-head';

      const title = document.createElement('h3');
      title.className = 'glyph-group-title';
      title.textContent = grp.label;

      const doneInGroup = matching.filter((ch) => Boolean(state.glyphs[ch])).length;
      const countPill = document.createElement('span');
      countPill.className = 'glyph-group-count';
      countPill.textContent = `${doneInGroup} / ${matching.length}`;

      head.append(title, countPill);

      const grid = document.createElement('div');
      grid.className = 'glyph-grid';
      const frag = document.createDocumentFragment();
      for (const ch of matching) {
        frag.appendChild(buildGlyphCell(ch, inkColor));
      }
      grid.appendChild(frag);

      section.append(head, grid);
      groupsContainer.appendChild(section);
    }

    emptyEl.hidden = renderedCount > 0;
  }

  function addCustomCharsBulk(rawInput) {
    const trimmed = (rawInput || '').trim();
    if (!trimmed) {
      UI.toast('請輸入想新增嘅字元或中文詞');
      return 0;
    }

    const added = [];
    for (const ch of Array.from(trimmed)) {
      if (!ch.trim()) continue;
      if (Store.BASE_SET.has(ch) || state.customChars.includes(ch)) continue;
      state.customChars.push(ch);
      added.push(ch);
    }

    if (added.length === 0) {
      UI.toast('呢啲字元已經喺字母格入面');
      return 0;
    }

    Store.saveState(state);
    onDataChanged();
    UI.toast(`已新增 ${added.length} 個自訂字：${added.slice(0, 6).join(' ')}`);
    return added.length;
  }

  function promptAddLanguages() {
    UI.prompt({
      title: '+ Add languages（新增自訂字 / 其他語言）',
      message: '輸入你想手寫嘅中文字、日文假名或特別符號（可一次過貼上幾個字，例如：水腎臟）：',
      defaultValue: '',
      placeholder: '例如：永水腎臟',
      confirmText: '加入字母格',
      onConfirm: (val) => {
        addCustomCharsBulk(val);
      }
    });
  }

  function deleteCustomChar(char) {
    const af = Store.getActiveFont(state);
    if (!af) return;
    af.customChars = af.customChars.filter((c) => c !== char);
    delete af.glyphs[char];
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
    let totalGlyphs = 0;
    let totalCustom = 0;
    for (const f of state.fonts) {
      totalGlyphs += Object.keys(f.glyphs || {}).length;
      totalCustom += (f.customChars || []).length;
    }
    const jsonSize = JSON.stringify(state).length;
    const kb = (jsonSize / 1024).toFixed(1);
    document.getElementById('settings-storage-stats').textContent =
      `共 ${state.fonts.length} 個字型、${totalGlyphs} 個字跡、${totalCustom} 個自訂字、${(state.boxes || []).length} 個手寫框（約 ${kb} KB）。所有資料儲存在本地瀏覽器。`;

    const settingsPenToggle = document.getElementById('settings-toggle-pen-only');
    if (settingsPenToggle) {
      settingsPenToggle.checked = Boolean(state.settings.penOnly);
    }

    renderSettingsStyleProfile();
    Notes.syncControlsFromSettings();
  }

  function onDataChanged() {
    Store.syncActiveFontMirror(state);
    if (activeView === 'notes') {
      renderFontChooser();
      Notes.render();
    } else if (activeView === 'grid') {
      renderGrid();
    }
    const drawer = document.getElementById('settings-drawer');
    if (drawer && !drawer.hidden) {
      renderSettings();
    }
  }

  function exportJSON() {
    Store.syncActiveFontMirror(state);
    const payload = {
      app: '我嘅字跡',
      version: '5.0',
      exportedAt: new Date().toISOString(),
      activeFontId: state.activeFontId,
      fonts: state.fonts,
      glyphs: state.glyphs,
      customChars: state.customChars,
      settings: state.settings,
      typedNote: state.typedNote,
      showTypedNote: state.showTypedNote,
      boxes: state.boxes
    };
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-handwriting-backup-v5.json';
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
        const desc = check.data.isMultiFont
          ? `偵測到 ${check.data.fonts.length} 個字型（共 ${check.data.totalGlyphs} 個字跡）。你想「合併」定係「完全取代」現有資料？`
          : `偵測到舊版備份 ${check.data.totalGlyphs} 個字跡同 ${check.data.customChars.length} 個自訂字。你想「合併到目前字型」定係「完全取代」？`;

        UI.openModal({
          title: '匯入字跡包',
          message: desc,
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
    if (data.isMultiFont) {
      if (mode === 'replace') {
        state.fonts = data.fonts;
        state.activeFontId = data.activeFontId;
        if (data.settings) state.settings = data.settings;
        if (typeof data.typedNote === 'string') state.typedNote = data.typedNote;
        if (typeof data.showTypedNote === 'boolean') state.showTypedNote = data.showTypedNote;
        if (Array.isArray(data.boxes)) state.boxes = data.boxes;
      } else {
        const existingIds = new Set(state.fonts.map((f) => f.id));
        for (const f of data.fonts) {
          if (existingIds.has(f.id)) {
            const target = state.fonts.find((x) => x.id === f.id);
            target.glyphs = { ...target.glyphs, ...f.glyphs };
            const cSet = new Set(target.customChars);
            for (const ch of f.customChars) {
              if (!cSet.has(ch)) {
                cSet.add(ch);
                target.customChars.push(ch);
              }
            }
          } else {
            existingIds.add(f.id);
            state.fonts.push(f);
          }
        }
        if (Array.isArray(data.boxes) && data.boxes.length > 0) {
          state.boxes = [...state.boxes, ...data.boxes];
        }
      }
    } else {
      const af = Store.getActiveFont(state);
      if (mode === 'replace') {
        af.glyphs = data.glyphs;
        af.customChars = data.customChars;
        if (data.settings) state.settings = data.settings;
      } else {
        af.glyphs = { ...af.glyphs, ...data.glyphs };
        const set = new Set(af.customChars);
        for (const ch of data.customChars) {
          if (!Store.BASE_SET.has(ch) && !set.has(ch)) {
            set.add(ch);
            af.customChars.push(ch);
          }
        }
      }
    }

    Store.saveState(state);
    Write.syncControlsFromSettings();
    Notes.syncControlsFromSettings();
    onDataChanged();
    renderSettings();
    UI.toast(`成功匯入 ${data.totalGlyphs} 個字跡`);
  }

  function wireEvents() {
    document.getElementById('btn-toggle-panel').addEventListener('click', () => {
      const panel = document.getElementById('tth-panel');
      if (panel && panel.classList.contains('is-open')) {
        closePanelSheet();
      } else {
        openPanelSheet();
      }
    });

    document.getElementById('btn-close-panel').addEventListener('click', closePanelSheet);
    document.getElementById('tth-backdrop').addEventListener('click', closePanelSheet);

    document.getElementById('btn-open-settings').addEventListener('click', openSettings);
    document.getElementById('btn-close-settings').addEventListener('click', closeSettings);
    document.getElementById('settings-backdrop').addEventListener('click', closeSettings);

    document.getElementById('btn-quick-edit-font').addEventListener('click', () => openView('grid'));
    document.getElementById('btn-grid-back-notes').addEventListener('click', () => openView('notes'));
    document.getElementById('btn-grid-rename-font').addEventListener('click', () => {
      promptRenameFont(state.activeFontId);
    });

    document.getElementById('btn-new-font').addEventListener('click', promptNewFont);
    document.getElementById('btn-empty-start-font').addEventListener('click', () => openView('grid'));

    document.getElementById('btn-continue-write').addEventListener('click', () => {
      const all = Store.getAllChars(state);
      const firstUnwritten = all.find((ch) => !state.glyphs[ch]) || all[0] || 'a';
      openWrite(firstUnwritten, 'grid');
    });

    document.getElementById('filter-chips').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      activeFilter = chip.dataset.filter;
      renderGrid();
    });

    document.getElementById('btn-add-languages').addEventListener('click', promptAddLanguages);

    const settingsPenToggle = document.getElementById('settings-toggle-pen-only');
    if (settingsPenToggle) {
      settingsPenToggle.addEventListener('change', () => {
        state.settings.penOnly = settingsPenToggle.checked;
        Store.saveState(state);
        Write.syncControlsFromSettings();
      });
    }

    document.getElementById('btn-export-json').addEventListener('click', exportJSON);

    const fileInput = document.getElementById('input-import-json');
    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      handleImportFile(file);
    });

    document.getElementById('btn-reset-all').addEventListener('click', () => {
      UI.confirm({
        title: '重置所有資料',
        message: '呢個操作會永久清除所有字型、字跡、自訂字同手寫框，而且無法復原。確定繼續？',
        confirmText: '確認重置',
        danger: true,
        onConfirm: () => {
          state = Store.createEmptyState();
          Store.saveState(state);
          Write.syncControlsFromSettings();
          Notes.syncControlsFromSettings();
          onDataChanged();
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
        const af = Store.getActiveFont(state);
        if (!Store.BASE_SET.has(ch) && !af.customChars.includes(ch)) {
          af.customChars.push(ch);
        }
        const entry = { strokes: clean, updatedAt: Date.now() };
        if (typeof penWidth === 'number' && Number.isFinite(penWidth)) {
          entry.penWidth = Math.max(2, Math.min(14, penWidth));
        }
        af.glyphs[ch] = entry;
        Store.saveState(state);
        onDataChanged();
        return true;
      },
      getState() {
        return JSON.parse(JSON.stringify(state));
      },
      getBoxes() {
        return JSON.parse(JSON.stringify(state.boxes || []));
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
      convertText(customText) {
        return Notes.convertTextToBox(customText);
      },
      exportNotesPNG() {
        return Notes.exportPNG();
      },
      openView(viewName) {
        openView(viewName);
      },
      openTab(tabName) {
        openView(tabName);
      },
      openWrite(char) {
        openWrite(char, activeView);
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
    openView('notes');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
