import React, { useState, useEffect } from 'react';
import { MetaMaskNavbar } from './MetaMaskNavbar';
import { MetaMaskHeroSection } from './MetaMaskHeroSection';
import { EarnSection } from './EarnSection';
import { SpendCryptoSection } from './SpendCryptoSection';
import { InstantTransfersSection } from './InstantTransfersSection';
import { TradeSmarterCarousel } from './TradeSmarterCarousel';
import { FaqSection } from './FaqSection';
import { LandingFooter } from './LandingFooter';
import { ApkDownloadModal } from './ApkDownloadModal';
import { FloatingAppBanner } from './FloatingAppBanner';
import { WhitepaperModal } from '../WhitepaperModal';
import { LandingLanguageProvider } from '../../context/LandingLanguageContext';
import { useAppRouter } from '../../context/RouterContext';
import { NativeBridge } from '../../services/nativeBridge';

export const LandingPageViewContent: React.FC = () => {
  const { navigate } = useAppRouter();
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [autoDownloadActive, setAutoDownloadActive] = useState(false);
  const [wasRedirectedFromWallet, setWasRedirectedFromWallet] = useState(false);
  const [showWhitepaperModal, setShowWhitepaperModal] = useState(false);

  // Automatically intercept /wallet or ?download=apk on web browser:
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const isNative = NativeBridge.isNativeApp();
      const path = window.location.pathname.toLowerCase().replace(/\/+$/, '');
      const search = window.location.search || '';

      // If user attempted to visit /wallet in web browser, privatize access and redirect to download:
      if (!isNative && (path === '/wallet' || search.includes('page=wallet') || search.includes('app=wallet'))) {
        try {
          window.history.replaceState({}, '', '/');
        } catch {
          // ignore
        }
        setWasRedirectedFromWallet(true);
        setShowDownloadModal(true);
        setAutoDownloadActive(true);
      } else if (search.includes('download=apk') || search.includes('download=android')) {
        setWasRedirectedFromWallet(false);
        setShowDownloadModal(true);
        setAutoDownloadActive(true);
      }
    }
  }, []);

  const handleOpenDownload = (autoDownload: boolean = true) => {
    setAutoDownloadActive(autoDownload);
    setShowDownloadModal(true);
  };

  // Privatized: Direct APK download instead of opening wallet through web browser
  const handleLaunchWebWallet = () => {
    NativeBridge.hapticFeedback('medium');
    handleOpenDownload(true);
  };

  return (
    <div className="min-h-screen text-slate-100 flex flex-col justify-between selection:bg-[#10b981] selection:text-black font-sans bg-[#072b27]">
      {/* 1. Header Navigation - BaseRocky Pro Navbar with Language Switcher & Whitepaper */}
      <MetaMaskNavbar
        onOpenDownloadModal={() => handleOpenDownload(true)}
        onLaunchWallet={handleLaunchWebWallet}
        onOpenWhitepaper={() => setShowWhitepaperModal(true)}
      />

      <main className="flex-1">
        {/* 2. Hero Section - BaseRocky Pro with Rocky Fighter Mascot */}
        <MetaMaskHeroSection
          onOpenDownloadModal={() => handleOpenDownload(true)}
          onLaunchWallet={handleLaunchWebWallet}
          brandName="BASEROCKY"
        />

        {/* 3. "Earn more on your assets" Section */}
        <EarnSection
          onLaunchWallet={handleLaunchWebWallet}
        />

        {/* 4. "Spend crypto like cash" Section */}
        <SpendCryptoSection
          onLaunchWallet={handleLaunchWebWallet}
          onOpenDownloadModal={() => handleOpenDownload(true)}
        />

        {/* 5. "Instant transfers" Section with Live Animated Bitget-style Global Flows */}
        <InstantTransfersSection
          onLaunchWallet={handleLaunchWebWallet}
        />

        {/* 6. "Trade smarter" Section */}
        <TradeSmarterCarousel
          onLaunchWallet={handleLaunchWebWallet}
        />

        {/* 7. Non-Custodial Security & FAQ */}
        <FaqSection
          onOpenDownloadModal={() => handleOpenDownload(true)}
        />
      </main>

      {/* 8. Web3 Global Footer */}
      <LandingFooter
        onLaunchWallet={handleLaunchWebWallet}
        onOpenDownloadModal={() => handleOpenDownload(true)}
      />

      {/* 9. Floating Bottom Download App Pill */}
      <FloatingAppBanner
        onOpenDownloadModal={() => handleOpenDownload(true)}
      />

      {/* 10. Direct Android APK Installation Modal */}
      <ApkDownloadModal
        isOpen={showDownloadModal}
        autoDownload={autoDownloadActive}
        walletRedirectNotice={wasRedirectedFromWallet}
        onClose={() => {
          setShowDownloadModal(false);
          setAutoDownloadActive(false);
          setWasRedirectedFromWallet(false);
        }}
      />

      {/* 11. Interactive Whitepaper Modal v2.0 */}
      <WhitepaperModal
        isOpen={showWhitepaperModal}
        onClose={() => setShowWhitepaperModal(false)}
      />
    </div>
  );
};

export const LandingPageView: React.FC = () => {
  return (
    <LandingLanguageProvider>
      <LandingPageViewContent />
    </LandingLanguageProvider>
  );
};
