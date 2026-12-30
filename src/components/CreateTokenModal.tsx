import React, { useState, useEffect } from 'react';
import { useWallet } from '../context/WalletContext';
import { NetworkId, DeployedTokenRecord } from '../types';
import {
  SUPPORTED_NETWORKS,
  fetchMainnetNativeBalance,
  getExplorerTokenUrl,
  getExplorerTxUrl
} from '../services/networks';
import {
  deriveSolanaAddress,
  fetchRealOnChainSolanaBalance,
  isValidSolanaAddress
} from '../services/solana';
import {
  getTokenCreationFees,
  syncTokenCreationFeesFromServer,
  TOKEN_CREATION_FEES_UPDATED_EVENT,
  fetchAllDeployedTokens,
  getLocalDeployedTokens
} from '../services/tokenDeployer';
import { NativeBridge } from '../services/nativeBridge';
import confetti from 'canvas-confetti';
import {
  X,
  Coins,
  Sparkles,
  ShieldCheck,
  Globe,
  RefreshCw,
  CheckCircle2,
  ExternalLink,
  Lock,
  Image as ImageIcon,
  Droplets,
  Copy,
  History,
  AlertTriangle,
  Wallet,
  Rocket,
  TrendingUp
} from 'lucide-react';
import { TokenLaunchpadModal, LaunchpadTab } from './TokenLaunchpadModal';

interface CreateTokenModalProps {
  onClose: () => void;
  onSuccessCreated?: (token: DeployedTokenRecord) => void;
  onAddLiquidity?: (token: DeployedTokenRecord) => void;
}

export const CreateTokenModal: React.FC<CreateTokenModalProps> = ({ onClose, onSuccessCreated, onAddLiquidity }) => {
  const {
    activeAccount,
    activeNetworkId,
    switchNetwork,
    settings,
    isLocked,
    web3Connection,
    showToast,
    updateToast,
    deployTokenOnChain,
    language,
    t
  } = useWallet();

  const [activeModalTab, setActiveModalTab] = useState<'create' | 'history'>('create');
  const [selectedNetworkId, setSelectedNetworkId] = useState<NetworkId>(
    activeNetworkId !== 'all' ? activeNetworkId : 'base-mainnet'
  );
  const [tokenName, setTokenName] = useState<string>('');
  const [tokenSymbol, setTokenSymbol] = useState<string>('');
  const [decimals, setDecimals] = useState<number>(activeNetworkId === 'solana' ? 9 : 18);
  const [totalSupply, setTotalSupply] = useState<string>('1,000,000,000');
  const [tokenType, setTokenType] = useState<'standard' | 'mintable' | 'burnable' | 'tax_token' | 'solana_spl'>(
    activeNetworkId === 'solana' ? 'solana_spl' : 'standard'
  );
  const [logoUrl, setLogoUrl] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [website, setWebsite] = useState<string>('');
  const [telegram, setTelegram] = useState<string>('');
  const [twitter, setTwitter] = useState<string>('');
  const [walletPin, setWalletPin] = useState<string>('');
  const [showPinInput, setShowPinInput] = useState<boolean>(false);

  const [isDeploying, setIsDeploying] = useState<boolean>(false);
  const [deployStatusMsg, setDeployStatusMsg] = useState<string>('');
  const [createdToken, setCreatedToken] = useState<DeployedTokenRecord | null>(null);
  const [error, setError] = useState<string>('');

  const [onChainBalance, setOnChainBalance] = useState<string | null>(null);
  const [isCheckingBalance, setIsCheckingBalance] = useState<boolean>(false);
  const [deployedHistory, setDeployedHistory] = useState<DeployedTokenRecord[]>(() => getLocalDeployedTokens());

  const [dynamicFees, setDynamicFees] = useState(() => getTokenCreationFees());
  const [launchpadTarget, setLaunchpadTarget] = useState<{ token: DeployedTokenRecord; tab: LaunchpadTab } | null>(null);

  // Immediately pull latest global fees & deployed tokens from server on modal mount
  useEffect(() => {
    setDynamicFees(getTokenCreationFees());
    syncTokenCreationFeesFromServer().then(remoteFees => {
      if (remoteFees) setDynamicFees(remoteFees);
    }).catch(() => {});
    fetchAllDeployedTokens().then(list => {
      if (Array.isArray(list)) setDeployedHistory(list);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const handleFeeUpdate = (e: Event) => {
      const updated = (e as CustomEvent).detail || getTokenCreationFees();
      setDynamicFees(updated);
    };
    window.addEventListener(TOKEN_CREATION_FEES_UPDATED_EVENT, handleFeeUpdate);
    return () => window.removeEventListener(TOKEN_CREATION_FEES_UPDATED_EVENT, handleFeeUpdate);
  }, []);

  const networkDef = SUPPORTED_NETWORKS[selectedNetworkId] || SUPPORTED_NETWORKS['base-mainnet'];
  const feeConfig = dynamicFees[selectedNetworkId] || { feeAmount: 0.002, currencySymbol: networkDef.currencySymbol || 'ETH', isEnabled: true };
  const feeInfo = {
    feeAmount: feeConfig.isEnabled !== false ? feeConfig.feeAmount : 0,
    currencySymbol: feeConfig.currencySymbol || networkDef.currencySymbol
  };
  const treasuryRecipient = settings.protocolFee?.feeRecipientAddress || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';
  const rawCreatorAddr = activeAccount?.address || web3Connection?.address || '';
  const deployerAddress = selectedNetworkId === 'solana'
    ? (isValidSolanaAddress(rawCreatorAddr) ? rawCreatorAddr : (rawCreatorAddr ? deriveSolanaAddress(rawCreatorAddr) : ''))
    : rawCreatorAddr;

  // Query live on-chain balance for the selected network
  const refreshDeployerBalance = async () => {
    if (!deployerAddress) {
      setOnChainBalance(null);
      return;
    }
    setIsCheckingBalance(true);
    try {
      if (selectedNetworkId === 'solana') {
        const solBal = await fetchRealOnChainSolanaBalance(deployerAddress);
        setOnChainBalance(solBal.toFixed(6));
      } else {
        const evmBal = await fetchMainnetNativeBalance(deployerAddress, selectedNetworkId);
        setOnChainBalance(evmBal);
      }
    } catch {
      setOnChainBalance('0.0000');
    } finally {
      setIsCheckingBalance(false);
    }
  };

  useEffect(() => {
    refreshDeployerBalance();
  }, [selectedNetworkId, deployerAddress]);

  const handleSelectNetwork = (netId: NetworkId) => {
    NativeBridge.hapticFeedback('light');
    setSelectedNetworkId(netId);
    setError('');
    if (netId === 'solana') {
      if (decimals === 18) setDecimals(9);
      setTokenType('solana_spl');
    } else {
      if (decimals === 9 || tokenType === 'solana_spl') setDecimals(18);
      if (tokenType === 'solana_spl') setTokenType('standard');
    }
    if (activeNetworkId !== netId) switchNetwork(netId);
  };

  // Preset logo options for fast token creation
  const presetLogos = [
    { label: 'BaseRocky', url: '/baserocky.png' },
    { label: 'Rocket', url: 'https://images.unsplash.com/photo-1517976487544-777ec7076f8e?w=120&auto=format&fit=crop&q=80' },
    { label: 'Diamond', url: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=120&auto=format&fit=crop&q=80' },
    { label: 'Gold Bull', url: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=120&auto=format&fit=crop&q=80' },
    { label: 'AI Cyber', url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=120&auto=format&fit=crop&q=80' }
  ];

  const isId = (language || settings?.language || 'id') === 'id';

  const handleCreateToken = async () => {
    if (!tokenName.trim() || !tokenSymbol.trim() || !totalSupply.trim()) {
      setError(isId ? 'Harap isi Nama Token, Simbol, dan Total Supply.' : 'Please fill Token Name, Symbol, and Total Supply.');
      return;
    }

    if (!activeAccount && !web3Connection?.address) {
      setError(isId ? 'Dompet belum siap. Silakan buka kunci atau sambungkan dompet Anda.' : 'Wallet is not ready. Please unlock or connect your wallet.');
      return;
    }

    if (isLocked && !walletPin.trim() && !web3Connection?.isConnected) {
      setShowPinInput(true);
      setError(isId ? 'Dompet terkunci. Masukkan PIN dompet Anda untuk menandatangani deployment on-chain.' : 'Wallet is locked. Enter your wallet PIN to sign the on-chain deployment.');
      return;
    }

    setIsDeploying(true);
    setError('');
    setDeployStatusMsg(isId ? 'Memeriksa saldo & menghubungkan ke node RPC blockchain...' : 'Checking balance & connecting to blockchain RPC node...');
    NativeBridge.hapticFeedback('medium');

    const toastId = showToast({
      type: 'pending',
      title: isId ? 'Mendeploy Smart Contract On-Chain...' : 'Deploying Smart Contract On-Chain...',
      message: `${tokenName.trim()} (${tokenSymbol.trim().toUpperCase()}) • ${networkDef.name}...`,
      duration: 0
    });

    try {
      const cleanSupply = totalSupply.replace(/,/g, '');

      // Execute genuine on-chain token deployment (EVM ERC-20 bytecode or Solana SPL Mint)
      const newDeployedToken = await deployTokenOnChain({
        name: tokenName.trim(),
        symbol: tokenSymbol.trim().toUpperCase(),
        decimals: Number(decimals) || (selectedNetworkId === 'solana' ? 9 : 18),
        totalSupply: cleanSupply,
        networkId: selectedNetworkId,
        tokenType: selectedNetworkId === 'solana' ? 'solana_spl' : tokenType,
        logoUrl: logoUrl.trim() || '/baserocky.png',
        description: description.trim() || `${tokenName.trim()} deployed on-chain on ${networkDef.name}.`,
        website: website.trim(),
        telegram: telegram.trim(),
        twitter: twitter.trim(),
        pin: walletPin.trim() || undefined,
        onProgress: (_stage, msg) => {
          setDeployStatusMsg(msg);
          updateToast(toastId, { message: msg });
        }
      });

      setCreatedToken(newDeployedToken);
      setDeployedHistory(getLocalDeployedTokens());
      setIsDeploying(false);
      setDeployStatusMsg('');
      setWalletPin('');
      setShowPinInput(false);
      NativeBridge.hapticFeedback('success');
      confetti({ particleCount: 100, spread: 80, origin: { y: 0.5 } });

      updateToast(toastId, {
        type: 'success',
        title: isId ? 'Token Resmi Terdaftar On-Chain!' : 'Token Successfully Registered On-Chain!',
        message: `${newDeployedToken.name} (${newDeployedToken.symbol}) aktif di ${networkDef.name}. Contract: ${newDeployedToken.contractAddress.slice(0, 8)}...${newDeployedToken.contractAddress.slice(-6)}`,
        duration: 7000
      });

      onSuccessCreated?.(newDeployedToken);
      refreshDeployerBalance().catch(() => {});
    } catch (err: any) {
      setIsDeploying(false);
      setDeployStatusMsg('');
      const rawErrMsg = err?.shortMessage || err?.reason || err?.message || (isId ? 'Gagal membuat token di blockchain' : 'Failed to deploy token on blockchain');
      if (rawErrMsg.includes('WALLET_LOCKED_NEED_PIN')) {
        setShowPinInput(true);
      }
      const cleanErrMsg = rawErrMsg.replace('WALLET_LOCKED_NEED_PIN:', '').trim();
      setError(cleanErrMsg);
      updateToast(toastId, {
        type: 'error',
        title: isId ? 'Gagal Deploy Token On-Chain' : 'Token Deployment Failed',
        message: cleanErrMsg,
        duration: 8000
      });
      NativeBridge.hapticFeedback('error');
    }
  };

  const balNum = onChainBalance !== null ? parseFloat(onChainBalance) : null;
  const isBalanceBelowFee = balNum !== null && feeInfo.feeAmount > 0 && balNum < feeInfo.feeAmount;

  return (
    <div className="fixed inset-0 z-50 bg-[#0d1117] flex flex-col justify-between p-4 sm:p-6 overflow-y-auto overscroll-none select-none animate-fade-in">
      <div className="max-w-md mx-auto w-full space-y-4 pb-6">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-[#212835] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#00f0ff]/20 to-[#00d182]/20 border border-[#00f0ff]/40 flex items-center justify-center text-[#00f0ff]">
              <Coins className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white flex items-center gap-1.5">
                <span>{t('multiChainTokenFactory')}</span>
                <Sparkles className="w-3.5 h-3.5 text-[#00f0ff]" />
              </h2>
              <p className="text-xs text-slate-400">{t('tokenFactoryDesc')}</p>
            </div>
          </div>
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onClose();
            }}
            className="p-2 text-slate-400 hover:text-white rounded-full hover:bg-[#161c24] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher when not showing final receipt */}
        {!createdToken && (
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#161c24] border border-[#212835] rounded-2xl">
            <button
              type="button"
              onClick={() => setActiveModalTab('create')}
              className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                activeModalTab === 'create'
                  ? 'bg-[#00f0ff] text-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isId ? 'Buat Token On-Chain' : 'Deploy Token'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveModalTab('history');
                fetchAllDeployedTokens().then(list => {
                  if (Array.isArray(list)) setDeployedHistory(list);
                }).catch(() => {});
              }}
              className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                activeModalTab === 'history'
                  ? 'bg-[#00f0ff] text-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>{isId ? `Terdaftar (${deployedHistory.length})` : `Deployed (${deployedHistory.length})`}</span>
            </button>
          </div>
        )}

        {createdToken ? (
          /* Verified On-Chain Success Screen */
          <div className="space-y-4 animate-fade-in py-2">
            <div className="p-5 bg-emerald-500/10 border border-emerald-500/30 rounded-3xl text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold mb-1.5">
                  <ShieldCheck className="w-3 h-3" />
                  <span>
                    {createdToken.blockNumber
                      ? (selectedNetworkId === 'solana'
                          ? (isId ? `Slot #${createdToken.blockNumber} Terverifikasi` : `Slot #${createdToken.blockNumber} Verified`)
                          : (isId ? `Block #${createdToken.blockNumber} Terverifikasi` : `Block #${createdToken.blockNumber} Verified`))
                      : (isId ? 'Bytecode / Mint Aktif On-Chain' : 'On-Chain Verified')}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-white">{createdToken.name} ({createdToken.symbol})</h3>
                <p className="text-xs text-emerald-400 font-medium">{t('tokenSuccessfullyDeployed')}</p>
              </div>

              <div className="p-3 bg-[#0d1117] rounded-2xl border border-[#212835] text-left space-y-2 text-xs">
                <div className="flex justify-between items-center text-slate-400">
                  <span>{isId ? 'Jaringan Blockchain:' : 'Blockchain Network:'}</span>
                  <span className="font-semibold text-white">{(SUPPORTED_NETWORKS[createdToken.networkId] || networkDef).name}</span>
                </div>
                <div className="flex justify-between items-center text-slate-400">
                  <span>{isId ? 'Standar Kontrak:' : 'Token Standard:'}</span>
                  <span className="font-mono text-emerald-400 font-bold">
                    {createdToken.networkId === 'solana' ? 'Solana SPL Mint' : createdToken.networkId === 'bsc' ? 'BEP-20' : 'ERC-20'}
                  </span>
                </div>
                <div className="flex justify-between items-center text-slate-400">
                  <span>{t('totalSupply')}:</span>
                  <span className="font-mono text-white font-bold">{createdToken.totalSupply}</span>
                </div>
                <div className="flex justify-between items-center text-slate-400">
                  <span>{t('decimals')}:</span>
                  <span className="font-mono text-white">{createdToken.decimals}</span>
                </div>
                <div className="flex justify-between items-center text-slate-400">
                  <span>{createdToken.networkId === 'solana' ? 'Mint Address:' : t('contractAddress') + ':'}</span>
                  <button
                    type="button"
                    onClick={() => {
                      NativeBridge.copyToClipboard(createdToken.contractAddress);
                      showToast({ type: 'info', title: isId ? 'Disalin!' : 'Copied!', message: createdToken.contractAddress });
                    }}
                    className="font-mono text-[#00f0ff] font-semibold flex items-center gap-1 hover:underline"
                  >
                    <span>{createdToken.contractAddress.slice(0, 8)}...{createdToken.contractAddress.slice(-6)}</span>
                    <Copy className="w-3 h-3" />
                  </button>
                </div>
                <div className="flex justify-between items-center text-slate-400">
                  <span>Deployment TxHash:</span>
                  <a
                    href={createdToken.explorerTxUrl || getExplorerTxUrl(createdToken.networkId, createdToken.deploymentTxHash)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[#00f0ff] hover:underline flex items-center gap-1"
                  >
                    <span>{createdToken.deploymentTxHash.slice(0, 8)}...{createdToken.deploymentTxHash.slice(-6)}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                {createdToken.feeTxHash && createdToken.feeTxHash !== createdToken.deploymentTxHash && (
                  <div className="flex justify-between items-center text-slate-400">
                    <span>Fee TxHash:</span>
                    <a
                      href={getExplorerTxUrl(createdToken.networkId, createdToken.feeTxHash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-emerald-400 hover:underline flex items-center gap-1"
                    >
                      <span>{createdToken.feeTxHash.slice(0, 8)}...{createdToken.feeTxHash.slice(-6)}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
                <div className="flex justify-between items-center text-slate-400">
                  <span>Creation Fee:</span>
                  <span className="font-mono text-emerald-400">{createdToken.creationFeePaid} {createdToken.creationFeeCurrency}</span>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => {
                    NativeBridge.copyToClipboard(createdToken.contractAddress);
                    showToast({ type: 'info', title: isId ? 'Disalin!' : 'Copied!', message: isId ? 'Alamat smart contract disalin ke clipboard.' : 'Contract address copied to clipboard.' });
                  }}
                  className="flex-1 py-2.5 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-xl text-xs font-bold text-white transition-all"
                >
                  {t('copyContractAddress')}
                </button>
                <a
                  href={createdToken.explorerTokenUrl || getExplorerTokenUrl(createdToken.networkId, createdToken.contractAddress)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-2.5 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all"
                >
                  <span>{t('openExplorer')}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {/* Direct Launchpad Connections: Presale, Real On-Chain DEX Liquidity, Futures Market */}
            <div className="p-3.5 bg-[#121923] border border-[#212835] rounded-2xl space-y-2.5">
              <div className="text-[11px] font-extrabold text-slate-200 flex items-center gap-1.5">
                <Rocket className="w-3.5 h-3.5 text-amber-400" />
                <span>{isId ? 'Lanjutkan Langsung ke Launchpad & Market' : 'Launch Directly to Ecosystem'}</span>
              </div>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => setLaunchpadTarget({ token: createdToken, tab: 'presale' })}
                  className="w-full py-3 bg-amber-400 hover:bg-amber-300 text-black font-extrabold rounded-xl text-xs flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                >
                  <Rocket className="w-4 h-4" />
                  <span>{isId ? 'Ajukan Presale Token Ini' : 'Launch Presale for This Token'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLaunchpadTarget({ token: createdToken, tab: 'dex' })}
                  className="w-full py-3 bg-gradient-to-r from-[#00f0ff] to-[#00ffa3] hover:from-[#00d8e6] hover:to-[#00e693] text-black font-extrabold rounded-xl text-xs flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                >
                  <Droplets className="w-4 h-4" />
                  <span>{isId ? 'Listing DEX & Tambah Likuiditas Nyata' : 'List on DEX & Add Real Liquidity'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLaunchpadTarget({ token: createdToken, tab: 'futures' })}
                  className="w-full py-3 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-300 font-extrabold rounded-xl text-xs flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                >
                  <TrendingUp className="w-4 h-4" />
                  <span>{isId ? 'Listing di Market Futures Rocky Wallet' : 'List on Rocky Wallet Futures Market'}</span>
                </button>
              </div>
              {onAddLiquidity && (
                <button
                  type="button"
                  onClick={() => {
                    onAddLiquidity(createdToken);
                    onClose();
                  }}
                  className="w-full py-2 text-[11px] text-slate-400 hover:text-[#00f0ff] font-semibold"
                >
                  {isId ? 'Buka Menu Likuiditas Trade View →' : 'Open Trade View Liquidity Tab →'}
                </button>
              )}
            </div>

            <button
              onClick={onClose}
              className="w-full py-3 bg-[#1c2430] hover:bg-[#252e3e] border border-[#2b3749] text-white font-bold rounded-2xl text-xs transition-all"
            >
              {t('doneAndGoToWallet')}
            </button>
          </div>
        ) : activeModalTab === 'history' ? (
          /* On-Chain Deployed Token Registry History */
          <div className="space-y-3 animate-fade-in">
            {deployedHistory.length === 0 ? (
              <div className="p-6 bg-[#161c24] border border-[#212835] rounded-3xl text-center text-xs text-slate-400">
                {isId ? 'Belum ada token on-chain yang di-deploy.' : 'No on-chain deployed tokens yet.'}
              </div>
            ) : (
              deployedHistory.map(tok => {
                const net = SUPPORTED_NETWORKS[tok.networkId] || SUPPORTED_NETWORKS['base-mainnet'];
                const tokenUrl = tok.explorerTokenUrl || getExplorerTokenUrl(tok.networkId, tok.contractAddress);
                const txUrl = tok.explorerTxUrl || getExplorerTxUrl(tok.networkId, tok.deploymentTxHash);
                return (
                  <div key={tok.id} className="p-3.5 bg-[#161c24] border border-[#212835] rounded-2xl space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={tok.logoUrl || '/baserocky.png'}
                          alt={tok.symbol}
                          className="w-8 h-8 rounded-full object-cover border border-[#212835]"
                          onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/baserocky.png'; }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white truncate">
                            {tok.name} <span className="text-[#00f0ff]">({tok.symbol})</span>
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {net.shortName || net.name} • {tok.totalSupply}
                          </div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                        {tok.blockNumber ? `#${tok.blockNumber}` : (isId ? 'Terverifikasi' : 'Verified')}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] bg-[#0d1117] px-2.5 py-1.5 rounded-xl border border-[#212835]">
                      <span className="font-mono text-slate-300 truncate max-w-[190px]">{tok.contractAddress}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            NativeBridge.copyToClipboard(tok.contractAddress);
                            showToast({ type: 'info', title: isId ? 'Disalin!' : 'Copied!', message: tok.contractAddress });
                          }}
                          className="text-slate-400 hover:text-white"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <a href={tokenUrl} target="_blank" rel="noopener noreferrer" className="text-[#00f0ff] hover:underline flex items-center gap-0.5 font-semibold">
                          <span>Token</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        {tok.deploymentTxHash && (
                          <a href={txUrl} target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:underline flex items-center gap-0.5 font-semibold">
                            <span>Tx</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setLaunchpadTarget({ token: tok, tab: 'presale' })}
                        className="py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[10px] font-bold flex items-center justify-center gap-1"
                      >
                        <Rocket className="w-3 h-3" />
                        <span>Presale</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLaunchpadTarget({ token: tok, tab: 'dex' })}
                        className="py-1.5 rounded-lg bg-[#00f0ff]/10 hover:bg-[#00f0ff]/20 border border-[#00f0ff]/30 text-[#00f0ff] text-[10px] font-bold flex items-center justify-center gap-1"
                      >
                        <Droplets className="w-3 h-3" />
                        <span>DEX &amp; LP</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLaunchpadTarget({ token: tok, tab: 'futures' })}
                        className="py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold flex items-center justify-center gap-1"
                      >
                        <TrendingUp className="w-3 h-3" />
                        <span>Futures</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          /* Form Screen */
          <div className="space-y-4">
            {/* 1. Network Selection */}
            <div className="p-4 bg-[#161c24] border border-[#212835] rounded-3xl space-y-2.5">
              <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#00f0ff]" />
                <span>{t('targetNetwork')}</span>
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {(['base-mainnet', 'ethereum', 'robinhood-chain', 'solana', 'bsc', 'arbitrum', 'polygon', 'avalanche', 'optimism', 'morph'] as NetworkId[]).map(netId => {
                  const net = SUPPORTED_NETWORKS[netId];
                  if (!net) return null;
                  const isSel = selectedNetworkId === netId;
                  return (
                    <button
                      key={netId}
                      type="button"
                      onClick={() => handleSelectNetwork(netId)}
                      className={`p-2 rounded-2xl border text-left transition-all flex flex-col items-center justify-center gap-1 ${
                        isSel
                          ? 'bg-[#00f0ff]/10 border-[#00f0ff] text-white font-bold shadow-sm'
                          : 'bg-[#0d1117] border-[#212835] text-slate-400 hover:text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      <span className="text-xs font-extrabold truncate max-w-full">{net.shortName || net.name}</span>
                      <span className="text-[10px] text-slate-500 font-mono">
                        {dynamicFees[netId]?.isEnabled !== false ? `${dynamicFees[netId]?.feeAmount ?? 0.002} ${dynamicFees[netId]?.currencySymbol || 'ETH'}` : (isId ? 'GRATIS' : 'FREE')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Token Details */}
            <div className="p-4 bg-[#161c24] border border-[#212835] rounded-3xl space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300">{t('tokenName')} *</label>
                <input
                  type="text"
                  placeholder={isId ? 'Contoh: BaseRocky Diamond' : 'e.g.: BaseRocky Diamond'}
                  value={tokenName}
                  onChange={e => setTokenName(e.target.value)}
                  className="w-full bg-[#0d1117] border border-[#212835] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">{t('tokenSymbol')} *</label>
                  <input
                    type="text"
                    placeholder={isId ? 'Contoh: DIAMOND' : 'e.g.: DIAMOND'}
                    value={tokenSymbol}
                    onChange={e => setTokenSymbol(e.target.value.toUpperCase())}
                    className="w-full bg-[#0d1117] border border-[#212835] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-slate-600 uppercase font-mono font-bold focus:outline-none focus:border-[#00f0ff]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">{t('decimals')}</label>
                  <input
                    type="number"
                    min={0}
                    max={selectedNetworkId === 'solana' ? 9 : 18}
                    value={decimals}
                    onChange={e => setDecimals(Number(e.target.value))}
                    className="w-full bg-[#0d1117] border border-[#212835] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-slate-600 font-mono focus:outline-none focus:border-[#00f0ff]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300">{t('totalSupply')} *</label>
                <input
                  type="text"
                  placeholder="1,000,000,000"
                  value={totalSupply}
                  onChange={e => setTotalSupply(e.target.value)}
                  className="w-full bg-[#0d1117] border border-[#212835] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-slate-600 font-mono font-bold focus:outline-none focus:border-[#00f0ff]"
                />
              </div>

              {/* Token Standard / Type Selection */}
              <div className="space-y-1.5 pt-1">
                <label className="text-xs font-bold text-slate-300">{t('tokenType')}</label>
                {selectedNetworkId === 'solana' ? (
                  <div className="p-2.5 rounded-xl bg-[#00f0ff]/10 border border-[#00f0ff]/40 text-xs text-white font-semibold flex items-center justify-between">
                    <span>Solana SPL Token (TokenkegQfe...Q5DA)</span>
                    <span className="text-[10px] font-mono text-[#00f0ff]">Mainnet-Beta</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: 'standard', label: 'Standard ERC-20' },
                      { id: 'mintable', label: 'Mintable & Burn' }
                    ].map(item => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTokenType(item.id as any)}
                        className={`py-2 px-2 rounded-xl text-[11px] font-semibold border text-center transition-all ${
                          tokenType === item.id
                            ? 'bg-[#00f0ff]/10 border-[#00f0ff] text-white font-bold'
                            : 'bg-[#0d1117] border-[#212835] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 3. Logo & Social Media */}
            <div className="p-4 bg-[#161c24] border border-[#212835] rounded-3xl space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <ImageIcon className="w-3.5 h-3.5 text-[#00f0ff]" />
                    <span>{t('tokenLogoUrl')}</span>
                  </span>
                </label>
                <input
                  type="text"
                  placeholder="https://example.com/logo.png"
                  value={logoUrl}
                  onChange={e => setLogoUrl(e.target.value)}
                  className="w-full bg-[#0d1117] border border-[#212835] rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]"
                />

                {/* Preset Logo Quick Select */}
                <div className="flex items-center gap-2 pt-1 flex-wrap">
                  <span className="text-[10px] text-slate-400">{t('quickSelect')}</span>
                  {presetLogos.map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setLogoUrl(p.url)}
                      className="text-[10px] px-2 py-0.5 rounded-full bg-[#0d1117] hover:bg-[#1c2430] border border-[#212835] text-slate-300"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300">{t('projectDescription')}</label>
                <textarea
                  rows={2}
                  placeholder={isId ? 'Deskripsi singkat mengenai utilitas dan roadmap token...' : 'Short description about token utility and roadmap...'}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  className="w-full bg-[#0d1117] border border-[#212835] rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="Website"
                  value={website}
                  onChange={e => setWebsite(e.target.value)}
                  className="bg-[#0d1117] border border-[#212835] rounded-xl px-2.5 py-2 text-[11px] text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]"
                />
                <input
                  type="text"
                  placeholder="Telegram"
                  value={telegram}
                  onChange={e => setTelegram(e.target.value)}
                  className="bg-[#0d1117] border border-[#212835] rounded-xl px-2.5 py-2 text-[11px] text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]"
                />
                <input
                  type="text"
                  placeholder="X (Twitter)"
                  value={twitter}
                  onChange={e => setTwitter(e.target.value)}
                  className="bg-[#0d1117] border border-[#212835] rounded-xl px-2.5 py-2 text-[11px] text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]"
                />
              </div>
            </div>

            {/* On-Chain Preflight Summary */}
            <div className="p-3.5 bg-[#161c24] border border-[#212835] rounded-2xl space-y-2 text-xs">
              <div className="flex justify-between items-center text-slate-400">
                <span className="flex items-center gap-1">
                  <Wallet className="w-3.5 h-3.5 text-[#00f0ff]" />
                  <span>{isId ? 'Dompet Deployer:' : 'Deployer Wallet:'}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (deployerAddress) {
                      NativeBridge.copyToClipboard(deployerAddress);
                      showToast({ type: 'info', title: isId ? 'Alamat Disalin' : 'Address Copied', message: deployerAddress });
                    }
                  }}
                  className="font-mono text-slate-200 text-[11px] hover:text-[#00f0ff] flex items-center gap-1"
                >
                  <span>{deployerAddress ? `${deployerAddress.slice(0, 7)}...${deployerAddress.slice(-5)}` : '-'}</span>
                  {deployerAddress && <Copy className="w-3 h-3" />}
                </button>
              </div>
              <div className="flex justify-between items-center text-slate-400">
                <span>{isId ? `Saldo On-Chain (${networkDef.currencySymbol}):` : `On-Chain Balance (${networkDef.currencySymbol}):`}</span>
                <span className={`font-mono font-bold flex items-center gap-1.5 ${isBalanceBelowFee ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {isCheckingBalance ? (
                    <RefreshCw className="w-3 h-3 animate-spin" />
                  ) : (
                    <span>{onChainBalance ?? '...'} {networkDef.currencySymbol}</span>
                  )}
                </span>
              </div>
              <div className="flex justify-between items-center text-slate-400">
                <span>{isId ? 'Biaya Pembuatan On-Chain:' : 'On-Chain Creation Fee:'}</span>
                <span className="font-bold text-[#00f0ff] font-mono">
                  {feeInfo.feeAmount} {feeInfo.currencySymbol} + Gas
                </span>
              </div>
              <div className="flex justify-between items-center text-slate-400">
                <span>Developer Treasury:</span>
                <span className="font-mono text-slate-300 text-[11px]">{treasuryRecipient.slice(0, 8)}...{treasuryRecipient.slice(-6)}</span>
              </div>
              <div className="flex justify-between items-center text-slate-400 border-t border-[#212835] pt-1.5">
                <span>{isId ? 'Verifikasi On-Chain:' : 'On-Chain Verification:'}</span>
                <span className="text-emerald-400 font-semibold flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{selectedNetworkId === 'solana' ? 'Real SPL Token Mint' : 'Real ERC-20 Bytecode'}</span>
                </span>
              </div>
            </div>

            {isBalanceBelowFee && (
              <div className="text-xs text-amber-300 bg-amber-500/10 p-3 rounded-2xl border border-amber-500/30 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <span>
                  {isId
                    ? `Saldo ${networkDef.currencySymbol} on-chain Anda (${onChainBalance}) belum mencukupi biaya deployment (${feeInfo.feeAmount} ${feeInfo.currencySymbol} + gas/sewa akun). Deposit ${networkDef.currencySymbol} ke alamat di atas agar transaksi dapat terdaftar di blockchain.`
                    : `Your on-chain ${networkDef.currencySymbol} balance (${onChainBalance}) is below the required deployment fee (${feeInfo.feeAmount} ${feeInfo.currencySymbol} + gas/rent).`}
                </span>
              </div>
            )}

            {(showPinInput || (isLocked && !web3Connection?.isConnected)) && (
              <div className="p-3.5 bg-[#161c24] border border-[#00f0ff]/30 rounded-2xl space-y-2">
                <label className="text-xs font-bold text-[#00f0ff] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>{isId ? 'PIN Dompet (Wajib untuk Tanda Tangan On-Chain)' : 'Wallet PIN (Required for On-Chain Signing)'}</span>
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  placeholder={isId ? 'Masukkan PIN dompet Anda...' : 'Enter your wallet PIN...'}
                  value={walletPin}
                  onChange={e => setWalletPin(e.target.value)}
                  className="w-full bg-[#0d1117] border border-[#212835] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]"
                />
              </div>
            )}

            {isDeploying && deployStatusMsg && (
              <div className="text-xs text-[#00f0ff] bg-[#00f0ff]/10 p-3 rounded-2xl border border-[#00f0ff]/20 flex items-center gap-2 animate-pulse">
                <RefreshCw className="w-4 h-4 animate-spin shrink-0 text-[#00f0ff]" />
                <span>{deployStatusMsg}</span>
              </div>
            )}

            {error && (
              <div className="text-xs text-[#ff3b69] bg-[#ff3b69]/10 p-3 rounded-2xl border border-[#ff3b69]/20">
                {error}
              </div>
            )}

            {/* Action Button */}
            <button
              disabled={isDeploying}
              onClick={handleCreateToken}
              className={`w-full py-4 font-extrabold text-base rounded-full shadow-lg transition-all text-center flex items-center justify-center gap-2 cursor-pointer ${
                isDeploying
                  ? 'bg-[#153b40] text-[#2c757c] cursor-not-allowed'
                  : 'bg-[#00f0ff] hover:bg-[#00d8e6] text-black shadow-[#00f0ff]/20 active:scale-[0.98]'
              }`}
            >
              {isDeploying ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  <span className="truncate max-w-[280px]">{deployStatusMsg || t('deployingToken')}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{t('deployTokenNow')} ({feeInfo.feeAmount} {feeInfo.currencySymbol})</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {launchpadTarget && (
        <TokenLaunchpadModal
          token={launchpadTarget.token}
          initialTab={launchpadTarget.tab}
          onClose={() => setLaunchpadTarget(null)}
        />
      )}
    </div>
  );
};
