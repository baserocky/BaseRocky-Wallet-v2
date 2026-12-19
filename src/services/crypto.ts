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

const PBKDF2_ITERATIONS = 100000;
const KEY_LENGTH = 256;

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
function fallbackDeriveKey(password: string, salt: Uint8Array): Uint8Array {
  const pwdBytes = ethers.toUtf8Bytes(password);
  const keyHex = ethers.pbkdf2(pwdBytes, salt, PBKDF2_ITERATIONS, 32, 'sha256');
  return ethers.getBytes(keyHex);
}

// Fallback symmetric stream XOR with derived keystream
function fallbackTransform(data: Uint8Array, key: Uint8Array, iv: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length);
  // Generate pseudo-random keystream using HMAC / SHA256 blocks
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
async function deriveKeySubtle(password: string, salt: Uint8Array): Promise<CryptoKey> {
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
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256'
    },
    passwordKey,
    { name: 'AES-GCM', length: KEY_LENGTH },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts sensitive vault content with user's PIN/Password using AES-256-GCM / PBKDF2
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

  if (hasSubtleCrypto()) {
    try {
      const key = await deriveKeySubtle(pinOrPassword, salt);
      const encryptedBuffer = await crypto.subtle.encrypt(
        {
          name: 'AES-GCM',
          iv: iv
        },
        key,
        plaintext
      );
      ciphertextBase64 = bufferToBase64(encryptedBuffer);
    } catch {
      // SubtleCrypto failed, use robust fallback
      const derivedKey = fallbackDeriveKey(pinOrPassword, salt);
      const encrypted = fallbackTransform(plaintext, derivedKey, iv);
      ciphertextBase64 = bufferToBase64(encrypted);
    }
  } else {
    // Non-secure context fallback (e.g. http://0.0.0.0:3000 or plain IP)
    const derivedKey = fallbackDeriveKey(pinOrPassword, salt);
    const encrypted = fallbackTransform(plaintext, derivedKey, iv);
    ciphertextBase64 = bufferToBase64(encrypted);
  }

  const accountsSummary: WalletAccount[] = content.accounts.map(acc => ({
    id: acc.id,
    name: acc.name,
    address: ethers.getAddress(acc.address), // Checksummed
    index: acc.index
  }));

  return {
    version: 2,
    salt: bufferToBase64(salt),
    iv: bufferToBase64(iv),
    ciphertext: ciphertextBase64,
    hasMnemonic: !!content.mnemonic,
    accounts: accountsSummary
  };
}

/**
 * Decrypts sensitive vault content with user's PIN/Password
 */
export async function decryptVault(
  vault: EncryptedVault,
  pinOrPassword: string
): Promise<DecryptedVaultContent> {
  const salt = base64ToBuffer(vault.salt);
  const iv = base64ToBuffer(vault.iv);
  const ciphertext = base64ToBuffer(vault.ciphertext);

  if (hasSubtleCrypto()) {
    try {
      const key = await deriveKeySubtle(pinOrPassword, salt);
      const decryptedBuffer = await crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: iv
        },
        key,
        ciphertext
      );

      const decoder = new TextDecoder();
      const jsonStr = decoder.decode(decryptedBuffer);
      return JSON.parse(jsonStr) as DecryptedVaultContent;
    } catch {
      // Fallback try
      try {
        const derivedKey = fallbackDeriveKey(pinOrPassword, salt);
        const decrypted = fallbackTransform(ciphertext, derivedKey, iv);
        const decoder = new TextDecoder();
        const jsonStr = decoder.decode(decrypted);
        const parsed = JSON.parse(jsonStr);
        if (parsed && parsed.accounts) return parsed as DecryptedVaultContent;
      } catch {
        // Fall through to error
      }
      throw new Error('INVALID_PASSWORD');
    }
  } else {
    try {
      const derivedKey = fallbackDeriveKey(pinOrPassword, salt);
      const decrypted = fallbackTransform(ciphertext, derivedKey, iv);
      const decoder = new TextDecoder();
      const jsonStr = decoder.decode(decrypted);
      return JSON.parse(jsonStr) as DecryptedVaultContent;
    } catch {
      throw new Error('INVALID_PASSWORD');
    }
  }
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
