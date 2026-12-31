#!/usr/bin/env bash
set -Eeuo pipefail

PWA_URL=$DORI_PWA_URL
API_LEVEL=$ANDROID_API_LEVEL
RESULT="doldol-pwa-install-api$API_LEVEL.txt"
SCREENSHOT="doldol-pwa-installed-api$API_LEVEL.png"
UI_XML="/tmp/doldol-pwa-window-api$API_LEVEL.xml"

exec > >(tee "$RESULT") 2>&1

fail() {
  echo "FAIL: $*" >&2
  adb logcat -d -t 2500 > "doldol-pwa-logcat-api$API_LEVEL.txt" || true
  adb shell dumpsys package com.android.chrome > "doldol-chrome-package-api$API_LEVEL.txt" || true
  adb shell dumpsys activity activities > "doldol-pwa-activity-api$API_LEVEL.txt" || true
  adb shell pm list packages -3 > "doldol-pwa-packages-api$API_LEVEL.txt" || true
  adb shell uiautomator dump /sdcard/doldol-pwa-window.xml >/dev/null 2>&1 || true
  adb pull /sdcard/doldol-pwa-window.xml "doldol-pwa-ui-api$API_LEVEL.xml" >/dev/null 2>&1 || true
  adb exec-out screencap -p > "doldol-pwa-failure-api$API_LEVEL.png" || true
  echo "--- PWA UI hierarchy ---"
  cat "doldol-pwa-ui-api$API_LEVEL.xml" 2>/dev/null || true
  echo "--- PWA / Chrome logcat ---"
  grep -Ei "webapk|web app|install|manifest|service.?worker|AndroidRuntime|FATAL EXCEPTION|Chrome" "doldol-pwa-logcat-api$API_LEVEL.txt" | tail -160 || true
  echo "--- Installed third-party packages ---"
  cat "doldol-pwa-packages-api$API_LEVEL.txt" || true
  exit 1
}

dump_ui() {
  adb shell uiautomator dump /sdcard/doldol-pwa-window.xml >/dev/null 2>&1 || true
  adb pull /sdcard/doldol-pwa-window.xml "$UI_XML" >/dev/null 2>&1 || true
}

collect_chrome_install_diagnostics() {
  local output="doldol-chrome-installability-api$API_LEVEL.json"
  echo "Collecting Chrome DevTools PWA installability diagnostics."
  adb forward tcp:9222 localabstract:chrome_devtools_remote >/dev/null 2>&1 || true
  if node scripts/diagnose-android-pwa-install.mjs "$PWA_URL" "$output"; then
    echo "Chrome installability diagnostics saved to $output."
    cat "$output"
  else
    echo "WARN: Chrome DevTools diagnostics could not be collected."
  fi
}

is_launcher_shortcut_sheet() {
  python3 - "$UI_XML" <<'PY'
import sys
import xml.etree.ElementTree as ET
try:
    root = ET.parse(sys.argv[1]).getroot()
except Exception:
    raise SystemExit(1)
nodes = list(root.iter("node"))
labels = " ".join(
    ((node.attrib.get("text") or "") + " " +
     (node.attrib.get("content-desc") or "")).casefold()
    for node in nodes
)
resource_ids = " ".join(node.attrib.get("resource-id", "") for node in nodes)
launcher_sheet = (
    "add_item_bottom_sheet_content" in resource_ids or
    "add_item_drag_layer" in resource_ids
)
shortcut_instructions = "touch & hold the widget to move it around the home screen" in labels
add_shortcut = "add to home screen" in labels or "홈 화면에 추가" in labels
print("true" if launcher_sheet and shortcut_instructions and add_shortcut else "false")
PY
}

approve_launcher_shortcut_sheet() {
  local coordinates=""
  dump_ui
  if [[ "$(is_launcher_shortcut_sheet)" != "true" ]]; then
    return 1
  fi
  coordinates="$(find_clickable "Add to home screen|홈 화면에 추가")"
  [[ -n "$coordinates" ]] || return 1
  read -r x y <<<"$coordinates"
  echo "Approving Chrome's explicit home-screen shortcut fallback at $x,$y."
  adb shell input tap "$x" "$y"
  sleep 5
  return 0
}

verify_launcher_shortcut_fallback() {
  local coordinates=""
  local top_activity=""
  local result_file="doldol-pwa-shortcut-fallback-api$API_LEVEL.txt"
  local screenshot="doldol-pwa-shortcut-fallback-api$API_LEVEL.png"

  echo "Verifying the Android home-screen shortcut fallback separately from WebAPK installation."
  adb shell input keyevent KEYCODE_HOME
  sleep 3

  for attempt in $(seq 1 15); do
    dump_ui
    coordinates="$(find_clickable "=돌이사이트")"
    [[ -n "$coordinates" ]] && break
    sleep 1
  done
  [[ -n "$coordinates" ]] || fail "Chrome's shortcut confirmation was accepted, but the Doldol Site launcher icon could not be found."

  read -r x y <<<"$coordinates"
  echo "Launching the Doldol Site home-screen shortcut at $x,$y."
  adb shell input tap "$x" "$y"
  sleep 8

  top_activity="$(adb shell dumpsys activity activities | grep -m 1 -E 'mResumedActivity|topResumedActivity' || true)"
  echo "Shortcut launch activity: $top_activity"
  grep -Fq "com.android.chrome" <<<"$top_activity" ||
    fail "The home-screen shortcut did not open the site in Chrome."

  dump_ui
  if ! grep -Eqi "돌이사이트|돌이와 함께|DORI SITE" "$UI_XML"; then
    fail "The home-screen shortcut opened Chrome but the Doldol Site page could not be verified."
  fi

  adb exec-out screencap -p > "$screenshot"
  test -s "$screenshot" || fail "Shortcut fallback screenshot was not captured."
  {
    echo "PWA_INSTALL_MODE=website-shortcut-fallback"
    echo "WEBAPK_PACKAGE=not-created"
    echo "LAUNCH_ACTIVITY=$top_activity"
  } > "$result_file"

  echo "PASS: Android Chrome added and launched the Doldol Site home-screen shortcut fallback."
  echo "IMPORTANT: This is a browser shortcut, not a standalone WebAPK app install."
  echo "SHORTCUT_SCREENSHOT: $screenshot"
}

find_clickable() {
  local patterns="$1"
  python3 - "$UI_XML" "$patterns" <<'PY'
import sys
import xml.etree.ElementTree as ET

path, raw_patterns = sys.argv[1], sys.argv[2]
patterns = [p.strip().casefold() for p in raw_patterns.split("|") if p.strip()]
try:
    root = ET.parse(path).getroot()
except Exception:
    raise SystemExit(0)

parents = {child: parent for parent in root.iter() for child in parent}
for node in root.iter("node"):
    text = (node.attrib.get("text") or "").strip()
    desc = (node.attrib.get("content-desc") or "").strip()
    label = (text + " " + desc).casefold()
    if not label.strip():
        continue

    matched = False
    for pattern in patterns:
        if pattern.startswith("="):
            exact = pattern[1:]
            matched = text.casefold() == exact or desc.casefold() == exact
        else:
            matched = pattern in label
        if matched:
            break
    if not matched:
        continue

    # Android Compose/Chrome menus often expose the label on a child TextView
    # while the clickable hit target belongs to a parent container.
    target = node
    while target is not None:
        if target.attrib.get("clickable") == "true":
            bounds = target.attrib.get("bounds", "")
            try:
                left_top, right_bottom = bounds.strip("[]").split("][")
                x1, y1 = map(int, left_top.split(","))
                x2, y2 = map(int, right_bottom.split(","))
                print((x1 + x2) // 2, (y1 + y2) // 2)
                raise SystemExit(0)
            except Exception:
                pass
        target = parents.get(target)
PY
}

tap_if_present() {
  local label="$1"
  local coordinates=""
  dump_ui
  coordinates="$(find_clickable "$label")"
  if [[ -n "$coordinates" ]]; then
    read -r x y <<<"$coordinates"
    echo "Tapping onboarding control '$label' at $x,$y"
    adb shell input tap "$x" "$y"
    sleep 3
    return 0
  fi
  return 1
}

tap_required() {
  local label="$1"
  local coordinates=""
  for attempt in $(seq 1 20); do
    dump_ui
    coordinates="$(find_clickable "$label")"
    if [[ -n "$coordinates" ]]; then
      read -r x y <<<"$coordinates"
      echo "Tapping '$label' at $x,$y"
      adb shell input tap "$x" "$y"
      sleep 4
      return 0
    fi
    sleep 2
  done
  dump_ui
  echo "Could not find clickable control matching: $label"
  echo "--- Visible Android menu labels ---"
  python3 - "$UI_XML" <<'PY'
import sys
import xml.etree.ElementTree as ET
try:
    root = ET.parse(sys.argv[1]).getroot()
except Exception as exc:
    print(f"Could not parse UI hierarchy: {exc}")
    raise SystemExit(0)
for node in root.iter("node"):
    text = (node.attrib.get("text") or "").strip()
    desc = (node.attrib.get("content-desc") or "").strip()
    if text or desc:
        print({
            "text": text,
            "contentDescription": desc,
            "clickable": node.attrib.get("clickable"),
            "resourceId": node.attrib.get("resource-id"),
            "bounds": node.attrib.get("bounds")
        })
PY
  fail "Android Chrome did not expose a clickable menu item matching: $label"
}

dismiss_chrome_notifications_prompt() {
  local coordinates=""
  dump_ui
  # Chrome's optional notifications onboarding dialog can cover the page.
  # Dismiss it only when its specific title and Chrome-owned negative-button
  # resource ID are both present; never tap a generic "No thanks" control.
  coordinates="$(python3 - "$UI_XML" <<'PY'
import sys
import xml.etree.ElementTree as ET

try:
    root = ET.parse(sys.argv[1]).getroot()
except Exception:
    raise SystemExit(0)

texts = [((node.attrib.get("text") or "")).strip().casefold() for node in root.iter("node")]
descriptions = [((node.attrib.get("content-desc") or "")).strip().casefold() for node in root.iter("node")]
all_text = " ".join(texts + descriptions)
if "chrome notifications make things easier" not in all_text:
    raise SystemExit(0)

for node in root.iter("node"):
    if (node.attrib.get("resource-id") != "com.android.chrome:id/negative_button" or
        node.attrib.get("clickable") != "true"):
        continue
    label = (node.attrib.get("text") or "").strip().casefold()
    if label not in {"no thanks", "아니요", "나중에"}:
        continue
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
    echo "Dismissing Chrome's optional notifications onboarding dialog at $x,$y."
    adb shell input tap "$x" "$y"
    sleep 3
    dump_ui
    if grep -Fq "Chrome notifications make things easier" "$UI_XML"; then
      fail "Chrome notifications onboarding dialog remained open after the targeted dismissal."
    fi
    echo "PASS: Chrome notifications onboarding dialog closed."
    return 0
  fi
  echo "Chrome notifications onboarding dialog not present."
  return 1
}

echo "=== Doldol Site native Android Chrome PWA installation test ==="
echo "API level: $API_LEVEL"
echo "Target: $PWA_URL"

adb wait-for-device
adb shell input keyevent KEYCODE_WAKEUP || true
adb shell wm dismiss-keyguard || true
adb shell settings put system accelerometer_rotation 0 || true

CHROME_PATH="$(adb shell pm path com.android.chrome | tr -d '\r' | head -n 1)"
[[ "$CHROME_PATH" == package:* ]] || fail "Chrome for Android is not installed in this Play Store emulator image."

BEFORE_PACKAGES="$(adb shell pm list packages | tr -d '\r')"
echo "$BEFORE_PACKAGES" > "doldol-pwa-before-packages-api$API_LEVEL.txt"

echo "[1/5] Opening the live PWA in Chrome for Android"
adb shell am force-stop com.android.chrome || true
adb shell am start -a android.intent.action.VIEW -d "$PWA_URL" -p com.android.chrome
sleep 8

# Complete only the explicit Chrome welcome steps. Do not blindly tap a
# generic "No thanks" button: on Play Store emulator images that can close
# Chrome and return to the launcher instead of finishing browser onboarding.
tap_if_present "Accept & continue|동의하고 계속" || true
tap_if_present "Use without an account|사용하지 않음|계정 없이 사용" || true
sleep 3

# Chrome's first-run screen can consume the initial VIEW intent. Re-open the
# real deployed PWA after onboarding and confirm Chrome, not the launcher,
# owns the foreground activity before looking for the page's install button.
echo "Re-opening the deployed PWA after Chrome first-run setup."
for attempt in $(seq 1 3); do
  adb shell am start -W -a android.intent.action.VIEW -d "$PWA_URL" -p com.android.chrome
  sleep 8
  TOP_ACTIVITY="$(adb shell dumpsys activity activities | grep -m 1 -E 'mResumedActivity|topResumedActivity' || true)"
  echo "Chrome foreground check $attempt: $TOP_ACTIVITY"
  if grep -Fq "com.android.chrome" <<<"$TOP_ACTIVITY"; then
    break
  fi
done
grep -Fq "com.android.chrome" <<<"$TOP_ACTIVITY" || fail "Chrome did not remain in the foreground after first-run setup."
sleep 8
dismiss_chrome_notifications_prompt || true
sleep 3

# Dismissing Chrome's optional onboarding sheet can change the foreground
# window on emulator images. Re-check it and reopen the live URL if necessary.
TOP_ACTIVITY="$(adb shell dumpsys activity activities | grep -m 1 -E 'mResumedActivity|topResumedActivity' || true)"
if ! grep -Fq "com.android.chrome" <<<"$TOP_ACTIVITY"; then
  echo "Chrome left the foreground after onboarding; reopening the live PWA."
  adb shell am start -W -a android.intent.action.VIEW -d "$PWA_URL" -p com.android.chrome
  sleep 10
  TOP_ACTIVITY="$(adb shell dumpsys activity activities | grep -m 1 -E 'mResumedActivity|topResumedActivity' || true)"
fi
echo "Chrome foreground after onboarding: $TOP_ACTIVITY"
grep -Fq "com.android.chrome" <<<"$TOP_ACTIVITY" || fail "Chrome was not in the foreground after first-run onboarding."

echo "[2/5] Verifying the live PWA install control is present"
PWA_BUTTON=""
for attempt in $(seq 1 15); do
  # UIAutomator may return to the launcher after Chrome's first-run sheets on
  # fresh Play Store emulator images. Reopen the actual production URL instead
  # of interpreting a backgrounded Chrome window as a missing website button.
  TOP_ACTIVITY="$(adb shell dumpsys activity activities | grep -m 1 -E 'mResumedActivity|topResumedActivity' || true)"
  if ! grep -Fq "com.android.chrome" <<<"$TOP_ACTIVITY"; then
    echo "Chrome is not foregrounded during install-control check; reopening the live PWA."
    adb shell am start -W -a android.intent.action.VIEW -d "$PWA_URL" -p com.android.chrome
    sleep 8
    TOP_ACTIVITY="$(adb shell dumpsys activity activities | grep -m 1 -E 'mResumedActivity|topResumedActivity' || true)"
    echo "Chrome foreground during install-control retry $attempt: $TOP_ACTIVITY"
  fi
  dump_ui
  # Match the current production aria-label, its browser-ready label, or the
  # visible fallback button text. Do not depend on the retired pre-redesign copy.
  PWA_BUTTON="$(find_clickable "돌이사이트 앱 설치 방법 또는 브라우저 설치창 열기|브라우저의 공식 설치 화면에서 돌이사이트 설치|돌이사이트 앱 설치|=설치 방법")"
  if [[ -n "$PWA_BUTTON" ]]; then
    break
  fi
  sleep 2
done
if [[ -z "$PWA_BUTTON" ]]; then
  collect_chrome_install_diagnostics
  fail "The current production PWA install control (or its visible '설치 방법' fallback) was not found. See the captured Chrome installability diagnostics."
fi
echo "PASS: current production PWA install action is visible at $PWA_BUTTON."

echo "[3/5] Tapping the real Doldol Site install button"
# The production CTA starts as a visible manual-guide action. If Android Chrome
# fires beforeinstallprompt, the same button changes to the native-install label.
PWA_BUTTON="$(find_clickable "돌이사이트 앱 설치 방법 또는 브라우저 설치창 열기|브라우저의 공식 설치 화면에서 돌이사이트 설치|돌이사이트 앱 설치|=설치 방법")"
[[ -n "$PWA_BUTTON" ]] || fail "The production PWA install button disappeared before it could be tapped."
read -r bx by <<<"$PWA_BUTTON"
echo "Tapping the production site install button at $bx,$by."
adb shell input tap "$bx" "$by"
sleep 5
dump_ui

# Capture the browser's actual installability decision before touching any
# Chrome menu. A home-screen shortcut is not a standalone installed PWA.
collect_chrome_install_diagnostics

INSTALL_BUTTON=""
for attempt in $(seq 1 12); do
  dump_ui
  INSTALL_BUTTON="$(find_clickable "=Install|=설치")"
  if [[ -n "$INSTALL_BUTTON" ]]; then
    break
  fi
  sleep 2
done

# Some Android Chrome environments cannot mint a WebAPK and offer a Chrome-
# managed home-screen shortcut instead. Verify this separately: it is useful,
# but it must never be reported as a standalone installed PWA.
if [[ -z "$INSTALL_BUTTON" ]] && approve_launcher_shortcut_sheet; then
  verify_launcher_shortcut_fallback
  exit 0
fi

if [[ -z "$INSTALL_BUTTON" ]]; then
  GUIDE_BUTTON="$(find_clickable "=확인")"
  if [[ -n "$GUIDE_BUTTON" ]]; then
    echo "Chrome did not provide a native install prompt; dismissing the site's honest fallback guidance."
    read -r gx gy <<<"$GUIDE_BUTTON"
    adb shell input tap "$gx" "$gy"
    sleep 2
  fi

  echo "Checking Chrome's menu for the standalone 'Install app' command."
  tap_required "Customize and control Google Chrome|More options|더보기"
  INSTALL_MENU_ITEM=""
  for attempt in $(seq 1 12); do
    dump_ui
    INSTALL_MENU_ITEM="$(find_clickable "Install app|Install this app|앱 설치")"
    [[ -n "$INSTALL_MENU_ITEM" ]] && break
    sleep 2
  done
  if [[ -z "$INSTALL_MENU_ITEM" ]]; then
    if approve_launcher_shortcut_sheet; then
      verify_launcher_shortcut_fallback
      exit 0
    fi
    collect_chrome_install_diagnostics
    fail "Chrome did not offer 'Install app' or a verifiable home-screen shortcut fallback."
  fi

  read -r mx my <<<"$INSTALL_MENU_ITEM"
  echo "Selecting Chrome's explicit standalone-app menu action at $mx,$my."
  adb shell input tap "$mx" "$my"
  sleep 3
  for attempt in $(seq 1 20); do
    dump_ui
    INSTALL_BUTTON="$(find_clickable "=Install|=설치")"
    [[ -n "$INSTALL_BUTTON" ]] && break
    sleep 2
  done
fi

if approve_launcher_shortcut_sheet; then
  verify_launcher_shortcut_fallback
  exit 0
fi

echo "[4/5] Approving Chrome's real standalone-app installation confirmation"
[[ -n "$INSTALL_BUTTON" ]] || fail "Chrome did not present a standalone PWA install confirmation. The Android home-screen shortcut path is deliberately not treated as app installation."
read -r ix iy <<<"$INSTALL_BUTTON"
echo "Approving Android Chrome's standalone-app install confirmation at $ix,$iy."
adb shell input tap "$ix" "$iy"
sleep 5

echo "[5/5] Waiting for Android Chrome to install the WebAPK"
WEBAPK_PACKAGE=""
for attempt in $(seq 1 60); do
  PACKAGES="$(adb shell pm list packages | tr -d '\r')"
  WEBAPK_PACKAGE="$(grep -Ei '^package:(org\.chromium\.webapk\.|.*webapk)' <<<"$PACKAGES" | head -n 1 | sed 's/^package://' || true)"
  if [[ -n "$WEBAPK_PACKAGE" ]]; then
    break
  fi
  sleep 2
done

if [[ -z "$WEBAPK_PACKAGE" ]]; then
  # Chrome may accept the install prompt but Android/Play services can fail to
  # mint a WebAPK (for example when the emulator cannot reach Play endpoints).
  # In that case Chrome can leave the launcher-owned "Add to home screen"
  # confirmation open. Verify this fallback explicitly instead of failing
  # before the launcher has a chance to confirm it.
  dump_ui
  if [[ "$(is_launcher_shortcut_sheet)" == "true" ]] && approve_launcher_shortcut_sheet; then
    verify_launcher_shortcut_fallback
    exit 0
  fi
  collect_chrome_install_diagnostics
  fail "Chrome accepted the install prompt but no WebAPK package was created, and no verifiable home-screen shortcut fallback was available."
fi

echo "Installed WebAPK package: $WEBAPK_PACKAGE"
adb shell pm path "$WEBAPK_PACKAGE" > "doldol-pwa-webapk-path-api$API_LEVEL.txt"
grep -q "package:" "doldol-pwa-webapk-path-api$API_LEVEL.txt" || fail "The detected WebAPK package has no installed APK path."

AFTER_PACKAGES="$(adb shell pm list packages | tr -d '\r')"
NEW_PACKAGES="$(comm -13 <(printf '%s\n' "$BEFORE_PACKAGES" | sort) <(printf '%s\n' "$AFTER_PACKAGES" | sort) || true)"
echo "$AFTER_PACKAGES" > "doldol-pwa-packages-api$API_LEVEL.txt"
echo "--- Packages added by the install action ---"
echo "$NEW_PACKAGES"
grep -Fq "$WEBAPK_PACKAGE" <<<"$NEW_PACKAGES" || fail "The WebAPK package was not newly installed by this run."

echo "[5/5] Launching the installed PWA independently of the Chrome tab"
adb shell am force-stop com.android.chrome || true
adb shell monkey -p "$WEBAPK_PACKAGE" 1
sleep 8
RESUMED="$(adb shell dumpsys activity activities | grep -m 1 -E 'mResumedActivity|topResumedActivity' || true)"
echo "Resumed activity: $RESUMED"
grep -Fq "$WEBAPK_PACKAGE" <<<"$RESUMED" || fail "The installed WebAPK did not launch as a standalone activity."
adb exec-out screencap -p > "$SCREENSHOT"
test -s "$SCREENSHOT" || fail "Installed PWA screenshot was not captured."

echo "PASS: the deployed PWA was opened in Android Chrome, the genuine install confirmation was approved, a WebAPK was installed, and that standalone app launched successfully."
echo "WEBAPK_PACKAGE: $WEBAPK_PACKAGE"
echo "SCREENSHOT: $SCREENSHOT"
