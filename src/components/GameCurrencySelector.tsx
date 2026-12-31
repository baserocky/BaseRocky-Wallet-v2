import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Search,
  Settings2,
  Wallet as WalletIcon,
  X
} from 'lucide-react';
import { CryptoIcon } from './CryptoIcon';
import {
  CORE_WALLET_COIN_CATALOG,
  FIAT_DISPLAY_CURRENCIES,
  GameBetCurrency,
  WALLET_DISPLAY_PREFS_EVENT,
  WalletDisplayPreferences,
  WalletFundingSource,
  WalletGamePortfolio,
  convertUsdToGameCurrency,
  formatGameBalanceText,
  getGameCurrencyMeta,
  isFiatGameCurrency,
  loadWalletDisplayPrefs,
  saveWalletDisplayPrefs
} from '../services/gameWalletBridge';

interface CurrencyBadgeIconProps {
  code: string;
  networkId?: string;
  size?: number;
  className?: string;
}

const FiatVectorFlag: React.FC<{ code: string; size: number }> = ({ code, size }) => {
  const uid = React.useId().replace(/:/g, '');
  const upper = code.toUpperCase().trim();
  const s = size;

  switch (upper) {
    case 'IDR':
      return (
        <svg viewBox="0 0 24 24" width={s} height={s} className="rounded-full shrink-0 shadow-sm ring-1 ring-white/15">
          <clipPath id={`idr-clip-${uid}`}>
            <circle cx="12" cy="12" r="12" />
          </clipPath>
          <g clipPath={`url(#idr-clip-${uid})`}>
            <rect x="0" y="0" width="24" height="12" fill="#E11D48" />
            <rect x="0" y="12" width="24" height="12" fill="#FFFFFF" />
          </g>
        </svg>
      );

    case 'USD':
      return (
        <svg viewBox="0 0 24 24" width={s} height={s} className="rounded-full shrink-0 shadow-sm ring-1 ring-white/15">
          <clipPath id={`usd-clip-${uid}`}>
            <circle cx="12" cy="12" r="12" />
          </clipPath>
          <g clipPath={`url(#usd-clip-${uid})`}>
            <rect width="24" height="24" fill="#FFFFFF" />
            <rect y="0" width="24" height="3.5" fill="#DC2626" />
            <rect y="6.8" width="24" height="3.5" fill="#DC2626" />
            <rect y="13.6" width="24" height="3.5" fill="#DC2626" />
            <rect y="20.4" width="24" height="3.6" fill="#DC2626" />
            <rect width="12" height="13.6" fill="#1D4ED8" />
            <circle cx="4" cy="4" r="1" fill="#FFFFFF" />
            <circle cx="8" cy="4" r="1" fill="#FFFFFF" />
            <circle cx="6" cy="7" r="1" fill="#FFFFFF" />
            <circle cx="4" cy="10" r="1" fill="#FFFFFF" />
            <circle cx="8" cy="10" r="1" fill="#FFFFFF" />
          </g>
        </svg>
      );

    case 'EUR':
      return (
        <svg viewBox="0 0 24 24" width={s} height={s} className="rounded-full shrink-0 shadow-sm ring-1 ring-white/15">
          <circle cx="12" cy="12" r="12" fill="#1E3A8A" />
          <circle cx="12" cy="5" r="1" fill="#FACC15" />
          <circle cx="12" cy="19" r="1" fill="#FACC15" />
          <circle cx="5" cy="12" r="1" fill="#FACC15" />
          <circle cx="19" cy="12" r="1" fill="#FACC15" />
          <circle cx="7.1" cy="7.1" r="1" fill="#FACC15" />
          <circle cx="16.9" cy="7.1" r="1" fill="#FACC15" />
          <circle cx="7.1" cy="16.9" r="1" fill="#FACC15" />
          <circle cx="16.9" cy="16.9" r="1" fill="#FACC15" />
        </svg>
      );

    case 'CAD':
      return (
        <svg viewBox="0 0 24 24" width={s} height={s} className="rounded-full shrink-0 shadow-sm ring-1 ring-white/15">
          <clipPath id={`cad-clip-${uid}`}>
            <circle cx="12" cy="12" r="12" />
          </clipPath>
          <g clipPath={`url(#cad-clip-${uid})`}>
            <rect width="24" height="24" fill="#FFFFFF" />
            <rect x="0" width="6" height="24" fill="#DC2626" />
            <rect x="18" width="6" height="24" fill="#DC2626" />
            <path d="M12 6l1.4 3 3-.5-1.5 2.5 1.8 1.4-2.5.4.3 2.7h-1.8v2.5h-1.4v-2.5H9.5l.3-2.7-2.5-.4 1.8-1.4-1.5-2.5 3 .5z" fill="#DC2626" />
          </g>
        </svg>
      );

    case 'CNY':
      return (
        <svg viewBox="0 0 24 24" width={s} height={s} className="rounded-full shrink-0 shadow-sm ring-1 ring-white/15">
          <circle cx="12" cy="12" r="12" fill="#DC2626" />
          <polygon points="7.5,5.5 8.4,8.2 11.2,8.2 8.9,9.8 9.8,12.5 7.5,10.8 5.2,12.5 6.1,9.8 3.8,8.2 6.6,8.2" fill="#FACC15" />
          <circle cx="13.5" cy="6" r="0.9" fill="#FACC15" />
          <circle cx="15" cy="8.5" r="0.9" fill="#FACC15" />
          <circle cx="14.5" cy="11.5" r="0.9" fill="#FACC15" />
        </svg>
      );

    case 'INR':
      return (
        <svg viewBox="0 0 24 24" width={s} height={s} className="rounded-full shrink-0 shadow-sm ring-1 ring-white/15">
          <clipPath id={`inr-clip-${uid}`}>
            <circle cx="12" cy="12" r="12" />
          </clipPath>
          <g clipPath={`url(#inr-clip-${uid})`}>
            <rect y="0" width="24" height="8" fill="#F97316" />
            <rect y="8" width="24" height="8" fill="#FFFFFF" />
            <rect y="16" width="24" height="8" fill="#16A34A" />
            <circle cx="12" cy="12" r="2.6" fill="none" stroke="#1E3A8A" strokeWidth="1.2" />
            <circle cx="12" cy="12" r="0.8" fill="#1E3A8A" />
          </g>
        </svg>
      );

    case 'SGD':
      return (
        <svg viewBox="0 0 24 24" width={s} height={s} className="rounded-full shrink-0 shadow-sm ring-1 ring-white/15">
          <clipPath id={`sgd-clip-${uid}`}>
            <circle cx="12" cy="12" r="12" />
          </clipPath>
          <g clipPath={`url(#sgd-clip-${uid})`}>
            <rect y="0" width="24" height="12" fill="#E11D48" />
            <rect y="12" width="24" height="12" fill="#FFFFFF" />
            <circle cx="7.5" cy="6.2" r="3" fill="#FFFFFF" />
            <circle cx="8.8" cy="6.2" r="2.4" fill="#E11D48" />
            <circle cx="10.2" cy="5.2" r="0.6" fill="#FFFFFF" />
            <circle cx="10.8" cy="7.2" r="0.6" fill="#FFFFFF" />
          </g>
        </svg>
      );

    case 'MYR':
      return (
        <svg viewBox="0 0 24 24" width={s} height={s} className="rounded-full shrink-0 shadow-sm ring-1 ring-white/15">
          <clipPath id={`myr-clip-${uid}`}>
            <circle cx="12" cy="12" r="12" />
          </clipPath>
          <g clipPath={`url(#myr-clip-${uid})`}>
            <rect width="24" height="24" fill="#FFFFFF" />
            <rect y="0" width="24" height="3.5" fill="#DC2626" />
            <rect y="7" width="24" height="3.5" fill="#DC2626" />
            <rect y="14" width="24" height="3.5" fill="#DC2626" />
            <rect y="20.5" width="24" height="3.5" fill="#DC2626" />
            <rect width="12.5" height="13" fill="#1E3A8A" />
            <circle cx="5.5" cy="6.5" r="3" fill="#FACC15" />
            <circle cx="6.7" cy="6.5" r="2.4" fill="#1E3A8A" />
            <circle cx="9.3" cy="6.5" r="1.2" fill="#FACC15" />
          </g>
        </svg>
      );

    case 'GBP':
      return (
        <svg viewBox="0 0 24 24" width={s} height={s} className="rounded-full shrink-0 shadow-sm ring-1 ring-white/15">
          <clipPath id={`gbp-clip-${uid}`}>
            <circle cx="12" cy="12" r="12" />
          </clipPath>
          <g clipPath={`url(#gbp-clip-${uid})`}>
            <rect width="24" height="24" fill="#1E3A8A" />
            <path d="M0 0L24 24M24 0L0 24" stroke="#FFFFFF" strokeWidth="4" />
            <path d="M0 0L24 24M24 0L0 24" stroke="#DC2626" strokeWidth="1.8" />
            <path d="M12 0V24M0 12H24" stroke="#FFFFFF" strokeWidth="5.5" />
            <path d="M12 0V24M0 12H24" stroke="#DC2626" strokeWidth="3.2" />
          </g>
        </svg>
      );

    case 'JPY':
      return (
        <svg viewBox="0 0 24 24" width={s} height={s} className="rounded-full shrink-0 shadow-sm ring-1 ring-white/15">
          <circle cx="12" cy="12" r="12" fill="#FFFFFF" />
          <circle cx="12" cy="12" r="5.5" fill="#E11D48" />
        </svg>
      );

    case 'AUD':
      return (
        <svg viewBox="0 0 24 24" width={s} height={s} className="rounded-full shrink-0 shadow-sm ring-1 ring-white/15">
          <clipPath id={`aud-clip-${uid}`}>
            <circle cx="12" cy="12" r="12" />
          </clipPath>
          <g clipPath={`url(#aud-clip-${uid})`}>
            <rect width="24" height="24" fill="#1E3A8A" />
            <path d="M0 0L12 12M12 0L0 12" stroke="#FFFFFF" strokeWidth="2.5" />
            <path d="M6 0V12M0 6H12" stroke="#FFFFFF" strokeWidth="3.5" />
            <path d="M6 0V12M0 6H12" stroke="#DC2626" strokeWidth="1.8" />
            <circle cx="17.5" cy="7.5" r="1.1" fill="#FFFFFF" />
            <circle cx="18.5" cy="15.5" r="1.2" fill="#FFFFFF" />
            <circle cx="14.5" cy="18" r="1" fill="#FFFFFF" />
            <circle cx="6.5" cy="17.5" r="1.4" fill="#FFFFFF" />
          </g>
        </svg>
      );

    default:
      return null;
  }
};

export const CurrencyBadgeIcon: React.FC<CurrencyBadgeIconProps> = ({
  code,
  networkId,
  size = 20,
  className = ''
}) => {
  const upper = String(code || 'IDR').toUpperCase().trim();

  if (upper === 'DEMO') {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full bg-gradient-to-br from-[#00f0ff] to-[#1475e1] text-[#041421] font-black shrink-0 shadow-sm ${className}`}
        style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.5)) }}
      >
        D
      </span>
    );
  }

  if (upper === 'ALL' || upper === 'ALL_NETWORKS') {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full bg-gradient-to-br from-[#00f0ff] via-[#1475e1] to-[#6366f1] text-white shrink-0 shadow-sm ${className}`}
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 24 24" width={Math.round(size * 0.62)} height={Math.round(size * 0.62)} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18" />
          <path d="M12 3a14 14 0 0 1 0 18" />
          <path d="M12 3a14 14 0 0 0 0 18" />
        </svg>
      </span>
    );
  }

  if (upper === 'FTM') {
    return (
      <svg viewBox="0 0 32 32" width={size} height={size} className={`rounded-full shrink-0 ${className}`}>
        <circle cx="16" cy="16" r="16" fill="#1969FF" />
        <path
          d="M17.2 13.5l4-2.3v4.6l-4-2.3zm0 5.5l4-2.3v4.6l-4-2.3zm-6.4-5.5l4 2.3-4 2.3v-4.6zm5.2 8.7L11.2 19.4v-6.8L16 9.8l4.8 2.8v6.8L16 22.2zm0-14.2L9.5 11.7v8.6L16 24l6.5-3.7v-8.6L16 8z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (isFiatGameCurrency(upper)) {
    return (
      <span className={`inline-flex items-center justify-center shrink-0 ${className}`}>
        <FiatVectorFlag code={upper} size={size} />
      </span>
    );
  }

  return <CryptoIcon symbol={upper} networkId={networkId} size={size} className={className} />;
};

interface GameCurrencySelectorProps {
  currencyMode: GameBetCurrency;
  fundingSource: WalletFundingSource;
  activeBalance: number;
  demoBalanceIdr: number;
  portfolio: WalletGamePortfolio;
  idrPerUsd: number;
  isId: boolean;
  isOpenMenu: boolean;
  disabled?: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onSelectCurrency: (currency: GameBetCurrency) => void;
  onSelectFundingSource: (source: WalletFundingSource) => void;
  onActionWalletButton: () => void;
  accentTheme?: 'blue' | 'mint' | 'amber';
}

interface DisplayAssetRow {
  key: string;
  networkId: string;
  networkName: string;
  symbol: string;
  name: string;
  amount: number;
  valueUsd: number;
}

export const GameCurrencySelector: React.FC<GameCurrencySelectorProps> = ({
  currencyMode,
  fundingSource,
  activeBalance,
  demoBalanceIdr,
  portfolio,
  idrPerUsd,
  isId,
  isOpenMenu,
  disabled = false,
  onToggleMenu,
  onCloseMenu,
  onSelectCurrency,
  onSelectFundingSource,
  onActionWalletButton,
  accentTheme = 'blue'
}) => {
  const triggerRef = useRef<HTMLDivElement>(null);
  const [dropdownTop, setDropdownTop] = useState<number>(64);
  const [searchQuery, setSearchQuery] = useState('');
  const [showWalletSettings, setShowWalletSettings] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'crypto' | 'fiat'>(() =>
    loadWalletDisplayPrefs().displayInFiat ? 'fiat' : 'crypto'
  );
  const [fiatDropdownOpen, setFiatDropdownOpen] = useState(false);
  const [fiatSearch, setFiatSearch] = useState('');
  const [prefs, setPrefs] = useState<WalletDisplayPreferences>(() => loadWalletDisplayPrefs());

  useEffect(() => {
    const onPrefsEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<WalletDisplayPreferences>).detail;
      if (detail) setPrefs(detail);
    };
    window.addEventListener(WALLET_DISPLAY_PREFS_EVENT, onPrefsEvent);
    return () => window.removeEventListener(WALLET_DISPLAY_PREFS_EVENT, onPrefsEvent);
  }, []);

  useEffect(() => {
    if (isOpenMenu) {
      if (triggerRef.current) {
        const rect = triggerRef.current.getBoundingClientRect();
        const maxTop = Math.max(52, window.innerHeight - 410);
        const preferredTop = Math.round(rect.bottom + 8);
        const clampedTop =
          preferredTop > maxTop
            ? Math.max(52, Math.round(rect.top - 360))
            : Math.max(52, preferredTop);
        setDropdownTop(Math.min(maxTop, clampedTop));
      }
    } else {
      setSearchQuery('');
    }
  }, [isOpenMenu]);

  const updatePrefs = (updater: (prev: WalletDisplayPreferences) => WalletDisplayPreferences) => {
    setPrefs(prev => {
      const next = updater(prev);
      saveWalletDisplayPrefs(next);
      return next;
    });
  };

  const selectedSourceAsset = useMemo(() => {
    if (currencyMode === 'DEMO') return null;
    if (fundingSource && fundingSource !== 'ALL_NETWORKS') {
      return portfolio.assets.find(a => a.key === fundingSource) || null;
    }
    return null;
  }, [currencyMode, fundingSource, portfolio.assets]);

  const topPillIconCode = useMemo(() => {
    if (currencyMode === 'DEMO') return 'DEMO';
    if (selectedSourceAsset) return selectedSourceAsset.symbol;
    if (!prefs.displayInFiat && !isFiatGameCurrency(currencyMode)) return currencyMode;
    return fundingSource === 'ALL_NETWORKS' ? 'ALL' : currencyMode;
  }, [currencyMode, fundingSource, prefs.displayInFiat, selectedSourceAsset]);

  const formatCleanFiatDisplay = (val: number, fiatCode: string): string => {
    const upper = fiatCode.toUpperCase().trim();
    const meta = getGameCurrencyMeta(upper);
    if (upper === 'IDR') {
      const rounded = Math.round(Math.max(0, val));
      return `IDR ${rounded === 0 ? '0.00' : rounded.toLocaleString('id-ID')}`;
    }
    if (upper === 'JPY') {
      return `¥${Math.round(Math.max(0, val)).toLocaleString('en-US')}`;
    }
    return `${meta.symbol}${formatGameBalanceText(val, upper)}`;
  };

  const topPillBalanceDisplay = useMemo(() => {
    if (currencyMode === 'DEMO') {
      return `DEMO ${Math.round(Math.max(0, activeBalance)).toLocaleString('id-ID')}`;
    }
    if (prefs.displayInFiat || isFiatGameCurrency(currencyMode)) {
      const fiatCode = isFiatGameCurrency(currencyMode) ? currencyMode : prefs.preferredFiat;
      return formatCleanFiatDisplay(activeBalance, fiatCode);
    }
    return `${formatGameBalanceText(activeBalance, currencyMode)} ${currencyMode}`;
  }, [activeBalance, currencyMode, prefs.displayInFiat, prefs.preferredFiat]);

  // Build aligned, searchable list of ALL wallet coins & chains (USDT, IDR, BNB, SOL, POL, TRX, ETH, BTC, etc.)
  const coinRows: DisplayAssetRow[] = useMemo(() => {
    const rows: DisplayAssetRow[] = [];
    const seenSymbols = new Set<string>();

    const symbolCount = new Map<string, number>();
    for (const asset of portfolio.assets) {
      symbolCount.set(asset.symbol, (symbolCount.get(asset.symbol) || 0) + 1);
    }

    const nameFor = (symbol: string) => {
      const cat = CORE_WALLET_COIN_CATALOG.find(c => c.symbol === symbol);
      if (cat) return cat.name;
      const meta = getGameCurrencyMeta(symbol);
      return isId ? meta.nameId : meta.nameEn;
    };

    for (const asset of portfolio.assets) {
      const hasMulti = (symbolCount.get(asset.symbol) || 0) > 1;
      if (hasMulti && asset.amount <= 0 && seenSymbols.has(asset.symbol)) {
        continue;
      }
      seenSymbols.add(asset.symbol);
      rows.push({
        key: asset.key,
        networkId: asset.networkId,
        networkName: asset.networkName,
        symbol: asset.symbol,
        name: nameFor(asset.symbol),
        amount: asset.amount,
        valueUsd: asset.valueUsd
      });
    }

    for (const cat of CORE_WALLET_COIN_CATALOG) {
      if (!seenSymbols.has(cat.symbol)) {
        seenSymbols.add(cat.symbol);
        rows.push({
          key: `${cat.defaultNetworkId}::${cat.symbol}`,
          networkId: cat.defaultNetworkId,
          networkName:
            cat.defaultNetworkId === 'bsc'
              ? 'BSC'
              : cat.defaultNetworkId === 'solana'
              ? 'Solana'
              : cat.defaultNetworkId === 'polygon'
              ? 'Polygon'
              : cat.defaultNetworkId === 'ethereum'
              ? 'Ethereum'
              : cat.defaultNetworkId === 'avalanche'
              ? 'Avalanche'
              : cat.defaultNetworkId === 'fantom'
              ? 'Fantom'
              : 'Base',
          symbol: cat.symbol,
          name: cat.name,
          amount: 0,
          valueUsd: 0
        });
      }
    }

    const catalogOrder = new Map<string, number>(
      CORE_WALLET_COIN_CATALOG.map((c, idx) => [c.symbol, idx])
    );

    return rows
      .filter(row => {
        if (prefs.hideZeroBalances && row.amount <= 0 && fundingSource !== row.key) {
          return false;
        }
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
          row.symbol.toLowerCase().includes(q) ||
          row.name.toLowerCase().includes(q) ||
          row.networkName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aPos = a.amount > 0 ? 1 : 0;
        const bPos = b.amount > 0 ? 1 : 0;
        if (aPos !== bPos) return bPos - aPos;
        if (aPos && Math.abs(b.valueUsd - a.valueUsd) > 1e-6) {
          return b.valueUsd - a.valueUsd;
        }
        const oa = catalogOrder.has(a.symbol) ? catalogOrder.get(a.symbol)! : 999;
        const ob = catalogOrder.has(b.symbol) ? catalogOrder.get(b.symbol)! : 999;
        if (oa !== ob) return oa - ob;
        return a.symbol.localeCompare(b.symbol);
      });
  }, [portfolio.assets, prefs.hideZeroBalances, fundingSource, searchQuery, isId]);

  const filteredFiats = useMemo(() => {
    const q = fiatSearch.trim().toLowerCase();
    return FIAT_DISPLAY_CURRENCIES.filter(f => {
      if (!q) return true;
      return (
        f.code.toLowerCase().includes(q) ||
        f.nameId.toLowerCase().includes(q) ||
        f.nameEn.toLowerCase().includes(q)
      );
    });
  }, [fiatSearch]);

  const wrapperBg =
    accentTheme === 'mint'
      ? 'bg-[#0e1f26] border-[#1b343f]'
      : accentTheme === 'amber'
      ? 'bg-[#0b1322] border-[#263450]'
      : 'bg-[#0f212e] border-[#243d4f]';

  const walletBtnClass =
    accentTheme === 'mint'
      ? 'bg-[#9bf2ea] hover:bg-[#7ae8de] text-[#062025]'
      : accentTheme === 'amber'
      ? 'bg-amber-400 hover:bg-amber-300 text-black'
      : 'bg-[#1475e1] hover:bg-[#1e84f5] text-white';

  const dropdownBg =
    accentTheme === 'mint'
      ? 'bg-[#0d1d24] border-[#1d3945]'
      : accentTheme === 'amber'
      ? 'bg-[#0e1729] border-[#293a59]'
      : 'bg-[#1a2c38] border-[#2b4252]';

  const activeFiatMeta = getGameCurrencyMeta(
    isFiatGameCurrency(currencyMode) ? currencyMode : prefs.preferredFiat
  );

  const formatRowBalance = (valueUsd: number, nativeAmount: number, rowSymbol: string): string => {
    if (prefs.displayInFiat) {
      const fiatCode = isFiatGameCurrency(currencyMode) ? currencyMode : prefs.preferredFiat;
      const converted =
        rowSymbol === fiatCode
          ? nativeAmount
          : convertUsdToGameCurrency(valueUsd, fiatCode, idrPerUsd);
      return formatCleanFiatDisplay(converted, fiatCode);
    }

    if (rowSymbol === 'IDR') {
      return `IDR ${Math.round(nativeAmount) === 0 ? '0.00' : Math.round(nativeAmount).toLocaleString('id-ID')}`;
    }
    return formatGameBalanceText(nativeAmount, rowSymbol);
  };

  const handleSelectAllNetworks = () => {
    onSelectFundingSource('ALL_NETWORKS');
    if (prefs.displayInFiat) {
      onSelectCurrency(prefs.preferredFiat || 'IDR');
    } else if (currencyMode === 'DEMO') {
      onSelectCurrency('USDT');
    }
    onCloseMenu();
  };

  const handleSelectCoinRow = (row: DisplayAssetRow) => {
    onSelectFundingSource(row.key);
    if (prefs.displayInFiat) {
      const targetFiat = isFiatGameCurrency(currencyMode)
        ? currencyMode
        : prefs.preferredFiat || 'IDR';
      onSelectCurrency(targetFiat);
    } else {
      onSelectCurrency(row.symbol as GameBetCurrency);
    }
    onCloseMenu();
  };

  const handleSelectFiatInSettings = (fiatCode: GameBetCurrency) => {
    updatePrefs(prev => ({
      ...prev,
      displayInFiat: true,
      preferredFiat: fiatCode
    }));
    setSettingsTab('fiat');
    onSelectCurrency(fiatCode);
    setFiatDropdownOpen(false);
    setFiatSearch('');
  };

  const handleToggleDisplayInFiat = (nextVal: boolean) => {
    updatePrefs(prev => ({
      ...prev,
      displayInFiat: nextVal
    }));
    setSettingsTab(nextVal ? 'fiat' : 'crypto');
    if (nextVal) {
      onSelectCurrency(prefs.preferredFiat || 'IDR');
    } else if (currencyMode !== 'DEMO') {
      if (fundingSource && fundingSource !== 'ALL_NETWORKS') {
        const picked = portfolio.assets.find(a => a.key === fundingSource);
        const sym = picked?.symbol || fundingSource.split('::')[1] || 'USDT';
        onSelectCurrency(sym as GameBetCurrency);
      } else {
        onSelectCurrency('USDT');
      }
    }
  };

  const allNetworksFormatted = useMemo(() => {
    if (prefs.displayInFiat) {
      const fiatCode = isFiatGameCurrency(currencyMode) ? currencyMode : prefs.preferredFiat;
      const val = convertUsdToGameCurrency(portfolio.totalUsd, fiatCode, idrPerUsd);
      return formatCleanFiatDisplay(val, fiatCode);
    }
    return `${formatGameBalanceText(portfolio.totalUsd, 'USDT')} USDT`;
  }, [prefs.displayInFiat, prefs.preferredFiat, currencyMode, portfolio.totalUsd, idrPerUsd]);

  const displayFiatSubtitle = isId
    ? 'Saldo seluruh koin (BNB, SOL, POL, TRX, ETH, BTC, USDT) dikonversi otomatis untuk taruhan.'
    : 'All wallet coin balances are converted automatically into your chosen fiat currency for betting.';

  return (
    <div ref={triggerRef} className={`relative flex items-center border rounded-xl p-0.5 shadow-inner ${wrapperBg}`}>
      {/* Top Balance Pill */}
      <button
        type="button"
        disabled={disabled}
        onClick={onToggleMenu}
        className="flex items-center gap-2 px-2.5 py-1 rounded-lg hover:bg-white/5 transition-colors min-h-[36px] cursor-pointer disabled:opacity-60"
      >
        <CurrencyBadgeIcon
          code={topPillIconCode}
          networkId={selectedSourceAsset?.networkId}
          size={18}
        />
        <span className="text-xs font-extrabold text-white tabular-nums whitespace-nowrap">
          {topPillBalanceDisplay}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
      </button>

      {/* Wallet / Reset Action Button */}
      <button
        type="button"
        onClick={onActionWalletButton}
        title={
          currencyMode === 'DEMO'
            ? isId
              ? 'Reset Saldo Demo'
              : 'Reset Demo Balance'
            : isId
            ? 'Deposit / Isi Saldo'
            : 'Deposit'
        }
        className={`w-9 h-9 rounded-lg active:scale-95 flex items-center justify-center transition-all shrink-0 cursor-pointer ${walletBtnClass}`}
      >
        {currencyMode === 'DEMO' ? (
          <RotateCcw className="w-4 h-4" />
        ) : (
          <WalletIcon className="w-4 h-4" />
        )}
      </button>

      {/* Portal-Centered Dropdown ("Cari Mata Uang" + Coin List + "Pengaturan Dompet") */}
      {isOpenMenu &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[9990] bg-black/45 backdrop-blur-[1px]"
              onClick={onCloseMenu}
              aria-hidden="true"
            />
            <div
              style={{ top: `${dropdownTop}px`, maxHeight: 'calc(100vh - 72px)' }}
              className={`fixed left-1/2 -translate-x-1/2 w-[min(352px,calc(100vw-24px))] border rounded-2xl shadow-2xl z-[9995] overflow-hidden flex flex-col ${dropdownBg}`}
            >
              {/* Search Input */}
              <div className="p-3 pb-2 border-b border-white/5">
                <div className="flex items-center gap-2.5 px-3 h-10 rounded-xl bg-[#0f212e] border border-[#2f4553] focus-within:border-[#4d6f85]">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder={isId ? 'Cari Mata Uang' : 'Search Currency'}
                    className="w-full bg-transparent text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Scrollable Table-Aligned Currency & Network List */}
              <div className="max-h-[54vh] overflow-y-auto px-2 py-1.5 space-y-0.5">
                {/* Row 0: All Wallet Networks Combined (Auto) */}
                {(!searchQuery.trim() ||
                  'semua jaringan all networks auto'.includes(searchQuery.trim().toLowerCase())) && (
                  <button
                    type="button"
                    onClick={handleSelectAllNetworks}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-xs transition-colors cursor-pointer ${
                      currencyMode !== 'DEMO' && fundingSource === 'ALL_NETWORKS'
                        ? 'bg-[#263d4d] text-white'
                        : 'text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    <div className="text-left min-w-0">
                      <div className="tabular-nums font-bold text-white text-[13px] truncate">
                        {allNetworksFormatted}
                      </div>
                      <div className="text-[10px] text-emerald-400 font-semibold truncate">
                        BNB · SOL · POL · TRX · ETH · BTC
                      </div>
                    </div>
                    <div className="w-[108px] shrink-0 flex items-center gap-2.5 justify-start">
                      <CurrencyBadgeIcon code="ALL" size={22} />
                      <div className="text-left leading-tight min-w-0">
                        <div className="font-bold text-white text-xs truncate">
                          {isId ? 'Semua' : 'All'}
                        </div>
                        <div className="text-[9px] text-slate-400 font-medium truncate">
                          {isId ? 'Multi-Chain' : 'Auto Pool'}
                        </div>
                      </div>
                    </div>
                  </button>
                )}

                {/* Wallet Coins & Networks */}
                {coinRows.map(row => {
                  const isSelected = currencyMode !== 'DEMO' && fundingSource === row.key;
                  const fiatEqText = formatRowBalance(row.valueUsd, row.amount, row.symbol);
                  return (
                    <button
                      key={row.key}
                      type="button"
                      onClick={() => handleSelectCoinRow(row)}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-xs transition-colors cursor-pointer ${
                        isSelected ? 'bg-[#263d4d] text-white' : 'text-slate-200 hover:bg-white/5'
                      }`}
                    >
                      <div className="text-left min-w-0">
                        <div className="tabular-nums font-bold text-white text-[13px] truncate">
                          {fiatEqText}
                        </div>
                        {prefs.displayInFiat && row.amount > 0 && row.symbol !== 'IDR' && (
                          <div className="text-[10px] tabular-nums text-slate-400 truncate">
                            {row.amount.toLocaleString('en-US', {
                              maximumFractionDigits: row.amount < 1 ? 6 : 4
                            })}{' '}
                            {row.symbol}
                          </div>
                        )}
                      </div>

                      <div className="w-[108px] shrink-0 flex items-center gap-2.5 justify-start">
                        <CurrencyBadgeIcon code={row.symbol} networkId={row.networkId} size={22} />
                        <div className="text-left leading-tight min-w-0">
                          <div className="font-bold text-white text-xs truncate">{row.symbol}</div>
                          <div className="text-[9px] text-slate-400 font-medium truncate">
                            {row.networkName}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}

                {/* Practice DEMO row */}
                {(!searchQuery.trim() || 'demo gratis practice'.includes(searchQuery.trim().toLowerCase())) && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCurrency('DEMO');
                      onCloseMenu();
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-xs transition-colors cursor-pointer ${
                      currencyMode === 'DEMO'
                        ? 'bg-[#263d4d] text-white'
                        : 'text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    <div className="tabular-nums font-bold text-[#00f0ff] text-[13px] truncate">
                      Rp {Math.round(demoBalanceIdr).toLocaleString('id-ID')}
                    </div>
                    <div className="w-[108px] shrink-0 flex items-center gap-2.5 justify-start">
                      <CurrencyBadgeIcon code="DEMO" size={22} />
                      <div className="text-left leading-tight">
                        <div className="font-bold text-white text-xs">DEMO</div>
                        <div className="text-[9px] text-slate-400 font-medium">
                          {isId ? 'Gratis' : 'Practice'}
                        </div>
                      </div>
                    </div>
                  </button>
                )}
              </div>

              {/* Sticky Footer: Pengaturan Dompet */}
              <div className="border-t border-white/10 bg-[#14232e]">
                <button
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    setFiatDropdownOpen(false);
                    setShowWalletSettings(true);
                  }}
                  className="w-full py-3.5 px-4 flex items-center justify-center gap-2 text-xs sm:text-sm font-bold text-white hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <Settings2 className="w-4 h-4 text-slate-300" />
                  <span>{isId ? 'Pengaturan Dompet' : 'Wallet Settings'}</span>
                </button>
              </div>
            </div>
          </>,
          document.body
        )}

      {/* Stake-Style "Pengaturan Dompet" Modal Portal */}
      {showWalletSettings &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div
              className="fixed inset-0"
              onClick={() => {
                setFiatDropdownOpen(false);
                setShowWalletSettings(false);
              }}
              aria-hidden="true"
            />
            <div className="relative z-10 w-full max-w-md bg-[#1a2c38] border border-[#2f4553] rounded-2xl shadow-2xl overflow-visible">
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <WalletIcon className="w-5 h-5 text-slate-300" />
                  <h3 className="text-base font-extrabold text-white">
                    {isId ? 'Pengaturan Dompet' : 'Wallet Settings'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFiatDropdownOpen(false);
                    setShowWalletSettings(false);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-5">
                {/* Tab Switcher: Kripto | Fiat */}
                <div className="inline-flex p-1 rounded-full bg-[#0f212e] border border-[#2f4553]">
                  <button
                    type="button"
                    onClick={() => handleToggleDisplayInFiat(false)}
                    className={`px-5 py-2 rounded-full text-xs font-extrabold transition-colors cursor-pointer ${
                      settingsTab === 'crypto' && !prefs.displayInFiat
                        ? 'bg-[#2f4553] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {isId ? 'Kripto' : 'Crypto'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleDisplayInFiat(true)}
                    className={`px-5 py-2 rounded-full text-xs font-extrabold transition-colors cursor-pointer ${
                      settingsTab === 'fiat' || prefs.displayInFiat
                        ? 'bg-[#2f4553] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Fiat
                  </button>
                </div>

                {/* Toggle 1: Hide zero balances */}
                <div className="flex items-start gap-3.5">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={prefs.hideZeroBalances}
                    onClick={() =>
                      updatePrefs(prev => ({ ...prev, hideZeroBalances: !prev.hideZeroBalances }))
                    }
                    className={`relative w-12 h-6 rounded-full transition-colors shrink-0 mt-0.5 cursor-pointer ${
                      prefs.hideZeroBalances ? 'bg-[#1475e1]' : 'bg-[#2f4553]'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        prefs.hideZeroBalances ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                  <div className="text-left">
                    <div className="text-sm font-bold text-white">
                      {isId ? 'Sembunyikan saldo nol' : 'Hide zero balances'}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                      {isId
                        ? 'Saldo nol Anda tidak akan ditampilkan di daftar dompet Anda.'
                        : 'Your zero balances will not be displayed in your wallet list.'}
                    </p>
                  </div>
                </div>

                {/* Toggle 2: Display currency in fiat */}
                <div className="flex items-start gap-3.5">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={prefs.displayInFiat}
                    onClick={() => handleToggleDisplayInFiat(!prefs.displayInFiat)}
                    className={`relative w-12 h-6 rounded-full transition-colors shrink-0 mt-0.5 cursor-pointer ${
                      prefs.displayInFiat ? 'bg-[#1475e1]' : 'bg-[#2f4553]'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        prefs.displayInFiat ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                  <div className="text-left">
                    <div className="text-sm font-bold text-white">
                      {isId ? 'Tampilkan mata uang dalam fiat' : 'Display currency in fiat'}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                      {displayFiatSubtitle}
                    </p>
                  </div>
                </div>

                {/* Searchable Fiat Currency Picker with Vector Flags */}
                <div className="relative pt-1">
                  {fiatDropdownOpen && (
                    <div className="absolute bottom-full left-0 right-0 mb-2 bg-[#213743] border border-[#2f4553] rounded-2xl shadow-2xl overflow-hidden z-30">
                      <div className="p-2.5 border-b border-white/10">
                        <div className="flex items-center gap-2 px-3 h-10 rounded-xl bg-[#0f212e] border border-[#2f4553]">
                          <Search className="w-4 h-4 text-slate-400 shrink-0" />
                          <input
                            type="text"
                            value={fiatSearch}
                            onChange={e => setFiatSearch(e.target.value)}
                            placeholder={isId ? 'Cari' : 'Search'}
                            className="w-full bg-transparent text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none"
                          />
                        </div>
                      </div>
                      <div className="max-h-56 overflow-y-auto p-1.5 space-y-0.5">
                        {filteredFiats.map(fiat => {
                          const isCurrent = activeFiatMeta.code === fiat.code;
                          return (
                            <button
                              key={fiat.code}
                              type="button"
                              onClick={() => handleSelectFiatInSettings(fiat.code)}
                              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                                isCurrent ? 'bg-[#2f4553] text-white' : 'hover:bg-white/5 text-slate-200'
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <CurrencyBadgeIcon code={fiat.code} size={22} />
                                <div>
                                  <div className="text-xs sm:text-sm font-extrabold text-white">
                                    {fiat.code}
                                  </div>
                                  <div className="text-[11px] text-slate-400">
                                    {isId ? fiat.nameId : fiat.nameEn}
                                  </div>
                                </div>
                              </div>
                              {isCurrent && <Check className="w-4 h-4 text-[#1475e1]" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setFiatDropdownOpen(v => !v)}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#213743] hover:bg-[#2a4452] border border-[#2f4553] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 text-left">
                      <CurrencyBadgeIcon code={activeFiatMeta.code} size={24} />
                      <div>
                        <div className="text-xs sm:text-sm font-extrabold text-white">
                          {activeFiatMeta.code}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {isId ? activeFiatMeta.nameId : activeFiatMeta.nameEn}
                        </div>
                      </div>
                    </div>
                    {fiatDropdownOpen ? (
                      <ChevronDown className="w-4 h-4 text-slate-300" />
                    ) : (
                      <ChevronUp className="w-4 h-4 text-slate-300" />
                    )}
                  </button>
                </div>

                {/* Done Button */}
                <button
                  type="button"
                  onClick={() => {
                    setFiatDropdownOpen(false);
                    setShowWalletSettings(false);
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#1475e1] hover:bg-[#1e84f5] text-white text-xs sm:text-sm font-extrabold transition-colors cursor-pointer"
                >
                  {isId ? 'Selesai' : 'Done'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
