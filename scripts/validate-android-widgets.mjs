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
const repository = read("android/app/src/main/java/com/rockey/doldolsite/WidgetDataRepository.java");
const worker = read("android/app/src/main/java/com/rockey/doldolsite/WidgetRefreshWorker.java");
const calendarProvider = read("android/app/src/main/java/com/rockey/doldolsite/CalendarWidgetProvider.java");
const newsProvider = read("android/app/src/main/java/com/rockey/doldolsite/NewsWidgetProvider.java");
const calendarInfo = read("android/app/src/main/res/xml/calendar_widget_info.xml");
const calendarLayout = read("android/app/src/main/res/layout/widget_calendar.xml");
const calendarProviderLayout = read("android/app/src/main/java/com/rockey/doldolsite/CalendarWidgetProvider.java");
const newsInfo = read("android/app/src/main/res/xml/news_widget_info.xml");
const calendarScript = read("js/rockey-shared-calendar.js");
const reader = read("readingrockeynews.html");

assert.match(manifest, /CalendarWidgetProvider/);
assert.match(manifest, /NewsWidgetProvider/);
assert.match(manifest, /@xml\/calendar_widget_info/);
assert.match(manifest, /@xml\/news_widget_info/);
assert.match(appGradle, /androidx\.work:work-runtime:2\.11\.2/);
assert.match(appGradle, /applicationIdSuffix '\.debug'/);
assert.match(sessionStore, /AndroidKeyStore/);
assert.match(sessionStore, /AES\/GCM\/NoPadding/);
assert.match(bridge, /@JavascriptInterface/);
assert.match(main, /addJavascriptInterface\(new WidgetAuthBridge/);
assert.match(main, /isFirstPartySiteUri/);
assert.match(worker, /WidgetDataRepository\.load/);
assert.match(repository, /rockey_calendar_events_for_range/);
assert.match(repository, /loadMonthEvents/);
assert.match(repository, /Calendar\.MONTH, 1/);
assert.match(repository, /rockey_calendar_event_occurrence_overrides/);
assert.match(repository, /rockey_news\?select=news_number,rockey_news/);
assert.match(repository, /recurrence_weekdays/);
assert.match(calendarProvider, /FLAG_IMMUTABLE/);
assert.match(newsProvider, /readingrockeynews\.html/);
assert.match(newsProvider, /\?news_number=/);
assert.match(calendarInfo, /android:resizeMode="horizontal\|vertical"/);
assert.match(newsInfo, /android:resizeMode="horizontal\|vertical"/);
assert.match(calendarScript, /DoriWidgetBridge\?\.setCalendarRoom/);
assert.match(reader, /get\("news_number"\)/);
assert.doesNotMatch(repository, /service_role/i);

console.log("Android widget static validation passed.");
