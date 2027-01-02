(function (root) {
  "use strict";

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
    const summary = byId("device-summary");
    if (!status || !summary) return;

    status.classList.remove("good", "warning", "bad");
    if (profile.compatibility === "not-android") {
      status.classList.add("warning");
      status.textContent = "Android 휴대폰에서 호환 정보를 확인할 수 있어요.";
      summary.textContent = "현재 브라우저는 Android 기기로 확인되지 않았어요. 기기 분석은 설치나 보안 승인을 의미하지 않습니다.";
      return;
    }

    if (profile.compatibility === "unsupported") {
      status.classList.add("bad");
      status.textContent = "이 기기의 Android 버전은 앱 최소 요구사항보다 낮아요.";
      summary.textContent = "현재 확인된 Android 버전은 " + profile.androidVersion +
        "입니다. 앱의 최소 요구사항은 Android 6.0(API 23)이므로 이 기기에서는 실행할 수 없습니다.";
      return;
    }

    if (profile.compatibility === "unknown-version") {
      status.classList.add("warning");
      status.textContent = "기기 종류는 확인했지만 Android 버전은 확인할 수 없어요.";
      summary.textContent = "브라우저가 Android 버전을 공개하지 않았어요. 임의로 호환된다고 판단하지 않습니다.";
      return;
    }

    status.classList.add("warning");
    status.textContent = profile.isSamsung
      ? "삼성 갤럭시 기기 정보 확인 완료 · 공식 스토어 배포 대기"
      : "Android 기기 정보 확인 완료 · 공식 스토어 배포 대기";
    summary.textContent = "Android " + profile.androidVersion + " (API " + profile.sdkInt +
      ") 기기로 확인됐어요. 기기 호환성 확인은 Google Play Protect 검사나 설치 승인이 아닙니다. 공식 스토어 게시가 완료되기 전까지 APK 직접 설치는 제공하지 않아요.";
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

    put("release-label", "공식 스토어 등록 전 · APK 직접 설치 중단");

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
