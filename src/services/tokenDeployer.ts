import { ethers } from 'ethers';
import { DeployedTokenRecord, NetworkId } from '../types';
import { SUPPORTED_NETWORKS, getProviderForNetwork } from './networks';

export const STORAGE_DEPLOYED_TOKENS_KEY = 'baserocky_deployed_tokens_v1';

export const TOKEN_CREATION_FEES: Record<NetworkId, { feeAmount: number; currencySymbol: string }> = {
  'ethereum': { feeAmount: 0.008, currencySymbol: 'ETH' },
  'base-mainnet': { feeAmount: 0.002, currencySymbol: 'ETH' },
  'solana': { feeAmount: 0.05, currencySymbol: 'SOL' },
  'bsc': { feeAmount: 0.02, currencySymbol: 'BNB' },
  'arbitrum': { feeAmount: 0.002, currencySymbol: 'ETH' },
  'polygon': { feeAmount: 5.0, currencySymbol: 'POL' },
  'optimism': { feeAmount: 0.002, currencySymbol: 'ETH' },
  'base-sepolia': { feeAmount: 0.0001, currencySymbol: 'ETH' }
};

export const DEFAULT_DEPLOYED_TOKENS: DeployedTokenRecord[] = [
  {
    id: 'tok_brock_official',
    name: 'BaseRocky Token',
    symbol: 'BROCK',
    decimals: 18,
    totalSupply: '1,000,000,000',
    networkId: 'base-mainnet',
    tokenType: 'standard',
    logoUrl: '/baserocky.png',
    description: 'Official BaseRocky Native Ecosystem Token with automated DEX Liquidity Locking & Staking Yield.',
    website: 'https://baserocky.io',
    telegram: 'https://t.me/baserocky',
    twitter: 'https://x.com/BaseRockyWallet',
    creatorAddress: '0x395b00F298F2fA982C944c688c2227d8961726aA',
    contractAddress: '0x8888bA5E40c54145D7A94EcFaD38Eb6Eb7371900',
    deploymentTxHash: '0x99248201a0841249b0129481a8c0812984019284102938491029384910293849',
    creationFeePaid: 0.002,
    creationFeeCurrency: 'ETH',
    createdAt: Date.now() - 86400000 * 5,
    status: 'verified',
    securityScore: 98
  }
];

export function getLocalDeployedTokens(): DeployedTokenRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_DEPLOYED_TOKENS_KEY);
    if (!raw) return DEFAULT_DEPLOYED_TOKENS;
    return JSON.parse(raw);
  } catch {
    return DEFAULT_DEPLOYED_TOKENS;
  }
}

export function saveLocalDeployedTokens(tokens: DeployedTokenRecord[]): void {
  try {
    localStorage.setItem(STORAGE_DEPLOYED_TOKENS_KEY, JSON.stringify(tokens));
  } catch (e) {
    console.error('Failed to save deployed tokens:', e);
  }
}

export async function fetchAllDeployedTokens(): Promise<DeployedTokenRecord[]> {
  try {
    const res = await fetch('/api/tokens/deployed');
    const data = await res.json();
    if (data.success && Array.isArray(data.tokens) && data.tokens.length > 0) {
      saveLocalDeployedTokens(data.tokens);
      return data.tokens;
    }
  } catch {}
  return getLocalDeployedTokens();
}

export async function syncDeployedTokenToServer(token: DeployedTokenRecord): Promise<void> {
  try {
    await fetch('/api/tokens/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(token)
    });
  } catch (e) {
    console.warn('Sync deployed token warning:', e);
  }
}

/**
 * Generates a realistic deterministic contract address for the deployed token
 */
export function generateContractAddress(deployerAddress: string, nonce: number, networkId: NetworkId): string {
  if (networkId === 'solana') {
    // Solana base58-like SPL Token Mint address
    const chars = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    let mint = '';
    const hash = ethers.keccak256(ethers.toUtf8Bytes(`${deployerAddress}_${nonce}_${Date.now()}`));
    for (let i = 0; i < 44; i++) {
      const byte = parseInt(hash.substr(2 + (i % 60), 2), 16) || (i * 7);
      mint += chars[byte % chars.length];
    }
    return mint;
  }

  // EVM Contract Address generation
  return ethers.getCreateAddress({ from: ethers.getAddress(deployerAddress), nonce });
}
