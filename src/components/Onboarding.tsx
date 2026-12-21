import React, { useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { firebaseAuth } from '../services/firebaseClient';
import { BaseRockyLogo } from './BaseRockyLogo';
import { BaseRockyMascot } from './BaseRockyMascot';
import {
  Shield,
  Key,
  Download,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Copy,
  Check,
  Eye,
  EyeOff,
  Sparkles,
  Lock,
  Mail,
  ChevronRight,
  Delete,
  Zap,
  Wallet as WalletIcon,
  User,
  Globe
} from 'lucide-react';
import { ethers } from 'ethers';

type SheetType =
  | 'none'
  | 'create_options'
  | 'social_auth'
  | 'import_options'
  | 'passcode'
  | 'creating_loader'
  | 'show_mnemonic'
  | 'verify_mnemonic'
  | 'import_phrase'
  | 'import_pk';

export const Onboarding: React.FC = () => {
  const { createWallet, createSocialWallet, importWalletMnemonic, importWalletPK, settings, language, toggleLanguage } = useWallet();
  const currentLang = language || settings?.language || 'id';
  const isId = currentLang === 'id';

  const [activeSheet, setActiveSheet] = useState<SheetType>('none');
  const [currentSlide, setCurrentSlide] = useState<number>(0);
  const [createdMnemonic, setCreatedMnemonic] = useState<string[]>([]);
  const [selectedWords, setSelectedWords] = useState<string[]>([]);
  const [shuffledWords, setShuffledWords] = useState<string[]>([]);
  const [importInput, setImportInput] = useState<string>('');
  const [passcode, setPasscode] = useState<string>('');
  const [confirmPasscode, setConfirmPasscode] = useState<string>('');
  const [isConfirmingPasscode, setIsConfirmingPasscode] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [showPrivateKey, setShowPrivateKey] = useState<boolean>(false);
  const [onboardingMode, setOnboardingMode] = useState<'create' | 'create_social' | 'import_mnemonic' | 'import_pk'>('create');

  // Social auth state
  const [socialProvider, setSocialProvider] = useState<'google' | 'email'>('google');
  const [socialEmailInput, setSocialEmailInput] = useState<string>('');

  const slides = isId
    ? [
        {
          line1: 'BaseRocky & Friends',
          line2: 'Ekosistem $BROCK',
          badge: 'Base • ETH • SOL • BSC',
          subtitle: 'Dompet Web3 Multi-Chain Non-Kustodial di Base L2'
        },
        {
          line1: 'Super cepat &',
          line2: 'gas murah di Base',
          badge: 'Transaksi Sub-sen',
          subtitle: 'Kecepatan EVM kilat didukung Ethereum Layer-2'
        },
        {
          line1: 'Keamanan Militer',
          line2: 'AES-256 Kelas Bank',
          badge: '100% Kontrol Penuh',
          subtitle: 'Kunci Anda, kripto Anda. Terenkripsi penuh di perangkat lokal.'
        }
      ]
    : [
        {
          line1: 'BaseRocky & Friends',
          line2: '$BROCK Ecosystem',
          badge: 'Base • ETH • SOL • BSC',
          subtitle: 'Non-custodial Multi-Chain Web3 Wallet on Base L2'
        },
        {
          line1: 'Ultra fast &',
          line2: 'low gas on Base',
          badge: 'Sub-cent Transactions',
          subtitle: 'Lightning EVM speed powered by Ethereum Layer-2'
        },
        {
          line1: 'Bank-Grade AES-256',
          line2: 'Military Security',
          badge: '100% Self-Custodial',
          subtitle: 'Your keys, your crypto. Fully encrypted in your local vault.'
        }
      ];

  // Auto rotate slides
  React.useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide(prev => (prev + 1) % slides.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  // Start Seed Phrase Creation
  const handleStartCreateSeed = () => {
    NativeBridge.hapticFeedback('medium');
    const entropy = crypto.getRandomValues(new Uint8Array(16));
    const mnemonicObj = ethers.Mnemonic.fromEntropy(entropy);
    const words = mnemonicObj.phrase.split(' ');
    setCreatedMnemonic(words);
    setShuffledWords([...words].sort(() => Math.random() - 0.5));
    setSelectedWords([]);
    setPasscode('');
    setConfirmPasscode('');
    setIsConfirmingPasscode(false);
    setError('');
    setOnboardingMode('create');
    setActiveSheet('passcode');
  };

  // Start Social Wallet Creation (Google or Email)
  const handleStartSocialAuth = (provider: 'google' | 'email') => {
    NativeBridge.hapticFeedback('medium');
    setSocialProvider(provider);
    const activeDeviceGoogleEmail =
      provider === 'google' ? (firebaseAuth?.currentUser?.email || '').trim() : '';
    setSocialEmailInput(activeDeviceGoogleEmail);
    setError('');
    setActiveSheet('social_auth');
  };

  // Confirm Social Auth and proceed to PIN setup
  const handleProceedFromSocialAuth = () => {
    const email = socialEmailInput.trim().toLowerCase();
    if (!email || !email.includes('@') || !email.includes('.')) {
      setError(isId ? 'Masukkan alamat email yang valid (contoh: user@gmail.com)' : 'Please enter a valid email address (e.g. user@gmail.com)');
      NativeBridge.hapticFeedback('error');
      return;
    }

    NativeBridge.hapticFeedback('light');
    setOnboardingMode('create_social');
    setPasscode('');
    setConfirmPasscode('');
    setIsConfirmingPasscode(false);
    setError('');
    setActiveSheet('passcode');
  };

  // Handle Number Keypad Press
  const handleKeypadPress = (val: string) => {
    NativeBridge.hapticFeedback('light');
    setError('');
    const current = isConfirmingPasscode ? confirmPasscode : passcode;
    if (current.length < 6) {
      const nextVal = current + val;
      if (isConfirmingPasscode) {
        setConfirmPasscode(nextVal);
        if (nextVal.length === 6) {
          // Check match
          if (nextVal === passcode) {
            handlePasscodeComplete(nextVal);
          } else {
            setError(isId ? 'PIN tidak cocok. Silakan ulangi PIN konfirmasi.' : 'Passcodes do not match. Please try again.');
            NativeBridge.hapticFeedback('error');
            setTimeout(() => {
              setConfirmPasscode('');
            }, 600);
          }
        }
      } else {
        setPasscode(nextVal);
        if (nextVal.length === 6) {
          setTimeout(() => {
            setIsConfirmingPasscode(true);
          }, 200);
        }
      }
    }
  };

  const handleKeypadBackspace = () => {
    NativeBridge.hapticFeedback('light');
    setError('');
    if (isConfirmingPasscode) {
      setConfirmPasscode(prev => prev.slice(0, -1));
    } else {
      setPasscode(prev => prev.slice(0, -1));
    }
  };

  // Passcode Done -> Proceed to Creating Loader
  const handlePasscodeComplete = async (completedPin: string) => {
    setActiveSheet('creating_loader');
    NativeBridge.hapticFeedback('success');

    // Smooth transition loader
    setTimeout(async () => {
      try {
        if (onboardingMode === 'create') {
          await createWallet(completedPin);
        } else if (onboardingMode === 'create_social') {
          await createSocialWallet(socialProvider, socialEmailInput.trim().toLowerCase(), completedPin);
        } else if (onboardingMode === 'import_mnemonic') {
          await importWalletMnemonic(importInput.trim(), completedPin);
        } else if (onboardingMode === 'import_pk') {
          await importWalletPK(importInput.trim(), completedPin);
        }
      } catch (err: any) {
        console.error('Wallet onboarding failed:', err);
        setError(err?.message || (isId ? 'Gagal membuat dompet. Silakan coba lagi.' : 'Failed to create wallet. Please try again.'));
        setActiveSheet('create_options');
      }
    }, 800);
  };

  // Start Import Mnemonic Flow
  const handleStartImportMnemonic = () => {
    NativeBridge.hapticFeedback('light');
    setOnboardingMode('import_mnemonic');
    setImportInput('');
    setError('');
    setActiveSheet('import_phrase');
  };

  // Start Import PK Flow
  const handleStartImportPK = () => {
    NativeBridge.hapticFeedback('light');
    setOnboardingMode('import_pk');
    setImportInput('');
    setError('');
    setActiveSheet('import_pk');
  };

  // Validate Imported Mnemonic
  const handleValidateImportMnemonic = () => {
    const clean = importInput.trim().toLowerCase().replace(/\s+/g, ' ');
    const wordCount = clean.split(' ').length;
    if (wordCount !== 12 && wordCount !== 24) {
      setError(isId ? 'Frasa pemulihan harus terdiri dari 12 atau 24 kata.' : 'Recovery phrase must be 12 or 24 words.');
      NativeBridge.hapticFeedback('error');
      return;
    }
    try {
      ethers.Mnemonic.fromPhrase(clean);
      setPasscode('');
      setConfirmPasscode('');
      setIsConfirmingPasscode(false);
      setError('');
      setActiveSheet('passcode');
    } catch {
      setError(isId ? 'Frasa pemulihan tidak valid. Periksa ejaan setiap kata.' : 'Invalid recovery phrase. Please check spelling of each word.');
      NativeBridge.hapticFeedback('error');
    }
  };

  // Validate Imported PK
  const handleValidateImportPK = () => {
    let clean = importInput.trim();
    if (!clean.startsWith('0x')) clean = '0x' + clean;
    try {
      new ethers.Wallet(clean);
      setPasscode('');
      setConfirmPasscode('');
      setIsConfirmingPasscode(false);
      setError('');
      setActiveSheet('passcode');
    } catch {
      setError(isId ? 'Private Key tidak valid. Format hex 64 karakter.' : 'Invalid Private Key. Must be a 64-char hex string.');
      NativeBridge.hapticFeedback('error');
    }
  };

  const currentPinDigits = isConfirmingPasscode ? confirmPasscode : passcode;

  return (
    <div className="relative min-h-screen w-full bg-[#0b0e14] overflow-hidden flex flex-col justify-between select-none">
      {/* Background Graphic with Cyber Grid and Glow */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div
          className="w-full h-full bg-cover bg-center opacity-25 scale-105 filter brightness-50"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1200&auto=format&fit=crop')`
          }}
        />
        {/* Glowing atmospheric gradients */}
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-96 h-96 bg-[#00f0ff]/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 -right-20 w-80 h-80 bg-[#0052ff]/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b0e14] via-[#0b0e14]/85 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#00f0ff]/10 via-transparent to-[#0b0e14]" />
      </div>

      {/* Top Header Tag */}
      <div className="relative z-10 p-5 sm:p-6 flex justify-between items-center max-w-md mx-auto w-full">
        <div className="flex items-center gap-2.5">
          <BaseRockyLogo size={38} showGlow={true} />
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-white text-base tracking-wide">BaseRocky Wallet</span>
              <span className="px-1.5 py-0.5 rounded bg-[#0052ff]/30 border border-[#0052ff]/60 text-[9px] font-bold text-[#00f0ff] uppercase tracking-wider">
                BASE L2
              </span>
            </div>
            <span className="text-[10px] text-slate-400 font-medium">Non-Custodial Multi-Chain EVM &amp; Solana</span>
          </div>
        </div>

        {/* Language switch button */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            toggleLanguage();
          }}
          className="px-2.5 py-1 rounded-full bg-[#161c24] border border-[#2b3749] text-[11px] font-bold text-slate-300 hover:text-white transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer shadow-sm"
          title={currentLang === 'id' ? 'Ganti ke English' : 'Switch to Bahasa Indonesia'}
        >
          <span>{currentLang === 'id' ? '🇮🇩' : '🇺🇸'}</span>
          <span className="font-mono text-[10px] text-[#00f0ff] uppercase">{currentLang || 'ID'}</span>
        </button>
      </div>

      {/* Hero Visual Mascot Section */}
      <div className="relative z-10 px-6 flex-1 flex flex-col justify-center items-center max-w-md mx-auto w-full py-2">
        <BaseRockyMascot />

        {/* Feature Pills strip */}
        <div className="flex items-center justify-center gap-2 pt-3">
          <div className="px-2.5 py-1 rounded-full bg-[#161c24]/90 border border-slate-700/60 text-[10px] font-medium text-slate-300 flex items-center gap-1">
            <Shield className="w-3 h-3 text-[#00f0ff]" />
            <span>AES-256 Vault</span>
          </div>
          <div className="px-2.5 py-1 rounded-full bg-[#161c24]/90 border border-slate-700/60 text-[10px] font-medium text-slate-300 flex items-center gap-1">
            <Zap className="w-3 h-3 text-[#00ffa3]" />
            <span>&lt;1s Base Finality</span>
          </div>
          <div className="px-2.5 py-1 rounded-full bg-[#161c24]/90 border border-slate-700/60 text-[10px] font-medium text-slate-300 flex items-center gap-1">
            <span>🐶</span>
            <span>$BROCK Native</span>
          </div>
        </div>
      </div>

      {/* Hero Content Section with Dynamic Carousel Slides */}
      <div className="relative z-10 px-6 pb-7 space-y-4 max-w-md mx-auto w-full">
        {/* Headline Carousel */}
        <div className="space-y-1 text-left min-h-[90px] flex flex-col justify-end">
          <div className="inline-block mb-1">
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#00f0ff]/15 text-[#00f0ff] border border-[#00f0ff]/30">
              {slides[currentSlide].badge}
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#00f0ff] leading-tight tracking-tight">
            {slides[currentSlide].line1}
          </h1>
          <h1 className="text-3xl sm:text-4xl font-black text-white leading-tight tracking-tight">
            {slides[currentSlide].line2}
          </h1>
          <p className="text-xs text-slate-400 pt-0.5">
            {slides[currentSlide].subtitle}
          </p>
        </div>

        {/* Carousel indicator dots */}
        <div className="flex items-center gap-1.5 pt-1">
          {slides.map((_, idx) => (
            <button
              key={idx}
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setCurrentSlide(idx);
              }}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                idx === currentSlide ? 'w-6 bg-[#00f0ff]' : 'w-2 bg-slate-700'
              }`}
            />
          ))}
        </div>

        {/* Action Buttons */}
        <div className="space-y-3 pt-2">
          {/* Primary Cyan Button: Create wallet */}
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              setActiveSheet('create_options');
            }}
            className="w-full py-4 px-6 bg-gradient-to-r from-[#00f0ff] to-[#00d8e6] hover:from-[#00d8e6] hover:to-[#00c0ce] active:scale-[0.98] text-black font-black text-base rounded-full shadow-xl shadow-[#00f0ff]/30 transition-all text-center flex items-center justify-center gap-2 group cursor-pointer"
          >
            <span>{isId ? 'Buat dompet' : 'Create wallet'}</span>
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </button>

          {/* Secondary Dark Teal Button: I have a wallet */}
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              setActiveSheet('import_options');
            }}
            className="w-full py-4 px-6 bg-[#09262c] hover:bg-[#0e353e] active:scale-[0.98] border border-[#164752] text-white font-bold text-base rounded-full transition-all text-center flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#00f0ff]" />
            <span>{isId ? 'Saya sudah punya dompet' : 'I have a wallet'}</span>
          </button>
        </div>

        {/* Footer Disclaimer */}
        <p className="text-[11px] text-center text-slate-400 leading-relaxed pt-1">
          {isId ? (
            <>
              Dengan melanjutkan, Anda menyetujui{' '}
              <span className="text-slate-300 underline cursor-pointer">Kebijakan Privasi</span> dan{' '}
              <span className="text-slate-300 underline cursor-pointer">Perjanjian Pengguna</span> BaseRocky Wallet.
            </>
          ) : (
            <>
              By continuing, you agree to BaseRocky Wallet&apos;s{' '}
              <span className="text-slate-300 underline cursor-pointer">Privacy Policy</span> and{' '}
              <span className="text-slate-300 underline cursor-pointer">User Agreement</span>.
            </>
          )}
        </p>
      </div>

      {/* ================================================================ */}
      {/* BOTTOM SHEET 1: CREATE WALLET */}
      {/* ================================================================ */}
      {activeSheet === 'create_options' && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-[#161c24] border-t border-[#252e3e] rounded-t-3xl p-6 pb-10 space-y-6 shadow-2xl relative">
            {/* Drag handle */}
            <div className="w-12 h-1.5 bg-slate-600 rounded-full mx-auto" />

            {/* Neon Cyan Wallet + Green Plus Badge Icon */}
            <div className="flex flex-col items-center space-y-3 pt-2">
              <div className="relative w-16 h-16 rounded-2xl bg-[#09262c] border border-[#00f0ff]/40 flex items-center justify-center text-[#00f0ff] shadow-lg shadow-[#00f0ff]/20">
                <WalletIcon className="w-8 h-8" />
                <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#10b981] border-2 border-[#161c24] flex items-center justify-center text-black font-black text-xs">
                  +
                </div>
              </div>
              <h2 className="text-2xl font-bold text-white tracking-tight">
                {isId ? 'Buat dompet' : 'Create wallet'}
              </h2>
            </div>

            {/* Options List */}
            <div className="space-y-3 pt-1">
              <button
                onClick={() => handleStartSocialAuth('google')}
                className="w-full p-4 bg-[#1c2430] hover:bg-[#222c3b] border border-[#2b3749] rounded-2xl flex items-center justify-between transition-all group active:scale-[0.99]"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-full bg-[#0f141c] border border-slate-700/60 flex items-center justify-center font-black text-sm text-[#4285F4]">
                    G
                  </div>
                  <div className="text-left">
                    <span className="text-sm font-semibold text-white block">
                      {isId ? 'Buat dengan Google' : 'Create with Google'}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {isId ? 'Dompet MPC sosial sekali ketuk' : 'One-tap social MPC wallet'}
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-white" />
              </button>

              <button
                onClick={() => handleStartSocialAuth('email')}
                className="w-full p-4 bg-[#1c2430] hover:bg-[#222c3b] border border-[#2b3749] rounded-2xl flex items-center justify-between transition-all group active:scale-[0.99]"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-full bg-[#0f141c] border border-slate-700/60 flex items-center justify-center text-slate-300">
                    <Mail className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="text-left">
                    <span className="text-sm font-semibold text-white block">
                      {isId ? 'Buat dengan email' : 'Create with email'}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {isId ? 'Kunci pemulihan email langsung' : 'Direct email recovery key'}
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-white" />
              </button>
            </div>

            {/* Divider "Or" */}
            <div className="flex items-center gap-4 py-1">
              <div className="flex-1 h-[1px] bg-slate-700/60" />
              <span className="text-xs text-slate-500 font-medium">{isId ? 'Atau' : 'Or'}</span>
              <div className="flex-1 h-[1px] bg-slate-700/60" />
            </div>

            {/* Dark Teal Pill Button: Create seed phrase wallet */}
            <button
              onClick={handleStartCreateSeed}
              className="w-full py-4 bg-[#09262c] hover:bg-[#0d343c] border border-[#164752] text-[#00f0ff] font-bold text-sm rounded-full transition-all text-center"
            >
              {isId ? 'Buat dompet frasa benih' : 'Create seed phrase wallet'}
            </button>

            <button
              onClick={() => setActiveSheet('none')}
              className="w-full text-center text-xs text-slate-400 hover:text-slate-200"
            >
              {isId ? 'Batal' : 'Cancel'}
            </button>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* BOTTOM SHEET 1.5: SOCIAL AUTH (Google / Email) */}
      {/* ================================================================ */}
      {activeSheet === 'social_auth' && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-[#161c24] border-t border-[#252e3e] rounded-t-3xl p-6 pb-10 space-y-5 shadow-2xl relative">
            {/* Drag handle */}
            <div className="w-12 h-1.5 bg-slate-600 rounded-full mx-auto" />

            <div className="flex flex-col items-center space-y-2 pt-2">
              <div className="w-14 h-14 rounded-2xl bg-[#09262c] border border-[#00f0ff]/40 flex items-center justify-center shadow-lg shadow-[#00f0ff]/20">
                {socialProvider === 'google' ? (
                  <span className="font-black text-xl text-[#4285F4]">G</span>
                ) : (
                  <Mail className="w-7 h-7 text-emerald-400" />
                )}
              </div>
              <h2 className="text-xl font-bold text-white tracking-tight">
                {socialProvider === 'google'
                  ? (isId ? 'Buat dengan Google' : 'Create with Google')
                  : (isId ? 'Buat dengan Email' : 'Create with Email')}
              </h2>
              <p className="text-xs text-slate-400 text-center max-w-xs">
                {socialProvider === 'google'
                  ? (isId
                      ? 'Kunci dompet derivatif aman akan dienkripsi dengan standar AES-256 berbasis identitas Google Anda.'
                      : 'Your derived wallet key will be encrypted with AES-256 tied to your Google identity.')
                  : (isId
                      ? 'Masukkan alamat email Anda untuk membuat dompet non-custodial yang terikat aman.'
                      : 'Enter your email address to create a securely bound non-custodial wallet.')}
              </p>
            </div>

            {/* Google Quick Pick (only when a real signed-in Google account exists on THIS device) or Email Input */}
            <div className="space-y-3">
              {(() => {
                const detectedGoogleEmail =
                  socialProvider === 'google' ? (firebaseAuth?.currentUser?.email || '').trim() : '';
                if (!detectedGoogleEmail) return null;
                return (
                  <div
                    onClick={() => {
                      setSocialEmailInput(detectedGoogleEmail);
                      setError('');
                    }}
                    className="p-3.5 bg-[#1c2430] hover:bg-[#222c3b] border border-[#00f0ff]/30 rounded-2xl flex items-center justify-between cursor-pointer transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-[#4285F4] flex items-center justify-center font-bold text-white text-xs shrink-0">
                        {detectedGoogleEmail.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{detectedGoogleEmail}</div>
                        <div className="text-[10px] text-emerald-400">
                          {isId ? 'Akun Google Aktif Terdeteksi' : 'Active Google Account Detected'}
                        </div>
                      </div>
                    </div>
                    <CheckCircle2 className="w-4 h-4 text-[#00f0ff] shrink-0" />
                  </div>
                );
              })()}

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-400">
                  {socialProvider === 'google'
                    ? (firebaseAuth?.currentUser?.email
                        ? (isId ? 'Atau gunakan email Google lain:' : 'Or use another Google email:')
                        : (isId ? 'Masukkan Email Google Anda:' : 'Enter Your Google Email:'))
                    : (isId ? 'Alamat Email:' : 'Email Address:')}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-500" />
                  <input
                    type="email"
                    value={socialEmailInput}
                    onChange={e => {
                      setSocialEmailInput(e.target.value);
                      setError('');
                    }}
                    placeholder={isId ? 'nama@gmail.com' : 'name@gmail.com'}
                    className="w-full pl-10 pr-4 py-3 bg-[#0f141c] border border-slate-700/80 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#00f0ff] font-mono"
                  />
                </div>
              </div>

              {error && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={handleProceedFromSocialAuth}
                className="w-full py-3.5 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-sm rounded-full transition-all shadow-lg shadow-[#00f0ff]/20 flex items-center justify-center gap-2"
              >
                <span>{isId ? 'Lanjutkan & Atur PIN' : 'Continue & Set Passcode'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setActiveSheet('create_options')}
                className="w-full text-center text-xs text-slate-400 hover:text-slate-200 py-2"
              >
                {isId ? 'Kembali' : 'Back'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* BOTTOM SHEET 2: I HAVE A WALLET */}
      {/* ================================================================ */}
      {activeSheet === 'import_options' && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-[#161c24] border-t border-[#252e3e] rounded-t-3xl p-6 pb-10 space-y-6 shadow-2xl relative">
            {/* Drag handle */}
            <div className="w-12 h-1.5 bg-slate-600 rounded-full mx-auto" />

            {/* Neon Cyan Download Icon Badge */}
            <div className="flex flex-col items-center space-y-3 pt-2">
              <div className="w-16 h-16 rounded-2xl bg-[#09262c] border border-[#00f0ff]/40 flex items-center justify-center text-[#00f0ff] shadow-lg shadow-[#00f0ff]/20">
                <Download className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold text-white tracking-tight">
                {isId ? 'Saya punya dompet' : 'I have a wallet'}
              </h2>
            </div>

            {/* Options List */}
            <div className="space-y-3 pt-1">
              <button
                onClick={handleStartImportMnemonic}
                className="w-full p-4 bg-[#1c2430] hover:bg-[#222c3b] border border-[#2b3749] rounded-2xl flex items-center justify-between transition-all group"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-full bg-[#0f141c] flex items-center justify-center font-bold text-[#4285F4]">
                    G
                  </div>
                  <span className="text-sm font-semibold text-white">
                    {isId ? 'Masuk dengan Google' : 'Log in with Google'}
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-white" />
              </button>

              <button
                onClick={handleStartImportMnemonic}
                className="w-full p-4 bg-[#1c2430] hover:bg-[#222c3b] border border-[#2b3749] rounded-2xl flex items-center justify-between transition-all group"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-full bg-[#0f141c] flex items-center justify-center text-slate-300">
                    <Mail className="w-5 h-5" />
                  </div>
                  <span className="text-sm font-semibold text-white">
                    {isId ? 'Masuk dengan email' : 'Log in with email'}
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-white" />
              </button>
            </div>

            {/* Divider "Or" */}
            <div className="flex items-center gap-4 py-1">
              <div className="flex-1 h-[1px] bg-slate-700/60" />
              <span className="text-xs text-slate-500 font-medium">{isId ? 'Atau' : 'Or'}</span>
              <div className="flex-1 h-[1px] bg-slate-700/60" />
            </div>

            {/* Dark Teal Pill Button: Private key / Seed phrase */}
            <div className="space-y-2">
              <button
                onClick={handleStartImportMnemonic}
                className="w-full py-4 bg-[#09262c] hover:bg-[#0d343c] border border-[#164752] text-[#00f0ff] font-bold text-sm rounded-full transition-all text-center"
              >
                {isId ? 'Kunci Privat / Frasa Benih' : 'Private key / Seed phrase'}
              </button>
              <button
                onClick={handleStartImportPK}
                className="w-full py-2 text-xs text-slate-400 hover:text-[#00f0ff] font-semibold transition-colors"
              >
                {isId ? 'Impor dengan Private Key (0x...)' : 'Import via Private Key (0x...)'}
              </button>
            </div>

            <button
              onClick={() => setActiveSheet('none')}
              className="w-full text-center text-xs text-slate-400 hover:text-slate-200"
            >
              {isId ? 'Batal' : 'Cancel'}
            </button>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* BOTTOM SHEET 3: ENTER PASSCODE 6-DIGIT KEYPAD */}
      {/* ================================================================ */}
      {activeSheet === 'passcode' && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-[#12161e] border-t border-[#252e3e] rounded-t-3xl p-6 pb-8 space-y-6 shadow-2xl relative">
            {/* Drag handle */}
            <div className="w-12 h-1.5 bg-slate-600 rounded-full mx-auto" />

            {/* Title */}
            <div className="space-y-1">
              <h2 className="text-2xl font-bold text-white tracking-tight">
                {isConfirmingPasscode
                  ? (isId ? 'Konfirmasi PIN' : 'Confirm passcode')
                  : (isId ? 'Buat PIN keamanan' : 'Enter passcode')}
              </h2>
              <p className="text-xs text-slate-400">
                {isConfirmingPasscode
                  ? (isId ? 'Masukkan ulang 6-digit PIN Anda untuk verifikasi' : 'Re-enter your 6-digit passcode to verify')
                  : (isId ? 'Atur 6-digit PIN untuk mengenkripsi & melindungi dompet Anda' : 'Set a 6-digit passcode to encrypt and protect your wallet')}
              </p>
            </div>

            {/* 6 Digit Box Indicators (Screenshot 4 & 5) */}
            <div className="flex justify-center items-center gap-3 py-2">
              {[0, 1, 2, 3, 4, 5].map(idx => {
                const isFilled = idx < currentPinDigits.length;
                const isActive = idx === currentPinDigits.length;

                return (
                  <div
                    key={idx}
                    className={`w-12 h-14 rounded-2xl flex items-center justify-center transition-all ${
                      isActive
                        ? 'border-2 border-[#00f0ff] bg-[#161c24]'
                        : isFilled
                        ? 'bg-[#1e2634] border border-slate-700'
                        : 'bg-[#161c24] border border-[#212937]'
                    }`}
                  >
                    {isFilled ? (
                      <div className="w-3.5 h-3.5 rounded-full bg-white animate-scale-in" />
                    ) : isActive ? (
                      <div className="w-0.5 h-6 bg-[#00f0ff] animate-pulse" />
                    ) : null}
                  </div>
                );
              })}
            </div>

            {error && (
              <div className="flex items-center justify-center gap-2 text-xs text-[#ff3b69] bg-[#ff3b69]/10 p-2.5 rounded-xl border border-[#ff3b69]/20">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Numeric Keypad (Screenshot 4 & 5) */}
            <div className="grid grid-cols-3 gap-3 pt-2 max-w-xs mx-auto">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(num => (
                <button
                  key={num}
                  onClick={() => handleKeypadPress(num)}
                  className="h-16 rounded-2xl bg-transparent hover:bg-slate-800/60 active:bg-slate-700/60 text-2xl font-semibold text-white flex items-center justify-center transition-all"
                >
                  {num}
                </button>
              ))}

              <div className="h-16 flex items-center justify-center text-xs text-slate-500">
                {/* Blank space */}
              </div>

              <button
                onClick={() => handleKeypadPress('0')}
                className="h-16 rounded-2xl bg-transparent hover:bg-slate-800/60 active:bg-slate-700/60 text-2xl font-semibold text-white flex items-center justify-center transition-all"
              >
                0
              </button>

              <button
                onClick={handleKeypadBackspace}
                className="h-16 rounded-2xl bg-transparent hover:bg-slate-800/60 active:bg-slate-700/60 text-white flex items-center justify-center transition-all"
              >
                <Delete className="w-6 h-6 text-slate-300" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* SCREEN: CREATING WALLET LOADER (Screenshot 7) */}
      {/* ================================================================ */}
      {activeSheet === 'creating_loader' && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0d1117] p-6 space-y-8 animate-fade-in">
          {/* Glowing Animated Mascot Box */}
          <div className="relative w-48 h-40 flex items-center justify-center">
            {/* Outer cyan rings */}
            <div className="absolute inset-0 rounded-3xl border-2 border-[#00f0ff]/30 animate-ping opacity-30" />
            <div className="w-36 h-36 rounded-3xl bg-[#09262c] border-2 border-[#00f0ff] p-2 flex items-center justify-center shadow-2xl shadow-[#00f0ff]/40 relative overflow-hidden">
              <BaseRockyLogo size={80} showGlow={true} className="animate-pulse" />
            </div>
          </div>

          <div className="text-center space-y-2">
            <h2 className="text-3xl font-black text-white tracking-tight">
              {isId ? 'Membuat dompet BaseRocky...' : 'Creating BaseRocky wallet...'}
            </h2>
            <p className="text-sm text-slate-400 max-w-xs">
              {isId
                ? 'Dompet multi-chain aman yang didukung oleh Base & ekosistem $BROCK.'
                : 'A secure multi-chain wallet powered by Base & $BROCK ecosystem.'}
            </p>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* BOTTOM SHEET: IMPORT SEED PHRASE INPUT */}
      {/* ================================================================ */}
      {activeSheet === 'import_phrase' && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-[#161c24] border-t border-[#252e3e] rounded-t-3xl p-6 pb-10 space-y-5 shadow-2xl relative">
            <div className="w-12 h-1.5 bg-slate-600 rounded-full mx-auto" />

            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">
                {isId ? 'Impor Frasa Pemulihan' : 'Import Seed Phrase'}
              </h2>
              <button
                onClick={() => setActiveSheet('import_options')}
                className="text-xs text-slate-400 hover:text-white"
              >
                {isId ? 'Kembali' : 'Back'}
              </button>
            </div>

            <textarea
              rows={4}
              value={importInput}
              onChange={e => {
                setImportInput(e.target.value);
                setError('');
              }}
              placeholder={isId ? 'Masukkan 12 atau 24 kata rahasia yang dipisahkan spasi...' : 'Enter 12 or 24 secret words separated by spaces...'}
              className="w-full bg-[#0e1218] border border-[#263143] rounded-2xl p-4 text-xs font-mono text-slate-200 focus:outline-none focus:border-[#00f0ff] resize-none"
            />

            {error && (
              <div className="flex items-center gap-2 text-xs text-[#ff3b69] bg-[#ff3b69]/10 p-2.5 rounded-xl border border-[#ff3b69]/20">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              onClick={handleValidateImportMnemonic}
              className="w-full py-4 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-sm rounded-full shadow-lg shadow-[#00f0ff]/20 transition-all text-center"
            >
              {isId ? 'Lanjut ke PIN Keamanan' : 'Continue to Passcode'}
            </button>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* BOTTOM SHEET: IMPORT PRIVATE KEY */}
      {/* ================================================================ */}
      {activeSheet === 'import_pk' && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-[#161c24] border-t border-[#252e3e] rounded-t-3xl p-6 pb-10 space-y-5 shadow-2xl relative">
            <div className="w-12 h-1.5 bg-slate-600 rounded-full mx-auto" />

            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">
                {isId ? 'Impor Kunci Privat' : 'Import Private Key'}
              </h2>
              <button
                onClick={() => setActiveSheet('import_options')}
                className="text-xs text-slate-400 hover:text-white"
              >
                {isId ? 'Kembali' : 'Back'}
              </button>
            </div>

            <div className="relative">
              <input
                type={showPrivateKey ? 'text' : 'password'}
                value={importInput}
                onChange={e => {
                  setImportInput(e.target.value);
                  setError('');
                }}
                placeholder="0x..."
                className="w-full bg-[#0e1218] border border-[#263143] rounded-2xl p-4 pr-12 text-xs font-mono text-slate-200 focus:outline-none focus:border-[#00f0ff]"
              />
              <button
                type="button"
                onClick={() => setShowPrivateKey(!showPrivateKey)}
                className="absolute right-4 top-4 text-slate-400 hover:text-white"
              >
                {showPrivateKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {error && (
              <div className="flex items-center gap-2 text-xs text-[#ff3b69] bg-[#ff3b69]/10 p-2.5 rounded-xl border border-[#ff3b69]/20">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              onClick={handleValidateImportPK}
              className="w-full py-4 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-sm rounded-full shadow-lg shadow-[#00f0ff]/20 transition-all text-center"
            >
              {isId ? 'Lanjut ke PIN Keamanan' : 'Continue to Passcode'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
