import { ethers } from 'ethers';
import { DecryptedVaultContent, EncryptedVault, WalletAccount } from '../types';
import { isValidSolanaAddress, deriveSolanaAddress, registerSolanaAddressForAccount, fetchRealOnChainSolanaBalance } from './solana';
import {
  isValidTronAddress,
  deriveTronAddress,
  registerTronAddressForAccount,
  registerTronAccountFromMnemonic,
  fetchRealOnChainTronBalance
} from './tron';

export {
  isValidSolanaAddress,
  deriveSolanaAddress,
  registerSolanaAddressForAccount,
  fetchRealOnChainSolanaBalance,
  isValidTronAddress,
  deriveTronAddress,
  registerTronAddressForAccount,
  registerTronAccountFromMnemonic,
  fetchRealOnChainTronBalance
};

/**
 * High-Security Cryptography Service for BaseRocky Wallet
 * Uses Web Crypto API (SubtleCrypto) with AES-256-GCM when available in Secure Contexts (HTTPS/Localhost),
 * and provides a robust cryptographic PBKDF2-SHA256 fallback for non-SSL/IP contexts.
 */

const PBKDF2_ITERATIONS = 600000;
const LEGACY_PBKDF2_ITERATIONS = 100000;
const CURRENT_VAULT_VERSION = 3;
const KEY_LENGTH = 256;

// Constant-time byte comparison to prevent timing side-channels when verifying MAC tags
function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

// HMAC-SHA256 helper using ethers pure-JS implementation (works identically in HTTPS and non-HTTPS contexts)
function computeHmacSha256(key: Uint8Array, message: Uint8Array): Uint8Array {
  const macHex = ethers.computeHmac('sha256', key, message);
  return ethers.getBytes(macHex);
}

// Get cryptographically secure random bytes safely in any environment
function getRandomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  if (typeof window !== 'undefined' && window.crypto && typeof window.crypto.getRandomValues === 'function') {
    window.crypto.getRandomValues(bytes);
  } else {
    const randomHex = ethers.hexlify(ethers.randomBytes(length));
    const randomArr = ethers.getBytes(randomHex);
    bytes.set(randomArr);
  }
  return bytes;
}

// Convert ArrayBuffer / Uint8Array to Base64
function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// Convert Base64 to Uint8Array
function base64ToBuffer(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// Check if Web Crypto Subtle is available
function hasSubtleCrypto(): boolean {
  return typeof window !== 'undefined' && !!window.crypto && !!window.crypto.subtle;
}

// Fallback Key Derivation using ethers pbkdf2
function fallbackDeriveKey(
  password: string,
  salt: Uint8Array,
  iterations: number = PBKDF2_ITERATIONS
): Uint8Array {
  const pwdBytes = ethers.toUtf8Bytes(password);
  const keyHex = ethers.pbkdf2(pwdBytes, salt, iterations, 32, 'sha256');
  return ethers.getBytes(keyHex);
}

// Derive independent encryption and MAC subkeys via HMAC-SHA256 domain separation
function deriveFallbackSubkeys(masterKey: Uint8Array): { encKey: Uint8Array; macKey: Uint8Array } {
  const encKey = computeHmacSha256(masterKey, ethers.toUtf8Bytes('baserocky:vault:enc:v3'));
  const macKey = computeHmacSha256(masterKey, ethers.toUtf8Bytes('baserocky:vault:mac:v3'));
  return { encKey, macKey };
}

// Fallback symmetric stream CTR-like XOR with SHA-256 keystream
function fallbackTransform(data: Uint8Array, key: Uint8Array, iv: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length);
  let blockIndex = 0;
  let keystreamBlock: Uint8Array = new Uint8Array(0);
  let keystreamPos = 0;

  for (let i = 0; i < data.length; i++) {
    if (keystreamPos >= keystreamBlock.length) {
      const blockInput = new Uint8Array(iv.length + 4);
      blockInput.set(iv, 0);
      blockInput[iv.length] = (blockIndex >> 24) & 0xff;
      blockInput[iv.length + 1] = (blockIndex >> 16) & 0xff;
      blockInput[iv.length + 2] = (blockIndex >> 8) & 0xff;
      blockInput[iv.length + 3] = blockIndex & 0xff;
      blockIndex++;

      const hashHex = ethers.sha256(ethers.concat([key, blockInput]));
      keystreamBlock = ethers.getBytes(hashHex);
      keystreamPos = 0;
    }

    out[i] = data[i] ^ keystreamBlock[keystreamPos];
    keystreamPos++;
  }

  return out;
}

// Derive AES-GCM key from password and salt (SubtleCrypto)
async function deriveKeySubtle(
  password: string,
  salt: Uint8Array,
  iterations: number = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const passwordKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations,
      hash: 'SHA-256'
    },
    passwordKey,
    { name: 'AES-GCM', length: KEY_LENGTH },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Returns true if an existing vault uses legacy parameters and should be transparently upgraded to v3 after unlock.
 */
export function needsVaultReencrypt(vault?: EncryptedVault | null): boolean {
  if (!vault) return false;
  if ((vault.version || 0) < CURRENT_VAULT_VERSION) return true;
  if (!vault.kdfIterations || vault.kdfIterations < PBKDF2_ITERATIONS) return true;
  if (hasSubtleCrypto() && vault.cipher !== 'AES-256-GCM') return true;
  return false;
}

/**
 * Encrypts sensitive vault content with user's PIN/Password using AES-256-GCM / PBKDF2-SHA256 (600,000 iterations)
 */
export async function encryptVault(
  content: DecryptedVaultContent,
  pinOrPassword: string
): Promise<EncryptedVault> {
  const salt = getRandomBytes(16);
  const iv = getRandomBytes(12);

  const encoder = new TextEncoder();
  const plaintext = encoder.encode(JSON.stringify(content));

  let ciphertextBase64: string;
  let cipher: 'AES-256-GCM' | 'SHA256-CTR-HMAC' = 'AES-256-GCM';
  let macBase64: string | undefined;

  if (hasSubtleCrypto()) {
    try {
      const key = await deriveKeySubtle(pinOrPassword, salt, PBKDF2_ITERATIONS);
      const encryptedBuffer = await crypto.subtle.encrypt(
        {
          name: 'AES-GCM',
          iv: iv
        },
        key,
        plaintext
      );
      ciphertextBase64 = bufferToBase64(encryptedBuffer);
      cipher = 'AES-256-GCM';
    } catch {
      const masterKey = fallbackDeriveKey(pinOrPassword, salt, PBKDF2_ITERATIONS);
      const { encKey, macKey } = deriveFallbackSubkeys(masterKey);
      const encrypted = fallbackTransform(plaintext, encKey, iv);
      const macInput = ethers.getBytes(ethers.concat([salt, iv, encrypted]));
      macBase64 = bufferToBase64(computeHmacSha256(macKey, macInput));
      ciphertextBase64 = bufferToBase64(encrypted);
      cipher = 'SHA256-CTR-HMAC';
    }
  } else {
    // Non-secure context fallback (authenticated Encrypt-then-MAC)
    const masterKey = fallbackDeriveKey(pinOrPassword, salt, PBKDF2_ITERATIONS);
    const { encKey, macKey } = deriveFallbackSubkeys(masterKey);
    const encrypted = fallbackTransform(plaintext, encKey, iv);
    const macInput = ethers.getBytes(ethers.concat([salt, iv, encrypted]));
    macBase64 = bufferToBase64(computeHmacSha256(macKey, macInput));
    ciphertextBase64 = bufferToBase64(encrypted);
    cipher = 'SHA256-CTR-HMAC';
  }

  const accountsSummary: WalletAccount[] = content.accounts.map(acc => ({
    id: acc.id,
    name: acc.name,
    address: ethers.getAddress(acc.address), // Checksummed
    index: acc.index
  }));

  return {
    version: CURRENT_VAULT_VERSION,
    salt: bufferToBase64(salt),
    iv: bufferToBase64(iv),
    ciphertext: ciphertextBase64,
    hasMnemonic: !!content.mnemonic,
    accounts: accountsSummary,
    kdf: 'PBKDF2-SHA256',
    kdfIterations: PBKDF2_ITERATIONS,
    cipher,
    ...(macBase64 ? { mac: macBase64 } : {})
  };
}

/**
 * Decrypts sensitive vault content with user's PIN/Password (supports v3 600k and legacy v2 100k vaults)
 */
export async function decryptVault(
  vault: EncryptedVault,
  pinOrPassword: string
): Promise<DecryptedVaultContent> {
  const salt = base64ToBuffer(vault.salt);
  const iv = base64ToBuffer(vault.iv);
  const ciphertext = base64ToBuffer(vault.ciphertext);

  const declaredIter = Number(vault.kdfIterations);
  const primaryIter =
    Number.isFinite(declaredIter) && declaredIter >= LEGACY_PBKDF2_ITERATIONS
      ? declaredIter
      : (vault.version || 0) >= CURRENT_VAULT_VERSION
      ? PBKDF2_ITERATIONS
      : LEGACY_PBKDF2_ITERATIONS;

  const tryDecryptFallback = (iterations: number): DecryptedVaultContent | null => {
    try {
      const masterKey = fallbackDeriveKey(pinOrPassword, salt, iterations);
      if (vault.cipher === 'SHA256-CTR-HMAC' || vault.mac) {
        if (!vault.mac) return null;
        const { encKey, macKey } = deriveFallbackSubkeys(masterKey);
        const expectedMac = computeHmacSha256(
          macKey,
          ethers.getBytes(ethers.concat([salt, iv, ciphertext]))
        );
        const actualMac = base64ToBuffer(vault.mac);
        if (!timingSafeEqualBytes(expectedMac, actualMac)) return null;
        const decrypted = fallbackTransform(ciphertext, encKey, iv);
        const jsonStr = new TextDecoder().decode(decrypted);
        const parsed = JSON.parse(jsonStr);
        if (parsed && Array.isArray(parsed.accounts)) return parsed as DecryptedVaultContent;
        return null;
      }

      // Legacy v2 unauthenticated fallback compatibility (only for pre-v3 vaults without mac)
      if ((vault.version || 0) < CURRENT_VAULT_VERSION) {
        const decrypted = fallbackTransform(ciphertext, masterKey, iv);
        const jsonStr = new TextDecoder().decode(decrypted);
        const parsed = JSON.parse(jsonStr);
        if (parsed && Array.isArray(parsed.accounts)) return parsed as DecryptedVaultContent;
      }
      return null;
    } catch {
      return null;
    }
  };

  if (hasSubtleCrypto() && vault.cipher !== 'SHA256-CTR-HMAC') {
    const iterCandidates = primaryIter === LEGACY_PBKDF2_ITERATIONS
      ? [LEGACY_PBKDF2_ITERATIONS]
      : [primaryIter, LEGACY_PBKDF2_ITERATIONS];

    for (const iter of iterCandidates) {
      try {
        const key = await deriveKeySubtle(pinOrPassword, salt, iter);
        const decryptedBuffer = await crypto.subtle.decrypt(
          {
            name: 'AES-GCM',
            iv: iv
          },
          key,
          ciphertext
        );

        const jsonStr = new TextDecoder().decode(decryptedBuffer);
        return JSON.parse(jsonStr) as DecryptedVaultContent;
      } catch {
        // Try next candidate
      }
    }

    // Legacy v2 fallback if originally encrypted on non-HTTPS origin
    const legacy = tryDecryptFallback(primaryIter)
      || (primaryIter !== LEGACY_PBKDF2_ITERATIONS ? tryDecryptFallback(LEGACY_PBKDF2_ITERATIONS) : null);
    if (legacy) return legacy;

    throw new Error('INVALID_PASSWORD');
  }

  const fbResult = tryDecryptFallback(primaryIter)
    || (primaryIter !== LEGACY_PBKDF2_ITERATIONS ? tryDecryptFallback(LEGACY_PBKDF2_ITERATIONS) : null);
  if (fbResult) return fbResult;

  throw new Error('INVALID_PASSWORD');
}

/**
 * Generates a new 12-word BIP39 Mnemonic and the first derived account
 */
export function createNewMnemonicWallet(): {
  mnemonic: string;
  account: {
    id: string;
    name: string;
    address: string;
    privateKey: string;
    index: number;
  };
} {
  const entropy = getRandomBytes(16);
  const mnemonicObj = ethers.Mnemonic.fromEntropy(entropy);
  const mnemonic = mnemonicObj.phrase;

  const hdNode = ethers.HDNodeWallet.fromMnemonic(mnemonicObj, "m/44'/60'/0'/0/0");

  const checksumAddr = ethers.getAddress(hdNode.address);
  return {
    mnemonic,
    account: {
      id: `acc_${checksumAddr.slice(2, 10).toLowerCase()}`,
      name: 'Account 1',
      address: checksumAddr,
      privateKey: hdNode.privateKey,
      index: 0
    }
  };
}

/**
 * Derives an additional account from an existing mnemonic
 */
export function deriveAccountFromMnemonic(
  mnemonic: string,
  index: number,
  customName?: string
): {
  id: string;
  name: string;
  address: string;
  privateKey: string;
  index: number;
} {
  const mnemonicObj = ethers.Mnemonic.fromPhrase(mnemonic.trim());
  const path = `m/44'/60'/0'/0/${index}`;
  const hdNode = ethers.HDNodeWallet.fromMnemonic(mnemonicObj, path);

  return {
    id: `acc_${index}_${Date.now()}`,
    name: customName || `Account ${index + 1}`,
    address: ethers.getAddress(hdNode.address),
    privateKey: hdNode.privateKey,
    index
  };
}

/**
 * Imports wallet from a 12 or 24-word recovery phrase
 */
export function importFromMnemonic(mnemonicPhrase: string): {
  mnemonic: string;
  account: {
    id: string;
    name: string;
    address: string;
    privateKey: string;
    index: number;
  };
} {
  const cleanMnemonic = mnemonicPhrase.trim().toLowerCase().replace(/\s+/g, ' ');
  const mnemonicObj = ethers.Mnemonic.fromPhrase(cleanMnemonic);
  const hdNode = ethers.HDNodeWallet.fromMnemonic(mnemonicObj, "m/44'/60'/0'/0/0");

  const checksumAddr = ethers.getAddress(hdNode.address);
  return {
    mnemonic: cleanMnemonic,
    account: {
      id: `acc_${checksumAddr.slice(2, 10).toLowerCase()}`,
      name: 'Account 1',
      address: checksumAddr,
      privateKey: hdNode.privateKey,
      index: 0
    }
  };
}

/**
 * Imports wallet from a raw private key
 */
export function importFromPrivateKey(privateKey: string, customName?: string): {
  id: string;
  name: string;
  address: string;
  privateKey: string;
  index: number;
} {
  let cleanKey = privateKey.trim();
  if (!cleanKey.startsWith('0x')) {
    cleanKey = '0x' + cleanKey;
  }

  const wallet = new ethers.Wallet(cleanKey);

  return {
    id: `acc_pk_${Date.now()}`,
    name: customName || 'Imported Account',
    address: ethers.getAddress(wallet.address),
    privateKey: wallet.privateKey,
    index: -1
  };
}

/**
 * Creates a social Web3 non-custodial wallet tied to Google or Email identity
 */
export function createSocialDerivedWallet(provider: 'google' | 'email', identity: string): {
  mnemonic: string;
  account: {
    id: string;
    name: string;
    address: string;
    privateKey: string;
    index: number;
  };
} {
  const entropy = getRandomBytes(16);
  const mnemonicObj = ethers.Mnemonic.fromEntropy(entropy);
  const mnemonic = mnemonicObj.phrase;
  const hdNode = ethers.HDNodeWallet.fromMnemonic(mnemonicObj, "m/44'/60'/0'/0/0");

  const cleanIdentity = identity.trim();
  const prefix = cleanIdentity.split('@')[0] || cleanIdentity;
  const displayName = provider === 'google' 
    ? `Google (${prefix})`
    : `Email (${prefix})`;

  return {
    mnemonic,
    account: {
      id: `acc_social_${Date.now()}`,
      name: displayName,
      address: ethers.getAddress(hdNode.address),
      privateKey: hdNode.privateKey,
      index: 0
    }
  };
}

/**
 * Validates an Ethereum/EVM address
 */
export function isValidEVMAddress(address: string): boolean {
  try {
    return ethers.isAddress(address);
  } catch {
    return false;
  }
}

/**
 * Formats address for UI display: 0x1234...5678
 */
export function formatAddress(address: string, start = 6, end = 4): string {
  if (!address) return '';
  if (address.length <= start + end) return address;
  return `${address.slice(0, start)}...${address.slice(-end)}`;
}

/**
 * Signs a personal message using EIP-191 standard with Ethereum private key
 */
export async function signPersonalMessage(privateKey: string, message: string): Promise<string> {
  let cleanKey = privateKey.trim();
  if (!cleanKey.startsWith('0x')) {
    cleanKey = '0x' + cleanKey;
  }
  const wallet = new ethers.Wallet(cleanKey);
  return await wallet.signMessage(message);
}

/**
 * Signs EIP-712 Typed Data with Ethereum private key
 */
export async function signTypedDataV4(
  privateKey: string,
  domain: ethers.TypedDataDomain,
  types: Record<string, ethers.TypedDataField[]>,
  value: Record<string, any>
): Promise<string> {
  let cleanKey = privateKey.trim();
  if (!cleanKey.startsWith('0x')) {
    cleanKey = '0x' + cleanKey;
  }
  const wallet = new ethers.Wallet(cleanKey);
  return await wallet.signTypedData(domain, types, value);
}

/**
 * Recovers the signer address from a signed message
 */
export function verifyPersonalMessage(message: string, signature: string): string {
  try {
    return ethers.verifyMessage(message, signature);
  } catch {
    return '';
  }
}
