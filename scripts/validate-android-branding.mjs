import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => fs.readFileSync(path, "utf8");
const appManifest = read("android/app/src/main/AndroidManifest.xml");
const adaptive = read("android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml");
const adaptiveRound = read("android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml");
const legacy = read("android/app/src/main/res/mipmap/ic_launcher.xml");
const legacyRound = read("android/app/src/main/res/mipmap/ic_launcher_round.xml");
const splash = read("android/app/src/main/res/values-v31/styles.xml");
const baseSplash = read("android/app/src/main/res/drawable/dori_launch_background.xml");
const baseTheme = read("android/app/src/main/res/values/styles.xml");
const manifest = JSON.parse(read("manifest.json"));
const serviceWorker = read("sw.js");
const gradle = read("android/app/build.gradle");
const originalIcon = "rockeysite-icon-3.png";
const androidIcon = "android/app/src/main/res/drawable-nodpi/dori_original_icon.png";

assert.ok(fs.existsSync(originalIcon), "The original high-resolution site icon must exist.");
assert.ok(fs.existsSync(androidIcon), "Android must contain the exact original icon as a dedicated resource.");
const png = fs.readFileSync(androidIcon);
assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], "Android icon resource must be a valid PNG.");
const width = png.readUInt32BE(16);
const height = png.readUInt32BE(20);
assert.equal(width, height, "The original app icon must be square.");
assert.ok(width >= 512, "The app icon must be high-resolution enough for modern launchers.");
assert.ok(png.equals(fs.readFileSync(originalIcon)), "Android and PWA must use byte-identical original artwork.");

assert.ok(appManifest.includes('android:icon="@mipmap/ic_launcher"'), "AndroidManifest must use the restored launcher icon.");
assert.ok(appManifest.includes('android:roundIcon="@mipmap/ic_launcher_round"'), "AndroidManifest must use the restored round launcher icon.");
for (const [name, source] of [["adaptive icon", adaptive], ["round adaptive icon", adaptiveRound]]) {
  assert.ok(source.includes('@drawable/dori_original_icon'), name + " must use the original raster asset.");
  assert.ok(source.includes('@color/launcher_background'), name + " must use the Dori navy background.");
}
for (const [name, source] of [["legacy icon", legacy], ["legacy round icon", legacyRound]]) {
  assert.ok(source.includes('@drawable/dori_original_icon'), name + " must use the original raster asset.");
}
assert.ok(splash.includes("android:windowSplashScreenAnimatedIcon") && splash.includes("@drawable/dori_original_icon"),
  "Android 12+ system splash screen must show the original app artwork.");
assert.ok(splash.includes("android:windowSplashScreenBackground") && splash.includes("@color/launcher_background"),
  "Android 12+ splash screen must use the Dori navy background.");
assert.ok(baseSplash.includes("@color/launcher_background"), "Older Android launch windows must retain the Dori navy background.");
assert.ok(baseTheme.includes("@drawable/dori_launch_background"), "The base Android theme must apply the app launch background.");

const iconEntries = manifest.icons || [];
const iconGenerator = read("scripts/generate-pwa-icons.py");
const pwaIconFiles = [
  { path: originalIcon, size: "1536x1536", width, height },
  { path: "pwa-icons/rockeysite-icon-192.png", size: "192x192", width: 192, height: 192 },
  { path: "pwa-icons/rockeysite-icon-512.png", size: "512x512", width: 512, height: 512 }
];
const iconPath = value => String(value || "").split("?", 1)[0].replace(/^\.\//, "");
assert.ok(iconEntries.length >= pwaIconFiles.length,
  "The PWA manifest must provide 192px, 512px and original high-resolution launcher icons.");
assert.ok(iconGenerator.includes('SOURCE = ROOT / "rockeysite-icon-3.png"') &&
          iconGenerator.includes("Image.Resampling.LANCZOS"),
  "Generated PWA icon sizes must be derived from the approved original Dori artwork.");

for (const expected of pwaIconFiles) {
  const entry = iconEntries.find(item => iconPath(item.src) === expected.path);
  assert.ok(entry, "The PWA manifest must include " + expected.path + ".");
  assert.equal(entry.sizes, expected.size, "PWA launcher icon size declaration must match " + expected.path + ".");
  assert.equal(entry.type, "image/png", "PWA icon must be declared as PNG.");
  assert.ok((entry.purpose || "any").split(/\s+/).includes("any"),
    "PWA icon must support its standard launcher purpose: " + expected.path);

  assert.ok(fs.existsSync(expected.path), "Generated PWA icon file must exist: " + expected.path);
  const asset = fs.readFileSync(expected.path);
  assert.deepEqual([...asset.subarray(0, 8)],
    [137, 80, 78, 71, 13, 10, 26, 10],
    "PWA launcher icon must be a valid PNG: " + expected.path);
  assert.equal(asset.readUInt32BE(16), expected.width,
    "PWA launcher icon width is incorrect: " + expected.path);
  assert.equal(asset.readUInt32BE(20), expected.height,
    "PWA launcher icon height is incorrect: " + expected.path);
}

assert.ok(serviceWorker.includes(originalIcon), "The service worker must precache the original app artwork.");
assert.ok(serviceWorker.includes("pwa-icons/rockeysite-icon-192.png") &&
          serviceWorker.includes("pwa-icons/rockeysite-icon-512.png"),
  "The service worker must precache the generated PWA icon sizes.");
assert.match(serviceWorker, /const CACHE_NAME = "doldol-site-pwa-v\d+-[^"]+";/,
  "Replacing the icon must be paired with a versioned app-shell cache.");
assert.ok(!adaptive.includes("rockeysite_icon.jpg") && !legacy.includes("rockeysite_icon.jpg"),
  "The damaged legacy JPG must never be used by Android launcher resources.");
const installedVersionCode = Number(gradle.match(/versionCode\s+(\d+)/)?.[1] || 0);
assert.ok(installedVersionCode >= 6 && gradle.includes("versionName '1.2.2'"),
  "The Android widget release must use a new installable app version that upgrades existing installs.");
assert.ok(gradle.includes("signingConfigs") && !gradle.includes("DOLDOL_KEYSTORE_BASE64"),
  "Release signing must read the local build environment, without embedding private signing material.");

console.log("ANDROID BRANDING QA PASSED: original PNG, launcher, round icon, original-derived 192px/512px PWA icons, splash screen and offline cache references.");
