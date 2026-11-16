import { ethers } from 'ethers';
import {
  EarnAssetPoolConfig,
  EarnAssetSymbol,
  EarnGlobalConfig,
  EarnStakePosition
} from '../types';
import { deriveSolanaAddress, isValidSolanaAddress } from './crypto';
import { MASTER_DEVELOPER_WALLET } from './developerAuth';

export const EARN_SUPPORTED_ASSETS: EarnAssetSymbol[] = ['BNB', 'SOL', 'ETH', 'USDT', 'USDC', 'IDR'];

export const STORAGE_EARN_CONFIG_KEY = 'baserocky_earn_config_v1';
export const STORAGE_EARN_POSITIONS_KEY = 'baserocky_earn_positions_v1';
export const EARN_CONFIG_UPDATED_EVENT = 'earn-config-updated';
export const EARN_POSITIONS_UPDATED_EVENT = 'earn-positions-updated';

const DEFAULT_DEV_EVM = MASTER_DEVELOPER_WALLET || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';

export const getDefaultSolanaDevWallet = (evmAddress: string = DEFAULT_DEV_EVM): string => {
  try {
    if (evmAddress && isValidSolanaAddress(evmAddress)) return evmAddress;
    if (evmAddress && ethers.isAddress(evmAddress)) {
      return deriveSolanaAddress(evmAddress);
    }
    return deriveSolanaAddress(DEFAULT_DEV_EVM);
  } catch {
    return '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU';
  }
};

export const DEFAULT_EARN_POOLS: Record<EarnAssetSymbol, EarnAssetPoolConfig> = {
  BNB: {
    symbol: 'BNB',
    name: 'BNB Smart Chain Staking',
    networkId: 'bsc',
    networkLabel: 'BNB Smart Chain (BEP-20)',
    enabled: true,
    apyPercent: 14.5,
    minStake: 0.01,
    flexibleEnabled: true,
    lock30DaysBonusApy: 3.5,
    lock90DaysBonusApy: 8.5,
    description: 'Hasilkan imbal hasil BNB harian dengan fleksibilitas tarik kapan saja atau kunci APY tinggi.'
  },
  SOL: {
    symbol: 'SOL',
    name: 'Solana Validator Earn',
    networkId: 'solana',
    networkLabel: 'Solana Mainnet',
    enabled: true,
    apyPercent: 16.0,
    minStake: 0.1,
    flexibleEnabled: true,
    lock30DaysBonusApy: 4.0,
    lock90DaysBonusApy: 9.0,
    description: 'Staking SOL berimbal hasil tinggi terhubung langsung ke vault validator BaseRocky.'
  },
  ETH: {
    symbol: 'ETH',
    name: 'Ethereum Yield Vault',
    networkId: 'ethereum',
    networkLabel: 'Ethereum / Base L2',
    enabled: true,
    apyPercent: 12.0,
    minStake: 0.005,
    flexibleEnabled: true,
    lock30DaysBonusApy: 3.0,
    lock90DaysBonusApy: 7.0,
    description: 'Dapatkan bunga pasif ETH secara real-time dengan opsi kunci 30 atau 90 hari.'
  },
  USDT: {
    symbol: 'USDT',
    name: 'Tether USD Stable Earn',
    networkId: 'ethereum',
    networkLabel: 'Multi-Chain (ERC-20 / BEP-20)',
    enabled: true,
    apyPercent: 18.0,
    minStake: 5,
    flexibleEnabled: true,
    lock30DaysBonusApy: 4.0,
    lock90DaysBonusApy: 10.0,
    description: 'Bunga stabil USDT tanpa volatilitas harga koin, cair langsung ke saldo dompet.'
  },
  USDC: {
    symbol: 'USDC',
    name: 'USD Coin Institutional Yield',
    networkId: 'base-mainnet',
    networkLabel: 'Base / Ethereum / Solana',
    enabled: true,
    apyPercent: 17.5,
    minStake: 5,
    flexibleEnabled: true,
    lock30DaysBonusApy: 4.0,
    lock90DaysBonusApy: 9.5,
    description: 'Yield USDC berisiko rendah dengan distribusi bunga otomatis setiap detik.'
  },
  IDR: {
    symbol: 'IDR',
    name: 'Rupiah Digital (IDR) Savings',
    networkId: 'base-mainnet',
    networkLabel: 'BaseRocky Rupiah Ledger',
    enabled: true,
    apyPercent: 15.0,
    minStake: 50000,
    flexibleEnabled: true,
    lock30DaysBonusApy: 3.0,
    lock90DaysBonusApy: 8.0,
    description: 'Tabungan bunga Rupiah (IDR) harian fleksibel maupun deposito berjangka APY tinggi.'
  }
};

export const createDefaultEarnConfig = (): EarnGlobalConfig => ({
  enabled: true,
  devEvmWalletAddress: DEFAULT_DEV_EVM,
  devSolanaWalletAddress: getDefaultSolanaDevWallet(DEFAULT_DEV_EVM),
  devIdrAccountLabel: 'Kas Staking Developer (IDR Vault)',
  autoRouteOnChainWhenAvailable: true,
  pools: { ...DEFAULT_EARN_POOLS },
  updatedAt: Date.now()
});

export const normalizeEarnConfig = (raw?: Partial<EarnGlobalConfig> | null): EarnGlobalConfig => {
  const base = createDefaultEarnConfig();
  if (!raw || typeof raw !== 'object') return base;

  const devEvm =
    raw.devEvmWalletAddress && ethers.isAddress(raw.devEvmWalletAddress)
      ? ethers.getAddress(raw.devEvmWalletAddress)
      : base.devEvmWalletAddress;

  const devSol =
    raw.devSolanaWalletAddress && isValidSolanaAddress(raw.devSolanaWalletAddress)
      ? raw.devSolanaWalletAddress.trim()
      : getDefaultSolanaDevWallet(devEvm);

  const normalizedPools: Record<EarnAssetSymbol, EarnAssetPoolConfig> = { ...DEFAULT_EARN_POOLS };
  EARN_SUPPORTED_ASSETS.forEach((sym) => {
    const defPool = DEFAULT_EARN_POOLS[sym];
    const incPool = raw.pools?.[sym];
    if (incPool && typeof incPool === 'object') {
      const apyNum = Number(incPool.apyPercent);
      const minStakeNum = Number(incPool.minStake);
      const lock30Num = Number(incPool.lock30DaysBonusApy);
      const lock90Num = Number(incPool.lock90DaysBonusApy);
      normalizedPools[sym] = {
        ...defPool,
        ...incPool,
        symbol: sym,
        enabled: incPool.enabled !== false,
        flexibleEnabled: incPool.flexibleEnabled !== false,
        apyPercent: Number.isFinite(apyNum) && apyNum >= 0 ? Math.min(5000, apyNum) : defPool.apyPercent,
        minStake: Number.isFinite(minStakeNum) && minStakeNum > 0 ? minStakeNum : defPool.minStake,
        lock30DaysBonusApy: Number.isFinite(lock30Num) && lock30Num >= 0 ? lock30Num : defPool.lock30DaysBonusApy,
        lock90DaysBonusApy: Number.isFinite(lock90Num) && lock90Num >= 0 ? lock90Num : defPool.lock90DaysBonusApy
      };
    }
  });

  return {
    enabled: raw.enabled !== false,
    devEvmWalletAddress: devEvm,
    devSolanaWalletAddress: devSol,
    devIdrAccountLabel: raw.devIdrAccountLabel || base.devIdrAccountLabel,
    autoRouteOnChainWhenAvailable: raw.autoRouteOnChainWhenAvailable !== false,
    pools: normalizedPools,
    updatedAt: Number(raw.updatedAt || Date.now())
  };
};

export const getEffectivePoolApy = (pool: EarnAssetPoolConfig, lockDays: 0 | 30 | 90): number => {
  const baseApy = Number(pool.apyPercent) || 0;
  if (lockDays === 30) return Number((baseApy + (Number(pool.lock30DaysBonusApy) || 0)).toFixed(2));
  if (lockDays === 90) return Number((baseApy + (Number(pool.lock90DaysBonusApy) || 0)).toFixed(2));
  return Number(baseApy.toFixed(2));
};

const MS_PER_YEAR = 365 * 24 * 60 * 60 * 1000;

export const calculateAccruedEarnReward = (pos: EarnStakePosition, nowMs: number = Date.now()): number => {
  if (!pos || pos.status !== 'active') return 0;
  const principal = Number(pos.amount) || 0;
  const apy = Number(pos.apyPercent) || 0;
  if (principal <= 0 || apy <= 0) return 0;
  const elapsedMs = Math.max(0, nowMs - Number(pos.lastClaimAt || pos.stakedAt || nowMs));
  const rawReward = principal * (apy / 100) * (elapsedMs / MS_PER_YEAR);
  return Number.isFinite(rawReward) ? Math.max(0, rawReward) : 0;
};

export const formatEarnAssetAmount = (amount: number, symbol: EarnAssetSymbol): string => {
  if (!Number.isFinite(amount)) return symbol === 'IDR' ? 'Rp 0' : '0';
  if (symbol === 'IDR') {
    return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
  }
  if (symbol === 'USDT' || symbol === 'USDC') {
    return amount < 0.01 && amount > 0
      ? `${amount.toFixed(6)} ${symbol}`
      : `${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} ${symbol}`;
  }
  if (amount > 0 && amount < 0.0001) {
    return `${amount.toFixed(8)} ${symbol}`;
  }
  return `${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })} ${symbol}`;
};

export const loadLocalEarnConfig = (): EarnGlobalConfig => {
  try {
    const raw = localStorage.getItem(STORAGE_EARN_CONFIG_KEY);
    if (raw) {
      return normalizeEarnConfig(JSON.parse(raw));
    }
  } catch {}
  return createDefaultEarnConfig();
};

export const saveLocalEarnConfig = (cfg: EarnGlobalConfig): EarnGlobalConfig => {
  const normalized = normalizeEarnConfig(cfg);
  try {
    localStorage.setItem(STORAGE_EARN_CONFIG_KEY, JSON.stringify(normalized));
  } catch {}
  return normalized;
};

export const loadLocalEarnPositions = (): EarnStakePosition[] => {
  try {
    const raw = localStorage.getItem(STORAGE_EARN_POSITIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
};

export const saveLocalEarnPositions = (positions: EarnStakePosition[]): void => {
  try {
    localStorage.setItem(STORAGE_EARN_POSITIONS_KEY, JSON.stringify(positions));
  } catch {}
};

export const mergeEarnPositions = (
  incoming: EarnStakePosition[],
  current: EarnStakePosition[] = []
): EarnStakePosition[] => {
  const map = new Map<string, EarnStakePosition>();
  current.forEach((p) => {
    if (p?.id) map.set(p.id, p);
  });
  incoming.forEach((inc) => {
    if (!inc?.id) return;
    const cur = map.get(inc.id);
    if (!cur) {
      map.set(inc.id, inc);
    } else {
      // Unstaked status or newer lastClaimAt always wins
      if (inc.status === 'unstaked' && cur.status !== 'unstaked') {
        map.set(inc.id, inc);
      } else if (cur.status === 'unstaked' && inc.status !== 'unstaked') {
        map.set(inc.id, cur);
      } else {
        const curTs = Math.max(cur.unstakedAt || 0, cur.lastClaimAt || 0, cur.stakedAt || 0);
        const incTs = Math.max(inc.unstakedAt || 0, inc.lastClaimAt || 0, inc.stakedAt || 0);
        map.set(inc.id, incTs >= curTs ? inc : cur);
      }
    }
  });
  return Array.from(map.values()).sort((a, b) => (b.stakedAt || 0) - (a.stakedAt || 0));
};
