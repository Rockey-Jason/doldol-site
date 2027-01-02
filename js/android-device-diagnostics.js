(function (root) {
  "use strict";

  const RELEASES_API = "https://api.github.com/repos/Rockey-Jason/doldol-site/releases/latest";
  const RELEASE_BASE = "https://github.com/Rockey-Jason/doldol-site/releases/latest/download/";
  const RELEASE_FILES = {
    apk: "doldolsite-android.apk",
    verification: "doldolsite-android-verification.txt",
    checksums: "doldolsite-android-checksums.txt"
  };

  let lastProfile = null;

  function androidApiLevel(version) {
    if (!version) return null;
    const match = String(version).match(/^(\d+)(?:\.(\d+))?/);
    if (!match) return null;
    const major = Number(match[1]);
    const minor = Number(match[2] || 0);
    if (major === 1) return 1;
    if (major === 2) return minor >= 3 ? 9 : 5;
    if (major === 3) return minor >= 2 ? 13 : minor === 1 ? 12 : 11;
    if (major === 4) return minor >= 4 ? 19 : minor === 3 ? 18 : minor === 2 ? 17 : minor === 1 ? 16 : 15;
    if (major === 5) return minor >= 1 ? 22 : 21;
    if (major === 6) return 23;
    if (major === 7) return minor >= 1 ? 25 : 24;
    if (major === 8) return minor >= 1 ? 27 : 26;
    if (major === 9) return 28;
    if (major === 10) return 29;
    if (major === 11) return 30;
    if (major === 12) return minor >= 1 ? 32 : 31;
    if (major >= 13 && major <= 16) return major + 20;
    if (major > 16) return major + 20;
    return null;
  }

  function detect(input) {
    const options = input || {};
    const ua = String(options.userAgent || "");
    const uaData = options.userAgentData || {};
    const brands = Array.isArray(uaData.brands) ? uaData.brands : [];
    const brandNames = brands.map((item) => String(item && item.brand || "")).join(" ");
    const uaModel = ua.match(/\b(?:SM|GT|SCH|SPH|SGH)-[A-Z0-9-]+\b/i);
    const model = String(uaData.model || (uaModel && uaModel[0]) || "").trim();
    const isAndroid = /\bAndroid\b/i.test(ua) || String(uaData.platform || "").toLowerCase() === "android";
    const isSamsung = /Samsung/i.test(ua + " " + brandNames) ||
      /^(?:SM|GT|SCH|SPH|SGH)-/i.test(model);
    const versionMatch = ua.match(/\bAndroid\s+([\d.]+)/i);
    const androidVersion = String(
      (versionMatch && versionMatch[1]) ||
      uaData.platformVersion ||
      ""
    ).split(".").slice(0, 2).join(".");
    const sdkInt = androidApiLevel(androidVersion);
    const width = Number(options.screenWidth || 0);
    const height = Number(options.screenHeight || 0);
    const density = Number(options.devicePixelRatio || 0);
    const architecture = String(uaData.architecture || "");
    const bitness = String(uaData.bitness || "");
    const compatibility = !isAndroid
      ? "not-android"
      : sdkInt !== null && sdkInt < 23
        ? "unsupported"
        : sdkInt === null
          ? "unknown-version"
          : "supported";

    return {
      isAndroid,
      isSamsung,
      manufacturer: isSamsung ? "Samsung" : (isAndroid ? "Android 기기" : "확인 불가"),
      model: model || "",
      androidVersion: androidVersion || "",
      sdkInt,
      compatibility,
      screenWidth: Number.isFinite(width) && width > 0 ? Math.round(width) : null,
      screenHeight: Number.isFinite(height) && height > 0 ? Math.round(height) : null,
      devicePixelRatio: Number.isFinite(density) && density > 0 ? Math.round(density * 100) / 100 : null,
      architecture: architecture || "",
      bitness: bitness || "",
      browser: /SamsungBrowser/i.test(ua) ? "Samsung Internet" :
        /EdgA?\//i.test(ua) ? "Microsoft Edge" :
        /Chrome\//i.test(ua) ? "Chrome" : "모바일 브라우저"
    };
  }

  function byId(id) {
    return typeof document === "undefined" ? null : document.getElementById(id);
  }

  function put(id, value) {
    const element = byId(id);
    if (element) element.textContent = value;
  }

  function setCompatibilityState(profile) {
    const status = byId("device-status");
    const download = byId("apk-download");
    const summary = byId("device-summary");
    if (!status || !download || !summary) return;

    status.classList.remove("good", "warning", "bad");
    if (profile.compatibility === "not-android") {
      status.classList.add("warning");
      status.textContent = "Android 휴대폰에서 설치 페이지를 열어 주세요.";
      summary.textContent = "현재 브라우저에서 Android 기기로 확인되지 않았어요. 삼성 갤럭시의 Chrome 또는 Samsung Internet에서 이 페이지를 다시 열어 주세요.";
      download.hidden = true;
      return;
    }

    download.hidden = false;
    if (profile.compatibility === "unsupported") {
      status.classList.add("bad");
      status.textContent = "이 기기의 Android 버전은 지원 범위보다 낮아요.";
      summary.textContent = "현재 확인된 Android 버전은 " + profile.androidVersion + "입니다. 이 앱의 최소 요구사항은 Android 6.0(API 23)이므로 이 기기에는 설치할 수 없어요.";
      download.removeAttribute("href");
      download.setAttribute("aria-disabled", "true");
      download.classList.add("disabled");
      download.textContent = "지원되지 않는 Android 버전";
      return;
    }

    download.href = RELEASE_BASE + RELEASE_FILES.apk;
    download.removeAttribute("aria-disabled");
    download.classList.remove("disabled");
    download.textContent = "내 휴대폰에 맞는 공식 Android 앱 다운로드";

    if (profile.compatibility === "unknown-version") {
      status.classList.add("warning");
      status.textContent = "기기 종류는 확인했지만 Android 버전은 숨겨져 있어요.";
      summary.textContent = "기기 정보가 제한되어 Android 버전을 읽지 못했어요. 설정에서 Android 6.0 이상인지 확인한 뒤 공통 APK를 설치해 주세요.";
    } else {
      status.classList.add("good");
      status.textContent = profile.isSamsung
        ? "삼성 갤럭시 호환 확인 · 공통 APK 선택 완료"
        : "Android 호환 범위 확인 · 공통 APK 선택 완료";
      summary.textContent = "이 기기는 Android " + profile.androidVersion +
        " (API " + profile.sdkInt + ")으로 확인됐어요. 이 앱은 CPU별 네이티브 라이브러리가 없는 공통 APK이므로, 이 모델에 별도 APK를 잘못 선택할 위험 없이 같은 정식 파일을 사용합니다.";
    }
  }

  async function readHigherEntropyDeviceInfo() {
    const source = typeof navigator !== "undefined" ? navigator.userAgentData : null;
    if (!source) return null;
    const combined = {
      brands: source.brands || [],
      platform: source.platform || "",
      mobile: source.mobile
    };
    if (typeof source.getHighEntropyValues === "function") {
      try {
        const extra = await source.getHighEntropyValues([
          "model", "platformVersion", "architecture", "bitness"
        ]);
        Object.assign(combined, extra || {});
      } catch (_) {
        // Browsers may restrict high-entropy hints; the ordinary UA remains the fallback.
      }
    }
    return combined;
  }

  function updateReleaseLinks(release) {
    if (!release || !/^android-v\d+\.\d+\.\d+$/.test(String(release.tag_name || ""))) return false;
    const expectedPrefix = "https://github.com/Rockey-Jason/doldol-site/releases/download/" +
      release.tag_name + "/";
    const assets = Array.isArray(release.assets) ? release.assets : [];
    const apkAsset = assets.find((item) => item && item.name === RELEASE_FILES.apk &&
      item.browser_download_url === expectedPrefix + RELEASE_FILES.apk);
    if (!apkAsset) return false;
    const names = [
      ["apk-download", RELEASE_FILES.apk],
      ["verification-link", RELEASE_FILES.verification],
      ["checksums-link", RELEASE_FILES.checksums]
    ];
    for (const [id, filename] of names) {
      const asset = assets.find((item) => item && item.name === filename);
      const expectedUrl = expectedPrefix + filename;
      const element = byId(id);
      if (element && !(id === "apk-download" && element.getAttribute("aria-disabled") === "true") &&
          asset && asset.browser_download_url === expectedUrl) {
        element.href = expectedUrl;
      }
    }
    put("release-label", "공식 서명 APK · 최신 정식 릴리스 " + release.tag_name.replace("android-v", "v"));
    return true;
  }

  async function initializePage() {
    if (typeof navigator === "undefined") return;
    const userAgentData = await readHigherEntropyDeviceInfo();
    const profile = detect({
      userAgent: navigator.userAgent || "",
      userAgentData: userAgentData || {},
      screenWidth: typeof screen !== "undefined" ? screen.width : 0,
      screenHeight: typeof screen !== "undefined" ? screen.height : 0,
      devicePixelRatio: typeof devicePixelRatio === "number" ? devicePixelRatio : 0
    });

    put("device-manufacturer", profile.manufacturer);
    put("device-model", profile.model || (profile.isSamsung ? "삼성 기기 (모델 정보 제한됨)" : "브라우저에서 확인할 수 없음"));
    put("device-android", profile.androidVersion ? "Android " + profile.androidVersion : "확인할 수 없음");
    put("device-api", profile.sdkInt === null ? "확인할 수 없음" : "API " + profile.sdkInt + " (추정)");
    put("device-browser", profile.browser);
    put("device-screen", profile.screenWidth && profile.screenHeight
      ? profile.screenWidth + " × " + profile.screenHeight + " CSS px · DPR " + (profile.devicePixelRatio || "정보 없음")
      : "확인할 수 없음");
    put("device-oneui", "브라우저에서 버전 확인 불가");
    setCompatibilityState(profile);

    // GitHub's stable latest/download route remains usable if its metadata API is rate-limited.
    try {
      const response = await fetch(RELEASES_API, { headers: { Accept: "application/vnd.github+json" } });
      if (!response.ok) throw new Error("Release metadata unavailable");
      const release = await response.json();
      if (!updateReleaseLinks(release)) throw new Error("Latest release is not a Doldol Android release");
    } catch (_) {
      put("release-label", "공식 서명 APK · 최신 정식 릴리스 주소 사용");
    }

    lastProfile = profile;
  }

  root.DoldolAndroidDeviceDiagnostics = Object.freeze({
    detect,
    androidApiLevel,
    get lastProfile() { return lastProfile; }
  });
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", initializePage, { once: true });
    } else {
      initializePage();
    }
  }
})(typeof window !== "undefined" ? window : globalThis);
