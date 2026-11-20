import React, { createContext, useContext, useState, useEffect } from 'react';
import { getStoredAppLanguage, setStoredAppLanguage, LANGUAGE_CHANGED_EVENT } from '../services/i18n';

export type Language = 'en' | 'id';

export interface LandingTranslations {
  nav: {
    earnYield: string;
    rockyCard: string;
    transfers: string;
    trade: string;
    security: string;
    faq: string;
    getApp: string;
    openWallet: string;
    downloadApk: string;
    launchWebApp: string;
    nonCustodialTag: string;
    language: string;
  };
  hero: {
    line1: string;
    line2: string;
    line3: string;
    getRocky: string;
    launchWebApp: string;
    mascotHint: string;
  };
  earn: {
    badge: string;
    title: string;
    subtitle: string;
    cta: string;
    badge1: string;
    badge2: string;
    cryptoYield: string;
    vaultLabel: string;
    vaultApy: string;
    feature1Title: string;
    feature1Desc: string;
    feature2Title: string;
    feature2Desc: string;
  };
  spend: {
    badge: string;
    title: string;
    subtitle: string;
    cta: string;
    cardTag: string;
    contactless: string;
  };
  transfers: {
    liveStatus: string;
    speed: string;
    title: string;
    subtitle: string;
    simulateBtn: string;
    transferNowBtn: string;
    tapHint: string;
  };
  tradeSmarter: {
    slides: Array<{
      title: string;
      subtitle: string;
      cta: string;
    }>;
  };
  faq: {
    badge: string;
    title: string;
    subtitle: string;
    items: Array<{
      question: string;
      answer: string;
    }>;
  };
  footer: {
    tagline: string;
    description: string;
    operational: string;
    productsTitle: string;
    products: {
      wallet: string;
      swaps: string;
      futures: string;
      card: string;
      earn: string;
    };
    resourcesTitle: string;
    resources: {
      docs: string;
      github: string;
      status: string;
      apk: string;
    };
    legalTitle: string;
    legal: {
      terms: string;
      privacy: string;
      securityPolicy: string;
    };
    rights: string;
    disclaimer: string;
  };
  banner: {
    title: string;
    subtitle: string;
    download: string;
  };
  modal: {
    title: string;
    subtitle: string;
    apkTab: string;
    pwaTab: string;
    packageLabel: string;
    osLabel: string;
    osValue: string;
    sizeLabel: string;
    downloadApkBtn: string;
    copied: string;
    copy: string;
    installGuideTitle: string;
    steps: string[];
    pwaDesc: string;
    openWebWalletBtn: string;
    addToHomeScreenTitle: string;
    addToHomeScreenDesc: string;
    scanTitle: string;
    scanDesc: string;
    baseCompatible: string;
    nonCustodial: string;
    downloadStartedTitle: string;
    downloadStartedDesc: string;
    reDownloadBtn: string;
    mirrorDownloadBtn: string;
    autoDownloadBadge: string;
  };
}

const translations: Record<Language, LandingTranslations> = {
  en: {
    nav: {
      earnYield: 'Earn Yield',
      rockyCard: 'Rocky Card',
      transfers: 'Transfers',
      trade: 'Trade Alpha',
      security: 'Security',
      faq: 'FAQ',
      getApp: 'GET BASEROCKY',
      openWallet: 'Download APK Android',
      downloadApk: 'Download APK Android',
      launchWebApp: 'Download APK Android',
      nonCustodialTag: 'Non-custodial • You own your private keys',
      language: 'Language'
    },
    hero: {
      line1: 'WHERE',
      line2: 'YOUR MONEY',
      line3: 'LIVES',
      getRocky: 'GET BASEROCKY APK',
      launchWebApp: 'Download APK (Android)',
      mascotHint: '🥊 Fighter Rocky • Tap/Click for sparring punch'
    },
    earn: {
      badge: 'High Yield Savings',
      title: 'Earn more on your assets',
      subtitle: 'Earn 3% to 8% APY on stablecoins & ETH.',
      cta: 'Earn Yield',
      badge1: 'Auto-compounding daily',
      badge2: 'Zero lock-up period',
      cryptoYield: 'Crypto Yield',
      vaultLabel: 'Vault',
      vaultApy: '+8.2% APY',
      feature1Title: 'Automated interest earnings',
      feature1Desc: "Deposit and earn – it's that easy",
      feature2Title: 'Stable returns',
      feature2Desc: '3–8% returns on stablecoins and major tokens, simple & secure'
    },
    spend: {
      badge: 'Global Crypto Debit Card',
      title: 'Spend crypto like cash',
      subtitle: 'Use the BaseRocky Card for everyday purchases.',
      cta: 'Get BaseRocky Card',
      cardTag: 'BaseRocky Pro',
      contactless: 'Contactless'
    },
    transfers: {
      liveStatus: 'Live Base L2 Network',
      speed: 'Speed: < 1.2s',
      title: 'Instant transfers',
      subtitle: 'Low-fees worldwide transfers in seconds',
      simulateBtn: 'Simulate Transfer',
      transferNowBtn: 'Transfer Now',
      tapHint: 'Tap map to burst transfer ⚡'
    },
    tradeSmarter: {
      slides: [
        {
          title: 'Trade smarter',
          subtitle: 'Stay ahead with real-time Alpha insights and hot picks',
          cta: 'Start trading'
        },
        {
          title: '100x Leverage Futures',
          subtitle: 'Instant execution on Base L2 with automated stop-loss and take-profit',
          cta: 'Trade Futures'
        },
        {
          title: 'Zero Slippage Routing',
          subtitle: 'Best liquidity aggregated across Aerodrome, Uniswap, and Curve',
          cta: 'Swap Now'
        },
        {
          title: 'MEV Protected',
          subtitle: 'Private encrypted RPC relay prevents front-running and sandwich attacks',
          cta: 'Protect Trades'
        }
      ]
    },
    faq: {
      badge: 'Frequently Asked Questions',
      title: 'Got Questions? We Have Answers.',
      subtitle: 'Learn more about self-custody security, trading perks, and our multi-chain architecture.',
      items: [
        {
          question: 'What is BaseRocky Wallet and how is it different from traditional wallets?',
          answer: 'BaseRocky Wallet is a next-generation non-custodial Web3 crypto wallet purpose-built for high-frequency DeFi traders on Base Mainnet. Unlike conventional wallets, BaseRocky natively integrates sub-second Multi-DEX Smart Swaps with MEV protection, Perpetual Futures up to 100x leverage, automated encrypted Google Drive Cloud Vault backups, and frictionless fiat on-ramps.'
        },
        {
          question: 'How do I download and install the Android APK directly on my phone?',
          answer: 'Simply click the "Download Android APK" button on this page to download the latest BaseRocky-Wallet-v6.4.0.apk package directly (~15.4MB). Once downloaded, tap the file in your notification bar or downloads folder. If your Android system prompts you with a security alert, allow "Install unknown apps / Allow from this source" in your browser settings to finish installation.'
        },
        {
          question: 'Is BaseRocky non-custodial? Who owns my private keys?',
          answer: 'You own 100% of your assets. BaseRocky operates on true non-custodial principles ("Not Your Keys, Not Your Coins"). Your private keys and 12/24-word recovery phrase are strictly encrypted on your local device hardware using military-grade AES-256 GCM encryption. No centralized database or third-party server ever has access to your private credentials.'
        },
        {
          question: 'Can I import my existing seed phrase from MetaMask, Trust Wallet, or Phantom?',
          answer: 'Yes, completely seamlessly. BaseRocky supports standard BIP-39 and BIP-44 cryptographic standards. You can import your 12 or 24-word Secret Recovery Phrase or raw Private Key from MetaMask, Trust Wallet, Coinbase Wallet, or Phantom in seconds.'
        },
        {
          question: 'How do 100x Perpetual Futures and Smart DEX Swaps work inside the wallet?',
          answer: 'BaseRocky includes an embedded high-performance derivatives and DEX engine. For swaps, our smart router automatically splits orders across Uniswap v3, Aerodrome, Curve, and 1inch to deliver the best price execution with zero slippage. For futures, traders can open isolated Long or Short positions with up to 100x leverage, real-time liquidation alerts, and instant profit settlement.'
        },
        {
          question: 'How does the instant Fiat & QRIS on-ramp work?',
          answer: 'Users can purchase crypto directly within the wallet. Select your preferred currency, generate a secure dynamic payment invoice (supporting global cards as well as Southeast Asian instant payment rails), and receive decentralized USDT/Base assets directly on-chain within 15 seconds.'
        },
        {
          question: 'Are there any KYC requirements or personal identity checks?',
          answer: 'No KYC is required to create a wallet, hold tokens, swap across blockchains, trade futures, or manage your decentralized assets. BaseRocky is built to preserve financial privacy and decentralization worldwide.'
        }
      ]
    },
    footer: {
      tagline: 'Self-Custody Web3 Trading Terminal',
      description: 'The premier non-custodial decentralized wallet on Base L2. Uncompromising security, instant DEX swaps across 100+ liquidity pools, 100x perpetual leverage, and global fiat top-ups.',
      operational: 'Base Mainnet Node: 100% Operational',
      productsTitle: 'Products',
      products: {
        wallet: 'Web3 Wallet',
        swaps: 'Smart DEX Swaps',
        futures: '100x Futures',
        card: 'BaseRocky Card',
        earn: 'Earn Vault'
      },
      resourcesTitle: 'Resources',
      resources: {
        docs: 'Documentation',
        github: 'GitHub Repository',
        status: 'Network Status',
        apk: 'Download Android APK'
      },
      legalTitle: 'Security & Legal',
      legal: {
        terms: 'Terms of Service',
        privacy: 'Privacy Policy',
        securityPolicy: 'Security Architecture'
      },
      rights: 'All rights reserved. Decentralized, Non-Custodial & Open.',
      disclaimer: 'BaseRocky is a non-custodial client interface. Cryptocurrency trading involves substantial risk of loss. Always safeguard your Secret Recovery Phrase securely.'
    },
    banner: {
      title: 'BaseRocky Wallet',
      subtitle: 'Everyday finance, powered by crypto',
      download: 'Download'
    },
    modal: {
      title: 'Download BaseRocky Wallet',
      subtitle: 'Available for Android APK & Instant Progressive Web App (PWA)',
      apkTab: 'Android APK Package',
      pwaTab: 'Web App & PWA',
      packageLabel: 'Package',
      osLabel: 'Android OS',
      osValue: '8.0 (Oreo) or Higher',
      sizeLabel: 'File Size',
      downloadApkBtn: 'Download APK Directly (.apk)',
      copied: 'Copied',
      copy: 'Copy',
      installGuideTitle: 'How to install APK on Android:',
      steps: [
        'Click the "Download APK Directly" button above.',
        'Once downloaded, tap the BaseRocky-Wallet-v6.4.0.apk file in your browser notifications.',
        'If a security prompt appears, tap Settings and enable "Allow from this source" / "Install unknown apps".',
        'Tap Install and launch your BaseRocky Wallet!'
      ],
      pwaDesc: 'You can also use BaseRocky Wallet directly inside any browser or install it as a Progressive Web App (PWA) with zero APK file downloads:',
      openWebWalletBtn: 'Launch Web Wallet Now (/wallet)',
      addToHomeScreenTitle: 'Add to Home Screen (PWA):',
      addToHomeScreenDesc: 'In Chrome or Safari, tap the three dots (⋮) or Share icon, then select "Add to Home Screen" to install it with native app performance.',
      scanTitle: 'Scan from Phone or Tablet',
      scanDesc: 'Point your camera at this QR code to instantly launch BaseRocky Wallet on your mobile device.',
      baseCompatible: 'Base Mainnet Compatible',
      nonCustodial: '100% Non-Custodial & Open',
      downloadStartedTitle: 'Automatic Download Started!',
      downloadStartedDesc: 'BaseRocky-Wallet-v6.4.0.apk is downloading to your device. Check your browser notification bar!',
      reDownloadBtn: 'Re-download APK (.apk)',
      mirrorDownloadBtn: 'Mirror Download (GitHub Releases)',
      autoDownloadBadge: 'Auto-Download Active'
    }
  },
  id: {
    nav: {
      earnYield: 'Bunga Aset (Yield)',
      rockyCard: 'Kartu Rocky',
      transfers: 'Transfer Kilat',
      trade: 'Trading Alpha',
      security: 'Keamanan',
      faq: 'Tanya Jawab',
      getApp: 'UNDUH BASEROCKY',
      openWallet: 'Unduh APK Android',
      downloadApk: 'Unduh APK Android',
      launchWebApp: 'Unduh APK Android',
      nonCustodialTag: 'Non-kustodial • Anda memegang kunci pribadi Anda',
      language: 'Bahasa'
    },
    hero: {
      line1: 'TEMPAT',
      line2: 'UANG ANDA',
      line3: 'BERADA',
      getRocky: 'UNDUH BASEROCKY APK',
      launchWebApp: 'Unduh APK (Android)',
      mascotHint: '🥊 Petarung Rocky • Sentuh untuk latihan pukulan'
    },
    earn: {
      badge: 'Tabungan Imbal Hasil Tinggi',
      title: 'Raih imbal hasil lebih banyak',
      subtitle: 'Dapatkan 3% hingga 8% APY pada stablecoin & ETH.',
      cta: 'Mulai Menghasilkan',
      badge1: 'Bunga berbunga otomatis setiap hari',
      badge2: 'Tanpa periode penguncian modal',
      cryptoYield: 'Imbal Hasil Kripto',
      vaultLabel: 'Brankas',
      vaultApy: '+8.2% APY',
      feature1Title: 'Pendapatan bunga otomatis',
      feature1Desc: 'Setor dan hasilkan – semudah itu',
      feature2Title: 'Imbal hasil stabil',
      feature2Desc: 'Imbal hasil 3–8% pada stablecoin dan token utama, aman & teruji'
    },
    spend: {
      badge: 'Kartu Debit Kripto Global',
      title: 'Belanja kripto seperti tunai',
      subtitle: 'Gunakan Kartu BaseRocky untuk transaksi harian Anda.',
      cta: 'Dapatkan Kartu BaseRocky',
      cardTag: 'BaseRocky Pro',
      contactless: 'Nirkontak'
    },
    transfers: {
      liveStatus: 'Jaringan Base L2 Aktif',
      speed: 'Kecepatan: < 1.2 detik',
      title: 'Transfer kilat seketika',
      subtitle: 'Transfer biaya rendah ke seluruh dunia dalam hitungan detik',
      simulateBtn: 'Simulasi Transfer',
      transferNowBtn: 'Transfer Sekarang',
      tapHint: 'Sentuh peta untuk kirim paket ⚡'
    },
    tradeSmarter: {
      slides: [
        {
          title: 'Trading lebih cerdas',
          subtitle: 'Tetap unggul dengan sinyal Alpha real-time dan token potensial',
          cta: 'Mulai Trading'
        },
        {
          title: 'Futures Leverage 100x',
          subtitle: 'Eksekusi instan di Base L2 dengan stop-loss & take-profit otomatis',
          cta: 'Trading Futures'
        },
        {
          title: 'Routing Slippage Nol',
          subtitle: 'Likuiditas terbaik diagregasi dari Aerodrome, Uniswap, dan Curve',
          cta: 'Swap Sekarang'
        },
        {
          title: 'Perlindungan MEV',
          subtitle: 'Relay RPC privat mencegah serangan front-running dan sandwich',
          cta: 'Amankan Transaksi'
        }
      ]
    },
    faq: {
      badge: 'Pertanyaan yang Sering Diajukan',
      title: 'Punya Pertanyaan? Kami Siap Menjawab.',
      subtitle: 'Pelajari lebih lanjut tentang keamanan mandiri, fitur trading, dan arsitektur multi-chain kami.',
      items: [
        {
          question: 'Apa itu BaseRocky Wallet dan apa bedanya dengan dompet konvensional?',
          answer: 'BaseRocky Wallet adalah dompet kripto Web3 non-kustodial generasi baru yang dirancang khusus untuk trader DeFi di Base Mainnet. Dilengkapi Swap Multi-DEX sub-detik dengan perlindungan MEV, Futures Leverage hingga 100x, backup Google Drive Cloud Vault terenkripsi, dan on-ramp fiat instan.'
        },
        {
          question: 'Bagaimana cara mengunduh dan memasang APK Android langsung di ponsel saya?',
          answer: 'Cukup klik tombol "Unduh APK Android" pada halaman ini untuk mengunduh paket BaseRocky-Wallet-v6.4.0.apk (~15.4MB). Setelah selesai, buka notifikasi unduhan dan aktifkan opsi "Izinkan instalasi dari sumber ini" di pengaturan Android Anda.'
        },
        {
          question: 'Apakah BaseRocky non-kustodial? Siapa pemilik private key saya?',
          answer: 'Anda memiliki 100% aset Anda secara mutlak. Kunci pribadi dan frasa pemulihan 12/24 kata Anda dienkripsi secara lokal di perangkat Anda menggunakan enkripsi militer AES-256 GCM. Server pusat tidak pernah dapat mengakses kunci rahasia Anda.'
        },
        {
          question: 'Bisakah saya mengimpor seed phrase dari MetaMask, Trust Wallet, atau Phantom?',
          answer: 'Ya, sepenuhnya didukung. BaseRocky kompatibel dengan standar BIP-39 dan BIP-44. Anda dapat mengimpor frasa pemulihan 12 atau 24 kata atau Private Key langsung dalam hitungan detik.'
        },
        {
          question: 'Bagaimana cara kerja Futures Leverage 100x dan Smart DEX Swap?',
          answer: 'BaseRocky menyematkan mesin derivatif dan DEX berkecepatan tinggi. Untuk swap, smart router membagi pesanan di Uniswap v3, Aerodrome, Curve, dan 1inch demi harga terbaik. Untuk futures, trader dapat membuka posisi Long/Short hingga 100x leverage dengan notifikasi likuidasi real-time.'
        },
        {
          question: 'Bagaimana cara kerja top-up Fiat & QRIS instan?',
          answer: 'Pengguna dapat membeli kripto langsung di dalam dompet menggunakan QRIS (BCA, Mandiri, BRI, GoPay, Dana) serta kartu debit internasional, dan aset USDT/Base akan masuk langsung ke dompet on-chain dalam 15 detik.'
        },
        {
          question: 'Apakah ada verifikasi identitas (KYC)?',
          answer: 'Tidak ada KYC yang diperlukan untuk membuat dompet, menyimpan aset, melakukan swap, maupun trading futures. BaseRocky menjamin privasi finansial desentralisasi Anda secara penuh.'
        }
      ]
    },
    footer: {
      tagline: 'Terminal Trading Web3 Non-Kustodial',
      description: 'Dompet terdesentralisasi terdepan di Base L2. Keamanan tanpa kompromi, swap DEX instan di 100+ liquidity pool, leverage futures 100x, dan isi saldo fiat global.',
      operational: 'Node Base Mainnet: 100% Beroperasi Normal',
      productsTitle: 'Produk',
      products: {
        wallet: 'Dompet Web3',
        swaps: 'Smart DEX Swap',
        futures: 'Futures 100x',
        card: 'Kartu BaseRocky',
        earn: 'Brankas Bunga (Yield)'
      },
      resourcesTitle: 'Sumber Daya',
      resources: {
        docs: 'Dokumentasi',
        github: 'Repositori GitHub',
        status: 'Status Jaringan',
        apk: 'Unduh APK Android'
      },
      legalTitle: 'Keamanan & Kebijakan',
      legal: {
        terms: 'Syarat Ketentuan',
        privacy: 'Kebijakan Privasi',
        securityPolicy: 'Arsitektur Keamanan'
      },
      rights: 'Hak cipta dilindungi. Terdesentralisasi, Non-Kustodial & Terbuka.',
      disclaimer: 'BaseRocky adalah antarmuka non-kustodial. Perdagangan aset kripto memiliki risiko finansial. Selalu jaga frasa pemulihan rahasia Anda dengan aman.'
    },
    banner: {
      title: 'BaseRocky Wallet',
      subtitle: 'Keuangan harian, bertenaga kripto',
      download: 'Unduh'
    },
    modal: {
      title: 'Unduh BaseRocky Wallet',
      subtitle: 'Tersedia untuk APK Android & Progressive Web App (PWA) Instan',
      apkTab: 'Paket APK Android',
      pwaTab: 'Aplikasi Web & PWA',
      packageLabel: 'Paket',
      osLabel: 'Sistem Android',
      osValue: '8.0 (Oreo) atau Lebih Baru',
      sizeLabel: 'Ukuran Berkas',
      downloadApkBtn: 'Unduh File APK (.apk)',
      copied: 'Tersalin',
      copy: 'Salin',
      installGuideTitle: 'Cara Memasang APK di Android:',
      steps: [
        'Klik tombol "Unduh File APK" di atas.',
        'Setelah selesai diunduh, ketuk file BaseRocky-Wallet-v6.4.0.apk di notifikasi browser Anda.',
        'Jika muncul peringatan keamanan, buka Pengaturan dan aktifkan "Izinkan instalasi dari sumber ini".',
        'Klik Pasang (Install) dan buka BaseRocky Wallet Anda!'
      ],
      pwaDesc: 'Anda juga dapat menggunakan BaseRocky Wallet langsung melalui browser atau menginstalnya sebagai PWA tanpa perlu mengunduh file APK manual:',
      openWebWalletBtn: 'Buka Web Wallet Sekarang (/wallet)',
      addToHomeScreenTitle: 'Tambahkan ke Layar Utama (PWA):',
      addToHomeScreenDesc: 'Di Chrome atau Safari, klik menu titik tiga (⋮) atau tombol Bagikan (Share), lalu pilih "Tambahkan ke Layar Utama" untuk pengalaman seperti aplikasi asli.',
      scanTitle: 'Pindai dari HP / Tablet',
      scanDesc: 'Arahkan kamera ponsel Anda ke kode QR ini untuk langsung membuka BaseRocky Wallet di browser ponsel Anda.',
      baseCompatible: 'Kompatibel dengan Base Mainnet',
      nonCustodial: '100% Non-Kustodial & Terbuka',
      downloadStartedTitle: 'Unduhan Otomatis Dimulai!',
      downloadStartedDesc: 'File BaseRocky-Wallet-v6.4.0.apk sedang diunduh ke ponsel Anda. Periksa bilah notifikasi atas!',
      reDownloadBtn: 'Unduh Ulang File APK (.apk)',
      mirrorDownloadBtn: 'Unduh Mirror Resmi (GitHub Releases)',
      autoDownloadBadge: 'Unduh Otomatis Aktif'
    }
  }
};

interface LandingLanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: LandingTranslations;
}

const LandingLanguageContext = createContext<LandingLanguageContextType | undefined>(undefined);

export const LandingLanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    return getStoredAppLanguage() as Language;
  });

  useEffect(() => {
    const applyLang = (val: Language) => {
      if (val === 'id' || val === 'en') {
        setLanguageState(val);
        if (typeof document !== 'undefined' && document.documentElement) {
          document.documentElement.lang = val;
        }
      }
    };

    const handleLangChange = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      applyLang(detail);
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'baserocky_language' || e.key === 'baserocky_landing_lang') {
        const val = e.newValue;
        if (val === 'id' || val === 'en') {
          applyLang(val as Language);
        }
      } else if (e.key === 'baserocky_settings_v2' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed?.language === 'id' || parsed?.language === 'en') {
            applyLang(parsed.language);
          }
        } catch {}
      }
    };

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        channel = new BroadcastChannel('baserocky_language_channel');
        channel.onmessage = (msgEvent) => {
          if (msgEvent.data?.type === 'LANGUAGE_CHANGED' && (msgEvent.data.language === 'id' || msgEvent.data.language === 'en')) {
            applyLang(msgEvent.data.language);
          }
        };
      }
    } catch {}

    window.addEventListener(LANGUAGE_CHANGED_EVENT, handleLangChange);
    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener(LANGUAGE_CHANGED_EVENT, handleLangChange);
      window.removeEventListener('storage', handleStorageChange);
      if (channel) {
        try { channel.close(); } catch {}
      }
    };
  }, []);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    setStoredAppLanguage(lang);
  };

  return (
    <LandingLanguageContext.Provider
      value={{
        language,
        setLanguage,
        t: translations[language] || translations.id
      }}
    >
      {children}
    </LandingLanguageContext.Provider>
  );
};

export const useLandingLanguage = (): LandingLanguageContextType => {
  const context = useContext(LandingLanguageContext);
  if (!context) {
    throw new Error('useLandingLanguage must be used within a LandingLanguageProvider');
  }
  return context;
};
