import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const read = (path) => {
  assert.ok(existsSync(path), "Missing web widget file: " + path);
  return readFileSync(path, "utf8");
};

const dashboard = read("web-widgets.html");
const calendarPage = read("rockey-calendar.html");
const calendarRuntime = read("js/rockey-shared-calendar.js");
const newspaperPage = read("rockeynews.html");
const homepage = read("index.html");
const manifest = JSON.parse(read("manifest.json"));
const serviceWorker = read("sw.js");
const installPage = read("android-install.html");

assert.ok(dashboard.includes('src="./rockey-calendar.html?embed=web-widget"'));
assert.ok(dashboard.includes('src="./rockeynews.html?embed=web-widget"'));
assert.ok(dashboard.includes('title="로키 캘린더 웹 위젯"'));
assert.ok(dashboard.includes('title="돌이신문 웹 위젯"'));
assert.ok(dashboard.includes("앱 설치 파일을 내려받지 않아도 돼요"));
assert.ok(dashboard.includes("브라우저만으로는 Android 홈 화면의 위젯 선택기에"));
assert.ok(dashboard.includes("AppWidgetProvider"));

assert.ok(calendarPage.includes('get("embed") === "web-widget"'));
assert.ok(calendarPage.includes("web-widget-embed"));
assert.ok(calendarPage.includes('get("embed") === "web-widget"'));
assert.ok(calendarRuntime.includes("로그인이 필요해요."));
assert.ok(calendarRuntime.includes('link.target="_top"'));
assert.ok(calendarRuntime.includes('link.href="./login.html"'));
assert.ok(calendarRuntime.includes('state.rooms[0]') || calendarRuntime.includes("const next=(preferredId&&orderedRooms.find"));
assert.ok(newspaperPage.includes('get("embed") === "web-widget"'));
assert.ok(newspaperPage.includes("web-widget-embed"));
assert.ok(newspaperPage.includes("웹위젯로그인안내표시"));
assert.ok(newspaperPage.includes('login.target = "_top"'));

assert.ok(homepage.includes('<a href="./web-widgets.html">돌이사이트 웹 위젯</a>'));
assert.ok(manifest.shortcuts.some((shortcut) => shortcut.url === "./web-widgets.html"));
assert.ok(serviceWorker.includes('scopedUrl("web-widgets.html")'));
assert.ok(serviceWorker.includes('scopedUrl("rockey-calendar.html?embed=web-widget")'));
assert.ok(serviceWorker.includes('scopedUrl("rockeynews.html?embed=web-widget")'));
assert.ok(installPage.includes('href="./web-widgets.html"'));
assert.ok(installPage.includes("APK 없이 웹 위젯 바로 사용하기"));

assert.ok(!dashboard.includes("doldolsite-android.apk"));
assert.ok(!dashboard.includes("intent://"));
assert.ok(!dashboard.includes("Install unknown apps"));
assert.ok(!dashboard.includes("알 수 없는 앱 설치 허용"));

console.log("Web widget QA passed: calendar/news embeds, existing account/session path, PWA shortcut, offline shell routes, and no APK sideload guidance.");
