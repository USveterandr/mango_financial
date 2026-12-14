#!/usr/bin/env bash
# ==============================================================================
# Mango Financial — Android Release Build Script (AAB for Google Play Console)
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "=========================================="
echo "🥭 Building Mango for Google Play Store..."
echo "=========================================="

# 1. Check for Java 17 or 21
if [ -z "${JAVA_HOME:-}" ]; then
  if [ -d "/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home" ]; then
    export JAVA_HOME="/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home"
    echo "ℹ️  Found JAVA_HOME (Homebrew OpenJDK 21): $JAVA_HOME"
  elif [ -x "/usr/libexec/java_home" ]; then
    export JAVA_HOME="$(/usr/libexec/java_home -v 21 2>/dev/null || /usr/libexec/java_home -v 17 2>/dev/null || /usr/libexec/java_home 2>/dev/null || true)"
    [ -n "${JAVA_HOME:-}" ] && echo "ℹ️  Found JAVA_HOME: $JAVA_HOME"
  fi
fi
if [ -z "${JAVA_HOME:-}" ]; then
  echo "⚠️  JAVA_HOME is not set. Please install OpenJDK 21 or set JAVA_HOME before building."
fi

if [ -z "${ANDROID_HOME:-}" ] && [ -d "/opt/homebrew/share/android-commandlinetools" ]; then
  export ANDROID_HOME="/opt/homebrew/share/android-commandlinetools"
  export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"
fi

# 2. Build the production web bundle
echo "📦 Step 1/3: Building Web Assets (Vite)..."
npm run build

# 3. Sync web assets into Android Capacitor shell
echo "🔄 Step 2/3: Syncing to Android Native Shell..."
npx cap sync android

# 4. Build Android App Bundle (AAB)
echo "🚀 Step 3/3: Assembling Release Android App Bundle (.aab)..."
cd android
./gradlew bundleRelease

echo ""
echo "=============================================================================="
echo "✅ SUCCESS! Release bundle generated at:"
echo "   android/app/build/outputs/bundle/release/app-release.aab"
echo "=============================================================================="
echo "Next step: Upload this .aab file directly to your Google Play Console track."
