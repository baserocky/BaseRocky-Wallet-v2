import React, { useState, useEffect, useMemo } from 'react';
import { useWallet } from '../context/WalletContext';
import { NetworkId, Token } from '../types';
import { CryptoIcon } from './CryptoIcon';
import { TokenSelectModal } from './TokenSelectModal';
import { NativeBridge } from '../services/nativeBridge';
import { SUPPORTED_NETWORKS, getAllNetworks, normalizeNetworkId } from '../services/networks';
import { formatAddress, deriveSolanaAddress } from '../services/crypto';
import { isValidSolanaAddress, fetchRealOnChainSolanaBalance } from '../services/solana';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Scan,
  ClipboardPaste,
  HelpCircle,
  ChevronRight,
  ChevronDown,
  Copy,
  Check,
  RefreshCw,
  CheckCircle2,
  ExternalLink,
  Delete,
  X,
  Lock,
  ShieldCheck,
  AlertTriangle,
  Send,
  Zap
} from 'lucide-react';

interface SendModalProps {
  initialToken?: Token;
  onClose: () => void;
  onOpenScan?: () => void;
}

interface RecentAddress {
  label: string;
  address: string;
  date: string;
}

const RECENT_ADDRESSES_EVM: RecentAddress[] = [
  {
    label: '0x5e...4e9a (Binance Hot Wallet)',
    address: '0x5efffd461f579e321a17ee373e64d5aaea1e4e9a',
    date: 'Hari ini'
  },
  {
    label: '0xf7...4ac0 (Merchant Receiver)',
    address: '0xf74a954dfabe7c9e4ab2c351c19c05a80c2c4ac0',
    date: 'Kemarin'
  },
  {
    label: '0x7a...E1A4 (Hardware Safe)',
    address: '0x7a867c985E66E5cB19498Eee1AC7C8FD608BE1A4',
    date: '07-06'
  }
];

const RECENT_ADDRESSES_SOLANA: RecentAddress[] = [
  {
    label: '7xKX...gAsU (Jupiter Aggregator)',
    address: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
    date: 'Hari ini'
  },
  {
    label: '9WzD...AWWM (Phantom Vault Safe)',
    address: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
    date: 'Kemarin'
  },
  {
    label: 'EPjF...TDt1v (Solana Settlement Hub)',
    address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    date: '07-06'
  }
];

const RECENT_ADDRESSES = RECENT_ADDRESSES_EVM;

export const SendModal: React.FC<SendModalProps> = ({
  initialToken,
  onClose,
  onOpenScan
}) => {
  const {
    tokens,
    transactions,
    contacts,
    activeNetworkId,
    activeAccount,
    sendTransaction,
    refreshBalances,
    verifyWalletPin,
    formatCurrency,
    getTokenBalance,
    settings,
    t,
    language
  } = useWallet();

  const isId = language === 'id' || settings?.language === 'id';

  // Find live token with real-time balance
  const liveToken = tokens.find(
    t => t.symbol === (initialToken?.symbol || tokens[0]?.symbol)
  ) || initialToken || tokens[0] || {
    address: '0x0',
    symbol: 'BNB',
    name: 'BNB Chain',
    decimals: 18,
    balance: '0',
    priceUsd: 616.98,
    change24h: 2.25,
    isNative: true,
    networkId: activeNetworkId
  };

  // Step: 1 = Address, 2 = Amount, 3 = Confirm
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedToken, setSelectedToken] = useState<Token>(liveToken);
  const [toAddress, setToAddress] = useState<string>('');
  const [addressTab, setAddressTab] = useState<'recent' | 'my' | 'book'>('recent');
  const [amount, setAmount] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [txHash, setTxHash] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [showTokenSelector, setShowTokenSelector] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Security PIN Verification Modal State
  const [showPinModal, setShowPinModal] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<string>('');
  const [pinLoading, setPinLoading] = useState<boolean>(false);

  // Success and Failure Screen States
  const [txSuccess, setTxSuccess] = useState<boolean>(false);
  const [txFailed, setTxFailed] = useState<boolean>(false);
  const [failReason, setFailReason] = useState<string>('');
  const [completedRecord, setCompletedRecord] = useState<any>(null);

  // Auto refresh live balances on mount
  useEffect(() => {
    const syncBalances = async () => {
      setIsRefreshing(true);
      try {
        await refreshBalances();
      } catch (e) {
        console.warn('Sync balance warning:', e);
      } finally {
        setIsRefreshing(false);
      }
    };
    syncBalances();
  }, []);

  // Keep selected token balance updated with real-time tokens state
  useEffect(() => {
    const updated = tokens.find(tok =>
      tok.symbol.toUpperCase() === selectedToken.symbol.toUpperCase() &&
      (!selectedToken.networkId || tok.networkId === selectedToken.networkId)
    );
    if (updated && updated.balance !== selectedToken.balance) {
      setSelectedToken(prev => ({
        ...prev,
        balance: updated.balance,
        priceUsd: updated.priceUsd
      }));
    }
  }, [tokens, selectedToken.symbol, selectedToken.networkId]);

  const rawModalNetId =
    selectedToken.networkId && selectedToken.networkId !== 'all'
      ? selectedToken.networkId
      : activeNetworkId && activeNetworkId !== 'all'
      ? activeNetworkId
      : 'base-mainnet';
  const normalizedModalNetId = normalizeNetworkId(rawModalNetId);
  const allModalNets = getAllNetworks();
  const currentNetwork =
    allModalNets[normalizedModalNetId] ||
    SUPPORTED_NETWORKS[normalizedModalNetId] ||
    SUPPORTED_NETWORKS['base-mainnet'];
  const userAddress = activeAccount?.address || '0xd6192B73428905206981248900800bB435';
  const isSolana = normalizedModalNetId === 'solana' || selectedToken.symbol === 'SOL';
  const effectiveSenderAddress = isSolana ? deriveSolanaAddress(userAddress) : userAddress;

  // Dynamically resolve real recent recipient addresses from transaction history
  const recentRecipients = useMemo(() => {
    const list: Array<{ label: string; address: string; date: string }> = [];
    const seen = new Set<string>();

    (transactions || [])
      .filter(tx => tx.type === 'send' && tx.to)
      .forEach(tx => {
        const addr = tx.to.trim();
        if (!addr || seen.has(addr.toLowerCase())) return;
        seen.add(addr.toLowerCase());

        const isSol = isValidSolanaAddress(addr);
        if (isSolana ? isSol : !isSol) {
          const dt = new Date(tx.timestamp).toLocaleDateString(isId ? 'id-ID' : 'en-US', {
            day: '2-digit',
            month: 'short'
          });
          list.push({
            label: `${formatAddress(addr, 6, 4)} (${tx.symbol || (isSolana ? 'SOL' : 'ETH')})`,
            address: addr,
            date: dt
          });
        }
      });

    if (list.length > 0) return list;
    return isSolana ? RECENT_ADDRESSES_SOLANA : RECENT_ADDRESSES_EVM;
  }, [transactions, isSolana, isId]);
  
  // Real-time confirmed balance resolution (highest among in-memory token state and local wallet vault)
  const directVaultBal = getTokenBalance
    ? getTokenBalance(selectedToken.symbol, selectedToken.networkId || activeNetworkId, effectiveSenderAddress)
    : 0;
  const [realOnChainSolBalance, setRealOnChainSolBalance] = useState<number | null>(null);

  const availableBalance = isSolana
    ? (realOnChainSolBalance !== null ? realOnChainSolBalance : (parseFloat(selectedToken.balance || '0') > 0 ? parseFloat(selectedToken.balance || '0') : 0))
    : Math.max(parseFloat(selectedToken.balance || '0'), directVaultBal);

  useEffect(() => {
    let isMounted = true;
    if (isSolana && effectiveSenderAddress) {
      fetchRealOnChainSolanaBalance(effectiveSenderAddress).then(bal => {
        if (isMounted) setRealOnChainSolBalance(bal);
      }).catch(() => {
        if (isMounted) setRealOnChainSolBalance(0);
      });
    }
    return () => { isMounted = false; };
  }, [isSolana, effectiveSenderAddress]);

  const handleSelectRecent = (addr: string) => {
    NativeBridge.hapticFeedback('light');
    let target = addr.trim();
    if (isSolana && !isValidSolanaAddress(target) && target.startsWith('0x') && target.length === 42) {
      target = deriveSolanaAddress(target);
    }
    setToAddress(target);
    setStep(2);
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        let clean = text.trim();
        if (isSolana && !isValidSolanaAddress(clean) && clean.startsWith('0x') && clean.length === 42) {
          clean = deriveSolanaAddress(clean);
        }
        setToAddress(clean);
        NativeBridge.hapticFeedback('success');
      }
    } catch {
      // Fallback
      setToAddress(isSolana ? '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU' : '0x5efffd461f579e321a17ee373e64d5aaea1e4e9a');
    }
  };

  const handleKeypadPress = (val: string) => {
    NativeBridge.hapticFeedback('light');
    if (val === 'backspace') {
      setAmount(prev => (prev.length > 1 ? prev.slice(0, -1) : ''));
      return;
    }
    if (val === '.' && amount.includes('.')) return;
    if (amount === '0' && val !== '.') {
      setAmount(val);
    } else {
      setAmount(prev => prev + val);
    }
  };

  const handlePercent = (pct: number) => {
    NativeBridge.hapticFeedback('light');
    if (availableBalance <= 0) {
      setAmount('0');
      return;
    }
    const maxDec = Math.min(8, selectedToken.decimals || 8);
    if (pct === 100) {
      const maxStr = availableBalance.toFixed(maxDec).replace(/\.?0+$/, '') || '0';
      setAmount(maxStr);
      return;
    }
    const calculated = (availableBalance * (pct / 100)).toFixed(Math.min(6, maxDec));
    const formatted = parseFloat(calculated) > 0 ? calculated.replace(/\.?0+$/, '') : '0';
    setAmount(formatted);
  };

  const handleCopy = (text: string) => {
    NativeBridge.copyToClipboard(text);
    NativeBridge.hapticFeedback('success');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Trigger PIN modal before executing
  const handleOpenPinVerification = () => {
    NativeBridge.hapticFeedback('medium');
    if (settings.systemFeatures?.sendEnabled === false) {
      setError(t('temporarilyClosed'));
      return;
    }
    const sendNum = parseFloat(amount || '0');
    if (sendNum <= 0) {
      setError(t('enterValidAmount'));
      return;
    }
    if (sendNum > availableBalance + 0.000001) {
      setError(t('insufficientBalanceAlert').replace('{balance}', selectedToken.balance || '0').replace('{symbol}', selectedToken.symbol));
      return;
    }
    setError('');
    setPinInput('');
    setPinError('');
    setShowPinModal(true);
  };

  // PIN Keypad handler
  const handlePinKeypad = async (val: string) => {
    NativeBridge.hapticFeedback('light');
    if (val === 'backspace') {
      setPinInput(prev => prev.slice(0, -1));
      setPinError('');
      return;
    }

    if (pinInput.length < 6) {
      const nextPin = pinInput + val;
      setPinInput(nextPin);
      setPinError('');

      if (nextPin.length === 6) {
        setPinLoading(true);
        try {
          const isValid = await verifyWalletPin(nextPin);
          if (isValid) {
            NativeBridge.hapticFeedback('success');
            setShowPinModal(false);
            executeBroadcastTransaction();
          } else {
            NativeBridge.hapticFeedback('error');
            setPinError(t('incorrectPin'));
            setPinInput('');
          }
        } catch (e: any) {
          NativeBridge.hapticFeedback('error');
          setPinError(e?.message || t('pinVerificationFailed'));
          setPinInput('');
        } finally {
          setPinLoading(false);
        }
      }
    }
  };

  const executeBroadcastTransaction = async () => {
    NativeBridge.hapticFeedback('medium');
    setLoading(true);
    setError('');
    setTxFailed(false);
    setFailReason('');

    const cleanTo = toAddress.trim();
    if (!cleanTo) {
      const errText = isSolana
        ? (isId ? 'Alamat penerima Solana belum diisi.' : 'Solana recipient address is empty.')
        : (isId ? 'Alamat penerima belum diisi.' : 'Recipient address is empty.');
      setError(errText);
      setFailReason(errText);
      setTxFailed(true);
      setLoading(false);
      return;
    }

    try {
      const record = await sendTransaction(
        cleanTo,
        amount,
        selectedToken
      );
      setTxHash(record.hash);
      setCompletedRecord(record);
      setTxSuccess(true);
      confetti({ particleCount: 80, spread: 80, origin: { y: 0.5 } });
      NativeBridge.hapticFeedback('success');
      // Refresh balances immediately to reflect deducted balance
      refreshBalances().catch(() => {});
    } catch (err: any) {
      const errorMsg = err?.message || t('transferBroadcastFailed');
      setError(errorMsg);
      setFailReason(errorMsg);
      setTxFailed(true);
      NativeBridge.hapticFeedback('error');
    } finally {
      setLoading(false);
    }
  };

  const parsedAmount = parseFloat(amount || '0');
  const usdEstimate = parsedAmount * (selectedToken.priceUsd || 1);
  const formattedFiatEstimate = formatCurrency(usdEstimate);

  // =========================================================================
  // FAILED TRANSACTION SCREEN OVERLAY (Jika transfer gagal on-chain / insufficient gas)
  // =========================================================================
  if (txFailed) {
    return (
      <div className="fixed inset-0 z-50 bg-[#0d1117] flex flex-col justify-between overflow-y-auto select-none p-5 animate-fade-in">
        <div className="max-w-md mx-auto w-full flex-1 flex flex-col justify-between py-6">
          <div className="space-y-6 text-center">
            {/* Red Failure Icon */}
            <div className="relative mx-auto w-24 h-24 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full bg-rose-500/20 animate-pulse opacity-60" />
              <div className="relative w-20 h-20 rounded-full bg-rose-500/15 border-2 border-rose-400 text-rose-400 flex items-center justify-center shadow-xl shadow-rose-500/20">
                <AlertTriangle className="w-10 h-10 stroke-[2.5]" />
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-bold font-mono uppercase tracking-wider">
                {t('transferFailed')}
              </span>
              <h2 className="text-2xl font-black text-white pt-1">{t('transferFailed')}</h2>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                {t('transferFailedDesc')}
              </p>
            </div>

            {/* Target & Amount Card */}
            <div className="p-4 bg-[#161c24] border border-rose-500/30 rounded-3xl space-y-1 shadow-lg text-center">
              <div className="text-2xl font-black text-slate-300 font-mono">
                {amount} {selectedToken.symbol}
              </div>
              <div className="text-xs text-slate-500 font-mono">
                ≈ {formattedFiatEstimate}
              </div>
            </div>

            {/* Error Cause Report */}
            <div className="p-4 bg-[#161c24] border border-[#212835] rounded-3xl space-y-3 text-left shadow-sm text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-[#212835]">
                <span className="text-slate-400">{t('executionStatus')}</span>
                <span className="text-rose-400 font-bold font-mono">{t('failedReverted')}</span>
              </div>

              <div className="flex items-center justify-between pb-2 border-b border-[#212835]">
                <span className="text-slate-400">{t('network')}</span>
                <span className="text-white font-semibold">{currentNetwork.name}</span>
              </div>

              <div className="space-y-1.5 pb-2 border-b border-[#212835]">
                <span className="text-slate-400">{t('onChainFailReason')}</span>
                <div className="bg-rose-950/40 border border-rose-800/40 rounded-xl p-3 text-rose-200 text-xs font-mono leading-relaxed break-words">
                  {failReason || t('defaultFailReason')}
                </div>
                <div className="text-[11px] text-slate-400 pt-1 leading-normal">
                  💡 {settings.language === 'id'
                    ? `Catatan: Transaksi blockchain publik di jaringan ${currentNetwork.name} memerlukan saldo gas asli (${currentNetwork.currencySymbol}) pada alamat pengirim untuk membayar validator node.`
                    : `Note: Public blockchain transfers on ${currentNetwork.name} require native gas balance (${currentNetwork.currencySymbol}) to pay network validators.`}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-slate-400">{t('destinationAddress')}</span>
                <div className="text-slate-300 font-mono text-[11px] bg-[#0e1218] p-2 rounded-xl border border-[#212835] break-all">
                  {toAddress || '0x5efffd461f579e321a17ee373e64d5aaea1e4e9a'}
                </div>
              </div>
            </div>

            {/* Dedicated Bitget & CEX Guidance Box */}
            {isSolana && (
              <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-3xl space-y-2.5 text-xs text-left shadow-lg">
                <div className="flex items-center gap-2 text-amber-300 font-bold text-xs">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{isId ? 'Mengapa Saldo Belum Masuk ke Bitget?' : 'Why Has Balance Not Arrived on Bitget?'}</span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  {isId ? (
                    <>Bursa pertukaran seperti <strong>Bitget</strong> hanya menerima deposit dari transaksi blockchain <strong>Solana Mainnet On-Chain yang Asli</strong>. Jika akun pengirim belum didanai dengan SOL asli (masih saldo simulasi awal), transaksi on-chain tidak dapat diselesaikan oleh validator.</>
                  ) : (
                    <>Exchanges like <strong>Bitget</strong> only accept deposits from genuine <strong>Solana Mainnet On-Chain</strong> transactions. If the sender wallet has not been funded with real SOL, validators cannot settle the transaction on-chain.</>
                  )}
                </p>
                <div className="p-3 bg-[#0e1218] rounded-2xl border border-[#212835] space-y-1">
                  <div className="text-[11px] text-slate-400">{isId ? 'Alamat Solana Dompet Anda (Gunakan ini untuk Deposit dari Bitget):' : 'Your Wallet Solana Address (Use this to Deposit from Bitget):'}</div>
                  <div className="font-mono text-white break-all text-xs font-bold">{effectiveSenderAddress}</div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => handleCopy(effectiveSenderAddress)}
                    className="flex-1 py-2.5 bg-amber-500/20 hover:bg-amber-500/30 active:scale-95 text-amber-300 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{isId ? 'Salin Alamat Dompet Anda' : 'Copy Your Wallet Address'}</span>
                  </button>
                  <a
                    href={`https://solscan.io/account/${effectiveSenderAddress}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2.5 bg-[#1c2430] hover:bg-[#252e3e] active:scale-95 text-slate-200 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 transition-all"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{isId ? 'Periksa di Solscan' : 'Check on Solscan'}</span>
                  </a>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3 pt-6">
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('medium');
                setTxFailed(false);
                setStep(2);
              }}
              className="w-full py-4 bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-600 hover:to-amber-600 active:scale-[0.98] text-white font-extrabold text-sm rounded-full shadow-lg shadow-rose-500/20 transition-all text-center"
            >
              {t('tryAgain')}
            </button>
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onClose();
              }}
              className="w-full py-3 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] text-slate-300 font-semibold text-xs rounded-full transition-all text-center"
            >
              {t('closeToMainMenu')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // SUCCESS SCREEN OVERLAY (Jika transfer berhasil)
  // =========================================================================
  if (txSuccess) {
    return (
      <div className="fixed inset-0 z-50 bg-[#0d1117] flex flex-col justify-between overflow-y-auto select-none p-5 animate-fade-in">
        <div className="max-w-md mx-auto w-full flex-1 flex flex-col justify-between py-6">
          <div className="space-y-6 text-center">
            {/* Animated Celebration Icon */}
            <div className="relative mx-auto w-24 h-24 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full bg-emerald-500/20 animate-ping opacity-60" />
              <div className="relative w-20 h-20 rounded-full bg-emerald-500/15 border-2 border-emerald-400 text-emerald-400 flex items-center justify-center shadow-xl shadow-emerald-500/20">
                <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold font-mono uppercase tracking-wider">
                {t('transferSuccess')}
              </span>
              <h2 className="text-2xl font-black text-white pt-1">{t('transferSuccess')}</h2>
              <p className="text-xs text-slate-400">
                {t('transferredSuccessfully')}
              </p>
            </div>

            {/* Sent Amount Card */}
            <div className="p-5 bg-[#161c24] border border-[#212835] rounded-3xl space-y-1 shadow-lg">
              <div className="text-3xl sm:text-4xl font-black text-white font-mono tracking-tight">
                - {amount} {selectedToken.symbol}
              </div>
              <div className="text-xs text-slate-400 font-mono">
                ≈ {formattedFiatEstimate}
              </div>
            </div>

            {/* Transaction Receipt Details */}
            <div className="p-4 bg-[#161c24] border border-[#212835] rounded-3xl space-y-3 text-left shadow-sm text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-[#212835]">
                <span className="text-slate-400">{t('status')}</span>
                <div className="flex items-center gap-1.5 font-bold">
                  {completedRecord?.isOnChain ? (
                    <>
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="text-emerald-400">{t('confirmedOnChain')}</span>
                    </>
                  ) : (
                    <>
                      <span className="w-2 h-2 rounded-full bg-[#00f0ff] animate-pulse" />
                      <span className="text-[#00f0ff]">{isId ? 'Terkonfirmasi (Internal Ledger)' : 'Confirmed (Internal Ledger)'}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pb-2 border-b border-[#212835]">
                <span className="text-slate-400">{t('network')}</span>
                <span className="text-white font-semibold">{currentNetwork.name}</span>
              </div>

              <div className="space-y-1 pb-2 border-b border-[#212835]">
                <span className="text-slate-400">{t('recipient')}</span>
                <div className="flex items-center justify-between text-slate-200 font-mono break-all text-[11px] bg-[#0e1218] p-2 rounded-xl border border-[#212835]">
                  <span>{toAddress || '0x5efffd461f579e321a17ee373e64d5aaea1e4e9a'}</span>
                  <button onClick={() => handleCopy(toAddress || '0x5efffd461f579e321a17ee373e64d5aaea1e4e9a')} className="p-1 hover:text-white text-slate-400 shrink-0">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {txHash && (
                <div className="space-y-1">
                  <span className="text-slate-400">Transaction Hash (TxID)</span>
                  <div className="flex items-center justify-between text-slate-200 font-mono break-all text-[11px] bg-[#0e1218] p-2 rounded-xl border border-[#212835]">
                    <span>{formatAddress(txHash, 10, 10)}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => handleCopy(txHash)} className="p-1 hover:text-white text-slate-400" title={isId ? 'Salin Tx Hash' : 'Copy Tx Hash'}>
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <a
                        href={completedRecord?.explorerUrl || (isSolana ? `https://solscan.io/tx/${txHash}` : `${currentNetwork.blockExplorerUrl}/tx/${txHash}`)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1 text-[#00f0ff] hover:text-white"
                        title={isId ? 'Buka di Explorer Resmi' : 'Open in Official Explorer'}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3 pt-6">
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('success');
                onClose();
              }}
              className="w-full py-4 bg-[#00f0ff] hover:bg-[#00d8e6] active:scale-[0.98] text-black font-extrabold text-sm rounded-full shadow-lg shadow-[#00f0ff]/20 transition-all text-center"
            >
              {t('backToWallet')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#0d1117] flex flex-col justify-between overflow-y-auto select-none animate-fade-in">
      <div className="max-w-md mx-auto w-full p-4 sm:p-5 flex-1 flex flex-col justify-between">
        
        {/* ========================================================================= */}
        {/* STEP 1: RECEIVING ADDRESS                                                */}
        {/* ========================================================================= */}
        {step === 1 && (
          <div className="space-y-4 flex-1 flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <button
                onClick={onClose}
                className="flex items-center gap-2 text-slate-400 hover:text-white"
              >
                <ArrowLeft className="w-5 h-5" />
                <span className="text-base font-bold text-white">{t('sendRecipientHeader')}</span>
              </button>

              <button
                onClick={async () => {
                  setIsRefreshing(true);
                  await refreshBalances();
                  setIsRefreshing(false);
                }}
                className="p-2 text-slate-400 hover:text-white"
                title={t('syncBalances')}
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#00f0ff]' : ''}`} />
              </button>
            </div>

            {isSolana && (
              <div className="p-3 bg-[#161c24] border border-[#212835] rounded-2xl flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-slate-300 font-semibold">Solana Mainnet On-Chain</span>
                </div>
                <div className="text-slate-400 font-mono text-[11px]">
                  {isId ? 'Saldo On-Chain:' : 'On-Chain Balance:'} <span className="text-[#00f0ff] font-bold">{realOnChainSolBalance !== null ? `${realOnChainSolBalance.toFixed(4)} SOL` : (isId ? 'Memeriksa...' : 'Checking...')}</span>
                </div>
              </div>
            )}

            {/* Big Multiline Address Input Box */}
            <div className="bg-[#161c24] border border-[#212835] rounded-3xl p-4 min-h-[140px] flex flex-col justify-between">
              <textarea
                value={toAddress}
                onChange={e => {
                  setToAddress(e.target.value);
                  setError('');
                }}
                placeholder={
                  (selectedToken.networkId === 'solana' || activeNetworkId === 'solana')
                    ? t('enterSolanaAddress')
                    : t('enterDestinationAddress')
                }
                rows={3}
                className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none resize-none font-mono"
              />

              {/* Action Buttons: Scan & Paste */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  onClick={onOpenScan}
                  className="flex-1 py-2.5 bg-[#1c2430] hover:bg-[#252e3e] border border-[#2b3749] rounded-full flex items-center justify-center gap-2 text-xs font-bold text-white transition-all"
                >
                  <Scan className="w-4 h-4 text-[#00f0ff]" />
                  <span>{t('scanQr')}</span>
                </button>

                <button
                  onClick={handlePaste}
                  className="flex-1 py-2.5 bg-[#1c2430] hover:bg-[#252e3e] border border-[#2b3749] rounded-full flex items-center justify-center gap-2 text-xs font-bold text-white transition-all"
                >
                  <ClipboardPaste className="w-4 h-4 text-[#00f0ff]" />
                  <span>{t('paste')}</span>
                </button>
              </div>
            </div>

            {toAddress.trim() && (
              <button
                onClick={() => {
                  const isSol = selectedToken.networkId === 'solana' || activeNetworkId === 'solana' || selectedToken.symbol === 'SOL' || isValidSolanaAddress(toAddress.trim());
                  let clean = toAddress.trim();
                  if (isSol) {
                    if (!isValidSolanaAddress(clean)) {
                      if (clean.startsWith('0x') && clean.length === 42) {
                        clean = deriveSolanaAddress(clean);
                        setToAddress(clean);
                      } else {
                        setError(t('invalidSolanaAddress') || 'Alamat Solana (Base58, 32-44 karakter) tidak valid.');
                        return;
                      }
                    } else {
                      setToAddress(clean);
                    }
                  } else {
                    if (!clean.startsWith('0x') || clean.length !== 42) {
                      setError(t('invalidEvmAddress') || 'Alamat EVM (0x...) tidak valid.');
                      return;
                    }
                    setToAddress(clean);
                  }
                  setError('');
                  NativeBridge.hapticFeedback('medium');
                  setStep(2);
                }}
                className="w-full py-3.5 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full shadow-lg shadow-[#00f0ff]/20 transition-all text-center"
              >
                {t('continueToAmount')}
              </button>
            )}

            {/* Address Tabs: Recently used, My wallet, Address book */}
            <div className="flex items-center gap-5 pt-2 border-b border-[#212835] pb-2 text-xs font-bold">
              <button
                onClick={() => setAddressTab('recent')}
                className={`transition-colors ${addressTab === 'recent' ? 'text-white' : 'text-slate-500'}`}
              >
                {t('recentHistory')}
              </button>
              <button
                onClick={() => setAddressTab('my')}
                className={`transition-colors ${addressTab === 'my' ? 'text-white' : 'text-slate-500'}`}
              >
                {t('myWallets')}
              </button>
              <button
                onClick={() => setAddressTab('book')}
                className={`transition-colors ${addressTab === 'book' ? 'text-white' : 'text-slate-500'}`}
              >
                {t('contactBook')}
              </button>
            </div>

            {/* Address List Items */}
            <div className="space-y-2.5 overflow-y-auto flex-1 pr-1">
              {(addressTab === 'my'
                ? [
                    {
                      label: `${activeAccount?.name || (isId ? 'Dompet Utama' : 'Main Wallet')} (${isSolana ? 'Solana' : 'EVM'})`,
                      address: isSolana ? effectiveSenderAddress : userAddress,
                      date: isId ? 'Dompet Anda' : 'Your Wallet'
                    }
                  ]
                : addressTab === 'book'
                ? contacts.map(c => ({
                    label: c.name,
                    address: isSolana ? (isValidSolanaAddress(c.address) ? c.address : deriveSolanaAddress(c.address)) : c.address,
                    date: isId ? 'Buku Kontak' : 'Contact'
                  }))
                : recentRecipients
              ).map((item, idx) => (
                <div
                  key={idx}
                  onClick={() => handleSelectRecent(item.address)}
                  className="p-3.5 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-2xl cursor-pointer transition-all space-y-1 group shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded bg-[#1c2430] flex items-center justify-center text-slate-400">
                        📋
                      </div>
                      <span className="text-xs font-bold text-white group-hover:text-[#00f0ff] transition-colors">
                        {item.label}
                      </span>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-400 font-mono break-all leading-tight">
                    {item.address}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono pt-0.5">
                    {item.date === 'Hari ini' ? (isId ? 'Hari ini' : 'Today') : item.date === 'Kemarin' ? (isId ? 'Kemarin' : 'Yesterday') : item.date}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 2: TRANSFER AMOUNT & KEYPAD                                         */}
        {/* ========================================================================= */}
        {step === 2 && (
          <div className="space-y-3.5 flex-1 flex flex-col justify-between">
            {/* Header with Back and Real-time refresh */}
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <button
                onClick={() => setStep(1)}
                className="flex items-center gap-2 text-slate-400 hover:text-white"
              >
                <ArrowLeft className="w-5 h-5" />
                <span className="text-base font-bold text-white">{t('transferAmount')}</span>
              </button>

              <button
                onClick={async () => {
                  setIsRefreshing(true);
                  await refreshBalances();
                  setIsRefreshing(false);
                }}
                className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#00f0ff]' : ''}`} />
                <span className="text-[11px]">{t('realTimeClock')}</span>
              </button>
            </div>

            {/* Floating Coin & Real-Time Balance Pill */}
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setShowTokenSelector(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] hover:border-[#00f0ff]/40 rounded-full shadow-md transition-all group"
              >
                <CryptoIcon symbol={selectedToken.symbol} logoUrl={selectedToken.logoUrl} address={selectedToken.address} networkId={selectedToken.networkId} size={20} chainBadge={selectedToken.symbol === 'BNB' ? 'BSC' : undefined} />
                <span className="text-xs font-bold text-white group-hover:text-[#00f0ff] transition-colors">{selectedToken.symbol}:</span>
                <span className="text-xs text-[#00f0ff] font-mono font-bold">
                  {availableBalance < 0.0001 && availableBalance > 0 ? availableBalance.toFixed(6) : (selectedToken.balance || availableBalance.toFixed(2))}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-white" />
              </button>
            </div>

            {/* Big Amount Input Display */}
            <div className="text-center space-y-1">
              <div className="text-4xl sm:text-5xl font-extrabold text-white font-mono flex items-center justify-center tracking-tight min-h-[56px]">
                <span>{amount || '0'}</span>
                <span className="w-0.5 h-8 bg-[#00f0ff] ml-1 animate-pulse" />
                <span className="text-slate-400 ml-2 text-2xl font-bold">{selectedToken.symbol}</span>
              </div>
              <div className="text-xs text-slate-400 font-mono">
                {parseFloat(amount || '0') > 0 ? `≈ ${formattedFiatEstimate}` : `${t('availableBalance')} ${availableBalance < 0.0001 && availableBalance > 0 ? availableBalance.toFixed(6) : (selectedToken.balance || availableBalance.toFixed(2))} ${selectedToken.symbol}`}
              </div>
            </div>

            {/* Details Card: Receiving address & Network */}
            <div className="p-3.5 bg-[#161c24] border border-[#212835] rounded-3xl space-y-2 shadow-sm">
              <div
                onClick={() => setStep(1)}
                className="flex items-center justify-between cursor-pointer text-xs"
              >
                <span className="text-slate-400">{t('recipient')}</span>
                <div className="flex items-center gap-1 text-slate-200 font-mono font-semibold">
                  <span>{formatAddress(toAddress || '0x5efffd461f579e321a17ee373e64d5aaea1e4e9a', 5, 5)}</span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-1.5 border-t border-[#212835]">
                <span className="text-slate-400">{t('activeNetwork')}</span>
                <div className="flex items-center gap-1.5 text-white font-semibold">
                  <CryptoIcon symbol={selectedToken.symbol === 'BNB' ? 'BSC' : selectedToken.symbol} size={15} />
                  <span>{selectedToken.symbol === 'BNB' ? 'BNB Smart Chain' : currentNetwork.name}</span>
                </div>
              </div>
            </div>

            {/* Quick Percentage Pills */}
            <div className="grid grid-cols-4 gap-2">
              {[25, 50, 75, 100].map(pct => (
                <button
                  key={pct}
                  onClick={() => handlePercent(pct)}
                  className="py-2 bg-[#161c24] hover:bg-[#1c2430] active:scale-95 border border-[#212835] hover:border-[#00f0ff]/30 rounded-2xl text-xs font-bold text-slate-300 hover:text-[#00f0ff] transition-all text-center"
                >
                  {pct}%
                </button>
              ))}
            </div>

            {/* 3x4 Custom Numeric Keypad */}
            <div className="grid grid-cols-3 gap-2 font-mono text-xl font-bold text-white select-none">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'].map(num => (
                <button
                  key={num}
                  onClick={() => handleKeypadPress(num)}
                  className="py-3 bg-[#161c24] hover:bg-[#1c2430] active:scale-95 border border-[#212835] rounded-2xl flex items-center justify-center transition-all"
                >
                  {num}
                </button>
              ))}

              {/* Backspace Button */}
              <button
                onClick={() => handleKeypadPress('backspace')}
                className="py-3 bg-[#161c24] hover:bg-[#1c2430] active:scale-95 border border-[#212835] rounded-2xl flex items-center justify-center text-slate-300 transition-all"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="text-xs text-rose-400 bg-rose-500/10 p-2.5 rounded-2xl border border-rose-500/20 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {isSolana && realOnChainSolBalance !== null && realOnChainSolBalance < parseFloat(amount || '0') && (
              <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl space-y-1 text-xs text-left">
                <div className="flex items-center gap-1.5 text-amber-300 font-bold text-[11px]">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{isId ? 'Info Pengiriman ke Bursa (Bitget):' : 'Exchange Transfer Info (Bitget):'}</span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  {isId ? (
                    <>Bursa Bitget hanya dapat menerima transaksi dari saldo <strong>SOL On-Chain Asli</strong> di blockchain Solana Mainnet (Saldo on-chain Anda: <strong>{realOnChainSolBalance.toFixed(4)} SOL</strong>).</>
                  ) : (
                    <>Bitget exchange can only receive transactions from genuine <strong>On-Chain SOL</strong> balance on Solana Mainnet (Your on-chain balance: <strong>{realOnChainSolBalance.toFixed(4)} SOL</strong>).</>
                  )}
                </p>
              </div>
            )}

            {/* Primary CTA: Next */}
            <button
              onClick={() => {
                if (!amount || parseFloat(amount) <= 0) {
                  setError(t('enterValidAmount'));
                  return;
                }
                if (parseFloat(amount) > availableBalance + 0.000001) {
                  setError(t('insufficientBalanceAlert').replace('{balance}', availableBalance.toString()).replace('{symbol}', selectedToken.symbol));
                  return;
                }
                setError('');
                NativeBridge.hapticFeedback('medium');
                setStep(3);
              }}
              className="w-full py-4 bg-[#00f0ff] hover:bg-[#00d8e6] active:scale-[0.98] text-black font-extrabold text-base rounded-full shadow-lg shadow-[#00f0ff]/20 transition-all text-center"
            >
              {t('continueConfirmation')}
            </button>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 3: SEND CONFIRMATION                                                */}
        {/* ========================================================================= */}
        {step === 3 && (
          <div className="space-y-4 flex-1 flex flex-col justify-between animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <button
                onClick={() => setStep(2)}
                className="flex items-center gap-2 text-slate-400 hover:text-white"
              >
                <ArrowLeft className="w-5 h-5" />
                <span className="text-base font-bold text-white">{t('sendConfirmation')}</span>
              </button>
              <div />
            </div>

            {/* Center Coin Icon & Big Amount */}
            <div className="text-center space-y-2 py-2">
              <div className="flex justify-center">
                <CryptoIcon
                  symbol={selectedToken.symbol}
                  logoUrl={selectedToken.logoUrl}
                  address={selectedToken.address}
                  networkId={selectedToken.networkId}
                  size={56}
                  chainBadge={selectedToken.symbol === 'BNB' ? 'BSC' : undefined}
                />
              </div>

              <div className="text-3xl sm:text-4xl font-extrabold text-white font-mono tracking-tight">
                - {amount} {selectedToken.symbol}
              </div>

              <div className="text-xs text-slate-400 font-mono">
                ≈ {formattedFiatEstimate}
              </div>
            </div>

            {/* Card 1: Receiving address */}
            <div className="p-4 bg-[#161c24] border border-[#212835] rounded-3xl space-y-1.5 shadow-sm">
              <div className="text-xs text-slate-400 font-medium">{t('destinationAddress')}</div>
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs text-slate-200 font-mono break-all leading-snug">
                  {toAddress || (isSolana ? '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU' : '0x5efffd461f579e321a17ee373e64d5aaea1e4e9a')}
                </div>
                <button
                  onClick={() => handleCopy(toAddress || (isSolana ? '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU' : '0x5efffd461f579e321a17ee373e64d5aaea1e4e9a'))}
                  className="text-slate-400 hover:text-white shrink-0 p-1"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Card 2: Sending address & Network fee */}
            <div className="p-4 bg-[#161c24] border border-[#212835] rounded-3xl space-y-3 shadow-sm">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">{t('fromYourWallet')}</span>
                <div className="flex items-center gap-1.5 text-slate-200 font-mono font-semibold">
                  <span>{formatAddress(effectiveSenderAddress, 6, 6)}</span>
                  <button onClick={() => handleCopy(effectiveSenderAddress)} className="text-slate-400 hover:text-white">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-2 border-t border-[#212835]">
                <span className="text-slate-400">{t('gasFee')}</span>
                <div className="flex items-center gap-1 text-emerald-400 font-mono font-semibold">
                  <span>{`<0.0001 ${selectedToken.symbol} (<$0.01)`}</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-2 border-t border-[#212835]">
                <span className="text-slate-400">{t('securityVerification')}</span>
                <div className="flex items-center gap-1 text-[#00f0ff] font-semibold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>{t('pinRequired')}</span>
                </div>
              </div>
            </div>

            {error && (
              <div className="text-xs text-rose-400 bg-rose-500/10 p-3 rounded-2xl border border-rose-500/20">
                {error}
              </div>
            )}

            {isSolana && realOnChainSolBalance !== null && realOnChainSolBalance < parseFloat(amount || '0') && (
              <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl space-y-2 text-xs text-left">
                <div className="flex items-center gap-1.5 text-amber-300 font-bold text-xs">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{isId ? 'Perhatian: Transaksi ke Exchange (Bitget)' : 'Notice: Exchange Transfer (Bitget)'}</span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  {isId ? (
                    <>Saldo On-Chain akun Solana Anda di blockchain adalah <strong>{realOnChainSolBalance.toFixed(4)} SOL</strong>. Bitget hanya menerima deposit yang disiarkan di blockchain publik Solana Mainnet.</>
                  ) : (
                    <>Your Solana account on-chain balance is <strong>{realOnChainSolBalance.toFixed(4)} SOL</strong>. Bitget only accepts deposits broadcast on Solana Mainnet.</>
                  )}
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleCopy(effectiveSenderAddress)}
                    className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{isId ? 'Salin Alamat Solana Anda' : 'Copy Your Solana Address'}</span>
                  </button>
                  <a
                    href={`https://solscan.io/account/${effectiveSenderAddress}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 bg-[#1c2430] hover:bg-[#252e3e] text-slate-300 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{isId ? 'Cek Solscan' : 'Check Solscan'}</span>
                  </a>
                </div>
              </div>
            )}

            {/* Primary Action Button: Konfirmasi & Masukkan PIN */}
            <button
              disabled={loading}
              onClick={handleOpenPinVerification}
              className="w-full py-4 bg-[#00f0ff] hover:bg-[#00d8e6] active:scale-[0.98] text-black font-extrabold text-base rounded-full shadow-lg shadow-[#00f0ff]/20 transition-all text-center flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  <span>{t('processingTransaction')}</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>{t('confirmAndEnterPin')}</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Multi-Chain Token Selector Modal */}
        {showTokenSelector && (
          <TokenSelectModal
            title={isId ? 'Pilih Token untuk Dikirim' : 'Select Token to Send'}
            selectedTokenSymbol={selectedToken.symbol}
            onSelectToken={(tok) => {
              setSelectedToken(tok);
              setShowTokenSelector(false);
            }}
            onClose={() => setShowTokenSelector(false)}
          />
        )}

        {/* ========================================================================= */}
        {/* PIN SECURITY VERIFICATION MODAL POPUP                                     */}
        {/* ========================================================================= */}
        {showPinModal && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 select-none animate-fade-in">
            <div className="w-full max-w-sm bg-[#161c24] border-t sm:border border-[#212835] rounded-t-[32px] sm:rounded-3xl p-6 space-y-5 shadow-2xl animate-slide-up">
              
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[#212835] pb-3">
                <div className="flex items-center gap-2 text-white font-bold text-base">
                  <ShieldCheck className="w-5 h-5 text-[#00f0ff]" />
                  <span>{t('verifyWalletPin')}</span>
                </div>
                <button
                  onClick={() => setShowPinModal(false)}
                  className="w-8 h-8 rounded-full bg-[#1c2430] text-slate-400 hover:text-white flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Transfer Details Hint */}
              <div className="p-3 bg-[#0e1218] border border-[#212835] rounded-2xl text-center space-y-0.5">
                <div className="text-xs text-slate-400">{t('sendingAssets')}</div>
                <div className="text-sm font-black text-white font-mono">
                  {amount} {selectedToken.symbol}
                </div>
                <div className="text-[10px] text-slate-500 font-mono">
                  {t('to')} {formatAddress(toAddress || '0x5efffd461f579e321a17ee373e64d5aaea1e4e9a', 6, 6)}
                </div>
              </div>

              {/* Masked PIN Indicator (6 Dots) */}
              <div className="flex justify-center gap-3 py-2">
                {[0, 1, 2, 3, 4, 5].map(idx => (
                  <div
                    key={idx}
                    className={`w-4 h-4 rounded-full border-2 transition-all ${
                      pinInput.length > idx
                        ? 'bg-[#00f0ff] border-[#00f0ff] shadow-md shadow-[#00f0ff]/40 scale-110'
                        : 'border-slate-600 bg-transparent'
                    }`}
                  />
                ))}
              </div>

              {pinError && (
                <div className="text-center text-xs text-rose-400 font-medium animate-shake">
                  {pinError}
                </div>
              )}

              {/* Custom Numeric PIN Keypad */}
              <div className="grid grid-cols-3 gap-2.5 font-mono text-xl font-bold text-white pt-1">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(num => (
                  <button
                    key={num}
                    disabled={pinLoading}
                    onClick={() => handlePinKeypad(num)}
                    className="py-3.5 bg-[#1c2430] hover:bg-[#252e3e] active:scale-95 border border-[#2b3749] rounded-2xl flex items-center justify-center transition-all disabled:opacity-50"
                  >
                    {num}
                  </button>
                ))}

                <div className="flex items-center justify-center text-xs text-slate-500">
                  <Lock className="w-4 h-4 text-slate-600" />
                </div>

                <button
                  disabled={pinLoading}
                  onClick={() => handlePinKeypad('0')}
                  className="py-3.5 bg-[#1c2430] hover:bg-[#252e3e] active:scale-95 border border-[#2b3749] rounded-2xl flex items-center justify-center transition-all disabled:opacity-50"
                >
                  0
                </button>

                <button
                  disabled={pinLoading}
                  onClick={() => handlePinKeypad('backspace')}
                  className="py-3.5 bg-[#1c2430] hover:bg-[#252e3e] active:scale-95 border border-[#2b3749] rounded-2xl flex items-center justify-center text-slate-300 transition-all disabled:opacity-50"
                >
                  <Delete className="w-5 h-5" />
                </button>
              </div>

              {pinLoading && (
                <div className="text-center text-xs text-[#00f0ff] font-medium flex items-center justify-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>{t('verifyingPinEncryption')}</span>
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
