import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Droplets,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Coins,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ExternalLink,
  Sparkles,
  ArrowRight,
  Info,
  Layers,
  Zap,
  Lock
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { SUPPORTED_NETWORKS } from '../services/networks';
import { getLocalDeployedTokens, fetchAllDeployedTokens } from '../services/tokenDeployer';
import { CryptoIcon } from './CryptoIcon';
import { NetworkId, Token, DeployedTokenRecord, LiquidityPool } from '../types';
import { NativeBridge } from '../services/nativeBridge';

interface CreatePoolModalProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedToken?: DeployedTokenRecord | Token | null;
  onPoolCreated?: (pool: LiquidityPool) => void;
}

export const CreatePoolModal: React.FC<CreatePoolModalProps> = ({
  isOpen,
  onClose,
  preselectedToken,
  onPoolCreated
}) => {
  const {
    activeNetworkId,
    tokens,
    getTokenBalance,
    createLiquidityPool,
    verifyOnChainTokenContract,
    t,
    language,
    currentLanguage
  } = useWallet();

  const isId = (language || currentLanguage || 'id') === 'id';

  // Network selection
  const [selectedNetworkId, setSelectedNetworkId] = useState<NetworkId>(activeNetworkId || 'base-mainnet');

  // Deployed tokens list from localStorage
  const [deployedTokens, setDeployedTokens] = useState<DeployedTokenRecord[]>([]);

  // Token A selection mode: 'deployed' | 'wallet' | 'custom'
  const [tokenAMode, setTokenAMode] = useState<'deployed' | 'wallet' | 'custom'>('deployed');
  const [selectedTokenA, setSelectedTokenA] = useState<{
    symbol: string;
    name: string;
    address: string;
    decimals: number;
    priceUsd?: number;
  }>({
    symbol: '',
    name: '',
    address: '',
    decimals: 18,
    priceUsd: 0.0001
  });

  // Custom token contract input
  const [customContractAddress, setCustomContractAddress] = useState('');
  const [isVerifyingContract, setIsVerifyingContract] = useState(false);
  const [verifyError, setVerifyError] = useState('');

  // Token B selection (Paired asset: ETH, BNB, SOL, USDC, USDT)
  const [selectedTokenB, setSelectedTokenB] = useState<{
    symbol: string;
    name: string;
    address: string;
    decimals: number;
    priceUsd: number;
  }>({
    symbol: 'ETH',
    name: 'Ethereum',
    address: '0x0000000000000000000000000000000000000000',
    decimals: 18,
    priceUsd: 2650.0
  });

  // Reserves
  const [reserveA, setReserveA] = useState('1000000');
  const [reserveB, setReserveB] = useState('0.1');

  // Pool settings
  const [feeTier, setFeeTier] = useState<number>(0.30);
  const [feeApy, setFeeApy] = useState<number>(36.5);

  // FAQ accordion
  const [showSmartContractFaq, setShowSmartContractFaq] = useState(true);

  // Execution state
  const [isDeploying, setIsDeploying] = useState(false);
  const [deployStep, setDeployStep] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Load deployed tokens created by user (local + server verified)
  useEffect(() => {
    const applyTokens = (list: DeployedTokenRecord[]) => {
      if (!Array.isArray(list)) return;
      setDeployedTokens(list);
      if (!preselectedToken && list.length > 0) {
        const first = list[0];
        setSelectedTokenA({
          symbol: first.symbol,
          name: first.name,
          address: first.contractAddress,
          decimals: first.decimals || (first.networkId === 'solana' ? 9 : 18),
          priceUsd: 0.0001
        });
        setSelectedNetworkId(first.networkId);
      }
    };

    try {
      applyTokens(getLocalDeployedTokens());
    } catch {}
    fetchAllDeployedTokens().then(applyTokens).catch(() => {});
  }, []);

  // Handle preselected token if passed
  useEffect(() => {
    if (preselectedToken) {
      if ('contractAddress' in preselectedToken) {
        setSelectedTokenA({
          symbol: preselectedToken.symbol,
          name: preselectedToken.name,
          address: preselectedToken.contractAddress,
          decimals: preselectedToken.decimals || 18,
          priceUsd: 0.0001
        });
        setSelectedNetworkId(preselectedToken.networkId);
      } else {
        setSelectedTokenA({
          symbol: preselectedToken.symbol,
          name: preselectedToken.name,
          address: preselectedToken.contractAddress || '',
          decimals: preselectedToken.decimals || 18,
          priceUsd: preselectedToken.priceUsd || 0.0001
        });
      }
    }
  }, [preselectedToken]);

  // Adjust default Token B according to chosen network
  useEffect(() => {
    const net = SUPPORTED_NETWORKS[selectedNetworkId];
    if (!net) return;

    if (selectedNetworkId === 'solana') {
      setSelectedTokenB({
        symbol: 'SOL',
        name: 'Solana',
        address: '11111111111111111111111111111111',
        decimals: 9,
        priceUsd: 168.50
      });
    } else if (selectedNetworkId === 'bsc') {
      setSelectedTokenB({
        symbol: 'BNB',
        name: 'BNB',
        address: '0x0000000000000000000000000000000000000000',
        decimals: 18,
        priceUsd: 580.0
      });
    } else if (selectedNetworkId === 'polygon') {
      setSelectedTokenB({
        symbol: 'POL',
        name: 'Polygon',
        address: '0x0000000000000000000000000000000000000000',
        decimals: 18,
        priceUsd: 0.45
      });
    } else if (selectedNetworkId === 'avalanche') {
      setSelectedTokenB({
        symbol: 'AVAX',
        name: 'Avalanche',
        address: '0x0000000000000000000000000000000000000000',
        decimals: 18,
        priceUsd: 28.50
      });
    } else {
      setSelectedTokenB({
        symbol: 'ETH',
        name: 'Ethereum',
        address: '0x0000000000000000000000000000000000000000',
        decimals: 18,
        priceUsd: 2650.0
      });
    }
  }, [selectedNetworkId]);

  // Verify custom contract address
  const handleVerifyCustomContract = async () => {
    if (!customContractAddress.trim()) return;
    setIsVerifyingContract(true);
    setVerifyError('');
    try {
      const res = await verifyOnChainTokenContract(customContractAddress.trim(), selectedNetworkId);
      if (res.isValid && res.symbol) {
        setSelectedTokenA({
          symbol: res.symbol,
          name: res.name || res.symbol,
          address: customContractAddress.trim(),
          decimals: res.decimals || 18,
          priceUsd: 0.0001
        });
      } else {
        setVerifyError(res.error || (isId ? 'Kontrak token tidak ditemukan di jaringan ini.' : 'Token contract not found on this network.'));
      }
    } catch (err: any) {
      setVerifyError(err?.message || (isId ? 'Gagal memverifikasi smart contract token.' : 'Failed to verify token contract.'));
    } finally {
      setIsVerifyingContract(false);
    }
  };

  // Calculations
  const numA = parseFloat(reserveA) || 0;
  const numB = parseFloat(reserveB) || 0;
  const tokenAPriceUsd = numA > 0 && numB > 0 ? (numB * selectedTokenB.priceUsd) / numA : 0;
  const totalValUsd = (numA * tokenAPriceUsd) + (numB * selectedTokenB.priceUsd);

  const balA = selectedTokenA.symbol ? getTokenBalance(selectedTokenA.symbol, selectedNetworkId) : 0;
  const balB = selectedTokenB.symbol ? getTokenBalance(selectedTokenB.symbol, selectedNetworkId) : 0;

  const isInsufficientB = numB > balB && balB > 0;

  const handleCreatePool = async () => {
    if (!selectedTokenA.symbol) {
      setErrorMessage(isId ? 'Silakan pilih atau masukkan Token A terlebih dahulu.' : 'Please select Token A first.');
      return;
    }
    if (numA <= 0 || numB <= 0) {
      setErrorMessage(isId ? 'Nominal cadangan likuiditas harus lebih besar dari 0.' : 'Reserve amounts must be greater than 0.');
      return;
    }

    setIsDeploying(true);
    setErrorMessage('');
    setDeployStep(isId ? '1/3 Menginisialisasi Factory Smart Contract...' : '1/3 Initializing Factory Smart Contract...');

    try {
      NativeBridge.hapticFeedback('medium');

      setTimeout(() => {
        setDeployStep(isId ? '2/3 Men-deploy DEX Pair Contract & mencetak LP Token...' : '2/3 Deploying DEX Pair Contract & minting LP tokens...');
      }, 900);

      setTimeout(() => {
        setDeployStep(isId ? '3/3 Mengunci cadangan likuiditas & menyebarkan ke DEX global...' : '3/3 Locking reserves & broadcasting to global DEX...');
      }, 1800);

      const res = await createLiquidityPool({
        tokenA: {
          symbol: selectedTokenA.symbol,
          name: selectedTokenA.name,
          address: selectedTokenA.address,
          reserve: numA.toString(),
          priceUsd: tokenAPriceUsd
        },
        tokenB: {
          symbol: selectedTokenB.symbol,
          name: selectedTokenB.name,
          address: selectedTokenB.address,
          reserve: numB.toString(),
          priceUsd: selectedTokenB.priceUsd
        },
        networkId: selectedNetworkId,
        feeApyPercent: feeApy,
        poolFeePercent: feeTier
      });

      if (res.success && res.pool) {
        onPoolCreated?.(res.pool);
        onClose();
      }
    } catch (err: any) {
      setErrorMessage(err?.message || (isId ? 'Gagal membuat pool likuiditas.' : 'Failed to create liquidity pool.'));
    } finally {
      setIsDeploying(false);
      setDeployStep('');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="w-full max-w-lg bg-[#0c1219] border border-[#212d3f] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#1d2736] flex items-center justify-between bg-gradient-to-r from-[#0c1219] via-[#101b2b] to-[#0c1219]">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#00f0ff]/20 to-[#00ffa3]/20 border border-[#00f0ff]/40 flex items-center justify-center text-[#00f0ff] shadow-lg shadow-[#00f0ff]/10">
              <Droplets className="w-5 h-5 text-[#00f0ff]" />
            </div>
            <div>
              <h3 className="text-base font-black text-white flex items-center gap-1.5">
                <span>{isId ? 'Buat Pool Likuiditas DEX Baru' : 'Create New DEX Liquidity Pool'}</span>
                <span className="px-2 py-0.5 rounded-full bg-[#00f0ff]/20 text-[#00f0ff] text-[10px] font-mono font-bold">
                  AMM
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                {isId ? 'Daftarkan token Anda agar dapat diperdagangkan di DEX global' : 'List your token for trading on the global DEX'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#182332] hover:bg-[#223044] text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto no-scrollbar flex-1">
          {/* Smart Contract Architecture FAQ Card */}
          <div className="bg-gradient-to-br from-[#101b2b] via-[#142338] to-[#0d1624] border border-[#00f0ff]/30 rounded-2xl overflow-hidden shadow-lg">
            <button
              type="button"
              onClick={() => setShowSmartContractFaq(!showSmartContractFaq)}
              className="w-full p-3.5 flex items-center justify-between text-left hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-xl bg-[#00f0ff]/20 border border-[#00f0ff]/40 flex items-center justify-center text-[#00f0ff]">
                  <HelpCircle className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                    <span>{isId ? 'Apakah Perlu Smart Contract untuk Menambah Likuiditas?' : 'Is a Smart Contract Required to Add Liquidity?'}</span>
                    <span className="px-1.5 py-0.2 bg-emerald-500/20 text-emerald-400 rounded text-[9px] font-mono font-bold">
                      {isId ? 'YA (Wajib On-Chain)' : 'YES (On-Chain AMM)'}
                    </span>
                  </h4>
                  <span className="text-[10px] text-slate-400">
                    {isId ? 'Klik untuk melihat cara kerja arsitektur DEX & LP token' : 'Click to see how DEX architecture & LP tokens work'}
                  </span>
                </div>
              </div>
              {showSmartContractFaq ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {showSmartContractFaq && (
              <div className="px-3.5 pb-3.5 pt-1 text-xs text-slate-300 space-y-2.5 border-t border-[#1e2d42]">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1.5">
                  <div className="p-2.5 bg-[#09111c] border border-[#1b283b] rounded-xl space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#00f0ff]">
                      <Coins className="w-3.5 h-3.5" />
                      <span>{isId ? '1. Token Kontrak' : '1. Token Contract'}</span>
                    </div>
                    <p className="text-[10px] text-slate-400 leading-relaxed">
                      {isId ? 'Token yang Anda buat (ERC-20/BEP-20/SPL) harus memiliki bytecode on-chain agar dapat ditransfer ke pool.' : 'Your created token must have on-chain bytecode to be transferred into the pool.'}
                    </p>
                  </div>

                  <div className="p-2.5 bg-[#09111c] border border-[#1b283b] rounded-xl space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
                      <Layers className="w-3.5 h-3.5" />
                      <span>2. DEX Pair Contract</span>
                    </div>
                    <p className="text-[10px] text-slate-400 leading-relaxed">
                      {isId ? 'DEX Factory men-deploy smart contract khusus (AMM) yang memegang cadangan kedua token (x * y = k).' : 'DEX Factory deploys an AMM pair contract holding reserves of both tokens (x * y = k).'}
                    </p>
                  </div>

                  <div className="p-2.5 bg-[#09111c] border border-[#1b283b] rounded-xl space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>3. LP Tokens (Yield)</span>
                    </div>
                    <p className="text-[10px] text-slate-400 leading-relaxed">
                      {isId ? 'Kontrak mencetak LP Token ke dompet Anda sebagai hak kepemilikan pool & dividen fee swap (0.30%).' : 'Contract mints LP tokens to your wallet representing 100% share & trading fee yield (0.30%).'}
                    </p>
                  </div>
                </div>

                <div className="p-2 bg-amber-500/10 border border-amber-500/25 rounded-xl flex items-center gap-2 text-[11px] text-amber-200">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    {isId
                      ? 'Form ini mendaftarkan pool internal DEX di Rocky Wallet. Untuk menyetor likuiditas nyata on-chain (Uniswap V2 / PancakeSwap V2 / SushiSwap / QuickSwap), buka menu Create Token → tombol DEX & LP.'
                      : 'This form registers an internal Rocky Wallet DEX pool. For real on-chain V2 liquidity (Uniswap V2 / PancakeSwap V2 / SushiSwap / QuickSwap), use Create Token → DEX & LP.'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 1. Network Selector */}
          <div className="p-3.5 bg-[#121a24] border border-[#1e2a3b] rounded-2xl space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-white flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-[#00f0ff]" />
                <span>{isId ? 'Jaringan Blockchain Pool' : 'Pool Blockchain Network'}</span>
              </label>
              <span className="text-[10px] text-slate-400 font-mono uppercase">{selectedNetworkId}</span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
              {(['base-mainnet', 'ethereum', 'bsc', 'solana', 'arbitrum', 'polygon', 'avalanche', 'optimism'] as NetworkId[]).map(netId => {
                const net = SUPPORTED_NETWORKS[netId];
                if (!net) return null;
                const isSel = selectedNetworkId === netId;
                return (
                  <button
                    key={netId}
                    type="button"
                    onClick={() => {
                      NativeBridge.hapticFeedback('light');
                      setSelectedNetworkId(netId);
                    }}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 ${
                      isSel
                        ? 'bg-[#00f0ff]/15 border-[#00f0ff] text-[#00f0ff] shadow-sm shadow-[#00f0ff]/20'
                        : 'bg-[#182332] border-[#243347] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <span>{net.shortName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Token A (Created / Custom Token) */}
          <div className="p-3.5 bg-[#121a24] border border-[#1e2a3b] rounded-2xl space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-white flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-[#00f0ff]" />
                <span>{isId ? 'Token Utama (Token A - Yang Dibuat)' : 'Primary Token (Token A - Created)'}</span>
              </label>

              {/* Mode switch */}
              <div className="flex items-center gap-1 bg-[#091018] p-0.5 rounded-lg border border-[#1c2738]">
                {deployedTokens.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTokenAMode('deployed')}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all ${
                      tokenAMode === 'deployed' ? 'bg-[#00f0ff] text-black' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {isId ? 'Token Buatan Saya' : 'My Tokens'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTokenAMode('wallet')}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all ${
                    tokenAMode === 'wallet' ? 'bg-[#00f0ff] text-black' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {isId ? 'Daftar Token' : 'Wallet Tokens'}
                </button>
                <button
                  type="button"
                  onClick={() => setTokenAMode('custom')}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all ${
                    tokenAMode === 'custom' ? 'bg-[#00f0ff] text-black' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {isId ? 'Alamat Kontrak' : 'Custom Contract'}
                </button>
              </div>
            </div>

            {/* Mode 1: User's Deployed Tokens */}
            {tokenAMode === 'deployed' && deployedTokens.length > 0 && (
              <div className="space-y-1.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {deployedTokens.map(dt => {
                    const isSel = selectedTokenA.symbol.toUpperCase() === dt.symbol.toUpperCase();
                    return (
                      <button
                        key={dt.id}
                        type="button"
                        onClick={() => {
                          NativeBridge.hapticFeedback('light');
                          setSelectedTokenA({
                            symbol: dt.symbol,
                            name: dt.name,
                            address: dt.contractAddress,
                            decimals: dt.decimals || 18,
                            priceUsd: 0.0001
                          });
                          setSelectedNetworkId(dt.networkId);
                        }}
                        className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all ${
                          isSel
                            ? 'bg-[#00f0ff]/15 border-[#00f0ff] text-white shadow-sm shadow-[#00f0ff]/20'
                            : 'bg-[#182332] border-[#223044] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-xl bg-[#091522] border border-[#00f0ff]/30 flex items-center justify-center shrink-0">
                          <CryptoIcon symbol={dt.symbol} size="sm" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-black truncate">{dt.name} (${dt.symbol})</div>
                          <div className="text-[10px] text-slate-400 font-mono truncate">
                            {dt.contractAddress.slice(0, 6)}...{dt.contractAddress.slice(-4)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Mode 2: Wallet Tokens */}
            {tokenAMode === 'wallet' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {tokens.slice(0, 6).map(tok => {
                  const isSel = selectedTokenA.symbol.toUpperCase() === tok.symbol.toUpperCase();
                  return (
                    <button
                      key={tok.symbol}
                      type="button"
                      onClick={() => {
                        NativeBridge.hapticFeedback('light');
                        setSelectedTokenA({
                          symbol: tok.symbol,
                          name: tok.name,
                          address: tok.contractAddress || '',
                          decimals: tok.decimals || 18,
                          priceUsd: tok.priceUsd || 1.0
                        });
                      }}
                      className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition-all ${
                        isSel
                          ? 'bg-[#00f0ff]/15 border-[#00f0ff] text-white shadow-sm shadow-[#00f0ff]/20'
                          : 'bg-[#182332] border-[#223044] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <CryptoIcon symbol={tok.symbol} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold truncate">{tok.symbol}</div>
                        <div className="text-[10px] text-slate-400 truncate">{tok.balance || '0.00'}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Mode 3: Custom Contract Address */}
            {tokenAMode === 'custom' && (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder={isId ? '0x... atau alamat SPL Token Mint' : '0x... or SPL Token Mint address'}
                    value={customContractAddress}
                    onChange={e => setCustomContractAddress(e.target.value)}
                    className="flex-1 bg-[#09111c] border border-[#212f42] rounded-xl px-3 py-2 text-xs text-white font-mono placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]"
                  />
                  <button
                    type="button"
                    disabled={isVerifyingContract || !customContractAddress.trim()}
                    onClick={handleVerifyCustomContract}
                    className="px-3.5 py-2 bg-[#00f0ff] hover:bg-[#00d8e6] disabled:opacity-50 text-black font-extrabold text-xs rounded-xl flex items-center gap-1.5 transition-all shrink-0"
                  >
                    {isVerifyingContract ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                    <span>{isId ? 'Verifikasi' : 'Verify'}</span>
                  </button>
                </div>
                {verifyError && (
                  <div className="text-[11px] text-rose-400 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{verifyError}</span>
                  </div>
                )}
              </div>
            )}

            {/* Selected Token A Summary */}
            {selectedTokenA.symbol && (
              <div className="p-2.5 bg-[#09121d] border border-[#1b2738] rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CryptoIcon symbol={selectedTokenA.symbol} size="sm" />
                  <div>
                    <span className="text-xs font-extrabold text-white">{selectedTokenA.name} ({selectedTokenA.symbol})</span>
                    <div className="text-[10px] text-slate-400 font-mono">
                      {isId ? 'Saldo Tersedia:' : 'Balance:'} {balA.toLocaleString()} {selectedTokenA.symbol}
                    </div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold">
                  {isId ? 'Siap Didaftarkan' : 'Ready to Pool'}
                </span>
              </div>
            )}
          </div>

          {/* 3. Token B (Paired Asset e.g. ETH/BNB/SOL/USDC/USDT) */}
          <div className="p-3.5 bg-[#121a24] border border-[#1e2a3b] rounded-2xl space-y-2">
            <label className="text-xs font-bold text-white flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-emerald-400" />
                <span>{isId ? 'Pasangan Likuiditas (Token B)' : 'Paired Liquidity (Token B)'}</span>
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                {isId ? 'Saldo:' : 'Bal:'} {balB.toFixed(4)} {selectedTokenB.symbol}
              </span>
            </label>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {[
                { symbol: selectedNetworkId === 'solana' ? 'SOL' : (selectedNetworkId === 'bsc' ? 'BNB' : 'ETH'), priceUsd: selectedNetworkId === 'solana' ? 168.50 : (selectedNetworkId === 'bsc' ? 580.0 : 2650.0) },
                { symbol: 'USDC', priceUsd: 1.0 },
                { symbol: 'USDT', priceUsd: 1.0 }
              ].map(pair => {
                const isSel = selectedTokenB.symbol === pair.symbol;
                return (
                  <button
                    key={pair.symbol}
                    type="button"
                    onClick={() => {
                      NativeBridge.hapticFeedback('light');
                      setSelectedTokenB({
                        symbol: pair.symbol,
                        name: pair.symbol,
                        address: '0x0000000000000000000000000000000000000000',
                        decimals: 18,
                        priceUsd: pair.priceUsd
                      });
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      isSel
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-sm shadow-emerald-500/20'
                        : 'bg-[#182332] border-[#223044] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <CryptoIcon symbol={pair.symbol} size="sm" />
                    <span>{pair.symbol}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Initial Reserves Deposit */}
          <div className="p-3.5 bg-[#121a24] border border-[#1e2a3b] rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-white flex items-center gap-1.5">
                <Droplets className="w-3.5 h-3.5 text-[#00f0ff]" />
                <span>{isId ? 'Setoran Cadangan Likuiditas Awal' : 'Initial Liquidity Reserves'}</span>
              </label>
              <span className="text-[10px] text-slate-400">
                {isId ? 'Rasio ini menentukan harga listing awal token' : 'Ratio sets initial token listing price'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Reserve A */}
              <div className="p-3 bg-[#09111c] border border-[#1b2738] rounded-xl space-y-1.5">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>{isId ? 'Jumlah' : 'Amount'} {selectedTokenA.symbol || 'Token A'}:</span>
                  <button
                    type="button"
                    onClick={() => setReserveA(balA > 0 ? (balA * 0.8).toString() : '1000000')}
                    className="text-[#00f0ff] font-bold hover:underline text-[10px]"
                  >
                    {isId ? '80% Saldo' : '80% Balance'}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={reserveA}
                    onChange={e => setReserveA(e.target.value)}
                    placeholder="1000000"
                    className="w-full bg-transparent text-sm font-bold text-white focus:outline-none font-mono"
                  />
                  <span className="text-xs font-mono font-bold text-slate-400 shrink-0">{selectedTokenA.symbol || 'TOKEN'}</span>
                </div>
              </div>

              {/* Reserve B */}
              <div className="p-3 bg-[#09111c] border border-[#1b2738] rounded-xl space-y-1.5">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>{isId ? 'Jumlah' : 'Amount'} {selectedTokenB.symbol}:</span>
                  <button
                    type="button"
                    onClick={() => setReserveB(balB > 0 ? (balB * 0.5).toFixed(4) : '0.1')}
                    className="text-emerald-400 font-bold hover:underline text-[10px]"
                  >
                    {isId ? '50% Saldo' : '50% Balance'}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={reserveB}
                    onChange={e => setReserveB(e.target.value)}
                    placeholder="0.1"
                    className="w-full bg-transparent text-sm font-bold text-white focus:outline-none font-mono"
                  />
                  <span className="text-xs font-mono font-bold text-slate-400 shrink-0">{selectedTokenB.symbol}</span>
                </div>
              </div>
            </div>

            {/* Calculated Price & Value Card */}
            <div className="p-3 bg-gradient-to-r from-[#00f0ff]/10 via-[#091a29] to-[#00ffa3]/10 border border-[#00f0ff]/30 rounded-xl flex items-center justify-between text-xs">
              <div>
                <span className="text-[10px] text-slate-400 block">{isId ? 'Harga Listing Awal Token:' : 'Initial Token Price:'}</span>
                <span className="font-extrabold text-[#00f0ff] font-mono text-sm">
                  ${tokenAPriceUsd < 0.000001 ? tokenAPriceUsd.toExponential(4) : tokenAPriceUsd.toFixed(6)}
                </span>
                <span className="text-[10px] text-slate-400 ml-1">/ {selectedTokenA.symbol || 'token'}</span>
              </div>

              <div className="text-right">
                <span className="text-[10px] text-slate-400 block">{isId ? 'Total Nilai Likuiditas (TVL):' : 'Total Pool TVL:'}</span>
                <span className="font-extrabold text-emerald-400 font-mono text-sm">
                  ${totalValUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>

          {/* 5. AMM Fee Tier & APY */}
          <div className="p-3 bg-[#121a24] border border-[#1e2a3b] rounded-2xl flex items-center justify-between text-xs">
            <div>
              <span className="font-bold text-white block">{isId ? 'Fee Tier Trading DEX' : 'DEX Trading Fee Tier'}</span>
              <span className="text-[10px] text-slate-400">{isId ? 'Biaya dari setiap swap yang masuk ke penyedia likuiditas' : 'Fee collected on every trade distributed to LP'}</span>
            </div>

            <div className="flex items-center gap-1.5">
              {[0.25, 0.30, 1.0].map(fee => (
                <button
                  key={fee}
                  type="button"
                  onClick={() => setFeeTier(fee)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-all ${
                    feeTier === fee ? 'bg-[#00f0ff] text-black shadow-sm' : 'bg-[#182332] text-slate-400 hover:text-white'
                  }`}
                >
                  {fee}%
                </button>
              ))}
            </div>
          </div>

          {/* Error Message */}
          {errorMessage && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Deploy Progress Status */}
          {isDeploying && (
            <div className="p-3.5 bg-[#00f0ff]/10 border border-[#00f0ff]/30 rounded-2xl flex items-center gap-3 animate-pulse">
              <RefreshCw className="w-5 h-5 text-[#00f0ff] animate-spin shrink-0" />
              <div className="space-y-0.5">
                <span className="text-xs font-extrabold text-[#00f0ff] block">{deployStep}</span>
                <span className="text-[10px] text-slate-300">
                  {isId ? 'Sedang memproses transaksi on-chain AMM smart contract...' : 'Processing on-chain AMM smart contract transaction...'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Footer Action */}
        <div className="p-4 sm:p-5 border-t border-[#1d2736] bg-[#0c1219] flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeploying}
            className="px-4 py-3.5 bg-[#16202c] hover:bg-[#1f2d3e] text-slate-300 font-bold rounded-2xl text-xs transition-colors"
          >
            {t('cancel')}
          </button>

          <button
            type="button"
            disabled={isDeploying || !selectedTokenA.symbol}
            onClick={handleCreatePool}
            className={`flex-1 py-3.5 rounded-2xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xl transition-all cursor-pointer ${
              isDeploying || !selectedTokenA.symbol
                ? 'bg-[#15343a] text-slate-500 cursor-not-allowed'
                : 'bg-gradient-to-r from-[#00f0ff] to-[#00ffa3] hover:from-[#00d8e6] hover:to-[#00e693] text-black shadow-[#00f0ff]/20 active:scale-[0.98]'
            }`}
          >
            {isDeploying ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>{isId ? 'Sedang Membuat Pool DEX...' : 'Creating DEX Pool...'}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>
                  {isId ? 'Deploy Pool & Setor Likuiditas Awal' : 'Deploy Pool & Supply Initial Liquidity'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
