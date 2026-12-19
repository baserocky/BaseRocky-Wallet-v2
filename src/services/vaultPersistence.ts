import { ethers } from 'ethers';
import {
  Contact,
  EncryptedVault,
  FuturesPosition,
  TransactionRecord,
  WalletSettings
} from '../types';
import { resolveApiUrl } from './adminAuthService';

const IDB_NAME = 'baserocky_durable_vault_db';
const IDB_VERSION = 1;
const STORE_KV = 'kv';
const STORE_KEYS = 'keys';

const KEY_SESSION_WRAP = 'baserocky_session_wrap_key';
const KEY_UNLOCK_SESSION = 'unlock_session_v1';
const KEY_EXPLICIT_LOCK = 'explicit_locked_v1';
const KEY_VAULT_BACKUP = 'encrypted_vault_v2';
const KEY_ACTIVE_ACCOUNT = 'active_account_id_v1';
const KEY_TRANSACTIONS = 'transactions_v2';
const KEY_FUTURES_POSITIONS = 'futures_positions_v1';
const KEY_SETTINGS = 'settings_v2';
const KEY_CONTACTS = 'contacts_v2';
const KEY_CUSTOM_TOKENS = 'custom_tokens_v2';
const KEY_CUSTOM_FUTURES_PAIRS = 'custom_futures_pairs_v1';
const KEY_DELETED_FUTURES_PAIRS = 'deleted_futures_pairs_v1';
const KEY_ACCOUNT_BALANCES = 'account_balances_v1';

const LS_EXPLICIT_LOCK = 'baserocky_explicit_lock_v1';
const SS_UNLOCK_SESSION = 'baserocky_wrapped_unlock_v1';

interface WrappedUnlockSession {
  iv: string;
  ciphertext: string;
  mac?: string;
  expiresAt: number;
  unlockedAt: number;
  vaultFingerprint: string;
}

export interface RestoredDurableWalletState {
  encryptedVault: EncryptedVault | null;
  activeAccountId?: string;
  transactions?: TransactionRecord[];
  futuresPositions?: FuturesPosition[];
  settings?: Partial<WalletSettings>;
  contacts?: Contact[];
  accountBalances?: Record<string, any>;
  customTokens?: any[];
  customFuturesPairs?: any[];
  deletedFuturesPairs?: string[];
  restoredFrom?: 'localStorage' | 'indexedDB' | 'server';
}

function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBuffer(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getVaultFingerprint(vault: EncryptedVault | null): string {
  if (!vault) return '';
  const firstAddr = (vault.accounts?.[0]?.address || '').toLowerCase();
  return `${vault.version || 2}:${(vault.salt || '').slice(0, 12)}:${firstAddr}`;
}

function openDurableDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(STORE_KEYS)) {
          db.createObjectStore(STORE_KEYS, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbRead<T = any>(storeName: string, key: string): Promise<T | null> {
  const db = await openDurableDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => {
        const rec = req.result;
        resolve(rec && rec.value !== undefined ? (rec.value as T) : null);
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => { try { db.close(); } catch {} };
      tx.onerror = () => { try { db.close(); } catch {} };
    } catch {
      try { db.close(); } catch {}
      resolve(null);
    }
  });
}

async function idbWrite(storeName: string, key: string, value: any): Promise<boolean> {
  const db = await openDurableDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.put({ key, value, updatedAt: Date.now() });
      tx.oncomplete = () => {
        try { db.close(); } catch {}
        resolve(true);
      };
      tx.onerror = () => {
        try { db.close(); } catch {}
        resolve(false);
      };
    } catch {
      try { db.close(); } catch {}
      resolve(false);
    }
  });
}

async function idbDelete(storeName: string, key: string): Promise<void> {
  const db = await openDurableDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => { try { db.close(); } catch {} resolve(); };
      tx.onerror = () => { try { db.close(); } catch {} resolve(); };
    } catch {
      try { db.close(); } catch {}
      resolve();
    }
  });
}

export async function requestDurableOriginStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined') return false;
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      const already = typeof navigator.storage.persisted === 'function'
        ? await navigator.storage.persisted().catch(() => false)
        : false;
      if (already) return true;
      return await navigator.storage.persist().catch(() => false);
    }
  } catch {}
  return false;
}

type StoredWrapMaterial =
  | { kind: 'subtle'; key: CryptoKey }
  | { kind: 'hmac_fallback'; keyB64: string };

async function getOrCreateSessionWrapKey(): Promise<StoredWrapMaterial | null> {
  const existing = await idbRead<StoredWrapMaterial>(STORE_KEYS, KEY_SESSION_WRAP);
  if (existing && (existing.kind === 'subtle' || existing.kind === 'hmac_fallback')) {
    return existing;
  }

  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const cryptoKey = await window.crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        false, // non-extractable
        ['encrypt', 'decrypt']
      );
      const material: StoredWrapMaterial = { kind: 'subtle', key: cryptoKey };
      await idbWrite(STORE_KEYS, KEY_SESSION_WRAP, material);
      return material;
    } catch {}
  }

  // Fallback for non-HTTPS contexts where SubtleCrypto is disabled
  try {
    const rawHex = ethers.hexlify(ethers.randomBytes(32));
    const material: StoredWrapMaterial = {
      kind: 'hmac_fallback',
      keyB64: bufferToBase64(ethers.getBytes(rawHex))
    };
    await idbWrite(STORE_KEYS, KEY_SESSION_WRAP, material);
    return material;
  } catch {
    return null;
  }
}

function xorKeystream(data: Uint8Array, keyBytes: Uint8Array, iv: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length);
  let blockIndex = 0;
  let block: Uint8Array = new Uint8Array(0);
  let pos = 0;
  for (let i = 0; i < data.length; i++) {
    if (pos >= block.length) {
      const input = new Uint8Array(iv.length + 4);
      input.set(iv, 0);
      input[iv.length] = (blockIndex >> 24) & 0xff;
      input[iv.length + 1] = (blockIndex >> 16) & 0xff;
      input[iv.length + 2] = (blockIndex >> 8) & 0xff;
      input[iv.length + 3] = blockIndex & 0xff;
      blockIndex++;
      block = ethers.getBytes(ethers.sha256(ethers.concat([keyBytes, input])));
      pos = 0;
    }
    out[i] = data[i] ^ block[pos];
    pos++;
  }
  return out;
}

export async function persistUnlockSession(
  pin: string,
  vault: EncryptedVault,
  autoLockMinutes: number = 5
): Promise<void> {
  if (!pin || !vault) return;
  try {
    localStorage.removeItem(LS_EXPLICIT_LOCK);
  } catch {}
  await idbWrite(STORE_KV, KEY_EXPLICIT_LOCK, false);

  const wrapMaterial = await getOrCreateSessionWrapKey();
  if (!wrapMaterial) return;

  const now = Date.now();
  // Honor user's configured auto-lock timeout when enabled
  const ttlMs = autoLockMinutes <= 0
    ? 30 * 24 * 60 * 60 * 1000
    : Math.max(1, Math.min(1440, autoLockMinutes)) * 60 * 1000;
  const expiresAt = now + ttlMs;
  const payload = JSON.stringify({ pin, unlockedAt: now, expiresAt });
  const encoded = new TextEncoder().encode(payload);
  const iv = new Uint8Array(12);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(iv);
  } else {
    iv.set(ethers.getBytes(ethers.randomBytes(12)));
  }

  let ciphertextB64 = '';
  let macB64: string | undefined;
  if (wrapMaterial.kind === 'subtle' && typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const cipherBuf = await window.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        wrapMaterial.key,
        encoded
      );
      ciphertextB64 = bufferToBase64(cipherBuf);
    } catch {
      return;
    }
  } else if (wrapMaterial.kind === 'hmac_fallback') {
    const keyBytes = base64ToBuffer(wrapMaterial.keyB64);
    const encKey = ethers.getBytes(ethers.computeHmac('sha256', keyBytes, ethers.toUtf8Bytes('baserocky:sess:enc:v2')));
    const macKey = ethers.getBytes(ethers.computeHmac('sha256', keyBytes, ethers.toUtf8Bytes('baserocky:sess:mac:v2')));
    const cipherBytes = xorKeystream(encoded, encKey, iv);
    const macBytes = ethers.getBytes(ethers.computeHmac('sha256', macKey, ethers.getBytes(ethers.concat([iv, cipherBytes]))));
    ciphertextB64 = bufferToBase64(cipherBytes);
    macB64 = bufferToBase64(macBytes);
  } else {
    return;
  }

  const sessionObj: WrappedUnlockSession = {
    iv: bufferToBase64(iv),
    ciphertext: ciphertextB64,
    ...(macB64 ? { mac: macB64 } : {}),
    unlockedAt: now,
    expiresAt,
    vaultFingerprint: getVaultFingerprint(vault)
  };

  await idbWrite(STORE_KV, KEY_UNLOCK_SESSION, sessionObj);
  try {
    sessionStorage.setItem(SS_UNLOCK_SESSION, JSON.stringify(sessionObj));
  } catch {}
}

export async function restoreUnlockSessionPin(vault: EncryptedVault): Promise<string | null> {
  if (!vault) return null;
  try {
    if (localStorage.getItem(LS_EXPLICIT_LOCK) === '1') return null;
  } catch {}
  const explicitIdb = await idbRead<boolean>(STORE_KV, KEY_EXPLICIT_LOCK);
  if (explicitIdb === true) return null;

  let sessionObj = await idbRead<WrappedUnlockSession>(STORE_KV, KEY_UNLOCK_SESSION);
  if (!sessionObj) {
    try {
      const rawSs = sessionStorage.getItem(SS_UNLOCK_SESSION);
      if (rawSs) sessionObj = JSON.parse(rawSs);
    } catch {}
  }
  if (!sessionObj || !sessionObj.ciphertext || !sessionObj.iv) return null;
  if (Date.now() > Number(sessionObj.expiresAt || 0)) return null;

  const expectedFp = getVaultFingerprint(vault);
  if (sessionObj.vaultFingerprint && expectedFp && sessionObj.vaultFingerprint !== expectedFp) {
    return null;
  }

  const wrapMaterial = await idbRead<StoredWrapMaterial>(STORE_KEYS, KEY_SESSION_WRAP);
  if (!wrapMaterial) return null;

  try {
    const iv = base64ToBuffer(sessionObj.iv);
    const cipherBytes = base64ToBuffer(sessionObj.ciphertext);
    let plainBytes: Uint8Array;
    if (wrapMaterial.kind === 'subtle' && typeof window !== 'undefined' && window.crypto?.subtle) {
      const plainBuf = await window.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        wrapMaterial.key,
        cipherBytes
      );
      plainBytes = new Uint8Array(plainBuf);
    } else if (wrapMaterial.kind === 'hmac_fallback') {
      const keyBytes = base64ToBuffer(wrapMaterial.keyB64);
      if (sessionObj.mac) {
        const encKey = ethers.getBytes(ethers.computeHmac('sha256', keyBytes, ethers.toUtf8Bytes('baserocky:sess:enc:v2')));
        const macKey = ethers.getBytes(ethers.computeHmac('sha256', keyBytes, ethers.toUtf8Bytes('baserocky:sess:mac:v2')));
        const expectedMac = ethers.getBytes(ethers.computeHmac('sha256', macKey, ethers.getBytes(ethers.concat([iv, cipherBytes]))));
        const actualMac = base64ToBuffer(sessionObj.mac);
        if (expectedMac.length !== actualMac.length) return null;
        let diff = 0;
        for (let i = 0; i < expectedMac.length; i++) diff |= expectedMac[i] ^ actualMac[i];
        if (diff !== 0) return null;
        plainBytes = xorKeystream(cipherBytes, encKey, iv);
      } else {
        plainBytes = xorKeystream(cipherBytes, keyBytes, iv);
      }
    } else {
      return null;
    }

    const parsed = JSON.parse(new TextDecoder().decode(plainBytes));
    if (parsed && typeof parsed.pin === 'string' && parsed.pin.length > 0 && Date.now() <= Number(parsed.expiresAt || 0)) {
      return parsed.pin;
    }
  } catch {}
  return null;
}

export async function clearUnlockSession(markExplicitLock: boolean): Promise<void> {
  if (markExplicitLock) {
    try { localStorage.setItem(LS_EXPLICIT_LOCK, '1'); } catch {}
    await idbWrite(STORE_KV, KEY_EXPLICIT_LOCK, true);
  } else {
    try { localStorage.removeItem(LS_EXPLICIT_LOCK); } catch {}
    await idbDelete(STORE_KV, KEY_EXPLICIT_LOCK);
  }
  await idbDelete(STORE_KV, KEY_UNLOCK_SESSION);
  try { sessionStorage.removeItem(SS_UNLOCK_SESSION); } catch {}
}

export async function persistAuxDataToDurableStore(
  key: 'customTokens' | 'customFuturesPairs' | 'deletedFuturesPairs' | 'transactions' | 'futuresPositions' | 'accountBalances' | 'settings' | 'contacts' | 'activeAccountId',
  value: any
): Promise<void> {
  const keyMap: Record<string, string> = {
    customTokens: KEY_CUSTOM_TOKENS,
    customFuturesPairs: KEY_CUSTOM_FUTURES_PAIRS,
    deletedFuturesPairs: KEY_DELETED_FUTURES_PAIRS,
    transactions: KEY_TRANSACTIONS,
    futuresPositions: KEY_FUTURES_POSITIONS,
    accountBalances: KEY_ACCOUNT_BALANCES,
    settings: KEY_SETTINGS,
    contacts: KEY_CONTACTS,
    activeAccountId: KEY_ACTIVE_ACCOUNT
  };
  const mapped = keyMap[key];
  if (!mapped) return;
  await idbWrite(STORE_KV, mapped, value);
}

export async function restoreAuxDataFromDurableStore<T = any>(
  key: 'customTokens' | 'customFuturesPairs' | 'deletedFuturesPairs' | 'transactions' | 'futuresPositions' | 'accountBalances' | 'settings' | 'contacts' | 'activeAccountId'
): Promise<T | null> {
  const keyMap: Record<string, string> = {
    customTokens: KEY_CUSTOM_TOKENS,
    customFuturesPairs: KEY_CUSTOM_FUTURES_PAIRS,
    deletedFuturesPairs: KEY_DELETED_FUTURES_PAIRS,
    transactions: KEY_TRANSACTIONS,
    futuresPositions: KEY_FUTURES_POSITIONS,
    accountBalances: KEY_ACCOUNT_BALANCES,
    settings: KEY_SETTINGS,
    contacts: KEY_CONTACTS,
    activeAccountId: KEY_ACTIVE_ACCOUNT
  };
  const mapped = keyMap[key];
  if (!mapped) return null;
  return await idbRead<T>(STORE_KV, mapped);
}

export async function persistVaultSnapshot(params: {
  encryptedVault: EncryptedVault;
  activeAccountId?: string;
  transactions?: TransactionRecord[];
  futuresPositions?: FuturesPosition[];
  settings?: WalletSettings;
  contacts?: Contact[];
  accountBalances?: Record<string, any>;
}): Promise<void> {
  const { encryptedVault, activeAccountId, transactions, futuresPositions, settings, contacts, accountBalances } = params;
  if (!encryptedVault || !Array.isArray(encryptedVault.accounts) || encryptedVault.accounts.length === 0) return;

  void requestDurableOriginStorage();

  // Mirror locally into IndexedDB (survives browser HTTP cache clears & many site-cache sweeps)
  await Promise.allSettled([
    idbWrite(STORE_KV, KEY_VAULT_BACKUP, encryptedVault),
    activeAccountId ? idbWrite(STORE_KV, KEY_ACTIVE_ACCOUNT, activeAccountId) : Promise.resolve(false),
    transactions ? idbWrite(STORE_KV, KEY_TRANSACTIONS, transactions.slice(0, 150)) : Promise.resolve(false),
    futuresPositions ? idbWrite(STORE_KV, KEY_FUTURES_POSITIONS, futuresPositions.slice(0, 150)) : Promise.resolve(false),
    settings ? idbWrite(STORE_KV, KEY_SETTINGS, settings) : Promise.resolve(false),
    contacts ? idbWrite(STORE_KV, KEY_CONTACTS, contacts.slice(0, 100)) : Promise.resolve(false),
    accountBalances ? idbWrite(STORE_KV, KEY_ACCOUNT_BALANCES, accountBalances) : Promise.resolve(false)
  ]);

  // Also sync strictly-encrypted EncryptedVault + metadata to server recovery cookie session
  try {
    await fetch(resolveApiUrl('/api/wallet/session-vault'), {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'BaseRocky'
      },
      body: JSON.stringify({
        encryptedVault,
        activeAccountId: activeAccountId || encryptedVault.accounts[0]?.id || '',
        transactions: Array.isArray(transactions) ? transactions.slice(0, 100) : undefined,
        futuresPositions: Array.isArray(futuresPositions) ? futuresPositions.slice(0, 100) : undefined,
        settings,
        contacts: Array.isArray(contacts) ? contacts.slice(0, 100) : undefined
      }),
      keepalive: true
    });
  } catch {
    // Non-blocking fallback
  }
}

export async function restoreDurableVaultState(): Promise<RestoredDurableWalletState> {
  let localVault: EncryptedVault | null = null;
  try {
    const raw = localStorage.getItem('baserocky_vault_v2');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.accounts) && parsed.accounts.length > 0) {
        localVault = parsed;
      }
    }
  } catch {}

  const [
    idbVault,
    idbActiveId,
    idbTxs,
    idbPositions,
    idbSettings,
    idbContacts,
    idbBalances,
    idbCustomTokens,
    idbCustomPairs,
    idbDeletedPairs
  ] = await Promise.all([
    idbRead<EncryptedVault>(STORE_KV, KEY_VAULT_BACKUP),
    idbRead<string>(STORE_KV, KEY_ACTIVE_ACCOUNT),
    idbRead<TransactionRecord[]>(STORE_KV, KEY_TRANSACTIONS),
    idbRead<FuturesPosition[]>(STORE_KV, KEY_FUTURES_POSITIONS),
    idbRead<Partial<WalletSettings>>(STORE_KV, KEY_SETTINGS),
    idbRead<Contact[]>(STORE_KV, KEY_CONTACTS),
    idbRead<Record<string, any>>(STORE_KV, KEY_ACCOUNT_BALANCES),
    idbRead<any[]>(STORE_KV, KEY_CUSTOM_TOKENS),
    idbRead<any[]>(STORE_KV, KEY_CUSTOM_FUTURES_PAIRS),
    idbRead<string[]>(STORE_KV, KEY_DELETED_FUTURES_PAIRS)
  ]);

  if (localVault) {
    // Ensure IndexedDB & server session stay backed up if they were behind
    if (!idbVault || idbVault.ciphertext !== localVault.ciphertext) {
      void persistVaultSnapshot({
        encryptedVault: localVault,
        activeAccountId: idbActiveId || localVault.accounts[0]?.id,
        transactions: idbTxs || undefined,
        futuresPositions: idbPositions || undefined
      });
    }
    return {
      encryptedVault: localVault,
      activeAccountId: idbActiveId || undefined,
      transactions: idbTxs || undefined,
      futuresPositions: idbPositions || undefined,
      settings: idbSettings || undefined,
      contacts: idbContacts || undefined,
      accountBalances: idbBalances || undefined,
      customTokens: idbCustomTokens || undefined,
      customFuturesPairs: idbCustomPairs || undefined,
      deletedFuturesPairs: idbDeletedPairs || undefined,
      restoredFrom: 'localStorage'
    };
  }

  if (idbVault && Array.isArray(idbVault.accounts) && idbVault.accounts.length > 0) {
    try {
      localStorage.setItem('baserocky_vault_v2', JSON.stringify(idbVault));
      if (Array.isArray(idbTxs)) localStorage.setItem('baserocky_txs_v2', JSON.stringify(idbTxs));
      if (Array.isArray(idbPositions)) localStorage.setItem('baserocky_futures_positions_v2', JSON.stringify(idbPositions));
      if (idbSettings) localStorage.setItem('baserocky_settings_v2', JSON.stringify(idbSettings));
      if (Array.isArray(idbContacts)) localStorage.setItem('baserocky_contacts_v2', JSON.stringify(idbContacts));
      if (idbBalances) localStorage.setItem('baserocky_balances_v2', JSON.stringify(idbBalances));
      if (Array.isArray(idbCustomTokens) && idbCustomTokens.length > 0 && !localStorage.getItem('baserocky_custom_tokens_v2')) {
        const tokJson = JSON.stringify(idbCustomTokens);
        localStorage.setItem('baserocky_custom_tokens_v2', tokJson);
        localStorage.setItem('baserocky_custom_tokens', tokJson);
      }
      if (Array.isArray(idbCustomPairs) && idbCustomPairs.length > 0 && !localStorage.getItem('baserocky_custom_futures_pairs_v1')) {
        const pairJson = JSON.stringify(idbCustomPairs);
        localStorage.setItem('baserocky_custom_futures_pairs_v1', pairJson);
        localStorage.setItem('baserocky_custom_futures_pairs', pairJson);
      }
      if (Array.isArray(idbDeletedPairs) && !localStorage.getItem('baserocky_deleted_futures_pairs_v1')) {
        localStorage.setItem('baserocky_deleted_futures_pairs_v1', JSON.stringify(idbDeletedPairs));
      }
    } catch {}
    return {
      encryptedVault: idbVault,
      activeAccountId: idbActiveId || idbVault.accounts[0]?.id,
      transactions: idbTxs || undefined,
      futuresPositions: idbPositions || undefined,
      settings: idbSettings || undefined,
      contacts: idbContacts || undefined,
      accountBalances: idbBalances || undefined,
      customTokens: idbCustomTokens || undefined,
      customFuturesPairs: idbCustomPairs || undefined,
      deletedFuturesPairs: idbDeletedPairs || undefined,
      restoredFrom: 'indexedDB'
    };
  }

  // Layer 3: Restore from server HttpOnly session cookie (survives full localStorage & IndexedDB cache clear!)
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tid = controller ? setTimeout(() => controller.abort(), 2000) : null;
    const res = await fetch(resolveApiUrl('/api/wallet/session-vault'), {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      signal: controller ? controller.signal : undefined
    }).finally(() => {
      if (tid) clearTimeout(tid);
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data?.success && data.encryptedVault && Array.isArray(data.encryptedVault.accounts) && data.encryptedVault.accounts.length > 0) {
        const srvVault: EncryptedVault = data.encryptedVault;
        try {
          localStorage.setItem('baserocky_vault_v2', JSON.stringify(srvVault));
          if (Array.isArray(data.transactions)) localStorage.setItem('baserocky_txs_v2', JSON.stringify(data.transactions));
          if (Array.isArray(data.futuresPositions)) localStorage.setItem('baserocky_futures_positions_v2', JSON.stringify(data.futuresPositions));
          if (data.settings) localStorage.setItem('baserocky_settings_v2', JSON.stringify(data.settings));
          if (Array.isArray(data.contacts)) localStorage.setItem('baserocky_contacts_v2', JSON.stringify(data.contacts));
        } catch {}
        await Promise.allSettled([
          idbWrite(STORE_KV, KEY_VAULT_BACKUP, srvVault),
          data.activeAccountId ? idbWrite(STORE_KV, KEY_ACTIVE_ACCOUNT, data.activeAccountId) : Promise.resolve(false),
          Array.isArray(data.transactions) ? idbWrite(STORE_KV, KEY_TRANSACTIONS, data.transactions) : Promise.resolve(false),
          Array.isArray(data.futuresPositions) ? idbWrite(STORE_KV, KEY_FUTURES_POSITIONS, data.futuresPositions) : Promise.resolve(false)
        ]);
        return {
          encryptedVault: srvVault,
          activeAccountId: data.activeAccountId || srvVault.accounts[0]?.id,
          transactions: Array.isArray(data.transactions) ? data.transactions : idbTxs || undefined,
          futuresPositions: Array.isArray(data.futuresPositions) ? data.futuresPositions : idbPositions || undefined,
          settings: data.settings || idbSettings || undefined,
          contacts: Array.isArray(data.contacts) ? data.contacts : idbContacts || undefined,
          accountBalances: idbBalances || undefined,
          customTokens: idbCustomTokens || undefined,
          customFuturesPairs: idbCustomPairs || undefined,
          deletedFuturesPairs: idbDeletedPairs || undefined,
          restoredFrom: 'server'
        };
      }
    }
  } catch {}

  return {
    encryptedVault: null,
    customTokens: idbCustomTokens || undefined,
    customFuturesPairs: idbCustomPairs || undefined,
    deletedFuturesPairs: idbDeletedPairs || undefined
  };
}

export async function eraseAllDurableVaultState(): Promise<void> {
  await Promise.allSettled([
    idbDelete(STORE_KV, KEY_VAULT_BACKUP),
    idbDelete(STORE_KV, KEY_ACTIVE_ACCOUNT),
    idbDelete(STORE_KV, KEY_TRANSACTIONS),
    idbDelete(STORE_KV, KEY_FUTURES_POSITIONS),
    idbDelete(STORE_KV, KEY_SETTINGS),
    idbDelete(STORE_KV, KEY_CONTACTS),
    idbDelete(STORE_KV, KEY_ACCOUNT_BALANCES),
    idbDelete(STORE_KV, KEY_UNLOCK_SESSION),
    idbDelete(STORE_KV, KEY_EXPLICIT_LOCK),
    idbDelete(STORE_KEYS, KEY_SESSION_WRAP)
  ]);
  try { localStorage.removeItem(LS_EXPLICIT_LOCK); } catch {}
  try { sessionStorage.removeItem(SS_UNLOCK_SESSION); } catch {}
  try {
    await fetch(resolveApiUrl('/api/wallet/session-vault'), {
      method: 'DELETE',
      credentials: 'include',
      headers: {
        'X-Requested-With': 'BaseRocky'
      },
      keepalive: true
    });
  } catch {}
}
