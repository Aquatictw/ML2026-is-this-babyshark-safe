# 幼兒filter 0.5.0

分析 YouTube 影片的畫面特徵，判斷是否適合幼兒觀看。

**[下載 Chrome 完整安裝包（約 70 MB）](https://github.com/Aquatictw/ML2026-is-this-babyshark-safe/releases/download/youtube-filter-v0.5.0/youtube-filter-0.5.0.zip)**

## 安裝

1. 下載上方的 `youtube-filter-0.5.0.zip`，解壓縮到要長期保留的資料夾。
2. 在 Chrome 網址列輸入 `chrome://extensions/`。若曾安裝舊版「幼兒filter」或「小螢幕」，先將舊版停用。
3. 開啟「開發人員模式」，按「載入未封裝項目」，選取解壓縮後含有 `manifest.json` 的 `extension` 資料夾。
4. 確認「幼兒filter 0.5.0」已啟用，重新整理 YouTube 分頁。之後開啟影片就會自動檢查。

完整安裝包已包含本機推論所需的模型和執行環境。GitHub 的「Download ZIP」及「Source code」只有原始碼。若要從原始碼執行，請從同版本安裝包的 `extension/` 複製 `vision.onnx` 和 `ort-wasm-simd.wasm` 到本目錄的 [extension/](extension/)。

## 使用與限制

影片觸發攔截時，播放器會暫停並顯示遮罩，請改選其他影片。前景累計播放滿 35 秒仍未觸發時，這次播放就停止分析。換片或重新整理會重設。影格只在本機處理，插件不儲存或上傳影格。

這是期末專題的研究原型。模型可能誤擋或漏擋，也可能來不及攔下短片。第 35 秒之後的內容不在檢查範圍內。**放行不代表影片適合幼兒，仍需成人確認。**

## 模型與評估

插件約每 3 秒抽取一張畫面，至少取得兩張後才進行模型攔截。畫面分類器取最高兩次分數的平均，占混合分數的 85%。另 15% 來自小組 D 的 Logistic Regression 觀看提醒模型。由於播放中無法取得整片統計，我們用 Ridge 從已觀察到的 CLIP 畫面向量估計 24 項標準化特徵，再套用 D 模型的權重。部署門檻約為 0.537，這個分數沒有經過機率校準。

在 91 支 YouTube 影片上進行五折跨頻道驗證，同一頻道的影片都分在同一折。每折只用訓練頻道選門檻。下表只計算模型表現，關閉影片名單和標題規則。正式插件會額外套用這兩項規則。

| 人工評分 | 攔截 | 放行 |
|---|---:|---:|
| 建議避免 | 13 | 2 |
| 成人引導 | 10 | 11 |
| 無提醒 | 19 | 36 |

以「建議避免」為應攔截類別，攔截率為 13/15（86.7%），誤擋率為 29/76（38.2%）。本批影片曾用於比較多個版本，結果屬於探索性評估。這項二元攔截任務和主報告的三類觀看提醒預測採用不同指標。

[第三方模型與套件授權](extension/NOTICE.txt) · [版本與安裝檔](https://github.com/Aquatictw/ML2026-is-this-babyshark-safe/releases/tag/youtube-filter-v0.5.0)

安裝包 SHA-256（供核對下載完整性）

```text
a2ded2bee0076626b231ff6c9768047db5502b736d8e00faef2100bb4721aae6
```
