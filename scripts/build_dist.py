#!/usr/bin/env python3
"""evenhub pack 에 넘길 dist/ 폴더를 만든다 (무빌드 프로젝트의 패키징용 사본).
포함: index.html, styles.css, app.js, even-bridge.js, news.json,
      widget/manifest.json, widget/layout.json, widget/fixture.json,
      vendor/even_hub_sdk/index.js, vendor/even_hub_sdk/LICENSE, vendor/even_hub_sdk/VERSION.txt
제외: README.md, package.json, app.json(별도 인자), scripts/, widget-data.json(GitHub Pages용), .git 등

사용: python3 scripts/build_dist.py
"""
import pathlib
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"

FILES = [
    "index.html",
    "styles.css",
    "app.js",
    "even-bridge.js",
    "news.json",
    "widget/manifest.json",
    "widget/layout.json",
    "widget/fixture.json",
    "vendor/even_hub_sdk/index.js",
    "vendor/even_hub_sdk/LICENSE",
    "vendor/even_hub_sdk/VERSION.txt",
]


def main() -> int:
    missing = [f for f in FILES if not (ROOT / f).exists()]
    if missing:
        print("빌드에 필요한 파일이 없습니다: " + ", ".join(missing), file=sys.stderr)
        return 1
    if DIST.exists():
        shutil.rmtree(DIST)
    for rel in FILES:
        src = ROOT / rel
        dst = DIST / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
    total = sum(p.stat().st_size for p in DIST.rglob("*") if p.is_file())
    print(f"dist/ 생성 완료: {len(FILES)}개 파일, {total / 1024:.1f} KB")
    for rel in FILES:
        print("  dist/" + rel)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
