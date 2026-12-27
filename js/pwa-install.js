(function () {
  "use strict";

  const isStandalone = () =>
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;
  const isAndroidBrowser = () => /android/i.test(navigator.userAgent || "");
  const isNativeAndroidApp = () => (navigator.userAgent || "").indexOf("DoldolAndroidApp/") !== -1;
  const ANDROID_APP_ID = "com.rockey.doldolsite";
  const ANDROID_PLAY_STORE_URL =
    "https://play.google.com/store/apps/details?id=" + ANDROID_APP_ID;
  const ANDROID_STORE_CONFIG_URL = new URL("android-store-config.json", document.baseURI).href;
  const ANDROID_PENDING_URL = new URL("android-install.html", document.baseURI).href;

  async function getAndroidInstallFallbackUrl() {
    try {
      const response = await fetch(ANDROID_STORE_CONFIG_URL, {
        cache: "no-store",
        credentials: "same-origin"
      });
      if (!response.ok) throw new Error("Android store configuration unavailable");
      const config = await response.json();
      const configuredUrl = new URL(config.googlePlayUrl || "", window.location.href);
      const isOfficialStoreUrl =
        configuredUrl.origin === "https://play.google.com" &&
        configuredUrl.pathname === "/store/apps/details" &&
        configuredUrl.searchParams.get("id") === ANDROID_APP_ID;

      if (config.applicationId === ANDROID_APP_ID &&
          config.googlePlayEnabled === true &&
          isOfficialStoreUrl) {
        return ANDROID_PLAY_STORE_URL;
      }
    } catch (error) {
      // Never fall back to an APK download or an unverified third-party store.
    }
    return ANDROID_PENDING_URL;
  }

  function openNativeWidgetApp(fallbackUrl) {
    const safeFallback = encodeURIComponent(fallbackUrl);
    const intentUrl = "intent://install-widgets#Intent;scheme=doldolsite;" +
      "package=" + ANDROID_APP_ID + ";" +
      "S.browser_fallback_url=" + safeFallback + ";end";
    window.location.assign(intentUrl);
  }

  function addStyles() {
    if (document.getElementById("doriPwaInstallStyles")) return;
    const style = document.createElement("style");
    style.id = "doriPwaInstallStyles";
    style.textContent = `
      .dori-install-actions{position:fixed;z-index:10019;right:max(14px,env(safe-area-inset-right,0px));bottom:max(14px,env(safe-area-inset-bottom,0px));display:inline-flex;align-items:center;gap:7px;flex-wrap:wrap;max-width:calc(100vw - 28px);padding:7px;border:1px solid rgba(229,200,121,.2);border-radius:14px;background:rgba(5,14,29,.94);box-shadow:0 10px 34px rgba(0,0,0,.32);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
.dori-install-actions [hidden]{display:none!important}
      .dori-install-action{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:36px;padding:8px 12px;border:1px solid rgba(229,200,121,.38);border-radius:10px;background:linear-gradient(145deg,rgba(229,200,121,.16),rgba(125,96,42,.12));color:#f1dda2;font:400 12px sans-serif;cursor:pointer;white-space:nowrap;transition:background .2s,border-color .2s,transform .2s}
      .dori-install-action:hover{border-color:rgba(242,217,155,.72);background:rgba(125,96,42,.25);transform:translateY(-1px)}
      .dori-install-action:focus-visible,#doriPwaInstallClose:focus-visible{outline:2px solid #f1dda2;outline-offset:3px}
      .dori-install-widget{border-color:rgba(137,177,226,.34);background:linear-gradient(145deg,rgba(75,123,183,.17),rgba(23,55,91,.12));color:#d6e7ff}
      #doriPwaInstallGuide{position:fixed;z-index:10020;inset:0;display:none;align-items:center;justify-content:center;padding:20px;background:rgba(1,5,17,.76);backdrop-filter:blur(9px)}
      #doriPwaInstallGuide[aria-hidden="false"]{display:flex}
      #doriPwaInstallGuide .dori-pwa-panel{width:min(100%,390px);padding:24px;border:1px solid rgba(229,200,121,.28);border-radius:20px;background:linear-gradient(145deg,#10213a,#071020 78%);box-shadow:0 24px 80px rgba(0,0,0,.48);color:#edf3ff}
      #doriPwaInstallGuide h2{margin:0 0 10px;color:#f0d99b;font-size:19px;font-weight:400}
      #doriPwaInstallGuide p{margin:0;color:#b9c7da;font-size:13px;line-height:1.75}
      #doriPwaInstallGuide .dori-pwa-guide-close{display:flex;justify-content:flex-end;margin-top:20px}
      #doriPwaInstallClose{min-height:38px;padding:8px 16px;border:1px solid rgba(229,200,121,.35);border-radius:10px;background:rgba(229,200,121,.12);color:#f0dfa9;font:inherit;cursor:pointer}
      @media(max-width:600px){.dori-install-action{min-height:34px;padding:7px 9px;font-size:11px}}
      @media(prefers-reduced-motion:reduce){.dori-install-action{transition:none}}
    `;
    document.head.appendChild(style);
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
    pwaButton.textContent = "앱 설치";
    pwaButton.setAttribute("aria-label", "돌이사이트를 무료 앱으로 설치");
    actions.appendChild(pwaButton);

    const widgetButton = document.createElement("button");
    widgetButton.id = "doriAndroidWidgetButton";
    widgetButton.className = "dori-install-action dori-install-widget";
    widgetButton.type = "button";
    widgetButton.textContent = "Android 위젯 앱";
    widgetButton.setAttribute("aria-label", "로키 캘린더와 돌이신문 Android 위젯 앱 설치");
    widgetButton.hidden = !isAndroidBrowser();
    if (isAndroidBrowser()) actions.appendChild(widgetButton);

    // Keep install actions outside login/landing containers: those regions can
    // be hidden or replaced while authentication state is resolving. A fixed,
    // safe-area-aware launcher remains reachable on both desktop and mobile.
    document.body.appendChild(actions);

    const guide = document.createElement("div");
    guide.id = "doriPwaInstallGuide";
    guide.setAttribute("aria-hidden", "true");
    guide.innerHTML = '<section class="dori-pwa-panel" role="dialog" aria-modal="true" aria-labelledby="doriPwaGuideTitle"><h2 id="doriPwaGuideTitle">돌이사이트 앱 설치</h2><p id="doriPwaGuideText"></p><div class="dori-pwa-guide-close"><button id="doriPwaInstallClose" type="button">확인</button></div></section>';
    document.body.appendChild(guide);

    const close = () => guide.setAttribute("aria-hidden", "true");
    guide.addEventListener("click", (event) => { if (event.target === guide) close(); });
    guide.querySelector("#doriPwaInstallClose").addEventListener("click", close);
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });

    let installPrompt = null;
    let promptInProgress = false;
    const installDiagnostics = window.__doriPwaInstallDiagnostics = {
      beforeInstallPromptSeen: false,
      appInstalledSeen: false,
      buttonClickCount: 0,
      lastClickMode: "not-clicked",
      lastChoice: null,
      lastError: null
    };
    let androidFallbackUrl = ANDROID_PENDING_URL;
    if (isAndroidBrowser()) {
      // Resolve the approved store fallback before a tap. The intent navigation
      // itself must happen synchronously in the click handler to preserve the
      // browser user-activation required by Android intent URLs.
      getAndroidInstallFallbackUrl().then((url) => {
        androidFallbackUrl = url;
      }).catch(() => {});
    }
    const isPwaInstalled = () => isStandalone();

    function showInstallGuide() {
      const ua = navigator.userAgent || "";
      const isAppleMobile = /iphone|ipad|ipod/i.test(ua) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const isAndroid = /android/i.test(ua);
      const text = isAppleMobile
        ? "Safari의 공유 버튼을 누른 다음 ‘홈 화면에 추가’를 선택하면 돌이사이트를 무료로 설치할 수 있어요."
        : isAndroid
          ? "Chrome 메뉴에 ‘앱 설치’가 표시되면 그 항목을 선택해 주세요. ‘홈 화면에 추가’는 웹사이트 바로가기이며 독립 앱 설치와는 달라요."
          : "이 브라우저가 자동 설치창을 제공하지 않아요. Chrome 또는 Edge 메뉴에 ‘앱 설치’가 표시되는 경우 해당 항목을 선택해 주세요.";
      guide.querySelector("#doriPwaGuideText").textContent = text;
      guide.setAttribute("aria-hidden", "false");
      guide.querySelector("#doriPwaInstallClose").focus();
    }

    if (isPwaInstalled()) pwaButton.hidden = true;

    window.addEventListener("beforeinstallprompt", (event) => {
      // Keep the browser's real installation event until the user taps the
      // button. The prompt() call must happen synchronously inside that tap.
      event.preventDefault();
      installDiagnostics.beforeInstallPromptSeen = true;
      installDiagnostics.lastClickMode = "native-prompt-ready";
      installPrompt = event;
      pwaButton.hidden = false;
      pwaButton.disabled = false;
      pwaButton.textContent = "돌이사이트 설치";
      pwaButton.dataset.installState = "ready";
    });

    window.addEventListener("appinstalled", () => {
      installDiagnostics.appInstalledSeen = true;
      installDiagnostics.lastChoice = "appinstalled";
      installPrompt = null;
      promptInProgress = false;
      pwaButton.disabled = false;
      pwaButton.hidden = true;
      pwaButton.dataset.installState = "installed";
      close();
    });

    pwaButton.addEventListener("click", () => {
      installDiagnostics.buttonClickCount += 1;
      if (isPwaInstalled()) {
        pwaButton.hidden = true;
        return;
      }
      if (promptInProgress) return;

      if (installPrompt) {
        installDiagnostics.lastClickMode = "beforeinstallprompt";
        const promptEvent = installPrompt;
        installPrompt = null;
        promptInProgress = true;
        pwaButton.disabled = true;
        pwaButton.textContent = "설치창 여는 중…";
        pwaButton.dataset.installState = "prompting";

        // Call prompt() directly in the user-activation click handler.
        // Do not await or fetch anything before invoking the native browser UI.
        let promptResult;
        try {
          promptResult = promptEvent.prompt();
        } catch (error) {
          promptInProgress = false;
          pwaButton.disabled = false;
          pwaButton.textContent = "앱 설치";
          pwaButton.dataset.installState = "fallback";
          showInstallGuide();
          return;
        }

        Promise.resolve(promptResult)
          .then(() => promptEvent.userChoice)
          .then((choice) => {
            if (choice && choice.outcome === "accepted") {
              pwaButton.hidden = true;
              installDiagnostics.lastChoice = choice.outcome;
              pwaButton.dataset.installState = "accepted";
            } else {
              // The user may dismiss the OS sheet; keep the action available
              // and wait for a fresh beforeinstallprompt event before retrying.
              pwaButton.hidden = false;
              pwaButton.textContent = "설치 방법 보기";
              installDiagnostics.lastChoice = choice ? choice.outcome : "unknown";
              pwaButton.dataset.installState = "dismissed";
            }
          })
          .catch((error) => {
            installDiagnostics.lastError = String(error && (error.message || error));
            pwaButton.hidden = false;
            pwaButton.textContent = "앱 설치";
            pwaButton.dataset.installState = "fallback";
            showInstallGuide();
          })
          .finally(() => {
            promptInProgress = false;
            pwaButton.disabled = false;
          });
        return;
      }

      // Do not pretend that a home-screen shortcut is a standalone app install.
      // Browsers without a native install event must use an explicit, truthful guide.
      installDiagnostics.lastClickMode = "manual-guide-no-beforeinstallprompt";
      showInstallGuide();
    });

    widgetButton.addEventListener("click", () => {
      openNativeWidgetApp(androidFallbackUrl);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
