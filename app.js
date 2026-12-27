/*
 * app.js — Even G2 뉴스 대시보드 (브라우저 프리뷰 + Even Hub WebView 공용)
 *
 * - 리더 모드(기본): 기사의 전체 내용([카테고리]·제목 전체·핵심 요약 전체·논평 전체·출처)을
 *   8줄 본문 창에 담고, 자동 스크롤(기본 ON)로 2.5초마다 1줄씩 내려가며 끝까지 보여준 뒤
 *   다음 기사로 자동 넘김한다. (전체가 한 화면에 들어오면 7초 읽기 시간 뒤 다음 기사)
 * - 요약 카드 모드(탭/Enter): 카테고리·제목·핵심 요약·출처·원문을 한 화면에 고정 표시.
 * - 브라우저: 576×288 모노 그린 "안경 화면"을 DOM으로 흉내 내고, 키보드·휠·버튼으로 조작한다.
 * - Even Hub WebView: even-bridge.js가 만든 SDK 브리지로 같은 텍스트를 안경에
 *   textContainerUpgrade()로 보내고, 안경 터치패드/컨텍스트 메뉴 이벤트를 받는다.
 * - 데이터: news.json을 fetch → 실패(file:// 등)하면 내장 FALLBACK_FEED 사용.
 *   Even 모드에서는 GitHub Pages의 news.json을 백그라운드로 다시 읽어 최신 아침 브리핑을 반영한다.
 */
(function () {
  'use strict';

  var SCROLL_INTERVAL_MS = 2500;     // 자동 스크롤: 1줄 내려가는 간격
  var END_HOLD_MS = 3500;            // 마지막 줄이 화면에 들어온 뒤 머무는 시간 → 다음 기사
  var SHORT_HOLD_MS = 7000;          // 한 화면에 다 들어오는 기사를 읽는 시간 → 다음 기사
  var TICK_MS = 250;                 // 타이머 해상도
  var BODY_LINES = 8;                // 10줄 화면 − 헤더 1줄 − 하단 상태 1줄
  var MAX_COLS = 26;                 // 576px 컨테이너(padding 8)에서 한국어 약 26자가 한 줄
  var MAX_TITLE_LINES = 2;           // 요약 카드 제목 최대 줄 수
  var NEWS_URL = './news.json';
  var REMOTE_FEED_URL = 'https://ipudding1986-eng.github.io/Even/news.json';
  var WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/* FALLBACK_FEED_START */
  var FALLBACK_FEED = {"date":"2026-12-28","weekday":"월","label":"12월 28일(월) IT·경제 뉴스 5건","updated":"2026-12-28T08:00:00+09:00","source_briefing":"briefing-2026-12-28.md","items":[{"id":1,"category":"금융·통화정책","title":"한은, '추가 인상' 뺀 2027 운영방향…물가·금융안정 종합 고려","summary":"2027년 통화신용정책 운영방향 공개. 물가 2.4%·성장 4.1% 전망. '인상·긴축' 표현 없이 원론만 담아.","comment":"11월 점도표 21점 중 15점이 인상 쪽…문구는 중립, 긴축 기조는 유지. 1/14 금통위 주목.","source":"연합뉴스·한국은행·헤럴드경제","link":"https://www.yna.co.kr/view/AKR20261226048700002","links":[{"label":"연합뉴스","url":"https://www.yna.co.kr/view/AKR20261226048700002"},{"label":"헤럴드경제","url":"https://biz.heraldcorp.com/article/10980185?sec=034"},{"label":"이데일리","url":"https://www.edaily.co.kr/News/Read?newsId=01466166645682784"},{"label":"한국은행 보도자료","url":"https://www.bok.or.kr/portal/bbs/P0000559/view.do?menuNo=200690&nttId=11068190"},{"label":"머니투데이","url":"https://www.mt.co.kr/economy/2026/12/27/2026122710252050014"}]},{"id":2,"category":"글로벌·반도체","title":"트럼프 \"대중 칩통제법 서명 않겠다\"…발효는 허용","summary":"수출통제현대화법 서명 거부, 거부권도 안 써 1월 1일 자동 성립 전망. 24일 서명 방침서 사흘 만에 번복.","comment":"중국 반발 피하려 법은 발효…오늘 국내 반도체주 첫 반응. 중국 보복은 아직 미발표.","source":"연합뉴스·AP·CNBC","link":"https://www.yna.co.kr/view/AKR20261228008751071","links":[{"label":"연합뉴스 종합","url":"https://www.yna.co.kr/view/AKR20261228008751071"},{"label":"연합뉴스 속보","url":"https://www.yna.co.kr/view/AKR20261228008200071"},{"label":"AP","url":"https://apnews.com/article/trump-china-chips-nvidia-controls-c71d4ef00d5decd2a4ab04734edd265d"},{"label":"CNN","url":"https://edition.cnn.com/2026/12/27/politics/trump-ai-chip-smuggling-bill-sign"},{"label":"NBC","url":"https://www.nbcnews.com/politics/white-house/trump-wont-sign-ai-chip-export-bill-unanimously-passed-cons-rcna616142"},{"label":"CNBC","url":"https://www.cnbc.com/2026/12/27/trump-chip-export-control-bill.html"}]},{"id":3,"category":"반도체","title":"SK하이닉스 HBM4E 8단 조기 양산…삼성은 12단 검증 완료","summary":"27일 발표. 32GB 8단, 핀당 16Gbps·전력효율 20%↑. 고객사 8단 수요로 양산을 앞당겨.","comment":"삼성은 12단 품질검증 완료·양산 준비…'세계 최초' 논쟁. 내년 점유율 역전 전망 속 수율·물량이 관건.","source":"뉴스1·동아일보·서울경제","link":"https://www.news1.kr/industry/general-industry/6399410","links":[{"label":"뉴스1","url":"https://www.news1.kr/industry/general-industry/6399410"},{"label":"동아일보","url":"https://www.donga.com/news/Economy/article/all/20261227/135271602/1"},{"label":"서울경제(영문)","url":"https://en.sedaily.com/business/2026/12/28/samsung-sk-hynix-clash-over-who-mass-produced-hbm4e-first"},{"label":"머니투데이","url":"https://www.mt.co.kr/industry/2026/12/27/2026122713120697733"}]},{"id":4,"category":"증시·수급","title":"오늘 양도세 최종 매도·배당 마지막 매수…29일 배당락","summary":"코스피 5,246.43 마감. 28일 양도세 회피 매도와 삼성전자 결산배당 매수가 겹치고, 29일 배당락.","comment":"삼성전자 배당수익률 3.2%·코스피200 배당락 1.24% 추정…연초 방향은 외국인 복귀에 달렸다.","source":"한국경제TV·머니투데이·중앙일보","link":"https://www.wowtv.co.kr/NewsCenter/News/Read?articleId=A202612280002","links":[{"label":"한국경제TV","url":"https://www.wowtv.co.kr/NewsCenter/News/Read?articleId=A202612280002"},{"label":"머니투데이","url":"https://www.mt.co.kr/stock/2026/12/28/2026122719432763603"},{"label":"중앙일보","url":"https://www.joongang.co.kr/article/25491137"},{"label":"뉴스1","url":"https://www.news1.kr/finance/general-stock/6398537"}]},{"id":5,"category":"IT·보안","title":"네이버클라우드 공공 200곳·삼성 협력사 잇단 해킹","summary":"공공 NKS 침해로 200여곳 관리계정 영향, 이메일·전화 일부 유출. 삼성 DS 협력사 뚫려 1,600여건 유출.","comment":"협력사·클라우드 경유 공급망 공격 잇따라…올해 유출 신고 1,508건, 해킹이 71%.","source":"연합뉴스·한겨레·이데일리","link":"https://www.yna.co.kr/view/AKR20261227029200017","links":[{"label":"연합뉴스(네이버클라우드)","url":"https://www.yna.co.kr/view/AKR20261227029200017"},{"label":"한겨레(삼성전자)","url":"https://www.hani.co.kr/arti/economy/economy_general/1293821.html"},{"label":"연합뉴스(삼성전자)","url":"https://www.yna.co.kr/view/AKR20261227055200001"},{"label":"이데일리(네이버클라우드)","url":"https://www.edaily.co.kr/News/Read?newsId=01564566645682784"},{"label":"이데일리(삼성전자)","url":"https://www.edaily.co.kr/News/Read?newsId=01925366645682784"}]}]};
  /* FALLBACK_FEED_END */

  var state = {
    items: [],
    articleLines: [],        // 기사별 전체 리더 줄 배열 (state.articleLines[i])
    index: 0,
    view: 'reader',          // 'reader' = 전체 자동 스크롤 리더, 'summary' = 한눈 요약 카드
    auto: true,              // 자동 스크롤 기본 ON
    scrollTop: 0,            // 리더 본문 창의 첫 줄 인덱스
    autoRemainingMs: SCROLL_INTERVAL_MS,
    autoLastTick: 0,
    now: new Date(),
    mode: 'preview',
    sourceLabel: '내장 데이터',
    feedLabel: '',
    bridge: null,
    lastDeviceContent: null,
    deviceQueue: Promise.resolve()
  };

  var els = {};

  function $(id) { return document.getElementById(id); }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  // ---------------------------------------------------------------- text layout

  function isWideChar(ch) {
    var o = ch.codePointAt(0);
    return (
      (o >= 0x1100 && o <= 0x115f) ||
      (o >= 0x2e80 && o <= 0xa4cf) ||
      (o >= 0xac00 && o <= 0xd7a3) ||
      (o >= 0xf900 && o <= 0xfaff) ||
      (o >= 0xfe30 && o <= 0xfe4f) ||
      (o >= 0xff00 && o <= 0xff60) ||
      (o >= 0xffe0 && o <= 0xffe6) ||
      (o >= 0x2190 && o <= 0x27bf) ||
      (o >= 0x2500 && o <= 0x257f) ||
      (o >= 0x25a0 && o <= 0x25ff)
    );
  }

  function charCols(ch) { return isWideChar(ch) ? 1 : 0.55; }

  function displayWidth(str) {
    var w = 0;
    for (var i = 0; i < str.length; i++) w += charCols(str[i]);
    return w;
  }

  function wrapText(text, maxCols) {
    var lines = [];
    var cur = '';
    var curW = 0;
    var words = String(text == null ? '' : text).split(' ');
    for (var wi = 0; wi < words.length; wi++) {
      var word = words[wi];
      var wordW = displayWidth(word);
      var addW = wordW + (cur ? 0.55 : 0);
      if (curW + addW <= maxCols) {
        cur = cur ? cur + ' ' + word : word;
        curW += addW;
        continue;
      }
      if (cur) { lines.push(cur); cur = ''; curW = 0; }
      for (var ci = 0; ci < word.length; ci++) {
        var ch = word[ci];
        var cw = charCols(ch);
        if (curW + cw > maxCols) { lines.push(cur); cur = ''; curW = 0; }
        cur += ch;
        curW += cw;
      }
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }

  function ellipsize(line, maxCols) {
    if (displayWidth(line) <= maxCols) return line;
    var out = line;
    while (out.length && displayWidth(out + '…') > maxCols) out = out.slice(0, -1);
    return out.replace(/\s+$/, '') + '…';
  }

  function truncateLines(lines, maxLines, maxCols) {
    if (lines.length <= maxLines) return lines;
    var kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = ellipsize(kept[maxLines - 1] + '…', maxCols);
    return kept;
  }

  function linkLabel(url) {
    try {
      var u = new URL(url);
      var host = u.host.replace(/^www\./, '');
      return '원문: ' + host + u.pathname;
    } catch (err) {
      return '원문: ' + url;
    }
  }

  // ---------------------------------------------------------------- article lines

  // 기사 한 편의 전체 내용을 안경 폭(MAX_COLS) 기준 줄 배열로 만든다 (자르지 않음).
  // 빈 줄을 넣은 기본 배치가 본문 8줄을 넘으면, 빈 줄을 빼고 한 화면(8줄)에 들어가는지 다시 본다.
  // (아주 짧은 기사는 한 화면 안에 다 들어가 읽기 시간 뒤 다음 기사로 넘어간다.)
  function buildArticleLines(item) {
    var head = [];
    head.push({ cls: 'category', text: '[' + (item.category || '뉴스') + ']' });
    wrapText(item.title, MAX_COLS).forEach(function (l) { head.push({ cls: 'title', text: l }); });

    var summary = [{ cls: 'section', text: '■ 핵심 요약' }];
    wrapText(item.summary, MAX_COLS).forEach(function (l) { summary.push({ cls: 'body', text: l }); });

    var comment = [{ cls: 'section', text: '■ 논평' }];
    wrapText(item.comment || '', MAX_COLS).forEach(function (l) { comment.push({ cls: 'body', text: l }); });

    var source = [{ cls: 'source', text: ellipsize('출처: ' + (item.source || '출처 미상'), MAX_COLS) }];
    var gap = { cls: 'gap', text: '' };

    var full = head.concat([gap], summary, [gap], comment, [gap], source);
    if (full.length <= BODY_LINES) return full;
    var compact = head.concat(summary, comment, source);
    if (compact.length <= BODY_LINES) return compact;
    return full;
  }

  // 요약 카드(고정 화면): 10줄 안에 카테고리·제목·핵심 요약·출처·원문을 넣는다.
  function buildSummaryLines(item) {
    var out = [];
    out.push({ cls: 'category', text: '[' + (item.category || '뉴스') + ']' });
    var titleLines = truncateLines(wrapText(item.title, MAX_COLS), MAX_TITLE_LINES, MAX_COLS);
    titleLines.forEach(function (l) { out.push({ cls: 'title', text: l }); });
    // 화면 10줄 = 헤더 1 + 카테고리 1 + 제목 T + 요약 S + 출처 1 + 원문 1 + 하단 1 → S ≤ 5 − T
    var summaryBudget = Math.max(1, 5 - titleLines.length);
    var summaryLines = truncateLines(wrapText(item.summary, MAX_COLS), summaryBudget, MAX_COLS);
    summaryLines.forEach(function (l) { out.push({ cls: 'body', text: l }); });
    out.push({ cls: 'source', text: ellipsize('출처: ' + (item.source || '출처 미상'), MAX_COLS) });
    out.push({ cls: 'link', text: ellipsize(linkLabel(item.link || ''), MAX_COLS) });
    return out;
  }

  function maxScrollFor(index) {
    var article = state.articleLines[index] || [];
    return Math.max(0, article.length - BODY_LINES);
  }

  function headerText() {
    var d = state.now;
    var datePart = pad2(d.getMonth() + 1) + '/' + pad2(d.getDate()) + '(' + WEEKDAYS[d.getDay()] + ')';
    var timePart = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    var total = state.items.length || 0;
    var status = state.view === 'summary' ? '요약' : (state.auto ? '▶자동' : '■수동');
    return ellipsize(datePart + ' ' + timePart + '  ' + (state.index + 1) + '/' + total + '  ' + status, MAX_COLS);
  }

  function readerFooter(top, total) {
    var arrows = (top > 0 ? '▴' : '') + (top + BODY_LINES < total ? '▾' : '');
    var range = (top + 1) + '-' + Math.min(total, top + BODY_LINES) + '/' + total;
    return ellipsize((arrows ? arrows + ' ' : '') + range + ' · 탭:요약 · 롱:자동', MAX_COLS);
  }

  function buildLines() {
    var lines = [];
    var item = state.items[state.index];
    lines.push({ cls: 'header', text: headerText() });
    if (!item) {
      lines.push({ cls: 'body', text: '뉴스를 불러오는 중…' });
      return lines;
    }

    if (state.view === 'summary') {
      buildSummaryLines(item).forEach(function (l) { lines.push(l); });
      lines.push({ cls: 'hint', text: ellipsize('탭:전체 리더 · 롱:자동', MAX_COLS) });
      return lines;
    }

    // 리더: 본문 8줄 창을 scrollTop부터 잘라 보여준다.
    var article = state.articleLines[state.index] || buildArticleLines(item);
    var total = article.length;
    var maxTop = Math.max(0, total - BODY_LINES);
    var top = Math.min(Math.max(0, state.scrollTop), maxTop);
    for (var i = 0; i < BODY_LINES; i++) {
      var idx = top + i;
      if (idx < total) lines.push(article[idx]);
      else lines.push({ cls: 'gap', text: '' });
    }
    lines.push({ cls: 'hint', text: readerFooter(top, total) });
    return lines;
  }

  function linesToContent(lines) {
    return lines.map(function (l) { return l.text; }).join('\n');
  }

  // ---------------------------------------------------------------- rendering

  function renderLens(lines) {
    if (!els.lensText) return;
    var frag = document.createDocumentFragment();
    lines.forEach(function (l) {
      var div = document.createElement('div');
      div.className = 'line ' + l.cls;
      div.textContent = l.text.length ? l.text : '\u00A0';
      frag.appendChild(div);
    });
    els.lensText.replaceChildren(frag);
  }

  function renderMeta() {
    var d = state.now;
    var total = state.items.length || 0;
    if (els.clockBig) els.clockBig.textContent = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    if (els.counterBig) els.counterBig.textContent = total ? (state.index + 1) + '/' + total : '-/-';

    var item = state.items[state.index];
    var article = state.articleLines[state.index] || [];
    var lineTotal = article.length;
    var maxTop = Math.max(0, lineTotal - BODY_LINES);
    var top = Math.min(Math.max(0, state.scrollTop), maxTop);

    if (els.autoIndicator) {
      if (!state.auto) els.autoIndicator.textContent = 'OFF';
      else if (state.view !== 'reader') els.autoIndicator.textContent = '일시정지(요약 카드)';
      else els.autoIndicator.textContent = 'ON · 다음 ' + Math.max(1, Math.ceil(state.autoRemainingMs / 1000)) + '초';
    }
    if (els.scrollIndicator) {
      els.scrollIndicator.textContent = !item
        ? '-'
        : (state.view === 'summary'
          ? '요약 카드'
          : (top + 1) + '-' + Math.min(lineTotal, top + BODY_LINES) + '/' + lineTotal);
    }

    if (els.btnDetail) els.btnDetail.firstChild.nodeValue = state.view === 'summary' ? '리더 보기 ' : '요약 보기 ';
    if (els.btnDetail) els.btnDetail.setAttribute('aria-pressed', state.view === 'summary' ? 'true' : 'false');
    if (els.btnDetail) els.btnDetail.classList.toggle('is-on', state.view === 'summary');

    if (els.btnAuto) els.btnAuto.firstChild.nodeValue = state.auto ? '자동 ON ' : '자동 OFF ';
    if (els.btnAuto) els.btnAuto.setAttribute('aria-pressed', state.auto ? 'true' : 'false');
    if (els.btnAuto) els.btnAuto.classList.toggle('is-on', state.auto);

    if (els.linkOpen) {
      if (item && item.link) {
        els.linkOpen.href = item.link;
        els.linkOpen.classList.remove('is-disabled');
      } else {
        els.linkOpen.href = '#';
      }
    }
    if (els.headlineList) {
      var buttons = els.headlineList.querySelectorAll('button[data-index]');
      for (var i = 0; i < buttons.length; i++) {
        buttons[i].classList.toggle('is-active', Number(buttons[i].getAttribute('data-index')) === state.index);
      }
    }
  }

  function render() {
    var lines = buildLines();
    renderLens(lines);
    renderMeta();

    if (state.bridge) {
      var content = linesToContent(lines);
      if (content !== state.lastDeviceContent) {
        state.lastDeviceContent = content;
        state.deviceQueue = state.deviceQueue
          .then(function () { return state.bridge.render(content); })
          .then(function (ok) {
            if (ok === false) console.warn('[even] textContainerUpgrade가 false를 반환했습니다.');
          })
          .catch(function (err) { console.warn('[even] textContainerUpgrade 오류:', err); });
      }
    }
  }

  function renderHeadlineList() {
    if (!els.headlineList) return;
    els.headlineList.replaceChildren();
    state.items.forEach(function (item, i) {
      var li = document.createElement('li');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-index', String(i));

      var num = document.createElement('span');
      num.className = 'num';
      num.textContent = pad2(i + 1);

      var cat = document.createElement('span');
      cat.className = 'cat';
      cat.textContent = item.category;

      var headline = document.createElement('span');
      headline.className = 'headline';
      headline.textContent = item.title;

      btn.appendChild(num);
      btn.appendChild(cat);
      btn.appendChild(headline);

      btn.addEventListener('click', function () {
        jumpTo(i);
      });

      li.appendChild(btn);
      els.headlineList.appendChild(li);
    });
  }

  function updateBadges() {
    if (els.modeBadge) {
      els.modeBadge.textContent = state.mode === 'even' ? 'EVEN G2 SDK' : 'PREVIEW';
      els.modeBadge.classList.toggle('is-even', state.mode === 'even');
    }
    if (els.sourceBadge) els.sourceBadge.textContent = state.sourceLabel;
    if (els.feedLabel && state.feedLabel) els.feedLabel.textContent = state.feedLabel;
    if (els.footMode) els.footMode.textContent = state.mode === 'even' ? 'Even Hub SDK 브리지 모드' : '브라우저 프리뷰 모드';
  }

  // ---------------------------------------------------------------- state changes

  function jumpTo(i) {
    var n = state.items.length;
    if (!n) return;
    state.index = ((i % n) + n) % n;
    state.scrollTop = 0;          // 새 기사는 맨 위(0번 줄)부터
    resetArticleTimer();
    render();
  }

  function go(delta) {
    if (!state.items.length) return;
    jumpTo(state.index + delta);
  }

  // 스와이프/화살표/휠: 리더에서는 한 줄 수동 스크롤, 맨 위/맨 끝 경계를 넘으면 이전/다음 기사.
  // 요약 카드에서는 바로 이전/다음 기사로 이동한다.
  function scrollManual(delta) {
    var n = state.items.length;
    if (!n) return;
    if (state.view !== 'reader') { jumpTo(state.index + delta); return; }
    var maxTop = maxScrollFor(state.index);
    if (delta > 0 && state.scrollTop >= maxTop) { jumpTo(state.index + 1); return; }
    if (delta < 0 && state.scrollTop <= 0) { jumpTo(state.index - 1); return; }
    state.scrollTop = Math.min(Math.max(0, state.scrollTop + delta), maxTop);
    resetArticleTimer();          // 수동 스크롤 뒤에는 한 간격 쉬었다가 다시 자동 스크롤
    render();
  }

  function toggleView() {
    state.view = state.view === 'reader' ? 'summary' : 'reader';
    resetArticleTimer();
    render();
  }

  // 현재 기사·위치(또는 view)에 맞춰 다음 자동 동작까지의 시간을 다시 잡는다.
  function resetArticleTimer() {
    state.autoLastTick = Date.now();
    if (state.view !== 'reader') return;   // 요약 카드에서는 자동 스크롤 일시정지
    var maxTop = maxScrollFor(state.index);
    if (maxTop === 0) state.autoRemainingMs = SHORT_HOLD_MS;                    // 한 화면에 다 들어옴 → 읽기 시간
    else if (state.scrollTop >= maxTop) state.autoRemainingMs = END_HOLD_MS;    // 끝 줄까지 봄 → 잠깐 머문 뒤 다음 기사
    else state.autoRemainingMs = SCROLL_INTERVAL_MS;                            // 다음 1줄까지
  }

  function setAuto(on) {
    state.auto = !!on;
    resetArticleTimer();
    render();
  }

  function closeApp() {
    if (state.bridge && state.bridge.exit) {
      state.bridge.exit();
    }
  }

  // ---------------------------------------------------------------- data loading

  function isValidFeed(data) {
    return !!(data && Array.isArray(data.items) && data.items.length > 0 && data.items.every(function (it) {
      return it && typeof it.title === 'string' && typeof it.summary === 'string';
    }));
  }

  function applyFeed(feed, label) {
    if (!isValidFeed(feed)) return false;
    state.feed = feed;
    state.date = feed.date;
    state.items = feed.items;
    state.articleLines = feed.items.map(buildArticleLines);
    state.feedLabel = feed.label || ((feed.date || '') + ' IT·경제 뉴스 ' + feed.items.length + '건');
    state.sourceLabel = label;
    if (state.index >= state.items.length) { state.index = 0; state.scrollTop = 0; }
    state.scrollTop = Math.min(Math.max(0, state.scrollTop), maxScrollFor(state.index));
    resetArticleTimer();
    updateBadges();
    renderHeadlineList();
    render();
    return true;
  }

  function loadFeedFrom(url, label, options) {
    options = options || {};
    if (typeof fetch !== 'function') {
      if (!options.silent) console.info('[news] fetch를 사용할 수 없어 내장 데이터를 유지합니다.');
      return Promise.resolve(false);
    }
    var controller = null;
    var timer = null;
    var opts = { cache: 'no-store' };
    if (options.timeoutMs && typeof AbortController !== 'undefined') {
      controller = new AbortController();
      opts.signal = controller.signal;
      timer = setTimeout(function () { controller.abort(); }, options.timeoutMs);
    }
    return fetch(url, opts)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        if (timer) clearTimeout(timer);
        if (!isValidFeed(data)) throw new Error('뉴스 피드 형식이 아닙니다.');
        var changed = applyFeed(data, label);
        return changed;
      })
      .catch(function (err) {
        if (timer) clearTimeout(timer);
        if (!options.silent) console.info('[news] ' + label + '을(를) 읽지 못했습니다:', err && err.message ? err.message : err);
        return false;
      });
  }

  function refreshRemoteFeed() {
    if (!REMOTE_FEED_URL) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    loadFeedFrom(REMOTE_FEED_URL, 'GitHub Pages', { timeoutMs: 5000, silent: true }).then(function (ok) {
      if (ok) console.info('[news] GitHub Pages의 최신 news.json을 반영했습니다.');
    });
  }

  // ---------------------------------------------------------------- input

  function onKeyDown(e) {
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    var key = e.key;
    if (key === 'ArrowUp') {
      e.preventDefault(); scrollManual(-1);
    } else if (key === 'ArrowDown') {
      e.preventDefault(); scrollManual(1);
    } else if (key === 'ArrowLeft' || key === 'PageUp') {
      e.preventDefault(); go(-1);
    } else if (key === 'ArrowRight' || key === 'PageDown') {
      e.preventDefault(); go(1);
    } else if (key === ' ' || key === 'Spacebar') {
      e.preventDefault(); go(1);
    } else if (key === 'Enter') {
      e.preventDefault(); toggleView();
    } else if (key === 'a' || key === 'A') {
      e.preventDefault(); setAuto(!state.auto);
    }
  }

  var lastWheelAt = 0;

  function onWheel(e) {
    var now = Date.now();
    if (now - lastWheelAt < 220) { e.preventDefault(); return; }
    if (Math.abs(e.deltaY) < 4 && Math.abs(e.deltaX) < 4) return;
    e.preventDefault();
    lastWheelAt = now;
    var delta = (e.deltaY !== 0 ? e.deltaY : e.deltaX) > 0 ? 1 : -1;
    scrollManual(delta);
  }

  var touchStartY = null;
  var touchStartX = null;
  var touchStartAt = 0;

  function onTouchStart(e) {
    if (!e.touches || e.touches.length !== 1) return;
    touchStartY = e.touches[0].clientY;
    touchStartX = e.touches[0].clientX;
    touchStartAt = Date.now();
  }

  function onTouchEnd(e) {
    if (touchStartY === null || !e.changedTouches || !e.changedTouches.length) return;
    var dy = e.changedTouches[0].clientY - touchStartY;
    var dx = e.changedTouches[0].clientX - touchStartX;
    var dt = Date.now() - touchStartAt;
    touchStartY = null;
    if (Math.abs(dy) < 12 && Math.abs(dx) < 12) {
      if (dt >= 600) setAuto(!state.auto);          // 롱 프레스 → 자동 스크롤 ON/OFF
      else if (dt <= 700) toggleView();             // 탭 → 리더/요약 카드 전환
      return;
    }
    if (dt > 700) return;
    if (Math.abs(dy) > 40 && Math.abs(dy) > Math.abs(dx)) {
      // 공식 text-heavy 관례: 위로 쓸기(SCROLL_TOP) → 위로(이전 줄·맨 위면 이전 기사),
      // 아래로 쓸기(SCROLL_BOTTOM) → 아래로(다음 줄·맨 끝이면 다음 기사)
      scrollManual(dy < 0 ? -1 : 1);
    }
  }

  function bindEvents() {
    window.addEventListener('keydown', onKeyDown);

    if (els.lensViewport) {
      els.lensViewport.addEventListener('wheel', onWheel, { passive: false });
      els.lensViewport.addEventListener('touchstart', onTouchStart, { passive: true });
      els.lensViewport.addEventListener('touchend', onTouchEnd, { passive: true });
      els.lensViewport.addEventListener('dblclick', function () {
        if (window.confirm('뉴스 대시보드를 종료할까요?')) closeApp();
      });
    }
    if (els.btnPrev) els.btnPrev.addEventListener('click', function () { go(-1); });
    if (els.btnNext) els.btnNext.addEventListener('click', function () { go(1); });
    if (els.btnDetail) els.btnDetail.addEventListener('click', toggleView);
    if (els.btnAuto) els.btnAuto.addEventListener('click', function () { setAuto(!state.auto); });
    if (els.linkOpen) {
      els.linkOpen.addEventListener('click', function (e) {
        var item = state.items[state.index];
        if (!item || !item.link) e.preventDefault();
      });
    }
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) state.autoLastTick = Date.now();
    });
    window.addEventListener('resize', fitLens);
  }

  function fitLens() {
    if (!els.lens || !els.lensViewport) return;
    var avail = els.lensViewport.clientWidth;
    var scale = Math.min(1, Math.max(0.45, (avail - 12) / 576));
    els.lens.style.transform = 'scale(' + scale + ')';
    els.lensViewport.style.height = Math.round(288 * scale) + 'px';
  }

  // ---------------------------------------------------------------- clock & auto scroll

  function advanceReader() {
    var maxTop = maxScrollFor(state.index);
    if (state.scrollTop < maxTop) {
      state.scrollTop += 1;
      state.autoRemainingMs = state.scrollTop >= maxTop ? END_HOLD_MS : SCROLL_INTERVAL_MS;
      state.autoLastTick = Date.now();
      render();
    } else {
      jumpTo(state.index + 1);     // 끝까지 다 봤으면 다음 기사 맨 위로 (마지막 기사 뒤에는 1번 기사로 순환)
    }
  }

  function tick() {
    var now = new Date();
    state.now = now;
    if (state.auto && state.view === 'reader' && state.items.length) {
      var elapsed = now.getTime() - state.autoLastTick;
      state.autoLastTick = now.getTime();
      state.autoRemainingMs -= elapsed;
      if (state.autoRemainingMs <= 0) {
        advanceReader();
        return;
      }
    }
    render();
  }

  // ---------------------------------------------------------------- boot

  function cacheEls() {
    els.lensViewport = $('lens-viewport');
    els.lens = $('lens');
    els.lensText = $('lens-text');
    els.clockBig = $('clock-big');
    els.counterBig = $('counter-big');
    els.autoIndicator = $('auto-indicator');
    els.scrollIndicator = $('scroll-indicator');
    els.btnPrev = $('btn-prev');
    els.btnNext = $('btn-next');
    els.btnDetail = $('btn-detail');
    els.btnAuto = $('btn-auto');
    els.linkOpen = $('link-open');
    els.headlineList = $('headline-list');
    els.modeBadge = $('mode-badge');
    els.sourceBadge = $('source-badge');
    els.feedLabel = $('feed-label');
    els.footMode = $('foot-mode');
  }

  async function init() {
    cacheEls();
    bindEvents();
    state.now = new Date();

    // 1) 내장 폴백으로 즉시 표시 (file:// 에서도 동작)
    applyFeed(FALLBACK_FEED, '내장 데이터');
    fitLens();

    // 2) Even Hub WebView면 SDK 브리지 연결
    if (window.EvenBridge && window.EvenBridge.isEvenWebView()) {
      try {
        var bridge = await window.EvenBridge.connect({
          initialContent: linesToContent(buildLines()),
          onNext: function () { scrollManual(1); },    // 스와이프 다운/다음: 다음 줄, 맨 끝이면 다음 기사
          onPrev: function () { scrollManual(-1); },   // 스와이프 업/이전: 이전 줄, 맨 위면 이전 기사
          onTap: function () { toggleView(); },
          onAuto: function () { setAuto(!state.auto); },
          onExit: closeApp
        });
        if (bridge) {
          state.bridge = bridge;
          state.mode = 'even';
          state.lastDeviceContent = null;
          updateBadges();
          render();
        }
      } catch (err) {
        console.warn('[even] 브리지 연결 중 오류:', err);
      }
    }

    // 3) news.json 읽기: ?feed= 로 다른 URL 지정 가능
    var customFeed = null;
    try { customFeed = new URLSearchParams(location.search).get('feed'); } catch (err) { customFeed = null; }
    await loadFeedFrom(customFeed || NEWS_URL, customFeed ? '사용자 피드' : 'news.json');

    // 4) Even 모드에서는 GitHub Pages의 최신 피드로 백그라운드 갱신
    if (state.mode === 'even') refreshRemoteFeed();

    // 5) 시계·자동 스크롤 타이머
    resetArticleTimer();
    setInterval(tick, TICK_MS);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
