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
  if [ -x "/usr/libexec/java_home" ]; then
    export JAVA_HOME="$(/usr/libexec/java_home -v 21 2>/dev/null || /usr/libexec/java_home -v 17 2>/dev/null || /usr/libexec/java_home)"
    echo "ℹ️  Found JAVA_HOME: $JAVA_HOME"
  else
    echo "⚠️  JAVA_HOME is not set. Please set JAVA_HOME before building."
  fi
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
