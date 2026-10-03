/**
 * Customer Support & Telegram Service for TapDEX
 * Connects User Support Tickets directly with Developer Control (Admin Panel) & Official Telegram CS
 */

import { CustomerSupportConfig, SupportTicket, SupportChatMessage } from '../types';
import { broadcastDeveloperControlGlobally } from './globalDeveloperSyncService';

export const STORAGE_CS_CONFIG_KEY = 'tapdex_customer_support_config_v2';
export const STORAGE_CS_TICKETS_KEY = 'tapdex_customer_support_tickets_v2';
export const CS_UPDATED_EVENT = 'tapdex_customer_support_updated';

// Default configuration for Official Customer Support & Telegram
export const DEFAULT_SUPPORT_CONFIG: CustomerSupportConfig = {
  telegramUsername: '@tapdex_official_support',
  telegramSupportUrl: 'https://t.me/tapdex_official_support',
  telegramChannelUrl: 'https://t.me/tapdex_announcements',
  supportAgentName: 'TapDEX Official Support & Dev Team',
  supportDefaultMessage: 'Halo CS TapDEX, saya membutuhkan bantuan terkait aplikasi / transaksi saya.',
  isOnline: true,
  workingHoursText: 'Online 24/7 (Non-stop Developer Support)',
  autoReplyGreeting: 'Halo! Tiket Anda telah diteruskan langsung ke Developer Control. Tim Developer akan segera memeriksa & merespons di ruang chat ini atau via Telegram.',
  autoReplyGreetingEn: 'Hello! Your ticket has been forwarded directly to Developer Control. The Developer Team will review & reply in this chat room or via Telegram.',
  announcement: 'Layanan Customer Support & Live Chat Developer aktif 24 jam untuk membantu kendala swap, presale, p2p, dan saldo dompet.',
  announcementEn: '24/7 Customer Support & Live Developer Chat is active for assistance with swaps, presale, P2P, and wallet balance.',
  whatsappNumber: '+6281289001234',
  updatedAt: Date.now()
};

// Initial sample tickets if storage is pristine
const DEFAULT_INITIAL_TICKETS: SupportTicket[] = [
  {
    id: 'CS-882109',
    userAddress: '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
    userName: 'AlphaTrader_01',
    userContact: '@alphatrader_id',
    category: 'presale',
    subject: 'Konfirmasi Waktu Presale Koin & Jadwal Listing On-Chain',
    status: 'in_progress',
    priority: 'high',
    createdAt: Date.now() - 3600000 * 4,
    updatedAt: Date.now() - 3600000 * 2,
    unreadByAdmin: false,
    unreadByUser: false,
    messages: [
      {
        id: 'msg-1',
        sender: 'user',
        senderName: 'AlphaTrader_01',
        message: 'Halo Developer, apakah waktu presale koin bisa diperpanjang atau diatur jam selesainya? Kapan koin akan otomatis listing ke DEX Pool?',
        timestamp: Date.now() - 3600000 * 4
      },
      {
        id: 'msg-2',
        sender: 'developer',
        senderName: 'Lead Developer TapDEX',
        message: 'Halo! Fitur pengaturan waktu presale (Waktu Mulai, Selesai, dan Countdown) kini sudah bisa diatur langsung di Developer Control -> Tab Presale. Anda bisa menyesuaikan jadwal kapan saja.',
        timestamp: Date.now() - 3600000 * 2
      }
    ]
  },
  {
    id: 'CS-441203',
    userAddress: '0x71C88039670748293117e2736b4EEb8296317765',
    userName: 'Budi_Crypto',
    userContact: '@budicrypto99',
    category: 'swap',
    subject: 'Pertanyaan Transaksi Swap & Slippage Proteksi',
    status: 'open',
    priority: 'medium',
    createdAt: Date.now() - 3600000 * 1,
    updatedAt: Date.now() - 3600000 * 1,
    unreadByAdmin: true,
    unreadByUser: false,
    messages: [
      {
        id: 'msg-3',
        sender: 'user',
        senderName: 'Budi_Crypto',
        message: 'Selamat siang min, mau tanya slippage toleransi maksimal di router Camelot Arbitrum berapa ya biar swap tidak gagal waktu market volatil?',
        timestamp: Date.now() - 3600000 * 1
      }
    ]
  }
];

export const customerSupportService = {
  /**
   * Get current Customer Support configuration
   */
  getConfig(): CustomerSupportConfig {
    try {
      const stored = localStorage.getItem(STORAGE_CS_CONFIG_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        return { ...DEFAULT_SUPPORT_CONFIG, ...parsed };
      }
    } catch (e) {
      console.warn('[CS Service] Error loading config:', e);
    }
    return DEFAULT_SUPPORT_CONFIG;
  },

  /**
   * Save Customer Support configuration (called from Developer Control)
   */
  saveConfig(partial: Partial<CustomerSupportConfig>): CustomerSupportConfig {
    const current = this.getConfig();
    const updated: CustomerSupportConfig = {
      ...current,
      ...partial,
      updatedAt: Date.now()
    };

    try {
      localStorage.setItem(STORAGE_CS_CONFIG_KEY, JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent(CS_UPDATED_EVENT, { detail: { type: 'config', config: updated } }));
      // Sync globally
      broadcastDeveloperControlGlobally({
        supportConfig: updated
      } as any).catch(() => {});
    } catch (e) {
      console.warn('[CS Service] Error saving config:', e);
    }

    return updated;
  },

  /**
   * Get all support tickets (used by Developer Control)
   */
  getAllTickets(): SupportTicket[] {
    try {
      const stored = localStorage.getItem(STORAGE_CS_TICKETS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
      // Initialize with default sample tickets
      localStorage.setItem(STORAGE_CS_TICKETS_KEY, JSON.stringify(DEFAULT_INITIAL_TICKETS));
      return DEFAULT_INITIAL_TICKETS;
    } catch (e) {
      console.warn('[CS Service] Error loading tickets:', e);
      return DEFAULT_INITIAL_TICKETS;
    }
  },

  /**
   * Get support tickets for a specific user wallet
   */
  getUserTickets(userAddress?: string): SupportTicket[] {
    const all = this.getAllTickets();
    if (!userAddress) return all;
    const cleanAddr = userAddress.toLowerCase();
    return all.filter(t => t.userAddress.toLowerCase() === cleanAddr);
  },

  /**
   * Create a new support ticket (called from User Customer Support modal)
   */
  createTicket(params: {
    userAddress: string;
    userName?: string;
    userContact?: string;
    category: SupportTicket['category'];
    subject: string;
    initialMessage: string;
    language?: 'id' | 'en';
  }): SupportTicket {
    const all = this.getAllTickets();
    const ticketId = `CS-${Math.floor(100000 + Math.random() * 900000)}`;
    const now = Date.now();
    const config = this.getConfig();

    const userMsg: SupportChatMessage = {
      id: `msg_${now}_user`,
      sender: 'user',
      senderName: params.userName || `User (${params.userAddress.slice(0, 6)}...)`,
      message: params.initialMessage,
      timestamp: now
    };

    const messages: SupportChatMessage[] = [userMsg];

    // Optional automated greeting response from developer bot (bilingual support)
    const isEn = params.language === 'en';
    const autoGreeting = isEn
      ? (config.autoReplyGreetingEn || config.autoReplyGreeting)
      : (config.autoReplyGreeting || config.autoReplyGreetingEn);

    if (autoGreeting) {
      messages.push({
        id: `msg_${now + 500}_dev`,
        sender: 'developer',
        senderName: config.supportAgentName || config.whatsappAgentName || 'TapDEX Support Bot',
        message: autoGreeting,
        timestamp: now + 500
      });
    }

    const newTicket: SupportTicket = {
      id: ticketId,
      userAddress: params.userAddress,
      userName: params.userName,
      userContact: params.userContact,
      category: params.category,
      subject: params.subject,
      status: 'open',
      priority: 'high',
      createdAt: now,
      updatedAt: now,
      messages,
      unreadByAdmin: true,
      unreadByUser: false
    };

    const updated = [newTicket, ...all];
    this.saveTicketsToStorage(updated);

    return newTicket;
  },

  /**
   * Developer or User replies to an existing ticket
   */
  addReply(
    ticketId: string,
    message: string,
    sender: 'user' | 'developer',
    senderName?: string
  ): SupportTicket | null {
    const all = this.getAllTickets();
    const idx = all.findIndex(t => t.id === ticketId);
    if (idx === -1) return null;

    const ticket = all[idx];
    const now = Date.now();
    const newMsg: SupportChatMessage = {
      id: `msg_${now}_${sender}`,
      sender,
      senderName: senderName || (sender === 'developer' ? 'Lead Developer TapDEX' : 'User'),
      message: message.trim(),
      timestamp: now
    };

    const updatedTicket: SupportTicket = {
      ...ticket,
      updatedAt: now,
      status: sender === 'developer' ? (ticket.status === 'open' ? 'in_progress' : ticket.status) : ticket.status,
      unreadByAdmin: sender === 'user',
      unreadByUser: sender === 'developer',
      messages: [...ticket.messages, newMsg]
    };

    all[idx] = updatedTicket;
    this.saveTicketsToStorage(all);

    return updatedTicket;
  },

  /**
   * Update status of a ticket (Open, In Progress, Resolved, Closed)
   */
  updateTicketStatus(ticketId: string, status: SupportTicket['status']): SupportTicket | null {
    const all = this.getAllTickets();
    const idx = all.findIndex(t => t.id === ticketId);
    if (idx === -1) return null;

    const updatedTicket: SupportTicket = {
      ...all[idx],
      status,
      updatedAt: Date.now()
    };

    all[idx] = updatedTicket;
    this.saveTicketsToStorage(all);

    return updatedTicket;
  },

  /**
   * Mark ticket as read by Admin
   */
  markAsReadByAdmin(ticketId: string): void {
    const all = this.getAllTickets();
    const idx = all.findIndex(t => t.id === ticketId);
    if (idx >= 0 && all[idx].unreadByAdmin) {
      all[idx] = { ...all[idx], unreadByAdmin: false };
      this.saveTicketsToStorage(all);
    }
  },

  /**
   * Mark ticket as read by User
   */
  markAsReadByUser(ticketId: string): void {
    const all = this.getAllTickets();
    const idx = all.findIndex(t => t.id === ticketId);
    if (idx >= 0 && all[idx].unreadByUser) {
      all[idx] = { ...all[idx], unreadByUser: false };
      this.saveTicketsToStorage(all);
    }
  },

  /**
   * Delete a ticket
   */
  deleteTicket(ticketId: string): boolean {
    const all = this.getAllTickets();
    const filtered = all.filter(t => t.id !== ticketId);
    if (filtered.length !== all.length) {
      this.saveTicketsToStorage(filtered);
      return true;
    }
    return false;
  },

  /**
   * Clean Telegram username or URL to standard handle
   */
  cleanTelegramUsername(input?: string): string {
    if (!input) return 'tapdex_official_support';
    let clean = input.trim();
    // Remove https://t.me/ or t.me/
    clean = clean.replace(/^https?:\/\/t\.me\//i, '');
    clean = clean.replace(/^t\.me\//i, '');
    // Remove leading @
    clean = clean.replace(/^@/, '');
    // Strip query parameters
    clean = clean.split('?')[0].split('/')[0];
    return clean.trim() || 'tapdex_official_support';
  },

  /**
   * Generate official Telegram direct chat link
   */
  buildTelegramUrl(params?: {
    customUsername?: string;
    customMessage?: string;
    userAddress?: string;
    ticketId?: string;
    category?: string;
  }): string {
    const config = this.getConfig();
    const handle = this.cleanTelegramUsername(params?.customUsername || config.telegramUsername);
    return `https://t.me/${handle}`;
  },

  /**
   * Clean WhatsApp phone number and generate official WhatsApp chat link
   */
  buildWhatsAppUrl(params?: {
    customNumber?: string;
    customMessage?: string;
    userAddress?: string;
    ticketId?: string;
    category?: string;
  }): string {
    const config = this.getConfig();
    const rawNumber = params?.customNumber || config.whatsappNumber || '6281289001234';
    // Remove non-digit characters except leading
    let cleanNumber = rawNumber.replace(/[^0-9]/g, '');
    // If starts with '08', convert to '628' (Indonesian standard)
    if (cleanNumber.startsWith('08')) {
      cleanNumber = '62' + cleanNumber.slice(1);
    }

    let message = params?.customMessage || config.whatsappDefaultMessage || 'Halo CS TapDEX, saya butuh bantuan.';
    
    // Add metadata for swift CS support
    const metadataLines: string[] = [];
    if (params?.ticketId) {
      metadataLines.push(`ID Tiket: ${params.ticketId}`);
    }
    if (params?.category) {
      metadataLines.push(`Kategori: ${params.category.toUpperCase()}`);
    }
    if (params?.userAddress) {
      metadataLines.push(`Alamat Dompet: ${params.userAddress}`);
    }

    if (metadataLines.length > 0) {
      message = `${message}\n\n---\n*Info Akun TapDEX:*\n${metadataLines.join('\n')}`;
    }

    return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`;
  },

  /**
   * Save tickets array and broadcast updates
   */
  saveTicketsToStorage(tickets: SupportTicket[]): void {
    try {
      localStorage.setItem(STORAGE_CS_TICKETS_KEY, JSON.stringify(tickets));
      window.dispatchEvent(new CustomEvent(CS_UPDATED_EVENT, { detail: { type: 'tickets', tickets } }));
      broadcastDeveloperControlGlobally({
        supportTickets: tickets
      } as any).catch(() => {});
    } catch (e) {
      console.warn('[CS Service] Error persisting tickets:', e);
    }
  }
};
