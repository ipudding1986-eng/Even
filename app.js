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
  var FALLBACK_FEED = {"date":"2026-12-30","weekday":"수","label":"12월 30일(수) IT·경제 뉴스 5건","updated":"2026-12-30T08:00:00+09:00","source_briefing":"briefing-2026-12-30.md","items":[{"id":1,"category":"증시","title":"배당락 딛고 코스피 1.93% 반등…오늘 폐장일 하락 출발 전망","summary":"코스피 5,238.44(+1.93%)·코스닥 761.80(+3.27%). 개인 5,248억 순매수. 美 반도체 급락·야간선물 -2.33%.","comment":"내린 주식을 개인이 다시 사며 올랐어요. 오늘은 올해 마지막 거래일, 반도체 약세로 약하게 출발할 듯해요.","source":"연합뉴스·뉴시스·YTN","link":"https://www.yna.co.kr/view/AKR20261229134051008","links":[{"label":"연합뉴스 종합","url":"https://www.yna.co.kr/view/AKR20261229134051008"},{"label":"연합뉴스 속보","url":"https://www.yna.co.kr/view/AKR20261229131900008"},{"label":"뉴시스(오늘의 증시)","url":"https://www.newsis.com/view/NISX20261230_0003928556"},{"label":"파이낸셜뉴스(뉴시스)","url":"https://www.fnnews.com/news/202612291556479343"},{"label":"YTN","url":"https://m.ytn.co.kr/news_view.php?key=202612291542217920&s_mcd=0102"},{"label":"이투데이","url":"https://www.etoday.co.kr/news/view/2666485"},{"label":"BusinessKorea","url":"https://www.businesskorea.co.kr/news/articleView.html?idxno=284896"}]},{"id":2,"category":"글로벌 증시","title":"뉴욕증시 이틀째 하락…나스닥 0.62%↓, 10년물 5.1%","summary":"다우 -0.05%·S&P500 -0.34%·나스닥 -0.62%. 마이크론 -4.54%·SK하이닉스 ADR -3.42%, SOX -1.94%.","comment":"미국 금리가 다시 올라 AI·반도체 주식이 눌렸어요. 31일 새벽 4시 연준 회의록이 다음 변수예요.","source":"연합뉴스·뉴시스·로이터","link":"https://www.yna.co.kr/view/AKR20261230009600072","links":[{"label":"연합뉴스(뉴욕증시)","url":"https://www.yna.co.kr/view/AKR20261230009600072"},{"label":"뉴시스(오늘의 증시)","url":"https://www.newsis.com/view/NISX20261230_0003928556"},{"label":"AP","url":"https://apnews.com/article/wall-street-stocks-dow-nasdaq-a258be904578b15928e8122c9aebd531"},{"label":"CNBC","url":"https://www.cnbc.com/2026/12/28/stock-market-today-live-updates.html"},{"label":"MarketWatch","url":"https://www.marketwatch.com/story/u-s-stocks-fall-amid-higher-yields-light-trading-update-89bdef52"},{"label":"로이터(StreetInsider)","url":"https://www.streetinsider.com/Reuters/Equities+end+lower+as+AI+worries%2C+rising+yields+stir+caution/27520315.html"},{"label":"프리마켓 레터(FOMC 의사록)","url":"https://premarketletter.com/ko/fomc-minutes-december-2026-preview"}]},{"id":3,"category":"IT·보안","title":"구글 '제미나이 4' 코드 해킹 유출…FBI 수사","summary":"성탄절 연휴 테스트 환경에 침입해 제미나이 4 하이드로젠·카본 코드 유출. 알파벳 -1.59%.","comment":"AI 회사 핵심 프로그램이 뚫린 첫 공개 사례예요. 구글은 고객·이용자 데이터 피해는 없다고 했어요.","source":"연합뉴스·이데일리·매일경제","link":"https://www.yna.co.kr/view/AKR20261230006600091","links":[{"label":"연합뉴스","url":"https://www.yna.co.kr/view/AKR20261230006600091"},{"label":"이데일리","url":"https://www.edaily.co.kr/News/Read?mediaCodeNo=257&newsId=01994246645683768"},{"label":"매일경제","url":"https://www.mk.co.kr/news/it/12245656"},{"label":"Investor's Business Daily","url":"https://www.investors.com/news/technology/google-stock-cyberattack-gemini-code-stolen/"},{"label":"Investing.com","url":"https://kr.investing.com/news/stock-market-news/article-93CH-2220417"},{"label":"뉴스핌(AI CEO 청문회)","url":"https://www.newspim.com/news/view/20261230000046"},{"label":"뉴시스(AI CEO 청문회)","url":"https://www.newsis.com/view/NISX20261230_0003928485"}]},{"id":4,"category":"반도체·통상","title":"삼성·SK 中 공장 장비 허가 내일 만료…1/1 美 수출통제법","summary":"시안 낸드·우시 D램·다롄 낸드 미국산 장비 연간 허가 31일 만료. 내년분 갱신은 아직 미공개.","comment":"중국 공장이 두 회사 메모리 생산의 30~40%를 맡아요. 허가가 늦어지면 새 장비·공정 전환이 밀려요.","source":"대한경제·파이낸셜포스트·한국일보","link":"https://www.cnews.co.kr/uhtml/view.jsp?idxno=202612281324261750998","links":[{"label":"대한경제","url":"https://www.cnews.co.kr/uhtml/view.jsp?idxno=202612281324261750998"},{"label":"파이낸셜포스트(인베스팅)","url":"https://kr.investing.com/news/stock-market-news/article-2219999"},{"label":"한국일보","url":"https://www.hankookilbo.com/news/article/A2026122315180004125"},{"label":"이데일리","url":"https://www.edaily.co.kr/News/Read?mediaCodeNo=257&newsId=04273846645683112"}]},{"id":5,"category":"절세·금융","title":"연금저축·IRP 납입 마감 D-1…최대 148만 5,000원","summary":"31일까지 넣어야 올해 세액공제. 연금저축 600만+IRP 300만, 총급여 5,500만 초과는 13.2%·최대 118.8만원.","comment":"계좌에 돈만 넣어도 세금이 줄어요. 증권사마다 입금 마감 시간이 달라 오늘 미리 넣는 게 안전해요.","source":"경향신문·스트레이트뉴스·데일리안","link":"https://www.khan.co.kr/article/202612290600021","links":[{"label":"경향신문","url":"https://www.khan.co.kr/article/202612290600021"},{"label":"스트레이트뉴스","url":"https://www.straightnews.co.kr/news/articleView.html?idxno=318832"},{"label":"데일리안","url":"https://www.dailian.co.kr/news/view/1733113"},{"label":"MBC 뉴스투데이","url":"https://imnews.imbc.com/replay/2026/nw1200/article/10003579_36967.html"},{"label":"동아일보","url":"https://www.donga.com/news/Economy/article/all/20261214/135198560/1"}]}]};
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
