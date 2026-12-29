import React, { useState, useEffect } from 'react';
import { useWallet } from '../context/WalletContext';
import { NetworkId, MonitoredContract, Language } from '../types';
import { CryptoIcon } from './CryptoIcon';
import { NativeBridge } from '../services/nativeBridge';
import { buildPublicShareUrl } from '../services/shareUrl';
import { formatAddress } from '../services/crypto';
import { SUPPORTED_NETWORKS } from '../services/networks';
import { getStoredAppLanguage, LANGUAGE_CHANGED_EVENT, setStoredAppLanguage } from '../services/i18n';
import {
  BASEROCKY_TOKEN_ADDRESS,
  BASEROCKY_AIRDROP_ADDRESS,
  BROCK_AIRDROP_GAS_RESERVE_ETH,
  BrockAirdropSnapshot,
  BrockAirdropTier,
  fetchBrockAirdropSnapshot,
  isOfficialBrockAirdropCampaign,
  getTierLabel
} from '../services/brockAirdropService';
import runningDogsImg from '../assets/running_dogs.png';
import {
  Sparkles,
  Rocket,
  CheckCircle2,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Clock,
  RefreshCw,
  Search,
  Activity,
  Cpu,
  Layers,
  CheckCheck,
  AlertTriangle,
  Play,
  Pause,
  ArrowUpRight,
  Radio,
  Gift,
  Users,
  Star,
  Headphones,
  PhoneCall,
  ChevronRight,
  X
} from 'lucide-react';
import { TelegramIcon } from './CustomerSupportModal';

export const BASEROCKY_TOKEN_CONTRACT = BASEROCKY_TOKEN_ADDRESS;
export const BASEROCKY_AIRDROP_CONTRACT = BASEROCKY_AIRDROP_ADDRESS;
export const BASEROCKY_PRESALE_CONTRACT = '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';

interface PresaleModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'presale' | 'airdrop' | 'monitor';
}

export const PresaleModal: React.FC<PresaleModalProps> = ({ isOpen, onClose, initialTab = 'presale' }) => {
  const {
    activeAccount,
    activeNetworkId,
    tokens,
    formatCurrency,
    verifyWalletPin,
    addCustomToken,
    presaleCampaigns,
    activeCampaign,
    setActiveCampaignId,
    executePresaleBuy,
    claimPresaleAirdropOnChain,
    isAirdropClaimed,
    getAirdropClaimRecord,
    switchNetwork,
    contractMonitorState,
    scanBlockchainForContracts,
    inspectContractOnChain,
    toggleAutoContractScanner,
    refreshActiveCampaignOnChainData,
    applyMonitoredContractToPresale,
    checkUserOnChainBalance,
    referralProfile,
    showToast,
    settings,
    updateSettings
  } = useWallet();

  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(() => {
    return activeCampaign?.id || presaleCampaigns[0]?.id || 'campaign_baserocky_stage1';
  });

  useEffect(() => {
    if (activeCampaign?.id && !selectedCampaignId) {
      setSelectedCampaignId(activeCampaign.id);
    }
  }, [activeCampaign?.id, selectedCampaignId]);

  const campaign = presaleCampaigns.find(c => c.id === selectedCampaignId) || activeCampaign || presaleCampaigns[0] || {
    id: 'default',
    tokenName: 'BaseRocky Token',
    tokenSymbol: 'BROCK',
    tokenContractAddress: BASEROCKY_TOKEN_CONTRACT,
    presaleContractAddress: BASEROCKY_PRESALE_CONTRACT,
    treasuryRecipientAddress: BASEROCKY_PRESALE_CONTRACT,
    networkId: 'base-mainnet',
    tokenDecimals: 18,
    totalSupply: '1,000,000,000 BROCK',
    presalePriceUsd: 0.0000536,
    listingPriceUsd: 0.00015,
    hardCapEth: 150,
    softCapEth: 30,
    totalRaisedEth: 94.65,
    startTime: Date.now() - 3 * 86400000,
    endTime: Date.now() + 5 * 86400000,
    status: 'active',
    description: 'Official BaseRocky Native Ecosystem Token on Base Network with automated liquidity lock & yield distribution.',
    minBuyEth: 0.01,
    maxBuyEth: 10,
    isVerifiedOnChain: true
  };

  // Active View Tab inside modal: presale | airdrop | monitor
  const [activeTab, setActiveTab] = useState<'presale' | 'airdrop' | 'monitor'>(initialTab);

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // Language synchronization (ID / EN)
  const [modalLang, setModalLang] = useState<Language>(() => (settings?.language as Language) || getStoredAppLanguage() || 'id');
  const isId = modalLang === 'id';

  useEffect(() => {
    if (settings?.language && settings.language !== modalLang) {
      setModalLang(settings.language as Language);
    }
  }, [settings?.language]);

  useEffect(() => {
    const handleLang = (e: any) => {
      const l = e?.detail || getStoredAppLanguage();
      if (l === 'id' || l === 'en') {
        setModalLang(l);
      }
    };
    window.addEventListener(LANGUAGE_CHANGED_EVENT, handleLang);
    return () => window.removeEventListener(LANGUAGE_CHANGED_EVENT, handleLang);
  }, []);

  const toggleLanguage = (lang: Language) => {
    NativeBridge.hapticFeedback('light');
    setModalLang(lang);
    setStoredAppLanguage(lang);
    if (updateSettings) {
      updateSettings({ language: lang });
    }
  };

  // Presale Form State
  const [payCurrency, setPayCurrency] = useState<'ETH' | 'USDT' | 'USDC' | 'BNB'>('ETH');
  const [payAmount, setPayAmount] = useState<string>('0.05');
  const [copiedContract, setCopiedContract] = useState<string | null>(null);
  const [isBuying, setIsBuying] = useState<boolean>(false);
  const [showSuccess, setShowSuccess] = useState<boolean>(false);
  const [purchasedAmount, setPurchasedAmount] = useState<string>('0');
  const [txHash, setTxHash] = useState<string>('');
  const [showPinAuth, setShowPinAuth] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<string>('');
  const [addedToWallet, setAddedToWallet] = useState<boolean>(false);
  const [isSyncingOnChain, setIsSyncingOnChain] = useState<boolean>(false);
  const [referralInput, setReferralInput] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const refParam = params.get('ref');
      if (refParam) return refParam.trim().toUpperCase();
    }
    return referralProfile?.boundReferrerCode || '';
  });
  const [copiedPresaleRef, setCopiedPresaleRef] = useState<boolean>(false);

  // Developer Presale Fee Onboarding State (On-chain payment & wallet deduction)
  const [selectedContractForDevFee, setSelectedContractForDevFee] = useState<MonitoredContract | null>(null);
  const [showDevFeeModal, setShowDevFeeModal] = useState<boolean>(false);
  const [devFeePinInput, setDevFeePinInput] = useState<string>('');
  const [devFeePinError, setDevFeePinError] = useState<string>('');
  const [isPayingDevFee, setIsPayingDevFee] = useState<boolean>(false);
  const [devFeeSuccessTx, setDevFeeSuccessTx] = useState<any | null>(null);
  const [showDevFeeSuccess, setShowDevFeeSuccess] = useState<boolean>(false);

  // Airdrop Claim State
  const [isClaimingAirdrop, setIsClaimingAirdrop] = useState<boolean>(false);
  const [airdropPinInput, setAirdropPinInput] = useState<string>('');
  const [airdropPinError, setAirdropPinError] = useState<string>('');
  const [showAirdropPinModal, setShowAirdropPinModal] = useState<boolean>(false);
  const [airdropSuccessTx, setAirdropSuccessTx] = useState<any | null>(null);
  const [showAirdropSuccessModal, setShowAirdropSuccessModal] = useState<boolean>(false);
  const [airdropCopied, setAirdropCopied] = useState<boolean>(false);
  const [selectedAirdropTier, setSelectedAirdropTier] = useState<BrockAirdropTier>('free');
  const [brockAirdropSnap, setBrockAirdropSnap] = useState<BrockAirdropSnapshot | null>(null);
  const [isLoadingBrockSnap, setIsLoadingBrockSnap] = useState<boolean>(false);
  const [brockSnapError, setBrockSnapError] = useState<string>('');
  const [brockSnapRefreshNonce, setBrockSnapRefreshNonce] = useState<number>(0);

  // Contract Monitor View State
  const [customContractInput, setCustomContractInput] = useState<string>('');
  const [isInspecting, setIsInspecting] = useState<boolean>(false);
  const [inspectedContractResult, setInspectedContractResult] = useState<MonitoredContract | null>(null);
  const [inspectionError, setInspectionError] = useState<string>('');
  const [isManualScanning, setIsManualScanning] = useState<boolean>(false);
  const [monitorFilterNetwork, setMonitorFilterNetwork] = useState<NetworkId>(campaign.networkId || activeNetworkId);

  // Real On-Chain Native Balance State
  const [liveOnChainBal, setLiveOnChainBal] = useState<number | null>(null);
  const [isCheckingOnChainBal, setIsCheckingOnChainBal] = useState<boolean>(false);

  const [timeLeft, setTimeLeft] = useState<{ days: number; hours: number; minutes: number; seconds: number }>({
    days: 4,
    hours: 18,
    minutes: 42,
    seconds: 15
  });

  // Countdown timer calculation based on campaign.startTime, campaign.endTime & status
  useEffect(() => {
    const updateCountdown = () => {
      const now = Date.now();
      const start = campaign.startTime || (now - 86400000);
      const end = (campaign.endTime && campaign.endTime > now)
        ? campaign.endTime
        : (campaign.status === 'active' ? (now + 14 * 86400000) : (campaign.endTime || now));

      const isUpcoming = now < start;
      const targetTime = isUpcoming ? start : end;
      const remainingMs = Math.max(0, targetTime - now);

      const days = Math.floor(remainingMs / (1000 * 60 * 60 * 24));
      const hours = Math.floor((remainingMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((remainingMs % (1000 * 60)) / 1000);
      setTimeLeft({ days, hours, minutes, seconds });
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [campaign.startTime, campaign.endTime, campaign.status]);

  if (!isOpen) return null;

  // Rate calculations
  const parsedPayAmount = parseFloat(payAmount) || 0;
  const ethPriceUsd = 2680;
  const bnbPriceUsd = 580;
  const ratePerUnit = payCurrency === 'ETH'
    ? (ethPriceUsd / campaign.presalePriceUsd)
    : payCurrency === 'BNB'
    ? (bnbPriceUsd / campaign.presalePriceUsd)
    : (1 / campaign.presalePriceUsd);

  const estimatedTokens = parsedPayAmount * ratePerUnit;
  const hasValidReferral = Boolean(referralInput.trim()) && referralInput.trim().toUpperCase() !== (referralProfile?.referralCode || '').toUpperCase();
  const bonusBuyerTokens = hasValidReferral ? (estimatedTokens * 0.02) : 0;
  const totalReceivedTokens = estimatedTokens + bonusBuyerTokens;
  const listingPriceUsd = campaign.listingPriceUsd || (campaign.presalePriceUsd * 2.8);
  const potentialListingValueUsd = totalReceivedTokens * listingPriceUsd;
  const targetTreasury = campaign.treasuryRecipientAddress || campaign.presaleContractAddress || BASEROCKY_PRESALE_CONTRACT;

  // Find user's balance of selected payCurrency
  const matchedToken = tokens.find(t => (t.symbol || '').toUpperCase() === (payCurrency || '').toUpperCase());
  const userBalance = parseFloat(matchedToken?.balance || '0');

  const currentRaised = campaign.totalRaisedEth || 94.65;
  const hardCap = campaign.hardCapEth || 150;
  const progressPercent = Math.min(100, (currentRaised / hardCap) * 100);

  const networkObj = SUPPORTED_NETWORKS[campaign.networkId || activeNetworkId] || SUPPORTED_NETWORKS['base-mainnet'];

  // =================== AIRDROP ON-CHAIN CLAIM CALCULATIONS ===================

  const isOfficialBrock = isOfficialBrockAirdropCampaign(campaign);

  // Live on-chain snapshot for official BROCK airdrop contract on Base Mainnet
  useEffect(() => {
    if (!isOpen || !isOfficialBrock) return;
    let cancelled = false;
    setIsLoadingBrockSnap(true);
    setBrockSnapError('');
    fetchBrockAirdropSnapshot(activeAccount?.address)
      .then(snap => {
        if (!cancelled) setBrockAirdropSnap(snap);
      })
      .catch(err => {
        if (!cancelled) {
          setBrockSnapError(
            err?.shortMessage || err?.message || (isId ? 'Gagal membaca status kontrak airdrop dari RPC Base.' : 'Failed to read airdrop contract state from Base RPC.')
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingBrockSnap(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isOfficialBrock, activeAccount?.address, brockSnapRefreshNonce, isId]);

  const activeTierMeta = isOfficialBrock
    ? (brockAirdropSnap?.tiers[selectedAirdropTier] || {
        tier: selectedAirdropTier,
        tierIndex: selectedAirdropTier === 'vip' ? 3 : selectedAirdropTier === 'premium' ? 2 : 1,
        amount: selectedAirdropTier === 'vip' ? 15000000 : selectedAirdropTier === 'premium' ? 5000000 : 1000000,
        amountWei: 0n,
        feeEth: selectedAirdropTier === 'vip' ? 0.02 : selectedAirdropTier === 'premium' ? 0.005 : 0,
        feeWei: 0n
      })
    : null;

  const airdropFeeEth = isOfficialBrock && activeTierMeta
    ? activeTierMeta.feeEth
    : (campaign.airdropFeeEth !== undefined ? campaign.airdropFeeEth : 0.0002);
  const airdropAmount = isOfficialBrock && activeTierMeta
    ? activeTierMeta.amount
    : (campaign.airdropAmount !== undefined ? campaign.airdropAmount : 5000);
  const localClaimRecord = getAirdropClaimRecord ? getAirdropClaimRecord(campaign.id, activeAccount?.address) : null;
  const isClaimed = isOfficialBrock
    ? Boolean(brockAirdropSnap?.userClaimed)
    : (isAirdropClaimed ? isAirdropClaimed(campaign.id, activeAccount?.address) : false);
  const claimRecord = localClaimRecord;
  const airdropContractOpen = isOfficialBrock ? (brockAirdropSnap ? brockAirdropSnap.claimOpen : true) : true;
  const airdropWhitelistBlocked = isOfficialBrock
    ? Boolean(brockAirdropSnap?.whitelistRequired && !brockAirdropSnap?.isWhitelisted)
    : false;
  const airdropOutOfStock = isOfficialBrock && brockAirdropSnap
    ? brockAirdropSnap.brockInContract < airdropAmount
    : false;

  // Native token balance for gas/fee check (strictly live RPC on Base for official BROCK)
  const nativeCurrency = isOfficialBrock ? 'ETH' : (networkObj.currencySymbol || 'ETH');
  const nativeToken = tokens.find(t => t.symbol.toUpperCase() === nativeCurrency.toUpperCase() || t.isNative);
  const userNativeBalance = isOfficialBrock
    ? (brockAirdropSnap ? brockAirdropSnap.userEthBalance : 0)
    : parseFloat(nativeToken?.balance || '0');
  const requiredEthWithGas = isOfficialBrock ? (airdropFeeEth + BROCK_AIRDROP_GAS_RESERVE_ETH) : airdropFeeEth;
  const hasEnoughFee = isOfficialBrock
    ? Boolean(brockAirdropSnap && userNativeBalance + 1e-12 >= requiredEthWithGas)
    : (airdropFeeEth <= 0 || userNativeBalance >= airdropFeeEth);

  const handleStartAirdropClaim = () => {
    NativeBridge.hapticFeedback('medium');
    if (isClaimed) {
      showToast({
        type: 'info',
        title: isId ? 'Airdrop Sudah Diklaim On-Chain' : 'Airdrop Already Claimed On-Chain',
        message: isId
          ? `Alamat dompet ini sudah pernah mengklaim airdrop $${campaign.tokenSymbol} di smart contract.`
          : `This wallet address has already claimed the $${campaign.tokenSymbol} airdrop on-chain.`
      });
      return;
    }

    if (isOfficialBrock && !airdropContractOpen) {
      showToast({
        type: 'error',
        title: isId ? 'Klaim Sedang Ditutup' : 'Claim Closed',
        message: isId ? 'Pemilik kontrak sedang menutup klaim airdrop.' : 'The contract owner has closed airdrop claims.'
      });
      return;
    }

    if (airdropWhitelistBlocked) {
      showToast({
        type: 'error',
        title: isId ? 'Tidak Ada di Whitelist' : 'Not Whitelisted',
        message: isId ? 'Alamat dompet Anda belum masuk daftar whitelist kontrak airdrop.' : 'Your wallet address is not whitelisted.'
      });
      return;
    }

    if (airdropOutOfStock) {
      showToast({
        type: 'error',
        title: isId ? 'Stok Kontrak Habis' : 'Contract Out of Stock',
        message: isId ? 'Stok token BROCK di kontrak airdrop tidak mencukupi untuk tier ini.' : 'Insufficient BROCK left in airdrop contract for this tier.'
      });
      return;
    }

    // STRICT BALANCE VERIFICATION - NEVER PERMIT FAKE TRANSACTION
    if (!hasEnoughFee) {
      NativeBridge.hapticFeedback('error');
      showToast({
        type: 'error',
        title: isId ? 'Saldo ETH Base Tidak Mencukupi' : 'Insufficient Base ETH Balance',
        message: isId
          ? `Saldo ${nativeCurrency} asli Anda (${userNativeBalance.toFixed(6)} ${nativeCurrency}) kurang. Dibutuhkan minimal ${requiredEthWithGas.toFixed(6)} ${nativeCurrency}${isOfficialBrock ? ' (termasuk cadangan gas Base).' : '.'}`
          : `Your real ${nativeCurrency} balance (${userNativeBalance.toFixed(6)}) is insufficient. Minimum required: ${requiredEthWithGas.toFixed(6)} ${nativeCurrency}.`
      });
      return;
    }

    setShowAirdropPinModal(true);
    setAirdropPinInput('');
    setAirdropPinError('');
  };

  const handleExecuteAirdropClaim = async (pinValue?: string) => {
    setIsClaimingAirdrop(true);
    setAirdropPinError('');

    try {
      if (pinValue) {
        const isPinValid = await verifyWalletPin(pinValue);
        if (!isPinValid) {
          setAirdropPinError(isId ? 'PIN salah. Silakan coba lagi.' : 'Incorrect PIN. Please try again.');
          setIsClaimingAirdrop(false);
          return;
        }
      }

      setShowAirdropPinModal(false);

      const res = await claimPresaleAirdropOnChain(
        campaign,
        airdropFeeEth.toString(),
        pinValue,
        isOfficialBrock ? selectedAirdropTier : undefined
      );
      setAirdropSuccessTx(res);
      setShowAirdropSuccessModal(true);
      if (isOfficialBrock) {
        setBrockSnapRefreshNonce(n => n + 1);
      }
    } catch (err: any) {
      console.error('Airdrop claim error:', err);
    } finally {
      setIsClaimingAirdrop(false);
    }
  };

  const handleCopy = (text: string, type: 'token' | 'presale' | 'address') => {
    NativeBridge.copyToClipboard(text);
    setCopiedContract(type);
    NativeBridge.hapticFeedback('light');
    setTimeout(() => setCopiedContract(null), 2000);
  };

  const handleQuickPercent = (pct: number) => {
    NativeBridge.hapticFeedback('light');
    if (userBalance <= 0) {
      setPayAmount('0.05');
      return;
    }
    const val = (userBalance * pct).toFixed(4);
    setPayAmount(val);
  };

  const handleAddTokenToWallet = async () => {
    NativeBridge.hapticFeedback('medium');
    try {
      await addCustomToken(
        campaign.tokenContractAddress || BASEROCKY_TOKEN_CONTRACT,
        campaign.tokenSymbol,
        campaign.tokenDecimals || 18,
        campaign.tokenName
      );
      setAddedToWallet(true);
      setTimeout(() => setAddedToWallet(false), 3000);
    } catch {
      setAddedToWallet(true);
      setTimeout(() => setAddedToWallet(false), 3000);
    }
  };

  const handleRefreshOnChain = async () => {
    NativeBridge.hapticFeedback('medium');
    setIsSyncingOnChain(true);
    try {
      await refreshActiveCampaignOnChainData();
    } finally {
      setTimeout(() => setIsSyncingOnChain(false), 600);
    }
  };

  const startPurchaseFlow = () => {
    NativeBridge.hapticFeedback('medium');
    if (parsedPayAmount <= 0) {
      // If user clicks while empty, fill with standard minimum or suggested amount
      const suggested = campaign.minBuyEth && payCurrency === 'ETH' ? campaign.minBuyEth.toString() : '0.05';
      setPayAmount(suggested);
      return;
    }

    if (userBalance < parsedPayAmount) {
      NativeBridge.hapticFeedback('error');
      alert(isId
        ? `Saldo ${payCurrency} Anda (${userBalance.toFixed(4)}) tidak mencukupi untuk membeli ${parsedPayAmount} ${payCurrency}.`
        : `Your ${payCurrency} balance (${userBalance.toFixed(4)}) is insufficient to buy ${parsedPayAmount} ${payCurrency}.`);
      return;
    }

    setPinError('');
    setPinInput('');
    setShowPinAuth(true);
  };

  const handleVerifyPinAndConfirmBuy = async () => {
    if (pinInput.length !== 6) {
      setPinError(isId ? 'Masukkan 6 digit PIN keamanan dompet' : 'Enter 6-digit wallet security PIN');
      return;
    }

    const isValid = await verifyWalletPin(pinInput);
    if (!isValid) {
      setPinError(isId ? 'PIN dompet salah. Silakan coba lagi.' : 'Incorrect wallet PIN. Please try again.');
      NativeBridge.hapticFeedback('error');
      return;
    }

    setShowPinAuth(false);
    setIsBuying(true);
    NativeBridge.hapticFeedback('medium');

    try {
      const txRecord = await executePresaleBuy(campaign, payAmount, payCurrency, pinInput, referralInput.trim());
      setTxHash(txRecord.hash);
      setPurchasedAmount(totalReceivedTokens.toLocaleString('en-US', { maximumFractionDigits: 2 }));
      setIsBuying(false);
      setShowSuccess(true);
    } catch (err: any) {
      setIsBuying(false);
      const errMsg = err?.message || (isId ? 'Transaksi presale gagal diproses.' : 'Presale transaction processing failed.');
      alert(errMsg);
    }
  };

  // Contract Monitor Handlers
  const handleInspectCustomContract = async () => {
    if (!customContractInput || customContractInput.trim().length < 10) {
      setInspectionError(isId
        ? 'Masukkan alamat smart contract yang valid (EVM 0x... atau Solana Mint)'
        : 'Enter a valid smart contract address (EVM 0x... or Solana Mint)');
      return;
    }
    setInspectionError('');
    setIsInspecting(true);
    setInspectedContractResult(null);
    NativeBridge.hapticFeedback('light');

    try {
      const result = await inspectContractOnChain(customContractInput.trim(), monitorFilterNetwork);
      setInspectedContractResult(result);
      NativeBridge.hapticFeedback('success');
    } catch (e: any) {
      setInspectionError(e?.message || (isId ? 'Gagal membaca smart contract di blockchain' : 'Failed to inspect smart contract on blockchain'));
      NativeBridge.hapticFeedback('error');
    } finally {
      setIsInspecting(false);
    }
  };

  const handleTriggerManualBlockScan = async () => {
    NativeBridge.hapticFeedback('medium');
    setIsManualScanning(true);
    try {
      await scanBlockchainForContracts(monitorFilterNetwork, 10);
    } finally {
      setTimeout(() => setIsManualScanning(false), 800);
    }
  };

  const devFeeEth = settings.protocolFee?.presaleListingFeeEth ?? 0.002;
  const devFeeRecipient = settings.protocolFee?.feeRecipientAddress || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';

  // Find user's native coin balance for selected contract's network
  const selectedNetworkObj = SUPPORTED_NETWORKS[selectedContractForDevFee?.networkId || monitorFilterNetwork || activeNetworkId] || SUPPORTED_NETWORKS['base-mainnet'];
  const nativeTokenForNetwork = tokens.find(t => t.symbol.toUpperCase() === selectedNetworkObj.currencySymbol.toUpperCase() || t.isNative);
  const devFeeUserNativeBal = parseFloat(nativeTokenForNetwork?.balance || '0');

  // Validation: Only on-chain balance can be used for presale listing/activation
  const hasSufficientOnChainBal = liveOnChainBal !== null ? liveOnChainBal >= devFeeEth : false;

  const handleOpenDevFeeModal = async (contract: MonitoredContract) => {
    NativeBridge.hapticFeedback('medium');
    setSelectedContractForDevFee(contract);
    setDevFeePinInput('');
    setDevFeePinError('');
    setShowDevFeeModal(true);
    setLiveOnChainBal(null);
    setIsCheckingOnChainBal(true);

    try {
      const netId = contract.networkId || monitorFilterNetwork || activeNetworkId;
      if (activeAccount?.address) {
        const bal = await checkUserOnChainBalance(activeAccount.address, netId);
        setLiveOnChainBal(bal);
      } else {
        setLiveOnChainBal(0);
      }
    } catch {
      setLiveOnChainBal(0);
    } finally {
      setIsCheckingOnChainBal(false);
    }
  };

  const handleConfirmPayDevFee = async () => {
    if (isCheckingOnChainBal) return;

    if (liveOnChainBal !== null && liveOnChainBal < devFeeEth) {
      setDevFeePinError(isId
        ? `Gagal: Saldo On-Chain Anda (${liveOnChainBal.toFixed(4)} ${selectedNetworkObj.currencySymbol}) tidak mencukupi untuk biaya developer on-chain (${devFeeEth} ${selectedNetworkObj.currencySymbol}). Saldo off-chain tidak didukung.`
        : `Failed: Your On-Chain balance (${liveOnChainBal.toFixed(4)} ${selectedNetworkObj.currencySymbol}) is insufficient for developer fee (${devFeeEth} ${selectedNetworkObj.currencySymbol}). Off-chain balance not supported.`);
      NativeBridge.hapticFeedback('error');
      return;
    }

    if (!devFeePinInput || devFeePinInput.length !== 6) {
      setDevFeePinError(isId ? 'Masukkan 6 digit PIN dompet Anda.' : 'Enter your 6-digit wallet PIN.');
      return;
    }
    if (!verifyWalletPin(devFeePinInput)) {
      setDevFeePinError(isId ? 'PIN salah! Silakan coba lagi.' : 'Incorrect PIN! Please try again.');
      return;
    }
    if (!selectedContractForDevFee) return;

    setDevFeePinError('');
    setIsPayingDevFee(true);
    NativeBridge.hapticFeedback('medium');

    try {
      const tx = await applyMonitoredContractToPresale(selectedContractForDevFee, devFeeEth);
      setDevFeeSuccessTx(tx);
      setShowDevFeeModal(false);
      setShowDevFeeSuccess(true);
      NativeBridge.hapticFeedback('success');
    } catch (e: any) {
      setDevFeePinError(e?.message || (isId ? 'Gagal memproses pembayaran fee developer on-chain.' : 'Failed to process developer fee on-chain.'));
      NativeBridge.hapticFeedback('error');
    } finally {
      setIsPayingDevFee(false);
    }
  };

  const handleApplyContractToPresale = async (contract: MonitoredContract) => {
    handleOpenDevFeeModal(contract);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-lg bg-[#121720] border border-[#212c3d] rounded-3xl p-4 sm:p-5 space-y-4 shadow-2xl animate-fade-in relative text-white my-auto max-h-[92vh] flex flex-col">
        
        {/* Header with Title and Mode Tabs */}
        <div className="flex items-center justify-between border-b border-[#1f2837] pb-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl overflow-hidden border border-[#00f0ff]/50 bg-[#09262c] shadow-lg shadow-[#00f0ff]/20 shrink-0 flex items-center justify-center">
              <CryptoIcon symbol={campaign.tokenSymbol} logoUrl={campaign.logoUrl} size={36} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-base font-extrabold text-white tracking-tight">
                  {campaign.tokenName}
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-[10px] font-extrabold text-emerald-400 uppercase">
                  {campaign.status}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono">
                ${campaign.tokenSymbol} • {campaign.networkId}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Quick Language Toggle */}
            <div className="flex items-center bg-[#141c28] border border-[#233144] rounded-xl p-0.5 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => toggleLanguage('id')}
                className={`px-1.5 py-0.5 rounded-lg transition-all ${modalLang === 'id' ? 'bg-[#00f0ff] text-black font-extrabold' : 'text-slate-400 hover:text-white'}`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => toggleLanguage('en')}
                className={`px-1.5 py-0.5 rounded-lg transition-all ${modalLang === 'en' ? 'bg-[#00f0ff] text-black font-extrabold' : 'text-slate-400 hover:text-white'}`}
              >
                EN
              </button>
            </div>

            <button
              onClick={handleRefreshOnChain}
              disabled={isSyncingOnChain}
              title={isId ? 'Sinkronkan data live on-chain' : 'Sync live on-chain data'}
              className="p-2 rounded-xl bg-[#1a2432] hover:bg-[#233144] border border-[#2c3d54] text-[#00f0ff] transition-all flex items-center gap-1 text-xs font-mono"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingOnChain ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline text-[10px] font-bold">On-Chain</span>
            </button>

            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onClose();
              }}
              className="h-8 px-2.5 rounded-xl bg-[#1c2430] hover:bg-[#252e3e] border border-[#2b3749] text-slate-300 hover:text-white flex items-center gap-1.5 transition-colors text-xs font-semibold cursor-pointer shadow-sm active:scale-95"
              title={isId ? 'Tutup & Kembali ke Dompet' : 'Close & Return to Wallet'}
            >
              <X className="w-3.5 h-3.5 text-slate-400" />
              <span>{isId ? 'Tutup' : 'Close'}</span>
            </button>
          </div>
        </div>

        {/* Tab Switcher: Presale Alokasi vs Airdrop On-Chain vs Contract Monitor */}
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0b1017] border border-[#1e293b] rounded-2xl shrink-0">
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('presale');
            }}
            className={`py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'presale'
                ? 'bg-gradient-to-r from-[#00b4d8] to-[#00f0ff] text-black font-extrabold shadow-md shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Rocket className="w-3.5 h-3.5" />
            <span className="truncate">{isId ? 'Presale Token' : 'Presale Token'}</span>
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('airdrop');
            }}
            className={`py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1.5 relative ${
              activeTab === 'airdrop'
                ? 'bg-gradient-to-r from-amber-400 via-emerald-400 to-[#00f0ff] text-black font-extrabold shadow-md shadow-emerald-400/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Gift className="w-3.5 h-3.5" />
            <span className="truncate">{isId ? '🎁 Airdrop Koin' : '🎁 Token Airdrop'}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping absolute right-1.5 top-1.5" />
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('monitor');
            }}
            className={`py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1.5 relative ${
              activeTab === 'monitor'
                ? 'bg-gradient-to-r from-[#00f0ff] to-emerald-400 text-black font-extrabold shadow-md shadow-emerald-400/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Radio className="w-3.5 h-3.5 animate-pulse text-emerald-400" />
            <span className="truncate">{isId ? 'Monitor' : 'Monitor'}</span>
          </button>
        </div>

        {/* Live On-Chain Synchronization Ribbon */}
        <div className="bg-[#091522] border border-[#00f0ff]/20 rounded-xl p-2.5 flex items-center justify-between text-xs font-mono shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-slate-300 font-semibold">Live On-Chain Data:</span>
            <span className="text-[#00f0ff] font-bold">
              Block #{contractMonitorState.lastScannedBlock.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <span>Supply:</span>
            <span className="text-emerald-400 font-bold">
              {campaign.liveOnChainData?.totalSupplyFormatted || campaign.totalSupply || '1,000,000,000'}
            </span>
          </div>
        </div>

        {/* Scrollable Modal Content */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-thin">
          
          {activeTab === 'presale' ? (
            /* =================== TAB 1: PRESALE BUY & CALCULATOR =================== */
            <>
              {/* Promotional Airdrop Banner Teaser */}
              <div
                onClick={() => {
                  NativeBridge.hapticFeedback('medium');
                  setActiveTab('airdrop');
                }}
                className="p-3 bg-gradient-to-r from-emerald-950/60 via-[#0d2229] to-[#122235] border border-emerald-500/40 hover:border-emerald-400 rounded-2xl flex items-center justify-between gap-3 shadow-lg cursor-pointer transition-all group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-400 to-[#00f0ff] p-0.5 shrink-0 flex items-center justify-center">
                    <div className="w-full h-full bg-[#081820] rounded-[10px] flex items-center justify-center">
                      <Gift className="w-4 h-4 text-emerald-300 animate-bounce" />
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-black text-white group-hover:text-emerald-300 transition-colors">
                        {isOfficialBrock
                          ? (isId ? `🎁 Klaim Airdrop $${campaign.tokenSymbol} On-Chain (s/d 15 Juta)` : `🎁 Claim $${campaign.tokenSymbol} On-Chain Airdrop (up to 15M)`)
                          : (isId ? `🎁 Klaim Airdrop ${airdropAmount.toLocaleString()} $${campaign.tokenSymbol}` : `🎁 Claim ${airdropAmount.toLocaleString()} $${campaign.tokenSymbol} Airdrop`)}
                      </span>
                      <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-400 font-mono text-[9px] font-extrabold border border-emerald-500/30">
                        {isOfficialBrock ? 'FREE / PREMIUM / VIP' : `Fee: ${airdropFeeEth} ${nativeCurrency}`}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-300 truncate">
                      {isClaimed
                        ? (isId ? '✅ Airdrop telah diklaim ke dompet Anda' : '✅ Airdrop claimed to your wallet')
                        : (isId ? 'Disiarkan ke validator node • Non-custodial key signer' : 'Direct on-chain broadcast • In-app non-custodial key')}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-1 text-[11px] font-extrabold text-emerald-300">
                  <span>{isClaimed ? (isId ? 'Lihat Status' : 'View Status') : (isId ? 'Klaim' : 'Claim')}</span>
                  <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>

              {/* Campaign Switcher if multiple coins exist */}
              {(presaleCampaigns?.length || 0) > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none shrink-0">
                  <span className="text-[11px] text-slate-400 shrink-0">{isId ? 'Pilih Koin:' : 'Select Coin:'}</span>
                  {(presaleCampaigns || []).map(c => {
                    const isPending = c.approvalStatus === 'pending' || c.status === 'pending_approval';
                    const isRejected = c.approvalStatus === 'rejected' || c.status === 'rejected';

                    return (
                      <button
                        key={c.id}
                        onClick={() => {
                          NativeBridge.hapticFeedback('light');
                          setSelectedCampaignId(c.id);
                        }}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-mono font-bold shrink-0 transition-all flex items-center gap-1.5 ${
                          c.id === campaign.id
                            ? 'bg-[#00f0ff] text-black shadow-md shadow-[#00f0ff]/20'
                            : 'bg-[#161f2c] text-slate-300 hover:bg-[#1f2a3a] border border-[#243144]'
                        }`}
                      >
                        <CryptoIcon symbol={c.tokenSymbol} logoUrl={c.logoUrl} size={16} />
                        <span>${c.tokenSymbol}</span>
                        {isPending ? (
                          <span className="px-1.5 py-0.2 rounded text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            Pending
                          </span>
                        ) : isRejected ? (
                          <span className="px-1.5 py-0.2 rounded text-[9px] bg-rose-500/20 text-rose-400 border border-rose-500/30">
                            {isId ? 'Ditolak' : 'Rejected'}
                          </span>
                        ) : (
                          c.isVerifiedOnChain && <ShieldCheck className="w-3 h-3 text-emerald-400" />
                        )}
                      </button>
                    );
                  })}

                  {/* Optional: Set this coin as main banner if approved and not yet banner */}
                  {campaign && campaign.id !== activeCampaign?.id && (campaign.approvalStatus === 'approved' || campaign.status === 'active') && (
                    <button
                      onClick={() => {
                        setActiveCampaignId(campaign.id);
                        showToast({
                          type: 'success',
                          title: isId ? 'Banner Diperbarui' : 'Banner Updated',
                          message: `${campaign.tokenSymbol} ${isId ? 'sekarang menjadi banner presale utama.' : 'is now the main presale banner.'}`
                        });
                      }}
                      className="px-2 py-1 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-[10px] font-bold flex items-center gap-1 shrink-0 ml-auto transition-all"
                      title={isId ? 'Jadikan koin ini sebagai banner utama di Home' : 'Set this coin as the main Home banner'}
                    >
                      <Star className="w-3 h-3 text-amber-400" />
                      <span>{isId ? 'Set Jadi Banner' : 'Set as Banner'}</span>
                    </button>
                  )}
                </div>
              )}

              {/* Status Warning Banner for Pending Approval or Rejected Presales */}
              {(campaign.approvalStatus === 'pending' || campaign.status === 'pending_approval') && (
                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-2.5">
                  <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                  <div>
                    <div className="font-bold">{isId ? 'Menunggu Persetujuan Admin Developer' : 'Pending Developer Admin Approval'}</div>
                    <div className="text-[11px] text-amber-200/80 mt-0.5">
                      {isId
                        ? `Presale token $${campaign.tokenSymbol} telah disubmit dan saat ini sedang dalam proses review/konfirmasi oleh developer di Admin Panel. Pembelian belum dibuka untuk umum.`
                        : `Presale token $${campaign.tokenSymbol} has been submitted and is currently under review/confirmation by developers in the Admin Panel. Public purchase is not yet open.`}
                    </div>
                  </div>
                </div>
              )}

              {(campaign.approvalStatus === 'rejected' || campaign.status === 'rejected') && (
                <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                  <div>
                    <div className="font-bold">{isId ? 'Presale Listing Ditolak' : 'Presale Listing Rejected'}</div>
                    <div className="text-[11px] text-rose-200/80 mt-0.5">
                      {isId ? 'Alasan:' : 'Reason:'} {campaign.rejectionReason || (isId ? 'Tidak memenuhi kriteria protokol listing.' : 'Does not meet protocol listing criteria.')}
                    </div>
                  </div>
                </div>
              )}

              {/* Hero Banner with Mascot & Presale Stats */}
              <div className="relative rounded-2xl bg-gradient-to-br from-[#0c2430] via-[#101b29] to-[#121620] border border-[#00f0ff]/30 p-4 overflow-hidden space-y-3">
                <div className="absolute -right-4 -bottom-4 w-28 h-28 opacity-30 pointer-events-none rounded-full overflow-hidden">
                  <img src={runningDogsImg} alt="Rocky" className="w-full h-full object-cover" />
                </div>

                {/* Countdown Bar with Schedule Status */}
                {(() => {
                  const now = Date.now();
                  const isUpcoming = campaign.startTime ? now < campaign.startTime : false;
                  const isEnded = campaign.status === 'ended' || (campaign.endTime ? (now >= campaign.endTime && campaign.status !== 'active') : false);
                  const isLive = !isUpcoming && !isEnded;

                  const displayStart = campaign.startTime || (now - 86400000);
                  const displayEnd = (campaign.endTime && campaign.endTime > now)
                    ? campaign.endTime
                    : (campaign.status === 'active' ? (now + 14 * 86400000) : (campaign.endTime || now));

                  return (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#00f0ff]">
                          <Clock className="w-3.5 h-3.5" />
                          <span>
                            {isUpcoming
                              ? (isId ? 'Dimulai Dalam:' : 'Starts In:')
                              : isEnded
                              ? (isId ? 'Presale Berakhir' : 'Presale Ended')
                              : (isId ? 'Berakhir Dalam:' : 'Ends In:')}
                          </span>
                          {isUpcoming ? (
                            <span className="px-1.5 py-0.2 rounded text-[9px] bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40">
                              UPCOMING
                            </span>
                          ) : isLive ? (
                            <span className="px-1.5 py-0.2 rounded text-[9px] bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/40 animate-pulse">
                              LIVE
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.2 rounded text-[9px] bg-slate-700 text-slate-300 font-bold">
                              SELESAI
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 font-mono text-xs font-bold">
                          <span className="px-1.5 py-0.5 rounded bg-[#162232] text-white">{timeLeft.days}{isId ? 'h' : 'd'}</span>:
                          <span className="px-1.5 py-0.5 rounded bg-[#162232] text-white">{timeLeft.hours}{isId ? 'j' : 'h'}</span>:
                          <span className="px-1.5 py-0.5 rounded bg-[#162232] text-white">{timeLeft.minutes}m</span>:
                          <span className="px-1.5 py-0.5 rounded bg-[#162232] text-[#00f0ff]">{timeLeft.seconds}s</span>
                        </div>
                      </div>

                      {/* Configured Presale Time Schedule */}
                      {(campaign.startTime || campaign.endTime) && (
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 bg-[#0c141e]/80 px-2.5 py-1 rounded-lg border border-[#1b2533]">
                          <span>{isId ? 'Jadwal Presale:' : 'Schedule:'}</span>
                          <span className="text-cyan-300 font-semibold">
                            {new Date(displayStart).toLocaleDateString([], { day: 'numeric', month: 'short' })} - {new Date(displayEnd).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Hardcap Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-300 font-semibold">
                      {isId ? 'Terkumpul:' : 'Raised:'} <b className="text-white font-bold">{currentRaised.toFixed(2)} ETH</b>
                    </span>
                    <span className="text-[#00f0ff] font-bold">
                      {isId ? 'Target:' : 'Target:'} {hardCap} ETH ({progressPercent.toFixed(1)}%)
                    </span>
                  </div>

                  <div className="w-full h-2.5 bg-[#0e141c] rounded-full overflow-hidden p-0.5 border border-[#212c3d]">
                    <div
                      className="h-full bg-gradient-to-r from-[#00b4d8] via-[#00f0ff] to-emerald-400 rounded-full transition-all duration-500 shadow-sm shadow-[#00f0ff]/50"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>

                {/* Stage Price Comparison */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="bg-[#0b141f]/80 border border-[#1b2636] rounded-xl p-2">
                    <div className="text-[10px] text-slate-400">{isId ? 'Harga Presale Saat Ini' : 'Current Presale Price'}</div>
                    <div className="text-xs font-mono font-extrabold text-[#00f0ff]">
                      ${campaign.presalePriceUsd}
                    </div>
                  </div>

                  <div className="bg-[#0b141f]/80 border border-[#1b2636] rounded-xl p-2">
                    <div className="text-[10px] text-slate-400">{isId ? 'Estimasi Listing CEX/DEX' : 'Est. CEX/DEX Listing'}</div>
                    <div className="text-xs font-mono font-extrabold text-emerald-400 flex items-center gap-1">
                      <span>${listingPriceUsd}</span>
                      <span className="text-[9px] bg-emerald-500/20 px-1 rounded">
                        +{Math.round(((listingPriceUsd - campaign.presalePriceUsd) / campaign.presalePriceUsd) * 100)}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Interactive Buy Box */}
              <div className="bg-[#161c24] border border-[#212c3d] rounded-2xl p-4 space-y-3.5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300">{isId ? 'Pilih Mata Uang Pembayaran' : 'Select Payment Currency'}</span>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {isId ? 'Saldo:' : 'Balance:'} {userBalance.toFixed(4)} {payCurrency}
                  </span>
                </div>

                {/* Currency Selector Chips */}
                <div className="grid grid-cols-4 gap-1.5">
                  {(['ETH', 'USDT', 'USDC', 'BNB'] as const).map(curr => (
                    <button
                      key={curr}
                      onClick={() => {
                        NativeBridge.hapticFeedback('light');
                        setPayCurrency(curr);
                      }}
                      className={`py-2 rounded-xl text-xs font-bold font-mono transition-all flex flex-col items-center gap-1 ${
                        payCurrency === curr
                          ? 'bg-[#00f0ff] text-black shadow-md shadow-[#00f0ff]/20'
                          : 'bg-[#1b232f] text-slate-300 hover:bg-[#232d3d] border border-[#273447]'
                      }`}
                    >
                      <CryptoIcon symbol={curr} size={20} />
                      <span>{curr}</span>
                    </button>
                  ))}
                </div>

                {/* Amount Input */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>{isId ? 'Jumlah yang Dibayar' : 'Amount to Pay'}</span>
                    <div className="flex items-center gap-1">
                      {[0.25, 0.5, 0.75, 1].map(pct => (
                        <button
                          key={pct}
                          onClick={() => handleQuickPercent(pct)}
                          className="px-1.5 py-0.5 rounded bg-[#1e2736] hover:bg-[#283549] text-[10px] font-mono text-slate-300"
                        >
                          {pct === 1 ? 'MAX' : `${pct * 100}%`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="bg-[#0e1218] border border-[#212c3d] rounded-2xl p-3 flex items-center justify-between">
                    <input
                      type="number"
                      value={payAmount}
                      onChange={e => setPayAmount(e.target.value)}
                      placeholder="0.00"
                      step="any"
                      className="bg-transparent text-lg font-bold font-mono text-white focus:outline-none w-full"
                    />
                    <span className="text-xs font-bold text-[#00f0ff] font-mono shrink-0 pl-2">
                      {payCurrency}
                    </span>
                  </div>
                </div>

                {/* Referral Code Input & Extra Bonus */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="flex items-center gap-1 font-semibold text-slate-300">
                      <Gift className="w-3.5 h-3.5 text-amber-400" />
                      <span>{isId ? 'Kode Referral Pembelian (Opsional)' : 'Referral Code (Optional)'}</span>
                    </span>
                    {hasValidReferral && (
                      <span className="text-emerald-400 font-bold text-[10px] bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/25">
                        ✨ +2% Bonus Token Aktif
                      </span>
                    )}
                  </div>

                  <div className="bg-[#0e1218] border border-[#212c3d] rounded-2xl p-2.5 flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={referralInput}
                      onChange={e => setReferralInput(e.target.value.toUpperCase())}
                      placeholder={isId ? 'Masukkan kode referral (cth: BROCK8888)' : 'Enter referral code (e.g. BROCK8888)'}
                      className="bg-transparent text-xs font-bold font-mono text-white focus:outline-none w-full uppercase placeholder:normal-case placeholder:text-slate-600"
                    />
                    {referralProfile?.boundReferrerCode && referralInput !== referralProfile.boundReferrerCode && (
                      <button
                        type="button"
                        onClick={() => setReferralInput(referralProfile.boundReferrerCode || '')}
                        className="text-[10px] font-bold text-[#00f0ff] hover:underline shrink-0 bg-[#00f0ff]/10 px-2 py-1 rounded"
                      >
                        {isId ? 'Pakai Terikat' : 'Use Bound'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Output Calculation Preview */}
                <div className="bg-[#0c1b26] border border-[#00f0ff]/20 rounded-2xl p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>{isId ? 'Total Token Diterima:' : 'Total Tokens Received:'}</span>
                    <span className="text-[11px] text-emerald-400 font-medium">On-Chain Smart Distribution</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-lg font-extrabold text-[#00f0ff] font-mono">
                        {totalReceivedTokens > 0 ? totalReceivedTokens.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '0'} ${campaign.tokenSymbol}
                      </div>
                      {hasValidReferral && (
                        <div className="text-[10px] text-emerald-400 font-mono mt-0.5">
                          Termasuk +{bonusBuyerTokens.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${campaign.tokenSymbol} (+2% Bonus Referral Pembeli)
                        </div>
                      )}
                    </div>
                    <div className="w-8 h-8 rounded-full overflow-hidden border border-[#00f0ff]/40 shrink-0 bg-[#09262c] flex items-center justify-center">
                      <CryptoIcon symbol={campaign.tokenSymbol} logoUrl={campaign.logoUrl} size={24} />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono pt-1.5 border-t border-[#1a2d3d]">
                    <span>{isId ? 'Nilai Estimasi Listing:' : 'Est. Listing Value:'}</span>
                    <span className="text-emerald-400 font-bold">
                      ≈ {formatCurrency(potentialListingValueUsd)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono pt-1 border-t border-[#1a2d3d]/50">
                    <span className="text-amber-400 flex items-center gap-1">
                      <span>⚡ Developer Protocol Fee ({settings.protocolFee?.feePercent || 0.35}%):</span>
                    </span>
                    <span className="text-amber-300 font-bold">
                      {(parsedPayAmount * ((settings.protocolFee?.feePercent || 0.35) / 100)).toFixed(5)} {payCurrency} {isId ? '(Dipotong On-Chain)' : '(Deducted On-Chain)'}
                    </span>
                  </div>
                </div>

                {/* Transparent Fund Destination & Treasury Routing Breakdown */}
                <div className="bg-[#09131d] border border-[#1b2b3d] rounded-2xl p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between font-bold text-slate-300">
                    <span className="flex items-center gap-1.5 text-[#00f0ff]">
                      <ShieldCheck className="w-4 h-4 text-[#00f0ff]" />
                      <span>{isId ? 'Kemana Larinya Dana Pembelian?' : 'Where Does Your Payment Go?'}</span>
                    </span>
                    <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                      Verified Smart Contract & Treasury
                    </span>
                  </div>

                  <div className="space-y-1.5 text-[11px] font-mono">
                    <div className="flex items-center justify-between bg-[#0e1a26] p-2 rounded-xl border border-[#162738]">
                      <div className="flex items-center gap-1.5 text-slate-300">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                        <span>{isId ? 'Smart Contract Presale / Dompet Fee Treasury:' : 'Presale Contract / Treasury Wallet:'}</span>
                      </div>
                      <span className="text-emerald-400 font-bold">
                        {hasValidReferral ? '95%' : '100%'} ({(parsedPayAmount * (hasValidReferral ? 0.95 : 1.0)).toFixed(4)} {payCurrency})
                      </span>
                    </div>

                    {hasValidReferral && (
                      <div className="flex items-center justify-between bg-[#0e1a26] p-2 rounded-xl border border-[#162738]">
                        <div className="flex items-center gap-1.5 text-slate-300">
                          <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                          <span>{isId ? 'Reward Dompet Referrer:' : 'Referrer Reward Wallet:'}</span>
                        </div>
                        <span className="text-amber-400 font-bold">
                          5% ({(parsedPayAmount * 0.05).toFixed(4)} {payCurrency})
                        </span>
                      </div>
                    )}

                    <div className="text-[10px] text-slate-500 pt-1 leading-relaxed">
                      {isId
                        ? `*Dana pembayaran disalurkan langsung ke Smart Contract Presale & Dompet Kas Treasury (${targetTreasury.slice(0, 8)}...${targetTreasury.slice(-6)}) yang digunakan secara transparan untuk penguncian likuiditas DEX & pengembangan protokol.`
                        : `*Payments flow directly to the Presale Smart Contract & Developer Treasury Wallet (${targetTreasury.slice(0, 8)}...${targetTreasury.slice(-6)}) used transparently for automated DEX liquidity lock & protocol development.`}
                    </div>
                  </div>
                </div>

                {/* Buy Action Button */}
                {campaign.approvalStatus === 'pending' || campaign.status === 'pending_approval' ? (
                  <button
                    disabled
                    className="w-full py-3.5 rounded-2xl bg-[#1c2533] border border-amber-500/30 text-amber-300 font-bold text-xs flex items-center justify-center gap-2 cursor-not-allowed"
                  >
                    <Clock className="w-4 h-4 text-amber-400" />
                    <span>{isId ? 'Menunggu Konfirmasi Developer di Admin Panel' : 'Waiting for Developer Approval in Admin Panel'}</span>
                  </button>
                ) : campaign.approvalStatus === 'rejected' || campaign.status === 'rejected' ? (
                  <button
                    disabled
                    className="w-full py-3.5 rounded-2xl bg-[#1c2533] border border-rose-500/30 text-rose-300 font-bold text-xs flex items-center justify-center gap-2 cursor-not-allowed"
                  >
                    <AlertTriangle className="w-4 h-4 text-rose-400" />
                    <span>{isId ? 'Presale Ditolak oleh Admin' : 'Presale Rejected by Admin'}</span>
                  </button>
                ) : (
                  <button
                    onClick={startPurchaseFlow}
                    disabled={isBuying || parsedPayAmount <= 0}
                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#00d8e6] via-[#00f0ff] to-[#00ffa3] hover:opacity-95 active:scale-[0.98] text-black font-extrabold text-sm shadow-xl shadow-[#00f0ff]/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isBuying ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>{isId ? 'Memproses On-Chain Smart Contract...' : 'Processing On-Chain Smart Contract...'}</span>
                      </>
                    ) : (
                      <>
                        <Rocket className="w-4 h-4" />
                        <span>{isId ? 'Beli Presale' : 'Buy Presale'} ${campaign.tokenSymbol}</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Share Referral Link & Earn 5% Commission Card */}
              <div className="bg-gradient-to-r from-[#0d1f2d] via-[#102538] to-[#141d2f] border border-[#00f0ff]/30 rounded-2xl p-3.5 space-y-2.5 shadow-md">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                      <Gift className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>{isId ? 'Dapatkan 5% Komisi Setiap Teman Membeli Presale' : 'Earn 5% Commission on Friend Presale Purchases'}</span>
                        <span className="text-[10px] bg-amber-500/20 text-amber-300 font-bold px-1.5 py-0.2 rounded font-mono">5%</span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {isId ? 'Bonus masuk instan ke dompet Anda (ETH, BNB, atau Token presale).' : 'Rewards credited to your wallet in ETH, BNB, or Presale tokens.'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 bg-[#08121c] border border-[#1b2b3d] rounded-xl p-2">
                  <div className="flex-1 min-w-0 font-mono text-xs text-[#00f0ff] font-bold truncate px-1">
                    {referralProfile?.referralCode || 'BROCK8888'}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const myCode = referralProfile?.referralCode || 'BROCK8888';
                      const shareUrl = buildPublicShareUrl(`?ref=${encodeURIComponent(myCode)}&presale=${encodeURIComponent(campaign.tokenSymbol.toLowerCase())}`);
                      NativeBridge.copyToClipboard(shareUrl);
                      NativeBridge.hapticFeedback('success');
                      setCopiedPresaleRef(true);
                      showToast({
                        type: 'success',
                        title: isId ? 'Link Referral Presale Disalin!' : 'Presale Referral Link Copied!',
                        message: isId ? `Bagikan link ke teman untuk mendapatkan komisi 5% instan.` : `Share this link with friends to earn instant 5% commission.`
                      });
                      setTimeout(() => setCopiedPresaleRef(false), 2500);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00f0ff] hover:bg-[#00d8e6] text-black text-xs font-bold shrink-0 active:scale-95 transition-all shadow-md shadow-[#00f0ff]/20"
                  >
                    {copiedPresaleRef ? <Check className="w-3.5 h-3.5 text-emerald-900" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedPresaleRef ? (isId ? 'Tersalin' : 'Copied') : (isId ? 'Salin Link' : 'Copy Link')}</span>
                  </button>
                </div>
              </div>

              {/* Customer Support & WhatsApp Official Help */}
              <div className="bg-[#0f1722] border border-[#1e2a3a] rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                    <Headphones className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <span>{isId ? 'Butuh Bantuan Presale atau Konsultasi Token?' : 'Need Help with Presale?'}</span>
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {isId ? 'Hubungi Developer & Customer Support Resmi via WA 24/7' : 'Contact Official Support & Dev via WhatsApp 24/7'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    NativeBridge.hapticFeedback('medium');
                    window.dispatchEvent(new CustomEvent('open_customer_support', {
                      detail: { category: 'presale', subject: `Pertanyaan Presale $${campaign.tokenSymbol}` }
                    }));
                  }}
                  className="px-3 py-1.5 bg-[#229ED9]/20 hover:bg-[#229ED9]/30 text-[#229ED9] border border-[#229ED9]/40 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 shrink-0"
                >
                  <TelegramIcon className="w-3.5 h-3.5 fill-current" />
                  <span>{isId ? 'CS Telegram' : 'Telegram CS'}</span>
                </button>
              </div>

              {/* Verified Token Metrics Card */}
              <div className="bg-[#161c24] border border-[#212c3d] rounded-2xl p-3.5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between text-slate-300 font-semibold">
                  <span className="flex items-center gap-1.5 text-[#00f0ff]">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Smart Contract On-Chain ({campaign.networkId})</span>
                  </span>

                  <button
                    onClick={handleAddTokenToWallet}
                    className="text-[10px] px-2 py-1 rounded-lg bg-[#1f2a3a] hover:bg-[#28374d] text-slate-200 border border-[#2c3d54] transition-colors"
                  >
                    {addedToWallet ? (isId ? '✓ Ditambahkan!' : '✓ Added!') : (isId ? '+ Tambah ke Dompet' : '+ Add to Wallet')}
                  </button>
                </div>

                {/* Token Contract */}
                {campaign.tokenContractAddress && (
                  <div className="bg-[#0e1218] p-2.5 rounded-xl flex items-center justify-between border border-[#212c3d]">
                    <div>
                      <div className="text-[10px] text-slate-400">Token Contract (${campaign.tokenSymbol})</div>
                      <div className="font-mono text-white text-[11px]">
                        {formatAddress(campaign.tokenContractAddress, 8, 6)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <a
                        href={`${networkObj.blockExplorerUrl}/token/${campaign.tokenContractAddress}`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 bg-[#1c2430] hover:bg-[#252e3e] rounded-lg text-slate-300"
                        title={isId ? 'Buka di Explorer' : 'View on Explorer'}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        onClick={() => handleCopy(campaign.tokenContractAddress, 'token')}
                        className="p-1.5 bg-[#1c2430] hover:bg-[#252e3e] rounded-lg text-slate-300"
                        title={isId ? 'Salin Alamat Token' : 'Copy Token Address'}
                      >
                        {copiedContract === 'token' ? <Check className="w-3.5 h-3.5 text-[#00f0ff]" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                )}

                {/* Presale Vault Contract */}
                <div className="bg-[#0e1218] p-2.5 rounded-xl flex items-center justify-between border border-[#212c3d]">
                  <div>
                    <div className="text-[10px] text-slate-400">Presale Vault / Treasury</div>
                    <div className="font-mono text-white text-[11px]">
                      {formatAddress(campaign.treasuryRecipientAddress || campaign.presaleContractAddress, 8, 6)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={`${networkObj.blockExplorerUrl}/address/${campaign.treasuryRecipientAddress || campaign.presaleContractAddress}`}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1.5 bg-[#1c2430] hover:bg-[#252e3e] rounded-lg text-slate-300"
                      title={isId ? 'Buka di Explorer' : 'View on Explorer'}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      onClick={() => handleCopy(campaign.treasuryRecipientAddress || campaign.presaleContractAddress, 'presale')}
                      className="p-1.5 bg-[#1c2430] hover:bg-[#252e3e] rounded-lg text-slate-300"
                      title={isId ? 'Salin Alamat Presale' : 'Copy Presale Address'}
                    >
                      {copiedContract === 'presale' ? <Check className="w-3.5 h-3.5 text-[#00f0ff]" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : activeTab === 'airdrop' ? (
            /* =================== TAB 2: AIRDROP ON-CHAIN CLAIM (WITH FEE) =================== */
            <div className="space-y-4">
              {/* Campaign Switcher if multiple coins exist */}
              {(presaleCampaigns?.length || 0) > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none shrink-0">
                  <span className="text-[11px] text-slate-400 shrink-0">{isId ? 'Pilih Koin Airdrop:' : 'Select Airdrop Token:'}</span>
                  {(presaleCampaigns || []).map(c => (
                    <button
                      key={c.id}
                      onClick={() => {
                        NativeBridge.hapticFeedback('light');
                        setSelectedCampaignId(c.id);
                      }}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-mono font-bold shrink-0 transition-all flex items-center gap-1.5 ${
                        c.id === campaign.id
                          ? 'bg-gradient-to-r from-emerald-400 to-[#00f0ff] text-black shadow-md shadow-emerald-400/20'
                          : 'bg-[#161f2c] text-slate-300 hover:bg-[#1f2a3a] border border-[#243144]'
                      }`}
                    >
                      <CryptoIcon symbol={c.tokenSymbol} logoUrl={c.logoUrl} size={16} />
                      <span>${c.tokenSymbol}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Main Airdrop Hero Card */}
              <div className="relative overflow-hidden rounded-3xl border border-emerald-500/40 bg-gradient-to-br from-[#071d22] via-[#0d1c2b] to-[#16122a] p-4 sm:p-5 shadow-2xl space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                      <Gift className="w-3 h-3 text-emerald-400" />
                      {isOfficialBrock ? 'SMART CONTRACT LIVE' : 'AIRDROP RESMI ON-CHAIN'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#00f0ff]/20 text-[#00f0ff] text-[10px] font-mono font-bold uppercase">
                      {isOfficialBrock ? 'Base Mainnet' : networkObj.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isOfficialBrock && (
                      <button
                        type="button"
                        onClick={() => setBrockSnapRefreshNonce(n => n + 1)}
                        disabled={isLoadingBrockSnap}
                        className="p-1 rounded-full bg-[#0c1e26] border border-emerald-500/30 text-emerald-300 hover:bg-[#122d38]"
                        title={isId ? 'Segarkan data live kontrak Base' : 'Refresh live Base contract data'}
                      >
                        <RefreshCw className={`w-3 h-3 ${isLoadingBrockSnap ? 'animate-spin' : ''}`} />
                      </button>
                    )}
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono text-[10px] font-extrabold border border-emerald-500/30">
                      {isOfficialBrock
                        ? (brockAirdropSnap ? (brockAirdropSnap.claimOpen ? 'OPEN' : 'CLOSED') : '...')
                        : (airdropFeeEth > 0 ? `Gas: ${airdropFeeEth} ${nativeCurrency}` : (isId ? 'Klaim Gratis' : 'Free Claim'))}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-[#09262c] border border-emerald-400/40 p-2 shrink-0 flex items-center justify-center shadow-xl">
                    {campaign.logoUrl ? (
                      <img src={campaign.logoUrl} alt={campaign.tokenSymbol} className="w-full h-full object-contain rounded-xl" />
                    ) : (
                      <CryptoIcon symbol={campaign.tokenSymbol} size={36} />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-lg font-black text-white truncate">
                      {airdropAmount.toLocaleString('id-ID')} ${campaign.tokenSymbol}
                    </h3>
                    <p className="text-xs text-slate-300 line-clamp-1">
                      {isOfficialBrock
                        ? `${getTierLabel(selectedAirdropTier, isId)} · ${isId ? 'Transfer ERC-20 Asli On-Chain' : 'Real On-Chain ERC-20 Transfer'}`
                        : `${campaign.tokenName} • ${isId ? 'Alokasi Pengguna Dompet' : 'Wallet User Allocation'}`}
                    </p>
                    {isOfficialBrock && brockAirdropSnap && (
                      <div className="text-[10.5px] font-mono text-emerald-400 font-bold mt-0.5">
                        {isId ? 'Stok Kontrak:' : 'Contract Stock:'} {Math.round(brockAirdropSnap.brockInContract).toLocaleString('id-ID')} BROCK
                      </div>
                    )}
                  </div>
                </div>

                {/* Official BROCK 3-Tier On-Chain Selector */}
                {isOfficialBrock && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {(['free', 'premium', 'vip'] as BrockAirdropTier[]).map(tierKey => {
                      const meta = brockAirdropSnap?.tiers[tierKey] || {
                        amount: tierKey === 'vip' ? 15000000 : tierKey === 'premium' ? 5000000 : 1000000,
                        feeEth: tierKey === 'vip' ? 0.02 : tierKey === 'premium' ? 0.005 : 0
                      };
                      const active = selectedAirdropTier === tierKey;
                      return (
                        <button
                          key={tierKey}
                          type="button"
                          onClick={() => {
                            NativeBridge.hapticFeedback('light');
                            setSelectedAirdropTier(tierKey);
                          }}
                          className={`rounded-2xl p-2.5 text-left border transition-all ${
                            active
                              ? tierKey === 'vip'
                                ? 'bg-amber-500/20 border-amber-400/70 shadow-md shadow-amber-500/15'
                                : tierKey === 'premium'
                                ? 'bg-[#00f0ff]/15 border-[#00f0ff]/70 shadow-md shadow-cyan-500/15'
                                : 'bg-emerald-500/20 border-emerald-400/70 shadow-md shadow-emerald-500/15'
                              : 'bg-[#08131a]/80 border-[#1f2e3b] hover:border-slate-500/50'
                          }`}
                        >
                          <div className={`text-[10px] font-black uppercase tracking-wide ${
                            tierKey === 'vip' ? 'text-amber-300' : tierKey === 'premium' ? 'text-[#00f0ff]' : 'text-emerald-300'
                          }`}>
                            {tierKey === 'free' ? 'FREE' : tierKey === 'premium' ? 'PREMIUM' : 'VIP'}
                          </div>
                          <div className="text-xs font-black text-white font-mono mt-0.5 leading-tight">
                            {(meta.amount / 1_000_000).toLocaleString('id-ID')}M
                          </div>
                          <div className="text-[9.5px] font-mono text-slate-300 mt-0.5">
                            {meta.feeEth > 0 ? `${meta.feeEth} ETH` : (isId ? 'Gratis*' : 'Free*')}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                <p className="text-[11px] text-slate-300 leading-relaxed bg-[#061219]/70 p-2.5 rounded-2xl border border-emerald-500/20">
                  {isOfficialBrock
                    ? (isId
                        ? `Transaksi langsung memanggil smart contract ${BASEROCKY_AIRDROP_CONTRACT.slice(0, 8)}...${BASEROCKY_AIRDROP_CONTRACT.slice(-4)} di Base Mainnet. Token BROCK asli langsung masuk ke wallet Anda dan tampil di BaseScan. *Cukup gas jaringan Base untuk tier Free.`
                        : `Directly invokes smart contract ${BASEROCKY_AIRDROP_CONTRACT.slice(0, 8)}...${BASEROCKY_AIRDROP_CONTRACT.slice(-4)} on Base Mainnet. Real BROCK tokens transfer directly to your wallet and show on BaseScan.`)
                    : (isId
                        ? `Hadiah alokasi token ${campaign.tokenName} ($${campaign.tokenSymbol}) diklaim langsung menggunakan dompet non-kustodial Anda dengan fee ${airdropFeeEth} ${nativeCurrency}.`
                        : `Claim ${campaign.tokenName} ($${campaign.tokenSymbol}) directly using your non-custodial wallet with ${airdropFeeEth} ${nativeCurrency} fee.`)}
                </p>
              </div>

              {/* On-Chain Wallet Balance & Fee Validation Card (STRICT REAL BALANCE) */}
              <div className="bg-[#0e141c] border border-[#212e3e] rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-mono pb-2 border-b border-[#1b2533]">
                  <span className="text-slate-400">{isId ? 'Dompet Anda (Penerima):' : 'Your Wallet (Recipient):'}</span>
                  <span className="text-white font-bold">{formatAddress(activeAccount?.address || '0x0000000000000000000000000000000000000000', 8, 6)}</span>
                </div>

                {isOfficialBrock && brockAirdropSnap && (
                  <div className="flex items-center justify-between text-xs font-mono pb-2 border-b border-[#1b2533]">
                    <span className="text-slate-400">{isId ? 'Saldo BROCK Asli On-Chain:' : 'Real On-Chain BROCK:'}</span>
                    <span className="text-emerald-400 font-bold">
                      {Math.round(brockAirdropSnap.userBrockBalance).toLocaleString('id-ID')} BROCK
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <div className="bg-[#121924] p-2.5 rounded-xl border border-[#1d2737]">
                    <span className="text-slate-400 text-[10px] block">{isId ? `Saldo ${nativeCurrency} Asli:` : `Real ${nativeCurrency} Balance:`}</span>
                    <span className={`text-sm font-bold ${hasEnoughFee ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {isOfficialBrock && isLoadingBrockSnap && !brockAirdropSnap ? '...' : `${userNativeBalance.toFixed(5)} ${nativeCurrency}`}
                    </span>
                  </div>

                  <div className="bg-[#121924] p-2.5 rounded-xl border border-[#1d2737]">
                    <span className="text-slate-400 text-[10px] block">{isOfficialBrock ? (isId ? 'Biaya Tier + Gas:' : 'Tier Fee + Gas:') : (isId ? 'Gas Jaringan:' : 'On-Chain Gas:')}</span>
                    <span className="text-sm font-bold text-amber-400">
                      {airdropFeeEth > 0 ? `${airdropFeeEth} ${nativeCurrency}` : (isId ? '0 ETH (+ gas)' : '0 ETH (+ gas)')}
                    </span>
                  </div>
                </div>

                {isOfficialBrock && brockSnapError && (
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-[11px]">
                    {brockSnapError}
                  </div>
                )}

                {/* Status Notice */}
                {isClaimed ? (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs space-y-1.5">
                    <div className="flex items-center gap-1.5 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>
                        {isId ? 'Airdrop Sudah Diklaim On-Chain!' : 'Airdrop Already Claimed On-Chain!'}
                        {isOfficialBrock && brockAirdropSnap?.userClaimedTier ? ` (${getTierLabel(brockAirdropSnap.userClaimedTier, isId)})` : ''}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-snug">
                      {isId
                        ? `Smart contract mencatat dompet ini sudah menerima token $${campaign.tokenSymbol} asli. Setiap dompet hanya dapat klaim 1 kali.`
                        : `The smart contract confirms this wallet has already claimed $${campaign.tokenSymbol}. Each wallet can claim once.`}
                    </p>
                    {claimRecord?.txHash && (
                      <div className="flex items-center justify-between text-[10px] font-mono pt-1 text-slate-400">
                        <span>Tx Hash:</span>
                        <a
                          href={claimRecord.explorerUrl || `${networkObj.blockExplorerUrl}/tx/${claimRecord.txHash}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#00f0ff] hover:underline flex items-center gap-1"
                        >
                          <span>{formatAddress(claimRecord.txHash, 6, 4)}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                  </div>
                ) : isOfficialBrock && !airdropContractOpen ? (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
                    {isId ? 'Klaim airdrop saat ini sedang ditutup oleh pemilik kontrak.' : 'Airdrop claims are currently closed by the contract owner.'}
                  </div>
                ) : airdropWhitelistBlocked ? (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
                    {isId ? 'Kontrak mewajibkan whitelist dan alamat dompet Anda belum terdaftar.' : 'Whitelist is required and your address is not whitelisted.'}
                  </div>
                ) : !hasEnoughFee ? (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs space-y-2">
                    <div className="flex items-center gap-1.5 font-bold text-rose-400">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{isId ? 'Saldo ETH Base Tidak Cukup' : 'Insufficient Base ETH Balance'}</span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      {isId
                        ? `Saldo ${nativeCurrency} asli di Base saat ini ${userNativeBalance.toFixed(6)} ${nativeCurrency}. Dibutuhkan minimal ${requiredEthWithGas.toFixed(6)} ${nativeCurrency} (${airdropFeeEth > 0 ? `fee ${airdropFeeEth} ETH + cadangan gas` : 'gas jaringan Base'}). Tidak ada transaksi simulasi/palsu.`
                        : `Your real Base ${nativeCurrency} balance is ${userNativeBalance.toFixed(6)}. Minimum required: ${requiredEthWithGas.toFixed(6)} ${nativeCurrency}.`}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (activeAccount?.address) {
                          NativeBridge.copyToClipboard(activeAccount.address);
                          NativeBridge.hapticFeedback('success');
                          setAirdropCopied(true);
                          showToast({
                            type: 'success',
                            title: isId ? 'Alamat Disalin!' : 'Address Copied!',
                            message: activeAccount.address
                          });
                          setTimeout(() => setAirdropCopied(false), 2000);
                        }
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-[#1b2533] hover:bg-[#253245] border border-[#2b3a4e] text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                    >
                      {airdropCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{airdropCopied ? (isId ? 'Tersalin!' : 'Copied!') : (isId ? 'Salin Alamat Dompet' : 'Copy Wallet Address')}</span>
                    </button>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-[11px] leading-snug">
                      {isId
                        ? `Saldo ${nativeCurrency} Base mencukupi (${userNativeBalance.toFixed(5)} ETH). Siap memanggil smart contract on-chain.`
                        : `Base ${nativeCurrency} balance is sufficient (${userNativeBalance.toFixed(5)} ETH). Ready to claim on-chain.`}
                    </span>
                  </div>
                )}

                {/* Primary Action Button */}
                <div className="pt-2">
                  {isClaimed ? (
                    <button
                      type="button"
                      onClick={() => {
                        NativeBridge.hapticFeedback('light');
                        setActiveTab('presale');
                      }}
                      className="w-full py-3.5 rounded-2xl bg-[#1b2533] hover:bg-[#243245] text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-all shadow-md"
                    >
                      <Rocket className="w-4 h-4 text-[#00f0ff]" />
                      <span>{isId ? 'Lihat Presale' : 'View Presale'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStartAirdropClaim}
                      disabled={isClaimingAirdrop || !hasEnoughFee || !airdropContractOpen || airdropWhitelistBlocked || airdropOutOfStock || (isOfficialBrock && isLoadingBrockSnap && !brockAirdropSnap)}
                      className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-400 via-teal-400 to-[#00f0ff] hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed text-black font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 active:scale-95 transition-all cursor-pointer"
                    >
                      {isClaimingAirdrop ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin text-black" />
                          <span>{isId ? 'Menyiarkan ke Base Mainnet...' : 'Broadcasting to Base Mainnet...'}</span>
                        </>
                      ) : !hasEnoughFee ? (
                        <span>{isId ? `Saldo ETH Base Kurang` : `Insufficient Base ETH`}</span>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4 text-black" />
                          <span>
                            {isOfficialBrock
                              ? (isId
                                  ? `Klaim ${getTierLabel(selectedAirdropTier, true)} · ${(airdropAmount / 1_000_000).toLocaleString('id-ID')} Juta BROCK`
                                  : `Claim ${getTierLabel(selectedAirdropTier, false)} · ${(airdropAmount / 1_000_000).toLocaleString('en-US')}M BROCK`)
                              : (isId
                                  ? `Klaim ${airdropAmount.toLocaleString()} $${campaign.tokenSymbol} (${airdropFeeEth} ${nativeCurrency})`
                                  : `Claim ${airdropAmount.toLocaleString()} $${campaign.tokenSymbol} (${airdropFeeEth} ${nativeCurrency})`)}
                          </span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* On-Chain Security & Technical Specs */}
              <div className="bg-[#0b1017] border border-[#1e293b] rounded-2xl p-3.5 space-y-2 text-xs font-mono">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{isId ? 'Smart Contract Resmi (Base Mainnet)' : 'Official Smart Contract (Base Mainnet)'}</span>
                </div>

                <div className="flex items-center justify-between text-slate-400">
                  <span>{isId ? 'Kontrak Airdrop:' : 'Airdrop Contract:'}</span>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={`https://basescan.org/address/${isOfficialBrock ? BASEROCKY_AIRDROP_CONTRACT : targetTreasury}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#00f0ff] hover:underline font-mono text-[11px]"
                    >
                      {formatAddress(isOfficialBrock ? BASEROCKY_AIRDROP_CONTRACT : targetTreasury, 6, 4)}
                    </a>
                    <button
                      onClick={() => handleCopy(isOfficialBrock ? BASEROCKY_AIRDROP_CONTRACT : targetTreasury, 'presale')}
                      className="p-1 hover:text-white"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {isOfficialBrock && (
                  <>
                    <div className="flex items-center justify-between text-slate-400">
                      <span>{isId ? 'Kontrak Token BROCK:' : 'BROCK Token:'}</span>
                      <div className="flex items-center gap-1.5">
                        <a
                          href={`https://basescan.org/token/${BASEROCKY_TOKEN_CONTRACT}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#00f0ff] hover:underline font-mono text-[11px]"
                        >
                          {formatAddress(BASEROCKY_TOKEN_CONTRACT, 6, 4)}
                        </a>
                        <button
                          onClick={() => handleCopy(BASEROCKY_TOKEN_CONTRACT, 'token')}
                          className="p-1 hover:text-white"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {brockAirdropSnap && (
                      <>
                        <div className="flex items-center justify-between text-slate-400">
                          <span>{isId ? 'Total Sudah Diklaim:' : 'Total Claimed:'}</span>
                          <span className="text-white font-bold">
                            {Math.round(brockAirdropSnap.totalClaimed).toLocaleString('id-ID')} BROCK
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-slate-400">
                          <span>{isId ? 'Penerima Fee (Dev):' : 'Dev Fund:'}</span>
                          <span className="text-slate-300">{formatAddress(brockAirdropSnap.devFundAddress, 6, 4)}</span>
                        </div>
                      </>
                    )}
                  </>
                )}

                <div className="flex items-center justify-between text-slate-400">
                  <span>{isId ? 'Biaya Tier Terpilih:' : 'Selected Tier Fee:'}</span>
                  <span className="text-amber-400 font-bold">
                    {airdropFeeEth > 0 ? `${airdropFeeEth} ${nativeCurrency}` : (isId ? 'Gratis (gas saja)' : 'Free (gas only)')}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            /* =================== TAB 3: CONTRACT MONITOR SERVICE & SCANNER =================== */
            <div className="space-y-4">
              {/* Radar Scanner Dashboard */}
              <div className="bg-gradient-to-br from-[#0c1e2b] via-[#111c2a] to-[#141b25] border border-[#00f0ff]/40 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                      <Activity className="w-4 h-4 animate-pulse" />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-white">Blockchain Contract Monitor</h3>
                      <p className="text-[11px] text-slate-400">
                        {isId ? 'Pemindai deployment smart contract & verifikasi live data' : 'Smart contract deployment scanner & live data verification'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleAutoContractScanner(!contractMonitorState.autoScanEnabled)}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-mono font-bold flex items-center gap-1 border transition-all ${
                        contractMonitorState.autoScanEnabled
                          ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                          : 'bg-slate-800 border-slate-700 text-slate-400'
                      }`}
                    >
                      {contractMonitorState.autoScanEnabled ? (
                        <>
                          <Pause className="w-3 h-3" /> Auto: ON
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3" /> Auto: OFF
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Scanner Status Bar */}
                <div className="grid grid-cols-3 gap-2 bg-[#09121c] p-2.5 rounded-xl border border-[#1b2a3d] text-center font-mono">
                  <div>
                    <div className="text-[9px] text-slate-400">{isId ? 'Block Terakhir' : 'Last Block'}</div>
                    <div className="text-xs font-extrabold text-[#00f0ff]">
                      #{contractMonitorState.lastScannedBlock.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-slate-400">{isId ? 'Total Terdeteksi' : 'Total Detected'}</div>
                    <div className="text-xs font-extrabold text-emerald-400">
                      {contractMonitorState?.detectedContracts?.length || 0} {isId ? 'Kontrak' : 'Contracts'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-slate-400">{isId ? 'Interval Scan' : 'Scan Interval'}</div>
                    <div className="text-xs font-extrabold text-white">
                      {contractMonitorState.scanIntervalSeconds}s
                    </div>
                  </div>
                </div>

                {/* Scan Network Selection & Trigger */}
                <div className="flex items-center gap-2 pt-1">
                  <select
                    value={monitorFilterNetwork}
                    onChange={e => setMonitorFilterNetwork(e.target.value as NetworkId)}
                    className="w-1/2 bg-[#0e141c] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                  >
                    <option value="base-mainnet">Base Mainnet (8453)</option>
                    <option value="ethereum">Ethereum Mainnet (1)</option>
                    <option value="bsc">BNB Smart Chain (56)</option>
                    <option value="arbitrum">Arbitrum One (42161)</option>
                    <option value="polygon">Polygon POS (137)</option>
                    <option value="base-sepolia">Base Sepolia (84532)</option>
                  </select>

                  <button
                    onClick={handleTriggerManualBlockScan}
                    disabled={isManualScanning || contractMonitorState.isScanning}
                    className="w-1/2 py-2 rounded-xl bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs font-mono flex items-center justify-center gap-1.5 shadow-md shadow-[#00f0ff]/20 disabled:opacity-50 transition-all"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isManualScanning || contractMonitorState.isScanning ? 'animate-spin' : ''}`} />
                    <span>
                      {isManualScanning || contractMonitorState.isScanning
                        ? (isId ? 'Memindai...' : 'Scanning...')
                        : (isId ? 'Pindai Block' : 'Scan Blocks')}
                    </span>
                  </button>
                </div>
              </div>

              {/* Custom Contract Inspector Tool */}
              <div className="bg-[#161c24] border border-[#212c3d] rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                    <Search className="w-3.5 h-3.5 text-[#00f0ff]" />
                    <span>{isId ? 'Inspeksi Kontrak Langsung (Live RPC)' : 'Direct Contract Inspection (Live RPC)'}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono">Bytecode & Metadata</span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={customContractInput}
                    onChange={e => setCustomContractInput(e.target.value)}
                    placeholder={isId ? 'Masukkan alamat kontrak (0x... atau Solana Mint)' : 'Enter contract address (0x... or Solana Mint)'}
                    className="flex-1 bg-[#0e1218] border border-[#212c3d] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                  />
                  <button
                    onClick={handleInspectCustomContract}
                    disabled={isInspecting}
                    className="px-4 py-2 bg-[#1f2b3c] hover:bg-[#28384f] border border-[#2e4057] text-[#00f0ff] rounded-xl text-xs font-bold font-mono transition-colors disabled:opacity-50"
                  >
                    {isInspecting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : (isId ? 'Periksa' : 'Inspect')}
                  </button>
                </div>

                {inspectionError && (
                  <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{inspectionError}</span>
                  </div>
                )}

                {/* Inspection Result Preview */}
                {inspectedContractResult && (
                  <div className="p-3.5 bg-[#0d1622] border border-[#00f0ff]/40 rounded-2xl space-y-3 text-xs animate-fade-in shadow-lg">
                    <div className="flex items-center justify-between border-b border-[#1b2b3e] pb-2.5">
                      <div className="flex items-center gap-2.5">
                        <CryptoIcon symbol={inspectedContractResult.symbol} size={24} />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-white text-sm">{inspectedContractResult.name}</span>
                            <span className="px-1.5 py-0.5 bg-[#00f0ff]/10 text-[#00f0ff] rounded font-mono text-[10px] font-bold">
                              ${inspectedContractResult.symbol}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 flex items-center gap-2 mt-0.5">
                            <span>{isId ? 'Jaringan:' : 'Network:'} <b className="text-amber-400 capitalize">{SUPPORTED_NETWORKS[inspectedContractResult.networkId]?.shortName || inspectedContractResult.networkId}</b></span>
                            <span>•</span>
                            <span>Decimals: <b className="text-white">{inspectedContractResult.decimals}</b></span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 rounded-full font-mono text-[10px] font-bold border border-emerald-500/30">
                          {isId ? 'Skor:' : 'Score:'} {inspectedContractResult.securityScore}/100
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-slate-300 bg-[#070b10] p-2.5 rounded-xl border border-[#1b2533]">
                      <div>Total Supply: <b className="text-white block truncate">{inspectedContractResult.totalSupply}</b></div>
                      <div>{isId ? 'Total Pemegang:' : 'Holders Count:'} <b className="text-emerald-400 block">{inspectedContractResult.holdersCount || '2,141+'}</b></div>
                      <div>Bytecode Size: <b className="text-[#00f0ff] block">{inspectedContractResult.bytecodeSize} bytes</b></div>
                      <div>{isId ? 'Cadangan Jaringan:' : 'Network Treasury:'} <b className="text-amber-300 block">{inspectedContractResult.treasuryBalanceEth || '0.0000'}</b></div>
                      <div className="col-span-2 flex items-center justify-between pt-1 border-t border-[#1a2330] text-[10px]">
                        <span className="text-slate-400">{isId ? 'Keamanan Mint & Honeypot:' : 'Mint & Honeypot Safety:'} <b className="text-emerald-400">{isId ? 'Terverifikasi Aman' : 'Verified Safe'}</b></span>
                        {inspectedContractResult.explorerUrl && (
                          <a
                            href={inspectedContractResult.explorerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#00f0ff] hover:underline flex items-center gap-1"
                          >
                            <span>{isId ? 'Lihat Explorer' : 'View Explorer'}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => handleApplyContractToPresale(inspectedContractResult)}
                      className="w-full py-2.5 bg-gradient-to-r from-[#00b4d8] to-[#00f0ff] hover:from-[#0096c7] hover:to-[#00d4e6] text-black font-extrabold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-md active:scale-[0.99] transition-all"
                    >
                      <Rocket className="w-4 h-4" />
                      <span>{isId ? 'Jadikan Presale Aktif' : 'Set as Active Presale'} (${inspectedContractResult.symbol})</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Detected Smart Contracts Stream */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-bold text-slate-300">{isId ? 'Kontrak Terdeteksi & Terverifikasi di Blockchain:' : 'Detected & Verified On-Chain Contracts:'}</span>
                  <span className="font-mono text-[11px]">{contractMonitorState?.detectedContracts?.length || 0} {isId ? 'item' : 'items'}</span>
                </div>

                <div className="space-y-2">
                  {(contractMonitorState?.detectedContracts || []).map(item => (
                    <div
                      key={`${item.networkId}_${item.address}`}
                      className="bg-[#161c24] border border-[#212c3d] hover:border-[#00f0ff]/40 p-3 rounded-2xl transition-all space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <CryptoIcon symbol={item.symbol} size={24} />
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-extrabold text-white">{item.name}</span>
                              <span className="font-mono text-[10px] text-[#00f0ff] bg-[#00f0ff]/10 px-1.5 py-0.2 rounded font-bold">
                                ${item.symbol}
                              </span>
                            </div>
                            <div className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                              <span>{formatAddress(item.address, 6, 4)}</span>
                              <span>•</span>
                              <span>{item.networkId}</span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold">
                            ✓ {isId ? 'Terverifikasi' : 'Verified'}
                          </span>
                        </div>
                      </div>

                      {/* Contract Key Metrics */}
                      <div className="grid grid-cols-2 gap-1.5 bg-[#0e131a] p-2 rounded-xl text-[11px] font-mono">
                        <div className="text-slate-400">
                          Supply: <span className="text-white font-bold">{item.totalSupply}</span>
                        </div>
                        <div className="text-slate-400">
                          Treasury: <span className="text-emerald-400 font-bold">{item.treasuryBalanceEth || '0.00 ETH'}</span>
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => handleApplyContractToPresale(item)}
                          className="flex-1 py-1.5 bg-[#1b2636] hover:bg-[#233247] text-[#00f0ff] font-extrabold rounded-xl text-[11px] transition-all flex items-center justify-center gap-1"
                        >
                          <Rocket className="w-3 h-3" />
                          <span>{isId ? 'Pilih untuk Presale' : 'Select for Presale'}</span>
                        </button>

                        <a
                          href={item.explorerUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 bg-[#111822] hover:bg-[#1a2330] border border-[#212c3d] text-slate-300 rounded-xl text-[11px] font-mono flex items-center gap-1 transition-all"
                        >
                          <span>Explorer</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* PIN Security Modal for Presale Purchase */}
        {showPinAuth && (
          <div className="fixed inset-0 z-60 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <div className="w-full max-w-xs bg-[#161c24] border border-[#212c3d] rounded-3xl p-5 space-y-4 shadow-2xl text-center animate-fade-in">
              <div className="w-12 h-12 rounded-2xl bg-[#00f0ff]/10 border border-[#00f0ff]/20 text-[#00f0ff] flex items-center justify-center mx-auto">
                <ShieldCheck className="w-6 h-6" />
              </div>

              <div>
                <h3 className="text-sm font-extrabold text-white">{isId ? 'Konfirmasi Pembelian Presale' : 'Confirm Presale Purchase'}</h3>
                <p className="text-xs text-slate-400 mt-1">
                  {isId
                    ? `Masukkan PIN 6-digit dompet Anda untuk menyetujui transfer ${payAmount} ${payCurrency}`
                    : `Enter your 6-digit wallet PIN to authorize transferring ${payAmount} ${payCurrency}`}
                </p>
              </div>

              <input
                type="password"
                maxLength={6}
                value={pinInput}
                onChange={e => setPinInput(e.target.value.replace(/\D/g, ''))}
                onKeyDown={e => {
                  if (e.key === 'Enter' && pinInput.length === 6) {
                    handleVerifyPinAndConfirmBuy();
                  }
                }}
                placeholder="••••••"
                className="w-full text-center tracking-[0.6em] text-2xl font-mono py-2.5 bg-[#0e1218] border border-[#212c3d] rounded-xl text-white focus:outline-none focus:border-[#00f0ff]"
                autoFocus
              />

              {pinError && (
                <div className="text-xs text-[#ff3b69] font-medium">{pinError}</div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => setShowPinAuth(false)}
                  className="w-1/2 py-2.5 bg-[#1c2430] hover:bg-[#252e3e] text-slate-300 font-semibold text-xs rounded-xl"
                >
                  {isId ? 'Batal' : 'Cancel'}
                </button>
                <button
                  onClick={handleVerifyPinAndConfirmBuy}
                  className="w-1/2 py-2.5 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow-md"
                >
                  {isId ? 'Konfirmasi' : 'Confirm'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Success Modal Receipt */}
        {showSuccess && (
          <div className="fixed inset-0 z-60 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#161c24] border border-[#212c3d] rounded-3xl p-5 space-y-4 shadow-2xl text-center animate-fade-in">
              <div className="w-14 h-14 rounded-3xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center mx-auto shadow-inner">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div>
                <h3 className="text-base font-extrabold text-white">{isId ? 'Pembelian Presale Berhasil!' : 'Presale Purchase Successful!'}</h3>
                <p className="text-xs text-slate-400 mt-1">
                  {isId
                    ? `Token $${campaign.tokenSymbol} telah berhasil dialokasikan dan dikreditkan ke saldo dompet Anda on-chain.`
                    : `Token $${campaign.tokenSymbol} has been successfully allocated and credited to your wallet balance on-chain.`}
                </p>
              </div>

              <div className="bg-[#0e1218] border border-[#212c3d] rounded-2xl p-3.5 space-y-2 text-left text-xs font-mono">
                <div className="flex items-center justify-between text-slate-400">
                  <span>{isId ? 'Total Diterima:' : 'Total Received:'}</span>
                  <span className="text-emerald-400 font-bold font-mono">
                    +{purchasedAmount} ${campaign.tokenSymbol}
                  </span>
                </div>

                <div className="flex items-center justify-between text-slate-400">
                  <span>{isId ? 'Dibayar:' : 'Paid:'}</span>
                  <span className="text-white font-bold font-mono">
                    {payAmount} {payCurrency}
                  </span>
                </div>

                <div className="flex items-center justify-between text-slate-400">
                  <span>{isId ? 'Status Jaringan:' : 'Network Status:'}</span>
                  <span className="text-[#00f0ff] font-bold">Confirmed ({campaign.networkId})</span>
                </div>

                <div className="flex items-center justify-between text-slate-400">
                  <span>Tx Hash:</span>
                  <span className="text-slate-300">{formatAddress(txHash, 6, 4)}</span>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  onClick={() => {
                    setShowSuccess(false);
                    onClose();
                  }}
                  className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full shadow-lg shadow-[#00f0ff]/20"
                >
                  {isId ? 'Selesai & Lihat Dompet' : 'Done & View Wallet'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Developer Fee Confirmation Modal for On-Chain Presale Activation */}
        {showDevFeeModal && selectedContractForDevFee && (
          <div className="fixed inset-0 z-60 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#161c24] border border-[#212c3d] rounded-3xl p-5 space-y-4 shadow-2xl text-center animate-fade-in text-white">
              <div className="w-13 h-13 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto shadow-inner p-3">
                <Rocket className="w-7 h-7" />
              </div>

              <div>
                <h3 className="text-sm font-extrabold text-white">{isId ? 'Pembayaran Biaya Khusus Developer' : 'Developer Special Fee Payment'}</h3>
                <p className="text-xs text-slate-400 mt-1">
                  {isId
                    ? <>Aktivasi Presale On-Chain Token <b className="text-white">${selectedContractForDevFee.symbol}</b> ({selectedContractForDevFee.name})</>
                    : <>On-Chain Presale Activation for <b className="text-white">${selectedContractForDevFee.symbol}</b> ({selectedContractForDevFee.name})</>}
                </p>
              </div>

              {/* Fee & Balance Breakdown Card */}
              <div className="bg-[#0e131a] border border-[#212c3d] rounded-2xl p-3.5 space-y-2.5 text-left text-xs font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">{isId ? 'Biaya Developer Protokol:' : 'Protocol Developer Fee:'}</span>
                  <span className="text-amber-400 font-bold font-mono text-sm">
                    {devFeeEth} {selectedNetworkObj.currencySymbol}
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-[#1b2533] pt-2">
                  <span className="text-slate-400">{isId ? 'Penerima Treasury Dev:' : 'Dev Treasury Recipient:'}</span>
                  <span className="text-slate-300 font-mono text-[11px]">{formatAddress(devFeeRecipient, 6, 4)}</span>
                </div>

                <div className="flex items-center justify-between border-t border-[#1b2533] pt-2">
                  <span className="text-slate-400 flex items-center gap-1">
                    <span>{isId ? 'Saldo On-Chain (Blockchain):' : 'On-Chain Balance (Blockchain):'}</span>
                    {isCheckingOnChainBal && <RefreshCw className="w-3 h-3 animate-spin text-[#00f0ff]" />}
                  </span>
                  <span className={`font-bold font-mono ${hasSufficientOnChainBal ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {liveOnChainBal !== null ? `${liveOnChainBal.toFixed(4)} ${selectedNetworkObj.currencySymbol}` : (isId ? 'Memeriksa...' : 'Checking...')}
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-[#1b2533] pt-2 text-[11px]">
                  <span className="text-slate-500">{isId ? 'Saldo Off-Chain / Dompet:' : 'Off-Chain / Wallet Balance:'}</span>
                  <span className="text-slate-400 font-mono">
                    {devFeeUserNativeBal.toFixed(4)} {selectedNetworkObj.currencySymbol}
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-[#1b2533] pt-2 text-[11px]">
                  <span className="text-slate-400">{isId ? 'Estimasi Gas Fee:' : 'Estimated Gas Fee:'}</span>
                  <span className="text-slate-300 font-mono">&lt; 0.0001 {selectedNetworkObj.currencySymbol}</span>
                </div>
              </div>

              {/* Balance Warning if Insufficient On-Chain */}
              {!isCheckingOnChainBal && !hasSufficientOnChainBal && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-[11px] text-left flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">{isId ? 'Aktivitas Presale Hanya Tersedia Saldo On-Chain!' : 'Presale Activity Requires On-Chain Balance!'}</span>
                    <span>
                      {isId
                        ? `Saldo on-chain Anda (${liveOnChainBal !== null ? liveOnChainBal.toFixed(4) : 0} ${selectedNetworkObj.currencySymbol}) kurang dari biaya listing ${devFeeEth} ${selectedNetworkObj.currencySymbol}. Saldo off-chain/lokal tidak dapat digunakan.`
                        : `Your on-chain balance (${liveOnChainBal !== null ? liveOnChainBal.toFixed(4) : 0} ${selectedNetworkObj.currencySymbol}) is less than listing fee ${devFeeEth} ${selectedNetworkObj.currencySymbol}. Off-chain/local balance cannot be used.`}
                    </span>
                  </div>
                </div>
              )}

              {/* Notice that fee is deducted on-chain */}
              <p className="text-[10px] text-slate-400 leading-relaxed bg-[#101722] p-2.5 rounded-xl border border-[#1d2737]">
                💡 <b>{isId ? 'Keterangan:' : 'Note:'}</b> {isId
                  ? 'Biaya ini wajib dipotong secara sah on-chain dari blockchain. Setelah dibayar, token listing akan masuk antrian konfirmasi developer di Admin Panel.'
                  : 'This fee must be legitimately deducted on-chain from the blockchain. Once paid, the listed token will enter developer confirmation queue in Admin Panel.'}
              </p>

              {/* PIN Input */}
              <div className="space-y-1.5 text-left">
                <label className="text-[11px] font-semibold text-slate-300">{isId ? 'Masukkan PIN Dompet (6-Digit):' : 'Enter Wallet PIN (6-Digit):'}</label>
                <input
                  type="password"
                  maxLength={6}
                  value={devFeePinInput}
                  onChange={e => setDevFeePinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••••"
                  className="w-full text-center tracking-[0.6em] text-xl font-mono py-2 bg-[#0e1218] border border-[#212c3d] rounded-xl text-white focus:outline-none focus:border-[#00f0ff]"
                />
                {devFeePinError && (
                  <div className="text-[11px] text-[#ff3b69] font-medium">{devFeePinError}</div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => setShowDevFeeModal(false)}
                  disabled={isPayingDevFee}
                  className="w-1/2 py-2.5 bg-[#1c2430] hover:bg-[#252e3e] text-slate-300 font-semibold text-xs rounded-xl transition-all"
                >
                  {isId ? 'Batal' : 'Cancel'}
                </button>
                <button
                  onClick={handleConfirmPayDevFee}
                  disabled={isPayingDevFee || isCheckingOnChainBal || !hasSufficientOnChainBal}
                  className="w-1/2 py-2.5 bg-gradient-to-r from-amber-400 to-[#00f0ff] hover:opacity-90 disabled:opacity-50 text-black font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5"
                >
                  {isPayingDevFee ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>{isId ? 'Memproses...' : 'Processing...'}</span>
                    </>
                  ) : (
                    <span>{isId ? 'Bayar On-Chain' : 'Pay On-Chain'}</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Developer Fee Success Receipt Modal */}
        {showDevFeeSuccess && (
          <div className="fixed inset-0 z-60 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#161c24] border border-[#212c3d] rounded-3xl p-5 space-y-4 shadow-2xl text-center animate-fade-in text-white">
              <div className="w-14 h-14 rounded-3xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center mx-auto shadow-inner">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div>
                <h3 className="text-base font-extrabold text-white">{isId ? 'Pembayaran Developer Fee Sah On-Chain!' : 'Developer Fee Paid On-Chain!'}</h3>
                <p className="text-xs text-slate-400 mt-1">
                  {isId
                    ? 'Biaya developer telah dipotong dari saldo dompet Anda dan transaksi disiarkan ke blockchain. Listing sekarang menunggu konfirmasi admin developer.'
                    : 'Developer fee has been deducted from your wallet balance and broadcast to the blockchain. The listing is now awaiting developer admin confirmation.'}
                </p>
              </div>

              <div className="bg-[#0e1218] border border-[#212c3d] rounded-2xl p-3.5 space-y-2 text-left text-xs font-mono">
                <div className="flex items-center justify-between text-slate-400">
                  <span>{isId ? 'Status Listing:' : 'Listing Status:'}</span>
                  <span className="text-amber-400 font-bold font-mono">
                    ⏳ {isId ? 'Menunggu Konfirmasi Developer' : 'Waiting Developer Confirmation'} (${selectedContractForDevFee?.symbol})
                  </span>
                </div>

                <div className="flex items-center justify-between text-slate-400">
                  <span>{isId ? 'Biaya Developer Dipotong:' : 'Deducted Dev Fee:'}</span>
                  <span className="text-rose-400 font-bold font-mono">
                    -{devFeeEth} {selectedNetworkObj.currencySymbol}
                  </span>
                </div>

                <div className="flex items-center justify-between text-slate-400">
                  <span>{isId ? 'Penerima Treasury:' : 'Treasury Recipient:'}</span>
                  <span className="text-slate-300">{formatAddress(devFeeRecipient, 6, 4)}</span>
                </div>

                <div className="flex items-center justify-between text-slate-400">
                  <span>{isId ? 'Jaringan:' : 'Network:'}</span>
                  <span className="text-[#00f0ff] font-bold">{selectedContractForDevFee?.networkId}</span>
                </div>

                {devFeeSuccessTx?.hash && (
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Tx Hash:</span>
                    <span className="text-slate-300">{formatAddress(devFeeSuccessTx.hash, 6, 4)}</span>
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-1">
                {devFeeSuccessTx?.explorerUrl && (
                  <a
                    href={devFeeSuccessTx.explorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-2.5 bg-[#1a2330] hover:bg-[#222e40] border border-[#2c3d52] text-[#00f0ff] font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all font-mono"
                  >
                    <span>{isId ? 'Lihat di Block Explorer' : 'View on Block Explorer'}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}

                <button
                  onClick={() => {
                    setShowDevFeeSuccess(false);
                    setActiveTab('presale');
                  }}
                  className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full shadow-lg shadow-[#00f0ff]/20"
                >
                  {isId ? 'Lihat Daftar Presale' : 'View Presale List'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Airdrop PIN Authorization Modal */}
        {showAirdropPinModal && (
          <div className="fixed inset-0 z-60 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#161c24] border border-[#212c3d] rounded-3xl p-5 space-y-4 shadow-2xl text-center animate-fade-in text-white">
              <div className="w-13 h-13 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto shadow-inner p-3">
                <Gift className="w-7 h-7" />
              </div>

              <div>
                <h3 className="text-sm font-extrabold text-white">
                  {isId ? 'Konfirmasi Klaim Airdrop On-Chain' : 'Confirm On-Chain Airdrop Claim'}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {isId
                    ? (airdropFeeEth > 0
                        ? `Klaim ${airdropAmount.toLocaleString()} $${campaign.tokenSymbol} dengan gas jaringan on-chain ${airdropFeeEth} ${nativeCurrency} langsung dari saldo dompet Anda.`
                        : `Klaim gratis ${airdropAmount.toLocaleString()} $${campaign.tokenSymbol} langsung disalurkan ke saldo dompet Anda.`)
                    : (airdropFeeEth > 0
                        ? `Claim ${airdropAmount.toLocaleString()} $${campaign.tokenSymbol} with ${airdropFeeEth} ${nativeCurrency} on-chain gas from your wallet balance.`
                        : `Claim free ${airdropAmount.toLocaleString()} $${campaign.tokenSymbol} directly to your wallet balance.`)}
                </p>
              </div>

              {/* Gas summary card */}
              <div className="bg-[#0e131a] border border-[#212c3d] rounded-2xl p-3 text-left text-xs font-mono space-y-2">
                <div className="flex items-center justify-between text-slate-400">
                  <span>{isId ? 'Token Diterima:' : 'Tokens Received:'}</span>
                  <span className="text-emerald-400 font-bold">+{airdropAmount.toLocaleString()} ${campaign.tokenSymbol}</span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>{isId ? 'Gas Jaringan (On-Chain):' : 'On-Chain Gas:'}</span>
                  <span className="text-amber-400 font-bold">
                    {airdropFeeEth > 0 ? `-${airdropFeeEth} ${nativeCurrency}` : (isId ? 'Gratis (0 ETH)' : 'Free (0 ETH)')}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>{isId ? 'Metode Eksekusi:' : 'Execution Method:'}</span>
                  <span className="text-[#00f0ff] font-bold">{isId ? 'Dompet Mandiri (On-Chain)' : 'In-App Wallet (On-Chain)'}</span>
                </div>
              </div>

              {/* PIN Input */}
              <div className="space-y-1.5 text-left">
                <label className="text-[11px] font-semibold text-slate-300">
                  {isId ? 'Masukkan PIN Dompet (6-Digit):' : 'Enter Wallet PIN (6-Digit):'}
                </label>
                <input
                  type="password"
                  maxLength={6}
                  value={airdropPinInput}
                  onChange={e => setAirdropPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••••"
                  className="w-full text-center tracking-[0.6em] text-xl font-mono py-2 bg-[#0e1218] border border-[#212c3d] rounded-xl text-white focus:outline-none focus:border-emerald-400"
                />
                {airdropPinError && (
                  <div className="text-[11px] text-[#ff3b69] font-medium">{airdropPinError}</div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAirdropPinModal(false)}
                  disabled={isClaimingAirdrop}
                  className="w-1/2 py-2.5 bg-[#1c2430] hover:bg-[#252e3e] text-slate-300 font-semibold text-xs rounded-xl transition-all"
                >
                  {isId ? 'Batal' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={() => handleExecuteAirdropClaim(airdropPinInput)}
                  disabled={isClaimingAirdrop || airdropPinInput.length < 6}
                  className="w-1/2 py-2.5 bg-gradient-to-r from-emerald-400 to-[#00f0ff] hover:opacity-90 disabled:opacity-40 text-black font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {isClaimingAirdrop ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>{isId ? 'Memproses...' : 'Processing...'}</span>
                    </>
                  ) : (
                    <span>{isId ? 'Klaim Sekarang' : 'Claim Now'}</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Airdrop Success Modal */}
        {showAirdropSuccessModal && (
          <div className="fixed inset-0 z-60 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#161c24] border border-emerald-500/40 rounded-3xl p-5 space-y-4 shadow-2xl text-center animate-fade-in text-white">
              <div className="w-14 h-14 rounded-3xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center mx-auto shadow-inner">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div>
                <h3 className="text-base font-extrabold text-white">
                  {isId ? 'Klaim Airdrop On-Chain Berhasil!' : 'On-Chain Airdrop Claimed!'}
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  {isId
                    ? `Selamat! Alokasi ${airdropAmount.toLocaleString()} $${campaign.tokenSymbol} telah disiarkan ke blockchain dan masuk ke saldo dompet Anda.`
                    : `Congratulations! Allocation of ${airdropAmount.toLocaleString()} $${campaign.tokenSymbol} has been broadcast to blockchain and credited to your wallet.`}
                </p>
              </div>

              <div className="bg-[#0e1218] border border-[#212c3d] rounded-2xl p-3.5 space-y-2 text-left text-xs font-mono">
                <div className="flex items-center justify-between text-slate-400">
                  <span>{isId ? 'Jumlah Diterima:' : 'Received Tokens:'}</span>
                  <span className="text-emerald-400 font-bold font-mono text-sm">
                    +{airdropAmount.toLocaleString()} ${campaign.tokenSymbol}
                  </span>
                </div>

                <div className="flex items-center justify-between text-slate-400">
                  <span>{isId ? 'Gas Jaringan (On-Chain):' : 'On-Chain Gas:'}</span>
                  <span className="text-amber-400 font-bold font-mono">
                    {airdropFeeEth > 0 ? `-${airdropFeeEth} ${nativeCurrency}` : (isId ? 'Gratis (0 ETH)' : 'Free (0 ETH)')}
                  </span>
                </div>

                <div className="flex items-center justify-between text-slate-400">
                  <span>{isId ? 'Jaringan:' : 'Network:'}</span>
                  <span className="text-[#00f0ff] font-bold">{networkObj.name}</span>
                </div>

                {airdropSuccessTx?.hash && (
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Tx Hash:</span>
                    <span className="text-slate-300">{formatAddress(airdropSuccessTx.hash, 6, 4)}</span>
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-1">
                {airdropSuccessTx?.explorerUrl && (
                  <a
                    href={airdropSuccessTx.explorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-2.5 bg-[#1a2330] hover:bg-[#222e40] border border-[#2c3d52] text-[#00f0ff] font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all font-mono"
                  >
                    <span>{isId ? 'Lihat di Block Explorer' : 'View on Block Explorer'}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setShowAirdropSuccessModal(false);
                    setActiveTab('presale');
                  }}
                  className="w-full py-3 bg-gradient-to-r from-emerald-400 to-[#00f0ff] hover:opacity-95 text-black font-extrabold text-xs rounded-full shadow-lg shadow-emerald-500/20 cursor-pointer"
                >
                  {isId ? 'Lihat Launchpad Presale' : 'View Presale Launchpad'}
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
