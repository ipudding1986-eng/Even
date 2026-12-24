# 👓 Even G2 뉴스 대시보드 (MVP)

Even Realities **G2** 스마트 안경(576×288 단색 그린 마이크로 LED)에서 매일 아침 8시 IT·경제 브리핑 5건을 **한 건씩 넘기며** 읽는 뉴스 대시보드입니다.

구성은 세 가지입니다.

| 구성 | 파일 | 하는 일 |
| --- | --- | --- |
| ① 뉴스 피드 | `news.json` | 2026-12-24 아침 브리핑 5건(제목·요약·논평·출처·원문 링크) |
| ② Plugin (스크롤 리더) | `index.html` `styles.css` `app.js` `even-bridge.js` | 브라우저 576×288 프리뷰 + Even Hub WebView에서 G2 안경 화면 표시 |
| ③ Widget (대시보드) | `widget/manifest.json` `widget/layout.json` `widget/fixture.json` (+ Render `/even-widget`) | 안경을 낄 때 Dashboard에 날짜·실시간 시각·뉴스 1건을 표시하고 1분마다 다음 기사로 자동 회전 |

무빌드(no-build) 정적 구조입니다. `index.html`을 열기만 하면 프리뷰가 돌고, 그대로 GitHub Pages에 올려도 됩니다.

---

## 1. 폴더 구조

```
even-g2-news-dashboard/
├── index.html              # 프리뷰 + Even Hub Plugin 진입점 (app.json entrypoint)
├── styles.css              # 576×288 모노 그린 안경 화면 스타일
├── app.js                  # 상태·레이아웃(줄바꿈/말줄임)·입력·자동 넘김·피드 로드
├── even-bridge.js          # Even Hub SDK(@evenrealities/even_hub_sdk 0.0.16) 어댑터
├── news.json               # 오늘의 뉴스 5건 (피드 스키마)
├── widget-data.json        # Widget 엔드포인트 응답 (GitHub Pages 정적 JSON)
├── app.json                # Even Hub 매니페스트 (package_id, 권한 등)
├── package.json            # 스크립트·SDK 버전 고정(무빌드, npm install 불필요)
├── widget/
│   ├── manifest.json       # Widget 데이터 요청·바인딩·기본값
│   ├── layout.json         # Card(352×288) / Expanded(576×288) 텍스트 컨테이너 배치
│   └── fixture.json        # Add Widget 카드용 샘플 응답
├── vendor/even_hub_sdk/    # npm @evenrealities/even_hub_sdk@0.0.16 dist/index.js vendoring (MIT)
├── scripts/
│   ├── sync_fallback.py    # news.json → app.js 내장 폴백 동기화
│   ├── make_widget_data.py # news.json 첫 뉴스 → widget-data.json (Widget 크기에 맞게 자름)
│   ├── validate.py         # JSON·줄 수·바이트·Widget 치수 등 정적 검증
│   └── build_dist.py       # evenhub pack용 dist/ 생성
├── .gitignore
└── README.md
```

---

## 2. 브라우저 프리뷰 실행

```bash
# 방법 A — 그냥 열기: index.html 더블클릭 (file://)
#   fetch('./news.json')가 막히면 app.js 내장 FALLBACK_FEED(같은 5건)로 동작합니다.

# 방법 B — 정적 서버 (권장)
cd even-g2-news-dashboard
python3 -m http.server 5173
# 브라우저에서 http://localhost:5173
```

- 안경 캔버스는 정확히 **576×288 px**, 배경 검정 + 초록빛 4bit 그레이스케일 톤, 줄높이 27px(안경 폰트 메트릭)로 표시합니다.
- 창이 좁으면(휴대폰 등) 캔버스가 자동으로 비율 축소됩니다.

### 조작

| 동작 | 브라우저 프리뷰 | Even G2 (Plugin) |
| --- | --- | --- |
| 다음 뉴스 | `→` `↓` `Space` · 마우스 휠 아래 · **다음** 버튼 · 목록 클릭 | 스와이프 다운(SCROLL_BOTTOM) · 컨텍스트 메뉴 **다음 뉴스** |
| 이전 뉴스 | `←` `↑` · 마우스 휠 위 · **이전** 버튼 | 스와이프 업(SCROLL_TOP) · 컨텍스트 메뉴 **이전 뉴스** |
| 상세/요약 전환 | `Enter` · **상세 보기/요약 보기** 버튼 | **탭** · 컨텍스트 메뉴 **상세 전환** |
| 자동 넘김 토글 (10초) | `A` · **자동 넘김** 버튼 (기본 OFF) | **롱 프레스 릴리스** · 컨텍스트 메뉴 **자동 넘김** |
| 종료 | — | **더블 탭** · 컨텍스트 메뉴 **종료** (시스템 확인 다이얼로그) |
| 원문 열기 | **원문 열기 ↗** 버튼 | (안경에서는 `원문:` 줄에 도메인·경로 표시) |

- 헤더 줄: `MM/DD(요일) HH:MM   n/5` (자동 넘김 ON이면 `▶자동`).
- 요약 화면: `[카테고리]` → 제목 → 핵심 요약 (최대 10줄).
- 상세 화면: `[카테고리]` → 제목 1줄 → `논평` → 출처 → 원문 → 힌트.

---

## 3. Even Hub 개발자 모드 연결 · QR 테스트

공식 문서 절차를 그대로 따릅니다. (출처: hub.evenrealities.com/docs/get-started/quickstart/hardware#enable-developer-mode, /docs/test/local-testing)

1. **폰**: Even Realities 앱 설치(`evenapp.evenrealities.com`) → 계정 등록 → G2 페어링·펌웨어 업데이트.
2. **개발자 모드 켜기** (토글 없음):
   - PC에서 <https://hub.evenrealities.com/login> 에 폰 앱과 **같은 계정**으로 로그인.
   - 폰의 Even Realities 앱을 **완전히 강제 종료**(최근 앱 목록에서 스와이프 제거) 후 다시 실행.
   - Even Hub 탭 **우측 상단 개발자 섹션**이 나타나고, 그곳에 **Scan QR** 이 있습니다.
3. **같은 Wi-Fi에서 정적 서버 실행** (노트북 LAN IP가 필요):
   ```bash
   cd even-g2-news-dashboard
   python3 -m http.server 5173 --bind 0.0.0.0
   ```
   (Node가 있다면 `npm run preview` 도 같음)
4. **QR 생성** (Even Hub CLI 0.3.2로 확인):
   ```bash
   npx @evenrealities/evenhub-cli qr --url "http://<노트북-LAN-IP>:5173"
   # 또는 전역 설치 후: evenhub qr --url "http://<노트북-LAN-IP>:5173"
   ```
   터미널 QR을 폰 앱 **Even Hub → Scan QR** 로 스캔 → 1초 안에 안경에 앱이 뜹니다. (Prototype 모드 = Plugin 페이지)
5. **Widget 미리보기**: Even Hub → 프로필 → Developer hub → **Widget preview** 에서 같은 프로젝트 URL(`http://<LAN-IP>:5173/`)의 QR을 스캔 → Card/Expanded 확인 → **Add to Dashboard** 로 안경 대시보드(5슬롯 공유)에서 확인.
6. **시뮬레이터** (선택, Node 22+):
   ```bash
   npm install -g @evenrealities/evenhub-simulator
   evenhub-simulator http://localhost:5173
   ```

### QR은 스캔되는데 로드가 안 될 때 (공식 문서 요약)
- 노트북 방화벽에서 Node/python의 5173 인바운드 허용.
- 공유기 **AP/클라이언트 격리** ON이면 폰-노트북 직접 통신 불가 → 폰 핫스팟에 노트북 연결, 다른 Wi-Fi, Tailscale 사용.
- URL의 IP가 현재 LAN IP인지 확인(재접속 시 IP 변경). 핫리로드가 죽으면 QR 재스캔.

### `.ehpk` 패키지 만들기 (선택)
```bash
python3 scripts/build_dist.py
npx @evenrealities/evenhub-cli pack app.json dist -o even-g2-news-dashboard.ehpk --sdk-ver 0.0.16
# → "Keeping min_app_version 2.5.0 from app.json (stricter than SDK 0.0.16's floor 2.2.10). Stamped ... (71837 bytes)"
```
이 저장소 제작 시 CLI **0.3.2**로 위 명령을 실제 실행해 패키징 성공까지 확인했습니다(빌드된 `.ehpk`는 이 저장소 밖 `/workspace/even-g2-news-dashboard.ehpk`, 71,837 bytes). Even Hub 계정 로그인·업로드(`evenhub create` / `evenhub upload`)는 이 작업에서 하지 않았습니다.

---

## 4. 매일 아침 `news.json` 자동 갱신

뉴스 데이터의 단일 원본은 `news.json` 입니다. 아침 8시 브리핑(`briefing-YYYY-MM-DD.md`)이 나오면:

1. 브리핑 5건을 아래 스키마로 `news.json`에 기록(제목·요약·논평은 안경 26컬럼 기준 10줄 이내 — `scripts/validate.py`가 검사).
2. 세 스크립트 실행:
   ```bash
   python3 scripts/sync_fallback.py      # app.js 내장 폴백 갱신 (file://·오프라인 대비)
   python3 scripts/make_widget_data.py   # widget-data.json (최신 1건, Widget 크기에 맞게 자름)
   python3 scripts/validate.py           # 정적 검증
   ```
3. 커밋·푸시 → GitHub Pages 반영(보통 1분 내). **`.ehpk` 재패키징은 필요 없습니다.**
   - **Plugin (안경 화면)**: 앱이 번들된 `news.json`으로 즉시 표시한 뒤, Even Hub WebView(Even 모드)에서는 `https://ipudding1986-eng.github.io/Even/news.json` 을 백그라운드로 다시 읽어 최신 호로 바꿉니다. (`app.json` network 권한 화이트리스트에 해당 도메인 등록) — Pages가 아직 활성이 아니면 이 갱신은 조용히 건너뛰고 번들 피드를 씁니다.
   - **Widget (대시보드)**: Even 앱이 60초(`data.interval`)마다 Render 중계 서버 `https://ai-office-relay-wp3y.onrender.com/even-widget` 을 GET 합니다. 서버는 GitHub Pages의 `news.json`을 5분 인메모리 캐시했다가 1분마다 다음 기사(`1/5 → 2/5 → 3/5 → 4/5 → 5/5 → 1/5`)를 돌려주고, `time`은 실제 현재 KST 시각(`HH:MM`), `date`는 `news.json`의 날짜·요일입니다. `?offset=N`으로 회전 시작점을 옮겨 테스트할 수 있습니다. 앱이 실행 중이고 Widget이 Dashboard에 있을 때만 갱신되며, 실패하면 마지막 성공 내용을 유지합니다.
   - 무료 Render 인스턴스는 15분 유휴 후 슬립하므로, 앱을 오래 닫았다가 처음 열 때는 첫 Widget 요청이 15초 타임아웃을 넘겨 실패할 수 있습니다(이때 마지막 성공 내용 유지 → 60초 뒤 재시도로 복구). 앱이 Widget 갱신을 계속 보내는 동안에는 서버가 깨어 있습니다.

### `news.json` 스키마
```json
{
  "date": "2026-12-24", "weekday": "목",
  "label": "12월 24일(목) IT·경제 뉴스 5건",
  "updated": "2026-12-24T08:00:00+09:00",
  "source_briefing": "briefing-2026-12-24.md",
  "items": [
    { "id": 1, "category": "통상·반도체", "title": "…", "summary": "…", "comment": "…",
      "source": "연합뉴스·CNBC·뉴스1", "link": "https://…", "links": [ { "label": "…", "url": "https://…" } ] }
  ]
}
```

---

## 5. 확인된 Even Hub 스펙 vs 실기기에서 검증이 필요한 부분

### ✅ 공식 문서·패키지로 확인한 사실 (2026-12-24 조회)
- **SDK**: `@evenrealities/even_hub_sdk` 최신 **0.0.16**(npm `minAppVersion: 2.2.10`). 이 저장소는 같은 버전의 `dist/index.js`를 `vendor/even_hub_sdk/`에 그대로 넣어 무빌드로 씁니다(라이선스 MIT 포함). CLI `@evenrealities/evenhub-cli` **0.3.2**.
- **디스플레이**: 눈당 **576×288 px**, 4bit 그레이스케일(초록빛 16단계, 검정=꺼짐), 배경 채움 없음(테두리·텍스트·이미지만), 텍스트/리스트 최대 8 + 이미지 최대 4 컨테이너, 입력 캡처(`isEventCapture:1`) 컨테이너는 페이지당 정확히 1개, 텍스트는 좌상단 정렬·폰트 크기/굵기/정렬 제어 불가.
- **텍스트 컨테이너 필드**: `xPosition` 0–576, `yPosition` 0–288, `width` 0–576, `height` 0–288, `borderWidth` 0–5, `borderColor` 0–15, `borderRadius` 0–10, `paddingLength` 0–32, `containerName` ≤16자, `textColor`(밝기 0–4, 색이 아님). 생성 시 content ≤1,000자, `textContainerUpgrade` ≤2,000자. 줄 높이 27px(`@evenrealities/pretext`의 `measureTextWrap` 기준), 전체 화면에 대략 400–500자.
- **초기화 순서**: `waitForEvenAppBridge()` → `createStartUpPageContainer()` **정확히 1회**(반환 0=success/1=invalid/2=oversize/3=outOfMemory) → `textContainerUpgrade()` / `rebuildPageContainer()` / `onEvenHubEvent()` / `shutDownPageContainer(exitMode)` (루트 페이지 종료는 확인 다이얼로그 `exitMode=1`이 QA 요구).
- **이벤트**: `CLICK_EVENT=0`(프로토콜이 0을 생략할 수 있어 envelope 존재 확인 후 `?? CLICK`), `SCROLL_TOP_EVENT=1`·`SCROLL_BOTTOM_EVENT=2`(텍스트 컨테이너에서는 `event.textEvent`), `DOUBLE_CLICK_EVENT=3`, `LONG_PRESS_EVENT=9`·`LONG_PRESS_RELEASE_EVENT=10`(SDK 0.0.14+, `sysEvent`). 공식 text-heavy 템플릿은 `SCROLL_TOP → 이전`, `SCROLL_BOTTOM → 다음`으로 매핑합니다 — 이 앱도 동일하게 따릅니다.
- **컨텍스트 메뉴(SDK 0.0.14+)**: `menuObject` 최대 10개, `itemName` ≤32 UTF-8 바이트, `itemID` 0 아닌 고유 uint32, 선택 시 `event.menuItemClickEvent.itemID`(캡처 컨테이너와 무관), 라벨 재렌더 불가(동작 동사형), `rebuildPageContainer` 시 `menuObject` 생략하면 메뉴가 지워짐.
- **Widget**: Even App **2.5.0+**, `min_sdk_version 0.0.16+`. Card **352×288**, Expanded **576×288** 둘 다 필수. 뷰당 텍스트 ≤8, 고정 폰트 20px·줄높이 28px·좌상단, 초기 layout content ≤32 UTF-8 바이트·리프레시 content ≤512바이트, 넘치면 줄바꿈 후 경계에서 잘림. `data.interval` 정수 ≥60초, GET, 엔드포인트 HTTPS, 응답 UTF-8 JSON 2xx ≤256KB·15초 타임아웃, `defaultData`·`fixture.json`은 `{ "config": {}, "response": {} }`, `responseMap`(JSONPath) + `bindings`(`{ "from": "data.<key>" }`). 호환성을 위해 `interval.seconds == data.interval`, `data.request.url == data.endpoint` 유지.
- **개발자 모드/QR**: `hub.evenrealities.com/login` 로그인 → 폰 앱 강제 종료 후 재실행 → Even Hub 탭 우측 상단 개발자 섹션의 Scan QR. 로컬 테스트는 `evenhub qr --url http://<LAN-IP>:5173`. Widget은 Developer hub → Widget preview.
- **SDK 자체 검증**: 이 앱이 만드는 페이지 구성(텍스트 컨테이너 1개 + 메뉴 5개)을 vendored SDK의 `validateEvenHubPageContainer()`로 돌려 `{"valid":true}`를 확인했습니다.

### ⚠️ 추정이거나 실제 기기·계정에서만 확인할 수 있는 것
- **한국어 글리프 실제 렌더링/줄바꿈**: 프리뷰는 26컬럼(한글 1컬럼=20px 추정)으로 줄을 나눴습니다. G2 펌웨어 폰트(Pretext 메트릭)와 미세하게 다를 수 있어, 실기기에서 9줄 화면이 10줄로 넘치지 않는지 확인이 필요합니다.
- **짧은(스크롤 없는) 텍스트에서 스와이프 경계 이벤트**: 내용이 화면에 다 들어가도 `SCROLL_TOP/BOTTOM_EVENT`가 스와이프마다 오는지는 실기기에서 확인해야 합니다. 오지 않으면 컨텍스트 메뉴(탭 후 롱 프레스)의 다음/이전/상세가 우회 경로입니다.
- **롱 프레스 릴리스**: OS가 "탭 후 롱 프레스"를 자체 컨텍스트 메뉴로 가져가므로, 단독 롱 프레스가 앱까지 오는지는 기기에서 확인이 필요합니다(공식 문서도 "enhancement"로 취급).
- **컨텍스트 메뉴의 한글 라벨** 표시 여부(바이트 제한은 통과).
- **Widget 실제 동작**: 이 환경에는 Even 계정 로그인·실기기가 없어 QR/시뮬레이터/실기기에서의 Widget 미리보기·Dashboard 추가·실제 GET 요청은 확인하지 못했습니다. `widget/manifest.json`·`layout.json`은 공식 스키마와 `validate.py`로만 검증했습니다.
- **`min_app_version 2.5.0`**: Widget 요구 버전(2.5.0+)에 맞춰 SDK 파생 하한(2.2.10)보다 높게 고정했습니다. CLI 패키징은 통과했지만 포털 업로드 검증은 미확인입니다.
- **GitHub Pages 기반 원격 갱신**: Pages가 활성화되어 `https://ipudding1986-eng.github.io/Even/news.json` 이 200을 반환해야 동작합니다(아래 배포 상태 참고). Pages가 막히면 번들된 `news.json`만 사용됩니다(앱은 로컬 피드 → 내장 폴백 순이라 정상 동작).

---

## 6. 검증 기록 (이 저장소 제작 시 실제 실행)

| 검증 | 방법 | 결과 |
| --- | --- | --- |
| JSON 문법 | `python3 -m json.tool` / `scripts/validate.py` | 모든 JSON 통과 |
| 뉴스 5건 줄 수 | 576×288·26컬럼 시뮬레이션 | 요약 8–9줄 / 상세 9줄 (≤10) |
| 폴백 동기화 | `app.js` FALLBACK_FEED == `news.json` | 일치 |
| Widget 바이트·치수 | defaultData 각 ≤32 UTF-8 바이트, fixture/widget-data가 Card·Expanded에 들어감 | 통과 |
| JS 문법 | `node --check app.js even-bridge.js vendor/.../index.js` (Node 22.13.1) | 통과 |
| SDK 페이지 검증 | vendored SDK `validateEvenHubPageContainer()` | `{"valid":true}` |
| 정적 서버 | `python3 -m http.server` + curl 11개 경로 | 모두 200 |
| 브라우저 동작(헤드리스) | jsdom 24로 index.html 로드: 초기 렌더, →/↑/Space/←, Enter 상세, 버튼, 휠(디바운스), 자동 넘김 10초, 목록, 순환 | 전부 통과 |
| file:// 폴백 | jsdom `fromFile` | 내장 데이터로 5건 표시, 오류 없음 |
| 패키징 | `evenhub pack app.json dist -o … --sdk-ver 0.0.16` (CLI 0.3.2) | 성공(71,837 bytes) |

**하지 못한 검증**: 실제 Even G2 안경 렌더링, Even Hub 앱 WebView 안에서의 SDK 브리지 동작, QR 스캔·실기기 터치패드 입력, Widget 미리보기/Dashboard 표시, Even Hub 계정 로그인·업로드.

---

## 7. 배포 상태와 수동 업로드 (최소 단계)

- **GitHub 푸시: 막힘.** 이 작업 환경의 GitHub 연결(GitHub App 통합 토큰, 계정 `ipudding1986-eng`)으로 새 저장소를 만들려 하자
  `GraphQL: Resource not accessible by integration (createRepository)` 로 거절되었습니다(`gh repo create`, 1회 시도 후 중단).
  기존 `ai-office-web`·`ai-office-relay` 저장소는 건드리지 않았습니다.
  (참고: 이전 작업에서도 `gh repo fork`·Pages API가 같은 403으로 막힌 적이 있습니다.)
- **의도한 저장소 / Pages URL**
  - 저장소: <https://github.com/ipudding1986-eng/Even> (아직 없음 — 사용자가 생성 필요)
  - Pages: <https://ipudding1986-eng.github.io/Even/>
  - 피드: `…/news.json` · Widget 응답: `…/widget-data.json`
- **로컬 준비는 끝나 있음**: `even-g2-news-dashboard/`가 `main` 브랜치 1커밋(20개 파일)으로 git 초기화·커밋되어 있습니다.

### 사용자가 GitHub 웹에서 하는 최소 단계
1. <https://github.com/new> → **Repository name**: `even-g2-news-dashboard` → **Public** → README/`.gitignore`/License 추가 **없이** Create repository.
2. 아래 둘 중 하나로 파일 올리기:
   - **명령어(권장, 커밋 그대로 푸시)**:
     ```bash
     cd even-g2-news-dashboard
     git remote add origin https://github.com/ipudding1986-eng/Even.git
     git push -u origin main
     ```
   - **웹 업로드**: `even-g2-news-dashboard.zip` 압축을 풀고 폴더 **안의 내용물**(index.html, app.js, styles.css, even-bridge.js, news.json, widget-data.json, app.json, package.json, README.md, widget, vendor, scripts, .gitignore)을 저장소의 **Add file → Upload files** 로 끌어다 놓고 Commit.
3. 저장소 → **Settings → Pages** → Source: **Deploy from a branch** → Branch: `main` / `/ (root)` → Save.
4. 1분 뒤 확인:
   - <https://ipudding1986-eng.github.io/Even/> (576×288 프리뷰)
   - <https://ipudding1986-eng.github.io/Even/news.json> 및 `widget-data.json` 이 200 JSON인지
   - `widget/manifest.json`의 `data.endpoint`·`data.request.url`·`app.json`의 network whitelist가 이 Pages 주소와 일치하도록 이미 맞춰 두었습니다.

**하지 못한 검증**: 실제 Even G2 안경 렌더링, Even Hub 앱 WebView 안에서의 SDK 브리지 동작, QR 스캔·실기기 터치패드 입력, Widget 미리보기/Dashboard 표시, Even Hub 계정 로그인·업로드.

---

## 8. 참고 문서

- Even Hub 문서: <https://hub.evenrealities.com/docs/get-started/quickstart/index> · [Hardware/Developer Mode](https://hub.evenrealities.com/docs/get-started/quickstart/hardware) · [Display & UI System](https://hub.evenrealities.com/docs/build/display) · [Device APIs](https://hub.evenrealities.com/docs/build/device-apis) · [Widgets](https://hub.evenrealities.com/docs/build/widgets) · [Packaging](https://hub.evenrealities.com/docs/ship/packaging) · [Local Testing](https://hub.evenrealities.com/docs/test/local-testing)
- SDK: <https://www.npmjs.com/package/@evenrealities/even_hub_sdk> (0.0.16)
- 공식 템플릿·SDK 레퍼런스: <https://github.com/even-realities/evenhub-templates> · <https://github.com/even-realities/everything-evenhub>
- 데이터 원본: 2026-12-24 아침 브리핑(`briefing-2026-12-24.md`)
