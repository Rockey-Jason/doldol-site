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
      .dori-install-actions{display:inline-flex;align-items:center;gap:7px;flex-wrap:wrap}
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
    const auth = document.querySelector(".인증영역");
    if (!auth || document.getElementById("doriPwaInstallActions")) return;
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

    auth.insertBefore(actions, auth.firstChild);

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
    const isPwaInstalled = () => isStandalone();
    if (isPwaInstalled()) pwaButton.hidden = true;

    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      installPrompt = event;
      pwaButton.hidden = false;
      pwaButton.textContent = "돌이사이트 설치";
    });

    window.addEventListener("appinstalled", () => {
      installPrompt = null;
      pwaButton.hidden = true;
      close();
    });

    pwaButton.addEventListener("click", async () => {
      if (isPwaInstalled()) {
        pwaButton.hidden = true;
        return;
      }
      if (installPrompt) {
        const promptEvent = installPrompt;
        installPrompt = null;
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice && choice.outcome === "accepted") pwaButton.hidden = true;
        return;
      }

      const ua = navigator.userAgent || "";
      const isAppleMobile = /iphone|ipad|ipod/i.test(ua) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const text = isAppleMobile
        ? "Safari에서 돌이사이트를 연 다음 공유 버튼을 누르고 ‘홈 화면에 추가’를 선택하면 무료로 설치할 수 있어요."
        : "Chrome 또는 Edge에서 돌이사이트를 연 다음 주소창의 설치 아이콘을 누르거나 브라우저 메뉴에서 ‘앱 설치’를 선택해 주세요. Android에서는 이 설치로 돌이사이트 PWA를 사용할 수 있어요.";
      guide.querySelector("#doriPwaGuideText").textContent = text;
      guide.setAttribute("aria-hidden", "false");
      guide.querySelector("#doriPwaInstallClose").focus();
    });

    widgetButton.addEventListener("click", async () => {
      const fallbackUrl = await getAndroidInstallFallbackUrl();
      openNativeWidgetApp(fallbackUrl);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
