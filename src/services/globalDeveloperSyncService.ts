import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, onSnapshot, setDoc, getDoc } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  QRISMerchantConfig,
  ProtocolFeeConfig,
  FuturesConfig,
  PresaleCampaign,
  DAppItem,
  Token,
  SystemFeatureFlags,
  BotDevFeeConfig,
  FuturesMarketPair,
  BuyOrderRecord,
  WithdrawalOrderRecord,
  SlotEngineConfig
} from '../types';
import { safeSavePresaleCampaignsToStorage } from './imageCompressor';

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
let db: any = null;
try {
  db = getFirestore(app);
} catch (e) {
  console.warn('[Global Dev Sync] Firestore init warning:', e);
}

export interface GlobalDeveloperControlPayload {
  systemFeatures?: SystemFeatureFlags;
  qrisConfig?: QRISMerchantConfig;
  protocolFee?: ProtocolFeeConfig;
  futuresConfig?: FuturesConfig;
  hideDeveloperMode?: boolean;
  masterDeveloperPin?: string;
  priceOverrides?: Record<string, { priceUsd: number; change24h: number }>;
  presaleCampaigns?: PresaleCampaign[];
  activeCampaignId?: string;
  customTokens?: Token[];
  customDApps?: DAppItem[];
  botDevFeeConfig?: BotDevFeeConfig;
  customFuturesPairs?: FuturesMarketPair[];
  depositOrders?: BuyOrderRecord[];
  withdrawalOrders?: WithdrawalOrderRecord[];
  accountBalances?: Record<string, any>;
  tokenCreationFees?: Record<string, any>;
  slotEngineConfig?: SlotEngineConfig;
  updatedAt?: number;
  lastUpdatedBy?: string;
}

const STORAGE_SETTINGS_KEY = 'baserocky_settings_v2';
const STORAGE_SYSTEM_FEATURES_KEY = 'baserocky_system_features_v1';
const STORAGE_QRIS_KEY = 'baserocky_qris_config_v2';
const STORAGE_PROTOCOL_FEE_KEY = 'baserocky_protocol_fee_v2';
const STORAGE_FUTURES_CONFIG_KEY = 'baserocky_futures_config_v2';
const STORAGE_CUSTOM_PRICES_KEY = 'baserocky_custom_token_prices';
const STORAGE_PRESALE_CAMPAIGNS_KEY = 'baserocky_presale_campaigns_v2';
export const STORAGE_ACTIVE_PRESALE_ID_KEY = 'baserocky_active_presale_campaign_id';
const STORAGE_CUSTOM_DAPPS_KEY = 'baserocky_custom_dapps';
const STORAGE_CUSTOM_TOKENS_KEY = 'baserocky_custom_tokens';
const STORAGE_BOT_DEV_FEE_KEY = 'baserocky_bot_dev_fee_v1';
const STORAGE_CUSTOM_FUTURES_PAIRS_KEY = 'baserocky_custom_futures_pairs_v1';
const STORAGE_BUY_ORDERS_KEY = 'baserocky_buy_orders';
const STORAGE_WITHDRAW_ORDERS_KEY = 'baserocky_withdraw_orders';
const STORAGE_BALANCES_KEY = 'baserocky_account_balances_v2';
export const STORAGE_TOKEN_CREATION_FEES_KEY = 'baserocky_token_creation_fees_v1';
export const TOKEN_CREATION_FEES_UPDATED_EVENT = 'token_creation_fees_updated';

// Robust JSON parser that handles balanced braces and ignores corrupted trailing text from LiteSpeed/cPanel
export const robustJsonParse = (raw: string): any => {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    let depth = 0;
    let inString = false;
    let escape = false;
    let startIdx = -1;
    for (let i = 0; i < trimmed.length; i++) {
      const char = trimmed[i];
      if (escape) { escape = false; continue; }
      if (char === '\\') { escape = true; continue; }
      if (char === '"' && !escape) { inString = !inString; continue; }
      if (!inString) {
        if (char === '{' || char === '[') {
          if (depth === 0) startIdx = i;
          depth++;
        } else if (char === '}' || char === ']') {
          depth--;
          if (depth === 0 && startIdx !== -1) {
            const candidate = trimmed.substring(startIdx, i + 1);
            try {
              return JSON.parse(candidate);
            } catch {}
          }
        }
      }
    }
  }
  return null;
};

export const subscribeToDeveloperControl = (
  onUpdate: (data: GlobalDeveloperControlPayload) => void
): (() => void) => {
  let unsubscribeFirestore = () => {};
  let unsubscribePresale = () => {};
  let unsubscribeDApps = () => {};
  let unsubscribeTokens = () => {};
  let unsubscribeBotConfig = () => {};
  let unsubscribeFuturesPairs = () => {};
  let unsubscribeDepositOrders = () => {};
  let unsubscribeWithdrawalOrders = () => {};
  let unsubscribeBalances = () => {};
  let unsubscribeQris = () => {};
  let unsubscribeSystemFeatures = () => {};
  let unsubscribeTokenFees = () => {};
  let unsubscribeProtocolFee = () => {};

  // 1. Firebase Firestore Real-Time Listeners across all devices & domains (baserocky.com, APK, web)
  if (db) {
    try {
      // Main developer_control document
      const docRef = doc(db, 'system_config', 'developer_control');
      unsubscribeFirestore = onSnapshot(
        docRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data() as GlobalDeveloperControlPayload;
            if (data) {
              if (data.systemFeatures) {
                localStorage.setItem(STORAGE_SYSTEM_FEATURES_KEY, JSON.stringify(data.systemFeatures));
                window.dispatchEvent(new CustomEvent('system-features-updated', { detail: data.systemFeatures }));
              }
              if (data.qrisConfig) {
                localStorage.setItem(STORAGE_QRIS_KEY, JSON.stringify(data.qrisConfig));
              }
              if (data.protocolFee) {
                localStorage.setItem(STORAGE_PROTOCOL_FEE_KEY, JSON.stringify(data.protocolFee));
              }
              if (data.futuresConfig) {
                localStorage.setItem(STORAGE_FUTURES_CONFIG_KEY, JSON.stringify(data.futuresConfig));
              }
              if (data.priceOverrides) {
                localStorage.setItem(STORAGE_CUSTOM_PRICES_KEY, JSON.stringify(data.priceOverrides));
              }
              if (data.presaleCampaigns && Array.isArray(data.presaleCampaigns) && data.presaleCampaigns.length > 0) {
                safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, data.presaleCampaigns);
              }
              if (data.activeCampaignId) {
                localStorage.setItem(STORAGE_ACTIVE_PRESALE_ID_KEY, data.activeCampaignId);
                window.dispatchEvent(new CustomEvent('active-campaign-updated', { detail: data.activeCampaignId }));
              }
              if (data.customDApps && Array.isArray(data.customDApps)) {
                localStorage.setItem(STORAGE_CUSTOM_DAPPS_KEY, JSON.stringify(data.customDApps));
                window.dispatchEvent(new CustomEvent('custom-dapps-updated', { detail: data.customDApps }));
              }
              if (data.customTokens && Array.isArray(data.customTokens)) {
                localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, JSON.stringify(data.customTokens));
                window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: data.customTokens }));
              }
              if (data.botDevFeeConfig) {
                localStorage.setItem(STORAGE_BOT_DEV_FEE_KEY, JSON.stringify(data.botDevFeeConfig));
                window.dispatchEvent(new CustomEvent('bot-dev-fee-updated', { detail: data.botDevFeeConfig }));
              }
              if (data.customFuturesPairs && Array.isArray(data.customFuturesPairs)) {
                localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY, JSON.stringify(data.customFuturesPairs));
                window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: data.customFuturesPairs }));
              }
              if (data.depositOrders && Array.isArray(data.depositOrders)) {
                localStorage.setItem(STORAGE_BUY_ORDERS_KEY, JSON.stringify(data.depositOrders));
                window.dispatchEvent(new CustomEvent('deposit-orders-updated', { detail: data.depositOrders }));
              }
              if (data.withdrawalOrders && Array.isArray(data.withdrawalOrders)) {
                localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(data.withdrawalOrders));
                window.dispatchEvent(new CustomEvent('withdrawal-orders-updated', { detail: data.withdrawalOrders }));
              }
              if (data.tokenCreationFees && typeof data.tokenCreationFees === 'object') {
                localStorage.setItem(STORAGE_TOKEN_CREATION_FEES_KEY, JSON.stringify(data.tokenCreationFees));
                window.dispatchEvent(new CustomEvent(TOKEN_CREATION_FEES_UPDATED_EVENT, { detail: data.tokenCreationFees }));
              }
              onUpdate(data);
            }
          }
        },
        (err) => {
          console.warn('[Global Dev Sync] Firestore onSnapshot error:', err);
        }
      );

      // Dedicated listener for presale campaigns
      const presaleDocRef = doc(db, 'system_config', 'presale_campaigns');
      unsubscribePresale = onSnapshot(
        presaleDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const pData = snapshot.data();
            if (pData && Array.isArray(pData.campaigns) && pData.campaigns.length > 0) {
              safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, pData.campaigns);
              if (pData.activeCampaignId) {
                localStorage.setItem(STORAGE_ACTIVE_PRESALE_ID_KEY, pData.activeCampaignId);
                window.dispatchEvent(new CustomEvent('active-campaign-updated', { detail: pData.activeCampaignId }));
              }
              onUpdate({
                presaleCampaigns: pData.campaigns,
                activeCampaignId: pData.activeCampaignId || undefined,
                updatedAt: pData.updatedAt
              });
            }
          }
        },
        (err) => console.warn('[Global Dev Sync] Presale snapshot error:', err)
      );

      // Dedicated listener for DApps
      const dappsDocRef = doc(db, 'system_config', 'dapps');
      unsubscribeDApps = onSnapshot(
        dappsDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const dData = snapshot.data();
            if (dData && Array.isArray(dData.dapps)) {
              localStorage.setItem(STORAGE_CUSTOM_DAPPS_KEY, JSON.stringify(dData.dapps));
              window.dispatchEvent(new CustomEvent('custom-dapps-updated', { detail: dData.dapps }));
              onUpdate({ customDApps: dData.dapps, updatedAt: dData.updatedAt });
            }
          }
        },
        (err) => console.warn('[Global Dev Sync] DApps snapshot error:', err)
      );

      // Dedicated listener for Custom Tokens
      const tokensDocRef = doc(db, 'system_config', 'custom_tokens');
      unsubscribeTokens = onSnapshot(
        tokensDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const tData = snapshot.data();
            if (tData && Array.isArray(tData.tokens)) {
              localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, JSON.stringify(tData.tokens));
              window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: tData.tokens }));
              onUpdate({ customTokens: tData.tokens, updatedAt: tData.updatedAt });
            }
          }
        },
        (err) => console.warn('[Global Dev Sync] Custom tokens snapshot error:', err)
      );

      // Dedicated listener for Bot Dev Fee Config
      const botDocRef = doc(db, 'system_config', 'bot_config');
      unsubscribeBotConfig = onSnapshot(
        botDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const bData = snapshot.data() as BotDevFeeConfig;
            if (bData && typeof bData.feePercent === 'number') {
              localStorage.setItem(STORAGE_BOT_DEV_FEE_KEY, JSON.stringify(bData));
              window.dispatchEvent(new CustomEvent('bot-dev-fee-updated', { detail: bData }));
              onUpdate({ botDevFeeConfig: bData });
            }
          }
        },
        (err) => console.warn('[Global Dev Sync] Bot config snapshot error:', err)
      );

      // Dedicated listener for Custom Futures Pairs
      const pairsDocRef = doc(db, 'system_config', 'futures_pairs');
      unsubscribeFuturesPairs = onSnapshot(
        pairsDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const fpData = snapshot.data();
            if (fpData && Array.isArray(fpData.pairs)) {
              localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY, JSON.stringify(fpData.pairs));
              window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: fpData.pairs }));
              onUpdate({ customFuturesPairs: fpData.pairs, updatedAt: fpData.updatedAt });
            }
          }
        },
        (err) => console.warn('[Global Dev Sync] Futures pairs snapshot error:', err)
      );

      // Dedicated listener for Deposit Orders
      const depDocRef = doc(db, 'system_config', 'deposit_orders');
      unsubscribeDepositOrders = onSnapshot(
        depDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const depData = snapshot.data();
            if (depData && Array.isArray(depData.orders)) {
              localStorage.setItem(STORAGE_BUY_ORDERS_KEY, JSON.stringify(depData.orders));
              window.dispatchEvent(new CustomEvent('deposit-orders-updated', { detail: depData.orders }));
              onUpdate({ depositOrders: depData.orders, updatedAt: depData.updatedAt });
            }
          }
        },
        (err) => console.warn('[Global Dev Sync] Deposit orders snapshot error:', err)
      );

      // Dedicated listener for Withdrawal Orders
      const wdDocRef = doc(db, 'system_config', 'withdrawal_orders');
      unsubscribeWithdrawalOrders = onSnapshot(
        wdDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const wdData = snapshot.data();
            if (wdData && Array.isArray(wdData.orders)) {
              localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(wdData.orders));
              window.dispatchEvent(new CustomEvent('withdrawal-orders-updated', { detail: wdData.orders }));
              onUpdate({ withdrawalOrders: wdData.orders, updatedAt: wdData.updatedAt });
            }
          }
        },
        (err) => console.warn('[Global Dev Sync] Withdrawal orders snapshot error:', err)
      );

      // Dedicated listener for Manual Ledger Balances
      const balDocRef = doc(db, 'system_config', 'account_balances');
      unsubscribeBalances = onSnapshot(
        balDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const balData = snapshot.data();
            if (balData && balData.balances && typeof balData.balances === 'object') {
              const currentRaw = localStorage.getItem(STORAGE_BALANCES_KEY);
              let currentParsed: any = {};
              try { if (currentRaw) currentParsed = JSON.parse(currentRaw); } catch {}
              const merged = { ...currentParsed, ...balData.balances };
              localStorage.setItem(STORAGE_BALANCES_KEY, JSON.stringify(merged));
              window.dispatchEvent(new CustomEvent('baserocky_balances_updated', { detail: { balances: merged } }));
              onUpdate({ accountBalances: merged, updatedAt: balData.updatedAt });
            }
          }
        },
        (err) => console.warn('[Global Dev Sync] Balances snapshot error:', err)
      );

      // Dedicated listener for QRIS / Deposit Gateway configuration
      const qrisDocRef = doc(db, 'system_config', 'qris');
      unsubscribeQris = onSnapshot(
        qrisDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const qData = snapshot.data() as QRISMerchantConfig;
            if (qData && qData.merchantName) {
              localStorage.setItem(STORAGE_QRIS_KEY, JSON.stringify(qData));
              onUpdate({ qrisConfig: qData, updatedAt: (qData as any).updatedAt || Date.now() });
            }
          }
        },
        (err) => console.warn('[Global Dev Sync] QRIS snapshot error:', err)
      );

      // Dedicated listener for System Features (Deposit, Withdraw, Maintenance Toggles)
      const featDocRef = doc(db, 'system_config', 'system_features');
      unsubscribeSystemFeatures = onSnapshot(
        featDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const fData = snapshot.data();
            if (fData && (fData.features || fData.depositEnabled !== undefined)) {
              const feat = (fData.features || fData) as SystemFeatureFlags;
              localStorage.setItem(STORAGE_SYSTEM_FEATURES_KEY, JSON.stringify(feat));
              onUpdate({ systemFeatures: feat, updatedAt: fData.updatedAt || Date.now() });
            }
          }
        },
        (err) => console.warn('[Global Dev Sync] System Features snapshot error:', err)
      );

      // Dedicated listener for Token Creation Fees
      const feesDocRef = doc(db, 'system_config', 'token_creation_fees');
      unsubscribeTokenFees = onSnapshot(
        feesDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const fData = snapshot.data();
            const fees = fData?.fees || fData?.tokenCreationFees;
            if (fees && typeof fees === 'object') {
              localStorage.setItem(STORAGE_TOKEN_CREATION_FEES_KEY, JSON.stringify(fees));
              window.dispatchEvent(new CustomEvent(TOKEN_CREATION_FEES_UPDATED_EVENT, { detail: fees }));
              onUpdate({ tokenCreationFees: fees, updatedAt: fData.updatedAt || Date.now() });
            }
          }
        },
        (err) => console.warn('[Global Dev Sync] Token fees snapshot error:', err)
      );

      // Dedicated listener for Protocol Fee & Monetization
      const feeDocRef = doc(db, 'system_config', 'protocol_fee');
      unsubscribeProtocolFee = onSnapshot(
        feeDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const pData = snapshot.data();
            const fee = pData?.protocolFee || pData?.fee;
            if (fee && typeof fee === 'object') {
              localStorage.setItem(STORAGE_PROTOCOL_FEE_KEY, JSON.stringify(fee));
              window.dispatchEvent(new CustomEvent('protocol-fee-updated', { detail: fee }));
              onUpdate({ protocolFee: fee, updatedAt: pData?.updatedAt || Date.now() });
            }
          }
        },
        (err) => console.warn('[Global Dev Sync] Protocol Fee snapshot error:', err)
      );
    } catch (e) {
      console.warn('[Global Dev Sync] Firestore subscription error:', e);
    }
  }

  // 2. Window Custom Event for immediate local reactive sync
  const handleLocalEvent = (event: Event) => {
    const customEvt = event as CustomEvent<GlobalDeveloperControlPayload>;
    if (customEvt.detail) {
      onUpdate(customEvt.detail);
    }
  };

  window.addEventListener('developer-control-synced', handleLocalEvent);

  const safeParseJson = robustJsonParse;

  // 3. Fallback polling from backend API and Firestore document
  const pollServerAndFirestore = async () => {
    const isMobileOrigin = typeof window !== 'undefined' && (
      window.location.origin.includes('localhost') ||
      window.location.origin.includes('capacitor') ||
      window.location.protocol === 'file:'
    );

    // Check if the user has locally modified Developer Control settings on this device
    const lastLocalDevChange = Number(localStorage.getItem('baserocky_dev_control_local_timestamp_v1') || 0);

    // Endpoints to check for live server configuration across PHP (LiteSpeed), Express, and baserocky.com
    const endpointsToTry: string[] = [];
    if (isMobileOrigin) {
      endpointsToTry.push('https://baserocky.com/api/config.php');
      endpointsToTry.push('https://baserocky.com/api/config.json');
    }
    endpointsToTry.push('/api/config');
    endpointsToTry.push('/api/config.json');
    endpointsToTry.push('/api/config.php');
    if (!isMobileOrigin) {
      endpointsToTry.push('https://baserocky.com/api/config.php');
      endpointsToTry.push('https://baserocky.com/api/config.json');
    }

    for (const url of endpointsToTry) {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (res.ok) {
          const text = await res.text();
          const data = safeParseJson(text);
          if (data && (data.success || data.qrisConfig || data.systemFeatures || data.campaigns || data.accountBalances)) {
            const incomingUpdatedAt = Number(data.updatedAt || 0);

            // Guard: If incoming server data is strictly older than what this device just edited locally, do not overwrite local fresh state
            if (incomingUpdatedAt > 0 && lastLocalDevChange > 0 && incomingUpdatedAt < lastLocalDevChange) {
              continue;
            }

            if (data.systemFeatures) {
              localStorage.setItem(STORAGE_SYSTEM_FEATURES_KEY, JSON.stringify(data.systemFeatures));
              window.dispatchEvent(new CustomEvent('system-features-updated', { detail: data.systemFeatures }));
            }
            if (data.qrisConfig) {
              localStorage.setItem(STORAGE_QRIS_KEY, JSON.stringify(data.qrisConfig));
              window.dispatchEvent(new CustomEvent('qris-config-updated', { detail: data.qrisConfig }));
            }
            if (data.protocolFee) {
              localStorage.setItem(STORAGE_PROTOCOL_FEE_KEY, JSON.stringify(data.protocolFee));
              try {
                const rawSettings = localStorage.getItem(STORAGE_SETTINGS_KEY);
                const parsedSettings = rawSettings ? JSON.parse(rawSettings) : {};
                parsedSettings.protocolFee = { ...parsedSettings.protocolFee, ...data.protocolFee };
                localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(parsedSettings));
              } catch {}
              window.dispatchEvent(new CustomEvent('baserocky-protocol-fee-updated', { detail: data.protocolFee }));
            }
            if (data.futuresConfig) {
              localStorage.setItem(STORAGE_FUTURES_CONFIG_KEY, JSON.stringify(data.futuresConfig));
              window.dispatchEvent(new CustomEvent('futures-config-updated', { detail: data.futuresConfig }));
            }
            if (data.priceOverrides) {
              localStorage.setItem(STORAGE_CUSTOM_PRICES_KEY, JSON.stringify(data.priceOverrides));
            }
            const campaigns = data.campaigns || data.presaleCampaigns;
            let localCampaignList: any[] = [];
            try {
              const rawLocal = localStorage.getItem(STORAGE_PRESALE_CAMPAIGNS_KEY);
              if (rawLocal) localCampaignList = JSON.parse(rawLocal);
            } catch {}

            const defaultIds = ['campaign_baserocky_stage1', 'campaign_kong_token', 'campaign_hash_token'];
            const isIncomingDefaultOnly = Array.isArray(campaigns) && campaigns.length === 3 && campaigns.every((c: any) => defaultIds.includes(c.id));
            const hasLocalPresaleCustomizations = localCampaignList.length > 0 && (
              localCampaignList.length !== 3 ||
              localCampaignList.some((c: any) => !defaultIds.includes(c.id)) ||
              localStorage.getItem('baserocky_presale_customized_v1') === 'true' ||
              lastLocalDevChange > 0
            );

            if (Array.isArray(campaigns) && campaigns.length > 0) {
              if (!hasLocalPresaleCustomizations || !isIncomingDefaultOnly || (incomingUpdatedAt > 0 && incomingUpdatedAt >= lastLocalDevChange)) {
                safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, campaigns);
                window.dispatchEvent(new CustomEvent('baserocky-presale-campaigns-updated', { detail: campaigns }));
              }
            }
            if (data.activeCampaignId && typeof data.activeCampaignId === 'string') {
              localStorage.setItem(STORAGE_ACTIVE_PRESALE_ID_KEY, data.activeCampaignId);
              window.dispatchEvent(new CustomEvent('active-campaign-updated', { detail: data.activeCampaignId }));
            }
            if (Array.isArray(data.customDApps) && data.customDApps.length > 0) {
              localStorage.setItem(STORAGE_CUSTOM_DAPPS_KEY, JSON.stringify(data.customDApps));
              window.dispatchEvent(new CustomEvent('custom-dapps-updated', { detail: data.customDApps }));
            }
            if (Array.isArray(data.customTokens) && data.customTokens.length > 0) {
              localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, JSON.stringify(data.customTokens));
              window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: data.customTokens }));
            }
            if (Array.isArray(data.customFuturesPairs)) {
              localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY, JSON.stringify(data.customFuturesPairs));
              localStorage.setItem('baserocky_custom_futures_pairs_v1', JSON.stringify(data.customFuturesPairs));
              window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: data.customFuturesPairs }));
            }
            if (data.accountBalances && typeof data.accountBalances === 'object') {
              const currentRaw = localStorage.getItem(STORAGE_BALANCES_KEY);
              let currentParsed: any = {};
              try { if (currentRaw) currentParsed = JSON.parse(currentRaw); } catch {}
              const merged = { ...currentParsed, ...data.accountBalances };
              localStorage.setItem(STORAGE_BALANCES_KEY, JSON.stringify(merged));
              window.dispatchEvent(new CustomEvent('baserocky_balances_updated', { detail: { balances: merged } }));
            }
            if (data.tokenCreationFees && typeof data.tokenCreationFees === 'object') {
              localStorage.setItem(STORAGE_TOKEN_CREATION_FEES_KEY, JSON.stringify(data.tokenCreationFees));
              window.dispatchEvent(new CustomEvent(TOKEN_CREATION_FEES_UPDATED_EVENT, { detail: data.tokenCreationFees }));
            }
            onUpdate({
              systemFeatures: data.systemFeatures,
              qrisConfig: data.qrisConfig,
              protocolFee: data.protocolFee,
              futuresConfig: data.futuresConfig,
              priceOverrides: data.priceOverrides,
              presaleCampaigns: Array.isArray(campaigns) && campaigns.length > 0 ? (hasLocalPresaleCustomizations && isIncomingDefaultOnly ? localCampaignList : campaigns) : undefined,
              activeCampaignId: (data.activeCampaignId && typeof data.activeCampaignId === 'string' && !hasLocalPresaleCustomizations) ? data.activeCampaignId : undefined,
              customDApps: data.customDApps,
              customTokens: data.customTokens,
              customFuturesPairs: data.customFuturesPairs,
              accountBalances: data.accountBalances,
              tokenCreationFees: data.tokenCreationFees,
              masterDeveloperPin: data.masterDeveloperPin,
              hideDeveloperMode: data.hideDeveloperMode,
              updatedAt: data.updatedAt
            });
            break; // Successfully loaded latest config
          }
        }
      } catch {
        // try next endpoint
      }
    }

    // Direct Firestore fetch (crucial for newly installed or updated APKs)
    if (db) {
      try {
        const [
          snap,
          presaleSnap,
          dappsSnap,
          tokensSnap,
          botSnap,
          pairsSnap,
          depSnap,
          wdSnap,
          balSnap,
          qrisSnap,
          featSnap,
          tokenFeesSnap,
          protoFeeSnap,
          futConfigSnap
        ] = await Promise.all([
          getDoc(doc(db, 'system_config', 'developer_control')),
          getDoc(doc(db, 'system_config', 'presale_campaigns')),
          getDoc(doc(db, 'system_config', 'dapps')),
          getDoc(doc(db, 'system_config', 'custom_tokens')),
          getDoc(doc(db, 'system_config', 'bot_config')),
          getDoc(doc(db, 'system_config', 'futures_pairs')),
          getDoc(doc(db, 'system_config', 'deposit_orders')),
          getDoc(doc(db, 'system_config', 'withdrawal_orders')),
          getDoc(doc(db, 'system_config', 'account_balances')),
          getDoc(doc(db, 'system_config', 'qris')),
          getDoc(doc(db, 'system_config', 'system_features')),
          getDoc(doc(db, 'system_config', 'token_creation_fees')),
          getDoc(doc(db, 'system_config', 'protocol_fee')),
          getDoc(doc(db, 'system_config', 'futures_config'))
        ]);
        if (snap.exists()) {
          const data = snap.data() as GlobalDeveloperControlPayload;
          if (data) {
            onUpdate(data);
          }
        }
        if (presaleSnap.exists()) {
          const pData = presaleSnap.data();
          if (pData && Array.isArray(pData.campaigns) && pData.campaigns.length > 0) {
            safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, pData.campaigns);
            if (pData.activeCampaignId && typeof pData.activeCampaignId === 'string') {
              localStorage.setItem(STORAGE_ACTIVE_PRESALE_ID_KEY, pData.activeCampaignId);
              window.dispatchEvent(new CustomEvent('active-campaign-updated', { detail: pData.activeCampaignId }));
            }
            onUpdate({
              presaleCampaigns: pData.campaigns,
              activeCampaignId: pData.activeCampaignId || undefined,
              updatedAt: pData.updatedAt
            });
          }
        }
        if (dappsSnap.exists()) {
          const dData = dappsSnap.data();
          if (dData && Array.isArray(dData.dapps)) {
            localStorage.setItem(STORAGE_CUSTOM_DAPPS_KEY, JSON.stringify(dData.dapps));
            window.dispatchEvent(new CustomEvent('custom-dapps-updated', { detail: dData.dapps }));
            onUpdate({ customDApps: dData.dapps, updatedAt: dData.updatedAt });
          }
        }
        if (tokensSnap.exists()) {
          const tData = tokensSnap.data();
          if (tData && Array.isArray(tData.tokens)) {
            localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, JSON.stringify(tData.tokens));
            window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: tData.tokens }));
            onUpdate({ customTokens: tData.tokens, updatedAt: tData.updatedAt });
          }
        }
        if (botSnap.exists()) {
          const bData = botSnap.data() as BotDevFeeConfig;
          if (bData && typeof bData.feePercent === 'number') {
            localStorage.setItem(STORAGE_BOT_DEV_FEE_KEY, JSON.stringify(bData));
            window.dispatchEvent(new CustomEvent('bot-dev-fee-updated', { detail: bData }));
            onUpdate({ botDevFeeConfig: bData });
          }
        }
        if (pairsSnap.exists()) {
          const fpData = pairsSnap.data();
          if (fpData && Array.isArray(fpData.pairs)) {
            localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY, JSON.stringify(fpData.pairs));
            window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: fpData.pairs }));
            onUpdate({ customFuturesPairs: fpData.pairs, updatedAt: fpData.updatedAt });
          }
        }
        if (depSnap.exists()) {
          const depData = depSnap.data();
          if (depData && Array.isArray(depData.orders)) {
            localStorage.setItem(STORAGE_BUY_ORDERS_KEY, JSON.stringify(depData.orders));
            window.dispatchEvent(new CustomEvent('deposit-orders-updated', { detail: depData.orders }));
            onUpdate({ depositOrders: depData.orders, updatedAt: depData.updatedAt });
          }
        }
        if (wdSnap.exists()) {
          const wdData = wdSnap.data();
          if (wdData && Array.isArray(wdData.orders)) {
            localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(wdData.orders));
            window.dispatchEvent(new CustomEvent('withdrawal-orders-updated', { detail: wdData.orders }));
            onUpdate({ withdrawalOrders: wdData.orders, updatedAt: wdData.updatedAt });
          }
        }
        if (balSnap.exists()) {
          const balData = balSnap.data();
          if (balData && balData.balances && typeof balData.balances === 'object') {
            const currentRaw = localStorage.getItem(STORAGE_BALANCES_KEY);
            let currentParsed: any = {};
            try { if (currentRaw) currentParsed = JSON.parse(currentRaw); } catch {}
            const merged = { ...currentParsed, ...balData.balances };
            localStorage.setItem(STORAGE_BALANCES_KEY, JSON.stringify(merged));
            window.dispatchEvent(new CustomEvent('baserocky_balances_updated', { detail: { balances: merged } }));
            onUpdate({ accountBalances: merged, updatedAt: balData.updatedAt });
          }
        }
        if (qrisSnap.exists()) {
          const qData = qrisSnap.data() as QRISMerchantConfig;
          if (qData && qData.merchantName) {
            localStorage.setItem(STORAGE_QRIS_KEY, JSON.stringify(qData));
            onUpdate({ qrisConfig: qData, updatedAt: (qData as any).updatedAt || Date.now() });
          }
        }
        if (featSnap.exists()) {
          const fData = featSnap.data();
          if (fData && (fData.features || fData.depositEnabled !== undefined)) {
            const feat = (fData.features || fData) as SystemFeatureFlags;
            localStorage.setItem(STORAGE_SYSTEM_FEATURES_KEY, JSON.stringify(feat));
            onUpdate({ systemFeatures: feat, updatedAt: fData.updatedAt || Date.now() });
          }
        }
        if (tokenFeesSnap.exists()) {
          const tfData = tokenFeesSnap.data();
          const fees = tfData?.fees || tfData?.tokenCreationFees;
          if (fees && typeof fees === 'object') {
            localStorage.setItem(STORAGE_TOKEN_CREATION_FEES_KEY, JSON.stringify(fees));
            window.dispatchEvent(new CustomEvent(TOKEN_CREATION_FEES_UPDATED_EVENT, { detail: fees }));
            onUpdate({ tokenCreationFees: fees, updatedAt: tfData.updatedAt || Date.now() });
          }
        }
        if (protoFeeSnap && protoFeeSnap.exists()) {
          const pfData = protoFeeSnap.data();
          const fee = pfData?.protocolFee || pfData?.fee;
          if (fee && typeof fee === 'object') {
            localStorage.setItem(STORAGE_PROTOCOL_FEE_KEY, JSON.stringify(fee));
            window.dispatchEvent(new CustomEvent('protocol-fee-updated', { detail: fee }));
            onUpdate({ protocolFee: fee, updatedAt: pfData.updatedAt || Date.now() });
          }
        }
        if (futConfigSnap && futConfigSnap.exists()) {
          const futData = futConfigSnap.data();
          const cfg = futData?.futuresConfig || futData;
          if (cfg && typeof cfg === 'object') {
            localStorage.setItem(STORAGE_FUTURES_CONFIG_KEY, JSON.stringify(cfg));
            onUpdate({ futuresConfig: cfg, updatedAt: futData.updatedAt || Date.now() });
          }
        }
      } catch (err) {
        // quiet fallback
      }
    }
  };

  pollServerAndFirestore();
  const intervalId = setInterval(pollServerAndFirestore, 3000);

  return () => {
    unsubscribeFirestore();
    unsubscribePresale();
    unsubscribeDApps();
    unsubscribeTokens();
    unsubscribeBotConfig();
    unsubscribeFuturesPairs();
    unsubscribeDepositOrders();
    unsubscribeWithdrawalOrders();
    unsubscribeBalances();
    unsubscribeQris();
    unsubscribeSystemFeatures();
    unsubscribeTokenFees();
    unsubscribeProtocolFee();
    window.removeEventListener('developer-control-synced', handleLocalEvent);
    clearInterval(intervalId);
  };
};

export const broadcastDeveloperControlGlobally = async (
  payload: GlobalDeveloperControlPayload
): Promise<void> => {
  const fullPayload: GlobalDeveloperControlPayload = {
    ...payload,
    updatedAt: Date.now()
  };

  // 1. Instantly persist to localStorage so current device and local UI update with 0ms latency
  try {
    localStorage.setItem('baserocky_dev_control_local_timestamp_v1', Date.now().toString());

    if (payload.systemFeatures) {
      localStorage.setItem(STORAGE_SYSTEM_FEATURES_KEY, JSON.stringify(payload.systemFeatures));
      try {
        const rawSettings = localStorage.getItem(STORAGE_SETTINGS_KEY);
        const parsedSettings = rawSettings ? JSON.parse(rawSettings) : {};
        parsedSettings.systemFeatures = { ...parsedSettings.systemFeatures, ...payload.systemFeatures };
        localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(parsedSettings));
      } catch {}
    }
    if (payload.qrisConfig) {
      localStorage.setItem(STORAGE_QRIS_KEY, JSON.stringify(payload.qrisConfig));
    }
    if (payload.protocolFee) {
      localStorage.setItem(STORAGE_PROTOCOL_FEE_KEY, JSON.stringify(payload.protocolFee));
      try {
        const rawSettings = localStorage.getItem(STORAGE_SETTINGS_KEY);
        const parsedSettings = rawSettings ? JSON.parse(rawSettings) : {};
        parsedSettings.protocolFee = { ...parsedSettings.protocolFee, ...payload.protocolFee };
        localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(parsedSettings));
      } catch {}
    }
    if (payload.futuresConfig) {
      localStorage.setItem(STORAGE_FUTURES_CONFIG_KEY, JSON.stringify(payload.futuresConfig));
    }
    if (payload.priceOverrides) {
      localStorage.setItem(STORAGE_CUSTOM_PRICES_KEY, JSON.stringify(payload.priceOverrides));
    }
    if (payload.presaleCampaigns && Array.isArray(payload.presaleCampaigns)) {
      safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, payload.presaleCampaigns);
    }
    if (payload.activeCampaignId) {
      localStorage.setItem(STORAGE_ACTIVE_PRESALE_ID_KEY, payload.activeCampaignId);
      window.dispatchEvent(new CustomEvent('active-campaign-updated', { detail: payload.activeCampaignId }));
    }
    if (payload.customDApps && Array.isArray(payload.customDApps)) {
      localStorage.setItem(STORAGE_CUSTOM_DAPPS_KEY, JSON.stringify(payload.customDApps));
      window.dispatchEvent(new CustomEvent('custom-dapps-updated', { detail: payload.customDApps }));
    }
    if (payload.customTokens && Array.isArray(payload.customTokens)) {
      localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, JSON.stringify(payload.customTokens));
      window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: payload.customTokens }));
    }
    if (payload.botDevFeeConfig) {
      localStorage.setItem(STORAGE_BOT_DEV_FEE_KEY, JSON.stringify(payload.botDevFeeConfig));
      window.dispatchEvent(new CustomEvent('bot-dev-fee-updated', { detail: payload.botDevFeeConfig }));
    }
    if (payload.customFuturesPairs && Array.isArray(payload.customFuturesPairs)) {
      localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY, JSON.stringify(payload.customFuturesPairs));
      window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: payload.customFuturesPairs }));
    }
    if (payload.depositOrders && Array.isArray(payload.depositOrders)) {
      localStorage.setItem(STORAGE_BUY_ORDERS_KEY, JSON.stringify(payload.depositOrders));
      window.dispatchEvent(new CustomEvent('deposit-orders-updated', { detail: payload.depositOrders }));
    }
    if (payload.withdrawalOrders && Array.isArray(payload.withdrawalOrders)) {
      localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(payload.withdrawalOrders));
      window.dispatchEvent(new CustomEvent('withdrawal-orders-updated', { detail: payload.withdrawalOrders }));
    }
    if (payload.tokenCreationFees && typeof payload.tokenCreationFees === 'object') {
      localStorage.setItem(STORAGE_TOKEN_CREATION_FEES_KEY, JSON.stringify(payload.tokenCreationFees));
      window.dispatchEvent(new CustomEvent(TOKEN_CREATION_FEES_UPDATED_EVENT, { detail: payload.tokenCreationFees }));
    }
    window.dispatchEvent(new CustomEvent('developer-control-synced', { detail: fullPayload }));
  } catch {}

  const syncTasks: Promise<any>[] = [];

  // Helper for fast, reliable fetch with 8000ms timeout
  const fastFetch = (url: string, options: RequestInit = {}) => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 8000) : null;
    return fetch(url, {
      ...options,
      signal: controller ? controller.signal : undefined
    }).finally(() => {
      if (timeoutId) clearTimeout(timeoutId);
    }).catch(() => null);
  };

  // 2. Parallel Save to PHP and Express Server REST APIs
  const restPromise = (async () => {
    try {
      const postRequests: Promise<any>[] = [];

      // Save to PHP backend on LiteSpeed (baserocky.com)
      const jsonPayload = JSON.stringify(fullPayload);

      // Save to PHP backend on LiteSpeed (baserocky.com)
      postRequests.push(
        fastFetch('/api/config.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: jsonPayload
        })
      );

      // Always push to baserocky.com directly so APKs and external devices receive it instantly
      postRequests.push(
        fastFetch('https://baserocky.com/api/config.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: jsonPayload
        })
      );

      // Form URL-encoded fallback for maximum server compatibility
      const formBody = new URLSearchParams();
      formBody.append('data', jsonPayload);
      postRequests.push(
        fastFetch('https://baserocky.com/api/config.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: formBody.toString()
        })
      );

      if (payload.presaleCampaigns && Array.isArray(payload.presaleCampaigns)) {
        postRequests.push(
          fastFetch('https://baserocky.com/api/presale.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              campaigns: payload.presaleCampaigns,
              activeCampaignId: payload.activeCampaignId
            })
          })
        );
      }

      // Express Server REST endpoints
      if (payload.systemFeatures || payload.qrisConfig || payload.protocolFee || payload.futuresConfig || payload.masterDeveloperPin || payload.presaleCampaigns || payload.customFuturesPairs || payload.customTokens || payload.tokenCreationFees || typeof payload.hideDeveloperMode === 'boolean') {
        postRequests.push(
          fetch('/api/admin/config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemFeatures: payload.systemFeatures,
              qrisConfig: payload.qrisConfig,
              protocolFee: payload.protocolFee,
              futuresConfig: payload.futuresConfig,
              masterDeveloperPin: payload.masterDeveloperPin,
              hideDeveloperMode: payload.hideDeveloperMode,
              presaleCampaigns: payload.presaleCampaigns,
              customFuturesPairs: payload.customFuturesPairs,
              customTokens: payload.customTokens,
              tokenCreationFees: payload.tokenCreationFees
            })
          }).catch(() => {})
        );
      }

      if (payload.tokenCreationFees && typeof payload.tokenCreationFees === 'object') {
        postRequests.push(
          fetch('/api/admin/token-creation-fees', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tokenCreationFees: payload.tokenCreationFees })
          }).catch(() => {})
        );
      }

      if (payload.customFuturesPairs && Array.isArray(payload.customFuturesPairs)) {
        postRequests.push(
          fetch('/api/admin/futures-pairs/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pairs: payload.customFuturesPairs })
          }).catch(() => {})
        );
      }

      if (payload.systemFeatures?.p2pVerifiedMerchants && Array.isArray(payload.systemFeatures.p2pVerifiedMerchants)) {
        for (const m of payload.systemFeatures.p2pVerifiedMerchants) {
          postRequests.push(
            fetch('/api/p2p/merchants', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(m)
            }).catch(() => {})
          );
        }
      }

      if (payload.presaleCampaigns && Array.isArray(payload.presaleCampaigns)) {
        postRequests.push(
          fetch('/api/admin/presale/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ campaigns: payload.presaleCampaigns, activeCampaignId: payload.activeCampaignId })
          }).catch(() => {})
        );
      }

      if (payload.activeCampaignId) {
        postRequests.push(
          fetch('/api/admin/presale/active', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ campaignId: payload.activeCampaignId })
          }).catch(() => {})
        );
      }

      if (payload.customDApps && Array.isArray(payload.customDApps)) {
        postRequests.push(
          fetch('/api/admin/dapps/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ dapps: payload.customDApps })
          }).catch(() => {})
        );
      }

      if (payload.customTokens && Array.isArray(payload.customTokens)) {
        postRequests.push(
          fetch('/api/admin/custom-tokens/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tokens: payload.customTokens })
          }).catch(() => {})
        );
      }

      if (payload.botDevFeeConfig) {
        postRequests.push(
          fetch('/api/admin/bot-config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ botDevFeeConfig: payload.botDevFeeConfig })
          }).catch(() => {})
        );
      }

      if (payload.customFuturesPairs && Array.isArray(payload.customFuturesPairs)) {
        postRequests.push(
          fetch('/api/admin/futures-pairs/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pairs: payload.customFuturesPairs })
          }).catch(() => {})
        );
      }

      if (payload.depositOrders && Array.isArray(payload.depositOrders)) {
        postRequests.push(
          fetch('/api/admin/deposits/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orders: payload.depositOrders })
          }).catch(() => {})
        );
      }

      if (payload.withdrawalOrders && Array.isArray(payload.withdrawalOrders)) {
        postRequests.push(
          fetch('/api/admin/withdrawals/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orders: payload.withdrawalOrders })
          }).catch(() => {})
        );
      }

      if (payload.accountBalances && typeof payload.accountBalances === 'object') {
        postRequests.push(
          fetch('/api/admin/balances/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ balances: payload.accountBalances })
          }).catch(() => {})
        );
      }

      if (payload.qrisConfig) {
        postRequests.push(
          fetch('/api/admin/qris/config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ qrisConfig: payload.qrisConfig })
          }).catch(() => {})
        );
      }

      if (payload.futuresConfig) {
        postRequests.push(
          fetch('/api/admin/futures/config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ futuresConfig: payload.futuresConfig })
          }).catch(() => {})
        );
      }

      await Promise.allSettled(postRequests);
    } catch (e) {
      console.warn('[Global Dev Sync] Server REST save failed:', e);
    }
  })();
  syncTasks.push(restPromise);

  // 3. Parallel Save to Firestore (Real-time Cloud Push to all external APKs & devices)
  if (db) {
    const firestorePromise = (async () => {
      try {
        const docRef = doc(db, 'system_config', 'developer_control');
        const setDocPromise = setDoc(docRef, fullPayload, { merge: true });

        const secondaryPromises: Promise<any>[] = [setDocPromise];

        if (payload.protocolFee) {
          const feeRef = doc(db, 'system_config', 'protocol_fee');
          secondaryPromises.push(setDoc(feeRef, {
            protocolFee: payload.protocolFee,
            fee: payload.protocolFee,
            updatedAt: Date.now()
          }, { merge: true }));
        }

        if (payload.futuresConfig) {
          const futRef = doc(db, 'system_config', 'futures_config');
          secondaryPromises.push(setDoc(futRef, {
            futuresConfig: payload.futuresConfig,
            updatedAt: Date.now()
          }, { merge: true }));
        }

        if (payload.qrisConfig) {
          const qrisRef = doc(db, 'system_config', 'qris');
          secondaryPromises.push(setDoc(qrisRef, {
            ...payload.qrisConfig,
            updatedAt: Date.now()
          }, { merge: true }));
        }

        if (payload.systemFeatures) {
          const featRef = doc(db, 'system_config', 'system_features');
          secondaryPromises.push(setDoc(featRef, {
            features: payload.systemFeatures,
            updatedAt: Date.now()
          }, { merge: true }));
        }

        if (payload.presaleCampaigns && Array.isArray(payload.presaleCampaigns)) {
          const presaleRef = doc(db, 'system_config', 'presale_campaigns');
          secondaryPromises.push(setDoc(presaleRef, {
            campaigns: payload.presaleCampaigns,
            ...(payload.activeCampaignId ? { activeCampaignId: payload.activeCampaignId } : {}),
            updatedAt: Date.now()
          }, { merge: true }));
        }

        if (payload.customDApps && Array.isArray(payload.customDApps)) {
          const dappsRef = doc(db, 'system_config', 'dapps');
          secondaryPromises.push(setDoc(dappsRef, {
            dapps: payload.customDApps,
            updatedAt: Date.now()
          }, { merge: true }));
        }

        if (payload.customTokens && Array.isArray(payload.customTokens)) {
          const tokensRef = doc(db, 'system_config', 'custom_tokens');
          secondaryPromises.push(setDoc(tokensRef, {
            tokens: payload.customTokens,
            updatedAt: Date.now()
          }, { merge: true }));
        }

        if (payload.botDevFeeConfig) {
          const botRef = doc(db, 'system_config', 'bot_config');
          secondaryPromises.push(setDoc(botRef, {
            ...payload.botDevFeeConfig,
            updatedAt: Date.now()
          }, { merge: true }));
        }

        if (payload.customFuturesPairs && Array.isArray(payload.customFuturesPairs)) {
          const fpRef = doc(db, 'system_config', 'futures_pairs');
          secondaryPromises.push(setDoc(fpRef, {
            pairs: payload.customFuturesPairs,
            updatedAt: Date.now()
          }, { merge: true }));
        }

        if (payload.depositOrders && Array.isArray(payload.depositOrders)) {
          const depRef = doc(db, 'system_config', 'deposit_orders');
          secondaryPromises.push(setDoc(depRef, {
            orders: payload.depositOrders,
            updatedAt: Date.now()
          }, { merge: true }));
        }

        if (payload.withdrawalOrders && Array.isArray(payload.withdrawalOrders)) {
          const wdRef = doc(db, 'system_config', 'withdrawal_orders');
          secondaryPromises.push(setDoc(wdRef, {
            orders: payload.withdrawalOrders,
            updatedAt: Date.now()
          }, { merge: true }));
        }

        if (payload.accountBalances && typeof payload.accountBalances === 'object') {
          const balRef = doc(db, 'system_config', 'account_balances');
          secondaryPromises.push(setDoc(balRef, {
            balances: payload.accountBalances,
            updatedAt: Date.now()
          }, { merge: true }));
        }

        if (payload.tokenCreationFees && typeof payload.tokenCreationFees === 'object') {
          const feesRef = doc(db, 'system_config', 'token_creation_fees');
          secondaryPromises.push(setDoc(feesRef, {
            fees: payload.tokenCreationFees,
            tokenCreationFees: payload.tokenCreationFees,
            updatedAt: Date.now()
          }, { merge: true }));
        }

        await Promise.allSettled(secondaryPromises);
      } catch (e) {
        console.warn('[Global Dev Sync] Firestore save failed:', e);
      }
    })();
    syncTasks.push(firestorePromise);
  }

  // 4. Ultra-responsive timeout race (max 250ms): UI responds instantaneously, while cloud/network sync continues in background
  await Promise.race([
    Promise.allSettled(syncTasks),
    new Promise((resolve) => setTimeout(resolve, 250))
  ]);
};

export const globalDeveloperSyncService = {
  broadcastUpdate: broadcastDeveloperControlGlobally,
  subscribe: subscribeToDeveloperControl
};
