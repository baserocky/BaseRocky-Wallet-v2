import React, { useState, useEffect } from 'react';
import { useWallet } from '../context/WalletContext';
import { NetworkId, DeployedTokenRecord } from '../types';
import { SUPPORTED_NETWORKS, getProviderForNetwork } from '../services/networks';
import {
  getTokenCreationFees,
  syncTokenCreationFeesFromServer,
  TOKEN_CREATION_FEES_UPDATED_EVENT,
  generateContractAddress,
  syncDeployedTokenToServer
} from '../services/tokenDeployer';
import { NativeBridge } from '../services/nativeBridge';
import { BaseRockyLogo } from './BaseRockyLogo';
import { ethers } from 'ethers';
import confetti from 'canvas-confetti';
import {
  X,
  Coins,
  Sparkles,
  ShieldCheck,
  Globe,
  Upload,
  RefreshCw,
  CheckCircle2,
  ExternalLink,
  Info,
  Layers,
  ArrowRight,
  Lock,
  Zap,
  Image as ImageIcon,
  Droplets
} from 'lucide-react';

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
    tokens,
    addCustomToken,
    showToast,
    formatCurrency,
    deployTokenOnChain,
    t
  } = useWallet();

  const [selectedNetworkId, setSelectedNetworkId] = useState<NetworkId>(
    activeNetworkId !== 'all' ? activeNetworkId : 'base-mainnet'
  );
  const [tokenName, setTokenName] = useState<string>('');
  const [tokenSymbol, setTokenSymbol] = useState<string>('');
  const [decimals, setDecimals] = useState<number>(18);
  const [totalSupply, setTotalSupply] = useState<string>('1,000,000,000');
  const [tokenType, setTokenType] = useState<'standard' | 'mintable' | 'burnable' | 'tax_token' | 'solana_spl'>('standard');
  const [logoUrl, setLogoUrl] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [website, setWebsite] = useState<string>('');
  const [telegram, setTelegram] = useState<string>('');
  const [twitter, setTwitter] = useState<string>('');
  const [isDeploying, setIsDeploying] = useState<boolean>(false);
  const [deployStatusMsg, setDeployStatusMsg] = useState<string>('');
  const [createdToken, setCreatedToken] = useState<DeployedTokenRecord | null>(null);
  const [error, setError] = useState<string>('');

  const [dynamicFees, setDynamicFees] = useState(() => getTokenCreationFees());

  // Immediately pull latest global fees from server on modal mount
  useEffect(() => {
    setDynamicFees(getTokenCreationFees());
    syncTokenCreationFeesFromServer().then(remoteFees => {
      if (remoteFees) setDynamicFees(remoteFees);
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
  const feeConfig = dynamicFees[selectedNetworkId] || { feeAmount: 0.002, currencySymbol: 'ETH', isEnabled: true };
  const feeInfo = {
    feeAmount: feeConfig.isEnabled !== false ? feeConfig.feeAmount : 0,
    currencySymbol: feeConfig.currencySymbol
  };
  const treasuryRecipient = settings.protocolFee?.feeRecipientAddress || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';

  // Preset logo options for fast token creation
  const presetLogos = [
    { label: 'BaseRocky', url: '/baserocky.png' },
    { label: 'Rocket', url: 'https://images.unsplash.com/photo-1517976487544-777ec7076f8e?w=120&auto=format&fit=crop&q=80' },
    { label: 'Diamond', url: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=120&auto=format&fit=crop&q=80' },
    { label: 'Gold Bull', url: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=120&auto=format&fit=crop&q=80' },
    { label: 'AI Cyber', url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=120&auto=format&fit=crop&q=80' }
  ];

  const isId = settings?.language === 'id';

  const handleCreateToken = async () => {
    if (!tokenName.trim() || !tokenSymbol.trim() || !totalSupply.trim()) {
      setError(isId ? 'Harap isi Nama Token, Simbol, dan Total Supply.' : 'Please fill Token Name, Symbol, and Total Supply.');
      return;
    }

    if (!activeAccount) {
      setError(isId ? 'Dompet belum siap. Silakan buka kunci dompet Anda.' : 'Wallet is not ready. Please unlock your wallet.');
      return;
    }

    setIsDeploying(true);
    setError('');
    setDeployStatusMsg(isId ? 'Menginisialisasi deployment smart contract...' : 'Initializing smart contract deployment...');
    NativeBridge.hapticFeedback('medium');

    const toastId = showToast({
      type: 'pending',
      title: isId ? 'Menyebarkan Smart Contract Token On-Chain...' : 'Deploying Token Smart Contract On-Chain...',
      message: `${isId ? 'Mengompilasi bytecode token & menyiarkan' : 'Compiling token bytecode & broadcasting'} ${feeInfo.feeAmount} ${feeInfo.currencySymbol} (${networkDef.name})...`,
      duration: 0
    });

    try {
      const cleanSupply = totalSupply.replace(/,/g, '');

      // Execute real on-chain token deployment directly to the network RPC node
      const newDeployedToken = await deployTokenOnChain({
        name: tokenName.trim(),
        symbol: tokenSymbol.trim().toUpperCase(),
        decimals: Number(decimals) || 18,
        totalSupply: cleanSupply,
        networkId: selectedNetworkId,
        tokenType,
        logoUrl: logoUrl.trim() || '/baserocky.png',
        description: description.trim() || `${tokenName} deployed on-chain on ${networkDef.name}.`,
        website: website.trim(),
        telegram: telegram.trim(),
        twitter: twitter.trim(),
        onProgress: (_stage, msg) => {
          setDeployStatusMsg(msg);
        }
      });

      setCreatedToken(newDeployedToken);
      setIsDeploying(false);
      setDeployStatusMsg('');
      NativeBridge.hapticFeedback('success');
      confetti({ particleCount: 100, spread: 80, origin: { y: 0.5 } });

      showToast({
        type: 'success',
        title: isId ? 'Token On-Chain Berhasil Dibuat!' : 'Token Successfully Deployed On-Chain!',
        message: `Smart Contract ${newDeployedToken.name} (${newDeployedToken.symbol}) ${isId ? 'aktif di' : 'active on'} ${networkDef.name}. Contract: ${newDeployedToken.contractAddress.slice(0, 8)}...${newDeployedToken.contractAddress.slice(-6)}`
      });

      onSuccessCreated?.(newDeployedToken);
    } catch (err: any) {
      setIsDeploying(false);
      setDeployStatusMsg('');
      const errorMsg = err?.shortMessage || err?.reason || err?.message || (isId ? 'Gagal membuat token di blockchain' : 'Failed to deploy token on blockchain');
      setError(errorMsg);
      showToast({
        type: 'error',
        title: isId ? 'Gagal Deploy Token On-Chain' : 'Token Deployment Failed',
        message: errorMsg
      });
      NativeBridge.hapticFeedback('error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0d1117] flex flex-col justify-between p-4 sm:p-6 overflow-y-auto select-none animate-fade-in">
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

        {createdToken ? (
          /* Success Screen */
          <div className="space-y-4 animate-fade-in py-2">
            <div className="p-5 bg-emerald-500/10 border border-emerald-500/30 rounded-3xl text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">{createdToken.name} ({createdToken.symbol})</h3>
                <p className="text-xs text-emerald-400 font-medium">{t('tokenSuccessfullyDeployed')}</p>
              </div>

              <div className="p-3 bg-[#0d1117] rounded-2xl border border-[#212835] text-left space-y-2 text-xs">
                <div className="flex justify-between items-center text-slate-400">
                  <span>{isId ? 'Jaringan Blockchain:' : 'Blockchain Network:'}</span>
                  <span className="font-semibold text-white">{networkDef.name}</span>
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
                  <span>{t('contractAddress')}:</span>
                  <span className="font-mono text-[#00f0ff] font-semibold">{createdToken.contractAddress.slice(0, 10)}...{createdToken.contractAddress.slice(-6)}</span>
                </div>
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
                  href={`${networkDef.blockExplorerUrl}/token/${createdToken.contractAddress}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-2.5 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all"
                >
                  <span>{t('openExplorer')}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {onAddLiquidity && (
              <button
                type="button"
                onClick={() => {
                  if (createdToken) {
                    onAddLiquidity(createdToken);
                    onClose();
                  }
                }}
                className="w-full py-3.5 bg-gradient-to-r from-[#00f0ff] to-[#00ffa3] hover:from-[#00d8e6] hover:to-[#00e693] text-black font-extrabold rounded-2xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-[#00f0ff]/20 transition-all active:scale-[0.98]"
              >
                <Droplets className="w-4 h-4" />
                <span>{isId ? 'Tambahkan Likuiditas DEX Sekarang' : 'Add DEX Liquidity Now'}</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="w-full py-3 bg-[#1c2430] hover:bg-[#252e3e] border border-[#2b3749] text-white font-bold rounded-2xl text-xs transition-all"
            >
              {t('doneAndGoToWallet')}
            </button>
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
                      onClick={() => {
                        NativeBridge.hapticFeedback('light');
                        setSelectedNetworkId(netId);
                        if (activeNetworkId !== netId) switchNetwork(netId);
                      }}
                      className={`p-2 rounded-2xl border text-left transition-all flex flex-col items-center justify-center gap-1 ${
                        isSel
                          ? 'bg-[#00f0ff]/10 border-[#00f0ff] text-white font-bold shadow-sm'
                          : 'bg-[#0d1117] border-[#212835] text-slate-400 hover:text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      <span className="text-xs font-extrabold truncate max-w-full">{net.shortName || net.name}</span>
                      <span className="text-[10px] text-slate-500 font-mono">
                        {dynamicFees[netId]?.isEnabled !== false ? `${dynamicFees[netId]?.feeAmount ?? 0.002} ${dynamicFees[netId]?.currencySymbol || 'ETH'}` : 'GRATIS'}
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

              {/* Token Type Selection */}
              <div className="space-y-1.5 pt-1">
                <label className="text-xs font-bold text-slate-300">{t('tokenType')}</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'standard', label: 'Standard ERC-20' },
                    { id: 'mintable', label: 'Mintable & Burn' },
                    { id: 'tax_token', label: 'Deflationary Tax' }
                  ].map(t => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTokenType(t.id as any)}
                      className={`py-2 px-2 rounded-xl text-[11px] font-semibold border text-center transition-all ${
                        tokenType === t.id
                          ? 'bg-[#00f0ff]/10 border-[#00f0ff] text-white font-bold'
                          : 'bg-[#0d1117] border-[#212835] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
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
                <div className="flex items-center gap-2 pt-1">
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

            {/* Creation Fee & Summary */}
            <div className="p-3.5 bg-[#161c24] border border-[#212835] rounded-2xl space-y-2 text-xs">
              <div className="flex justify-between items-center text-slate-400">
                <span>{isId ? 'Biaya Pembuatan On-Chain:' : 'On-Chain Creation Fee:'}</span>
                <span className="font-bold text-[#00f0ff] font-mono">{feeInfo.feeAmount} {feeInfo.currencySymbol}</span>
              </div>
              <div className="flex justify-between items-center text-slate-400">
                <span>Developer Treasury:</span>
                <span className="font-mono text-slate-300 text-[11px]">{treasuryRecipient.slice(0, 8)}...{treasuryRecipient.slice(-6)}</span>
              </div>
              <div className="flex justify-between items-center text-slate-400 border-t border-[#212835] pt-1.5">
                <span>{isId ? 'Verifikasi Kontrak:' : 'Contract Verification:'}</span>
                <span className="text-emerald-400 font-semibold flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>100% On-Chain Bytecode</span>
                </span>
              </div>
            </div>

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
    </div>
  );
};
