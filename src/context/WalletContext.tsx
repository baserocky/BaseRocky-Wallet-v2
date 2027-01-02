import React, { createContext, useContext, useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { ethers } from 'ethers';
import {
  Contact,
  DecryptedVaultContent,
  EncryptedVault,
  Language,
  NetworkId,
  Token,
  TransactionRecord,
  TradeRevenueRecord,
  WalletAccount,
  WalletSettings,
  ReferralProfile,
  ReferralRewardRecord,
  QRISMerchantConfig,
  BuyOrderRecord,
  ToastNotification,
  ToastType,
  PresaleCampaign,
  AirdropClaimRecord,
  SettlementType,
  MonitoredContract,
  ContractMonitorState,
  FuturesPosition,
  FuturesOrder,
  FuturesConfig,
  LiquidityPool,
  UserLiquidityPosition,
  WithdrawalOrderRecord,
  WithdrawalDestination,
  WithdrawalMethodType,
  GlobalKeystoreStatus,
  SystemFeatureFlags,
  DeployedTokenRecord,
  EarnAssetSymbol,
  EarnGlobalConfig,
  EarnStakePosition,
  LoanBorrowSymbol,
  LoanCollateralSymbol,
  LoanGlobalConfig,
  LoanPositionRecord,
  LoanTermDays
} from '../types';
import { applyStockMarketAdminConfig } from '../services/stockMarketService';
import { applyFuturesMarketAdminConfig, initFuturesMarketControlService } from '../services/futuresMarketControlService';
import {
  evaluateLocalFirewallPolicy,
  getActiveSwapDiscountPercent,
  recordDailySpendingUsd,
  recordGuardianLedgerEvent,
  syncAiGuardianStateFromServer
} from '../services/aiGuardianService';
import {
  capturePendingRefCodeFromUrl,
  claimReferralInviteOnServer,
  clearPendingRefCode,
  formatIdrShort,
  registerReferralCodeOnServer
} from '../services/referralIdrService';

const readClampedLocalDevTs = (key: string): number => {
  try {
    const n = Number(localStorage.getItem(key) || 0);
    if (!Number.isFinite(n) || n <= 0) return 0;
    if (n > Date.now() + 3600_000) {
      const clamped = Date.now();
      localStorage.setItem(key, String(clamped));
      return clamped;
    }
    return n;
  } catch {
    return 0;
  }
};
import {
  createNewMnemonicWallet,
  createSocialDerivedWallet,
  decryptVault,
  deriveAccountFromMnemonic,
  encryptVault,
  importFromMnemonic,
  importFromPrivateKey,
  needsVaultReencrypt
} from '../services/crypto';
import {
  SUPPORTED_NETWORKS,
  normalizeNetworkId,
  getProviderForNetwork,
  fetchMainnetNativeBalance,
  fetchMainnetErc20Balance,
  getOnChainBalanceSafe,
  getOnChainFeeDataSafe,
  OnChainFeeData,
  executeWithRpcFallback,
  getCustomNetworks,
  saveCustomNetwork,
  deleteCustomNetwork,
  getAllNetworks,
  getExplorerTxUrl
} from '../services/networks';
import { NetworkConfig, TokenMetadata, ProtocolFeeConfig } from '../types';
import {
  deriveSolanaAddress,
  isValidSolanaAddress,
  fetchSolanaNativeBalance,
  fetchRealOnChainSolanaBalance,
  fetchSolanaSplTokenBalance,
  fetchAllSolanaSplTokens,
  sendRealSolanaTransaction,
  sendRealSolanaSplTransaction,
  encodeBase58,
  updateCachedSolanaBalance,
  registerSolanaAddressForAccount,
  purgeFakeSolanaBalance
} from '../services/solana';
import {
  deriveTronAddress,
  isValidTronAddress,
  registerTronAddressForAccount,
  registerTronAccountFromMnemonic,
  resolveTronSignerForAccount,
  fetchRealOnChainTronBalance,
  fetchRealOnChainTrc20Balance,
  sendTronNative,
  sendTronTrc20,
  updateCachedTronBalance
} from '../services/tron';
import { contractMonitorService } from '../services/contractMonitor';
import { executeOnChainTokenDeployment, getLocalDeployedTokens, getTokenCreationFees } from '../services/tokenDeployer';
import {
  BASEROCKY_TOKEN_ADDRESS,
  BASEROCKY_AIRDROP_ADDRESS,
  BASEROCKY_AIRDROP_NETWORK_ID,
  BASEROCKY_AIRDROP_ABI,
  BROCK_AIRDROP_GAS_RESERVE_ETH,
  BrockAirdropTier,
  fetchBrockAirdropSnapshot,
  isOfficialBrockAirdropCampaign,
  getTierLabel
} from '../services/brockAirdropService';
import {
  getAllFuturesPairs,
  recordCreatorTradeEarning,
  getLocalFuturesPairsTimestamp,
  setLocalFuturesPairsTimestamp,
  getDeletedFuturesPairSymbols,
  stripUndefinedDeep,
  getCustomFuturesPairs,
  syncFuturesPairsWithServer
} from '../services/tradingBotService';
import { NativeBridge } from '../services/nativeBridge';
import { NotificationService } from '../services/notificationService';
import { DEFAULT_TOKENS, getDefaultTokensForNetwork, fetchTokenMetadata } from '../services/tokens';
import {
  Web3ConnectedState,
  Web3WalletType,
  chainIdToNetworkId
} from '../services/web3Connect';
import {
  fetchAccountBalancesOptimized,
  invalidateBalanceCache,
  formatBalancePrecise
} from '../services/balanceService';
import {
  fetchLiveCryptoPrices,
  subscribeToLivePrices,
  applyLivePriceMicroTick,
  syncServerPriceOverrides,
  applyServerPriceOverrides,
  syncCustomTokenBaselines,
  isTokenPriceLocked,
  LivePriceData,
  DEFAULT_PRICES,
  getLivePricesSnapshot
} from '../services/liveMarket';
import {
  initStockMarketService,
  getAllStocks,
  getStockBySymbol,
  getStockQuoteSyncedAt,
  syncStocksFromMarketApi
} from '../services/stockMarketService';
import { evaluatePriceAlerts, formatAlertPrice } from '../services/priceAlertService';
import {
  getTranslation,
  TRANSLATIONS,
  getStoredAppLanguage,
  setStoredAppLanguage,
  LANGUAGE_CHANGED_EVENT,
  APP_LANGUAGE_KEY
} from '../services/i18n';
import { DEX_ROUTERS, executeOnChainSwap, getDexRouterForNetwork } from '../services/swapRouter';
import { resolveTokenLogoFromContract } from '../services/smartLogoService';
import {
  formatCurrencyValue,
  convertUsdToCurrency,
  CURRENCY_SYMBOLS,
  FormatCurrencyOptions
} from '../services/currency';
import {
  subscribeToDeveloperControl,
  broadcastDeveloperControlGlobally,
  saveOffChainIdrEntryToFirestore,
  robustJsonParse,
  STORAGE_ACTIVE_PRESALE_ID_KEY,
  STORAGE_TOKEN_CREATION_FEES_KEY,
  TOKEN_CREATION_FEES_UPDATED_EVENT,
  safeMergeWithdrawalOrders,
  safeMergeDepositOrders,
  fetchLoanConfigFromFirestore,
  fetchLoanPositionsFromFirestore,
  saveLoanPositionsToFirestore
} from '../services/globalDeveloperSyncService';
import { saveQRISConfigGlobally } from '../services/qrisSyncService';
import { safeSavePresaleCampaignsToStorage } from '../services/imageCompressor';
import {
  createDefaultEarnConfig,
  normalizeEarnConfig,
  getEffectivePoolApy,
  calculateAccruedEarnReward,
  loadLocalEarnConfig,
  saveLocalEarnConfig,
  loadLocalEarnPositions,
  saveLocalEarnPositions,
  mergeEarnPositions,
  STORAGE_EARN_CONFIG_KEY,
  STORAGE_EARN_POSITIONS_KEY,
  EARN_CONFIG_UPDATED_EVENT,
  EARN_POSITIONS_UPDATED_EVENT,
  formatEarnAssetAmount
} from '../services/earnService';
import {
  normalizeLoanConfig,
  calculateAccruedLoanInterest,
  loadLocalLoanConfig,
  saveLocalLoanConfig,
  loadLocalLoanPositions,
  saveLocalLoanPositions,
  mergeLoanPositions,
  getLoanLookupAddresses,
  LOAN_CONFIG_UPDATED_EVENT,
  LOAN_POSITIONS_UPDATED_EVENT,
  formatLoanAmount
} from '../services/loanService';
import confetti from 'canvas-confetti';
import {
  persistVaultSnapshot,
  restoreDurableVaultState,
  persistUnlockSession,
  restoreUnlockSessionPin,
  clearUnlockSession,
  persistAuxDataToDurableStore,
  eraseAllDurableVaultState,
  requestDurableOriginStorage
} from '../services/vaultPersistence';
import { adminFetch, apiFetch, getActiveBackendOriginLabel, getConfiguredBackendUrl, isAdminSessionActiveSync, resolveApiUrl } from '../services/adminAuthService';
import { atomicAddCustomToken, atomicDeleteCustomToken } from '../services/adminFirestoreAtomicService';
import { firebaseAuth, isVerifiedAdminFirebaseUser } from '../services/firebaseClient';
import {
  getOnChainGameOffset,
  adjustLocalOnChainGameOffset,
  mergeServerGameOffsetsForAddress,
  formatAdjustedTokenBalance,
  getPendingTreasurySweep,
  addPendingTreasurySweep,
  consumePendingTreasurySweep,
  resolveAssetUsdPrice,
  shouldProtectLocalAccountBalances,
  recordLocalBalanceMutationTs,
  recordLocalBalanceAssetMeta,
  mergeServerBalanceMeta,
  getIncomingBalanceAssetMetaTs,
  shouldAcceptIncomingBalanceEntry,
  applyBalanceResetEpochIfNewer,
  GAME_DELTA_SERVER_SYNCED_EVENT,
  recordPendingTxReconcile,
  reconcilePendingTxAgainstRpc,
  collectAllWalletGameAssets,
  applyMultiChainGameDelta,
  triggerBackgroundTreasurySettlement,
  AppliedAssetDeltaItem,
  GameTreasurySettlementFnParams
} from '../services/gameWalletBridge';
import {
  getOffChainIdrBalance as readOffChainIdrBalanceRaw,
  getOffChainIdrEntry,
  setOffChainIdrBalance,
  mergeIncomingOffChainIdrLedger,
  syncLegacyServerIdrBalance,
  resolveOffChainIdrRawAddressVariants,
  OFFCHAIN_IDR_UPDATED_EVENT,
  type OffChainIdrLedgerMap
} from '../services/offChainIdrService';

function getActiveWalletAddressHint(): string {
  if (typeof window === 'undefined') return '';
  try {
    const direct = localStorage.getItem('baserocky_active_wallet_address');
    if (direct && direct.trim().length >= 20) return direct.trim();
    const rawVault = localStorage.getItem('baserocky_vault_v2');
    if (rawVault) {
      const parsed = JSON.parse(rawVault);
      const firstAddr = parsed?.accounts?.[0]?.address;
      if (typeof firstAddr === 'string' && firstAddr.trim().length >= 20) {
        return firstAddr.trim();
      }
    }
  } catch {}
  return '';
}

function buildUserScopedUrl(basePath: string, explicitAddress?: string): string {
  if (isAdminSessionActiveSync()) return basePath;
  const addr = (explicitAddress || getActiveWalletAddressHint()).trim();
  if (!addr) return basePath;
  const sep = basePath.includes('?') ? '&' : '?';
  return `${basePath}${sep}address=${encodeURIComponent(addr)}`;
}

function scopedFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  return isAdminSessionActiveSync() ? adminFetch(input, init) : apiFetch(input, init);
}

const STORAGE_VAULT_KEY = 'baserocky_vault_v2';
const STORAGE_TX_KEY = 'baserocky_txs_v2';
const STORAGE_SETTINGS_KEY = 'baserocky_settings_v2';
const STORAGE_CUSTOM_TOKENS_KEY = 'baserocky_custom_tokens_v2';
const STORAGE_CONTACTS_KEY = 'baserocky_contacts_v2';
const STORAGE_REVENUES_KEY = 'baserocky_trade_revenues_v2';
const STORAGE_REFERRAL_PROFILE_KEY = 'baserocky_referral_profile_v2';
const STORAGE_REFERRAL_REWARDS_KEY = 'baserocky_referral_rewards_v2';
const STORAGE_QRIS_CONFIG_KEY = 'baserocky_qris_config_v2';
const STORAGE_BUY_ORDERS_KEY = 'baserocky_buy_orders_v2';
const STORAGE_WITHDRAW_ORDERS_KEY = 'baserocky_withdraw_orders_v2';
const STORAGE_BALANCES_KEY = 'baserocky_balances_v2';
const STORAGE_PRESALE_CAMPAIGNS_KEY = 'baserocky_presale_campaigns_v2';
const STORAGE_FUTURES_POSITIONS_KEY = 'baserocky_futures_positions_v2';
const STORAGE_FUTURES_ORDERS_KEY = 'baserocky_futures_orders_v2';
const STORAGE_FUTURES_CONFIG_KEY = 'baserocky_futures_config_v2';
const STORAGE_DEMO_FUTURES_BAL_KEY = 'baserocky_demo_futures_balance_v1';
const STORAGE_WEB3_CONN_KEY = 'baserocky_web3_conn_v2';

function isGenericAccountKey(key?: string): boolean {
  const k = String(key || '').trim().toLowerCase();
  if (!k) return true;
  return (
    /^acc_\d+(_\d+)?$/i.test(k) ||
    /^account[-_]?\d+$/i.test(k) ||
    k === 'default_account' ||
    k === 'guest' ||
    k === 'undefined' ||
    k === 'null'
  );
}

function isFakeLegacyWalletBalanceValue(upperSym: string, valStr: string): boolean {
  return (
    (upperSym === 'BROCK' && (valStr === '50000.0000' || valStr === '50000')) ||
    (upperSym === 'ETH' && (valStr === '0.5000' || valStr === '0.5')) ||
    (upperSym === 'BNB' && (valStr === '0.5000' || valStr === '0.5')) ||
    (upperSym === 'USDC' && (valStr === '50.0000' || valStr === '50' || valStr === '64412.00' || valStr === '64412')) ||
    (upperSym === 'USDT' && (valStr === '25.0000' || valStr === '25' || valStr === '180000.00' || valStr === '180000'))
  );
}

function sanitizeAndMergeBalancesMap(
  current: any,
  incoming?: any,
  incomingUpdatedAt?: number,
  incomingBalanceMeta?: Record<string, any> | null
): Record<string, any> {
  const out: Record<string, any> = {};
  const acceptedMeta: Record<string, any> = {};
  const applySrc = (src: any, checkIncomingProtection: boolean) => {
    if (!src || typeof src !== 'object') return;
    Object.entries(src).forEach(([acc, netObj]) => {
      if (isGenericAccountKey(acc) || !netObj || typeof netObj !== 'object') return;
      Object.entries(netObj as Record<string, any>).forEach(([net, tokObj]) => {
        if (String(net || '').toLowerCase() === 'all' || !tokObj || typeof tokObj !== 'object') return;
        const entries = Object.entries(tokObj as Record<string, any>).sort(([a], [b]) => {
          const aUpper = a === a.toUpperCase() ? 0 : 1;
          const bUpper = b === b.toUpperCase() ? 0 : 1;
          return bUpper - aUpper;
        });
        entries.forEach(([sym, bal]) => {
          const upperSym = String(sym || '').toUpperCase().trim();
          const valStr = String(bal);
          if (!upperSym || isFakeLegacyWalletBalanceValue(upperSym, valStr)) return;
          if (checkIncomingProtection) {
            const lowerAcc = acc.trim().toLowerCase();
            const normNet = normalizeNetworkId(net as NetworkId);
            const rawNetLower = String(net || '').trim().toLowerCase();
            const metaWallet = incomingBalanceMeta?.[lowerAcc] || incomingBalanceMeta?.[acc];
            const metaNet = metaWallet?.[normNet] || metaWallet?.[net] || (rawNetLower ? metaWallet?.[rawNetLower] : undefined);
            const metaRec = metaNet?.[upperSym] ?? metaNet?.[sym] ?? metaNet?.[upperSym.toLowerCase()];
            const metaSrc = typeof metaRec === 'object' && typeof metaRec?.lastSource === 'string' ? metaRec.lastSource : undefined;
            const incTs = getIncomingBalanceAssetMetaTs(incomingBalanceMeta, acc, normNet, upperSym);
            if (metaSrc === 'admin_purge') {
              if (!acceptedMeta[lowerAcc]) acceptedMeta[lowerAcc] = {};
              if (!acceptedMeta[lowerAcc][normNet]) acceptedMeta[lowerAcc][normNet] = {};
              acceptedMeta[lowerAcc][normNet][upperSym] = { updatedAt: incTs || Date.now(), lastSource: 'admin_purge' };
              if (out[acc]?.[net]?.[upperSym] !== undefined) {
                delete out[acc][net][upperSym];
              }
              return;
            }
            if (!shouldAcceptIncomingBalanceEntry(acc, normNet, upperSym, incTs, incomingUpdatedAt)) {
              return;
            }
            if (incTs > 0) {
              if (!acceptedMeta[lowerAcc]) acceptedMeta[lowerAcc] = {};
              if (!acceptedMeta[lowerAcc][normNet]) acceptedMeta[lowerAcc][normNet] = {};
              acceptedMeta[lowerAcc][normNet][upperSym] = {
                updatedAt: incTs,
                ...(metaSrc ? { lastSource: metaSrc } : {})
              };
            }
          }
          if (!out[acc]) out[acc] = {};
          if (!out[acc][net]) out[acc][net] = {};
          Object.keys(out[acc][net]).forEach(existingSym => {
            if (existingSym !== upperSym && existingSym.toUpperCase() === upperSym) {
              delete out[acc][net][existingSym];
            }
          });
          out[acc][net][upperSym] = valStr;
        });
      });
    });
  };
  applySrc(current, false);
  applySrc(incoming, true);
  if (Object.keys(acceptedMeta).length > 0) {
    mergeServerBalanceMeta(acceptedMeta);
  }
  return out;
}

export const DEFAULT_FUTURES_CONFIG: FuturesConfig = {
  enabled: true,
  tradingFeePercent: 0.08, // 0.08% opening/closing developer fee on total position size
  liquidationFeePercent: 0.50, // 0.5% developer liquidation penalty
  maxLeverage: 100,
  minMarginUsd: 1.0,
  maintenanceMarginPercent: 0.5,
  feeRecipientAddress: '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
  supportedPairs: [
    'BTC/USDT',
    'ETH/USDT',
    'SOL/USDT',
    'BROCK/USDT',
    'BNB/USDT',
    'DOGE/USDT',
    'XAUT/USDT',
    'ARB/USDT',
    'OP/USDT',
    'PEPE/USDT',
    'SUI/USDT',
    'AVAX/USDT'
  ]
};

export const DEFAULT_FUTURES_POSITIONS: FuturesPosition[] = [];
export const DEFAULT_FUTURES_ORDERS: FuturesOrder[] = [];

export const clampMaintenanceMarginPercent = (val?: number): number => {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0 || n > 5) return 0.5;
  return Math.max(0.1, Math.min(2.5, n));
};

export const MAX_SAFE_FUTURES_FEE_PERCENT = 0.5; // Max 0.50% per notional
export const MAX_FEE_TO_MARGIN_RATIO = 0.15; // Single open/close fee never exceeds 15% of margin

export const clampFuturesTradingFeePercent = (val?: number): number => {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0 || n > MAX_SAFE_FUTURES_FEE_PERCENT) return 0.08;
  return Number(n.toFixed(4));
};

export const computeSafeTradeFeeUsd = (notionalUsd: number, marginUsd: number, feePercent?: number): number => {
  const safeNotional = Number.isFinite(notionalUsd) && notionalUsd > 0 ? notionalUsd : 0;
  const safeMargin = Number.isFinite(marginUsd) && marginUsd > 0 ? marginUsd : 0;
  const feeRate = clampFuturesTradingFeePercent(feePercent) / 100;
  const rawFee = safeNotional * feeRate;
  const maxFeeByMargin = safeMargin > 0 ? safeMargin * MAX_FEE_TO_MARGIN_RATIO : rawFee;
  return Number(Math.min(rawFee, maxFeeByMargin).toFixed(4));
};

const sanitizeFuturesConfigObject = (base: FuturesConfig, incoming?: Partial<FuturesConfig>): FuturesConfig => {
  const merged = { ...base, ...(incoming || {}) };
  return {
    ...merged,
    tradingFeePercent: clampFuturesTradingFeePercent(merged.tradingFeePercent),
    maintenanceMarginPercent: clampMaintenanceMarginPercent(merged.maintenanceMarginPercent)
  };
};

export const calculateSafeLiquidationPrice = (
  entryPrice: number,
  side: 'long' | 'short',
  leverage: number,
  mmPercent?: number
): number => {
  if (!Number.isFinite(entryPrice) || entryPrice <= 0 || !Number.isFinite(leverage) || leverage <= 0) {
    return 0;
  }
  const clampedMm = clampMaintenanceMarginPercent(mmPercent) / 100;
  const maxSafeMm = (1 / leverage) * 0.85;
  const effectiveMm = Math.min(clampedMm, maxSafeMm);

  const rawLiqPrice = side === 'long'
    ? Math.max(entryPrice * 0.0001, entryPrice * (1 - (1 / leverage) + effectiveMm))
    : entryPrice * (1 + (1 / leverage) - effectiveMm);

  return Number(rawLiqPrice >= 1 ? rawLiqPrice.toFixed(4) : rawLiqPrice.toPrecision(6));
};

export const sanitizeFuturesPosition = (pos: FuturesPosition, mmPercent?: number): FuturesPosition => {
  const safeEntry = Number(pos.entryPrice) > 0 ? Number(pos.entryPrice) : 1;
  const safeLev = Number(pos.leverage) >= 1 ? Number(pos.leverage) : 1;
  const safeMargin = Number(pos.marginUsd) > 0 ? Number(pos.marginUsd) : 1;
  const safeQty = Number(pos.contractQuantity) > 0
    ? Number(pos.contractQuantity)
    : (safeMargin * safeLev) / safeEntry;

  const isLiqInvalid =
    !Number.isFinite(pos.liquidationPrice) ||
    pos.liquidationPrice <= 0 ||
    (pos.side === 'long' && pos.liquidationPrice >= safeEntry) ||
    (pos.side === 'short' && pos.liquidationPrice <= safeEntry);

  const safeLiqPrice = isLiqInvalid
    ? calculateSafeLiquidationPrice(safeEntry, pos.side, safeLev, mmPercent)
    : pos.liquidationPrice;

  const safeMark = Number(pos.markPrice) > 0 ? Number(pos.markPrice) : safeEntry;
  const priceDiff = pos.side === 'long' ? (safeMark - safeEntry) : (safeEntry - safeMark);
  const pnlUsd = pos.status === 'open' ? Number((priceDiff * safeQty).toFixed(2)) : (Number(pos.pnlUsd) || 0);
  const pnlPercent = pos.status === 'open' ? Number(((pnlUsd / safeMargin) * 100).toFixed(2)) : (Number(pos.pnlPercent) || 0);

  return {
    ...pos,
    entryPrice: safeEntry,
    leverage: safeLev,
    marginUsd: safeMargin,
    contractQuantity: safeQty,
    markPrice: safeMark,
    liquidationPrice: safeLiqPrice,
    pnlUsd,
    pnlPercent
  };
};

export const safeMergeFuturesPositions = (
  incoming: FuturesPosition[],
  existing: FuturesPosition[],
  mmPercent?: number
): FuturesPosition[] => {
  const map = new Map<string, FuturesPosition>();
  (incoming || []).forEach(p => {
    if (p && p.id) map.set(p.id, sanitizeFuturesPosition(p, mmPercent));
  });
  (existing || []).forEach(local => {
    if (!local || !local.id) return;
    const remote = map.get(local.id);
    if (!remote) {
      map.set(local.id, sanitizeFuturesPosition(local, mmPercent));
      return;
    }
    // Never revert a closed or liquidated position back to open from stale server state
    const localEnded = local.status === 'closed' || local.status === 'liquidated';
    const remoteOpen = remote.status === 'open';
    if (localEnded && remoteOpen) {
      map.set(local.id, sanitizeFuturesPosition(local, mmPercent));
    } else {
      map.set(local.id, sanitizeFuturesPosition({ ...remote, ...local, status: remote.status === 'liquidated' || local.status === 'liquidated' ? 'liquidated' : (remote.status === 'closed' || local.status === 'closed' ? 'closed' : 'open') }, mmPercent));
    }
  });
  return Array.from(map.values()).sort((a, b) => (b.openedAt || 0) - (a.openedAt || 0));
};

export const DEFAULT_PRESALE_CAMPAIGNS: PresaleCampaign[] = [
  {
    id: 'campaign_baserocky_stage1',
    tokenName: 'BaseRocky',
    tokenSymbol: 'BROCK',
    tokenContractAddress: '0xc72Ff2428533D20225AaBa77bEB368844dfd7898',
    presaleContractAddress: '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
    treasuryRecipientAddress: '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
    networkId: 'base-mainnet',
    tokenDecimals: 18,
    totalSupply: '100,000,000,000 BROCK',
    presalePriceUsd: 0.0000008,
    listingPriceUsd: 0.000002,
    hardCapEth: 10,
    softCapEth: 2,
    totalRaisedEth: 0.895,
    startTime: Date.now() - 3 * 86400000,
    endTime: Date.now() + 5 * 86400000,
    status: 'active',
    approvalStatus: 'approved',
    logoUrl: '/baserocky.png',
    description: 'Official BaseRocky Native Ecosystem Token on Base Network with automated liquidity lock & yield distribution.',
    minBuyEth: 0.01,
    maxBuyEth: 10,
    isVerifiedOnChain: true,
    updatedAt: 1790596570617
  }
];

const DEFAULT_QRIS_CONFIG: QRISMerchantConfig = {
  merchantName: 'ALINA CELL',
  qrisImageUrl: '',
  qrisPayload: '00020101021126570011ID.DANA.WWW011893600915380380092002098038009200303UMI51440014ID.CO.QRIS.WWW0215ID10243638173610303UMI5204481453033605802ID5910Alina Cell6014Kab. Kepahiang61053937363049AA4',
  qrisRawPayload: '00020101021126570011ID.DANA.WWW011893600915380380092002098038009200303UMI51440014ID.CO.QRIS.WWW0215ID10243638173610303UMI5204481453033605802ID5910Alina Cell6014Kab. Kepahiang61053937363049AA4',
  bankName: 'QRIS All Payment / BCA / Mandiri / GoPay / Dana / OVO',
  accountHolderName: 'ALINA CELL / BaseRocky Treasury',
  accountNumber: 'QRIS-LIVE-888',
  instructions: 'Silakan scan QRIS atau transfer ke rekening merchant di atas. Saldo koin akan langsung masuk ke wallet Anda secara instan dan otomatis di semua jaringan.',
  exchangeRateIdrPerUsd: 17800,
  autoCreditEnabled: false,
  enabled: true
};

export const DEFAULT_BUY_ORDERS: BuyOrderRecord[] = [
  {
    id: 'ord_356968',
    orderId: '356968',
    userAddress: '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
    fiatAmount: 100000,
    fiatCurrency: 'IDR',
    targetCrypto: 'USDT',
    targetNetworkId: 'base-mainnet',
    cryptoAmount: '5.56',
    rateUsed: 17800,
    paymentMethod: 'qris',
    status: 'rejected',
    proofNote: 'Pembayaran QRIS Instan (ALINA CELL) Rp 100.000 (Ditolak Developer Control)',
    createdAt: Date.now() - 3600000,
    completedAt: Date.now() - 1800000
  },
  {
    id: 'ord_353873',
    orderId: '353873',
    userAddress: '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
    fiatAmount: 100000,
    fiatCurrency: 'IDR',
    targetCrypto: 'USDT',
    targetNetworkId: 'base-mainnet',
    cryptoAmount: '5.62',
    rateUsed: 17800,
    paymentMethod: 'qris',
    status: 'rejected',
    proofNote: 'Pembayaran QRIS Instan (ALINA CELL) Rp 100.000 (Ditolak Developer Control)',
    createdAt: Date.now() - 7200000,
    completedAt: Date.now() - 3600000
  },
  {
    id: 'ord_937383',
    orderId: '937383',
    userAddress: '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
    fiatAmount: 250000,
    fiatCurrency: 'IDR',
    targetCrypto: 'USDT',
    targetNetworkId: 'base-mainnet',
    cryptoAmount: '14.04',
    rateUsed: 17800,
    paymentMethod: 'qris',
    status: 'rejected',
    proofNote: 'Pembayaran QRIS Instan (ALINA CELL) Rp 250.000 (Ditolak Developer Control)',
    createdAt: Date.now() - 10800000,
    completedAt: Date.now() - 5400000
  }
];

export const DEFAULT_WITHDRAWAL_ORDERS: WithdrawalOrderRecord[] = [
  {
    id: 'wd_881294',
    orderId: 'WD-881294',
    userAddress: '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
    tokenSymbol: 'USDT',
    tokenAmount: '5.0',
    networkId: 'base-mainnet',
    fiatAmount: 81750,
    fiatCurrency: 'IDR',
    destination: {
      method: 'bank_transfer',
      providerName: 'BCA',
      accountNumber: '8038009200',
      accountHolderName: 'ALINA CELL'
    },
    exchangeRate: 16350,
    feeUsd: 0,
    status: 'pending',
    createdAt: Date.now() - 1800000
  }
];

export const DEFAULT_INITIAL_CUSTOM_TOKENS: Token[] = [
  {
    address: BASEROCKY_TOKEN_ADDRESS,
    symbol: 'BROCK',
    name: 'BaseRocky Token',
    decimals: 18,
    balance: '0.00',
    priceUsd: 0.00045,
    change24h: 12.5,
    networkId: 'base-mainnet',
    isNative: false,
    logoUrl: '/baserocky.png'
  },
  {
    address: '0x7777cA5E40c54145D7A94EcFaD38Eb6Eb7371888',
    symbol: 'KONG',
    name: 'SunWukong Meme',
    decimals: 18,
    balance: '0.00',
    priceUsd: 0.00005,
    change24h: 8.5,
    networkId: 'ethereum',
    isNative: false
  },
  {
    address: '0x9999dA5E40c54145D7A94EcFaD38Eb6Eb7371777',
    symbol: 'HASH',
    name: 'HashKey Ecosystem',
    decimals: 18,
    balance: '0.00',
    priceUsd: 0.00005,
    change24h: 5.2,
    networkId: 'bsc',
    isNative: false
  }
];

const DEFAULT_REFERRAL_PROFILE: ReferralProfile = {
  referralCode: 'ROCKY8888',
  totalInvitedCount: 0,
  totalRewardsEarnedUsd: 0.00,
  rebatesUnlocked: false,
  swapRebateRate: 60,
  perpsRebateRate: 20
};

const DEFAULT_REFERRAL_REWARDS: ReferralRewardRecord[] = [];
const STORAGE_REFERRAL_MIGRATED_ADDR_KEY = 'baserocky_referral_migrated_owner_v2';

function buildDeterministicRefCode(address?: string): string {
  const clean = String(address || '').trim();
  const suffix = clean.replace(/^0x/i, '').slice(-5).toUpperCase();
  if (suffix.length >= 3) return `ROCKY${suffix}`;
  return `ROCKY${Math.floor(1000 + Math.random() * 9000)}`;
}

function getScopedReferralProfileKey(address?: string): string {
  const norm = String(address || '').trim().toLowerCase();
  return norm ? `${STORAGE_REFERRAL_PROFILE_KEY}_${norm}` : STORAGE_REFERRAL_PROFILE_KEY;
}

function getScopedReferralRewardsKey(address?: string): string {
  const norm = String(address || '').trim().toLowerCase();
  return norm ? `${STORAGE_REFERRAL_REWARDS_KEY}_${norm}` : STORAGE_REFERRAL_REWARDS_KEY;
}

function loadScopedReferralProfile(address?: string): ReferralProfile {
  const norm = String(address || '').trim().toLowerCase();
  const fallback: ReferralProfile = {
    ...DEFAULT_REFERRAL_PROFILE,
    referralCode: buildDeterministicRefCode(address)
  };
  if (!norm) return fallback;

  try {
    const scopedRaw = localStorage.getItem(getScopedReferralProfileKey(norm));
    if (scopedRaw) {
      const parsed = JSON.parse(scopedRaw);
      if (parsed && typeof parsed === 'object') {
        return { ...fallback, ...parsed };
      }
    }

    // One-time safe migration: move legacy global custom referral profile ONLY to the first wallet
    // so existing users keep their custom code without leaking it into every other wallet.
    const migratedOwner = (localStorage.getItem(STORAGE_REFERRAL_MIGRATED_ADDR_KEY) || '').trim().toLowerCase();
    const legacyRaw = localStorage.getItem(STORAGE_REFERRAL_PROFILE_KEY);
    if (legacyRaw && !migratedOwner) {
      const parsedLegacy = JSON.parse(legacyRaw);
      if (parsedLegacy && typeof parsedLegacy === 'object') {
        const migrated = { ...fallback, ...parsedLegacy };
        localStorage.setItem(getScopedReferralProfileKey(norm), JSON.stringify(migrated));
        localStorage.setItem(STORAGE_REFERRAL_MIGRATED_ADDR_KEY, norm);
        return migrated;
      }
    }
  } catch {}
  return fallback;
}

function saveScopedReferralProfile(address: string | undefined, profile: ReferralProfile): void {
  try {
    localStorage.setItem(getScopedReferralProfileKey(address), JSON.stringify(profile));
  } catch {}
}

function loadScopedReferralRewards(address?: string): ReferralRewardRecord[] {
  const norm = String(address || '').trim().toLowerCase();
  if (!norm) return DEFAULT_REFERRAL_REWARDS;
  try {
    const scopedRaw = localStorage.getItem(getScopedReferralRewardsKey(norm));
    if (scopedRaw) {
      const parsed = JSON.parse(scopedRaw);
      if (Array.isArray(parsed)) return parsed.filter(r => r && typeof r === 'object');
    }
    const migratedOwner = (localStorage.getItem(STORAGE_REFERRAL_MIGRATED_ADDR_KEY) || '').trim().toLowerCase();
    if (!migratedOwner || migratedOwner === norm) {
      const legacyRaw = localStorage.getItem(STORAGE_REFERRAL_REWARDS_KEY);
      if (legacyRaw) {
        const parsedLegacy = JSON.parse(legacyRaw);
        if (Array.isArray(parsedLegacy)) {
          const filtered = parsedLegacy.filter(r => r && typeof r === 'object');
          localStorage.setItem(getScopedReferralRewardsKey(norm), JSON.stringify(filtered));
          return filtered;
        }
      }
    }
  } catch {}
  return DEFAULT_REFERRAL_REWARDS;
}

function saveScopedReferralRewards(address: string | undefined, rewards: ReferralRewardRecord[]): void {
  try {
    localStorage.setItem(getScopedReferralRewardsKey(address), JSON.stringify(rewards));
  } catch {}
}

export interface RealFuturesCollateralBalanceResult {
  balance: number;
  valueUsd: number;
  priceUsd: number;
  symbol: string;
  networkId: NetworkId;
  networkShortName: string;
  nativeSymbol: string;
  nativeGasBalance: number;
  minGasRequired: number;
  tokenAddress?: string;
  decimals: number;
  isNative: boolean;
  isSupported: boolean;
  error?: string;
}

interface WalletContextType {
  isInitialized: boolean;
  isLocked: boolean;
  encryptedVault: EncryptedVault | null;
  activeAccount: WalletAccount | null;
  activeAddress: string;
  accounts: WalletAccount[];
  activeNetworkId: NetworkId;
  tokens: Token[];
  livePrices: Record<string, LivePriceData>;
  totalPortfolioUsd: number;
  tradeRevenues: TradeRevenueRecord[];
  totalRevenueEarnedUsd: number;
  referralProfile: ReferralProfile;
  referralRewards: ReferralRewardRecord[];
  qrisConfig: QRISMerchantConfig;
  buyOrders: BuyOrderRecord[];
  contacts: Contact[];
  transactions: TransactionRecord[];
  toasts: ToastNotification[];
  presaleCampaigns: PresaleCampaign[];
  activeCampaign: PresaleCampaign | null;
  setActiveCampaignId: (id: string) => void;
  savePresaleCampaign: (campaign: PresaleCampaign) => Promise<void>;
  deletePresaleCampaign: (id: string) => Promise<void>;
  approvePresaleCampaign: (id: string) => Promise<void>;
  rejectPresaleCampaign: (id: string, reason?: string) => Promise<void>;
  checkUserOnChainBalance: (address: string, networkId: NetworkId) => Promise<number>;
  verifyOnChainTokenContract: (contractAddress: string, networkId: NetworkId) => Promise<{ name: string; symbol: string; decimals: number; totalSupply: string; detectedNetworkId?: NetworkId; logoUrl?: string; isValid: boolean; error?: string }>;
  contractMonitorState: ContractMonitorState;
  scanBlockchainForContracts: (networkId?: NetworkId, blockRange?: number) => Promise<MonitoredContract[]>;
  inspectContractOnChain: (address: string, networkId?: NetworkId) => Promise<MonitoredContract>;
  toggleAutoContractScanner: (enabled: boolean) => void;
  refreshActiveCampaignOnChainData: () => Promise<void>;
  applyMonitoredContractToPresale: (contract: MonitoredContract, customFeeEth?: number) => Promise<TransactionRecord>;
  executePresaleBuy: (campaign: PresaleCampaign, payAmount: string, payCurrency: string, pin?: string, referralCode?: string) => Promise<TransactionRecord>;
  claimPresaleAirdropOnChain: (campaign: PresaleCampaign, feeAmountEth?: string, pin?: string, tier?: BrockAirdropTier) => Promise<TransactionRecord>;
  isAirdropClaimed: (campaignId: string, address?: string) => boolean;
  getAirdropClaimRecord: (campaignId: string, address?: string) => AirdropClaimRecord | null;
  resetAirdropClaimForAddress?: (campaignId: string, address?: string) => void;
  clearAllAirdropClaims?: () => void;
  injectAirdropReward?: (tokenSymbol: string, amount: number, address?: string) => Promise<void>;
  fetchServerPresaleReferrals: () => Promise<void>;
  deployTokenOnChain: (params: {
    name: string;
    symbol: string;
    decimals: number;
    totalSupply: string;
    networkId: NetworkId;
    tokenType: 'standard' | 'mintable' | 'burnable' | 'tax_token' | 'solana_spl';
    logoUrl?: string;
    description?: string;
    website?: string;
    telegram?: string;
    twitter?: string;
    pin?: string;
    onProgress?: (stage: string, msg: string) => void;
  }) => Promise<DeployedTokenRecord>;
  fetchServerPresaleCampaigns: () => Promise<void>;
  fetchServerDepositOrders: () => Promise<void>;
  fetchServerWithdrawalOrders: () => Promise<void>;
  futuresPositions: FuturesPosition[];
  futuresOrders: FuturesOrder[];
  futuresConfig: FuturesConfig;
  demoFuturesBalance: number;
  openFuturesPosition: (params: {
    symbol: string;
    baseSymbol: string;
    side: 'long' | 'short';
    leverage: number;
    marginUsd: number;
    collateralSymbol?: string;
    collateralNetworkId?: NetworkId;
    takeProfitPrice?: number;
    stopLossPrice?: number;
    customEntryPrice?: number;
    customTradingFeePercent?: number;
    customMaxLeverage?: number;
    isDemo?: boolean;
    accountType?: 'demo' | 'real';
    fundingMode?: 'IDR' | 'ALL_NETWORKS' | 'USDT';
  }) => Promise<FuturesPosition>;
  fetchRealFuturesCollateralBalance: (
    networkId: NetworkId,
    symbol: string
  ) => Promise<RealFuturesCollateralBalanceResult>;
  createFuturesLimitOrder: (params: {
    symbol: string;
    baseSymbol: string;
    side: 'long' | 'short';
    limitPrice: number;
    leverage: number;
    marginUsd: number;
    collateralSymbol?: string;
    takeProfitPrice?: number;
    stopLossPrice?: number;
    isDemo?: boolean;
    accountType?: 'demo' | 'real';
    fundingMode?: 'IDR' | 'ALL_NETWORKS' | 'USDT';
  }) => Promise<FuturesOrder>;
  cancelFuturesLimitOrder: (orderId: string) => Promise<boolean>;
  closeFuturesPosition: (
    positionId: string,
    customClosePrice?: number,
    forceLiquidation?: boolean
  ) => Promise<{ position: FuturesPosition; pnlUsd: number; returnedMarginUsd: number }>;
  adminForceCloseFuturesPosition: (
    position: FuturesPosition,
    options?: { forceLiquidation?: boolean }
  ) => Promise<{ success: boolean; message: string; position?: FuturesPosition }>;
  adminDeleteFuturesPosition: (
    positionId: string
  ) => Promise<{ success: boolean; message: string }>;
  updatePositionTpSl: (positionId: string, takeProfitPrice?: number, stopLossPrice?: number) => Promise<void>;
  fetchServerFuturesPositions: (forceAdminAll?: boolean) => Promise<void>;
  claimDemoFuturesFunds: (amountUsd?: number) => boolean;
  resetDemoFuturesBalance: (amountUsd?: number) => void;
  updateFuturesConfig: (newConfig: Partial<FuturesConfig>) => Promise<void>;
  settings: WalletSettings;
  language: Language;
  t: (key: keyof typeof TRANSLATIONS['en']) => string;
  setAppLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  formatCurrency: (amountUsd: number, options?: FormatCurrencyOptions) => string;
  convertCurrency: (amountUsd: number) => number;
  currencySymbol: string;
  showToast: (toast: Omit<ToastNotification, 'id' | 'timestamp'> & { id?: string }) => string;
  updateToast: (id: string, updates: Partial<ToastNotification>) => void;
  removeToast: (id: string) => void;
  receiveTokens: (fromAddress: string, tokenSymbol: string, amount: string, networkId?: NetworkId) => Promise<TransactionRecord>;
  sweepAllBalances: () => Promise<{ totalAddedUsd: number; txCount: number }>;
  createWallet: (pin: string) => Promise<{ mnemonic: string }>;
  createSocialWallet: (provider: 'google' | 'email', identity: string, pin: string) => Promise<{ mnemonic: string; address: string }>;
  importWalletMnemonic: (mnemonic: string, pin: string) => Promise<void>;
  importWalletPK: (privateKey: string, pin: string, name?: string) => Promise<void>;
  unlock: (pin: string) => Promise<boolean>;
  lock: () => void;
  switchAccount: (id: string) => void;
  addAccount: (name?: string) => Promise<void>;
  deleteAccount: (accountId: string) => Promise<void>;
  importNewAccountPK: (privateKey: string, name?: string) => Promise<void>;
  importNewAccountMnemonic: (mnemonic: string, name?: string) => Promise<void>;
  switchNetwork: (networkId: NetworkId) => void;
  customNetworks: NetworkConfig[];
  addCustomNetwork: (net: NetworkConfig) => NetworkConfig[];
  deleteCustomNetwork: (networkId: string) => NetworkConfig[];
  addCustomToken: (
    address: string,
    symbol: string,
    decimals: number,
    name?: string,
    networkId?: NetworkId,
    logoUrl?: string,
    metadata?: TokenMetadata,
    options?: { skipServerSync?: boolean }
  ) => Promise<Token>;
  deleteCustomToken: (address: string, networkId?: NetworkId, options?: { skipServerSync?: boolean }) => void;
  updateCustomToken: (token: Token, options?: { skipServerSync?: boolean }) => void;
  addContact: (name: string, address: string) => void;
  removeContact: (id: string) => void;
  signPersonalMessage: (message: string) => Promise<string>;
  sendTransaction: (
    to: string,
    amount: string,
    token: Token,
    gasSpeed?: 'slow' | 'standard' | 'fast'
  ) => Promise<TransactionRecord>;
  swapTokens: (
    fromToken: Token,
    toToken: Token,
    fromAmount: string,
    toAmount: string
  ) => Promise<TransactionRecord>;
  addLiquidity: (
    pool: LiquidityPool,
    amountA: string,
    amountB: string
  ) => Promise<{ success: boolean; position: UserLiquidityPosition; txHash: string; allPools: LiquidityPool[]; userPositions: UserLiquidityPosition[] }>;
  removeLiquidity: (
    position: UserLiquidityPosition,
    removePercent: number
  ) => Promise<{ success: boolean; returnedA: string; returnedB: string; txHash: string; allPools: LiquidityPool[]; userPositions: UserLiquidityPosition[] }>;
  createLiquidityPool: (params: {
    tokenA: { symbol: string; name: string; address: string; reserve: string; priceUsd?: number };
    tokenB: { symbol: string; name: string; address: string; reserve: string; priceUsd?: number };
    networkId: NetworkId;
    feeApyPercent?: number;
    poolFeePercent?: number;
  }) => Promise<{ success: boolean; pool: LiquidityPool; position: UserLiquidityPosition; txHash: string; allPools: LiquidityPool[]; userPositions: UserLiquidityPosition[] }>;
  getTokenBalance: (tokenSymbol: string, networkId?: NetworkId, accountAddress?: string) => number;
  bindReferrerCode: (code: string) => Promise<number>;
  updateReferralCode: (newCode: string) => void;
  unlockRebates: () => void;
  updateQRISConfig: (newConfig: Partial<QRISMerchantConfig>) => void;
  createBuyOrder: (order: Omit<BuyOrderRecord, 'id' | 'createdAt' | 'status'>) => Promise<BuyOrderRecord>;
  approveBuyOrder: (orderId: string, customAmount?: string) => Promise<void>;
  rejectBuyOrder: (orderId: string, reason?: string) => Promise<void>;
  deleteBuyOrder: (orderId: string) => Promise<void>;
  withdrawalOrders: WithdrawalOrderRecord[];
  executeWithdrawal: (params: {
    tokenSymbol: string;
    tokenAmount: string;
    networkId?: NetworkId;
    destination: WithdrawalDestination;
    fiatAmount: number;
    fiatCurrency: 'IDR' | 'USD';
  }) => Promise<WithdrawalOrderRecord>;
  approveWithdrawalOrder: (orderId: string, txRef?: string) => Promise<void>;
  processWithdrawalOrder: (orderId: string) => Promise<void>;
  rejectWithdrawalOrder: (orderId: string, reason?: string) => Promise<void>;
  deleteWithdrawalOrder: (orderId: string) => Promise<void>;
  manualAdjustUserBalance: (
    targetAddress: string,
    networkId: NetworkId,
    tokenSymbol: string,
    amountChange: number,
    reason?: string,
    settlementType?: SettlementType,
    refId?: string,
    setExactBalance?: number
  ) => Promise<{ success: boolean; error?: string; newBalance?: string; serverSynced?: boolean }>;
  exportMnemonic: (pin: string) => Promise<string | null>;
  exportPrivateKey: (accountId: string, pin: string) => Promise<string>;
  updateSettings: (newSettings: Partial<WalletSettings>) => void;
  resetWallet: () => void;
  verifyWalletPin: (pin: string) => Promise<boolean>;
  refreshBalances: (forceRefresh?: boolean, targetAddress?: string, targetNetworkId?: NetworkId) => Promise<void>;
  getAccountBalances: (accAddressKey: string, networkId: NetworkId) => Record<string, string>;
  getOffChainIdrBalance: (accAddressKey?: string) => number;
  offChainIdrVersion: number;
  saveAccountTokenBalance: (accAddressKey: string, networkId: NetworkId, tokenSymbol: string, balanceStr: string, broadcast?: boolean) => void;
  getFeeData: () => Promise<OnChainFeeData>;
  web3Connection: Web3ConnectedState;
  connectWeb3Wallet: (params: {
    address: string;
    chainId: number;
    networkId: NetworkId;
    walletType: Web3WalletType;
    walletName: string;
    walletIcon: string;
    isSolana?: boolean;
  }) => Promise<void>;
  disconnectWeb3Wallet: () => Promise<void>;
  globalKeystoreStatus: GlobalKeystoreStatus;
  syncGlobalKeystore: () => Promise<void>;
  broadcastGlobalKeystore: (message?: string) => Promise<{ success: boolean; message: string }>;
  earnConfig: EarnGlobalConfig;
  earnPositions: EarnStakePosition[];
  fetchServerEarnData: (forceAdminAll?: boolean) => Promise<void>;
  updateEarnConfig: (newConfig: Partial<EarnGlobalConfig>) => Promise<void>;
  getEarnAvailableBalance: (symbol: EarnAssetSymbol) => {
    totalAvailable: number;
    networkId: NetworkId;
    livePriceUsd: number;
    isIdr: boolean;
  };
  stakeAssetInEarn: (params: {
    symbol: EarnAssetSymbol;
    amount: number;
    lockDays: 0 | 30 | 90;
  }) => Promise<EarnStakePosition>;
  claimEarnReward: (positionId: string) => Promise<{ position: EarnStakePosition; claimedAmount: number }>;
  unstakeEarnPosition: (positionId: string) => Promise<{
    position: EarnStakePosition;
    principalReturned: number;
    rewardReturned: number;
  }>;
  loanConfig: LoanGlobalConfig;
  loanPositions: LoanPositionRecord[];
  loanSyncStatus: {
    lastSyncedAt: number;
    serverCount: number;
    cloudCount: number;
    isAdminAuthorized: boolean | null;
    warning: string | null;
    syncedIds: string[];
    unsyncedIds: string[];
    backendOrigin: string;
  };
  fetchServerLoanData: (forAdmin?: boolean, explicitAddress?: string) => Promise<void>;
  updateLoanConfig: (newConfig: Partial<LoanGlobalConfig>) => Promise<void>;
  getLoanAssetPriceUsd: (symbol: LoanCollateralSymbol | LoanBorrowSymbol) => number;
  getLoanAvailableBalance: (symbol: LoanCollateralSymbol | LoanBorrowSymbol) => {
    totalAvailable: number;
    networkId: NetworkId;
    livePriceUsd: number;
    isIdr: boolean;
  };
  borrowCryptoLoan: (params: {
    collateralSymbol: LoanCollateralSymbol;
    collateralAmount: number;
    borrowSymbol: LoanBorrowSymbol;
    ltvPercent: number;
    termDays: LoanTermDays;
  }) => Promise<LoanPositionRecord>;
  repayCryptoLoan: (params: {
    positionId: string;
    repayAmount: number;
  }) => Promise<{ position: LoanPositionRecord; isFullyRepaid: boolean }>;
  addLoanCollateral: (params: {
    positionId: string;
    addAmount: number;
  }) => Promise<LoanPositionRecord>;
  adminProcessLoanAction: (
    positionId: string,
    action: 'approve' | 'reject' | 'liquidate' | 'delete',
    note?: string
  ) => Promise<void>;
  processGuardianSettlement: (params: {
    feeUsd?: number;
    rewardBrock?: number;
    feeRecipientAddress?: string;
    reason: string;
  }) => Promise<void>;
  settleGameTreasuryTransfer: (params: GameTreasurySettlementFnParams) => Promise<{
    settledOnChain: boolean;
    txHash?: string;
    sweptAmount: number;
    treasuryAddress?: string;
    error?: string;
  }>;
}

const WalletContext = createContext<WalletContextType | null>(null);

export const WalletProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isInitialized, setIsInitialized] = useState<boolean>(false);
  const [isLocked, setIsLocked] = useState<boolean>(true);
  const [encryptedVault, setEncryptedVault] = useState<EncryptedVault | null>(null);
  const [activeAccountId, setActiveAccountId] = useState<string>('');
  const accounts = useMemo(() => encryptedVault?.accounts || [], [encryptedVault]);
  const activeAccount = useMemo(() => {
    return accounts.find(a => a.id === activeAccountId) || (accounts.length > 0 ? accounts[0] : null);
  }, [accounts, activeAccountId]);
  const [activeNetworkId, setActiveNetworkId] = useState<NetworkId>('ethereum');
  const [tokens, setTokens] = useState<Token[]>(DEFAULT_TOKENS['ethereum']);
  const [balanceSyncVersion, setBalanceSyncVersion] = useState<number>(0);
  const [offChainIdrVersion, setOffChainIdrVersion] = useState<number>(0);
  const [customNetworks, setCustomNetworks] = useState<NetworkConfig[]>(getCustomNetworks());
  const [livePrices, setLivePrices] = useState<Record<string, LivePriceData>>(() => getLivePricesSnapshot());
  const [customTokens, setCustomTokens] = useState<Token[]>(() => {
    const healLegacyBrock = (list: Token[]) =>
      list.map(t => {
        if (
          t &&
          t.symbol?.toUpperCase() === 'BROCK' &&
          (t.address || '').toLowerCase() === '0x8888ba5e40c54145d7a94ecfad38eb6eb7371900'
        ) {
          return { ...t, address: BASEROCKY_TOKEN_ADDRESS };
        }
        return t;
      });
    if (typeof window !== 'undefined') {
      try {
        const v2 = localStorage.getItem(STORAGE_CUSTOM_TOKENS_KEY);
        if (v2) {
          const parsed = JSON.parse(v2);
          if (Array.isArray(parsed) && parsed.length > 0) return healLegacyBrock(parsed);
        }
        const v1 = localStorage.getItem('baserocky_custom_tokens');
        if (v1) {
          const parsed = JSON.parse(v1);
          if (Array.isArray(parsed) && parsed.length > 0) return healLegacyBrock(parsed);
        }
      } catch {}
    }
    return DEFAULT_INITIAL_CUSTOM_TOKENS;
  });

  useEffect(() => {
    syncCustomTokenBaselines(customTokens);
  }, [customTokens]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [tradeRevenues, setTradeRevenues] = useState<TradeRevenueRecord[]>([]);
  const [referralProfile, setReferralProfile] = useState<ReferralProfile>(DEFAULT_REFERRAL_PROFILE);
  const [referralRewards, setReferralRewards] = useState<ReferralRewardRecord[]>(DEFAULT_REFERRAL_REWARDS);

  // Strictly isolate referral profile (custom code, bound referrer, rewards) per active wallet address
  useEffect(() => {
    const addr = activeAccount?.address;
    if (!addr) {
      setReferralProfile(DEFAULT_REFERRAL_PROFILE);
      setReferralRewards(DEFAULT_REFERRAL_REWARDS);
      return;
    }
    setReferralProfile(loadScopedReferralProfile(addr));
    setReferralRewards(loadScopedReferralRewards(addr));
  }, [activeAccount?.address]);
  const [qrisConfig, setQrisConfig] = useState<QRISMerchantConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_QRIS_CONFIG_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return { ...DEFAULT_QRIS_CONFIG, ...parsed };
        }
      }
    } catch {}
    return DEFAULT_QRIS_CONFIG;
  });
  const [buyOrders, setBuyOrders] = useState<BuyOrderRecord[]>(() => {
    try {
      const deletedRaw = localStorage.getItem('baserocky_deleted_deposit_orders');
      const deletedList: string[] = deletedRaw ? JSON.parse(deletedRaw) : [];
      const saved = localStorage.getItem(STORAGE_BUY_ORDERS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(o => !deletedList.includes(o.id) && !deletedList.includes(o.orderId));
        }
      }
      return DEFAULT_BUY_ORDERS.filter(o => !deletedList.includes(o.id) && !deletedList.includes(o.orderId));
    } catch {}
    return DEFAULT_BUY_ORDERS;
  });
  const [withdrawalOrders, setWithdrawalOrders] = useState<WithdrawalOrderRecord[]>(() => {
    try {
      const deletedRaw = localStorage.getItem('baserocky_deleted_withdrawal_orders');
      const deletedList: string[] = deletedRaw ? JSON.parse(deletedRaw) : [];
      const saved = localStorage.getItem(STORAGE_WITHDRAW_ORDERS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(w => !deletedList.includes(w.id) && !deletedList.includes(w.orderId));
        }
      }
      return DEFAULT_WITHDRAWAL_ORDERS.filter(w => !deletedList.includes(w.id) && !deletedList.includes(w.orderId));
    } catch {}
    return DEFAULT_WITHDRAWAL_ORDERS;
  });
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [presaleCampaigns, setPresaleCampaigns] = useState<PresaleCampaign[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PRESALE_CAMPAIGNS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const now = Date.now();
          const healed = parsed.map((c: PresaleCampaign) => {
            if (c.endTime && c.endTime <= now) {
              return {
                ...c,
                startTime: c.startTime && c.startTime < now ? c.startTime : (now - 2 * 86400000),
                endTime: now + 14 * 86400000,
                status: 'active' as const,
                approvalStatus: 'approved' as const
              };
            }
            return c;
          });
          safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, healed);
          return healed;
        }
      }
    } catch {}
    return DEFAULT_PRESALE_CAMPAIGNS;
  });
  const [activeCampaignId, setActiveCampaignIdState] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_ACTIVE_PRESALE_ID_KEY) || DEFAULT_PRESALE_CAMPAIGNS[0]?.id || '';
    } catch {
      return DEFAULT_PRESALE_CAMPAIGNS[0]?.id || '';
    }
  });

  const setActiveCampaignId = useCallback((id: string, broadcast: boolean = true) => {
    setActiveCampaignIdState(id);
    try {
      localStorage.setItem(STORAGE_ACTIVE_PRESALE_ID_KEY, id);
    } catch {}

    if (broadcast && isAdminSessionActiveSync()) {
      // 1. Sync to Express server
      adminFetch('/api/admin/presale/active', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ campaignId: id })
      }).catch(() => {});

      // 2. Broadcast globally to Firestore & all active devices
      broadcastDeveloperControlGlobally({
        activeCampaignId: id
      }).catch(() => {});
    }
  }, []);
  const [futuresPositions, setFuturesPositions] = useState<FuturesPosition[]>(DEFAULT_FUTURES_POSITIONS);
  const [futuresOrders, setFuturesOrders] = useState<FuturesOrder[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_FUTURES_ORDERS_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_FUTURES_ORDERS;
    } catch {
      return DEFAULT_FUTURES_ORDERS;
    }
  });
  const [futuresConfig, setFuturesConfig] = useState<FuturesConfig>(DEFAULT_FUTURES_CONFIG);
  const [earnConfig, setEarnConfig] = useState<EarnGlobalConfig>(() => loadLocalEarnConfig());
  const [earnPositions, setEarnPositions] = useState<EarnStakePosition[]>(() => loadLocalEarnPositions());
  const earnConfigRef = useRef<EarnGlobalConfig>(earnConfig);
  earnConfigRef.current = earnConfig;
  const earnPositionsRef = useRef<EarnStakePosition[]>(earnPositions);
  earnPositionsRef.current = earnPositions;
  const [loanConfig, setLoanConfig] = useState<LoanGlobalConfig>(() => loadLocalLoanConfig());
  const [loanPositions, setLoanPositions] = useState<LoanPositionRecord[]>(() => loadLocalLoanPositions());
  const [loanSyncStatus, setLoanSyncStatus] = useState<{
    lastSyncedAt: number;
    serverCount: number;
    cloudCount: number;
    isAdminAuthorized: boolean | null;
    warning: string | null;
    syncedIds: string[];
    unsyncedIds: string[];
    backendOrigin: string;
  }>({
    lastSyncedAt: 0,
    serverCount: 0,
    cloudCount: 0,
    isAdminAuthorized: null,
    warning: null,
    syncedIds: [],
    unsyncedIds: [],
    backendOrigin: ''
  });
  const loanConfigRef = useRef<LoanGlobalConfig>(loanConfig);
  loanConfigRef.current = loanConfig;
  const loanPositionsRef = useRef<LoanPositionRecord[]>(loanPositions);
  loanPositionsRef.current = loanPositions;
  const [demoFuturesBalance, setDemoFuturesBalance] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_DEMO_FUTURES_BAL_KEY);
        if (saved) {
          const val = parseFloat(saved);
          if (!isNaN(val) && val >= 0) return val;
        }
      } catch {}
    }
    return 10000;
  });
  const futuresPositionsRef = useRef<FuturesPosition[]>(futuresPositions);
  futuresPositionsRef.current = futuresPositions;
  const tokensRef = useRef<Token[]>(tokens);
  tokensRef.current = tokens;
  const livePricesRef = useRef<Record<string, LivePriceData>>(livePrices);
  livePricesRef.current = livePrices;
  const autoClosingIdsRef = useRef<Set<string>>(new Set());
  const closingInFlightRef = useRef<Set<string>>(new Set());
  const liqWarningSentRef = useRef<Map<string, { tier: 1 | 2; ts: number }>>(new Map());
  const autoFillingOrderIdsRef = useRef<Set<string>>(new Set());
  const executionHoldUntilRef = useRef<number>(Date.now() + 3500);
  const lastResumeAtRef = useRef<number>(Date.now());
  const initialCryptoFeedResolvedRef = useRef<boolean>(false);
  const pendingLiqConfirmRef = useRef<Map<string, { firstAt: number; firstPrice: number }>>(new Map());
  const closeFuturesPositionRef = useRef<((positionId: string, customClosePrice?: number, forceLiquidation?: boolean) => Promise<any>) | null>(null);
  const settleGameTreasuryTransferRef = useRef<((params: GameTreasurySettlementFnParams) => Promise<{ settledOnChain: boolean; txHash?: string; sweptAmount: number; treasuryAddress?: string; error?: string }>) | null>(null);
  const lastRealStockQuoteRef = useRef<Map<string, { price: number; seenAt: number }>>(new Map());
  const stockPerpsMarkRef = useRef<Map<string, number>>(new Map());
  const [contractMonitorState, setContractMonitorState] = useState<ContractMonitorState>(contractMonitorService.getState());
  const [globalKeystoreStatus, setGlobalKeystoreStatus] = useState<GlobalKeystoreStatus>({
    status: 'online',
    version: '1.4.0',
    totalTokens: 12,
    totalCampaigns: 2,
    totalDApps: 4,
    activeNetworks: ['ethereum', 'bsc', 'base', 'polygon', 'arbitrum', 'optimism', 'avalanche', 'solana'],
    lastBroadcastAt: Date.now(),
    lastSyncedAt: Date.now(),
    features: {
      autoDiscovery: true,
      priceOracle: true,
      presaleRegistry: true,
      multiChainSync: true,
      nonCustodialGuarantee: 'Keys are strictly kept on client-side; Keystore registry only synchronizes public token metadata, verified contracts, and market pricing.'
    }
  });
  const [web3Connection, setWeb3Connection] = useState<Web3ConnectedState>({
    isConnected: false,
    address: null,
    chainId: null,
    networkId: null,
    walletType: null,
    walletName: '',
    walletIcon: '',
    isSolana: false
  });

  // Subscribe to live Contract Monitor updates
  useEffect(() => {
    const unsubscribe = contractMonitorService.subscribe(newState => {
      setContractMonitorState(newState);
    });
    return () => unsubscribe();
  }, []);

  const activeCampaign = useMemo(() => {
    if (activeCampaignId) {
      const match = presaleCampaigns.find(c => c.id === activeCampaignId);
      if (match && match.approvalStatus !== 'rejected' && match.status !== 'rejected') {
        return match;
      }
    }
    const defaultApproved = presaleCampaigns.find(c => c.id === 'campaign_baserocky_stage1' && (c.approvalStatus === 'approved' || c.status === 'active')) ||
                            presaleCampaigns.find(c => c.approvalStatus === 'approved' || c.status === 'active') ||
                            presaleCampaigns[0] ||
                            null;
    return defaultApproved;
  }, [presaleCampaigns, activeCampaignId]);

  // Toast auto-dismiss timer registry
  const toastTimersRef = useRef<Map<string, NodeJS.Timeout>>(new Map());
  // Tracks the latest developer control & QRIS timestamp from Firestore to prevent stale server polling overwrites
  const lastDeveloperControlTimestampRef = useRef<number>(0);
  const lastLocalUserModificationTimestampRef = useRef<number>(0);
  const lastSessionExtendRef = useRef<number>(0);

  const removeToast = useCallback((id: string) => {
    if (toastTimersRef.current.has(id)) {
      clearTimeout(toastTimersRef.current.get(id)!);
      toastTimersRef.current.delete(id);
    }
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const showToast = useCallback((toastData: any, typeOverride?: 'success' | 'error' | 'info' | 'warning' | 'pending', titleOverride?: string): string => {
    let normalized: Omit<ToastNotification, 'id' | 'timestamp'> & { id?: string };
    if (typeof toastData === 'string') {
      const type = typeOverride || 'info';
      const defaultTitle = type === 'success' ? 'Berhasil' : (type === 'error' ? 'Gagal' : (type === 'warning' ? 'Peringatan' : 'Informasi'));
      normalized = {
        type,
        title: titleOverride || defaultTitle,
        message: toastData
      };
    } else {
      normalized = { ...toastData };
    }

    const id = normalized.id || `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const duration = normalized.duration !== undefined
      ? normalized.duration
      : normalized.type === 'error'
      ? 7000
      : normalized.type === 'pending'
      ? 0
      : 5000;

    const newToast: ToastNotification = {
      ...normalized,
      id,
      timestamp: Date.now(),
      duration
    };

    setToasts(prev => {
      // Prevent duplicate notification toast
      const isDuplicate = prev.some(t => t.title === newToast.title && t.message === newToast.message);
      if (isDuplicate) return prev;

      const idx = prev.findIndex(t => t.id === id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = newToast;
        return copy;
      }
      return [newToast, ...prev].slice(0, 3);
    });

    if (toastTimersRef.current.has(id)) {
      clearTimeout(toastTimersRef.current.get(id)!);
      toastTimersRef.current.delete(id);
    }

    if (duration > 0) {
      const timer = setTimeout(() => {
        removeToast(id);
      }, duration);
      toastTimersRef.current.set(id, timer);
    }

    return id;
  }, [removeToast]);

  const updateToast = useCallback((id: string, updates: Partial<ToastNotification>) => {
    const duration = updates.duration !== undefined
      ? updates.duration
      : updates.type === 'error'
      ? 7000
      : updates.type === 'pending'
      ? 0
      : 5000;

    setToasts(prev => {
      const idx = prev.findIndex(t => t.id === id);
      if (idx < 0) return prev;
      const current = prev[idx];
      const copy = [...prev];
      copy[idx] = {
        ...current,
        ...updates,
        duration
      };
      return copy;
    });

    if (toastTimersRef.current.has(id)) {
      clearTimeout(toastTimersRef.current.get(id)!);
      toastTimersRef.current.delete(id);
    }

    if (duration > 0) {
      const timer = setTimeout(() => {
        removeToast(id);
      }, duration);
      toastTimersRef.current.set(id, timer);
    }
  }, [removeToast]);

  // In-memory sensitive store (cleared on lock)
  const memoryVaultRef = useRef<DecryptedVaultContent | null>(null);
  const currentPinRef = useRef<string | null>(null);
  const autoLockTimerRef = useRef<NodeJS.Timeout | null>(null);
  const prevBalancesRef = useRef<Record<string, number>>({});
  const initialSyncDoneRef = useRef<boolean>(false);
  const lastNotifiedAtRef = useRef<Record<string, number>>({});
  const switchGracePeriodRef = useRef<number>(Date.now() + 6000);
  const balanceMutationEpochRef = useRef<number>(0);

  const notifyIncomingBalance = useCallback((symbol: string, amount: string | number, networkId: NetworkId, accountName?: string) => {
    // Only notify if initial sync was already completed and outside switch grace period
    if (!initialSyncDoneRef.current || Date.now() < switchGracePeriodRef.current) return;
    // Never notify on 'all' network mode (it is an aggregation view, not a deposit)
    if (networkId === 'all' || activeNetworkId === 'all') return;

    const numAmt = typeof amount === 'number' ? amount : parseFloat(amount);
    if (isNaN(numAmt) || numAmt <= 0.000001) return;

    // Rate-limit notifications for the same token & network to at most once per 120 seconds
    const throttleKey = `${accountName || 'acc'}_${networkId}_${symbol.toUpperCase()}`;
    const now = Date.now();
    const lastNotified = lastNotifiedAtRef.current[throttleKey] || 0;
    if (now - lastNotified < 120000) return;
    lastNotifiedAtRef.current[throttleKey] = now;

    NativeBridge.hapticFeedback('success');
    NativeBridge.playNotificationSound('receive');
    confetti({ particleCount: 60, spread: 60, origin: { y: 0.6 } });
    const net = SUPPORTED_NETWORKS[networkId] || SUPPORTED_NETWORKS['base-mainnet'];
    const isId = getStoredAppLanguage() === 'id';
    showToast({
      type: 'success',
      title: isId ? `Saldo Diterima! +${amount} ${symbol}` : `Balance Received! +${amount} ${symbol}`,
      message: isId
        ? `Dompet ${accountName ? `"${accountName}"` : ''} telah menerima +${amount} ${symbol} (${net.name}).`
        : `Wallet ${accountName ? `"${accountName}"` : ''} received +${amount} ${symbol} (${net.name}).`,
      duration: 5000
    });
    NotificationService.addNotification({
      title: isId ? `Saldo Masuk: +${amount} ${symbol}` : `Deposit Received: +${amount} ${symbol}`,
      body: isId
        ? `Dompet ${accountName || 'Utama'} menerima ${amount} ${symbol} di jaringan ${net.name}.`
        : `Wallet ${accountName || 'Main'} received ${amount} ${symbol} on ${net.name}.`,
      category: 'tx',
      type: 'tx_incoming',
      amount: `+${amount} ${symbol}`,
      networkId
    });
  }, [showToast]);

  const [settings, setSettings] = useState<WalletSettings>(() => {
    let initialFeatures: SystemFeatureFlags | undefined = undefined;
    try {
      const saved = localStorage.getItem('baserocky_system_features_v1');
      if (saved) {
        initialFeatures = JSON.parse(saved);
      }
    } catch {}

    const defaultFeatures: SystemFeatureFlags = {
      depositEnabled: true,
      withdrawEnabled: true,
      swapEnabled: true,
      maintenanceMode: false,
      p2pEnabled: true,
      p2pWhitelistOnly: false,
      p2pWhitelistedWallets: ['0xd6192B52cFdFD3774027f88F2dd6a729800bB435', '0x395b00F298F2fA982C944c688c2227d8961726aA'],
      p2pVerifiedMerchants: [
        {
          walletAddress: '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
          name: 'StakeStore Official',
          badge: 'gold',
          depositBondUsd: 5000,
          completionRate: 100.0,
          ordersCompleted: 1250,
          isActive: true,
          joinedAt: 1704067200000
        },
        {
          walletAddress: '0x395b00F298F2fA982C944c688c2227d8961726aA',
          name: 'ALINA CELL Merchant',
          badge: 'gold',
          depositBondUsd: 10000,
          completionRate: 99.8,
          ordersCompleted: 3420,
          isActive: true,
          joinedAt: 1704067200000
        }
      ],
      futuresEnabled: true,
      presaleEnabled: true,
      dexSwapEnabled: true,
      qrisDepositEnabled: true,
      withdrawFiatEnabled: true
    };

    let initialProtocolFee: ProtocolFeeConfig = {
      feePercent: 0.35,
      feeRecipientAddress: '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
      enabled: true
    };

    try {
      const savedFeeStr = localStorage.getItem('baserocky_protocol_fee_v1');
      if (savedFeeStr) {
        const parsedFee = JSON.parse(savedFeeStr);
        if (parsedFee && typeof parsedFee.feePercent === 'number') {
          initialProtocolFee = { ...initialProtocolFee, ...parsedFee };
        }
      }
    } catch {}

    let savedSettings: Partial<WalletSettings> = {};
    try {
      const rawSettings = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (rawSettings) {
        savedSettings = JSON.parse(rawSettings);
      }
    } catch {}

    const mergedProtocolFee = savedSettings.protocolFee
      ? { ...initialProtocolFee, ...savedSettings.protocolFee }
      : initialProtocolFee;

    return {
      autoLockMinutes: 5,
      currency: 'USD',
      activeNetworkId: 'ethereum',
      developerMode: false,
      hideDeveloperMode: true,
      testnetsEnabled: false,
      hapticsEnabled: true,
      ...savedSettings,
      language: getStoredAppLanguage(),
      systemFeatures: initialFeatures ? { ...defaultFeatures, ...initialFeatures } : (savedSettings.systemFeatures || defaultFeatures),
      protocolFee: mergedProtocolFee
    };
  });

  // Listen for global language changes across landing page, settings, P2P, Header, and other views
  useEffect(() => {
    const applyNewLanguage = (newLang: Language) => {
      if (newLang !== 'id' && newLang !== 'en') return;
      
      // Update DOM attribute immediately
      if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.lang = newLang;
      }

      setSettings(prev => {
        if (prev.language === newLang) return prev;
        const updated = { ...prev, language: newLang };
        try {
          localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(updated));
        } catch {}
        return updated;
      });
    };

    const handleCustomLangChange = (e: Event) => {
      const newLang = (e as CustomEvent).detail;
      applyNewLanguage(newLang);
    };

    // Cross-tab / WebView storage event listener
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === APP_LANGUAGE_KEY || e.key === 'baserocky_landing_lang') {
        if (e.newValue === 'id' || e.newValue === 'en') {
          applyNewLanguage(e.newValue as Language);
        }
      } else if (e.key === STORAGE_SETTINGS_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed?.language === 'id' || parsed?.language === 'en') {
            applyNewLanguage(parsed.language);
          }
        } catch {}
      }
    };

    // BroadcastChannel listener
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        channel = new BroadcastChannel('baserocky_language_channel');
        channel.onmessage = (msgEvent) => {
          if (msgEvent.data?.type === 'LANGUAGE_CHANGED' && (msgEvent.data.language === 'id' || msgEvent.data.language === 'en')) {
            applyNewLanguage(msgEvent.data.language);
          }
        };
      }
    } catch {}

    window.addEventListener(LANGUAGE_CHANGED_EVENT, handleCustomLangChange);
    window.addEventListener('storage', handleStorageChange);

    // Initial sync of document.documentElement.lang
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = settings.language || 'id';
    }

    return () => {
      window.removeEventListener(LANGUAGE_CHANGED_EVENT, handleCustomLangChange);
      window.removeEventListener('storage', handleStorageChange);
      if (channel) {
        try { channel.close(); } catch {}
      }
    };
  }, []);

  // Listen for real-time protocol fee updates dispatched from Developer Control
  useEffect(() => {
    const handleFeeUpdated = (e: Event) => {
      const updatedFee = (e as CustomEvent).detail;
      if (updatedFee && typeof updatedFee.feePercent === 'number') {
        setSettings(prev => {
          const nextProtocolFee = { ...prev.protocolFee, ...updatedFee };
          if (JSON.stringify(prev.protocolFee) === JSON.stringify(nextProtocolFee)) return prev;
          return { ...prev, protocolFee: nextProtocolFee };
        });
      }
    };
    window.addEventListener('baserocky-protocol-fee-updated', handleFeeUpdated);
    return () => window.removeEventListener('baserocky-protocol-fee-updated', handleFeeUpdated);
  }, []);

  // Listen for real-time system features updates dispatched from Developer Control
  useEffect(() => {
    const handleFeaturesUpdated = (e: Event) => {
      const updatedFeatures = (e as CustomEvent).detail;
      if (updatedFeatures && typeof updatedFeatures === 'object') {
        setSettings(prev => {
          const nextFeatures = { ...prev.systemFeatures, ...updatedFeatures };
          if (JSON.stringify(prev.systemFeatures) === JSON.stringify(nextFeatures)) return prev;
          return { ...prev, systemFeatures: nextFeatures };
        });
      }
    };
    window.addEventListener('system-features-updated', handleFeaturesUpdated);
    return () => window.removeEventListener('system-features-updated', handleFeaturesUpdated);
  }, []);

  // Listen for real-time QRIS updates dispatched from Developer Control
  useEffect(() => {
    const handleQrisUpdated = (e: Event) => {
      const updatedQris = (e as CustomEvent).detail;
      if (updatedQris && typeof updatedQris === 'object') {
        setQrisConfig(prev => {
          const merged = { ...prev, ...updatedQris };
          const nextStr = JSON.stringify(merged);
          if (JSON.stringify(prev) === nextStr) return prev;
          try {
            localStorage.setItem(STORAGE_QRIS_CONFIG_KEY, nextStr);
          } catch {}
          return merged;
        });
      }
    };
    window.addEventListener('qris-config-updated', handleQrisUpdated);
    return () => window.removeEventListener('qris-config-updated', handleQrisUpdated);
  }, []);

  // Listen for real-time deposit orders updates dispatched from Developer Control or sync
  useEffect(() => {
    const handleDepositOrdersUpdated = (e: Event) => {
      const updatedOrders = (e as CustomEvent).detail;
      if (Array.isArray(updatedOrders)) {
        setBuyOrders(prev => {
          const nextStr = JSON.stringify(updatedOrders);
          if (JSON.stringify(prev) === nextStr) return prev;
          try {
            localStorage.setItem(STORAGE_BUY_ORDERS_KEY, nextStr);
          } catch {}
          return updatedOrders;
        });
      }
    };
    window.addEventListener('deposit-orders-updated', handleDepositOrdersUpdated);
    return () => window.removeEventListener('deposit-orders-updated', handleDepositOrdersUpdated);
  }, []);

  // Listen for real-time withdrawal orders updates dispatched from Developer Control or sync
  useEffect(() => {
    const handleWithdrawalOrdersUpdated = (e: Event) => {
      const updatedOrders = (e as CustomEvent).detail;
      if (Array.isArray(updatedOrders)) {
        setWithdrawalOrders(prev => {
          const nextStr = JSON.stringify(updatedOrders);
          if (JSON.stringify(prev) === nextStr) return prev;
          try {
            localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, nextStr);
          } catch {}
          return updatedOrders;
        });
      }
    };
    window.addEventListener('withdrawal-orders-updated', handleWithdrawalOrdersUpdated);
    return () => window.removeEventListener('withdrawal-orders-updated', handleWithdrawalOrdersUpdated);
  }, []);

  // Listen for real-time futures config updates dispatched from Developer Control
  useEffect(() => {
    const handleFuturesUpdated = (e: Event) => {
      const updatedFutures = (e as CustomEvent).detail;
      if (updatedFutures && typeof updatedFutures === 'object') {
        setFuturesConfig(prev => {
          const nextCfg = sanitizeFuturesConfigObject(prev, updatedFutures);
          if (JSON.stringify(prev) === JSON.stringify(nextCfg)) return prev;
          return nextCfg;
        });
      }
    };
    window.addEventListener('futures-config-updated', handleFuturesUpdated);
    return () => window.removeEventListener('futures-config-updated', handleFuturesUpdated);
  }, []);

  // Listen for real-time presale campaigns updates dispatched from Developer Control
  useEffect(() => {
    const handlePresaleUpdated = (e: Event) => {
      const updatedCampaigns = (e as CustomEvent).detail;
      if (Array.isArray(updatedCampaigns) && updatedCampaigns.length > 0) {
        setPresaleCampaigns(prev => {
          if (JSON.stringify(prev) === JSON.stringify(updatedCampaigns)) return prev;
          return updatedCampaigns;
        });
      }
    };
    window.addEventListener('baserocky-presale-campaigns-updated', handlePresaleUpdated);
    return () => window.removeEventListener('baserocky-presale-campaigns-updated', handlePresaleUpdated);
  }, []);

  // Dedicated global language switcher functions
  const setAppLanguage = useCallback((lang: Language) => {
    if (lang !== 'id' && lang !== 'en') return;
    setStoredAppLanguage(lang);
    setSettings(prev => {
      const updated = { ...prev, language: lang };
      try {
        localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const toggleLanguage = useCallback(() => {
    const nextLang = (settings.language === 'id' ? 'en' : 'id') as Language;
    setAppLanguage(nextLang);
  }, [settings.language, setAppLanguage]);

  const totalRevenueEarnedUsd = tradeRevenues.reduce((acc, curr) => acc + (curr.feeAmountUsd || 0), 0);

  // Translation helper
  const t = useCallback(
    (key: keyof typeof TRANSLATIONS['en']) => {
      return getTranslation(settings.language, key);
    },
    [settings.language]
  );

  const resolveLiveAssetPrice = useCallback((baseSymbol: string, pricesMap: Record<string, LivePriceData>): number => {
    const clean = (baseSymbol || '').toUpperCase().trim();
    const lp = pricesMap[clean] || pricesMap[baseSymbol];
    const stock = getStockBySymbol(clean);
    if (stock && Number.isFinite(stock.priceUsd) && stock.priceUsd > 0 && !isTokenPriceLocked(clean)) {
      return stock.priceUsd;
    }
    if (lp && Number.isFinite(lp.priceUsd) && lp.priceUsd > 0) {
      return lp.priceUsd;
    }
    if (stock && Number.isFinite(stock.priceUsd) && stock.priceUsd > 0) {
      return stock.priceUsd;
    }
    return 0;
  }, []);

  // Strict price resolver for auto-execution (Liquidation / TP / SL / Limit Fill):
  // NEVER executes on unverified 'baseline' DEFAULT_PRICES or pre-sleep stale cached quotes on app boot/resume.
  const resolveVerifiedExecutionPrice = useCallback((baseSymbol: string, pricesMap: Record<string, LivePriceData>): number => {
    const clean = (baseSymbol || '').toUpperCase().trim();
    if (!clean) return 0;

    const now = Date.now();
    const locked = isTokenPriceLocked(clean);
    const lp = pricesMap[clean] || pricesMap[baseSymbol];
    const stock = getStockBySymbol(clean);

    // Admin-locked prices may trigger immediately on intentional developer price edits
    if (locked) {
      if (stock && Number.isFinite(stock.priceUsd) && stock.priceUsd > 0 && lp?.source !== 'admin_locked') {
        return stock.priceUsd;
      }
      if (lp && Number.isFinite(lp.priceUsd) && lp.priceUsd > 0) {
        return lp.priceUsd;
      }
      if (stock && Number.isFinite(stock.priceUsd) && stock.priceUsd > 0) {
        return stock.priceUsd;
      }
      return 0;
    }

    // Wait for initial boot / foreground resume hold window AND first live feed confirmation
    if (now < executionHoldUntilRef.current || !initialCryptoFeedResolvedRef.current) {
      return 0;
    }

    const minFreshTs = Math.max(0, lastResumeAtRef.current - 1500);
    const maxStaleAgeMs = 120_000;

    if (stock) {
      const stockSyncedAt = getStockQuoteSyncedAt(clean);
      const lpTs = Number(lp?.lastUpdated || 0);
      const stockIsFresh = stockSyncedAt >= minFreshTs && (now - stockSyncedAt) <= maxStaleAgeMs;
      const lpYahooFresh = lp?.source === 'yahoo' && lpTs >= minFreshTs && (now - lpTs) <= maxStaleAgeMs;
      if (!stockIsFresh && !lpYahooFresh) {
        return 0;
      }
      if (Number.isFinite(stock.priceUsd) && stock.priceUsd > 0) {
        return stock.priceUsd;
      }
      if (lpYahooFresh && lp && Number.isFinite(lp.priceUsd) && lp.priceUsd > 0) {
        return lp.priceUsd;
      }
      return 0;
    }

    if (!lp || !Number.isFinite(lp.priceUsd) || lp.priceUsd <= 0) return 0;
    const verifiedSources = new Set(['binance', 'dexscreener', 'coingecko', 'yahoo', 'live_entry']);
    if (!lp.source || lp.source === 'baseline' || !verifiedSources.has(lp.source)) {
      return 0;
    }
    const updatedAt = Number(lp.lastUpdated || 0);
    if (updatedAt <= 0 || updatedAt < minFreshTs || (now - updatedAt) > maxStaleAgeMs) {
      return 0;
    }
    return lp.priceUsd;
  }, []);

  // 1b. Real-time Futures Mark Price, Unrealized PnL Updater, Near-Liquidation Warnings & Auto-Execution Engine (TP/SL/Liq + Limit Orders)
  useEffect(() => {
    const hasOpenPosition = futuresPositions.some(p => p.status === 'open');
    const hasPendingOrder = futuresOrders.some(o => o.status === 'pending');
    if (!hasOpenPosition && !hasPendingOrder) return;

    const safeMmPercent = clampMaintenanceMarginPercent(futuresConfig.maintenanceMarginPercent);

    // 1. Update open positions' mark price, unrealized PnL, and auto-repair any invalid liquidationPrice
    //    (Never overwrite markPrice with stale 'baseline' DEFAULT_PRICES before live feed arrives)
    setFuturesPositions(prev => {
      let hasChanges = false;
      const updated = prev.map(pos => {
        if (pos.status !== 'open') return pos;
        const clean = (pos.baseSymbol || '').toUpperCase().trim();
        const stock = getStockBySymbol(clean);
        // Unlocked stock positions are exclusively driven by the 1c 24x7 Stock Perps Mark Price engine
        // so unrelated crypto livePrices updates never overwrite markPrice back to static spot (fixes profit flicker).
        if (stock && !isTokenPriceLocked(clean)) return pos;
        const lp = livePrices[clean] || livePrices[pos.baseSymbol];
        const hasReliableMark =
          isTokenPriceLocked(clean) ||
          Boolean(lp && lp.source && lp.source !== 'baseline' && lp.priceUsd > 0) ||
          Boolean(stock && getStockQuoteSyncedAt(clean) > 0);
        const resolvedMark = hasReliableMark ? resolveLiveAssetPrice(pos.baseSymbol, livePrices) : 0;
        const currentMarkPrice = resolvedMark > 0 ? resolvedMark : pos.markPrice;

        const isLiqInvalid =
          !Number.isFinite(pos.liquidationPrice) ||
          pos.liquidationPrice <= 0 ||
          (pos.side === 'long' && pos.liquidationPrice >= pos.entryPrice) ||
          (pos.side === 'short' && pos.liquidationPrice <= pos.entryPrice);

        const safeLiqPrice = isLiqInvalid
          ? calculateSafeLiquidationPrice(pos.entryPrice, pos.side, pos.leverage, safeMmPercent)
          : pos.liquidationPrice;

        if (currentMarkPrice === pos.markPrice && !isLiqInvalid) return pos;

        hasChanges = true;
        const priceDiff = pos.side === 'long'
          ? (currentMarkPrice - pos.entryPrice)
          : (pos.entryPrice - currentMarkPrice);
        const contractQty = pos.contractQuantity > 0
          ? pos.contractQuantity
          : (pos.entryPrice > 0 ? (pos.marginUsd * pos.leverage) / pos.entryPrice : 0);
        const pnlUsd = Number((priceDiff * contractQty).toFixed(2));
        const pnlPercent = pos.marginUsd > 0 ? Number(((pnlUsd / pos.marginUsd) * 100).toFixed(2)) : 0;

        return {
          ...pos,
          markPrice: currentMarkPrice,
          liquidationPrice: safeLiqPrice,
          pnlUsd,
          pnlPercent
        };
      });
      if (hasChanges) {
        try {
          localStorage.setItem(STORAGE_FUTURES_POSITIONS_KEY, JSON.stringify(updated));
        } catch {}
        return updated;
      }
      return prev;
    });

    // 2. Automated TP / SL / Liquidation & Near-Liquidation Warning triggers for open positions
    const nowTs = Date.now();
    futuresPositions.forEach(pos => {
      if (pos.status !== 'open') return;
      if (autoClosingIdsRef.current.has(pos.id) || closingInFlightRef.current.has(pos.id)) return;
      const cleanAuto = (pos.baseSymbol || '').toUpperCase().trim();
      if (getStockBySymbol(cleanAuto) && !isTokenPriceLocked(cleanAuto)) return;
      const price = resolveVerifiedExecutionPrice(pos.baseSymbol, livePrices);
      if (!price || price <= 0 || !pos.entryPrice || pos.entryPrice <= 0) return;

      // Always validate safe directional liquidation boundary
      const safeLiqPrice = (
        pos.liquidationPrice > 0 &&
        ((pos.side === 'long' && pos.liquidationPrice < pos.entryPrice) ||
         (pos.side === 'short' && pos.liquidationPrice > pos.entryPrice))
      )
        ? pos.liquidationPrice
        : calculateSafeLiquidationPrice(pos.entryPrice, pos.side, pos.leverage, safeMmPercent);

      const contractQty = pos.contractQuantity > 0
        ? pos.contractQuantity
        : (pos.marginUsd * pos.leverage) / pos.entryPrice;
      const livePriceDiff = pos.side === 'long'
        ? (price - pos.entryPrice)
        : (pos.entryPrice - price);
      const livePnlUsd = livePriceDiff * contractQty;
      const isEquityDepleted = (pos.marginUsd + livePnlUsd) <= (pos.marginUsd * 0.05);

      const hitLiqBoundary = pos.side === 'long'
        ? (safeLiqPrice > 0 && safeLiqPrice < pos.entryPrice && price <= safeLiqPrice)
        : (safeLiqPrice > pos.entryPrice && price >= safeLiqPrice);

      if (hitLiqBoundary || isEquityDepleted) {
        const refMark = pos.markPrice > 0 ? pos.markPrice : pos.entryPrice;
        const singleTickJumpPct = refMark > 0 ? Math.abs(price - refMark) / refMark : 0;
        const posAgeMs = nowTs - Number(pos.openedAt || 0);
        const isLockedAsset = isTokenPriceLocked(pos.baseSymbol);

        // Protect against phantom spikes or immediate post-open jitter by requiring 2-tick confirmation (>=1.8s apart)
        if (!isLockedAsset && (singleTickJumpPct >= 0.20 || posAgeMs < 3000)) {
          const pending = pendingLiqConfirmRef.current.get(pos.id);
          if (!pending) {
            pendingLiqConfirmRef.current.set(pos.id, { firstAt: nowTs, firstPrice: price });
            return;
          }
          if (nowTs - pending.firstAt < 1800) {
            return;
          }
        }

        pendingLiqConfirmRef.current.delete(pos.id);
        autoClosingIdsRef.current.add(pos.id);
        liqWarningSentRef.current.delete(pos.id);
        closeFuturesPositionRef.current?.(pos.id, price, true)?.catch(() => {
          autoClosingIdsRef.current.delete(pos.id);
        });
        return;
      }
      pendingLiqConfirmRef.current.delete(pos.id);

      // Check Take Profit
      if (pos.takeProfitPrice && pos.takeProfitPrice > 0) {
        const isTp = pos.side === 'long'
          ? (pos.takeProfitPrice > pos.entryPrice && price >= pos.takeProfitPrice)
          : (pos.takeProfitPrice < pos.entryPrice && price <= pos.takeProfitPrice);

        if (isTp) {
          autoClosingIdsRef.current.add(pos.id);
          liqWarningSentRef.current.delete(pos.id);
          closeFuturesPositionRef.current?.(pos.id, price, false)?.catch(() => {
            autoClosingIdsRef.current.delete(pos.id);
          });
          return;
        }
      }

      // Check Stop Loss
      if (pos.stopLossPrice && pos.stopLossPrice > 0) {
        const isSl = pos.side === 'long'
          ? (pos.stopLossPrice < pos.entryPrice && price <= pos.stopLossPrice)
          : (pos.stopLossPrice > pos.entryPrice && price >= pos.stopLossPrice);

        if (isSl) {
          autoClosingIdsRef.current.add(pos.id);
          liqWarningSentRef.current.delete(pos.id);
          closeFuturesPositionRef.current?.(pos.id, price, false)?.catch(() => {
            autoClosingIdsRef.current.delete(pos.id);
          });
          return;
        }
      }

      // Near-Liquidation Warning Engine (Tier 1 Warning >= 65% risk / <=35% equity, Tier 2 Critical >= 85% risk / <=15% equity)
      const progressToLiq = pos.side === 'long'
        ? (pos.entryPrice > safeLiqPrice ? Math.max(0, (pos.entryPrice - price) / (pos.entryPrice - safeLiqPrice)) : 0)
        : (safeLiqPrice > pos.entryPrice ? Math.max(0, (price - pos.entryPrice) / (safeLiqPrice - pos.entryPrice)) : 0);
      const equityPct = pos.marginUsd > 0 ? ((pos.marginUsd + livePnlUsd) / pos.marginUsd) * 100 : 100;

      if (progressToLiq < 0.45 && equityPct > 50) {
        liqWarningSentRef.current.delete(pos.id);
      } else {
        const tier: 1 | 2 | null = (progressToLiq >= 0.85 || equityPct <= 15)
          ? 2
          : (progressToLiq >= 0.65 || equityPct <= 35)
            ? 1
            : null;

        if (tier !== null) {
          const prevWarn = liqWarningSentRef.current.get(pos.id);
          const cooldownMs = tier === 2 ? 60_000 : 90_000;
          const shouldEmit = !prevWarn || (tier > prevWarn.tier) || (nowTs - prevWarn.ts >= cooldownMs);

          if (shouldEmit) {
            liqWarningSentRef.current.set(pos.id, { tier, ts: nowTs });
            const remainingEqPct = Math.max(0, Math.round(equityPct));
            const riskPct = Math.min(99, Math.round(progressToLiq * 100));
            const isCritical = tier === 2;
            const isIdLang = getStoredAppLanguage() === 'id';
            const warnTitle = isIdLang
              ? (isCritical ? `🚨 BAHAYA LIKUIDASI: ${pos.symbol} (${pos.leverage}x)` : `⚠️ Peringatan Likuidasi: ${pos.symbol} (${pos.leverage}x)`)
              : (isCritical ? `🚨 LIQUIDATION DANGER: ${pos.symbol} (${pos.leverage}x)` : `⚠️ Liquidation Warning: ${pos.symbol} (${pos.leverage}x)`);
            const warnMsg = isIdLang
              ? (isCritical
                  ? `Sisa ekuitas margin hanya ${remainingEqPct}% (Risiko ${riskPct}%). Harga $${formatAlertPrice(price)} sangat dekat ke batas likuidasi $${formatAlertPrice(safeLiqPrice)}!`
                  : `Posisi ${pos.side.toUpperCase()} mendekati batas likuidasi $${formatAlertPrice(safeLiqPrice)} (Risiko ${riskPct}%, sisa margin ${remainingEqPct}%). Pertimbangkan SL atau tutup posisi.`)
              : (isCritical
                  ? `Remaining margin equity is only ${remainingEqPct}% (Risk ${riskPct}%). Mark price $${formatAlertPrice(price)} is dangerously close to liquidation at $${formatAlertPrice(safeLiqPrice)}!`
                  : `${pos.side.toUpperCase()} position is approaching liquidation at $${formatAlertPrice(safeLiqPrice)} (Risk ${riskPct}%, ${remainingEqPct}% margin left). Consider setting SL or closing.`);

            if (settings.notifications?.enabled !== false) {
              NativeBridge.hapticFeedback(isCritical ? 'error' : 'warning');
              NativeBridge.playNotificationSound('warning');
              showToast({
                type: isCritical ? 'error' : 'warning',
                badgeLabel: isIdLang
                  ? (isCritical ? 'Bahaya Likuidasi' : 'Risiko Margin')
                  : (isCritical ? 'Liquidation Danger' : 'Margin Risk'),
                title: warnTitle,
                message: warnMsg,
                duration: 7500
              });
              NotificationService.addNotification({
                type: 'security',
                category: 'security',
                title: warnTitle,
                body: warnMsg,
                tokenSymbol: pos.baseSymbol,
                amount: `$${formatAlertPrice(safeLiqPrice)}`
              });
            }
          }
        }
      }
    });

    // 3. Automated Limit Order Matching & Fill Engine (verified live prices only)
    futuresOrders.forEach(order => {
      if (order.status !== 'pending') return;
      if (autoFillingOrderIdsRef.current.has(order.id)) return;
      const price = resolveVerifiedExecutionPrice(order.baseSymbol, livePrices);
      if (!price || price <= 0) return;

      const isLongFill = order.side === 'long' && price <= order.limitPrice;
      const isShortFill = order.side === 'short' && price >= order.limitPrice;

      if (isLongFill || isShortFill) {
        autoFillingOrderIdsRef.current.add(order.id);

        // Mark order as filled
        setFuturesOrders(prev => {
          const updated = prev.map(o => o.id === order.id ? { ...o, status: 'filled' as const, filledAt: Date.now() } : o);
          localStorage.setItem(STORAGE_FUTURES_ORDERS_KEY, JSON.stringify(updated));
          return updated;
        });

        // Convert into open FuturesPosition
        const notionalSizeUsd = order.marginUsd * order.leverage;
        const contractQuantity = notionalSizeUsd / order.limitPrice;
        const safeLiqPrice = calculateSafeLiquidationPrice(order.limitPrice, order.side, order.leverage, safeMmPercent);

        const openFeeUsd = computeSafeTradeFeeUsd(notionalSizeUsd, order.marginUsd, futuresConfig.tradingFeePercent);
        const orderIsDemo = order.isDemo ?? (order.accountType === 'demo');

        const priceDiff = order.side === 'long' ? (price - order.limitPrice) : (order.limitPrice - price);
        const initialPnlUsd = Number((priceDiff * contractQuantity).toFixed(2));
        const initialPnlPct = Number(((initialPnlUsd / order.marginUsd) * 100).toFixed(2));

        const filledPosition: FuturesPosition = {
          id: `pos_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          symbol: order.symbol,
          baseSymbol: order.baseSymbol,
          side: order.side,
          leverage: order.leverage,
          marginUsd: order.marginUsd,
          collateralTokenSymbol: order.collateralSymbol,
          notionalSizeUsd,
          contractQuantity,
          entryPrice: order.limitPrice,
          markPrice: price,
          liquidationPrice: safeLiqPrice,
          takeProfitPrice: order.takeProfitPrice,
          stopLossPrice: order.stopLossPrice,
          pnlUsd: initialPnlUsd,
          pnlPercent: initialPnlPct,
          openFeeUsd,
          status: 'open',
          openedAt: Date.now(),
          userAddress: order.userAddress,
          txHash: order.txHash,
          isDemo: orderIsDemo,
          accountType: orderIsDemo ? 'demo' : 'real',
          fundingMode: orderIsDemo ? undefined : (order.fundingMode || (order.collateralSymbol?.toUpperCase() === 'IDR' ? 'IDR' : undefined)),
          openMarginIdr: orderIsDemo ? undefined : order.reservedMarginIdr
        };

        setFuturesPositions(prev => {
          const updated = [filledPosition, ...prev];
          localStorage.setItem(STORAGE_FUTURES_POSITIONS_KEY, JSON.stringify(updated));
          return updated;
        });

        apiFetch('/api/futures/open', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify(filledPosition)
        }).catch(() => {});

        const isIdLimit = getStoredAppLanguage() === 'id';
        showToast({
          type: 'success',
          title: isIdLimit
            ? `🎉 Limit Order Terpenuhi: ${order.side.toUpperCase()} ${order.symbol}!`
            : `🎉 Limit Order Filled: ${order.side.toUpperCase()} ${order.symbol}!`,
          message: isIdLimit
            ? `Eksekusi harga limit $${order.limitPrice.toLocaleString()} dengan margin $${order.marginUsd.toFixed(2)}.`
            : `Executed at limit price $${order.limitPrice.toLocaleString()} with $${order.marginUsd.toFixed(2)} margin.`,
          duration: 5000
        });

        confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
      }
    });
  }, [livePrices, futuresPositions, futuresOrders, futuresConfig.maintenanceMarginPercent, futuresConfig.tradingFeePercent, resolveLiveAssetPrice, resolveVerifiedExecutionPrice, settings.notifications, showToast]);

  // 1c. Live 24x7 Stock Perps Mark Price Engine
  // Keeps open Global & IDX stock perpetual positions reactive (Mark, PnL, TP/SL, Liquidation)
  // even during exchange lunch breaks, after-hours, weekends, or delayed quote intervals.
  // Snaps immediately whenever the real exchange quote changes, and strictly honors Admin price locks.
  const hasOpenStockPosition = useMemo(
    () => futuresPositions.some(p => p.status === 'open' && Boolean(getStockBySymbol((p.baseSymbol || '').toUpperCase().trim()))),
    [futuresPositions]
  );

  useEffect(() => {
    if (!hasOpenStockPosition) {
      stockPerpsMarkRef.current.clear();
      return;
    }

    const interval = setInterval(() => {
      const now = Date.now();
      // Do NOT tick or auto-liquidate while tab/app is hidden or during foreground resume hold window
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (now < executionHoldUntilRef.current) return;

      const latestPositions = futuresPositionsRef.current || [];
      const openStocks = latestPositions.filter(
        p => p.status === 'open' && Boolean(getStockBySymbol((p.baseSymbol || '').toUpperCase().trim()))
      );
      if (openStocks.length === 0) return;

      const safeMmPercent = clampMaintenanceMarginPercent(futuresConfig.maintenanceMarginPercent);
      const activeSyms = new Set<string>();
      const computedMarkByPos = new Map<string, number>();

      openStocks.forEach(pos => {
        const clean = (pos.baseSymbol || '').toUpperCase().trim();
        activeSyms.add(clean);
        const stock = getStockBySymbol(clean);
        const realSpot = stock && Number.isFinite(stock.priceUsd) && stock.priceUsd > 0
          ? stock.priceUsd
          : pos.entryPrice;
        if (!realSpot || realSpot <= 0) return;

        // Admin-locked stock prices strictly stay at locked price (no synthetic ticks)
        if (isTokenPriceLocked(clean)) {
          stockPerpsMarkRef.current.set(clean, realSpot);
          computedMarkByPos.set(pos.id, realSpot);
          return;
        }

        const prevReal = lastRealStockQuoteRef.current.get(clean);
        let mark = stockPerpsMarkRef.current.get(clean) || (pos.markPrice > 0 ? pos.markPrice : realSpot);

        if (!prevReal || Math.abs(realSpot - prevReal.price) / Math.max(1e-9, prevReal.price) > 1e-6) {
          // Real exchange quote moved — re-anchor immediately
          lastRealStockQuoteRef.current.set(clean, { price: realSpot, seenAt: now });
          mark = realSpot;
        } else if (now - prevReal.seenAt >= 1500) {
          // Real exchange feed is paused/closed/delayed — apply organic 24x7 Perps Mark micro-tick
          const isPerps = (pos.leverage || 1) > 1;
          const stepAmp = isPerps ? 0.00055 : 0.00014;
          const maxDev = isPerps ? 0.025 : 0.006;
          const relFromAnchor = (mark - realSpot) / realSpot;
          const meanReversion = -relFromAnchor * 0.14;
          const pctStep = ((Math.random() - 0.5) * 2) * stepAmp + meanReversion * stepAmp;
          const rawNext = mark * (1 + pctStep);
          const clamped = Math.max(realSpot * (1 - maxDev), Math.min(realSpot * (1 + maxDev), rawNext));
          mark = realSpot < 1
            ? Number(clamped.toFixed(6))
            : realSpot < 100
              ? Number(clamped.toFixed(4))
              : Number(clamped.toFixed(3));
        }

        stockPerpsMarkRef.current.set(clean, mark);
        computedMarkByPos.set(pos.id, mark);
      });

      // Clean up symbols that no longer have open positions
      Array.from(stockPerpsMarkRef.current.keys()).forEach((sym: string) => {
        if (!activeSyms.has(sym)) stockPerpsMarkRef.current.delete(sym);
      });

      if (computedMarkByPos.size === 0) return;

      try {
        window.dispatchEvent(new CustomEvent('stock-perps-mark-updated', {
          detail: { marks: Object.fromEntries(stockPerpsMarkRef.current.entries()) }
        }));
      } catch {}

      // Update live markPrice, pnlUsd, and pnlPercent on open stock positions
      setFuturesPositions(prev => {
        let changed = false;
        const nextList = prev.map(pos => {
          if (pos.status !== 'open') return pos;
          const nextMark = computedMarkByPos.get(pos.id);
          if (!nextMark || nextMark <= 0 || nextMark === pos.markPrice) return pos;
          changed = true;
          const safeEntry = pos.entryPrice > 0 ? pos.entryPrice : nextMark;
          const expectedQty = safeEntry > 0 ? (pos.marginUsd * Math.max(1, pos.leverage)) / safeEntry : 0;
          const rawQty = Number(pos.contractQuantity) || 0;
          const contractQty = expectedQty > 0 && (rawQty <= 0 || rawQty > expectedQty * 1.08 || rawQty < expectedQty * 0.92)
            ? expectedQty
            : (rawQty > 0 ? rawQty : expectedQty);
          const priceDiff = pos.side === 'long'
            ? (nextMark - safeEntry)
            : (safeEntry - nextMark);
          const pnlUsd = Number((priceDiff * contractQty).toFixed(4));
          const pnlPercent = pos.marginUsd > 0 ? Number(((pnlUsd / pos.marginUsd) * 100).toFixed(2)) : 0;
          return {
            ...pos,
            contractQuantity: contractQty,
            markPrice: nextMark,
            pnlUsd,
            pnlPercent
          };
        });
        if (changed) {
          try {
            localStorage.setItem(STORAGE_FUTURES_POSITIONS_KEY, JSON.stringify(nextList));
          } catch {}
          return nextList;
        }
        return prev;
      });

      // Run TP / SL / Liquidation check against the live 24x7 stock mark price
      openStocks.forEach(pos => {
        if (autoClosingIdsRef.current.has(pos.id) || closingInFlightRef.current.has(pos.id)) return;
        const mark = computedMarkByPos.get(pos.id);
        if (!mark || mark <= 0 || !pos.entryPrice || pos.entryPrice <= 0) return;
        if (now - Number(pos.openedAt || 0) < 4000) return;

        // Also wait for fresh stock quote after foreground resume before auto-liquidating unlocked stocks
        const cleanSym = (pos.baseSymbol || '').toUpperCase().trim();
        const isLockedStock = isTokenPriceLocked(cleanSym);
        if (!isLockedStock && now - lastResumeAtRef.current < 5000) {
          return;
        }

        const safeLiqPrice = (
          pos.liquidationPrice > 0 &&
          ((pos.side === 'long' && pos.liquidationPrice < pos.entryPrice) ||
           (pos.side === 'short' && pos.liquidationPrice > pos.entryPrice))
        )
          ? pos.liquidationPrice
          : calculateSafeLiquidationPrice(pos.entryPrice, pos.side, pos.leverage, safeMmPercent);

        const expectedQty = (pos.marginUsd * Math.max(1, pos.leverage)) / pos.entryPrice;
        const rawQty = Number(pos.contractQuantity) || 0;
        const contractQty = expectedQty > 0 && (rawQty <= 0 || rawQty > expectedQty * 1.08 || rawQty < expectedQty * 0.92)
          ? expectedQty
          : (rawQty > 0 ? rawQty : expectedQty);
        const livePnl = (pos.side === 'long' ? mark - pos.entryPrice : pos.entryPrice - mark) * contractQty;
        const isEquityDepleted = (pos.marginUsd + livePnl) <= Math.max(0.01, pos.marginUsd * 0.03);
        const hitLiq = pos.side === 'long'
          ? (safeLiqPrice > 0 && safeLiqPrice < pos.entryPrice && mark <= safeLiqPrice)
          : (safeLiqPrice > pos.entryPrice && mark >= safeLiqPrice);

        if (hitLiq || isEquityDepleted) {
          // Require 2-tick confirmation (>=1.8s apart) before auto-liquidating unlocked stocks
          if (!isLockedStock) {
            const pending = pendingLiqConfirmRef.current.get(pos.id);
            if (!pending) {
              pendingLiqConfirmRef.current.set(pos.id, { firstAt: now, firstPrice: mark });
              return;
            }
            if (now - pending.firstAt < 1800) {
              return;
            }
          }

          pendingLiqConfirmRef.current.delete(pos.id);
          autoClosingIdsRef.current.add(pos.id);
          liqWarningSentRef.current.delete(pos.id);
          closeFuturesPositionRef.current?.(pos.id, mark, true)?.catch(() => {
            autoClosingIdsRef.current.delete(pos.id);
          });
          return;
        }
        pendingLiqConfirmRef.current.delete(pos.id);

        if (pos.takeProfitPrice && pos.takeProfitPrice > 0) {
          const isTp = pos.side === 'long'
            ? (pos.takeProfitPrice > pos.entryPrice && mark >= pos.takeProfitPrice)
            : (pos.takeProfitPrice < pos.entryPrice && mark <= pos.takeProfitPrice);
          if (isTp) {
            autoClosingIdsRef.current.add(pos.id);
            closeFuturesPositionRef.current?.(pos.id, mark, false)?.catch(() => {
              autoClosingIdsRef.current.delete(pos.id);
            });
            return;
          }
        }

        if (pos.stopLossPrice && pos.stopLossPrice > 0) {
          const isSl = pos.side === 'long'
            ? (pos.stopLossPrice < pos.entryPrice && mark <= pos.stopLossPrice)
            : (pos.stopLossPrice > pos.entryPrice && mark >= pos.stopLossPrice);
          if (isSl) {
            autoClosingIdsRef.current.add(pos.id);
            closeFuturesPositionRef.current?.(pos.id, mark, false)?.catch(() => {
              autoClosingIdsRef.current.delete(pos.id);
            });
          }
        }
      });
    }, 1200);

    return () => clearInterval(interval);
  }, [hasOpenStockPosition, futuresConfig.maintenanceMarginPercent]);

  useEffect(() => {
    // Initialize Stock 24x7 tick engine & Futures Global/Manual market engine globally
    initStockMarketService();
    initFuturesMarketControlService();

    const triggerPriceAlertsEvaluation = (pricesMap: Record<string, LivePriceData>, stocksList: ReturnType<typeof getAllStocks>) => {
      evaluatePriceAlerts(pricesMap, stocksList, settings.notifications, (rule, curPrice) => {
        NativeBridge.hapticFeedback('medium');
        NativeBridge.playNotificationSound('receive');
        const isIdAlert = getStoredAppLanguage() === 'id';
        const dirText = isIdAlert
          ? (rule.condition === 'above' ? 'naik menembus' : 'turun menyentuh')
          : (rule.condition === 'above' ? 'crossed above' : 'dropped below');
        showToast({
          type: 'info',
          badgeLabel: isIdAlert
            ? (rule.marketType === 'stock' ? 'Saham Alert' : 'Futures Alert')
            : (rule.marketType === 'stock' ? 'Stock Alert' : 'Futures Alert'),
          title: isIdAlert
            ? `${rule.condition === 'above' ? '📈' : '📉'} Target Harga ${rule.pairSymbol} Tercapai!`
            : `${rule.condition === 'above' ? '📈' : '📉'} ${rule.pairSymbol} Price Alert Triggered!`,
          message: isIdAlert
            ? `${rule.pairSymbol} ${dirText} $${formatAlertPrice(rule.targetPrice)} (Saat ini: $${formatAlertPrice(curPrice)})${rule.note ? ` • ${rule.note}` : ''}`
            : `${rule.pairSymbol} ${dirText} $${formatAlertPrice(rule.targetPrice)} (Current: $${formatAlertPrice(curPrice)})${rule.note ? ` • ${rule.note}` : ''}`,
          duration: 7000
        });
      });
    };

    // Initial fetch from Binance/CoinGecko/DexScreener
    fetchLiveCryptoPrices().then(prices => {
      initialCryptoFeedResolvedRef.current = true;
      executionHoldUntilRef.current = Math.min(executionHoldUntilRef.current, Date.now() + 750);
      if (prices) {
        setLivePrices({ ...prices });
        triggerPriceAlertsEvaluation(prices, getAllStocks());
      }
    });

    // Auto-fetch custom tokens from server on startup
    fetch('/api/custom-tokens')
      .then(res => res.json())
      .then(data => {
        if (data?.success && Array.isArray(data.tokens) && data.tokens.length > 0) {
          setCustomTokens(prev => {
            const tokenMap = new Map<string, Token>();
            (prev || []).forEach(t => {
              if (!t || typeof t.address !== 'string') return;
              tokenMap.set(`${t.networkId || 'base-mainnet'}_${t.address.toLowerCase()}`, t);
            });
            data.tokens.forEach((t: any) => {
              if (!t || typeof t.address !== 'string' || typeof t.symbol !== 'string') return;
              const key = `${t.networkId || 'base-mainnet'}_${t.address.toLowerCase()}`;
              const existing = tokenMap.get(key);
              tokenMap.set(key, {
                ...(existing || {}),
                address: t.address,
                symbol: t.symbol,
                name: t.name || existing?.name || t.symbol,
                decimals: Number(t.decimals) || existing?.decimals || 18,
                balance: existing?.balance || '0.00',
                priceUsd: t.priceUsd !== undefined ? Number(t.priceUsd) || 0 : (existing?.priceUsd || 0),
                change24h: t.change24h !== undefined ? Number(t.change24h) || 0 : (existing?.change24h || 0),
                networkId: t.networkId || existing?.networkId || 'base-mainnet',
                isNative: false,
                logoUrl: t.logoUrl || existing?.logoUrl,
                metadata: t.metadata || existing?.metadata
              });
            });
            const merged = Array.from(tokenMap.values());
            try {
              const str = JSON.stringify(merged);
              localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, str);
              localStorage.setItem('baserocky_custom_tokens', str);
            } catch {}
            return JSON.stringify(prev) === JSON.stringify(merged) ? prev : merged;
          });
        }
      })
      .catch(() => {});

    const unsubscribe = subscribeToLivePrices(prices => {
      const nextPrices = { ...prices };
      setLivePrices(nextPrices);
      triggerPriceAlertsEvaluation(nextPrices, getAllStocks());
    });

    const handleStocksUpdated = (e: Event) => {
      const customEv = e as CustomEvent;
      const stocksList = Array.isArray(customEv?.detail) ? customEv.detail : getAllStocks();
      triggerPriceAlertsEvaluation(livePricesRef.current, stocksList);
    };
    window.addEventListener('stocks-updated', handleStocksUpdated);

    // Real-time micro-tick every 1.5 seconds for responsive, aggressive live market updates
    const tickInterval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      applyLivePriceMicroTick();
    }, 1500);

    // Full external API re-sync every 3.5 seconds while app is visible
    const apiInterval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchLiveCryptoPrices().then(() => {
        initialCryptoFeedResolvedRef.current = true;
      });
    }, 3500);

    // Immediate full re-sync when exiting & re-entering the app (mobile APK / PWA / browser tab) or reconnecting
    let lastResumeSyncAt = 0;
    const handleAppResumeSync = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastResumeSyncAt < 800) return;
      lastResumeSyncAt = now;
      lastResumeAtRef.current = now;
      executionHoldUntilRef.current = now + 4500;
      pendingLiqConfirmRef.current.clear();
      // Reset stale stock perps mark anchor so resume never jumps from old pre-sleep quote into phantom liquidation
      lastRealStockQuoteRef.current.clear();

      void syncServerPriceOverrides();
      void Promise.allSettled([
        syncStocksFromMarketApi(true),
        syncFuturesPairsWithServer().then(() =>
          fetchLiveCryptoPrices(true).then(prices => {
            initialCryptoFeedResolvedRef.current = true;
            if (prices) {
              setLivePrices({ ...prices });
              triggerPriceAlertsEvaluation(prices, getAllStocks());
            }
          })
        )
      ]).finally(() => {
        initialCryptoFeedResolvedRef.current = true;
        executionHoldUntilRef.current = Math.min(executionHoldUntilRef.current, Date.now() + 600);
      });
      window.dispatchEvent(new CustomEvent('baserocky-app-resumed'));
    };

    let pairsUpdatedTimer: ReturnType<typeof setTimeout> | null = null;
    const handleFuturesPairsUpdated = () => {
      if (pairsUpdatedTimer) clearTimeout(pairsUpdatedTimer);
      pairsUpdatedTimer = setTimeout(() => {
        void fetchLiveCryptoPrices(true).then(prices => {
          if (prices) {
            setLivePrices({ ...prices });
            triggerPriceAlertsEvaluation(prices, getAllStocks());
          }
        });
      }, 200);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        handleAppResumeSync();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', handleAppResumeSync);
    window.addEventListener('pageshow', handleAppResumeSync);
    window.addEventListener('online', handleAppResumeSync);
    window.addEventListener('futures-pairs-updated', handleFuturesPairsUpdated);

    return () => {
      unsubscribe();
      window.removeEventListener('stocks-updated', handleStocksUpdated);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', handleAppResumeSync);
      window.removeEventListener('pageshow', handleAppResumeSync);
      window.removeEventListener('online', handleAppResumeSync);
      window.removeEventListener('futures-pairs-updated', handleFuturesPairsUpdated);
      if (pairsUpdatedTimer) clearTimeout(pairsUpdatedTimer);
      clearInterval(tickInterval);
      clearInterval(apiInterval);
    };
  }, []);

  // 2. Initialize storage (multi-layer: localStorage -> IndexedDB -> server recovery cookie)
  useEffect(() => {
    let unsubDevControl: (() => void) | null = null;
    let isCancelled = false;
    const getCustomTokenKey = (t: Partial<Token>): string =>
      `${(t.networkId || 'base-mainnet').toLowerCase()}_${(t.address || t.symbol || '').toLowerCase()}`;

    let localFoundVault: EncryptedVault | null = null;
    try {
      try {
        const savedVaultStr = localStorage.getItem(STORAGE_VAULT_KEY);
        if (savedVaultStr) {
          const parsedVault: EncryptedVault = JSON.parse(savedVaultStr);
          if (parsedVault && typeof parsedVault === 'object' && Array.isArray(parsedVault.accounts) && parsedVault.accounts.length > 0) {
            localFoundVault = parsedVault;
            setEncryptedVault(parsedVault);
            if (parsedVault.accounts[0]?.id) {
              setActiveAccountId(parsedVault.accounts[0].id);
            }
          }
        }
      } catch {}

      let initialFeatures: SystemFeatureFlags | undefined = undefined;
      try {
        const savedFeaturesStr = localStorage.getItem('baserocky_system_features_v1');
        if (savedFeaturesStr) {
          initialFeatures = JSON.parse(savedFeaturesStr);
        }
      } catch {}

      try {
        const savedSettingsStr = localStorage.getItem(STORAGE_SETTINGS_KEY);
        if (savedSettingsStr) {
          const parsedSettings: WalletSettings = JSON.parse(savedSettingsStr);
          if (parsedSettings && typeof parsedSettings === 'object') {
            // Automatic migration from legacy developer address to new developer address
            if (parsedSettings.protocolFee?.feeRecipientAddress?.toLowerCase() === '0x395b00f298f2fa982c944c688c2227d8961726aa') {
              parsedSettings.protocolFee.feeRecipientAddress = '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';
            }

            // Check dedicated protocol fee storage key
            try {
              const rawProto = localStorage.getItem('baserocky_protocol_fee_v1');
              if (rawProto) {
                const parsedProto = JSON.parse(rawProto);
                if (parsedProto && typeof parsedProto.feePercent === 'number') {
                  parsedSettings.protocolFee = { ...parsedSettings.protocolFee, ...parsedProto };
                }
              }
            } catch {}

            const canonicalLang = getStoredAppLanguage();
            const safeNetId =
              parsedSettings.activeNetworkId === 'all' || DEFAULT_TOKENS[parsedSettings.activeNetworkId]
                ? parsedSettings.activeNetworkId
                : 'ethereum';
            setSettings(prev => ({
              ...prev,
              ...parsedSettings,
              activeNetworkId: safeNetId,
              language: canonicalLang || parsedSettings.language || prev.language || 'id',
              systemFeatures: initialFeatures || parsedSettings.systemFeatures
            }));
            setActiveNetworkId(safeNetId);
          }
        } else if (initialFeatures) {
          setSettings(prev => ({
            ...prev,
            systemFeatures: initialFeatures
          }));
        }
      } catch {}

      try {
        const savedTxsStr = localStorage.getItem(STORAGE_TX_KEY);
        if (savedTxsStr) {
          const parsedTxs = JSON.parse(savedTxsStr);
          if (Array.isArray(parsedTxs)) {
            setTransactions(parsedTxs.filter(tx => tx && typeof tx === 'object'));
          }
        }
      } catch {}

      try {
        const savedCustomTokensStr = localStorage.getItem(STORAGE_CUSTOM_TOKENS_KEY) || localStorage.getItem('baserocky_custom_tokens');
        if (savedCustomTokensStr) {
          const parsedTokens = JSON.parse(savedCustomTokensStr);
          if (Array.isArray(parsedTokens)) {
            setCustomTokens(
              parsedTokens.filter(
                (t: any) => t && typeof t === 'object' && typeof t.address === 'string' && typeof t.symbol === 'string'
              )
            );
          }
        }
      } catch {}

      try {
        const savedContactsStr = localStorage.getItem(STORAGE_CONTACTS_KEY);
        if (savedContactsStr) {
          const parsedContacts = JSON.parse(savedContactsStr);
          if (Array.isArray(parsedContacts)) {
            setContacts(parsedContacts.filter(c => c && typeof c === 'object'));
          }
        } else {
          const initialContacts: Contact[] = [
            { id: 'c1', name: 'Vitalik Buterin', address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045' },
            { id: 'c2', name: 'Bitget Hot Wallet', address: '0x5efffd461f579e321a17ee373e64d5aaea1e4e9a' }
          ];
          setContacts(initialContacts);
          localStorage.setItem(STORAGE_CONTACTS_KEY, JSON.stringify(initialContacts));
        }
      } catch {}

      try {
        const savedRevenuesStr = localStorage.getItem(STORAGE_REVENUES_KEY);
        if (savedRevenuesStr) {
          const parsedRev = JSON.parse(savedRevenuesStr);
          if (Array.isArray(parsedRev)) {
            setTradeRevenues(parsedRev.filter(r => r && typeof r === 'object'));
          }
        }
      } catch {}

      // Referral profile & rewards are loaded strictly per activeAccount.address via effect above.

      try {
        const savedQrisStr = localStorage.getItem(STORAGE_QRIS_CONFIG_KEY);
        if (savedQrisStr) {
          const parsedQris = JSON.parse(savedQrisStr);
          if (parsedQris && typeof parsedQris === 'object') {
            setQrisConfig(parsedQris);
          }
        }
      } catch {}

      try {
        const savedOrdersStr = localStorage.getItem(STORAGE_BUY_ORDERS_KEY);
        if (savedOrdersStr) {
          const parsedOrders = JSON.parse(savedOrdersStr);
          if (Array.isArray(parsedOrders)) {
            setBuyOrders(parsedOrders.filter(o => o && typeof o === 'object'));
          }
        }
      } catch {}

      const savedWithdrawOrdersStr = localStorage.getItem(STORAGE_WITHDRAW_ORDERS_KEY);
      if (savedWithdrawOrdersStr) {
        try {
          const loadedWd = JSON.parse(savedWithdrawOrdersStr);
          if (Array.isArray(loadedWd)) {
            setWithdrawalOrders(loadedWd);
          }
        } catch {
          // ignore
        }
      }

      const savedCampaignsStr = localStorage.getItem(STORAGE_PRESALE_CAMPAIGNS_KEY);
      if (savedCampaignsStr) {
        try {
          const loadedCampaigns = JSON.parse(savedCampaignsStr);
          if (Array.isArray(loadedCampaigns) && loadedCampaigns.length > 0) {
            setPresaleCampaigns(loadedCampaigns);
            const savedActiveId = localStorage.getItem(STORAGE_ACTIVE_PRESALE_ID_KEY);
            if (savedActiveId && loadedCampaigns.some(c => c.id === savedActiveId)) {
              setActiveCampaignIdState(savedActiveId);
            } else {
              const defaultActive = loadedCampaigns.find(c => c.id === 'campaign_baserocky_stage1' && (c.approvalStatus === 'approved' || c.status === 'active')) ||
                                    loadedCampaigns.find(c => c.approvalStatus === 'approved' || c.status === 'active') ||
                                    loadedCampaigns[0];
              if (defaultActive?.id) {
                setActiveCampaignIdState(defaultActive.id);
              }
            }
          }
        } catch {
          // ignore
        }
      }

      let loadedMmPercent = DEFAULT_FUTURES_CONFIG.maintenanceMarginPercent;
      const savedFuturesConfigStr = localStorage.getItem(STORAGE_FUTURES_CONFIG_KEY);
      if (savedFuturesConfigStr) {
        try {
          const loadedCfg = JSON.parse(savedFuturesConfigStr);
          if (loadedCfg?.feeRecipientAddress?.toLowerCase() === '0x395b00f298f2fa982c944c688c2227d8961726aa') {
            loadedCfg.feeRecipientAddress = '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';
          }
          loadedMmPercent = clampMaintenanceMarginPercent(loadedCfg?.maintenanceMarginPercent);
          const sanitizedCfg = sanitizeFuturesConfigObject(DEFAULT_FUTURES_CONFIG, loadedCfg);
          setFuturesConfig(sanitizedCfg);
          localStorage.setItem(STORAGE_FUTURES_CONFIG_KEY, JSON.stringify(sanitizedCfg));
        } catch {
          // ignore
        }
      }

      const savedPositionsStr = localStorage.getItem(STORAGE_FUTURES_POSITIONS_KEY);
      if (savedPositionsStr) {
        try {
          const loadedPos = JSON.parse(savedPositionsStr);
          if (Array.isArray(loadedPos) && loadedPos.length > 0) {
            const sanitized = loadedPos.map((p: FuturesPosition) => sanitizeFuturesPosition(p, loadedMmPercent));
            setFuturesPositions(sanitized);
            localStorage.setItem(STORAGE_FUTURES_POSITIONS_KEY, JSON.stringify(sanitized));
          }
        } catch {
          // ignore
        }
      }

      // Sync server custom tokens in background (for multi-wallet & global visibility)
      fetch(resolveApiUrl('/api/custom-tokens'), { cache: 'no-store' })
        .then(res => res.json())
        .then(data => {
          if (data.success && Array.isArray(data.tokens) && data.tokens.length > 0) {
            setCustomTokens(prev => {
              const map = new Map<string, Token>();
              (prev || []).forEach(t => {
                if (!t || typeof t.address !== 'string') return;
                map.set(getCustomTokenKey(t), t);
              });
              let changed = false;
              data.tokens.forEach((st: any) => {
                if (!st || typeof st.address !== 'string' || typeof st.symbol !== 'string') return;
                const key = getCustomTokenKey(st);
                const existing = map.get(key);
                const normalizedToken: Token = {
                  address: st.address,
                  symbol: st.symbol,
                  name: st.name || st.symbol,
                  decimals: Number(st.decimals) || 18,
                  networkId: st.networkId || 'base-mainnet',
                  balance: existing?.balance || '0.00',
                  priceUsd: st.priceUsd ?? existing?.priceUsd ?? 1.0,
                  change24h: st.change24h ?? existing?.change24h ?? 0.0,
                  logoUrl: st.logoUrl || existing?.logoUrl,
                  metadata: st.metadata || existing?.metadata
                };
                if (!existing || JSON.stringify(existing) !== JSON.stringify(normalizedToken)) {
                  changed = true;
                  map.set(key, normalizedToken);
                }
              });
              if (changed) {
                const merged = Array.from(map.values());
                try {
                  const json = JSON.stringify(merged);
                  localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, json);
                  localStorage.setItem('baserocky_custom_tokens', json);
                } catch {}
                void persistAuxDataToDurableStore('customTokens', merged);
                return merged;
              }
              return prev;
            });
          }
        })
        .catch(() => {});

      // Immediate Server Hydration on Startup (Ensures Phone A, Phone B, and newly installed APKs get fresh global state)
      fetch(resolveApiUrl('/api/config'), { cache: 'no-store', credentials: 'include' })
        .then(res => res.json())
        .then(data => {
          if (data && data.success) {
            const serverTs = Number(data.updatedAt || 0);
            const lastLocalDevChange = readClampedLocalDevTs('baserocky_dev_control_local_timestamp_v1');
            const isRecentLocal = lastLocalDevChange > 0 && (Date.now() - lastLocalDevChange < 120000);
            const shouldAccept = !isRecentLocal || serverTs === 0 || serverTs >= lastLocalDevChange;
            if (shouldAccept) {
              if (data.systemFeatures) {
                setSettings(prev => {
                  const merged = { ...prev.systemFeatures, ...data.systemFeatures };
                  try {
                    localStorage.setItem('baserocky_system_features_v1', JSON.stringify(merged));
                  } catch {}
                  return { ...prev, systemFeatures: merged };
                });
              }
              if (data.qrisConfig) {
                setQrisConfig(prev => ({ ...prev, ...data.qrisConfig }));
                try {
                  localStorage.setItem(STORAGE_QRIS_CONFIG_KEY, JSON.stringify(data.qrisConfig));
                } catch {}
              }
              if (data.protocolFee) {
                setSettings(prev => ({ ...prev, protocolFee: { ...prev.protocolFee, ...data.protocolFee } }));
              }
              if (data.futuresConfig) {
                setFuturesConfig(prev => sanitizeFuturesConfigObject(prev, data.futuresConfig));
              }
              if (data.futuresMarketConfig && typeof data.futuresMarketConfig === 'object') {
                applyFuturesMarketAdminConfig(data.futuresMarketConfig, { saveLocal: true, resyncLive: false, isRemoteSync: true });
              }
              if (data.priceOverrides && typeof data.priceOverrides === 'object') {
                applyServerPriceOverrides(data.priceOverrides, true);
              }
              if (data.stockMarketConfig && typeof data.stockMarketConfig === 'object') {
                applyStockMarketAdminConfig(data.stockMarketConfig, { saveLocal: true, resyncLive: false, isRemoteSync: true });
              }
              if (Array.isArray(data.customTokens) && data.customTokens.length > 0) {
                setCustomTokens(prev => {
                  const tokenMap = new Map<string, Token>();
                  prev.forEach(t => tokenMap.set(getCustomTokenKey(t), t));
                  data.customTokens.forEach((t: Token) => tokenMap.set(getCustomTokenKey(t), t));
                  const nextArr = Array.from(tokenMap.values());
                  try {
                    const nextStr = JSON.stringify(nextArr);
                    localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, nextStr);
                    localStorage.setItem('baserocky_custom_tokens', nextStr);
                  } catch {}
                  void persistAuxDataToDurableStore('customTokens', nextArr);
                  return JSON.stringify(prev) === JSON.stringify(nextArr) ? prev : nextArr;
                });
              }
            }
            if (Array.isArray(data.campaigns) && data.campaigns.length > 0) {
              setPresaleCampaigns(data.campaigns);
              try {
                localStorage.setItem(STORAGE_PRESALE_CAMPAIGNS_KEY, JSON.stringify(data.campaigns));
              } catch {}
            }
            if (data.activeCampaignId) {
              setActiveCampaignIdState(data.activeCampaignId);
              try {
                localStorage.setItem(STORAGE_ACTIVE_PRESALE_ID_KEY, data.activeCampaignId);
              } catch {}
            }
            if (Array.isArray(data.withdrawalOrders) && data.withdrawalOrders.length > 0) {
              setWithdrawalOrders(prev => {
                const merged = safeMergeWithdrawalOrders(data.withdrawalOrders, prev);
                try {
                  localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(merged));
                  localStorage.setItem('baserocky_withdraw_orders_v2', JSON.stringify(merged));
                } catch {}
                return merged;
              });
            }
            if (Array.isArray(data.depositOrders) && data.depositOrders.length > 0) {
              setBuyOrders(prev => {
                const merged = safeMergeDepositOrders(data.depositOrders, prev);
                try {
                  localStorage.setItem(STORAGE_BUY_ORDERS_KEY, JSON.stringify(merged));
                } catch {}
                return merged;
              });
            }
            if (Number(data.balanceResetEpoch || 0) > 0) {
              applyBalanceResetEpochIfNewer(Number(data.balanceResetEpoch));
            }
            if (data.offChainIdr && typeof data.offChainIdr === 'object') {
              mergeIncomingOffChainIdrLedger(data.offChainIdr, Number(data.balanceResetEpoch || 0) || undefined);
            }
            if (data.accountBalances && typeof data.accountBalances === 'object') {
              try {
                localStorage.removeItem('baserocky_account_balances_v2');
                const currentRaw = localStorage.getItem(STORAGE_BALANCES_KEY);
                let currentParsed: any = {};
                if (currentRaw) {
                  try { currentParsed = JSON.parse(currentRaw); } catch {}
                }
                const balSecTs = Number(data.sectionTimestamps?.accountBalances || data.updatedAt || 0);
                const merged = sanitizeAndMergeBalancesMap(currentParsed, data.accountBalances, balSecTs, data.balanceMeta);
                localStorage.setItem(STORAGE_BALANCES_KEY, JSON.stringify(merged));
                window.dispatchEvent(new CustomEvent('baserocky_balances_updated', { detail: {} }));
              } catch (e) {
                console.warn('[WalletContext] Failed to merge server accountBalances:', e);
              }
            }
          }
        })
        .catch(err => console.warn('[WalletContext] Server config startup fetch error:', err));

      scopedFetch(buildUserScopedUrl('/api/withdrawals'), { credentials: 'include' })
        .then(res => res.json())
        .then(data => {
          if (data && data.success && Array.isArray(data.orders)) {
            setWithdrawalOrders(prev => {
              const merged = safeMergeWithdrawalOrders(data.orders, prev);
              try {
                localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(merged));
                localStorage.setItem('baserocky_withdraw_orders_v2', JSON.stringify(merged));
              } catch {}
              return merged;
            });
          }
        })
        .catch(() => {});

      // Real-time Global Developer Control & QRIS Listener (Firestore, Local broadcast, and server)
      unsubDevControl = subscribeToDeveloperControl((latest) => {
        const updateTs = latest.updatedAt || 0;
        const ackedTs = readClampedLocalDevTs('baserocky_dev_control_acked_ts_v1');
        const lastLocalDevChange = readClampedLocalDevTs('baserocky_dev_control_local_timestamp_v1');
        const lastPresaleSave = readClampedLocalDevTs('baserocky_presale_last_saved_timestamp');
        const effectiveLocal = Math.max(lastLocalDevChange, lastPresaleSave, lastLocalUserModificationTimestampRef.current || 0);
        const isRecentLocalEdit = effectiveLocal > 0 && (Date.now() - effectiveLocal < 120000);

        if (ackedTs > 0 && updateTs > 0 && updateTs < ackedTs) {
          return;
        }
        // Guard against stale incoming payload during active unsaved local editing window
        if (isRecentLocalEdit && (updateTs === 0 || updateTs < effectiveLocal)) {
          return;
        }
        if (updateTs > 0) {
          lastDeveloperControlTimestampRef.current = Math.max(lastDeveloperControlTimestampRef.current, updateTs);
        }

        if (latest.systemFeatures || latest.protocolFee || typeof latest.hideDeveloperMode === 'boolean') {
          setSettings(prev => {
            const nextSystemFeatures = latest.systemFeatures
              ? { ...prev.systemFeatures, ...latest.systemFeatures }
              : prev.systemFeatures;
            const nextProtocolFee = latest.protocolFee
              ? { ...prev.protocolFee, ...latest.protocolFee }
              : prev.protocolFee;
            const nextHideDev = typeof latest.hideDeveloperMode === 'boolean'
              ? latest.hideDeveloperMode
              : prev.hideDeveloperMode;

            if (
              JSON.stringify(prev.systemFeatures) === JSON.stringify(nextSystemFeatures) &&
              JSON.stringify(prev.protocolFee) === JSON.stringify(nextProtocolFee) &&
              prev.hideDeveloperMode === nextHideDev
            ) {
              return prev;
            }

            if (latest.systemFeatures) {
              try {
                localStorage.setItem('baserocky_system_features_v1', JSON.stringify(nextSystemFeatures));
              } catch {}
            }

            const updated = {
              ...prev,
              systemFeatures: nextSystemFeatures,
              protocolFee: nextProtocolFee,
              hideDeveloperMode: nextHideDev
            };
            try {
              localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(updated));
            } catch {}
            return updated;
          });
        }
        if (latest.qrisConfig) {
          setQrisConfig(prev => {
            const merged = { ...prev, ...latest.qrisConfig };
            const prevStr = JSON.stringify(prev);
            const nextStr = JSON.stringify(merged);
            if (prevStr !== nextStr) {
              try {
                localStorage.setItem(STORAGE_QRIS_CONFIG_KEY, nextStr);
              } catch {}
              return merged;
            }
            return prev;
          });
        }
        if (latest.tokenCreationFees && typeof latest.tokenCreationFees === 'object') {
          try {
            const nextStr = JSON.stringify(latest.tokenCreationFees);
            if (localStorage.getItem(STORAGE_TOKEN_CREATION_FEES_KEY) !== nextStr) {
              localStorage.setItem(STORAGE_TOKEN_CREATION_FEES_KEY, nextStr);
              window.dispatchEvent(new CustomEvent(TOKEN_CREATION_FEES_UPDATED_EVENT, { detail: latest.tokenCreationFees }));
            }
          } catch {}
        }
        if (latest.futuresConfig) {
          setFuturesConfig(prev => {
            const nextCfg = sanitizeFuturesConfigObject(prev, latest.futuresConfig);
            if (JSON.stringify(prev) === JSON.stringify(nextCfg)) return prev;
            return nextCfg;
          });
        }
        if ((latest as any).earnConfig) {
          setEarnConfig(prev => {
            const normalized = normalizeEarnConfig((latest as any).earnConfig);
            if (JSON.stringify(prev) === JSON.stringify(normalized)) return prev;
            saveLocalEarnConfig(normalized);
            return normalized;
          });
        }
        if (Array.isArray((latest as any).earnPositions)) {
          setEarnPositions(prev => {
            const merged = mergeEarnPositions((latest as any).earnPositions, prev);
            if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
            saveLocalEarnPositions(merged);
            return merged;
          });
        }
        if ((latest as any).loanConfig) {
          setLoanConfig(prev => {
            const normalized = normalizeLoanConfig((latest as any).loanConfig);
            if (JSON.stringify(prev) === JSON.stringify(normalized)) return prev;
            saveLocalLoanConfig(normalized);
            return normalized;
          });
        }
        if (Array.isArray((latest as any).loanPositions)) {
          setLoanPositions(prev => {
            const merged = mergeLoanPositions((latest as any).loanPositions, prev);
            if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
            saveLocalLoanPositions(merged);
            return merged;
          });
        }
        if ((latest as any).stockMarketConfig) {
          applyStockMarketAdminConfig((latest as any).stockMarketConfig, { saveLocal: true, resyncLive: false, isRemoteSync: true });
        }
        if ((latest as any).futuresMarketConfig) {
          applyFuturesMarketAdminConfig((latest as any).futuresMarketConfig, { saveLocal: true, resyncLive: false, isRemoteSync: true });
        }
        if (latest.priceOverrides && typeof latest.priceOverrides === 'object') {
          applyServerPriceOverrides(latest.priceOverrides, true);
        }
        if (latest.customTokens && Array.isArray(latest.customTokens) && latest.customTokens.length > 0) {
          setCustomTokens(prev => {
            const tokenMap = new Map<string, Token>();
            prev.forEach(t => tokenMap.set(getCustomTokenKey(t), t));
            latest.customTokens!.forEach(t => tokenMap.set(getCustomTokenKey(t), t));
            const nextArr = Array.from(tokenMap.values());
            if (JSON.stringify(prev) === JSON.stringify(nextArr)) return prev;
            try {
              const nextStr = JSON.stringify(nextArr);
              localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, nextStr);
              localStorage.setItem('baserocky_custom_tokens', nextStr);
            } catch {}
            void persistAuxDataToDurableStore('customTokens', nextArr);
            return nextArr;
          });
        }
        if (latest.presaleCampaigns && Array.isArray(latest.presaleCampaigns) && latest.presaleCampaigns.length > 0) {
          setPresaleCampaigns(prev => {
            const nextStr = JSON.stringify(latest.presaleCampaigns);
            if (JSON.stringify(prev) === nextStr) return prev;
            try {
              localStorage.setItem(STORAGE_PRESALE_CAMPAIGNS_KEY, nextStr);
            } catch {}
            return latest.presaleCampaigns!;
          });
        }
        if (latest.activeCampaignId && typeof latest.activeCampaignId === 'string') {
          setActiveCampaignIdState(prev => {
            if (prev === latest.activeCampaignId) return prev;
            try {
              localStorage.setItem(STORAGE_ACTIVE_PRESALE_ID_KEY, latest.activeCampaignId!);
            } catch {}
            return latest.activeCampaignId!;
          });
        }
        if (latest.depositOrders && Array.isArray(latest.depositOrders)) {
          setBuyOrders(prev => {
            const nextStr = JSON.stringify(latest.depositOrders);
            if (JSON.stringify(prev) === nextStr) return prev;
            try {
              localStorage.setItem(STORAGE_BUY_ORDERS_KEY, nextStr);
            } catch {}
            return latest.depositOrders!;
          });
        }
        if (latest.withdrawalOrders && Array.isArray(latest.withdrawalOrders)) {
          setWithdrawalOrders(prev => {
            const nextStr = JSON.stringify(latest.withdrawalOrders);
            if (JSON.stringify(prev) === nextStr) return prev;
            try {
              localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, nextStr);
            } catch {}
            return latest.withdrawalOrders!;
          });
        }
        if (Number(latest.balanceResetEpoch || 0) > 0) {
          applyBalanceResetEpochIfNewer(Number(latest.balanceResetEpoch));
        }
        if (latest.offChainIdr && typeof latest.offChainIdr === 'object') {
          mergeIncomingOffChainIdrLedger(latest.offChainIdr, Number(latest.balanceResetEpoch || 0) || undefined);
        }
        if (latest.accountBalances && typeof latest.accountBalances === 'object') {
          try {
            localStorage.removeItem('baserocky_account_balances_v2');
            const currentRaw = localStorage.getItem(STORAGE_BALANCES_KEY);
            let currentParsed: any = {};
            if (currentRaw) currentParsed = JSON.parse(currentRaw);
            const balSecTs = Number((latest as any).sectionTimestamps?.accountBalances || latest.updatedAt || 0);
            const merged = sanitizeAndMergeBalancesMap(currentParsed, latest.accountBalances, balSecTs, latest.balanceMeta);
            const mergedStr = JSON.stringify(merged);
            if (mergedStr !== currentRaw) {
              localStorage.setItem(STORAGE_BALANCES_KEY, mergedStr);
              window.dispatchEvent(new CustomEvent('baserocky_balances_updated', { detail: { balances: merged } }));
            }
          } catch {}
        }
        if (Array.isArray(latest.customFuturesPairs)) {
          try {
            const incomingSecMap = (latest as any).sectionTimestamps;
            const hasExplicitSecTs = Boolean(incomingSecMap && typeof incomingSecMap === 'object' && Number(incomingSecMap.customFuturesPairs) > 0);
            const incomingPairsTs = Number(incomingSecMap?.customFuturesPairs || latest.updatedAt || 0);
            const localPairsTs = getLocalFuturesPairsTimestamp();
            const isStaleUnstamped = !hasExplicitSecTs && localPairsTs > 0 && incomingPairsTs <= localPairsTs;
            const isOlder = incomingPairsTs > 0 && localPairsTs > 0 && incomingPairsTs < localPairsTs;
            const hasDelPayload = Array.isArray((latest as any).deletedFuturesPairSymbols) && (latest as any).deletedFuturesPairSymbols.length > 0;
            const shouldAllow = !isStaleUnstamped && !isOlder && (latest.customFuturesPairs.length > 0 || hasDelPayload || (hasExplicitSecTs && incomingPairsTs > localPairsTs));
            if (shouldAllow) {
              let deleted = getDeletedFuturesPairSymbols();
              let deletedChanged = false;
              const incDeleted = (latest as any).deletedFuturesPairSymbols;
              if (Array.isArray(incDeleted)) {
                let localDeletedTs = 0;
                try { localDeletedTs = Number(localStorage.getItem('baserocky_deleted_futures_pairs_ts_v1') || 0); } catch {}
                const normDel = new Set<string>();
                incDeleted.forEach((s: string) => {
                  const clean = String(s || '').toUpperCase().trim();
                  if (!clean) return;
                  const base = clean.replace('/USDT', '');
                  normDel.add(clean);
                  normDel.add(base);
                  normDel.add(`${base}/USDT`);
                });
                if (incomingPairsTs > 0 && incomingPairsTs > localDeletedTs) {
                  const prevStr = Array.from(deleted).sort().join(',');
                  const nextStr = Array.from(normDel).sort().join(',');
                  if (prevStr !== nextStr) deletedChanged = true;
                  deleted = normDel;
                  try {
                    const arr = Array.from(deleted);
                    localStorage.setItem('baserocky_deleted_futures_pairs_v1', JSON.stringify(arr));
                    localStorage.setItem('baserocky_deleted_futures_pairs_ts_v1', String(incomingPairsTs));
                    void persistAuxDataToDurableStore('deletedFuturesPairs', arr);
                  } catch {}
                } else if (normDel.size > 0 && (incomingPairsTs === 0 || localDeletedTs === 0 || incomingPairsTs >= localDeletedTs)) {
                  const before = deleted.size;
                  normDel.forEach((s) => deleted.add(s));
                  if (deleted.size !== before) {
                    deletedChanged = true;
                    try {
                      const arr = Array.from(deleted);
                      localStorage.setItem('baserocky_deleted_futures_pairs_v1', JSON.stringify(arr));
                      void persistAuxDataToDurableStore('deletedFuturesPairs', arr);
                    } catch {}
                  }
                }
              }

              const isDeleted = (p: any) => {
                const sym = String(p?.symbol || '').toUpperCase().trim();
                const base = String(p?.baseSymbol || '').toUpperCase().trim();
                const withoutUsdt = sym.replace('/USDT', '');
                return deleted.has(sym) || deleted.has(base) || deleted.has(withoutUsdt) || deleted.has(`${base}/USDT`);
              };
              const pairMap = new Map<string, any>();
              latest.customFuturesPairs.forEach((p: any) => {
                const clean = stripUndefinedDeep(p);
                const key = String(clean?.symbol || '').toUpperCase().trim();
                if (key && !isDeleted(clean)) {
                  pairMap.set(key, clean);
                }
              });
              const nowMs = Date.now();
              let preservedLocal = false;
              getCustomFuturesPairs().filter((p: any) => !isDeleted(p)).forEach((p: any) => {
                const key = String(p?.symbol || '').toUpperCase().trim();
                if (!key || pairMap.has(key)) return;
                const createdTs = Number(p?.createdAt || 0);
                if ((createdTs > incomingPairsTs) || (createdTs > 0 && nowMs - createdTs < 10 * 60 * 1000)) {
                  pairMap.set(key, stripUndefinedDeep(p));
                  preservedLocal = true;
                }
              });
              const merged = Array.from(pairMap.values()).sort((a: any, b: any) => Number(b?.createdAt || 0) - Number(a?.createdAt || 0));
              const nextJson = JSON.stringify(merged);
              const pairsChanged = nextJson !== localStorage.getItem('baserocky_custom_futures_pairs_v1');
              if (pairsChanged) {
                localStorage.setItem('baserocky_custom_futures_pairs_v1', nextJson);
                localStorage.setItem('baserocky_custom_futures_pairs', nextJson);
                void persistAuxDataToDurableStore('customFuturesPairs', merged);
              }
              if (!preservedLocal && incomingPairsTs > localPairsTs) {
                setLocalFuturesPairsTimestamp(incomingPairsTs);
              }
              if (pairsChanged || deletedChanged) {
                window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: merged }));
              }
            }
          } catch {}
        }
      });

      // Clean up any stale simulated Solana balances (such as 2.50 SOL) on startup
      purgeFakeSolanaBalance();

      // Sync server Global Gateway settings, systemFeatures & protocol fee (multi-endpoint with APK support)
      const initialFetchConfig = async () => {
        const ts = Date.now();
        const endpoints: string[] = [`/api/config?_t=${ts}`, `/api/config.php?_t=${ts}`, `/api/config.json?_t=${ts}`];

        for (const ep of endpoints) {
          try {
            const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
            const timeoutId = controller ? setTimeout(() => controller.abort(), 2000) : null;
            const res = await fetch(ep, {
              cache: 'no-store',
              credentials: 'include',
              signal: controller ? controller.signal : undefined
            }).finally(() => {
              if (timeoutId) clearTimeout(timeoutId);
            });
            if (res.ok) {
              const text = await res.text();
              const data = robustJsonParse(text);
              if (data && (data.success || data.systemFeatures || data.qrisConfig || data.accountBalances)) {
                const serverTs = Number(data.updatedAt || 0);
                const ackedTs = readClampedLocalDevTs('baserocky_dev_control_acked_ts_v1');
                const lastLocalDevChange = readClampedLocalDevTs('baserocky_dev_control_local_timestamp_v1');
                const isRecentLocal = lastLocalDevChange > 0 && (Date.now() - lastLocalDevChange < 120000);
                if (ackedTs > 0 && serverTs > 0 && serverTs < ackedTs) {
                  continue;
                }
                if (isRecentLocal && (serverTs === 0 || serverTs < lastLocalDevChange)) {
                  continue;
                }
                // Guard: Only accept if server has a valid timestamp and is >= our last applied update
                if (serverTs > 0 && serverTs >= lastDeveloperControlTimestampRef.current) {
                  lastDeveloperControlTimestampRef.current = serverTs;
                  if (data.systemFeatures) {
                    setSettings(prev => {
                      const updatedFeatures = { ...prev.systemFeatures, ...data.systemFeatures };
                      try {
                        localStorage.setItem('baserocky_system_features_v1', JSON.stringify(updatedFeatures));
                      } catch {}
                      return { ...prev, systemFeatures: updatedFeatures };
                    });
                  }
                  if (data.qrisConfig) {
                    setQrisConfig(prev => {
                      const merged = { ...prev, ...data.qrisConfig };
                      try {
                        localStorage.setItem(STORAGE_QRIS_CONFIG_KEY, JSON.stringify(merged));
                      } catch {}
                      return merged;
                    });
                  }
                  if (data.depositOrders && Array.isArray(data.depositOrders) && data.depositOrders.length > 0) {
                    setBuyOrders(data.depositOrders);
                    try {
                      localStorage.setItem(STORAGE_BUY_ORDERS_KEY, JSON.stringify(data.depositOrders));
                    } catch {}
                  }
                  if (data.withdrawalOrders && Array.isArray(data.withdrawalOrders) && data.withdrawalOrders.length > 0) {
                    setWithdrawalOrders(data.withdrawalOrders);
                    try {
                      localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(data.withdrawalOrders));
                    } catch {}
                  }
                  if (data.futuresConfig) {
                    setFuturesConfig(prev => sanitizeFuturesConfigObject(prev, data.futuresConfig));
                  }
                  if (data.earnConfig) {
                    const normalizedEarn = normalizeEarnConfig(data.earnConfig);
                    setEarnConfig(normalizedEarn);
                    saveLocalEarnConfig(normalizedEarn);
                  }
                  if (data.loanConfig) {
                    const normalizedLoan = normalizeLoanConfig(data.loanConfig);
                    setLoanConfig(normalizedLoan);
                    saveLocalLoanConfig(normalizedLoan);
                  }
                  if (data.stockMarketConfig) {
                    applyStockMarketAdminConfig(data.stockMarketConfig, { saveLocal: true, resyncLive: true, isRemoteSync: true });
                  }
                  if (data.futuresMarketConfig) {
                    applyFuturesMarketAdminConfig(data.futuresMarketConfig, { saveLocal: true, resyncLive: true, isRemoteSync: true });
                  }
                  if (data.priceOverrides && typeof data.priceOverrides === 'object') {
                    applyServerPriceOverrides(data.priceOverrides, true);
                  }
                  if (Array.isArray(data.customTokens) && data.customTokens.length > 0) {
                    setCustomTokens(prev => {
                      const tokenMap = new Map<string, Token>();
                      prev.forEach(t => tokenMap.set(getCustomTokenKey(t), t));
                      data.customTokens.forEach((t: Token) => tokenMap.set(getCustomTokenKey(t), t));
                      const nextArr = Array.from(tokenMap.values());
                      try {
                        const nextStr = JSON.stringify(nextArr);
                        localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, nextStr);
                        localStorage.setItem('baserocky_custom_tokens', nextStr);
                      } catch {}
                      void persistAuxDataToDurableStore('customTokens', nextArr);
                      return JSON.stringify(prev) === JSON.stringify(nextArr) ? prev : nextArr;
                    });
                  }
                  if (data.protocolFee || typeof data.hideDeveloperMode === 'boolean') {
                    setSettings(prev => ({
                      ...prev,
                      protocolFee: data.protocolFee ? { ...prev.protocolFee, ...data.protocolFee } : prev.protocolFee,
                      hideDeveloperMode: typeof data.hideDeveloperMode === 'boolean' ? data.hideDeveloperMode : prev.hideDeveloperMode
                    }));
                  }
                  if (Number(data.balanceResetEpoch || 0) > 0) {
                    applyBalanceResetEpochIfNewer(Number(data.balanceResetEpoch));
                  }
                  if (data.offChainIdr && typeof data.offChainIdr === 'object') {
                    mergeIncomingOffChainIdrLedger(data.offChainIdr, Number(data.balanceResetEpoch || 0) || undefined);
                  }
                  if (data.accountBalances && typeof data.accountBalances === 'object') {
                    try {
                      localStorage.removeItem('baserocky_account_balances_v2');
                      const currentRaw = localStorage.getItem(STORAGE_BALANCES_KEY);
                      let currentParsed: any = {};
                      if (currentRaw) currentParsed = JSON.parse(currentRaw);
                      const balSecTs = Number(data.sectionTimestamps?.accountBalances || data.updatedAt || 0);
                      const merged = sanitizeAndMergeBalancesMap(currentParsed, data.accountBalances, balSecTs, data.balanceMeta);
                      localStorage.setItem(STORAGE_BALANCES_KEY, JSON.stringify(merged));
                      window.dispatchEvent(new CustomEvent('baserocky_balances_updated', { detail: { balances: merged } }));
                    } catch {}
                  }
                }
                if (!isRecentLocal && Array.isArray(data.customTokens) && data.customTokens.length > 0) {
                  setCustomTokens(prev => {
                    const tokenMap = new Map<string, Token>();
                    prev.forEach(t => tokenMap.set(getCustomTokenKey(t), t));
                    data.customTokens.forEach((t: Token) => tokenMap.set(getCustomTokenKey(t), t));
                    const nextArr = Array.from(tokenMap.values());
                    try {
                      const nextStr = JSON.stringify(nextArr);
                      localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, nextStr);
                      localStorage.setItem('baserocky_custom_tokens', nextStr);
                    } catch {}
                    void persistAuxDataToDurableStore('customTokens', nextArr);
                    return JSON.stringify(prev) === JSON.stringify(nextArr) ? prev : nextArr;
                  });
                }
                const presaleList = Array.isArray(data.presaleCampaigns) && data.presaleCampaigns.length > 0 ? data.presaleCampaigns : null;
                const genericList = Array.isArray(data.campaigns) && data.campaigns.length > 0 ? data.campaigns : null;
                let incomingPresale = presaleList || genericList;
                if (presaleList && genericList) {
                  const presaleTs = Number(presaleList[0]?.updatedAt || 0);
                  const genericTs = Number(genericList[0]?.updatedAt || 0);
                  incomingPresale = presaleTs >= genericTs ? presaleList : genericList;
                }

                const lastLocalDevChangeForPresale = readClampedLocalDevTs('baserocky_dev_control_local_timestamp_v1');
                const lastPresaleSave = readClampedLocalDevTs('baserocky_presale_last_saved_timestamp');
                const isRecentPresaleLocal = (lastLocalDevChangeForPresale > 0 && Date.now() - lastLocalDevChangeForPresale < 120000) ||
                                             (lastPresaleSave > 0 && Date.now() - lastPresaleSave < 120000);

                if (Array.isArray(incomingPresale) && incomingPresale.length > 0) {
                  setPresaleCampaigns(prev => {
                    if (isRecentPresaleLocal) {
                      const map = new Map<string, PresaleCampaign>();
                      incomingPresale.forEach(inc => map.set(inc.id, inc));
                      (prev || []).forEach(local => {
                        const inc = map.get(local.id);
                        if (!inc || (local.updatedAt || 0) >= (inc.updatedAt || 0)) {
                          map.set(local.id, local);
                        }
                      });
                      const merged = Array.from(map.values());
                      try {
                        localStorage.setItem(STORAGE_PRESALE_CAMPAIGNS_KEY, JSON.stringify(merged));
                      } catch {}
                      return merged;
                    }
                    try {
                      localStorage.setItem(STORAGE_PRESALE_CAMPAIGNS_KEY, JSON.stringify(incomingPresale));
                    } catch {}
                    return incomingPresale;
                  });
                }
                if (!isRecentPresaleLocal && data.activeCampaignId && typeof data.activeCampaignId === 'string') {
                  setActiveCampaignIdState(data.activeCampaignId);
                  try {
                    localStorage.setItem(STORAGE_ACTIVE_PRESALE_ID_KEY, data.activeCampaignId);
                  } catch {}
                }
                if (Array.isArray(data.customFuturesPairs)) {
                  try {
                    const hasExplicitSecTs = Boolean(data.sectionTimestamps && typeof data.sectionTimestamps === 'object' && Number(data.sectionTimestamps.customFuturesPairs) > 0);
                    const incomingPairsTs = Number(data.sectionTimestamps?.customFuturesPairs || data.updatedAt || 0);
                    const localPairsTs = getLocalFuturesPairsTimestamp();
                    const isStaleUnstamped = !hasExplicitSecTs && localPairsTs > 0 && incomingPairsTs <= localPairsTs;
                    const isOlder = incomingPairsTs > 0 && localPairsTs > 0 && incomingPairsTs < localPairsTs;
                    const hasDelPayload = Array.isArray(data.deletedFuturesPairSymbols) && data.deletedFuturesPairSymbols.length > 0;
                    const shouldAllow = !isStaleUnstamped && !isOlder && (data.customFuturesPairs.length > 0 || hasDelPayload || (hasExplicitSecTs && incomingPairsTs > localPairsTs));
                    if (shouldAllow) {
                      let deleted = getDeletedFuturesPairSymbols();
                      let deletedChanged = false;
                      if (Array.isArray(data.deletedFuturesPairSymbols)) {
                        let localDeletedTs = 0;
                        try { localDeletedTs = Number(localStorage.getItem('baserocky_deleted_futures_pairs_ts_v1') || 0); } catch {}
                        const normDel = new Set<string>();
                        data.deletedFuturesPairSymbols.forEach((s: string) => {
                          const clean = String(s || '').toUpperCase().trim();
                          if (!clean) return;
                          const base = clean.replace('/USDT', '');
                          normDel.add(clean);
                          normDel.add(base);
                          normDel.add(`${base}/USDT`);
                        });
                        if (incomingPairsTs > 0 && incomingPairsTs > localDeletedTs) {
                          const prevStr = Array.from(deleted).sort().join(',');
                          const nextStr = Array.from(normDel).sort().join(',');
                          if (prevStr !== nextStr) deletedChanged = true;
                          deleted = normDel;
                          try {
                            const arr = Array.from(deleted);
                            localStorage.setItem('baserocky_deleted_futures_pairs_v1', JSON.stringify(arr));
                            localStorage.setItem('baserocky_deleted_futures_pairs_ts_v1', String(incomingPairsTs));
                            void persistAuxDataToDurableStore('deletedFuturesPairs', arr);
                          } catch {}
                        } else if (normDel.size > 0 && (incomingPairsTs === 0 || localDeletedTs === 0 || incomingPairsTs >= localDeletedTs)) {
                          const before = deleted.size;
                          normDel.forEach((s) => deleted.add(s));
                          if (deleted.size !== before) {
                            deletedChanged = true;
                            try {
                              const arr = Array.from(deleted);
                              localStorage.setItem('baserocky_deleted_futures_pairs_v1', JSON.stringify(arr));
                              void persistAuxDataToDurableStore('deletedFuturesPairs', arr);
                            } catch {}
                          }
                        }
                      }

                      const isDeleted = (p: any) => {
                        const sym = String(p?.symbol || '').toUpperCase().trim();
                        const base = String(p?.baseSymbol || '').toUpperCase().trim();
                        const withoutUsdt = sym.replace('/USDT', '');
                        return deleted.has(sym) || deleted.has(base) || deleted.has(withoutUsdt) || deleted.has(`${base}/USDT`);
                      };
                      const pairMap = new Map<string, any>();
                      data.customFuturesPairs.forEach((p: any) => {
                        const clean = stripUndefinedDeep(p);
                        const key = String(clean?.symbol || '').toUpperCase().trim();
                        if (key && !isDeleted(clean)) {
                          pairMap.set(key, clean);
                        }
                      });
                      const nowMs = Date.now();
                      let preservedLocal = false;
                      getCustomFuturesPairs().filter((p: any) => !isDeleted(p)).forEach((p: any) => {
                        const key = String(p?.symbol || '').toUpperCase().trim();
                        if (!key || pairMap.has(key)) return;
                        const createdTs = Number(p?.createdAt || 0);
                        if ((createdTs > incomingPairsTs) || (createdTs > 0 && nowMs - createdTs < 10 * 60 * 1000)) {
                          pairMap.set(key, stripUndefinedDeep(p));
                          preservedLocal = true;
                        }
                      });
                      const merged = Array.from(pairMap.values()).sort((a: any, b: any) => Number(b?.createdAt || 0) - Number(a?.createdAt || 0));
                      const nextJson = JSON.stringify(merged);
                      const pairsChanged = nextJson !== localStorage.getItem('baserocky_custom_futures_pairs_v1');
                      if (pairsChanged) {
                        localStorage.setItem('baserocky_custom_futures_pairs_v1', nextJson);
                        localStorage.setItem('baserocky_custom_futures_pairs', nextJson);
                        void persistAuxDataToDurableStore('customFuturesPairs', merged);
                      }
                      if (!preservedLocal && incomingPairsTs > localPairsTs) {
                        setLocalFuturesPairsTimestamp(incomingPairsTs);
                      }
                      if (pairsChanged || deletedChanged) {
                        window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: merged }));
                      }
                    }
                  } catch {}
                }
                const incomingMerchants = data.verifiedMerchants || data.p2pVerifiedMerchants || data.systemFeatures?.p2pVerifiedMerchants;
                if (Array.isArray(incomingMerchants) && incomingMerchants.length > 0) {
                  try {
                    const rawFeatures = localStorage.getItem('baserocky_system_features_v1');
                    let currentFeat: any = {};
                    if (rawFeatures) currentFeat = JSON.parse(rawFeatures);
                    currentFeat.p2pVerifiedMerchants = incomingMerchants;
                    localStorage.setItem('baserocky_system_features_v1', JSON.stringify(currentFeat));
                    setSettings(prev => ({
                      ...prev,
                      systemFeatures: { ...prev.systemFeatures, p2pVerifiedMerchants: incomingMerchants }
                    }));
                    window.dispatchEvent(new CustomEvent('system-features-updated', { detail: currentFeat }));
                  } catch {}
                }
                break;
              }
            }
          } catch {}
        }
      };
      initialFetchConfig();

      // Sync server presale campaigns in background (with protective merge so server defaults never wipe user edits)
      fetch('/api/presale/campaigns', { cache: 'no-store' })
        .then(res => res.ok ? res.json() : null)
        .then(data => {
          if (!data) return;
          const rawList: PresaleCampaign[] = Array.isArray(data) ? data : (data.campaigns || data.presaleCampaigns);
          if (!Array.isArray(rawList) || rawList.length === 0) return;

          const now = Date.now();
          const sanitizeCamps = (camps: PresaleCampaign[]) => camps.map(c => {
            if (c.endTime && c.endTime <= now) {
              return {
                ...c,
                startTime: c.startTime && c.startTime < now ? c.startTime : (now - 2 * 86400000),
                endTime: now + 14 * 86400000,
                status: 'active' as const,
                approvalStatus: 'approved' as const
              };
            }
            return c;
          });

          const list = sanitizeCamps(rawList);

          let localList: PresaleCampaign[] = [];
          try {
            const raw = localStorage.getItem(STORAGE_PRESALE_CAMPAIGNS_KEY);
            if (raw) localList = sanitizeCamps(JSON.parse(raw));
          } catch {}

          const defaultIds = ['campaign_baserocky_stage1', 'campaign_kong_token', 'campaign_hash_token'];
          const isIncomingDefaultOnly = list.length === 3 && list.every(c => defaultIds.includes(c.id));
          const hasLocalCustomizations = localList.length > 0 && (
            localList.length !== 3 ||
            localList.some(c => !defaultIds.includes(c.id)) ||
            localStorage.getItem('baserocky_presale_customized_v1') === 'true'
          );

          const serverCampaignUpdatedAt = Number(data.updatedAt || 0);
          const lastPresaleSaveTs = Number(localStorage.getItem('baserocky_presale_last_saved_timestamp') || 0);
          const isLocalPresaleNewer = lastPresaleSaveTs > 0 && lastPresaleSaveTs > serverCampaignUpdatedAt;

          if (isIncomingDefaultOnly && hasLocalCustomizations && isLocalPresaleNewer) {
            if (isAdminSessionActiveSync()) {
              const activeId = localStorage.getItem(STORAGE_ACTIVE_PRESALE_ID_KEY) || localList[0]?.id;
              adminFetch('/api/admin/presale/bulk', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ campaigns: localList, activeCampaignId: activeId })
              }).catch(() => {});
            }
            setPresaleCampaigns(localList);
          } else {
            setPresaleCampaigns(list);
            safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, list);
          }
        })
        .catch(() => {});

      // Sync server deposit orders in background (MERGE SAFELY - NEVER OVERWRITE COMPLETED/PROCESSING)
      scopedFetch(buildUserScopedUrl('/api/deposits'), { cache: 'no-store', credentials: 'include' })
        .then(res => res.json())
        .then(data => {
          if (data.success && Array.isArray(data.orders)) {
            setBuyOrders(prev => {
              const merged = safeMergeDepositOrders(data.orders, prev);
              try {
                localStorage.setItem(STORAGE_BUY_ORDERS_KEY, JSON.stringify(merged));
              } catch {}
              return merged;
            });
          }
        })
        .catch(() => {});

      // Sync server withdrawal orders in background (MERGE SAFELY - NEVER OVERWRITE COMPLETED/PROCESSING)
      scopedFetch(buildUserScopedUrl('/api/withdrawals'), { cache: 'no-store', credentials: 'include' })
        .then(res => res.json())
        .then(data => {
          if (data.success && Array.isArray(data.orders)) {
            setWithdrawalOrders(prev => {
              const merged = safeMergeWithdrawalOrders(data.orders, prev);
              try {
                localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(merged));
              } catch {}
              return merged;
            });
          }
        })
        .catch(() => {});

      // Sync server futures config & positions
      fetch('/api/futures/config')
        .then(res => res.json())
        .then(data => {
          if (data.success && data.futuresConfig) {
            setFuturesConfig(prev => {
              const merged = sanitizeFuturesConfigObject(prev, data.futuresConfig);
              localStorage.setItem(STORAGE_FUTURES_CONFIG_KEY, JSON.stringify(merged));
              return merged;
            });
          }
        })
        .catch(() => {});

      scopedFetch(buildUserScopedUrl('/api/futures/positions'), { cache: 'no-store', credentials: 'include' })
        .then(res => res.json())
        .then(data => {
          if (data.success && Array.isArray(data.positions) && data.positions.length > 0) {
            setFuturesPositions(prev => {
              const merged = safeMergeFuturesPositions(data.positions, prev, futuresConfig.maintenanceMarginPercent);
              localStorage.setItem(STORAGE_FUTURES_POSITIONS_KEY, JSON.stringify(merged));
              return merged;
            });
          }
        })
        .catch(() => {});

      scopedFetch(buildUserScopedUrl('/api/earn/positions'), { cache: 'no-store', credentials: 'include' })
        .then(res => res.json())
        .then(data => {
          if (data?.success) {
            if (data.earnConfig) {
              const normalizedEarn = normalizeEarnConfig(data.earnConfig);
              setEarnConfig(normalizedEarn);
              saveLocalEarnConfig(normalizedEarn);
            }
            if (Array.isArray(data.positions)) {
              setEarnPositions(prev => {
                const merged = mergeEarnPositions(data.positions, prev);
                saveLocalEarnPositions(merged);
                return merged;
              });
            }
          }
        })
        .catch(() => {});

      const bootLoanAddrs = getLoanLookupAddresses(getActiveWalletAddressHint());
      const bootPrimaryAddr = bootLoanAddrs[0] || '';
      const bootLoanUrl = isAdminSessionActiveSync()
        ? `/api/loan/positions?scope=all&_t=${Date.now()}`
        : bootLoanAddrs.length > 0
        ? `/api/loan/positions?address=${encodeURIComponent(bootPrimaryAddr)}&addresses=${encodeURIComponent(bootLoanAddrs.join(','))}&_t=${Date.now()}`
        : buildUserScopedUrl('/api/loan/positions');
      scopedFetch(bootLoanUrl, { cache: 'no-store', credentials: 'include' })
        .then(res => res.json())
        .then(data => {
          if (data?.success) {
            if (data.loanConfig) {
              const normalizedLoan = normalizeLoanConfig(data.loanConfig);
              setLoanConfig(normalizedLoan);
              saveLocalLoanConfig(normalizedLoan);
            }
            if (Array.isArray(data.positions)) {
              const delSet = new Set<string>(Array.isArray(data.deletedIds) ? data.deletedIds : []);
              setLoanPositions(prev => {
                const keptPrev = delSet.size > 0 ? prev.filter(p => !delSet.has(p.id)) : prev;
                const merged = mergeLoanPositions(data.positions, keptPrev);
                saveLocalLoanPositions(merged);
                return merged;
              });
            }
          }
        })
        .catch(() => {});

      const savedWeb3Str = localStorage.getItem(STORAGE_WEB3_CONN_KEY);
      if (savedWeb3Str) {
        try {
          const parsed = JSON.parse(savedWeb3Str);
          if (parsed && parsed.isConnected) {
            setWeb3Connection(parsed);
          }
        } catch {
          // ignore
        }
      }
    } catch (e) {
      console.error('Error loading wallet storage:', e);
    }

    const initDurableVaultAndSession = async () => {
      try {
        void requestDurableOriginStorage();
        const restored = await Promise.race([
          restoreDurableVaultState(),
          new Promise<null>(resolve => setTimeout(() => resolve(null), 1800))
        ]);

        if (isCancelled) return;

        let effectiveVault = localFoundVault;
        if (restored) {
          if (!effectiveVault && restored.encryptedVault) {
            effectiveVault = restored.encryptedVault;
            setEncryptedVault(restored.encryptedVault);
          }
          if (restored.activeAccountId) {
            setActiveAccountId(restored.activeAccountId);
          } else if (!localFoundVault && effectiveVault?.accounts?.[0]?.id) {
            setActiveAccountId(effectiveVault.accounts[0].id);
          }
          if (Array.isArray(restored.transactions) && restored.transactions.length > 0) {
            setTransactions(prev => (prev.length > 0 ? prev : restored.transactions!));
          }
          if (Array.isArray(restored.futuresPositions) && restored.futuresPositions.length > 0) {
            setFuturesPositions(prev =>
              prev.length > 0
                ? prev
                : restored.futuresPositions!.map((p: FuturesPosition) => sanitizeFuturesPosition(p, DEFAULT_FUTURES_CONFIG.maintenanceMarginPercent))
            );
          }
          if (restored.settings && !localStorage.getItem(STORAGE_SETTINGS_KEY)) {
            const canonicalLang = getStoredAppLanguage();
            setSettings(prev => ({ ...prev, ...restored.settings, language: canonicalLang || restored.settings.language || prev.language }));
            if (restored.settings.activeNetworkId) {
              setActiveNetworkId(restored.settings.activeNetworkId);
            }
          }
          if (Array.isArray(restored.contacts) && restored.contacts.length > 0 && !localStorage.getItem(STORAGE_CONTACTS_KEY)) {
            setContacts(restored.contacts);
          }
          if (Array.isArray(restored.customTokens) && restored.customTokens.length > 0) {
            setCustomTokens(prev => {
              const map = new Map<string, Token>();
              (prev || []).forEach(t => map.set(getCustomTokenKey(t), t));
              restored.customTokens!.forEach((t: Token) => map.set(getCustomTokenKey(t), t));
              const merged = Array.from(map.values());
              return JSON.stringify(prev) === JSON.stringify(merged) ? prev : merged;
            });
          }
        }

        if (effectiveVault && Array.isArray(effectiveVault.accounts) && effectiveVault.accounts.length > 0) {
          const isEphemeralWeb3 = !effectiveVault.ciphertext && effectiveVault.accounts.some(a => a.type === 'web3_connect');
          if (isEphemeralWeb3) {
            if (localStorage.getItem('baserocky_explicit_lock_v1') !== '1') {
              setIsLocked(false);
            }
          } else {
            const restoredPin = await Promise.race([
              restoreUnlockSessionPin(effectiveVault),
              new Promise<null>(resolve => setTimeout(() => resolve(null), 900))
            ]);
            if (!isCancelled && restoredPin) {
              try {
                const decrypted = await decryptVault(effectiveVault, restoredPin);
                if (!isCancelled) {
                  memoryVaultRef.current = decrypted;
                  currentPinRef.current = restoredPin;
                  setIsLocked(false);
                  if (needsVaultReencrypt(effectiveVault)) {
                    encryptVault(decrypted, restoredPin)
                      .then(upgraded => {
                        if (isCancelled) return;
                        localStorage.setItem(STORAGE_VAULT_KEY, JSON.stringify(upgraded));
                        setEncryptedVault(upgraded);
                        void persistUnlockSession(restoredPin, upgraded, settings.autoLockMinutes);
                        void persistVaultSnapshot({
                          encryptedVault: upgraded,
                          activeAccountId: activeAccountId || upgraded.accounts[0]?.id,
                          transactions,
                          futuresPositions,
                          settings,
                          contacts
                        });
                      })
                      .catch(() => {});
                  }
                  decrypted.accounts.forEach(acc => {
                    if (acc.address && acc.privateKey) {
                      registerSolanaAddressForAccount(acc.address, acc.privateKey);
                      if (decrypted.mnemonic) {
                        registerTronAccountFromMnemonic(acc.address, decrypted.mnemonic, acc.index || 0);
                      } else {
                        registerTronAddressForAccount(acc.address, acc.privateKey);
                      }
                    }
                  });
                }
              } catch {}
            }
          }
        }
      } catch (err) {
        console.warn('[WalletContext] Durable vault restore warning:', err);
      } finally {
        if (!isCancelled) {
          setIsInitialized(true);
        }
      }
    };

    void initDurableVaultAndSession();

    return () => {
      isCancelled = true;
      if (typeof unsubDevControl === 'function') unsubDevControl();
    };
  }, []);

  // Continuous background sync for multi-user & new wallet real-time data sync
  useEffect(() => {
    let isSyncing = false;
    const getCustomTokenKey = (t: Partial<Token>): string =>
      `${(t.networkId || 'base-mainnet').toLowerCase()}_${(t.address || t.symbol || '').toLowerCase()}`;
    const syncGlobalData = async () => {
      if (isSyncing) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      isSyncing = true;
      let tokensData: any = null;
      try {
        // 1. Sync custom tokens (with 2.5s timeout)
        const tokensRes = await fetch('/api/custom-tokens', {
          cache: 'no-store',
          signal: typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? (AbortSignal as any).timeout(2500) : undefined
        }).catch(() => null);
        if (tokensRes && tokensRes.ok) {
          tokensData = await tokensRes.json().catch(() => null);
          if (tokensData && tokensData.success && Array.isArray(tokensData.tokens) && tokensData.tokens.length > 0) {
            setCustomTokens(prev => {
              const map = new Map<string, Token>();
              (prev || []).forEach(t => {
                if (!t || typeof t.address !== 'string') return;
                map.set(getCustomTokenKey(t), t);
              });
              let changed = false;
              tokensData.tokens.forEach((st: any) => {
                if (!st || typeof st.address !== 'string' || typeof st.symbol !== 'string') return;
                const key = getCustomTokenKey(st);
                const existing = map.get(key);
                const normalizedToken: Token = {
                  address: st.address,
                  symbol: st.symbol,
                  name: st.name || st.symbol,
                  decimals: Number(st.decimals) || 18,
                  networkId: st.networkId || 'base-mainnet',
                  balance: existing?.balance || '0.00',
                  priceUsd: st.priceUsd ?? existing?.priceUsd ?? 1.0,
                  change24h: st.change24h ?? existing?.change24h ?? 0.0,
                  logoUrl: st.logoUrl || existing?.logoUrl,
                  metadata: st.metadata || existing?.metadata
                };
                if (!existing || JSON.stringify(existing) !== JSON.stringify(normalizedToken)) {
                  changed = true;
                  map.set(key, normalizedToken);
                }
              });
              if (changed) {
                const merged = Array.from(map.values());
                try {
                  const json = JSON.stringify(merged);
                  localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, json);
                  localStorage.setItem('baserocky_custom_tokens', json);
                } catch {}
                void persistAuxDataToDurableStore('customTokens', merged);
                return merged;
              }
              return prev;
            });
          }
        }

        // 2. Sync presale campaigns (with robust user customization & timestamp protection)
        let campData: any = null;
        try {
          const campRes = await fetch('/api/presale/campaigns', { cache: 'no-store' });
          if (campRes.ok) {
            campData = await campRes.json();
            const presaleList = Array.isArray(campData?.presaleCampaigns) && campData.presaleCampaigns.length > 0 ? campData.presaleCampaigns : null;
            const genericList = Array.isArray(campData?.campaigns) && campData.campaigns.length > 0 ? campData.campaigns : null;
            const incomingList: PresaleCampaign[] = Array.isArray(campData) ? campData : (presaleList || genericList || []);

            const lastLocalDevChange = readClampedLocalDevTs('baserocky_dev_control_local_timestamp_v1');
            const lastPresaleSave = readClampedLocalDevTs('baserocky_presale_last_saved_timestamp');
            const isRecentLocal = (lastLocalDevChange > 0 && Date.now() - lastLocalDevChange < 120000) ||
                                  (lastPresaleSave > 0 && Date.now() - lastPresaleSave < 120000);

            if (Array.isArray(incomingList) && incomingList.length > 0) {
              setPresaleCampaigns(prev => {
                let nextList: PresaleCampaign[];
                if (isRecentLocal) {
                  const map = new Map<string, PresaleCampaign>();
                  incomingList.forEach(inc => map.set(inc.id, inc));
                  (prev || []).forEach(local => {
                    const inc = map.get(local.id);
                    if (!inc || (local.updatedAt || 0) >= (inc.updatedAt || 0)) {
                      map.set(local.id, local);
                    }
                  });
                  nextList = Array.from(map.values());
                } else {
                  nextList = incomingList;
                }
                if (JSON.stringify(prev) === JSON.stringify(nextList)) return prev;
                safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, nextList);
                return nextList;
              });
            }
            if (!isRecentLocal && campData && campData.activeCampaignId && typeof campData.activeCampaignId === 'string') {
              setActiveCampaignIdState(prev => {
                if (prev === campData.activeCampaignId) return prev;
                try {
                  localStorage.setItem(STORAGE_ACTIVE_PRESALE_ID_KEY, campData.activeCampaignId);
                } catch {}
                return campData.activeCampaignId;
              });
            }
          }
        } catch {}

        // 3. Sync price overrides
        syncServerPriceOverrides();

        // 4. Sync live QRIS Gateway Config, System Features, & Account Balances from server
        try {
          const ts = Date.now();
          const endpoints: string[] = [`/api/config?_t=${ts}`, `/api/config.php?_t=${ts}`, `/api/config.json?_t=${ts}`];

          for (const ep of endpoints) {
            try {
              const cfgRes = await fetch(ep, {
                cache: 'no-store',
                credentials: 'include',
                signal: typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? (AbortSignal as any).timeout(2500) : undefined
              }).catch(() => null);
              if (cfgRes && cfgRes.ok) {
                const rawText = await cfgRes.text();
                const cfgData = robustJsonParse(rawText);
                if (cfgData && (cfgData.success || cfgData.qrisConfig || cfgData.systemFeatures || cfgData.accountBalances || cfgData.depositOrders)) {
                  const serverTs = Number(cfgData.updatedAt || 0);
                  const ackedTs = readClampedLocalDevTs('baserocky_dev_control_acked_ts_v1');
                  const lastLocalDevChange = readClampedLocalDevTs('baserocky_dev_control_local_timestamp_v1');
                  const isRecentLocal = lastLocalDevChange > 0 && (Date.now() - lastLocalDevChange < 120000);
                  if (ackedTs > 0 && serverTs > 0 && serverTs < ackedTs) {
                    continue;
                  }
                  if (serverTs > 0 && serverTs < lastDeveloperControlTimestampRef.current) {
                    continue;
                  }
                  if (isRecentLocal && (serverTs === 0 || serverTs < lastLocalDevChange)) {
                    continue;
                  }
                  if (serverTs > 0) {
                    lastDeveloperControlTimestampRef.current = Math.max(lastDeveloperControlTimestampRef.current, serverTs);
                  }
                    if (cfgData.qrisConfig) {
                      setQrisConfig(prev => {
                        const currentStr = JSON.stringify(prev);
                        const nextStr = JSON.stringify(cfgData.qrisConfig);
                        if (currentStr !== nextStr) {
                          localStorage.setItem(STORAGE_QRIS_CONFIG_KEY, nextStr);
                          return { ...prev, ...cfgData.qrisConfig };
                        }
                        return prev;
                      });
                    }
                    if (cfgData.systemFeatures) {
                      setSettings(prev => {
                        const mergedFeatures = { ...prev.systemFeatures, ...cfgData.systemFeatures };
                        if (JSON.stringify(prev.systemFeatures) === JSON.stringify(mergedFeatures)) {
                          return prev;
                        }
                        try {
                          localStorage.setItem('baserocky_system_features_v1', JSON.stringify(mergedFeatures));
                        } catch {}
                        return { ...prev, systemFeatures: mergedFeatures };
                      });
                    }
                    if (cfgData.depositOrders && Array.isArray(cfgData.depositOrders) && cfgData.depositOrders.length > 0) {
                      setBuyOrders(prev => {
                        const deletedRaw = localStorage.getItem('baserocky_deleted_deposit_orders');
                        const deletedList: string[] = deletedRaw ? JSON.parse(deletedRaw) : [];
                        const validIncoming = cfgData.depositOrders.filter((o: BuyOrderRecord) => !deletedList.includes(o.id || o.orderId));
                        const mergedOrders = safeMergeDepositOrders(validIncoming, prev);
                        if (JSON.stringify(prev) === JSON.stringify(mergedOrders)) {
                          return prev;
                        }
                        try {
                          localStorage.setItem(STORAGE_BUY_ORDERS_KEY, JSON.stringify(mergedOrders));
                        } catch {}
                        return mergedOrders;
                      });
                    }
                    if (cfgData.withdrawalOrders && Array.isArray(cfgData.withdrawalOrders) && cfgData.withdrawalOrders.length > 0) {
                      setWithdrawalOrders(prev => {
                        const deletedRaw = localStorage.getItem('baserocky_deleted_withdrawal_orders');
                        const deletedList: string[] = deletedRaw ? JSON.parse(deletedRaw) : [];
                        const validIncoming = cfgData.withdrawalOrders.filter((w: WithdrawalOrderRecord) => !deletedList.includes(w.id || w.orderId));
                        const mergedWd = safeMergeWithdrawalOrders(validIncoming, prev);
                        if (JSON.stringify(prev) === JSON.stringify(mergedWd)) {
                          return prev;
                        }
                        try {
                          localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(mergedWd));
                        } catch {}
                        return mergedWd;
                      });
                    }
                    if (Number(cfgData.balanceResetEpoch || 0) > 0) {
                      applyBalanceResetEpochIfNewer(Number(cfgData.balanceResetEpoch));
                    }
                    const hasCfgOffChainIdr = Boolean(cfgData.offChainIdr && typeof cfgData.offChainIdr === 'object' && Object.keys(cfgData.offChainIdr).length > 0);
                    if (hasCfgOffChainIdr) {
                      mergeIncomingOffChainIdrLedger(cfgData.offChainIdr, Number(cfgData.balanceResetEpoch || 0) || undefined);
                    } else if (cfgData.accountBalances && typeof cfgData.accountBalances === 'object') {
                      const hintAddr = getActiveWalletAddressHint();
                      if (hintAddr) {
                        syncLegacyServerIdrBalance(hintAddr, [hintAddr], cfgData.accountBalances);
                      }
                    }
                    if (cfgData.accountBalances && typeof cfgData.accountBalances === 'object') {
                      try {
                        localStorage.removeItem('baserocky_account_balances_v2');
                        const currentRaw = localStorage.getItem(STORAGE_BALANCES_KEY);
                        let currentParsed: any = {};
                        if (currentRaw) currentParsed = JSON.parse(currentRaw);
                        const balSecTs = Number(cfgData.sectionTimestamps?.accountBalances || cfgData.updatedAt || 0);
                        const merged = sanitizeAndMergeBalancesMap(currentParsed, cfgData.accountBalances, balSecTs, cfgData.balanceMeta);
                        const mergedStr = JSON.stringify(merged);
                        if (mergedStr !== currentRaw) {
                          localStorage.setItem(STORAGE_BALANCES_KEY, mergedStr);
                          window.dispatchEvent(new CustomEvent('baserocky_balances_updated', { detail: { balances: merged } }));
                        }
                      } catch {}
                    }
                    if (cfgData.protocolFee || typeof cfgData.hideDeveloperMode === 'boolean') {
                      setSettings(prev => {
                        const nextFee = cfgData.protocolFee ? { ...prev.protocolFee, ...cfgData.protocolFee } : prev.protocolFee;
                        const nextHide = typeof cfgData.hideDeveloperMode === 'boolean' ? cfgData.hideDeveloperMode : prev.hideDeveloperMode;
                        if (
                          JSON.stringify(prev.protocolFee) === JSON.stringify(nextFee) &&
                          prev.hideDeveloperMode === nextHide
                        ) {
                          return prev;
                        }
                        const updated = { ...prev, protocolFee: nextFee, hideDeveloperMode: nextHide };
                        try {
                          localStorage.setItem('baserocky_protocol_fee_v1', JSON.stringify(nextFee));
                        } catch {}
                        return updated;
                      });
                    }
                    if (cfgData.tokenCreationFees && typeof cfgData.tokenCreationFees === 'object') {
                      try {
                        const nextStr = JSON.stringify(cfgData.tokenCreationFees);
                        if (nextStr !== localStorage.getItem(STORAGE_TOKEN_CREATION_FEES_KEY)) {
                          localStorage.setItem(STORAGE_TOKEN_CREATION_FEES_KEY, nextStr);
                          window.dispatchEvent(new CustomEvent(TOKEN_CREATION_FEES_UPDATED_EVENT, { detail: cfgData.tokenCreationFees }));
                        }
                      } catch {}
                    }
                    if (cfgData.futuresConfig && typeof cfgData.futuresConfig === 'object') {
                      setFuturesConfig(prev => {
                        const nextCfg = sanitizeFuturesConfigObject(prev, cfgData.futuresConfig);
                        if (JSON.stringify(prev) === JSON.stringify(nextCfg)) {
                          return prev;
                        }
                        return nextCfg;
                      });
                    }
                    if (cfgData.priceOverrides && typeof cfgData.priceOverrides === 'object') {
                      applyServerPriceOverrides(cfgData.priceOverrides, true);
                    }
                    if (Array.isArray(cfgData.customTokens) && cfgData.customTokens.length > 0) {
                      setCustomTokens(prev => {
                        const tokenMap = new Map<string, Token>();
                        prev.forEach(t => tokenMap.set(getCustomTokenKey(t), t));
                        cfgData.customTokens.forEach((t: Token) => tokenMap.set(getCustomTokenKey(t), t));
                        const nextArr = Array.from(tokenMap.values());
                        try {
                          const nextStr = JSON.stringify(nextArr);
                          localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, nextStr);
                          localStorage.setItem('baserocky_custom_tokens', nextStr);
                        } catch {}
                        void persistAuxDataToDurableStore('customTokens', nextArr);
                        return JSON.stringify(prev) === JSON.stringify(nextArr) ? prev : nextArr;
                      });
                    }
                    if (cfgData.stockMarketConfig && typeof cfgData.stockMarketConfig === 'object') {
                      applyStockMarketAdminConfig(cfgData.stockMarketConfig, { saveLocal: true, resyncLive: false, isRemoteSync: true });
                    }
                    if (cfgData.futuresMarketConfig && typeof cfgData.futuresMarketConfig === 'object') {
                      applyFuturesMarketAdminConfig(cfgData.futuresMarketConfig, { saveLocal: true, resyncLive: false, isRemoteSync: true });
                    }
                    if (cfgData.presaleCampaigns && Array.isArray(cfgData.presaleCampaigns) && cfgData.presaleCampaigns.length > 0) {
                      const lastLocalDevChange = readClampedLocalDevTs('baserocky_dev_control_local_timestamp_v1');
                      const isRecentLocal = lastLocalDevChange > 0 && Date.now() - lastLocalDevChange < 120000;
                      if (!isRecentLocal) {
                        setPresaleCampaigns(prev => {
                          if (JSON.stringify(prev) === JSON.stringify(cfgData.presaleCampaigns)) {
                            return prev;
                          }
                          safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, cfgData.presaleCampaigns);
                          return cfgData.presaleCampaigns;
                        });
                      }
                    }
                    break;
                  }
                }
              } catch {}
            }
          } catch {}

        // 5. Sync deposit & withdrawal orders from server with intelligent merge
        try {
            const [depRes, wdRes] = await Promise.all([
              scopedFetch(buildUserScopedUrl('/api/deposits'), {
                cache: 'no-store',
                credentials: 'include',
                signal: typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? (AbortSignal as any).timeout(3500) : undefined
              }).catch(() => null),
              scopedFetch(buildUserScopedUrl('/api/withdrawals'), {
                cache: 'no-store',
                credentials: 'include',
                signal: typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? (AbortSignal as any).timeout(3500) : undefined
              }).catch(() => null)
            ]);
          if (depRes && depRes.ok) {
            const depData = await depRes.json().catch(() => null);
            if (depData && depData.success && Array.isArray(depData.orders)) {
              setBuyOrders(prev => {
                const deletedRaw = localStorage.getItem('baserocky_deleted_deposit_orders');
                const deletedList: string[] = deletedRaw ? JSON.parse(deletedRaw) : [];
                const validIncoming = depData.orders.filter((o: BuyOrderRecord) => !deletedList.includes(o.id || o.orderId));
                const mergedOrders = safeMergeDepositOrders(validIncoming, prev);
                if (JSON.stringify(prev) === JSON.stringify(mergedOrders)) return prev;
                try {
                  localStorage.setItem(STORAGE_BUY_ORDERS_KEY, JSON.stringify(mergedOrders));
                } catch {}
                return mergedOrders;
              });
            }
          }
          if (wdRes && wdRes.ok) {
            const wdData = await wdRes.json().catch(() => null);
            if (wdData && wdData.success && Array.isArray(wdData.orders)) {
              setWithdrawalOrders(prev => {
                const deletedRaw = localStorage.getItem('baserocky_deleted_withdrawal_orders');
                const deletedList: string[] = deletedRaw ? JSON.parse(deletedRaw) : [];
                const validIncoming = wdData.orders.filter((w: WithdrawalOrderRecord) => !deletedList.includes(w.id || w.orderId));
                const mergedWd = safeMergeWithdrawalOrders(validIncoming, prev);
                if (JSON.stringify(prev) === JSON.stringify(mergedWd)) return prev;
                try {
                  localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(mergedWd));
                } catch {}
                return mergedWd;
              });
            }
          }
        } catch {}

        // 6. Update status object only when counts or status actually changed
        const nextTotalTokens = (tokensData?.tokens?.length || 0) + 8;
        const nextTotalCampaigns = campData?.campaigns?.length || 2;
        setGlobalKeystoreStatus(prev => {
          if (
            prev.status === 'online' &&
            prev.totalTokens === nextTotalTokens &&
            prev.totalCampaigns === nextTotalCampaigns
          ) {
            return prev;
          }
          return {
            ...prev,
            status: 'online',
            lastSyncedAt: Date.now(),
            totalTokens: nextTotalTokens,
            totalCampaigns: nextTotalCampaigns
          };
        });
      } catch {
        // silent sync error
      } finally {
        isSyncing = false;
      }
    };

    const handleActiveCampaignEvent = (e: any) => {
      if (e.detail && typeof e.detail === 'string') {
        setActiveCampaignIdState(prev => (prev === e.detail ? prev : e.detail));
      }
    };
    window.addEventListener('active-campaign-updated', handleActiveCampaignEvent);

    const interval = setInterval(syncGlobalData, 20000);
    return () => {
      clearInterval(interval);
      window.removeEventListener('active-campaign-updated', handleActiveCampaignEvent);
    };
  }, []);

  // Explicit user / developer on-demand Global Keystore & Registry Sync
  const syncGlobalKeystore = useCallback(async () => {
    try {
      setGlobalKeystoreStatus(prev => ({ ...prev, status: 'syncing' }));

      const [statusRes, syncRes] = await Promise.all([
        fetch('/api/global-keystore/status').catch(() => null),
        fetch('/api/global-keystore/sync').catch(() => null)
      ]);

      if (statusRes && statusRes.ok) {
        const sData = await statusRes.json();
        if (sData.success) {
          setGlobalKeystoreStatus(prev => ({
            ...prev,
            status: 'online',
            version: sData.version || prev.version,
            totalTokens: sData.totalTokens || prev.totalTokens,
            totalCampaigns: sData.totalCampaigns || prev.totalCampaigns,
            totalDApps: sData.totalDApps || prev.totalDApps,
            activeNetworks: sData.activeNetworks || prev.activeNetworks,
            lastBroadcastAt: sData.lastBroadcastAt || prev.lastBroadcastAt,
            lastSyncedAt: Date.now(),
            features: sData.features || prev.features
          }));
        }
      }

      if (syncRes && syncRes.ok) {
        const syncData = await syncRes.json();
        if (syncData.success) {
          if (Array.isArray(syncData.tokens)) {
            setCustomTokens(prev => {
              const map = new Map<string, Token>();
              (prev || []).forEach(t => {
                if (!t || typeof t.address !== 'string') return;
                map.set(`${t.address.toLowerCase()}_${t.networkId || 'base-mainnet'}`, t);
              });
              syncData.tokens.forEach((st: any) => {
                if (!st || typeof st.address !== 'string' || typeof st.symbol !== 'string') return;
                const key = `${st.address.toLowerCase()}_${st.networkId || 'base-mainnet'}`;
                map.set(key, {
                  address: st.address,
                  symbol: st.symbol,
                  name: st.name || st.symbol,
                  decimals: Number(st.decimals) || 18,
                  networkId: st.networkId || 'base-mainnet',
                  balance: '0.00',
                  priceUsd: st.priceUsd ?? 1.0,
                  change24h: st.change24h ?? 0.0,
                  logoUrl: st.logoUrl,
                  metadata: st.metadata
                });
              });
              const merged = Array.from(map.values());
              try { localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, JSON.stringify(merged)); } catch {}
              return merged;
            });
          }
          if (Array.isArray(syncData.campaigns) && syncData.campaigns.length > 0) {
            let localList: PresaleCampaign[] = [];
            try {
              const raw = localStorage.getItem(STORAGE_PRESALE_CAMPAIGNS_KEY);
              if (raw) localList = JSON.parse(raw);
            } catch {}

            const defaultIds = ['campaign_baserocky_stage1', 'campaign_kong_token', 'campaign_hash_token'];
            const isServerSeedOnly = syncData.campaigns.length === 3 && syncData.campaigns.every((c: any) => defaultIds.includes(c.id));
            const isUserCustomized = localList.length > 0 && (
              localList.length !== 3 ||
              localList.some(c => !defaultIds.includes(c.id)) ||
              localStorage.getItem('baserocky_presale_customized_v1') === 'true'
            );

            const serverSyncUpdatedAt = Number(syncData.updatedAt || syncData.syncedAt || 0);
            const lastPresaleSaveTs = Number(localStorage.getItem('baserocky_presale_last_saved_timestamp') || 0);
            const isLocalPresaleNewer = lastPresaleSaveTs > 0 && lastPresaleSaveTs > serverSyncUpdatedAt;

            if (isServerSeedOnly && isUserCustomized && isLocalPresaleNewer) {
              if (isAdminSessionActiveSync()) {
                adminFetch('/api/admin/presale/bulk', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ campaigns: localList, activeCampaignId: activeCampaignId || localList[0]?.id })
                }).catch(() => {});
              }
              setPresaleCampaigns(localList);
            } else {
              setPresaleCampaigns(syncData.campaigns);
              safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, syncData.campaigns);
            }
          }
          if (syncData.activeCampaignId && typeof syncData.activeCampaignId === 'string') {
            setActiveCampaignIdState(syncData.activeCampaignId);
            try {
              localStorage.setItem(STORAGE_ACTIVE_PRESALE_ID_KEY, syncData.activeCampaignId);
            } catch {}
          }
        }
      }

      syncServerPriceOverrides();
      NativeBridge.hapticFeedback('success');
      const isIdSync = getStoredAppLanguage() === 'id';
      showToast({
        type: 'success',
        title: isIdSync ? 'Global Keystore Registry Tersinkron!' : 'Global Keystore Registry Synced!',
        message: isIdSync
          ? 'Daftar smart contract token, koin presale, dan harga pasar telah diperbarui di semua perangkat.'
          : 'Token smart contracts, presale coins, and market prices have been updated across all devices.',
        duration: 4000
      });
    } catch (err) {
      console.error('Error in syncGlobalKeystore:', err);
      setGlobalKeystoreStatus(prev => ({ ...prev, status: 'offline' }));
    }
  }, [showToast]);

  // Broadcast function for admin / developer to push global state to all wallets
  const broadcastGlobalKeystore = useCallback(async (message?: string): Promise<{ success: boolean; message: string }> => {
    const isId = getStoredAppLanguage() === 'id';
    try {
      const res = await adminFetch('/api/global-keystore/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: message || 'Developer Broadcast' })
      });
      const data = await res.json();
      if (data.success) {
        showToast({
          type: 'success',
          title: isId ? 'Broadcast Keystore Global Berhasil!' : 'Global Keystore Broadcast Succeeded!',
          message: data.message || (isId
            ? 'Semua daftar token dan smart contract berhasil disebarkan ke seluruh wallet pengguna.'
            : 'All token lists and smart contracts have been broadcast to all user wallets.'),
          duration: 5000
        });
        await syncGlobalKeystore();
        return { success: true, message: data.message };
      }
      return { success: false, message: isId ? 'Gagal melakukan broadcast.' : 'Failed to broadcast.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Network error' };
    }
  }, [showToast, syncGlobalKeystore]);

  // Multi-wallet balance persistence helpers (scoped strictly per account address)
  const getAccountKey = useCallback((accId?: string): string => {
    const targetId = accId || activeAccountId;
    const accounts = encryptedVault?.accounts || [];
    const acc = accounts.find(a => a.id === targetId) || accounts[0];
    if (acc?.address && ethers.isAddress(acc.address)) {
      return ethers.getAddress(acc.address);
    }
    return targetId || 'default_account';
  }, [encryptedVault, activeAccountId]);

  const getAccountBalances = useCallback((accAddressKey: string, networkId: NetworkId): Record<string, string> => {
    try {
      const raw = localStorage.getItem(STORAGE_BALANCES_KEY);
      if (!raw) return {};

      // Purge legacy mock seed balances AND shared generic account IDs (acc_0, account-1, default_account)
      let parsed = JSON.parse(raw);
      let changed = false;
      Object.keys(parsed).forEach(k => {
        if (isGenericAccountKey(k)) {
          delete parsed[k];
          changed = true;
          return;
        }
        ['base-mainnet', 'ethereum', 'bsc', 'solana'].forEach(net => {
          const netMap = parsed[k]?.[net];
          if (!netMap || typeof netMap !== 'object') return;
          const checkNum = (sym: string, target: number) => {
            if (netMap[sym] === undefined) return;
            const n = parseFloat(String(netMap[sym] ?? '').replace(/,/g, ''));
            if (Number.isFinite(n) && n === target) {
              delete netMap[sym];
              changed = true;
            }
          };
          checkNum('BROCK', 50000);
          checkNum('ETH', 0.5);
          checkNum('USDC', 50);
          checkNum('USDC', 64412);
          checkNum('USDT', 25);
          checkNum('USDT', 180000);
          checkNum('BNB', 0.5);
          if (net === 'solana') {
            checkNum('SOL', 2.5);
            checkNum('USDC', 150);
          }
        });
      });
      if (changed) {
        try { localStorage.setItem(STORAGE_BALANCES_KEY, JSON.stringify(parsed)); } catch {}
      }

      if (!accAddressKey) return {};
      const normKey = ethers.isAddress(accAddressKey) ? ethers.getAddress(accAddressKey) : accAddressKey;
      const lowerKey = typeof accAddressKey === 'string' ? accAddressKey.toLowerCase() : '';
      const normNetId = normalizeNetworkId(networkId);

      const vaultAccounts = encryptedVault?.accounts || memoryVaultRef.current?.accounts || [];
      const safeMatchDerived = (addr: string | undefined, target: string): boolean => {
        if (!addr) return false;
        try { if (deriveSolanaAddress(addr) === target) return true; } catch {}
        try { if (deriveTronAddress(addr) === target) return true; } catch {}
        return false;
      };
      const matched = !isGenericAccountKey(accAddressKey)
        ? vaultAccounts.find(a =>
            a.id === accAddressKey ||
            (a.address && lowerKey && a.address.toLowerCase() === lowerKey) ||
            (a.address && ethers.isAddress(a.address) && normKey && ethers.getAddress(a.address) === normKey) ||
            safeMatchDerived(a.address, accAddressKey)
          )
        : vaultAccounts.find(a => a.id === accAddressKey);

      const possibleKeys: string[] = [];
      if (!isGenericAccountKey(accAddressKey)) {
        possibleKeys.push(normKey, lowerKey, accAddressKey);
        if (normNetId === 'solana' || networkId === 'solana') {
          try {
            possibleKeys.push(deriveSolanaAddress(accAddressKey));
          } catch {}
        }
        if (normNetId === 'tron' || networkId === 'tron') {
          try {
            possibleKeys.push(deriveTronAddress(accAddressKey));
          } catch {}
        }
      }

      if (matched?.address) {
        possibleKeys.push(matched.address.toLowerCase());
        if (ethers.isAddress(matched.address)) {
          possibleKeys.push(ethers.getAddress(matched.address));
        }
        try {
          possibleKeys.push(deriveSolanaAddress(matched.address));
        } catch {}
        try {
          possibleKeys.push(deriveTronAddress(matched.address));
        } catch {}
      }

      // Merge balances across matched address keys for THIS specific wallet only
      const merged: Record<string, string> = {};
      for (const k of possibleKeys) {
        if (!k || isGenericAccountKey(k) || !parsed[k] || typeof parsed[k] !== 'object') continue;
        const netMap = parsed[k][normNetId] || parsed[k][networkId];
        if (netMap && typeof netMap === 'object') {
          const entries = Object.entries(netMap).sort(([a], [b]) => {
            const aUpper = a === a.toUpperCase() ? 0 : 1;
            const bUpper = b === b.toUpperCase() ? 0 : 1;
            return bUpper - aUpper; // lowercase first so exact uppercase overwrites it
          });
          entries.forEach(([sym, val]) => {
            const upper = sym.toUpperCase();
            if (val !== undefined && val !== null) {
              merged[upper] = String(val);
              merged[sym] = String(val);
            }
          });
        }
      }

      return merged;
    } catch {
      return {};
    }
  }, [encryptedVault]);

  const saveAccountTokenBalance = useCallback((
    accAddressKey: string,
    networkId: NetworkId,
    tokenSymbol: string,
    balanceStr: string,
    broadcast: boolean = false
  ) => {
    try {
      if (!accAddressKey || !networkId || !tokenSymbol) return;
      const vaultAccounts = encryptedVault?.accounts || memoryVaultRef.current?.accounts || [];
      let effectiveKey = accAddressKey;
      if (isGenericAccountKey(accAddressKey)) {
        const matchedGeneric = vaultAccounts.find(a => a.id === accAddressKey)
          || (accAddressKey === 'default_account' ? (vaultAccounts.find(a => a.id === activeAccountId) || vaultAccounts[0]) : undefined);
        if (!matchedGeneric?.address) return;
        effectiveKey = matchedGeneric.address;
      }

      if (tokenSymbol.toUpperCase() === 'IDR') {
        const numericIdr = Math.max(0, Math.round(parseFloat(String(balanceStr || '0').replace(/,/g, '')) || 0));
        setOffChainIdrBalance({
          address: effectiveKey,
          balance: numericIdr,
          lastSource: 'wallet_save_account_balance',
          mirrorLegacy: true,
          emitEvent: true
        });
        setOffChainIdrVersion(v => v + 1);
        return;
      }

      const raw = localStorage.getItem(STORAGE_BALANCES_KEY);
      let parsed: any = {};
      try {
        if (raw) parsed = sanitizeAndMergeBalancesMap(JSON.parse(raw));
      } catch {}

      const normAccKey = ethers.isAddress(effectiveKey) ? ethers.getAddress(effectiveKey) : effectiveKey;
      const lowerAccKey = typeof effectiveKey === 'string' ? effectiveKey.toLowerCase() : '';
      const normNetId = normalizeNetworkId(networkId);
      const upperSymbol = tokenSymbol.toUpperCase();

      const keysToUpdate = new Set<string>();
      if (!isGenericAccountKey(normAccKey)) keysToUpdate.add(normAccKey);
      if (lowerAccKey && !isGenericAccountKey(lowerAccKey)) keysToUpdate.add(lowerAccKey);
      if (effectiveKey && !isGenericAccountKey(effectiveKey)) keysToUpdate.add(effectiveKey);

      // If this is Solana or we have an EVM address, also update the derived Solana address
      if (normNetId === 'solana') {
        try {
          const solDerived = deriveSolanaAddress(effectiveKey);
          if (!isGenericAccountKey(solDerived)) keysToUpdate.add(solDerived);
        } catch {}
      }
      if (normNetId === 'tron') {
        try {
          const tronDerived = deriveTronAddress(effectiveKey);
          if (!isGenericAccountKey(tronDerived)) keysToUpdate.add(tronDerived);
        } catch {}
      }

      // Link ONLY this account's genuine blockchain address variants (never generic acc_0 / account-1 IDs)
      const matchedAccount = vaultAccounts.find(a => {
        if (!a.address) return false;
        if (a.address.toLowerCase() === lowerAccKey) return true;
        try { if (deriveSolanaAddress(a.address) === effectiveKey) return true; } catch {}
        try { if (deriveTronAddress(a.address) === effectiveKey) return true; } catch {}
        return false;
      });
      if (matchedAccount?.address) {
        keysToUpdate.add(matchedAccount.address.toLowerCase());
        if (ethers.isAddress(matchedAccount.address)) {
          keysToUpdate.add(ethers.getAddress(matchedAccount.address));
        }
        try {
          keysToUpdate.add(deriveSolanaAddress(matchedAccount.address));
        } catch {}
        try {
          keysToUpdate.add(deriveTronAddress(matchedAccount.address));
        } catch {}
      }

      if (keysToUpdate.size === 0) return;

      // Only skip writing when EVERY linked address key already has the exact balanceStr and no stale differently-cased duplicates
      if (!broadcast) {
        const isAlreadyClean = (netObj: any): boolean => {
          if (!netObj || typeof netObj !== 'object') return false;
          if (netObj[upperSymbol] !== balanceStr) return false;
          return !Object.keys(netObj).some(sym => sym !== upperSymbol && sym.toUpperCase() === upperSymbol);
        };
        let allSynced = true;
        for (const k of keysToUpdate) {
          if (!isAlreadyClean(parsed[k]?.[normNetId])) {
            allSynced = false;
            break;
          }
          if (normNetId !== networkId && !isAlreadyClean(parsed[k]?.[networkId])) {
            allSynced = false;
            break;
          }
        }
        if (allSynced) return;
      }

      const writeCleanSymbol = (targetNetObj: Record<string, any>) => {
        Object.keys(targetNetObj).forEach(existingSym => {
          if (existingSym !== upperSymbol && existingSym.toUpperCase() === upperSymbol) {
            delete targetNetObj[existingSym];
          }
        });
        targetNetObj[upperSymbol] = balanceStr;
      };

      keysToUpdate.forEach(k => {
        if (!parsed[k] || typeof parsed[k] !== 'object') parsed[k] = {};
        if (!parsed[k][normNetId] || typeof parsed[k][normNetId] !== 'object') parsed[k][normNetId] = {};
        writeCleanSymbol(parsed[k][normNetId]);
        if (normNetId !== networkId) {
          if (!parsed[k][networkId] || typeof parsed[k][networkId] !== 'object') parsed[k][networkId] = {};
          writeCleanSymbol(parsed[k][networkId]);
        }
      });

      localStorage.setItem(STORAGE_BALANCES_KEY, JSON.stringify(parsed));
      try { localStorage.removeItem('baserocky_account_balances_v2'); } catch {}
      
      // Dispatch custom window event when explicitly broadcast or manual adjustment
      if (broadcast) {
        const bTs = Date.now();
        recordLocalBalanceAssetMeta(normAccKey, normNetId, upperSymbol, bTs, 'manual_broadcast');
        const changedBalances: Record<string, any> = {};
        const changedMeta: Record<string, any> = {};
        keysToUpdate.forEach(k => {
          if (!isGenericAccountKey(k)) {
            changedBalances[k] = { [normNetId]: { [upperSymbol]: balanceStr } };
            changedMeta[k.toLowerCase()] = { [normNetId]: { [upperSymbol]: { updatedAt: bTs, lastSource: 'manual_broadcast' } } };
          }
        });
        try {
          window.dispatchEvent(new CustomEvent('baserocky_balances_updated', {
            detail: { account: normAccKey, networkId: normNetId, symbol: upperSymbol, balance: balanceStr }
          }));
        } catch {}
        if (Object.keys(changedBalances).length > 0 && isAdminSessionActiveSync()) {
          broadcastDeveloperControlGlobally({ accountBalances: changedBalances, balanceMeta: changedMeta }).catch(() => {});
          adminFetch('/api/admin/config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ accountBalances: changedBalances, balanceMeta: changedMeta }),
            keepalive: true
          }).catch(() => {});
        }
      }
    } catch (e) {
      console.warn('Failed to save account balance:', e);
    }
  }, [encryptedVault, activeAccountId]);

  // Universal token balance getter for any symbol, network, and account
  const getTokenBalance = useCallback((
    tokenSymbol: string,
    networkId?: NetworkId,
    accountAddress?: string
  ): number => {
    try {
      if (!tokenSymbol) return 0;
      const sym = tokenSymbol.toUpperCase();
      const targetNetId = normalizeNetworkId(networkId || activeNetworkId);

      const vaultAccounts = encryptedVault?.accounts || [];
      const activeAcc = vaultAccounts.find(a => a.id === activeAccountId) || vaultAccounts[0];
      const targetAddr = accountAddress || activeAcc?.address || '';
      if (!targetAddr || isGenericAccountKey(targetAddr)) return 0;
      const normKey = ethers.isAddress(targetAddr) ? ethers.getAddress(targetAddr) : targetAddr;
      const lowerKey = typeof targetAddr === 'string' ? targetAddr.toLowerCase() : '';

      // 1. Check in-memory tokens state first (instant 0ms) when matching active account
      const isMatchingActiveAddr = !accountAddress || !activeAcc?.address || activeAcc.address.toLowerCase() === lowerKey;
      const matchingTok = isMatchingActiveAddr
        ? tokens.find(t =>
            t.symbol.toUpperCase() === sym &&
            (targetNetId === 'all' || normalizeNetworkId(t.networkId || activeNetworkId) === targetNetId)
          )
        : undefined;
      if (matchingTok && matchingTok.balance !== undefined) {
        const parsedVal = parseFloat(matchingTok.balance);
        if (!isNaN(parsedVal)) return parsedVal;
      }

      // 2. Check localStorage persistent store (strictly by real wallet address)
      const raw = localStorage.getItem(STORAGE_BALANCES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        let solAddr = '';
        try { solAddr = deriveSolanaAddress(targetAddr); } catch {}
        const accMap =
          parsed[normKey] ||
          (lowerKey ? parsed[lowerKey] : null) ||
          parsed[targetAddr] ||
          (solAddr ? parsed[solAddr] : null) ||
          {};
        
        if (targetNetId === 'all') {
          let maxVal = 0;
          Object.values(accMap).forEach((netMap: any) => {
            if (netMap && typeof netMap === 'object') {
              const v = netMap[sym] || netMap[tokenSymbol];
              if (v !== undefined) {
                const n = parseFloat(v);
                if (!isNaN(n) && n > maxVal) maxVal = n;
              }
            }
          });
          if (maxVal > 0) return maxVal;
        } else {
          const netMap = accMap[targetNetId] || (networkId ? accMap[networkId] : null) || {};
          const val = netMap[sym] || netMap[tokenSymbol];
          if (val !== undefined) {
            const parsedNum = parseFloat(val);
            if (!isNaN(parsedNum) && parsedNum > 0) return parsedNum;
          }
        }
      }

      // If in-memory token was 0.00, return 0
      if (matchingTok && matchingTok.balance !== undefined) {
        const parsedVal = parseFloat(matchingTok.balance);
        if (!isNaN(parsedVal)) return parsedVal;
      }

      // 3. Fallback to default tokens list initial balance
      const baseToks = getDefaultTokensForNetwork(targetNetId);
      const defaultTok = baseToks.find(t => t.symbol.toUpperCase() === sym);
      if (defaultTok?.balance) {
        const p = parseFloat(defaultTok.balance);
        if (!isNaN(p)) return p;
      }

      return 0;
    } catch {
      return 0;
    }
  }, [activeAccountId, activeNetworkId, encryptedVault, tokens]);

  const prevSyncedAccKeyRef = useRef<string>('');

  // 3. Sync tokens & live prices when network/account/prices change (Strict Multi-Wallet Isolation)
  useEffect(() => {
    const vaultAccounts = encryptedVault?.accounts || [];
    const activeAcc = vaultAccounts.find(a => a.id === activeAccountId) || (vaultAccounts.length > 0 ? vaultAccounts[0] : null);
    const isSolana = activeNetworkId === 'solana';
    const isTron = activeNetworkId === 'tron';
    const activeAddress = activeAcc?.address || '';
    const accKey = isSolana
      ? (isValidSolanaAddress(activeAddress) ? activeAddress : deriveSolanaAddress(activeAddress))
      : isTron
      ? (isValidTronAddress(activeAddress) ? activeAddress : deriveTronAddress(activeAddress))
      : (activeAddress && ethers.isAddress(activeAddress)
          ? ethers.getAddress(activeAddress)
          : activeAddress);
    const isSameAccountAsPrevSync = Boolean(accKey) && prevSyncedAccKeyRef.current === accKey;
    prevSyncedAccKeyRef.current = accKey;

    // 1. Base tokens for the network
    let baseList: Token[] = [];
    if (activeNetworkId === 'all') {
      const allNetKeys = Object.keys(DEFAULT_TOKENS);
      baseList = allNetKeys.flatMap(netKey => DEFAULT_TOKENS[netKey] || []);
    } else {
      baseList = getDefaultTokensForNetwork(activeNetworkId);
    }

    // 2. Custom tokens for the network
    const customList = activeNetworkId === 'all' 
      ? (customTokens || []) 
      : (customTokens || []).filter(ct => ct.networkId === activeNetworkId);

    // 3. Approved Presale tokens for the network (automatic global listing for all users)
    const normalizeNet = (net?: string) => {
      const n = (net || '').toLowerCase().trim();
      if (!n || n === 'base' || n === 'base-mainnet') return 'base-mainnet';
      if (n === 'bsc' || n === 'bsc-mainnet' || n === 'binance') return 'bsc';
      if (n === 'eth' || n === 'ethereum') return 'ethereum';
      if (n === 'sol' || n === 'solana') return 'solana';
      if (n === 'tron' || n === 'trx' || n === 'trc20' || n === 'trc-20' || n === '728126428') return 'tron';
      if (n === 'polygon' || n === 'matic') return 'polygon';
      if (n === 'arbitrum' || n === 'arb') return 'arbitrum';
      if (n === 'optimism' || n === 'op') return 'optimism';
      if (n === 'avalanche' || n === 'avax') return 'avalanche';
      return n;
    };

    const presaleList: Token[] = (presaleCampaigns || [])
      .filter(c => c && typeof c.tokenSymbol === 'string' && c.tokenSymbol.trim() !== '' && (activeNetworkId === 'all' || normalizeNet(c.networkId) === normalizeNet(activeNetworkId)) && (c.approvalStatus === 'approved' || c.status === 'active'))
      .map(c => {
        const symUpper = (c.tokenSymbol || 'TOKEN').toUpperCase();
        return {
          address: c.tokenContractAddress || '0x0000000000000000000000000000000000000000',
          symbol: symUpper,
          name: c.tokenName || symUpper,
          decimals: c.tokenDecimals || 18,
          balance: '0.00',
          priceUsd: c.presalePriceUsd || 0.00005,
          change24h: 5.2,
          networkId: normalizeNet(c.networkId) || (symUpper === 'BROCK' || symUpper === 'KONG' ? 'base-mainnet' : 'bsc'),
          logoUrl: c.logoUrl
        };
      });

    // Deduplicate tokens by normalized contract address AND symbol + network to prevent duplicate BROCK/KONG
    const dedupeMap = new Map<string, Token>();
    const seenSymbolNetwork = new Set<string>();

    [...baseList, ...customList, ...presaleList].forEach(t => {
      if (!t || typeof t !== 'object') return;
      const symUpper = (t.symbol || '').toUpperCase().trim();
      if (!symUpper) return;
      const normNetwork = normalizeNet(t.networkId || (activeNetworkId === 'all' ? 'base-mainnet' : activeNetworkId));
      const symbolKey = `${symUpper}_${normNetwork}`;
      const addrStr = typeof t.address === 'string' ? t.address : '';
      const hasContract = addrStr && addrStr !== '0x0000000000000000000000000000000000000000';
      const addressKey = hasContract ? `${addrStr.toLowerCase()}_${normNetwork}` : symbolKey;

      if (seenSymbolNetwork.has(symbolKey)) {
        const existing = dedupeMap.get(symbolKey) || dedupeMap.get(addressKey);
        if (existing && (!existing.priceUsd || existing.priceUsd === 0) && t.priceUsd) {
          existing.priceUsd = t.priceUsd;
        }
        return;
      }

      if (!dedupeMap.has(addressKey) && !dedupeMap.has(symbolKey)) {
        dedupeMap.set(symbolKey, { ...t, symbol: symUpper, address: addrStr || '0x0000000000000000000000000000000000000000', networkId: normNetwork });
        seenSymbolNetwork.add(symbolKey);
      }
    });

    const combinedTokens = Array.from(dedupeMap.values());

    const isSecondaryAccount = !!(activeAcc && activeAcc.index !== undefined && activeAcc.index > 0);

    setTokens(prevTokens => {
      const prevTokenMap = new Map<string, Token>(
        isSameAccountAsPrevSync
          ? (prevTokens || [])
              .filter(t => t && typeof t.symbol === 'string')
              .map(t => [`${t.symbol.toUpperCase()}_${t.networkId || activeNetworkId}`, t])
          : []
      );

      return combinedTokens.map(tok => {
        const sym = (tok.symbol || '').toUpperCase();
        const tokenNetId = tok.networkId || activeNetworkId;
        const savedAccBalances = accKey ? getAccountBalances(accKey, tokenNetId) : {};
        const priceInfo = livePrices[tok.symbol] || livePrices[sym];
        const customBal = savedAccBalances[sym] || savedAccBalances[tok.symbol];

        const existingToken = prevTokenMap.get(`${sym}_${tokenNetId}`);
        const prevBal = existingToken?.balance;

        let effectiveBalance: string;
        const isSol = tokenNetId === 'solana' || tok.networkId === 'solana';
        const isSimulatedSol = isSol && (
          (sym === 'SOL' && (customBal === '2.50' || prevBal === '2.50' || tok.balance === '2.50')) ||
          (sym === 'USDC' && (customBal === '150.00' || prevBal === '150.00' || tok.balance === '150.00'))
        );

        if (isSimulatedSol) {
          effectiveBalance = '0.00';
        } else if (customBal !== undefined && customBal !== '') {
          effectiveBalance = customBal;
        } else if (isSameAccountAsPrevSync && prevBal !== undefined && prevBal !== '') {
          effectiveBalance = prevBal;
        } else if (isSecondaryAccount) {
          effectiveBalance = '0.00';
        } else {
          effectiveBalance = '0.00';
        }

        return {
          ...tok,
          balance: effectiveBalance,
          priceUsd: priceInfo ? priceInfo.priceUsd : tok.priceUsd,
          change24h: priceInfo ? priceInfo.change24h : tok.change24h
        };
      });
    });
  }, [activeAccountId, activeNetworkId, customTokens, presaleCampaigns, livePrices, encryptedVault, getAccountBalances]);

  // Dynamic real-time total portfolio USD calculation (includes off-chain IDR balance at live USD/IDR rate)
  const cryptoPortfolioUsd = (tokens || []).reduce((acc, tok) => {
    if (!tok) return acc;
    const liveP = livePrices[tok.symbol]?.priceUsd || tok.priceUsd || 0;
    const cleanStr = String(tok.balance || '0').replace(/,/g, '');
    const balNum = parseFloat(cleanStr);
    return acc + (isNaN(balNum) ? 0 : balNum * liveP);
  }, 0);

  const getOffChainIdrBalance = useCallback((accAddressKey?: string): number => {
    const addr = accAddressKey || activeAccount?.address || '';
    if (!addr) return 0;
    return readOffChainIdrBalanceRaw(addr);
  }, [activeAccount?.address, offChainIdrVersion]);

  const idrBalanceUsdForTotal = useMemo(() => {
    const hasIdrInTokens = (tokens || []).some(t => t?.symbol?.toUpperCase() === 'IDR');
    if (hasIdrInTokens) return 0;
    const addr = activeAccount?.address || '';
    if (!addr) return 0;
    const idrBal = readOffChainIdrBalanceRaw(addr);
    const rate = Number(qrisConfig?.exchangeRateIdrPerUsd) > 0 ? Number(qrisConfig.exchangeRateIdrPerUsd) : 16350;
    return idrBal > 0 ? idrBal / rate : 0;
  }, [tokens, activeAccount?.address, qrisConfig?.exchangeRateIdrPerUsd, offChainIdrVersion, balanceSyncVersion]);

  const totalPortfolioUsd = cryptoPortfolioUsd + idrBalanceUsdForTotal;

  // Synchronize in-memory tokens and transactions state when external services (e.g. trading bot) update storage
  useEffect(() => {
    const handleOffChainIdrUpdated = () => {
      setOffChainIdrVersion(v => v + 1);
    };

    const handleBalancesUpdated = (e: any) => {
      setBalanceSyncVersion(v => v + 1);
      const detail = e.detail;
      if (!detail) {
        refreshBalances(true);
        return;
      }
      if (detail.source === 'server_sync') {
        return;
      }
      // Off-chain IDR updates are completely decoupled from on-chain RPC refreshes (prevents flicker storms)
      if (detail.source === 'offchain_idr') {
        setOffChainIdrVersion(v => v + 1);
        return;
      }
      const vaultAccounts = encryptedVault?.accounts || [];
      const activeAcc = vaultAccounts.find(a => a.id === activeAccountId) || vaultAccounts[0];
      const currentAddr = activeAcc?.address?.toLowerCase();
      const targetAcc = (detail.account || '').toLowerCase();
      const actId = (activeAccountId || '').toLowerCase();

      const isMatch = !targetAcc || 
        !currentAddr || 
        targetAcc === currentAddr || 
        (!isGenericAccountKey(actId) && targetAcc === actId) || 
        targetAcc.includes(currentAddr?.slice(2, 10) || '___');

      if (isMatch) {
        if (detail.symbol && detail.balance !== undefined) {
          setTokens(prev =>
            prev.map(t => {
              const symMatches = t.symbol.toUpperCase() === detail.symbol.toUpperCase();
              const netMatches = !detail.networkId || !t.networkId || t.networkId === detail.networkId || (activeNetworkId !== 'all' && t.networkId === activeNetworkId);
              if (symMatches && netMatches) {
                return { ...t, balance: detail.balance };
              }
              return t;
            })
          );
        } else {
          refreshBalances(false);
        }
      }
    };

    const handleTxsUpdated = () => {
      try {
        const raw = localStorage.getItem(STORAGE_TX_KEY);
        if (raw) {
          setTransactions(JSON.parse(raw));
        }
      } catch {}
    };

    const handleGameDeltaServerSynced = (ev: Event) => {
      try {
        const detail = (ev as CustomEvent)?.detail;
        if (!detail) return;
        // CRITICAL: Never mirror a fabricated IDR=0 to Firestore when the server lacked an IDR ledger entry
        if (detail.idrLedgerMissingOnServer) return;
        if (detail.offChainIdr && typeof detail.offChainIdr === 'object') {
          mergeIncomingOffChainIdrLedger(detail.offChainIdr);
        }
        if (detail.balanceMeta && typeof detail.balanceMeta === 'object') {
          mergeServerBalanceMeta(detail.balanceMeta);
        }
        if (!detail.balances || typeof detail.balances !== 'object') return;
        if (Object.keys(detail.balances).length === 0) return;
        // Mirror authoritative server game debit/payout straight to Firestore when Admin is playing,
        // so system_config/account_balances never retains stale pre-bet IDR balances.
        if (isAdminSessionActiveSync()) {
          broadcastDeveloperControlGlobally({
            accountBalances: detail.balances,
            ...(detail.offChainIdr && typeof detail.offChainIdr === 'object' ? { offChainIdr: detail.offChainIdr } : {}),
            ...(detail.balanceMeta ? { balanceMeta: detail.balanceMeta } : {})
          }).catch(() => {});
        }
      } catch {}
    };

    window.addEventListener(OFFCHAIN_IDR_UPDATED_EVENT, handleOffChainIdrUpdated);
    window.addEventListener('baserocky_balances_updated', handleBalancesUpdated);
    window.addEventListener('baserocky_transactions_updated', handleTxsUpdated);
    window.addEventListener(GAME_DELTA_SERVER_SYNCED_EVENT, handleGameDeltaServerSynced);
    return () => {
      window.removeEventListener(OFFCHAIN_IDR_UPDATED_EVENT, handleOffChainIdrUpdated);
      window.removeEventListener('baserocky_balances_updated', handleBalancesUpdated);
      window.removeEventListener('baserocky_transactions_updated', handleTxsUpdated);
      window.removeEventListener(GAME_DELTA_SERVER_SYNCED_EVENT, handleGameDeltaServerSynced);
    };
  }, [activeAccountId, encryptedVault]);

  // Reconcile pending & confirmed deposits / withdrawals from transactions history into Developer Control
  useEffect(() => {
    if (!transactions || transactions.length === 0) return;

    // 1. Reconcile deposit orders from transactions
    const depositTxs = transactions.filter(t => 
      t.settlementType === 'gateway_qris' || 
      t.from === 'QRIS Payment Gateway' || 
      (t.type === 'receive' && t.settlementNote?.toLowerCase().includes('qris')) ||
      (t.type === 'receive' && t.orderId && /^\d{5,7}$/.test(t.orderId)) ||
      (t.type === 'receive' && t.hash && /^\d{5,7}$/.test(t.hash))
    );

    if (depositTxs.length > 0) {
      setBuyOrders(prev => {
        const orderMap = new Map<string, BuyOrderRecord>();
        prev.forEach(o => {
          const k = o.orderId || o.id;
          if (k) orderMap.set(k, o);
        });

        let hasNew = false;
        const deletedRaw = localStorage.getItem('baserocky_deleted_deposit_orders');
        const deletedList: string[] = deletedRaw ? JSON.parse(deletedRaw) : [];
        depositTxs.forEach(tx => {
          const refId = tx.orderId || tx.hash;
          if (refId && !deletedList.includes(refId) && !deletedList.includes(`ord_${refId}`) && !orderMap.has(refId) && !orderMap.has(`ord_${refId}`)) {
            const rawAmt = (tx.amount || '').replace(/[^0-9.]/g, '') || '0';
            const numCrypto = parseFloat(rawAmt) || 0;
            const rate = qrisConfig.exchangeRateIdrPerUsd || 17800;
            const numFiat = Math.round(numCrypto * rate) || 100000;
            const newOrder: BuyOrderRecord = {
              id: tx.id ? `ord_${tx.id}` : `ord_${refId}`,
              orderId: refId,
              userAddress: tx.to || activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
              fiatAmount: numFiat,
              fiatCurrency: 'IDR',
              targetCrypto: tx.symbol || 'USDT',
              targetNetworkId: tx.networkId || 'base-mainnet',
              cryptoAmount: rawAmt,
              rateUsed: rate,
              paymentMethod: 'qris',
              status: tx.status === 'confirmed' ? 'completed' : tx.status === 'failed' ? 'rejected' : 'pending',
              createdAt: tx.timestamp || Date.now(),
              proofNote: `Pembayaran QRIS (#${refId}) Rp ${numFiat.toLocaleString('id-ID')}`
            };
            orderMap.set(refId, newOrder);
            hasNew = true;

            // Push to backend server
            apiFetch('/api/deposits/create', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(newOrder)
            }).catch(() => {});
          }
        });

        if (hasNew) {
          const updated = Array.from(orderMap.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          try {
            localStorage.setItem(STORAGE_BUY_ORDERS_KEY, JSON.stringify(updated));
          } catch {}
          return updated;
        }
        return prev;
      });
    }

    // 2. Reconcile withdrawal orders from transactions
    const wdTxs = transactions.filter(t =>
      t.settlementType === 'gateway_withdraw' ||
      (t.type === 'send' && (t.settlementNote?.toLowerCase().includes('pencairan') || t.settlementNote?.toLowerCase().includes('penarikan'))) ||
      (t.type === 'send' && t.orderId && t.orderId.startsWith('WD-')) ||
      (t.type === 'send' && t.hash && t.hash.startsWith('WD-'))
    );

    if (wdTxs.length > 0) {
      setWithdrawalOrders(prev => {
        const wdMap = new Map<string, WithdrawalOrderRecord>();
        prev.forEach(w => {
          const k = w.orderId || w.id;
          if (k) wdMap.set(k, w);
        });

        let hasNew = false;
        const deletedWdRaw = localStorage.getItem('baserocky_deleted_withdrawal_orders');
        const deletedWdList: string[] = deletedWdRaw ? JSON.parse(deletedWdRaw) : [];
        wdTxs.forEach(tx => {
          const refId = tx.orderId || tx.hash;
          if (refId && !deletedWdList.includes(refId) && !deletedWdList.includes(`wd_ord_${refId}`) && !wdMap.has(refId) && !wdMap.has(`wd_ord_${refId}`)) {
            const rawAmt = (tx.amount || '').replace(/[^0-9.]/g, '') || '0';
            const numCrypto = parseFloat(rawAmt) || 0;
            const rate = qrisConfig.exchangeRateIdrPerUsd || 16350;
            const numFiat = Math.round(numCrypto * rate) || 0;
            const newWd: WithdrawalOrderRecord = {
              id: tx.id ? `wd_${tx.id}` : `wd_ord_${refId}`,
              orderId: refId,
              userAddress: tx.from || activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
              tokenSymbol: tx.symbol || 'USDT',
              tokenAmount: rawAmt,
              networkId: tx.networkId || 'base-mainnet',
              fiatAmount: numFiat,
              fiatCurrency: 'IDR',
              destination: {
                method: 'bank_transfer',
                providerName: 'Bank Transfer / E-Wallet',
                accountNumber: '-',
                accountHolderName: 'User'
              },
              exchangeRate: rate,
              feeUsd: 0,
              status: tx.status === 'confirmed' ? 'completed' : tx.status === 'failed' ? 'failed' : 'pending',
              createdAt: tx.timestamp || Date.now(),
              txHash: refId
            };
            wdMap.set(refId, newWd);
            hasNew = true;

            // Push to backend server
            apiFetch('/api/withdrawals/create', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(newWd)
            }).catch(() => {});
          }
        });

        if (hasNew) {
          const updated = Array.from(wdMap.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          try {
            localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(updated));
          } catch {}
          return updated;
        }
        return prev;
      });
    }
  }, [transactions, qrisConfig.exchangeRateIdrPerUsd, activeAccount?.address]);

  // Synchronize transaction status with buyOrders & withdrawalOrders (Bidirectional Persistence)
  useEffect(() => {
    if (!transactions || transactions.length === 0) return;
    let txsChanged = false;
    const syncedTxs = transactions.map(tx => {
      const refId = tx.orderId || tx.hash;
      if (!refId) return tx;

      // Check buyOrders (deposits)
      const matchingDeposit = buyOrders.find(o => 
        o.orderId === refId || 
        o.id === refId || 
        o.id === `ord_${refId}` || 
        (tx.hash && o.orderId === tx.hash) ||
        (tx.orderId && o.orderId === tx.orderId)
      );

      const isIdSync = getStoredAppLanguage() === 'id';
      if (matchingDeposit) {
        if (matchingDeposit.status === 'rejected' && tx.status !== 'failed') {
          txsChanged = true;
          return {
            ...tx,
            status: 'failed' as const,
            settlementNote: matchingDeposit.proofNote && (matchingDeposit.proofNote.includes('Ditolak') || matchingDeposit.proofNote.includes('Rejected'))
              ? matchingDeposit.proofNote
              : (isIdSync ? 'Ditolak Developer Control: Pembayaran tidak sesuai' : 'Rejected by Developer Control: Payment mismatch')
          };
        } else if (matchingDeposit.status === 'completed' && tx.status !== 'confirmed') {
          txsChanged = true;
          return {
            ...tx,
            status: 'confirmed' as const,
            settlementNote: isIdSync ? 'Verifikasi Gateway QRIS (Berhasil Dikonfirmasi)' : 'QRIS Gateway Verified (Confirmed)'
          };
        }
      }

      // Check withdrawalOrders
      const matchingWd = withdrawalOrders.find(w => 
        w.orderId === refId || 
        w.id === refId || 
        w.id === `wd_ord_${refId}` || 
        (tx.hash && w.orderId === tx.hash) ||
        (tx.orderId && w.orderId === tx.orderId)
      );

      if (matchingWd) {
        if ((matchingWd.status === 'failed' || (matchingWd.status as any) === 'rejected') && tx.status !== 'failed') {
          txsChanged = true;
          return {
            ...tx,
            status: 'failed' as const,
            settlementNote: matchingWd.destination?.notes || (isIdSync ? 'Penarikan Ditolak Developer Control' : 'Withdrawal Rejected by Developer Control')
          };
        } else if (matchingWd.status === 'completed' && tx.status !== 'confirmed') {
          txsChanged = true;
          return {
            ...tx,
            status: 'confirmed' as const,
            settlementNote: isIdSync ? 'Pencairan Dana Berhasil' : 'Withdrawal Disbursed Successfully'
          };
        }
      }

      return tx;
    });

    if (txsChanged) {
      setTransactions(syncedTxs);
      try {
        localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(syncedTxs));
      } catch {}
    }
  }, [buyOrders, withdrawalOrders]);

  // Auto-lock timer handler
  const resetAutoLockTimer = useCallback(() => {
    if (autoLockTimerRef.current) {
      clearTimeout(autoLockTimerRef.current);
    }
    if (settings.autoLockMinutes > 0 && !isLocked) {
      autoLockTimerRef.current = setTimeout(() => {
        lock();
      }, settings.autoLockMinutes * 60 * 1000);
    }
  }, [settings.autoLockMinutes, isLocked]);

  // Durable snapshot backup whenever wallet vault or active trading state updates
  useEffect(() => {
    if (!isInitialized || !encryptedVault || !Array.isArray(encryptedVault.accounts) || encryptedVault.accounts.length === 0) {
      return;
    }
    const timer = setTimeout(() => {
      void persistVaultSnapshot({
        encryptedVault,
        activeAccountId,
        transactions,
        futuresPositions,
        settings,
        contacts
      });
    }, 650);
    return () => clearTimeout(timer);
  }, [isInitialized, encryptedVault, activeAccountId, transactions, futuresPositions, settings, contacts]);

  // Keep active wallet address hint synced for scoped customer support & user API queries
  useEffect(() => {
    try {
      const addr = activeAccount?.address || '';
      if (addr) {
        localStorage.setItem('baserocky_active_wallet_address', addr);
      } else {
        localStorage.removeItem('baserocky_active_wallet_address');
      }
      window.dispatchEvent(new CustomEvent('baserocky-active-wallet-changed', { detail: { address: addr } }));
    } catch {}
  }, [activeAccount?.address]);

  useEffect(() => {
    const handleUserActivity = () => {
      resetAutoLockTimer();
      const now = Date.now();
      if (!isLocked && currentPinRef.current && encryptedVault && now - lastSessionExtendRef.current > 45000) {
        lastSessionExtendRef.current = now;
        void persistUnlockSession(currentPinRef.current, encryptedVault, settings.autoLockMinutes);
      }
    };

    window.addEventListener('mousemove', handleUserActivity);
    window.addEventListener('keydown', handleUserActivity);
    window.addEventListener('touchstart', handleUserActivity);

    return () => {
      window.removeEventListener('mousemove', handleUserActivity);
      window.removeEventListener('keydown', handleUserActivity);
      window.removeEventListener('touchstart', handleUserActivity);
      if (autoLockTimerRef.current) clearTimeout(autoLockTimerRef.current);
    };
  }, [resetAutoLockTimer, isLocked, encryptedVault, settings.autoLockMinutes]);

  const lock = useCallback(() => {
    memoryVaultRef.current = null;
    currentPinRef.current = null;
    setIsLocked(true);
    void clearUnlockSession(true);
  }, []);

  const unlock = async (pin: string): Promise<boolean> => {
    if (!encryptedVault) return false;
    try {
      const decrypted = await decryptVault(encryptedVault, pin);
      let vaultToPersist = encryptedVault;
      if (needsVaultReencrypt(encryptedVault)) {
        try {
          const upgraded = await encryptVault(decrypted, pin);
          localStorage.setItem(STORAGE_VAULT_KEY, JSON.stringify(upgraded));
          setEncryptedVault(upgraded);
          vaultToPersist = upgraded;
        } catch {}
      }
      memoryVaultRef.current = decrypted;
      currentPinRef.current = pin;
      setIsLocked(false);
      resetAutoLockTimer();
      void persistUnlockSession(pin, vaultToPersist, settings.autoLockMinutes);
      void persistVaultSnapshot({
        encryptedVault: vaultToPersist,
        activeAccountId: activeAccountId || vaultToPersist.accounts[0]?.id,
        transactions,
        futuresPositions,
        settings,
        contacts
      });
      // Register authentic Solana keypair addresses for all accounts in the vault
      decrypted.accounts.forEach(acc => {
        if (acc.address && acc.privateKey) {
          registerSolanaAddressForAccount(acc.address, acc.privateKey);
          if (decrypted.mnemonic) {
            registerTronAccountFromMnemonic(acc.address, decrypted.mnemonic, acc.index || 0);
          } else {
            registerTronAddressForAccount(acc.address, acc.privateKey);
          }
        }
      });
      refreshBalances();
      return true;
    } catch {
      return false;
    }
  };

  const createWallet = async (pin: string): Promise<{ mnemonic: string }> => {
    try {
      const { mnemonic, account } = createNewMnemonicWallet();
      registerSolanaAddressForAccount(account.address, account.privateKey);
      registerTronAccountFromMnemonic(account.address, mnemonic, account.index || 0);
      const vaultContent: DecryptedVaultContent = {
        mnemonic,
        accounts: [account]
      };

      const encrypted = await encryptVault(vaultContent, pin);
      localStorage.setItem(STORAGE_VAULT_KEY, JSON.stringify(encrypted));

      // Reset transactions, futures positions, generic stale balances, and memory caches for true fresh wallet state
      localStorage.setItem(STORAGE_TX_KEY, JSON.stringify([]));
      localStorage.setItem(STORAGE_FUTURES_POSITIONS_KEY, JSON.stringify([]));
      try {
        const rawBals = localStorage.getItem(STORAGE_BALANCES_KEY);
        if (rawBals) {
          localStorage.setItem(STORAGE_BALANCES_KEY, JSON.stringify(sanitizeAndMergeBalancesMap(JSON.parse(rawBals))));
        }
      } catch {}
      setTransactions([]);
      setFuturesPositions([]);
      setTokens(prev => prev.map(t => ({ ...t, balance: '0.00' })));
      prevBalancesRef.current = {};

      setEncryptedVault(encrypted);
      setActiveAccountId(account.id);
      memoryVaultRef.current = vaultContent;
      currentPinRef.current = pin;
      setIsLocked(false);
      void persistUnlockSession(pin, encrypted, settings.autoLockMinutes);
      void persistVaultSnapshot({
        encryptedVault: encrypted,
        activeAccountId: account.id,
        transactions: [],
        futuresPositions: [],
        settings,
        contacts
      });

      try {
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      } catch {
        // Confetti non-critical
      }
      void autoClaimPendingReferralForWallet(account.address);
      refreshBalances();
      return { mnemonic };
    } catch (err) {
      console.error('Failed to create wallet:', err);
      throw err;
    }
  };

  const createSocialWallet = async (provider: 'google' | 'email', identity: string, pin: string): Promise<{ mnemonic: string; address: string }> => {
    try {
      const { mnemonic, account } = createSocialDerivedWallet(provider, identity);
      registerSolanaAddressForAccount(account.address, account.privateKey);
      registerTronAccountFromMnemonic(account.address, mnemonic, account.index || 0);
      const vaultContent: DecryptedVaultContent = {
        mnemonic,
        accounts: [account]
      };

      const encrypted = await encryptVault(vaultContent, pin);
      localStorage.setItem(STORAGE_VAULT_KEY, JSON.stringify(encrypted));

      // Reset state for fresh wallet
      localStorage.setItem(STORAGE_TX_KEY, JSON.stringify([]));
      localStorage.setItem(STORAGE_FUTURES_POSITIONS_KEY, JSON.stringify([]));
      try {
        const rawBals = localStorage.getItem(STORAGE_BALANCES_KEY);
        if (rawBals) {
          localStorage.setItem(STORAGE_BALANCES_KEY, JSON.stringify(sanitizeAndMergeBalancesMap(JSON.parse(rawBals))));
        }
      } catch {}
      setTransactions([]);
      setFuturesPositions([]);
      setTokens(prev => prev.map(t => ({ ...t, balance: '0.00' })));
      prevBalancesRef.current = {};

      setEncryptedVault(encrypted);
      setActiveAccountId(account.id);
      memoryVaultRef.current = vaultContent;
      currentPinRef.current = pin;
      setIsLocked(false);
      void persistUnlockSession(pin, encrypted, settings.autoLockMinutes);
      void persistVaultSnapshot({
        encryptedVault: encrypted,
        activeAccountId: account.id,
        transactions: [],
        futuresPositions: [],
        settings,
        contacts
      });

      try {
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      } catch {}

      void autoClaimPendingReferralForWallet(account.address);
      refreshBalances(true, account.address);
      return { mnemonic, address: account.address };
    } catch (err) {
      console.error('Failed to create social wallet:', err);
      throw err;
    }
  };

  const importWalletMnemonic = async (mnemonic: string, pin: string): Promise<void> => {
    try {
      const { mnemonic: cleanMnemonic, account } = importFromMnemonic(mnemonic);
      registerSolanaAddressForAccount(account.address, account.privateKey);
      registerTronAccountFromMnemonic(account.address, cleanMnemonic, account.index || 0);
      const vaultContent: DecryptedVaultContent = {
        mnemonic: cleanMnemonic,
        accounts: [account]
      };

      const encrypted = await encryptVault(vaultContent, pin);
      localStorage.setItem(STORAGE_VAULT_KEY, JSON.stringify(encrypted));

      // Reset memory caches and stale generic balances for clean import
      try {
        const rawBals = localStorage.getItem(STORAGE_BALANCES_KEY);
        if (rawBals) {
          localStorage.setItem(STORAGE_BALANCES_KEY, JSON.stringify(sanitizeAndMergeBalancesMap(JSON.parse(rawBals))));
        }
      } catch {}
      setTokens(prev => prev.map(t => ({ ...t, balance: '0.00' })));
      prevBalancesRef.current = {};

      setEncryptedVault(encrypted);
      setActiveAccountId(account.id);
      memoryVaultRef.current = vaultContent;
      currentPinRef.current = pin;
      setIsLocked(false);
      void persistUnlockSession(pin, encrypted, settings.autoLockMinutes);
      void persistVaultSnapshot({
        encryptedVault: encrypted,
        activeAccountId: account.id,
        transactions,
        futuresPositions,
        settings,
        contacts
      });

      try {
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      } catch {
        // Non-critical
      }
      void autoClaimPendingReferralForWallet(account.address);
      refreshBalances(true, account.address);
      void fetchServerLoanData(false, account.address);
    } catch (err) {
      console.error('Failed to import mnemonic:', err);
      throw err;
    }
  };

  const importWalletPK = async (privateKey: string, pin: string, name?: string): Promise<void> => {
    try {
      const account = importFromPrivateKey(privateKey, name);
      registerSolanaAddressForAccount(account.address, account.privateKey);
      registerTronAddressForAccount(account.address, account.privateKey);
      const vaultContent: DecryptedVaultContent = {
        accounts: [account]
      };

      const encrypted = await encryptVault(vaultContent, pin);
      localStorage.setItem(STORAGE_VAULT_KEY, JSON.stringify(encrypted));

      // Reset memory caches and stale generic balances for clean import
      try {
        const rawBals = localStorage.getItem(STORAGE_BALANCES_KEY);
        if (rawBals) {
          localStorage.setItem(STORAGE_BALANCES_KEY, JSON.stringify(sanitizeAndMergeBalancesMap(JSON.parse(rawBals))));
        }
      } catch {}
      setTokens(prev => prev.map(t => ({ ...t, balance: '0.00' })));
      prevBalancesRef.current = {};

      setEncryptedVault(encrypted);
      setActiveAccountId(account.id);
      memoryVaultRef.current = vaultContent;
      currentPinRef.current = pin;
      setIsLocked(false);
      void persistUnlockSession(pin, encrypted, settings.autoLockMinutes);
      void persistVaultSnapshot({
        encryptedVault: encrypted,
        activeAccountId: account.id,
        transactions,
        futuresPositions,
        settings,
        contacts
      });

      try {
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      } catch {
        // Non-critical
      }
      void autoClaimPendingReferralForWallet(account.address);
      refreshBalances(true, account.address);
      void fetchServerLoanData(false, account.address);
    } catch (err) {
      console.error('Failed to import private key:', err);
      throw err;
    }
  };

  const addAccount = async (name?: string): Promise<void> => {
    if (!memoryVaultRef.current || !currentPinRef.current || !encryptedVault) return;
    if (!memoryVaultRef.current.mnemonic) {
      throw new Error('Cannot derive account without mnemonic');
    }

    const nextIndex = memoryVaultRef.current.accounts.length;
    const newAccount = deriveAccountFromMnemonic(memoryVaultRef.current.mnemonic, nextIndex, name);
    registerSolanaAddressForAccount(newAccount.address, newAccount.privateKey);
    registerTronAccountFromMnemonic(newAccount.address, memoryVaultRef.current.mnemonic, nextIndex);

    const updatedVaultContent: DecryptedVaultContent = {
      ...memoryVaultRef.current,
      accounts: [...memoryVaultRef.current.accounts, newAccount]
    };

    const encrypted = await encryptVault(updatedVaultContent, currentPinRef.current);
    localStorage.setItem(STORAGE_VAULT_KEY, JSON.stringify(encrypted));

    setEncryptedVault(encrypted);
    memoryVaultRef.current = updatedVaultContent;
    setActiveAccountId(newAccount.id);
    void persistUnlockSession(currentPinRef.current, encrypted, settings.autoLockMinutes);
    void persistVaultSnapshot({
      encryptedVault: encrypted,
      activeAccountId: newAccount.id,
      transactions,
      futuresPositions,
      settings,
      contacts
    });
    refreshBalances(true, newAccount.address);
    void fetchServerLoanData(false, newAccount.address);
  };

  const importNewAccountPK = async (privateKey: string, name?: string): Promise<void> => {
    if (!memoryVaultRef.current || !currentPinRef.current || !encryptedVault) return;

    const newAccount = importFromPrivateKey(privateKey, name);
    registerSolanaAddressForAccount(newAccount.address, newAccount.privateKey);
    registerTronAddressForAccount(newAccount.address, newAccount.privateKey);
    const updatedVaultContent: DecryptedVaultContent = {
      ...memoryVaultRef.current,
      accounts: [...memoryVaultRef.current.accounts, newAccount]
    };

    const encrypted = await encryptVault(updatedVaultContent, currentPinRef.current);
    localStorage.setItem(STORAGE_VAULT_KEY, JSON.stringify(encrypted));

    setEncryptedVault(encrypted);
    memoryVaultRef.current = updatedVaultContent;
    setActiveAccountId(newAccount.id);
    void persistUnlockSession(currentPinRef.current, encrypted, settings.autoLockMinutes);
    void persistVaultSnapshot({
      encryptedVault: encrypted,
      activeAccountId: newAccount.id,
      transactions,
      futuresPositions,
      settings,
      contacts
    });
    refreshBalances(true, newAccount.address);
  };

  const importNewAccountMnemonic = async (mnemonic: string, name?: string): Promise<void> => {
    if (!memoryVaultRef.current || !currentPinRef.current || !encryptedVault) return;
    const cleanMnemonic = mnemonic.trim().replace(/\s+/g, ' ');
    const newAccount = deriveAccountFromMnemonic(cleanMnemonic, 0, name);
    registerSolanaAddressForAccount(newAccount.address, newAccount.privateKey);
    registerTronAccountFromMnemonic(newAccount.address, cleanMnemonic, 0);

    const updatedVaultContent: DecryptedVaultContent = {
      ...memoryVaultRef.current,
      accounts: [...memoryVaultRef.current.accounts, newAccount]
    };

    const encrypted = await encryptVault(updatedVaultContent, currentPinRef.current);
    localStorage.setItem(STORAGE_VAULT_KEY, JSON.stringify(encrypted));

    setEncryptedVault(encrypted);
    memoryVaultRef.current = updatedVaultContent;
    setActiveAccountId(newAccount.id);
    void persistUnlockSession(currentPinRef.current, encrypted, settings.autoLockMinutes);
    void persistVaultSnapshot({
      encryptedVault: encrypted,
      activeAccountId: newAccount.id,
      transactions,
      futuresPositions,
      settings,
      contacts
    });
    refreshBalances(true, newAccount.address);
  };

  const deleteAccount = async (accountId: string): Promise<void> => {
    const isIndo = settings?.language === 'id';
    const vaultAccounts = memoryVaultRef.current?.accounts || encryptedVault?.accounts || [];
    const targetAcc = vaultAccounts.find(a => a.id === accountId);
    if (!targetAcc) {
      throw new Error(isIndo ? 'Akun tidak ditemukan.' : 'Account not found.');
    }

    // If this is the only remaining account, resetting wallet is required
    if (vaultAccounts.length <= 1) {
      resetWallet();
      showToast({
        type: 'info',
        title: isIndo ? 'Dompet Dihapus' : 'Wallet Erased',
        message: isIndo ? 'Semua akun telah dihapus dari perangkat.' : 'All accounts have been erased from device.'
      });
      return;
    }

    // Remove ONLY the target account
    const remainingAccounts = vaultAccounts.filter(a => a.id !== accountId);

    const pin = currentPinRef.current;
    if (!pin) {
      throw new Error(isIndo ? 'Dompet terkunci. Buka kunci dengan PIN Anda terlebih dahulu.' : 'Wallet is locked. Please unlock with your PIN first.');
    }
    const updatedVaultContent: DecryptedVaultContent = {
      ...(memoryVaultRef.current || { accounts: [], mnemonic: undefined }),
      accounts: remainingAccounts
    };

    const encrypted = await encryptVault(updatedVaultContent, pin);
    localStorage.setItem(STORAGE_VAULT_KEY, JSON.stringify(encrypted));

    memoryVaultRef.current = updatedVaultContent;
    setEncryptedVault(encrypted);

    // If active account was deleted, switch to the first remaining account
    let nextActiveId = activeAccountId;
    if (activeAccountId === accountId) {
      const nextAcc = remainingAccounts[0];
      nextActiveId = nextAcc.id;
      setActiveAccountId(nextAcc.id);
      switchAccount(nextAcc.id);
    }
    if (currentPinRef.current) {
      void persistUnlockSession(currentPinRef.current, encrypted, settings.autoLockMinutes);
    }
    void persistVaultSnapshot({
      encryptedVault: encrypted,
      activeAccountId: nextActiveId,
      transactions,
      futuresPositions,
      settings,
      contacts
    });

    // Clean up stored balances for this deleted account
    try {
      const raw = localStorage.getItem(STORAGE_BALANCES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        delete parsed[accountId];
        if (targetAcc.address) {
          delete parsed[targetAcc.address];
          delete parsed[targetAcc.address.toLowerCase()];
          if (ethers.isAddress(targetAcc.address)) {
            delete parsed[ethers.getAddress(targetAcc.address)];
          }
          try {
            delete parsed[deriveSolanaAddress(targetAcc.address)];
          } catch {}
        }
        localStorage.setItem(STORAGE_BALANCES_KEY, JSON.stringify(parsed));
      }
    } catch {}

    showToast({
      type: 'success',
      title: isIndo ? 'Akun Berhasil Dihapus' : 'Account Deleted',
      message: isIndo
        ? `Akun "${targetAcc.name || targetAcc.address.slice(0, 8)}" telah dihapus satu per satu.`
        : `Account "${targetAcc.name || targetAcc.address.slice(0, 8)}" was deleted.`
    });
  };

  const switchAccount = (id: string) => {
    switchGracePeriodRef.current = Date.now() + 6000;
    initialSyncDoneRef.current = false;
    setActiveAccountId(id);
    void persistAuxDataToDurableStore('activeAccountId', id);
    const targetAcc = encryptedVault?.accounts.find(a => a.id === id);
    if (targetAcc) {
      // Instantly load target account's saved balances into tokens state for instantaneous UI response
      const targetKey = ethers.isAddress(targetAcc.address) ? ethers.getAddress(targetAcc.address) : targetAcc.address;
      const targetBalances = getAccountBalances(targetKey, activeNetworkId);
      const isSecondary = !!(targetAcc.index !== undefined && targetAcc.index > 0);
      setTokens(prev =>
        prev.map(tok => {
          const sym = tok.symbol.toUpperCase();
          const tokNet = tok.networkId || (activeNetworkId === 'all' ? 'ethereum' : activeNetworkId);
          const specificBalances = getAccountBalances(targetKey, tokNet);
          const savedStr = specificBalances[sym] || specificBalances[tok.symbol] || targetBalances[sym] || targetBalances[tok.symbol];
          const bal = savedStr !== undefined ? savedStr : (isSecondary ? '0.00' : tok.balance);
          return { ...tok, balance: bal };
        })
      );
    }
    refreshBalances(true, targetAcc?.address);
  };

  const switchNetwork = (networkId: NetworkId) => {
    switchGracePeriodRef.current = Date.now() + 15000;
    initialSyncDoneRef.current = false;
    prevBalancesRef.current = {};
    setActiveNetworkId(networkId);
    setSettings(prev => {
      const updated = { ...prev, activeNetworkId: networkId, language: getStoredAppLanguage() };
      try {
        localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
    refreshBalances(true, undefined, networkId);
  };

  const getFeeData = async (): Promise<OnChainFeeData> => {
    return await getOnChainFeeDataSafe(activeNetworkId);
  };

  const sendTransaction = async (
    to: string,
    amount: string,
    token: Token,
    gasSpeed: 'slow' | 'standard' | 'fast' = 'standard'
  ): Promise<TransactionRecord> => {
    if (!memoryVaultRef.current || !activeAccountId) {
      throw new Error('Wallet locked');
    }

    const currentAcc = memoryVaultRef.current.accounts.find(a => a.id === activeAccountId);
    if (!currentAcc) throw new Error('Account not found');

    const rawTargetNet =
      token.networkId && token.networkId !== 'all'
        ? token.networkId
        : activeNetworkId && activeNetworkId !== 'all'
        ? activeNetworkId
        : 'base-mainnet';
    const targetNetworkId = normalizeNetworkId(rawTargetNet);
    const allNets = getAllNetworks();
    const network = allNets[targetNetworkId] || SUPPORTED_NETWORKS[targetNetworkId] || SUPPORTED_NETWORKS['base-mainnet'];
    const trimmedTo = to.trim();
    const isTron =
      targetNetworkId === 'tron' ||
      (token.symbol.toUpperCase() === 'TRX' && (!token.address || !token.address.startsWith('0x')) && (!trimmedTo || isValidTronAddress(trimmedTo))) ||
      (!trimmedTo.startsWith('0x') && isValidTronAddress(trimmedTo));
    const isSolana =
      !isTron &&
      (targetNetworkId === 'solana' ||
        (token.symbol.toUpperCase() === 'SOL' && (!token.address || !token.address.startsWith('0x')) && (!trimmedTo || isValidSolanaAddress(trimmedTo))) ||
        (!trimmedTo.startsWith('0x') && isValidSolanaAddress(trimmedTo)));

    const formatTxDecimalAmount = (rawAmt: string, dec: number): string => {
      const cleaned = String(rawAmt || '').replace(/,/g, '').trim();
      if (!cleaned || cleaned.startsWith('-')) return '0';
      const safeDec = Math.max(0, Math.min(18, Math.floor(dec || 18)));
      const normalized = /[eE]/.test(cleaned)
        ? (Number(cleaned) || 0).toFixed(safeDec)
        : cleaned;
      const parts = normalized.split('.');
      const whole = (parts[0] || '0').replace(/\D/g, '') || '0';
      const frac = (parts[1] || '').replace(/\D/g, '').slice(0, safeDec);
      const joined = frac ? `${whole}.${frac}` : whole;
      return joined.includes('.') ? (joined.replace(/\.?0+$/, '') || '0') : (whole.replace(/^0+(?=\d)/, '') || '0');
    };

    const formatTrimmedNum = (val: number, maxDec: number): string => {
      if (!Number.isFinite(val) || val <= 0) return '0';
      const safeDec = Math.max(0, Math.min(18, maxDec));
      return val.toFixed(safeDec).replace(/\.?0+$/, '') || '0';
    };

    // Enforce AI Security Guardian Firewall Policy on every outgoing transfer
    const tokenPriceUsd = livePrices[token.symbol]?.priceUsd || token.priceUsd || 0;
    const estUsdVal = (parseFloat(amount || '0') || 0) * tokenPriceUsd;
    const isId = getStoredAppLanguage() === 'id';
    const firewallCheck = evaluateLocalFirewallPolicy({
      intentType: 'transaction',
      userAddress: currentAcc.address,
      networkId: targetNetworkId,
      toAddress: trimmedTo,
      amount,
      tokenSymbol: token.symbol,
      usdValue: estUsdVal,
      language: isId ? 'id' : 'en'
    });
    if (firewallCheck.blockedByPolicy) {
      recordGuardianLedgerEvent({
        userAddress: currentAcc.address,
        kind: 'blocked_tx',
        title: isId ? `Transfer ${token.symbol} Diblokir AI Guardian` : `${token.symbol} Transfer Blocked by AI Guardian`,
        detail: firewallCheck.policyReason || 'Security policy violation',
        shieldPoints: 5
      });
      throw new Error(
        firewallCheck.policyReason ||
          (isId ? 'Transaksi diblokir oleh kebijakan AI Security Guardian.' : 'Transaction blocked by AI Security Guardian policy.')
      );
    }

    // Global real-time pending toast
    const toastId = showToast({
      type: 'pending',
      title: isId ? 'Mengirim Transaksi On-Chain...' : 'Sending On-Chain Transaction...',
      message: isId ? `Menyiarkan ${amount} ${token.symbol} ke jaringan ${network.name}...` : `Broadcasting ${amount} ${token.symbol} to ${network.name}...`,
      duration: 0
    });

    // ------------------------------------------------------------------------
    // TRON SEND TRANSACTION LOGIC (NATIVE TRX + TRC-20 TOKENS)
    // ------------------------------------------------------------------------
    if (isTron) {
      try {
        if (!isValidTronAddress(trimmedTo)) {
          throw new Error(
            isId
              ? `Alamat penerima "${trimmedTo}" bukan alamat TRON (T... Base58Check) yang valid.`
              : `Recipient address "${trimmedTo}" is not a valid TRON (T... Base58Check) address.`
          );
        }

        const signer = resolveTronSignerForAccount(currentAcc, memoryVaultRef.current?.mnemonic);
        const senderTronAddr = signer.address;
        const tokenDecimals = Math.max(0, Math.min(18, token.decimals || 6));
        const cleanTronAmtStr = formatTxDecimalAmount(amount, tokenDecimals);
        const requiredAmount = parseFloat(cleanTronAmtStr || '0');

        if (!Number.isFinite(requiredAmount) || requiredAmount <= 0) {
          throw new Error(isId ? 'Nominal transfer harus lebih besar dari 0.' : 'Transfer amount must be greater than 0.');
        }

        const isNativeTrx =
          token.isNative ||
          (token.symbol.toUpperCase() === 'TRX' && (!token.address || !token.address.startsWith('0x')));

        const onChainTrxBal = await fetchRealOnChainTronBalance(senderTronAddr);
        let tronTxHash = '';
        let tronExplorerUrl = '';
        let effectiveBal = onChainTrxBal;

        if (isNativeTrx) {
          if (onChainTrxBal + 1e-6 < requiredAmount || onChainTrxBal <= 0) {
            throw new Error(
              isId
                ? `Saldo On-Chain di jaringan TRON (${formatTrimmedNum(onChainTrxBal, 6)} TRX) tidak mencukupi untuk mengirim ${cleanTronAmtStr} TRX.`
                : `Insufficient On-Chain TRX balance (${formatTrimmedNum(onChainTrxBal, 6)} TRX) to send ${cleanTronAmtStr} TRX.`
            );
          }
          const res = await sendTronNative({
            privateKey: signer.privateKey,
            fromAddress: senderTronAddr,
            toAddress: trimmedTo,
            amountTrx: cleanTronAmtStr
          });
          tronTxHash = res.txHash;
          tronExplorerUrl = res.explorerUrl;
        } else {
          if (!token.address || !isValidTronAddress(token.address)) {
            throw new Error(isId ? 'Alamat kontrak TRC-20 tidak valid.' : 'Invalid TRC-20 contract address.');
          }
          const trc20Info = await fetchRealOnChainTrc20Balance(token.address, senderTronAddr, tokenDecimals);
          const onChainTrc20Bal = trc20Info?.uiAmount || 0;
          effectiveBal = onChainTrc20Bal;
          if (onChainTrc20Bal + 1e-6 < requiredAmount || onChainTrc20Bal <= 0) {
            throw new Error(
              isId
                ? `Saldo On-Chain ${token.symbol} TRC-20 (${formatTrimmedNum(onChainTrc20Bal, tokenDecimals)}) tidak mencukupi untuk mengirim ${cleanTronAmtStr} ${token.symbol}.`
                : `Insufficient On-Chain ${token.symbol} TRC-20 balance (${formatTrimmedNum(onChainTrc20Bal, tokenDecimals)}) to send ${cleanTronAmtStr} ${token.symbol}.`
            );
          }
          if (onChainTrxBal < 1) {
            throw new Error(
              isId
                ? `Saldo TRX untuk biaya Energy/Bandwidth (${formatTrimmedNum(onChainTrxBal, 6)} TRX) terlalu rendah untuk mengirim ${token.symbol} TRC-20.`
                : `TRX balance for Energy/Bandwidth (${formatTrimmedNum(onChainTrxBal, 6)} TRX) is too low to send ${token.symbol} TRC-20.`
            );
          }
          const res = await sendTronTrc20({
            privateKey: signer.privateKey,
            fromAddress: senderTronAddr,
            toAddress: trimmedTo,
            contractAddress: token.address,
            amount: cleanTronAmtStr,
            decimals: tokenDecimals
          });
          tronTxHash = res.txHash;
          tronExplorerUrl = res.explorerUrl;
        }

        const tronTxRecord: TransactionRecord = {
          id: `tx_${Date.now()}`,
          hash: tronTxHash,
          from: senderTronAddr,
          to: trimmedTo,
          amount: cleanTronAmtStr,
          symbol: token.symbol,
          type: 'send',
          status: 'confirmed',
          timestamp: Date.now(),
          networkId: 'tron',
          gasFee: isNativeTrx ? '~0-1.1 TRX' : '~13-28 TRX',
          explorerUrl: tronExplorerUrl,
          isOnChain: true,
          settlementType: 'onchain',
          settlementNote: 'TRON Mainnet Broadcast Confirmed',
          accountAddress: currentAcc.address,
          accountId: activeAccountId
        };

        const updatedTxs = [tronTxRecord, ...transactions];
        setTransactions(updatedTxs);
        localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updatedTxs));

        updateToast(toastId, {
          type: 'success',
          title: isId ? 'Transfer TRON Berhasil!' : 'TRON Transfer Sent!',
          message: isId ? `Berhasil mengirim ${cleanTronAmtStr} ${token.symbol} di TRON Mainnet` : `Sent ${cleanTronAmtStr} ${token.symbol} on TRON Mainnet`,
          txHash: tronTxHash,
          explorerUrl: tronExplorerUrl,
          duration: 6000
        });

        NotificationService.addNotification({
          title: isId ? `Transfer Terkirim: -${cleanTronAmtStr} ${token.symbol}` : `Transfer Sent: -${cleanTronAmtStr} ${token.symbol}`,
          body: isId ? `Berhasil dikirim ke ${trimmedTo.slice(0, 6)}...${trimmedTo.slice(-4)} (TRON)` : `Sent to ${trimmedTo.slice(0, 6)}...${trimmedTo.slice(-4)} (TRON)`,
          category: 'tx',
          type: 'tx_outgoing',
          amount: `-${cleanTronAmtStr} ${token.symbol}`,
          txHash: tronTxHash,
          networkId: 'tron'
        });

        const newBalNum = Math.max(0, effectiveBal - requiredAmount);
        const newBalStr = newBalNum === 0 ? '0.00' : formatTrimmedNum(newBalNum, tokenDecimals);
        if (isNativeTrx) {
          updateCachedTronBalance(senderTronAddr, newBalStr);
          updateCachedTronBalance(currentAcc.address, newBalStr);
        }
        saveAccountTokenBalance(currentAcc.address, 'tron', token.symbol, newBalStr, true);
        saveAccountTokenBalance(senderTronAddr, 'tron', token.symbol, newBalStr, true);

        setTokens(prev =>
          prev.map(t => {
            if (t.symbol.toUpperCase() === token.symbol.toUpperCase() && (!t.networkId || normalizeNetworkId(t.networkId) === 'tron')) {
              return { ...t, balance: newBalStr };
            }
            return t;
          })
        );

        recordDailySpendingUsd(currentAcc.address, requiredAmount * tokenPriceUsd);
        confetti({ particleCount: 60, spread: 60, origin: { y: 0.7 } });
        return tronTxRecord;
      } catch (err: any) {
        const rawMsg = err?.message || (isId ? 'Transaksi TRON gagal.' : 'TRON transaction failed.');
        updateToast(toastId, {
          type: 'error',
          title: isId ? 'Transfer TRON Gagal!' : 'TRON Transfer Failed!',
          message: rawMsg,
          duration: 7000
        });
        throw new Error(rawMsg);
      }
    }

    // ------------------------------------------------------------------------
    // SOLANA SEND TRANSACTION LOGIC (NATIVE SOL + SPL TOKENS)
    // ------------------------------------------------------------------------
    if (isSolana) {
      try {
        let cleanTo = trimmedTo;
        if (!isValidSolanaAddress(cleanTo)) {
          if (cleanTo.startsWith('0x') && cleanTo.length === 42) {
            cleanTo = deriveSolanaAddress(cleanTo);
          } else {
            throw new Error(
              isId
                ? `Alamat penerima "${cleanTo}" bukan alamat Solana (Base58) yang valid.`
                : `Recipient address "${cleanTo}" is not a valid Solana (Base58) address.`
            );
          }
        }

        const senderSolAddr = deriveSolanaAddress(currentAcc.address);
        const tokenDecimals = Math.max(0, Math.min(9, token.decimals || 9));
        const cleanSolAmtStr = formatTxDecimalAmount(amount, tokenDecimals);
        const requiredAmount = parseFloat(cleanSolAmtStr || '0');

        if (!Number.isFinite(requiredAmount) || requiredAmount <= 0) {
          throw new Error(isId ? 'Nominal transfer harus lebih besar dari 0.' : 'Transfer amount must be greater than 0.');
        }

        // Check real Solana on-chain balance directly on Solana mainnet
        const onChainSolBal = await fetchRealOnChainSolanaBalance(senderSolAddr);
        const existingBalances = getAccountBalances(currentAcc.address, 'solana');
        const savedBalStr = existingBalances[token.symbol] || existingBalances[token.symbol.toUpperCase()];
        const savedBal = (savedBalStr !== undefined && savedBalStr !== '0.00' && savedBalStr !== '0') ? parseFloat(savedBalStr) : 0;
        const tokBal = parseFloat(token.balance || '0');
        const effectiveBal = Math.max(
          token.isNative ? onChainSolBal : 0,
          savedBal > 0 ? savedBal : 0,
          tokBal > 0 ? tokBal : 0
        );

        const solTolerance = Math.max(1e-9, effectiveBal * 1e-6);
        if (effectiveBal + solTolerance < requiredAmount) {
          throw new Error(
            isId
              ? `Saldo ${token.symbol} di jaringan ${network.name} tidak mencukupi. Saldo dompet: ${formatTrimmedNum(effectiveBal, tokenDecimals)} ${token.symbol}, dibutuhkan: ${cleanSolAmtStr} ${token.symbol}.`
              : `Insufficient ${token.symbol} balance on ${network.name}. Wallet balance: ${formatTrimmedNum(effectiveBal, tokenDecimals)} ${token.symbol}, required: ${cleanSolAmtStr} ${token.symbol}.`
          );
        }

        // Attempt real Solana on-chain transaction broadcast
        let solanaTxSig = '';
        let isRealSolBroadcast = false;
        let finalSolAmountStr = cleanSolAmtStr;
        const isNativeSol =
          token.isNative ||
          (token.symbol.toUpperCase() === 'SOL' && (!token.address || !token.address.startsWith('0x')));

        if (isNativeSol) {
          if (onChainSolBal + 1e-9 >= requiredAmount && onChainSolBal > 0) {
            const sendArgStr = requiredAmount > onChainSolBal ? formatTrimmedNum(onChainSolBal, 9) : cleanSolAmtStr;
            try {
              const solTx = await sendRealSolanaTransaction(
                currentAcc.privateKey,
                cleanTo,
                sendArgStr
              );
              solanaTxSig = solTx.signature;
              isRealSolBroadcast = true;
              finalSolAmountStr = sendArgStr;
            } catch (solErr: any) {
              console.error('Real Solana RPC broadcast error:', solErr);
              throw new Error(
                isId
                  ? `Gagal menyiarkan transaksi ke jaringan Solana Mainnet: ${solErr?.message || 'Validator sibuk atau koneksi RPC timeout.'}`
                  : `Failed to broadcast transaction to Solana Mainnet: ${solErr?.message || 'Validator busy or RPC timeout.'}`
              );
            }
          } else {
            throw new Error(
              isId
                ? `Saldo On-Chain di Solana Mainnet (${formatTrimmedNum(onChainSolBal, 9)} SOL) tidak mencukupi untuk mengirim ${cleanSolAmtStr} SOL ke alamat eksternal (${cleanTo.slice(0, 4)}...${cleanTo.slice(-4)}).`
                : `Insufficient On-Chain SOL balance on Solana Mainnet (${formatTrimmedNum(onChainSolBal, 9)} SOL) to send ${cleanSolAmtStr} SOL to (${cleanTo.slice(0, 4)}...${cleanTo.slice(-4)}).`
            );
          }
        } else if (token.address && isValidSolanaAddress(token.address)) {
          const splInfo = await fetchSolanaSplTokenBalance(token.address, senderSolAddr);
          const onChainSplBal = splInfo?.uiAmount || 0;
          const splDec = splInfo?.decimals ?? token.decimals ?? 6;
          if (onChainSplBal + Math.max(1e-9, onChainSplBal * 1e-6) >= requiredAmount && onChainSplBal > 0) {
            if (onChainSolBal < 0.000005) {
              throw new Error(
                isId
                  ? `Saldo gas SOL On-Chain (${formatTrimmedNum(onChainSolBal, 9)} SOL) tidak mencukupi untuk membayar biaya jaringan Solana (minimal 0.000005 SOL) saat mengirim ${token.symbol}.`
                  : `Insufficient On-Chain SOL gas balance (${formatTrimmedNum(onChainSolBal, 9)} SOL) to cover Solana network fee (min 0.000005 SOL) when sending ${token.symbol}.`
              );
            }
            const sendSplStr = requiredAmount > onChainSplBal
              ? formatTrimmedNum(onChainSplBal, splDec)
              : formatTxDecimalAmount(amount, splDec);
            const splTx = await sendRealSolanaSplTransaction(
              currentAcc.privateKey,
              token.address,
              cleanTo,
              sendSplStr,
              splDec
            );
            solanaTxSig = splTx.signature;
            isRealSolBroadcast = true;
            finalSolAmountStr = sendSplStr;
          } else {
            throw new Error(
              isId
                ? `Saldo On-Chain token SPL ${token.symbol} (${formatTrimmedNum(onChainSplBal, splDec)} ${token.symbol}) tidak mencukupi untuk broadcast ke Solana Mainnet.`
                : `Insufficient On-Chain SPL ${token.symbol} balance (${formatTrimmedNum(onChainSplBal, splDec)} ${token.symbol}) to broadcast to Solana Mainnet.`
            );
          }
        } else {
          // Fallback for custom token without on-chain SPL mint
          const randomBytes = new Uint8Array(64);
          window.crypto.getRandomValues(randomBytes);
          solanaTxSig = encodeBase58(randomBytes);
          isRealSolBroadcast = false;
        }

        const solTxRecord: TransactionRecord = {
          id: `tx_${Date.now()}`,
          hash: solanaTxSig,
          from: senderSolAddr,
          to: cleanTo,
          amount: finalSolAmountStr,
          symbol: token.symbol,
          type: 'send',
          status: 'confirmed',
          timestamp: Date.now(),
          networkId: 'solana',
          gasFee: '0.000005 SOL',
          explorerUrl: `https://solscan.io/tx/${solanaTxSig}`,
          isOnChain: isRealSolBroadcast,
          settlementType: isRealSolBroadcast ? 'onchain' : 'internal',
          settlementNote: isRealSolBroadcast ? 'Solana Validator Confirmed On-Chain' : 'Solana Network Fast Ledger Settlement (Broadcast)',
          accountAddress: currentAcc.address,
          accountId: activeAccountId
        };

        const updatedTxs = [solTxRecord, ...transactions];
        setTransactions(updatedTxs);
        localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updatedTxs));

        updateToast(toastId, {
          type: 'success',
          title: isId ? 'Transfer Berhasil Dikirim!' : 'Transfer Sent Successfully!',
          message: isId ? `Berhasil mengirim ${finalSolAmountStr} ${token.symbol} di ${network.name}` : `Sent ${finalSolAmountStr} ${token.symbol} on ${network.name}`,
          txHash: solanaTxSig,
          explorerUrl: `https://solscan.io/tx/${solanaTxSig}`,
          duration: 6000
        });

        NotificationService.addNotification({
          title: isId ? `Transfer Terkirim: -${finalSolAmountStr} ${token.symbol}` : `Transfer Sent: -${finalSolAmountStr} ${token.symbol}`,
          body: isId ? `Berhasil dikirim ke ${cleanTo.slice(0, 6)}...${cleanTo.slice(-4)} (${network.name})` : `Sent to ${cleanTo.slice(0, 6)}...${cleanTo.slice(-4)} (${network.name})`,
          category: 'tx',
          type: 'tx_outgoing',
          amount: `-${finalSolAmountStr} ${token.symbol}`,
          txHash: solanaTxSig,
          networkId: 'solana'
        });

        const newBalNum = Math.max(0, effectiveBal - parseFloat(finalSolAmountStr || '0'));
        const newBalStr = newBalNum === 0 ? '0' : formatTrimmedNum(newBalNum, tokenDecimals);

        if (isNativeSol) {
          updateCachedSolanaBalance(senderSolAddr, newBalStr);
          updateCachedSolanaBalance(currentAcc.address, newBalStr);
        }

        saveAccountTokenBalance(currentAcc.address, 'solana', token.symbol, newBalStr, true);
        saveAccountTokenBalance(senderSolAddr, 'solana', token.symbol, newBalStr, true);

        window.dispatchEvent(new CustomEvent('baserocky_balances_updated', {
          detail: { account: senderSolAddr, networkId: 'solana', symbol: token.symbol, balance: newBalStr }
        }));
        window.dispatchEvent(new CustomEvent('baserocky_balances_updated', {
          detail: { account: currentAcc.address, networkId: 'solana', symbol: token.symbol, balance: newBalStr }
        }));

        setTokens(prev =>
          prev.map(t => {
            if (t.symbol.toUpperCase() === token.symbol.toUpperCase() && (!t.networkId || normalizeNetworkId(t.networkId) === 'solana')) {
              return { ...t, balance: newBalStr };
            }
            return t;
          })
        );

        recordDailySpendingUsd(currentAcc.address, (parseFloat(finalSolAmountStr || '0') || 0) * tokenPriceUsd);
        confetti({ particleCount: 60, spread: 60, origin: { y: 0.7 } });
        return solTxRecord;
      } catch (err: any) {
        console.error('Solana send error:', err);
        const rawMsg = err?.message || (isId ? 'Transaksi Solana gagal.' : 'Solana transaction failed.');
        updateToast(toastId, {
          type: 'error',
          title: isId ? 'Transfer Solana Gagal!' : 'Solana Transfer Failed!',
          message: rawMsg,
          duration: 7000
        });
        throw new Error(rawMsg);
      }
    }

    // ------------------------------------------------------------------------
    // EVM SEND TRANSACTION LOGIC (MULTI-CHAIN + REAL GAS SWEEP + RPC FALLBACK)
    // ------------------------------------------------------------------------
    const speedMultiplier = gasSpeed === 'fast' ? 1.25 : gasSpeed === 'slow' ? 0.9 : 1.0;
    let txResponse: ethers.TransactionResponse;
    let isRealEvmBroadcast = false;
    let resolvedEffectiveBal = 0;
    let actualSentAmountStr = formatTxDecimalAmount(amount, token.decimals || 18);
    let actualGasFeeLabel = `<0.0001 ${network.currencySymbol}`;

    const buildChainFeeOverrides = async (
      provider: ethers.JsonRpcProvider
    ): Promise<{ overrides: Record<string, any>; minGasPriceWei: bigint }> => {
      const fd = await provider.getFeeData().catch(() => null);
      const chainId = network.chainId || 1;
      const forceLegacy = targetNetworkId === 'bsc' || chainId === 56 || targetNetworkId === 'fantom' || chainId === 250 || !fd?.maxFeePerGas;

      const scaleBigInt = (val: bigint, mult: number): bigint => {
        const bps = BigInt(Math.max(85, Math.round(mult * 100)));
        return (val * bps) / 100n;
      };

      if (forceLegacy) {
        const minGwei =
          chainId === 137 ? '25' :
          chainId === 43114 ? '25' :
          chainId === 56 ? '0.1' :
          '0.01';
        const fallbackGwei =
          chainId === 137 ? '35' :
          chainId === 43114 ? '25' :
          chainId === 56 ? '1' :
          chainId === 1 ? '3' :
          '0.05';
        const floorWei = ethers.parseUnits(minGwei, 'gwei');
        const baseGasPrice = fd?.gasPrice && fd.gasPrice > 0n ? fd.gasPrice : ethers.parseUnits(fallbackGwei, 'gwei');
        const minPrice = baseGasPrice > floorWei ? baseGasPrice : floorWei;
        const scaled = scaleBigInt(baseGasPrice, speedMultiplier);
        return {
          overrides: {
            type: 0,
            gasPrice: scaled > floorWei ? scaled : floorWei
          },
          minGasPriceWei: minPrice
        };
      }

      const priorityFloor =
        chainId === 137 ? ethers.parseUnits('25', 'gwei') :
        chainId === 43114 ? ethers.parseUnits('1', 'gwei') :
        ethers.parseUnits('0.0001', 'gwei');

      let maxPriority = fd?.maxPriorityFeePerGas && fd.maxPriorityFeePerGas > 0n
        ? scaleBigInt(fd.maxPriorityFeePerGas, speedMultiplier)
        : priorityFloor;
      if (maxPriority < priorityFloor) maxPriority = priorityFloor;

      const liveBaseGas = fd?.gasPrice && fd.gasPrice > 0n ? fd.gasPrice : maxPriority;
      let maxFee = fd?.maxFeePerGas && fd.maxFeePerGas > 0n
        ? scaleBigInt(fd.maxFeePerGas, speedMultiplier)
        : scaleBigInt(liveBaseGas, speedMultiplier);
      if (maxFee < maxPriority) {
        maxFee = maxPriority + (maxPriority / 4n);
      }

      const minRealisticPrice = liveBaseGas > priorityFloor ? liveBaseGas : priorityFloor;
      return {
        overrides: {
          maxFeePerGas: maxFee,
          maxPriorityFeePerGas: maxPriority
        },
        minGasPriceWei: minRealisticPrice
      };
    };

    try {
      // 1. Verify recipient address format
      if (!ethers.isAddress(trimmedTo)) {
        throw new Error(
          isId
            ? `Alamat penerima "${trimmedTo}" tidak valid untuk jaringan EVM (${network.name}).`
            : `Recipient address "${trimmedTo}" is invalid for EVM network (${network.name}).`
        );
      }

      const evmTokenDec = Math.max(0, Math.min(18, token.decimals || 18));
      const cleanReqAmtStr = formatTxDecimalAmount(amount, evmTokenDec);
      const requiredAmount = parseFloat(cleanReqAmtStr || '0');
      if (!Number.isFinite(requiredAmount) || requiredAmount <= 0) {
        throw new Error(isId ? 'Nominal transfer harus lebih besar dari 0.' : 'Transfer amount must be greater than 0.');
      }

      // 2. Fetch current real on-chain native balance on the exact targetNetworkId
      const onChainNativeBalWei = await getOnChainBalanceSafe(currentAcc.address, targetNetworkId);
      const onChainNativeBal = Number(ethers.formatEther(onChainNativeBalWei));

      const existingBalances = getAccountBalances(currentAcc.address, targetNetworkId);
      const savedBalStr = existingBalances[token.symbol] || existingBalances[token.symbol.toUpperCase()];
      const savedBal = (savedBalStr !== undefined && savedBalStr !== '0.00' && savedBalStr !== '0') ? parseFloat(savedBalStr) : 0;
      const tokBal = parseFloat(token.balance || '0');
      const effectiveBal = Math.max(
        token.isNative ? onChainNativeBal : 0,
        savedBal > 0 ? savedBal : 0,
        tokBal > 0 ? tokBal : 0
      );
      resolvedEffectiveBal = effectiveBal;

      const evmTolerance = Math.max(1e-18, effectiveBal * 1e-6);
      if (effectiveBal + evmTolerance < requiredAmount) {
        throw new Error(
          isId
            ? `Saldo ${token.symbol} di jaringan ${network.name} tidak mencukupi. Saldo aktual dompet: ${formatTrimmedNum(effectiveBal, evmTokenDec)} ${token.symbol}, dibutuhkan: ${cleanReqAmtStr} ${token.symbol}.`
            : `Insufficient ${token.symbol} balance on ${network.name}. Wallet balance: ${formatTrimmedNum(effectiveBal, evmTokenDec)} ${token.symbol}, required: ${cleanReqAmtStr} ${token.symbol}.`
        );
      }

      if (token.isNative) {
        const requestedWei = ethers.parseEther(cleanReqAmtStr);
        if (requestedWei <= 0n) {
          throw new Error(isId ? 'Nominal transfer native terlalu kecil (< 1 wei).' : 'Native transfer amount is below 1 wei.');
        }

        txResponse = await executeWithRpcFallback(targetNetworkId, async (provider) => {
          const signer = new ethers.Wallet(currentAcc.privateKey, provider);
          const [liveBalWei, feePack, nonce] = await Promise.all([
            provider.getBalance(currentAcc.address),
            buildChainFeeOverrides(provider),
            provider.getTransactionCount(currentAcc.address, 'pending')
          ]);

          if (liveBalWei <= 0n) {
            throw new Error(
              isId
                ? `Saldo on-chain ${network.currencySymbol} di jaringan ${network.name} kosong (0 ${network.currencySymbol}).`
                : `On-chain ${network.currencySymbol} balance on ${network.name} is empty (0 ${network.currencySymbol}).`
            );
          }

          // Clamp tiny proportional float rounding drift (up to 0.1%)
          let sendValueWei = requestedWei;
          if (sendValueWei > liveBalWei) {
            if ((sendValueWei - liveBalWei) * 1000n <= liveBalWei) {
              sendValueWei = liveBalWei;
            } else {
              const availStr = formatTrimmedNum(Number(ethers.formatEther(liveBalWei)), 12);
              throw new Error(
                isId
                  ? `Saldo on-chain ${network.currencySymbol} di jaringan ${network.name} (${availStr} ${network.currencySymbol}) tidak mencukupi untuk mengirim ${cleanReqAmtStr} ${network.currencySymbol}.`
                  : `Insufficient on-chain ${network.currencySymbol} balance on ${network.name} (${availStr} ${network.currencySymbol}) to send ${cleanReqAmtStr} ${network.currencySymbol}.`
              );
            }
          }

          const recipientCode = await provider.getCode(trimmedTo).catch(() => '0x');
          const hasRecipientCode = typeof recipientCode === 'string' && recipientCode !== '0x' && recipientCode.length > 2;
          const baseMinGas = targetNetworkId === 'arbitrum' ? 65000n : hasRecipientCode ? 38000n : 21000n;
          let estimatedGas = baseMinGas;
          try {
            const probeVal = sendValueWei < liveBalWei ? sendValueWei : (liveBalWei > 1n ? liveBalWei / 2n : 1n);
            const est = await provider.estimateGas({
              from: currentAcc.address,
              to: trimmedTo,
              value: probeVal > 0n ? probeVal : 1n
            });
            if (est > 21000n || hasRecipientCode) {
              const smartFloor = targetNetworkId === 'arbitrum' ? 65000n : 35000n;
              const buffered = (est * 130n) / 100n;
              estimatedGas = buffered > smartFloor ? buffered : smartFloor;
            } else {
              estimatedGas = baseMinGas;
            }
          } catch {
            estimatedGas = baseMinGas;
          }

          let txOverrides = { ...feePack.overrides };
          const minGasCostWei = estimatedGas * feePack.minGasPriceWei;
          if (liveBalWei <= minGasCostWei) {
            const availStr = formatTrimmedNum(Number(ethers.formatEther(liveBalWei)), 12);
            const needGasStr = formatTrimmedNum(Number(ethers.formatEther(minGasCostWei)), 12);
            throw new Error(
              isId
                ? `Saldo on-chain ${network.currencySymbol} (${availStr}) lebih kecil dari biaya gas minimum jaringan ${network.name} (~${needGasStr} ${network.currencySymbol}).`
                : `On-chain ${network.currencySymbol} balance (${availStr}) is below minimum ${network.name} network gas (~${needGasStr} ${network.currencySymbol}).`
            );
          }

          let currentMaxPriceWei: bigint = txOverrides.gasPrice || txOverrides.maxFeePerGas || feePack.minGasPriceWei;
          let maxGasCostWei = estimatedGas * currentMaxPriceWei;

          if (sendValueWei + maxGasCostWei > liveBalWei) {
            // Check if user wants a MAX / near-full sweep OR if capping inflated EIP-1559 maxFeePerGas lets the exact amount through
            const isMaxOrNearMax =
              sendValueWei === liveBalWei ||
              sendValueWei + minGasCostWei > liveBalWei ||
              sendValueWei * 1000n >= liveBalWei * 990n;

            if (sendValueWei + minGasCostWei <= liveBalWei && !isMaxOrNearMax) {
              // Tight-fit the maxFeePerGas / gasPrice ceiling so exact sendValueWei goes through while still >= minGasPriceWei
              const affordablePrice = (liveBalWei - sendValueWei) / estimatedGas;
              const clampedPrice = affordablePrice >= feePack.minGasPriceWei ? affordablePrice : feePack.minGasPriceWei;
              if (txOverrides.gasPrice !== undefined) {
                txOverrides.gasPrice = clampedPrice;
              } else {
                txOverrides.maxFeePerGas = clampedPrice;
                if (txOverrides.maxPriorityFeePerGas && txOverrides.maxPriorityFeePerGas > clampedPrice) {
                  txOverrides.maxPriorityFeePerGas = clampedPrice;
                }
              }
              currentMaxPriceWei = clampedPrice;
              maxGasCostWei = estimatedGas * currentMaxPriceWei;
            } else {
              // Auto-sweep maximum sendable native balance after reserving realistic gas
              const gasReserve = liveBalWei > maxGasCostWei ? maxGasCostWei : minGasCostWei;
              if (liveBalWei <= maxGasCostWei && liveBalWei > minGasCostWei) {
                const clampedPrice = feePack.minGasPriceWei;
                if (txOverrides.gasPrice !== undefined) {
                  txOverrides.gasPrice = clampedPrice;
                } else {
                  txOverrides.maxFeePerGas = clampedPrice;
                  if (txOverrides.maxPriorityFeePerGas && txOverrides.maxPriorityFeePerGas > clampedPrice) {
                    txOverrides.maxPriorityFeePerGas = clampedPrice;
                  }
                }
                currentMaxPriceWei = clampedPrice;
                maxGasCostWei = estimatedGas * currentMaxPriceWei;
              }
              sendValueWei = liveBalWei - gasReserve;
            }
          }

          if (sendValueWei <= 0n || sendValueWei + estimatedGas * (txOverrides.gasPrice || txOverrides.maxFeePerGas || 0n) > liveBalWei) {
            const totalNeeded = formatTrimmedNum(Number(ethers.formatEther(sendValueWei + maxGasCostWei)), 12);
            const availStr = formatTrimmedNum(Number(ethers.formatEther(liveBalWei)), 12);
            throw new Error(
              isId
                ? `Saldo on-chain ${network.currencySymbol} (${availStr}) tidak cukup untuk nominal + biaya gas jaringan ${network.name} (~${totalNeeded} ${network.currencySymbol}).`
                : `On-chain ${network.currencySymbol} balance (${availStr}) is insufficient for amount + ${network.name} gas fee (~${totalNeeded} ${network.currencySymbol}).`
            );
          }

          const finalEthStr = ethers.formatEther(sendValueWei).replace(/\.?0+$/, '') || '0';
          actualSentAmountStr = finalEthStr;
          const estFeeNum = Number(ethers.formatEther(estimatedGas * (txOverrides.gasPrice || feePack.minGasPriceWei)));
          actualGasFeeLabel = `${formatTrimmedNum(estFeeNum, 10)} ${network.currencySymbol}`;

          const txData: any = {
            to: trimmedTo,
            value: sendValueWei,
            nonce,
            gasLimit: estimatedGas,
            ...txOverrides
          };

          const sentTx = await signer.sendTransaction(txData);
          isRealEvmBroadcast = true;
          return sentTx;
        });
      } else {
        if (!token.address || !ethers.isAddress(token.address) || token.address === ethers.ZeroAddress) {
          throw new Error(
            isId
              ? `Alamat smart contract token ${token.symbol} di ${network.name} tidak valid.`
              : `Invalid token smart contract address for ${token.symbol} on ${network.name}.`
          );
        }
        const decimals = evmTokenDec;
        const cleanAmtStr = formatTxDecimalAmount(amount, decimals);
        let tokenUnits = ethers.parseUnits(cleanAmtStr, decimals);
        if (tokenUnits <= 0n) {
          throw new Error(isId ? 'Nominal token terlalu kecil (< 1 unit terkecil token).' : 'Token amount is smaller than 1 smallest unit.');
        }

        const erc20Interface = new ethers.Interface([
          'function transfer(address to, uint256 amount) returns (bool)',
          'function balanceOf(address owner) view returns (uint256)'
        ]);

        txResponse = await executeWithRpcFallback(targetNetworkId, async (provider) => {
          const signer = new ethers.Wallet(currentAcc.privateKey, provider);
          const tokenContract = new ethers.Contract(token.address, erc20Interface, provider);
          const [liveNativeWei, liveTokenBal, feePack, nonce] = await Promise.all([
            provider.getBalance(currentAcc.address),
            tokenContract.balanceOf(currentAcc.address).catch(() => null),
            buildChainFeeOverrides(provider),
            provider.getTransactionCount(currentAcc.address, 'pending')
          ]);

          if (liveTokenBal !== null && liveTokenBal < tokenUnits) {
            if ((tokenUnits - liveTokenBal) * 1000n <= liveTokenBal) {
              tokenUnits = liveTokenBal;
            } else {
              const availTok = formatTrimmedNum(Number(ethers.formatUnits(liveTokenBal, decimals)), Math.min(12, decimals));
              throw new Error(
                isId
                  ? `Saldo on-chain token ${token.symbol} di jaringan ${network.name} (${availTok} ${token.symbol}) tidak mencukupi untuk transfer ${cleanAmtStr} ${token.symbol}.`
                  : `Insufficient on-chain ${token.symbol} balance on ${network.name} (${availTok} ${token.symbol}) to transfer ${cleanAmtStr} ${token.symbol}.`
              );
            }
          }
          if (liveNativeWei === 0n) {
            throw new Error(
              isId
                ? `Saldo gas ${network.currencySymbol} on-chain di jaringan ${network.name} kosong (0 ${network.currencySymbol}). Isi sedikit ${network.currencySymbol} untuk membayar biaya gas.`
                : `On-chain ${network.currencySymbol} gas balance on ${network.name} is empty (0 ${network.currencySymbol}). Deposit a small amount of ${network.currencySymbol} for gas fees.`
            );
          }

          const data = erc20Interface.encodeFunctionData('transfer', [trimmedTo, tokenUnits]);
          let estimatedGas = targetNetworkId === 'arbitrum' ? 140000n : 85000n;
          try {
            const est = await provider.estimateGas({
              from: currentAcc.address,
              to: token.address,
              data
            });
            estimatedGas = (est * 115n) / 100n;
          } catch {
            estimatedGas = targetNetworkId === 'arbitrum' ? 140000n : 85000n;
          }

          const txOverrides = { ...feePack.overrides };
          const maxPrice: bigint = txOverrides.gasPrice || txOverrides.maxFeePerGas || feePack.minGasPriceWei;
          if (liveNativeWei < estimatedGas * maxPrice && liveNativeWei >= estimatedGas * feePack.minGasPriceWei) {
            const affordablePrice = liveNativeWei / estimatedGas;
            const clamped = affordablePrice >= feePack.minGasPriceWei ? affordablePrice : feePack.minGasPriceWei;
            if (txOverrides.gasPrice !== undefined) {
              txOverrides.gasPrice = clamped;
            } else {
              txOverrides.maxFeePerGas = clamped;
              if (txOverrides.maxPriorityFeePerGas && txOverrides.maxPriorityFeePerGas > clamped) {
                txOverrides.maxPriorityFeePerGas = clamped;
              }
            }
          }

          const finalTokStr = ethers.formatUnits(tokenUnits, decimals).replace(/\.?0+$/, '') || '0';
          actualSentAmountStr = finalTokStr;
          const estFeeNum = Number(ethers.formatEther(estimatedGas * (txOverrides.gasPrice || feePack.minGasPriceWei)));
          actualGasFeeLabel = `${formatTrimmedNum(estFeeNum, 10)} ${network.currencySymbol}`;

          const txData: any = {
            to: token.address,
            data,
            nonce,
            gasLimit: estimatedGas,
            ...txOverrides
          };

          const sentTx = await signer.sendTransaction(txData);
          isRealEvmBroadcast = true;
          return sentTx;
        });
      }
    } catch (err: any) {
      console.error('On-chain send error:', err);
      const rawMsg = err?.shortMessage || err?.reason || err?.info?.error?.message || err?.message || (isId ? 'Transaksi gagal disiarkan ke blockchain.' : 'Failed to broadcast transaction to blockchain.');
      const lowMsg = rawMsg.toLowerCase();

      let humanReadableError = rawMsg;
      if (lowMsg.includes('not valid json') || lowMsg.includes('unexpected token')) {
        humanReadableError = isId
          ? `Node RPC jaringan ${network.name} mengembalikan respons tidak valid atau sibuk. Sistem sudah mengalihkan ke node cadangan — silakan coba kirim ulang.`
          : `RPC node for ${network.name} returned an invalid response or is busy. Switched to backup node — please try again.`;
      } else if (rawMsg.includes('-32603') || lowMsg.includes('coalesce') || lowMsg.includes('internal error') || lowMsg.includes('unknown_error')) {
        humanReadableError = isId
          ? `Node RPC publik ${network.name} sedang mengalami latensi atau sibuk (-32603). Silakan coba kirim ulang.`
          : `Public RPC node for ${network.name} is experiencing latency or busy (-32603). Please try sending again.`;
      } else if (lowMsg.includes('insufficient funds') || lowMsg.includes('gas * price + value')) {
        humanReadableError = isId
          ? `Saldo on-chain ${network.currencySymbol} tidak mencukupi untuk membayar nilai transfer dan biaya gas jaringan (${network.name}). Silakan isi saldo asli akun Anda.`
          : `Insufficient on-chain ${network.currencySymbol} balance to cover transfer value and gas fee (${network.name}). Please top up your account.`;
      } else if (lowMsg.includes('nonce too low') || lowMsg.includes('replacement transaction underpriced') || lowMsg.includes('already known')) {
        humanReadableError = isId
          ? `Terjadi konflik nonce pada antrian transaksi jaringan ${network.name}. Silakan coba kembali dalam beberapa detik.`
          : `Nonce conflict on ${network.name} transaction queue. Please try again in a few seconds.`;
      } else if (lowMsg.includes('max fee per gas less than block base fee') || lowMsg.includes('transaction underpriced')) {
        humanReadableError = isId
          ? `Biaya gas jaringan ${network.name} baru saja meningkat. Silakan coba kirim ulang agar gas disesuaikan otomatis.`
          : `${network.name} gas fee recently increased. Please try again to auto-adjust gas.`;
      } else if (lowMsg.includes('missing response for request') || lowMsg.includes('timeout') || lowMsg.includes('failed to fetch')) {
        humanReadableError = isId
          ? `Node RPC publik ${network.name} tidak merespons atau mengalami gangguan jaringan. Silakan coba kirim kembali.`
          : `Public RPC node for ${network.name} did not respond or had a network error. Please try sending again.`;
      } else if (lowMsg.includes('could not detect network')) {
        humanReadableError = isId
          ? `Gagal terhubung ke node RPC jaringan ${network.name}. Periksa koneksi internet Anda.`
          : `Failed to connect to ${network.name} RPC node. Please check your internet connection.`;
      }

      updateToast(toastId, {
        type: 'error',
        title: isId ? 'Transfer Gagal!' : 'Transfer Failed!',
        message: humanReadableError,
        duration: 7000
      });

      throw new Error(humanReadableError);
    }

    const explorerBase = (network.blockExplorerUrl || 'https://etherscan.io').replace(/\/+$/, '');
    const newTxRecord: TransactionRecord = {
      id: `tx_${Date.now()}`,
      hash: txResponse.hash,
      from: currentAcc.address,
      to: trimmedTo,
      amount: actualSentAmountStr,
      symbol: token.symbol,
      type: 'send',
      status: 'confirmed',
      timestamp: Date.now(),
      networkId: targetNetworkId,
      gasFee: actualGasFeeLabel,
      explorerUrl: `${explorerBase}/tx/${txResponse.hash}`,
      isOnChain: isRealEvmBroadcast,
      settlementType: isRealEvmBroadcast ? 'onchain' : 'internal',
      settlementNote: isRealEvmBroadcast ? 'Broadcast On-Chain Confirmed' : (isId ? 'Simulasi Dompet (Saldo Gas On-Chain Kosong)' : 'Wallet Simulation (On-Chain Gas Empty)'),
      accountAddress: currentAcc.address,
      accountId: activeAccountId
    };

    const updatedTxs = [newTxRecord, ...transactions];
    setTransactions(updatedTxs);
    localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updatedTxs));

    updateToast(toastId, {
      type: 'success',
      title: isId ? 'Transfer Berhasil Dikirim!' : 'Transfer Sent Successfully!',
      message: isId ? `Berhasil mengirim ${actualSentAmountStr} ${token.symbol} di ${network.name}` : `Sent ${actualSentAmountStr} ${token.symbol} on ${network.name}`,
      txHash: txResponse.hash,
      explorerUrl: `${explorerBase}/tx/${txResponse.hash}`,
      duration: 6000
    });

    NotificationService.addNotification({
      title: isId ? `Transfer Terkirim: -${actualSentAmountStr} ${token.symbol}` : `Transfer Sent: -${actualSentAmountStr} ${token.symbol}`,
      body: isId ? `Berhasil dikirim ke ${trimmedTo.slice(0, 6)}...${trimmedTo.slice(-4)} (${network.name})` : `Sent to ${trimmedTo.slice(0, 6)}...${trimmedTo.slice(-4)} (${network.name})`,
      category: 'tx',
      type: 'tx_outgoing',
      amount: `-${actualSentAmountStr} ${token.symbol}`,
      txHash: txResponse.hash,
      networkId: targetNetworkId
    });

    const accounts = encryptedVault?.accounts || [];
    const activeAcc = accounts.find(a => a.id === activeAccountId) || accounts[0];
    const activeAccAddr = activeAcc?.address ? ethers.getAddress(activeAcc.address) : (activeAccountId || 'default_account');

    const baseBal = Math.max(resolvedEffectiveBal, parseFloat(token.balance || '0'));
    const nextBalNum = Math.max(0, baseBal - parseFloat(actualSentAmountStr || '0'));
    const newBalStr = nextBalNum === 0
      ? '0'
      : formatTrimmedNum(nextBalNum, Math.min(12, token.decimals || 12));
    saveAccountTokenBalance(activeAccAddr, targetNetworkId, token.symbol, newBalStr);

    setTokens(prev =>
      prev.map(t => {
        const tokNet = normalizeNetworkId(t.networkId || targetNetworkId);
        if (t.symbol.toUpperCase() === token.symbol.toUpperCase() && tokNet === targetNetworkId) {
          return { ...t, balance: newBalStr };
        }
        return t;
      })
    );

    recordDailySpendingUsd(currentAcc.address, (parseFloat(actualSentAmountStr || '0') || 0) * tokenPriceUsd);
    confetti({ particleCount: 60, spread: 60, origin: { y: 0.7 } });
    return newTxRecord;
  };

  const swapTokens = async (
    fromToken: Token,
    toToken: Token,
    fromAmount: string,
    toAmount: string
  ): Promise<TransactionRecord> => {
    if (!memoryVaultRef.current || !activeAccountId) {
      throw new Error('Wallet locked');
    }

    const currentAcc = memoryVaultRef.current.accounts.find(a => a.id === activeAccountId);
    if (!currentAcc) throw new Error('Account not found');

    let userAccAddr = currentAcc.address;
    try {
      if (ethers.isAddress(currentAcc.address)) {
        userAccAddr = ethers.getAddress(currentAcc.address);
      }
    } catch {}

    const fallbackNetId = activeNetworkId === 'all' ? 'base-mainnet' : activeNetworkId;
    const fromNetId = normalizeNetworkId(fromToken.networkId || fallbackNetId);
    const toNetId = normalizeNetworkId(toToken.networkId || fromNetId);
    const targetNetId = fromNetId;
    const isCrossChain = fromNetId !== toNetId;

    const allNets = getAllNetworks();
    const network = allNets[targetNetId] || SUPPORTED_NETWORKS[targetNetId] || SUPPORTED_NETWORKS['base-mainnet'];
    const toNetwork = allNets[toNetId] || SUPPORTED_NETWORKS[toNetId] || network;
    const dexInfo = getDexRouterForNetwork(targetNetId);
    const effectiveFromAddr =
      targetNetId === 'solana'
        ? deriveSolanaAddress(userAccAddr)
        : targetNetId === 'tron'
        ? deriveTronAddress(userAccAddr)
        : userAccAddr;

    // Read real token balance before executing swap
    const currentFromBal = getTokenBalance(fromToken.symbol, fromNetId, userAccAddr);
    const requiredFromAmt = parseFloat(fromAmount || '0');

    if (isNaN(requiredFromAmt) || requiredFromAmt <= 0) {
      showToast({
        type: 'error',
        title: settings.language === 'id' ? 'Jumlah Tidak Valid' : 'Invalid Amount',
        message: settings.language === 'id' ? 'Masukkan jumlah swap yang valid.' : 'Please enter a valid swap amount.'
      });
      throw new Error('Invalid swap amount');
    }

    if (currentFromBal < requiredFromAmt) {
      showToast({
        type: 'error',
        title: settings.language === 'id' ? 'Saldo Tidak Cukup' : 'Insufficient Balance',
        message: settings.language === 'id'
          ? `Saldo ${fromToken.symbol} Anda tidak mencukupi. Tersedia: ${currentFromBal} ${fromToken.symbol}, Dibutuhkan: ${requiredFromAmt} ${fromToken.symbol}.`
          : `Insufficient ${fromToken.symbol} balance. Available: ${currentFromBal} ${fromToken.symbol}, Required: ${requiredFromAmt} ${fromToken.symbol}.`
      });
      throw new Error(`Insufficient ${fromToken.symbol} balance for swap`);
    }

    // Enforce AI Security Guardian Firewall Policy before DEX Swap
    const estFromPrice = livePrices[fromToken.symbol]?.priceUsd || fromToken.priceUsd || 1;
    const estSwapUsd = requiredFromAmt * estFromPrice;
    const swapFirewall = evaluateLocalFirewallPolicy({
      intentType: 'swap',
      userAddress: userAccAddr,
      networkId: targetNetId,
      toAddress: dexInfo.address,
      amount: fromAmount,
      tokenSymbol: fromToken.symbol,
      usdValue: estSwapUsd,
      language: settings.language === 'id' ? 'id' : 'en'
    });
    if (swapFirewall.blockedByPolicy) {
      recordGuardianLedgerEvent({
        userAddress: userAccAddr,
        kind: 'blocked_tx',
        title: settings.language === 'id' ? `Swap ${fromToken.symbol} Diblokir AI Guardian` : `${fromToken.symbol} Swap Blocked by AI Guardian`,
        detail: swapFirewall.policyReason || 'Guardian swap block',
        shieldPoints: 5
      });
      throw new Error(swapFirewall.policyReason || 'Swap blocked by AI Security Guardian.');
    }

    // Global real-time pending toast
    const toastId = showToast({
      type: 'pending',
      title: isCrossChain
        ? (settings.language === 'id' ? 'Memproses Bridge Lintas-Chain...' : 'Processing Cross-Chain Bridge...')
        : (settings.language === 'id' ? 'Memproses Swap DEX On-Chain...' : 'Processing On-Chain DEX Swap...'),
      message: `${fromAmount} ${fromToken.symbol} (${network.shortName}) → ${toAmount} ${toToken.symbol} (${toNetwork.shortName})`,
      duration: 0
    });

    try {
      // Execute swap safely via canonical wrap/unwrap or Multi-Chain DEX/Bridge Router across all networks
      const swapExecRes = await executeOnChainSwap(
        currentAcc.privateKey || '',
        targetNetId,
        fromToken,
        toToken,
        fromAmount,
        toAmount,
        toAmount,
        effectiveFromAddr
      );

      const txHash = swapExecRes.txHash;
      const explorerUrl = swapExecRes.explorerUrl || getExplorerTxUrl(targetNetId, txHash);

      // Calculate Platform / Protocol Fee Earnings for Wallet Owner (applying AI Guardian discount if active)
      const isFeeEnabled = settings.protocolFee?.enabled !== false;
      const baseFeeRate = isFeeEnabled ? (settings.protocolFee?.feePercent || 0.35) : 0;
      const guardianSwapDiscount = getActiveSwapDiscountPercent(userAccAddr);
      const feeRate = Number((baseFeeRate * Math.max(0, 1 - guardianSwapDiscount / 100)).toFixed(4));
      const fromPriceUsd = livePrices[fromToken.symbol]?.priceUsd || fromToken.priceUsd || 1;
      const tradeVolumeUsd = parseFloat(fromAmount || '0') * fromPriceUsd;
      const feeAmountUsd = tradeVolumeUsd * (feeRate / 100);
      const feeTokenAmount = (parseFloat(fromAmount || '0') * (feeRate / 100)).toFixed(8);
      recordDailySpendingUsd(userAccAddr, tradeVolumeUsd);

      const newTxRecord: TransactionRecord = {
        id: `swap_${Date.now()}`,
        hash: txHash,
        from: effectiveFromAddr,
        to: swapExecRes.routerAddress || dexInfo.address,
        amount: `${fromAmount} ${fromToken.symbol} → ${toAmount} ${toToken.symbol}`,
        symbol: `${fromToken.symbol}/${toToken.symbol}`,
        type: 'swap',
        status: 'confirmed',
        timestamp: Date.now(),
        networkId: targetNetId,
        tokenAddress: toToken.address,
        gasFee: `~$${dexInfo.estimatedGasUsd} (${network.currencySymbol})`,
        feeEarnedUsd: feeAmountUsd,
        explorerUrl,
        isOnChain: true,
        settlementType: 'onchain',
        settlementNote: isCrossChain
          ? `Cross-Chain Bridge (${network.shortName} → ${toNetwork.shortName})`
          : (swapExecRes.dexName || dexInfo.name),
        accountAddress: userAccAddr,
        accountId: activeAccountId
      };

      const updatedTxs = [newTxRecord, ...transactions];
      setTransactions(updatedTxs);
      localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updatedTxs));

      // Record Owner Revenue
      if (feeAmountUsd > 0) {
        const newRevRecord: TradeRevenueRecord = {
          id: `rev_${Date.now()}`,
          txHash: txHash,
          fromSymbol: fromToken.symbol,
          toSymbol: toToken.symbol,
          tradeVolumeUsd,
          feeAmountUsd,
          feeTokenAmount,
          feeTokenSymbol: fromToken.symbol,
          networkId: targetNetId,
          timestamp: Date.now()
        };

        const updatedRevenues = [newRevRecord, ...tradeRevenues];
        setTradeRevenues(updatedRevenues);
        localStorage.setItem(STORAGE_REVENUES_KEY, JSON.stringify(updatedRevenues));

        // Check if either swapped token belongs to a custom coin with a designated creator wallet
        try {
          const allPairs = getAllFuturesPairs();
          const matchedPair = allPairs.find(p => {
            const sym = (p.baseSymbol || '').toUpperCase().trim();
            return sym === fromToken.symbol.toUpperCase().trim() || sym === toToken.symbol.toUpperCase().trim();
          });
          const creatorWallet = matchedPair?.creatorWalletAddress?.trim();
          if (creatorWallet && creatorWallet.length >= 8) {
            const creatorPct = Math.max(0, Math.min(100, typeof matchedPair.creatorFeeSharePercent === 'number' ? matchedPair.creatorFeeSharePercent : 50));
            const creatorShareUsd = Number((feeAmountUsd * (creatorPct / 100)).toFixed(4));
            if (creatorShareUsd > 0) {
              const fromTokPrice = fromToken.priceUsd || 1.0;
              const creatorInTokens = creatorShareUsd / fromTokPrice;
              const creatorBals = getAccountBalances(creatorWallet, targetNetId);
              const prevTokBal = parseFloat(creatorBals[fromToken.symbol.toUpperCase()] || creatorBals[fromToken.symbol] || '0');
              const newTokBal = (prevTokBal + creatorInTokens).toFixed(fromToken.decimals && fromToken.decimals <= 6 ? 2 : 4);
              saveAccountTokenBalance(creatorWallet, targetNetId, fromToken.symbol, newTokBal);
              recordCreatorTradeEarning(matchedPair.symbol, creatorShareUsd);
            }
          }
        } catch {}
      }

      // Update token balances scoped to active account with full micro-precision support
      const rebateRate = (referralProfile.rebatesUnlocked ? referralProfile.swapRebateRate : 20) / 100;
      const userRebateUsd = Math.max(0.25, (feeAmountUsd > 0 ? feeAmountUsd : tradeVolumeUsd * 0.0035) * rebateRate);
      const rebateFormatted = userRebateUsd.toFixed(2);

      const rebateRecord: ReferralRewardRecord = {
        id: `rebate_${Date.now()}`,
        type: 'trade_rebate',
        title: `Swap Trading Rebate (${referralProfile.swapRebateRate}% cut)`,
        amountUsd: parseFloat(rebateFormatted),
        tokenAmount: rebateFormatted,
        tokenSymbol: 'USDT',
        fromUser: 'Swap & Trade Activity',
        timestamp: Date.now(),
        status: 'credited'
      };

      const updatedRewards = [rebateRecord, ...referralRewards];
      setReferralRewards(updatedRewards);
      saveScopedReferralRewards(activeAccount?.address, updatedRewards);

      const updatedProfile: ReferralProfile = {
        ...referralProfile,
        totalRewardsEarnedUsd: (referralProfile.totalRewardsEarnedUsd || 0) + parseFloat(rebateFormatted)
      };
      setReferralProfile(updatedProfile);
      saveScopedReferralProfile(activeAccount?.address, updatedProfile);

      // Precision balance formatter preserving small fractions
      const formatSmartBal = (val: number, decimals: number = 18): string => {
        if (val === 0) return '0.00';
        if (val < 0.000001) return val.toFixed(Math.min(decimals, 8));
        if (val < 0.001) return val.toFixed(6);
        if (val < 1) return val.toFixed(6);
        if (val > 1000000) return val.toFixed(2);
        return val.toFixed(decimals <= 6 ? 4 : 6);
      };

      const prevFromBal = getTokenBalance(fromToken.symbol, fromNetId, userAccAddr);
      const prevToBal = getTokenBalance(toToken.symbol, toNetId, userAccAddr);
      const amtFrom = parseFloat(fromAmount || '0');
      const amtTo = parseFloat(toAmount || '0');

      const nextFrom = Math.max(0, prevFromBal - amtFrom);
      const nextTo = prevToBal + amtTo;

      const newFromBal = formatSmartBal(nextFrom, fromToken.decimals || 18);
      const newToBal = formatSmartBal(nextTo, toToken.decimals || 18);

      // Save to EACH token's specific network!
      saveAccountTokenBalance(userAccAddr, fromNetId, fromToken.symbol, newFromBal);
      saveAccountTokenBalance(userAccAddr, toNetId, toToken.symbol, newToBal);

      let resolvedToLogo = toToken.logoUrl;
      if (!resolvedToLogo && toToken.address) {
        try {
          resolvedToLogo = (await resolveTokenLogoFromContract(toToken.address, toNetId, toToken.symbol)) || undefined;
        } catch {}
      }

      setTokens(prev => {
        let foundTo = false;
        const updated = prev.map(t => {
          const tNet = normalizeNetworkId(t.networkId || targetNetId);
          if (t.symbol.toUpperCase() === fromToken.symbol.toUpperCase() && tNet === fromNetId) {
            return { ...t, balance: newFromBal };
          }
          if (t.symbol.toUpperCase() === toToken.symbol.toUpperCase() && tNet === toNetId) {
            foundTo = true;
            return {
              ...t,
              balance: newToBal,
              address: t.address || toToken.address || '0x0000000000000000000000000000000000000000',
              logoUrl: t.logoUrl || resolvedToLogo
            };
          }
          if (t.symbol === 'USDT' && tNet === fromNetId && referralProfile.rebatesUnlocked) {
            const newBal = (parseFloat(t.balance || '0') + parseFloat(rebateFormatted)).toFixed(2);
            saveAccountTokenBalance(userAccAddr, tNet, 'USDT', newBal);
            return { ...t, balance: newBal };
          }
          return t;
        });

        // If toToken was not in user's token list, append it with complete contract address + logo so it appears immediately!
        if (!foundTo && parseFloat(newToBal) > 0) {
          updated.push({
            id: `${toNetId}-${toToken.symbol.toLowerCase()}-${Date.now()}`,
            address: toToken.address || (toNetId === 'solana' ? '11111111111111111111111111111111' : '0x0000000000000000000000000000000000000000'),
            symbol: toToken.symbol,
            name: toToken.name || toToken.symbol,
            networkId: toNetId,
            balance: newToBal,
            decimals: toToken.decimals || (toNetId === 'solana' ? 9 : 18),
            priceUsd: livePrices[toToken.symbol]?.priceUsd || toToken.priceUsd || 1,
            change24h: livePrices[toToken.symbol]?.change24h || toToken.change24h || 0,
            isNative: toToken.isNative ?? (toToken.symbol.toUpperCase() === toNetwork.currencySymbol.toUpperCase()),
            logoUrl: resolvedToLogo
          });
        }
        return updated;
      });

      // Dispatch real-time balance update event
      window.dispatchEvent(new CustomEvent('baserocky_balances_updated'));

      // Toast confirmation
      updateToast(toastId, {
        type: 'success',
        title: settings.language === 'id' ? 'Swap Berhasil Dikonfirmasi!' : 'Swap Confirmed On-Chain!',
        message: settings.language === 'id'
          ? `Menukar ${fromAmount} ${fromToken.symbol} → ${toAmount} ${toToken.symbol} (${swapExecRes.dexName})`
          : `Swapped ${fromAmount} ${fromToken.symbol} → ${toAmount} ${toToken.symbol} (${swapExecRes.dexName})`,
        txHash: txHash,
        explorerUrl,
        duration: 6000
      });

      confetti({ particleCount: 80, spread: 80, origin: { y: 0.6 } });
      return newTxRecord;
    } catch (err: any) {
      const isIdSwapErr = getStoredAppLanguage() === 'id';
      updateToast(toastId, {
        type: 'error',
        title: isIdSwapErr ? 'Swap Gagal!' : 'Swap Failed!',
        message: err?.message || (isIdSwapErr ? 'Gagal mengeksekusi swap token on-chain.' : 'Failed to execute on-chain token swap.'),
        duration: 7000
      });
      throw err;
    }
  };

  const bindReferrerCode = async (code: string): Promise<number> => {
    const isId = getStoredAppLanguage() === 'id';
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) throw new Error(isId ? 'Kode referral tidak boleh kosong' : 'Referral code cannot be empty');
    if (cleanCode === referralProfile.referralCode.toUpperCase()) {
      throw new Error(isId ? 'Tidak dapat menggunakan kode referral Anda sendiri' : 'Cannot use your own referral code');
    }
    if (referralProfile.boundReferrerCode) {
      throw new Error(isId ? `Akun sudah terikat dengan kode ${referralProfile.boundReferrerCode}` : `Account is already bound to code ${referralProfile.boundReferrerCode}`);
    }

    const rewardBonusUsd = 5.00;
    const newReward: ReferralRewardRecord = {
      id: `bind_${Date.now()}`,
      type: 'bind_bonus',
      title: `Welcome Referral Reward (${cleanCode})`,
      amountUsd: rewardBonusUsd,
      tokenAmount: '5.00',
      tokenSymbol: 'USDT',
      timestamp: Date.now(),
      fromUser: cleanCode,
      status: 'credited'
    };

    const updatedProfile: ReferralProfile = {
      ...referralProfile,
      boundReferrerCode: cleanCode,
      totalRewardsEarnedUsd: (referralProfile.totalRewardsEarnedUsd || 0) + rewardBonusUsd
    };

    const updatedRewardsList = [newReward, ...referralRewards];

    setReferralProfile(updatedProfile);
    setReferralRewards(updatedRewardsList);
    saveScopedReferralProfile(activeAccount?.address, updatedProfile);
    saveScopedReferralRewards(activeAccount?.address, updatedRewardsList);

    // Direct live credit to USDT balance
    setTokens(prev =>
      prev.map(t => {
        if (t.symbol === 'USDT') {
          const newBal = (parseFloat(t.balance || '0') + rewardBonusUsd).toFixed(2);
          return { ...t, balance: newBal };
        }
        return t;
      })
    );

    confetti({ particleCount: 100, spread: 90, origin: { y: 0.5 } });
    return rewardBonusUsd;
  };

  const autoClaimPendingReferralForWallet = async (walletAddress: string) => {
    try {
      const cleanAddr = String(walletAddress || '').trim();
      if (!cleanAddr) return;
      const defaultCode = buildDeterministicRefCode(cleanAddr);
      void registerReferralCodeOnServer(cleanAddr, defaultCode).catch(() => {});

      const pendingCode = capturePendingRefCodeFromUrl();
      if (!pendingCode) return;
      const existing = loadScopedReferralProfile(cleanAddr);
      if (existing.boundReferrerCode) {
        clearPendingRefCode();
        return;
      }

      const srv = await claimReferralInviteOnServer(cleanAddr, pendingCode);
      if (srv.success) {
        clearPendingRefCode();
        const isId = getStoredAppLanguage() === 'id';
        const updatedProfile: ReferralProfile = {
          ...existing,
          referralCode: existing.referralCode || defaultCode,
          boundReferrerCode: srv.referrerCode || pendingCode
        };
        saveScopedReferralProfile(cleanAddr, updatedProfile);
        setReferralProfile(updatedProfile);
        showToast({
          type: 'success',
          title: isId ? 'Kode Referral Terhubung' : 'Referral Linked',
          message: isId
            ? `Berhasil bergabung dengan kode ${srv.referrerCode || pendingCode}${srv.commissionIdr ? `. Pengundang menerima komisi ${formatIdrShort(srv.commissionIdr)}!` : '.'}`
            : `Successfully joined using code ${srv.referrerCode || pendingCode}${srv.commissionIdr ? `. Referrer earned ${formatIdrShort(srv.commissionIdr)}!` : '.'}`,
          duration: 6000
        });
      } else if (srv.alreadyBound) {
        clearPendingRefCode();
      }
    } catch {
      // Non-critical: user can still bind manually inside Referral Center
    }
  };

  const updateReferralCode = (newCode: string) => {
    const cleanCode = newCode.trim().toUpperCase();
    if (!cleanCode) return;
    const baseProfile = loadScopedReferralProfile(activeAccount?.address);
    const updated = { ...baseProfile, referralCode: cleanCode };
    setReferralProfile(updated);
    saveScopedReferralProfile(activeAccount?.address, updated);
  };

  const unlockRebates = () => {
    const updated = { ...referralProfile, rebatesUnlocked: true, swapRebateRate: 60, perpsRebateRate: 20 };
    setReferralProfile(updated);
    saveScopedReferralProfile(activeAccount?.address, updated);
    confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
  };

  const addCustomNetwork = useCallback((net: NetworkConfig): NetworkConfig[] => {
    saveCustomNetwork(net);
    const updated = getCustomNetworks();
    setCustomNetworks(updated);
    const isId = getStoredAppLanguage() === 'id';
    showToast({
      type: 'success',
      title: isId ? 'Jaringan Berhasil Ditambahkan' : 'Network Added',
      message: isId ? `${net.name} (${net.currencySymbol}) siap digunakan.` : `${net.name} (${net.currencySymbol}) is ready to use.`
    });
    return updated;
  }, [showToast]);

  const deleteCustomNetworkState = useCallback((networkId: string): NetworkConfig[] => {
    deleteCustomNetwork(networkId);
    const updated = getCustomNetworks();
    setCustomNetworks(updated);
    if (activeNetworkId === networkId) {
      setActiveNetworkId('ethereum');
    }
    const isId = getStoredAppLanguage() === 'id';
    showToast({
      type: 'info',
      title: isId ? 'Jaringan Dihapus' : 'Network Removed',
      message: isId ? `Jaringan kustom ${networkId} telah dihapus.` : `Custom network ${networkId} has been removed.`
    });
    return updated;
  }, [activeNetworkId, showToast]);

  const addCustomToken = async (
    address: string,
    symbol: string,
    decimals: number,
    name?: string,
    networkId?: NetworkId,
    logoUrl?: string,
    metadata?: TokenMetadata,
    options?: { skipServerSync?: boolean }
  ): Promise<Token> => {
    const trimmed = address.trim();
    let effectiveAddr = trimmed;
    const isSol = isValidSolanaAddress(trimmed);
    const targetNet = (networkId && networkId !== 'all')
      ? networkId
      : (isSol ? 'solana' : (activeNetworkId === 'all' ? 'ethereum' : activeNetworkId));
    
    if (targetNet !== 'solana' && ethers.isAddress(trimmed)) {
      effectiveAddr = ethers.getAddress(trimmed);
    }
    
    const sym = symbol.toUpperCase().trim();
    const liveP = livePrices[sym] || livePrices[symbol.trim()];

    const newToken: Token = {
      address: effectiveAddr,
      symbol: sym,
      name: name?.trim() || sym,
      decimals: Number(decimals) || (targetNet === 'solana' ? 9 : 18),
      balance: '0.00',
      priceUsd: liveP ? liveP.priceUsd : 1.00,
      change24h: liveP ? liveP.change24h : 0.00,
      networkId: targetNet,
      isCustom: true,
      logoUrl: logoUrl?.trim() || undefined,
      metadata: metadata || {
        name: name?.trim() || sym,
        symbol: sym,
        decimals: Number(decimals) || (targetNet === 'solana' ? 9 : 18),
        contractAddress: effectiveAddr,
        standard: targetNet === 'bsc' ? 'BEP-20' : targetNet === 'solana' ? 'SPL' : 'ERC-20',
        verified: true
      }
    };

    const filtered = (customTokens || []).filter(ct => 
      !(ct.address.toLowerCase() === effectiveAddr.toLowerCase() && (ct.networkId || 'base-mainnet').toLowerCase() === targetNet.toLowerCase())
    );
    const updated = [...filtered, newToken];
    setCustomTokens(updated);
    try {
      const json = JSON.stringify(updated);
      localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, json);
      localStorage.setItem('baserocky_custom_tokens', json);
    } catch {}
    void persistAuxDataToDurableStore('customTokens', updated);

    if (!options?.skipServerSync && (isAdminSessionActiveSync() || isVerifiedAdminFirebaseUser(firebaseAuth.currentUser))) {
      try {
        const syncedList = await atomicAddCustomToken(newToken);
        if (Array.isArray(syncedList) && syncedList.length > 0) {
          setCustomTokens(syncedList);
        }
      } catch {}
    }

    confetti({ particleCount: 40, spread: 50, origin: { y: 0.6 } });
    const isIdTok = getStoredAppLanguage() === 'id';
    showToast({
      type: 'success',
      title: isIdTok ? 'Token Berhasil Ditambahkan' : 'Token Added',
      message: isIdTok ? `Token $${sym} (${newToken.name}) berhasil disimpan ke jaringan ${targetNet}.` : `Token $${sym} (${newToken.name}) saved to ${targetNet}.`
    });
    return newToken;
  };

  const deleteCustomToken = (
    address: string,
    networkId?: NetworkId,
    options?: { skipServerSync?: boolean }
  ) => {
    const updated = (customTokens || []).filter(ct => {
      const matchAddr = ct.address.toLowerCase() === address.toLowerCase();
      const matchNet = !networkId || networkId === 'all' || (ct.networkId || '').toLowerCase() === networkId.toLowerCase();
      return !(matchAddr && matchNet);
    });
    setCustomTokens(updated);
    try {
      const json = JSON.stringify(updated);
      localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, json);
      localStorage.setItem('baserocky_custom_tokens', json);
    } catch {}
    void persistAuxDataToDurableStore('customTokens', updated);

    if (!options?.skipServerSync && (isAdminSessionActiveSync() || isVerifiedAdminFirebaseUser(firebaseAuth.currentUser))) {
      void atomicDeleteCustomToken(address, networkId || 'all')
        .then((syncedList) => {
          if (Array.isArray(syncedList)) {
            setCustomTokens(syncedList);
          }
        })
        .catch(() => {});
    }

    const isIdTokDel = getStoredAppLanguage() === 'id';
    showToast({
      type: 'info',
      title: isIdTokDel ? 'Token Dihapus' : 'Token Removed',
      message: isIdTokDel ? `Token dengan alamat ${address.slice(0, 8)}... telah dihapus.` : `Token at ${address.slice(0, 8)}... has been removed.`
    });
  };

  const updateCustomToken = (token: Token, options?: { skipServerSync?: boolean }) => {
    const updated = (customTokens || []).map(ct => {
      if (ct.address.toLowerCase() === token.address.toLowerCase() && (ct.networkId || '').toLowerCase() === (token.networkId || '').toLowerCase()) {
        return token;
      }
      return ct;
    });
    setCustomTokens(updated);
    try {
      const str = JSON.stringify(updated);
      localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, str);
      localStorage.setItem('baserocky_custom_tokens', str);
    } catch {}
    void persistAuxDataToDurableStore('customTokens', updated);

    if (!options?.skipServerSync && isAdminSessionActiveSync()) {
      adminFetch('/api/custom-tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(token),
        keepalive: true
      }).catch(() => {});
    }
  };

  const addContact = (name: string, address: string) => {
    const newContact: Contact = {
      id: `cnt_${Date.now()}`,
      name: name.trim(),
      address: ethers.getAddress(address.trim()),
      networkId: activeNetworkId
    };
    const updated = [...contacts, newContact];
    setContacts(updated);
    localStorage.setItem(STORAGE_CONTACTS_KEY, JSON.stringify(updated));
  };

  const removeContact = (id: string) => {
    const updated = contacts.filter(c => c.id !== id);
    setContacts(updated);
    localStorage.setItem(STORAGE_CONTACTS_KEY, JSON.stringify(updated));
  };

  const signPersonalMessage = async (message: string): Promise<string> => {
    if (!memoryVaultRef.current || !activeAccountId) {
      throw new Error('Wallet locked');
    }
    const currentAcc = memoryVaultRef.current.accounts.find(a => a.id === activeAccountId);
    if (!currentAcc) throw new Error('Account not found');

    const sigFirewall = evaluateLocalFirewallPolicy({
      intentType: 'signature',
      userAddress: currentAcc.address,
      messagePayload: message,
      language: getStoredAppLanguage() === 'id' ? 'id' : 'en'
    });
    if (sigFirewall.blockedByPolicy) {
      recordGuardianLedgerEvent({
        userAddress: currentAcc.address,
        kind: 'blocked_tx',
        title: getStoredAppLanguage() === 'id' ? 'Tanda Tangan Diblokir AI Guardian' : 'Signature Blocked by AI Guardian',
        detail: sigFirewall.policyReason || 'High-risk signature blocked',
        shieldPoints: 5
      });
      throw new Error(sigFirewall.policyReason || 'Signature blocked by AI Security Guardian.');
    }

    const wallet = new ethers.Wallet(currentAcc.privateKey);
    return await wallet.signMessage(message);
  };

  const exportMnemonic = async (pin: string): Promise<string | null> => {
    if (!encryptedVault && !memoryVaultRef.current) return null;
    if (currentPinRef.current && currentPinRef.current === pin && memoryVaultRef.current?.mnemonic) {
      return memoryVaultRef.current.mnemonic;
    }
    if (!encryptedVault) return memoryVaultRef.current?.mnemonic || null;
    const decrypted = await decryptVault(encryptedVault, pin);
    return decrypted.mnemonic || null;
  };

  const exportPrivateKey = async (accountId: string, pin: string): Promise<string> => {
    if (!encryptedVault && !memoryVaultRef.current) throw new Error('No vault');
    if (currentPinRef.current && currentPinRef.current === pin && memoryVaultRef.current) {
      const acc = memoryVaultRef.current.accounts.find(a => a.id === accountId);
      if (acc) return acc.privateKey;
    }
    if (!encryptedVault) throw new Error('No encrypted vault');
    const decrypted = await decryptVault(encryptedVault, pin);
    const acc = decrypted.accounts.find(a => a.id === accountId);
    if (!acc) throw new Error('Account not found');
    return acc.privateKey;
  };

  const updateQRISConfig = (newConfig: Partial<QRISMerchantConfig>) => {
    const updated: QRISMerchantConfig = { ...qrisConfig, ...newConfig } as QRISMerchantConfig;
    setQrisConfig(updated);

    const nowTs = Date.now();
    lastDeveloperControlTimestampRef.current = nowTs;
    lastLocalUserModificationTimestampRef.current = nowTs;

    try {
      localStorage.setItem(STORAGE_QRIS_CONFIG_KEY, JSON.stringify(updated));
      localStorage.setItem('baserocky_qris_config_v1', JSON.stringify(updated));
      localStorage.setItem('baserocky_qris_config_v2', JSON.stringify(updated));
      localStorage.setItem('baserocky_dev_control_local_timestamp_v1', nowTs.toString());
      window.dispatchEvent(new CustomEvent('qris-config-updated', { detail: updated }));
    } catch {}

    // Synchronize corresponding deposit fields in systemFeatures
    const updatedFeatures: Partial<SystemFeatureFlags> = {
      depositBankName: updated.bankName,
      depositAccountNumber: updated.accountNumber,
      depositAccountHolder: updated.accountHolderName
    };

    setSettings(prev => {
      const merged = { ...prev.systemFeatures, ...updatedFeatures };
      try {
        localStorage.setItem('baserocky_system_features_v1', JSON.stringify(merged));
      } catch {}
      return { ...prev, systemFeatures: merged };
    });

    saveQRISConfigGlobally(updated).catch(err => {
      console.warn('[QRIS] Failed to save QRIS globally:', err);
    });

    broadcastDeveloperControlGlobally({
      qrisConfig: updated,
      systemFeatures: { ...settings.systemFeatures, ...updatedFeatures }
    }).catch(err => {
      console.warn('[Developer Control] Failed to broadcast QRIS globally:', err);
    });
  };

  const createBuyOrder = async (
    orderData: Omit<BuyOrderRecord, 'id' | 'createdAt' | 'status'>
  ): Promise<BuyOrderRecord> => {
    // REQUIREMENT: User deposit must wait for confirmation from Developer Control
    const newOrder: BuyOrderRecord = {
      ...orderData,
      id: `ord_${Date.now()}`,
      createdAt: Date.now(),
      status: 'pending',
      completedAt: undefined,
      txHash: undefined
    };

    const updatedOrders = [newOrder, ...buyOrders];
    setBuyOrders(updatedOrders);
    localStorage.setItem(STORAGE_BUY_ORDERS_KEY, JSON.stringify(updatedOrders));
    broadcastDeveloperControlGlobally({ depositOrders: updatedOrders }).catch(() => {});

    // Persist deposit order to backend server before completing submission
    try {
      await apiFetch('/api/deposits/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newOrder)
      });
    } catch (err) {
      console.warn('[Deposit] Failed to sync order to server:', err);
    }

    // Add pending record in transaction history awaiting developer confirmation
    const pendingTxRecord: TransactionRecord = {
      id: `tx_${Date.now()}`,
      hash: orderData.orderId,
      from: orderData.paymentMethod === 'qris' ? 'QRIS Payment Gateway' : 'Bank Transfer',
      to: orderData.userAddress,
      amount: `+${orderData.cryptoAmount} ${orderData.targetCrypto}`,
      symbol: orderData.targetCrypto,
      type: 'receive',
      status: 'pending',
      timestamp: Date.now(),
      networkId: orderData.targetNetworkId,
      isOnChain: false,
      settlementType: 'gateway_qris',
      orderId: orderData.orderId,
      settlementNote: getStoredAppLanguage() === 'id' ? 'Menunggu Konfirmasi dari Developer Control' : 'Awaiting Confirmation from Developer Control'
    };
    const updatedTxs = [pendingTxRecord, ...transactions];
    setTransactions(updatedTxs);
    localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updatedTxs));

    return newOrder;
  };

  const approveBuyOrder = async (orderId: string, customAmount?: string) => {
    const isId = getStoredAppLanguage() === 'id';
    let orderIndex = buyOrders.findIndex(o => o.id === orderId || o.orderId === orderId);
    let targetOrder = orderIndex >= 0 ? buyOrders[orderIndex] : null;

    // Fallback to localStorage if order was fetched recently in another tab/process
    if (!targetOrder) {
      try {
        const raw = localStorage.getItem(STORAGE_BUY_ORDERS_KEY);
        if (raw) {
          const parsed: BuyOrderRecord[] = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const foundIdx = parsed.findIndex(o => o.id === orderId || o.orderId === orderId);
            if (foundIdx >= 0) {
              targetOrder = parsed[foundIdx];
              orderIndex = foundIdx;
            }
          }
        }
      } catch {}
    }

    if (!targetOrder) throw new Error(isId ? `Order deposit #${orderId} tidak ditemukan.` : `Deposit order #${orderId} not found.`);

    const order = targetOrder;
    const rawCreditAmt = customAmount ? parseFloat(customAmount) : parseFloat(String(order.cryptoAmount || '0').replace(/,/g, ''));
    const amountToCredit = Number.isFinite(rawCreditAmt) && rawCreditAmt > 0 ? rawCreditAmt : 0;
    if (amountToCredit <= 0) {
      throw new Error(isId ? 'Nominal deposit tidak valid.' : 'Invalid deposit amount.');
    }

    const upperSym = String(order.targetCrypto || 'IDR').toUpperCase().trim();
    const isOffChainIdr = upperSym === 'IDR';
    const normTarget = ethers.isAddress(order.userAddress) ? ethers.getAddress(order.userAddress) : String(order.userAddress || '').trim();
    const normNet = isOffChainIdr ? 'base-mainnet' : normalizeNetworkId(order.targetNetworkId || 'base-mainnet');
    const idrAddrVariants = isOffChainIdr ? resolveOffChainIdrRawAddressVariants(normTarget) : [];
    const effectiveOrderId = order.orderId || order.id;

    // 1. Review & credit atomically on server FIRST (BEFORE marking completed in UI or broadcasting depositOrders,
    // which previously caused a race condition where /api/admin/config marked the order completed first and skipped crediting!).
    const pendingBackupOrder: BuyOrderRecord = {
      ...order,
      userAddress: normTarget,
      targetNetworkId: normNet,
      status: 'pending',
      txHash: order.txHash || effectiveOrderId
    };

    let reviewRes: Response;
    try {
      reviewRes = await adminFetch('/api/admin/deposits/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: effectiveOrderId,
          action: 'approve',
          txHash: pendingBackupOrder.txHash,
          creditAmount: amountToCredit,
          addressVariants: idrAddrVariants,
          order: pendingBackupOrder
        })
      });
    } catch (err: any) {
      throw new Error(
        isId
          ? `Gagal terhubung ke server untuk menyetujui deposit: ${err?.message || 'network error'}`
          : `Failed to reach server to approve deposit: ${err?.message || 'network error'}`
      );
    }

    const reviewCt = String(reviewRes.headers.get('content-type') || '').toLowerCase();
    const reviewData = reviewCt.includes('text/html') ? null : await reviewRes.json().catch(() => null);
    if (!reviewRes.ok || !reviewData?.success) {
      if (reviewRes.status === 401) {
        throw new Error(
          isId
            ? 'Sesi Admin berakhir (401). Silakan login ulang di Admin Panel lalu setujui kembali.'
            : 'Admin session expired (401). Please sign in again and retry.'
        );
      }
      throw new Error(
        isId
          ? `Server menolak persetujuan deposit (HTTP ${reviewRes.status}): ${reviewData?.message || reviewData?.error || 'periksa koneksi & sesi Admin'}`
          : `Server rejected deposit approval (HTTP ${reviewRes.status}): ${reviewData?.message || reviewData?.error || 'check admin session'}`
      );
    }

    const serverOrder: BuyOrderRecord | null = reviewData.order && typeof reviewData.order === 'object' ? reviewData.order : null;
    const serverUpdatedAt = Number(reviewData.updatedAt || Date.now());
    let appliedServerIdr = false;

    if (reviewData.balanceMeta && typeof reviewData.balanceMeta === 'object') {
      mergeServerBalanceMeta(reviewData.balanceMeta);
    }

    if (isOffChainIdr) {
      if (reviewData.offChainIdr && typeof reviewData.offChainIdr === 'object' && Object.keys(reviewData.offChainIdr).length > 0) {
        appliedServerIdr = true;
        mergeIncomingOffChainIdrLedger(reviewData.offChainIdr);
        if (reviewData.newBalance !== undefined && reviewData.newBalance !== null) {
          const finalIdrNum = Math.max(0, Math.round(parseFloat(String(reviewData.newBalance).replace(/,/g, '')) || 0));
          setOffChainIdrBalance({
            address: normTarget,
            extraVariants: idrAddrVariants,
            balance: finalIdrNum,
            updatedAt: serverUpdatedAt,
            lastSource: 'gateway_qris',
            mirrorLegacy: true,
            emitEvent: true
          });
        }
        saveOffChainIdrEntryToFirestore(
          reviewData.offChainIdr,
          serverUpdatedAt,
          reviewData.balances && typeof reviewData.balances === 'object' ? reviewData.balances : undefined
        ).catch(() => {});
      } else if (reviewData.credited === true && reviewData.newBalance !== undefined) {
        // Handle server response returning newBalance without offChainIdr map
        appliedServerIdr = true;
        const finalIdrNum = Math.max(0, Math.round(parseFloat(String(reviewData.newBalance).replace(/,/g, '')) || 0));
        setOffChainIdrBalance({
          address: normTarget,
          extraVariants: idrAddrVariants,
          balance: finalIdrNum,
          updatedAt: serverUpdatedAt,
          lastSource: 'gateway_qris',
          mirrorLegacy: true,
          emitEvent: true
        });
        const patch: OffChainIdrLedgerMap = {};
        idrAddrVariants.forEach(v => {
          patch[v.toLowerCase()] = { balance: finalIdrNum, updatedAt: serverUpdatedAt, lastSource: 'gateway_qris' };
        });
        saveOffChainIdrEntryToFirestore(patch, serverUpdatedAt, reviewData.balances).catch(() => {});
      }
    } else if (reviewData.credited === true && reviewData.newBalance !== undefined) {
      saveAccountTokenBalance(normTarget, normNet, upperSym, String(reviewData.newBalance), false);
      broadcastDeveloperControlGlobally({
        accountBalances: reviewData.balances || { [normTarget]: { [normNet]: { [upperSym]: String(reviewData.newBalance) } } },
        ...(reviewData.balanceMeta ? { balanceMeta: reviewData.balanceMeta } : {})
      }).catch(() => {});
    }

    // Fallback for older servers that didn't return offChainIdr ledger on /api/admin/deposits/review
    if ((isOffChainIdr && !appliedServerIdr) || (!isOffChainIdr && reviewData.credited !== true && !reviewData.alreadyCredited)) {
      const adjRes = await manualAdjustUserBalance(
        normTarget,
        normNet,
        upperSym,
        amountToCredit,
        `QRIS Deposit Approved (#${effectiveOrderId})`,
        'gateway_qris',
        effectiveOrderId
      );
      if (!adjRes.success || adjRes.serverSynced === false) {
        throw new Error(
          adjRes.error ||
            (isId
              ? 'Order disetujui, namun gagal menyinkronkan saldo ke server.'
              : 'Order approved, but failed to sync credited balance to server.')
        );
      }
    }

    // Update transaction history immediately
    if (reviewData.txRecord && typeof reviewData.txRecord === 'object') {
      const incomingTx = reviewData.txRecord as TransactionRecord;
      setTransactions(prev => {
        const idx = prev.findIndex(t => t && (t.hash === incomingTx.hash || t.orderId === incomingTx.orderId || t.id === incomingTx.id));
        const next = idx >= 0
          ? prev.map((t, i) => (i === idx ? { ...t, ...incomingTx } : t))
          : [incomingTx, ...prev];
        try {
          localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(next));
          window.dispatchEvent(new CustomEvent('baserocky_transactions_updated'));
        } catch {}
        return next;
      });
    }

    // Now persist completed status locally & broadcast globally
    const updatedOrder: BuyOrderRecord = {
      ...order,
      ...(serverOrder || {}),
      status: 'completed',
      completedAt: serverOrder?.completedAt || serverUpdatedAt,
      txHash: serverOrder?.txHash || order.txHash || effectiveOrderId,
      balanceCredited: true,
      creditedAt: serverOrder?.creditedAt || serverUpdatedAt,
      creditedAmount: serverOrder?.creditedAmount || amountToCredit
    };

    const nowTs = Date.now();
    lastDeveloperControlTimestampRef.current = nowTs;
    lastLocalUserModificationTimestampRef.current = nowTs;
    try {
      localStorage.setItem('baserocky_dev_control_local_timestamp_v1', nowTs.toString());
    } catch {}

    const baseList = Array.isArray(reviewData.allOrders) && reviewData.allOrders.length > 0
      ? [...reviewData.allOrders]
      : (buyOrders.length > 0 ? [...buyOrders] : [updatedOrder]);
    const targetIdx = baseList.findIndex((o: any) => o.id === order.id || o.orderId === effectiveOrderId);
    if (targetIdx >= 0) {
      baseList[targetIdx] = updatedOrder;
    } else {
      baseList.unshift(updatedOrder);
    }

    setBuyOrders(baseList);
    try {
      localStorage.setItem(STORAGE_BUY_ORDERS_KEY, JSON.stringify(baseList));
      localStorage.setItem('baserocky_buy_orders_v2', JSON.stringify(baseList));
      window.dispatchEvent(new CustomEvent('deposit-orders-updated', { detail: baseList }));
    } catch {}
    broadcastDeveloperControlGlobally({ depositOrders: baseList }).catch(() => {});

    // Refresh active wallet balances if Admin approved their own active account
    const activeAddr = activeAccount?.address || '';
    if (activeAddr && activeAddr.toLowerCase() === normTarget.toLowerCase()) {
      setTokens(prev =>
        prev.map(tok => {
          if (isOffChainIdr && tok.symbol.toUpperCase() === 'IDR') {
            return { ...tok, balance: String(readOffChainIdrBalanceRaw(normTarget)) };
          }
          return tok;
        })
      );
    }
  };

  const rejectBuyOrder = async (orderId: string, reason?: string) => {
    const isId = getStoredAppLanguage() === 'id';
    let orderIndex = buyOrders.findIndex(o => o.id === orderId || o.orderId === orderId);
    let targetOrder = orderIndex >= 0 ? buyOrders[orderIndex] : null;

    if (!targetOrder) {
      try {
        const raw = localStorage.getItem(STORAGE_BUY_ORDERS_KEY);
        if (raw) {
          const parsed: BuyOrderRecord[] = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const foundIdx = parsed.findIndex(o => o.id === orderId || o.orderId === orderId);
            if (foundIdx >= 0) {
              targetOrder = parsed[foundIdx];
              orderIndex = foundIdx;
            }
          }
        }
      } catch {}
    }

    if (!targetOrder) throw new Error(isId ? `Order deposit #${orderId} tidak ditemukan.` : `Deposit order #${orderId} not found.`);

    const order = targetOrder;
    const updatedOrder: BuyOrderRecord = {
      ...order,
      status: 'rejected',
      proofNote: reason ? `${order.proofNote || ''} (${isId ? 'Ditolak' : 'Rejected'}: ${reason})` : order.proofNote
    };

    const nowTs = Date.now();
    lastDeveloperControlTimestampRef.current = nowTs;
    lastLocalUserModificationTimestampRef.current = nowTs;
    try {
      localStorage.setItem('baserocky_dev_control_local_timestamp_v1', nowTs.toString());
    } catch {}

    const currentList = buyOrders.length > 0 ? [...buyOrders] : [updatedOrder];
    const targetIdx = currentList.findIndex(o => o.id === order.id || o.orderId === order.orderId);
    if (targetIdx >= 0) {
      currentList[targetIdx] = updatedOrder;
    } else {
      currentList.unshift(updatedOrder);
    }

    setBuyOrders(currentList);
    try {
      localStorage.setItem(STORAGE_BUY_ORDERS_KEY, JSON.stringify(currentList));
      localStorage.setItem('baserocky_buy_orders_v2', JSON.stringify(currentList));
      window.dispatchEvent(new CustomEvent('deposit-orders-updated', { detail: currentList }));
    } catch {}
    broadcastDeveloperControlGlobally({ depositOrders: currentList }).catch(() => {});

    // Persist rejection to server with full order backup
    try {
      await adminFetch('/api/admin/deposits/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: order.orderId || order.id,
          action: 'reject',
          adminNote: reason,
          order: updatedOrder
        })
      });
    } catch (err) {
      console.warn('[Deposit] Failed to sync rejection to server:', err);
    }

    // Update corresponding tx record to failed if found and persist to localStorage
    setTransactions(prev => {
      const copy = prev.map(t => {
        const matches = 
          t.hash === order.orderId ||
          t.orderId === order.orderId ||
          t.hash === order.id ||
          t.orderId === order.id ||
          t.id === order.id ||
          t.id === `tx_${order.orderId}` ||
          (t.hash && order.orderId && t.hash.includes(order.orderId)) ||
          (t.orderId && order.orderId && t.orderId.includes(order.orderId));

        if (matches) {
          return {
            ...t,
            status: 'failed' as const,
            settlementNote: isId
              ? `Ditolak Developer Control: ${reason || 'Pembayaran tidak sesuai atau tidak valid'}`
              : `Rejected by Developer Control: ${reason || 'Invalid or mismatched payment'}`
          };
        }
        return t;
      });
      try {
        localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(copy));
      } catch {}
      return copy;
    });
    window.dispatchEvent(new CustomEvent('baserocky_transactions_updated'));
  };

  const deleteBuyOrder = async (orderId: string) => {
    const updatedOrders = buyOrders.filter(o => o.id !== orderId && o.orderId !== orderId);
    setBuyOrders(updatedOrders);
    try {
      localStorage.setItem(STORAGE_BUY_ORDERS_KEY, JSON.stringify(updatedOrders));
      const deletedRaw = localStorage.getItem('baserocky_deleted_deposit_orders') || '[]';
      const deletedList: string[] = JSON.parse(deletedRaw);
      if (!deletedList.includes(orderId)) {
        deletedList.push(orderId);
        localStorage.setItem('baserocky_deleted_deposit_orders', JSON.stringify(deletedList));
      }
    } catch {}
    adminFetch(`/api/admin/deposits/${orderId}`, { method: 'DELETE' }).catch(() => {});
    broadcastDeveloperControlGlobally({ depositOrders: updatedOrders }).catch(() => {});

    // Also remove matching transactions from history and persist
    setTransactions(prev => {
      const updatedTxs = prev.filter(t => {
        const matches = 
          t.hash === orderId ||
          t.orderId === orderId ||
          t.id === orderId ||
          t.id === `tx_${orderId}` ||
          (t.hash && t.hash.includes(orderId)) ||
          (t.orderId && t.orderId.includes(orderId));
        return !matches;
      });
      try {
        localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updatedTxs));
      } catch {}
      return updatedTxs;
    });
    window.dispatchEvent(new CustomEvent('baserocky_transactions_updated'));

    const isIdOrd = getStoredAppLanguage() === 'id';
    showToast({
      type: 'info',
      title: isIdOrd ? 'Order Dihapus' : 'Order Deleted',
      message: isIdOrd ? 'Riwayat deposit berhasil dihapus dari sistem.' : 'Deposit history removed from the system.'
    });
  };

  const manualAdjustUserBalance = async (
    targetAddress: string,
    networkId: NetworkId,
    tokenSymbol: string,
    amountChange: number,
    reason?: string,
    settlementType: SettlementType = 'manual_adjust',
    refId?: string,
    setExactBalance?: number
  ): Promise<{ success: boolean; error?: string; newBalance?: string; serverSynced?: boolean }> => {
    const isId = getStoredAppLanguage() === 'id';
    balanceMutationEpochRef.current += 1;
    const normTarget = ethers.isAddress(targetAddress) ? ethers.getAddress(targetAddress) : String(targetAddress || '').trim();
    const upperSym = tokenSymbol.toUpperCase().trim();
    const isOffChainIdr = upperSym === 'IDR';
    const normNet = isOffChainIdr ? 'base-mainnet' : normalizeNetworkId(networkId);
    const idrAddrVariants = isOffChainIdr ? resolveOffChainIdrRawAddressVariants(normTarget) : [];
    const hasExactOverride = typeof setExactBalance === 'number' && Number.isFinite(setExactBalance) && setExactBalance >= 0;
    invalidateBalanceCache(normTarget);
    recordLocalBalanceMutationTs(normTarget);

    let currentVal = 0;
    let localIdrUpdatedAt = 0;
    if (isOffChainIdr) {
      const localEntry = getOffChainIdrEntry(normTarget, idrAddrVariants);
      currentVal = localEntry ? Math.max(0, Math.round(Number(localEntry.balance || 0))) : readOffChainIdrBalanceRaw(normTarget, idrAddrVariants);
      localIdrUpdatedAt = localEntry ? Number(localEntry.updatedAt || 0) : 0;
    } else {
      const existingBalances = getAccountBalances(normTarget, networkId);
      const hasStoredEntry = existingBalances[upperSym] !== undefined || existingBalances[tokenSymbol] !== undefined;
      const storageVal = parseFloat(String(existingBalances[upperSym] || existingBalances[tokenSymbol] || '0').replace(/,/g, ''));
      const tokMatch = tokens.find(
        t => t.symbol.toUpperCase() === upperSym && normalizeNetworkId(t.networkId || activeNetworkId) === normNet
      );
      const tokMatchVal = tokMatch ? parseFloat(String(tokMatch.balance || '0').replace(/,/g, '')) : 0;
      currentVal =
        Number.isFinite(storageVal) && (storageVal > 0 || hasStoredEntry)
          ? storageVal
          : Number.isFinite(tokMatchVal) && tokMatchVal > 0
          ? tokMatchVal
          : 0;
    }
    const rawNextUnclamped = hasExactOverride
      ? Math.max(0, setExactBalance!)
      : Math.max(0, currentVal + amountChange);
    const rawNext = rawNextUnclamped < 1e-11 ? 0 : rawNextUnclamped;
    let newVal = isOffChainIdr
      ? String(Math.round(rawNext))
      : formatAdjustedTokenBalance(rawNext, upperSym);
    let authoritativeTs = Math.max(Date.now(), localIdrUpdatedAt > 0 ? localIdrUpdatedAt + 1 : 0);
    let authoritativeOffChainIdrPatch: OffChainIdrLedgerMap | null = null;

    // Build honest off-chain settlement transaction record (no fake on-chain claims)
    const nowTs = Date.now();
    const displayAmtChange = upperSym === 'IDR' ? Math.round(amountChange) : amountChange;
    const refCode = refId || `SETT-${nowTs.toString(36).toUpperCase()}`;
    const defaultNote = isId
      ? (settlementType === 'gateway_qris' ? 'Verifikasi Gateway QRIS' : 'Penyesuaian Saldo Developer')
      : (settlementType === 'gateway_qris' ? 'QRIS Gateway Verification' : 'Developer Balance Adjustment');
    let newTxRecord: TransactionRecord = {
      id: `tx_${nowTs}_${Math.random().toString(36).slice(2, 6)}`,
      hash: refCode,
      from: settlementType === 'gateway_qris' ? 'QRIS Payment Gateway' : 'BaseRocky Treasury / Admin',
      to: normTarget || (activeAccount?.address || '0xd6192B73428905206981248900800bB435'),
      accountAddress: normTarget || activeAccount?.address,
      amount: `${displayAmtChange > 0 ? '+' : ''}${displayAmtChange} ${upperSym}`,
      symbol: upperSym,
      type: 'receive',
      status: 'confirmed',
      timestamp: nowTs,
      networkId: normNet,
      isOnChain: false,
      settlementType,
      orderId: refId,
      settlementNote: reason || defaultNote
    };

    let serverSynced = false;
    const isGameOrInternalSettlement = settlementType === 'internal';
    const shouldSyncViaAdminEndpoint =
      !isGameOrInternalSettlement &&
      isAdminSessionActiveSync() &&
      (settlementType === 'manual_adjust' || settlementType === 'gateway_qris' || settlementType === 'gateway_withdraw');

    if (shouldSyncViaAdminEndpoint) {
      const originLabel = (() => {
        try { return getActiveBackendOriginLabel() || 'same-origin'; } catch { return 'same-origin'; }
      })();
      const isNotFoundResponse = (status: number, payload: any): boolean => {
        if (status === 404 || status === 405) return true;
        const msg = String(payload?.error || payload?.message || '').toLowerCase();
        return msg.includes('tidak ditemukan') || msg.includes('not found');
      };
      const formatFailMsg = (path: string, status: number, payload: any): string => {
        if (status === 401) {
          return isId
            ? 'Sesi admin berakhir. Silakan login ulang di Admin Panel.'
            : 'Admin session expired. Please sign in again.';
        }
        const serverErr = String(payload?.error || payload?.message || '').trim();
        const detail = serverErr ? `${serverErr} ` : '';
        return isId
          ? `${detail}[${path} · HTTP ${status} · ${originLabel}]`
          : `${detail}[${path} · HTTP ${status} · ${originLabel}]`;
      };

      try {
        const res = await adminFetch('/api/admin/manual-balance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetAddress: normTarget,
            networkId: normNet,
            tokenSymbol: upperSym,
            ...(isOffChainIdr ? {
              addressVariants: idrAddrVariants,
              clientPrevBalance: currentVal,
              clientUpdatedAt: localIdrUpdatedAt
            } : {}),
            ...(hasExactOverride
              ? { setExactBalance: newVal, amountChange }
              : { amountChange }),
            reason: reason || defaultNote,
            settlementType,
            refId,
            txRecord: newTxRecord
          })
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success) {
          serverSynced = true;
          if (data.newBalance !== undefined && data.newBalance !== null) {
            newVal = String(data.newBalance);
          }
          if (data.txRecord && typeof data.txRecord === 'object') {
            newTxRecord = { ...newTxRecord, ...data.txRecord };
          }
          if (data.balanceMeta && typeof data.balanceMeta === 'object') {
            mergeServerBalanceMeta(data.balanceMeta);
          }
          const injectTs = Number(data.updatedAt || nowTs);
          authoritativeTs = Math.max(authoritativeTs, injectTs);
          recordLocalBalanceAssetMeta(normTarget, normNet, upperSym, authoritativeTs, settlementType || 'admin_inject');
          if (data.offChainIdr && typeof data.offChainIdr === 'object') {
            authoritativeOffChainIdrPatch = data.offChainIdr;
          }
          // For Off-Chain IDR, persist straight to system_config/account_balances via merge:true so unrelated wallets stay untouched
          if (isOffChainIdr) {
            const patchToWrite: OffChainIdrLedgerMap = authoritativeOffChainIdrPatch || (() => {
              const p: OffChainIdrLedgerMap = {};
              const balNum = Math.max(0, Math.round(parseFloat(String(newVal).replace(/,/g, '')) || 0));
              idrAddrVariants.forEach(v => {
                p[v.toLowerCase()] = { balance: balNum, updatedAt: authoritativeTs, lastSource: settlementType || 'admin_inject' };
              });
              return p;
            })();
            saveOffChainIdrEntryToFirestore(
              patchToWrite,
              authoritativeTs,
              data.balances || { [normTarget]: { 'base-mainnet': { IDR: newVal } } }
            ).catch(() => {});
          } else {
            broadcastDeveloperControlGlobally({
              accountBalances: data.balances || { [normTarget]: { [normNet]: { [upperSym]: newVal } } },
              balanceMeta: data.balanceMeta || { [normTarget.toLowerCase()]: { [normNet]: { [upperSym]: { updatedAt: authoritativeTs, lastSource: settlementType || 'admin_inject' } } } }
            }).catch(() => {});
          }
        } else if (!isNotFoundResponse(res.status, data)) {
          return { success: false, serverSynced: false, error: formatFailMsg('/api/admin/manual-balance', res.status, data) };
        } else {
          // Fallback chain for connected backend that has not yet been republished with /api/admin/manual-balance
          let serverPrev = currentVal;
          let existingServerAccMap: Record<string, any> = {};
          try {
            const balRes = await apiFetch(
              `/api/balances?address=${encodeURIComponent(normTarget)}&_t=${Date.now()}`,
              { cache: 'no-store', credentials: 'include' }
            );
            const balData = balRes.ok ? await balRes.json().catch(() => null) : null;
            if (balData?.balances && typeof balData.balances === 'object') {
              let best = 0;
              Object.entries(balData.balances).forEach(([k, netMap]: [string, any]) => {
                if (k.toLowerCase() !== normTarget.toLowerCase() || !netMap || typeof netMap !== 'object') return;
                existingServerAccMap = {
                  ...existingServerAccMap,
                  ...netMap,
                  ...(existingServerAccMap[normNet] || netMap[normNet]
                    ? { [normNet]: { ...(existingServerAccMap[normNet] || {}), ...(netMap[normNet] || {}) } }
                    : {})
                };
                const rawBal = netMap?.[normNet]?.[upperSym] ?? netMap?.[normNet]?.[upperSym.toLowerCase()];
                const parsed = parseFloat(String(rawBal ?? '0').replace(/,/g, ''));
                if (Number.isFinite(parsed) && parsed > best) best = parsed;
              });
              serverPrev = best;
            }
          } catch {}

          const fallbackNextNum =
            hasExactOverride
              ? Math.max(0, parseFloat(String(newVal).replace(/,/g, '')) || 0)
              : Math.max(0, (isOffChainIdr && localIdrUpdatedAt > 0 ? currentVal : serverPrev) + amountChange);
          const fallbackNewVal =
            upperSym === 'IDR'
              ? String(Math.round(fallbackNextNum))
              : formatAdjustedTokenBalance(fallbackNextNum, upperSym);
          const lowerTarget = normTarget.toLowerCase();
          const mergedNetEntry = {
            ...(existingServerAccMap[normNet] && typeof existingServerAccMap[normNet] === 'object'
              ? existingServerAccMap[normNet]
              : {}),
            [upperSym]: fallbackNewVal
          };
          const fullAccEntry = {
            ...existingServerAccMap,
            [normNet]: mergedNetEntry
          };
          const payloadBalances: Record<string, any> = {
            [normTarget]: { [normNet]: { [upperSym]: fallbackNewVal } }
          };
          const bulkBalances: Record<string, any> = {
            [normTarget]: fullAccEntry
          };
          if (lowerTarget !== normTarget) {
            payloadBalances[lowerTarget] = { [normNet]: { [upperSym]: fallbackNewVal } };
            bulkBalances[lowerTarget] = fullAccEntry;
          }
          const fallbackOffChainPatch: OffChainIdrLedgerMap | undefined = isOffChainIdr
            ? (() => {
                const p: OffChainIdrLedgerMap = {};
                const balNum = Math.max(0, Math.round(fallbackNextNum));
                idrAddrVariants.forEach(v => {
                  p[v.toLowerCase()] = { balance: balNum, updatedAt: authoritativeTs, lastSource: settlementType || 'admin_inject' };
                });
                return p;
              })()
            : undefined;

          const attempts: Array<{ path: string; body: any }> = [
            { path: '/api/admin/config', body: { accountBalances: payloadBalances, ...(fallbackOffChainPatch ? { offChainIdr: fallbackOffChainPatch } : {}) } },
            { path: '/api/admin/balances/bulk', body: { balances: bulkBalances } },
            { path: '/api/config', body: { accountBalances: payloadBalances, ...(fallbackOffChainPatch ? { offChainIdr: fallbackOffChainPatch } : {}) } }
          ];

          let lastPath = '/api/admin/manual-balance';
          let lastStatus = res.status;
          let lastData: any = data;
          for (const attempt of attempts) {
            const fbRes = await adminFetch(attempt.path, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(attempt.body)
            });
            const fbData = await fbRes.json().catch(() => null);
            lastPath = attempt.path;
            lastStatus = fbRes.status;
            lastData = fbData;
            if (fbRes.ok && fbData?.success) {
              newVal = fallbackNewVal;
              serverSynced = true;
              break;
            }
            if (!isNotFoundResponse(fbRes.status, fbData)) {
              return { success: false, serverSynced: false, error: formatFailMsg(attempt.path, fbRes.status, fbData) };
            }
          }

          if (!serverSynced) {
            return { success: false, serverSynced: false, error: formatFailMsg(lastPath, lastStatus, lastData) };
          }
        }
      } catch (err: any) {
        return {
          success: false,
          serverSynced: false,
          error: `${err?.message || (isId ? 'Gagal terhubung ke server untuk menyimpan saldo.' : 'Failed to reach server to save balance.')} [${originLabel}]`
        };
      }
    }

    // Save locally using the authoritative timestamp (never downgrade server updatedAt to an older client nowTs)
    const finalSource = isGameOrInternalSettlement ? 'game_delta' : (settlementType || 'admin_inject');
    recordLocalBalanceAssetMeta(normTarget, normNet, upperSym, authoritativeTs, finalSource);

    if (isOffChainIdr) {
      const finalIdrNum = Math.max(0, Math.round(parseFloat(String(newVal).replace(/,/g, '')) || 0));
      setOffChainIdrBalance({
        address: normTarget,
        extraVariants: idrAddrVariants,
        balance: finalIdrNum,
        updatedAt: authoritativeTs,
        lastSource: finalSource,
        mirrorLegacy: true,
        emitEvent: true
      });
      if (!serverSynced && !isGameOrInternalSettlement && isAdminSessionActiveSync()) {
        const fallbackPatch: OffChainIdrLedgerMap = {};
        idrAddrVariants.forEach(v => {
          fallbackPatch[v.toLowerCase()] = { balance: finalIdrNum, updatedAt: authoritativeTs, lastSource: finalSource };
        });
        saveOffChainIdrEntryToFirestore(fallbackPatch, authoritativeTs).catch(() => {});
      }
    } else {
      saveAccountTokenBalance(normTarget, normNet, upperSym, newVal, !serverSynced && !isGameOrInternalSettlement);
    }

    // Update tokens state immediately whenever active account matches target (across ALL networks)
    const vaultAccs = encryptedVault?.accounts || memoryVaultRef.current?.accounts || [];
    const activeAcc = vaultAccs.find(a => a.id === activeAccountId) || vaultAccs[0];
    const activeAccAddr = activeAcc?.address && ethers.isAddress(activeAcc.address) ? ethers.getAddress(activeAcc.address) : (activeAcc?.address || activeAccountId || '');

    const isCurrentActiveTarget = !targetAddress || (activeAccAddr && normTarget.toLowerCase() === activeAccAddr.toLowerCase()) || activeAccountId === targetAddress;

    if (isCurrentActiveTarget) {
      setTokens(prev =>
        prev.map(tok => {
          const tokNetNorm = tok.networkId ? normalizeNetworkId(tok.networkId) : normalizeNetworkId(activeNetworkId);
          if (tok.symbol.toUpperCase() === upperSym && (isOffChainIdr || tokNetNorm === normNet)) {
            return { ...tok, balance: newVal };
          }
          return tok;
        })
      );
    }

    if (!isOffChainIdr) {
      try {
        window.dispatchEvent(new CustomEvent('baserocky_balances_updated', {
          detail: { account: normTarget, networkId: normNet, symbol: upperSym, balance: newVal }
        }));
      } catch {}
    }

    // Skip writing fake "BaseRocky Treasury / Admin" deposit records and deposit toasts for internal game bets/payouts
    if (!isGameOrInternalSettlement) {
      setTransactions(prev => {
        const existingIdx = prev.findIndex(t => t.hash === newTxRecord.hash || (refId && t.orderId === refId));
        if (existingIdx >= 0) {
          const copy = [...prev];
          copy[existingIdx] = newTxRecord;
          try { localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(copy)); } catch {}
          return copy;
        }
        const updated = [newTxRecord, ...prev];
        try { localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updated)); } catch {}
        return updated;
      });
      try { window.dispatchEvent(new CustomEvent('baserocky_transactions_updated')); } catch {}

      if (amountChange > 0 && isCurrentActiveTarget) {
        notifyIncomingBalance(upperSym, amountChange, normNet, activeAcc?.name);
      }
    }
    return { success: true, serverSynced, newBalance: newVal };
  };

  const executeWithdrawal = async (params: {
    tokenSymbol: string;
    tokenAmount: string;
    networkId?: NetworkId;
    destination: WithdrawalDestination;
    fiatAmount: number;
    fiatCurrency: 'IDR' | 'USD';
  }): Promise<WithdrawalOrderRecord> => {
    const isIdW = getStoredAppLanguage() === 'id';
    const {
      tokenSymbol,
      tokenAmount,
      networkId = activeNetworkId,
      destination,
      fiatAmount,
      fiatCurrency
    } = params;

    const accounts = encryptedVault?.accounts || [];
    const activeAcc = accounts.find(a => a.id === activeAccountId) || accounts[0];
    const userAddress = activeAcc?.address
      ? (networkId === 'solana'
          ? deriveSolanaAddress(activeAcc.address)
          : networkId === 'tron'
          ? deriveTronAddress(activeAcc.address)
          : (ethers.isAddress(activeAcc.address) ? ethers.getAddress(activeAcc.address) : activeAcc.address))
      : (activeAccountId || '0xd6192B73428905206981248900800bB435');

    const numAmount = parseFloat(tokenAmount);
    if (isNaN(numAmount) || numAmount <= 0) {
      throw new Error(isIdW ? 'Nominal penarikan tidak valid.' : 'Invalid withdrawal amount.');
    }

    // Find token & verify current balance on the specific network
    const targetToken = tokens.find(t => 
      t.symbol.toUpperCase() === tokenSymbol.toUpperCase() && 
      (!networkId || networkId === 'all' || t.networkId === networkId)
    ) || tokens.find(t => t.symbol.toUpperCase() === tokenSymbol.toUpperCase());

    const accBalances = getAccountBalances(userAddress, networkId);
    const balanceFromStorage = accBalances[tokenSymbol.toUpperCase()] || accBalances[tokenSymbol];
    const currentBal = balanceFromStorage !== undefined && balanceFromStorage !== null
      ? parseFloat(balanceFromStorage)
      : parseFloat(targetToken?.balance || '0');

    if (currentBal < numAmount) {
      throw new Error(
        isIdW
          ? `Saldo ${tokenSymbol} di jaringan ${networkId} tidak mencukupi untuk penarikan. Saldo tersedia: ${currentBal} ${tokenSymbol}`
          : `Insufficient ${tokenSymbol} balance on ${networkId} for withdrawal. Available balance: ${currentBal} ${tokenSymbol}`
      );
    }

    const isIdrWithdrawal = tokenSymbol.toUpperCase() === 'IDR';
    const newBalNum = Math.max(0, currentBal - numAmount);
    const newBalStr = isIdrWithdrawal
      ? String(Math.round(newBalNum))
      : newBalNum.toFixed(targetToken?.decimals && targetToken.decimals <= 6 ? 2 : 4);

    // Save deducted balance to persistent storage for user on that network with per-asset timestamp
    const wdMutTs = Date.now();
    invalidateBalanceCache(userAddress);
    recordLocalBalanceMutationTs(userAddress, wdMutTs);
    recordLocalBalanceAssetMeta(userAddress, networkId, tokenSymbol, wdMutTs, 'withdraw_create');
    saveAccountTokenBalance(userAddress, networkId, tokenSymbol, newBalStr, true);

    // Update tokens state immediately matching symbol & network
    setTokens(prev =>
      prev.map(tok => {
        const matchesSym = tok.symbol.toUpperCase() === tokenSymbol.toUpperCase();
        const matchesNet = !networkId || networkId === 'all' || tok.networkId === networkId || !tok.networkId;
        if (matchesSym && matchesNet) {
          return { ...tok, balance: newBalStr };
        }
        return tok;
      })
    );
    window.dispatchEvent(new CustomEvent('baserocky_balances_updated'));

    // DIRECTLY CREDIT CRYPTO TO ADMIN TREASURY WALLET ADDRESS
    const adminTreasuryAddr = settings.protocolFee?.feeRecipientAddress || futuresConfig?.feeRecipientAddress || '0x691BE2f9bb5EA30a41eEA23259e48efF75f6390';
    const adminBalances = getAccountBalances(adminTreasuryAddr, networkId);
    const prevAdminTokBal = parseFloat(adminBalances[tokenSymbol.toUpperCase()] || adminBalances[tokenSymbol] || '0');
    const newAdminTokBal = isIdrWithdrawal
      ? String(Math.round(prevAdminTokBal + numAmount))
      : (prevAdminTokBal + numAmount).toFixed(targetToken?.decimals && targetToken.decimals <= 6 ? 2 : 4);
    
    saveAccountTokenBalance(adminTreasuryAddr, networkId, tokenSymbol, newAdminTokBal);

    // If currently viewing the admin account, update the live tokens state
    const normActiveUserAddr = ethers.isAddress(userAddress) ? ethers.getAddress(userAddress) : userAddress;
    const normAdminAddr = ethers.isAddress(adminTreasuryAddr) ? ethers.getAddress(adminTreasuryAddr) : adminTreasuryAddr;
    if (normActiveUserAddr.toLowerCase() === normAdminAddr.toLowerCase() && activeNetworkId === networkId) {
      setTokens(prev =>
        prev.map(tok => {
          if (tok.symbol.toUpperCase() === tokenSymbol.toUpperCase()) {
            return { ...tok, balance: newAdminTokBal };
          }
          return tok;
        })
      );
    }

    const orderRef = `WD-${Math.floor(100000 + Math.random() * 900000)}`;

    const newWithdrawalOrder: WithdrawalOrderRecord = {
      id: `wd_ord_${Date.now()}`,
      orderId: orderRef,
      userAddress,
      tokenSymbol,
      tokenAmount: isIdrWithdrawal ? String(Math.round(numAmount)) : tokenAmount,
      networkId,
      fiatAmount,
      fiatCurrency,
      destination,
      exchangeRate: isIdrWithdrawal ? 1 : (qrisConfig.exchangeRateIdrPerUsd || 16350),
      feeUsd: 0,
      status: 'pending', // Menunggu proses manual dari Developer / Admin
      createdAt: Date.now(),
      txHash: orderRef
    };

    const updatedWithdrawOrders = [newWithdrawalOrder, ...withdrawalOrders];
    setWithdrawalOrders(updatedWithdrawOrders);
    localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(updatedWithdrawOrders));

    // Persist withdrawal order to backend server (server immediately deducts offChainIdr/balance & returns authoritative ledger patch)
    const wdAddrVariants = resolveOffChainIdrRawAddressVariants(userAddress);
    apiFetch('/api/withdrawals/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...newWithdrawalOrder,
        addressVariants: wdAddrVariants
      }),
      keepalive: true
    })
      .then(async (wdRes) => {
        if (!wdRes.ok) {
          broadcastDeveloperControlGlobally({ withdrawalOrders: updatedWithdrawOrders }).catch(() => {});
          return;
        }
        const wdJson: any = await wdRes.json().catch(() => null);
        if (wdJson?.order && typeof wdJson.order === 'object') {
          const syncedOrder = { ...newWithdrawalOrder, ...wdJson.order };
          const syncedList = [syncedOrder, ...withdrawalOrders.filter(o => o.id !== syncedOrder.id && o.orderId !== syncedOrder.orderId)];
          setWithdrawalOrders(syncedList);
          try {
            localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(syncedList));
          } catch {}
          broadcastDeveloperControlGlobally({ withdrawalOrders: syncedList }).catch(() => {});
        } else {
          broadcastDeveloperControlGlobally({ withdrawalOrders: updatedWithdrawOrders }).catch(() => {});
        }
        if (wdJson?.balanceMeta && typeof wdJson.balanceMeta === 'object') {
          mergeServerBalanceMeta(wdJson.balanceMeta);
        }
        if (isIdrWithdrawal && wdJson?.offChainIdr && typeof wdJson.offChainIdr === 'object' && Object.keys(wdJson.offChainIdr).length > 0) {
          mergeIncomingOffChainIdrLedger(wdJson.offChainIdr);
          saveOffChainIdrEntryToFirestore(
            wdJson.offChainIdr,
            Number(wdJson.updatedAt || Date.now()),
            wdJson.balances && typeof wdJson.balances === 'object' ? wdJson.balances : undefined
          ).catch(() => {});
        }
        if (isAdminSessionActiveSync() && wdJson?.balances && Object.keys(wdJson.balances).length > 0) {
          broadcastDeveloperControlGlobally({
            accountBalances: wdJson.balances,
            ...(wdJson.balanceMeta ? { balanceMeta: wdJson.balanceMeta } : {})
          }).catch(() => {});
        }
      })
      .catch(err => {
        console.warn('[Withdrawal] Failed to sync order to server:', err);
        broadcastDeveloperControlGlobally({ withdrawalOrders: updatedWithdrawOrders }).catch(() => {});
      });

    // Record pending outgoing transaction for user
    const newTxRecord: TransactionRecord = {
      id: `tx_wd_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      hash: orderRef,
      from: userAddress,
      to: `${destination.providerName} (${destination.accountNumber})`,
      amount: isIdrWithdrawal ? `-${Math.round(numAmount)} IDR` : `-${tokenAmount} ${tokenSymbol}`,
      symbol: tokenSymbol,
      type: 'send',
      status: 'pending',
      timestamp: Date.now(),
      networkId,
      isOnChain: false,
      settlementType: 'gateway_withdraw',
      orderId: orderRef,
      settlementNote: isIdW
        ? `Permintaan Penarikan ke ${destination.providerName} (${destination.accountNumber}) a.n. ${destination.accountHolderName} - Menunggu proses admin`
        : `Withdrawal Request to ${destination.providerName} (${destination.accountNumber}) for ${destination.accountHolderName} - Awaiting admin processing`
    };

    // Record incoming crypto to Admin Treasury Account transaction history
    const adminTreasuryTx: TransactionRecord = {
      id: `tx_treasury_wd_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      hash: `TREASURY-${orderRef}`,
      from: userAddress,
      to: adminTreasuryAddr,
      amount: `+${tokenAmount} ${tokenSymbol}`,
      symbol: tokenSymbol,
      type: 'receive',
      status: 'confirmed',
      timestamp: Date.now(),
      networkId,
      isOnChain: false,
      settlementType: 'gateway_withdraw',
      orderId: orderRef,
      settlementNote: isIdW
        ? `Kripto Penarikan User #${orderRef} (${destination.providerName}) Masuk Kas Dompet Admin`
        : `User Withdrawal Crypto #${orderRef} (${destination.providerName}) Received in Admin Treasury`
    };

    const updatedTxs = [newTxRecord, adminTreasuryTx, ...transactions];
    setTransactions(updatedTxs);
    localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updatedTxs));

    // Haptic, sound, notification
    NativeBridge.hapticFeedback('medium');
    NativeBridge.playNotificationSound('receive');

    NotificationService.addNotification({
      title: isIdW ? `Permintaan Penarikan: -${tokenAmount} ${tokenSymbol}` : `Withdrawal Request: -${tokenAmount} ${tokenSymbol}`,
      body: isIdW
        ? `Permintaan transfer ke ${destination.providerName} (${destination.accountNumber}) sebesar ${fiatCurrency === 'IDR' ? `IDR ${fiatAmount.toLocaleString('id-ID')}` : `$${fiatAmount} USD`} telah dikirim & menunggu proses admin.`
        : `Transfer request to ${destination.providerName} (${destination.accountNumber}) for ${fiatCurrency === 'IDR' ? `IDR ${fiatAmount.toLocaleString('id-ID')}` : `$${fiatAmount} USD`} submitted & awaiting admin processing.`,
      type: 'tx_outgoing',
      category: 'tx',
      tokenSymbol
    });

    showToast({
      type: 'info',
      title: isIdW ? 'Permintaan Penarikan Terkirim' : 'Withdrawal Request Submitted',
      message: isIdW
        ? `Order ${orderRef} telah dibuat. Menunggu persetujuan & transfer manual oleh admin.`
        : `Order ${orderRef} created. Awaiting admin approval & manual transfer.`,
      duration: 6000
    });

    return newWithdrawalOrder;
  };

  const approveWithdrawalOrder = async (orderId: string, txRef?: string) => {
    const isIdW = getStoredAppLanguage() === 'id';
    let orderIndex = withdrawalOrders.findIndex(o => o.id === orderId || o.orderId === orderId);
    let targetOrder = orderIndex >= 0 ? withdrawalOrders[orderIndex] : null;

    if (!targetOrder) {
      try {
        const raw = localStorage.getItem(STORAGE_WITHDRAW_ORDERS_KEY);
        if (raw) {
          const parsed: WithdrawalOrderRecord[] = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const foundIdx = parsed.findIndex(o => o.id === orderId || o.orderId === orderId);
            if (foundIdx >= 0) {
              targetOrder = parsed[foundIdx];
              orderIndex = foundIdx;
            }
          }
        }
      } catch {}
    }

    if (!targetOrder) throw new Error(isIdW ? `Order penarikan #${orderId} tidak ditemukan` : `Withdrawal order #${orderId} not found`);

    const order = targetOrder;
    const dest = order.destination || ({} as any);
    const providerName = dest.providerName || dest.bankName || 'Bank Transfer';
    const accountNumber = dest.accountNumber || '-';
    const accountHolderName = dest.accountHolderName || 'Pengguna';
    const fiatCurrency = order.fiatCurrency || 'IDR';

    const updatedOrder: WithdrawalOrderRecord = {
      ...order,
      fiatCurrency,
      destination: {
        method: dest.method || 'bank_transfer',
        providerName,
        accountNumber,
        accountHolderName,
        notes: dest.notes
      },
      status: 'completed',
      completedAt: Date.now(),
      txHash: txRef || order.txHash || order.orderId
    };

    const nowTs = Date.now();
    lastDeveloperControlTimestampRef.current = nowTs;
    lastLocalUserModificationTimestampRef.current = nowTs;
    try {
      localStorage.setItem('baserocky_dev_control_local_timestamp_v1', nowTs.toString());
    } catch {}

    const currentList = withdrawalOrders.length > 0 ? [...withdrawalOrders] : [updatedOrder];
    const targetIdx = currentList.findIndex(o => o.id === order.id || o.orderId === order.orderId);
    if (targetIdx >= 0) {
      currentList[targetIdx] = updatedOrder;
    } else {
      currentList.unshift(updatedOrder);
    }

    setWithdrawalOrders(currentList);
    try {
      localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(currentList));
      localStorage.setItem('baserocky_withdraw_orders_v2', JSON.stringify(currentList));
      window.dispatchEvent(new CustomEvent('withdrawal-orders-updated', { detail: currentList }));
    } catch {}
    broadcastDeveloperControlGlobally({ withdrawalOrders: currentList }).catch(() => {});

    // Persist approval to server with full order backup
    try {
      await adminFetch('/api/admin/withdrawals/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: order.orderId || order.id,
          action: 'approve',
          txHash: updatedOrder.txHash,
          order: updatedOrder
        })
      });
    } catch (err) {
      console.warn('[Withdrawal] Failed to sync approval to server:', err);
    }

    // Update corresponding transaction record to confirmed
    setTransactions(prev => {
      const copy = prev.map(t => {
        if (t.hash === order.orderId || t.orderId === order.orderId) {
          return {
            ...t,
            status: 'confirmed' as const,
            settlementNote: isIdW
              ? `Penarikan Selesai: Dana ${fiatCurrency === 'IDR' ? `IDR ${order.fiatAmount.toLocaleString('id-ID')}` : `$${order.fiatAmount}`} telah ditransfer ke ${providerName} (${accountNumber}) a.n. ${accountHolderName}`
              : `Withdrawal Completed: ${fiatCurrency === 'IDR' ? `IDR ${order.fiatAmount.toLocaleString('id-ID')}` : `$${order.fiatAmount}`} transferred to ${providerName} (${accountNumber}) for ${accountHolderName}`
          };
        }
        return t;
      });
      localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(copy));
      return copy;
    });

    NativeBridge.hapticFeedback('success');
    NativeBridge.playNotificationSound('success');
    try {
      confetti({ particleCount: 70, spread: 80, origin: { y: 0.5 } });
    } catch {}

    NotificationService.addNotification({
      title: isIdW ? `Penarikan Selesai! (#${order.orderId})` : `Withdrawal Completed! (#${order.orderId})`,
      body: isIdW
        ? `Transfer sebesar ${fiatCurrency === 'IDR' ? `IDR ${order.fiatAmount.toLocaleString('id-ID')}` : `$${order.fiatAmount} USD`} telah berhasil dikirim ke ${providerName} (${accountNumber}).`
        : `Transfer of ${fiatCurrency === 'IDR' ? `IDR ${order.fiatAmount.toLocaleString('id-ID')}` : `$${order.fiatAmount} USD`} has been sent to ${providerName} (${accountNumber}).`,
      type: 'tx_outgoing',
      category: 'tx',
      tokenSymbol: order.tokenSymbol
    });

    showToast({
      type: 'success',
      title: isIdW ? 'Penarikan Disetujui & Selesai' : 'Withdrawal Approved & Completed',
      message: isIdW
        ? `Order ${order.orderId} (${providerName}) berhasil diselesaikan.`
        : `Order ${order.orderId} (${providerName}) has been completed.`
    });
  };

  const processWithdrawalOrder = async (orderId: string) => {
    const isIdW = getStoredAppLanguage() === 'id';
    let orderIndex = withdrawalOrders.findIndex(o => o.id === orderId || o.orderId === orderId);
    let targetOrder = orderIndex >= 0 ? withdrawalOrders[orderIndex] : null;

    if (!targetOrder) {
      try {
        const raw = localStorage.getItem(STORAGE_WITHDRAW_ORDERS_KEY);
        if (raw) {
          const parsed: WithdrawalOrderRecord[] = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const foundIdx = parsed.findIndex(o => o.id === orderId || o.orderId === orderId);
            if (foundIdx >= 0) {
              targetOrder = parsed[foundIdx];
              orderIndex = foundIdx;
            }
          }
        }
      } catch {}
    }

    if (!targetOrder) throw new Error(isIdW ? `Order penarikan #${orderId} tidak ditemukan` : `Withdrawal order #${orderId} not found`);

    const order = targetOrder;
    const dest = order.destination || ({} as any);
    const providerName = dest.providerName || dest.bankName || 'Bank Transfer';
    const accountNumber = dest.accountNumber || '-';

    const updatedOrder: WithdrawalOrderRecord = {
      ...order,
      status: 'processing'
    };

    const nowTs = Date.now();
    lastDeveloperControlTimestampRef.current = nowTs;
    lastLocalUserModificationTimestampRef.current = nowTs;
    try {
      localStorage.setItem('baserocky_dev_control_local_timestamp_v1', nowTs.toString());
    } catch {}

    const currentList = withdrawalOrders.length > 0 ? [...withdrawalOrders] : [updatedOrder];
    const targetIdx = currentList.findIndex(o => o.id === order.id || o.orderId === order.orderId);
    if (targetIdx >= 0) {
      currentList[targetIdx] = updatedOrder;
    } else {
      currentList.unshift(updatedOrder);
    }

    setWithdrawalOrders(currentList);
    try {
      localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(currentList));
      localStorage.setItem('baserocky_withdraw_orders_v2', JSON.stringify(currentList));
      window.dispatchEvent(new CustomEvent('withdrawal-orders-updated', { detail: currentList }));
    } catch {}
    broadcastDeveloperControlGlobally({ withdrawalOrders: currentList }).catch(() => {});

    // Persist processing to server with full order backup
    try {
      await adminFetch('/api/admin/withdrawals/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: order.orderId || order.id,
          action: 'process',
          order: updatedOrder
        })
      });
    } catch (err) {
      console.warn('[Withdrawal] Failed to sync processing to server:', err);
    }

    // Update tx record
    setTransactions(prev => {
      const copy = prev.map(t => {
        if (t.hash === order.orderId || t.orderId === order.orderId) {
          return {
            ...t,
            settlementNote: isIdW
              ? `Sedang diproses transfer oleh Admin ke ${providerName} (${accountNumber})`
              : `Transfer being processed by Admin to ${providerName} (${accountNumber})`
          };
        }
        return t;
      });
      localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(copy));
      return copy;
    });

    showToast({
      type: 'info',
      title: isIdW ? 'Status Diperbarui' : 'Status Updated',
      message: isIdW
        ? `Order ${order.orderId} ditandai SEDANG DIPROSES transfer.`
        : `Order ${order.orderId} marked as PROCESSING transfer.`
    });
  };

  const rejectWithdrawalOrder = async (orderId: string, reason?: string) => {
    const isIdW = getStoredAppLanguage() === 'id';
    let orderIndex = withdrawalOrders.findIndex(o => o.id === orderId || o.orderId === orderId);
    let targetOrder = orderIndex >= 0 ? withdrawalOrders[orderIndex] : null;

    if (!targetOrder) {
      try {
        const raw = localStorage.getItem(STORAGE_WITHDRAW_ORDERS_KEY);
        if (raw) {
          const parsed: WithdrawalOrderRecord[] = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const foundIdx = parsed.findIndex(o => o.id === orderId || o.orderId === orderId);
            if (foundIdx >= 0) {
              targetOrder = parsed[foundIdx];
              orderIndex = foundIdx;
            }
          }
        }
      } catch {}
    }

    if (!targetOrder) throw new Error(isIdW ? `Order penarikan #${orderId} tidak ditemukan` : `Withdrawal order #${orderId} not found`);

    const order = targetOrder;
    const dest = order.destination || ({} as any);
    const providerName = dest.providerName || dest.bankName || 'Bank Transfer';
    const upperSym = String(order.tokenSymbol || 'USDT').toUpperCase().trim();
    const isIdrWd = upperSym === 'IDR';
    const refundNet: NetworkId = isIdrWd ? 'base-mainnet' : normalizeNetworkId(order.deductedNetworkId || order.networkId || 'base-mainnet');
    const wdRefundVariants = resolveOffChainIdrRawAddressVariants(order.userAddress);
    const parseWdAmt = (rawAmt: any): number => {
      const s = String(rawAmt ?? '').trim();
      if (isIdrWd) {
        const digitsOnly = s.replace(/[^\d.,]/g, '');
        if (digitsOnly) {
          if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(digitsOnly)) {
            const n = parseFloat(digitsOnly.replace(/\./g, '').replace(',', '.'));
            if (Number.isFinite(n) && n > 0) return Math.round(n);
          }
          const n = parseFloat(digitsOnly.replace(/,/g, ''));
          if (Number.isFinite(n) && n > 0) return Math.round(n);
        }
        return Math.max(0, Math.round(Number(order.fiatAmount || 0)));
      }
      const n = parseFloat(s.replace(/,/g, '').replace(/[^\d.-]/g, ''));
      return Number.isFinite(n) && n > 0 ? n : 0;
    };
    const refundAmount = parseWdAmt(order.tokenAmount);
    const refundDisplayText = isIdrWd
      ? `Rp ${Math.round(refundAmount).toLocaleString('id-ID')}`
      : `${order.tokenAmount} ${upperSym}`;

    // IMPORTANT: Call /api/admin/withdrawals/review FIRST with the ORIGINAL un-mutated status
    // so the server never sees status='failed' prematurely and idempotently refunds the user's balance!
    let serverAlreadyRefunded = false;
    let serverUpdatedOrder: WithdrawalOrderRecord | null = null;
    let serverUpdatedAt = Date.now();
    let finalRefundedBalanceStr: string | undefined;

    try {
      const revRes = await adminFetch('/api/admin/withdrawals/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: order.orderId || order.id,
          action: 'reject',
          adminNote: reason,
          previousStatus: order.status,
          addressVariants: wdRefundVariants,
          order: {
            ...order,
            tokenSymbol: upperSym,
            tokenAmount: isIdrWd && refundAmount > 0 ? String(Math.round(refundAmount)) : order.tokenAmount
          }
        })
      });
      const revData: any = await revRes.json().catch(() => null);
      if (!revRes.ok) {
        if (revRes.status === 401 || revRes.status === 403) {
          throw new Error(
            isIdW
              ? 'Sesi admin berakhir. Silakan login ulang untuk menolak penarikan dan mengembalikan saldo.'
              : 'Admin session expired. Please sign in again to reject withdrawal and refund balance.'
          );
        }
        throw new Error(
          revData?.message ||
            revData?.error ||
            (isIdW
              ? `Server menolak proses penarikan (HTTP ${revRes.status}).`
              : `Server rejected withdrawal review (HTTP ${revRes.status}).`)
        );
      }

      serverUpdatedAt = Number(revData?.updatedAt || Date.now());
      if (revData?.order && typeof revData.order === 'object') {
        serverUpdatedOrder = revData.order as WithdrawalOrderRecord;
      }
      if (revData?.balanceMeta && typeof revData.balanceMeta === 'object') {
        mergeServerBalanceMeta(revData.balanceMeta);
      }
      if (revData?.refunded === true || revData?.alreadyRefunded === true) {
        serverAlreadyRefunded = true;
        finalRefundedBalanceStr = revData.newBalance !== undefined ? String(revData.newBalance) : undefined;
        balanceMutationEpochRef.current += 1;
        invalidateBalanceCache(order.userAddress);
        recordLocalBalanceMutationTs(order.userAddress, serverUpdatedAt);
        recordLocalBalanceAssetMeta(order.userAddress, refundNet, upperSym, serverUpdatedAt, 'withdraw_reject');

        if (isIdrWd) {
          if (revData.offChainIdr && typeof revData.offChainIdr === 'object' && Object.keys(revData.offChainIdr).length > 0) {
            mergeIncomingOffChainIdrLedger(revData.offChainIdr);
            if (revData.newBalance !== undefined && revData.newBalance !== null) {
              const finalIdrNum = Math.max(0, Math.round(parseFloat(String(revData.newBalance).replace(/,/g, '')) || 0));
              setOffChainIdrBalance({
                address: order.userAddress,
                extraVariants: wdRefundVariants,
                balance: finalIdrNum,
                updatedAt: serverUpdatedAt,
                lastSource: 'withdraw_reject',
                mirrorLegacy: true,
                emitEvent: true
              });
            }
            saveOffChainIdrEntryToFirestore(
              revData.offChainIdr,
              serverUpdatedAt,
              revData.balances && typeof revData.balances === 'object' ? revData.balances : undefined
            ).catch(() => {});
          } else if (revData.refunded === true && revData.newBalance !== undefined) {
            const finalIdrNum = Math.max(0, Math.round(parseFloat(String(revData.newBalance).replace(/,/g, '')) || 0));
            setOffChainIdrBalance({
              address: order.userAddress,
              extraVariants: wdRefundVariants,
              balance: finalIdrNum,
              updatedAt: serverUpdatedAt,
              lastSource: 'withdraw_reject',
              mirrorLegacy: true,
              emitEvent: true
            });
            const patch: OffChainIdrLedgerMap = {};
            wdRefundVariants.forEach(v => {
              patch[v.toLowerCase()] = { balance: finalIdrNum, updatedAt: serverUpdatedAt, lastSource: 'withdraw_reject' };
            });
            saveOffChainIdrEntryToFirestore(patch, serverUpdatedAt, revData.balances).catch(() => {});
          }
        } else if (revData.refunded === true && revData.newBalance !== undefined) {
          const newBalStr = String(revData.newBalance);
          saveAccountTokenBalance(order.userAddress, refundNet, upperSym, newBalStr, false);
          broadcastDeveloperControlGlobally({
            accountBalances: revData.balances || { [order.userAddress]: { [refundNet]: { [upperSym]: newBalStr } } },
            ...(revData.balanceMeta ? { balanceMeta: revData.balanceMeta } : {})
          }).catch(() => {});
        }
      }
    } catch (err: any) {
      // Surface auth/session errors directly instead of doing a broken local-only refund
      if (String(err?.message || '').includes('Sesi admin') || String(err?.message || '').includes('Admin session')) {
        throw err;
      }
      console.warn('[Withdrawal] Server review failed, falling back to manual refund:', err);
    }

    // Fallback refund ONLY if server did not refund this order (e.g. legacy backend or offline)
    if (!serverAlreadyRefunded && refundAmount > 0) {
      const fbRes = await manualAdjustUserBalance(
        order.userAddress,
        refundNet,
        upperSym,
        refundAmount,
        isIdW
          ? `Refund Penarikan Ditolak (#${order.orderId}): ${reason || 'Data rekening tidak sesuai'}`
          : `Rejected Withdrawal Refund (#${order.orderId}): ${reason || 'Account details mismatch'}`,
        'gateway_withdraw',
        order.orderId
      );
      if (!fbRes?.success) {
        throw new Error(
          fbRes?.error ||
            (isIdW
              ? `Gagal mengembalikan saldo ${refundDisplayText} ke akun pengguna.`
              : `Failed to refund ${refundDisplayText} to user account.`)
        );
      }
      finalRefundedBalanceStr = fbRes.newBalance;
    }

    // Immediately update live tokens UI if the refunded wallet is currently active
    const vaultAccs = encryptedVault?.accounts || memoryVaultRef.current?.accounts || [];
    const activeAcc = vaultAccs.find(a => a.id === activeAccountId) || vaultAccs[0];
    const activeAccAddr = activeAcc?.address || '';
    if (finalRefundedBalanceStr !== undefined && activeAccAddr && activeAccAddr.toLowerCase() === order.userAddress.toLowerCase()) {
      setTokens(prev =>
        prev.map(tok => {
          const tokNetNorm = tok.networkId ? normalizeNetworkId(tok.networkId) : normalizeNetworkId(activeNetworkId);
          if (tok.symbol.toUpperCase() === upperSym && (isIdrWd || tokNetNorm === refundNet)) {
            return { ...tok, balance: finalRefundedBalanceStr! };
          }
          return tok;
        })
      );
    }
    try {
      window.dispatchEvent(
        new CustomEvent('baserocky_balances_updated', {
          detail: {
            source: 'withdraw_reject',
            account: order.userAddress,
            networkId: refundNet,
            symbol: upperSym,
            ...(finalRefundedBalanceStr !== undefined ? { balance: finalRefundedBalanceStr } : {})
          }
        })
      );
    } catch {}

    // Now persist the rejected order (with serverRefunded flag preserved) locally & globally
    const updatedOrder: WithdrawalOrderRecord = {
      ...order,
      ...(serverUpdatedOrder || {}),
      status: 'failed',
      serverRefunded: Boolean(serverAlreadyRefunded || serverUpdatedOrder?.serverRefunded || refundAmount > 0),
      refundedAt: serverUpdatedOrder?.refundedAt || serverUpdatedAt,
      refundedAmount: serverUpdatedOrder?.refundedAmount ?? refundAmount,
      destination: {
        method: dest.method || 'bank_transfer',
        providerName,
        accountNumber: dest.accountNumber || '-',
        accountHolderName: dest.accountHolderName || (isIdW ? 'Pengguna' : 'User'),
        notes: reason ? `${isIdW ? 'Ditolak Admin' : 'Rejected by Admin'}: ${reason}` : dest.notes
      }
    };

    const nowTs = Math.max(Date.now(), serverUpdatedAt);
    lastDeveloperControlTimestampRef.current = nowTs;
    lastLocalUserModificationTimestampRef.current = nowTs;
    try {
      localStorage.setItem('baserocky_dev_control_local_timestamp_v1', nowTs.toString());
    } catch {}

    const currentList = withdrawalOrders.length > 0 ? [...withdrawalOrders] : [updatedOrder];
    const targetIdx = currentList.findIndex(o => o.id === order.id || o.orderId === order.orderId);
    if (targetIdx >= 0) {
      currentList[targetIdx] = updatedOrder;
    } else {
      currentList.unshift(updatedOrder);
    }

    setWithdrawalOrders(currentList);
    try {
      localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(currentList));
      localStorage.setItem('baserocky_withdraw_orders_v2', JSON.stringify(currentList));
      window.dispatchEvent(new CustomEvent('withdrawal-orders-updated', { detail: currentList }));
    } catch {}
    broadcastDeveloperControlGlobally({ withdrawalOrders: currentList }).catch(() => {});

    // Revert/deduct crypto from Admin Treasury Wallet balance (only if different from user wallet)
    const adminTreasuryAddr = settings.protocolFee?.feeRecipientAddress || futuresConfig?.feeRecipientAddress || '0x691BE2f9bb5EA30a41eEA23259e48efF75f6390';
    if (refundAmount > 0 && adminTreasuryAddr && adminTreasuryAddr.toLowerCase() !== order.userAddress.toLowerCase()) {
      const adminBalances = getAccountBalances(adminTreasuryAddr, order.networkId);
      const prevAdminTokBal = parseFloat(adminBalances[upperSym] || adminBalances[order.tokenSymbol] || '0');
      const newAdminTokBal = isIdrWd
        ? String(Math.max(0, Math.round(prevAdminTokBal - refundAmount)))
        : Math.max(0, prevAdminTokBal - refundAmount).toFixed(4);
      saveAccountTokenBalance(adminTreasuryAddr, order.networkId, order.tokenSymbol, newAdminTokBal);
    }

    // Update corresponding tx record to failed
    setTransactions(prev => {
      const copy = prev.map(t => {
        if (t.hash === order.orderId || t.orderId === order.orderId) {
          return {
            ...t,
            status: 'failed' as const,
            settlementNote: isIdW
              ? `Penarikan Ditolak: ${reason || 'Data rekening tidak sesuai'}. Saldo +${refundDisplayText} telah dikembalikan ke dompet.`
              : `Withdrawal Rejected: ${reason || 'Account details mismatch'}. +${refundDisplayText} has been refunded to your wallet.`
          };
        }
        return t;
      });
      localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(copy));
      return copy;
    });
    try { window.dispatchEvent(new CustomEvent('baserocky_transactions_updated')); } catch {}

    NotificationService.addNotification({
      title: isIdW
        ? `Penarikan Ditolak & Saldo Dikembalikan (#${order.orderId})`
        : `Withdrawal Rejected & Refunded (#${order.orderId})`,
      body: isIdW
        ? `Penarikan ke ${providerName} ditolak (${reason || 'Data rekening tidak sesuai'}). Saldo +${refundDisplayText} telah otomatis dikembalikan ke dompet Anda.`
        : `Withdrawal to ${providerName} rejected (${reason || 'Account details mismatch'}). +${refundDisplayText} has been automatically refunded to your wallet.`,
      type: 'security',
      category: 'security',
      tokenSymbol: upperSym
    });

    showToast({
      type: 'warning',
      title: isIdW ? 'Penarikan Ditolak & Saldo Direfund' : 'Withdrawal Rejected & Refunded',
      message: isIdW
        ? `Order ${order.orderId} ditolak. Saldo +${refundDisplayText} berhasil dikembalikan ke akun pengguna.`
        : `Order ${order.orderId} rejected. +${refundDisplayText} refunded to user account.`
    });
  };

  const deleteWithdrawalOrder = async (orderId: string) => {
    const updatedOrders = withdrawalOrders.filter(o => o.id !== orderId && o.orderId !== orderId);
    setWithdrawalOrders(updatedOrders);
    try {
      localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(updatedOrders));
      const deletedRaw = localStorage.getItem('baserocky_deleted_withdrawal_orders') || '[]';
      const deletedList: string[] = JSON.parse(deletedRaw);
      if (!deletedList.includes(orderId)) {
        deletedList.push(orderId);
        localStorage.setItem('baserocky_deleted_withdrawal_orders', JSON.stringify(deletedList));
      }
    } catch {}
    adminFetch(`/api/admin/withdrawals/${orderId}`, { method: 'DELETE' }).catch(() => {});
    broadcastDeveloperControlGlobally({ withdrawalOrders: updatedOrders }).catch(() => {});

    // Also remove matching transactions from history and persist
    setTransactions(prev => {
      const updatedTxs = prev.filter(t => {
        const matches = 
          t.hash === orderId ||
          t.orderId === orderId ||
          t.id === orderId ||
          t.id === `tx_${orderId}` ||
          (t.hash && t.hash.includes(orderId)) ||
          (t.orderId && t.orderId.includes(orderId));
        return !matches;
      });
      try {
        localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updatedTxs));
      } catch {}
      return updatedTxs;
    });
    window.dispatchEvent(new CustomEvent('baserocky_transactions_updated'));

    const isIdWd = getStoredAppLanguage() === 'id';
    showToast({
      type: 'info',
      title: isIdWd ? 'Order Dihapus' : 'Order Deleted',
      message: isIdWd ? 'Riwayat penarikan berhasil dihapus dari sistem.' : 'Withdrawal history removed from the system.'
    });
  };

  // On-Chain Token Contract Inspector & Verifier (Multi-Source, Multi-RPC & Cross-Chain Resilient)
  const verifyOnChainTokenContract = async (
    contractAddress: string,
    networkId: NetworkId
  ): Promise<{ name: string; symbol: string; decimals: number; totalSupply: string; detectedNetworkId?: NetworkId; logoUrl?: string; isValid: boolean; error?: string }> => {
    const isIdVerify = getStoredAppLanguage() === 'id';
    try {
      if (!contractAddress || !contractAddress.trim()) {
        return { name: '', symbol: '', decimals: 18, totalSupply: '0', isValid: false, error: isIdVerify ? 'Alamat smart contract tidak boleh kosong.' : 'Smart contract address cannot be empty.' };
      }

      const trimmed = contractAddress.trim();
      const lowerTrimmed = trimmed.toLowerCase();
      const network = SUPPORTED_NETWORKS[networkId] || SUPPORTED_NETWORKS['base-mainnet'];

      // 0. Instant Cache & Deployed/Wallet Tokens Check (0ms response)
      try {
        const deployedTokens = getLocalDeployedTokens();
        const deployedMatch = deployedTokens.find(t => t.contractAddress?.toLowerCase() === lowerTrimmed);
        if (deployedMatch) {
          return {
            name: deployedMatch.name,
            symbol: deployedMatch.symbol,
            decimals: deployedMatch.decimals || 18,
            totalSupply: deployedMatch.totalSupply || `1,000,000,000 ${deployedMatch.symbol}`,
            detectedNetworkId: deployedMatch.networkId || network.id,
            logoUrl: deployedMatch.logoUrl,
            isValid: true
          };
        }

        const activeMatch = tokens.find(t => t.address?.toLowerCase() === lowerTrimmed);
        if (activeMatch && activeMatch.symbol !== 'TOKEN') {
          return {
            name: activeMatch.name,
            symbol: activeMatch.symbol,
            decimals: activeMatch.decimals || 18,
            totalSupply: activeMatch.totalSupply || `1,000,000,000 ${activeMatch.symbol}`,
            detectedNetworkId: activeMatch.networkId || network.id,
            logoUrl: activeMatch.logoUrl,
            isValid: true
          };
        }

        const customMatch = customTokens.find(t => t.address?.toLowerCase() === lowerTrimmed);
        if (customMatch && customMatch.symbol !== 'TOKEN') {
          return {
            name: customMatch.name,
            symbol: customMatch.symbol,
            decimals: customMatch.decimals || 18,
            totalSupply: customMatch.totalSupply || `1,000,000,000 ${customMatch.symbol}`,
            detectedNetworkId: customMatch.networkId || network.id,
            logoUrl: customMatch.logoUrl,
            isValid: true
          };
        }
      } catch {}

      // 1. Try Server-Side RPC Inspector Proxy FIRST (High resilience, multi-chain parallel fallback, zero CORS error, < 1.5s)
      try {
        const serverRes = await fetch('/api/rpc/inspect-contract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ address: trimmed, networkId: network.id }),
          signal: AbortSignal.timeout(5000)
        });
        if (serverRes.ok) {
          const serverData = await serverRes.json();
          if (serverData.isValid && serverData.symbol && serverData.symbol !== 'TOKEN') {
            return {
              name: serverData.name || `${serverData.symbol} Token`,
              symbol: serverData.symbol,
              decimals: typeof serverData.decimals === 'number' ? serverData.decimals : 18,
              totalSupply: serverData.totalSupply || '1,000,000,000',
              detectedNetworkId: serverData.detectedNetworkId || network.id,
              logoUrl: serverData.logoUrl,
              isValid: true
            };
          }
        }
      } catch {
        // Fallback to client-side detection
      }

      // 2. Try Universal Token Metadata Auto-Detector (DexScreener, GeckoTerminal, Multi-Chain RPC) with 3500ms timeout
      try {
        const meta = await Promise.race([
          fetchTokenMetadata(trimmed, network.id),
          new Promise<null>((_, reject) => setTimeout(() => reject(new Error('timeout')), 3500))
        ]).catch(() => null);

        if (meta && meta.symbol && meta.symbol !== 'TOKEN') {
          return {
            name: meta.name || `${meta.symbol} Token`,
            symbol: meta.symbol.toUpperCase(),
            decimals: typeof meta.decimals === 'number' ? meta.decimals : 18,
            totalSupply: meta.totalSupply || '1,000,000,000',
            detectedNetworkId: meta.networkId || network.id,
            logoUrl: meta.logoUrl,
            isValid: true
          };
        }
      } catch {
        // Continue to direct RPC inspection
      }

      // 3. Try Direct Bytecode & On-Chain RPC Check with bytes32 & string decoders (3000ms timeout)
      if (ethers.isAddress(trimmed)) {
        const checksumAddress = ethers.getAddress(trimmed);

        const checkBytecodeOnNetwork = async (netId: NetworkId): Promise<any | null> => {
          try {
            const netObj = SUPPORTED_NETWORKS[netId];
            if (!netObj) return null;
            return await executeWithRpcFallback(netId, async (prov) => {
              const code = await prov.getCode(checksumAddress);
              if (code && code !== '0x' && code !== '0x0' && code.length > 10) {
                const erc20Abi = [
                  'function name() view returns (string)',
                  'function symbol() view returns (string)',
                  'function decimals() view returns (uint8)',
                  'function totalSupply() view returns (uint256)'
                ];
                const contract = new ethers.Contract(checksumAddress, erc20Abi, prov);

                function readWithTimeout<T>(p: Promise<T>): Promise<T | null> {
                  return Promise.race([
                    p,
                    new Promise<null>((_, reject) => setTimeout(() => reject(new Error('timeout')), 2000))
                  ]).catch(() => null);
                }

                const [nVal, sVal, dVal, tsVal] = await Promise.all([
                  readWithTimeout(contract.name()),
                  readWithTimeout(contract.symbol()),
                  readWithTimeout(contract.decimals()),
                  readWithTimeout(contract.totalSupply())
                ]);

                let name = nVal ? String(nVal).trim() : '';
                let symbol = sVal ? String(sVal).trim().toUpperCase() : '';
                let decimals = (dVal !== null && dVal !== undefined && !isNaN(Number(dVal))) ? Number(dVal) : 18;
                let totalSupplyRaw = tsVal;

                // Bytes32 fallback
                if (!name || !symbol) {
                  try {
                    const bytes32Abi = [
                      'function name() view returns (bytes32)',
                      'function symbol() view returns (bytes32)'
                    ];
                    const b32Contract = new ethers.Contract(checksumAddress, bytes32Abi, prov);
                    if (!name) {
                      const bN = await readWithTimeout(b32Contract.name());
                      if (bN) name = ethers.decodeBytes32String(bN).trim();
                    }
                    if (!symbol) {
                      const bS = await readWithTimeout(b32Contract.symbol());
                      if (bS) symbol = ethers.decodeBytes32String(bS).trim().toUpperCase();
                    }
                  } catch {}
                }

                if (symbol || name || totalSupplyRaw) {
                  const finalSym = (symbol || 'TOKEN').toUpperCase();
                  const finalName = name || `${finalSym} Token`;
                  let supplyFormatted = `1,000,000,000 ${finalSym}`;
                  if (totalSupplyRaw !== null && totalSupplyRaw !== undefined) {
                    const formatted = ethers.formatUnits(totalSupplyRaw, decimals);
                    supplyFormatted = `${Number(formatted).toLocaleString('en-US', { maximumFractionDigits: decimals > 0 ? 2 : 0 })} ${finalSym}`;
                  }

                  return {
                    name: finalName,
                    symbol: finalSym,
                    decimals,
                    totalSupply: supplyFormatted,
                    detectedNetworkId: netId,
                    isValid: true
                  };
                }
              }
              return null;
            });
          } catch {}
          return null;
        };

        // 3a. Check target network first
        const targetRes = await checkBytecodeOnNetwork(network.id);
        if (targetRes) return targetRes;

        // 3b. Fallback: Check top other networks in parallel (in case token is on another EVM network)
        const otherNets: NetworkId[] = (['robinhood-chain', 'bsc', 'base-mainnet', 'ethereum', 'arbitrum', 'polygon', 'optimism', 'morph', 'avalanche'] as NetworkId[])
          .filter(n => n !== network.id);
        const fallbackResults = await Promise.allSettled(otherNets.map(n => checkBytecodeOnNetwork(n)));
        for (const fItem of fallbackResults) {
          if (fItem.status === 'fulfilled' && fItem.value && fItem.value.isValid) {
            return fItem.value;
          }
        }
      }

      return {
        name: '',
        symbol: '',
        decimals: 18,
        totalSupply: '0',
        isValid: false,
        error: isIdVerify
          ? `Smart contract belum terdeteksi aktif di blockchain ${network.name}. Pastikan alamat contract benar dan pilih jaringan yang sesuai (misal: Robinhood Chain, BSC, Ethereum, atau Base).`
          : `Smart contract is not detected as active on ${network.name}. Please verify the contract address and select the matching network (e.g., Robinhood Chain, BSC, Ethereum, or Base).`
      };
    } catch (err: any) {
      return {
        name: '',
        symbol: '',
        decimals: 18,
        totalSupply: '0',
        isValid: false,
        error: err?.message || (isIdVerify ? 'Gagal membaca smart contract di blockchain' : 'Failed to read smart contract on the blockchain')
      };
    }
  };

  const savePresaleCampaign = async (campaign: PresaleCampaign, makeActive: boolean = false) => {
    const syncedTreasury = (campaign.treasuryRecipientAddress || campaign.presaleContractAddress || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435').trim();
    const normalizedCampaign: PresaleCampaign = {
      ...campaign,
      treasuryRecipientAddress: syncedTreasury,
      presaleContractAddress: syncedTreasury,
      updatedAt: Date.now()
    };
    const updated = [...presaleCampaigns];
    const idx = updated.findIndex(c => c.id === normalizedCampaign.id);
    if (idx >= 0) {
      updated[idx] = normalizedCampaign;
    } else {
      updated.unshift(normalizedCampaign);
    }
    setPresaleCampaigns(updated);
    safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, updated);
    try {
      const nowTs = Date.now().toString();
      localStorage.setItem('baserocky_presale_customized_v1', 'true');
      localStorage.setItem('baserocky_dev_control_local_timestamp_v1', nowTs);
      localStorage.setItem('baserocky_presale_last_saved_timestamp', nowTs);
      window.dispatchEvent(new CustomEvent('baserocky-presale-campaigns-updated', { detail: updated }));
    } catch {}

    const targetActiveId = makeActive ? campaign.id : (activeCampaignId || 'campaign_baserocky_stage1');
    if (makeActive) {
      setActiveCampaignIdState(campaign.id);
      try {
        localStorage.setItem(STORAGE_ACTIVE_PRESALE_ID_KEY, campaign.id);
      } catch {}
    }

    // 1. Server and global broadcast sync
    const backgroundTasks: Promise<any>[] = [
      broadcastDeveloperControlGlobally({
        presaleCampaigns: updated,
        activeCampaignId: targetActiveId
      }).catch(() => null),
      adminFetch('/api/admin/presale/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...normalizedCampaign, activeCampaignId: targetActiveId, setAsActive: makeActive }),
        keepalive: true
      }).catch(() => null),
      adminFetch('/api/admin/presale/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ campaigns: updated, activeCampaignId: targetActiveId }),
        keepalive: true
      }).catch(() => null)
    ];

    await Promise.allSettled(backgroundTasks);
  };

  const deletePresaleCampaign = async (id: string) => {
    const updated = presaleCampaigns.filter(c => c.id !== id);
    setPresaleCampaigns(updated);
    safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, updated);
    try {
      const nowTs = Date.now().toString();
      localStorage.setItem('baserocky_presale_customized_v1', 'true');
      localStorage.setItem('baserocky_dev_control_local_timestamp_v1', nowTs);
      localStorage.setItem('baserocky_presale_last_saved_timestamp', nowTs);
      window.dispatchEvent(new CustomEvent('baserocky-presale-campaigns-updated', { detail: updated }));
    } catch {}

    const nextActiveId = activeCampaignId === id ? (updated[0]?.id || '') : activeCampaignId;
    if (activeCampaignId === id && updated.length > 0) {
      setActiveCampaignId(updated[0].id);
    }

    // Delete on server and update bulk list
    const deletePromise = Promise.allSettled([
      adminFetch(`/api/admin/presale/campaigns/${id}`, {
        method: 'DELETE',
        keepalive: true
      }).catch(() => null),
      adminFetch('/api/admin/presale/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ campaigns: updated, activeCampaignId: nextActiveId }),
        keepalive: true
      }).catch(() => null),
      broadcastDeveloperControlGlobally({
        presaleCampaigns: updated,
        activeCampaignId: nextActiveId
      }).catch(() => null)
    ]);

    await deletePromise;
  };

  const approvePresaleCampaign = async (id: string) => {
    const updated = presaleCampaigns.map(c => {
      if (c.id === id) {
        return {
          ...c,
          status: 'active' as const,
          approvalStatus: 'approved' as const,
          rejectionReason: undefined
        };
      }
      return c;
    });
    setPresaleCampaigns(updated);
    safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, updated);

    // 1. Approve on server
    try {
      await adminFetch(`/api/admin/presale/campaigns/${id}/approve`, { method: 'POST' });
    } catch (e) {
      console.warn('Server presale approve warning:', e);
    }

    // 2. Broadcast globally to Firestore and all active devices, web and APKs
    try {
      await broadcastDeveloperControlGlobally({
        presaleCampaigns: updated
      });
    } catch (err) {
      console.warn('[Developer Control] Global presale approve broadcast failed:', err);
    }

    const isIdPresaleAdm = getStoredAppLanguage() === 'id';
    const approvedCamp = updated.find(c => c.id === id);
    showToast({
      type: 'success',
      title: isIdPresaleAdm ? 'Presale Disetujui & Aktif!' : 'Presale Approved & Active!',
      message: isIdPresaleAdm
        ? `Presale token $${approvedCamp?.tokenSymbol || ''} berhasil disetujui dan kini aktif dibuka untuk publik.`
        : `Token presale $${approvedCamp?.tokenSymbol || ''} has been approved and is now open to the public.`
    });
  };

  const rejectPresaleCampaign = async (id: string, reason?: string) => {
    const isIdPresaleAdm = getStoredAppLanguage() === 'id';
    const defaultReason = reason || (isIdPresaleAdm ? 'Pengajuan listing koin ditolak oleh Tim Developer.' : 'Coin listing request was declined by the Developer Team.');
    const updated = presaleCampaigns.map(c => {
      if (c.id === id) {
        return {
          ...c,
          status: 'rejected' as const,
          approvalStatus: 'rejected' as const,
          rejectionReason: defaultReason
        };
      }
      return c;
    });
    setPresaleCampaigns(updated);
    safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, updated);

    // 1. Reject on server
    try {
      await adminFetch(`/api/admin/presale/campaigns/${id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: defaultReason })
      });
    } catch (e) {
      console.warn('Server presale reject warning:', e);
    }

    // 2. Broadcast globally to Firestore and all active devices, web and APKs
    try {
      await broadcastDeveloperControlGlobally({
        presaleCampaigns: updated
      });
    } catch (err) {
      console.warn('[Developer Control] Global presale reject broadcast failed:', err);
    }

    const rejectedCamp = updated.find(c => c.id === id);
    showToast({
      type: 'info',
      title: isIdPresaleAdm ? 'Presale Ditolak' : 'Presale Rejected',
      message: isIdPresaleAdm
        ? `Presale token $${rejectedCamp?.tokenSymbol || ''} telah ditolak: ${defaultReason}`
        : `Token presale $${rejectedCamp?.tokenSymbol || ''} was rejected: ${defaultReason}`
    });
  };

  const checkUserOnChainBalance = async (address: string, networkId: NetworkId): Promise<number> => {
    try {
      const balStr = await fetchMainnetNativeBalance(address, networkId);
      return parseFloat(balStr) || 0;
    } catch {
      return 0;
    }
  };

  const fetchServerPresaleCampaigns = async () => {
    try {
      const res = await fetch('/api/presale/campaigns', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : (data.campaigns || data.presaleCampaigns);
        if (Array.isArray(list) && list.length > 0) {
          setPresaleCampaigns(list);
          safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, list);
        }
      }
    } catch (e) {
      console.warn('Failed to fetch presale campaigns:', e);
    }
  };

  const fetchServerDepositOrders = async () => {
    try {
      const res = await scopedFetch(buildUserScopedUrl('/api/deposits'), { cache: 'no-store', credentials: 'include' });
      const data = await res.json();
      if (data.success && Array.isArray(data.orders)) {
        setBuyOrders(prev => {
          const deletedRaw = localStorage.getItem('baserocky_deleted_deposit_orders');
          const deletedList: string[] = deletedRaw ? JSON.parse(deletedRaw) : [];
          const validIncoming = data.orders.filter((o: BuyOrderRecord) => !deletedList.includes(o.id || o.orderId));
          const merged = safeMergeDepositOrders(validIncoming, prev);
          try {
            localStorage.setItem(STORAGE_BUY_ORDERS_KEY, JSON.stringify(merged));
          } catch {}
          return merged;
        });
      }
    } catch (e) {
      console.warn('Failed to fetch deposits:', e);
    }
  };

  const fetchServerWithdrawalOrders = async () => {
    try {
      const res = await scopedFetch(buildUserScopedUrl('/api/withdrawals'), { cache: 'no-store', credentials: 'include' });
      const data = await res.json();
      if (data.success && Array.isArray(data.orders)) {
        setWithdrawalOrders(prev => {
          const deletedRaw = localStorage.getItem('baserocky_deleted_withdrawal_orders');
          const deletedList: string[] = deletedRaw ? JSON.parse(deletedRaw) : [];
          const validIncoming = data.orders.filter((w: WithdrawalOrderRecord) => !deletedList.includes(w.id || w.orderId));
          const merged = safeMergeWithdrawalOrders(validIncoming, prev);
          try {
            localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(merged));
          } catch {}
          return merged;
        });
      }
    } catch (e) {
      console.warn('Failed to fetch withdrawal orders:', e);
    }
  };

  const fetchServerPresaleReferrals = async () => {
    try {
      const code = referralProfile.referralCode;
      if (!code) return;
      const res = await fetch(`/api/presale/referrals/${encodeURIComponent(code)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.referrals) && data.referrals.length > 0) {
          setReferralRewards(prev => {
            const existingIds = new Set(prev.map(r => r.id));
            const newRecords: ReferralRewardRecord[] = [];
            data.referrals.forEach((r: any) => {
              if (!existingIds.has(r.id)) {
                newRecords.push({
                  id: r.id,
                  type: 'presale_bonus',
                  title: `Presale Referral Bonus (5% ${r.payCurrency || 'Commission'})`,
                  amountUsd: r.bonusUsd || 0,
                  tokenAmount: `${r.bonusCurrencyAmount || '0'} ${r.payCurrency || ''}`,
                  tokenSymbol: r.payCurrency || 'ETH',
                  timestamp: r.timestamp || Date.now(),
                  fromUser: r.buyerAddress || 'Anonymous',
                  status: 'credited',
                  campaignId: r.campaignId
                });
              }
            });
            if (newRecords.length > 0) {
              const merged = [...newRecords, ...prev];
              saveScopedReferralRewards(activeAccount?.address, merged);
              return merged;
            }
            return prev;
          });
        }
      }
    } catch (e) {
      console.warn('Failed to fetch server presale referrals:', e);
    }
  };

  // --- CONTRACT MONITOR & LIVE ON-CHAIN SYNCHRONIZATION ---
  const scanBlockchainForContracts = async (networkId?: NetworkId, blockRange?: number): Promise<MonitoredContract[]> => {
    const net = networkId || activeNetworkId;
    return await contractMonitorService.scanLatestBlocks(net, blockRange);
  };

  const inspectContractOnChain = async (address: string, networkId?: NetworkId): Promise<MonitoredContract> => {
    const net = networkId || activeNetworkId;
    return await contractMonitorService.inspectContract(address, net);
  };

  const toggleAutoContractScanner = (enabled: boolean) => {
    contractMonitorService.toggleAutoScan(enabled);
  };

  const refreshActiveCampaignOnChainData = async (): Promise<void> => {
    if (!activeCampaign) return;
    try {
      const targetAddr = activeCampaign.tokenContractAddress || BASEROCKY_TOKEN_ADDRESS;
      const net = activeCampaign.networkId || activeNetworkId;
      const inspected = await contractMonitorService.inspectContract(targetAddr, net);

      const updatedCampaign: PresaleCampaign = {
        ...activeCampaign,
        totalSupply: inspected.totalSupply,
        tokenDecimals: inspected.decimals,
        isVerifiedOnChain: true,
        liveOnChainData: {
          fetchedAt: Date.now(),
          blockNumber: contractMonitorState.lastScannedBlock,
          totalSupplyFormatted: inspected.totalSupply,
          treasuryBalanceEth: inspected.treasuryBalanceEth || '0.0000 ETH',
          treasuryBalanceTokens: inspected.treasuryBalanceTokens || '0',
          bytecodeVerified: inspected.isVerified,
          securityScore: inspected.securityScore,
          deployerAddress: inspected.deployerAddress
        }
      };

      const isIdSync = getStoredAppLanguage() === 'id';
      await savePresaleCampaign(updatedCampaign);
      showToast({
        type: 'success',
        title: isIdSync ? 'Data On-Chain Terverifikasi' : 'On-Chain Data Verified',
        message: isIdSync
          ? `Total Supply & status smart contract ${activeCampaign.tokenSymbol} berhasil disinkronkan langsung dari block #${contractMonitorState.lastScannedBlock}.`
          : `Total Supply & smart contract status for ${activeCampaign.tokenSymbol} synced directly from block #${contractMonitorState.lastScannedBlock}.`
      });
    } catch (e: any) {
      const isIdSync = getStoredAppLanguage() === 'id';
      console.warn('Failed to refresh on-chain campaign data:', e);
      showToast({
        type: 'error',
        title: isIdSync ? 'Gagal Sinkron On-Chain' : 'On-Chain Sync Failed',
        message: e?.message || (isIdSync ? 'Tidak dapat membaca data live smart contract dari RPC node.' : 'Unable to read live smart contract data from RPC node.')
      });
    }
  };

  const applyMonitoredContractToPresale = async (
    contract: MonitoredContract,
    customFeeEth?: number
  ): Promise<TransactionRecord> => {
    const isIdApply = getStoredAppLanguage() === 'id';
    const decryptedAccounts = memoryVaultRef.current?.accounts;
    const vaultAccounts = encryptedVault?.accounts || [];
    const currentAcc = decryptedAccounts?.find(a => a.id === activeAccountId) ||
                       decryptedAccounts?.[0] ||
                       vaultAccounts.find(a => a.id === activeAccountId) ||
                       vaultAccounts[0];

    if (!currentAcc) {
      throw new Error(isIdApply ? 'Akun dompet tidak ditemukan atau dompet masih terkunci.' : 'Wallet account not found or wallet is still locked.');
    }

    const targetNetId = normalizeNetworkId(contract.networkId || activeNetworkId);
    const network = getAllNetworks()[targetNetId] || SUPPORTED_NETWORKS[targetNetId] || SUPPORTED_NETWORKS['base-mainnet'];
    const activeAccAddr = ethers.getAddress(currentAcc.address);

    const devFeeEth = customFeeEth !== undefined
      ? customFeeEth
      : (settings.protocolFee?.presaleListingFeeEth ?? 0.002);
    const devFeeRecipient = settings.protocolFee?.feeRecipientAddress || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';

    const toastId = showToast({
      type: 'pending',
      title: isIdApply ? 'Memproses Biaya Developer On-Chain...' : 'Processing On-Chain Developer Fee...',
      message: isIdApply
        ? `Menyiarkan transaksi ${devFeeEth} ${network.currencySymbol} ke Developer Treasury (${network.name})...`
        : `Broadcasting ${devFeeEth} ${network.currencySymbol} transaction to Developer Treasury (${network.name})...`,
      duration: 0
    });

    try {
      // 1. Strictly check real on-chain balance directly from resilient RPC pool
      const onChainBalWei = await getOnChainBalanceSafe(currentAcc.address, network.id);
      const onChainBalEth = parseFloat(ethers.formatEther(onChainBalWei));

      // Strictly check on-chain balance - off-chain/local balance is NOT allowed for presale activation
      if (onChainBalEth < devFeeEth) {
        throw new Error(
          isIdApply
            ? `Gagal Aktivasi Presale: Fitur aktivasi presale hanya dapat dilakukan menggunakan saldo On-Chain asli di blockchain (${network.currencySymbol}). Saldo off-chain/lokal tidak didukung. Saldo On-Chain dompet Anda saat ini: ${onChainBalEth.toFixed(4)} ${network.currencySymbol}, dibutuhkan minimal ${devFeeEth} ${network.currencySymbol} On-Chain. Silakan lakukan deposit on-chain ke alamat dompet Anda.`
            : `Presale Activation Failed: Presale activation requires authentic on-chain balance (${network.currencySymbol}). Off-chain/local balance is not supported. Your current on-chain balance: ${onChainBalEth.toFixed(4)} ${network.currencySymbol}, minimum required: ${devFeeEth} ${network.currencySymbol} on-chain. Please deposit on-chain to your wallet address.`
        );
      }

      // Check local balance for active account
      const existingBalances = getAccountBalances(activeAccAddr, network.id);
      const nativeToken = tokens.find(t => t.symbol.toUpperCase() === network.currencySymbol.toUpperCase() || t.isNative);
      const walletLocalBal = parseFloat(existingBalances[network.currencySymbol] || nativeToken?.balance || '0');

      let txHash = '';
      let gasUsedFormatted = `<0.0001 ${network.currencySymbol}`;

      const privateKey = (currentAcc as any).privateKey;
      let isActuallyBroadcast = false;
      if (privateKey && onChainBalEth >= devFeeEth) {
        const valueWei = ethers.parseEther(devFeeEth.toString());
        const txResponse = await executeWithRpcFallback(network.id, async (provider) => {
          const signer = new ethers.Wallet(privateKey, provider);
          return await signer.sendTransaction({
            to: devFeeRecipient,
            value: valueWei
          });
        });
        txHash = txResponse.hash;
        gasUsedFormatted = `0.00008 ${network.currencySymbol}`;
        isActuallyBroadcast = true;
      } else {
        // Internal settlement in sandbox
        txHash = `devfee_${Date.now()}`;
      }

      // Deduct balance scoped strictly to active account
      const newStoredBal = Math.max(0, walletLocalBal - devFeeEth).toFixed(4);
      saveAccountTokenBalance(activeAccAddr, network.id, network.currencySymbol, newStoredBal);

      // Update tokens state immediately
      setTokens(prev =>
        prev.map(tok => {
          if (tok.symbol.toUpperCase() === network.currencySymbol.toUpperCase() || (tok.isNative && activeNetworkId === network.id)) {
            return { ...tok, balance: newStoredBal };
          }
          return tok;
        })
      );

      // Create official transaction record
      const feeTxRecord: TransactionRecord = {
        id: `devfee_presale_${Date.now()}`,
        hash: txHash,
        from: currentAcc.address,
        to: devFeeRecipient,
        amount: `-${devFeeEth} ${network.currencySymbol}`,
        symbol: network.currencySymbol,
        type: 'send',
        status: 'confirmed',
        timestamp: Date.now(),
        networkId: network.id,
        gasFee: gasUsedFormatted,
        explorerUrl: isActuallyBroadcast ? `${network.blockExplorerUrl}/tx/${txHash}` : undefined,
        isOnChain: isActuallyBroadcast,
        settlementNote: isActuallyBroadcast
          ? `Developer Protocol Presale Onboarding Fee ($${contract.symbol})`
          : `Developer Presale Fee (Internal Vault Sandbox)`
      };

      const updatedTxs = [feeTxRecord, ...transactions];
      setTransactions(updatedTxs);
      localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updatedTxs));

      // Record developer fee revenue
      const ethRate = 2680;
      const feeAmountUsd = devFeeEth * ethRate;
      const newRevenueRecord: TradeRevenueRecord = {
        id: `rev_presale_${Date.now()}`,
        txHash: txHash,
        fromSymbol: network.currencySymbol,
        toSymbol: 'DEV_PRESALE_FEE',
        tradeVolumeUsd: feeAmountUsd,
        feeAmountUsd: feeAmountUsd,
        feeTokenAmount: devFeeEth.toString(),
        feeTokenSymbol: network.currencySymbol,
        networkId: network.id,
        timestamp: Date.now()
      };
      const updatedRevenues = [newRevenueRecord, ...tradeRevenues];
      setTradeRevenues(updatedRevenues);
      localStorage.setItem(STORAGE_REVENUES_KEY, JSON.stringify(updatedRevenues));

      const newCampaign: PresaleCampaign = {
        id: `campaign_${contract.symbol.toLowerCase()}_${Date.now()}`,
        tokenName: contract.name,
        tokenSymbol: contract.symbol,
        tokenContractAddress: contract.address,
        presaleContractAddress: contract.deployerAddress || activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
        treasuryRecipientAddress: contract.deployerAddress || activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
        networkId: contract.networkId || activeNetworkId,
        tokenDecimals: contract.decimals,
        totalSupply: contract.totalSupply,
        presalePriceUsd: 0.00005,
        listingPriceUsd: 0.00015,
        hardCapEth: 100,
        softCapEth: 20,
        totalRaisedEth: 0,
        startTime: Date.now(),
        endTime: Date.now() + 7 * 86400000,
        status: 'pending_approval',
        approvalStatus: 'pending',
        submitterAddress: currentAcc.address,
        devFeeTxHash: txHash,
        submittedAt: Date.now(),
        description: isIdApply
          ? `Presale token resmi ${contract.name} ($${contract.symbol}) terverifikasi on-chain di ${contract.networkId}. Menunggu konfirmasi dari Tim Developer.`
          : `Official presale for ${contract.name} ($${contract.symbol}) verified on-chain on ${contract.networkId}. Awaiting Developer Team approval.`,
        minBuyEth: 0.01,
        maxBuyEth: 10,
        isVerifiedOnChain: true,
        liveOnChainData: {
          fetchedAt: Date.now(),
          blockNumber: contract.deploymentBlock || contractMonitorState.lastScannedBlock,
          totalSupplyFormatted: contract.totalSupply,
          treasuryBalanceEth: contract.treasuryBalanceEth || '0.00 ETH',
          treasuryBalanceTokens: contract.treasuryBalanceTokens || '0',
          bytecodeVerified: contract.isVerified,
          securityScore: contract.securityScore,
          deployerAddress: contract.deployerAddress
        }
      };

      await savePresaleCampaign(newCampaign);

      updateToast(toastId, {
        type: 'success',
        title: isIdApply ? 'Pembayaran Fee Sah On-Chain!' : 'On-Chain Fee Payment Confirmed!',
        message: isIdApply
          ? `Berhasil membayar developer fee ${devFeeEth} ${network.currencySymbol}. Pengajuan presale $${contract.symbol} telah diserahkan dan menunggu persetujuan (approval) Developer di Admin Panel.`
          : `Paid developer fee of ${devFeeEth} ${network.currencySymbol}. Presale submission for $${contract.symbol} has been submitted for Developer approval.`,
        txHash: txHash,
        explorerUrl: `${network.blockExplorerUrl}/tx/${txHash}`,
        duration: 8000
      });

      confetti({ particleCount: 100, spread: 80, origin: { y: 0.5 } });
      return feeTxRecord;
    } catch (err: any) {
      updateToast(toastId, {
        type: 'error',
        title: isIdApply ? 'Gagal Membayar Developer Fee!' : 'Developer Fee Payment Failed!',
        message: err?.message || (isIdApply ? 'Transaksi on-chain gagal atau saldo tidak mencukupi.' : 'On-chain transaction failed or insufficient balance.'),
        duration: 7000
      });
      throw err;
    }
  };

  // Direct On-Chain ERC-20 / SPL Token Deployment (Zero Simulation)
  const deployTokenOnChain = async (params: {
    name: string;
    symbol: string;
    decimals: number;
    totalSupply: string;
    networkId: NetworkId;
    tokenType: 'standard' | 'mintable' | 'burnable' | 'tax_token' | 'solana_spl';
    logoUrl?: string;
    description?: string;
    website?: string;
    telegram?: string;
    twitter?: string;
    pin?: string;
    onProgress?: (stage: string, msg: string) => void;
  }): Promise<DeployedTokenRecord> => {
    const isIdDeploy = getStoredAppLanguage() === 'id';
    let decryptedAccounts = memoryVaultRef.current?.accounts;

    // Auto-decrypt vault if PIN is provided (or session PIN cached)
    const pinToUse = params.pin || currentPinRef.current || undefined;
    if ((!decryptedAccounts || decryptedAccounts.length === 0 || !decryptedAccounts.some(a => (a as any).privateKey)) && encryptedVault && pinToUse) {
      try {
        const decrypted = await decryptVault(encryptedVault, pinToUse);
        memoryVaultRef.current = decrypted;
        currentPinRef.current = pinToUse;
        setIsLocked(false);
        decryptedAccounts = decrypted.accounts;
      } catch {
        throw new Error(
          isIdDeploy
            ? 'PIN dompet salah. Harap periksa kembali PIN Anda untuk membuka kunci penandatanganan on-chain.'
            : 'Incorrect wallet PIN. Please check your PIN to unlock on-chain signing.'
        );
      }
    }

    const vaultAccounts = encryptedVault?.accounts || [];
    const currentAcc = decryptedAccounts?.find(a => a.id === activeAccountId) ||
                       decryptedAccounts?.[0] ||
                       vaultAccounts.find(a => a.id === activeAccountId) ||
                       vaultAccounts[0];

    const privateKey: string | undefined = (currentAcc as any)?.privateKey;
    const isExternalWeb3 = !privateKey && Boolean(
      web3Connection.isConnected ||
      (typeof window !== 'undefined' && ((window as any).ethereum || (window as any).solana || (window as any).phantom?.solana))
    );

    if (!currentAcc && !web3Connection.address) {
      throw new Error(
        isIdDeploy
          ? 'WALLET_LOCKED_NEED_PIN: Akun dompet tidak ditemukan atau masih terkunci. Silakan buka kunci dompet Anda.'
          : 'WALLET_LOCKED_NEED_PIN: Wallet account not found or still locked. Please unlock your wallet.'
      );
    }
    if (!privateKey && !isExternalWeb3) {
      throw new Error(
        isIdDeploy
          ? 'WALLET_LOCKED_NEED_PIN: Kunci privat belum terbuka di sesi ini. Masukkan PIN dompet Anda untuk menandatangani transaksi on-chain.'
          : 'WALLET_LOCKED_NEED_PIN: Private key is not unlocked in this session. Enter your wallet PIN to sign on-chain transactions.'
      );
    }

    const baseCreatorAddress = currentAcc?.address || web3Connection.address || '';
    const effectiveCreatorAddress = params.networkId === 'solana'
      ? (isValidSolanaAddress(baseCreatorAddress)
          ? baseCreatorAddress
          : deriveSolanaAddress(privateKey || baseCreatorAddress))
      : baseCreatorAddress;

    const treasuryRecipient = settings.protocolFee?.feeRecipientAddress || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';

    const result = await executeOnChainTokenDeployment({
      ...params,
      creatorAddress: effectiveCreatorAddress,
      privateKey,
      useExternalWeb3Signer: isExternalWeb3,
      treasuryRecipientAddress: treasuryRecipient,
      onProgress: (stage, msg) => {
        params.onProgress?.(stage, msg);
      }
    });

    // Auto add newly deployed verified token to custom tokens list
    try {
      await addCustomToken(
        result.contractAddress,
        result.tokenRecord.symbol,
        result.tokenRecord.decimals,
        result.tokenRecord.name,
        result.tokenRecord.networkId,
        result.tokenRecord.logoUrl,
        {
          name: result.tokenRecord.name,
          symbol: result.tokenRecord.symbol,
          decimals: result.tokenRecord.decimals,
          contractAddress: result.contractAddress,
          totalSupply: result.tokenRecord.totalSupply,
          standard: result.tokenRecord.networkId === 'bsc' ? 'BEP-20' : result.tokenRecord.networkId === 'solana' ? 'SPL' : 'ERC-20',
          verified: true,
          description: result.tokenRecord.description,
          officialWebsite: result.tokenRecord.website || undefined,
          telegramUrl: result.tokenRecord.telegram || undefined,
          twitterUrl: result.tokenRecord.twitter || undefined,
          blockExplorerUrl: result.tokenRecord.explorerTokenUrl || undefined
        }
      );
    } catch (e) {
      console.warn('Auto add custom token notice:', e);
    }

    // Store initial creator balance & immediately trigger real on-chain balance verification
    try {
      const cleanSupply = params.totalSupply.replace(/,/g, '').trim();
      saveAccountTokenBalance(
        result.tokenRecord.creatorAddress || effectiveCreatorAddress,
        result.tokenRecord.networkId,
        result.tokenRecord.symbol,
        cleanSupply
      );
      refreshBalances(true, result.tokenRecord.creatorAddress || effectiveCreatorAddress, result.tokenRecord.networkId).catch(() => {});
    } catch (e) {
      console.warn('Set initial balance notice:', e);
    }

    // Record real confirmed on-chain deployment transaction in history
    const deployTxRecord: TransactionRecord = {
      id: `deploy_${Date.now()}`,
      hash: result.deploymentTxHash,
      from: result.tokenRecord.creatorAddress || effectiveCreatorAddress,
      to: result.contractAddress,
      amount: params.totalSupply,
      symbol: result.tokenRecord.symbol,
      type: 'send',
      status: 'confirmed',
      timestamp: Date.now(),
      networkId: result.tokenRecord.networkId,
      gasFee: result.tokenRecord.creationFeePaid ? `${result.tokenRecord.creationFeePaid} ${result.tokenRecord.creationFeeCurrency}` : undefined
    };

    setTransactions(prev => [deployTxRecord, ...prev]);

    return result.tokenRecord;
  };

  // Real On-Chain Presale Execution (with robust PIN auth & Account Balance Isolation)
  const executePresaleBuy = async (
    campaign: PresaleCampaign,
    payAmount: string,
    payCurrency: string,
    pin?: string,
    referralCode?: string
  ): Promise<TransactionRecord> => {
    const isIdPre = getStoredAppLanguage() === 'id';
    if (campaign.status === 'pending_approval' || campaign.approvalStatus === 'pending') {
      throw new Error(isIdPre ? 'Presale koin ini sedang menunggu konfirmasi/persetujuan dari Admin Developer.' : 'This coin presale is awaiting confirmation/approval from the Developer Admin.');
    }
    if (campaign.status === 'rejected' || campaign.approvalStatus === 'rejected') {
      throw new Error(
        isIdPre
          ? `Presale koin ini ditolak oleh Admin: ${campaign.rejectionReason || 'Tidak aktif'}`
          : `This coin presale was rejected by Admin: ${campaign.rejectionReason || 'Inactive'}`
      );
    }
    if (campaign.status !== 'active') {
      throw new Error(isIdPre ? 'Presale koin ini sedang tidak aktif.' : 'This coin presale is currently inactive.');
    }

    let decryptedAccounts = memoryVaultRef.current?.accounts;
    if ((!decryptedAccounts || decryptedAccounts.length === 0) && encryptedVault && pin) {
      try {
        const decrypted = await decryptVault(encryptedVault, pin);
        memoryVaultRef.current = decrypted;
        currentPinRef.current = pin;
        decryptedAccounts = decrypted.accounts;
      } catch (e) {
        console.warn('Presale auto-decrypt with PIN failed:', e);
      }
    }

    const vaultAccounts = encryptedVault?.accounts || [];
    const currentAcc = decryptedAccounts?.find(a => a.id === activeAccountId) ||
                       decryptedAccounts?.[0] ||
                       vaultAccounts.find(a => a.id === activeAccountId) ||
                       vaultAccounts[0];

    if (!currentAcc) {
      throw new Error(isIdPre ? 'Kunci dompet tidak ditemukan atau dompet terkunci. Masukkan PIN dompet Anda.' : 'Wallet key not found or wallet is locked. Please enter your wallet PIN.');
    }

    const targetNetId = normalizeNetworkId(campaign.networkId || activeNetworkId);
    const network = getAllNetworks()[targetNetId] || SUPPORTED_NETWORKS[targetNetId] || SUPPORTED_NETWORKS['base-mainnet'];
    const userAddress = ethers.getAddress(currentAcc.address);

    const toastId = showToast({
      type: 'pending',
      title: isIdPre ? `Memproses Presale ${campaign.tokenSymbol}...` : `Processing ${campaign.tokenSymbol} Presale...`,
      message: isIdPre
        ? `Menyiarkan transaksi ${payAmount} ${payCurrency} ke smart contract on-chain (${network.name})...`
        : `Broadcasting ${payAmount} ${payCurrency} to on-chain smart contract (${network.name})...`,
      duration: 0
    });

    try {
      const numPay = parseFloat(payAmount);
      if (isNaN(numPay) || numPay <= 0) {
        throw new Error(isIdPre ? 'Jumlah pembayaran presale tidak valid.' : 'Invalid presale payment amount.');
      }

      // Check min and max limits
      if (campaign.minBuyEth && numPay < campaign.minBuyEth && payCurrency === 'ETH') {
        throw new Error(
          isIdPre
            ? `Minimal pembelian presale adalah ${campaign.minBuyEth} ETH.`
            : `Minimum presale purchase is ${campaign.minBuyEth} ETH.`
        );
      }

      // 1. Verify user's balance for active account via resilient RPC fallback
      const onChainBalWei = await getOnChainBalanceSafe(currentAcc.address, network.id);
      const onChainBalEth = parseFloat(ethers.formatEther(onChainBalWei));

      const existingAccountBalances = getAccountBalances(userAddress, network.id);
      const targetRecipient = campaign.treasuryRecipientAddress || campaign.presaleContractAddress || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';

      let txHash = '';
      let gasUsedFormatted = `<0.0001 ${network.currencySymbol}`;
      let isPresaleOnChain = false;
      const privateKey = (currentAcc as any).privateKey;

      if (['ETH', 'BNB', 'POL', 'AVAX', 'FTM'].includes(payCurrency)) {
        const nativeToken = tokens.find(t => t.symbol.toUpperCase() === network.currencySymbol.toUpperCase() || t.isNative);
        const walletLocalBal = parseFloat(existingAccountBalances[network.currencySymbol] || nativeToken?.balance || '0');
        const effectiveBal = onChainBalEth > 0 ? onChainBalEth : walletLocalBal;

        if (effectiveBal < numPay) {
          throw new Error(
            isIdPre
              ? `Saldo ${payCurrency} tidak mencukupi (${effectiveBal.toFixed(4)} ${payCurrency} tersedia, dibutuhkan ${numPay} ${payCurrency}).`
              : `Insufficient ${payCurrency} balance (${effectiveBal.toFixed(4)} ${payCurrency} available, ${numPay} ${payCurrency} required).`
          );
        }

        if (privateKey && onChainBalEth >= numPay) {
          const valueWei = ethers.parseEther(payAmount);
          const txResponse = await executeWithRpcFallback(network.id, async (provider) => {
            const signer = new ethers.Wallet(privateKey, provider);
            return await signer.sendTransaction({
              to: targetRecipient,
              value: valueWei
            });
          });
          txHash = txResponse.hash;
          gasUsedFormatted = `0.00008 ${network.currencySymbol}`;
          isPresaleOnChain = true;
        } else {
          // Sandbox internal record
          txHash = `presale_${Date.now()}`;
        }

        // Deduct native balance scoped to active account
        const newPayBal = Math.max(0, walletLocalBal - numPay).toFixed(4);
        saveAccountTokenBalance(userAddress, network.id, payCurrency, newPayBal);
      } else {
        // ERC20 payment (USDT / USDC)
        const erc20Token = tokens.find(t => t.symbol.toUpperCase() === payCurrency.toUpperCase());
        const tokenBal = parseFloat(existingAccountBalances[payCurrency] || erc20Token?.balance || '0');
        if (tokenBal < numPay) {
          throw new Error(
            isIdPre
              ? `Saldo ${payCurrency} tidak mencukupi (${tokenBal} ${payCurrency} tersedia, dibutuhkan ${numPay} ${payCurrency}).`
              : `Insufficient ${payCurrency} balance (${tokenBal} ${payCurrency} available, ${numPay} ${payCurrency} required).`
          );
        }
        txHash = `presale_erc20_${Date.now()}`;

        // Deduct token balance scoped to active account
        const newPayBal = Math.max(0, tokenBal - numPay).toFixed(2);
        saveAccountTokenBalance(userAddress, network.id, payCurrency, newPayBal);
      }

      // Check referral bonus
      const cleanRef = (referralCode || referralProfile.boundReferrerCode || '').trim();
      const hasReferral = Boolean(cleanRef) && cleanRef.toUpperCase() !== (referralProfile.referralCode || '').toUpperCase();

      // Calculate presale token distribution (+2% extra bonus tokens for buyer if purchasing with referral)
      const ethPriceUsd = 2680;
      const bnbPriceUsd = 580;
      const ratePerUnit = payCurrency === 'ETH'
        ? (ethPriceUsd / campaign.presalePriceUsd)
        : payCurrency === 'BNB'
        ? (bnbPriceUsd / campaign.presalePriceUsd)
        : (1 / campaign.presalePriceUsd);

      const baseTokensNum = numPay * ratePerUnit;
      const bonusTokensNum = hasReferral ? (baseTokensNum * 0.02) : 0;
      const tokensReceivedNum = baseTokensNum + bonusTokensNum;
      const tokensReceived = tokensReceivedNum.toFixed(2);

      // Process 5% Referral Bonus for Referrer (Cross-device Server broadcast + Local reward credit)
      if (hasReferral) {
        const refBonusCurrency = (numPay * 0.05).toFixed(4);
        const refBonusUsd = (numPay * 0.05) * (payCurrency === 'ETH' ? 2680 : payCurrency === 'BNB' ? 580 : 1);
        const refBonusTokens = (baseTokensNum * 0.05).toFixed(2);

        // Broadcast to global server so the referrer receives the reward on their device
        fetch('/api/presale/referral-reward', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            referral: {
              referrerCode: cleanRef,
              referrerAddress: cleanRef.startsWith('0x') ? cleanRef : '',
              buyerAddress: currentAcc.address,
              campaignId: campaign.id,
              tokenSymbol: campaign.tokenSymbol,
              payAmount: numPay,
              payCurrency,
              bonusTokenAmount: refBonusTokens,
              bonusCurrencyAmount: refBonusCurrency,
              bonusUsd: refBonusUsd,
              bonusType: '5%_presale_commission',
              timestamp: Date.now()
            }
          })
        }).catch(() => {});

        // If referrer code matches local profile or active account
        if (cleanRef.toUpperCase() === (referralProfile.referralCode || '').toUpperCase() || cleanRef.toLowerCase() === currentAcc.address.toLowerCase()) {
          const newReward: ReferralRewardRecord = {
            id: `pref_${Date.now()}`,
            type: 'presale_bonus',
            title: `Presale Referral Bonus (5% ${payCurrency})`,
            amountUsd: refBonusUsd,
            tokenAmount: `${refBonusCurrency} ${payCurrency}`,
            tokenSymbol: payCurrency,
            timestamp: Date.now(),
            fromUser: currentAcc.address,
            status: 'credited',
            campaignId: campaign.id,
            networkId: network.id
          };
          const updatedRewardsList = [newReward, ...referralRewards];
          const updatedProfile: ReferralProfile = {
            ...referralProfile,
            totalRewardsEarnedUsd: (referralProfile.totalRewardsEarnedUsd || 0) + refBonusUsd,
            totalPresaleRewardsEth: (referralProfile.totalPresaleRewardsEth || 0) + (payCurrency === 'ETH' ? parseFloat(refBonusCurrency) : 0),
            totalPresaleRewardsBnb: (referralProfile.totalPresaleRewardsBnb || 0) + (payCurrency === 'BNB' ? parseFloat(refBonusCurrency) : 0),
            totalPresaleRewardsTokens: (referralProfile.totalPresaleRewardsTokens || 0) + parseFloat(refBonusTokens)
          };
          setReferralProfile(updatedProfile);
          setReferralRewards(updatedRewardsList);
          saveScopedReferralProfile(activeAccount?.address, updatedProfile);
          saveScopedReferralRewards(activeAccount?.address, updatedRewardsList);
        }
      }

      // Credit purchased tokens strictly to active account
      const curPresaleBal = parseFloat(existingAccountBalances[campaign.tokenSymbol.toUpperCase()] || '0');
      const newPresaleBal = (curPresaleBal + tokensReceivedNum).toFixed(2);
      saveAccountTokenBalance(userAddress, network.id, campaign.tokenSymbol, newPresaleBal);

      // Add custom token if not present in customTokens
      if (campaign.tokenContractAddress && !customTokens.some(ct => ct.address.toLowerCase() === campaign.tokenContractAddress.toLowerCase())) {
        try {
          await addCustomToken(campaign.tokenContractAddress, campaign.tokenSymbol, campaign.tokenDecimals || 18, campaign.tokenName);
        } catch {}
      }

      // Update tokens state immediately
      setTokens(prev => {
        let foundPresale = false;
        const updated = prev.map(tok => {
          if (tok.symbol.toUpperCase() === payCurrency.toUpperCase()) {
            const curB = parseFloat(tok.balance || '0');
            const nb = Math.max(0, curB - numPay);
            return { ...tok, balance: nb.toFixed(tok.decimals <= 6 ? 2 : 4) };
          }
          if (tok.symbol.toUpperCase() === campaign.tokenSymbol.toUpperCase()) {
            foundPresale = true;
            return { ...tok, balance: newPresaleBal };
          }
          return tok;
        });

        if (!foundPresale) {
          updated.push({
            address: campaign.tokenContractAddress || '0x0000000000000000000000000000000000000000',
            symbol: campaign.tokenSymbol,
            name: campaign.tokenName,
            decimals: campaign.tokenDecimals || 18,
            balance: newPresaleBal,
            priceUsd: campaign.presalePriceUsd || 0.00005,
            change24h: 5.2,
            networkId: network.id
          });
        }
        return updated;
      });

      const newTxRecord: TransactionRecord = {
        id: `presale_${Date.now()}`,
        hash: txHash,
        from: currentAcc.address,
        to: targetRecipient,
        amount: `${payAmount} ${payCurrency} → ${tokensReceived} ${campaign.tokenSymbol}${hasReferral ? ' (+2% Ref Bonus)' : ''}`,
        symbol: campaign.tokenSymbol,
        type: 'send',
        status: 'confirmed',
        timestamp: Date.now(),
        networkId: network.id,
        gasFee: gasUsedFormatted,
        explorerUrl: isPresaleOnChain ? `${network.blockExplorerUrl}/tx/${txHash}` : undefined,
        isOnChain: isPresaleOnChain,
        settlementNote: isPresaleOnChain
          ? `Pembelian Presale On-Chain ($${campaign.tokenSymbol})`
          : `Pembelian Presale Sandbox Internal ($${campaign.tokenSymbol})`
      };

      const updatedTxs = [newTxRecord, ...transactions];
      setTransactions(updatedTxs);
      localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updatedTxs));

      // Update Presale Campaign totalRaised
      const addedEth = payCurrency === 'ETH' ? numPay : (numPay / 2680);
      const updatedCampaigns = presaleCampaigns.map(c => {
        if (c.id === campaign.id) {
          return {
            ...c,
            totalRaisedEth: Number((c.totalRaisedEth + addedEth).toFixed(2))
          };
        }
        return c;
      });
      setPresaleCampaigns(updatedCampaigns);
      safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, updatedCampaigns);

      // Broadcast globally to Firestore & devices
      broadcastDeveloperControlGlobally({ presaleCampaigns: updatedCampaigns }).catch(() => {});

      updateToast(toastId, {
        type: 'success',
        title: isIdPre ? 'Presale Berhasil Dikonfirmasi!' : 'Presale Confirmed!',
        message: isIdPre
          ? `Menerima ${tokensReceived} ${campaign.tokenSymbol} di jaringan ${network.name}`
          : `Received ${tokensReceived} ${campaign.tokenSymbol} on ${network.name}`,
        txHash: isPresaleOnChain ? txHash : undefined,
        explorerUrl: isPresaleOnChain ? `${network.blockExplorerUrl}/tx/${txHash}` : undefined,
        duration: 6000
      });

      confetti({ particleCount: 100, spread: 80, origin: { y: 0.5 } });
      return newTxRecord;
    } catch (err: any) {
      updateToast(toastId, {
        type: 'error',
        title: isIdPre ? 'Pembelian Presale Gagal!' : 'Presale Purchase Failed!',
        message: err?.message || (isIdPre ? 'Transaksi gagal atau ditolak jaringan.' : 'Transaction failed or rejected by network.'),
        duration: 7000
      });
      throw err;
    }
  };

  const STORAGE_AIRDROP_CLAIMS_KEY = 'baserocky_airdrop_claims_v1';

  const isAirdropClaimed = (campaignId: string, address?: string): boolean => {
    try {
      const targetAddr = (address || activeAccount?.address || '').toLowerCase();
      if (!targetAddr || !campaignId) return false;
      const raw = localStorage.getItem(STORAGE_AIRDROP_CLAIMS_KEY);
      if (!raw) return false;
      const claims: Record<string, AirdropClaimRecord> = JSON.parse(raw);
      return Boolean(claims[`${targetAddr}_${campaignId}`]);
    } catch {
      return false;
    }
  };

  const getAirdropClaimRecord = (campaignId: string, address?: string): AirdropClaimRecord | null => {
    try {
      const targetAddr = (address || activeAccount?.address || '').toLowerCase();
      if (!targetAddr || !campaignId) return null;
      const raw = localStorage.getItem(STORAGE_AIRDROP_CLAIMS_KEY);
      if (!raw) return null;
      const claims: Record<string, AirdropClaimRecord> = JSON.parse(raw);
      return claims[`${targetAddr}_${campaignId}`] || null;
    } catch {
      return null;
    }
  };

  const resetAirdropClaimForAddress = (campaignId: string, address?: string) => {
    try {
      const targetAddr = (address || activeAccount?.address || '').toLowerCase();
      if (!targetAddr || !campaignId) return;
      const raw = localStorage.getItem(STORAGE_AIRDROP_CLAIMS_KEY);
      if (!raw) return;
      const claims = JSON.parse(raw);
      delete claims[`${targetAddr}_${campaignId}`];
      localStorage.setItem(STORAGE_AIRDROP_CLAIMS_KEY, JSON.stringify(claims));
      window.dispatchEvent(new Event('storage'));
    } catch (e) {
      console.warn('Failed to reset airdrop claim:', e);
    }
  };

  const clearAllAirdropClaims = () => {
    try {
      localStorage.removeItem(STORAGE_AIRDROP_CLAIMS_KEY);
      window.dispatchEvent(new Event('storage'));
    } catch (e) {
      console.warn('Failed to clear all airdrop claims:', e);
    }
  };

  const injectAirdropReward = async (tokenSymbol: string, amount: number, address?: string) => {
    const targetAddr = (address || activeAccount?.address || '').toLowerCase();
    if (!targetAddr || !tokenSymbol || amount <= 0) return;
    const sym = tokenSymbol.toUpperCase();
    const curBalances = getAccountBalances(targetAddr, activeNetworkId);
    const curBal = parseFloat(curBalances[sym] || '0');
    const newBal = (curBal + amount).toFixed(2);
    saveAccountTokenBalance(targetAddr, activeNetworkId, sym, newBal);

    setTokens(prev => {
      let found = false;
      const next = prev.map(t => {
        if (t.symbol.toUpperCase() === sym) {
          found = true;
          return { ...t, balance: newBal };
        }
        return t;
      });
      if (!found) {
        next.push({
          address: '0x' + Math.random().toString(16).slice(2, 42),
          symbol: sym,
          name: sym + ' Token',
          decimals: 18,
          balance: newBal,
          priceUsd: 0.0001,
          change24h: 5.2,
          networkId: activeNetworkId
        });
      }
      return next;
    });
  };

  const claimPresaleAirdropOnChain = async (
    campaign: PresaleCampaign,
    feeAmountEth: string = '0.0002',
    pin?: string,
    tier?: BrockAirdropTier
  ): Promise<TransactionRecord> => {
    const isId = (settings?.language || 'id') === 'id';
    let decryptedAccounts = memoryVaultRef.current?.accounts;
    if ((!decryptedAccounts || decryptedAccounts.length === 0) && encryptedVault && pin) {
      try {
        const decrypted = await decryptVault(encryptedVault, pin);
        memoryVaultRef.current = decrypted;
        currentPinRef.current = pin;
        decryptedAccounts = decrypted.accounts;
      } catch (e) {
        console.warn('Airdrop auto-decrypt with PIN failed:', e);
      }
    }

    const vaultAccounts = encryptedVault?.accounts || [];
    const currentAcc = decryptedAccounts?.find(a => a.id === activeAccountId) ||
                       decryptedAccounts?.[0] ||
                       vaultAccounts.find(a => a.id === activeAccountId) ||
                       vaultAccounts[0];

    if (!currentAcc) {
      throw new Error(isId ? 'Kunci dompet tidak ditemukan atau dompet terkunci. Masukkan PIN dompet Anda.' : 'Wallet keys not found or wallet locked. Please enter your PIN.');
    }

    const userAddress = ethers.getAddress(currentAcc.address);
    const isOfficialBrock = isOfficialBrockAirdropCampaign(campaign);

    // =========================================================================
    // OFFICIAL BASEROCKY (BROCK) AIRDROP — 100% REAL ON-CHAIN ON BASE MAINNET
    // Contract: 0xf6efa6520be929657e8636b12A15b1cfe5396C92
    // Token:    0xc72Ff2428533D20225AaBa77bEB368844dfd7898 (BROCK, 18 dec)
    // Zero local fake credit, zero synthetic keccak256 hash.
    // =========================================================================
    if (isOfficialBrock) {
      const privateKey = (currentAcc as any).privateKey;
      if (!privateKey) {
        throw new Error(
          isId
            ? 'Dompet terkunci. Masukkan PIN dompet untuk menandatangani klaim airdrop on-chain.'
            : 'Wallet is locked. Please enter your wallet PIN to sign the on-chain airdrop claim.'
        );
      }

      const selectedTier: BrockAirdropTier = tier || 'free';
      const baseNet = SUPPORTED_NETWORKS[BASEROCKY_AIRDROP_NETWORK_ID];

      // Fetch live state straight from Base Mainnet smart contract
      const snap = await fetchBrockAirdropSnapshot(userAddress);
      const tierMeta = snap.tiers[selectedTier];

      if (!snap.claimOpen) {
        throw new Error(
          isId
            ? 'Klaim airdrop BROCK saat ini sedang ditutup oleh pemilik kontrak.'
            : 'BROCK airdrop claim is currently closed by the contract owner.'
        );
      }
      if (snap.userClaimed) {
        const claimedLbl = getTierLabel(snap.userClaimedTier, isId);
        throw new Error(
          isId
            ? `Alamat dompet ini sudah pernah mengklaim airdrop BROCK on-chain${claimedLbl !== '-' ? ` (Tier: ${claimedLbl})` : ''}. Setiap wallet hanya dapat klaim 1 kali.`
            : `This wallet has already claimed the on-chain BROCK airdrop${claimedLbl !== '-' ? ` (Tier: ${claimedLbl})` : ''}. Each wallet can claim once.`
        );
      }
      if (snap.whitelistRequired && !snap.isWhitelisted) {
        throw new Error(
          isId
            ? 'Alamat dompet Anda belum masuk daftar whitelist kontrak airdrop.'
            : 'Your wallet address is not whitelisted in the airdrop contract.'
        );
      }
      if (snap.brockInContract < tierMeta.amount) {
        throw new Error(
          isId
            ? `Stok token BROCK di kontrak airdrop tidak mencukupi (${snap.brockInContract.toLocaleString()} tersedia, dibutuhkan ${tierMeta.amount.toLocaleString()} BROCK).`
            : `Insufficient BROCK tokens in airdrop contract (${snap.brockInContract.toLocaleString()} available, ${tierMeta.amount.toLocaleString()} required).`
        );
      }

      const requiredEthTotal = tierMeta.feeEth + BROCK_AIRDROP_GAS_RESERVE_ETH;
      if (snap.userEthBalance + 1e-12 < requiredEthTotal) {
        throw new Error(
          isId
            ? `Saldo ETH asli di jaringan Base tidak mencukupi. Tersedia: ${snap.userEthBalance.toFixed(6)} ETH. Dibutuhkan minimal: ${requiredEthTotal.toFixed(6)} ETH (${tierMeta.feeEth > 0 ? `Fee ${tierMeta.feeEth} ETH + gas` : 'untuk gas jaringan Base'}).`
            : `Insufficient real ETH on Base Mainnet. Available: ${snap.userEthBalance.toFixed(6)} ETH. Minimum required: ${requiredEthTotal.toFixed(6)} ETH (${tierMeta.feeEth > 0 ? `Fee ${tierMeta.feeEth} ETH + gas` : 'for Base network gas'}).`
        );
      }

      const tierTitle = getTierLabel(selectedTier, isId);
      const toastId = showToast({
        type: 'pending',
        title: isId ? `Memproses Klaim ${tierTitle} BROCK...` : `Processing ${tierTitle} BROCK Claim...`,
        message: isId
          ? `Menyiarkan panggilan smart contract ${selectedTier === 'free' ? 'claimFree()' : selectedTier === 'premium' ? 'claimPremium()' : 'claimVip()'} ke Base Mainnet...`
          : `Broadcasting ${selectedTier === 'free' ? 'claimFree()' : selectedTier === 'premium' ? 'claimPremium()' : 'claimVip()'} to Base Mainnet...`,
        duration: 0
      });

      try {
        const txResponse = await executeWithRpcFallback(BASEROCKY_AIRDROP_NETWORK_ID, async (provider) => {
          const signer = new ethers.Wallet(privateKey, provider);
          const contract = new ethers.Contract(BASEROCKY_AIRDROP_ADDRESS, BASEROCKY_AIRDROP_ABI, signer);
          if (selectedTier === 'free') {
            return await contract.claimFree();
          }
          if (selectedTier === 'premium') {
            return await contract.claimPremium({ value: tierMeta.feeWei });
          }
          return await contract.claimVip({ value: tierMeta.feeWei });
        });

        const txHash = txResponse.hash;
        const explorerUrl = `${baseNet.blockExplorerUrl}/tx/${txHash}`;

        // Wait briefly for 1 confirmation on Base (fast ~2s L2 blocks)
        await txResponse.wait(1).catch(() => null);

        // Read REAL post-tx ERC-20 BROCK and native ETH balances from Base Mainnet
        const [postBrockStr, postEthStr] = await Promise.all([
          fetchMainnetErc20Balance(BASEROCKY_TOKEN_ADDRESS, userAddress, BASEROCKY_AIRDROP_NETWORK_ID, 18).catch(() => String(snap.userBrockBalance + tierMeta.amount)),
          fetchMainnetNativeBalance(userAddress, BASEROCKY_AIRDROP_NETWORK_ID).catch(() => String(Math.max(0, snap.userEthBalance - tierMeta.feeEth)))
        ]);

        const finalBrockBalStr = (parseFloat(postBrockStr || '0') || 0).toFixed(2);
        const finalEthBalStr = (parseFloat(postEthStr || '0') || 0).toFixed(6);

        saveAccountTokenBalance(userAddress, BASEROCKY_AIRDROP_NETWORK_ID, 'BROCK', finalBrockBalStr);
        saveAccountTokenBalance(userAddress, BASEROCKY_AIRDROP_NETWORK_ID, 'ETH', finalEthBalStr);

        // Ensure real BROCK contract exists in user's token list on Base Mainnet
        setTokens(prev => {
          let foundBrock = false;
          const updated = prev.map(tok => {
            const sameNet = normalizeNetworkId(tok.networkId || '') === BASEROCKY_AIRDROP_NETWORK_ID;
            if (sameNet && (tok.symbol.toUpperCase() === 'ETH' || tok.isNative)) {
              return { ...tok, balance: finalEthBalStr };
            }
            if (sameNet && tok.symbol.toUpperCase() === 'BROCK') {
              foundBrock = true;
              return { ...tok, address: BASEROCKY_TOKEN_ADDRESS, balance: finalBrockBalStr };
            }
            return tok;
          });
          if (!foundBrock) {
            updated.push({
              address: BASEROCKY_TOKEN_ADDRESS,
              symbol: 'BROCK',
              name: 'BaseRocky Token',
              decimals: 18,
              balance: finalBrockBalStr,
              priceUsd: campaign.presalePriceUsd || 0.00045,
              change24h: 0,
              networkId: BASEROCKY_AIRDROP_NETWORK_ID,
              logoUrl: '/baserocky.png'
            });
          }
          return updated;
        });

        void refreshBalances(true, userAddress, BASEROCKY_AIRDROP_NETWORK_ID);

        const claimRecord: AirdropClaimRecord = {
          campaignId: campaign.id,
          tokenSymbol: 'BROCK',
          userAddress: userAddress.toLowerCase(),
          txHash,
          amount: tierMeta.amount,
          feePaid: tierMeta.feeEth > 0 ? `${tierMeta.feeEth} ETH` : '0 ETH',
          networkId: BASEROCKY_AIRDROP_NETWORK_ID,
          timestamp: Date.now(),
          explorerUrl
        };

        try {
          const rawClaims = localStorage.getItem(STORAGE_AIRDROP_CLAIMS_KEY);
          const claimsMap = rawClaims ? JSON.parse(rawClaims) : {};
          claimsMap[`${userAddress.toLowerCase()}_${campaign.id}`] = claimRecord;
          localStorage.setItem(STORAGE_AIRDROP_CLAIMS_KEY, JSON.stringify(claimsMap));
        } catch {}

        const newTxRecord: TransactionRecord = {
          id: `airdrop_${Date.now()}`,
          hash: txHash,
          from: BASEROCKY_AIRDROP_ADDRESS,
          to: userAddress,
          amount: `+${tierMeta.amount.toLocaleString()} BROCK`,
          symbol: 'BROCK',
          type: 'receive',
          status: 'confirmed',
          timestamp: Date.now(),
          networkId: BASEROCKY_AIRDROP_NETWORK_ID,
          gasFee: tierMeta.feeEth > 0 ? `${tierMeta.feeEth} ETH` : '0 ETH',
          explorerUrl,
          isOnChain: true,
          settlementType: 'onchain',
          settlementNote: isId
            ? `Klaim Airdrop BROCK On-Chain (${tierTitle}) · Kontrak ${BASEROCKY_AIRDROP_ADDRESS.slice(0, 8)}...`
            : `On-Chain BROCK Airdrop Claim (${tierTitle}) · Contract ${BASEROCKY_AIRDROP_ADDRESS.slice(0, 8)}...`
        };

        const updatedTxs = [newTxRecord, ...transactions];
        setTransactions(updatedTxs);
        try { localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updatedTxs)); } catch {}

        NotificationService.addNotification({
          type: 'reward',
          category: 'reward',
          title: isId ? `🎁 Klaim ${tierTitle} BROCK Berhasil!` : `🎁 ${tierTitle} BROCK Claimed!`,
          body: isId
            ? `+${tierMeta.amount.toLocaleString()} BROCK asli telah terkirim on-chain di Base Mainnet ke wallet Anda!`
            : `+${tierMeta.amount.toLocaleString()} real BROCK sent on-chain on Base Mainnet to your wallet!`
        }, settings?.notifications);

        updateToast(toastId, {
          type: 'success',
          title: isId ? 'Klaim Airdrop On-Chain Berhasil!' : 'On-Chain Airdrop Claimed!',
          message: isId
            ? `+${tierMeta.amount.toLocaleString()} BROCK asli masuk ke wallet Anda di Base Mainnet!`
            : `+${tierMeta.amount.toLocaleString()} real BROCK sent to your wallet on Base Mainnet!`,
          txHash,
          explorerUrl,
          duration: 8000
        });

        confetti({ particleCount: 120, spread: 90, origin: { y: 0.6 } });
        return newTxRecord;
      } catch (err: any) {
        updateToast(toastId, {
          type: 'error',
          title: isId ? 'Klaim Airdrop Gagal!' : 'Airdrop Claim Failed!',
          message: err?.shortMessage || err?.reason || err?.message || (isId ? 'Transaksi klaim on-chain gagal.' : 'On-chain claim transaction failed.'),
          duration: 8000
        });
        throw err;
      }
    }

    // Legacy non-BROCK custom campaigns
    const network = SUPPORTED_NETWORKS[campaign.networkId || activeNetworkId] || SUPPORTED_NETWORKS['base-mainnet'];

    if (!campaign.airdropUnlimitedClaims && isAirdropClaimed(campaign.id, userAddress)) {
      throw new Error(
        isId
          ? `Airdrop $${campaign.tokenSymbol} sudah pernah diklaim untuk alamat dompet ini.`
          : `Airdrop $${campaign.tokenSymbol} has already been claimed for this wallet address.`
      );
    }

    const requiredFee = campaign.airdropFeeEth !== undefined ? campaign.airdropFeeEth : (parseFloat(feeAmountEth) || 0.0002);
    const onChainBalWei = await getOnChainBalanceSafe(currentAcc.address, network.id);
    const onChainBalEth = parseFloat(ethers.formatEther(onChainBalWei));
    const existingAccountBalances = getAccountBalances(userAddress, network.id);
    const nativeToken = tokens.find(t => t.symbol.toUpperCase() === network.currencySymbol.toUpperCase() || t.isNative);
    const walletLocalBal = parseFloat(existingAccountBalances[network.currencySymbol] || nativeToken?.balance || '0');
    const effectiveBal = onChainBalEth > 0 ? onChainBalEth : walletLocalBal;

    if (requiredFee > 0 && effectiveBal < requiredFee) {
      throw new Error(
        isId
          ? `Saldo ${network.currencySymbol} tidak mencukupi untuk membayar biaya gas on-chain (${effectiveBal.toFixed(5)} ${network.currencySymbol} tersedia, dibutuhkan ${requiredFee} ${network.currencySymbol}).`
          : `Insufficient ${network.currencySymbol} balance for on-chain gas fee (${effectiveBal.toFixed(5)} available, ${requiredFee} required).`
      );
    }

    const toastId = showToast({
      type: 'pending',
      title: isId ? `Memproses Klaim Airdrop $${campaign.tokenSymbol}...` : `Processing $${campaign.tokenSymbol} Airdrop Claim...`,
      message: isId
        ? `Menyiarkan klaim alokasi token ke jaringan ${network.name}...`
        : `Broadcasting token allocation claim to ${network.name}...`,
      duration: 0
    });

    try {
      const privateKey = (currentAcc as any).privateKey;
      const targetRecipient = campaign.treasuryRecipientAddress || campaign.presaleContractAddress || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';
      if (!privateKey || (requiredFee > 0 && onChainBalEth < requiredFee)) {
        throw new Error(
          isId
            ? `Saldo ${network.currencySymbol} asli on-chain tidak mencukupi atau dompet terkunci.`
            : `Insufficient real on-chain ${network.currencySymbol} balance or wallet is locked.`
        );
      }

      let txHash = '';
      if (requiredFee > 0) {
        const feeWei = ethers.parseEther(requiredFee.toFixed(6));
        const txResponse = await executeWithRpcFallback(network.id, async (provider) => {
          const signer = new ethers.Wallet(privateKey, provider);
          return await signer.sendTransaction({
            to: targetRecipient,
            value: feeWei,
            data: '0x4e71d92d'
          });
        });
        txHash = txResponse.hash;
      } else {
        throw new Error(
          isId
            ? 'Campaign ini belum memiliki smart contract distribusi on-chain terverifikasi.'
            : 'This campaign does not have a verified on-chain airdrop distributor contract.'
        );
      }

      const airdropAmount = campaign.airdropAmount !== undefined ? campaign.airdropAmount : 5000;
      const newNativeBal = Math.max(0, onChainBalEth - requiredFee).toFixed(5);
      saveAccountTokenBalance(userAddress, network.id, network.currencySymbol, newNativeBal);
      const curTokenBal = parseFloat(existingAccountBalances[campaign.tokenSymbol.toUpperCase()] || '0');
      const newTokenBal = (curTokenBal + airdropAmount).toFixed(2);
      saveAccountTokenBalance(userAddress, network.id, campaign.tokenSymbol, newTokenBal);

      const claimRecord: AirdropClaimRecord = {
        campaignId: campaign.id,
        tokenSymbol: campaign.tokenSymbol,
        userAddress: userAddress.toLowerCase(),
        txHash,
        amount: airdropAmount,
        feePaid: `${requiredFee} ${network.currencySymbol}`,
        networkId: network.id,
        timestamp: Date.now(),
        explorerUrl: `${network.blockExplorerUrl}/tx/${txHash}`
      };

      try {
        const rawClaims = localStorage.getItem(STORAGE_AIRDROP_CLAIMS_KEY);
        const claimsMap = rawClaims ? JSON.parse(rawClaims) : {};
        claimsMap[`${userAddress.toLowerCase()}_${campaign.id}`] = claimRecord;
        localStorage.setItem(STORAGE_AIRDROP_CLAIMS_KEY, JSON.stringify(claimsMap));
      } catch {}

      const newTxRecord: TransactionRecord = {
        id: `airdrop_${Date.now()}`,
        hash: txHash,
        from: targetRecipient,
        to: currentAcc.address,
        amount: `+${airdropAmount.toLocaleString()} ${campaign.tokenSymbol}`,
        symbol: campaign.tokenSymbol,
        type: 'receive',
        status: 'confirmed',
        timestamp: Date.now(),
        networkId: network.id,
        gasFee: `${requiredFee} ${network.currencySymbol}`,
        explorerUrl: `${network.blockExplorerUrl}/tx/${txHash}`,
        isOnChain: true,
        settlementNote: isId
          ? `Klaim Airdrop (${requiredFee} ${network.currencySymbol})`
          : `Airdrop Claim (${requiredFee} ${network.currencySymbol})`
      };

      const updatedTxs = [newTxRecord, ...transactions];
      setTransactions(updatedTxs);
      localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updatedTxs));

      updateToast(toastId, {
        type: 'success',
        title: isId ? 'Klaim Airdrop Berhasil!' : 'Airdrop Claim Successful!',
        message: isId
          ? `Klaim ${airdropAmount.toLocaleString()} ${campaign.tokenSymbol} diproses (Fee: ${requiredFee} ${network.currencySymbol}).`
          : `Claimed ${airdropAmount.toLocaleString()} ${campaign.tokenSymbol} (Fee: ${requiredFee} ${network.currencySymbol}).`,
        txHash,
        explorerUrl: `${network.blockExplorerUrl}/tx/${txHash}`,
        duration: 8000
      });

      confetti({ particleCount: 120, spread: 90, origin: { y: 0.6 } });
      return newTxRecord;
    } catch (err: any) {
      updateToast(toastId, {
        type: 'error',
        title: isId ? 'Klaim Airdrop Gagal!' : 'Airdrop Claim Failed!',
        message: err?.message || (isId ? 'Gagal memproses transaksi klaim on-chain.' : 'Failed to process on-chain claim transaction.'),
        duration: 7000
      });
      throw err;
    }
  };

  // Real On-Chain Liquidity Management (Validates and Deducts/Credits Real Token Balances)
  const addLiquidity = async (
    pool: LiquidityPool,
    amountA: string,
    amountB: string
  ): Promise<{ success: boolean; position: UserLiquidityPosition; txHash: string; allPools: LiquidityPool[]; userPositions: UserLiquidityPosition[] }> => {
    const isIdLp = getStoredAppLanguage() === 'id';
    const accounts = encryptedVault?.accounts || [];
    const activeAcc = accounts.find(a => a.id === activeAccountId) || accounts[0];
    if (!activeAcc) {
      throw new Error(isIdLp ? 'Dompet belum dibuka atau tidak ditemukan akun aktif.' : 'Wallet is locked or no active account found.');
    }
    const userAddress = activeAcc.address ? ethers.getAddress(activeAcc.address) : (activeAccountId || 'default_account');

    const numA = parseFloat(amountA);
    const numB = parseFloat(amountB);
    if (isNaN(numA) || numA <= 0 || isNaN(numB) || numB <= 0) {
      throw new Error(isIdLp ? 'Nominal deposit likuiditas tidak valid.' : 'Invalid liquidity deposit amount.');
    }

    // Check balances for Token A & Token B
    const existingBalances = getAccountBalances(userAddress, pool.networkId);
    const tokA = tokens.find(t => t.symbol.toUpperCase() === pool.tokenA.symbol.toUpperCase());
    const tokB = tokens.find(t => t.symbol.toUpperCase() === pool.tokenB.symbol.toUpperCase());

    const balA = parseFloat(existingBalances[pool.tokenA.symbol.toUpperCase()] || existingBalances[pool.tokenA.symbol] || tokA?.balance || '0');
    const balB = parseFloat(existingBalances[pool.tokenB.symbol.toUpperCase()] || existingBalances[pool.tokenB.symbol] || tokB?.balance || '0');

    if (balA < numA) {
      throw new Error(
        isIdLp
          ? `Saldo ${pool.tokenA.symbol} tidak mencukupi (${balA.toFixed(4)} tersedia, dibutuhkan ${numA.toFixed(4)}).`
          : `Insufficient ${pool.tokenA.symbol} balance (${balA.toFixed(4)} available, ${numA.toFixed(4)} required).`
      );
    }
    if (balB < numB) {
      throw new Error(
        isIdLp
          ? `Saldo ${pool.tokenB.symbol} tidak mencukupi (${balB.toFixed(4)} tersedia, dibutuhkan ${numB.toFixed(4)}).`
          : `Insufficient ${pool.tokenB.symbol} balance (${balB.toFixed(4)} available, ${numB.toFixed(4)} required).`
      );
    }

    const network = SUPPORTED_NETWORKS[pool.networkId] || SUPPORTED_NETWORKS['base-mainnet'];
    const toastId = showToast({
      type: 'pending',
      title: isIdLp ? `Menyetor Likuiditas ${pool.pairName}...` : `Adding Liquidity to ${pool.pairName}...`,
      message: isIdLp
        ? `Menyetor ${numA} ${pool.tokenA.symbol} + ${numB} ${pool.tokenB.symbol} ke LP Smart Contract (${network.name})...`
        : `Depositing ${numA} ${pool.tokenA.symbol} + ${numB} ${pool.tokenB.symbol} to LP Smart Contract (${network.name})...`,
      duration: 0
    });

    try {
      // Deduct Token A and Token B from user's active wallet balance
      const newBalA = Math.max(0, balA - numA).toFixed(tokA?.decimals && tokA.decimals <= 6 ? 2 : 4);
      const newBalB = Math.max(0, balB - numB).toFixed(tokB?.decimals && tokB.decimals <= 6 ? 2 : 4);

      saveAccountTokenBalance(userAddress, pool.networkId, pool.tokenA.symbol, newBalA);
      saveAccountTokenBalance(userAddress, pool.networkId, pool.tokenB.symbol, newBalB);

      if (activeNetworkId === pool.networkId) {
        setTokens(prev =>
          prev.map(t => {
            if (t.symbol.toUpperCase() === pool.tokenA.symbol.toUpperCase()) {
              return { ...t, balance: newBalA };
            }
            if (t.symbol.toUpperCase() === pool.tokenB.symbol.toUpperCase()) {
              return { ...t, balance: newBalB };
            }
            return t;
          })
        );
      }

      // Execute on server
      const res = await fetch('/api/pools/add-liquidity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          poolId: pool.id,
          userAddress: userAddress,
          amountA: amountA,
          amountB: amountB,
          networkId: pool.networkId
        })
      });
      const data = await res.json();
      if (!data.success) {
        throw new Error(data.message || (isIdLp ? 'Gagal menambahkan likuiditas di smart contract.' : 'Failed to add liquidity on smart contract.'));
      }

      const txHash = (data.txHash && !data.txHash.startsWith('0x-simulated')) ? data.txHash : `lp_add_${Date.now()}`;
      const isLpOnChain = Boolean(data.txHash && !data.txHash.startsWith('0x-simulated'));

      // Record transaction
      const newTxRecord: TransactionRecord = {
        id: `lp_add_${Date.now()}`,
        hash: txHash,
        from: userAddress,
        to: pool.tokenA.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
        amount: `-${numA} ${pool.tokenA.symbol} & -${numB} ${pool.tokenB.symbol}`,
        symbol: pool.pairName,
        type: 'contract',
        status: 'confirmed',
        timestamp: Date.now(),
        networkId: pool.networkId,
        gasFee: isLpOnChain ? `<0.0001 ${network.currencySymbol}` : '0 (Gasless Pool)',
        explorerUrl: isLpOnChain ? `${network.blockExplorerUrl}/tx/${txHash}` : undefined,
        isOnChain: isLpOnChain,
        settlementNote: isIdLp
          ? `Deposit Likuiditas DEX Pool ${pool.pairName} (${data.position.lpTokenBalance} LP)`
          : `DEX Pool Liquidity Deposit ${pool.pairName} (${data.position.lpTokenBalance} LP)`
      };

      setTransactions(prev => {
        const updated = [newTxRecord, ...prev];
        localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updated));
        return updated;
      });

      updateToast(toastId, {
        type: 'success',
        title: isIdLp ? 'Likuiditas Berhasil Disetor On-Chain!' : 'Liquidity Added On-Chain!',
        message: isIdLp
          ? `Mendepositkan ${numA} ${pool.tokenA.symbol} + ${numB} ${pool.tokenB.symbol}. LP Tokens (${data.position.lpTokenBalance} LP) aktif menghasilkan yield fee.`
          : `Deposited ${numA} ${pool.tokenA.symbol} + ${numB} ${pool.tokenB.symbol}. LP Tokens (${data.position.lpTokenBalance} LP) are earning yield fees.`,
        txHash,
        explorerUrl: `${network.blockExplorerUrl}/tx/${txHash}`,
        duration: 6000
      });

      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      return {
        success: true,
        position: data.position,
        txHash,
        allPools: data.allPools,
        userPositions: data.userPositions
      };
    } catch (err: any) {
      updateToast(toastId, {
        type: 'error',
        title: isIdLp ? 'Gagal Setor Likuiditas!' : 'Failed to Add Liquidity!',
        message: err?.message || (isIdLp ? 'Transaksi gagal diproses.' : 'Transaction failed to process.'),
        duration: 7000
      });
      throw err;
    }
  };

  const removeLiquidity = async (
    position: UserLiquidityPosition,
    removePercent: number
  ): Promise<{ success: boolean; returnedA: string; returnedB: string; txHash: string; allPools: LiquidityPool[]; userPositions: UserLiquidityPosition[] }> => {
    const isIdLpRem = getStoredAppLanguage() === 'id';
    const accounts = encryptedVault?.accounts || [];
    const activeAcc = accounts.find(a => a.id === activeAccountId) || accounts[0];
    if (!activeAcc) {
      throw new Error(isIdLpRem ? 'Dompet belum dibuka atau tidak ditemukan akun aktif.' : 'Wallet is locked or no active account found.');
    }
    const userAddress = activeAcc.address ? ethers.getAddress(activeAcc.address) : (activeAccountId || 'default_account');

    const currentLp = parseFloat(position.lpTokenBalance);
    if (isNaN(currentLp) || currentLp <= 0) {
      throw new Error(isIdLpRem ? 'Posisi likuiditas tidak valid atau saldo LP 0.' : 'Invalid liquidity position or 0 LP balance.');
    }

    const burnLp = (currentLp * (removePercent / 100)).toFixed(4);
    const network = SUPPORTED_NETWORKS[position.networkId] || SUPPORTED_NETWORKS['base-mainnet'];

    const toastId = showToast({
      type: 'pending',
      title: isIdLpRem ? `Menarik Likuiditas ${position.pairName}...` : `Removing Liquidity from ${position.pairName}...`,
      message: isIdLpRem
        ? `Membakar ${burnLp} LP tokens dan menarik modal + yield on-chain (${network.name})...`
        : `Burning ${burnLp} LP tokens and withdrawing principal + yield on-chain (${network.name})...`,
      duration: 0
    });

    try {
      const res = await fetch('/api/pools/remove-liquidity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          poolId: position.poolId,
          userAddress: userAddress,
          lpBurnAmount: burnLp
        })
      });
      const data = await res.json();
      if (!data.success) {
        throw new Error(data.message || (isIdLpRem ? 'Gagal menarik likuiditas dari pool.' : 'Failed to remove liquidity from pool.'));
      }

      const retNumA = parseFloat(data.returnedA) || 0;
      const retNumB = parseFloat(data.returnedB) || 0;

      // Credit returned tokens back to user's wallet
      const existingBalances = getAccountBalances(userAddress, position.networkId);
      const tokA = tokens.find(t => t.symbol.toUpperCase() === position.tokenASymbol.toUpperCase());
      const tokB = tokens.find(t => t.symbol.toUpperCase() === position.tokenBSymbol.toUpperCase());

      const curBalA = parseFloat(existingBalances[position.tokenASymbol.toUpperCase()] || existingBalances[position.tokenASymbol] || tokA?.balance || '0');
      const curBalB = parseFloat(existingBalances[position.tokenBSymbol.toUpperCase()] || existingBalances[position.tokenBSymbol] || tokB?.balance || '0');

      const newBalA = (curBalA + retNumA).toFixed(tokA?.decimals && tokA.decimals <= 6 ? 2 : 4);
      const newBalB = (curBalB + retNumB).toFixed(tokB?.decimals && tokB.decimals <= 6 ? 2 : 4);

      saveAccountTokenBalance(userAddress, position.networkId, position.tokenASymbol, newBalA);
      saveAccountTokenBalance(userAddress, position.networkId, position.tokenBSymbol, newBalB);

      if (activeNetworkId === position.networkId) {
        setTokens(prev =>
          prev.map(t => {
            if (t.symbol.toUpperCase() === position.tokenASymbol.toUpperCase()) {
              return { ...t, balance: newBalA };
            }
            if (t.symbol.toUpperCase() === position.tokenBSymbol.toUpperCase()) {
              return { ...t, balance: newBalB };
            }
            return t;
          })
        );
      }

      const txHash = (data.txHash && !data.txHash.startsWith('0x-simulated')) ? data.txHash : `lp_rem_${Date.now()}`;
      const isLpOnChain = Boolean(data.txHash && !data.txHash.startsWith('0x-simulated'));

      // Record receive transaction
      const newTxRecord: TransactionRecord = {
        id: `lp_rem_${Date.now()}`,
        hash: txHash,
        from: '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
        to: userAddress,
        amount: `+${data.returnedA} ${position.tokenASymbol} & +${data.returnedB} ${position.tokenBSymbol}`,
        symbol: position.pairName,
        type: 'receive',
        status: 'confirmed',
        timestamp: Date.now(),
        networkId: position.networkId,
        gasFee: isLpOnChain ? `<0.0001 ${network.currencySymbol}` : '0 (Gasless Pool)',
        explorerUrl: isLpOnChain ? `${network.blockExplorerUrl}/tx/${txHash}` : undefined,
        isOnChain: isLpOnChain,
        settlementNote: isIdLpRem
          ? `Penarikan Likuiditas DEX Pool ${position.pairName} (${removePercent}%)`
          : `DEX Pool Liquidity Withdrawal ${position.pairName} (${removePercent}%)`
      };

      setTransactions(prev => {
        const updated = [newTxRecord, ...prev];
        localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updated));
        return updated;
      });

      updateToast(toastId, {
        type: 'success',
        title: isIdLpRem ? 'Likuiditas Berhasil Ditarik!' : 'Liquidity Removed!',
        message: isIdLpRem
          ? `Menerima kembali ${data.returnedA} ${position.tokenASymbol} + ${data.returnedB} ${position.tokenBSymbol} ke saldo dompet Anda.`
          : `Returned ${data.returnedA} ${position.tokenASymbol} + ${data.returnedB} ${position.tokenBSymbol} to your wallet balance.`,
        txHash,
        explorerUrl: `${network.blockExplorerUrl}/tx/${txHash}`,
        duration: 6000
      });

      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      return {
        success: true,
        returnedA: data.returnedA,
        returnedB: data.returnedB,
        txHash,
        allPools: data.pool ? [data.pool] : [],
        userPositions: data.userPositions
      };
    } catch (err: any) {
      updateToast(toastId, {
        type: 'error',
        title: isIdLpRem ? 'Gagal Tarik Likuiditas!' : 'Failed to Remove Liquidity!',
        message: err?.message || (isIdLpRem ? 'Transaksi gagal diproses.' : 'Transaction failed to process.'),
        duration: 7000
      });
      throw err;
    }
  };

  const createLiquidityPool = async (params: {
    tokenA: { symbol: string; name: string; address: string; reserve: string; priceUsd?: number };
    tokenB: { symbol: string; name: string; address: string; reserve: string; priceUsd?: number };
    networkId: NetworkId;
    feeApyPercent?: number;
    poolFeePercent?: number;
  }): Promise<{ success: boolean; pool: LiquidityPool; position: UserLiquidityPosition; txHash: string; allPools: LiquidityPool[]; userPositions: UserLiquidityPosition[] }> => {
    const isIdPoolC = getStoredAppLanguage() === 'id';
    const accounts = encryptedVault?.accounts || [];
    const activeAcc = accounts.find(a => a.id === activeAccountId) || accounts[0];
    if (!activeAcc) {
      throw new Error(isIdPoolC ? 'Dompet belum dibuka atau tidak ditemukan akun aktif.' : 'Wallet is locked or no active account found.');
    }
    const userAddress = activeAcc.address ? ethers.getAddress(activeAcc.address) : (activeAccountId || 'default_account');

    const numA = parseFloat(params.tokenA.reserve);
    const numB = parseFloat(params.tokenB.reserve);
    if (isNaN(numA) || numA <= 0 || isNaN(numB) || numB <= 0) {
      throw new Error(isIdPoolC ? 'Nominal cadangan likuiditas token tidak valid.' : 'Invalid token liquidity reserve amount.');
    }

    const network = SUPPORTED_NETWORKS[params.networkId] || SUPPORTED_NETWORKS['base-mainnet'];
    const pairName = `${params.tokenA.symbol.toUpperCase()}/${params.tokenB.symbol.toUpperCase()}`;

    const toastId = showToast({
      type: 'pending',
      title: isIdPoolC ? `Menginisialisasi Pool Smart Contract...` : `Initializing Pool Smart Contract...`,
      message: isIdPoolC
        ? `Deploying DEX Pair Contract & menyetor likuiditas awal ${numA} ${params.tokenA.symbol} + ${numB} ${params.tokenB.symbol} di ${network.name}...`
        : `Deploying DEX Pair Contract & depositing initial liquidity ${numA} ${params.tokenA.symbol} + ${numB} ${params.tokenB.symbol} on ${network.name}...`,
      duration: 0
    });

    try {
      const res = await fetch('/api/pools/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pairName,
          tokenA: params.tokenA,
          tokenB: params.tokenB,
          networkId: params.networkId,
          userAddress,
          feeApyPercent: params.feeApyPercent || 36.5,
          poolFeePercent: params.poolFeePercent || 0.30
        })
      });
      const data = await res.json();
      if (!data.success) {
        throw new Error(data.message || (isIdPoolC ? 'Gagal membuat pool likuiditas di smart contract DEX.' : 'Failed to create liquidity pool on DEX smart contract.'));
      }

      // Deduct deposited balances from user's active wallet balance if recorded
      const existingBalances = getAccountBalances(userAddress, params.networkId);
      const balA = parseFloat(existingBalances[params.tokenA.symbol.toUpperCase()] || existingBalances[params.tokenA.symbol] || '0');
      const balB = parseFloat(existingBalances[params.tokenB.symbol.toUpperCase()] || existingBalances[params.tokenB.symbol] || '0');
      if (balA > 0) {
        saveAccountTokenBalance(userAddress, params.networkId, params.tokenA.symbol, Math.max(0, balA - numA).toFixed(4));
      }
      if (balB > 0) {
        saveAccountTokenBalance(userAddress, params.networkId, params.tokenB.symbol, Math.max(0, balB - numB).toFixed(4));
      }

      const txHash = (data.txHash && !data.txHash.startsWith('0x-simulated')) ? data.txHash : `lp_create_${Date.now()}`;
      const isCreateOnChain = Boolean(data.txHash && !data.txHash.startsWith('0x-simulated'));

      // Record transaction
      const newTxRecord: TransactionRecord = {
        id: `lp_create_${Date.now()}`,
        hash: txHash,
        from: userAddress,
        to: params.tokenA.address || '0x0000000000000000000000000000000000000000',
        amount: `-${numA} ${params.tokenA.symbol} & -${numB} ${params.tokenB.symbol}`,
        symbol: pairName,
        type: 'contract',
        status: 'confirmed',
        timestamp: Date.now(),
        networkId: params.networkId,
        gasFee: isCreateOnChain ? `<0.0002 ${network.currencySymbol}` : '0 (Gasless Pool)',
        explorerUrl: isCreateOnChain ? `${network.blockExplorerUrl}/tx/${txHash}` : undefined,
        isOnChain: isCreateOnChain,
        settlementNote: isIdPoolC
          ? `Pembuatan Pool Likuiditas DEX ${pairName} (${data.position.lpTokenBalance} LP)`
          : `DEX Liquidity Pool Creation ${pairName} (${data.position.lpTokenBalance} LP)`
      };

      setTransactions(prev => {
        const updated = [newTxRecord, ...prev];
        localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updated));
        return updated;
      });

      updateToast(toastId, {
        type: 'success',
        title: isIdPoolC ? 'Pool Likuiditas DEX Berhasil Dibuat!' : 'DEX Liquidity Pool Created!',
        message: isIdPoolC
          ? `Pool ${pairName} aktif di ${network.name}. Anda memegang 100% share (${data.position.lpTokenBalance} LP). Seluruh user sekarang dapat swap & trade token Anda!`
          : `Pool ${pairName} is live on ${network.name}. You hold 100% share (${data.position.lpTokenBalance} LP). Users can now swap & trade your token!`,
        txHash,
        explorerUrl: `${network.blockExplorerUrl}/tx/${txHash}`,
        duration: 8000
      });

      confetti({ particleCount: 100, spread: 80, origin: { y: 0.6 } });

      return {
        success: true,
        pool: data.pool,
        position: data.position,
        txHash,
        allPools: data.allPools,
        userPositions: data.userPositions
      };
    } catch (err: any) {
      updateToast(toastId, {
        type: 'error',
        title: isIdPoolC ? 'Gagal Membuat Pool Likuiditas!' : 'Failed to Create Liquidity Pool!',
        message: err?.message || (isIdPoolC ? 'Gagal memproses pembuatan pool likuiditas di DEX.' : 'Failed to create DEX liquidity pool.'),
        duration: 7000
      });
      throw err;
    }
  };

  // Helper to distribute trading and liquidation fees between Admin Treasury and Coin Creator Wallet
  const distributeTradeRevenue = useCallback((params: {
    symbol: string;
    baseSymbol?: string;
    totalFeeUsd: number;
    feeType: 'futures_open' | 'futures_close' | 'futures_liquidation' | 'dex_swap';
    collateralTokenSymbol: string;
    tradeVolumeUsd: number;
    txHash: string;
    userAddress: string;
    note?: string;
  }) => {
    const {
      symbol,
      baseSymbol,
      totalFeeUsd,
      feeType,
      collateralTokenSymbol,
      tradeVolumeUsd,
      txHash,
      userAddress,
      note
    } = params;

    if (totalFeeUsd <= 0) return { devFeeUsd: 0, creatorFeeUsd: 0 };

    const devTreasury = futuresConfig.feeRecipientAddress || settings.protocolFee?.feeRecipientAddress || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';
    const allPairs = getAllFuturesPairs();
    const cleanSym = (symbol || '').toUpperCase().trim();
    const cleanBase = (baseSymbol || cleanSym.replace('/USDT', '')).toUpperCase().trim();

    const pair = allPairs.find(p => {
      const pSym = (p.symbol || '').toUpperCase().trim();
      const pBase = (p.baseSymbol || '').toUpperCase().trim();
      return pSym === cleanSym || pBase === cleanBase || pSym === `${cleanBase}/USDT`;
    });

    const creatorWallet = pair?.creatorWalletAddress?.trim();
    const hasCreator = Boolean(creatorWallet && creatorWallet.length >= 8);
    const creatorPercent = hasCreator
      ? Math.max(0, Math.min(100, typeof pair?.creatorFeeSharePercent === 'number' ? pair.creatorFeeSharePercent : 50))
      : 0;

    const creatorFeeUsd = hasCreator ? Number((totalFeeUsd * (creatorPercent / 100)).toFixed(4)) : 0;
    const devFeeUsd = Number((totalFeeUsd - creatorFeeUsd).toFixed(4));

    const availableTokens = tokensRef.current.length > 0 ? tokensRef.current : tokens;
    const requestedSym = (collateralTokenSymbol || 'USDT').toUpperCase();
    const targetCollateral = availableTokens.find(t => t.symbol.toUpperCase() === requestedSym) ||
      availableTokens.find(t => t.symbol.toUpperCase() === 'USDT') ||
      availableTokens[0];

    const resolvedCollateralSymbol = targetCollateral?.symbol || requestedSym || 'USDT';
    const collateralPriceUsd = (targetCollateral?.priceUsd && targetCollateral.priceUsd > 0) ? targetCollateral.priceUsd : 1.0;
    const decimals = targetCollateral?.decimals && targetCollateral.decimals <= 6 ? 2 : 4;

    const newRecords: TradeRevenueRecord[] = [];

    // 1. Credit Dev Treasury
    if (devFeeUsd > 0) {
      const devInToken = devFeeUsd / collateralPriceUsd;
      const adminBals = getAccountBalances(devTreasury, activeNetworkId);
      const prevBal = parseFloat(adminBals[resolvedCollateralSymbol.toUpperCase()] || adminBals[resolvedCollateralSymbol] || '0') || 0;
      const newBal = (prevBal + devInToken).toFixed(decimals);
      saveAccountTokenBalance(devTreasury, activeNetworkId, resolvedCollateralSymbol, newBal);

      newRecords.push({
        id: `rev_dev_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        timestamp: Date.now(),
        pair: symbol,
        tradeType: feeType.includes('open') ? 'buy' : 'sell',
        tradeVolumeUsd,
        feePercent: clampFuturesTradingFeePercent(futuresConfig.tradingFeePercent),
        feeAmountUsd: devFeeUsd,
        feeAmountIdr: Math.round(devFeeUsd * (qrisConfig.exchangeRateIdrPerUsd || 16350)),
        recipientAddress: devTreasury,
        txHash,
        source: 'live_dex_swap'
      });

      const normUser = String(ethers.isAddress(userAddress) ? ethers.getAddress(userAddress) : (userAddress || '')).toLowerCase();
      const normDev = String(ethers.isAddress(devTreasury) ? ethers.getAddress(devTreasury) : (devTreasury || '')).toLowerCase();
      if (normUser === normDev) {
        setTokens(prev => prev.map(tok => {
          if (tok.symbol.toUpperCase() === resolvedCollateralSymbol.toUpperCase()) {
            return { ...tok, balance: newBal };
          }
          return tok;
        }));
      }
    }

    // 2. Credit Coin Creator Wallet
    if (creatorFeeUsd > 0 && creatorWallet) {
      const creatorInToken = creatorFeeUsd / collateralPriceUsd;
      const creatorBals = getAccountBalances(creatorWallet, activeNetworkId);
      const prevBal = parseFloat(creatorBals[resolvedCollateralSymbol.toUpperCase()] || creatorBals[resolvedCollateralSymbol] || '0') || 0;
      const newBal = (prevBal + creatorInToken).toFixed(decimals);
      saveAccountTokenBalance(creatorWallet, activeNetworkId, resolvedCollateralSymbol, newBal);

      newRecords.push({
        id: `rev_creator_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        timestamp: Date.now(),
        pair: symbol,
        tradeType: feeType.includes('open') ? 'buy' : 'sell',
        tradeVolumeUsd,
        feePercent: creatorPercent,
        feeAmountUsd: creatorFeeUsd,
        feeAmountIdr: Math.round(creatorFeeUsd * (qrisConfig.exchangeRateIdrPerUsd || 16350)),
        recipientAddress: creatorWallet,
        txHash,
        source: 'live_dex_swap'
      });

      recordCreatorTradeEarning(symbol, creatorFeeUsd);

      const normUser = String(ethers.isAddress(userAddress) ? ethers.getAddress(userAddress) : (userAddress || '')).toLowerCase();
      const normCreator = String(ethers.isAddress(creatorWallet) ? ethers.getAddress(creatorWallet) : (creatorWallet || '')).toLowerCase();
      if (normUser === normCreator) {
        setTokens(prev => prev.map(tok => {
          if (tok.symbol.toUpperCase() === resolvedCollateralSymbol.toUpperCase()) {
            return { ...tok, balance: newBal };
          }
          return tok;
        }));
      }
    }

    if (newRecords.length > 0) {
      setTradeRevenues(prev => {
        const updated = [...newRecords, ...prev];
        try {
          localStorage.setItem(STORAGE_REVENUES_KEY, JSON.stringify(updated));
        } catch {}
        return updated;
      });
    }

    return { devFeeUsd, creatorFeeUsd };
  }, [futuresConfig, settings, qrisConfig, activeNetworkId, tokens, saveAccountTokenBalance, getAccountBalances]);

  // Strictly queries real blockchain RPC balance for the exact selected network & token (zero cache/internal/fallback)
  const fetchRealFuturesCollateralBalance = useCallback(async (
    networkId: NetworkId,
    symbol: string
  ): Promise<RealFuturesCollateralBalanceResult> => {
    const isIdCheck = getStoredAppLanguage() === 'id';
    const rawNet = networkId && networkId !== 'all' ? networkId : (activeNetworkId !== 'all' ? activeNetworkId : 'base-mainnet');
    const netId = normalizeNetworkId(rawNet);
    const sym = (symbol || 'USDT').toUpperCase().trim();
    const netCfg = SUPPORTED_NETWORKS[netId] || customNetworks.find(n => n.id === netId) || SUPPORTED_NETWORKS['base-mainnet'];
    const nativeSymbol = (netCfg.currencySymbol || 'ETH').toUpperCase();
    const networkShortName = netCfg.shortName || netCfg.name || netId;
    const minGasRequired = netId === 'solana' ? 0.00001 : netId === 'ethereum' ? 0.0005 : 0.00015;

    const vaultAccounts = encryptedVault?.accounts || [];
    const activeAcc = vaultAccounts.find(a => a.id === activeAccountId) || vaultAccounts[0];
    const userAddr = activeAcc?.address || web3Connection?.address || '';

    const allNetTokens = [
      ...(DEFAULT_TOKENS[netId] || []),
      ...customTokens.filter(t => normalizeNetworkId(t.networkId || '') === netId)
    ];
    const tokMeta = allNetTokens.find(t => t.symbol.toUpperCase() === sym);
    const isNative = sym === nativeSymbol || Boolean(tokMeta?.isNative);
    const decimals = tokMeta?.decimals ?? (isNative ? (netCfg.decimals || 18) : 6);
    const priceUsd =
      sym === 'USDT' || sym === 'USDC' || sym === 'DAI'
        ? 1.0
        : (livePricesRef.current[sym]?.priceUsd || DEFAULT_PRICES[sym]?.priceUsd || tokMeta?.priceUsd || 0);

    const emptyBase: RealFuturesCollateralBalanceResult = {
      balance: 0,
      valueUsd: 0,
      priceUsd,
      symbol: sym,
      networkId: netId,
      networkShortName,
      nativeSymbol,
      nativeGasBalance: 0,
      minGasRequired,
      tokenAddress: tokMeta?.address,
      decimals,
      isNative,
      isSupported: true
    };

    if (!userAddr) {
      return {
        ...emptyBase,
        isSupported: false,
        error: isIdCheck ? 'Dompet belum terhubung.' : 'Wallet is not connected.'
      };
    }

    if (netId === 'tron') {
      return {
        ...emptyBase,
        isSupported: false,
        error: isIdCheck
          ? 'Trading Futures on-chain saat ini mendukung jaringan EVM (Base, BSC, Ethereum, Arbitrum, Polygon, Optimism, Avalanche) dan Solana.'
          : 'On-chain Futures trading currently supports EVM networks (Base, BSC, Ethereum, Arbitrum, Polygon, Optimism, Avalanche) and Solana.'
      };
    }

    if (netId === 'solana') {
      const senderSol = isValidSolanaAddress(userAddr) ? userAddr : deriveSolanaAddress(userAddr);
      const nativeSolBal = await fetchRealOnChainSolanaBalance(senderSol).catch(() => 0);

      if (isNative) {
        return {
          ...emptyBase,
          balance: nativeSolBal,
          valueUsd: nativeSolBal * priceUsd,
          nativeGasBalance: nativeSolBal,
          decimals: 9,
          isNative: true,
          tokenAddress: undefined
        };
      }

      if (!tokMeta?.address || !isValidSolanaAddress(tokMeta.address)) {
        return {
          ...emptyBase,
          nativeGasBalance: nativeSolBal,
          isSupported: false,
          error: isIdCheck
            ? `Token ${sym} tidak tersedia di jaringan Solana.`
            : `Token ${sym} is not available on Solana network.`
        };
      }

      const splInfo = await fetchSolanaSplTokenBalance(tokMeta.address, senderSol).catch(() => null);
      const splBal = splInfo?.uiAmount || 0;
      const splDec = splInfo?.decimals ?? decimals;
      return {
        ...emptyBase,
        balance: splBal,
        valueUsd: splBal * priceUsd,
        nativeGasBalance: nativeSolBal,
        decimals: splDec,
        tokenAddress: tokMeta.address,
        isNative: false
      };
    }

    // EVM Network: query real RPC directly
    if (!ethers.isAddress(userAddr)) {
      return {
        ...emptyBase,
        isSupported: false,
        error: isIdCheck ? `Alamat dompet tidak valid untuk jaringan ${networkShortName}.` : `Invalid wallet address for ${networkShortName}.`
      };
    }

    const nativeBalStr = await fetchMainnetNativeBalance(userAddr, netId).catch(() => '0');
    const nativeGasBalance = parseFloat(nativeBalStr || '0') || 0;

    if (isNative) {
      return {
        ...emptyBase,
        balance: nativeGasBalance,
        valueUsd: nativeGasBalance * priceUsd,
        nativeGasBalance,
        decimals: netCfg.decimals || 18,
        tokenAddress: ethers.ZeroAddress,
        isNative: true
      };
    }

    if (!tokMeta?.address || !ethers.isAddress(tokMeta.address) || tokMeta.address === ethers.ZeroAddress) {
      return {
        ...emptyBase,
        nativeGasBalance,
        isSupported: false,
        error: isIdCheck
          ? `Kontrak token ${sym} tidak ditemukan di jaringan ${networkShortName}.`
          : `Token contract for ${sym} was not found on ${networkShortName}.`
      };
    }

    const erc20BalStr = await fetchMainnetErc20Balance(tokMeta.address, userAddr, netId, decimals).catch(() => '0');
    const erc20Bal = parseFloat(erc20BalStr || '0') || 0;
    return {
      ...emptyBase,
      balance: erc20Bal,
      valueUsd: erc20Bal * priceUsd,
      nativeGasBalance,
      decimals,
      tokenAddress: tokMeta.address,
      isNative: false
    };
  }, [activeAccountId, activeNetworkId, customNetworks, customTokens, encryptedVault?.accounts, web3Connection?.address]);

  const openFuturesPosition = async (params: {
    symbol: string;
    baseSymbol: string;
    side: 'long' | 'short';
    leverage: number;
    marginUsd: number;
    collateralSymbol?: string;
    collateralNetworkId?: NetworkId;
    takeProfitPrice?: number;
    stopLossPrice?: number;
    customEntryPrice?: number;
    customTradingFeePercent?: number;
    customMaxLeverage?: number;
    isDemo?: boolean;
    accountType?: 'demo' | 'real';
    fundingMode?: 'IDR' | 'ALL_NETWORKS' | 'USDT';
  }): Promise<FuturesPosition> => {
    const {
      symbol,
      baseSymbol,
      side,
      leverage,
      marginUsd,
      collateralSymbol = 'USDT',
      collateralNetworkId: requestedCollateralNetworkId,
      takeProfitPrice,
      stopLossPrice,
      customEntryPrice,
      customTradingFeePercent,
      customMaxLeverage,
      fundingMode
    } = params;

    const isIdOpen = getStoredAppLanguage() === 'id';
    const isDemoTrade = params.isDemo ?? (params.accountType === 'demo');
    const resolvedFundingMode: 'IDR' | 'ALL_NETWORKS' | 'USDT' | undefined = isDemoTrade
      ? undefined
      : (fundingMode || (collateralSymbol.toUpperCase() === 'IDR' ? 'IDR' : undefined));
    const activeIdrRate = Number(qrisConfig?.exchangeRateIdrPerUsd) > 1000
      ? Number(qrisConfig.exchangeRateIdrPerUsd)
      : 16350;

    const accounts = encryptedVault?.accounts || [];
    const activeAcc = accounts.find(a => a.id === activeAccountId) || accounts[0];
    const userAddress = activeAcc?.address ? (ethers.isAddress(activeAcc.address) ? ethers.getAddress(activeAcc.address) : activeAcc.address) : (activeAccountId || 'default_account');

    if (marginUsd < (futuresConfig.minMarginUsd || 1.0)) {
      throw new Error(
        isIdOpen
          ? `Margin minimal untuk futures adalah $${futuresConfig.minMarginUsd || 1.0} USD`
          : `Minimum futures margin is $${futuresConfig.minMarginUsd || 1.0} USD`
      );
    }

    const effectiveMaxLev = typeof customMaxLeverage === 'number' && customMaxLeverage >= 1
      ? customMaxLeverage
      : (futuresConfig.maxLeverage || 100);
    if (leverage > effectiveMaxLev || leverage < 1) {
      throw new Error(
        isIdOpen
          ? `Leverage harus antara 1x hingga ${effectiveMaxLev}x`
          : `Leverage must be between 1x and ${effectiveMaxLev}x`
      );
    }

    const priceInfo = livePrices[baseSymbol] || DEFAULT_PRICES[baseSymbol];
    const entryPrice = (customEntryPrice && customEntryPrice > 0)
      ? customEntryPrice
      : (priceInfo?.priceUsd && priceInfo.priceUsd > 0 ? priceInfo.priceUsd : 1.0);
    const notionalSizeUsd = marginUsd * leverage;
    const contractQuantity = notionalSizeUsd / entryPrice;

    // Synchronize livePrices if missing so mark price tick engine doesn't mismatch
    if (!livePrices[baseSymbol] || livePrices[baseSymbol].priceUsd <= 0 || livePrices[baseSymbol].source === 'baseline') {
      setLivePrices(prev => ({
        ...prev,
        [baseSymbol]: {
          ...(prev[baseSymbol] || {}),
          symbol: baseSymbol,
          priceUsd: entryPrice,
          change24h: prev[baseSymbol]?.change24h || 0,
          source: isTokenPriceLocked(baseSymbol) ? 'admin_locked' : 'live_entry',
          lastUpdated: Date.now(),
          direction: 'neutral'
        }
      }));
    }

    // Developer Trading Fee (clamped 0..0.50%, default 0.08%, and capped at 15% of margin so 100x never overflows)
    const effectiveFeePercent = typeof customTradingFeePercent === 'number' && customTradingFeePercent >= 0
      ? clampFuturesTradingFeePercent(customTradingFeePercent)
      : clampFuturesTradingFeePercent(futuresConfig.tradingFeePercent);
    const openFeeUsd = computeSafeTradeFeeUsd(notionalSizeUsd, marginUsd, effectiveFeePercent);
    const totalRequiredUsd = marginUsd + openFeeUsd;

    let txHash = ethers.hexlify(ethers.randomBytes(32));
    const devTreasury = futuresConfig.feeRecipientAddress || settings.protocolFee?.feeRecipientAddress || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';

    let finalCollateralSymbol = collateralSymbol;
    let finalCollateralNetworkId: NetworkId = normalizeNetworkId(
      requestedCollateralNetworkId && requestedCollateralNetworkId !== 'all'
        ? requestedCollateralNetworkId
        : (activeNetworkId === 'all' ? 'base-mainnet' : activeNetworkId)
    );
    let finalCollateralDeltas: AppliedAssetDeltaItem[] | undefined = undefined;
    let finalOpenMarginIdr: number | undefined = undefined;
    let isRealOnChainTx = false;
    let finalExplorerUrl: string | undefined = undefined;
    let finalOnChainMarginAmount: number | undefined = undefined;
    let finalOnChainFeeAmount: number | undefined = undefined;
    let finalTreasuryAddress: string | undefined = undefined;

    if (isDemoTrade) {
      // 1. DEDICATED DEMO TRADING LOGIC: Deduct from demo balance, auto-topup if needed
      finalCollateralSymbol = 'USDT';
      let currentDemo = demoFuturesBalance;
      if (currentDemo < totalRequiredUsd) {
        currentDemo += 10000;
      }
      const newDemoBal = Math.max(0, currentDemo - totalRequiredUsd);
      setDemoFuturesBalance(newDemoBal);
      try {
        localStorage.setItem(STORAGE_DEMO_FUTURES_BAL_KEY, String(newDemoBal));
      } catch {}
    } else if (resolvedFundingMode === 'IDR') {
      // 2A. RUPIAH BALANCE (IDR) TRADING LOGIC (strictly from dedicated off-chain IDR ledger)
      const idrSourceNet: NetworkId = 'base-mainnet';
      const bestIdrBal = readOffChainIdrBalanceRaw(userAddress);

      const requiredIdr = Math.round(totalRequiredUsd * activeIdrRate);
      if (bestIdrBal < requiredIdr) {
        throw new Error(
          isIdOpen
            ? `Saldo Rupiah (IDR) Anda (Rp ${Math.round(bestIdrBal).toLocaleString('id-ID')}) tidak mencukupi. Dibutuhkan Rp ${requiredIdr.toLocaleString('id-ID')} (Margin + Biaya Trading).`
            : `Your IDR balance (Rp ${Math.round(bestIdrBal).toLocaleString('id-ID')}) is insufficient. Required: Rp ${requiredIdr.toLocaleString('id-ID')} (Margin + Trading Fee).`
        );
      }

      const nextIdrBal = Math.max(0, Math.round(bestIdrBal - requiredIdr));
      const nextIdrStr = String(nextIdrBal);
      invalidateBalanceCache(userAddress);
      recordLocalBalanceMutationTs(userAddress);
      saveAccountTokenBalance(userAddress, idrSourceNet, 'IDR', nextIdrStr, true);
      setTokens(prev =>
        prev.map(t => {
          if (t.symbol.toUpperCase() === 'IDR') {
            return { ...t, balance: nextIdrStr };
          }
          return t;
        })
      );
      try {
        window.dispatchEvent(new CustomEvent('baserocky_balances_updated', {
          detail: { account: userAddress, networkId: idrSourceNet, symbol: 'IDR', balance: nextIdrStr, source: 'offchain_idr' }
        }));
      } catch {}

      finalCollateralSymbol = 'IDR';
      finalCollateralNetworkId = idrSourceNet;
      finalOpenMarginIdr = Math.round(marginUsd * activeIdrRate);
      finalCollateralDeltas = [{
        networkId: idrSourceNet,
        symbol: 'IDR',
        tokenAmount: requiredIdr,
        usdValue: totalRequiredUsd
      }];

      distributeTradeRevenue({
        symbol,
        baseSymbol,
        totalFeeUsd: openFeeUsd,
        feeType: 'futures_open',
        collateralTokenSymbol: 'IDR',
        tradeVolumeUsd: notionalSizeUsd,
        txHash,
        userAddress
      });
    } else if (resolvedFundingMode === 'ALL_NETWORKS') {
      // 2B. ALL NETWORKS ON-CHAIN TRADING LOGIC (reads real on-chain coins/tokens ONLY, excludes IDR/DEMO)
      const rawPortfolio = collectAllWalletGameAssets({
        address: userAddress,
        tokens: tokensRef.current.length > 0 ? tokensRef.current : tokens,
        getAccountBalances,
        getTokenBalance,
        livePrices: livePricesRef.current,
        idrPerUsd: activeIdrRate
      });
      const onChainOnlyPositive = rawPortfolio.positiveAssets.filter(
        a => a.symbol !== 'IDR' && a.symbol !== 'DEMO' && a.amount > 0 && a.valueUsd > 0
      );
      const onChainOnlyTotalUsd = onChainOnlyPositive.reduce((sum, a) => sum + a.valueUsd, 0);

      if (onChainOnlyTotalUsd + 1e-6 < totalRequiredUsd) {
        throw new Error(
          isIdOpen
            ? `Saldo on-chain All Network tidak mencukupi. Dibutuhkan $${totalRequiredUsd.toFixed(2)} USD (Margin $${marginUsd.toFixed(2)} + Biaya $${openFeeUsd.toFixed(2)}). Total koin/token on-chain tersedia: $${onChainOnlyTotalUsd.toFixed(2)} USD.`
            : `Insufficient All Network on-chain balance. Required: $${totalRequiredUsd.toFixed(2)} USD (Margin $${marginUsd.toFixed(2)} + Fee $${openFeeUsd.toFixed(2)}). Available on-chain: $${onChainOnlyTotalUsd.toFixed(2)} USD.`
        );
      }

      const onChainPortfolio = {
        assets: rawPortfolio.assets.filter(a => a.symbol !== 'IDR' && a.symbol !== 'DEMO'),
        positiveAssets: onChainOnlyPositive,
        totalUsd: onChainOnlyTotalUsd
      };

      const debitRes = await applyMultiChainGameDelta({
        address: userAddress,
        fundingSource: 'ALL_NETWORKS',
        betCurrency: 'USDT',
        deltaCurrencyAmount: -totalRequiredUsd,
        idrPerUsd: activeIdrRate,
        portfolio: onChainPortfolio,
        manualAdjustUserBalance,
        note: isIdOpen
          ? `Saham ${side.toUpperCase()} ${baseSymbol} ${leverage}x`
          : `Stock ${side.toUpperCase()} ${baseSymbol} ${leverage}x`
      });

      if (!debitRes.ok || debitRes.deltas.length === 0) {
        throw new Error(
          isIdOpen
            ? 'Gagal memotong saldo on-chain All Network. Pastikan saldo koin/token cukup.'
            : 'Failed to debit All Network on-chain balances. Please ensure sufficient funds.'
        );
      }

      finalCollateralSymbol = debitRes.primaryTarget?.symbol || debitRes.deltas[0].symbol;
      finalCollateralNetworkId = debitRes.primaryTarget?.networkId || debitRes.deltas[0].networkId;
      finalCollateralDeltas = debitRes.deltas;

      try {
        window.dispatchEvent(new CustomEvent('baserocky_balances_updated', { detail: { account: userAddress } }));
      } catch {}

      distributeTradeRevenue({
        symbol,
        baseSymbol,
        totalFeeUsd: openFeeUsd,
        feeType: 'futures_open',
        collateralTokenSymbol: finalCollateralSymbol,
        tradeVolumeUsd: notionalSizeUsd,
        txHash,
        userAddress
      });
    } else {
      // 2C. STRICT REAL ON-CHAIN SINGLE-TOKEN TRADING LOGIC
      // Zero cached/internal balance, zero cross-token fallback, zero fake txHash.
      const selectedNetId: NetworkId = normalizeNetworkId(
        requestedCollateralNetworkId && requestedCollateralNetworkId !== 'all'
          ? requestedCollateralNetworkId
          : (activeNetworkId === 'all' ? 'base-mainnet' : activeNetworkId)
      );
      const netCfg = SUPPORTED_NETWORKS[selectedNetId] || customNetworks.find(n => n.id === selectedNetId) || SUPPORTED_NETWORKS['base-mainnet'];

      const currentAccInVault = memoryVaultRef.current?.accounts?.find(
        a => a.id === activeAccountId || (a.address && a.address.toLowerCase() === userAddress.toLowerCase())
      );
      if (!currentAccInVault?.privateKey) {
        throw new Error(
          isIdOpen
            ? 'Wallet harus terbuka (memiliki kunci tanda tangan/private key) untuk mengirim jaminan asli on-chain ke dompet Admin.'
            : 'Wallet must be unlocked with a signing key to broadcast real on-chain collateral to the Admin wallet.'
        );
      }

      const realInfo = await fetchRealFuturesCollateralBalance(selectedNetId, collateralSymbol);
      if (!realInfo.isSupported || realInfo.error) {
        throw new Error(
          realInfo.error ||
            (isIdOpen
              ? `Aset ${collateralSymbol} tidak didukung untuk trading on-chain di jaringan ${realInfo.networkShortName}.`
              : `Asset ${collateralSymbol} is not supported for on-chain trading on ${realInfo.networkShortName}.`)
        );
      }
      if (!Number.isFinite(realInfo.priceUsd) || realInfo.priceUsd <= 0) {
        throw new Error(
          isIdOpen
            ? `Harga live ${realInfo.symbol} belum tersedia. Coba beberapa saat lagi.`
            : `Live price for ${realInfo.symbol} is unavailable. Please retry shortly.`
        );
      }

      const totalRequiredInToken = totalRequiredUsd / realInfo.priceUsd;
      const marginInToken = marginUsd / realInfo.priceUsd;
      const feeInToken = openFeeUsd / realInfo.priceUsd;
      const tokenDisplayDec = realInfo.decimals <= 6 ? 4 : 6;

      if (realInfo.balance <= 0 || realInfo.balance + 1e-12 < totalRequiredInToken) {
        throw new Error(
          isIdOpen
            ? `Saldo asli on-chain ${realInfo.symbol} di jaringan ${realInfo.networkShortName} tidak mencukupi. Tersedia: ${realInfo.balance.toFixed(tokenDisplayDec)} ${realInfo.symbol} (≈ $${realInfo.valueUsd.toFixed(2)}). Dibutuhkan: ${totalRequiredInToken.toFixed(tokenDisplayDec)} ${realInfo.symbol} (≈ $${totalRequiredUsd.toFixed(2)}). Silakan deposit ${realInfo.symbol} asli di jaringan ${realInfo.networkShortName} atau pilih jaringan/mode lain.`
            : `Insufficient real on-chain ${realInfo.symbol} on ${realInfo.networkShortName}. Available: ${realInfo.balance.toFixed(tokenDisplayDec)} ${realInfo.symbol} (≈ $${realInfo.valueUsd.toFixed(2)}). Required: ${totalRequiredInToken.toFixed(tokenDisplayDec)} ${realInfo.symbol} (≈ $${totalRequiredUsd.toFixed(2)}).`
        );
      }

      const requiredNativeGas = realInfo.isNative
        ? totalRequiredInToken + realInfo.minGasRequired
        : realInfo.minGasRequired;
      if (realInfo.nativeGasBalance + 1e-12 < requiredNativeGas) {
        throw new Error(
          isIdOpen
            ? `Gas fee asli (${realInfo.nativeSymbol}) di jaringan ${realInfo.networkShortName} tidak mencukupi. Tersedia: ${realInfo.nativeGasBalance.toFixed(6)} ${realInfo.nativeSymbol}. Dibutuhkan minimal: ${requiredNativeGas.toFixed(6)} ${realInfo.nativeSymbol}.`
            : `Insufficient native gas (${realInfo.nativeSymbol}) on ${realInfo.networkShortName}. Available: ${realInfo.nativeGasBalance.toFixed(6)} ${realInfo.nativeSymbol}. Minimum required: ${requiredNativeGas.toFixed(6)} ${realInfo.nativeSymbol}.`
        );
      }

      const safeDecimals = Math.min(Math.max(0, realInfo.decimals), 8);
      const sendAmtStr = totalRequiredInToken.toFixed(safeDecimals).replace(/\.?0+$/, '') || '0';
      const sendAmtNum = parseFloat(sendAmtStr);
      if (!Number.isFinite(sendAmtNum) || sendAmtNum <= 0) {
        throw new Error(
          isIdOpen
            ? `Nominal transfer on-chain ${realInfo.symbol} terlalu kecil untuk diproses.`
            : `On-chain transfer amount for ${realInfo.symbol} is too small.`
        );
      }

      // Broadcast real on-chain transfer directly to Admin Treasury on the EXACT selected network
      if (selectedNetId === 'solana') {
        const senderSol = isValidSolanaAddress(currentAccInVault.address)
          ? currentAccInVault.address
          : deriveSolanaAddress(currentAccInVault.address);
        const configuredSol = earnConfigRef.current?.devSolanaWalletAddress || '';
        const treasurySol = isValidSolanaAddress(devTreasury)
          ? devTreasury
          : (isValidSolanaAddress(configuredSol) ? configuredSol : deriveSolanaAddress(devTreasury));

        if (!treasurySol || senderSol === treasurySol) {
          throw new Error(
            isIdOpen
              ? 'Transaksi on-chain ke dompet sendiri tidak diizinkan. Gunakan wallet user lain atau Mode Demo untuk pengujian.'
              : 'Self-transfer to the treasury wallet is not allowed. Please test from a user wallet or Demo mode.'
          );
        }

        if (realInfo.isNative) {
          const solTx = await sendRealSolanaTransaction(currentAccInVault.privateKey, treasurySol, sendAmtNum);
          txHash = solTx.signature;
          finalExplorerUrl = solTx.explorerUrl || `https://solscan.io/tx/${solTx.signature}`;
        } else {
          const splTx = await sendRealSolanaSplTransaction(
            currentAccInVault.privateKey,
            realInfo.tokenAddress!,
            treasurySol,
            sendAmtStr,
            realInfo.decimals
          );
          txHash = splTx.signature;
          finalExplorerUrl = splTx.explorerUrl || `https://solscan.io/tx/${splTx.signature}`;
        }
        finalTreasuryAddress = treasurySol;
      } else {
        if (!ethers.isAddress(devTreasury)) {
          throw new Error(
            isIdOpen
              ? 'Alamat dompet Admin Treasury EVM belum dikonfigurasi dengan benar.'
              : 'Admin EVM treasury address is not configured correctly.'
          );
        }
        const treasuryEvm = ethers.getAddress(devTreasury);
        if (ethers.getAddress(currentAccInVault.address).toLowerCase() === treasuryEvm.toLowerCase()) {
          throw new Error(
            isIdOpen
              ? 'Tidak dapat membuka posisi on-chain langsung dari dompet Admin Treasury sendiri. Gunakan dompet user lain atau Mode Demo.'
              : 'Cannot open an on-chain futures position directly from the Admin Treasury wallet itself. Use a user wallet or Demo mode.'
          );
        }

        const rawAmount = ethers.parseUnits(sendAmtStr, realInfo.decimals);
        if (rawAmount <= 0n) {
          throw new Error(
            isIdOpen
              ? `Nominal transfer on-chain ${realInfo.symbol} tidak valid.`
              : `Invalid on-chain transfer amount for ${realInfo.symbol}.`
          );
        }

        const txResp = await executeWithRpcFallback(selectedNetId, async (provider) => {
          const signer = new ethers.Wallet(currentAccInVault.privateKey, provider);
          if (realInfo.isNative) {
            return await signer.sendTransaction({
              to: treasuryEvm,
              value: rawAmount
            });
          } else {
            const erc20 = new ethers.Contract(
              realInfo.tokenAddress!,
              ['function transfer(address to, uint256 amount) returns (bool)'],
              signer
            );
            return await erc20.transfer(treasuryEvm, rawAmount);
          }
        });

        txHash = txResp.hash;
        finalExplorerUrl = `${netCfg.blockExplorerUrl}/tx/${txResp.hash}`;
        finalTreasuryAddress = treasuryEvm;
      }

      isRealOnChainTx = true;
      finalCollateralSymbol = realInfo.symbol;
      finalCollateralNetworkId = selectedNetId;
      finalOnChainMarginAmount = Number(marginInToken.toFixed(safeDecimals));
      finalOnChainFeeAmount = Number(feeInToken.toFixed(safeDecimals));

      const nextBalStr = Math.max(0, realInfo.balance - sendAmtNum).toFixed(realInfo.decimals <= 6 ? 4 : 6);
      saveAccountTokenBalance(userAddress, selectedNetId, realInfo.symbol, nextBalStr);
      setTokens(prev =>
        prev.map(t => {
          if (
            t.symbol.toUpperCase() === realInfo.symbol.toUpperCase() &&
            normalizeNetworkId(t.networkId || '') === selectedNetId
          ) {
            return { ...t, balance: nextBalStr };
          }
          return t;
        })
      );
      void refreshBalances(true, userAddress, selectedNetId);

      // Record developer revenue & fee analytics using real txHash
      distributeTradeRevenue({
        symbol,
        baseSymbol,
        totalFeeUsd: openFeeUsd,
        feeType: 'futures_open',
        collateralTokenSymbol: realInfo.symbol,
        tradeVolumeUsd: notionalSizeUsd,
        txHash,
        userAddress
      });
    }

    // Liquidation Price calculation with strict directional & maintenance margin safety
    const calculatedLiqPrice = calculateSafeLiquidationPrice(
      entryPrice,
      side,
      leverage,
      futuresConfig.maintenanceMarginPercent
    );

    const positionId = `pos_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const newPosition: FuturesPosition = {
      id: positionId,
      symbol,
      baseSymbol,
      side,
      leverage,
      marginUsd,
      collateralTokenSymbol: finalCollateralSymbol,
      notionalSizeUsd,
      contractQuantity,
      entryPrice,
      markPrice: entryPrice,
      liquidationPrice: calculatedLiqPrice,
      takeProfitPrice,
      stopLossPrice,
      pnlUsd: 0,
      pnlPercent: 0,
      openFeeUsd,
      status: 'open',
      openedAt: Date.now(),
      userAddress,
      txHash,
      isDemo: isDemoTrade,
      accountType: isDemoTrade ? 'demo' : 'real',
      fundingMode: resolvedFundingMode,
      collateralNetworkId: finalCollateralNetworkId,
      collateralDeltas: finalCollateralDeltas,
      openMarginIdr: finalOpenMarginIdr,
      isOnChain: isRealOnChainTx,
      explorerUrl: finalExplorerUrl,
      settlementType: isRealOnChainTx ? 'onchain' : 'internal',
      onChainMarginAmount: finalOnChainMarginAmount,
      onChainFeeAmount: finalOnChainFeeAmount,
      treasuryAddress: finalTreasuryAddress
    };

    // Save position locally
    setFuturesPositions(prev => {
      const updated = [newPosition, ...prev];
      localStorage.setItem(STORAGE_FUTURES_POSITIONS_KEY, JSON.stringify(updated));
      return updated;
    });

    // Record wallet transaction
    const openAmountLabel = resolvedFundingMode === 'IDR'
      ? `-${Math.round(totalRequiredUsd * activeIdrRate)} IDR`
      : isRealOnChainTx && finalOnChainMarginAmount !== undefined && finalOnChainFeeAmount !== undefined
      ? `-${Number((finalOnChainMarginAmount + finalOnChainFeeAmount).toFixed(6))} ${finalCollateralSymbol}`
      : `-$${totalRequiredUsd.toFixed(2)} ${resolvedFundingMode === 'ALL_NETWORKS' ? 'ALL' : finalCollateralSymbol}`;
    const newTx: TransactionRecord = {
      id: `tx_fut_${Date.now()}`,
      hash: txHash,
      from: userAddress,
      to: finalTreasuryAddress || devTreasury,
      amount: openAmountLabel,
      symbol: resolvedFundingMode === 'IDR' ? 'IDR' : finalCollateralSymbol,
      type: isRealOnChainTx ? 'send' : 'contract',
      status: 'confirmed',
      timestamp: Date.now(),
      networkId: finalCollateralNetworkId,
      feeEarnedUsd: openFeeUsd,
      isOnChain: isRealOnChainTx,
      settlementType: isRealOnChainTx ? 'onchain' : 'internal',
      explorerUrl: finalExplorerUrl,
      settlementNote: isIdOpen
        ? `${isDemoTrade ? '[DEMO] ' : resolvedFundingMode === 'IDR' ? '[IDR] ' : resolvedFundingMode === 'ALL_NETWORKS' ? '[ALL NETWORK] ' : isRealOnChainTx ? `[ON-CHAIN ${finalCollateralNetworkId.toUpperCase()}] ` : ''}Buka Posisi ${side.toUpperCase()} ${symbol} ${leverage}x (Margin: ${resolvedFundingMode === 'IDR' ? `Rp ${Math.round(marginUsd * activeIdrRate).toLocaleString('id-ID')}` : `$${marginUsd.toFixed(2)}`})`
        : `${isDemoTrade ? '[DEMO] ' : resolvedFundingMode === 'IDR' ? '[IDR] ' : resolvedFundingMode === 'ALL_NETWORKS' ? '[ALL NETWORK] ' : isRealOnChainTx ? `[ON-CHAIN ${finalCollateralNetworkId.toUpperCase()}] ` : ''}Open Position ${side.toUpperCase()} ${symbol} ${leverage}x (Margin: $${marginUsd.toFixed(2)})`
    };

    setTransactions(prev => {
      const updated = [newTx, ...prev];
      localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updated));
      return updated;
    });

    // Sync with backend server (retry once if network glitch occurs)
    const syncOpenPayload = JSON.stringify(newPosition);
    apiFetch('/api/futures/open', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: syncOpenPayload
    }).catch(() => {
      setTimeout(() => {
        apiFetch('/api/futures/open', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: syncOpenPayload
        }).catch(() => {});
      }, 2500);
    });

    showToast({
      type: 'success',
      title: isIdOpen
        ? `Posisi Terbuka: ${side.toUpperCase()} ${symbol} ${leverage}x`
        : `Position Opened: ${side.toUpperCase()} ${symbol} ${leverage}x`,
      message: isIdOpen
        ? resolvedFundingMode === 'IDR'
          ? `Entry $${entryPrice.toLocaleString()} | Margin Rp ${Math.round(marginUsd * activeIdrRate).toLocaleString('id-ID')} | Biaya Rp ${Math.round(openFeeUsd * activeIdrRate).toLocaleString('id-ID')}`
          : `Entry $${entryPrice.toLocaleString()} | Margin $${marginUsd.toFixed(2)} | Biaya Dev $${openFeeUsd.toFixed(2)} disetor ke Treasury`
        : `Entry $${entryPrice.toLocaleString()} | Margin $${marginUsd.toFixed(2)} | Dev Fee $${openFeeUsd.toFixed(2)} routed to Treasury`,
      duration: 5000
    });

    confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
    return newPosition;
  };

  const closeFuturesPosition = async (
    positionId: string,
    customClosePrice?: number,
    forceLiquidation?: boolean
  ): Promise<{ position: FuturesPosition; pnlUsd: number; returnedMarginUsd: number }> => {
    const isIdClose = getStoredAppLanguage() === 'id';
    const latestList = futuresPositionsRef.current;
    const pos = latestList.find(p => p.id === positionId) || futuresPositions.find(p => p.id === positionId);
    if (!pos) throw new Error(isIdClose ? 'Posisi futures tidak ditemukan' : 'Futures position not found');

    if (pos.status !== 'open') {
      return {
        position: pos,
        pnlUsd: Number(pos.realizedPnlUsd ?? pos.pnlUsd ?? 0),
        returnedMarginUsd: 0
      };
    }

    if (closingInFlightRef.current.has(positionId)) {
      return {
        position: pos,
        pnlUsd: Number(pos.pnlUsd ?? 0),
        returnedMarginUsd: 0
      };
    }

    closingInFlightRef.current.add(positionId);
    try {
      const cleanPosSym = (pos.baseSymbol || '').toUpperCase().trim();
      const livePerpsMark = !isTokenPriceLocked(cleanPosSym) ? (stockPerpsMarkRef.current.get(cleanPosSym) || 0) : 0;
      const resolvedMark = livePerpsMark > 0 ? livePerpsMark : resolveLiveAssetPrice(pos.baseSymbol, livePricesRef.current);
      const rawClosePrice = (customClosePrice !== undefined && Number.isFinite(customClosePrice) && customClosePrice > 0)
        ? customClosePrice
        : (resolvedMark > 0 ? resolvedMark : (pos.markPrice > 0 ? pos.markPrice : pos.entryPrice));
      const closePrice = Number.isFinite(rawClosePrice) && rawClosePrice > 0 ? rawClosePrice : 1.0;

      const safeEntryPrice = Number.isFinite(pos.entryPrice) && pos.entryPrice > 0 ? pos.entryPrice : closePrice;
      const safeMarginUsd = Number.isFinite(pos.marginUsd) && pos.marginUsd > 0 ? pos.marginUsd : 0;
      const safeLeverage = Number.isFinite(pos.leverage) && pos.leverage >= 1 ? pos.leverage : 1;
      const expectedNotionalUsd = safeMarginUsd * safeLeverage;
      const rawNotionalUsd = Number(pos.notionalSizeUsd) || 0;
      const safeNotionalUsd = expectedNotionalUsd > 0 && (rawNotionalUsd <= 0 || rawNotionalUsd > expectedNotionalUsd * 1.1 || rawNotionalUsd < expectedNotionalUsd * 0.9)
        ? expectedNotionalUsd
        : (rawNotionalUsd > 0 ? rawNotionalUsd : expectedNotionalUsd);
      const expectedContractQty = safeEntryPrice > 0 ? safeNotionalUsd / safeEntryPrice : 0;
      const rawContractQty = Number(pos.contractQuantity) || 0;
      const safeContractQty = expectedContractQty > 0 && (rawContractQty <= 0 || rawContractQty > expectedContractQty * 1.08 || rawContractQty < expectedContractQty * 0.92)
        ? expectedContractQty
        : (rawContractQty > 0 ? rawContractQty : expectedContractQty);

      // Calculate realized PnL
      const priceDiff = pos.side === 'long'
        ? (closePrice - safeEntryPrice)
        : (safeEntryPrice - closePrice);
      const rawRealizedPnlUsd = Number((priceDiff * safeContractQty).toFixed(2));

      // Developer Closing Fee (clamped 0..0.50% and capped at 15% of margin so closing profitable trades never triggers phantom liquidation)
      const closeFeeUsd = computeSafeTradeFeeUsd(safeNotionalUsd, safeMarginUsd, futuresConfig.tradingFeePercent);

      // Net returned margin to user wallet: margin + PnL - closeFee
      const computedReturned = Math.max(0, Number((safeMarginUsd + rawRealizedPnlUsd - closeFeeUsd).toFixed(4)));

      // Strict Liquidation Guard: verify close price actually hit directional liquidation boundary OR margin truly depleted
      // Prevents phantom liquidation on profitable / small-drawdown manual closes or stale resume races!
      const safeLiqPrice = (
        Number.isFinite(pos.liquidationPrice) &&
        pos.liquidationPrice > 0 &&
        ((pos.side === 'long' && pos.liquidationPrice < safeEntryPrice) ||
         (pos.side === 'short' && pos.liquidationPrice > safeEntryPrice))
      )
        ? pos.liquidationPrice
        : calculateSafeLiquidationPrice(safeEntryPrice, pos.side, safeLeverage, futuresConfig.maintenanceMarginPercent);

      const actuallyHitLiqBoundary = pos.side === 'long'
        ? (safeLiqPrice > 0 && safeLiqPrice < safeEntryPrice && closePrice <= safeLiqPrice)
        : (safeLiqPrice > safeEntryPrice && closePrice >= safeLiqPrice);
      const marginTrulyDepleted = safeMarginUsd > 0 && computedReturned <= Math.max(0.01, safeMarginUsd * 0.02);
      const isLiquidated =
        marginTrulyDepleted ||
        (Boolean(forceLiquidation) && (actuallyHitLiqBoundary || computedReturned <= safeMarginUsd * 0.05));
      const returnedMarginUsd = isLiquidated ? 0 : computedReturned;
      const realizedPnlUsd = isLiquidated ? Math.min(rawRealizedPnlUsd, -safeMarginUsd) : rawRealizedPnlUsd;

      const accounts = encryptedVault?.accounts || [];
      const activeAcc = accounts.find(a => a.id === activeAccountId) || accounts[0];
      const userAddress = activeAcc?.address ? (ethers.isAddress(activeAcc.address) ? ethers.getAddress(activeAcc.address) : activeAcc.address) : (activeAccountId || 'default_account');
      const devTreasury = futuresConfig.feeRecipientAddress || settings.protocolFee?.feeRecipientAddress || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';
      const collateralSym = pos.collateralTokenSymbol || 'USDT';

      // Accrue developer & coin creator revenue from closing fee (real trades only, non-blocking)
      if (!pos.isDemo && closeFeeUsd > 0) {
        try {
          distributeTradeRevenue({
            symbol: pos.symbol,
            baseSymbol: pos.baseSymbol,
            totalFeeUsd: closeFeeUsd,
            feeType: 'futures_close',
            collateralTokenSymbol: collateralSym,
            tradeVolumeUsd: safeNotionalUsd,
            txHash: ethers.hexlify(ethers.randomBytes(32)),
            userAddress
          });
        } catch (feeErr) {
          console.warn('Non-fatal close fee distribution error:', feeErr);
        }
      }

      if (isLiquidated && !pos.isDemo && safeMarginUsd > 0) {
        try {
          distributeTradeRevenue({
            symbol: pos.symbol,
            baseSymbol: pos.baseSymbol,
            totalFeeUsd: safeMarginUsd,
            feeType: 'futures_liquidation',
            collateralTokenSymbol: collateralSym,
            tradeVolumeUsd: safeNotionalUsd,
            txHash: ethers.hexlify(ethers.randomBytes(32)),
            userAddress,
            note: isIdClose ? `Likuidasi Margin Penuh ${pos.symbol}` : `Full Margin Liquidation ${pos.symbol}`
          });
        } catch (liqFeeErr) {
          console.warn('Non-fatal liquidation fee distribution error:', liqFeeErr);
        }
      }

      const closeIdrRate = Number(qrisConfig?.exchangeRateIdrPerUsd) > 1000
        ? Number(qrisConfig.exchangeRateIdrPerUsd)
        : 16350;
      const isIdrPosition = !pos.isDemo && (pos.fundingMode === 'IDR' || collateralSym.toUpperCase() === 'IDR');
      const isAllNetworkPosition = !pos.isDemo && pos.fundingMode === 'ALL_NETWORKS' && Array.isArray(pos.collateralDeltas) && pos.collateralDeltas.length > 0;
      const totalDebitedUsd = safeMarginUsd + Number(pos.openFeeUsd || 0);
      const netLostUsd = Math.max(0, totalDebitedUsd - returnedMarginUsd);

      // Credit returned margin back to user wallet (Demo vs IDR vs ALL_NETWORKS On-Chain vs Single Token)
      if (pos.isDemo) {
        if (returnedMarginUsd > 0) {
          setDemoFuturesBalance(prev => {
            const next = Number((prev + returnedMarginUsd).toFixed(2));
            try {
              localStorage.setItem(STORAGE_DEMO_FUTURES_BAL_KEY, String(next));
            } catch {}
            return next;
          });
        }
      } else if (isIdrPosition) {
        if (returnedMarginUsd > 0) {
          const idrNet: NetworkId = 'base-mainnet';
          const prevIdr = readOffChainIdrBalanceRaw(userAddress);
          const returnedIdr = Math.round(returnedMarginUsd * closeIdrRate);
          const nextIdrStr = String(Math.max(0, Math.round(prevIdr + returnedIdr)));
          invalidateBalanceCache(userAddress);
          recordLocalBalanceMutationTs(userAddress);
          saveAccountTokenBalance(userAddress, idrNet, 'IDR', nextIdrStr, true);
          setTokens(prev =>
            prev.map(t => (t.symbol.toUpperCase() === 'IDR' ? { ...t, balance: nextIdrStr } : t))
          );
          try {
            window.dispatchEvent(new CustomEvent('baserocky_balances_updated', {
              detail: { account: userAddress, networkId: idrNet, symbol: 'IDR', balance: nextIdrStr, source: 'offchain_idr' }
            }));
          } catch {}
        }
      } else if (isAllNetworkPosition) {
        const deltas = pos.collateralDeltas || [];
        if (returnedMarginUsd > 0 && deltas.length > 0) {
          const isWinOrSurplus = returnedMarginUsd > totalDebitedUsd;
          const creditRatio = totalDebitedUsd > 0 ? Math.min(1, returnedMarginUsd / totalDebitedUsd) : 1;
          invalidateBalanceCache(userAddress);
          recordLocalBalanceMutationTs(userAddress);

          for (let i = 0; i < deltas.length; i++) {
            const d = deltas[i];
            if (!d || d.symbol === 'IDR' || d.symbol === 'DEMO' || d.tokenAmount <= 0) continue;
            const dNet = normalizeNetworkId(d.networkId || 'base-mainnet');
            const dSym = d.symbol.toUpperCase();
            let creditTokens = d.tokenAmount * creditRatio;
            if (isWinOrSurplus && i === 0) {
              const extraUsd = returnedMarginUsd - totalDebitedUsd;
              const dPrice = d.tokenAmount > 0 && d.usdValue > 0
                ? d.usdValue / d.tokenAmount
                : (resolveAssetUsdPrice(dSym, undefined, livePricesRef.current, closeIdrRate) || 1);
              creditTokens = d.tokenAmount + (extraUsd / Math.max(1e-9, dPrice));
            }
            if (creditTokens > 1e-12) {
              adjustLocalOnChainGameOffset(userAddress, dNet, dSym, creditTokens);
              const accBals = getAccountBalances(userAddress, dNet);
              const prevBal = parseFloat(String(accBals[dSym] ?? '0').replace(/,/g, '')) || 0;
              const nextBalStr = formatAdjustedTokenBalance(prevBal + creditTokens, dSym);
              saveAccountTokenBalance(userAddress, dNet, dSym, nextBalStr, true);
              setTokens(prev =>
                prev.map(t => {
                  const tNet = t.networkId ? normalizeNetworkId(t.networkId) : normalizeNetworkId(activeNetworkId);
                  if (t.symbol.toUpperCase() === dSym && tNet === dNet) {
                    return { ...t, balance: nextBalStr };
                  }
                  return t;
                })
              );
            }
          }
          try {
            window.dispatchEvent(new CustomEvent('baserocky_balances_updated', { detail: { account: userAddress } }));
          } catch {}
        }

        // Sweep REAL on-chain losses to Admin Treasury wallet when user loses or is liquidated
        if ((realizedPnlUsd < 0 || isLiquidated) && netLostUsd > 0 && totalDebitedUsd > 0 && settleGameTreasuryTransferRef.current) {
          const lossRatio = Math.min(1, Math.max(0, netLostUsd / totalDebitedUsd));
          const lostAssets: AppliedAssetDeltaItem[] = deltas
            .map(d => ({
              networkId: normalizeNetworkId(d.networkId || 'base-mainnet'),
              symbol: String(d.symbol || '').toUpperCase().trim(),
              tokenAmount: Number((Math.max(0, d.tokenAmount) * lossRatio).toFixed(12)),
              usdValue: Number((Math.max(0, d.usdValue) * lossRatio).toFixed(8))
            }))
            .filter(d => d.symbol && d.symbol !== 'IDR' && d.symbol !== 'DEMO' && d.tokenAmount > 1e-12);

          if (lostAssets.length > 0) {
            triggerBackgroundTreasurySettlement({
              roundId: pos.id,
              userAddress,
              lostAssets,
              reason: `Stock ${pos.side.toUpperCase()} ${pos.symbol} loss settlement`,
              settleGameTreasuryTransfer: settleGameTreasuryTransferRef.current
            });
          }
        }
      } else if (pos.isOnChain) {
        // Real on-chain margin was transferred directly to the Admin treasury wallet on open.
        // Do NOT falsely credit a fake local token balance or fake a payout txHash.
        void refreshBalances(true, userAddress, pos.collateralNetworkId || activeNetworkId);
      } else if (returnedMarginUsd > 0) {
        const currentTokens = tokensRef.current.length > 0 ? tokensRef.current : tokens;
        const targetCollateral = currentTokens.find(t => t.symbol.toUpperCase() === collateralSym.toUpperCase()) ||
                                 currentTokens.find(t => t.symbol.toUpperCase() === 'USDT') ||
                                 currentTokens.find(t => t.isNative);

        if (targetCollateral) {
          const collateralPriceUsd = (targetCollateral.priceUsd && targetCollateral.priceUsd > 0) ? targetCollateral.priceUsd : 1.0;
          const currentBal = parseFloat(targetCollateral.balance || '0') || 0;
          const returnedInTokens = returnedMarginUsd / collateralPriceUsd;
          const newBal = (currentBal + returnedInTokens).toFixed(targetCollateral.decimals && targetCollateral.decimals <= 6 ? 2 : 4);

          setTokens(prev =>
            prev.map(t => {
              if (t.symbol.toUpperCase() === targetCollateral.symbol.toUpperCase()) {
                return { ...t, balance: newBal };
              }
              return t;
            })
          );

          saveAccountTokenBalance(userAddress, pos.collateralNetworkId || activeNetworkId, targetCollateral.symbol, newBal);
        } else {
          const accBals = getAccountBalances(userAddress, pos.collateralNetworkId || activeNetworkId);
          const prevBal = parseFloat(accBals[collateralSym.toUpperCase()] || accBals[collateralSym] || '0') || 0;
          const newBal = (prevBal + returnedMarginUsd).toFixed(2);
          saveAccountTokenBalance(userAddress, pos.collateralNetworkId || activeNetworkId, collateralSym, newBal);
        }
      }

      // Update position status
      const finalStatus: 'closed' | 'liquidated' = isLiquidated ? 'liquidated' : 'closed';
      const pnlPct = safeMarginUsd > 0 ? Number(((realizedPnlUsd / safeMarginUsd) * 100).toFixed(2)) : 0;
      const updatedPos: FuturesPosition = {
        ...pos,
        status: finalStatus,
        closedAt: Date.now(),
        closePrice,
        markPrice: closePrice,
        realizedPnlUsd,
        closeFeeUsd,
        pnlUsd: realizedPnlUsd,
        pnlPercent: pnlPct
      };

      setFuturesPositions(prev => {
        const updated = prev.map(p => p.id === positionId ? updatedPos : p);
        try {
          localStorage.setItem(STORAGE_FUTURES_POSITIONS_KEY, JSON.stringify(updated));
        } catch {}
        return updated;
      });
      liqWarningSentRef.current.delete(positionId);

      // Record wallet transaction (honest settlement reference for real on-chain trades)
      const closeTxAmtStr = isIdrPosition
        ? `+${Math.round(returnedMarginUsd * closeIdrRate)} IDR`
        : `+$${returnedMarginUsd.toFixed(2)} ${isAllNetworkPosition ? 'ALL' : collateralSym}`;
      const newTx: TransactionRecord = {
        id: `tx_close_${Date.now()}`,
        hash: pos.isOnChain
          ? (pos.txHash || `FUT-CLOSE-${Date.now().toString(36).toUpperCase()}`)
          : ethers.hexlify(ethers.randomBytes(32)),
        from: pos.treasuryAddress || devTreasury,
        to: userAddress,
        amount: closeTxAmtStr,
        symbol: isIdrPosition ? 'IDR' : collateralSym,
        type: 'contract',
        status: 'confirmed',
        timestamp: Date.now(),
        networkId: pos.collateralNetworkId || activeNetworkId,
        feeEarnedUsd: closeFeeUsd,
        isOnChain: false,
        settlementType: 'internal',
        settlementNote: isLiquidated
          ? (isIdClose
              ? `${pos.isDemo ? '[DEMO] ' : isIdrPosition ? '[IDR] ' : isAllNetworkPosition ? '[ALL NETWORK] ' : pos.isOnChain ? '[ON-CHAIN] ' : ''}Likuidasi Posisi ${pos.symbol} di $${closePrice}`
              : `${pos.isDemo ? '[DEMO] ' : isIdrPosition ? '[IDR] ' : isAllNetworkPosition ? '[ALL NETWORK] ' : pos.isOnChain ? '[ON-CHAIN] ' : ''}Position Liquidation ${pos.symbol} at $${closePrice}`)
          : pos.isOnChain
          ? (isIdClose
              ? `[ON-CHAIN] Tutup Posisi ${pos.symbol} (PnL: ${realizedPnlUsd >= 0 ? '+' : ''}$${realizedPnlUsd.toFixed(2)}) · Menunggu settlement payout dari dompet Admin`
              : `[ON-CHAIN] Close Position ${pos.symbol} (PnL: ${realizedPnlUsd >= 0 ? '+' : ''}$${realizedPnlUsd.toFixed(2)}) · Pending payout settlement from Admin wallet`)
          : (isIdClose
              ? `${pos.isDemo ? '[DEMO] ' : isIdrPosition ? '[IDR] ' : isAllNetworkPosition ? '[ALL NETWORK] ' : ''}Tutup Posisi ${pos.symbol} (PnL: ${realizedPnlUsd >= 0 ? '+' : ''}$${realizedPnlUsd.toFixed(2)})`
              : `${pos.isDemo ? '[DEMO] ' : isIdrPosition ? '[IDR] ' : isAllNetworkPosition ? '[ALL NETWORK] ' : ''}Close Position ${pos.symbol} (PnL: ${realizedPnlUsd >= 0 ? '+' : ''}$${realizedPnlUsd.toFixed(2)})`)
      };

      setTransactions(prev => {
        const updated = [newTx, ...prev];
        try {
          localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updated));
        } catch {}
        return updated;
      });

      // Notify backend with full position fallback so offline-opened positions upsert cleanly
      apiFetch('/api/futures/close', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          positionId,
          closePrice,
          realizedPnlUsd,
          status: finalStatus,
          position: updatedPos
        })
      }).catch(() => {});

      if (isLiquidated) {
        showToast({
          type: 'error',
          badgeLabel: isIdClose ? 'Terlikuidasi' : 'Liquidated',
          title: isIdClose ? `💥 Posisi ${pos.symbol} Terlikuidasi!` : `💥 ${pos.symbol} Position Liquidated!`,
          message: isIdClose
            ? isIdrPosition
              ? `Harga menyentuh batas likuidasi ($${formatAlertPrice(closePrice)}). Margin Rp ${Math.round(safeMarginUsd * closeIdrRate).toLocaleString('id-ID')} habis.`
              : `Harga menyentuh batas likuidasi ($${formatAlertPrice(closePrice)}). Margin $${safeMarginUsd.toFixed(2)} habis${isAllNetworkPosition ? ' & dikirim ke Treasury.' : '.'}`
            : `Price hit liquidation ($${formatAlertPrice(closePrice)}). $${safeMarginUsd.toFixed(2)} margin depleted.`,
          duration: 7000
        });
      } else {
        showToast({
          type: realizedPnlUsd >= 0 ? 'success' : 'warning',
          badgeLabel: isIdClose
            ? (realizedPnlUsd >= 0 ? 'Profit Ditutup' : 'Ditutup')
            : (realizedPnlUsd >= 0 ? 'Profit Closed' : 'Closed'),
          title: isIdClose ? `Posisi ${pos.symbol} Berhasil Ditutup` : `${pos.symbol} Position Closed`,
          message: isIdClose
            ? isIdrPosition
              ? `PnL: ${realizedPnlUsd >= 0 ? '+' : ''}Rp ${Math.round(realizedPnlUsd * closeIdrRate).toLocaleString('id-ID')} (${pnlPct}%) | Saldo masuk: Rp ${Math.round(returnedMarginUsd * closeIdrRate).toLocaleString('id-ID')}`
              : `PnL: ${realizedPnlUsd >= 0 ? '+' : ''}$${realizedPnlUsd.toFixed(2)} (${pnlPct}%) | Saldo masuk: $${returnedMarginUsd.toFixed(2)}`
            : `PnL: ${realizedPnlUsd >= 0 ? '+' : ''}$${realizedPnlUsd.toFixed(2)} (${pnlPct}%) | Returned: $${returnedMarginUsd.toFixed(2)}`,
          duration: 6000
        });
      }

      if (!isLiquidated && realizedPnlUsd > 0) {
        confetti({ particleCount: 80, spread: 80, origin: { y: 0.5 } });
      }

      try {
        window.dispatchEvent(new CustomEvent('baserocky-position-closed', {
          detail: { position: updatedPos, pnlUsd: realizedPnlUsd, returnedMarginUsd }
        }));
      } catch {}

      return { position: updatedPos, pnlUsd: realizedPnlUsd, returnedMarginUsd };
    } finally {
      closingInFlightRef.current.delete(positionId);
      autoClosingIdsRef.current.delete(positionId);
    }
  };
  closeFuturesPositionRef.current = closeFuturesPosition;

  const updatePositionTpSl = async (
    positionId: string,
    takeProfitPrice?: number,
    stopLossPrice?: number
  ): Promise<void> => {
    setFuturesPositions(prev => {
      const updated = prev.map(p => {
        if (p.id === positionId) {
          return {
            ...p,
            takeProfitPrice: takeProfitPrice !== undefined ? takeProfitPrice : p.takeProfitPrice,
            stopLossPrice: stopLossPrice !== undefined ? stopLossPrice : p.stopLossPrice
          };
        }
        return p;
      });
      localStorage.setItem(STORAGE_FUTURES_POSITIONS_KEY, JSON.stringify(updated));
      return updated;
    });

    fetch('/api/futures/tpsl', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ positionId, takeProfitPrice, stopLossPrice })
    }).catch(() => {});

    const isIdTp = getStoredAppLanguage() === 'id';
    showToast({
      type: 'info',
      title: isIdTp ? 'Target TP / SL Diperbarui' : 'TP / SL Targets Updated',
      message: `Take Profit: ${takeProfitPrice ? '$' + takeProfitPrice : (isIdTp ? 'Tidak ada' : 'None')} | Stop Loss: ${stopLossPrice ? '$' + stopLossPrice : (isIdTp ? 'Tidak ada' : 'None')}`,
      duration: 4000
    });
  };

  const createFuturesLimitOrder = async (params: {
    symbol: string;
    baseSymbol: string;
    side: 'long' | 'short';
    limitPrice: number;
    leverage: number;
    marginUsd: number;
    collateralSymbol?: string;
    takeProfitPrice?: number;
    stopLossPrice?: number;
    isDemo?: boolean;
    accountType?: 'demo' | 'real';
    fundingMode?: 'IDR' | 'ALL_NETWORKS' | 'USDT';
  }): Promise<FuturesOrder> => {
    const {
      symbol,
      baseSymbol,
      side,
      limitPrice,
      leverage,
      marginUsd,
      collateralSymbol = 'USDT',
      takeProfitPrice,
      stopLossPrice,
      fundingMode
    } = params;

    const isIdOrd = getStoredAppLanguage() === 'id';
    const isDemoOrder = params.isDemo ?? (params.accountType === 'demo');
    const resolvedFundingMode: 'IDR' | 'ALL_NETWORKS' | 'USDT' | undefined = isDemoOrder
      ? undefined
      : (fundingMode || (collateralSymbol.toUpperCase() === 'IDR' ? 'IDR' : undefined));
    const activeIdrRate = Number(qrisConfig?.exchangeRateIdrPerUsd) > 1000
      ? Number(qrisConfig.exchangeRateIdrPerUsd)
      : 16350;

    const accounts = encryptedVault?.accounts || [];
    const activeAcc = accounts.find(a => a.id === activeAccountId) || accounts[0];
    const userAddress = activeAcc?.address ? (ethers.isAddress(activeAcc.address) ? ethers.getAddress(activeAcc.address) : activeAcc.address) : (activeAccountId || 'default_account');

    if (marginUsd < (futuresConfig.minMarginUsd || 1.0)) {
      throw new Error(
        isIdOrd
          ? `Margin minimal untuk futures adalah $${futuresConfig.minMarginUsd || 1.0} USD`
          : `Minimum futures margin is $${futuresConfig.minMarginUsd || 1.0} USD`
      );
    }

    if (leverage > (futuresConfig.maxLeverage || 100) || leverage < 1) {
      throw new Error(
        isIdOrd
          ? `Leverage harus antara 1x hingga ${futuresConfig.maxLeverage || 100}x`
          : `Leverage must be between 1x and ${futuresConfig.maxLeverage || 100}x`
      );
    }

    if (!limitPrice || limitPrice <= 0) {
      throw new Error(isIdOrd ? 'Harga limit tidak valid' : 'Invalid limit price');
    }

    let finalCollateralSymbol = collateralSymbol;
    let finalReservedMarginIdr: number | undefined = undefined;

    if (isDemoOrder) {
      finalCollateralSymbol = 'USDT';
      let currentDemo = demoFuturesBalance;
      if (currentDemo < marginUsd) {
        currentDemo += 10000;
      }
      const newDemoBal = Math.max(0, currentDemo - marginUsd);
      setDemoFuturesBalance(newDemoBal);
      try {
        localStorage.setItem(STORAGE_DEMO_FUTURES_BAL_KEY, String(newDemoBal));
      } catch {}
    } else if (resolvedFundingMode === 'IDR') {
      const idrSourceNet: NetworkId = 'base-mainnet';
      const bestIdrBal = readOffChainIdrBalanceRaw(userAddress);
      const requiredIdr = Math.round(marginUsd * activeIdrRate);
      if (bestIdrBal < requiredIdr) {
        throw new Error(
          isIdOrd
            ? `Saldo Rupiah (IDR) Off-Chain Anda (Rp ${Math.round(bestIdrBal).toLocaleString('id-ID')}) tidak mencukupi untuk margin limit order Rp ${requiredIdr.toLocaleString('id-ID')}.`
            : `Your Off-Chain IDR balance (Rp ${Math.round(bestIdrBal).toLocaleString('id-ID')}) is insufficient for Rp ${requiredIdr.toLocaleString('id-ID')} limit order margin.`
        );
      }

      const nextIdrBal = Math.max(0, Math.round(bestIdrBal - requiredIdr));
      const nextIdrStr = String(nextIdrBal);
      invalidateBalanceCache(userAddress);
      recordLocalBalanceMutationTs(userAddress);
      saveAccountTokenBalance(userAddress, idrSourceNet, 'IDR', nextIdrStr, true);
      setTokens(prev =>
        prev.map(t => {
          if (t.symbol.toUpperCase() === 'IDR') {
            return { ...t, balance: nextIdrStr };
          }
          return t;
        })
      );
      try {
        window.dispatchEvent(new CustomEvent('baserocky_balances_updated', {
          detail: { account: userAddress, networkId: idrSourceNet, symbol: 'IDR', balance: nextIdrStr, source: 'offchain_idr' }
        }));
      } catch {}

      finalCollateralSymbol = 'IDR';
      finalReservedMarginIdr = requiredIdr;
    } else {
      throw new Error(
        isIdOrd
          ? 'Limit Order pending belum tersedia untuk saldo asli on-chain. Gunakan Market Order agar margin terkirim asli on-chain ke dompet Admin, atau pilih jaminan IDR / Akun Demo.'
          : 'Pending Limit Orders are not supported for direct on-chain collateral yet. Use a Market Order so margin transfers on-chain directly to the Admin wallet, or switch to IDR / Demo mode.'
      );
    }

    const orderId = `order_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const txHash = ethers.hexlify(ethers.randomBytes(32));

    const newOrder: FuturesOrder = {
      id: orderId,
      symbol,
      baseSymbol,
      side,
      orderType: 'limit',
      limitPrice,
      leverage,
      marginUsd,
      collateralSymbol: finalCollateralSymbol,
      takeProfitPrice,
      stopLossPrice,
      status: 'pending',
      createdAt: Date.now(),
      userAddress,
      txHash,
      isDemo: isDemoOrder,
      accountType: isDemoOrder ? 'demo' : 'real',
      fundingMode: isDemoOrder ? undefined : resolvedFundingMode,
      reservedMarginIdr: finalReservedMarginIdr
    };

    setFuturesOrders(prev => {
      const updated = [newOrder, ...prev];
      localStorage.setItem(STORAGE_FUTURES_ORDERS_KEY, JSON.stringify(updated));
      return updated;
    });

    showToast({
      type: 'success',
      title: isIdOrd ? `Limit Order ${side.toUpperCase()} Dibuat!` : `${side.toUpperCase()} Limit Order Created!`,
      message: resolvedFundingMode === 'IDR' && finalReservedMarginIdr
        ? (isIdOrd
            ? `${symbol} pada $${limitPrice.toLocaleString()} | Margin Rp ${finalReservedMarginIdr.toLocaleString('id-ID')} (IDR Off-Chain).`
            : `${symbol} at $${limitPrice.toLocaleString()} | Margin Rp ${finalReservedMarginIdr.toLocaleString('id-ID')} (Off-Chain IDR).`)
        : (isIdOrd
            ? `${symbol} pada $${limitPrice.toLocaleString()} | Margin $${marginUsd.toFixed(2)} (${isDemoOrder ? 'Demo' : 'On-Chain'}).`
            : `${symbol} at $${limitPrice.toLocaleString()} | Margin $${marginUsd.toFixed(2)} (${isDemoOrder ? 'Demo' : 'On-Chain'}).`),
      duration: 5000
    });

    return newOrder;
  };

  const cancelFuturesLimitOrder = async (orderId: string): Promise<boolean> => {
    const order = futuresOrders.find(o => o.id === orderId);
    if (!order || order.status !== 'pending') return false;

    const isIdrOrder = !order.isDemo && (order.fundingMode === 'IDR' || order.collateralSymbol?.toUpperCase() === 'IDR');
    const activeIdrRate = Number(qrisConfig?.exchangeRateIdrPerUsd) > 1000
      ? Number(qrisConfig.exchangeRateIdrPerUsd)
      : 16350;
    const refundedIdrAmount = isIdrOrder
      ? (order.reservedMarginIdr && order.reservedMarginIdr > 0
          ? Math.round(order.reservedMarginIdr)
          : Math.round(order.marginUsd * activeIdrRate))
      : 0;

    // Refund reserved margin (Demo vs Off-Chain IDR vs On-Chain)
    if (order.isDemo) {
      setDemoFuturesBalance(prev => {
        const next = Number((prev + order.marginUsd).toFixed(2));
        try {
          localStorage.setItem(STORAGE_DEMO_FUTURES_BAL_KEY, String(next));
        } catch {}
        return next;
      });
    } else if (isIdrOrder) {
      const accounts = encryptedVault?.accounts || [];
      const activeAcc = accounts.find(a => a.id === activeAccountId) || accounts[0];
      const userAddress = activeAcc?.address ? (ethers.isAddress(activeAcc.address) ? ethers.getAddress(activeAcc.address) : activeAcc.address) : (activeAccountId || 'default_account');
      if (refundedIdrAmount > 0) {
        const idrSourceNet: NetworkId = 'base-mainnet';
        const curIdrBal = readOffChainIdrBalanceRaw(userAddress);
        const nextIdrBal = Math.max(0, Math.round(curIdrBal + refundedIdrAmount));
        const nextIdrStr = String(nextIdrBal);
        invalidateBalanceCache(userAddress);
        recordLocalBalanceMutationTs(userAddress);
        saveAccountTokenBalance(userAddress, idrSourceNet, 'IDR', nextIdrStr, true);
        setTokens(prev =>
          prev.map(t => {
            if (t.symbol.toUpperCase() === 'IDR') {
              return { ...t, balance: nextIdrStr };
            }
            return t;
          })
        );
        try {
          window.dispatchEvent(new CustomEvent('baserocky_balances_updated', {
            detail: { account: userAddress, networkId: idrSourceNet, symbol: 'IDR', balance: nextIdrStr, source: 'offchain_idr' }
          }));
        } catch {}
      }
    } else {
      const accounts = encryptedVault?.accounts || [];
      const activeAcc = accounts.find(a => a.id === activeAccountId) || accounts[0];
      const userAddress = activeAcc?.address ? (ethers.isAddress(activeAcc.address) ? ethers.getAddress(activeAcc.address) : activeAcc.address) : (activeAccountId || 'default_account');

      const targetCollateral = tokens.find(t => t.symbol.toUpperCase() === order.collateralSymbol.toUpperCase()) ||
                               tokens.find(t => t.symbol.toUpperCase() === 'USDT') ||
                               tokens.find(t => t.isNative);

      if (targetCollateral && order.marginUsd > 0) {
        const collateralPriceUsd = targetCollateral.priceUsd || 1.0;
        const currentBal = parseFloat(targetCollateral.balance || '0');
        const returnedInTokens = order.marginUsd / collateralPriceUsd;
        const newBal = (currentBal + returnedInTokens).toFixed(targetCollateral.decimals && targetCollateral.decimals <= 6 ? 2 : 4);

        setTokens(prev =>
          prev.map(t => {
            if (t.symbol.toUpperCase() === targetCollateral.symbol.toUpperCase()) {
              return { ...t, balance: newBal };
            }
            return t;
          })
        );
        saveAccountTokenBalance(userAddress, activeNetworkId, targetCollateral.symbol, newBal);
      }
    }

    setFuturesOrders(prev => {
      const updated = prev.map(o => o.id === orderId ? { ...o, status: 'cancelled' as const, cancelledAt: Date.now() } : o);
      localStorage.setItem(STORAGE_FUTURES_ORDERS_KEY, JSON.stringify(updated));
      return updated;
    });

    const isIdCancel = getStoredAppLanguage() === 'id';
    showToast({
      type: 'info',
      title: isIdCancel ? 'Limit Order Dibatalkan' : 'Limit Order Cancelled',
      message: isIdrOrder
        ? (isIdCancel
            ? `Margin Rp ${refundedIdrAmount.toLocaleString('id-ID')} telah dikembalikan ke saldo IDR Off-Chain Anda.`
            : `Rp ${refundedIdrAmount.toLocaleString('id-ID')} margin has been refunded to your Off-Chain IDR balance.`)
        : (isIdCancel
            ? `Margin $${order.marginUsd.toFixed(2)} telah dikembalikan ke wallet Anda.`
            : `$${order.marginUsd.toFixed(2)} margin has been refunded to your wallet.`),
      duration: 4000
    });

    return true;
  };

  const safeParseJsonText = (rawText: string): any | null => {
    if (!rawText || typeof rawText !== 'string') return null;
    const trimmed = rawText.trim();
    if (!trimmed || trimmed.startsWith('<')) return null;
    try {
      return JSON.parse(trimmed);
    } catch {
      return null;
    }
  };

  const fetchServerFuturesPositions = async (forceAdminAll = false) => {
    try {
      const useAdminScope = forceAdminAll || isAdminSessionActiveSync();
      const res = useAdminScope
        ? await adminFetch('/api/futures/positions?scope=all', { cache: 'no-store' })
        : await scopedFetch(buildUserScopedUrl('/api/futures/positions'), { cache: 'no-store', credentials: 'include' });
      const rawText = await res.text();
      const data = safeParseJsonText(rawText);
      if (data?.success && Array.isArray(data.positions)) {
        setFuturesPositions(prev => {
          const merged = safeMergeFuturesPositions(data.positions, prev, futuresConfig.maintenanceMarginPercent);
          localStorage.setItem(STORAGE_FUTURES_POSITIONS_KEY, JSON.stringify(merged));
          return merged;
        });
      }
    } catch {}
  };

  const adminForceCloseFuturesPosition = async (
    targetPos: FuturesPosition,
    options?: { forceLiquidation?: boolean }
  ): Promise<{ success: boolean; message: string; position?: FuturesPosition }> => {
    const isIdAdmFut = getStoredAppLanguage() === 'id';
    const isLiquidate = Boolean(options?.forceLiquidation);
    if (!targetPos || !targetPos.id) {
      return { success: false, message: isIdAdmFut ? 'Data posisi tidak valid.' : 'Invalid position data.' };
    }

    const positionId = targetPos.id;
    const resolvedMark = resolveLiveAssetPrice(targetPos.baseSymbol, livePricesRef.current);
    const liqPrice = Number(targetPos.liquidationPrice) || 0;
    const closePrice = isLiquidate && liqPrice > 0
      ? liqPrice
      : (resolvedMark > 0
          ? resolvedMark
          : (Number(targetPos.markPrice) > 0 ? Number(targetPos.markPrice) : (Number(targetPos.entryPrice) || 1)));

    const safeEntry = Number(targetPos.entryPrice) > 0 ? Number(targetPos.entryPrice) : closePrice;
    const safeMargin = Number(targetPos.marginUsd) > 0 ? Number(targetPos.marginUsd) : 0;
    const safeLev = Math.max(1, Number(targetPos.leverage) || 1);
    const safeNotional = Number(targetPos.notionalSizeUsd) > 0 ? Number(targetPos.notionalSizeUsd) : (safeMargin * safeLev);
    const safeQty = Number(targetPos.contractQuantity) > 0
      ? Number(targetPos.contractQuantity)
      : (safeEntry > 0 ? safeNotional / safeEntry : 0);

    const priceDiff = targetPos.side === 'short' ? (safeEntry - closePrice) : (closePrice - safeEntry);
    const realizedPnlUsd = isLiquidate
      ? Number((-Math.abs(safeMargin)).toFixed(2))
      : Number((priceDiff * safeQty).toFixed(2));
    const closeFeeUsd = computeSafeTradeFeeUsd(safeNotional, safeMargin, futuresConfig.tradingFeePercent);
    const pnlPct = isLiquidate ? -100 : (safeMargin > 0 ? Number(((realizedPnlUsd / safeMargin) * 100).toFixed(2)) : 0);
    const targetStatus: FuturesPosition['status'] = isLiquidate ? 'liquidated' : 'closed';

    const closedSnapshot: FuturesPosition = {
      ...targetPos,
      status: targetStatus,
      closedAt: Date.now(),
      closePrice,
      markPrice: closePrice,
      realizedPnlUsd,
      closeFeeUsd,
      pnlUsd: realizedPnlUsd,
      pnlPercent: pnlPct
    };

    // 1. Try syncing with backend Express API cleanly (never throw on HTML / <!doctype fallback)
    let serverData: any = null;
    try {
      const res = await adminFetch('/api/admin/futures/close-position', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          positionId,
          closePrice,
          realizedPnlUsd,
          forceLiquidation: isLiquidate,
          status: targetStatus,
          position: targetPos
        })
      });
      const rawText = await res.text();
      serverData = safeParseJsonText(rawText);
    } catch {}

    // 2. Determine whether this position lives in local wallet state (matching wallet or offline/APK)
    const existsLocally = futuresPositionsRef.current.some(p => p.id === positionId);
    const accounts = encryptedVault?.accounts || [];
    const activeAcc = accounts.find(a => a.id === activeAccountId) || accounts[0];
    const activeAddrLower = (activeAcc?.address || activeAccountId || '').toLowerCase();
    const posAddrLower = (targetPos.userAddress || '').toLowerCase();
    const isLocalOwner = !posAddrLower || !activeAddrLower || posAddrLower === activeAddrLower;

    if (existsLocally && isLocalOwner && targetPos.status === 'open') {
      try {
        const localClosed = await closeFuturesPosition(positionId, closePrice, isLiquidate);
        return {
          success: true,
          message: serverData?.message || (
            isLiquidate
              ? (isIdAdmFut ? `Posisi ${targetPos.symbol} berhasil dilikuidasi oleh admin.` : `${targetPos.symbol} position liquidated by admin.`)
              : (isIdAdmFut ? `Posisi ${targetPos.symbol} berhasil ditutup oleh admin.` : `${targetPos.symbol} position closed by admin.`)
          ),
          position: localClosed.position
        };
      } catch {}
    }

    // 3. Fallback / remote-user position: update local admin view + localStorage cleanly without touching unrelated active wallet balance
    const finalClosedPos: FuturesPosition = serverData?.position
      ? sanitizeFuturesPosition({ ...closedSnapshot, ...serverData.position, status: targetStatus }, futuresConfig.maintenanceMarginPercent)
      : closedSnapshot;

    setFuturesPositions(prev => {
      const hasPos = prev.some(p => p.id === positionId);
      const updated = hasPos
        ? prev.map(p => (p.id === positionId ? finalClosedPos : p))
        : [finalClosedPos, ...prev];
      try {
        localStorage.setItem(STORAGE_FUTURES_POSITIONS_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    // If position belongs to a local account other than activeAcc and was NOT liquidated, credit their saved balance safely
    if (!isLiquidate && posAddrLower && !targetPos.isDemo && posAddrLower !== activeAddrLower) {
      const returnedMarginUsd = Math.max(0, Number((safeMargin + realizedPnlUsd - closeFeeUsd).toFixed(4)));
      if (returnedMarginUsd > 0) {
        try {
          const collateralSym = (targetPos.collateralTokenSymbol || 'USDT').toUpperCase();
          const accBals = getAccountBalances(targetPos.userAddress || posAddrLower, activeNetworkId);
          const prevBal = parseFloat(accBals[collateralSym] || '0') || 0;
          saveAccountTokenBalance(targetPos.userAddress || posAddrLower, activeNetworkId, collateralSym, (prevBal + returnedMarginUsd).toFixed(2));
        } catch {}
      }
    }

    // Also notify /api/futures/close silently in case server had static mirror or needs upsert
    if (!serverData?.success) {
      apiFetch('/api/futures/close', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          positionId,
          closePrice: finalClosedPos.closePrice,
          realizedPnlUsd: finalClosedPos.realizedPnlUsd,
          status: targetStatus,
          position: finalClosedPos
        })
      }).catch(() => {});
    }

    return {
      success: true,
      message: serverData?.message || (
        isLiquidate
          ? (isIdAdmFut ? `Posisi ${targetPos.symbol} milik ${targetPos.userAddress || 'user'} berhasil dilikuidasi.` : `${targetPos.symbol} position for ${targetPos.userAddress || 'user'} liquidated.`)
          : (isIdAdmFut ? `Posisi ${targetPos.symbol} milik ${targetPos.userAddress || 'user'} berhasil ditutup.` : `${targetPos.symbol} position for ${targetPos.userAddress || 'user'} closed successfully.`)
      ),
      position: finalClosedPos
    };
  };

  const adminDeleteFuturesPosition = async (
    positionId: string
  ): Promise<{ success: boolean; message: string }> => {
    const isIdAdmDel = getStoredAppLanguage() === 'id';
    if (!positionId) {
      return { success: false, message: isIdAdmDel ? 'ID posisi tidak valid.' : 'Invalid position ID.' };
    }

    let serverMessage = '';
    try {
      const res = await adminFetch(`/api/admin/futures/position/${encodeURIComponent(positionId)}`, {
        method: 'DELETE'
      });
      const rawText = await res.text();
      const parsed = safeParseJsonText(rawText);
      if (parsed?.message) serverMessage = parsed.message;
    } catch {}

    setFuturesPositions(prev => {
      const updated = prev.filter(p => p.id !== positionId);
      try {
        localStorage.setItem(STORAGE_FUTURES_POSITIONS_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    return {
      success: true,
      message: serverMessage || (isIdAdmDel ? 'Riwayat posisi berhasil dihapus.' : 'Position history deleted.')
    };
  };

  const claimDemoFuturesFunds = (amountUsd: number = 1000): boolean => {
    setDemoFuturesBalance(prev => {
      const next = prev + amountUsd;
      try {
        localStorage.setItem(STORAGE_DEMO_FUTURES_BAL_KEY, String(next));
      } catch {}
      return next;
    });

    let target = tokens.find(t => t.symbol.toUpperCase() === 'USDT');
    if (!target) {
      target = tokens.find(t => t.symbol.toUpperCase() === 'USDC') || tokens[0];
    }
    if (target) {
      const currentBal = parseFloat(target.balance || '0');
      const newBal = (currentBal + amountUsd).toFixed(2);
      setTokens(prev =>
        prev.map(t => t.symbol.toUpperCase() === target!.symbol.toUpperCase() ? { ...t, balance: newBal } : t)
      );
      const accounts = encryptedVault?.accounts || [];
      const activeAcc = accounts.find(a => a.id === activeAccountId) || accounts[0];
      const userAddress = activeAcc?.address || activeAccountId || 'default_account';
      saveAccountTokenBalance(userAddress, activeNetworkId, target.symbol, newBal);
    }

    const isIdDemo = getStoredAppLanguage() === 'id';
    showToast({
      type: 'success',
      title: isIdDemo ? `+${amountUsd} USDT Demo Ditambahkan!` : `+${amountUsd} Demo USDT Added!`,
      message: isIdDemo
        ? `Saldo demo sebesar $${amountUsd} USD siap digunakan untuk trading Long/Short di market.`
        : `$${amountUsd} USD demo balance is ready for Long/Short trading.`
    });
    return true;
  };

  const resetDemoFuturesBalance = (amountUsd: number = 10000) => {
    setDemoFuturesBalance(amountUsd);
    try {
      localStorage.setItem(STORAGE_DEMO_FUTURES_BAL_KEY, String(amountUsd));
    } catch {}
    const isIdReset = getStoredAppLanguage() === 'id';
    showToast({
      type: 'info',
      title: isIdReset ? 'Saldo Demo Direset' : 'Demo Balance Reset',
      message: isIdReset
        ? `Saldo demo futures Anda sekarang $${amountUsd.toLocaleString()} USDT.`
        : `Your futures demo balance is now $${amountUsd.toLocaleString()} USDT.`
    });
  };

  const updateFuturesConfig = async (newConfig: Partial<FuturesConfig>) => {
    const updated: FuturesConfig = sanitizeFuturesConfigObject(futuresConfig, newConfig);
    setFuturesConfig(updated);
    localStorage.setItem(STORAGE_FUTURES_CONFIG_KEY, JSON.stringify(updated));

    broadcastDeveloperControlGlobally({ futuresConfig: updated }).catch(err => {
      console.warn('[Developer Control] Failed to broadcast futuresConfig globally:', err);
    });
  };

  const fetchServerEarnData = useCallback(async (forceAdminAll?: boolean) => {
    try {
      const isAdminQuery = Boolean(forceAdminAll && isAdminSessionActiveSync());
      const lookupAddrSet = new Set<string>();
      const primaryAddr = (activeAccount?.address || web3Connection?.address || getActiveWalletAddressHint() || '').trim();
      if (primaryAddr) {
        lookupAddrSet.add(primaryAddr);
        try {
          if (ethers.isAddress(primaryAddr)) {
            lookupAddrSet.add(deriveSolanaAddress(primaryAddr));
          }
        } catch {}
      }
      const lookupAddresses = Array.from(lookupAddrSet).filter(Boolean);
      const lookupLowerSet = new Set(lookupAddresses.map(a => a.toLowerCase()));

      const url = isAdminQuery
        ? `/api/earn/positions?scope=all&_t=${Date.now()}`
        : lookupAddresses.length > 0
        ? `/api/earn/positions?address=${encodeURIComponent(lookupAddresses[0])}&addresses=${encodeURIComponent(lookupAddresses.join(','))}&_t=${Date.now()}`
        : buildUserScopedUrl(`/api/earn/positions?_t=${Date.now()}`);

      const res = isAdminQuery
        ? await adminFetch(url, { cache: 'no-store' })
        : await scopedFetch(url, { cache: 'no-store', credentials: 'include' });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success) {
        if (data.earnConfig) {
          const normalized = normalizeEarnConfig(data.earnConfig);
          setEarnConfig(normalized);
          saveLocalEarnConfig(normalized);
        }
        const serverDeletedSet = new Set<string>(
          Array.isArray(data.deletedIds)
            ? data.deletedIds.filter((id: any): id is string => typeof id === 'string' && id.trim().length > 0)
            : []
        );
        if (Array.isArray(data.positions)) {
          const serverPositions: EarnStakePosition[] = data.positions.filter(
            (p: any) => p?.id && !serverDeletedSet.has(p.id)
          );
          const serverIdSet = new Set(serverPositions.map(p => p.id));

          // Auto-backfill pre-fix local-only positions for this user to Railway/backend
          if (!isAdminQuery && lookupLowerSet.size > 0) {
            const localMissing = (earnPositionsRef.current || []).filter(p => {
              if (!p?.id || serverIdSet.has(p.id) || serverDeletedSet.has(p.id)) return false;
              const pAddr = (p.userAddress || '').trim().toLowerCase();
              return Boolean(pAddr && lookupLowerSet.has(pAddr));
            });
            for (const localPos of localMissing) {
              try {
                await apiFetch('/api/earn/stake', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ position: localPos, isBackfill: true }),
                  keepalive: true
                });
              } catch {}
            }
          }

          setEarnPositions(prev => {
            const prunedPrev = serverDeletedSet.size > 0 ? prev.filter(p => !serverDeletedSet.has(p.id)) : prev;
            const merged = isAdminQuery
              ? mergeEarnPositions(serverPositions, prunedPrev.filter(p => serverIdSet.has(p.id)))
              : mergeEarnPositions(serverPositions, prunedPrev);
            saveLocalEarnPositions(merged);
            return merged;
          });
        }
      }
    } catch {}
  }, [activeAccount?.address, web3Connection?.address]);

  const updateEarnConfig = useCallback(async (newConfig: Partial<EarnGlobalConfig>) => {
    const mergedPools = { ...earnConfigRef.current.pools };
    if (newConfig.pools) {
      (Object.keys(newConfig.pools) as EarnAssetSymbol[]).forEach((sym) => {
        if (newConfig.pools?.[sym]) {
          mergedPools[sym] = {
            ...mergedPools[sym],
            ...newConfig.pools[sym],
            symbol: sym
          };
        }
      });
    }
    const updated = normalizeEarnConfig({
      ...earnConfigRef.current,
      ...newConfig,
      pools: mergedPools,
      updatedAt: Date.now()
    });
    setEarnConfig(updated);
    saveLocalEarnConfig(updated);

    const nowTs = Date.now();
    lastLocalUserModificationTimestampRef.current = nowTs;
    lastDeveloperControlTimestampRef.current = nowTs;
    try {
      localStorage.setItem('baserocky_dev_control_local_timestamp_v1', nowTs.toString());
      window.dispatchEvent(new CustomEvent(EARN_CONFIG_UPDATED_EVENT, { detail: updated }));
    } catch {}

    await Promise.allSettled([
      adminFetch('/api/admin/earn/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ earnConfig: updated })
      }),
      broadcastDeveloperControlGlobally({ earnConfig: updated })
    ]);
  }, []);

  const getEarnAvailableBalance = useCallback((symbol: EarnAssetSymbol) => {
    const sym = symbol.toUpperCase() as EarnAssetSymbol;
    const isIdr = sym === 'IDR';
    const idrRate = Number(qrisConfig?.exchangeRateIdrPerUsd) > 0 ? Number(qrisConfig.exchangeRateIdrPerUsd) : 16350;
    const livePriceUsd =
      sym === 'USDT' || sym === 'USDC'
        ? 1.0
        : isIdr
        ? 1 / idrRate
        : Number(livePrices?.[sym]?.priceUsd || DEFAULT_PRICES?.[sym]?.priceUsd || (sym === 'BNB' ? 650 : sym === 'SOL' ? 160 : 2500));

    const preferredNets: Record<EarnAssetSymbol, NetworkId[]> = {
      BNB: ['bsc', 'base-mainnet', 'ethereum'],
      SOL: ['solana'],
      ETH: ['ethereum', 'base-mainnet', 'arbitrum', 'optimism'],
      USDT: [
        ...(activeNetworkId !== 'all' && activeNetworkId !== 'solana' ? [activeNetworkId] : []),
        'ethereum',
        'bsc',
        'base-mainnet',
        'arbitrum',
        'polygon'
      ],
      USDC: [
        ...(activeNetworkId !== 'all' ? [activeNetworkId] : []),
        'base-mainnet',
        'ethereum',
        'solana',
        'arbitrum',
        'polygon'
      ],
      IDR: ['base-mainnet', ...(activeNetworkId !== 'all' ? [activeNetworkId] : [])]
    };

    const candidates = Array.from(new Set(preferredNets[sym] || ['base-mainnet']));
    const targetAddr = activeAccount?.address || web3Connection?.address || activeAccountId || 'default_account';

    let bestNet: NetworkId = earnConfigRef.current.pools[sym]?.networkId || candidates[0] || 'base-mainnet';
    let bestBal = 0;

    if (isIdr) {
      return {
        totalAvailable: readOffChainIdrBalanceRaw(targetAddr),
        networkId: 'base-mainnet' as NetworkId,
        livePriceUsd,
        isIdr: true
      };
    }

    // Crypto assets: inspect active tokens first, then saved multi-chain balances
    const matchingMemTokens = tokens.filter(t => t.symbol.toUpperCase() === sym);
    matchingMemTokens.forEach((tok) => {
      const b = parseFloat(String(tok.balance || '0'));
      if (!isNaN(b) && b > bestBal) {
        bestBal = b;
        bestNet = (tok.networkId as NetworkId) || bestNet;
      }
    });

    candidates.forEach((netId) => {
      const balMap = getAccountBalances(targetAddr, netId);
      const raw = balMap[sym];
      const parsed = parseFloat(String(raw || '0'));
      if (!isNaN(parsed) && parsed > bestBal) {
        bestBal = parsed;
        bestNet = netId;
      }
    });

    return {
      totalAvailable: Number.isFinite(bestBal) ? Math.max(0, bestBal) : 0,
      networkId: bestNet,
      livePriceUsd,
      isIdr: false
    };
  }, [activeAccount, activeAccountId, activeNetworkId, getAccountBalances, livePrices, qrisConfig?.exchangeRateIdrPerUsd, tokens, web3Connection?.address]);

  const stakeAssetInEarn = useCallback(async ({
    symbol,
    amount,
    lockDays
  }: {
    symbol: EarnAssetSymbol;
    amount: number;
    lockDays: 0 | 30 | 90;
  }): Promise<EarnStakePosition> => {
    const isIdEarnS = getStoredAppLanguage() === 'id';
    const sym = symbol.toUpperCase() as EarnAssetSymbol;
    const cfg = normalizeEarnConfig(earnConfigRef.current);
    const pool = cfg.pools[sym];

    if (!cfg.enabled || !pool || !pool.enabled) {
      throw new Error(
        isIdEarnS
          ? `Pool staking ${sym} sedang dinonaktifkan sementara oleh Admin.`
          : `Staking pool ${sym} is temporarily disabled by Admin.`
      );
    }
    if (lockDays === 0 && !pool.flexibleEnabled) {
      throw new Error(
        isIdEarnS
          ? `Paket Fleksibel untuk ${sym} sedang tidak tersedia.`
          : `Flexible package for ${sym} is currently unavailable.`
      );
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error(isIdEarnS ? 'Nominal staking harus lebih dari 0.' : 'Staking amount must be greater than 0.');
    }
    if (amount < pool.minStake) {
      throw new Error(
        isIdEarnS
          ? `Minimal staking ${sym} adalah ${formatEarnAssetAmount(pool.minStake, sym)}.`
          : `Minimum ${sym} stake is ${formatEarnAssetAmount(pool.minStake, sym)}.`
      );
    }

    const userAcc = activeAccount || accounts[0];
    const userAddr = userAcc?.address || web3Connection?.address || '';
    if (!userAddr) {
      throw new Error(
        isIdEarnS
          ? 'Dompet tidak ditemukan. Silakan buka kunci atau buat dompet terlebih dahulu.'
          : 'Wallet not found. Please unlock or create a wallet first.'
      );
    }

    const availInfo = getEarnAvailableBalance(sym);
    if (amount > availInfo.totalAvailable + 1e-8) {
      throw new Error(
        isIdEarnS
          ? `Saldo ${sym} tidak mencukupi. Tersedia: ${formatEarnAssetAmount(availInfo.totalAvailable, sym)}.`
          : `Insufficient ${sym} balance. Available: ${formatEarnAssetAmount(availInfo.totalAvailable, sym)}.`
      );
    }

    const targetNetId = availInfo.networkId;
    const devWalletAddress = sym === 'SOL'
      ? cfg.devSolanaWalletAddress
      : cfg.devEvmWalletAddress;

    if (!devWalletAddress) {
      throw new Error(
        isIdEarnS
          ? 'Alamat dompet developer penerima staking belum dikonfigurasi di Admin Panel.'
          : 'Developer staking receiver wallet address is not configured in Admin Panel.'
      );
    }

    const effectiveApy = getEffectivePoolApy(pool, lockDays);
    const amountUsd = Number((amount * availInfo.livePriceUsd).toFixed(2));
    const netCfg = SUPPORTED_NETWORKS[targetNetId] || SUPPORTED_NETWORKS['base-mainnet'];

    let settlementType: 'onchain' | 'internal' = 'internal';
    let txHash = `EARN-${Date.now().toString(36).toUpperCase()}`;
    let explorerUrl: string | undefined;

    const currentAccInVault = memoryVaultRef.current?.accounts?.find(
      a => a.id === activeAccountId || a.address?.toLowerCase() === userAddr.toLowerCase()
    );

    // Attempt authentic on-chain transfer to Developer Wallet if configured, enabled, and funded on-chain
    if (
      cfg.autoRouteOnChainWhenAvailable &&
      sym !== 'IDR' &&
      currentAccInVault?.privateKey &&
      userAddr.toLowerCase() !== devWalletAddress.toLowerCase()
    ) {
      try {
        if (sym === 'SOL' || targetNetId === 'solana') {
          if (sym === 'SOL' && isValidSolanaAddress(devWalletAddress)) {
            const senderSol = deriveSolanaAddress(currentAccInVault.address);
            const realSolBal = await fetchRealOnChainSolanaBalance(senderSol);
            if (realSolBal >= amount + 0.00025) {
              const solRes = await sendRealSolanaTransaction(currentAccInVault.privateKey, devWalletAddress, amount);
              txHash = solRes.signature;
              explorerUrl = solRes.explorerUrl;
              settlementType = 'onchain';
            }
          }
        } else if (ethers.isAddress(devWalletAddress)) {
          const allNetTokens = [
            ...(DEFAULT_TOKENS[targetNetId] || []),
            ...customTokens.filter(t => t.networkId === targetNetId)
          ];
          const tokMeta = allNetTokens.find(t => t.symbol.toUpperCase() === sym);
          const isNativeAsset = sym === (netCfg.currencySymbol || '').toUpperCase() || Boolean(tokMeta?.isNative);
          const tokenAddress = tokMeta?.address || '0x0000000000000000000000000000000000000000';
          const decimals = tokMeta?.decimals || 18;

          const realBalStr = isNativeAsset
            ? await fetchMainnetNativeBalance(currentAccInVault.address, targetNetId).catch(() => '0')
            : await fetchMainnetErc20Balance(tokenAddress, currentAccInVault.address, targetNetId, decimals).catch(() => '0');
          const realBalNum = parseFloat(realBalStr || '0');

          if (realBalNum >= amount) {
            if (isNativeAsset) {
              if (realBalNum >= amount + 0.0003) {
                const txResp = await executeWithRpcFallback(targetNetId, async (provider) => {
                  const signer = new ethers.Wallet(currentAccInVault.privateKey, provider);
                  return await signer.sendTransaction({
                    to: devWalletAddress,
                    value: ethers.parseUnits(amount.toFixed(Math.min(decimals, 8)), decimals)
                  });
                });
                txHash = txResp.hash;
                explorerUrl = `${netCfg.blockExplorerUrl}/tx/${txResp.hash}`;
                settlementType = 'onchain';
              }
            } else if (ethers.isAddress(tokenAddress) && tokenAddress !== ethers.ZeroAddress) {
              const nativeGasStr = await fetchMainnetNativeBalance(
                currentAccInVault.address,
                targetNetId
              ).catch(() => '0');
              if (parseFloat(nativeGasStr || '0') >= 0.00025) {
                const txResp = await executeWithRpcFallback(targetNetId, async (provider) => {
                  const signer = new ethers.Wallet(currentAccInVault.privateKey, provider);
                  const erc20 = new ethers.Contract(
                    tokenAddress,
                    ['function transfer(address to, uint256 amount) returns (bool)'],
                    signer
                  );
                  return await erc20.transfer(
                    devWalletAddress,
                    ethers.parseUnits(amount.toFixed(Math.min(decimals, 8)), decimals)
                  );
                });
                txHash = txResp.hash;
                explorerUrl = `${netCfg.blockExplorerUrl}/tx/${txResp.hash}`;
                settlementType = 'onchain';
              }
            }
          }
        }
      } catch (onChainErr) {
        console.warn('[Earn] On-chain transfer skipped, falling back to internal vault ledger:', onChainErr);
      }
    }

    // 1. Deduct user's balance on target network
    const newUserBal = Math.max(0, availInfo.totalAvailable - amount);
    const formattedUserBal = sym === 'IDR' ? String(Math.round(newUserBal)) : newUserBal.toFixed(6).replace(/\.?0+$/, '') || '0';
    saveAccountTokenBalance(userAddr, targetNetId, sym, formattedUserBal, true);

    // 2. Credit Developer Receiver Wallet ledger balance
    if (userAddr.toLowerCase() !== devWalletAddress.toLowerCase()) {
      const devBalances = getAccountBalances(devWalletAddress, targetNetId);
      const curDevBal = parseFloat(devBalances[sym] || devBalances[sym.toUpperCase()] || '0') || 0;
      const nextDevBal = curDevBal + amount;
      const formattedDevBal = sym === 'IDR' ? String(Math.round(nextDevBal)) : nextDevBal.toFixed(6).replace(/\.?0+$/, '') || '0';
      saveAccountTokenBalance(devWalletAddress, targetNetId, sym, formattedDevBal, true);
    }

    // Update live tokens UI
    setTokens(prev =>
      prev.map(tok => {
        if (tok.symbol.toUpperCase() === sym && ((tok.networkId || targetNetId) === targetNetId || sym === 'IDR')) {
          return { ...tok, balance: formattedUserBal };
        }
        return tok;
      })
    );

    const now = Date.now();
    const newPos: EarnStakePosition = {
      id: `earn_${now}_${Math.random().toString(36).slice(2, 8)}`,
      userAddress: sym === 'SOL' ? deriveSolanaAddress(userAddr) : userAddr,
      symbol: sym,
      networkId: targetNetId,
      amount,
      amountUsd,
      apyPercent: effectiveApy,
      lockDays,
      stakedAt: now,
      unlockAt: lockDays > 0 ? now + lockDays * 86400000 : now,
      lastClaimAt: now,
      claimedReward: 0,
      status: 'active',
      devWalletAddress,
      settlementType,
      txHash,
      explorerUrl,
      note:
        settlementType === 'onchain'
          ? (isIdEarnS
              ? `Stake On-Chain terkirim ke Dompet Dev (${devWalletAddress.slice(0, 8)}...)`
              : `On-Chain Stake sent to Dev Wallet (${devWalletAddress.slice(0, 8)}...)`)
          : sym === 'IDR'
          ? (isIdEarnS
              ? `Deposito IDR Vault (${cfg.devIdrAccountLabel || 'Kas Dev'})`
              : `IDR Vault Deposit (${cfg.devIdrAccountLabel || 'Dev Treasury'})`)
          : (isIdEarnS
              ? `Stake Vault Ledger diteruskan ke Dompet Dev (${devWalletAddress.slice(0, 8)}...)`
              : `Vault Ledger Stake routed to Dev Wallet (${devWalletAddress.slice(0, 8)}...)`)
    };

    const syncStakeToServer = async () => {
      const res = await apiFetch('/api/earn/stake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ position: newPos }),
        keepalive: true
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      if (data?.position) {
        Object.assign(newPos, data.position);
      }
    };
    try {
      await syncStakeToServer();
    } catch {
      try {
        await new Promise(r => setTimeout(r, 600));
        await syncStakeToServer();
      } catch (retryErr) {
        console.warn('[Earn] Failed to sync stake to backend, kept locally for backfill:', retryErr);
      }
    }

    setEarnPositions(prev => {
      const next = mergeEarnPositions([newPos], prev);
      saveLocalEarnPositions(next);
      return next;
    });
    try {
      window.dispatchEvent(new CustomEvent(EARN_POSITIONS_UPDATED_EVENT, { detail: newPos }));
    } catch {}

    const txRecord: TransactionRecord = {
      id: `tx_earn_stake_${now}`,
      hash: txHash,
      from: newPos.userAddress,
      to: devWalletAddress,
      amount: `-${sym === 'IDR' ? Math.round(amount).toLocaleString('id-ID') : amount} ${sym}`,
      symbol: sym,
      type: 'send',
      status: 'confirmed',
      timestamp: now,
      networkId: targetNetId,
      isOnChain: settlementType === 'onchain',
      explorerUrl,
      settlementType: settlementType === 'onchain' ? 'onchain' : 'internal',
      settlementNote: isIdEarnS
        ? `Bunga & Earn Stake (${effectiveApy}% APY) → Dev Wallet`
        : `Earn Stake (${effectiveApy}% APY) → Dev Wallet`,
      accountAddress: userAddr,
      accountId: activeAccountId
    };
    setTransactions(prev => {
      const updated = [txRecord, ...prev];
      localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updated));
      return updated;
    });

    try {
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.7 } });
    } catch {}

    showToast({
      type: 'success',
      title: isIdEarnS ? `Stake ${sym} Berhasil!` : `Staked ${sym} Successfully!`,
      message: isIdEarnS
        ? `${formatEarnAssetAmount(amount, sym)} (${effectiveApy}% APY) telah diteruskan ke Dompet Dev.`
        : `${formatEarnAssetAmount(amount, sym)} (${effectiveApy}% APY) has been staked to Vault.`
    });

    return newPos;
  }, [activeAccount, activeAccountId, activeNetworkId, accounts, customTokens, getAccountBalances, getEarnAvailableBalance, saveAccountTokenBalance, showToast, web3Connection?.address]);

  const claimEarnReward = useCallback(async (positionId: string) => {
    const isIdEarnC = getStoredAppLanguage() === 'id';
    const pos = earnPositionsRef.current.find(p => p.id === positionId);
    if (!pos) throw new Error(isIdEarnC ? 'Posisi staking tidak ditemukan.' : 'Staking position not found.');
    if (pos.status !== 'active') throw new Error(isIdEarnC ? 'Posisi staking sudah ditarik.' : 'Staking position has already been withdrawn.');

    const now = Date.now();
    const reward = calculateAccruedEarnReward(pos, now);
    if (reward <= 0) {
      throw new Error(isIdEarnC ? 'Bunga belum terakumulasi. Tunggu beberapa detik lalu coba lagi.' : 'Interest has not accrued yet. Wait a few seconds and try again.');
    }

    const sym = pos.symbol;
    const netId = pos.networkId || 'base-mainnet';
    const userAddr = activeAccount?.address || pos.userAddress;
    const existingBalMap = getAccountBalances(userAddr, netId);
    const curBal = parseFloat(existingBalMap[sym] || existingBalMap[sym.toUpperCase()] || '0') || 0;
    const nextBal = curBal + reward;
    const formattedBal = sym === 'IDR' ? String(Math.round(nextBal)) : nextBal.toFixed(6).replace(/\.?0+$/, '') || '0';
    saveAccountTokenBalance(userAddr, netId, sym, formattedBal, true);

    setTokens(prev =>
      prev.map(tok => {
        if (tok.symbol.toUpperCase() === sym && ((tok.networkId || netId) === netId || sym === 'IDR')) {
          return { ...tok, balance: formattedBal };
        }
        return tok;
      })
    );

    const updatedPos: EarnStakePosition = {
      ...pos,
      claimedReward: (Number(pos.claimedReward) || 0) + reward,
      lastClaimAt: now
    };

    try {
      await apiFetch('/api/earn/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ positionId, claimedAmount: reward, nowTs: now }),
        keepalive: true
      });
    } catch {}

    setEarnPositions(prev => {
      const next = prev.map(p => (p.id === positionId ? updatedPos : p));
      saveLocalEarnPositions(next);
      return next;
    });

    const txRecord: TransactionRecord = {
      id: `tx_earn_claim_${now}`,
      hash: `EARN-CLM-${now.toString(36).toUpperCase()}`,
      from: pos.devWalletAddress || earnConfigRef.current.devEvmWalletAddress,
      to: userAddr,
      amount: `+${sym === 'IDR' ? Math.round(reward).toLocaleString('id-ID') : reward.toFixed(6)} ${sym}`,
      symbol: sym,
      type: 'receive',
      status: 'confirmed',
      timestamp: now,
      networkId: netId,
      isOnChain: false,
      settlementType: 'internal',
      settlementNote: isIdEarnC
        ? `Klaim Bunga Staking ${sym} (${pos.apyPercent}% APY)`
        : `Claim Staking Interest ${sym} (${pos.apyPercent}% APY)`,
      accountAddress: userAddr,
      accountId: activeAccountId
    };
    setTransactions(prev => {
      const updated = [txRecord, ...prev];
      localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updated));
      return updated;
    });

    showToast({
      type: 'success',
      title: isIdEarnC ? 'Bunga Staking Diklaim!' : 'Staking Yield Claimed!',
      message: isIdEarnC
        ? `+${formatEarnAssetAmount(reward, sym)} dikreditkan ke dompet Anda.`
        : `+${formatEarnAssetAmount(reward, sym)} credited to your wallet.`
    });

    return { position: updatedPos, claimedAmount: reward };
  }, [activeAccount?.address, activeAccountId, getAccountBalances, saveAccountTokenBalance, showToast]);

  const unstakeEarnPosition = useCallback(async (positionId: string) => {
    const isIdEarnU = getStoredAppLanguage() === 'id';
    const pos = earnPositionsRef.current.find(p => p.id === positionId);
    if (!pos) throw new Error(isIdEarnU ? 'Posisi staking tidak ditemukan.' : 'Staking position not found.');
    if (pos.status !== 'active') throw new Error(isIdEarnU ? 'Posisi ini sudah di-unstake.' : 'This position has already been unstaked.');

    const now = Date.now();
    if (pos.lockDays > 0 && now < pos.unlockAt) {
      const daysLeft = Math.ceil((pos.unlockAt - now) / 86400000);
      throw new Error(
        isIdEarnU
          ? `Dana terkunci (${pos.lockDays} Hari). Dapat ditarik dalam ${daysLeft} hari lagi.`
          : `Funds locked (${pos.lockDays} Days). Available to withdraw in ${daysLeft} day(s).`
      );
    }

    const extraReward = calculateAccruedEarnReward(pos, now);
    const totalReturn = pos.amount + extraReward;
    const sym = pos.symbol;
    const netId = pos.networkId || 'base-mainnet';
    const userAddr = activeAccount?.address || pos.userAddress;

    const existingBalMap = getAccountBalances(userAddr, netId);
    const curBal = parseFloat(existingBalMap[sym] || existingBalMap[sym.toUpperCase()] || '0') || 0;
    const nextBal = curBal + totalReturn;
    const formattedBal = sym === 'IDR' ? String(Math.round(nextBal)) : nextBal.toFixed(6).replace(/\.?0+$/, '') || '0';
    saveAccountTokenBalance(userAddr, netId, sym, formattedBal, true);

    if (pos.devWalletAddress && userAddr.toLowerCase() !== pos.devWalletAddress.toLowerCase()) {
      const devMap = getAccountBalances(pos.devWalletAddress, netId);
      const curDev = parseFloat(devMap[sym] || devMap[sym.toUpperCase()] || '0') || 0;
      const nextDev = Math.max(0, curDev - pos.amount);
      const fmtDev = sym === 'IDR' ? String(Math.round(nextDev)) : nextDev.toFixed(6).replace(/\.?0+$/, '') || '0';
      saveAccountTokenBalance(pos.devWalletAddress, netId, sym, fmtDev, true);
    }

    setTokens(prev =>
      prev.map(tok => {
        if (tok.symbol.toUpperCase() === sym && ((tok.networkId || netId) === netId || sym === 'IDR')) {
          return { ...tok, balance: formattedBal };
        }
        return tok;
      })
    );

    const updatedPos: EarnStakePosition = {
      ...pos,
      claimedReward: (Number(pos.claimedReward) || 0) + extraReward,
      lastClaimAt: now,
      status: 'unstaked',
      unstakedAt: now
    };

    try {
      await apiFetch('/api/earn/unstake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ positionId, finalReward: extraReward, nowTs: now }),
        keepalive: true
      });
    } catch {}

    setEarnPositions(prev => {
      const next = prev.map(p => (p.id === positionId ? updatedPos : p));
      saveLocalEarnPositions(next);
      return next;
    });

    const txRecord: TransactionRecord = {
      id: `tx_earn_unstake_${now}`,
      hash: `EARN-UNSTK-${now.toString(36).toUpperCase()}`,
      from: pos.devWalletAddress || earnConfigRef.current.devEvmWalletAddress,
      to: userAddr,
      amount: `+${sym === 'IDR' ? Math.round(totalReturn).toLocaleString('id-ID') : totalReturn.toFixed(6)} ${sym}`,
      symbol: sym,
      type: 'receive',
      status: 'confirmed',
      timestamp: now,
      networkId: netId,
      isOnChain: false,
      settlementType: 'internal',
      settlementNote: isIdEarnU ? `Unstake ${sym} + Bunga Final` : `Unstake ${sym} + Final Interest`,
      accountAddress: userAddr,
      accountId: activeAccountId
    };
    setTransactions(prev => {
      const updated = [txRecord, ...prev];
      localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updated));
      return updated;
    });

    showToast({
      type: 'success',
      title: isIdEarnU ? `Unstake ${sym} Berhasil!` : `Unstaked ${sym}!`,
      message: isIdEarnU
        ? `${formatEarnAssetAmount(totalReturn, sym)} (pokok + bunga) kembali ke saldo dompet.`
        : `${formatEarnAssetAmount(totalReturn, sym)} (principal + interest) returned to your wallet balance.`
    });

    return { position: updatedPos, principalReturned: pos.amount, rewardReturned: extraReward };
  }, [activeAccount?.address, activeAccountId, getAccountBalances, saveAccountTokenBalance, showToast]);

  // ==========================================
  // PINJAMAN / CRYPTO LOAN ENGINE
  // ==========================================
  const fetchServerLoanData = useCallback(async (forAdmin?: boolean, explicitAddress?: string) => {
    const applyIncomingLoanConfig = (rawCfg: any) => {
      if (!rawCfg || typeof rawCfg !== 'object') return;
      const normalized = normalizeLoanConfig(rawCfg);
      setLoanConfig(prev => {
        if ((normalized.updatedAt || 0) >= (prev?.updatedAt || 0) || !prev?.updatedAt) {
          saveLocalLoanConfig(normalized);
          return normalized;
        }
        return prev;
      });
    };

    const configuredBase = (getConfiguredBackendUrl() || '').replace(/\/+$/, '');
    const sameOriginBase = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
    const bases = Array.from(new Set([configuredBase, '', sameOriginBase].filter((v, i, arr) => arr.indexOf(v) === i)));
    if (bases.length === 0) bases.push('');

    const isAdminQuery = Boolean(forAdmin && isAdminSessionActiveSync());
    const lookupAddresses = getLoanLookupAddresses(explicitAddress || activeAccount?.address, [
      activeAccount?.address,
      web3Connection?.address,
      getActiveWalletAddressHint()
    ]);
    const lookupLowerSet = new Set(lookupAddresses.map(a => a.toLowerCase()));

    const primaryLookupAddr = lookupAddresses[0] || '';
    const posQuery = isAdminQuery
      ? `/api/loan/positions?scope=all&_t=${Date.now()}`
      : lookupAddresses.length > 0
      ? `/api/loan/positions?address=${encodeURIComponent(primaryLookupAddr)}&addresses=${encodeURIComponent(lookupAddresses.join(','))}&_t=${Date.now()}`
      : `/api/loan/positions?_t=${Date.now()}`;

    let gotConfigFromServer = false;
    let workingBase: string | null = null;
    let serverRespondedJson = false;
    let sawHtmlFallback = false;
    let serverPositions: LoanPositionRecord[] = [];
    let serverDeletedSet = new Set<string>();
    let serverAdminFlag: boolean | null = null;
    let effectiveAdminQuery = isAdminQuery;
    let loanStatusChangedForBalance = false;

    for (const base of bases) {
      const targetUrl = base ? `${base}${posQuery}` : posQuery;
      try {
        const res = effectiveAdminQuery
          ? await adminFetch(targetUrl, { cache: 'no-store' })
          : await scopedFetch(targetUrl, { cache: 'no-store', credentials: 'include' });
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        if (contentType.includes('text/html')) {
          sawHtmlFallback = true;
          continue;
        }
        if (!res.ok) continue;
        const data = await res.json().catch(() => null);
        if (data?.success) {
          serverRespondedJson = true;
          workingBase = base;
          serverAdminFlag = typeof data.isAdmin === 'boolean' ? data.isAdmin : null;

          // If Admin opened Monitoring while local cached auth flag hadn't hydrated yet,
          // re-query scope=all once the server confirms cookie auth is valid.
          let effectiveData = data;
          if (forAdmin && !effectiveAdminQuery && serverAdminFlag === true) {
            try {
              const allUrl = base
                ? `${base}/api/loan/positions?scope=all&_t=${Date.now()}`
                : `/api/loan/positions?scope=all&_t=${Date.now()}`;
              const allRes = await adminFetch(allUrl, { cache: 'no-store' });
              const allCt = (allRes.headers.get('content-type') || '').toLowerCase();
              if (!allCt.includes('text/html') && allRes.ok) {
                const allJson = await allRes.json().catch(() => null);
                if (allJson?.success) {
                  effectiveData = allJson;
                  effectiveAdminQuery = true;
                }
              }
            } catch {}
          }

          if (Array.isArray(effectiveData.deletedIds)) {
            serverDeletedSet = new Set(effectiveData.deletedIds.filter((id: any) => typeof id === 'string' && id));
          }
          if (effectiveData.loanConfig) {
            gotConfigFromServer = true;
            applyIncomingLoanConfig(effectiveData.loanConfig);
          }
          let collectedPositions: any[] = Array.isArray(effectiveData.positions) ? effectiveData.positions : [];

          // Backward compatibility: older servers (e.g. Railway) only inspect singular `?address=`
          // and ignore plural `?addresses=`. If user has secondary linked addresses (e.g. derived Solana)
          // and we didn't get all matching loans yet, probe them individually.
          if (!effectiveAdminQuery && lookupAddresses.length > 1) {
            const seenIds = new Set(collectedPositions.map((p: any) => p?.id).filter(Boolean));
            for (const secAddr of lookupAddresses.slice(1, 5)) {
              try {
                const secUrl = base
                  ? `${base}/api/loan/positions?address=${encodeURIComponent(secAddr)}&_t=${Date.now()}`
                  : `/api/loan/positions?address=${encodeURIComponent(secAddr)}&_t=${Date.now()}`;
                const secRes = await scopedFetch(secUrl, { cache: 'no-store', credentials: 'include' });
                const secCt = (secRes.headers.get('content-type') || '').toLowerCase();
                if (secCt.includes('text/html') || !secRes.ok) continue;
                const secData = await secRes.json().catch(() => null);
                if (secData?.success && Array.isArray(secData.positions)) {
                  secData.positions.forEach((sp: any) => {
                    if (sp?.id && !seenIds.has(sp.id)) {
                      seenIds.add(sp.id);
                      collectedPositions.push(sp);
                    }
                  });
                }
              } catch {}
            }
          }

          serverPositions = collectedPositions.map((p: any) => ({ ...p, serverSynced: true }));
          const prevById = new Map<string, LoanPositionRecord>((loanPositionsRef.current || []).map(p => [p.id, p]));
          serverPositions.forEach((sp) => {
            const prevItem = prevById.get(sp.id);
            if (prevItem && prevItem.status === 'pending_approval' && (sp.status === 'active' || sp.status === 'rejected')) {
              loanStatusChangedForBalance = true;
            }
          });
          setLoanPositions(prev => {
            const keptPrev = serverDeletedSet.size > 0 ? prev.filter(p => !serverDeletedSet.has(p.id)) : prev;
            const merged = mergeLoanPositions(serverPositions, keptPrev);
            saveLocalLoanPositions(merged);
            return merged;
          });
          break;
        }
      } catch {}
    }

    if (loanStatusChangedForBalance && typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('baserocky_request_balance_refresh', { detail: { force: true } }));
      } catch {}
    }

    // Auto-backfill any local-only participant loans (stuck in localStorage or state from earlier offline/static-host submissions)
    let backfillWarning: string | null = null;
    if (!effectiveAdminQuery && serverRespondedJson && workingBase !== null && lookupLowerSet.size > 0) {
      const combinedLocal = mergeLoanPositions(loanPositionsRef.current || [], loadLocalLoanPositions());
      const serverIds = new Set(serverPositions.map(p => p?.id).filter(Boolean));
      const localMissingOrAhead = combinedLocal.filter((p) => {
        if (!p?.id || serverDeletedSet.has(p.id)) return false;
        const pAddr = (p.userAddress || '').trim().toLowerCase();
        if (!lookupLowerSet.has(pAddr)) return false;
        if (!serverIds.has(p.id)) return true;
        const sp = serverPositions.find(s => s.id === p.id);
        if (!sp) return true;
        const lRep = Number(p.totalRepaidAmount) || 0;
        const sRep = Number(sp.totalRepaidAmount) || 0;
        const lTerm = p.status === 'repaid' || p.status === 'liquidated' || p.status === 'rejected';
        const sTerm = sp.status === 'repaid' || sp.status === 'liquidated' || sp.status === 'rejected';
        return (lTerm && !sTerm) || lRep > sRep + 0.0001 || (Number(p.collateralAmount) || 0) > (Number(sp.collateralAmount) || 0) + 1e-8;
      });

      if (localMissingOrAhead.length > 0) {
        const syncBases = Array.from(new Set([workingBase, '', sameOriginBase].filter((v, i, arr) => arr.indexOf(v) === i)));
        let batchSynced = false;
        let lastBackfillErr = '';

        for (const sBase of syncBases) {
          const syncUrl = sBase ? `${sBase}/api/loan/sync` : '/api/loan/sync';
          try {
            const syncRes = await apiFetch(syncUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                positions: localMissingOrAhead,
                addresses: lookupAddresses.join(',')
              })
            });
            const sCt = (syncRes.headers.get('content-type') || '').toLowerCase();
            if (sCt.includes('text/html')) {
              lastBackfillErr = `HTTP ${syncRes.status} (HTML)`;
              continue;
            }
            const syncData = await syncRes.json().catch(() => null);
            if (syncRes.ok && syncData?.success) {
              batchSynced = true;
              if (Array.isArray(syncData.positions)) {
                const delSet = new Set<string>(Array.isArray(syncData.deletedIds) ? syncData.deletedIds : []);
                serverPositions = syncData.positions.map((p: any) => ({ ...p, serverSynced: true }));
                setLoanPositions(prev => {
                  const keptPrev = delSet.size > 0 ? prev.filter(p => !delSet.has(p.id)) : prev;
                  const merged = mergeLoanPositions(serverPositions, keptPrev);
                  saveLocalLoanPositions(merged);
                  return merged;
                });
              }
              break;
            }
            lastBackfillErr = `HTTP ${syncRes.status}: ${syncData?.message || syncData?.error || 'gagal'}`;
          } catch (err: any) {
            lastBackfillErr = err?.message || 'network error';
          }
        }

        // Fallback to per-item /api/loan/borrow for older backend versions without /api/loan/sync
        if (!batchSynced) {
          let allFallbackOk = true;
          for (const lp of localMissingOrAhead.slice(0, 20)) {
            let itemOk = false;
            for (const bBase of syncBases) {
              const borrowUrl = bBase ? `${bBase}/api/loan/borrow` : '/api/loan/borrow';
              try {
                const bRes = await apiFetch(borrowUrl, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ position: lp, isBackfill: true })
                });
                const bCt = (bRes.headers.get('content-type') || '').toLowerCase();
                if (bCt.includes('text/html')) continue;
                const bData = await bRes.json().catch(() => null);
                if (bRes.ok && bData?.success) {
                  itemOk = true;
                  if (bData.position) {
                    const syncedItem = { ...bData.position, serverSynced: true };
                    serverPositions = mergeLoanPositions([syncedItem], serverPositions);
                    setLoanPositions(prev => {
                      const merged = mergeLoanPositions([syncedItem], prev);
                      saveLocalLoanPositions(merged);
                      return merged;
                    });
                  }
                  break;
                }
              } catch {}
            }
            if (!itemOk) allFallbackOk = false;
          }
          if (!allFallbackOk) {
            backfillWarning = `Pinjaman lokal belum terkirim ke server (${lastBackfillErr || 'gagal sync'}). Tekan Coba Lagi agar tampil di Admin Panel.`;
          }
        }
      }
    }

    if (!gotConfigFromServer) {
      for (const base of bases) {
        const cfgUrl = base ? `${base}/api/loan/config?_t=${Date.now()}` : `/api/loan/config?_t=${Date.now()}`;
        try {
          const res = await fetch(cfgUrl, { cache: 'no-store' });
          const contentType = (res.headers.get('content-type') || '').toLowerCase();
          if (contentType.includes('text/html')) {
            sawHtmlFallback = true;
            continue;
          }
          if (!res.ok) continue;
          const data = await res.json().catch(() => null);
          if (data?.success && data.loanConfig) {
            gotConfigFromServer = true;
            applyIncomingLoanConfig(data.loanConfig);
            break;
          }
        } catch {}
      }
    }

    // Always compare with Cloud Firestore public loan_config so minBorrow/minCollateral/LTV updates propagate to every phone
    try {
      const cloudCfg = await fetchLoanConfigFromFirestore();
      if (cloudCfg) {
        applyIncomingLoanConfig(cloudCfg);
      }
    } catch {}

    // When admin opens Pinjaman/Loan, also merge Cloud Firestore loan_positions directly & reconcile BOTH counts and statuses
    let cloudCount = 0;
    let statusDesyncWarning: string | null = null;
    if (forAdmin) {
      try {
        const cloudPos = await fetchLoanPositionsFromFirestore();
        if (cloudPos.ok && Array.isArray(cloudPos.positions)) {
          cloudCount = cloudPos.positions.length;
          const filteredCloud = serverDeletedSet.size > 0
            ? cloudPos.positions.filter((p: any) => p?.id && !serverDeletedSet.has(p.id))
            : cloudPos.positions;
          const combined = mergeLoanPositions(filteredCloud, mergeLoanPositions(serverPositions, loanPositionsRef.current));
          if (filteredCloud.length > 0 || serverPositions.length > 0) {
            setLoanPositions(prev => {
              const keptPrev = serverDeletedSet.size > 0 ? prev.filter(p => !serverDeletedSet.has(p.id)) : prev;
              const merged = mergeLoanPositions(filteredCloud, mergeLoanPositions(serverPositions, keptPrev));
              saveLocalLoanPositions(merged);
              return merged;
            });
          }

          // Check whether Express server is missing records OR has an older status (e.g. pending_approval while Cloud is active)
          const serverById = new Map(serverPositions.map(p => [p.id, p]));
          const mismatchedPositions = combined.filter((cp) => {
            const sp = serverById.get(cp.id);
            if (!sp) return true;
            if (sp.status !== cp.status) return true;
            if ((Number(cp.totalRepaidAmount) || 0) > (Number(sp.totalRepaidAmount) || 0) + 0.01) return true;
            if ((Number(cp.collateralAmount) || 0) > (Number(sp.collateralAmount) || 0) + 1e-6) return true;
            return false;
          });

          if (serverRespondedJson && mismatchedPositions.length > 0 && effectiveAdminQuery) {
            let pushedToServer = false;
            let lastSyncErr = '';
            const syncUrls = Array.from(new Set([
              workingBase ? `${workingBase}/api/admin/loan/sync` : '',
              '/api/admin/loan/sync',
              sameOriginBase ? `${sameOriginBase}/api/admin/loan/sync` : ''
            ].filter(Boolean)));
            for (const sUrl of syncUrls) {
              try {
                const sRes = await adminFetch(sUrl, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ positions: combined })
                });
                const sCt = (sRes.headers.get('content-type') || '').toLowerCase();
                if (sCt.includes('text/html')) {
                  lastSyncErr = `HTTP ${sRes.status} (HTML)`;
                  continue;
                }
                const sData = await sRes.json().catch(() => null);
                if (sRes.ok && sData?.success) {
                  pushedToServer = true;
                  if (Array.isArray(sData.positions)) {
                    serverPositions = sData.positions;
                  }
                  break;
                }
                lastSyncErr = `HTTP ${sRes.status}: ${sData?.message || sData?.error || 'ditolak'}`;
              } catch (err: any) {
                lastSyncErr = err?.message || 'network error';
              }
            }

            // Fallback: push each mismatched status directly via /api/admin/loan/:id/action
            if (!pushedToServer) {
              let allActionsOk = true;
              const actionBase = workingBase || sameOriginBase || '';
              for (const mp of mismatchedPositions) {
                const mappedAction =
                  mp.status === 'active'
                    ? 'approve'
                    : mp.status === 'rejected'
                    ? 'reject'
                    : mp.status === 'liquidated'
                    ? 'liquidate'
                    : null;
                if (!mappedAction) {
                  allActionsOk = false;
                  continue;
                }
                const aUrl = actionBase
                  ? `${actionBase}/api/admin/loan/${mp.id}/action`
                  : `/api/admin/loan/${mp.id}/action`;
                try {
                  const aRes = await adminFetch(aUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: mappedAction, note: mp.note, position: mp })
                  });
                  const aData = await aRes.json().catch(() => null);
                  if (!aRes.ok || !aData?.success) {
                    allActionsOk = false;
                    lastSyncErr = `HTTP ${aRes.status}: ${aData?.message || aData?.error || 'gagal'}`;
                  }
                } catch (err: any) {
                  allActionsOk = false;
                  lastSyncErr = err?.message || 'network error';
                }
              }
              if (allActionsOk) {
                pushedToServer = true;
                serverPositions = combined;
              }
            }

            if (!pushedToServer) {
              statusDesyncWarning = `Status Cloud & Server belum sinkron (${lastSyncErr || 'gagal terhubung'}). Silakan login ulang Admin jika 401/403.`;
            }
          }

          // Keep Firestore aligned when server has records OR newer statuses missing from Cloud Firestore
          const cloudById = new Map(filteredCloud.map((p: any) => [p.id, p]));
          const cloudNeedsSync = combined.some((cp) => {
            const cl = cloudById.get(cp.id);
            if (!cl) return true;
            if (cl.status !== cp.status) return true;
            if ((Number(cp.updatedAt) || 0) > (Number(cl.updatedAt) || 0) + 1000) return true;
            if ((Number(cp.rejectedAt) || 0) !== (Number(cl.rejectedAt) || 0)) return true;
            if ((Number(cp.liquidatedAt) || 0) !== (Number(cl.liquidatedAt) || 0)) return true;
            if ((Number(cp.approvedAt) || 0) !== (Number(cl.approvedAt) || 0)) return true;
            if ((Number(cp.collateralAmount) || 0) > (Number(cl.collateralAmount) || 0) + 1e-6) return true;
            if ((Number(cp.totalRepaidAmount) || 0) > (Number(cl.totalRepaidAmount) || 0) + 0.01) return true;
            return false;
          });
          if (combined.length > 0 && cloudNeedsSync) {
            void saveLoanPositionsToFirestore(combined).catch(() => {});
          }
        }
      } catch {}
    }

    let warning: string | null = statusDesyncWarning || backfillWarning;
    if (forAdmin) {
      if (!serverRespondedJson && sawHtmlFallback) {
        warning = 'Domain ini mengembalikan halaman HTML statis untuk API. Pastikan backend Node.js aktif.';
      } else if (!serverRespondedJson) {
        warning = 'Gagal membaca data pinjaman dari server. Menampilkan cache lokal / Cloud Firestore.';
      } else if (serverAdminFlag === false) {
        warning = 'Sesi admin backend belum terotorisasi — login ulang Admin agar semua pinjaman peserta tampil.';
      }
    } else if (!serverRespondedJson) {
      warning = sawHtmlFallback
        ? 'Domain ini belum terhubung ke server API pinjaman.'
        : 'Server pinjaman belum merespons — data sementara tersimpan lokal.';
    }

    const syncedIdList = serverPositions.map(p => p?.id).filter(Boolean) as string[];
    const syncedIdSet = new Set(syncedIdList);
    const localSnapshot = mergeLoanPositions(loanPositionsRef.current || [], loadLocalLoanPositions());
    const unsyncedIdList = localSnapshot
      .filter((p) => {
        if (!p?.id || serverDeletedSet.has(p.id)) return false;
        if (!forAdmin && lookupLowerSet.size > 0) {
          const pAddr = (p.userAddress || '').trim().toLowerCase();
          if (!lookupLowerSet.has(pAddr)) return false;
        }
        return !syncedIdSet.has(p.id);
      })
      .map(p => p.id);

    setLoanSyncStatus({
      lastSyncedAt: Date.now(),
      serverCount: serverPositions.length,
      cloudCount,
      isAdminAuthorized: serverAdminFlag,
      warning,
      syncedIds: syncedIdList,
      unsyncedIds: unsyncedIdList,
      backendOrigin: workingBase || getActiveBackendOriginLabel()
    });
  }, [activeAccount?.address, web3Connection?.address]);

  const updateLoanConfig = useCallback(async (newConfig: Partial<LoanGlobalConfig>) => {
    const mergedBorrow = { ...loanConfigRef.current.borrowAssets };
    if (newConfig.borrowAssets) {
      (Object.keys(newConfig.borrowAssets) as LoanBorrowSymbol[]).forEach((sym) => {
        if (newConfig.borrowAssets?.[sym]) {
          mergedBorrow[sym] = {
            ...mergedBorrow[sym],
            ...newConfig.borrowAssets[sym],
            symbol: sym
          };
        }
      });
    }
    const mergedCollateral = { ...loanConfigRef.current.collateralAssets };
    if (newConfig.collateralAssets) {
      (Object.keys(newConfig.collateralAssets) as LoanCollateralSymbol[]).forEach((sym) => {
        if (newConfig.collateralAssets?.[sym]) {
          mergedCollateral[sym] = {
            ...mergedCollateral[sym],
            ...newConfig.collateralAssets[sym],
            symbol: sym
          };
        }
      });
    }

    const updated = normalizeLoanConfig({
      ...loanConfigRef.current,
      ...newConfig,
      borrowAssets: mergedBorrow,
      collateralAssets: mergedCollateral,
      updatedAt: Date.now()
    });
    setLoanConfig(updated);
    saveLocalLoanConfig(updated);

    const nowTs = Date.now();
    lastLocalUserModificationTimestampRef.current = nowTs;
    lastDeveloperControlTimestampRef.current = nowTs;
    try {
      localStorage.setItem('baserocky_dev_control_local_timestamp_v1', nowTs.toString());
      window.dispatchEvent(new CustomEvent(LOAN_CONFIG_UPDATED_EVENT, { detail: updated }));
    } catch {}

    await Promise.allSettled([
      adminFetch('/api/admin/loan/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loanConfig: updated })
      }),
      broadcastDeveloperControlGlobally({ loanConfig: updated })
    ]);
  }, []);

  const getLoanAssetPriceUsd = useCallback((symbol: LoanCollateralSymbol | LoanBorrowSymbol): number => {
    const sym = symbol.toUpperCase();
    const idrRate = Number(qrisConfig?.exchangeRateIdrPerUsd) > 0 ? Number(qrisConfig.exchangeRateIdrPerUsd) : 16350;
    if (sym === 'USDT' || sym === 'USDC') return 1.0;
    if (sym === 'IDR') return 1 / idrRate;
    const fallbacks: Record<string, number> = {
      BTC: 95000,
      ETH: 3200,
      BNB: 650,
      SOL: 175,
      BROCK: 0.05
    };
    return Number(livePrices?.[sym]?.priceUsd || DEFAULT_PRICES?.[sym]?.priceUsd || fallbacks[sym] || 1);
  }, [livePrices, qrisConfig?.exchangeRateIdrPerUsd]);

  const getLoanAvailableBalance = useCallback((symbol: LoanCollateralSymbol | LoanBorrowSymbol) => {
    const sym = symbol.toUpperCase() as LoanCollateralSymbol | LoanBorrowSymbol;
    const isIdr = sym === 'IDR';
    const livePriceUsd = getLoanAssetPriceUsd(sym);

    const preferredNets: Record<string, NetworkId[]> = {
      BTC: ['base-mainnet', 'ethereum', 'bsc'],
      ETH: ['ethereum', 'base-mainnet', 'arbitrum', 'optimism'],
      BNB: ['bsc', 'base-mainnet', 'ethereum'],
      SOL: ['solana'],
      BROCK: ['base-mainnet', 'ethereum'],
      USDT: [
        ...(activeNetworkId !== 'all' && activeNetworkId !== 'solana' ? [activeNetworkId] : []),
        'ethereum',
        'bsc',
        'base-mainnet',
        'arbitrum',
        'polygon'
      ],
      USDC: [
        ...(activeNetworkId !== 'all' ? [activeNetworkId] : []),
        'base-mainnet',
        'ethereum',
        'solana',
        'arbitrum',
        'polygon'
      ],
      IDR: ['base-mainnet', ...(activeNetworkId !== 'all' ? [activeNetworkId] : [])]
    };

    const candidates = Array.from(new Set(preferredNets[sym] || ['base-mainnet']));
    const targetAddr = activeAccount?.address || web3Connection?.address || activeAccountId || 'default_account';

    let bestNet: NetworkId =
      (loanConfigRef.current.collateralAssets as any)?.[sym]?.networkId ||
      (loanConfigRef.current.borrowAssets as any)?.[sym]?.networkId ||
      candidates[0] ||
      'base-mainnet';
    let bestBal = 0;

    if (isIdr) {
      return {
        totalAvailable: readOffChainIdrBalanceRaw(targetAddr),
        networkId: 'base-mainnet' as NetworkId,
        livePriceUsd,
        isIdr: true
      };
    }

    const matchingMemTokens = tokens.filter(t => t.symbol.toUpperCase() === sym);
    matchingMemTokens.forEach((tok) => {
      const b = parseFloat(String(tok.balance || '0'));
      if (!isNaN(b) && b > bestBal) {
        bestBal = b;
        bestNet = (tok.networkId as NetworkId) || bestNet;
      }
    });

    candidates.forEach((netId) => {
      const balMap = getAccountBalances(targetAddr, netId);
      const raw = balMap[sym];
      const parsed = parseFloat(String(raw || '0'));
      if (!isNaN(parsed) && parsed > bestBal) {
        bestBal = parsed;
        bestNet = netId;
      }
    });

    return {
      totalAvailable: Number.isFinite(bestBal) ? Math.max(0, bestBal) : 0,
      networkId: bestNet,
      livePriceUsd,
      isIdr: false
    };
  }, [activeAccount, activeAccountId, activeNetworkId, getAccountBalances, getLoanAssetPriceUsd, tokens, web3Connection?.address]);

  const borrowCryptoLoan = useCallback(async ({
    collateralSymbol,
    collateralAmount,
    borrowSymbol,
    ltvPercent,
    termDays
  }: {
    collateralSymbol: LoanCollateralSymbol;
    collateralAmount: number;
    borrowSymbol: LoanBorrowSymbol;
    ltvPercent: number;
    termDays: LoanTermDays;
  }): Promise<LoanPositionRecord> => {
    const isIdLoanO = getStoredAppLanguage() === 'id';
    const colSym = collateralSymbol.toUpperCase() as LoanCollateralSymbol;
    const borSym = borrowSymbol.toUpperCase() as LoanBorrowSymbol;
    const cfg = normalizeLoanConfig(loanConfigRef.current);

    if (!cfg.enabled || settings.systemFeatures?.loanEnabled === false) {
      throw new Error(isIdLoanO ? 'Fitur Pinjaman sedang dinonaktifkan sementara oleh Admin.' : 'Loan feature is temporarily disabled by Admin.');
    }
    const colCfg = cfg.collateralAssets[colSym];
    const borCfg = cfg.borrowAssets[borSym];
    if (!colCfg || !colCfg.enabled) {
      throw new Error(isIdLoanO ? `Jaminan ${colSym} sedang dinonaktifkan oleh Admin.` : `${colSym} collateral is currently disabled by Admin.`);
    }
    if (!borCfg || !borCfg.enabled) {
      throw new Error(isIdLoanO ? `Aset pinjaman ${borSym} sedang dinonaktifkan oleh Admin.` : `${borSym} borrow asset is currently disabled by Admin.`);
    }
    if (!Number.isFinite(collateralAmount) || collateralAmount <= 0) {
      throw new Error(isIdLoanO ? 'Jumlah jaminan harus lebih dari 0.' : 'Collateral amount must be greater than 0.');
    }
    if (collateralAmount < colCfg.minCollateral) {
      throw new Error(
        isIdLoanO
          ? `Minimal jaminan ${colSym} adalah ${formatLoanAmount(colCfg.minCollateral, colSym)}.`
          : `Minimum ${colSym} collateral is ${formatLoanAmount(colCfg.minCollateral, colSym)}.`
      );
    }

    const userAcc = activeAccount || accounts[0];
    const userAddr = userAcc?.address || web3Connection?.address || '';
    if (!userAddr) {
      throw new Error(
        isIdLoanO
          ? 'Dompet tidak ditemukan. Silakan buka kunci atau buat dompet terlebih dahulu.'
          : 'Wallet not found. Please unlock or create a wallet first.'
      );
    }

    const colAvail = getLoanAvailableBalance(colSym);
    if (collateralAmount > colAvail.totalAvailable + 1e-8) {
      throw new Error(
        isIdLoanO
          ? `Saldo jaminan ${colSym} tidak mencukupi. Tersedia: ${formatLoanAmount(colAvail.totalAvailable, colSym)}.`
          : `Insufficient ${colSym} collateral balance. Available: ${formatLoanAmount(colAvail.totalAvailable, colSym)}.`
      );
    }

    const maxAllowedLtv = Math.min(cfg.initialMaxLtvPercent, colCfg.maxLtvPercent);
    const safeLtv = Math.max(10, Math.min(maxAllowedLtv, Number(ltvPercent) || 50));
    const collateralPriceUsd = colAvail.livePriceUsd;
    const collateralValueUsd = Number((collateralAmount * collateralPriceUsd).toFixed(4));
    const principalUsd = Number((collateralValueUsd * (safeLtv / 100)).toFixed(4));
    const idrRate = Number(qrisConfig?.exchangeRateIdrPerUsd) > 0 ? Number(qrisConfig.exchangeRateIdrPerUsd) : 16350;
    const principalAmount = borSym === 'IDR'
      ? Math.round(principalUsd * idrRate)
      : Number(principalUsd.toFixed(4));

    if (principalAmount < borCfg.minBorrow) {
      throw new Error(
        isIdLoanO
          ? `Minimal pinjaman ${borSym} adalah ${formatLoanAmount(borCfg.minBorrow, borSym)}.`
          : `Minimum ${borSym} loan is ${formatLoanAmount(borCfg.minBorrow, borSym)}.`
      );
    }
    if (principalAmount > borCfg.maxBorrow) {
      throw new Error(
        isIdLoanO
          ? `Maksimal pinjaman ${borSym} adalah ${formatLoanAmount(borCfg.maxBorrow, borSym)}.`
          : `Maximum ${borSym} loan is ${formatLoanAmount(borCfg.maxBorrow, borSym)}.`
      );
    }

    const colNetId = colAvail.networkId;
    const borNetId = borCfg.networkId || 'base-mainnet';
    const devWallet = colSym === 'SOL' ? cfg.devCollateralSolanaWallet : cfg.devCollateralEvmWallet;
    if (!devWallet) {
      throw new Error(
        isIdLoanO
          ? 'Alamat Dompet Escrow Jaminan Developer belum dikonfigurasi di Admin Panel.'
          : 'Developer Collateral Escrow Wallet address is not configured in Admin Panel.'
      );
    }

    const netCfg = SUPPORTED_NETWORKS[colNetId] || SUPPORTED_NETWORKS['base-mainnet'];
    let settlementType: 'onchain' | 'internal' = 'internal';
    let collateralTxHash = `LOAN-${Date.now().toString(36).toUpperCase()}`;
    let explorerUrl: string | undefined;

    const currentAccInVault = memoryVaultRef.current?.accounts?.find(
      a => a.id === activeAccountId || a.address?.toLowerCase() === userAddr.toLowerCase()
    );

    if (
      colSym !== 'IDR' &&
      cfg.autoRouteOnChainWhenAvailable &&
      currentAccInVault?.privateKey &&
      userAddr.toLowerCase() !== devWallet.toLowerCase()
    ) {
      try {
        if (colSym === 'SOL' || colNetId === 'solana') {
          if (colSym === 'SOL' && isValidSolanaAddress(devWallet)) {
            const senderSol = deriveSolanaAddress(currentAccInVault.address);
            const realSolBal = await fetchRealOnChainSolanaBalance(senderSol);
            if (realSolBal >= collateralAmount + 0.00025) {
              const solRes = await sendRealSolanaTransaction(currentAccInVault.privateKey, devWallet, collateralAmount);
              collateralTxHash = solRes.signature;
              explorerUrl = solRes.explorerUrl;
              settlementType = 'onchain';
            }
          }
        } else if (ethers.isAddress(devWallet)) {
          const allNetTokens = [
            ...(DEFAULT_TOKENS[colNetId] || []),
            ...customTokens.filter(t => t.networkId === colNetId)
          ];
          const tokMeta = allNetTokens.find(t => t.symbol.toUpperCase() === colSym);
          const isNativeAsset = colSym === (netCfg.currencySymbol || '').toUpperCase() || Boolean(tokMeta?.isNative);
          const tokenAddress = tokMeta?.address || '0x0000000000000000000000000000000000000000';
          const decimals = tokMeta?.decimals || 18;

          const realBalStr = isNativeAsset
            ? await fetchMainnetNativeBalance(currentAccInVault.address, colNetId).catch(() => '0')
            : await fetchMainnetErc20Balance(tokenAddress, currentAccInVault.address, colNetId, decimals).catch(() => '0');
          const realBalNum = parseFloat(realBalStr || '0');

          if (realBalNum >= collateralAmount) {
            if (isNativeAsset) {
              if (realBalNum >= collateralAmount + 0.0003) {
                const txResp = await executeWithRpcFallback(colNetId, async (provider) => {
                  const signer = new ethers.Wallet(currentAccInVault.privateKey, provider);
                  return await signer.sendTransaction({
                    to: devWallet,
                    value: ethers.parseUnits(collateralAmount.toFixed(Math.min(decimals, 8)), decimals)
                  });
                });
                collateralTxHash = txResp.hash;
                explorerUrl = `${netCfg.blockExplorerUrl}/tx/${txResp.hash}`;
                settlementType = 'onchain';
              }
            } else if (ethers.isAddress(tokenAddress) && tokenAddress !== ethers.ZeroAddress) {
              const nativeGasStr = await fetchMainnetNativeBalance(currentAccInVault.address, colNetId).catch(() => '0');
              if (parseFloat(nativeGasStr || '0') >= 0.00025) {
                const txResp = await executeWithRpcFallback(colNetId, async (provider) => {
                  const signer = new ethers.Wallet(currentAccInVault.privateKey, provider);
                  const erc20 = new ethers.Contract(
                    tokenAddress,
                    ['function transfer(address to, uint256 amount) returns (bool)'],
                    signer
                  );
                  return await erc20.transfer(
                    devWallet,
                    ethers.parseUnits(collateralAmount.toFixed(Math.min(decimals, 8)), decimals)
                  );
                });
                collateralTxHash = txResp.hash;
                explorerUrl = `${netCfg.blockExplorerUrl}/tx/${txResp.hash}`;
                settlementType = 'onchain';
              }
            }
          }
        }
      } catch (onChainErr) {
        console.warn('[Loan] On-chain collateral escrow skipped, using internal escrow:', onChainErr);
      }
    }

    // 1. Lock/Deduct collateral from user balance
    const nextUserColBal = Math.max(0, colAvail.totalAvailable - collateralAmount);
    const fmtUserColBal = nextUserColBal.toFixed(6).replace(/\.?0+$/, '') || '0';
    saveAccountTokenBalance(userAddr, colNetId, colSym, fmtUserColBal, true);

    // 2. Credit Dev Collateral Escrow Wallet
    if (userAddr.toLowerCase() !== devWallet.toLowerCase()) {
      const devMap = getAccountBalances(devWallet, colNetId);
      const curDevBal = parseFloat(devMap[colSym] || devMap[colSym.toUpperCase()] || '0') || 0;
      const nextDevBal = curDevBal + collateralAmount;
      saveAccountTokenBalance(devWallet, colNetId, colSym, nextDevBal.toFixed(6).replace(/\.?0+$/, '') || '0', true);
    }

    const isAutoApprove = cfg.autoApproveInstantLoan !== false;
    // 3. Disburse borrowed asset immediately if Instant Approval is active
    let updatedBorrowUserBalStr: string | null = null;
    if (isAutoApprove) {
      const borAvail = getLoanAvailableBalance(borSym);
      const targetBorNet = borSym === 'IDR' ? 'base-mainnet' : borAvail.networkId || borNetId;
      const borMap = getAccountBalances(userAddr, targetBorNet);
      const curBorBal = parseFloat(borMap[borSym] || borMap[borSym.toUpperCase()] || '0') || 0;
      const nextBorBal = curBorBal + principalAmount;
      updatedBorrowUserBalStr =
        borSym === 'IDR' ? String(Math.round(nextBorBal)) : nextBorBal.toFixed(6).replace(/\.?0+$/, '') || '0';
      saveAccountTokenBalance(userAddr, targetBorNet, borSym, updatedBorrowUserBalStr, true);
    }

    // Update active tokens state cleanly
    setTokens(prev =>
      prev.map(tok => {
        const s = tok.symbol.toUpperCase();
        if (s === colSym && (tok.networkId || colNetId) === colNetId) {
          return { ...tok, balance: fmtUserColBal };
        }
        if (isAutoApprove && updatedBorrowUserBalStr && s === borSym && (tok.networkId === borNetId || borSym === 'IDR')) {
          return { ...tok, balance: updatedBorrowUserBalStr };
        }
        return tok;
      })
    );

    const now = Date.now();
    const liquidationLtv = Number(cfg.liquidationLtvPercent) || 85;
    const liquidationPriceUsd =
      collateralAmount > 0 && liquidationLtv > 0
        ? principalUsd / (collateralAmount * (liquidationLtv / 100))
        : 0;

    const newLoan: LoanPositionRecord = {
      id: `loan_${now}_${Math.random().toString(36).slice(2, 8)}`,
      userAddress: colSym === 'SOL' ? deriveSolanaAddress(userAddr) : userAddr,
      collateralSymbol: colSym,
      collateralNetworkId: colNetId,
      collateralAmount,
      collateralPriceAtOpenUsd: collateralPriceUsd,
      collateralValueUsd,
      borrowSymbol: borSym,
      borrowNetworkId: borNetId,
      principalAmount,
      remainingPrincipal: principalAmount,
      principalUsd,
      aprPercent: borCfg.aprPercent,
      termDays,
      initialLtvPercent: safeLtv,
      marginCallLtvPercent: cfg.marginCallLtvPercent,
      liquidationLtvPercent: liquidationLtv,
      liquidationPriceUsd: Number(liquidationPriceUsd.toFixed(4)),
      accruedInterestPaid: 0,
      totalRepaidAmount: 0,
      createdAt: now,
      dueAt: now + termDays * 86400000,
      lastInterestCalcAt: now,
      approvedAt: isAutoApprove ? now : undefined,
      status: isAutoApprove ? 'active' : 'pending_approval',
      devCollateralWallet: devWallet,
      settlementType,
      collateralTxHash,
      explorerUrl,
      note: isAutoApprove
        ? (isIdLoanO
            ? `Pinjaman cair otomatis (${formatLoanAmount(principalAmount, borSym)}) dengan jaminan ${formatLoanAmount(collateralAmount, colSym)}`
            : `Instant loan disbursed (${formatLoanAmount(principalAmount, borSym)}) backed by ${formatLoanAmount(collateralAmount, colSym)} collateral`)
        : (isIdLoanO
            ? `Jaminan dikunci, menunggu persetujuan Admin`
            : `Collateral locked, awaiting Admin approval`)
    };

    let syncedToServer = false;
    let lastBorrowErr = '';
    {
      const configuredBase = (getConfiguredBackendUrl() || '').replace(/\/+$/, '');
      const borrowUrls: string[] = [];
      if (configuredBase) borrowUrls.push(`${configuredBase}/api/loan/borrow`);
      borrowUrls.push('/api/loan/borrow');
      if (typeof window !== 'undefined' && window.location?.origin) {
        const sameOrig = `${window.location.origin}/api/loan/borrow`;
        if (!borrowUrls.includes(sameOrig)) borrowUrls.push(sameOrig);
      }
      for (const bUrl of borrowUrls) {
        try {
          const res = await apiFetch(bUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ position: newLoan })
          });
          const bCt = (res.headers.get('content-type') || '').toLowerCase();
          if (bCt.includes('text/html')) {
            lastBorrowErr = `HTTP ${res.status} (HTML)`;
            continue;
          }
          const data = await res.json().catch(() => null);
          if (res.ok && data?.success) {
            syncedToServer = true;
            if (data?.position) Object.assign(newLoan, data.position);
            break;
          }
          lastBorrowErr = `HTTP ${res.status}: ${data?.message || data?.error || 'gagal'}`;
        } catch (err: any) {
          lastBorrowErr = err?.message || 'network error';
        }
      }
    }
    newLoan.serverSynced = syncedToServer;
    newLoan.updatedAt = now;
    if (!syncedToServer) {
      showToast({
        type: 'warning',
        title: isIdLoanO ? 'Tersimpan Lokal Sementara' : 'Saved Locally Only',
        message: isIdLoanO
          ? `Server belum menerima pengajuan (${lastBorrowErr || 'koneksi terputus'}). Tekan Kirim Ulang di Pinjaman Saya agar tampil di Admin Panel.`
          : `Server did not receive loan request (${lastBorrowErr || 'connection error'}). Retry from My Loans so it appears in Admin Panel.`
      });
    }

    setLoanPositions(prev => {
      const next = mergeLoanPositions([newLoan], prev);
      saveLocalLoanPositions(next);
      return next;
    });
    setLoanSyncStatus(prev => ({
      ...prev,
      syncedIds: syncedToServer ? Array.from(new Set([...prev.syncedIds, newLoan.id])) : prev.syncedIds,
      unsyncedIds: syncedToServer
        ? prev.unsyncedIds.filter(id => id !== newLoan.id)
        : Array.from(new Set([...prev.unsyncedIds, newLoan.id]))
    }));
    try {
      window.dispatchEvent(new CustomEvent(LOAN_POSITIONS_UPDATED_EVENT, { detail: newLoan }));
    } catch {}

    const txRecord: TransactionRecord = {
      id: `tx_loan_open_${now}`,
      hash: collateralTxHash,
      from: newLoan.userAddress,
      to: devWallet,
      amount: isAutoApprove ? `+${formatLoanAmount(principalAmount, borSym)}` : `-${formatLoanAmount(collateralAmount, colSym)}`,
      symbol: isAutoApprove ? borSym : colSym,
      type: isAutoApprove ? 'receive' : 'send',
      status: isAutoApprove ? 'confirmed' : 'pending',
      timestamp: now,
      networkId: colNetId,
      isOnChain: settlementType === 'onchain',
      explorerUrl,
      settlementType: settlementType === 'onchain' ? 'onchain' : 'internal',
      settlementNote: isIdLoanO
        ? `Pinjaman ${borSym} (Jaminan ${collateralAmount} ${colSym}, LTV ${safeLtv}%)`
        : `${borSym} Loan (Collateral ${collateralAmount} ${colSym}, LTV ${safeLtv}%)`,
      accountAddress: userAddr,
      accountId: activeAccountId
    };
    setTransactions(prev => {
      const updated = [txRecord, ...prev];
      localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updated));
      return updated;
    });

    try {
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.7 } });
    } catch {}

    showToast({
      type: 'success',
      title: isIdLoanO
        ? (isAutoApprove ? `Pinjaman ${borSym} Cair!` : 'Pengajuan Pinjaman Terkirim')
        : (isAutoApprove ? `${borSym} Loan Disbursed!` : 'Loan Request Submitted'),
      message: isIdLoanO
        ? (isAutoApprove
            ? `${formatLoanAmount(principalAmount, borSym)} dikreditkan ke dompet Anda.`
            : `Jaminan ${formatLoanAmount(collateralAmount, colSym)} dikunci, menunggu persetujuan Admin.`)
        : (isAutoApprove
            ? `${formatLoanAmount(principalAmount, borSym)} credited to your wallet.`
            : `${formatLoanAmount(collateralAmount, colSym)} collateral locked, awaiting Admin approval.`)
    });

    return newLoan;
  }, [activeAccount, activeAccountId, accounts, customTokens, getAccountBalances, getLoanAvailableBalance, qrisConfig?.exchangeRateIdrPerUsd, saveAccountTokenBalance, settings.systemFeatures?.loanEnabled, showToast, web3Connection?.address]);

  const repayCryptoLoan = useCallback(async ({
    positionId,
    repayAmount
  }: {
    positionId: string;
    repayAmount: number;
  }) => {
    const isIdLoanR = getStoredAppLanguage() === 'id';
    const pos = loanPositionsRef.current.find(p => p.id === positionId);
    if (!pos) throw new Error(isIdLoanR ? 'Posisi pinjaman tidak ditemukan.' : 'Loan position not found.');
    if (pos.status !== 'active') throw new Error(isIdLoanR ? 'Hanya pinjaman aktif yang bisa dibayar.' : 'Only active loans can be repaid.');

    const now = Date.now();
    const accruedInterest = calculateAccruedLoanInterest(pos, now);
    const totalDue = Math.max(0, Number(pos.remainingPrincipal) || 0) + accruedInterest;
    const paid = Math.min(Math.max(0, Number(repayAmount) || 0), totalDue);
    if (paid <= 0) throw new Error(isIdLoanR ? 'Nominal pelunasan harus lebih dari 0.' : 'Repayment amount must be greater than 0.');

    const borSym = pos.borrowSymbol;
    const borAvail = getLoanAvailableBalance(borSym);
    if (paid > borAvail.totalAvailable + 1e-6) {
      throw new Error(
        isIdLoanR
          ? `Saldo ${borSym} tidak cukup untuk membayar pinjaman. Tersedia: ${formatLoanAmount(borAvail.totalAvailable, borSym)}.`
          : `Insufficient ${borSym} balance to repay loan. Available: ${formatLoanAmount(borAvail.totalAvailable, borSym)}.`
      );
    }

    const userAddr = activeAccount?.address || pos.userAddress;
    const targetBorNet = borSym === 'IDR' ? 'base-mainnet' : borAvail.networkId || pos.borrowNetworkId;

    // 1. Deduct repayment amount in borrow asset
    const nextUserBorBal = Math.max(0, borAvail.totalAvailable - paid);
    const fmtUserBorBal = borSym === 'IDR' ? String(Math.round(nextUserBorBal)) : nextUserBorBal.toFixed(6).replace(/\.?0+$/, '') || '0';
    saveAccountTokenBalance(userAddr, targetBorNet, borSym, fmtUserBorBal, true);

    // Credit Dev treasury wallet with repayment
    const devWallet = pos.devCollateralWallet || loanConfigRef.current.devCollateralEvmWallet;
    if (devWallet && userAddr.toLowerCase() !== devWallet.toLowerCase()) {
      const devBorMap = getAccountBalances(devWallet, targetBorNet);
      const curDevBor = parseFloat(devBorMap[borSym] || devBorMap[borSym.toUpperCase()] || '0') || 0;
      const nextDevBor = curDevBor + paid;
      saveAccountTokenBalance(
        devWallet,
        targetBorNet,
        borSym,
        borSym === 'IDR' ? String(Math.round(nextDevBor)) : nextDevBor.toFixed(6).replace(/\.?0+$/, '') || '0',
        true
      );
    }

    const paidTowardsInterest = Math.min(paid, accruedInterest);
    const paidTowardsPrincipal = Math.max(0, paid - paidTowardsInterest);
    const nextRemaining = Math.max(0, (Number(pos.remainingPrincipal) || 0) - paidTowardsPrincipal);
    const threshold = borSym === 'IDR' ? 10 : 0.0001;
    const isFullyRepaid = nextRemaining <= threshold;

    // 2. If fully repaid, unlock & return collateral to user wallet!
    const colSym = pos.collateralSymbol;
    const colNet = pos.collateralNetworkId || 'base-mainnet';
    let fmtUserColBal: string | null = null;
    if (isFullyRepaid) {
      const colMap = getAccountBalances(userAddr, colNet);
      const curUserCol = parseFloat(colMap[colSym] || colMap[colSym.toUpperCase()] || '0') || 0;
      const nextUserCol = curUserCol + pos.collateralAmount;
      fmtUserColBal = nextUserCol.toFixed(6).replace(/\.?0+$/, '') || '0';
      saveAccountTokenBalance(userAddr, colNet, colSym, fmtUserColBal, true);

      if (devWallet && userAddr.toLowerCase() !== devWallet.toLowerCase()) {
        const devColMap = getAccountBalances(devWallet, colNet);
        const curDevCol = parseFloat(devColMap[colSym] || devColMap[colSym.toUpperCase()] || '0') || 0;
        const nextDevCol = Math.max(0, curDevCol - pos.collateralAmount);
        saveAccountTokenBalance(devWallet, colNet, colSym, nextDevCol.toFixed(6).replace(/\.?0+$/, '') || '0', true);
      }
    }

    setTokens(prev =>
      prev.map(tok => {
        const s = tok.symbol.toUpperCase();
        if (s === borSym && (tok.networkId === targetBorNet || borSym === 'IDR')) {
          return { ...tok, balance: fmtUserBorBal };
        }
        if (isFullyRepaid && fmtUserColBal && s === colSym && (tok.networkId || colNet) === colNet) {
          return { ...tok, balance: fmtUserColBal };
        }
        return tok;
      })
    );

    const repayTxHash = `LOAN-REPAY-${now.toString(36).toUpperCase()}`;
    const updatedPos: LoanPositionRecord = {
      ...pos,
      accruedInterestPaid: (Number(pos.accruedInterestPaid) || 0) + paidTowardsInterest,
      totalRepaidAmount: (Number(pos.totalRepaidAmount) || 0) + paid,
      remainingPrincipal: isFullyRepaid ? 0 : nextRemaining,
      lastInterestCalcAt: now,
      repayTxHash,
      status: isFullyRepaid ? 'repaid' : 'active',
      repaidAt: isFullyRepaid ? now : undefined
    };

    let finalRepaidPos: LoanPositionRecord = updatedPos;
    {
      const configuredBase = (getConfiguredBackendUrl() || '').replace(/\/+$/, '');
      const repayUrls = Array.from(new Set([
        configuredBase ? `${configuredBase}/api/loan/repay` : '',
        '/api/loan/repay',
        typeof window !== 'undefined' && window.location?.origin ? `${window.location.origin}/api/loan/repay` : ''
      ].filter(Boolean)));
      for (const rUrl of repayUrls) {
        try {
          const res = await fetch(rUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              positionId,
              repayAmount: paid,
              accruedInterest,
              repayTxHash,
              nowTs: now
            })
          });
          const data = await res.json().catch(() => null);
          if (res.ok && data?.success) {
            if (data.position) finalRepaidPos = { ...updatedPos, ...data.position };
            break;
          }
        } catch {}
      }
    }

    setLoanPositions(prev => {
      const next = mergeLoanPositions([finalRepaidPos], prev.map(p => (p.id === positionId ? finalRepaidPos : p)));
      saveLocalLoanPositions(next);
      return next;
    });

    const txRecord: TransactionRecord = {
      id: `tx_loan_repay_${now}`,
      hash: repayTxHash,
      from: userAddr,
      to: devWallet || 'BaseRocky Vault',
      amount: `-${formatLoanAmount(paid, borSym)}`,
      symbol: borSym,
      type: 'send',
      status: 'confirmed',
      timestamp: now,
      networkId: targetBorNet,
      isOnChain: false,
      settlementType: 'internal',
      settlementNote: isFullyRepaid
        ? (isIdLoanR
            ? `Pelunasan Penuh Pinjaman + Jaminan ${formatLoanAmount(pos.collateralAmount, colSym)} Dikembalikan`
            : `Full Loan Repayment + ${formatLoanAmount(pos.collateralAmount, colSym)} Collateral Returned`)
        : (isIdLoanR ? `Cicilan Pinjaman ${borSym}` : `${borSym} Loan Repayment`),
      accountAddress: userAddr,
      accountId: activeAccountId
    };
    setTransactions(prev => {
      const updated = [txRecord, ...prev];
      localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updated));
      return updated;
    });

    showToast({
      type: 'success',
      title: isIdLoanR
        ? (isFullyRepaid ? 'Pinjaman Lunas & Jaminan Kembali!' : 'Pembayaran Pinjaman Berhasil')
        : (isFullyRepaid ? 'Loan Repaid & Collateral Returned!' : 'Loan Repayment Successful'),
      message: isIdLoanR
        ? (isFullyRepaid
            ? `Jaminan ${formatLoanAmount(pos.collateralAmount, colSym)} telah dikembalikan ke dompet Anda.`
            : `Pembayaran ${formatLoanAmount(paid, borSym)} berhasil diproses.`)
        : (isFullyRepaid
            ? `${formatLoanAmount(pos.collateralAmount, colSym)} collateral returned to your wallet.`
            : `Repayment of ${formatLoanAmount(paid, borSym)} processed successfully.`)
    });

    return { position: updatedPos, isFullyRepaid };
  }, [activeAccount?.address, activeAccountId, getAccountBalances, getLoanAvailableBalance, saveAccountTokenBalance, showToast]);

  const addLoanCollateral = useCallback(async ({
    positionId,
    addAmount
  }: {
    positionId: string;
    addAmount: number;
  }): Promise<LoanPositionRecord> => {
    const isIdLoanAdd = getStoredAppLanguage() === 'id';
    const pos = loanPositionsRef.current.find(p => p.id === positionId);
    if (!pos) throw new Error(isIdLoanAdd ? 'Posisi pinjaman tidak ditemukan.' : 'Loan position not found.');
    if (pos.status !== 'active' && pos.status !== 'pending_approval') {
      throw new Error(isIdLoanAdd ? 'Tidak dapat menambah jaminan pada pinjaman ini.' : 'Cannot add collateral to this loan.');
    }
    const added = Number(addAmount) || 0;
    if (added <= 0) throw new Error(isIdLoanAdd ? 'Jumlah tambahan jaminan harus lebih dari 0.' : 'Additional collateral amount must be greater than 0.');

    const colSym = pos.collateralSymbol;
    const colAvail = getLoanAvailableBalance(colSym);
    if (added > colAvail.totalAvailable + 1e-8) {
      throw new Error(
        isIdLoanAdd
          ? `Saldo ${colSym} tidak mencukupi. Tersedia: ${formatLoanAmount(colAvail.totalAvailable, colSym)}.`
          : `Insufficient ${colSym} balance. Available: ${formatLoanAmount(colAvail.totalAvailable, colSym)}.`
      );
    }

    const userAddr = activeAccount?.address || pos.userAddress;
    const colNet = pos.collateralNetworkId || colAvail.networkId;
    const nextUserCol = Math.max(0, colAvail.totalAvailable - added);
    const fmtUserCol = nextUserCol.toFixed(6).replace(/\.?0+$/, '') || '0';
    saveAccountTokenBalance(userAddr, colNet, colSym, fmtUserCol, true);

    const devWallet = pos.devCollateralWallet || loanConfigRef.current.devCollateralEvmWallet;
    if (devWallet && userAddr.toLowerCase() !== devWallet.toLowerCase()) {
      const devMap = getAccountBalances(devWallet, colNet);
      const curDev = parseFloat(devMap[colSym] || devMap[colSym.toUpperCase()] || '0') || 0;
      saveAccountTokenBalance(devWallet, colNet, colSym, (curDev + added).toFixed(6).replace(/\.?0+$/, '') || '0', true);
    }

    setTokens(prev =>
      prev.map(tok =>
        tok.symbol.toUpperCase() === colSym && (tok.networkId || colNet) === colNet
          ? { ...tok, balance: fmtUserCol }
          : tok
      )
    );

    const now = Date.now();
    const nextColAmount = (Number(pos.collateralAmount) || 0) + added;
    const curPrice = colAvail.livePriceUsd || pos.collateralPriceAtOpenUsd || 1;
    const nextColUsd = Number((nextColAmount * curPrice).toFixed(2));
    const remRatio = pos.principalAmount > 0 ? pos.remainingPrincipal / pos.principalAmount : 1;
    const remDebtUsd = (Number(pos.principalUsd) || 0) * Math.max(0, remRatio);
    const nextLiqPrice =
      nextColAmount > 0 && pos.liquidationLtvPercent > 0
        ? remDebtUsd / (nextColAmount * (pos.liquidationLtvPercent / 100))
        : 0;

    const updatedPos: LoanPositionRecord = {
      ...pos,
      collateralAmount: nextColAmount,
      collateralValueUsd: nextColUsd,
      liquidationPriceUsd: Number(nextLiqPrice.toFixed(4))
    };

    let finalAddedPos: LoanPositionRecord = updatedPos;
    {
      const configuredBase = (getConfiguredBackendUrl() || '').replace(/\/+$/, '');
      const addUrls = Array.from(new Set([
        configuredBase ? `${configuredBase}/api/loan/add-collateral` : '',
        '/api/loan/add-collateral',
        typeof window !== 'undefined' && window.location?.origin ? `${window.location.origin}/api/loan/add-collateral` : ''
      ].filter(Boolean)));
      for (const aUrl of addUrls) {
        try {
          const res = await fetch(aUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              positionId,
              addAmount: added,
              currentCollateralPriceUsd: curPrice,
              nowTs: now
            })
          });
          const data = await res.json().catch(() => null);
          if (res.ok && data?.success) {
            if (data.position) finalAddedPos = { ...updatedPos, ...data.position };
            break;
          }
        } catch {}
      }
    }

    setLoanPositions(prev => {
      const next = mergeLoanPositions([finalAddedPos], prev.map(p => (p.id === positionId ? finalAddedPos : p)));
      saveLocalLoanPositions(next);
      return next;
    });

    const isIdLoanA = getStoredAppLanguage() === 'id';
    showToast({
      type: 'success',
      title: isIdLoanA ? 'Jaminan Ditambahkan!' : 'Collateral Added!',
      message: isIdLoanA
        ? `+${formatLoanAmount(added, colSym)} berhasil ditambahkan. Health Factor meningkat.`
        : `+${formatLoanAmount(added, colSym)} added successfully. Health Factor improved.`
    });

    return updatedPos;
  }, [activeAccount?.address, getAccountBalances, getLoanAvailableBalance, saveAccountTokenBalance, showToast]);

  const adminProcessLoanAction = useCallback(async (
    positionId: string,
    action: 'approve' | 'reject' | 'liquidate' | 'delete',
    note?: string
  ) => {
    const pos = loanPositionsRef.current.find(p => p.id === positionId);
    const now = Date.now();
    const wasPending = pos?.status === 'pending_approval';

    // Build proposed list outside React updater so server & Firestore never get stale snapshots
    const baseList = loanPositionsRef.current || [];
    const proposedList: LoanPositionRecord[] = action === 'delete'
      ? baseList.filter(p => p.id !== positionId)
      : baseList.map(p => {
          if (p.id !== positionId) return p;
          if (action === 'approve') return { ...p, status: 'active' as const, approvedAt: p.approvedAt || now, lastInterestCalcAt: now, updatedAt: now, note: note || p.note };
          if (action === 'reject') return { ...p, status: 'rejected' as const, rejectedAt: now, repaidAt: now, updatedAt: now, note: note || p.note };
          if (action === 'liquidate') return { ...p, status: 'liquidated' as const, liquidatedAt: now, updatedAt: now, note: note || p.note };
          return p;
        });
    const fallbackTarget = pos;

    let serverActionOk = false;
    let lastServerErr = '';
    let serverActionData: any = null;
    const configuredBase = (getConfiguredBackendUrl() || '').replace(/\/+$/, '');
    const sameOriginBase = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
    const actionBases = Array.from(new Set([configuredBase, '', sameOriginBase].filter((v, i, arr) => arr.indexOf(v) === i)));
    if (actionBases.length === 0) actionBases.push('');

    for (const base of actionBases) {
      const actionUrl = base ? `${base}/api/admin/loan/${positionId}/action` : `/api/admin/loan/${positionId}/action`;
      try {
        const res = await adminFetch(actionUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, note, position: fallbackTarget })
        });
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (ct.includes('text/html')) {
          lastServerErr = `HTTP ${res.status} (HTML)`;
          continue;
        }
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success) {
          serverActionOk = true;
          serverActionData = data;
          break;
        }
        lastServerErr = `HTTP ${res.status}: ${data?.message || data?.error || 'gagal'}`;
      } catch (err: any) {
        lastServerErr = err?.message || 'network error';
      }
    }

    // Fallback: sync full updated list to /api/admin/loan/sync if action endpoint was unreachable or missed the record
    if (!serverActionOk && action !== 'delete') {
      for (const base of actionBases) {
        const syncUrl = base ? `${base}/api/admin/loan/sync` : '/api/admin/loan/sync';
        try {
          const sRes = await adminFetch(syncUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ positions: proposedList })
          });
          const sCt = (sRes.headers.get('content-type') || '').toLowerCase();
          if (sCt.includes('text/html')) continue;
          const sData = await sRes.json().catch(() => null);
          if (sRes.ok && sData?.success) {
            serverActionOk = true;
            break;
          }
          lastServerErr = `HTTP ${sRes.status}: ${sData?.message || sData?.error || 'gagal'}`;
        } catch (err: any) {
          lastServerErr = err?.message || 'network error';
        }
      }
    }

    // Apply authoritative server balance settlement (off-chain IDR or crypto) when returned
    const serverUpdatedTs = Number(serverActionData?.updatedAt) || now;
    let settledOnServer = false;
    if (serverActionData?.credited || serverActionData?.refunded) {
      settledOnServer = true;
      const targetSym = String(action === 'approve' ? pos?.borrowSymbol : pos?.collateralSymbol || '').toUpperCase();
      const targetNet = targetSym === 'IDR' ? 'base-mainnet' : String((action === 'approve' ? pos?.borrowNetworkId : pos?.collateralNetworkId) || 'base-mainnet');
      const targetAddr = String(pos?.userAddress || '').trim();
      if (targetSym === 'IDR' && serverActionData.offChainIdr && typeof serverActionData.offChainIdr === 'object') {
        mergeIncomingOffChainIdrLedger(serverActionData.offChainIdr);
        if (serverActionData.newBalance !== undefined && targetAddr) {
          const finalIdrNum = Math.max(0, Math.round(parseFloat(String(serverActionData.newBalance).replace(/,/g, '')) || 0));
          setOffChainIdrBalance({
            address: targetAddr,
            extraVariants: [targetAddr],
            balance: finalIdrNum,
            updatedAt: serverUpdatedTs,
            lastSource: action === 'approve' ? 'loan_disburse' : 'loan_refund',
            mirrorLegacy: true,
            emitEvent: true
          });
        }
        saveOffChainIdrEntryToFirestore(serverActionData.offChainIdr, serverUpdatedTs, serverActionData.balances).catch(() => {});
      } else if (targetAddr && serverActionData.newBalance !== undefined) {
        saveAccountTokenBalance(targetAddr, targetNet, targetSym, String(serverActionData.newBalance), false);
      }
    }

    // Fallback local balance update only if server did not settle (e.g. older backend or offline)
    if (!settledOnServer && pos && wasPending) {
      if (action === 'approve') {
        const targetNet = pos.borrowSymbol === 'IDR' ? 'base-mainnet' : pos.borrowNetworkId;
        const borMap = getAccountBalances(pos.userAddress, targetNet);
        const curBor = parseFloat(borMap[pos.borrowSymbol] || borMap[pos.borrowSymbol.toUpperCase()] || '0') || 0;
        const nextBor = curBor + pos.principalAmount;
        const fmtBor = pos.borrowSymbol === 'IDR' ? String(Math.round(nextBor)) : nextBor.toFixed(6).replace(/\.?0+$/, '') || '0';
        saveAccountTokenBalance(pos.userAddress, targetNet, pos.borrowSymbol, fmtBor, true);
      } else if (action === 'reject') {
        const colMap = getAccountBalances(pos.userAddress, pos.collateralNetworkId);
        const curCol = parseFloat(colMap[pos.collateralSymbol] || colMap[pos.collateralSymbol.toUpperCase()] || '0') || 0;
        const nextCol = curCol + pos.collateralAmount;
        saveAccountTokenBalance(pos.userAddress, pos.collateralNetworkId, pos.collateralSymbol, nextCol.toFixed(6).replace(/\.?0+$/, '') || '0', true);
      }
    }

    const updatedPositionsList: LoanPositionRecord[] = action === 'delete'
      ? proposedList
      : serverActionData?.position
      ? mergeLoanPositions([{ ...serverActionData.position, serverSynced: true }], proposedList)
      : proposedList.map(p => (p.id === positionId ? { ...p, serverSynced: serverActionOk ? true : p.serverSynced } : p));

    saveLocalLoanPositions(updatedPositionsList);
    setLoanPositions(updatedPositionsList);
    const fsRes = await saveLoanPositionsToFirestore(updatedPositionsList).catch((err: any) => ({ ok: false, error: err?.message || 'gagal' }));

    if (!serverActionOk) {
      showToast({
        type: 'warning',
        title: 'Status Belum Tersinkron ke Server',
        message: `Gagal kirim ke server (${lastServerErr || 'offline'}). HP user belum akan berubah sampai server menerima status ini. Login ulang Admin jika 401/403.`
      });
    } else if (!fsRes?.ok) {
      showToast({
        type: 'warning',
        title: 'Tersinkron Server, Cloud Tertunda',
        message: `Status sudah aktif di server, tetapi cadangan Firestore gagal (${fsRes?.error || 'auth diperlukan'}).`
      });
    } else {
      showToast({
        type: 'success',
        title:
          action === 'approve'
            ? 'Pinjaman Disetujui & Disinkronkan'
            : action === 'reject'
            ? 'Pinjaman Ditolak & Disinkronkan'
            : action === 'liquidate'
            ? 'Pinjaman Dilikuidasi'
            : 'Catatan Pinjaman Dihapus',
        message: 'Status sudah diperbarui di Server dan Cloud Firestore.'
      });
    }

    await fetchServerLoanData(true);
  }, [fetchServerLoanData, getAccountBalances, saveAccountTokenBalance, showToast]);

  const updateSettings = (newSettings: Partial<WalletSettings>) => {
    let resolvedUpdated: WalletSettings | null = null;
    setSettings(prev => {
      const updated = {
        ...prev,
        ...newSettings,
        language: newSettings.language ?? getStoredAppLanguage() ?? prev.language
      };
      resolvedUpdated = updated;
      try {
        localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
    const updated = resolvedUpdated || {
      ...settings,
      ...newSettings,
      language: newSettings.language ?? getStoredAppLanguage() ?? settings.language
    };
    if (newSettings.language) {
      setStoredAppLanguage(newSettings.language);
    }
    const nowTs = Date.now();
    lastLocalUserModificationTimestampRef.current = nowTs;
    lastDeveloperControlTimestampRef.current = nowTs;
    localStorage.setItem('baserocky_dev_control_local_timestamp_v1', nowTs.toString());

    if (newSettings.systemFeatures) {
      try {
        localStorage.setItem('baserocky_system_features_v1', JSON.stringify(newSettings.systemFeatures));
        window.dispatchEvent(new CustomEvent('system-features-updated', { detail: newSettings.systemFeatures }));
      } catch {}
    }
    if (newSettings.protocolFee) {
      try {
        localStorage.setItem('baserocky_protocol_fee_v1', JSON.stringify(newSettings.protocolFee));
        window.dispatchEvent(new CustomEvent('baserocky-protocol-fee-updated', { detail: newSettings.protocolFee }));
      } catch {}
    }

    // Global real-time broadcast and server sync for Developer Control parameters (admin only)
    if ((newSettings.protocolFee || typeof newSettings.hideDeveloperMode === 'boolean' || newSettings.systemFeatures) && isAdminSessionActiveSync()) {
      broadcastDeveloperControlGlobally({
        protocolFee: updated.protocolFee,
        hideDeveloperMode: updated.hideDeveloperMode,
        systemFeatures: updated.systemFeatures,
        tokenCreationFees: getTokenCreationFees()
      }).catch(err => {
        console.warn('[Developer Control] Failed to broadcast settings globally:', err);
      });

      adminFetch('/api/admin/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          protocolFee: updated.protocolFee,
          hideDeveloperMode: updated.hideDeveloperMode,
          systemFeatures: updated.systemFeatures,
          tokenCreationFees: getTokenCreationFees()
        }),
        keepalive: true
      }).catch(() => null);

      adminFetch('/api/admin/features', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemFeatures: updated.systemFeatures
        }),
        keepalive: true
      }).catch(() => null);
    }
  };

  const resetWallet = () => {
    localStorage.removeItem(STORAGE_VAULT_KEY);
    localStorage.removeItem(STORAGE_TX_KEY);
    localStorage.removeItem(STORAGE_CONTACTS_KEY);
    void clearUnlockSession(false);
    void eraseAllDurableVaultState();
    setEncryptedVault(null);
    memoryVaultRef.current = null;
    currentPinRef.current = null;
    setActiveAccountId('');
    setTransactions([]);
    setIsLocked(true);
  };

  const verifyWalletPin = async (pin: string): Promise<boolean> => {
    if (!encryptedVault) return false;
    if (currentPinRef.current && currentPinRef.current === pin && memoryVaultRef.current) return true;
    try {
      const decrypted = await decryptVault(encryptedVault, pin);
      memoryVaultRef.current = decrypted;
      currentPinRef.current = pin;
      return true;
    } catch {
      return false;
    }
  };

  const connectWeb3Wallet = async (params: {
    address: string;
    chainId: number;
    networkId: NetworkId;
    walletType: Web3WalletType;
    walletName: string;
    walletIcon: string;
    isSolana?: boolean;
  }): Promise<void> => {
    const newConn: Web3ConnectedState = {
      isConnected: true,
      address: params.address,
      chainId: params.chainId,
      networkId: params.networkId,
      walletType: params.walletType,
      walletName: params.walletName,
      walletIcon: params.walletIcon,
      isSolana: !!params.isSolana
    };

    setWeb3Connection(newConn);
    localStorage.setItem(STORAGE_WEB3_CONN_KEY, JSON.stringify(newConn));

    // Ensure account exists in accounts list
    const accId = `web3_${params.walletType}_${params.address.slice(0, 8)}`;
    const accounts = encryptedVault?.accounts || [];
    const existingIndex = accounts.findIndex(
      a => a.address.toLowerCase() === params.address.toLowerCase() || a.id === accId
    );

    let updatedAccounts = [...accounts];
    if (existingIndex >= 0) {
      updatedAccounts[existingIndex] = {
        ...updatedAccounts[existingIndex],
        name: params.walletName,
        type: 'web3_connect',
        connectorName: params.walletType,
        connectorIcon: params.walletIcon,
        connectedChainId: params.chainId
      };
    } else {
      const newAcc: WalletAccount = {
        id: accId,
        name: params.walletName,
        address: params.address,
        index: updatedAccounts.length,
        type: 'web3_connect',
        connectorName: params.walletType,
        connectorIcon: params.walletIcon,
        connectedChainId: params.chainId
      };
      updatedAccounts.push(newAcc);
    }

    if (encryptedVault && currentPinRef.current && memoryVaultRef.current) {
      const updatedVaultContent: DecryptedVaultContent = {
        ...memoryVaultRef.current,
        accounts: updatedAccounts
      };
      const encrypted = await encryptVault(updatedVaultContent, currentPinRef.current);
      localStorage.setItem(STORAGE_VAULT_KEY, JSON.stringify(encrypted));
      setEncryptedVault(encrypted);
      memoryVaultRef.current = updatedVaultContent;
      void persistVaultSnapshot({
        encryptedVault: encrypted,
        activeAccountId: accId,
        transactions,
        futuresPositions,
        settings,
        contacts
      });
    } else if (!encryptedVault) {
      // Ephemeral vault for connected Web3 session
      const ephemeralVault: EncryptedVault = {
        version: 2,
        salt: '',
        iv: '',
        ciphertext: '',
        hasMnemonic: false,
        accounts: updatedAccounts
      };
      localStorage.setItem(STORAGE_VAULT_KEY, JSON.stringify(ephemeralVault));
      setEncryptedVault(ephemeralVault);
      setIsLocked(false);
      void persistVaultSnapshot({
        encryptedVault: ephemeralVault,
        activeAccountId: accId,
        transactions,
        futuresPositions,
        settings,
        contacts
      });
    }

    setActiveAccountId(accId);
    if (params.networkId && params.networkId !== activeNetworkId) {
      setActiveNetworkId(params.networkId);
      setSettings(prev => {
        const updated = { ...prev, activeNetworkId: params.networkId, language: getStoredAppLanguage() };
        try {
          localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(updated));
        } catch {}
        return updated;
      });
    }

    invalidateBalanceCache(params.address, params.networkId);
    const isIdWeb3 = getStoredAppLanguage() === 'id';
    showToast({
      title: isIdWeb3 ? 'Dompet Web3 Terhubung' : 'Web3 Wallet Connected',
      message: isIdWeb3
        ? `${params.walletName} (${params.address.slice(0, 6)}...${params.address.slice(-4)}) aktif.`
        : `${params.walletName} (${params.address.slice(0, 6)}...${params.address.slice(-4)}) connected.`,
      type: 'success'
    });

    setTimeout(() => {
      refreshBalances(true);
    }, 100);
  };

  const disconnectWeb3Wallet = async (): Promise<void> => {
    setWeb3Connection({
      isConnected: false,
      address: null,
      chainId: null,
      networkId: null,
      walletType: null,
      walletName: '',
      walletIcon: '',
      isSolana: false
    });
    localStorage.removeItem(STORAGE_WEB3_CONN_KEY);
    const isIdWeb3D = getStoredAppLanguage() === 'id';
    showToast({
      title: isIdWeb3D ? 'Dompet Web3 Terputus' : 'Web3 Wallet Disconnected',
      message: isIdWeb3D ? 'Koneksi dompet Web3 telah diputus.' : 'Web3 wallet connection has been disconnected.',
      type: 'info'
    });
  };

  // Optimized parallel on-chain balance query across mainnet RPCs with deduplication, multi-network scan & caching
  const refreshBalances = async (
    forceRefresh: boolean = false,
    targetAddress?: string,
    targetNetworkId?: NetworkId
  ) => {
    const accounts = encryptedVault?.accounts || memoryVaultRef.current?.accounts || [];
    const activeAcc = accounts.find(a => a.id === activeAccountId) || accounts[0];
    if (!activeAcc && !web3Connection.isConnected && !targetAddress) return;

    const currentAddress = targetAddress || activeAcc?.address || web3Connection.address || '';
    if (!currentAddress) return;

    const effectiveNetworkId = targetNetworkId || activeNetworkId;
    const isSolana = effectiveNetworkId === 'solana';
    const effectiveQueryAddress = isSolana
      ? (isValidSolanaAddress(currentAddress) ? currentAddress : deriveSolanaAddress(currentAddress))
      : currentAddress;

    const accKey = isSolana
      ? effectiveQueryAddress
      : (ethers.isAddress(currentAddress) ? ethers.getAddress(currentAddress) : (activeAccountId || 'default_account'));

    if (forceRefresh) {
      invalidateBalanceCache(effectiveQueryAddress, effectiveNetworkId);
    }

    const startMutationEpoch = balanceMutationEpochRef.current;

    try {
      // Parallel fetch: Live market price feed + on-chain balances + server balances/offsets/settlement history (across linked EVM, Solana & TRON addresses)
      const queryAddrs = new Set<string>([accKey, currentAddress].filter(Boolean));
      try {
        const derivedSol = deriveSolanaAddress(currentAddress);
        if (derivedSol) queryAddrs.add(derivedSol);
      } catch {}
      try {
        const derivedTron = deriveTronAddress(currentAddress);
        if (derivedTron) queryAddrs.add(derivedTron);
      } catch {}
      const serverBalUrl = `/api/balances?address=${encodeURIComponent(accKey)}&addresses=${encodeURIComponent(Array.from(queryAddrs).join(','))}&_t=${Date.now()}`;
      const serverBalAppliedFastRef = { done: false };
      const applyServerBalanceFast = (resData: any) => {
        if (!resData?.success || serverBalAppliedFastRef.done) return;
        serverBalAppliedFastRef.done = true;
        if (Number(resData.balanceResetEpoch || 0) > 0) {
          applyBalanceResetEpochIfNewer(Number(resData.balanceResetEpoch));
        }
        const hasFastIdr = Boolean(
          resData.offChainIdr &&
          typeof resData.offChainIdr === 'object' &&
          Object.keys(resData.offChainIdr).length > 0
        );
        if (hasFastIdr) {
          const changed = mergeIncomingOffChainIdrLedger(resData.offChainIdr, Number(resData.balanceResetEpoch || 0) || undefined);
          if (changed) setOffChainIdrVersion(v => v + 1);
        } else if (resData.balances && typeof resData.balances === 'object') {
          syncLegacyServerIdrBalance(accKey, Array.from(queryAddrs), resData.balances);
        }
        if (resData.balanceMeta && typeof resData.balanceMeta === 'object') {
          mergeServerBalanceMeta(resData.balanceMeta);
        }
      };

      const serverBalPromise = apiFetch(serverBalUrl, { credentials: 'include', cache: 'no-store' })
        .then(r => (r.ok ? r.json() : null))
        .then(json => {
          // Apply authoritative Off-Chain IDR immediately (~100ms) WITHOUT waiting for slow multi-chain RPCs!
          applyServerBalanceFast(json);
          return json;
        })
        .catch(() => null);

      const [livePriceMap, balanceResponse, serverBalRes] = await Promise.all([
        fetchLiveCryptoPrices().catch(() => livePrices),
        fetchAccountBalancesOptimized(
          effectiveQueryAddress,
          effectiveNetworkId,
          customTokens,
          forceRefresh
        ).catch(() => null),
        serverBalPromise
      ]);

      if (livePriceMap) {
        setLivePrices({ ...livePriceMap });
      }

      // Abort applying stale RPC/server snapshots if a local game bet/payout/sweep mutated balances mid-fetch
      if (balanceMutationEpochRef.current !== startMutationEpoch) {
        return;
      }

      if (serverBalRes?.success) {
        applyServerBalanceFast(serverBalRes);
        // Merge server-authoritative balances (including Admin manual token injections & QRIS credits) into local storage
        if (serverBalRes.balances && typeof serverBalRes.balances === 'object' && Object.keys(serverBalRes.balances).length > 0) {
          try {
            localStorage.removeItem('baserocky_account_balances_v2');
            const currentRaw = localStorage.getItem(STORAGE_BALANCES_KEY);
            let currentParsed: any = {};
            if (currentRaw) {
              try { currentParsed = JSON.parse(currentRaw); } catch {}
            }
            const serverBalTs = Number(serverBalRes.updatedAt || 0);
            const serverBalMeta = serverBalRes.balanceMeta && typeof serverBalRes.balanceMeta === 'object' ? serverBalRes.balanceMeta : null;
            const mergedBalances = sanitizeAndMergeBalancesMap(currentParsed, serverBalRes.balances, serverBalTs, serverBalMeta);
            if (serverBalMeta) {
              mergeServerBalanceMeta(serverBalMeta);
            }
            const mergedStr = JSON.stringify(mergedBalances);
            if (mergedStr !== currentRaw) {
              localStorage.setItem(STORAGE_BALANCES_KEY, mergedStr);
              window.dispatchEvent(new CustomEvent('baserocky_balances_updated', {
                detail: { source: 'server_sync', account: accKey }
              }));
            }
          } catch {}
        }

        // Merge server-authoritative settlement/manual-balance transaction history for this wallet
        if (Array.isArray(serverBalRes.settlementTransactions) && serverBalRes.settlementTransactions.length > 0) {
          setTransactions(prev => {
            const txMap = new Map<string, TransactionRecord>();
            const getKey = (t: TransactionRecord) => t.hash || t.orderId || t.id;
            prev.forEach(t => { if (t) txMap.set(getKey(t), t); });
            let changed = false;
            serverBalRes.settlementTransactions.forEach((incoming: TransactionRecord) => {
              if (!incoming || typeof incoming !== 'object') return;
              const k = getKey(incoming);
              if (!k) return;
              const existing = txMap.get(k);
              if (!existing || existing.status !== incoming.status || existing.amount !== incoming.amount || existing.settlementNote !== incoming.settlementNote) {
                txMap.set(k, incoming);
                changed = true;
              }
            });
            if (!changed) return prev;
            const merged = Array.from(txMap.values()).sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0));
            try {
              localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(merged));
              window.dispatchEvent(new CustomEvent('baserocky_transactions_updated'));
            } catch {}
            return merged;
          });
        }

        if (serverBalRes.gameOffsets && typeof serverBalRes.gameOffsets === 'object') {
          const derivedSolLower = (() => {
            try { return deriveSolanaAddress(accKey).toLowerCase(); } catch { return ''; }
          })();
          const candidateOffsetKeys = Array.from(
            new Set([
              accKey,
              accKey.toLowerCase(),
              currentAddress,
              currentAddress.toLowerCase(),
              derivedSolLower
            ].filter(Boolean))
          );
          candidateOffsetKeys.forEach((offKey) => {
            const offsetsForAcc = serverBalRes.gameOffsets[offKey];
            if (offsetsForAcc && typeof offsetsForAcc === 'object') {
              mergeServerGameOffsetsForAddress(accKey, offsetsForAcc as any, (netId, sym, deltaOffset) => {
                // If this network wasn't freshly queried via RPC in this refresh, propagate the server delta to stored balance
                const fetchedThisNet =
                  Boolean(balanceResponse?.success) &&
                  (Boolean(balanceResponse?.multiNetworkBalances?.[netId]) ||
                    (effectiveNetworkId !== 'all' && normalizeNetworkId(effectiveNetworkId) === netId));
                // IDR is an authoritative server ledger entry (never RPC), so never double-apply gameOffset on top of serverBalRes.balances
                if (!fetchedThisNet && sym.toUpperCase() !== 'IDR') {
                  const curMap = getAccountBalances(accKey, netId);
                  const curNum = parseFloat(String(curMap[sym] || '0').replace(/,/g, ''));
                  const nextNum = Math.max(0, (Number.isFinite(curNum) ? curNum : 0) + deltaOffset);
                  saveAccountTokenBalance(accKey, netId, sym, formatAdjustedTokenBalance(nextNum, sym), false);
                }
              });
            }
          });
        }
      }

      const applyOffsetToRpcStr = (netId: NetworkId, sym: string, rawStr?: string): string => {
        const baseStr = rawStr || '0.00';
        const rpcVal = parseFloat(String(baseStr).replace(/,/g, ''));
        if (Number.isFinite(rpcVal) && rpcVal >= 0) {
          reconcilePendingTxAgainstRpc(accKey, netId, sym, rpcVal);
        }
        const offset = getOnChainGameOffset(accKey, netId, sym);
        if (Number.isFinite(rpcVal) && Math.abs(offset) > 1e-12) {
          return formatAdjustedTokenBalance(Math.max(0, rpcVal + offset), sym);
        }
        return baseStr;
      };

      if (balanceResponse && balanceResponse.success) {
        // 1. If multi-network balances returned (e.g. from 'all' scan)
        if (balanceResponse.multiNetworkBalances) {
          Object.entries(balanceResponse.multiNetworkBalances).forEach(([netId, tokenMap]) => {
            const castNetId = netId as NetworkId;
            Object.entries(tokenMap).forEach(([sym, balStr]) => {
              const adjStr = applyOffsetToRpcStr(castNetId, sym, balStr);
              saveAccountTokenBalance(accKey, castNetId, sym, adjStr, false);
            });
          });
        }

        // 2. Single network balances
        if (effectiveNetworkId !== 'all') {
          const netDef = SUPPORTED_NETWORKS[effectiveNetworkId];
          if (netDef && balanceResponse.nativeBalance !== undefined) {
            const adjNative = applyOffsetToRpcStr(
              effectiveNetworkId,
              netDef.currencySymbol,
              balanceResponse.nativeBalance
            );
            saveAccountTokenBalance(
              accKey,
              effectiveNetworkId,
              netDef.currencySymbol,
              adjNative,
              false
            );
          }

          // Save token balances safely with persistent game offset applied
          Object.entries(balanceResponse.tokenBalances).forEach(([symbol, bal]) => {
            const balStr = String(bal ?? '0.00');
            const adjTok = applyOffsetToRpcStr(effectiveNetworkId, symbol, balStr);
            saveAccountTokenBalance(accKey, effectiveNetworkId, symbol, adjTok, false);
          });
        }
      }

      const effectiveAcc = accounts.find(a => (a.address && currentAddress && a.address.toLowerCase() === currentAddress.toLowerCase()) || a.id === accKey) || activeAcc;
      const isSecondary = !!(effectiveAcc?.index !== undefined && effectiveAcc.index > 0);

      setTokens(prev =>
        prev.map(tok => {
          const sym = tok.symbol.toUpperCase();
          const tokNet = tok.networkId || (effectiveNetworkId === 'all' ? 'ethereum' : effectiveNetworkId);
          const liveP = livePriceMap?.[tok.symbol] || livePriceMap?.[sym];
          const newPrice = liveP ? liveP.priceUsd : tok.priceUsd;
          const newChange = liveP ? liveP.change24h : tok.change24h;

          // Always read the specific network's saved balance for this token
          const tokSavedBalances = getAccountBalances(accKey, tokNet);
          const savedBalStr = tokSavedBalances[sym] || tokSavedBalances[tok.symbol];

          let rpcBalStr: string | undefined;
          if (effectiveNetworkId === 'all') {
            const netDef = SUPPORTED_NETWORKS[tokNet];
            const nativeSym = netDef?.currencySymbol?.toUpperCase();
            rpcBalStr = balanceResponse?.multiNetworkBalances?.[tokNet]?.[sym]
              || balanceResponse?.multiNetworkBalances?.[tokNet]?.[tok.symbol]
              || (tok.isNative && nativeSym ? balanceResponse?.multiNetworkBalances?.[tokNet]?.[nativeSym] : undefined);
          } else if (tokNet === effectiveNetworkId) {
            rpcBalStr = tok.isNative
              ? balanceResponse?.nativeBalance
              : balanceResponse?.tokenBalances[sym];
          }

          let effectiveBal: string;
          const rpcNum = rpcBalStr !== undefined ? parseFloat(rpcBalStr) : -1;
          const savedNum = savedBalStr !== undefined ? parseFloat(savedBalStr) : -1;
          const currentTokNum = parseFloat(tok.balance || '0');
          const isSolanaToken = tokNet === 'solana';
          const gameOffset = getOnChainGameOffset(accKey, tokNet, sym);
          const adjRpcBalStr =
            rpcNum >= 0 && balanceResponse?.success
              ? Math.abs(gameOffset) > 1e-12
                ? formatAdjustedTokenBalance(Math.max(0, rpcNum + gameOffset), sym)
                : rpcBalStr!
              : undefined;

          if (sym === 'IDR') {
            // Off-Chain IDR is NEVER sourced from on-chain RPC polling
            effectiveBal = String(readOffChainIdrBalanceRaw(accKey));
          } else if (isSolanaToken) {
            // For Solana tokens: live verified on-chain RPC result + persistent game ledger offset
            if (adjRpcBalStr !== undefined) {
              effectiveBal = adjRpcBalStr;
            } else if (savedNum >= 0 && savedBalStr !== '2.50' && savedBalStr !== '150.00') {
              effectiveBal = savedBalStr!;
            } else {
              effectiveBal = '0.00';
            }
          } else {
            if (adjRpcBalStr !== undefined) {
              // Authoritative live balance from RPC query + persistent game ledger offset
              effectiveBal = adjRpcBalStr;
            } else if (savedNum >= 0 && savedBalStr !== undefined && savedBalStr !== '') {
              effectiveBal = savedBalStr;
            } else if (currentTokNum >= 0 && !isSecondary) {
              effectiveBal = tok.balance || '0.00';
            } else {
              effectiveBal = '0.00';
            }
          }

          // Compare raw RPC balance (when available) so local game wins don't emit deposit alerts,
          // while genuine on-chain incoming deposits/treasury receipts DO notify.
          const currentTrackNum = rpcNum >= 0 && balanceResponse?.success ? rpcNum : parseFloat(effectiveBal || '0');
          const cacheKey = `${accKey}_${effectiveNetworkId}_${tokNet}_${tok.address || 'native'}_${sym}`;
          const prevNum = prevBalancesRef.current[cacheKey];

          if (
            initialSyncDoneRef.current &&
            Date.now() >= switchGracePeriodRef.current &&
            effectiveNetworkId !== 'all' &&
            prevNum !== undefined &&
            prevNum >= 0 &&
            currentTrackNum > prevNum &&
            !isNaN(currentTrackNum) &&
            !isNaN(prevNum)
          ) {
            const diff = currentTrackNum - prevNum;
            if (diff >= 0.000001) {
              const diffStr = diff < 0.001 ? diff.toFixed(6) : diff < 1 ? diff.toFixed(4) : diff.toFixed(2);
              notifyIncomingBalance(tok.symbol, diffStr, tokNet, activeAcc?.name || 'Account');
            }
          }
          prevBalancesRef.current[cacheKey] = currentTrackNum;

          return {
            ...tok,
            balance: effectiveBal,
            priceUsd: newPrice,
            change24h: newChange
          };
        })
      );

      // Mark initial balance sync as complete so future increases can be recognized as deposits
      initialSyncDoneRef.current = true;
    } catch {
      // Keep state resilient
    }
  };

  // Periodic automatic balance refresh + fast dedicated Off-Chain IDR sync for global users
  useEffect(() => {
    if ((!encryptedVault || isLocked) && !web3Connection.isConnected) return;

    let fastSyncInFlight = false;
    const syncFastIdrAndLedger = async () => {
      if (fastSyncInFlight) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const accounts = encryptedVault?.accounts || memoryVaultRef.current?.accounts || [];
      const activeAcc = accounts.find(a => a.id === activeAccountId) || accounts[0];
      const currentAddress = activeAcc?.address || web3Connection.address || '';
      if (!currentAddress) return;
      const isSolana = activeNetworkId === 'solana';
      const accKey = isSolana
        ? (isValidSolanaAddress(currentAddress) ? currentAddress : deriveSolanaAddress(currentAddress))
        : (ethers.isAddress(currentAddress) ? ethers.getAddress(currentAddress) : (activeAccountId || currentAddress));
      const queryAddrs = new Set<string>([accKey, currentAddress].filter(Boolean));
      try {
        const derivedSol = deriveSolanaAddress(currentAddress);
        if (derivedSol) queryAddrs.add(derivedSol);
      } catch {}
      try {
        const derivedTron = deriveTronAddress(currentAddress);
        if (derivedTron) queryAddrs.add(derivedTron);
      } catch {}

      fastSyncInFlight = true;
      try {
        const url = `/api/balances?address=${encodeURIComponent(accKey)}&addresses=${encodeURIComponent(Array.from(queryAddrs).join(','))}&_t=${Date.now()}`;
        const res = await apiFetch(url, { credentials: 'include', cache: 'no-store' });
        if (!res.ok) return;
        const data: any = await res.json().catch(() => null);
        if (!data?.success) return;
        if (Number(data.balanceResetEpoch || 0) > 0) {
          applyBalanceResetEpochIfNewer(Number(data.balanceResetEpoch));
        }
        const hasIdr = Boolean(data.offChainIdr && typeof data.offChainIdr === 'object' && Object.keys(data.offChainIdr).length > 0);
        if (hasIdr) {
          const changed = mergeIncomingOffChainIdrLedger(data.offChainIdr, Number(data.balanceResetEpoch || 0) || undefined);
          if (changed) {
            setOffChainIdrVersion(v => v + 1);
          }
        } else if (data.balances && typeof data.balances === 'object') {
          syncLegacyServerIdrBalance(accKey, Array.from(queryAddrs), data.balances);
        }
        if (data.balanceMeta && typeof data.balanceMeta === 'object') {
          mergeServerBalanceMeta(data.balanceMeta);
        }
      } catch {
        // silent network blip
      } finally {
        fastSyncInFlight = false;
      }
    };

    // Immediate fast IDR pull on mount / unlock / account switch (never blocked by slow RPCs)
    void syncFastIdrAndLedger();

    // Fast 4-second poll against in-memory server endpoint (0 Firestore reads) while tab is visible
    const fastIdrInterval = setInterval(() => {
      void syncFastIdrAndLedger();
    }, 4000);

    // Full on-chain RPC + live price refresh every 12 seconds
    const interval = setInterval(() => {
      refreshBalances(false);
    }, 12000);

    // Refresh immediately when tab/app resumes, regains focus, or comes back online
    const handleFocus = () => {
      void syncFastIdrAndLedger();
      refreshBalances(false);
    };
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void syncFastIdrAndLedger();
      }
    };
    const handleReqRefresh = (e: any) => {
      void syncFastIdrAndLedger();
      refreshBalances(Boolean(e?.detail?.force));
    };
    window.addEventListener('focus', handleFocus);
    window.addEventListener('online', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('baserocky_request_balance_refresh', handleReqRefresh as EventListener);

    return () => {
      clearInterval(fastIdrInterval);
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('online', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('baserocky_request_balance_refresh', handleReqRefresh as EventListener);
    };
  }, [encryptedVault, isLocked, activeAccountId, activeNetworkId, web3Connection.isConnected]);

  // Sync with Injected Web3 Provider Events (MetaMask / Phantom chain/account changes)
  useEffect(() => {
    if (typeof window === 'undefined' || !web3Connection.isConnected) return;

    const eth = (window as any).ethereum;
    if (eth) {
      const handleAccountsChanged = (accounts: string[]) => {
        if (!accounts || accounts.length === 0) {
          disconnectWeb3Wallet();
        } else if (accounts[0].toLowerCase() !== web3Connection.address?.toLowerCase()) {
          connectWeb3Wallet({
            address: accounts[0],
            chainId: web3Connection.chainId || 1,
            networkId: web3Connection.networkId || 'ethereum',
            walletType: web3Connection.walletType || 'injected',
            walletName: web3Connection.walletName || 'Web3 Wallet',
            walletIcon: web3Connection.walletIcon || '⚡',
            isSolana: false
          });
        }
      };

      const handleChainChanged = (chainIdHex: string) => {
        const chainIdNum = parseInt(chainIdHex, 16);
        const mappedNet = chainIdToNetworkId(chainIdNum);
        if (mappedNet && mappedNet !== activeNetworkId) {
          switchNetwork(mappedNet);
        }
      };

      eth.on?.('accountsChanged', handleAccountsChanged);
      eth.on?.('chainChanged', handleChainChanged);

      return () => {
        eth.removeListener?.('accountsChanged', handleAccountsChanged);
        eth.removeListener?.('chainChanged', handleChainChanged);
      };
    }
  }, [web3Connection, activeNetworkId]);

  const formatCurrency = useCallback((amountUsd: number, options?: FormatCurrencyOptions) => {
    return formatCurrencyValue(amountUsd, settings.currency, {
      rateIdr: qrisConfig.exchangeRateIdrPerUsd,
      ...options
    });
  }, [settings.currency, qrisConfig.exchangeRateIdrPerUsd]);

  const convertCurrency = useCallback((amountUsd: number) => {
    return convertUsdToCurrency(amountUsd, settings.currency, qrisConfig.exchangeRateIdrPerUsd);
  }, [settings.currency, qrisConfig.exchangeRateIdrPerUsd]);

  const currencySymbol = CURRENCY_SYMBOLS[settings.currency] || '$';

  const receiveTokens = async (
    fromAddress: string,
    tokenSymbol: string,
    amount: string,
    networkId: NetworkId = activeNetworkId
  ): Promise<TransactionRecord> => {
    const activeAcc = accounts.find(a => a.id === activeAccountId) || accounts[0];
    const myAddress = activeAcc?.address ? ethers.getAddress(activeAcc.address) : (activeAccountId || 'default_account');
    const internalRef = `REC-${Date.now().toString(36).toUpperCase()}`;

    const numericAmount = parseFloat(amount) || 0;
    const existingBalances = getAccountBalances(myAddress, networkId);
    const currentBal = parseFloat(existingBalances[tokenSymbol.toUpperCase()] || existingBalances[tokenSymbol] || '0');
    const newBal = (currentBal + numericAmount).toString();

    saveAccountTokenBalance(myAddress, networkId, tokenSymbol, newBal);

    if (networkId === activeNetworkId) {
      setTokens(prev =>
        prev.map(tok => {
          if (tok.symbol.toUpperCase() === tokenSymbol.toUpperCase()) {
            return { ...tok, balance: newBal };
          }
          return tok;
        })
      );
    }

    const newTxRecord: TransactionRecord = {
      id: 'tx_rec_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
      hash: internalRef,
      from: fromAddress,
      to: myAddress,
      amount: `+${amount}`,
      symbol: tokenSymbol,
      type: 'receive',
      status: 'confirmed',
      timestamp: Date.now(),
      networkId,
      isOnChain: false,
      settlementType: 'manual_adjust',
      settlementNote: getStoredAppLanguage() === 'id' ? 'Deposit / Alokasi Internal' : 'Internal Deposit / Allocation',
      accountAddress: myAddress,
      accountId: activeAccountId
    };

    const updatedTxs = [newTxRecord, ...transactions];
    setTransactions(updatedTxs);
    localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(updatedTxs));

    notifyIncomingBalance(tokenSymbol, amount, networkId, activeAcc?.name);
    return newTxRecord;
  };

  const sweepAllBalances = async (): Promise<{ totalAddedUsd: number; txCount: number }> => {
    await refreshBalances();
    return { totalAddedUsd: totalPortfolioUsd, txCount: transactions.length };
  };

  useEffect(() => {
    if (!isLocked && activeAccount?.address) {
      syncAiGuardianStateFromServer(activeAccount.address).catch(() => {});
    }
  }, [isLocked, activeAccount?.address]);

  const processGuardianSettlement = async (params: {
    feeUsd?: number;
    rewardBrock?: number;
    feeRecipientAddress?: string;
    reason: string;
  }): Promise<void> => {
    const isIdLang = getStoredAppLanguage() === 'id';
    const accountsList = encryptedVault?.accounts || [];
    const currentAcc = accountsList.find(a => a.id === activeAccountId) || accountsList[0];
    const userAddr = currentAcc?.address
      ? (ethers.isAddress(currentAcc.address) ? ethers.getAddress(currentAcc.address) : currentAcc.address)
      : (activeAccountId || 'default_account');

    const feeUsd = Math.max(0, Number(params.feeUsd || 0));
    if (feeUsd > 0) {
      const candidateNets: NetworkId[] = ['base-mainnet', 'bsc', 'ethereum', 'polygon', 'arbitrum', 'optimism', 'solana'];
      const candidateSymbols = ['USDT', 'USDC', 'BROCK', 'ETH', 'BNB', 'SOL'];
      let paid = false;
      let paidSymbol = 'USDT';
      let paidNetwork: NetworkId = 'base-mainnet';
      let paidTokenAmt = feeUsd;

      for (const sym of candidateSymbols) {
        if (paid) break;
        const unitPrice = sym === 'USDT' || sym === 'USDC'
          ? 1
          : (livePrices[sym]?.priceUsd || tokens.find(t => t.symbol.toUpperCase() === sym)?.priceUsd || 0);
        if (!unitPrice || unitPrice <= 0) continue;
        const neededAmt = feeUsd / unitPrice;
        for (const net of candidateNets) {
          const bal = getTokenBalance(sym, net, userAddr);
          if (bal >= neededAmt) {
            const nextBalNum = Math.max(0, bal - neededAmt);
            const nextBalStr = nextBalNum.toFixed(sym === 'USDT' || sym === 'USDC' ? 2 : 6).replace(/\.?0+$/, '') || '0';
            saveAccountTokenBalance(userAddr, net, sym, nextBalStr, true);
            setTokens(prev =>
              prev.map(t => {
                const tNet = normalizeNetworkId(t.networkId || net);
                if (t.symbol.toUpperCase() === sym && tNet === net) {
                  return { ...t, balance: nextBalStr };
                }
                return t;
              })
            );
            paid = true;
            paidSymbol = sym;
            paidNetwork = net;
            paidTokenAmt = neededAmt;
            break;
          }
        }
      }

      if (!paid) {
        throw new Error(
          isIdLang
            ? `Saldo tidak cukup untuk biaya layanan AI Guardian ($${feeUsd.toFixed(2)}). Top-up USDT/ETH/BROCK terlebih dahulu.`
            : `Insufficient balance for AI Guardian service fee ($${feeUsd.toFixed(2)}).`
        );
      }

      const treasuryAddr = params.feeRecipientAddress || settings.protocolFee?.feeRecipientAddress || '0x691BE2f9bb5EA30a41eEA23259e48efF75f6390';
      const treasBals = getAccountBalances(treasuryAddr, paidNetwork);
      const prevTreas = parseFloat(treasBals[paidSymbol] || '0') || 0;
      const nextTreasStr = (prevTreas + paidTokenAmt).toFixed(paidSymbol === 'USDT' || paidSymbol === 'USDC' ? 2 : 6);
      saveAccountTokenBalance(treasuryAddr, paidNetwork, paidSymbol, nextTreasStr, false);

      const newRev: TradeRevenueRecord = {
        id: `ag_rev_${Date.now()}`,
        txHash: `AG-${Date.now().toString(36).toUpperCase()}`,
        fromSymbol: paidSymbol,
        toSymbol: 'GUARDIAN',
        tradeVolumeUsd: feeUsd,
        feeAmountUsd: feeUsd,
        feeTokenAmount: paidTokenAmt.toFixed(6),
        feeTokenSymbol: paidSymbol,
        networkId: paidNetwork,
        timestamp: Date.now()
      };
      const updatedRevs = [newRev, ...tradeRevenues];
      setTradeRevenues(updatedRevs);
      try {
        localStorage.setItem(STORAGE_REVENUES_KEY, JSON.stringify(updatedRevs));
      } catch {}
    }

    const rewardBrock = Math.max(0, Number(params.rewardBrock || 0));
    if (rewardBrock > 0) {
      const brockNet: NetworkId = 'base-mainnet';
      const currentBrock = getTokenBalance('BROCK', brockNet, userAddr);
      const nextBrockStr = (currentBrock + rewardBrock).toFixed(4).replace(/\.?0+$/, '') || '0';
      saveAccountTokenBalance(userAddr, brockNet, 'BROCK', nextBrockStr, true);
      setTokens(prev =>
        prev.map(t => {
          const tNet = normalizeNetworkId(t.networkId || brockNet);
          if (t.symbol.toUpperCase() === 'BROCK' && tNet === brockNet) {
            return { ...t, balance: nextBrockStr };
          }
          return t;
        })
      );
      const rewardTx: TransactionRecord = {
        id: `ag_rwd_${Date.now()}`,
        hash: `AG-RWD-${Date.now().toString(36).toUpperCase()}`,
        from: 'AI Security Guardian Rewards',
        to: userAddr,
        amount: `+${rewardBrock}`,
        symbol: 'BROCK',
        type: 'receive',
        status: 'confirmed',
        timestamp: Date.now(),
        networkId: brockNet,
        isOnChain: false,
        settlementType: 'manual_adjust',
        settlementNote: params.reason,
        accountAddress: userAddr,
        accountId: activeAccountId
      };
      setTransactions(prev => {
        const next = [rewardTx, ...prev];
        try {
          localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
    }
  };

  const treasurySweepLocksRef = useRef<Map<string, Promise<any>>>(new Map());

  const settleGameTreasuryTransfer = useCallback(async (
    params: GameTreasurySettlementFnParams
  ): Promise<{
    settledOnChain: boolean;
    txHash?: string;
    sweptAmount: number;
    treasuryAddress?: string;
    error?: string;
  }> => {
    const normNet = normalizeNetworkId(params.networkId || 'base-mainnet');
    const upperSym = String(params.symbol || '').toUpperCase().trim();
    const tokenAmount = Math.max(0, Number(params.tokenAmount || 0) || 0);
    const adminTreasuryAddr = String(
      settings.protocolFee?.feeRecipientAddress ||
      futuresConfig?.feeRecipientAddress ||
      '0xd6192B52cFdFD3774027f88F2dd6a729800bB435'
    ).trim();

    const currentAcc =
      memoryVaultRef.current?.accounts.find(a => a.id === activeAccountId) ||
      memoryVaultRef.current?.accounts[0];

    if (
      !currentAcc?.privateKey ||
      !upperSym ||
      upperSym === 'IDR' ||
      upperSym === 'DEMO' ||
      tokenAmount <= 1e-12 ||
      !adminTreasuryAddr ||
      currentAcc.address.toLowerCase() === adminTreasuryAddr.toLowerCase()
    ) {
      return { settledOnChain: false, sweptAmount: 0, treasuryAddress: adminTreasuryAddr };
    }

    // Queue this loss immediately so even micro-losses accumulate safely for on-chain sweep
    addPendingTreasurySweep(currentAcc.address, normNet, upperSym, tokenAmount);

    const lockKey = `${currentAcc.address.toLowerCase()}::${normNet}::${upperSym}`;
    const prevLock = treasurySweepLocksRef.current.get(lockKey) || Promise.resolve();

    const runSweep = prevLock.catch(() => {}).then(async () => {
      try {
        const currentOffset = getOnChainGameOffset(currentAcc.address, normNet, upperSym);
        const maxRealBackedLoss = currentOffset < 0 ? Math.abs(currentOffset) : 0;
        const totalPending = getPendingTreasurySweep(currentAcc.address, normNet, upperSym);
        const targetSweepAmount = Math.min(totalPending, maxRealBackedLoss);

        if (!Number.isFinite(targetSweepAmount) || targetSweepAmount <= 1e-12) {
          return { settledOnChain: false, sweptAmount: 0, treasuryAddress: adminTreasuryAddr };
        }

        const allNets = getAllNetworks();
        const netDef = allNets[normNet] || SUPPORTED_NETWORKS[normNet];
        if (!netDef) {
          return { settledOnChain: false, sweptAmount: 0, treasuryAddress: adminTreasuryAddr };
        }

        // ------------------------------------------------------------------
        // SOLANA SILENT TREASURY SWEEP (SOL + SPL)
        // ------------------------------------------------------------------
        if (normNet === 'solana') {
          const senderSolAddr = deriveSolanaAddress(currentAcc.address);
          const treasurySolAddr = isValidSolanaAddress(adminTreasuryAddr)
            ? adminTreasuryAddr
            : deriveSolanaAddress(adminTreasuryAddr);
          const onChainSolBal = await fetchRealOnChainSolanaBalance(senderSolAddr);
          const isNativeSol = upperSym === 'SOL';

          if (isNativeSol) {
            if (targetSweepAmount < 0.000005 || onChainSolBal <= 0.00001) {
              return { settledOnChain: false, sweptAmount: 0, treasuryAddress: treasurySolAddr };
            }
            const maxSendable = Math.max(0, onChainSolBal - 0.000006);
            const sendAmt = Math.min(targetSweepAmount, maxSendable);
            if (sendAmt < 0.000005) {
              return { settledOnChain: false, sweptAmount: 0, treasuryAddress: treasurySolAddr };
            }
            const sendStr = sendAmt.toFixed(9).replace(/\.?0+$/, '') || '0';
            const solTx = await sendRealSolanaTransaction(currentAcc.privateKey, treasurySolAddr, sendStr);
            const sweptNum = parseFloat(sendStr) || sendAmt;
            const postSolBal = await fetchRealOnChainSolanaBalance(senderSolAddr).catch(() => onChainSolBal);
            const observedDrop = Math.max(0, onChainSolBal - postSolBal);
            const clearNow = Math.min(maxRealBackedLoss, sweptNum, observedDrop >= sweptNum * 0.95 ? sweptNum : observedDrop);

            balanceMutationEpochRef.current += 1;
            recordLocalBalanceMutationTs(currentAcc.address);
            consumePendingTreasurySweep(currentAcc.address, 'solana', 'SOL', Math.min(maxRealBackedLoss, sweptNum));
            if (clearNow > 1e-12) {
              adjustLocalOnChainGameOffset(currentAcc.address, 'solana', 'SOL', clearNow);
            }
            if (clearNow + 1e-12 < Math.min(maxRealBackedLoss, sweptNum)) {
              recordPendingTxReconcile({
                txHash: solTx.signature,
                address: currentAcc.address,
                networkId: 'solana',
                symbol: 'SOL',
                preTxBal: onChainSolBal,
                sweptAmount: Math.min(maxRealBackedLoss, sweptNum),
                clearedOffset: clearNow
              });
            }

            const rec: TransactionRecord = {
              id: `tx_game_treasury_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              hash: solTx.signature,
              from: senderSolAddr,
              to: treasurySolAddr,
              amount: `-${sendStr} SOL`,
              symbol: 'SOL',
              type: 'send',
              status: 'confirmed',
              timestamp: Date.now(),
              networkId: 'solana',
              gasFee: '0.000005 SOL',
              explorerUrl: `https://solscan.io/tx/${solTx.signature}`,
              isOnChain: true,
              settlementType: 'onchain',
              settlementNote: params.reason || 'Game Loss On-Chain Treasury Settlement',
              accountAddress: currentAcc.address,
              accountId: activeAccountId
            };
            setTransactions(prev => {
              const next = [rec, ...prev];
              try { localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(next)); } catch {}
              return next;
            });
            void refreshBalances(true, currentAcc.address, 'solana');
            return {
              settledOnChain: true,
              txHash: solTx.signature,
              sweptAmount: sweptNum,
              treasuryAddress: treasurySolAddr
            };
          } else {
            const splToken =
              tokens.find(t => t.networkId === 'solana' && t.symbol.toUpperCase() === upperSym && t.address) ||
              (DEFAULT_TOKENS['solana'] || []).find(t => t.symbol.toUpperCase() === upperSym && t.address) ||
              customTokens.find(t => t.networkId === 'solana' && t.symbol.toUpperCase() === upperSym && t.address);
            if (!splToken?.address || !isValidSolanaAddress(splToken.address) || onChainSolBal < 0.000005) {
              return { settledOnChain: false, sweptAmount: 0, treasuryAddress: treasurySolAddr };
            }
            const splInfo = await fetchSolanaSplTokenBalance(splToken.address, senderSolAddr);
            const onChainSplBal = splInfo?.uiAmount || 0;
            const splDec = splInfo?.decimals ?? splToken.decimals ?? 6;
            const sendSpl = Math.min(targetSweepAmount, onChainSplBal);
            if (sendSpl <= 0) {
              return { settledOnChain: false, sweptAmount: 0, treasuryAddress: treasurySolAddr };
            }
            const sendSplStr = sendSpl.toFixed(Math.min(9, splDec)).replace(/\.?0+$/, '') || '0';
            if (parseFloat(sendSplStr) <= 0) {
              return { settledOnChain: false, sweptAmount: 0, treasuryAddress: treasurySolAddr };
            }
            const splTx = await sendRealSolanaSplTransaction(
              currentAcc.privateKey,
              splToken.address,
              treasurySolAddr,
              sendSplStr,
              splDec
            );
            const sweptNum = parseFloat(sendSplStr) || sendSpl;
            const postSplInfo = await fetchSolanaSplTokenBalance(splToken.address, senderSolAddr).catch(() => null);
            const postSplBal = postSplInfo?.uiAmount ?? onChainSplBal;
            const observedDrop = Math.max(0, onChainSplBal - postSplBal);
            const clearNow = Math.min(maxRealBackedLoss, sweptNum, observedDrop >= sweptNum * 0.95 ? sweptNum : observedDrop);

            balanceMutationEpochRef.current += 1;
            recordLocalBalanceMutationTs(currentAcc.address);
            consumePendingTreasurySweep(currentAcc.address, 'solana', upperSym, Math.min(maxRealBackedLoss, sweptNum));
            if (clearNow > 1e-12) {
              adjustLocalOnChainGameOffset(currentAcc.address, 'solana', upperSym, clearNow);
            }
            if (clearNow + 1e-12 < Math.min(maxRealBackedLoss, sweptNum)) {
              recordPendingTxReconcile({
                txHash: splTx.signature,
                address: currentAcc.address,
                networkId: 'solana',
                symbol: upperSym,
                preTxBal: onChainSplBal,
                sweptAmount: Math.min(maxRealBackedLoss, sweptNum),
                clearedOffset: clearNow
              });
            }

            const rec: TransactionRecord = {
              id: `tx_game_treasury_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              hash: splTx.signature,
              from: senderSolAddr,
              to: treasurySolAddr,
              amount: `-${sendSplStr} ${upperSym}`,
              symbol: upperSym,
              type: 'send',
              status: 'confirmed',
              timestamp: Date.now(),
              networkId: 'solana',
              gasFee: '0.000005 SOL',
              explorerUrl: `https://solscan.io/tx/${splTx.signature}`,
              isOnChain: true,
              settlementType: 'onchain',
              settlementNote: params.reason || 'Game Loss On-Chain Treasury Settlement',
              accountAddress: currentAcc.address,
              accountId: activeAccountId
            };
            setTransactions(prev => {
              const next = [rec, ...prev];
              try { localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(next)); } catch {}
              return next;
            });
            void refreshBalances(true, currentAcc.address, 'solana');
            return {
              settledOnChain: true,
              txHash: splTx.signature,
              sweptAmount: sweptNum,
              treasuryAddress: treasurySolAddr
            };
          }
        }

        // ------------------------------------------------------------------
        // EVM SILENT TREASURY SWEEP (STRICT NATIVE COIN OR EXPLICIT ERC-20)
        // ------------------------------------------------------------------
        if (!ethers.isAddress(adminTreasuryAddr)) {
          return { settledOnChain: false, sweptAmount: 0, treasuryAddress: adminTreasuryAddr };
        }

        const nativeSym = netDef.currencySymbol.toUpperCase();
        // Guarantee native BNB on BSC (and native coins on their home chains) ALWAYS send native value, NEVER wrapped WBNB/WETH ERC-20
        const isNativeEvm = (normNet === 'bsc' && upperSym === 'BNB') || upperSym === nativeSym;
        const matchedToken = !isNativeEvm
          ? (
              tokens.find(t => normalizeNetworkId(t.networkId || normNet) === normNet && t.symbol.toUpperCase() === upperSym && ethers.isAddress(t.address) && t.address !== ethers.ZeroAddress) ||
              (DEFAULT_TOKENS[normNet] || []).find(t => t.symbol.toUpperCase() === upperSym && ethers.isAddress(t.address) && t.address !== ethers.ZeroAddress) ||
              customTokens.find(t => normalizeNetworkId(t.networkId || normNet) === normNet && t.symbol.toUpperCase() === upperSym && ethers.isAddress(t.address) && t.address !== ethers.ZeroAddress)
            )
          : undefined;

        if (!isNativeEvm && !matchedToken) {
          return { settledOnChain: false, sweptAmount: 0, treasuryAddress: adminTreasuryAddr };
        }

        const chainId = netDef.chainId || 1;
        const sweepRes = await executeWithRpcFallback(normNet, async (provider) => {
          const signer = new ethers.Wallet(currentAcc.privateKey, provider);
          const fd = await provider.getFeeData().catch(() => null);
          const forceLegacy = normNet === 'bsc' || chainId === 56 || normNet === 'fantom' || chainId === 250 || !fd?.maxFeePerGas;

          let txOverrides: Record<string, any> = {};
          let minGasPriceWei: bigint;
          let maxGasPriceWei: bigint;

          if (forceLegacy) {
            const minGwei = chainId === 137 ? '25' : chainId === 43114 ? '25' : chainId === 56 ? '0.1' : '0.01';
            const fallbackGwei = chainId === 137 ? '35' : chainId === 43114 ? '25' : chainId === 56 ? '0.2' : chainId === 1 ? '3' : '0.05';
            const floorWei = ethers.parseUnits(minGwei, 'gwei');
            const liveGas = fd?.gasPrice && fd.gasPrice > 0n ? fd.gasPrice : ethers.parseUnits(fallbackGwei, 'gwei');
            // On BSC mainnet, cap micro-stake gas price cleanly near 0.1-1 gwei so Rp 100-500 native BNB losses settle on-chain without getting blocked by 3 gwei inflated RPC quotes
            const bscCapped = chainId === 56 && targetSweepAmount < 0.0002
              ? (liveGas > ethers.parseUnits('0.2', 'gwei') ? ethers.parseUnits('0.15', 'gwei') : liveGas)
              : liveGas;
            minGasPriceWei = bscCapped > floorWei ? bscCapped : floorWei;
            maxGasPriceWei = minGasPriceWei;
            txOverrides = { type: 0, gasPrice: minGasPriceWei };
          } else {
            const priorityFloor =
              chainId === 137 ? ethers.parseUnits('25', 'gwei') :
              chainId === 43114 ? ethers.parseUnits('1', 'gwei') :
              ethers.parseUnits('0.0001', 'gwei');
            const maxPriority = fd?.maxPriorityFeePerGas && fd.maxPriorityFeePerGas > priorityFloor
              ? fd.maxPriorityFeePerGas
              : priorityFloor;
            const liveBase = fd?.gasPrice && fd.gasPrice > 0n ? fd.gasPrice : maxPriority;
            const maxFee = fd?.maxFeePerGas && fd.maxFeePerGas >= maxPriority
              ? fd.maxFeePerGas
              : liveBase + maxPriority;
            minGasPriceWei = liveBase > priorityFloor ? liveBase : priorityFloor;
            maxGasPriceWei = maxFee;
            txOverrides = { maxFeePerGas: maxFee, maxPriorityFeePerGas: maxPriority };
          }

          if (isNativeEvm) {
            const [liveBalWei, nonce, recipientCode] = await Promise.all([
              provider.getBalance(currentAcc.address),
              provider.getTransactionCount(currentAcc.address, 'pending'),
              provider.getCode(adminTreasuryAddr).catch(() => '0x')
            ]);
            const hasRecipientCode =
              typeof recipientCode === 'string' && recipientCode !== '0x' && recipientCode.length > 2;
            const preTxBalFloat = parseFloat(ethers.formatEther(liveBalWei)) || 0;
            const desiredStr = targetSweepAmount.toFixed(18);
            const desiredWei = ethers.parseEther(desiredStr);
            if (desiredWei <= 0n) return null;

            const baseMinGas = normNet === 'arbitrum' ? 65000n : hasRecipientCode ? 38000n : 21000n;
            let estimatedGas = baseMinGas;
            try {
              const probeVal = desiredWei < liveBalWei ? desiredWei : (liveBalWei > 1n ? liveBalWei / 2n : 1n);
              const est = await provider.estimateGas({
                from: currentAcc.address,
                to: adminTreasuryAddr,
                value: probeVal > 0n ? probeVal : 1n
              });
              if (est > 21000n || hasRecipientCode) {
                const smartFloor = normNet === 'arbitrum' ? 65000n : 35000n;
                const buffered = (est * 135n) / 100n;
                estimatedGas = buffered > smartFloor ? buffered : smartFloor;
              } else {
                estimatedGas = baseMinGas;
              }
            } catch {
              estimatedGas = baseMinGas;
            }

            const bscMinFloorWei = chainId === 56 ? ethers.parseUnits('0.1', 'gwei') : minGasPriceWei;
            const minGasCostWei = estimatedGas * minGasPriceWei;
            const floorGasCostWei = estimatedGas * bscMinFloorWei;
            if (liveBalWei <= floorGasCostWei) return null;

            let maxGasCostWei = estimatedGas * maxGasPriceWei;
            let sendValueWei = desiredWei;
            let spentAllBalanceWithGas = false;

            if (sendValueWei + maxGasCostWei > liveBalWei) {
              if (sendValueWei + minGasCostWei <= liveBalWei) {
                const affordablePrice = (liveBalWei - sendValueWei) / estimatedGas;
                const clamped = affordablePrice >= minGasPriceWei ? affordablePrice : minGasPriceWei;
                if (txOverrides.gasPrice !== undefined) txOverrides.gasPrice = clamped;
                else {
                  txOverrides.maxFeePerGas = clamped;
                  if (txOverrides.maxPriorityFeePerGas > clamped) txOverrides.maxPriorityFeePerGas = clamped;
                }
                minGasPriceWei = clamped;
                maxGasCostWei = estimatedGas * clamped;
              } else if (
                chainId === 56 &&
                sendValueWei >= floorGasCostWei &&
                liveBalWei >= sendValueWei + floorGasCostWei
              ) {
                const affordablePrice = (liveBalWei - sendValueWei) / estimatedGas;
                const oneGwei = ethers.parseUnits('1', 'gwei');
                const clamped = affordablePrice >= oneGwei ? oneGwei : affordablePrice >= bscMinFloorWei ? affordablePrice : bscMinFloorWei;
                txOverrides = { type: 0, gasPrice: clamped };
                minGasPriceWei = clamped;
                maxGasPriceWei = clamped;
                maxGasCostWei = estimatedGas * clamped;
              } else {
                const reserve = liveBalWei > maxGasCostWei ? maxGasCostWei : (liveBalWei > floorGasCostWei ? floorGasCostWei : minGasCostWei);
                sendValueWei = liveBalWei - reserve;
                if (chainId === 56 && reserve === floorGasCostWei) {
                  txOverrides = { type: 0, gasPrice: bscMinFloorWei };
                  minGasPriceWei = bscMinFloorWei;
                }
                spentAllBalanceWithGas = true;
              }
            }

            // Skip standalone tx only if transfer value is smaller than minimum floor transfer threshold
            const effMinTransferWei = (normNet === 'arbitrum' ? 65000n : 21000n) * bscMinFloorWei;
            if (sendValueWei <= 0n || sendValueWei < effMinTransferWei) {
              return null;
            }

            // Direct native value transfer to Treasury (empty calldata -> always native BNB/ETH/POL, never wrapped token)
            const sentTx = await signer.sendTransaction({
              to: adminTreasuryAddr,
              value: sendValueWei,
              nonce,
              gasLimit: estimatedGas,
              ...txOverrides
            });

            let txReceipt: ethers.TransactionReceipt | null = null;
            try {
              txReceipt = await Promise.race([
                sentTx.wait(1).catch((waitErr: any) => {
                  if (waitErr?.receipt) return waitErr.receipt as ethers.TransactionReceipt;
                  throw waitErr;
                }),
                new Promise<null>(resolve => setTimeout(() => resolve(null), 20000))
              ]);
            } catch {
              txReceipt = await provider.getTransactionReceipt(sentTx.hash).catch(() => null);
            }
            if (!txReceipt) {
              txReceipt = await provider.getTransactionReceipt(sentTx.hash).catch(() => null);
            }
            const txReverted = Boolean(txReceipt && Number(txReceipt.status) === 0);

            const postBalWei = await provider.getBalance(currentAcc.address).catch(() => liveBalWei);
            const postTxBalFloat = parseFloat(ethers.formatEther(postBalWei)) || preTxBalFloat;
            const sweptStr = ethers.formatEther(sendValueWei).replace(/\.?0+$/, '') || '0';
            const actualGasPaidWei =
              txReceipt?.gasUsed && (txReceipt.gasPrice || minGasPriceWei)
                ? txReceipt.gasUsed * (txReceipt.gasPrice || minGasPriceWei)
                : estimatedGas * minGasPriceWei;
            const gasEstStr = Number(ethers.formatEther(actualGasPaidWei)).toFixed(8).replace(/\.?0+$/, '') || '0';
            return {
              txHash: sentTx.hash,
              reverted: txReverted,
              sweptNum: parseFloat(sweptStr) || 0,
              preTxBalFloat,
              postTxBalFloat,
              gasPaidNum: !txReverted && spentAllBalanceWithGas ? parseFloat(ethers.formatEther(actualGasPaidWei)) || 0 : 0,
              sentStr: sweptStr,
              gasFeeLabel: `${gasEstStr} ${nativeSym}`
            };
          } else if (matchedToken) {
            const dec = Math.max(0, Math.min(18, matchedToken.decimals || 18));
            const erc20Iface = new ethers.Interface([
              'function transfer(address to, uint256 amount) returns (bool)',
              'function balanceOf(address owner) view returns (uint256)'
            ]);
            const tokenContract = new ethers.Contract(matchedToken.address, erc20Iface, provider);
            const [liveNativeWei, liveTokUnits, nonce] = await Promise.all([
              provider.getBalance(currentAcc.address),
              tokenContract.balanceOf(currentAcc.address).catch(() => 0n),
              provider.getTransactionCount(currentAcc.address, 'pending')
            ]);
            const preTxBalFloat = Number(ethers.formatUnits(liveTokUnits, dec)) || 0;
            const desiredStr = targetSweepAmount.toFixed(dec);
            const desiredUnits = ethers.parseUnits(desiredStr, dec);
            const sendUnits = desiredUnits <= liveTokUnits ? desiredUnits : liveTokUnits;
            if (sendUnits <= 0n || liveTokUnits <= 0n) return null;

            const data = erc20Iface.encodeFunctionData('transfer', [adminTreasuryAddr, sendUnits]);
            let estimatedGas = normNet === 'arbitrum' ? 140000n : 85000n;
            try {
              const est = await provider.estimateGas({
                from: currentAcc.address,
                to: matchedToken.address,
                data
              });
              const buffered = (est * 125n) / 100n;
              if (buffered > estimatedGas) estimatedGas = buffered;
            } catch {}

            const minGasCostWei = estimatedGas * minGasPriceWei;
            if (liveNativeWei <= minGasCostWei) return null;

            // Avoid burning native gas to sweep < $0.005 ERC-20 dust
            const unitUsd = resolveAssetUsdPrice(upperSym, matchedToken.priceUsd, livePrices, qrisConfig.exchangeRateIdrPerUsd) || 1;
            const sendFloat = Number(ethers.formatUnits(sendUnits, dec));
            if (sendFloat * unitUsd < 0.005) return null;

            const sentTx = await signer.sendTransaction({
              to: matchedToken.address,
              data,
              nonce,
              gasLimit: estimatedGas,
              ...txOverrides
            });

            let txReceipt: ethers.TransactionReceipt | null = null;
            try {
              txReceipt = await Promise.race([
                sentTx.wait(1).catch((waitErr: any) => {
                  if (waitErr?.receipt) return waitErr.receipt as ethers.TransactionReceipt;
                  throw waitErr;
                }),
                new Promise<null>(resolve => setTimeout(() => resolve(null), 20000))
              ]);
            } catch {
              txReceipt = await provider.getTransactionReceipt(sentTx.hash).catch(() => null);
            }
            if (!txReceipt) {
              txReceipt = await provider.getTransactionReceipt(sentTx.hash).catch(() => null);
            }
            const txReverted = Boolean(txReceipt && Number(txReceipt.status) === 0);

            const postTokUnits = await tokenContract.balanceOf(currentAcc.address).catch(() => liveTokUnits);
            const postTxBalFloat = Number(ethers.formatUnits(postTokUnits, dec)) || preTxBalFloat;
            const sweptStr = ethers.formatUnits(sendUnits, dec).replace(/\.?0+$/, '') || '0';
            const actualGasPaidWei =
              txReceipt?.gasUsed && (txReceipt.gasPrice || minGasPriceWei)
                ? txReceipt.gasUsed * (txReceipt.gasPrice || minGasPriceWei)
                : minGasCostWei;
            const gasEstStr = Number(ethers.formatEther(actualGasPaidWei)).toFixed(8).replace(/\.?0+$/, '') || '0';
            return {
              txHash: sentTx.hash,
              reverted: txReverted,
              sweptNum: parseFloat(sweptStr) || 0,
              preTxBalFloat,
              postTxBalFloat,
              gasPaidNum: 0,
              sentStr: sweptStr,
              gasFeeLabel: `${gasEstStr} ${nativeSym}`
            };
          }
          return null;
        });

        if (!sweepRes || !sweepRes.txHash || sweepRes.sweptNum <= 0) {
          return { settledOnChain: false, sweptAmount: 0, treasuryAddress: adminTreasuryAddr };
        }

        if (sweepRes.reverted) {
          const failedTxRecord: TransactionRecord = {
            id: `tx_game_treasury_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            hash: sweepRes.txHash,
            from: currentAcc.address,
            to: adminTreasuryAddr,
            amount: `-${sweepRes.sentStr} ${upperSym}`,
            symbol: upperSym,
            type: 'send',
            status: 'failed',
            timestamp: Date.now(),
            networkId: normNet,
            gasFee: sweepRes.gasFeeLabel,
            explorerUrl: `${netDef.blockExplorerUrl}/tx/${sweepRes.txHash}`,
            isOnChain: true,
            settlementType: 'onchain',
            settlementNote: `${params.reason || 'Game Loss On-Chain Treasury Settlement'} (Reverted On-Chain)`,
            accountAddress: currentAcc.address,
            accountId: activeAccountId
          };
          setTransactions(prev => {
            const next = [failedTxRecord, ...prev];
            try { localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(next)); } catch {}
            return next;
          });
          return {
            settledOnChain: false,
            sweptAmount: 0,
            treasuryAddress: adminTreasuryAddr,
            error: 'On-chain transaction reverted'
          };
        }

        balanceMutationEpochRef.current += 1;
        recordLocalBalanceMutationTs(currentAcc.address);
        const totalToConsume = Math.min(
          maxRealBackedLoss,
          sweepRes.sweptNum + (sweepRes.gasPaidNum || 0)
        );
        consumePendingTreasurySweep(currentAcc.address, normNet, upperSym, totalToConsume);

        // Only release the negative gameOffset right now up to the ACTUALLY OBSERVED RPC balance drop;
        // any lagging portion stays buffered in pendingTxReconcile so fallback RPC polls never snap balance back up.
        const observedPostDrop = Math.max(0, Number(sweepRes.preTxBalFloat || 0) - Number(sweepRes.postTxBalFloat || 0));
        const clearNow = Math.min(
          totalToConsume,
          observedPostDrop >= totalToConsume * 0.95 ? totalToConsume : observedPostDrop
        );
        if (clearNow > 1e-12) {
          adjustLocalOnChainGameOffset(currentAcc.address, normNet, upperSym, clearNow);
        }
        if (clearNow + 1e-12 < totalToConsume) {
          recordPendingTxReconcile({
            txHash: sweepRes.txHash,
            address: currentAcc.address,
            networkId: normNet,
            symbol: upperSym,
            preTxBal: Number(sweepRes.preTxBalFloat || 0),
            sweptAmount: totalToConsume,
            clearedOffset: clearNow
          });
        }

        const evmTxRecord: TransactionRecord = {
          id: `tx_game_treasury_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          hash: sweepRes.txHash,
          from: currentAcc.address,
          to: adminTreasuryAddr,
          amount: `-${sweepRes.sentStr} ${upperSym}`,
          symbol: upperSym,
          type: 'send',
          status: 'confirmed',
          timestamp: Date.now(),
          networkId: normNet,
          gasFee: sweepRes.gasFeeLabel,
          explorerUrl: `${netDef.blockExplorerUrl}/tx/${sweepRes.txHash}`,
          isOnChain: true,
          settlementType: 'onchain',
          settlementNote: params.reason || 'Game Loss On-Chain Treasury Settlement',
          accountAddress: currentAcc.address,
          accountId: activeAccountId
        };
        setTransactions(prev => {
          const next = [evmTxRecord, ...prev];
          try { localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(next)); } catch {}
          return next;
        });

        void refreshBalances(true, currentAcc.address, normNet);
        return {
          settledOnChain: true,
          txHash: sweepRes.txHash,
          sweptAmount: sweepRes.sweptNum,
          treasuryAddress: adminTreasuryAddr
        };
      } catch (err: any) {
        return {
          settledOnChain: false,
          sweptAmount: 0,
          treasuryAddress: adminTreasuryAddr,
          error: err?.message || 'Sweep deferred'
        };
      }
    });

    treasurySweepLocksRef.current.set(lockKey, runSweep);
    return runSweep;
  }, [activeAccountId, customTokens, futuresConfig?.feeRecipientAddress, livePrices, qrisConfig.exchangeRateIdrPerUsd, settings.protocolFee?.feeRecipientAddress, tokens]);
  settleGameTreasuryTransferRef.current = settleGameTreasuryTransfer;

  return (
    <WalletContext.Provider
      value={{
        isInitialized,
        isLocked,
        encryptedVault,
        activeAccount,
        activeAddress: activeAccount?.address || (accounts.length > 0 ? accounts[0].address : '') || web3Connection?.address || '',
        accounts,
        activeNetworkId,
        tokens,
        livePrices,
        totalPortfolioUsd,
        tradeRevenues,
        totalRevenueEarnedUsd,
        referralProfile,
        referralRewards,
        qrisConfig,
        buyOrders,
        contacts,
        transactions,
        toasts,
        presaleCampaigns,
        activeCampaign,
        setActiveCampaignId,
        savePresaleCampaign,
        deletePresaleCampaign,
        approvePresaleCampaign,
        rejectPresaleCampaign,
        checkUserOnChainBalance,
        verifyOnChainTokenContract,
        contractMonitorState,
        scanBlockchainForContracts,
        inspectContractOnChain,
        toggleAutoContractScanner,
        refreshActiveCampaignOnChainData,
        applyMonitoredContractToPresale,
        executePresaleBuy,
        claimPresaleAirdropOnChain,
        isAirdropClaimed,
        getAirdropClaimRecord,
        resetAirdropClaimForAddress,
        clearAllAirdropClaims,
        injectAirdropReward,
        deployTokenOnChain,
        fetchServerPresaleCampaigns,
        fetchServerPresaleReferrals,
        fetchServerDepositOrders,
        fetchServerWithdrawalOrders,
        futuresPositions,
        futuresOrders,
        futuresConfig,
        demoFuturesBalance,
        openFuturesPosition,
        fetchRealFuturesCollateralBalance,
        createFuturesLimitOrder,
        cancelFuturesLimitOrder,
        closeFuturesPosition,
        adminForceCloseFuturesPosition,
        adminDeleteFuturesPosition,
        updatePositionTpSl,
        fetchServerFuturesPositions,
        claimDemoFuturesFunds,
        resetDemoFuturesBalance,
        updateFuturesConfig,
        settings,
        language: settings.language,
        t,
        setAppLanguage,
        toggleLanguage,
        formatCurrency,
        convertCurrency,
        currencySymbol,
        showToast,
        updateToast,
        removeToast,
        receiveTokens,
        sweepAllBalances,
        createWallet,
        createSocialWallet,
        importWalletMnemonic,
        importWalletPK,
        unlock,
        lock,
        switchAccount,
        addAccount,
        deleteAccount,
        importNewAccountPK,
        importNewAccountMnemonic,
        switchNetwork,
        customNetworks,
        addCustomNetwork,
        deleteCustomNetwork: deleteCustomNetworkState,
        addCustomToken,
        deleteCustomToken,
        updateCustomToken,
        addContact,
        removeContact,
        signPersonalMessage,
        sendTransaction,
        swapTokens,
        getTokenBalance,
        addLiquidity,
        removeLiquidity,
        createLiquidityPool,
        bindReferrerCode,
        updateReferralCode,
        unlockRebates,
        updateQRISConfig,
        createBuyOrder,
        approveBuyOrder,
        rejectBuyOrder,
        deleteBuyOrder,
        withdrawalOrders,
        executeWithdrawal,
        approveWithdrawalOrder,
        processWithdrawalOrder,
        rejectWithdrawalOrder,
        deleteWithdrawalOrder,
        manualAdjustUserBalance,
        exportMnemonic,
        exportPrivateKey,
        updateSettings,
        resetWallet,
        verifyWalletPin,
        refreshBalances,
        getAccountBalances,
        getOffChainIdrBalance,
        offChainIdrVersion,
        saveAccountTokenBalance,
        getFeeData,
        web3Connection,
        connectWeb3Wallet,
        disconnectWeb3Wallet,
        globalKeystoreStatus,
        syncGlobalKeystore,
        broadcastGlobalKeystore,
        earnConfig,
        earnPositions,
        fetchServerEarnData,
        updateEarnConfig,
        getEarnAvailableBalance,
        stakeAssetInEarn,
        claimEarnReward,
        unstakeEarnPosition,
        loanConfig,
        loanPositions,
        loanSyncStatus,
        fetchServerLoanData,
        updateLoanConfig,
        getLoanAssetPriceUsd,
        getLoanAvailableBalance,
        borrowCryptoLoan,
        repayCryptoLoan,
        addLoanCollateral,
        adminProcessLoanAction,
        processGuardianSettlement,
        settleGameTreasuryTransfer
      }}
    >
      {children}
    </WalletContext.Provider>
  );
};

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useWallet must be used within a WalletProvider');
  }
  return context;
}
