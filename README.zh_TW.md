# Bilibili Blocker

[简体中文](./README.md) | [English](./README.en.md)

[![Chrome users](https://badgen.net/chrome-web-store/users/egfeldkfhdbjcmpjbipdaafnopgpglje?label=Chrome%20users)](https://chromewebstore.google.com/detail/bilibili-blocker/egfeldkfhdbjcmpjbipdaafnopgpglje)
[![Firefox users](https://badgen.net/amo/users/bilibili-blocker?label=Firefox%20users)](https://addons.mozilla.org/zh-CN/firefox/addon/bilibili-blocker/)

依帳號 UID 封鎖低品質或不感興趣的內容，支援訂閱規則和自訂黑名單、白名單。

[更新日誌](./CHANGELOG.zh_TW.md)

## 下載安裝

- [下載 Chrome 擴充功能](https://chromewebstore.google.com/detail/bilibili-blocker/egfeldkfhdbjcmpjbipdaafnopgpglje)
- [下載 Firefox 擴充功能](https://addons.mozilla.org/zh-CN/firefox/addon/bilibili-blocker/)
- [下載 Edge 擴充功能](https://microsoftedge.microsoft.com/addons/detail/bilibili-blocker/opmgomhndfglgnbkbiijnknljnopfahc)
- [加入 Telegram 群組](https://t.me/bilibili_blocker)

## 螢幕截圖

<p>
	<a href='./screenshots/1-popup-rules.png' target='_blank'><img src='./screenshots/1-popup-rules.png' alt='規則' width='200' /></a>
	<a href='./screenshots/2-popup-level-filter.png' target='_blank'><img src='./screenshots/2-popup-level-filter.png' alt='等級過濾' width='200' /></a>
	<a href='./screenshots/3-popup-blacklist.png' target='_blank'><img src='./screenshots/3-popup-blacklist.png' alt='黑名單' width='200' /></a>
	<a href='./screenshots/4-popup-whitelist.png' target='_blank'><img src='./screenshots/4-popup-whitelist.png' alt='白名單' width='200' /></a>
	<a href='./screenshots/5-popup-settings.png' target='_blank'><img src='./screenshots/5-popup-settings.png' alt='設定' width='200' /></a>
	<a href='./screenshots/6-home.png' target='_blank'><img src='./screenshots/6-home.png' alt='首頁' width='200' /></a>
	<a href='./screenshots/7-space.png' target='_blank'><img src='./screenshots/7-space.png' alt='使用者空間' width='200' /></a>
	<a href='./screenshots/8-vote.png' target='_blank'><img src='./screenshots/8-vote.png' alt='投票' width='200' /></a>
</p>

## 功能特色

- **依 UID 精準封鎖**：根據帳號 UID 識別內容來源，避免關鍵字比對造成誤傷。
- **訂閱社群規則**：依需求啟用不同類型的封鎖規則，並可一鍵重新整理規則清單。
- **自訂黑名單**：直接在使用者空間頁封鎖不感興趣的帳號，也能單獨管理規則未涵蓋的帳號。
- **自訂白名單**：放行符合訂閱規則的帳號，白名單優先於訂閱規則。
- **自動封鎖預設使用者名稱**：自動封鎖使用者名稱以 `iOS游客_` 和 `bili_` 開頭的帳號，白名單除外。
- **社群標記**：在使用者空間頁、影片頁和未封鎖的影片卡片查看伺服器上的帳號標記（區分已生效與未生效）與彩色五星評分（含評分數量），並可前往帳號詳情頁。
- **Lv 等級與低等級封鎖**：在影片卡片和影片頁使用者卡片顯示帳號 Lv 等級，可在「等級過濾」中封鎖低於指定等級或評分的帳號（涵蓋 Lv0-Lv5，評分 0-5 星支援 0.1 精度，且至少 3 人評分後才參與評分封鎖）。
- **粉絲數顯示與低粉絲封鎖**：在影片卡片顯示帳號粉絲數，可在「等級過濾」中封鎖粉絲數低於指定閾值的帳號（固定刻度 0 / 100 / 1000 / 10000 / 100000）。
- **本機管理**：黑名單和白名單僅儲存在瀏覽器本機，不會修改 Bilibili 官方黑名單。
- **支援動態內容**：自動處理頁面載入後出現的新內容。

## 封鎖規則

- [aislop](./rules/aislop.txt) - 低品質 AI 生成影片
- [aivoice](./rules/aivoice.txt) - AI 配音內容
- [clickbait](./rules/clickbait.txt) - 標題黨與誇張縮圖
- [copycat](./rules/copycat.txt) - 未授權搬運與剪輯
- [fakenews](./rules/fakenews.txt) - 假新聞與陰謀論
- [finance](./rules/finance.txt) - 投資理財與詐騙風險
- [sales](./rules/sales.txt) - 推銷帶貨（直播帶貨、業配、引流推銷商品或課程）
- [spam](./rules/spam.txt) - 垃圾內容
- [superstition](./rules/superstition.txt) - 迷信與宗教
- [troll](./rules/troll.txt) - 對立與引戰內容

## 常見問題

### 為什麼不使用 Bilibili 內建的黑名單？

- **容量限制**：Bilibili 官方黑名單容量有限，無法滿足大量封鎖特定類型帳號的需求。
- **帳號安全**：短時間內大量加入官方黑名單可能觸發濫用偵測，而 Bilibili Blocker 只在本機過濾內容，不會向 Bilibili 發送封鎖請求。

### 為什麼不使用關鍵字封鎖？

- **誤傷率高**：正常的科普內容也可能包含「AI」或「投資理財」等詞彙。
- **效能問題**：關鍵字比對需要掃描影片標題，而 UID 比對可以直接依帳號過濾。
- **維護性較佳**：UID 清單比大量關鍵字更容易檢查與維護。
