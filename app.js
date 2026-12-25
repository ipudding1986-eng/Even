/*
 * app.js — Even G2 뉴스 대시보드 (브라우저 프리뷰 + Even Hub WebView 공용)
 *
 * - 브라우저: 576×288 모노 그린 "안경 화면"을 DOM으로 흉내 내고, 키보드·휠·버튼으로 조작한다.
 * - Even Hub WebView: even-bridge.js가 만든 SDK 브리지로 같은 텍스트를 안경에
 *   textContainerUpgrade()로 보내고, 안경 터치패드/컨텍스트 메뉴 이벤트를 받는다.
 * - 데이터: news.json을 fetch → 실패(file:// 등)하면 내장 FALLBACK_FEED 사용.
 *   Even 모드에서는 GitHub Pages의 news.json을 백그라운드로 다시 읽어 최신 아침 브리핑을 반영한다.
 */
(function () {
  'use strict';

  var AUTO_INTERVAL_MS = 10000;      // 자동 넘김 간격 (기본 OFF)
  var MAX_COLS = 26;                 // 576px 컨테이너(padding 8)에서 한국어 약 26자가 한 줄
  var MAX_TITLE_LINES = 2;
  var MAX_SUMMARY_LINES = 3;
  var MAX_COMMENT_LINES = 3;
  var NEWS_URL = './news.json';
  var REMOTE_FEED_URL = 'https://ipudding1986-eng.github.io/Even/news.json';
  var WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

  /* FALLBACK_FEED_START */
  var FALLBACK_FEED = {"date":"2026-12-26","weekday":"토","label":"12월 26일(토) IT·경제 뉴스 5건","updated":"2026-12-26T08:00:00+09:00","source_briefing":"briefing-2026-12-26.md","items":[{"id":1,"category":"보안·IT","title":"관세청 세관신고 웹 뚫려…86만 명 정보 유출","summary":"AI 추정 해킹에 86만 명 유출…이름·생년월일·여권번호 앞 3자리 등 5년치. 네이버클라우드 공공 서비스도 침해.","comment":"AI 해킹이 공공 대민 포털까지…네이버클라우드도 침해. 연휴 보안 비상.","source":"관세청·연합뉴스·ZDNet","link":"https://www.yna.co.kr/view/AKR20261225038052002","links":[{"label":"연합뉴스 종합","url":"https://www.yna.co.kr/view/AKR20261225038052002"},{"label":"연합뉴스 1차","url":"https://www.yna.co.kr/view/AKR20261225038051002"},{"label":"ZDNet","url":"https://zdnet.co.kr/view/?no=20261225215652"},{"label":"KBS","url":"https://news.kbs.co.kr/news/mobile/view/view.do?ncd=8748563"},{"label":"동아일보","url":"https://www.donga.com/news/Economy/article/all/20261226/135268343/2"},{"label":"전자신문(네이버클라우드)","url":"https://www.etnews.com/20261226000001"}]},{"id":2,"category":"통상·반도체","title":"中 \"단호히 반격\"…칩법 두고 미중 재충돌","summary":"트럼프 서명 예고 하루 만에 中 상무부·외교부 경고. 서명은 아직, 닛케이 0.61% 하락.","comment":"관세 휴전과 기술 통제는 별개…희토류·로봇 보복 카드 주시.","source":"연합뉴스·BBC·한국경제","link":"https://www.yna.co.kr/view/AKR20261225049352089","links":[{"label":"연합뉴스 종합2보","url":"https://www.yna.co.kr/view/AKR20261225049352089"},{"label":"BBC","url":"https://www.bbc.com/news/articles/c9x22ny8pjpno"},{"label":"한국경제","url":"https://www.hankyung.com/article/2026122524241"},{"label":"동아일보","url":"https://www.donga.com/news/Inter/article/all/20261226/135268479/2"},{"label":"닛케이","url":"https://www.nikkei.com/article/DGXZQOFL255340V21C26A2000000/"}]},{"id":3,"category":"경제·고용","title":"성장 3.8%인데 고용창출은 8년래 최저","summary":"성장률 1%p당 취업자 3.2만 명. 반도체 취업유발계수 2.4명, 전산업은 8.2명.","comment":"반도체만 뜨거운 K자형 성장…정부도 고용 확산 '시차' 인정.","source":"매일경제·노컷뉴스·YTN","link":"https://www.mk.co.kr/news/economy/12243035","links":[{"label":"매일경제","url":"https://www.mk.co.kr/news/economy/12243035"},{"label":"노컷뉴스","url":"https://www.nocutnews.co.kr/news/6627069"},{"label":"YTN","url":"https://www.ytn.co.kr/_ln/0102_202612260549313868"},{"label":"중앙SUNDAY","url":"https://www.joongang.co.kr/article/25490874"}]},{"id":4,"category":"증시","title":"코스피 외국인 비중 8개월 만에 최저","summary":"23일 37.27%, 삼성전자 17년 만에 최저. 외국인 13거래일 연속 팔자에 산타 랠리 실종.","comment":"반도체 재평가가 본질…28일 배당 매수 마감·29일 배당락 변동성.","source":"연합뉴스·한국거래소·동아일보","link":"https://www.yna.co.kr/view/AKR20261225019100008","links":[{"label":"연합뉴스","url":"https://www.yna.co.kr/view/AKR20261225019100008"},{"label":"동아일보","url":"https://www.donga.com/news/Economy/article/all/20261225/135268424/2"},{"label":"파이낸셜뉴스(연합)","url":"https://www.fnnews.com/news/202612260705413974"}]},{"id":5,"category":"에너지·물가","title":"석유 최고가격 2주 동결…내년 단계적 해제","summary":"휘발유 1,724원·경유 1,713원 유지. 국제유가 안정에 최고가격제 정상화 검토.","comment":"정부 관측으론 11월 물가 0.5%p 낮춰…해제 땐 경유·등유가 변수.","source":"산업통상부·뉴시스·KBS","link":"https://www.newsis.com/view/NISX20261224_0003923061","links":[{"label":"뉴시스","url":"https://www.newsis.com/view/NISX20261224_0003923061"},{"label":"연합뉴스TV","url":"https://www.yna.co.kr/view/MYH20261225001900038"},{"label":"뉴스웨이","url":"https://www.newsway.co.kr/news/view?ud=2026122517463330432"},{"label":"KBS","url":"https://news.kbs.co.kr/news/pc/view/view.do?ncd=8748109"}]}]};
  /* FALLBACK_FEED_END */

  var state = {
    items: [],
    index: 0,
    detail: false,
    auto: false,
    autoRemainingMs: AUTO_INTERVAL_MS,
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

  function headerText() {
    var d = state.now;
    var datePart = pad2(d.getMonth() + 1) + '/' + pad2(d.getDate()) + '(' + WEEKDAYS[d.getDay()] + ')';
    var timePart = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    var total = state.items.length || 0;
    var auto = state.auto ? ' ▶자동' : '';
    return datePart + ' ' + timePart + '   ' + (state.index + 1) + '/' + total + auto;
  }

  function buildLines() {
    var lines = [];
    var item = state.items[state.index];
    lines.push({ cls: 'header', text: headerText() });
    if (!item) {
      lines.push({ cls: 'body', text: '뉴스를 불러오는 중…' });
      return lines;
    }

    if (!state.detail) {
      lines.push({ cls: 'category', text: '[' + item.category + ']' });
      var titleLines = truncateLines(wrapText(item.title, MAX_COLS), MAX_TITLE_LINES, MAX_COLS);
      titleLines.forEach(function (l) { lines.push({ cls: 'title', text: l }); });
      lines.push({ cls: 'gap', text: '' });
      var summaryLines = truncateLines(wrapText(item.summary, MAX_COLS), MAX_SUMMARY_LINES, MAX_COLS);
      summaryLines.forEach(function (l) { lines.push({ cls: 'body', text: l }); });
      lines.push({ cls: 'gap', text: '' });
      lines.push({ cls: 'hint', text: '탭:상세 · 스와이프:다음' });
    } else {
      lines.push({ cls: 'category', text: '[' + item.category + ']' });
      lines.push({ cls: 'title', text: ellipsize(item.title, MAX_COLS) });
      lines.push({ cls: 'section', text: '논평' });
      var commentLines = truncateLines(wrapText(item.comment, MAX_COLS), MAX_COMMENT_LINES, MAX_COLS);
      commentLines.forEach(function (l) { lines.push({ cls: 'body', text: l }); });
      lines.push({ cls: 'source', text: ellipsize('출처: ' + item.source, MAX_COLS) });
      lines.push({ cls: 'link', text: ellipsize(linkLabel(item.link), MAX_COLS) });
      lines.push({ cls: 'hint', text: '탭:요약 · 스와이프:다음' });
    }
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
    if (els.autoIndicator) els.autoIndicator.textContent = state.auto ? 'ON ' + Math.ceil(state.autoRemainingMs / 1000) + '초' : 'OFF';

    if (els.btnDetail) els.btnDetail.firstChild.nodeValue = state.detail ? '요약 보기 ' : '상세 보기 ';
    if (els.btnDetail) els.btnDetail.setAttribute('aria-pressed', state.detail ? 'true' : 'false');
    if (els.btnDetail) els.btnDetail.classList.toggle('is-on', state.detail);

    if (els.btnAuto) els.btnAuto.firstChild.nodeValue = state.auto ? '자동 넘김 ON ' : '자동 넘김 OFF ';
    if (els.btnAuto) els.btnAuto.setAttribute('aria-pressed', state.auto ? 'true' : 'false');
    if (els.btnAuto) els.btnAuto.classList.toggle('is-on', state.auto);

    var item = state.items[state.index];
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
        state.index = i;
        if (state.auto) resetAutoTimer();
        render();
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

  function go(delta) {
    var n = state.items.length;
    if (!n) return;
    state.index = (state.index + delta + n) % n;
    if (state.auto) resetAutoTimer();
    render();
  }

  function toggleDetail() {
    state.detail = !state.detail;
    render();
  }

  function resetAutoTimer() {
    state.autoRemainingMs = AUTO_INTERVAL_MS;
    state.autoLastTick = Date.now();
  }

  function setAuto(on) {
    state.auto = !!on;
    resetAutoTimer();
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
    state.feedLabel = feed.label || ((feed.date || '') + ' IT·경제 뉴스 ' + feed.items.length + '건');
    state.sourceLabel = label;
    if (state.index >= state.items.length) state.index = 0;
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
    if (key === 'ArrowLeft' || key === 'ArrowUp') {
      e.preventDefault(); go(-1);
    } else if (key === 'ArrowRight' || key === 'ArrowDown') {
      e.preventDefault(); go(1);
    } else if (key === ' ' || key === 'Spacebar') {
      e.preventDefault(); go(1);
    } else if (key === 'Enter') {
      e.preventDefault(); toggleDetail();
    } else if (key === 'a' || key === 'A') {
      e.preventDefault(); setAuto(!state.auto);
    }
  }

  var lastWheelAt = 0;

  function onWheel(e) {
    var now = Date.now();
    if (now - lastWheelAt < 420) { e.preventDefault(); return; }
    if (Math.abs(e.deltaY) < 4 && Math.abs(e.deltaX) < 4) return;
    e.preventDefault();
    lastWheelAt = now;
    var delta = (e.deltaY !== 0 ? e.deltaY : e.deltaX) > 0 ? 1 : -1;
    go(delta);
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
    if (dt > 700) return;
    if (Math.abs(dy) > 40 && Math.abs(dy) > Math.abs(dx)) {
      // 공식 text-heavy 템플릿 관례: 위로 쓸기(SCROLL_TOP) → 이전, 아래로 쓸기(SCROLL_BOTTOM) → 다음
      go(dy < 0 ? -1 : 1);
    } else if (Math.abs(dy) < 12 && Math.abs(dx) < 12) {
      toggleDetail();
    }
  }

  function bindEvents() {
    window.addEventListener('keydown', onKeyDown);

    if (els.lensViewport) {
      els.lensViewport.addEventListener('wheel', onWheel, { passive: false });
      els.lensViewport.addEventListener('touchstart', onTouchStart, { passive: true });
      els.lensViewport.addEventListener('touchend', onTouchEnd, { passive: true });
    }
    if (els.btnPrev) els.btnPrev.addEventListener('click', function () { go(-1); });
    if (els.btnNext) els.btnNext.addEventListener('click', function () { go(1); });
    if (els.btnDetail) els.btnDetail.addEventListener('click', toggleDetail);
    if (els.btnAuto) els.btnAuto.addEventListener('click', function () { setAuto(!state.auto); });
    if (els.linkOpen) {
      els.linkOpen.addEventListener('click', function (e) {
        var item = state.items[state.index];
        if (!item || !item.link) e.preventDefault();
      });
    }
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) resetAutoTimerSoft();
    });
    window.addEventListener('resize', fitLens);
  }

  function resetAutoTimerSoft() {
    state.autoLastTick = Date.now();
  }

  function fitLens() {
    if (!els.lens || !els.lensViewport) return;
    var avail = els.lensViewport.clientWidth;
    var scale = Math.min(1, Math.max(0.45, (avail - 12) / 576));
    els.lens.style.transform = 'scale(' + scale + ')';
    els.lensViewport.style.height = Math.round(288 * scale) + 'px';
  }

  // ---------------------------------------------------------------- clock & auto scroll

  function tick() {
    var now = new Date();
    state.now = now;
    if (state.auto) {
      var elapsed = now.getTime() - state.autoLastTick;
      state.autoLastTick = now.getTime();
      state.autoRemainingMs -= elapsed;
      if (state.autoRemainingMs <= 0) {
        state.autoRemainingMs = AUTO_INTERVAL_MS;
        go(1);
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
          onNext: function () { go(1); },
          onPrev: function () { go(-1); },
          onTap: function () { toggleDetail(); },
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

    // 5) 시계·자동 넘김 타이머
    resetAutoTimer();
    state.autoLastTick = Date.now();
    setInterval(tick, 500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
