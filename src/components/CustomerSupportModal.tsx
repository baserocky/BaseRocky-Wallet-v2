import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Headphones,
  Send,
  MessageSquare,
  Clock,
  ExternalLink,
  Copy,
  Check,
  ChevronRight,
  ShieldAlert,
  RefreshCw,
  ArrowLeft,
  CheckCircle2,
  Rocket,
  ArrowLeftRight,
  CreditCard,
  Bot,
  ShieldCheck,
  HelpCircle
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import {
  customerSupportService,
  CS_UPDATED_EVENT
} from '../services/customerSupportService';
import { CustomerSupportConfig, SupportTicket, Language } from '../types';
import { getStoredAppLanguage, setStoredAppLanguage, LANGUAGE_CHANGED_EVENT } from '../services/i18n';

export const TelegramIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.75-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .37z" />
  </svg>
);

interface CustomerSupportModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCategory?: SupportTicket['category'];
  initialSubject?: string;
}

export const CustomerSupportModal: React.FC<CustomerSupportModalProps> = ({
  isOpen,
  onClose,
  initialCategory,
  initialSubject
}) => {
  const { activeAccount, showToast, settings, updateSettings } = useWallet();

  const [lang, setLang] = useState<Language>(() => {
    return (settings?.language as Language) || getStoredAppLanguage() || 'id';
  });
  const isId = lang === 'id';

  const [activeTab, setActiveTab] = useState<'new_ticket' | 'telegram' | 'my_tickets'>('new_ticket');
  const [config, setConfig] = useState<CustomerSupportConfig>(() => customerSupportService.getConfig());
  const [tickets, setTickets] = useState<SupportTicket[]>(() =>
    customerSupportService.getUserTickets(activeAccount?.address)
  );
  const [isStreamLive, setIsStreamLive] = useState<boolean>(true);
  const [isRefreshingSync, setIsRefreshingSync] = useState<boolean>(false);

  // Form states
  const [category, setCategory] = useState<SupportTicket['category']>(initialCategory || 'general');
  const [subject, setSubject] = useState<string>(initialSubject || '');
  const [userContact, setUserContact] = useState<string>('');
  const [message, setMessage] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [copiedTelegram, setCopiedTelegram] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // Active ticket chat state
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState<string>('');
  const [isReplying, setIsReplying] = useState<boolean>(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (settings?.language && settings.language !== lang) {
      setLang(settings.language as Language);
    }
  }, [settings?.language]);

  useEffect(() => {
    const handleLangChange = (e: any) => {
      const l = e?.detail || getStoredAppLanguage();
      if (l === 'id' || l === 'en') setLang(l);
    };
    window.addEventListener(LANGUAGE_CHANGED_EVENT, handleLangChange);
    return () => window.removeEventListener(LANGUAGE_CHANGED_EVENT, handleLangChange);
  }, []);

  const toggleLanguage = (newLang: Language) => {
    NativeBridge.hapticFeedback('light');
    setLang(newLang);
    setStoredAppLanguage(newLang);
    if (updateSettings) {
      updateSettings({ language: newLang });
    }
  };

  // Real-time 24/7 SSE + Firestore listener while modal is mounted/open
  useEffect(() => {
    if (!isOpen) return;

    const refreshLocal = () => {
      setConfig(customerSupportService.getConfig());
      setTickets(customerSupportService.getUserTickets(activeAccount?.address));
    };

    refreshLocal();
    const stopStream = customerSupportService.subscribeLiveSupportStream((connected) => {
      setIsStreamLive(connected);
    });

    window.addEventListener(CS_UPDATED_EVENT, refreshLocal);
    window.addEventListener('storage', refreshLocal);
    return () => {
      stopStream();
      window.removeEventListener(CS_UPDATED_EVENT, refreshLocal);
      window.removeEventListener('storage', refreshLocal);
    };
  }, [isOpen, activeAccount?.address]);

  useEffect(() => {
    if (initialCategory) setCategory(initialCategory);
    if (initialSubject) setSubject(initialSubject);
  }, [initialCategory, initialSubject]);

  // Auto-scroll live chat to bottom whenever new message arrives
  const selectedTicket = tickets.find(t => t.id === selectedTicketId);
  useEffect(() => {
    if (activeTab === 'my_tickets' && selectedTicket) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      if (selectedTicket.unreadByUser) {
        customerSupportService.markAsReadByUser(selectedTicket.id);
      }
    }
  }, [activeTab, selectedTicket?.id, selectedTicket?.messages?.length]);

  if (!isOpen) return null;

  const cleanTgHandle = customerSupportService.cleanTelegramUsername(config.telegramUsername);
  const displayTgHandle = `@${cleanTgHandle}`;
  const baseTgUrl = config.telegramSupportUrl || `https://t.me/${cleanTgHandle}`;
  const prefilledTgUrl = customerSupportService.buildTelegramUrl({
    customUsername: config.telegramUsername,
    customMessage: config.supportDefaultMessage || 'Halo tim support 24/7, saya membutuhkan bantuan.',
    userAddress: activeAccount?.address,
    ticketId: selectedTicketId || undefined,
    category
  });
  const unreadRepliesCount = tickets.filter(t => t.unreadByUser).length;

  const handleManualRefresh = async () => {
    setIsRefreshingSync(true);
    NativeBridge.hapticFeedback('light');
    await customerSupportService.syncFromServer();
    setConfig(customerSupportService.getConfig());
    setTickets(customerSupportService.getUserTickets(activeAccount?.address));
    setTimeout(() => setIsRefreshingSync(false), 350);
  };

  const handleCopyTelegramHandle = () => {
    navigator.clipboard.writeText(displayTgHandle);
    setCopiedTelegram(true);
    NativeBridge.hapticFeedback('light');
    showToast({
      type: 'success',
      title: isId ? 'Handle Disalin' : 'Handle Copied',
      message: `${displayTgHandle}`
    });
    setTimeout(() => setCopiedTelegram(false), 2000);
  };

  const handleCopyTelegramLink = () => {
    navigator.clipboard.writeText(baseTgUrl);
    setCopiedLink(true);
    NativeBridge.hapticFeedback('light');
    showToast({
      type: 'success',
      title: isId ? 'Tautan Disalin' : 'Link Copied',
      message: baseTgUrl
    });
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !subject.trim()) {
      showToast({
        type: 'error',
        title: isId ? 'Formulir Belum Lengkap' : 'Incomplete Form',
        message: isId
          ? 'Mohon isi subjek dan pesan kendala Anda.'
          : 'Please enter both the subject and message.'
      });
      return;
    }

    try {
      setIsSubmitting(true);
      NativeBridge.hapticFeedback('medium');

      const userAddr = activeAccount?.address || '0xUser_Guest_' + Math.floor(1000 + Math.random() * 9000);
      const created = customerSupportService.createTicket({
        userAddress: userAddr,
        userName: activeAccount?.name || (isId ? 'Pengguna' : 'User'),
        userContact: userContact.trim() || undefined,
        category,
        subject: subject.trim(),
        initialMessage: message.trim(),
        language: lang
      });

      setTickets(customerSupportService.getUserTickets(activeAccount?.address));
      setSelectedTicketId(created.id);
      setActiveTab('my_tickets');
      setMessage('');
      setSubject('');

      NativeBridge.hapticFeedback('success');
      showToast({
        type: 'success',
        title: isId ? 'Live Chat Terhubung' : 'Live Chat Connected',
        message: isId
          ? `Tiket ${created.id} aktif & tersinkronisasi 24/7 ke Admin Panel.`
          : `Ticket ${created.id} is live & synced 24/7 to Admin Panel.`
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Mengirim' : 'Failed to Submit',
        message: err?.message || (isId ? 'Terjadi kesalahan saat mengirim pesan.' : 'An error occurred.')
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicketId || !replyText.trim()) return;

    try {
      setIsReplying(true);
      NativeBridge.hapticFeedback('light');

      customerSupportService.addReply(
        selectedTicketId,
        replyText.trim(),
        'user',
        activeAccount?.name || (isId ? 'Pengguna' : 'User')
      );

      setReplyText('');
      setTickets(customerSupportService.getUserTickets(activeAccount?.address));
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Mengirim Balasan' : 'Reply Failed',
        message: err?.message || (isId ? 'Pesan gagal terkirim.' : 'Message delivery failed.')
      });
    } finally {
      setIsReplying(false);
    }
  };

  const categories: {
    id: SupportTicket['category'];
    labelId: string;
    labelEn: string;
    descId: string;
    descEn: string;
    Icon: React.FC<{ className?: string }>;
  }[] = [
    {
      id: 'presale',
      labelId: 'Presale & Token',
      labelEn: 'Presale & Token',
      descId: 'Jadwal & alokasi',
      descEn: 'Schedule & claim',
      Icon: Rocket
    },
    {
      id: 'swap',
      labelId: 'Swap & Transaksi',
      labelEn: 'Swap & Tx',
      descId: 'Slippage & jaringan',
      descEn: 'Slippage & chain',
      Icon: ArrowLeftRight
    },
    {
      id: 'deposit_withdraw',
      labelId: 'Deposit & Tarik',
      labelEn: 'Deposit & Cashout',
      descId: 'QRIS & mutasi',
      descEn: 'QRIS & payout',
      Icon: CreditCard
    },
    {
      id: 'trading_bot',
      labelId: 'Bot & Futures',
      labelEn: 'Bot & Futures',
      descId: 'Posisi & leverage',
      descEn: 'Orders & leverage',
      Icon: Bot
    },
    {
      id: 'wallet_security',
      labelId: 'Keamanan Akun',
      labelEn: 'Wallet Safety',
      descId: 'Akses & proteksi',
      descEn: 'Access & safety',
      Icon: ShieldCheck
    },
    {
      id: 'general',
      labelId: 'Bantuan Umum',
      labelEn: 'General Help',
      descId: 'Pertanyaan lainnya',
      descEn: 'Other questions',
      Icon: HelpCircle
    }
  ];

  const announcementText = isId ? config.announcement : (config.announcementEn || config.announcement);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full sm:max-w-xl bg-[#0b1017] border-t sm:border border-[#1b2636] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[94vh] sm:max-h-[90vh] overflow-hidden text-slate-100">
        {/* Clean Single-Line Top Header */}
        <div className="px-4 py-3.5 border-b border-[#1b2636] bg-[#0d141f] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#229ED9]/15 border border-[#229ED9]/30 flex items-center justify-center text-[#229ED9] shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[15px] font-extrabold text-white tracking-tight truncate">
                {isId ? 'Pusat Bantuan 24/7' : '24/7 Live Support'}
              </h3>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5 whitespace-nowrap">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    config.isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                  }`}
                />
                <span className={config.isOnline ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
                  {config.isOnline
                    ? (isId ? 'Live Global 24 Jam' : 'Live Global 24/7')
                    : (isId ? 'Antrean Prioritas' : 'Priority Queue')}
                </span>
                <span className="text-slate-600">•</span>
                <span className="text-slate-400 truncate">
                  {isStreamLive
                    ? (isId ? 'Sinkron Admin Panel' : 'Synced with Admin')
                    : (isId ? 'Menyambung...' : 'Reconnecting...')}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleManualRefresh}
              className="w-9 h-9 rounded-xl text-slate-400 hover:text-white hover:bg-[#162030] flex items-center justify-center transition-colors"
              title={isId ? 'Sinkronisasi Ulang' : 'Sync Now'}
              aria-label="Sync Now"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshingSync ? 'animate-spin text-[#00f0ff]' : ''}`} />
            </button>

            <div className="flex items-center bg-[#131d2b] p-0.5 rounded-xl border border-[#202f45]">
              <button
                type="button"
                onClick={() => toggleLanguage('id')}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors ${
                  isId ? 'bg-[#229ED9] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => toggleLanguage('en')}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors ${
                  !isId ? 'bg-[#229ED9] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onClose();
              }}
              className="w-9 h-9 rounded-xl text-slate-400 hover:text-white hover:bg-[#162030] flex items-center justify-center transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Crisp Full-Text Announcement Strip (wraps naturally, never mid-word cut off) */}
        {announcementText && (
          <div className="bg-[#101c2b] border-b border-[#1b2636] px-4 py-2 text-[11px] leading-snug text-sky-200/90 flex items-start gap-2 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#229ED9] mt-1.5 shrink-0" />
            <p className="line-clamp-2">{announcementText}</p>
          </div>
        )}

        {/* Single-Line Segmented Tabs */}
        <div className="grid grid-cols-3 border-b border-[#1b2636] bg-[#0e1520] p-1.5 gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('new_ticket');
              setSelectedTicketId(null);
            }}
            className={`min-h-[40px] px-2.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'new_ticket'
                ? 'bg-[#00f0ff] text-black shadow-sm shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-white hover:bg-[#152030]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            <span>{isId ? 'Live Chat' : 'Live Chat'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('telegram');
            }}
            className={`min-h-[40px] px-2.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'telegram'
                ? 'bg-[#229ED9] text-white shadow-sm shadow-[#229ED9]/30'
                : 'text-slate-400 hover:text-white hover:bg-[#152030]'
            }`}
          >
            <TelegramIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Telegram CS</span>
          </button>

          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('my_tickets');
            }}
            className={`min-h-[40px] px-2.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'my_tickets'
                ? 'bg-[#1b283a] text-white border border-[#2c3f59]'
                : 'text-slate-400 hover:text-white hover:bg-[#152030]'
            }`}
          >
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>{isId ? 'Tiket' : 'Tickets'}</span>
            {tickets.length > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                  unreadRepliesCount > 0
                    ? 'bg-emerald-500 text-black'
                    : 'bg-[#00f0ff]/15 text-[#00f0ff]'
                }`}
              >
                {tickets.length}
              </span>
            )}
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* ==================================================== */}
          {/* TAB 1: LIVE CHAT / NEW SUPPORT TICKET */}
          {/* ==================================================== */}
          {activeTab === 'new_ticket' && (
            <form onSubmit={handleCreateTicket} className="space-y-4">
              {/* Quick Live Status Line (clean, no nested card) */}
              <div className="flex items-center justify-between text-xs pb-2 border-b border-[#182232]">
                <span className="font-semibold text-slate-200">
                  {isId ? 'Mulai Sesi Chat ke Admin Panel (24/7)' : 'Start Live Session with Admin Desk (24/7)'}
                </span>
                <span className="text-[11px] font-mono text-emerald-400 shrink-0">
                  {config.workingHoursText || '24/7 Global'}
                </span>
              </div>

              {/* Category Selection */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-300 block">
                  {isId ? 'Kategori Bantuan' : 'Support Category'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {categories.map((cat) => {
                    const IconComp = cat.Icon;
                    const isSelected = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          NativeBridge.hapticFeedback('light');
                          setCategory(cat.id);
                        }}
                        className={`p-2.5 rounded-2xl border text-left transition-all flex items-start gap-2 ${
                          isSelected
                            ? 'bg-[#00f0ff]/10 border-[#00f0ff] text-white'
                            : 'bg-[#101722] border-[#1d2737] text-slate-400 hover:text-white hover:border-slate-600'
                        }`}
                      >
                        <IconComp
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            isSelected ? 'text-[#00f0ff]' : 'text-slate-400'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">
                            {isId ? cat.labelId : cat.labelEn}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate mt-0.5">
                            {isId ? cat.descId : cat.descEn}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Subject */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">
                  {isId ? 'Subjek / Topik' : 'Subject / Topic'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    isId
                      ? 'Contoh: Kendala swap / konfirmasi deposit / presale'
                      : 'Example: Swap help / deposit verification / presale'
                  }
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full min-h-[42px] bg-[#101722] border border-[#1d2737] focus:border-[#00f0ff] rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors"
                />
              </div>

              {/* User Contact */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <TelegramIcon className="w-3.5 h-3.5 text-[#229ED9]" />
                    <span>{isId ? 'Kontak Telegram' : 'Telegram Handle'}</span>
                    <span className="text-slate-500 text-[10px] font-normal">
                      {isId ? '(Opsional)' : '(Optional)'}
                    </span>
                  </label>
                  <span className="text-[10px] text-[#229ED9] font-medium">
                    {isId ? 'Untuk follow up langsung' : 'For direct follow up'}
                  </span>
                </div>
                <input
                  type="text"
                  placeholder={
                    isId
                      ? 'Contoh: @username_telegram'
                      : 'Example: @your_telegram_handle'
                  }
                  value={userContact}
                  onChange={(e) => setUserContact(e.target.value)}
                  className="w-full min-h-[42px] bg-[#101722] border border-[#1d2737] focus:border-[#229ED9] rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors"
                />
              </div>

              {/* Message */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">
                  {isId ? 'Pesan Bantuan' : 'Message Details'}
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder={
                    isId
                      ? 'Tuliskan detail pertanyaan atau kendala transaksi Anda...'
                      : 'Describe your question or transaction issue...'
                  }
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full bg-[#101722] border border-[#1d2737] focus:border-[#00f0ff] rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none resize-none transition-colors"
                />
              </div>

              {/* Wallet Identity Strip */}
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 px-1">
                <span>{isId ? 'Dompet Pengirim' : 'Sender Wallet'}</span>
                <span className="text-[#00f0ff] font-bold">
                  {activeAccount?.address
                    ? `${activeAccount.address.slice(0, 8)}...${activeAccount.address.slice(-6)}`
                    : (isId ? 'Tamu / Guest' : 'Guest')}
                </span>
              </div>

              {/* Submit + Telegram Link */}
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting || !message.trim() || !subject.trim()}
                  className="flex-1 min-h-[46px] px-4 py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow-lg shadow-[#00f0ff]/15 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>{isId ? 'Menghubungkan...' : 'Connecting...'}</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>{isId ? 'Kirim & Mulai Live Chat 24/7' : 'Send & Start 24/7 Live Chat'}</span>
                    </>
                  )}
                </button>

                <a
                  href={prefilledTgUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => NativeBridge.hapticFeedback('medium')}
                  className="min-h-[46px] px-4 py-3 bg-[#229ED9]/15 hover:bg-[#229ED9]/25 text-[#229ED9] border border-[#229ED9]/35 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <TelegramIcon className="w-4 h-4" />
                  <span>{isId ? 'Via Telegram' : 'Via Telegram'}</span>
                </a>
              </div>
            </form>
          )}

          {/* ==================================================== */}
          {/* TAB 2: OFFICIAL TELEGRAM CS (Flat Clean Surface, Zero Nested Cards) */}
          {/* ==================================================== */}
          {activeTab === 'telegram' && (
            <div className="space-y-4">
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#0e2236] via-[#0c1a28] to-[#0a131d] border border-[#229ED9]/35 space-y-4">
                {/* Clean Agent Header Row */}
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#229ED9] to-[#0088cc] flex items-center justify-center text-white shadow-lg shadow-[#229ED9]/25 shrink-0">
                    <TelegramIcon className="w-6 h-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-[15px] font-extrabold text-white truncate">
                        {config.supportAgentName || (isId ? 'Global Customer Support & Dev Team' : 'Global Support & Dev Team')}
                      </h4>
                      <CheckCircle2 className="w-4 h-4 text-[#229ED9] shrink-0" />
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-xs">
                      <span className="text-sky-300 font-mono font-bold truncate">
                        {displayTgHandle}
                      </span>
                      <span className="text-slate-600">•</span>
                      <span className="text-emerald-400 font-semibold whitespace-nowrap text-[11px]">
                        Verified 24/7
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  {isId
                    ? 'Terhubung langsung ke tim Customer Support & Developer resmi 24 jam penuh untuk respon cepat seputar swap, presale, deposit QRIS, dan keamanan akun.'
                    : 'Direct connection to our official 24/7 Support & Developer desk for rapid assistance with swaps, presales, QRIS deposits, and account security.'}
                </p>

                {/* Clean Hairline-Separated Metadata Strip (No Nested Boxes) */}
                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/10 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[11px]">
                      {isId ? 'Jam Operasional' : 'Operating Hours'}
                    </span>
                    <span className="text-sky-300 font-bold block mt-0.5">
                      {config.workingHoursText || '24 Jam / 7 Hari (Global)'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">
                      {isId ? 'Estimasi Respon' : 'Avg. Response'}
                    </span>
                    <span className="text-white font-bold block mt-0.5">
                      &lt; 2 {isId ? 'Menit' : 'Minutes'}
                    </span>
                  </div>
                </div>

                {/* Primary CTA + Compact 2-Column Copy Strip */}
                <div className="space-y-2 pt-1">
                  <a
                    href={prefilledTgUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => NativeBridge.hapticFeedback('medium')}
                    className="w-full min-h-[46px] py-3 px-4 bg-gradient-to-r from-[#229ED9] to-[#0088cc] hover:from-[#1f93cc] hover:to-[#007ab8] text-white font-extrabold text-xs rounded-xl shadow-lg shadow-[#229ED9]/25 transition-all flex items-center justify-center gap-2"
                  >
                    <TelegramIcon className="w-4 h-4" />
                    <span>{isId ? 'Chat Langsung di Telegram' : 'Chat Directly on Telegram'}</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                  </a>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleCopyTelegramHandle}
                      className="min-h-[42px] px-3 py-2 bg-[#091119]/80 hover:bg-[#0f1c29] text-slate-200 border border-white/10 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      {copiedTelegram ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedTelegram ? (isId ? 'Tersalin' : 'Copied') : (isId ? 'Salin Handle' : 'Copy Handle')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyTelegramLink}
                      className="min-h-[42px] px-3 py-2 bg-[#091119]/80 hover:bg-[#0f1c29] text-slate-200 border border-white/10 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <ExternalLink className="w-3.5 h-3.5" />}
                      <span>{copiedLink ? (isId ? 'Link Disalin' : 'Link Copied') : (isId ? 'Salin Link' : 'Copy Link')}</span>
                    </button>
                  </div>
                </div>

                {/* Official Channel Footer Row */}
                {config.telegramChannelUrl && (
                  <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      {isId ? 'Channel Pengumuman Resmi' : 'Official Announcements'}
                    </span>
                    <a
                      href={config.telegramChannelUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#229ED9] hover:underline font-bold flex items-center gap-1 whitespace-nowrap"
                    >
                      <span>{isId ? 'Buka Channel' : 'Open Channel'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}

                {/* Optional WhatsApp Backup Link (if configured in Admin Panel) */}
                {config.whatsappNumber && config.whatsappNumber.replace(/[^0-9]/g, '').length >= 7 && (
                  <div className="pt-2.5 border-t border-white/10 flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      {isId ? 'Jalur Cadangan WhatsApp' : 'Backup WhatsApp Desk'}
                    </span>
                    <a
                      href={customerSupportService.buildWhatsAppUrl({ userAddress: activeAccount?.address })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-400 hover:underline font-bold flex items-center gap-1 whitespace-nowrap"
                    >
                      <span>{config.whatsappNumber}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>

              {/* Clean Security Hairline Notice */}
              <div className="border-l-2 border-amber-400 bg-amber-500/5 px-3.5 py-2.5 rounded-r-xl flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-[11px] leading-relaxed text-slate-300">
                  <span className="font-bold text-amber-300 block mb-0.5">
                    {isId ? 'Peringatan Keamanan' : 'Security Reminder'}
                  </span>
                  {isId
                    ? 'Tim Support TIDAK PERNAH meminta Recovery Phrase, Private Key, atau PIN dompet Anda. Selalu pastikan akun Telegram sesuai dengan handle resmi di atas.'
                    : 'Our Support Team will NEVER ask for your Recovery Phrase, Private Key, or PIN. Always verify the official Telegram handle above.'}
                </div>
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 3: TICKETS LIST & REAL-TIME 24/7 LIVE CHAT THREAD */}
          {/* ==================================================== */}
          {activeTab === 'my_tickets' && (
            <div className="space-y-3">
              {!selectedTicket ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      {isId ? `Riwayat Tiket (${tickets.length})` : `Ticket History (${tickets.length})`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('new_ticket')}
                      className="text-xs text-[#00f0ff] hover:underline font-bold"
                    >
                      {isId ? '+ Buat Tiket Baru' : '+ New Ticket'}
                    </button>
                  </div>

                  {tickets.length === 0 ? (
                    <div className="p-8 text-center bg-[#101722] border border-[#1e2a3c] rounded-2xl space-y-2.5">
                      <MessageSquare className="w-8 h-8 text-slate-600 mx-auto" />
                      <p className="text-xs font-bold text-white">
                        {isId ? 'Belum Ada Sesi Live Chat' : 'No Live Chat Sessions Yet'}
                      </p>
                      <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                        {isId
                          ? 'Kirim pesan pertama Anda untuk langsung terhubung ke Admin Panel 24/7.'
                          : 'Send your first message to connect directly with our 24/7 Admin Panel.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('new_ticket')}
                        className="mt-1 px-4 py-2.5 bg-[#00f0ff] text-black font-extrabold text-xs rounded-xl"
                      >
                        {isId ? 'Mulai Live Chat' : 'Start Live Chat'}
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#182232] border border-[#1d2838] rounded-2xl bg-[#0e1520] overflow-hidden">
                      {tickets.map((ticket) => (
                        <button
                          key={ticket.id}
                          type="button"
                          onClick={() => {
                            NativeBridge.hapticFeedback('light');
                            customerSupportService.markAsReadByUser(ticket.id);
                            setSelectedTicketId(ticket.id);
                          }}
                          className="w-full text-left p-3.5 hover:bg-[#141f2f] transition-colors space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="px-1.5 py-0.5 rounded bg-[#00f0ff]/10 text-[#00f0ff] font-mono text-[10px] font-bold shrink-0">
                                {ticket.id}
                              </span>
                              {ticket.unreadByUser && (
                                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                              )}
                              <span className="text-xs font-bold text-white truncate">
                                {ticket.subject}
                              </span>
                            </div>

                            <span
                              className={`text-[10px] font-bold whitespace-nowrap shrink-0 ${
                                ticket.status === 'resolved'
                                  ? 'text-emerald-400'
                                  : ticket.status === 'in_progress'
                                  ? 'text-sky-400'
                                  : 'text-amber-300'
                              }`}
                            >
                              {ticket.status === 'resolved'
                                ? (isId ? '• Selesai' : '• Resolved')
                                : ticket.status === 'in_progress'
                                ? (isId ? '• Diproses' : '• Active')
                                : (isId ? '• Menunggu' : '• Open')}
                            </span>
                          </div>

                          <p className="text-[11px] text-slate-400 line-clamp-1">
                            {ticket.messages[ticket.messages.length - 1]?.message || (isId ? 'Tidak ada pesan.' : 'No messages.')}
                          </p>

                          <div className="flex items-center justify-between text-[10px] text-slate-500">
                            <span className="uppercase">{ticket.category.replace('_', ' ')}</span>
                            <span className="text-[#00f0ff] font-bold flex items-center gap-1">
                              <span>{isId ? `Buka Chat (${ticket.messages.length})` : `Open Chat (${ticket.messages.length})`}</span>
                              <ChevronRight className="w-3 h-3" />
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                /* Active 24/7 Live Chat Conversation */
                <div className="flex flex-col space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#1b2636]">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => setSelectedTicketId(null)}
                        className="text-xs text-[#00f0ff] hover:underline font-bold flex items-center gap-1"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>{isId ? 'Daftar Tiket' : 'All Tickets'}</span>
                      </button>
                      <h4 className="text-xs font-bold text-white mt-1 truncate">
                        [{selectedTicket.id}] {selectedTicket.subject}
                      </h4>
                    </div>

                    <a
                      href={customerSupportService.buildTelegramUrl({
                        customUsername: config.telegramUsername,
                        customMessage: `Update Tiket [${selectedTicket.id}] "${selectedTicket.subject}"`,
                        userAddress: activeAccount?.address,
                        ticketId: selectedTicket.id,
                        category: selectedTicket.category
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 bg-[#229ED9]/15 hover:bg-[#229ED9]/25 text-[#229ED9] border border-[#229ED9]/35 font-bold text-[11px] rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <TelegramIcon className="w-3.5 h-3.5" />
                      <span>Telegram</span>
                    </a>
                  </div>

                  {/* Live Message Stream */}
                  <div className="space-y-3 min-h-[240px] max-h-[320px] overflow-y-auto p-3 bg-[#080d14] rounded-2xl border border-[#15202e]">
                    {selectedTicket.messages.map((msg, idx) => {
                      const isDev = msg.sender === 'developer';
                      return (
                        <div
                          key={msg.id || idx}
                          className={`flex flex-col ${isDev ? 'items-start' : 'items-end'}`}
                        >
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mb-1 px-1">
                            <span className="font-semibold text-slate-300">{msg.senderName}</span>
                            {isDev && (
                              <span className="text-[#00f0ff] font-bold text-[9px]">
                                • {isId ? 'SUPPORT 24/7' : 'SUPPORT 24/7'}
                              </span>
                            )}
                            <span>
                              {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>

                          <div
                            className={`px-3.5 py-2.5 rounded-2xl max-w-[85%] text-xs leading-relaxed break-words ${
                              isDev
                                ? 'bg-[#152132] border border-[#25364e] text-slate-100 rounded-tl-sm'
                                : 'bg-[#00f0ff] text-black font-semibold rounded-tr-sm'
                            }`}
                          >
                            {msg.message}
                          </div>
                        </div>
                      );
                    })}
                    <div ref={chatEndRef} />
                  </div>

                  {/* Reply Input */}
                  <form onSubmit={handleSendReply} className="flex gap-2">
                    <input
                      type="text"
                      placeholder={
                        isId
                          ? 'Ketik balasan live...'
                          : 'Type a live reply...'
                      }
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      className="flex-1 min-h-[44px] bg-[#101722] border border-[#1e2a3c] focus:border-[#00f0ff] rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors"
                    />
                    <button
                      type="submit"
                      disabled={isReplying || !replyText.trim()}
                      className="min-h-[44px] px-4 py-2 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl flex items-center gap-1.5 transition-all disabled:opacity-50 shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isId ? 'Kirim' : 'Send'}</span>
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
