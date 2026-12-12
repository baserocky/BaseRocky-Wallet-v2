import React, { useState, useEffect } from 'react';
import {
  X,
  Server,
  Zap,
  Check,
  RefreshCw,
  Plus,
  Trash2,
  ShieldCheck,
  Activity,
  Globe,
  Radio,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import {
  TOP_SOLANA_NODES,
  SolanaNodeInfo,
  getActiveSolanaNode,
  setActiveSolanaNode,
  getAllSolanaNodes,
  addCustomSolanaNode,
  testSolanaRpcLatency,
  purgeFakeSolanaBalance,
  fetchRealOnChainSolanaBalance,
  deriveSolanaAddress
} from '../services/solana';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';

interface SolanaNodeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SolanaNodeModal: React.FC<SolanaNodeModalProps> = ({ isOpen, onClose }) => {
  const { activeAccount, refreshBalances, language } = useWallet();
  const isId = language === 'id';

  const [activeNodeUrl, setActiveNodeUrlState] = useState<string>(getActiveSolanaNode());
  const [nodes, setNodes] = useState<SolanaNodeInfo[]>(getAllSolanaNodes());
  const [latencies, setLatencies] = useState<Record<string, number | null>>({});
  const [isTesting, setIsTesting] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncStatusMsg, setSyncStatusMsg] = useState<string | null>(null);

  // Custom node input state
  const [showAddCustom, setShowAddCustom] = useState<boolean>(false);
  const [customName, setCustomName] = useState<string>('');
  const [customUrl, setCustomUrl] = useState<string>('');
  const [customError, setCustomError] = useState<string | null>(null);

  const solanaAddress = activeAccount?.address ? deriveSolanaAddress(activeAccount.address) : '';

  // Run ping test on open
  useEffect(() => {
    if (isOpen) {
      setActiveNodeUrlState(getActiveSolanaNode());
      setNodes(getAllSolanaNodes());
      handleTestAllLatencies();
    }
  }, [isOpen]);

  const handleTestAllLatencies = async () => {
    setIsTesting(true);
    const currentNodes = getAllSolanaNodes();
    const results: Record<string, number | null> = {};

    await Promise.all(
      currentNodes.map(async (n) => {
        const ping = await testSolanaRpcLatency(n.url);
        results[n.url] = ping;
      })
    );

    setLatencies(results);
    setIsTesting(false);
  };

  const handleSelectNode = (node: SolanaNodeInfo) => {
    NativeBridge.hapticFeedback('medium');
    setActiveSolanaNode(node.url);
    setActiveNodeUrlState(node.url);
    setSyncStatusMsg(isId ? `Node aktif diubah ke ${node.name}` : `Active node switched to ${node.name}`);
    setTimeout(() => setSyncStatusMsg(null), 3000);
  };

  const handleAddCustomNode = async () => {
    setCustomError(null);
    const cleanUrl = customUrl.trim();
    if (!cleanUrl || !cleanUrl.startsWith('http')) {
      setCustomError(isId ? 'URL RPC harus diawali dengan https://' : 'RPC URL must start with https://');
      return;
    }

    const testPing = await testSolanaRpcLatency(cleanUrl);
    if (testPing === null) {
      setCustomError(isId ? 'Gagal menghubungkan ke node RPC. Periksa kembali URL.' : 'Failed to reach RPC node. Check URL.');
      return;
    }

    const newNode: SolanaNodeInfo = {
      id: `custom_${Date.now()}`,
      name: customName.trim() || 'Custom Solana Node',
      url: cleanUrl,
      tier: 'Custom Private Node',
      badge: 'Custom',
      description: isId ? 'Node RPC khusus yang ditambahkan pengguna' : 'Custom RPC node added by user',
      isCustom: true
    };

    addCustomSolanaNode(newNode);
    setNodes(getAllSolanaNodes());
    handleSelectNode(newNode);
    setCustomName('');
    setCustomUrl('');
    setShowAddCustom(false);
  };

  const handlePurgeAndSyncBalance = async () => {
    NativeBridge.hapticFeedback('medium');
    setIsSyncing(true);
    setSyncStatusMsg(isId ? 'Membersihkan saldo simulasi dan sinkronisasi blockchain...' : 'Purging simulated balance & syncing blockchain...');

    try {
      // 1. Purge any stale fake balance
      purgeFakeSolanaBalance(solanaAddress, activeAccount?.address);

      // 2. Query real on-chain balance directly
      if (solanaAddress) {
        const onChainSol = await fetchRealOnChainSolanaBalance(solanaAddress);
        await refreshBalances(true, solanaAddress, 'solana');
        setSyncStatusMsg(
          isId
            ? `Berhasil disinkronkan! Saldo On-Chain Solana Asli: ${onChainSol.toFixed(4)} SOL (100% Real)`
            : `Synced successfully! Genuine On-Chain Solana: ${onChainSol.toFixed(4)} SOL (100% Real)`
        );
      } else {
        await refreshBalances(true);
        setSyncStatusMsg(isId ? 'Sinkronisasi berhasil!' : 'Sync successful!');
      }
    } catch (err: any) {
      setSyncStatusMsg(isId ? `Gagal sinkron: ${err?.message || 'Koneksi RPC timeout'}` : `Sync failed: ${err?.message || 'Timeout'}`);
    } finally {
      setIsSyncing(false);
      setTimeout(() => setSyncStatusMsg(null), 5000);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-lg bg-[#0f141c] border border-[#1f2837] rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#1f2837] bg-[#141b26]/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#14F195]/10 border border-[#14F195]/30 flex items-center justify-center text-[#14F195]">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                {isId ? 'Node RPC Solana Terbagus' : 'Top Solana RPC Nodes'}
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-[#14F195]/20 text-[#14F195] border border-[#14F195]/30">
                  Mainnet
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                {isId ? 'Multi-Node Failover & Sinkronisasi Saldo Asli' : 'Multi-Node Failover & Genuine Balance Sync'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800/60 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-4 no-scrollbar flex-1">
          
          {/* Status Banner */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-[#14F195]/10 via-[#00f0ff]/10 to-transparent border border-[#14F195]/20 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#14F195] shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <div className="font-semibold text-white flex items-center gap-2">
                <span>{isId ? 'Proteksi Saldo Asli On-Chain' : 'Genuine On-Chain Balance Protection'}</span>
                <span className="text-[10px] text-[#14F195] font-mono font-bold">100% REAL</span>
              </div>
              <p className="text-slate-300 leading-relaxed">
                {isId
                  ? 'Aplikasi terhubung langsung ke node validator Solana Mainnet publik. Semua saldo palsu/simulasi dinonaktifkan sehingga hanya menampilkan saldo asli blockchain.'
                  : 'Directly querying public Solana Mainnet validator nodes. All dummy/mock balances are purged to guarantee accurate on-chain balance reporting.'}
              </p>
              {solanaAddress && (
                <div className="pt-1 flex items-center gap-1.5 text-[11px] text-slate-400 font-mono break-all">
                  <span className="text-slate-500">{isId ? 'Alamat SOL:' : 'SOL Addr:'}</span>
                  <span className="text-slate-200">{solanaAddress}</span>
                </div>
              )}
            </div>
          </div>

          {/* Sync & Purge Action */}
          <div className="flex items-center gap-2">
            <button
              onClick={handlePurgeAndSyncBalance}
              disabled={isSyncing}
              className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#14F195] to-[#00f0ff] hover:opacity-90 active:scale-[0.98] text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isId ? 'Sinkronkan & Bersihkan Saldo Palsu' : 'Resync & Purge Simulated Balance'}</span>
            </button>
            <button
              onClick={handleTestAllLatencies}
              disabled={isTesting}
              className="py-2.5 px-3 rounded-xl bg-[#1a2332] hover:bg-[#222e42] text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors border border-[#2b384e]"
              title={isId ? 'Uji Kecepatan Semua Node' : 'Test Node Latencies'}
            >
              <Zap className={`w-3.5 h-3.5 text-amber-400 ${isTesting ? 'animate-pulse' : ''}`} />
              <span>{isTesting ? (isId ? 'Menguji...' : 'Testing...') : (isId ? 'Uji Latensi' : 'Test Ping')}</span>
            </button>
          </div>

          {syncStatusMsg && (
            <div className="p-3 rounded-xl bg-[#14F195]/10 border border-[#14F195]/30 text-xs text-[#14F195] flex items-center gap-2 animate-fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{syncStatusMsg}</span>
            </div>
          )}

          {/* Node List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400 font-semibold px-1">
              <span>{isId ? 'Daftar Node Solana Pilihan' : 'Available Solana RPC Nodes'}</span>
              <span>{isId ? 'Pilih untuk Mengaktifkan' : 'Click to Set Active'}</span>
            </div>

            {nodes.map((node) => {
              const isActive = activeNodeUrl === node.url;
              const ping = latencies[node.url];

              return (
                <div
                  key={node.id}
                  onClick={() => handleSelectNode(node)}
                  className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between group ${
                    isActive
                      ? 'bg-[#14F195]/10 border-[#14F195] shadow-lg shadow-[#14F195]/5'
                      : 'bg-[#141b24] border-[#1e2736] hover:border-slate-600 hover:bg-[#182230]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      isActive ? 'bg-[#14F195] text-slate-950 font-bold' : 'bg-slate-800 text-slate-400 group-hover:text-white'
                    }`}>
                      <Radio className="w-4 h-4" />
                    </div>

                    <div className="min-w-0 flex-1 pr-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-xs font-bold transition-colors ${
                          isActive ? 'text-[#14F195]' : 'text-white'
                        }`}>
                          {node.name}
                        </span>
                        <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                          {node.badge}
                        </span>
                        {isActive && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#14F195]/20 text-[#14F195] border border-[#14F195]/40 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#14F195] animate-ping" />
                            {isId ? 'Aktif' : 'Active'}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5 font-mono">
                        {node.url}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        {node.description}
                      </p>
                    </div>
                  </div>

                  {/* Latency & Selection indicator */}
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      {ping !== undefined ? (
                        ping !== null ? (
                          <span className={`text-xs font-mono font-bold flex items-center gap-1 justify-end ${
                            ping < 150 ? 'text-emerald-400' : ping < 350 ? 'text-amber-400' : 'text-rose-400'
                          }`}>
                            <Activity className="w-3 h-3" />
                            {ping} ms
                          </span>
                        ) : (
                          <span className="text-[11px] text-rose-400 font-mono">Offline</span>
                        )
                      ) : (
                        <span className="text-[11px] text-slate-500 font-mono">-- ms</span>
                      )}
                      <span className="text-[10px] text-slate-500 block">{node.tier}</span>
                    </div>

                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                      isActive ? 'bg-[#14F195] border-[#14F195] text-slate-950' : 'border-slate-700 text-transparent'
                    }`}>
                      <Check className="w-3 h-3 stroke-[3]" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add Custom Node Accordion */}
          <div className="pt-2">
            {!showAddCustom ? (
              <button
                onClick={() => setShowAddCustom(true)}
                className="w-full py-2.5 px-4 rounded-xl border border-dashed border-slate-700 hover:border-[#14F195]/50 text-slate-400 hover:text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-[#14F195]" />
                <span>{isId ? 'Tambah Node RPC Khusus (Custom)' : 'Add Custom Solana Node'}</span>
              </button>
            ) : (
              <div className="p-4 rounded-2xl bg-[#141b24] border border-[#2b384e] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">
                    {isId ? 'Tambah Node RPC Baru' : 'Add Custom RPC Node'}
                  </span>
                  <button
                    onClick={() => setShowAddCustom(false)}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    {isId ? 'Batal' : 'Cancel'}
                  </button>
                </div>

                <div className="space-y-2">
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder={isId ? 'Nama Node (contoh: Private QuickNode)' : 'Node Name (e.g. My Helius Node)'}
                    className="w-full px-3 py-2 rounded-xl bg-[#0d121a] border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#14F195]"
                  />
                  <input
                    type="text"
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-xl bg-[#0d121a] border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#14F195] font-mono"
                  />
                </div>

                {customError && (
                  <div className="text-[11px] text-rose-400 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{customError}</span>
                  </div>
                )}

                <button
                  onClick={handleAddCustomNode}
                  className="w-full py-2 rounded-xl bg-[#14F195] hover:bg-[#14F195]/90 text-slate-950 font-bold text-xs transition-colors"
                >
                  {isId ? 'Simpan & Gunakan Node Ini' : 'Save & Activate Node'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#1f2837] bg-[#141b26]/60 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Globe className="w-3.5 h-3.5 text-[#14F195]" />
            <span>{isId ? 'Solana Mainnet-Beta (Slot Live Sync)' : 'Solana Mainnet-Beta (Slot Live Sync)'}</span>
          </div>
          <button
            onClick={onClose}
            className="py-2 px-5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs transition-colors"
          >
            {isId ? 'Tutup' : 'Close'}
          </button>
        </div>

      </div>
    </div>
  );
};
