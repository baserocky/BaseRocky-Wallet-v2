import React, { useState } from 'react';
import { LandingNavbar } from './LandingNavbar';
import { HeroSection } from './HeroSection';
import { FeaturesSection } from './FeaturesSection';
import { ComparisonSection } from './ComparisonSection';
import { DownloadSection } from './DownloadSection';
import { FaqSection } from './FaqSection';
import { LandingFooter } from './LandingFooter';
import { ApkDownloadModal } from './ApkDownloadModal';
import { useAppRouter } from '../../context/RouterContext';

export const LandingPageView: React.FC = () => {
  const { navigate } = useAppRouter();
  const [showDownloadModal, setShowDownloadModal] = useState(false);

  return (
    <div className="min-h-screen bg-[#0c0e12] text-slate-100 flex flex-col justify-between selection:bg-[#00f0ff] selection:text-black">
      {/* Sticky Top Navbar */}
      <LandingNavbar
        onOpenDownloadModal={() => setShowDownloadModal(true)}
        onLaunchWallet={() => navigate('wallet')}
        onOpenDeveloper={() => navigate('developer')}
      />

      <main className="flex-1">
        {/* Hero Section */}
        <HeroSection
          onOpenDownloadModal={() => setShowDownloadModal(true)}
          onLaunchWallet={() => navigate('wallet')}
        />

        {/* Core Features & Highlights */}
        <FeaturesSection
          onLaunchWallet={() => navigate('wallet')}
          onOpenDownloadModal={() => setShowDownloadModal(true)}
        />

        {/* Comparison Matrix vs Other Wallets */}
        <ComparisonSection />

        {/* Download APK / Platforms Section */}
        <DownloadSection
          onOpenDownloadModal={() => setShowDownloadModal(true)}
          onLaunchWallet={() => navigate('wallet')}
        />

        {/* FAQ Accordion */}
        <FaqSection
          onOpenDeveloper={() => navigate('developer')}
          onOpenDownloadModal={() => setShowDownloadModal(true)}
        />
      </main>

      {/* Footer */}
      <LandingFooter
        onLaunchWallet={() => navigate('wallet')}
        onOpenDeveloper={() => navigate('developer')}
        onOpenDownloadModal={() => setShowDownloadModal(true)}
      />

      {/* APK Download & Installation Modal */}
      <ApkDownloadModal
        isOpen={showDownloadModal}
        onClose={() => setShowDownloadModal(false)}
        onLaunchWebApp={() => navigate('wallet')}
      />
    </div>
  );
};
