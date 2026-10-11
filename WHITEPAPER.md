# BASEROCKY ($BROCK) WHITEPAPER v2.0
**The Next-Generation Decentralized Web3 Super-App & Provably Fair GameFi Ecosystem on Base Network**

*Official Documentation & Technical Architecture*  
*Network: Base L2 (Ethereum Layer 2 by Coinbase)*  
*Token Symbol: $BROCK | Contract: `0x8888bA5E40c54145D7A94EcFaD38Eb6Eb7371900`*  
*Website: [https://baserocky.xyz](https://baserocky.xyz)*  

---

## DAFTAR ISI / TABLE OF CONTENTS

1. [Executive Summary / Ringkasan Eksekutif](#1-executive-summary--ringkasan-eksekutif)
2. [Latar Belakang & Permasalahan / Problem Statement](#2-latar-belakang--permasalahan--problem-statement)
3. [Solusi & Arsitektur BaseRocky / The Solution & Architecture](#3-solusi--arsitektur-baserocky--the-solution--architecture)
   - 3.1 Non-Custodial Multi-Chain Smart Wallet
   - 3.2 Google Drive Cloud Vault Encryption (AES-256-GCM)
   - 3.3 Gateway Pembayaran QRIS & Fiat On/Off-Ramp Otomatis
   - 3.4 P2P Escrow Market (IDR & USD)
4. [Ekosistem GameFi: Gates of Rocky & Provably Fair Engine](#4-ekosistem-gamefi-gates-of-rocky--provably-fair-engine)
   - 4.1 Mekanisme Permainan Pragmatic-Style Tumble & Cascading
   - 4.2 Verifikasi Matematika Provably Fair (SHA-256 & Client Nonce)
   - 4.3 Integrasi Saldo Riil IDR (Rupiah) & Kripto
   - 4.4 Multiplier Orbs Petir Rocky hingga 10.000x Max Win
5. [Tokenomik $BROCK / Tokenomics & Utility](#5-tokenomik-brock--tokenomics--utility)
   - 5.1 Informasi Token & Spesifikasi Kontrak
   - 5.2 Distribusi & Alokasi Pasokan
   - 5.3 Mekanisme Pembakaran Deflasioner (Deflationary Auto-Burn)
   - 5.4 Pembagian Pendapatan & Imbalan Staking (Revenue Sharing)
6. [Fitur DeFi & Infrastruktur Perdagangan / DeFi Suite](#6-fitur-defi--infrastruktur-perdagangan--defi-suite)
   - 6.1 DEX Swaps & Liquidity Pools (Aerodrome & Uniswap V3)
   - 6.2 Perdagangan Perpetual Futures (Leverage hingga 100x)
   - 6.3 Radar AI Alpha Signals & Bot Perdagangan Otomatis
   - 6.4 Pabrik Token ERC-20 (No-Code Token Deployer)
7. [Keamanan, Audit, & Transparansi / Security & Audits](#7-keamanan-audit--transparansi--security--audits)
8. [Peta Jalan Strategis / Strategic Roadmap](#8-peta-jalan-strategis--strategic-roadmap)
9. [Disclaimer & Pemberitahuan Hukum / Legal Notice](#9-disclaimer--pemberitahuan-hukum--legal-notice)

---

## 1. Executive Summary / Ringkasan Eksekutif

**BaseRocky ($BROCK)** adalah ekosistem Super-App Web3 terdesentralisasi terintegrasi yang dibangun di atas **Base Network**, blockchain Layer-2 Ethereum berkecepatan tinggi dengan biaya gas ultra-rendah yang dikembangkan oleh Coinbase.

BaseRocky menggabungkan lima pilar utama ke dalam satu antarmuka yang mulus:
1. **Dompet Non-Custodial Multi-Chain** dengan enkripsi kelas militer (AES-256-GCM) dan cadangan cloud Google Drive.
2. **Gateway Pembayaran QRIS Otomatis** yang memungkinkan pengguna di Indonesia melakukan on-ramp dan off-ramp saldo Rupiah (IDR) secara instan tanpa perantara terpusat.
3. **GameFi Arcade "Gates of Rocky"** yang menggunakan sistem Provably Fair berbasis SHA-256, animasi putaran tumble reel bergaya Pragmatic Play, pecahan simbol, pengganda petir hingga 10.000x Max Win, dan dukungan penuh saldo riil Rupiah & Kripto.
4. **DeFi Hub Komprehensif** yang mencakup DEX Swaps instan, Pool Likuiditas, Perpetual Futures hingga 100x, dan AI Alpha Radar Signals.
5. **Tokenomik Deflasioner $BROCK** yang mengintegrasikan auto-burn 2% dari taruhan slot dan pembagian keuntungan (revenue sharing) hingga 60% bagi pemegang token dan penyedia likuiditas.

Misi BaseRocky adalah meruntuhkan hambatan adopsi Web3 di Asia Tenggara dan global dengan menyediakan jembatan nyata antara mata uang fiat lokal (IDR) dan likuiditas on-chain Base Network.

---

## 2. Latar Belakang & Permasalahan / Problem Statement

Meskipun industri terdesentralisasi mengalami pertumbuhan eksponensial, terdapat kesenjangan signifikan yang menghalangi adopsi massal:

1. **Kompleksitas Akses On-Ramp Fiat**: Pengguna di negara berkembang seperti Indonesia sering kali harus melewati pertukaran terpusat (CEX) yang rumit, KYC berbelit-belit, biaya penarikan tinggi, dan proses lambat hanya untuk mendanai dompet Web3 mereka.
2. **Fragmentasi Aplikasi**: Pengguna dipaksa berganti-ganti aplikasi antara dompet penyimpanan, DEX untuk swap, platform gaming, dan charting tools.
3. **Ketiadaan Transparansi dalam Game Casino/Slot Tradisional**: Platform game online konvensional beroperasi sebagai "black box" tanpa bukti matematis provably fair, di mana algoritma dan persentase RTP sering kali dimanipulasi oleh operator server.
4. **Token Meme Tanpa Utilitas Riil**: Sebagian besar token meme di ekosistem Layer-2 tidak memiliki produk nyata, arus kas organik, maupun mekanisme deflasi berkelanjutan.

BaseRocky mengatasi seluruh tantangan ini dengan menyatukan gateway fiat QRIS instan, utilitas GameFi provably fair, dan suite DeFi lengkap yang didukung oleh token utilitas $BROCK.

---

## 3. Solusi & Arsitektur BaseRocky / The Solution & Architecture

### 3.1 Non-Custodial Multi-Chain Smart Wallet
BaseRocky Wallet adalah dompet non-kustodian murni di mana kunci privat dan frase mnemonik pengguna dienkripsi sepenuhnya di sisi klien (client-side) tanpa pernah dikirimkan ke server pengembang:
- **Jaringan yang Didukung**: Base Network (L2), Ethereum Mainnet, Solana, BNB Smart Chain, Polygon, Arbitrum One, dan Optimism.
- **Isolasi Akun**: Dukungan multi-akun dengan kunci privat independen dan audit saldo on-chain real-time.
- **Biometrik & Autentikasi PIN**: Dilindungi oleh hashing PBKDF2/Argon2 dan validasi PIN 6-digit.

### 3.2 Google Drive Cloud Vault Encryption (AES-256-GCM)
Untuk mencegah hilangnya aset akibat kehilangan perangkat fisik, BaseRocky mengintegrasikan sistem cadangan terenkripsi ke Google Drive pribadi pengguna:
- Data brankas dienkripsi menggunakan algoritma **AES-256-GCM** dengan kunci enkripsi turunan dari PIN rahasia pengguna.
- File cadangan (`.baserocky.vault`) disimpan secara eksklusif di Google Drive milik pengguna via integrasi OAuth 2.0 resmi Google Workspace.
- Pihak ketiga dan server BaseRocky tidak memiliki akses ke kunci dekripsi.

### 3.3 Gateway Pembayaran QRIS & Fiat On/Off-Ramp Otomatis
BaseRocky menghadirkan gateway pembayaran QRIS (Quick Response Code Indonesian Standard) pertama yang terhubung langsung ke smart contract dan saldo dompet Web3:
- **Zero Intermediary**: Pengguna memindai QRIS resmi dari aplikasi perbankan apa pun (BCA, Mandiri, BRI, BNI) atau dompet digital (GoPay, OVO, Dana, ShopeePay).
- **Auto-Credit Instant**: Sistem verifikasi mutasi otomatis mencocokkan kode unik order dan langsung mengkreditkan saldo token (IDR atau kripto ekuivalen) ke dompet secara instan.
- **Kurs Transparan**: Konversi real-time berbasis kurs tengah Bank Indonesia / pasar valas (misal: 1 USD = Rp 16.350).

### 3.4 P2P Escrow Market (IDR & USD)
Platform perdagangan peer-to-peer (P2P) terdesentralisasi dengan kontrak pintar escrow:
- Pembeli dan penjual bertransaksi langsung dengan perlindungan smart escrow.
- Verifikasi badge merchant terpercaya dengan tingkat penyelesaian order 99.8%.

---

## 4. Ekosistem GameFi: Gates of Rocky & Provably Fair Engine

### 4.1 Mekanisme Permainan Pragmatic-Style Tumble & Cascading
"Gates of Rocky" adalah game slot arcade generasi baru dengan formasi grid 6x5 yang mengadopsi mekanisme **Scatter Pays** dan **Cascading Tumble**:
- **Simbol Pecah (Pecah Mechanics)**: Kombinasi 8 atau lebih simbol sejenis di mana saja pada grid akan menghasilkan kemenangan, meledak hancur dengan partikel animasi 3D, dan runtuh untuk memberi ruang bagi simbol baru turun dari atas.
- **Runtuhan Berantai (Cascades)**: Runtuhan terus berlanjut tanpa batas selama terdapat kombinasi pemenang baru dalam satu putaran.
- **Tumble Multiplier**: Setiap kali simbol pecah, nilai kemenangan putaran terakumulasi secara otomatis.

### 4.2 Verifikasi Matematika Provably Fair (SHA-256 & Client Nonce)
Berbeda dengan slot online konvensional, setiap putaran di Gates of Rocky dapat diverifikasi secara matematis oleh siapa pun di dunia:
$$\text{Spin Seed} = \text{SHA-256}(\text{Server Seed} \parallel \text{Client Nonce} \parallel \text{Block Number} \parallel \text{Timestamp})$$
- **Transparansi Entropi**: Hasil spin ditentukan oleh entropi gabungan dari smart contract dan input klien sebelum simbol dijatuhkan.
- **RTP Teruji (96.50%)**: Return to Player (RTP) diprogram secara matematis pada nilai optimal 96.50% untuk keseimbangan keadilan pemain dan keberlanjutan ekosistem.

### 4.3 Integrasi Saldo Riil IDR (Rupiah) & Kripto
- **Direct IDR Wagering**: Pemain dapat memasang taruhan langsung menggunakan saldo riil Rupiah mulai dari Rp 200 hingga Rp 1.000.000 per putaran.
- **Kripto Asli**: Mendukung taruhan menggunakan $BROCK (min. 1 BROCK), USDT (min. $0.01), dan ETH (min. 0.000005 ETH).
- **Saldo Dompet Nyata**: Taruhan dan kemenangan langsung dipotong dan dikreditkan ke saldo akun dompet utama secara instan.

### 4.4 Multiplier Orbs Petir Rocky hingga 10.000x Max Win
- Simbol Multiplier Orb bersayap emas (Hijau 2x-5x, Biru 10x-25x, Ungu 50x-100x, Merah Api 250x-500x) dijatuhkan secara acak oleh Rocky Mascot saat animasi kilat menyambar.
- Dalam Babak **15 Putaran Gratis (Free Spins)** yang dipicu oleh 4+ Scatter, seluruh pengali terakumulasi ke dalam **Total Multiplier Global** yang terus bertambah hingga babak bonus berakhir.
- Batas kemenangan maksimum (Max Win) mencapai **10.000x nilai taruhan**.

---

## 5. Tokenomik $BROCK / Tokenomics & Utility

Token **$BROCK** adalah token utilitas dan tata kelola inti yang menggerakkan seluruh transaksi, insentif staking, dan imbalan ekosistem BaseRocky.

### 5.1 Informasi Token & Spesifikasi Kontrak
| Parameter | Nilai / Spesifikasi |
|---|---|
| **Nama Token** | BaseRocky |
| **Simbol / Ticker** | BROCK |
| **Jaringan Blockchain** | Base Network (Ethereum Layer 2) |
| **Standar Token** | ERC-20 / Native Ecosystem Asset |
| **Total Pasokan (Max Supply)** | 100.000.000.000 BROCK (100 Miliar) |
| **Desimal** | 18 |
| **Alamat Kontrak Resmi** | `0x8888bA5E40c54145D7A94EcFaD38Eb6Eb7371900` |
| **Mekanisme Pembakaran** | Auto-Burn 2% Deflasioner |

### 5.2 Distribusi & Alokasi Pasokan
Pasokan token $BROCK dialokasikan secara transparan dengan jadwal vesting yang ketat:

```
┌──────────────────────────────────────────────────────────┐
│             ALOKASI PASOKAN TOKEN $BROCK                 │
├────────────────────────────────┬──────────────┬─────────┤
│ Kategori                       │ Jumlah Token │ Persen  │
├────────────────────────────────┼──────────────┼─────────┤
│ 1. Presale Publik & Fairlaunch │ 30.000.000.000│ 30.0%   │
│ 2. Likuiditas DEX Terkunci     │ 25.000.000.000│ 25.0%   │
│ 3. Ekosistem GameFi & Staking  │ 20.000.000.000│ 20.0%   │
│ 4. Komunitas, Referral & Drop  │ 15.000.000.000│ 15.0%   │
│ 5. Tim Inti & Pengembangan     │ 10.000.000.000│ 10.0%   │
├────────────────────────────────┴──────────────┴─────────┤
│ TOTAL PASOKAN: 100.000.000.000 BROCK (100.0%)           │
└──────────────────────────────────────────────────────────┘
```

1. **Presale Publik (30%)**: Didistribusikan kepada pendukung awal melalui smart contract presale Base Network dengan soft cap dan hard cap terverifikasi on-chain.
2. **Likuiditas DEX Terkunci (25%)**: Dipasangkan dengan ETH di Aerodrome Finance dan Uniswap V3 dengan likuiditas LP yang dikunci (locked liquidity) untuk menjamin kedalaman pasar tanpa risiko rug-pull.
3. **Ekosistem GameFi & Staking (20%)**: Dialokasikan untuk imbalan harian pool staking, turnamen jackpot slot bulanan, dan insentif likuiditas game.
4. **Komunitas, Referral & Drop (15%)**: Program komisi rujukan (referral rebate) hingga 60% dan airdrop interaktif kepada pengguna awal.
5. **Tim Inti & Pengembangan (10%)**: Dikunci dengan masa vesting selama 24 bulan dan tebing (cliff) 6 bulan untuk menjamin komitmen jangka panjang.

### 5.3 Mekanisme Pembakaran Deflasioner (Deflationary Auto-Burn)
Untuk menciptakan tekanan harga ke atas seiring bertumbuhnya penggunaan ekosistem:
- **Slot Game House Edge Burn**: Sebanyak **2.0% dari setiap taruhan** yang dipasang di Gates of Rocky secara otomatis dikirim ke alamat mati (`0x000000000000000000000000000000000000dEaD`).
- **DEX Swap Fee Burn**: Sebanyak 0.1% dari volume swap harian dikonversi menjadi $BROCK dan dibakar secara berkala.
- Dengan pasokan maksimal yang tetap dan pembakaran terus-menerus, jumlah $BROCK yang beredar akan menyusut dari waktu ke waktu.

### 5.4 Pembagian Pendapatan & Imbalan Staking (Revenue Sharing)
Pemegang token $BROCK yang melakukan staking di Vault Ekosistem berhak menerima bagi hasil pendapatan nyata (Real Yield):
- **60% Rebate Swap**: Dibagikan kepada staker dari komisi swap platform.
- **20% Rebate Perps**: Dibagikan dari biaya pendanaan perdagangan perpetual.
- **Dividen Jackpot GameFi**: Persentase keuntungan kasino didistribusikan ke pool staker setiap minggu dalam bentuk ETH / USDT / BROCK.

---

## 6. Fitur DeFi & Infrastruktur Perdagangan / DeFi Suite

### 6.1 DEX Swaps & Liquidity Pools
- Perutean otomatis cerdas (Smart Swap Router) yang membandingkan pool likuiditas Aerodrome Finance, Uniswap V3, dan SushiSwap di Base Network untuk memberikan slippage terendah dan eksekusi harga terbaik.
- Fitur anti-MEV protection untuk mencegah serangan front-running dan sandwich attack.

### 6.2 Perdagangan Perpetual Futures (Leverage hingga 100x)
- Kontrak perdagangan perpetual terdesentralisasi dengan leverage hingga 100x untuk pasangan kripto utama (BTC/USDT, ETH/USDT, SOL/USDT, BROCK/USDT).
- Perhitungan PnL real-time dengan stop-loss dan take-profit otomatis berbasis smart contract.

### 6.3 Radar AI Alpha Signals & Bot Perdagangan Otomatis
- Algoritma AI On-Chain yang menganalisis pergerakan whale, inflow likuiditas, dan momentum breakout di Base Network.
- Bot perdagangan otomatis (Grid Bot, DCA Bot, dan Scalping Bot) yang mengeksekusi strategi tanpa intervensi manual.

### 6.4 Pabrik Token ERC-20 (No-Code Token Deployer)
- Modul peluncuran token pintar yang memungkinkan pengembang dan komunitas menerbitkan kontrak ERC-20 standar terverifikasi di Base L2 hanya dalam 3 langkah tanpa perlu menulis kode Solidity.

---

## 7. Keamanan, Audit, & Transparansi / Security & Audits

Keamanan adalah fondasi utama BaseRocky:
- **Arsitektur Non-Kustodian**: Server tidak pernah menyimpan, mencatat, atau mentransmisikan frase pemulihan atau kunci privat pengguna.
- **Enkripsi Klien**: Menggunakan standar industri AES-256-GCM dengan kunci derivasi PBKDF2 (100.000 iterasi).
- **Integritas Smart Contract**: Seluruh kontrak token, presale, dan vault menggunakan pustaka OpenZeppelin yang teruji pertempuran (battle-tested).
- **Provably Fair SHA-256**: Setiap putaran game arcade dapat diverifikasi mandiri melalui alat verifikasi terbuka.

---

## 8. Peta Jalan Strategis / Strategic Roadmap

### Fase 1: Genesis & Pondasi (Q1 - Q2 2026) — SELESAI
- [x] Peluncuran arsitektur BaseRocky Web3 Smart Wallet di Base L2.
- [x] Penerbitan smart contract token $BROCK di Base Network.
- [x] Integrasi Gateway Pembayaran QRIS instan untuk fiat on/off-ramp IDR.
- [x] Peluncuran game arcade "Gates of Rocky" dengan mesin Provably Fair SHA-256.
- [x] Integrasi cadangan vault cloud Google Drive AES-256.

### Fase 2: Likuiditas & Pertumbuhan Ekosistem (Q3 2026) — BERJALAN
- [ ] Kampanye Presale Publik resmi token $BROCK di Base Network.
- [ ] Pencatatan dan penguncian likuiditas di Aerodrome Finance dan Uniswap V3.
- [ ] Peluncuran Modul Staking Real-Yield dengan bagi hasil dividen slot & perps.
- [ ] Integrasi fitur Multi-Currency IDR/USDT real settlement di seluruh lini produk.
- [ ] Pendaftaran di CoinGecko dan CoinMarketCap.

### Fase 3: Ekspansi Mobile & GameFi 2.0 (Q4 2026)
- [ ] Rilis aplikasi mobile Android APK resmi dan iOS App Store (PWA TWA).
- [ ] Penambahan mode turnamen slot multipemain "Gates of Rocky PvP".
- [ ] Integrasi kartu debit virtual BaseRocky Card untuk belanja langsung dengan kripto di merchant global.
- [ ] Kemitraan strategis dengan ekosistem merchant QRIS di seluruh Asia Tenggara.

### Fase 4: Desentralisasi Penuh & Tata Kelola DAO (2027)
- [ ] Peluncuran BaseRocky DAO untuk pemungutan suara proposal komunitas berbasis token $BROCK.
- [ ] Ekspansi jembatan lintas-rantai (Cross-Chain Bridge) ke Solana dan Ethereum L1.
- [ ] Pencatatan di Centralized Exchanges (CEX) Tier-1 global.

---

## 9. Disclaimer & Pemberitahuan Hukum / Legal Notice

Dokumen Whitepaper ini disusun hanya untuk tujuan informasi umum dan konseptual mengenai proyek BaseRocky ($BROCK). Dokumen ini bukan merupakan penawaran sekuritas, prospektus investasi, maupun nasihat keuangan atau hukum dalam yurisdiksi mana pun.

Pembelian aset kripto melibatkan tingkat risiko yang tinggi, termasuk risiko volatilitas pasar dan kerugian total modal. Partisipan diharapkan melakukan riset independen (DYOR - Do Your Own Research) dan mematuhi undang-undang serta regulasi perpajakan yang berlaku di wilayah hukum masing-masing. BaseRocky tidak menjamin keuntungan finansial tertentu dari kepemilikan token $BROCK.

---

*(c) 2026 BaseRocky Ecosystem. All Rights Reserved.*  
*Official Repository & Documentation: https://baserocky.xyz*  
