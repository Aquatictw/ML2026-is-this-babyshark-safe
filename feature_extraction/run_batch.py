# 【C】批次分析＋合併：直接執行 影片特徵分析_v3.ipynb 的【2】–【7】【9】【11】
# 參數（A：CUT_THRESHOLD=0.45；B：Whisper small、角色名、前200詞多樣性）都以筆記本為準。
# 中斷後重跑會跳過 video_features.csv 裡已完成的影片。
# 評估表讀自 ../data/；結果寫在這個資料夾，不會覆蓋 ../data/ 的正式資料。
# 用法：python -u run_batch.py
import json, os, sys
import pandas as pd

os.chdir(os.path.dirname(os.path.abspath(__file__)))
NOTEBOOK = sys.argv[1] if len(sys.argv) > 1 else "影片特徵分析_v3.ipynb"
RUN = ("# 【2】", "# 【3】", "# 【4】", "# 【5】", "# 【6】", "# 【7】", "# 【9】", "# 【11】")


def display(x):  # 筆記本外沒有 IPython 的 display
    print(x.to_string() if hasattr(x, "to_string") else x)


for cell in json.load(open(NOTEBOOK, encoding="utf-8"))["cells"]:
    src = "".join(cell["source"])
    if cell["cell_type"] == "code" and src.startswith(RUN):
        print(f"===== 執行 {src.splitlines()[0]} =====", flush=True)
        exec(src, globals())

if errors:  # 【9】的失敗清單只在記憶體裡，存下來方便補跑
    pd.DataFrame(errors).to_csv("batch_errors.csv", index=False, encoding="utf-8-sig")
elif os.path.exists("batch_errors.csv"):
    os.remove("batch_errors.csv")
