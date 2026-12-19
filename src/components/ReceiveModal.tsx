import React, { useState, useMemo } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { SUPPORTED_NETWORKS } from '../services/networks';
import { formatAddress, deriveSolanaAddress, deriveTronAddress } from '../services/crypto';
import { CryptoIcon } from './CryptoIcon';
import { NetworkId, Token } from '../types';
import {
  X,
  Search,
  Link,
  ChevronRight,
  ChevronDown,
  Copy,
  Check,
  Share2,
  AlertTriangle,
  ArrowLeft,
  DollarSign
} from 'lucide-react';

interface ReceiveModalProps {
  onClose: () => void;
}

interface MultiChainOption {
  symbol: string;
  name: string;
  badge: string;
  chainName: string;
  networkId: NetworkId;
  address?: string;
  decimals: number;
  logoUrl?: string;
}

const POPULAR_RECEIVE_TOKENS: MultiChainOption[] = [
  {
    symbol: 'USDT',
    name: 'Tether USD',
    badge: 'Multi-chain',
    chainName: 'Ethereum / BNB / Base / Polygon / Arbitrum',
    networkId: 'ethereum',
    decimals: 6
  },
  {
    symbol: 'USDC',
    name: 'USD Coin',
    badge: 'Multi-chain',
    chainName: 'Ethereum / Base / Arbitrum / Solana',
    networkId: 'base-mainnet',
    decimals: 6
  },
  {
    symbol: 'ETH',
    name: 'Ethereum',
    badge: 'Multi-chain',
    chainName: 'Ethereum / Base / Arbitrum / Optimism',
    networkId: 'ethereum',
    decimals: 18
  },
  {
    symbol: 'BNB',
    name: 'BNB Chain',
    badge: 'BNB Chain',
    chainName: 'BNB Smart Chain (BEP20)',
    networkId: 'bsc',
    decimals: 18
  },
  {
    symbol: 'POL',
    name: 'Polygon Ecosystem Token',
    badge: 'Polygon',
    chainName: 'Polygon POS Network',
    networkId: 'polygon',
    decimals: 18
  },
  {
    symbol: 'BGB',
    name: 'Bitget Token',
    badge: 'Multi-chain',
    chainName: 'Ethereum / Base Mainnet',
    networkId: 'ethereum',
    decimals: 18
  },
  {
    symbol: 'ARB',
    name: 'Arbitrum Token',
    badge: 'Arbitrum',
    chainName: 'Arbitrum One',
    networkId: 'arbitrum',
    decimals: 18
  },
  {
    symbol: 'OP',
    name: 'Optimism Token',
    badge: 'Optimism',
    chainName: 'OP Mainnet',
    networkId: 'optimism',
    decimals: 18
  },
  {
    symbol: 'SOL',
    name: 'Solana',
    badge: 'Solana',
    chainName: 'Solana Mainnet Beta',
    networkId: 'solana',
    decimals: 9
  },
  {
    symbol: 'TRX',
    name: 'TRON',
    badge: 'TRC-20',
    chainName: 'TRON Mainnet',
    networkId: 'tron',
    decimals: 6
  },
  {
    symbol: 'DOGE',
    name: 'Dogecoin',
    badge: 'Multi-chain',
    chainName: 'BNB Chain / Doge',
    networkId: 'bsc',
    decimals: 8
  },
  {
    symbol: 'XAUT',
    name: 'Tether Gold',
    badge: 'Ethereum',
    chainName: 'Ethereum Mainnet',
    networkId: 'ethereum',
    decimals: 6
  }
];

export const ReceiveModal: React.FC<ReceiveModalProps> = ({ onClose }) => {
  const { activeAccount, activeNetworkId, switchNetwork, tokens: userTokens, livePrices, formatCurrency, t, language } = useWallet();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedToken, setSelectedToken] = useState<MultiChainOption | null>(null);
  const [selectedNetwork, setSelectedNetwork] = useState<NetworkId>(activeNetworkId);
  const [copied, setCopied] = useState(false);
  const [receiveAmount, setReceiveAmount] = useState<string>('');
  const [showAmountInput, setShowAmountInput] = useState(false);

  const userAddress = activeAccount?.address || '0x0000000000000000000000000000000000000000';
  const currentNetwork =
    (selectedNetwork && selectedNetwork !== 'all' ? SUPPORTED_NETWORKS[selectedNetwork] : undefined) ||
    (activeNetworkId !== 'all' ? SUPPORTED_NETWORKS[activeNetworkId] : undefined) ||
    SUPPORTED_NETWORKS['ethereum'];
  const effectiveAddress = selectedNetwork === 'solana'
    ? deriveSolanaAddress(userAddress)
    : selectedNetwork === 'tron'
    ? deriveTronAddress(userAddress)
    : userAddress;

  // Combine user tokens from wallet + popular multi-chain tokens
  const receiveList = useMemo(() => {
    const list: MultiChainOption[] = [];
    const addedSymbols = new Set<string>();

    // 1. User wallet tokens first
    userTokens.forEach(t => {
      list.push({
        symbol: t.symbol,
        name: t.name,
        badge: t.isNative ? 'Native' : 'Token',
        chainName: SUPPORTED_NETWORKS[t.networkId]?.name || 'Mainnet',
        networkId: t.networkId,
        decimals: t.decimals,
        logoUrl: t.logoUrl
      });
      addedSymbols.add(t.symbol.toUpperCase());
    });

    // 2. Popular multi-chain tokens
    POPULAR_RECEIVE_TOKENS.forEach(pt => {
      if (!addedSymbols.has(pt.symbol.toUpperCase())) {
        list.push(pt);
      }
    });

    return list;
  }, [userTokens]);

  const filteredTokens = useMemo(() => {
    return receiveList.filter(
      t =>
        t.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.chainName.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [receiveList, searchQuery]);

  const handleCopy = (text: string) => {
    NativeBridge.copyToClipboard(text);
    NativeBridge.hapticFeedback('success');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSelectToken = (tok: MultiChainOption) => {
    NativeBridge.hapticFeedback('light');
    setSelectedToken(tok);
    setSelectedNetwork(tok.networkId);
    if (tok.networkId !== activeNetworkId) {
      switchNetwork(tok.networkId);
    }
  };

  // QR Code payload
  const qrData = useMemo(() => {
    if (selectedNetwork === 'solana') {
      if (receiveAmount && parseFloat(receiveAmount) > 0) {
        return `solana:${effectiveAddress}?amount=${receiveAmount}`;
      }
      return effectiveAddress;
    }
    if (selectedNetwork === 'tron') {
      return effectiveAddress;
    }
    if (receiveAmount && parseFloat(receiveAmount) > 0) {
      return `ethereum:${effectiveAddress}@${currentNetwork.chainId}?value=${receiveAmount}`;
    }
    return effectiveAddress;
  }, [effectiveAddress, selectedNetwork, currentNetwork, receiveAmount]);

  const liveP = selectedToken ? livePrices[selectedToken.symbol] : null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end justify-center select-none animate-fade-in">
      <div className="w-full max-w-xl bg-[#161c24] border-t border-[#212835] rounded-t-[32px] p-5 pb-8 space-y-4 shadow-2xl animate-slide-up max-h-[92vh] flex flex-col">
        {/* Top Handle Bar */}
        <div className="w-12 h-1 bg-slate-600 rounded-full mx-auto shrink-0" />

        {!selectedToken ? (
          /* List Mode (Screenshot 4) */
          <>
            {/* Header */}
            <div className="flex items-center justify-between pt-1 shrink-0">
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-white tracking-tight">{t('receiveAssets')}</h2>
              </div>
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  onClose();
                }}
                className="w-8 h-8 rounded-full bg-[#1c2430] hover:bg-[#252e3e] text-slate-400 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Search Input */}
            <div className="relative shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={t('searchTokenOrNetwork')}
                className="w-full bg-[#1c2430] border border-[#2b3749] rounded-2xl py-3 pl-10 pr-4 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff] transition-all"
              />
            </div>

            {/* Select receiving network banner */}
            <div
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                handleSelectToken(receiveList[0]);
              }}
              className="p-3.5 bg-gradient-to-r from-[#1c2430] to-[#161c24] hover:border-[#00f0ff]/40 border border-[#2b3749] rounded-2xl flex items-center justify-between cursor-pointer transition-all shrink-0 group"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-[#00f0ff]/10 text-[#00f0ff] flex items-center justify-center font-bold">
                  <Link className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-white group-hover:text-[#00f0ff] transition-colors">
                    {t('currentNetworkLabel')} {currentNetwork.name}
                  </span>
                  <div className="text-[11px] text-slate-400">{t('tapTokenToViewAddress')}</div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white" />
            </div>

            {/* Token List */}
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 divide-y divide-[#212835]/40">
              {filteredTokens.map((tok, idx) => {
                const userTok = userTokens.find(u => u.symbol === tok.symbol);
                const price = livePrices[tok.symbol]?.priceUsd || (userTok?.priceUsd) || 1.0;
                const bal = userTok?.balance || '0.00';

                return (
                  <div
                    key={`${tok.symbol}_${idx}`}
                    onClick={() => handleSelectToken(tok)}
                    className="p-3 bg-[#1c2430]/60 hover:bg-[#1c2430] border border-[#2b3749]/60 hover:border-[#2b3749] rounded-2xl flex items-center justify-between cursor-pointer transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <CryptoIcon symbol={tok.symbol} logoUrl={tok.logoUrl} size={40} chainBadge={tok.symbol === 'BNB' ? 'BSC' : tok.symbol === 'POL' ? 'POL' : 'MAIN'} />

                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-extrabold text-white group-hover:text-[#00f0ff] transition-colors">
                            {tok.symbol}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#212835] text-slate-400 font-medium">
                            {tok.badge}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[180px]">
                          {tok.chainName}
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-sm font-bold text-white font-mono">{bal}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        ${price < 1 ? price.toFixed(4) : price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          /* Token QR Code Details Sheet */
          <div className="space-y-4 pt-1 animate-fade-in text-center flex-1 overflow-y-auto pr-1">
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <button
                onClick={() => setSelectedToken(null)}
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{t('allTokens')}</span>
              </button>

              <div className="text-sm font-bold text-white flex items-center gap-2">
                <CryptoIcon symbol={selectedToken.symbol} logoUrl={selectedToken.logoUrl} size={24} />
                <span>{t('receive')} {selectedToken.symbol}</span>
              </div>

              <button
                onClick={onClose}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Network Switcher Row inside Receive modal */}
            <div className="flex items-center justify-between bg-[#1c2430] border border-[#2b3749] rounded-2xl p-3 text-left">
              <div>
                <div className="text-[11px] text-slate-400 font-medium">{t('receivingNetwork')}</div>
                <div className="text-xs font-extrabold text-white">{currentNetwork.name}</div>
              </div>

              <select
                value={selectedNetwork}
                onChange={e => {
                  const net = e.target.value as NetworkId;
                  setSelectedNetwork(net);
                  switchNetwork(net);
                }}
                className="bg-[#161c24] text-white text-xs font-bold py-1.5 px-3 rounded-xl border border-[#2b3749] focus:outline-none cursor-pointer"
              >
                {Object.values(SUPPORTED_NETWORKS).map(net => (
                  <option key={net.id} value={net.id}>
                    {net.name}
                  </option>
                ))}
              </select>
            </div>

            {/* QR Code Card */}
            <div className="p-5 bg-white rounded-3xl inline-block shadow-2xl mx-auto border-4 border-white">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(qrData)}`}
                alt="Receiving QR Code"
                className="w-44 h-44 object-contain"
              />
            </div>

            {/* Live Token Info & Price */}
            {liveP && (
              <div className="flex items-center justify-center gap-2 text-xs font-mono text-slate-400">
                <span>1 {selectedToken.symbol} ≈ {formatCurrency(liveP.priceUsd)}</span>
                <span className={`font-semibold ${liveP.change24h >= 0 ? 'text-[#00d182]' : 'text-[#ff3b69]'}`}>
                  ({liveP.change24h >= 0 ? '+' : ''}{liveP.change24h}%)
                </span>
              </div>
            )}

            {/* Address Box */}
            <div className="p-3 bg-[#0e1218] rounded-2xl border border-[#212835] flex items-center justify-between text-xs font-mono">
              <span className="text-slate-300 truncate max-w-[260px] text-left">{effectiveAddress}</span>
              <button
                onClick={() => handleCopy(effectiveAddress)}
                className="text-[#00f0ff] font-bold flex items-center gap-1 shrink-0 ml-2"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? t('copied') : t('copyAddress')}</span>
              </button>
            </div>

            {/* Set Amount Toggle */}
            <div className="text-left space-y-2">
              <button
                onClick={() => setShowAmountInput(!showAmountInput)}
                className="text-xs font-bold text-[#00f0ff] hover:underline flex items-center gap-1"
              >
                <DollarSign className="w-3.5 h-3.5" />
                <span>{showAmountInput ? t('hideCustomAmount') : t('customDepositAmount')}</span>
              </button>

              {showAmountInput && (
                <div className="relative animate-fade-in">
                  <input
                    type="number"
                    step="any"
                    value={receiveAmount}
                    onChange={e => setReceiveAmount(e.target.value)}
                    placeholder={`${t('amountIn')} ${selectedToken.symbol}`}
                    className="w-full bg-[#1c2430] border border-[#2b3749] rounded-2xl py-2.5 px-4 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff] font-mono"
                  />
                </div>
              )}
            </div>

            {/* Network Safety Warning */}
            <div className="flex items-start gap-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-left">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-amber-200/90 leading-relaxed">
                {language === 'id' ? (
                  <>Hanya kirim <span className="font-bold text-white">{selectedToken.symbol}</span> di jaringan <span className="font-bold text-white">{currentNetwork.name}</span> ke alamat ini. Mengirim aset atau jaringan lain dapat menyebabkan dana hilang permanen.</>
                ) : (
                  <>Only send <span className="font-bold text-white">{selectedToken.symbol}</span> on <span className="font-bold text-white">{currentNetwork.name}</span> to this address. Sending via unsupported networks or other tokens will lead to loss.</>
                )}
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-3 pt-1">
              <button
                onClick={() => handleCopy(effectiveAddress)}
                className="w-full py-4 bg-[#00f0ff] hover:bg-[#00d8e6] active:scale-95 text-black font-extrabold text-xs rounded-full shadow-lg shadow-[#00f0ff]/20 transition-all flex items-center justify-center gap-2"
              >
                <Copy className="w-4 h-4" />
                <span>{copied ? t('addressCopied') : t('copyAddress')}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
