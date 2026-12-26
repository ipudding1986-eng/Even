/*
 * even-bridge.js — Even Realities G2 / Even Hub SDK 어댑터
 *
 * - 일반 브라우저 / file:// : 아무것도 하지 않고 null 반환 → app.js가 프리뷰 모드로 동작.
 * - Even Hub 앱 WebView (또는 evenhub-simulator) : flutter_inappwebview 브리지가 있으면
 *   vendored SDK(vendor/even_hub_sdk/index.js, @evenrealities/even_hub_sdk 0.0.16)를
 *   동적 import 해서 안경 화면(576×288 텍스트 컨테이너 1개 + 컨텍스트 메뉴)을 만든다.
 *
 * 사용한 SDK API (0.0.16 기준, hub.evenrealities.com/docs 및 npm dist/index.d.ts 확인):
 *   waitForEvenAppBridge(), TextContainerProperty, CreateStartUpPageContainer,
 *   MenuContainerProperty, MenuItemProperty, TextContainerUpgrade, OsEventTypeList,
 *   StartUpPageCreateResult, bridge.createStartUpPageContainer(), bridge.textContainerUpgrade(),
 *   bridge.onEvenHubEvent(), bridge.shutDownPageContainer(1)
 *
 * 안경 입력 매핑 (text-heavy 공식 템플릿 관례를 따름):
 *   - 스와이프 업 / 스크롤 상단 경계(SCROLL_TOP_EVENT, textEvent)  → onPrev (이전 줄, 맨 위면 이전 뉴스)
 *   - 스와이프 다운 / 스크롤 하단 경계(SCROLL_BOTTOM_EVENT, textEvent) → onNext (다음 줄, 맨 끝이면 다음 뉴스)
 *   - 탭(CLICK_EVENT, sysEvent; 값 0은 생략될 수 있어 envelope 존재를 먼저 확인) → 리더 ↔ 요약 카드 전환
 *   - 더블 탭(DOUBLE_CLICK_EVENT) → 종료 확인 다이얼로그(shutDownPageContainer(1))
 *   - 롱 프레스 릴리스(LONG_PRESS_RELEASE_EVENT, SDK 0.0.14+) → 자동 스크롤 ON/OFF 토글
 *   - 컨텍스트 메뉴(탭 후 롱 프레스): 다음 뉴스 / 이전 뉴스 / 리더·요약 / 자동 스크롤 / 종료
 */
(function (global) {
  'use strict';

  var CONTAINER_ID = 1;
  var CONTAINER_NAME = 'main';

  // itemName은 UTF-8 32바이트 이하, itemID는 0이 아닌 고유 정수.
  var MENU_ITEMS = [
    { itemID: 1, itemName: '다음 뉴스' },  // 13 bytes
    { itemID: 2, itemName: '이전 뉴스' },  // 13 bytes
    { itemID: 3, itemName: '리더/요약' },  // 15 bytes
    { itemID: 4, itemName: '자동 스크롤' }, // 16 bytes
    { itemID: 5, itemName: '종료' }        // 6 bytes
  ];

  function queryParam(name) {
    try {
      return new URLSearchParams(global.location.search).get(name);
    } catch (err) {
      return null;
    }
  }

  function isEvenWebView() {
    var forced = queryParam('mode');
    if (forced === 'preview') return false;
    if (forced === 'even') return true;
    return typeof global.flutter_inappwebview !== 'undefined';
  }

  function withTimeout(promise, ms, fallback) {
    return new Promise(function (resolve) {
      var settled = false;
      var timer = setTimeout(function () {
        if (!settled) { settled = true; resolve(fallback); }
      }, ms);
      Promise.resolve(promise).then(function (value) {
        if (!settled) { settled = true; clearTimeout(timer); resolve(value); }
      }, function (err) {
        if (!settled) { settled = true; clearTimeout(timer); resolve(fallback); }
      });
    });
  }

  /**
   * @param {Object} handlers
   *   initialContent  {string}  첫 화면 텍스트
   *   onNext() / onPrev() / onTap() / onAuto() / onExit()
   * @returns {Promise<null | {sdk, bridge, render(content), exit(), dispose()}>}
   */
  async function connect(handlers) {
    handlers = handlers || {};
    if (!isEvenWebView()) return null;

    var sdk;
    try {
      sdk = await import('./vendor/even_hub_sdk/index.js');
    } catch (err) {
      console.warn('[even] EVEN SDK 모듈을 불러오지 못했습니다:', err);
      return null;
    }

    var bridge = null;
    try {
      bridge = await withTimeout(sdk.waitForEvenAppBridge(), 5000, null);
    } catch (err) {
      console.warn('[even] waitForEvenAppBridge 실패:', err);
      return null;
    }
    if (!bridge) {
      console.warn('[even] Even App 브리지가 응답하지 않아 프리뷰 모드로 동작합니다.');
      return null;
    }

    try {
      var mainText = new sdk.TextContainerProperty({
        xPosition: 0,
        yPosition: 0,
        width: 576,
        height: 288,
        borderWidth: 1,
        borderColor: 8,
        borderRadius: 0,
        paddingLength: 8,
        containerID: CONTAINER_ID,
        containerName: CONTAINER_NAME,
        isEventCapture: 1,
        textColor: 4,
        content: handlers.initialContent || '뉴스 대시보드'
      });

      var menuItems = MENU_ITEMS.map(function (item) {
        return new sdk.MenuItemProperty({ itemName: item.itemName, itemID: item.itemID });
      });

      var created = await bridge.createStartUpPageContainer(
        new sdk.CreateStartUpPageContainer({
          containerTotalNum: 1,
          textObject: [mainText],
          menuObject: new sdk.MenuContainerProperty({ menuItems: menuItems })
        })
      );

      if (created !== sdk.StartUpPageCreateResult.success) {
        console.warn('[even] createStartUpPageContainer 실패 코드:', created, '(1=invalid, 2=oversize, 3=outOfMemory)');
        return null;
      }

      var disposed = false;
      var unsubscribe = function () {};

      function routeMenu(itemID) {
        switch (itemID) {
          case 1: if (handlers.onNext) handlers.onNext(); break;
          case 2: if (handlers.onPrev) handlers.onPrev(); break;
          case 3: if (handlers.onTap) handlers.onTap(); break;
          case 4: if (handlers.onAuto) handlers.onAuto(); break;
          case 5: if (handlers.onExit) handlers.onExit(); break;
          default: break;
        }
      }

      unsubscribe = bridge.onEvenHubEvent(function (event) {
        if (disposed || !event) return;

        // 컨텍스트 메뉴 선택은 isEventCapture와 무관하게 별도 필드로 온다.
        if (event.menuItemClickEvent) {
          routeMenu(event.menuItemClickEvent.itemID);
          return;
        }

        // 프로토콜이 0(CLICK_EVENT)을 생략할 수 있으므로 envelope 존재를 먼저 확인한 뒤 기본값 처리.
        var sysType = event.sysEvent ? (event.sysEvent.eventType === undefined ? sdk.OsEventTypeList.CLICK_EVENT : event.sysEvent.eventType) : null;
        var textType = event.textEvent ? (event.textEvent.eventType === undefined ? sdk.OsEventTypeList.CLICK_EVENT : event.textEvent.eventType) : null;

        if (sysType === sdk.OsEventTypeList.DOUBLE_CLICK_EVENT || textType === sdk.OsEventTypeList.DOUBLE_CLICK_EVENT) {
          if (handlers.onExit) handlers.onExit();
          return;
        }
        if (textType === sdk.OsEventTypeList.SCROLL_TOP_EVENT) {
          if (handlers.onPrev) handlers.onPrev();
          return;
        }
        if (textType === sdk.OsEventTypeList.SCROLL_BOTTOM_EVENT) {
          if (handlers.onNext) handlers.onNext();
          return;
        }
        if (sysType === sdk.OsEventTypeList.LONG_PRESS_RELEASE_EVENT) {
          if (handlers.onAuto) handlers.onAuto();
          return;
        }
        if (sysType === sdk.OsEventTypeList.CLICK_EVENT || textType === sdk.OsEventTypeList.CLICK_EVENT) {
          if (handlers.onTap) handlers.onTap();
          return;
        }
        if (sysType === sdk.OsEventTypeList.SYSTEM_EXIT_EVENT || sysType === sdk.OsEventTypeList.ABNORMAL_EXIT_EVENT) {
          disposed = true;
          try { unsubscribe(); } catch (err) { /* noop */ }
        }
      });

      return {
        mode: 'even',
        sdk: sdk,
        bridge: bridge,
        /** 텍스트 컨테이너를 전체 리드로우 없이 갱신(최대 2,000자) */
        render: function (content) {
          return bridge.textContainerUpgrade(
            new sdk.TextContainerUpgrade({
              containerID: CONTAINER_ID,
              containerName: CONTAINER_NAME,
              content: content
            })
          );
        },
        /** 루트 페이지 종료는 시스템 확인 다이얼로그(exitMode=1) 사용 */
        exit: function () {
          return bridge.shutDownPageContainer(1);
        },
        dismiss: function () {
          return bridge.shutDownPageContainer(0);
        },
        deviceInfo: function () {
          return bridge.getDeviceInfo ? bridge.getDeviceInfo().catch(function () { return null; }) : Promise.resolve(null);
        },
        dispose: function () {
          disposed = true;
          try { unsubscribe(); } catch (err) { /* noop */ }
        }
      };
    } catch (err) {
      console.warn('[even] 안경 화면 초기화 실패:', err);
      return null;
    }
  }

  global.EvenBridge = {
    isEvenWebView: isEvenWebView,
    connect: connect
  };
})(window);
