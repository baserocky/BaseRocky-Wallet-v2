import React, { useState, useEffect } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { NotificationService } from '../services/notificationService';
import { WebPushService } from '../services/webPushService';
import { getPublicShareCurrentUrl } from '../services/shareUrl';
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
import { PriceAlertModal } from './PriceAlertModal';
import { getActiveAlertsCount, PRICE_ALERTS_UPDATED_EVENT } from '../services/priceAlertService';

interface NotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NotificationModal: React.FC<NotificationModalProps> = ({ isOpen, onClose }) => {
  const { settings, updateSettings, showToast, t, language } = useWallet();
  const isId = (language || settings?.language || 'id') === 'id';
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
  const [isPriceAlertModalOpen, setIsPriceAlertModalOpen] = useState(false);
  const [activePriceAlertsCount, setActivePriceAlertsCount] = useState<number>(() => getActiveAlertsCount());

  useEffect(() => {
    const sync = () => setActivePriceAlertsCount(getActiveAlertsCount());
    sync();
    window.addEventListener(PRICE_ALERTS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(PRICE_ALERTS_UPDATED_EVENT, sync);
  }, []);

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
    setNotifications(NotificationService.getStoredNotifications(language));
    setPermissionState(NativeBridge.getNotificationPermission());
    setRealBrowserPerm(NativeBridge.getRealBrowserPermission());

    const unsubscribe = NotificationService.subscribe(items => {
      setNotifications(items);
    });
    return () => unsubscribe();
  }, [language]);

  // Re-check permission state when modal opens or when user returns to app from Android Settings
  useEffect(() => {
    if (!isOpen) return;
    const syncPerm = async () => {
      const p = await NativeBridge.syncNativeNotificationPermission();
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
    const directUrl = getPublicShareCurrentUrl();
    window.open(directUrl, '_blank');
  };

  const handleCopyLink = () => {
    NativeBridge.hapticFeedback('light');
    const directUrl = getPublicShareCurrentUrl();
    navigator.clipboard.writeText(directUrl);
    setCopiedLink(true);
    showToast({
      type: 'success',
      title: isId ? 'Tautan Disalin! 📋' : 'Link Copied! 📋',
      message: isId ? 'Buka Google Chrome di HP Anda lalu tempel tautan ini di bilah alamat.' : 'Open Google Chrome on your phone and paste this link in the address bar.'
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
      if (!NativeBridge.isNativeApp() && WebPushService.isInsideIframe()) {
        showToast({
          type: 'warning',
          title: isId ? 'Buka di Browser Chrome Langsung' : 'Open Directly in Chrome',
          message: isId
            ? 'Pratinjau iFrame AI Studio memblokir izin notifikasi HP. Salin tautan & buka langsung di Chrome atau gunakan APK.'
            : 'The AI Studio preview iFrame blocks phone notification permissions. Copy the link & open directly in Chrome or use the APK.'
        });
        return;
      }

      const perm = await NativeBridge.requestNotificationPermission();
      setPermissionState(perm);
      setRealBrowserPerm(NativeBridge.getRealBrowserPermission());
      if (perm === 'granted') {
        handleUpdateNotifSettings({ pushNotifications: true, enabled: true });
        const sent = NativeBridge.sendSystemNotification(
          isId ? '🎉 BaseRocky Notifikasi Aktif!' : '🎉 BaseRocky Notifications Active!',
          isId ? 'Notifikasi handphone Anda telah berhasil terhubung dan siap menerima pesan transaksi.' : 'Your phone notifications are connected and ready to receive transaction alerts.'
        );
        if (sent) {
          NativeBridge.playNotificationSound('success');
          showToast({
            type: 'success',
            title: isId ? 'Notifikasi HP Berhasil Aktif! 🎉' : 'Phone Notifications Enabled! 🎉',
            message: isId ? 'Pemberitahuan P2P, deposit QRIS, dan sinyal pasar kini aktif di layar HP Anda.' : 'P2P alerts, QRIS deposits, and market signals are now active on your phone.'
          });
        }
      } else {
        showToast({
          type: 'warning',
          title: isId ? 'Izin Notifikasi Belum Aktif' : 'Notification Permission Required',
          message: isId
            ? 'Izin notifikasi masih diblokir atau belum diberikan. Buka ikon gembok di bilah alamat Chrome / Setelan Aplikasi Android lalu pilih "Izinkan".'
            : 'Notification permission is still blocked or unset. Open Chrome Site Settings / Android App Settings and choose "Allow".'
        });
      }
    } catch {
      showToast({
        type: 'warning',
        title: isId ? 'Izin Notifikasi' : 'Notification Permission',
        message: isId ? 'Tidak dapat menampilkan pop-up izin browser. Buka aplikasi langsung di Chrome atau APK.' : 'Could not trigger browser permission prompt. Open the app directly in Chrome or APK.'
      });
    } finally {
      setIsRequestingPerm(false);
    }
  };

  const handleForceConfirmPermission = async () => {
    NativeBridge.hapticFeedback('medium');
    if (!NativeBridge.isNativeApp() && WebPushService.isInsideIframe()) {
      showToast({
        type: 'warning',
        title: isId ? 'Terblokir Pratinjau iFrame' : 'Blocked by iFrame Preview',
        message: isId
          ? 'Notifikasi tidak bisa dikirim dari dalam pratinjau aistudio.google.com. Buka langsung di tab Chrome baru atau APK Android.'
          : 'Notifications cannot be sent from inside the aistudio.google.com preview. Open directly in Chrome or the Android APK.'
      });
      return;
    }

    const realPerm = await NativeBridge.syncNativeNotificationPermission();
    setPermissionState(realPerm);
    setRealBrowserPerm(NativeBridge.getRealBrowserPermission());

    if (realPerm !== 'granted') {
      showToast({
        type: 'warning',
        title: isId ? 'Izin Asli HP Belum Terdeteksi' : 'Real Phone Permission Not Granted',
        message: isId
          ? 'Sistem HP/browser masih melaporkan izin notifikasi belum aktif. Pastikan sakelar Notifikasi untuk situs/aplikasi ini sudah "Izinkan".'
          : 'The phone OS/browser still reports notifications are not allowed. Please turn on the Notification toggle in Settings.'
      });
      return;
    }

    handleUpdateNotifSettings({ pushNotifications: true, enabled: true });
    NativeBridge.playNotificationSound('success');
    const sent = NativeBridge.sendSystemNotification(
      isId ? '🎉 BaseRocky Wallet Aktif!' : '🎉 BaseRocky Wallet Active!',
      isId ? 'Pemberitahuan P2P, QRIS, & sinyal bot kini langsung muncul di status bar & layar kunci HP.' : 'P2P alerts, QRIS, and bot signals now appear directly in your status bar & lock screen.'
    );
    showToast({
      type: sent ? 'success' : 'warning',
      title: sent
        ? (isId ? 'Notifikasi Android Aktif! 🚀' : 'Android Notifications Active! 🚀')
        : (isId ? 'Gagal Mengirim Notifikasi' : 'Failed to Dispatch Notification'),
      message: sent
        ? (isId ? 'Izin OS terverifikasi. Notifikasi tes dikirim ke status bar & layar kunci HP Anda.' : 'OS permission verified. Test alert sent to your status bar & lock screen.')
        : (isId ? 'Periksa ulang izin notifikasi di Setelan HP Anda.' : 'Please re-check notification permissions in phone Settings.')
    });
  };

  const handleSendTestNotification = async () => {
    NativeBridge.hapticFeedback('medium');

    const notifTitle = isId ? 'BTC Melonjak Naik' : 'BTC breaks out';
    const notifBody = isId
      ? 'BTC menembus di atas $81.000, sekarang di harga $81.014.'
      : 'BTC breaks above $81,000, now at $81,014.';

    // Simpan ke riwayat lokal
    NotificationService.saveNotifications([
      {
        id: 'notif-' + Date.now(),
        type: 'price_alert',
        category: 'price',
        title: notifTitle,
        body: notifBody,
        timestamp: Date.now(),
        read: false
      },
      ...NotificationService.getStoredNotifications().slice(0, 99)
    ]);

    // Cek apakah dibuka di dalam iframe pratinjau
    if (!NativeBridge.isNativeApp() && WebPushService.isInsideIframe()) {
      showToast({
        type: 'warning',
        title: isId ? 'Disimpan di Riwayat • Diblokir iFrame' : 'Saved to History • Blocked by iFrame',
        message: isId
          ? 'Notifikasi tidak bisa muncul di status bar selama masih dibuka lewat preview aistudio.google.com. Buka di Chrome langsung atau APK Android.'
          : 'Notifications cannot appear in the phone status bar inside the aistudio.google.com preview. Open directly in Chrome or the Android APK.'
      });
      return;
    }

    // Minta izin asli jika masih default
    const perm = await NativeBridge.requestNotificationPermission();
    setPermissionState(perm);
    setRealBrowserPerm(NativeBridge.getRealBrowserPermission());

    if (perm !== 'granted') {
      showToast({
        type: 'warning',
        title: isId ? 'Izin Notifikasi HP Belum Aktif' : 'Phone Permission Not Enabled',
        message: isId
          ? 'Riwayat tersimpan di aplikasi, tetapi izin notifikasi HP belum diaktifkan. Tekan "Izinkan" di Setelan Chrome / Aplikasi Android.'
          : 'Saved to in-app history, but phone notification permission is not allowed yet. Enable it in Chrome / Android App Settings.'
      });
      return;
    }

    // Kirim notifikasi OS asli dan cek hasil sebenarnya
    const sent = NativeBridge.sendSystemNotification(notifTitle, notifBody);
    if (sent) {
      NativeBridge.playNotificationSound('success');
      showToast({
        type: 'success',
        title: isId ? 'Notifikasi Terkirim! 🚀' : 'Notification Sent! 🚀',
        message: isId ? 'Periksa status bar dan bilah notifikasi HP Anda.' : 'Check your phone status bar and notification tray.'
      });
    } else {
      showToast({
        type: 'warning',
        title: isId ? 'Gagal Mengirim ke Status Bar HP' : 'Could Not Send to Status Bar',
        message: isId
          ? 'Notifikasi tersimpan di riwayat aplikasi, namun sistem HP menolak pengiriman. Pastikan tidak diblokir di Pengaturan.'
          : 'Saved in app history, but your device blocked delivery. Please check your notification settings.'
      });
    }
  };

  const handleBackgroundTest = async () => {
    if (countdownSecs !== null || isSchedulingPush) return;
    setIsSchedulingPush(true);
    NativeBridge.hapticFeedback('medium');

    const notifTitle = isId ? 'BTC Melonjak Naik' : 'BTC breaks out';
    const notifBody = isId
      ? 'BTC menembus di atas $81.000, sekarang di harga $81.014.'
      : 'BTC breaks above $81,000, now at $81,014.';

    // 1. Cek jika di dalam iFrame (hanya bila bukan native APK)
    if (!NativeBridge.isNativeApp() && WebPushService.isInsideIframe()) {
      setIsSchedulingPush(false);
      showToast({
        type: 'warning',
        title: isId ? '⚠️ Buka di Browser HP Langsung' : '⚠️ Open in Phone Browser Directly',
        message: isId ? 'Buka di tab baru Chrome atau jalankan di APK untuk notifikasi latar belakang.' : 'Open in a new Chrome tab or run in APK for background notifications.'
      });
      return;
    }

    // 2. Minta izin jika masih default
    await NativeBridge.requestNotificationPermission();

    // 3. Jadwalkan background push / local alarm (8 detik)
    try {
      const pushResult = await WebPushService.scheduleServerBackgroundPush(
        8,
        notifTitle,
        notifBody
      );

      setIsSchedulingPush(false);

      if (!pushResult.success) {
        showToast({
          type: 'error',
          title: isId ? 'Push Belum Siap' : 'Push Not Ready',
          message: pushResult.message || (isId ? 'Gagal menjadwalkan notifikasi latar belakang' : 'Failed to schedule background notification')
        });
        return;
      }

      setPushSubscribed(true);
      showToast({
        type: 'success',
        title: isId ? '⏱️ Berhasil! SEGERA Tutup Aplikasi! (8s)' : '⏱️ Success! CLOSE APP NOW! (8s)',
        message: isId ? 'Tekan tombol HOME atau matikan layar HP sekarang. Notifikasi akan muncul di status bar HP Anda.' : 'Press HOME or lock your screen now. The notification will appear in your status bar.'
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
        }
      }, 1000);
    } catch (err: any) {
      setIsSchedulingPush(false);
      showToast({
        type: 'error',
        title: isId ? 'Gagal' : 'Failed',
        message: err?.message || (isId ? 'Gagal menjadwalkan notifikasi' : 'Failed to schedule notification')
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
                    {unreadCount} {isId ? 'baru' : 'new'}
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
                      <div className="font-bold text-white text-xs">
                        {isId ? 'Penting: Buka di Browser HP (Bukan iFrame)' : 'Important: Open in Phone Browser (Not iFrame)'}
                      </div>
                      <div className="text-[10.5px] text-amber-100/80 leading-relaxed mt-0.5">
                        {isId
                          ? 'Browser Chrome melarang Web Push jika situs dibuka di dalam jendela pratinjau editor. Untuk menguji notifikasi saat aplikasi ditutup (seperti Bitget Wallet), Anda wajib membuka tautan aplikasi langsung di tab baru browser Chrome HP.'
                          : 'Chrome browser blocks Web Push inside editor preview iframes. To test notifications when the app is closed (Bitget Wallet style), you must open the app link directly in a new Chrome tab on your phone.'}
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
                      <span>{isId ? 'Buka di Tab Baru Chrome' : 'Open in New Chrome Tab'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="py-2 px-3 rounded-xl bg-[#141b26] hover:bg-[#1a2332] border border-amber-500/40 text-amber-200 font-bold text-[11px] transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedLink ? (isId ? 'Tersalin!' : 'Copied!') : (isId ? 'Salin URL' : 'Copy URL')}</span>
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
                      <span className="text-xs font-bold text-white">
                        {isId ? 'Notifikasi Handphone Belum Aktif' : 'Phone Notifications Not Yet Enabled'}
                      </span>
                    </div>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/20 text-amber-300">
                      {permissionState === 'denied' ? (isId ? 'Diblokir Browser' : 'Blocked by Browser') : (isId ? 'Perlu Izin' : 'Permission Required')}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {isId
                      ? (permissionState === 'denied'
                          ? 'Izin notifikasi diblokir pada browser HP Anda. Buka Pengaturan Situs browser (ikon gembok/setelan) lalu ubah izin Notifikasi ke "Izinkan", atau tekan konfirmasi di bawah jika sudah diaktifkan di Android.'
                          : 'Izinkan notifikasi agar status pembayaran P2P, deposit QRIS, dan sinyal bot langsung muncul di layar kunci & status bar HP Anda.')
                      : (permissionState === 'denied'
                          ? 'Notification permission is blocked in your phone browser. Open Site Settings (lock icon in URL bar) and change Notification permission to "Allow", or confirm below if already enabled in Android settings.'
                          : 'Allow notifications so P2P payment status, QRIS deposits, and trading bot signals appear directly on your lock screen & phone status bar.')}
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
                            <span>{isId ? 'Meminta Izin Browser...' : 'Requesting Browser Permission...'}</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>{isId ? 'Izinkan Notifikasi di Handphone Sekarang' : 'Allow Notifications on Phone Now'}</span>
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
                      <span>{isId ? 'Saya Sudah Izinkan di Setelan HP (Aktifkan & Tes)' : 'I Already Allowed in Phone Settings (Activate & Test)'}</span>
                    </button>
                    <p className="text-[10px] text-slate-400 text-center">
                      ✓ {isId ? 'Jika sudah mengaktifkan sakelar di Setelan HP Android Anda, klik tombol hijau di atas.' : 'If you have enabled the toggle in your Android phone Settings, tap the button above.'}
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
                          <span>{isId ? 'Notifikasi HP Aktif & Terhubung' : 'Phone Notifications Active & Connected'}</span>
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">
                          {isId
                            ? 'Pemberitahuan muncul di status bar, bilah notifikasi & layar kunci HP.'
                            : 'Alerts appear in your status bar, notification tray & lock screen.'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-[10px] bg-[#141b26] border border-slate-700/60 px-2.5 py-1 rounded-lg text-slate-300 shrink-0">
                      <span className={`w-2 h-2 rounded-full ${pushSubscribed ? 'bg-emerald-400' : 'bg-cyan-400 animate-pulse'}`} />
                      <span className="font-semibold text-[10px]">
                        {pushSubscribed ? (isId ? 'FCM Siap' : 'FCM Ready') : (isId ? 'Web Push Siap' : 'Web Push Ready')}
                      </span>
                    </div>
                  </div>

                  {/* Deteksi izin riil browser Chrome */}
                  {realBrowserPerm === 'default' && (
                    <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-[11px] space-y-2">
                      <div className="flex items-center gap-1.5 font-bold">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>{isId ? 'Satu Langkah Lagi untuk Status Bar Chrome:' : 'One More Step for Chrome Status Bar:'}</span>
                      </div>
                      <p className="text-[10px] text-amber-100/80 leading-relaxed">
                        {isId
                          ? 'Pengaturan Android Anda sudah aktif. Ketuk tombol di bawah untuk mengizinkan pop-up izin browser Chrome agar ikon notifikasi muncul di bilah atas HP:'
                          : 'Your Android settings are enabled. Tap the button below to allow the Chrome browser pop-up so notification icons appear in your phone top bar:'}
                      </p>
                      <button
                        type="button"
                        disabled={isRequestingPerm}
                        onClick={handleRequestPermission}
                        className="w-full py-2 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-black font-extrabold text-[11px] rounded-lg shadow transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                      >
                        <BellRing className="w-3.5 h-3.5" />
                        <span>{isId ? 'Izinkan Pop-up Chrome Sekarang' : 'Allow Chrome Pop-up Now'}</span>
                      </button>
                    </div>
                  )}

                  {realBrowserPerm === 'denied' && (
                    <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-[10px] space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-rose-300">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span>{isId ? 'Izin Notifikasi Diblokir di Chrome:' : 'Notification Permission Blocked in Chrome:'}</span>
                      </div>
                      {isId ? (
                        <p className="text-slate-300 leading-relaxed">
                          1. Ketuk ikon gembok/setelan di bilah alamat atas browser (URL bar).<br />
                          2. Pilih <b>Izin</b> &gt; <b>Notifikasi</b> &gt; ubah ke <b>Izinkan</b>.<br />
                          3. Setelah diubah, notifikasi akan langsung masuk ke bilah status HP.
                        </p>
                      ) : (
                        <p className="text-slate-300 leading-relaxed">
                          1. Tap the lock/settings icon in the browser address bar (URL bar).<br />
                          2. Select <b>Permissions</b> &gt; <b>Notifications</b> &gt; set to <b>Allow</b>.<br />
                          3. Once changed, notifications will arrive directly in your phone status bar.
                        </p>
                      )}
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
                      <span>{isId ? '⚡ Tes Langsung (App Aktif)' : '⚡ Live Test (App Active)'}</span>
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
                          <span>{isId ? 'Menghubungkan FCM...' : 'Connecting FCM...'}</span>
                        </>
                      ) : countdownSecs !== null ? (
                        <>
                          <Timer className="w-3.5 h-3.5 text-amber-400 shrink-0 animate-spin" />
                          <span>{isId ? `⏱️ TUTUP APP SEKARANG (${countdownSecs}s)...` : `⏱️ CLOSE APP NOW (${countdownSecs}s)...`}</span>
                        </>
                      ) : (
                        <>
                          <Smartphone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>{isId ? '📲 Tes Saat App DITUTUP (8s)' : '📲 Test When App CLOSED (8s)'}</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="p-2 rounded-xl bg-[#09101a] border border-cyan-500/20 text-[10px] text-slate-300 leading-relaxed space-y-1">
                    <div className="flex items-center gap-1.5 text-cyan-300 font-bold">
                      <Sparkles className="w-3 h-3 text-cyan-400 shrink-0" />
                      <span>{isId ? 'Sesuai Permintaan Anda (Persis Notifikasi Bitget Wallet):' : 'As Requested (Bitget Wallet Style Notification):'}</span>
                    </div>
                    <p className="text-slate-400 text-[9.5px]">
                      {isId ? (
                        <>Ketuk tombol <b>"📲 Tes Saat App DITUTUP (8s)"</b>, lalu <b>segera tekan tombol Home / keluarkan aplikasi atau kunci layar HP</b>. Notifikasi <i>"BTC Melonjak Naik"</i> akan ditembakkan langsung dari server Google FCM ke bilah notifikasi HP Anda meskipun aplikasi sudah ditutup.</>
                      ) : (
                        <>Tap <b>"📲 Test When App CLOSED (8s)"</b>, then <b>immediately press Home or close the app / lock screen</b>. The notification <i>"BTC breaks out"</i> will be sent directly from Google FCM to your notification tray even when the app is closed.</>
                      )}
                    </p>
                  </div>
                </div>
              )}

              {/* Category Pills & Action Bar */}
              <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1 text-xs">
                <div className="flex items-center gap-1.5 shrink-0">
                  {(['all', 'tx', 'price', 'qris', 'reward', 'security'] as NotificationCategory[]).map(cat => {
                    const getCategoryLabel = (c: NotificationCategory) => {
                      if (c === 'all') return t('all');
                      if (isId) {
                        if (c === 'tx') return 'Transaksi';
                        if (c === 'price') return 'Harga';
                        if (c === 'qris') return 'QRIS';
                        if (c === 'reward') return 'Hadiah';
                        if (c === 'security') return 'Keamanan';
                      } else {
                        if (c === 'tx') return 'Transfers';
                        if (c === 'price') return 'Prices';
                        if (c === 'qris') return 'QRIS';
                        if (c === 'reward') return 'Rewards';
                        if (c === 'security') return 'Security';
                      }
                      return c;
                    };

                    return (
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
                        {getCategoryLabel(cat)}
                      </button>
                    );
                  })}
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
                      {isId
                        ? 'Pemberitahuan transaksi, pergerakan pasar, dan pembayaran QRIS akan muncul di sini.'
                        : 'Transactions, market swings, and QRIS payments will appear here.'}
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
                          title={isId ? 'Hapus' : 'Delete'}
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
                    {permissionState === 'granted' ? (isId ? 'Diizinkan' : 'Allowed') : (isId ? 'Belum Diizinkan' : 'Not Allowed')}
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
                      <span>{isRequestingPerm ? (isId ? 'Meminta Izin Browser...' : 'Requesting Browser Permission...') : t('grantPermission')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleForceConfirmPermission}
                      className="w-full py-2 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 text-xs cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isId ? 'Saya Sudah Izinkan di Setelan HP Android' : 'I Already Allowed in Android Settings'}</span>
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
                <div className="flex items-center justify-between py-3 gap-2">
                  <div>
                    <div className="font-bold text-white">{t('priceAlerts')}</div>
                    <div className="text-[10px] text-slate-400">{t('priceAlertsDesc')}</div>
                    <button
                      type="button"
                      onClick={() => {
                        NativeBridge.hapticFeedback('light');
                        setIsPriceAlertModalOpen(true);
                      }}
                      className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#162131] hover:bg-[#1f2e44] border border-[#00f0ff]/30 rounded-lg text-[10px] font-bold text-[#00f0ff] transition-colors"
                    >
                      <BellRing className="w-3 h-3" />
                      <span>
                        {isId
                          ? `Atur Target Futures & Saham (${activePriceAlertsCount})`
                          : `Manage Futures & Stock Alerts (${activePriceAlertsCount})`}
                      </span>
                    </button>
                  </div>
                  <button
                    onClick={() =>
                      handleUpdateNotifSettings({
                        priceAlerts: !notifSettings.priceAlerts
                      })
                    }
                    className={`w-11 h-6 rounded-full transition-colors flex items-center p-1 shrink-0 ${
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

      <PriceAlertModal
        isOpen={isPriceAlertModalOpen}
        onClose={() => setIsPriceAlertModalOpen(false)}
        initialMarketType="futures"
      />
    </div>
  );
};
