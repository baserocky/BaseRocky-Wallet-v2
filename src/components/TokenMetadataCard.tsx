import React, { useState } from 'react';
import {
  ShieldCheck,
  ExternalLink,
  Copy,
  Check,
  Globe,
  FileText,
  Twitter,
  Send,
  Github,
  Award,
  Layers,
  Coins,
  TrendingUp,
  TrendingDown,
  Info,
  Flame,
  Lock,
  Zap
} from 'lucide-react';
import { TokenMetadata, NetworkId } from '../types';
import { getTokenMetadata } from '../services/tokenMetadata';
import { SUPPORTED_NETWORKS } from '../services/networks';
import { NativeBridge } from '../services/nativeBridge';
import { formatAddress } from '../services/crypto';
import { useWallet } from '../context/WalletContext';

interface TokenMetadataCardProps {
  symbol: string;
  networkId?: NetworkId;
  customMetadata?: Partial<TokenMetadata> & { isNative?: boolean };
  currentPriceUsd?: number;
}

export const TokenMetadataCard: React.FC<TokenMetadataCardProps> = ({
  symbol,
  networkId,
  customMetadata,
  currentPriceUsd
}) => {
  const { settings, t } = useWallet();
  const isId = settings.language === 'id';
  const meta = getTokenMetadata(symbol, networkId, customMetadata);
  const [copiedAddr, setCopiedAddr] = useState(false);
  const network = networkId ? SUPPORTED_NETWORKS[networkId] : undefined;

  const isNativeAsset =
    !meta.contractAddress ||
    meta.contractAddress === 'native' ||
    meta.contractAddress === '0x0000000000000000000000000000000000000000' ||
    customMetadata?.isNative ||
    meta.standard?.toLowerCase().includes('native');

  const handleCopyContract = () => {
    if (!meta.contractAddress || isNativeAsset) return;
    NativeBridge.copyToClipboard(meta.contractAddress);
    NativeBridge.hapticFeedback('success');
    setCopiedAddr(true);
    setTimeout(() => setCopiedAddr(false), 2000);
  };

  const parseSupplyNum = (supplyStr?: string): number => {
    if (!supplyStr) return 0;
    const clean = supplyStr.replace(/,/g, '').match(/([0-9]+(\.[0-9]+)?)/);
    if (!clean) return 0;
    let num = parseFloat(clean[1]);
    const upper = supplyStr.toUpperCase();
    if (upper.includes('TRILLION') || /\d\s*T\b/.test(upper)) num *= 1e12;
    else if (upper.includes('BILLION') || /\d\s*B\b/.test(upper)) num *= 1e9;
    else if (upper.includes('MILLION') || /\d\s*M\b/.test(upper)) num *= 1e6;
    return Number.isFinite(num) && num > 0 ? num : 0;
  };

  const formatCompactUsd = (val?: number): string => {
    if (!val || !Number.isFinite(val) || val <= 0) return '—';
    if (val >= 1e12) return '$' + (val / 1e12).toFixed(2) + 'T';
    if (val >= 1e9) return '$' + (val / 1e9).toFixed(2) + 'B';
    if (val >= 1e6) return '$' + (val / 1e6).toFixed(2) + 'M';
    if (val >= 1e3) return '$' + (val / 1e3).toFixed(2) + 'K';
    return '$' + val.toFixed(2);
  };

  const circSupplyNum = parseSupplyNum(meta.circulatingSupply);
  const totalSupplyNum = parseSupplyNum(meta.totalSupply);
  const curPrice =
    currentPriceUsd && currentPriceUsd > 0
      ? currentPriceUsd
      : meta.marketCapUsd && circSupplyNum > 0
        ? meta.marketCapUsd / circSupplyNum
        : 1;

  // Dynamic live Market Cap and FDV synced strictly with currentPriceUsd
  const liveMarketCapUsd =
    currentPriceUsd && currentPriceUsd > 0 && circSupplyNum > 0
      ? currentPriceUsd * circSupplyNum
      : meta.marketCapUsd;
  const liveFdvUsd =
    currentPriceUsd && currentPriceUsd > 0 && totalSupplyNum > 0
      ? currentPriceUsd * totalSupplyNum
      : liveMarketCapUsd || meta.fdvUsd;

  // ATH & ATL calculations
  const athDrawdown = meta.allTimeHighUsd && curPrice
    ? (((curPrice - meta.allTimeHighUsd) / meta.allTimeHighUsd) * 100).toFixed(1)
    : null;

  const atlGain = meta.allTimeLowUsd && curPrice
    ? (((curPrice - meta.allTimeLowUsd) / meta.allTimeLowUsd) * 100).toFixed(1)
    : null;

  return (
    <div className="space-y-4 text-xs select-none">
      {/* 1. Header / Verification & Tags */}
      <div className="p-4 bg-[#11161d] border border-[#212835] rounded-3xl space-y-3 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-sm text-white">{meta.name} ({meta.symbol})</span>
            {meta.verified && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-[#00f0ff] text-[10px] font-extrabold border border-[#00f0ff]/20">
                <ShieldCheck className="w-3.5 h-3.5" />
                {isId ? 'Terverifikasi' : 'Verified'}
              </span>
            )}
          </div>
          {meta.rank && (
            <span className="px-2 py-0.5 rounded-xl bg-[#1c2430] text-slate-300 font-mono text-[10px] font-bold border border-[#273344]">
              Rank #{meta.rank}
            </span>
          )}
        </div>

        {/* Description */}
        {meta.description && (
          <p className="text-slate-400 text-xs leading-relaxed">
            {meta.description}
          </p>
        )}

        {/* Tags */}
        {meta.tags && meta.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {meta.tags.map(tag => (
              <span
                key={tag}
                className="px-2 py-0.5 bg-[#161c24] text-slate-300 rounded-lg text-[10px] font-semibold border border-[#212835]"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 2. Key Token Market Metrics Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="p-3.5 bg-[#11161d] border border-[#212835] rounded-2xl space-y-1">
          <div className="text-[10px] text-slate-400 font-medium flex items-center justify-between">
            <span>{t('marketCap')}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#00d182] animate-pulse" />
          </div>
          <div className="text-sm font-extrabold text-white font-mono">
            {formatCompactUsd(liveMarketCapUsd)}
          </div>
        </div>

        <div className="p-3.5 bg-[#11161d] border border-[#212835] rounded-2xl space-y-1">
          <div className="text-[10px] text-slate-400 font-medium">{t('tradingVolume24h')}</div>
          <div className="text-sm font-extrabold text-[#00f0ff] font-mono">
            {meta.volume24hUsd ? '$' + meta.volume24hUsd : '—'}
          </div>
        </div>

        <div className="p-3.5 bg-[#11161d] border border-[#212835] rounded-2xl space-y-1">
          <div className="text-[10px] text-slate-400 font-medium flex items-center justify-between">
            <span>{t('fullyDilutedFdv')}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#00f0ff] animate-pulse" />
          </div>
          <div className="text-sm font-extrabold text-white font-mono">
            {formatCompactUsd(liveFdvUsd)}
          </div>
        </div>

        <div className="p-3.5 bg-[#11161d] border border-[#212835] rounded-2xl space-y-1">
          <div className="text-[10px] text-slate-400 font-medium">{t('totalHolders')}</div>
          <div className="text-sm font-extrabold text-white font-mono">
            {meta.holdersCount || '—'}
          </div>
        </div>
      </div>

      {/* 3. On-Chain Contract & Technical Specifications */}
      <div className="p-4 bg-[#11161d] border border-[#212835] rounded-3xl space-y-3 shadow-sm">
        <div className="flex items-center justify-between border-b border-[#212835] pb-2.5">
          <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
            <Coins className="w-3.5 h-3.5 text-[#00f0ff]" />
            {t('tokenOnChainSpecs')}
          </h4>
          <span className="text-[10px] text-slate-400 font-mono">
            {network?.name || 'EVM / SPL'}
          </span>
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex justify-between items-center py-1">
            <span className="text-slate-400">{t('tokenStandard')}</span>
            <span className="text-white font-mono font-semibold">{meta.standard}</span>
          </div>

          <div className="flex justify-between items-center py-1">
            <span className="text-slate-400">{t('decimals')}</span>
            <span className="text-white font-mono font-semibold">{meta.decimals}</span>
          </div>

          <div className="flex justify-between items-center py-1">
            <span className="text-slate-400">{t('circulatingSupply')}</span>
            <span className="text-white font-mono font-semibold">{meta.circulatingSupply || '—'}</span>
          </div>

          <div className="flex justify-between items-center py-1">
            <span className="text-slate-400">{t('totalSupply')}</span>
            <span className="text-white font-mono font-semibold">{meta.totalSupply || '—'}</span>
          </div>

          {/* Contract Address / Protocol Asset Row */}
          <div className="flex justify-between items-center py-1 border-t border-[#212835]/60 pt-2">
            <span className="text-slate-400">
              {isNativeAsset ? (isId ? 'Tipe Kontrak' : 'Contract Type') : t('contractAddress')}
            </span>
            {isNativeAsset ? (
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-emerald-400 text-[11px] bg-emerald-500/15 px-2.5 py-0.5 rounded-lg border border-emerald-500/20 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-400" />
                  {isId ? 'Koin Protokol Native' : 'Native Protocol Coin'}
                </span>
                {network?.blockExplorerUrl && (
                  <a
                    href={meta.blockExplorerUrl || network.blockExplorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1 text-slate-400 hover:text-[#00f0ff] rounded bg-[#1c2430]"
                    title={isId ? `Buka Explorer ${network.name}` : `Open ${network.name} Explorer`}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ) : meta.contractAddress && meta.contractAddress !== 'native' ? (
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-white text-[11px] bg-[#161c24] px-2 py-0.5 rounded-lg border border-[#212835]">
                  {formatAddress(meta.contractAddress, 6, 4)}
                </span>
                <button
                  type="button"
                  onClick={handleCopyContract}
                  className="p-1 text-slate-400 hover:text-white rounded bg-[#1c2430]"
                  title={t('copyAddressTitle')}
                >
                  {copiedAddr ? <Check className="w-3.5 h-3.5 text-[#00f0ff]" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                {meta.blockExplorerUrl && (
                  <a
                    href={meta.blockExplorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1 text-slate-400 hover:text-[#00f0ff] rounded bg-[#1c2430]"
                    title={t('viewInExplorer')}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ) : null}
          </div>

          {isNativeAsset && (
            <div className="text-[10px] text-slate-400 bg-[#161c24]/90 p-2 rounded-xl border border-[#212835] flex items-start gap-1.5 leading-relaxed">
              <Info className="w-3.5 h-3.5 text-[#00f0ff] shrink-0 mt-0.5" />
              <span>
                {isId
                  ? `Aset ini merupakan koin gas bawaan langsung protokol ${network?.name || 'blockchain'} (tanpa smart contract perantara). Digunakan untuk eksekusi biaya gas dan transfer on-chain.`
                  : `This asset is the native protocol gas coin on ${network?.name || 'blockchain'} (no intermediary smart contract). Used directly for on-chain gas and transfers.`}
              </span>
            </div>
          )}

          {/* Security Audit */}
          {meta.securityAudit && (
            <div className="flex justify-between items-center py-1 border-t border-[#212835]/60 pt-2 text-[11px]">
              <span className="text-slate-400">{t('securityAudit')}</span>
              <span className="text-emerald-400 font-semibold flex items-center gap-1 text-right max-w-[200px] truncate">
                <ShieldCheck className="w-3 h-3 shrink-0" />
                {meta.securityAudit}
              </span>
            </div>
          )}

          {/* Custom Feature Badges if created token */}
          {meta.features && (
            <div className="pt-2 border-t border-[#212835]/60 flex flex-wrap gap-1.5">
              {meta.features.mintable && (
                <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 text-[10px] font-bold">
                  Mintable
                </span>
              )}
              {meta.features.burnable && (
                <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                  Burnable
                </span>
              )}
              {meta.features.antiWhale && (
                <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                  Anti-Whale Shield
                </span>
              )}
              {meta.features.taxFeePercent !== undefined && meta.features.taxFeePercent > 0 && (
                <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[10px] font-bold">
                  Tax {meta.features.taxFeePercent}%
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 4. Historical All-Time Performance */}
      {(meta.allTimeHighUsd || meta.allTimeLowUsd) && (
        <div className="p-4 bg-[#11161d] border border-[#212835] rounded-3xl space-y-3 shadow-sm">
          <h4 className="text-xs font-bold text-white flex items-center gap-1.5 border-b border-[#212835] pb-2.5">
            <Award className="w-3.5 h-3.5 text-amber-400" />
            {isId ? 'Rekor Harga Historis (ATH / ATL)' : 'Historical Price Records (ATH / ATL)'}
          </h4>

          <div className="space-y-3">
            {meta.allTimeHighUsd && (
              <div className="flex justify-between items-center">
                <div>
                  <div className="text-slate-400 font-medium">{t('allTimeHigh')}</div>
                  <div className="text-[10px] text-slate-500">{meta.allTimeHighDate || (isId ? 'Historis' : 'Historical')}</div>
                </div>
                <div className="text-right">
                  <div className="text-white font-bold font-mono">
                    ${meta.allTimeHighUsd >= 1 ? meta.allTimeHighUsd.toLocaleString() : meta.allTimeHighUsd.toFixed(6)}
                  </div>
                  {athDrawdown && (
                    <div className="text-rose-400 font-mono text-[10px] font-semibold">
                      {athDrawdown}% {t('fromATH')}
                    </div>
                  )}
                </div>
              </div>
            )}

            {meta.allTimeLowUsd && (
              <div className="flex justify-between items-center pt-2 border-t border-[#212835]/60">
                <div>
                  <div className="text-slate-400 font-medium">{t('allTimeLow')}</div>
                  <div className="text-[10px] text-slate-500">{meta.allTimeLowDate || (isId ? 'Historis' : 'Historical')}</div>
                </div>
                <div className="text-right">
                  <div className="text-white font-bold font-mono">
                    ${meta.allTimeLowUsd >= 1 ? meta.allTimeLowUsd.toLocaleString() : meta.allTimeLowUsd.toFixed(6)}
                  </div>
                  {atlGain && (
                    <div className="text-emerald-400 font-mono text-[10px] font-semibold">
                      +{atlGain}% {t('fromATL')}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. Official Community & Research Links */}
      <div className="p-4 bg-[#11161d] border border-[#212835] rounded-3xl space-y-3 shadow-sm">
        <h4 className="text-xs font-bold text-white flex items-center gap-1.5 border-b border-[#212835] pb-2.5">
          <Globe className="w-3.5 h-3.5 text-[#00f0ff]" />
          {isId ? 'Tautan Resmi & Riset Komunitas' : 'Official Links & Community Research'}
        </h4>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {meta.officialWebsite && (
            <a
              href={meta.officialWebsite}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 p-2.5 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-2xl text-slate-300 hover:text-white transition-all text-[11px] font-semibold"
            >
              <Globe className="w-3.5 h-3.5 text-[#00f0ff]" />
              <span>Website</span>
              <ExternalLink className="w-3 h-3 text-slate-500 ml-auto" />
            </a>
          )}

          {meta.whitepaperUrl && (
            meta.symbol === 'BROCK' ||
            meta.whitepaperUrl === '#whitepaper' ||
            meta.whitepaperUrl.includes('baserocky.xyz/whitepaper') ? (
              <button
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  window.dispatchEvent(new CustomEvent('open-whitepaper-modal'));
                }}
                className="flex items-center gap-1.5 p-2.5 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-2xl text-slate-300 hover:text-white transition-all text-[11px] font-semibold cursor-pointer text-left"
              >
                <FileText className="w-3.5 h-3.5 text-amber-400" />
                <span>Whitepaper</span>
                <ExternalLink className="w-3 h-3 text-slate-500 ml-auto" />
              </button>
            ) : (
              <a
                href={meta.whitepaperUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 p-2.5 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-2xl text-slate-300 hover:text-white transition-all text-[11px] font-semibold"
              >
                <FileText className="w-3.5 h-3.5 text-amber-400" />
                <span>Whitepaper</span>
                <ExternalLink className="w-3 h-3 text-slate-500 ml-auto" />
              </a>
            )
          )}

          {meta.twitterUrl && (
            <a
              href={meta.twitterUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 p-2.5 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-2xl text-slate-300 hover:text-white transition-all text-[11px] font-semibold"
            >
              <Twitter className="w-3.5 h-3.5 text-[#1DA1F2]" />
              <span>Twitter / X</span>
              <ExternalLink className="w-3 h-3 text-slate-500 ml-auto" />
            </a>
          )}

          {meta.telegramUrl && (
            <a
              href={meta.telegramUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 p-2.5 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-2xl text-slate-300 hover:text-white transition-all text-[11px] font-semibold"
            >
              <Send className="w-3.5 h-3.5 text-[#229ED9]" />
              <span>Telegram</span>
              <ExternalLink className="w-3 h-3 text-slate-500 ml-auto" />
            </a>
          )}

          {meta.githubUrl && (
            <a
              href={meta.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 p-2.5 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-2xl text-slate-300 hover:text-white transition-all text-[11px] font-semibold"
            >
              <Github className="w-3.5 h-3.5 text-white" />
              <span>GitHub</span>
              <ExternalLink className="w-3 h-3 text-slate-500 ml-auto" />
            </a>
          )}

          {meta.dexScreenerUrl && (
            <a
              href={meta.dexScreenerUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 p-2.5 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-2xl text-slate-300 hover:text-white transition-all text-[11px] font-semibold"
            >
              <Zap className="w-3.5 h-3.5 text-emerald-400" />
              <span>DexScreener</span>
              <ExternalLink className="w-3 h-3 text-slate-500 ml-auto" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
