import React, { useState, useEffect } from 'react';
import {
  X,
  Headphones,
  Send,
  MessageSquare,
  Clock,
  CheckCircle2,
  ExternalLink,
  Copy,
  Check,
  ChevronRight,
  ShieldAlert,
  Sparkles,
  HelpCircle,
  RefreshCw,
  PhoneCall,
  User,
  AlertCircle
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import {
  customerSupportService,
  CS_UPDATED_EVENT
} from '../services/customerSupportService';
import { CustomerSupportConfig, SupportTicket } from '../types';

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
  const { activeAccount, showToast } = useWallet();

  const [activeTab, setActiveTab] = useState<'new_ticket' | 'whatsapp' | 'my_tickets'>('new_ticket');
  const [config, setConfig] = useState<CustomerSupportConfig>(() => customerSupportService.getConfig());
  const [tickets, setTickets] = useState<SupportTicket[]>(() =>
    customerSupportService.getUserTickets(activeAccount?.address)
  );

  // Form states
  const [category, setCategory] = useState<SupportTicket['category']>(initialCategory || 'general');
  const [subject, setSubject] = useState<string>(initialSubject || '');
  const [userContact, setUserContact] = useState<string>('');
  const [message, setMessage] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [copiedWA, setCopiedWA] = useState<boolean>(false);

  // Active ticket view for thread chat
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState<string>('');
  const [isReplying, setIsReplying] = useState<boolean>(false);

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

  if (!isOpen) return null;

  const selectedTicket = tickets.find(t => t.id === selectedTicketId);

  const handleCopyWA = () => {
    if (!config.whatsappNumber) return;
    navigator.clipboard.writeText(config.whatsappNumber);
    setCopiedWA(true);
    NativeBridge.hapticFeedback('light');
    showToast({
      type: 'success',
      title: 'Nomor WhatsApp Disalin',
      message: `${config.whatsappNumber} berhasil disalin ke clipboard.`
    });
    setTimeout(() => setCopiedWA(false), 2000);
  };

  const handleOpenWhatsApp = (customMsg?: string, ticketId?: string) => {
    NativeBridge.hapticFeedback('medium');
    const url = customerSupportService.buildWhatsAppUrl({
      customNumber: config.whatsappNumber,
      customMessage: customMsg,
      userAddress: activeAccount?.address,
      ticketId: ticketId || selectedTicketId || undefined,
      category
    });
    window.open(url, '_blank');
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !subject.trim()) {
      showToast({
        type: 'error',
        title: 'Formulir Belum Lengkap',
        message: 'Mohon isi subjek kendala dan rincian pesan bantuan Anda.'
      });
      return;
    }

    try {
      setIsSubmitting(true);
      NativeBridge.hapticFeedback('medium');

      const userAddr = activeAccount?.address || '0xUser_Guest_' + Math.floor(1000 + Math.random() * 9000);
      const created = customerSupportService.createTicket({
        userAddress: userAddr,
        userName: activeAccount?.name || 'Trader TapDEX',
        userContact: userContact.trim() || undefined,
        category,
        subject: subject.trim(),
        initialMessage: message.trim()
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
        title: 'Tiket Berhasil Dikirim ke Developer',
        message: `ID Tiket: ${created.id}. Developer Control telah menerima pesan Anda.`
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Mengirim Tiket',
        message: err?.message || 'Terjadi kesalahan sistem saat membuat tiket.'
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
        activeAccount?.name || 'Trader'
      );

      setReplyText('');
      setTickets(customerSupportService.getUserTickets(activeAccount?.address));
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Mengirim Balasan',
        message: err?.message || 'Pesan gagal terkirim.'
      });
    } finally {
      setIsReplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-2xl bg-[#0f141c] border border-[#212b3c] rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#1f2937] bg-gradient-to-r from-[#141b26] to-[#0f141c] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-md">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-white">Customer Support & Bantuan</h3>
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  {config.isOnline ? 'Online 24/7' : 'Support Siaga'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Terhubung langsung ke Developer Control & WhatsApp Resmi
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onClose();
            }}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-[#1a2332] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Global Announcement if any */}
        {config.announcement && (
          <div className="bg-emerald-500/10 border-b border-emerald-500/20 px-4 py-2 text-xs text-emerald-300 flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">{config.announcement}</span>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex border-b border-[#1f2937] bg-[#121822] p-1.5 gap-1.5 shrink-0">
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('new_ticket');
              setSelectedTicketId(null);
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
              activeTab === 'new_ticket'
                ? 'bg-[#00f0ff] text-black shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-[#1a2332]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Kirim Tiket / Chat Dev</span>
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('whatsapp');
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
              activeTab === 'whatsapp'
                ? 'bg-[#25D366] text-black shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-[#1a2332]'
            }`}
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>WhatsApp CS Resmi</span>
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('my_tickets');
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all relative ${
              activeTab === 'my_tickets'
                ? 'bg-[#1e293b] text-white border border-slate-600'
                : 'text-slate-400 hover:text-white hover:bg-[#1a2332]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Riwayat Tiket</span>
            {tickets.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/30">
                {tickets.length}
              </span>
            )}
          </button>
        </div>

        {/* Tab Contents */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* TAB 1: NEW TICKET / DIRECT DEVELOPER CHAT */}
          {activeTab === 'new_ticket' && (
            <form onSubmit={handleCreateTicket} className="space-y-4">
              <div className="bg-[#141b26] border border-[#212b3c] p-3.5 rounded-2xl flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#00f0ff]" />
                    <span>Layanan Pengaduan & Live Ticket Langsung ke Developer</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Tiket Anda akan langsung muncul di Developer Control (Admin Panel) untuk ditangani segera.
                  </p>
                </div>
              </div>

              {/* Category Selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">Pilih Kategori Bantuan</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'presale', label: '🚀 Presale & Koin', desc: 'Jadwal, waktu & token' },
                    { id: 'swap', label: '🔄 Swap & Transaksi', desc: 'Slippage & pool DEX' },
                    { id: 'deposit_withdraw', label: '💳 Deposit & Penarikan', desc: 'QRIS & Transfer Bank' },
                    { id: 'trading_bot', label: '🤖 Trading Bot & Futures', desc: 'Leverage & sniper' },
                    { id: 'wallet_security', label: '🔐 Keamanan Dompet', desc: 'Recovery & backup' },
                    { id: 'general', label: '💬 Bantuan Umum', desc: 'Pertanyaan umum lainnya' }
                  ].map(cat => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id as any)}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        category === cat.id
                          ? 'bg-[#00f0ff]/10 border-[#00f0ff] text-white shadow-sm'
                          : 'bg-[#141b26] border-[#212b3c] text-slate-400 hover:text-white hover:border-slate-600'
                      }`}
                    >
                      <div className="text-xs font-bold truncate">{cat.label}</div>
                      <div className="text-[10px] text-slate-500 truncate">{cat.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Subject */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">Subjek Kendala / Topik</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Pertanyaan jadwal dan waktu presale koin $BROCK"
                  value={subject}
                  onChange={e => setSubject(e.target.value)}
                  className="w-full bg-[#141b26] border border-[#212b3c] focus:border-[#00f0ff] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none"
                />
              </div>

              {/* User Contact (WhatsApp / Phone) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-300">
                    Nomor WhatsApp Anda <span className="text-slate-500 text-[10px] font-normal">(Opsional)</span>
                  </label>
                  <span className="text-[10px] text-emerald-400">Untuk follow up langsung oleh Dev</span>
                </div>
                <input
                  type="text"
                  placeholder="Contoh: 081234567890"
                  value={userContact}
                  onChange={e => setUserContact(e.target.value)}
                  className="w-full bg-[#141b26] border border-[#212b3c] focus:border-[#00f0ff] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none"
                />
              </div>

              {/* Message Details */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">Jelaskan Kendala atau Pertanyaan Anda</label>
                <textarea
                  required
                  rows={4}
                  placeholder="Tuliskan detail pertanyaan atau kendala yang Anda alami secara rinci..."
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  className="w-full bg-[#141b26] border border-[#212b3c] focus:border-[#00f0ff] rounded-xl p-3.5 text-xs text-white placeholder-slate-500 focus:outline-none resize-none"
                />
              </div>

              {/* Wallet Info Badge */}
              <div className="p-3 bg-[#0c1017] rounded-xl border border-[#1b2331] text-[11px] font-mono text-slate-400 flex items-center justify-between">
                <span>Alamat Dompet Pengirim:</span>
                <span className="text-cyan-400 font-bold">
                  {activeAccount?.address
                    ? `${activeAccount.address.slice(0, 8)}...${activeAccount.address.slice(-6)}`
                    : 'Belum Terhubung'}
                </span>
              </div>

              {/* Submit Buttons */}
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting || !message.trim() || !subject.trim()}
                  className="flex-1 py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow-lg shadow-[#00f0ff]/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Mengirim Tiket ke Developer...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Kirim Tiket ke Developer Control</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenWhatsApp(`Halo CS TapDEX, saya ada kendala: ${subject || 'Bantuan umum'}`)}
                  className="px-4 py-3 bg-[#25D366]/20 hover:bg-[#25D366]/30 text-[#25D366] border border-[#25D366]/40 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>Kirim via WA</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: WHATSAPP CUSTOMER SERVICE */}
          {activeTab === 'whatsapp' && (
            <div className="space-y-4">
              {/* WhatsApp Hero Card */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-[#122e1e] to-[#0c1f14] border border-[#25D366]/40 shadow-xl space-y-4 text-white">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-[#25D366] flex items-center justify-center text-black shadow-lg shadow-[#25D366]/30">
                      <PhoneCall className="w-6 h-6 fill-black" />
                    </div>
                    <div>
                      <h4 className="text-base font-extrabold text-white">{config.whatsappAgentName}</h4>
                      <p className="text-xs text-emerald-300 font-mono mt-0.5">{config.whatsappNumber}</p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#25D366]/20 text-[#25D366] border border-[#25D366]/40 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#25D366] animate-pulse"></span>
                    VERIFIED CS
                  </span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  Layanan Customer Support resmi TapDEX terhubung langsung via WhatsApp untuk respon instan, konsultasi presale token, bantuan deposit QRIS, dan transaksi swap.
                </p>

                {/* Working hours & speed */}
                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <div className="p-2.5 rounded-xl bg-black/40 border border-[#25D366]/20">
                    <span className="text-slate-400 block text-[10px]">Jam Operasional:</span>
                    <span className="text-emerald-400 font-bold">{config.workingHoursText}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-black/40 border border-[#25D366]/20">
                    <span className="text-slate-400 block text-[10px]">Estimasi Respon:</span>
                    <span className="text-white font-bold">&lt; 2 Menit</span>
                  </div>
                </div>

                {/* Big Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <button
                    onClick={() => handleOpenWhatsApp()}
                    className="flex-1 py-3.5 bg-[#25D366] hover:bg-[#20ba5a] text-black font-extrabold text-xs rounded-xl shadow-lg shadow-[#25D366]/30 transition-all flex items-center justify-center gap-2 active:scale-98"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Chat Langsung di WhatsApp</span>
                  </button>

                  <button
                    onClick={handleCopyWA}
                    className="px-4 py-3.5 bg-black/50 hover:bg-black/70 text-slate-200 border border-white/20 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5"
                  >
                    {copiedWA ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedWA ? 'Tersalin' : 'Salin Nomor'}</span>
                  </button>
                </div>
              </div>

              {/* Safety notice */}
              <div className="p-3.5 bg-[#141b26] border border-[#212b3c] rounded-2xl flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5 text-xs">
                  <span className="font-bold text-amber-300">Peringatan Keamanan Penting:</span>
                  <p className="text-slate-400 text-[11px] leading-relaxed">
                    Customer Support dan Developer TapDEX TIDAK PERNAH meminta Recovery Phrase, Private Key, atau Password dompet Anda. Jangan pernah membagikan kunci rahasia Anda kepada siapapun.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: MY TICKETS & LIVE CHAT THREAD */}
          {activeTab === 'my_tickets' && (
            <div className="space-y-4">
              {!selectedTicket ? (
                /* Ticket List */
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Tiket Bantuan Saya ({tickets.length})
                    </span>
                    <button
                      onClick={() => setActiveTab('new_ticket')}
                      className="text-xs text-[#00f0ff] hover:underline font-bold"
                    >
                      + Buat Tiket Baru
                    </button>
                  </div>

                  {tickets.length === 0 ? (
                    <div className="p-8 text-center bg-[#141b26] border border-[#212b3c] rounded-2xl space-y-2">
                      <MessageSquare className="w-8 h-8 text-slate-600 mx-auto" />
                      <p className="text-xs font-bold text-white">Belum Ada Riwayat Tiket</p>
                      <p className="text-[11px] text-slate-400">
                        Anda belum mengirimkan tiket bantuan ke Developer Control.
                      </p>
                      <button
                        onClick={() => setActiveTab('new_ticket')}
                        className="mt-2 px-4 py-2 bg-[#00f0ff] text-black font-extrabold text-xs rounded-xl shadow"
                      >
                        Kirim Tiket Sekarang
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
                        className="p-3.5 bg-[#141b26] hover:bg-[#1a2332] border border-[#212b3c] hover:border-[#00f0ff]/40 rounded-2xl cursor-pointer transition-all space-y-2"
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
                                ? 'bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/30'
                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            }`}
                          >
                            {ticket.status === 'resolved'
                              ? 'Selesai'
                              : ticket.status === 'in_progress'
                              ? 'Sedang Ditangani Dev'
                              : 'Menunggu Developer'}
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-400 line-clamp-1">
                          {ticket.messages[ticket.messages.length - 1]?.message || 'Tidak ada pesan.'}
                        </p>

                        <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-[#1e2837]">
                          <span>Kategori: {ticket.category.toUpperCase()}</span>
                          <span className="text-cyan-400 font-bold flex items-center gap-1">
                            <span>Buka Chat ({ticket.messages.length} pesan)</span>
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
                  <div className="flex items-center justify-between bg-[#141b26] p-3 rounded-2xl border border-[#212b3c]">
                    <div>
                      <button
                        onClick={() => setSelectedTicketId(null)}
                        className="text-xs text-[#00f0ff] hover:underline font-bold flex items-center gap-1"
                      >
                        ← Kembali ke Daftar Tiket
                      </button>
                      <h4 className="text-xs font-bold text-white mt-1">
                        [{selectedTicket.id}] {selectedTicket.subject}
                      </h4>
                    </div>

                    <button
                      onClick={() => handleOpenWhatsApp(`Halo CS, saya mau update terkait Tiket ${selectedTicket.id}`)}
                      className="px-2.5 py-1.5 bg-[#25D366]/20 hover:bg-[#25D366]/30 text-[#25D366] border border-[#25D366]/40 font-bold text-[11px] rounded-xl flex items-center gap-1 transition-all"
                    >
                      <PhoneCall className="w-3 h-3" />
                      <span>Bawa ke WA</span>
                    </button>
                  </div>

                  {/* Message History */}
                  <div className="space-y-3 max-h-72 overflow-y-auto p-2 bg-[#0c1017] rounded-2xl border border-[#1b2331]">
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
                                DEVELOPER RESMI
                              </span>
                            )}
                            <span>• {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          </div>

                          <div
                            className={`p-3 rounded-2xl max-w-[85%] text-xs leading-relaxed ${
                              isDev
                                ? 'bg-[#182333] border border-[#26374f] text-slate-200 rounded-tl-sm'
                                : 'bg-[#00f0ff] text-black font-medium rounded-tr-sm'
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
                      placeholder="Ketik balasan Anda ke Developer..."
                      value={replyText}
                      onChange={e => setReplyText(e.target.value)}
                      className="flex-1 bg-[#141b26] border border-[#212b3c] focus:border-[#00f0ff] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isReplying || !replyText.trim()}
                      className="px-4 py-2.5 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow flex items-center gap-1.5 transition-all disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Kirim</span>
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
