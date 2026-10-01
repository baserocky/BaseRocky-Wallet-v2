import React, { useState, useEffect } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { SUPPORTED_NETWORKS } from '../services/networks';
import { NetworkId, WithdrawalMethodType, WithdrawalOrderRecord, Token } from '../types';
import { CryptoIcon } from './CryptoIcon';
import confetti from 'canvas-confetti';
import { QRCodeSVG } from 'qrcode.react';
import { buildValidQrisPayload, extractNmidFromQris } from '../services/qrisService';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Receipt,
  MoreHorizontal,
  Delete,
  CheckCircle2,
  QrCode,
  Sparkles,
  X,
  ExternalLink,
  ShieldCheck,
  Clock,
  Building,
  Copy,
  Check,
  CreditCard,
  Smartphone,
  Wallet,
  Landmark,
  ArrowUpRight,
  Info,
  AlertCircle,
  Loader2,
  Layers
} from 'lucide-react';

interface BuyModalProps {
  onClose: () => void;
  defaultMethod?: 'qris' | 'card';
  initialTradeType?: 'buy' | 'sell';
  onOpenP2P?: () => void;
}

const AVAILABLE_BUY_CRYPTOS = [
  { symbol: 'USDT', name: 'Tether USD', networkId: 'base-mainnet' as NetworkId },
  { symbol: 'USDC', name: 'USD Coin', networkId: 'base-mainnet' as NetworkId },
  { symbol: 'ROCKY', name: 'BaseRocky Token', networkId: 'base-mainnet' as NetworkId },
  { symbol: 'ETH', name: 'Ethereum (Base)', networkId: 'base-mainnet' as NetworkId },
  { symbol: 'BNB', name: 'BNB Smart Chain', networkId: 'bsc' as NetworkId },
  { symbol: 'POL', name: 'Polygon', networkId: 'polygon' as NetworkId },
  { symbol: 'AERO', name: 'Aerodrome', networkId: 'base-mainnet' as NetworkId },
  { symbol: 'BGB', name: 'Bitget Token', networkId: 'ethereum' as NetworkId },
  { symbol: 'ARB', name: 'Arbitrum One', networkId: 'arbitrum' as NetworkId },
  { symbol: 'OP', name: 'OP Mainnet', networkId: 'optimism' as NetworkId }
];

interface WithdrawalMethodOption {
  id: WithdrawalMethodType;
  title: string;
  subtitle: string;
  badge?: string;
  iconType: 'bank' | 'ewallet' | 'card' | 'paypal' | 'venmo' | 'moonpay';
  providers: string[];
}

const WITHDRAWAL_METHODS: WithdrawalMethodOption[] = [
  {
    id: 'bank_transfer',
    title: 'Transfer Bank Indonesia',
    subtitle: 'BCA, Mandiri, BRI, BNI, CIMB Niaga, Permata, SeaBank',
    badge: 'INSTAN (1-5 MENIT)',
    iconType: 'bank',
    providers: [
      'Bank Central Asia (BCA)',
      'Bank Rakyat Indonesia (BRI)',
      'Bank Mandiri',
      'Bank Negara Indonesia (BNI)',
      'CIMB Niaga',
      'Bank Permata',
      'SeaBank Indonesia',
      'Bank Danamon',
      'Bank Syariah Indonesia (BSI)',
      'Bank Jago'
    ]
  },
  {
    id: 'ewallet',
    title: 'E-Wallet Indonesia',
    subtitle: 'DANA, GoPay, OVO, ShopeePay, LinkAja',
    badge: 'POPULER',
    iconType: 'ewallet',
    providers: [
      'DANA',
      'GoPay',
      'OVO',
      'ShopeePay',
      'LinkAja',
      'AstraPay'
    ]
  },
  {
    id: 'card',
    title: 'Credit/debit card',
    subtitle: 'Visa, Mastercard (Global Payout)',
    badge: 'GLOBAL',
    iconType: 'card',
    providers: ['Visa Debit/Credit Card', 'Mastercard']
  },
  {
    id: 'paypal',
    title: 'Paypal',
    subtitle: 'Withdraw directly to PayPal balance',
    badge: 'USD',
    iconType: 'paypal',
    providers: ['PayPal Account']
  },
  {
    id: 'venmo',
    title: 'Venmo',
    subtitle: 'Direct USD payout via Venmo handle',
    badge: 'USA',
    iconType: 'venmo',
    providers: ['Venmo Account']
  },
  {
    id: 'moonpay',
    title: 'Moonpay Balance',
    subtitle: 'Off-ramp payout partner gateway',
    badge: 'FAST',
    iconType: 'moonpay',
    providers: ['MoonPay Account']
  }
];

export const BuyModal: React.FC<BuyModalProps> = ({
  onClose,
  defaultMethod = 'qris',
  initialTradeType = 'buy',
  onOpenP2P
}) => {
  const {
    tokens,
    activeAccount,
    activeNetworkId,
    livePrices,
    qrisConfig,
    createBuyOrder,
    executeWithdrawal,
    withdrawalOrders,
    settings
  } = useWallet();

  const [tradeType, setTradeType] = useState<'buy' | 'sell'>(initialTradeType);
  const [fiatCurrency, setFiatCurrency] = useState<'IDR' | 'USD'>('IDR');
  const [selectedCrypto, setSelectedCrypto] = useState(AVAILABLE_BUY_CRYPTOS[0]);
  const [selectedNetwork, setSelectedNetwork] = useState<NetworkId>(selectedCrypto.networkId);
  const [showCryptoPicker, setShowCryptoPicker] = useState(false);

  // Buy Mode State
  const [fiatAmount, setFiatAmount] = useState<string>('50000');
  const [proofNote, setProofNote] = useState<string>('');
  const [step, setStep] = useState<'input' | 'payment_qris' | 'destination_form' | 'processing_animation' | 'success' | 'history'>('input');
  const [orderResult, setOrderResult] = useState<any>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // Sell / Withdraw State (Matches Screenshot 1 & Screenshot 2)
  const [sellCryptoAmount, setSellCryptoAmount] = useState<string>('0');
  const [selectedWithdrawMethod, setSelectedWithdrawMethod] = useState<WithdrawalMethodOption>(WITHDRAWAL_METHODS[0]);
  const [showMethodDrawer, setShowMethodDrawer] = useState<boolean>(false);
  
  // Destination form fields
  const [selectedProvider, setSelectedProvider] = useState<string>(WITHDRAWAL_METHODS[0].providers[0]);
  const [accountNumber, setAccountNumber] = useState<string>('');
  const [accountHolderName, setAccountHolderName] = useState<string>(activeAccount?.name || '');
  const [destinationNote, setDestinationNote] = useState<string>('');

  // Refined Loading / Verification State Machine ("Perhalus tampilan tambahkan loading")
  const [loadingStepIndex, setLoadingStepIndex] = useState<number>(0);
  const [loadingProgress, setLoadingProgress] = useState<number>(0);

  const exchangeRate = qrisConfig.exchangeRateIdrPerUsd || 17800;
  const numFiat = parseFloat(fiatAmount || '0');
  
  // Selected token from user's actual wallet balance
  const activeWalletToken = tokens.find(t => t.symbol.toUpperCase() === selectedCrypto.symbol.toUpperCase()) || {
    ...selectedCrypto,
    balance: '0.00',
    priceUsd: 1.0,
    decimals: 18
  };
  const availableBalanceNum = parseFloat(activeWalletToken.balance || '0');

  // Token Price calculation
  const tokenPriceUsd = livePrices[selectedCrypto.symbol]?.priceUsd || (selectedCrypto.symbol === 'ROCKY' ? 0.085 : 1.0);
  const usdValue = fiatCurrency === 'IDR' ? (exchangeRate > 0 ? numFiat / exchangeRate : 0) : numFiat;
  const calculatedCrypto = (tokenPriceUsd > 0 ? usdValue / tokenPriceUsd : 0).toFixed(tokenPriceUsd > 10 ? 6 : 4);

  // Sell amount in fiat
  const numSellCrypto = parseFloat(sellCryptoAmount || '0');
  const sellUsdValue = numSellCrypto * tokenPriceUsd;
  const sellFiatValue = fiatCurrency === 'IDR' ? sellUsdValue * exchangeRate : sellUsdValue;

  // Sync selected provider when method changes
  useEffect(() => {
    setSelectedProvider(selectedWithdrawMethod.providers[0]);
  }, [selectedWithdrawMethod]);

  // Handle Percentage Presets (25%, 50%, 75%, Max)
  const handlePercentageSelect = (percent: number) => {
    NativeBridge.hapticFeedback('light');
    if (availableBalanceNum <= 0) {
      setSellCryptoAmount('0');
      return;
    }
    const calculated = (availableBalanceNum * (percent / 100));
    if (percent === 100) {
      setSellCryptoAmount(availableBalanceNum.toString());
    } else {
      setSellCryptoAmount(calculated < 0.001 ? calculated.toFixed(6) : calculated.toFixed(2));
    }
  };

  // Switch fiat currency with intelligent default amount
  const handleToggleFiatCurrency = (currency: 'IDR' | 'USD') => {
    NativeBridge.hapticFeedback('light');
    setFiatCurrency(currency);
    if (currency === 'USD') {
      if (numFiat >= 1000) {
        setFiatAmount('50');
      }
    } else {
      if (numFiat < 1000) {
        setFiatAmount('50000');
      }
    }
  };

  // Custom Keypad input handler for Buy / Sell
  const handleKeypadPress = (val: string) => {
    NativeBridge.hapticFeedback('light');
    if (tradeType === 'buy') {
      if (val === 'backspace') {
        setFiatAmount(prev => (prev.length > 1 ? prev.slice(0, -1) : '0'));
      } else if (val === '.') {
        if (!fiatAmount.includes('.')) {
          setFiatAmount(prev => prev + '.');
        }
      } else {
        if (fiatAmount === '0') {
          setFiatAmount(val);
        } else {
          if (fiatAmount.length < 10) {
            setFiatAmount(prev => prev + val);
          }
        }
      }
    } else {
      // Sell Mode
      if (val === 'backspace') {
        setSellCryptoAmount(prev => (prev.length > 1 ? prev.slice(0, -1) : '0'));
      } else if (val === '.') {
        if (!sellCryptoAmount.includes('.')) {
          setSellCryptoAmount(prev => prev + '.');
        }
      } else {
        if (sellCryptoAmount === '0') {
          setSellCryptoAmount(val);
        } else {
          if (sellCryptoAmount.length < 12) {
            setSellCryptoAmount(prev => prev + val);
          }
        }
      }
    }
  };

  const handleNext = () => {
    NativeBridge.hapticFeedback('medium');
    if (tradeType === 'buy') {
      if (settings.systemFeatures?.depositEnabled === false) {
        NativeBridge.hapticFeedback('warning');
        alert('Fitur Deposit / Beli Kripto sedang dinonaktifkan sementara oleh developer.');
        return;
      }
      const minDepUsd = settings.systemFeatures?.minDepositUsd ?? 1;
      const amountInUsd = fiatCurrency === 'USD' ? numFiat : numFiat / 15850;
      if (amountInUsd < minDepUsd) {
        NativeBridge.hapticFeedback('warning');
        alert(`Minimal deposit adalah $${minDepUsd} (sekitar IDR ${(minDepUsd * 15850).toLocaleString('id-ID')}).`);
        return;
      }
      if (numFiat <= 0) return;
      setStep('payment_qris');
    } else {
      if (settings.systemFeatures?.withdrawEnabled === false) {
        NativeBridge.hapticFeedback('warning');
        alert('Fitur Penarikan Saldo (Withdraw) sedang dinonaktifkan sementara oleh developer.');
        return;
      }
      const minWdUsd = settings.systemFeatures?.minWithdrawUsd ?? 2;
      const amountInUsd = fiatCurrency === 'USD' ? sellFiatValue : sellFiatValue / 15850;
      if (amountInUsd < minWdUsd) {
        NativeBridge.hapticFeedback('warning');
        alert(`Minimal penarikan adalah $${minWdUsd} (sekitar IDR ${(minWdUsd * 15850).toLocaleString('id-ID')}).`);
        return;
      }
      if (numSellCrypto <= 0) return;
      if (numSellCrypto > availableBalanceNum) {
        NativeBridge.hapticFeedback('error');
        alert(`Saldo tidak mencukupi. Saldo Anda: ${availableBalanceNum} ${selectedCrypto.symbol}`);
        return;
      }
      setStep('destination_form');
    }
  };

  // Confirm and execute withdrawal with multi-stage refined loading animation
  const handleConfirmWithdrawal = async () => {
    if (!accountNumber.trim() || !accountHolderName.trim()) {
      NativeBridge.hapticFeedback('error');
      alert('Silakan lengkapi nomor rekening / nomor e-wallet dan nama pemilik.');
      return;
    }

    NativeBridge.hapticFeedback('medium');
    setIsProcessing(true);
    setStep('processing_animation');
    setLoadingStepIndex(0);
    setLoadingProgress(15);

    // Step 1: Validating Wallet Balance & Offchain Balances (0s - 1.2s)
    setTimeout(() => {
      setLoadingStepIndex(1);
      setLoadingProgress(55);
    }, 1200);

    // Step 2: Gateway Lock & Payout Settlement (1.2s - 2.4s)
    setTimeout(() => {
      setLoadingStepIndex(2);
      setLoadingProgress(85);
    }, 2400);

    // Step 3: Final execution and receipt (2.4s - 3.4s)
    setTimeout(async () => {
      setLoadingProgress(100);
      try {
        const order = await executeWithdrawal({
          tokenSymbol: selectedCrypto.symbol,
          tokenAmount: sellCryptoAmount,
          networkId: selectedNetwork,
          destination: {
            method: selectedWithdrawMethod.id,
            providerName: selectedProvider,
            accountNumber: accountNumber.trim(),
            accountHolderName: accountHolderName.trim(),
            notes: destinationNote.trim()
          },
          fiatAmount: sellFiatValue,
          fiatCurrency
        });

        setOrderResult(order);
        setStep('success');
      } catch (err: any) {
        console.error(err);
        alert(err.message || 'Gagal memproses penarikan dana');
        setStep('destination_form');
      } finally {
        setIsProcessing(false);
      }
    }, 3400);
  };

  const handleConfirmPayment = async () => {
    NativeBridge.hapticFeedback('success');
    setIsProcessing(true);

    try {
      const orderId = `BR-${Math.floor(100000 + Math.random() * 900000)}`;
      const order = await createBuyOrder({
        orderId,
        userAddress: activeAccount?.address || '0xd6192B73428905206981248900800bB435',
        fiatAmount: numFiat,
        fiatCurrency,
        targetCrypto: selectedCrypto.symbol,
        targetNetworkId: selectedNetwork,
        cryptoAmount: calculatedCrypto,
        rateUsed: exchangeRate,
        paymentMethod: 'qris',
        proofNote: proofNote.trim() || `QRIS Deposit Ref: ${qrisConfig.bankName}`
      });

      setOrderResult(order);
      setStep('success');
      confetti({ particleCount: 100, spread: 80, origin: { y: 0.5 } });
    } catch (e) {
      console.error(e);
    } finally {
      setIsProcessing(false);
    }
  };

  // Generate authentic EMVCo QRIS Payload with valid CRC-16 Checksum
  const basePayload = qrisConfig.qrisRawPayload || (qrisConfig as any).qrisPayload || '00020101021126570011ID.DANA.WWW011893600915380380092002098038009200303UMI51440014ID.CO.QRIS.WWW0215ID10243638173610303UMI5204481453033605802ID5910Alina Cell6014Kab. Kepahiang61053937363049AA4';
  const effectiveAmount = fiatCurrency === 'IDR' ? numFiat : Math.round(numFiat * exchangeRate);
  const validDynamicQris = buildValidQrisPayload(basePayload, effectiveAmount, qrisConfig.merchantName);
  const nmid = extractNmidFromQris(validDynamicQris);
  const hasCustomQrImage = Boolean(qrisConfig.qrisImageUrl && (qrisConfig.qrisImageUrl.startsWith('http') || qrisConfig.qrisImageUrl.startsWith('data:image')));

  const handleCopyQRIS = () => {
    NativeBridge.copyToClipboard(validDynamicQris);
    NativeBridge.hapticFeedback('success');
    setCopiedPayload(true);
    setTimeout(() => setCopiedPayload(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0d1117] flex flex-col justify-between p-3 sm:p-6 overflow-y-auto select-none animate-fade-in text-white">
      <div className="max-w-md mx-auto w-full space-y-3 sm:space-y-4 pb-4 sm:pb-6">
        
        {/* Top Header */}
        <div className="flex items-center justify-between pt-0 sm:pt-1 border-b border-[#212835] pb-2.5 sm:pb-3 shrink-0">
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              if (showMethodDrawer) {
                setShowMethodDrawer(false);
              } else if (step === 'destination_form') {
                setStep('input');
              } else if (step === 'payment_qris') {
                setStep('input');
              } else if (step === 'history') {
                setStep('input');
              } else {
                onClose();
              }
            }}
            className="p-1.5 sm:p-2 -ml-2 text-slate-400 hover:text-white rounded-full transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          {/* Buy / Sell Tabs (Matching Screenshot 1) */}
          <div className="flex items-center gap-6">
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setTradeType('buy');
                setStep('input');
              }}
              className={`text-base font-bold transition-colors relative pb-1 ${
                tradeType === 'buy' ? 'text-white' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              Buy
              {tradeType === 'buy' && (
                <div className="absolute bottom-0 left-1/4 right-1/4 h-0.5 bg-[#00f0ff] rounded-full" />
              )}
            </button>

            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setTradeType('sell');
                setStep('input');
              }}
              className={`text-base font-bold transition-colors relative pb-1 ${
                tradeType === 'sell' ? 'text-white' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              Sell
              {tradeType === 'sell' && (
                <div className="absolute bottom-0 left-1/4 right-1/4 h-0.5 bg-[#00f0ff] rounded-full" />
              )}
            </button>

            {onOpenP2P && (
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('medium');
                  onOpenP2P();
                }}
                className="text-xs font-black text-cyan-400 hover:text-cyan-300 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 px-2.5 py-1 rounded-full flex items-center gap-1 transition-all active:scale-95"
                title="Buka P2P Marketplace (Transfer Bank & E-Wallet)"
              >
                <span>P2P IDR</span>
                <span className="text-[9px] bg-cyan-400 text-black px-1 rounded font-bold">0%</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-slate-400">
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setStep(step === 'history' ? 'input' : 'history');
              }}
              title="Order History"
              className="p-1.5 hover:text-white transition-colors text-slate-400 hover:bg-[#161c24] rounded-lg"
            >
              <Receipt className="w-4 h-4" />
            </button>
            <button onClick={onClose} className="p-1.5 hover:text-white transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ---------------------------------------------------- */}
        {/* TAB 1: BUY MODE                                      */}
        {/* ---------------------------------------------------- */}
        {tradeType === 'buy' && step === 'input' && (
          <div className="space-y-3 sm:space-y-3.5 pt-1 animate-fade-in">
            {/* Pay Field */}
            <div className="p-3 sm:p-4 bg-[#161c24] border border-[#212835] rounded-2xl sm:rounded-3xl space-y-1.5 sm:space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 font-medium">Bayar (Mata Uang Fiat)</span>
                <span className="text-[10px] text-slate-400 font-mono">
                  1 USD ≈ IDR {exchangeRate.toLocaleString('id-ID')}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <button
                  onClick={() => handleToggleFiatCurrency(fiatCurrency === 'IDR' ? 'USD' : 'IDR')}
                  className="flex items-center gap-2 px-3 py-1.5 bg-[#1f2836] hover:bg-[#283446] border border-[#2d3a4e] rounded-full text-xs font-bold text-white transition-colors"
                >
                  <span>{fiatCurrency === 'IDR' ? '🇮🇩' : '🇺🇸'}</span>
                  <span>{fiatCurrency}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono tracking-tight text-right">
                  {fiatCurrency === 'IDR' ? 'IDR ' : '$ '}
                  {fiatCurrency === 'IDR'
                    ? numFiat.toLocaleString('id-ID')
                    : numFiat.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                </div>
              </div>
            </div>

            {/* Receive Field */}
            <div className="p-3 sm:p-4 bg-[#161c24] border border-[#212835] rounded-2xl sm:rounded-3xl space-y-1.5 sm:space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 font-medium">Terima Koin (Langsung ke Wallet)</span>
                <span className="text-[10px] text-[#00f0ff] font-mono font-medium">
                  {SUPPORTED_NETWORKS[selectedNetwork]?.name || 'Base Mainnet'}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <button
                  onClick={() => setShowCryptoPicker(!showCryptoPicker)}
                  className="flex items-center gap-2 px-3 py-1.5 bg-[#1f2836] hover:bg-[#283446] border border-[#2d3a4e] rounded-full text-xs font-bold text-white transition-colors"
                >
                  <CryptoIcon symbol={selectedCrypto.symbol} size={20} />
                  <span>{selectedCrypto.symbol}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                <div className="text-right">
                  <div className="text-xl sm:text-2xl font-bold text-[#00f0ff] font-mono">
                    ≈ {calculatedCrypto} {selectedCrypto.symbol}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    Harga: ${tokenPriceUsd.toFixed(tokenPriceUsd > 1 ? 2 : 4)} USD
                  </div>
                </div>
              </div>

              {/* Crypto Picker Dropdown */}
              {showCryptoPicker && (
                <div className="pt-2 border-t border-[#212835] grid grid-cols-2 gap-2 max-h-48 overflow-y-auto no-scrollbar">
                  {AVAILABLE_BUY_CRYPTOS.map(c => (
                    <button
                      key={c.symbol}
                      onClick={() => {
                        setSelectedCrypto(c);
                        setSelectedNetwork(c.networkId);
                        setShowCryptoPicker(false);
                      }}
                      className={`flex items-center gap-2 p-2 rounded-xl text-left border transition-all ${
                        selectedCrypto.symbol === c.symbol
                          ? 'bg-[#00f0ff]/10 border-[#00f0ff] text-white'
                          : 'bg-[#12171f] border-[#212835] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <CryptoIcon symbol={c.symbol} size={20} />
                      <div className="truncate">
                        <div className="text-xs font-bold leading-none">{c.symbol}</div>
                        <div className="text-[9px] text-slate-400 truncate">{c.name}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Payment Method Badge */}
            <div className="p-3 sm:p-3.5 bg-[#161c24] border border-[#212835] rounded-2xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white text-black font-black text-xs flex items-center justify-center border shadow-sm shrink-0">
                  QRIS
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] text-slate-400">Metode Deposit</div>
                  <div className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5 truncate">
                    <span className="truncate">{qrisConfig.merchantName || 'ALINA CEL'}</span>
                    <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded font-bold shrink-0">
                      INSTAN
                    </span>
                  </div>
                </div>
              </div>
              <div className="text-right text-[11px] text-slate-400 font-mono shrink-0 pl-2">
                {qrisConfig.bankName ? `${qrisConfig.bankName.slice(0, 16)}...` : 'QRIS All Payment...'}
              </div>
            </div>

            {/* 3x4 Numeric Keypad */}
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2 pt-0.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'backspace'].map(key => (
                <button
                  key={key}
                  onClick={() => handleKeypadPress(key)}
                  className="py-2.5 sm:py-3.5 rounded-xl sm:rounded-2xl bg-[#161c24] hover:bg-[#1f2836] active:scale-95 text-base sm:text-lg font-bold text-white flex items-center justify-center transition-all shadow-sm"
                >
                  {key === 'backspace' ? (
                    <Delete className="w-5 h-5 text-slate-300" />
                  ) : (
                    key
                  )}
                </button>
              ))}
            </div>

            {/* Quick preset buttons */}
            <div className="flex items-center gap-2 pt-0.5">
              {(fiatCurrency === 'IDR' ? ['20000', '50000', '100000', '500000'] : ['10', '25', '50', '100']).map(preset => (
                <button
                  key={preset}
                  onClick={() => {
                    NativeBridge.hapticFeedback('light');
                    setFiatAmount(preset);
                  }}
                  className="flex-1 py-1.5 bg-[#161c24] hover:bg-[#1f2836] border border-[#212835] rounded-xl text-[11px] font-mono font-bold text-slate-300 transition-colors"
                >
                  {fiatCurrency === 'IDR' ? `IDR ${parseInt(preset) / 1000}k` : `$${preset}`}
                </button>
              ))}
            </div>

            {/* Next Button */}
            <button
              onClick={handleNext}
              className="w-full py-3.5 sm:py-4 bg-[#00f0ff] hover:bg-[#00d8e6] active:scale-[0.98] text-black font-extrabold text-sm sm:text-base rounded-2xl sm:rounded-full shadow-lg shadow-[#00f0ff]/20 transition-all text-center"
            >
              Lanjut ke Pembayaran QRIS
            </button>
          </div>
        )}

        {/* ---------------------------------------------------- */}
        {/* TAB 2: SELL / WITHDRAW MODE (Screenshots 1 & 2)       */}
        {/* ---------------------------------------------------- */}
        {tradeType === 'sell' && step === 'input' && (
          <div className="space-y-3 sm:space-y-3.5 pt-1 animate-fade-in">
            
            {/* Center Pill: [USDT Icon] USDT: 1,250.00 v */}
            <div className="flex justify-center pt-0.5">
              <button
                onClick={() => setShowCryptoPicker(!showCryptoPicker)}
                className="flex items-center gap-2 px-3.5 py-1.5 bg-[#161c24] hover:bg-[#1f2836] border border-[#212835] rounded-full text-xs font-bold text-white transition-all shadow-sm group"
              >
                <CryptoIcon symbol={selectedCrypto.symbol} size={18} chainBadge="BASE" />
                <span className="text-slate-300 font-extrabold">{selectedCrypto.symbol}:</span>
                <span className="font-mono text-[#00f0ff]">
                  {availableBalanceNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-white" />
              </button>
            </div>

            {/* Crypto Picker Dropdown if opened */}
            {showCryptoPicker && (
              <div className="p-3 bg-[#161c24] border border-[#212835] rounded-2xl space-y-2 max-h-52 overflow-y-auto no-scrollbar shadow-xl">
                <div className="text-[11px] font-bold text-slate-400 pb-1 border-b border-[#212835]">
                  Pilih Saldo Koin untuk Ditarik (On-Chain / Off-Chain):
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {AVAILABLE_BUY_CRYPTOS.map(c => {
                    const tok = tokens.find(t => t.symbol.toUpperCase() === c.symbol.toUpperCase());
                    const bal = tok ? parseFloat(tok.balance || '0') : 0;
                    return (
                      <button
                        key={c.symbol}
                        onClick={() => {
                          setSelectedCrypto(c);
                          setSelectedNetwork(c.networkId);
                          setShowCryptoPicker(false);
                        }}
                        className={`flex items-center justify-between p-2 rounded-xl text-left border transition-all ${
                          selectedCrypto.symbol === c.symbol
                            ? 'bg-[#00f0ff]/15 border-[#00f0ff] text-white'
                            : 'bg-[#12171f] border-[#212835] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <CryptoIcon symbol={c.symbol} size={20} />
                          <div className="truncate">
                            <div className="text-xs font-bold leading-none">{c.symbol}</div>
                            <div className="text-[9px] text-slate-400 truncate">{c.name}</div>
                          </div>
                        </div>
                        <div className="text-right pl-1">
                          <div className="text-xs font-bold font-mono text-[#00f0ff]">{bal.toFixed(2)}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Big Interactive Amount & Currency Display (Screenshot 1) */}
            <div className="text-center py-2 sm:py-3 space-y-1 sm:space-y-1.5">
              <div className="flex items-center justify-center gap-1">
                <span className="text-3xl sm:text-5xl font-black text-white font-mono tracking-tight">
                  {sellCryptoAmount || '0'}
                </span>
                <span className="w-1 h-7 sm:h-9 bg-[#00f0ff] rounded-full animate-pulse mx-0.5" />
                <span className="text-xl sm:text-3xl font-extrabold text-slate-400 font-mono">
                  {selectedCrypto.symbol}
                </span>
              </div>

              {/* Fiat Subtext & Dropdown (≈ IDR 0) */}
              <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400 font-mono">
                <span>≈</span>
                <span className="text-slate-200 font-bold">
                  {fiatCurrency === 'IDR'
                    ? `IDR ${sellFiatValue.toLocaleString('id-ID', { maximumFractionDigits: 0 })}`
                    : `$${sellFiatValue.toFixed(2)}`}
                </span>
                <button
                  onClick={() => handleToggleFiatCurrency(fiatCurrency === 'IDR' ? 'USD' : 'IDR')}
                  className="flex items-center gap-0.5 px-2 py-0.5 bg-[#161c24] hover:bg-[#1f2836] border border-[#212835] rounded-md text-[11px] font-bold text-slate-300 ml-1 transition-colors"
                >
                  <span>{fiatCurrency}</span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>
              </div>
            </div>

            {/* Withdrawal Provider Card (Screenshot 1) */}
            <div
              onClick={() => {
                NativeBridge.hapticFeedback('medium');
                setShowMethodDrawer(true);
              }}
              className="p-3 sm:p-3.5 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-2xl flex items-center justify-between cursor-pointer transition-all active:scale-[0.99] group shadow-md"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#1e2735] text-[#00f0ff] flex items-center justify-center shrink-0 border border-[#2d3a4e]">
                  {selectedWithdrawMethod.id === 'bank_transfer' && <Landmark className="w-5 h-5" />}
                  {selectedWithdrawMethod.id === 'ewallet' && <Smartphone className="w-5 h-5" />}
                  {selectedWithdrawMethod.id === 'card' && <CreditCard className="w-5 h-5" />}
                  {selectedWithdrawMethod.id === 'paypal' && <Wallet className="w-5 h-5" />}
                  {selectedWithdrawMethod.id === 'venmo' && <Sparkles className="w-5 h-5" />}
                  {selectedWithdrawMethod.id === 'moonpay' && <Layers className="w-5 h-5" />}
                </div>

                <div>
                  <div className="text-[10px] text-slate-400 font-medium">Provider: --</div>
                  <div className="text-xs sm:text-sm font-extrabold text-white group-hover:text-[#00f0ff] transition-colors flex items-center gap-1.5">
                    <span>{selectedWithdrawMethod.title}</span>
                    {selectedWithdrawMethod.badge && (
                      <span className="text-[9px] bg-[#00f0ff]/15 text-[#00f0ff] px-1.5 py-0.2 rounded font-bold">
                        {selectedWithdrawMethod.badge}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <ChevronRight className="w-5 h-5 text-slate-500 group-hover:text-white transition-colors" />
            </div>

            {/* Percentage Presets: 25% | 50% | 75% | Max */}
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2 pt-0.5">
              {[25, 50, 75, 100].map(percent => (
                <button
                  key={percent}
                  onClick={() => handlePercentageSelect(percent)}
                  className="py-1.5 sm:py-2 bg-[#161c24] hover:bg-[#1f2836] border border-[#212835] rounded-xl text-xs font-mono font-bold text-slate-300 hover:text-white hover:border-[#00f0ff]/40 transition-all active:scale-95 shadow-sm"
                >
                  {percent === 100 ? 'Max' : `${percent}%`}
                </button>
              ))}
            </div>

            {/* 3x4 Custom Keypad (Screenshot 1) */}
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2 pt-0.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'backspace'].map(key => (
                <button
                  key={key}
                  onClick={() => handleKeypadPress(key)}
                  className="py-2.5 sm:py-3.5 rounded-xl sm:rounded-2xl bg-[#161c24] hover:bg-[#1f2836] active:scale-95 text-base sm:text-lg font-bold text-white flex items-center justify-center transition-all shadow-sm"
                >
                  {key === 'backspace' ? (
                    <Delete className="w-5 h-5 text-slate-300" />
                  ) : (
                    key
                  )}
                </button>
              ))}
            </div>

            {/* Next CTA Button (Screenshot 1) */}
            <button
              disabled={numSellCrypto <= 0 || numSellCrypto > availableBalanceNum}
              onClick={handleNext}
              className="w-full py-3.5 sm:py-4 bg-[#00f0ff] hover:bg-[#00d8e6] active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed text-black font-extrabold text-sm sm:text-base rounded-2xl sm:rounded-full shadow-lg shadow-[#00f0ff]/20 transition-all text-center"
            >
              {numSellCrypto > availableBalanceNum
                ? 'Saldo Koin Tidak Cukup'
                : numSellCrypto <= 0
                ? 'Masukkan Jumlah Penarikan'
                : 'Lanjut ke Detail Penarikan'}
            </button>
          </div>
        )}

        {/* ---------------------------------------------------- */}
        {/* SHEET: CHANGE WITHDRAWAL METHOD (Screenshot 2)       */}
        {/* ---------------------------------------------------- */}
        {showMethodDrawer && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end justify-center select-none animate-fade-in">
            <div className="w-full max-w-md bg-[#161c24] border-t border-[#212835] rounded-t-[32px] p-5 pb-8 space-y-4 shadow-2xl animate-slide-up max-h-[85vh] overflow-y-auto">
              
              {/* Drag Handle */}
              <div className="w-12 h-1 bg-slate-600 rounded-full mx-auto" />

              {/* Header */}
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowMethodDrawer(false)}
                    className="p-1 -ml-1 text-slate-400 hover:text-white"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <h2 className="text-base font-extrabold text-white tracking-tight">
                    Change withdrawal method
                  </h2>
                </div>
                <button
                  onClick={() => setShowMethodDrawer(false)}
                  className="w-8 h-8 rounded-full bg-[#1c2430] hover:bg-[#252e3e] text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Methods List matching Screenshot 2 */}
              <div className="space-y-2.5 pt-1">
                {WITHDRAWAL_METHODS.map(method => {
                  const isSelected = selectedWithdrawMethod.id === method.id;
                  return (
                    <div
                      key={method.id}
                      onClick={() => {
                        NativeBridge.hapticFeedback('medium');
                        setSelectedWithdrawMethod(method);
                        setShowMethodDrawer(false);
                      }}
                      className={`p-4 rounded-2xl flex items-center justify-between cursor-pointer transition-all active:scale-[0.99] border ${
                        isSelected
                          ? 'bg-[#1b2533] border-[#00f0ff] shadow-md shadow-[#00f0ff]/10'
                          : 'bg-[#1c2430] hover:bg-[#222c3b] border-[#2b3749]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <div
                          className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 border ${
                            isSelected
                              ? 'bg-[#00f0ff]/20 text-[#00f0ff] border-[#00f0ff]/40'
                              : 'bg-[#141b24] text-slate-300 border-[#252f3e]'
                          }`}
                        >
                          {method.id === 'bank_transfer' && <Landmark className="w-5 h-5" />}
                          {method.id === 'ewallet' && <Smartphone className="w-5 h-5" />}
                          {method.id === 'card' && <CreditCard className="w-5 h-5" />}
                          {method.id === 'paypal' && <Wallet className="w-5 h-5" />}
                          {method.id === 'venmo' && <Sparkles className="w-5 h-5" />}
                          {method.id === 'moonpay' && <Layers className="w-5 h-5" />}
                        </div>

                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-extrabold text-white">
                              {method.title}
                            </span>
                            {method.badge && (
                              <span className="px-1.5 py-0.2 rounded-full bg-[#00f0ff]/15 border border-[#00f0ff]/30 text-[#00f0ff] text-[9px] font-bold">
                                {method.badge}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 line-clamp-1">
                            {method.subtitle}
                          </div>
                        </div>
                      </div>

                      {isSelected ? (
                        <div className="w-5 h-5 rounded-full bg-[#00f0ff] text-black flex items-center justify-center font-bold text-xs">
                          ✓
                        </div>
                      ) : (
                        <ChevronRight className="w-5 h-5 text-slate-500" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ---------------------------------------------------- */}
        {/* STEP 2: DESTINATION DETAILS FORM (BANK/E-WALLET/CARD) */}
        {/* ---------------------------------------------------- */}
        {tradeType === 'sell' && step === 'destination_form' && (
          <div className="space-y-4 pt-1 animate-fade-in">
            <div className="p-4 bg-[#161c24] border border-[#212835] rounded-3xl space-y-4 shadow-xl">
              
              <div className="border-b border-[#212835] pb-3">
                <div className="text-xs text-[#00f0ff] font-bold">Detail Akun Penerima Dana</div>
                <div className="text-base font-extrabold text-white">
                  {selectedWithdrawMethod.title}
                </div>
              </div>

              {/* Provider Selection */}
              <div className="space-y-1.5">
                <label className="text-xs text-slate-400 font-medium">
                  {selectedWithdrawMethod.id === 'bank_transfer'
                    ? 'Pilih Nama Bank:'
                    : selectedWithdrawMethod.id === 'ewallet'
                    ? 'Pilih Jenis E-Wallet:'
                    : 'Penyedia Layanan:'}
                </label>
                <select
                  value={selectedProvider}
                  onChange={e => setSelectedProvider(e.target.value)}
                  className="w-full px-3.5 py-3 bg-[#12171f] border border-[#212835] rounded-2xl text-sm font-bold text-white focus:outline-none focus:border-[#00f0ff]"
                >
                  {selectedWithdrawMethod.providers.map(p => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              {/* Account Number / Phone / Card */}
              <div className="space-y-1.5">
                <label className="text-xs text-slate-400 font-medium">
                  {selectedWithdrawMethod.id === 'bank_transfer'
                    ? 'Nomor Rekening Bank:'
                    : selectedWithdrawMethod.id === 'ewallet'
                    ? 'Nomor HP Terdaftar E-Wallet:'
                    : selectedWithdrawMethod.id === 'card'
                    ? 'Nomor Kartu Debit/Kredit:'
                    : 'Email / Akun ID Penerima:'}
                </label>
                <input
                  type="text"
                  placeholder={
                    selectedWithdrawMethod.id === 'bank_transfer'
                      ? 'Contoh: 1234567890'
                      : selectedWithdrawMethod.id === 'ewallet'
                      ? 'Contoh: 081234567890'
                      : 'user@email.com'
                  }
                  value={accountNumber}
                  onChange={e => setAccountNumber(e.target.value)}
                  className="w-full px-3.5 py-3 bg-[#12171f] border border-[#212835] rounded-2xl text-sm font-mono font-bold text-white placeholder-slate-500 focus:outline-none focus:border-[#00f0ff]"
                />
              </div>

              {/* Account Holder Name */}
              <div className="space-y-1.5">
                <label className="text-xs text-slate-400 font-medium">
                  Nama Pemilik Rekening / Akun:
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Budi Santoso"
                  value={accountHolderName}
                  onChange={e => setAccountHolderName(e.target.value)}
                  className="w-full px-3.5 py-3 bg-[#12171f] border border-[#212835] rounded-2xl text-sm font-bold text-white placeholder-slate-500 focus:outline-none focus:border-[#00f0ff]"
                />
              </div>

              {/* Summary Payout Card */}
              <div className="p-3.5 bg-[#0d1117] rounded-2xl border border-[#212835] space-y-2 font-mono text-xs">
                <div className="flex items-center justify-between text-slate-400">
                  <span>Nominal Penarikan:</span>
                  <span className="text-white font-bold">
                    {sellCryptoAmount} {selectedCrypto.symbol}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>Kurs Penarikan (IDR):</span>
                  <span className="text-white font-bold">1 USD = IDR {exchangeRate.toLocaleString('id-ID')}</span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>Biaya Penarikan:</span>
                  <span className="text-emerald-400 font-bold">Bebas Biaya (IDR 0)</span>
                </div>
                <div className="border-t border-[#212835] pt-2 flex items-center justify-between text-sm">
                  <span className="text-slate-300 font-bold">Total Dana Diterima:</span>
                  <span className="text-[#00f0ff] font-extrabold text-base">
                    {fiatCurrency === 'IDR'
                      ? `IDR ${sellFiatValue.toLocaleString('id-ID', { maximumFractionDigits: 0 })}`
                      : `$${sellFiatValue.toFixed(2)} USD`}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-400 bg-[#12171f] p-2.5 rounded-xl border border-[#1f2836]">
                <Clock className="w-4 h-4 text-[#00f0ff] shrink-0" />
                <span>Estimasi dana masuk: <strong>1 - 5 Menit</strong> secara instan ke rekening Anda.</span>
              </div>
            </div>

            {/* Confirm Withdrawal Button */}
            <button
              onClick={handleConfirmWithdrawal}
              className="w-full py-4 bg-[#00f0ff] hover:bg-[#00d8e6] active:scale-[0.98] text-black font-extrabold text-base rounded-full shadow-lg shadow-[#00f0ff]/20 transition-all text-center flex items-center justify-center gap-2"
            >
              <Sparkles className="w-5 h-5" />
              <span>Konfirmasi & Tarik Dana Sekarang</span>
            </button>
          </div>
        )}

        {/* ---------------------------------------------------- */}
        {/* REFINED LOADING / VERIFICATION ANIMATION SCREEN      */}
        {/* ---------------------------------------------------- */}
        {step === 'processing_animation' && (
          <div className="p-6 bg-[#161c24] border border-[#212835] rounded-3xl text-center space-y-6 shadow-2xl animate-scale-in my-auto">
            
            {/* Glowing Tech Spinner */}
            <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-4 border-[#00f0ff]/20 animate-ping" />
              <div className="absolute inset-0 rounded-full border-4 border-t-[#00f0ff] border-r-transparent border-b-[#00ffa3] border-l-transparent animate-spin" />
              <div className="w-16 h-16 rounded-full bg-[#12171f] flex items-center justify-center border border-[#00f0ff]/40 shadow-inner">
                <ArrowUpRight className="w-7 h-7 text-[#00f0ff] animate-bounce" />
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xl font-black text-white tracking-tight">
                Memproses Penarikan Dana...
              </h3>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                Sistem sedang mengintegrasikan saldo onchain/offchain dengan gateway pembayaran.
              </p>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-[#12171f] h-2.5 rounded-full overflow-hidden border border-[#212835]">
              <div
                className="h-full bg-gradient-to-r from-[#00f0ff] to-[#00ffa3] transition-all duration-700 rounded-full"
                style={{ width: `${loadingProgress}%` }}
              />
            </div>

            {/* Status Steps */}
            <div className="space-y-2.5 text-left text-xs bg-[#12171f] p-4 rounded-2xl border border-[#212835]">
              <div className={`flex items-center gap-2.5 transition-colors ${loadingStepIndex >= 0 ? 'text-[#00f0ff] font-bold' : 'text-slate-500'}`}>
                {loadingStepIndex > 0 ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Loader2 className="w-4 h-4 animate-spin text-[#00f0ff]" />
                )}
                <span>1. Verifikasi saldo dompet & akun penerima</span>
              </div>

              <div className={`flex items-center gap-2.5 transition-colors ${loadingStepIndex >= 1 ? 'text-[#00f0ff] font-bold' : 'text-slate-500'}`}>
                {loadingStepIndex > 1 ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : loadingStepIndex === 1 ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#00f0ff]" />
                ) : (
                  <div className="w-4 h-4 rounded-full border border-slate-600 flex items-center justify-center text-[9px]">2</div>
                )}
                <span>2. Mengunci kurs & sinkronisasi gateway payout IDR</span>
              </div>

              <div className={`flex items-center gap-2.5 transition-colors ${loadingStepIndex >= 2 ? 'text-[#00f0ff] font-bold' : 'text-slate-500'}`}>
                {loadingStepIndex === 2 ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#00f0ff]" />
                ) : (
                  <div className="w-4 h-4 rounded-full border border-slate-600 flex items-center justify-center text-[9px]">3</div>
                )}
                <span>3. Mengirim dana transfer ke {selectedProvider}</span>
              </div>
            </div>
          </div>
        )}

        {/* ---------------------------------------------------- */}
        {/* QRIS PAYMENT SCREEN (BUY MODE STEP 2)                */}
        {/* ---------------------------------------------------- */}
        {tradeType === 'buy' && step === 'payment_qris' && (
          <div className="space-y-4 pt-1 text-center animate-fade-in">
            <div className="p-5 bg-[#161c24] border border-[#212835] rounded-3xl space-y-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-[#212835] pb-3 text-left">
                <div>
                  <div className="text-[11px] text-slate-400 font-medium">Merchant Resmi</div>
                  <div className="text-base font-extrabold text-white">
                    {qrisConfig.merchantName}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {qrisConfig.bankName} • {qrisConfig.accountNumber}
                  </div>
                </div>

                <div className="w-11 h-11 rounded-xl bg-white text-black font-black text-xs flex items-center justify-center border shadow">
                  QRIS
                </div>
              </div>

              {/* Dynamic QRIS Image / Vector SVG Display */}
              <div className="relative p-3.5 bg-white rounded-2xl mx-auto inline-flex flex-col items-center justify-center shadow-2xl border-4 border-[#00f0ff]/30">
                {hasCustomQrImage ? (
                  <img
                    src={qrisConfig.qrisImageUrl}
                    alt="Official Merchant QRIS"
                    className="w-48 h-48 sm:w-52 sm:h-52 object-contain rounded-lg"
                  />
                ) : (
                  <QRCodeSVG
                    value={validDynamicQris}
                    size={210}
                    level="M"
                    includeMargin={true}
                    fgColor="#000000"
                    bgColor="#ffffff"
                    className="rounded-lg shadow-sm"
                  />
                )}
                <div className="mt-1.5 text-[10px] font-mono text-slate-800 font-bold tracking-tight">
                  NMID: {nmid} • QRIS GPN (ASPI Standard)
                </div>
              </div>

              {/* Amount to Pay */}
              <div className="p-3 bg-[#0d1117] rounded-2xl border border-[#212835] space-y-1">
                <div className="text-xs text-slate-400">Nominal Tagihan:</div>
                <div className="text-2xl font-black text-white font-mono tracking-tight">
                  {fiatCurrency === 'IDR' ? (
                    `IDR ${numFiat.toLocaleString('id-ID')}`
                  ) : (
                    <>
                      ${numFiat.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
                      <span className="block text-xs font-normal text-slate-400 font-sans mt-0.5">
                        (Ekuivalen QRIS: IDR {(numFiat * exchangeRate).toLocaleString('id-ID')})
                      </span>
                    </>
                  )}
                </div>
                <div className="text-xs text-[#00f0ff] font-semibold pt-0.5">
                  Menerima: +{calculatedCrypto} {selectedCrypto.symbol} ({SUPPORTED_NETWORKS[selectedNetwork]?.name})
                </div>
              </div>

              {/* Instructions */}
              <div className="text-xs text-slate-300 text-left bg-[#12171f] p-3 rounded-xl border border-[#1f2836] space-y-1">
                <div className="font-bold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#00f0ff]" />
                  <span>Petunjuk Pembayaran:</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {qrisConfig.instructions}
                </p>
              </div>

              {/* Optional Reference input */}
              <div className="text-left space-y-1">
                <label className="text-[11px] text-slate-400 font-medium">Catatan / Bukti Transfer (Opsional):</label>
                <input
                  type="text"
                  placeholder="Misal: BCA Transfer atas nama Budi"
                  value={proofNote}
                  onChange={e => setProofNote(e.target.value)}
                  className="w-full px-3 py-2 bg-[#12171f] border border-[#212835] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#00f0ff]"
                />
              </div>

              {/* Copy QRIS Payload string */}
              <button
                onClick={handleCopyQRIS}
                className="w-full py-2 bg-[#1f2836] hover:bg-[#283446] border border-[#2d3a4e] rounded-xl text-xs font-bold text-slate-200 flex items-center justify-center gap-2 transition-colors"
              >
                {copiedPayload ? <Check className="w-3.5 h-3.5 text-[#00f0ff]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPayload ? 'String QRIS Berhasil Disalin!' : 'Salin Kode QRIS'}</span>
              </button>
            </div>

            {/* Confirm Payment Button */}
            <button
              disabled={isProcessing}
              onClick={handleConfirmPayment}
              className="w-full py-4 bg-[#00f0ff] hover:bg-[#00d8e6] active:scale-[0.98] disabled:opacity-50 text-black font-extrabold text-base rounded-full shadow-lg shadow-[#00f0ff]/20 transition-all text-center flex items-center justify-center gap-2"
            >
              <Sparkles className="w-5 h-5" />
              <span>{isProcessing ? 'Memproses Order...' : 'Saya Sudah Transfer / Scan QRIS'}</span>
            </button>
          </div>
        )}

        {/* ---------------------------------------------------- */}
        {/* SUCCESS / RECEIPT SCREEN (BOTH BUY & SELL)           */}
        {/* ---------------------------------------------------- */}
        {step === 'success' && orderResult && (
          <div className="p-6 bg-[#161c24] border border-[#212835] rounded-3xl text-center space-y-4 shadow-xl animate-scale-in">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto text-3xl shadow-lg shadow-emerald-500/20">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h3 className="text-xl font-bold text-white">
                {tradeType === 'sell' ? 'Penarikan Berhasil Dikirim!' : 'Deposit Berhasil Dikreditkan!'}
              </h3>
              <p className="text-xs text-slate-300">
                {tradeType === 'sell' ? (
                  <>
                    Order penarikan <span className="font-mono text-white font-bold">{orderResult.orderId}</span> telah berhasil diproses ke rekening tujuan.
                  </>
                ) : (
                  <>
                    Order deposit <span className="font-mono text-white font-bold">{orderResult.orderId}</span> telah dikreditkan ke dompet.
                  </>
                )}
              </p>
            </div>

            <div className="p-4 bg-[#0e1218] rounded-2xl border border-[#212835] text-xs font-mono text-slate-300 space-y-2 text-left">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">ID Order:</span>
                <span className="font-bold text-[#00f0ff]">{orderResult.orderId}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Nominal:</span>
                <span className="font-bold text-white">
                  {tradeType === 'sell'
                    ? `-${orderResult.tokenAmount} ${orderResult.tokenSymbol}`
                    : `+${orderResult.cryptoAmount} ${orderResult.targetCrypto}`}
                </span>
              </div>
              {tradeType === 'sell' && orderResult.destination && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Tujuan:</span>
                  <span className="font-bold text-slate-200">
                    {orderResult.destination.providerName} ({orderResult.destination.accountNumber})
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Status:</span>
                <span className="font-bold text-emerald-400">SELESAI / SUKSES</span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-full py-4 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-base rounded-full transition-all text-center shadow-lg"
            >
              Selesai & Kembali ke Wallet
            </button>
          </div>
        )}

        {/* ---------------------------------------------------- */}
        {/* TAB 3: TRANSACTION HISTORY SCREEN                    */}
        {/* ---------------------------------------------------- */}
        {step === 'history' && (
          <div className="space-y-4 pt-1 animate-fade-in">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Riwayat Transaksi Penarikan & Deposit</h3>
              <button
                onClick={() => setStep('input')}
                className="text-xs text-[#00f0ff] hover:underline"
              >
                Kembali
              </button>
            </div>

            {withdrawalOrders.length === 0 ? (
              <div className="p-8 text-center bg-[#161c24] border border-[#212835] rounded-3xl space-y-2">
                <Receipt className="w-8 h-8 text-slate-600 mx-auto" />
                <div className="text-sm font-bold text-slate-300">Belum Ada Penarikan</div>
                <div className="text-xs text-slate-500">
                  Transaksi penarikan bank & e-wallet akan tercatat di sini.
                </div>
              </div>
            ) : (
              <div className="space-y-2 max-h-[60vh] overflow-y-auto no-scrollbar">
                {withdrawalOrders.map((wo, i) => (
                  <div
                    key={wo.id || i}
                    className="p-3.5 bg-[#161c24] border border-[#212835] rounded-2xl flex items-center justify-between text-xs font-mono"
                  >
                    <div className="space-y-0.5 text-left">
                      <div className="font-bold text-white flex items-center gap-1.5">
                        <span className="text-[#ff3b69]">Tarik Dana</span>
                        <span className="text-slate-400">#{wo.orderId}</span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {wo.destination.providerName} • {wo.destination.accountNumber}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-extrabold text-[#ff3b69]">
                        -{wo.tokenAmount} {wo.tokenSymbol}
                      </div>
                      <div className="text-[10px] text-emerald-400 font-bold">
                        IDR {wo.fiatAmount.toLocaleString('id-ID')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
};
