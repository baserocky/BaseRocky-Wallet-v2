const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('Generating high-craft vector-master BaseRocky APK, Adaptive Icon, PWA, and Splash assets...');

// 1. Clean temporary preview artifacts if any
const tmpDir = '/tmp/br-assets-build';
fs.mkdirSync(tmpDir, { recursive: true });

// 2. Render 2000x2000 ultra-crisp vector emblem master (pure white on full alpha transparency)
// Center: (1000, 1000), Outer Ring Radius: 880, Inner Ring Radius: 736
// Includes uniform parallel bottom-left diagonal valley slot + 3 o'clock notch + 3D mountain facet cutouts
const M = 2000;

// Upper arc ends along a clean diagonal line parallel to the left peak's outer slope (angle ~56 deg -> vector dx=275.5, dy=-425.2)
// Diagonal slot mask cuts cleanly between the upper arc and lower mountain-wedge for uniform architectural spacing!
const emblemWhiteShapes = [
  // Upper-left-to-3-o'clock arc (ends at 142 deg -> cleaned cleanly by parallel slot mask)
  `path 'M 326.0,1566.0 A 880,880 0 1 1 1879.4,968.0 L 1735.3,968.0 A 736,736 0 1 0 434.0,1470.0 Z'`,
  // Lower 3-o'clock-to-mountain wedge + peaks
  `path 'M 1879.4,1032.0 A 880,880 0 0 1 428.5,1669.2 L 704,1244 L 810,1370 L 1000,990 L 1176,1316 L 1256,1216 L 1435,1592 A 736,736 0 0 0 1735.3,1032.0 Z'`
].join(' ');

// Cutout negative-space polygons (parallel diagonal slot trim on upper arc + 3 sharp mountain valley ridges)
const cutoutShapes = [
  // Parallel diagonal slot trim (~34px perpendicular gap parallel to line (428.5,1669.2)->(704,1244))
  `polygon 400.0,1650.7 675.5,1225.5 520.0,1124.7 260.0,1560.0`,
  // Left peak ridge cutout
  `polygon 704,1328 658,1628 776,1430`,
  // Center main peak stylized arrow/ridge cutout
  `polygon 1000,1084 1000,1608 1094,1486 1192,1508`,
  // Right peak ridge cutout
  `polygon 1256,1300 1200,1392 1306,1620`
].join(' ');

execSync(`convert -size ${M}x${M} xc:none -fill white -draw "${emblemWhiteShapes}" ${tmpDir}/emblem_raw.png`);
execSync(`convert -size ${M}x${M} xc:none -fill white -draw "${cutoutShapes}" ${tmpDir}/emblem_cutouts.png`);
execSync(`convert ${tmpDir}/emblem_raw.png ${tmpDir}/emblem_cutouts.png -compose DstOut -composite ${tmpDir}/emblem_clean_2000.png`);

// Add subtle deep royal-navy ambient drop shadow so white emblem pops crisply off cobalt gradient
execSync(
  `convert ${tmpDir}/emblem_clean_2000.png \\( +clone -background "#00103d" -shadow 38x20+0+14 \\) +swap -background none -layers merge +repage ${tmpDir}/emblem_shadow_2000.png`
);

// 3. Build rich full-bleed Base Electric-to-Royal-Cobalt radial background (1024x1024)
// Bright enough to pop against dark Android installer (#141414) & home screens, with luxury radial depth!
execSync(`convert -size 1024x1024 radial-gradient:"#006eff-#00248a" ${tmpDir}/bg_base.png`);
execSync(`convert -size 1024x1024 radial-gradient:"rgba(30,210,255,0.24)-transparent" ${tmpDir}/bg_top_glow.png`);
execSync(`convert ${tmpDir}/bg_base.png ${tmpDir}/bg_top_glow.png -geometry +0-190 -compose Screen -composite ${tmpDir}/bg_rich_1024.png`);

// Helper: compose square full-bleed icon (background + centered emblem scaled by ratio of canvas)
// Note: inside 2000x2000 master, ring diameter is 1760px (88%).
// Using scaleRatio = 0.82 -> ring diameter is 0.82 * 0.88 = 72.16% of icon width (~14% clean margin on every side!)
function buildFullBleedIcon(size, scaleRatio, outPath) {
  const emblemBox = Math.round(size * scaleRatio);
  const bgTmp = `${tmpDir}/bg_${size}.png`;
  const embTmp = `${tmpDir}/emb_${size}_${emblemBox}.png`;
  execSync(`convert ${tmpDir}/bg_rich_1024.png -filter Lanczos -resize ${size}x${size} ${bgTmp}`);
  execSync(`convert ${tmpDir}/emblem_shadow_2000.png -filter Lanczos -resize ${emblemBox}x${emblemBox} ${embTmp}`);
  execSync(`convert ${bgTmp} ${embTmp} -gravity center -composite ${outPath}`);
}

// Helper: compose circular icon with smooth anti-aliased alpha corners + subtle cobalt rim highlight
function buildRoundIcon(size, scaleRatio, outPath) {
  const tmpSq = `${tmpDir}/sq_${size}.png`;
  const mask = `${tmpDir}/circle_mask_${size}.png`;
  const rim = `${tmpDir}/circle_rim_${size}.png`;
  buildFullBleedIcon(size, scaleRatio, tmpSq);

  const cx = (size - 1) / 2;
  const r = size / 2 - 1;
  execSync(
    `convert -size ${size}x${size} xc:black -fill white -draw "circle ${cx},${cx} ${cx},1" -blur 0x0.6 ${mask}`
  );
  execSync(
    `convert -size ${size}x${size} xc:none -stroke "rgba(120,195,255,0.35)" -strokewidth ${Math.max(1, size / 64)} -fill none -draw "circle ${cx},${cx} ${cx},${Math.max(1.5, size / 64)}" ${rim}`
  );
  execSync(
    `convert ${tmpSq} ${rim} -compose Over -composite ${mask} -alpha off -compose CopyOpacity -composite ${outPath}`
  );
}

// 4. Generate Standard Web / PWA / Apple / Notification Icons (0.82 box -> 72% visual ring diameter)
buildFullBleedIcon(512, 0.82, 'public/baserocky-512.png');
fs.copyFileSync('public/baserocky-512.png', 'public/baserocky.png');
fs.copyFileSync('public/baserocky-512.png', 'public/notification-logo.png');

buildFullBleedIcon(192, 0.82, 'public/baserocky-192.png');
fs.copyFileSync('public/baserocky-192.png', 'public/notification-icon-192.png');

buildFullBleedIcon(180, 0.82, 'public/apple-touch-icon.png');
buildFullBleedIcon(64, 0.84, 'public/favicon.png');
buildFullBleedIcon(48, 0.84, `${tmpDir}/favicon_48.png`);
execSync(`convert ${tmpDir}/favicon_48.png public/favicon.ico`);
console.log('Generated standard PWA, iOS, notification, and favicon icons.');

// 5. Generate Maskable PWA Icons (0.72 box -> 63.4% visual ring diameter, safely inside W3C 80% safe circle, ZERO seams!)
buildFullBleedIcon(512, 0.72, 'public/pwa-maskable-512.png');
buildFullBleedIcon(192, 0.72, 'public/pwa-maskable-192.png');
console.log('Generated seamless maskable PWA icons (512x512 & 192x192).');

// 6. Generate Android APK Adaptive & Legacy Launcher Icons
// Adaptive Icon Spec (API 26+):
// - Foreground & Background canvas: 108dp (xxxhdpi = 432px)
// - Visible launcher viewport: 72dp (66.7% of 108dp)
// - Safe zone: 66dp (61.1% of 108dp)
// - Using foreground emblem box = 56% of 432px -> ring diameter = 56% * 0.88 = 49.3% of 108dp
//   Inside the visible 72dp squircle/circle, the ring spans 49.3 / 66.7 = 74% -> balanced 13% margin all around!
const mipmaps = [
  { dir: 'android-assets/mipmap-mdpi', legacySize: 48, adaptiveSize: 108 },
  { dir: 'android-assets/mipmap-hdpi', legacySize: 72, adaptiveSize: 162 },
  { dir: 'android-assets/mipmap-xhdpi', legacySize: 96, adaptiveSize: 216 },
  { dir: 'android-assets/mipmap-xxhdpi', legacySize: 144, adaptiveSize: 324 },
  { dir: 'android-assets/mipmap-xxxhdpi', legacySize: 192, adaptiveSize: 432 },
];

for (const m of mipmaps) {
  fs.mkdirSync(m.dir, { recursive: true });

  // Legacy & PackageInstaller square icon (full-bleed cobalt radial + 70% emblem diameter -> zero corner clipping!)
  buildFullBleedIcon(m.legacySize, 0.80, `${m.dir}/ic_launcher.png`);

  // Legacy round icon (smooth circular cutout + 70% emblem diameter)
  buildRoundIcon(m.legacySize, 0.80, `${m.dir}/ic_launcher_round.png`);

  // True transparent Adaptive Foreground (NO opaque blue box! Only centered white emblem + soft shadow)
  const fgEmblemBox = Math.round(m.adaptiveSize * 0.56);
  const fgEmbTmp = `${tmpDir}/fg_emb_${m.adaptiveSize}.png`;
  execSync(`convert ${tmpDir}/emblem_shadow_2000.png -filter Lanczos -resize ${fgEmblemBox}x${fgEmblemBox} ${fgEmbTmp}`);
  execSync(`convert -size ${m.adaptiveSize}x${m.adaptiveSize} xc:none ${fgEmbTmp} -gravity center -composite ${m.dir}/ic_launcher_foreground.png`);
}

// 7. Create Android Adaptive Background PNG (drawable-nodpi/br_launcher_bg.png) & Adaptive XMLs (mipmap-anydpi-v26/)
const nodpiDir = 'android-assets/drawable-nodpi';
fs.mkdirSync(nodpiDir, { recursive: true });
execSync(`convert ${tmpDir}/bg_rich_1024.png -filter Lanczos -resize 432x432 ${nodpiDir}/br_launcher_bg.png`);

const anydpiDir = 'android-assets/mipmap-anydpi-v26';
fs.mkdirSync(anydpiDir, { recursive: true });

const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/br_launcher_bg" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`;
fs.writeFileSync(`${anydpiDir}/ic_launcher.xml`, adaptiveXml);
fs.writeFileSync(`${anydpiDir}/ic_launcher_round.xml`, adaptiveXml);
console.log('Generated Android Adaptive Icons (mipmap-anydpi-v26, transparent foreground, rich cobalt background, and legacy mipmaps).');

// 8. Generate High-End Splash Screen (1080 x 2400) using crisp vector-master round icon
const splashW = 1080;
const splashH = 2400;

execSync(`convert -size ${splashW}x${splashH} gradient:"#040814-#08142a" ${tmpDir}/splash_base.png`);
buildRoundIcon(360, 0.82, `${tmpDir}/splash_emblem_360.png`);
execSync(`convert -size 520x520 radial-gradient:"rgba(0,95,255,0.48)-transparent" ${tmpDir}/ambient_glow.png`);
execSync(`convert -size 380x380 xc:none -stroke "#0052fe" -strokewidth 4 -fill none -draw "circle 190,190 190,6" -blur 0x3 ${tmpDir}/ring_glow.png`);
execSync(`convert -size 380x380 xc:none -stroke "#00f0ff" -strokewidth 2 -fill none -draw "circle 190,190 190,8" ${tmpDir}/ring_inner.png`);

const emblemY = 880;
const emblemX = Math.round((splashW - 360) / 2);
const glowX = Math.round((splashW - 520) / 2);
const glowY = emblemY - 80;
const ringX = Math.round((splashW - 380) / 2);
const ringY = emblemY - 10;

const compCmd = `convert ${tmpDir}/splash_base.png ` +
  `\\( ${tmpDir}/ambient_glow.png \\) -geometry +${glowX}+${glowY} -composite ` +
  `\\( ${tmpDir}/ring_glow.png \\) -geometry +${ringX}+${ringY} -composite ` +
  `\\( ${tmpDir}/ring_inner.png \\) -geometry +${ringX}+${ringY} -composite ` +
  `\\( ${tmpDir}/splash_emblem_360.png \\) -geometry +${emblemX}+${emblemY} -composite ` +
  `-pointsize 62 -font DejaVu-Sans-Bold -fill "#ffffff" -gravity north -annotate +0+1300 "BaseRocky" ` +
  `-pointsize 26 -font DejaVu-Sans-Bold -fill "#00f0ff" -gravity north -annotate +0+1385 "•  W A L L E T  •" ` +
  `-pointsize 22 -font DejaVu-Sans -fill "#7388a6" -gravity north -annotate +0+1435 "Next-Gen Web3 Trading & Asset Management" ` +
  `-stroke "#1b2940" -strokewidth 4 -draw "roundrectangle 390,1540 690,1546 3,3" ` +
  `-stroke "#0052fe" -strokewidth 4 -draw "roundrectangle 440,1540 620,1546 3,3" ` +
  `-stroke "#00f0ff" -strokewidth 2 -draw "roundrectangle 490,1541 570,1545 2,2" ` +
  `-pointsize 20 -font DejaVu-Sans -fill "#4e6584" -gravity south -annotate +0+140 "Secured with Hardware-Grade Cryptography" ` +
  `-pointsize 18 -font DejaVu-Sans -fill "#2f4058" -gravity south -annotate +0+105 "BaseRocky Foundation • Base Network" ` +
  `public/splash.png`;

execSync(compCmd);

fs.mkdirSync('android-assets/drawable', { recursive: true });
fs.copyFileSync('public/splash.png', 'android-assets/drawable/splash.png');
console.log('Successfully generated public/splash.png and android-assets/drawable/splash.png');

// Cleanup temporary files
fs.rmSync(tmpDir, { recursive: true, force: true });
console.log('All BaseRocky icon & splash assets generated cleanly!');
