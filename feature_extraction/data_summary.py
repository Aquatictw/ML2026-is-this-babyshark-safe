# 統計評估表標註分布與影片長度，讀寫都在 ../data/
# 用法：python data_summary.py  →  data_summary.md
import os, re
import pandas as pd

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data"))
form = pd.read_excel("幼兒影音內容特徵評估表_回應.xlsx")
key = lambda u: (re.search(r"(?:v=|youtu\.be/|shorts/|embed/|live/)([A-Za-z0-9_-]{11})", str(u)) or [None, str(u).split("?")[0].rstrip("/")])[1]
form["影片代號"] = form["影音網址"].map(key)
short = lambda c: c.split("\n")[0].strip()
out = []


def table(title, s):
    out.append(f"\n## {title}\n\n" + s.to_markdown() + "\n")


per_video = form["影片代號"].value_counts()
out.append(f"# 資料摘要\n\n表單回應 {len(form)} 筆，不同影片 {form['影片代號'].nunique()} 支；"
           f"被評 2 次以上的影片 {(per_video > 1).sum()} 支。"
           f"YouTube {form['影音網址'].str.contains('youtu').sum()} 筆、Facebook {form['影音網址'].str.contains('facebook').sum()} 筆。\n")

multi = lambda col: form[col].str.split(",").explode().str.strip().value_counts()
table("影音類型（可複選，每個選項分開計）", multi("影音類型").rename("回應數"))

ages = multi([c for c in form.columns if c.startswith("3-1")][0]).sort_index()
table("適合年齡（可複選，每個年齡被選的次數）", ages.rename("回應數").rename_axis("年齡"))

for prefix, name in [("2-", "能力需求（1–5）"), ("4-", "內容特性（1–3）"), ("5-", "內容風險（0–3）")]:
    cols = [c for c in form.columns if c.startswith(prefix)]
    dist = pd.DataFrame({short(c): form[c].value_counts() for c in cols}).fillna(0).astype(int).T
    table(name + "：各分數的回應數", dist)

note = [c for c in form.columns if "特別注意" in c][0]
table("是否需要特別注意", form[note].value_counts().rename("回應數").rename_axis("回答"))

if os.path.exists("video_features.csv"):
    feat = pd.read_csv("video_features.csv")
    mins = feat["影片長度(秒)"] / 60
    bins = pd.cut(mins, [0, 1, 3, 5, 10, 30, 1e9], labels=["<1", "1–3", "3–5", "5–10", "10–30", "≥30"]).value_counts().sort_index()
    out.append(f"\n## 影片長度（已分析 {len(feat)} 支，中位數 {mins.median():.1f} 分、總長 {mins.sum() / 60:.1f} 小時）\n\n"
               + bins.rename("影片數").rename_axis("分鐘").to_markdown() + "\n")

open("data_summary.md", "w", encoding="utf-8").write("".join(out))
print("".join(out))
