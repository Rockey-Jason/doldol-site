#!/usr/bin/env bash
set -Eeuo pipefail

APK_PATH="${1:?Usage: verify-android-release.sh APK AAB KEYSTORE KEYSTORE_PASSWORD KEY_ALIAS [OUTPUT_DIR]}"
AAB_PATH="${2:?Missing Android App Bundle path}"
KEYSTORE_PATH="${3:?Missing signing keystore path}"
KEYSTORE_PASSWORD="${4:?Missing signing keystore password}"
KEY_ALIAS="${5:?Missing signing key alias}"
OUTPUT_DIR="${6:-.}"

for file in "$APK_PATH" "$AAB_PATH" "$KEYSTORE_PATH"; do
  test -s "$file" || { echo "Required release input is missing or empty: $file" >&2; exit 1; }
done
mkdir -p "$OUTPUT_DIR"

SDK_ROOT="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
test -n "$SDK_ROOT" && test -d "$SDK_ROOT/build-tools" || { echo "Android SDK build-tools directory was not found." >&2; exit 1; }
APKSIGNER="$(find "$SDK_ROOT/build-tools" -maxdepth 2 -type f -name apksigner -print | sort -V | tail -n 1)"
test -x "$APKSIGNER" || { echo "Android apksigner tool was not found." >&2; exit 1; }

"$APKSIGNER" verify --verbose --print-certs "$APK_PATH" > "$OUTPUT_DIR/apk-signature-verification.txt" 2>&1
grep -q '^Verifies$' "$OUTPUT_DIR/apk-signature-verification.txt" || { cat "$OUTPUT_DIR/apk-signature-verification.txt"; echo "APK signature verification did not report Verifies." >&2; exit 1; }

APK_CERT_SHA256="$(grep -iE 'certificate[[:space:]]+SHA-?256[[:space:]]+digest:' "$OUTPUT_DIR/apk-signature-verification.txt" | sed -E 's/.*digest:[[:space:]]*//' | tr -cd '[:xdigit:]' | head -c 64)"
KEYSTORE_CERT_SHA256="$(keytool -list -v -keystore "$KEYSTORE_PATH" -storepass "$KEYSTORE_PASSWORD" -alias "$KEY_ALIAS" 2>/dev/null | awk -F'SHA256: ' '/SHA256:/{print $2; exit}' | tr -cd '[:xdigit:]') "
KEYSTORE_CERT_SHA256="${KEYSTORE_CERT_SHA256% }"
normalize_fingerprint() { printf '%s' "$1" | tr '[:upper:]' '[:lower:]'; }
echo "APK signer certificate SHA-256: $APK_CERT_SHA256"
echo "Release keystore certificate SHA-256: $KEYSTORE_CERT_SHA256"
test "${#APK_CERT_SHA256}" -eq 64 && [[ "$APK_CERT_SHA256" =~ ^[[:xdigit:]]{64}$ ]] || { echo "Could not parse a 64-character APK signer certificate SHA-256 digest. Full apksigner output follows:" >&2; cat "$OUTPUT_DIR/apk-signature-verification.txt" >&2; exit 1; }
test "${#KEYSTORE_CERT_SHA256}" -eq 64 && [[ "$KEYSTORE_CERT_SHA256" =~ ^[[:xdigit:]]{64}$ ]] || { echo "Could not parse a 64-character release keystore certificate SHA-256 digest." >&2; exit 1; }
test "$(normalize_fingerprint "$APK_CERT_SHA256")" = "$(normalize_fingerprint "$KEYSTORE_CERT_SHA256")" || { echo "APK signer certificate does not match the configured release keystore." >&2; exit 1; }

jarsigner -verify "$AAB_PATH" > "$OUTPUT_DIR/aab-signature-verification.txt" 2>&1 || { cat "$OUTPUT_DIR/aab-signature-verification.txt"; echo "AAB signature verification failed." >&2; exit 1; }
unzip -tq "$AAB_PATH" >/dev/null || { echo "AAB archive integrity check failed." >&2; exit 1; }

APK_SHA256="$(sha256sum "$APK_PATH" | awk '{print $1}')"
AAB_SHA256="$(sha256sum "$AAB_PATH" | awk '{print $1}')"
VERSION_NAME="$(sed -nE "s/^[[:space:]]*versionName '([^']+)'.*/\1/p" android/app/build.gradle | head -n 1)"
VERSION_CODE="$(sed -nE 's/^[[:space:]]*versionCode ([0-9]+).*/\1/p' android/app/build.gradle | head -n 1)"
APPLICATION_ID="$(sed -nE "s/^[[:space:]]*applicationId '([^']+)'.*/\1/p" android/app/build.gradle | head -n 1)"
test "$APPLICATION_ID" = "com.rockey.doldolsite" || { echo "Unexpected Android application ID: $APPLICATION_ID" >&2; exit 1; }

cat > "$OUTPUT_DIR/doldolsite-android-checksums.txt" <<EOF
$APK_SHA256  doldolsite-android.apk
$AAB_SHA256  doldolsite-android.aab
EOF

cat > "$OUTPUT_DIR/doldolsite-android-verification.txt" <<EOF
DOLDOL SITE ANDROID RELEASE VERIFICATION RECORD
Repository: ${GITHUB_REPOSITORY:-Rockey-Jason/doldol-site}
Source commit: ${GITHUB_SHA:-local-build}
Distribution: restricted CI verification artifact; not an approved public sideload
Package ID: $APPLICATION_ID
Version name: $VERSION_NAME
Version code: $VERSION_CODE
APK signature: VERIFIED by Android apksigner
APK signer certificate SHA-256: $APK_CERT_SHA256
AAB signature: VERIFIED by jarsigner
APK SHA-256: $APK_SHA256
AAB SHA-256: $AAB_SHA256
Source manifest permissions: android.permission.INTERNET, android.permission.ACCESS_NETWORK_STATE

Scope and safety:
This record verifies signature integrity, signer continuity with the configured release keystore, archive integrity, and file hashes.
It is not a malware verdict, Google Play Protect approval, or a guarantee that every device security product will classify the app as safe.
New signed APK/AAB files are restricted CI verification artifacts. Public direct APK distribution is disabled pending an official app-store release.
Keep Play Protect and all device security policies enabled. The app does not bypass unknown-source installation restrictions or parental/device policies.
EOF

sha256sum --check "$OUTPUT_DIR/doldolsite-android-checksums.txt"
echo "PASS: APK signature and keystore match; AAB signature and archive verified; SHA-256 records generated."