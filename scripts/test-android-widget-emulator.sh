#!/usr/bin/env bash
set -Eeuo pipefail

PACKAGE="com.rockey.doldolsite"
APK_PATH="${1:-doldolsite-android.apk}"
API_LEVEL="${ANDROID_API_LEVEL:-unknown}"
SCREENSHOT="doldol-widget-home-api${API_LEVEL}.png"
RESULT="doldol-widget-test-api${API_LEVEL}.txt"

exec > >(tee "$RESULT") 2>&1

fail() {
  echo "FAIL: $*" >&2
  adb logcat -d -t 1800 > "doldol-logcat-api${API_LEVEL}.txt" || true
  adb shell dumpsys appwidget > "doldol-appwidget-api${API_LEVEL}.txt" || true
  adb shell dumpsys package "$PACKAGE" > "doldol-package-api${API_LEVEL}.txt" || true
  adb shell dumpsys activity activities > "doldol-activity-api${API_LEVEL}.txt" || true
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
  for attempt in $(seq 1 45); do
    adb shell uiautomator dump /sdcard/doldol-widget-window.xml >/dev/null 2>&1 || true
    adb pull /sdcard/doldol-widget-window.xml "$xml" >/dev/null 2>&1 || true
    if [[ -s "$xml" ]]; then
      coordinates="$(python3 - "$xml" <<'PY'
import sys
import xml.etree.ElementTree as ET

try:
    root = ET.parse(sys.argv[1]).getroot()
except Exception:
    raise SystemExit(0)

for node in root.iter("node"):
    if node.attrib.get("clickable") != "true":
        continue
    text = (node.attrib.get("text") or "").strip().lower()
    desc = (node.attrib.get("content-desc") or "").strip().lower()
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
        echo "Found launcher approval button at $x,$y ($label)."
        adb shell input tap "$x" "$y"
        sleep 4
        return 0
      fi
    fi
    sleep 1
  done
  echo "Last launcher UI hierarchy:"
  cat "$xml" 2>/dev/null || true
  fail "System approval button for $label did not appear."
}

tap_add_button "calendar"

echo "[5/7] Approving the second system widget pin request (Dori News)"
tap_add_button "news"

echo "[6/7] Verifying both widgets were actually pinned by the launcher"
WIDGET_DUMP="$(adb shell dumpsys appwidget)"
grep -q "CalendarWidgetProvider" <<<"$WIDGET_DUMP" || fail "Calendar widget was not found in AppWidgetService after approval."
grep -q "NewsWidgetProvider" <<<"$WIDGET_DUMP" || fail "News widget was not found in AppWidgetService after approval."
echo "$WIDGET_DUMP" > "doldol-appwidget-api${API_LEVEL}.txt"

echo "[7/7] Verifying the app remains alive and collecting the home-screen image"
[[ -n "$(adb shell pidof "$PACKAGE" 2>/dev/null | tr -d '\r')" ]] || fail "App process is not alive after widget setup."
adb shell am start -a android.intent.action.MAIN -c android.intent.category.HOME >/dev/null
sleep 3
adb exec-out screencap -p > "$SCREENSHOT"
test -s "$SCREENSHOT" || fail "Home-screen screenshot was not captured."

echo "PASS: signed APK installed, MainActivity launched, both widget pin confirmations were accepted, and AppWidgetService reports both widgets."
echo "SCREENSHOT: $SCREENSHOT"
