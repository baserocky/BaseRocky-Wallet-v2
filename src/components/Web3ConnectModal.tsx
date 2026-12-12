import React, { useState, useEffect } from 'react';
import { useWallet } from '../context/WalletContext';
import {
  getDetectedWallets,
  connectInjectedEvm,
  connectPhantomSolana,
  switchInjectedChain,
  Web3WalletType,
  AvailableWalletInfo
} from '../services/web3Connect';
import { SUPPORTED_NETWORKS } from '../services/networks';
import { formatAddress, isValidEVMAddress } from '../services/crypto';
import { NativeBridge } from '../services/nativeBridge';
import { QRCodeSVG } from 'qrcode.react';
import {
  X,
  Wallet,
  QrCode,
  Eye,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Copy,
  Check,
  RefreshCw,
  Unplug,
  Shield,
  ArrowRight,
  Sparkles
} from 'lucide-react';
import { NetworkId } from '../types';

interface Web3ConnectModalProps {
  isOpen?: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const Web3ConnectModal: React.FC<Web3ConnectModalProps> = ({
  isOpen = true,
  onClose,
  onSuccess
}) => {
  const {
    activeNetworkId,
    web3Connection,
    connectWeb3Wallet,
    disconnectWeb3Wallet,
    activeAccount,
    refreshBalances,
    language,
    settings
  } = useWallet();
  const isId = (language || settings?.language) === 'id';

  const [tab, setTab] = useState<'wallets' | 'qr' | 'watch'>('wallets');
  const [walletsList, setWalletsList] = useState<AvailableWalletInfo[]>([]);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedWc, setCopiedWc] = useState(false);

  // Watch-only input state
  const [watchAddress, setWatchAddress] = useState('');
  const [watchName, setWatchName] = useState('');
  const [watchChain, setWatchChain] = useState<NetworkId>(activeNetworkId);

  // Simulated WalletConnect URI for cross-device pairing
  const wcUri = `wc:baserocky-connect-${Date.now()}@2?relay-protocol=irn&symKey=789f2a${activeNetworkId}`;

  useEffect(() => {
    if (isOpen) {
      setWalletsList(getDetectedWallets());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleConnectWallet = async (wallet: AvailableWalletInfo) => {
    setErrorMsg(null);
    setConnectingId(wallet.id);
    NativeBridge.hapticFeedback('medium');

    try {
      if (wallet.id === 'phantom') {
        const solRes = await connectPhantomSolana();
        await connectWeb3Wallet({
          address: solRes.address,
          chainId: solRes.chainId,
          networkId: 'solana',
          walletType: 'phantom',
          walletName: solRes.walletName,
          walletIcon: solRes.walletIcon,
          isSolana: true
        });
      } else {
        const evmRes = await connectInjectedEvm(wallet.id);
        await connectWeb3Wallet({
          address: evmRes.address,
          chainId: evmRes.chainId,
          networkId: evmRes.networkId,
          walletType: wallet.id,
          walletName: evmRes.walletName,
          walletIcon: evmRes.walletIcon,
          isSolana: false
        });
      }

      NativeBridge.hapticFeedback('success');
      await refreshBalances();
      onSuccess?.();
      onClose();
    } catch (err: any) {
      NativeBridge.hapticFeedback('error');
      setErrorMsg(err?.message || (isId ? 'Gagal menghubungkan dompet Web3.' : 'Failed to connect Web3 wallet.'));
    } finally {
      setConnectingId(null);
    }
  };

  const handleConnectWatchOnly = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmed = watchAddress.trim();
    if (!trimmed) {
      setErrorMsg(isId ? 'Masukkan alamat dompet Web3 yang valid.' : 'Please enter a valid Web3 wallet address.');
      return;
    }

    const isEvm = isValidEVMAddress(trimmed);
    const isSol = trimmed.length >= 32 && trimmed.length <= 44 && !trimmed.startsWith('0x');

    if (!isEvm && !isSol) {
      setErrorMsg(
        isId
          ? 'Format alamat tidak valid. Masukkan alamat EVM (0x...) atau Solana (Base58).'
          : 'Invalid address format. Enter a valid EVM (0x...) or Solana (Base58) address.'
      );
      return;
    }

    NativeBridge.hapticFeedback('medium');
    try {
      await connectWeb3Wallet({
        address: trimmed,
        chainId: isSol ? 101 : (SUPPORTED_NETWORKS[watchChain]?.chainId || 1),
        networkId: isSol ? 'solana' : watchChain,
        walletType: 'watch_only',
        walletName: watchName.trim() || `Watch ${isSol ? 'Solana' : 'EVM'}`,
        walletIcon: '👁️',
        isSolana: isSol
      });

      NativeBridge.hapticFeedback('success');
      await refreshBalances();
      onSuccess?.();
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || (isId ? 'Gagal menambahkan dompet pantau.' : 'Failed to add watch-only wallet.'));
    }
  };

  const handleCopyWc = () => {
    NativeBridge.copyToClipboard(wcUri);
    setCopiedWc(true);
    NativeBridge.hapticFeedback('light');
    setTimeout(() => setCopiedWc(false), 2000);
  };

  const isCurrentWeb3Active = web3Connection?.isConnected;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 select-none animate-fade-in">
      <div className="w-full max-w-md bg-[#121721] border border-[#212835] rounded-3xl p-5 shadow-2xl space-y-4 max-h-[90vh] flex flex-col justify-between overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-[#1c2430]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#00f0ff]/10 border border-[#00f0ff]/20 flex items-center justify-center text-[#00f0ff]">
              <Wallet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <span>{isId ? 'Hubungkan Dompet Web3' : 'Connect Web3 Wallet'}</span>
                <span className="px-1.5 py-0.5 rounded-full bg-[#00f0ff]/20 text-[#00f0ff] text-[9px] font-mono font-bold">
                  MULTI-CHAIN
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                {isId ? 'Hubungkan MetaMask, Phantom, OKX, atau WalletConnect' : 'Connect MetaMask, Phantom, OKX, or WalletConnect'}
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-[#161c24] hover:bg-[#1c2430] text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active Connected State Banner */}
        {isCurrentWeb3Active && (
          <div className="p-3 bg-[#16222f] border border-[#00f0ff]/30 rounded-2xl flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="text-xl">{web3Connection.walletIcon || '⚡'}</span>
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <span>{web3Connection.walletName}</span>
                  <span className="w-2 h-2 rounded-full bg-[#00f0ff] animate-pulse" />
                </div>
                <div className="text-[10px] text-slate-400 font-mono">
                  {formatAddress(web3Connection.address || '', 6, 4)}
                </div>
              </div>
            </div>

            <button
              onClick={async () => {
                NativeBridge.hapticFeedback('medium');
                await disconnectWeb3Wallet();
              }}
              className="px-2.5 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-semibold flex items-center gap-1 transition-all border border-red-500/20"
            >
              <Unplug className="w-3.5 h-3.5" />
              <span>{isId ? 'Putus' : 'Disconnect'}</span>
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0e131a] rounded-2xl border border-[#1c2430]">
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setTab('wallets');
            }}
            className={`py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all ${
              tab === 'wallets'
                ? 'bg-[#1c2430] text-[#00f0ff] shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>{isId ? 'Dompet' : 'Wallets'}</span>
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setTab('qr');
            }}
            className={`py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all ${
              tab === 'qr'
                ? 'bg-[#1c2430] text-[#00f0ff] shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>{isId ? 'Koneksi QR' : 'QR Connect'}</span>
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setTab('watch');
            }}
            className={`py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all ${
              tab === 'watch'
                ? 'bg-[#1c2430] text-[#00f0ff] shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{isId ? 'Pantau' : 'Watch Only'}</span>
          </button>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-start gap-2.5 text-xs text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
            <div className="flex-1">{errorMsg}</div>
          </div>
        )}

        {/* Tab 1: Detected & Available Wallets */}
        {tab === 'wallets' && (
          <div className="space-y-2 overflow-y-auto max-h-72 pr-1 custom-scrollbar">
            {walletsList.map((wallet) => {
              const isConnecting = connectingId === wallet.id;
              const isConnectedThis =
                web3Connection.isConnected &&
                web3Connection.walletType === wallet.id;

              return (
                <div
                  key={wallet.id}
                  onClick={() => !isConnecting && handleConnectWallet(wallet)}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between group ${
                    isConnectedThis
                      ? 'bg-[#00f0ff]/10 border-[#00f0ff]/40 text-white'
                      : 'bg-[#161c24] hover:bg-[#1c2430] border-[#212835] hover:border-slate-700 text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-[#0e131a] border border-[#212835] flex items-center justify-center text-xl shadow-inner group-hover:scale-105 transition-transform">
                      {wallet.icon}
                    </div>

                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>{wallet.name}</span>
                        {wallet.installed && (
                          <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-400 text-[9px] font-semibold">
                            {isId ? 'Terdeteksi' : 'Detected'}
                          </span>
                        )}
                        <span className="px-1.5 py-0.2 rounded-full bg-[#1c2430] text-slate-400 text-[9px] uppercase font-mono">
                          {wallet.category}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 line-clamp-1">
                        {wallet.description}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {isConnecting ? (
                      <RefreshCw className="w-4 h-4 text-[#00f0ff] animate-spin" />
                    ) : isConnectedThis ? (
                      <CheckCircle2 className="w-4 h-4 text-[#00f0ff]" />
                    ) : (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleConnectWallet(wallet);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#1c2430] group-hover:bg-[#00f0ff] group-hover:text-black text-slate-300 text-xs font-semibold transition-all"
                      >
                        {wallet.installed ? (isId ? 'Hubungkan' : 'Connect') : (isId ? 'Buka' : 'Open')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Tab 2: WalletConnect & QR Pairing */}
        {tab === 'qr' && (
          <div className="space-y-3 text-center">
            <div className="p-4 bg-white rounded-2xl w-48 h-48 mx-auto flex items-center justify-center shadow-lg border border-slate-200">
              <QRCodeSVG
                value={wcUri}
                size={168}
                level="H"
                includeMargin={false}
              />
            </div>

            <div className="text-xs text-slate-400">
              {isId
                ? 'Pindai QR ini menggunakan dompet Web3 di ponsel Anda (MetaMask Mobile, Trust, Rainbow, dll.)'
                : 'Scan this QR code using your mobile Web3 wallet (MetaMask Mobile, Trust, Rainbow, etc.)'}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleCopyWc}
                className="flex-1 py-2.5 px-3 rounded-xl bg-[#1c2430] hover:bg-[#252e3e] border border-[#2b3749] text-xs font-semibold text-slate-200 hover:text-white flex items-center justify-center gap-1.5 transition-all"
              >
                {copiedWc ? <Check className="w-3.5 h-3.5 text-[#00f0ff]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>
                  {copiedWc
                    ? isId ? 'Disalin ke Clipboard' : 'Copied to Clipboard'
                    : isId ? 'Salin URI Pairing' : 'Copy Pairing URI'}
                </span>
              </button>

              <button
                onClick={() => {
                  window.open(`https://metamask.app.link/dapp/${window.location.host}`, '_blank');
                }}
                className="py-2.5 px-3 rounded-xl bg-[#00f0ff]/10 hover:bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/30 text-xs font-semibold flex items-center justify-center gap-1 transition-all"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{isId ? 'Buka MetaMask App' : 'Open MetaMask App'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Tab 3: Watch-Only Address (Portfolio Tracker) */}
        {tab === 'watch' && (
          <form onSubmit={handleConnectWatchOnly} className="space-y-3">
            <div className="text-xs text-slate-400">
              {isId
                ? 'Pantau saldo dan portofolio dompet Web3 manapun tanpa perlu memasukkan private key.'
                : 'Track balances and portfolios of any Web3 wallet without entering private keys.'}
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-slate-300">
                {isId ? 'Alamat Dompet (EVM / Solana)' : 'Wallet Address (EVM / Solana)'}
              </label>
              <input
                type="text"
                value={watchAddress}
                onChange={(e) => setWatchAddress(e.target.value)}
                placeholder={isId ? '0x... atau Alamat Solana Base58' : '0x... or Solana Base58 Address'}
                className="w-full p-3 rounded-xl bg-[#0e131a] border border-[#212835] focus:border-[#00f0ff] text-xs text-white font-mono placeholder:text-slate-600 focus:outline-none transition-all"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-slate-300">
                  {isId ? 'Label / Nama' : 'Label / Name'}
                </label>
                <input
                  type="text"
                  value={watchName}
                  onChange={(e) => setWatchName(e.target.value)}
                  placeholder={isId ? 'Contoh: Whale Vault' : 'e.g., Whale Vault'}
                  className="w-full p-2.5 rounded-xl bg-[#0e131a] border border-[#212835] focus:border-[#00f0ff] text-xs text-white placeholder:text-slate-600 focus:outline-none transition-all"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-slate-300">
                  {isId ? 'Jaringan Utama' : 'Primary Network'}
                </label>
                <select
                  value={watchChain}
                  onChange={(e) => setWatchChain(e.target.value as NetworkId)}
                  className="w-full p-2.5 rounded-xl bg-[#0e131a] border border-[#212835] focus:border-[#00f0ff] text-xs text-white focus:outline-none transition-all"
                >
                  <option value="ethereum">Ethereum (ETH)</option>
                  <option value="base-mainnet">Base Mainnet</option>
                  <option value="solana">Solana (SOL)</option>
                  <option value="bsc">BNB Chain</option>
                  <option value="arbitrum">Arbitrum One</option>
                  <option value="polygon">Polygon PoS</option>
                  <option value="optimism">Optimism</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] active:scale-95 text-black font-extrabold text-xs rounded-xl shadow-lg shadow-[#00f0ff]/20 transition-all flex items-center justify-center gap-2 mt-2"
            >
              <Eye className="w-4 h-4" />
              <span>{isId ? 'Pantau Portofolio Dompet' : 'Watch Wallet Portfolio'}</span>
            </button>
          </form>
        )}

        {/* Security Footer Notice */}
        <div className="pt-2 border-t border-[#1c2430] flex items-center justify-between text-[10px] text-slate-500">
          <div className="flex items-center gap-1.5">
            <Shield className="w-3 h-3 text-emerald-400" />
            <span>
              {isId
                ? 'Koneksi aman terenkripsi EIP-1193 & Solana Standard'
                : 'Secure encrypted connection via EIP-1193 & Solana Standard'}
            </span>
          </div>
          <span className="font-mono">v2.4.0</span>
        </div>
      </div>
    </div>
  );
};
