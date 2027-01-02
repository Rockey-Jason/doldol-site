import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (path) => {
  const full = new URL(path, root);
  assert.ok(existsSync(full), "Missing required widget file: " + path);
  return readFileSync(full, "utf8");
};

const manifest = read("android/app/src/main/AndroidManifest.xml");
const appGradle = read("android/app/build.gradle");
const installer = read("android-install.html");
const main = read("android/app/src/main/java/com/rockey/doldolsite/MainActivity.java");
const sessionStore = read("android/app/src/main/java/com/rockey/doldolsite/WidgetSessionStore.java");
const bridge = read("android/app/src/main/java/com/rockey/doldolsite/WidgetAuthBridge.java");
const repository = read("android/app/src/main/java/com/rockey/doldolsite/WidgetDataRepository.java");
const worker = read("android/app/src/main/java/com/rockey/doldolsite/WidgetRefreshWorker.java");
const calendarProvider = read("android/app/src/main/java/com/rockey/doldolsite/CalendarWidgetProvider.java");
const pinCoordinator = read("android/app/src/main/java/com/rockey/doldolsite/WidgetPinCoordinator.java");
const newsProvider = read("android/app/src/main/java/com/rockey/doldolsite/NewsWidgetProvider.java");
const calendarInfo = read("android/app/src/main/res/xml/calendar_widget_info.xml");
const calendarLayout = read("android/app/src/main/res/layout/widget_calendar.xml");
const newsLayout = read("android/app/src/main/res/layout/widget_news.xml");
const calendarPreview = read("android/app/src/main/res/layout/widget_calendar_preview.xml");
const calendarPreviewFallback = read("android/app/src/main/res/drawable/widget_calendar_preview_fallback.xml");
const calendarDayNormal = read("android/app/src/main/res/drawable/widget_calendar_day_normal.xml");
const calendarDayToday = read("android/app/src/main/res/drawable/widget_calendar_day_today.xml");
const newsInfo = read("android/app/src/main/res/xml/news_widget_info.xml");
const newsPreview = read("android/app/src/main/res/layout/widget_news_preview.xml");
const newsPreviewFallback = read("android/app/src/main/res/drawable/widget_news_preview_fallback.xml");
const calendarScript = read("js/rockey-shared-calendar.js");
const reader = read("readingrockeynews.html");

assert.ok(manifest.includes("CalendarWidgetProvider"));
assert.ok(manifest.includes("NewsWidgetProvider"));
assert.ok(manifest.includes('android:name=".CalendarWidgetProvider"'));
assert.ok(manifest.includes('android:name=".NewsWidgetProvider"'));
assert.match(manifest, /android:exported="true"/);
assert.match(manifest, /android:label="로키 캘린더 위젯"/);
assert.match(manifest, /android:label="돌이신문 위젯"/);
assert.equal(manifest.split("android.appwidget.action.APPWIDGET_UPDATE").length - 1, 2);
assert.ok(manifest.includes("@xml/calendar_widget_info"));
assert.ok(manifest.includes('android:scheme="doldolsite"'));
assert.ok(manifest.includes('android:host="install-widgets"'));
assert.ok(manifest.includes("@xml/news_widget_info"));
assert.ok(appGradle.includes("androidx.work:work-runtime:2.11.2"));
assert.ok(appGradle.includes("androidx.webkit:webkit:1.15.0"));
assert.match(appGradle, /minSdk 23/);
assert.ok(appGradle.includes("applicationIdSuffix '.debug'"));
assert.ok(sessionStore.includes("AndroidKeyStore"));
assert.ok(sessionStore.includes("AES/GCM/NoPadding"));
assert.doesNotMatch(bridge, /@JavascriptInterface/);
assert.doesNotMatch(main, /addJavascriptInterface/);
assert.ok(main.includes("WebViewCompat.addWebMessageListener"));
assert.ok(main.includes("WebViewFeature.WEB_MESSAGE_LISTENER"));
assert.ok(main.includes('Collections.singleton("https://rockey-jason.github.io")'));
assert.ok(main.includes("!isMainFrame"));
assert.ok(main.includes("isTrustedWidgetBridgeOrigin(sourceOrigin)"));
assert.ok(main.includes("isFirstPartySiteUrl(view.getUrl())"));
assert.ok(bridge.includes('case "getSession"'));
assert.ok(bridge.includes('case "updateSession"'));
assert.ok(bridge.includes('case "clearSession"'));
assert.ok(bridge.includes('case "setCalendarRoom"'));
assert.ok(main.includes("isFirstPartySiteUri"));
assert.ok(main.includes("handleWidgetSetupIntent"));
assert.ok(main.includes("scheduleWidgetPinFlow"));
assert.ok(main.includes("WIDGET_AUTO_RETRY_KEY"));
assert.ok(main.includes("WIDGET_AUTO_RETRY_INTERVAL_MS"));
assert.ok(main.includes("WidgetPinCoordinator.hasMissingWidgets(this)"));
assert.ok(main.includes('"doldolsite".equals(scheme)'));
assert.ok(pinCoordinator.includes("static boolean hasMissingWidgets(Context context)"));
assert.ok(!installer.includes('id="widget-setup-retry"'));
assert.ok(!installer.includes('href="doldolsite://install-widgets"'));
assert.ok(installer.includes('id="apk-download"'));
assert.ok(installer.includes("공식 스토어 배포 준비 중"));
assert.ok(installer.includes("보안 설정을 바꿔 설치해야 하는 외부 APK를 제공하지 않아요."));
assert.ok(installer.includes("웹사이트를 홈 화면에 추가하는 PWA와 Android 위젯은 서로 달라요."));
assert.ok(appGradle.includes("versionCode 7"));
assert.ok(appGradle.includes("versionName '1.2.3'"));
assert.ok(worker.includes("WidgetDataRepository.load"));
assert.ok(repository.includes("rockey_calendar_events_for_range"));
assert.ok(repository.includes("loadMonthEvents"));
assert.ok(repository.includes("rangeEndCalendar.add(Calendar.MONTH, 1)"));
assert.ok(repository.includes("rockey_calendar_event_occurrence_overrides"));
assert.ok(repository.includes("rockey_news?select=news_number,rockey_news"));
assert.ok(repository.includes("recurrence_weekdays"));
assert.ok(calendarProvider.includes("FLAG_IMMUTABLE"));
assert.ok(pinCoordinator.includes("requestPinAppWidget"));
assert.ok(pinCoordinator.includes("updatePickerPreviews"));
assert.ok(pinCoordinator.includes("setWidgetPreview"));
assert.ok(pinCoordinator.includes("EXTRA_APPWIDGET_PREVIEW"));
assert.ok(pinCoordinator.includes("PREVIEW_RETRY_WINDOW_MS"));
assert.ok(main.includes("WidgetPinCoordinator.updatePickerPreviews(this)"));
assert.ok(pinCoordinator.includes("isRequestPinAppWidgetSupported"));
assert.ok(pinCoordinator.includes("ACTION_CALENDAR_PINNED"));
assert.ok(pinCoordinator.includes("ACTION_WIDGETS_PINNED"));
assert.ok(calendarProvider.includes("DAY_CELL_IDS"));
assert.ok(calendarProvider.includes("upcomingEvents"));
assert.ok(newsProvider.includes("readingrockeynews.html"));
assert.ok(newsProvider.includes("?news_number="));
assert.ok(calendarInfo.includes('android:resizeMode="horizontal|vertical"'));
assert.ok(calendarInfo.includes('android:widgetCategory="home_screen"'));
assert.ok(calendarInfo.includes('android:previewLayout="@layout/widget_calendar_preview"'));
assert.ok(calendarInfo.includes('android:previewImage="@drawable/widget_calendar_preview_fallback"'));
assert.ok(calendarPreviewFallback.includes("<vector"));
assert.ok(calendarPreview.includes("돌이사이트 주간 회의"));
assert.ok(calendarPreview.includes("다가오는 7일 일정"));
assert.ok(calendarInfo.includes('android:description="@string/widget_calendar_description"'));
assert.ok(calendarInfo.includes('android:minHeight="340dp"'));
assert.ok(newsInfo.includes('android:resizeMode="horizontal|vertical"'));
assert.ok(newsInfo.includes('android:widgetCategory="home_screen"'));
assert.ok(newsInfo.includes('android:previewLayout="@layout/widget_news_preview"'));
assert.ok(newsInfo.includes('android:previewImage="@drawable/widget_news_preview_fallback"'));
assert.ok(newsPreviewFallback.includes("<vector"));
assert.ok(newsPreview.includes("제 1회 돌이신문"));
assert.ok(newsPreview.includes("주요 업데이트"));
assert.ok(newsInfo.includes('android:description="@string/widget_news_description"'));

for (const [name, layout] of [
  ["calendar widget", calendarLayout],
  ["calendar picker preview", calendarPreview],
  ["news widget", newsLayout],
  ["news picker preview", newsPreview]
]) {
  assert.doesNotMatch(layout, /<\/?View\b/,
    name + " must not use generic android.view.View, which RemoteViews cannot inflate on older Android launchers.");
}

const dayCellIds = calendarLayout
  .split("@+id/calendarDay")
  .slice(1)
  .map((entry) => Number(entry.match(/^\d+/)?.[0]));
assert.deepEqual(dayCellIds, Array.from({ length: 42 }, (_, index) => index));
assert.ok(calendarLayout.includes('android:id="@+id/widgetAgendaTitle"'));
assert.ok(calendarDayNormal.includes("<shape"));
assert.ok(calendarDayToday.includes("#E9C879"));
assert.ok(calendarScript.includes("__doriWidgetBridge"));
assert.ok(calendarScript.includes("dori-widget-bridge-ready"));
assert.ok(calendarScript.includes('call("setCalendarRoom"'));
assert.ok(calendarScript.includes('new URLSearchParams(window.location.search).get("date")'));
assert.ok(reader.includes('get("news_number")'));
assert.ok(!repository.toLowerCase().includes("service_role"));

console.log("Android widget static validation passed.");
