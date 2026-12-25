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
assert.ok(iconEntries.length >= 1, "The PWA manifest must provide its original high-resolution launcher icon.");
for (const entry of iconEntries) {
  assert.ok(entry.src.includes(originalIcon), "Every PWA launcher icon must use the original Dori artwork.");
  assert.equal(entry.type, "image/png", "PWA icon must be declared as PNG.");
}
assert.ok(serviceWorker.includes(originalIcon), "The service worker must precache the original app artwork.");
assert.match(serviceWorker, /const CACHE_NAME = "doldol-site-pwa-v\d+-[^"]+";/,
  "Replacing the icon must be paired with a versioned app-shell cache.");
assert.ok(!adaptive.includes("rockeysite_icon.jpg") && !legacy.includes("rockeysite_icon.jpg"),
  "The damaged legacy JPG must never be used by Android launcher resources.");
const installedVersionCode = Number(gradle.match(/versionCode\s+(\d+)/)?.[1] || 0);
assert.ok(installedVersionCode >= 3 && gradle.includes("versionName '1.1.0'"),
  "The Android widget release must use a new installable app version.");
assert.ok(gradle.includes("signingConfigs") && !gradle.includes("DOLDOL_KEYSTORE_BASE64"),
  "Release signing must read the local build environment, without embedding private signing material.");

console.log("ANDROID BRANDING QA PASSED: original PNG, launcher, round icon, PWA manifest, splash screen and cache references.");
