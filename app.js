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
  var FALLBACK_FEED = {"date":"2026-12-29","weekday":"화","label":"12월 29일(화) IT·경제 뉴스 5건","updated":"2026-12-29T08:00:00+09:00","source_briefing":"briefing-2026-12-29.md","items":[{"id":1,"category":"국제·경제","title":"美, 한밤 쿠바 전격 공습…쿠바 단교·유엔 안보리 긴급회의","summary":"美, 28일 새벽 쿠바 아바나 군사시설 공습. 쿠바 단교·유엔 안보리 회의 소집. F-35·정밀폭탄 32발, 쿠바는 \"제한적 타격\".","comment":"크루즈·항공주 약세, 달러 강세…확전 땐 유가·금리 자극. 29일 안보리 긴급회의가 첫 분수령.","source":"연합뉴스·AP·BBC","link":"https://www.yna.co.kr/view/AKR20261228127253009","links":[{"label":"연합뉴스 종합","url":"https://www.yna.co.kr/view/AKR20261228127253009"},{"label":"연합뉴스(안보리 긴급회의)","url":"https://www.yna.co.kr/view/AKR20261229004251072"},{"label":"연합뉴스(돈로주의)","url":"https://www.yna.co.kr/view/AKR20261229006800071"},{"label":"BBC 코리아","url":"https://www.bbc.com/korean/articles/crz99e2ywv0do"},{"label":"동아일보","url":"https://www.donga.com/news/Inter/article/all/20261228/135279613/1"},{"label":"한국일보","url":"https://www.hankookilbo.com/news/article/A2026122816410002432"},{"label":"AP","url":"https://apnews.com/article/cuba-us-attack-31f06da8fbbb543007301cf1b18bf8d1"}]},{"id":2,"category":"증시","title":"美 칩 규제·양도세 매물에 코스피 2.05% 급락…5,139.09","summary":"삼성전자 -2.72%·SK하이닉스 -3.74%. 개인 2조1,700억 순매도, 외국인·기관은 순매수. 코스닥 737.70(+0.06%).","comment":"오늘은 배당락일(이론상 45~60p)…기관 차익청산·외국인 복귀 주시. 1/8 삼성전자 실적이 변수.","source":"연합뉴스·전자신문·한국경제TV","link":"https://www.yna.co.kr/view/AKR20261228119651008","links":[{"label":"연합뉴스 종합","url":"https://www.yna.co.kr/view/AKR20261228119651008"},{"label":"연합뉴스 속보","url":"https://www.yna.co.kr/view/AKR20261228119600008"},{"label":"전자신문","url":"https://www.etnews.com/20261228000368"},{"label":"뉴시스","url":"https://www.newsis.com/view/NISX20261228_0003926208"},{"label":"한국경제TV","url":"https://www.wowtv.co.kr/NewsCenter/News/Read?articleId=A202612280172"},{"label":"머니투데이","url":"https://www.mt.co.kr/stock/2026/12/28/2026122816323277529"}]},{"id":3,"category":"글로벌 증시·반도체","title":"뉴욕증시 하락…SOX 0.84% 반등, CXMT 명단 제외에 메모리주↓","summary":"다우 -0.11%·나스닥 -0.38%. 필라델피아 반도체지수 +0.84%, 마이크론 -1.81%·SK하이닉스 ADR -2.37%.","comment":"美 국방부, CXMT '중국 군사기업' 명단서 제외…희토류 보복 우려엔 희토류주 급등. 달러 강세·10년물 5.03%.","source":"연합뉴스·파이낸셜뉴스·SBS Biz","link":"https://www.yna.co.kr/view/AKR20261229010351072","links":[{"label":"연합뉴스(뉴욕증시)","url":"https://www.yna.co.kr/view/AKR20261229010351072"},{"label":"연합뉴스(CXMT)","url":"https://www.yna.co.kr/view/AKR20261229010200009"},{"label":"파이낸셜뉴스","url":"https://www.fnnews.com/news/202612290620419176"},{"label":"서울신문","url":"https://www.seoul.co.kr/news/economy/securities/2026/12/29/20261229500007"},{"label":"SBS Biz","url":"https://biz.sbs.co.kr/article/20000355452"},{"label":"CNA(로이터)","url":"https://www.channelnewsasia.com/world/united-states-cxmt-pentagon-list-6739981"}]},{"id":4,"category":"IT·플랫폼","title":"카카오 AI 에이전트 '하츠', 오늘 비공개 베타 시작","summary":"카톡 화면 두 손가락으로 불러 메시지 전송·일정·선물·송금. 카카오 자체 '카나나-o' 기반.","comment":"네이버 '버드' 이어 토종 AI 에이전트 맞대결…월 4,968만 카톡 이용자가 무기. 대화 활용 신뢰가 관건.","source":"디지털타임스·뉴시스·이데일리","link":"https://www.dt.co.kr/article/12102762","links":[{"label":"디지털타임스","url":"https://www.dt.co.kr/article/12102762"},{"label":"뉴시스","url":"https://www.newsis.com/view/NISX20261222_0003918614"},{"label":"이데일리","url":"https://www.edaily.co.kr/News/Read?newsId=04831446645681800"},{"label":"뉴스핌","url":"https://www.newspim.com/news/view/20261228000475"},{"label":"카카오 하츠 공식","url":"https://hearts.kakao.com/"}]},{"id":5,"category":"금융·정책","title":"보험사 해약환급금준비금 39조원 축소…'배당 숨통'","summary":"금융위, 음의 부채·변액보험 적립 제외. 해준금 67.6조→28.8조, 기본자본비율 약 10%p↑. 올해 결산부터.","comment":"3년간 배당 못 한 한화생명·현대해상 등 숨통…법인세 6년 분산·수수료 직접규제 병행. 배당 재개는 회사별.","source":"금융위원회·연합뉴스·머니투데이","link":"https://www.yna.co.kr/view/AKR20261228091900002","links":[{"label":"연합뉴스","url":"https://www.yna.co.kr/view/AKR20261228091900002"},{"label":"머니투데이","url":"https://www.mt.co.kr/finance/2026/12/28/2026122814444750654"},{"label":"매일경제","url":"https://www.mk.co.kr/news/economy/12244445"},{"label":"이데일리","url":"https://edaily.kr/News/Read?mediaCodeNo=257&newsId=03765446645683112"},{"label":"이코노미스트","url":"https://economist.co.kr/article/view/ecn202612280014"},{"label":"파이낸셜뉴스(뉴시스)","url":"https://www.fnnews.com/news/202612281401325481"}]}]};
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
