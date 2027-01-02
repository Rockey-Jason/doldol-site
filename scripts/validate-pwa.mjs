import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const manifest = JSON.parse(fs.readFileSync("manifest.json", "utf8"));
const homepage = fs.readFileSync("index.html", "utf8");
const serviceWorker = fs.readFileSync("sw.js", "utf8");
const installScript = fs.readFileSync("js/pwa-install.js", "utf8");
const storeConfig = JSON.parse(fs.readFileSync("android-store-config.json", "utf8"));
const androidInstallPage = fs.readFileSync("android-install.html", "utf8");
const calendarRuntime = fs.readFileSync("js/rockey-shared-calendar.js", "utf8");

assert.ok(manifest.id, "The PWA must declare a stable app id.");
assert.ok(manifest.name && manifest.short_name, "The PWA must declare its full and short names.");
assert.ok(manifest.start_url && manifest.scope, "The PWA must declare its launch URL and scope.");
assert.equal(manifest.display, "standalone", "The PWA must launch in its own app window.");
assert.equal(manifest.prefer_related_applications, false,
  "The PWA must prefer browser installation over a related native app.");

const requiredIcons = [
  { size: "192x192", width: 192, height: 192, path: "pwa-icons/rockeysite-icon-192.png" },
  { size: "512x512", width: 512, height: 512, path: "pwa-icons/rockeysite-icon-512.png" },
  { size: "1536x1536", width: 1536, height: 1536, path: "rockeysite-icon-3.png" }
];
for (const required of requiredIcons) {
  const icon = (manifest.icons || []).find((item) =>
    item.sizes && item.sizes.split(" ").includes(required.size) &&
    item.type === "image/png" && (item.purpose || "any").split(" ").includes("any")
  );
  assert.ok(icon, "The manifest must provide an any-purpose PNG icon at " + required.size + ".");
  const declaredPath = new URL(icon.src, "https://example.test/doldol-site/manifest.json")
    .pathname.slice("/doldol-site/".length);
  assert.equal(declaredPath, required.path,
    "PWA manifest icon must use the approved generated/source file for " + required.size + ".");

  const url = new URL(icon.src, "https://example.test/doldol-site/manifest.json");
  assert.equal(url.origin, "https://example.test", "PWA icons must remain same-origin.");
  assert.ok(url.pathname.startsWith("/doldol-site/"), "PWA icons must stay inside the published site scope.");
  const filePath = url.pathname.slice("/doldol-site/".length);
  assert.ok(fs.existsSync(filePath), "Missing PWA icon file: " + filePath);

  const png = fs.readFileSync(filePath);
  assert.ok(png.length >= 24, "PWA icon is too small to be a valid PNG: " + filePath);
  assert.deepEqual(
    [...png.subarray(0, 8)],
    [137, 80, 78, 71, 13, 10, 26, 10],
    "PWA icon must have the PNG file signature: " + filePath
  );
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  assert.deepEqual([width, height], [required.width, required.height],
    "PWA icon dimensions must match the manifest declaration: " + filePath);
}

const branchPagesFallbackIcons = [
  { path: "pwa-icons/icon-192.png", width: 192, height: 192 },
  { path: "pwa-icons/icon-512.png", width: 512, height: 512 }
];
for (const expected of branchPagesFallbackIcons) {
  assert.ok(fs.existsSync(expected.path),
    "The branch-based Pages fallback must include " + expected.path + ".");
  const png = fs.readFileSync(expected.path);
  assert.deepEqual(
    [...png.subarray(0, 8)],
    [137, 80, 78, 71, 13, 10, 26, 10],
    "Fallback launcher icon must have a valid PNG signature: " + expected.path
  );
  assert.deepEqual(
    [png.readUInt32BE(16), png.readUInt32BE(20)],
    [expected.width, expected.height],
    "Fallback launcher icon dimensions must be correct: " + expected.path
  );
}

assert.ok(homepage.includes('<link rel="manifest" href="manifest.json">'),
  "The homepage must link the PWA manifest.");
assert.ok(homepage.includes("js/pwa-install.js?v=20261231-browser-native-install-3"),
  "The homepage must load the cache-busted Android and PWA installer.");
assert.ok(homepage.includes('navigator.serviceWorker.register("sw.js", { scope: "./" })'),
  "The homepage must register the scoped service worker.");
assert.ok(installScript.includes('pwaButton.id = "doriPwaInstallButton"'),
  "The global PWA install action must have a stable, accessible button ID.");
assert.ok(installScript.includes("pwaButton.hidden = true;"),
  "The custom PWA install button must stay hidden until the browser confirms installability.");
assert.ok(installScript.includes('event.preventDefault();') &&
          installScript.includes('window.addEventListener("beforeinstallprompt"'),
  "The PWA button must capture the browser's installability event before showing itself.");
assert.ok(installScript.includes("position:fixed;z-index:10019"),
  "The install controls must remain safely positioned outside login and landing containers.");
assert.ok(installScript.includes("document.body.appendChild(actions)"),
  "The install controls must not depend on the visibility of the authentication header.");
assert.ok(installScript.includes("__doriPwaInstallDiagnostics"),
  "The installer must expose non-sensitive browser install diagnostics for real-device QA.");

assert.ok(fs.existsSync("scripts/diagnose-android-pwa-install.mjs"),
  "Android Chrome installability diagnostics must be available to the emulator QA.");
const androidInstallTest = fs.readFileSync("scripts/test-pwa-android-install-emulator.sh", "utf8");
assert.ok(androidInstallTest.includes('find_clickable "=Install|=설치"'),
  "Android PWA QA must accept only Chrome's explicit standalone Install confirmation.");
assert.ok(androidInstallTest.includes("돌이사이트 앱 설치 방법 또는 브라우저 설치창 열기") &&
          androidInstallTest.includes("브라우저의 공식 설치 화면에서 돌이사이트 설치") &&
          androidInstallTest.includes('=설치 방법'),
  "Android PWA QA must match the current production installer accessibility labels and its visible manual-guide fallback.");
assert.ok(!androidInstallTest.includes("돌이사이트를 무료 앱으로 설치"),
  "Android PWA QA must not depend on the retired installer accessibility label.");
assert.ok(!androidInstallTest.includes('=Install|=설치|=Add|=추가'),
  "Android PWA QA must never match a generic launcher Add action as standalone app installation.");
assert.ok(androidInstallTest.includes("approve_launcher_shortcut_sheet") &&
          androidInstallTest.includes("verify_launcher_shortcut_fallback"),
  "Android PWA QA must separately verify the browser's explicit home-screen shortcut fallback.");
assert.ok(androidInstallTest.includes("PWA_INSTALL_MODE=website-shortcut-fallback") &&
          androidInstallTest.includes("WEBAPK_PACKAGE=not-created") &&
          androidInstallTest.includes("not a standalone WebAPK"),
  "A shortcut fallback must be labelled distinctly and must not be reported as a standalone WebAPK.");
assert.ok(androidInstallTest.includes("accepted the install prompt but no WebAPK package was created") &&
          androidInstallTest.includes('if [[ "$(is_launcher_shortcut_sheet)" == "true" ]]'),
  "Android PWA QA must inspect and verify the launcher fallback after an accepted install prompt fails to create a WebAPK.");
assert.ok(installScript.includes("beforeinstallprompt") &&
          installScript.includes("promptEvent.prompt()"),
  "The install prompt must be invoked from the explicit button click using the browser event.");
assert.ok(installScript.includes('pwaButton.addEventListener("click", async () =>'),
  "The PWA install control must call the native prompt directly from the user's click.");
assert.ok(installScript.includes('widgetLink.id = "doriAndroidWidgetLink"') &&
          installScript.includes('widgetLink.href = "./android-install.html"'),
  "The Android widget companion app must be a separate, clearly labelled guide link.");
assert.ok(installScript.includes("isStandalone()"),
  "An already-installed PWA must not be offered for duplicate installation.");
assert.ok(!installScript.includes("doldolsite-android.apk") &&
          !installScript.includes("ANDROID_APK_URL") &&
          !installScript.includes("window.location.assign") &&
          !installScript.includes("intent://"),
  "The main app install button must never download an APK or launch a custom APK intent.");
assert.ok(!installScript.includes("android-store-config.json") &&
          !installScript.includes("googlePlayEnabled === true"),
  "Direct APK installation must not be blocked by the unpublished Google Play listing.");
assert.equal(storeConfig.applicationId, "com.rockey.doldolsite",
  "The reserved Google Play package ID must remain stable for a future store release.");
assert.equal(storeConfig.googlePlayEnabled, false,
  "Google Play must remain disabled until a listing is actually published.");
const androidDiagnostics = fs.readFileSync("js/android-device-diagnostics.js", "utf8");
assert.ok(!androidInstallPage.includes("releases/latest/download/doldolsite-android.apk") &&
          !androidDiagnostics.includes("doldolsite-android.apk") &&
          !androidDiagnostics.includes("RELEASES_API"),
  "The public Android page and device detector must not offer direct APK sideloading.");
assert.ok(androidInstallPage.includes('id="apk-download"') &&
          androidInstallPage.includes("공식 스토어 배포 준비 중 · 현재 설치 제공 안 함"),
  "The Android page must clearly disable installation until an official store listing exists.");
assert.ok(androidInstallPage.includes('js/android-device-diagnostics.js?v=20270102-secure-store-gate-1'),
  "The Android page must load the updated store-only device diagnostics.");
assert.ok(androidInstallPage.includes("One UI 버전") && androidInstallPage.includes("확인 불가"),
  "The installer must not invent One UI data that the browser cannot expose.");
assert.ok(androidInstallPage.includes("로키 캘린더 위젯") &&
          androidInstallPage.includes("돌이신문 위젯"),
  "The Android page must identify both included widget providers.");
assert.ok(androidInstallPage.includes("보안 설정을 바꾸지 마세요.") &&
          androidInstallPage.includes("Google Play Protect"),
  "The Android page must explicitly preserve device security protections.");
assert.ok(serviceWorker.includes('scopedUrl("android-install.html")'),
  "The pending installation page must be included in the offline app shell.");
assert.ok(serviceWorker.includes('scopedUrl("js/android-device-diagnostics.js?v=20270102-secure-store-gate-1")'),
  "The PWA cache must include the Android device diagnostics script.");
assert.ok(serviceWorker.includes('scopedUrl("js/pwa-install.js?v=20261231-browser-native-install-3")'),
  "The service worker must use the current installer script version.");
assert.ok(serviceWorker.includes('scopedUrl("pwa-icons/rockeysite-icon-192.png?v=20261227-pwa-installability-1")'),
  "The service worker must cache the 192px PWA launcher icon.");
assert.ok(serviceWorker.includes('scopedUrl("pwa-icons/rockeysite-icon-512.png?v=20261227-pwa-installability-1")'),
  "The service worker must cache the 512px PWA launcher icon.");
assert.ok(fs.existsSync("scripts/generate-pwa-icons.py"),
  "The approved-source PWA icon generation script must be present.");
assert.ok(fs.existsSync("offline.html"),
  "The PWA must include its offline fallback page.");

new vm.Script(installScript, { filename: "js/pwa-install.js" });
new vm.Script(serviceWorker, { filename: "sw.js" });
assert.equal(serviceWorker.split("<\\\\/script>").length - 1, 0,
  "Injected script tags must not contain a doubled backslash before the closing slash.");
assert.equal(serviceWorker.split("<\\/script>").length - 1, 4,
  "All four bootstrap script tags must escape their closing tag exactly once in JavaScript source.");

const androidBuildWorkflow = fs.readFileSync(".github/workflows/build-doldol-android.yml", "utf8");
const androidReleaseVerifier = fs.readFileSync("scripts/verify-android-release.sh", "utf8");
assert.ok(androidBuildWorkflow.includes("bash scripts/verify-android-release.sh"), "The CI workflow must verify APK and AAB signatures before storing restricted artifacts.");
assert.ok(serviceWorker.includes('const CACHE_NAME = "doldol-site-pwa-v137-home-browser-web-widgets-20270102"'), "The safer Android install route must invalidate the old installer cache.");
assert.ok(serviceWorker.includes('scopedUrl("js/dori-global-profile.js?v=20261231-global-profile-auth-nav-2")'), "The PWA must cache the fixed global profile account-navigation script.");
assert.ok(androidBuildWorkflow.includes("doldolsite-android-checksums.txt") && androidBuildWorkflow.includes("doldolsite-android-verification.txt"), "The CI artifact must include checksum and verification records.");
assert.ok(androidBuildWorkflow.includes("Retire historical public Android APK sideload assets"),
  "The main-branch Android workflow must retire legacy public APK assets.");
assert.ok(androidBuildWorkflow.includes('gh api --method DELETE') &&
          androidBuildWorkflow.includes('select(.name | startswith("doldolsite-android") and (endswith(".apk") or endswith(".aab")))'),
  "The workflow must remove only historical Doldol Android APK assets from public releases.");
assert.ok(!androidBuildWorkflow.includes('gh release create "$TAG"') &&
          !androidBuildWorkflow.includes('gh release upload "$TAG"'),
  "The Android workflow must not publish public direct-install APK releases.");
assert.ok(androidBuildWorkflow.includes("uses: actions/attest@v4"), "The signed APK and AAB must receive GitHub build provenance attestations.");
assert.ok(androidBuildWorkflow.includes("attestations: write") && androidBuildWorkflow.includes("id-token: write"), "The build must grant only the provenance action the required attestation permissions.");
assert.ok(androidReleaseVerifier.includes('verify --verbose --print-certs "$APK_PATH"'), "APK signature verification is required.");
assert.ok(androidReleaseVerifier.includes("KEYSTORE_CERT_SHA256") && androidReleaseVerifier.includes("APK_CERT_SHA256"), "The APK certificate must match the configured release keystore.");
assert.ok(androidReleaseVerifier.includes("jarsigner -verify") && androidReleaseVerifier.includes("unzip -tq"), "The AAB signature and archive must be verified.");
assert.ok(androidReleaseVerifier.includes("sha256sum --check"), "CI checksum records must be checked during the build.");
assert.ok(androidInstallPage.includes("Android 앱 소스 코드 보기") &&
          androidInstallPage.includes("소스 변경 기록 보기"),
  "The installer must expose source code and change history for provenance.");
assert.ok(androidInstallPage.includes("Google Play Protect") &&
          androidInstallPage.includes("공식 스토어 심사와 게시가 완료되기 전까지 직접 APK 설치는 제공하지 않습니다."),
  "The installer must explain Play Protect and disable sideloading before store publication.");

const webWidgetsPage = fs.readFileSync("web-widgets.html", "utf8");
const calendarPage = fs.readFileSync("rockey-calendar.html", "utf8");
const newsPage = fs.readFileSync("rockeynews.html", "utf8");
assert.ok(manifest.shortcuts.some((item) => item.url === "./web-widgets.html"),
  "The PWA manifest must provide a shortcut to browser-only web widgets.");
assert.ok(webWidgetsPage.includes('src="./rockey-calendar.html?embed=web-widget"') &&
          webWidgetsPage.includes('src="./rockeynews.html?embed=web-widget"'),
  "The web widget dashboard must embed the existing calendar and newspaper pages.");
assert.ok(calendarPage.includes('get("embed") === "web-widget"') &&
          calendarPage.includes("web-widget-embed") &&
          calendarRuntime.includes("로그인이 필요해요."),
  "The calendar web widget must have a compact embed view and a clear login state.");
assert.ok(newsPage.includes('get("embed") === "web-widget"') &&
          newsPage.includes("web-widget-embed"),
  "The newspaper page must support a compact web widget view.");
assert.ok(androidInstallPage.includes('href="./web-widgets.html"') &&
          androidInstallPage.includes("APK 없이 웹 위젯 바로 사용하기"),
  "The Android installer guide must lead to the safe browser-only widget experience.");
assert.ok(serviceWorker.includes('scopedUrl("web-widgets.html")') &&
          serviceWorker.includes('scopedUrl("rockey-calendar.html")') &&
          serviceWorker.includes('scopedUrl("readingrockeynews.html")'),
  "The PWA app shell must cache the web widget dashboard and its existing service pages.");
assert.ok(serviceWorker.includes('scopedUrl("rockey-calendar.html?embed=web-widget")') &&
          serviceWorker.includes('scopedUrl("rockeynews.html?embed=web-widget")'),
  "The PWA app shell must cache the compact web widget routes.");
assert.ok(webWidgetsPage.includes("브라우저만으로는 Android 홈 화면의 위젯 선택기에") &&
          webWidgetsPage.includes("AppWidgetProvider"),
  "The web widget page must accurately explain the Android launcher widget boundary.");
assert.ok(!webWidgetsPage.includes("doldolsite-android.apk") &&
          !webWidgetsPage.includes("알 수 없는 앱 설치 허용"),
  "The browser-only widget experience must not direct users to sideload an APK or weaken device security.");


console.log("PWA static QA passed: browser-managed PWA installation, store-only Android availability, origin-scoped native bridge, no public sideload release, service-worker cache and offline shell.");
