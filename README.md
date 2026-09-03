# 🐕 BaseRocky Multi-Chain Web3 Wallet

BaseRocky Wallet adalah dompet Web3 multi-chain non-kustodial dengan dukungan jaringan **Base, Ethereum, BNB Chain, Solana, Arbitrum, Polygon, Optimism, Avalanche, Linea, Scroll, & Blast**.

---

## 🚀 Panduan Deployment: GitHub ke Hosting

Anda dapat mendeploy proyek ini ke berbagai penyedia hosting secara gratis dan mudah dalam 2 menit.

---

### Cara 1: Export / Push ke GitHub Terlebih Dahulu

1. **Download ZIP atau Export ke GitHub dari AI Studio**:
   - Klik menu **Settings** (titik tiga di kanan atas AI Studio) > pilih **Export to GitHub** atau **Download ZIP**.
2. **Jika menggunakan terminal Git**:
   ```bash
   git init
   git add .
   git commit -m "feat: initial BaseRocky Wallet release"
   git branch -M main
   git remote add origin https://github.com/USERNAME_ANDA/baserocky-wallet.git
   git push -u origin main
   ```

---

### 🌐 Opsi IDwebhost (cPanel / Git Version Control / File Manager)

Karena **IDwebhost** menggunakan cPanel (Apache web server), Anda dapat menjalankannya dengan sangat mudah:

#### Cara 1: Menggunakan cPanel Git Version Control IDwebhost
1. Login ke **cPanel IDwebhost** Anda.
2. Buka menu **"Git™ Version Control"** > Klik **"Create"**.
3. Masukkan URL GitHub repository Anda (contoh: `https://github.com/USERNAME/baserocky-wallet.git`).
4. Tentukan folder target (misalnya folder `public_html`).
5. Klik **"Create"**.
6. Jika cPanel mendukung Node.js: Masuk ke **Setup Node.js App** di cPanel > buat app dan jalankan `npm run build`.

#### Cara 2: Build Lokal / GitHub Release lalu Upload ke `public_html` (Paling Praktis)
1. Jalankan `npm run build` di komputer lokal atau biarkan GitHub Actions mem-build otomatis.
2. Seluruh file hasil build ada di dalam folder `dist/` (termasuk file `.htaccess` yang sudah kami sertakan otomatis untuk cPanel).
3. Buka **cPanel IDwebhost** > **File Manager** > masuk ke folder `public_html`.
4. Upload semua isi file dari folder `dist/` ke `public_html`.
5. Buka domain Anda di browser — website dompet Web3 langsung aktif!

#### Cara 3: Otomatisasi GitHub Actions ke FTP IDwebhost
Kami telah menyertakan file `.github/workflows/deploy-idwebhost.yml`.
- Di GitHub repo Anda: Buka **Settings** > **Secrets and variables** > **Actions**.
- Buat 3 secret:
  - `FTP_SERVER` (contoh: `ftp.domainanda.com` atau IP server IDwebhost)
  - `FTP_USERNAME` (username cPanel/FTP Anda)
  - `FTP_PASSWORD` (password cPanel/FTP Anda)
- Setiap kali Anda melakukan `git push` ke GitHub, GitHub akan otomatis me-build dan mengirim file website langsung ke `public_html` IDwebhost Anda!

---

### 🌐 Opsi A: Deploy ke Vercel (Rekomendasi - Paling Cepat & Gratis)

1. Buka [vercel.com](https://vercel.com) dan login menggunakan akun GitHub Anda.
2. Klik tombol **"Add New..."** > **"Project"**.
3. Pilih repository `baserocky-wallet` yang baru saja Anda push.
4. Pengaturan Build (otomatis terdeteksi):
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`
5. Klik **"Deploy"**. Dalam ~60 detik dompet Web3 Anda sudah live dengan domain kustom atau `.vercel.app`!

---

### 🌐 Opsi B: Deploy ke Netlify (Gratis)

1. Buka [netlify.com](https://netlify.com) dan login via GitHub.
2. Klik **"Add new site"** > **"Import an existing project"**.
3. Pilih repository GitHub Anda.
4. Pengaturan:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
5. Klik **"Deploy Site"**. File `public/_redirects` sudah dikonfigurasi otomatis untuk routing SPA.

---

### 🌐 Opsi C: Deploy Full-Stack ke Render / Railway (Gratis / Free Tier)

Jika ingin menjalankan server Node.js backend (`server.ts`):

1. **Di Render.com**:
   - Buat **New Web Service** > Hubungkan repo GitHub.
   - **Environment**: `Node`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm run start`
2. **Di Railway.app**:
   - Buat project baru dari GitHub repo, Railway akan otomatis mendeteksi `Dockerfile` atau `npm start`.

---

### 🐳 Opsi D: Deploy menggunakan Docker / VPS (Ubuntu)

```bash
# 1. Build image Docker
docker build -t baserocky-wallet .

# 2. Jalankan container di port 3000
docker run -d -p 3000:3000 --name baserocky baserocky-wallet
```

---

## 🛠️ Menjalankan Secara Lokal (Local Development)

```bash
# 1. Install dependencies
npm install

# 2. Jalankan development server
npm run dev

# 3. Buka di browser
# http://localhost:3000
```

---

## 🔒 Fitur Keamanan
- **AES-256-GCM + PBKDF2 Client-Side Vault Encryption**
- **Non-Custodial (Zero-Knowledge Server)**
- **Stealth Developer Mode (Invisible Admin)**
- **Multi-RPC Resilient Fallback Network Engine**
