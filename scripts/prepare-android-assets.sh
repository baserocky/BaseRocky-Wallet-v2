#!/bin/bash
set -e

echo "🚀 [BaseRocky] Injecting official BaseRocky Rocky Mountain logo assets into Android APK project..."

RES_DIR="android/app/src/main/res"

# 1. Periksa apakah folder android sudah dibuat
if [ ! -d "$RES_DIR" ]; then
  echo "⚠️ Android res directory not found yet ($RES_DIR). Skipping injection."
  exit 0
fi

# 2. Copy pre-scaled launcher icons dan splash dari android-assets/ jika tersedia
if [ -d "android-assets" ]; then
  echo "📦 Copying pre-rendered BaseRocky Rocky Mountain icons from android-assets/..."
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

# 4. Ganti Background, Status Bar, & Navigation Bar Color di Android Values menjadi Hitam #0d1117 agar menyatu dengan UI aplikasi
VALUES_DIR="$RES_DIR/values"
if [ -d "$VALUES_DIR" ]; then
  mkdir -p "$VALUES_DIR"
  cat << 'EOF' > "$VALUES_DIR/colors.xml"
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">#0d1117</color>
    <color name="colorPrimaryDark">#0d1117</color>
    <color name="colorAccent">#00f0ff</color>
    <color name="splash_background">#0d1117</color>
    <color name="windowBackground">#0d1117</color>
</resources>
EOF

  cat << 'EOF' > "$VALUES_DIR/styles.xml"
<?xml version="1.0" encoding="utf-8"?>
<resources xmlns:tools="http://schemas.android.com/tools">
    <style name="AppTheme" parent="Theme.AppCompat.Light.DarkActionBar">
        <item name="colorPrimary">@color/colorPrimary</item>
        <item name="colorPrimaryDark">@color/colorPrimaryDark</item>
        <item name="colorAccent">@color/colorAccent</item>
        <item name="android:statusBarColor">@color/colorPrimaryDark</item>
        <item name="android:navigationBarColor">@color/colorPrimaryDark</item>
        <item name="android:windowLightStatusBar">false</item>
        <item name="android:windowLightNavigationBar" tools:targetApi="27">false</item>
    </style>

    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:background">@null</item>
        <item name="android:statusBarColor">@color/colorPrimaryDark</item>
        <item name="android:navigationBarColor">@color/colorPrimaryDark</item>
        <item name="android:windowLightStatusBar">false</item>
        <item name="android:windowLightNavigationBar" tools:targetApi="27">false</item>
    </style>

    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="android:background">@drawable/splash</item>
        <item name="android:statusBarColor">@color/colorPrimaryDark</item>
        <item name="android:navigationBarColor">@color/colorPrimaryDark</item>
        <item name="android:windowLightStatusBar">false</item>
        <item name="android:windowLightNavigationBar" tools:targetApi="27">false</item>
    </style>
</resources>
EOF
fi

echo "✅ [BaseRocky] Android assets, status bar, & navigation bar successfully set to dark #0d1117!"
