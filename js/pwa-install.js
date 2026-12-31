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
      ".dori-install-action:focus-visible{outline:2px solid #f1dda2;outline-offset:3px}",
      ".dori-install-action[aria-disabled=\"true\"]{opacity:.65;cursor:progress;transform:none}",
      ".dori-install-widget{border-color:rgba(137,177,226,.34);background:linear-gradient(145deg,rgba(75,123,183,.17),rgba(23,55,91,.12));color:#d6e7ff}",
      ".dori-install-status{flex-basis:100%;margin:0;padding:2px 6px 3px;color:#c8d8ea;font:400 11px/1.55 sans-serif}",
      ".dori-install-status:focus{outline:2px solid rgba(229,200,121,.7);outline-offset:2px;border-radius:4px}",
      "@media(max-width:600px){.dori-install-action{min-height:36px;padding:8px 10px;font-size:11px}}",
      "@media(prefers-reduced-motion:reduce){.dori-install-action{transition:none}}"
    ].join("\n");
    document.head.appendChild(style);
  }

  function init() {
    if (isNativeAndroidApp()) return;
    if (document.getElementById("doriPwaInstallActions")) return;

    addStyles();

    const actions = document.createElement("div");
    actions.id = "doriPwaInstallActions";
    actions.className = "dori-install-actions";
    actions.hidden = !isAndroidBrowser();

    const pwaButton = document.createElement("button");
    pwaButton.id = "doriPwaInstallButton";
    pwaButton.className = "dori-install-action";
    pwaButton.type = "button";
    pwaButton.textContent = "돌이사이트 앱 설치";
    pwaButton.setAttribute("aria-label", "브라우저의 공식 설치 화면에서 돌이사이트 설치");
    pwaButton.hidden = true;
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

    // Keep install controls outside login/landing containers so authentication
    // state cannot make a supported browser's native install action disappear.
    document.body.appendChild(actions);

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

      // The browser fires this only when it currently considers the PWA
      // installable. Keep its single-use event for the user's explicit click.
      event.preventDefault();
      installPrompt = event;
      installDiagnostics.beforeInstallPromptSeen = true;
      installDiagnostics.lastClickMode = "native-prompt-ready";
      actions.hidden = false;
      pwaButton.hidden = false;
      pwaButton.disabled = false;
      pwaButton.textContent = "돌이사이트 앱 설치";
      pwaButton.dataset.installState = "ready";
    });

    window.addEventListener("appinstalled", () => {
      installDiagnostics.appInstalledSeen = true;
      installDiagnostics.lastChoice = "appinstalled";
      installPrompt = null;
      status.textContent = "돌이사이트 앱 설치가 완료되었어요.";
      status.hidden = false;
      actions.hidden = false;
      if (document.activeElement === pwaButton) status.focus();
      pwaButton.hidden = true;
      pwaButton.dataset.installState = "installed";
    });

    pwaButton.addEventListener("click", async () => {
      if (!installPrompt || pwaButton.getAttribute("aria-disabled") === "true") return;

      // beforeinstallprompt is single-use. Call prompt() directly in this
      // user-activation handler; never download or silently install an APK.
      const promptEvent = installPrompt;
      installPrompt = null;
      installDiagnostics.buttonClickCount += 1;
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
        } else {
          installDiagnostics.lastChoice = choice ? choice.outcome : "unknown";
          status.textContent = "설치가 취소되었어요. 브라우저 메뉴의 ‘앱 설치’ 항목에서 다시 시작할 수 있어요.";
          pwaButton.dataset.installState = "dismissed";
        }
      } catch (error) {
        installDiagnostics.lastError = String(error && (error.message || error));
        status.textContent = "브라우저 설치창을 열지 못했어요. 브라우저 메뉴에 ‘앱 설치’가 표시되는지 확인해 주세요.";
        pwaButton.dataset.installState = "error";
      } finally {
        pwaButton.removeAttribute("aria-disabled");
        if (!installPrompt) pwaButton.hidden = true;
        status.hidden = false;
        actions.hidden = false;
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
