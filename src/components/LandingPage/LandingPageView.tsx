import React, { useState } from 'react';
import { LandingNavbar } from './LandingNavbar';
import { HeroSection } from './HeroSection';
import { FeaturesSection } from './FeaturesSection';
import { SpendCryptoSection } from './SpendCryptoSection';
import { TradeSmarterCarousel } from './TradeSmarterCarousel';
import { InstantTransfersSection } from './InstantTransfersSection';
import { EarnSection } from './EarnSection';
import { ComparisonSection } from './ComparisonSection';
import { FaqSection } from './FaqSection';
import { LandingFooter } from './LandingFooter';
import { ApkDownloadModal } from './ApkDownloadModal';
import { FloatingAppBanner } from './FloatingAppBanner';
import { WhitepaperModal } from '../WhitepaperModal';
import { LandingLanguageProvider } from '../../context/LandingLanguageContext';
import { useAppRouter } from '../../context/RouterContext';

export const LandingPageView: React.FC = () => {
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [whitepaperOpen, setWhitepaperOpen] = useState(false);
  const { navigate } = useAppRouter();

  const handleOpenDownload = () => {
    setDownloadModalOpen(true);
  };

  const handleOpenWhitepaper = () => {
    setWhitepaperOpen(true);
  };

  const handleLaunchWallet = () => {
    navigate('wallet');
  };

  return (
    <LandingLanguageProvider>
      <div className="min-h-screen bg-[#07090e] text-white flex flex-col selection:bg-[#00f0ff] selection:text-black font-sans">
        {/* Navigation Bar */}
        <LandingNavbar
          onOpenDownloadModal={handleOpenDownload}
          onLaunchWallet={handleLaunchWallet}
          onOpenWhitepaper={handleOpenWhitepaper}
        />

        {/* Hero Section */}
        <main className="flex-1 flex flex-col">
          <HeroSection
            onOpenDownloadModal={handleOpenDownload}
            onLaunchWallet={handleLaunchWallet}
          />

          {/* Features Highlights */}
          <FeaturesSection />

          {/* Spend Crypto Section */}
          <SpendCryptoSection
            onOpenDownloadModal={handleOpenDownload}
            onLaunchWallet={handleLaunchWallet}
          />

          {/* Trade Smarter Carousel */}
          <TradeSmarterCarousel
            onOpenDownloadModal={handleOpenDownload}
          />

          {/* Instant Transfers */}
          <InstantTransfersSection
            onOpenDownloadModal={handleOpenDownload}
          />

          {/* High-Yield Vaults & Earn */}
          <EarnSection
            onOpenDownloadModal={handleOpenDownload}
            onLaunchWallet={handleLaunchWallet}
          />

          {/* Comparison Matrix */}
          <ComparisonSection />

          {/* FAQ */}
          <FaqSection />
        </main>

        {/* Footer */}
        <LandingFooter
          onOpenDownloadModal={handleOpenDownload}
          onLaunchWallet={handleLaunchWallet}
          onOpenWhitepaper={handleOpenWhitepaper}
        />

        {/* Floating In-App Banner */}
        <FloatingAppBanner
          onOpenDownloadModal={handleOpenDownload}
        />

        {/* Official Direct APK Download Modal */}
        <ApkDownloadModal
          isOpen={downloadModalOpen}
          onClose={() => setDownloadModalOpen(false)}
          onLaunchWebApp={handleLaunchWallet}
        />

        {/* Official BaseRocky Whitepaper v2.0 Modal */}
        <WhitepaperModal
          isOpen={whitepaperOpen}
          onClose={() => setWhitepaperOpen(false)}
        />
      </div>
    </LandingLanguageProvider>
  );
};
