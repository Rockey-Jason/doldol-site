import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const manifest = JSON.parse(fs.readFileSync("manifest.json", "utf8"));
const homepage = fs.readFileSync("index.html", "utf8");
const serviceWorker = fs.readFileSync("sw.js", "utf8");
const installScript = fs.readFileSync("js/pwa-install.js", "utf8");
const storeConfig = JSON.parse(fs.readFileSync("android-store-config.json", "utf8"));
const androidInstallPage = fs.readFileSync("android-install.html", "utf8");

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
assert.ok(homepage.includes("js/pwa-install.js?v=20261227-safe-installer-guide-3"),
  "The homepage must load the cache-busted Android and PWA installer.");
assert.ok(homepage.includes('navigator.serviceWorker.register("sw.js", { scope: "./" })'),
  "The homepage must register the scoped service worker.");
assert.ok(installScript.includes('pwaButton.id = "doriPwaInstallButton"'),
  "The global PWA install action must have a stable, accessible button ID.");
assert.ok(installScript.includes("position:fixed;z-index:10019"),
  "The install controls must remain visible outside login and landing containers on mobile.");
assert.ok(installScript.includes("document.body.appendChild(actions)"),
  "The install controls must not depend on the visibility of the authentication header.");
assert.ok(installScript.includes("__doriPwaInstallDiagnostics"),
  "The installer must expose non-sensitive browser install diagnostics for real-device QA.");
assert.ok(fs.existsSync("scripts/diagnose-android-pwa-install.mjs"),
  "Android Chrome installability diagnostics must be available to the emulator QA.");
const androidInstallTest = fs.readFileSync("scripts/test-pwa-android-install-emulator.sh", "utf8");
assert.ok(androidInstallTest.includes('find_clickable "=Install|=설치"'),
  "Android PWA QA must accept only Chrome's explicit standalone Install confirmation.");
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
          androidInstallTest.includes("if [[ \"$(is_launcher_shortcut_sheet)\" == \"true\" ]]"),
  "Android PWA QA must inspect and verify the launcher fallback after an accepted install prompt fails to create a WebAPK.");
assert.ok(installScript.includes('beforeinstallprompt'),
  "The PWA install action must use the browser's native install prompt when available.");
assert.ok(/promptEvent\.prompt\(\)/.test(installScript),
  "The native install prompt must be invoked directly from the install button click handler.");
assert.ok(/pwaButton\.addEventListener\("click", \(\) =>/.test(installScript),
  "The PWA install control must use a direct, non-delayed click handler.");
assert.ok(installScript.includes('widgetButton.id = "doriAndroidWidgetButton"'),
  "Android users must have a separate native widget-app action.");
assert.ok(installScript.includes("intent://install-widgets"),
  "The Android widget action must open the existing native app deep link.");
assert.ok(installScript.includes("isPwaInstalled"),
  "An already-installed PWA must not be offered for duplicate installation.");
const officialAndroidApkUrl = "https://github.com/Rockey-Jason/doldol-site/releases/latest/download/doldolsite-android.apk";
assert.ok(installScript.includes('const ANDROID_INSTALL_GUIDE_URL = new URL("android-install.html", document.baseURI).toString()'),
  "Android browser actions must route through the first-party safety and verification guide.");
assert.ok(installScript.includes('installDiagnostics.lastClickMode = "android-install-guide"') &&
          installScript.includes("window.location.assign(ANDROID_INSTALL_GUIDE_URL)"),
  "The Android install button must not immediately download an APK from the home-page origin.");
assert.ok(installScript.includes("const androidFallbackUrl = ANDROID_INSTALL_GUIDE_URL"),
  "The widget deep link must fall back to the safety guide when the native app is not installed.");
assert.ok(!installScript.includes("releases/download/android-v1.2.1/"),
  "The website installer must not pin an old APK release URL.");
assert.ok(installScript.includes("intent://install-widgets") &&
          installScript.includes("S.browser_fallback_url="),
  "The Android widget action must open the installed native app or fall back to its APK download.");
assert.ok(!installScript.includes("android-store-config.json") &&
          !installScript.includes("googlePlayEnabled === true"),
  "Direct APK installation must not be blocked by the unpublished Google Play listing.");
assert.equal(storeConfig.applicationId, "com.rockey.doldolsite",
  "The reserved Google Play package ID must remain stable for a future store release.");
assert.equal(storeConfig.googlePlayEnabled, false,
  "Google Play must remain disabled until a listing is actually published.");
assert.ok(androidInstallPage.includes(officialAndroidApkUrl),
  "The Android installer page must expose the latest signed APK release asset.");
assert.ok(androidInstallPage.includes("doldolsite-android-permissions.txt") &&
          androidInstallPage.includes("releases/latest"),
  "The Android installer must publish current packaged permissions and latest-release evidence.");
assert.ok(androidInstallPage.includes("공식 서명 Android") &&
          androidInstallPage.includes("로키 캘린더") &&
          androidInstallPage.includes("돌이신문"),
  "The Android installer page must identify the official app and both included widget providers.");
assert.ok(androidInstallPage.includes("보안 기능을 끄도록 안내하지 않습니다"),
  "The Android installer page must not instruct users to disable device security.");
assert.ok(serviceWorker.includes('scopedUrl("android-install.html")'),
  "The pending installation page must be included in the offline app shell.");
assert.ok(serviceWorker.includes('scopedUrl("js/pwa-install.js?v=20261227-safe-installer-guide-3")'),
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
assert.equal(serviceWorker.split("<\\/script>").length - 1, 3,
  "All three bootstrap script tags must escape their closing tag exactly once in JavaScript source.");

const androidBuildWorkflow = fs.readFileSync(".github/workflows/build-doldol-android.yml", "utf8");
const androidReleaseVerifier = fs.readFileSync("scripts/verify-android-release.sh", "utf8");
assert.ok(androidBuildWorkflow.includes("bash scripts/verify-android-release.sh"), "The release workflow must verify APK and AAB signatures before publication.");
assert.ok(serviceWorker.includes('const CACHE_NAME = "doldol-site-pwa-v120-home-safe-android-installer-guide-20261227"'), "Installer security changes must invalidate the previous PWA shell cache.");
assert.ok(androidBuildWorkflow.includes("doldolsite-android-checksums.txt") && androidBuildWorkflow.includes("doldolsite-android-verification.txt"), "The release must publish checksum and verification records.");
assert.ok(androidBuildWorkflow.includes("uses: actions/attest@v4"), "The signed APK and AAB must receive GitHub build provenance attestations.");
assert.ok(androidBuildWorkflow.includes("attestations: write") && androidBuildWorkflow.includes("id-token: write"), "The build must grant only the provenance action the required attestation permissions.");
assert.ok(androidReleaseVerifier.includes('verify --verbose --print-certs "$APK_PATH"'), "APK signature verification is required.");
assert.ok(androidReleaseVerifier.includes("KEYSTORE_CERT_SHA256") && androidReleaseVerifier.includes("APK_CERT_SHA256"), "The APK certificate must match the configured release keystore.");
assert.ok(androidReleaseVerifier.includes("jarsigner -verify") && androidReleaseVerifier.includes("unzip -tq"), "The AAB signature and archive must be verified.");
assert.ok(androidReleaseVerifier.includes("sha256sum --check"), "Published checksum records must be checked during the build.");
assert.ok(androidInstallPage.includes("doldolsite-android-verification.txt") && androidInstallPage.includes("doldolsite-android-checksums.txt") && androidInstallPage.includes("doldolsite-android-permissions.txt"), "The installer must link signed-build, checksum, and packaged-permission evidence.");
assert.ok(androidInstallPage.includes("Google Play Protect") && androidInstallPage.includes("Family Link"), "The installer must explain Play Protect and supervised-device restrictions.");

console.log("PWA static QA passed: Chromium install icons, browser PWA flow, direct signed Android APK installer, native widget deep link and APK fallback, security-safe widget instructions, service-worker cache and offline shell.");
