/**
 * Native TRON (TVM / TRC-20) Service
 * Zero external dependencies — built directly on ethers v6 cryptographic primitives:
 * - Authentic BIP-44 m/44'/195'/0'/0/{index} derivation from mnemonic
 * - Authentic secp256k1 Base58Check (0x41 prefix + double-SHA256 checksum) addresses
 * - Real TronGrid balance checks for native TRX (6 decimals / sun) & TRC-20 tokens
 * - Real client-side transaction signing & broadcasting (private keys never leave device)
 */
import { ethers } from 'ethers';
import { getStoredAppLanguage } from './i18n';

export const TRON_USDT_CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
export const TRON_USDC_CONTRACT = 'TEkxiTehnzSmSe2XqrBj4w32RUN966rdz8';
export const TRON_SUN_PER_TRX = 1_000_000;
export const TRON_DEFAULT_FEE_LIMIT_SUN = 50_000_000; // 50 TRX cap (actual burn is typically ~13-27 TRX for TRC-20)
export const TRON_EXPLORER_BASE = 'https://tronscan.org';

export const TRON_API_ENDPOINTS = [
  'https://api.trongrid.io',
  'https://api.tronstack.io'
];

const STORAGE_TRON_ADDR_MAP_KEY = 'baserocky_tron_addr_map_v1';
const KNOWN_TRON_ADDRESS_MAP = new Map<string, string>();
const verifiedTronBalances = new Map<string, string>();

if (typeof window !== 'undefined') {
  try {
    const saved = localStorage.getItem(STORAGE_TRON_ADDR_MAP_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      Object.entries(parsed).forEach(([k, v]) => {
        if (typeof v === 'string' && v.startsWith('T')) {
          KNOWN_TRON_ADDRESS_MAP.set(k.toLowerCase(), v);
        }
      });
    }
  } catch {}
}

function persistTronAddressMap(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      STORAGE_TRON_ADDR_MAP_KEY,
      JSON.stringify(Object.fromEntries(KNOWN_TRON_ADDRESS_MAP))
    );
  } catch {}
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

function doubleSha256(bytes: Uint8Array): Uint8Array {
  const first = ethers.getBytes(ethers.sha256(bytes));
  return ethers.getBytes(ethers.sha256(first));
}

/**
 * Converts a 21-byte TRON hex address (starting with 41) to Base58Check (T...)
 */
export function tronHexToBase58(hex41: string): string {
  const clean = hex41.trim().replace(/^0x/i, '').toLowerCase();
  if (!/^41[0-9a-f]{40}$/.test(clean)) {
    throw new Error('Invalid TRON hex address (must be 21 bytes starting with 0x41)');
  }
  const payload = ethers.getBytes(`0x${clean}`);
  const checksum = doubleSha256(payload).slice(0, 4);
  const full = new Uint8Array(25);
  full.set(payload, 0);
  full.set(checksum, 21);
  return ethers.encodeBase58(full);
}

/**
 * Converts a valid Base58Check TRON address (T...) to 42-char hex (starting with 41)
 */
export function tronBase58ToHex(address: string): string {
  const clean = address.trim();
  const decodedVal = ethers.decodeBase58(clean);
  const hexRaw = decodedVal.toString(16).padStart(50, '0');
  if (hexRaw.length !== 50) {
    throw new Error('Invalid TRON Base58Check byte length');
  }
  const full = ethers.getBytes(`0x${hexRaw}`);
  if (full.length !== 25 || full[0] !== 0x41) {
    throw new Error('Invalid TRON address prefix');
  }
  const payload = full.slice(0, 21);
  const providedChecksum = full.slice(21, 25);
  const expectedChecksum = doubleSha256(payload).slice(0, 4);
  for (let i = 0; i < 4; i++) {
    if (providedChecksum[i] !== expectedChecksum[i]) {
      throw new Error('Invalid TRON address checksum');
    }
  }
  return bytesToHex(payload);
}

/**
 * Validates whether a string is a genuine TRON Base58Check address (T..., 34 chars, prefix 0x41, valid double-SHA256 checksum)
 */
export function isValidTronAddress(address: string): boolean {
  if (!address || typeof address !== 'string') return false;
  const clean = address.trim();
  if (!clean.startsWith('T') || clean.length !== 34) return false;
  try {
    tronBase58ToHex(clean);
    return true;
  } catch {
    return false;
  }
}

/**
 * Converts a TRON Base58Check address to a 20-byte lowercase hex string (without 0x41 prefix)
 * used for ABI-encoding TVM smart contract arguments (e.g. balanceOf, transfer).
 */
export function tronAddressToAbiHex20(address: string): string {
  const hex41 = tronBase58ToHex(address);
  return hex41.slice(2).toLowerCase();
}

function normalizePrivateKeyHex(privateKey: string): string {
  const clean = privateKey.trim().replace(/^0x/i, '');
  if (!/^[0-9a-fA-F]{64}$/.test(clean)) {
    throw new Error('Invalid secp256k1 private key');
  }
  return `0x${clean}`;
}

/**
 * Derives a TRON Base58Check address and normalized private key from either:
 * - a BIP-39 mnemonic (official SLIP-44 path m/44'/195'/0'/0/{index}), or
 * - a raw 32-byte hex private key
 */
export function deriveTronKeypair(
  mnemonicOrPrivateKey: string,
  isMnemonic: boolean = false,
  index: number = 0
): { address: string; privateKey: string; hexAddress: string } {
  const clean = mnemonicOrPrivateKey.trim();
  let signingKey: ethers.SigningKey;

  if (isMnemonic) {
    const safeIndex = Math.max(0, Math.floor(Number(index) || 0));
    const path = `m/44'/195'/0'/0/${safeIndex}`;
    const hdWallet = ethers.HDNodeWallet.fromPhrase(clean, undefined, path);
    signingKey = new ethers.SigningKey(hdWallet.privateKey);
  } else {
    signingKey = new ethers.SigningKey(normalizePrivateKeyHex(clean));
  }

  // Uncompressed secp256k1 public key is 65 bytes (0x04 + 64-byte X/Y)
  const pubKeyBytes = ethers.getBytes(signingKey.publicKey);
  if (pubKeyBytes.length !== 65 || pubKeyBytes[0] !== 0x04) {
    throw new Error('Unexpected public key format');
  }
  const pubKeyNoPrefix = pubKeyBytes.slice(1);
  const hashBytes = ethers.getBytes(ethers.keccak256(pubKeyNoPrefix));
  const addr20 = hashBytes.slice(12); // last 20 bytes
  const hex41 = `41${bytesToHex(addr20)}`;
  const address = tronHexToBase58(hex41);

  return {
    address,
    privateKey: signingKey.privateKey,
    hexAddress: hex41
  };
}

/**
 * Registers an account's EVM address with its authentic TRON address derived from private key or pre-derived T... address
 */
export function registerTronAddressForAccount(evmAddress: string, privateKeyOrTronAddress: string): string {
  if (!evmAddress || !privateKeyOrTronAddress) return '';
  const cleanEvm = evmAddress.toLowerCase().trim();
  const cleanVal = privateKeyOrTronAddress.trim();

  if (isValidTronAddress(cleanVal)) {
    KNOWN_TRON_ADDRESS_MAP.set(cleanEvm, cleanVal);
    persistTronAddressMap();
    return cleanVal;
  }

  try {
    const kp = deriveTronKeypair(cleanVal, false, 0);
    KNOWN_TRON_ADDRESS_MAP.set(cleanEvm, kp.address);
    persistTronAddressMap();
    return kp.address;
  } catch {
    return '';
  }
}

/**
 * Registers an account's TRON address using the official BIP-44 m/44'/195'/0'/0/{index} path from mnemonic
 */
export function registerTronAccountFromMnemonic(evmAddress: string, mnemonic: string, index: number = 0): string {
  if (!evmAddress || !mnemonic) return '';
  try {
    const kp = deriveTronKeypair(mnemonic, true, index);
    KNOWN_TRON_ADDRESS_MAP.set(evmAddress.toLowerCase().trim(), kp.address);
    persistTronAddressMap();
    return kp.address;
  } catch {
    return '';
  }
}

export function getRegisteredTronAddressForAccount(evmAddress: string): string | undefined {
  if (!evmAddress) return undefined;
  return KNOWN_TRON_ADDRESS_MAP.get(evmAddress.toLowerCase().trim());
}

/**
 * Resolves the authentic signing private key matching the account's registered TRON address.
 * Tries BIP-44 m/44'/195'/0'/0/{index} first when mnemonic is available, falling back to account.privateKey.
 */
export function resolveTronSignerForAccount(
  account: { address: string; privateKey: string; index?: number },
  mnemonic?: string
): { address: string; privateKey: string } {
  const registered = getRegisteredTronAddressForAccount(account.address);

  if (mnemonic && typeof mnemonic === 'string' && mnemonic.trim().split(/\s+/).length >= 12) {
    try {
      const fromMnemonic = deriveTronKeypair(mnemonic, true, account.index || 0);
      if (!registered || registered === fromMnemonic.address) {
        KNOWN_TRON_ADDRESS_MAP.set(account.address.toLowerCase().trim(), fromMnemonic.address);
        persistTronAddressMap();
        return { address: fromMnemonic.address, privateKey: fromMnemonic.privateKey };
      }
    } catch {}
  }

  const fromPk = deriveTronKeypair(account.privateKey, false, 0);
  if (!registered || registered === fromPk.address) {
    KNOWN_TRON_ADDRESS_MAP.set(account.address.toLowerCase().trim(), fromPk.address);
    persistTronAddressMap();
    return { address: fromPk.address, privateKey: fromPk.privateKey };
  }

  throw new Error(
    getStoredAppLanguage() === 'id'
      ? 'Kunci penandatangan TRON tidak cocok dengan alamat TRON terdaftar. Buka kunci dompet kembali.'
      : 'TRON signing key does not match the registered TRON address. Please unlock your wallet again.'
  );
}

/**
 * Returns the TRON Base58Check address for an account or key.
 * Falls back to deterministic 0x41 + keccak256 mapping only when no key has been registered yet.
 */
export function deriveTronAddress(evmAddressOrKey: string): string {
  if (!evmAddressOrKey) return 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb';
  const clean = evmAddressOrKey.trim();

  if (isValidTronAddress(clean)) {
    return clean;
  }

  const cleanLower = clean.toLowerCase();
  const known = KNOWN_TRON_ADDRESS_MAP.get(cleanLower);
  if (known && isValidTronAddress(known)) {
    return known;
  }

  const cleanHex = clean.replace(/^0x/i, '');
  if (/^[0-9a-fA-F]{64}$/.test(cleanHex)) {
    try {
      const kp = deriveTronKeypair(clean, false, 0);
      KNOWN_TRON_ADDRESS_MAP.set(cleanLower, kp.address);
      return kp.address;
    } catch {}
  }

  // Deterministic preview fallback when only an EVM address is available (never used for signing)
  try {
    const hashBytes = ethers.getBytes(ethers.keccak256(ethers.toUtf8Bytes(`tron-addr:${cleanLower}`)));
    const hex41 = `41${bytesToHex(hashBytes.slice(12))}`;
    return tronHexToBase58(hex41);
  } catch {
    return 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb';
  }
}

export function getTronExplorerTxUrl(txHash: string): string {
  const clean = String(txHash || '').trim().replace(/^0x/i, '');
  return `${TRON_EXPLORER_BASE}/#/transaction/${clean}`;
}

export function getTronExplorerAddressUrl(address: string): string {
  return `${TRON_EXPLORER_BASE}/#/address/${String(address || '').trim()}`;
}

export function getTronExplorerTokenUrl(contractAddress: string): string {
  return `${TRON_EXPLORER_BASE}/#/token20/${String(contractAddress || '').trim()}`;
}

/**
 * Signs a 32-byte TRON transaction txID locally using secp256k1.
 * Returns the 65-byte RSV signature hex (130 hex chars, no 0x prefix).
 */
export function signTronTxId(txIdHex: string, privateKey: string): string {
  const cleanTxId = txIdHex.trim().replace(/^0x/i, '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(cleanTxId)) {
    throw new Error('Invalid TRON txID for signing');
  }
  const signingKey = new ethers.SigningKey(normalizePrivateKeyHex(privateKey));
  const sig = signingKey.sign(`0x${cleanTxId}`);
  const r = sig.r.replace(/^0x/i, '').padStart(64, '0');
  const s = sig.s.replace(/^0x/i, '').padStart(64, '0');
  const v = (sig.yParity ? '01' : '00'); // TRON expects recovery id 00/01 (or 1b/1c)
  return `${r}${s}${v}`;
}

function isTronProxyAvailable(): boolean {
  if (typeof window === 'undefined' || !window.location?.origin) return false;
  const origin = window.location.origin.toLowerCase();
  if (origin.startsWith('capacitor://') || origin.startsWith('file://') || origin.startsWith('ionic://')) {
    return false;
  }
  const hasCapacitorNative = Boolean((window as any).Capacitor?.isNativePlatform?.());
  if (hasCapacitorNative && (origin === 'https://localhost' || origin === 'http://localhost')) {
    return false;
  }
  return origin.startsWith('http://') || origin.startsWith('https://');
}

const ALLOWED_TRON_PATHS = new Set([
  'wallet/getaccount',
  'wallet/getnowblock',
  'wallet/triggerconstantcontract',
  'wallet/triggersmartcontract',
  'wallet/createtransaction',
  'wallet/broadcasttransaction',
  'wallet/gettransactioninfobyid'
]);

const tronReadCache = new Map<string, { data: any; expiresAt: number }>();
const tronInFlight = new Map<string, Promise<any>>();

/**
 * Calls TronGrid via server-side proxy (/api/tron-rpc/*) on web browsers to avoid CORS errors
 * (the server proxy already fails over between TronGrid and TronStack).
 * Falls back directly to official TronGrid / TronStack HTTPS endpoints only in native Capacitor/APK shells.
 */
export async function tronApiPost<T = any>(
  path: string,
  body: Record<string, any> = {},
  timeoutMs: number = 8000
): Promise<T> {
  const cleanPath = path.replace(/^\/+/, '');
  if (!ALLOWED_TRON_PATHS.has(cleanPath)) {
    throw new Error(`Disallowed TRON API path: ${cleanPath}`);
  }

  const isReadOnly =
    cleanPath === 'wallet/getaccount' ||
    cleanPath === 'wallet/triggerconstantcontract' ||
    cleanPath === 'wallet/getnowblock' ||
    cleanPath === 'wallet/gettransactioninfobyid';
  const cacheKey = isReadOnly ? `${cleanPath}:${JSON.stringify(body)}` : '';

  if (isReadOnly) {
    const cached = tronReadCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.data as T;
    }
    const existing = tronInFlight.get(cacheKey);
    if (existing) {
      return existing as Promise<T>;
    }
  }

  const useProxy = isTronProxyAvailable();
  const targets: string[] = useProxy
    ? [`${window.location.origin}/api/tron-rpc/${cleanPath}`]
    : TRON_API_ENDPOINTS.map(base => `${base}/${cleanPath}`);

  const exec = (async (): Promise<T> => {
    let lastErr: any = null;
    for (const url of targets) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json'
          },
          body: JSON.stringify(body),
          signal: controller.signal
        });
        clearTimeout(timer);

        if (!res.ok) {
          lastErr = new Error(`TRON RPC HTTP ${res.status}`);
          continue;
        }
        const data = await res.json();
        if (data && typeof data === 'object') {
          if (isReadOnly) {
            tronReadCache.set(cacheKey, { data, expiresAt: Date.now() + 5000 });
          }
          return data as T;
        }
      } catch (err: any) {
        lastErr = err;
        continue;
      }
    }

    throw lastErr || new Error('Failed to reach TRON network RPC');
  })();

  if (isReadOnly) {
    tronInFlight.set(cacheKey, exec);
    exec.finally(() => tronInFlight.delete(cacheKey)).catch(() => {});
  }

  return exec;
}

function formatUnitsDecimal(raw: bigint, decimals: number): string {
  const safeDec = Math.max(0, Math.min(18, Math.floor(decimals)));
  if (raw <= 0n) return '0.00';
  const formatted = ethers.formatUnits(raw, safeDec);
  const dot = formatted.indexOf('.');
  if (dot === -1) return formatted;
  const trimmedFrac = formatted.slice(dot + 1, dot + 1 + Math.min(safeDec, 8)).replace(/0+$/, '');
  return trimmedFrac ? `${formatted.slice(0, dot)}.${trimmedFrac}` : formatted.slice(0, dot);
}

function decimalToRawBigInt(amount: string | number, decimals: number): bigint {
  const safeDec = Math.max(0, Math.min(18, Math.floor(decimals)));
  const cleaned = (typeof amount === 'number' ? amount.toFixed(safeDec) : String(amount || ''))
    .replace(/,/g, '')
    .trim();
  if (!cleaned || cleaned.startsWith('-')) return 0n;
  const normalized = /[eE]/.test(cleaned) ? (Number(cleaned) || 0).toFixed(safeDec) : cleaned;
  const parts = normalized.split('.');
  const whole = (parts[0] || '0').replace(/\D/g, '') || '0';
  const frac = (parts[1] || '').replace(/\D/g, '');
  const fracPadded = (frac + '0'.repeat(safeDec)).slice(0, safeDec);
  try {
    return BigInt(whole) * (10n ** BigInt(safeDec)) + BigInt(fracPadded || '0');
  } catch {
    return 0n;
  }
}

/**
 * Fetches real on-chain native TRX balance in TRX units (number)
 */
export async function fetchRealOnChainTronBalance(address: string): Promise<number> {
  const tronAddress = isValidTronAddress(address) ? address.trim() : deriveTronAddress(address);
  if (!isValidTronAddress(tronAddress)) return 0;

  try {
    const data = await tronApiPost<{ balance?: number }>('wallet/getaccount', {
      address: tronAddress,
      visible: true
    });
    if (data && typeof data.balance === 'number' && Number.isFinite(data.balance)) {
      return Math.max(0, data.balance) / TRON_SUN_PER_TRX;
    }
    // Unactivated TRON account returns empty object {} -> real balance is 0 TRX
    return 0;
  } catch (err) {
    console.warn('Querying real on-chain TRON balance failed:', err);
    return 0;
  }
}

/**
 * Fetches real on-chain native TRX balance formatted string (e.g. "0.00", "12.45")
 */
export async function fetchTronNativeBalance(address: string): Promise<string> {
  const tronAddress = isValidTronAddress(address) ? address.trim() : deriveTronAddress(address);
  try {
    const data = await tronApiPost<{ balance?: number }>('wallet/getaccount', {
      address: tronAddress,
      visible: true
    });
    const sun = typeof data?.balance === 'number' && Number.isFinite(data.balance) ? BigInt(Math.max(0, Math.floor(data.balance))) : 0n;
    const formatted = formatUnitsDecimal(sun, 6);
    verifiedTronBalances.set(tronAddress, formatted);
    return formatted;
  } catch {
    return verifiedTronBalances.get(tronAddress) || '0.00';
  }
}

export function updateCachedTronBalance(address: string, newBalance: string): void {
  const tronAddress = isValidTronAddress(address) ? address.trim() : deriveTronAddress(address);
  verifiedTronBalances.set(tronAddress, newBalance);
}

/**
 * Fetches real on-chain TRC-20 token balance via triggerconstantcontract balanceOf(address)
 */
export async function fetchRealOnChainTrc20Balance(
  contractAddress: string,
  walletAddress: string,
  decimals: number = 6
): Promise<{ balance: string; rawBalance: bigint; uiAmount: number; decimals: number } | null> {
  const cleanContract = contractAddress.trim();
  const tronAddress = isValidTronAddress(walletAddress) ? walletAddress.trim() : deriveTronAddress(walletAddress);
  if (!isValidTronAddress(cleanContract) || !isValidTronAddress(tronAddress)) {
    return null;
  }

  try {
    const parameter = tronAddressToAbiHex20(tronAddress).padStart(64, '0');
    const data = await tronApiPost<{
      result?: { result?: boolean };
      constant_result?: string[];
    }>('wallet/triggerconstantcontract', {
      owner_address: tronAddress,
      contract_address: cleanContract,
      function_selector: 'balanceOf(address)',
      parameter,
      visible: true
    });

    const hexResult = data?.constant_result?.[0];
    if (hexResult && /^[0-9a-fA-F]+$/.test(hexResult)) {
      const rawBalance = BigInt(`0x${hexResult}`);
      const balance = formatUnitsDecimal(rawBalance, decimals);
      const uiAmount = Number(ethers.formatUnits(rawBalance, decimals));
      return { balance, rawBalance, uiAmount, decimals };
    }
    return { balance: '0.00', rawBalance: 0n, uiAmount: 0, decimals };
  } catch {
    return null;
  }
}

function decodeTronErrorMessage(raw: any): string {
  if (!raw) return 'TRON transaction failed';
  const msg = String(raw);
  // TronGrid often returns error messages as hex-encoded ASCII
  if (/^[0-9a-fA-F]{12,}$/.test(msg) && msg.length % 2 === 0) {
    try {
      const bytes = ethers.getBytes(`0x${msg}`);
      const decoded = new TextDecoder().decode(bytes).replace(/[^\x20-\x7E]/g, '').trim();
      if (decoded.length >= 4) return decoded;
    } catch {}
  }
  return msg;
}

/**
 * Broadcasts a real native TRX transfer signed locally on device
 */
export async function sendTronNative(params: {
  privateKey: string;
  fromAddress: string;
  toAddress: string;
  amountTrx: string;
}): Promise<{ txHash: string; explorerUrl: string }> {
  const isId = getStoredAppLanguage() === 'id';
  const fromAddr = params.fromAddress.trim();
  const toAddr = params.toAddress.trim();

  if (!isValidTronAddress(fromAddr)) {
    throw new Error(isId ? 'Alamat pengirim TRON tidak valid.' : 'Invalid TRON sender address.');
  }
  if (!isValidTronAddress(toAddr)) {
    throw new Error(isId ? 'Alamat penerima TRON (T...) tidak valid.' : 'Invalid TRON recipient address (T...).');
  }

  const amountSunBig = decimalToRawBigInt(params.amountTrx, 6);
  if (amountSunBig <= 0n) {
    throw new Error(isId ? 'Nominal TRX harus minimal 0.000001 TRX (1 sun).' : 'TRX amount must be at least 0.000001 TRX (1 sun).');
  }
  const amountSun = Number(amountSunBig);
  if (!Number.isSafeInteger(amountSun) || amountSun <= 0) {
    throw new Error(isId ? 'Nominal TRX tidak valid.' : 'Invalid TRX amount.');
  }

  // Build unsigned transfer transaction via TronGrid
  const unsignedTx = await tronApiPost<any>('wallet/createtransaction', {
    owner_address: fromAddr,
    to_address: toAddr,
    amount: amountSun,
    visible: true
  });

  if (unsignedTx?.Error) {
    throw new Error(decodeTronErrorMessage(unsignedTx.Error));
  }
  if (!unsignedTx?.txID || !unsignedTx?.raw_data) {
    throw new Error(isId ? 'Gagal membuat transaksi TRON di node TronGrid.' : 'Failed to build TRON transaction on TronGrid.');
  }

  // Sign locally on device (private key NEVER leaves client)
  const signature = signTronTxId(unsignedTx.txID, params.privateKey);
  const signedTx = { ...unsignedTx, signature: [signature] };

  const broadcast = await tronApiPost<any>('wallet/broadcasttransaction', signedTx);
  if (!broadcast?.result) {
    const errDetail = decodeTronErrorMessage(broadcast?.message || broadcast?.code || 'Broadcast rejected');
    throw new Error(
      isId
        ? `Transaksi TRX ditolak jaringan TRON: ${errDetail}`
        : `TRX transaction rejected by TRON network: ${errDetail}`
    );
  }

  const txHash = broadcast.txid || unsignedTx.txID;
  return {
    txHash,
    explorerUrl: getTronExplorerTxUrl(txHash)
  };
}

/**
 * Broadcasts a real TRC-20 transfer(address,uint256) signed locally on device
 */
export async function sendTronTrc20(params: {
  privateKey: string;
  fromAddress: string;
  toAddress: string;
  contractAddress: string;
  amount: string;
  decimals?: number;
}): Promise<{ txHash: string; explorerUrl: string }> {
  const isId = getStoredAppLanguage() === 'id';
  const fromAddr = params.fromAddress.trim();
  const toAddr = params.toAddress.trim();
  const contractAddr = params.contractAddress.trim();
  const decimals = params.decimals ?? 6;

  if (!isValidTronAddress(fromAddr)) {
    throw new Error(isId ? 'Alamat pengirim TRON tidak valid.' : 'Invalid TRON sender address.');
  }
  if (!isValidTronAddress(toAddr)) {
    throw new Error(isId ? 'Alamat penerima TRON (T...) tidak valid.' : 'Invalid TRON recipient address (T...).');
  }
  if (!isValidTronAddress(contractAddr)) {
    throw new Error(isId ? 'Alamat kontrak TRC-20 tidak valid.' : 'Invalid TRC-20 contract address.');
  }

  const rawUnits = decimalToRawBigInt(params.amount, decimals);
  if (rawUnits <= 0n) {
    throw new Error(isId ? 'Nominal token TRC-20 harus lebih besar dari 0.' : 'TRC-20 token amount must be greater than 0.');
  }

  const recipientParam = tronAddressToAbiHex20(toAddr).padStart(64, '0');
  const amountParam = rawUnits.toString(16).padStart(64, '0');

  const triggerRes = await tronApiPost<any>('wallet/triggersmartcontract', {
    owner_address: fromAddr,
    contract_address: contractAddr,
    function_selector: 'transfer(address,uint256)',
    parameter: `${recipientParam}${amountParam}`,
    fee_limit: TRON_DEFAULT_FEE_LIMIT_SUN,
    call_value: 0,
    visible: true
  });

  if (!triggerRes?.result?.result || !triggerRes?.transaction?.txID) {
    const errDetail = decodeTronErrorMessage(triggerRes?.result?.message || triggerRes?.Error || 'Contract call failed');
    throw new Error(
      isId
        ? `Gagal membangun transaksi TRC-20: ${errDetail}`
        : `Failed to build TRC-20 transaction: ${errDetail}`
    );
  }

  const unsignedTx = triggerRes.transaction;
  // Sign locally on device (private key NEVER leaves client)
  const signature = signTronTxId(unsignedTx.txID, params.privateKey);
  const signedTx = { ...unsignedTx, signature: [signature] };

  const broadcast = await tronApiPost<any>('wallet/broadcasttransaction', signedTx);
  if (!broadcast?.result) {
    const errDetail = decodeTronErrorMessage(broadcast?.message || broadcast?.code || 'Broadcast rejected');
    throw new Error(
      isId
        ? `Transaksi TRC-20 ditolak jaringan TRON: ${errDetail}`
        : `TRC-20 transaction rejected by TRON network: ${errDetail}`
    );
  }

  const txHash = broadcast.txid || unsignedTx.txID;
  return {
    txHash,
    explorerUrl: getTronExplorerTxUrl(txHash)
  };
}
