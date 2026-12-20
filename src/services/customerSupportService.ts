/**
 * Customer Support & Telegram Global 24/7 Service
 * Connects User Support Live Chat & Tickets directly with Admin Panel via
 * Server REST + SSE (/api/support/stream) and Firebase Firestore Real-Time Sync.
 */

import { CustomerSupportConfig, SupportTicket, SupportChatMessage } from '../types';
import {
  broadcastDeveloperControlGlobally,
  safeMergeSupportTickets
} from './globalDeveloperSyncService';
import {
  adminFetch,
  apiFetch,
  resolveApiUrl,
  isAdminSessionActiveSync,
  ADMIN_AUTH_CHANGED_EVENT
} from './adminAuthService';
import { getStoredAppLanguage } from './i18n';

export const STORAGE_CS_CONFIG_KEY = 'tapdex_customer_support_config_v2';
export const STORAGE_CS_TICKETS_KEY = 'tapdex_customer_support_tickets_v2';
export const CS_UPDATED_EVENT = 'tapdex_customer_support_updated';

export const DEFAULT_SUPPORT_CONFIG: CustomerSupportConfig = {
  telegramUsername: '@tapdex_official_support',
  telegramSupportUrl: 'https://t.me/tapdex_official_support',
  telegramChannelUrl: 'https://t.me/tapdex_announcements',
  supportAgentName: 'Global Customer Support & Dev Team',
  supportDefaultMessage: 'Halo tim support, saya membutuhkan bantuan terkait akun atau transaksi saya.',
  isOnline: true,
  workingHoursText: '24 Jam / 7 Hari Non-Stop (Global)',
  autoReplyGreeting:
    'Halo! Pesan Anda telah terhubung ke sistem Live Support 24/7 di Admin Panel. Tim support & developer akan segera merespons di ruang chat ini.',
  autoReplyGreetingEn:
    'Hello! Your inquiry is now connected to our 24/7 Live Support Desk in the Admin Panel. Our team will reply directly in this chat.',
  announcement:
    'Layanan Global Support 24 Jam Non-Stop — Live Chat terhubung langsung ke Admin Panel & Telegram resmi.',
  announcementEn:
    '24/7 Global Support Desk — Live Chat connected directly to Admin Panel & official Telegram.',
  whatsappNumber: '',
  updatedAt: 0
};

const DEFAULT_INITIAL_TICKETS: SupportTicket[] = [
  {
    id: 'CS-882109',
    userAddress: '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
    userName: 'AlphaTrader_01',
    userContact: '@alphatrader_id',
    category: 'presale',
    subject: 'Konfirmasi Jadwal Presale & Listing On-Chain',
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
        message: 'Halo Developer, kapan token hasil presale otomatis masuk dan bisa di-swap di pool DEX?',
        timestamp: Date.now() - 3600000 * 4
      },
      {
        id: 'msg-2',
        sender: 'developer',
        senderName: 'Tim Support 24/7',
        message: 'Halo! Jadwal presale & klaim dapat dipantau real-time melalui tab Presale. Jika butuh bantuan tambahan, balas langsung di sini.',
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
    subject: 'Bantuan Transaksi Swap Multi-Chain & Slippage',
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
        message: 'Halo min, rekomendasi slippage untuk swap token volatilitas tinggi di Arbitrum/Base berapa ya?',
        timestamp: Date.now() - 3600000 * 1
      }
    ]
  }
];

const emitCSUpdate = (detail: { type: 'config' | 'tickets' | 'sync'; config?: CustomerSupportConfig; tickets?: SupportTicket[]; source?: string }) => {
  try {
    window.dispatchEvent(new CustomEvent(CS_UPDATED_EVENT, { detail }));
  } catch {}
};

const applyIncomingConfig = (incoming: any, force = false): CustomerSupportConfig | null => {
  if (!incoming || typeof incoming !== 'object') return null;
  try {
    const rawCurrent = localStorage.getItem(STORAGE_CS_CONFIG_KEY);
    const current = rawCurrent ? JSON.parse(rawCurrent) : null;
    const incTs = Number(incoming.updatedAt || 0);
    const curTs = Number(current?.updatedAt || 0);
    if (!force && current && incTs > 0 && curTs > incTs) {
      return current;
    }
    const nextConfig: CustomerSupportConfig = {
      ...DEFAULT_SUPPORT_CONFIG,
      ...(current || {}),
      ...incoming,
      updatedAt: incTs || curTs || Date.now()
    };
    const nextJson = JSON.stringify(nextConfig);
    if (localStorage.getItem(STORAGE_CS_CONFIG_KEY) !== nextJson) {
      localStorage.setItem(STORAGE_CS_CONFIG_KEY, nextJson);
      emitCSUpdate({ type: 'config', config: nextConfig, source: 'server' });
    }
    return nextConfig;
  } catch {
    return null;
  }
};

const applyIncomingTickets = (incomingList: any[], replaceAll = false): SupportTicket[] => {
  if (!Array.isArray(incomingList)) return customerSupportService.getAllTickets();
  try {
    const rawCurrent = localStorage.getItem(STORAGE_CS_TICKETS_KEY);
    const currentList: SupportTicket[] = rawCurrent ? JSON.parse(rawCurrent) : [];
    const nextTickets = replaceAll
      ? incomingList
      : safeMergeSupportTickets(incomingList, Array.isArray(currentList) ? currentList : []);
    const nextJson = JSON.stringify(nextTickets);
    if (localStorage.getItem(STORAGE_CS_TICKETS_KEY) !== nextJson) {
      localStorage.setItem(STORAGE_CS_TICKETS_KEY, nextJson);
      emitCSUpdate({ type: 'tickets', tickets: nextTickets, source: 'server' });
    }
    return nextTickets;
  } catch {
    return incomingList;
  }
};

function getActiveWalletAddressForSupport(): string {
  if (typeof window === 'undefined') return '';
  try {
    const direct = localStorage.getItem('baserocky_active_wallet_address');
    if (direct && direct.trim().length >= 20) return direct.trim();
    const rawVault = localStorage.getItem('baserocky_vault_v2');
    if (rawVault) {
      const parsed = JSON.parse(rawVault);
      const firstAddr = parsed?.accounts?.[0]?.address;
      if (typeof firstAddr === 'string' && firstAddr.trim().length >= 20) {
        return firstAddr.trim();
      }
    }
  } catch {}
  return '';
}

const postJsonKeepAliveDetailed = async (
  url: string,
  method: 'POST' | 'PATCH' | 'DELETE',
  body?: any,
  useAdmin: boolean = false
): Promise<{ ok: boolean; status: number; data: any | null; error?: string }> => {
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 8000) : null;
    const fetcher = useAdmin ? adminFetch : apiFetch;
    const res = await fetcher(url, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: 'include',
      keepalive: true,
      cache: 'no-store',
      signal: controller ? controller.signal : undefined
    }).finally(() => {
      if (timeoutId) clearTimeout(timeoutId);
    });
    const parsed = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data: parsed,
        error: parsed?.error || `HTTP ${res.status}`
      };
    }
    return { ok: true, status: res.status, data: parsed };
  } catch (err: any) {
    return {
      ok: false,
      status: 0,
      data: null,
      error: err?.message || 'Koneksi ke server gagal'
    };
  }
};

const postJsonKeepAlive = async (
  url: string,
  method: 'POST' | 'PATCH' | 'DELETE',
  body?: any,
  useAdmin: boolean = false
): Promise<any | null> => {
  const result = await postJsonKeepAliveDetailed(url, method, body, useAdmin);
  return result.ok ? result.data : null;
};

export const customerSupportService = {
  /**
   * Pull latest support config & tickets directly from server REST endpoint
   */
  async syncFromServer(): Promise<{
    config: CustomerSupportConfig;
    tickets: SupportTicket[];
    serverTime: number;
    ok: boolean;
  }> {
    try {
      const isAdmin = isAdminSessionActiveSync();
      const addr = isAdmin ? '' : getActiveWalletAddressForSupport();
      const qs = new URLSearchParams({ _t: String(Date.now()) });
      if (!isAdmin && addr) {
        qs.set('address', addr);
      }
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutId = controller ? setTimeout(() => controller.abort(), 6000) : null;
      const fetcher = isAdmin ? adminFetch : apiFetch;
      const res = await fetcher(`/api/support?${qs.toString()}`, {
        cache: 'no-store',
        credentials: 'include',
        signal: controller ? controller.signal : undefined
      }).finally(() => {
        if (timeoutId) clearTimeout(timeoutId);
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.supportConfig) {
          applyIncomingConfig(data.supportConfig);
        }
        if ((isAdmin || addr) && Array.isArray(data?.supportTickets)) {
          applyIncomingTickets(data.supportTickets);
        }
        return {
          config: this.getConfig(),
          tickets: this.getAllTickets(),
          serverTime: Number(data?.serverTime || Date.now()),
          ok: true
        };
      }
    } catch {}
    return {
      config: this.getConfig(),
      tickets: this.getAllTickets(),
      serverTime: Date.now(),
      ok: false
    };
  },

  /**
   * Subscribe to real-time 24/7 live support stream via Server-Sent Events (/api/support/stream)
   * paired with resilient REST polling so Admin & Users stay synced even when proxies buffer SSE.
   */
  subscribeLiveSupportStream(onStatusChange?: (connected: boolean) => void): () => void {
    let closed = false;
    let sseConnected = false;
    let restHealthy = false;
    let eventSource: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let fallbackPollTimer: ReturnType<typeof setInterval> | null = null;

    const emitStatus = () => {
      if (!closed) {
        onStatusChange?.(sseConnected || restHealthy);
      }
    };

    const runRestSync = () => {
      if (closed) return;
      this.syncFromServer().then((result) => {
        if (closed) return;
        restHealthy = Boolean(result.ok);
        emitStatus();
      });
    };

    // Immediate REST fetch so UI has freshest state on mount
    runRestSync();

    const buildStreamUrl = () => {
      const path = isAdminSessionActiveSync()
        ? '/api/support/stream'
        : (() => {
            const addr = getActiveWalletAddressForSupport();
            return addr ? `/api/support/stream?address=${encodeURIComponent(addr)}` : '/api/support/stream';
          })();
      return resolveApiUrl(path);
    };

    const connectSSE = () => {
      if (closed || typeof EventSource === 'undefined') return;
      try {
        eventSource = new EventSource(buildStreamUrl(), { withCredentials: true });

        eventSource.addEventListener('init', (ev: MessageEvent) => {
          try {
            const payload = JSON.parse(ev.data);
            if (payload?.supportConfig) applyIncomingConfig(payload.supportConfig);
            if ((isAdminSessionActiveSync() || getActiveWalletAddressForSupport()) && Array.isArray(payload?.supportTickets)) {
              applyIncomingTickets(payload.supportTickets);
            }
            sseConnected = true;
            emitStatus();
          } catch {}
        });

        eventSource.addEventListener('support_config', (ev: MessageEvent) => {
          try {
            const payload = JSON.parse(ev.data);
            if (payload?.supportConfig) applyIncomingConfig(payload.supportConfig, true);
          } catch {}
        });

        eventSource.addEventListener('support_tickets', (ev: MessageEvent) => {
          try {
            const payload = JSON.parse(ev.data);
            if ((isAdminSessionActiveSync() || getActiveWalletAddressForSupport()) && Array.isArray(payload?.supportTickets)) {
              const isDeletion = payload.deleted === true;
              applyIncomingTickets(payload.supportTickets, isDeletion);
            }
          } catch {}
        });

        eventSource.onopen = () => {
          sseConnected = true;
          emitStatus();
        };

        eventSource.onerror = () => {
          sseConnected = false;
          emitStatus();
          if (eventSource) {
            eventSource.close();
            eventSource = null;
          }
          if (!closed) {
            if (reconnectTimer) clearTimeout(reconnectTimer);
            reconnectTimer = setTimeout(connectSSE, 4500);
          }
        };
      } catch {
        sseConnected = false;
        emitStatus();
      }
    };

    const handleReconnect = () => {
      if (closed) return;
      sseConnected = false;
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }
      runRestSync();
      connectSSE();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener(ADMIN_AUTH_CHANGED_EVENT, handleReconnect);
      window.addEventListener('baserocky-active-wallet-changed', handleReconnect);
    }

    connectSSE();

    // Resilient background sync every 5s when visible (keeps messages & replies real-time even if SSE is buffered or cookie-less)
    fallbackPollTimer = setInterval(() => {
      if (!closed && typeof document !== 'undefined' && document.visibilityState === 'visible') {
        runRestSync();
      }
    }, 5000);

    return () => {
      closed = true;
      if (typeof window !== 'undefined') {
        window.removeEventListener(ADMIN_AUTH_CHANGED_EVENT, handleReconnect);
        window.removeEventListener('baserocky-active-wallet-changed', handleReconnect);
      }
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (fallbackPollTimer) clearInterval(fallbackPollTimer);
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }
    };
  },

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
   * Save Customer Support configuration (called from Admin Panel)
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
      emitCSUpdate({ type: 'config', config: updated, source: 'local' });

      // Dedicated real-time server endpoint + global Firestore broadcast
      postJsonKeepAlive('/api/support/config', 'POST', { supportConfig: updated }, true);
      if (isAdminSessionActiveSync()) {
        broadcastDeveloperControlGlobally({
          supportConfig: updated
        }).catch(() => {});
      }
    } catch (e) {
      console.warn('[CS Service] Error saving config:', e);
    }

    return updated;
  },

  /**
   * Get all support tickets (used by Admin Panel)
   */
  getAllTickets(): SupportTicket[] {
    try {
      const stored = localStorage.getItem(STORAGE_CS_TICKETS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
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
    return all.filter(t => (t.userAddress || '').toLowerCase() === cleanAddr);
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

    const isEn = params.language === 'en';
    const autoGreeting = isEn
      ? (config.autoReplyGreetingEn || config.autoReplyGreeting)
      : (config.autoReplyGreeting || config.autoReplyGreetingEn);

    if (autoGreeting) {
      messages.push({
        id: `msg_${now + 300}_dev`,
        sender: 'developer',
        senderName: config.supportAgentName || 'Support Desk 24/7',
        message: autoGreeting,
        timestamp: now + 300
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
    try {
      localStorage.setItem(STORAGE_CS_TICKETS_KEY, JSON.stringify(updated));
      emitCSUpdate({ type: 'tickets', tickets: updated, source: 'local' });
    } catch {}

    postJsonKeepAlive('/api/support/tickets', 'POST', { ticket: newTicket });

    return newTicket;
  },

  /**
   * Developer/Admin or User replies to an existing ticket in real time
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
      senderName: senderName || (sender === 'developer' ? 'Tim Support 24/7' : 'User'),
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

    const nextAll = [...all];
    nextAll[idx] = updatedTicket;
    try {
      localStorage.setItem(STORAGE_CS_TICKETS_KEY, JSON.stringify(nextAll));
      emitCSUpdate({ type: 'tickets', tickets: nextAll, source: 'local' });
    } catch {}

    postJsonKeepAliveDetailed(`/api/support/tickets/${encodeURIComponent(ticketId)}/reply`, 'POST', {
      messageObj: newMsg,
      sender,
      senderName: newMsg.senderName,
      message: newMsg.message
    }, sender === 'developer').then((result) => {
      if (result.ok && Array.isArray(result.data?.supportTickets)) {
        applyIncomingTickets(result.data.supportTickets);
      }
    });

    if (sender === 'developer' && isAdminSessionActiveSync()) {
      broadcastDeveloperControlGlobally({
        supportTickets: nextAll
      }).catch(() => {});
    }

    return updatedTicket;
  },

  /**
   * Server-verified reply helper so Admin/User UI gets real delivery confirmation
   */
  async addReplyAsync(
    ticketId: string,
    message: string,
    sender: 'user' | 'developer',
    senderName?: string
  ): Promise<{ ticket: SupportTicket | null; synced: boolean; status: number; error?: string }> {
    const all = this.getAllTickets();
    const idx = all.findIndex(t => t.id === ticketId);
    if (idx === -1) {
      return { ticket: null, synced: false, status: 404, error: 'Tiket tidak ditemukan.' };
    }

    const ticket = all[idx];
    const now = Date.now();
    const newMsg: SupportChatMessage = {
      id: `msg_${now}_${sender}`,
      sender,
      senderName: senderName || (sender === 'developer' ? 'Tim Support 24/7' : 'User'),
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

    const nextAll = [...all];
    nextAll[idx] = updatedTicket;
    try {
      localStorage.setItem(STORAGE_CS_TICKETS_KEY, JSON.stringify(nextAll));
      emitCSUpdate({ type: 'tickets', tickets: nextAll, source: 'local' });
    } catch {}

    const result = await postJsonKeepAliveDetailed(
      `/api/support/tickets/${encodeURIComponent(ticketId)}/reply`,
      'POST',
      {
        messageObj: newMsg,
        sender,
        senderName: newMsg.senderName,
        message: newMsg.message
      },
      sender === 'developer'
    );

    if (result.ok && Array.isArray(result.data?.supportTickets)) {
      applyIncomingTickets(result.data.supportTickets);
    }

    if (result.ok && sender === 'developer' && isAdminSessionActiveSync()) {
      broadcastDeveloperControlGlobally({
        supportTickets: this.getAllTickets()
      }).catch(() => {});
    }

    return {
      ticket: updatedTicket,
      synced: result.ok,
      status: result.status,
      error: result.error
    };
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

    const nextAll = [...all];
    nextAll[idx] = updatedTicket;
    try {
      localStorage.setItem(STORAGE_CS_TICKETS_KEY, JSON.stringify(nextAll));
      emitCSUpdate({ type: 'tickets', tickets: nextAll, source: 'local' });
    } catch {}

    postJsonKeepAlive(`/api/support/tickets/${encodeURIComponent(ticketId)}`, 'PATCH', { status }, true);
    if (isAdminSessionActiveSync()) {
      broadcastDeveloperControlGlobally({
        supportTickets: nextAll
      }).catch(() => {});
    }

    return updatedTicket;
  },

  /**
   * Mark ticket as read by Admin
   */
  markAsReadByAdmin(ticketId: string): void {
    const all = this.getAllTickets();
    const idx = all.findIndex(t => t.id === ticketId);
    if (idx >= 0 && all[idx].unreadByAdmin) {
      const nextAll = [...all];
      nextAll[idx] = { ...nextAll[idx], unreadByAdmin: false };
      try {
        localStorage.setItem(STORAGE_CS_TICKETS_KEY, JSON.stringify(nextAll));
        emitCSUpdate({ type: 'tickets', tickets: nextAll, source: 'local' });
      } catch {}
      postJsonKeepAlive(`/api/support/tickets/${encodeURIComponent(ticketId)}`, 'PATCH', { unreadByAdmin: false }, true);
      if (isAdminSessionActiveSync()) {
        broadcastDeveloperControlGlobally({ supportTickets: nextAll }).catch(() => {});
      }
    }
  },

  /**
   * Mark ticket as read by User
   */
  markAsReadByUser(ticketId: string): void {
    const all = this.getAllTickets();
    const idx = all.findIndex(t => t.id === ticketId);
    if (idx >= 0 && all[idx].unreadByUser) {
      const nextAll = [...all];
      nextAll[idx] = { ...nextAll[idx], unreadByUser: false };
      try {
        localStorage.setItem(STORAGE_CS_TICKETS_KEY, JSON.stringify(nextAll));
        emitCSUpdate({ type: 'tickets', tickets: nextAll, source: 'local' });
      } catch {}
      postJsonKeepAlive(`/api/support/tickets/${encodeURIComponent(ticketId)}`, 'PATCH', { unreadByUser: false });
    }
  },

  /**
   * Delete a ticket
   */
  deleteTicket(ticketId: string): boolean {
    const all = this.getAllTickets();
    const filtered = all.filter(t => t.id !== ticketId);
    if (filtered.length !== all.length) {
      try {
        localStorage.setItem(STORAGE_CS_TICKETS_KEY, JSON.stringify(filtered));
        emitCSUpdate({ type: 'tickets', tickets: filtered, source: 'local' });
      } catch {}
      postJsonKeepAlive(`/api/support/tickets/${encodeURIComponent(ticketId)}`, 'DELETE', undefined, true);
      if (isAdminSessionActiveSync()) {
        broadcastDeveloperControlGlobally({
          supportTickets: filtered
        }).catch(() => {});
      }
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
    clean = clean.replace(/^https?:\/\/t\.me\//i, '');
    clean = clean.replace(/^t\.me\//i, '');
    clean = clean.replace(/^@/, '');
    clean = clean.split('?')[0].split('/')[0];
    return clean.trim() || 'tapdex_official_support';
  },

  /**
   * Generate official Telegram direct chat link (with optional prefilled message)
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
    const base = `https://t.me/${handle}`;
    if (params?.customMessage) {
      const lines = [params.customMessage];
      if (params.ticketId) lines.push(`Ticket: ${params.ticketId}`);
      if (params.category) lines.push(`Category: ${params.category.toUpperCase()}`);
      if (params.userAddress) lines.push(`Wallet: ${params.userAddress}`);
      return `${base}?text=${encodeURIComponent(lines.join('\n'))}`;
    }
    return base;
  },

  /**
   * Clean phone number and generate WhatsApp link if configured
   */
  buildWhatsAppUrl(params?: {
    customNumber?: string;
    customMessage?: string;
    userAddress?: string;
    ticketId?: string;
    category?: string;
  }): string {
    const config = this.getConfig();
    const rawNumber = params?.customNumber || config.whatsappNumber || '';
    let cleanNumber = rawNumber.replace(/[^0-9]/g, '');
    if (cleanNumber.startsWith('08')) {
      cleanNumber = '62' + cleanNumber.slice(1);
    }

    const isId = getStoredAppLanguage() === 'id';
    let message =
      params?.customMessage ||
      config.supportDefaultMessage ||
      (isId ? 'Halo tim support, saya butuh bantuan.' : 'Hello support team, I need assistance.');
    const metadataLines: string[] = [];
    if (params?.ticketId) metadataLines.push(`${isId ? 'ID Tiket' : 'Ticket ID'}: ${params.ticketId}`);
    if (params?.category) metadataLines.push(`${isId ? 'Kategori' : 'Category'}: ${params.category.toUpperCase()}`);
    if (params?.userAddress) metadataLines.push(`${isId ? 'Alamat Dompet' : 'Wallet Address'}: ${params.userAddress}`);

    if (metadataLines.length > 0) {
      message = `${message}\n\n---\n${metadataLines.join('\n')}`;
    }

    return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`;
  },

  /**
   * Save tickets array locally and broadcast updates globally
   */
  saveTicketsToStorage(tickets: SupportTicket[]): void {
    try {
      localStorage.setItem(STORAGE_CS_TICKETS_KEY, JSON.stringify(tickets));
      emitCSUpdate({ type: 'tickets', tickets, source: 'local' });
      if (isAdminSessionActiveSync()) {
        broadcastDeveloperControlGlobally({
          supportTickets: tickets
        }).catch(() => {});
      }
    } catch (e) {
      console.warn('[CS Service] Error persisting tickets:', e);
    }
  }
};
