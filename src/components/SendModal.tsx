import React, { useState, useEffect, useMemo } from 'react';
import { useWallet } from '../context/WalletContext';
import { Token } from '../types';
import { CryptoIcon } from './CryptoIcon';
import { TokenSelectModal } from './TokenSelectModal';
import { NativeBridge } from '../services/nativeBridge';
import {
  SUPPORTED_NETWORKS,
  getAllNetworks,
  normalizeNetworkId,
  getOnChainBalanceSafe,
  getOnChainFeeDataSafe
} from '../services/networks';
import { formatAddress, deriveSolanaAddress, deriveTronAddress } from '../services/crypto';
import {
  isValidSolanaAddress,
  fetchRealOnChainSolanaBalance,
  fetchSolanaSplTokenBalance
} from '../services/solana';
import {
  isValidTronAddress,
  fetchRealOnChainTronBalance,
  fetchRealOnChainTrc20Balance
} from '../services/tron';
import { ethers } from 'ethers';
import confetti from 'canvas-confetti';
import { AiGuardianRiskAnalysis } from '../types';
import { analyzeIntentWithGuardian, evaluateLocalFirewallPolicy } from '../services/aiGuardianService';
import {
  ArrowLeft,
  Scan,
  ClipboardPaste,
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
  Fuel,
  BookUser,
  Clock,
  Wallet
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
    label: '0x5e...4e9a (Exchange Hot Wallet)',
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
    label: '9WzD...AWWM (Vault Safe)',
    address: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
    date: 'Kemarin'
  },
  {
    label: 'EPjF...TDt1v (Solana Settlement Hub)',
    address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    date: '07-06'
  }
];

const RECENT_ADDRESSES_TRON: RecentAddress[] = [
  {
    label: 'TR7N...jLj6t (Tether USD TRC-20)',
    address: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
    date: 'Hari ini'
  },
  {
    label: 'TEkx...rdz8 (USD Coin TRC-20)',
    address: 'TEkxiTehnzSmSe2XqrBj4w32RUN966rdz8',
    date: 'Kemarin'
  }
];

function formatPlainDecimal(val: number, maxDec: number = 12): string {
  if (!Number.isFinite(val) || val <= 0) return '0';
  const safeDec = Math.max(0, Math.min(18, Math.floor(maxDec)));
  return val.toFixed(safeDec).replace(/\.?0+$/, '') || '0';
}

function floorPlainDecimal(val: number, maxDec: number = 12): string {
  if (!Number.isFinite(val) || val <= 0) return '0';
  const safeDec = Math.max(0, Math.min(18, Math.floor(maxDec)));
  const raw = val.toFixed(Math.min(18, safeDec + 4));
  const [whole, frac = ''] = raw.split('.');
  const sliced = frac.slice(0, safeDec).replace(/0+$/, '');
  return sliced ? `${whole}.${sliced}` : (whole || '0');
}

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
    livePrices,
    settings,
    t,
    language
  } = useWallet();

  const isId = language === 'id' || settings?.language === 'id';

  const liveToken =
    tokens.find(tok => tok.symbol === (initialToken?.symbol || tokens[0]?.symbol)) ||
    initialToken ||
    tokens[0] || {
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

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedToken, setSelectedToken] = useState<Token>(liveToken);
  const [toAddress, setToAddress] = useState<string>('');
  const [addressTab, setAddressTab] = useState<'recent' | 'my' | 'book'>('recent');
  const [amount, setAmount] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [txHash, setTxHash] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [showTokenSelector, setShowTokenSelector] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // PIN modal states
  const [showPinModal, setShowPinModal] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<string>('');
  const [pinLoading, setPinLoading] = useState<boolean>(false);

  // Outcome screen states
  const [txSuccess, setTxSuccess] = useState<boolean>(false);
  const [txFailed, setTxFailed] = useState<boolean>(false);
  const [failReason, setFailReason] = useState<string>('');
  const [completedRecord, setCompletedRecord] = useState<any>(null);

  // Live on-chain balance & network gas states
  const [realOnChainSolBalance, setRealOnChainSolBalance] = useState<number | null>(null);
  const [realOnChainSplBalance, setRealOnChainSplBalance] = useState<number | null>(null);
  const [realOnChainTrxBalance, setRealOnChainTrxBalance] = useState<number | null>(null);
  const [realOnChainTrc20Balance, setRealOnChainTrc20Balance] = useState<number | null>(null);
  const [realOnChainEvmNativeBalance, setRealOnChainEvmNativeBalance] = useState<number | null>(null);
  const [estimatedFeeNative, setEstimatedFeeNative] = useState<number>(0);
  const [guardianReview, setGuardianReview] = useState<AiGuardianRiskAnalysis | null>(null);
  const [guardianChecking, setGuardianChecking] = useState<boolean>(false);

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

  useEffect(() => {
    const updated = tokens.find(
      tok =>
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
  const isTron =
    normalizedModalNetId === 'tron' ||
    (selectedToken.symbol.toUpperCase() === 'TRX' &&
      (!selectedToken.address || !selectedToken.address.startsWith('0x')));
  const isNativeTrxToken =
    isTron &&
    (selectedToken.isNative ||
      (selectedToken.symbol.toUpperCase() === 'TRX' &&
        (!selectedToken.address || !selectedToken.address.startsWith('0x'))));
  const isSolana =
    !isTron &&
    (normalizedModalNetId === 'solana' ||
      (selectedToken.symbol.toUpperCase() === 'SOL' &&
        (!selectedToken.address || !selectedToken.address.startsWith('0x'))));
  const isNativeSolToken =
    isSolana &&
    (selectedToken.isNative ||
      (selectedToken.symbol.toUpperCase() === 'SOL' &&
        (!selectedToken.address || !selectedToken.address.startsWith('0x'))));
  const effectiveSenderAddress = isSolana
    ? deriveSolanaAddress(userAddress)
    : isTron
    ? deriveTronAddress(userAddress)
    : userAddress;

  useEffect(() => {
    if (step !== 3 || !toAddress.trim()) {
      setGuardianReview(null);
      return;
    }
    let mounted = true;
    const price = livePrices[selectedToken.symbol]?.priceUsd || selectedToken.priceUsd || 0;
    const usdValue = (parseFloat(amount || '0') || 0) * price;
    setGuardianChecking(true);
    analyzeIntentWithGuardian({
      intentType: 'transaction',
      userAddress,
      networkId: normalizedModalNetId,
      toAddress: toAddress.trim(),
      amount,
      tokenSymbol: selectedToken.symbol,
      usdValue,
      language: isId ? 'id' : 'en',
      useServerAi: true
    })
      .then(res => {
        if (mounted) setGuardianReview(res);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setGuardianChecking(false);
      });
    return () => {
      mounted = false;
    };
  }, [step, toAddress, amount, selectedToken.symbol, normalizedModalNetId, userAddress, isId]);

  // Fetch live on-chain balance & live gas fee for accurate MAX sweep & fee readout
  useEffect(() => {
    let isMounted = true;

    const loadOnChainDetails = async () => {
      if (isSolana) {
        setEstimatedFeeNative(0.000005);
        if (effectiveSenderAddress) {
          fetchRealOnChainSolanaBalance(effectiveSenderAddress)
            .then(bal => {
              if (isMounted) setRealOnChainSolBalance(bal);
            })
            .catch(() => {
              if (isMounted) setRealOnChainSolBalance(null);
            });

          if (!isNativeSolToken && selectedToken.address && isValidSolanaAddress(selectedToken.address)) {
            fetchSolanaSplTokenBalance(selectedToken.address, effectiveSenderAddress)
              .then(info => {
                if (isMounted) setRealOnChainSplBalance(info?.uiAmount ?? null);
              })
              .catch(() => {
                if (isMounted) setRealOnChainSplBalance(null);
              });
          } else {
            setRealOnChainSplBalance(null);
          }
        }
      } else if (isTron) {
        setRealOnChainSolBalance(null);
        setRealOnChainSplBalance(null);
        setRealOnChainEvmNativeBalance(null);
        setEstimatedFeeNative(isNativeTrxToken ? 1.1 : 14);
        if (effectiveSenderAddress) {
          fetchRealOnChainTronBalance(effectiveSenderAddress)
            .then(bal => {
              if (isMounted) setRealOnChainTrxBalance(bal);
            })
            .catch(() => {
              if (isMounted) setRealOnChainTrxBalance(null);
            });

          if (!isNativeTrxToken && selectedToken.address && isValidTronAddress(selectedToken.address)) {
            fetchRealOnChainTrc20Balance(selectedToken.address, effectiveSenderAddress, selectedToken.decimals || 6)
              .then(info => {
                if (isMounted) setRealOnChainTrc20Balance(info?.uiAmount ?? null);
              })
              .catch(() => {
                if (isMounted) setRealOnChainTrc20Balance(null);
              });
          } else {
            setRealOnChainTrc20Balance(null);
          }
        }
      } else {
        setRealOnChainSolBalance(null);
        setRealOnChainSplBalance(null);
        setRealOnChainTrxBalance(null);
        setRealOnChainTrc20Balance(null);

        if (selectedToken.isNative && ethers.isAddress(userAddress)) {
          getOnChainBalanceSafe(userAddress, normalizedModalNetId)
            .then(wei => {
              if (isMounted) setRealOnChainEvmNativeBalance(Number(ethers.formatEther(wei)));
            })
            .catch(() => {
              if (isMounted) setRealOnChainEvmNativeBalance(null);
            });
        } else {
          setRealOnChainEvmNativeBalance(null);
        }

        getOnChainFeeDataSafe(normalizedModalNetId)
          .then(fd => {
            if (!isMounted) return;
            const gwei = parseFloat(fd.gasPrice || fd.maxFeePerGas || '0.05');
            const gasUnits = selectedToken.isNative
              ? normalizedModalNetId === 'arbitrum'
                ? 65000
                : 21000
              : normalizedModalNetId === 'arbitrum'
              ? 120000
              : 65000;
            const estFee = Number.isFinite(gwei) && gwei > 0 ? (gwei * gasUnits) / 1e9 : 0.000002;
            setEstimatedFeeNative(estFee);
          })
          .catch(() => {
            if (isMounted) setEstimatedFeeNative(0.000002);
          });
      }
    };

    loadOnChainDetails();
    return () => {
      isMounted = false;
    };
  }, [
    isSolana,
    isNativeSolToken,
    isTron,
    isNativeTrxToken,
    effectiveSenderAddress,
    userAddress,
    normalizedModalNetId,
    selectedToken.symbol,
    selectedToken.address,
    selectedToken.isNative,
    selectedToken.decimals
  ]);

  const directVaultBal = getTokenBalance
    ? getTokenBalance(selectedToken.symbol, selectedToken.networkId || activeNetworkId, effectiveSenderAddress)
    : 0;

  const availableBalance = useMemo(() => {
    const parsedStateBal = parseFloat(selectedToken.balance || '0') || 0;
    const baseMem = Math.max(parsedStateBal, directVaultBal || 0);
    if (isNativeSolToken) {
      return realOnChainSolBalance !== null ? Math.max(realOnChainSolBalance, baseMem) : baseMem;
    }
    if (isSolana) {
      return realOnChainSplBalance !== null ? Math.max(realOnChainSplBalance, baseMem) : baseMem;
    }
    if (isNativeTrxToken) {
      return realOnChainTrxBalance !== null ? Math.max(realOnChainTrxBalance, baseMem) : baseMem;
    }
    if (isTron) {
      return realOnChainTrc20Balance !== null ? Math.max(realOnChainTrc20Balance, baseMem) : baseMem;
    }
    if (selectedToken.isNative && realOnChainEvmNativeBalance !== null) {
      return Math.max(realOnChainEvmNativeBalance, baseMem);
    }
    return baseMem;
  }, [
    selectedToken.balance,
    selectedToken.isNative,
    directVaultBal,
    isNativeSolToken,
    isSolana,
    isNativeTrxToken,
    isTron,
    realOnChainSolBalance,
    realOnChainSplBalance,
    realOnChainTrxBalance,
    realOnChainTrc20Balance,
    realOnChainEvmNativeBalance
  ]);

  const tokenMaxDecimals = Math.min(18, selectedToken.decimals || (isSolana ? 9 : isTron ? 6 : 18));
  const formattedAvailableBalance = useMemo(() => {
    if (availableBalance <= 0) return '0';
    return formatPlainDecimal(availableBalance, Math.min(12, tokenMaxDecimals));
  }, [availableBalance, tokenMaxDecimals]);

  const nativeGasDecimals = isSolana ? 9 : isTron ? 6 : 10;
  const formattedFeeText = useMemo(() => {
    if (isTron) {
      return isNativeTrxToken ? '~0–1.1 TRX' : '~13–28 TRX';
    }
    if (estimatedFeeNative <= 0) {
      return isSolana ? '0.000005 SOL' : `<0.00001 ${currentNetwork.currencySymbol}`;
    }
    return `~${formatPlainDecimal(estimatedFeeNative, nativeGasDecimals)} ${currentNetwork.currencySymbol}`;
  }, [estimatedFeeNative, isSolana, isTron, isNativeTrxToken, nativeGasDecimals, currentNetwork.currencySymbol]);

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
        const isTrx = isValidTronAddress(addr);
        if (isSolana ? isSol : isTron ? isTrx : (!isSol && !isTrx)) {
          const dt = new Date(tx.timestamp).toLocaleDateString(isId ? 'id-ID' : 'en-US', {
            day: '2-digit',
            month: 'short'
          });
          list.push({
            label: `${formatAddress(addr, 6, 4)} (${tx.symbol || (isSolana ? 'SOL' : isTron ? 'TRX' : 'ETH')})`,
            address: addr,
            date: dt
          });
        }
      });

    if (list.length > 0) return list;
    return isSolana ? RECENT_ADDRESSES_SOLANA : isTron ? RECENT_ADDRESSES_TRON : RECENT_ADDRESSES_EVM;
  }, [transactions, isSolana, isTron, isId]);

  const isAddressCurrentlyValid = useMemo(() => {
    const clean = toAddress.trim();
    if (!clean) return false;
    return isSolana ? isValidSolanaAddress(clean) : isTron ? isValidTronAddress(clean) : ethers.isAddress(clean);
  }, [toAddress, isSolana, isTron]);

  const handleSelectAddressItem = (addr: string) => {
    NativeBridge.hapticFeedback('light');
    let target = addr.trim();
    if (isSolana && !isValidSolanaAddress(target) && target.startsWith('0x') && target.length === 42) {
      target = deriveSolanaAddress(target);
    }
    setToAddress(target);
    setError('');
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
        setError('');
        NativeBridge.hapticFeedback('success');
      }
    } catch {
      setToAddress(
        isSolana
          ? '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU'
          : isTron
          ? 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'
          : '0x5efffd461f579e321a17ee373e64d5aaea1e4e9a'
      );
    }
  };

  const handleContinueFromAddress = () => {
    const cleanInput = toAddress.trim();
    if (!cleanInput) return;
    let clean = cleanInput;
    if (isSolana) {
      if (!isValidSolanaAddress(clean)) {
        if (clean.startsWith('0x') && clean.length === 42) {
          clean = deriveSolanaAddress(clean);
          setToAddress(clean);
        } else {
          setError(t('invalidSolanaAddress') || (isId ? 'Alamat Solana (Base58) tidak valid.' : 'Invalid Solana (Base58) address.'));
          return;
        }
      } else {
        setToAddress(clean);
      }
    } else if (isTron) {
      if (!isValidTronAddress(clean)) {
        setError(isId ? 'Alamat TRON (T... Base58Check) tidak valid.' : 'Invalid TRON (T... Base58Check) address.');
        return;
      }
      setToAddress(clean);
    } else {
      if (!ethers.isAddress(clean)) {
        setError(t('invalidEvmAddress') || (isId ? 'Alamat EVM (0x...) tidak valid.' : 'Invalid EVM address (0x...).'));
        return;
      }
      setToAddress(clean);
    }
    setError('');
    NativeBridge.hapticFeedback('medium');
    setStep(2);
  };

  const handleKeypadPress = (val: string) => {
    NativeBridge.hapticFeedback('light');
    setError('');
    if (val === 'backspace') {
      setAmount(prev => (prev.length > 1 ? prev.slice(0, -1) : ''));
      return;
    }
    if (val === '.' && amount.includes('.')) return;
    if (val === '.' && !amount) {
      setAmount('0.');
      return;
    }
    if (amount === '0' && val !== '.') {
      setAmount(val);
    } else {
      const next = amount + val;
      const parts = next.split('.');
      if (parts[1] && parts[1].length > tokenMaxDecimals) return;
      setAmount(next);
    }
  };

  const handlePercent = (pct: number) => {
    NativeBridge.hapticFeedback('light');
    setError('');
    if (availableBalance <= 0) {
      setAmount('0');
      return;
    }
    if (pct === 100) {
      if (isNativeSolToken || selectedToken.isNative) {
        const gasReserve = isNativeSolToken
          ? 0.000005
          : Math.max(estimatedFeeNative * 1.15, 0);
        if (availableBalance > gasReserve) {
          const sendable = availableBalance - gasReserve;
          const res = floorPlainDecimal(sendable, tokenMaxDecimals);
          setAmount(res !== '0' ? res : floorPlainDecimal(availableBalance, tokenMaxDecimals));
          return;
        }
      }
      setAmount(floorPlainDecimal(availableBalance, tokenMaxDecimals));
      return;
    }

    const partial = floorPlainDecimal(availableBalance * (pct / 100), tokenMaxDecimals);
    setAmount(partial);
  };

  const handleCopy = (text: string, key: string = 'default') => {
    NativeBridge.copyToClipboard(text);
    NativeBridge.hapticFeedback('success');
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  const handleContinueFromAmount = () => {
    const sendNum = parseFloat(amount || '0');
    if (!amount || !Number.isFinite(sendNum) || sendNum <= 0) {
      setError(t('enterValidAmount'));
      return;
    }
    const tol = Math.max(1e-18, availableBalance * 1e-6);
    if (sendNum > availableBalance + tol) {
      setError(
        t('insufficientBalanceAlert')
          .replace('{balance}', formattedAvailableBalance)
          .replace('{symbol}', selectedToken.symbol)
      );
      return;
    }
    setError('');
    NativeBridge.hapticFeedback('medium');
    setStep(3);
  };

  const handleOpenPinVerification = () => {
    NativeBridge.hapticFeedback('medium');
    if (settings.systemFeatures?.sendEnabled === false) {
      setError(t('temporarilyClosed'));
      return;
    }
    const sendNum = parseFloat(amount || '0');
    if (!Number.isFinite(sendNum) || sendNum <= 0) {
      setError(t('enterValidAmount'));
      return;
    }
    const tol = Math.max(1e-18, availableBalance * 1e-6);
    if (sendNum > availableBalance + tol) {
      setError(
        t('insufficientBalanceAlert')
          .replace('{balance}', formattedAvailableBalance)
          .replace('{symbol}', selectedToken.symbol)
      );
      return;
    }
    const price = livePrices[selectedToken.symbol]?.priceUsd || selectedToken.priceUsd || 0;
    const usdValue = sendNum * price;
    const localPolicy = evaluateLocalFirewallPolicy({
      intentType: 'transaction',
      userAddress,
      networkId: normalizedModalNetId,
      toAddress: toAddress.trim(),
      amount,
      tokenSymbol: selectedToken.symbol,
      usdValue,
      language: isId ? 'id' : 'en'
    });
    if (localPolicy.blockedByPolicy) {
      setError(localPolicy.policyReason || (isId ? 'Transaksi diblokir AI Security Guardian.' : 'Blocked by AI Security Guardian.'));
      return;
    }
    setError('');
    setPinInput('');
    setPinError('');
    setShowPinModal(true);
  };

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
        ? isId
          ? 'Alamat penerima Solana belum diisi.'
          : 'Solana recipient address is empty.'
        : isTron
        ? isId
          ? 'Alamat penerima TRON (T...) belum diisi.'
          : 'TRON recipient address (T...) is empty.'
        : isId
        ? 'Alamat penerima belum diisi.'
        : 'Recipient address is empty.';
      setError(errText);
      setFailReason(errText);
      setTxFailed(true);
      setLoading(false);
      return;
    }

    try {
      const record = await sendTransaction(cleanTo, amount, selectedToken);
      setTxHash(record.hash);
      setCompletedRecord(record);
      if (record.amount) {
        setAmount(record.amount);
      }
      setTxSuccess(true);
      confetti({ particleCount: 80, spread: 80, origin: { y: 0.5 } });
      NativeBridge.hapticFeedback('success');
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

  const parsedAmount = parseFloat(amount || '0') || 0;
  const usdEstimate = parsedAmount * (selectedToken.priceUsd || 0);
  const formattedFiatEstimate = formatCurrency(usdEstimate);

  const displayAmountLength = (amount || '0').length + selectedToken.symbol.length;
  const heroAmountSizeClass =
    displayAmountLength > 20
      ? 'text-xl sm:text-2xl'
      : displayAmountLength > 14
      ? 'text-2xl sm:text-3xl'
      : 'text-4xl sm:text-5xl';

  const senderExplorerUrl = isSolana
    ? `https://solscan.io/account/${effectiveSenderAddress}`
    : isTron
    ? `https://tronscan.org/#/address/${effectiveSenderAddress}`
    : `${(currentNetwork.blockExplorerUrl || 'https://etherscan.io').replace(/\/+$/, '')}/address/${effectiveSenderAddress}`;

  // =========================================================================
  // FAILED TRANSACTION SCREEN
  // =========================================================================
  if (txFailed) {
    return (
      <div className="fixed inset-0 z-50 bg-[#0b0f17] flex flex-col overflow-y-auto select-none p-4 sm:p-6 animate-fade-in">
        <div className="max-w-md mx-auto w-full flex-1 flex flex-col justify-between py-4 space-y-6">
          <div className="space-y-5 text-center">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center">
              <AlertTriangle className="w-8 h-8 stroke-[2.2]" />
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-bold text-white tracking-tight">{t('transferFailed')}</h2>
              <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
                {t('transferFailedDesc')}
              </p>
            </div>

            {/* Amount Summary Card */}
            <div className="p-4 bg-[#131922] border border-rose-500/25 rounded-2xl space-y-1">
              <div className="text-xl sm:text-2xl font-bold text-white font-mono tabular-nums break-all">
                {amount || '0'} {selectedToken.symbol}
              </div>
              <div className="text-xs text-slate-400 font-mono tabular-nums">
                ≈ {formattedFiatEstimate}
              </div>
            </div>

            {/* Diagnostic Details Card */}
            <div className="p-4 bg-[#131922] border border-[#212936] rounded-2xl space-y-3 text-left text-xs">
              <div className="flex items-center justify-between pb-2.5 border-b border-[#212936]">
                <span className="text-slate-400">{t('executionStatus')}</span>
                <span className="text-rose-400 font-semibold font-mono">{t('failedReverted')}</span>
              </div>

              <div className="flex items-center justify-between pb-2.5 border-b border-[#212936]">
                <span className="text-slate-400">{t('network')}</span>
                <div className="flex items-center gap-1.5 text-white font-semibold">
                  <CryptoIcon
                    symbol={currentNetwork.currencySymbol}
                    address={selectedToken.address}
                    networkId={normalizedModalNetId}
                    size={16}
                  />
                  <span>{currentNetwork.name}</span>
                </div>
              </div>

              <div className="space-y-1.5 pb-2.5 border-b border-[#212936]">
                <span className="text-slate-400">{t('onChainFailReason')}</span>
                <div className="bg-rose-950/35 border border-rose-500/25 rounded-xl p-3 text-rose-200 text-xs leading-relaxed break-words">
                  {failReason || t('defaultFailReason')}
                </div>
              </div>

              <div className="space-y-1 pb-2.5 border-b border-[#212936]">
                <span className="text-slate-400">{t('destinationAddress')}</span>
                <div className="flex items-center justify-between gap-2 bg-[#0b0f17] p-2.5 rounded-xl border border-[#212936]">
                  <span className="text-slate-300 font-mono text-[11px] break-all">{toAddress}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(toAddress, 'fail_to')}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-white shrink-0"
                  >
                    {copiedKey === 'fail_to' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-slate-400">{isId ? 'Alamat Pengirim Anda' : 'Your Sender Address'}</span>
                <div className="flex items-center justify-between gap-2 bg-[#0b0f17] p-2.5 rounded-xl border border-[#212936]">
                  <span className="text-slate-300 font-mono text-[11px] break-all">{effectiveSenderAddress}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(effectiveSenderAddress, 'fail_from')}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-white"
                      title={isId ? 'Salin Alamat' : 'Copy Address'}
                    >
                      {copiedKey === 'fail_from' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                    <a
                      href={senderExplorerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#00f0ff] hover:text-white"
                      title={isId ? 'Cek di Explorer' : 'View on Explorer'}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('medium');
                setTxFailed(false);
                setStep(2);
              }}
              className="w-full min-h-[48px] bg-[#00f0ff] hover:bg-[#00d8e6] active:scale-[0.98] text-slate-950 font-bold text-sm rounded-2xl transition-all text-center"
            >
              {isId ? 'Ubah Nominal & Coba Lagi' : 'Adjust Amount & Retry'}
            </button>
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onClose();
              }}
              className="w-full min-h-[44px] bg-[#131922] hover:bg-[#1a222d] border border-[#212936] text-slate-300 font-semibold text-xs rounded-2xl transition-all text-center"
            >
              {t('closeToMainMenu')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // SUCCESS SCREEN
  // =========================================================================
  if (txSuccess) {
    return (
      <div className="fixed inset-0 z-50 bg-[#0b0f17] flex flex-col overflow-y-auto select-none p-4 sm:p-6 animate-fade-in">
        <div className="max-w-md mx-auto w-full flex-1 flex flex-col justify-between py-4 space-y-6">
          <div className="space-y-5 text-center">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-9 h-9 stroke-[2.2]" />
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-bold text-white tracking-tight">{t('transferSuccess')}</h2>
              <p className="text-xs text-slate-400">{t('transferredSuccessfully')}</p>
            </div>

            <div className="p-5 bg-[#131922] border border-[#212936] rounded-2xl space-y-1.5">
              <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono tabular-nums break-all">
                -{amount} {selectedToken.symbol}
              </div>
              <div className="text-xs text-slate-400 font-mono tabular-nums">
                ≈ {formattedFiatEstimate}
              </div>
            </div>

            <div className="p-4 bg-[#131922] border border-[#212936] rounded-2xl space-y-3 text-left text-xs">
              <div className="flex items-center justify-between pb-2.5 border-b border-[#212936]">
                <span className="text-slate-400">{t('status')}</span>
                <span className={completedRecord?.isOnChain ? 'text-emerald-400 font-semibold' : 'text-[#00f0ff] font-semibold'}>
                  {completedRecord?.isOnChain
                    ? t('confirmedOnChain')
                    : isId
                    ? 'Terkonfirmasi (Internal)'
                    : 'Confirmed (Internal)'}
                </span>
              </div>

              <div className="flex items-center justify-between pb-2.5 border-b border-[#212936]">
                <span className="text-slate-400">{t('network')}</span>
                <span className="text-white font-semibold">{currentNetwork.name}</span>
              </div>

              <div className="flex items-center justify-between pb-2.5 border-b border-[#212936]">
                <span className="text-slate-400">{t('gasFee')}</span>
                <span className="text-slate-200 font-mono tabular-nums">
                  {completedRecord?.gasFee || formattedFeeText}
                </span>
              </div>

              <div className="space-y-1 pb-2.5 border-b border-[#212936]">
                <span className="text-slate-400">{t('recipient')}</span>
                <div className="flex items-center justify-between gap-2 bg-[#0b0f17] p-2.5 rounded-xl border border-[#212936]">
                  <span className="text-slate-200 font-mono text-[11px] break-all">{toAddress}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(toAddress, 'ok_to')}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-white shrink-0"
                  >
                    {copiedKey === 'ok_to' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {txHash && (
                <div className="space-y-1">
                  <span className="text-slate-400">Tx Hash</span>
                  <div className="flex items-center justify-between gap-2 bg-[#0b0f17] p-2.5 rounded-xl border border-[#212936]">
                    <span className="text-slate-200 font-mono text-[11px] truncate">{formatAddress(txHash, 10, 10)}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopy(txHash, 'ok_hash')}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-white"
                      >
                        {copiedKey === 'ok_hash' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <a
                        href={
                          completedRecord?.explorerUrl ||
                          (isSolana
                            ? `https://solscan.io/tx/${txHash}`
                            : isTron
                            ? `https://tronscan.org/#/transaction/${String(txHash || '').replace(/^0x/i, '')}`
                            : `${(currentNetwork.blockExplorerUrl || 'https://etherscan.io').replace(/\/+$/, '')}/tx/${txHash}`)
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#00f0ff] hover:text-white"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('success');
              onClose();
            }}
            className="w-full min-h-[48px] bg-[#00f0ff] hover:bg-[#00d8e6] active:scale-[0.98] text-slate-950 font-bold text-sm rounded-2xl transition-all text-center"
          >
            {t('backToWallet')}
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // MAIN 3-STEP SEND FLOW
  // =========================================================================
  return (
    <div className="fixed inset-0 z-50 bg-[#0b0f17] flex flex-col overflow-y-auto select-none animate-fade-in">
      <div className="max-w-md mx-auto w-full px-4 py-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
        {/* Top Bar & 3-Step Indicator */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                if (step === 1) onClose();
                else if (step === 2) setStep(1);
                else setStep(2);
              }}
              className="min-h-[44px] flex items-center gap-2 pr-3 text-slate-300 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="text-base font-bold text-white">
                {step === 1
                  ? t('sendRecipientHeader')
                  : step === 2
                  ? t('transferAmount')
                  : t('sendConfirmation')}
              </span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  setIsRefreshing(true);
                  try {
                    await refreshBalances();
                    if (isSolana && effectiveSenderAddress) {
                      const b = await fetchRealOnChainSolanaBalance(effectiveSenderAddress);
                      setRealOnChainSolBalance(b);
                    } else if (isTron && effectiveSenderAddress) {
                      const b = await fetchRealOnChainTronBalance(effectiveSenderAddress);
                      setRealOnChainTrxBalance(b);
                    } else if (selectedToken.isNative && ethers.isAddress(userAddress)) {
                      const w = await getOnChainBalanceSafe(userAddress, normalizedModalNetId);
                      setRealOnChainEvmNativeBalance(Number(ethers.formatEther(w)));
                    }
                  } finally {
                    setIsRefreshing(false);
                  }
                }}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-[#131922] transition-colors"
                title={t('syncBalances')}
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#00f0ff]' : ''}`} />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-[#131922] transition-colors"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Step Progress Bar */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 1, label: isId ? '1. Tujuan' : '1. Recipient' },
              { id: 2, label: isId ? '2. Nominal' : '2. Amount' },
              { id: 3, label: isId ? '3. Konfirmasi' : '3. Review' }
            ].map(item => (
              <div key={item.id} className="space-y-1">
                <div
                  className={`h-1 rounded-full transition-colors ${
                    step >= item.id ? 'bg-[#00f0ff]' : 'bg-[#1c2432]'
                  }`}
                />
                <div
                  className={`text-[11px] font-medium ${
                    step === item.id ? 'text-[#00f0ff]' : step > item.id ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {item.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ========================================================================= */}
        {/* STEP 1: RECIPIENT & ASSET                                                */}
        {/* ========================================================================= */}
        {step === 1 && (
          <div className="space-y-4 flex-1 flex flex-col">
            {/* Asset & Network Summary Selector */}
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setShowTokenSelector(true);
              }}
              className="w-full min-h-[56px] px-3.5 py-2.5 bg-[#131922] hover:bg-[#18202c] border border-[#212936] rounded-2xl flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <CryptoIcon
                  symbol={selectedToken.symbol}
                  logoUrl={selectedToken.logoUrl}
                  address={selectedToken.address}
                  networkId={selectedToken.networkId}
                  size={34}
                />
                <div className="text-left min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-white">{selectedToken.symbol}</span>
                    <span className="text-[11px] text-slate-400 truncate">• {currentNetwork.name}</span>
                  </div>
                  <div className="text-xs text-[#00f0ff] font-mono tabular-nums truncate">
                    {isId ? 'Saldo:' : 'Balance:'} {formattedAvailableBalance} {selectedToken.symbol}
                  </div>
                </div>
              </div>
              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            {/* Recipient Address Input Card */}
            <div
              className={`bg-[#131922] border rounded-2xl p-3.5 space-y-3 transition-colors ${
                toAddress.trim()
                  ? isAddressCurrentlyValid
                    ? 'border-emerald-500/40'
                    : 'border-amber-500/40'
                  : 'border-[#212936]'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">
                  {isSolana ? (isId ? 'Alamat Solana Tujuan' : 'Solana Address') : isTron ? (isId ? 'Alamat TRON Tujuan (T...)' : 'TRON Address (T...)') : isId ? 'Alamat EVM Tujuan' : 'Recipient Address'}
                </span>
                {toAddress.trim() && (
                  <span
                    className={`text-[11px] font-medium ${
                      isAddressCurrentlyValid ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {isAddressCurrentlyValid
                      ? isId
                        ? 'Format Valid'
                        : 'Valid Address'
                      : isId
                      ? 'Periksa Format Alamat'
                      : 'Check Address Format'}
                  </span>
                )}
              </div>

              <textarea
                value={toAddress}
                onChange={e => {
                  setToAddress(e.target.value);
                  setError('');
                }}
                placeholder={
                  isSolana
                    ? t('enterSolanaAddress')
                    : isTron
                    ? (isId ? 'Masukkan alamat TRON (T...)' : 'Enter TRON address (T...)')
                    : t('enterDestinationAddress')
                }
                rows={3}
                className="w-full bg-[#0b0f17] border border-[#212936] rounded-xl p-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]/60 resize-none font-mono leading-relaxed"
              />

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onOpenScan}
                  className="min-h-[44px] bg-[#18202c] hover:bg-[#1f2937] border border-[#283242] rounded-xl flex items-center justify-center gap-2 text-xs font-semibold text-white transition-colors"
                >
                  <Scan className="w-4 h-4 text-[#00f0ff]" />
                  <span>{t('scanQr')}</span>
                </button>

                <button
                  type="button"
                  onClick={handlePaste}
                  className="min-h-[44px] bg-[#18202c] hover:bg-[#1f2937] border border-[#283242] rounded-xl flex items-center justify-center gap-2 text-xs font-semibold text-white transition-colors"
                >
                  <ClipboardPaste className="w-4 h-4 text-[#00f0ff]" />
                  <span>{t('paste')}</span>
                </button>
              </div>
            </div>

            {error && (
              <div className="text-xs text-rose-300 bg-rose-500/10 p-3 rounded-xl border border-rose-500/25 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {toAddress.trim() && (
              <button
                type="button"
                onClick={handleContinueFromAddress}
                className="w-full min-h-[48px] bg-[#00f0ff] hover:bg-[#00d8e6] active:scale-[0.98] text-slate-950 font-bold text-sm rounded-2xl transition-all text-center"
              >
                {t('continueToAmount')}
              </button>
            )}

            {/* Quick Address Book Tabs */}
            <div className="space-y-2.5 flex-1 flex flex-col min-h-0">
              <div className="grid grid-cols-3 gap-1.5 bg-[#131922] p-1 rounded-xl border border-[#212936]">
                <button
                  type="button"
                  onClick={() => setAddressTab('recent')}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    addressTab === 'recent' ? 'bg-[#1f2937] text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>{t('recentHistory')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAddressTab('my')}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    addressTab === 'my' ? 'bg-[#1f2937] text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>{t('myWallets')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAddressTab('book')}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    addressTab === 'book' ? 'bg-[#1f2937] text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <BookUser className="w-3.5 h-3.5" />
                  <span>{t('contactBook')}</span>
                </button>
              </div>

              <div className="space-y-2 overflow-y-auto flex-1 pr-0.5 max-h-[260px]">
                {(addressTab === 'my'
                  ? [
                      {
                        label: `${activeAccount?.name || (isId ? 'Dompet Utama' : 'Main Wallet')} (${isSolana ? 'Solana' : isTron ? 'TRON' : 'EVM'})`,
                        address: effectiveSenderAddress,
                        date: isId ? 'Dompet Anda' : 'Your Wallet'
                      }
                    ]
                  : addressTab === 'book'
                  ? contacts.map(c => ({
                      label: c.name,
                      address: isSolana
                        ? (isValidSolanaAddress(c.address) ? c.address : deriveSolanaAddress(c.address))
                        : isTron
                        ? (isValidTronAddress(c.address) ? c.address : deriveTronAddress(c.address))
                        : c.address,
                      date: isId ? 'Buku Kontak' : 'Contact'
                    }))
                  : recentRecipients
                ).map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectAddressItem(item.address)}
                    className="w-full text-left p-3.5 bg-[#131922] hover:bg-[#18202c] border border-[#212936] rounded-2xl transition-colors space-y-1 group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white group-hover:text-[#00f0ff] transition-colors truncate">
                        {item.label}
                      </span>
                      <span className="text-[11px] text-slate-500 font-mono shrink-0">
                        {item.date === 'Hari ini' ? (isId ? 'Hari ini' : 'Today') : item.date === 'Kemarin' ? (isId ? 'Kemarin' : 'Yesterday') : item.date}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono break-all leading-snug">
                      {item.address}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 2: AMOUNT INPUT (SUPPORTS TINY DUST & MAX SWEEP)                     */}
        {/* ========================================================================= */}
        {step === 2 && (
          <div className="space-y-3.5 flex-1 flex flex-col justify-between">
            {/* Token Selector & Balance Header */}
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setShowTokenSelector(true);
                }}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 bg-[#131922] hover:bg-[#18202c] border border-[#212936] rounded-2xl transition-colors group"
              >
                <CryptoIcon
                  symbol={selectedToken.symbol}
                  logoUrl={selectedToken.logoUrl}
                  address={selectedToken.address}
                  networkId={selectedToken.networkId}
                  size={20}
                />
                <span className="text-xs font-bold text-white">{selectedToken.symbol}</span>
                <span className="text-xs text-[#00f0ff] font-mono tabular-nums font-semibold">
                  {formattedAvailableBalance}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-white" />
              </button>
            </div>

            {/* Hero Amount Input */}
            <div className="text-center space-y-1.5 py-1">
              <div className="px-2 flex flex-wrap items-baseline justify-center gap-x-2 gap-y-1 min-h-[56px]">
                <span className={`${heroAmountSizeClass} font-extrabold text-white font-mono tabular-nums tracking-tight break-all leading-tight`}>
                  {amount || '0'}
                </span>
                <span className="text-lg sm:text-xl font-bold text-slate-400">{selectedToken.symbol}</span>
              </div>

              <div className="flex items-center justify-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                {parsedAmount > 0 ? (
                  <span>≈ {formattedFiatEstimate}</span>
                ) : (
                  <span>
                    {t('availableBalance')} {formattedAvailableBalance} {selectedToken.symbol}
                  </span>
                )}
              </div>

              {/* Manual decimal input helper for copy/paste exact dust values */}
              <div className="pt-1 flex justify-center">
                <input
                  type="text"
                  inputMode="decimal"
                  value={amount}
                  onChange={e => {
                    const cleaned = e.target.value.replace(/,/g, '.').replace(/[^0-9.]/g, '');
                    const dots = cleaned.split('.');
                    if (dots.length > 2) return;
                    if (dots[1] && dots[1].length > tokenMaxDecimals) return;
                    setAmount(cleaned);
                    setError('');
                  }}
                  placeholder={isId ? 'Ketik / tempel nominal persis...' : 'Type / paste exact amount...'}
                  className="w-full max-w-[260px] text-center bg-[#131922]/80 border border-[#212936] focus:border-[#00f0ff]/60 rounded-xl px-3 py-1.5 text-xs text-slate-200 font-mono tabular-nums placeholder:text-slate-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Transfer Route & Live Fee Card */}
            <div className="p-3.5 bg-[#131922] border border-[#212936] rounded-2xl space-y-2.5 text-xs">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-full flex items-center justify-between text-left"
              >
                <span className="text-slate-400">{t('recipient')}</span>
                <span className="flex items-center gap-1 text-slate-200 font-mono font-semibold">
                  <span>{formatAddress(toAddress, 6, 5)}</span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                </span>
              </button>

              <div className="flex items-center justify-between pt-2 border-t border-[#212936]">
                <span className="text-slate-400">{t('activeNetwork')}</span>
                <div className="flex items-center gap-1.5 text-white font-semibold">
                  <CryptoIcon
                    symbol={currentNetwork.currencySymbol}
                    address={selectedToken.address}
                    networkId={normalizedModalNetId}
                    size={15}
                  />
                  <span>{currentNetwork.name}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#212936]">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <Fuel className="w-3.5 h-3.5 text-slate-400" />
                  <span>{isId ? 'Estimasi Biaya Gas' : 'Est. Network Fee'}</span>
                </span>
                <span className="text-emerald-400 font-mono tabular-nums font-medium">
                  {formattedFeeText}
                </span>
              </div>
            </div>

            {/* Percentage Quick Fill */}
            <div className="grid grid-cols-4 gap-2">
              {[25, 50, 75, 100].map(pct => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => handlePercent(pct)}
                  className="min-h-[44px] bg-[#131922] hover:bg-[#1a222e] active:scale-95 border border-[#212936] hover:border-[#00f0ff]/40 rounded-xl text-xs font-bold text-slate-200 hover:text-[#00f0ff] transition-all text-center tabular-nums"
                >
                  {pct === 100 ? 'MAX' : `${pct}%`}
                </button>
              ))}
            </div>

            {/* 3x4 Touch Keypad */}
            <div className="grid grid-cols-3 gap-2 font-mono text-xl font-bold text-white">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'].map(num => (
                <button
                  key={num}
                  type="button"
                  onClick={() => handleKeypadPress(num)}
                  className="min-h-[48px] bg-[#131922] hover:bg-[#1a222e] active:scale-95 border border-[#212936] rounded-xl flex items-center justify-center transition-all tabular-nums"
                >
                  {num}
                </button>
              ))}

              <button
                type="button"
                onClick={() => handleKeypadPress('backspace')}
                className="min-h-[48px] bg-[#131922] hover:bg-[#1a222e] active:scale-95 border border-[#212936] rounded-xl flex items-center justify-center text-slate-300 transition-all"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="text-xs text-rose-300 bg-rose-500/10 p-3 rounded-xl border border-rose-500/25 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleContinueFromAmount}
              className="w-full min-h-[48px] bg-[#00f0ff] hover:bg-[#00d8e6] active:scale-[0.98] text-slate-950 font-bold text-sm rounded-2xl transition-all text-center"
            >
              {t('continueConfirmation')}
            </button>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 3: REVIEW & CONFIRM                                                  */}
        {/* ========================================================================= */}
        {step === 3 && (
          <div className="space-y-4 flex-1 flex flex-col justify-between animate-fade-in">
            <div className="space-y-4">
              {/* Hero Transfer Review */}
              <div className="p-5 bg-[#131922] border border-[#212936] rounded-2xl text-center space-y-2.5">
                <div className="flex justify-center">
                  <CryptoIcon
                    symbol={selectedToken.symbol}
                    logoUrl={selectedToken.logoUrl}
                    address={selectedToken.address}
                    networkId={selectedToken.networkId}
                    size={52}
                  />
                </div>
                <div className={`${heroAmountSizeClass} font-extrabold text-white font-mono tabular-nums tracking-tight break-all`}>
                  -{amount} {selectedToken.symbol}
                </div>
                <div className="text-xs text-slate-400 font-mono tabular-nums">
                  ≈ {formattedFiatEstimate}
                </div>
              </div>

              {/* Recipient Card */}
              <div className="p-4 bg-[#131922] border border-[#212936] rounded-2xl space-y-1.5">
                <div className="text-xs text-slate-400 font-medium">{t('destinationAddress')}</div>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs text-slate-200 font-mono break-all leading-relaxed">
                    {toAddress}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(toAddress, 'rev_to')}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-white shrink-0"
                  >
                    {copiedKey === 'rev_to' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Sender & Network Details Card */}
              <div className="p-4 bg-[#131922] border border-[#212936] rounded-2xl space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">{t('fromYourWallet')}</span>
                  <div className="flex items-center gap-1.5 text-slate-200 font-mono font-semibold">
                    <span>{formatAddress(effectiveSenderAddress, 6, 6)}</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(effectiveSenderAddress, 'rev_from')}
                      className="text-slate-400 hover:text-white"
                    >
                      {copiedKey === 'rev_from' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-[#212936]">
                  <span className="text-slate-400">{t('network')}</span>
                  <span className="text-white font-semibold">{currentNetwork.name}</span>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-[#212936]">
                  <span className="text-slate-400">{t('gasFee')}</span>
                  <span className="text-emerald-400 font-mono tabular-nums font-semibold">
                    {formattedFeeText}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-[#212936]">
                  <span className="text-slate-400">{t('securityVerification')}</span>
                  <div className="flex items-center gap-1 text-[#00f0ff] font-semibold">
                    <ShieldCheck className="w-4 h-4" />
                    <span>{t('pinRequired')}</span>
                  </div>
                </div>
              </div>

              {/* AI Security Guardian Pre-Transfer Check */}
              <div
                className={`p-3 rounded-2xl border text-xs space-y-1.5 ${
                  guardianReview?.blockedByPolicy || guardianReview?.riskLevel === 'critical' || guardianReview?.riskLevel === 'high'
                    ? 'bg-rose-950/35 border-rose-500/40 text-rose-200'
                    : guardianReview?.riskLevel === 'caution'
                    ? 'bg-amber-950/30 border-amber-500/35 text-amber-200'
                    : 'bg-emerald-950/25 border-emerald-500/30 text-emerald-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>
                      {guardianChecking
                        ? isId ? 'AI Guardian Memeriksa Transaksi...' : 'AI Guardian Inspecting...'
                        : guardianReview?.verdict || (isId ? 'AI Security Guardian Aktif' : 'AI Security Guardian Active')}
                    </span>
                  </span>
                  {guardianReview && (
                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-black/30">
                      Risk {guardianReview.riskScore}/100
                    </span>
                  )}
                </div>
                {guardianReview && (
                  <p className="text-[11px] opacity-90 leading-relaxed">{guardianReview.summary}</p>
                )}
                {guardianReview?.blockedByPolicy && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      window.dispatchEvent(new CustomEvent('open_ai_guardian', { detail: { tab: 'radar' } }));
                    }}
                    className="text-[11px] font-extrabold text-[#00f0ff] underline pt-0.5"
                  >
                    {isId ? 'Kelola Kunci / Whitelist di AI Guardian →' : 'Manage Lock / Whitelist in AI Guardian →'}
                  </button>
                )}
              </div>

              {error && (
                <div className="text-xs text-rose-300 bg-rose-500/10 p-3 rounded-xl border border-rose-500/25 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleOpenPinVerification}
              className="w-full min-h-[48px] bg-[#00f0ff] hover:bg-[#00d8e6] active:scale-[0.98] disabled:opacity-60 text-slate-950 font-bold text-sm rounded-2xl transition-all text-center flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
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

        {/* Token Selector Modal */}
        {showTokenSelector && (
          <TokenSelectModal
            title={isId ? 'Pilih Token untuk Dikirim' : 'Select Token to Send'}
            selectedTokenSymbol={selectedToken.symbol}
            onSelectToken={tok => {
              setSelectedToken(tok);
              setAmount('');
              setError('');
              setShowTokenSelector(false);
            }}
            onClose={() => setShowTokenSelector(false)}
          />
        )}

        {/* PIN Verification Modal */}
        {showPinModal && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 select-none animate-fade-in">
            <div className="w-full max-w-sm bg-[#131922] border-t sm:border border-[#212936] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-5 shadow-2xl animate-slide-up">
              <div className="flex items-center justify-between border-b border-[#212936] pb-3">
                <div className="flex items-center gap-2 text-white font-bold text-base">
                  <ShieldCheck className="w-5 h-5 text-[#00f0ff]" />
                  <span>{t('verifyWalletPin')}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPinModal(false)}
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-[#1a222e] text-slate-400 hover:text-white flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 bg-[#0b0f17] border border-[#212936] rounded-2xl text-center space-y-0.5">
                <div className="text-xs text-slate-400">{t('sendingAssets')}</div>
                <div className="text-sm font-bold text-white font-mono tabular-nums break-all">
                  {amount} {selectedToken.symbol}
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  {t('to')} {formatAddress(toAddress, 6, 6)}
                </div>
              </div>

              <div className="flex justify-center gap-3 py-1">
                {[0, 1, 2, 3, 4, 5].map(idx => (
                  <div
                    key={idx}
                    className={`w-3.5 h-3.5 rounded-full border-2 transition-all ${
                      pinInput.length > idx
                        ? 'bg-[#00f0ff] border-[#00f0ff] scale-110'
                        : 'border-slate-600 bg-transparent'
                    }`}
                  />
                ))}
              </div>

              {pinError && (
                <div className="text-center text-xs text-rose-400 font-medium">{pinError}</div>
              )}

              <div className="grid grid-cols-3 gap-2 font-mono text-xl font-bold text-white">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(num => (
                  <button
                    key={num}
                    type="button"
                    disabled={pinLoading}
                    onClick={() => handlePinKeypad(num)}
                    className="min-h-[48px] bg-[#1a222e] hover:bg-[#232d3d] active:scale-95 border border-[#283242] rounded-xl flex items-center justify-center transition-all disabled:opacity-50"
                  >
                    {num}
                  </button>
                ))}

                <div className="min-h-[48px] flex items-center justify-center">
                  <Lock className="w-4 h-4 text-slate-600" />
                </div>

                <button
                  type="button"
                  disabled={pinLoading}
                  onClick={() => handlePinKeypad('0')}
                  className="min-h-[48px] bg-[#1a222e] hover:bg-[#232d3d] active:scale-95 border border-[#283242] rounded-xl flex items-center justify-center transition-all disabled:opacity-50"
                >
                  0
                </button>

                <button
                  type="button"
                  disabled={pinLoading}
                  onClick={() => handlePinKeypad('backspace')}
                  className="min-h-[48px] bg-[#1a222e] hover:bg-[#232d3d] active:scale-95 border border-[#283242] rounded-xl flex items-center justify-center text-slate-300 transition-all disabled:opacity-50"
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
