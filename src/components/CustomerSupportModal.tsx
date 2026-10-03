import React, { useState, useEffect } from 'react';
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
  Sparkles,
  RefreshCw,
  PhoneCall,
  User,
  ArrowLeft,
  CheckCircle2,
  Globe
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import {
  customerSupportService,
  CS_UPDATED_EVENT
} from '../services/customerSupportService';
import { CustomerSupportConfig, SupportTicket, Language } from '../types';
import { getStoredAppLanguage, setStoredAppLanguage, LANGUAGE_CHANGED_EVENT } from '../services/i18n';

// Official Telegram SVG Icon
export const TelegramIcon: React.FC<{ className?: string }> = ({ className = "w-4 h-4" }) => (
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

  // Language state (Indonesian / English)
  const [lang, setLang] = useState<Language>(() => {
    return (settings?.language as Language) || getStoredAppLanguage() || 'id';
  });
  const isId = lang === 'id';

  const [activeTab, setActiveTab] = useState<'new_ticket' | 'telegram' | 'my_tickets'>('new_ticket');
  const [config, setConfig] = useState<CustomerSupportConfig>(() => customerSupportService.getConfig());
  const [tickets, setTickets] = useState<SupportTicket[]>(() =>
    customerSupportService.getUserTickets(activeAccount?.address)
  );

  // Form states
  const [category, setCategory] = useState<SupportTicket['category']>(initialCategory || 'general');
  const [subject, setSubject] = useState<string>(initialSubject || '');
  const [userContact, setUserContact] = useState<string>(''); // Telegram @handle or phone
  const [message, setMessage] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [copiedTelegram, setCopiedTelegram] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // Active ticket view for thread chat
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState<string>('');
  const [isReplying, setIsReplying] = useState<boolean>(false);

  // Sync language from global context or storage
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

  // Refresh config & tickets on updates
  useEffect(() => {
    const handleUpdate = () => {
      setConfig(customerSupportService.getConfig());
      setTickets(customerSupportService.getUserTickets(activeAccount?.address));
    };

    window.addEventListener(CS_UPDATED_EVENT, handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener(CS_UPDATED_EVENT, handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, [activeAccount?.address]);

  // Sync initialCategory & initialSubject if props change
  useEffect(() => {
    if (initialCategory) setCategory(initialCategory);
    if (initialSubject) setSubject(initialSubject);
  }, [initialCategory, initialSubject]);

  if (!isOpen) return null;

  const selectedTicket = tickets.find(t => t.id === selectedTicketId);

  // Clean Telegram handle
  const cleanTgHandle = customerSupportService.cleanTelegramUsername(config.telegramUsername);
  const displayTgHandle = cleanTgHandle.startsWith('@') ? cleanTgHandle : `@${cleanTgHandle}`;
  const directTgUrl = config.telegramSupportUrl || `https://t.me/${cleanTgHandle}`;

  const handleCopyTelegramHandle = () => {
    navigator.clipboard.writeText(displayTgHandle);
    setCopiedTelegram(true);
    NativeBridge.hapticFeedback('light');
    showToast({
      type: 'success',
      title: isId ? 'Username Telegram Disalin' : 'Telegram Handle Copied',
      message: isId
        ? `${displayTgHandle} berhasil disalin ke clipboard.`
        : `${displayTgHandle} successfully copied to clipboard.`
    });
    setTimeout(() => setCopiedTelegram(false), 2000);
  };

  const handleCopyTelegramLink = () => {
    navigator.clipboard.writeText(directTgUrl);
    setCopiedLink(true);
    NativeBridge.hapticFeedback('light');
    showToast({
      type: 'success',
      title: isId ? 'Tautan Telegram Disalin' : 'Telegram Link Copied',
      message: isId
        ? `Tautan direct chat ${directTgUrl} berhasil disalin.`
        : `Direct chat link ${directTgUrl} successfully copied.`
    });
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleOpenTelegram = (customMsg?: string, ticketId?: string) => {
    NativeBridge.hapticFeedback('medium');
    const url = customerSupportService.buildTelegramUrl({
      customUsername: config.telegramUsername,
      customMessage: customMsg,
      userAddress: activeAccount?.address,
      ticketId: ticketId || selectedTicketId || undefined,
      category
    });

    // If message is prepared, also copy to clipboard for convenience
    if (customMsg) {
      try {
        navigator.clipboard.writeText(customMsg);
        showToast({
          type: 'info',
          title: isId ? 'Membuka Telegram...' : 'Opening Telegram...',
          message: isId
            ? 'Format pesan bantuan telah disalin otomatis ke clipboard Anda!'
            : 'Support inquiry format has been auto-copied to your clipboard!'
        });
      } catch {}
    }

    window.open(url, '_blank');
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !subject.trim()) {
      showToast({
        type: 'error',
        title: isId ? 'Formulir Belum Lengkap' : 'Incomplete Form',
        message: isId
          ? 'Mohon isi subjek kendala dan rincian pesan bantuan Anda.'
          : 'Please enter both the subject and detailed message.'
      });
      return;
    }

    try {
      setIsSubmitting(true);
      NativeBridge.hapticFeedback('medium');

      const userAddr = activeAccount?.address || '0xUser_Guest_' + Math.floor(1000 + Math.random() * 9000);
      const created = customerSupportService.createTicket({
        userAddress: userAddr,
        userName: activeAccount?.name || (isId ? 'Trader TapDEX' : 'TapDEX Trader'),
        userContact: userContact.trim() || undefined,
        category,
        subject: subject.trim(),
        initialMessage: message.trim(),
        language: lang
      });

      // Update state
      setTickets(customerSupportService.getUserTickets(activeAccount?.address));
      setSelectedTicketId(created.id);
      setActiveTab('my_tickets');
      setMessage('');
      setSubject('');

      NativeBridge.hapticFeedback('success');
      showToast({
        type: 'success',
        title: isId ? 'Tiket Terkirim ke Developer' : 'Ticket Sent to Developer',
        message: isId
          ? `ID Tiket: ${created.id}. Developer Control telah menerima pesan Anda.`
          : `Ticket ID: ${created.id}. Developer Control has received your inquiry.`
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Mengirim Tiket' : 'Failed to Submit Ticket',
        message: err?.message || (isId ? 'Terjadi kesalahan sistem saat membuat tiket.' : 'An error occurred while creating ticket.')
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
        title: isId ? 'Gagal Mengirim Balasan' : 'Reply Failed to Send',
        message: err?.message || (isId ? 'Pesan gagal terkirim.' : 'Message delivery failed.')
      });
    } finally {
      setIsReplying(false);
    }
  };

  // Categories list with bilingual labels & descriptions
  const categories: {
    id: SupportTicket['category'];
    labelId: string;
    labelEn: string;
    descId: string;
    descEn: string;
    icon: string;
  }[] = [
    {
      id: 'presale',
      labelId: '🚀 Presale & Koin Baru',
      labelEn: '🚀 Presale & Tokens',
      descId: 'Jadwal, waktu & alokasi',
      descEn: 'Schedule, timing & allocation',
      icon: '🚀'
    },
    {
      id: 'swap',
      labelId: '🔄 Swap & Transaksi',
      labelEn: '🔄 Swap & Routing',
      descId: 'Slippage & likuiditas DEX',
      descEn: 'Slippage & DEX liquidity',
      icon: '🔄'
    },
    {
      id: 'deposit_withdraw',
      labelId: '💳 Deposit & Penarikan',
      labelEn: '💳 Deposit & Withdrawal',
      descId: 'QRIS & transfer bank',
      descEn: 'QRIS & bank transfers',
      icon: '💳'
    },
    {
      id: 'trading_bot',
      labelId: '🤖 Trading Bot & Futures',
      labelEn: '🤖 Trading Bot & Futures',
      descId: '100x leverage & sniper bot',
      descEn: '100x leverage & sniper bot',
      icon: '🤖'
    },
    {
      id: 'wallet_security',
      labelId: '🔐 Keamanan Dompet',
      labelEn: '🔐 Wallet Security',
      descId: 'Enkripsi & pemulihan akun',
      descEn: 'Encryption & account safety',
      icon: '🔐'
    },
    {
      id: 'general',
      labelId: '💬 Bantuan Umum',
      labelEn: '💬 General Inquiry',
      descId: 'Pertanyaan lain & panduan',
      descEn: 'Other inquiries & guides',
      icon: '💬'
    }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-2xl bg-[#0b1017] border border-[#1b2636] rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden text-slate-100">
        
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-[#1b2636] bg-gradient-to-r from-[#0d1624] via-[#0e1b2b] to-[#0b1017] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#229ED9]/15 border border-[#229ED9]/30 flex items-center justify-center text-[#229ED9] shadow-lg shadow-[#229ED9]/10">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-white tracking-tight">
                  {isId ? 'Customer Support & Bantuan' : 'Customer Support & Help Desk'}
                </h3>
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#229ED9]/20 text-[#229ED9] border border-[#229ED9]/30 shadow-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#229ED9] animate-pulse"></span>
                  {config.isOnline
                    ? (isId ? 'Online 24/7' : 'Online 24/7')
                    : (isId ? 'Support Siaga' : 'On Standby')}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5">
                <span>{isId ? 'Terhubung ke Developer Control & Telegram Resmi' : 'Direct to Developer Control & Official Telegram'}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Bilingual ID/EN Toggle Button */}
            <div className="flex items-center bg-[#131d2b] p-0.5 rounded-xl border border-[#202f45]">
              <button
                type="button"
                onClick={() => toggleLanguage('id')}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                  isId
                    ? 'bg-[#229ED9] text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Bahasa Indonesia"
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => toggleLanguage('en')}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                  !isId
                    ? 'bg-[#229ED9] text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="English"
              >
                EN
              </button>
            </div>

            {/* Close Button */}
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onClose();
              }}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-[#162030] transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Global Announcement Banner */}
        {((isId ? config.announcement : (config.announcementEn || config.announcement))) && (
          <div className="bg-gradient-to-r from-[#229ED9]/10 via-[#229ED9]/5 to-transparent border-b border-[#229ED9]/20 px-4 py-2 text-xs text-sky-200 flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#229ED9] shrink-0" />
            <span className="truncate">
              {isId ? config.announcement : (config.announcementEn || config.announcement)}
            </span>
          </div>
        )}

        {/* Modern Navigation Tabs */}
        <div className="flex border-b border-[#1b2636] bg-[#0e1520] p-1.5 gap-1.5 shrink-0">
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('new_ticket');
              setSelectedTicketId(null);
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all ${
              activeTab === 'new_ticket'
                ? 'bg-[#00f0ff] text-black shadow-md shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-white hover:bg-[#152030]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{isId ? 'Kirim Tiket / Chat Dev' : 'Submit Ticket / Chat Dev'}</span>
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('telegram');
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all ${
              activeTab === 'telegram'
                ? 'bg-gradient-to-r from-[#229ED9] to-[#0088cc] text-white shadow-md shadow-[#229ED9]/30'
                : 'text-slate-400 hover:text-white hover:bg-[#152030]'
            }`}
          >
            <TelegramIcon className="w-3.5 h-3.5 fill-current" />
            <span>{isId ? 'Telegram CS Resmi' : 'Official Telegram CS'}</span>
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('my_tickets');
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all relative ${
              activeTab === 'my_tickets'
                ? 'bg-[#182333] text-white border border-[#2b3c54]'
                : 'text-slate-400 hover:text-white hover:bg-[#152030]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{isId ? 'Riwayat Tiket' : 'My Tickets'}</span>
            {tickets.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/30">
                {tickets.length}
              </span>
            )}
          </button>
        </div>

        {/* Tab Contents Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          
          {/* ==================================================== */}
          {/* TAB 1: NEW TICKET / DIRECT DEVELOPER CHAT */}
          {/* ==================================================== */}
          {activeTab === 'new_ticket' && (
            <form onSubmit={handleCreateTicket} className="space-y-4">
              <div className="bg-gradient-to-r from-[#111926] to-[#0d141f] border border-[#1d293b] p-3.5 rounded-2xl flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#00f0ff]" />
                    <span>
                      {isId
                        ? 'Pengaduan & Live Ticket Langsung ke Developer Control'
                        : 'Direct Support Ticket to Developer Control Panel'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {isId
                      ? 'Tiket Anda akan langsung muncul di panel developer untuk ditangani segera secara transparan.'
                      : 'Your ticket appears instantly on the Developer Control dashboard for rapid resolution.'}
                  </p>
                </div>
              </div>

              {/* Category Selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">
                  {isId ? 'Pilih Kategori Bantuan' : 'Select Support Category'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {categories.map(cat => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        NativeBridge.hapticFeedback('light');
                        setCategory(cat.id);
                      }}
                      className={`p-2.5 rounded-2xl border text-left transition-all ${
                        category === cat.id
                          ? 'bg-[#00f0ff]/10 border-[#00f0ff] text-white shadow-md shadow-[#00f0ff]/10 ring-1 ring-[#00f0ff]/50'
                          : 'bg-[#101722] border-[#1d2737] text-slate-400 hover:text-white hover:border-slate-600'
                      }`}
                    >
                      <div className="text-xs font-bold truncate">
                        {isId ? cat.labelId : cat.labelEn}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate mt-0.5">
                        {isId ? cat.descId : cat.descEn}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Subject */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">
                  {isId ? 'Subjek Kendala / Topik' : 'Subject / Issue Topic'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    isId
                      ? 'Contoh: Pertanyaan jadwal dan waktu presale koin $BROCK'
                      : 'Example: Inquiry regarding $BROCK presale schedule and listing'
                  }
                  value={subject}
                  onChange={e => setSubject(e.target.value)}
                  className="w-full bg-[#101722] border border-[#1d2737] focus:border-[#00f0ff] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors"
                />
              </div>

              {/* User Contact: Telegram Handle or WhatsApp */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <TelegramIcon className="w-3.5 h-3.5 text-[#229ED9]" />
                    <span>
                      {isId
                        ? 'Username Telegram Anda'
                        : 'Your Telegram Username'}
                    </span>
                    <span className="text-slate-500 text-[10px] font-normal">
                      {isId ? '(Opsional)' : '(Optional)'}
                    </span>
                  </label>
                  <span className="text-[10px] text-[#229ED9] font-medium">
                    {isId ? 'Untuk follow up oleh Dev' : 'For direct Dev follow up'}
                  </span>
                </div>
                <input
                  type="text"
                  placeholder={
                    isId
                      ? 'Contoh: @username_telegram atau +628123456789'
                      : 'Example: @your_telegram_handle or phone number'
                  }
                  value={userContact}
                  onChange={e => setUserContact(e.target.value)}
                  className="w-full bg-[#101722] border border-[#1d2737] focus:border-[#229ED9] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors"
                />
              </div>

              {/* Message Details */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">
                  {isId ? 'Jelaskan Kendala atau Pertanyaan Anda' : 'Detailed Message / Question'}
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder={
                    isId
                      ? 'Tuliskan detail kendala atau pertanyaan yang Anda alami secara lengkap...'
                      : 'Describe your issue, transaction details, or question with as much detail as possible...'
                  }
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  className="w-full bg-[#101722] border border-[#1d2737] focus:border-[#00f0ff] rounded-xl p-3.5 text-xs text-white placeholder-slate-500 focus:outline-none resize-none transition-colors"
                />
              </div>

              {/* Wallet Info Badge */}
              <div className="p-3 bg-[#0a0f16] rounded-xl border border-[#172230] text-[11px] font-mono text-slate-400 flex items-center justify-between">
                <span>{isId ? 'Alamat Dompet Pengirim:' : 'Sender Wallet Address:'}</span>
                <span className="text-[#00f0ff] font-bold">
                  {activeAccount?.address
                    ? `${activeAccount.address.slice(0, 8)}...${activeAccount.address.slice(-6)}`
                    : (isId ? 'Tamu / Belum Terhubung' : 'Guest / Not Connected')}
                </span>
              </div>

              {/* Submit Buttons */}
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting || !message.trim() || !subject.trim()}
                  className="flex-1 py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow-lg shadow-[#00f0ff]/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 active:scale-98"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>{isId ? 'Mengirim Tiket ke Developer...' : 'Submitting to Developer...'}</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>{isId ? 'Kirim Tiket ke Developer Control' : 'Submit Ticket to Dev Control'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const formatted = `Halo CS Telegram TapDEX, saya ada kendala: ${subject || (isId ? 'Bantuan umum' : 'General support')}\nWallet: ${activeAccount?.address || 'N/A'}`;
                    handleOpenTelegram(formatted);
                  }}
                  className="px-4 py-3 bg-[#229ED9]/20 hover:bg-[#229ED9]/30 text-[#229ED9] border border-[#229ED9]/40 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 active:scale-98"
                >
                  <TelegramIcon className="w-4 h-4 fill-current" />
                  <span>{isId ? 'Buka di Telegram' : 'Open in Telegram'}</span>
                </button>
              </div>
            </form>
          )}

          {/* ==================================================== */}
          {/* TAB 2: TELEGRAM CUSTOMER SERVICE */}
          {/* ==================================================== */}
          {activeTab === 'telegram' && (
            <div className="space-y-4">
              {/* Telegram Hero Card */}
              <div className="p-5 rounded-3xl bg-gradient-to-br from-[#0e2438] via-[#0d1d2e] to-[#0a1520] border border-[#229ED9]/40 shadow-2xl space-y-4 text-white relative overflow-hidden">
                {/* Background glow decoration */}
                <div className="absolute top-0 right-0 w-48 h-48 bg-[#229ED9]/10 rounded-full blur-3xl pointer-events-none -mr-10 -mt-10" />

                <div className="relative flex items-start justify-between">
                  <div className="flex items-center gap-3.5">
                    <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-[#229ED9] to-[#0088cc] flex items-center justify-center text-white shadow-lg shadow-[#229ED9]/30">
                      <TelegramIcon className="w-7 h-7 fill-white" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-base font-extrabold text-white">
                          {config.supportAgentName || (isId ? 'TapDEX Official Support & Dev Team' : 'TapDEX Official Support')}
                        </h4>
                        <span className="text-sky-400" title="Verified Support">
                          <CheckCircle2 className="w-4 h-4 fill-[#229ED9] text-black" />
                        </span>
                      </div>
                      <p className="text-xs text-sky-300 font-mono mt-0.5 font-bold">
                        {displayTgHandle}
                      </p>
                    </div>
                  </div>

                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#229ED9]/20 text-[#229ED9] border border-[#229ED9]/40 flex items-center gap-1 shadow-sm">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#229ED9] animate-pulse"></span>
                    VERIFIED CS
                  </span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed relative">
                  {isId
                    ? 'Layanan Customer Support & Developer resmi TapDEX terhubung langsung via Telegram untuk respon instan, konsultasi presale token, jadwal countdown, bantuan deposit QRIS, dan transaksi swap.'
                    : 'TapDEX official customer support & developer desk is directly connected via Telegram for instantaneous response, presale consulting, live countdown schedules, QRIS deposits, and swap troubleshooting.'}
                </p>

                {/* Working hours & response speed */}
                <div className="grid grid-cols-2 gap-2 text-xs font-mono relative">
                  <div className="p-3 rounded-2xl bg-black/40 border border-[#229ED9]/20">
                    <span className="text-slate-400 block text-[10px]">
                      {isId ? 'Jam Operasional:' : 'Working Hours:'}
                    </span>
                    <span className="text-sky-300 font-bold">{config.workingHoursText}</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-black/40 border border-[#229ED9]/20">
                    <span className="text-slate-400 block text-[10px]">
                      {isId ? 'Estimasi Respon:' : 'Estimated Response:'}
                    </span>
                    <span className="text-white font-bold">&lt; 2 {isId ? 'Menit' : 'Minutes'}</span>
                  </div>
                </div>

                {/* Big Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-2.5 pt-1 relative">
                  <button
                    onClick={() => {
                      const msg = `Halo CS TapDEX, saya butuh bantuan terkait aplikasi.\nAlamat Dompet: ${activeAccount?.address || 'N/A'}`;
                      handleOpenTelegram(msg);
                    }}
                    className="flex-1 py-3.5 bg-gradient-to-r from-[#229ED9] to-[#0088cc] hover:from-[#1f93cc] hover:to-[#007ab8] text-white font-extrabold text-xs rounded-xl shadow-lg shadow-[#229ED9]/30 transition-all flex items-center justify-center gap-2 active:scale-98"
                  >
                    <TelegramIcon className="w-4 h-4 fill-white" />
                    <span>{isId ? 'Chat Langsung di Telegram' : 'Chat Directly on Telegram'}</span>
                  </button>

                  <button
                    onClick={handleCopyTelegramHandle}
                    className="px-4 py-3.5 bg-black/50 hover:bg-black/70 text-slate-200 border border-white/20 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 active:scale-98"
                  >
                    {copiedTelegram ? <Check className="w-4 h-4 text-sky-400" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedTelegram ? (isId ? 'Tersalin' : 'Copied') : (isId ? 'Salin Handle' : 'Copy Handle')}</span>
                  </button>

                  <button
                    onClick={handleCopyTelegramLink}
                    className="px-4 py-3.5 bg-black/50 hover:bg-black/70 text-slate-200 border border-white/20 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 active:scale-98"
                    title={isId ? 'Salin Tautan Web' : 'Copy Web Link'}
                  >
                    {copiedLink ? <Check className="w-4 h-4 text-sky-400" /> : <ExternalLink className="w-4 h-4" />}
                    <span>{copiedLink ? (isId ? 'Link Tersalin' : 'Link Copied') : (isId ? 'Salin Link' : 'Copy Link')}</span>
                  </button>
                </div>

                {/* Official Channel Link if available */}
                {config.telegramChannelUrl && (
                  <div className="pt-2 border-t border-[#229ED9]/20 flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      {isId ? 'Saluran Pengumuman Resmi:' : 'Official Announcements Channel:'}
                    </span>
                    <a
                      href={config.telegramChannelUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#229ED9] hover:underline font-bold flex items-center gap-1"
                    >
                      <span>{isId ? 'Buka Channel' : 'Open Channel'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>

              {/* Safety notice */}
              <div className="p-3.5 bg-[#101722] border border-[#1e2a3c] rounded-2xl flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5 text-xs">
                  <span className="font-bold text-amber-300">
                    {isId ? 'Peringatan Keamanan Resmi:' : 'Official Security Notice:'}
                  </span>
                  <p className="text-slate-400 text-[11px] leading-relaxed">
                    {isId
                      ? 'Customer Support dan Developer TapDEX TIDAK PERNAH meminta Recovery Phrase, Private Key, atau PIN dompet Anda. Waspadai akun palsu yang mengatasnamakan admin TapDEX.'
                      : 'TapDEX Support and Developers will NEVER ask for your Recovery Phrase, Private Key, or PIN. Beware of impersonators on Telegram.'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 3: MY TICKETS & LIVE CHAT THREAD */}
          {/* ==================================================== */}
          {activeTab === 'my_tickets' && (
            <div className="space-y-4">
              {!selectedTicket ? (
                /* Ticket List View */
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      {isId ? `Tiket Bantuan Saya (${tickets.length})` : `My Support Tickets (${tickets.length})`}
                    </span>
                    <button
                      onClick={() => setActiveTab('new_ticket')}
                      className="text-xs text-[#00f0ff] hover:underline font-bold"
                    >
                      {isId ? '+ Buat Tiket Baru' : '+ Create New Ticket'}
                    </button>
                  </div>

                  {tickets.length === 0 ? (
                    <div className="p-8 text-center bg-[#101722] border border-[#1e2a3c] rounded-2xl space-y-2">
                      <MessageSquare className="w-8 h-8 text-slate-600 mx-auto" />
                      <p className="text-xs font-bold text-white">
                        {isId ? 'Belum Ada Riwayat Tiket' : 'No Ticket History Yet'}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {isId
                          ? 'Anda belum mengirimkan tiket bantuan ke Developer Control.'
                          : 'You have not submitted any support tickets to Developer Control yet.'}
                      </p>
                      <button
                        onClick={() => setActiveTab('new_ticket')}
                        className="mt-2 px-4 py-2 bg-[#00f0ff] text-black font-extrabold text-xs rounded-xl shadow active:scale-98"
                      >
                        {isId ? 'Kirim Tiket Sekarang' : 'Submit Ticket Now'}
                      </button>
                    </div>
                  ) : (
                    tickets.map(ticket => (
                      <div
                        key={ticket.id}
                        onClick={() => {
                          NativeBridge.hapticFeedback('light');
                          customerSupportService.markAsReadByUser(ticket.id);
                          setSelectedTicketId(ticket.id);
                        }}
                        className="p-3.5 bg-[#101722] hover:bg-[#152030] border border-[#1e2a3c] hover:border-[#229ED9]/50 rounded-2xl cursor-pointer transition-all space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-[#00f0ff]/10 text-[#00f0ff] font-mono text-[10px] font-bold">
                              {ticket.id}
                            </span>
                            <span className="text-xs font-bold text-white truncate max-w-[200px]">
                              {ticket.subject}
                            </span>
                          </div>

                          {/* Status Badge */}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              ticket.status === 'resolved'
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                : ticket.status === 'in_progress'
                                ? 'bg-[#229ED9]/20 text-[#229ED9] border border-[#229ED9]/30'
                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            }`}
                          >
                            {ticket.status === 'resolved'
                              ? (isId ? 'Selesai' : 'Resolved')
                              : ticket.status === 'in_progress'
                              ? (isId ? 'Sedang Ditangani Dev' : 'In Progress')
                              : (isId ? 'Menunggu Developer' : 'Open')}
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-400 line-clamp-1">
                          {ticket.messages[ticket.messages.length - 1]?.message || (isId ? 'Tidak ada pesan.' : 'No messages.')}
                        </p>

                        <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-[#172230]">
                          <span>
                            {isId ? 'Kategori: ' : 'Category: '}{ticket.category.toUpperCase()}
                          </span>
                          <span className="text-[#00f0ff] font-bold flex items-center gap-1">
                            <span>
                              {isId
                                ? `Buka Chat (${ticket.messages.length} pesan)`
                                : `Open Chat (${ticket.messages.length} messages)`}
                            </span>
                            <ChevronRight className="w-3 h-3" />
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                /* Thread Chat with Developer */
                <div className="space-y-3">
                  <div className="flex items-center justify-between bg-[#101722] p-3 rounded-2xl border border-[#1e2a3c]">
                    <div>
                      <button
                        onClick={() => setSelectedTicketId(null)}
                        className="text-xs text-[#00f0ff] hover:underline font-bold flex items-center gap-1"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>{isId ? 'Kembali ke Daftar Tiket' : 'Back to Tickets List'}</span>
                      </button>
                      <h4 className="text-xs font-bold text-white mt-1">
                        [{selectedTicket.id}] {selectedTicket.subject}
                      </h4>
                    </div>

                    <button
                      onClick={() => {
                        const tgMsg = `Halo CS Telegram, update terkait Tiket [${selectedTicket.id}] "${selectedTicket.subject}":\nWallet: ${activeAccount?.address || 'N/A'}`;
                        handleOpenTelegram(tgMsg, selectedTicket.id);
                      }}
                      className="px-2.5 py-1.5 bg-[#229ED9]/20 hover:bg-[#229ED9]/30 text-[#229ED9] border border-[#229ED9]/40 font-bold text-[11px] rounded-xl flex items-center gap-1.5 transition-all"
                    >
                      <TelegramIcon className="w-3.5 h-3.5 fill-current" />
                      <span>{isId ? 'Bawa ke Telegram' : 'Continue on TG'}</span>
                    </button>
                  </div>

                  {/* Message History Container */}
                  <div className="space-y-3 max-h-72 overflow-y-auto p-3 bg-[#080d14] rounded-2xl border border-[#15202e]">
                    {selectedTicket.messages.map((msg, idx) => {
                      const isDev = msg.sender === 'developer';
                      return (
                        <div
                          key={msg.id || idx}
                          className={`flex flex-col ${isDev ? 'items-start' : 'items-end'}`}
                        >
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mb-1 px-1">
                            <span className="font-bold text-slate-300">{msg.senderName}</span>
                            {isDev && (
                              <span className="px-1.5 py-0.2 rounded bg-[#00f0ff]/20 text-[#00f0ff] font-bold text-[9px]">
                                {isId ? 'DEVELOPER RESMI' : 'OFFICIAL DEV'}
                              </span>
                            )}
                            <span>
                              • {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>

                          <div
                            className={`p-3 rounded-2xl max-w-[85%] text-xs leading-relaxed ${
                              isDev
                                ? 'bg-[#152132] border border-[#25364e] text-slate-100 rounded-tl-sm shadow-sm'
                                : 'bg-[#00f0ff] text-black font-semibold rounded-tr-sm shadow-sm'
                            }`}
                          >
                            {msg.message}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Reply Input Form */}
                  <form onSubmit={handleSendReply} className="flex gap-2">
                    <input
                      type="text"
                      placeholder={
                        isId
                          ? 'Ketik balasan Anda ke Developer...'
                          : 'Type your message to Developer...'
                      }
                      value={replyText}
                      onChange={e => setReplyText(e.target.value)}
                      className="flex-1 bg-[#101722] border border-[#1e2a3c] focus:border-[#00f0ff] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors"
                    />
                    <button
                      type="submit"
                      disabled={isReplying || !replyText.trim()}
                      className="px-4 py-2.5 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow flex items-center gap-1.5 transition-all disabled:opacity-50 active:scale-98"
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
