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
  - JSON 匯入資料驗證。
  - v2 `computeStyleProfile(glyphs, options)`：根據已寫筆劃計算 6 項風格參數（傾斜角度 `slantDeg` ±25°、筆畫粗幼比 `strokeWidthRatio`/`thicknessFactor`、寬高比 `widthHeightRatio`/`scaleX`/`scaleY`、大小楷高度比 `capToXRatio`、基線偏移 `baselineOffset`、筆劃曲率與抖動 `curvature`/`rotationJitterDeg`/`baselineJitterPx`）並產生人類可讀摘要（如「向右斜 16°」「筆畫偏粗」「字形偏窄」；未滿 3 字顯示「寫多幾隻字，推測會更準」）。
- `js/write.js`:
  - 全高解析度書寫畫板，含「大楷高 / 細楷高 / 基線」參考線同淡色底字。
  - 純 Pointer Events（支援 Apple Pencil `pressure` 壓感、觸控防捲動 `touch-action: none`、`setPointerCapture`），同時相容合成 `PointerEvent` 測試。
  - v2 防手掌誤觸（Palm Rejection）：「只用 Apple Pencil 書寫」開關（`settings.penOnly`），首次偵測到 `pen` 指標時自動啟用並持久化 `penDetected`，未偵測前允許手指/滑鼠；啟用後忽略 `touch`/`mouse` 繪畫及多點觸控干擾（追蹤 `activePointerId`），並顯示目前書寫模式提示（`✏️ 只接受 Apple Pencil，手掌掂到唔會畫` / `👆 手指/滑鼠都寫得`）。
  - 支援復原、清除、筆粗調整、上下一個字切換、儲存並下一個、移除字跡、刪除自訂字及鍵盤快捷鍵（← / → / Ctrl+Z）。
- `js/notes.js`:
  - 內置腎臟科學英文範例筆記，支援按字詞換行（Word Wrap）、空格推進與換行保留。
  - 已寫字元使用儲存筆劃繪製並加入以字元索引為種子嘅決定性隨機基線抖動（±1.5px）與旋轉（±1.2°）。
  - v2 推測字跡（「推測字跡」開關 `settings.inferStyle` 預設開啟）：未寫字元（含中文）使用推測風格變形（`skewX` 傾斜、`scaleX`/`scaleY` 比例、粗細補筆、基線偏移同隨機旋轉抖動）配合相同墨水色及不透明度繪製；關閉則還原淡色示範字體與缺字清單提示。
  - 橫幅顯示「已寫 X 字用真字跡；未寫 Y 字根據你字跡推測」及風格摘要標籤列。
  - 支援橫線 / 方格 / 空白紙張、紅邊線開關、墨水顏色（黑 / 藍 / 紅）、字體大小與行距調整，以及 2x 離線 Canvas PNG 匯出（完全包含推測字跡渲染）。
- `js/app.js`:
  - 視圖與分頁控制、字帖篩選與新增自訂字、設定頁「字跡風格分析」卡片、JSON 備份還原（合併 / 取代）及重置。
  - 測試用 `?debug=1` 專屬 hook（`window.__hw`），一般正式瀏覽唔會暴露。
- `manifest.webmanifest` + `sw.js`:
  - Cache-first App Shell 離線快取（v2 已更新為 `my-handwriting-v2`），搭配 `icon-192.png`、`icon-512.png`、`apple-touch-icon.png`。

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
- 已透過 Playwright + Headless Chromium 於 `1180x820`、`820x1180`、`390x844` 三種螢幕尺寸通過全部 v1（10 項）及 v2（7 大項）自動化測試（0 console errors / 0 page errors）：
  - SW 快取版本已更新為 `my-handwriting-v2`。
  - v1 舊版 `my_handwriting_v1` 資料（3 字跡 + 6 設定）重載後完整保留，並自動補全 v2 預設設定。
  - Palm rejection 測試通過：未偵測 `pen` 前 `touch`/`mouse` 可書寫；首次 `pen` 自動啟用 `penOnly`；啟用後 `touch`/`mouse` 與同時出現嘅次要指標均被忽略；關閉開關後恢復 `touch` 書寫。
  - Style inference 誠實測試通過：右斜粗窄字跡（`slant=16.2°`, `thickness=1.95x`, `scaleX=0.81x`）與端正幼闊字跡（`slant=-3°`, `thickness=0.55x`, `scaleX=1.23x`）差異明顯。
  - 筆記混合渲染（親筆 49 字 / 推測 100 字，含中文）與 2x PNG 匯出（`1800x1128`, `245554 bytes`）通過驗證。
  - 已完成並目視檢查 v2 截圖：`screenshot-write-v2.png`、`screenshot-notes-v2.png`（連同 v1 截圖 `screenshot-grid.png`、`screenshot-write.png`、`screenshot-notes.png`、`screenshot-phone.png`）。
