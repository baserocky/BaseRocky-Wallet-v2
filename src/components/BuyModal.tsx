import React, { useState, useEffect, useMemo } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { buildValidQrisPayload } from '../services/qrisService';
import { SUPPORTED_NETWORKS } from '../services/networks';
import { NetworkId } from '../types';
import {
  X,
  QrCode,
  CreditCard,
  Building2,
  Users,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  RefreshCw,
  Copy,
  Check,
  ChevronDown,
  Download,
  Clock,
  ArrowLeft,
  AlertCircle,
  Wallet,
  Globe
} from 'lucide-react';
import { CryptoIcon } from './CryptoIcon';

interface BuyModalProps {
  defaultMethod?: 'qris' | 'card' | 'bank' | 'p2p';
  initialTradeType?: 'buy' | 'sell';
  initialAsset?: string;
  onClose: () => void;
  onOpenP2P?: () => void;
}

export const BuyModal: React.FC<BuyModalProps> = ({
  defaultMethod = 'qris',
  initialTradeType = 'buy',
  initialAsset = 'USDT',
  onClose,
  onOpenP2P
}) => {
  const {
    language,
    settings,
    tokens,
    showToast,
    receiveTokens,
    qrisConfig,
    createBuyOrder,
    executeWithdrawal,
    activeAccount,
    activeNetworkId,
    getAccountBalances,
    livePrices
  } = useWallet();
  const isId = (language || settings?.language || 'id') === 'id';
  const [createdOrderId, setCreatedOrderId] = useState<string>('');

  const DEPOSIT_ASSETS: Array<{
    symbol: 'USDT' | 'USDC' | 'SOL' | 'TRX' | 'IDR';
    label: string;
    networkLabel: string;
  }> = [
    { symbol: 'USDT', label: 'USDT', networkLabel: 'ERC/Base' },
    { symbol: 'USDC', label: 'USDC', networkLabel: 'Base' },
    { symbol: 'SOL', label: 'SOL', networkLabel: 'Solana' },
    { symbol: 'TRX', label: 'TRX', networkLabel: 'TRON' },
    { symbol: 'IDR', label: 'IDR', networkLabel: 'Rupiah' }
  ];

  // Step state: 'input' -> 'pay_qris' | 'pay_bank' | 'success'
  const [step, setStep] = useState<'input' | 'pay_qris' | 'pay_bank' | 'success'>('input');
  const [tradeType, setTradeType] = useState<'buy' | 'sell'>(initialTradeType);
  const [method, setMethod] = useState<'qris' | 'card' | 'bank' | 'p2p'>(defaultMethod);
  const [fiatAmount, setFiatAmount] = useState<string>('100000');
  const [selectedCrypto, setSelectedCrypto] = useState<string>(() => (initialAsset || 'USDT').toUpperCase());

  // Sell Mode Specific States (Network, Token, Dual Input)
  const [sellNetworkId, setSellNetworkId] = useState<NetworkId>(() => {
    return (activeNetworkId && activeNetworkId !== 'all') ? activeNetworkId : 'base-mainnet';
  });
  const [sellTokenSymbol, setSellTokenSymbol] = useState<string>(() => (
    initialTradeType === 'sell' && initialAsset ? initialAsset.toUpperCase() : 'USDT'
  ));
  const [sellInputMode, setSellInputMode] = useState<'crypto' | 'fiat'>(() => (
    initialTradeType === 'sell' && initialAsset?.toUpperCase() === 'IDR' ? 'fiat' : 'crypto'
  ));
  const [sellCryptoAmount, setSellCryptoAmount] = useState<string>('5.56');

  const [copiedInvoice, setCopiedInvoice] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [copiedAmount, setCopiedAmount] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // Bank selection for Transfer Bank (Buy)
  const [selectedDepositBank, setSelectedDepositBank] = useState<'bca' | 'mandiri' | 'bri'>('bca');

  // User Bank Account Form for Sell / Withdrawal Mode
  const [userWithdrawBank, setUserWithdrawBank] = useState<string>('BCA');
  const [userAccountNumber, setUserAccountNumber] = useState<string>('');
  const [userAccountHolder, setUserAccountHolder] = useState<string>('');

  // 15-minute countdown timer for QRIS & Transfer Bank
  const [timeLeftSeconds, setTimeLeftSeconds] = useState<number>(900);

  useEffect(() => {
    if (step === 'pay_qris' || step === 'pay_bank') {
      setTimeLeftSeconds(900);
      const timer = setInterval(() => {
        setTimeLeftSeconds(prev => (prev > 0 ? prev - 1 : 0));
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [step]);

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Exchange rate simulation (1 USDT = 16,350 IDR or configured rate)
  const rateIdrPerUsdt = qrisConfig?.exchangeRateIdrPerUsd && qrisConfig.exchangeRateIdrPerUsd > 10000 
    ? qrisConfig.exchangeRateIdrPerUsd 
    : 16350;

  // Active selected sell token
  const activeSellToken = useMemo(() => {
    const normNet = sellNetworkId === 'base' ? 'base-mainnet' : sellNetworkId;
    return tokens.find(t => 
      t.symbol.toUpperCase() === sellTokenSymbol.toUpperCase() && 
      (t.networkId === normNet || t.networkId === sellNetworkId)
    ) || tokens.find(t => t.symbol.toUpperCase() === sellTokenSymbol.toUpperCase());
  }, [tokens, sellTokenSymbol, sellNetworkId]);

  const isSellingIdr = sellTokenSymbol.toUpperCase() === 'IDR';

  // Token Price in USD
  const tokenPriceUsd = useMemo(() => {
    const sym = sellTokenSymbol.toUpperCase();
    if (sym === 'IDR') return rateIdrPerUsdt > 0 ? 1 / rateIdrPerUsdt : 1 / 16350;
    if (sym === 'USDT' || sym === 'USDC') return 1.0;
    if (activeSellToken?.priceUsd && activeSellToken.priceUsd > 0) return activeSellToken.priceUsd;
    if (sym === 'ETH') return 2680;
    if (sym === 'BNB') return 740;
    if (sym === 'SOL') return 146;
    if (sym === 'BROCK') return 0.00045;
    return 1.0;
  }, [activeSellToken, sellTokenSymbol, rateIdrPerUsdt]);

  // 1 Token in IDR
  const tokenRateIdr = useMemo(() => {
    if (isSellingIdr) return 1;
    return Math.round(tokenPriceUsd * rateIdrPerUsdt);
  }, [isSellingIdr, tokenPriceUsd, rateIdrPerUsdt]);

  // Resolve IDR balance & source network across candidate networks (matches WalletDashboard)
  const idrBalanceInfo = useMemo(() => {
    const userAddr = activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';
    const candidates: NetworkId[] = Array.from(
      new Set<NetworkId>([
        'base-mainnet',
        ...(sellNetworkId ? [sellNetworkId] : []),
        ...(activeNetworkId && activeNetworkId !== 'all' ? [activeNetworkId] : []),
        'ethereum',
        'bsc',
        'solana',
        'tron'
      ])
    );
    let bestBalance = 0;
    let bestNetwork: NetworkId = 'base-mainnet';
    if (getAccountBalances) {
      candidates.forEach(netId => {
        const map = getAccountBalances(userAddr, netId);
        const raw = map['IDR'] ?? map['idr'];
        const parsed = parseFloat(String(raw || '0').replace(/,/g, ''));
        if (Number.isFinite(parsed) && parsed > bestBalance) {
          bestBalance = parsed;
          bestNetwork = netId;
        }
      });
    }
    const tokMatch = tokens.find(t => t?.symbol?.toUpperCase() === 'IDR');
    if (tokMatch) {
      const parsedTok = parseFloat(String(tokMatch.balance || '0').replace(/,/g, ''));
      if (Number.isFinite(parsedTok) && parsedTok > bestBalance) {
        bestBalance = parsedTok;
        if (tokMatch.networkId && tokMatch.networkId !== 'all') {
          bestNetwork = tokMatch.networkId;
        }
      }
    }
    return { balance: bestBalance, networkId: bestNetwork };
  }, [activeAccount?.address, sellNetworkId, activeNetworkId, getAccountBalances, tokens]);

  const effectiveSellNetworkId: NetworkId = isSellingIdr ? idrBalanceInfo.networkId : sellNetworkId;

  // User's actual available token balance on the selected network
  const availableBalance = useMemo(() => {
    if (isSellingIdr) return idrBalanceInfo.balance;
    const userAddr = activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';
    const normNet = sellNetworkId === 'base' ? 'base-mainnet' : sellNetworkId;
    if (getAccountBalances) {
      const accBals = getAccountBalances(userAddr, normNet as any);
      const val = accBals[sellTokenSymbol.toUpperCase()] || accBals[sellTokenSymbol];
      if (val !== undefined && val !== null) {
        return parseFloat(val) || 0;
      }
    }
    const match = tokens.find(t => 
      t.symbol.toUpperCase() === sellTokenSymbol.toUpperCase() && 
      (t.networkId === normNet || t.networkId === sellNetworkId)
    );
    return parseFloat(match?.balance || '0') || 0;
  }, [isSellingIdr, idrBalanceInfo.balance, tokens, sellTokenSymbol, sellNetworkId, activeAccount?.address, getAccountBalances]);

  // Dynamic available tokens on the selected sell network
  const availableTokensForNetwork = useMemo(() => {
    const normNet = sellNetworkId === 'base' ? 'base-mainnet' : sellNetworkId;
    const list = tokens.filter(t => t.networkId === normNet || t.networkId === sellNetworkId);
    const defaults: Record<string, string[]> = {
      'base-mainnet': ['USDT', 'USDC', 'ETH', 'BROCK'],
      'ethereum': ['USDT', 'USDC', 'ETH'],
      'bsc': ['USDT', 'BNB', 'USDC'],
      'solana': ['USDC', 'SOL', 'USDT'],
      'arbitrum': ['USDT', 'ETH', 'ARB'],
      'polygon': ['USDT', 'POL', 'USDC'],
      'optimism': ['USDT', 'ETH', 'OP'],
      'avalanche': ['USDT', 'AVAX', 'USDC'],
      'linea': ['USDT', 'ETH'],
      'scroll': ['USDT', 'ETH'],
      'fantom': ['USDT', 'FTM'],
      'morph': ['USDT', 'ETH'],
      'robinhood-chain': ['USDT', 'ETH'],
      'base-sepolia': ['USDT', 'ETH']
    };
    const standardSyms = defaults[normNet] || ['USDT', 'ETH'];
    const symSet = new Set<string>();
    const res: Array<{ symbol: string; name: string; balance: number; logoUrl?: string }> = [];

    const userAddr = activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';
    const getBal = (sym: string) => {
      if (getAccountBalances) {
        const b = getAccountBalances(userAddr, normNet as any);
        if (b[sym.toUpperCase()] !== undefined) return parseFloat(b[sym.toUpperCase()]) || 0;
      }
      const t = tokens.find(tok => tok.symbol.toUpperCase() === sym.toUpperCase() && (tok.networkId === normNet || tok.networkId === sellNetworkId));
      return parseFloat(t?.balance || '0') || 0;
    };

    list.forEach(t => {
      const s = t.symbol.toUpperCase();
      if (!symSet.has(s)) {
        symSet.add(s);
        res.push({ symbol: s, name: t.name || s, balance: getBal(s), logoUrl: t.logoUrl });
      }
    });

    standardSyms.forEach(s => {
      if (!symSet.has(s)) {
        symSet.add(s);
        res.push({ symbol: s, name: s, balance: getBal(s) });
      }
    });

    // Always include IDR (Saldo Rupiah) option for direct withdrawal to Bank / E-Wallet
    if (!symSet.has('IDR')) {
      symSet.add('IDR');
      res.unshift({ symbol: 'IDR', name: 'Rupiah', balance: idrBalanceInfo.balance });
    } else {
      const idrIdx = res.findIndex(item => item.symbol === 'IDR');
      if (idrIdx >= 0) {
        res[idrIdx] = { ...res[idrIdx], name: 'Rupiah', balance: idrBalanceInfo.balance };
      }
    }

    return res;
  }, [tokens, sellNetworkId, activeAccount?.address, getAccountBalances, idrBalanceInfo.balance]);

  // Synchronized amounts
  const numFiat = parseFloat(fiatAmount) || 0;

  const selectedDepositPriceUsd = useMemo(() => {
    const sym = selectedCrypto.toUpperCase();
    if (sym === 'USDT' || sym === 'USDC') return 1.0;
    if (sym === 'IDR') return rateIdrPerUsdt > 0 ? 1 / rateIdrPerUsdt : 1 / 16350;
    const liveEntry = livePrices?.[sym];
    if (liveEntry?.priceUsd && liveEntry.priceUsd > 0) return liveEntry.priceUsd;
    const tokMatch = tokens.find(t => t.symbol.toUpperCase() === sym && Number(t.priceUsd) > 0);
    if (tokMatch?.priceUsd && tokMatch.priceUsd > 0) return tokMatch.priceUsd;
    if (sym === 'SOL') return 175;
    if (sym === 'TRX') return 0.25;
    return 1.0;
  }, [selectedCrypto, livePrices, tokens, rateIdrPerUsdt]);

  const selectedDepositRateIdr = useMemo(() => {
    const sym = selectedCrypto.toUpperCase();
    if (sym === 'IDR') return 1;
    if (sym === 'USDT' || sym === 'USDC') return rateIdrPerUsdt;
    return Math.max(1, selectedDepositPriceUsd * rateIdrPerUsdt);
  }, [selectedCrypto, selectedDepositPriceUsd, rateIdrPerUsdt]);

  const selectedDepositNetworkId: NetworkId = useMemo(() => {
    const sym = selectedCrypto.toUpperCase();
    if (sym === 'SOL') return 'solana';
    if (sym === 'TRX') return 'tron';
    if (sym === 'IDR') return 'base-mainnet';
    if (sym === 'USDC') return 'base-mainnet';
    return (activeNetworkId && activeNetworkId !== 'all') ? activeNetworkId : 'base-mainnet';
  }, [selectedCrypto, activeNetworkId]);

  const cryptoEstimated = useMemo(() => {
    const sym = selectedCrypto.toUpperCase();
    if (sym === 'IDR') return String(Math.round(numFiat));
    if (selectedDepositRateIdr <= 0) return '0';
    const raw = numFiat / selectedDepositRateIdr;
    if (sym === 'SOL') return raw.toFixed(4);
    return raw.toFixed(2);
  }, [selectedCrypto, numFiat, selectedDepositRateIdr]);

  const formattedDepositEstimate = useMemo(() => {
    if (selectedCrypto.toUpperCase() === 'IDR') {
      return `Rp ${Math.round(numFiat).toLocaleString('id-ID')}`;
    }
    return `~${cryptoEstimated} ${selectedCrypto}`;
  }, [selectedCrypto, numFiat, cryptoEstimated]);

  const renderDepositAssetIcon = (symbol: string, size = 18) => {
    if (symbol.toUpperCase() === 'IDR') {
      return (
        <span
          className="rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-300 font-black flex items-center justify-center shrink-0"
          style={{ width: size, height: size, fontSize: Math.max(8, Math.round(size * 0.45)) }}
        >
          Rp
        </span>
      );
    }
    return <CryptoIcon symbol={symbol} size={size} />;
  };

  const sellCryptoAmountNum = useMemo(() => {
    if (isSellingIdr) {
      return Math.round(Math.max(0, numFiat));
    }
    if (sellInputMode === 'crypto') {
      return parseFloat(sellCryptoAmount) || 0;
    } else {
      return tokenRateIdr > 0 ? parseFloat((numFiat / tokenRateIdr).toFixed(4)) : 0;
    }
  }, [isSellingIdr, sellInputMode, sellCryptoAmount, numFiat, tokenRateIdr]);

  const effectiveFiatAmount = useMemo(() => {
    if (isSellingIdr) {
      return Math.round(Math.max(0, numFiat));
    }
    if (sellInputMode === 'crypto') {
      return Math.round(sellCryptoAmountNum * tokenRateIdr);
    } else {
      return Math.round(numFiat);
    }
  }, [isSellingIdr, sellInputMode, sellCryptoAmountNum, tokenRateIdr, numFiat]);

  const isInsufficientBalance = tradeType === 'sell' && (
    sellCryptoAmountNum > availableBalance || availableBalance <= 0 || sellCryptoAmountNum <= 0
  );

  // Dynamic QRIS EMVCo payload
  const merchantName = qrisConfig?.merchantName || 'ALINA CELL';
  const rawQrisPayload = qrisConfig?.qrisPayload || '00020101021126570011ID.DANA.WWW011893600915380380092002098038009200303UMI51440014ID.CO.QRIS.WWW0215ID10243638173610303UMI5204481453033605802ID5910Alina Cell6014Kab. Kepahiang61053937363049AA4';
  const activeQrisPayload = buildValidQrisPayload(rawQrisPayload, numFiat, merchantName);

  // Official Bank Details
  const bankAccounts = {
    bca: {
      name: 'Bank Central Asia (BCA)',
      number: qrisConfig?.accountNumber && qrisConfig.accountNumber !== 'QRIS-LIVE-888' ? qrisConfig.accountNumber : '8038009200',
      holder: qrisConfig?.accountHolderName || 'ALINA CELL / BASEROCKY TREASURY',
      code: '014'
    },
    mandiri: {
      name: 'Bank Mandiri',
      number: '1370019283741',
      holder: 'ALINA CELL / BASEROCKY OFFICIAL',
      code: '008'
    },
    bri: {
      name: 'Bank Rakyat Indonesia (BRI)',
      number: '020601084729503',
      holder: 'ALINA CELL / BASEROCKY TREASURY',
      code: '002'
    }
  };

  const currentBank = bankAccounts[selectedDepositBank];

  const handleNextStep = () => {
    if (tradeType === 'buy' && numFiat < 20000) {
      showToast({
        type: 'warning',
        title: isId ? 'Minimal Transaksi' : 'Minimum Amount',
        message: isId ? 'Minimal transaksi Rp 20.000' : 'Minimum transaction is IDR 20,000'
      });
      return;
    }

    if (method === 'p2p') {
      onClose();
      onOpenP2P?.();
      return;
    }

    if (tradeType === 'sell') {
      if (sellCryptoAmountNum <= 0) {
        showToast({
          type: 'warning',
          title: isId ? 'Jumlah Belum Diisi' : 'Amount Required',
          message: isSellingIdr
            ? (isId ? 'Silakan masukkan jumlah Rupiah (IDR) yang ingin ditarik.' : 'Please enter the IDR amount to withdraw.')
            : (isId ? 'Silakan masukkan jumlah token yang ingin dijual.' : 'Please enter the crypto amount to sell.')
        });
        return;
      }

      if (isSellingIdr && effectiveFiatAmount < 20000) {
        showToast({
          type: 'warning',
          title: isId ? 'Minimal Penarikan' : 'Minimum Withdrawal',
          message: isId ? 'Minimal penarikan saldo Rupiah adalah Rp 20.000.' : 'Minimum IDR withdrawal is Rp 20,000.'
        });
        return;
      }

      if (sellCryptoAmountNum > availableBalance) {
        showToast({
          type: 'error',
          title: isId ? 'Saldo Tidak Mencukupi' : 'Insufficient Balance',
          message: isSellingIdr
            ? (isId
                ? `Saldo Rupiah (IDR) tidak mencukupi. Saldo tersedia: Rp ${Math.round(availableBalance).toLocaleString('id-ID')}`
                : `Insufficient IDR balance. Available: Rp ${Math.round(availableBalance).toLocaleString('id-ID')}`)
            : (isId
                ? `Saldo ${sellTokenSymbol} di jaringan ${SUPPORTED_NETWORKS[sellNetworkId]?.name || sellNetworkId} tidak mencukupi. Saldo tersedia: ${availableBalance.toFixed(4)} ${sellTokenSymbol}`
                : `Insufficient ${sellTokenSymbol} balance. Available: ${availableBalance.toFixed(4)} ${sellTokenSymbol}`)
        });
        return;
      }

      if (!userAccountNumber.trim() || !userAccountHolder.trim()) {
        showToast({
          type: 'warning',
          title: isId ? 'Data Rekening Belum Lengkap' : 'Incomplete Account Details',
          message: isId ? 'Silakan isi nomor rekening dan nama pemilik rekening tujuan.' : 'Please enter your bank account number and account holder name.'
        });
        return;
      }
      executePaymentSettlement();
      return;
    }

    // Buy Mode routing - strictly QRIS Instan
    NativeBridge.hapticFeedback('medium');
    setStep('pay_qris');
  };

  const executePaymentSettlement = async () => {
    setIsProcessing(true);
    NativeBridge.hapticFeedback('medium');

    const genOrderId = String(Math.floor(100000 + Math.random() * 900000));
    setCreatedOrderId(genOrderId);

    try {
      if (tradeType === 'buy') {
        if (createBuyOrder) {
          await createBuyOrder({
            orderId: genOrderId,
            userAddress: activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
            fiatAmount: numFiat,
            fiatCurrency: 'IDR',
            targetCrypto: selectedCrypto,
            targetNetworkId: selectedDepositNetworkId,
            cryptoAmount: cryptoEstimated,
            rateUsed: selectedDepositRateIdr,
            paymentMethod: method === 'qris' ? 'qris' : 'bank',
            proofNote: method === 'qris'
              ? `Pembayaran QRIS (${merchantName}) Rp ${numFiat.toLocaleString('id-ID')}`
              : `Transfer Bank ${selectedDepositBank.toUpperCase()} (${currentBank.number}) Rp ${numFiat.toLocaleString('id-ID')}`
          });
        }
      } else {
        // Withdrawal / Sell Crypto or direct IDR to Bank/E-Wallet
        if (executeWithdrawal) {
          const finalTokenAmountStr = isSellingIdr ? String(Math.round(sellCryptoAmountNum)) : sellCryptoAmountNum.toString();
          const finalFiatNum = isSellingIdr
            ? Math.round(sellCryptoAmountNum)
            : (effectiveFiatAmount > 0 ? effectiveFiatAmount : Math.round(sellCryptoAmountNum * tokenRateIdr));
          await executeWithdrawal({
            tokenSymbol: sellTokenSymbol,
            tokenAmount: finalTokenAmountStr,
            networkId: effectiveSellNetworkId,
            fiatAmount: finalFiatNum,
            fiatCurrency: 'IDR',
            destination: {
              method: 'bank_transfer',
              providerName: userWithdrawBank || 'Bank Transfer',
              accountNumber: userAccountNumber || '-',
              accountHolderName: userAccountHolder || 'User',
              notes: isSellingIdr
                ? `Penarikan Saldo Rupiah Rp ${finalFiatNum.toLocaleString('id-ID')} ke ${userWithdrawBank} (${userAccountNumber} a.n ${userAccountHolder})`
                : `Pencairan ${finalTokenAmountStr} ${sellTokenSymbol} (${SUPPORTED_NETWORKS[effectiveSellNetworkId]?.shortName || effectiveSellNetworkId}) ke ${userWithdrawBank} (${userAccountNumber} a.n ${userAccountHolder})`
            }
          });
        }
      }
    } catch (err) {
      console.error('Error submitting order to developer control:', err);
    }

    setTimeout(() => {
      setIsProcessing(false);
      setStep('success');
      NativeBridge.playNotificationSound('success');
      NativeBridge.hapticFeedback('success');
    }, 1200);
  };

  const handleCopyText = (text: string, type: 'invoice' | 'account' | 'amount') => {
    NativeBridge.copyToClipboard(text);
    NativeBridge.hapticFeedback('success');
    if (type === 'invoice') {
      setCopiedInvoice(true);
      setTimeout(() => setCopiedInvoice(false), 2000);
    } else if (type === 'account') {
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 2000);
    } else if (type === 'amount') {
      setCopiedAmount(true);
      setTimeout(() => setCopiedAmount(false), 2000);
    }
    showToast({
      type: 'success',
      title: isId ? 'Tersalin ke Clipboard' : 'Copied to Clipboard',
      message: text
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-fade-in select-none">
      <div className="w-full max-w-md bg-[#0f1521] border border-[#1e2a3c] rounded-3xl p-5 shadow-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#1c2638]">
          <div className="flex items-center gap-2.5">
            {step !== 'input' && step !== 'success' && (
              <button
                type="button"
                onClick={() => setStep('input')}
                className="w-8 h-8 rounded-full bg-[#182130] hover:bg-[#202c40] text-slate-300 hover:text-white flex items-center justify-center transition-colors mr-0.5"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}

            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-400 to-[#00f0ff] p-0.5 flex items-center justify-center">
              <div className="w-full h-full bg-[#0a111a] rounded-[14px] flex items-center justify-center text-emerald-400">
                {step === 'pay_qris' ? <QrCode className="w-4 h-4 text-[#00f0ff]" /> : <CreditCard className="w-4 h-4" />}
              </div>
            </div>
            <div>
              <h3 className="text-base font-bold text-white leading-tight">
                {step === 'pay_qris' && (isId ? 'Pembayaran QRIS Instan' : 'QRIS Instant Payment')}
                {step === 'pay_bank' && (isId ? 'Instruksi Transfer Bank' : 'Bank Transfer Payment')}
                {step === 'success' && (isId ? 'Transaksi Berhasil' : 'Transaction Success')}
                {step === 'input' && (tradeType === 'buy'
                  ? (isId ? 'Beli Kripto Instan' : 'Buy Crypto Instantly')
                  : isSellingIdr
                  ? (isId ? 'Tarik Saldo Rupiah (IDR)' : 'Withdraw Rupiah (IDR)')
                  : (isId ? 'Jual Kripto ke Rupiah' : 'Sell Crypto to Fiat'))}
              </h3>
              <p className="text-[11px] text-slate-400">
                {step === 'pay_qris' && (isId ? 'Scan dengan GoPay, OVO, Dana, BCA, Mandiri' : 'Scan with all Indonesian Mobile Banking & E-Wallets')}
                {step === 'pay_bank' && (isId ? 'Transfer ke rekening resmi BaseRocky' : 'Transfer to official BaseRocky treasury account')}
                {step === 'success' && (isId ? 'Saldo telah masuk ke dompet Anda' : 'Tokens deposited directly into your wallet')}
                {step === 'input' && (isId ? 'Metode pembayaran lokal & internasional resmi' : 'Official local & global payment gateways')}
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-[#1c2432] hover:bg-[#253042] text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* STEP 1: INPUT FORM & PAYMENT METHOD SELECTOR */}
        {step === 'input' && (
          <div className="flex-1 overflow-y-auto space-y-3.5 pr-0.5 pt-3">
            {/* Tab Toggle: Buy vs Sell */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-[#090e17] border border-[#1d273a] rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setTradeType('buy');
                }}
                className={`py-2 text-xs font-bold rounded-xl transition-all ${
                  tradeType === 'buy'
                    ? 'bg-[#00f0ff] text-black shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {isId ? 'Beli Kripto (IDR → Kripto)' : 'Buy Crypto'}
              </button>
              <button
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setTradeType('sell');
                }}
                className={`py-2 text-xs font-bold rounded-xl transition-all ${
                  tradeType === 'sell'
                    ? 'bg-emerald-400 text-black shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {isId ? 'Jual Kripto (Kripto → IDR)' : 'Sell Crypto'}
              </button>
            </div>

            {/* Payment Method Selector (Buy Mode - Strictly QRIS Instan) */}
            {tradeType === 'buy' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-slate-300">
                    {isId ? 'Metode Pembayaran:' : 'Payment Method:'}
                  </label>
                  <span className="text-[10px] font-mono font-bold text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                    {isId ? 'Verifikasi Developer' : 'Developer Verified'}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl border bg-gradient-to-r from-[#142333] to-[#0d1726] border-[#00f0ff]/50 shadow-md shadow-[#00f0ff]/10 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white p-1 shrink-0 flex items-center justify-center shadow-md">
                      <QrCode className="w-8 h-8 text-black" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-white">QRIS Instan</span>
                        <span className="text-[9px] font-mono font-extrabold text-cyan-400 bg-cyan-400/15 px-1.5 py-0.5 rounded">
                          {isId ? 'Tersedia' : 'Available'}
                        </span>
                      </div>
                      <span className="text-[10.5px] text-slate-400 block mt-0.5">
                        BCA, Mandiri, BRI, BNI, GoPay, OVO, Dana, ShopeePay
                      </span>
                    </div>
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-[#00f0ff] shrink-0" />
                </div>
              </div>
            )}

            {/* Input Amount Calculator & Form */}
            {tradeType === 'buy' ? (
              <div className="p-3.5 bg-[#0d131f] border border-[#1e2a3c] rounded-2xl space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>{isId ? 'Jumlah Bayar (IDR):' : 'You Pay (IDR):'}</span>
                    <span className="font-mono text-[10px]">Min. Rp 20.000</span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">Rp</span>
                    <input
                      type="number"
                      value={fiatAmount}
                      onChange={e => setFiatAmount(e.target.value)}
                      placeholder="100000"
                      className="w-full pl-10 pr-4 py-2.5 bg-[#141b27] border border-[#222e40] focus:border-[#00f0ff] rounded-xl text-white font-mono text-sm font-bold focus:outline-none"
                    />
                  </div>
                </div>

                {/* Quick Pills */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {['50000', '100000', '250000', '500000', '1000000'].map(val => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        NativeBridge.hapticFeedback('light');
                        setFiatAmount(val);
                      }}
                      className="px-2 py-1 rounded-lg bg-[#141d2a] hover:bg-[#1b2738] text-[10px] font-mono text-slate-300 border border-[#212d3f]"
                    >
                      Rp {(parseInt(val) / 1000).toLocaleString()}k
                    </button>
                  ))}
                </div>

                {/* Deposit Asset Selector */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>{isId ? 'Pilih Aset Diterima:' : 'Receive Asset:'}</span>
                    <span className="font-mono text-[10px] text-cyan-400">
                      {DEPOSIT_ASSETS.find(a => a.symbol === selectedCrypto)?.networkLabel || 'Base'}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {DEPOSIT_ASSETS.map(asset => {
                      const isActive = selectedCrypto.toUpperCase() === asset.symbol;
                      return (
                        <button
                          key={asset.symbol}
                          type="button"
                          onClick={() => {
                            NativeBridge.hapticFeedback('selection');
                            setSelectedCrypto(asset.symbol);
                          }}
                          className={`py-2 px-1 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                            isActive
                              ? 'bg-[#00f0ff]/15 border-[#00f0ff] text-white shadow-md shadow-[#00f0ff]/10'
                              : 'bg-[#141b27] border-[#222e40] text-slate-400 hover:text-white hover:border-[#2e3e56]'
                          }`}
                        >
                          {renderDepositAssetIcon(asset.symbol, 18)}
                          <span className="text-[10px] font-extrabold leading-none">{asset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Estimate crypto / IDR */}
                <div className="p-2.5 rounded-xl bg-[#080d15] border border-[#182333] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] text-slate-400 block">
                      {isId ? 'Estimasi Diterima:' : 'Estimated Receive:'}
                    </span>
                    <span className="text-sm font-black text-emerald-400 font-mono truncate block">
                      {formattedDepositEstimate}
                    </span>
                    <span className="text-[9.5px] text-slate-500 font-mono block">
                      {selectedCrypto.toUpperCase() === 'IDR'
                        ? (isId ? 'Kurs 1:1 (Saldo Rupiah)' : 'Rate 1:1 (IDR Balance)')
                        : `1 ${selectedCrypto} ≈ Rp ${Math.round(selectedDepositRateIdr).toLocaleString('id-ID')}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 bg-[#141c28] px-2.5 py-1.5 rounded-xl border border-[#202c3e] shrink-0">
                    {renderDepositAssetIcon(selectedCrypto, 18)}
                    <span className="text-xs font-bold text-white">{selectedCrypto}</span>
                  </div>
                </div>
              </div>
            ) : (
              /* SELL CRYPTO MODE - Full Network & Token Selector with Balance and MAX */
              <div className="space-y-3 animate-fade-in">
                {/* 1. Pilih Jaringan Blockchain (disembunyikan jika tarik saldo Rupiah/IDR) */}
                {!isSellingIdr ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-[#00f0ff]" />
                        <span>{isId ? 'Pilih Jaringan Blockchain:' : 'Select Blockchain Network:'}</span>
                      </label>
                      <span className="text-[10px] font-mono text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                        {SUPPORTED_NETWORKS[sellNetworkId]?.shortName || sellNetworkId}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                      {[
                        { id: 'base-mainnet', name: 'Base', icon: '🔵' },
                        { id: 'ethereum', name: 'Ethereum', icon: '⟠' },
                        { id: 'bsc', name: 'BSC', icon: '🟡' },
                        { id: 'solana', name: 'Solana', icon: '🟣' },
                        { id: 'arbitrum', name: 'Arbitrum', icon: '🔷' },
                        { id: 'polygon', name: 'Polygon', icon: '🟣' },
                        { id: 'optimism', name: 'Optimism', icon: '🔴' },
                        { id: 'avalanche', name: 'Avalanche', icon: '🔺' }
                      ].map(net => {
                        const isSelected = sellNetworkId === net.id || (net.id === 'base-mainnet' && sellNetworkId === 'base');
                        return (
                          <button
                            key={net.id}
                            type="button"
                            onClick={() => {
                              NativeBridge.hapticFeedback('selection');
                              setSellNetworkId(net.id as NetworkId);
                            }}
                            className={`px-2 py-2 rounded-xl border text-xs font-bold transition-all flex flex-col items-center gap-1 cursor-pointer ${
                              isSelected
                                ? 'bg-[#00f0ff]/15 border-[#00f0ff] text-white shadow-md shadow-[#00f0ff]/15'
                                : 'bg-[#121a27] border-[#1d273a] text-slate-400 hover:text-white hover:border-[#2a384f]'
                            }`}
                          >
                            <span className="text-sm">{net.icon}</span>
                            <span className="text-[10px] leading-none font-bold truncate max-w-full">{net.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {renderDepositAssetIcon('IDR', 26)}
                      <div className="min-w-0">
                        <span className="text-xs font-extrabold text-white block leading-tight">
                          {isId ? 'Penarikan Langsung Saldo Rupiah (IDR)' : 'Direct Rupiah (IDR) Balance Withdrawal'}
                        </span>
                        <span className="text-[10px] text-rose-200/80 block mt-0.5">
                          {isId ? 'Kurs 1:1 tanpa konversi ke rekening Bank / E-Wallet' : '1:1 payout rate directly to your Bank / E-Wallet'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* 2. Pilih Token / IDR & Tampilkan Saldo Tersedia */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] gap-2">
                    <label className="font-semibold text-slate-300 flex items-center gap-1.5 shrink-0">
                      <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{isId ? 'Pilih Aset Ditarik:' : 'Select Asset to Withdraw:'}</span>
                    </label>
                    <div className="text-[10px] font-mono text-slate-400 truncate">
                      {isId ? 'Saldo' : 'Balance'}:{' '}
                      <strong className="text-white font-bold">
                        {isSellingIdr
                          ? `Rp ${Math.round(availableBalance).toLocaleString('id-ID')}`
                          : `${availableBalance.toLocaleString(undefined, { maximumFractionDigits: 4 })} ${sellTokenSymbol}`}
                      </strong>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                    {availableTokensForNetwork.map(t => {
                      const isSelected = sellTokenSymbol.toUpperCase() === t.symbol.toUpperCase();
                      const isIdrOpt = t.symbol.toUpperCase() === 'IDR';
                      return (
                        <button
                          key={t.symbol}
                          type="button"
                          onClick={() => {
                            NativeBridge.hapticFeedback('selection');
                            setSellTokenSymbol(t.symbol);
                            if (isIdrOpt) {
                              setSellInputMode('fiat');
                            }
                          }}
                          className={`px-2 py-2 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer min-w-0 ${
                            isSelected
                              ? isIdrOpt
                                ? 'bg-rose-500/15 border-rose-400 text-white shadow-md shadow-rose-500/10'
                                : 'bg-emerald-500/15 border-emerald-400 text-white shadow-md shadow-emerald-500/10'
                              : 'bg-[#121a27] border-[#1d273a] text-slate-400 hover:text-white'
                          }`}
                        >
                          {renderDepositAssetIcon(t.symbol, 18)}
                          <div className="text-left min-w-0">
                            <span className="text-[11px] font-black block leading-none truncate">
                              {t.symbol}
                            </span>
                            <span className="text-[9.5px] font-mono text-slate-400 block mt-0.5 leading-none truncate">
                              {isIdrOpt
                                ? `Rp ${Math.round(t.balance).toLocaleString('id-ID')}`
                                : t.balance.toLocaleString(undefined, { maximumFractionDigits: 3 })}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Input Nominal & Tombol MAX */}
                <div className="p-3.5 bg-[#0d131f] border border-[#1e2a3c] rounded-2xl space-y-3">
                  {!isSellingIdr && (
                    <div className="flex items-center justify-between text-[11px] pb-1 border-b border-[#1b2536]">
                      <span className="text-slate-300 font-semibold">{isId ? 'Mode Input:' : 'Input Mode:'}</span>
                      <div className="flex items-center gap-1 bg-[#141d2a] p-0.5 rounded-lg border border-[#202b3d]">
                        <button
                          type="button"
                          onClick={() => {
                            NativeBridge.hapticFeedback('light');
                            setSellInputMode('crypto');
                          }}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                            sellInputMode === 'crypto'
                              ? 'bg-emerald-400 text-black shadow-xs'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {sellTokenSymbol}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            NativeBridge.hapticFeedback('light');
                            setSellInputMode('fiat');
                          }}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                            sellInputMode === 'fiat'
                              ? 'bg-emerald-400 text-black shadow-xs'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          IDR (Rp)
                        </button>
                      </div>
                    </div>
                  )}

                  {!isSellingIdr && sellInputMode === 'crypto' ? (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>{isId ? `Jumlah ${sellTokenSymbol} yang Dijual:` : `Amount of ${sellTokenSymbol} to Sell:`}</span>
                        <button
                          type="button"
                          onClick={() => {
                            NativeBridge.hapticFeedback('light');
                            setSellCryptoAmount(availableBalance.toString());
                          }}
                          className="text-[10px] font-bold text-emerald-400 hover:underline cursor-pointer"
                        >
                          {isId ? 'Gunakan Semua (MAX)' : 'Use Max'}
                        </button>
                      </div>

                      <div className="relative">
                        <input
                          type="number"
                          step="any"
                          value={sellCryptoAmount}
                          onChange={e => setSellCryptoAmount(e.target.value)}
                          placeholder="0.00"
                          className="w-full pl-3.5 pr-20 py-2.5 bg-[#141b27] border border-[#222e40] focus:border-emerald-400 rounded-xl text-white font-mono text-sm font-bold focus:outline-none"
                        />
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              NativeBridge.hapticFeedback('medium');
                              setSellCryptoAmount(availableBalance.toString());
                            }}
                            className="px-2 py-1 rounded-md bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 text-[10px] font-black border border-emerald-500/30 cursor-pointer"
                          >
                            MAX
                          </button>
                          <span className="text-xs font-bold text-slate-400 font-mono">{sellTokenSymbol}</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>
                          {isSellingIdr
                            ? (isId ? 'Jumlah Penarikan Rupiah (IDR):' : 'IDR Withdrawal Amount:')
                            : (isId ? 'Jumlah Rupiah Diterima (IDR):' : 'Amount to Receive (IDR):')}
                        </span>
                        <span className="font-mono text-[10px]">Min. Rp 20.000</span>
                      </div>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">Rp</span>
                        <input
                          type="number"
                          value={fiatAmount}
                          onChange={e => setFiatAmount(e.target.value)}
                          placeholder="100000"
                          className="w-full pl-10 pr-16 py-2.5 bg-[#141b27] border border-[#222e40] focus:border-emerald-400 rounded-xl text-white font-mono text-sm font-bold focus:outline-none"
                        />
                        {isSellingIdr && (
                          <button
                            type="button"
                            onClick={() => {
                              NativeBridge.hapticFeedback('medium');
                              setFiatAmount(String(Math.floor(availableBalance)));
                            }}
                            className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 rounded-md bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 text-[10px] font-black border border-rose-500/30 cursor-pointer"
                          >
                            MAX
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Quick Percentage Chips */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[0.25, 0.5, 0.75, 1.0].map(pct => {
                      const pctLabel = pct === 1.0 ? '100% (MAX)' : `${pct * 100}%`;
                      return (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => {
                            NativeBridge.hapticFeedback('light');
                            if (isSellingIdr) {
                              setFiatAmount(String(Math.floor(availableBalance * pct)));
                            } else {
                              const targetVal = parseFloat((availableBalance * pct).toFixed(6));
                              if (sellInputMode === 'crypto') {
                                setSellCryptoAmount(targetVal.toString());
                              } else {
                                const targetFiat = Math.round(targetVal * tokenRateIdr);
                                setFiatAmount(targetFiat.toString());
                              }
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#141d2a] hover:bg-[#1b2738] text-[10px] font-mono text-slate-300 border border-[#212d3f] active:scale-95 cursor-pointer"
                        >
                          {pctLabel}
                        </button>
                      );
                    })}
                  </div>

                  {/* Conversion Details Card */}
                  <div className="p-2.5 rounded-xl bg-[#080d15] border border-[#182333] flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-slate-400 block">
                        {isId ? 'Estimasi Diterima Bersih:' : 'Estimated Receive:'}
                      </span>
                      <span className="text-sm font-black text-emerald-400 font-mono">
                        Rp {effectiveFiatAmount.toLocaleString('id-ID')}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[9.5px] text-slate-400 block font-mono">
                        {isSellingIdr
                          ? (isId ? '1 IDR = Rp 1 (Kurs 1:1)' : '1 IDR = Rp 1 (1:1 Rate)')
                          : `1 ${sellTokenSymbol} = Rp ${tokenRateIdr.toLocaleString('id-ID')}`}
                      </span>
                      <span className="text-[10px] text-slate-300 font-bold">
                        {isSellingIdr
                          ? `Rp ${Math.round(sellCryptoAmountNum).toLocaleString('id-ID')}`
                          : `${sellCryptoAmountNum} ${sellTokenSymbol}`}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 4. Peringatan Saldo Kurang */}
                {isInsufficientBalance && (
                  <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-rose-300 text-xs">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="font-bold block leading-tight">
                        {isId ? 'Saldo Tidak Mencukupi' : 'Insufficient Balance'}
                      </span>
                      <p className="text-[11px] text-rose-300/90 mt-0.5 leading-relaxed">
                        {isSellingIdr
                          ? (isId
                              ? `Saldo Rupiah (IDR) Anda saat ini Rp ${Math.round(availableBalance).toLocaleString('id-ID')}. Silakan kurangi nominal penarikan atau isi saldo IDR terlebih dahulu.`
                              : `Your current IDR balance is Rp ${Math.round(availableBalance).toLocaleString('id-ID')}.`)
                          : (isId
                              ? `Saldo ${sellTokenSymbol} Anda di jaringan ${SUPPORTED_NETWORKS[sellNetworkId]?.shortName || sellNetworkId} adalah ${availableBalance.toFixed(4)} ${sellTokenSymbol}. Silakan kurangi jumlah token atau pilih jaringan lain.`
                              : `Your ${sellTokenSymbol} balance on ${SUPPORTED_NETWORKS[sellNetworkId]?.shortName || sellNetworkId} is ${availableBalance.toFixed(4)} ${sellTokenSymbol}.`)}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* FORM REKENING PENCAIRAN (FOR SELL CRYPTO MODE) */}
            {tradeType === 'sell' && (
              <div className="p-3.5 bg-[#0d131f] border border-[#1e2a3c] rounded-2xl space-y-3 animate-fade-in">
                <div className="flex items-center gap-2 text-white font-bold text-xs pb-1 border-b border-[#1c2638]">
                  <Building2 className="w-4 h-4 text-emerald-400" />
                  <span>{isId ? 'Rekening Bank / E-Wallet Tujuan Pencairan:' : 'Destination Bank / E-Wallet Account:'}</span>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400">{isId ? 'Pilih Bank / E-Wallet:' : 'Select Bank / E-Wallet:'}</label>
                  <select
                    value={userWithdrawBank}
                    onChange={e => setUserWithdrawBank(e.target.value)}
                    className="w-full px-3 py-2 bg-[#141b27] border border-[#222e40] rounded-xl text-xs text-white focus:outline-none focus:border-emerald-400 font-semibold cursor-pointer"
                  >
                    <option value="BCA">BCA (Bank Central Asia)</option>
                    <option value="Mandiri">Bank Mandiri</option>
                    <option value="BRI">Bank BRI</option>
                    <option value="BNI">Bank BNI</option>
                    <option value="DANA">DANA E-Wallet</option>
                    <option value="GoPay">GoPay</option>
                    <option value="OVO">OVO</option>
                    <option value="ShopeePay">ShopeePay</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400">{isId ? 'Nomor Rekening / No. HP E-Wallet:' : 'Account Number / Phone Number:'}</label>
                  <input
                    type="text"
                    value={userAccountNumber}
                    onChange={e => setUserAccountNumber(e.target.value)}
                    placeholder={isId ? 'Contoh: 8038009200 / 08123456789' : 'e.g.: 8038009200 / 08123456789'}
                    className="w-full px-3 py-2 bg-[#141b27] border border-[#222e40] rounded-xl text-xs text-white font-mono placeholder:text-slate-600 focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400">{isId ? 'Nama Pemilik Rekening (Sesuai KTP):' : 'Account Holder Name:'}</label>
                  <input
                    type="text"
                    value={userAccountHolder}
                    onChange={e => setUserAccountHolder(e.target.value)}
                    placeholder={isId ? 'Contoh: BUDI SANTOSO' : 'e.g.: JOHN DOE'}
                    className="w-full px-3 py-2 bg-[#141b27] border border-[#222e40] rounded-xl text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>
            )}

            {/* QRIS / Bank Preview Banner */}
            {tradeType === 'buy' && method === 'qris' && (
              <div className="p-3 bg-[#0d131f] border border-[#00f0ff]/30 rounded-2xl flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-white p-1 shrink-0 flex items-center justify-center shadow-md">
                  <QrCode className="w-9 h-9 text-black" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-white block">{isId ? 'QRIS Standar Bank Indonesia' : 'QRIS Bank Indonesia Standard'}</span>
                  <p className="text-[10.5px] text-slate-400 leading-relaxed">
                    {isId
                      ? 'Kode QRIS akan muncul di langkah berikutnya untuk discan lewat BCA, Mandiri, GoPay, OVO, Dana, dll. Setelah membayar, tekan "Saya Sudah Bayar" agar order masuk ke antrean verifikasi Developer Control.'
                      : 'Scan the QRIS code on the next step using BCA, Mandiri, GoPay, OVO, Dana, etc. After paying, tap "I Have Paid" to submit the order for Developer Control verification.'}
                  </p>
                </div>
              </div>
            )}

            {/* P2P Redirect note (Sell mode only) */}
            {tradeType === 'sell' && (
              <div className="text-center pt-0.5 pb-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenP2P?.();
                  }}
                  className="text-[11px] text-[#00f0ff] hover:underline"
                >
                  {isId ? 'Atau gunakan Pasar P2P Bebas Biaya (Direct Seller/Buyer) →' : 'Or use Zero-Fee P2P Marketplace (Direct Traders) →'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Fixed Submit Footer on Step 1 so CTA is never clipped on mobile */}
        {step === 'input' && (
          <div className="pt-3 mt-1 border-t border-[#1c2638] shrink-0">
            <button
              type="button"
              disabled={isProcessing || (tradeType === 'sell' ? (isInsufficientBalance || sellCryptoAmountNum <= 0) : numFiat < 20000)}
              onClick={handleNextStep}
              className="w-full py-3.5 bg-gradient-to-r from-emerald-400 via-teal-400 to-[#00f0ff] hover:opacity-90 disabled:opacity-40 text-black font-extrabold text-xs rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
            >
              {isProcessing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{isId ? 'Memproses Transaksi...' : 'Processing Transaction...'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {tradeType === 'buy'
                      ? (isId ? `Lanjut Pembayaran Rp ${numFiat.toLocaleString('id-ID')}` : `Continue Payment Rp ${numFiat.toLocaleString('id-ID')}`)
                      : isInsufficientBalance
                      ? (isId ? 'Saldo Tidak Mencukupi' : 'Insufficient Balance')
                      : isSellingIdr
                      ? (isId ? `Tarik Rp ${effectiveFiatAmount.toLocaleString('id-ID')} ke ${userWithdrawBank}` : `Withdraw Rp ${effectiveFiatAmount.toLocaleString('id-ID')}`)
                      : (isId ? `Cairkan ${sellCryptoAmountNum} ${sellTokenSymbol} (~Rp ${effectiveFiatAmount.toLocaleString('id-ID')})` : `Confirm Sale of ${sellCryptoAmountNum} ${sellTokenSymbol}`)}
                  </span>
                </>
              )}
            </button>
          </div>
        )}

        {/* STEP 2A: TAMPILAN KODE QRIS LENGKAP */}
        {step === 'pay_qris' && (
          <div className="flex-1 overflow-y-auto space-y-3.5 pr-0.5 pt-3 animate-fade-in text-center">
            {/* Countdown Badge */}
            <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#141d2a] border border-[#212d3f] text-xs font-mono">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                <span>{isId ? 'Sisa Waktu Bayar:' : 'Time Remaining:'}</span>
              </span>
              <span className="font-bold text-amber-400">{formatTimer(timeLeftSeconds)}</span>
            </div>

            {/* Big QRIS Card */}
            <div className="p-4 bg-white rounded-3xl shadow-2xl space-y-2.5 max-w-[280px] mx-auto text-black">
              {/* QRIS Top Header Bar */}
              <div className="flex items-center justify-between border-b border-neutral-200 pb-2">
                <div className="text-left">
                  <span className="text-[11px] font-black tracking-tight text-neutral-900 block leading-none">QRIS</span>
                  <span className="text-[7.5px] font-semibold text-neutral-500 uppercase tracking-wider block">
                    {isId ? 'Standar Pembayaran Nasional' : 'National Payment Standard'}
                  </span>
                </div>
                <div className="px-1.5 py-0.5 rounded bg-red-600 text-white font-black text-[9px] tracking-wider">
                  GPN
                </div>
              </div>

              {/* Scannable High-DPI QR Code SVG */}
              <div className="p-2 bg-white rounded-xl flex items-center justify-center shadow-inner border border-neutral-100">
                <QRCodeSVG
                  value={activeQrisPayload}
                  size={200}
                  level="M"
                  includeMargin={false}
                />
              </div>

              {/* Merchant Details */}
              <div className="text-center pt-1 border-t border-neutral-200 space-y-0.5">
                <span className="text-xs font-black text-neutral-900 block uppercase tracking-tight">
                  {merchantName}
                </span>
                <span className="text-[9px] font-mono text-neutral-500 block">
                  NMID: ID1024363817361
                </span>
              </div>
            </div>

            {/* Payment Summary */}
            <div className="p-3 bg-[#0d131f] border border-[#1e2a3c] rounded-2xl flex items-center justify-between">
              <div className="text-left">
                <span className="text-[10px] text-slate-400 block">{isId ? 'Total Tagihan:' : 'Total Amount:'}</span>
                <span className="text-base font-black text-white font-mono">Rp {numFiat.toLocaleString('id-ID')}</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopyText(String(numFiat), 'amount')}
                className="px-2.5 py-1.5 rounded-xl bg-[#141d2a] hover:bg-[#1b2738] text-xs font-bold text-[#00f0ff] border border-[#212d3f] flex items-center gap-1 transition-all"
              >
                {copiedAmount ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedAmount ? (isId ? 'Tersalin' : 'Copied') : (isId ? 'Salin' : 'Copy')}</span>
              </button>
            </div>

            {/* Verification notice */}
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[10.5px] text-amber-200 leading-relaxed text-left">
              {isId
                ? 'QRIS statis tidak terhubung payment gateway otomatis. Setelah pembayaran berhasil di m-Banking / e-Wallet Anda, tekan tombol di bawah agar order masuk ke antrean Developer Control dan saldo segera disetujui.'
                : 'This static QRIS is not connected to an auto-webhook gateway. After completing payment in your banking/e-wallet app, tap the button below to submit the order for Developer Control approval.'}
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={isProcessing}
                onClick={executePaymentSettlement}
                className="w-full py-3.5 bg-gradient-to-r from-emerald-400 via-teal-400 to-[#00f0ff] hover:opacity-90 disabled:opacity-40 text-black font-extrabold text-xs rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{isId ? 'Mengirim ke Verifikasi...' : 'Submitting Order...'}</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isId ? 'Saya Sudah Bayar (Kirim Verifikasi)' : 'I Have Paid (Submit for Verification)'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleCopyText(activeQrisPayload, 'invoice')}
                className="w-full py-2.5 bg-[#141d2a] hover:bg-[#1c2738] text-slate-300 font-bold text-xs rounded-xl border border-[#212d3f] flex items-center justify-center gap-1.5 transition-all"
              >
                {copiedInvoice ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedInvoice ? (isId ? 'Kode QRIS String Tersalin' : 'QRIS String Copied') : (isId ? 'Salin String Kode QRIS' : 'Copy Raw QRIS String')}</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2B: TAMPILAN REKENING TRANSFER BANK */}
        {step === 'pay_bank' && (
          <div className="flex-1 overflow-y-auto space-y-3.5 pr-0.5 pt-3 animate-fade-in">
            {/* Bank Choice Tab */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-slate-300">{isId ? 'Pilih Bank Tujuan Transfer:' : 'Select Destination Bank:'}</label>
              <div className="grid grid-cols-3 gap-2">
                {(['bca', 'mandiri', 'bri'] as const).map(bKey => (
                  <button
                    key={bKey}
                    type="button"
                    onClick={() => {
                      NativeBridge.hapticFeedback('light');
                      setSelectedDepositBank(bKey);
                    }}
                    className={`py-2 px-2.5 rounded-xl border text-center transition-all ${
                      selectedDepositBank === bKey
                        ? 'bg-[#142333] border-[#00f0ff] text-white font-black shadow-md'
                        : 'bg-[#0d131f] border-[#1d273a] text-slate-400 hover:text-white'
                    }`}
                  >
                    <span className="text-xs uppercase">{bKey}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Bank Account Card */}
            <div className="p-4 bg-[#0d131f] border border-[#1e2a3c] rounded-2xl space-y-3">
              <div className="flex items-center justify-between border-b border-[#1c2638] pb-2">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-cyan-400" />
                  <span>{currentBank.name}</span>
                </span>
                <span className="text-[10px] font-mono text-cyan-400 bg-cyan-400/10 px-2 py-0.5 rounded">
                  {isId ? 'Kode Bank:' : 'Bank Code:'} {currentBank.code}
                </span>
              </div>

              {/* Account Number */}
              <div className="p-3 bg-[#141b27] border border-[#222e40] rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 block">{isId ? 'Nomor Rekening / Virtual Account:' : 'Account Number:'}</span>
                  <span className="text-base font-black text-white font-mono tracking-wider">{currentBank.number}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyText(currentBank.number, 'account')}
                  className="p-2 rounded-lg bg-[#1c2432] hover:bg-[#253042] text-cyan-400 flex items-center gap-1 text-xs font-bold transition-colors"
                >
                  {copiedAccount ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedAccount ? (isId ? 'Tersalin' : 'Copied') : (isId ? 'Salin' : 'Copy')}</span>
                </button>
              </div>

              {/* Account Holder */}
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">{isId ? 'Atas Nama:' : 'Account Holder:'}</span>
                <span className="font-bold text-white uppercase">{currentBank.holder}</span>
              </div>

              {/* Amount to transfer */}
              <div className="flex items-center justify-between text-xs pt-2 border-t border-[#1c2638]">
                <span className="text-slate-400">{isId ? 'Nominal Transfer:' : 'Transfer Amount:'}</span>
                <span className="font-black text-emerald-400 font-mono text-sm">Rp {numFiat.toLocaleString('id-ID')}</span>
              </div>
            </div>

            {/* Transfer Instructions */}
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-[11px] text-amber-300 leading-relaxed space-y-1">
              <span className="font-bold block flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                {isId ? 'Petunjuk Transfer:' : 'Instructions:'}
              </span>
              <p>
                {isId
                  ? `Pastikan mentransfer sesuai nominal tepat Rp ${numFiat.toLocaleString('id-ID')}. Begitu dana terkirim, klik tombol konfirmasi di bawah untuk menerima ${selectedCrypto} secara instan.`
                  : `Please transfer the exact amount of IDR ${numFiat.toLocaleString('id-ID')}. Once transferred, click the button below to receive ${selectedCrypto} instantly.`}
              </p>
            </div>

            {/* Action Button */}
            <button
              type="button"
              disabled={isProcessing}
              onClick={executePaymentSettlement}
              className="w-full py-3.5 bg-gradient-to-r from-emerald-400 via-teal-400 to-[#00f0ff] hover:opacity-90 disabled:opacity-40 text-black font-extrabold text-xs rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
            >
              {isProcessing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{isId ? 'Memverifikasi Transfer...' : 'Verifying Transfer...'}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isId ? 'Saya Sudah Transfer (Konfirmasi)' : 'I Have Transferred (Confirm)'}</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* STEP 3: SUBMISSION SUCCESS & PENDING DEVELOPER CONFIRMATION SCREEN */}
        {step === 'success' && (
          <div className="py-8 text-center space-y-4 animate-fade-in flex-1 flex flex-col justify-center">
            <div className="w-16 h-16 rounded-3xl bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto shadow-inner">
              <Clock className="w-8 h-8 animate-pulse text-amber-400" />
            </div>

            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-black uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                {isId ? 'Menunggu Konfirmasi Developer' : 'Pending Developer Approval'}
              </span>

              <h4 className="text-base font-extrabold text-white">
                {isId
                  ? (tradeType === 'buy' ? 'Permintaan Deposit Berhasil Diajukan!' : 'Permintaan Penarikan Berhasil Diajukan!')
                  : (tradeType === 'buy' ? 'Deposit Request Submitted!' : 'Withdrawal Request Submitted!')}
              </h4>

              {createdOrderId && (
                <div className="text-xs font-mono font-bold text-[#00f0ff]">
                  Order ID: #{createdOrderId}
                </div>
              )}

              <p className="text-xs text-slate-300 mt-2 max-w-sm mx-auto leading-relaxed">
                {isId ? (
                  tradeType === 'buy' ? (
                    <>
                      Pembayaran deposit sebesar <strong>Rp {numFiat.toLocaleString('id-ID')}</strong> ({formattedDepositEstimate}) telah masuk ke antrean verifikasi Developer Control. Saldo {selectedCrypto} akan otomatis masuk ke dompet Anda begitu disetujui oleh Developer.
                    </>
                  ) : isSellingIdr ? (
                    <>
                      Penarikan saldo Rupiah sebesar <strong>Rp {effectiveFiatAmount.toLocaleString('id-ID')}</strong> ke rekening <strong>{userWithdrawBank} ({userAccountNumber} a.n {userAccountHolder})</strong> telah dikirim ke Developer Control. Dana akan ditransfer begitu disetujui.
                    </>
                  ) : (
                    <>
                      Penarikan sebesar <strong>{sellCryptoAmountNum} {sellTokenSymbol}</strong> (~Rp {effectiveFiatAmount.toLocaleString('id-ID')}) di jaringan <strong>{SUPPORTED_NETWORKS[effectiveSellNetworkId]?.name || effectiveSellNetworkId}</strong> ke rekening <strong>{userWithdrawBank} ({userAccountNumber} a.n {userAccountHolder})</strong> telah dikirim ke Developer Control. Dana akan ditransfer begitu disetujui.
                    </>
                  )
                ) : (
                  tradeType === 'buy'
                    ? `Your deposit request of IDR ${numFiat.toLocaleString('id-ID')} (${formattedDepositEstimate}) is pending confirmation from Developer Control.`
                    : isSellingIdr
                    ? `Your Rupiah withdrawal request of Rp ${effectiveFiatAmount.toLocaleString('id-ID')} to ${userWithdrawBank} (${userAccountNumber}) is pending transfer from Developer Control.`
                    : `Your withdrawal request of ${sellCryptoAmountNum} ${sellTokenSymbol} (~IDR ${effectiveFiatAmount.toLocaleString('id-ID')}) on ${SUPPORTED_NETWORKS[effectiveSellNetworkId]?.name || effectiveSellNetworkId} to ${userWithdrawBank} (${userAccountNumber}) is pending transfer from Developer Control.`
                )}
              </p>
            </div>

            <div className="pt-3">
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-2xl transition-all cursor-pointer shadow-lg shadow-[#00f0ff]/20"
              >
                {isId ? 'Mengerti & Kembali ke Dompet' : 'Understood & Return to Wallet'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
