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
import { LandingLanguageProvider } from '../../context/LandingLanguageContext';
import { useAppRouter } from '../../context/RouterContext';
import { NativeBridge } from '../../services/nativeBridge';

export const LandingPageViewContent: React.FC = () => {
  const { navigate } = useAppRouter();
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [autoDownloadActive, setAutoDownloadActive] = useState(false);
  const [wasRedirectedFromWallet, setWasRedirectedFromWallet] = useState(false);

  // Automatically trigger APK download modal if user requested download=apk
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const search = window.location.search || '';
      if (search.includes('download=apk')) {
        setWasRedirectedFromWallet(false);
        setShowDownloadModal(true);
        setAutoDownloadActive(false);
      }
    }
  }, []);

  const handleOpenDownload = (autoDownload: boolean = true) => {
    setAutoDownloadActive(autoDownload);
    setShowDownloadModal(true);
  };

  const handleLaunchWebWallet = () => {
    NativeBridge.hapticFeedback('medium');
    navigate('wallet');
  };

  return (
    <div className="min-h-screen text-slate-100 flex flex-col justify-between selection:bg-[#10b981] selection:text-black font-sans bg-[#072b27]">
      {/* 1. Header Navigation - BaseRocky Pro Navbar with Language Switcher */}
      <MetaMaskNavbar
        onOpenDownloadModal={() => handleOpenDownload(true)}
        onLaunchWallet={handleLaunchWebWallet}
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
