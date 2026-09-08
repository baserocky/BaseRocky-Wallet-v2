#!/bin/bash
set -e

echo "🚀 [BaseRocky] Injecting official Cyber Shiba mascot assets into Android APK project..."

SOURCE_ICON="public/baserocky.png"
SOURCE_SPLASH="public/splash.png"
RES_DIR="android/app/src/main/res"

if [ ! -f "$SOURCE_ICON" ]; then
  echo "❌ Error: $SOURCE_ICON not found!"
  exit 1
fi

# 1. Pastikan Splash Screen 1080x1920 tersedia
if [ ! -f "$SOURCE_SPLASH" ]; then
  echo "🎨 Generating 1080x1920 Dark Cyber Splash..."
  convert -size 1080x1920 xc:"#0a0d14" \( "$SOURCE_ICON" -resize 380x380 \) -gravity center -composite "$SOURCE_SPLASH"
fi

# 2. Periksa apakah folder android sudah dibuat
if [ ! -d "$RES_DIR" ]; then
  echo "⚠️ Android res directory not found yet ($RES_DIR). Skipping injection."
  exit 0
fi

# 3. Inject App Launcher Icons (Semua DPI)
declare -A ICON_SIZES=(
  ["mipmap-mdpi"]="48x48"
  ["mipmap-hdpi"]="72x72"
  ["mipmap-xhdpi"]="96x96"
  ["mipmap-xxhdpi"]="144x144"
  ["mipmap-xxxhdpi"]="192x192"
)

for dir in "${!ICON_SIZES[@]}"; do
  target_dir="$RES_DIR/$dir"
  size="${ICON_SIZES[$dir]}"
  mkdir -p "$target_dir"
  
  echo "📦 Generating $dir icons ($size)..."
  convert "$SOURCE_ICON" -resize "$size" "$target_dir/ic_launcher.png"
  convert "$SOURCE_ICON" -resize "$size" "$target_dir/ic_launcher_round.png"
  convert "$SOURCE_ICON" -resize "$size" "$target_dir/ic_launcher_foreground.png"
done

# 4. Inject Splash Screen (Menggantikan Splash Putih Bawaan Capacitor)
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
  if [ -d "$target_drawable" ] || [ "$d_dir" = "drawable" ] || [ "$d_dir" = "drawable-port-xxxhdpi" ]; then
    mkdir -p "$target_drawable"
    cp -f "$SOURCE_SPLASH" "$target_drawable/splash.png" 2>/dev/null || true
  fi
done

# 5. Ganti Background Color di Android Values menjadi Dark #0a0d14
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
