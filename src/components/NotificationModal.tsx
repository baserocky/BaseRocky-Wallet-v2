import React, { useState, useEffect } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { NotificationService } from '../services/notificationService';
import { WebPushService } from '../services/webPushService';
import { AppNotificationItem, NotificationCategory, NotificationSettings } from '../types';
import {
  X,
  Megaphone,
  Bell,
  BellRing,
  Volume2,
  VolumeX,
  Vibrate,
  ShieldAlert,
  TrendingUp,
  ArrowDownLeft,
  ArrowUpRight,
  QrCode,
  Gift,
  CheckCircle2,
  Trash2,
  Sparkles,
  SlidersHorizontal,
  Inbox,
  Send,
  AlertTriangle,
  Timer,
  Smartphone,
  ExternalLink,
  Copy,
  Check,
  Loader2,
  RefreshCw
} from 'lucide-react';

interface NotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NotificationModal: React.FC<NotificationModalProps> = ({ isOpen, onClose }) => {
  const { settings, updateSettings, showToast, t } = useWallet();
  const [activeTab, setActiveTab] = useState<'inbox' | 'settings'>('inbox');
  const [selectedCategory, setSelectedCategory] = useState<NotificationCategory>('all');
  const [notifications, setNotifications] = useState<AppNotificationItem[]>([]);
  const [permissionState, setPermissionState] = useState<'granted' | 'denied' | 'default' | 'unsupported'>('default');
  const [realBrowserPerm, setRealBrowserPerm] = useState<'granted' | 'denied' | 'default' | 'unsupported'>('default');
  const [isRequestingPerm, setIsRequestingPerm] = useState(false);
  const [countdownSecs, setCountdownSecs] = useState<number | null>(null);
  const [isSchedulingPush, setIsSchedulingPush] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [isInsideIframe, setIsInsideIframe] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [pushDeviceCount, setPushDeviceCount] = useState<number | null>(null);

  const notifSettings: NotificationSettings = settings.notifications || {
    enabled: true,
    pushNotifications: true,
    transactionAlerts: true,
    priceAlerts: true,
    qrisAlerts: true,
    securityAlerts: true,
    rewardAlerts: true,
    soundEnabled: true,
    vibrationEnabled: true
  };

  useEffect(() => {
    setNotifications(NotificationService.getStoredNotifications());
    setPermissionState(NativeBridge.getNotificationPermission());
    setRealBrowserPerm(NativeBridge.getRealBrowserPermission());

    const unsubscribe = NotificationService.subscribe(items => {
      setNotifications(items);
    });
    return () => unsubscribe();
  }, []);

  // Re-check permission state when modal opens or when user returns to app from Android Settings
  useEffect(() => {
    if (!isOpen) return;
    const syncPerm = async () => {
      const p = NativeBridge.getNotificationPermission();
      setPermissionState(p);
      setRealBrowserPerm(NativeBridge.getRealBrowserPermission());
      const inIframe = WebPushService.isInsideIframe();
      setIsInsideIframe(inIframe);

      if (p === 'granted' && !inIframe) {
        const subRes = await WebPushService.subscribeUser().catch(() => ({ success: false }));
        if (subRes.success) {
          setPushSubscribed(true);
        }
      }

      try {
        const statusRes = await fetch('/api/push/status');
        const statusData = await statusRes.json();
        if (statusData.success) {
          setPushDeviceCount(statusData.count);
        }
      } catch {}
    };
    syncPerm();
    window.addEventListener('focus', syncPerm);
    document.addEventListener('visibilitychange', syncPerm);
    return () => {
      window.removeEventListener('focus', syncPerm);
      document.removeEventListener('visibilitychange', syncPerm);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleOpenDirect = () => {
    NativeBridge.hapticFeedback('medium');
    const directUrl = window.location.href;
    window.open(directUrl, '_blank');
  };

  const handleCopyLink = () => {
    NativeBridge.hapticFeedback('light');
    const directUrl = window.location.href;
    navigator.clipboard.writeText(directUrl);
    setCopiedLink(true);
    showToast({
      type: 'success',
      title: 'Tautan Disalin! 📋',
      message: 'Buka Google Chrome di HP Anda lalu tempel tautan ini di bilah alamat.'
    });
    setTimeout(() => setCopiedLink(false), 3000);
  };

  const handleUpdateNotifSettings = (updates: Partial<NotificationSettings>) => {
    NativeBridge.hapticFeedback('light');
    const newSettings = { ...notifSettings, ...updates };
    updateSettings({ notifications: newSettings });
  };

  const handleRequestPermission = async () => {
    setIsRequestingPerm(true);
    NativeBridge.hapticFeedback('medium');
    try {
      const perm = await NativeBridge.requestNotificationPermission();
      setPermissionState(perm);
      if (perm === 'granted') {
        NativeBridge.setForceNotificationsEnabled(true);
        handleUpdateNotifSettings({ pushNotifications: true, enabled: true });
        showToast({
          type: 'success',
          title: 'Notifikasi HP Berhasil Aktif! 🎉',
          message: 'Pemberitahuan P2P, deposit QRIS, dan sinyal bot kini aktif di layar HP Anda.'
        });
        NativeBridge.playNotificationSound('success');
        NativeBridge.sendSystemNotification(
          '🎉 BaseRocky Notifikasi Aktif!',
          'Notifikasi handphone Anda telah berhasil terhubung dan siap menerima pesan transaksi.'
        );
      } else {
        showToast({
          type: 'info',
          title: 'Izin Status Android',
          message: 'Jika notifikasi sudah diaktifkan di Setelan HP Anda (seperti di Pengaturan Aplikasi), silakan tekan tombol "Saya Sudah Izinkan di Setelan HP" di bawah.'
        });
      }
    } catch (err) {
      showToast({
        type: 'warning',
        title: 'Izin Notifikasi',
        message: 'Tidak dapat menampilkan pop-up browser. Anda dapat langsung mengonfirmasi izin di bawah.'
      });
    } finally {
      setIsRequestingPerm(false);
    }
  };

  const handleForceConfirmPermission = () => {
    NativeBridge.hapticFeedback('success');
    NativeBridge.setForceNotificationsEnabled(true);
    setPermissionState('granted');
    handleUpdateNotifSettings({ pushNotifications: true, enabled: true });
    showToast({
      type: 'success',
      title: 'Notifikasi Android Dikonfirmasi! 🚀',
      message: 'Status notifikasi HP telah diaktifkan. Mengirimkan notifikasi tes ke layar & status bar HP Anda...'
    });
    NativeBridge.playNotificationSound('success');
    NativeBridge.sendSystemNotification(
      '🎉 BaseRocky Wallet Aktif!',
      'Pemberitahuan P2P, QRIS, & sinyal bot kini langsung muncul di status bar & layar kunci HP.'
    );
  };

  const handleSendTestNotification = async () => {
    NativeBridge.hapticFeedback('success');
    NativeBridge.playNotificationSound('success');

    // Jika izin Chrome masih default, minta izin secara interaktif dari klik user
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        const res = await Notification.requestPermission();
        setRealBrowserPerm(res as any);
      } catch {}
    }

    // 1. Dispatch in-app notification
    const testItem = NotificationService.addNotification({
      type: 'reward',
      category: 'reward',
      title: '🎉 BaseRocky Test Alert Berhasil!',
      body: 'Notifikasi real-time, suara audio alert lonceng, getaran, dan pembaruan P2P/QRIS berjalan lancar.'
    }, notifSettings);

    // 2. Dispatch real OS / ServiceWorker notification to status bar & heads-up banner
    NativeBridge.sendSystemNotification(
      '🎉 BaseRocky Test Alert Berhasil!',
      'Notifikasi real-time & sinyal trading berjalan lancar di status bar HP Anda.'
    );

    showToast({
      type: 'success',
      title: 'Notifikasi Terkirim! 🚀',
      message: 'Periksa spanduk atas layar dan bilah notifikasi HP Anda.'
    });
  };

  const handleBackgroundTest = async () => {
    if (countdownSecs !== null || isSchedulingPush) return;
    setIsSchedulingPush(true);
    NativeBridge.hapticFeedback('medium');

    // 1. Cek jika di dalam iFrame
    if (WebPushService.isInsideIframe()) {
      setIsSchedulingPush(false);
      showToast({
        type: 'warning',
        title: '⚠️ Buka di Browser HP Langsung',
        message: 'Browser melarang notifikasi di dalam jendela editor. Buka di tab baru atau install PWA.'
      });
      return;
    }

    // 2. Cek jika diblokir di Chrome
    if (typeof Notification !== 'undefined' && Notification.permission === 'denied') {
      setIsSchedulingPush(false);
      showToast({
        type: 'error',
        title: 'Izin Notifikasi Diblokir di Chrome',
        message: 'Ketuk ikon gembok di sebelah kiri alamat web Chrome > Izin > Notifikasi > Izinkan.'
      });
      return;
    }

    // 3. Minta izin jika masih default
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        const res = await Notification.requestPermission();
        setRealBrowserPerm(res as any);
        if (res !== 'granted') {
          setIsSchedulingPush(false);
          showToast({
            type: 'warning',
            title: 'Izin Chrome Diperlukan',
            message: 'Pilih "Izinkan" pada pop-up Chrome agar notifikasi dapat masuk ke status bar HP.'
          });
          return;
        }
      } catch (err: any) {
        setIsSchedulingPush(false);
        showToast({
          type: 'error',
          title: 'Gagal Meminta Izin Browser',
          message: err?.message || 'Izin notifikasi tidak dapat diakses'
        });
        return;
      }
    }

    // 4. Jadwalkan Server-Side Web Push (8 detik)
    try {
      const pushResult = await WebPushService.scheduleServerBackgroundPush(
        8,
        'BTC breaks out',
        'BTC breaks above $81,000, now at $81,014.'
      );

      setIsSchedulingPush(false);

      if (!pushResult.success) {
        showToast({
          type: 'error',
          title: 'Push Belum Siap',
          message: pushResult.message || 'Gagal menjadwalkan notifikasi latar belakang'
        });
        return;
      }

      setPushSubscribed(true);
      showToast({
        type: 'success',
        title: '⏱️ Berhasil! SEGERA Tutup Aplikasi! (8s)',
        message: 'Tekan tombol HOME atau matikan layar HP sekarang. Server akan mengirim notifikasi ke bilah atas HP Anda.'
      });

      setCountdownSecs(8);
      let count = 8;
      const interval = setInterval(() => {
        count -= 1;
        if (count > 0) {
          setCountdownSecs(count);
          NativeBridge.hapticFeedback('light');
        } else {
          clearInterval(interval);
          setCountdownSecs(null);
          NativeBridge.playNotificationSound('success');
          NativeBridge.hapticFeedback('success');

          // Fallback jika aplikasi ternyata masih dibuka di layar depan
          NativeBridge.sendSystemNotification(
            'BTC breaks out',
            'BTC breaks above $81,000, now at $81,014.'
          );

          NotificationService.addNotification({
            type: 'price_alert',
            category: 'price',
            title: 'BTC breaks out',
            body: 'BTC breaks above $81,000, now at $81,014.'
          }, notifSettings);
        }
      }, 1000);
    } catch (err: any) {
      setIsSchedulingPush(false);
      showToast({
        type: 'error',
        title: 'Koneksi Server Gagal',
        message: err?.message || 'Tidak dapat terhubung ke server push'
      });
    }
  };

  const handleMarkAllRead = () => {
    NativeBridge.hapticFeedback('light');
    NotificationService.markAllAsRead();
  };

  const handleClearAll = () => {
    NativeBridge.hapticFeedback('medium');
    NotificationService.clearAll();
  };

  const handleDeleteItem = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    NativeBridge.hapticFeedback('light');
    NotificationService.deleteNotification(id);
  };

  const safeNotifications = notifications || [];

  const filteredNotifications = safeNotifications.filter(item => {
    if (selectedCategory === 'all') return true;
    return item.category === selectedCategory;
  });

  const unreadCount = safeNotifications.filter(n => !n.read).length;

  const getCategoryIcon = (type: string) => {
    switch (type) {
      case 'tx_incoming':
        return <ArrowDownLeft className="w-4 h-4 text-[#00d182]" />;
      case 'tx_outgoing':
        return <ArrowUpRight className="w-4 h-4 text-[#ff3b69]" />;
      case 'price_alert':
        return <TrendingUp className="w-4 h-4 text-[#00f0ff]" />;
      case 'qris_deposit':
        return <QrCode className="w-4 h-4 text-purple-400" />;
      case 'reward':
        return <Gift className="w-4 h-4 text-amber-400" />;
      case 'security':
        return <ShieldAlert className="w-4 h-4 text-[#ff3b69]" />;
      default:
        return <Megaphone className="w-4 h-4 text-[#00f0ff]" />;
    }
  };

  const formatTimestamp = (ts: number) => {
    const diffSeconds = Math.floor((Date.now() - ts) / 1000);
    if (diffSeconds < 60) return t('justNow');
    const diffMins = Math.floor(diffSeconds / 60);
    if (diffMins < 60) return `${diffMins} ${t('minuteAgo')}`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} ${t('hoursAgo')}`;
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 select-none animate-fade-in">
      <div className="w-full max-w-md bg-[#161c24] border border-[#212835] rounded-3xl p-5 sm:p-6 shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#212835]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#09262c] text-[#00f0ff] border border-[#00f0ff]/30 flex items-center justify-center">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>{t('notifications')}</span>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#ff3b69]/20 border border-[#ff3b69]/40 text-[#ff3b69] text-[10px] font-bold">
                    {unreadCount} new
                  </span>
                )}
              </h3>
              <div className="text-[11px] text-slate-400">
                {activeTab === 'inbox' ? t('notificationInbox') : t('notificationSettings')}
              </div>
            </div>
          </div>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-[#1c2430] hover:bg-[#252e3e] text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Toggle: Inbox vs Settings */}
        <div className="grid grid-cols-2 gap-2 my-3 p-1 bg-[#0e1218] border border-[#212835] rounded-2xl">
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('inbox');
            }}
            className={`py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all ${
              activeTab === 'inbox'
                ? 'bg-[#1c2430] text-[#00f0ff] shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Inbox className="w-4 h-4" />
            <span>{t('notificationInbox')}</span>
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('settings');
            }}
            className={`py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all ${
              activeTab === 'settings'
                ? 'bg-[#1c2430] text-[#00f0ff] shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>{t('notificationSettings')}</span>
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto pr-0.5 space-y-3">
          {activeTab === 'inbox' ? (
            <>
              {/* Peringatan iFrame Preview untuk Pengujian Notifikasi Mobile */}
              {isInsideIframe && (
                <div className="p-3 rounded-2xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border border-amber-500/40 space-y-2.5 text-xs text-amber-200 shadow-md">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-white text-xs">Penting: Buka di Browser HP (Bukan iFrame)</div>
                      <div className="text-[10.5px] text-amber-100/80 leading-relaxed mt-0.5">
                        Browser Chrome melarang Web Push jika situs dibuka di dalam jendela pratinjau editor. Untuk menguji notifikasi saat aplikasi ditutup (seperti Bitget Wallet), Anda wajib membuka tautan aplikasi langsung di tab baru browser Chrome HP.
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={handleOpenDirect}
                      className="flex-1 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-[11px] transition-all flex items-center justify-center gap-1.5 shadow cursor-pointer active:scale-95"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Buka di Tab Baru Chrome</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="py-2 px-3 rounded-xl bg-[#141b26] hover:bg-[#1a2332] border border-amber-500/40 text-amber-200 font-bold text-[11px] transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedLink ? 'Tersalin!' : 'Salin URL'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Mobile Phone Push Notification Banner & Permission Request */}
              {permissionState !== 'granted' && (
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-cyan-500/10 to-transparent border border-amber-500/30 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BellRing className="w-4 h-4 text-amber-400 shrink-0 animate-bounce" />
                      <span className="text-xs font-bold text-white">Notifikasi Handphone Belum Aktif</span>
                    </div>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/20 text-amber-300">
                      {permissionState === 'denied' ? 'Diblokir Browser' : 'Perlu Izin'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {permissionState === 'denied'
                      ? 'Izin notifikasi diblokir pada browser HP Anda. Buka Pengaturan Situs browser (ikon gembok/setelan) lalu ubah izin Notifikasi ke "Izinkan", atau tekan konfirmasi di bawah jika sudah diaktifkan di Android.'
                      : 'Izinkan notifikasi agar status pembayaran P2P, deposit QRIS, dan sinyal bot langsung muncul di layar kunci & status bar HP Anda.'}
                  </p>

                  <div className="space-y-2 pt-1">
                    {permissionState !== 'denied' && (
                      <button
                        type="button"
                        disabled={isRequestingPerm}
                        onClick={handleRequestPermission}
                        className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-cyan-500 hover:from-amber-400 hover:to-cyan-400 disabled:opacity-70 text-black font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                      >
                        {isRequestingPerm ? (
                          <>
                            <div className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                            <span>Meminta Izin Browser...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Izinkan Notifikasi di Handphone Sekarang</span>
                          </>
                        )}
                      </button>
                    )}

                    {/* Tombol Konfirmasi Langsung bagi pengguna yang sudah aktifkan di Pengaturan Android */}
                    <button
                      type="button"
                      onClick={handleForceConfirmPermission}
                      className="w-full py-2.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-black font-black text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 border border-emerald-300/40"
                    >
                      <CheckCircle2 className="w-4 h-4 text-black shrink-0" />
                      <span>Saya Sudah Izinkan di Setelan HP (Aktifkan & Tes)</span>
                    </button>
                    <p className="text-[10px] text-slate-400 text-center">
                      ✓ Jika sudah mengaktifkan sakelar di Setelan HP Android Anda, klik tombol hijau di atas.
                    </p>
                  </div>
                </div>
              )}

              {/* Quick Mobile Notification Test Button when granted */}
              {permissionState === 'granted' && (
                <div className="p-3.5 rounded-2xl bg-[#0e1622] border border-emerald-500/40 space-y-3 shadow-lg">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center shrink-0 mt-0.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white flex items-center gap-1.5">
                          <span>Notifikasi HP Aktif & Terhubung</span>
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">
                          Pemberitahuan muncul di status bar, bilah notifikasi & layar kunci HP.
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-[10px] bg-[#141b26] border border-slate-700/60 px-2.5 py-1 rounded-lg text-slate-300 shrink-0">
                      <span className={`w-2 h-2 rounded-full ${pushSubscribed ? 'bg-emerald-400' : 'bg-cyan-400 animate-pulse'}`} />
                      <span className="font-semibold text-[10px]">{pushSubscribed ? 'FCM Siap' : 'Web Push Siap'}</span>
                    </div>
                  </div>

                  {/* Deteksi izin riil browser Chrome */}
                  {realBrowserPerm === 'default' && (
                    <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-[11px] space-y-2">
                      <div className="flex items-center gap-1.5 font-bold">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>Satu Langkah Lagi untuk Status Bar Chrome:</span>
                      </div>
                      <p className="text-[10px] text-amber-100/80 leading-relaxed">
                        Pengaturan Android Anda sudah aktif. Ketuk tombol di bawah untuk mengizinkan pop-up izin browser Chrome agar ikon notifikasi muncul di bilah atas HP:
                      </p>
                      <button
                        type="button"
                        disabled={isRequestingPerm}
                        onClick={handleRequestPermission}
                        className="w-full py-2 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-black font-extrabold text-[11px] rounded-lg shadow transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                      >
                        <BellRing className="w-3.5 h-3.5" />
                        <span>Izinkan Pop-up Chrome Sekarang</span>
                      </button>
                    </div>
                  )}

                  {realBrowserPerm === 'denied' && (
                    <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-[10px] space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-rose-300">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span>Izin Notifikasi Diblokir di Chrome:</span>
                      </div>
                      <p className="text-slate-300 leading-relaxed">
                        1. Ketuk ikon gembok/setelan di bilah alamat atas browser (URL bar).<br />
                        2. Pilih <b>Izin</b> &gt; <b>Notifikasi</b> &gt; ubah ke <b>Izinkan</b>.<br />
                        3. Setelah diubah, notifikasi akan langsung masuk ke bilah status HP.
                      </p>
                    </div>
                  )}

                  {/* Pilihan Tombol Uji Coba Notifikasi */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleSendTestNotification}
                      className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 hover:from-emerald-500/30 hover:to-cyan-500/30 border border-emerald-500/50 text-emerald-300 text-[11px] font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 shadow-sm"
                    >
                      <Send className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span>⚡ Tes Langsung (App Aktif)</span>
                    </button>

                    <button
                      type="button"
                      disabled={countdownSecs !== null || isSchedulingPush}
                      onClick={handleBackgroundTest}
                      className={`w-full py-2.5 px-3 rounded-xl border text-[11px] font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 shadow-sm ${
                        countdownSecs !== null
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300 animate-pulse'
                          : isSchedulingPush
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : 'bg-gradient-to-r from-cyan-500/20 to-blue-500/20 hover:from-cyan-500/30 hover:to-blue-500/30 border-cyan-500/50 text-cyan-300'
                      }`}
                    >
                      {isSchedulingPush ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400 shrink-0" />
                          <span>Menghubungkan FCM...</span>
                        </>
                      ) : countdownSecs !== null ? (
                        <>
                          <Timer className="w-3.5 h-3.5 text-amber-400 shrink-0 animate-spin" />
                          <span>⏱️ TUTUP APP SEKARANG ({countdownSecs}s)...</span>
                        </>
                      ) : (
                        <>
                          <Smartphone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>📲 Tes Saat App DITUTUP (8s)</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="p-2 rounded-xl bg-[#09101a] border border-cyan-500/20 text-[10px] text-slate-300 leading-relaxed space-y-1">
                    <div className="flex items-center gap-1.5 text-cyan-300 font-bold">
                      <Sparkles className="w-3 h-3 text-cyan-400 shrink-0" />
                      <span>Sesuai Permintaan Anda (Persis Notifikasi Bitget Wallet):</span>
                    </div>
                    <p className="text-slate-400 text-[9.5px]">
                      Ketuk tombol <b>"📲 Tes Saat App DITUTUP (8s)"</b>, lalu <b>segera tekan tombol Home / keluarkan aplikasi atau kunci layar HP</b>. Notifikasi <i>"BTC breaks out"</i> akan ditembakkan langsung dari server Google FCM ke bilah notifikasi HP Anda meskipun aplikasi sudah ditutup.
                    </p>
                  </div>
                </div>
              )}

              {/* Category Pills & Action Bar */}
              <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1 text-xs">
                <div className="flex items-center gap-1.5 shrink-0">
                  {(['all', 'tx', 'price', 'qris', 'reward', 'security'] as NotificationCategory[]).map(cat => (
                    <button
                      key={cat}
                      onClick={() => {
                        NativeBridge.hapticFeedback('light');
                        setSelectedCategory(cat);
                      }}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-semibold capitalize border transition-all ${
                        selectedCategory === cat
                          ? 'bg-[#09262c] border-[#00f0ff] text-[#00f0ff]'
                          : 'bg-[#0e1218] border-[#212835] text-slate-400 hover:text-white'
                      }`}
                    >
                      {cat === 'all' ? t('all') : cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Action Bar for Inbox */}
              {safeNotifications.length > 0 && (
                <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                  <button
                    onClick={handleMarkAllRead}
                    className="hover:text-[#00f0ff] flex items-center gap-1 transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t('markAllAsRead')}</span>
                  </button>

                  <button
                    onClick={handleClearAll}
                    className="hover:text-[#ff3b69] flex items-center gap-1 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t('clearAll')}</span>
                  </button>
                </div>
              )}

              {/* Notification List */}
              <div className="space-y-2.5">
                {filteredNotifications.length === 0 ? (
                  <div className="py-12 text-center space-y-2">
                    <div className="w-12 h-12 rounded-full bg-[#1c2430] text-slate-500 mx-auto flex items-center justify-center">
                      <Inbox className="w-6 h-6" />
                    </div>
                    <div className="text-xs font-semibold text-slate-300">{t('noNotifications')}</div>
                    <div className="text-[11px] text-slate-500">
                      Transactions, market swings, and QRIS payments will appear here.
                    </div>
                  </div>
                ) : (
                  filteredNotifications.map(item => (
                    <div
                      key={item.id}
                      onClick={() => NotificationService.markAsRead(item.id)}
                      className={`p-3.5 rounded-2xl border transition-all relative group cursor-pointer ${
                        item.read
                          ? 'bg-[#0e1218] border-[#212835] hover:border-slate-700'
                          : 'bg-[#121d24] border-[#00f0ff]/40 shadow-sm'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="p-2 rounded-xl bg-[#1c2430] border border-[#2b3749] shrink-0 mt-0.5">
                          {getCategoryIcon(item.type)}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                              {!item.read && (
                                <span className="w-2 h-2 rounded-full bg-[#00f0ff] shrink-0" />
                              )}
                              <span>{item.title}</span>
                            </div>
                            <span className="text-[10px] font-mono text-slate-400 shrink-0">
                              {formatTimestamp(item.timestamp)}
                            </span>
                          </div>

                          <p className="text-xs text-slate-300 leading-relaxed break-words">
                            {item.body}
                          </p>
                        </div>

                        <button
                          onClick={e => handleDeleteItem(e, item.id)}
                          className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-[#ff3b69] transition-all"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            /* Settings & Utility Toggles Tab */
            <div className="space-y-3.5 text-xs">
              {/* Push Permission Card */}
              <div className="p-3.5 bg-[#0e1218] border border-[#212835] rounded-2xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#00f0ff]" />
                    <span className="font-bold text-white">{t('grantPermission')}</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      permissionState === 'granted'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                        : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                    }`}
                  >
                    {permissionState === 'granted' ? 'Allowed' : 'Not Allowed'}
                  </span>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {t('pushNotificationsDesc')}
                </p>

                {permissionState !== 'granted' && (
                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      disabled={isRequestingPerm}
                      onClick={handleRequestPermission}
                      className="w-full py-2 bg-[#00f0ff]/10 hover:bg-[#00f0ff]/20 border border-[#00f0ff]/30 text-[#00f0ff] font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 text-xs cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isRequestingPerm ? 'Meminta Izin Browser...' : t('grantPermission')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleForceConfirmPermission}
                      className="w-full py-2 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 text-xs cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Saya Sudah Izinkan di Setelan HP Android</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Notification Toggles List */}
              <div className="divide-y divide-[#212835] bg-[#0e1218] border border-[#212835] rounded-2xl px-3.5 py-1">
                {/* 1. Transaction Alerts */}
                <div className="flex items-center justify-between py-3">
                  <div>
                    <div className="font-bold text-white">{t('transactionAlerts')}</div>
                    <div className="text-[10px] text-slate-400">{t('transactionAlertsDesc')}</div>
                  </div>
                  <button
                    onClick={() =>
                      handleUpdateNotifSettings({
                        transactionAlerts: !notifSettings.transactionAlerts
                      })
                    }
                    className={`w-11 h-6 rounded-full transition-colors flex items-center p-1 ${
                      notifSettings.transactionAlerts ? 'bg-[#00f0ff]' : 'bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-black transition-transform ${
                        notifSettings.transactionAlerts ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* 2. QRIS & Fiat Alerts */}
                <div className="flex items-center justify-between py-3">
                  <div>
                    <div className="font-bold text-white">{t('qrisAlerts')}</div>
                    <div className="text-[10px] text-slate-400">{t('qrisAlertsDesc')}</div>
                  </div>
                  <button
                    onClick={() =>
                      handleUpdateNotifSettings({
                        qrisAlerts: !notifSettings.qrisAlerts
                      })
                    }
                    className={`w-11 h-6 rounded-full transition-colors flex items-center p-1 ${
                      notifSettings.qrisAlerts ? 'bg-[#00f0ff]' : 'bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-black transition-transform ${
                        notifSettings.qrisAlerts ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* 3. Price Movement Alerts */}
                <div className="flex items-center justify-between py-3">
                  <div>
                    <div className="font-bold text-white">{t('priceAlerts')}</div>
                    <div className="text-[10px] text-slate-400">{t('priceAlertsDesc')}</div>
                  </div>
                  <button
                    onClick={() =>
                      handleUpdateNotifSettings({
                        priceAlerts: !notifSettings.priceAlerts
                      })
                    }
                    className={`w-11 h-6 rounded-full transition-colors flex items-center p-1 ${
                      notifSettings.priceAlerts ? 'bg-[#00f0ff]' : 'bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-black transition-transform ${
                        notifSettings.priceAlerts ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* 4. Security & Key Alerts */}
                <div className="flex items-center justify-between py-3">
                  <div>
                    <div className="font-bold text-white">{t('securityAlerts')}</div>
                    <div className="text-[10px] text-slate-400">{t('securityAlertsDesc')}</div>
                  </div>
                  <button
                    onClick={() =>
                      handleUpdateNotifSettings({
                        securityAlerts: !notifSettings.securityAlerts
                      })
                    }
                    className={`w-11 h-6 rounded-full transition-colors flex items-center p-1 ${
                      notifSettings.securityAlerts ? 'bg-[#00f0ff]' : 'bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-black transition-transform ${
                        notifSettings.securityAlerts ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* 5. Referral & Yield Rewards */}
                <div className="flex items-center justify-between py-3">
                  <div>
                    <div className="font-bold text-white">{t('rewardAlerts')}</div>
                    <div className="text-[10px] text-slate-400">{t('rewardAlertsDesc')}</div>
                  </div>
                  <button
                    onClick={() =>
                      handleUpdateNotifSettings({
                        rewardAlerts: !notifSettings.rewardAlerts
                      })
                    }
                    className={`w-11 h-6 rounded-full transition-colors flex items-center p-1 ${
                      notifSettings.rewardAlerts ? 'bg-[#00f0ff]' : 'bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-black transition-transform ${
                        notifSettings.rewardAlerts ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* 6. Sound Chimes (Web Audio API) */}
                <div className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-slate-400" />
                    <div>
                      <div className="font-bold text-white">{t('soundChimes')}</div>
                      <div className="text-[10px] text-slate-400">{t('soundChimesDesc')}</div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      const next = !notifSettings.soundEnabled;
                      handleUpdateNotifSettings({ soundEnabled: next });
                      if (next) NativeBridge.playNotificationSound('receive');
                    }}
                    className={`w-11 h-6 rounded-full transition-colors flex items-center p-1 ${
                      notifSettings.soundEnabled ? 'bg-[#00f0ff]' : 'bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-black transition-transform ${
                        notifSettings.soundEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* 7. Vibration & Haptics */}
                <div className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-2">
                    <Vibrate className="w-4 h-4 text-slate-400" />
                    <div>
                      <div className="font-bold text-white">{t('vibrationHaptics')}</div>
                      <div className="text-[10px] text-slate-400">{t('vibrationHapticsDesc')}</div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      const next = !notifSettings.vibrationEnabled;
                      handleUpdateNotifSettings({ vibrationEnabled: next });
                      if (next) NativeBridge.hapticFeedback('success');
                    }}
                    className={`w-11 h-6 rounded-full transition-colors flex items-center p-1 ${
                      notifSettings.vibrationEnabled ? 'bg-[#00f0ff]' : 'bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-black transition-transform ${
                        notifSettings.vibrationEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Interactive Test Notification Trigger */}
              <button
                onClick={handleSendTestNotification}
                className="w-full py-3 bg-[#1c2430] hover:bg-[#252e3e] border border-[#2b3749] text-[#00f0ff] font-bold rounded-2xl transition-all flex items-center justify-center gap-2 shadow-sm active:scale-95"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{t('testNotification')}</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer Button */}
        <div className="pt-3 border-t border-[#212835] mt-2">
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onClose();
            }}
            className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full transition-all text-center"
          >
            {t('done')}
          </button>
        </div>
      </div>
    </div>
  );
};
