import React, { useState } from 'react';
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
import { useAppRouter } from '../../context/RouterContext';
import { LandingLanguageProvider } from '../../context/LandingLanguageContext';

export const LandingPageViewContent: React.FC = () => {
  const { navigate } = useAppRouter();
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [autoDownloadActive, setAutoDownloadActive] = useState(false);

  const handleOpenDownload = (autoDownload: boolean = true) => {
    setAutoDownloadActive(autoDownload);
    setShowDownloadModal(true);
  };

  return (
    <div className="min-h-screen text-slate-100 flex flex-col justify-between selection:bg-[#10b981] selection:text-black font-sans bg-[#072b27]">
      {/* 1. Header Navigation - BaseRocky Pro Navbar with Language Switcher */}
      <MetaMaskNavbar
        onOpenDownloadModal={() => handleOpenDownload(true)}
        onLaunchWallet={() => navigate('wallet')}
      />

      <main className="flex-1">
        {/* 2. Hero Section - BaseRocky Pro with Rocky Fighter Mascot */}
        <MetaMaskHeroSection
          onOpenDownloadModal={() => handleOpenDownload(true)}
          onLaunchWallet={() => navigate('wallet')}
          brandName="BASEROCKY"
        />

        {/* 3. "Earn more on your assets" Section */}
        <EarnSection
          onLaunchWallet={() => navigate('wallet')}
        />

        {/* 4. "Spend crypto like cash" Section */}
        <SpendCryptoSection
          onLaunchWallet={() => navigate('wallet')}
          onOpenDownloadModal={() => handleOpenDownload(true)}
        />

        {/* 5. "Instant transfers" Section with Live Animated Bitget-style Global Flows */}
        <InstantTransfersSection
          onLaunchWallet={() => navigate('wallet')}
        />

        {/* 6. "Trade smarter" Section */}
        <TradeSmarterCarousel
          onLaunchWallet={() => navigate('wallet')}
        />

        {/* 7. Non-Custodial Security & FAQ */}
        <FaqSection
          onOpenDownloadModal={() => handleOpenDownload(true)}
        />
      </main>

      {/* 8. Web3 Global Footer */}
      <LandingFooter
        onLaunchWallet={() => navigate('wallet')}
        onOpenDownloadModal={() => handleOpenDownload(true)}
      />

      {/* 9. Floating Bottom Download App Pill */}
      <FloatingAppBanner
        onOpenDownloadModal={() => handleOpenDownload(true)}
      />

      {/* 10. Direct Android APK & Web App Installation Modal */}
      <ApkDownloadModal
        isOpen={showDownloadModal}
        autoDownload={autoDownloadActive}
        onClose={() => {
          setShowDownloadModal(false);
          setAutoDownloadActive(false);
        }}
        onLaunchWebApp={() => navigate('wallet')}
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
