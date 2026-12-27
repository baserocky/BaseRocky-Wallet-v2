import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  Gift,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Save,
  ShieldCheck,
  Wallet,
  Clock
} from 'lucide-react';
import { ReferralIdrConfig } from '../types';
import {
  AdminReferralIdrOverview,
  DEFAULT_REFERRAL_IDR_CONFIG,
  actOnReferralIdrWithdrawal,
  fetchAdminReferralIdrOverview,
  formatIdrShort,
  normalizeReferralIdrConfig,
  readCachedReferralIdrConfig,
  saveAdminReferralIdrConfig,
  saveCachedReferralIdrConfig
} from '../services/referralIdrService';
import { globalDeveloperSyncService } from '../services/globalDeveloperSyncService';
import { isCloudGlobalWriteReady } from '../services/adminFirestoreAtomicService';

interface AdminReferralIdrTabProps {
  showToast: (toast: { type: 'success' | 'error' | 'info' | 'warning'; title: string; message?: string }) => void;
}

export const AdminReferralIdrTab: React.FC<AdminReferralIdrTabProps> = ({ showToast }) => {
  const [overview, setOverview] = useState<AdminReferralIdrOverview | null>(null);
  const [config, setConfig] = useState<ReferralIdrConfig>(() => readCachedReferralIdrConfig() || DEFAULT_REFERRAL_IDR_CONFIG);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [backendWarning, setBackendWarning] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [data, cloudCfgRaw] = await Promise.all([
        fetchAdminReferralIdrOverview(),
        globalDeveloperSyncService.fetchReferralIdrConfig().catch(() => null)
      ]);
      const cloudCfg = cloudCfgRaw ? normalizeReferralIdrConfig(cloudCfgRaw) : null;
      const cachedCfg = readCachedReferralIdrConfig();

      if (data) {
        setOverview(data);
        setBackendWarning(null);
        const srvCfg = data.config;
        const bestCfg =
          cloudCfg && (cloudCfg.updatedAt || 0) > (srvCfg.updatedAt || 0)
            ? cloudCfg
            : srvCfg;
        setConfig(bestCfg);
        saveCachedReferralIdrConfig(bestCfg);
      } else {
        const bestFallback =
          cloudCfg && (!cachedCfg || (cloudCfg.updatedAt || 0) >= (cachedCfg.updatedAt || 0))
            ? cloudCfg
            : cachedCfg;
        if (bestFallback) {
          setConfig(bestFallback);
        }
        setBackendWarning(
          'Endpoint server Referral IDR belum aktif atau mengembalikan HTML. Pengaturan tetap tersimpan global melalui Cloud Firestore saat Google Admin aktif, namun antrean penarikan membutuhkan server Node.js terbaru.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const nextDraft: ReferralIdrConfig = {
        ...config,
        updatedAt: Date.now()
      };
      const res = await saveAdminReferralIdrConfig(nextDraft);
      const canCloudWrite = isCloudGlobalWriteReady();

      if (res.success && res.config) {
        setConfig(res.config);
        setBackendWarning(null);
        saveCachedReferralIdrConfig(res.config);
        if (canCloudWrite) {
          await globalDeveloperSyncService.forceSaveReferralIdrConfig(res.config).catch(() => {});
        } else {
          await globalDeveloperSyncService.broadcastUpdate({ referralIdrConfig: res.config }).catch(() => {});
        }
        showToast({
          type: 'success',
          title: 'Pengaturan Referral IDR Disimpan',
          message: `Komisi per teman: ${formatIdrShort(res.config.commissionPerInviteIdr)}`
        });
        await loadData();
        return;
      }

      if (canCloudWrite) {
        const directRes = await globalDeveloperSyncService.forceSaveReferralIdrConfig(nextDraft);
        if (directRes.ok) {
          setConfig(nextDraft);
          saveCachedReferralIdrConfig(nextDraft);
          if (res.htmlFallback || res.missingEverywhere) {
            setBackendWarning(
              res.error || 'Endpoint server Referral IDR mengembalikan HTML/tidak tersedia. Perubahan disimpan langsung ke Cloud Firestore.'
            );
          }
          showToast({
            type: 'warning',
            title: 'Disimpan ke Cloud Firestore',
            message: `Pengaturan global tersimpan di Cloud (${formatIdrShort(nextDraft.commissionPerInviteIdr)}/teman). Catatan server: ${res.error || 'Server belum terupdate'}`
          });
          return;
        }
      }

      showToast({
        type: 'error',
        title: 'Gagal Menyimpan',
        message: res.error || 'Terjadi kesalahan saat menyimpan konfigurasi referral IDR.'
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleWithdrawalAction = async (recordId: string, action: 'approve' | 'reject') => {
    setProcessingId(recordId);
    try {
      const res = await actOnReferralIdrWithdrawal(recordId, action);
      if (!res.success) {
        showToast({ type: 'error', title: 'Gagal Memproses', message: res.error });
        return;
      }
      showToast({
        type: 'success',
        title: action === 'approve' ? 'Penarikan Disetujui & Cair!' : 'Penarikan Ditolak',
        message: action === 'approve'
          ? 'Saldo Rupiah (IDR) telah langsung dikreditkan ke dompet pengguna.'
          : 'Saldo dikembalikan ke komisi referral pengguna.'
      });
      await loadData();
    } finally {
      setProcessingId(null);
    }
  };

  const shortAddr = (addr: string) =>
    addr && addr.length > 12 ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : addr || '-';

  return (
    <div className="space-y-4">
      {backendWarning && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 leading-relaxed">
          {backendWarning}
        </div>
      )}
      {/* Header & KPI Stats */}
      <div className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#212c3d] pb-3">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Gift className="w-4 h-4 text-[#00f0ff]" />
              <span>Komisi Referral IDR & Syarat Penarikan Dompet</span>
            </h3>
            <p className="text-[11px] text-slate-400">
              Atur nominal komisi Rupiah per teman yang berhasil diundang serta syarat agar hadiah bisa ditarik ke Saldo IDR dompet.
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            disabled={isLoading}
            className="px-3 py-1.5 rounded-xl bg-[#1a2434] hover:bg-[#233146] border border-[#2b3a52] text-xs font-bold text-slate-200 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#00f0ff]' : ''}`} />
            <span>Segarkan</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 rounded-xl bg-[#0e1520] border border-[#1f2c3f]">
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <Users className="w-3 h-3 text-[#00f0ff]" />
              <span>Total Undangan</span>
            </div>
            <div className="text-sm font-mono font-extrabold text-white mt-1">
              {overview?.stats?.totalInvites ?? 0} teman
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#0e1520] border border-[#1f2c3f]">
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <Gift className="w-3 h-3 text-emerald-400" />
              <span>Komisi Dibagikan</span>
            </div>
            <div className="text-sm font-mono font-extrabold text-emerald-300 mt-1">
              {formatIdrShort(overview?.stats?.totalCommissionIssuedIdr ?? 0)}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#0e1520] border border-[#1f2c3f]">
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <Wallet className="w-3 h-3 text-cyan-400" />
              <span>Total Ditarik</span>
            </div>
            <div className="text-sm font-mono font-extrabold text-cyan-300 mt-1">
              {formatIdrShort(overview?.stats?.totalWithdrawnIdr ?? 0)}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#0e1520] border border-[#1f2c3f]">
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <Clock className="w-3 h-3 text-amber-400" />
              <span>Menunggu ACC</span>
            </div>
            <div className="text-sm font-mono font-extrabold text-amber-300 mt-1">
              {overview?.stats?.pendingWithdrawCount ?? 0} ({formatIdrShort(overview?.stats?.pendingWithdrawTotalIdr ?? 0)})
            </div>
          </div>
        </div>
      </div>

      {/* Config Form */}
      <div className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-white">Aktifkan Program Komisi Referral IDR</div>
            <div className="text-[10px] text-slate-400">
              Saat aktif, setiap teman baru yang mendaftar via link referral langsung memberi komisi IDR ke pengundang.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConfig((prev) => ({ ...prev, enabled: !prev.enabled }))}
            className={`w-12 h-6 rounded-full p-1 transition-colors flex items-center ${
              config.enabled ? 'bg-[#00f0ff]' : 'bg-slate-700'
            }`}
          >
            <div
              className={`w-4 h-4 rounded-full bg-black transition-transform ${
                config.enabled ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Komisi per teman */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-200 block">
              Komisi per Teman (IDR)
            </label>
            <input
              type="number"
              min={0}
              step={1000}
              value={config.commissionPerInviteIdr}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, commissionPerInviteIdr: Math.max(0, Math.round(Number(e.target.value) || 0)) }))
              }
              className="w-full px-3 py-2.5 rounded-xl bg-[#0d1420] border border-[#26354a] focus:border-[#00f0ff] text-sm font-mono font-bold text-emerald-300 outline-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {[10000, 15000, 25000, 50000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, commissionPerInviteIdr: preset }))}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                    config.commissionPerInviteIdr === preset
                      ? 'bg-[#00f0ff]/20 border-[#00f0ff]/60 text-[#00f0ff]'
                      : 'bg-[#0d1420] border-[#223045] text-slate-400 hover:text-white'
                  }`}
                >
                  Rp {(preset / 1000).toLocaleString('id-ID')}rb
                </button>
              ))}
            </div>
          </div>

          {/* Minimum Penarikan */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-200 block">
              Syarat Min. Penarikan Komisi (IDR)
            </label>
            <input
              type="number"
              min={1000}
              step={5000}
              value={config.minWithdrawIdr}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, minWithdrawIdr: Math.max(1000, Math.round(Number(e.target.value) || 1000)) }))
              }
              className="w-full px-3 py-2.5 rounded-xl bg-[#0d1420] border border-[#26354a] focus:border-[#00f0ff] text-sm font-mono font-bold text-white outline-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {[10000, 25000, 50000, 100000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, minWithdrawIdr: preset }))}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                    config.minWithdrawIdr === preset
                      ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-300'
                      : 'bg-[#0d1420] border-[#223045] text-slate-400 hover:text-white'
                  }`}
                >
                  Rp {(preset / 1000).toLocaleString('id-ID')}rb
                </button>
              ))}
            </div>
          </div>

          {/* Min Teman */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-200 block">
              Syarat Min. Teman Diundang
            </label>
            <input
              type="number"
              min={0}
              max={1000}
              value={config.minInvitesToWithdraw}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, minInvitesToWithdraw: Math.max(0, Math.round(Number(e.target.value) || 0)) }))
              }
              className="w-full px-3 py-2.5 rounded-xl bg-[#0d1420] border border-[#26354a] focus:border-[#00f0ff] text-sm font-mono font-bold text-white outline-none"
            />
            <p className="text-[10px] text-slate-500">Contoh: 1, 3, atau 5 teman aktif sebelum bisa tarik.</p>
          </div>

          {/* Min Deposit Pengguna */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-200 block">
              Syarat Min. Deposit Dompet (IDR)
            </label>
            <input
              type="number"
              min={0}
              step={10000}
              value={config.minDepositRequiredIdr}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, minDepositRequiredIdr: Math.max(0, Math.round(Number(e.target.value) || 0)) }))
              }
              className="w-full px-3 py-2.5 rounded-xl bg-[#0d1420] border border-[#26354a] focus:border-[#00f0ff] text-sm font-mono font-bold text-white outline-none"
            />
            <p className="text-[10px] text-slate-500">Isi 0 jika tidak ada syarat deposit minimum.</p>
          </div>
        </div>

        {/* Toggle Persetujuan Admin */}
        <div className="p-3 rounded-xl bg-[#0e1520] border border-[#1f2c3f] flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              <span>Wajib Persetujuan Admin Sebelum Cair</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Nonaktif = langsung masuk otomatis ke Saldo IDR dompet. Aktif = masuk antrean ACC admin dulu.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConfig((prev) => ({ ...prev, requireAdminApproval: !prev.requireAdminApproval }))}
            className={`w-12 h-6 rounded-full p-1 transition-colors flex items-center shrink-0 ${
              config.requireAdminApproval ? 'bg-amber-400' : 'bg-slate-700'
            }`}
          >
            <div
              className={`w-4 h-4 rounded-full bg-black transition-transform ${
                config.requireAdminApproval ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Catatan Syarat */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold text-slate-200 block">
            Catatan / Syarat Tambahan dari Admin (tampil di Riwayat Hadiah)
          </label>
          <textarea
            rows={2}
            maxLength={300}
            value={config.termsNote}
            onChange={(e) => setConfig((prev) => ({ ...prev, termsNote: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl bg-[#0d1420] border border-[#26354a] focus:border-[#00f0ff] text-xs text-slate-200 outline-none resize-none"
          />
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="w-full py-3 rounded-xl bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{isSaving ? 'Menyimpan...' : 'Simpan Pengaturan Referral IDR'}</span>
        </button>
      </div>

      {/* Antrean & Riwayat Penarikan Komisi IDR */}
      <div className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl space-y-3">
        <h4 className="text-xs font-extrabold text-white">
          Permintaan & Riwayat Penarikan Komisi IDR
        </h4>
        {(overview?.withdrawals || []).length === 0 ? (
          <div className="p-4 rounded-xl bg-[#0e1520] border border-[#1f2c3f] text-center text-xs text-slate-400">
            Belum ada permintaan penarikan komisi IDR.
          </div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {overview!.withdrawals.map((wd) => (
              <div
                key={wd.id}
                className="p-3 rounded-xl bg-[#0e1520] border border-[#1f2c3f] flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-white">{shortAddr(wd.ownerAddress)}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                        wd.status === 'completed'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : wd.status === 'rejected'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {wd.status}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Kode: <span className="font-mono text-cyan-300">{wd.referralCode}</span> •{' '}
                    {new Date(wd.createdAt).toLocaleString('id-ID')}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-extrabold text-emerald-300">
                    {formatIdrShort(wd.amountIdr)}
                  </span>
                  {wd.status === 'pending' ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={processingId === wd.id}
                        onClick={() => handleWithdrawalAction(wd.id, 'approve')}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-[10px] font-extrabold flex items-center gap-1 disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Setujui</span>
                      </button>
                      <button
                        type="button"
                        disabled={processingId === wd.id}
                        onClick={() => handleWithdrawalAction(wd.id, 'reject')}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-[10px] font-bold flex items-center gap-1 disabled:opacity-50"
                      >
                        <XCircle className="w-3 h-3" />
                        <span>Tolak</span>
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Riwayat Komisi Terbaru */}
      {(overview?.recentCommissions || []).length > 0 && (
        <div className="p-4 bg-[#141b26] border border-[#222c3c] rounded-2xl space-y-2.5">
          <h4 className="text-xs font-extrabold text-white">Riwayat Komisi Undangan Terbaru</h4>
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {overview!.recentCommissions.slice(0, 20).map((com) => (
              <div
                key={com.id}
                className="p-2.5 rounded-xl bg-[#0e1520] border border-[#1f2c3f] flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="text-white font-semibold truncate">{com.note || 'Komisi Referral IDR'}</div>
                  <div className="text-[10px] font-mono text-slate-400">
                    Pengundang: {shortAddr(com.ownerAddress)} ({com.referralCode})
                  </div>
                </div>
                <div className="font-mono font-bold text-emerald-400 shrink-0">
                  +{formatIdrShort(com.amountIdr)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
