import React, { useState, useEffect, useRef } from 'react';
import { ethers } from 'ethers';
import { useWallet } from '../context/WalletContext';
import { PresaleCampaign, NetworkId, BuyOrderRecord, WithdrawalOrderRecord, ProtocolFeeConfig, QRISMerchantConfig, DAppItem, Token, SystemFeatureFlags, P2PVerifiedMerchant, P2PVerificationBadge, P2POffer, P2POrder, RekberEscrowConfig, DEFAULT_REKBER_ESCROW_CONFIG, SlotEngineConfig, PulseIndexConfig, LimboConfig, PlinkoConfig, ChickenConfig, KenoConfig, CustomerSupportConfig, SupportTicket, FuturesConfig, EarnAssetSymbol, EarnGlobalConfig, LoanGlobalConfig, LoanBorrowSymbol, LoanCollateralSymbol, AiGuardianGlobalConfig, AiGuardianThreatEntry } from '../types';
import {
  getAiGuardianGlobalConfig,
  saveAiGuardianGlobalConfig,
  syncAiGuardianStateFromServer,
  getThreatRegistry,
  reportThreatToServer,
  deleteThreatFromServer,
  normalizeAiGuardianConfig
} from '../services/aiGuardianService';
import { NativeBridge } from '../services/nativeBridge';
import { SUPPORTED_NETWORKS, getAllNetworks } from '../services/networks';
import { formatAddress, deriveSolanaAddress, isValidSolanaAddress } from '../services/crypto';
import { EARN_SUPPORTED_ASSETS, normalizeEarnConfig, formatEarnAssetAmount, getEffectivePoolApy } from '../services/earnService';
import { LOAN_BORROW_ASSETS, LOAN_COLLATERAL_ASSETS, normalizeLoanConfig, formatLoanAmount, calculateLiveLoanMetrics } from '../services/loanService';
import { CryptoIcon } from './CryptoIcon';
import { AdminStockMarketTab } from './AdminStockMarketTab';
import { AdminFuturesMarketTab } from './AdminFuturesMarketTab';
import { AdminUserRtpPanel } from './AdminUserRtpPanel';
import {
  applyStockMarketAdminConfig,
  buildUpdatedStockModeConfig,
  getAllStocksForAdmin,
  getStockBySymbol,
  getStockMarketAdminConfig
} from '../services/stockMarketService';
import {
  ExchangeTokenLookupCandidate,
  LISTING_NETWORK_OPTIONS,
  buildUpdatedFuturesPairMetadataConfig,
  buildUpdatedFuturesPairModeConfig,
  getAssetVerificationBadgeBySymbol,
  getFuturesGlobalFeedLabel,
  getFuturesMarketAdminConfig,
  getListingNetworkLabel,
  inferQuickNetworkFromInput,
  lookupExchangeToken,
  normalizeListingNetworkId,
  resolveFuturesPairMode,
  syncFuturesGlobalMarketNow
} from '../services/futuresMarketControlService';
import { AssetVerifiedBadge } from './AssetVerifiedBadge';
import { AssetVerificationBadge } from '../types';
import { P2PVerifiedBadge } from './P2PVerifiedBadge';
import { p2pService } from '../services/p2pService';
import { getCustomDApps, saveCustomDApps, getAllMergedDApps, BASE_DAPPS, deleteDApp, getDeletedDAppIds, restoreAllDefaultDApps } from '../services/dapps';
import { contractMonitorService } from '../services/contractMonitor';
import { fetchTokenMetadata } from '../services/tokens';
import {
  DEFAULT_PRICES,
  LivePriceData,
  getCustomPriceOverrides,
  setCustomTokenPrice,
  removeCustomTokenPrice,
  adjustTokenPriceByPercent,
  setTokenPriceLock,
  isTokenPriceLocked,
  subscribeToLivePrices
} from '../services/liveMarket';
import { globalDeveloperSyncService, broadcastDeveloperControlGlobally, saveQRISConfigGlobally, replaceGlobalAccountBalancesInFirestore, purgeGlobalAccountBalancesDirect, safeMergeWithdrawalOrders, safeMergeDepositOrders } from '../services/globalDeveloperSyncService';
import { applyBalanceResetEpochIfNewer, purgeLocalSimulatedBalanceEntry } from '../services/gameWalletBridge';
import { purgeOffChainIdrEntry, resetAllOffChainIdrLedger } from '../services/offChainIdrService';
import { compressImageFile, compressBase64Image } from '../services/imageCompressor';
import { buildValidQrisPayload } from '../services/qrisService';
import {
  getTokenCreationFees,
  saveTokenCreationFees,
  syncTokenCreationFeesFromServer,
  TOKEN_CREATION_FEES_UPDATED_EVENT,
  DEFAULT_TOKEN_CREATION_FEES
} from '../services/tokenDeployer';
import {
  slotEngineService,
  SLOT_ENGINE_CONFIG_UPDATED_EVENT,
  REGISTERED_SLOT_GAMES,
  normalizeSlotEngineConfig
} from '../services/slotEngineService';
import {
  pulseIndexService,
  PULSE_INDEX_CONFIG_UPDATED_EVENT,
  normalizePulseIndexConfig
} from '../services/pulseIndexService';
import {
  limboService,
  LIMBO_CONFIG_UPDATED_EVENT,
  normalizeLimboConfig
} from '../services/limboService';
import {
  plinkoService,
  PLINKO_CONFIG_UPDATED_EVENT,
  normalizePlinkoConfig
} from '../services/plinkoService';
import {
  chickenService,
  CHICKEN_CONFIG_UPDATED_EVENT,
  normalizeChickenConfig
} from '../services/chickenService';
import {
  kenoService,
  KENO_CONFIG_UPDATED_EVENT,
  normalizeKenoConfig
} from '../services/kenoService';
import { customerSupportService, CS_UPDATED_EVENT } from '../services/customerSupportService';
import { TelegramIcon } from './CustomerSupportModal';
import confetti from 'canvas-confetti';
import {
  X,
  ShieldCheck,
  Zap,
  Server,
  Headphones,
  MessageSquare,
  PhoneCall,
  Calendar,
  Layers,
  Coins,
  DollarSign,
  QrCode,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Plus,
  Trash2,
  Edit3,
  ExternalLink,
  RefreshCw,
  Sliders,
  Wallet,
  KeyRound,
  Lock,
  Sparkles,
  Shield,
  AlertCircle,
  Copy,
  Check,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  FileCheck,
  Eye,
  Activity,
  Upload,
  Image as ImageIcon,
  Link as LinkIcon,
  Send,
  Compass,
  Globe,
  EyeOff,
  Settings2,
  Landmark,
  ArrowUpRight,
  ArrowDownLeft,
  Banknote,
  CreditCard,
  ChevronRight,
  User,
  AlertTriangle,
  Bot,
  Play,
  Pause,
  Flame,
  SlidersHorizontal,
  Star,
  ArrowUpDown,
  ShieldAlert,
  Gift,
  RotateCcw,
  MessageCircle,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import {
  getBotDevFeeConfig,
  saveBotDevFeeConfig,
  getCustomFuturesPairs,
  getDeletedFuturesPairSymbols,
  addCustomFuturesPair,
  removeCustomFuturesPair,
  getAllFuturesPairs,
  restoreDefaultFuturesPairs,
  saveCustomFuturesPairs,
  saveDeletedFuturesPairSymbols,
  syncFuturesPairsWithServer,
  getChartBots,
  saveChartBot,
  deleteChartBot,
  toggleChartBot,
  updateCustomFuturesPair,
  updateCustomFuturesPairCreator
} from '../services/tradingBotService';
import { getLocalDeployedTokens } from '../services/tokenDeployer';
import { FuturesMarketPair, ChartBotConfig, BotDevFeeConfig, CustomFuturesPairInput } from '../types';
import {
  ADMIN_AUTH_CHANGED_EVENT,
  AdminAuthStatus,
  adminFetch,
  changeAdminPasscode,
  clearConfiguredBackendUrl,
  getActiveBackendOriginLabel,
  getCachedAdminAuthStatus,
  getConfiguredBackendUrl,
  isAdminSessionActiveSync
} from '../services/adminAuthService';

import {
  AdminAtomicPersistenceController,
  atomicToggleFeatureFlag,
  atomicUpdateFeatureFlags,
  atomicUpdateQRISConfig,
  atomicAddCustomFuturesPair,
  atomicDeleteCustomFuturesPair,
  atomicRestoreDefaultFuturesPairs,
  atomicSavePresaleCampaign,
  atomicDeletePresaleCampaign,
  atomicUpdateProtocolFee,
  atomicUpdateFuturesConfig,
  atomicUpdateTokenCreationFees,
  atomicAddCustomToken,
  atomicDeleteCustomToken,
  atomicSaveDApp,
  atomicUpdatePriceOverrides,
  atomicUpdateEarnConfig,
  atomicUpdateLoanConfig,
  atomicUpdateStockMarketConfig,
  atomicUpdateFuturesMarketConfig,
  atomicSaveMarketPriceControl,
  getLastAtomicSaveError,
  getLastAtomicCloudSynced,
  isCloudGlobalWriteReady,
  syncCurrentCatalogToCloudFirestore
} from '../services/adminFirestoreAtomicService';
import {
  ADMIN_PRIMARY_EMAIL,
  firebaseAuth,
  isVerifiedAdminFirebaseUser,
  signInAdminWithGoogle,
  signOutFirebaseAdmin,
  subscribeFirebaseAuth
} from '../services/firebaseClient';
import type { User as FirebaseUser } from 'firebase/auth';

const parseLocaleNumber = (raw: string | number | null | undefined): number => {
  return parseFloat(String(raw ?? '').trim().replace(',', '.'));
};

interface AdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
  atomicController?: AdminAtomicPersistenceController;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ isOpen, onClose, atomicController }) => {
  const {
    settings,
    updateSettings,
    activeAccount,
    accounts,
    switchAccount,
    getAccountBalances,
    getOffChainIdrBalance,
    offChainIdrVersion,
    refreshBalances,
    qrisConfig,
    updateQRISConfig,
    buyOrders,
    approveBuyOrder,
    rejectBuyOrder,
    deleteBuyOrder,
    withdrawalOrders,
    approveWithdrawalOrder,
    processWithdrawalOrder,
    rejectWithdrawalOrder,
    deleteWithdrawalOrder,
    manualAdjustUserBalance,
    presaleCampaigns,
    activeCampaign,
    activeCampaignId,
    setActiveCampaignId,
    savePresaleCampaign,
    deletePresaleCampaign,
    approvePresaleCampaign,
    rejectPresaleCampaign,
    verifyOnChainTokenContract,
    fetchServerPresaleCampaigns,
    fetchServerDepositOrders,
    fetchServerWithdrawalOrders,
    claimPresaleAirdropOnChain,
    isAirdropClaimed,
    resetAirdropClaimForAddress,
    clearAllAirdropClaims,
    injectAirdropReward,
    showToast,
    tradeRevenues,
    totalRevenueEarnedUsd,
    futuresPositions,
    adminForceCloseFuturesPosition,
    adminDeleteFuturesPosition,
    fetchServerFuturesPositions,
    futuresConfig,
    updateFuturesConfig,
    tokens,
    livePrices,
    customTokens,
    addCustomToken,
    deleteCustomToken,
    updateCustomToken,
    customNetworks,
    globalKeystoreStatus,
    syncGlobalKeystore,
    broadcastGlobalKeystore,
    earnConfig,
    earnPositions,
    fetchServerEarnData,
    updateEarnConfig,
    loanConfig,
    loanPositions,
    fetchServerLoanData,
    updateLoanConfig,
    getLoanAssetPriceUsd,
    adminProcessLoanAction
  } = useWallet();

  const allNetworks = getAllNetworks();

  const [activeTab, setActiveTab] = useState<'feature_toggles' | 'earn_staking' | 'pinjaman_loan' | 'stock_market' | 'futures_market' | 'p2p_whitelist' | 'presale' | 'airdrop_control' | 'futures' | 'bot_market_maker' | 'withdrawals' | 'deposits' | 'dapps' | 'custom_tokens' | 'security_settings' | 'monetization' | 'ai_guardian' | 'qris' | 'manual_balance' | 'slot_engine' | 'pulse_index' | 'limbo_game' | 'plinko_game' | 'chicken_game' | 'keno_game' | 'customer_support'>('feature_toggles');
  const [guardianForm, setGuardianForm] = useState<AiGuardianGlobalConfig>(() => getAiGuardianGlobalConfig());
  const [guardianThreats, setGuardianThreats] = useState<AiGuardianThreatEntry[]>(() => getThreatRegistry());
  const [isSavingGuardian, setIsSavingGuardian] = useState<boolean>(false);
  const [guardianSavedOk, setGuardianSavedOk] = useState<boolean>(false);
  const [newThreatAddr, setNewThreatAddr] = useState<string>('');
  const [newThreatLabel, setNewThreatLabel] = useState<string>('');
  const [newThreatCategory, setNewThreatCategory] = useState<AiGuardianThreatEntry['category']>('drainer');
  const [earnConfigForm, setEarnConfigForm] = useState<EarnGlobalConfig>(() => normalizeEarnConfig(earnConfig));
  const [isSavingEarnConfig, setIsSavingEarnConfig] = useState<boolean>(false);
  const [earnSavedSuccess, setEarnSavedSuccess] = useState<boolean>(false);
  const [earnPosFilter, setEarnPosFilter] = useState<'all' | 'active' | 'unstaked'>('all');
  const [loanConfigForm, setLoanConfigForm] = useState<LoanGlobalConfig>(() => normalizeLoanConfig(loanConfig));
  const [isSavingLoanConfig, setIsSavingLoanConfig] = useState<boolean>(false);
  const [loanSavedSuccess, setLoanSavedSuccess] = useState<boolean>(false);
  const [loanPosFilter, setLoanPosFilter] = useState<'all' | 'pending_approval' | 'active' | 'repaid' | 'liquidated'>('all');
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isBroadcastingKeystore, setIsBroadcastingKeystore] = useState<boolean>(false);
  const [adminSessionStatus, setAdminSessionStatus] = useState<AdminAuthStatus>(() => getCachedAdminAuthStatus());
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(() => firebaseAuth.currentUser);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState<boolean>(false);
  const [isPushingCloud, setIsPushingCloud] = useState<boolean>(false);
  const isCloudAdminConnected = isVerifiedAdminFirebaseUser(firebaseUser);

  useEffect(() => {
    const syncAuth = () => setAdminSessionStatus(getCachedAdminAuthStatus());
    window.addEventListener(ADMIN_AUTH_CHANGED_EVENT, syncAuth);
    syncAuth();
    return () => window.removeEventListener(ADMIN_AUTH_CHANGED_EVENT, syncAuth);
  }, []);

  useEffect(() => {
    const unsub = subscribeFirebaseAuth((user) => {
      setFirebaseUser(user);
    });
    return () => unsub();
  }, []);

  const handleConnectGoogleAdminInPanel = async () => {
    if (isConnectingGoogle) return;
    setIsConnectingGoogle(true);
    try {
      const user = await signInAdminWithGoogle();
      setFirebaseUser(user);
      if (isVerifiedAdminFirebaseUser(user)) {
        const pushRes = await syncCurrentCatalogToCloudFirestore();
        if (pushRes.ok) {
          setListedPairs(getAllFuturesPairs(true));
          showToast?.(
            `Google Admin terhubung (${user.email}) & ${pushRes.pairsCount} pair + ${pushRes.deletedCount} daftar hapus tersinkron GLOBAL ke Cloud Firestore!`,
            'success'
          );
        } else {
          showToast?.(
            `Google Admin terhubung (${user.email}), namun sinkronisasi awal perlu dicoba ulang: ${pushRes.error || ''}`,
            'info'
          );
        }
      } else {
        await signOutFirebaseAdmin().catch(() => {});
        setFirebaseUser(null);
        showToast?.(`Akun Google harus ${ADMIN_PRIMARY_EMAIL} (terverifikasi) untuk menyimpan Global ke Cloud.`, 'error');
      }
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        showToast?.(`Gagal login Google Admin: ${err?.message || 'Dibatalkan'}`, 'error');
      }
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleForcePushCloudGlobal = async () => {
    if (isPushingCloud) return;
    if (!isCloudGlobalWriteReady()) {
      await handleConnectGoogleAdminInPanel();
      return;
    }
    setIsPushingCloud(true);
    try {
      const res = await syncCurrentCatalogToCloudFirestore();
      if (res.ok) {
        setListedPairs(getAllFuturesPairs(true));
        showToast?.(
          `Sukses sinkron GLOBAL (${res.pairsCount} pair aktif, ${res.deletedCount} entri dihapus) ke seluruh perangkat!`,
          'success'
        );
      } else {
        showToast?.(res.error || 'Gagal menyinkronkan ke Cloud Firestore.', 'error');
      }
    } finally {
      setIsPushingCloud(false);
    }
  };

  // --- Customer Support & WhatsApp State ---
  const [csConfig, setCsConfig] = useState<CustomerSupportConfig>(() => customerSupportService.getConfig());
  const [csTickets, setCsTickets] = useState<SupportTicket[]>(() => customerSupportService.getAllTickets());
  const [isSavingCSConfig, setIsSavingCSConfig] = useState<boolean>(false);
  const [csConfigSavedSuccess, setCsConfigSavedSuccess] = useState<boolean>(false);
  const [activeCSTicketId, setActiveCSTicketId] = useState<string | null>(null);
  const [adminReplyInput, setAdminReplyInput] = useState<string>('');
  const [isSendingAdminReply, setIsSendingAdminReply] = useState<boolean>(false);
  const [ticketFilterStatus, setTicketFilterStatus] = useState<'all' | 'open' | 'in_progress' | 'resolved'>('all');
  const [confirmDeleteCSTicketId, setConfirmDeleteCSTicketId] = useState<string | null>(null);
  const [csStreamConnected, setCsStreamConnected] = useState<boolean>(true);

  // --- Admin Futures Positions Management State ---
  const [adminFuturesFilter, setAdminFuturesFilter] = useState<'all' | 'open' | 'closed' | 'demo' | 'real'>('all');
  const [adminFuturesSearch, setAdminFuturesSearch] = useState<string>('');
  const [isRefreshingFutures, setIsRefreshingFutures] = useState<boolean>(false);
  const [isClosingPositionId, setIsClosingPositionId] = useState<string | null>(null);
  const [confirmClosePosId, setConfirmClosePosId] = useState<string | null>(null);
  const [confirmDeletePosId, setConfirmDeletePosId] = useState<string | null>(null);

  // Sync positions when futures, earn_staking, or pinjaman_loan tab is opened
  useEffect(() => {
    if (activeTab === 'futures') {
      fetchServerFuturesPositions?.();
    }
    if (activeTab === 'earn_staking') {
      fetchServerEarnData?.();
    }
    if (activeTab === 'pinjaman_loan') {
      fetchServerLoanData?.();
    }
    if (activeTab === 'ai_guardian') {
      syncAiGuardianStateFromServer().then(res => {
        setGuardianForm(normalizeAiGuardianConfig(res.config));
        setGuardianThreats(res.threats);
      }).catch(() => {});
    }
  }, [activeTab]);

  useEffect(() => {
    setEarnConfigForm(normalizeEarnConfig(earnConfig));
  }, [earnConfig]);

  useEffect(() => {
    setLoanConfigForm(normalizeLoanConfig(loanConfig));
  }, [loanConfig]);

  useEffect(() => {
    const handleCSUpdate = () => {
      setCsConfig(customerSupportService.getConfig());
      setCsTickets(customerSupportService.getAllTickets());
    };
    const stopLiveStream = customerSupportService.subscribeLiveSupportStream((connected) => {
      setCsStreamConnected(connected);
    });
    window.addEventListener(CS_UPDATED_EVENT, handleCSUpdate);
    window.addEventListener('storage', handleCSUpdate);
    return () => {
      stopLiveStream();
      window.removeEventListener(CS_UPDATED_EVENT, handleCSUpdate);
      window.removeEventListener('storage', handleCSUpdate);
    };
  }, []);

  // Helper functions for Presale Timing (Start & End Time)
  const formatTimestampForDateTimeInput = (ts: number | undefined): string => {
    if (!ts || isNaN(ts)) return '';
    const date = new Date(ts);
    const pad = (n: number) => n.toString().padStart(2, '0');
    const year = date.getFullYear();
    const month = pad(date.getMonth() + 1);
    const day = pad(date.getDate());
    const hours = pad(date.getHours());
    const minutes = pad(date.getMinutes());
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  const parseDateTimeInputToTimestamp = (val: string): number => {
    if (!val) return Date.now();
    const parsed = new Date(val).getTime();
    return isNaN(parsed) ? Date.now() : parsed;
  };

  // --- Slot Engine & Arcade State ---
  const [slotConfig, setSlotConfig] = useState<SlotEngineConfig>(() => slotEngineService.getConfig());
  const [isSavingSlot, setIsSavingSlot] = useState<boolean>(false);
  const [slotSavedSuccess, setSlotSavedSuccess] = useState<boolean>(false);

  useEffect(() => {
    const syncSlotState = () => {
      setSlotConfig(prev => {
        const latest = slotEngineService.getConfig();
        return latest.updatedAt && latest.updatedAt >= (prev.updatedAt || 0)
          ? latest
          : normalizeSlotEngineConfig({
              ...prev,
              totalSpinsAllTime: latest.totalSpinsAllTime,
              totalWins: latest.totalWins,
              totalLosses: latest.totalLosses,
              totalVolumeUsdAllTime: latest.totalVolumeUsdAllTime,
              totalPayoutUsdAllTime: latest.totalPayoutUsdAllTime,
              totalBurnedBrockAllTime: latest.totalBurnedBrockAllTime
            });
      });
    };
    window.addEventListener(SLOT_ENGINE_CONFIG_UPDATED_EVENT, syncSlotState);
    return () => window.removeEventListener(SLOT_ENGINE_CONFIG_UPDATED_EVENT, syncSlotState);
  }, []);

  // --- Pulse Index (Up/Down) RTP & Win/Loss Control State ---
  const [pulseConfig, setPulseConfig] = useState<PulseIndexConfig>(() => pulseIndexService.getConfig());
  const [isSavingPulse, setIsSavingPulse] = useState<boolean>(false);
  const [pulseSavedSuccess, setPulseSavedSuccess] = useState<boolean>(false);

  useEffect(() => {
    const syncPulseState = () => {
      setPulseConfig(prev => {
        const latest = pulseIndexService.getConfig();
        // If admin has not made newer unsaved edits, take synced config & live stats
        return latest.updatedAt && latest.updatedAt >= (prev.updatedAt || 0)
          ? latest
          : {
              ...prev,
              totalRounds: latest.totalRounds,
              totalWins: latest.totalWins,
              totalLosses: latest.totalLosses,
              totalVolumeIdr: latest.totalVolumeIdr,
              totalPayoutIdr: latest.totalPayoutIdr
            };
      });
    };
    window.addEventListener(PULSE_INDEX_CONFIG_UPDATED_EVENT, syncPulseState);
    return () => window.removeEventListener(PULSE_INDEX_CONFIG_UPDATED_EVENT, syncPulseState);
  }, []);

  // --- Limbo 1,000,000x RTP & Win/Loss Control State ---
  const [limboConfig, setLimboConfig] = useState<LimboConfig>(() => limboService.getConfig());
  const [isSavingLimbo, setIsSavingLimbo] = useState<boolean>(false);
  const [limboSavedSuccess, setLimboSavedSuccess] = useState<boolean>(false);

  useEffect(() => {
    const syncLimboState = () => {
      setLimboConfig(prev => {
        const latest = limboService.getConfig();
        return latest.updatedAt && latest.updatedAt >= (prev.updatedAt || 0)
          ? latest
          : {
              ...prev,
              totalRounds: latest.totalRounds,
              totalWins: latest.totalWins,
              totalLosses: latest.totalLosses,
              totalVolumeIdr: latest.totalVolumeIdr,
              totalPayoutIdr: latest.totalPayoutIdr
            };
      });
    };
    window.addEventListener(LIMBO_CONFIG_UPDATED_EVENT, syncLimboState);
    return () => window.removeEventListener(LIMBO_CONFIG_UPDATED_EVENT, syncLimboState);
  }, []);

  // --- Plinko RTP & Win/Loss Control State ---
  const [plinkoConfig, setPlinkoConfig] = useState<PlinkoConfig>(() => plinkoService.getConfig());
  const [isSavingPlinko, setIsSavingPlinko] = useState<boolean>(false);
  const [plinkoSavedSuccess, setPlinkoSavedSuccess] = useState<boolean>(false);

  useEffect(() => {
    const syncPlinkoState = () => {
      setPlinkoConfig(prev => {
        const latest = plinkoService.getConfig();
        return latest.updatedAt && latest.updatedAt >= (prev.updatedAt || 0)
          ? latest
          : {
              ...prev,
              totalRounds: latest.totalRounds,
              totalWins: latest.totalWins,
              totalLosses: latest.totalLosses,
              totalVolumeIdr: latest.totalVolumeIdr,
              totalPayoutIdr: latest.totalPayoutIdr
            };
      });
    };
    window.addEventListener(PLINKO_CONFIG_UPDATED_EVENT, syncPlinkoState);
    return () => window.removeEventListener(PLINKO_CONFIG_UPDATED_EVENT, syncPlinkoState);
  }, []);

  // --- Chicken RTP & Win/Loss Control State ---
  const [chickenConfig, setChickenConfig] = useState<ChickenConfig>(() => chickenService.getConfig());
  const [isSavingChicken, setIsSavingChicken] = useState<boolean>(false);
  const [chickenSavedSuccess, setChickenSavedSuccess] = useState<boolean>(false);

  useEffect(() => {
    const syncChickenState = () => {
      setChickenConfig(prev => {
        const latest = chickenService.getConfig();
        return latest.updatedAt && latest.updatedAt >= (prev.updatedAt || 0)
          ? latest
          : {
              ...prev,
              totalRounds: latest.totalRounds,
              totalWins: latest.totalWins,
              totalLosses: latest.totalLosses,
              totalVolumeIdr: latest.totalVolumeIdr,
              totalPayoutIdr: latest.totalPayoutIdr
            };
      });
    };
    window.addEventListener(CHICKEN_CONFIG_UPDATED_EVENT, syncChickenState);
    return () => window.removeEventListener(CHICKEN_CONFIG_UPDATED_EVENT, syncChickenState);
  }, []);

  // --- Keno RTP & Win/Loss Control State ---
  const [kenoConfig, setKenoConfig] = useState<KenoConfig>(() => kenoService.getConfig());
  const [isSavingKeno, setIsSavingKeno] = useState<boolean>(false);
  const [kenoSavedSuccess, setKenoSavedSuccess] = useState<boolean>(false);

  useEffect(() => {
    const syncKenoState = () => {
      setKenoConfig(prev => {
        const latest = kenoService.getConfig();
        return latest.updatedAt && latest.updatedAt >= (prev.updatedAt || 0)
          ? latest
          : {
              ...prev,
              totalRounds: latest.totalRounds,
              totalWins: latest.totalWins,
              totalLosses: latest.totalLosses,
              totalVolumeIdr: latest.totalVolumeIdr,
              totalPayoutIdr: latest.totalPayoutIdr
            };
      });
    };
    window.addEventListener(KENO_CONFIG_UPDATED_EVENT, syncKenoState);
    return () => window.removeEventListener(KENO_CONFIG_UPDATED_EVENT, syncKenoState);
  }, []);

  // --- Real-time Feature Toggles State (Sync to APK) ---
  const [featureFlags, setFeatureFlags] = useState<SystemFeatureFlags>(() => {
    let localStored: Partial<SystemFeatureFlags> = {};
    try {
      const raw = localStorage.getItem('baserocky_system_features_v1');
      if (raw) localStored = JSON.parse(raw);
    } catch {}
    const src = { ...localStored, ...(settings.systemFeatures || {}) };
    return {
      depositEnabled: src.depositEnabled ?? true,
      withdrawEnabled: src.withdrawEnabled ?? true,
      swapEnabled: src.swapEnabled ?? true,
      presaleEnabled: src.presaleEnabled ?? true,
      futuresEnabled: src.futuresEnabled ?? true,
      dappsEnabled: src.dappsEnabled ?? true,
      qrisEnabled: src.qrisEnabled ?? true,
      sendEnabled: src.sendEnabled ?? true,
      slotEngineEnabled: src.slotEngineEnabled ?? true,
      stocksEnabled: src.stocksEnabled ?? true,
      p2pEnabled: src.p2pEnabled ?? true,
      p2pWhitelistOnly: src.p2pWhitelistOnly ?? false,
      rekberFeePercent: src.rekberFeePercent ?? 0,
      p2pWhitelistedWallets: src.p2pWhitelistedWallets || [
        '0xd6192B52cFdFD3774027f88F2dd6a729800bB435'
      ],
      p2pVerifiedMerchants: src.p2pVerifiedMerchants || [
        {
          walletAddress: '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
          name: 'BaseRocky Official Desk',
          badge: 'gold',
          ordersCompleted: 1250,
          completionRate: 100.0,
          isActive: true,
          createdAt: Date.now()
        }
      ],
      maintenanceMode: src.maintenanceMode ?? false,
      maintenanceNotice: src.maintenanceNotice || 'Sistem BaseRocky sedang dalam pemeliharaan terencana.',
      announcementNotice: src.announcementNotice || '',
      minDepositUsd: src.minDepositUsd ?? 1.0,
      minWithdrawUsd: src.minWithdrawUsd ?? 2.0,
    };
  });
  const [isSavingFeatures, setIsSavingFeatures] = useState<boolean>(false);
  const [featureSavedSuccess, setFeatureSavedSuccess] = useState<boolean>(false);

  // P2P & Universal Rekber Management States
  const [newP2PWalletInput, setNewP2PWalletInput] = useState<string>('');
  const [newMerchantAddress, setNewMerchantAddress] = useState<string>('');
  const [newMerchantName, setNewMerchantName] = useState<string>('');
  const [newMerchantBadge, setNewMerchantBadge] = useState<P2PVerificationBadge>('gold');
  const [isPurgingSimulation, setIsPurgingSimulation] = useState<boolean>(false);
  const [activeMarketOffers, setActiveMarketOffers] = useState<P2POffer[]>([]);
  const [rekberOrders, setRekberOrders] = useState<P2POrder[]>([]);
  const [rekberFeeInput, setRekberFeeInput] = useState<string>(() => {
    const storedFee = featureFlags.rekberFeePercent ?? p2pService.getRekberFeePercent() ?? 0;
    return String(storedFee);
  });
  const [isSavingRekberFee, setIsSavingRekberFee] = useState<boolean>(false);
  const [rekberFeeSaved, setRekberFeeSaved] = useState<boolean>(false);
  const [rekberEscrowForm, setRekberEscrowForm] = useState<RekberEscrowConfig>(() => {
    const srcCfg = featureFlags.rekberEscrowConfig || p2pService.getRekberEscrowConfig();
    return {
      ...DEFAULT_REKBER_ESCROW_CONFIG,
      ...(srcCfg || {}),
      escrowWalletAddress:
        srcCfg?.escrowWalletAddress ||
        settings.protocolFee?.feeRecipientAddress ||
        DEFAULT_REKBER_ESCROW_CONFIG.escrowWalletAddress
    };
  });
  const [isSavingRekberEscrow, setIsSavingRekberEscrow] = useState<boolean>(false);
  const [rekberEscrowSaved, setRekberEscrowSaved] = useState<boolean>(false);
  const [isUploadingEscrowQris, setIsUploadingEscrowQris] = useState<boolean>(false);
  const [resolvingOrderId, setResolvingOrderId] = useState<string | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});
  const [expandedRekberChatIds, setExpandedRekberChatIds] = useState<Record<string, boolean>>({});
  const [rekberChatInputs, setRekberChatInputs] = useState<Record<string, string>>({});
  const [sendingRekberChatOrderId, setSendingRekberChatOrderId] = useState<string | null>(null);
  const lastUserToggleTimeRef = useRef<number>(0);
  const lastEscrowEditTimeRef = useRef<number>(0);

  useEffect(() => {
    // Prevent external sync/polling from reverting recently toggled switches (2-minute protective lock)
    const lastLocalDevChange = Number(localStorage.getItem('baserocky_dev_control_local_timestamp_v1') || 0);
    const isRecentLocal = lastLocalDevChange > 0 && (Date.now() - lastLocalDevChange < 120000);
    const isRecentUserToggle = lastUserToggleTimeRef.current > 0 && (Date.now() - lastUserToggleTimeRef.current < 120000);
    const isRecentEscrowEdit = lastEscrowEditTimeRef.current > 0 && (Date.now() - lastEscrowEditTimeRef.current < 120000);
    if (isRecentLocal || isRecentUserToggle) return;
    if (settings.systemFeatures && !isSavingFeatures) {
      setFeatureFlags(prev => ({
        ...prev,
        ...settings.systemFeatures
      }));
      if (typeof settings.systemFeatures.rekberFeePercent === 'number' && !isSavingRekberFee) {
        setRekberFeeInput(String(settings.systemFeatures.rekberFeePercent));
      }
      if (settings.systemFeatures.rekberEscrowConfig && !isSavingRekberEscrow && !isRecentEscrowEdit) {
        setRekberEscrowForm(prev => ({
          ...DEFAULT_REKBER_ESCROW_CONFIG,
          ...prev,
          ...settings.systemFeatures?.rekberEscrowConfig
        }));
      }
    }
  }, [settings.systemFeatures, isSavingFeatures, isSavingRekberFee, isSavingRekberEscrow]);

  const handleSaveFeatureFlags = async () => {
    NativeBridge.hapticFeedback('success');
    setIsSavingFeatures(true);
    try {
      let savedFeatures: SystemFeatureFlags = featureFlags;

      if (atomicController) {
        savedFeatures = await atomicController.updateFeaturesAtomic(featureFlags);
      } else {
        savedFeatures = await atomicUpdateFeatureFlags(featureFlags);
      }

      setFeatureFlags(savedFeatures);
      updateSettings({
        systemFeatures: savedFeatures
      });

      setFeatureSavedSuccess(true);
      showToast?.('Fitur tersimpan langsung via transaksi atomik Firestore!', 'success');
      setTimeout(() => setFeatureSavedSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to atomically save feature flags:', err);
      updateSettings({ systemFeatures: featureFlags });
      showToast?.('Tersimpan di lokal & sinkronisasi cloud berjalan.', 'info');
      setFeatureSavedSuccess(true);
      setTimeout(() => setFeatureSavedSuccess(false), 3000);
    } finally {
      setIsSavingFeatures(false);
    }
  };

  // Instant atomic save & transaction whenever a feature flag is toggled
  const toggleFeatureFlag = async (key: keyof SystemFeatureFlags) => {
    NativeBridge.hapticFeedback('selection');
    lastUserToggleTimeRef.current = Date.now();
    const currentFlagVal = key === 'stocksEnabled' ? featureFlags.stocksEnabled !== false : Boolean(featureFlags[key]);
    const desiredVal = !currentFlagVal;
    const optimistic: SystemFeatureFlags = {
      ...featureFlags,
      [key]: desiredVal
    };
    setFeatureFlags(optimistic);
    updateSettings({ systemFeatures: optimistic });

    if (key === 'stocksEnabled') {
      void atomicUpdateStockMarketConfig({
        ...getStockMarketAdminConfig(),
        enabled: desiredVal,
        updatedAt: Date.now()
      }).catch(() => {});
    }

    try {
      let result: SystemFeatureFlags;
      if (atomicController) {
        result = await atomicController.toggleFeatureAtomic(key, desiredVal);
      } else {
        result = await atomicToggleFeatureFlag(key, desiredVal);
      }
      setFeatureFlags(result);
      updateSettings({ systemFeatures: result });
    } catch (err) {
      console.warn('[AdminPanel] Atomic toggle transaction fallback:', err);
      // Fallback local and background sync
      try {
        localStorage.setItem('baserocky_system_features_v1', JSON.stringify(optimistic));
        localStorage.setItem('baserocky_dev_control_local_timestamp_v1', Date.now().toString());
        window.dispatchEvent(new CustomEvent('system-features-updated', { detail: optimistic }));
      } catch {}
      adminFetch('/api/admin/features', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ systemFeatures: optimistic })
      }).catch(() => {});
      globalDeveloperSyncService.broadcastUpdate({ systemFeatures: optimistic }).catch(() => {});
    }

    showToast({
      type: 'success',
      title: 'Sakelar Fitur Diperbarui',
      message: `Fitur "${String(key)}" sekarang ${optimistic[key] ? 'AKTIF (ON)' : 'NONAKTIF (OFF)'}. Tersimpan permanen via transaksi atomik.`
    });
  };

  // --- P2P Marketplace & Whitelist Handlers ---
  const handleAddP2PWhitelistWallet = async (addressToAdd?: string) => {
    const rawAddr = (addressToAdd || newP2PWalletInput).trim();
    if (!rawAddr) {
      showToast({
        type: 'error',
        title: 'Alamat Kosong',
        message: 'Masukkan alamat dompet EVM yang valid.'
      });
      return;
    }

    if (!rawAddr.startsWith('0x') || rawAddr.length < 20) {
      showToast({
        type: 'error',
        title: 'Format Tidak Valid',
        message: 'Alamat dompet harus berformat EVM (dimulai dengan 0x...).'
      });
      return;
    }

    const cleanAddr = rawAddr.trim();

    const currentList = featureFlags.p2pWhitelistedWallets || [];
    if (currentList.some(w => w.toLowerCase() === cleanAddr.toLowerCase())) {
      showToast({
        type: 'info',
        title: 'Sudah Terdaftar',
        message: 'Alamat dompet ini sudah ada di dalam Whitelist P2P.'
      });
      return;
    }

    NativeBridge.hapticFeedback('success');
    const updatedList = [...currentList, cleanAddr];
    const updated: SystemFeatureFlags = {
      ...featureFlags,
      p2pWhitelistedWallets: updatedList
    };

    setFeatureFlags(updated);
    setNewP2PWalletInput('');

    updateSettings({ systemFeatures: updated });
    try {
      localStorage.setItem('baserocky_system_features_v1', JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('system-features-updated', { detail: updated }));
    } catch {}

    try {
      await globalDeveloperSyncService.broadcastUpdate({ systemFeatures: updated });
    } catch {}

    confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
    showToast({
      type: 'success',
      title: 'Dompet Terdaftar ke Whitelist!',
      message: `${formatAddress(cleanAddr)} sekarang memiliki izin untuk memasang iklan di Pasar P2P.`
    });
  };

  const handleRemoveP2PWhitelistWallet = async (walletToRemove: string) => {
    NativeBridge.hapticFeedback('light');
    const currentList = featureFlags.p2pWhitelistedWallets || [];
    const updatedList = currentList.filter(w => w.toLowerCase() !== walletToRemove.toLowerCase());
    const updated: SystemFeatureFlags = {
      ...featureFlags,
      p2pWhitelistedWallets: updatedList
    };

    setFeatureFlags(updated);
    updateSettings({ systemFeatures: updated });
    try {
      localStorage.setItem('baserocky_system_features_v1', JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('system-features-updated', { detail: updated }));
    } catch {}

    try {
      await globalDeveloperSyncService.broadcastUpdate({ systemFeatures: updated });
    } catch {}

    showToast({
      type: 'info',
      title: 'Dompet Dihapus',
      message: `${formatAddress(walletToRemove)} telah dihapus dari Whitelist P2P.`
    });
  };

  // Fetch active global offers & Rekber orders when p2p_whitelist tab is open
  const refreshActiveP2POffers = async () => {
    try {
      await p2pService.syncWithServer(activeAccount?.address);
      const liveOffers = p2pService.getOffers();
      setActiveMarketOffers(liveOffers);

      const lastLocalDevChange = Number(localStorage.getItem('baserocky_dev_control_local_timestamp_v1') || 0);
      const isRecentLocal =
        (lastLocalDevChange > 0 && Date.now() - lastLocalDevChange < 120000) ||
        (lastUserToggleTimeRef.current > 0 && Date.now() - lastUserToggleTimeRef.current < 120000);
      const isRecentEscrow = lastEscrowEditTimeRef.current > 0 && Date.now() - lastEscrowEditTimeRef.current < 120000;

      if (!isRecentLocal && !isSavingRekberFee) {
        const syncedFee = p2pService.getRekberFeePercent();
        setRekberFeeInput(String(syncedFee));
        setFeatureFlags(prev => ({ ...prev, rekberFeePercent: syncedFee }));
      }
      if (!isRecentLocal && !isRecentEscrow && !isSavingRekberEscrow) {
        const syncedEscrow = p2pService.getRekberEscrowConfig();
        if (syncedEscrow) {
          setRekberEscrowForm(prev => ({
            ...DEFAULT_REKBER_ESCROW_CONFIG,
            ...prev,
            ...syncedEscrow
          }));
        }
      }
    } catch (err) {
      console.warn('[AdminPanel] Error loading active P2P offers:', err);
    }
    try {
      const res = await adminFetch('/api/p2p/orders', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success && Array.isArray(data.orders)) {
        setRekberOrders(data.orders);
      }
    } catch (err) {
      console.warn('[AdminPanel] Error loading Rekber orders:', err);
    }
  };

  useEffect(() => {
    let ordersPollTimer: ReturnType<typeof setInterval> | null = null;
    if (activeTab === 'p2p_whitelist') {
      refreshActiveP2POffers();
      ordersPollTimer = setInterval(async () => {
        try {
          const res = await adminFetch('/api/p2p/orders', { cache: 'no-store' });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data?.success && Array.isArray(data.orders)) {
            setRekberOrders(data.orders);
          }
        } catch {}
      }, 4000);
    }
    const handleOffersChanged = () => {
      setActiveMarketOffers(p2pService.getOffers());
    };
    const handleOrdersChanged = () => {
      if (activeTab === 'p2p_whitelist') {
        refreshActiveP2POffers();
      }
    };
    window.addEventListener('p2p-offers-updated', handleOffersChanged);
    window.addEventListener('p2p-orders-updated', handleOrdersChanged);
    return () => {
      if (ordersPollTimer) clearInterval(ordersPollTimer);
      window.removeEventListener('p2p-offers-updated', handleOffersChanged);
      window.removeEventListener('p2p-orders-updated', handleOrdersChanged);
    };
  }, [activeTab]);

  const handleSaveRekberFee = async () => {
    const parsed = parseLocaleNumber(rekberFeeInput);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 10) {
      showToast({
        type: 'error',
        title: 'Biaya Rekber Tidak Valid',
        message: 'Masukkan persentase biaya antara 0% sampai 10% (contoh: 1.5 atau 2).'
      });
      return;
    }
    const cleanFee = Math.round(parsed * 100) / 100;
    setIsSavingRekberFee(true);
    const nowTs = Date.now();
    lastUserToggleTimeRef.current = nowTs;
    try {
      localStorage.setItem('baserocky_dev_control_local_timestamp_v1', String(nowTs));
    } catch {}

    const updated: SystemFeatureFlags = {
      ...featureFlags,
      rekberFeePercent: cleanFee
    };

    // Optimistically apply locally & dispatch system event immediately
    p2pService.setRekberFeePercent(cleanFee);
    setRekberFeeInput(String(cleanFee));
    setFeatureFlags(updated);
    updateSettings({ systemFeatures: updated });
    try {
      localStorage.setItem('baserocky_system_features_v1', JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('system-features-updated', { detail: updated }));
    } catch {}

    try {
      let serverOk = false;
      let serverErrMsg = '';
      try {
        const res = await adminFetch('/api/admin/p2p/fee', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rekberFeePercent: cleanFee })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.success) {
          serverOk = true;
        } else {
          serverErrMsg = data?.error || data?.message || `HTTP ${res.status}`;
        }
      } catch (e: any) {
        serverErrMsg = e?.message || 'Server tidak terjangkau';
      }

      let cloudOk = false;
      try {
        if (atomicController) {
          await atomicController.updateFeaturesAtomic(updated);
        } else {
          await atomicUpdateFeatureFlags(updated);
        }
        cloudOk = true;
      } catch {}

      try {
        await globalDeveloperSyncService.broadcastUpdate({ systemFeatures: updated });
      } catch {}

      if (serverOk || cloudOk || isCloudAdminConnected) {
        setRekberFeeSaved(true);
        setTimeout(() => setRekberFeeSaved(false), 3000);
        NativeBridge.hapticFeedback('success');
        showToast({
          type: 'success',
          title: 'Biaya Rekber Diperbarui',
          message: `Biaya admin Rekber global kini ${cleanFee}% per transaksi selesai.`
        });
      } else {
        showToast({
          type: 'info',
          title: 'Tersimpan Lokal (Perlu Sinkron Server)',
          message: `Biaya diset ke ${cleanFee}% di perangkat ini. ${serverErrMsg ? `Catatan server: ${serverErrMsg}` : ''}`
        });
      }
    } finally {
      setIsSavingRekberFee(false);
    }
  };

  const handleEscrowQrisImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsUploadingEscrowQris(true);
      lastEscrowEditTimeRef.current = Date.now();
      const compressed = await compressImageFile(file, 512, 512, 0.85);
      setRekberEscrowForm(prev => ({ ...prev, qrisImageUrl: compressed }));
      NativeBridge.hapticFeedback('success');
      showToast({
        type: 'success',
        title: 'Gambar QRIS Escrow Siap',
        message: 'Klik "Simpan Pengaturan Escrow" untuk menerapkan ke seluruh pembeli.'
      });
    } catch {
      showToast({
        type: 'error',
        title: 'Gagal Memproses Gambar',
        message: 'Pilih file gambar PNG/JPG yang valid.'
      });
    } finally {
      setIsUploadingEscrowQris(false);
      e.target.value = '';
    }
  };

  const handleSaveRekberEscrowConfig = async () => {
    const cleanCfg: RekberEscrowConfig = {
      escrowWalletAddress: (rekberEscrowForm.escrowWalletAddress || '').trim(),
      escrowWalletNetwork: (rekberEscrowForm.escrowWalletNetwork || 'Base / BSC / ETH (USDT / ETH / USDC)').trim(),
      escrowSolanaAddress: (rekberEscrowForm.escrowSolanaAddress || '').trim(),
      bankName: (rekberEscrowForm.bankName || '').trim(),
      bankAccountNumber: (rekberEscrowForm.bankAccountNumber || '').trim(),
      bankAccountHolder: (rekberEscrowForm.bankAccountHolder || '').trim(),
      ewalletProvider: (rekberEscrowForm.ewalletProvider || '').trim(),
      ewalletNumber: (rekberEscrowForm.ewalletNumber || '').trim(),
      ewalletHolder: (rekberEscrowForm.ewalletHolder || '').trim(),
      qrisMerchantName: (rekberEscrowForm.qrisMerchantName || 'BaseRocky Escrow Official').trim(),
      qrisImageUrl: (rekberEscrowForm.qrisImageUrl || '').trim(),
      qrisPayload: (rekberEscrowForm.qrisPayload || '').trim()
        ? buildValidQrisPayload(
            (rekberEscrowForm.qrisPayload || '').trim(),
            0,
            (rekberEscrowForm.qrisMerchantName || 'BaseRocky Escrow Official').trim()
          )
        : '',
      paymentInstructions: (rekberEscrowForm.paymentInstructions || '').trim(),
      updatedAt: Date.now()
    };

    const hasAnyDestination = Boolean(
      cleanCfg.escrowWalletAddress ||
      cleanCfg.escrowSolanaAddress ||
      (cleanCfg.bankName && cleanCfg.bankAccountNumber) ||
      (cleanCfg.ewalletProvider && cleanCfg.ewalletNumber) ||
      cleanCfg.qrisImageUrl ||
      cleanCfg.qrisPayload
    );

    if (!hasAnyDestination) {
      showToast({
        type: 'error',
        title: 'Data Escrow Kosong',
        message: 'Isi minimal satu alamat dompet Escrow, rekening Bank, E-Wallet, atau QRIS.'
      });
      return;
    }

    setIsSavingRekberEscrow(true);
    const nowTs = Date.now();
    lastUserToggleTimeRef.current = nowTs;
    lastEscrowEditTimeRef.current = nowTs;
    try {
      localStorage.setItem('baserocky_dev_control_local_timestamp_v1', String(nowTs));
    } catch {}

    const updated: SystemFeatureFlags = {
      ...featureFlags,
      rekberEscrowConfig: cleanCfg
    };

    p2pService.setRekberEscrowConfig(cleanCfg);
    setRekberEscrowForm(cleanCfg);
    setFeatureFlags(updated);
    updateSettings({
      systemFeatures: updated,
      ...(cleanCfg.escrowWalletAddress && settings.protocolFee
        ? {
            protocolFee: {
              ...settings.protocolFee,
              feeRecipientAddress: cleanCfg.escrowWalletAddress
            }
          }
        : {})
    });
    try {
      localStorage.setItem('baserocky_system_features_v1', JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('system-features-updated', { detail: updated }));
    } catch {}

    try {
      let serverOk = false;
      let serverErrMsg = '';
      try {
        const res = await adminFetch('/api/admin/p2p/escrow-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rekberEscrowConfig: cleanCfg })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.success) {
          serverOk = true;
        } else {
          serverErrMsg = data?.error || data?.message || `HTTP ${res.status}`;
        }
      } catch (e: any) {
        serverErrMsg = e?.message || 'Server tidak terjangkau';
      }

      let cloudOk = false;
      try {
        if (atomicController) {
          await atomicController.updateFeaturesAtomic(updated);
        } else {
          await atomicUpdateFeatureFlags(updated);
        }
        cloudOk = true;
      } catch {}

      try {
        await globalDeveloperSyncService.broadcastUpdate({ systemFeatures: updated });
      } catch {}

      if (serverOk || cloudOk || isCloudAdminConnected) {
        setRekberEscrowSaved(true);
        setTimeout(() => setRekberEscrowSaved(false), 3000);
        NativeBridge.hapticFeedback('success');
        showToast({
          type: 'success',
          title: 'Pengaturan Escrow & Rekening Tersimpan!',
          message: 'Alamat wallet, bank, e-wallet, dan QRIS Escrow kini otomatis tampil saat pembeli membayar.'
        });
      } else {
        showToast({
          type: 'info',
          title: 'Tersimpan Lokal (Perlu Sinkron Server)',
          message: serverErrMsg || 'Pengaturan disimpan di perangkat ini.'
        });
      }
    } finally {
      setIsSavingRekberEscrow(false);
    }
  };

  const handleAdminResolveRekber = async (
    orderId: string,
    decision: 'release_to_seller' | 'refund_to_buyer'
  ) => {
    if (resolvingOrderId) return;
    setResolvingOrderId(orderId);
    NativeBridge.hapticFeedback('medium');
    try {
      const note =
        (resolutionNotes[orderId] || '').trim() ||
        (decision === 'release_to_seller'
          ? 'Mediasi Admin: Dana Rekber dicairkan ke Penjual setelah verifikasi bukti.'
          : 'Mediasi Admin: Dana Rekber dikembalikan (refund) penuh ke Pembeli.');
      await p2pService.resolveDisputeAdmin(
        orderId,
        decision,
        activeAccount?.address || 'admin',
        note
      );
      await refreshActiveP2POffers();
      showToast({
        type: 'success',
        title: decision === 'release_to_seller' ? 'Dana Dicairkan ke Penjual' : 'Dana Di-Refund ke Pembeli',
        message: 'Keputusan mediasi Admin berhasil dieksekusi & disinkronkan secara global.'
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Memproses Mediasi',
        message: err?.message || 'Terjadi kesalahan saat memproses sengketa Rekber.'
      });
    } finally {
      setResolvingOrderId(null);
    }
  };

  const handleAdminSendRekberChat = async (orderId: string, overrideText?: string) => {
    const rawText = overrideText !== undefined ? overrideText : (rekberChatInputs[orderId] || '');
    const text = rawText.trim();
    if (!text || sendingRekberChatOrderId) return;

    setSendingRekberChatOrderId(orderId);
    NativeBridge.hapticFeedback('light');
    try {
      await p2pService.sendChatMessage(
        orderId,
        'admin',
        'Admin Rekber BaseRocky',
        text,
        undefined,
        true
      );
      if (overrideText === undefined) {
        setRekberChatInputs((prev) => ({ ...prev, [orderId]: '' }));
      }
      const updatedOrder = p2pService.getOrderById(orderId);
      if (updatedOrder) {
        setRekberOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));
      } else {
        await refreshActiveP2POffers();
      }
      NativeBridge.hapticFeedback('success');
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Mengirim Balasan Chat',
        message: err?.message || 'Pastikan sesi login Admin aktif lalu coba lagi.'
      });
    } finally {
      setSendingRekberChatOrderId(null);
    }
  };

  const handleAdminSendRekberChatImage = async (
    orderId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || sendingRekberChatOrderId) {
      e.target.value = '';
      return;
    }
    setSendingRekberChatOrderId(orderId);
    try {
      const compressed = await compressImageFile(file, 720, 720, 0.72);
      await p2pService.sendChatMessage(
        orderId,
        'admin',
        'Admin Rekber BaseRocky',
        'Lampiran konfirmasi dari Admin Rekber',
        compressed,
        true
      );
      const updatedOrder = p2pService.getOrderById(orderId);
      if (updatedOrder) {
        setRekberOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));
      } else {
        await refreshActiveP2POffers();
      }
      NativeBridge.hapticFeedback('success');
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Mengirim Gambar',
        message: err?.message || 'Ukuran gambar terlalu besar atau sesi Admin berakhir.'
      });
    } finally {
      setSendingRekberChatOrderId(null);
      e.target.value = '';
    }
  };

  // Add or update a verified merchant (Gold / Blue Badge)
  const handleAddOrUpdateMerchant = async (addressToAdd?: string) => {
    const rawAddr = (addressToAdd || newMerchantAddress).trim();
    if (!rawAddr || !rawAddr.startsWith('0x') || rawAddr.length < 20) {
      showToast({
        type: 'error',
        title: 'Alamat Tidak Valid',
        message: 'Masukkan alamat dompet EVM valid (0x...).'
      });
      return;
    }

    const cleanAddr = rawAddr.trim();
    const merchantName = (newMerchantName || '').trim() || `Merchant ${formatAddress(cleanAddr)}`;
    const currentMerchants = featureFlags.p2pVerifiedMerchants || [];
    const existingIdx = currentMerchants.findIndex(m => m.walletAddress.toLowerCase() === cleanAddr.toLowerCase());

    let updatedMerchants: P2PVerifiedMerchant[];
    if (existingIdx !== -1) {
      updatedMerchants = [...currentMerchants];
      updatedMerchants[existingIdx] = {
        ...updatedMerchants[existingIdx],
        name: merchantName,
        badge: newMerchantBadge,
        isActive: true
      };
    } else {
      updatedMerchants = [
        ...currentMerchants,
        {
          walletAddress: cleanAddr,
          name: merchantName,
          badge: newMerchantBadge,
          ordersCompleted: 100,
          completionRate: 100.0,
          isActive: true,
          createdAt: Date.now()
        }
      ];
    }

    // Also ensure this merchant is in the whitelist so they can immediately post offers
    const currentWhitelist = featureFlags.p2pWhitelistedWallets || [];
    const updatedWhitelist = currentWhitelist.some(w => w.toLowerCase() === cleanAddr.toLowerCase())
      ? currentWhitelist
      : [...currentWhitelist, cleanAddr];

    const updated: SystemFeatureFlags = {
      ...featureFlags,
      p2pVerifiedMerchants: updatedMerchants,
      p2pWhitelistedWallets: updatedWhitelist
    };

    setFeatureFlags(updated);
    setNewMerchantAddress('');
    setNewMerchantName('');
    updateSettings({ systemFeatures: updated });

    try {
      localStorage.setItem('baserocky_system_features_v1', JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('system-features-updated', { detail: updated }));
    } catch {}

    try {
      await globalDeveloperSyncService.broadcastUpdate({ systemFeatures: updated });
    } catch {}

    // Broadcast directly to Express server merchants endpoint for immediate global visibility across devices
    adminFetch('/api/p2p/merchants', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        walletAddress: cleanAddr,
        name: merchantName,
        badge: newMerchantBadge,
        depositBondUsd: 1000,
        completionRate: 100.0,
        ordersCompleted: 50,
        isActive: newMerchantBadge !== 'none'
      })
    }).catch(() => {});

    // Update any live offers created by this merchant
    try {
      const allOffers = p2pService.getOffers();
      allOffers.forEach(off => {
        if (off.creatorAddress.toLowerCase() === cleanAddr.toLowerCase()) {
          p2pService.updateOffer(off.id, {
            creatorName: merchantName,
            verificationBadge: newMerchantBadge,
            isMerchant: newMerchantBadge !== 'none'
          });
        }
      });
      refreshActiveP2POffers();
    } catch {}

    NativeBridge.hapticFeedback('success');
    confetti({ particleCount: 40, spread: 60, origin: { y: 0.6 } });
    showToast({
      type: 'success',
      title: 'Merchant Terverifikasi Disimpan!',
      message: `${merchantName} (${newMerchantBadge === 'gold' ? 'Centang Emas' : 'Centang Biru'}) berhasil diperbarui & diizinkan pasang iklan.`
    });
  };

  // Change badge directly for a merchant address
  const handleSetMerchantBadge = async (walletAddress: string, badge: P2PVerificationBadge, currentName?: string) => {
    NativeBridge.hapticFeedback('selection');
    const cleanAddr = walletAddress.trim();
    const currentMerchants = featureFlags.p2pVerifiedMerchants || [];
    const existingIdx = currentMerchants.findIndex(m => m.walletAddress.toLowerCase() === cleanAddr.toLowerCase());

    let updatedMerchants: P2PVerifiedMerchant[];
    if (existingIdx !== -1) {
      updatedMerchants = [...currentMerchants];
      updatedMerchants[existingIdx] = {
        ...updatedMerchants[existingIdx],
        badge,
        isActive: badge !== 'none' ? true : updatedMerchants[existingIdx].isActive
      };
    } else {
      updatedMerchants = [
        ...currentMerchants,
        {
          walletAddress: cleanAddr,
          name: currentName || `Merchant ${formatAddress(cleanAddr)}`,
          badge,
          ordersCompleted: 50,
          completionRate: 100.0,
          isActive: true,
          createdAt: Date.now()
        }
      ];
    }

    const updated: SystemFeatureFlags = {
      ...featureFlags,
      p2pVerifiedMerchants: updatedMerchants
    };

    setFeatureFlags(updated);
    updateSettings({ systemFeatures: updated });

    try {
      localStorage.setItem('baserocky_system_features_v1', JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('system-features-updated', { detail: updated }));
    } catch {}

    try {
      await globalDeveloperSyncService.broadcastUpdate({ systemFeatures: updated });
    } catch {}

    // Broadcast badge update to server
    adminFetch('/api/p2p/merchants', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        walletAddress: cleanAddr,
        name: currentName || `Merchant ${formatAddress(cleanAddr)}`,
        badge,
        isActive: badge !== 'none'
      })
    }).catch(() => {});

    // Update active offers in memory & storage
    try {
      const allOffers = p2pService.getOffers();
      allOffers.forEach(off => {
        if (off.creatorAddress.toLowerCase() === cleanAddr.toLowerCase()) {
          p2pService.updateOffer(off.id, {
            verificationBadge: badge,
            isMerchant: badge !== 'none'
          });
        }
      });
      refreshActiveP2POffers();
    } catch {}

    showToast({
      type: 'success',
      title: 'Badge Diperbarui',
      message: `Status verifikasi ${formatAddress(cleanAddr)} diubah menjadi ${badge === 'gold' ? 'Centang Emas 🌟' : badge === 'blue' ? 'Centang Biru 🔹' : 'Non-Verifikasi'}.`
    });
  };

  // Toggle active status for merchant
  const handleToggleMerchantActive = async (walletAddress: string) => {
    NativeBridge.hapticFeedback('selection');
    const cleanAddr = walletAddress.trim();
    const currentMerchants = featureFlags.p2pVerifiedMerchants || [];
    const updatedMerchants = currentMerchants.map(m => {
      if (m.walletAddress.toLowerCase() === cleanAddr.toLowerCase()) {
        return { ...m, isActive: !m.isActive };
      }
      return m;
    });

    const updated: SystemFeatureFlags = {
      ...featureFlags,
      p2pVerifiedMerchants: updatedMerchants
    };

    setFeatureFlags(updated);
    updateSettings({ systemFeatures: updated });

    try {
      localStorage.setItem('baserocky_system_features_v1', JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('system-features-updated', { detail: updated }));
    } catch {}

    try {
      await globalDeveloperSyncService.broadcastUpdate({ systemFeatures: updated });
    } catch {}
  };

  // Remove verified merchant record
  const handleRemoveMerchant = async (walletAddress: string) => {
    NativeBridge.hapticFeedback('light');
    const cleanAddr = walletAddress.trim();
    const currentMerchants = featureFlags.p2pVerifiedMerchants || [];
    const updatedMerchants = currentMerchants.filter(m => m.walletAddress.toLowerCase() !== cleanAddr.toLowerCase());

    const updated: SystemFeatureFlags = {
      ...featureFlags,
      p2pVerifiedMerchants: updatedMerchants
    };

    setFeatureFlags(updated);
    updateSettings({ systemFeatures: updated });

    try {
      localStorage.setItem('baserocky_system_features_v1', JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('system-features-updated', { detail: updated }));
    } catch {}

    try {
      await globalDeveloperSyncService.broadcastUpdate({ systemFeatures: updated });
    } catch {}

    // Broadcast deletion to server
    adminFetch(`/api/p2p/merchants/${encodeURIComponent(cleanAddr)}`, {
      method: 'DELETE'
    }).catch(() => {});

    // Reset badge on any active offers by this creator
    try {
      const allOffers = p2pService.getOffers();
      allOffers.forEach(off => {
        if (off.creatorAddress.toLowerCase() === cleanAddr.toLowerCase()) {
          p2pService.updateOffer(off.id, {
            verificationBadge: 'none',
            isMerchant: false
          });
        }
      });
      refreshActiveP2POffers();
    } catch {}

    showToast({
      type: 'info',
      title: 'Merchant Dihapus',
      message: `Status verifikasi merchant ${formatAddress(cleanAddr)} telah dihapus.`
    });
  };

  // Purge all simulated / dummy / mock merchants and offers
  const handlePurgeSimulationMerchants = async () => {
    if (isPurgingSimulation) return;
    setIsPurgingSimulation(true);
    NativeBridge.hapticFeedback('warning');

    try {
      // 1. Purge client side
      p2pService.purgeSimulationOffers();

      // 2. Purge server side
      try {
        await adminFetch('/api/p2p/offers/purge-simulation', { method: 'POST' });
      } catch (e) {
        console.warn('Server purge call failed, client purged:', e);
      }

      // 3. Remove simulated merchant entries from verified list if any
      const currentMerchants = featureFlags.p2pVerifiedMerchants || [];
      const cleanMerchants = currentMerchants.filter(m => {
        const name = (m.name || '').toLowerCase();
        const addr = (m.walletAddress || '').toLowerCase();
        return !(
          name.includes('rockyexpress') ||
          name.includes('garudacrypto') ||
          name.includes('sultan') ||
          name.includes('cashoutindo') ||
          name.includes('simulasi') ||
          name.includes('dummy')
        );
      });

      const updated: SystemFeatureFlags = {
        ...featureFlags,
        p2pVerifiedMerchants: cleanMerchants
      };
      setFeatureFlags(updated);
      updateSettings({ systemFeatures: updated });

      try {
        localStorage.setItem('baserocky_system_features_v1', JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent('system-features-updated', { detail: updated }));
      } catch {}

      try {
        await globalDeveloperSyncService.broadcastUpdate({ systemFeatures: updated });
      } catch {}

      refreshActiveP2POffers();

      NativeBridge.hapticFeedback('success');
      showToast({
        type: 'success',
        title: 'Merchant Simulasi Dibersihkan!',
        message: 'Semua iklan dan merchant simulasi telah dihapus permanen. Pasar kini hanya menampilkan merchant dan iklan riil.'
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Membersihkan',
        message: err?.message || 'Terjadi kesalahan saat membersihkan merchant simulasi.'
      });
    } finally {
      setIsPurgingSimulation(false);
    }
  };

  // --- Custom Token & Price Management State ---
  const [tokenFormNetwork, setTokenFormNetwork] = useState<NetworkId>('ethereum');
  const [tokenFormAddress, setTokenFormAddress] = useState<string>('');
  const [tokenFormSymbol, setTokenFormSymbol] = useState<string>('');
  const [tokenFormName, setTokenFormName] = useState<string>('');
  const [tokenFormDecimals, setTokenFormDecimals] = useState<number>(18);
  const [tokenFormLogoUrl, setTokenFormLogoUrl] = useState<string>('');
  const [tokenFormPriceUsd, setTokenFormPriceUsd] = useState<number>(0);
  const [tokenFormChange24h, setTokenFormChange24h] = useState<number>(0);
  const [tokenFormPriceLock, setTokenFormPriceLock] = useState<boolean>(true);
  const [tokenFormPriceMode, setTokenFormPriceMode] = useState<'locked' | 'stable' | 'organic' | 'pump' | 'high_volatility'>('locked');
  const [isScanningTokenContract, setIsScanningTokenContract] = useState<boolean>(false);
  const [tokenScanResult, setTokenScanResult] = useState<string | null>(null);
  const [tokenSearchFilter, setTokenSearchFilter] = useState<string>('');
  const [tokenFormAlsoListFutures, setTokenFormAlsoListFutures] = useState<boolean>(true);
  const [isLookingUpCustomToken, setIsLookingUpCustomToken] = useState<boolean>(false);
  const [customTokenLookupCandidates, setCustomTokenLookupCandidates] = useState<ExchangeTokenLookupCandidate[]>([]);
  const [tokenFormNetworkAutoMode, setTokenFormNetworkAutoMode] = useState<boolean>(true);
  const [isAutoDetectingTokenNet, setIsAutoDetectingTokenNet] = useState<boolean>(false);
  const tokenAutoLookupKeyRef = useRef<string>('');
  const [listingLookupQuery, setListingLookupQuery] = useState<string>('');
  const [isLookingUpListing, setIsLookingUpListing] = useState<boolean>(false);
  const [listingLookupCandidates, setListingLookupCandidates] = useState<ExchangeTokenLookupCandidate[]>([]);
  const [listingLookupMsg, setListingLookupMsg] = useState<string | null>(null);
  const [listingNetworkAutoMode, setListingNetworkAutoMode] = useState<boolean>(true);
  const [isAutoDetectingListingNet, setIsAutoDetectingListingNet] = useState<boolean>(false);
  const listingAutoLookupKeyRef = useRef<string>('');
  
  // Custom Tokens Panel State (ensures tokens always appear in Developer Control)
  const [panelCustomTokens, setPanelCustomTokens] = useState<Token[]>(() => {
    if (customTokens && customTokens.length > 0) return customTokens;
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('baserocky_custom_tokens_v2') || localStorage.getItem('baserocky_custom_tokens');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
    }
    return [];
  });

  const syncCustomTokensFromApi = async () => {
    try {
      const res = await fetch('/api/custom-tokens');
      const rawText = await res.text();
      const trimmed = rawText.trim();
      const data = trimmed && !trimmed.startsWith('<') ? JSON.parse(trimmed) : null;
      if (data?.success && Array.isArray(data.tokens) && data.tokens.length > 0) {
        setPanelCustomTokens(prev => {
          const tokenMap = new Map<string, Token>();
          const normKey = (t: { networkId?: string; address?: string; symbol?: string }) =>
            `${(t.networkId || 'base-mainnet').toLowerCase()}_${(t.address || t.symbol || '').toLowerCase()}`;
          (customTokens || []).forEach(t => tokenMap.set(normKey(t), t));
          prev.forEach(t => tokenMap.set(normKey(t), t));
          data.tokens.forEach((t: any) => {
            const key = normKey(t);
            const existing = tokenMap.get(key);
            tokenMap.set(key, {
              ...(existing || {}),
              address: t.address || existing?.address || '',
              symbol: t.symbol || existing?.symbol || '',
              name: t.name || existing?.name || t.symbol,
              decimals: Number(t.decimals ?? existing?.decimals ?? 18),
              balance: existing?.balance || '0.00',
              priceUsd: Number(t.priceUsd ?? existing?.priceUsd ?? 0),
              change24h: Number(t.change24h ?? existing?.change24h ?? 0),
              networkId: t.networkId || existing?.networkId || 'base-mainnet',
              isNative: false,
              logoUrl: t.logoUrl || existing?.logoUrl,
              metadata: t.metadata || existing?.metadata
            });
          });
          const merged = Array.from(tokenMap.values());
          try {
            const serialized = JSON.stringify(merged);
            localStorage.setItem('baserocky_custom_tokens_v2', serialized);
            localStorage.setItem('baserocky_custom_tokens', serialized);
          } catch {}
          return merged;
        });
      }
    } catch {}
  };

  useEffect(() => {
    if (customTokens && customTokens.length > 0) {
      setPanelCustomTokens(prev => {
        const tokenMap = new Map<string, Token>();
        prev.forEach(t => tokenMap.set(`${t.networkId}_${t.address.toLowerCase()}`, t));
        customTokens.forEach(t => tokenMap.set(`${t.networkId}_${t.address.toLowerCase()}`, t));
        return Array.from(tokenMap.values());
      });
    }
    syncCustomTokensFromApi();
  }, [customTokens, activeTab]);

  // Custom price editor state (atur harga semau developer)
  const [priceEditorModal, setPriceEditorModal] = useState<{ symbol: string; name?: string; currentPrice: number; change24h: number } | null>(null);
  const [priceEditorNewPrice, setPriceEditorNewPrice] = useState<string>('0');
  const [priceEditorNewChange, setPriceEditorNewChange] = useState<string>('0');
  const [priceOverridesMap, setPriceOverridesMap] = useState<Record<string, any>>(() => getCustomPriceOverrides());

  // Global manual price setter & significant pump/dump controller
  const [quickPriceSymbol, setQuickPriceSymbol] = useState<string>('');
  const [quickPriceUsd, setQuickPriceUsd] = useState<string>('0');
  const [quickPriceChange, setQuickPriceChange] = useState<string>('0');
  const [quickPercentDelta, setQuickPercentDelta] = useState<string>('25');

  // --- Presale Approval / Rejection Modal State ---
  const [rejectPresaleModal, setRejectPresaleModal] = useState<PresaleCampaign | null>(null);
  const [rejectPresaleReason, setRejectPresaleReason] = useState<string>('Smart contract atau parameter token tidak memenuhi syarat protokol');

  // --- Withdrawal Orders Management State ---
  const [withdrawalSearch, setWithdrawalSearch] = useState<string>('');
  const [withdrawalStatusFilter, setWithdrawalStatusFilter] = useState<'all' | 'pending' | 'processing' | 'completed' | 'failed'>('all');
  const [rejectWithdrawModal, setRejectWithdrawModal] = useState<WithdrawalOrderRecord | null>(null);
  const [rejectWithdrawReason, setRejectWithdrawReason] = useState<string>('Nomor rekening / nomor e-wallet tidak valid');
  const [approveWithdrawModal, setApproveWithdrawModal] = useState<WithdrawalOrderRecord | null>(null);
  const [approveWithdrawTxRef, setApproveWithdrawTxRef] = useState<string>('');

  // --- Futures Protocol Config state ---
  const [futuresFeePercent, setFuturesFeePercent] = useState<number>(futuresConfig?.tradingFeePercent ?? 0.08);
  const [futuresFeeRecipient, setFuturesFeeRecipient] = useState<string>(futuresConfig?.feeRecipientAddress || activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435');
  const [futuresMaxLeverage, setFuturesMaxLeverage] = useState<number>(futuresConfig?.maxLeverage ?? 100);
  const [futuresMinMarginUsd, setFuturesMinMarginUsd] = useState<number>(futuresConfig?.minMarginUsd ?? 1.0);
  const [futuresMaintenanceMargin, setFuturesMaintenanceMargin] = useState<number>(futuresConfig?.maintenanceMarginPercent ?? 0.5);
  const [futuresEnabled, setFuturesEnabled] = useState<boolean>(futuresConfig?.enabled ?? true);
  const [futuresSavedSuccess, setFuturesSavedSuccess] = useState<boolean>(false);

  // --- Bot Memecoin Dev Fee & Market Maker & Listing State (Developer Control) ---
  const [botDevFeeConfigState, setBotDevFeeConfigState] = useState<BotDevFeeConfig>(() => getBotDevFeeConfig());
  const [botDevFeePercent, setBotDevFeePercent] = useState<number>(() => getBotDevFeeConfig().feePercent);
  const [botDevFeeRecipient, setBotDevFeeRecipient] = useState<string>(() => getBotDevFeeConfig().feeRecipientAddress || activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435');
  const [botDevFeeSavedSuccess, setBotDevFeeSavedSuccess] = useState<boolean>(false);

  // Listing Pairs State
  const listingFileInputRef = useRef<HTMLInputElement>(null);
  const [listedPairs, setListedPairs] = useState<FuturesMarketPair[]>(() => getAllFuturesPairs(true));
  const [futuresMarketCfgState, setFuturesMarketCfgState] = useState(() => getFuturesMarketAdminConfig());
  const [liveMarketPrices, setLiveMarketPrices] = useState<Record<string, LivePriceData>>({});
  const [inlinePairPriceDrafts, setInlinePairPriceDrafts] = useState<Record<string, string>>({});
  const [inlinePairChangeDrafts, setInlinePairChangeDrafts] = useState<Record<string, string>>({});
  const [isSyncingFuturesGlobal, setIsSyncingFuturesGlobal] = useState<boolean>(false);
  const [isListingFormOpen, setIsListingFormOpen] = useState<boolean>(false);
  const [listingForm, setListingForm] = useState<CustomFuturesPairInput>({
    symbol: '',
    baseSymbol: '',
    name: '',
    initialPriceUsd: 0.005,
    networkId: 'solana',
    contractAddress: '',
    maxLeverage: 50,
    volume24hUsd: '$850K',
    openInterestUsd: 250000,
    fundingRate: 0.00015,
    logoUrl: '',
    isPriceLocked: true,
    priceMovementMode: 'locked',
    globalSource: 'auto',
    globalSymbol: '',
    creatorWalletAddress: '',
    creatorFeeSharePercent: 50
  });

  // State untuk edit wallet pemilik koin & persentase bagi hasil pada daftar koin aktif
  const [editingPairCreator, setEditingPairCreator] = useState<{
    symbol: string;
    creatorWalletAddress: string;
    creatorFeeSharePercent: number;
  } | null>(null);

  // Chart Bots State
  const [chartBotsList, setChartBotsList] = useState<ChartBotConfig[]>(() => getChartBots());
  const [isChartBotFormOpen, setIsChartBotFormOpen] = useState<boolean>(false);
  const [chartBotForm, setChartBotForm] = useState<{
    pairSymbol: string;
    symbol: string;
    name: string;
    networkId: string;
    mode: 'bullish_pump' | 'organic_mm' | 'high_volatility' | 'sideways_range';
    intensity: 'slow' | 'medium' | 'fast';
    volatilityPercent: number;
    volumePerTickUsd: number;
    targetPriceUsd?: number;
  }>({
    pairSymbol: 'BROCK/USDT',
    symbol: 'BROCK',
    name: 'BaseRocky Market Maker',
    networkId: 'base-mainnet',
    mode: 'organic_mm',
    intensity: 'medium',
    volatilityPercent: 2.0,
    volumePerTickUsd: 2500
  });

  useEffect(() => {
    const unsubPrices = subscribeToLivePrices((snap) => setLiveMarketPrices(snap));
    const handlePairs = () => {
      setListedPairs(getAllFuturesPairs(true));
      setFuturesMarketCfgState(getFuturesMarketAdminConfig());
      setPriceOverridesMap({ ...getCustomPriceOverrides() });
    };
    const handlePriceOverridesRefresh = () => {
      setPriceOverridesMap({ ...getCustomPriceOverrides() });
      setFuturesMarketCfgState(getFuturesMarketAdminConfig());
    };
    const handleBots = () => setChartBotsList(getChartBots());
    const handleFee = () => {
      const cfg = getBotDevFeeConfig();
      setBotDevFeeConfigState(cfg);
      setBotDevFeePercent(cfg.feePercent);
      setBotDevFeeRecipient(cfg.feeRecipientAddress);
    };

    window.addEventListener('futures-pairs-updated', handlePairs);
    window.addEventListener('futures-market-config-updated', handlePairs);
    window.addEventListener('price-lock-changed', handlePriceOverridesRefresh);
    window.addEventListener('developer-control-synced', handlePriceOverridesRefresh);
    window.addEventListener('chart-bots-updated', handleBots);
    window.addEventListener('bot-dev-fee-updated', handleFee);

    // Initial server sync
    syncFuturesPairsWithServer().then(() => setListedPairs(getAllFuturesPairs(true))).catch(() => {});
    p2pService.syncWithServer().then(() => refreshActiveP2POffers()).catch(() => {});

    return () => {
      unsubPrices();
      window.removeEventListener('futures-pairs-updated', handlePairs);
      window.removeEventListener('futures-market-config-updated', handlePairs);
      window.removeEventListener('price-lock-changed', handlePriceOverridesRefresh);
      window.removeEventListener('developer-control-synced', handlePriceOverridesRefresh);
      window.removeEventListener('chart-bots-updated', handleBots);
      window.removeEventListener('bot-dev-fee-updated', handleFee);
    };
  }, []);

  useEffect(() => {
    if (!isListingFormOpen) {
      setListingNetworkAutoMode(true);
      setIsAutoDetectingListingNet(false);
      listingAutoLookupKeyRef.current = '';
      return;
    }
    if (!listingNetworkAutoMode) return;

    const quickNet = inferQuickNetworkFromInput(listingForm.baseSymbol, listingForm.contractAddress);
    if (quickNet && quickNet !== listingForm.networkId) {
      setListingForm((prev) => ({ ...prev, networkId: quickNet }));
    }

    const contractClean = String(listingForm.contractAddress || '').trim();
    const symClean = String(listingForm.baseSymbol || '').trim().toUpperCase().replace('/USDT', '').replace(/[^A-Z0-9._-]/g, '');
    const looksLikeContract =
      (contractClean.startsWith('0x') && contractClean.length >= 24) ||
      (!contractClean.includes(' ') && contractClean.length >= 28);
    const autoQuery = looksLikeContract ? contractClean : (symClean.length >= 2 && symClean.length <= 12 ? symClean : '');
    if (!autoQuery || listingAutoLookupKeyRef.current === autoQuery) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      listingAutoLookupKeyRef.current = autoQuery;
      setIsAutoDetectingListingNet(true);
      try {
        const res = await lookupExchangeToken(autoQuery, undefined);
        if (cancelled) return;
        if (res.success && res.bestMatch) {
          const best = res.bestMatch;
          const detectedNet =
            normalizeListingNetworkId(best.networkId) ||
            inferQuickNetworkFromInput(best.symbol, best.contractAddress) ||
            '';
          const resolvedContract = String(best.contractAddress || (looksLikeContract ? contractClean : '')).trim();
          if (resolvedContract.length >= 24) {
            listingAutoLookupKeyRef.current = resolvedContract;
          } else if (best.symbol) {
            listingAutoLookupKeyRef.current = best.symbol.toUpperCase();
          }
          setListingLookupCandidates(res.candidates);
          setListingForm((prev) => ({
            ...prev,
            symbol: prev.symbol.trim() ? prev.symbol : best.pairSymbol,
            baseSymbol: prev.baseSymbol.trim() || best.symbol,
            name: prev.name.trim() ? prev.name : best.name,
            initialPriceUsd: best.priceUsd,
            networkId: detectedNet || prev.networkId,
            contractAddress: prev.contractAddress?.trim() || resolvedContract,
            maxLeverage: best.maxLeverage || prev.maxLeverage,
            volume24hUsd: best.volume24hUsd || prev.volume24hUsd,
            logoUrl: prev.logoUrl?.startsWith('data:') ? prev.logoUrl : (best.logoUrl || prev.logoUrl),
            globalSource: best.globalSource,
            globalSymbol: best.globalSymbol || best.symbol
          }));
          setListingLookupMsg(
            `✓ Auto-deteksi ${getListingNetworkLabel(detectedNet || best.networkId)} · ${best.symbol} ($${best.priceUsd})`
          );
        }
      } catch {
        // Silent background fallback
      } finally {
        if (!cancelled) setIsAutoDetectingListingNet(false);
      }
    }, 550);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isListingFormOpen, listingNetworkAutoMode, listingForm.baseSymbol, listingForm.contractAddress]);

  useEffect(() => {
    if (!tokenFormNetworkAutoMode) return;
    const quickNet = inferQuickNetworkFromInput(tokenFormSymbol, tokenFormAddress);
    if (quickNet && quickNet !== tokenFormNetwork) {
      setTokenFormNetwork(quickNet as NetworkId);
    }

    const contractClean = tokenFormAddress.trim();
    const symClean = tokenFormSymbol.trim().toUpperCase().replace('/USDT', '').replace(/[^A-Z0-9._-]/g, '');
    const looksLikeContract =
      (contractClean.startsWith('0x') && contractClean.length >= 24) ||
      (!contractClean.includes(' ') && contractClean.length >= 28 && !contractClean.startsWith('exchange:') && !contractClean.startsWith('custom:'));
    const autoQuery = looksLikeContract ? contractClean : (symClean.length >= 2 && symClean.length <= 12 ? symClean : '');
    if (!autoQuery || tokenAutoLookupKeyRef.current === autoQuery) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      tokenAutoLookupKeyRef.current = autoQuery;
      setIsAutoDetectingTokenNet(true);
      try {
        const res = await lookupExchangeToken(autoQuery, undefined);
        if (cancelled) return;
        if (res.success && res.bestMatch) {
          const best = res.bestMatch;
          const detectedNet =
            normalizeListingNetworkId(best.networkId) ||
            inferQuickNetworkFromInput(best.symbol, best.contractAddress) ||
            '';
          const resolvedContract = String(best.contractAddress || (looksLikeContract ? contractClean : '')).trim();
          if (resolvedContract.length >= 24) {
            tokenAutoLookupKeyRef.current = resolvedContract;
          } else if (best.symbol) {
            tokenAutoLookupKeyRef.current = best.symbol.toUpperCase();
          }
          setCustomTokenLookupCandidates(res.candidates);
          if (!tokenFormSymbol.trim()) setTokenFormSymbol(best.symbol);
          if (!tokenFormName.trim()) setTokenFormName(best.name.replace(/\s+Perpetual$/i, '').trim() || best.symbol);
          setTokenFormPriceUsd(best.priceUsd);
          setTokenFormChange24h(Number(best.change24h || 0));
          setTokenFormDecimals(best.decimals || 18);
          if (detectedNet) setTokenFormNetwork(detectedNet as NetworkId);
          if (!tokenFormAddress.trim() && resolvedContract) setTokenFormAddress(resolvedContract);
          if (best.logoUrl && !tokenFormLogoUrl.startsWith('data:')) setTokenFormLogoUrl(best.logoUrl);
          setTokenScanResult(
            `✓ Auto-deteksi ${getListingNetworkLabel(detectedNet || best.networkId)}: ${best.name} (${best.symbol}) · Harga $${best.priceUsd}`
          );
        }
      } catch {
        // Silent background fallback
      } finally {
        if (!cancelled) setIsAutoDetectingTokenNet(false);
      }
    }, 550);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [tokenFormNetworkAutoMode, tokenFormSymbol, tokenFormAddress]);

  const handleSaveBotDevFee = () => {
    NativeBridge.hapticFeedback('success');
    const updated: BotDevFeeConfig = {
      ...botDevFeeConfigState,
      feePercent: Math.max(0, Math.min(50, botDevFeePercent)),
      feeRecipientAddress: botDevFeeRecipient.trim() || activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435'
    };
    saveBotDevFeeConfig(updated);
    setBotDevFeeConfigState(updated);
    setBotDevFeeSavedSuccess(true);
    showToast?.(`Fee developer bot memecoin berhasil diset ke ${updated.feePercent}%!`, 'success');
    setTimeout(() => setBotDevFeeSavedSuccess(false), 3000);
  };

  const POPULAR_COIN_LOGOS = [
    { symbol: 'PEPE', name: 'Pepe', logoUrl: 'https://assets.coingecko.com/coins/images/29850/standard/pepe-token.png' },
    { symbol: 'BONK', name: 'Bonk', logoUrl: 'https://assets.coingecko.com/coins/images/28600/standard/bonk.jpg' },
    { symbol: 'WIF', name: 'dogwifhat', logoUrl: 'https://assets.coingecko.com/coins/images/33566/standard/dogwifhat.jpg' },
    { symbol: 'FLOKI', name: 'Floki', logoUrl: 'https://assets.coingecko.com/coins/images/16746/standard/PNG_image.png' },
    { symbol: 'BRETT', name: 'Brett', logoUrl: 'https://assets.coingecko.com/coins/images/35480/standard/brett.png' },
    { symbol: 'DOGE', name: 'Dogecoin', logoUrl: 'https://assets.coingecko.com/coins/images/5/standard/dogecoin.png' },
    { symbol: 'SHIB', name: 'Shiba Inu', logoUrl: 'https://assets.coingecko.com/coins/images/11939/standard/shiba.png' },
  ];

  const applyListingLookupCandidate = (cand: ExchangeTokenLookupCandidate) => {
    const resolvedNet =
      normalizeListingNetworkId(cand.networkId) ||
      inferQuickNetworkFromInput(cand.symbol, cand.contractAddress) ||
      'ethereum';
    const resolvedContract = String(cand.contractAddress || '').trim();
    listingAutoLookupKeyRef.current = resolvedContract.length >= 24
      ? resolvedContract
      : String(cand.symbol || '').trim().toUpperCase();
    setListingForm(prev => ({
      ...prev,
      symbol: cand.pairSymbol,
      baseSymbol: cand.symbol,
      name: cand.name,
      initialPriceUsd: cand.priceUsd,
      networkId: resolvedNet,
      contractAddress: resolvedContract,
      maxLeverage: cand.maxLeverage || prev.maxLeverage,
      volume24hUsd: cand.volume24hUsd || '$1.5M',
      logoUrl: prev.logoUrl?.startsWith('data:') ? prev.logoUrl : (cand.logoUrl || prev.logoUrl),
      globalSource: cand.globalSource,
      globalSymbol: cand.globalSymbol || cand.symbol
    }));
    setListingLookupMsg(`✓ Terisi dari ${cand.sourceLabel} (${getListingNetworkLabel(resolvedNet)}): ${cand.symbol} ($${cand.priceUsd}) · Tetap Kontrol Admin`);
  };

  const handleLookupListingExchange = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? (listingLookupQuery.trim() || String(listingForm.contractAddress || '').trim() || listingForm.baseSymbol)).trim();
    if (!q) {
      showToast?.('Masukkan simbol atau contract token (misal: UNI, AAVE, LINK).', 'error');
      return;
    }
    setIsLookingUpListing(true);
    setListingLookupMsg(null);
    try {
      const res = await lookupExchangeToken(q, listingNetworkAutoMode ? undefined : listingForm.networkId);
      if (res.success && res.bestMatch) {
        setListingLookupCandidates(res.candidates);
        applyListingLookupCandidate(res.bestMatch);
        NativeBridge.hapticFeedback('success');
        showToast?.(`Data ${res.bestMatch.symbol} (${getListingNetworkLabel(res.bestMatch.networkId)}) berhasil dibaca otomatis dari bursa!`, 'success');
      } else {
        setListingLookupCandidates([]);
        setListingLookupMsg(`✗ ${res.error || 'Token tidak ditemukan di bursa global.'}`);
      }
    } catch {
      setListingLookupMsg('✗ Gagal menghubungi endpoint pencarian bursa.');
    } finally {
      setIsLookingUpListing(false);
    }
  };

  const handleListingLogoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 256, 256, 0.8);
      setListingForm(prev => ({ ...prev, logoUrl: compressed }));
      NativeBridge.hapticFeedback('success');
      showToast?.('Logo koin berhasil dioptimasi & diunggah!', 'success');
    } catch {
      showToast?.('Gagal memproses file gambar logo koin', 'error');
    }
  };

  const handleAddPairSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listingForm.baseSymbol.trim()) {
      showToast?.('Symbol koin wajib diisi!', 'error');
      return;
    }
    const cleanBase = listingForm.baseSymbol.toUpperCase().trim().replace('/USDT', '');
    const cleanSymbol = listingForm.symbol.trim() ? listingForm.symbol.toUpperCase().trim() : `${cleanBase}/USDT`;
    const cleanLogoUrl = listingForm.logoUrl?.trim();
    const cleanContract = listingForm.contractAddress?.trim();
    const cleanCreatorWallet = listingForm.creatorWalletAddress?.trim();

    const pairPayload: CustomFuturesPairInput = {
      ...listingForm,
      symbol: cleanSymbol,
      baseSymbol: cleanBase,
      networkId: normalizeListingNetworkId(listingForm.networkId) || 'solana',
      name: listingForm.name.trim() || `${cleanBase} Perpetual`,
    };
    if (cleanLogoUrl) {
      pairPayload.logoUrl = cleanLogoUrl;
    } else {
      delete pairPayload.logoUrl;
    }
    if (cleanContract) {
      pairPayload.contractAddress = cleanContract;
    } else {
      delete pairPayload.contractAddress;
    }
    if (cleanCreatorWallet) {
      pairPayload.creatorWalletAddress = cleanCreatorWallet;
    } else {
      delete pairPayload.creatorWalletAddress;
    }

    const prevCustomPairs = getCustomFuturesPairs();
    const prevDeleted = getDeletedFuturesPairSymbols();
    const prevMarketCfg = futuresMarketCfgState;
    const added = addCustomFuturesPair(pairPayload, { skipFirestoreBroadcast: true, skipServerPost: true });

    // Persist Live Global vs Manual override alongside custom pair in ONE unified save
    const initialMode: 'live' | 'locked' = pairPayload.isPriceLocked ? 'locked' : 'live';
    const nextMarketCfg = buildUpdatedFuturesPairModeConfig(
      cleanBase,
      initialMode,
      initialMode === 'locked' ? { priceUsd: pairPayload.initialPriceUsd, change24h: 0 } : undefined,
      {
        globalSource: pairPayload.globalSource || 'auto',
        ...(pairPayload.globalSymbol?.trim() ? { globalSymbol: pairPayload.globalSymbol.trim().toUpperCase() } : {})
      }
    );
    setFuturesMarketCfgState(nextMarketCfg);
    let persisted = await atomicSaveMarketPriceControl({
      futuresMarketConfig: nextMarketCfg,
      customFuturesPairs: getCustomFuturesPairs(),
      priceOverrides: getCustomPriceOverrides()
    });
    let persistErrorMsg = getLastAtomicSaveError() || '';
    if (!persisted) {
      try {
        await (atomicController
          ? atomicController.addFuturesPairAtomic(added)
          : atomicAddCustomFuturesPair(added));
        persisted = true;
      } catch (err: any) {
        persistErrorMsg = err?.message || getLastAtomicSaveError() || persistErrorMsg;
      }
    }

    if (!persisted) {
      saveDeletedFuturesPairSymbols(prevDeleted);
      saveCustomFuturesPairs(prevCustomPairs, { skipFirestoreBroadcast: true, skipServerPost: true });
      setFuturesMarketCfgState(prevMarketCfg);
      setListedPairs(getAllFuturesPairs(true));
      showToast?.(
        persistErrorMsg || 'Gagal menyimpan koin baru ke server/cloud. Pastikan sesi Admin aktif.',
        'error'
      );
      return;
    }

    setPriceOverridesMap({ ...getCustomPriceOverrides() });
    setListedPairs(getAllFuturesPairs(true));
    setIsListingFormOpen(false);
    setListingLookupQuery('');
    setListingLookupCandidates([]);
    setListingLookupMsg(null);
    setListingNetworkAutoMode(true);
    listingAutoLookupKeyRef.current = '';
    setListingForm({
      symbol: '',
      baseSymbol: '',
      name: '',
      initialPriceUsd: 0.005,
      networkId: 'solana',
      contractAddress: '',
      maxLeverage: 50,
      volume24hUsd: '$850K',
      openInterestUsd: 250000,
      fundingRate: 0.00015,
      logoUrl: '',
      isPriceLocked: true,
      priceMovementMode: 'locked',
      globalSource: 'auto',
      globalSymbol: '',
      creatorWalletAddress: '',
      creatorFeeSharePercent: 50
    });
    confetti({ particleCount: 35, spread: 60, origin: { y: 0.6 } });
    const syncedGlobally = getLastAtomicCloudSynced();
    if (!syncedGlobally) {
      showToast?.(
        `${added.symbol} tersimpan di server lokal saja (BELUM Global). Klik 'Hubungkan Google Admin' di bagian atas agar sinkron ke semua HP!`,
        'info'
      );
    } else {
      showToast?.(
        initialMode === 'live'
          ? `Sukses me-listing ${added.symbol} secara GLOBAL (Live Global aktif)!`
          : `Sukses me-listing ${added.symbol} secara GLOBAL (Harga Manual terkunci)!`,
        'success'
      );
    }
  };

  const handleInlineFuturesPairMode = async (pair: FuturesMarketPair, mode: 'live' | 'locked') => {
    NativeBridge.hapticFeedback('medium');
    const base = pair.baseSymbol.toUpperCase();
    const liveInfo = liveMarketPrices[base];
    const curPrice = liveInfo?.priceUsd ?? priceOverridesMap[base]?.priceUsd ?? pair.initialPriceUsd ?? DEFAULT_PRICES[base]?.priceUsd ?? 0.01;
    const curChange = liveInfo?.change24h ?? priceOverridesMap[base]?.change24h ?? 0;

    const draftP = parseLocaleNumber(inlinePairPriceDrafts[base]);
    const draftC = parseLocaleNumber(inlinePairChangeDrafts[base]);
    const lockedPrice = Number.isFinite(draftP) && draftP >= 0 ? draftP : curPrice;
    const lockedChange = Number.isFinite(draftC) ? draftC : curChange;

    const nextCfg = buildUpdatedFuturesPairModeConfig(
      base,
      mode,
      mode === 'locked'
        ? {
            priceUsd: lockedPrice,
            change24h: lockedChange
          }
        : undefined
    );
    setFuturesMarketCfgState(nextCfg);
    if (mode === 'live') {
      setInlinePairPriceDrafts(prev => { const c = { ...prev }; delete c[base]; return c; });
      setInlinePairChangeDrafts(prev => { const c = { ...prev }; delete c[base]; return c; });
    }
    const updatedPo = getCustomPriceOverrides();
    const hasCustomPair = getCustomFuturesPairs().some(
      cp => (cp.baseSymbol || '').toUpperCase() === base || (cp.symbol || '').toUpperCase() === `${base}/USDT`
    );
    if (hasCustomPair) {
      updateCustomFuturesPair(
        pair.symbol,
        {
          isPriceLocked: mode === 'locked',
          priceMovementMode: mode === 'locked' ? 'locked' : 'organic',
          ...(mode === 'locked' ? { initialPriceUsd: lockedPrice } : {})
        },
        { skipFirestoreBroadcast: true }
      );
    }
    const saved = await atomicSaveMarketPriceControl({
      priceOverrides: updatedPo,
      futuresMarketConfig: nextCfg,
      ...(hasCustomPair ? { customFuturesPairs: getCustomFuturesPairs() } : {})
    });
    if (mode === 'live') {
      await syncFuturesGlobalMarketNow();
    }
    setPriceOverridesMap({ ...getCustomPriceOverrides() });
    setListedPairs(getAllFuturesPairs(true));
    if (!saved) {
      showToast?.('Perubahan disimpan lokal, namun gagal menyinkronkan ke server.', 'error');
      return;
    }
    showToast?.(
      mode === 'live'
        ? `${pair.symbol} mengikuti Harga Global (${getFuturesGlobalFeedLabel(pair, nextCfg)}).`
        : `${pair.symbol} dikunci ke Mode Manual Admin.`,
      'success'
    );
  };

  const handleInlineApplyPairPrice = async (pair: FuturesMarketPair) => {
    NativeBridge.hapticFeedback('light');
    const base = pair.baseSymbol.toUpperCase();
    const liveInfo = liveMarketPrices[base];
    const curPrice = liveInfo?.priceUsd ?? priceOverridesMap[base]?.priceUsd ?? pair.initialPriceUsd ?? DEFAULT_PRICES[base]?.priceUsd ?? 0.01;
    const curChange = liveInfo?.change24h ?? priceOverridesMap[base]?.change24h ?? 0;

    const draftP = parseLocaleNumber(inlinePairPriceDrafts[base]);
    const draftC = parseLocaleNumber(inlinePairChangeDrafts[base]);

    const targetPrice = Number.isFinite(draftP) && draftP >= 0 ? draftP : curPrice;
    const targetChange = Number.isFinite(draftC) ? draftC : curChange;

    const nextCfg = buildUpdatedFuturesPairModeConfig(base, 'locked', {
      priceUsd: targetPrice,
      change24h: targetChange
    });
    setFuturesMarketCfgState(nextCfg);
    const updatedPo = getCustomPriceOverrides();
    const hasCustomPair = getCustomFuturesPairs().some(
      cp => (cp.baseSymbol || '').toUpperCase() === base || (cp.symbol || '').toUpperCase() === `${base}/USDT`
    );
    if (hasCustomPair) {
      updateCustomFuturesPair(
        pair.symbol,
        {
          isPriceLocked: true,
          priceMovementMode: 'locked',
          initialPriceUsd: targetPrice
        },
        { skipFirestoreBroadcast: true }
      );
    }
    const saved = await atomicSaveMarketPriceControl({
      priceOverrides: updatedPo,
      futuresMarketConfig: nextCfg,
      ...(hasCustomPair ? { customFuturesPairs: getCustomFuturesPairs() } : {})
    });
    setPriceOverridesMap({ ...getCustomPriceOverrides() });
    setListedPairs(getAllFuturesPairs(true));
    if (!saved) {
      showToast?.(`Harga ${pair.symbol} gagal disimpan ke server. Periksa koneksi server.`, 'error');
      return;
    }
    showToast?.(`Harga manual ${pair.symbol} diset & tersimpan ke $${targetPrice} (${targetChange >= 0 ? '+' : ''}${targetChange.toFixed(2)}%).`, 'success');
  };

  const handleInlineQuickAdjustPair = async (pair: FuturesMarketPair, deltaPct: number) => {
    NativeBridge.hapticFeedback('light');
    const base = pair.baseSymbol.toUpperCase();
    const liveInfo = liveMarketPrices[base];
    const curPrice = liveInfo?.priceUsd || priceOverridesMap[base]?.priceUsd || pair.initialPriceUsd || DEFAULT_PRICES[base]?.priceUsd || 0.01;
    const curChange = liveInfo?.change24h ?? priceOverridesMap[base]?.change24h ?? 0;
    const rawNext = Math.max(0.00000001, curPrice * (1 + deltaPct / 100));
    const nextPrice = rawNext < 0.0001
      ? Number(rawNext.toPrecision(8))
      : Number(rawNext.toFixed(rawNext < 0.01 ? 6 : rawNext < 1 ? 4 : 2));
    const nextChange = Number((curChange + deltaPct).toFixed(2));

    setInlinePairPriceDrafts(prev => ({ ...prev, [base]: String(nextPrice) }));
    setInlinePairChangeDrafts(prev => ({ ...prev, [base]: String(nextChange) }));

    const nextCfg = buildUpdatedFuturesPairModeConfig(base, 'locked', {
      priceUsd: nextPrice,
      change24h: nextChange
    });
    setFuturesMarketCfgState(nextCfg);
    const updatedPo = getCustomPriceOverrides();
    const hasCustomPair = getCustomFuturesPairs().some(
      cp => (cp.baseSymbol || '').toUpperCase() === base || (cp.symbol || '').toUpperCase() === `${base}/USDT`
    );
    if (hasCustomPair) {
      updateCustomFuturesPair(
        pair.symbol,
        {
          isPriceLocked: true,
          priceMovementMode: 'locked',
          initialPriceUsd: nextPrice
        },
        { skipFirestoreBroadcast: true }
      );
    }
    const saved = await atomicSaveMarketPriceControl({
      priceOverrides: updatedPo,
      futuresMarketConfig: nextCfg,
      ...(hasCustomPair ? { customFuturesPairs: getCustomFuturesPairs() } : {})
    });
    setPriceOverridesMap({ ...getCustomPriceOverrides() });
    setListedPairs(getAllFuturesPairs(true));
    if (!saved) {
      showToast?.(`Penyesuaian harga ${pair.symbol} gagal tersimpan ke server.`, 'error');
    }
  };

  const handleSavePairCreator = async (symbol: string, newWallet: string, newPercent: number) => {
    NativeBridge.hapticFeedback('success');
    const updated = updateCustomFuturesPairCreator(symbol, newWallet, newPercent, {
      skipFirestoreBroadcast: true,
      skipServerPost: true
    });
    if (updated) {
      try {
        await (atomicController
          ? atomicController.addFuturesPairAtomic(updated)
          : atomicAddCustomFuturesPair(updated));
      } catch (err) {
        console.warn('[AdminPanel] Atomic update pair creator fallback:', err);
        await broadcastDeveloperControlGlobally({ customFuturesPairs: getCustomFuturesPairs() }).catch(() => {});
      }
      setListedPairs(getAllFuturesPairs(true));
      setEditingPairCreator(null);
      showToast?.(`Wallet pemilik & bagi hasil fee untuk ${symbol} berhasil disimpan!`, 'success');
    }
  };

  const handleDeletePair = async (pairSymbol: string) => {
    NativeBridge.hapticFeedback('warning');
    const prevCustomPairs = getCustomFuturesPairs();
    const prevDeleted = getDeletedFuturesPairSymbols();
    removeCustomFuturesPair(pairSymbol, { skipFirestoreBroadcast: true, skipServerPost: true });
    try {
      await (atomicController
        ? atomicController.deleteFuturesPairAtomic(pairSymbol)
        : atomicDeleteCustomFuturesPair(pairSymbol));
      const updated = getAllFuturesPairs(true);
      setListedPairs(updated);
      const syncedGlobally = getLastAtomicCloudSynced();
      showToast?.(
        syncedGlobally
          ? `Koin ${pairSymbol} berhasil dihapus permanen secara GLOBAL dari listing market future.`
          : `Koin ${pairSymbol} dihapus di server lokal saja (BELUM Global). Klik 'Hubungkan Google Admin' di bagian atas agar terhapus permanen di semua HP!`,
        syncedGlobally ? 'success' : 'info'
      );
    } catch (err: any) {
      saveDeletedFuturesPairSymbols(prevDeleted);
      saveCustomFuturesPairs(prevCustomPairs, { skipFirestoreBroadcast: true, skipServerPost: true });
      setListedPairs(getAllFuturesPairs(true));
      showToast?.(
        err?.message || getLastAtomicSaveError() || `Gagal menghapus ${pairSymbol} secara permanen di server.`,
        'error'
      );
    }
  };

  const handleToggleChartBot = (botId: string) => {
    const nextState = toggleChartBot(botId);
    setChartBotsList(getChartBots());
    showToast?.(`Bot Chart ${nextState ? 'Dinyalakan (Active)' : 'Dihentikan (Paused)'}`, 'info');
  };

  const handleDeleteChartBot = (botId: string) => {
    deleteChartBot(botId);
    setChartBotsList(getChartBots());
    showToast?.('Bot Chart berhasil dihapus.', 'info');
  };

  const handleAddChartBotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSymbol = chartBotForm.symbol.toUpperCase().trim();
    const newBot: ChartBotConfig = {
      id: `chart-bot-${Date.now()}`,
      name: chartBotForm.name.trim() || `${cleanSymbol} MM Engine`,
      symbol: cleanSymbol,
      pairSymbol: chartBotForm.pairSymbol.trim() || `${cleanSymbol}/USDT`,
      networkId: chartBotForm.networkId,
      mode: chartBotForm.mode,
      intensity: chartBotForm.intensity,
      volatilityPercent: chartBotForm.volatilityPercent,
      volumePerTickUsd: chartBotForm.volumePerTickUsd,
      isRunning: true,
      totalTicks: 0,
      totalVolumeSimulatedUsd: 0,
      startedAt: Date.now()
    };
    saveChartBot(newBot);
    setChartBotsList(getChartBots());
    setIsChartBotFormOpen(false);
    showToast?.(`Bot Chart ${newBot.name} berhasil dibuat & diaktifkan!`, 'success');
  };

  // --- Presale Campaign Management State ---
  const [isEditingCampaign, setIsEditingCampaign] = useState<boolean>(false);
  const [isSavingCampaign, setIsSavingCampaign] = useState<boolean>(false);
  const [isUploadingBanner, setIsUploadingBanner] = useState<boolean>(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState<boolean>(false);
  const [campaignFormErrors, setCampaignFormErrors] = useState<{ [key: string]: string }>({});
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);
  const [campaignPriceInputs, setCampaignPriceInputs] = useState({
    presalePrice: '0.00005',
    listingPrice: '0.00015',
    hardCap: '100',
    totalRaised: '0'
  });
  const [campaignForm, setCampaignForm] = useState<PresaleCampaign>({
    id: `campaign_${Date.now()}`,
    tokenName: '',
    tokenSymbol: '',
    tokenContractAddress: '',
    presaleContractAddress: '',
    treasuryRecipientAddress: activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
    networkId: 'base-mainnet',
    tokenDecimals: 18,
    totalSupply: '1,000,000,000',
    presalePriceUsd: 0.00005,
    listingPriceUsd: 0.00015,
    hardCapEth: 100,
    softCapEth: 20,
    totalRaisedEth: 0,
    startTime: Date.now(),
    endTime: Date.now() + 7 * 86400000,
    status: 'active',
    description: 'Ecosystem token presale with automated liquidity lock.',
    minBuyEth: 0.01,
    maxBuyEth: 10,
    isVerifiedOnChain: false
  });

  const [isInspectingContract, setIsInspectingContract] = useState<boolean>(false);
  const [setAsActiveBanner, setSetAsActiveBanner] = useState<boolean>(true);
  const [contractInspectionResult, setContractInspectionResult] = useState<{
    name: string;
    symbol: string;
    decimals: number;
    totalSupply: string;
    isValid: boolean;
    error?: string;
  } | null>(null);

  // --- Deposit Orders Filter & Search State ---
  const [depositSearch, setDepositSearch] = useState<string>('');
  const [depositStatusFilter, setDepositStatusFilter] = useState<'all' | 'pending' | 'completed' | 'rejected'>('all');
  const [rejectReasonModal, setRejectReasonModal] = useState<string | null>(null);
  const [rejectReasonText, setRejectReasonText] = useState<string>('Bukti transfer / QRIS tidak valid');
  const [customApproveModal, setCustomApproveModal] = useState<BuyOrderRecord | null>(null);
  const [customApproveAmount, setCustomApproveAmount] = useState<string>('');

  // --- Airdrop Developer Control State (Atur Airdrop Sesuka Hati) ---
  const [airdropTargetCampaignId, setAirdropTargetCampaignId] = useState<string>(activeCampaignId || activeCampaign?.id || '');
  const activeAirdropCampaign = (presaleCampaigns || []).find(c => c.id === airdropTargetCampaignId) || activeCampaign || presaleCampaigns?.[0];

  const [airdropEnabled, setAirdropEnabled] = useState<boolean>(true);
  const [airdropAmountInput, setAirdropAmountInput] = useState<string>('5000');
  const [airdropFeeInput, setAirdropFeeInput] = useState<string>('0.0002');
  const [airdropUnlimitedClaims, setAirdropUnlimitedClaims] = useState<boolean>(false);
  const [airdropMaxClaimsInput, setAirdropMaxClaimsInput] = useState<string>('');
  const [airdropTitleIdInput, setAirdropTitleIdInput] = useState<string>('');
  const [airdropTitleEnInput, setAirdropTitleEnInput] = useState<string>('');
  const [airdropDescIdInput, setAirdropDescIdInput] = useState<string>('');
  const [airdropDescEnInput, setAirdropDescEnInput] = useState<string>('');
  const [airdropTreasuryInput, setAirdropTreasuryInput] = useState<string>(activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435');
  const [isSavingAirdrop, setIsSavingAirdrop] = useState<boolean>(false);

  // Quick testing state
  const [airdropInjectTokenSymbol, setAirdropInjectTokenSymbol] = useState<string>('BROCK');
  const [injectAmountInput, setInjectAmountInput] = useState<string>('5000');
  const [injectTargetAddress, setInjectTargetAddress] = useState<string>(activeAccount?.address || '');
  const [isInjectingReward, setIsInjectingReward] = useState<boolean>(false);
  const [isTestingClaim, setIsTestingClaim] = useState<boolean>(false);

  // Sync state whenever activeAirdropCampaign changes
  useEffect(() => {
    if (activeAirdropCampaign) {
      setAirdropEnabled(activeAirdropCampaign.airdropEnabled !== false);
      setAirdropAmountInput(String(activeAirdropCampaign.airdropAmount !== undefined ? activeAirdropCampaign.airdropAmount : 5000));
      setAirdropFeeInput(String(activeAirdropCampaign.airdropFeeEth !== undefined ? activeAirdropCampaign.airdropFeeEth : 0.0002));
      setAirdropUnlimitedClaims(Boolean(activeAirdropCampaign.airdropUnlimitedClaims));
      setAirdropMaxClaimsInput(activeAirdropCampaign.airdropMaxClaims ? String(activeAirdropCampaign.airdropMaxClaims) : '');
      setAirdropTitleIdInput(activeAirdropCampaign.airdropTitleId || '');
      setAirdropTitleEnInput(activeAirdropCampaign.airdropTitleEn || '');
      setAirdropDescIdInput(activeAirdropCampaign.airdropDescId || '');
      setAirdropDescEnInput(activeAirdropCampaign.airdropDescEn || '');
      setAirdropTreasuryInput(activeAirdropCampaign.treasuryRecipientAddress || activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435');
      setInjectTokenSymbol(activeAirdropCampaign.tokenSymbol || 'BROCK');
    }
  }, [airdropTargetCampaignId, activeAirdropCampaign?.id]);

  const handleSaveAirdropSettings = async () => {
    if (!activeAirdropCampaign) {
      showToast({
        type: 'error',
        title: 'Koin Tidak Ditemukan',
        message: 'Pilih koin/kampanye airdrop terlebih dahulu.'
      });
      return;
    }
    setIsSavingAirdrop(true);
    NativeBridge.hapticFeedback('medium');
    try {
      const parsedAmount = Math.max(1, parseFloat(airdropAmountInput) || 5000);
      const parsedFee = Math.max(0, parseFloat(airdropFeeInput) || 0);
      const parsedMaxClaims = airdropMaxClaimsInput ? parseInt(airdropMaxClaimsInput, 10) : undefined;

      const updatedCampaign: PresaleCampaign = {
        ...activeAirdropCampaign,
        airdropEnabled,
        airdropAmount: parsedAmount,
        airdropFeeEth: parsedFee,
        airdropUnlimitedClaims,
        airdropMaxClaims: parsedMaxClaims,
        airdropTitleId: airdropTitleIdInput.trim() || undefined,
        airdropTitleEn: airdropTitleEnInput.trim() || undefined,
        airdropDescId: airdropDescIdInput.trim() || undefined,
        airdropDescEn: airdropDescEnInput.trim() || undefined,
        treasuryRecipientAddress: airdropTreasuryInput.trim() || activeAirdropCampaign.treasuryRecipientAddress
      };

      if (atomicController) {
        await atomicController.savePresaleCampaignAtomic(updatedCampaign, true).catch(() => {});
      } else {
        await atomicSavePresaleCampaign(updatedCampaign, true).catch(() => {});
      }
      await savePresaleCampaign(updatedCampaign, true);
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      showToast({
        type: 'success',
        title: 'Pengaturan Airdrop Berhasil Disimpan! 🎉',
        message: `Airdrop $${updatedCampaign.tokenSymbol} diset: ${parsedAmount.toLocaleString()} token, Gas: ${parsedFee} ETH, Mode: ${airdropEnabled ? 'Aktif' : 'Nonaktif'}, Klaim Berulang: ${airdropUnlimitedClaims ? 'Aktif' : 'Nonaktif'}.`
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Menyimpan Airdrop',
        message: err?.message || 'Gagal menyimpan perubahan ke server.'
      });
    } finally {
      setIsSavingAirdrop(false);
    }
  };

  const handleResetCurrentWalletClaim = () => {
    if (!activeAirdropCampaign || !activeAccount?.address) return;
    NativeBridge.hapticFeedback('success');
    resetAirdropClaimForAddress?.(activeAirdropCampaign.id, activeAccount.address);
    showToast({
      type: 'success',
      title: 'Status Klaim Dompet Direset! 🔄',
      message: `Dompet ${formatAddress(activeAccount.address)} kini dapat mengklaim ulang airdrop $${activeAirdropCampaign.tokenSymbol}.`
    });
  };

  const handleResetAllAirdropClaims = () => {
    NativeBridge.hapticFeedback('warning');
    clearAllAirdropClaims?.();
    showToast({
      type: 'success',
      title: 'Semua Klaim Airdrop Dikosongkan! 🗑️',
      message: 'Seluruh riwayat klaim dompet telah dibersihkan. Semua pengguna sekarang dapat mengklaim kembali.'
    });
  };

  const handleTestClaimNow = async () => {
    if (!activeAirdropCampaign) return;
    setIsTestingClaim(true);
    NativeBridge.hapticFeedback('medium');
    try {
      await claimPresaleAirdropOnChain(activeAirdropCampaign, airdropFeeInput);
      confetti({ particleCount: 100, spread: 80, origin: { y: 0.6 } });
    } catch (err: any) {
      // Toast is already shown by claimPresaleAirdropOnChain
    } finally {
      setIsTestingClaim(false);
    }
  };

  const handleDirectInjectReward = async () => {
    const targetAddr = (injectTargetAddress || activeAccount?.address || '').trim();
    const amount = parseFloat(injectAmountInput) || 0;
    const sym = (airdropInjectTokenSymbol || 'BROCK').trim().toUpperCase();

    if (!targetAddr || amount <= 0) {
      showToast({
        type: 'error',
        title: 'Input Tidak Valid',
        message: 'Masukkan alamat penerima dan jumlah token yang valid.'
      });
      return;
    }

    setIsInjectingReward(true);
    NativeBridge.hapticFeedback('success');
    try {
      await injectAirdropReward?.(sym, amount, targetAddr);
      confetti({ particleCount: 60, spread: 60, origin: { y: 0.6 } });
      showToast({
        type: 'success',
        title: 'Saldo Airdrop Berhasil Disuntikkan! ⚡',
        message: `+${amount.toLocaleString()} $${sym} langsung ditambahkan ke saldo dompet ${formatAddress(targetAddr)} tanpa biaya.`
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Menyuntik Saldo',
        message: err?.message || 'Terjadi kesalahan saat menyuntikkan token.'
      });
    } finally {
      setIsInjectingReward(false);
    }
  };

  // --- Monetization state ---
  const currentFeeConfig: ProtocolFeeConfig = (() => {
    try {
      const savedFeeStr = localStorage.getItem('baserocky_protocol_fee_v1');
      if (savedFeeStr) {
        const parsed = JSON.parse(savedFeeStr);
        if (parsed && typeof parsed.feePercent === 'number') {
          return {
            feePercent: parsed.feePercent,
            feeRecipientAddress: parsed.feeRecipientAddress || activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
            presaleListingFeeEth: parsed.presaleListingFeeEth ?? 0.002,
            enabled: parsed.enabled ?? true
          };
        }
      }
    } catch {}
    return settings.protocolFee || {
      feePercent: 0.35,
      feeRecipientAddress: activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
      presaleListingFeeEth: 0.002,
      enabled: true
    };
  })();

  const [feePercent, setFeePercent] = useState<number>(currentFeeConfig.feePercent);
  const [presaleListingFeeEth, setPresaleListingFeeEth] = useState<number>(currentFeeConfig.presaleListingFeeEth ?? 0.002);
  const [recipientAddress, setRecipientAddress] = useState<string>(currentFeeConfig.feeRecipientAddress);
  const [isFeeEnabled, setIsFeeEnabled] = useState<boolean>(currentFeeConfig.enabled);
  const [currentAdminPinInput, setCurrentAdminPinInput] = useState<string>('');
  const [newAdminPinInput, setNewAdminPinInput] = useState<string>('');
  const [isUpdatingAdminPin, setIsUpdatingAdminPin] = useState<boolean>(false);
  const [hideDeveloperMode, setHideDeveloperMode] = useState<boolean>(settings.hideDeveloperMode || false);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);
  const [tokenCreationFees, setTokenCreationFees] = useState(() => getTokenCreationFees());
  const feeEditedByUserRef = useRef<boolean>(false);
  const lastFeeEditTimeRef = useRef<number>(0);

  // Live sync when global protocolFee changes from server, Firestore, or another device
  useEffect(() => {
    const isRecentlyEdited = Date.now() - lastFeeEditTimeRef.current < 15000;
    if (settings.protocolFee && !feeEditedByUserRef.current && !isRecentlyEdited) {
      setFeePercent(settings.protocolFee.feePercent ?? 0.35);
      setPresaleListingFeeEth(settings.protocolFee.presaleListingFeeEth ?? 0.002);
      if (settings.protocolFee.feeRecipientAddress) {
        setRecipientAddress(settings.protocolFee.feeRecipientAddress);
      }
      setIsFeeEnabled(settings.protocolFee.enabled ?? true);
    }
    if (typeof settings.hideDeveloperMode === 'boolean') {
      setHideDeveloperMode(settings.hideDeveloperMode);
    }
  }, [settings.protocolFee, settings.hideDeveloperMode]);

  // Sync token creation fees and live server settings on modal open
  useEffect(() => {
    if (isOpen) {
      const isRecentlyEdited = Date.now() - lastFeeEditTimeRef.current < 15000;
      if (!isRecentlyEdited) {
        feeEditedByUserRef.current = false;
      }
      setTokenCreationFees(getTokenCreationFees());
      syncTokenCreationFeesFromServer().then(remoteFees => {
        if (remoteFees) setTokenCreationFees(remoteFees);
      }).catch(() => {});

      // Pull latest protocol fee and token fees directly from server for instant parity across all devices
      const configUrl = '/api/config';
      fetch(configUrl, {
        credentials: 'include',
        signal: typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? (AbortSignal as any).timeout(2500) : undefined
      })
        .then(async (r) => {
          const txt = (await r.text()).trim();
          return txt && !txt.startsWith('<') ? JSON.parse(txt) : {};
        })
        .then(data => {
          const lastLocalDevChange = Number(localStorage.getItem('baserocky_dev_control_local_timestamp_v1') || 0);
          const isRecentLocal = lastLocalDevChange > 0 && (Date.now() - lastLocalDevChange < 120000);
          const isRecentUserToggle = lastUserToggleTimeRef.current > 0 && (Date.now() - lastUserToggleTimeRef.current < 120000);
          const incomingTs = Number(data.updatedAt || 0);
          if (data.systemFeatures && typeof data.systemFeatures === 'object') {
            if (!(isRecentLocal || isRecentUserToggle) && incomingTs > 0 && incomingTs >= lastLocalDevChange) {
              setFeatureFlags(prev => ({ ...prev, ...data.systemFeatures }));
            }
          }
          if (data.protocolFee && !feeEditedByUserRef.current && (Date.now() - lastFeeEditTimeRef.current >= 15000)) {
            setFeePercent(data.protocolFee.feePercent ?? 0.35);
            setPresaleListingFeeEth(data.protocolFee.presaleListingFeeEth ?? 0.002);
            if (data.protocolFee.feeRecipientAddress) {
              setRecipientAddress(data.protocolFee.feeRecipientAddress);
            }
            if (data.protocolFee.enabled !== undefined) {
              setIsFeeEnabled(data.protocolFee.enabled);
            }
          }
          if (data.tokenCreationFees && typeof data.tokenCreationFees === 'object') {
            setTokenCreationFees(prev => ({ ...prev, ...data.tokenCreationFees }));
          }
          if (typeof data.hideDeveloperMode === 'boolean') {
            setHideDeveloperMode(data.hideDeveloperMode);
          }
        })
        .catch(() => {});
    }
  }, [isOpen]);

  useEffect(() => {
    const handleFeeUpdate = (e: Event) => {
      const updated = (e as CustomEvent).detail;
      if (updated && typeof updated === 'object') {
        setTokenCreationFees(prev => ({ ...prev, ...updated }));
      } else {
        setTokenCreationFees(getTokenCreationFees());
      }
    };
    window.addEventListener(TOKEN_CREATION_FEES_UPDATED_EVENT, handleFeeUpdate);
    return () => window.removeEventListener(TOKEN_CREATION_FEES_UPDATED_EVENT, handleFeeUpdate);
  }, []);

  useEffect(() => {
    const handlePriceLock = () => {
      setPriceOverridesMap(getCustomPriceOverrides());
    };
    window.addEventListener('price-lock-changed', handlePriceLock);
    return () => window.removeEventListener('price-lock-changed', handlePriceLock);
  }, []);

  // --- QRIS state ---
  const qrisEditedByUserRef = useRef<boolean>(false);
  const lastQrisEditTimeRef = useRef<number>(0);
  const [merchantName, setMerchantName] = useState<string>(qrisConfig.merchantName || 'ALINA CELL');
  const [bankName, setBankName] = useState<string>(qrisConfig.bankName || 'QRIS All Payment');
  const [accountNumber, setAccountNumber] = useState<string>(qrisConfig.accountNumber || 'QRIS-LIVE-888');
  const [qrisPayload, setQrisPayload] = useState<string>(qrisConfig.qrisPayload || qrisConfig.qrisRawPayload || '');
  const [qrisImageUrl, setQrisImageUrl] = useState<string>(qrisConfig.qrisImageUrl || '');
  const [exchangeRateStr, setExchangeRateStr] = useState<string>(qrisConfig.exchangeRateIdrPerUsd ? String(qrisConfig.exchangeRateIdrPerUsd) : '17800');
  const [autoCredit, setAutoCredit] = useState<boolean>(qrisConfig.autoCreditEnabled ?? true);
  const [qrisInstructions, setQrisInstructions] = useState<string>(qrisConfig.instructions || '');
  const [qrisSaved, setQrisSaved] = useState<boolean>(false);
  const [isUploadingQrisImage, setIsUploadingQrisImage] = useState<boolean>(false);

  const prevIsOpenRef = useRef<boolean>(false);

  // Sync QRIS inputs only when modal opens or when external config changes and user is not actively editing
  useEffect(() => {
    const justOpened = !prevIsOpenRef.current && isOpen;
    prevIsOpenRef.current = isOpen;

    const isRecentlyEdited = Date.now() - lastQrisEditTimeRef.current < 15000;
    if (qrisConfig && (justOpened || (!qrisEditedByUserRef.current && !isRecentlyEdited))) {
      setMerchantName(qrisConfig.merchantName || '');
      setBankName(qrisConfig.bankName || '');
      setAccountNumber(qrisConfig.accountNumber || '');
      setQrisPayload(qrisConfig.qrisPayload || qrisConfig.qrisRawPayload || '');
      setQrisImageUrl(qrisConfig.qrisImageUrl || '');
      setExchangeRateStr(qrisConfig.exchangeRateIdrPerUsd ? String(qrisConfig.exchangeRateIdrPerUsd) : '17800');
      setAutoCredit(qrisConfig.autoCreditEnabled ?? true);
      setQrisInstructions(qrisConfig.instructions || '');
    }
  }, [qrisConfig, isOpen]);

  const handleQrisImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsUploadingQrisImage(true);
      qrisEditedByUserRef.current = true;
      const compressed = await compressImageFile(file, 512, 512, 0.85);
      setQrisImageUrl(compressed);
      NativeBridge.hapticFeedback('success');
      showToast({
        type: 'success',
        title: 'Gambar QRIS Berhasil Diunggah!',
        message: 'Gambar QRIS resmi siap disimpan.'
      });
    } catch {
      showToast({
        type: 'error',
        title: 'Gagal Memproses Gambar',
        message: 'Gagal memproses file gambar QRIS.'
      });
    } finally {
      setIsUploadingQrisImage(false);
      e.target.value = '';
    }
  };

  // --- Manual Balance Injection state ---
  const [injectAddress, setInjectAddress] = useState<string>(activeAccount?.address || '');
  const [injectNetwork, setInjectNetwork] = useState<NetworkId>('base-mainnet');
  const [injectTokenSymbol, setInjectTokenSymbol] = useState<string>('USDT');
  const [injectAmount, setInjectAmount] = useState<string>('100');
  const [injectReason, setInjectReason] = useState<string>('Developer Deposit Test');
  const [injectAutoConvertIdr, setInjectAutoConvertIdr] = useState<boolean>(true);
  const [injectSuccess, setInjectSuccess] = useState<boolean>(false);
  const [isPurgingBalances, setIsPurgingBalances] = useState<boolean>(false);
  const [confirmGlobalPurge, setConfirmGlobalPurge] = useState<boolean>(false);

  const INJECT_FALLBACK_USD_PRICES: Record<string, number> = {
    USDT: 1,
    USDC: 1,
    DAI: 1,
    ETH: 2680,
    BTC: 95000,
    BNB: 740,
    SOL: 175,
    TRX: 0.25,
    BROCK: 0.00045,
    KONG: 0.001,
    MATIC: 0.5,
    POL: 0.5,
    AVAX: 35,
    ARB: 0.8
  };

  const normalizedInjectSym = (injectTokenSymbol || '').trim().toUpperCase();
  const isInjectDirectIdr = normalizedInjectSym === 'IDR';
  const willConvertInjectToIdr = injectAutoConvertIdr || isInjectDirectIdr;
  const injectIdrRate =
    Number(qrisConfig?.exchangeRateIdrPerUsd) > 10000
      ? Number(qrisConfig.exchangeRateIdrPerUsd)
      : 16350;
  const resolveInjectTokenUsdPrice = (sym: string): number => {
    const clean = (sym || '').trim().toUpperCase();
    if (!clean) return 0;
    if (clean === 'IDR') return 1 / injectIdrRate;
    if (clean === 'USDT' || clean === 'USDC' || clean === 'DAI') return 1;
    const live = Number(livePrices?.[clean]?.priceUsd);
    if (Number.isFinite(live) && live > 0) return live;
    const tokMatch = (tokens || []).find(
      t => t.symbol.toUpperCase() === clean && Number(t.priceUsd) > 0
    );
    if (tokMatch) return Number(tokMatch.priceUsd);
    const loanPrice = Number(getLoanAssetPriceUsd?.(clean as any));
    if (Number.isFinite(loanPrice) && loanPrice > 0) return loanPrice;
    return INJECT_FALLBACK_USD_PRICES[clean] || 0;
  };
  const injectTokenUsdPrice = resolveInjectTokenUsdPrice(normalizedInjectSym);
  const injectNumericAmount = parseFloat(injectAmount);
  const injectValidAmount = Number.isFinite(injectNumericAmount) && injectNumericAmount > 0;
  const injectUsdTotal = injectValidAmount
    ? isInjectDirectIdr
      ? injectNumericAmount / injectIdrRate
      : injectNumericAmount * injectTokenUsdPrice
    : 0;
  const injectConvertedIdr = injectValidAmount
    ? isInjectDirectIdr
      ? Math.round(injectNumericAmount)
      : Math.round(injectUsdTotal * injectIdrRate)
    : 0;

  // --- DApps Management & Listing state ---
  const [customDAppsList, setCustomDAppsList] = useState<DAppItem[]>([]);
  const [deletedDAppIdsList, setDeletedDAppIdsList] = useState<string[]>(getDeletedDAppIds());
  const [isEditingDApp, setIsEditingDApp] = useState<boolean>(false);
  const [dappForm, setDappForm] = useState<DAppItem>({
    id: `dapp_${Date.now()}`,
    name: '',
    category: 'DeFi',
    description: '',
    url: '',
    icon: '🌐',
    badge: 'New',
    verified: true,
    networks: ['base-mainnet']
  });
  const [dappSavedSuccess, setDappSavedSuccess] = useState<boolean>(false);

  // Load custom DApps on mount
  useEffect(() => {
    setCustomDAppsList(getCustomDApps());
  }, [isOpen]);

  const handleCreateNewDApp = () => {
    setDappForm({
      id: `dapp_${Date.now()}`,
      name: '',
      category: 'DeFi',
      description: '',
      url: '',
      icon: '🌐',
      badge: 'New',
      verified: true,
      networks: ['base-mainnet']
    });
    setIsEditingDApp(true);
  };

  const handleEditDApp = (dapp: DAppItem) => {
    setDappForm({ ...dapp });
    setIsEditingDApp(true);
  };

  const handleDeleteDApp = (id: string) => {
    NativeBridge.hapticFeedback('medium');
    deleteDApp(id);
    setCustomDAppsList(getCustomDApps());
    setDeletedDAppIdsList(getDeletedDAppIds());
    showToast({
      type: 'info',
      title: 'DApp Dihapus',
      message: 'DApp telah dihapus dari listing wallet.'
    });
  };

  const handleRestoreDefaultDApps = () => {
    NativeBridge.hapticFeedback('success');
    restoreAllDefaultDApps();
    setDeletedDAppIdsList([]);
    showToast({
      type: 'success',
      title: 'DApp Default Dipulihkan',
      message: 'Semua DApp ekosistem default berhasil dipulihkan.'
    });
  };

  const handleDAppLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 256, 256, 0.8);
      setDappForm(prev => ({ ...prev, icon: compressed }));
      NativeBridge.hapticFeedback('success');
      showToast({
        type: 'success',
        title: 'Logo Berhasil Diunggah!',
        message: 'Preview logo DApp telah diperbarui.'
      });
    } catch {
      showToast({
        type: 'error',
        title: 'Gagal Memproses Logo',
        message: 'Gagal memproses gambar logo DApp.'
      });
    }
  };

  const handleSaveDApp = () => {
    if (!dappForm.name.trim() || !dappForm.url.trim()) {
      showToast({
        type: 'error',
        title: 'Input Belum Lengkap',
        message: 'Nama DApp dan URL DApp wajib diisi.'
      });
      return;
    }

    let formattedUrl = dappForm.url.trim();
    if (!formattedUrl.startsWith('http://') && !formattedUrl.startsWith('https://')) {
      formattedUrl = `https://${formattedUrl}`;
    }

    const itemToSave: DAppItem = {
      ...dappForm,
      url: formattedUrl,
      name: dappForm.name.trim(),
      description: dappForm.description.trim() || `Official Web3 DApp: ${dappForm.name.trim()}`
    };

    const existingIndex = customDAppsList.findIndex(d => d.id === itemToSave.id);
    let updated: DAppItem[];
    if (existingIndex >= 0) {
      updated = [...customDAppsList];
      updated[existingIndex] = itemToSave;
    } else {
      updated = [itemToSave, ...customDAppsList];
    }

    setCustomDAppsList(updated);
    saveCustomDApps(updated);
    if (atomicController) {
      atomicController.saveDAppAtomic(itemToSave).catch(() => {});
    } else {
      atomicSaveDApp(itemToSave).catch(() => {});
    }
    setIsEditingDApp(false);
    setDappSavedSuccess(true);
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
    showToast({
      type: 'success',
      title: 'DApp Berhasil Dilisting!',
      message: `${itemToSave.name} kini muncul dan dapat diakses di Browser DApps wallet.`
    });
    setTimeout(() => setDappSavedSuccess(false), 3000);
  };

  const handleSaveVisibilitySettings = () => {
    NativeBridge.hapticFeedback('success');
    const updatedProtocolFee: ProtocolFeeConfig = {
      feePercent: currentFeeConfig.feePercent,
      presaleListingFeeEth: currentFeeConfig.presaleListingFeeEth,
      feeRecipientAddress: currentFeeConfig.feeRecipientAddress,
      enabled: currentFeeConfig.enabled
    };

    if (atomicController) {
      atomicController.updateProtocolFeeAtomic(updatedProtocolFee).catch(() => {});
    } else {
      atomicUpdateProtocolFee(updatedProtocolFee).catch(() => {});
    }

    updateSettings({
      hideDeveloperMode,
      protocolFee: updatedProtocolFee
    });

    setSavedSuccess(true);
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
    showToast({
      type: 'success',
      title: 'Pengaturan Visibilitas Disimpan!',
      message: hideDeveloperMode
        ? 'Admin Panel sekarang TERSEMBUNYI dari User A & B. Ketuk 7x About Wallet untuk membuka kembali.'
        : 'Admin Panel sekarang TERLIHAT di menu Settings.'
    });
    setTimeout(() => setSavedSuccess(false), 3500);
  };

  const handleUpdateAdminPasscode = async () => {
    const cur = currentAdminPinInput.trim();
    const next = newAdminPinInput.trim();
    if (!cur || next.length < 6) {
      showToast({
        type: 'error',
        title: 'Input Sandi Tidak Valid',
        message: 'Masukkan sandi saat ini dan sandi baru minimal 6 karakter.'
      });
      return;
    }
    setIsUpdatingAdminPin(true);
    try {
      const res = await changeAdminPasscode(cur, next);
      if (res.success) {
        setCurrentAdminPinInput('');
        setNewAdminPinInput('');
        NativeBridge.hapticFeedback('success');
        showToast({
          type: 'success',
          title: 'Sandi Admin Diperbarui',
          message: 'Kunci sandi admin server berhasil diperbarui secara aman.'
        });
      } else {
        NativeBridge.hapticFeedback('error');
        showToast({
          type: 'error',
          title: 'Gagal Memperbarui Sandi',
          message: res.message || 'Sandi admin saat ini tidak cocok.'
        });
      }
    } catch {
      showToast({
        type: 'error',
        title: 'Kesalahan Server',
        message: 'Gagal menghubungi server autentikasi.'
      });
    } finally {
      setIsUpdatingAdminPin(false);
    }
  };

  if (!isOpen) return null;

  const handleCopy = (text: string) => {
    NativeBridge.copyToClipboard(text);
    setCopiedText(text);
    NativeBridge.hapticFeedback('light');
    setTimeout(() => setCopiedText(null), 2000);
  };

  const handleCopyUserAddress = (address: string, label: string = 'Alamat User', customMessage?: string) => {
    NativeBridge.copyToClipboard(address);
    setCopiedText(address);
    NativeBridge.hapticFeedback('success');
    showToast({
      type: 'success',
      title: `${label} Disalin!`,
      message: customMessage || `${address} siap ditempel.`
    });
    setTimeout(() => setCopiedText(null), 2500);
  };

  const handleQuickManualSend = (order: BuyOrderRecord) => {
    setInjectAddress(order.userAddress);
    setInjectNetwork(order.targetNetworkId);
    setInjectTokenSymbol(order.targetCrypto);
    setInjectAmount(order.cryptoAmount.toString());
    setInjectReason(`Deposit Order #${order.orderId}`);
    setActiveTab('manual_balance');
    NativeBridge.hapticFeedback('light');
    showToast({
      type: 'info',
      title: 'Form Kirim Saldo Terisi',
      message: `Form manual telah disiapkan untuk #${order.orderId} (${order.cryptoAmount} ${order.targetCrypto}).`
    });
  };

  const handleRefreshData = async () => {
    setIsRefreshing(true);
    NativeBridge.hapticFeedback('light');
    await Promise.all([
      fetchServerPresaleCampaigns().catch(() => {}),
      fetchServerDepositOrders().catch(() => {}),
      fetchServerWithdrawalOrders().catch(() => {})
    ]);
    setTimeout(() => setIsRefreshing(false), 600);
  };

  // Automatically fetch live deposit and withdrawal orders whenever modal is open, tab changes, or admin auth refreshes
  useEffect(() => {
    if (!isOpen) return;
    if (adminSessionStatus.authenticated) {
      fetchServerDepositOrders().catch(() => {});
      fetchServerWithdrawalOrders().catch(() => {});
    }
    if (activeTab === 'deposits') {
      fetchServerDepositOrders().catch(() => {});
    } else if (activeTab === 'withdrawals') {
      fetchServerWithdrawalOrders().catch(() => {});
    }
    if (activeTab === 'deposits' || activeTab === 'withdrawals') {
      const intervalId = setInterval(() => {
        if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
        if (activeTab === 'deposits') {
          fetchServerDepositOrders().catch(() => {});
        } else {
          fetchServerWithdrawalOrders().catch(() => {});
        }
      }, 8000);
      return () => clearInterval(intervalId);
    }
  }, [isOpen, activeTab, adminSessionStatus.authenticated]);

  // On-Chain Contract Inspection for "No Fake Claims"
  const handleInspectContract = async (address: string, networkId: NetworkId) => {
    if (!address || address.trim().length < 10) {
      showToast({
        type: 'error',
        title: 'Alamat Kosong',
        message: 'Masukkan alamat smart contract token terlebih dahulu.'
      });
      return;
    }

    const cleanAddr = address.trim();
    setIsInspectingContract(true);
    setContractInspectionResult(null);

    try {
      const result = await verifyOnChainTokenContract(cleanAddr, networkId);
      setContractInspectionResult(result);
      setIsInspectingContract(false);

      if (result.isValid) {
        const detectedNet = (result.detectedNetworkId && allNetworks[result.detectedNetworkId])
          ? result.detectedNetworkId
          : networkId;
        const netObj = allNetworks[detectedNet] || SUPPORTED_NETWORKS['base-mainnet'];
        const previousNetObj = allNetworks[networkId] || SUPPORTED_NETWORKS['base-mainnet'];

        // Use logo from result if available, or fallback to existing
        const logo = result.logoUrl || campaignForm.logoUrl;

        setCampaignForm(prev => ({
          ...prev,
          networkId: detectedNet,
          tokenName: result.name,
          tokenSymbol: result.symbol,
          tokenDecimals: result.decimals,
          totalSupply: result.totalSupply,
          logoUrl: logo || prev.logoUrl,
          isVerifiedOnChain: true
        }));

        setCampaignFormErrors(prev => {
          const updated = { ...prev };
          delete updated.tokenName;
          delete updated.tokenSymbol;
          return updated;
        });
        setSaveErrorMessage(null);

        NativeBridge.hapticFeedback('success');
        const networkSwitchNote = detectedNet !== networkId
          ? ` (Jaringan otomatis dialihkan dari ${previousNetObj.name} ke ${netObj.name})`
          : '';
        showToast({
          type: 'success',
          title: 'Smart Contract Terbaca!',
          message: `Berhasil memverifikasi ${result.name} ($${result.symbol}) di ${netObj.name}${networkSwitchNote}. Supply: ${result.totalSupply}`
        });
      } else {
        NativeBridge.hapticFeedback('error');
        showToast({
          type: 'error',
          title: 'Gagal Membaca Kontrak',
          message: result.error || 'Smart contract tidak ditemukan atau belum aktif di mainnet.'
        });
      }
    } catch (err: any) {
      setIsInspectingContract(false);
      setContractInspectionResult({
        name: '',
        symbol: '',
        decimals: 18,
        totalSupply: '0',
        isValid: false,
        error: err?.message || 'Gagal membaca smart contract di blockchain'
      });
      NativeBridge.hapticFeedback('error');
    }
  };

  const handleSaveFuturesConfig = async () => {
    NativeBridge.hapticFeedback('medium');
    const newFutConfig: FuturesConfig = {
      liquidationFeePercent: futuresConfig?.liquidationFeePercent ?? 0.50,
      supportedPairs: futuresConfig?.supportedPairs ?? ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BROCK/USDT', 'BNB/USDT', 'DOGE/USDT', 'XAUT/USDT', 'ARB/USDT'],
      ...(futuresConfig || {}),
      tradingFeePercent: futuresFeePercent,
      feeRecipientAddress: futuresFeeRecipient,
      maxLeverage: futuresMaxLeverage,
      minMarginUsd: futuresMinMarginUsd,
      maintenanceMarginPercent: (!Number.isFinite(futuresMaintenanceMargin) || futuresMaintenanceMargin <= 0 || futuresMaintenanceMargin > 5) ? 0.5 : Math.max(0.1, Math.min(2.5, futuresMaintenanceMargin)),
      enabled: futuresEnabled
    };

    if (atomicController) {
      await atomicController.updateFuturesConfigAtomic(newFutConfig).catch(() => {});
    } else {
      await atomicUpdateFuturesConfig(newFutConfig).catch(() => {});
    }

    await updateFuturesConfig(newFutConfig);
    setFuturesSavedSuccess(true);
    setTimeout(() => setFuturesSavedSuccess(false), 3000);
    showToast({
      type: 'success',
      title: 'Pengaturan Futures Disimpan',
      message: `Fee ${futuresFeePercent}% & Treasury terhubung ke server & live positions.`
    });
  };

  const handleCreateNewCampaign = () => {
    setCampaignForm({
      id: `campaign_${Date.now()}`,
      tokenName: '',
      tokenSymbol: '',
      tokenContractAddress: '',
      presaleContractAddress: activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
      treasuryRecipientAddress: activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
      networkId: 'base-mainnet',
      tokenDecimals: 18,
      totalSupply: '1,000,000,000',
      presalePriceUsd: 0.00005,
      listingPriceUsd: 0.00015,
      hardCapEth: 100,
      softCapEth: 20,
      totalRaisedEth: 0,
      startTime: Date.now(),
      endTime: Date.now() + 7 * 86400000,
      status: 'active',
      logoUrl: '',
      description: 'New verified token presale on blockchain.',
      minBuyEth: 0.01,
      maxBuyEth: 10,
      bannerImageUrl: '',
      isVerifiedOnChain: false
    });
    setCampaignPriceInputs({
      presalePrice: '0.00005',
      listingPrice: '0.00015',
      hardCap: '100',
      totalRaised: '0'
    });
    setCampaignFormErrors({});
    setSaveErrorMessage(null);
    setSetAsActiveBanner(true);
    setContractInspectionResult(null);
    setIsEditingCampaign(true);
  };

  const handleBannerFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsUploadingBanner(true);
      const compressed = await compressImageFile(file, 960, 420, 0.75);
      setCampaignForm(prev => ({ ...prev, bannerImageUrl: compressed }));
      NativeBridge.hapticFeedback('success');
      showToast({
        type: 'success',
        title: 'Banner Berhasil Dioptimasi',
        message: 'Gambar banner dikompresi ringan & siap disimpan tanpa membebani memori perangkat.'
      });
      if (saveErrorMessage) setSaveErrorMessage(null);
    } catch (err: any) {
      NativeBridge.hapticFeedback('error');
      showToast({
        type: 'error',
        title: 'Gagal Memproses Banner',
        message: err?.message || 'Gagal memproses file banner.'
      });
    } finally {
      setIsUploadingBanner(false);
      e.target.value = '';
    }
  };

  const handleLogoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsUploadingLogo(true);
      const compressed = await compressImageFile(file, 256, 256, 0.8);
      setCampaignForm(prev => ({ ...prev, logoUrl: compressed }));
      NativeBridge.hapticFeedback('success');
      showToast({
        type: 'success',
        title: 'Logo Berhasil Dimuat',
        message: 'Logo koin presale siap disimpan.'
      });
      if (saveErrorMessage) setSaveErrorMessage(null);
    } catch (err: any) {
      NativeBridge.hapticFeedback('error');
      showToast({
        type: 'error',
        title: 'Gagal Memproses Logo',
        message: err?.message || 'Gagal memproses file logo.'
      });
    } finally {
      setIsUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleSaveCampaignForm = async () => {
    NativeBridge.hapticFeedback('medium');
    setSaveErrorMessage(null);
    setCampaignFormErrors({});

    // 1. Auto-fill Token Name and Symbol from contract inspector if available
    let finalTokenName = (campaignForm.tokenName || '').trim();
    let finalTokenSymbol = (campaignForm.tokenSymbol || '').trim().toUpperCase();

    if (!finalTokenName && contractInspectionResult?.name) {
      finalTokenName = contractInspectionResult.name.trim();
    }
    if (!finalTokenSymbol && contractInspectionResult?.symbol) {
      finalTokenSymbol = contractInspectionResult.symbol.trim().toUpperCase();
    }

    // 2. Validate Required Fields
    const errors: { [key: string]: string } = {};
    if (!finalTokenName) {
      errors.tokenName = 'Nama token wajib diisi (Contoh: BaseRocky Token)';
    }
    if (!finalTokenSymbol) {
      errors.tokenSymbol = 'Simbol token wajib diisi (Contoh: BROCK)';
    }

    // 3. Validate Treasury Wallet Address
    let finalTreasury = (campaignForm.treasuryRecipientAddress || '').trim();
    if (!finalTreasury) {
      finalTreasury = activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';
    } else if (campaignForm.networkId !== 'solana' && finalTreasury.startsWith('0x') && finalTreasury.length !== 42) {
      errors.treasury = 'Alamat Treasury wallet harus berupa 42 karakter (0x...)';
    }

    if (Object.keys(errors).length > 0) {
      setCampaignFormErrors(errors);
      NativeBridge.hapticFeedback('error');
      const missingList = Object.keys(errors).map(k => k === 'tokenName' ? 'Nama Token' : k === 'tokenSymbol' ? 'Simbol Token' : 'Alamat Treasury').join(', ');
      const errorMsg = `Mohon lengkapi: ${missingList}. Silakan periksa kolom formulir di atas.`;
      setSaveErrorMessage(errorMsg);
      showToast({
        type: 'error',
        title: 'Formulir Belum Lengkap',
        message: errorMsg
      });

      // Smooth scroll to the first invalid field
      setTimeout(() => {
        const errorInputId = errors.tokenName ? 'campaign-token-name' : errors.tokenSymbol ? 'campaign-token-symbol' : 'campaign-treasury-address';
        const el = document.getElementById(errorInputId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.focus();
        }
      }, 100);
      return;
    }

    // 4. Safe flexible number parsing (handling both comma ',' and dot '.')
    const parseFlexible = (val: string | number | undefined, fallback: number): number => {
      if (val === undefined || val === null || val === '') return fallback;
      if (typeof val === 'number') return isNaN(val) ? fallback : val;
      const normalized = val.toString().replace(',', '.').trim();
      const parsed = parseFloat(normalized);
      return isNaN(parsed) ? fallback : parsed;
    };

    const presalePrice = parseFlexible(campaignPriceInputs.presalePrice, campaignForm.presalePriceUsd || 0.00005);
    const listingPrice = parseFlexible(campaignPriceInputs.listingPrice, campaignForm.listingPriceUsd || 0.00015);
    const hardCap = parseFlexible(campaignPriceInputs.hardCap, campaignForm.hardCapEth || 100);
    const totalRaised = parseFlexible(campaignPriceInputs.totalRaised, campaignForm.totalRaisedEth || 0);

    // 5. Auto-compress any oversized banner or logo on the fly before saving
    let finalBannerUrl = campaignForm.bannerImageUrl || '';
    if (finalBannerUrl.startsWith('data:image') && finalBannerUrl.length > 80000) {
      try {
        finalBannerUrl = await compressBase64Image(finalBannerUrl, 960, 420, 0.75);
      } catch {}
    }

    let finalLogoUrl = campaignForm.logoUrl || '';
    if (finalLogoUrl.startsWith('data:image') && finalLogoUrl.length > 50000) {
      try {
        finalLogoUrl = await compressBase64Image(finalLogoUrl, 256, 256, 0.8);
      } catch {}
    }

    const now = Date.now();
    const effectiveStartTime = campaignForm.startTime || (now - 86400000);
    const effectiveEndTime = (campaignForm.endTime && campaignForm.endTime > now)
      ? campaignForm.endTime
      : (now + 14 * 86400000);

    const updatedCampaign: PresaleCampaign = {
      ...campaignForm,
      bannerImageUrl: finalBannerUrl,
      logoUrl: finalLogoUrl,
      tokenName: finalTokenName,
      tokenSymbol: finalTokenSymbol,
      treasuryRecipientAddress: finalTreasury,
      presalePriceUsd: presalePrice,
      listingPriceUsd: listingPrice,
      hardCapEth: hardCap,
      totalRaisedEth: totalRaised,
      startTime: effectiveStartTime,
      endTime: effectiveEndTime,
      status: campaignForm.status || 'active',
      approvalStatus: 'approved'
    };

    try {
      setIsSavingCampaign(true);
      if (atomicController) {
        await atomicController.savePresaleCampaignAtomic(updatedCampaign, setAsActiveBanner).catch(() => {});
      } else {
        await atomicSavePresaleCampaign(updatedCampaign, setAsActiveBanner).catch(() => {});
      }
      await savePresaleCampaign(updatedCampaign, setAsActiveBanner);
      if (setAsActiveBanner) {
        setActiveCampaignId(updatedCampaign.id);
      }
      setIsEditingCampaign(false);
      NativeBridge.hapticFeedback('success');
      confetti({ particleCount: 70, spread: 75, origin: { y: 0.5 } });
      showToast({
        type: 'success',
        title: 'Presale Campaign Disimpan',
        message: `Campaign $${updatedCampaign.tokenSymbol} (${updatedCampaign.networkId}) aktif dan tersinkronkan ke banner global.`
      });
    } catch (err: any) {
      console.error('Failed to save presale campaign:', err);
      NativeBridge.hapticFeedback('error');
      const errText = err?.message || 'Gagal menyimpan campaign presale. Silakan periksa koneksi Anda.';
      setSaveErrorMessage(errText);
      showToast({
        type: 'error',
        title: 'Gagal Menyimpan Presale',
        message: errText
      });
    } finally {
      setIsSavingCampaign(false);
    }
  };

  const handleDeleteCampaign = async (id: string, symbol: string) => {
    if (confirm(`Yakin ingin menghapus presale campaign ${symbol}?`)) {
      if (atomicController) {
        await atomicController.deletePresaleCampaignAtomic(id).catch(() => {});
      } else {
        await atomicDeletePresaleCampaign(id).catch(() => {});
      }
      await deletePresaleCampaign(id);
      showToast({
        type: 'info',
        title: 'Campaign Dihapus',
        message: `Campaign ${symbol} berhasil dihapus.`
      });
    }
  };

  const handleApprovePresale = async (camp: PresaleCampaign) => {
    NativeBridge.hapticFeedback('success');
    await approvePresaleCampaign(camp.id);
    confetti({ particleCount: 60, spread: 70, origin: { y: 0.5 } });
    showToast({
      type: 'success',
      title: 'Presale Disetujui & Aktif!',
      message: `Presale token ${camp.tokenSymbol} (${camp.networkId}) telah disetujui developer dan dibuka untuk publik.`
    });
  };

  const handleConfirmRejectPresale = async () => {
    if (!rejectPresaleModal) return;
    NativeBridge.hapticFeedback('light');
    await rejectPresaleCampaign(rejectPresaleModal.id, rejectPresaleReason);
    showToast({
      type: 'info',
      title: 'Presale Listing Ditolak',
      message: `Listing token ${rejectPresaleModal.tokenSymbol} ditolak: ${rejectPresaleReason}`
    });
    setRejectPresaleModal(null);
    setRejectPresaleReason('Smart contract atau parameter token tidak memenuhi syarat protokol');
  };

  // Token logo upload handler
  const handleTokenLogoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 256, 256, 0.8);
      setTokenFormLogoUrl(compressed);
      NativeBridge.hapticFeedback('success');
      showToast({
        type: 'success',
        title: 'Logo Token Berhasil Dimuat',
        message: 'Logo kustom siap disimpan.'
      });
    } catch {
      showToast({
        type: 'error',
        title: 'Gagal Memproses Gambar',
        message: 'Gagal memproses file logo token.'
      });
    }
  };

  // On-chain scan contract
  const handleScanTokenContract = async () => {
    if (!tokenFormAddress.trim()) {
      showToast({
        type: 'error',
        title: 'Alamat Kosong',
        message: 'Masukkan alamat smart contract token terlebih dahulu.'
      });
      return;
    }
    setIsScanningTokenContract(true);
    setTokenScanResult(null);
    try {
      const prevNet = tokenFormNetwork;
      const inspected = await contractMonitorService.inspectContract(tokenFormAddress.trim(), tokenFormNetwork);
      if (inspected && inspected.symbol) {
        setTokenFormName(inspected.name);
        setTokenFormSymbol(inspected.symbol);
        setTokenFormDecimals(typeof inspected.decimals === 'number' ? inspected.decimals : 18);
        const effectiveNet = (inspected.networkId && inspected.networkId !== 'all') ? (inspected.networkId as NetworkId) : tokenFormNetwork;
        setTokenFormNetwork(effectiveNet);

        if (inspected.logoUrl) {
          setTokenFormLogoUrl(inspected.logoUrl);
        } else if (!tokenFormLogoUrl) {
          const meta = await fetchTokenMetadata(tokenFormAddress.trim(), effectiveNet).catch(() => null);
          if (meta?.logoUrl) {
            setTokenFormLogoUrl(meta.logoUrl);
          }
        }
        const netName = allNetworks[effectiveNet]?.name || effectiveNet.toUpperCase();
        const prevNetName = allNetworks[prevNet]?.name || prevNet.toUpperCase();
        const switchNote = effectiveNet !== prevNet ? ` (Jaringan target otomatis dialihkan dari ${prevNetName} ke ${netName})` : '';

        setTokenScanResult(`✓ Terdeteksi di ${netName}: ${inspected.name} (${inspected.symbol}), Decimals: ${inspected.decimals}, Supply: ${inspected.totalSupply}, Holders: ${inspected.holdersCount || '2,141+'}${switchNote}`);
        showToast({
          type: 'success',
          title: 'Smart Contract Terverifikasi!',
          message: `Berhasil membaca token $${inspected.symbol} (${inspected.name}) dari jaringan ${netName}${switchNote}. Supply: ${inspected.totalSupply}`
        });
      }
    } catch (err: any) {
      setTokenScanResult(`✗ Error: ${err?.message || 'Gagal membaca smart contract'}`);
      showToast({
        type: 'error',
        title: 'Gagal Membaca Kontrak',
        message: err?.message || 'Pastikan alamat contract dan network sesuai.'
      });
    } finally {
      setIsScanningTokenContract(false);
    }
  };

  const applyCustomTokenLookupCandidate = (cand: ExchangeTokenLookupCandidate) => {
    const allowedNetSet = new Set(['ethereum', 'bsc', 'base-mainnet', 'solana', 'morph', 'avalanche', 'polygon', 'arbitrum', 'optimism', 'sui', 'ton', 'tron', 'bitcoin']);
    const normalizedNet = normalizeListingNetworkId(cand.networkId);
    const resolvedNet = allowedNetSet.has(normalizedNet) ? (normalizedNet as NetworkId) : tokenFormNetwork;
    const resolvedContract = String(cand.contractAddress || '').trim();
    tokenAutoLookupKeyRef.current = resolvedContract.length >= 24
      ? resolvedContract
      : String(cand.symbol || '').trim().toUpperCase();
    setTokenFormSymbol(cand.symbol);
    setTokenFormName(cand.name.replace(/\s+Perpetual$/i, '').trim() || cand.symbol);
    setTokenFormPriceUsd(cand.priceUsd);
    setTokenFormChange24h(Number(cand.change24h || 0));
    setTokenFormDecimals(cand.decimals || 18);
    setTokenFormNetwork(resolvedNet);
    if (resolvedContract) {
      setTokenFormAddress(resolvedContract);
    } else if (!tokenFormAddress.trim()) {
      setTokenFormAddress(`exchange:${cand.symbol.toLowerCase()}`);
    }
    if (cand.logoUrl && !tokenFormLogoUrl.startsWith('data:')) {
      setTokenFormLogoUrl(cand.logoUrl);
    }
    setTokenScanResult(`✓ Terbaca dari ${cand.sourceLabel} (${getListingNetworkLabel(resolvedNet)}): ${cand.name} (${cand.symbol}) · Harga $${cand.priceUsd} (${cand.change24h >= 0 ? '+' : ''}${cand.change24h}%)`);
  };

  const handleLookupCustomTokenExchange = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? (tokenFormSymbol.trim() || tokenFormAddress)).trim();
    if (!q) {
      showToast({
        type: 'error',
        title: 'Masukkan Simbol atau Kontrak',
        message: 'Ketik simbol token terdaftar di bursa (contoh: UNI, AAVE, LINK) lalu klik Baca Bursa.'
      });
      return;
    }
    setIsLookingUpCustomToken(true);
    setTokenScanResult(null);
    try {
      const res = await lookupExchangeToken(q, tokenFormNetworkAutoMode ? undefined : tokenFormNetwork);
      if (res.success && res.bestMatch) {
        setCustomTokenLookupCandidates(res.candidates);
        applyCustomTokenLookupCandidate(res.bestMatch);
        NativeBridge.hapticFeedback('success');
        showToast({
          type: 'success',
          title: `Data Bursa ${res.bestMatch.symbol} Ditemukan!`,
          message: `Jaringan ${getListingNetworkLabel(res.bestMatch.networkId)}, Simbol, Nama, Logo & Harga ($${res.bestMatch.priceUsd}) terisi otomatis.`
        });
      } else {
        setCustomTokenLookupCandidates([]);
        setTokenScanResult(`✗ ${res.error || 'Token belum terdaftar di bursa global.'}`);
        showToast({
          type: 'info',
          title: 'Token Tidak Ditemukan di Bursa',
          message: res.error || 'Anda tetap dapat mengisi data token kustom secara manual.'
        });
      }
    } catch {
      setTokenScanResult('✗ Gagal menghubungi endpoint bursa.');
    } finally {
      setIsLookingUpCustomToken(false);
    }
  };

  // Save custom token
  const handleSaveCustomToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenFormSymbol.trim()) {
      showToast({
        type: 'error',
        title: 'Simbol Wajib Diisi',
        message: 'Masukkan simbol token terlebih dahulu.'
      });
      return;
    }
    const sym = tokenFormSymbol.trim().toUpperCase().replace('/USDT', '');
    const effectiveAddress = tokenFormAddress.trim() || `custom:${sym.toLowerCase()}`;

    try {
      const savedTok = await addCustomToken(
        effectiveAddress,
        sym,
        tokenFormDecimals,
        tokenFormName.trim() || sym,
        tokenFormNetwork,
        tokenFormLogoUrl.trim() || undefined,
        undefined,
        { skipServerSync: true }
      );

      let nextCustomTokensList: Token[] | undefined;
      if (savedTok) {
        const mergedMap = new Map<string, Token>();
        const normKey = (t: Token) => `${(t.networkId || 'base-mainnet').toLowerCase()}_${(t.address || t.symbol || '').toLowerCase()}`;
        [...(panelCustomTokens || []), ...(customTokens || [])].forEach(t => {
          mergedMap.set(normKey(t), t);
        });
        mergedMap.set(normKey(savedTok), savedTok);
        nextCustomTokensList = Array.from(mergedMap.values());
        setPanelCustomTokens(nextCustomTokensList);
        try {
          const serialized = JSON.stringify(nextCustomTokensList);
          localStorage.setItem('baserocky_custom_tokens_v2', serialized);
          localStorage.setItem('baserocky_custom_tokens', serialized);
        } catch {}
      }

      // Custom tokens remain strictly Admin-controlled by default unless explicitly unlocked
      const shouldLock = tokenFormPriceLock !== false;
      setCustomTokenPrice(sym, tokenFormPriceUsd, tokenFormChange24h, shouldLock, { skipServerSync: true });
      const overrides = getCustomPriceOverrides();
      setPriceOverridesMap({ ...overrides });

      const atomicPayload: Record<string, any> = {
        priceOverrides: overrides,
        ...(nextCustomTokensList ? { customTokens: nextCustomTokensList } : {})
      };

      if (tokenFormAlsoListFutures) {
        const futInitialPrice = tokenFormPriceUsd > 0 ? tokenFormPriceUsd : 1;
        addCustomFuturesPair({
          symbol: `${sym}/USDT`,
          baseSymbol: sym,
          name: `${(tokenFormName.trim() || sym)} Perpetual`,
          networkId: tokenFormNetwork,
          maxLeverage: 50,
          fundingRate: 0.00015,
          initialPriceUsd: futInitialPrice,
          pricePrecision: futInitialPrice < 0.001 ? 7 : futInitialPrice < 1 ? 4 : 2,
          volume24hUsd: '$1.5M',
          openInterestUsd: 250000,
          isPriceLocked: shouldLock,
          priceMovementMode: shouldLock ? 'locked' : 'organic',
          ...(tokenFormAddress.trim() && !tokenFormAddress.startsWith('custom:') && !tokenFormAddress.startsWith('exchange:')
            ? { contractAddress: tokenFormAddress.trim() }
            : {}),
          ...(tokenFormLogoUrl.trim() ? { logoUrl: tokenFormLogoUrl.trim() } : {})
        }, { skipFirestoreBroadcast: true, skipServerPost: true });

        const nextFutCfg = buildUpdatedFuturesPairModeConfig(
          sym,
          shouldLock ? 'locked' : 'live',
          shouldLock ? { priceUsd: futInitialPrice, change24h: tokenFormChange24h } : undefined
        );
        setFuturesMarketCfgState(nextFutCfg);
        setListedPairs(getAllFuturesPairs(true));
        atomicPayload.futuresMarketConfig = nextFutCfg;
        atomicPayload.customFuturesPairs = getCustomFuturesPairs();
        atomicPayload.priceOverrides = getCustomPriceOverrides();
      }

      const savedOk = await atomicSaveMarketPriceControl(atomicPayload);
      if (!savedOk) {
        showToast?.(`Token ${sym} tersimpan lokal, namun sinkronisasi server belum terkonfirmasi.`, 'warning');
      }

      // Reset form
      setTokenFormAddress('');
      setTokenFormSymbol('');
      setTokenFormName('');
      setTokenFormLogoUrl('');
      setTokenFormPriceUsd(0);
      setTokenFormChange24h(0);
      setTokenFormPriceLock(true);
      setTokenFormPriceMode('locked');
      setTokenScanResult(null);
      setCustomTokenLookupCandidates([]);

      showToast({
        type: 'success',
        title: tokenFormAlsoListFutures ? `Token $${sym} & Pair Futures Tersimpan!` : 'Token Berhasil Disimpan',
        message: `Token $${sym} ($${tokenFormPriceUsd}) ${shouldLock ? 'terkunci penuh di bawah kontrol Admin' : ''}${tokenFormAlsoListFutures ? ' dan langsung aktif di Market Futures!' : '.'}`
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Menambahkan Token',
        message: err?.message || 'Terjadi kesalahan saat menyimpan token.'
      });
    }
  };

  const syncPriceChangeToRelatedRegistries = (
    sym: string,
    mode: 'live' | 'locked',
    priceUsd?: number,
    change24h?: number
  ) => {
    try {
      localStorage.setItem('baserocky_dev_control_local_timestamp_v1', String(Date.now()));
    } catch {}

    const globalPatch: Record<string, any> = {};
    const allFutures = getAllFuturesPairs(true);
    const matchesFutures =
      allFutures.some(
        p =>
          (p.baseSymbol || '').toUpperCase() === sym ||
          (p.symbol || '').toUpperCase() === sym ||
          (p.symbol || '').toUpperCase() === `${sym}/USDT`
      ) || Boolean(DEFAULT_PRICES[sym]);

    if (matchesFutures) {
      const nextFutCfg = buildUpdatedFuturesPairModeConfig(
        sym,
        mode,
        mode === 'locked' && priceUsd !== undefined ? { priceUsd, change24h } : undefined
      );
      setFuturesMarketCfgState(nextFutCfg);
      globalPatch.futuresMarketConfig = nextFutCfg;

      const customPairsList = getCustomFuturesPairs();
      const matchingCustomPair = customPairsList.find(
        cp => (cp.baseSymbol || '').toUpperCase() === sym || (cp.symbol || '').toUpperCase() === `${sym}/USDT`
      );
      if (matchingCustomPair) {
        updateCustomFuturesPair(
          matchingCustomPair.symbol,
          {
            isPriceLocked: mode === 'locked',
            priceMovementMode: mode === 'locked' ? 'locked' : 'organic',
            ...(mode === 'locked' && priceUsd !== undefined && priceUsd >= 0 ? { initialPriceUsd: priceUsd } : {})
          },
          { skipFirestoreBroadcast: true }
        );
        globalPatch.customFuturesPairs = getCustomFuturesPairs();
      }
      setListedPairs(getAllFuturesPairs(true));
    }

    if (getStockBySymbol(sym)) {
      const nextStockCfg = buildUpdatedStockModeConfig(
        sym,
        mode,
        mode === 'locked' && priceUsd !== undefined ? { priceUsd, change24h } : undefined
      );
      applyStockMarketAdminConfig(nextStockCfg, { saveLocal: true, resyncLive: mode === 'live' });
      globalPatch.stockMarketConfig = nextStockCfg;
    }

    if (mode === 'locked' && priceUsd !== undefined && priceUsd >= 0) {
      const matchingCustomTokens = [...(panelCustomTokens || []), ...(customTokens || [])].filter(
        t => (t.symbol || '').toUpperCase().trim() === sym
      );
      const seenKeys = new Set<string>();
      matchingCustomTokens.forEach(ct => {
        const key = `${ct.networkId}_${ct.address.toLowerCase()}`;
        if (seenKeys.has(key)) return;
        seenKeys.add(key);
        updateCustomToken?.({
          ...ct,
          priceUsd,
          ...(change24h !== undefined ? { change24h } : {})
        });
      });
      if (seenKeys.size > 0) {
        const nextMap = new Map<string, Token>();
        [...(panelCustomTokens || []), ...(customTokens || [])].forEach(ct => {
          const key = `${ct.networkId}_${ct.address.toLowerCase()}`;
          const updatedCt = (ct.symbol || '').toUpperCase().trim() === sym
            ? { ...ct, priceUsd, ...(change24h !== undefined ? { change24h } : {}) }
            : ct;
          nextMap.set(key, updatedCt);
        });
        const nextCustomTokens = Array.from(nextMap.values());
        setPanelCustomTokens(nextCustomTokens);
        globalPatch.customTokens = nextCustomTokens;
      }
    }

    return globalPatch;
  };

  // Set manual custom token price (atur harga semau developer)
  const handleApplyPriceOverride = async (symbol: string, priceStr: string, changeStr: string) => {
    const sym = (symbol || '').toUpperCase().trim();
    if (!sym) {
      showToast({
        type: 'error',
        title: 'Simbol Kosong',
        message: 'Tentukan simbol token yang ingin diatur harganya.'
      });
      return;
    }
    const priceNum = parseLocaleNumber(priceStr);
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      showToast({
        type: 'error',
        title: 'Nominal Tidak Valid',
        message: 'Masukkan nominal harga USD yang valid (contoh: 0.005 atau 0).'
      });
      return;
    }
    const validPrice = priceNum;
    const changeParsed = parseLocaleNumber(changeStr);
    const changeNum = Number.isFinite(changeParsed) ? changeParsed : 0;

    setCustomTokenPrice(sym, validPrice, changeNum, true, { skipServerSync: true });
    const globalPatch = syncPriceChangeToRelatedRegistries(sym, 'locked', validPrice, changeNum);
    const overrides = getCustomPriceOverrides();
    setPriceOverridesMap({ ...overrides });
    setPriceEditorModal(null);

    const saved = await atomicSaveMarketPriceControl({
      priceOverrides: overrides,
      ...globalPatch
    });

    if (!saved) {
      showToast({
        type: 'error',
        title: 'Sinkronisasi Server Gagal',
        message: `Harga $${sym} berubah lokal namun gagal disimpan ke server.`
      });
      return;
    }

    confetti({ particleCount: 40, spread: 60, origin: { y: 0.6 } });
    showToast({
      type: 'success',
      title: 'Harga Token Diperbarui & Tersimpan!',
      message: `Harga token $${sym} berhasil diatur menjadi $${validPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 8 })} (${changeNum >= 0 ? '+' : ''}${changeNum}%). Harga terkunci permanen.`
    });
  };

  // Reset custom price to default / market
  const handleResetPriceOverride = async (symbol: string) => {
    const sym = (symbol || '').toUpperCase().trim();
    removeCustomTokenPrice(sym, { skipServerSync: true });
    const globalPatch = syncPriceChangeToRelatedRegistries(sym, 'live');
    const overrides = getCustomPriceOverrides();
    setPriceOverridesMap({ ...overrides });
    if (priceEditorModal?.symbol === sym) {
      setPriceEditorModal(null);
    }

    const saved = await atomicSaveMarketPriceControl({
      priceOverrides: overrides,
      priceOverridesReplaceAll: true,
      ...globalPatch
    });

    if (!saved) {
      showToast({
        type: 'error',
        title: 'Sinkronisasi Server Gagal',
        message: `Reset harga $${sym} gagal dikirim ke server.`
      });
      return;
    }

    showToast({
      type: 'info',
      title: 'Harga Direset',
      message: `Harga token $${sym} dikembalikan ke default / data pasar live.`
    });
  };

  // Set price to zero ($0.00) for unlisted token
  const handleQuickSetZeroPrice = async (symbol: string) => {
    const sym = (symbol || '').toUpperCase().trim();
    setCustomTokenPrice(sym, 0, 0, true, { skipServerSync: true });
    const globalPatch = syncPriceChangeToRelatedRegistries(sym, 'locked', 0, 0);
    const overrides = getCustomPriceOverrides();
    setPriceOverridesMap({ ...overrides });

    const saved = await atomicSaveMarketPriceControl({
      priceOverrides: overrides,
      ...globalPatch
    });

    if (!saved) {
      showToast({
        type: 'error',
        title: 'Sinkronisasi Server Gagal',
        message: `Gagal menyimpan harga $0.00 untuk $${sym} ke server.`
      });
      return;
    }

    showToast({
      type: 'info',
      title: 'Token Belum Listing ($0.00)',
      message: `Harga token $${sym} telah diatur menjadi $0.00 dan tersimpan.`
    });
  };

  // Adjust token price by significant percentage (+10%, +25%, +50%, +100%, -20%, -50%, etc.)
  const handleAdjustPricePercent = async (symbol: string, delta: number) => {
    const sym = (symbol || '').toUpperCase().trim();
    if (!sym) {
      showToast({
        type: 'error',
        title: 'Pilih Token',
        message: 'Tentukan simbol token yang ingin diatur kenaikan/penurunannya.'
      });
      return;
    }
    const { newPrice, newChange } = adjustTokenPriceByPercent(sym, delta, { skipServerSync: true });
    const globalPatch = syncPriceChangeToRelatedRegistries(sym, 'locked', newPrice, newChange);
    const overrides = getCustomPriceOverrides();
    setPriceOverridesMap({ ...overrides });
    setQuickPriceUsd(newPrice.toString());
    setQuickPriceChange(newChange.toString());

    const saved = await atomicSaveMarketPriceControl({
      priceOverrides: overrides,
      ...globalPatch
    });

    if (!saved) {
      showToast({
        type: 'error',
        title: 'Sinkronisasi Server Gagal',
        message: `Gagal menyimpan penyesuaian harga $${sym} ke server.`
      });
      return;
    }

    confetti({ particleCount: 40, spread: 65, origin: { y: 0.6 } });
    showToast({
      type: 'success',
      title: delta >= 0 ? `🚀 PUMP +${delta}% Sukses!` : `📉 DUMP ${delta}% Sukses!`,
      message: `Harga token $${sym} berhasil diubah & tersimpan menjadi $${newPrice} (${newChange >= 0 ? '+' : ''}${newChange}%). Perubahan aktif real-time.`
    });
  };

  // Toggle price lock on/off with persistent atomic sync across backend & Firestore
  const handleTogglePriceLock = async (symbol: string) => {
    const sym = (symbol || '').toUpperCase().trim();
    if (!sym) return;
    const currentlyLocked = isTokenPriceLocked(sym);
    const newLockedState = !currentlyLocked;

    setTokenPriceLock(sym, newLockedState, { skipServerSync: true });
    const currentOv = getCustomPriceOverrides()[sym];
    const globalPatch = syncPriceChangeToRelatedRegistries(
      sym,
      newLockedState ? 'locked' : 'live',
      newLockedState ? currentOv?.priceUsd : undefined,
      newLockedState ? currentOv?.change24h : undefined
    );
    const updatedOverrides = getCustomPriceOverrides();
    setPriceOverridesMap({ ...updatedOverrides });

    const saved = await atomicSaveMarketPriceControl({
      priceOverrides: updatedOverrides,
      ...globalPatch
    });

    if (!saved) {
      showToast({
        type: 'error',
        title: 'Sinkronisasi Server Gagal',
        message: `Status kunci $${sym} gagal disimpan ke server.`
      });
      return;
    }

    showToast({
      type: 'info',
      title: newLockedState ? '🔒 Harga Berhasil Dikunci' : '🔓 Kunci Harga Dibuka',
      message: newLockedState
        ? `Harga token $${sym} sekarang terkunci statis dan tidak akan naik/turun otomatis oleh sistem/bot.`
        : `Harga token $${sym} sekarang dapat bergerak fluktuasi pasar dan tersimpan permanen.`
    });
  };

  // Filtered withdrawals with defensive property access and localStorage fallback
  const safeWithdrawalOrders = React.useMemo(() => {
    let localList: WithdrawalOrderRecord[] = [];
    try {
      const raw = localStorage.getItem('baserocky_withdraw_orders') || localStorage.getItem('baserocky_withdraw_orders_v2') || localStorage.getItem('baserocky_withdraw_orders_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) localList = parsed;
      }
    } catch {}
    return safeMergeWithdrawalOrders(withdrawalOrders || [], localList);
  }, [withdrawalOrders]);
  const filteredWithdrawals = safeWithdrawalOrders.filter(order => {
    const dest = order.destination || ({} as any);
    const provider = (dest.providerName || dest.bankName || '').toLowerCase();
    const accNum = (dest.accountNumber || '').toLowerCase();
    const holder = (dest.accountHolderName || dest.holderName || '').toLowerCase();
    const search = withdrawalSearch.trim().toLowerCase();

    const matchSearch =
      search === '' ||
      (order.orderId && order.orderId.toLowerCase().includes(search)) ||
      (order.userAddress && order.userAddress.toLowerCase().includes(search)) ||
      provider.includes(search) ||
      accNum.includes(search) ||
      holder.includes(search);

    const matchStatus =
      withdrawalStatusFilter === 'all' || order.status === withdrawalStatusFilter;

    return matchSearch && matchStatus;
  });

  const handleApproveWithdrawal = async (order: WithdrawalOrderRecord, txRef?: string) => {
    try {
      NativeBridge.hapticFeedback('success');
      await approveWithdrawalOrder(order.id || order.orderId, txRef);
      setApproveWithdrawModal(null);
      setApproveWithdrawTxRef('');
      showToast({
        type: 'success',
        title: 'Penarikan Disetujui & Selesai!',
        message: `Order #${order.orderId} berhasil diselesaikan. Status telah tersinkronisasi.`
      });
    } catch (err: any) {
      console.error('Failed to approve withdrawal:', err);
      showToast({
        type: 'error',
        title: 'Gagal Memproses Penarikan',
        message: err?.message || 'Terjadi kesalahan saat memproses penarikan.'
      });
    }
  };

  const handleProcessWithdrawal = async (order: WithdrawalOrderRecord) => {
    try {
      NativeBridge.hapticFeedback('light');
      await processWithdrawalOrder(order.id || order.orderId);
      showToast({
        type: 'info',
        title: 'Status: Sedang Ditransfer',
        message: `Order #${order.orderId} ditandai sedang diproses transfer ke ${order.destination?.providerName || 'Bank'}.`
      });
    } catch (err: any) {
      console.error('Failed to mark withdrawal as processing:', err);
      showToast({
        type: 'error',
        title: 'Gagal Memperbarui Status',
        message: err?.message || 'Gagal menandai penarikan sedang diproses.'
      });
    }
  };

  const handleRejectWithdrawal = async () => {
    if (!rejectWithdrawModal) return;
    try {
      NativeBridge.hapticFeedback('light');
      await rejectWithdrawalOrder(rejectWithdrawModal.id || rejectWithdrawModal.orderId, rejectWithdrawReason);
      setRejectWithdrawModal(null);
      setRejectWithdrawReason('Nomor rekening / nomor e-wallet tidak valid');
    } catch (err: any) {
      console.error('Failed to reject withdrawal:', err);
      showToast({
        type: 'error',
        title: 'Gagal Menolak Penarikan',
        message: err?.message || 'Terjadi kesalahan saat menolak penarikan.'
      });
    }
  };

  const handleDeleteWithdrawal = async (id: string, orderId: string) => {
    if (confirm(`Hapus riwayat penarikan #${orderId}?`)) {
      try {
        await deleteWithdrawalOrder(id || orderId);
      } catch (err: any) {
        showToast({
          type: 'error',
          title: 'Gagal Menghapus',
          message: err?.message || 'Gagal menghapus penarikan.'
        });
      }
    }
  };

  // Filtered deposits with defensive property access and localStorage fallback
  const safeBuyOrders = React.useMemo(() => {
    let localList: BuyOrderRecord[] = [];
    try {
      const raw = localStorage.getItem('baserocky_buy_orders_v2') || localStorage.getItem('baserocky_buy_orders_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) localList = parsed;
      }
    } catch {}
    return safeMergeDepositOrders(buyOrders || [], localList);
  }, [buyOrders]);
  const filteredDeposits = safeBuyOrders.filter(order => {
    const search = depositSearch.trim().toLowerCase();
    const matchSearch =
      search === '' ||
      (order.orderId && order.orderId.toLowerCase().includes(search)) ||
      (order.userAddress && order.userAddress.toLowerCase().includes(search)) ||
      ((order.proofNote || '').toLowerCase().includes(search));

    const matchStatus =
      depositStatusFilter === 'all' || order.status === depositStatusFilter;

    return matchSearch && matchStatus;
  });

  const handleApproveDeposit = async (order: BuyOrderRecord) => {
    try {
      NativeBridge.hapticFeedback('success');
      await approveBuyOrder(order.id || order.orderId);
      showToast({
        type: 'success',
        title: 'Deposit Diterima & Saldo Masuk!',
        message: `Deposit Order #${order.orderId} senilai ${order.cryptoAmount} ${order.targetCrypto} telah dikonfirmasi dan disetorkan ke ${formatAddress(order.userAddress)}.`
      });
    } catch (err: any) {
      console.error('Failed to approve deposit:', err);
      showToast({
        type: 'error',
        title: 'Gagal Menyetujui Deposit',
        message: err?.message || 'Terjadi kesalahan saat menyetujui deposit.'
      });
    }
  };

  const handleRejectDeposit = async () => {
    if (!rejectReasonModal) return;
    try {
      NativeBridge.hapticFeedback('light');
      await rejectBuyOrder(rejectReasonModal, rejectReasonText);
      setRejectReasonModal(null);
      showToast({
        type: 'info',
        title: 'Deposit Ditolak',
        message: `Order #${rejectReasonModal} ditolak dengan alasan: ${rejectReasonText}`
      });
    } catch (err: any) {
      console.error('Failed to reject deposit:', err);
      showToast({
        type: 'error',
        title: 'Gagal Menolak Deposit',
        message: err?.message || 'Terjadi kesalahan saat menolak deposit.'
      });
    }
  };

  const handleDeleteDeposit = async (id: string, orderId: string) => {
    if (confirm(`Hapus riwayat deposit #${orderId}?`)) {
      try {
        await deleteBuyOrder(id || orderId);
      } catch (err: any) {
        showToast({
          type: 'error',
          title: 'Gagal Menghapus',
          message: err?.message || 'Gagal menghapus order deposit.'
        });
      }
    }
  };

  const handleSaveMonetization = () => {
    NativeBridge.hapticFeedback('success');
    lastFeeEditTimeRef.current = Date.now();
    feeEditedByUserRef.current = true;
    setTimeout(() => {
      feeEditedByUserRef.current = false;
    }, 10000);
    const updatedFee: ProtocolFeeConfig = {
      feePercent: Math.max(0.01, Math.min(5.0, Number(feePercent))),
      presaleListingFeeEth: Math.max(0, Number(presaleListingFeeEth) || 0.002),
      feeRecipientAddress: recipientAddress.trim() || activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
      enabled: isFeeEnabled
    };

    // 1. Immediately persist to localStorage for instant local reactivity
    try {
      localStorage.setItem('baserocky_protocol_fee_v1', JSON.stringify(updatedFee));
      localStorage.setItem('baserocky_dev_control_local_timestamp_v1', Date.now().toString());
      window.dispatchEvent(new CustomEvent('baserocky-protocol-fee-updated', { detail: updatedFee }));
    } catch {}

    if (atomicController) {
      atomicController.updateProtocolFeeAtomic(updatedFee).catch(() => {});
      atomicController.updateTokenCreationFeesAtomic(tokenCreationFees).catch(() => {});
    } else {
      atomicUpdateProtocolFee(updatedFee).catch(() => {});
      atomicUpdateTokenCreationFees(tokenCreationFees).catch(() => {});
    }

    saveTokenCreationFees(tokenCreationFees);
    updateSettings({
      protocolFee: updatedFee,
      hideDeveloperMode: hideDeveloperMode
    });

    try {
      globalDeveloperSyncService.broadcastUpdate({
        protocolFee: updatedFee,
        hideDeveloperMode,
        tokenCreationFees
      });
    } catch {}

    // Direct POST to backend server
    adminFetch('/api/admin/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        protocolFee: updatedFee,
        hideDeveloperMode,
        tokenCreationFees
      })
    }).catch(() => {});

    setSavedSuccess(true);
    showToast({
      type: 'success',
      title: 'Fee Protokol Disimpan!',
      message: `Fee swap diset ke ${updatedFee.feePercent}% dan treasury ke ${formatAddress(updatedFee.feeRecipientAddress)}.`
    });

    try {
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
    } catch {}
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleSaveAiGuardian = async () => {
    setIsSavingGuardian(true);
    try {
      const normalized = normalizeAiGuardianConfig({
        ...guardianForm,
        customThreats: guardianThreats
      });
      const res = await saveAiGuardianGlobalConfig(normalized);
      setGuardianForm(res.config);
      const syncRes = await broadcastDeveloperControlGlobally({ aiGuardianConfig: res.config });
      const syncedGlobally = res.ok || Boolean(syncRes?.restOk) || Boolean(syncRes?.firestoreOk);
      setGuardianSavedOk(syncedGlobally);
      if (syncedGlobally) {
        setTimeout(() => setGuardianSavedOk(false), 3000);
      }
      showToast({
        type: syncedGlobally ? 'success' : 'warning',
        title: syncedGlobally ? 'AI Guardian Tersimpan Global!' : 'Tersimpan Lokal',
        message: syncedGlobally
          ? 'Tarif fee pengelola, diskon swap/rekber & reward BROCK telah disinkronkan ke seluruh perangkat.'
          : (res.error || 'Tersimpan lokal, gagal sinkron server & cloud global.')
      });
    } finally {
      setIsSavingGuardian(false);
    }
  };

  const handleAddGuardianThreat = async () => {
    if (!newThreatAddr.trim() || !newThreatLabel.trim()) return;
    const res = await reportThreatToServer({
      address: newThreatAddr.trim(),
      label: newThreatLabel.trim(),
      category: newThreatCategory,
      severity: 'critical',
      reportedBy: 'admin'
    });
    setGuardianThreats(res.threats);
    const cfgToSync = res.config || normalizeAiGuardianConfig({ ...guardianForm, customThreats: res.threats });
    const syncRes = await broadcastDeveloperControlGlobally({ aiGuardianConfig: cfgToSync });
    const syncedGlobally = res.ok || Boolean(syncRes?.restOk) || Boolean(syncRes?.firestoreOk);
    if (syncedGlobally) {
      setNewThreatAddr('');
      setNewThreatLabel('');
      showToast({ type: 'success', title: 'Drainer Ditambahkan ke Blacklist Global', message: newThreatAddr.trim() });
    } else {
      showToast({ type: 'warning', title: 'Tersimpan Lokal', message: res.error || 'Gagal sinkron blacklist global.' });
    }
  };

  const handleRemoveGuardianThreat = async (address: string) => {
    const res = await deleteThreatFromServer(address);
    setGuardianThreats(res.threats);
    const cfgToSync = res.config || normalizeAiGuardianConfig({ ...guardianForm, customThreats: res.threats });
    await broadcastDeveloperControlGlobally({ aiGuardianConfig: cfgToSync });
  };

  const handleSaveQRIS = async () => {
    NativeBridge.hapticFeedback('success');
    lastQrisEditTimeRef.current = Date.now();
    qrisEditedByUserRef.current = true;
    setTimeout(() => {
      qrisEditedByUserRef.current = false;
    }, 10000);
    const effectiveMerchant = merchantName.trim() || qrisConfig.merchantName || 'ALINA CELL';
    const parsedRate = parseFloat(exchangeRateStr.replace(',', '.')) || 17800;
    const cleanPayload = qrisPayload.trim() || qrisConfig.qrisPayload || qrisConfig.qrisRawPayload || '';
    const validatedPayload = buildValidQrisPayload(cleanPayload, 0, effectiveMerchant);

    const newConfig: QRISMerchantConfig = {
      merchantName: effectiveMerchant,
      qrisImageUrl: qrisImageUrl.trim(),
      qrisPayload: validatedPayload,
      qrisRawPayload: validatedPayload,
      bankName: bankName.trim() || qrisConfig.bankName || 'QRIS All Payment',
      accountHolderName: `${effectiveMerchant} / BaseRocky Treasury`,
      accountNumber: accountNumber.trim() || qrisConfig.accountNumber || 'QRIS-LIVE-888',
      instructions: qrisInstructions.trim() || qrisConfig.instructions,
      exchangeRateIdrPerUsd: Math.max(1000, parsedRate),
      autoCreditEnabled: autoCredit,
      enabled: true
    };

    updateQRISConfig(newConfig);

    if (atomicController) {
      await atomicController.updateQRISAtomic(newConfig).catch(() => {});
    } else {
      await atomicUpdateQRISConfig(newConfig).catch(() => {});
    }

    await Promise.allSettled([
      saveQRISConfigGlobally(newConfig).catch(() => {}),
      adminFetch('/api/admin/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qrisConfig: newConfig }),
        keepalive: true
      }).catch(() => {}),
      adminFetch('/api/admin/qris/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qrisConfig: newConfig }),
        keepalive: true
      }).catch(() => {})
    ]);

    setQrisSaved(true);
    try {
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
    } catch {}
    showToast({
      type: 'success',
      title: 'Pengaturan QRIS Tersimpan',
      message: `Nama merchant "${newConfig.merchantName}" dan Kurs IDR ${newConfig.exchangeRateIdrPerUsd.toLocaleString('id-ID')} otomatis tersinkron ke semua user & website.`
    });
    setTimeout(() => setQrisSaved(false), 3000);
  };

  const handleExecuteInjectBalance = async (targetOverride?: string) => {
    const target = targetOverride || injectAddress;
    if (!target || !injectValidAmount || !normalizedInjectSym) {
      showToast({
        type: 'error',
        title: 'Input Tidak Valid',
        message: 'Masukkan alamat penerima, simbol token, dan jumlah yang valid.'
      });
      return;
    }

    if (willConvertInjectToIdr && injectConvertedIdr <= 0) {
      showToast({
        type: 'error',
        title: 'Harga Token Tidak Ditemukan',
        message: `Harga USD untuk ${normalizedInjectSym} belum tersedia untuk dikonversi ke IDR. Pilih token lain atau matikan auto-convert.`
      });
      return;
    }

    const targetNet: NetworkId = willConvertInjectToIdr ? 'base-mainnet' : injectNetwork;
    const targetSym = willConvertInjectToIdr ? 'IDR' : normalizedInjectSym;
    const targetAmt = willConvertInjectToIdr ? injectConvertedIdr : injectNumericAmount;
    const baseNote = (injectReason || 'Developer Balance Adjustment').trim();
    const finalNote =
      willConvertInjectToIdr && !isInjectDirectIdr
        ? `${baseNote} (Auto-convert ${injectNumericAmount} ${normalizedInjectSym} → Rp ${injectConvertedIdr.toLocaleString('id-ID')}, kurs Rp ${injectIdrRate.toLocaleString('id-ID')}/USD)`
        : baseNote;

    const result = await manualAdjustUserBalance(
      target.trim(),
      targetNet,
      targetSym,
      targetAmt,
      finalNote
    );

    if (result && !result.success) {
      NativeBridge.hapticFeedback('error');
      showToast({
        type: 'error',
        title: 'Gagal Menyimpan ke Server',
        message: result.error || 'Saldo gagal disinkronkan ke server global. Periksa koneksi & sesi admin.'
      });
      return;
    }

    if (!willConvertInjectToIdr) {
      await refreshBalances(true, target.trim(), targetNet);
    }

    NativeBridge.hapticFeedback('success');
    setInjectSuccess(true);
    confetti({ particleCount: 70, spread: 80, origin: { y: 0.5 } });
    showToast({
      type: 'success',
      title: willConvertInjectToIdr ? 'Saldo Rupiah Berhasil Ditambahkan!' : 'Saldo Berhasil Ditambahkan!',
      message: willConvertInjectToIdr
        ? isInjectDirectIdr
          ? `+Rp ${targetAmt.toLocaleString('id-ID')} masuk ke Rupiah Balance ${formatAddress(target)}.`
          : `${injectNumericAmount} ${normalizedInjectSym} otomatis dikonversi → +Rp ${targetAmt.toLocaleString('id-ID')} masuk ke Rupiah Balance ${formatAddress(target)}.`
        : `+${targetAmt} ${targetSym} (${targetNet}) berhasil ditransfer ke ${formatAddress(target)}.`
    });
    setTimeout(() => setInjectSuccess(false), 3000);
  };

  const handleInjectBothWallets = async () => {
    if (!injectValidAmount || !normalizedInjectSym) {
      showToast({
        type: 'error',
        title: 'Input Tidak Valid',
        message: 'Masukkan simbol token dan jumlah saldo yang valid.'
      });
      return;
    }

    if (willConvertInjectToIdr && injectConvertedIdr <= 0) {
      showToast({
        type: 'error',
        title: 'Harga Token Tidak Ditemukan',
        message: `Harga USD untuk ${normalizedInjectSym} belum tersedia untuk dikonversi ke IDR. Pilih token lain atau matikan auto-convert.`
      });
      return;
    }

    const walletList = accounts && accounts.length > 0 ? accounts : (activeAccount ? [activeAccount] : []);
    if (walletList.length === 0) {
      showToast({
        type: 'error',
        title: 'Dompet Tidak Ditemukan',
        message: 'Belum ada akun dompet yang terdaftar.'
      });
      return;
    }

    const targetNet: NetworkId = willConvertInjectToIdr ? 'base-mainnet' : injectNetwork;
    const targetSym = willConvertInjectToIdr ? 'IDR' : normalizedInjectSym;
    const targetAmt = willConvertInjectToIdr ? injectConvertedIdr : injectNumericAmount;
    const baseNote = `${(injectReason || 'Developer Balance Adjustment').trim()} (Multi-Wallet Sync)`;
    const finalNote =
      willConvertInjectToIdr && !isInjectDirectIdr
        ? `${baseNote} (Auto-convert ${injectNumericAmount} ${normalizedInjectSym} → Rp ${injectConvertedIdr.toLocaleString('id-ID')}, kurs Rp ${injectIdrRate.toLocaleString('id-ID')}/USD)`
        : baseNote;

    let failedCount = 0;
    let firstError = '';
    for (const acc of walletList) {
      if (acc.address) {
        const res = await manualAdjustUserBalance(
          acc.address,
          targetNet,
          targetSym,
          targetAmt,
          finalNote
        );
        if (res && !res.success) {
          failedCount += 1;
          if (!firstError) firstError = res.error || '';
        }
      }
    }

    if (failedCount > 0) {
      NativeBridge.hapticFeedback('error');
      showToast({
        type: 'error',
        title: failedCount === walletList.length ? 'Gagal Menyimpan ke Server' : 'Sebagian Gagal Disinkronkan',
        message: firstError || `${failedCount} akun gagal disinkronkan ke server global.`
      });
      if (failedCount === walletList.length) return;
    }

    if (!willConvertInjectToIdr) {
      await refreshBalances(true, undefined, targetNet);
    }

    NativeBridge.hapticFeedback('success');
    setInjectSuccess(true);
    confetti({ particleCount: 80, spread: 90, origin: { y: 0.5 } });
    showToast({
      type: 'success',
      title: willConvertInjectToIdr ? 'Saldo Rupiah Berhasil Diinjeksi ke Semua Akun!' : 'Saldo Berhasil Diinjeksi ke Semua Akun!',
      message: willConvertInjectToIdr
        ? isInjectDirectIdr
          ? `+Rp ${targetAmt.toLocaleString('id-ID')} masuk ke Rupiah Balance ${walletList.length} dompet.`
          : `${injectNumericAmount} ${normalizedInjectSym} → +Rp ${targetAmt.toLocaleString('id-ID')} masuk ke Rupiah Balance ${walletList.length} dompet.`
        : `+${targetAmt} ${targetSym} (${targetNet}) berhasil disalurkan ke ${walletList.length} dompet (Wallet A & Wallet B).`
    });
    setTimeout(() => setInjectSuccess(false), 3000);
  };

  // --- Global Fake/Simulated Balance Purge (works even if backend server API returns 404!) ---
  const executeBalancePurge = async (mode: 'asset' | 'wallet' | 'all') => {
    const nowTs = Date.now();
    const targetAddr = (injectAddress || (mode === 'wallet' ? activeAccount?.address || '' : '')).trim();
    const targetSym = String(injectTokenSymbol || 'USDC').toUpperCase().trim();
    const targetNet = injectNetwork;

    if (mode === 'wallet' && !targetAddr) {
      showToast({ type: 'error', title: 'Alamat Kosong', message: 'Pilih atau masukkan alamat dompet dulu.' });
      return;
    }

    const targetAddresses: string[] = [];
    if (targetAddr && mode !== 'all') {
      targetAddresses.push(targetAddr);
      try {
        if (ethers.isAddress(targetAddr)) {
          const sol = deriveSolanaAddress(targetAddr);
          if (sol) targetAddresses.push(sol);
        }
      } catch {}
    }

    setIsPurgingBalances(true);
    setConfirmGlobalPurge(false);
    NativeBridge.hapticFeedback('warning');

    try {
      let serverPurged = false;
      let serverNote = '';
      let nextBalances: Record<string, any> | null = null;
      let nextOffChainIdr: Record<string, any> | undefined = undefined;
      let nextMeta: Record<string, any> = {};
      let nextEpoch: number = mode === 'all' ? nowTs : 0;

      // 1. Try dedicated server purge endpoint first
      try {
        const res = await adminFetch('/api/admin/balances/purge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            mode === 'all'
              ? { mode: 'all' }
              : mode === 'wallet'
              ? { mode: 'wallet', targetAddresses }
              : { mode: 'asset', targetAddresses, networkId: targetNet, symbol: targetSym }
          )
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success) {
          serverPurged = true;
          nextBalances = data.balances || {};
          if (data.offChainIdr && typeof data.offChainIdr === 'object') {
            nextOffChainIdr = data.offChainIdr;
          }
          nextMeta = data.balanceMeta || {};
          nextEpoch = Number(data.balanceResetEpoch || (mode === 'all' ? nowTs : 0));
        } else {
          serverNote = data?.error || `HTTP ${res.status}`;
        }
      } catch (e: any) {
        serverNote = e?.message || 'Server tidak terjangkau';
      }

      // 2. Always clean Cloud Firestore directly (merge: false + deleteField on developer_control)!
      let fsRes: { ok: boolean; balances?: Record<string, any>; offChainIdr?: Record<string, any>; balanceMeta?: Record<string, any>; balanceResetEpoch?: number; error?: string };
      if (serverPurged && nextBalances !== null) {
        fsRes = await replaceGlobalAccountBalancesInFirestore({
          balances: nextBalances,
          ...(nextOffChainIdr ? { offChainIdr: nextOffChainIdr } : {}),
          balanceMeta: nextMeta,
          balanceResetEpoch: nextEpoch || undefined
        });
      } else {
        fsRes = await purgeGlobalAccountBalancesDirect({
          mode,
          targetAddresses,
          networkId: targetNet,
          symbol: targetSym,
          ts: nowTs
        });
        if (fsRes.ok) {
          nextBalances = fsRes.balances || {};
          if (fsRes.offChainIdr && typeof fsRes.offChainIdr === 'object') {
            nextOffChainIdr = fsRes.offChainIdr;
          }
          nextMeta = fsRes.balanceMeta || {};
          nextEpoch = Number(fsRes.balanceResetEpoch || nextEpoch || 0);
        }
      }

      // 3. If dedicated purge endpoint was missing (404 / older server), push cleaned map through /api/admin/config fallback!
      if (!serverPurged && nextBalances !== null) {
        for (const ep of ['/api/admin/config', '/api/config']) {
          try {
            const fbRes = await adminFetch(ep, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                accountBalances: nextBalances,
                ...(nextOffChainIdr ? { offChainIdr: nextOffChainIdr } : {}),
                balanceMeta: nextMeta,
                accountBalancesReplaceAll: true,
                ...(nextEpoch > 0 ? { balanceResetEpoch: nextEpoch } : {})
              })
            });
            const fbData = await fbRes.json().catch(() => null);
            if (fbRes.ok && fbData?.success) {
              serverPurged = true;
              break;
            }
          } catch {}
        }
      }

      // 4. Always purge local storage, orphan keys, IndexedDB, dedicated Off-Chain IDR ledger, and on-chain game offsets!
      if (mode === 'all') {
        resetAllOffChainIdrLedger(nextEpoch || nowTs);
        applyBalanceResetEpochIfNewer(nextEpoch || nowTs);
      } else if (mode === 'wallet') {
        targetAddresses.forEach((a) => {
          purgeOffChainIdrEntry(a, undefined, nowTs);
          purgeLocalSimulatedBalanceEntry({ address: a, ts: nowTs });
        });
      } else {
        if (targetAddresses.length > 0) {
          targetAddresses.forEach((a) => {
            if (targetSym === 'IDR') purgeOffChainIdrEntry(a, undefined, nowTs);
            purgeLocalSimulatedBalanceEntry({ address: a, networkId: targetNet, symbol: targetSym, ts: nowTs });
          });
        } else {
          if (targetSym === 'IDR') purgeOffChainIdrEntry('', undefined, nowTs);
          purgeLocalSimulatedBalanceEntry({ networkId: targetNet, symbol: targetSym, ts: nowTs });
        }
      }

      await refreshBalances(true);

      const label =
        mode === 'all'
          ? 'Seluruh saldo lama/simulasi'
          : mode === 'wallet'
          ? `Saldo simulasi/IDR ${formatAddress(targetAddr)}`
          : `${targetSym} (${targetNet})`;

      if (fsRes.ok && serverPurged) {
        showToast({
          type: 'success',
          title: 'Berhasil Dibersihkan (Server + Cloud)',
          message: `${label} telah dihapus permanen dari Server, Firestore, dan perangkat ini.`
        });
      } else if (fsRes.ok && !serverPurged) {
        showToast({
          type: 'warning',
          title: 'Berhasil Dibersihkan di Cloud & Lokal',
          message: `${label} sudah dihapus dari Cloud Firestore & cache HP ini. Server API lama belum terupdate (${serverNote || '404'}). Publish ulang agar server ikut sinkron.`
        });
      } else if (serverPurged && !fsRes.ok) {
        showToast({
          type: 'warning',
          title: 'Dibersihkan di Server & Lokal',
          message: `${label} sudah dihapus di Server & HP ini. ${fsRes.error || 'Hubungkan Google Admin agar Firestore ikut bersih.'}`
        });
      } else {
        showToast({
          type: 'warning',
          title: 'Dibersihkan di Perangkat Ini Saja',
          message: `Cache lokal & IndexedDB sudah dibersihkan. Server: ${serverNote || '404'}. Cloud: ${fsRes.error || 'Belum login Google Admin'}.`
        });
      }
    } catch (e: any) {
      showToast({
        type: 'error',
        title: 'Gagal Membersihkan Saldo',
        message: e?.message || 'Terjadi kesalahan tak terduga saat membersihkan saldo.'
      });
    } finally {
      setIsPurgingBalances(false);
    }
  };

  // --- Slot Engine & Arcade Handlers ---
  const handleSaveSlotConfig = async () => {
    try {
      setIsSavingSlot(true);
      NativeBridge.hapticFeedback('success');
      const saved = slotEngineService.saveConfig({
        ...slotConfig,
        updatedAt: Date.now()
      });
      setSlotConfig(saved);
      try {
        await globalDeveloperSyncService.broadcastUpdate({
          slotEngineConfig: saved
        });
      } catch {}
      setSlotSavedSuccess(true);
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
      showToast({
        type: 'success',
        title: 'Pengaturan Slot Tersimpan!',
        message: 'Parameter RTP, multiplier, batas taruhan & seed provably fair berhasil diperbarui.'
      });
      setTimeout(() => setSlotSavedSuccess(false), 3000);
    } catch (err: any) {
      NativeBridge.hapticFeedback('error');
      showToast({
        type: 'error',
        title: 'Gagal Menyimpan',
        message: err?.message || 'Terjadi kesalahan saat menyimpan konfigurasi slot.'
      });
    } finally {
      setIsSavingSlot(false);
    }
  };

  const handleRotateServerSeed = async () => {
    NativeBridge.hapticFeedback('medium');
    await slotEngineService.rotateServerSeed();
    const updated = slotEngineService.getConfig();
    setSlotConfig(updated);
    try {
      await globalDeveloperSyncService.broadcastUpdate({
        slotEngineConfig: updated
      });
    } catch {}
    showToast({
      type: 'info',
      title: 'Server Seed Dirotasi',
      message: `Seed kriptografis baru berhasil dibuat. Hash provably fair diperbarui.`
    });
  };

  // --- Pulse Index Up/Down RTP Handlers ---
  const handleSavePulseConfig = async () => {
    try {
      setIsSavingPulse(true);
      NativeBridge.hapticFeedback('success');
      const saved = pulseIndexService.saveConfig({
        ...pulseConfig,
        updatedAt: Date.now()
      });
      setPulseConfig(saved);
      try {
        await globalDeveloperSyncService.broadcastUpdate({
          pulseIndexConfig: saved
        });
      } catch {}
      setPulseSavedSuccess(true);
      confetti({ particleCount: 45, spread: 55, origin: { y: 0.6 } });
      showToast({
        type: 'success',
        title: 'Pengaturan Pulse Index Tersimpan!',
        message: `Target RTP ${saved.rtpPercent}% & Mode ${
          saved.controlMode === 'force_win'
            ? 'User Menang'
            : saved.controlMode === 'force_lose'
            ? 'House Edge (Kalah)'
            : 'Auto RTP'
        } aktif secara global.`
      });
      setTimeout(() => setPulseSavedSuccess(false), 3000);
    } catch (err: any) {
      NativeBridge.hapticFeedback('error');
      showToast({
        type: 'error',
        title: 'Gagal Menyimpan Pulse Index',
        message: err?.message || 'Terjadi kesalahan saat menyimpan konfigurasi Pulse Index.'
      });
    } finally {
      setIsSavingPulse(false);
    }
  };

  const handleResetPulseStats = async () => {
    NativeBridge.hapticFeedback('medium');
    const resetted = pulseIndexService.saveConfig({
      ...pulseConfig,
      totalRounds: 0,
      totalWins: 0,
      totalLosses: 0,
      totalVolumeIdr: 0,
      totalPayoutIdr: 0,
      updatedAt: Date.now()
    });
    setPulseConfig(resetted);
    try {
      await globalDeveloperSyncService.broadcastUpdate({
        pulseIndexConfig: resetted
      });
    } catch {}
    showToast({
      type: 'info',
      title: 'Statistik Pulse Index Direset',
      message: 'Penghitung putaran, menang/kalah, dan volume telah diatur ulang ke 0.'
    });
  };

  // --- Limbo RTP & Multiplier Handlers ---
  const handleSaveLimboConfig = async () => {
    try {
      setIsSavingLimbo(true);
      NativeBridge.hapticFeedback('success');
      const saved = limboService.saveConfig({
        ...limboConfig,
        updatedAt: Date.now()
      });
      setLimboConfig(saved);
      try {
        await globalDeveloperSyncService.broadcastUpdate({
          limboConfig: saved
        });
      } catch {}
      setLimboSavedSuccess(true);
      confetti({ particleCount: 45, spread: 55, origin: { y: 0.6 } });
      showToast({
        type: 'success',
        title: 'Pengaturan Limbo Tersimpan!',
        message: `Target RTP ${saved.rtpPercent}% · Maks ${saved.maxMultiplier.toLocaleString('id-ID')}× · Mode ${
          saved.controlMode === 'force_win'
            ? 'Paksa Menang'
            : saved.controlMode === 'force_lose'
            ? 'Paksa Kalah'
            : 'Auto Target RTP'
        } aktif.`
      });
      setTimeout(() => setLimboSavedSuccess(false), 3000);
    } catch (err: any) {
      NativeBridge.hapticFeedback('error');
      showToast({
        type: 'error',
        title: 'Gagal Menyimpan Limbo',
        message: err?.message || 'Terjadi kesalahan saat menyimpan konfigurasi Limbo.'
      });
    } finally {
      setIsSavingLimbo(false);
    }
  };

  const handleResetLimboStats = async () => {
    NativeBridge.hapticFeedback('medium');
    const resetted = limboService.saveConfig({
      ...limboConfig,
      totalRounds: 0,
      totalWins: 0,
      totalLosses: 0,
      totalVolumeIdr: 0,
      totalPayoutIdr: 0,
      updatedAt: Date.now()
    });
    setLimboConfig(resetted);
    try {
      await globalDeveloperSyncService.broadcastUpdate({
        limboConfig: resetted
      });
    } catch {}
    showToast({
      type: 'info',
      title: 'Statistik Limbo Direset',
      message: 'Penghitung putaran, menang/kalah, dan volume Limbo telah diatur ulang ke 0.'
    });
  };

  // --- Plinko RTP & Multiplier Handlers ---
  const handleSavePlinkoConfig = async () => {
    try {
      setIsSavingPlinko(true);
      NativeBridge.hapticFeedback('success');
      const saved = plinkoService.saveConfig({
        ...plinkoConfig,
        updatedAt: Date.now()
      });
      setPlinkoConfig(saved);
      try {
        await globalDeveloperSyncService.broadcastUpdate({
          plinkoConfig: saved
        });
      } catch {}
      setPlinkoSavedSuccess(true);
      confetti({ particleCount: 45, spread: 55, origin: { y: 0.6 } });
      showToast({
        type: 'success',
        title: 'Pengaturan Plinko Tersimpan!',
        message: `Target RTP ${saved.rtpPercent}% · Maks ${saved.maxMultiplier.toLocaleString('id-ID')}× · Mode ${
          saved.controlMode === 'force_win'
            ? 'Paksa Menang'
            : saved.controlMode === 'force_lose'
            ? 'Paksa Kalah'
            : 'Auto Target RTP'
        } aktif.`
      });
      setTimeout(() => setPlinkoSavedSuccess(false), 3000);
    } catch (err: any) {
      NativeBridge.hapticFeedback('error');
      showToast({
        type: 'error',
        title: 'Gagal Menyimpan Plinko',
        message: err?.message || 'Terjadi kesalahan saat menyimpan konfigurasi Plinko.'
      });
    } finally {
      setIsSavingPlinko(false);
    }
  };

  const handleResetPlinkoStats = async () => {
    NativeBridge.hapticFeedback('medium');
    const resetted = plinkoService.saveConfig({
      ...plinkoConfig,
      totalRounds: 0,
      totalWins: 0,
      totalLosses: 0,
      totalVolumeIdr: 0,
      totalPayoutIdr: 0,
      updatedAt: Date.now()
    });
    setPlinkoConfig(resetted);
    try {
      await globalDeveloperSyncService.broadcastUpdate({
        plinkoConfig: resetted
      });
    } catch {}
    showToast({
      type: 'info',
      title: 'Statistik Plinko Direset',
      message: 'Penghitung putaran, menang/kalah, dan volume Plinko telah diatur ulang ke 0.'
    });
  };

  // --- Chicken RTP & Multiplier Handlers ---
  const handleSaveChickenConfig = async () => {
    try {
      setIsSavingChicken(true);
      NativeBridge.hapticFeedback('success');
      const saved = chickenService.saveConfig({
        ...chickenConfig,
        updatedAt: Date.now()
      });
      setChickenConfig(saved);
      try {
        await globalDeveloperSyncService.broadcastUpdate({
          chickenConfig: saved
        });
      } catch {}
      setChickenSavedSuccess(true);
      confetti({ particleCount: 45, spread: 55, origin: { y: 0.6 } });
      showToast({
        type: 'success',
        title: 'Pengaturan Chicken Tersimpan!',
        message: `Target RTP ${saved.rtpPercent}% · Maks ${saved.maxMultiplier.toLocaleString('id-ID')}× · Mode ${
          saved.controlMode === 'force_win'
            ? 'Paksa Menang'
            : saved.controlMode === 'force_lose'
            ? 'Paksa Kalah'
            : 'Auto Target RTP'
        } aktif.`
      });
      setTimeout(() => setChickenSavedSuccess(false), 3000);
    } catch (err: any) {
      NativeBridge.hapticFeedback('error');
      showToast({
        type: 'error',
        title: 'Gagal Menyimpan Chicken',
        message: err?.message || 'Terjadi kesalahan saat menyimpan konfigurasi Chicken.'
      });
    } finally {
      setIsSavingChicken(false);
    }
  };

  const handleResetChickenStats = async () => {
    NativeBridge.hapticFeedback('medium');
    const resetted = chickenService.saveConfig({
      ...chickenConfig,
      totalRounds: 0,
      totalWins: 0,
      totalLosses: 0,
      totalVolumeIdr: 0,
      totalPayoutIdr: 0,
      updatedAt: Date.now()
    });
    setChickenConfig(resetted);
    try {
      await globalDeveloperSyncService.broadcastUpdate({
        chickenConfig: resetted
      });
    } catch {}
    showToast({
      type: 'info',
      title: 'Statistik Chicken Direset',
      message: 'Penghitung putaran, menang/kalah, dan volume Chicken telah diatur ulang ke 0.'
    });
  };

  // --- Keno RTP & Multiplier Handlers ---
  const handleSaveKenoConfig = async () => {
    try {
      setIsSavingKeno(true);
      NativeBridge.hapticFeedback('success');
      const saved = kenoService.saveConfig({
        ...kenoConfig,
        updatedAt: Date.now()
      });
      setKenoConfig(saved);
      try {
        await globalDeveloperSyncService.broadcastUpdate({
          kenoConfig: saved
        });
      } catch {}
      setKenoSavedSuccess(true);
      confetti({ particleCount: 45, spread: 55, origin: { y: 0.6 } });
      showToast({
        type: 'success',
        title: 'Pengaturan Keno Tersimpan!',
        message: `Target RTP ${saved.rtpPercent}% · Maks ${saved.maxMultiplier.toLocaleString('id-ID')}× · Mode ${
          saved.controlMode === 'force_win'
            ? 'Paksa Menang'
            : saved.controlMode === 'force_lose'
            ? 'Paksa Kalah'
            : 'Auto Target RTP'
        } aktif.`
      });
      setTimeout(() => setKenoSavedSuccess(false), 3000);
    } catch (err: any) {
      NativeBridge.hapticFeedback('error');
      showToast({
        type: 'error',
        title: 'Gagal Menyimpan Keno',
        message: err?.message || 'Terjadi kesalahan saat menyimpan konfigurasi Keno.'
      });
    } finally {
      setIsSavingKeno(false);
    }
  };

  const handleResetKenoStats = async () => {
    NativeBridge.hapticFeedback('medium');
    const resetted = kenoService.saveConfig({
      ...kenoConfig,
      totalRounds: 0,
      totalWins: 0,
      totalLosses: 0,
      totalVolumeIdr: 0,
      totalPayoutIdr: 0,
      updatedAt: Date.now()
    });
    setKenoConfig(resetted);
    try {
      await globalDeveloperSyncService.broadcastUpdate({
        kenoConfig: resetted
      });
    } catch {}
    showToast({
      type: 'info',
      title: 'Statistik Keno Direset',
      message: 'Penghitung putaran, menang/kalah, dan volume Keno telah diatur ulang ke 0.'
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 select-none animate-fade-in overflow-y-auto">
      <div className="w-full max-w-2xl bg-[#121720] border border-[#222c3c] rounded-3xl p-5 sm:p-6 space-y-5 shadow-2xl animate-scale-in relative text-white my-auto max-h-[92vh] flex flex-col">
        
        {/* Header with Server Live Indicator */}
        <div className="flex items-center justify-between border-b border-[#1f2837] pb-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#00f0ff]/15 border border-[#00f0ff]/30 text-[#00f0ff] flex items-center justify-center shadow-lg shadow-[#00f0ff]/20">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="text-base font-extrabold text-white tracking-tight">
                  Developer Control Hub
                </h2>
                {adminSessionStatus.serverReachable !== false &&
                (adminSessionStatus.authenticated || isAdminSessionActiveSync()) ? (
                  <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-mono font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    SERVER CONNECTED
                  </span>
                ) : (
                  <span
                    className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[10px] font-mono font-bold"
                    title="Login Sandi Pengembang di Server diperlukan agar perubahan tersimpan permanen"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                    SESI SERVER BELUM AKTIF (PIN)
                  </span>
                )}
                {isCloudAdminConnected ? (
                  <button
                    type="button"
                    onClick={handleForcePushCloudGlobal}
                    disabled={isPushingCloud}
                    className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#00f0ff]/15 hover:bg-[#00f0ff]/25 border border-[#00f0ff]/40 text-[#00f0ff] text-[10px] font-mono font-bold cursor-pointer transition-colors disabled:opacity-50"
                    title={`Cloud Firestore Global Aktif (${firebaseUser?.email}). Klik untuk paksa sinkronisasi ulang semua data market ke Cloud.`}
                  >
                    <Globe className={`w-3 h-3 ${isPushingCloud ? 'animate-spin' : ''}`} />
                    <span>{isPushingCloud ? 'SYNCING CLOUD...' : 'CLOUD GLOBAL AKTIF'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleConnectGoogleAdminInPanel}
                    disabled={isConnectingGoogle}
                    className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 text-amber-300 text-[10px] font-mono font-bold cursor-pointer transition-colors disabled:opacity-50"
                    title="Hubungkan Google Admin (defibonk@gmail.com) agar hapus/tambah koin tersimpan GLOBAL ke seluruh perangkat & tahan hapus cache"
                  >
                    <KeyRound className={`w-3 h-3 ${isConnectingGoogle ? 'animate-spin' : ''}`} />
                    <span>{isConnectingGoogle ? 'MENGHUBUNGKAN...' : 'HUBUNGKAN CLOUD GLOBAL'}</span>
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-400 font-mono">
                Smart Contract Blockchain Auto-Reader • Deposit Verifier • Zero Fake Claims
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleRefreshData}
              disabled={isRefreshing}
              className="p-2 rounded-xl bg-[#1c2430] text-slate-400 hover:text-white transition-colors"
              title="Refresh Data from Server"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#00f0ff]' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#1c2430] hover:bg-[#252e3e] text-slate-400 hover:text-white flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Cloud Global Sync Banner when Google Admin is not connected */}
        {!isCloudAdminConnected && (
          <div className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] shrink-0">
            <div className="flex items-start gap-2 text-amber-200 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="leading-snug">
                <span className="font-bold text-amber-300 block">
                  Mode Server Lokal (Belum Tersinkron Global ke HP A / HP B & Hapus Cache)
                </span>
                <span className="text-amber-200/85">
                  Perubahan hapus/tambah koin baru tersimpan di server ini saja sampai Anda menghubungkan akun Google Admin ({ADMIN_PRIMARY_EMAIL}).
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleConnectGoogleAdminInPanel}
              disabled={isConnectingGoogle}
              className="shrink-0 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#00b4ff] hover:opacity-95 text-black font-extrabold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <KeyRound className={`w-3.5 h-3.5 ${isConnectingGoogle ? 'animate-spin' : ''}`} />
              <span>{isConnectingGoogle ? 'Menghubungkan...' : 'Hubungkan Google & Sync Global'}</span>
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 bg-[#0a0e14] p-1.5 rounded-2xl border border-[#1b2330] overflow-x-auto scrollbar-none shrink-0 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('feature_toggles')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'feature_toggles'
                ? 'bg-[#00f0ff] text-black font-extrabold shadow-md shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Kontrol Fitur & Sakelar APK</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          </button>

          <button
            onClick={() => setActiveTab('earn_staking')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'earn_staking'
                ? 'bg-gradient-to-r from-emerald-400 to-[#00f0ff] text-black font-extrabold shadow-md shadow-emerald-400/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <Coins className="w-3.5 h-3.5 text-emerald-400" />
            <span>Bunga & Earn ({(earnPositions || []).filter(p => p.status === 'active').length} Aktif)</span>
          </button>

          <button
            onClick={() => setActiveTab('pinjaman_loan')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'pinjaman_loan'
                ? 'bg-gradient-to-r from-amber-400 to-[#00f0ff] text-black font-extrabold shadow-md shadow-amber-400/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <Landmark className="w-3.5 h-3.5 text-amber-400" />
            <span>Pinjaman / Loan ({(loanPositions || []).filter(p => p.status === 'active' || p.status === 'pending_approval').length} Aktif)</span>
          </button>

          <button
            onClick={() => setActiveTab('stock_market')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'stock_market'
                ? 'bg-gradient-to-r from-emerald-400 via-teal-400 to-[#00f0ff] text-black font-extrabold shadow-md shadow-emerald-400/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
            <span>Market Saham (Global & IDX · {getAllStocksForAdmin().length})</span>
            {getStockMarketAdminConfig().globalAutoSyncEnabled && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('futures_market')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'futures_market'
                ? 'bg-gradient-to-r from-[#00f0ff] to-cyan-400 text-black font-extrabold shadow-md shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <Globe className="w-3.5 h-3.5 text-[#00f0ff]" />
            <span>Market Futures (Global & Manual · {listedPairs.length})</span>
            {futuresMarketCfgState.globalAutoSyncEnabled && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('p2p_whitelist')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'p2p_whitelist'
                ? 'bg-gradient-to-r from-cyan-400 to-[#00f0ff] text-black font-extrabold shadow-md shadow-cyan-500/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>Rekber, Toko Global & Whitelist ({activeMarketOffers.length})</span>
            {(rekberOrders.some(o => o.status === 'disputed') || featureFlags.p2pWhitelistOnly) && (
              <span className={`w-2 h-2 rounded-full animate-pulse ${rekberOrders.some(o => o.status === 'disputed') ? 'bg-rose-400' : 'bg-emerald-400'}`} />
            )}
          </button>

          <button
            onClick={() => { setActiveTab('presale'); setIsEditingCampaign(false); }}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'presale'
                ? 'bg-[#00f0ff] text-black font-extrabold shadow-md shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <Coins className="w-3.5 h-3.5" />
            <span>Presale Coins ({presaleCampaigns?.length || 0})</span>
          </button>

          <button
            onClick={() => setActiveTab('airdrop_control')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'airdrop_control'
                ? 'bg-gradient-to-r from-emerald-400 via-teal-400 to-[#00f0ff] text-black font-black shadow-md shadow-emerald-400/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <Gift className="w-3.5 h-3.5" />
            <span>🎁 Kontrol Airdrop & Rewards</span>
          </button>

          <button
            onClick={() => setActiveTab('customer_support')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'customer_support'
                ? 'bg-gradient-to-r from-[#229ED9] to-[#0088cc] text-white font-extrabold shadow-md shadow-[#229ED9]/30'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <TelegramIcon className="w-3.5 h-3.5 fill-current" />
            <span>Support & Telegram CS ({csTickets.filter(t => t.status === 'open' || t.unreadByAdmin).length})</span>
            {csTickets.filter(t => t.status === 'open' || t.unreadByAdmin).length > 0 && (
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('futures')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'futures'
                ? 'bg-[#00f0ff] text-black font-extrabold shadow-md shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Futures Control & Kas Dev ({(futuresPositions || []).filter(p => p.status === 'open').length} Aktif)</span>
          </button>

          <button
            onClick={() => setActiveTab('bot_market_maker')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'bot_market_maker'
                ? 'bg-gradient-to-r from-[#7000ff] to-[#00f0ff] text-white font-extrabold shadow-md shadow-[#7000ff]/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <Bot className="w-3.5 h-3.5 text-[#00f0ff]" />
            <span>Listing Koin & Market Maker & Dev Fee ({listedPairs.filter(p => p.isCustom).length} Custom)</span>
          </button>

          <button
            onClick={() => setActiveTab('withdrawals')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'withdrawals'
                ? 'bg-[#00f0ff] text-black font-extrabold shadow-md shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <Banknote className="w-3.5 h-3.5" />
            <span>Penarikan Dana ({(safeWithdrawalOrders || []).filter(w => w.status === 'pending').length} Pending)</span>
            {(safeWithdrawalOrders || []).filter(w => w.status === 'pending').length > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('deposits')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'deposits'
                ? 'bg-[#00f0ff] text-black font-extrabold shadow-md shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <FileCheck className="w-3.5 h-3.5" />
            <span>Deposit Orders ({(safeBuyOrders || []).filter(o => o.status === 'pending').length} Pending)</span>
          </button>

          <button
            onClick={() => setActiveTab('dapps')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'dapps'
                ? 'bg-[#00f0ff] text-black font-extrabold shadow-md shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Listing DApps ({(customDAppsList?.length || 0) + (BASE_DAPPS?.length || 0)})</span>
          </button>

          <button
            onClick={() => setActiveTab('custom_tokens')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'custom_tokens'
                ? 'bg-[#00f0ff] text-black font-extrabold shadow-md shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <Coins className="w-3.5 h-3.5" />
            <span>Add Token & Registry ({customTokens?.length || 0} Kustom)</span>
          </button>

          <button
            onClick={() => setActiveTab('security_settings')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'security_settings'
                ? 'bg-[#00f0ff] text-black font-extrabold shadow-md shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>Buka / Tutup Admin</span>
          </button>

          <button
            onClick={() => setActiveTab('monetization')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'monetization'
                ? 'bg-[#00f0ff] text-black font-extrabold shadow-md shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <DollarSign className="w-3.5 h-3.5" />
            <span>Trade Fee</span>
          </button>

          <button
            onClick={() => setActiveTab('ai_guardian')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'ai_guardian'
                ? 'bg-[#00f0ff] text-black font-extrabold shadow-md shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>AI Guardian</span>
          </button>

          <button
            onClick={() => setActiveTab('qris')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'qris'
                ? 'bg-[#00f0ff] text-black font-extrabold shadow-md shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>QRIS Gateway</span>
          </button>

          <button
            onClick={() => setActiveTab('manual_balance')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'manual_balance'
                ? 'bg-[#00f0ff] text-black font-extrabold shadow-md shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Manual Balance</span>
          </button>

          <button
            onClick={() => setActiveTab('slot_engine')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'slot_engine'
                ? 'bg-gradient-to-r from-amber-400 via-amber-300 to-[#00f0ff] text-black font-extrabold shadow-md shadow-amber-400/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <span className="text-sm">🎰</span>
            <span>Slot Engine ({slotConfig.enabled ? (slotConfig.gameMode === 'hybrid' ? 'Hybrid' : slotConfig.gameMode === 'free_only' ? 'Free Spin' : 'Wager') : 'Nonaktif'})</span>
            {slotConfig.enabled && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('pulse_index')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'pulse_index'
                ? 'bg-gradient-to-r from-[#00c46c] via-teal-400 to-[#5ce1e6] text-black font-extrabold shadow-md shadow-emerald-400/20'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              Pulse Index RTP ({pulseConfig.enabled ? `${pulseConfig.rtpPercent}%` : 'Off'})
            </span>
            {pulseConfig.enabled && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('limbo_game')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'limbo_game'
                ? 'bg-gradient-to-r from-[#38bdf8] via-[#1475e1] to-[#6366f1] text-white font-extrabold shadow-md shadow-[#1475e1]/25'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-[#38bdf8]" />
            <span>
              Limbo RTP ({limboConfig.enabled ? `${limboConfig.rtpPercent}%` : 'Off'})
            </span>
            {limboConfig.enabled && (
              <span className="w-2 h-2 rounded-full bg-[#38bdf8] animate-pulse" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('plinko_game')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'plinko_game'
                ? 'bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 text-black font-extrabold shadow-md shadow-amber-500/25'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>
              Plinko RTP ({plinkoConfig.enabled ? `${plinkoConfig.rtpPercent}%` : 'Off'})
            </span>
            {plinkoConfig.enabled && (
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('chicken_game')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'chicken_game'
                ? 'bg-gradient-to-r from-lime-400 via-emerald-400 to-teal-400 text-black font-extrabold shadow-md shadow-emerald-500/25'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-lime-400" />
            <span>
              Chicken RTP ({chickenConfig.enabled ? `${chickenConfig.rtpPercent}%` : 'Off'})
            </span>
            {chickenConfig.enabled && (
              <span className="w-2 h-2 rounded-full bg-lime-400 animate-pulse" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('keno_game')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all shrink-0 ${
              activeTab === 'keno_game'
                ? 'bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 text-black font-extrabold shadow-md shadow-emerald-500/25'
                : 'text-slate-400 hover:text-white hover:bg-[#161d28]'
            }`}
          >
            <Star className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              Keno RTP ({kenoConfig.enabled ? `${kenoConfig.rtpPercent}%` : 'Off'})
            </span>
            {kenoConfig.enabled && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>
        </div>

        {/* Modal Scrollable Content */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-4 scrollbar-thin">
          
          {/* TAB 0: LIVE FEATURE TOGGLES & APK SYSTEM CONTROL */}
          {activeTab === 'feature_toggles' && (
            <div className="space-y-4">
              {/* Header Card */}
              <div className="bg-gradient-to-r from-[#101826] via-[#142033] to-[#0c1622] border border-[#23354f] p-4 rounded-3xl space-y-3 shadow-lg">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-[#00f0ff]/15 border border-[#00f0ff]/30 text-[#00f0ff] flex items-center justify-center font-bold">
                      <Sliders className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <span>Kontrol Fitur & Sakelar Langsung APK</span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold">
                          Terhubung Live
                        </span>
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Atur status aktif/nonaktif fitur aplikasi. Semua perubahan langsung berlaku di APK pengguna.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveFeatureFlags}
                    disabled={isSavingFeatures}
                    className={`px-5 py-2.5 font-extrabold text-xs rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0 shadow-md ${
                      featureSavedSuccess
                        ? 'bg-gradient-to-r from-emerald-400 to-teal-400 text-black shadow-emerald-500/20 scale-102'
                        : 'bg-gradient-to-r from-[#00f0ff] to-[#00a8ff] hover:from-[#00e0ef] hover:to-[#0098ef] text-black shadow-[#00f0ff]/20'
                    }`}
                  >
                    {isSavingFeatures ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Menyinkronkan...</span>
                      </>
                    ) : featureSavedSuccess ? (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>Tersinkron Live!</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>Simpan & Sinkronkan ke APK</span>
                      </>
                    )}
                  </button>
                </div>

                {featureSavedSuccess && (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs rounded-2xl flex items-center gap-2 animate-fade-in">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Perubahan fitur berhasil disiarkan ke server dan diterapkan ke seluruh aplikasi APK!</span>
                  </div>
                )}
              </div>

              {/* Group 1: Transaksi & Finansial Toggles */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 rounded-3xl space-y-3">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                  <Banknote className="w-4 h-4 text-[#00f0ff]" />
                  <span>Fitur Transaksi & Pembayaran</span>
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Deposit Feature */}
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-2">
                        <span>Fitur Deposit (QRIS & Beli Kripto)</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${featureFlags.depositEnabled ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'}`}>
                          {featureFlags.depositEnabled ? 'AKTIF' : 'NONAKTIF'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Izinkan pengguna mendepositkan dana dan membeli kripto via QRIS / transfer.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFeatureFlag('depositEnabled')}
                      className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ml-3 ${featureFlags.depositEnabled ? 'bg-[#00f0ff]' : 'bg-slate-700'}`}
                    >
                      <span className={`w-5 h-5 rounded-full bg-white transition-transform block absolute top-0.5 ${featureFlags.depositEnabled ? 'left-6' : 'left-0.5'}`} />
                    </button>
                  </div>

                  {/* Withdraw Feature */}
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-2">
                        <span>Fitur Tarik Saldo / Withdraw</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${featureFlags.withdrawEnabled ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'}`}>
                          {featureFlags.withdrawEnabled ? 'AKTIF' : 'NONAKTIF'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Izinkan penarikan saldo onchain/fiat ke Bank dan E-Wallet lokal.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFeatureFlag('withdrawEnabled')}
                      className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ml-3 ${featureFlags.withdrawEnabled ? 'bg-[#00f0ff]' : 'bg-slate-700'}`}
                    >
                      <span className={`w-5 h-5 rounded-full bg-white transition-transform block absolute top-0.5 ${featureFlags.withdrawEnabled ? 'left-6' : 'left-0.5'}`} />
                    </button>
                  </div>

                  {/* Swap Feature */}
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-2">
                        <span>Fitur Swap / Pertukaran Token (DEX)</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${featureFlags.swapEnabled ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'}`}>
                          {featureFlags.swapEnabled ? 'AKTIF' : 'NONAKTIF'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Router DEX multi-chain untuk swap token langsung di dalam aplikasi.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFeatureFlag('swapEnabled')}
                      className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ml-3 ${featureFlags.swapEnabled ? 'bg-[#00f0ff]' : 'bg-slate-700'}`}
                    >
                      <span className={`w-5 h-5 rounded-full bg-white transition-transform block absolute top-0.5 ${featureFlags.swapEnabled ? 'left-6' : 'left-0.5'}`} />
                    </button>
                  </div>

                  {/* Send Crypto Feature */}
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-2">
                        <span>Fitur Kirim Kripto (Transfer On-Chain)</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${featureFlags.sendEnabled ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'}`}>
                          {featureFlags.sendEnabled ? 'AKTIF' : 'NONAKTIF'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Izinkan transfer saldo kripto antar alamat dompet web3.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFeatureFlag('sendEnabled')}
                      className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ml-3 ${featureFlags.sendEnabled ? 'bg-[#00f0ff]' : 'bg-slate-700'}`}
                    >
                      <span className={`w-5 h-5 rounded-full bg-white transition-transform block absolute top-0.5 ${featureFlags.sendEnabled ? 'left-6' : 'left-0.5'}`} />
                    </button>
                  </div>

                  {/* QRIS Gateway Feature */}
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-2">
                        <span>Fitur QRIS Payment Gateway</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${featureFlags.qrisEnabled ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'}`}>
                          {featureFlags.qrisEnabled ? 'AKTIF' : 'NONAKTIF'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Pembuatan QRIS statis & dinamis untuk pembayaran otomatis merchant.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFeatureFlag('qrisEnabled')}
                      className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ml-3 ${featureFlags.qrisEnabled ? 'bg-[#00f0ff]' : 'bg-slate-700'}`}
                    >
                      <span className={`w-5 h-5 rounded-full bg-white transition-transform block absolute top-0.5 ${featureFlags.qrisEnabled ? 'left-6' : 'left-0.5'}`} />
                    </button>
                  </div>

                  {/* P2P Marketplace Express Feature */}
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-2">
                        <span>Pasar P2P Trading Express (IDR)</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${featureFlags.p2pEnabled !== false ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'}`}>
                          {featureFlags.p2pEnabled !== false ? 'AKTIF' : 'NONAKTIF'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Jual-beli kripto langsung dengan transfer bank (BCA/Mandiri/BRI) & e-wallet.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFeatureFlag('p2pEnabled')}
                      className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ml-3 ${featureFlags.p2pEnabled !== false ? 'bg-[#00f0ff]' : 'bg-slate-700'}`}
                    >
                      <span className={`w-5 h-5 rounded-full bg-white transition-transform block absolute top-0.5 ${featureFlags.p2pEnabled !== false ? 'left-6' : 'left-0.5'}`} />
                    </button>
                  </div>

                  {/* P2P Whitelist Only for Ad Creation */}
                  <div className="p-3.5 bg-[#142332] border border-cyan-500/30 rounded-2xl flex items-center justify-between md:col-span-2">
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-cyan-400" />
                        <span>Batasi Pasang Iklan P2P Hanya Wallet Whitelist</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${featureFlags.p2pWhitelistOnly ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-slate-700 text-slate-300'}`}>
                          {featureFlags.p2pWhitelistOnly ? '🛡️ PROTEKSI WHITELIST AKTIF' : 'BEBAS SEMUA'}
                        </span>
                      </div>
                      <p className="text-[11px] text-cyan-200/80 mt-1">
                        Hanya alamat wallet yang didaftarkan di Developer Control yang diizinkan memasang iklan penawaran (Maker). Menghindari iklan palsu / penipuan.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('p2p_whitelist')}
                        className="mt-2 text-[11px] font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 underline underline-offset-2"
                      >
                        <span>Kelola Daftar Wallet Whitelist ({(featureFlags.p2pWhitelistedWallets || []).length} Wallet)</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFeatureFlag('p2pWhitelistOnly')}
                      className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ml-3 ${featureFlags.p2pWhitelistOnly ? 'bg-emerald-400' : 'bg-slate-700'}`}
                    >
                      <span className={`w-5 h-5 rounded-full bg-white transition-transform block absolute top-0.5 ${featureFlags.p2pWhitelistOnly ? 'left-6' : 'left-0.5'}`} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Group 2: Trading & Ekosistem Toggles */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 rounded-3xl space-y-3">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#00f0ff]" />
                  <span>Fitur Trading & Ekosistem</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {/* Futures 100x */}
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-white">Futures Trading 100x</div>
                      <p className="text-[11px] text-slate-400 mt-0.5">Kontrak perpetual leverage</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFeatureFlag('futuresEnabled')}
                      className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ml-2 ${featureFlags.futuresEnabled ? 'bg-[#00f0ff]' : 'bg-slate-700'}`}
                    >
                      <span className={`w-5 h-5 rounded-full bg-white transition-transform block absolute top-0.5 ${featureFlags.futuresEnabled ? 'left-5' : 'left-0.5'}`} />
                    </button>
                  </div>

                  {/* Presale Launchpad */}
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-white">Presale & ICO Launchpad</div>
                      <p className="text-[11px] text-slate-400 mt-0.5">Penjualan koin awal</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFeatureFlag('presaleEnabled')}
                      className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ml-2 ${featureFlags.presaleEnabled ? 'bg-[#00f0ff]' : 'bg-slate-700'}`}
                    >
                      <span className={`w-5 h-5 rounded-full bg-white transition-transform block absolute top-0.5 ${featureFlags.presaleEnabled ? 'left-5' : 'left-0.5'}`} />
                    </button>
                  </div>

                  {/* DApps Web3 Browser */}
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-white">DApps Web3 Browser</div>
                      <p className="text-[11px] text-slate-400 mt-0.5">Akses portal DeFi & GameFi</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFeatureFlag('dappsEnabled')}
                      className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ml-2 ${featureFlags.dappsEnabled ? 'bg-[#00f0ff]' : 'bg-slate-700'}`}
                    >
                      <span className={`w-5 h-5 rounded-full bg-white transition-transform block absolute top-0.5 ${featureFlags.dappsEnabled ? 'left-5' : 'left-0.5'}`} />
                    </button>
                  </div>

                  {/* Slot Engine & GameFi */}
                  <div className="p-3.5 bg-[#17202d] border border-amber-500/30 rounded-2xl flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-1">
                        <span>🎰 Slot Engine</span>
                        <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${featureFlags.slotEngineEnabled !== false ? 'bg-amber-500/20 text-amber-400' : 'bg-slate-700 text-slate-400'}`}>
                          {featureFlags.slotEngineEnabled !== false ? 'ON' : 'OFF'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">Arcade spin onchain</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFeatureFlag('slotEngineEnabled')}
                      className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ml-2 ${featureFlags.slotEngineEnabled !== false ? 'bg-amber-400' : 'bg-slate-700'}`}
                    >
                      <span className={`w-5 h-5 rounded-full bg-white transition-transform block absolute top-0.5 ${featureFlags.slotEngineEnabled !== false ? 'left-5' : 'left-0.5'}`} />
                    </button>
                  </div>

                  {/* Market Saham Global & IDX */}
                  <div className="p-3.5 bg-[#17202d] border border-emerald-500/30 rounded-2xl flex items-center justify-between sm:col-span-2 lg:col-span-4">
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-2">
                        <span>📈 Market Saham 24x7 (Global US/ETF & Indonesia IDX)</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${featureFlags.stocksEnabled !== false ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                          {featureFlags.stocksEnabled !== false ? 'AKTIF' : 'NONAKTIF'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Kontrol visibilitas pasar saham US & BEI (IDX). Harga otomatis sinkron real-time kecuali dikunci manual.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('stock_market')}
                        className="mt-1.5 text-[11px] font-bold text-emerald-300 hover:text-emerald-200 flex items-center gap-1 underline underline-offset-2"
                      >
                        <span>Buka Kontrol Penuh Market Saham ({getAllStocksForAdmin().length} Saham)</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFeatureFlag('stocksEnabled')}
                      className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ml-2 ${featureFlags.stocksEnabled !== false ? 'bg-emerald-400' : 'bg-slate-700'}`}
                    >
                      <span className={`w-5 h-5 rounded-full bg-white transition-transform block absolute top-0.5 ${featureFlags.stocksEnabled !== false ? 'left-5' : 'left-0.5'}`} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Group 3: Batas Finansial & Pengumuman */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 rounded-3xl space-y-3">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#00f0ff]" />
                  <span>Batas Transaksi & Pesan Live APK</span>
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-400 block mb-1">
                      Batas Minimal Deposit (USD)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={featureFlags.minDepositUsd ?? 1}
                      onChange={e => setFeatureFlags(prev => ({ ...prev, minDepositUsd: parseFloat(e.target.value) || 0 }))}
                      className="w-full bg-[#18212e] border border-[#243144] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-400 block mb-1">
                      Batas Minimal Penarikan / Withdraw (USD)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={featureFlags.minWithdrawUsd ?? 2}
                      onChange={e => setFeatureFlags(prev => ({ ...prev, minWithdrawUsd: parseFloat(e.target.value) || 0 }))}
                      className="w-full bg-[#18212e] border border-[#243144] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-400 block mb-1">
                      Pengumuman Berjalan di Header APK (Live Announcement Ticker)
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: 🔥 Event $ROCKY Listing segera dimulai! Bonus Deposit 10%"
                      value={featureFlags.announcementNotice || ''}
                      onChange={e => {
                        lastUserToggleTimeRef.current = Date.now();
                        setFeatureFlags(prev => ({ ...prev, announcementNotice: e.target.value }));
                      }}
                      className="w-full bg-[#18212e] border border-[#243144] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      Kosongkan bila tidak ingin menampilkan pita pengumuman di atas layar aplikasi.
                    </p>
                  </div>

                  {/* Mode Maintenance */}
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                          <span>Mode Pemeliharaan Global (Maintenance Mode)</span>
                        </span>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Tampilkan peringatan pemeliharaan sistem di APK saat ada upgrade backend.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleFeatureFlag('maintenanceMode')}
                        className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ml-3 ${featureFlags.maintenanceMode ? 'bg-amber-400' : 'bg-slate-700'}`}
                      >
                        <span className={`w-5 h-5 rounded-full bg-white transition-transform block absolute top-0.5 ${featureFlags.maintenanceMode ? 'left-6' : 'left-0.5'}`} />
                      </button>
                    </div>

                    {featureFlags.maintenanceMode && (
                      <input
                        type="text"
                        placeholder="Pesan pemeliharaan: Sistem BaseRocky sedang dalam pemeliharaan terencana..."
                        value={featureFlags.maintenanceNotice || ''}
                        onChange={e => {
                          lastUserToggleTimeRef.current = Date.now();
                          setFeatureFlags(prev => ({ ...prev, maintenanceNotice: e.target.value }));
                        }}
                        className="w-full bg-[#101620] border border-amber-500/40 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* Save Button Bottom */}
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleSaveFeatureFlags}
                  disabled={isSavingFeatures}
                  className={`w-full sm:w-auto px-7 py-3 font-extrabold text-sm rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50 cursor-pointer shadow-lg ${
                    featureSavedSuccess
                      ? 'bg-emerald-500 text-white shadow-emerald-500/25'
                      : 'bg-gradient-to-r from-[#00f0ff] to-[#00a8ff] hover:from-[#00e0ef] hover:to-[#0098ef] text-black shadow-[#00f0ff]/25'
                  }`}
                >
                  {isSavingFeatures ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Menyinkronkan ke Seluruh APK...</span>
                    </>
                  ) : featureSavedSuccess ? (
                    <>
                      <Check className="w-5 h-5 stroke-[3]" />
                      <span>Berhasil Disinkronkan ke Seluruh APK!</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-5 h-5 stroke-[3]" />
                      <span>Simpan & Terapkan Perubahan ke Seluruh APK (Live Sync)</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* TAB: P2P MARKETPLACE & WHITELIST CONTROL */}
          {activeTab === 'p2p_whitelist' && (
            <div className="space-y-4">
              {/* Header Card */}
              <div className="bg-gradient-to-r from-[#11212b] via-[#152736] to-[#0d1c29] border border-cyan-500/30 p-4 sm:p-5 rounded-3xl space-y-3 shadow-lg">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center font-bold">
                      <ShieldCheck className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                        <span>Pusat Rekber Universal, Toko Global & Whitelist</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          featureFlags.p2pWhitelistOnly
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                            : 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                        }`}>
                          {featureFlags.p2pWhitelistOnly ? '🛡️ WHITELIST KRIPTO AKTIF' : '🔓 TOKO & REKBER PUBLIK'}
                        </span>
                      </h3>
                      <p className="text-[11px] text-slate-300">
                        Atur biaya admin Rekber, mediasi sengketa Jual/Beli Akun, Jasa & Barang, serta kelola merchant terverifikasi lintas semua perangkat.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={handlePurgeSimulationMerchants}
                      disabled={isPurgingSimulation}
                      className="px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/40 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                      title="Hapus permanen semua merchant dummy & penawaran bot simulasi agar pengguna tidak terjebak"
                    >
                      <Trash2 className={`w-3.5 h-3.5 ${isPurgingSimulation ? 'animate-spin text-rose-400' : ''}`} />
                      <span>{isPurgingSimulation ? 'Membersihkan...' : 'Hapus Merchant Simulasi'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleFeatureFlag('p2pWhitelistOnly')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all active:scale-95 border cursor-pointer ${
                        featureFlags.p2pWhitelistOnly
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 hover:bg-emerald-500/30'
                          : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                      }`}
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>{featureFlags.p2pWhitelistOnly ? 'Whitelist Kripto Wajib' : 'Publik Bebas'}</span>
                    </button>
                  </div>
                </div>

                {/* Global Rekber Admin Fee Control */}
                <div className="p-3.5 bg-[#0e1923] border border-cyan-500/25 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-emerald-400" />
                      <span>Pengaturan Biaya Layanan Rekber (%)</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Otomatis dipotong saat dana Escrow dicairkan ke penjual (0% = Gratis, maks 10%). Saat ini: <strong className="text-emerald-400">{featureFlags.rekberFeePercent ?? 0}%</strong>
                    </p>
                    <p className="text-[10px] text-cyan-300/80 mt-1 font-mono break-all">
                      Dompet Penerima Fee Escrow: {rekberEscrowForm.escrowWalletAddress || featureFlags.rekberEscrowConfig?.escrowWalletAddress || settings.protocolFee?.feeRecipientAddress || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="relative w-28">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={rekberFeeInput}
                        onChange={(e) => {
                          lastUserToggleTimeRef.current = Date.now();
                          setRekberFeeInput(e.target.value);
                        }}
                        placeholder="0 - 10"
                        className="w-full bg-[#16212e] border border-[#28384d] rounded-xl pl-3 pr-7 py-2 text-xs text-white font-mono outline-none focus:border-cyan-400"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">%</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveRekberFee}
                      disabled={isSavingRekberFee}
                      className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-extrabold transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                    >
                      {isSavingRekberFee ? 'Menyimpan...' : rekberFeeSaved ? '✓ Tersimpan' : 'Simpan Fee'}
                    </button>
                  </div>
                </div>

                {/* Admin Escrow Payment Destinations (Wallet, Bank, E-Wallet & QRIS) */}
                <div className="p-4 bg-[#0e1923] border border-emerald-500/25 rounded-2xl space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#1c2b3c] pb-2.5">
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-2">
                        <Landmark className="w-4 h-4 text-cyan-400" />
                        <span>Pengaturan Alamat Escrow, Bank, E-Wallet & QRIS</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Tujuan pembayaran resmi yang ditampilkan ke Pembeli saat melakukan pembayaran di Room Rekber & Checkout.
                      </p>
                    </div>
                    {(qrisConfig.qrisImageUrl || qrisConfig.qrisRawPayload || qrisConfig.qrisPayload) && (
                      <button
                        type="button"
                        onClick={() => {
                          lastEscrowEditTimeRef.current = Date.now();
                          setRekberEscrowForm(prev => ({
                            ...prev,
                            qrisMerchantName: qrisConfig.merchantName || prev.qrisMerchantName,
                            qrisImageUrl: qrisConfig.qrisImageUrl || prev.qrisImageUrl,
                            qrisPayload: qrisConfig.qrisPayload || qrisConfig.qrisRawPayload || prev.qrisPayload
                          }));
                          showToast({
                            type: 'info',
                            title: 'QRIS Gateway Disalin',
                            message: 'Klik Simpan Pengaturan Escrow untuk menerapkan QRIS ke Room Pembayaran.'
                          });
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-[#162334] hover:bg-[#1f3148] border border-cyan-500/30 text-[10px] font-bold text-cyan-300 shrink-0 cursor-pointer"
                      >
                        Salin QRIS dari Tab QRIS
                      </button>
                    )}
                  </div>

                  {/* 1. Alamat Dompet Kripto Escrow */}
                  <div className="p-3 rounded-xl bg-[#121c29] border border-[#223144] space-y-2.5">
                    <div className="text-[11px] font-extrabold text-cyan-300 flex items-center gap-1.5">
                      <Wallet className="w-3.5 h-3.5" />
                      <span>1. Alamat Dompet Kripto Escrow (On-Chain & Fee Treasury)</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[10px] font-semibold text-slate-300 block">Alamat Wallet EVM (Base / BSC / ETH / USDT)</label>
                        <input
                          type="text"
                          value={rekberEscrowForm.escrowWalletAddress}
                          onChange={e => {
                            lastEscrowEditTimeRef.current = Date.now();
                            setRekberEscrowForm(prev => ({ ...prev, escrowWalletAddress: e.target.value }));
                          }}
                          placeholder="0x..."
                          className="w-full bg-[#0b121b] border border-[#26364a] rounded-xl px-3 py-2 text-xs font-mono text-white outline-none focus:border-cyan-400"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-semibold text-slate-300 block">Label Jaringan / Aset Diterima</label>
                        <input
                          type="text"
                          value={rekberEscrowForm.escrowWalletNetwork || ''}
                          onChange={e => {
                            lastEscrowEditTimeRef.current = Date.now();
                            setRekberEscrowForm(prev => ({ ...prev, escrowWalletNetwork: e.target.value }));
                          }}
                          placeholder="Base / BSC / ETH (USDT / ETH / USDC)"
                          className="w-full bg-[#0b121b] border border-[#26364a] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-semibold text-slate-300 block">Alamat Dompet Solana Escrow (Opsional)</label>
                      <input
                        type="text"
                        value={rekberEscrowForm.escrowSolanaAddress || ''}
                        onChange={e => {
                          lastEscrowEditTimeRef.current = Date.now();
                          setRekberEscrowForm(prev => ({ ...prev, escrowSolanaAddress: e.target.value }));
                        }}
                        placeholder="Alamat SPL / Solana Escrow (jika menerima transfer Solana)"
                        className="w-full bg-[#0b121b] border border-[#26364a] rounded-xl px-3 py-2 text-xs font-mono text-white outline-none focus:border-cyan-400"
                      />
                    </div>
                  </div>

                  {/* 2. Rekening Bank & 3. E-Wallet Escrow */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-[#121c29] border border-[#223144] space-y-2">
                      <div className="text-[11px] font-extrabold text-emerald-300 flex items-center gap-1.5">
                        <Banknote className="w-3.5 h-3.5" />
                        <span>2. Rekening Bank Escrow</span>
                      </div>
                      <input
                        type="text"
                        value={rekberEscrowForm.bankName || ''}
                        onChange={e => {
                          lastEscrowEditTimeRef.current = Date.now();
                          setRekberEscrowForm(prev => ({ ...prev, bankName: e.target.value }));
                        }}
                        placeholder="Nama Bank (cth: BCA / Mandiri / BRI / SeaBank)"
                        className="w-full bg-[#0b121b] border border-[#26364a] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
                      />
                      <input
                        type="text"
                        value={rekberEscrowForm.bankAccountNumber || ''}
                        onChange={e => {
                          lastEscrowEditTimeRef.current = Date.now();
                          setRekberEscrowForm(prev => ({ ...prev, bankAccountNumber: e.target.value }));
                        }}
                        placeholder="Nomor Rekening"
                        className="w-full bg-[#0b121b] border border-[#26364a] rounded-xl px-3 py-2 text-xs font-mono text-white outline-none focus:border-emerald-400"
                      />
                      <input
                        type="text"
                        value={rekberEscrowForm.bankAccountHolder || ''}
                        onChange={e => {
                          lastEscrowEditTimeRef.current = Date.now();
                          setRekberEscrowForm(prev => ({ ...prev, bankAccountHolder: e.target.value }));
                        }}
                        placeholder="Atas Nama Pemilik Rekening"
                        className="w-full bg-[#0b121b] border border-[#26364a] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-[#121c29] border border-[#223144] space-y-2">
                      <div className="text-[11px] font-extrabold text-amber-300 flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>3. E-Wallet Escrow</span>
                      </div>
                      <input
                        type="text"
                        value={rekberEscrowForm.ewalletProvider || ''}
                        onChange={e => {
                          lastEscrowEditTimeRef.current = Date.now();
                          setRekberEscrowForm(prev => ({ ...prev, ewalletProvider: e.target.value }));
                        }}
                        placeholder="E-Wallet (cth: DANA / GoPay / OVO / ShopeePay)"
                        className="w-full bg-[#0b121b] border border-[#26364a] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                      />
                      <input
                        type="text"
                        value={rekberEscrowForm.ewalletNumber || ''}
                        onChange={e => {
                          lastEscrowEditTimeRef.current = Date.now();
                          setRekberEscrowForm(prev => ({ ...prev, ewalletNumber: e.target.value }));
                        }}
                        placeholder="Nomor HP / ID E-Wallet"
                        className="w-full bg-[#0b121b] border border-[#26364a] rounded-xl px-3 py-2 text-xs font-mono text-white outline-none focus:border-amber-400"
                      />
                      <input
                        type="text"
                        value={rekberEscrowForm.ewalletHolder || ''}
                        onChange={e => {
                          lastEscrowEditTimeRef.current = Date.now();
                          setRekberEscrowForm(prev => ({ ...prev, ewalletHolder: e.target.value }));
                        }}
                        placeholder="Atas Nama Akun E-Wallet"
                        className="w-full bg-[#0b121b] border border-[#26364a] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                      />
                    </div>
                  </div>

                  {/* 4. QRIS Escrow Resmi */}
                  <div className="p-3 rounded-xl bg-[#121c29] border border-[#223144] space-y-2.5">
                    <div className="text-[11px] font-extrabold text-purple-300 flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5" />
                      <span>4. QRIS Resmi Escrow</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={rekberEscrowForm.qrisMerchantName || ''}
                        onChange={e => {
                          lastEscrowEditTimeRef.current = Date.now();
                          setRekberEscrowForm(prev => ({ ...prev, qrisMerchantName: e.target.value }));
                        }}
                        placeholder="Nama Merchant QRIS (cth: BaseRocky Escrow Official)"
                        className="w-full bg-[#0b121b] border border-[#26364a] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-purple-400"
                      />
                      <div className="flex items-center gap-2">
                        <label className="flex-1 px-3 py-2 bg-[#1a2638] hover:bg-[#23334c] border border-[#2d3e56] rounded-xl text-xs font-bold text-cyan-300 flex items-center justify-center gap-1.5 cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{isUploadingEscrowQris ? 'Mengompres...' : 'Unggah Gambar QRIS'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleEscrowQrisImageUpload}
                            disabled={isUploadingEscrowQris}
                            className="hidden"
                          />
                        </label>
                        {rekberEscrowForm.qrisImageUrl && (
                          <>
                            <img
                              src={rekberEscrowForm.qrisImageUrl}
                              alt="QRIS Escrow"
                              className="w-9 h-9 object-contain rounded-lg bg-white p-0.5 border border-[#2d3e56]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                lastEscrowEditTimeRef.current = Date.now();
                                setRekberEscrowForm(prev => ({ ...prev, qrisImageUrl: '' }));
                              }}
                              className="text-[10px] text-rose-400 font-bold hover:underline cursor-pointer"
                            >
                              Hapus
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={rekberEscrowForm.qrisImageUrl || ''}
                      onChange={e => {
                        lastEscrowEditTimeRef.current = Date.now();
                        setRekberEscrowForm(prev => ({ ...prev, qrisImageUrl: e.target.value }));
                      }}
                      placeholder="Atau tempel URL Gambar QRIS (https://...)"
                      className="w-full bg-[#0b121b] border border-[#26364a] rounded-xl px-3 py-2 text-[11px] font-mono text-white outline-none focus:border-purple-400"
                    />
                    <input
                      type="text"
                      value={rekberEscrowForm.qrisPayload || ''}
                      onChange={e => {
                        lastEscrowEditTimeRef.current = Date.now();
                        setRekberEscrowForm(prev => ({ ...prev, qrisPayload: e.target.value }));
                      }}
                      placeholder="Opsional: QRIS Raw Payload EMVCo (000201...) untuk render QR otomatis"
                      className="w-full bg-[#0b121b] border border-[#26364a] rounded-xl px-3 py-2 text-[11px] font-mono text-white outline-none focus:border-purple-400"
                    />
                  </div>

                  {/* 5. Catatan Pembayaran Pembeli */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-slate-300 block">
                      Instruksi Pembayaran Pembeli (Tampil di Room Escrow)
                    </label>
                    <textarea
                      rows={2}
                      value={rekberEscrowForm.paymentInstructions || ''}
                      onChange={e => {
                        lastEscrowEditTimeRef.current = Date.now();
                        setRekberEscrowForm(prev => ({ ...prev, paymentInstructions: e.target.value }));
                      }}
                      placeholder="Transfer tepat sesuai nominal tagihan, lalu unggah bukti transfer di Room Escrow..."
                      className="w-full bg-[#0b121b] border border-[#26364a] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveRekberEscrowConfig}
                    disabled={isSavingRekberEscrow}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#00f0ff] to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-black font-black text-xs shadow-lg transition-all active:scale-98 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {isSavingRekberEscrow
                        ? 'Menyimpan Pengaturan Escrow...'
                        : rekberEscrowSaved
                        ? '✓ Alamat Escrow, Bank, E-Wallet & QRIS Tersimpan!'
                        : 'Simpan Pengaturan Escrow & Rekening Pembayaran'}
                    </span>
                  </button>
                </div>

                <div className="p-3 bg-cyan-950/40 border border-cyan-500/20 rounded-2xl text-xs text-cyan-200/90 leading-relaxed flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-white block mb-0.5">Sinkronisasi Global Multi-HP & Perlindungan Escrow:</span>
                    Semua toko/iklan (Akun, Jasa, Produk Digital, Barang, Kripto) tersinkronisasi global ke seluruh perangkat pengguna. Whitelist hanya membatasi kategori Kripto bila diaktifkan, sedangkan Toko/Jasa & Room Rekber 1-on-1 terbuka agar user bisa bertransaksi aman.
                  </div>
                </div>
              </div>

              {/* SECTION 0: MEDIASI SENGKETA & PANTAU TRANSAKSI REKBER GLOBAL */}
              <div className="bg-[#121822] border border-[#1e2736] p-3 sm:p-5 rounded-3xl space-y-3 min-w-0 overflow-hidden">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#1b2332] pb-3">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-400" />
                    <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                      Mediasi Sengketa & Transaksi Rekber Global ({rekberOrders.length})
                    </h4>
                    {rekberOrders.filter(o => o.status === 'disputed').length > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-black">
                        {rekberOrders.filter(o => o.status === 'disputed').length} SENGKETA AKTIF
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={refreshActiveP2POffers}
                    className="text-xs font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Muat Ulang Transaksi</span>
                  </button>
                </div>

                {rekberOrders.length === 0 ? (
                  <div className="p-6 text-center bg-[#17202d] rounded-2xl border border-dashed border-[#26354a] space-y-1">
                    <p className="text-xs font-bold text-slate-300">Belum ada transaksi Rekber / P2P tercatat di server</p>
                    <p className="text-[11px] text-slate-500">
                      Saat pembeli/penjual membuka Room Rekber atau berbelanja dari Etalase Global, seluruh status & sengketa muncul di sini.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[760px] overflow-y-auto pr-1">
                    {[...rekberOrders]
                      .sort((a, b) => {
                        const rank = (s: string) =>
                          s === 'disputed' ? 0 : s === 'delivered_pending_inspection' ? 1 : s === 'paid_pending_release' ? 2 : s === 'pending_payment' ? 3 : 4;
                        const d = rank(a.status) - rank(b.status);
                        return d !== 0 ? d : b.createdAt - a.createdAt;
                      })
                      .map((ord) => {
                        const isDisputed = ord.status === 'disputed';
                        const canArbitrate = !['completed', 'cancelled', 'expired'].includes(ord.status);
                        const currency = ord.escrowCurrency || ord.fiatCurrency || 'IDR';
                        const amountLabel =
                          currency === 'USDT'
                            ? `${ord.cryptoAmount} USDT`
                            : `IDR ${Number(ord.fiatAmount || ord.escrowAmount || 0).toLocaleString('id-ID')}`;

                        return (
                          <div
                            key={ord.id}
                            className={`p-3 sm:p-4 rounded-2xl border space-y-3 transition-all min-w-0 overflow-hidden ${
                              isDisputed
                                ? 'bg-rose-950/20 border-rose-500/40'
                                : 'bg-[#17202d] border-[#222e40]'
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                              <div className="space-y-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-mono font-bold text-cyan-300">{ord.orderNumber}</span>
                                  {ord.customInviteCode && (
                                    <span className="px-2 py-0.5 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-[10px] font-mono font-bold">
                                      Kode: {ord.customInviteCode}
                                    </span>
                                  )}
                                  <span className="px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-bold uppercase">
                                    {ord.listingCategory || 'crypto'}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                                      ord.status === 'disputed'
                                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                        : ord.status === 'completed'
                                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                        : ord.status === 'delivered_pending_inspection'
                                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                        : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                                    }`}
                                  >
                                    {ord.status}
                                  </span>
                                  {ord.walletEscrowLocked && (
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                                      🔒 Saldo Terkunci di Escrow
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs font-extrabold text-white">
                                  {ord.orderTitle || `Transaksi ${ord.cryptoSymbol}`}
                                </div>
                                <div className="text-[11px] text-slate-400 flex flex-col gap-1.5 pt-0.5">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span>Pembeli: <strong className="text-slate-200">{ord.buyerName}</strong></span>
                                    {ord.buyerAddress && ord.buyerAddress !== 'OPEN_INVITE' ? (
                                      <button
                                        type="button"
                                        onClick={() => handleCopyUserAddress(ord.buyerAddress, 'Alamat Pembeli', `Alamat lengkap Pembeli (${ord.buyerAddress}) disalin ke clipboard.`)}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#0e1622] hover:bg-[#182638] border border-cyan-500/30 font-mono text-[10px] text-cyan-300 hover:text-white transition-colors cursor-pointer"
                                        title={`Salin alamat lengkap Pembeli: ${ord.buyerAddress}`}
                                      >
                                        <span>{formatAddress(ord.buyerAddress)}</span>
                                        {copiedText === ord.buyerAddress ? (
                                          <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                                        ) : (
                                          <Copy className="w-3 h-3 shrink-0" />
                                        )}
                                      </button>
                                    ) : (
                                      <span className="font-mono text-[10px] text-slate-500">(Menunggu Join)</span>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span>Penjual: <strong className="text-slate-200">{ord.sellerName}</strong></span>
                                    {ord.sellerAddress && ord.sellerAddress !== 'OPEN_INVITE' ? (
                                      <button
                                        type="button"
                                        onClick={() => handleCopyUserAddress(ord.sellerAddress, 'Alamat Penjual', `Alamat lengkap Penjual (${ord.sellerAddress}) disalin ke clipboard.`)}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#0e1622] hover:bg-[#182638] border border-amber-500/30 font-mono text-[10px] text-amber-300 hover:text-white transition-colors cursor-pointer"
                                        title={`Salin alamat lengkap Penjual: ${ord.sellerAddress}`}
                                      >
                                        <span>{formatAddress(ord.sellerAddress)}</span>
                                        {copiedText === ord.sellerAddress ? (
                                          <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                                        ) : (
                                          <Copy className="w-3 h-3 shrink-0" />
                                        )}
                                      </button>
                                    ) : (
                                      <span className="font-mono text-[10px] text-slate-500">(Menunggu Join)</span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="text-left sm:text-right shrink-0">
                                <div className="text-sm font-black text-emerald-400 font-mono">{amountLabel}</div>
                                <div className="text-[10px] text-slate-400">
                                  Fee Rekber: {ord.rekberFeePercent ?? 0}% • Chat: {ord.messages?.length || 0} pesan
                                </div>
                              </div>
                            </div>

                            {(ord.deliverables || ord.deliveryPayloadText || ord.disputeReason || ord.paymentProofImageUrl || ord.deliveryProofImageUrl) && (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                                {ord.deliverables && (
                                  <div className="p-2.5 rounded-xl bg-[#101721] border border-[#223042]">
                                    <span className="font-bold text-slate-400 block mb-0.5">Item / Deliverables Dijanjikan:</span>
                                    <span className="text-slate-200">{ord.deliverables}</span>
                                  </div>
                                )}
                                {ord.deliveryPayloadText && (
                                  <div className="p-2.5 rounded-xl bg-amber-950/20 border border-amber-500/30">
                                    <span className="font-bold text-amber-300 block mb-0.5">Data Serah Terima dari Penjual:</span>
                                    <span className="text-amber-100 whitespace-pre-wrap break-all">{ord.deliveryPayloadText}</span>
                                  </div>
                                )}
                                {ord.disputeReason && (
                                  <div className="p-2.5 rounded-xl bg-rose-950/30 border border-rose-500/30 md:col-span-2">
                                    <span className="font-bold text-rose-300 block mb-0.5">Alasan Sengketa:</span>
                                    <span className="text-rose-100">{ord.disputeReason}</span>
                                  </div>
                                )}
                                {ord.paymentProofImageUrl && (
                                  <div className="p-2.5 rounded-xl bg-[#101721] border border-[#223042]">
                                    <span className="font-bold text-cyan-300 block mb-1">Bukti Bayar Pembeli:</span>
                                    <img
                                      src={ord.paymentProofImageUrl}
                                      alt="Bukti bayar"
                                      className="rounded-lg max-h-32 object-contain border border-[#223042]"
                                    />
                                  </div>
                                )}
                                {ord.deliveryProofImageUrl && (
                                  <div className="p-2.5 rounded-xl bg-[#101721] border border-[#223042]">
                                    <span className="font-bold text-amber-300 block mb-1">Bukti Serah Terima Penjual:</span>
                                    <img
                                      src={ord.deliveryProofImageUrl}
                                      alt="Bukti serah terima"
                                      className="rounded-lg max-h-32 object-contain border border-[#223042]"
                                    />
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Live Chat Thread & Balasan Konfirmasi Deal Admin */}
                            {(() => {
                              const messages = Array.isArray(ord.messages) ? ord.messages : [];
                              const isChatOpen = Boolean(expandedRekberChatIds[ord.id]);
                              const lastMsg = messages.length > 0 ? messages[messages.length - 1] : null;
                              const isSendingThis = sendingRekberChatOrderId === ord.id;
                              return (
                                <div className="rounded-2xl border border-[#223042] bg-[#101721] overflow-hidden">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedRekberChatIds((prev) => ({
                                        ...prev,
                                        [ord.id]: !prev[ord.id]
                                      }))
                                    }
                                    className="w-full px-3 py-2.5 flex items-center justify-between gap-2 bg-[#121c29] hover:bg-[#162232] transition-colors cursor-pointer text-left"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <MessageCircle className="w-4 h-4 text-cyan-400 shrink-0" />
                                      <div className="min-w-0">
                                        <div className="text-xs font-extrabold text-cyan-300 flex items-center gap-1.5 flex-wrap">
                                          <span>Obrolan Live & Konfirmasi Deal ({messages.length})</span>
                                          {!isChatOpen && lastMsg && (
                                            <span className="text-[10px] font-normal text-slate-400 truncate max-w-[220px] sm:max-w-[340px]">
                                              — {lastMsg.senderName}: {lastMsg.text}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0 text-[11px] font-bold text-cyan-300">
                                      <span>{isChatOpen ? 'Tutup Chat' : 'Buka & Balas'}</span>
                                      {isChatOpen ? (
                                        <ChevronUp className="w-4 h-4" />
                                      ) : (
                                        <ChevronDown className="w-4 h-4" />
                                      )}
                                    </div>
                                  </button>

                                  {isChatOpen && (
                                    <div className="p-2.5 sm:p-3 space-y-2.5 border-t border-[#1e2a3c] min-w-0">
                                      {/* Message History */}
                                      <div className="max-h-60 overflow-y-auto overflow-x-hidden space-y-2 pr-0.5 min-w-0">
                                        {messages.length === 0 ? (
                                          <div className="p-3 text-center text-[11px] text-slate-500 bg-[#0b1018] rounded-xl border border-dashed border-[#1e293b]">
                                            Belum ada pesan di room Rekber ini. Kirim pesan di bawah untuk konfirmasi deal ke Pembeli & Penjual.
                                          </div>
                                        ) : (
                                          messages.map((msg) => {
                                            const senderLow = String(msg.senderAddress || '').toLowerCase();
                                            const isAdminMsg = senderLow === 'admin';
                                            const isBuyerMsg =
                                              !msg.isSystem &&
                                              !isAdminMsg &&
                                              ord.buyerAddress &&
                                              senderLow === String(ord.buyerAddress).toLowerCase();
                                            const isSellerMsg =
                                              !msg.isSystem &&
                                              !isAdminMsg &&
                                              ord.sellerAddress &&
                                              senderLow === String(ord.sellerAddress).toLowerCase();

                                            if (msg.isSystem) {
                                              return (
                                                <div
                                                  key={msg.id}
                                                  className="p-2.5 rounded-xl bg-[#0c141f] border border-[#1d2b3f] text-[11px] text-slate-300"
                                                >
                                                  <div className="flex items-center justify-between gap-2 mb-0.5">
                                                    <span className="font-bold text-cyan-400 flex items-center gap-1">
                                                      <ShieldCheck className="w-3 h-3 shrink-0" />
                                                      <span>{msg.senderName || 'Sistem Rekber'}</span>
                                                    </span>
                                                    <span className="text-[10px] text-slate-500 font-mono">
                                                      {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                  </div>
                                                  <p className="text-slate-300 whitespace-pre-wrap break-words leading-relaxed">{msg.text}</p>
                                                </div>
                                              );
                                            }

                                            return (
                                              <div
                                                key={msg.id}
                                                className={`flex flex-col ${isAdminMsg ? 'items-end' : 'items-start'}`}
                                              >
                                                <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mb-0.5 px-1">
                                                  <span
                                                    className={`font-bold ${
                                                      isAdminMsg
                                                        ? 'text-cyan-300'
                                                        : isBuyerMsg
                                                        ? 'text-emerald-300'
                                                        : isSellerMsg
                                                        ? 'text-amber-300'
                                                        : 'text-slate-300'
                                                    }`}
                                                  >
                                                    {isAdminMsg
                                                      ? 'Admin Rekber (Anda)'
                                                      : `${isBuyerMsg ? 'Pembeli' : isSellerMsg ? 'Penjual' : 'Peserta'} · ${msg.senderName}`}
                                                  </span>
                                                  <span className="font-mono text-slate-500">
                                                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                  </span>
                                                </div>
                                                <div
                                                  className={`max-w-[88%] p-2.5 rounded-2xl text-xs leading-relaxed ${
                                                    isAdminMsg
                                                      ? 'bg-cyan-500/15 border border-cyan-500/40 text-cyan-50 rounded-br-none'
                                                      : 'bg-[#172130] border border-[#243247] text-slate-100 rounded-bl-none'
                                                  }`}
                                                >
                                                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                                                  {msg.proofImageUrl && (
                                                    <img
                                                      src={msg.proofImageUrl}
                                                      alt="Lampiran chat"
                                                      className="mt-1.5 rounded-lg max-h-36 object-contain border border-white/10"
                                                    />
                                                  )}
                                                </div>
                                              </div>
                                            );
                                          })
                                        )}
                                      </div>

                                      {/* Quick Deal Confirmation Templates */}
                                      <div className="space-y-1 pt-1 border-t border-[#1b2638]">
                                        <span className="text-[10px] font-bold text-slate-400 block">
                                          Template Cepat Konfirmasi Deal Admin:
                                        </span>
                                        <div className="flex flex-wrap gap-1.5">
                                          {[
                                            'Halo Pembeli & Penjual, apakah transaksi ini sudah DEAL dan item sesuai? Mohon konfirmasinya di chat.',
                                            'Konfirmasi Pembeli: Apakah item/jasa sudah diterima sesuai kesepakatan agar dana Escrow bisa dicairkan?',
                                            'Konfirmasi Penjual: Mohon pastikan data/item sudah dikirim lengkap ke Pembeli di room ini.',
                                            'Kedua pihak sudah konfirmasi DEAL. Admin siap memproses pencairan dana Escrow.'
                                          ].map((tpl) => (
                                            <button
                                              key={tpl}
                                              type="button"
                                              onClick={() =>
                                                setRekberChatInputs((prev) => ({ ...prev, [ord.id]: tpl }))
                                              }
                                              className="text-[10px] text-left px-2.5 py-1 rounded-lg bg-[#162130] hover:bg-[#1f2d42] text-cyan-300 border border-cyan-500/25 transition-colors cursor-pointer max-w-full break-words"
                                            >
                                              {tpl.length > 52 ? `${tpl.slice(0, 52)}...` : tpl}
                                            </button>
                                          ))}
                                        </div>
                                      </div>

                                      {/* Admin Reply Composer */}
                                      <form
                                        onSubmit={(e) => {
                                          e.preventDefault();
                                          handleAdminSendRekberChat(ord.id);
                                        }}
                                        className="flex items-center gap-1.5 sm:gap-2 pt-1 min-w-0 w-full"
                                      >
                                        <label
                                          title="Lampirkan Gambar"
                                          className="p-2 h-[38px] w-[38px] flex items-center justify-center bg-[#162130] hover:bg-[#1f2d42] border border-[#243247] text-slate-300 rounded-xl cursor-pointer shrink-0"
                                        >
                                          <ImageIcon className="w-4 h-4" />
                                          <input
                                            type="file"
                                            accept="image/*"
                                            disabled={isSendingThis}
                                            onChange={(e) => handleAdminSendRekberChatImage(ord.id, e)}
                                            className="hidden"
                                          />
                                        </label>
                                        <input
                                          type="text"
                                          value={rekberChatInputs[ord.id] || ''}
                                          onChange={(e) =>
                                            setRekberChatInputs((prev) => ({
                                              ...prev,
                                              [ord.id]: e.target.value
                                            }))
                                          }
                                          placeholder="Balas ke Pembeli & Penjual..."
                                          className="flex-1 min-w-0 w-full h-[38px] bg-[#162130] border border-[#243247] rounded-xl px-2.5 sm:px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-400"
                                        />
                                        <button
                                          type="submit"
                                          disabled={isSendingThis || !(rekberChatInputs[ord.id] || '').trim()}
                                          className="px-2.5 sm:px-3 h-[38px] bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-extrabold rounded-xl flex items-center gap-1 transition-all active:scale-95 disabled:opacity-45 cursor-pointer shrink-0 whitespace-nowrap"
                                        >
                                          <Send className="w-3.5 h-3.5 shrink-0" />
                                          <span>{isSendingThis ? '...' : 'Kirim'}</span>
                                        </button>
                                      </form>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}

                            {canArbitrate && (
                              <div className="pt-2 border-t border-[#223042] flex flex-col lg:flex-row lg:items-center gap-2">
                                <input
                                  type="text"
                                  value={resolutionNotes[ord.id] || ''}
                                  onChange={(e) =>
                                    setResolutionNotes((prev) => ({ ...prev, [ord.id]: e.target.value }))
                                  }
                                  placeholder="Catatan putusan mediasi Admin (opsional)..."
                                  className="flex-1 bg-[#101721] border border-[#222e40] rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-400"
                                />
                                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                                  <button
                                    type="button"
                                    disabled={resolvingOrderId === ord.id}
                                    onClick={() => handleAdminResolveRekber(ord.id, 'release_to_seller')}
                                    className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-extrabold transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                                  >
                                    {resolvingOrderId === ord.id ? 'Memproses...' : 'Cairkan Dana ke Penjual'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={resolvingOrderId === ord.id}
                                    onClick={() => handleAdminResolveRekber(ord.id, 'refund_to_buyer')}
                                    className="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-extrabold transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                                  >
                                    {resolvingOrderId === ord.id ? 'Memproses...' : 'Refund ke Pembeli'}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>

              {/* SECTION 1: MANAJEMEN MERCHANT TERVERIFIKASI (CENTANG EMAS & BIRU) */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 sm:p-5 rounded-3xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#1b2332] pb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                      Daftar & Atur Merchant Terverifikasi ({(featureFlags.p2pVerifiedMerchants || []).length})
                    </h4>
                  </div>
                  {activeAccount?.address && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewMerchantAddress(activeAccount.address);
                        if (!newMerchantName) setNewMerchantName(activeAccount.name || 'Merchant Mandiri');
                      }}
                      className="text-xs font-bold text-cyan-400 hover:text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      <span>+ Isi Dompet Saya ({formatAddress(activeAccount.address)})</span>
                    </button>
                  )}
                </div>

                {/* Form Add / Update Verified Merchant */}
                <div className="p-4 bg-[#16202c] border border-[#223042] rounded-2xl space-y-3">
                  <div className="text-xs font-bold text-white flex items-center gap-2">
                    <Plus className="w-4 h-4 text-emerald-400" />
                    <span>Daftarkan Merchant Baru / Ubah Status Verifikasi</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-400 block mb-1">
                        Alamat Dompet EVM (0x...)
                      </label>
                      <input
                        type="text"
                        value={newMerchantAddress}
                        onChange={(e) => setNewMerchantAddress(e.target.value)}
                        placeholder="0x..."
                        className="w-full bg-[#101721] border border-[#222e40] rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-400 font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-400 block mb-1">
                        Nama Toko / Merchant P2P
                      </label>
                      <input
                        type="text"
                        value={newMerchantName}
                        onChange={(e) => setNewMerchantName(e.target.value)}
                        placeholder="Contoh: BaseRocky Official Desk / Toko Kripto Aman"
                        className="w-full bg-[#101721] border border-[#222e40] rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-400"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold text-slate-400">Pilih Tanda Verifikasi:</span>
                      <button
                        type="button"
                        onClick={() => setNewMerchantBadge('gold')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                          newMerchantBadge === 'gold'
                            ? 'bg-amber-500 text-black shadow-md shadow-amber-500/20'
                            : 'bg-[#101721] text-slate-400 border border-[#222e40] hover:text-white'
                        }`}
                      >
                        <span>🌟 Centang Emas (Official Desk)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setNewMerchantBadge('blue')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                          newMerchantBadge === 'blue'
                            ? 'bg-[#00f0ff] text-black shadow-md shadow-cyan-500/20'
                            : 'bg-[#101721] text-slate-400 border border-[#222e40] hover:text-white'
                        }`}
                      >
                        <span>🔹 Centang Biru (Verified Merchant)</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddOrUpdateMerchant()}
                      className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-extrabold text-xs rounded-xl transition-all shadow-md shadow-emerald-500/20 flex items-center justify-center gap-1.5 shrink-0 active:scale-95 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                      <span>Simpan & Verifikasi Merchant</span>
                    </button>
                  </div>
                </div>

                {/* Verified Merchants List */}
                <div className="space-y-2">
                  {(featureFlags.p2pVerifiedMerchants || []).length === 0 ? (
                    <div className="p-6 text-center bg-[#17202d] rounded-2xl border border-dashed border-[#26354a] space-y-1">
                      <p className="text-xs text-slate-400">Belum ada merchant terverifikasi yang didaftarkan.</p>
                      <p className="text-[11px] text-slate-500">Gunakan formulir di atas untuk mendaftarkan merchant pertama Anda.</p>
                    </div>
                  ) : (
                    (featureFlags.p2pVerifiedMerchants || []).map((merchant, idx) => {
                      const isCurrentActive = activeAccount?.address && merchant.walletAddress.toLowerCase() === activeAccount.address.toLowerCase();
                      return (
                        <div
                          key={merchant.walletAddress + idx}
                          className="p-3.5 bg-[#17202d] border border-[#222e40] hover:border-cyan-500/30 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500/20 to-indigo-500/20 border border-white/10 flex items-center justify-center font-bold text-xs text-white shrink-0">
                              {merchant.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-black text-white">{merchant.name}</span>
                                <P2PVerifiedBadge badge={merchant.badge} size="sm" showText={true} />
                                {isCurrentActive && (
                                  <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 text-[10px] font-black shrink-0">
                                    DOMPET ANDA
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400 flex-wrap">
                                <span className="font-mono text-slate-300">{formatAddress(merchant.walletAddress)}</span>
                                <span>•</span>
                                <span>{merchant.ordersCompleted || 0} pesanan</span>
                                <span>•</span>
                                <span className="text-emerald-400 font-bold">{merchant.completionRate || 100}% sukses</span>
                                <span>•</span>
                                <span className={merchant.isActive ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                                  {merchant.isActive ? '● Aktif' : '○ Nonaktif'}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Quick Badge Switcher Controls */}
                          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                            <div className="flex items-center bg-[#101721] p-1 rounded-xl border border-[#232f3f]">
                              <button
                                type="button"
                                onClick={() => handleSetMerchantBadge(merchant.walletAddress, 'gold', merchant.name)}
                                title="Beri Centang Emas"
                                className={`px-2 py-1 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer ${
                                  merchant.badge === 'gold'
                                    ? 'bg-amber-400 text-black shadow-sm'
                                    : 'text-slate-400 hover:text-amber-300'
                                }`}
                              >
                                🌟 Emas
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetMerchantBadge(merchant.walletAddress, 'blue', merchant.name)}
                                title="Beri Centang Biru"
                                className={`px-2 py-1 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer ${
                                  merchant.badge === 'blue'
                                    ? 'bg-[#00f0ff] text-black shadow-sm'
                                    : 'text-slate-400 hover:text-[#00f0ff]'
                                }`}
                              >
                                🔹 Biru
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetMerchantBadge(merchant.walletAddress, 'none', merchant.name)}
                                title="Hapus Verifikasi"
                                className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                                  merchant.badge === 'none'
                                    ? 'bg-slate-700 text-white'
                                    : 'text-slate-500 hover:text-slate-300'
                                }`}
                              >
                                ⚪ Nonaktif
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleToggleMerchantActive(merchant.walletAddress)}
                              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                                merchant.isActive
                                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
                                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
                              }`}
                            >
                              {merchant.isActive ? 'Aktif' : 'Jeda'}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(merchant.walletAddress);
                                setCopiedText(merchant.walletAddress);
                                NativeBridge.hapticFeedback('light');
                                setTimeout(() => setCopiedText(null), 2000);
                              }}
                              className="p-2 rounded-xl bg-[#1d293a] text-slate-400 hover:text-white transition-colors cursor-pointer"
                              title="Salin Alamat Dompet"
                            >
                              {copiedText === merchant.walletAddress ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRemoveMerchant(merchant.walletAddress)}
                              className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition-colors cursor-pointer"
                              title="Hapus dari Merchant Terverifikasi"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* SECTION 2: MERCHANT & IKLAN YANG SEDANG AKTIF DI PASAR */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 sm:p-5 rounded-3xl space-y-3">
                <div className="flex items-center justify-between border-b border-[#1b2332] pb-3">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-[#00f0ff]" />
                    <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                      Merchant yang Sedang Memasang Iklan di Pasar ({activeMarketOffers.length} Iklan Aktif)
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={refreshActiveP2POffers}
                    className="text-xs font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Segarkan</span>
                  </button>
                </div>

                {activeMarketOffers.length === 0 ? (
                  <div className="p-6 text-center bg-[#17202d] rounded-2xl border border-dashed border-[#26354a] space-y-2">
                    <p className="text-xs font-bold text-slate-300">Tidak ada iklan penawaran di pasar saat ini</p>
                    <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                      Semua penawaran simulasi telah dibersihkan. Merchant yang terdaftar di atas dapat memasang iklan riil baru langsung dari modal P2P di aplikasi.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {activeMarketOffers.map((offer) => {
                      const isOwner = activeAccount?.address && offer.creatorAddress.toLowerCase() === activeAccount.address.toLowerCase();
                      const currentBadge = offer.verificationBadge || (offer.isMerchant ? 'blue' : 'none');

                      return (
                        <div
                          key={offer.id}
                          className="p-3.5 bg-[#17202d] border border-[#222e40] hover:border-cyan-500/30 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3 transition-all"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-[#101721] border border-[#232f3f] flex items-center justify-center font-black text-[10px] text-white shrink-0 uppercase">
                              {(offer.listingCategory || offer.cryptoSymbol || 'P2P').slice(0, 4)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-black text-white">
                                  {offer.storeName || offer.creatorName}
                                </span>
                                <P2PVerifiedBadge badge={currentBadge} size="sm" showText={true} />
                                {offer.listingCategory && offer.listingCategory !== 'crypto' ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 uppercase">
                                    {offer.listingCategory}
                                  </span>
                                ) : (
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                    offer.type === 'sell' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                                  }`}>
                                    {offer.type === 'sell' ? 'JUAL (User Beli)' : 'BELI (User Jual)'} {offer.cryptoSymbol}
                                  </span>
                                )}
                                {isOwner && (
                                  <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 text-[10px] font-black">
                                    IKLAN SAYA
                                  </span>
                                )}
                              </div>
                              {offer.title && (
                                <div className="text-xs font-bold text-cyan-200 mt-0.5 truncate">
                                  {offer.title}
                                </div>
                              )}
                              <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400 flex-wrap">
                                <span className="text-white font-bold font-mono">
                                  {(offer.escrowAsset || 'IDR') === 'USDT'
                                    ? `${offer.pricePerUnit} USDT`
                                    : `IDR ${offer.pricePerUnit.toLocaleString('id-ID')}`}
                                </span>
                                <span>•</span>
                                <span>Stok: {offer.availableAmount} {offer.unitLabel || offer.cryptoSymbol}</span>
                                <span>•</span>
                                <span className="font-mono text-slate-400">Maker: {formatAddress(offer.creatorAddress)}</span>
                              </div>
                            </div>
                          </div>

                          {/* Quick Actions for this Live Offer */}
                          <div className="flex items-center gap-2 flex-wrap shrink-0">
                            <div className="flex items-center bg-[#101721] p-1 rounded-xl border border-[#232f3f]">
                              <button
                                type="button"
                                onClick={() => handleSetMerchantBadge(offer.creatorAddress, 'gold', offer.creatorName)}
                                title="Beri Centang Emas ke Pembuat Iklan Ini"
                                className={`px-2 py-1 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer ${
                                  currentBadge === 'gold'
                                    ? 'bg-amber-400 text-black shadow-sm'
                                    : 'text-slate-400 hover:text-amber-300'
                                }`}
                              >
                                🌟 Emas
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetMerchantBadge(offer.creatorAddress, 'blue', offer.creatorName)}
                                title="Beri Centang Biru ke Pembuat Iklan Ini"
                                className={`px-2 py-1 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer ${
                                  currentBadge === 'blue'
                                    ? 'bg-[#00f0ff] text-black shadow-sm'
                                    : 'text-slate-400 hover:text-[#00f0ff]'
                                }`}
                              >
                                🔹 Biru
                              </button>
                              {currentBadge !== 'none' && (
                                <button
                                  type="button"
                                  onClick={() => handleSetMerchantBadge(offer.creatorAddress, 'none', offer.creatorName)}
                                  title="Hapus Centang dari Iklan Ini"
                                  className="px-2 py-1 rounded-lg text-[10px] font-bold text-slate-500 hover:text-slate-300 transition-all cursor-pointer"
                                >
                                  Hapus Centang
                                </button>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                p2pService.deleteOffer(offer.id, activeAccount?.address);
                                refreshActiveP2POffers();
                                showToast({
                                  type: 'info',
                                  title: 'Iklan Dihapus',
                                  message: 'Iklan penawaran berhasil dihapus secara global dari Etalase.'
                                });
                              }}
                              className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition-colors cursor-pointer"
                              title="Hapus Iklan Ini dari Pasar"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* SECTION 3: WHITELIST ALAMAT DOMPET UNTUK IZIN PASANG IKLAN */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 sm:p-5 rounded-3xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#1b2332] pb-3">
                  <div className="flex items-center gap-2">
                    <Plus className="w-4 h-4 text-cyan-400" />
                    <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                      Daftarkan Alamat Dompet ke Whitelist Iklan ({(featureFlags.p2pWhitelistedWallets || []).length})
                    </h4>
                  </div>
                  {activeAccount?.address && (
                    <button
                      type="button"
                      onClick={() => handleAddP2PWhitelistWallet(activeAccount.address)}
                      className="text-xs font-bold text-cyan-400 hover:text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      <span>+ Daftarkan Dompet Aktif Saya ({formatAddress(activeAccount.address)})</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newP2PWalletInput}
                    onChange={(e) => setNewP2PWalletInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddP2PWhitelistWallet();
                      }
                    }}
                    placeholder="Masukkan alamat dompet EVM (0x...)"
                    className="flex-1 bg-[#17202d] border border-[#222e40] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-400 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddP2PWhitelistWallet()}
                    className="px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-teal-400 hover:from-cyan-400 hover:to-teal-300 text-black font-extrabold text-xs rounded-xl transition-all shadow-md shadow-cyan-500/20 flex items-center justify-center gap-2 shrink-0 active:scale-95 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 stroke-[3]" />
                    <span>Tambah ke Whitelist</span>
                  </button>
                </div>

                {/* Whitelisted Wallets List */}
                <div className="space-y-2 pt-2">
                  {(featureFlags.p2pWhitelistedWallets || []).length === 0 ? (
                    <div className="p-8 text-center bg-[#17202d] rounded-2xl border border-dashed border-[#26354a] space-y-2">
                      <Lock className="w-8 h-8 text-slate-500 mx-auto" />
                      <div className="text-xs font-bold text-slate-300">Belum Ada Dompet yang Didaftarkan</div>
                      <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                        Klik "+ Daftarkan Dompet Aktif Saya" di atas untuk memberikan izin pasang iklan P2P ke akun Anda.
                      </p>
                    </div>
                  ) : (
                    (featureFlags.p2pWhitelistedWallets || []).map((addr, idx) => {
                      const isCurrentActive = activeAccount?.address && addr.toLowerCase() === activeAccount.address.toLowerCase();
                      return (
                        <div
                          key={addr + idx}
                          className="p-3.5 bg-[#17202d] border border-[#222e40] hover:border-cyan-500/40 rounded-2xl flex items-center justify-between gap-3 transition-all"
                        >
                          <div className="flex items-center gap-3 overflow-hidden">
                            <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center shrink-0 font-mono text-xs font-bold">
                              #{idx + 1}
                            </div>
                            <div className="overflow-hidden">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold text-white font-mono truncate">
                                  {addr}
                                </span>
                                {isCurrentActive && (
                                  <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 text-[10px] font-black shrink-0">
                                    DOMPET ANDA SAAT INI
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-400 flex items-center gap-2 mt-0.5">
                                <span className="text-emerald-400 font-bold">● Status: Terverifikasi Maker</span>
                                <span>• Izin Publikasi Iklan Aktif</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(addr);
                                setCopiedText(addr);
                                NativeBridge.hapticFeedback('light');
                                setTimeout(() => setCopiedText(null), 2000);
                              }}
                              className="p-2 rounded-xl bg-[#1d293a] text-slate-400 hover:text-white hover:bg-[#25344a] transition-colors cursor-pointer"
                              title="Salin Alamat"
                            >
                              {copiedText === addr ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveP2PWhitelistWallet(addr)}
                              className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition-colors cursor-pointer"
                              title="Hapus dari Whitelist"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 1: PRESALE MANAGEMENT */}
          {activeTab === 'presale' && (
            <div className="space-y-4">
              {!isEditingCampaign ? (
                <>
                  {/* Action Header */}
                  <div className="flex items-center justify-between bg-[#161e2b] border border-[#242f42] p-3.5 rounded-2xl">
                    <div>
                      <h3 className="text-sm font-bold text-white">Daftar Koin Presale & Listing</h3>
                      <p className="text-[11px] text-slate-400">
                        Kelola listing token presale, konfirmasi/tolak pengajuan presale user on-chain, dan verifikasi smart contract.
                      </p>
                    </div>
                    <button
                      onClick={handleCreateNewCampaign}
                      className="px-3.5 py-2 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl flex items-center gap-1.5 shadow-md shadow-[#00f0ff]/20 transition-all active:scale-95 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Koin Presale</span>
                    </button>
                  </div>

                  {/* PENDING APPROVAL SECTION */}
                  {(presaleCampaigns || []).filter(c => c.approvalStatus === 'pending' || c.status === 'pending_approval').length > 0 && (
                    <div className="space-y-3 bg-[#171e16]/60 border border-amber-500/40 p-4 rounded-2xl">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-amber-400" />
                          <h4 className="text-xs font-extrabold text-amber-300 uppercase tracking-wider">
                            Antrian Pengajuan Presale ({(presaleCampaigns || []).filter(c => c.approvalStatus === 'pending' || c.status === 'pending_approval').length} Menunggu Approval)
                          </h4>
                        </div>
                        <span className="text-[10px] text-amber-400/80 font-mono">Perlu Konfirmasi Developer</span>
                      </div>

                      <div className="space-y-2.5">
                        {(presaleCampaigns || [])
                          .filter(c => c.approvalStatus === 'pending' || c.status === 'pending_approval')
                          .map(camp => {
                            const explorerUrl = SUPPORTED_NETWORKS[camp.networkId]?.blockExplorerUrl;
                            return (
                              <div
                                key={camp.id}
                                className="bg-[#121920] border border-amber-500/30 rounded-xl p-3 space-y-3"
                              >
                                <div className="flex items-start justify-between gap-2 flex-wrap">
                                  <div className="flex items-center gap-2.5">
                                    <CryptoIcon symbol={camp.tokenSymbol} logoUrl={camp.logoUrl} size={36} />
                                    <div>
                                      <div className="flex items-center gap-2">
                                        <span className="text-sm font-bold text-white">${camp.tokenSymbol}</span>
                                        <span className="text-xs text-slate-300 font-medium">({camp.tokenName})</span>
                                        <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[9px] font-mono font-bold">
                                          {camp.networkId}
                                        </span>
                                      </div>
                                      <div className="text-[11px] text-slate-400 font-mono flex items-center gap-2 mt-0.5">
                                        <span>Contract: {formatAddress(camp.tokenContractAddress)}</span>
                                        {camp.submitterAddress && (
                                          <span>• Pengaju: {formatAddress(camp.submitterAddress)}</span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <button
                                      onClick={() => handleApprovePresale(camp)}
                                      className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs rounded-xl shadow-md flex items-center gap-1 transition-all active:scale-95"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>Setujui Listing</span>
                                    </button>
                                    <button
                                      onClick={() => setRejectPresaleModal(camp)}
                                      className="px-3 py-1.5 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-400 font-bold text-xs rounded-xl flex items-center gap-1 transition-all active:scale-95"
                                    >
                                      <XCircle className="w-3.5 h-3.5" />
                                      <span>Tolak</span>
                                    </button>
                                  </div>
                                </div>

                                {camp.devFeeTxHash && (
                                  <div className="bg-[#0b1016] p-2 rounded-lg border border-[#1e2837] text-[11px] font-mono flex items-center justify-between text-slate-300">
                                    <span className="text-amber-400">⚡ Bukti Pembayaran Dev Fee On-Chain:</span>
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-slate-300">{formatAddress(camp.devFeeTxHash, 8, 6)}</span>
                                      {explorerUrl && (
                                        <a
                                          href={`${explorerUrl}/tx/${camp.devFeeTxHash}`}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="text-[#00f0ff] hover:underline flex items-center gap-0.5"
                                        >
                                          <span>Explorer</span>
                                          <ExternalLink className="w-3 h-3" />
                                        </a>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  )}

                  {/* Campaigns List */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                        Semua Presale ({(presaleCampaigns || []).length})
                      </span>
                    </div>

                    {(presaleCampaigns || []).map(camp => {
                      const isPending = camp.approvalStatus === 'pending' || camp.status === 'pending_approval';
                      const isRejected = camp.approvalStatus === 'rejected' || camp.status === 'rejected';

                      return (
                        <div
                          key={camp.id}
                          className={`p-4 rounded-2xl border transition-all ${
                            camp.id === activeCampaign?.id
                              ? 'bg-[#15202e] border-[#00f0ff]/40 shadow-lg shadow-[#00f0ff]/5'
                              : 'bg-[#141b26] border-[#222c3c]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3.5 flex-1 min-w-0">
                              {/* Token Logo Avatar */}
                              <div className="shrink-0 pt-0.5">
                                <CryptoIcon
                                  symbol={camp.tokenSymbol}
                                  logoUrl={camp.logoUrl}
                                  size={44}
                                  className="shadow-lg shadow-black/40 ring-2 ring-[#00f0ff]/20 rounded-full"
                                />
                              </div>

                              <div className="space-y-1.5 flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-sm font-extrabold text-white">
                                    {camp.tokenName} ({camp.tokenSymbol})
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-[10px] font-mono font-bold uppercase">
                                    {camp.networkId}
                                  </span>

                                  {/* Approval Status Badges */}
                                  {isPending ? (
                                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-bold flex items-center gap-1">
                                      <Clock className="w-3 h-3 text-amber-400" />
                                      PENDING APPROVAL DEV
                                    </span>
                                  ) : isRejected ? (
                                    <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-400 text-[10px] font-bold flex items-center gap-1">
                                      <XCircle className="w-3 h-3 text-rose-400" />
                                      DITOLAK
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold flex items-center gap-1">
                                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                                      AKTIF ON-CHAIN
                                    </span>
                                  )}

                                  {camp.isVerifiedOnChain && (
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold flex items-center gap-1">
                                      <ShieldCheck className="w-3 h-3 text-emerald-400" />
                                      ON-CHAIN VERIFIED
                                    </span>
                                  )}

                                  {(activeCampaignId === camp.id || activeCampaign?.id === camp.id) && (
                                    <span className="px-2.5 py-0.5 rounded-full bg-[#00f0ff]/20 border border-[#00f0ff]/50 text-[#00f0ff] text-[10px] font-extrabold flex items-center gap-1 shadow-sm shadow-[#00f0ff]/20 animate-pulse">
                                      <Star className="w-3 h-3 text-[#00f0ff] fill-[#00f0ff]" />
                                      BANNER AKTIF GLOBAL
                                    </span>
                                  )}
                                </div>

                                <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                                  {camp.description}
                                </p>

                                {isRejected && camp.rejectionReason && (
                                  <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-[11px]">
                                    <strong>Alasan Penolakan:</strong> {camp.rejectionReason}
                                  </div>
                                )}

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-[11px] font-mono">
                                  <div className="p-2 rounded-xl bg-[#0d121a] border border-[#1d2533]">
                                    <span className="text-slate-500 block text-[10px]">Harga Presale</span>
                                    <span className="text-[#00f0ff] font-bold">${camp.presalePriceUsd}</span>
                                  </div>
                                  <div className="p-2 rounded-xl bg-[#0d121a] border border-[#1d2533]">
                                    <span className="text-slate-500 block text-[10px]">Listing Price</span>
                                    <span className="text-emerald-400 font-bold">${camp.listingPriceUsd}</span>
                                  </div>
                                  <div className="p-2 rounded-xl bg-[#0d121a] border border-[#1d2533]">
                                    <span className="text-slate-500 block text-[10px]">Terkumpul</span>
                                    <span className="text-white font-bold">{camp.totalRaisedEth} / {camp.hardCapEth} ETH</span>
                                  </div>
                                  <div className="p-2 rounded-xl bg-[#0d121a] border border-[#1d2533]">
                                    <span className="text-slate-500 block text-[10px]">Total Supply</span>
                                    <span className="text-slate-300 font-bold truncate">{camp.totalSupply}</span>
                                  </div>
                                </div>

                                {/* Presale Timing & Schedule Badges */}
                                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono">
                                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0d131c] border border-cyan-500/30 text-cyan-300">
                                    <Clock className="w-3 h-3 text-[#00f0ff]" />
                                    <span>Mulai: {camp.startTime ? new Date(camp.startTime).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Langsung'}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0d131c] border border-cyan-500/30 text-cyan-300">
                                    <Clock className="w-3 h-3 text-[#ff007a]" />
                                    <span>Selesai: {camp.endTime ? new Date(camp.endTime).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '30 Hari'}</span>
                                  </div>
                                  {(() => {
                                    const now = Date.now();
                                    const isUpcoming = camp.startTime && now < camp.startTime;
                                    const isEnded = camp.endTime && now >= camp.endTime;
                                    if (isUpcoming) {
                                      const diffDays = Math.ceil((camp.startTime - now) / 86400000);
                                      return (
                                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold">
                                          ⏳ Mulai dlm {diffDays} hari
                                        </span>
                                      );
                                    }
                                    if (isEnded) {
                                      return (
                                        <span className="px-2 py-0.5 rounded-full bg-slate-700/50 text-slate-400 border border-slate-600 text-[10px] font-bold">
                                          🏁 Presale Selesai
                                        </span>
                                      );
                                    }
                                    const remDays = Math.ceil(((camp.endTime || now) - now) / 86400000);
                                    return (
                                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 text-[10px] font-bold animate-pulse">
                                        🚀 Live ({remDays} hari lagi)
                                      </span>
                                    );
                                  })()}
                                </div>

                                {/* Smart Contract Info */}
                                {camp.tokenContractAddress && (
                                  <div className="flex items-center gap-2 pt-1 text-xs font-mono text-slate-400">
                                    <span className="text-[11px] text-slate-500">Contract:</span>
                                    <span className="text-slate-300">{formatAddress(camp.tokenContractAddress)}</span>
                                    <button
                                      onClick={() => handleCopy(camp.tokenContractAddress)}
                                      className="text-slate-400 hover:text-white"
                                    >
                                      {copiedText === camp.tokenContractAddress ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                              {isPending && (
                                <>
                                  <button
                                    onClick={() => handleApprovePresale(camp)}
                                    className="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-[11px] flex items-center gap-1 transition-all"
                                    title="Setujui Presale"
                                  >
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>Setujui</span>
                                  </button>
                                  <button
                                    onClick={() => setRejectPresaleModal(camp)}
                                    className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-400 font-bold text-[11px] flex items-center gap-1 transition-all"
                                    title="Tolak Presale"
                                  >
                                    <XCircle className="w-3 h-3" />
                                    <span>Tolak</span>
                                  </button>
                                </>
                              )}

                              {/* Set as Global Active Banner Button */}
                              <button
                                onClick={() => {
                                  setActiveCampaignId(camp.id);
                                  confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
                                  showToast({
                                    type: 'success',
                                    title: 'Banner Presale Diaktifkan',
                                    message: `${camp.tokenSymbol} sekarang menjadi banner presale utama global.`
                                  });
                                }}
                                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-all ${
                                  (activeCampaignId === camp.id || activeCampaign?.id === camp.id)
                                    ? 'bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/50 shadow-sm shadow-[#00f0ff]/20 cursor-default'
                                    : 'bg-[#1d2736] hover:bg-[#00f0ff] hover:text-black text-slate-300 border border-[#2d3a4d]'
                                }`}
                                title="Jadikan Banner Presale Utama di Dashboard"
                              >
                                <Star className={`w-3.5 h-3.5 ${(activeCampaignId === camp.id || activeCampaign?.id === camp.id) ? 'text-[#00f0ff] fill-[#00f0ff]' : 'text-amber-400'}`} />
                                <span>{(activeCampaignId === camp.id || activeCampaign?.id === camp.id) ? 'Banner Aktif' : 'Set Banner'}</span>
                              </button>

                              <button
                                onClick={() => {
                                  setCampaignForm(camp);
                                  setCampaignPriceInputs({
                                    presalePrice: String(camp.presalePriceUsd ?? '0.00005'),
                                    listingPrice: String(camp.listingPriceUsd ?? '0.00015'),
                                    hardCap: String(camp.hardCapEth ?? '100'),
                                    totalRaised: String(camp.totalRaisedEth ?? '0')
                                  });
                                  setCampaignFormErrors({});
                                  setSaveErrorMessage(null);
                                  setSetAsActiveBanner(activeCampaignId === camp.id || activeCampaign?.id === camp.id);
                                  setIsEditingCampaign(true);
                                }}
                                className="p-2 rounded-xl bg-[#1d2736] hover:bg-[#283548] text-slate-300 hover:text-white transition-colors"
                                title="Edit Campaign, Logo & Banner"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteCampaign(camp.id, camp.tokenSymbol)}
                                className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors"
                                title="Hapus Campaign"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                /* Campaign Edit / Create Form with Smart Contract Auto-Reader & Logo Uploader */
                <div className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl space-y-4">
                  <div className="flex items-center justify-between border-b border-[#212c3d] pb-2">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#00f0ff]" />
                      <span>{campaignForm.tokenSymbol ? `Konfigurasi Presale ${campaignForm.tokenSymbol}` : 'Tambah Presale Koin Baru'}</span>
                    </h3>
                    <button
                      onClick={() => setIsEditingCampaign(false)}
                      className="text-xs text-slate-400 hover:text-white"
                    >
                      Batal
                    </button>
                  </div>

                  {/* Blockchain Network Selection */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-300">Jaringan Blockchain</label>
                      <select
                        value={campaignForm.networkId}
                        onChange={e => setCampaignForm({ ...campaignForm, networkId: e.target.value as NetworkId })}
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2.5 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                      >
                        {Object.values(SUPPORTED_NETWORKS).map(net => (
                          <option key={net.id} value={net.id}>
                            {net.name} ({net.currencySymbol})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-300">Status Presale</label>
                      <select
                        value={campaignForm.status}
                        onChange={e => setCampaignForm({ ...campaignForm, status: e.target.value as any })}
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2.5 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                      >
                        <option value="active">Active (Sedang Berjalan)</option>
                        <option value="upcoming">Upcoming (Segera Hadir)</option>
                        <option value="ended">Ended (Telah Berakhir)</option>
                      </select>
                    </div>
                  </div>

                  {/* PENGATURAN WAKTU & JADWAL PRESALE (START & END TIME) */}
                  <div className="p-4 bg-gradient-to-r from-cyan-950/40 via-[#101924] to-[#121c2b] border border-cyan-500/40 rounded-2xl space-y-3.5 shadow-lg">
                    <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#00f0ff]" />
                        <h4 className="text-xs font-extrabold text-white uppercase tracking-wider">
                          Pengaturan Jadwal & Waktu Presale (On-Chain Countdown)
                        </h4>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30">
                        Sinkron ke Dashboard & Modal
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Waktu Mulai (Start Time) */}
                      <div className="space-y-2 bg-[#0c121a] p-3 rounded-xl border border-[#1e2a3a]">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-[#00f0ff]" />
                            <span>Waktu Mulai Presale</span>
                          </label>
                          <span className="text-[10px] text-slate-400 font-mono">WIB / Waktu Lokal</span>
                        </div>

                        <input
                          type="datetime-local"
                          value={formatTimestampForDateTimeInput(campaignForm.startTime)}
                          onChange={e => {
                            const newStart = parseDateTimeInputToTimestamp(e.target.value);
                            setCampaignForm(prev => ({
                              ...prev,
                              startTime: newStart,
                              // If end time is earlier than start time, automatically push end time forward
                              endTime: (prev.endTime && prev.endTime > newStart) ? prev.endTime : (newStart + 7 * 86400000)
                            }));
                          }}
                          className="w-full bg-[#141b26] border border-[#232f42] focus:border-[#00f0ff] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none"
                        />

                        {/* Quick Presets for Start Time */}
                        <div className="space-y-1">
                          <span className="text-[10px] text-slate-400 font-semibold block">Pilih Cepat Mulai:</span>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const now = Date.now();
                                setCampaignForm(prev => ({ ...prev, startTime: now, status: 'active' }));
                              }}
                              className="px-2 py-1 bg-[#1a2332] hover:bg-cyan-900/40 text-[10px] text-cyan-300 font-bold rounded-lg border border-cyan-500/30 transition-all"
                            >
                              🟢 Mulai Sekarang
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const tomorrow = new Date();
                                tomorrow.setDate(tomorrow.getDate() + 1);
                                tomorrow.setHours(0, 0, 0, 0);
                                setCampaignForm(prev => ({ ...prev, startTime: tomorrow.getTime(), status: 'upcoming' }));
                              }}
                              className="px-2 py-1 bg-[#1a2332] hover:bg-[#253246] text-[10px] text-slate-300 rounded-lg border border-[#283548] transition-all"
                            >
                              📅 Besok (00:00)
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const in3 = new Date();
                                in3.setDate(in3.getDate() + 3);
                                in3.setHours(0, 0, 0, 0);
                                setCampaignForm(prev => ({ ...prev, startTime: in3.getTime(), status: 'upcoming' }));
                              }}
                              className="px-2 py-1 bg-[#1a2332] hover:bg-[#253246] text-[10px] text-slate-300 rounded-lg border border-[#283548] transition-all"
                            >
                              ⏳ 3 Hari Lagi
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Waktu Berakhir (End Time) */}
                      <div className="space-y-2 bg-[#0c121a] p-3 rounded-xl border border-[#1e2a3a]">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-[#ff007a]" />
                            <span>Waktu Berakhir Presale (Deadline)</span>
                          </label>
                          <span className="text-[10px] text-slate-400 font-mono">Batas Akhir Beli</span>
                        </div>

                        <input
                          type="datetime-local"
                          value={formatTimestampForDateTimeInput(campaignForm.endTime)}
                          onChange={e => {
                            const newEnd = parseDateTimeInputToTimestamp(e.target.value);
                            setCampaignForm(prev => ({
                              ...prev,
                              endTime: newEnd
                            }));
                          }}
                          className="w-full bg-[#141b26] border border-[#232f42] focus:border-[#ff007a] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none"
                        />

                        {/* Quick Extensions for End Time */}
                        <div className="space-y-1">
                          <span className="text-[10px] text-slate-400 font-semibold block">Durasi / Perpanjang Waktu:</span>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              { label: '+1 Hari', days: 1 },
                              { label: '+3 Hari', days: 3 },
                              { label: '+7 Hari (1 Mgg)', days: 7 },
                              { label: '+14 Hari (2 Mgg)', days: 14 },
                              { label: '+30 Hari (1 Bln)', days: 30 }
                            ].map(dur => (
                              <button
                                key={dur.label}
                                type="button"
                                onClick={() => {
                                  const baseStart = campaignForm.startTime || Date.now();
                                  const newEnd = Math.max(Date.now(), baseStart) + dur.days * 86400000;
                                  setCampaignForm(prev => ({ ...prev, endTime: newEnd }));
                                }}
                                className="px-2 py-1 bg-[#1a2332] hover:bg-pink-950/40 text-[10px] text-pink-300 font-bold rounded-lg border border-pink-500/30 transition-all"
                              >
                                {dur.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Live Timing & Status Calculation Banner */}
                    {(() => {
                      const now = Date.now();
                      const start = campaignForm.startTime || now;
                      const end = campaignForm.endTime || (now + 7 * 86400000);
                      const isUpcoming = now < start;
                      const isEnded = now >= end;
                      const isLive = !isUpcoming && !isEnded;

                      const targetMs = isUpcoming ? (start - now) : (end - now);
                      const safeMs = Math.max(0, targetMs);
                      const d = Math.floor(safeMs / (1000 * 60 * 60 * 24));
                      const h = Math.floor((safeMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                      const m = Math.floor((safeMs % (1000 * 60 * 60)) / (1000 * 60));

                      return (
                        <div className="p-3 bg-[#0a0e14] border border-[#1b2533] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-slate-400">Status Waktu Otomatis:</span>
                            {isUpcoming ? (
                              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold text-[10px] flex items-center gap-1">
                                <Clock className="w-3 h-3 text-amber-400" />
                                <span>UPCOMING (Dimulai dalam {d}h {h}j {m}m)</span>
                              </span>
                            ) : isLive ? (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-bold text-[10px] flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                                <span>LIVE / AKTIF (Sisa waktu: {d}h {h}j {m}m)</span>
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 font-bold text-[10px] flex items-center gap-1">
                                <XCircle className="w-3 h-3 text-rose-400" />
                                <span>ENDED (Presale Telah Berakhir)</span>
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              const calculatedStatus = isUpcoming ? 'upcoming' : isLive ? 'active' : 'ended';
                              setCampaignForm(prev => ({ ...prev, status: calculatedStatus }));
                              NativeBridge.hapticFeedback('light');
                            }}
                            className="px-2.5 py-1 bg-cyan-950/50 hover:bg-cyan-900/60 text-cyan-300 border border-cyan-500/40 rounded-lg text-[10px] font-bold transition-all self-start sm:self-auto"
                          >
                            Terapkan Status Sesuai Waktu
                          </button>
                        </div>
                      );
                    })()}
                  </div>

                  {/* LOGO UPLOAD & CONFIGURATION SECTION */}
                  <div className="p-3.5 bg-[#0b1017] border border-[#232f42] rounded-2xl space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-white flex items-center gap-1.5">
                        <ImageIcon className="w-4 h-4 text-[#00f0ff]" />
                        <span>Upload Logo Token Presale</span>
                      </label>
                      <span className="text-[11px] text-slate-400">PNG / JPG / SVG / WebP</span>
                    </div>

                    {/* Logo Upload Box & Live Preview */}
                    <div className="flex flex-col sm:flex-row items-center gap-4 bg-[#141b26] p-3 rounded-xl border border-[#212c3d]">
                      {/* Live Logo Avatar Preview */}
                      <div className="flex flex-col items-center gap-1.5 shrink-0">
                        <CryptoIcon
                          symbol={campaignForm.tokenSymbol || 'COIN'}
                          logoUrl={campaignForm.logoUrl}
                          size={54}
                          className="shadow-md shadow-black/50 ring-2 ring-[#00f0ff]/30 rounded-full"
                        />
                        <span className="text-[10px] text-slate-400 font-mono">Live Preview</span>
                      </div>

                      {/* Upload Controls */}
                      <div className="flex-1 w-full space-y-2">
                        <div className="flex items-center gap-2">
                          <label className="flex-1 cursor-pointer py-2 px-3 bg-[#1d2736] hover:bg-[#283548] text-white border border-[#2d3a4d] rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all">
                            {isUploadingLogo ? (
                              <>
                                <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#00f0ff]" />
                                <span>Mengompresi Logo...</span>
                              </>
                            ) : (
                              <>
                                <Upload className="w-3.5 h-3.5 text-[#00f0ff]" />
                                <span>Pilih File Gambar dari HP / Laptop</span>
                              </>
                            )}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/svg+xml,image/webp"
                              onChange={handleLogoFileUpload}
                              disabled={isUploadingLogo}
                              className="hidden"
                            />
                          </label>

                          {campaignForm.logoUrl && (
                            <button
                              type="button"
                              onClick={() => setCampaignForm(prev => ({ ...prev, logoUrl: '' }))}
                              className="px-3 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-xl text-xs font-semibold transition-all shrink-0"
                            >
                              Reset Logo
                            </button>
                          )}
                        </div>

                        {/* Direct URL Input */}
                        <div className="relative">
                          <LinkIcon className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                          <input
                            type="text"
                            placeholder="Atau tempel Link URL Gambar (https://... atau /baserocky.png)"
                            value={campaignForm.logoUrl || ''}
                            onChange={e => setCampaignForm({ ...campaignForm, logoUrl: e.target.value })}
                            className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                          />
                        </div>

                        {/* Quick Preset Mascots */}
                        <div className="space-y-1">
                          <span className="text-[10px] text-slate-400 block font-semibold">Pilih Preset Logo Cepat:</span>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => setCampaignForm(prev => ({ ...prev, logoUrl: '/baserocky.png', tokenSymbol: prev.tokenSymbol || 'BROCK' }))}
                              className="px-2 py-1 bg-[#1a2332] hover:bg-[#253246] text-[11px] text-slate-300 rounded-lg border border-[#283548] flex items-center gap-1 transition-all"
                            >
                              <span>🐶</span> BaseRocky
                            </button>
                            <button
                              type="button"
                              onClick={() => setCampaignForm(prev => ({ ...prev, logoUrl: '', tokenSymbol: 'KONG', tokenName: prev.tokenName || 'King Kong' }))}
                              className="px-2 py-1 bg-[#1a2332] hover:bg-[#253246] text-[11px] text-amber-300 rounded-lg border border-amber-500/30 flex items-center gap-1 transition-all"
                            >
                              <span>🦍</span> King Kong
                            </button>
                            <button
                              type="button"
                              onClick={() => setCampaignForm(prev => ({ ...prev, logoUrl: '', tokenSymbol: 'PEPE', tokenName: prev.tokenName || 'Pepe Coin' }))}
                              className="px-2 py-1 bg-[#1a2332] hover:bg-[#253246] text-[11px] text-emerald-300 rounded-lg border border-emerald-500/30 flex items-center gap-1 transition-all"
                            >
                              <span>🐸</span> Pepe
                            </button>
                            <button
                              type="button"
                              onClick={() => setCampaignForm(prev => ({ ...prev, logoUrl: '', tokenSymbol: 'SHIB', tokenName: prev.tokenName || 'Shiba Inu' }))}
                              className="px-2 py-1 bg-[#1a2332] hover:bg-[#253246] text-[11px] text-orange-300 rounded-lg border border-orange-500/30 flex items-center gap-1 transition-all"
                            >
                              <span>🐕</span> Shiba
                            </button>
                            <button
                              type="button"
                              onClick={() => setCampaignForm(prev => ({ ...prev, logoUrl: '', tokenSymbol: 'DOGE', tokenName: prev.tokenName || 'Dogecoin' }))}
                              className="px-2 py-1 bg-[#1a2332] hover:bg-[#253246] text-[11px] text-yellow-300 rounded-lg border border-yellow-500/30 flex items-center gap-1 transition-all"
                            >
                              <span>🟡</span> Doge
                            </button>
                            <button
                              type="button"
                              onClick={() => setCampaignForm(prev => ({ ...prev, logoUrl: '', tokenSymbol: 'USDT', tokenName: prev.tokenName || 'Tether USD' }))}
                              className="px-2 py-1 bg-[#1a2332] hover:bg-[#253246] text-[11px] text-teal-300 rounded-lg border border-teal-500/30 flex items-center gap-1 transition-all"
                            >
                              <span>💵</span> USDT
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* BANNER IMAGE UPLOAD & PREVIEW SECTION */}
                  <div className="p-3.5 bg-[#0b1017] border border-[#232f42] rounded-2xl space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-white flex items-center gap-1.5">
                        <ImageIcon className="w-4 h-4 text-[#ff007a]" />
                        <span>Upload / Atur Banner Presale Global</span>
                      </label>
                      <span className="text-[11px] text-slate-400">Banner Tampilan Dashboard (PNG, JPG, WebP)</span>
                    </div>

                    {/* Live Banner Preview Card */}
                    <div className="relative w-full h-32 sm:h-36 rounded-xl overflow-hidden border border-[#2d3a4d] bg-gradient-to-r from-slate-900 via-[#101b2b] to-slate-900 flex items-center justify-center group">
                      {campaignForm.bannerImageUrl ? (
                        <img
                          src={campaignForm.bannerImageUrl}
                          alt="Banner Preview"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="text-center p-4">
                          <ImageIcon className="w-8 h-8 text-slate-600 mx-auto mb-1.5" />
                          <p className="text-xs text-slate-300 font-semibold">Banner Otomatis Neon (Default)</p>
                          <span className="text-[10px] text-slate-500">Upload banner custom di bawah untuk mengubah tampilan kartu di Dashboard wallet</span>
                        </div>
                      )}

                      {campaignForm.bannerImageUrl && (
                        <div className="absolute top-2 right-2 flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-black/70 backdrop-blur-sm border border-white/20 text-[10px] text-white font-mono">
                            Live Preview
                          </span>
                          <button
                            type="button"
                            onClick={() => setCampaignForm(prev => ({ ...prev, bannerImageUrl: '' }))}
                            className="px-2 py-0.5 rounded-full bg-rose-500/80 hover:bg-rose-500 text-white text-[10px] font-bold transition-colors"
                          >
                            Hapus Banner
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Banner Upload Controls */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <label className="flex-1 cursor-pointer py-2 px-3 bg-[#1d2736] hover:bg-[#283548] text-white border border-[#2d3a4d] rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all">
                          {isUploadingBanner ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#ff007a]" />
                              <span>Mengompresi Banner...</span>
                            </>
                          ) : (
                            <>
                              <Upload className="w-3.5 h-3.5 text-[#ff007a]" />
                              <span>Pilih File Banner dari Perangkat</span>
                            </>
                          )}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/svg+xml,image/webp"
                            onChange={handleBannerFileUpload}
                            disabled={isUploadingBanner}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {/* Direct Banner Link */}
                      <div className="relative">
                        <LinkIcon className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          placeholder="Atau tempel Link URL Banner (https://... atau /banner.png)"
                          value={campaignForm.bannerImageUrl || ''}
                          onChange={e => setCampaignForm({ ...campaignForm, bannerImageUrl: e.target.value })}
                          className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#ff007a]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* GLOBAL ACTIVE BANNER TOGGLE */}
                  <div className="p-3.5 bg-gradient-to-r from-[#00f0ff]/10 to-[#7000ff]/10 border border-[#00f0ff]/30 rounded-2xl flex items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                        <span>Jadikan Banner Presale Utama (Global Active Banner)</span>
                      </div>
                      <div className="text-[11px] text-slate-300">
                        Banner ini akan langsung tampil di halaman Dashboard wallet bagi seluruh pengguna secara global.
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={setAsActiveBanner}
                        onChange={e => setSetAsActiveBanner(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00f0ff]"></div>
                    </label>
                  </div>

                  {/* Smart Contract Inspector (No Fake Claims) */}
                  <div className="p-3.5 bg-[#0b1017] border border-[#00f0ff]/30 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#00f0ff] flex items-center gap-1.5">
                        <Activity className="w-3.5 h-3.5" />
                        <span>Smart Contract Blockchain Inspector</span>
                      </span>
                      <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 font-mono">
                        Fast Multi-RPC
                      </span>
                    </div>

                    {/* Network Selector for Target Inspection */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>Pilih Jaringan Blockchain:</span>
                        <span className="text-cyan-400 font-medium">
                          {allNetworks[campaignForm.networkId]?.name || campaignForm.networkId}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { id: 'base-mainnet', label: 'Base' },
                          { id: 'bsc', label: 'BSC / BNB' },
                          { id: 'ethereum', label: 'Ethereum' },
                          { id: 'arbitrum', label: 'Arbitrum' },
                          { id: 'polygon', label: 'Polygon' },
                          { id: 'solana', label: 'Solana' }
                        ].map(net => (
                          <button
                            key={net.id}
                            type="button"
                            onClick={() => setCampaignForm(prev => ({ ...prev, networkId: net.id as NetworkId }))}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all ${
                              campaignForm.networkId === net.id
                                ? 'bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/40 shadow-sm'
                                : 'bg-[#141b26] text-slate-400 border border-[#212c3d] hover:text-white hover:border-slate-600'
                            }`}
                          >
                            {net.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Quick Picker from User's Deployed & Wallet Tokens */}
                    {(() => {
                      const deployed = getLocalDeployedTokens();
                      const allMyTokens = [
                        ...deployed.map(d => ({ name: d.name, symbol: d.symbol, address: d.contractAddress, networkId: d.networkId || 'base-mainnet' })),
                        ...tokens.filter(t => !t.isNative && t.address && t.address !== '0x0000000000000000000000000000000000000000').map(t => ({ name: t.name, symbol: t.symbol, address: t.address, networkId: t.networkId || 'base-mainnet' }))
                      ].filter((item, idx, arr) => arr.findIndex(x => x.address.toLowerCase() === item.address.toLowerCase()) === idx);

                      if (allMyTokens.length === 0) return null;

                      return (
                        <div className="space-y-1 pt-1 border-t border-slate-800">
                          <span className="text-[10px] text-slate-400">Pilih Cepat dari Token Anda:</span>
                          <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                            {allMyTokens.slice(0, 5).map(tok => (
                              <button
                                key={tok.address}
                                type="button"
                                onClick={() => {
                                  setCampaignForm(prev => ({
                                    ...prev,
                                    tokenContractAddress: tok.address,
                                    networkId: (tok.networkId as NetworkId) || prev.networkId
                                  }));
                                  handleInspectContract(tok.address, (tok.networkId as NetworkId) || campaignForm.networkId);
                                }}
                                className="px-2 py-0.5 rounded bg-cyan-950/40 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-900/50 text-[10px] flex items-center gap-1 transition-all"
                              >
                                <span>{tok.symbol}</span>
                                <span className="text-slate-500">({tok.address.slice(0, 4)}...{tok.address.slice(-3)})</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="0x... Masukkan Token Contract Address"
                        value={campaignForm.tokenContractAddress}
                        onChange={e => setCampaignForm({ ...campaignForm, tokenContractAddress: e.target.value })}
                        className="flex-1 bg-[#141b26] border border-[#212c3d] focus:border-[#00f0ff] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none"
                      />
                      <button
                        onClick={() => handleInspectContract(campaignForm.tokenContractAddress, campaignForm.networkId)}
                        disabled={isInspectingContract || !campaignForm.tokenContractAddress}
                        className="px-3.5 py-2 bg-[#00f0ff]/20 hover:bg-[#00f0ff]/30 text-[#00f0ff] border border-[#00f0ff]/40 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-50"
                      >
                        {isInspectingContract ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                        <span>{isInspectingContract ? 'Membaca...' : 'Baca On-Chain'}</span>
                      </button>
                    </div>

                    {/* Inspecting Indicator */}
                    {isInspectingContract && (
                      <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs flex items-center gap-2 animate-pulse">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400 shrink-0" />
                        <span>Memeriksa blockchain {allNetworks[campaignForm.networkId]?.name || 'On-Chain'} via Multi-RPC ultra cepat...</span>
                      </div>
                    )}

                    {/* Inspection Result Status */}
                    {!isInspectingContract && contractInspectionResult && (
                      <div className={`p-2.5 rounded-xl border text-xs ${
                        contractInspectionResult.isValid
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                          : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                      }`}>
                        {contractInspectionResult.isValid ? (
                          <div className="space-y-1">
                            <div className="font-bold flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              <span>Smart Contract Terverifikasi On-Chain!</span>
                              {contractInspectionResult.detectedNetworkId && (
                                <span className="ml-auto px-2 py-0.5 rounded-md bg-cyan-500/20 text-cyan-300 text-[10px] font-mono font-semibold border border-cyan-500/30">
                                  {allNetworks[contractInspectionResult.detectedNetworkId]?.name || contractInspectionResult.detectedNetworkId.toUpperCase()}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-slate-300 leading-relaxed">
                              Nama: <b className="text-white">{contractInspectionResult.name}</b> | Simbol: <b className="text-white">{contractInspectionResult.symbol}</b> | Decimals: <b className="text-white">{contractInspectionResult.decimals}</b> | Supply: <b className="text-white">{contractInspectionResult.totalSupply}</b>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="flex items-center gap-1.5 font-bold">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                              <span>{contractInspectionResult.error || 'Smart contract tidak ditemukan'}</span>
                            </div>
                            <div className="pt-1 flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] text-slate-400 font-medium">Uji di jaringan lain:</span>
                              {(['robinhood-chain', 'bsc', 'ethereum', 'base-mainnet', 'arbitrum', 'polygon'] as NetworkId[])
                                .filter(nId => nId !== campaignForm.networkId)
                                .map(nId => {
                                  const nObj = allNetworks[nId];
                                  if (!nObj) return null;
                                  return (
                                    <button
                                      key={nId}
                                      type="button"
                                      onClick={() => {
                                        setCampaignForm(prev => ({ ...prev, networkId: nId }));
                                        handleInspectContract(campaignForm.tokenContractAddress, nId);
                                      }}
                                      className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 text-[10px] flex items-center gap-1 transition-colors active:scale-95"
                                    >
                                      <span>{nObj.logo}</span>
                                      <span>{nObj.shortName || nObj.name}</span>
                                    </button>
                                  );
                                })}
                            </div>
                            <p className="text-[11px] text-slate-300 font-normal leading-relaxed">
                              💡 <b>Panduan:</b> Jika smart contract baru saja dideploy atau berbeda jaringan, Anda dapat mengklik tombol jaringan di atas atau langsung mengetik <b>Nama Token</b> & <b>Simbol Token</b> secara manual di formulir bawah untuk melanjutkan presale.
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Token Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-slate-300">
                          Nama Token <span className="text-rose-400">*</span>
                        </label>
                        {campaignFormErrors.tokenName && (
                          <span className="text-[10px] text-rose-400 font-medium animate-pulse">
                            {campaignFormErrors.tokenName}
                          </span>
                        )}
                      </div>
                      <input
                        id="campaign-token-name"
                        type="text"
                        value={campaignForm.tokenName}
                        onChange={e => {
                          setCampaignForm({ ...campaignForm, tokenName: e.target.value });
                          if (campaignFormErrors.tokenName) {
                            setCampaignFormErrors(prev => { const n = { ...prev }; delete n.tokenName; return n; });
                          }
                          if (saveErrorMessage) setSaveErrorMessage(null);
                        }}
                        placeholder="Contoh: BaseRocky Token"
                        className={`w-full bg-[#0d121a] border rounded-xl py-2 px-3 text-xs text-white focus:outline-none transition-colors ${
                          campaignFormErrors.tokenName
                            ? 'border-rose-500 bg-rose-500/10 focus:border-rose-400 ring-1 ring-rose-500/40'
                            : 'border-[#212c3d] focus:border-[#00f0ff]'
                        }`}
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-slate-300">
                          Simbol Token <span className="text-rose-400">*</span>
                        </label>
                        {campaignFormErrors.tokenSymbol && (
                          <span className="text-[10px] text-rose-400 font-medium animate-pulse">
                            {campaignFormErrors.tokenSymbol}
                          </span>
                        )}
                      </div>
                      <input
                        id="campaign-token-symbol"
                        type="text"
                        value={campaignForm.tokenSymbol}
                        onChange={e => {
                          setCampaignForm({ ...campaignForm, tokenSymbol: e.target.value.toUpperCase() });
                          if (campaignFormErrors.tokenSymbol) {
                            setCampaignFormErrors(prev => { const n = { ...prev }; delete n.tokenSymbol; return n; });
                          }
                          if (saveErrorMessage) setSaveErrorMessage(null);
                        }}
                        placeholder="Contoh: BROCK"
                        className={`w-full bg-[#0d121a] border rounded-xl py-2 px-3 text-xs text-white focus:outline-none transition-colors ${
                          campaignFormErrors.tokenSymbol
                            ? 'border-rose-500 bg-rose-500/10 focus:border-rose-400 ring-1 ring-rose-500/40'
                            : 'border-[#212c3d] focus:border-[#00f0ff]'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Presale Pricing & Caps */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-300">Presale Price ($)</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={campaignPriceInputs.presalePrice}
                        onChange={e => {
                          const val = e.target.value;
                          setCampaignPriceInputs(prev => ({ ...prev, presalePrice: val }));
                          const parsed = parseFloat(val.replace(',', '.')) || 0;
                          setCampaignForm(prev => ({ ...prev, presalePriceUsd: parsed }));
                        }}
                        placeholder="0.000007"
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-300">Listing Price ($)</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={campaignPriceInputs.listingPrice}
                        onChange={e => {
                          const val = e.target.value;
                          setCampaignPriceInputs(prev => ({ ...prev, listingPrice: val }));
                          const parsed = parseFloat(val.replace(',', '.')) || 0;
                          setCampaignForm(prev => ({ ...prev, listingPriceUsd: parsed }));
                        }}
                        placeholder="0.000015"
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-300">Hard Cap (ETH)</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={campaignPriceInputs.hardCap}
                        onChange={e => {
                          const val = e.target.value;
                          setCampaignPriceInputs(prev => ({ ...prev, hardCap: val }));
                          const parsed = parseFloat(val.replace(',', '.')) || 0;
                          setCampaignForm(prev => ({ ...prev, hardCapEth: parsed }));
                        }}
                        placeholder="100"
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-300">Terkumpul (ETH)</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={campaignPriceInputs.totalRaised}
                        onChange={e => {
                          const val = e.target.value;
                          setCampaignPriceInputs(prev => ({ ...prev, totalRaised: val }));
                          const parsed = parseFloat(val.replace(',', '.')) || 0;
                          setCampaignForm(prev => ({ ...prev, totalRaisedEth: parsed }));
                        }}
                        placeholder="0"
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>
                  </div>

                  {/* Treasury & Recipient */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-300">Alamat Penerima Dana Presale (Treasury Wallet)</label>
                      {activeAccount?.address && (
                        <button
                          type="button"
                          onClick={() => {
                            setCampaignForm(prev => ({ ...prev, treasuryRecipientAddress: activeAccount.address }));
                            if (campaignFormErrors.treasury) {
                              setCampaignFormErrors(prev => { const n = { ...prev }; delete n.treasury; return n; });
                            }
                            if (saveErrorMessage) setSaveErrorMessage(null);
                          }}
                          className="text-[10px] text-[#00f0ff] hover:underline"
                        >
                          Gunakan Dompet Saya ({activeAccount.address.slice(0, 6)}...{activeAccount.address.slice(-4)})
                        </button>
                      )}
                    </div>
                    <input
                      id="campaign-treasury-address"
                      type="text"
                      value={campaignForm.treasuryRecipientAddress}
                      onChange={e => {
                        setCampaignForm({ ...campaignForm, treasuryRecipientAddress: e.target.value.trim() });
                        if (campaignFormErrors.treasury) {
                          setCampaignFormErrors(prev => { const n = { ...prev }; delete n.treasury; return n; });
                        }
                        if (saveErrorMessage) setSaveErrorMessage(null);
                      }}
                      placeholder="0x..."
                      className={`w-full bg-[#0d121a] border rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none transition-colors ${
                        campaignFormErrors.treasury
                          ? 'border-rose-500 bg-rose-500/10 focus:border-rose-400 ring-1 ring-rose-500/40'
                          : 'border-[#212c3d] focus:border-[#00f0ff]'
                      }`}
                    />
                    {campaignFormErrors.treasury && (
                      <span className="text-[10px] text-rose-400 font-medium block">
                        {campaignFormErrors.treasury}
                      </span>
                    )}
                  </div>

                  {/* Description */}
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Deskripsi Campaign</label>
                    <textarea
                      rows={2}
                      value={campaignForm.description}
                      onChange={e => setCampaignForm({ ...campaignForm, description: e.target.value })}
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  {/* Jadwal & Durasi Presale */}
                  <div className="p-3.5 rounded-xl bg-[#0c1622] border border-cyan-500/30 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#00f0ff]" />
                        <span className="text-xs font-bold text-white">Jadwal & Waktu Presale (Countdown)</span>
                      </div>
                      <span className="text-[10px] text-cyan-300 font-mono">
                        {campaignForm.endTime && campaignForm.endTime > Date.now()
                          ? `Selesai: ${new Date(campaignForm.endTime).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' })}`
                          : 'Live (Diperpanjang Otomatis)'}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400">
                      Pilih masa aktif presale agar status presale tidak berakhir (SELESAI) dan countdown menghitung mundur secara langsung:
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                      {[
                        { label: '+7 Hari', days: 7 },
                        { label: '+14 Hari', days: 14 },
                        { label: '+30 Hari', days: 30 },
                        { label: '+60 Hari', days: 60 }
                      ].map(d => (
                        <button
                          key={d.days}
                          type="button"
                          onClick={() => {
                            const now = Date.now();
                            setCampaignForm(prev => ({
                              ...prev,
                              startTime: prev.startTime || (now - 86400000),
                              endTime: now + d.days * 86400000,
                              status: 'active'
                            }));
                            NativeBridge.hapticFeedback('light');
                            showToast?.(`Jadwal presale diset +${d.days} hari`, 'info');
                          }}
                          className="py-1.5 px-2 rounded-lg bg-[#141e2c] hover:bg-[#00f0ff] hover:text-black border border-[#223042] text-slate-300 text-[11px] font-mono font-bold transition-all text-center"
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* PENGATURAN AIRDROP DALAM FORM PRESALE */}
                  <div className="p-3.5 rounded-xl bg-[#0e1622] border border-emerald-500/30 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Gift className="w-4 h-4 text-emerald-400" />
                        <span className="text-xs font-bold text-white">Alokasi Airdrop On-Chain ({campaignForm.tokenSymbol || 'Koin'})</span>
                      </div>
                      <label className="flex items-center gap-1.5 cursor-pointer text-xs">
                        <input
                          type="checkbox"
                          checked={campaignForm.airdropEnabled !== false}
                          onChange={e => setCampaignForm({ ...campaignForm, airdropEnabled: e.target.checked })}
                          className="rounded text-emerald-400 focus:ring-emerald-400"
                        />
                        <span className="text-slate-300 font-bold">Aktifkan Airdrop</span>
                      </label>
                    </div>

                    {campaignForm.airdropEnabled !== false && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-1">Jumlah Hadiah per Klaim:</label>
                          <input
                            type="number"
                            value={campaignForm.airdropAmount !== undefined ? campaignForm.airdropAmount : 5000}
                            onChange={e => setCampaignForm({ ...campaignForm, airdropAmount: parseFloat(e.target.value) || 0 })}
                            placeholder="5000"
                            className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs text-white font-mono focus:outline-none focus:border-emerald-400"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-1">Biaya Gas Klaim (ETH, 0 = Gratis):</label>
                          <input
                            type="number"
                            step="0.00005"
                            value={campaignForm.airdropFeeEth !== undefined ? campaignForm.airdropFeeEth : 0.0002}
                            onChange={e => setCampaignForm({ ...campaignForm, airdropFeeEth: parseFloat(e.target.value) || 0 })}
                            placeholder="0.0002"
                            className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs text-white font-mono focus:outline-none focus:border-amber-400"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Inline Warning/Error Banner */}
                  {saveErrorMessage && (
                    <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <div className="font-bold text-rose-200 text-[11px] uppercase tracking-wide">Perhatian Diperlukan:</div>
                        <div className="text-xs leading-relaxed">{saveErrorMessage}</div>
                      </div>
                    </div>
                  )}

                  {/* Submit Button */}
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={handleSaveCampaignForm}
                      disabled={isSavingCampaign}
                      className="flex-1 py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow-lg shadow-[#00f0ff]/20 transition-all active:scale-98 disabled:opacity-60 flex items-center justify-center gap-2"
                    >
                      {isSavingCampaign ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin text-black" />
                          <span>Menyimpan & Mempublikasikan...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Simpan & Publikasikan Presale Koin</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingCampaign(false)}
                      disabled={isSavingCampaign}
                      className="px-4 py-3 bg-[#1d2736] text-slate-300 hover:text-white text-xs font-semibold rounded-xl disabled:opacity-50"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: DEVELOPER AIRDROP & REWARDS CONTROL */}
          {activeTab === 'airdrop_control' && (
            <div className="space-y-4">
              {/* Header Banner */}
              <div className="bg-gradient-to-r from-emerald-950/80 via-[#0e272a] to-[#141d2b] border border-emerald-500/40 p-4 rounded-2xl shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="p-2 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-xl">
                      <Gift className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                        <span>Pusat Kendali Airdrop On-Chain (Atur Sesuka Hati)</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                          airdropEnabled ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        }`}>
                          {airdropEnabled ? '● SEDANG AKTIF' : '○ NONAKTIF'}
                        </span>
                      </h3>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        Atur nominal token airdrop, tentukan biaya gas on-chain, aktifkan mode testing unlimited claims, serta ubah teks judul & banner ID/EN sesuka Anda secara instan.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      NativeBridge.hapticFeedback('medium');
                      setAirdropEnabled(!airdropEnabled);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-md ${
                      airdropEnabled
                        ? 'bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/50 text-rose-300'
                        : 'bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold shadow-emerald-500/30'
                    }`}
                  >
                    {airdropEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{airdropEnabled ? 'Jeda Airdrop (Matikan)' : 'Aktifkan Airdrop Sekarang'}</span>
                  </button>
                </div>
              </div>

              {/* Pilih Koin Target Airdrop */}
              <div className="bg-[#141b26] border border-[#222c3c] p-4 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Coins className="w-4 h-4 text-[#00f0ff]" />
                    <span>Pilih Koin Target Airdrop</span>
                  </label>
                  <span className="text-[10px] text-slate-400">
                    {(presaleCampaigns || []).length} Koin Terdaftar
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {(presaleCampaigns || []).map(camp => {
                    const isSelected = (activeAirdropCampaign?.id === camp.id);
                    return (
                      <button
                        key={camp.id}
                        type="button"
                        onClick={() => {
                          NativeBridge.hapticFeedback('light');
                          setAirdropTargetCampaignId(camp.id);
                        }}
                        className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2.5 cursor-pointer ${
                          isSelected
                            ? 'bg-gradient-to-r from-emerald-500/20 to-teal-500/10 border-emerald-400 text-white shadow-md'
                            : 'bg-[#0d121a] border-[#212c3d] text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-[#161f2c] border border-slate-700 p-1 flex items-center justify-center shrink-0">
                            {camp.logoUrl ? (
                              <img src={camp.logoUrl} alt={camp.tokenSymbol} className="w-full h-full object-contain rounded-lg" />
                            ) : (
                              <CryptoIcon symbol={camp.tokenSymbol} size={22} />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-white truncate">
                              ${camp.tokenSymbol}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              {camp.tokenName} • {camp.networkId}
                            </div>
                          </div>
                        </div>

                        {isSelected && (
                          <div className="w-5 h-5 rounded-full bg-emerald-400 text-black flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Form Konfigurasi Airdrop */}
              {activeAirdropCampaign && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Card 1: Nominal Hadiah & Simbol Token */}
                  <div className="bg-[#141b26] border border-[#222c3c] p-4 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between border-b border-[#212c3d] pb-2">
                      <div className="flex items-center gap-2">
                        <Gift className="w-4 h-4 text-emerald-400" />
                        <span className="text-xs font-bold text-white">1. Jumlah Token Hadiah per Klaim</span>
                      </div>
                      <span className="text-[10px] font-mono text-emerald-400 font-bold">
                        ${activeAirdropCampaign.tokenSymbol}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] text-slate-300 font-medium">
                        Nominal Token yang Diterima Pengguna:
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          value={airdropAmountInput}
                          onChange={e => setAirdropAmountInput(e.target.value)}
                          placeholder="Contoh: 5000"
                          className="w-full bg-[#0d121a] border border-[#212c3d] focus:border-emerald-400 rounded-xl py-2.5 px-3 text-sm font-mono text-white focus:outline-none transition-colors"
                        />
                        <span className="absolute right-3 top-2.5 text-xs font-bold text-slate-400 font-mono">
                          ${activeAirdropCampaign.tokenSymbol}
                        </span>
                      </div>
                    </div>

                    {/* Quick Preset Buttons */}
                    <div className="space-y-1">
                      <div className="text-[10px] text-slate-400">Pilihan Cepat (Klik untuk Ubah Instan):</div>
                      <div className="flex flex-wrap gap-1.5">
                        {['500', '1000', '2500', '5000', '10000', '25000', '50000', '100000'].map(val => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => {
                              NativeBridge.hapticFeedback('light');
                              setAirdropAmountInput(val);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold transition-all cursor-pointer ${
                              airdropAmountInput === val
                                ? 'bg-emerald-400 text-black shadow'
                                : 'bg-[#0d121a] hover:bg-[#1a2332] text-slate-300 border border-[#212c3d]'
                            }`}
                          >
                            +{parseInt(val).toLocaleString()}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-300 space-y-1">
                      <div className="flex items-center justify-between font-mono">
                        <span>Estimasi Nilai Listing:</span>
                        <span className="font-bold">
                          ~${((parseFloat(airdropAmountInput) || 0) * (activeAirdropCampaign.listingPriceUsd || (activeAirdropCampaign.presalePriceUsd * 2.8))).toFixed(2)} USD
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card 2: Biaya On-Chain & Treasury Gas */}
                  <div className="bg-[#141b26] border border-[#222c3c] p-4 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between border-b border-[#212c3d] pb-2">
                      <div className="flex items-center gap-2">
                        <Zap className="w-4 h-4 text-amber-400" />
                        <span className="text-xs font-bold text-white">2. Biaya Gas Jaringan On-Chain</span>
                      </div>
                      <span className="text-[10px] font-mono text-amber-400 font-bold">
                        {SUPPORTED_NETWORKS[activeAirdropCampaign.networkId]?.currencySymbol || 'ETH'}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] text-slate-300 font-medium">
                          Biaya Gas yang Dikenakan saat Klaim:
                        </label>
                        <span className="text-[10px] text-slate-400 font-mono">
                          Isi 0 untuk Klaim Gratis
                        </span>
                      </div>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.00005"
                          value={airdropFeeInput}
                          onChange={e => setAirdropFeeInput(e.target.value)}
                          placeholder="Contoh: 0.0002"
                          className="w-full bg-[#0d121a] border border-[#212c3d] focus:border-amber-400 rounded-xl py-2.5 px-3 text-sm font-mono text-white focus:outline-none transition-colors"
                        />
                        <span className="absolute right-3 top-2.5 text-xs font-bold text-slate-400 font-mono">
                          {SUPPORTED_NETWORKS[activeAirdropCampaign.networkId]?.currencySymbol || 'ETH'}
                        </span>
                      </div>
                    </div>

                    {/* Quick Gas Fee Presets */}
                    <div className="space-y-1">
                      <div className="text-[10px] text-slate-400">Pilihan Cepat Gas Fee:</div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { label: 'Gratis (0)', val: '0' },
                          { label: '0.0001 ETH', val: '0.0001' },
                          { label: '0.0002 ETH (Std)', val: '0.0002' },
                          { label: '0.0005 ETH', val: '0.0005' },
                          { label: '0.001 ETH', val: '0.001' }
                        ].map(item => (
                          <button
                            key={item.val}
                            type="button"
                            onClick={() => {
                              NativeBridge.hapticFeedback('light');
                              setAirdropFeeInput(item.val);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold transition-all cursor-pointer ${
                              airdropFeeInput === item.val
                                ? 'bg-amber-400 text-black shadow'
                                : 'bg-[#0d121a] hover:bg-[#1a2332] text-slate-300 border border-[#212c3d]'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Dompet Treasury Penerima Gas */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] text-slate-300 font-medium">Dompet Kas Pengembang (Treasury):</label>
                        {activeAccount?.address && (
                          <button
                            type="button"
                            onClick={() => {
                              NativeBridge.hapticFeedback('light');
                              setAirdropTreasuryInput(activeAccount.address);
                            }}
                            className="text-[10px] text-[#00f0ff] hover:underline"
                          >
                            Gunakan Dompet Saya ({activeAccount.address.slice(0, 6)}...{activeAccount.address.slice(-4)})
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        value={airdropTreasuryInput}
                        onChange={e => setAirdropTreasuryInput(e.target.value.trim())}
                        placeholder="0x..."
                        className="w-full bg-[#0d121a] border border-[#212c3d] focus:border-[#00f0ff] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  {/* Card 3: Kebijakan Klaim & Testing Mode */}
                  <div className="bg-[#141b26] border border-[#222c3c] p-4 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between border-b border-[#212c3d] pb-2">
                      <div className="flex items-center gap-2">
                        <RotateCcw className="w-4 h-4 text-[#00f0ff]" />
                        <span className="text-xs font-bold text-white">3. Mode Klaim & Kuota (Testing Mode)</span>
                      </div>
                      <span className="text-[10px] font-mono text-cyan-400 font-bold">
                        {airdropUnlimitedClaims ? 'UNLIMITED' : '1x PER WALLET'}
                      </span>
                    </div>

                    {/* Toggle Unlimited Claims */}
                    <div className="p-3 rounded-xl bg-[#0d121a] border border-[#212c3d] flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-white flex items-center gap-1.5">
                          <span>Izinkan Klaim Berulang Kali (Testing Mode)</span>
                          {airdropUnlimitedClaims && (
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 leading-relaxed">
                          Bila aktif, alamat dompet yang sama dapat mengklaim airdrop berkali-kali tanpa dibatasi 1 kali. Sangat bermanfaat untuk uji coba berulang oleh tim pengembang.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          NativeBridge.hapticFeedback('medium');
                          setAirdropUnlimitedClaims(!airdropUnlimitedClaims);
                        }}
                        className={`w-12 h-6 rounded-full transition-colors flex items-center p-1 shrink-0 ${
                          airdropUnlimitedClaims ? 'bg-emerald-400' : 'bg-slate-700'
                        }`}
                      >
                        <div
                          className={`w-4 h-4 rounded-full bg-black transition-transform ${
                            airdropUnlimitedClaims ? 'translate-x-6' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    {/* Max Total Claims */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] text-slate-300 font-medium">
                          Batas Maksimal Kuota Klaim Seluruh Dunia (Opsional):
                        </label>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {airdropMaxClaimsInput ? `${parseInt(airdropMaxClaimsInput).toLocaleString()} Kuota` : 'Tanpa Batas'}
                        </span>
                      </div>
                      <input
                        type="number"
                        value={airdropMaxClaimsInput}
                        onChange={e => setAirdropMaxClaimsInput(e.target.value)}
                        placeholder="Kosongkan untuk tanpa batas kuota (unlimited)"
                        className="w-full bg-[#0d121a] border border-[#212c3d] focus:border-[#00f0ff] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  {/* Card 4: Kustomisasi Teks Banner & Notifikasi (Bilingual ID/EN) */}
                  <div className="bg-[#141b26] border border-[#222c3c] p-4 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between border-b border-[#212c3d] pb-2">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-purple-400" />
                        <span className="text-xs font-bold text-white">4. Kustomisasi Judul & Teks Notifikasi (ID / EN)</span>
                      </div>
                      <span className="text-[10px] font-mono text-purple-400 font-bold">
                        BILINGUAL
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="space-y-1">
                        <label className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                          Judul Banner (Bahasa Indonesia):
                        </label>
                        <input
                          type="text"
                          value={airdropTitleIdInput}
                          onChange={e => setAirdropTitleIdInput(e.target.value)}
                          placeholder={`Contoh: 🎁 Klaim Airdrop ${(parseFloat(airdropAmountInput) || 5000).toLocaleString()} $${activeAirdropCampaign.tokenSymbol}`}
                          className="w-full bg-[#0d121a] border border-[#212c3d] focus:border-purple-400 rounded-xl py-2 px-3 text-xs text-white focus:outline-none transition-colors"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                          Banner Title (English):
                        </label>
                        <input
                          type="text"
                          value={airdropTitleEnInput}
                          onChange={e => setAirdropTitleEnInput(e.target.value)}
                          placeholder={`Example: 🎁 Claim ${(parseFloat(airdropAmountInput) || 5000).toLocaleString()} $${activeAirdropCampaign.tokenSymbol} Airdrop`}
                          className="w-full bg-[#0d121a] border border-[#212c3d] focus:border-purple-400 rounded-xl py-2 px-3 text-xs text-white focus:outline-none transition-colors"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                          Deskripsi / Syarat (Bahasa Indonesia):
                        </label>
                        <input
                          type="text"
                          value={airdropDescIdInput}
                          onChange={e => setAirdropDescIdInput(e.target.value)}
                          placeholder="Hadiah on-chain otomatis langsung masuk saldo dompet."
                          className="w-full bg-[#0d121a] border border-[#212c3d] focus:border-purple-400 rounded-xl py-2 px-3 text-xs text-white focus:outline-none transition-colors"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                          Description (English):
                        </label>
                        <input
                          type="text"
                          value={airdropDescEnInput}
                          onChange={e => setAirdropDescEnInput(e.target.value)}
                          placeholder="Direct on-chain allocation credited to your wallet balance."
                          className="w-full bg-[#0d121a] border border-[#212c3d] focus:border-purple-400 rounded-xl py-2 px-3 text-xs text-white focus:outline-none transition-colors"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Tombol Simpan Utama */}
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={isSavingAirdrop || !activeAirdropCampaign}
                  onClick={handleSaveAirdropSettings}
                  className="flex-1 py-3.5 bg-gradient-to-r from-emerald-400 via-teal-400 to-[#00f0ff] hover:from-emerald-300 hover:to-[#33f3ff] text-black font-black text-xs rounded-2xl shadow-xl shadow-emerald-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98 disabled:opacity-60"
                >
                  {isSavingAirdrop ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-black" />
                      <span>Menyimpan & Menyiarkan ke Seluruh Jaringan...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-black" />
                      <span>💾 Simpan Pengaturan Airdrop (Terapkan Real-Time)</span>
                    </>
                  )}
                </button>
              </div>

              {/* Card 5: Developer Live Testing & Reset Action Hub */}
              <div className="bg-[#141b26] border border-[#222c3c] p-4 rounded-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-[#212c3d] pb-2">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#00f0ff]" />
                    <span className="text-xs font-bold text-white">Alat Pengujian & Reset Developer (Developer Testing Hub)</span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">
                    Dompet Aktif: {activeAccount?.address ? formatAddress(activeAccount.address) : 'Belum Terhubung'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {/* Uji Klaim Langsung */}
                  <button
                    type="button"
                    disabled={isTestingClaim || !activeAirdropCampaign}
                    onClick={handleTestClaimNow}
                    className="p-3 rounded-xl bg-gradient-to-r from-emerald-500/15 to-teal-500/15 hover:from-emerald-500/25 hover:to-teal-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-bold transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer active:scale-95 shadow-sm"
                  >
                    <Gift className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{isTestingClaim ? 'Memproses Klaim...' : '🧪 Uji Klaim ke Dompet Saya'}</span>
                    <span className="text-[9.5px] text-slate-400 font-normal">Klaim alokasi via smart contract</span>
                  </button>

                  {/* Reset Klaim Dompet Aktif */}
                  <button
                    type="button"
                    onClick={handleResetCurrentWalletClaim}
                    className="p-3 rounded-xl bg-[#0e1622] hover:bg-[#152030] border border-[#00f0ff]/40 text-[#00f0ff] text-xs font-bold transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer active:scale-95 shadow-sm"
                  >
                    <RotateCcw className="w-4 h-4 text-[#00f0ff] shrink-0" />
                    <span>🔄 Reset Status Klaim Dompet Saya</span>
                    <span className="text-[9.5px] text-slate-400 font-normal">Izinkan dompet ini klaim ulang</span>
                  </button>

                  {/* Reset Semua Klaim */}
                  <button
                    type="button"
                    onClick={handleResetAllAirdropClaims}
                    className="p-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-bold transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer active:scale-95 shadow-sm"
                  >
                    <Trash2 className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>🗑️ Reset Semua Database Klaim</span>
                    <span className="text-[9.5px] text-slate-400 font-normal">Kosongkan semua riwayat klaim</span>
                  </button>
                </div>

                {/* Instant Token Mint/Inject */}
                <div className="p-3.5 rounded-xl bg-[#0d121a] border border-[#212c3d] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                      <Zap className="w-3.5 h-3.5 text-amber-400" />
                      <span>Suntik Saldo Token Langsung (Instant Credit / Mint Tanpa Biaya)</span>
                    </div>
                    <span className="text-[10px] text-amber-300 font-mono">Bypass Blockchain</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">Simbol Token:</label>
                      <input
                        type="text"
                        value={airdropInjectTokenSymbol}
                        onChange={e => setAirdropInjectTokenSymbol(e.target.value.toUpperCase())}
                        placeholder="BROCK"
                        className="w-full bg-[#141b26] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">Jumlah Token:</label>
                      <input
                        type="number"
                        value={injectAmountInput}
                        onChange={e => setInjectAmountInput(e.target.value)}
                        placeholder="5000"
                        className="w-full bg-[#141b26] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">Target Dompet:</label>
                      <input
                        type="text"
                        value={injectTargetAddress}
                        onChange={e => setInjectTargetAddress(e.target.value.trim())}
                        placeholder={activeAccount?.address || '0x...'}
                        className="w-full bg-[#141b26] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isInjectingReward}
                    onClick={handleDirectInjectReward}
                    className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-black font-black text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-60"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>⚡ Suntik Saldo Token Sekarang (+{parseFloat(injectAmountInput || '0').toLocaleString()} ${airdropInjectTokenSymbol})</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: FUTURES TRADING CONTROL & DEVELOPER PROTOCOL REVENUE */}
          {activeTab === 'futures' && (
            <div className="space-y-4">
              {/* Quick Jump Banner to Listing Koin & Bot Market Maker */}
              <div className="p-3.5 bg-gradient-to-r from-[#7000ff]/20 to-[#00f0ff]/10 border border-[#7000ff]/40 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-[#7000ff]/30 text-[#00f0ff] rounded-xl border border-[#7000ff]/40 shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <span>Listing Koin & Bot Market Maker & Dev Fee Take Profit</span>
                      <span className="px-1.5 py-0.2 text-[9px] bg-purple-500/20 text-purple-300 rounded font-bold">
                        Eksklusif Dev
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Kelola listing koin baru, jalankan bot chart volume 24 jam, dan atur potongan fee kas pengembang saat take profit ({botDevFeeConfigState.feePercent}%).
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('bot_market_maker')}
                  className="px-3 py-1.5 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow transition-all shrink-0 flex items-center gap-1 self-start sm:self-auto"
                >
                  <span>Buka Kontrol Bot & Listing</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl">
                  <div className="text-[11px] text-slate-400 font-medium">Total Revenue Fee Futures</div>
                  <div className="text-xl font-extrabold text-amber-400 font-mono mt-1">
                    ${futuresPositions.reduce((acc, p) => acc + (p.openFeeUsd || 0) + (p.closeFeeUsd || 0), 0).toFixed(2)} USD
                  </div>
                  <div className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1">
                    <Shield className="w-3 h-3" /> Langsung masuk ke Treasury Dev
                  </div>
                </div>

                <div className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl">
                  <div className="text-[11px] text-slate-400 font-medium">Posisi Futures Aktif</div>
                  <div className="text-xl font-extrabold text-white font-mono mt-1">
                    {(futuresPositions || []).filter(p => p.status === 'open').length} Order
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">
                    Notional: ${(futuresPositions || []).filter(p => p.status === 'open').reduce((a, b) => a + b.notionalSizeUsd, 0).toLocaleString()} USD
                  </div>
                </div>

                <div className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl">
                  <div className="text-[11px] text-slate-400 font-medium">Status Engine & Server Sync</div>
                  <div className="text-xl font-extrabold text-emerald-400 font-mono mt-1 flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    ACTIVE
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">
                    Terintegrasi ke semua koin & wallet
                  </div>
                </div>
              </div>

              {/* Futures Protocol Configuration Form */}
              <div className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-[#212c3d] pb-2">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-[#00f0ff]" />
                      Pengaturan Biaya & Parameter Trading Futures
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Setting potongan fee developer, leverage maksimal, dan dompet treasury penerima keuntungan.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/30 text-[#00f0ff] text-xs font-mono font-bold">
                    Dev Fee: {futuresFeePercent}%
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Biaya Protokol Developer (% Per Trade)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      max="5"
                      value={futuresFeePercent}
                      onChange={e => setFuturesFeePercent(parseFloat(e.target.value) || 0)}
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2.5 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                    <span className="text-[10px] text-slate-500">Dipotong otomatis dari saldo margin user saat open & close position.</span>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Maksimum Leverage</label>
                    <select
                      value={futuresMaxLeverage}
                      onChange={e => setFuturesMaxLeverage(parseInt(e.target.value))}
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2.5 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                    >
                      <option value="10">10x Leverage</option>
                      <option value="20">20x Leverage</option>
                      <option value="50">50x Leverage</option>
                      <option value="100">100x Leverage (Maksimal)</option>
                      <option value="125">125x Leverage (High Risk)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Minimum Margin (USD)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.1"
                      value={futuresMinMarginUsd}
                      onChange={e => setFuturesMinMarginUsd(parseFloat(e.target.value) || 1.0)}
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2.5 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Maintenance Margin (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      max="10"
                      value={futuresMaintenanceMargin}
                      onChange={e => setFuturesMaintenanceMargin(parseFloat(e.target.value) || 0.5)}
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2.5 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Treasury EVM Address (Penerima Kas Fee Developer)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={futuresFeeRecipient}
                      onChange={e => setFuturesFeeRecipient(e.target.value)}
                      placeholder="0x..."
                      className="flex-1 bg-[#0d121a] border border-[#212c3d] rounded-xl py-2.5 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                    <button
                      onClick={() => setFuturesFeeRecipient(activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435')}
                      className="px-3 py-2 bg-[#1d2736] hover:bg-[#253245] text-slate-300 text-xs rounded-xl font-semibold shrink-0"
                    >
                      Gunakan Wallet Saya
                    </button>
                  </div>
                </div>

                <button
                  onClick={handleSaveFuturesConfig}
                  className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow-lg shadow-[#00f0ff]/20 transition-all active:scale-98"
                >
                  {futuresSavedSuccess ? '✓ Pengaturan Futures Berhasil Disimpan!' : 'Simpan Pengaturan Futures & Kas Developer'}
                </button>
              </div>

              {/* Live Open & Closed Positions Feed with Full Inspector & Controls */}
              <div className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#222c3c] pb-3">
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                      <span>Daftar Posisi User di Server</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-[#00f0ff]/10 text-[#00f0ff] font-mono font-bold">
                        {(futuresPositions || []).length} Total
                      </span>
                    </h4>
                    <p className="text-[10px] text-slate-400">
                      Pantau seluruh posisi Long/Short user secara realtime, rincian PnL, margin, harga likuidasi, dan fee developer.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isRefreshingFutures}
                    onClick={async () => {
                      setIsRefreshingFutures(true);
                      try {
                        await fetchServerFuturesPositions?.();
                        showToast({ type: 'success', title: 'Data Posisi Terupdate', message: 'Data posisi futures telah disinkronkan dari server.' });
                      } catch {
                        showToast({ type: 'error', title: 'Gagal Sinkron', message: 'Tidak dapat memperbarui data posisi.' });
                      } finally {
                        setIsRefreshingFutures(false);
                      }
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1d2736] hover:bg-[#253245] text-slate-200 text-xs rounded-xl font-bold transition-all disabled:opacity-50 self-start sm:self-auto"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-[#00f0ff] ${isRefreshingFutures ? 'animate-spin' : ''}`} />
                    <span>{isRefreshingFutures ? 'Menyinkronkan...' : 'Sinkron Server'}</span>
                  </button>
                </div>

                {/* Filters & Search Bar */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 text-xs">
                  {/* Status Tabs */}
                  <div className="flex flex-wrap items-center gap-1 bg-[#0d121a] p-1 rounded-xl border border-[#212c3d]">
                    {(['all', 'open', 'closed', 'demo', 'real'] as const).map(tab => {
                      const count = (futuresPositions || []).filter(p => {
                        if (tab === 'all') return true;
                        if (tab === 'open') return p.status === 'open';
                        if (tab === 'closed') return p.status === 'closed' || p.status === 'liquidated';
                        if (tab === 'demo') return p.isDemo === true;
                        if (tab === 'real') return !p.isDemo;
                        return true;
                      }).length;
                      const labels = { all: 'Semua', open: 'Live', closed: 'Ditutup', demo: 'Demo', real: 'On-Chain' };
                      return (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setAdminFuturesFilter(tab)}
                          className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all ${
                            adminFuturesFilter === tab
                              ? 'bg-[#00f0ff] text-black shadow-sm'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {labels[tab]} ({count})
                        </button>
                      );
                    })}
                  </div>

                  {/* Search box */}
                  <div className="relative flex-1 max-w-xs">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Cari wallet (0x...) atau koin..."
                      value={adminFuturesSearch}
                      onChange={e => setAdminFuturesSearch(e.target.value)}
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>
                </div>

                {/* Filtered positions list */}
                {(() => {
                  const filtered = (futuresPositions || []).filter(pos => {
                    if (adminFuturesFilter === 'open' && pos.status !== 'open') return false;
                    if (adminFuturesFilter === 'closed' && pos.status !== 'closed' && pos.status !== 'liquidated') return false;
                    if (adminFuturesFilter === 'demo' && !pos.isDemo) return false;
                    if (adminFuturesFilter === 'real' && pos.isDemo) return false;

                    if (adminFuturesSearch.trim()) {
                      const q = adminFuturesSearch.toLowerCase();
                      const matchAddr = (pos.userAddress || '').toLowerCase().includes(q);
                      const matchSym = (pos.symbol || '').toLowerCase().includes(q);
                      const matchBase = (pos.baseSymbol || '').toLowerCase().includes(q);
                      if (!matchAddr && !matchSym && !matchBase) return false;
                    }
                    return true;
                  });

                  if (filtered.length === 0) {
                    return (
                      <div className="p-8 text-center text-xs text-slate-500 bg-[#0d121a] rounded-xl border border-[#212c3d] space-y-1">
                        <div className="font-semibold text-slate-400">Tidak ada posisi yang cocok</div>
                        <p className="text-[11px]">
                          {adminFuturesSearch ? 'Coba ubah kata kunci pencarian.' : 'Belum ada posisi trading yang sesuai dengan filter.'}
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                      {filtered.map(pos => {
                        const isPosOpen = pos.status === 'open';
                        const isClosing = isClosingPositionId === pos.id;
                        const openDateStr = pos.openedAt ? new Date(pos.openedAt).toLocaleString('id-ID') : '--';
                        const closedDateStr = pos.closedAt ? new Date(pos.closedAt).toLocaleString('id-ID') : null;

                        return (
                          <div
                            key={pos.id}
                            className={`p-3.5 rounded-xl border transition-all text-xs ${
                              isPosOpen
                                ? 'bg-[#0d121a] border-[#222f42] hover:border-[#00f0ff]/40'
                                : 'bg-[#0b0e14] border-[#1a222f] opacity-85'
                            }`}
                          >
                            {/* Card Top Row: Side, Symbol, Status, Timestamps */}
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1f293a] pb-2">
                              <div className="flex items-center gap-2">
                                <span className={`px-2.5 py-0.5 text-[11px] font-extrabold rounded-md ${
                                  pos.side === 'long'
                                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                    : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                                }`}>
                                  {pos.side.toUpperCase()} {pos.leverage}x
                                </span>
                                <span className="text-white font-extrabold text-sm">{pos.symbol}</span>
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  pos.isDemo
                                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                    : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                }`}>
                                  {pos.isDemo ? 'DEMO' : 'ON-CHAIN'}
                                </span>
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  isPosOpen
                                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                    : 'bg-slate-700/30 text-slate-400 border border-slate-700'
                                }`}>
                                  {pos.status}
                                </span>
                              </div>

                              <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1.5">
                                <Clock className="w-3 h-3 text-slate-500" />
                                <span>Buka: {openDateStr}</span>
                                {closedDateStr && <span>| Tutup: {closedDateStr}</span>}
                              </div>
                            </div>

                            {/* User Wallet Address row */}
                            <div className="py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono border-b border-[#18202d]">
                              <div className="flex items-center gap-1.5">
                                <span className="text-slate-400">Wallet User:</span>
                                <span className="text-[#00f0ff] font-bold bg-[#141d2b] px-2 py-0.5 rounded">
                                  {pos.userAddress || '0x(Anonymous/Guest)'}
                                </span>
                                {pos.userAddress && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard.writeText(pos.userAddress || '');
                                      setCopiedText(pos.userAddress || '');
                                      showToast({ type: 'info', title: 'Alamat Disalin', message: pos.userAddress || '' });
                                      setTimeout(() => setCopiedText(null), 2000);
                                    }}
                                    className="p-1 rounded bg-[#1d2736] hover:bg-[#253245] text-slate-300 transition-all"
                                    title="Salin Alamat Wallet"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="text-slate-400">Jaminan:</span>
                                <span className="text-white font-bold">{pos.collateralSymbol || 'USDT'}</span>
                              </div>
                            </div>

                            {/* Financial Details Grid */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2.5 font-mono text-[11px]">
                              <div className="bg-[#121822] p-2 rounded-lg border border-[#1b2533]">
                                <div className="text-slate-400 text-[10px]">Harga Masuk (Entry)</div>
                                <div className="text-white font-bold">
                                  ${pos.entryPrice >= 1 ? pos.entryPrice.toLocaleString() : pos.entryPrice.toFixed(6)}
                                </div>
                              </div>

                              <div className="bg-[#121822] p-2 rounded-lg border border-[#1b2533]">
                                <div className="text-slate-400 text-[10px]">{isPosOpen ? 'Harga Pasar (Mark)' : 'Harga Tutup'}</div>
                                <div className="text-[#00f0ff] font-bold">
                                  ${(pos.closePrice || pos.markPrice) >= 1 ? (pos.closePrice || pos.markPrice).toLocaleString() : (pos.closePrice || pos.markPrice).toFixed(6)}
                                </div>
                              </div>

                              <div className="bg-[#121822] p-2 rounded-lg border border-[#1b2533]">
                                <div className="text-slate-400 text-[10px]">Harga Likuidasi</div>
                                <div className="text-amber-400 font-bold">
                                  {pos.liquidationPrice > 0 ? `$${pos.liquidationPrice >= 1 ? pos.liquidationPrice.toLocaleString() : pos.liquidationPrice.toFixed(6)}` : '--'}
                                </div>
                              </div>

                              <div className="bg-[#121822] p-2 rounded-lg border border-[#1b2533]">
                                <div className="text-slate-400 text-[10px]">Margin / Nilai Kontrak</div>
                                <div className="text-white font-bold">
                                  ${pos.marginUsd.toFixed(2)} <span className="text-slate-500 font-normal">/ ${(pos.notionalSizeUsd || (pos.marginUsd * pos.leverage)).toFixed(2)}</span>
                                </div>
                              </div>

                              <div className="bg-[#121822] p-2 rounded-lg border border-[#1b2533]">
                                <div className="text-slate-400 text-[10px]">Fee Developer Kas</div>
                                <div className="text-emerald-400 font-bold">
                                  +${((pos.openFeeUsd || 0) + (pos.closeFeeUsd || 0)).toFixed(4)} USD
                                </div>
                              </div>

                              <div className="bg-[#121822] p-2 rounded-lg border border-[#1b2533]">
                                <div className="text-slate-400 text-[10px]">PnL Posisi ({pos.pnlPercent >= 0 ? '+' : ''}{pos.pnlPercent.toFixed(1)}%)</div>
                                <div className={`font-extrabold text-xs ${
                                  (isPosOpen ? pos.pnlUsd : (pos.realizedPnlUsd ?? pos.pnlUsd)) >= 0
                                    ? 'text-emerald-400'
                                    : 'text-rose-400'
                                }`}>
                                  {(isPosOpen ? pos.pnlUsd : (pos.realizedPnlUsd ?? pos.pnlUsd)) >= 0 ? '+' : ''}
                                  ${(isPosOpen ? pos.pnlUsd : (pos.realizedPnlUsd ?? pos.pnlUsd)).toFixed(2)}
                                </div>
                              </div>

                              <div className="bg-[#121822] p-2 rounded-lg border border-[#1b2533]">
                                <div className="text-slate-400 text-[10px]">Take Profit / Stop Loss</div>
                                <div className="text-slate-300">
                                  {pos.takeProfitPrice || pos.stopLossPrice
                                    ? `TP: $${pos.takeProfitPrice || '--'} | SL: $${pos.stopLossPrice || '--'}`
                                    : 'Tidak diatur'}
                                </div>
                              </div>

                              <div className="bg-[#121822] p-2 rounded-lg border border-[#1b2533] flex items-center justify-end">
                                {isPosOpen ? (
                                  confirmClosePosId === pos.id ? (
                                    <div className="w-full flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        disabled={isClosing}
                                        onClick={async () => {
                                          setConfirmClosePosId(null);
                                          setIsClosingPositionId(pos.id);
                                          try {
                                            const result = await adminForceCloseFuturesPosition(pos);
                                            if (result.success) {
                                              showToast({
                                                type: 'success',
                                                title: 'Posisi Ditutup oleh Admin',
                                                message: result.message || `Posisi ${pos.symbol} telah ditutup.`
                                              });
                                            } else {
                                              showToast({
                                                type: 'error',
                                                title: 'Gagal Menutup Posisi',
                                                message: result.message || 'Gagal menutup posisi.'
                                              });
                                            }
                                          } catch (err: any) {
                                            showToast({
                                              type: 'error',
                                              title: 'Error',
                                              message: err?.message || 'Gagal menutup posisi.'
                                            });
                                          } finally {
                                            setIsClosingPositionId(null);
                                          }
                                        }}
                                        className="flex-1 py-1.5 px-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-bold text-[10px] transition-all disabled:opacity-50 text-center"
                                      >
                                        {isClosing ? 'Menutup...' : 'Ya, Tutup'}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isClosing}
                                        onClick={() => setConfirmClosePosId(null)}
                                        className="py-1.5 px-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg font-bold text-[10px] transition-all"
                                      >
                                        Batal
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={isClosing}
                                      onClick={() => setConfirmClosePosId(pos.id)}
                                      className="w-full py-1.5 px-2 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 rounded-lg font-bold text-[10px] transition-all disabled:opacity-50 text-center"
                                    >
                                      {isClosing ? 'Menutup...' : 'Tutup Posisi (Force)'}
                                    </button>
                                  )
                                ) : confirmDeletePosId === pos.id ? (
                                  <div className="w-full flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        setConfirmDeletePosId(null);
                                        try {
                                          const result = await adminDeleteFuturesPosition(pos.id);
                                          if (result.success) {
                                            showToast({ type: 'success', title: 'Posisi Dihapus', message: result.message || 'Riwayat posisi berhasil dihapus.' });
                                          }
                                        } catch {}
                                      }}
                                      className="flex-1 py-1.5 px-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-bold text-[10px] transition-all text-center"
                                    >
                                      Ya, Hapus
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeletePosId(null)}
                                      className="py-1.5 px-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg font-bold text-[10px] transition-all"
                                    >
                                      Batal
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeletePosId(pos.id)}
                                    className="w-full py-1.5 px-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-lg font-bold text-[10px] transition-all text-center flex items-center justify-center gap-1"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>Hapus Rekap</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* TAB: LISTING KOIN & BOT MARKET MAKER & BOT MEMECOIN DEV FEE (DEVELOPER CONTROL EXCLUSIVE) */}
          {activeTab === 'bot_market_maker' && (
            <div className="space-y-6">
              {/* SECTION 1: BOT MEMECOIN TAKE PROFIT FEE SETTING (DEV REVENUE) */}
              <div className="p-5 bg-gradient-to-br from-[#121926] to-[#0c1018] border border-[#00f0ff]/30 rounded-2xl shadow-xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-800 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#00f0ff]/20 to-[#7000ff]/20 border border-[#00f0ff]/40 flex items-center justify-center text-[#00f0ff]">
                      <DollarSign className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <span>Pengaturan Fee Developer Bot Memecoin (Take Profit)</span>
                        <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-[#00f0ff]/20 text-[#00f0ff] rounded-full border border-[#00f0ff]/30">
                          {botDevFeeConfigState.feePercent}% Dev Fee
                        </span>
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Potongan fee developer otomatis disetor ke Kas Pengembang setiap kali bot trading memecoin user mencatatkan Take Profit (untung).
                      </p>
                    </div>
                  </div>

                  <div className="px-3.5 py-2 bg-[#162030] border border-neutral-700/80 rounded-xl text-right shrink-0">
                    <div className="text-[10px] text-slate-400">Total Kas Dev dari Bot Memecoin</div>
                    <div className="text-sm font-mono font-black text-emerald-400">
                      ${(botDevFeeConfigState.totalCollectedUsd || 0).toFixed(2)} USD
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                      <span>Persentase Fee Developer Saat Take Profit (%)</span>
                      <span className="text-[10px] text-neutral-400 font-mono">Disarankan: 3% - 10%</span>
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="50"
                        value={botDevFeePercent}
                        onChange={e => setBotDevFeePercent(parseFloat(e.target.value) || 0)}
                        className="w-full bg-[#090d14] border border-[#212c3d] rounded-xl py-2.5 px-3 pr-10 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                      <span className="absolute right-3 top-2.5 text-xs text-neutral-500 font-bold">%</span>
                    </div>
                    <span className="text-[10px] text-slate-500">
                      Hanya dipotong saat trade profit. Posisi rugi/stop loss 100% bebas biaya (0%).
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300">
                      Alamat Wallet Kas Developer (Penerima Fee Bot)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={botDevFeeRecipient}
                        onChange={e => setBotDevFeeRecipient(e.target.value)}
                        placeholder="0x... atau Solana public key"
                        className="flex-1 bg-[#090d14] border border-[#212c3d] rounded-xl py-2.5 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                      <button
                        type="button"
                        onClick={() => setBotDevFeeRecipient(activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435')}
                        className="px-3 py-2 bg-[#1d2736] hover:bg-[#253245] text-slate-300 text-xs rounded-xl font-semibold shrink-0"
                      >
                        Wallet Saya
                      </button>
                    </div>
                    <span className="text-[10px] text-slate-500">
                      Fee take profit dari semua jaringan akan diakumulasikan ke rekening kas ini.
                    </span>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={handleSaveBotDevFee}
                    className="px-5 py-2.5 bg-gradient-to-r from-[#00f0ff] to-[#7000ff] hover:brightness-110 text-black font-extrabold text-xs rounded-xl shadow-lg shadow-[#00f0ff]/20 transition-all active:scale-98 flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 text-black" />
                    <span>{botDevFeeSavedSuccess ? '✓ Fee Developer Berhasil Disimpan!' : 'Simpan Pengaturan Fee Dev Bot'}</span>
                  </button>
                </div>
              </div>

              {/* SECTION 2: LISTING KOIN BARU KE FUTURES & MARKET (EKSKLUSIF DEVELOPER) */}
              <div className="p-5 bg-[#141b26] border border-[#222c3c] rounded-2xl space-y-4 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#212c3d] pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Coins className="w-4 h-4 text-[#00f0ff]" />
                      <span>Manajemen Listing Koin (Eksklusif Developer)</span>
                      <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-amber-500/20 text-amber-400 rounded-full border border-amber-500/30">
                        Khusus Dev
                      </span>
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Hanya Developer yang dapat menambah/menghapus listing koin. Seluruh pengguna biasa hanya dapat melihat dan memperdagangkan koin yang telah terdaftar.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsListingFormOpen(!isListingFormOpen)}
                    className="px-3.5 py-2 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow-md shadow-[#00f0ff]/20 transition-all flex items-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isListingFormOpen ? 'Tutup Formulir' : '+ Listing Koin Baru'}</span>
                  </button>
                </div>

                {/* Inline Form Listing Koin */}
                {isListingFormOpen && (
                  <form onSubmit={handleAddPairSubmit} className="p-4 bg-[#0d121a] border border-[#00f0ff]/30 rounded-xl space-y-3">
                    <div className="text-xs font-bold text-[#00f0ff] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Formulir Listing Koin Baru ke Futures & Market</span>
                    </div>

                    {/* Auto-Read Exchange Lookup Bar */}
                    <div className="p-3 bg-[#090d14] border border-[#00f0ff]/30 rounded-xl space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-[#00f0ff] flex items-center gap-1.5">
                          <Search className="w-3.5 h-3.5" />
                          Baca Otomatis Token Terdaftar di Bursa (Contoh: UNI)
                        </span>
                        <span className="text-[10px] text-slate-400">Otomatis isi Simbol, Logo, Harga & Kontrak</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={listingLookupQuery}
                          onChange={e => setListingLookupQuery(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleLookupListingExchange();
                            }
                          }}
                          placeholder="Ketik simbol / contract address (cth: UNI, AAVE, LINK, 0x...)"
                          className="flex-1 bg-[#141b26] border border-[#212c3d] rounded-lg py-2 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
                        />
                        <button
                          type="button"
                          onClick={() => handleLookupListingExchange()}
                          disabled={isLookingUpListing}
                          className="px-3.5 py-2 bg-[#00f0ff]/15 hover:bg-[#00f0ff] text-[#00f0ff] hover:text-black border border-[#00f0ff]/40 rounded-lg text-xs font-extrabold flex items-center gap-1.5 shrink-0 transition-colors disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isLookingUpListing ? 'animate-spin' : ''}`} />
                          <span>{isLookingUpListing ? 'Membaca...' : 'Baca Bursa'}</span>
                        </button>
                      </div>
                      {listingLookupMsg && (
                        <div className={`text-[10px] font-mono ${listingLookupMsg.startsWith('✓') ? 'text-emerald-300' : 'text-rose-300'}`}>
                          {listingLookupMsg}
                        </div>
                      )}
                      {listingLookupCandidates.length > 1 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {listingLookupCandidates.slice(0, 4).map((cand, idx) => (
                            <button
                              key={`${cand.symbol}-${cand.globalSource}-${idx}`}
                              type="button"
                              onClick={() => applyListingLookupCandidate(cand)}
                              className="px-2 py-1 bg-[#141b26] hover:bg-[#1c2636] border border-[#253349] rounded-lg text-[10px] text-white flex items-center gap-1.5 transition-colors"
                            >
                              <CryptoIcon symbol={cand.symbol} logoUrl={cand.logoUrl} size={16} />
                              <span className="font-bold">{cand.symbol}</span>
                              <span className="text-slate-400 font-mono">${cand.priceUsd}</span>
                              <span className="text-cyan-400 text-[9px]">{cand.globalSource}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs text-slate-300 font-semibold">Simbol Koin (misal: BROCK, PEPE)</label>
                        <input
                          type="text"
                          required
                          value={listingForm.baseSymbol}
                          onChange={e => setListingForm({ ...listingForm, baseSymbol: e.target.value.toUpperCase() })}
                          placeholder="PEPE"
                          className="w-full bg-[#141b26] border border-[#212c3d] rounded-lg py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs text-slate-300 font-semibold">Nama Pasangan (misal: Pepe Perpetual)</label>
                        <input
                          type="text"
                          value={listingForm.name}
                          onChange={e => setListingForm({ ...listingForm, name: e.target.value })}
                          placeholder="Pepe Perpetual"
                          className="w-full bg-[#141b26] border border-[#212c3d] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs text-slate-300 font-semibold">Harga Awal Listing (USD)</label>
                        <input
                          type="number"
                          step="0.0000001"
                          required
                          value={listingForm.initialPriceUsd}
                          onChange={e => setListingForm({ ...listingForm, initialPriceUsd: parseFloat(e.target.value) || 0 })}
                          placeholder="0.005"
                          className="w-full bg-[#141b26] border border-[#212c3d] rounded-lg py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs text-slate-300 font-semibold flex items-center justify-between gap-1.5">
                          <span>Jaringan Blockchain</span>
                          {listingNetworkAutoMode ? (
                            <span className="text-[10px] font-bold text-[#00f0ff] flex items-center gap-1">
                              {isAutoDetectingListingNet && <RefreshCw className="w-2.5 h-2.5 animate-spin" />}
                              <span>{isAutoDetectingListingNet ? 'Deteksi...' : 'Auto'}</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setListingNetworkAutoMode(true);
                                listingAutoLookupKeyRef.current = '';
                              }}
                              className="text-[10px] font-bold text-amber-300 hover:text-[#00f0ff] underline"
                            >
                              Manual · Reset Auto
                            </button>
                          )}
                        </label>
                        <select
                          value={normalizeListingNetworkId(listingForm.networkId) || 'solana'}
                          onChange={e => {
                            setListingNetworkAutoMode(false);
                            setListingForm({ ...listingForm, networkId: e.target.value });
                          }}
                          className="w-full bg-[#141b26] border border-[#212c3d] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                        >
                          {LISTING_NETWORK_OPTIONS.map((net) => (
                            <option key={net.id} value={net.id}>
                              {net.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs text-slate-300 font-semibold">Maksimum Leverage</label>
                        <select
                          value={listingForm.maxLeverage}
                          onChange={e => setListingForm({ ...listingForm, maxLeverage: parseInt(e.target.value) })}
                          className="w-full bg-[#141b26] border border-[#212c3d] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                        >
                          <option value="10">10x</option>
                          <option value="20">20x</option>
                          <option value="50">50x</option>
                          <option value="100">100x</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs text-slate-300 font-semibold">Contract Address (Opsional)</label>
                        <input
                          type="text"
                          value={listingForm.contractAddress || ''}
                          onChange={e => setListingForm({ ...listingForm, contractAddress: e.target.value })}
                          placeholder="0x... atau token mint"
                          className="w-full bg-[#141b26] border border-[#212c3d] rounded-lg py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                        />
                      </div>
                    </div>

                    {/* Filter Wallet Khusus Pemilik Koin & Bagi Hasil Trading / Likuidasi */}
                    <div className="p-3 bg-[#0d131d] border border-cyan-500/30 rounded-xl space-y-2.5 shadow-sm">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                          <Coins className="w-4 h-4 text-[#00f0ff]" />
                          <span>Filter Wallet Khusus Pemilik Koin (Penerima Bagi Hasil Trading & Likuidasi)</span>
                        </div>
                        <span className="text-[10px] text-emerald-400 font-mono font-bold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                          Bagi Hasil Otomatis
                        </span>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs text-slate-300 font-semibold flex items-center justify-between">
                          <span>Alamat Wallet Pemilik Koin (Penerima Keuntungan)</span>
                          <span className="text-[10px] text-slate-400 font-normal">Opsional - Isi jika koin milik pihak ketiga/komunitas</span>
                        </label>
                        <input
                          type="text"
                          value={listingForm.creatorWalletAddress || ''}
                          onChange={e => setListingForm({ ...listingForm, creatorWalletAddress: e.target.value })}
                          placeholder="0x... atau alamat wallet pemilik koin yang berhak menerima keuntungan"
                          className="w-full bg-[#141b26] border border-[#212c3d] rounded-lg py-2 px-3 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-[#00f0ff]"
                        />
                      </div>

                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-300 font-semibold">Persentase Bagi Hasil Fee Pemilik Koin:</span>
                          <span className="font-mono font-bold text-[#00f0ff] text-sm">
                            {listingForm.creatorFeeSharePercent ?? 50}%
                            <span className="text-[10px] text-slate-400 font-normal ml-1">
                              (Dev: {100 - (listingForm.creatorFeeSharePercent ?? 50)}%)
                            </span>
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {[25, 50, 75, 100].map(pct => (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => setListingForm({ ...listingForm, creatorFeeSharePercent: pct })}
                              className={`flex-1 py-1.5 text-xs rounded-lg font-bold border transition-all ${
                                (listingForm.creatorFeeSharePercent ?? 50) === pct
                                  ? 'bg-[#00f0ff]/20 border-[#00f0ff] text-[#00f0ff] shadow-sm'
                                  : 'bg-[#161d28] border-neutral-700/60 text-slate-400 hover:text-white'
                              }`}
                            >
                              {pct}% {pct === 50 ? '(Rekomendasi)' : ''}
                            </button>
                          ))}
                        </div>
                      </div>

                      <p className="text-[10px] text-slate-400 leading-relaxed bg-[#090d14] p-2 rounded-lg border border-neutral-800">
                        💡 <strong>Sistem Otomatis:</strong> Setiap ada pengguna yang melakukan transaksi trading (buka/tutup posisi futures atau swap) dan pengguna yang terkena <strong>likuidasi margin</strong> pada koin ini, keuntungan fee akan otomatis dihitung dan langsung dikreditkan ke saldo wallet pemilik di atas, sementara sisa fee masuk ke Treasury Developer.
                      </p>
                    </div>

                    {/* Mode Harga: Live Global vs Manual */}
                    <div className="p-3 bg-[#0a0f18] border border-[#00f0ff]/30 rounded-xl space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                          <Globe className="w-4 h-4 text-[#00f0ff]" />
                          <span>Mode Harga Listing (Ikuti Harga Global atau Manual Admin)</span>
                        </div>
                        <span className={`text-[10px] font-mono font-bold ${listingForm.isPriceLocked ? 'text-amber-300' : 'text-emerald-400'}`}>
                          {listingForm.isPriceLocked ? 'MANUAL LOCKED' : 'LIVE GLOBAL'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <label className="text-xs text-slate-300 font-semibold">Mode Harga Awal</label>
                          <div className="grid grid-cols-2 gap-1.5 bg-[#141b26] p-1 rounded-lg border border-[#212c3d]">
                            <button
                              type="button"
                              onClick={() => setListingForm({ ...listingForm, isPriceLocked: false, priceMovementMode: 'organic' })}
                              className={`py-1.5 rounded-md text-[11px] font-bold transition-colors ${
                                !listingForm.isPriceLocked ? 'bg-emerald-400 text-black' : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              Live Global
                            </button>
                            <button
                              type="button"
                              onClick={() => setListingForm({ ...listingForm, isPriceLocked: true, priceMovementMode: 'locked' })}
                              className={`py-1.5 rounded-md text-[11px] font-bold transition-colors ${
                                listingForm.isPriceLocked ? 'bg-amber-400 text-black' : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              Manual
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-xs text-slate-300 font-semibold">Sumber Harga Global</label>
                          <select
                            value={listingForm.globalSource || 'auto'}
                            onChange={e => setListingForm({ ...listingForm, globalSource: e.target.value as any })}
                            className="w-full bg-[#141b26] border border-[#212c3d] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                          >
                            <option value="auto">Auto Global (Binance / Yahoo / DEX)</option>
                            <option value="binance">Binance Spot / Perps</option>
                            <option value="yahoo">Yahoo Finance (Stock Perps / ETF)</option>
                            <option value="dexscreener">DexScreener (On-Chain Contract)</option>
                            <option value="coingecko">CoinGecko Global</option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-xs text-slate-300 font-semibold">Simbol Feed Global (Opsional)</label>
                          <input
                            type="text"
                            value={listingForm.globalSymbol || ''}
                            onChange={e => setListingForm({ ...listingForm, globalSymbol: e.target.value.toUpperCase() })}
                            placeholder="Misal: SUIUSDT atau NVDA"
                            className="w-full bg-[#141b26] border border-[#212c3d] rounded-lg py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                          />
                        </div>
                      </div>
                      <p className="text-[10px] text-slate-400">
                        Pilih <strong className="text-emerald-300">Live Global</strong> agar harga otomatis mengikuti pasar global real-time, atau <strong className="text-amber-300">Manual</strong> untuk mengunci harga kontrol Developer. Anda dapat mengganti mode kapan saja.
                      </p>
                    </div>

                    {/* Logo & Ikon Koin (Upload Gambar / URL) */}
                    <div className="p-3 bg-[#111722] border border-[#1f2a3a] rounded-xl space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                          <ImageIcon className="w-3.5 h-3.5 text-[#00f0ff]" />
                          <span>Logo & Ikon Koin (Upload Gambar / URL)</span>
                        </div>
                        <span className="text-[10px] text-slate-400">
                          Tampil di market futures, orderbook, dan chart
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                        {/* Preview Box */}
                        <div className="sm:col-span-4 flex items-center gap-3 p-2.5 bg-[#0a0e14] border border-[#1d2737] rounded-xl">
                          <CryptoIcon
                            symbol={listingForm.baseSymbol || 'COIN'}
                            logoUrl={listingForm.logoUrl}
                            size={40}
                            className="rounded-full shrink-0 shadow-md"
                          />
                          <div className="overflow-hidden min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {listingForm.baseSymbol ? `${listingForm.baseSymbol}/USDT` : 'TOKEN/USDT'}
                            </div>
                            <div className="text-[10px]">
                              {listingForm.logoUrl ? (
                                <span className="text-emerald-400 font-semibold flex items-center gap-1">
                                  <Check className="w-3 h-3" /> Logo Kustom
                                </span>
                              ) : (
                                <span className="text-slate-400">Ikon Algoritmik</span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Input URL & Upload File */}
                        <div className="sm:col-span-8 space-y-2">
                          <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                              <input
                                type="text"
                                value={listingForm.logoUrl || ''}
                                onChange={e => setListingForm({ ...listingForm, logoUrl: e.target.value })}
                                placeholder="Paste URL gambar (https://...) atau klik Pilih File"
                                className="w-full bg-[#161d29] border border-[#243042] rounded-lg py-2 pl-3 pr-8 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-[#00f0ff]"
                              />
                              {listingForm.logoUrl && (
                                <button
                                  type="button"
                                  onClick={() => setListingForm({ ...listingForm, logoUrl: '' })}
                                  className="absolute right-2 top-2 text-slate-400 hover:text-[#fa3481]"
                                  title="Hapus Logo"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            <input
                              type="file"
                              ref={listingFileInputRef}
                              accept="image/*"
                              className="hidden"
                              onChange={handleListingLogoFileUpload}
                            />

                            <button
                              type="button"
                              onClick={() => listingFileInputRef.current?.click()}
                              className="px-3 py-2 bg-[#1c2432] hover:bg-[#253043] border border-[#2f3e55] hover:border-[#00f0ff]/50 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer"
                            >
                              <Upload className="w-3.5 h-3.5 text-[#00f0ff]" />
                              <span>Pilih File</span>
                            </button>
                          </div>

                          {/* Preset Logo Cepat */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] text-slate-400 font-medium">Preset Cepat:</span>
                            {POPULAR_COIN_LOGOS.map(pop => (
                              <button
                                key={pop.symbol}
                                type="button"
                                onClick={() => {
                                  setListingForm(prev => ({
                                    ...prev,
                                    baseSymbol: prev.baseSymbol || pop.symbol,
                                    name: prev.name || `${pop.name} Perpetual`,
                                    logoUrl: pop.logoUrl
                                  }));
                                  showToast?.(`Logo preset ${pop.symbol} dipilih!`, 'info');
                                }}
                                className="px-2 py-0.5 bg-[#161d28] hover:bg-[#202b3c] border border-neutral-700/60 rounded-md text-[10px] font-mono text-slate-300 hover:text-white flex items-center gap-1 transition-all"
                              >
                                <img src={pop.logoUrl} alt={pop.symbol} className="w-3 h-3 rounded-full object-cover" />
                                <span>{pop.symbol}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setIsListingFormOpen(false)}
                        className="px-3.5 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs rounded-xl font-semibold"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow-md transition-all active:scale-98"
                      >
                        Listing Koin Sekarang
                      </button>
                    </div>
                  </form>
                )}

                {/* Daftar Koin Listing */}
                <div className="space-y-2.5 max-h-[34rem] overflow-y-auto pr-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                    <span>Daftar Koin Aktif ({listedPairs.length} Pasangan Tersedia)</span>
                    <div className="flex flex-wrap items-center gap-2 normal-case">
                      <button
                        type="button"
                        onClick={async () => {
                          if (isSyncingFuturesGlobal) return;
                          setIsSyncingFuturesGlobal(true);
                          try {
                            await syncFuturesGlobalMarketNow();
                            setListedPairs(getAllFuturesPairs(true));
                            showToast?.('Harga Live Global Futures berhasil diperbarui!', 'success');
                          } finally {
                            setIsSyncingFuturesGlobal(false);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#162233] hover:bg-[#1e2f47] border border-[#2a3f5e] text-[10px] text-cyan-300 font-bold flex items-center gap-1"
                      >
                        <RefreshCw className={`w-3 h-3 ${isSyncingFuturesGlobal ? 'animate-spin' : ''}`} />
                        <span>{isSyncingFuturesGlobal ? 'Menarik...' : 'Sync Live Global'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('futures_market')}
                        className="px-2.5 py-1 rounded-lg bg-[#00f0ff]/15 hover:bg-[#00f0ff]/25 border border-[#00f0ff]/35 text-[10px] text-[#00f0ff] font-bold"
                      >
                        Buka Kontrol Market Futures
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const prevDeleted = getDeletedFuturesPairSymbols();
                          restoreDefaultFuturesPairs();
                          try {
                            if (atomicController?.restoreDefaultFuturesPairsAtomic) {
                              await atomicController.restoreDefaultFuturesPairsAtomic();
                            } else {
                              await atomicRestoreDefaultFuturesPairs();
                            }
                            setListedPairs(getAllFuturesPairs(true));
                            const syncedGlobally = getLastAtomicCloudSynced();
                            showToast?.(
                              syncedGlobally
                                ? 'Semua koin bawaan berhasil dipulihkan secara GLOBAL.'
                                : 'Koin bawaan dipulihkan di server lokal saja. Klik Hubungkan Cloud Global di atas agar sinkron ke semua HP.',
                              syncedGlobally ? 'success' : 'info'
                            );
                          } catch (err: any) {
                            saveDeletedFuturesPairSymbols(prevDeleted);
                            setListedPairs(getAllFuturesPairs(true));
                            showToast?.(
                              err?.message || getLastAtomicSaveError() || 'Gagal memulihkan koin bawaan di server.',
                              'error'
                            );
                          }
                        }}
                        className="text-[10px] text-[#00f0ff] hover:underline font-bold"
                      >
                        Pulihkan Koin Bawaan
                      </button>
                    </div>
                  </div>
                  {listedPairs.map(pair => {
                    const base = pair.baseSymbol.toUpperCase();
                    const mode = resolveFuturesPairMode(pair, futuresMarketCfgState);
                    const isLocked = mode === 'locked';
                    const liveInfo = liveMarketPrices[base];
                    const curPrice = liveInfo?.priceUsd || priceOverridesMap[base]?.priceUsd || (typeof pair.initialPriceUsd === 'number' && pair.initialPriceUsd > 0 ? pair.initialPriceUsd : DEFAULT_PRICES[base]?.priceUsd || 0.005);
                    const curChange = liveInfo?.change24h ?? priceOverridesMap[base]?.change24h ?? 0;
                    const draftPriceVal = inlinePairPriceDrafts[base] ?? String(curPrice);
                    const draftChangeVal = inlinePairChangeDrafts[base] ?? String(Number(curChange).toFixed(2));
                    const isPos = curChange >= 0;

                    return (
                    <div
                      key={pair.symbol}
                      className={`p-3 rounded-xl flex flex-col gap-2.5 text-xs font-mono border ${
                        isLocked ? 'bg-[#121620] border-amber-500/35' : 'bg-[#0d121a] border-[#212c3d] hover:border-neutral-700'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5">
                          <CryptoIcon
                            symbol={pair.baseSymbol}
                            logoUrl={pair.logoUrl}
                            size={28}
                            className="rounded-full shrink-0 shadow-sm"
                          />
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-white font-extrabold">{pair.symbol}</span>
                              <span className={`text-[9px] px-1.5 py-0.5 rounded font-sans font-bold ${
                                isLocked
                                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                                  : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                              }`}>
                                {isLocked ? 'MANUAL' : 'LIVE GLOBAL'}
                              </span>
                              {pair.isCustom ? (
                                <span className="px-1.5 py-0.5 text-[9px] bg-purple-500/20 text-purple-300 rounded font-sans font-bold border border-purple-500/30">
                                  Listed by Dev
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 text-[9px] bg-neutral-800 text-neutral-400 rounded font-sans">
                                  Official Pair
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-neutral-400 font-sans">
                              {pair.name} · Max {pair.maxLeverage}x · {getFuturesGlobalFeedLabel(pair, futuresMarketCfgState)}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 ml-auto">
                          <div className="text-right tabular-nums">
                            <div className="text-white font-bold">
                              ${curPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })}
                            </div>
                            <div className="text-[10px] text-slate-400 flex items-center justify-end gap-1.5">
                              <span>Vol: {pair.volume24hUsd || '$1.2M'}</span>
                              <span className={isPos ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                                {isPos ? '+' : ''}{Number(curChange).toFixed(2)}%
                              </span>
                            </div>
                          </div>

                          {/* Live Global vs Manual Switch */}
                          <div className="flex items-center bg-[#070b10] p-0.5 rounded-lg border border-[#1f2c3f] gap-0.5 font-sans">
                            <button
                              type="button"
                              onClick={() => handleInlineFuturesPairMode(pair, 'live')}
                              className={`px-2 py-1 rounded text-[10px] font-bold transition-colors ${
                                !isLocked ? 'bg-emerald-400 text-black' : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              Live Global
                            </button>
                            <button
                              type="button"
                              onClick={() => handleInlineFuturesPairMode(pair, 'locked')}
                              className={`px-2 py-1 rounded text-[10px] font-bold transition-colors ${
                                isLocked ? 'bg-amber-400 text-black' : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              Manual
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeletePair(pair.symbol)}
                            className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg transition-all"
                            title="Hapus / Delist Koin"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Inline Manual USD Price + 24h % + Quick Adjusters */}
                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-[#1a2332] font-sans">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <div className="flex items-center bg-[#080c13] border border-[#223147] rounded-lg px-2 py-1 gap-1">
                            <span className="text-[10px] font-mono text-slate-400 font-bold">$</span>
                            <input
                              type="number"
                              step="any"
                              value={draftPriceVal}
                              onChange={(e) => setInlinePairPriceDrafts(prev => ({ ...prev, [base]: e.target.value }))}
                              className="w-24 bg-transparent text-xs font-mono tabular-nums text-white focus:outline-none"
                            />
                          </div>
                          <div className="flex items-center bg-[#080c13] border border-[#223147] rounded-lg px-2 py-1 gap-1">
                            <span className="text-[10px] text-slate-400 font-bold">24j:</span>
                            <input
                              type="number"
                              step="0.1"
                              value={draftChangeVal}
                              onChange={(e) => setInlinePairChangeDrafts(prev => ({ ...prev, [base]: e.target.value }))}
                              className="w-14 bg-transparent text-xs font-mono tabular-nums text-white focus:outline-none"
                            />
                            <span className="text-[10px] text-slate-400">%</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleInlineApplyPairPrice(pair)}
                            className="px-2.5 py-1 bg-[#00f0ff]/15 hover:bg-[#00f0ff] text-[#00f0ff] hover:text-black border border-[#00f0ff]/35 rounded-lg text-[10px] font-extrabold transition-colors"
                          >
                            Set Harga
                          </button>
                        </div>

                        <div className="flex items-center gap-1 font-mono tabular-nums">
                          {[-5, -1, 1, 5].map((pct) => (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => handleInlineQuickAdjustPair(pair, pct)}
                              className={`px-2 py-1 rounded text-[10px] font-bold border transition-colors ${
                                pct > 0
                                  ? 'bg-emerald-500/10 hover:bg-emerald-500/25 border-emerald-500/30 text-emerald-300'
                                  : 'bg-rose-500/10 hover:bg-rose-500/25 border-rose-500/30 text-rose-300'
                              }`}
                            >
                              {pct > 0 ? `+${pct}%` : `${pct}%`}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Sub-card: Wallet Khusus Pemilik Koin & Bagi Hasil */}
                      <div className="mt-2.5 pt-2.5 border-t border-[#1a2332] w-full flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Coins className="w-3.5 h-3.5 text-[#00f0ff]" />
                          <span className="text-[11px] font-sans text-slate-300">Wallet Pemilik:</span>
                          {pair.creatorWalletAddress ? (
                            <span className="font-mono text-[11px] text-[#00f0ff] bg-[#00f0ff]/10 px-2 py-0.5 rounded border border-[#00f0ff]/20" title={pair.creatorWalletAddress}>
                              {pair.creatorWalletAddress.slice(0, 6)}...{pair.creatorWalletAddress.slice(-4)} ({pair.creatorFeeSharePercent ?? 50}% Fee)
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-500 font-sans italic">
                              Belum diatur (100% Dev Treasury)
                            </span>
                          )}

                          {(pair.creatorEarningsUsd && pair.creatorEarningsUsd > 0) ? (
                            <span className="text-[10px] text-emerald-400 font-mono font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                              Diterima: ${pair.creatorEarningsUsd.toFixed(2)} USD
                            </span>
                          ) : null}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (editingPairCreator?.symbol === pair.symbol) {
                              setEditingPairCreator(null);
                            } else {
                              setEditingPairCreator({
                                symbol: pair.symbol,
                                creatorWalletAddress: pair.creatorWalletAddress || '',
                                creatorFeeSharePercent: pair.creatorFeeSharePercent ?? 50
                              });
                            }
                          }}
                          className="px-2 py-0.5 text-[10px] bg-[#1a2434] hover:bg-[#24334a] text-[#00f0ff] hover:text-white rounded-md border border-[#2b3d58] font-sans font-bold transition-all flex items-center gap-1 cursor-pointer"
                        >
                          {editingPairCreator?.symbol === pair.symbol ? 'Tutup Editor' : '⚙️ Atur Wallet Pemilik'}
                        </button>
                      </div>

                      {/* Inline Drawer Pengaturan Wallet Pemilik Koin */}
                      {editingPairCreator?.symbol === pair.symbol && (
                        <div className="mt-2 p-3 bg-[#080d14] border border-[#00f0ff]/40 rounded-xl space-y-2.5 w-full">
                          <div className="flex items-center justify-between text-xs font-bold text-white">
                            <span className="flex items-center gap-1.5">
                              <Coins className="w-3.5 h-3.5 text-[#00f0ff]" />
                              <span>Pengaturan Wallet Pemilik Koin ({pair.symbol})</span>
                            </span>
                            <span className="text-[10px] text-emerald-400 font-mono">Bagi Hasil Real-Time</span>
                          </div>

                          <div>
                            <label className="text-[10px] text-slate-300 font-medium block mb-1">
                              Alamat Wallet Pemilik Koin (Penerima Keuntungan Trading & Likuidasi)
                            </label>
                            <input
                              type="text"
                              value={editingPairCreator.creatorWalletAddress}
                              onChange={e => setEditingPairCreator({ ...editingPairCreator, creatorWalletAddress: e.target.value })}
                              placeholder="0x... atau kosongkan untuk kembali 100% Dev Treasury"
                              className="w-full bg-[#141b26] border border-[#212c3d] rounded-lg py-1.5 px-2.5 text-xs font-mono text-white placeholder-slate-600 focus:outline-none focus:border-[#00f0ff]"
                            />
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-[11px] text-slate-300">Bagi Hasil Fee Pemilik Koin:</span>
                              <span className="font-mono font-bold text-[#00f0ff]">
                                {editingPairCreator.creatorFeeSharePercent}%
                                <span className="text-[10px] text-slate-400 font-normal ml-1">
                                  (Dev: {100 - editingPairCreator.creatorFeeSharePercent}%)
                                </span>
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {[25, 50, 75, 100].map(pct => (
                                <button
                                  key={pct}
                                  type="button"
                                  onClick={() => setEditingPairCreator({ ...editingPairCreator, creatorFeeSharePercent: pct })}
                                  className={`flex-1 py-1 text-[10px] rounded font-bold border transition-all ${
                                    editingPairCreator.creatorFeeSharePercent === pct
                                      ? 'bg-[#00f0ff]/20 border-[#00f0ff] text-[#00f0ff]'
                                      : 'bg-[#161d28] border-neutral-800 text-slate-400 hover:text-white'
                                  }`}
                                >
                                  {pct}%
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="flex justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingPairCreator(null)}
                              className="px-3 py-1 text-xs text-slate-400 hover:text-white rounded-lg bg-neutral-800"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSavePairCreator(pair.symbol, editingPairCreator.creatorWalletAddress, editingPairCreator.creatorFeeSharePercent)}
                              className="px-4 py-1 text-xs bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold rounded-lg shadow-sm"
                            >
                              Simpan Perubahan
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                  })}
                </div>
              </div>

              {/* SECTION 3: BOT CHART & MARKET MAKER 24H (EKSKLUSIF DEVELOPER) */}
              <div className="p-5 bg-[#141b26] border border-[#222c3c] rounded-2xl space-y-4 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#212c3d] pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-[#7000ff]" />
                      <span>Bot Chart & Market Maker Otomatis (Eksklusif Developer)</span>
                      <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-[#7000ff]/20 text-purple-300 rounded-full border border-[#7000ff]/30">
                        MM Engine
                      </span>
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Menghasilkan volume trading dinamis dan pola grafik candle real-time untuk koin-koin listing. Hanya dapat diakses dan diatur oleh Developer.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsChartBotFormOpen(!isChartBotFormOpen)}
                    className="px-3.5 py-2 bg-gradient-to-r from-[#7000ff] to-[#00f0ff] hover:brightness-110 text-white font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isChartBotFormOpen ? 'Tutup Formulir' : '+ Buat Bot Chart Baru'}</span>
                  </button>
                </div>

                {/* Inline Form Add Chart Bot */}
                {isChartBotFormOpen && (
                  <form onSubmit={handleAddChartBotSubmit} className="p-4 bg-[#0d121a] border border-[#7000ff]/40 rounded-xl space-y-3">
                    <div className="text-xs font-bold text-purple-300 flex items-center gap-1.5">
                      <Bot className="w-3.5 h-3.5" />
                      <span>Konfigurasi Bot Market Maker Baru</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs text-slate-300 font-semibold">Pilih Pasangan Koin</label>
                        <select
                          value={chartBotForm.pairSymbol}
                          onChange={e => {
                            const val = e.target.value;
                            const base = val.split('/')[0] || val;
                            setChartBotForm({
                              ...chartBotForm,
                              pairSymbol: val,
                              symbol: base,
                              name: `${base} Market Maker`
                            });
                          }}
                          className="w-full bg-[#141b26] border border-[#212c3d] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-[#7000ff]"
                        >
                          {listedPairs.map(p => (
                            <option key={p.symbol} value={p.symbol}>
                              {p.symbol} ({p.name})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs text-slate-300 font-semibold">Mode Market Maker</label>
                        <select
                          value={chartBotForm.mode}
                          onChange={e => setChartBotForm({ ...chartBotForm, mode: e.target.value as any })}
                          className="w-full bg-[#141b26] border border-[#212c3d] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-[#7000ff]"
                        >
                          <option value="organic_mm">Organic Market Maker (Seimbang)</option>
                          <option value="bullish_pump">Bullish Pump & Trend Naik</option>
                          <option value="high_volatility">High Volatility (Ayunan Ekstrem)</option>
                          <option value="sideways_range">Sideways Range (Konsolidasi)</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs text-slate-300 font-semibold">Kecepatan Eksekusi Tick</label>
                        <select
                          value={chartBotForm.intensity}
                          onChange={e => setChartBotForm({ ...chartBotForm, intensity: e.target.value as any })}
                          className="w-full bg-[#141b26] border border-[#212c3d] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-[#7000ff]"
                        >
                          <option value="slow">Lambat (Tiap 10-15 Detik)</option>
                          <option value="medium">Normal (Tiap 5-8 Detik)</option>
                          <option value="fast">Cepat / High-Frequency (Tiap 2-3 Detik)</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs text-slate-300 font-semibold">Volatilitas Harga per Siklus (%)</label>
                        <input
                          type="number"
                          step="0.1"
                          min="0.2"
                          max="15"
                          value={chartBotForm.volatilityPercent}
                          onChange={e => setChartBotForm({ ...chartBotForm, volatilityPercent: parseFloat(e.target.value) || 1.5 })}
                          className="w-full bg-[#141b26] border border-[#212c3d] rounded-lg py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#7000ff]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs text-slate-300 font-semibold">Volume Simulasi per Eksekusi ($ USD)</label>
                        <input
                          type="number"
                          step="500"
                          min="100"
                          value={chartBotForm.volumePerTickUsd}
                          onChange={e => setChartBotForm({ ...chartBotForm, volumePerTickUsd: parseFloat(e.target.value) || 2000 })}
                          className="w-full bg-[#141b26] border border-[#212c3d] rounded-lg py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#7000ff]"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setIsChartBotFormOpen(false)}
                        className="px-3.5 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs rounded-xl font-semibold"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 bg-gradient-to-r from-[#7000ff] to-[#00f0ff] text-white font-extrabold text-xs rounded-xl shadow-md transition-all active:scale-98"
                      >
                        Aktifkan Bot Market Maker
                      </button>
                    </div>
                  </form>
                )}

                {/* Daftar Chart Bots */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {chartBotsList.map(bot => (
                    <div
                      key={bot.id}
                      className="p-4 bg-[#0d121a] border border-[#212c3d] rounded-xl space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${bot.isRunning ? 'bg-emerald-400 animate-pulse' : 'bg-neutral-600'}`} />
                          <span className="text-white font-bold text-xs">{bot.name}</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase font-mono ${
                          bot.isRunning ? 'bg-emerald-500/20 text-emerald-400' : 'bg-neutral-800 text-neutral-400'
                        }`}>
                          {bot.isRunning ? 'RUNNING' : 'PAUSED'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px] font-mono bg-[#141b26] p-2 rounded-lg">
                        <div>
                          <span className="text-neutral-500">Pair: </span>
                          <span className="text-white font-bold">{bot.pairSymbol}</span>
                        </div>
                        <div>
                          <span className="text-neutral-500">Mode: </span>
                          <span className="text-purple-300">{bot.mode}</span>
                        </div>
                        <div>
                          <span className="text-neutral-500">Volatilitas: </span>
                          <span className="text-amber-400">{bot.volatilityPercent}%</span>
                        </div>
                        <div>
                          <span className="text-neutral-500">Total Vol: </span>
                          <span className="text-emerald-400">${(bot.totalVolumeSimulatedUsd || 0).toLocaleString()}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleToggleChartBot(bot.id)}
                          className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                            bot.isRunning
                              ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30'
                              : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30'
                          }`}
                        >
                          {bot.isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                          <span>{bot.isRunning ? 'Pause Bot' : 'Start Bot'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteChartBot(bot.id)}
                          className="p-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg transition-all"
                          title="Hapus Bot"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
          {activeTab === 'withdrawals' && (
            <div className="space-y-4">
              {/* ADMIN TREASURY WALLET RECIPIENT CARD */}
              <div className="p-4 bg-gradient-to-br from-[#141d2b] to-[#0e1622] border border-[#00f0ff]/30 rounded-2xl space-y-3 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#212f42] pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-[#00f0ff]/10 border border-[#00f0ff]/30 flex items-center justify-center text-[#00f0ff]">
                      <Landmark className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                        <span>Alamat Wallet Admin Penampung Kripto (Treasury)</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#00f0ff]/20 text-[#00f0ff] font-mono font-bold">
                          Kas Penerima
                        </span>
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Kripto dari penarikan user (USDT/ETH/SOL) otomatis masuk & dikreditkan ke alamat wallet admin ini.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        if (activeAccount?.address) {
                          setRecipientAddress(activeAccount.address);
                          setFuturesFeeRecipient(activeAccount.address);
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-[#1c2637] hover:bg-[#253348] text-slate-300 hover:text-white text-[11px] font-bold border border-[#2a3a50] flex items-center gap-1 transition-all"
                    >
                      <Wallet className="w-3.5 h-3.5 text-[#00f0ff]" />
                      <span>Gunakan Wallet Saya</span>
                    </button>

                    <button
                      onClick={() => {
                        handleSaveMonetization();
                        updateFuturesConfig({ feeRecipientAddress: recipientAddress.trim() });
                        showToast({
                          type: 'success',
                          title: 'Alamat Kas Admin Tersimpan',
                          message: `Alamat penampung kripto diperbarui ke ${formatAddress(recipientAddress)}.`
                        });
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs shadow-md shadow-[#00f0ff]/20 flex items-center gap-1.5 transition-all"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Simpan Alamat</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                    <span>EVM Treasury Address (Kas Developer / Admin)</span>
                    <span className="text-[10px] font-mono text-[#00f0ff]">
                      {recipientAddress ? 'Terhubung' : 'Belum diisi'}
                    </span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={recipientAddress}
                      onChange={e => {
                        setRecipientAddress(e.target.value);
                        setFuturesFeeRecipient(e.target.value);
                      }}
                      placeholder="0x..."
                      className="flex-1 bg-[#090d14] border border-[#212c3d] rounded-xl py-2.5 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                    <button
                      onClick={() => {
                        if (recipientAddress) {
                          NativeBridge.copyToClipboard(recipientAddress);
                          setCopiedText(recipientAddress);
                          setTimeout(() => setCopiedText(null), 2000);
                          showToast({
                            type: 'success',
                            title: 'Alamat Kas Disalin',
                            message: recipientAddress
                          });
                        }
                      }}
                      className="px-3 py-2 bg-[#172230] hover:bg-[#202e42] text-slate-300 hover:text-white rounded-xl text-xs font-semibold shrink-0 border border-[#2b3a4f] flex items-center gap-1"
                      title="Salin Alamat Kas"
                    >
                      {copiedText === recipientAddress ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-400">Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Flow Explanation Note */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-[#0a0f17] border border-[#1b2535] space-y-1">
                    <span className="font-bold text-emerald-400 flex items-center gap-1">
                      <ArrowDownLeft className="w-3.5 h-3.5" />
                      <span>1. Kripto Diterima Kas Admin:</span>
                    </span>
                    <p className="text-slate-400 text-[10px] leading-relaxed">
                      Saat user submit penarikan (misal: 5 USDT), saldo kripto didebet dari user dan <strong>langsung dikreditkan ke dompet kas admin</strong> di atas.
                    </p>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#0a0f17] border border-[#1b2535] space-y-1">
                    <span className="font-bold text-[#00f0ff] flex items-center gap-1">
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      <span>2. Admin Transfer Rupiah ke User:</span>
                    </span>
                    <p className="text-slate-400 text-[10px] leading-relaxed">
                      Admin mentransfer dana Rupiah (misal: IDR 81.758) melalui m-Banking/DANA/BCA ke nomor rekening user, lalu klik tombol <strong>"Setujui & Selesaikan"</strong>.
                    </p>
                  </div>
                </div>
              </div>

              {/* Metrics Summary Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-3 bg-[#141b26] border border-[#222c3c] rounded-2xl">
                  <div className="text-[10px] font-bold text-amber-400 flex items-center gap-1 uppercase">
                    <Clock className="w-3 h-3" />
                    <span>Menunggu Proses</span>
                  </div>
                  <div className="text-xl font-black text-white font-mono mt-1">
                    {(safeWithdrawalOrders || []).filter(w => w.status === 'pending').length}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    IDR {(safeWithdrawalOrders || []).filter(w => w.status === 'pending').reduce((acc, w) => acc + (w.fiatCurrency === 'IDR' ? w.fiatAmount : w.fiatAmount * (w.exchangeRate || 16350)), 0).toLocaleString('id-ID')}
                  </div>
                </div>

                <div className="p-3 bg-[#141b26] border border-[#222c3c] rounded-2xl">
                  <div className="text-[10px] font-bold text-[#00f0ff] flex items-center gap-1 uppercase">
                    <Activity className="w-3 h-3" />
                    <span>Sedang Ditransfer</span>
                  </div>
                  <div className="text-xl font-black text-white font-mono mt-1">
                    {(safeWithdrawalOrders || []).filter(w => w.status === 'processing').length}
                  </div>
                  <div className="text-[10px] text-slate-400">Dalam proses transfer</div>
                </div>

                <div className="p-3 bg-[#141b26] border border-[#222c3c] rounded-2xl">
                  <div className="text-[10px] font-bold text-emerald-400 flex items-center gap-1 uppercase">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Berhasil Selesai</span>
                  </div>
                  <div className="text-xl font-black text-white font-mono mt-1">
                    {(safeWithdrawalOrders || []).filter(w => w.status === 'completed').length}
                  </div>
                  <div className="text-[10px] text-slate-400">Total sukses</div>
                </div>

                <div className="p-3 bg-[#141b26] border border-[#222c3c] rounded-2xl">
                  <div className="text-[10px] font-bold text-rose-400 flex items-center gap-1 uppercase">
                    <XCircle className="w-3 h-3" />
                    <span>Ditolak / Refund</span>
                  </div>
                  <div className="text-xl font-black text-white font-mono mt-1">
                    {(safeWithdrawalOrders || []).filter(w => w.status === 'failed').length}
                  </div>
                  <div className="text-[10px] text-slate-400">Saldo dikembalikan</div>
                </div>
              </div>

              {/* Filter and Search Bar */}
              <div className="flex flex-col sm:flex-row items-center gap-2 bg-[#161e2b] border border-[#242f42] p-3 rounded-2xl">
                <div className="relative flex-1 w-full">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Cari Order ID / No. Rekening / Nama Pemilik / Alamat..."
                    value={withdrawalSearch}
                    onChange={e => setWithdrawalSearch(e.target.value)}
                    className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                  />
                </div>

                <div className="flex items-center gap-1 w-full sm:w-auto overflow-x-auto text-[11px] font-semibold scrollbar-none">
                  {(['all', 'pending', 'processing', 'completed', 'failed'] as const).map(st => (
                    <button
                      key={st}
                      onClick={() => setWithdrawalStatusFilter(st)}
                      className={`px-3 py-1.5 rounded-xl capitalize transition-all shrink-0 ${
                        withdrawalStatusFilter === st
                          ? 'bg-[#00f0ff] text-black font-bold'
                          : 'bg-[#141b26] text-slate-400 hover:text-white'
                      }`}
                    >
                      {st === 'all' ? 'Semua' : st === 'pending' ? 'Pending' : st === 'processing' ? 'Diproses' : st === 'completed' ? 'Selesai' : 'Ditolak'}
                    </button>
                  ))}

                  <button
                    onClick={() => {
                      NativeBridge.hapticFeedback('light');
                      fetchServerWithdrawalOrders().catch(() => {});
                      showToast({
                        type: 'info',
                        title: 'Memperbarui Penarikan',
                        message: 'Data penarikan terbaru telah disinkronkan dari server.'
                      });
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-[#141b26] hover:bg-[#202b3c] text-slate-300 hover:text-white flex items-center gap-1 text-[11px] font-bold border border-[#222d3d] shrink-0 ml-auto sm:ml-0"
                    title="Segarkan antrean penarikan dari server"
                  >
                    <RefreshCw className="w-3 h-3 text-[#00f0ff]" />
                    <span>Segarkan</span>
                  </button>
                </div>
              </div>

              {/* Withdrawal Orders List */}
              <div className="space-y-3">
                {filteredWithdrawals.length === 0 ? (
                  <div className="p-8 text-center bg-[#141b26] border border-[#222c3c] rounded-2xl text-slate-400 text-xs space-y-1">
                    <Banknote className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                    <p className="font-bold text-white">Tidak ada antrean penarikan dana.</p>
                    <p className="text-[11px] text-slate-500">Ketika user mengajukan penarikan/sell crypto, pesanan akan muncul di sini untuk diproses secara manual.</p>
                  </div>
                ) : (
                  filteredWithdrawals.map(order => (
                    <div
                      key={order.id}
                      className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl space-y-3 shadow-lg"
                    >
                      {/* Card Header */}
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-mono font-extrabold text-white">
                              #{order.orderId}
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              order.status === 'completed'
                                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                : order.status === 'processing'
                                ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 animate-pulse'
                                : order.status === 'failed'
                                ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                                : 'bg-amber-500/15 text-amber-400 border border-amber-500/30 animate-pulse'
                            }`}>
                              {order.status === 'completed'
                                ? 'SELESAI DITRANSFER'
                                : order.status === 'processing'
                                ? 'SEDANG DIPROSES'
                                : order.status === 'failed'
                                ? 'DITOLAK / REFUND'
                                : 'MENUNGGU PROSES MANUAL'}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {new Date(order.createdAt).toLocaleString('id-ID')}
                            </span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-sm font-extrabold text-rose-400 font-mono flex items-center justify-end gap-1.5">
                            <CryptoIcon symbol={order.tokenSymbol} size={18} />
                            <span>
                              {String(order.tokenSymbol || '').toUpperCase() === 'IDR'
                                ? `-Rp ${Math.round(Number(order.tokenAmount) || Number(order.fiatAmount) || 0).toLocaleString('id-ID')}`
                                : `-${order.tokenAmount} ${order.tokenSymbol}`}
                            </span>
                          </div>
                          <div className="text-xs font-black text-white font-mono">
                            {String(order.tokenSymbol || '').toUpperCase() === 'IDR'
                              ? 'Saldo Rupiah (1:1)'
                              : order.fiatCurrency === 'IDR'
                              ? `Rp ${Number(order.fiatAmount || 0).toLocaleString('id-ID')}`
                              : `$${order.fiatAmount} USD`}
                          </div>
                        </div>
                      </div>

                      {/* Bank / E-Wallet Destination Details Box with Quick Copy */}
                      {(() => {
                        const dest = order.destination || ({} as any);
                        const method = (dest.method || dest.type || 'bank_transfer').toLowerCase();
                        const providerName = dest.providerName || dest.bankName || 'Bank Transfer';
                        const accountHolder = dest.accountHolderName || dest.holderName || 'Pengguna';
                        const accountNumber = dest.accountNumber || '-';
                        const fiatCurrency = order.fiatCurrency || 'IDR';

                        return (
                          <>
                            <div className="p-3 rounded-xl bg-[#0d121a] border border-[#212c3d] space-y-2">
                              <div className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5 border-b border-[#1c2637] pb-1.5">
                                <Landmark className="w-3.5 h-3.5 text-[#00f0ff]" />
                                <span>Tujuan Payout / Rekening Penerima:</span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                <div>
                                  <span className="text-slate-500 text-[11px]">Bank / E-Wallet:</span>
                                  <div className="font-extrabold text-white text-sm flex items-center gap-1.5">
                                    <span>{providerName}</span>
                                    <span className="text-[10px] px-1.5 py-0.2 bg-[#1c2637] text-slate-300 rounded uppercase font-mono">
                                      {method.toUpperCase()}
                                    </span>
                                  </div>
                                </div>

                                <div>
                                  <span className="text-slate-500 text-[11px]">Nama Pemilik Rekening:</span>
                                  <div className="font-bold text-white text-sm">
                                    {accountHolder}
                                  </div>
                                </div>

                                <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 bg-[#141d2a] rounded-lg border border-[#223044]">
                                  <div>
                                    <span className="text-slate-400 text-[10px] block">Nomor Rekening / E-Wallet Tujuan:</span>
                                    <span className="font-mono font-black text-white text-base tracking-wider select-all">
                                      {accountNumber}
                                    </span>
                                  </div>

                                  <button
                                    onClick={() => {
                                      NativeBridge.copyToClipboard(accountNumber);
                                      NativeBridge.hapticFeedback('success');
                                      setCopiedText(accountNumber);
                                      showToast({
                                        type: 'success',
                                        title: 'Nomor Rekening Disalin!',
                                        message: `${providerName}: ${accountNumber}`
                                      });
                                      setTimeout(() => setCopiedText(null), 2000);
                                    }}
                                    className="px-3 py-1.5 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-lg flex items-center justify-center gap-1.5 transition-all shadow-md shrink-0"
                                  >
                                    {copiedText === accountNumber ? (
                                      <>
                                        <Check className="w-3.5 h-3.5" />
                                        <span>Tersalin!</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3.5 h-3.5" />
                                        <span>Salin No. Rekening</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              </div>

                              {dest.notes && (
                                <div className="text-[11px] text-slate-400 bg-[#141b26] p-2 rounded-lg border border-[#1f2838]">
                                  <span className="font-bold text-slate-300">Catatan: </span>
                                  {dest.notes}
                                </div>
                              )}
                            </div>

                            {/* Dual Settlement Flow Banner */}
                            <div className="p-3 rounded-xl bg-[#090d14] border border-[#1b2535] space-y-2 text-xs">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#17202e] pb-2">
                                <div className="flex items-center gap-2">
                                  <div className="w-5 h-5 rounded-md bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-[10px] font-bold">
                                    ✓
                                  </div>
                                  <span className="text-slate-400 text-[11px]">Kripto User Diterima:</span>
                                  <span className="text-emerald-400 font-mono font-bold">
                                    +{order.tokenAmount} {order.tokenSymbol} Masuk Kas Admin
                                  </span>
                                </div>
                                <span className="text-[10px] text-slate-500 font-mono">
                                  Ke: {formatAddress(recipientAddress || '0x691BE2f9bb5EA30a41eEA23259e48efF75f6390')}
                                </span>
                              </div>

                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <div className="w-5 h-5 rounded-md bg-[#00f0ff]/20 text-[#00f0ff] flex items-center justify-center text-[10px] font-bold">
                                    →
                                  </div>
                                  <span className="text-slate-400 text-[11px]">Admin Transfer Rupiah:</span>
                                  <span className="text-white font-mono font-black">
                                    {fiatCurrency === 'IDR'
                                      ? `IDR ${order.fiatAmount.toLocaleString('id-ID')}`
                                      : `$${order.fiatAmount} USD`}
                                  </span>
                                </div>
                                <span className="text-[11px] text-[#00f0ff] font-semibold">
                                  Tujuan: {providerName} ({accountNumber})
                                </span>
                              </div>
                            </div>
                          </>
                        );
                      })()}

                      {/* User Account / Address Box */}
                      <div className="p-2.5 rounded-xl bg-[#0b1017] border border-[#212c3d] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="text-[11px] text-slate-400 font-semibold shrink-0">Alamat User:</span>
                          <span className="font-mono text-[#00f0ff] truncate">{order.userAddress}</span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => {
                              NativeBridge.copyToClipboard(order.userAddress);
                              setCopiedText(order.userAddress);
                              setTimeout(() => setCopiedText(null), 2000);
                            }}
                            className="px-2 py-1 rounded-lg bg-[#1c2635] hover:bg-[#28364b] text-slate-300 hover:text-white text-[11px] font-bold flex items-center gap-1 border border-[#2d3b4f]"
                            title="Salin Alamat User"
                          >
                            <Copy className="w-3 h-3" />
                            <span>Salin</span>
                          </button>

                          {SUPPORTED_NETWORKS[order.networkId]?.blockExplorerUrl && (
                            <a
                              href={`${SUPPORTED_NETWORKS[order.networkId].blockExplorerUrl}/address/${order.userAddress}`}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1 rounded-lg bg-[#1c2635] text-slate-400 hover:text-white border border-[#2d3b4f]"
                              title="Lihat di Explorer"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Action Buttons for Manual Processing */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#1f2838]">
                        <div className="text-[11px] text-slate-500 font-mono">
                          Kurs: 1 USD = IDR {(order.exchangeRate || 16350).toLocaleString('id-ID')}
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          {order.status === 'pending' && (
                            <>
                              <button
                                onClick={() => handleProcessWithdrawal(order)}
                                className="px-3 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs font-bold rounded-xl transition-all"
                              >
                                Tandai Diproses
                              </button>

                              <button
                                onClick={() => {
                                  setRejectWithdrawModal(order);
                                  setRejectWithdrawReason('Nomor rekening / nomor e-wallet tidak valid');
                                }}
                                className="px-3 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-bold rounded-xl transition-all"
                              >
                                Tolak & Refund
                              </button>

                              <button
                                onClick={() => setApproveWithdrawModal(order)}
                                className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs rounded-xl shadow-md shadow-emerald-500/20 transition-all flex items-center gap-1.5"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Setujui & Selesaikan Transfer</span>
                              </button>
                            </>
                          )}

                          {order.status === 'processing' && (
                            <>
                              <button
                                onClick={() => {
                                  setRejectWithdrawModal(order);
                                  setRejectWithdrawReason('Nomor rekening / nomor e-wallet tidak valid');
                                }}
                                className="px-3 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-bold rounded-xl transition-all"
                              >
                                Tolak & Refund
                              </button>

                              <button
                                onClick={() => setApproveWithdrawModal(order)}
                                className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs rounded-xl shadow-md shadow-emerald-500/20 transition-all flex items-center gap-1.5"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Setujui & Selesaikan Transfer</span>
                              </button>
                            </>
                          )}

                          {(order.status === 'completed' || order.status === 'failed') && (
                            <button
                              onClick={() => handleDeleteWithdrawal(order.id, order.orderId)}
                              className="p-1.5 rounded-lg bg-[#1a2230] hover:bg-rose-900/40 text-slate-400 hover:text-rose-300 border border-[#253245] transition-all"
                              title="Hapus Order dari Riwayat"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Modal Approve Withdrawal */}
              {approveWithdrawModal && (
                <div className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
                  <div className="w-full max-w-md bg-[#161e2b] border border-[#283549] rounded-2xl p-5 space-y-4 shadow-2xl">
                    <div className="flex items-center justify-between border-b border-[#283549] pb-2">
                      <h4 className="text-sm font-bold text-white flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>Konfirmasi Selesai Transfer</span>
                      </h4>
                      <button onClick={() => setApproveWithdrawModal(null)} className="text-slate-400 hover:text-white">
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {(() => {
                      const modalDest = approveWithdrawModal.destination || ({} as any);
                      const modalProvider = modalDest.providerName || modalDest.bankName || 'Bank Transfer';
                      const modalAccNum = modalDest.accountNumber || '-';
                      const modalHolder = modalDest.accountHolderName || modalDest.holderName || 'Pengguna';
                      const modalFiatCurr = approveWithdrawModal.fiatCurrency || 'IDR';

                      return (
                        <div className="p-3 bg-[#0d121a] rounded-xl border border-[#212c3d] space-y-2 text-xs">
                          <div className="flex justify-between">
                            <span className="text-slate-400">Order ID:</span>
                            <span className="font-mono font-bold text-white">#{approveWithdrawModal.orderId}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Bank / E-Wallet:</span>
                            <span className="font-bold text-white">{modalProvider}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Nomor Rekening:</span>
                            <span className="font-mono font-bold text-[#00f0ff]">{modalAccNum}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Nama Penerima:</span>
                            <span className="font-bold text-white">{modalHolder}</span>
                          </div>
                          <div className="flex justify-between border-t border-[#1f2838] pt-1">
                            <span className="text-slate-400">Total Ditransfer:</span>
                            <span className="font-black text-emerald-400 text-sm font-mono">
                              {modalFiatCurr === 'IDR'
                                ? `IDR ${approveWithdrawModal.fiatAmount.toLocaleString('id-ID')}`
                                : `$${approveWithdrawModal.fiatAmount} USD`}
                            </span>
                          </div>
                        </div>
                      );
                    })()}

                    <div className="space-y-1">
                      <label className="text-xs text-slate-400">Nomor Referensi Bank / Resi Transfer (Opsional):</label>
                      <input
                        type="text"
                        placeholder="Misal: TRF-BCA-9821832"
                        value={approveWithdrawTxRef}
                        onChange={e => setApproveWithdrawTxRef(e.target.value)}
                        className="w-full bg-[#0d121a] border border-[#222d3d] rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                      />
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => handleApproveWithdrawal(approveWithdrawModal, approveWithdrawTxRef)}
                        className="flex-1 py-3 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs rounded-xl shadow-lg shadow-emerald-500/20 transition-all"
                      >
                        ✓ Saya Sudah Transfer & Selesaikan
                      </button>
                      <button
                        onClick={() => setApproveWithdrawModal(null)}
                        className="px-4 py-3 bg-[#1d2736] text-slate-300 text-xs font-semibold rounded-xl"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Modal Reject Withdrawal (Auto-Refund) */}
              {rejectWithdrawModal && (
                <div className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
                  <div className="w-full max-w-md bg-[#161e2b] border border-[#283549] rounded-2xl p-5 space-y-4 shadow-2xl">
                    <div className="flex items-center justify-between border-b border-[#283549] pb-2">
                      <h4 className="text-sm font-bold text-rose-400 flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4" />
                        <span>Tolak Penarikan & Kembalikan Saldo</span>
                      </h4>
                      <button onClick={() => setRejectWithdrawModal(null)} className="text-slate-400 hover:text-white">
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-slate-300 space-y-1">
                      <p className="font-bold text-rose-300">Otomatis Refund Saldo:</p>
                      <p className="text-[11px] text-slate-400">
                        Saldo <span className="font-bold text-white font-mono">+{rejectWithdrawModal.tokenAmount} {rejectWithdrawModal.tokenSymbol}</span> akan langsung otomatis dikembalikan ke dompet pengguna.
                      </p>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-300">Pilih Alasan Cepat:</label>
                      <div className="grid grid-cols-1 gap-1.5 text-[11px]">
                        {[
                          'Nomor rekening / nomor e-wallet tidak ditemukan atau salah',
                          'Nama pemilik rekening tidak sesuai dengan identitas',
                          'Akun e-wallet penerima belum KYC / limit bulanan tercapai',
                          'Gangguan jaringan sistem perbankan / bank tujuan offline',
                          'Permintaan pembatalan penarikan oleh pengguna'
                        ].map(reason => (
                          <button
                            key={reason}
                            onClick={() => setRejectWithdrawReason(reason)}
                            className={`text-left p-2 rounded-lg border transition-all ${
                              rejectWithdrawReason === reason
                                ? 'bg-rose-500/20 border-rose-500/50 text-white font-bold'
                                : 'bg-[#0d121a] border-[#222d3d] text-slate-400 hover:text-white'
                            }`}
                          >
                            {reason}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-slate-400">Keterangan Alasan Kustom:</label>
                      <textarea
                        rows={2}
                        value={rejectWithdrawReason}
                        onChange={e => setRejectWithdrawReason(e.target.value)}
                        className="w-full bg-[#0d121a] border border-[#222d3d] rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-rose-500"
                      />
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={handleRejectWithdrawal}
                        className="flex-1 py-3 bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs rounded-xl shadow-lg shadow-rose-500/20 transition-all"
                      >
                        Konfirmasi Tolak & Refund Saldo
                      </button>
                      <button
                        onClick={() => setRejectWithdrawModal(null)}
                        className="px-4 py-3 bg-[#1d2736] text-slate-300 text-xs font-semibold rounded-xl"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: DEPOSIT ORDERS MANAGEMENT & REVIEW (NO FAKE CLAIMS) */}
          {activeTab === 'deposits' && (
            <div className="space-y-4">
              {/* Filter and Search Bar */}
              <div className="flex flex-col sm:flex-row items-center gap-2 bg-[#161e2b] border border-[#242f42] p-3 rounded-2xl">
                <div className="relative flex-1 w-full">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Cari Order ID / Alamat User / Bukti..."
                    value={depositSearch}
                    onChange={e => setDepositSearch(e.target.value)}
                    className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                  />
                </div>

                <div className="flex items-center gap-1 w-full sm:w-auto overflow-x-auto text-[11px] font-semibold">
                  {(['all', 'pending', 'completed', 'rejected'] as const).map(st => (
                    <button
                      key={st}
                      onClick={() => setDepositStatusFilter(st)}
                      className={`px-3 py-1.5 rounded-xl capitalize transition-all shrink-0 ${
                        depositStatusFilter === st
                          ? 'bg-[#00f0ff] text-black font-bold'
                          : 'bg-[#141b26] text-slate-400 hover:text-white'
                      }`}
                    >
                      {st === 'all' ? 'Semua' : st === 'pending' ? 'Pending' : st === 'completed' ? 'Selesai' : 'Ditolak'}
                    </button>
                  ))}

                  <button
                    onClick={() => {
                      NativeBridge.hapticFeedback('light');
                      fetchServerDepositOrders().catch(() => {});
                      showToast({
                        type: 'info',
                        title: 'Memperbarui Deposit',
                        message: 'Data deposit terbaru telah disinkronkan dari server.'
                      });
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-[#141b26] hover:bg-[#202b3c] text-slate-300 hover:text-white flex items-center gap-1 text-[11px] font-bold border border-[#222d3d] shrink-0 ml-auto sm:ml-0"
                    title="Segarkan antrean deposit dari server"
                  >
                    <RefreshCw className="w-3 h-3 text-[#00f0ff]" />
                    <span>Segarkan</span>
                  </button>
                </div>
              </div>

              {/* Deposit Orders List */}
              <div className="space-y-3">
                {filteredDeposits.length === 0 ? (
                  <div className="p-8 text-center bg-[#141b26] border border-[#222c3c] rounded-2xl text-slate-400 text-xs">
                    Tidak ada order deposit yang cocok dengan filter.
                  </div>
                ) : (
                  filteredDeposits.map(order => (
                    <div
                      key={order.id}
                      className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-mono font-extrabold text-white">
                              #{order.orderId}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              order.status === 'completed'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                : order.status === 'rejected'
                                ? 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                                : 'bg-amber-500/10 text-amber-400 border border-amber-500/30 animate-pulse'
                            }`}>
                              {order.status}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-[10px] font-mono font-bold uppercase">
                              {order.targetNetworkId}
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono">
                              {new Date(order.createdAt).toLocaleString()}
                            </span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-sm font-extrabold text-white font-mono flex items-center justify-end gap-1.5">
                            <CryptoIcon symbol={order.targetCrypto} size={18} />
                            <span>
                              {String(order.targetCrypto || '').toUpperCase() === 'IDR'
                                ? `Rp ${Math.round(Number(order.cryptoAmount) || Number(order.fiatAmount) || 0).toLocaleString('id-ID')}`
                                : `${order.cryptoAmount} ${order.targetCrypto}`}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {order.fiatCurrency === 'IDR' || !order.fiatCurrency
                              ? `Rp ${Number(order.fiatAmount || 0).toLocaleString('id-ID')}`
                              : `${Number(order.fiatAmount || 0).toLocaleString('id-ID')} ${order.fiatCurrency}`}
                          </div>
                        </div>
                      </div>

                      {/* Prominent Interactive User Address Box with 1-Click Copy & Manual Send */}
                      <div className="p-2.5 rounded-xl bg-[#0b1017] border border-[#212c3d] space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span className="text-[11px] text-slate-400 font-semibold shrink-0">Alamat User:</span>
                            <button
                              onClick={() => handleCopyUserAddress(order.userAddress, `Alamat User #${order.orderId}`)}
                              className="group flex items-center gap-1.5 font-mono text-xs text-[#00f0ff] hover:text-white bg-[#141d2a] hover:bg-[#1d293a] px-2.5 py-1 rounded-lg border border-[#00f0ff]/30 transition-all truncate text-left max-w-full"
                              title="Klik untuk Salin Alamat Lengkap User"
                            >
                              <span className="truncate">{order.userAddress}</span>
                              {copiedText === order.userAddress ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              ) : (
                                <Copy className="w-3.5 h-3.5 text-[#00f0ff] group-hover:text-white shrink-0" />
                              )}
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto flex-wrap">
                            <button
                              onClick={() => handleCopyUserAddress(order.userAddress, `Alamat User #${order.orderId}`)}
                              className="px-2.5 py-1 rounded-lg bg-[#1c2635] hover:bg-[#28364b] text-slate-200 hover:text-white text-[11px] font-bold flex items-center gap-1 border border-[#2d3b4f] transition-all"
                              title="Salin Alamat Lengkap ke Clipboard"
                            >
                              {copiedText === order.userAddress ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-400" />
                                  <span className="text-emerald-400">Tersalin!</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3 text-[#00f0ff]" />
                                  <span>Salin Alamat</span>
                                </>
                              )}
                            </button>

                            <button
                              onClick={() => handleQuickManualSend(order)}
                              className="px-2.5 py-1 rounded-lg bg-[#00f0ff]/15 hover:bg-[#00f0ff]/25 text-[#00f0ff] text-[11px] font-bold flex items-center gap-1 border border-[#00f0ff]/30 transition-all"
                              title="Isi otomatis form kirim saldo manual untuk user ini"
                            >
                              <Send className="w-3 h-3" />
                              <span>Kirim Manual</span>
                            </button>

                            {SUPPORTED_NETWORKS[order.targetNetworkId]?.blockExplorerUrl && (
                              <a
                                href={`${SUPPORTED_NETWORKS[order.targetNetworkId].blockExplorerUrl}/address/${order.userAddress}`}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 rounded-lg bg-[#1c2635] hover:bg-[#28364b] text-slate-400 hover:text-white border border-[#2d3b4f] transition-all"
                                title="Buka di Block Explorer"
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Payment proof / note */}
                      {order.proofNote && (
                        <div className="p-2.5 rounded-xl bg-[#0d121a] border border-[#1f2837] text-xs text-slate-300 font-mono flex items-center justify-between">
                          <span className="text-slate-400 text-[11px] truncate">Ref: {order.proofNote}</span>
                          {order.txHash && (
                            <span className="text-[10px] text-emerald-400 truncate max-w-[140px]">
                              Tx: {formatAddress(order.txHash)}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Actions for Pending Orders */}
                      {order.status === 'pending' && (
                        <div className="flex gap-2 pt-1">
                          <button
                            onClick={() => handleApproveDeposit(order)}
                            className="flex-1 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs rounded-xl shadow-md shadow-emerald-500/20 flex items-center justify-center gap-1.5 transition-all"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Setujui & Transfer Saldo</span>
                          </button>

                          <button
                            onClick={() => {
                              setRejectReasonModal(order.id);
                              setRejectReasonText('Bukti transfer / QRIS tidak ditemukan atau nominal tidak cocok.');
                            }}
                            className="px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Tolak</span>
                          </button>
                        </div>
                      )}

                      {(order.status === 'completed' || order.status === 'rejected') && (
                        <div className="flex justify-end pt-1">
                          <button
                            onClick={() => handleDeleteDeposit(order.id, order.orderId)}
                            className="p-1.5 rounded-lg bg-[#1a2230] hover:bg-rose-900/40 text-slate-400 hover:text-rose-300 border border-[#253245] transition-all"
                            title="Hapus Order Deposit dari Riwayat"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Reject Reason Modal Popup */}
              {rejectReasonModal && (
                <div className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
                  <div className="w-full max-w-sm bg-[#161e2b] border border-[#283549] rounded-2xl p-5 space-y-3">
                    <h4 className="text-sm font-bold text-white">Tolak Deposit Order</h4>
                    <p className="text-xs text-slate-400">Masukkan alasan penolakan untuk pengguna:</p>
                    <textarea
                      rows={3}
                      value={rejectReasonText}
                      onChange={e => setRejectReasonText(e.target.value)}
                      className="w-full bg-[#0d121a] border border-[#222d3d] rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-rose-500"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={handleRejectDeposit}
                        className="flex-1 py-2.5 bg-rose-500 text-white font-bold text-xs rounded-xl"
                      >
                        Konfirmasi Tolak
                      </button>
                      <button
                        onClick={() => setRejectReasonModal(null)}
                        className="px-4 py-2.5 bg-[#1d2736] text-slate-300 text-xs font-semibold rounded-xl"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: MONETIZATION & TRADE FEE */}
          {activeTab === 'monetization' && (
            <div className="space-y-4">
              <div className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-[#212c3d] pb-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">Pengaturan Fee Protokol Swap</h3>
                    <p className="text-[11px] text-slate-400">Setiap swap otomatis memotong fee dan mengirimkannya ke treasury Anda.</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono font-bold">
                    Total Revenue: ${totalRevenueEarnedUsd.toFixed(2)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Fee Rate (%)</label>
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      max="5"
                      value={feePercent}
                      onChange={e => {
                        feeEditedByUserRef.current = true;
                        lastFeeEditTimeRef.current = Date.now();
                        setFeePercent(parseFloat(e.target.value) || 0);
                      }}
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2.5 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Status Pemotongan Fee</label>
                    <select
                      value={isFeeEnabled ? 'enabled' : 'disabled'}
                      onChange={e => {
                        feeEditedByUserRef.current = true;
                        lastFeeEditTimeRef.current = Date.now();
                        setIsFeeEnabled(e.target.value === 'enabled');
                      }}
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2.5 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                    >
                      <option value="enabled">Aktif (Fee Dipungut Otomatis)</option>
                      <option value="disabled">Non-aktif (Bebas Biaya)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Biaya Presale Onboarding (ETH)</label>
                    <input
                      type="number"
                      step="0.0005"
                      min="0"
                      value={presaleListingFeeEth}
                      onChange={e => {
                        feeEditedByUserRef.current = true;
                        lastFeeEditTimeRef.current = Date.now();
                        setPresaleListingFeeEth(parseFloat(e.target.value) || 0);
                      }}
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2.5 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                    <span className="text-[10px] text-slate-400">Dipotong langsung on-chain saat user klik "Pilih untuk Presale" dari live scan.</span>
                  </div>

                  <div className="space-y-1 flex flex-col justify-center">
                    <label className="text-xs font-semibold text-slate-300">Autentikasi Sandi Admin</label>
                    <div className="bg-[#0d121a] border border-emerald-500/30 rounded-xl py-2 px-3 text-[11px] text-emerald-300 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>Terproteksi sesi cookie server terenkripsi. Ubah sandi di tab Pengaturan Admin.</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Treasury EVM Address (Penerima Fee Swap & Presale)</label>
                  <input
                    type="text"
                    value={recipientAddress}
                    onChange={e => {
                      feeEditedByUserRef.current = true;
                      lastFeeEditTimeRef.current = Date.now();
                      setRecipientAddress(e.target.value);
                    }}
                    placeholder="0x..."
                    className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2.5 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                  />
                </div>

                {/* PENGATURAN BIAYA PEMBUATAN TOKEN (CREATE TOKEN FEE) */}
                <div className="pt-3 border-t border-[#212c3d] space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Coins className="w-3.5 h-3.5 text-[#00f0ff]" />
                        <span>Biaya Pembuatan Token On-Chain (Create Token Fee)</span>
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Atur besaran fee deployment smart contract per blockchain. Fee otomatis masuk ke Treasury.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {Object.entries(tokenCreationFees).map(([netId, rawCfg]) => {
                      const netDef = SUPPORTED_NETWORKS[netId];
                      const feeCfg = rawCfg as { feeAmount: number; currencySymbol: string; isEnabled: boolean };
                      return (
                        <div
                          key={netId}
                          className="p-2.5 bg-[#0d121a] border border-[#212c3d] rounded-xl space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-200 truncate">
                              {netDef?.name || netId}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setTokenCreationFees(prev => ({
                                  ...prev,
                                  [netId]: {
                                    ...prev[netId],
                                    isEnabled: !prev[netId]?.isEnabled
                                  }
                                }));
                              }}
                              className={`text-[9px] px-1.5 py-0.5 rounded font-bold transition-all ${
                                feeCfg.isEnabled !== false
                                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                  : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                              }`}
                            >
                              {feeCfg.isEnabled !== false ? 'AKTIF' : 'GRATIS'}
                            </button>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              step="0.0001"
                              min="0"
                              disabled={feeCfg.isEnabled === false}
                              value={feeCfg.feeAmount}
                              onChange={e => {
                                const val = parseFloat(e.target.value) || 0;
                                setTokenCreationFees(prev => ({
                                  ...prev,
                                  [netId]: {
                                    ...prev[netId],
                                    feeAmount: Math.max(0, val)
                                  }
                                }));
                              }}
                              className="w-full bg-[#161d28] border border-[#263447] disabled:opacity-40 rounded-lg py-1 px-2 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                            />
                            <span className="text-[11px] font-mono text-slate-400 shrink-0">
                              {feeCfg.currencySymbol}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <button
                  onClick={handleSaveMonetization}
                  className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow-lg shadow-[#00f0ff]/20 transition-all active:scale-98"
                >
                  {savedSuccess ? '✓ Pengaturan Fee Tersimpan!' : 'Simpan Pengaturan Fee'}
                </button>
              </div>
            </div>
          )}

          {/* TAB 3b: AI SECURITY GUARDIAN (FEE PENGELOLA + DISKON & REWARD PENGGUNA) */}
          {activeTab === 'ai_guardian' && (
            <div className="space-y-4">
              <div className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#212c3d] pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#00f0ff]" />
                      <span>Pengaturan AI Security Guardian (Kombinasi Fee & Reward)</span>
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Atur fee layanan untuk Treasury Pengelola sekaligus diskon fee Swap/Rekber & reward BROCK untuk pengguna aktif.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-mono font-bold">
                      Fee Masuk: ${guardianForm.totalFeesCollectedUsd.toFixed(2)}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono font-bold">
                      Reward: {guardianForm.totalRewardsDistributedBrock.toLocaleString('en-US', { maximumFractionDigits: 2 })} BROCK
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Status Sistem Global</label>
                    <select
                      value={guardianForm.enabled ? 'enabled' : 'disabled'}
                      onChange={e => setGuardianForm(prev => ({ ...prev, enabled: e.target.value === 'enabled' }))}
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2.5 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                    >
                      <option value="enabled">Aktif (Proteksi & Fee/Reward Berjalan)</option>
                      <option value="disabled">Dijeda Sementara</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Dompet Treasury Penerima Fee Guardian</label>
                    <input
                      type="text"
                      value={guardianForm.feeRecipientAddress}
                      onChange={e => setGuardianForm(prev => ({ ...prev, feeRecipientAddress: e.target.value }))}
                      placeholder="0x..."
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2.5 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>
                </div>

                {/* Sisi Pengelola / Developer Revenue */}
                <div className="pt-2 border-t border-[#212c3d] space-y-2.5">
                  <h4 className="text-xs font-bold text-[#00f0ff] uppercase tracking-wider">
                    1. Tarif Layanan (Pemasukan Fee Pengelola)
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-300">Upgrade PRO (USD)</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={guardianForm.proUpgradeFeeUsd}
                        onChange={e => setGuardianForm(prev => ({ ...prev, proUpgradeFeeUsd: Math.max(0, parseFloat(e.target.value) || 0) }))}
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-300">AI Deep Audit (USD)</label>
                      <input
                        type="number"
                        step="0.05"
                        min="0"
                        value={guardianForm.deepAuditFeeUsd}
                        onChange={e => setGuardianForm(prev => ({ ...prev, deepAuditFeeUsd: Math.max(0, parseFloat(e.target.value) || 0) }))}
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-300">Layanan Revoke (USD)</label>
                      <input
                        type="number"
                        step="0.05"
                        min="0"
                        value={guardianForm.revokeServiceFeeUsd}
                        onChange={e => setGuardianForm(prev => ({ ...prev, revokeServiceFeeUsd: Math.max(0, parseFloat(e.target.value) || 0) }))}
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-300">Panic Rescue Fee (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="10"
                        value={guardianForm.rescueFeePercent}
                        onChange={e => setGuardianForm(prev => ({ ...prev, rescueFeePercent: Math.max(0, parseFloat(e.target.value) || 0) }))}
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Sisi Pengguna: Diskon & Reward BROCK */}
                <div className="pt-2 border-t border-[#212c3d] space-y-2.5">
                  <h4 className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                    2. Keuntungan Pengguna (Diskon Fee & Reward BROCK)
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-300">Diskon Swap Basic (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="90"
                        value={guardianForm.swapFeeDiscountPercent}
                        onChange={e => setGuardianForm(prev => ({ ...prev, swapFeeDiscountPercent: Math.max(0, parseFloat(e.target.value) || 0) }))}
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-300">Diskon Swap PRO (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="95"
                        value={guardianForm.proSwapFeeDiscountPercent}
                        onChange={e => setGuardianForm(prev => ({ ...prev, proSwapFeeDiscountPercent: Math.max(0, parseFloat(e.target.value) || 0) }))}
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-300">Diskon Fee Rekber (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="90"
                        value={guardianForm.rekberFeeDiscountPercent}
                        onChange={e => setGuardianForm(prev => ({ ...prev, rekberFeeDiscountPercent: Math.max(0, parseFloat(e.target.value) || 0) }))}
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-300">Reward BROCK / Revoke</label>
                      <input
                        type="number"
                        min="0"
                        value={guardianForm.rewardBrockPerRevoke}
                        onChange={e => setGuardianForm(prev => ({ ...prev, rewardBrockPerRevoke: Math.max(0, parseFloat(e.target.value) || 0) }))}
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-300">Reward BROCK / Lapor</label>
                      <input
                        type="number"
                        min="0"
                        value={guardianForm.rewardBrockPerReport}
                        onChange={e => setGuardianForm(prev => ({ ...prev, rewardBrockPerReport: Math.max(0, parseFloat(e.target.value) || 0) }))}
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-300">Bonus Skor 100% (BROCK)</label>
                      <input
                        type="number"
                        min="0"
                        value={guardianForm.rewardBrockHealthBonus}
                        onChange={e => setGuardianForm(prev => ({ ...prev, rewardBrockHealthBonus: Math.max(0, parseFloat(e.target.value) || 0) }))}
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isSavingGuardian}
                  onClick={handleSaveAiGuardian}
                  className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow-lg shadow-[#00f0ff]/20 transition-all"
                >
                  {isSavingGuardian
                    ? 'Menyimpan...'
                    : guardianSavedOk
                    ? '✓ Konfigurasi AI Guardian Tersimpan Global!'
                    : 'Simpan Pengaturan AI Guardian'}
                </button>
              </div>

              {/* Global Drainer Blacklist Registry */}
              <div className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl space-y-3">
                <h4 className="text-xs font-bold text-rose-300 uppercase tracking-wider">
                  Blacklist Kontrak Drainer & Phishing Global ({guardianThreats.length})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newThreatAddr}
                    onChange={e => setNewThreatAddr(e.target.value)}
                    placeholder="0x... / domain-phishing.com"
                    className="bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white"
                  />
                  <input
                    type="text"
                    value={newThreatLabel}
                    onChange={e => setNewThreatLabel(e.target.value)}
                    placeholder="Label ancaman (misal: Inferno Drainer)"
                    className="bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs text-white"
                  />
                  <div className="flex gap-2">
                    <select
                      value={newThreatCategory}
                      onChange={e => setNewThreatCategory(e.target.value as any)}
                      className="flex-1 bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-2 text-xs text-white"
                    >
                      <option value="drainer">Drainer</option>
                      <option value="phishing">Phishing</option>
                      <option value="honeypot">Honeypot</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleAddGuardianThreat}
                      className="px-3 py-2 bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs rounded-xl"
                    >
                      Blokir
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {guardianThreats.map(th => (
                    <div
                      key={th.address}
                      className="p-2.5 bg-[#0d121a] border border-[#212c3d] rounded-xl flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-rose-300 truncate">{th.address}</div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {th.label} • [{th.category}]
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveGuardianThreat(th.address)}
                        className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: QRIS GATEWAY */}
          {activeTab === 'qris' && (
            <div className="space-y-4">
              <div className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl space-y-4">
                <div className="border-b border-[#212c3d] pb-2">
                  <h3 className="text-sm font-bold text-white">Pengaturan Gerbang Pembayaran QRIS</h3>
                  <p className="text-[11px] text-slate-400">Atur QRIS statis atau dinamis, kurs IDR/USD, dan mode auto-credit otomatis.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Nama Merchant</label>
                    <input
                      type="text"
                      value={merchantName}
                      onChange={e => {
                        qrisEditedByUserRef.current = true;
                        lastQrisEditTimeRef.current = Date.now();
                        setMerchantName(e.target.value);
                      }}
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Kurs IDR per USD (USDT)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={exchangeRateStr}
                      onChange={e => {
                        qrisEditedByUserRef.current = true;
                        lastQrisEditTimeRef.current = Date.now();
                        setExchangeRateStr(e.target.value);
                      }}
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Nama Bank / Penerima Saldo</label>
                    <input
                      type="text"
                      value={bankName}
                      onChange={e => {
                        qrisEditedByUserRef.current = true;
                        lastQrisEditTimeRef.current = Date.now();
                        setBankName(e.target.value);
                      }}
                      placeholder="cth: QRIS All Payment / BCA / Mandiri"
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Nomor Rekening / Merchant ID</label>
                    <input
                      type="text"
                      value={accountNumber}
                      onChange={e => {
                        qrisEditedByUserRef.current = true;
                        lastQrisEditTimeRef.current = Date.now();
                        setAccountNumber(e.target.value);
                      }}
                      placeholder="cth: QRIS-LIVE-888"
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 p-3 rounded-xl bg-[#0d121a] border border-[#212c3d]">
                  <label className="text-xs font-semibold text-slate-300 block">Gambar QRIS Resmi Merchant (Upload File atau URL)</label>
                  <div className="flex flex-col sm:flex-row items-center gap-3">
                    <label className="w-full sm:w-auto px-4 py-2 bg-[#1c2635] hover:bg-[#28364b] border border-[#2d3b4f] rounded-xl text-xs font-bold text-cyan-400 hover:text-white flex items-center justify-center gap-2 cursor-pointer transition-all">
                      <Upload className="w-4 h-4" />
                      <span>{isUploadingQrisImage ? 'Mengompres Gambar...' : 'Pilih File Gambar QRIS'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleQrisImageUpload}
                        disabled={isUploadingQrisImage}
                        className="hidden"
                      />
                    </label>
                    {qrisImageUrl && (
                      <div className="flex items-center gap-2">
                        <img src={qrisImageUrl} alt="Preview QRIS" className="w-10 h-10 object-contain rounded-lg border border-[#2d3b4f] bg-white p-0.5" />
                        <span className="text-[11px] text-emerald-400 font-semibold">✓ Gambar Siap Digunakan</span>
                        <button
                          type="button"
                          onClick={() => {
                            qrisEditedByUserRef.current = true;
                            lastQrisEditTimeRef.current = Date.now();
                            setQrisImageUrl('');
                          }}
                          className="text-[10px] text-rose-400 hover:underline ml-1"
                        >
                          Hapus
                        </button>
                      </div>
                    )}
                  </div>
                  <input
                    type="text"
                    value={qrisImageUrl}
                    onChange={e => {
                      qrisEditedByUserRef.current = true;
                      lastQrisEditTimeRef.current = Date.now();
                      setQrisImageUrl(e.target.value);
                    }}
                    placeholder="https://example.com/qris.jpg"
                    className="w-full bg-[#121822] border border-[#212c3d] rounded-xl py-1.5 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">QRIS Raw Payload String (Standar EMVCo)</label>
                  <textarea
                    rows={3}
                    value={qrisPayload}
                    onChange={e => {
                      qrisEditedByUserRef.current = true;
                      lastQrisEditTimeRef.current = Date.now();
                      setQrisPayload(e.target.value);
                    }}
                    placeholder="000201010211..."
                    className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                  />
                  <p className="text-[10px] text-slate-400">
                    Sistem otomatis memperbaiki dan menyematkan CRC-16 EMVCo standar Bank Indonesia agar selalu terbaca 100% di semua m-banking & e-wallet.
                  </p>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Instruksi Pembayaran Pengguna</label>
                  <textarea
                    rows={2}
                    value={qrisInstructions}
                    onChange={e => {
                      qrisEditedByUserRef.current = true;
                      lastQrisEditTimeRef.current = Date.now();
                      setQrisInstructions(e.target.value);
                    }}
                    placeholder="1. Buka aplikasi M-Banking... 2. Scan QRIS..."
                    className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-[#0d121a] border border-[#212c3d]">
                  <div>
                    <span className="text-xs font-bold text-white block">Auto-Credit Saldo Instan</span>
                    <span className="text-[11px] text-slate-400">Langsung setorkan saldo crypto ke wallet tanpa perlu review manual.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={autoCredit}
                    onChange={e => {
                      qrisEditedByUserRef.current = true;
                      lastQrisEditTimeRef.current = Date.now();
                      setAutoCredit(e.target.checked);
                    }}
                    className="w-5 h-5 accent-[#00f0ff] rounded cursor-pointer"
                  />
                </div>

                <button
                  onClick={handleSaveQRIS}
                  className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow-lg shadow-[#00f0ff]/20 transition-all active:scale-98"
                >
                  {qrisSaved ? '✓ Pengaturan QRIS Tersimpan!' : 'Simpan Pengaturan QRIS'}
                </button>
              </div>
            </div>
          )}

          {/* TAB: DAPPS LISTING MANAGEMENT */}
          {activeTab === 'dapps' && (
            <div className="space-y-4">
              {!isEditingDApp ? (
                <>
                  {/* Action Header */}
                  <div className="flex items-center justify-between bg-[#161e2b] border border-[#242f42] p-3.5 rounded-2xl">
                    <div>
                      <h3 className="text-sm font-bold text-white">Listing Web3 DApps</h3>
                      <p className="text-[11px] text-slate-400">
                        Tambahkan DApps baru ke wallet dengan logo custom, kategori, dan dukungan multi-chain on-chain.
                      </p>
                    </div>
                    <button
                      onClick={handleCreateNewDApp}
                      className="px-3.5 py-2 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl flex items-center gap-1.5 shadow-md shadow-[#00f0ff]/20 transition-all active:scale-95 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah DApp</span>
                    </button>
                  </div>

                  {dappSavedSuccess && (
                    <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 text-xs font-semibold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                      <span>DApp berhasil dilisting dan langsung tersinkronisasi ke DApps Browser!</span>
                    </div>
                  )}

                  {/* Custom Listed DApps */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider">
                        Custom DApps Terdaftar ({customDAppsList?.length || 0})
                      </span>
                    </div>

                    {!customDAppsList || customDAppsList.length === 0 ? (
                      <div className="p-6 bg-[#121822] border border-dashed border-[#242f42] rounded-2xl text-center space-y-2">
                        <Compass className="w-8 h-8 text-slate-500 mx-auto" />
                        <p className="text-xs font-medium text-slate-400">Belum ada custom DApp yang ditambahkan.</p>
                        <button
                          onClick={handleCreateNewDApp}
                          className="text-xs text-[#00f0ff] font-bold hover:underline"
                        >
                          + Tambah DApp Pertama Sekarang
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {customDAppsList.map(dapp => (
                          <div
                            key={dapp.id}
                            className="p-3.5 bg-[#141b26] border border-[#222c3c] hover:border-[#00f0ff]/40 rounded-2xl flex items-center justify-between gap-3 transition-all"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-11 h-11 rounded-xl bg-[#0b1017] border border-[#212c3d] flex items-center justify-center text-xl shrink-0 overflow-hidden">
                                {dapp.icon && (dapp.icon.startsWith('data:') || dapp.icon.startsWith('http')) ? (
                                  <img src={dapp.icon} alt={dapp.name} className="w-full h-full object-cover" />
                                ) : (
                                  <span>{dapp.icon || '🌐'}</span>
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <h4 className="text-xs font-bold text-white truncate">{dapp.name}</h4>
                                  {dapp.badge && (
                                    <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-[#00f0ff] text-[9px] font-bold">
                                      {dapp.badge}
                                    </span>
                                  )}
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[9px] font-bold">
                                    Custom
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-400 font-mono truncate">{dapp.url}</p>
                                <div className="flex items-center gap-2 mt-1">
                                  <span className="text-[9px] text-slate-400 bg-[#0b1017] px-2 py-0.5 rounded border border-[#1f2837]">
                                    {dapp.category}
                                  </span>
                                  <span className="text-[9px] text-slate-400 font-mono">
                                    {dapp.networks?.length || 0} Jaringan
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                onClick={() => handleEditDApp(dapp)}
                                className="p-2 rounded-xl bg-[#1c2430] hover:bg-[#252e3e] text-slate-300 hover:text-white transition-colors"
                                title="Edit DApp"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteDApp(dapp.id)}
                                className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors"
                                title="Hapus DApp"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                              <a
                                href={dapp.url}
                                target="_blank"
                                rel="noreferrer"
                                className="p-2 rounded-xl bg-[#1c2430] hover:bg-[#252e3e] text-[#00f0ff] hover:text-white transition-colors"
                                title="Buka URL"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Default Verified Ecosystem DApps */}
                    <div className="pt-2">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                          Official Ecosystem Verified DApps ({BASE_DAPPS.filter(d => !(deletedDAppIdsList || []).includes(d.id)).length})
                        </span>
                        {(deletedDAppIdsList?.length || 0) > 0 && (
                          <button
                            onClick={handleRestoreDefaultDApps}
                            className="text-[11px] text-[#00f0ff] hover:underline flex items-center gap-1"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Pulihkan DApp Default</span>
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {BASE_DAPPS.filter(d => !deletedDAppIdsList.includes(d.id)).map(dapp => (
                          <div
                            key={dapp.id}
                            className="p-2.5 bg-[#0e141e] border border-[#1c2533] rounded-xl flex items-center justify-between text-xs group"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="text-lg">{dapp.icon}</span>
                              <div className="min-w-0">
                                <span className="font-bold text-slate-200 block truncate">{dapp.name}</span>
                                <span className="text-[10px] text-slate-500 truncate block">{dapp.category}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[10px] text-emerald-400 flex items-center gap-0.5">
                                <CheckCircle2 className="w-3 h-3" /> Official
                              </span>
                              <button
                                onClick={() => handleDeleteDApp(dapp.id)}
                                className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 opacity-60 group-hover:opacity-100 transition-all"
                                title="Hapus / Sembunyikan DApp ini"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                /* DApp Creation / Editing Form */
                <div className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl space-y-4">
                  <div className="flex items-center justify-between border-b border-[#212c3d] pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        {customDAppsList.some(d => d.id === dappForm.id) ? 'Edit DApp Listing' : 'Listing DApp Web3 Baru'}
                      </h3>
                      <p className="text-[11px] text-slate-400">Atur profil, URL, kategori, dan logo DApp.</p>
                    </div>
                    <button
                      onClick={() => setIsEditingDApp(false)}
                      className="text-xs text-slate-400 hover:text-white px-2.5 py-1 rounded-lg bg-[#1c2430]"
                    >
                      Batal
                    </button>
                  </div>

                  {/* Logo Upload Section */}
                  <div className="p-3.5 bg-[#0d121a] border border-[#212c3d] rounded-xl space-y-3">
                    <label className="text-xs font-bold text-slate-300 flex items-center justify-between">
                      <span>Logo / Icon DApp</span>
                      <span className="text-[10px] text-cyan-400">Upload Gambar atau Emoji / URL</span>
                    </label>

                    <div className="flex items-center gap-4">
                      {/* Logo Preview */}
                      <div className="w-14 h-14 rounded-2xl bg-[#141d2a] border-2 border-[#00f0ff]/40 flex items-center justify-center text-2xl overflow-hidden shrink-0 shadow-lg shadow-[#00f0ff]/10">
                        {dappForm.icon.startsWith('data:') || dappForm.icon.startsWith('http') ? (
                          <img src={dappForm.icon} alt="Preview" className="w-full h-full object-cover" />
                        ) : (
                          <span>{dappForm.icon}</span>
                        )}
                      </div>

                      <div className="flex-1 space-y-2">
                        <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#00f0ff]/15 hover:bg-[#00f0ff]/25 text-[#00f0ff] text-xs font-bold rounded-xl border border-[#00f0ff]/30 transition-all">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload File Logo (PNG / JPG / SVG)</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleDAppLogoUpload}
                            className="hidden"
                          />
                        </label>

                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={dappForm.icon}
                            onChange={e => setDappForm(prev => ({ ...prev, icon: e.target.value }))}
                            placeholder="Atau masukkan Emoji / URL Gambar (e.g. 🦄, 💎, https://...)"
                            className="w-full bg-[#0b1017] border border-[#212c3d] rounded-lg py-1.5 px-2.5 text-xs text-white placeholder:text-slate-500 font-mono focus:outline-none focus:border-[#00f0ff]"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Quick Emoji Presets */}
                    <div className="flex items-center gap-2 pt-1">
                      <span className="text-[10px] text-slate-500">Pilihan Cepat:</span>
                      {['💎', '🦄', '✈️', '🔄', '⛵', '🟣', '👻', '🌉', '⚡', '🚀'].map(emoji => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => {
                            setDappForm(prev => ({ ...prev, icon: emoji }));
                            NativeBridge.hapticFeedback('light');
                          }}
                          className="w-7 h-7 rounded-lg bg-[#141d2a] hover:bg-[#1f2c3f] flex items-center justify-center text-sm transition-all"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Name & URL */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-300">Nama DApp *</label>
                      <input
                        type="text"
                        value={dappForm.name}
                        onChange={e => setDappForm(prev => ({ ...prev, name: e.target.value }))}
                        placeholder="Contoh: HyperLiquid DEX, Uniswap Base"
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-300">URL DApp / Web3 *</label>
                      <input
                        type="text"
                        value={dappForm.url}
                        onChange={e => setDappForm(prev => ({ ...prev, url: e.target.value }))}
                        placeholder="https://app.uniswap.org"
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>
                  </div>

                  {/* Category & Badge */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-300">Kategori</label>
                      <select
                        value={dappForm.category}
                        onChange={e => setDappForm(prev => ({ ...prev, category: e.target.value as any }))}
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                      >
                        <option value="DEX">DEX (Decentralized Exchange)</option>
                        <option value="DeFi">DeFi & Yield Farming</option>
                        <option value="NFT">NFT Marketplace</option>
                        <option value="Social">Web3 Social & Community</option>
                        <option value="Bridge">Cross-Chain Bridge</option>
                        <option value="Gaming">Gaming & Metaverse</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-300">Badge Label (Opsional)</label>
                      <input
                        type="text"
                        value={dappForm.badge || ''}
                        onChange={e => setDappForm(prev => ({ ...prev, badge: e.target.value }))}
                        placeholder="Contoh: Featured, Top DEX, Trending, 0% Fee"
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>
                  </div>

                  {/* Description */}
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Deskripsi Singkat</label>
                    <textarea
                      rows={2}
                      value={dappForm.description}
                      onChange={e => setDappForm(prev => ({ ...prev, description: e.target.value }))}
                      placeholder="Jelaskan fitur utama dan kegunaan DApp untuk pengguna wallet..."
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  {/* Supported Networks */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-300">Jaringan yang Didukung</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {Object.values(SUPPORTED_NETWORKS).map(net => {
                        const isChecked = dappForm.networks.includes(net.id);
                        return (
                          <button
                            key={net.id}
                            type="button"
                            onClick={() => {
                              setDappForm(prev => {
                                const currentNets = prev.networks;
                                if (isChecked) {
                                  return { ...prev, networks: currentNets.filter(n => n !== net.id) };
                                } else {
                                  return { ...prev, networks: [...currentNets, net.id] };
                                }
                              });
                            }}
                            className={`p-2 rounded-xl text-xs font-semibold flex items-center justify-between border transition-all ${
                              isChecked
                                ? 'bg-[#00f0ff]/15 border-[#00f0ff]/40 text-[#00f0ff]'
                                : 'bg-[#0d121a] border-[#212c3d] text-slate-400'
                            }`}
                          >
                            <span>{net.name}</span>
                            {isChecked && <Check className="w-3.5 h-3.5 text-[#00f0ff]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Save Button */}
                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={handleSaveDApp}
                      className="flex-1 py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow-lg shadow-[#00f0ff]/20 transition-all active:scale-98 flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Simpan & Listing DApp ke Wallet</span>
                    </button>
                    <button
                      onClick={() => setIsEditingDApp(false)}
                      className="px-5 py-3 bg-[#1c2430] hover:bg-[#252e3e] text-slate-300 text-xs font-semibold rounded-xl"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: VISIBILITY & SECURITY ADMIN SETTINGS */}
          {activeTab === 'security_settings' && (
            <div className="space-y-4">
              <div className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl space-y-5">
                <div className="border-b border-[#212c3d] pb-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#00f0ff]" />
                    <span>Pengaturan Buka / Tutup Admin Panel</span>
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Kendalikan visibilitas Developer Control Hub agar sepenuhnya tersembunyi dari User A maupun User B.
                  </p>
                </div>

                {/* Hide Developer Mode Toggle */}
                <div className="p-4 rounded-2xl bg-[#0d121a] border border-[#212c3d] space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                        <EyeOff className="w-4 h-4 text-amber-400" />
                        <span>Sembunyikan Admin Panel (Hidden Mode)</span>
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Jika diaktifkan, menu 'Developer Control & Presale' akan hilang dari daftar Settings untuk seluruh dompet.
                      </p>
                    </div>

                    <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                      <input
                        type="checkbox"
                        checked={hideDeveloperMode}
                        onChange={e => setHideDeveloperMode(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00f0ff]"></div>
                    </label>
                  </div>

                  <div className={`p-2.5 rounded-xl border text-xs ${
                    hideDeveloperMode
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                      : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  }`}>
                    {hideDeveloperMode ? (
                      <span className="flex items-center gap-1.5 font-medium">
                        🔒 <strong>Status Terkunci:</strong> Menu Admin Panel tersembunyi dari User A & User B.
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 font-medium">
                        🔓 <strong>Status Terbuka:</strong> Menu Developer Control terlihat di menu Settings.
                      </span>
                    )}
                  </div>
                </div>

                {/* Secret Access Instruction Card */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-[#0c1a24] to-[#141b26] border border-[#00f0ff]/20 space-y-2">
                  <h4 className="text-xs font-bold text-[#00f0ff] flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4" />
                    <span>Cara Membuka Kembali Admin Panel Saat Tersembunyi</span>
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Saat mode tersembunyi aktif, Anda dapat membuka panel ini kembali kapan saja dengan cara:
                  </p>
                  <div className="p-2.5 rounded-xl bg-[#0b1017] border border-[#1d2737] text-[11px] font-mono text-cyan-300 space-y-1">
                    <div>1. Buka menu <strong>Settings</strong></div>
                    <div>2. Ketuk baris <strong>"About BaseRocky Wallet"</strong> sebanyak <strong>7 kali berturut-turut</strong></div>
                    <div>3. Masukkan <strong>Master PIN Admin</strong> untuk membuka Developer Control Hub secara instan.</div>
                  </div>
                </div>

                {/* Server-Side Admin Passcode Update */}
                <div className="space-y-2 p-3.5 rounded-2xl bg-[#0d121a] border border-[#212c3d]">
                  <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[#00f0ff]" />
                    <span>Ubah Sandi Admin Server (Min 6 Karakter)</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="password"
                      maxLength={64}
                      value={currentAdminPinInput}
                      onChange={e => setCurrentAdminPinInput(e.target.value)}
                      placeholder="Sandi admin saat ini"
                      className="w-full bg-[#141b26] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                    <input
                      type="password"
                      maxLength={64}
                      value={newAdminPinInput}
                      onChange={e => setNewAdminPinInput(e.target.value)}
                      placeholder="Sandi baru (min 6 karakter)"
                      className="w-full bg-[#141b26] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <p className="text-[10px] text-slate-400">
                      Sandi diverifikasi server menggunakan hash scrypt dan sesi HTTP-only.
                    </p>
                    <button
                      type="button"
                      onClick={handleUpdateAdminPasscode}
                      disabled={isUpdatingAdminPin || !currentAdminPinInput.trim() || newAdminPinInput.trim().length < 6}
                      className="shrink-0 px-3 py-1.5 bg-[#00f0ff]/15 hover:bg-[#00f0ff]/25 disabled:opacity-40 border border-[#00f0ff]/40 text-[#00f0ff] font-bold text-[11px] rounded-xl transition-colors"
                    >
                      {isUpdatingAdminPin ? 'Memperbarui...' : 'Perbarui Sandi'}
                    </button>
                  </div>
                </div>

                {/* Save Button */}
                <button
                  onClick={handleSaveVisibilitySettings}
                  className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow-lg shadow-[#00f0ff]/20 transition-all active:scale-98"
                >
                  {savedSuccess ? '✓ Pengaturan Visibilitas Disimpan!' : 'Simpan Pengaturan Visibilitas & Admin'}
                </button>
              </div>
            </div>
          )}

          {/* TAB 5: MANUAL BALANCE INJECTION */}
          {activeTab === 'manual_balance' && (
            <div className="space-y-4">
              {/* Wallet A & Wallet B Quick Selection & Live Balances */}
              <div className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl space-y-3">
                <div className="flex items-center justify-between border-b border-[#212c3d] pb-2">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-[#00f0ff]" />
                      <span>Daftar Dompet Target (Wallet A & Wallet B)</span>
                    </h3>
                    <p className="text-[11px] text-slate-400">Pilih dompet secara instan atau injeksikan saldo ke kedua akun sekaligus.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => refreshBalances(true)}
                    className="px-2.5 py-1 bg-[#1c2636] hover:bg-[#253349] border border-[#2c3d55] text-[11px] font-semibold text-slate-200 rounded-lg flex items-center gap-1.5 transition-all"
                  >
                    <RefreshCw className="w-3 h-3 text-[#00f0ff]" />
                    <span>Refresh Saldo</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(accounts && accounts.length > 0 ? accounts : (activeAccount ? [activeAccount] : [])).map((acc, idx) => {
                    const isSelected = injectAddress.toLowerCase() === acc.address.toLowerCase();
                    const isActive = activeAccount?.id === acc.id || activeAccount?.address.toLowerCase() === acc.address.toLowerCase();
                    const label = idx === 0 ? 'Wallet A (Utama)' : idx === 1 ? 'Wallet B (Secondary)' : `Wallet ${String.fromCharCode(65 + idx)}`;
                    const curBalances = getAccountBalances ? getAccountBalances(acc.address, injectNetwork) : {};
                    const idrNum = getOffChainIdrBalance ? getOffChainIdrBalance(acc.address) : 0;
                    void offChainIdrVersion;
                    const usdtBal = curBalances['USDT'] || '0.00';
                    const ethBal = curBalances['ETH'] || '0.00';
                    const brockBal = curBalances['BROCK'] || '0.00';

                    return (
                      <div
                        key={acc.id || acc.address}
                        className={`p-3 rounded-xl border transition-all min-w-0 ${
                          isSelected
                            ? 'bg-[#00f0ff]/10 border-[#00f0ff]/50 ring-1 ring-[#00f0ff]/30'
                            : 'bg-[#0c1117] border-[#1e2736] hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5 min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-bold text-white truncate">{label}</span>
                            {isActive && (
                              <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
                                Aktif di HP ini
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-mono text-slate-400 shrink-0">
                            {formatAddress(acc.address)}
                          </span>
                        </div>

                        {/* Live Balances Display for this Account */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 py-1.5 px-2 bg-[#141a24] rounded-lg border border-[#1f2937] text-center my-2">
                          <div>
                            <div className="text-[9px] text-rose-300">IDR</div>
                            <div className="text-[11px] font-mono font-bold text-rose-400 truncate">Rp {Math.round(idrNum).toLocaleString('id-ID')}</div>
                          </div>
                          <div>
                            <div className="text-[9px] text-slate-400">USDT</div>
                            <div className="text-[11px] font-mono font-bold text-emerald-400">{parseFloat(usdtBal).toLocaleString()}</div>
                          </div>
                          <div>
                            <div className="text-[9px] text-slate-400">ETH</div>
                            <div className="text-[11px] font-mono font-bold text-cyan-400">{parseFloat(ethBal).toFixed(4)}</div>
                          </div>
                          <div>
                            <div className="text-[9px] text-slate-400">BROCK</div>
                            <div className="text-[11px] font-mono font-bold text-amber-400">{parseFloat(brockBal).toLocaleString()}</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 mt-2">
                          <button
                            type="button"
                            onClick={() => {
                              NativeBridge.hapticFeedback('selection');
                              setInjectAddress(acc.address);
                            }}
                            className={`flex-1 py-1 px-2 rounded-lg text-[10px] font-bold transition-all ${
                              isSelected
                                ? 'bg-[#00f0ff] text-black'
                                : 'bg-[#1e2736] hover:bg-[#2c3b52] text-white border border-[#2d3a4e]'
                            }`}
                          >
                            {isSelected ? '✓ Terpilih' : 'Pilih Alamat Ini'}
                          </button>
                          {!isActive && (
                            <button
                              type="button"
                              onClick={() => {
                                NativeBridge.hapticFeedback('medium');
                                switchAccount(acc.id);
                                showToast({
                                  type: 'info',
                                  title: 'Beralih Akun',
                                  message: `Berhasil beralih ke ${label}`
                                });
                              }}
                              className="py-1 px-2 rounded-lg text-[10px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-all"
                            >
                              Beralih Akun
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Injeksi Form */}
              <div className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl space-y-4">
                <div className="border-b border-[#212c3d] pb-2">
                  <h3 className="text-sm font-bold text-white">Manual Balance Adjustment / Deposit Direct</h3>
                  <p className="text-[11px] text-slate-400">Injeksi saldo koin langsung ke alamat wallet tujuan dengan hash receipt.</p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-300">Alamat EVM Tujuan</label>
                    {(buyOrders || []).filter(o => o.status === 'pending').length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-slate-400">Pilih dari Order:</span>
                        <select
                          defaultValue=""
                          onChange={e => {
                            const selected = (buyOrders || []).find(o => o.id === e.target.value);
                            if (selected) handleQuickManualSend(selected);
                          }}
                          className="bg-[#0b1017] text-[#00f0ff] border border-[#212c3d] rounded-lg text-[10px] px-2 py-0.5 font-mono"
                        >
                          <option value="" disabled>-- Pilih Order Pending --</option>
                          {(buyOrders || []).filter(o => o.status === 'pending').map(o => (
                            <option key={o.id} value={o.id}>
                              #{o.orderId} ({o.cryptoAmount} {o.targetCrypto}) - {formatAddress(o.userAddress)}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                  <input
                    type="text"
                    value={injectAddress}
                    onChange={e => setInjectAddress(e.target.value)}
                    placeholder="0x..."
                    className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">
                      {willConvertInjectToIdr ? 'Jaringan (Diabaikan untuk IDR)' : 'Jaringan On-Chain'}
                    </label>
                    {willConvertInjectToIdr ? (
                      <div className="w-full bg-rose-500/10 border border-rose-500/35 rounded-xl py-2 px-3 text-[11px] font-bold text-rose-300">
                        Off-Chain IDR (Global Lintas Jaringan)
                      </div>
                    ) : (
                      <select
                        value={injectNetwork}
                        onChange={e => setInjectNetwork(e.target.value as NetworkId)}
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                      >
                        {Object.values(SUPPORTED_NETWORKS).map(net => (
                          <option key={net.id} value={net.id}>{net.name}</option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Simbol Token</label>
                    <div className="space-y-1.5">
                      <input
                        type="text"
                        value={injectTokenSymbol}
                        onChange={e => setInjectTokenSymbol(e.target.value.toUpperCase())}
                        placeholder="USDT, ETH, BROCK"
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                      {/* Quick Token Pills */}
                      <div className="flex items-center gap-1 flex-wrap">
                        {['USDT', 'ETH', 'BROCK', 'BTC', 'SOL', 'IDR'].map(tok => (
                          <button
                            key={tok}
                            type="button"
                            onClick={() => {
                              setInjectTokenSymbol(tok);
                              if (tok === 'IDR' && (parseFloat(injectAmount) || 0) < 1000) {
                                setInjectAmount('100000');
                              } else if (tok !== 'IDR' && normalizedInjectSym === 'IDR' && (parseFloat(injectAmount) || 0) >= 10000) {
                                setInjectAmount('50');
                              }
                            }}
                            className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition-all ${
                              normalizedInjectSym === tok
                                ? tok === 'IDR'
                                  ? 'bg-rose-500 text-white'
                                  : 'bg-[#00f0ff] text-black'
                                : 'bg-[#17202d] text-slate-300 hover:bg-[#202d40]'
                            }`}
                          >
                            {tok}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Jumlah Saldo</label>
                    <div className="space-y-1.5">
                      <input
                        type="number"
                        value={injectAmount}
                        onChange={e => setInjectAmount(e.target.value)}
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                      {/* Quick Amount Pills */}
                      <div className="flex items-center gap-1 flex-wrap">
                        {(isInjectDirectIdr
                          ? ['50000', '100000', '250000', '500000', '1000000']
                          : ['50', '100', '500', '1000', '5000']
                        ).map(amt => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => setInjectAmount(amt)}
                            className={`px-1.5 py-0.5 text-[10px] font-mono rounded-md transition-all ${
                              injectAmount === amt
                                ? isInjectDirectIdr
                                  ? 'bg-rose-500 text-white font-bold'
                                  : 'bg-[#00f0ff] text-black font-bold'
                                : 'bg-[#17202d] text-slate-300 hover:bg-[#202d40]'
                            }`}
                          >
                            +{isInjectDirectIdr ? `${Math.round(Number(amt) / 1000)}rb` : amt}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Auto-Convert to Rupiah Balance (IDR) Toggle & Live Preview */}
                <div className={`p-3 rounded-xl border space-y-2 transition-all ${
                  willConvertInjectToIdr
                    ? 'bg-rose-500/10 border-rose-500/35'
                    : 'bg-[#0d121a] border-[#212c3d]'
                }`}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-rose-500/20 text-rose-400 text-[9px] font-extrabold shrink-0">Rp</span>
                        <span>Otomatis Convert ke Rupiah Balance (IDR)</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {isInjectDirectIdr
                          ? 'Simbol IDR dipilih — saldo langsung masuk ke Rupiah Balance (1:1).'
                          : willConvertInjectToIdr
                          ? 'Saldo otomatis dikonversi sesuai kurs aktif & langsung tampil di kartu Rupiah Balance user.'
                          : 'Nonaktif — saldo dikirim mentah sebagai koin kripto di jaringan terpilih.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isInjectDirectIdr}
                      onClick={() => setInjectAutoConvertIdr(v => !v)}
                      className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                        willConvertInjectToIdr ? 'bg-rose-500' : 'bg-slate-700'
                      } ${isInjectDirectIdr ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                      aria-label="Toggle auto convert to Rupiah Balance"
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                          willConvertInjectToIdr ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {willConvertInjectToIdr && (
                    <div className="pt-2 border-t border-rose-500/20 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="text-slate-300 font-mono">
                        {isInjectDirectIdr ? (
                          <span>1:1 Langsung IDR (≈ ${injectUsdTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD)</span>
                        ) : injectTokenUsdPrice > 0 ? (
                          <span>
                            {injectValidAmount ? injectNumericAmount : 0} {normalizedInjectSym} × ${injectTokenUsdPrice.toLocaleString('en-US', { maximumFractionDigits: injectTokenUsdPrice < 0.01 ? 6 : 2 })} × Rp {injectIdrRate.toLocaleString('id-ID')}
                          </span>
                        ) : (
                          <span className="text-amber-400">Harga USD {normalizedInjectSym} belum ditemukan</span>
                        )}
                      </div>
                      <div className="font-mono font-extrabold text-rose-300">
                        → +Rp {injectConvertedIdr.toLocaleString('id-ID')} IDR
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Catatan / Alasan Injeksi</label>
                  <input
                    type="text"
                    value={injectReason}
                    onChange={e => setInjectReason(e.target.value)}
                    className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                  />
                </div>

                {/* Dual Action Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleExecuteInjectBalance()}
                    className={`w-full py-3 font-extrabold text-xs rounded-xl shadow-lg transition-all active:scale-98 ${
                      willConvertInjectToIdr
                        ? 'bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-400 hover:to-pink-400 text-white shadow-rose-500/20'
                        : 'bg-[#00f0ff] hover:bg-[#00d8e6] text-black shadow-[#00f0ff]/20'
                    }`}
                  >
                    {injectSuccess
                      ? '✓ Saldo Berhasil Diinjeksi!'
                      : willConvertInjectToIdr && injectConvertedIdr > 0
                      ? `Injeksi +Rp ${injectConvertedIdr.toLocaleString('id-ID')} ke Rupiah Balance`
                      : `Injeksi ke Alamat Terpilih`}
                  </button>
                  <button
                    type="button"
                    onClick={handleInjectBothWallets}
                    className="w-full py-3 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-black text-xs rounded-xl shadow-lg shadow-emerald-500/20 transition-all active:scale-98 flex items-center justify-center gap-1.5"
                  >
                    <span>⚡ Injeksi ke Wallet A & Wallet B (Keduanya)</span>
                  </button>
                </div>

                {/* Global Fake/Simulated Balance Purge Controls (Server + Cloud Firestore full replace + IndexedDB) */}
                <div className="mt-4 pt-4 border-t border-rose-500/25 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-rose-300">Bersihkan Saldo Palsu / Simulasi (Server + Cloud)</div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Menghapus saldo lama langsung di Cloud Firestore (tanpa merge), Server (dengan fallback otomatis bila API lama 404), serta cache/IndexedDB. Saldo on-chain asli tetap dibaca langsung dari blockchain.
                      </p>
                      {getActiveBackendOriginLabel() && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-400">
                          <span className="truncate max-w-[260px]">API: {getActiveBackendOriginLabel()}</span>
                          {getConfiguredBackendUrl() && (
                            <button
                              type="button"
                              onClick={() => {
                                clearConfiguredBackendUrl();
                                showToast({
                                  type: 'success',
                                  title: 'URL Server Direset',
                                  message: 'Aplikasi kembali menggunakan server bawaan terbaru.'
                                });
                              }}
                              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 font-bold"
                            >
                              Reset URL Server
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isPurgingBalances}
                      onClick={() => void executeBalancePurge('asset')}
                      className="w-full py-2.5 px-3 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 font-bold text-xs rounded-xl transition-all disabled:opacity-50"
                    >
                      {isPurgingBalances
                        ? 'Membersihkan...'
                        : normalizedInjectSym === 'IDR'
                        ? 'Hapus Off-Chain IDR (Global)'
                        : `Hapus ${injectTokenSymbol.toUpperCase()} (${injectNetwork})`}
                    </button>

                    <button
                      type="button"
                      disabled={isPurgingBalances}
                      onClick={() => void executeBalancePurge('wallet')}
                      className="w-full py-2.5 px-3 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 font-bold text-xs rounded-xl transition-all disabled:opacity-50"
                    >
                      {isPurgingBalances ? 'Membersihkan...' : 'Reset Semua Saldo Dompet Ini'}
                    </button>
                  </div>

                  {!confirmGlobalPurge ? (
                    <button
                      type="button"
                      disabled={isPurgingBalances}
                      onClick={() => setConfirmGlobalPurge(true)}
                      className="w-full py-2.5 px-3 bg-red-600/20 hover:bg-red-600/35 border border-red-500/50 text-red-200 font-extrabold text-xs rounded-xl transition-all disabled:opacity-50"
                    >
                      Hapus Semua Saldo Simulasi & IDR Lama Global (Semua Dompet)
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-red-950/60 border border-red-500/50">
                      <span className="text-[11px] font-bold text-red-200 flex-1">
                        Yakin hapus semua saldo ledger lama di Server & Cloud Firestore? Saldo blockchain asli tidak hilang.
                      </span>
                      <button
                        type="button"
                        disabled={isPurgingBalances}
                        onClick={() => void executeBalancePurge('all')}
                        className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-extrabold text-[11px]"
                      >
                        Ya, Hapus Global
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmGlobalPurge(false)}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[11px]"
                      >
                        Batal
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB: CUSTOM TOKEN MANAGEMENT & ADD TOKEN */}
          {activeTab === 'custom_tokens' && (
            <div className="space-y-4">
              {/* Header */}
              <div className="bg-[#161e2b] border border-[#242f42] p-4 rounded-2xl space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Coins className="w-5 h-5 text-[#00f0ff]" />
                      <h3 className="text-sm font-bold text-white">Tambah Token Kustom & Logo Management</h3>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Tambahkan token ERC-20 / BEP-20 / SPL baru ke wallet, inspeksi smart contract on-chain otomatis, dan unggah logo kustom (file gambar / URL).
                    </p>
                  </div>

                  {/* 1-Click Broadcast to Global Keystore */}
                  <button
                    type="button"
                    disabled={isBroadcastingKeystore}
                    onClick={async () => {
                      NativeBridge.hapticFeedback('medium');
                      setIsBroadcastingKeystore(true);
                      await broadcastGlobalKeystore('Developer triggered full Global Keystore & Token Registry Broadcast');
                      setIsBroadcastingKeystore(false);
                    }}
                    className="px-4 py-2.5 bg-gradient-to-r from-[#00f0ff] to-[#00a8ff] hover:from-[#00e0ef] hover:to-[#0098ef] text-black font-extrabold text-xs rounded-xl shadow-lg shadow-[#00f0ff]/20 flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isBroadcastingKeystore ? 'animate-spin' : ''}`} />
                    <span>{isBroadcastingKeystore ? 'Broadcasting...' : '⚡ Push ke Keystore Global'}</span>
                  </button>
                </div>

                {/* Live Status indicator */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#212c3d] text-[11px] font-mono text-slate-400">
                  <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Global Keystore Sync: ACTIVE
                  </span>
                  <span>Total Kustom: {customTokens?.length || 0} Token</span>
                  <span>•</span>
                  <span>Terakhir Broadcast: {new Date(globalKeystoreStatus?.lastBroadcastAt || Date.now()).toLocaleTimeString('id-ID')}</span>
                </div>
              </div>

              {/* Add Token Form Card */}
              <div className="bg-[#121924] border border-[#212c3d] rounded-2xl p-4 space-y-3.5">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-[#00f0ff]" />
                  Form Tambah Token Baru
                </h4>

                <form onSubmit={handleSaveCustomToken} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Network Selector */}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1 flex items-center justify-between gap-1.5">
                        <span>Pilih Jaringan / Blockchain *</span>
                        {tokenFormNetworkAutoMode ? (
                          <span className="text-[10px] font-bold text-[#00f0ff] flex items-center gap-1">
                            {isAutoDetectingTokenNet && <RefreshCw className="w-2.5 h-2.5 animate-spin" />}
                            <span>{isAutoDetectingTokenNet ? 'Deteksi...' : 'Auto'}</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setTokenFormNetworkAutoMode(true);
                              tokenAutoLookupKeyRef.current = '';
                            }}
                            className="text-[10px] font-bold text-amber-300 hover:text-[#00f0ff] underline"
                          >
                            Manual · Reset Auto
                          </button>
                        )}
                      </label>
                      <select
                        value={tokenFormNetwork}
                        onChange={e => {
                          setTokenFormNetworkAutoMode(false);
                          setTokenFormNetwork(e.target.value as NetworkId);
                        }}
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                      >
                        <option value="ethereum">Ethereum Mainnet (ETH)</option>
                        <option value="bsc">BNB Chain / BSC (BEP-20)</option>
                        <option value="base-mainnet">Base Mainnet (ETH)</option>
                        <option value="solana">Solana Network (SPL)</option>
                        <option value="morph">Morph L2 Mainnet</option>
                        <option value="avalanche">Avalanche C-Chain (AVAX)</option>
                        <option value="polygon">Polygon PoS (POL/MATIC)</option>
                        <option value="arbitrum">Arbitrum One</option>
                        <option value="optimism">Optimism Mainnet</option>
                        <option value="sui">Sui Network</option>
                        <option value="ton">TON Network</option>
                        <option value="tron">TRON (TRC-20)</option>
                        <option value="bitcoin">Bitcoin Network</option>
                        {customNetworks.map(cn => (
                          <option key={cn.id} value={cn.id}>
                            {cn.name} ({cn.currencySymbol}) [Custom]
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Contract Address & Scan */}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                        Alamat Smart Contract (Opsional / Auto-Fill)
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={tokenFormAddress}
                          onChange={e => setTokenFormAddress(e.target.value)}
                          placeholder="0x... atau Mint Address Solana (kosongkan jika pakai Baca Bursa)"
                          className="flex-1 bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]"
                        />
                        <button
                          type="button"
                          onClick={handleScanTokenContract}
                          disabled={isScanningTokenContract || !tokenFormAddress.trim()}
                          className="px-3 py-2 bg-[#212c3d] hover:bg-[#2c3a50] disabled:opacity-50 text-xs font-bold text-[#00f0ff] rounded-xl transition-all flex items-center gap-1 shrink-0"
                          title="Inspeksi data token otomatis dari blockchain"
                        >
                          <Search className="w-3.5 h-3.5" />
                          {isScanningTokenContract ? 'Scan...' : 'Auto-Read'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Scan Result Feedback */}
                  {tokenScanResult && (
                    <div className={`p-2.5 rounded-xl text-xs font-mono border ${
                      tokenScanResult.startsWith('✓')
                        ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                        : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                    }`}>
                      {tokenScanResult}
                    </div>
                  )}

                  {customTokenLookupCandidates.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] text-slate-400">Hasil Bursa:</span>
                      {customTokenLookupCandidates.slice(0, 4).map((cand, idx) => (
                        <button
                          key={`${cand.symbol}-${cand.globalSource}-${idx}`}
                          type="button"
                          onClick={() => applyCustomTokenLookupCandidate(cand)}
                          className="px-2 py-1 bg-[#0d121a] hover:bg-[#172130] border border-[#223248] rounded-lg text-[10px] text-white flex items-center gap-1.5 transition-colors"
                        >
                          <CryptoIcon symbol={cand.symbol} logoUrl={cand.logoUrl} size={15} />
                          <span className="font-bold">{cand.symbol}</span>
                          <span className="text-slate-400 font-mono">${cand.priceUsd}</span>
                          <span className="text-cyan-400 text-[9px]">{cand.globalSource}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Token Details Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                        Simbol Token (Ticker) * — ketik cth: UNI
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={tokenFormSymbol}
                          onChange={e => setTokenFormSymbol(e.target.value.toUpperCase())}
                          placeholder="Contoh: UNI, BROCK"
                          required
                          className="flex-1 bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-bold text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]"
                        />
                        <button
                          type="button"
                          onClick={() => handleLookupCustomTokenExchange()}
                          disabled={isLookingUpCustomToken || (!tokenFormSymbol.trim() && !tokenFormAddress.trim())}
                          title="Baca otomatis Nama, Logo & Harga token yang sudah terdaftar di bursa"
                          className="px-2.5 py-2 bg-[#00f0ff]/15 hover:bg-[#00f0ff] hover:text-black text-[#00f0ff] border border-[#00f0ff]/35 disabled:opacity-50 text-[11px] font-extrabold rounded-xl transition-all flex items-center gap-1 shrink-0"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isLookingUpCustomToken ? 'animate-spin' : ''}`} />
                          <span>{isLookingUpCustomToken ? '...' : 'Baca Bursa'}</span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                        Nama Token (Token Name)
                      </label>
                      <input
                        type="text"
                        value={tokenFormName}
                        onChange={e => setTokenFormName(e.target.value)}
                        placeholder="Contoh: Uniswap / BaseRocky"
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                        Desimal (Decimals)
                      </label>
                      <input
                        type="number"
                        value={tokenFormDecimals}
                        onChange={e => setTokenFormDecimals(parseInt(e.target.value) || 18)}
                        placeholder="18"
                        min="0"
                        max="36"
                        className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>
                  </div>

                  {/* Token Pricing Controls (Unlisted / Developer Custom Price) */}
                  <div className="p-3 bg-[#0d121a] border border-[#212c3d] rounded-xl space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                        <DollarSign className="w-3.5 h-3.5 text-[#00f0ff]" />
                        Atur Harga Token Awal (USD)
                      </label>
                      <span className="text-[10px] text-slate-400 font-mono">
                        Jika belum listing di market chart, isi 0
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">
                          Harga per Token ($ USD)
                        </label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={tokenFormPriceUsd}
                          onChange={e => setTokenFormPriceUsd(parseFloat(e.target.value) || 0)}
                          placeholder="0.00"
                          className="w-full bg-[#121924] border border-[#212c3d] rounded-lg py-1.5 px-2.5 text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">
                          Perubahan 24 Jam (% Delta)
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={tokenFormChange24h}
                          onChange={e => setTokenFormChange24h(parseFloat(e.target.value) || 0)}
                          placeholder="0.00"
                          className="w-full bg-[#121924] border border-[#212c3d] rounded-lg py-1.5 px-2.5 text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]"
                        />
                      </div>
                    </div>

                    {/* Price Lock & Stability Mode */}
                    <div className="pt-2 border-t border-[#212c3d] grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                      <div>
                        <label className="block text-[10px] text-slate-300 font-semibold mb-1">
                          Perilaku Harga Token
                        </label>
                        <select
                          value={tokenFormPriceMode}
                          onChange={e => {
                            const m = e.target.value as any;
                            setTokenFormPriceMode(m);
                            if (m === 'locked') setTokenFormPriceLock(true);
                          }}
                          className="w-full bg-[#121924] border border-[#212c3d] rounded-lg py-1.5 px-2.5 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                        >
                          <option value="locked">🔒 Kunci Harga Tetap (Statis / Tidak Naik Otomatis)</option>
                          <option value="stable">🐢 Stabil (Fluktuasi Halus ±0.02%)</option>
                          <option value="organic">⚖️ Organik Normal (±0.1% - 0.3%)</option>
                          <option value="pump">🚀 Bullish Bertahap (+0.1% pelan)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-300 font-semibold mb-1">
                          Status Kunci Harga
                        </label>
                        <button
                          type="button"
                          onClick={() => setTokenFormPriceLock(!tokenFormPriceLock)}
                          className={`w-full py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all border flex items-center justify-center gap-1.5 ${
                            tokenFormPriceLock
                              ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                              : 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                          }`}
                        >
                          {tokenFormPriceLock ? '🔒 Harga Terkunci (Direkomendasikan)' : '🔓 Harga Berfluktuasi'}
                        </button>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-400">
                      Harga yang terkunci tidak akan naik atau turun otomatis oleh bot/pasar. Anda memegang kendali penuh 100% atas kenaikan dan penurunan harga.
                    </p>
                  </div>

                  {/* Token Logo Section */}
                  <div className="p-3 bg-[#0d121a] border border-[#212c3d] rounded-xl space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-[#00f0ff]" />
                        Logo Token (Upload Gambar / URL)
                      </label>
                      {tokenFormLogoUrl && (
                        <button
                          type="button"
                          onClick={() => setTokenFormLogoUrl('')}
                          className="text-[10px] text-rose-400 hover:text-rose-300"
                        >
                          Hapus Logo
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      {/* Logo Preview */}
                      <div className="w-12 h-12 rounded-xl bg-[#161e2b] border border-[#242f42] flex items-center justify-center overflow-hidden shrink-0">
                        {tokenFormLogoUrl ? (
                          <img
                            src={tokenFormLogoUrl}
                            alt="Preview"
                            className="w-full h-full object-cover"
                            onError={() => {
                              showToast({
                                type: 'error',
                                title: 'URL Gambar Tidak Valid',
                                message: 'Tidak dapat memuat gambar dari URL tersebut.'
                              });
                            }}
                          />
                        ) : (
                          <CryptoIcon symbol={tokenFormSymbol || 'TOK'} size={32} />
                        )}
                      </div>

                      <div className="flex-1 space-y-2">
                        {/* File Upload input */}
                        <div className="flex items-center gap-2">
                          <label className="cursor-pointer px-3 py-1.5 bg-[#212c3d] hover:bg-[#2c3a50] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-all">
                            <Upload className="w-3.5 h-3.5 text-[#00f0ff]" />
                            <span>Unggah Logo (File)</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleTokenLogoFileUpload}
                              className="hidden"
                            />
                          </label>
                          <span className="text-[10px] text-slate-500">PNG, JPG, SVG, WebP (maks 2MB)</span>
                        </div>

                        {/* Direct URL input */}
                        <input
                          type="url"
                          value={tokenFormLogoUrl}
                          onChange={e => setTokenFormLogoUrl(e.target.value)}
                          placeholder="Atau masukkan URL logo (https://...)"
                          className="w-full bg-[#121924] border border-[#212c3d] rounded-lg py-1.5 px-2.5 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Option to immediately list on Futures Market with Admin Control */}
                  <label className="flex items-center justify-between gap-3 p-3 bg-[#0a1019] border border-[#00f0ff]/25 rounded-xl cursor-pointer">
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5 text-[#00f0ff]" />
                        <span>Langsung Daftarkan ke Market Futures (Kontrol Admin Saja)</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Mempercepat listing pair {tokenFormSymbol ? `${tokenFormSymbol}/USDT` : 'TOKEN/USDT'} di Trading Futures dengan pergerakan harga 100% di-handle Admin.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={tokenFormAlsoListFutures}
                      onChange={e => setTokenFormAlsoListFutures(e.target.checked)}
                      className="w-4 h-4 accent-[#00f0ff] shrink-0"
                    />
                  </label>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow-lg shadow-[#00f0ff]/20 transition-all active:scale-98 flex items-center justify-center gap-2"
                  >
                    <Check className="w-4 h-4" />
                    {tokenFormAlsoListFutures ? 'Simpan Token & Daftarkan ke Market Futures' : 'Simpan Token ke Database Wallet'}
                  </button>
                </form>
              </div>

              {/* Developer Custom Price Manager Card */}
              <div className="bg-[#121924] border border-[#212c3d] rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#212c3d] pb-3">
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-[#00f0ff]" />
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider">
                        Atur Kenaikan & Penurunan Harga Token Signifikan
                      </h4>
                      <p className="text-[10px] text-slate-400">
                        Kontrol penuh developer untuk memompa (PUMP), menurunkan (DUMP), atau mengunci harga token secara instan.
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] px-2.5 py-1 rounded-full bg-[#00f0ff]/10 text-[#00f0ff] font-mono font-bold border border-[#00f0ff]/30 self-start sm:self-auto">
                    Developer Price Terminal
                  </span>
                </div>

                {/* Token Selector & Quick Switcher */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-300">
                      Pilih Token yang Ingin Diatur:
                    </label>
                    {quickPriceSymbol && (
                      <span className="text-[10px] font-mono text-[#00f0ff]">
                        Terpilih: <strong>${quickPriceSymbol}</strong>
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {/* Unique token chips from customTokens + listedPairs + BROCK */}
                    {Array.from(new Set([
                      'BROCK',
                      'PEPE',
                      'BONK',
                      ...(customTokens || []).map(t => t.symbol.toUpperCase()),
                      ...listedPairs.map(p => p.baseSymbol.toUpperCase())
                    ])).slice(0, 12).map(sym => {
                      const isSelected = quickPriceSymbol === sym;
                      const isLocked = isTokenPriceLocked(sym);
                      const curPrice = priceOverridesMap[sym]?.priceUsd;
                      return (
                        <button
                          key={sym}
                          type="button"
                          onClick={() => {
                            setQuickPriceSymbol(sym);
                            const cur = priceOverridesMap[sym];
                            if (cur) {
                              setQuickPriceUsd(cur.priceUsd.toString());
                              setQuickPriceChange(cur.change24h.toString());
                            } else {
                              setQuickPriceUsd('0.005');
                              setQuickPriceChange('0');
                            }
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-all flex items-center gap-1.5 ${
                            isSelected
                              ? 'bg-[#00f0ff] text-black shadow-md shadow-[#00f0ff]/30 border border-[#00f0ff]'
                              : 'bg-[#182232] hover:bg-[#202d42] text-slate-200 border border-neutral-700/60'
                          }`}
                        >
                          <span>${sym}</span>
                          {isLocked && <span className="text-[9px]">🔒</span>}
                          {curPrice !== undefined && curPrice > 0 && (
                            <span className={`text-[10px] ${isSelected ? 'text-black/80 font-bold' : 'text-[#00f0ff]'}`}>
                              ${curPrice < 0.01 ? curPrice.toFixed(6) : curPrice < 1 ? curPrice.toFixed(4) : curPrice.toFixed(2)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Price Lock Banner & Controls for selected token */}
                {quickPriceSymbol && (
                  <div className="p-3 bg-[#0d141f] border border-[#212c3d] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className={`p-2 rounded-xl text-lg ${
                        isTokenPriceLocked(quickPriceSymbol)
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      }`}>
                        {isTokenPriceLocked(quickPriceSymbol) ? '🔒' : '🔓'}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white flex items-center gap-1.5">
                          <span>Status Harga ${quickPriceSymbol}:</span>
                          <span className={isTokenPriceLocked(quickPriceSymbol) ? 'text-emerald-400 font-extrabold' : 'text-amber-400 font-extrabold'}>
                            {isTokenPriceLocked(quickPriceSymbol) ? 'TERKUNCI STATIS (Aman dari Auto-Pump)' : 'FLUKTUASI AKTIF'}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400">
                          {isTokenPriceLocked(quickPriceSymbol)
                            ? 'Harga tidak akan berubah secara otomatis. Kenaikan/penurunan hanya terjadi saat developer menekan tombol di bawah.'
                            : 'Harga dapat bergerak dinamis. Tekan Kunci Harga jika ingin mempertahankan nilai tetap.'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleTogglePriceLock(quickPriceSymbol)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all shrink-0 border ${
                        isTokenPriceLocked(quickPriceSymbol)
                          ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border-amber-500/40'
                          : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-500/40'
                      }`}
                    >
                      {isTokenPriceLocked(quickPriceSymbol) ? '🔓 Buka Kunci Harga' : '🔒 Kunci Harga Sekarang'}
                    </button>
                  </div>
                )}

                {/* Section A: Tombol Kenaikan Signifikan (Instant PUMP) */}
                <div className="p-3 bg-[#0d141f] border border-emerald-500/30 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Kenaikan Cepat Signifikan (Instant PUMP)</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">1-Klik Eksekusi</span>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                    {[5, 10, 25, 50, 100, 200, 500, 1000].map(pct => (
                      <button
                        key={pct}
                        type="button"
                        disabled={!quickPriceSymbol.trim()}
                        onClick={() => handleAdjustPricePercent(quickPriceSymbol, pct)}
                        className="py-1.5 px-1 bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 disabled:opacity-40 rounded-lg text-xs font-mono font-extrabold transition-all active:scale-95 text-center"
                        title={`Pompa harga +${pct}%`}
                      >
                        +{pct >= 100 ? `${pct / 100}x` : `${pct}%`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Section B: Tombol Penurunan Signifikan (Instant DUMP) */}
                <div className="p-3 bg-[#0d141f] border border-rose-500/30 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
                      <TrendingDown className="w-3.5 h-3.5" />
                      <span>Penurunan Cepat Signifikan (Instant DUMP)</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">1-Klik Koreksi</span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {[-5, -10, -25, -50, -75, -90].map(pct => (
                      <button
                        key={pct}
                        type="button"
                        disabled={!quickPriceSymbol.trim()}
                        onClick={() => handleAdjustPricePercent(quickPriceSymbol, pct)}
                        className="py-1.5 px-1 bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 disabled:opacity-40 rounded-lg text-xs font-mono font-extrabold transition-all active:scale-95 text-center"
                        title={`Turunkan harga ${pct}%`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* Section C: Custom Delta % Slider / Input */}
                <div className="p-3 bg-[#0d141f] border border-[#212c3d] rounded-xl space-y-2">
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#00f0ff]" />
                    <span>Atur Persentase Kustom Bebas (%)</span>
                  </label>
                  <div className="flex flex-col sm:flex-row items-center gap-2">
                    <div className="relative flex-1 w-full">
                      <span className="absolute left-3 top-2 text-xs font-mono text-slate-500">%</span>
                      <input
                        type="number"
                        step="any"
                        min="1"
                        value={quickPercentDelta}
                        onChange={e => setQuickPercentDelta(e.target.value)}
                        placeholder="Contoh: 35 atau 150"
                        className="w-full bg-[#141b26] border border-[#212c3d] rounded-xl py-2 pl-7 pr-3 text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>
                    <div className="flex gap-2 w-full sm:w-auto">
                      <button
                        type="button"
                        disabled={!quickPriceSymbol.trim() || !parseFloat(quickPercentDelta)}
                        onClick={() => handleAdjustPricePercent(quickPriceSymbol, parseFloat(quickPercentDelta) || 0)}
                        className="flex-1 sm:flex-none px-4 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-extrabold text-xs rounded-xl shadow-md transition-all active:scale-95"
                      >
                        🚀 Naikkan (+{quickPercentDelta}%)
                      </button>
                      <button
                        type="button"
                        disabled={!quickPriceSymbol.trim() || !parseFloat(quickPercentDelta)}
                        onClick={() => handleAdjustPricePercent(quickPriceSymbol, -(parseFloat(quickPercentDelta) || 0))}
                        className="flex-1 sm:flex-none px-4 py-2 bg-rose-500 hover:bg-rose-400 disabled:opacity-40 text-white font-extrabold text-xs rounded-xl shadow-md transition-all active:scale-95"
                      >
                        📉 Turunkan (-{quickPercentDelta}%)
                      </button>
                    </div>
                  </div>
                </div>

                {/* Section D: Direct Exact Price Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-1">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-400 mb-1">
                      Simbol Token (Ticker)
                    </label>
                    <input
                      type="text"
                      value={quickPriceSymbol}
                      onChange={e => setQuickPriceSymbol(e.target.value.toUpperCase())}
                      placeholder="e.g. BROCK / MYTOKEN"
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-bold font-mono text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-400 mb-1">
                      Harga USD Nominal ($)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={quickPriceUsd}
                      onChange={e => setQuickPriceUsd(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-400 mb-1">
                      24h Change (%)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={quickPriceChange}
                      onChange={e => setQuickPriceChange(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div className="flex items-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleApplyPriceOverride(quickPriceSymbol, quickPriceUsd, quickPriceChange)}
                      disabled={!quickPriceSymbol.trim()}
                      className="flex-1 py-2 px-3 bg-[#00f0ff] hover:bg-[#00d8e6] disabled:opacity-40 text-black font-extrabold text-xs rounded-xl transition-all shadow-md shadow-[#00f0ff]/20 flex items-center justify-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Set Nominal
                    </button>
                    {quickPriceSymbol && priceOverridesMap[quickPriceSymbol.toUpperCase()] && (
                      <button
                        type="button"
                        onClick={() => handleResetPriceOverride(quickPriceSymbol)}
                        className="py-2 px-2.5 bg-[#212c3d] hover:bg-rose-500/20 text-rose-400 text-xs font-bold rounded-xl transition-colors"
                        title="Reset ke pasar asli"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                {/* Active Overrides Chips */}
                {Object.keys(priceOverridesMap).length > 0 && (
                  <div className="pt-2 border-t border-[#212c3d]/60 space-y-1.5">
                    <div className="text-[10px] font-semibold text-slate-400 flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3 text-[#00f0ff]" />
                      Harga Kustom Aktif ({Object.keys(priceOverridesMap).length} token):
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(Object.entries(priceOverridesMap) as [string, any][]).map(([sym, val]) => (
                        <div
                          key={sym}
                          className="flex items-center gap-1.5 bg-[#0d121a] border border-[#00f0ff]/30 px-2.5 py-1 rounded-lg text-xs"
                        >
                          <span className="font-bold text-white font-mono">${sym}:</span>
                          <span className="text-[#00f0ff] font-mono font-bold">
                            ${typeof val?.priceUsd === 'number' ? val.priceUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 }) : '0.00'}
                          </span>
                          <span className={`text-[10px] font-mono ${(val?.change24h || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            ({(val?.change24h || 0) >= 0 ? '+' : ''}{val?.change24h || 0}%)
                          </span>
                          {val?.isLocked && (
                            <span className="text-[9px] px-1 py-0.2 bg-emerald-500/20 text-emerald-300 rounded font-bold">
                              🔒
                            </span>
                          )}
                          <button
                            onClick={() => handleResetPriceOverride(sym)}
                            className="ml-1 text-slate-400 hover:text-rose-400"
                            title="Hapus custom price"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Custom Tokens Registry List */}
              <div className="bg-[#121924] border border-[#212c3d] rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                      Daftar Token Kustom Tersimpan ({(customTokens || []).length})
                    </h4>
                    <p className="text-[10px] text-slate-400">
                      Token yang telah ditambahkan melalui panel admin dan tersimpan pada dompet.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        NativeBridge.hapticFeedback('medium');
                        await syncCustomTokensFromApi();
                        showToast?.(`Sinkronisasi sukses: ${panelCustomTokens.length} token kustom termuat.`, 'success');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#212c3d] hover:bg-[#2c3b52] text-xs font-bold text-[#00f0ff] flex items-center gap-1 transition-all"
                      title="Muat ulang daftar token dari server"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Refresh</span>
                    </button>
                    <div className="relative w-44">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                      <input
                        type="text"
                        value={tokenSearchFilter}
                        onChange={e => setTokenSearchFilter(e.target.value)}
                        placeholder="Cari token..."
                        className="w-full pl-8 pr-2.5 py-1 bg-[#0d121a] border border-[#212c3d] rounded-lg text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>
                  </div>
                </div>

                {(() => {
                  const displayTokens = panelCustomTokens.length > 0 ? panelCustomTokens : (customTokens || []);
                  const filteredTokens = displayTokens.filter(ct =>
                    !tokenSearchFilter ||
                    ct.symbol.toLowerCase().includes(tokenSearchFilter.toLowerCase()) ||
                    ct.name.toLowerCase().includes(tokenSearchFilter.toLowerCase()) ||
                    ct.address.toLowerCase().includes(tokenSearchFilter.toLowerCase())
                  );

                  if (displayTokens.length === 0) {
                    return (
                      <div className="p-8 text-center bg-[#0d121a] border border-dashed border-[#212c3d] rounded-xl space-y-2">
                        <Coins className="w-8 h-8 text-slate-600 mx-auto" />
                        <p className="text-xs font-semibold text-slate-400">Belum ada token kustom</p>
                        <p className="text-[11px] text-slate-500">
                          Gunakan form di atas untuk menambahkan token dari smart contract, mengatur harga ($0 atau custom), dan mengunggah logonya.
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                      {filteredTokens.map(ct => {
                        const sym = ct.symbol.toUpperCase();
                        const override = priceOverridesMap[sym];
                        const curPrice = override ? override.priceUsd : (ct.priceUsd ?? 0);
                        const curChange = override ? override.change24h : (ct.change24h ?? 0);
                        const isUnlisted = curPrice === 0;
                        const tokenBadge = getAssetVerificationBadgeBySymbol(sym);

                        return (
                          <div
                            key={`${ct.networkId}_${ct.address}`}
                            className="bg-[#0d121a] border border-[#212c3d] rounded-xl p-3 flex items-center justify-between gap-3 hover:border-[#00f0ff]/30 transition-all flex-wrap sm:flex-nowrap"
                          >
                            <div className="flex items-center gap-3">
                              <CryptoIcon symbol={ct.symbol} logoUrl={ct.logoUrl} size={38} />
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-bold text-white">{ct.name}</span>
                                  <span className="text-xs font-extrabold text-[#00f0ff] font-mono flex items-center gap-1">
                                    <span>${ct.symbol}</span>
                                    <AssetVerifiedBadge badge={tokenBadge} size="xs" />
                                  </span>
                                  <span className="text-[10px] px-1.5 py-0.5 bg-[#212c3d] text-slate-300 rounded">
                                    {ct.networkId}
                                  </span>
                                  {override ? (
                                    <span className="text-[9px] px-1.5 py-0.5 bg-[#00f0ff]/20 text-[#00f0ff] rounded border border-[#00f0ff]/30 font-bold">
                                      Custom Admin Price
                                    </span>
                                  ) : isUnlisted ? (
                                    <span className="text-[9px] px-1.5 py-0.5 bg-amber-500/20 text-amber-300 rounded border border-amber-500/30 font-bold">
                                      Belum Listing ($0.00)
                                    </span>
                                  ) : null}
                                </div>
                                <div className="text-[10px] text-slate-400 font-mono mt-0.5 flex items-center gap-2">
                                  <span>{formatAddress(ct.address)}</span>
                                  <span>•</span>
                                  <span>Decimals: {ct.decimals}</span>
                                  <span>•</span>
                                  <span className="text-white font-bold">
                                    Harga: ${curPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                              {/* Verification Badge Switcher: Off / Biru / Hijau / Emas */}
                              <div
                                className="flex items-center bg-[#080c13] border border-[#1f2c3f] rounded-lg p-0.5 gap-0.5"
                                title="Verifikasi Koin/Token untuk Trader"
                              >
                                {(
                                  [
                                    { id: 'none', label: 'Off', activeCls: 'bg-slate-700 text-white' },
                                    { id: 'blue', label: 'Biru', activeCls: 'bg-sky-500/25 border border-sky-400/50 text-sky-200' },
                                    { id: 'green', label: 'Hijau', activeCls: 'bg-emerald-500/25 border border-emerald-400/50 text-emerald-200' },
                                    { id: 'gold', label: 'Emas', activeCls: 'bg-amber-500/25 border border-amber-400/50 text-amber-200' }
                                  ] as { id: AssetVerificationBadge; label: string; activeCls: string }[]
                                ).map((opt) => (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={async () => {
                                      NativeBridge.hapticFeedback('light');
                                      const nextCfg = buildUpdatedFuturesPairMetadataConfig(sym, {
                                        verificationBadge: opt.id,
                                        ...(opt.id !== 'none' ? { isPopular: true } : {})
                                      });
                                      if (atomicController) {
                                        await atomicController.updateFuturesMarketConfigAtomic(nextCfg).catch(() => {});
                                      } else {
                                        await atomicUpdateFuturesMarketConfig(nextCfg).catch(() => {});
                                      }
                                      showToast({
                                        type: 'success',
                                        title: `Verifikasi $${ct.symbol}: ${opt.label === 'Off' ? 'Nonaktif' : `Centang ${opt.label}`}`
                                      });
                                    }}
                                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-1 transition-colors ${
                                      tokenBadge === opt.id ? opt.activeCls : 'text-slate-400 hover:text-white'
                                    }`}
                                  >
                                    {opt.id !== 'none' && <AssetVerifiedBadge badge={opt.id} size="xs" />}
                                    <span>{opt.label}</span>
                                  </button>
                                ))}
                              </div>

                              {/* Price Edit Button */}
                              <button
                                type="button"
                                onClick={() => {
                                  setPriceEditorModal({
                                    symbol: ct.symbol,
                                    name: ct.name,
                                    currentPrice: curPrice,
                                    change24h: curChange
                                  });
                                  setPriceEditorNewPrice(curPrice.toString());
                                  setPriceEditorNewChange(curChange.toString());
                                }}
                                className="px-2.5 py-1.5 bg-[#212c3d] hover:bg-[#00f0ff] hover:text-black text-slate-200 text-xs font-bold rounded-lg transition-all flex items-center gap-1"
                                title="Atur harga token ini"
                              >
                                <DollarSign className="w-3.5 h-3.5" />
                                <span>Atur Harga</span>
                              </button>

                              {/* Quick Zero button if not already 0 */}
                              {curPrice > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleQuickSetZeroPrice(ct.symbol)}
                                  className="px-2 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 text-xs font-semibold rounded-lg transition-colors"
                                  title="Jadikan harga $0.00 (Unlisted)"
                                >
                                  $0
                                </button>
                              )}

                              {/* Delete Token */}
                              <button
                                onClick={async () => {
                                  if (confirm(`Hapus token ${ct.symbol} (${ct.name}) dari wallet?`)) {
                                    deleteCustomToken(ct.address, ct.networkId, { skipServerSync: true });
                                    setPanelCustomTokens(prev => {
                                      const filtered = prev.filter(t => !(t.address.toLowerCase() === ct.address.toLowerCase() && t.networkId === ct.networkId));
                                      try {
                                        const serialized = JSON.stringify(filtered);
                                        localStorage.setItem('baserocky_custom_tokens_v2', serialized);
                                        localStorage.setItem('baserocky_custom_tokens', serialized);
                                      } catch {}
                                      return filtered;
                                    });
                                    try {
                                      if (atomicController) {
                                        await atomicController.deleteCustomTokenAtomic(ct.address, ct.networkId);
                                      } else {
                                        await atomicDeleteCustomToken(ct.address, ct.networkId);
                                      }
                                    } catch (err) {
                                      console.warn('[AdminPanel] Delete custom token server sync fallback:', err);
                                    }
                                  }
                                }}
                                className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg transition-colors"
                                title="Hapus token"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* TAB: SLOT ENGINE & ARCADE GAMEFI DEVELOPER CONTROL */}
          {activeTab === 'slot_engine' && (
            <div className="space-y-4">
              {/* Header Card */}
              <div className="bg-gradient-to-r from-[#181a24] via-[#211e2f] to-[#121927] border border-amber-500/30 p-4 rounded-3xl space-y-3 shadow-lg">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-300 flex items-center justify-center text-xl shadow-lg shadow-amber-500/20">
                      🎰
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <span>Slot Engine & Arcade Developer Control</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${slotConfig.enabled ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'}`}>
                          {slotConfig.enabled ? 'ONLINE & ACTIVE' : 'GAME DISABLED'}
                        </span>
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Pusat kendali universal untuk seluruh game slot di Games Hub (Le Rocky 6×5 Cluster & slot baru lainnya): atur Win/Loss global, target RTP 5%–110%, mode hybrid, dan burn rate.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveSlotConfig}
                    disabled={isSavingSlot}
                    className={`px-5 py-2.5 font-extrabold text-xs rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0 shadow-md ${
                      slotSavedSuccess
                        ? 'bg-gradient-to-r from-emerald-400 to-teal-400 text-black shadow-emerald-500/20'
                        : 'bg-gradient-to-r from-amber-400 via-amber-300 to-[#00f0ff] hover:brightness-110 text-black shadow-amber-400/20'
                    }`}
                  >
                    {isSavingSlot ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Menyimpan...</span>
                      </>
                    ) : slotSavedSuccess ? (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>Tersimpan & Live!</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>Simpan Pengaturan Slot</span>
                      </>
                    )}
                  </button>
                </div>

                {slotSavedSuccess && (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs rounded-2xl flex items-center gap-2 animate-fade-in">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Konfigurasi Slot Engine berhasil disiarkan ke server & tersinkronisasi ke seluruh aplikasi!</span>
                  </div>
                )}
              </div>

              {/* Master Game Mode Card */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 rounded-3xl space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-amber-400" />
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                      Master Switch & Mode Permainan
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSlotConfig(prev => ({ ...prev, enabled: !prev.enabled }))}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                      slotConfig.enabled
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${slotConfig.enabled ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
                    <span>{slotConfig.enabled ? 'Mesin Slot AKTIF' : 'Mesin Slot NONAKTIF'}</span>
                  </button>
                </div>

                {/* Mode Selector */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSlotConfig(prev => ({ ...prev, gameMode: 'hybrid' }))}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      slotConfig.gameMode === 'hybrid'
                        ? 'bg-gradient-to-br from-amber-500/20 to-cyan-500/10 border-amber-400 shadow-md shadow-amber-500/10'
                        : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-extrabold text-amber-300 flex items-center gap-1.5">
                        <span>⚡</span>
                        <span>Mode Hybrid (Rekomendasi)</span>
                      </span>
                      {slotConfig.gameMode === 'hybrid' && <Check className="w-4 h-4 text-amber-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Pengguna dapat memilih antara Putaran Gratis harian untuk retensi dan Taruhan Saldo On-chain ($BROCK, ETH, USDT) untuk GameFi.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSlotConfig(prev => ({ ...prev, gameMode: 'free_only' }))}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      slotConfig.gameMode === 'free_only'
                        ? 'bg-cyan-500/20 border-cyan-400 shadow-md shadow-cyan-500/10'
                        : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-extrabold text-cyan-300 flex items-center gap-1.5">
                        <span>🎁</span>
                        <span>Free Spin Only (Promo)</span>
                      </span>
                      {slotConfig.gameMode === 'free_only' && <Check className="w-4 h-4 text-cyan-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Hanya hadiah putaran gratis harian. Tanpa potongan saldo pengguna sama sekali (cocok untuk airdrop & kampanye promosi).
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSlotConfig(prev => ({ ...prev, gameMode: 'wager_only' }))}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      slotConfig.gameMode === 'wager_only'
                        ? 'bg-purple-500/20 border-purple-400 shadow-md shadow-purple-500/10'
                        : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-extrabold text-purple-300 flex items-center gap-1.5">
                        <span>💎</span>
                        <span>On-Chain Wager Only</span>
                      </span>
                      {slotConfig.gameMode === 'wager_only' && <Check className="w-4 h-4 text-purple-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Hanya taruhan saldo on-chain nyata. Mengharuskan saldo koin terpotong dan menghasilkan dev fee & token burn.
                    </p>
                  </button>
                </div>

                {/* Global Win / Loss Override for ALL Slot Games */}
                <div className="pt-2 border-t border-[#1e2736] space-y-2.5">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                      <span>🎯</span>
                      <span>Kontrol Hasil Global Semua Game Slot (Win / Loss)</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        slotConfig.controlMode === 'force_win'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                          : slotConfig.controlMode === 'force_lose'
                          ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                          : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                      }`}
                    >
                      {slotConfig.controlMode === 'force_win'
                        ? 'PAKSA MENANG AKTIF'
                        : slotConfig.controlMode === 'force_lose'
                        ? 'PAKSA KALAH AKTIF'
                        : 'AUTO TARGET RTP'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSlotConfig(prev => ({ ...prev, controlMode: 'auto_rtp' }))}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        (slotConfig.controlMode || 'auto_rtp') === 'auto_rtp'
                          ? 'bg-cyan-500/15 border-cyan-400 shadow-md shadow-cyan-500/10'
                          : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-extrabold text-cyan-300">⚖️ Auto Target RTP</span>
                        {(slotConfig.controlMode || 'auto_rtp') === 'auto_rtp' && <Check className="w-4 h-4 text-cyan-400" />}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Menyeimbangkan peluang menang & kalah seluruh slot otomatis sesuai target persentase RTP ({slotConfig.rtpPercent}%).
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSlotConfig(prev => ({ ...prev, controlMode: 'force_win' }))}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        slotConfig.controlMode === 'force_win'
                          ? 'bg-emerald-500/20 border-emerald-400 shadow-md shadow-emerald-500/10'
                          : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-extrabold text-emerald-300">🏆 Paksa User Menang</span>
                        {slotConfig.controlMode === 'force_win' && <Check className="w-4 h-4 text-emerald-400" />}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Menjamin cluster pemenang besar & peluang kail pelangi tinggi di Le Rocky dan seluruh game slot Hub.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSlotConfig(prev => ({ ...prev, controlMode: 'force_lose' }))}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        slotConfig.controlMode === 'force_lose'
                          ? 'bg-rose-500/20 border-rose-400 shadow-md shadow-rose-500/10'
                          : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-extrabold text-rose-300">📉 Paksa User Kalah</span>
                        {slotConfig.controlMode === 'force_lose' && <Check className="w-4 h-4 text-rose-400" />}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Menghindari cluster menang, scatter bonus, dan kail pelangi di seluruh putaran reguler slot Hub.
                      </p>
                    </button>
                  </div>
                </div>
              </div>

              {/* Connected Hub Slot Catalog & Per-Game Override */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 rounded-3xl space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-amber-400" />
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                      Katalog Game Slot Terhubung di Games Hub
                    </h4>
                  </div>
                  <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
                    {REGISTERED_SLOT_GAMES.length} Game Aktif • Otomatis Terhubung
                  </span>
                </div>

                <div className="space-y-2.5">
                  {REGISTERED_SLOT_GAMES.map(gameDef => {
                    const gOverride = slotConfig.gameOverrides?.[gameDef.id] || {};
                    const isGameEnabled = gOverride.enabled !== false;
                    const gControlMode = gOverride.controlMode || 'follow_global';
                    const gRtp = gOverride.rtpPercent ?? slotConfig.rtpPercent;

                    const updateGameOverride = (patch: Partial<{ enabled: boolean; controlMode: 'follow_global' | 'auto_rtp' | 'force_win' | 'force_lose'; rtpPercent: number }>) => {
                      setSlotConfig(prev => ({
                        ...prev,
                        gameOverrides: {
                          ...(prev.gameOverrides || {}),
                          [gameDef.id]: {
                            ...(prev.gameOverrides?.[gameDef.id] || {}),
                            ...patch
                          }
                        }
                      }));
                    };

                    return (
                      <div key={gameDef.id} className="p-3.5 rounded-2xl bg-[#17202d] border border-[#243247] space-y-2.5">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-extrabold text-white">{gameDef.title}</span>
                              <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 text-[10px] font-bold">
                                {gameDef.grid}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-mono font-bold">
                                {gameDef.defaultMaxWinMult.toLocaleString('id-ID')}×
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5">{gameDef.mechanic}</p>
                          </div>

                          <button
                            type="button"
                            onClick={() => updateGameOverride({ enabled: !isGameEnabled })}
                            className={`px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${
                              isGameEnabled
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                            }`}
                          >
                            {isGameEnabled ? 'Aktif di Hub' : 'Dijeda'}
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          {(
                            [
                              { id: 'follow_global', label: 'Ikuti Global' },
                              { id: 'auto_rtp', label: 'Auto RTP' },
                              { id: 'force_win', label: 'Paksa Menang' },
                              { id: 'force_lose', label: 'Paksa Kalah' }
                            ] as const
                          ).map(opt => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => updateGameOverride({ controlMode: opt.id })}
                              className={`px-2 py-1.5 rounded-xl text-[10px] font-bold border transition-all cursor-pointer ${
                                gControlMode === opt.id
                                  ? opt.id === 'force_win'
                                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                                    : opt.id === 'force_lose'
                                    ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                                    : 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                                  : 'bg-[#0e141d] border-[#222e40] text-slate-400 hover:text-white'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>

                        {gControlMode !== 'follow_global' && (
                          <div className="flex items-center gap-3 pt-1">
                            <span className="text-[11px] text-slate-300 font-semibold whitespace-nowrap">
                              RTP Khusus {gameDef.title}:
                            </span>
                            <input
                              type="range"
                              min="5"
                              max="110"
                              step="1"
                              value={gRtp}
                              onChange={e => updateGameOverride({ rtpPercent: parseFloat(e.target.value) || 96.5 })}
                              className="flex-1 accent-cyan-400 cursor-pointer"
                            />
                            <span className="text-xs font-mono font-bold text-cyan-300 w-12 text-right">
                              {gRtp}%
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                <p className="text-[10px] text-slate-400">
                  💡 Semua game slot baru yang ditambahkan ke Games Hub otomatis mewarisi pengaturan Win/Loss, RTP, batas taruhan, dan seed dari Slot Engine ini.
                </p>
              </div>

              {/* Economic & Payout Parameters */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 rounded-3xl space-y-4">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-[#00f0ff]" />
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                    Parameter Algoritma & Payout Odds (RTP 5% – 110%)
                  </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {/* RTP Rate */}
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-300">Target RTP Global</span>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="5"
                          max="110"
                          step="0.5"
                          value={slotConfig.rtpPercent}
                          onChange={e => {
                            const val = parseFloat(e.target.value);
                            setSlotConfig(prev => ({
                              ...prev,
                              rtpPercent: Number.isFinite(val) ? Math.min(110, Math.max(5, val)) : 96.5
                            }));
                          }}
                          className="w-16 bg-[#0e141d] border border-emerald-500/40 rounded-lg px-2 py-0.5 text-xs font-mono font-bold text-emerald-400 text-right focus:outline-none"
                        />
                        <span className="text-xs font-bold text-emerald-400">%</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      min="5"
                      max="110"
                      step="1"
                      value={slotConfig.rtpPercent}
                      onChange={e => setSlotConfig(prev => ({ ...prev, rtpPercent: parseFloat(e.target.value) || 96.5 }))}
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                    <div className="flex flex-wrap gap-1">
                      {[
                        { label: '15% Sedot', val: 15 },
                        { label: '50% Ketat', val: 50 },
                        { label: '85% Normal', val: 85 },
                        { label: '96.5% Standar', val: 96.5 },
                        { label: '105% Promo', val: 105 }
                      ].map(p => (
                        <button
                          key={p.val}
                          type="button"
                          onClick={() => setSlotConfig(prev => ({ ...prev, rtpPercent: p.val }))}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                            Math.abs(slotConfig.rtpPercent - p.val) < 0.2
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                              : 'bg-[#0e141d] border-[#253247] text-slate-400 hover:text-white'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                    <p className="text-[10px] text-slate-400">
                      Atur pengembalian statistik 5%–110% untuk semua pemain slot (rendah = house profit tinggi, tinggi = pemain sering menang).
                    </p>
                  </div>

                  {/* Maxwin Multiplier Cap */}
                  <div className="p-3.5 bg-[#17202d] border border-amber-500/40 rounded-2xl space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-300">Maxwin Multiplier Cap</span>
                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 font-mono">
                        {(slotConfig.maxwinMultiplier || 15000).toLocaleString('id-ID')}x
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="100"
                        max="50000"
                        step="500"
                        value={slotConfig.maxwinMultiplier || 15000}
                        onChange={e => setSlotConfig(prev => ({ ...prev, maxwinMultiplier: parseInt(e.target.value) || 15000 }))}
                        className="w-full bg-[#0e141d] border border-amber-500/50 rounded-xl px-3 py-1.5 text-xs font-mono font-black text-amber-300 focus:outline-none focus:border-amber-400"
                      />
                      <span className="text-xs font-bold text-slate-400">x</span>
                    </div>
                    <p className="text-[10px] text-slate-400">
                      Batas maksimal kemenangan per ronde putaran / bonus (standar Le Rocky Hub: 15.000x).
                    </p>
                  </div>

                  {/* Daily Free Spins */}
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl space-y-1.5">
                    <span className="text-xs font-semibold text-slate-300">Batas Free Spin Harian</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        max="20"
                        value={slotConfig.dailyFreeSpinsLimit}
                        onChange={e => setSlotConfig(prev => ({ ...prev, dailyFreeSpinsLimit: parseInt(e.target.value) || 3 }))}
                        className="w-full bg-[#0e141d] border border-[#2a374a] rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                      <span className="text-xs font-bold text-slate-400">Putaran/Hari</span>
                    </div>
                    <p className="text-[10px] text-slate-400">
                      Batas klaim putaran gratis per alamat dompet per hari kalender.
                    </p>
                  </div>

                  {/* Free Spin BROCK Reward */}
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl space-y-1.5">
                    <span className="text-xs font-semibold text-slate-300">Hadiah Menang Free Spin ($BROCK)</span>
                    <input
                      type="number"
                      min="1"
                      value={slotConfig.freeSpinRewardBrock}
                      onChange={e => setSlotConfig(prev => ({ ...prev, freeSpinRewardBrock: parseFloat(e.target.value) || 100 }))}
                      className="w-full bg-[#0e141d] border border-[#2a374a] rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-[#00f0ff] focus:outline-none focus:border-[#00f0ff]"
                    />
                    <p className="text-[10px] text-slate-400">
                      Jumlah token $BROCK yang dikreditkan saat pemain menang pada Free Spin.
                    </p>
                  </div>

                  {/* Dev Protocol Fee */}
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl space-y-1.5">
                    <span className="text-xs font-semibold text-slate-300">Developer Fee Kas (%)</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="10"
                        value={slotConfig.devFeePercent}
                        onChange={e => setSlotConfig(prev => ({ ...prev, devFeePercent: parseFloat(e.target.value) || 1.0 }))}
                        className="w-full bg-[#0e141d] border border-[#2a374a] rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-emerald-400 focus:outline-none focus:border-emerald-400"
                      />
                      <span className="text-xs font-bold text-slate-400">%</span>
                    </div>
                    <p className="text-[10px] text-slate-400">
                      Persentase dari setiap taruhan on-chain yang masuk ke kas protokol developer.
                    </p>
                  </div>

                  {/* Token Burn Rate */}
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl space-y-1.5">
                    <span className="text-xs font-semibold text-slate-300">🔥 Token Burn Rate (%)</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="10"
                        value={slotConfig.burnPercent}
                        onChange={e => setSlotConfig(prev => ({ ...prev, burnPercent: parseFloat(e.target.value) || 2.0 }))}
                        className="w-full bg-[#0e141d] border border-[#2a374a] rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-rose-400 focus:outline-none focus:border-rose-400"
                      />
                      <span className="text-xs font-bold text-slate-400">%</span>
                    </div>
                    <p className="text-[10px] text-slate-400">
                      Token dibakar permanen (Dead Address) untuk menjaga deflasi ekonomi token $BROCK.
                    </p>
                  </div>
                </div>
              </div>

              {/* Supported Wager Tokens & Betting Limits */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 rounded-3xl space-y-3">
                <div className="flex items-center gap-2">
                  <Coins className="w-4 h-4 text-amber-400" />
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                    Token Taruhan & Batas Bet On-Chain
                  </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(['BROCK', 'ETH', 'USDT'] as const).map(tok => {
                    const minVal = tok === 'BROCK' ? slotConfig.minBetBrock : tok === 'ETH' ? slotConfig.minBetEth : slotConfig.minBetUsdt;
                    const maxVal = tok === 'BROCK' ? slotConfig.maxBetBrock : tok === 'ETH' ? slotConfig.maxBetEth : slotConfig.maxBetUsdt;
                    const isSupported = slotConfig.supportedTokens.includes(tok);

                    return (
                      <div key={tok} className={`p-3.5 rounded-2xl border transition-all ${isSupported ? 'bg-[#17202d] border-[#253347]' : 'bg-[#10151d] border-[#18212e] opacity-60'}`}>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <CryptoIcon symbol={tok} size={24} />
                            <span className="text-xs font-extrabold text-white">${tok}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const next = isSupported
                                ? slotConfig.supportedTokens.filter(t => t !== tok)
                                : [...slotConfig.supportedTokens, tok];
                              if (next.length > 0) {
                                setSlotConfig(prev => ({ ...prev, supportedTokens: next }));
                              } else {
                                showToast({ type: 'error', title: 'Minimal 1 Token', message: 'Setidaknya 1 token harus aktif untuk taruhan onchain.' });
                              }
                            }}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${isSupported ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-slate-800 text-slate-400'}`}
                          >
                            {isSupported ? 'Aktif' : 'Nonaktif'}
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div>
                            <span className="text-slate-400 text-[10px] block">Min Bet</span>
                            <input
                              type="number"
                              step="any"
                              value={minVal}
                              onChange={e => {
                                const v = parseFloat(e.target.value) || 0;
                                setSlotConfig(prev => {
                                  if (tok === 'BROCK') return { ...prev, minBetBrock: v };
                                  if (tok === 'ETH') return { ...prev, minBetEth: v };
                                  return { ...prev, minBetUsdt: v };
                                });
                              }}
                              className="w-full bg-[#0d121a] border border-[#212c3d] rounded-lg px-2 py-1 font-mono text-white text-xs"
                            />
                          </div>
                          <div>
                            <span className="text-slate-400 text-[10px] block">Max Bet</span>
                            <input
                              type="number"
                              step="any"
                              value={maxVal}
                              onChange={e => {
                                const v = parseFloat(e.target.value) || 0;
                                setSlotConfig(prev => {
                                  if (tok === 'BROCK') return { ...prev, maxBetBrock: v };
                                  if (tok === 'ETH') return { ...prev, maxBetEth: v };
                                  return { ...prev, maxBetUsdt: v };
                                });
                              }}
                              className="w-full bg-[#0d121a] border border-[#212c3d] rounded-lg px-2 py-1 font-mono text-white text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Provably Fair Cryptographic Seed Controls */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 rounded-3xl space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                      Transparansi Kriptografi Provably Fair
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={handleRotateServerSeed}
                    className="px-3 py-1.5 bg-[#1e293b] hover:bg-amber-500 hover:text-black text-amber-300 font-bold text-xs rounded-xl border border-amber-500/30 transition-all flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Rotasi Server Seed Baru</span>
                  </button>
                </div>

                <div className="p-3.5 bg-[#0e141e] border border-[#1e2a3b] rounded-2xl space-y-2 text-xs font-mono">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-sans font-bold">Server Seed Aktif (Hash Secret):</span>
                    <div className="flex items-center justify-between bg-[#141d2a] p-2 rounded-xl border border-[#233145] mt-1 break-all">
                      <span className="text-slate-300">{slotConfig.serverSeed}</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(slotConfig.serverSeed);
                          setCopiedText('server-seed');
                          setTimeout(() => setCopiedText(null), 2000);
                        }}
                        className="ml-2 text-slate-400 hover:text-[#00f0ff] shrink-0"
                      >
                        {copiedText === 'server-seed' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-sans font-bold">SHA-256 Seed Hash (Verifikasi Publik):</span>
                    <div className="flex items-center justify-between bg-[#141d2a] p-2 rounded-xl border border-[#233145] mt-1 break-all text-emerald-400 text-[11px]">
                      <span>{slotConfig.serverSeedHash}</span>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-400 font-sans leading-relaxed pt-1">
                    🛡️ Setiap putaran dihitung dari perpaduan deterministik <span className="text-white font-mono">SHA-256(ServerSeed + ClientSeed + Nonce)</span>. Pengguna dapat memverifikasi bahwa hasil slot tidak dimanipulasi secara real-time.
                  </p>
                </div>
              </div>

              {/* Real-time Arcade Analytics Card */}
              <div className="bg-gradient-to-br from-[#101825] to-[#161324] border border-[#223048] p-4 rounded-3xl space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-cyan-400" />
                    <span>Statistik Agregat Slot Engine</span>
                  </h4>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 font-bold">
                    Live All-Slots Engine
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Putaran</span>
                    <span className="text-base font-extrabold text-white font-mono mt-0.5 block">
                      {(slotConfig.totalSpinsAllTime || 0).toLocaleString()}
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Menang / Kalah</span>
                    <span className="text-sm font-extrabold font-mono mt-0.5 block">
                      <span className="text-emerald-400">{(slotConfig.totalWins || 0).toLocaleString()}</span>
                      <span className="text-slate-500"> / </span>
                      <span className="text-rose-400">{(slotConfig.totalLosses || 0).toLocaleString()}</span>
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Volume Taruhan</span>
                    <span className="text-base font-extrabold text-emerald-400 font-mono mt-0.5 block">
                      ${(slotConfig.totalVolumeUsdAllTime || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Payout Hadiah</span>
                    <span className="text-base font-extrabold text-[#00f0ff] font-mono mt-0.5 block">
                      ${(slotConfig.totalPayoutUsdAllTime || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center col-span-2 sm:col-span-1">
                    <span className="text-[10px] text-slate-400 block font-medium">🔥 $BROCK Dibakar</span>
                    <span className="text-base font-extrabold text-rose-400 font-mono mt-0.5 block">
                      {(slotConfig.totalBurnedBrockAllTime || 0).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Live Player Monitor & Per-User RTP Control */}
              <AdminUserRtpPanel gameFocus="slot_machine" />
            </div>
          )}

          {/* TAB: PULSE INDEX UP/DOWN RTP & WIN/LOSS CONTROLLER */}
          {activeTab === 'pulse_index' && (
            <div className="space-y-4">
              {/* Header Card */}
              <div className="bg-gradient-to-r from-[#0c1d22] via-[#10262c] to-[#0a161b] border border-emerald-500/35 p-4 rounded-3xl space-y-3 shadow-lg">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                      <Activity className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                        <span>Pulse Index (Up & Down) RTP Control</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            pulseConfig.enabled
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                          }`}
                        >
                          {pulseConfig.enabled ? 'ARENA AKTIF' : 'ARENA DIJEDA'}
                        </span>
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Kendalikan persentase RTP, mode menang/kalah pemain, volatilitas pergerakan harga, house fee, dan batas leverage.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSavePulseConfig}
                    disabled={isSavingPulse}
                    className={`px-5 py-2.5 font-extrabold text-xs rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0 shadow-md ${
                      pulseSavedSuccess
                        ? 'bg-gradient-to-r from-emerald-400 to-teal-400 text-black shadow-emerald-500/20'
                        : 'bg-gradient-to-r from-[#00c46c] via-teal-400 to-[#5ce1e6] hover:brightness-110 text-black shadow-emerald-400/20'
                    }`}
                  >
                    {isSavingPulse ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Menyimpan...</span>
                      </>
                    ) : pulseSavedSuccess ? (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>Tersimpan & Live!</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>Simpan Pengaturan Pulse Index</span>
                      </>
                    )}
                  </button>
                </div>

                {pulseSavedSuccess && (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs rounded-2xl flex items-center gap-2 animate-fade-in">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Konfigurasi RTP & logika Up/Down berhasil disiarkan ke seluruh perangkat pemain!</span>
                  </div>
                )}
              </div>

              {/* Master Switch & Mode Kontrol Menang/Kalah */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 rounded-3xl space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-[#5ce1e6]" />
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                      Sakelar Utama & Kontrol Hasil (Win / Loss)
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPulseConfig(prev => ({ ...prev, enabled: !prev.enabled }))}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                      pulseConfig.enabled
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${pulseConfig.enabled ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
                    <span>{pulseConfig.enabled ? 'Permainan AKTIF' : 'Permainan NONAKTIF'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPulseConfig(prev => ({ ...prev, controlMode: 'auto_rtp' }))}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      pulseConfig.controlMode === 'auto_rtp'
                        ? 'bg-gradient-to-br from-cyan-500/20 to-emerald-500/10 border-[#5ce1e6] shadow-md shadow-cyan-500/10'
                        : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-extrabold text-[#5ce1e6]">⚖️ Auto Target RTP</span>
                      {pulseConfig.controlMode === 'auto_rtp' && <Check className="w-4 h-4 text-[#5ce1e6]" />}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Grafik menyeimbangkan peluang menang/kalah secara otomatis mendekati target RTP ({pulseConfig.rtpPercent}%) berdasarkan statistik putaran.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPulseConfig(prev => ({ ...prev, controlMode: 'force_win' }))}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      pulseConfig.controlMode === 'force_win'
                        ? 'bg-gradient-to-br from-emerald-500/25 to-teal-500/10 border-emerald-400 shadow-md shadow-emerald-500/10'
                        : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-extrabold text-emerald-300">📈 Paksa User Menang</span>
                      {pulseConfig.controlMode === 'force_win' && <Check className="w-4 h-4 text-emerald-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Mengarahkan pergerakan kurva agar mendukung arah taruhan user (Up/Down) dan mencegah Bust saat sesi promosi.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPulseConfig(prev => ({ ...prev, controlMode: 'force_lose' }))}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      pulseConfig.controlMode === 'force_lose'
                        ? 'bg-gradient-to-br from-rose-500/25 to-amber-500/10 border-rose-400 shadow-md shadow-rose-500/10'
                        : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-extrabold text-rose-300">📉 Paksa User Kalah</span>
                      {pulseConfig.controlMode === 'force_lose' && <Check className="w-4 h-4 text-rose-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Menekan harga bergerak melawan arah taruhan pemain menuju area minus / Bust untuk kontrol house edge maksimal.
                    </p>
                  </button>
                </div>
              </div>

              {/* RTP Slider & Mathematical Parameters */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 rounded-3xl space-y-4">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-[#00f0ff]" />
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                    Pengaturan Persentase RTP & Parameter Matematika
                  </h4>
                </div>

                {/* Primary RTP Control Box */}
                <div className="p-4 bg-[#17202d] border border-[#243448] rounded-2xl space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <span className="text-xs font-bold text-white block">Target RTP (Return to Player)</span>
                      <span className="text-[11px] text-slate-400">
                        Semakin rendah RTP (&lt; 80%), semakin dominan kekalahan pemain. Di atas 100% pemain lebih sering profit.
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={10}
                        max={110}
                        step={1}
                        value={pulseConfig.rtpPercent}
                        onChange={e =>
                          setPulseConfig(prev =>
                            normalizePulseIndexConfig({ ...prev, rtpPercent: parseFloat(e.target.value) || 94 })
                          )
                        }
                        className="w-16 bg-[#0e141d] border border-[#2a3b52] rounded-xl px-2 py-1 text-right text-sm font-mono font-extrabold text-emerald-400 focus:outline-none focus:border-emerald-400"
                      />
                      <span className="text-xs font-bold text-slate-300">%</span>
                    </div>
                  </div>

                  <input
                    type="range"
                    min={10}
                    max={110}
                    step={1}
                    value={pulseConfig.rtpPercent}
                    onChange={e =>
                      setPulseConfig(prev => ({ ...prev, rtpPercent: parseFloat(e.target.value) || 94 }))
                    }
                    className="w-full accent-emerald-400 cursor-pointer"
                  />

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[
                      { label: '25% Sedot Kuat', val: 25, cls: 'text-rose-300 border-rose-500/40 bg-rose-500/10' },
                      { label: '65% Ketat', val: 65, cls: 'text-amber-300 border-amber-500/40 bg-amber-500/10' },
                      { label: '94% Standar', val: 94, cls: 'text-[#5ce1e6] border-cyan-500/40 bg-cyan-500/10' },
                      { label: '105% Promo Menang', val: 105, cls: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10' }
                    ].map(preset => (
                      <button
                        key={preset.val}
                        type="button"
                        onClick={() =>
                          setPulseConfig(prev => ({ ...prev, rtpPercent: preset.val, controlMode: 'auto_rtp' }))
                        }
                        className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold transition-all cursor-pointer hover:brightness-125 ${preset.cls}`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Secondary Risk & Math Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl space-y-1.5">
                    <span className="text-xs font-semibold text-slate-300 block">Volatilitas Pergerakan</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(['low', 'normal', 'high'] as const).map(v => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setPulseConfig(prev => ({ ...prev, volatilityLevel: v }))}
                          className={`py-1.5 rounded-lg text-[11px] font-bold capitalize cursor-pointer border ${
                            pulseConfig.volatilityLevel === v
                              ? 'bg-[#5ce1e6]/20 border-[#5ce1e6] text-[#5ce1e6]'
                              : 'bg-[#0e141d] border-[#253347] text-slate-400 hover:text-white'
                          }`}
                        >
                          {v === 'low' ? 'Pelan' : v === 'normal' ? 'Normal' : 'Agresif'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl space-y-1.5">
                    <span className="text-xs font-semibold text-slate-300 block">House Fee (% Profit)</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={15}
                        step={0.5}
                        value={pulseConfig.houseFeePercent}
                        onChange={e =>
                          setPulseConfig(prev =>
                            normalizePulseIndexConfig({ ...prev, houseFeePercent: parseFloat(e.target.value) || 0 })
                          )
                        }
                        className="w-full bg-[#0e141d] border border-[#2a374a] rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-amber-300 focus:outline-none focus:border-amber-400"
                      />
                      <span className="text-xs font-bold text-slate-400">%</span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl space-y-1.5">
                    <span className="text-xs font-semibold text-slate-300 block">Maksimum Leverage</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={50}
                        max={500}
                        step={50}
                        value={pulseConfig.maxLeverage}
                        onChange={e =>
                          setPulseConfig(prev =>
                            normalizePulseIndexConfig({ ...prev, maxLeverage: parseInt(e.target.value, 10) || 500 })
                          )
                        }
                        className="w-full bg-[#0e141d] border border-[#2a374a] rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                      <span className="text-xs font-bold text-slate-400">×</span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl space-y-1.5">
                    <span className="text-xs font-semibold text-slate-300 block">Max Payout Cap</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={2}
                        max={50}
                        step={1}
                        value={pulseConfig.maxPayoutMultiplier}
                        onChange={e =>
                          setPulseConfig(prev =>
                            normalizePulseIndexConfig({ ...prev, maxPayoutMultiplier: parseFloat(e.target.value) || 10 })
                          )
                        }
                        className="w-full bg-[#0e141d] border border-[#2a374a] rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-emerald-400 focus:outline-none focus:border-emerald-400"
                      />
                      <span className="text-xs font-bold text-slate-400">×</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Analytics & Reset */}
              <div className="bg-gradient-to-br from-[#101825] to-[#0c1a1f] border border-[#223048] p-4 rounded-3xl space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-emerald-400" />
                    <span>Statistik Putaran Pulse Index (Live)</span>
                  </h4>
                  <button
                    type="button"
                    onClick={handleResetPulseStats}
                    className="px-3 py-1.5 rounded-xl bg-[#1a2535] hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border border-[#2b3b52] text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    Reset Statistik
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Ronde</span>
                    <span className="text-sm font-extrabold text-white font-mono mt-0.5 block">
                      {pulseConfig.totalRounds.toLocaleString()}
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Menang / Kalah</span>
                    <span className="text-sm font-extrabold font-mono mt-0.5 block">
                      <span className="text-emerald-400">{pulseConfig.totalWins}</span>
                      <span className="text-slate-500 mx-1">/</span>
                      <span className="text-rose-400">{pulseConfig.totalLosses}</span>
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Taruhan</span>
                    <span className="text-sm font-extrabold text-[#5ce1e6] font-mono mt-0.5 block">
                      Rp {Math.round(pulseConfig.totalVolumeIdr).toLocaleString('id-ID')}
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Payout</span>
                    <span className="text-sm font-extrabold text-amber-300 font-mono mt-0.5 block">
                      Rp {Math.round(pulseConfig.totalPayoutIdr).toLocaleString('id-ID')}
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center col-span-2 sm:col-span-1">
                    <span className="text-[10px] text-slate-400 block font-medium">Actual RTP</span>
                    <span className="text-sm font-extrabold text-emerald-400 font-mono mt-0.5 block">
                      {pulseIndexService.getActualRtpPercent(pulseConfig).toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Live Player Monitor & Per-User RTP Control */}
              <AdminUserRtpPanel gameFocus="pulse_index" />
            </div>
          )}

          {/* TAB: LIMBO 1,000,000X RTP & WIN/LOSS CONTROL */}
          {activeTab === 'limbo_game' && (
            <div className="space-y-4">
              {/* Header Card */}
              <div className="bg-gradient-to-r from-[#0b1824] via-[#102438] to-[#0a141f] border border-[#38bdf8]/35 p-4 rounded-3xl space-y-3 shadow-lg">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-[#1475e1]/20 border border-[#38bdf8]/40 text-[#38bdf8] flex items-center justify-center shadow-lg shadow-[#1475e1]/20">
                      <Zap className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                        <span>Limbo 1.000.000× RTP Control</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            limboConfig.enabled
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                          }`}
                        >
                          {limboConfig.enabled ? 'LIMBO AKTIF' : 'LIMBO DIJEDA'}
                        </span>
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Atur Target RTP (5%–110%), mode menang/kalah, batas maksimal pengganda hingga 1.000.000×, dan House Fee.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveLimboConfig}
                    disabled={isSavingLimbo}
                    className={`px-5 py-2.5 font-extrabold text-xs rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0 shadow-md ${
                      limboSavedSuccess
                        ? 'bg-gradient-to-r from-emerald-400 to-teal-400 text-black shadow-emerald-500/20'
                        : 'bg-gradient-to-r from-[#38bdf8] via-[#1475e1] to-[#6366f1] hover:brightness-110 text-white shadow-[#1475e1]/25'
                    }`}
                  >
                    {isSavingLimbo ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Menyimpan...</span>
                      </>
                    ) : limboSavedSuccess ? (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>Tersimpan & Live!</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>Simpan Pengaturan Limbo</span>
                      </>
                    )}
                  </button>
                </div>

                {limboSavedSuccess && (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs rounded-2xl flex items-center gap-2 animate-fade-in">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Konfigurasi RTP & Multiplier Limbo berhasil disiarkan ke seluruh pemain!</span>
                  </div>
                )}
              </div>

              {/* Master Switch & Mode Kontrol Menang/Kalah */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 rounded-3xl space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-[#38bdf8]" />
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                      Sakelar Utama & Kontrol Hasil (Win / Loss)
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLimboConfig(prev => ({ ...prev, enabled: !prev.enabled }))}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                      limboConfig.enabled
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${limboConfig.enabled ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
                    <span>{limboConfig.enabled ? 'Permainan AKTIF' : 'Permainan NONAKTIF'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setLimboConfig(prev => ({ ...prev, controlMode: 'auto_rtp' }))}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      limboConfig.controlMode === 'auto_rtp'
                        ? 'bg-gradient-to-br from-cyan-500/20 to-blue-500/10 border-[#38bdf8] shadow-md shadow-cyan-500/10'
                        : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-extrabold text-[#38bdf8]">⚖️ Auto Target RTP</span>
                      {limboConfig.controlMode === 'auto_rtp' && <Check className="w-4 h-4 text-[#38bdf8]" />}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Peluang menang dikalibrasi otomatis mengikuti Target RTP ({limboConfig.rtpPercent}%) untuk setiap target pengganda pemain.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setLimboConfig(prev => ({ ...prev, controlMode: 'force_win' }))}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      limboConfig.controlMode === 'force_win'
                        ? 'bg-gradient-to-br from-emerald-500/25 to-teal-500/10 border-emerald-400 shadow-md shadow-emerald-500/10'
                        : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-extrabold text-emerald-300">🚀 Paksa User Menang</span>
                      {limboConfig.controlMode === 'force_win' && <Check className="w-4 h-4 text-emerald-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Hasil roll selalu mencapai atau melewati Target Pengganda yang dipasang pemain.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setLimboConfig(prev => ({ ...prev, controlMode: 'force_lose' }))}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      limboConfig.controlMode === 'force_lose'
                        ? 'bg-gradient-to-br from-rose-500/25 to-amber-500/10 border-rose-400 shadow-md shadow-rose-500/10'
                        : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-extrabold text-rose-300">📉 Paksa User Kalah</span>
                      {limboConfig.controlMode === 'force_lose' && <Check className="w-4 h-4 text-rose-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Hasil roll dijaga berada di bawah Target Pengganda pemain untuk kontrol house edge maksimal.
                    </p>
                  </button>
                </div>
              </div>

              {/* RTP Slider & Mathematical Parameters */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 rounded-3xl space-y-4">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-[#38bdf8]" />
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                    Pengaturan Persentase RTP & Batas Pengganda
                  </h4>
                </div>

                {/* Primary RTP Control Box */}
                <div className="p-4 bg-[#17202d] border border-[#243448] rounded-2xl space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <span className="text-xs font-bold text-white block">Target RTP Limbo (Return to Player)</span>
                      <span className="text-[11px] text-slate-400">
                        Standar Stake = 99% (2.00× = 49,50% peluang menang). Turunkan untuk meningkatkan keuntungan bandar.
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={5}
                        max={110}
                        step={0.5}
                        value={limboConfig.rtpPercent}
                        onChange={e =>
                          setLimboConfig(prev =>
                            normalizeLimboConfig({ ...prev, rtpPercent: parseFloat(e.target.value) || 99 })
                          )
                        }
                        className="w-16 bg-[#0e141d] border border-[#2a3b52] rounded-xl px-2 py-1 text-right text-sm font-mono font-extrabold text-[#38bdf8] focus:outline-none focus:border-[#38bdf8]"
                      />
                      <span className="text-xs font-bold text-slate-300">%</span>
                    </div>
                  </div>

                  <input
                    type="range"
                    min={5}
                    max={110}
                    step={0.5}
                    value={limboConfig.rtpPercent}
                    onChange={e =>
                      setLimboConfig(prev =>
                        normalizeLimboConfig({ ...prev, rtpPercent: parseFloat(e.target.value) || 99 })
                      )
                    }
                    className="w-full accent-[#38bdf8] cursor-pointer"
                  />

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[
                      { label: '25% Sedot Kuat', val: 25, cls: 'text-rose-300 border-rose-500/40 bg-rose-500/10' },
                      { label: '65% Ketat', val: 65, cls: 'text-amber-300 border-amber-500/40 bg-amber-500/10' },
                      { label: '94% House 6%', val: 94, cls: 'text-[#5ce1e6] border-cyan-500/40 bg-cyan-500/10' },
                      { label: '99% Stake Standar', val: 99, cls: 'text-sky-300 border-sky-500/40 bg-sky-500/10' },
                      { label: '105% Promo Menang', val: 105, cls: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10' }
                    ].map(preset => (
                      <button
                        key={preset.val}
                        type="button"
                        onClick={() =>
                          setLimboConfig(prev => ({ ...prev, rtpPercent: preset.val, controlMode: 'auto_rtp' }))
                        }
                        className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold transition-all cursor-pointer hover:brightness-125 ${preset.cls}`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Secondary Controls: Max Multiplier & House Fee */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl space-y-1.5">
                    <span className="text-xs font-semibold text-slate-300 block">Maksimum Pengganda (hingga 1.000.000×)</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={100}
                        max={1000000}
                        step={1000}
                        value={limboConfig.maxMultiplier}
                        onChange={e =>
                          setLimboConfig(prev =>
                            normalizeLimboConfig({ ...prev, maxMultiplier: parseInt(e.target.value, 10) || 1000000 })
                          )
                        }
                        className="w-full bg-[#0e141d] border border-[#2a374a] rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-[#38bdf8] focus:outline-none focus:border-[#38bdf8]"
                      />
                      <span className="text-xs font-bold text-slate-400">×</span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl space-y-1.5">
                    <span className="text-xs font-semibold text-slate-300 block">House Fee (% Profit)</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={15}
                        step={0.5}
                        value={limboConfig.houseFeePercent}
                        onChange={e =>
                          setLimboConfig(prev =>
                            normalizeLimboConfig({ ...prev, houseFeePercent: parseFloat(e.target.value) || 0 })
                          )
                        }
                        className="w-full bg-[#0e141d] border border-[#2a374a] rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-amber-300 focus:outline-none focus:border-amber-400"
                      />
                      <span className="text-xs font-bold text-slate-400">%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Limbo Analytics & Reset */}
              <div className="bg-gradient-to-br from-[#101825] to-[#0c1a1f] border border-[#223048] p-4 rounded-3xl space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                    <Zap className="w-4 h-4 text-[#38bdf8]" />
                    <span>Statistik Putaran Limbo (Live)</span>
                  </h4>
                  <button
                    type="button"
                    onClick={handleResetLimboStats}
                    className="px-3 py-1.5 rounded-xl bg-[#1a2535] hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border border-[#2b3b52] text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    Reset Statistik
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Ronde</span>
                    <span className="text-sm font-extrabold text-white font-mono mt-0.5 block">
                      {limboConfig.totalRounds.toLocaleString()}
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Menang / Kalah</span>
                    <span className="text-sm font-extrabold font-mono mt-0.5 block">
                      <span className="text-emerald-400">{limboConfig.totalWins}</span>
                      <span className="text-slate-500 mx-1">/</span>
                      <span className="text-rose-400">{limboConfig.totalLosses}</span>
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Taruhan</span>
                    <span className="text-sm font-extrabold text-[#5ce1e6] font-mono mt-0.5 block">
                      Rp {Math.round(limboConfig.totalVolumeIdr).toLocaleString('id-ID')}
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Payout</span>
                    <span className="text-sm font-extrabold text-amber-300 font-mono mt-0.5 block">
                      Rp {Math.round(limboConfig.totalPayoutIdr).toLocaleString('id-ID')}
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center col-span-2 sm:col-span-1">
                    <span className="text-[10px] text-slate-400 block font-medium">Actual RTP</span>
                    <span className="text-sm font-extrabold text-[#38bdf8] font-mono mt-0.5 block">
                      {limboService.getActualRtpPercent(limboConfig).toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Live Player Monitor & Per-User RTP Control */}
              <AdminUserRtpPanel gameFocus="limbo" />
            </div>
          )}

          {/* TAB: PLINKO 1,000X RTP & WIN/LOSS CONTROL */}
          {activeTab === 'plinko_game' && (
            <div className="space-y-4">
              {/* Header Card */}
              <div className="bg-gradient-to-r from-[#1f160c] via-[#281b0e] to-[#1a120a] border border-amber-400/35 p-4 rounded-3xl space-y-3 shadow-lg">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shadow-lg shadow-amber-500/20">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                        <span>Plinko 1.000× RTP Control</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            plinkoConfig.enabled
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                          }`}
                        >
                          {plinkoConfig.enabled ? 'PLINKO AKTIF' : 'PLINKO DIJEDA'}
                        </span>
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Atur Target RTP (5%–110%), mode menang/kalah, batas maksimal pengganda hingga 1.000×, dan House Fee.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSavePlinkoConfig}
                    disabled={isSavingPlinko}
                    className={`px-5 py-2.5 font-extrabold text-xs rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0 shadow-md ${
                      plinkoSavedSuccess
                        ? 'bg-gradient-to-r from-emerald-400 to-teal-400 text-black shadow-emerald-500/20'
                        : 'bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 hover:brightness-110 text-black shadow-amber-500/25'
                    }`}
                  >
                    {isSavingPlinko ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Menyimpan...</span>
                      </>
                    ) : plinkoSavedSuccess ? (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>Tersimpan & Live!</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>Simpan Pengaturan Plinko</span>
                      </>
                    )}
                  </button>
                </div>

                {plinkoSavedSuccess && (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs rounded-2xl flex items-center gap-2 animate-fade-in">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Konfigurasi RTP & Multiplier Plinko berhasil disiarkan ke seluruh pemain!</span>
                  </div>
                )}
              </div>

              {/* Master Switch & Mode Kontrol Menang/Kalah */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 rounded-3xl space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-amber-400" />
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                      Sakelar Utama & Kontrol Hasil (Win / Loss)
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPlinkoConfig(prev => ({ ...prev, enabled: !prev.enabled }))}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                      plinkoConfig.enabled
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${plinkoConfig.enabled ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
                    <span>{plinkoConfig.enabled ? 'Permainan AKTIF' : 'Permainan NONAKTIF'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPlinkoConfig(prev => ({ ...prev, controlMode: 'auto_rtp' }))}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      plinkoConfig.controlMode === 'auto_rtp'
                        ? 'bg-gradient-to-br from-amber-500/20 to-orange-500/10 border-amber-400 shadow-md shadow-amber-500/10'
                        : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-extrabold text-amber-300">⚖️ Auto Target RTP</span>
                      {plinkoConfig.controlMode === 'auto_rtp' && <Check className="w-4 h-4 text-amber-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Distribusi bucket pantulan bola dikalibrasi otomatis agar rata-rata pengembalian sesuai Target RTP ({plinkoConfig.rtpPercent}%).
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPlinkoConfig(prev => ({ ...prev, controlMode: 'force_win' }))}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      plinkoConfig.controlMode === 'force_win'
                        ? 'bg-gradient-to-br from-emerald-500/25 to-teal-500/10 border-emerald-400 shadow-md shadow-emerald-500/10'
                        : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-extrabold text-emerald-300">🚀 Paksa User Menang</span>
                      {plinkoConfig.controlMode === 'force_win' && <Check className="w-4 h-4 text-emerald-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Bola diarahkan jatuh ke slot multiplier profit (≥ 1.0×) sesuai baris & level risiko pilihan user.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPlinkoConfig(prev => ({ ...prev, controlMode: 'force_lose' }))}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      plinkoConfig.controlMode === 'force_lose'
                        ? 'bg-gradient-to-br from-rose-500/25 to-amber-500/10 border-rose-400 shadow-md shadow-rose-500/10'
                        : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-extrabold text-rose-300">📉 Paksa User Kalah</span>
                      {plinkoConfig.controlMode === 'force_lose' && <Check className="w-4 h-4 text-rose-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Bola diarahkan jatuh ke slot tengah (&lt; 1.0×) untuk kontrol house edge maksimal.
                    </p>
                  </button>
                </div>
              </div>

              {/* RTP Slider & Mathematical Parameters */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 rounded-3xl space-y-4">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-amber-400" />
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                    Pengaturan Persentase RTP & Batas Pengganda
                  </h4>
                </div>

                <div className="p-4 bg-[#17202d] border border-[#243448] rounded-2xl space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <span className="text-xs font-bold text-white block">Target RTP Plinko (Return to Player)</span>
                      <span className="text-[11px] text-slate-400">
                        Standar = 98%. Turunkan untuk memperketat jalur slot tepi dan meningkatkan profit bandar.
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={5}
                        max={110}
                        step={0.5}
                        value={plinkoConfig.rtpPercent}
                        onChange={e =>
                          setPlinkoConfig(prev =>
                            normalizePlinkoConfig({ ...prev, rtpPercent: parseFloat(e.target.value) || 98 })
                          )
                        }
                        className="w-16 bg-[#0e141d] border border-[#2a3b52] rounded-xl px-2 py-1 text-right text-sm font-mono font-extrabold text-amber-300 focus:outline-none focus:border-amber-400"
                      />
                      <span className="text-xs font-bold text-slate-300">%</span>
                    </div>
                  </div>

                  <input
                    type="range"
                    min={5}
                    max={110}
                    step={0.5}
                    value={plinkoConfig.rtpPercent}
                    onChange={e =>
                      setPlinkoConfig(prev =>
                        normalizePlinkoConfig({ ...prev, rtpPercent: parseFloat(e.target.value) || 98 })
                      )
                    }
                    className="w-full accent-amber-400 cursor-pointer"
                  />

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[
                      { label: '25% Sedot Kuat', val: 25, cls: 'text-rose-300 border-rose-500/40 bg-rose-500/10' },
                      { label: '65% Ketat', val: 65, cls: 'text-amber-300 border-amber-500/40 bg-amber-500/10' },
                      { label: '94% House 6%', val: 94, cls: 'text-[#5ce1e6] border-cyan-500/40 bg-cyan-500/10' },
                      { label: '98% Plinko Standar', val: 98, cls: 'text-sky-300 border-sky-500/40 bg-sky-500/10' },
                      { label: '105% Promo Menang', val: 105, cls: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10' }
                    ].map(preset => (
                      <button
                        key={preset.val}
                        type="button"
                        onClick={() =>
                          setPlinkoConfig(prev => ({ ...prev, rtpPercent: preset.val, controlMode: 'auto_rtp' }))
                        }
                        className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold transition-all cursor-pointer hover:brightness-125 ${preset.cls}`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl space-y-1.5">
                    <span className="text-xs font-semibold text-slate-300 block">Maksimum Pengganda (hingga 1.000×)</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={5}
                        max={1000}
                        step={5}
                        value={plinkoConfig.maxMultiplier}
                        onChange={e =>
                          setPlinkoConfig(prev =>
                            normalizePlinkoConfig({ ...prev, maxMultiplier: parseInt(e.target.value, 10) || 1000 })
                          )
                        }
                        className="w-full bg-[#0e141d] border border-[#2a374a] rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-amber-300 focus:outline-none focus:border-amber-400"
                      />
                      <span className="text-xs font-bold text-slate-400">×</span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl space-y-1.5">
                    <span className="text-xs font-semibold text-slate-300 block">House Fee (% Profit)</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={15}
                        step={0.5}
                        value={plinkoConfig.houseFeePercent}
                        onChange={e =>
                          setPlinkoConfig(prev =>
                            normalizePlinkoConfig({ ...prev, houseFeePercent: parseFloat(e.target.value) || 0 })
                          )
                        }
                        className="w-full bg-[#0e141d] border border-[#2a374a] rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-amber-300 focus:outline-none focus:border-amber-400"
                      />
                      <span className="text-xs font-bold text-slate-400">%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Plinko Analytics & Reset */}
              <div className="bg-gradient-to-br from-[#1b1610] to-[#12161d] border border-[#2a2832] p-4 rounded-3xl space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>Statistik Putaran Plinko (Live)</span>
                  </h4>
                  <button
                    type="button"
                    onClick={handleResetPlinkoStats}
                    className="px-3 py-1.5 rounded-xl bg-[#1a2535] hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border border-[#2b3b52] text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    Reset Statistik
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Ronde</span>
                    <span className="text-sm font-extrabold text-white font-mono mt-0.5 block">
                      {plinkoConfig.totalRounds.toLocaleString()}
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Menang / Kalah</span>
                    <span className="text-sm font-extrabold font-mono mt-0.5 block">
                      <span className="text-emerald-400">{plinkoConfig.totalWins}</span>
                      <span className="text-slate-500 mx-1">/</span>
                      <span className="text-rose-400">{plinkoConfig.totalLosses}</span>
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Taruhan</span>
                    <span className="text-sm font-extrabold text-[#5ce1e6] font-mono mt-0.5 block">
                      Rp {Math.round(plinkoConfig.totalVolumeIdr).toLocaleString('id-ID')}
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Payout</span>
                    <span className="text-sm font-extrabold text-amber-300 font-mono mt-0.5 block">
                      Rp {Math.round(plinkoConfig.totalPayoutIdr).toLocaleString('id-ID')}
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center col-span-2 sm:col-span-1">
                    <span className="text-[10px] text-slate-400 block font-medium">Actual RTP</span>
                    <span className="text-sm font-extrabold text-amber-300 font-mono mt-0.5 block">
                      {plinkoService.getActualRtpPercent(plinkoConfig).toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Live Player Monitor & Per-User RTP Control */}
              <AdminUserRtpPanel gameFocus="plinko" />
            </div>
          )}

          {/* TAB: CHICKEN 123,450X RTP & WIN/LOSS CONTROL */}
          {activeTab === 'chicken_game' && (
            <div className="space-y-4">
              {/* Header Card */}
              <div className="bg-gradient-to-r from-[#0e1f14] via-[#13291b] to-[#0a170f] border border-lime-400/35 p-4 rounded-3xl space-y-3 shadow-lg">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-lime-500/20 border border-lime-400/40 text-lime-300 flex items-center justify-center shadow-lg shadow-lime-500/20">
                      <Flame className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                        <span>Chicken 123.450× RTP Control</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            chickenConfig.enabled
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                          }`}
                        >
                          {chickenConfig.enabled ? 'CHICKEN AKTIF' : 'CHICKEN DIJEDA'}
                        </span>
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Atur Target RTP (5%–110%), mode menang/kalah, batas maksimal pengganda hingga 123.450×, dan House Fee.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveChickenConfig}
                    disabled={isSavingChicken}
                    className={`px-5 py-2.5 font-extrabold text-xs rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0 shadow-md ${
                      chickenSavedSuccess
                        ? 'bg-gradient-to-r from-emerald-400 to-teal-400 text-black shadow-emerald-500/20'
                        : 'bg-gradient-to-r from-lime-400 via-emerald-400 to-teal-400 hover:brightness-110 text-black shadow-emerald-500/25'
                    }`}
                  >
                    {isSavingChicken ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Menyimpan...</span>
                      </>
                    ) : chickenSavedSuccess ? (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>Tersimpan & Live!</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>Simpan Pengaturan Chicken</span>
                      </>
                    )}
                  </button>
                </div>

                {chickenSavedSuccess && (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs rounded-2xl flex items-center gap-2 animate-fade-in">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Konfigurasi RTP & Multiplier Chicken berhasil disiarkan ke seluruh pemain!</span>
                  </div>
                )}
              </div>

              {/* Master Switch & Mode Kontrol Menang/Kalah */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 rounded-3xl space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-lime-400" />
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                      Sakelar Utama & Kontrol Hasil (Win / Loss)
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setChickenConfig(prev => ({ ...prev, enabled: !prev.enabled }))}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                      chickenConfig.enabled
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${chickenConfig.enabled ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
                    <span>{chickenConfig.enabled ? 'Permainan AKTIF' : 'Permainan NONAKTIF'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setChickenConfig(prev => ({ ...prev, controlMode: 'auto_rtp' }))}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      chickenConfig.controlMode === 'auto_rtp'
                        ? 'bg-gradient-to-br from-lime-500/20 to-emerald-500/10 border-lime-400 shadow-md shadow-lime-500/10'
                        : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-extrabold text-lime-300">⚖️ Auto Target RTP</span>
                      {chickenConfig.controlMode === 'auto_rtp' && <Check className="w-4 h-4 text-lime-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Probabilitas mobil melintas per jalur dikalibrasi otomatis mengikuti Target RTP ({chickenConfig.rtpPercent}%).
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setChickenConfig(prev => ({ ...prev, controlMode: 'force_win' }))}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      chickenConfig.controlMode === 'force_win'
                        ? 'bg-gradient-to-br from-emerald-500/25 to-teal-500/10 border-emerald-400 shadow-md shadow-emerald-500/10'
                        : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-extrabold text-emerald-300">🚀 Paksa User Menang</span>
                      {chickenConfig.controlMode === 'force_win' && <Check className="w-4 h-4 text-emerald-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Seluruh jalur aman dilalui sehingga ayam bisa menembus garis finis dan melakukan cashout besar.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setChickenConfig(prev => ({ ...prev, controlMode: 'force_lose' }))}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      chickenConfig.controlMode === 'force_lose'
                        ? 'bg-gradient-to-br from-rose-500/25 to-amber-500/10 border-rose-400 shadow-md shadow-rose-500/10'
                        : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-extrabold text-rose-300">📉 Paksa User Kalah</span>
                      {chickenConfig.controlMode === 'force_lose' && <Check className="w-4 h-4 text-rose-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Jalur pertama langsung memicu tabrakan mobil untuk menjaga profitabilitas house.
                    </p>
                  </button>
                </div>
              </div>

              {/* RTP Slider & Mathematical Parameters */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 rounded-3xl space-y-4">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-lime-400" />
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                    Pengaturan Persentase RTP & Batas Pengganda
                  </h4>
                </div>

                <div className="p-4 bg-[#17202d] border border-[#243448] rounded-2xl space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <span className="text-xs font-bold text-white block">Target RTP Chicken (Return to Player)</span>
                      <span className="text-[11px] text-slate-400">
                        Standar = 98%. Semakin rendah RTP, semakin tinggi peluang crash pada jalur awal.
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={5}
                        max={110}
                        step={0.5}
                        value={chickenConfig.rtpPercent}
                        onChange={e =>
                          setChickenConfig(prev =>
                            normalizeChickenConfig({ ...prev, rtpPercent: parseFloat(e.target.value) || 98 })
                          )
                        }
                        className="w-16 bg-[#0e141d] border border-[#2a3b52] rounded-xl px-2 py-1 text-right text-sm font-mono font-extrabold text-lime-300 focus:outline-none focus:border-lime-400"
                      />
                      <span className="text-xs font-bold text-slate-300">%</span>
                    </div>
                  </div>

                  <input
                    type="range"
                    min={5}
                    max={110}
                    step={0.5}
                    value={chickenConfig.rtpPercent}
                    onChange={e =>
                      setChickenConfig(prev =>
                        normalizeChickenConfig({ ...prev, rtpPercent: parseFloat(e.target.value) || 98 })
                      )
                    }
                    className="w-full accent-lime-400 cursor-pointer"
                  />

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[
                      { label: '25% Sedot Kuat', val: 25, cls: 'text-rose-300 border-rose-500/40 bg-rose-500/10' },
                      { label: '65% Ketat', val: 65, cls: 'text-amber-300 border-amber-500/40 bg-amber-500/10' },
                      { label: '94% House 6%', val: 94, cls: 'text-[#5ce1e6] border-cyan-500/40 bg-cyan-500/10' },
                      { label: '98% Chicken Standar', val: 98, cls: 'text-sky-300 border-sky-500/40 bg-sky-500/10' },
                      { label: '105% Promo Menang', val: 105, cls: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10' }
                    ].map(preset => (
                      <button
                        key={preset.val}
                        type="button"
                        onClick={() =>
                          setChickenConfig(prev => ({ ...prev, rtpPercent: preset.val, controlMode: 'auto_rtp' }))
                        }
                        className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold transition-all cursor-pointer hover:brightness-125 ${preset.cls}`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl space-y-1.5">
                    <span className="text-xs font-semibold text-slate-300 block">Maksimum Pengganda (hingga 123.450×)</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={10}
                        max={123450}
                        step={50}
                        value={chickenConfig.maxMultiplier}
                        onChange={e =>
                          setChickenConfig(prev =>
                            normalizeChickenConfig({ ...prev, maxMultiplier: parseInt(e.target.value, 10) || 123450 })
                          )
                        }
                        className="w-full bg-[#0e141d] border border-[#2a374a] rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-lime-300 focus:outline-none focus:border-lime-400"
                      />
                      <span className="text-xs font-bold text-slate-400">×</span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl space-y-1.5">
                    <span className="text-xs font-semibold text-slate-300 block">House Fee (% Profit)</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={15}
                        step={0.5}
                        value={chickenConfig.houseFeePercent}
                        onChange={e =>
                          setChickenConfig(prev =>
                            normalizeChickenConfig({ ...prev, houseFeePercent: parseFloat(e.target.value) || 0 })
                          )
                        }
                        className="w-full bg-[#0e141d] border border-[#2a374a] rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-amber-300 focus:outline-none focus:border-amber-400"
                      />
                      <span className="text-xs font-bold text-slate-400">%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Chicken Analytics & Reset */}
              <div className="bg-gradient-to-br from-[#0e1f16] to-[#111822] border border-[#1f3328] p-4 rounded-3xl space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                    <Flame className="w-4 h-4 text-lime-400" />
                    <span>Statistik Putaran Chicken (Live)</span>
                  </h4>
                  <button
                    type="button"
                    onClick={handleResetChickenStats}
                    className="px-3 py-1.5 rounded-xl bg-[#1a2535] hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border border-[#2b3b52] text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    Reset Statistik
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Ronde</span>
                    <span className="text-sm font-extrabold text-white font-mono mt-0.5 block">
                      {chickenConfig.totalRounds.toLocaleString()}
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Menang / Kalah</span>
                    <span className="text-sm font-extrabold font-mono mt-0.5 block">
                      <span className="text-emerald-400">{chickenConfig.totalWins}</span>
                      <span className="text-slate-500 mx-1">/</span>
                      <span className="text-rose-400">{chickenConfig.totalLosses}</span>
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Taruhan</span>
                    <span className="text-sm font-extrabold text-[#5ce1e6] font-mono mt-0.5 block">
                      Rp {Math.round(chickenConfig.totalVolumeIdr).toLocaleString('id-ID')}
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Payout</span>
                    <span className="text-sm font-extrabold text-amber-300 font-mono mt-0.5 block">
                      Rp {Math.round(chickenConfig.totalPayoutIdr).toLocaleString('id-ID')}
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center col-span-2 sm:col-span-1">
                    <span className="text-[10px] text-slate-400 block font-medium">Actual RTP</span>
                    <span className="text-sm font-extrabold text-lime-300 font-mono mt-0.5 block">
                      {chickenService.getActualRtpPercent(chickenConfig).toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Live Player Monitor & Per-User RTP Control */}
              <AdminUserRtpPanel gameFocus="chicken" />
            </div>
          )}

          {/* TAB: KENO 1,000X RTP & WIN/LOSS CONTROL */}
          {activeTab === 'keno_game' && (
            <div className="space-y-4">
              {/* Header Card */}
              <div className="bg-gradient-to-r from-[#0a1d1a] via-[#0e2924] to-[#081614] border border-emerald-400/35 p-4 rounded-3xl space-y-3 shadow-lg">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                      <Star className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                        <span>Keno 1.000× RTP Control</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            kenoConfig.enabled
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                          }`}
                        >
                          {kenoConfig.enabled ? 'KENO AKTIF' : 'KENO DIJEDA'}
                        </span>
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Atur Target RTP (5%–110%), mode menang/kalah, batas maksimal pengganda hingga 1.000×, dan House Fee.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveKenoConfig}
                    disabled={isSavingKeno}
                    className={`px-5 py-2.5 font-extrabold text-xs rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0 shadow-md ${
                      kenoSavedSuccess
                        ? 'bg-gradient-to-r from-emerald-400 to-teal-400 text-black shadow-emerald-500/20'
                        : 'bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 hover:brightness-110 text-black shadow-emerald-500/25'
                    }`}
                  >
                    {isSavingKeno ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Menyimpan...</span>
                      </>
                    ) : kenoSavedSuccess ? (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>Tersimpan & Live!</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>Simpan Pengaturan Keno</span>
                      </>
                    )}
                  </button>
                </div>

                {kenoSavedSuccess && (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs rounded-2xl flex items-center gap-2 animate-fade-in">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Konfigurasi RTP & Multiplier Keno berhasil disiarkan ke seluruh pemain!</span>
                  </div>
                )}
              </div>

              {/* Master Switch & Mode Kontrol Menang/Kalah */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 rounded-3xl space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-emerald-400" />
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                      Sakelar Utama & Kontrol Hasil (Win / Loss)
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setKenoConfig(prev => ({ ...prev, enabled: !prev.enabled }))}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                      kenoConfig.enabled
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${kenoConfig.enabled ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
                    <span>{kenoConfig.enabled ? 'Permainan AKTIF' : 'Permainan NONAKTIF'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setKenoConfig(prev => ({ ...prev, controlMode: 'auto_rtp' }))}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      kenoConfig.controlMode === 'auto_rtp'
                        ? 'bg-gradient-to-br from-emerald-500/20 to-cyan-500/10 border-emerald-400 shadow-md shadow-emerald-500/10'
                        : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-extrabold text-emerald-300">⚖️ Auto Target RTP</span>
                      {kenoConfig.controlMode === 'auto_rtp' && <Check className="w-4 h-4 text-emerald-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Jumlah hit bola angka dikalibrasi otomatis agar rata-rata pengembalian sesuai Target RTP ({kenoConfig.rtpPercent}%).
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setKenoConfig(prev => ({ ...prev, controlMode: 'force_win' }))}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      kenoConfig.controlMode === 'force_win'
                        ? 'bg-gradient-to-br from-emerald-500/25 to-teal-500/10 border-emerald-400 shadow-md shadow-emerald-500/10'
                        : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-extrabold text-emerald-300">🚀 Paksa User Menang</span>
                      {kenoConfig.controlMode === 'force_win' && <Check className="w-4 h-4 text-emerald-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Undian bola Keno menjamin jumlah hit mencapai level multiplier profit (≥ 1.0×) bagi pemain.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setKenoConfig(prev => ({ ...prev, controlMode: 'force_lose' }))}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      kenoConfig.controlMode === 'force_lose'
                        ? 'bg-gradient-to-br from-rose-500/25 to-amber-500/10 border-rose-400 shadow-md shadow-rose-500/10'
                        : 'bg-[#17202d] border-[#222e40] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-extrabold text-rose-300">📉 Paksa User Kalah</span>
                      {kenoConfig.controlMode === 'force_lose' && <Check className="w-4 h-4 text-rose-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Undian bola menghindari angka pilihan pemain (&lt; 1.0× payout) untuk kontrol house edge maksimal.
                    </p>
                  </button>
                </div>
              </div>

              {/* RTP Slider & Mathematical Parameters */}
              <div className="bg-[#121822] border border-[#1e2736] p-4 rounded-3xl space-y-4">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-400" />
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                    Pengaturan Persentase RTP & Batas Pengganda
                  </h4>
                </div>

                <div className="p-4 bg-[#17202d] border border-[#243448] rounded-2xl space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <span className="text-xs font-bold text-white block">Target RTP Keno (Return to Player)</span>
                      <span className="text-[11px] text-slate-400">
                        Standar = 98%. Turunkan untuk mengurangi peluang multi-hit tinggi dan meningkatkan profit bandar.
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={5}
                        max={110}
                        step={0.5}
                        value={kenoConfig.rtpPercent}
                        onChange={e =>
                          setKenoConfig(prev =>
                            normalizeKenoConfig({ ...prev, rtpPercent: parseFloat(e.target.value) || 98 })
                          )
                        }
                        className="w-16 bg-[#0e141d] border border-[#2a3b52] rounded-xl px-2 py-1 text-right text-sm font-mono font-extrabold text-emerald-300 focus:outline-none focus:border-emerald-400"
                      />
                      <span className="text-xs font-bold text-slate-300">%</span>
                    </div>
                  </div>

                  <input
                    type="range"
                    min={5}
                    max={110}
                    step={0.5}
                    value={kenoConfig.rtpPercent}
                    onChange={e =>
                      setKenoConfig(prev =>
                        normalizeKenoConfig({ ...prev, rtpPercent: parseFloat(e.target.value) || 98 })
                      )
                    }
                    className="w-full accent-emerald-400 cursor-pointer"
                  />

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[
                      { label: '25% Sedot Kuat', val: 25, cls: 'text-rose-300 border-rose-500/40 bg-rose-500/10' },
                      { label: '65% Ketat', val: 65, cls: 'text-amber-300 border-amber-500/40 bg-amber-500/10' },
                      { label: '94% House 6%', val: 94, cls: 'text-[#5ce1e6] border-cyan-500/40 bg-cyan-500/10' },
                      { label: '98% Keno Standar', val: 98, cls: 'text-sky-300 border-sky-500/40 bg-sky-500/10' },
                      { label: '105% Promo Menang', val: 105, cls: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10' }
                    ].map(preset => (
                      <button
                        key={preset.val}
                        type="button"
                        onClick={() =>
                          setKenoConfig(prev => ({ ...prev, rtpPercent: preset.val, controlMode: 'auto_rtp' }))
                        }
                        className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold transition-all cursor-pointer hover:brightness-125 ${preset.cls}`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl space-y-1.5">
                    <span className="text-xs font-semibold text-slate-300 block">Maksimum Pengganda (hingga 1.000×)</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={5}
                        max={1000}
                        step={5}
                        value={kenoConfig.maxMultiplier}
                        onChange={e =>
                          setKenoConfig(prev =>
                            normalizeKenoConfig({ ...prev, maxMultiplier: parseInt(e.target.value, 10) || 1000 })
                          )
                        }
                        className="w-full bg-[#0e141d] border border-[#2a374a] rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-emerald-300 focus:outline-none focus:border-emerald-400"
                      />
                      <span className="text-xs font-bold text-slate-400">×</span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-[#17202d] border border-[#222e40] rounded-2xl space-y-1.5">
                    <span className="text-xs font-semibold text-slate-300 block">House Fee (% Profit)</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={15}
                        step={0.5}
                        value={kenoConfig.houseFeePercent}
                        onChange={e =>
                          setKenoConfig(prev =>
                            normalizeKenoConfig({ ...prev, houseFeePercent: parseFloat(e.target.value) || 0 })
                          )
                        }
                        className="w-full bg-[#0e141d] border border-[#2a374a] rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-amber-300 focus:outline-none focus:border-amber-400"
                      />
                      <span className="text-xs font-bold text-slate-400">%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Keno Analytics & Reset */}
              <div className="bg-gradient-to-br from-[#0c1d1a] to-[#111822] border border-[#1d342f] p-4 rounded-3xl space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                    <Star className="w-4 h-4 text-emerald-400" />
                    <span>Statistik Putaran Keno (Live)</span>
                  </h4>
                  <button
                    type="button"
                    onClick={handleResetKenoStats}
                    className="px-3 py-1.5 rounded-xl bg-[#1a2535] hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border border-[#2b3b52] text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    Reset Statistik
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Ronde</span>
                    <span className="text-sm font-extrabold text-white font-mono mt-0.5 block">
                      {kenoConfig.totalRounds.toLocaleString()}
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Menang / Kalah</span>
                    <span className="text-sm font-extrabold font-mono mt-0.5 block">
                      <span className="text-emerald-400">{kenoConfig.totalWins}</span>
                      <span className="text-slate-500 mx-1">/</span>
                      <span className="text-rose-400">{kenoConfig.totalLosses}</span>
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Taruhan</span>
                    <span className="text-sm font-extrabold text-[#5ce1e6] font-mono mt-0.5 block">
                      Rp {Math.round(kenoConfig.totalVolumeIdr).toLocaleString('id-ID')}
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Payout</span>
                    <span className="text-sm font-extrabold text-amber-300 font-mono mt-0.5 block">
                      Rp {Math.round(kenoConfig.totalPayoutIdr).toLocaleString('id-ID')}
                    </span>
                  </div>

                  <div className="p-3 bg-[#131d2b] border border-[#1f2d43] rounded-2xl text-center col-span-2 sm:col-span-1">
                    <span className="text-[10px] text-slate-400 block font-medium">Actual RTP</span>
                    <span className="text-sm font-extrabold text-emerald-300 font-mono mt-0.5 block">
                      {kenoService.getActualRtpPercent(kenoConfig).toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Live Player Monitor & Per-User RTP Control */}
              <AdminUserRtpPanel gameFocus="keno" />
            </div>
          )}

          {/* TAB: CUSTOMER SUPPORT & OFFICIAL TELEGRAM DEVELOPER CONTROL */}
          {activeTab === 'customer_support' && (
            <div className="space-y-4">
              {/* Header Card */}
              <div className="bg-gradient-to-r from-[#0c1824] via-[#0f2133] to-[#0a131c] border border-[#229ED9]/40 p-4 rounded-3xl space-y-3 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-[#229ED9]/20 border border-[#229ED9]/40 flex items-center justify-center text-[#229ED9] shadow-md shadow-[#229ED9]/10 shrink-0">
                      <TelegramIcon className="w-5 h-5 fill-current" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-extrabold text-white">
                          Global Live Support 24/7 & Telegram Control
                        </h3>
                        <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold whitespace-nowrap ${csStreamConnected ? 'text-emerald-400' : 'text-amber-300'}`}>
                          <span className={`w-2 h-2 rounded-full ${csStreamConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
                          <span>{csStreamConnected ? 'LIVE GLOBAL 24 JAM' : 'RECONNECTING...'}</span>
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Terhubung real-time ke modal bantuan pengguna (SSE + Firestore Global) dan akun Telegram CS resmi.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await customerSupportService.syncFromServer();
                        setCsConfig(customerSupportService.getConfig());
                        setCsTickets(customerSupportService.getAllTickets());
                        NativeBridge.hapticFeedback('light');
                      }}
                      className="px-3 py-2 bg-[#142030] hover:bg-[#1a2a3e] text-slate-200 border border-[#24364d] font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Sync Live</span>
                    </button>
                    <a
                      href={customerSupportService.buildTelegramUrl({ customUsername: csConfig.telegramUsername })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 bg-gradient-to-r from-[#229ED9] to-[#0088cc] hover:from-[#1f93cc] hover:to-[#007ab8] text-white font-extrabold text-xs rounded-xl shadow-md shadow-[#229ED9]/20 transition-all flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <TelegramIcon className="w-3.5 h-3.5 fill-current" />
                      <span>Buka Telegram CS</span>
                    </a>
                  </div>
                </div>

                {/* Quick Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-xs">
                  <div className="p-2.5 rounded-xl bg-black/40 border border-[#229ED9]/20">
                    <span className="text-slate-400 block text-[10px]">Username Telegram CS:</span>
                    <span className="text-[#229ED9] font-bold truncate block">
                      {csConfig.telegramUsername || '@tapdex_official_support'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-black/40 border border-[#229ED9]/20">
                    <span className="text-slate-400 block text-[10px]">Status Layanan:</span>
                    <span className="text-white font-bold">{csConfig.isOnline ? '🟢 Online 24 Jam' : '🔴 Nonaktif'}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-black/40 border border-[#229ED9]/20">
                    <span className="text-slate-400 block text-[10px]">Tiket Menunggu Dev:</span>
                    <span className="text-amber-400 font-bold">
                      {csTickets.filter(t => t.status === 'open' || t.unreadByAdmin).length} Tiket
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-black/40 border border-[#229ED9]/20">
                    <span className="text-slate-400 block text-[10px]">Total Tiket Masuk:</span>
                    <span className="text-cyan-400 font-bold">{csTickets.length} Tiket</span>
                  </div>
                </div>
              </div>

              {/* SECTION 1: TELEGRAM CS CONFIGURATION FORM */}
              <div className="p-4 bg-[#121822] border border-[#1e2736] rounded-3xl space-y-4">
                <div className="flex items-center justify-between border-b border-[#1e2736] pb-2.5">
                  <div className="flex items-center gap-2">
                    <TelegramIcon className="w-4 h-4 text-[#229ED9] fill-current" />
                    <h4 className="text-xs font-extrabold text-white uppercase tracking-wider">
                      Pengaturan Kontak Resmi Telegram CS & Info Layanan (ID/EN)
                    </h4>
                  </div>
                  <span className="text-[11px] text-slate-400">Sinkron ke seluruh APK & Web</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-300">Username Telegram Resmi CS</label>
                    <input
                      type="text"
                      value={csConfig.telegramUsername || ''}
                      onChange={e => setCsConfig({ ...csConfig, telegramUsername: e.target.value })}
                      placeholder="@tapdex_official_support"
                      className="w-full bg-[#0d121a] border border-[#212c3d] focus:border-[#229ED9] rounded-xl px-3 py-2 text-white font-mono focus:outline-none"
                    />
                    <span className="text-[10px] text-slate-500">
                      Bisa format @handle atau t.me/username. Sistem otomatis mengonversi ke link direct chat Telegram.
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-300">Nama Agen / Label Tim CS</label>
                    <input
                      type="text"
                      value={csConfig.supportAgentName || csConfig.whatsappAgentName || ''}
                      onChange={e => setCsConfig({ ...csConfig, supportAgentName: e.target.value })}
                      placeholder="Contoh: TapDEX Official Support & Dev Team"
                      className="w-full bg-[#0d121a] border border-[#212c3d] focus:border-[#229ED9] rounded-xl px-3 py-2 text-white focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-300">Tautan Langsung Web Telegram (Support URL)</label>
                    <input
                      type="text"
                      value={csConfig.telegramSupportUrl || ''}
                      onChange={e => setCsConfig({ ...csConfig, telegramSupportUrl: e.target.value })}
                      placeholder="https://t.me/tapdex_official_support"
                      className="w-full bg-[#0d121a] border border-[#212c3d] focus:border-[#229ED9] rounded-xl px-3 py-2 text-white focus:outline-none font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-300">Saluran Pengumuman Telegram (Official Channel)</label>
                    <input
                      type="text"
                      value={csConfig.telegramChannelUrl || ''}
                      onChange={e => setCsConfig({ ...csConfig, telegramChannelUrl: e.target.value })}
                      placeholder="https://t.me/tapdex_announcements"
                      className="w-full bg-[#0d121a] border border-[#212c3d] focus:border-[#229ED9] rounded-xl px-3 py-2 text-white focus:outline-none font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-300">Jam Operasional Layanan CS</label>
                    <input
                      type="text"
                      value={csConfig.workingHoursText || ''}
                      onChange={e => setCsConfig({ ...csConfig, workingHoursText: e.target.value })}
                      placeholder="Contoh: Online 24/7 (Non-stop Developer Support)"
                      className="w-full bg-[#0d121a] border border-[#212c3d] focus:border-[#229ED9] rounded-xl px-3 py-2 text-white focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-300">Nomor WhatsApp Cadangan (Opsional)</label>
                    <input
                      type="text"
                      value={csConfig.whatsappNumber || ''}
                      onChange={e => setCsConfig({ ...csConfig, whatsappNumber: e.target.value })}
                      placeholder="+6281289001234"
                      className="w-full bg-[#0d121a] border border-[#212c3d] focus:border-[#229ED9] rounded-xl px-3 py-2 text-white focus:outline-none font-mono"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="font-semibold text-slate-300">Template Pesan Pertanyaan Default</label>
                    <input
                      type="text"
                      value={csConfig.supportDefaultMessage || ''}
                      onChange={e => setCsConfig({ ...csConfig, supportDefaultMessage: e.target.value })}
                      placeholder="Halo CS Telegram TapDEX, saya butuh bantuan terkait transaksi/akun saya."
                      className="w-full bg-[#0d121a] border border-[#212c3d] focus:border-[#229ED9] rounded-xl px-3 py-2 text-white focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-300">
                      Pesan Balasan Sambutan Otomatis (ID - Bahasa Indonesia)
                    </label>
                    <textarea
                      rows={2}
                      value={csConfig.autoReplyGreeting || ''}
                      onChange={e => setCsConfig({ ...csConfig, autoReplyGreeting: e.target.value })}
                      placeholder="Pesan sambutan otomatis bahasa Indonesia..."
                      className="w-full bg-[#0d121a] border border-[#212c3d] focus:border-[#229ED9] rounded-xl p-3 text-white focus:outline-none resize-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-300">
                      Auto-Reply Greeting Message (EN - English)
                    </label>
                    <textarea
                      rows={2}
                      value={csConfig.autoReplyGreetingEn || ''}
                      onChange={e => setCsConfig({ ...csConfig, autoReplyGreetingEn: e.target.value })}
                      placeholder="Automated welcome reply for English users..."
                      className="w-full bg-[#0d121a] border border-[#212c3d] focus:border-[#229ED9] rounded-xl p-3 text-white focus:outline-none resize-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-300">Pengumuman CS Berjalan (ID - Banner)</label>
                    <input
                      type="text"
                      value={csConfig.announcement || ''}
                      onChange={e => setCsConfig({ ...csConfig, announcement: e.target.value })}
                      placeholder="Layanan Customer Support & Live Chat aktif 24 jam via Telegram..."
                      className="w-full bg-[#0d121a] border border-[#212c3d] focus:border-[#229ED9] rounded-xl px-3 py-2 text-white focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-300">Announcement Banner (EN - English)</label>
                    <input
                      type="text"
                      value={csConfig.announcementEn || ''}
                      onChange={e => setCsConfig({ ...csConfig, announcementEn: e.target.value })}
                      placeholder="24/7 Customer Support & Live Developer Chat is active via Telegram..."
                      className="w-full bg-[#0d121a] border border-[#212c3d] focus:border-[#229ED9] rounded-xl px-3 py-2 text-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#1e2736]">
                  <div className="flex items-center gap-2">
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={csConfig.isOnline}
                        onChange={e => setCsConfig({ ...csConfig, isOnline: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-10 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#229ED9]"></div>
                    </label>
                    <span className="text-xs font-semibold text-slate-300">
                      Status CS: {csConfig.isOnline ? '🟢 Online (Menerima Tiket & Pesan)' : '🔴 Offline / Libur'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsSavingCSConfig(true);
                      try {
                        customerSupportService.saveConfig(csConfig);
                        setCsConfigSavedSuccess(true);
                        NativeBridge.hapticFeedback('success');
                        showToast({
                          type: 'success',
                          title: 'Pengaturan CS Disimpan',
                          message: `Akun Telegram ${csConfig.telegramUsername} berhasil disinkronkan ke seluruh aplikasi.`
                        });
                        setTimeout(() => setCsConfigSavedSuccess(false), 2500);
                      } catch {
                        showToast({
                          type: 'error',
                          title: 'Gagal Menyimpan',
                          message: 'Terjadi kesalahan saat menyimpan pengaturan CS.'
                        });
                      } finally {
                        setIsSavingCSConfig(false);
                      }
                    }}
                    disabled={isSavingCSConfig}
                    className="px-4 py-2.5 bg-gradient-to-r from-[#229ED9] to-[#0088cc] hover:from-[#1f93cc] hover:to-[#007ab8] text-white font-extrabold text-xs rounded-xl shadow-lg shadow-[#229ED9]/20 transition-all flex items-center gap-1.5 active:scale-98"
                  >
                    {csConfigSavedSuccess ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Tersimpan & Tersinkron</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Simpan Pengaturan CS Global</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* SECTION 2: LIVE TICKETS INBOX & DEVELOPER CHAT THREAD */}
              <div className="p-4 bg-[#121822] border border-[#1e2736] rounded-3xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1e2736] pb-3">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-[#00f0ff]" />
                    <h4 className="text-xs font-extrabold text-white uppercase tracking-wider">
                      Kotak Masuk Tiket & Live Chat Bantuan User ({csTickets.length})
                    </h4>
                  </div>

                  {/* Filter Status */}
                  <div className="flex items-center gap-1 bg-[#0d121a] p-1 rounded-xl border border-[#1e2736]">
                    {[
                      { id: 'all', label: 'Semua' },
                      { id: 'open', label: '🔴 Menunggu Dev' },
                      { id: 'in_progress', label: '🟡 Diproses' },
                      { id: 'resolved', label: '🟢 Selesai' }
                    ].map(f => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setTicketFilterStatus(f.id as any)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                          ticketFilterStatus === f.id
                            ? 'bg-[#00f0ff] text-black shadow'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Split View: Left Ticket List, Right Active Thread */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Left Column: Tickets List */}
                  <div className="lg:col-span-5 space-y-2 max-h-[500px] overflow-y-auto pr-1">
                    {csTickets
                      .filter(t => {
                        if (ticketFilterStatus === 'open') return t.status === 'open' || t.unreadByAdmin;
                        if (ticketFilterStatus === 'in_progress') return t.status === 'in_progress';
                        if (ticketFilterStatus === 'resolved') return t.status === 'resolved';
                        return true;
                      })
                      .map(ticket => {
                        const isSelected = activeCSTicketId === ticket.id;
                        const lastMsg = ticket.messages[ticket.messages.length - 1];
                        return (
                          <div
                            key={ticket.id}
                            onClick={() => {
                              setActiveCSTicketId(ticket.id);
                              customerSupportService.markAsReadByAdmin(ticket.id);
                              setCsTickets(customerSupportService.getAllTickets());
                            }}
                            className={`p-3 rounded-2xl border cursor-pointer transition-all space-y-1.5 ${
                              isSelected
                                ? 'bg-[#182333] border-[#00f0ff] shadow-md shadow-[#00f0ff]/10'
                                : 'bg-[#0e141e] border-[#1d2737] hover:border-slate-600'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#00f0ff]/10 text-[#00f0ff]">
                                  {ticket.id}
                                </span>
                                {ticket.unreadByAdmin && (
                                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" title="Pesan Baru"></span>
                                )}
                                <span className="text-xs font-bold text-white truncate max-w-[140px]">
                                  {ticket.userName || 'User'}
                                </span>
                              </div>

                              <span
                                className={`px-2 py-0.2 rounded-full text-[9px] font-bold ${
                                  ticket.status === 'resolved'
                                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                    : ticket.status === 'in_progress'
                                    ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
                                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                }`}
                              >
                                {ticket.status === 'resolved' ? 'Selesai' : ticket.status === 'in_progress' ? 'Diproses' : 'Menunggu'}
                              </span>
                            </div>

                            <p className="text-xs font-semibold text-slate-200 line-clamp-1">
                              {ticket.subject}
                            </p>

                            <p className="text-[11px] text-slate-400 line-clamp-1">
                              {lastMsg?.message || 'Tidak ada pesan.'}
                            </p>

                            <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 font-mono">
                              <span>{formatAddress(ticket.userAddress)}</span>
                              <span>{new Date(ticket.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                          </div>
                        );
                      })}

                    {csTickets.length === 0 && (
                      <div className="p-8 text-center bg-[#0d121a] rounded-2xl border border-[#1e2736] text-slate-400 text-xs">
                        Belum ada tiket bantuan masuk dari pengguna.
                      </div>
                    )}
                  </div>

                  {/* Right Column: Chat Thread & Reply Controls */}
                  <div className="lg:col-span-7 bg-[#0d121a] border border-[#1e2736] rounded-2xl p-4 flex flex-col justify-between space-y-3 min-h-[420px]">
                    {(() => {
                      const activeTicket = csTickets.find(t => t.id === activeCSTicketId);
                      if (!activeTicket) {
                        return (
                          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 space-y-2">
                            <MessageSquare className="w-10 h-10 text-slate-600 mb-1" />
                            <p className="text-sm font-bold text-white">Pilih Tiket Bantuan di Sebelah Kiri</p>
                            <p className="text-xs max-w-sm">
                              Klik salah satu tiket pengguna untuk melihat riwayat pesan, membalas chat secara live, atau menghubungi nomor WhatsApp user.
                            </p>
                          </div>
                        );
                      }

                      return (
                        <>
                          {/* Thread Header */}
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1e2736] pb-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-bold text-[#00f0ff]">
                                  [{activeTicket.id}]
                                </span>
                                <span className="text-sm font-bold text-white">
                                  {activeTicket.subject}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono mt-0.5 flex items-center gap-2">
                                <span>User: {activeTicket.userName} ({formatAddress(activeTicket.userAddress)})</span>
                                {activeTicket.userContact && (
                                  <span className="text-[#229ED9] font-bold flex items-center gap-1">
                                    <TelegramIcon className="w-3 h-3 fill-current" />
                                    <span>{activeTicket.userContact}</span>
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                              {/* Direct Telegram / WA Chat to User */}
                              {activeTicket.userContact && (() => {
                                const contact = activeTicket.userContact || '';
                                const isTg = contact.startsWith('@') || !/^\+?[0-9\s-]+$/.test(contact);
                                const directContactUrl = isTg
                                  ? `https://t.me/${customerSupportService.cleanTelegramUsername(contact)}`
                                  : customerSupportService.buildWhatsAppUrl({
                                      customNumber: contact,
                                      customMessage: `Halo ${activeTicket.userName || 'Pengguna'}, tim Support 24/7 menanggapi tiket ${activeTicket.id}: "${activeTicket.subject}".`
                                    });
                                return (
                                  <a
                                    href={directContactUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-2.5 py-1 bg-[#229ED9]/20 hover:bg-[#229ED9]/30 text-[#229ED9] border border-[#229ED9]/40 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all"
                                    title="Hubungi Pengguna Langsung"
                                  >
                                    <TelegramIcon className="w-3 h-3 fill-current" />
                                    <span>Chat User ({activeTicket.userContact.startsWith('@') ? activeTicket.userContact : (isTg ? 'Telegram' : 'WhatsApp')})</span>
                                  </a>
                                );
                              })()}

                              {/* Status Dropdown */}
                              <select
                                value={activeTicket.status}
                                onChange={e => {
                                  customerSupportService.updateTicketStatus(activeTicket.id, e.target.value as any);
                                  setCsTickets(customerSupportService.getAllTickets());
                                  showToast({
                                    type: 'success',
                                    title: 'Status Tiket Diperbarui',
                                    message: `Tiket ${activeTicket.id} diubah menjadi ${e.target.value}.`
                                  });
                                }}
                                className="bg-[#141b26] border border-[#232f42] rounded-lg px-2 py-1 text-xs text-white focus:outline-none"
                              >
                                <option value="open">Open (Menunggu Dev)</option>
                                <option value="in_progress">In Progress (Sedang Ditangani)</option>
                                <option value="resolved">Resolved (Selesai)</option>
                              </select>

                              {/* Inline 2-step Delete Ticket Button (no browser confirm) */}
                              {confirmDeleteCSTicketId === activeTicket.id ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      customerSupportService.deleteTicket(activeTicket.id);
                                      setConfirmDeleteCSTicketId(null);
                                      setActiveCSTicketId(null);
                                      setCsTickets(customerSupportService.getAllTickets());
                                      showToast({
                                        type: 'info',
                                        title: 'Tiket Dihapus',
                                        message: `Tiket ${activeTicket.id} berhasil dihapus.`
                                      });
                                    }}
                                    className="px-2 py-1 bg-rose-500 text-white rounded-lg text-[10px] font-bold"
                                  >
                                    Ya, Hapus
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteCSTicketId(null)}
                                    className="px-2 py-1 bg-[#1e2736] text-slate-300 rounded-lg text-[10px] font-bold"
                                  >
                                    Batal
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCSTicketId(activeTicket.id)}
                                  className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg border border-rose-500/20 transition-all"
                                  title="Hapus Tiket"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Messages Thread Container */}
                          <div className="flex-1 space-y-2.5 max-h-64 overflow-y-auto p-2 bg-[#080c12] rounded-xl border border-[#16202e]">
                            {activeTicket.messages.map((msg, idx) => {
                              const isDev = msg.sender === 'developer';
                              return (
                                <div
                                  key={msg.id || idx}
                                  className={`flex flex-col ${isDev ? 'items-end' : 'items-start'}`}
                                >
                                  <div className="flex items-center gap-1 text-[10px] text-slate-400 mb-0.5 px-1">
                                    <span className="font-bold text-slate-300">
                                      {isDev ? '👨‍💻 Tim Developer (Admin)' : msg.senderName || 'User'}
                                    </span>
                                    <span>• {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                  </div>

                                  <div
                                    className={`p-3 rounded-2xl max-w-[85%] text-xs leading-relaxed ${
                                      isDev
                                        ? 'bg-[#12283d] border border-[#229ED9]/40 text-sky-100 rounded-tr-sm'
                                        : 'bg-[#182333] border border-[#273850] text-slate-200 rounded-tl-sm'
                                    }`}
                                  >
                                    {msg.message}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Quick Canned Responses (Bilingual ID & EN) */}
                          <div className="space-y-1">
                            <span className="text-[10px] text-slate-400 font-semibold block">Template Balasan Cepat (ID & EN):</span>
                            <div className="flex flex-wrap gap-1">
                              {[
                                'Halo, tim developer sedang mengecek kendala transaksi Anda.',
                                'Hello! The developer team is currently investigating your inquiry.',
                                'Waktu presale koin telah disesuaikan di Developer Control.',
                                'Presale timing & schedule has been configured in Developer Control.',
                                'Deposit QRIS telah berhasil diverifikasi dan saldo dompet masuk.',
                                'Kendala swap on-chain telah diatasi. Silakan coba kembali.'
                              ].map(replyTemplate => (
                                <button
                                  key={replyTemplate}
                                  type="button"
                                  onClick={() => setAdminReplyInput(replyTemplate)}
                                  className="text-[10px] text-left px-2 py-0.5 rounded bg-[#16202e] hover:bg-[#202c3e] text-cyan-300 border border-cyan-500/20 truncate max-w-[210px]"
                                >
                                  {replyTemplate}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Reply Box */}
                          <form
                            onSubmit={async e => {
                              e.preventDefault();
                              if (!adminReplyInput.trim()) return;

                              setIsSendingAdminReply(true);
                              try {
                                const res = await customerSupportService.addReplyAsync(
                                  activeTicket.id,
                                  adminReplyInput.trim(),
                                  'developer',
                                  'Lead Developer TapDEX'
                                );
                                setCsTickets(customerSupportService.getAllTickets());
                                if (res.synced) {
                                  setAdminReplyInput('');
                                  NativeBridge.hapticFeedback('success');
                                  showToast({
                                    type: 'success',
                                    title: 'Balasan Terkirim ke User',
                                    message: `Pesan developer berhasil tersinkron ke server & user ${activeTicket.id}.`
                                  });
                                } else {
                                  NativeBridge.hapticFeedback('error');
                                  showToast({
                                    type: 'error',
                                    title: 'Belum Tersinkron ke Server',
                                    message: res.error || (res.status === 401
                                      ? 'Sesi Admin berakhir. Silakan login ulang untuk membalas.'
                                      : 'Gagal mengirim balasan ke server. Coba tekan Sync Live.')
                                  });
                                }
                              } catch {
                                showToast({
                                  type: 'error',
                                  title: 'Gagal Mengirim',
                                  message: 'Balasan gagal terkirim.'
                                });
                              } finally {
                                setIsSendingAdminReply(false);
                              }
                            }}
                            className="flex gap-2"
                          >
                            <input
                              type="text"
                              value={adminReplyInput}
                              onChange={e => setAdminReplyInput(e.target.value)}
                              placeholder="Ketik balasan resmi developer ke user..."
                              className="flex-1 bg-[#141b26] border border-[#232f42] focus:border-[#00f0ff] rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none"
                            />
                            <button
                              type="submit"
                              disabled={isSendingAdminReply || !adminReplyInput.trim()}
                              className="px-4 py-2 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow flex items-center gap-1.5 transition-all disabled:opacity-50"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>Balas User</span>
                            </button>
                          </form>
                        </>
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: BUNGA & EARN (GLOBAL STAKING APY & DEV WALLET) */}
          {activeTab === 'earn_staking' && (
            <div className="space-y-4">
              {/* Top Control Header */}
              <div className="bg-gradient-to-r from-[#0e1b26] via-[#122230] to-[#0e1824] border border-emerald-500/30 p-4 rounded-3xl space-y-3 shadow-lg">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-400 flex items-center justify-center">
                      <Coins className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-white">
                        Pengaturan Bunga & Earn Global (6 Aset)
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Atur APY untuk BNB, SOL, ETH, USDT, USDC & IDR serta Dompet Developer penerima dana staking user.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEarnConfigForm(prev => ({ ...prev, enabled: !prev.enabled }));
                      }}
                      className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-all ${
                        earnConfigForm.enabled
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                          : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                      }`}
                    >
                      {earnConfigForm.enabled ? 'Program Earn: AKTIF' : 'Program Earn: NONAKTIF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => fetchServerEarnData?.()}
                      className="p-2 rounded-xl bg-[#16202e] hover:bg-[#1e2c40] border border-[#26354a] text-slate-300"
                      title="Refresh Data Staking"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Developer Staking Receiver Wallets Card */}
              <div className="bg-[#111722] border border-[#1f2938] rounded-3xl p-4 space-y-3.5">
                <div className="flex items-center justify-between border-b border-[#1d2636] pb-2.5">
                  <div>
                    <h4 className="text-xs font-extrabold text-white flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-[#00f0ff]" />
                      <span>Dompet Developer Penerima Dana Staking</span>
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Seluruh dana staking user (BNB, ETH, USDT, USDC, SOL, IDR) otomatis dialirkan ke dompet di bawah ini.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Dev EVM Wallet */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-slate-300">
                        Dompet EVM Dev (BNB · ETH · USDT · USDC)
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const masterAddr = activeAccount?.address || settings.protocolFee?.feeRecipientAddress || '';
                          if (masterAddr && ethers.isAddress(masterAddr)) {
                            setEarnConfigForm(prev => ({
                              ...prev,
                              devEvmWalletAddress: ethers.getAddress(masterAddr)
                            }));
                          }
                        }}
                        className="text-[10px] font-bold text-[#00f0ff] hover:underline"
                      >
                        Pakai Dompet Utama
                      </button>
                    </div>
                    <input
                      type="text"
                      value={earnConfigForm.devEvmWalletAddress}
                      onChange={(e) => setEarnConfigForm(prev => ({ ...prev, devEvmWalletAddress: e.target.value.trim() }))}
                      placeholder="0x..."
                      className="w-full bg-[#0a0f16] border border-[#222f42] focus:border-[#00f0ff] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none"
                    />
                    {earnConfigForm.devEvmWalletAddress && !ethers.isAddress(earnConfigForm.devEvmWalletAddress) && (
                      <p className="text-[10px] text-rose-400">Alamat EVM tidak valid (harus 0x... 42 karakter).</p>
                    )}
                  </div>

                  {/* Dev Solana Wallet */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-slate-300">
                        Dompet Solana Dev (SOL Staking)
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const derived = deriveSolanaAddress(earnConfigForm.devEvmWalletAddress || activeAccount?.address || '');
                          setEarnConfigForm(prev => ({ ...prev, devSolanaWalletAddress: derived }));
                        }}
                        className="text-[10px] font-bold text-[#00f0ff] hover:underline"
                      >
                        Auto-Derive dari EVM
                      </button>
                    </div>
                    <input
                      type="text"
                      value={earnConfigForm.devSolanaWalletAddress}
                      onChange={(e) => setEarnConfigForm(prev => ({ ...prev, devSolanaWalletAddress: e.target.value.trim() }))}
                      placeholder="Base58 Solana Address..."
                      className="w-full bg-[#0a0f16] border border-[#222f42] focus:border-[#00f0ff] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none"
                    />
                    {earnConfigForm.devSolanaWalletAddress && !isValidSolanaAddress(earnConfigForm.devSolanaWalletAddress) && (
                      <p className="text-[10px] text-rose-400">Alamat Solana Base58 tidak valid.</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300">Label Vault IDR Developer</label>
                    <input
                      type="text"
                      value={earnConfigForm.devIdrAccountLabel || ''}
                      onChange={(e) => setEarnConfigForm(prev => ({ ...prev, devIdrAccountLabel: e.target.value }))}
                      placeholder="Kas Staking Developer (IDR Vault)"
                      className="w-full bg-[#0a0f16] border border-[#222f42] focus:border-[#00f0ff] rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center justify-between bg-[#0a0f16] border border-[#222f42] rounded-xl px-3 py-2">
                    <div className="pr-2">
                      <div className="text-xs font-bold text-white">Auto Transfer On-Chain ke Dev</div>
                      <div className="text-[10px] text-slate-400">
                        Kirim tx blockchain asli jika saldo on-chain & gas user mencukupi (selain IDR).
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={earnConfigForm.autoRouteOnChainWhenAvailable}
                      onChange={(e) => setEarnConfigForm(prev => ({ ...prev, autoRouteOnChainWhenAvailable: e.target.checked }))}
                      className="w-4 h-4 accent-[#00f0ff] cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* 6-Asset APY Configuration Grid */}
              <div className="bg-[#111722] border border-[#1f2938] rounded-3xl p-4 space-y-3">
                <h4 className="text-xs font-extrabold text-white border-b border-[#1d2636] pb-2">
                  Konfigurasi APY & Minimal Stake per Aset
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {EARN_SUPPORTED_ASSETS.map((sym: EarnAssetSymbol) => {
                    const pool = earnConfigForm.pools[sym];
                    const updatePoolField = (field: string, value: any) => {
                      setEarnConfigForm(prev => ({
                        ...prev,
                        pools: {
                          ...prev.pools,
                          [sym]: {
                            ...prev.pools[sym],
                            [field]: value
                          }
                        }
                      }));
                    };

                    return (
                      <div
                        key={sym}
                        className="bg-[#0b1017] border border-[#1e2938] rounded-2xl p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {sym === 'IDR' ? (
                              <div className="w-7 h-7 rounded-full bg-rose-600 flex items-center justify-center text-[11px] font-black text-white">
                                Rp
                              </div>
                            ) : (
                              <CryptoIcon symbol={sym} size={28} />
                            )}
                            <div>
                              <div className="text-xs font-extrabold text-white">{sym} — {pool.name}</div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                Fleksibel {getEffectivePoolApy(pool, 0)}% · 30H {getEffectivePoolApy(pool, 30)}% · 90H {getEffectivePoolApy(pool, 90)}%
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => updatePoolField('enabled', !pool.enabled)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border ${
                              pool.enabled
                                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                                : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                            }`}
                          >
                            {pool.enabled ? 'Aktif' : 'Nonaktif'}
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">APY Fleksibel (%)</label>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={pool.apyPercent}
                              onChange={(e) => updatePoolField('apyPercent', parseFloat(e.target.value) || 0)}
                              className="w-full bg-[#121924] border border-[#243245] rounded-lg px-2 py-1.5 text-xs font-mono font-bold text-emerald-300 focus:outline-none focus:border-[#00f0ff]"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">Min Stake</label>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={pool.minStake}
                              onChange={(e) => updatePoolField('minStake', parseFloat(e.target.value) || 0)}
                              className="w-full bg-[#121924] border border-[#243245] rounded-lg px-2 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">Bonus 30H (%)</label>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={pool.lock30DaysBonusApy}
                              onChange={(e) => updatePoolField('lock30DaysBonusApy', parseFloat(e.target.value) || 0)}
                              className="w-full bg-[#121924] border border-[#243245] rounded-lg px-2 py-1.5 text-xs font-mono text-amber-300 focus:outline-none focus:border-[#00f0ff]"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">Bonus 90H (%)</label>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={pool.lock90DaysBonusApy}
                              onChange={(e) => updatePoolField('lock90DaysBonusApy', parseFloat(e.target.value) || 0)}
                              className="w-full bg-[#121924] border border-[#243245] rounded-lg px-2 py-1.5 text-xs font-mono text-[#00f0ff] focus:outline-none focus:border-[#00f0ff]"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Save & Global Broadcast Button */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] text-slate-400">
                    Perubahan APY & Dompet Dev tersimpan ke Server + Firestore dan berlaku langsung untuk semua user global.
                  </div>
                  <button
                    type="button"
                    disabled={isSavingEarnConfig}
                    onClick={async () => {
                      if (!ethers.isAddress(earnConfigForm.devEvmWalletAddress)) {
                        showToast({ type: 'error', title: 'Alamat EVM Tidak Valid', message: 'Periksa alamat dompet EVM Dev.' });
                        return;
                      }
                      if (!isValidSolanaAddress(earnConfigForm.devSolanaWalletAddress)) {
                        showToast({ type: 'error', title: 'Alamat Solana Tidak Valid', message: 'Periksa alamat dompet Solana Dev.' });
                        return;
                      }
                      setIsSavingEarnConfig(true);
                      try {
                        const normalized = normalizeEarnConfig({ ...earnConfigForm, updatedAt: Date.now() });
                        await updateEarnConfig(normalized);
                        if (atomicController?.updateEarnConfigAtomic) {
                          await atomicController.updateEarnConfigAtomic(normalized).catch(() => {});
                        } else {
                          await atomicUpdateEarnConfig(normalized).catch(() => {});
                        }
                        setEarnSavedSuccess(true);
                        setTimeout(() => setEarnSavedSuccess(false), 2500);
                        showToast({
                          type: 'success',
                          title: 'Pengaturan Bunga & Earn Disimpan!',
                          message: 'APY 6 aset & Dompet Dev telah disiarkan secara global.'
                        });
                      } catch (err: any) {
                        showToast({ type: 'error', title: 'Gagal Menyimpan', message: err?.message || 'Terjadi kesalahan.' });
                      } finally {
                        setIsSavingEarnConfig(false);
                      }
                    }}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-[#00f0ff] hover:opacity-95 text-black font-extrabold text-xs shadow-lg flex items-center gap-2 transition-all disabled:opacity-50"
                  >
                    {isSavingEarnConfig ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Menyimpan & Menyiarkan...</span>
                      </>
                    ) : earnSavedSuccess ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Tersimpan Secara Global!</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Simpan & Siarkan Pengaturan Earn</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Global Staking Monitoring & Inflow to Dev Wallet */}
              <div className="bg-[#111722] border border-[#1f2938] rounded-3xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1d2636] pb-2.5">
                  <div>
                    <h4 className="text-xs font-extrabold text-white">
                      Monitoring Dana Staking Global Masuk ke Dompet Dev
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Total posisi aktif: {(earnPositions || []).filter(p => p.status === 'active').length} · Total riwayat: {(earnPositions || []).length}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 bg-[#0b1017] p-1 rounded-xl border border-[#1f2938] text-[11px] font-bold">
                    {(['all', 'active', 'unstaked'] as const).map(f => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setEarnPosFilter(f)}
                        className={`px-2.5 py-1 rounded-lg transition-colors ${
                          earnPosFilter === f ? 'bg-[#00f0ff] text-black' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {f === 'all' ? 'Semua' : f === 'active' ? 'Aktif' : 'Selesai'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Per-asset TVL summary */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {EARN_SUPPORTED_ASSETS.map(sym => {
                    const activeForSym = (earnPositions || []).filter(p => p.symbol === sym && p.status === 'active');
                    const totalAmt = activeForSym.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
                    return (
                      <div key={sym} className="bg-[#0b1017] border border-[#1c2635] rounded-xl p-2.5">
                        <div className="text-[10px] font-bold text-slate-400">{sym} ({activeForSym.length})</div>
                        <div className="text-xs font-black font-mono text-emerald-400 truncate mt-0.5">
                          {formatEarnAssetAmount(totalAmt, sym)}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Positions List */}
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {(earnPositions || [])
                    .filter(p => earnPosFilter === 'all' || p.status === earnPosFilter)
                    .map(pos => (
                      <div
                        key={pos.id}
                        className="bg-[#0b1017] border border-[#1c2635] rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="font-extrabold text-white flex items-center gap-2">
                            <span>{formatEarnAssetAmount(pos.amount, pos.symbol)}</span>
                            <span className="text-[10px] font-mono text-emerald-400">{pos.apyPercent}% APY</span>
                            <span className="text-[10px] font-mono text-slate-400">
                              {pos.settlementType === 'onchain' ? 'On-Chain' : 'Vault Ledger'}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 truncate">
                            User: {pos.userAddress} → Dev: {pos.devWalletAddress}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`text-[10px] font-bold ${pos.status === 'active' ? 'text-emerald-400' : 'text-slate-500'}`}>
                            {pos.status === 'active' ? 'Aktif' : 'Unstaked'}
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!confirm(`Hapus catatan staking ${pos.id}?`)) return;
                              await adminFetch(`/api/admin/earn/position/${pos.id}`, { method: 'DELETE' }).catch(() => {});
                              await fetchServerEarnData?.();
                            }}
                            className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20"
                            title="Hapus Posisi"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  {(earnPositions || []).filter(p => earnPosFilter === 'all' || p.status === earnPosFilter).length === 0 && (
                    <div className="text-center py-6 text-xs text-slate-500">
                      Belum ada transaksi staking pada filter ini.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB: Pinjaman / Crypto Loan Configuration & Monitoring */}
          {activeTab === 'pinjaman_loan' && (
            <div className="space-y-4">
              <div className="bg-[#111722] border border-[#1f2938] rounded-3xl p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1d2636] pb-3">
                  <div>
                    <h3 className="text-sm font-black text-white flex items-center gap-2">
                      <Landmark className="w-4 h-4 text-amber-400" />
                      Kontrol Pinjaman Kripto Global (Crypto Loan Vault)
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Atur APR pinjaman USDT/USDC/IDR, batas LTV & Likuidasi, aset jaminan, dan dompet Dev Escrow penerima jaminan.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setLoanConfigForm((prev) => ({ ...prev, enabled: !prev.enabled }))
                    }
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-all ${
                      loanConfigForm.enabled
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                        : 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                    }`}
                  >
                    {loanConfigForm.enabled ? 'Layanan Loan: AKTIF' : 'Layanan Loan: NONAKTIF'}
                  </button>
                </div>

                {/* Global Mode Toggles */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-center justify-between p-3 rounded-2xl bg-[#0b1017] border border-[#1c2635] cursor-pointer">
                    <div>
                      <div className="text-xs font-bold text-white">Pencairan Otomatis (Instant Loan)</div>
                      <div className="text-[10px] text-slate-400">
                        Jika aktif, pinjaman langsung cair ke saldo user saat jaminan dikunci.
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={loanConfigForm.autoApproveInstantLoan}
                      onChange={(e) =>
                        setLoanConfigForm((prev) => ({
                          ...prev,
                          autoApproveInstantLoan: e.target.checked
                        }))
                      }
                      className="w-4 h-4 accent-[#00f0ff]"
                    />
                  </label>

                  <label className="flex items-center justify-between p-3 rounded-2xl bg-[#0b1017] border border-[#1c2635] cursor-pointer">
                    <div>
                      <div className="text-xs font-bold text-white">Auto Routing Jaminan On-Chain</div>
                      <div className="text-[10px] text-slate-400">
                        Kirim jaminan asli on-chain ke Dompet Dev jika saldo blockchain tersedia.
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={loanConfigForm.autoRouteOnChainWhenAvailable}
                      onChange={(e) =>
                        setLoanConfigForm((prev) => ({
                          ...prev,
                          autoRouteOnChainWhenAvailable: e.target.checked
                        }))
                      }
                      className="w-4 h-4 accent-[#00f0ff]"
                    />
                  </label>
                </div>

                {/* Dev Escrow Wallets */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300">
                      Dompet Dev Escrow (EVM)
                    </label>
                    <input
                      type="text"
                      value={loanConfigForm.devCollateralEvmWallet}
                      onChange={(e) =>
                        setLoanConfigForm((prev) => ({
                          ...prev,
                          devCollateralEvmWallet: e.target.value.trim()
                        }))
                      }
                      placeholder="0x..."
                      className="w-full bg-[#0b1017] border border-[#243044] focus:border-[#00f0ff] rounded-xl px-3 py-2 text-xs font-mono text-white outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-slate-300">
                        Dompet Dev Escrow (Solana)
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const derived = deriveSolanaAddress(loanConfigForm.devCollateralEvmWallet || activeAccount?.address || '');
                          setLoanConfigForm((prev) => ({ ...prev, devCollateralSolanaWallet: derived }));
                        }}
                        className="text-[10px] font-bold text-[#00f0ff] hover:underline"
                      >
                        Auto-Derive SOL
                      </button>
                    </div>
                    <input
                      type="text"
                      value={loanConfigForm.devCollateralSolanaWallet}
                      onChange={(e) =>
                        setLoanConfigForm((prev) => ({
                          ...prev,
                          devCollateralSolanaWallet: e.target.value.trim()
                        }))
                      }
                      placeholder="Alamat Solana Dev"
                      className="w-full bg-[#0b1017] border border-[#243044] focus:border-[#00f0ff] rounded-xl px-3 py-2 text-xs font-mono text-white outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300">
                      Label Kas Likuiditas IDR
                    </label>
                    <input
                      type="text"
                      value={loanConfigForm.devIdrTreasuryLabel || ''}
                      onChange={(e) =>
                        setLoanConfigForm((prev) => ({
                          ...prev,
                          devIdrTreasuryLabel: e.target.value
                        }))
                      }
                      className="w-full bg-[#0b1017] border border-[#243044] focus:border-[#00f0ff] rounded-xl px-3 py-2 text-xs text-white outline-none"
                    />
                  </div>
                </div>

                {/* Risk LTV Thresholds */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400">Max Initial LTV (%)</label>
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      value={loanConfigForm.initialMaxLtvPercent}
                      onChange={(e) =>
                        setLoanConfigForm((prev) => ({
                          ...prev,
                          initialMaxLtvPercent: e.target.value === '' ? 0 : Number(e.target.value)
                        }))
                      }
                      className="w-full bg-[#0b1017] border border-[#243044] rounded-xl px-3 py-2 text-xs font-mono font-bold text-[#00f0ff] outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400">Margin Call LTV (%)</label>
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      value={loanConfigForm.marginCallLtvPercent}
                      onChange={(e) =>
                        setLoanConfigForm((prev) => ({
                          ...prev,
                          marginCallLtvPercent: e.target.value === '' ? 0 : Number(e.target.value)
                        }))
                      }
                      className="w-full bg-[#0b1017] border border-[#243044] rounded-xl px-3 py-2 text-xs font-mono font-bold text-amber-300 outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400">Liquidation LTV (%)</label>
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      value={loanConfigForm.liquidationLtvPercent}
                      onChange={(e) =>
                        setLoanConfigForm((prev) => ({
                          ...prev,
                          liquidationLtvPercent: e.target.value === '' ? 0 : Number(e.target.value)
                        }))
                      }
                      className="w-full bg-[#0b1017] border border-[#243044] rounded-xl px-3 py-2 text-xs font-mono font-bold text-rose-400 outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400">Penalti Likuidasi (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={loanConfigForm.liquidationPenaltyPercent}
                      onChange={(e) =>
                        setLoanConfigForm((prev) => ({
                          ...prev,
                          liquidationPenaltyPercent: e.target.value === '' ? 0 : Number(e.target.value)
                        }))
                      }
                      className="w-full bg-[#0b1017] border border-[#243044] rounded-xl px-3 py-2 text-xs font-mono font-bold text-white outline-none"
                    />
                  </div>
                </div>

                {/* Borrow Assets APR & Limits */}
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-white">Pengaturan Aset Pinjaman (USDT, USDC, IDR)</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {LOAN_BORROW_ASSETS.map((sym: LoanBorrowSymbol) => {
                      const b = loanConfigForm.borrowAssets[sym];
                      return (
                        <div key={sym} className="bg-[#0b1017] border border-[#1f2938] rounded-2xl p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-white">{sym}</span>
                            <label className="flex items-center gap-1.5 text-[10px] font-bold text-slate-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={b.enabled}
                                onChange={(e) =>
                                  setLoanConfigForm((prev) => ({
                                    ...prev,
                                    borrowAssets: {
                                      ...prev.borrowAssets,
                                      [sym]: { ...prev.borrowAssets[sym], enabled: e.target.checked }
                                    }
                                  }))
                                }
                                className="accent-[#00f0ff]"
                              />
                              <span>Aktif</span>
                            </label>
                          </div>
                          <div className="space-y-1.5 text-[10px]">
                            <div>
                              <span className="text-slate-400">Bunga APR (% / tahun)</span>
                              <input
                                type="number"
                                step="0.1"
                                value={b.aprPercent}
                                onChange={(e) =>
                                  setLoanConfigForm((prev) => ({
                                    ...prev,
                                    borrowAssets: {
                                      ...prev.borrowAssets,
                                      [sym]: { ...prev.borrowAssets[sym], aprPercent: Number(e.target.value) }
                                    }
                                  }))
                                }
                                className="w-full mt-0.5 bg-[#121925] border border-[#243044] rounded-lg px-2 py-1.5 text-xs font-mono font-bold text-emerald-400 outline-none"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                              <div>
                                <span className="text-slate-400">Min</span>
                                <input
                                  type="number"
                                  value={b.minBorrow}
                                  onChange={(e) =>
                                    setLoanConfigForm((prev) => ({
                                      ...prev,
                                      borrowAssets: {
                                        ...prev.borrowAssets,
                                        [sym]: { ...prev.borrowAssets[sym], minBorrow: Number(e.target.value) }
                                      }
                                    }))
                                  }
                                  className="w-full mt-0.5 bg-[#121925] border border-[#243044] rounded-lg px-2 py-1 text-[11px] font-mono text-white outline-none"
                                />
                              </div>
                              <div>
                                <span className="text-slate-400">Max</span>
                                <input
                                  type="number"
                                  value={b.maxBorrow}
                                  onChange={(e) =>
                                    setLoanConfigForm((prev) => ({
                                      ...prev,
                                      borrowAssets: {
                                        ...prev.borrowAssets,
                                        [sym]: { ...prev.borrowAssets[sym], maxBorrow: Number(e.target.value) }
                                      }
                                    }))
                                  }
                                  className="w-full mt-0.5 bg-[#121925] border border-[#243044] rounded-lg px-2 py-1 text-[11px] font-mono text-white outline-none"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Collateral Assets Toggle & Max LTV */}
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-white">Pengaturan Aset Jaminan (BTC, ETH, BNB, SOL, BROCK, USDT, USDC, IDR)</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {LOAN_COLLATERAL_ASSETS.map((sym: LoanCollateralSymbol) => {
                      const c = loanConfigForm.collateralAssets[sym];
                      return (
                        <div key={sym} className="bg-[#0b1017] border border-[#1f2938] rounded-2xl p-2.5 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-amber-300">{sym}</span>
                            <input
                              type="checkbox"
                              checked={c.enabled}
                              onChange={(e) =>
                                setLoanConfigForm((prev) => ({
                                  ...prev,
                                  collateralAssets: {
                                    ...prev.collateralAssets,
                                    [sym]: { ...prev.collateralAssets[sym], enabled: e.target.checked }
                                  }
                                }))
                              }
                              className="accent-[#00f0ff]"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400">Max LTV (%)</span>
                            <input
                              type="number"
                              min={1}
                              max={1000}
                              value={c.maxLtvPercent}
                              onChange={(e) =>
                                setLoanConfigForm((prev) => ({
                                  ...prev,
                                  collateralAssets: {
                                    ...prev.collateralAssets,
                                    [sym]: { ...prev.collateralAssets[sym], maxLtvPercent: e.target.value === '' ? 0 : Number(e.target.value) }
                                  }
                                }))
                              }
                              className="w-full mt-0.5 bg-[#121925] border border-[#243044] rounded-lg px-2 py-1 text-xs font-mono font-bold text-white outline-none"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Save Button */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] text-slate-400">
                    Semua pengaturan LTV, APR & Escrow langsung tersinkron ke Firestore dan seluruh pengguna.
                  </div>
                  <button
                    type="button"
                    disabled={isSavingLoanConfig}
                    onClick={async () => {
                      if (!ethers.isAddress(loanConfigForm.devCollateralEvmWallet)) {
                        showToast({ type: 'error', title: 'Alamat EVM Tidak Valid', message: 'Periksa alamat Escrow EVM Dev.' });
                        return;
                      }
                      if (!isValidSolanaAddress(loanConfigForm.devCollateralSolanaWallet)) {
                        showToast({ type: 'error', title: 'Alamat Solana Tidak Valid', message: 'Periksa alamat Escrow Solana Dev.' });
                        return;
                      }
                      setIsSavingLoanConfig(true);
                      try {
                        const normalized = normalizeLoanConfig({ ...loanConfigForm, updatedAt: Date.now() });
                        setLoanConfigForm(normalized);
                        await updateLoanConfig(normalized);
                        if (atomicController?.updateLoanConfigAtomic) {
                          await atomicController.updateLoanConfigAtomic(normalized).catch(() => {});
                        } else {
                          await atomicUpdateLoanConfig(normalized).catch(() => {});
                        }
                        setLoanSavedSuccess(true);
                        setTimeout(() => setLoanSavedSuccess(false), 2500);
                        showToast({
                          type: 'success',
                          title: 'Pengaturan Pinjaman Disimpan!',
                          message: 'Parameter APR, LTV, dan Escrow Pinjaman telah disiarkan secara global.'
                        });
                      } catch (err: any) {
                        showToast({ type: 'error', title: 'Gagal Menyimpan', message: err?.message || 'Terjadi kesalahan.' });
                      } finally {
                        setIsSavingLoanConfig(false);
                      }
                    }}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-[#00f0ff] hover:opacity-95 text-black font-extrabold text-xs shadow-lg flex items-center gap-2 transition-all disabled:opacity-50"
                  >
                    {isSavingLoanConfig ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Menyimpan & Menyiarkan...</span>
                      </>
                    ) : loanSavedSuccess ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Tersimpan Secara Global!</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Simpan & Siarkan Pengaturan Loan</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Global Loans Monitoring & Approval/Liquidation Controls */}
              <div className="bg-[#111722] border border-[#1f2938] rounded-3xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1d2636] pb-2.5">
                  <div>
                    <h4 className="text-xs font-extrabold text-white">
                      Monitoring Pinjaman Kripto Global
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Menunggu Persetujuan: {(loanPositions || []).filter(p => p.status === 'pending_approval').length} · Aktif: {(loanPositions || []).filter(p => p.status === 'active').length} · Total: {(loanPositions || []).length}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1 bg-[#0b1017] p-1 rounded-xl border border-[#1f2938] text-[10px] font-bold">
                    {(['all', 'pending_approval', 'active', 'repaid', 'liquidated'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setLoanPosFilter(f)}
                        className={`px-2 py-1 rounded-lg transition-colors ${
                          loanPosFilter === f ? 'bg-[#00f0ff] text-black' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {f === 'all'
                          ? 'Semua'
                          : f === 'pending_approval'
                          ? 'Pending'
                          : f === 'active'
                          ? 'Aktif'
                          : f === 'repaid'
                          ? 'Lunas'
                          : 'Likuidasi'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {(loanPositions || [])
                    .filter((p) => loanPosFilter === 'all' || p.status === loanPosFilter)
                    .map((pos) => {
                      const curColPrice = getLoanAssetPriceUsd(pos.collateralSymbol);
                      const metrics = calculateLiveLoanMetrics(
                        pos,
                        curColPrice,
                        Number(qrisConfig?.exchangeRateIdrPerUsd) || 16350
                      );
                      return (
                        <div
                          key={pos.id}
                          className="bg-[#0b1017] border border-[#1c2635] rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="font-extrabold text-white flex items-center gap-2 flex-wrap">
                              <span className="text-amber-300">
                                {formatLoanAmount(pos.collateralAmount, pos.collateralSymbol)}
                              </span>
                              <span className="text-slate-500">→</span>
                              <span className="text-[#00f0ff]">
                                {formatLoanAmount(pos.principalAmount, pos.borrowSymbol)}
                              </span>
                              <span className="text-[10px] font-mono text-slate-400">
                                LTV {metrics.currentLtvPercent.toFixed(1)}% · APR {pos.aprPercent}%
                              </span>
                            </div>
                            <div className="text-[10px] font-mono text-slate-400 truncate">
                              User: {pos.userAddress} · Escrow: {pos.devCollateralWallet}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                            {pos.status === 'pending_approval' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => adminProcessLoanAction(pos.id, 'approve')}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-400/30 text-[10px] font-extrabold"
                                >
                                  Setujui & Cairkan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => adminProcessLoanAction(pos.id, 'reject')}
                                  className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-400/30 text-[10px] font-extrabold"
                                >
                                  Tolak
                                </button>
                              </>
                            )}
                            {pos.status === 'active' && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (!confirm(`Likuidasi jaminan ${pos.collateralAmount} ${pos.collateralSymbol} pada pinjaman ${pos.id}?`)) return;
                                  adminProcessLoanAction(pos.id, 'liquidate', 'Dilikuidasi oleh Admin');
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-400/30 text-[10px] font-extrabold"
                              >
                                Likuidasi
                              </button>
                            )}
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                pos.status === 'active'
                                  ? 'text-emerald-400 bg-emerald-500/10'
                                  : pos.status === 'pending_approval'
                                  ? 'text-amber-300 bg-amber-500/10'
                                  : pos.status === 'repaid'
                                  ? 'text-cyan-300 bg-cyan-500/10'
                                  : 'text-rose-400 bg-rose-500/10'
                              }`}
                            >
                              {pos.status}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                if (!confirm(`Hapus catatan pinjaman ${pos.id}?`)) return;
                                adminProcessLoanAction(pos.id, 'delete');
                              }}
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20"
                              title="Hapus Pinjaman"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  {(loanPositions || []).filter((p) => loanPosFilter === 'all' || p.status === loanPosFilter).length === 0 && (
                    <div className="text-center py-6 text-xs text-slate-500">
                      Belum ada riwayat pinjaman pada filter ini.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB: Market Saham Global US & Indonesia IDX */}
          {activeTab === 'stock_market' && (
            <AdminStockMarketTab onToast={showToast} />
          )}

          {/* TAB: Market Futures Global & Manual */}
          {activeTab === 'futures_market' && (
            <AdminFuturesMarketTab
              futuresConfig={futuresConfig}
              onUpdateFuturesConfig={updateFuturesConfig}
              atomicController={atomicController}
              onToast={showToast}
            />
          )}

          {/* Modal Popup: Atur Harga Token Semau Developer / Admin */}
          {priceEditorModal && (
            <div className="fixed inset-0 z-60 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
              <div className="w-full max-w-md bg-[#161e2b] border border-[#283549] rounded-2xl p-5 space-y-4 shadow-2xl animate-scale-in">
                <div className="flex items-center justify-between border-b border-[#222d3d] pb-3">
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-[#00f0ff]" />
                    <div>
                      <h4 className="text-sm font-bold text-white">Atur Harga Token</h4>
                      <span className="text-xs text-[#00f0ff] font-mono font-bold">
                        ${priceEditorModal.symbol} {priceEditorModal.name ? `(${priceEditorModal.name})` : ''}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => setPriceEditorModal(null)}
                    className="w-7 h-7 rounded-full bg-[#212c3d] hover:bg-[#2c3a50] text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Harga Pasar Baru ($ USD)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={priceEditorNewPrice}
                      onChange={e => setPriceEditorNewPrice(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-sm font-bold font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                      autoFocus
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Perubahan 24 Jam (% Delta)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={priceEditorNewChange}
                      onChange={e => setPriceEditorNewChange(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-[#0d121a] border border-[#212c3d] rounded-xl py-2 px-3 text-sm font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  {/* Quick Presets */}
                  <div className="space-y-1.5 pt-1">
                    <label className="block text-[10px] font-semibold text-slate-400">
                      Pilihan Cepat (Presets):
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPriceEditorNewPrice('0');
                          setPriceEditorNewChange('0');
                        }}
                        className="py-1.5 px-2 bg-[#212c3d] hover:bg-[#2c3a50] text-slate-200 text-[11px] font-bold rounded-lg transition-colors text-center"
                      >
                        $0.00 (Unlisted)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPriceEditorNewPrice('0.0001');
                          setPriceEditorNewChange('15.5');
                        }}
                        className="py-1.5 px-2 bg-[#212c3d] hover:bg-[#2c3a50] text-slate-200 text-[11px] font-bold rounded-lg transition-colors text-center"
                      >
                        $0.0001 (Meme)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPriceEditorNewPrice('1.00');
                          setPriceEditorNewChange('0.01');
                        }}
                        className="py-1.5 px-2 bg-[#212c3d] hover:bg-[#2c3a50] text-slate-200 text-[11px] font-bold rounded-lg transition-colors text-center"
                      >
                        $1.00 (Stable)
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[#222d3d]">
                  <button
                    type="button"
                    onClick={() => handleResetPriceOverride(priceEditorModal.symbol)}
                    className="px-3 py-2 bg-[#212c3d] hover:bg-[#2c3a50] text-slate-400 hover:text-white text-xs font-semibold rounded-xl transition-colors"
                  >
                    Reset Default
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPriceOverride(priceEditorModal.symbol, priceEditorNewPrice, priceEditorNewChange)}
                    className="flex-1 py-2 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow-lg shadow-[#00f0ff]/20 transition-all flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    Simpan Harga Baru
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Reject Presale Listing Modal Popup */}
          {rejectPresaleModal && (
            <div className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="w-full max-w-md bg-[#161e2b] border border-[#283549] rounded-2xl p-5 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-[#222d3d] pb-3">
                  <div className="flex items-center gap-2">
                    <XCircle className="w-5 h-5 text-rose-400" />
                    <div>
                      <h4 className="text-sm font-bold text-white">Tolak Pengajuan Presale</h4>
                      <span className="text-xs text-rose-300 font-medium">
                        ${rejectPresaleModal.tokenSymbol} ({rejectPresaleModal.tokenName})
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => setRejectPresaleModal(null)}
                    className="p-1 rounded-lg text-slate-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-slate-300">
                  Pilih atau tuliskan alasan penolakan presale listing. Pengaju token akan melihat status ditolak ini di wallet:
                </p>

                {/* Quick Presets */}
                <div className="space-y-1.5">
                  <span className="text-[10px] text-slate-400 font-semibold uppercase">Pilihan Alasan Cepat:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Smart contract token tidak lolos audit keamanan',
                      'Total supply atau alokasi presale tidak valid',
                      'Bukti pembayaran on-chain dev fee tidak terkonfirmasi',
                      'Informasi atau metadata token tidak lengkap / mencurigakan'
                    ].map(preset => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setRejectPresaleReason(preset)}
                        className={`text-[11px] text-left px-2.5 py-1 rounded-lg border transition-all ${
                          rejectPresaleReason === preset
                            ? 'bg-rose-500/20 border-rose-500/50 text-rose-200'
                            : 'bg-[#0d121a] border-[#222d3d] text-slate-400 hover:text-white'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Alasan Lengkap Penolakan:</label>
                  <textarea
                    rows={3}
                    value={rejectPresaleReason}
                    onChange={e => setRejectPresaleReason(e.target.value)}
                    placeholder="Tuliskan catatan penolakan..."
                    className="w-full bg-[#0d121a] border border-[#222d3d] rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    onClick={handleConfirmRejectPresale}
                    className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs rounded-xl shadow-lg shadow-rose-500/20 transition-all active:scale-98"
                  >
                    Konfirmasi Tolak Listing
                  </button>
                  <button
                    onClick={() => setRejectPresaleModal(null)}
                    className="px-4 py-2.5 bg-[#1d2736] hover:bg-[#283548] text-slate-300 text-xs font-semibold rounded-xl transition-all"
                  >
                    Batal
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};
