# 「我嘅字跡」手寫字體工房 — Project Notes

## 目標 (Goal)
打造一個以 iPad 優先（同時支援手機 390px 寬度）嘅純前端靜態 PWA 網頁應用，讓使用者用 Apple Pencil、手指或滑鼠逐字寫低專屬手寫筆劃，並將輸入或貼上嘅英文／自訂筆記即時渲染成具有真實紙張質感同自然微幅隨機偏移嘅手寫筆記圖片（支援匯出 2x PNG）。

## 架構與檔案地圖 (Architecture & Files)
- `index.html`: 主體 HTML5 結構，含安全區適配（`viewport-fit=cover`）、iOS PWA meta tags、頂部／底部雙導航列，以及 4 個視圖（字帖、書寫、筆記、設定）。
- `css/style.css`: 溫暖筆記本紙張美學（奶油紙底、橫線背景、ink-blue 重點色、>= 44px 觸控目標），針對 `1180x820`（iPad 橫向）、`820x1180`（iPad 直向）同 `390x844`（手機）排版零橫向捲動。
- `js/store.js`:
  - 基本字元表同類別判斷（大楷、細楷、數字、符號、自訂）。
  - `localStorage` 讀寫（含 JSON parse 失敗與 `QuotaExceededError` 保護），保留舊版 v1 `my_handwriting_v1` 相容性並附加 v2 設定欄位。
  - 共用筆劃繪圖（二次貝茲中點平滑曲線 + 壓感筆觸粗細）及 SVG 縮圖生成。
  - v3 `computeGlyphMetrics`、`isTruncatedGlyph` 及 `computeFitTransform`：為字帖 SVG 與筆記 Canvas 提供等比例置中／對齊基線嘅邊界框自適應縮放（`opts.fit` 預設關閉以維持書寫畫板 1:1 還原；於字帖、筆記預覽及 2x PNG 匯出啟用），並識別過細／截斷字跡（`maxDim < 0.10 && pathLength < 0.30`）。
  - JSON 匯入資料驗證。
  - v2 `computeStyleProfile(glyphs, options)`（v3 改用 fitted 座標分析，修正細字未能參與風格推測問題）：根據已寫筆劃計算 6 項風格參數（傾斜角度 `slantDeg` ±25°、筆畫粗幼比 `strokeWidthRatio`/`thicknessFactor`、寬高比 `widthHeightRatio`/`scaleX`/`scaleY`、大小楷高度比 `capToXRatio`、基線偏移 `baselineOffset`、筆劃曲率與抖動 `curvature`/`rotationJitterDeg`/`baselineJitterPx`）並產生人類可讀摘要。
- `js/write.js`:
  - 全高解析度書寫畫板，含「大楷高 / 細楷高 / 基線」參考線同淡色底字。
  - 純 Pointer Events（支援 Apple Pencil `pressure` 壓感、觸控防捲動 `touch-action: none`、`setPointerCapture`），同時相容合成 `PointerEvent` 測試。
  - v2 防手掌誤觸（Palm Rejection）：「只用 Apple Pencil 書寫」開關（`settings.penOnly`），首次偵測到 `pen` 指標時自動啟用並持久化 `penDetected`，未偵測前允許手指/滑鼠；啟用後忽略 `touch`/`mouse` 繪畫及多點觸控干擾（追蹤 `activePointerId`），並顯示目前書寫模式提示（`✏️ 只接受 Apple Pencil，手掌掂到唔會畫` / `👆 手指/滑鼠都寫得`）。
  - 支援復原、清除、筆粗調整、上下一個字切換、儲存並下一個、移除字跡、刪除自訂字及鍵盤快捷鍵（← / → / Ctrl+Z）。
- `js/stroke-font.js`:
  - v4 新增純單筆劃向量字形庫與風格生成引擎（`window.HW.StrokeFont`）：收錄全部 79 個 `BASE_CHARS`（`A-Z`、`a-z`、`0-9` 及 17 個指定標點）外加 12 個常用 ASCII 符號。
  - **資料來源與授權（Attribution）**：所有向量筆劃座標皆為本專案原創手繪（original hand-authored informal single-stroke polylines in `0..100` box），無任何外部字庫或 Hershey／Google Fonts 依賴，完全離線可用。
  - 根據 `computeStyleProfile` 嘅傾斜角度、字寬比、大小楷高度比、曲率與筆觸粗細進行即時向量變換，加入以可見字元索引為種子嘅決定性微幅抖動（確保同一字元重複出現有自然差異，且預覽同 2x PNG 匯出完全一致）及筆劃起落筆壓感收尖（stroke taper）。
- `js/notes.js`:
  - 內置腎臟科學英文範例筆記，支援按字詞換行（Word Wrap）、空格推進與換行保留。
  - 已寫字元使用儲存筆劃繪製並加入以字元索引為種子嘅決定性隨機基線抖動（±1.5px）與旋轉（±1.2°）。
  - v4 筆劃生成（「根據你字跡生成未寫字」開關 `settings.inferStyle` 預設開啟）：未寫英文、數字與標點完全唔再用 `Caveat` 等電腦字體，改為呼叫 `StrokeFont.drawChar` 以向量筆劃即時渲染，字寬推進由 `StrokeFont.getAdvance` 計算；未寫中文則以系統楷書／黑體配合用戶斜度、比例、隨機抖動及多層微偏移描邊（ink-roughness texture）模擬墨跡質感。關閉開關則顯示淡灰中立筆劃示範與缺字清單。
  - 橫幅顯示「親筆 X / 根據你字跡生成 Y」及「字跡風格」摘要欄（含誠實說明：生成字跟隨風格參數，寫多啲字會更貼近手勢）。
  - 支援橫線 / 方格 / 空白紙張、紅邊線開關、墨水顏色（黑 / 藍 / 紅）、字體大小與行距調整，以及與預覽共用同一條渲染路徑嘅 2x 離線 Canvas PNG 匯出。
- `js/app.js`:
  - 視圖與分頁控制、字帖篩選與新增自訂字、設定頁「字跡風格分析」卡片、JSON 備份還原（合併 / 取代）及重置。
  - 測試用 `?debug=1` 專屬 hook（`window.__hw`），一般正式瀏覽唔會暴露。
- `manifest.webmanifest` + `sw.js`:
  - v4 更新為 `my-handwriting-v4` 並將 `./js/stroke-font.js` 加入 `APP_SHELL`；HTML/JS/CSS 採用 Network-first（離線 fallback 至 cache），圖示與 manifest 用 Cache-first，並加入 `skipWaiting()`、`clients.claim()` 及頁面載入 `registration.update()` + `controllerchange` 防迴圈自動重整。搭配 `icon-192.png`、`icon-512.png`、`apple-touch-icon.png`。

## 資料儲存鍵與格式 (Storage Schema)
`localStorage` key: `my_handwriting_v1`
```json
{
  "glyphs": {
    "A": {
      "strokes": [[{"x": 0.2, "y": 0.78, "p": 0.55}]],
      "updatedAt": 1700000000000
    }
  },
  "customChars": ["永"],
  "settings": {
    "penWidth": 5,
    "fontSize": 28,
    "lineHeight": 1.85,
    "inkColor": "#1B498A",
    "paperStyle": "lined",
    "showMargin": true,
    "penOnly": false,
    "penDetected": false,
    "inferStyle": true
  }
}
```
所有筆劃座標 `(x, y)` 均標準化為相對於正方形畫板邊長嘅 `0..1` 數值，確保無論喺手機、iPad 抑或 2x PNG 匯出都能等比例還原。

## 重要決定與規格備忘 (Decisions & Caveats)
1. **基本字元總數為 79 個（非 78 個）**：`SPEC.md` 列明基本字元為 `A-Z`（26）、`a-z`（26）、`0-9`（10）及標點 `. , ! ? ' " - : ; ( ) & % $ + = /`「(exactly these)」。實際點算該 17 個標點符號後，總數為 `26 + 26 + 10 + 17 = 79` 個（SPEC 原文誤計為 16 + 78）。為確保完全符合字元清單要求，實作保留全部 17 個指定標點符號。
2. **純靜態無打包架構**：所有 JS 模組以全域 `window.HW` 命名空間協作，無需 Node build step，可直接透過任何靜態伺服器或本地瀏覽。

## 如何擴充 (How to Extend)
- **新增預設字集**：喺 `js/store.js` 擴充 `BASE_CHARS` 或加入新分類陣列，並喺 `index.html` 加入對應篩選 chip。
- **新增紙張款式／墨水色**：喺 `js/notes.js` 的 `renderNotesToCanvas` 加入新繪圖樣式，並喺 `index.html` 設定控制按鈕即可。
- **更換 Service Worker 版本**：每次更新靜態資源後，修改 `sw.js` 頂部 `CACHE_NAME`（例如 `my-handwriting-v2`）。

## 進度與驗證 (Progress)
- 已完成全部應用程式檔案、PWA 設定（`manifest.webmanifest` + `sw.js`）及圖示產生。
- **v3.0 緊急修復（2026-12-17）**：
  - **問題根因**：
    1. 字帖 SVG (`strokesToSvgHtml`) 與筆記 Canvas (`drawStrokesCanvas`、`getCharAdvance`) 直接映射原始 `0..1` 標準化座標，令寫喺畫板角落或只佔畫板 ~15% 面積嘅字跡縮成微粒。
    2. `sw.js` 對 HTML/JS/CSS 全部採用 Cache-first 且無自動更新檢查，令 iPad 裝置長期停留在舊版 v1 快取（冇 v2 手掌防誤觸同風格推測）。
    3. `write.js` `resizeCanvas()` 量度包含 2px 邊框嘅外框寬度而非 `<canvas>` 自身尺寸，且未整合 `getCoalescedEvents()` 與 `pointerup` 尾點補全。
    4. `computeStyleProfile` 採用原始座標門檻，跳過細字或誤算高度比例。
  - **修復內容**：
    1. `js/store.js` 新增 `computeGlyphMetrics`、`isTruncatedGlyph`、`computeFitTransform`，按字元類別（大楷／數字／升部／降部／x 高／標點／中文）等比例縮放至目標字框並對齊基線，限制最大放大倍率（`MAX_UPSCALE = 6.5`）及比例微調筆觸粗細；書寫畫板保持 `opts.fit = false` 1:1 顯示。
    2. `js/notes.js` 更新 `getCharAdvance` 及 `renderNotesToCanvas` 啟用 `fit: true`（包含 2x PNG 匯出），令手寫字跡同未寫／推測字體大小一致。
    3. `js/write.js` 改用 `canvas.getBoundingClientRect()` 對齊 CSS 與 DPR 緩衝區，加入 `getCoalescedEvents()`、`pointerup` 尾點擷取及 `touchstart` 防 iOS 選取／長按選單。
    4. `js/app.js`、`index.html`、`css/style.css` 保留現有 `my_handwriting_v1` 字跡，對過細／截斷筆劃顯示「太細·重寫」提示徽章（一按重寫），於頁尾及設定頁顯示 `v3.0`。
    5. `sw.js` 升至 `my-handwriting-v3` 並改為 HTML/JS/CSS Network-first，加入 `registration.update()` 與 `controllerchange` 安全重載。
  - **v3.0 像素實測與驗證（Playwright + Headless Chromium，0 console errors / 0 page errors）**：
    - iPad `1180x820` DPR=2（模擬僅佔畫板 15%、偏離中心書寫嘅 `A B C D`）：
      - 字帖格仔墨水高度佔格仔比例：`A=63.3%`、`B=62.9%`、`C=61.0%`、`D=62.4%`、正常 `E=62.4%`（全部達標 >= 40%，無過度放大變形）。
      - 筆記 Canvas（`fontSize=28`）：`A=25px (89.3%)`、`B=25px (89.3%)`、`C=23.5px (83.9%)`、`D=24.5px (87.5%)`、正常 `E=24.5px (87.5%)`，與「你好」（`24.5~25.5px`）大小及基線一致。
      - 截斷點字跡 `'F'` 顯示「太細·重寫」徽章且點擊可直達書寫頁；舊版 v1/v2 `localStorage` 載入完整並自動救回細字；2x PNG 匯出（`1800x1128`, `98449 bytes`）、防手掌誤觸、風格推測及離線 SW 快取全部通過。
    - 手機 `390x844` DPR=2：零橫向捲動，細字 `A` 佔格仔高度 `60.7%`。
    - 目視檢查截圖 `screenshot-grid-v3.png` 及 `screenshot-notes-v3.png` 確認清晰可讀。
- **v4.0 筆劃生成手寫升級（2026-12-17）**：
  - **改造內容**：
    1. 移除 `index.html`、`css/style.css` 及 `js/notes.js` 對 Google Fonts / `Caveat` Webfont 嘅依賴，拉丁字母、數字及 17 個基本標點改用全新 `js/stroke-font.js` 單筆劃向量路徑即時渲染（含斜度、字寬、大小楷比例、筆觸收尖及決定性逐字微變）。
    2. `js/store.js` 改善非截斷字跡嘅 `capToXRatio` 原生比例量度，保留 `my_handwriting_v1` 儲存鍵及 v3 bbox-fit / 防手掌誤觸邏輯。
    3. 未寫中文加入斜度／比例／抖動加上多層微偏移及圓角描邊（ink-roughness）質感，並於橫幅／風格欄誠實標示中文為墨跡模擬、寫更多字會更接近真跡。
    4. `sw.js` 升級至 `my-handwriting-v4`，全站版本標籤及 JSON 匯出升為 `v4.0`。
  - **v4.0 像素實測（`tests/v4-test.mjs`，Headless Chromium + Playwright，封鎖 Google Fonts，0 console / page errors）**：
    - Google Fonts 請求數：`0`（`external=0`）。
    - iPad `1180x820` DPR=2（注入 5 個右斜 20°、筆粗 10px 嘅 `A H E l o` 字跡）：
      - 風格分析：`向右斜 20° | 筆畫偏粗 | 字形偏窄`（`slantDeg=19.6°`, `thickness=1.95x`）。
      - 封鎖字型後未寫英文句子墨水像素：`26125 px`（純未寫字元句 `18440 px`）。
      - 字高比例（`fontSize=28`）：未寫大楷 `BDGKMPQ` 墨水高度 `28.0 px`（`100.0%`）；未寫 x-height 細楷 `acmnrsuvwxz` `20.0 px`（`71.4%`）。
      - 同字微變與決定性：`"e   e"` 兩粒 `'e'` 裁剪差異 `44 px`（`4.3%`），重繪雜湊完全一致（`true`）。
      - 傾斜與粗幼對比（未寫探針 `"IFKLT"`）：斜粗組實測 `13.1°`（`2848 px`）vs 端正幼組 `-1.5°`（`975 px`），角度差 `14.6°`、墨水像素比 `2.92x`。
      - 中文墨跡模擬（`"腎臟過濾水分"`）：`9290 px`（`inferredCjkCount=6`，Linux 環境以系統 `Noto Sans TC`／`Noto Serif TC` 渲染）。
      - `StrokeFont` 覆蓋率：`79/79` `BASE_CHARS`；開關切換 `OFF -> ON`：`offBlueInk=0`, `offPlaceholderInk=1935`, `restoredBlueInk=3941`。
      - 2x PNG 匯出：`1800x1440`, `565701 bytes`。
    - 手機 `390x844` DPR=2：字帖／筆記／設定全部零橫向捲動（`scrollWidth <= 390`），筆記畫布墨水 `196827 px`。
    - 目視檢查 `screenshot-grid-v4.png`、`screenshot-notes-v4.png` 及 79 字元全表確認清晰可讀、無字距擠迫。
- **v5.0 筆記頁工作台與可拖放手寫文字框升級（2026-12-17）**：
  - **主要改動**：
    1. **主畫面＝筆記頁（`index.html`、`css/style.css`、`js/app.js`）**：開機直接進入筆記工作台，頂欄保留原創品牌「我嘅字跡」`v5.0`、設定掣（slide-over drawer）同匯出 PNG 掣；橫向 `1180x820` 左紙張、右 `Text to Handwriting` 面板；直向 `820x1180` 同手機 `390x844` 面板改為可開關 slide-over sheet，零橫向捲動。
    2. **多字型支援與舊資料無痛遷移（`js/store.js`）**：繼續沿用 `localStorage` key `my_handwriting_v1`，新增 `fonts` 陣列、`activeFontId`、`typedNote`、`showTypedNote`、`boxes`；自動將舊版 v1–v4 `{glyphs, customChars, settings}` 遷移成第一個字型「我嘅字型 1」，並保持頂層 `glyphs`/`customChars` 同步鏡像以維持向後相容。支援切換、新增（`+ New font`）、改名、刪除（最少留一個＋確認彈窗）及 v5/v4 JSON 匯出匯入。
    3. **分組字母格與自訂字（`js/app.js`、`js/write.js`）**：依 `a–z 細楷`、`A–Z 大楷`、`0–9 數字`、`標點符號`、`自訂字 / 其他語言` 分組顯示（已寫格用 v3 bbox-fit SVG＋剔號／「太細·重寫」徽章），提供 `+ Add languages` 批量加入自訂字元，書寫畫板保留 v2 防手掌誤觸同 v3 `getCoalescedEvents()`。
    4. **Convert 與可互動手寫文字框（`js/notes.js`）**：輸入 `Text content` 按 `Convert to handwriting` 即喺紙張上生成手寫文字框（旁邊保留可編輯／可刪除嘅「打字原文 · Typed」對照）；文字框支援 Pointer Events 選取、拖動移位（`touch-action: none` + `setPointerCapture`）、右下角控制點縮放字體重繪、刪除掣，位置／大小／內容全部持久化，並與 2x PNG 匯出完全一致。
    5. **誠實標示與 PWA（`js/notes.js`、`sw.js`）**：面板實時顯示「親筆 X / 根據你字跡生成 Y」、真正中文字元觸發「未寫中文暫以墨跡風格模擬」、可點擊缺字 chips 直達書寫畫板；`sw.js` 升至 `my-handwriting-v5`（HTML/JS/CSS network-first）。
  - **v5.0 自動化實測（`tests/v5-test.mjs`，Headless Chromium DPR=2，0 console / page errors，0 外部請求）**：
    - 舊版 v4 遷移（細小偏位 `A B C D` + `['永']`）：自動遷入 `font_1`（「我嘅字型 1」），頂層 `glyphs` 鏡像保留 `A,B,C,D`；字母格 SVG 高度 `A=46.7, B=70.0, C=61.7, D=70.0`（viewBox 100）；Convert `"ABCD"` 後文字框墨水 `3040 px`、高度 `25.0 CSS px`（正常可讀，無縮成點）。
    - 多字型 CRUD：新增「筆記字型 B」→ 改名「英文速寫」→ 切換並刪除（含確認）→ 最後一個字型刪除掣停用保護。
    - 完整流程：新增自訂字 `'水'` → 合成 `pen` PointerEvent 寫 `'a'`（自動啟用 `penOnly=true`，後續 `touch` 筆劃被忽略、`strokesAfterTouch=1`）→ 儲存返格仔見到 SVG → 返筆記頁輸入 `'apple and 水'` 顯示「親筆 / 根據你字跡生成 / 未寫中文暫以墨跡風格模擬」及缺字 chips → Convert 生成文字框 → 合成拖動 `(412,26,376x74)` → `(315,101)` → 拉右下角放大至 `473x122`（`fontSize=35.2`）→ Reload 還原位置尺寸 → 刪除 → 再 Convert → 匯出 2x PNG（`1640x1800`, `170903 bytes`, `blueInk=6046`, `darkTyped=876`）。
    - 響應式零橫向捲動：`1180x820`、`820x1180`（sheet 開/關）、`390x844`（筆記/sheet/格仔/畫板/設定）全部 `scrollWidth <= innerWidth`。
  - **截圖清單（已逐張目視檢查無遮擋/擠迫/溢出）**：
    - `screenshot-v5-note.png`（1180x820 筆記頁連右面板）
    - `screenshot-v5-box.png`（1180x820 文字框選取狀態）
    - `screenshot-v5-grid.png`（1180x820 分組字母格）
    - `screenshot-v5-write.png`（1180x820 書寫畫板）
    - `screenshot-v5-phone.png`（390x844 手機版 Text to Handwriting sheet）
  - **誠實限制**：
    - 自動化測試喺 Linux Headless Chromium 以合成 `PointerEvent` 驗證 `pointerType === 'pen'` 自動啟用防手掌誤觸及忽略 `touch`，實體 iPadOS Safari + Apple Pencil 實際手掌接觸體驗仍需真機確認。
    - 應用程式只喺本地渲染筆記及匯出 PNG，唔會生成系統字體檔（OTF/TTF）。
