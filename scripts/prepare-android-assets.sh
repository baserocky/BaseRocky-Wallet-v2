#!/bin/bash
set -e

echo "🚀 [BaseRocky] Injecting official Cyber Shiba mascot assets into Android APK project..."

RES_DIR="android/app/src/main/res"

# 1. Periksa apakah folder android sudah dibuat
if [ ! -d "$RES_DIR" ]; then
  echo "⚠️ Android res directory not found yet ($RES_DIR). Skipping injection."
  exit 0
fi

# 2. Copy pre-scaled launcher icons dan splash dari android-assets/ jika tersedia
if [ -d "android-assets" ]; then
  echo "📦 Copying pre-rendered Cyber Shiba icons from android-assets/..."
  cp -r android-assets/* "$RES_DIR/"
fi

# 3. Pastikan Splash Screen juga disalin ke seluruh folder drawable-port
if [ -f "public/splash.png" ]; then
  DRAWABLE_DIRS=(
    "drawable"
    "drawable-port-mdpi"
    "drawable-port-hdpi"
    "drawable-port-xhdpi"
    "drawable-port-xxhdpi"
    "drawable-port-xxxhdpi"
    "drawable-land-mdpi"
    "drawable-land-hdpi"
    "drawable-land-xhdpi"
    "drawable-land-xxhdpi"
    "drawable-land-xxxhdpi"
  )

  for d_dir in "${DRAWABLE_DIRS[@]}"; do
    target_drawable="$RES_DIR/$d_dir"
    mkdir -p "$target_drawable"
    cp -f "public/splash.png" "$target_drawable/splash.png" 2>/dev/null || true
  done
fi

# 4. Ganti Background Color di Android Values menjadi Dark #0a0d14
VALUES_DIR="$RES_DIR/values"
if [ -d "$VALUES_DIR" ]; then
  mkdir -p "$VALUES_DIR"
  cat << 'EOF' > "$VALUES_DIR/colors.xml"
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">#00f0ff</color>
    <color name="colorPrimaryDark">#0a0d14</color>
    <color name="colorAccent">#00f0ff</color>
    <color name="splash_background">#0a0d14</color>
    <color name="windowBackground">#0a0d14</color>
</resources>
EOF
fi

echo "✅ [BaseRocky] Android assets successfully injected with official Cyber Shiba mascot & dark splash!"
