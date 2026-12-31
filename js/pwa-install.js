(function () {
  "use strict";

  const inDisplayMode = (mode) =>
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: " + mode + ")").matches;
  const isStandalone = () =>
    inDisplayMode("standalone") ||
    inDisplayMode("window-controls-overlay") ||
    window.navigator.standalone === true;
  const isAndroidBrowser = () => /android/i.test(navigator.userAgent || "");
  const isNativeAndroidApp = () =>
    (navigator.userAgent || "").indexOf("DoldolAndroidApp/") !== -1;

  function addStyles() {
    if (document.getElementById("doriPwaInstallStyles")) return;

    const style = document.createElement("style");
    style.id = "doriPwaInstallStyles";
    style.textContent = [
      ".dori-install-actions{position:fixed;z-index:10019;right:max(14px,env(safe-area-inset-right,0px));bottom:max(14px,env(safe-area-inset-bottom,0px));display:inline-flex;align-items:center;gap:7px;flex-wrap:wrap;max-width:calc(100vw - 28px);padding:7px;border:1px solid rgba(229,200,121,.2);border-radius:14px;background:rgba(5,14,29,.94);box-shadow:0 10px 34px rgba(0,0,0,.32);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}",
      ".dori-install-actions[hidden],.dori-install-actions [hidden]{display:none!important}",
      ".dori-install-action{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:38px;padding:8px 12px;border:1px solid rgba(229,200,121,.38);border-radius:10px;background:linear-gradient(145deg,rgba(229,200,121,.16),rgba(125,96,42,.12));color:#f1dda2;font:400 12px sans-serif;text-decoration:none;cursor:pointer;white-space:nowrap;transition:background .2s,border-color .2s,transform .2s}",
      ".dori-install-action:hover{border-color:rgba(242,217,155,.72);background:rgba(125,96,42,.25);transform:translateY(-1px)}",
      ".dori-install-action:focus-visible,#doriPwaInstallClose:focus-visible{outline:2px solid #f1dda2;outline-offset:3px}",
      ".dori-install-action[aria-disabled=\"true\"]{opacity:.65;cursor:progress;transform:none}",
      ".dori-install-widget{border-color:rgba(137,177,226,.34);background:linear-gradient(145deg,rgba(75,123,183,.17),rgba(23,55,91,.12));color:#d6e7ff}",
      ".dori-install-status{flex-basis:100%;margin:0;padding:2px 6px 3px;color:#c8d8ea;font:400 11px/1.55 sans-serif}",
      ".dori-install-status:focus{outline:2px solid rgba(229,200,121,.7);outline-offset:2px;border-radius:4px}",
      "#doriPwaInstallGuide{position:fixed;z-index:10020;inset:0;display:none;align-items:center;justify-content:center;padding:20px;background:rgba(1,5,17,.76);backdrop-filter:blur(9px)}",
      "#doriPwaInstallGuide[aria-hidden=\"false\"]{display:flex}",
      "#doriPwaInstallGuide .dori-pwa-panel{width:min(100%,390px);padding:24px;border:1px solid rgba(229,200,121,.28);border-radius:20px;background:linear-gradient(145deg,#10213a,#071020 78%);box-shadow:0 24px 80px rgba(0,0,0,.48);color:#edf3ff}",
      "#doriPwaInstallGuide h2{margin:0 0 10px;color:#f0d99b;font-size:19px;font-weight:400}",
      "#doriPwaInstallGuide p{margin:0;color:#b9c7da;font-size:13px;line-height:1.75}",
      "#doriPwaInstallGuide .dori-pwa-guide-close{display:flex;justify-content:flex-end;margin-top:20px}",
      "#doriPwaInstallClose{min-height:38px;padding:8px 16px;border:1px solid rgba(229,200,121,.35);border-radius:10px;background:rgba(229,200,121,.12);color:#f0dfa9;font:inherit;cursor:pointer}",
      "@media(max-width:600px){.dori-install-action{min-height:36px;padding:8px 10px;font-size:11px}}",
      "@media(prefers-reduced-motion:reduce){.dori-install-action{transition:none}}"
    ].join("\n");
    document.head.appendChild(style);
  }

  function getManualInstallGuide() {
    const ua = navigator.userAgent || "";
    const isAppleMobile = /iphone|ipad|ipod/i.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isAndroid = /android/i.test(ua);
    const isFirefox = /firefox|fxios/i.test(ua);

    if (isAppleMobile) {
      return "iPhone 또는 iPad의 Safari에서 공유 버튼을 누른 다음 ‘홈 화면에 추가’를 선택해 주세요. 이 방식은 Apple이 제공하는 웹앱 추가 기능이며, 별도 APK를 설치하지 않아요.";
    }
    if (isAndroid && isFirefox) {
      return "현재 브라우저에서는 돌이사이트의 앱 설치창을 제공하지 않아요. Android Chrome에서 돌이사이트를 열고 브라우저 메뉴의 ‘앱 설치’ 항목이 표시되는지 확인해 주세요.";
    }
    if (isAndroid) {
      return "Chrome 메뉴에 ‘앱 설치’가 표시되면 해당 항목을 선택해 주세요. 이 버튼은 브라우저가 설치 가능하다고 확인한 경우에만 공식 설치창을 열어요. 별도 APK를 자동으로 내려받거나 보안 검사를 건너뛰지 않아요.";
    }
    return "이 브라우저가 앱 설치창을 제공하지 않아요. Chrome 또는 Edge 메뉴에 ‘앱 설치’가 표시되는 경우 해당 항목을 선택해 주세요. 설치 항목이 없다면 브라우저가 아직 설치 가능 상태로 판단하지 않은 것이에요.";
  }

  function init() {
    if (isNativeAndroidApp()) return;
    if (document.getElementById("doriPwaInstallActions")) return;

    addStyles();

    const actions = document.createElement("div");
    actions.id = "doriPwaInstallActions";
    actions.className = "dori-install-actions";

    const pwaButton = document.createElement("button");
    pwaButton.id = "doriPwaInstallButton";
    pwaButton.className = "dori-install-action";
    pwaButton.type = "button";
    pwaButton.textContent = "설치 방법";
    pwaButton.setAttribute("aria-label", "돌이사이트 앱 설치 방법 또는 브라우저 설치창 열기");
    actions.appendChild(pwaButton);

    if (isAndroidBrowser()) {
      const widgetLink = document.createElement("a");
      widgetLink.id = "doriAndroidWidgetLink";
      widgetLink.className = "dori-install-action dori-install-widget";
      widgetLink.href = "./android-install.html";
      widgetLink.textContent = "Android 위젯 앱 안내";
      widgetLink.setAttribute("aria-label", "로키 캘린더와 돌이신문 Android 위젯 앱 설치 및 검증 안내");
      actions.appendChild(widgetLink);
    }

    const status = document.createElement("p");
    status.id = "doriPwaInstallStatus";
    status.className = "dori-install-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.tabIndex = -1;
    status.hidden = true;
    actions.appendChild(status);
    document.body.appendChild(actions);

    const guide = document.createElement("div");
    guide.id = "doriPwaInstallGuide";
    guide.setAttribute("aria-hidden", "true");
    guide.innerHTML = '<section class="dori-pwa-panel" role="dialog" aria-modal="true" aria-labelledby="doriPwaGuideTitle"><h2 id="doriPwaGuideTitle">돌이사이트 앱 설치</h2><p id="doriPwaGuideText"></p><div class="dori-pwa-guide-close"><button id="doriPwaInstallClose" type="button">확인</button></div></section>';
    document.body.appendChild(guide);

    const closeGuide = () => {
      guide.setAttribute("aria-hidden", "true");
      pwaButton.focus();
    };
    const showInstallGuide = () => {
      guide.querySelector("#doriPwaGuideText").textContent = getManualInstallGuide();
      guide.setAttribute("aria-hidden", "false");
      guide.querySelector("#doriPwaInstallClose").focus();
    };
    guide.addEventListener("click", (event) => {
      if (event.target === guide) closeGuide();
    });
    guide.querySelector("#doriPwaInstallClose").addEventListener("click", closeGuide);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && guide.getAttribute("aria-hidden") === "false") closeGuide();
    });

    let installPrompt = null;
    const installDiagnostics = window.__doriPwaInstallDiagnostics = {
      beforeInstallPromptSeen: false,
      appInstalledSeen: false,
      buttonClickCount: 0,
      lastClickMode: "not-clicked",
      lastChoice: null,
      lastError: null
    };

    if (isStandalone()) {
      pwaButton.hidden = true;
      pwaButton.dataset.installState = "installed";
    }

    window.addEventListener("beforeinstallprompt", (event) => {
      if (isStandalone()) return;

      // Only show a native-install CTA after the browser confirms eligibility.
      event.preventDefault();
      installPrompt = event;
      installDiagnostics.beforeInstallPromptSeen = true;
      installDiagnostics.lastClickMode = "native-prompt-ready";
      pwaButton.hidden = false;
      pwaButton.disabled = false;
      pwaButton.textContent = "돌이사이트 앱 설치";
      pwaButton.setAttribute("aria-label", "브라우저의 공식 설치 화면에서 돌이사이트 설치");
      pwaButton.dataset.installState = "ready";
    });

    window.addEventListener("appinstalled", () => {
      installDiagnostics.appInstalledSeen = true;
      installDiagnostics.lastChoice = "appinstalled";
      installPrompt = null;
      status.textContent = "돌이사이트 앱 설치가 완료되었어요.";
      status.hidden = false;
      pwaButton.hidden = true;
      pwaButton.dataset.installState = "installed";
      if (document.activeElement === pwaButton) status.focus();
    });

    pwaButton.addEventListener("click", async () => {
      installDiagnostics.buttonClickCount += 1;

      if (!installPrompt) {
        installDiagnostics.lastClickMode = "manual-install-guide";
        showInstallGuide();
        return;
      }
      if (pwaButton.getAttribute("aria-disabled") === "true") return;

      // beforeinstallprompt is single-use. Call prompt() directly from this
      // user-activation handler; never download or silently install an APK.
      const promptEvent = installPrompt;
      installPrompt = null;
      installDiagnostics.lastClickMode = "browser-managed-pwa";
      pwaButton.setAttribute("aria-disabled", "true");
      pwaButton.dataset.installState = "prompting";

      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;

        if (choice && choice.outcome === "accepted") {
          installDiagnostics.lastChoice = "accepted";
          status.textContent = "브라우저 설치 요청을 승인했어요. 기기의 설치 완료 안내를 확인해 주세요.";
          pwaButton.dataset.installState = "accepted";
          pwaButton.hidden = true;
        } else {
          installDiagnostics.lastChoice = choice ? choice.outcome : "unknown";
          status.textContent = "설치가 취소되었어요. 설치 방법을 다시 확인할 수 있어요.";
          pwaButton.textContent = "설치 방법";
          pwaButton.setAttribute("aria-label", "돌이사이트 설치 방법 보기");
          pwaButton.dataset.installState = "dismissed";
          pwaButton.hidden = false;
        }
      } catch (error) {
        installDiagnostics.lastError = String(error && (error.message || error));
        status.textContent = "브라우저 설치창을 열지 못했어요. 설치 방법을 확인해 주세요.";
        pwaButton.textContent = "설치 방법";
        pwaButton.setAttribute("aria-label", "돌이사이트 설치 방법 보기");
        pwaButton.dataset.installState = "error";
        pwaButton.hidden = false;
      } finally {
        pwaButton.removeAttribute("aria-disabled");
        status.hidden = false;
        status.focus();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
