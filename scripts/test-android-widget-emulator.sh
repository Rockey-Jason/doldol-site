#!/usr/bin/env bash
set -Eeuo pipefail

PACKAGE="com.rockey.doldolsite"
APK_PATH="${1:-doldolsite-android.apk}"
API_LEVEL="${ANDROID_API_LEVEL:-unknown}"
SCREENSHOT="doldol-widget-home-api${API_LEVEL}.png"
RESULT="doldol-widget-test-api${API_LEVEL}.txt"
PAGE_REPORT="doldol-widget-pages-api${API_LEVEL}.txt"

exec > >(tee "$RESULT") 2>&1

fail() {
  echo "FAIL: $*" >&2
  adb logcat -d -t 1800 > "doldol-logcat-api${API_LEVEL}.txt" || true
  adb shell dumpsys appwidget > "doldol-appwidget-api${API_LEVEL}.txt" || true
  adb shell dumpsys package "$PACKAGE" > "doldol-package-api${API_LEVEL}.txt" || true
  adb shell dumpsys activity activities > "doldol-activity-api${API_LEVEL}.txt" || true
  adb shell uiautomator dump /sdcard/doldol-widget-failure-ui.xml >/dev/null 2>&1 || true
  adb pull /sdcard/doldol-widget-failure-ui.xml "doldol-widget-failure-ui-api${API_LEVEL}.xml" >/dev/null 2>&1 || true
  adb exec-out screencap -p > "doldol-widget-failure-api${API_LEVEL}.png" || true
  echo "--- Relevant Android logcat ---"
  grep -Ei "WidgetPin|AndroidRuntime|FATAL EXCEPTION|AppWidget|Launcher|ActivityTaskManager|SecurityException|IllegalStateException" "doldol-logcat-api${API_LEVEL}.txt" | tail -120 || true
  echo "--- AppWidgetService diagnostics ---"
  cat "doldol-appwidget-api${API_LEVEL}.txt" || true
  exit 1
}

echo "=== Doldol Site Android widget runtime test ==="
echo "API level: $API_LEVEL"
echo "APK: $APK_PATH"
test -s "$APK_PATH" || fail "Release APK file is missing or empty."

adb wait-for-device
adb shell input keyevent KEYCODE_WAKEUP || true
adb shell wm dismiss-keyguard || true
adb shell settings put system accelerometer_rotation 0 || true

echo "[1/7] Installing signed release APK"
adb install -r "$APK_PATH"
PACKAGE_PATH="$(adb shell pm path "$PACKAGE" | tr -d '\r')"
[[ "$PACKAGE_PATH" == package:* ]] || fail "Package $PACKAGE was not installed."

echo "[2/7] Checking registered widget broadcast receivers"
RECEIVERS="$(adb shell dumpsys package "$PACKAGE")"
grep -q "CalendarWidgetProvider" <<<"$RECEIVERS" || fail "Calendar widget receiver is not registered."
grep -q "NewsWidgetProvider" <<<"$RECEIVERS" || fail "News widget receiver is not registered."
grep -q "android.appwidget.action.APPWIDGET_UPDATE" <<<"$RECEIVERS" || fail "APPWIDGET_UPDATE receiver intent filter is missing."
echo "PASS: both widget providers and update actions are registered."

echo "[3/7] Launching the installed application"
adb shell am force-stop "$PACKAGE"
START_OUTPUT="$(adb shell am start -W -n "$PACKAGE/.MainActivity" 2>&1)"
echo "$START_OUTPUT"
grep -q "Status: ok" <<<"$START_OUTPUT" || fail "MainActivity did not start successfully."

for attempt in $(seq 1 30); do
  if [[ -n "$(adb shell pidof "$PACKAGE" 2>/dev/null | tr -d '\r')" ]]; then
    break
  fi
  sleep 1
done
[[ -n "$(adb shell pidof "$PACKAGE" 2>/dev/null | tr -d '\r')" ]] || fail "App process exited after launch."

echo "[4/7] Approving the first system widget pin request (Rockey Calendar)"
tap_add_button() {
  local label="$1"
  local xml="/tmp/doldol-widget-window.xml"
  local coordinates=""
  local expected=""

  case "$label" in
    calendar) expected="로키 캘린더|Rockey Calendar" ;;
    news) expected="돌이신문|Dori News" ;;
    *) fail "Unknown widget approval target: $label" ;;
  esac

  # The Android 15 launcher can animate the second pin sheet after the first
  # callback. Match the expected widget identity, not just a generic Add button,
  # so a stale Calendar dialog can never be mistaken for the News dialog.
  for attempt in $(seq 1 45); do
    adb shell uiautomator dump /sdcard/doldol-widget-window.xml >/dev/null 2>&1 || true
    adb pull /sdcard/doldol-widget-window.xml "$xml" >/dev/null 2>&1 || true
    if [[ -s "$xml" ]]; then
      coordinates="$(python3 - "$xml" "$expected" <<'PY'
import sys
import xml.etree.ElementTree as ET

try:
    root = ET.parse(sys.argv[1]).getroot()
except Exception:
    raise SystemExit(0)

expected = [part.strip().casefold() for part in sys.argv[2].split("|")]
all_labels = " ".join(
    ((node.attrib.get("text") or "") + " " + (node.attrib.get("content-desc") or "")).casefold()
    for node in root.iter("node")
)
if not any(token in all_labels for token in expected):
    raise SystemExit(0)

for node in root.iter("node"):
    if node.attrib.get("clickable") != "true":
        continue
    text = (node.attrib.get("text") or "").strip().casefold()
    desc = (node.attrib.get("content-desc") or "").strip().casefold()
    label = text + " " + desc
    if text in {"add", "추가"} or "add to home" in label or "홈 화면에 추가" in label:
        bounds = node.attrib.get("bounds", "")
        try:
            left_top, right_bottom = bounds.strip("[]").split("][")
            x1, y1 = map(int, left_top.split(","))
            x2, y2 = map(int, right_bottom.split(","))
            print((x1 + x2) // 2, (y1 + y2) // 2)
            raise SystemExit(0)
        except Exception:
            pass
PY
)"
      if [[ -n "$coordinates" ]]; then
        read -r x y <<<"$coordinates"
        echo "Found $label-specific launcher approval button at $x,$y."
        sleep 1
        adb shell input tap "$x" "$y"

        # Require the matching widget preview/approval sheet to disappear.
        # Re-tap the same fresh UI target if a launcher transition swallowed
        # the first touch; do not silently assume the confirmation succeeded.
        local dismissed="false"
        for verify in $(seq 1 8); do
          sleep 1
          adb shell uiautomator dump /sdcard/doldol-widget-window.xml >/dev/null 2>&1 || true
          adb pull /sdcard/doldol-widget-window.xml "$xml" >/dev/null 2>&1 || true
          if [[ -s "$xml" ]]; then
            local still_visible
            still_visible="$(python3 - "$xml" "$expected" <<'PY'
import sys
import xml.etree.ElementTree as ET
try:
    root = ET.parse(sys.argv[1]).getroot()
except Exception:
    raise SystemExit(1)
expected = [part.strip().casefold() for part in sys.argv[2].split("|")]
labels = " ".join(
    ((node.attrib.get("text") or "") + " " + (node.attrib.get("content-desc") or "")).casefold()
    for node in root.iter("node")
)
has_target = any(token in labels for token in expected)
has_add = any(
    node.attrib.get("clickable") == "true" and (
        (node.attrib.get("text") or "").strip().casefold() in {"add", "추가"} or
        "add to home" in ((node.attrib.get("text") or "") + " " + (node.attrib.get("content-desc") or "")).casefold() or
        "홈 화면에 추가" in ((node.attrib.get("text") or "") + " " + (node.attrib.get("content-desc") or "")).casefold()
    )
    for node in root.iter("node")
)
print("true" if has_target and has_add else "false")
PY
)"
            if [[ "$still_visible" == "false" ]]; then
              dismissed="true"
              break
            fi
            echo "The $label confirmation is still visible after attempt $verify."
            if [[ "$verify" == "3" || "$verify" == "6" ]]; then
              coordinates="$(python3 - "$xml" "$expected" <<'PY'
import sys
import xml.etree.ElementTree as ET
try:
    root = ET.parse(sys.argv[1]).getroot()
except Exception:
    raise SystemExit(0)
expected = [part.strip().casefold() for part in sys.argv[2].split("|")]
labels = " ".join(
    ((node.attrib.get("text") or "") + " " + (node.attrib.get("content-desc") or "")).casefold()
    for node in root.iter("node")
)
if not any(token in labels for token in expected):
    raise SystemExit(0)
for node in root.iter("node"):
    if node.attrib.get("clickable") != "true":
        continue
    text = (node.attrib.get("text") or "").strip().casefold()
    desc = (node.attrib.get("content-desc") or "").strip().casefold()
    if text in {"add", "추가"} or "add to home" in (text + " " + desc) or "홈 화면에 추가" in (text + " " + desc):
        bounds = node.attrib.get("bounds", "")
        try:
            left_top, right_bottom = bounds.strip("[]").split("][")
            x1, y1 = map(int, left_top.split(","))
            x2, y2 = map(int, right_bottom.split(","))
            print((x1 + x2) // 2, (y1 + y2) // 2)
            raise SystemExit(0)
        except Exception:
            pass
PY
)"
              if [[ -n "$coordinates" ]]; then
                read -r rx ry <<<"$coordinates"
                adb shell input tap "$rx" "$ry"
              fi
            fi
          fi
        done

        if [[ "$dismissed" == "true" ]]; then
          echo "PASS: the $label system confirmation sheet closed."
          return 0
        fi
        echo "The $label approval sheet did not close; waiting for a fresh launcher state before retrying."
      fi
    fi
    sleep 1
  done

  echo "Last launcher UI hierarchy for $label:"
  cat "$xml" 2>/dev/null || true
  fail "System approval for $label was shown but could not be confirmed."
}


tap_add_button "calendar"

echo "[5/7] Approving the second system widget pin request (Dori News)"
tap_add_button "news"

echo "[6/7] Verifying both widgets were actually pinned by the launcher"
WIDGET_DUMP=""
PINNED_WIDGETS=""
for attempt in $(seq 1 15); do
  WIDGET_DUMP="$(adb shell dumpsys appwidget)"
  PINNED_WIDGETS="$(awk '/^Widgets:/{capture=1} /^Hosts:/{capture=0} capture {print}' <<<"$WIDGET_DUMP")"
  if grep -q "provider=ProviderId.*CalendarWidgetProvider" <<<"$PINNED_WIDGETS" &&
     grep -q "provider=ProviderId.*NewsWidgetProvider" <<<"$PINNED_WIDGETS" &&
     grep -Eq "widgets.size=2" <<<"$WIDGET_DUMP"; then
    break
  fi
  sleep 1
done
echo "$WIDGET_DUMP" > "doldol-appwidget-api${API_LEVEL}.txt"
grep -q "provider=ProviderId.*CalendarWidgetProvider" <<<"$PINNED_WIDGETS" || fail "Calendar widget does not have a pinned AppWidget ID."
grep -q "provider=ProviderId.*NewsWidgetProvider" <<<"$PINNED_WIDGETS" || fail "News widget does not have a pinned AppWidget ID."
grep -Eq "widgets.size=2" <<<"$WIDGET_DUMP" || fail "Launcher host does not report two widget instances."

echo "[7/7] Returning to the launcher and collecting the home-screen image"
[[ -n "$(adb shell pidof "$PACKAGE" 2>/dev/null | tr -d '\r')" ]] || fail "App process is not alive after widget setup."
HOME_STATE=""
for attempt in $(seq 1 15); do
  adb shell input keyevent KEYCODE_HOME
  sleep 1
  HOME_STATE="$(adb shell dumpsys activity activities | grep -m 1 -E 'mResumedActivity|topResumedActivity' || true)"
  if grep -Eqi 'launcher' <<<"$HOME_STATE"; then
    break
  fi
done
echo "Launcher activity: $HOME_STATE"
grep -Eqi 'launcher' <<<"$HOME_STATE" || fail "Home key did not return the device to its launcher."
adb shell uiautomator dump /sdcard/doldol-home-ui.xml >/dev/null 2>&1 || true
adb pull /sdcard/doldol-home-ui.xml "doldol-home-ui-api\${API_LEVEL}.xml" >/dev/null 2>&1 || true
adb exec-out screencap -p > "$SCREENSHOT"
test -s "$SCREENSHOT" || fail "Home-screen screenshot was not captured."

echo "[8/8] Verifying both widget views are visible across launcher home-screen pages"
: > "$PAGE_REPORT"
CALENDAR_VISIBLE="false"
NEWS_VISIBLE="false"
PAGE_NUMBER=1

inspect_home_page() {
  local page="$1"
  local page_xml="doldol-widget-page-api\${API_LEVEL}-\${page}.xml"
  local page_png="doldol-widget-home-api\${API_LEVEL}-page\${page}.png"
  local flags=""

  adb shell uiautomator dump /sdcard/doldol-widget-page.xml >/dev/null 2>&1 || true
  adb pull /sdcard/doldol-widget-page.xml "$page_xml" >/dev/null 2>&1 || true
  [[ -s "$page_xml" ]] || fail "Launcher page $page UI hierarchy could not be captured."

  flags="$(python3 - "$page_xml" <<'PY'
import sys
import xml.etree.ElementTree as ET

root = ET.parse(sys.argv[1]).getroot()
labels = []
for node in root.iter("node"):
    labels.append((node.attrib.get("text") or "").casefold())
    labels.append((node.attrib.get("content-desc") or "").casefold())
    labels.append((node.attrib.get("resource-id") or "").casefold())
joined = " ".join(labels)
calendar = "rockey calendar" in joined or "로키 캘린더" in joined
news = "dori news" in joined or "돌이신문 최신 기사" in joined or "돌이신문 위젯" in joined
print("true" if calendar else "false", "true" if news else "false")
PY
)"
  local page_calendar page_news
  read -r page_calendar page_news <<<"$flags"

  echo "Launcher page $page: calendar=$page_calendar news=$page_news"
  echo "page=$page calendar=$page_calendar news=$page_news" >> "$PAGE_REPORT"
  if [[ "$page_calendar" == "true" ]]; then CALENDAR_VISIBLE="true"; fi
  if [[ "$page_news" == "true" ]]; then NEWS_VISIBLE="true"; fi

  adb exec-out screencap -p > "$page_png"
  test -s "$page_png" || fail "Launcher page $page screenshot was not captured."
}

# The launcher may place the large monthly calendar and compact news widget
# on separate workspace pages. Scan the current page, then up to three pages
# to the left and back across the same pages to the right.
inspect_home_page "$PAGE_NUMBER"
if [[ "$CALENDAR_VISIBLE" != "true" || "$NEWS_VISIBLE" != "true" ]]; then
  for direction in left right; do
    for step in 1 2 3 4; do
      if [[ "$direction" == "left" ]]; then
        adb shell input swipe 900 1050 180 1050 420
      else
        adb shell input swipe 180 1050 900 1050 420
      fi
      sleep 2
      PAGE_NUMBER=$((PAGE_NUMBER + 1))
      inspect_home_page "$PAGE_NUMBER"
      if [[ "$CALENDAR_VISIBLE" == "true" && "$NEWS_VISIBLE" == "true" ]]; then
        break 2
      fi
    done
  done
fi

[[ "$CALENDAR_VISIBLE" == "true" ]] || fail "Calendar widget ID exists in AppWidgetService but no visible calendar widget was found on the scanned launcher pages."
[[ "$NEWS_VISIBLE" == "true" ]] || fail "News widget ID exists in AppWidgetService but no visible news widget was found on the scanned launcher pages."

echo "PASS: signed APK installed, MainActivity launched, both system pin confirmations were approved, both AppWidget IDs exist, and both widget views were visible on the launcher workspace."
echo "SCREENSHOT: $SCREENSHOT"
echo "PAGE_EVIDENCE: $PAGE_REPORT"
