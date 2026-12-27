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
const main = read("android/app/src/main/java/com/rockey/doldolsite/MainActivity.java");
const sessionStore = read("android/app/src/main/java/com/rockey/doldolsite/WidgetSessionStore.java");
const bridge = read("android/app/src/main/java/com/rockey/doldolsite/WidgetAuthBridge.java");
const uiUpdater = read("android/app/src/main/java/com/rockey/doldolsite/WidgetUiUpdater.java");
const installPage = read("android-install.html");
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
assert.ok(appGradle.includes("applicationIdSuffix '.debug'"));
assert.ok(sessionStore.includes("AndroidKeyStore"));
assert.ok(sessionStore.includes("AES/GCM/NoPadding"));
assert.ok(sessionStore.includes("SESSION_REVISION"));
assert.ok(sessionStore.includes("clearAndRun"));
assert.ok(sessionStore.includes("publishIfCurrent"));
assert.ok(sessionStore.includes("saveRefreshedSession"));
assert.ok(appGradle.includes("androidx.webkit:webkit:1.15.0"));
assert.ok(main.includes("WebViewCompat.addWebMessageListener"));
assert.ok(main.includes("WebViewFeature.WEB_MESSAGE_LISTENER"));
assert.ok(main.includes('Collections.singleton("https://" + SITE_HOST)'));
assert.ok(main.includes("!isMainFrame || !isFirstPartySiteOrigin(sourceOrigin)"));
assert.ok(main.includes("!isFirstPartySiteUrl(view.getUrl())"));
assert.doesNotMatch(main, /addJavascriptInterface|@JavascriptInterface/);
assert.doesNotMatch(bridge, /@JavascriptInterface|android\.webkit\.JavascriptInterface/);
assert.ok(bridge.includes("rawSession.length() > 32768"));
assert.ok(bridge.includes("accessToken.length() > 8192"));
assert.ok(bridge.includes("WidgetUiUpdater.showSignedOut(appContext)"));
assert.ok(bridge.includes("clearAndRun(appContext"));
assert.ok(bridge.includes('remove("selected_room_id")'));
assert.ok(bridge.includes('remove("selected_room_name")'));
assert.ok(bridge.includes("WidgetSessionStore.publishIfCurrent(context, expectedSessionRevision"));
assert.ok(worker.includes("WidgetSessionStore.getRevision(context)"));
assert.ok(worker.includes("WidgetSessionStore.publishIfCurrent"));
assert.ok(worker.includes("WidgetUiUpdater.failureSnapshot(context)"));
assert.ok(uiUpdater.includes("NET_CAPABILITY_VALIDATED"));
assert.ok(uiUpdater.includes("인터넷 연결을 확인한 뒤 새로고침해 주세요."));
assert.ok(uiUpdater.includes("WidgetWorkScheduler.enqueueFollowUp(context)"));
assert.ok(calendarProvider.includes("WidgetUiUpdater.requestRefresh(context)"));
assert.ok(newsProvider.includes("WidgetUiUpdater.requestRefresh(context)"));
assert.ok(repository.includes("캘린더를 불러오지 못했어요."));
assert.ok(repository.includes("saveRefreshedSession("));
assert.ok(repository.includes("expectedSessionRevision"));
assert.ok(repository.includes("saveRoomName(context, roomId, snapshot.roomName, expectedSessionRevision)"));
assert.ok(!repository.includes("방금 업데이트"));
assert.ok(!calendarLayout.includes("2026년 12월"));
assert.ok(calendarLayout.includes('android:text="현재 날짜를 불러오는 중"'));
assert.ok(calendarPreview.includes("월간 일정 미리보기"));
assert.ok(calendarPreview.includes("예시 일정"));
assert.ok(!calendarPreview.includes("2026년 12월"));
assert.ok(!calendarPreview.includes("방금 업데이트"));
assert.ok(newsPreview.includes("예시 기사 제목"));
assert.ok(newsPreview.includes("위젯을 추가하면 최신 기사와 요약이 표시됩니다."));
assert.ok(installPage.includes("PWA 웹앱"));
assert.ok(installPage.includes("com.rockey.doldolsite"));
assert.ok(main.includes("isFirstPartySiteUri"));
assert.ok(main.includes("handleWidgetSetupIntent"));
assert.ok(main.includes("scheduleWidgetPinFlow"));
assert.ok(worker.includes("WidgetDataRepository.load(context, sessionRevision)"));
assert.ok(repository.includes("load(Context context, long expectedSessionRevision)"));
assert.ok(repository.includes("saveRefreshedSession("));
assert.ok(sessionStore.includes("expectedRevision"));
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
assert.ok(newsPreview.includes("예시 기사 제목 · 돌이신문"));
assert.ok(newsPreview.includes("위젯을 추가하면 최신 기사와 요약이 표시됩니다."));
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
assert.ok(calendarScript.includes('DoriWidgetBridge?.postMessage?.(JSON.stringify({type:"setCalendarRoom"'));
assert.ok(calendarScript.includes('new URLSearchParams(window.location.search).get("date")'));
assert.ok(reader.includes('get("news_number")'));
assert.ok(!repository.toLowerCase().includes("service_role"));

console.log("Android widget static validation passed.");
