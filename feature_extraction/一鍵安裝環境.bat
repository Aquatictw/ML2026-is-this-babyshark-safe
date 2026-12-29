@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set LOG=setup_log.txt
set TEST_URL=https://youtu.be/GgVwgpoz7Yw

echo ==================================================
echo   影片特徵分析：環境安裝
echo   過程會記錄在 %LOG%，有錯誤時把這個檔案傳給 Claude
echo ==================================================
echo [%date% %time%] 開始安裝 > %LOG%

REM ---------- 1. 檢查 winget ----------
where winget >nul 2>&1
if errorlevel 1 (
    echo [錯誤] 找不到 winget。請到 Microsoft Store 搜尋「應用程式安裝程式」安裝後再執行一次。
    echo [錯誤] 找不到 winget >> %LOG%
    goto :end
)

REM ---------- 2. 檢查 Python ----------
set NEED_RESTART=0
python -c "import sys; assert sys.version_info >= (3, 9)" >nul 2>&1
if errorlevel 1 (
    echo [1/6] 沒有找到 Python 3.9 以上，開始安裝 Python 3.11...
    winget install -e --id Python.Python.3.11 --accept-package-agreements --accept-source-agreements >> %LOG% 2>&1
    set NEED_RESTART=1
) else (
    echo [1/6] Python 已安裝
    python --version >> %LOG% 2>&1
)

REM ---------- 3. 檢查 ffmpeg ----------
where ffmpeg >nul 2>&1
if errorlevel 1 (
    echo [2/6] 沒有找到 ffmpeg，開始安裝...
    winget install -e --id Gyan.FFmpeg --accept-package-agreements --accept-source-agreements >> %LOG% 2>&1
    set NEED_RESTART=1
) else (
    echo [2/6] ffmpeg 已安裝
)

REM ---------- 4. 檢查 Deno（新版 yt-dlp 下載 YouTube 需要的 JavaScript 執行環境）----------
where deno >nul 2>&1
if errorlevel 1 (
    echo [3/6] 安裝 Deno...
    winget install -e --id DenoLand.Deno --accept-package-agreements --accept-source-agreements >> %LOG% 2>&1
    set NEED_RESTART=1
) else (
    echo [3/6] Deno 已安裝
)

if "%NEED_RESTART%"=="1" (
    echo.
    echo ==================================================
    echo   剛裝好的程式要重新開啟視窗才會生效。
    echo   請關掉這個視窗，再雙擊一次這個檔案，繼續安裝 Python 套件。
    echo ==================================================
    echo [需要重新執行] >> %LOG%
    goto :end
)

REM ---------- 5. 安裝 Python 套件 ----------
echo [4/6] 更新 pip...
python -m pip install -U pip >> %LOG% 2>&1

where nvidia-smi >nul 2>&1
if errorlevel 1 (
    echo [5/6] 沒有偵測到 NVIDIA 顯示卡，安裝 CPU 版套件（約需 5-15 分鐘）...
) else (
    echo [5/6] 偵測到 NVIDIA 顯示卡，先安裝 GPU 版 PyTorch（檔案較大，約需 10-20 分鐘）...
    python -m pip install torch --index-url https://download.pytorch.org/whl/cu128 >> %LOG% 2>&1
)
python -m pip install -U "yt-dlp[default]" openai-whisper jieba opencc-python-reimplemented opencv-python scipy pandas numpy openpyxl tabulate ipykernel >> %LOG% 2>&1
if errorlevel 1 (
    echo [錯誤] 套件安裝失敗，請把 %LOG% 傳給 Claude
    goto :end
)

REM ---------- 6. 測試 ----------
echo [6/6] 測試中...
echo.
echo ----- 測試 1：套件能不能匯入 -----
python -c "import cv2, numpy, pandas, scipy, whisper, jieba, opencc, yt_dlp, torch; print('套件匯入成功；GPU 可用：', torch.cuda.is_available())" 2>> %LOG%
if errorlevel 1 echo [失敗] 有套件匯入失敗，請把 %LOG% 傳給 Claude

echo.
echo ----- 測試 2：能不能讀到 YouTube 影片（只讀資訊，不下載）-----
python -m yt_dlp --simulate --print "影片標題：%%(title)s／長度：%%(duration)s 秒" "%TEST_URL%" 2>> %LOG%
if errorlevel 1 (
    echo [失敗] 讀不到 YouTube 影片，請把 %LOG% 傳給 Claude
) else (
    echo.
    echo ==================================================
    echo   全部完成！用 VS Code 打開「影片特徵分析_v3.ipynb」
    echo   右上角選擇 Python 核心，從【2】開始執行（【1】可以跳過）
    echo ==================================================
)

:end
echo [%date% %time%] 結束 >> %LOG%
echo.
pause
