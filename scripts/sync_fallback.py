#!/usr/bin/env python3
"""news.json 내용을 app.js의 내장 FALLBACK_FEED 블록에 그대로 주입한다.
file:// 로 열어 fetch가 막혀도 같은 뉴스가 보이게 하기 위함.
사용: python3 scripts/sync_fallback.py
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
START = "/* FALLBACK_FEED_START */"
END = "/* FALLBACK_FEED_END */"


def main() -> int:
    feed_path = ROOT / "news.json"
    app_path = ROOT / "app.js"
    feed = json.loads(feed_path.read_text(encoding="utf-8"))
    app = app_path.read_text(encoding="utf-8")

    if START not in app or END not in app:
        print("app.js에서 FALLBACK_FEED 마커를 찾지 못했습니다.", file=sys.stderr)
        return 1

    compact = json.dumps(feed, ensure_ascii=False, separators=(",", ":"))
    block = f"{START}\n  var FALLBACK_FEED = {compact};\n  {END}"
    pattern = re.compile(re.escape(START) + r".*?" + re.escape(END), re.S)
    new_app, count = pattern.subn(lambda _m: block, app, count=1)
    if count != 1:
        print("FALLBACK_FEED 블록 치환 실패", file=sys.stderr)
        return 1

    app_path.write_text(new_app, encoding="utf-8")
    print(f"app.js FALLBACK_FEED ← news.json ({len(feed.get('items', []))}건, {len(compact)}자)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
