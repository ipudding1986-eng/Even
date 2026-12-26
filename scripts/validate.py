#!/usr/bin/env python3
"""even-g2-news-dashboard 정적 검증 (외부 의존성 없음, Python 3 표준 라이브러리만 사용).

검사 항목
  1) 모든 JSON 문법 및 news.json 스키마(5건·필수 필드)
  2) app.js 내장 FALLBACK_FEED == news.json
  3) 안경 텍스트 레이아웃(576×288, 20px/27px, 26컬럼)에 각 뉴스가 10줄 이내로 들어가는지
     (요약 카드) · 자동 스크롤 리더의 전체 줄 수·예상 소요 시간(참고 메모)
  4) app.json 매니페스트 규칙(package_id, edition, name, version, entrypoint, permissions)
  5) widget/layout.json 치수·컨테이너 수·이름·경계, widget/manifest.json 바인딩 정합성,
     defaultData의 UTF-8 32바이트 예산, fixture.json/widget-data.json 텍스트가
     Card(352×288)·Expanded(576×288) 컨테이너에 잘리지 않고 들어가는지
  6) even-bridge.js가 참조하는 SDK 파일 존재, 메뉴 라벨 32바이트 이하
사용: python3 scripts/validate.py
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
ERRORS = []
NOTES = []

MAX_LINES_SCREEN = 10  # 288px - padding 16px = 272px / 27px ≈ 10줄
MAX_COLS = 26
WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"]


def err(msg: str):
    ERRORS.append(msg)


def note(msg: str):
    NOTES.append(msg)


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


def dwidth(text: str) -> float:
    return sum(char_cols(c) for c in text)


def wrap(text: str, max_cols: float):
    lines, cur, cur_w = [], "", 0.0
    for word in str(text).split(" "):
        add = dwidth(word) + (0.55 if cur else 0.0)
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


def ellipsize(line: str, max_cols: float) -> str:
    if dwidth(line) <= max_cols:
        return line
    out = line
    while out and dwidth(out + "…") > max_cols:
        out = out[:-1]
    return out.rstrip() + "…"


def truncate_lines(lines, max_lines: int, max_cols: float):
    if len(lines) <= max_lines:
        return lines
    kept = lines[:max_lines]
    kept[-1] = ellipsize(kept[-1] + "…", max_cols)
    return kept


def load_json(rel: str):
    path = ROOT / rel
    if not path.exists():
        err(f"{rel}: 파일 없음")
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:  # noqa: BLE001
        err(f"{rel}: JSON 파싱 실패 — {exc}")
        return None


# ------------------------------------------------------------------ 1) news.json

def check_news():
    feed = load_json("news.json")
    if not feed:
        return None
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", str(feed.get("date", ""))):
        err("news.json: date 형식이 YYYY-MM-DD가 아닙니다")
    if feed.get("weekday") not in ["일", "월", "화", "수", "목", "금", "토"]:
        err("news.json: weekday 값이 올바르지 않습니다")
    items = feed.get("items")
    if not isinstance(items, list) or len(items) != 5:
        err(f"news.json: items는 5건이어야 합니다 (현재 {len(items) if isinstance(items, list) else '없음'})")
        return feed
    required = ["category", "title", "summary", "comment", "source", "link"]
    for i, it in enumerate(items, 1):
        if not isinstance(it.get("id"), int):
            err(f"news.json items[{i}]: 'id'는 정수여야 합니다")
        for key in required:
            if not isinstance(it.get(key), str) or not it[key].strip():
                err(f"news.json items[{i}]: '{key}' 필드가 비어 있거나 문자열이 아닙니다")
        if it.get("id") != i:
            err(f"news.json items[{i}]: id가 번호와 다릅니다 ({it.get('id')})")
        if not str(it.get("link", "")).startswith("https://"):
            err(f"news.json items[{i}]: link가 https URL이 아닙니다")
        for extra in it.get("links", []):
            if not str(extra.get("url", "")).startswith("https://"):
                err(f"news.json items[{i}]: links[].url이 https가 아닙니다")

    # 3) 화면 줄 수 검사 (app.js buildLines와 같은 규칙)
    for it in items:
        title = truncate_lines(wrap(it["title"], MAX_COLS), 2, MAX_COLS)
        summary = truncate_lines(wrap(it["summary"], MAX_COLS), 3, MAX_COLS)
        comment = truncate_lines(wrap(it["comment"], MAX_COLS), 3, MAX_COLS)
        main_count = 1 + 1 + len(title) + 1 + len(summary) + 1 + 1
        detail_count = 1 + 1 + 1 + 1 + len(comment) + 1 + 1 + 1
        if main_count > MAX_LINES_SCREEN:
            err(f"news.json item {it['id']}: 요약 화면이 {main_count}줄 (최대 {MAX_LINES_SCREEN})")
        if detail_count > MAX_LINES_SCREEN:
            err(f"news.json item {it['id']}: 상세 화면이 {detail_count}줄 (최대 {MAX_LINES_SCREEN})")
        note(f"item {it['id']}: 요약 {main_count}줄 / 상세 {detail_count}줄")

    # 3-b) 자동 스크롤 리더(app.js buildArticleLines)의 전체 줄 수 — 자르지 않음.
    #      화면 10줄 = 헤더 1 + 본문 8 + 하단 상태 1, 자동 스크롤 2.5초/줄·끝 머묾 3.5초·한 화면 7초.
    body_lines, scroll_ms, end_hold_ms, short_hold_ms = 8, 2500, 3500, 7000
    for it in items:
        t_lines = wrap(it["title"], MAX_COLS)
        s_lines = wrap(it["summary"], MAX_COLS)
        c_lines = wrap(it["comment"], MAX_COLS)
        src_lines = wrap("출처: " + it["source"], MAX_COLS)
        reader_count = 1 + len(t_lines) + 1 + 1 + len(s_lines) + 1 + 1 + len(c_lines) + 1 + len(truncate_lines(src_lines, 1, MAX_COLS))
        steps = max(0, reader_count - body_lines)
        est_ms = (steps * scroll_ms + (end_hold_ms if steps else short_hold_ms))
        note(
            f"item {it['id']}: 리더 전체 {reader_count}줄 (제목 {len(t_lines)}·요약 {len(s_lines)}·논평 {len(c_lines)}) "
            f"→ 자동 스크롤 {steps}번, 다음 기사까지 약 {est_ms / 1000:.1f}초"
        )
        if reader_count < 2:
            err(f"news.json item {it['id']}: 리더 본문 줄이 너무 적습니다 ({reader_count})")
    return feed


# ------------------------------------------------------------------ 2) fallback 동기화

def check_fallback(feed):
    if not feed:
        return
    app_js = (ROOT / "app.js").read_text(encoding="utf-8")
    m = re.search(r"/\* FALLBACK_FEED_START \*/\s*var FALLBACK_FEED = (.*?);\s*/\* FALLBACK_FEED_END \*/", app_js, re.S)
    if not m:
        err("app.js: FALLBACK_FEED 블록을 찾지 못했습니다")
        return
    try:
        fallback = json.loads(m.group(1))
    except Exception as exc:  # noqa: BLE001
        err(f"app.js: FALLBACK_FEED JSON 파싱 실패 — {exc}")
        return
    if fallback != feed:
        err("app.js: FALLBACK_FEED가 news.json과 다릅니다 (python3 scripts/sync_fallback.py 실행 필요)")
    else:
        note("app.js FALLBACK_FEED == news.json")


# ------------------------------------------------------------------ 4) app.json

def check_app_manifest():
    app = load_json("app.json")
    if not app:
        return
    pid = str(app.get("package_id", ""))
    if not re.match(r"^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$", pid):
        err(f"app.json: package_id 형식 위반 — {pid}")
    if app.get("edition") != "202601":
        err("app.json: edition은 '202601'이어야 합니다")
    if not isinstance(app.get("name"), str) or len(app["name"]) > 20:
        err("app.json: name은 20자 이하여야 합니다")
    if not re.match(r"^\d+\.\d+\.\d+$", str(app.get("version", ""))):
        err("app.json: version은 semver(x.y.z)여야 합니다")
    if app.get("min_sdk_version") != "0.0.16":
        err("app.json: min_sdk_version은 vendored SDK 0.0.16과 일치해야 합니다")
    entry = app.get("entrypoint")
    if not entry or not (ROOT / entry).exists():
        err(f"app.json: entrypoint 파일이 없습니다 — {entry}")
    langs = app.get("supported_languages")
    valid = {"en", "de", "fr", "es", "it", "zh", "ja", "ko"}
    if not isinstance(langs, list) or not langs or any(l not in valid for l in langs):
        err("app.json: supported_languages 값이 올바르지 않습니다")
    perms = app.get("permissions")
    if not isinstance(perms, list):
        err("app.json: permissions는 배열이어야 합니다")
    else:
        for p in perms:
            if not isinstance(p, dict):
                err("app.json: permissions 항목은 객체여야 합니다")
                continue
            if p.get("name") not in {"network", "location", "g2-microphone", "phone-microphone", "album", "camera"}:
                err(f"app.json: 알 수 없는 permission — {p.get('name')}")
            if not isinstance(p.get("desc"), str) or not (1 <= len(p["desc"]) <= 300):
                err("app.json: permission desc는 1~300자 문자열이어야 합니다")
            if "whitelist" in p and p.get("name") != "network":
                err("app.json: whitelist는 network 권한에만 허용됩니다")
    note("app.json 매니페스트 규칙 통과")


# ------------------------------------------------------------------ 5) widget

def check_widget(feed):
    layout = load_json("widget/layout.json")
    manifest = load_json("widget/manifest.json")
    fixture = load_json("widget/fixture.json")
    wdata = load_json("widget-data.json")
    if not layout or not manifest:
        return

    views = {"card": 352, "expanded": 576}
    layout_names = {}
    for view, canvas_w in views.items():
        v = layout.get(view)
        if not isinstance(v, dict):
            err(f"widget/layout.json: '{view}' 뷰가 없습니다")
            continue
        texts = v.get("textObject", [])
        images = v.get("imageObject", [])
        if v.get("containerTotalNum") != len(texts) + len(images):
            err(f"widget/layout.json {view}: containerTotalNum({v.get('containerTotalNum')}) != text+image({len(texts) + len(images)})")
        if not (1 <= len(texts) <= 8):
            err(f"widget/layout.json {view}: 텍스트 컨테이너는 1~8개여야 합니다")
        if len(images) > 4:
            err(f"widget/layout.json {view}: 이미지 컨테이너는 4개 이하여야 합니다")
        ids, names = set(), set()
        for c in texts:
            cid, cname = c.get("containerID"), c.get("containerName")
            if cid in ids:
                err(f"widget/layout.json {view}: containerID 중복 {cid}")
            if cname in names:
                err(f"widget/layout.json {view}: containerName 중복 {cname}")
            ids.add(cid)
            names.add(cname)
            if not isinstance(cname, str) or len(cname) > 16:
                err(f"widget/layout.json {view}: containerName은 16자 이하여야 합니다 — {cname}")
            x, y, w, h = c.get("xPosition", 0), c.get("yPosition", 0), c.get("width", 0), c.get("height", 0)
            if not (0 <= x and 0 <= y and w > 0 and h > 0 and x + w <= canvas_w and y + h <= 288):
                err(f"widget/layout.json {view}/{cname}: 캔버스({canvas_w}×288) 경계를 벗어남 ({x},{y},{w},{h})")
            # 초기 layout content는 32 UTF-8 바이트 이하
            if len(str(c.get("content", "")).encode("utf-8")) > 32:
                err(f"widget/layout.json {view}/{cname}: 초기 content가 32바이트를 초과")
        layout_names[view] = {c["containerName"]: c for c in texts}

    # manifest
    if manifest.get("layout") != "layout.json":
        err("widget/manifest.json: layout은 'layout.json'이어야 합니다")
    interval = manifest.get("interval", {}).get("seconds")
    data = manifest.get("data", {})
    if not isinstance(interval, int) or interval < 60:
        err("widget/manifest.json: interval.seconds는 60 이상의 정수여야 합니다")
    if data.get("interval") != interval:
        err("widget/manifest.json: data.interval과 interval.seconds가 같아야 합니다 (업로드 호환)")
    endpoint = data.get("endpoint", "")
    if not endpoint.startswith("https://"):
        err("widget/manifest.json: data.endpoint는 https여야 합니다")
    if data.get("request", {}).get("url") != endpoint:
        err("widget/manifest.json: data.request.url은 data.endpoint와 같아야 합니다 (업로드 호환)")
    if data.get("request", {}).get("method", "GET") != "GET":
        err("widget/manifest.json: GET 요청을 사용해야 합니다 (호환성)")
    response_map = data.get("responseMap", {})
    bindings = manifest.get("bindings", {})
    if set(response_map.keys()) != set(bindings.keys()):
        err("widget/manifest.json: responseMap 키와 bindings 키가 다릅니다")
    for key, b in bindings.items():
        if b.get("from") != f"data.{key}":
            err(f"widget/manifest.json: bindings.{key}.from은 'data.{key}'여야 합니다")
    for view, names in layout_names.items():
        for name in names:
            if name not in bindings:
                err(f"widget/layout.json {view}: 컨테이너 '{name}'에 대응하는 binding이 없습니다")

    # defaultData: 모든 바인딩이 해소되고 각 문자열 32 UTF-8 바이트 이하
    default_resp = manifest.get("defaultData", {}).get("response", {})
    for key in response_map:
        val = default_resp.get(key)
        if not isinstance(val, str):
            err(f"widget/manifest.json: defaultData.response.{key}가 없습니다")
            continue
        size = len(val.encode("utf-8"))
        if size > 32:
            err(f"widget/manifest.json: defaultData.response.{key}가 {size}바이트 (32 이하 필요) — {val!r}")
    note("widget/manifest.json defaultData 바이트 예산 통과")

    # fixture / widget-data: 전체 바인딩 해소 + 컨테이너 크기에 맞는지
    for label, doc in (("widget/fixture.json", fixture), ("widget-data.json", wdata)):
        if not doc:
            continue
        resp = doc.get("response", doc)
        for key in response_map:
            if not isinstance(resp.get(key), str) or not resp[key]:
                err(f"{label}: '{key}' 값이 없습니다")
        for view, names in layout_names.items():
            for name, c in names.items():
                text = resp.get(name, "")
                max_cols = c["width"] / 20.0
                max_lines = c["height"] // 28
                lines = wrap(text, max_cols)
                if len(lines) > max_lines:
                    err(f"{label}: {view}/{name} 텍스트가 {len(lines)}줄 (허용 {max_lines}줄, 컨테이너 {c['width']}×{c['height']}) — {text!r}")
        if len(json.dumps(resp, ensure_ascii=False).encode("utf-8")) > 256 * 1024:
            err(f"{label}: 응답이 256KB를 초과")
    note("widget fixture/widget-data 텍스트가 Card·Expanded 컨테이너에 맞게 들어감")


# ------------------------------------------------------------------ 6) SDK 어댑터

def check_bridge():
    sdk = ROOT / "vendor" / "even_hub_sdk" / "index.js"
    if not sdk.exists():
        err("vendor/even_hub_sdk/index.js가 없습니다")
    else:
        text = sdk.read_text(encoding="utf-8", errors="ignore")
        for name in ["waitForEvenAppBridge", "TextContainerProperty", "CreateStartUpPageContainer", "TextContainerUpgrade", "OsEventTypeList", "MenuContainerProperty", "MenuItemProperty"]:
            if name not in text:
                err(f"vendor SDK 번들에서 '{name}' export를 찾지 못했습니다")
    bridge_js = (ROOT / "even-bridge.js").read_text(encoding="utf-8")
    for token in ["waitForEvenAppBridge", "createStartUpPageContainer", "textContainerUpgrade", "onEvenHubEvent", "shutDownPageContainer", "SCROLL_TOP_EVENT", "SCROLL_BOTTOM_EVENT", "LONG_PRESS_RELEASE_EVENT"]:
        if token not in bridge_js:
            err(f"even-bridge.js: SDK API '{token}' 사용이 보이지 않습니다")
    for m in re.finditer(r"itemName:\s*'([^']*)'", bridge_js):
        label = m.group(1)
        if len(label.encode("utf-8")) > 32:
            err(f"even-bridge.js: 메뉴 라벨 '{label}'이 32 UTF-8 바이트를 초과")
    if "./vendor/even_hub_sdk/index.js" not in bridge_js:
        err("even-bridge.js: vendored SDK 경로가 없습니다")
    note("even-bridge.js ↔ vendored SDK 0.0.16 참조 확인")


def main() -> int:
    feed = check_news()
    check_fallback(feed)
    check_app_manifest()
    check_widget(feed)
    check_bridge()

    print("── 검증 메모 ──")
    for n in NOTES:
        print("  ·", n)
    if ERRORS:
        print("\n── 오류 ──")
        for e in ERRORS:
            print("  ✗", e)
        print(f"\n실패: {len(ERRORS)}건")
        return 1
    print("\n모든 정적 검증 통과 ✓")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
