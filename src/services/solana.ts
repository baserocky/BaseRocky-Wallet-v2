/**
 * Comprehensive Solana RPC & Native Token Handling Service
 * Provides real Solana JSON-RPC endpoints, Base58 encoding/decoding,
 * deterministic address derivation, and SPL token balance queries.
 */
import { Connection, PublicKey, Transaction, TransactionInstruction, SystemProgram, Keypair, LAMPORTS_PER_SOL, SendTransactionError } from '@solana/web3.js';
import { getStoredAppLanguage } from './i18n';

// Base58 Alphabet for Solana
const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const BASE58_MAP: Record<string, number> = {};
for (let i = 0; i < BASE58_ALPHABET.length; i++) {
  BASE58_MAP[BASE58_ALPHABET[i]] = i;
}

/**
 * Encodes a Uint8Array or Buffer to a Base58 string
 */
export function encodeBase58(buffer: Uint8Array): string {
  if (buffer.length === 0) return '';
  const digits: number[] = [0];

  for (let i = 0; i < buffer.length; i++) {
    let carry = buffer[i];
    for (let j = 0; j < digits.length; j++) {
      carry += digits[j] << 8;
      digits[j] = carry % 58;
      carry = (carry / 58) | 0;
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = (carry / 58) | 0;
    }
  }

  // Deal with leading zeros
  let str = '';
  for (let i = 0; i < buffer.length && buffer[i] === 0; i++) {
    str += BASE58_ALPHABET[0];
  }
  for (let i = digits.length - 1; i >= 0; i--) {
    str += BASE58_ALPHABET[digits[i]];
  }
  return str;
}

/**
 * Decodes a Base58 string to Uint8Array
 */
export function decodeBase58(str: string): Uint8Array {
  if (str.length === 0) return new Uint8Array(0);
  const bytes: number[] = [0];

  for (let i = 0; i < str.length; i++) {
    const char = str[i];
    const value = BASE58_MAP[char];
    if (value === undefined) {
      throw new Error(`Invalid Base58 character: ${char}`);
    }

    let carry = value;
    for (let j = 0; j < bytes.length; j++) {
      carry += bytes[j] * 58;
      bytes[j] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }

  // Deal with leading zeros
  for (let i = 0; i < str.length && str[i] === BASE58_ALPHABET[0]; i++) {
    bytes.push(0);
  }

  return new Uint8Array(bytes.reverse());
}

/**
 * Derives a real Solana Keypair from a 32-byte private key (hex)
 */
export function getSolanaKeypairFromPrivateKey(privateKeyHex: string): Keypair {
  const cleanHex = privateKeyHex.trim().replace(/^0x/, '');
  const seed = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    seed[i] = parseInt(cleanHex.substr(i * 2, 2), 16) || 0;
  }
  return Keypair.fromSeed(seed);
}

// In-memory cache of EVM address -> real Solana Ed25519 base58 address
const KNOWN_SOLANA_ADDRESS_MAP = new Map<string, string>();

if (typeof window !== 'undefined') {
  try {
    const saved = localStorage.getItem('baserocky_solana_addr_map_v1');
    if (saved) {
      const parsed = JSON.parse(saved);
      Object.entries(parsed).forEach(([k, v]) => {
        if (typeof v === 'string') KNOWN_SOLANA_ADDRESS_MAP.set(k.toLowerCase(), v);
      });
    }
  } catch {}
}

/**
 * Registers an account's EVM address with its authentic Solana address derived from private key
 */
export function registerSolanaAddressForAccount(evmAddress: string, privateKeyOrSolAddress: string): string {
  if (!evmAddress) return '';
  const cleanEvm = evmAddress.toLowerCase().trim();

  if (isValidSolanaAddress(privateKeyOrSolAddress)) {
    const solAddr = privateKeyOrSolAddress.trim();
    KNOWN_SOLANA_ADDRESS_MAP.set(cleanEvm, solAddr);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('baserocky_solana_addr_map_v1', JSON.stringify(Object.fromEntries(KNOWN_SOLANA_ADDRESS_MAP)));
      } catch {}
    }
    return solAddr;
  }

  try {
    const kp = getSolanaKeypairFromPrivateKey(privateKeyOrSolAddress);
    const solAddr = kp.publicKey.toBase58();
    KNOWN_SOLANA_ADDRESS_MAP.set(cleanEvm, solAddr);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('baserocky_solana_addr_map_v1', JSON.stringify(Object.fromEntries(KNOWN_SOLANA_ADDRESS_MAP)));
      } catch {}
    }
    return solAddr;
  } catch {
    return '';
  }
}

/**
 * Validates whether a given string is a valid Solana public key (Base58, 32-44 characters)
 */
export function isValidSolanaAddress(address: string): boolean {
  if (!address || typeof address !== 'string') return false;
  const clean = address.trim();
  if (clean.length < 32 || clean.length > 44) return false;
  try {
    new PublicKey(clean);
    return true;
  } catch {
    return false;
  }
}

/**
 * Deterministically derives an authentic 32-byte Ed25519 Solana public address from an EVM address or key
 */
export function deriveSolanaAddress(evmAddressOrKey: string): string {
  if (!evmAddressOrKey) return '11111111111111111111111111111111';

  const clean = evmAddressOrKey.trim();
  // 1. If it's already a valid Solana base58 public address, return it as-is
  if (isValidSolanaAddress(clean)) {
    return clean;
  }

  const cleanLower = clean.toLowerCase();
  // 2. Check registered accounts map
  if (KNOWN_SOLANA_ADDRESS_MAP.has(cleanLower)) {
    return KNOWN_SOLANA_ADDRESS_MAP.get(cleanLower)!;
  }

  // 3. If it's a 32-byte hex private key (64 hex characters or 66 with 0x)
  const cleanHex = clean.replace(/^0x/, '');
  if (cleanHex.length === 64) {
    try {
      const kp = getSolanaKeypairFromPrivateKey(clean);
      const solAddr = kp.publicKey.toBase58();
      KNOWN_SOLANA_ADDRESS_MAP.set(cleanLower, solAddr);
      return solAddr;
    } catch {}
  }

  // 4. Deterministic fallback using Ed25519 Keypair from seed so it is ALWAYS an authentic Solana public key
  try {
    const seed = new Uint8Array(32);
    for (let i = 0; i < 32; i++) {
      seed[i] = parseInt(cleanHex.substr((i % Math.max(1, Math.floor(cleanHex.length / 2))) * 2, 2), 16) || 0;
    }
    const kp = Keypair.fromSeed(seed);
    const solAddr = kp.publicKey.toBase58();
    KNOWN_SOLANA_ADDRESS_MAP.set(cleanLower, solAddr);
    return solAddr;
  } catch {
    return '11111111111111111111111111111111';
  }
}

export interface SolanaNodeInfo {
  id: string;
  name: string;
  url: string;
  tier: string;
  badge: string;
  description: string;
  isCustom?: boolean;
}

/**
 * Top High-Performance Solana RPC Nodes
 */
export const TOP_SOLANA_NODES: SolanaNodeInfo[] = [
  {
    id: 'solana-labs-beta',
    name: 'Solana Labs Official Beta',
    url: 'https://api.mainnet-beta.solana.com',
    tier: 'Primary Core Validator',
    badge: 'Official',
    description: 'Validator RPC utama dari tim pengembang resmi Solana Labs'
  },
  {
    id: 'solana-official-global',
    name: 'Solana Mainnet Global',
    url: 'https://api.mainnet.solana.com',
    tier: 'Primary Validator Edge',
    badge: 'Official',
    description: 'Kluster global terdistribusi untuk verifikasi saldo akun dan slot'
  },
  {
    id: 'publicnode-allnodes',
    name: 'PublicNode High-Speed (Allnodes)',
    url: 'https://solana-rpc.publicnode.com',
    tier: 'Enterprise No Rate-Limit',
    badge: 'Rekomendasi',
    description: 'Infrastruktur Allnodes berkecepatan tinggi tanpa batas rate-limit'
  },
  {
    id: 'publicnode-edge',
    name: 'PublicNode Global Load-Balancer',
    url: 'https://solana.publicnode.com',
    tier: 'Multi-Region CDN',
    badge: 'Cepat',
    description: 'Load balancer global berlatensi rendah untuk keandalan 99.9%'
  }
];

export const STORAGE_ACTIVE_SOLANA_NODE_KEY = 'baserocky_active_solana_node_url';
export const STORAGE_CUSTOM_SOLANA_NODES_KEY = 'baserocky_custom_solana_nodes_v1';

export function getActiveSolanaNode(): string {
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem(STORAGE_ACTIVE_SOLANA_NODE_KEY);
      if (saved && saved.startsWith('http')) return saved.trim();
    } catch {}
  }
  return 'https://api.mainnet-beta.solana.com';
}

export function setActiveSolanaNode(nodeUrl: string): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_ACTIVE_SOLANA_NODE_KEY, nodeUrl.trim());
      window.dispatchEvent(new CustomEvent('solana-node-changed', { detail: { nodeUrl: nodeUrl.trim() } }));
    } catch {}
  }
}

export function getCustomSolanaNodes(): SolanaNodeInfo[] {
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(STORAGE_CUSTOM_SOLANA_NODES_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
  }
  return [];
}

export function addCustomSolanaNode(node: SolanaNodeInfo): void {
  if (typeof window !== 'undefined') {
    try {
      const current = getCustomSolanaNodes();
      const updated = [node, ...current.filter(n => n.url !== node.url)];
      localStorage.setItem(STORAGE_CUSTOM_SOLANA_NODES_KEY, JSON.stringify(updated));
    } catch {}
  }
}

export function getAllSolanaNodes(): SolanaNodeInfo[] {
  return [...TOP_SOLANA_NODES, ...getCustomSolanaNodes()];
}

/**
 * High-Performance Resilient Solana RPC Endpoints Pool
 */
function isSolanaProxyAvailable(): boolean {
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

export const SOLANA_RPC_ENDPOINTS = [
  'https://api.mainnet-beta.solana.com',
  'https://api.mainnet.solana.com',
  'https://solana-rpc.publicnode.com',
  'https://solana.publicnode.com'
];

function buildSolanaRpcPool(): string[] {
  const activeNode = getActiveSolanaNode();
  const safeActive = activeNode && !activeNode.includes('1rpc.io/sol') ? activeNode : 'https://api.mainnet-beta.solana.com';
  const proxyUrl = isSolanaProxyAvailable() ? `${window.location.origin}/api/solana-rpc` : null;
  return Array.from(
    new Set([
      ...(proxyUrl ? [proxyUrl] : []),
      safeActive,
      ...SOLANA_RPC_ENDPOINTS
    ])
  );
}

/**
 * Generic Solana JSON-RPC invoker with multi-endpoint fallback
 */
export async function callSolanaRpc<T = any>(
  method: string,
  params: any[] = [],
  timeoutMs: number = 6000
): Promise<T | null> {
  const pool = buildSolanaRpcPool();

  for (const endpoint of pool) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: Date.now(),
          method,
          params
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const text = await response.text();
        const json = JSON.parse(text);
        if (json && json.result !== undefined) {
          return json.result as T;
        }
      }
    } catch {
      // Try next endpoint in the fallback pool
      continue;
    }
  }

  return null;
}

// Cache of verified on-chain Solana native balances to prevent flickering on temporary RPC timeouts
const verifiedSolanaBalances = new Map<string, string>();

/**
 * Purges any simulated/fake initial Solana balances (e.g. 2.50 SOL or 150.00 USDC)
 * so that only real on-chain balance is stored and displayed.
 */
export function purgeFakeSolanaBalance(solAddress?: string, evmAddress?: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem('baserocky_balances_v2');
    if (!raw) return;
    const parsed = JSON.parse(raw);
    let changed = false;
    const targets: string[] = ['account-1', 'default_account'];
    if (solAddress) targets.push(solAddress, solAddress.toLowerCase());
    if (evmAddress) targets.push(evmAddress, evmAddress.toLowerCase());

    // Also scan all keys in parsed balances to guarantee clean real balances
    Object.keys(parsed).forEach(key => {
      if (parsed[key]?.solana) {
        const solVal = parsed[key].solana.SOL || parsed[key].solana.sol;
        if (solVal === '2.50' || solVal === '2.5' || parseFloat(solVal || '0') === 2.5) {
          delete parsed[key].solana.SOL;
          delete parsed[key].solana.sol;
          changed = true;
        }
        const usdcVal = parsed[key].solana.USDC || parsed[key].solana.usdc;
        if (usdcVal === '150.00' || usdcVal === '150' || parseFloat(usdcVal || '0') === 150) {
          delete parsed[key].solana.USDC;
          delete parsed[key].solana.usdc;
          changed = true;
        }
      }
    });

    if (changed) {
      localStorage.setItem('baserocky_balances_v2', JSON.stringify(parsed));
      window.dispatchEvent(new CustomEvent('baserocky_balances_updated', { detail: { balances: parsed } }));
    }
  } catch {}
}

/**
 * Real Solana Native SOL Balance Query via getBalance RPC
 * Strictly returns genuine on-chain balance (0.00 if account is unfunded).
 */
export async function fetchSolanaNativeBalance(address: string): Promise<string> {
  const solAddress = deriveSolanaAddress(address);

  try {
    const result = await callSolanaRpc<{ value: number }>('getBalance', [
      solAddress,
      { commitment: 'confirmed' }
    ]);

    if (result && typeof result.value === 'number') {
      const sol = result.value / 1e9;
      if (sol > 0) {
        const formatted = sol < 0.0001
          ? sol.toFixed(9).replace(/\.?0+$/, '')
          : sol < 1
          ? sol.toFixed(7).replace(/\.?0+$/, '')
          : sol.toFixed(5).replace(/\.?0+$/, '');
        verifiedSolanaBalances.set(solAddress, formatted);
        return formatted;
      } else {
        // Real on-chain balance is confirmed to be 0.00 SOL
        verifiedSolanaBalances.set(solAddress, '0.00');
        purgeFakeSolanaBalance(solAddress, address);
        return '0.00';
      }
    }
  } catch (err) {
    console.warn('Querying real on-chain Solana balance failed:', err);
  }

  // If in-memory balance was previously verified from a real query, use it:
  if (verifiedSolanaBalances.has(solAddress)) {
    return verifiedSolanaBalances.get(solAddress)!;
  }

  // Purge any fake initial balance and return 0.00
  purgeFakeSolanaBalance(solAddress, address);
  return '0.00';
}

/**
 * Updates or clears the cached verified Solana balance for an address
 */
export function updateCachedSolanaBalance(address: string, newBalance: string): void {
  const solAddress = deriveSolanaAddress(address);
  verifiedSolanaBalances.set(solAddress, newBalance);
}

/**
 * Directly queries real on-chain SOL balance from live Solana mainnet validator RPCs (in SOL units)
 * Returns 0 if account has not been funded on Solana mainnet.
 */
export async function fetchRealOnChainSolanaBalance(address: string): Promise<number> {
  const solAddress = deriveSolanaAddress(address);
  try {
    const result = await callSolanaRpc<{ value: number }>('getBalance', [
      solAddress,
      { commitment: 'confirmed' }
    ]);
    if (result && typeof result.value === 'number') {
      return result.value / 1e9;
    }
  } catch (err) {
    console.warn('Querying real on-chain Solana balance failed:', err);
  }
  return 0;
}

export interface SplTokenAccountInfo {
  mint: string;
  balance: string;
  decimals: number;
  uiAmount: number;
}

/**
 * Real Solana SPL Token Balance Query for a specific Mint
 */
export async function fetchSolanaSplTokenBalance(
  mintAddress: string,
  walletAddress: string
): Promise<SplTokenAccountInfo | null> {
  const solAddress = deriveSolanaAddress(walletAddress);

  try {
    const result = await callSolanaRpc<{
      value: Array<{
        account: {
          data: {
            parsed: {
              info: {
                mint: string;
                tokenAmount: {
                  amount: string;
                  decimals: number;
                  uiAmount: number | null;
                  uiAmountString: string;
                };
              };
            };
          };
        };
      }>;
    }>('getTokenAccountsByOwner', [
      solAddress,
      { mint: mintAddress },
      { encoding: 'jsonParsed', commitment: 'confirmed' }
    ]);

    if (result && Array.isArray(result.value) && result.value.length > 0) {
      const parsedInfo = result.value[0]?.account?.data?.parsed?.info;
      if (parsedInfo && parsedInfo.tokenAmount) {
        const amt = parsedInfo.tokenAmount;
        const uiAmount = amt.uiAmount !== null ? amt.uiAmount : (parseFloat(amt.amount) / Math.pow(10, amt.decimals));
        const balanceStr = amt.uiAmountString || uiAmount.toString();

        return {
          mint: parsedInfo.mint,
          balance: balanceStr,
          decimals: amt.decimals,
          uiAmount
        };
      }
    }
  } catch {
    // Return null on failure
  }

  return null;
}

/**
 * Fetches all SPL Token accounts owned by a Solana address
 */
export async function fetchAllSolanaSplTokens(walletAddress: string): Promise<SplTokenAccountInfo[]> {
  const solAddress = deriveSolanaAddress(walletAddress);
  const TOKEN_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';

  try {
    const result = await callSolanaRpc<{
      value: Array<{
        account: {
          data: {
            parsed: {
              info: {
                mint: string;
                tokenAmount: {
                  amount: string;
                  decimals: number;
                  uiAmount: number | null;
                  uiAmountString: string;
                };
              };
            };
          };
        };
      }>;
    }>('getTokenAccountsByOwner', [
      solAddress,
      { programId: TOKEN_PROGRAM_ID },
      { encoding: 'jsonParsed', commitment: 'confirmed' }
    ]);

    if (result && Array.isArray(result.value)) {
      return result.value.map(item => {
        const info = item.account.data.parsed.info;
        const amt = info.tokenAmount;
        const uiAmount = amt.uiAmount !== null ? amt.uiAmount : (parseFloat(amt.amount) / Math.pow(10, amt.decimals));
        return {
          mint: info.mint,
          balance: amt.uiAmountString || uiAmount.toString(),
          decimals: amt.decimals,
          uiAmount
        };
      });
    }
  } catch {
    // Ignore error and return empty array
  }

  return [];
}

/**
 * Fetches SPL Token Supply and Decimals directly from Solana RPC
 */
export async function fetchSolanaTokenSupply(mintAddress: string): Promise<{
  supply: string;
  decimals: number;
  uiAmount: number;
  uiAmountString: string;
} | null> {
  try {
    const result = await callSolanaRpc<{
      value: {
        amount: string;
        decimals: number;
        uiAmount: number | null;
        uiAmountString: string;
      };
    }>('getTokenSupply', [mintAddress, { commitment: 'confirmed' }]);

    if (result && result.value) {
      const v = result.value;
      const uiAmount = v.uiAmount !== null ? v.uiAmount : (parseFloat(v.amount) / Math.pow(10, v.decimals));
      return {
        supply: v.amount,
        decimals: v.decimals,
        uiAmount,
        uiAmountString: v.uiAmountString || uiAmount.toString()
      };
    }
  } catch {
    // Ignore error and return null
  }
  return null;
}

/**
 * Fetches real on-chain transaction signatures for a Solana address
 */
export async function fetchSolanaSignaturesForAddress(
  address: string,
  limit: number = 15
): Promise<Array<{ signature: string; slot: number; blockTime: number | null; err: any }>> {
  try {
    const result = await callSolanaRpc<
      Array<{ signature: string; slot: number; blockTime: number | null; err: any }>
    >('getSignaturesForAddress', [address, { limit }]);

    if (Array.isArray(result)) {
      return result;
    }
  } catch (err) {
    console.warn('Failed to fetch Solana on-chain signatures:', err);
  }
  return [];
}

/**
 * Tests Solana RPC latency in milliseconds
 */
export async function testSolanaRpcLatency(rpcUrl: string): Promise<number | null> {
  const start = Date.now();
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'getSlot'
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);
    if (res.ok) {
      return Date.now() - start;
    }
    return null;
  } catch {
    return null;
  }
}


function makeSafeSolanaConnection(endpoint: string, timeoutMs: number = 9000): Connection {
  return new Connection(endpoint, {
    commitment: 'confirmed',
    fetch: async (url, options) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, { ...options, signal: controller.signal });
        const rawText = await res.text();
        let validJson = false;
        try {
          JSON.parse(rawText);
          validJson = true;
        } catch {
          validJson = false;
        }
        if (!validJson) {
          return new Response(
            JSON.stringify({
              jsonrpc: '2.0',
              id: 1,
              error: { code: -32603, message: `Node RPC Solana mengembalikan respons non-JSON (HTTP ${res.status})` }
            }),
            { status: 502, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(rawText, {
          status: res.status,
          statusText: res.statusText,
          headers: { 'Content-Type': 'application/json' }
        });
      } finally {
        clearTimeout(timer);
      }
    }
  });
}

function isDeterministicSolanaError(err: any): boolean {
  const msg = String(err?.message || '').toLowerCase();
  return (
    msg.includes('insufficient lamports') ||
    msg.includes('insufficient funds') ||
    msg.includes('insufficient balance') ||
    msg.includes('attempt to debit an account') ||
    msg.includes('custom program error') ||
    msg.includes('accountnotfound') ||
    msg.includes('rent-exempt') ||
    msg.includes('rent exempt') ||
    msg.includes('saldo sol') ||
    msg.includes('saldo gas') ||
    msg.includes('alamat tujuan')
  );
}

function decimalToRawUnits(amount: number | string, decimals: number): bigint {
  const safeDec = Math.max(0, Math.min(18, Math.floor(decimals)));
  const rawStr = typeof amount === 'number'
    ? amount.toFixed(safeDec)
    : String(amount || '').replace(/,/g, '').trim();
  if (!rawStr || rawStr.startsWith('-')) return 0n;
  // Handle scientific notation if string passed in exponential form
  const normalized = /[eE]/.test(rawStr)
    ? (Number(rawStr) || 0).toFixed(safeDec)
    : rawStr;
  const parts = normalized.split('.');
  const whole = (parts[0] || '0').replace(/\D/g, '') || '0';
  const fracRaw = (parts[1] || '').replace(/\D/g, '');
  const fracPadded = (fracRaw + '0'.repeat(safeDec)).slice(0, safeDec);
  try {
    return BigInt(whole) * (10n ** BigInt(safeDec)) + BigInt(fracPadded || '0');
  } catch {
    return 0n;
  }
}

async function formatSolanaSimulationError(err: any, connection?: Connection): Promise<Error> {
  const isId = getStoredAppLanguage() === 'id';
  let logs: string[] = Array.isArray(err?.logs) ? err.logs : [];
  if ((!logs || logs.length === 0) && connection && typeof err?.getLogs === 'function') {
    try {
      const fetchedLogs = await err.getLogs(connection);
      if (Array.isArray(fetchedLogs)) logs = fetchedLogs;
    } catch {}
  } else if ((!logs || logs.length === 0) && err instanceof SendTransactionError && connection) {
    try {
      const fetchedLogs = await err.getLogs(connection);
      if (Array.isArray(fetchedLogs)) logs = fetchedLogs;
    } catch {}
  }

  const rawMsg = String(err?.message || err || '');
  const combined = `${rawMsg}\n${logs.join('\n')}`.toLowerCase();

  if (combined.includes('insufficient funds for rent') || combined.includes('rent')) {
    return new Error(
      isId
        ? 'Saldo tujuan atau biaya rent Solana tidak mencukupi. Alamat Solana baru (0 SOL) membutuhkan minimal ~0.000891 SOL untuk aktivasi akun, sedangkan alamat yang sudah aktif bisa menerima mulai dari 0.000000001 SOL.'
        : 'Insufficient funds for Solana account rent. A brand-new empty Solana address (0 SOL) requires at least ~0.000891 SOL to initialize, whereas active addresses can receive any amount down to 0.000000001 SOL.'
    );
  }
  if (combined.includes('insufficient lamports') || combined.includes('attempt to debit an account') || combined.includes('insufficient funds')) {
    return new Error(
      isId
        ? 'Saldo SOL di jaringan Solana tidak mencukupi untuk nominal transfer ditambah biaya transaksi jaringan (0.000005 SOL).'
        : 'Insufficient SOL balance on Solana to cover transfer amount plus network transaction fee (0.000005 SOL).'
    );
  }

  const cleanMsg = rawMsg
    .replace(/Catch the `SendTransactionError` and call `getLogs\(\)` on it for full details\.?/gi, '')
    .trim();
  const logHint = logs.length > 0 ? ` (${logs[logs.length - 1]})` : '';
  return new Error(`${cleanMsg || (isId ? 'Simulasi transaksi Solana gagal.' : 'Solana transaction simulation failed.')}${logHint}`);
}

/**
 * Broadcasts a real on-chain transaction on the Solana network via redundant RPCs + server relay
 */
export async function sendRealSolanaTransaction(
  senderPrivateKeyHex: string,
  toSolanaAddress: string,
  amountSol: number | string
): Promise<{ signature: string; explorerUrl: string }> {
  const isId = getStoredAppLanguage() === 'id';
  const cleanTo = toSolanaAddress.trim();
  const keypair = getSolanaKeypairFromPrivateKey(senderPrivateKeyHex);
  const toPubkey = new PublicKey(cleanTo);
  const requestedLamportsBig = decimalToRawUnits(amountSol, 9);
  if (requestedLamportsBig <= 0n) {
    throw new Error(isId ? 'Nominal SOL harus minimal 0.000000001 SOL (1 lamport).' : 'SOL amount must be at least 0.000000001 SOL (1 lamport).');
  }
  const requestedLamports = Number(requestedLamportsBig);
  if (!Number.isSafeInteger(requestedLamports) || requestedLamports <= 0) {
    throw new Error(isId ? 'Nominal lamports SOL tidak valid.' : 'Invalid SOL lamports amount.');
  }

  let lastErr: any = null;
  const broadcastPool = buildSolanaRpcPool();
  for (const endpoint of broadcastPool) {
    try {
      const connection = makeSafeSolanaConnection(endpoint, 9000);
      const [senderLamports, toAccountInfo, blockhashRes] = await Promise.all([
        connection.getBalance(keypair.publicKey, 'confirmed'),
        connection.getAccountInfo(toPubkey, 'confirmed').catch(() => null),
        connection.getLatestBlockhash('confirmed')
      ]);

      const BASE_TX_FEE_LAMPORTS = 5000;
      let sendLamports = requestedLamports;

      // Auto-sweep exact max sendable when user sends full/near-full SOL balance
      if (senderLamports > BASE_TX_FEE_LAMPORTS && requestedLamports <= senderLamports && requestedLamports + BASE_TX_FEE_LAMPORTS > senderLamports) {
        sendLamports = senderLamports - BASE_TX_FEE_LAMPORTS;
      }

      if (sendLamports <= 0 || senderLamports < sendLamports + BASE_TX_FEE_LAMPORTS) {
        const availSol = (senderLamports / LAMPORTS_PER_SOL).toFixed(9).replace(/\.?0+$/, '') || '0';
        const needSol = ((sendLamports + BASE_TX_FEE_LAMPORTS) / LAMPORTS_PER_SOL).toFixed(9).replace(/\.?0+$/, '');
        throw new Error(
          isId
            ? `Saldo SOL on-chain (${availSol} SOL) tidak cukup untuk mengirim + biaya transaksi Solana 0.000005 SOL (total dibutuhkan ${needSol} SOL).`
            : `On-chain SOL balance (${availSol} SOL) is insufficient to cover amount + 0.000005 SOL Solana fee (total needed ${needSol} SOL).`
        );
      }

      // Check Solana protocol rent-exempt rule when recipient address has 0 SOL
      if (!toAccountInfo || toAccountInfo.lamports === 0) {
        const rentExemptMin = await connection.getMinimumBalanceForRentExemption(0).catch(() => 890880);
        if (sendLamports < rentExemptMin) {
          const minSolStr = (rentExemptMin / LAMPORTS_PER_SOL).toFixed(6).replace(/\.?0+$/, '');
          throw new Error(
            isId
              ? `Alamat tujuan belum pernah aktif di Solana (0 SOL), sehingga protokol Solana mewajibkan minimal ${minSolStr} SOL untuk mengaktifkan akun baru. Untuk kirim saldo kecil (<${minSolStr} SOL), gunakan alamat tujuan yang sudah aktif memiliki SOL.`
              : `Destination address is new/uninitialized on Solana (0 SOL), so Solana protocol requires at least ${minSolStr} SOL for account rent-exemption. Smaller amounts can be sent to any already-active Solana address.`
          );
        }
      }

      const transaction = new Transaction({
        recentBlockhash: blockhashRes.blockhash,
        feePayer: keypair.publicKey
      }).add(
        SystemProgram.transfer({
          fromPubkey: keypair.publicKey,
          toPubkey,
          lamports: sendLamports
        })
      );
      transaction.sign(keypair);
      const rawTx = transaction.serialize();
      try {
        const signature = await connection.sendRawTransaction(rawTx, {
          skipPreflight: false,
          preflightCommitment: 'confirmed'
        });
        return {
          signature,
          explorerUrl: `https://solscan.io/tx/${signature}`
        };
      } catch (sendErr: any) {
        const parsedErr = await formatSolanaSimulationError(sendErr, connection);
        throw parsedErr;
      }
    } catch (err: any) {
      if (isDeterministicSolanaError(err)) {
        throw err;
      }
      lastErr = err;
      continue;
    }
  }
  throw lastErr || new Error(
    isId
      ? 'Gagal menyiarkan transaksi ke RPC Solana Mainnet.'
      : 'Failed to broadcast transaction to Solana Mainnet RPC.'
  );
}

/**
 * Broadcasts a real on-chain SPL Token transfer on Solana Mainnet (with idempotent ATA creation if needed)
 */
export async function sendRealSolanaSplTransaction(
  senderPrivateKeyHex: string,
  mintAddress: string,
  toSolanaAddress: string,
  amountUi: number | string,
  decimals: number = 6
): Promise<{ signature: string; explorerUrl: string }> {
  const isId = getStoredAppLanguage() === 'id';
  const keypair = getSolanaKeypairFromPrivateKey(senderPrivateKeyHex);
  const mintPubkey = new PublicKey(mintAddress.trim());
  const toPubkey = new PublicKey(toSolanaAddress.trim());

  const [fromAta] = PublicKey.findProgramAddressSync(
    [keypair.publicKey.toBytes(), SPL_TOKEN_PROGRAM_ID.toBytes(), mintPubkey.toBytes()],
    SPL_ASSOCIATED_TOKEN_PROGRAM_ID
  );
  const [toAta] = PublicKey.findProgramAddressSync(
    [toPubkey.toBytes(), SPL_TOKEN_PROGRAM_ID.toBytes(), mintPubkey.toBytes()],
    SPL_ASSOCIATED_TOKEN_PROGRAM_ID
  );

  const safeDec = Math.max(0, Math.min(9, Math.floor(decimals)));
  const rawAmount = decimalToRawUnits(amountUi, safeDec);
  if (rawAmount <= 0n) {
    throw new Error(isId ? 'Nominal token SPL tidak valid.' : 'Invalid SPL token amount.');
  }

  // SPL Token TransferChecked instruction: discriminator = 12, amount u64 LE, decimals u8
  const transferData = new Uint8Array(10);
  transferData[0] = 12;
  transferData.set(writeUint64LE(rawAmount), 1);
  transferData[9] = safeDec & 0xff;

  const SYSTEM_RENT_SYSVAR = new PublicKey('SysvarRent111111111111111111111111111111111');
  const broadcastPool = buildSolanaRpcPool();
  let lastErr: any = null;

  for (const endpoint of broadcastPool) {
    try {
      const connection = makeSafeSolanaConnection(endpoint, 10000);
      const [senderLamports, toAtaInfo, blockhashRes] = await Promise.all([
        connection.getBalance(keypair.publicKey, 'confirmed'),
        connection.getAccountInfo(toAta, 'confirmed'),
        connection.getLatestBlockhash('confirmed')
      ]);

      const neededSolLamports = toAtaInfo ? 5000 : 2044280;
      if (senderLamports < neededSolLamports) {
        const availSol = (senderLamports / LAMPORTS_PER_SOL).toFixed(6).replace(/\.?0+$/, '') || '0';
        const reqSol = (neededSolLamports / LAMPORTS_PER_SOL).toFixed(5).replace(/\.?0+$/, '');
        throw new Error(
          isId
            ? `Saldo gas SOL (${availSol} SOL) tidak cukup. Diperlukan ~${reqSol} SOL ${toAtaInfo ? 'untuk biaya jaringan' : 'untuk aktivasi akun token tujuan'}.`
            : `Insufficient SOL gas (${availSol} SOL). Need ~${reqSol} SOL ${toAtaInfo ? 'for network fee' : 'to initialize recipient token account'}.`
        );
      }

      const tx = new Transaction({
        recentBlockhash: blockhashRes.blockhash,
        feePayer: keypair.publicKey
      });

      if (!toAtaInfo) {
        // Create Associated Token Account idempotently (instruction discriminator = 1)
        tx.add(
          new TransactionInstruction({
            keys: [
              { pubkey: keypair.publicKey, isSigner: true, isWritable: true },
              { pubkey: toAta, isSigner: false, isWritable: true },
              { pubkey: toPubkey, isSigner: false, isWritable: false },
              { pubkey: mintPubkey, isSigner: false, isWritable: false },
              { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
              { pubkey: SPL_TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
              { pubkey: SYSTEM_RENT_SYSVAR, isSigner: false, isWritable: false }
            ],
            programId: SPL_ASSOCIATED_TOKEN_PROGRAM_ID,
            data: new Uint8Array([1]) as any
          })
        );
      }

      tx.add(
        new TransactionInstruction({
          keys: [
            { pubkey: fromAta, isSigner: false, isWritable: true },
            { pubkey: mintPubkey, isSigner: false, isWritable: false },
            { pubkey: toAta, isSigner: false, isWritable: true },
            { pubkey: keypair.publicKey, isSigner: true, isWritable: false }
          ],
          programId: SPL_TOKEN_PROGRAM_ID,
          data: transferData as any
        })
      );

      tx.sign(keypair);
      const rawTx = tx.serialize();
      try {
        const signature = await connection.sendRawTransaction(rawTx, {
          skipPreflight: false,
          preflightCommitment: 'confirmed'
        });
        return {
          signature,
          explorerUrl: `https://solscan.io/tx/${signature}`
        };
      } catch (sendErr: any) {
        const parsedErr = await formatSolanaSimulationError(sendErr, connection);
        throw parsedErr;
      }
    } catch (err: any) {
      if (isDeterministicSolanaError(err)) {
        throw err;
      }
      lastErr = err;
      continue;
    }
  }

  throw lastErr || new Error(
    isId
      ? 'Gagal menyiarkan transaksi SPL Token ke RPC Solana Mainnet.'
      : 'Failed to broadcast SPL Token transaction to Solana Mainnet RPC.'
  );
}

const SPL_TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const SPL_ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');

function writeUint64LE(value: bigint): Uint8Array {
  const out = new Uint8Array(8);
  let v = value;
  for (let i = 0; i < 8; i++) {
    out[i] = Number(v & 0xffn);
    v >>= 8n;
  }
  return out;
}

function buildInitializeMint2Data(decimals: number, mintAuthority: PublicKey): Uint8Array {
  // SPL Token InitializeMint2 layout:
  // [0] discriminator = 20
  // [1] decimals (u8)
  // [2..34] mint_authority (32 bytes)
  // [34] freeze_authority COption tag = 0 (None)
  const data = new Uint8Array(35);
  data[0] = 20;
  data[1] = decimals & 0xff;
  data.set(mintAuthority.toBytes(), 2);
  data[34] = 0;
  return data;
}

function buildMintToData(rawAmount: bigint): Uint8Array {
  // SPL Token MintTo layout:
  // [0] discriminator = 7
  // [1..9] amount (u64 LE)
  const data = new Uint8Array(9);
  data[0] = 7;
  data.set(writeUint64LE(rawAmount), 1);
  return data;
}

export interface DeploySolanaSplTokenParams {
  senderPrivateKeyHex?: string;
  useExternalSolanaWallet?: boolean;
  decimals: number;
  totalSupply: string;
  treasuryRecipientAddress: string;
  creationFeeSol: number;
  onProgress?: (stage: 'checking_balance' | 'broadcasting_fee' | 'deploying_contract' | 'verifying_onchain', msg: string) => void;
}

export interface DeploySolanaSplTokenResult {
  mintAddress: string;
  ataAddress: string;
  creatorSolAddress: string;
  signature: string;
  slot?: number;
  explorerTokenUrl: string;
  explorerTxUrl: string;
}

/**
 * Deploys an authentic SPL Token Mint directly on Solana Mainnet-Beta:
 * 1. Verifies real on-chain SOL balance (creation fee + Mint rent + ATA rent + tx fee)
 * 2. Builds atomic transaction: optional creation fee transfer + CreateAccount(Mint) + InitializeMint2 + CreateATA + MintTo
 * 3. Broadcasts across redundant Solana RPC nodes (including /api/solana-rpc relay fallback)
 * 4. Confirms signature finality & verifies Mint account + totalSupply directly on-chain
 */
export async function deployRealSolanaSplToken(
  params: DeploySolanaSplTokenParams
): Promise<DeploySolanaSplTokenResult> {
  const isId = getStoredAppLanguage() === 'id';
  const cleanSupplyStr = params.totalSupply.replace(/,/g, '').trim();
  if (!/^\d+$/.test(cleanSupplyStr) || BigInt(cleanSupplyStr) <= 0n) {
    throw new Error(
      isId
        ? 'Total pasokan SPL Token Solana harus berupa bilangan bulat positif.'
        : 'Solana SPL Token total supply must be a positive whole number.'
    );
  }
  const decimals = Math.max(0, Math.min(9, Math.floor(Number(params.decimals) || 9)));
  const rawUnits = BigInt(cleanSupplyStr) * (10n ** BigInt(decimals));
  const MAX_U64 = 18446744073709551615n;
  if (rawUnits > MAX_U64) {
    throw new Error(
      isId
        ? `Total pasokan (${cleanSupplyStr}) dengan ${decimals} desimal melebihi batas maksimum uint64 SPL Token Solana (~18.44 Miliar jika desimal 9). Kurangi jumlah pasokan atau gunakan desimal 6.`
        : `Total supply (${cleanSupplyStr}) with ${decimals} decimals exceeds Solana SPL uint64 maximum (~18.44 Billion at 9 decimals). Reduce supply or use 6 decimals.`
    );
  }

  let payerKeypair: Keypair | null = null;
  let externalSolanaProvider: any = null;
  let payerPubkey: PublicKey;

  if (params.senderPrivateKeyHex) {
    payerKeypair = getSolanaKeypairFromPrivateKey(params.senderPrivateKeyHex);
    payerPubkey = payerKeypair.publicKey;
  } else if (params.useExternalSolanaWallet && typeof window !== 'undefined') {
    const win = window as any;
    const solProvider = win.solana || win.phantom?.solana;
    if (!solProvider) {
      throw new Error(
        isId
          ? 'Dompet Solana eksternal (Phantom) tidak ditemukan dan kunci privat internal belum terbuka.'
          : 'External Solana wallet (Phantom) not found and internal private key is not unlocked.'
      );
    }
    if (!solProvider.isConnected) {
      await solProvider.connect();
    }
    if (!solProvider.publicKey) {
      throw new Error(isId ? 'Gagal mendapatkan alamat publik dari dompet Phantom.' : 'Failed to retrieve public address from Phantom wallet.');
    }
    externalSolanaProvider = solProvider;
    payerPubkey = new PublicKey(solProvider.publicKey.toString());
  } else {
    throw new Error(
      isId
        ? 'Kunci dompet Solana tidak tersedia. Harap buka kunci dompet dengan PIN atau sambungkan Phantom Wallet.'
        : 'Solana wallet key unavailable. Please unlock your wallet with PIN or connect Phantom Wallet.'
    );
  }

  const creatorSolAddress = payerPubkey.toBase58();
  const safeTreasuryStr = isValidSolanaAddress(params.treasuryRecipientAddress)
    ? params.treasuryRecipientAddress.trim()
    : deriveSolanaAddress(params.treasuryRecipientAddress);
  const treasuryPubkey = new PublicKey(safeTreasuryStr);

  const activeNode = getActiveSolanaNode();
  const originProxy = typeof window !== 'undefined' && window.location?.origin
    ? `${window.location.origin}/api/solana-rpc`
    : null;
  const endpointPool = [
    ...(originProxy ? [originProxy] : []),
    activeNode,
    ...SOLANA_RPC_ENDPOINTS.filter(u => u !== activeNode)
  ];

  const makeConnection = (url: string) =>
    new Connection(url, {
      commitment: 'confirmed',
      fetch: (fetchUrl, options) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);
        return fetch(fetchUrl, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
      }
    });

  // 1. Check live on-chain SOL balance and rent requirements across redundant RPCs
  params.onProgress?.(
    'checking_balance',
    isId
      ? `Memeriksa saldo SOL on-chain untuk ${creatorSolAddress.slice(0, 6)}...${creatorSolAddress.slice(-4)}...`
      : `Checking on-chain SOL balance for ${creatorSolAddress.slice(0, 6)}...${creatorSolAddress.slice(-4)}...`
  );

  let connection: Connection | null = null;
  let balanceLamports = 0;
  let mintRentLamports = 1461600;
  let ataRentLamports = 2039280;
  let balanceCheckSucceeded = false;

  for (const endpoint of endpointPool) {
    try {
      const conn = makeConnection(endpoint);
      const [bal, mRent, aRent] = await Promise.all([
        conn.getBalance(payerPubkey, 'confirmed'),
        conn.getMinimumBalanceForRentExemption(82),
        conn.getMinimumBalanceForRentExemption(165)
      ]);
      connection = conn;
      balanceLamports = bal;
      mintRentLamports = mRent || 1461600;
      ataRentLamports = aRent || 2039280;
      balanceCheckSucceeded = true;
      break;
    } catch {
      continue;
    }
  }

  if (!balanceCheckSucceeded || !connection) {
    throw new Error(
      isId
        ? 'Gagal terhubung ke node RPC Solana Mainnet untuk memeriksa saldo SOL on-chain. Silakan periksa koneksi atau pilih node RPC Solana lainnya.'
        : 'Failed to connect to Solana Mainnet RPC node to check on-chain SOL balance. Please check your connection or select another Solana RPC node.'
    );
  }

  const feeSol = Math.max(0, Number(params.creationFeeSol) || 0);
  const feeLamports = treasuryPubkey.equals(payerPubkey) ? 0 : Math.round(feeSol * LAMPORTS_PER_SOL);
  const txNetworkFeeReserve = 25000; // ~0.000025 SOL for 2 signatures
  const totalRequiredLamports = feeLamports + mintRentLamports + ataRentLamports + txNetworkFeeReserve;

  const balanceSol = balanceLamports / LAMPORTS_PER_SOL;
  const requiredSol = totalRequiredLamports / LAMPORTS_PER_SOL;

  if (balanceLamports < totalRequiredLamports) {
    throw new Error(
      isId
        ? `Saldo SOL On-Chain tidak mencukupi untuk mendaftarkan SPL Token Mint di Solana Mainnet. ` +
          `Saldo Anda (${creatorSolAddress}): ${balanceSol.toFixed(6)} SOL, dibutuhkan minimal ${requiredSol.toFixed(6)} SOL ` +
          `(biaya pembuatan ${feeSol} SOL + sewa akun Mint/ATA ~0.0035 SOL + gas). ` +
          `Silakan deposit SOL ke alamat Solana Anda sebelum melanjutkan.`
        : `Insufficient on-chain SOL balance to register SPL Token Mint on Solana Mainnet. ` +
          `Your balance (${creatorSolAddress}): ${balanceSol.toFixed(6)} SOL, minimum required ${requiredSol.toFixed(6)} SOL ` +
          `(creation fee ${feeSol} SOL + Mint/ATA rent ~0.0035 SOL + gas). ` +
          `Please deposit SOL to your Solana address before continuing.`
    );
  }

  // 2. Construct atomic SPL Token creation transaction
  params.onProgress?.(
    'deploying_contract',
    isId
      ? 'Menyiapkan transaksi SPL Token Mint + Associated Token Account di Solana Mainnet...'
      : 'Preparing SPL Token Mint + Associated Token Account transaction on Solana Mainnet...'
  );
  const mintKeypair = Keypair.generate();
  const mintPubkey = mintKeypair.publicKey;
  const [ataPubkey] = PublicKey.findProgramAddressSync(
    [payerPubkey.toBytes(), SPL_TOKEN_PROGRAM_ID.toBytes(), mintPubkey.toBytes()],
    SPL_ASSOCIATED_TOKEN_PROGRAM_ID
  );

  const instructions: TransactionInstruction[] = [];

  if (feeLamports > 0) {
    instructions.push(
      SystemProgram.transfer({
        fromPubkey: payerPubkey,
        toPubkey: treasuryPubkey,
        lamports: feeLamports
      })
    );
  }

  // Create Mint account (82 bytes)
  instructions.push(
    SystemProgram.createAccount({
      fromPubkey: payerPubkey,
      newAccountPubkey: mintPubkey,
      lamports: mintRentLamports,
      space: 82,
      programId: SPL_TOKEN_PROGRAM_ID
    })
  );

  // InitializeMint2 (no Rent sysvar needed)
  instructions.push(
    new TransactionInstruction({
      keys: [{ pubkey: mintPubkey, isSigner: false, isWritable: true }],
      programId: SPL_TOKEN_PROGRAM_ID,
      data: buildInitializeMint2Data(decimals, payerPubkey) as any
    })
  );

  // Create Associated Token Account for creator
  instructions.push(
    new TransactionInstruction({
      keys: [
        { pubkey: payerPubkey, isSigner: true, isWritable: true },
        { pubkey: ataPubkey, isSigner: false, isWritable: true },
        { pubkey: payerPubkey, isSigner: false, isWritable: false },
        { pubkey: mintPubkey, isSigner: false, isWritable: false },
        { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        { pubkey: SPL_TOKEN_PROGRAM_ID, isSigner: false, isWritable: false }
      ],
      programId: SPL_ASSOCIATED_TOKEN_PROGRAM_ID,
      data: new Uint8Array(0) as any
    })
  );

  // Mint initial supply to creator ATA
  instructions.push(
    new TransactionInstruction({
      keys: [
        { pubkey: mintPubkey, isSigner: false, isWritable: true },
        { pubkey: ataPubkey, isSigner: false, isWritable: true },
        { pubkey: payerPubkey, isSigner: true, isWritable: false }
      ],
      programId: SPL_TOKEN_PROGRAM_ID,
      data: buildMintToData(rawUnits) as any
    })
  );

  let signature = '';
  let lastBroadcastErr: any = null;

  for (const endpoint of endpointPool) {
    try {
      const conn = makeConnection(endpoint);
      const { blockhash } = await conn.getLatestBlockhash('confirmed');
      const tx = new Transaction({
        recentBlockhash: blockhash,
        feePayer: payerPubkey
      });
      tx.add(...instructions);

      let rawTx: Uint8Array;
      if (payerKeypair) {
        tx.sign(payerKeypair, mintKeypair);
        rawTx = tx.serialize();
      } else {
        tx.partialSign(mintKeypair);
        const signedTx = await externalSolanaProvider.signTransaction(tx);
        rawTx = signedTx.serialize();
      }

      signature = await conn.sendRawTransaction(rawTx, {
        skipPreflight: false,
        preflightCommitment: 'confirmed'
      });
      connection = conn;
      break;
    } catch (err: any) {
      lastBroadcastErr = err;
      continue;
    }
  }

  if (!signature) {
    throw new Error(
      isId
        ? `Gagal menyiarkan transaksi SPL Token ke jaringan Solana: ${lastBroadcastErr?.message || lastBroadcastErr || 'RPC error'}`
        : `Failed to broadcast SPL Token transaction to Solana: ${lastBroadcastErr?.message || lastBroadcastErr || 'RPC error'}`
    );
  }

  // 3. Poll RPC for finality confirmation & verify on-chain Mint account
  params.onProgress?.(
    'verifying_onchain',
    isId
      ? `Menunggu konfirmasi finalitas blok Solana (${signature.slice(0, 8)}...)...`
      : `Awaiting Solana block finality confirmation (${signature.slice(0, 8)}...)...`
  );

  let confirmedSlot: number | undefined;
  let isConfirmed = false;
  for (let attempt = 0; attempt < 25; attempt++) {
    try {
      const statuses = await callSolanaRpc<{ value: Array<{ slot: number; confirmationStatus?: string; err: any } | null> }>(
        'getSignatureStatuses',
        [[signature], { searchTransactionHistory: true }],
        5000
      );
      const st = statuses?.value?.[0];
      if (st) {
        if (st.err) {
          throw new Error(
            isId
              ? `Transaksi Solana ditolak on-chain: ${JSON.stringify(st.err)}`
              : `Solana transaction rejected on-chain: ${JSON.stringify(st.err)}`
          );
        }
        if (st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized') {
          confirmedSlot = st.slot;
          isConfirmed = true;
          break;
        }
      }
    } catch (err: any) {
      if (err?.message?.includes('ditolak on-chain') || err?.message?.includes('rejected on-chain')) throw err;
    }
    await new Promise(r => setTimeout(r, 1500));
  }

  // Fallback check via getAccountInfo on the newly created mintPubkey
  const mintAddress = mintPubkey.toBase58();
  let mintVerified = false;
  for (let check = 0; check < 6; check++) {
    try {
      const supplyInfo = await fetchSolanaTokenSupply(mintAddress);
      if (supplyInfo && BigInt(supplyInfo.supply) === rawUnits) {
        mintVerified = true;
        break;
      }
    } catch {}
    await new Promise(r => setTimeout(r, 1200));
  }

  if (!isConfirmed && !mintVerified) {
    throw new Error(
      isId
        ? `Transaksi dikirim (${signature}) namun belum terverifikasi di validator Solana. Periksa status transaksi di Solscan sebelum mengulang.`
        : `Transaction sent (${signature}) but not yet verified by Solana validators. Check status on Solscan before retrying.`
    );
  }

  return {
    mintAddress,
    ataAddress: ataPubkey.toBase58(),
    creatorSolAddress,
    signature,
    slot: confirmedSlot,
    explorerTokenUrl: `https://solscan.io/token/${mintAddress}`,
    explorerTxUrl: `https://solscan.io/tx/${signature}`
  };
}

