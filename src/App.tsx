import React, { useState, useEffect } from 'react';
import { WalletProvider, useWallet } from './context/WalletContext';
import { RouterProvider, useAppRouter } from './context/RouterContext';
import { LandingPageView } from './components/LandingPage/LandingPageView';
import { DeveloperPortalView } from './components/DeveloperPage/DeveloperPortalView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { Header } from './components/Header';
import { Onboarding } from './components/Onboarding';
import { UnlockScreen } from './components/UnlockScreen';
import { WalletDashboard } from './components/WalletDashboard';
import { HomeView } from './components/HomeView';
import { TradeView } from './components/TradeView';
import { ProfileDrawer } from './components/ProfileDrawer';
import { DepositModal } from './components/DepositModal';
import { DAppsModal } from './components/DAppsModal';
import { TokenDetailModal } from './components/TokenDetailModal';
import { SendModal } from './components/SendModal';
import { ReceiveModal } from './components/ReceiveModal';
import { DiscoverView } from './components/DiscoverView';
import { ActivityView } from './components/ActivityView';
import { SettingsView } from './components/SettingsView';
import { AccountModal } from './components/AccountModal';
import { NetworkModal } from './components/NetworkModal';
import { CustomTokenModal } from './components/CustomTokenModal';
import { SignatureModal } from './components/SignatureModal';
import { BuyModal } from './components/BuyModal';
import { QRScanModal } from './components/QRScanModal';
import { ReferralCenterModal } from './components/ReferralCenterModal';
import { GoogleDriveBackupModal } from './components/GoogleDriveBackupModal';
import { PresaleModal } from './components/PresaleModal';
import { CustomerSupportModal } from './components/CustomerSupportModal';
import { FuturesTradingModal } from './components/FuturesTradingModal';
import { P2PTradingModal } from './components/P2PTradingModal';
import { Web3ConnectModal } from './components/Web3ConnectModal';
import { TradingBotModal } from './components/TradingBotModal';
import { LeRockySlotModal } from './components/LeRockySlotModal';
import { MahjongGameModal } from './components/MahjongGameModal';
import { PulseIndexGameModal } from './components/PulseIndexGameModal';
import { KenoGameModal, ArcadeGameTarget } from './components/KenoGameModal';
import { PlinkoGameModal } from './components/PlinkoGameModal';
import { LimboGameModal } from './components/LimboGameModal';
import { ChickenGameModal } from './components/ChickenGameModal';
import { HiLoGameModal } from './components/HiLoGameModal';
import { AddFuturesPairModal } from './components/AddFuturesPairModal';
import { AlphaSignalAlert } from './components/AlphaSignalAlert';
import { FomoLiveChartModal, FomoTokenTarget } from './components/FomoLiveChartModal';
import { ExitAppModal } from './components/ExitAppModal';
import { EarnStakingModal } from './components/EarnStakingModal';
import { LoanModal } from './components/LoanModal';
import { WhitepaperModal } from './components/WhitepaperModal';
import { AiGuardianModal } from './components/AiGuardianModal';
import { BlockExplorerModal } from './components/BlockExplorerModal';
import { initTradingBotEngines } from './services/tradingBotService';
import { capturePendingRefCodeFromUrl } from './services/referralIdrService';
import { ToastContainer } from './components/ToastContainer';
import { Token } from './types';
import { NativeBridge } from './services/nativeBridge';
import { BaseRockyLogo } from './components/BaseRockyLogo';
import { BitgetLoadingScreen } from './components/BitgetLoadingScreen';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { testConnection as testFirestoreConnection } from './services/firebaseClient';
import { isAdminSessionActiveSync } from './services/adminAuthService';
import { isAuthorizedDeveloperWallet } from './services/developerAuth';
import {
  Compass,
  TrendingUp,
  ArrowLeftRight,
  CircleDollarSign,
  Wallet as WalletIcon
} from 'lucide-react';

type NavTab = 'home' | 'markets' | 'trade' | 'pay' | 'wallet';

const WalletAppContent: React.FC = () => {
  const { isInitialized, isLocked, encryptedVault, settings, activeAccount, showToast, t } = useWallet();
  const isId = settings.language === 'id';
  const { navigate } = useAppRouter();
  const isAdminListingAllowed =
    isAdminSessionActiveSync() ||
    (isAuthorizedDeveloperWallet(activeAccount?.address, settings.protocolFee?.feeRecipientAddress) && !settings.hideDeveloperMode);

  const [activeTab, setActiveTab] = useState<NavTab>('wallet');
  const [showProfileDrawer, setShowProfileDrawer] = useState<boolean>(false);
  const [showSettingsView, setShowSettingsView] = useState<boolean>(false);
  const [showDepositModal, setShowDepositModal] = useState<boolean>(false);
  const [showDAppsModal, setShowDAppsModal] = useState<boolean>(false);
  const [selectedDetailToken, setSelectedDetailToken] = useState<Token | null>(null);
  const [showSendModal, setShowSendModal] = useState<boolean>(false);
  const [sendInitialToken, setSendInitialToken] = useState<Token | undefined>(undefined);
  const [showReceiveModal, setShowReceiveModal] = useState<boolean>(false);
  const [swapInitialToken, setSwapInitialToken] = useState<Token | undefined>(undefined);
  const [showAccountModal, setShowAccountModal] = useState<boolean>(false);
  const [showNetworkModal, setShowNetworkModal] = useState<boolean>(false);
  const [showAddTokenModal, setShowAddTokenModal] = useState<boolean>(false);
  const [showSignatureModal, setShowSignatureModal] = useState<boolean>(false);
  const [showBuyModal, setShowBuyModal] = useState<boolean>(false);
  const [buyDefaultMethod, setBuyDefaultMethod] = useState<'qris' | 'card'>('qris');
  const [buyInitialTradeType, setBuyInitialTradeType] = useState<'buy' | 'sell'>('buy');
  const [buyInitialAsset, setBuyInitialAsset] = useState<string>('USDT');
  const [showScanModal, setShowScanModal] = useState<boolean>(false);
  const [showReferralCenterModal, setShowReferralCenterModal] = useState<boolean>(false);
  const [showGoogleDriveModal, setShowGoogleDriveModal] = useState<boolean>(false);
  const [showPresaleModal, setShowPresaleModal] = useState<boolean>(false);
  const [presaleInitialTab, setPresaleInitialTab] = useState<'presale' | 'airdrop' | 'monitor'>('presale');
  const [showFuturesModal, setShowFuturesModal] = useState<boolean>(false);
  const [showWeb3ConnectModal, setShowWeb3ConnectModal] = useState<boolean>(false);
  const [futuresInitialPair, setFuturesInitialPair] = useState<string>('BTC/USDT');
  const [showTradingBotModal, setShowTradingBotModal] = useState<boolean>(false);
  const [showAddFuturesPairModal, setShowAddFuturesPairModal] = useState<boolean>(false);
  const [showP2PModal, setShowP2PModal] = useState<boolean>(false);
  const [p2pInitialTab, setP2pInitialTab] = useState<'buy' | 'sell'>('buy');
  const [botInitialTab, setBotInitialTab] = useState<'signals' | 'onchain_sniper' | 'memecoin' | 'chart_bot'>('signals');
  const [showLeRockyModal, setShowLeRockyModal] = useState<boolean>(false);
  const [showMahjongModal, setShowMahjongModal] = useState<boolean>(false);
  const [showPulseGameModal, setShowPulseGameModal] = useState<boolean>(false);
  const [showKenoModal, setShowKenoModal] = useState<boolean>(false);
  const [showPlinkoModal, setShowPlinkoModal] = useState<boolean>(false);
  const [showLimboModal, setShowLimboModal] = useState<boolean>(false);
  const [showChickenModal, setShowChickenModal] = useState<boolean>(false);
  const [showHiLoModal, setShowHiLoModal] = useState<boolean>(false);
  const [showEarnModal, setShowEarnModal] = useState<boolean>(false);
  const [showLoanModal, setShowLoanModal] = useState<boolean>(false);
  const [showCustomerSupportModal, setShowCustomerSupportModal] = useState<boolean>(false);
  const [supportInitialData, setSupportInitialData] = useState<{ category?: any; subject?: string }>({});
  const [showExitAppModal, setShowExitAppModal] = useState<boolean>(false);
  const [showWhitepaperModal, setShowWhitepaperModal] = useState<boolean>(false);
  const [showAiGuardianModal, setShowAiGuardianModal] = useState<boolean>(false);
  const [aiGuardianTab, setAiGuardianTab] = useState<'radar' | 'scanner' | 'approvals' | 'rewards'>('radar');
  const [showBlockExplorerModal, setShowBlockExplorerModal] = useState<boolean>(false);
  const [blockExplorerInitial, setBlockExplorerInitial] = useState<{ query?: string; networkId?: string }>({});

  // FOMO Real-time Chart state
  const [fomoChartTarget, setFomoChartTarget] = useState<FomoTokenTarget | null>(null);
  const [showFomoChartModal, setShowFomoChartModal] = useState<boolean>(false);

  const handleOpenFomoChart = (target: FomoTokenTarget) => {
    NativeBridge.hapticFeedback('medium');
    setFomoChartTarget(target);
    setShowFomoChartModal(true);
  };

  // Initialize automated background engines (Chart Bot MM & Memecoin Trading Bot)
  useEffect(() => {
    capturePendingRefCodeFromUrl();
    initTradingBotEngines();
    const handleOpenSlotEvent = () => setShowLeRockyModal(true);
    window.addEventListener('open-slot-machine', handleOpenSlotEvent);

    const handleOpenSupport = (e: any) => {
      setSupportInitialData({
        category: e?.detail?.category,
        subject: e?.detail?.subject
      });
      setShowCustomerSupportModal(true);
    };
    window.addEventListener('open_customer_support', handleOpenSupport);

    const handleOpenExitModalEvent = () => setShowExitAppModal(true);
    window.addEventListener('open-exit-app-modal', handleOpenExitModalEvent);

    const handleOpenWhitepaperEvent = () => setShowWhitepaperModal(true);
    window.addEventListener('open-whitepaper-modal', handleOpenWhitepaperEvent);

    const handleOpenAiGuardianEvent = (e: any) => {
      const tab = e?.detail?.tab;
      if (tab === 'radar' || tab === 'scanner' || tab === 'approvals' || tab === 'rewards') {
        setAiGuardianTab(tab);
      } else {
        setAiGuardianTab('radar');
      }
      setShowAiGuardianModal(true);
    };
    window.addEventListener('open_ai_guardian', handleOpenAiGuardianEvent);

    const handleOpenBlockExplorerEvent = (e: any) => {
      setBlockExplorerInitial({
        query: typeof e?.detail?.query === 'string' ? e.detail.query : undefined,
        networkId: typeof e?.detail?.networkId === 'string' ? e.detail.networkId : undefined
      });
      setShowBlockExplorerModal(true);
    };
    window.addEventListener('open_block_explorer', handleOpenBlockExplorerEvent);

    return () => {
      window.removeEventListener('open-slot-machine', handleOpenSlotEvent);
      window.removeEventListener('open_customer_support', handleOpenSupport);
      window.removeEventListener('open-exit-app-modal', handleOpenExitModalEvent);
      window.removeEventListener('open-whitepaper-modal', handleOpenWhitepaperEvent);
      window.removeEventListener('open_ai_guardian', handleOpenAiGuardianEvent);
      window.removeEventListener('open_block_explorer', handleOpenBlockExplorerEvent);
    };
  }, []);

  const handleOpenLeRocky = () => {
    NativeBridge.hapticFeedback('medium');
    setShowLeRockyModal(true);
  };

  const handleOpenMahjong = () => {
    NativeBridge.hapticFeedback('medium');
    setShowMahjongModal(true);
  };

  const handleOpenPulseGame = () => {
    NativeBridge.hapticFeedback('medium');
    setShowPulseGameModal(true);
  };

  const handleOpenKeno = () => {
    NativeBridge.hapticFeedback('medium');
    setShowKenoModal(true);
  };

  const handleOpenPlinko = () => {
    NativeBridge.hapticFeedback('medium');
    setShowPlinkoModal(true);
  };

  const handleOpenLimbo = () => {
    NativeBridge.hapticFeedback('medium');
    setShowLimboModal(true);
  };

  const handleOpenChicken = () => {
    NativeBridge.hapticFeedback('medium');
    setShowChickenModal(true);
  };

  const handleOpenHiLo = () => {
    NativeBridge.hapticFeedback('medium');
    setShowHiLoModal(true);
  };

  const handleSwitchGame = (target: ArcadeGameTarget) => {
    NativeBridge.hapticFeedback('medium');
    setShowLeRockyModal(target === 'lerocky');
    setShowMahjongModal(target === 'mahjong');
    setShowPulseGameModal(target === 'pulse');
    setShowKenoModal(target === 'keno');
    setShowPlinkoModal(target === 'plinko');
    setShowLimboModal(target === 'limbo');
    setShowChickenModal(target === 'chicken');
    setShowHiLoModal(target === 'hilo');
  };

  const handleOpenFutures = (pairSymbol: string = 'BTC/USDT') => {
    if (settings.systemFeatures?.futuresEnabled === false) {
      NativeBridge.hapticFeedback('warning');
      showToast({
        type: 'warning',
        title: isId ? 'Futures Nonaktif' : 'Futures Disabled',
        message: isId
          ? 'Fitur Futures Trading 100x sedang dinonaktifkan sementara oleh developer.'
          : '100x Futures Trading is temporarily disabled by the developer.'
      });
      return;
    }
    setFuturesInitialPair(pairSymbol);
    setShowFuturesModal(true);
  };

  const handleOpenPresale = (initialTab: 'presale' | 'airdrop' | 'monitor' = 'presale') => {
    if (settings.systemFeatures?.presaleEnabled === false) {
      NativeBridge.hapticFeedback('warning');
      showToast({
        type: 'warning',
        title: isId ? 'Presale Nonaktif' : 'Presale Disabled',
        message: isId
          ? 'Fitur Presale Launchpad sedang dinonaktifkan sementara oleh developer.'
          : 'Presale Launchpad is temporarily disabled by the developer.'
      });
      return;
    }
    setPresaleInitialTab(initialTab);
    setShowPresaleModal(true);
  };

  const handleOpenDApps = () => {
    if (settings.systemFeatures?.dappsEnabled === false) {
      NativeBridge.hapticFeedback('warning');
      showToast({
        type: 'warning',
        title: isId ? 'DApps Nonaktif' : 'DApps Disabled',
        message: isId
          ? 'Fitur DApps Web3 Browser sedang dinonaktifkan sementara oleh developer.'
          : 'Web3 DApps Browser is temporarily disabled by the developer.'
      });
      return;
    }
    setShowDAppsModal(true);
  };

  // Still initializing local storage
  if (!isInitialized) {
    return <BitgetLoadingScreen />;
  }

  // 1. First time user / No vault exists
  if (!encryptedVault) {
    return <Onboarding />;
  }

  // 2. Vault exists but currently locked
  if (isLocked) {
    return <UnlockScreen />;
  }

  // 3. Unlocked Main Wallet View
  const handleOpenSend = (token?: Token) => {
    setSendInitialToken(token);
    setShowSendModal(true);
  };

  const handleOpenSwap = (token?: Token) => {
    NativeBridge.hapticFeedback('light');
    setSwapInitialToken(token);
    setActiveTab('trade');
  };

  const handleTabChange = (tab: NavTab) => {
    NativeBridge.hapticFeedback('light');
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen bg-[#0d1117] text-slate-100 flex flex-col justify-between selection:bg-[#00f0ff] selection:text-black">
      {/* Live Developer Announcement Ticker (Sync from Developer Control) */}
      {settings.systemFeatures?.announcementNotice && (
        <div className="bg-gradient-to-r from-[#00f0ff]/15 via-[#00a8ff]/20 to-[#00f0ff]/15 border-b border-[#00f0ff]/30 py-2 px-4 text-center text-xs font-semibold text-[#00f0ff] flex items-center justify-center gap-2 select-none shadow-sm">
          <span className="w-2 h-2 rounded-full bg-[#00f0ff]"></span>
          <span>{settings.systemFeatures.announcementNotice}</span>
        </div>
      )}

      {/* Developer Global Maintenance Alert */}
      {settings.systemFeatures?.maintenanceMode && (
        <div className="bg-amber-500/20 border-b border-amber-500/40 py-2.5 px-4 text-center text-xs font-bold text-amber-300 flex items-center justify-center gap-2 select-none">
          <span>⚠️ {settings.systemFeatures.maintenanceNotice || (isId ? 'Sistem BaseRocky sedang dalam pemeliharaan terencana.' : 'BaseRocky system is currently undergoing scheduled maintenance.')}</span>
        </div>
      )}

      {/* Top Header (Screenshot 1, 2, 4) */}
      <Header
        onOpenProfileDrawer={() => setShowProfileDrawer(true)}
        onOpenNetworkModal={() => setShowNetworkModal(true)}
        onOpenScan={() => setShowScanModal(true)}
        onSearchClick={() => handleTabChange('markets')}
        onOpenExitModal={() => setShowExitAppModal(true)}
      />

      {/* Main Tab Content */}
      <main className="flex-1 max-w-xl w-full mx-auto p-4 pb-[max(6rem,calc(5.5rem+env(safe-area-inset-bottom,0px)))]">
        {activeTab === 'home' && (
          <HomeView
            onOpenTrade={() => handleTabChange('trade')}
            onOpenDeposit={() => setShowDepositModal(true)}
            onOpenSend={() => handleOpenSend()}
            onOpenQRPay={() => setShowScanModal(true)}
            onOpenBuyCard={() => {
              setBuyDefaultMethod('card');
              setShowBuyModal(true);
            }}
            onOpenAccountModal={() => setShowAccountModal(true)}
            onOpenRewards={() => setShowReferralCenterModal(true)}
            onOpenDApps={handleOpenDApps}
            onOpenPresale={handleOpenPresale}
            onOpenFutures={handleOpenFutures}
            onOpenTradingBot={(tab) => {
              setBotInitialTab(tab || 'memecoin');
              setShowTradingBotModal(true);
            }}
            onOpenP2P={() => {
              setP2pInitialTab('buy');
              setShowP2PModal(true);
            }}
            onOpenLeRocky={handleOpenLeRocky}
            onOpenMahjong={handleOpenMahjong}
            onOpenPulseGame={handleOpenPulseGame}
            onOpenKeno={handleOpenKeno}
            onOpenPlinko={handleOpenPlinko}
            onOpenLimbo={handleOpenLimbo}
            onOpenChicken={handleOpenChicken}
            onOpenHiLo={handleOpenHiLo}
            onOpenEarn={() => {
              NativeBridge.hapticFeedback('medium');
              setShowEarnModal(true);
            }}
            onOpenLoan={() => {
              NativeBridge.hapticFeedback('medium');
              setShowLoanModal(true);
            }}
            onOpenAiGuardian={() => {
              NativeBridge.hapticFeedback('medium');
              setAiGuardianTab('radar');
              setShowAiGuardianModal(true);
            }}
          />
        )}

        {activeTab === 'markets' && (
          <DiscoverView
            onOpenFutures={handleOpenFutures}
            onOpenDApps={handleOpenDApps}
          />
        )}

        {activeTab === 'trade' && (
          <TradeView
            initialToken={swapInitialToken}
            onOpenDeposit={() => setShowDepositModal(true)}
          />
        )}

        {activeTab === 'pay' && <ActivityView />}

        {activeTab === 'wallet' && (
          <WalletDashboard
            onOpenSend={handleOpenSend}
            onOpenReceive={() => setShowReceiveModal(true)}
            onOpenSwap={handleOpenSwap}
            onOpenBuy={() => {
              setBuyDefaultMethod('qris');
              setBuyInitialTradeType('buy');
              setBuyInitialAsset('USDT');
              setShowBuyModal(true);
            }}
            onOpenDepositIdr={() => {
              setBuyDefaultMethod('qris');
              setBuyInitialTradeType('buy');
              setBuyInitialAsset('IDR');
              setShowBuyModal(true);
            }}
            onOpenEarn={() => setShowEarnModal(true)}
            onOpenLoan={() => setShowLoanModal(true)}
            onOpenDeposit={() => setShowDepositModal(true)}
            onOpenAddToken={() => setShowAddTokenModal(true)}
            onOpenSigner={() => setShowSignatureModal(true)}
            onOpenHistory={() => handleTabChange('pay')}
            onOpenAccountModal={() => setShowAccountModal(true)}
            onSelectTokenDetail={(token) => setSelectedDetailToken(token)}
            onOpenP2P={() => {
              setP2pInitialTab('buy');
              setShowP2PModal(true);
            }}
            onOpenAiGuardian={() => {
              NativeBridge.hapticFeedback('medium');
              setAiGuardianTab('radar');
              setShowAiGuardianModal(true);
            }}
          />
        )}
      </main>

      {/* 5 Bitget Bottom Navigation Tabs: Home, Markets, Trade, Pay, Wallet */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 bg-[#0d1117] border-t border-[#1c2430] px-3 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom,6px))] select-none">
        <div className="max-w-xl mx-auto grid grid-cols-5 gap-1">
          {/* Home */}
          <button
            onClick={() => handleTabChange('home')}
            className={`flex flex-col items-center justify-center py-1 rounded-xl transition-colors ${
              activeTab === 'home' ? 'text-white font-bold' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <Compass className={`w-5 h-5 mb-0.5 ${activeTab === 'home' ? 'text-[#00f0ff]' : ''}`} />
            <span className="text-[10px]">{t('home')}</span>
          </button>

          {/* Markets (Screenshot 2) */}
          <button
            onClick={() => handleTabChange('markets')}
            className={`flex flex-col items-center justify-center py-1 rounded-xl transition-colors ${
              activeTab === 'markets' ? 'text-white font-bold' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <TrendingUp className={`w-5 h-5 mb-0.5 ${activeTab === 'markets' ? 'text-[#00f0ff]' : ''}`} />
            <span className="text-[10px]">{t('markets')}</span>
          </button>

          {/* Trade (Screenshot 1) */}
          <button
            onClick={() => handleTabChange('trade')}
            className={`flex flex-col items-center justify-center py-1 rounded-xl transition-colors ${
              activeTab === 'trade' ? 'text-white font-bold' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <div className={`w-6 h-6 rounded-full flex items-center justify-center mb-0.5 ${
              activeTab === 'trade' ? 'bg-[#00f0ff] text-black font-bold' : 'text-slate-500'
            }`}>
              <ArrowLeftRight className="w-3.5 h-3.5" />
            </div>
            <span className="text-[10px]">{t('trade')}</span>
          </button>

          {/* Pay */}
          <button
            onClick={() => handleTabChange('pay')}
            className={`flex flex-col items-center justify-center py-1 rounded-xl transition-colors ${
              activeTab === 'pay' ? 'text-white font-bold' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <CircleDollarSign className={`w-5 h-5 mb-0.5 ${activeTab === 'pay' ? 'text-[#00f0ff]' : ''}`} />
            <span className="text-[10px]">{t('pay')}</span>
          </button>

          {/* Wallet */}
          <button
            onClick={() => handleTabChange('wallet')}
            className={`relative flex flex-col items-center justify-center py-1 rounded-xl transition-colors ${
              activeTab === 'wallet' ? 'text-white font-bold' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <WalletIcon className={`w-5 h-5 mb-0.5 ${activeTab === 'wallet' ? 'text-[#00f0ff]' : ''}`} />
            <span className="text-[10px]">{t('wallet')}</span>
            {/* Active Pink Indicator Dot */}
            <span className="absolute top-1 right-5 w-2 h-2 bg-[#ff3b69] rounded-full" />
          </button>
        </div>
      </nav>

      {/* Token Detail Modal (Screenshot 1) */}
      {selectedDetailToken && (
        <TokenDetailModal
          token={selectedDetailToken}
          onClose={() => setSelectedDetailToken(null)}
          onOpenDeposit={() => {
            setSelectedDetailToken(null);
            setShowDepositModal(true);
          }}
          onOpenTransfer={() => {
            const tok = selectedDetailToken;
            setSelectedDetailToken(null);
            handleOpenSend(tok);
          }}
          onOpenTrade={() => {
            const tok = selectedDetailToken;
            setSelectedDetailToken(null);
            setSwapInitialToken(tok);
            handleTabChange('trade');
          }}
        />
      )}

      {/* Deposit Bottom Sheet Modal */}
      {showDepositModal && (
        <DepositModal
          onClose={() => setShowDepositModal(false)}
          onSelectQRIS={() => {
            setBuyInitialTradeType('buy');
            setBuyDefaultMethod('qris');
            setShowBuyModal(true);
          }}
          onSelectBuyCrypto={() => {
            setBuyInitialTradeType('buy');
            setBuyDefaultMethod('card');
            setShowBuyModal(true);
          }}
          onSelectSellCrypto={() => {
            setBuyInitialTradeType('sell');
            setShowBuyModal(true);
          }}
          onSelectP2P={() => {
            setP2pInitialTab('buy');
            setShowP2PModal(true);
          }}
          onSelectReceiveCrypto={() => setShowReceiveModal(true)}
        />
      )}

      {/* Profile Overview Drawer */}
      {showProfileDrawer && (
        <ProfileDrawer
          onClose={() => setShowProfileDrawer(false)}
          onOpenSettings={() => {
            setShowProfileDrawer(false);
            setShowSettingsView(true);
          }}
          onOpenScan={() => setShowScanModal(true)}
          onOpenAddWallet={() => setShowAccountModal(true)}
          onOpenRewards={() => {
            setShowProfileDrawer(false);
            setShowReferralCenterModal(true);
          }}
          onOpenReferrals={() => {
            setShowProfileDrawer(false);
            setShowReferralCenterModal(true);
          }}
          onOpenStocks={() => handleTabChange('home')}
          onOpenHistory={() => handleTabChange('pay')}
          onOpenLanding={() => navigate('home')}
        />
      )}

      {/* Settings View Modal */}
      {showSettingsView && (
        <div className="fixed inset-0 z-50 bg-[#0d1117] overflow-y-auto p-4 sm:p-6 animate-fade-in">
          <SettingsView onBack={() => setShowSettingsView(false)} />
        </div>
      )}

      {/* DApps Browser Modal */}
      {showDAppsModal && (
        <DAppsModal
          onClose={() => setShowDAppsModal(false)}
          onOpenWeb3Connect={() => setShowWeb3ConnectModal(true)}
        />
      )}

      {/* Modals */}
      {showSendModal && (
        <SendModal
          initialToken={sendInitialToken}
          onClose={() => setShowSendModal(false)}
          onOpenScan={() => {
            setShowSendModal(false);
            setShowScanModal(true);
          }}
        />
      )}

      {showReceiveModal && (
        <ReceiveModal onClose={() => setShowReceiveModal(false)} />
      )}

      {showAccountModal && (
        <AccountModal
          onClose={() => setShowAccountModal(false)}
        />
      )}

      {showNetworkModal && (
        <NetworkModal onClose={() => setShowNetworkModal(false)} />
      )}

      {showAddTokenModal && (
        <CustomTokenModal onClose={() => setShowAddTokenModal(false)} />
      )}

      {showSignatureModal && (
        <SignatureModal onClose={() => setShowSignatureModal(false)} />
      )}

      {showBuyModal && (
        <BuyModal
          defaultMethod={buyDefaultMethod}
          initialTradeType={buyInitialTradeType}
          initialAsset={buyInitialAsset}
          onClose={() => {
            setShowBuyModal(false);
            setBuyInitialAsset('USDT');
          }}
          onOpenP2P={() => {
            setShowBuyModal(false);
            setBuyInitialAsset('USDT');
            setP2pInitialTab('buy');
            setShowP2PModal(true);
          }}
        />
      )}

      {showScanModal && (
        <QRScanModal
          onScan={(scannedAddress) => {
            setShowScanModal(false);
            setShowSendModal(true);
          }}
          onClose={() => setShowScanModal(false)}
        />
      )}

      {/* Web3 Connect Modal (MetaMask, Phantom, WalletConnect, Watch-Only) */}
      {showWeb3ConnectModal && (
        <Web3ConnectModal
          isOpen={showWeb3ConnectModal}
          onClose={() => setShowWeb3ConnectModal(false)}
        />
      )}

      {/* BaseRocky Presale Modal */}
      {showPresaleModal && (
        <PresaleModal
          isOpen={showPresaleModal}
          onClose={() => setShowPresaleModal(false)}
          initialTab={presaleInitialTab}
        />
      )}

      {/* Official Customer Support & WhatsApp Modal */}
      {showCustomerSupportModal && (
        <CustomerSupportModal
          isOpen={showCustomerSupportModal}
          onClose={() => setShowCustomerSupportModal(false)}
          initialCategory={supportInitialData.category}
          initialSubject={supportInitialData.subject}
        />
      )}

      {/* Real-time Futures Trading Modal (100x Leverage, Auto-Fee Deduction & Kas Dev) */}
      {showFuturesModal && (
        <FuturesTradingModal
          isOpen={showFuturesModal}
          initialPair={futuresInitialPair}
          onClose={() => setShowFuturesModal(false)}
        />
      )}

      {/* Automated Trading Bot & Market Maker Modal */}
      {showTradingBotModal && (
        <TradingBotModal
          isOpen={showTradingBotModal}
          onClose={() => setShowTradingBotModal(false)}
          initialTab={botInitialTab}
          isDeveloper={isAdminListingAllowed}
          onOpenListingModal={isAdminListingAllowed ? () => setShowAddFuturesPairModal(true) : undefined}
          onOpenFomoChart={handleOpenFomoChart}
        />
      )}

      {/* Add Custom Futures Market Listing Modal (Admin Only) */}
      {showAddFuturesPairModal && isAdminListingAllowed && (
        <AddFuturesPairModal
          isOpen={showAddFuturesPairModal}
          onClose={() => setShowAddFuturesPairModal(false)}
          onPairAdded={(newSym) => {
            setFuturesInitialPair(newSym);
            setShowFuturesModal(true);
          }}
        />
      )}

      {/* BaseRocky Referral Center */}
      {showReferralCenterModal && (
        <ReferralCenterModal
          isOpen={showReferralCenterModal}
          onClose={() => setShowReferralCenterModal(false)}
        />
      )}

      {/* P2P Trading Marketplace Modal (BCA, Mandiri, BRI, DANA, GoPay, Escrow, Live Chat) */}
      {showP2PModal && (
        <P2PTradingModal
          isOpen={showP2PModal}
          initialTab={p2pInitialTab}
          onClose={() => setShowP2PModal(false)}
        />
      )}

      {/* Google Drive Cloud Backup & Sync */}
      {showGoogleDriveModal && (
        <GoogleDriveBackupModal
          isOpen={showGoogleDriveModal}
          onClose={() => setShowGoogleDriveModal(false)}
        />
      )}

      {/* High-Frequency Up/Down Leveraged Index Game Modal */}
      {showPulseGameModal && (
        <PulseIndexGameModal
          isOpen={showPulseGameModal}
          onClose={() => setShowPulseGameModal(false)}
          onOpenDeposit={() => setShowDepositModal(true)}
          onSwitchGame={handleSwitchGame}
        />
      )}

      {/* Stake-Style 1-40 Keno Game Modal */}
      {showKenoModal && (
        <KenoGameModal
          isOpen={showKenoModal}
          onClose={() => setShowKenoModal(false)}
          onOpenDeposit={() => setShowDepositModal(true)}
          onSwitchGame={handleSwitchGame}
        />
      )}

      {/* Stake-Style Plinko Game Modal */}
      {showPlinkoModal && (
        <PlinkoGameModal
          isOpen={showPlinkoModal}
          onClose={() => setShowPlinkoModal(false)}
          onOpenDeposit={() => setShowDepositModal(true)}
          onSwitchGame={handleSwitchGame}
        />
      )}

      {/* Stake-Style Limbo Game Modal */}
      {showLimboModal && (
        <LimboGameModal
          isOpen={showLimboModal}
          onClose={() => setShowLimboModal(false)}
          onOpenDeposit={() => setShowDepositModal(true)}
          onSwitchGame={handleSwitchGame}
        />
      )}

      {/* Stake-Style Chicken Crossing Game Modal */}
      {showChickenModal && (
        <ChickenGameModal
          isOpen={showChickenModal}
          onClose={() => setShowChickenModal(false)}
          onOpenDeposit={() => setShowDepositModal(true)}
          onSwitchGame={handleSwitchGame}
        />
      )}

      {/* Le Rocky 6x5 Fishing Cluster Slot Modal */}
      {showLeRockyModal && (
        <LeRockySlotModal
          isOpen={showLeRockyModal}
          onClose={() => setShowLeRockyModal(false)}
          onOpenDeposit={() => setShowDepositModal(true)}
          onSwitchGame={handleSwitchGame}
        />
      )}

      {/* Mahjong Fortune 2 (4-5-5-5-4 2000 Ways) Slot Modal */}
      {showMahjongModal && (
        <MahjongGameModal
          isOpen={showMahjongModal}
          onClose={() => setShowMahjongModal(false)}
          onOpenDeposit={() => setShowDepositModal(true)}
          onSwitchGame={handleSwitchGame}
        />
      )}

      {/* HiLo Card Game Modal */}
      {showHiLoModal && (
        <HiLoGameModal
          isOpen={showHiLoModal}
          onClose={() => setShowHiLoModal(false)}
          onOpenDeposit={() => setShowDepositModal(true)}
          onSwitchGame={handleSwitchGame}
        />
      )}

      {/* Real-Time 100x Alpha Signal Interactive Floating Alert Banner */}
      <AlphaSignalAlert
        disabled={showTradingBotModal}
        onOpenSignalRadar={() => {
          setBotInitialTab('signals');
          setShowTradingBotModal(true);
        }}
        onOpenFomoChart={handleOpenFomoChart}
      />

      {/* Global FOMO Live Chart Terminal Modal (Candlestick, Ticking Prices & Live Tape) */}
      {showFomoChartModal && (
        <FomoLiveChartModal
          isOpen={showFomoChartModal}
          onClose={() => setShowFomoChartModal(false)}
          token={fomoChartTarget}
          onBotCreated={() => {
            setBotInitialTab('memecoin');
            setShowTradingBotModal(true);
          }}
        />
      )}

      {/* Global Exit & Phone Home Screen Guidance Modal */}
      {showExitAppModal && (
        <ExitAppModal
          isOpen={showExitAppModal}
          onClose={() => setShowExitAppModal(false)}
        />
      )}

      {/* Bunga & Earn Global Staking Vault Modal */}
      {showEarnModal && (
        <EarnStakingModal
          isOpen={showEarnModal}
          onClose={() => setShowEarnModal(false)}
          onOpenDeposit={() => setShowDepositModal(true)}
        />
      )}

      {/* Pinjaman / Crypto Loan Modal */}
      {showLoanModal && (
        <LoanModal
          isOpen={showLoanModal}
          onClose={() => setShowLoanModal(false)}
          onOpenDeposit={() => setShowDepositModal(true)}
        />
      )}

      {/* Official BaseRocky Whitepaper v2.0 Modal */}
      <WhitepaperModal
        isOpen={showWhitepaperModal}
        onClose={() => setShowWhitepaperModal(false)}
      />

      {/* AI Security Guardian Modal */}
      {showAiGuardianModal && (
        <AiGuardianModal
          initialTab={aiGuardianTab}
          onClose={() => setShowAiGuardianModal(false)}
        />
      )}

      {/* Internal Block Explorer (RockyScan) Modal */}
      {showBlockExplorerModal && (
        <BlockExplorerModal
          isOpen={showBlockExplorerModal}
          onClose={() => setShowBlockExplorerModal(false)}
          initialQuery={blockExplorerInitial.query}
          initialNetworkId={blockExplorerInitial.networkId}
        />
      )}
    </div>
  );
};

const GlobalToastManager: React.FC = () => {
  const { toasts, removeToast } = useWallet();
  return <ToastContainer toasts={toasts} onDismiss={removeToast} />;
};

const MainAppRouter: React.FC = () => {
  const { currentRoute } = useAppRouter();
  const isNative = NativeBridge.isNativeApp();
  const isDevWallet = typeof window !== 'undefined' && window.location.search.includes('dev_wallet=true');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as any).__BASEROCKY_APP_MOUNTED__ = true;
      void testFirestoreConnection();
    }
  }, []);

  // Developer portal is accessible if route is developer
  if (currentRoute === 'developer') {
    return (
      <AppErrorBoundary scopeName="developer">
        <DeveloperPortalView />
      </AppErrorBoundary>
    );
  }

  // Wallet is accessible inside Native Android APK, PWA standalone, or directly via /wallet
  if (isNative || currentRoute === 'wallet' || isDevWallet) {
    return (
      <AppErrorBoundary scopeName="wallet">
        <WalletAppContent />
      </AppErrorBoundary>
    );
  }

  // Web visitors see the Landing Page & Direct APK Download Modal
  return (
    <AppErrorBoundary scopeName="landing">
      <LandingPageView />
    </AppErrorBoundary>
  );
};

export default function App() {
  return (
    <AppErrorBoundary scopeName="app">
      <RouterProvider>
        <WalletProvider>
          <GlobalToastManager />
          <OfflineIndicator />
          <MainAppRouter />
        </WalletProvider>
      </RouterProvider>
    </AppErrorBoundary>
  );
}
