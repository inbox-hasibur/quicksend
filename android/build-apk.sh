#!/usr/bin/env bash
set -euo pipefail

# Build a real, signed, offline-bundled QuickSend Android APK using the Android SDK CLI tools.
# Zero Gradle downloads required. Works on Linux/macOS with ANDROID_HOME and JDK 11+.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
WEB_DIR="$ROOT_DIR/build/offline-web"
BUILD_DIR="$SCRIPT_DIR/build"
DIST_DIR="$ROOT_DIR/dist"
APK_OUT="$DIST_DIR/QuickSend-android.apk"

ANDROID_SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/opt/android-sdk}}"
PLATFORM_JAR="$(ls -1 "$ANDROID_SDK"/platforms/android-*/android.jar 2>/dev/null | sort -V | tail -n1 || true)"
BUILD_TOOLS="$(ls -1d "$ANDROID_SDK"/build-tools/* 2>/dev/null | sort -V | tail -n1 || true)"

if [[ -z "$PLATFORM_JAR" || ! -f "$PLATFORM_JAR" ]]; then
  echo "ERROR: Android platform android.jar not found in $ANDROID_SDK/platforms/" >&2
  exit 1
fi
if [[ -z "$BUILD_TOOLS" || ! -d "$BUILD_TOOLS" ]]; then
  echo "ERROR: Android build-tools not found in $ANDROID_SDK/build-tools/" >&2
  exit 1
fi

echo "[android] Using platform: $PLATFORM_JAR"
echo "[android] Using build-tools: $BUILD_TOOLS"

# Build offline web bundle if missing
if [[ ! -f "$WEB_DIR/index.html" ]]; then
  echo "[android] Offline web bundle missing; building now..."
  (cd "$ROOT_DIR" && node scripts/build-offline-web.mjs)
fi

rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR/compiled-res" "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex" "$BUILD_DIR/assets/www" "$DIST_DIR"

# Copy bundled static web assets into APK assets
cp -R "$WEB_DIR"/. "$BUILD_DIR/assets/www/"

# Compile Android resources
"$BUILD_TOOLS/aapt2" compile \
  --dir "$SCRIPT_DIR/res" \
  -o "$BUILD_DIR/compiled-res/res.zip"

# Link resources + generate R.java + base APK
"$BUILD_TOOLS/aapt2" link \
  -I "$PLATFORM_JAR" \
  --manifest "$SCRIPT_DIR/AndroidManifest.xml" \
  --java "$BUILD_DIR/gen" \
  --auto-add-overlay \
  -A "$BUILD_DIR/assets" \
  -o "$BUILD_DIR/unsigned.apk" \
  "$BUILD_DIR/compiled-res/res.zip"

# Compile Java sources
find "$SCRIPT_DIR/src" "$BUILD_DIR/gen" -name "*.java" > "$BUILD_DIR/sources.txt"
javac --release 11 \
  -cp "$PLATFORM_JAR" \
  -d "$BUILD_DIR/classes" \
  @"$BUILD_DIR/sources.txt"

# Convert classes to DEX bytecode
find "$BUILD_DIR/classes" -name "*.class" > "$BUILD_DIR/classes.txt"
"$BUILD_TOOLS/d8" \
  --lib "$PLATFORM_JAR" \
  --min-api 24 \
  --output "$BUILD_DIR/dex" \
  $(cat "$BUILD_DIR/classes.txt")

# Add classes.dex to APK
(cd "$BUILD_DIR/dex" && zip -q "$BUILD_DIR/unsigned.apk" classes.dex)

# Align APK
"$BUILD_TOOLS/zipalign" -f -p 4 "$BUILD_DIR/unsigned.apk" "$BUILD_DIR/aligned.apk"

# Sign APK (use provided keystore env vars in CI, otherwise generate release signing keystore locally)
KEYSTORE_PATH="${ANDROID_KEYSTORE_PATH:-$BUILD_DIR/quicksend-release.jks}"
KEY_ALIAS="${ANDROID_KEY_ALIAS:-quicksend}"
KEY_PASS="${ANDROID_KEYSTORE_PASSWORD:-quicksend2026}"

if [[ ! -f "$KEYSTORE_PATH" ]]; then
  echo "[android] Generating release signing keystore..."
  keytool -genkeypair -v \
    -keystore "$KEYSTORE_PATH" \
    -alias "$KEY_ALIAS" \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -storepass "$KEY_PASS" \
    -keypass "$KEY_PASS" \
    -dname "CN=QuickSend, OU=IncodeBD, O=QuickSend, L=Dhaka, S=Dhaka, C=BD" \
    >/dev/null 2>&1
fi

"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE_PATH" \
  --ks-key-alias "$KEY_ALIAS" \
  --ks-pass "pass:$KEY_PASS" \
  --key-pass "pass:$KEY_PASS" \
  --out "$APK_OUT" \
  "$BUILD_DIR/aligned.apk"

"$BUILD_TOOLS/apksigner" verify "$APK_OUT"
ls -lh "$APK_OUT"
echo "[android] Success! Signed APK ready at $APK_OUT"
