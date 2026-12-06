import React from 'react';
import { Check, ChevronDown, Coins, Globe, Layers, RotateCcw, Wallet as WalletIcon } from 'lucide-react';
import {
  GAME_CURRENCY_LIST,
  GameBetCurrency,
  WalletFundingSource,
  WalletGamePortfolio,
  convertUsdToGameCurrency,
  formatGameBalanceText,
  getFundingSourceDisplayLabel,
  getGameCurrencyMeta
} from '../services/gameWalletBridge';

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
  const activeMeta = getGameCurrencyMeta(currencyMode);
  const sourceShortLabel = getFundingSourceDisplayLabel(fundingSource, portfolio, isId);

  const wrapperBg =
    accentTheme === 'mint'
      ? 'bg-[#0e1f26] border-[#1b343f]'
      : accentTheme === 'amber'
      ? 'bg-[#0b1322] border-[#263450]'
      : 'bg-[#091620] border-[#22394a]';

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
      : 'bg-[#0f212e] border-[#243d4f]';

  const computeModeBalance = (code: GameBetCurrency) => {
    if (code === 'DEMO') return demoBalanceIdr;
    if (fundingSource && fundingSource !== 'ALL_NETWORKS') {
      const picked = portfolio.assets.find(a => a.key === fundingSource);
      if (!picked) return 0;
      if (picked.symbol === code) return picked.amount;
      return convertUsdToGameCurrency(picked.valueUsd, code, idrPerUsd);
    }
    return convertUsdToGameCurrency(portfolio.totalUsd, code, idrPerUsd);
  };

  return (
    <div className={`relative flex items-center border rounded-xl p-0.5 shadow-inner ${wrapperBg}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={onToggleMenu}
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-white/5 transition-colors min-h-[36px] cursor-pointer disabled:opacity-60"
      >
        <span
          className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-black shrink-0 ${activeMeta.badgeBgClass}`}
        >
          {activeMeta.badge}
        </span>
        <div className="text-left leading-tight">
          <div className="text-xs font-extrabold text-white font-mono tabular-nums whitespace-nowrap flex items-center gap-1">
            <span>{currencyMode}</span>
            <span>{formatGameBalanceText(activeBalance, currencyMode)}</span>
          </div>
          {currencyMode !== 'DEMO' && (
            <div className="text-[9px] text-slate-400 font-semibold truncate max-w-[130px] hidden xs:block">
              {sourceShortLabel}
            </div>
          )}
        </div>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
      </button>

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

      {isOpenMenu && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={onCloseMenu}
            aria-hidden="true"
          />
          <div
            className={`absolute top-full left-1/2 -translate-x-1/2 sm:left-0 sm:translate-x-0 mt-1.5 w-[310px] sm:w-[330px] max-h-[75vh] overflow-y-auto border rounded-2xl shadow-2xl p-2 z-40 space-y-2 ${dropdownBg}`}
          >
            {/* Section 1: Display & Betting Currency */}
            <div>
              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Globe className="w-3 h-3 text-[#00f0ff]" />
                  {isId ? 'Mata Uang Taruhan' : 'Betting Currency'}
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  Total ${portfolio.totalUsd.toFixed(2)}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-0.5">
                {GAME_CURRENCY_LIST.map(item => {
                  const val = computeModeBalance(item.code);
                  const active = currencyMode === item.code;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => {
                        onSelectCurrency(item.code);
                        onCloseMenu();
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1a3345] text-white font-bold border border-[#00f0ff]/35'
                          : 'text-slate-300 hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center text-[9px] font-black shrink-0 ${item.badgeBgClass}`}
                        >
                          {item.badge}
                        </span>
                        <div className="text-left truncate">
                          <span className="font-extrabold">{item.code}</span>
                          <span className="text-[10px] text-slate-400 ml-1.5">
                            {isId ? item.nameId : item.nameEn}
                          </span>
                        </div>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-[#00f0ff] shrink-0 ml-2">
                        {formatGameBalanceText(val, item.code)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 2: Multi-Chain Wallet Source (BNB, SOL, POL, TRX, ETH, BTC, USDT, IDR, etc.) */}
            {currencyMode !== 'DEMO' && (
              <div className="border-t border-white/10 pt-2">
                <div className="flex items-center justify-between px-2 py-1">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Layers className="w-3 h-3 text-emerald-400" />
                    {isId ? 'Sumber Saldo Jaringan' : 'Wallet Network Source'}
                  </span>
                  <span className="text-[10px] text-emerald-400 font-semibold">
                    {portfolio.positiveAssets.length} {isId ? 'Aset Aktif' : 'Active'}
                  </span>
                </div>

                <div className="space-y-1 max-h-48 overflow-y-auto pr-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectFundingSource('ALL_NETWORKS');
                      onCloseMenu();
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                      fundingSource === 'ALL_NETWORKS'
                        ? 'bg-emerald-500/15 text-white border border-emerald-400/40'
                        : 'text-slate-300 hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-left">
                      <Check
                        className={`w-3.5 h-3.5 shrink-0 ${
                          fundingSource === 'ALL_NETWORKS' ? 'text-emerald-400' : 'opacity-0'
                        }`}
                      />
                      <div>
                        <div className="font-extrabold">
                          {isId ? 'Semua Jaringan Wallet (Auto)' : 'All Wallet Networks (Auto)'}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          BNB · SOL · POL · TRX · ETH · BTC · USDT · IDR
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-emerald-300 shrink-0 ml-2">
                      ${portfolio.totalUsd.toFixed(2)}
                    </span>
                  </button>

                  {portfolio.positiveAssets.length === 0 ? (
                    <div className="px-3 py-2 text-[11px] text-slate-400 text-center">
                      {isId
                        ? 'Belum ada aset bernilai di dompet Anda.'
                        : 'No positive balances found across wallet networks.'}
                    </div>
                  ) : (
                    portfolio.positiveAssets.map(asset => {
                      const active = fundingSource === asset.key;
                      const convAmt =
                        asset.symbol === currencyMode
                          ? asset.amount
                          : convertUsdToGameCurrency(asset.valueUsd, currencyMode, idrPerUsd);
                      return (
                        <button
                          key={asset.key}
                          type="button"
                          onClick={() => {
                            onSelectFundingSource(asset.key);
                            onCloseMenu();
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1a3345] text-white border border-[#00f0ff]/40'
                              : 'text-slate-300 hover:bg-white/5 border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-2 text-left min-w-0">
                            <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <div className="min-w-0">
                              <div className="font-bold truncate">
                                {asset.symbol}{' '}
                                <span className="text-[10px] font-normal text-slate-400">
                                  ({asset.networkName})
                                </span>
                              </div>
                              <div className="text-[10px] font-mono text-slate-400">
                                {asset.amount.toLocaleString('en-US', {
                                  maximumFractionDigits: asset.amount < 1 ? 6 : 4
                                })}{' '}
                                {asset.symbol} · ${asset.valueUsd.toFixed(2)}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono tabular-nums text-[11px] font-bold text-[#00f0ff] shrink-0 ml-2">
                            {formatGameBalanceText(convAmt, currencyMode)} {currencyMode}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
