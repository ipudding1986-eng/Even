#!/usr/bin/env python3
"""news.json의 첫 번째(최신) 뉴스로 Widget 데이터 엔드포인트 응답(widget-data.json)을 만든다.
Even Hub Widget은 정적 파일을 그대로 읽으므로, 이 스크립트는 문자열을 Widget 컨테이너
크기(Card 352×288 · Expanded 576×288, 폰트 20px / 줄높이 28px)에 맞게 다듬는다.

사용: python3 scripts/make_widget_data.py
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONT_PX = 20
CARD_TEXT_WIDTH = 320   # layout.json card textObject width (x=16, width=320)
CARD_HEADLINE_LINES = 3  # height 84 / 28
CARD_SUMMARY_LINES = 3   # height 84 / 28
EXP_TEXT_WIDTH = 528     # expanded textObject width
EXP_COMMENT_LINES = 2    # height 56 / 28


def is_wide(ch: str) -> bool:
    o = ord(ch)
    return (
        0x1100 <= o <= 0x115F or 0x2E80 <= o <= 0xA4CF or 0xAC00 <= o <= 0xD7A3
        or 0xF900 <= o <= 0xFAFF or 0xFE30 <= o <= 0xFE4F or 0xFF00 <= o <= 0xFF60
        or 0xFFE0 <= o <= 0xFFE6 or 0x2190 <= o <= 0x27BF or 0x2500 <= o <= 0x257F
        or 0x25A0 <= o <= 0x25FF
    )


def char_cols(ch: str) -> float:
    return 1.0 if is_wide(ch) else 0.55


def width(text: str) -> float:
    return sum(char_cols(c) for c in text)


def wrap(text: str, max_cols: float):
    lines, cur, cur_w = [], "", 0.0
    for word in text.split(" "):
        add = width(word) + (0.55 if cur else 0.0)
        if cur_w + add <= max_cols:
            cur = (cur + " " + word) if cur else word
            cur_w += add
            continue
        if cur:
            lines.append(cur)
            cur, cur_w = "", 0.0
        for ch in word:
            cw = char_cols(ch)
            if cur_w + cw > max_cols:
                lines.append(cur)
                cur, cur_w = "", 0.0
            cur += ch
            cur_w += cw
    if cur:
        lines.append(cur)
    return lines or [""]


def fit(text: str, max_cols: float, max_lines: int) -> str:
    """주어진 컬럼/줄 수 안에 들어가도록 필요하면 자른다.
    문장 경계('.' 뒤 공백)에서 깔끔하게 끝나면 그곳에서 자르고, 아니면 말줄임표를 붙인다."""
    if len(wrap(text, max_cols)) <= max_lines:
        return text

    # 1) 문장 단위로 들어가는 가장 긴 접두부 찾기 (최소 첫 문장은 시도)
    sentences = re.split(r"(?<=[.])\s+", text.strip())
    if len(sentences) > 1:
        acc = ""
        for s in sentences:
            candidate = (acc + " " + s).strip() if acc else s
            if len(wrap(candidate, max_cols)) <= max_lines:
                acc = candidate
            else:
                break
        if acc:
            return acc

    # 2) 문장 경계로 안 되면 글자 단위로 잘라 말줄임표
    trimmed = text
    while len(trimmed) > 1 and len(wrap(trimmed + "…", max_cols)) > max_lines:
        trimmed = trimmed[:-1]
    return trimmed.rstrip(" ,·…") + "…"


def main() -> int:
    feed = json.loads((ROOT / "news.json").read_text(encoding="utf-8"))
    items = feed.get("items") or []
    if not items:
        print("news.json에 items가 없습니다.", file=sys.stderr)
        return 1

    first = items[0]
    date = feed.get("date", "")
    weekday = feed.get("weekday", "")
    try:
        y, m, d = date.split("-")
        date_label = f"{int(m)}월 {int(d)}일" + (f" ({weekday})" if weekday else "")
    except ValueError:
        date_label = date

    updated = feed.get("updated", "")
    time_label = ""
    if "T" in updated:
        hhmm = updated.split("T", 1)[1][:5]
        time_label = f"{hhmm} 기준"

    card_cols = CARD_TEXT_WIDTH / FONT_PX      # 16
    exp_cols = EXP_TEXT_WIDTH / FONT_PX        # 26.4
    # 한 줄에 꽉 차면 폰트 메트릭 오차로 더 접힐 수 있어 1칸씩 여유를 둔다.
    headline = fit(first["title"], card_cols - 1, CARD_HEADLINE_LINES)
    headline = fit(headline, exp_cols - 1.4, 2)
    summary = fit(first["summary"], card_cols - 1, CARD_SUMMARY_LINES)
    summary = fit(summary, exp_cols - 1.4, 3)
    comment = fit(first.get("comment", ""), exp_cols - 1.4, EXP_COMMENT_LINES)

    data = {
        "date": date_label,
        "time": time_label,
        "index": f"1/{len(items)}",
        "headline": headline,
        "summary": summary,
        "comment": comment,
    }
    out = ROOT / "widget-data.json"
    out.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("widget-data.json 생성:")
    for k, v in data.items():
        print(f"  {k}: {v!r} ({len(v.encode('utf-8'))} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
