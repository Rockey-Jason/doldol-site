import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync("js/android-device-diagnostics.js", "utf8");
const context = vm.createContext({});
vm.runInContext(source, context, { filename: "android-device-diagnostics.js" });
const detect = context.DoldolAndroidDeviceDiagnostics?.detect;
const apiLevel = context.DoldolAndroidDeviceDiagnostics?.androidApiLevel;
assert.equal(typeof detect, "function", "Device diagnostics must expose a testable detector.");
assert.equal(typeof apiLevel, "function", "Android API mapping must be testable.");

const galaxyS20FE = detect({
  userAgent: "Mozilla/5.0 (Linux; Android 13; SM-G781N Build/TP1A) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 SamsungBrowser/27.0",
  screenWidth: 384,
  screenHeight: 854,
  devicePixelRatio: 2.75
});
assert.equal(galaxyS20FE.isAndroid, true);
assert.equal(galaxyS20FE.isSamsung, true);
assert.equal(galaxyS20FE.model, "SM-G781N");
assert.equal(galaxyS20FE.androidVersion, "13");
assert.equal(galaxyS20FE.sdkInt, 33);
assert.equal(galaxyS20FE.compatibility, "supported");
assert.equal(galaxyS20FE.screenWidth, 384);
assert.equal(galaxyS20FE.devicePixelRatio, 2.75);

const galaxyTab = detect({
  userAgent: "Mozilla/5.0 (Linux; Android 14; SM-X710 Build/UP1A) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36"
});
assert.equal(galaxyTab.isSamsung, true);
assert.equal(galaxyTab.model, "SM-X710");
assert.equal(galaxyTab.sdkInt, 34);
assert.equal(galaxyTab.compatibility, "supported");

const modelHiddenSamsung = detect({
  userAgent: "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/130.0.0.0 SamsungBrowser/26.0"
});
assert.equal(modelHiddenSamsung.isSamsung, true);
assert.equal(modelHiddenSamsung.model, "");
assert.equal(modelHiddenSamsung.compatibility, "supported");

const uaHintsSamsung = detect({
  userAgent: "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36",
  userAgentData: {
    platform: "Android",
    platformVersion: "14.0.0",
    model: "SM-S916N",
    architecture: "arm",
    bitness: "64",
    brands: [{ brand: "Chromium", version: "131" }]
  }
});
assert.equal(uaHintsSamsung.isSamsung, true);
assert.equal(uaHintsSamsung.model, "SM-S916N");
assert.equal(uaHintsSamsung.sdkInt, 34);
assert.equal(uaHintsSamsung.architecture, "arm");
assert.equal(uaHintsSamsung.bitness, "64");

const oldGalaxy = detect({
  userAgent: "Mozilla/5.0 (Linux; Android 5.1.1; SM-G900F Build/LMY48B) AppleWebKit/537.36 Chrome/90.0.0.0 Mobile Safari/537.36"
});
assert.equal(oldGalaxy.isSamsung, true);
assert.equal(oldGalaxy.sdkInt, 22);
assert.equal(oldGalaxy.compatibility, "unsupported");

const genericAndroid = detect({
  userAgent: "Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36"
});
assert.equal(genericAndroid.isAndroid, true);
assert.equal(genericAndroid.isSamsung, false);
assert.equal(genericAndroid.sdkInt, 31);
assert.equal(genericAndroid.compatibility, "supported");

const unknownAndroid = detect({ userAgent: "Mozilla/5.0 (Linux; Android; Mobile) AppleWebKit/537.36" });
assert.equal(unknownAndroid.isAndroid, true);
assert.equal(unknownAndroid.sdkInt, null);
assert.equal(unknownAndroid.compatibility, "unknown-version");

const desktop = detect({
  userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"
});
assert.equal(desktop.isAndroid, false);
assert.equal(desktop.compatibility, "not-android");

assert.equal(apiLevel("6.0"), 23);
assert.equal(apiLevel("7.1"), 25);
assert.equal(apiLevel("8.1"), 27);
assert.equal(apiLevel("12.1"), 32);
assert.equal(apiLevel("16.0"), 36);

console.log("Android device diagnostics QA passed: Samsung phones/tablets, hidden model fallback, UA Client Hints, minimum SDK, common Android, unknown UA and non-Android.");
