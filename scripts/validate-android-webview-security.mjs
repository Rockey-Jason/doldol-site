import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const manifest = readFileSync("android/app/src/main/AndroidManifest.xml", "utf8");
const gradle = readFileSync("android/app/build.gradle", "utf8");
const activity = readFileSync("android/app/src/main/java/com/rockey/doldolsite/MainActivity.java", "utf8");
const bridge = readFileSync("android/app/src/main/java/com/rockey/doldolsite/WidgetAuthBridge.java", "utf8");

const permissions = [...manifest.matchAll(/<uses-permission\\s+android:name="([^"]+)"/g)]
  .map((match) => match[1])
  .sort();
assert.deepEqual(permissions, [
  "android.permission.ACCESS_NETWORK_STATE",
  "android.permission.INTERNET"
], "The source manifest must request only network access needed by the app.");

assert.match(manifest, /android:allowBackup="false"/);
assert.match(manifest, /android:usesCleartextTraffic="false"/);
assert.ok(gradle.includes('implementation "androidx.webkit:webkit:1.18.0"'));
assert.ok(gradle.includes("versionCode 6"));
assert.ok(gradle.includes("versionName '1.2.2'"));

assert.ok(activity.includes("WebViewCompat.addWebMessageListener"));
assert.ok(activity.includes("WebViewFeature.WEB_MESSAGE_LISTENER"));
assert.ok(activity.includes('Collections.singleton("https://" + SITE_HOST)'));
assert.ok(activity.includes("!isMainFrame || !isFirstPartySiteOrigin(sourceOrigin)"));
assert.ok(activity.includes("!isFirstPartySiteUrl(view.getUrl())"));
assert.ok(activity.includes("WebSettings.MIXED_CONTENT_NEVER_ALLOW"));
assert.ok(activity.includes("settings.setSafeBrowsingEnabled(true)"));
assert.ok(activity.includes("settings.setAllowFileAccess(false)"));
assert.ok(activity.includes("cookies.setAcceptThirdPartyCookies(webView, false)"));
assert.doesNotMatch(activity, /addJavascriptInterface|@JavascriptInterface/);
assert.doesNotMatch(bridge, /@JavascriptInterface|android\\.webkit\\.JavascriptInterface/);
assert.ok(bridge.includes("rawSession.length() > 32768"));
assert.ok(bridge.includes("accessToken.length() > 8192"));
assert.ok(bridge.includes('safeName.replaceAll("[\\\\p{Cntrl}]", "")'));

console.log("Android security static QA passed: least-privilege source permissions, backup/cleartext protections, exact-origin and path-locked top-frame messaging, no legacy all-frame JavaScript bridge, safe browsing, third-party cookies disabled, and bounded session input.");
