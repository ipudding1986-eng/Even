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
  var REMOTE_FEED_URL = 'https://ipudding1986-eng.github.io/even-g2-news-dashboard/news.json';
  var WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

  /* FALLBACK_FEED_START */
  var FALLBACK_FEED = {"date":"2026-12-24","weekday":"목","label":"12월 24일(목) IT·경제 뉴스 5건","updated":"2026-12-24T08:00:00+09:00","source_briefing":"briefing-2026-12-24.md","items":[{"id":1,"category":"통상·반도체","title":"트럼프 '칩법 거부권' 시사…美·中 휴전 6개월 연장","summary":"트럼프, 칩법에 '대규모 무역전쟁' 경고…거부권 시사. 미·중 휴전 6개월 연장, 뉴욕증시 반등(SOX +1.75%). 중국은 희토류 제한 검토.","comment":"'포켓 거부권'으로 시간 벌기 모양새. 휴전은 안도지만 칩법·희토류는 남은 뇌관.","source":"연합뉴스·CNBC·뉴스1","link":"https://www.yna.co.kr/view/AKR20261223171400009","links":[{"label":"연합뉴스(WSJ 인용)","url":"https://www.yna.co.kr/view/AKR20261223171400009"},{"label":"뉴스1 종합","url":"https://www.news1.kr/world/usa-canada/6397309"},{"label":"CNBC(무역휴전 연장)","url":"https://www.cnbc.com/2026/12/23/trump-china-trade-truce-extension-bessent-greer.html"}]},{"id":2,"category":"거시·물가","title":"美 11월 PCE 3.8% '3년 최고'…GDP 4.3%","summary":"근원 PCE 3.4%로 3년 만에 최고. 3분기 GDP 4.3% 확정. 1월 FOMC 금리 인상 확률 85%.","comment":"'성장은 뜨겁고 물가는 끈적'…신규주택 판매 -11.1% 등 반대 신호도.","source":"뉴스핌·이데일리·CNBC","link":"https://www.newspim.com/news/view/20261223001389","links":[{"label":"뉴스핌(PCE·GDP)","url":"https://www.newspim.com/news/view/20261223001389"},{"label":"이데일리 종합","url":"https://www.edaily.co.kr/News/Read?newsId=06369766645681472"},{"label":"CNBC(PCE)","url":"https://www.cnbc.com/2026/12/23/pce-inflation-november.html"}]},{"id":3,"category":"공공기관","title":"2차 지방이전 확정…174곳 3.5만 명","summary":"한은·예보·서금원은 세종, 산은·금감원은 서울. 174곳 3.5만 명 이전, 내년 하반기 착수…한은은 협의.","comment":"'금융 기능 서울, 정책 세종'…한은 이전은 협의 개시, 건설주 급등.","source":"정책브리핑·연합뉴스","link":"https://www.yna.co.kr/view/AKR20261223061451003","links":[{"label":"정책브리핑","url":"https://www.korea.kr/briefing/policyBriefingView.do?newsId=156795115"},{"label":"연합뉴스 종합","url":"https://www.yna.co.kr/view/AKR20261223061451003"}]},{"id":4,"category":"금융안정","title":"한은 금융안정보고서…'대체로 안정' 속 균열","summary":"가계대출 재확대(11월 +5.8조), 외국인 1,722억 달러 순유출. AI 사이버 위협도 새 위험으로.","comment":"대기업 이자보상 18.3배 vs 중소기업 -0.1배…K자형 양극화.","source":"한국은행·연합뉴스","link":"https://www.yna.co.kr/view/AKR20261223047500002","links":[{"label":"한국은행 보도자료","url":"https://www.bok.or.kr/portal/bbs/P0000559/view.do?menuNo=200690&nttId=11068125"},{"label":"연합뉴스","url":"https://www.yna.co.kr/view/AKR20261223047500002"}]},{"id":5,"category":"소비심리","title":"12월 소비자심리 102.0…8개월 만에 최저","summary":"3개월 연속 하락. 주택가격전망 -12p, 취업전망 80. 기대인플레이션 2.7%.","comment":"증시·반도체 불안이 경기·고용 전망으로 번져…속도 조절 vs 추가 인상.","source":"한국은행·연합뉴스","link":"https://www.yna.co.kr/view/AKR20261223156900002","links":[{"label":"연합뉴스","url":"https://www.yna.co.kr/view/AKR20261223156900002"},{"label":"매일경제","url":"https://www.mk.co.kr/news/economy/12241839"}]}]};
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
