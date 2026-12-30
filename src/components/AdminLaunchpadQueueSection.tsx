import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  ExternalLink,
  RefreshCw,
  Clock,
  Save,
  Copy,
  Rocket
} from 'lucide-react';
import {
  FuturesListingRequestRecord,
  LaunchpadFeesMap,
  approveFuturesListingRequestOnServer,
  fetchFuturesListingRequests,
  getLaunchpadFees,
  rejectFuturesListingRequestOnServer,
  saveLaunchpadFeesToServer,
  syncLaunchpadFeesFromServer
} from '../services/tokenLaunchpadService';
import { getExplorerTxUrl } from '../services/networks';
import { NativeBridge } from '../services/nativeBridge';

interface AdminLaunchpadQueueSectionProps {
  onPairApproved?: () => void;
  onToast?: (opts: { type: 'success' | 'error' | 'info'; title: string; message?: string }) => void;
}

export const AdminLaunchpadQueueSection: React.FC<AdminLaunchpadQueueSectionProps> = ({
  onPairApproved,
  onToast
}) => {
  const [requests, setRequests] = useState<FuturesListingRequestRecord[]>([]);
  const [isLoadingReqs, setIsLoadingReqs] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showFeesEditor, setShowFeesEditor] = useState(false);
  const [fees, setFees] = useState<LaunchpadFeesMap>(() => getLaunchpadFees());
  const [isSavingFees, setIsSavingFees] = useState(false);

  const loadAll = async () => {
    setIsLoadingReqs(true);
    try {
      const [list, syncedFees] = await Promise.all([
        fetchFuturesListingRequests(),
        syncLaunchpadFeesFromServer()
      ]);
      setRequests(list);
      setFees(syncedFees);
    } finally {
      setIsLoadingReqs(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const pendingReqs = requests.filter(r => r.status === 'pending');

  const handleApprove = async (req: FuturesListingRequestRecord) => {
    setBusyId(req.id);
    try {
      const res = await approveFuturesListingRequestOnServer(req.id);
      if (res?.success) {
        onToast?.({
          type: 'success',
          title: `Pair ${req.symbol} Aktif Global!`,
          message: `Bagi hasil kreator ${req.creatorFeeSharePercent}% telah dikonfigurasi.`
        });
        await loadAll();
        onPairApproved?.();
      } else {
        onToast?.({ type: 'error', title: 'Gagal Menyetujui', message: res?.message || 'Coba lagi.' });
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (req: FuturesListingRequestRecord) => {
    setBusyId(req.id);
    try {
      const res = await rejectFuturesListingRequestOnServer(req.id, 'Pengajuan listing ditolak oleh Admin.');
      if (res?.success) {
        onToast?.({ type: 'info', title: `Pengajuan ${req.symbol} Ditolak` });
        await loadAll();
      } else {
        onToast?.({ type: 'error', title: 'Gagal Menolak', message: res?.message });
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleFeeFieldChange = (netId: string, field: 'presaleListingFee' | 'dexListingFee' | 'futuresListingFee', val: string) => {
    const num = Math.max(0, parseFloat(val) || 0);
    setFees(prev => ({
      ...prev,
      [netId]: { ...prev[netId], [field]: num }
    }));
  };

  const handleSaveFees = async () => {
    setIsSavingFees(true);
    try {
      const ok = await saveLaunchpadFeesToServer(fees);
      onToast?.({
        type: ok ? 'success' : 'error',
        title: ok ? 'Biaya Launchpad Tersimpan Global!' : 'Gagal Menyimpan ke Server',
        message: ok ? 'Biaya tambahan Presale, DEX, dan Futures langsung berlaku.' : 'Pastikan sesi admin aktif.'
      });
    } finally {
      setIsSavingFees(false);
    }
  };

  return (
    <div className="space-y-3 bg-[#101824] border border-[#243247] rounded-2xl p-3.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Rocket className="w-4 h-4 text-[#00f0ff]" />
          <div>
            <h4 className="text-xs font-extrabold text-white">
              Antrian Listing Futures Kreator ({pendingReqs.length} Pending)
            </h4>
            <p className="text-[10px] text-slate-400">
              Pengajuan langsung dari alur Create Token • Termasuk verifikasi fee on-chain
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowFeesEditor(v => !v)}
            className="px-2.5 py-1.5 rounded-lg bg-[#192435] hover:bg-[#223047] border border-[#2b3c55] text-[10px] font-bold text-[#00f0ff]"
          >
            {showFeesEditor ? 'Tutup Biaya' : 'Atur Biaya Launchpad'}
          </button>
          <button
            type="button"
            onClick={loadAll}
            disabled={isLoadingReqs}
            className="p-1.5 rounded-lg bg-[#192435] border border-[#2b3c55] text-slate-300"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingReqs ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Pending / Recent Requests List */}
      {requests.length === 0 ? (
        <div className="text-[11px] text-slate-500 py-2 text-center">
          Belum ada pengajuan listing Market Futures dari kreator token.
        </div>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
          {requests.map(req => (
            <div
              key={req.id}
              className={`p-3 rounded-xl border text-[11px] space-y-2 ${
                req.status === 'pending'
                  ? 'bg-[#171d18] border-amber-500/40'
                  : req.status === 'approved'
                  ? 'bg-[#0e1b18] border-emerald-500/30'
                  : 'bg-[#1b1216] border-rose-500/30'
              }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={req.logoUrl || '/baserocky.png'}
                    alt={req.symbol}
                    className="w-7 h-7 rounded-full object-cover border border-[#2b3c55]"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/baserocky.png'; }}
                  />
                  <div className="min-w-0">
                    <div className="font-extrabold text-white flex items-center gap-1.5 flex-wrap">
                      <span>{req.symbol}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-800 text-slate-300">{req.networkId}</span>
                      <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                        req.status === 'pending' ? 'bg-amber-500/20 text-amber-300' :
                        req.status === 'approved' ? 'bg-emerald-500/20 text-emerald-300' :
                        'bg-rose-500/20 text-rose-300'
                      }`}>
                        {req.status === 'pending' ? 'PENDING' : req.status === 'approved' ? 'AKTIF' : 'DITOLAK'}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      Harga Awal: ${req.initialPriceUsd} • Max {req.maxLeverage}x • Share Kreator: {req.creatorFeeSharePercent}%
                    </div>
                  </div>
                </div>

                {req.status === 'pending' && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleApprove(req)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-black font-extrabold text-[10px] flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Setujui</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleReject(req)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold text-[10px] flex items-center gap-1"
                    >
                      <XCircle className="w-3 h-3" />
                      <span>Tolak</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap text-[10px] font-mono text-slate-300 bg-[#0b1017] px-2.5 py-1.5 rounded-lg border border-[#1f2a3b]">
                <button
                  type="button"
                  onClick={() => {
                    NativeBridge.copyToClipboard(req.creatorWalletAddress);
                    onToast?.({ type: 'info', title: 'Wallet Kreator Disalin', message: req.creatorWalletAddress });
                  }}
                  className="flex items-center gap-1 hover:text-[#00f0ff]"
                >
                  <span>Kreator: {req.creatorWalletAddress.slice(0, 6)}...{req.creatorWalletAddress.slice(-4)}</span>
                  <Copy className="w-2.5 h-2.5" />
                </button>
                {req.feeTxHash && (
                  <a
                    href={req.feeExplorerUrl || getExplorerTxUrl(req.networkId as any, req.feeTxHash)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-amber-300 hover:underline flex items-center gap-1"
                  >
                    <span>Fee: {req.feePaidAmount} {req.feePaidCurrency}</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Configurable Launchpad Fees Editor */}
      {showFeesEditor && (
        <div className="pt-2 border-t border-[#243247] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-200 flex items-center gap-1">
              <Clock className="w-3 h-3 text-amber-400" />
              <span>Biaya Tambahan Launchpad per Jaringan</span>
            </span>
            <button
              type="button"
              disabled={isSavingFees}
              onClick={handleSaveFees}
              className="px-3 py-1 rounded-lg bg-[#00f0ff] text-black font-extrabold text-[10px] flex items-center gap-1"
            >
              <Save className="w-3 h-3" />
              <span>{isSavingFees ? 'Menyimpan...' : 'Simpan Global'}</span>
            </button>
          </div>
          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
            {(Object.entries(fees) as [string, { presaleListingFee: number; dexListingFee: number; futuresListingFee: number; currencySymbol: string }][]).map(([netId, cfg]) => (
              <div key={netId} className="grid grid-cols-4 gap-1.5 items-center bg-[#0b1017] border border-[#1f2a3b] rounded-lg px-2 py-1.5 text-[10px]">
                <span className="font-bold text-white truncate">{netId} ({cfg.currencySymbol})</span>
                <label className="space-y-0.5">
                  <span className="text-slate-500 block">Presale</span>
                  <input
                    type="number"
                    step="any"
                    value={cfg.presaleListingFee}
                    onChange={e => handleFeeFieldChange(netId, 'presaleListingFee', e.target.value)}
                    className="w-full bg-[#151e2c] border border-[#2a3a52] rounded px-1.5 py-0.5 text-white font-mono"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="text-slate-500 block">DEX</span>
                  <input
                    type="number"
                    step="any"
                    value={cfg.dexListingFee}
                    onChange={e => handleFeeFieldChange(netId, 'dexListingFee', e.target.value)}
                    className="w-full bg-[#151e2c] border border-[#2a3a52] rounded px-1.5 py-0.5 text-white font-mono"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="text-slate-500 block">Futures</span>
                  <input
                    type="number"
                    step="any"
                    value={cfg.futuresListingFee}
                    onChange={e => handleFeeFieldChange(netId, 'futuresListingFee', e.target.value)}
                    className="w-full bg-[#151e2c] border border-[#2a3a52] rounded px-1.5 py-0.5 text-white font-mono"
                  />
                </label>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
