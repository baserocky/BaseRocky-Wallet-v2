# Panduan Deploy BaseRocky Wallet — Cloudflare Pages + Workers (100% Gratis, Tanpa Kartu Kredit)

Jalur ini menggantikan Railway sepenuhnya tanpa biaya bulanan, tanpa kartu kredit, **tanpa *sleep***, dan dilengkapi **penyimpanan permanen Cloudflare KV** (kuota gratis: 100.000 request/hari).

---

## Langkah 1 — Buat Database Gratis (Cloudflare KV)
1. Buka **dash.cloudflare.com** (login gratis tanpa kartu).
2. Di menu kiri, pilih **Storage & Databases → KV** (atau **Workers & Pages → KV**).
3. Klik **Create namespace**.
4. Beri nama: **`BASEROCKY_KV`**, lalu klik **Add**.
5. Salin **Namespace ID** yang muncul.

---

## Langkah 2 — Buat Backend API Gratis (Cloudflare Worker)
1. Di menu kiri, pilih **Workers & Pages → Create → Create Worker**.
2. Beri nama: **`baserocky-api`**, lalu klik **Deploy**.
3. Setelah jadi, klik **Edit Code**.
4. Hapus seluruh isi contoh di editor, lalu salin-tempel isi file **`cloudflare/worker.js`** (versi JavaScript siap pakai dari `cloudflare/worker.ts`) ke editor Worker.
5. Klik **Deploy** (pojok kanan atas).

### Hubungkan KV & Secret ke Worker
Masuk ke **Worker `baserocky-api` → Settings**:
1. **Bindings → Add → KV Namespace**:
   - **Variable name**: `BASEROCKY_KV` *(harus persis huruf besar)*
   - **KV namespace**: pilih `BASEROCKY_KV`
   - Simpan & Deploy.
2. **Variables and Secrets → Add**:
   - Tambahkan **`ADMIN_PASSCODE`** (Type: **Secret**) — isi sandi login Developer Control Hub (minimal 6 karakter, jangan sama dengan PIN lama yang pernah terlihat di screenshot).
   - Tambahkan **`ADMIN_SESSION_SECRET`** (Type: **Secret**) — isi teks acak panjang (minimal 24 karakter).
   - Tambahkan **`ALLOWED_ORIGINS`** (Type: **Text**) — isi:
     ```
     https://baserocky.com,https://www.baserocky.com
     ```
   - *(Semua subdomain `*.pages.dev` sudah diizinkan otomatis oleh Worker.)*

### Tes Worker
Buka URL Worker Anda di browser:
```
https://baserocky-api.USERNAME.workers.dev/api/health
```
Pastikan muncul JSON dengan:
- `"status": "ok"`
- `"kvBound": true`

---

## Langkah 3 — Hubungkan Cloudflare Pages (Frontend) ke Worker
1. Buka **Cloudflare Pages** Anda → **Settings → Build & deployments**:
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
2. Buka **Settings → Environment variables**, tambahkan:
   - **`VITE_API_BASE_URL`** = `https://baserocky-api.USERNAME.workers.dev` *(ganti dengan URL Worker Anda, **tanpa** garis miring `/` di akhir)*
3. Klik **Retry deployment / Deploy ulang** di Cloudflare Pages.
4. Sambungkan custom domain `baserocky.com` & `www.baserocky.com` di menu **Custom domains** Cloudflare Pages.

---

## Catatan Jujur (Apa yang Didukung di Worker Gratis)
- **Aktif penuh & tersimpan permanen di KV**: Health check, login/sesi admin, config global (RTP Game Hub, Earn/Loan/Futures config, QRIS, biaya create token & launchpad), kampanye & approval Presale, pair/pengajuan listing & posisi Futures, pool likuiditas, token deployed, plus proxy anti-CORS **DexScreener**, **CoinGecko**, dan **EVM RPC Inspector**.
- **Belum ikut dipindah ke Worker**: fitur berat khusus Node.js seperti Web Push Notification VAPID, AI Gemini backend proxy, dan sebagian endpoint P2P/Bot lanjutan akan mengembalikan respon JSON `501` yang rapi (tidak membuat web error/crash).
