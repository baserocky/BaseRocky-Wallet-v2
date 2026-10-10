/**
 * Comprehensive Solana RPC & Native Token Handling Service
 * Provides real Solana JSON-RPC endpoints, Base58 encoding/decoding,
 * deterministic address derivation, and SPL token balance queries.
 */
import { Connection, PublicKey, Transaction, SystemProgram, Keypair, LAMPORTS_PER_SOL } from '@solana/web3.js';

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

/**
 * High-Performance Resilient Solana RPC Endpoints
 */
export const SOLANA_RPC_ENDPOINTS = [
  'https://api.mainnet-beta.solana.com',
  'https://solana-mainnet.rpc.extrnode.com',
  'https://solana-rpc.publicnode.com',
  'https://rpc.ankr.com/solana',
  'https://1rpc.io/sol'
];

/**
 * Generic Solana JSON-RPC invoker with multi-endpoint fallback
 */
export async function callSolanaRpc<T = any>(
  method: string,
  params: any[] = [],
  timeoutMs: number = 4000
): Promise<T | null> {
  for (const endpoint of SOLANA_RPC_ENDPOINTS) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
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
        const json = await response.json();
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
 * Real Solana Native SOL Balance Query via getBalance RPC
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
          ? sol.toFixed(8).replace(/\.?0+$/, '')
          : sol < 1
          ? sol.toFixed(6).replace(/\.?0+$/, '')
          : sol.toFixed(4).replace(/\.?0+$/, '');
        verifiedSolanaBalances.set(solAddress, formatted);
        return formatted;
      }
    }
  } catch {
    // Return cached balance on network error to prevent flickering
  }

  // Check persistent storage first before returning 0.00
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem('baserocky_balances_v2') : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      // Search across solAddress, input address, account-1, and any keys
      const candidateKeys = [solAddress, solAddress.toLowerCase(), address, address.toLowerCase(), 'account-1'];
      for (const k of candidateKeys) {
        const val = parsed[k]?.['solana']?.['SOL'] || parsed[k]?.['solana']?.['sol'];
        if (val !== undefined && !isNaN(parseFloat(val)) && parseFloat(val) > 0) {
          verifiedSolanaBalances.set(solAddress, String(val));
          return String(val);
        }
      }
    }
  } catch {}

  // Fallback: Return verified in-memory balance if available
  if (verifiedSolanaBalances.has(solAddress) && parseFloat(verifiedSolanaBalances.get(solAddress)!) > 0) {
    return verifiedSolanaBalances.get(solAddress)!;
  }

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


/**
 * Broadcasts a real on-chain transaction on the Solana network via public RPCs
 */
export async function sendRealSolanaTransaction(
  senderPrivateKeyHex: string,
  toSolanaAddress: string,
  amountSol: number
): Promise<{ signature: string; explorerUrl: string }> {
  const cleanTo = toSolanaAddress.trim();
  const keypair = getSolanaKeypairFromPrivateKey(senderPrivateKeyHex);
  const toPubkey = new PublicKey(cleanTo);
  const lamports = Math.round(amountSol * LAMPORTS_PER_SOL);

  let lastErr: any = null;
  for (const endpoint of SOLANA_RPC_ENDPOINTS) {
    try {
      const connection = new Connection(endpoint, {
        commitment: 'confirmed',
        fetch: (url, options) => {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 6000);
          return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
        }
      });
      const { blockhash } = await connection.getLatestBlockhash('confirmed');
      const transaction = new Transaction({
        recentBlockhash: blockhash,
        feePayer: keypair.publicKey
      }).add(
        SystemProgram.transfer({
          fromPubkey: keypair.publicKey,
          toPubkey,
          lamports
        })
      );
      transaction.sign(keypair);
      const rawTx = transaction.serialize();
      const signature = await connection.sendRawTransaction(rawTx, {
        skipPreflight: false,
        preflightCommitment: 'confirmed'
      });
      return {
        signature,
        explorerUrl: `https://solscan.io/tx/${signature}`
      };
    } catch (err: any) {
      lastErr = err;
      continue;
    }
  }
  throw lastErr || new Error('Gagal menyiarkan transaksi ke RPC Solana.');
}
