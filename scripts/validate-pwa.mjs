import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const manifest = JSON.parse(fs.readFileSync("manifest.json", "utf8"));
const homepage = fs.readFileSync("index.html", "utf8");
const serviceWorker = fs.readFileSync("sw.js", "utf8");
const installScript = fs.readFileSync("js/pwa-install.js", "utf8");

assert.ok(manifest.id, "The PWA must declare a stable app id.");
assert.ok(manifest.name && manifest.short_name, "The PWA must declare its full and short names.");
assert.ok(manifest.start_url && manifest.scope, "The PWA must declare its launch URL and scope.");
assert.equal(manifest.display, "standalone", "The PWA must launch in its own app window.");
assert.equal(manifest.prefer_related_applications, false,
  "The PWA must prefer browser installation over a related native app.");

const requiredIcons = [
  { size: "1536x1536", width: 1536, height: 1536 }
];
for (const required of requiredIcons) {
  const icon = (manifest.icons || []).find((item) =>
    item.sizes && item.sizes.split(" ").includes(required.size) &&
    item.type === "image/png" && (item.purpose || "any").split(" ").includes("any")
  );
  assert.ok(icon, "The manifest must provide an any-purpose PNG icon at " + required.size + ".");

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

assert.ok(homepage.includes('<link rel="manifest" href="manifest.json">'),
  "The homepage must link the PWA manifest.");
assert.ok(homepage.includes("js/pwa-install.js"),
  "The homepage must load the install button and browser-specific installation guide.");
assert.ok(homepage.includes("pwa-install.js?v=20261225-native-widget-install-1"),
  "The homepage must use the cache-busted Android installer script.");
assert.ok(installScript.includes('button.textContent = isAndroidBrowser() ? "앱 설치하기" : "앱 설치";'),
  "Android users must see the app installer button label.");
assert.ok(installScript.includes('(isStandalone() && !isAndroidBrowser()) || isNativeAndroidApp()'),
  "Android standalone PWA users must still be able to open the native installer.");
assert.ok(homepage.includes('navigator.serviceWorker.register("sw.js", { scope: "./" })'),
  "The homepage must register the scoped service worker.");

assert.ok(installScript.includes("intent://install-widgets"),
  "Android install button must open the native app's widget setup deep link.");
assert.ok(installScript.includes("releases/latest/download/doldolsite-android.apk"),
  "Android install button must fall back to the signed app release APK.");
assert.ok(installScript.includes("browser_fallback_url"),
  "Android app intent must provide an APK download fallback.");
assert.ok(installScript.includes('window.addEventListener("beforeinstallprompt"'),
  "The install UI must listen for the browser install prompt.");
assert.ok(installScript.includes("promptEvent.prompt()"),
  "The install button must invoke the browser-controlled installation prompt.");
assert.ok(installScript.includes("홈 화면에 추가"),
  "The install guide must explain the browser fallback when no prompt is available.");
assert.ok(fs.existsSync("offline.html"),
  "The PWA must include its offline fallback page.");

assert.match(serviceWorker, /const CACHE_NAME = "doldol-site-pwa-v\d+-[^"]+";/,
  "The service-worker cache must have a versioned name.");
for (const required of [
  'scopedUrl("manifest.json")',
  'scopedUrl("rockeysite-icon-3.png?v=20261214-original-art")',
  'scopedUrl("offline.html")',
  'caches.match(scopedUrl("offline.html"))'
]) {
  assert.ok(serviceWorker.includes(required), "The service worker is missing a required app-shell/offline entry: " + required);
}

new vm.Script(installScript, { filename: "js/pwa-install.js" });
new vm.Script(serviceWorker, { filename: "sw.js" });
assert.equal(serviceWorker.split("<\\\\/script>").length - 1, 0,
  "Injected script tags must not contain a doubled backslash before the closing slash.");
assert.equal(serviceWorker.split("<\\/script>").length - 1, 3,
  "All three bootstrap script tags must escape their closing tag exactly once in JavaScript source.");

console.log("PWA QA passed: manifest, stable app identity, original high-resolution PNG icon, install prompt, service-worker registration and offline fallback.");
