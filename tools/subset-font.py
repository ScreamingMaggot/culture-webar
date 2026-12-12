"""把本页用到的字从系统 Noto Serif SC 里切出来，生成 assets/fonts/longma-serif.woff2。

用法（在 webar-demo/_v2 目录）：
    python tools/subset-font.py

源字体：C:/Windows/Fonts/NotoSerifSC-VF.ttf（装了思源宋体/Noto Serif SC 即可）
改动页面文案后重跑一次，新字才会进子集；漏字不会报错，只会退回系统字体。
"""

import glob
import os
import sys

from fontTools import subset

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = r"C:/Windows/Fonts/NotoSerifSC-VF.ttf"
DST = os.path.join(ROOT, "assets", "fonts", "longma-serif.woff2")

# 取字范围：三个页面 + 落地页脚本 + 样式里的中文（后两者主要是注释，留作保险）
SOURCES = [
    "ar-longmaV2.html",
    "myth.html",
    "principle.html",
    "landing.js",
    "styles/landing.css",
    "styles/tokens.css",
]


def collect() -> str:
    chars = set()
    for rel in SOURCES:
        path = os.path.join(ROOT, rel)
        if not os.path.exists(path):
            continue
        with open(path, encoding="utf-8") as fh:
            chars.update(fh.read())
    # 常规 ASCII 与常用标点兜底
    chars.update(chr(c) for c in range(0x20, 0x7F))
    chars.update("　、。・「」『』（）—…·：；！？《》〈〉“”‘’％")
    return "".join(sorted(chars))


def main() -> int:
    if not os.path.exists(SRC):
        print(f"找不到源字体：{SRC}", file=sys.stderr)
        return 1

    text = collect()
    os.makedirs(os.path.dirname(DST), exist_ok=True)

    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    options.notdef_outline = True
    options.recalc_bounds = True
    options.desubroutinize = False

    font = subset.load_font(SRC, options)
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(text=text)
    subsetter.subset(font)
    subset.save_font(font, DST, options)

    size = os.path.getsize(DST)
    print(f"字形 {len({c for c in text})} 个 → {DST}  {size/1024:.1f} KB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
