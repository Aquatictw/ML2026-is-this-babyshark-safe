# Is This Baby Shark Safe? 幼兒影片適齡性與內容風險預測

I2ML 期末專題，資工第 6 組 × 幼教第 1 組（Interdisciplinary Track）。

我們用程式從影片自動抽出 24 項影像、音訊、語音與詞彙特徵，訓練模型預測幼教組對影片的評估：適合年齡、能力需求、內容風險，以及整體觀看提醒。

## 主要結果

95 支影片、69 個頻道，五折交叉驗證的 Macro-F1：

| 方法 | 提醒 | 年齡 | 能力 | 風險 | 新頻道提醒 |
|---|---|---|---|---|---|
| 訓練集眾數 | 0.253 | 0.368 | 0.110 | 0.217 | 0.253 |
| 人工影音類型 | 0.470 | 0.607 | 0.191 | **0.339** | **0.439** |
| 邏輯斯迴歸 | **0.506** | 0.663 | **0.274** | 0.278 | 0.358 |
| 淺層隨機森林 | 0.453 | **0.691** | 0.248 | 0.277 | 0.392 |

前四欄依觀看提醒分層切分；「新頻道提醒」依頻道分組，測試頻道不出現在訓練資料中。年齡、能力、風險各為五題平均。

模型只適合初步篩選：人工評為「建議避免」的 15 支影片中，邏輯斯迴歸判對 7 支，有 5 支完全沒有提醒。

## 資料夾內容

| 路徑 | 內容 |
|---|---|
| `feature_extraction/` | 特徵擷取筆記本（v3）、批次程式、資料統計程式、Windows 安裝檔 |
| [`modeling/`](modeling/) | [主實驗筆記本](modeling/main_experiment.ipynb)、[實驗規格](modeling/PROTOCOL.md)與[建模套件版本](modeling/requirements.txt) |
| `data/` | 評估表、影片特徵、合併後資料、影片清單 |
| [`results/`](results/) | [Macro-F1 總表](results/macro_f1.csv)、[混淆矩陣](results/warning_confusion.csv)與[逐片預測](results/predictions_video_stratified.csv) |
| `requirements.txt` | 特徵擷取使用的套件版本 |

## 重現結果

先下載這個資料夾，並在裡面執行以下步驟：

```powershell
git clone https://github.com/Aquatictw/ML2026-is-this-babyshark-safe.git
```

```powershell
cd ML2026-is-this-babyshark-safe
```

### 只重現模型結果

開啟 [主實驗筆記本](modeling/main_experiment.ipynb)，使用 CPU 即可。筆記本內含精簡後的評分及 24 項特徵，無須下載影片或重新擷取特徵。本機以 Python 3.9.6 和 scikit-learn 1.6.1 實測，兩次完整執行分別約 28 秒和 65 秒，不含安裝時間。

1. 在專案根目錄使用 Python 3.9 至 3.12 建立獨立的建模環境，與特徵擷取用的 Python 3.13 分開。以下指令適用於 Windows PowerShell。在 macOS 或 Linux 上，第一行可使用 `python3`，第二行改成 `source .venv/bin/activate`。

   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   python -m pip install -r modeling/requirements.txt jupyterlab
   python -m jupyterlab modeling/main_experiment.ipynb
   ```

2. 在 JupyterLab 選擇該環境的 Python 核心，按 **Run → Run All Cells**。也可以把 `main_experiment.ipynb` 單獨上傳到 Colab，選 CPU 後執行全部。雲端預裝套件版本可能不同。
3. 確認輸出出現 `OOF checks passed`。邏輯斯迴歸的整體提醒 Macro-F1 在影片分層應約為 0.506，在頻道分組應約為 0.358。筆記本會印出本次結果的暫存路徑，可與 [已保存的結果](results/) 比對。

### 從影片重新擷取特徵

需要 Python 3.13、ffmpeg、Deno 和網路連線。建議使用 NVIDIA 顯示卡；沒有顯示卡也能執行，但語音辨識會慢很多。

1. 安裝 ffmpeg 與 Deno（Windows）：

   ```powershell
   winget install -e --id Gyan.FFmpeg
   ```

   ```powershell
   winget install -e --id DenoLand.Deno
   ```

2. 有 NVIDIA 顯示卡時，先安裝 GPU 版 PyTorch：

   ```powershell
   pip install torch==2.11.0 --index-url https://download.pytorch.org/whl/cu128
   ```

3. 安裝其他套件：

   ```powershell
   pip install -r requirements.txt
   ```

4. 執行批次分析：

   ```powershell
   python -u feature_extraction/run_batch.py
   ```

Windows 也可以雙擊 `feature_extraction/一鍵安裝環境.bat` 完成安裝，但它會安裝較新的套件版本。

程式會下載影片、計算特徵、刪除影片檔，再和評估表合併。輸出寫在 `feature_extraction/`，不會覆蓋 `data/`：

- `video_features.csv`：每支影片一列
- `merged_dataset.csv`：每筆評分一列
- `batch_errors.csv`：無法分析的影片

中斷後重新執行，會跳過已完成的影片。我們在 RTX 4070 SUPER 上處理 95 支影片（共 12.4 小時）耗時不到 2 小時。

重新產生標註分布與影片長度統計：

```powershell
python feature_extraction/data_summary.py
```

## 資料說明

| 檔案 | 內容 |
|---|---|
| `幼兒影音內容特徵評估表_回應.xlsx` | 幼教組的 100 筆評分，不含電子郵件 |
| `video_features.csv` | 95 支影片的 24 項數值特徵與影片資訊 |
| `merged_dataset.csv` | 100 筆評分與對應的影片特徵；2 筆沒有特徵 |
| `video_list.csv` | 97 支影片的 ID、網址與分析狀態 |
| `batch_errors.csv` | 2 支無法分析的影片與錯誤訊息 |
| `data_summary.md` | 標註分布與影片長度統計 |

基於版權考量，不提供影片、音訊與逐字稿。影片網址在 `video_list.csv`，執行批次程式即可重新下載；重新執行的輸出會包含逐字稿。筆記本中比較語音辨識模型的逐字稿與人工聽寫內容也已移除，只保留錯字數。

合併時以影片 ID 對應，因為同一支影片可能有不同格式的網址。Facebook 影片使用去除參數後的網址。

## 固定設定

| 設定 | 值 | 選擇依據 |
|---|---|---|
| 場景切換門檻 `CUT_THRESHOLD` | 0.45 | 8 支影片人工計數，平均誤差最小（1.95 次／分） |
| 語音辨識模型 `WHISPER_MODEL` | small | 3 支影片前 100 字的錯字由 111 個降為 57 個 |
| 影格取樣 `SAMPLE_FPS` | 10 | |
| 詞彙多樣性 | 前 200 詞 | 降低影片長度的影響 |

所有參數都在筆記本的【2】。

## 已知限制

- 2 支影片已無法下載（1 支設為私人、1 支被刪除），其他影片日後也可能下架，重跑結果可能少於 95 支。
- 語音辨識的輸出可能隨硬體與套件版本略有不同。
- 語音辨識固定為中文，總詞數等詞彙特徵只計算中文詞，因此英文影片的詞彙特徵偏低。
- 對話很少的影片，Whisper 可能產生不存在的文字。
