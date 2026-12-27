import { ethers } from 'ethers';
import {
  LoanBorrowAssetConfig,
  LoanBorrowSymbol,
  LoanCollateralAssetConfig,
  LoanCollateralSymbol,
  LoanGlobalConfig,
  LoanPositionRecord,
  LoanTermDays
} from '../types';
import { deriveSolanaAddress, isValidSolanaAddress } from './crypto';
import { MASTER_DEVELOPER_WALLET } from './developerAuth';

export const LOAN_COLLATERAL_ASSETS: LoanCollateralSymbol[] = ['BTC', 'ETH', 'BNB', 'SOL', 'BROCK', 'USDT', 'USDC', 'IDR'];
export const LOAN_BORROW_ASSETS: LoanBorrowSymbol[] = ['USDT', 'USDC', 'IDR'];
export const LOAN_TERM_OPTIONS: LoanTermDays[] = [7, 14, 30, 90];

export const STORAGE_LOAN_CONFIG_KEY = 'baserocky_loan_config_v1';
export const STORAGE_LOAN_POSITIONS_KEY = 'baserocky_loan_positions_v1';
export const LOAN_CONFIG_UPDATED_EVENT = 'loan-config-updated';
export const LOAN_POSITIONS_UPDATED_EVENT = 'loan-positions-updated';

const DEFAULT_DEV_EVM = MASTER_DEVELOPER_WALLET || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';

const getDefaultSolanaLoanWallet = (evmAddress: string = DEFAULT_DEV_EVM): string => {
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

export const DEFAULT_LOAN_BORROW_ASSETS: Record<LoanBorrowSymbol, LoanBorrowAssetConfig> = {
  USDT: {
    symbol: 'USDT',
    name: 'Tether USD (USDT)',
    networkId: 'ethereum',
    enabled: true,
    aprPercent: 9.5,
    minBorrow: 5,
    maxBorrow: 250000,
    description: 'Pinjaman likuiditas USDT cepat dengan bunga tahunan kompetitif.'
  },
  USDC: {
    symbol: 'USDC',
    name: 'USD Coin (USDC)',
    networkId: 'base-mainnet',
    enabled: true,
    aprPercent: 8.8,
    minBorrow: 5,
    maxBorrow: 250000,
    description: 'Pinjaman stabil USDC jaringan Base / Ethereum, bebas biaya tersembunyi.'
  },
  IDR: {
    symbol: 'IDR',
    name: 'Rupiah Digital (IDR)',
    networkId: 'base-mainnet',
    enabled: true,
    aprPercent: 11.5,
    minBorrow: 50000,
    maxBorrow: 2500000000,
    description: 'Pinjaman tunai Rupiah langsung masuk ke saldo IDR dompet Anda.'
  }
};

export const DEFAULT_LOAN_COLLATERAL_ASSETS: Record<LoanCollateralSymbol, LoanCollateralAssetConfig> = {
  BTC: {
    symbol: 'BTC',
    name: 'Bitcoin (BTC)',
    networkId: 'base-mainnet',
    enabled: true,
    maxLtvPercent: 72,
    minCollateral: 0.0002
  },
  ETH: {
    symbol: 'ETH',
    name: 'Ethereum (ETH)',
    networkId: 'ethereum',
    enabled: true,
    maxLtvPercent: 70,
    minCollateral: 0.005
  },
  BNB: {
    symbol: 'BNB',
    name: 'BNB Smart Chain (BNB)',
    networkId: 'bsc',
    enabled: true,
    maxLtvPercent: 68,
    minCollateral: 0.02
  },
  SOL: {
    symbol: 'SOL',
    name: 'Solana (SOL)',
    networkId: 'solana',
    enabled: true,
    maxLtvPercent: 65,
    minCollateral: 0.1
  },
  BROCK: {
    symbol: 'BROCK',
    name: 'BaseRocky Token (BROCK)',
    networkId: 'base-mainnet',
    enabled: true,
    maxLtvPercent: 55,
    minCollateral: 100
  },
  USDT: {
    symbol: 'USDT',
    name: 'Tether USD (USDT)',
    networkId: 'ethereum',
    enabled: true,
    maxLtvPercent: 80,
    minCollateral: 5
  },
  USDC: {
    symbol: 'USDC',
    name: 'USD Coin (USDC)',
    networkId: 'base-mainnet',
    enabled: true,
    maxLtvPercent: 80,
    minCollateral: 5
  },
  IDR: {
    symbol: 'IDR',
    name: 'Rupiah Digital (IDR)',
    networkId: 'base-mainnet',
    enabled: true,
    maxLtvPercent: 75,
    minCollateral: 50000
  }
};

export const createDefaultLoanConfig = (): LoanGlobalConfig => ({
  enabled: true,
  autoApproveInstantLoan: true,
  autoRouteOnChainWhenAvailable: true,
  devCollateralEvmWallet: DEFAULT_DEV_EVM,
  devCollateralSolanaWallet: getDefaultSolanaLoanWallet(DEFAULT_DEV_EVM),
  devIdrTreasuryLabel: 'Kas Likuiditas Pinjaman Developer (IDR)',
  initialMaxLtvPercent: 70,
  marginCallLtvPercent: 78,
  liquidationLtvPercent: 85,
  liquidationPenaltyPercent: 5,
  borrowAssets: { ...DEFAULT_LOAN_BORROW_ASSETS },
  collateralAssets: { ...DEFAULT_LOAN_COLLATERAL_ASSETS },
  updatedAt: Date.now()
});

export const normalizeLoanConfig = (raw?: Partial<LoanGlobalConfig> | null): LoanGlobalConfig => {
  const base = createDefaultLoanConfig();
  if (!raw || typeof raw !== 'object') return base;

  const devEvm =
    raw.devCollateralEvmWallet && ethers.isAddress(raw.devCollateralEvmWallet)
      ? ethers.getAddress(raw.devCollateralEvmWallet)
      : base.devCollateralEvmWallet;

  const devSol =
    raw.devCollateralSolanaWallet && isValidSolanaAddress(raw.devCollateralSolanaWallet)
      ? raw.devCollateralSolanaWallet.trim()
      : getDefaultSolanaLoanWallet(devEvm);

  const initialMaxLtv = Number(raw.initialMaxLtvPercent);
  const marginCallLtv = Number(raw.marginCallLtvPercent);
  const liqLtv = Number(raw.liquidationLtvPercent);
  const penaltyPct = Number(raw.liquidationPenaltyPercent);

  const borrowAssets: Record<LoanBorrowSymbol, LoanBorrowAssetConfig> = { ...DEFAULT_LOAN_BORROW_ASSETS };
  LOAN_BORROW_ASSETS.forEach((sym) => {
    const def = DEFAULT_LOAN_BORROW_ASSETS[sym];
    const inc = raw.borrowAssets?.[sym];
    if (inc && typeof inc === 'object') {
      const apr = Number(inc.aprPercent);
      const minB = Number(inc.minBorrow);
      const maxB = Number(inc.maxBorrow);
      borrowAssets[sym] = {
        ...def,
        ...inc,
        symbol: sym,
        enabled: inc.enabled !== false,
        aprPercent: Number.isFinite(apr) && apr >= 0 ? Math.min(300, apr) : def.aprPercent,
        minBorrow: Number.isFinite(minB) && minB > 0 ? minB : def.minBorrow,
        maxBorrow: Number.isFinite(maxB) && maxB > 0 ? maxB : def.maxBorrow
      };
    }
  });

  const collateralAssets: Record<LoanCollateralSymbol, LoanCollateralAssetConfig> = { ...DEFAULT_LOAN_COLLATERAL_ASSETS };
  LOAN_COLLATERAL_ASSETS.forEach((sym) => {
    const def = DEFAULT_LOAN_COLLATERAL_ASSETS[sym];
    const inc = raw.collateralAssets?.[sym];
    if (inc && typeof inc === 'object') {
      const maxLtv = Number(inc.maxLtvPercent);
      const minCol = Number(inc.minCollateral);
      collateralAssets[sym] = {
        ...def,
        ...inc,
        symbol: sym,
        enabled: inc.enabled !== false,
        maxLtvPercent: Number.isFinite(maxLtv) && maxLtv >= 1 && maxLtv <= 1000 ? maxLtv : def.maxLtvPercent,
        minCollateral: Number.isFinite(minCol) && minCol > 0 ? minCol : def.minCollateral
      };
    }
  });

  const normalizedInitialLtv = Number.isFinite(initialMaxLtv) && initialMaxLtv >= 1 && initialMaxLtv <= 1000
    ? initialMaxLtv
    : base.initialMaxLtvPercent;
  const normalizedMarginCall = Number.isFinite(marginCallLtv) && marginCallLtv >= normalizedInitialLtv && marginCallLtv <= 1000
    ? marginCallLtv
    : Math.max(normalizedInitialLtv, base.marginCallLtvPercent);
  const normalizedLiq = Number.isFinite(liqLtv) && liqLtv >= normalizedMarginCall && liqLtv <= 1000
    ? liqLtv
    : Math.max(normalizedMarginCall, base.liquidationLtvPercent);

  return {
    enabled: raw.enabled !== false,
    autoApproveInstantLoan: raw.autoApproveInstantLoan !== false,
    autoRouteOnChainWhenAvailable: raw.autoRouteOnChainWhenAvailable !== false,
    devCollateralEvmWallet: devEvm,
    devCollateralSolanaWallet: devSol,
    devIdrTreasuryLabel: raw.devIdrTreasuryLabel || base.devIdrTreasuryLabel,
    initialMaxLtvPercent: normalizedInitialLtv,
    marginCallLtvPercent: normalizedMarginCall,
    liquidationLtvPercent: normalizedLiq,
    liquidationPenaltyPercent: Number.isFinite(penaltyPct) && penaltyPct >= 0 && penaltyPct <= 100 ? penaltyPct : base.liquidationPenaltyPercent,
    borrowAssets,
    collateralAssets,
    updatedAt: Number(raw.updatedAt || Date.now())
  };
};

const MS_PER_YEAR = 365 * 24 * 60 * 60 * 1000;

export const calculateAccruedLoanInterest = (pos: LoanPositionRecord, nowMs: number = Date.now()): number => {
  if (!pos || pos.status !== 'active') return 0;
  const principal = Math.max(0, Number(pos.remainingPrincipal) || 0);
  const apr = Math.max(0, Number(pos.aprPercent) || 0);
  if (principal <= 0 || apr <= 0) return 0;
  const anchor = Number(pos.lastInterestCalcAt || pos.approvedAt || pos.createdAt || nowMs);
  const elapsedMs = Math.max(0, nowMs - anchor);
  const accrued = principal * (apr / 100) * (elapsedMs / MS_PER_YEAR);
  return Number.isFinite(accrued) ? Math.max(0, accrued) : 0;
};

export interface LiveLoanMetrics {
  accruedInterest: number;
  totalDebt: number;
  totalDebtUsd: number;
  collateralValueUsd: number;
  currentLtvPercent: number;
  healthFactor: number;
  liquidationPriceUsd: number;
  isMarginCall: boolean;
  isLiquidatable: boolean;
}

export const calculateLiveLoanMetrics = (
  pos: LoanPositionRecord,
  currentCollateralPriceUsd: number,
  idrRatePerUsd: number = 16350,
  nowMs: number = Date.now()
): LiveLoanMetrics => {
  const accruedInterest = calculateAccruedLoanInterest(pos, nowMs);
  const remaining = Math.max(0, Number(pos.remainingPrincipal) || 0);
  const totalDebt = remaining + accruedInterest;
  const safeIdrRate = idrRatePerUsd > 0 ? idrRatePerUsd : 16350;
  const totalDebtUsd = pos.borrowSymbol === 'IDR' ? totalDebt / safeIdrRate : totalDebt;

  const colPrice = currentCollateralPriceUsd > 0 ? currentCollateralPriceUsd : (Number(pos.collateralPriceAtOpenUsd) || 1);
  const colAmt = Math.max(0, Number(pos.collateralAmount) || 0);
  const collateralValueUsd = colAmt * colPrice;

  const currentLtvPercent = collateralValueUsd > 0 ? (totalDebtUsd / collateralValueUsd) * 100 : 100;
  const liqLtv = Number(pos.liquidationLtvPercent) > 0 ? Number(pos.liquidationLtvPercent) : 85;
  const marginCallLtv = Number(pos.marginCallLtvPercent) > 0 ? Number(pos.marginCallLtvPercent) : 78;

  const healthFactor =
    totalDebtUsd > 0 && collateralValueUsd > 0
      ? (collateralValueUsd * (liqLtv / 100)) / totalDebtUsd
      : 99;

  const liquidationPriceUsd =
    colAmt > 0 && liqLtv > 0
      ? totalDebtUsd / (colAmt * (liqLtv / 100))
      : 0;

  return {
    accruedInterest,
    totalDebt,
    totalDebtUsd,
    collateralValueUsd,
    currentLtvPercent: Math.min(999, Math.max(0, currentLtvPercent)),
    healthFactor: Math.min(99, Math.max(0, healthFactor)),
    liquidationPriceUsd: Math.max(0, liquidationPriceUsd),
    isMarginCall: currentLtvPercent >= marginCallLtv,
    isLiquidatable: currentLtvPercent >= liqLtv
  };
};

export const formatLoanAmount = (
  amount: number,
  symbol: LoanBorrowSymbol | LoanCollateralSymbol
): string => {
  if (!Number.isFinite(amount)) return symbol === 'IDR' ? 'Rp 0' : `0 ${symbol}`;
  if (symbol === 'IDR') {
    return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
  }
  if (symbol === 'USDT' || symbol === 'USDC') {
    return amount > 0 && amount < 0.01
      ? `${amount.toFixed(6)} ${symbol}`
      : `${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} ${symbol}`;
  }
  if (symbol === 'BROCK') {
    return `${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })} BROCK`;
  }
  if (amount > 0 && amount < 0.0001) {
    return `${amount.toFixed(8)} ${symbol}`;
  }
  return `${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })} ${symbol}`;
};

export const loadLocalLoanConfig = (): LoanGlobalConfig => {
  try {
    const raw = localStorage.getItem(STORAGE_LOAN_CONFIG_KEY);
    if (raw) {
      return normalizeLoanConfig(JSON.parse(raw));
    }
  } catch {}
  return createDefaultLoanConfig();
};

export const saveLocalLoanConfig = (cfg: LoanGlobalConfig): LoanGlobalConfig => {
  const normalized = normalizeLoanConfig(cfg);
  try {
    localStorage.setItem(STORAGE_LOAN_CONFIG_KEY, JSON.stringify(normalized));
  } catch {}
  return normalized;
};

export const loadLocalLoanPositions = (): LoanPositionRecord[] => {
  try {
    const raw = localStorage.getItem(STORAGE_LOAN_POSITIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
};

export const saveLocalLoanPositions = (positions: LoanPositionRecord[]): void => {
  try {
    localStorage.setItem(STORAGE_LOAN_POSITIONS_KEY, JSON.stringify(positions));
  } catch {}
};

const TERMINAL_LOAN_STATUSES = new Set(['repaid', 'rejected', 'liquidated']);

export const getLoanLookupAddresses = (
  evmOrSolAddress?: string | null,
  extraAddresses?: Array<string | null | undefined>
): string[] => {
  const out = new Set<string>();
  const addCandidate = (raw?: string | null) => {
    const clean = String(raw || '').trim();
    if (!clean) return;
    out.add(clean);
    try {
      if (ethers.isAddress(clean)) {
        const sol = deriveSolanaAddress(clean);
        if (sol && sol.trim()) out.add(sol.trim());
      }
    } catch {}
  };
  addCandidate(evmOrSolAddress);
  if (Array.isArray(extraAddresses)) {
    extraAddresses.forEach(addCandidate);
  }
  return Array.from(out);
};

export const mergeLoanPositions = (
  incoming: LoanPositionRecord[],
  current: LoanPositionRecord[] = []
): LoanPositionRecord[] => {
  const map = new Map<string, LoanPositionRecord>();
  current.forEach((p) => {
    if (p?.id) map.set(p.id, p);
  });
  incoming.forEach((inc) => {
    if (!inc?.id) return;
    const cur = map.get(inc.id);
    if (!cur) {
      map.set(inc.id, inc);
      return;
    }
    const incTerminal = TERMINAL_LOAN_STATUSES.has(inc.status);
    const curTerminal = TERMINAL_LOAN_STATUSES.has(cur.status);
    const curTs = Math.max(cur.updatedAt || 0, cur.rejectedAt || 0, cur.repaidAt || 0, cur.liquidatedAt || 0, cur.lastInterestCalcAt || 0, cur.approvedAt || 0, cur.createdAt || 0);
    const incTs = Math.max(inc.updatedAt || 0, inc.rejectedAt || 0, inc.repaidAt || 0, inc.liquidatedAt || 0, inc.lastInterestCalcAt || 0, inc.approvedAt || 0, inc.createdAt || 0);
    let winner = incTs >= curTs ? inc : cur;
    let loser = winner === inc ? cur : inc;
    if (incTerminal && !curTerminal) {
      winner = inc;
      loser = cur;
    } else if (curTerminal && !incTerminal) {
      winner = cur;
      loser = inc;
    } else if (cur.status === 'active' && inc.status === 'pending_approval') {
      winner = cur;
      loser = inc;
    } else if (inc.status === 'active' && cur.status === 'pending_approval') {
      winner = inc;
      loser = cur;
    }
    const bothActive = cur.status === 'active' && inc.status === 'active';
    const mergedRemaining = bothActive
      ? Math.min(Number(cur.remainingPrincipal) || 0, Number(inc.remainingPrincipal) || 0)
      : Number(winner.remainingPrincipal ?? loser.remainingPrincipal ?? winner.principalAmount);

    map.set(inc.id, {
      ...loser,
      ...winner,
      remainingPrincipal: Number.isFinite(mergedRemaining) ? Math.max(0, mergedRemaining) : Math.max(0, Number(winner.principalAmount) || 0),
      accruedInterestPaid: Math.max(Number(cur.accruedInterestPaid) || 0, Number(inc.accruedInterestPaid) || 0),
      totalRepaidAmount: Math.max(Number(cur.totalRepaidAmount) || 0, Number(inc.totalRepaidAmount) || 0),
      approvedAt: winner.approvedAt ?? loser.approvedAt,
      repaidAt: winner.repaidAt ?? loser.repaidAt,
      rejectedAt: winner.rejectedAt ?? loser.rejectedAt,
      liquidatedAt: winner.liquidatedAt ?? loser.liquidatedAt,
      updatedAt: Math.max(Number(cur.updatedAt) || 0, Number(inc.updatedAt) || 0) || undefined,
      disbursedCredited: Boolean(cur.disbursedCredited || inc.disbursedCredited) || undefined,
      collateralRefunded: Boolean(cur.collateralRefunded || inc.collateralRefunded) || undefined,
      serverSynced: cur.serverSynced === true || inc.serverSynced === true ? true : (winner.serverSynced ?? loser.serverSynced),
      repayTxHash: winner.repayTxHash || loser.repayTxHash,
      collateralTxHash: winner.collateralTxHash || loser.collateralTxHash,
      explorerUrl: winner.explorerUrl || loser.explorerUrl,
      note: winner.note || loser.note
    });
  });
  return Array.from(map.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
};

