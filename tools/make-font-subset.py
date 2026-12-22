#!/usr/bin/env python3
"""スマホ用に同梱するフォントを作る。

スマホには MS ゴシックも Osaka-Mono も入っていないので、セリフなどが細い字で出てしまう。
そこで、同じ作り (全角は正方形・半角は半分の幅) で太さの近い BIZ UDGothic Regular (SIL Open Font License 1.1) から、
ゲームで使う文字だけを取り出して assets/fonts/ に置く (src/css/style.css の @font-face)。

使い方 (このプロジェクトのフォルダで):
  python3 tools/make-font-subset.py <BIZUDGothic-Regular.ttf のパス>

セリフを増やして、足りない漢字が出たら、もう一度実行する (index.html と src/ の中の文字を全部集め直す)。
fontTools が必要: pip install fonttools
"""
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "fonts" / "BIZUDGothic-Regular-subset.woff"


def collect_chars():
    chars = set()
    sources = [ROOT / "index.html", *sorted((ROOT / "src").rglob("*.js")), *sorted((ROOT / "src").rglob("*.css"))]
    for path in sources:
        chars.update(path.read_text(encoding="utf-8"))
    chars.update(chr(c) for c in range(0x20, 0x7F))          # 英数字・記号
    chars.update(chr(c) for c in range(0x3000, 0x3040))      # 全角の句読点・かっこ
    chars.update(chr(c) for c in range(0x3041, 0x3097))      # ひらがな
    chars.update(chr(c) for c in range(0x30A1, 0x30FD))      # カタカナ
    chars.update(chr(c) for c in range(0xFF01, 0xFF5F))      # 全角の英数字・記号
    return {c for c in chars if c >= " " and c not in "\u007f"}


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    font_path = Path(sys.argv[1])
    chars = collect_chars()
    cmap = TTFont(str(font_path)).getBestCmap()
    missing = sorted(c for c in chars if ord(c) not in cmap and c.strip())
    if missing:
        print("このフォントに無い文字 (ほかのフォントで表示される):", "".join(missing))

    options = subset.Options()
    options.flavor = "woff"
    options.hinting = False
    options.name_IDs = ["*"]       # 著作権・ライセンスの表記を残す (SIL OFL)
    options.notdef_outline = True
    font = subset.load_font(str(font_path), options)
    subsetter = subset.Subsetter(options)
    subsetter.populate(text="".join(sorted(chars)))
    subsetter.subset(font)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    subset.save_font(font, str(OUT), options)
    print(f"{len(chars)} 文字 → {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
