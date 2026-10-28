const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const srcMaster = 'public/assets/aistudio/1792173821024_1_eb45da52.jpg';
if (!fs.existsSync(srcMaster)) {
  console.error('Master image not found:', srcMaster);
  process.exit(1);
}

console.log('Generating ultra-high-fidelity BaseRocky assets...');

// Step 1: Crop tightly centered square emblem from master image (center cx=1020, cy=643, size=1080x1080)
// This gives pure #0052fe background without any photo borders or dark artifacts!
execSync(`convert ${srcMaster} -crop 1080x1080+480+103 +repage /tmp/br_emblem_1080.png`);
console.log('Generated /tmp/br_emblem_1080.png');

// Step 2: Generate standard icons (any purpose)
execSync(`convert /tmp/br_emblem_1080.png -filter Lanczos -resize 512x512 public/baserocky-512.png`);
execSync(`convert /tmp/br_emblem_1080.png -filter Lanczos -resize 512x512 public/baserocky.png`);
execSync(`convert /tmp/br_emblem_1080.png -filter Lanczos -resize 512x512 public/notification-logo.png`);
execSync(`convert /tmp/br_emblem_1080.png -filter Lanczos -resize 192x192 public/baserocky-192.png`);
execSync(`convert /tmp/br_emblem_1080.png -filter Lanczos -resize 192x192 public/notification-icon-192.png`);
execSync(`convert /tmp/br_emblem_1080.png -filter Lanczos -resize 180x180 public/apple-touch-icon.png`);
execSync(`convert /tmp/br_emblem_1080.png -filter Lanczos -resize 64x64 public/favicon.png`);
execSync(`convert /tmp/br_emblem_1080.png -filter Lanczos -resize 48x48 public/favicon.ico`);
console.log('Generated standard icons.');

// Step 3: Generate Maskable PWA Icons (Android Adaptive Icon compliant)
// Maskable requirement: 40% safe zone radius. Emblem occupies ~65% of canvas, padded with exact #0052fe.
// 512x512: emblem is 332x332 centered on 512x512 canvas of #0052fe
execSync(`convert /tmp/br_emblem_1080.png -resize 332x332 /tmp/br_maskable_inner_512.png`);
execSync(`convert -size 512x512 xc:"#0052fe" /tmp/br_maskable_inner_512.png -gravity center -composite public/pwa-maskable-512.png`);

// 192x192: emblem is 124x124 centered on 192x192 canvas of #0052fe
execSync(`convert /tmp/br_emblem_1080.png -resize 124x124 /tmp/br_maskable_inner_192.png`);
execSync(`convert -size 192x192 xc:"#0052fe" /tmp/br_maskable_inner_192.png -gravity center -composite public/pwa-maskable-192.png`);
console.log('Generated maskable PWA icons (512x512 & 192x192).');

// Step 4: Generate Android APK launcher icons for all mipmap directories
const mipmaps = [
  { dir: 'android-assets/mipmap-mdpi', size: 48, maskSize: 32 },
  { dir: 'android-assets/mipmap-hdpi', size: 72, maskSize: 48 },
  { dir: 'android-assets/mipmap-xhdpi', size: 96, maskSize: 64 },
  { dir: 'android-assets/mipmap-xxhdpi', size: 144, maskSize: 96 },
  { dir: 'android-assets/mipmap-xxxhdpi', size: 192, maskSize: 128 },
];

for (const m of mipmaps) {
  if (!fs.existsSync(m.dir)) fs.mkdirSync(m.dir, { recursive: true });
  // Square & round launcher icon
  execSync(`convert /tmp/br_emblem_1080.png -resize ${m.size}x${m.size} ${m.dir}/ic_launcher.png`);
  execSync(`convert /tmp/br_emblem_1080.png -resize ${m.size}x${m.size} ${m.dir}/ic_launcher_round.png`);
  
  // Adaptive foreground with safe padding
  const fgCanvas = m.size * 2; // adaptive foreground canvas
  const fgEmblem = Math.round(fgCanvas * 0.6);
  execSync(`convert /tmp/br_emblem_1080.png -resize ${fgEmblem}x${fgEmblem} /tmp/fg_inner.png`);
  execSync(`convert -size ${fgCanvas}x${fgCanvas} xc:transparent /tmp/fg_inner.png -gravity center -composite ${m.dir}/ic_launcher_foreground.png`);
}
console.log('Generated Android mipmap launcher icons.');

// Step 5: Generate Bitget-Style High-End Splash Screen (1080 x 2400)
// Design:
// - Deep space obsidian gradient (#040814 -> #071228)
// - Centered glowing circular emblem (diameter ~360px)
// - Shimmering ambient electric-blue ring & radial aura glow
// - Futuristic typography: "BaseRocky" + cyan "WALLET" badge
// - Tagline: "Decentralized • Non-Custodial • Base L2"
// - Bitget-style luminous progress bar & hardware-grade encryption badge

const splashW = 1080;
const splashH = 2400;

// Base canvas gradient
execSync(`convert -size ${splashW}x${splashH} gradient:"#040814-#08142a" /tmp/splash_base.png`);

// Emblem with circular alpha mask so it never has harsh box corners!
execSync(`convert /tmp/br_emblem_1080.png -resize 360x360 /tmp/emblem_360.png`);
// Create circular mask for emblem
execSync(`convert -size 360x360 xc:black -fill white -draw "circle 180,180 180,2" -blur 0x1 /tmp/circle_mask_360.png`);
execSync(`convert /tmp/emblem_360.png /tmp/circle_mask_360.png -alpha off -compose CopyOpacity -composite /tmp/emblem_360_circle.png`);

// Ambient radial glow behind emblem (500x500)
execSync(`convert -size 500x500 radial-gradient:"rgba(0,82,254,0.5)-transparent" /tmp/ambient_glow.png`);

// Glowing border ring around emblem (376x376)
execSync(`convert -size 376x376 xc:transparent -stroke "#0052fe" -strokewidth 4 -fill none -draw "circle 188,188 188,5" -blur 0x2 /tmp/ring_glow.png`);
execSync(`convert -size 376x376 xc:transparent -stroke "#00f0ff" -strokewidth 2 -fill none -draw "circle 188,188 188,6" /tmp/ring_inner.png`);

// Composite emblem elements at vertical position Y = 920 (above center for perfect visual balance)
const emblemY = 880;
const emblemX = Math.round((splashW - 360) / 2); // 360
const glowX = Math.round((splashW - 500) / 2);
const glowY = emblemY - 70;
const ringX = Math.round((splashW - 376) / 2);
const ringY = emblemY - 8;

let compCmd = `convert /tmp/splash_base.png ` +
  `\\( /tmp/ambient_glow.png \\) -geometry +${glowX}+${glowY} -composite ` +
  `\\( /tmp/ring_glow.png \\) -geometry +${ringX}+${ringY} -composite ` +
  `\\( /tmp/ring_inner.png \\) -geometry +${ringX}+${ringY} -composite ` +
  `\\( /tmp/emblem_360_circle.png \\) -geometry +${emblemX}+${emblemY} -composite ` +
  // Title Typography: "BaseRocky" in bold white
  `-pointsize 62 -font DejaVu-Sans-Bold -fill "#ffffff" -gravity north -annotate +0+1300 "BaseRocky" ` +
  // Cyan Badge: "WALLET"
  `-pointsize 26 -font DejaVu-Sans-Bold -fill "#00f0ff" -gravity north -annotate +0+1385 "•  W A L L E T  •" ` +
  // Tagline: "Decentralized • Non-Custodial • Base L2"
  `-pointsize 22 -font DejaVu-Sans -fill "#7388a6" -gravity north -annotate +0+1435 "Next-Gen Web3 Trading & Asset Management" ` +
  // Bitget Style Minimalist Progress Bar track at Y = 1560
  `-stroke "#1b2940" -strokewidth 4 -draw "roundrectangle 390,1540 690,1546 3,3" ` +
  `-stroke "#0052fe" -strokewidth 4 -draw "roundrectangle 440,1540 620,1546 3,3" ` +
  `-stroke "#00f0ff" -strokewidth 2 -draw "roundrectangle 490,1541 570,1545 2,2" ` +
  // Security / Status Badge at bottom
  `-pointsize 20 -font DejaVu-Sans -fill "#4e6584" -gravity south -annotate +0+140 "Secured with Hardware-Grade Cryptography" ` +
  `-pointsize 18 -font DejaVu-Sans -fill "#2f4058" -gravity south -annotate +0+105 "BaseRocky Foundation • Base Network" ` +
  `public/splash.png`;

execSync(compCmd);

// Copy to android-assets/drawable/splash.png
if (!fs.existsSync('android-assets/drawable')) fs.mkdirSync('android-assets/drawable', { recursive: true });
fs.copyFileSync('public/splash.png', 'android-assets/drawable/splash.png');

console.log('Successfully generated public/splash.png and android-assets/drawable/splash.png');
console.log('All icons and Bitget-style splash assets completed with 100% precision!');
