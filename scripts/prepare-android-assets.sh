#!/bin/bash
set -e

echo "🚀 [BaseRocky] Injecting official BaseRocky Rocky Mountain logo assets into Android APK project..."

RES_DIR="android/app/src/main/res"

# 1. Periksa apakah folder android sudah dibuat
if [ ! -d "$RES_DIR" ]; then
  echo "⚠️ Android res directory not found yet ($RES_DIR). Skipping injection."
  exit 0
fi

# 2. Hapus default Capacitor foreground/background XML yang bertentangan agar Adaptive Icon menggunakan aset BaseRocky
rm -f "$RES_DIR/drawable/ic_launcher_foreground.xml" \
      "$RES_DIR/drawable-v24/ic_launcher_foreground.xml" \
      "$RES_DIR/drawable/ic_launcher_background.xml" \
      "$RES_DIR/mipmap-anydpi-v26/ic_launcher.xml" \
      "$RES_DIR/mipmap-anydpi-v26/ic_launcher_round.xml"

# 3. Copy pre-scaled launcher icons, adaptive XML (mipmap-anydpi-v26), background (drawable-nodpi), dan splash dari android-assets/
if [ -d "android-assets" ]; then
  echo "📦 Copying pre-rendered BaseRocky Rocky Mountain icons & adaptive XMLs from android-assets/..."
  cp -rf android-assets/* "$RES_DIR/"
fi

# 4. Pastikan Splash Screen juga disalin ke seluruh folder drawable-port/land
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

# 5. Ganti Background, Status Bar, Navigation Bar, & fallback ic_launcher_background color menjadi tema BaseRocky
VALUES_DIR="$RES_DIR/values"
if [ -d "$VALUES_DIR" ] || mkdir -p "$VALUES_DIR"; then
  cat << 'EOF' > "$VALUES_DIR/ic_launcher_background.xml"
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#0038C8</color>
</resources>
EOF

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

echo "✅ [BaseRocky] Android adaptive icons, legacy mipmaps, splash, status bar, & navigation bar configured!"
