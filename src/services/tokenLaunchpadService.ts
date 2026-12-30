import { ethers } from 'ethers';
import { NetworkId } from '../types';
import {
  SUPPORTED_NETWORKS,
  executeWithRpcFallback,
  getExplorerTokenUrl,
  getExplorerTxUrl
} from './networks';
import { adminFetch, isAdminSessionActiveSync } from './adminAuthService';
import { MASTER_DEVELOPER_WALLET } from './developerAuth';

export const STORAGE_LAUNCHPAD_FEES_KEY = 'baserocky_launchpad_fees_v1';
export const LAUNCHPAD_FEES_UPDATED_EVENT = 'launchpad_fees_updated';

export interface NetworkLaunchpadFeeConfig {
  presaleListingFee: number;
  dexListingFee: number;
  futuresListingFee: number;
  currencySymbol: string;
  isEnabled: boolean;
}

export type LaunchpadFeesMap = Record<string, NetworkLaunchpadFeeConfig>;

export const DEFAULT_LAUNCHPAD_FEES: LaunchpadFeesMap = {
  'base-mainnet': { presaleListingFee: 0.005, dexListingFee: 0.003, futuresListingFee: 0.01, currencySymbol: 'ETH', isEnabled: true },
  'ethereum': { presaleListingFee: 0.015, dexListingFee: 0.01, futuresListingFee: 0.025, currencySymbol: 'ETH', isEnabled: true },
  'bsc': { presaleListingFee: 0.03, dexListingFee: 0.02, futuresListingFee: 0.05, currencySymbol: 'BNB', isEnabled: true },
  'arbitrum': { presaleListingFee: 0.005, dexListingFee: 0.003, futuresListingFee: 0.01, currencySymbol: 'ETH', isEnabled: true },
  'optimism': { presaleListingFee: 0.005, dexListingFee: 0.003, futuresListingFee: 0.01, currencySymbol: 'ETH', isEnabled: true },
  'polygon': { presaleListingFee: 10, dexListingFee: 5, futuresListingFee: 20, currencySymbol: 'POL', isEnabled: true },
  'avalanche': { presaleListingFee: 0.2, dexListingFee: 0.1, futuresListingFee: 0.4, currencySymbol: 'AVAX', isEnabled: true },
  'morph': { presaleListingFee: 0.005, dexListingFee: 0.003, futuresListingFee: 0.01, currencySymbol: 'ETH', isEnabled: true },
  'robinhood-chain': { presaleListingFee: 0.005, dexListingFee: 0.003, futuresListingFee: 0.01, currencySymbol: 'ETH', isEnabled: true },
  'solana': { presaleListingFee: 0.1, dexListingFee: 0.05, futuresListingFee: 0.2, currencySymbol: 'SOL', isEnabled: true }
};

export interface DexV2RouterConfig {
  dexName: string;
  routerAddress: string;
  wrappedNativeAddress: string;
  nativeSymbol: string;
  externalAddLiquidityUrl: (tokenAddress: string) => string;
}

export const EVM_V2_DEX_ROUTERS: Partial<Record<NetworkId, DexV2RouterConfig>> = {
  'base-mainnet': {
    dexName: 'Uniswap V2 (Base)',
    routerAddress: '0x4752ba5DBc23f44D87826276BF6Fd6b1C372aD24',
    wrappedNativeAddress: '0x4200000000000000000000000000000000000006',
    nativeSymbol: 'ETH',
    externalAddLiquidityUrl: (addr) => `https://app.uniswap.org/add/v2/ETH/${addr}?chain=base`
  },
  'ethereum': {
    dexName: 'Uniswap V2 (Ethereum)',
    routerAddress: '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D',
    wrappedNativeAddress: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
    nativeSymbol: 'ETH',
    externalAddLiquidityUrl: (addr) => `https://app.uniswap.org/add/v2/ETH/${addr}?chain=mainnet`
  },
  'bsc': {
    dexName: 'PancakeSwap V2 (BSC)',
    routerAddress: '0x10ED43C718714eb63d5aA57B78B54704E256024E',
    wrappedNativeAddress: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c',
    nativeSymbol: 'BNB',
    externalAddLiquidityUrl: (addr) => `https://pancakeswap.finance/v2/add/BNB/${addr}?chain=bsc`
  },
  'arbitrum': {
    dexName: 'SushiSwap V2 (Arbitrum)',
    routerAddress: '0x1b02dA8Cb0d097eB8D57A175b88c7D8b47997506',
    wrappedNativeAddress: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1',
    nativeSymbol: 'ETH',
    externalAddLiquidityUrl: (addr) => `https://www.sushi.com/arbitrum/pool/v2/add/ETH/${addr}`
  },
  'optimism': {
    dexName: 'SushiSwap V2 (Optimism)',
    routerAddress: '0x1b02dA8Cb0d097eB8D57A175b88c7D8b47997506',
    wrappedNativeAddress: '0x4200000000000000000000000000000000000006',
    nativeSymbol: 'ETH',
    externalAddLiquidityUrl: (addr) => `https://www.sushi.com/optimism/pool/v2/add/ETH/${addr}`
  },
  'polygon': {
    dexName: 'QuickSwap V2 (Polygon)',
    routerAddress: '0xa5E0829CaCEd8fFDD4De3c43696c57F7D7A678ff',
    wrappedNativeAddress: '0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270',
    nativeSymbol: 'POL',
    externalAddLiquidityUrl: (addr) => `https://quickswap.exchange/#/pools/v2?currency0=ETH&currency1=${addr}`
  },
  'avalanche': {
    dexName: 'TraderJoe V1 (Avalanche)',
    routerAddress: '0x60aE616a2155Ee3d9A68541Ba4544862310933d4',
    wrappedNativeAddress: '0xB31f66AA3C1e785363F0875A1B74E27b85FD66c7',
    nativeSymbol: 'AVAX',
    externalAddLiquidityUrl: (addr) => `https://traderjoexyz.com/avalanche/pool/v1/AVAX/${addr}`
  }
};

export function getExternalDexLiquidityUrl(networkId: NetworkId, tokenAddress: string): string {
  const v2 = EVM_V2_DEX_ROUTERS[networkId];
  if (v2) return v2.externalAddLiquidityUrl(tokenAddress);
  if (networkId === 'solana') {
    return `https://raydium.io/liquidity/create-pool/?mint=${encodeURIComponent(tokenAddress)}`;
  }
  return `https://dexscreener.com/${networkId}/${encodeURIComponent(tokenAddress)}`;
}

const UNISWAP_V2_ROUTER_ABI = [
  'function factory() view returns (address)',
  'function WETH() view returns (address)',
  'function addLiquidityETH(address token, uint amountTokenDesired, uint amountTokenMin, uint amountETHMin, address to, uint deadline) payable returns (uint amountToken, uint amountETH, uint liquidity)'
];

const UNISWAP_V2_FACTORY_ABI = [
  'function getPair(address tokenA, address tokenB) view returns (address pair)'
];

const ERC20_MIN_ABI = [
  'function balanceOf(address owner) view returns (uint256)',
  'function decimals() view returns (uint8)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 value) returns (bool)'
];

export interface FuturesListingRequestRecord {
  id: string;
  symbol: string;
  baseSymbol: string;
  name: string;
  networkId: NetworkId;
  contractAddress: string;
  initialPriceUsd: number;
  maxLeverage: number;
  logoUrl?: string;
  description?: string;
  creatorWalletAddress: string;
  creatorFeeSharePercent: number;
  feePaidAmount: number;
  feePaidCurrency: string;
  feeTxHash: string;
  feeExplorerUrl?: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  createdAt: number;
  updatedAt: number;
}

export function getLaunchpadFees(): LaunchpadFeesMap {
  try {
    const raw = localStorage.getItem(STORAGE_LAUNCHPAD_FEES_KEY);
    if (!raw) return { ...DEFAULT_LAUNCHPAD_FEES };
    const parsed = JSON.parse(raw);
    const merged: LaunchpadFeesMap = { ...DEFAULT_LAUNCHPAD_FEES };
    for (const key of Object.keys(parsed || {})) {
      const def = DEFAULT_LAUNCHPAD_FEES[key] || {
        presaleListingFee: 0.005,
        dexListingFee: 0.003,
        futuresListingFee: 0.01,
        currencySymbol: SUPPORTED_NETWORKS[key as NetworkId]?.currencySymbol || 'ETH',
        isEnabled: true
      };
      merged[key] = { ...def, ...parsed[key] };
    }
    return merged;
  } catch {
    return { ...DEFAULT_LAUNCHPAD_FEES };
  }
}

export function getNetworkLaunchpadFee(networkId: NetworkId): NetworkLaunchpadFeeConfig {
  const map = getLaunchpadFees();
  return (
    map[networkId] || {
      presaleListingFee: 0.005,
      dexListingFee: 0.003,
      futuresListingFee: 0.01,
      currencySymbol: SUPPORTED_NETWORKS[networkId]?.currencySymbol || 'ETH',
      isEnabled: true
    }
  );
}

export function saveLaunchpadFeesLocal(fees: LaunchpadFeesMap): void {
  try {
    localStorage.setItem(STORAGE_LAUNCHPAD_FEES_KEY, JSON.stringify(fees));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(LAUNCHPAD_FEES_UPDATED_EVENT, { detail: fees }));
    }
  } catch {}
}

export async function syncLaunchpadFeesFromServer(): Promise<LaunchpadFeesMap> {
  try {
    const res = await fetch('/api/launchpad/fees', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data?.success && data.fees && typeof data.fees === 'object') {
        const merged: LaunchpadFeesMap = { ...DEFAULT_LAUNCHPAD_FEES, ...data.fees };
        saveLaunchpadFeesLocal(merged);
        return merged;
      }
    }
  } catch {}
  return getLaunchpadFees();
}

export async function saveLaunchpadFeesToServer(fees: LaunchpadFeesMap): Promise<boolean> {
  saveLaunchpadFeesLocal(fees);
  if (!isAdminSessionActiveSync()) return false;
  try {
    const res = await adminFetch('/api/admin/launchpad/fees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fees })
    });
    const data = await res.json().catch(() => null);
    if (data?.success && data.fees) {
      saveLaunchpadFeesLocal(data.fees);
      return true;
    }
  } catch {}
  return false;
}

export async function fetchRealTokenAndNativeBalances(params: {
  networkId: NetworkId;
  walletAddress: string;
  tokenAddress: string;
  fallbackDecimals?: number;
}): Promise<{ nativeBalance: number; tokenBalance: number; decimals: number }> {
  const { networkId, walletAddress, tokenAddress, fallbackDecimals = 18 } = params;
  if (networkId === 'solana' || !walletAddress.startsWith('0x')) {
    return { nativeBalance: 0, tokenBalance: 0, decimals: fallbackDecimals };
  }
  return await executeWithRpcFallback(networkId, async (provider) => {
    const nativeWei = await provider.getBalance(walletAddress);
    const nativeBalance = parseFloat(ethers.formatEther(nativeWei));
    let tokenBalance = 0;
    let decimals = fallbackDecimals;
    if (tokenAddress && ethers.isAddress(tokenAddress)) {
      const erc20 = new ethers.Contract(tokenAddress, ERC20_MIN_ABI, provider);
      const [balWei, dec] = await Promise.all([
        erc20.balanceOf(walletAddress).catch(() => 0n),
        erc20.decimals().catch(() => fallbackDecimals)
      ]);
      decimals = Number(dec);
      tokenBalance = parseFloat(ethers.formatUnits(balWei, decimals));
    }
    return { nativeBalance, tokenBalance, decimals };
  });
}

export interface OnChainFeePaymentResult {
  txHash: string;
  explorerUrl: string;
  amount: number;
  currencySymbol: string;
  recipient: string;
}

export async function payLaunchpadFeeOnChain(params: {
  networkId: NetworkId;
  privateKey: string;
  amount: number;
  recipient?: string;
  label: string;
}): Promise<OnChainFeePaymentResult> {
  const { networkId, privateKey, amount, label } = params;
  const recipient = (params.recipient || MASTER_DEVELOPER_WALLET).trim();
  const netDef = SUPPORTED_NETWORKS[networkId] || SUPPORTED_NETWORKS['base-mainnet'];

  if (networkId === 'solana') {
    throw new Error('Pembayaran biaya on-chain otomatis saat ini hanya tersedia untuk jaringan EVM. Gunakan jaringan EVM (Base/ETH/BSC/Arbitrum/Polygon/Optimism/Avalanche).');
  }
  if (!privateKey) {
    throw new Error('Kunci dompet tidak tersedia atau dompet terkunci. Masukkan PIN dompet untuk menandatangani transaksi.');
  }
  if (!ethers.isAddress(recipient)) {
    throw new Error('Alamat treasury penerima biaya tidak valid.');
  }
  if (amount <= 0) {
    return {
      txHash: '',
      explorerUrl: '',
      amount: 0,
      currencySymbol: netDef.currencySymbol,
      recipient
    };
  }

  const feeWei = ethers.parseEther(amount.toFixed(8));
  const gasReserveEth = 0.00008;

  const txResponse = await executeWithRpcFallback(networkId, async (provider) => {
    const signer = new ethers.Wallet(privateKey, provider);
    const balWei = await provider.getBalance(signer.address);
    const balEth = parseFloat(ethers.formatEther(balWei));
    const required = amount + gasReserveEth;
    if (balEth < required) {
      throw new Error(
        `Saldo ${netDef.currencySymbol} on-chain tidak cukup untuk ${label}. Tersedia: ${balEth.toFixed(6)} ${netDef.currencySymbol}, dibutuhkan minimal ${required.toFixed(6)} ${netDef.currencySymbol} (termasuk cadangan gas).`
      );
    }
    return await signer.sendTransaction({
      to: recipient,
      value: feeWei
    });
  });

  await txResponse.wait(1).catch(() => null);
  return {
    txHash: txResponse.hash,
    explorerUrl: getExplorerTxUrl(networkId, txResponse.hash),
    amount,
    currencySymbol: netDef.currencySymbol,
    recipient
  };
}

export interface RealLiquidityV2Result {
  txHash: string;
  approveTxHash?: string;
  pairAddress: string;
  routerName: string;
  routerAddress: string;
  explorerUrl: string;
  pairExplorerUrl?: string;
  tokenAmount: number;
  nativeAmount: number;
  nativeSymbol: string;
}

export async function addRealOnChainLiquidityV2(params: {
  networkId: NetworkId;
  privateKey: string;
  tokenAddress: string;
  tokenDecimals: number;
  tokenAmount: string;
  nativeAmount: string;
  slippagePercent?: number;
  onProgress?: (msg: string) => void;
}): Promise<RealLiquidityV2Result> {
  const {
    networkId,
    privateKey,
    tokenAddress,
    tokenDecimals,
    tokenAmount,
    nativeAmount,
    slippagePercent = 2,
    onProgress
  } = params;

  const v2 = EVM_V2_DEX_ROUTERS[networkId];
  if (!v2) {
    throw new Error(`Penambahan likuiditas Uniswap V2 on-chain belum didukung otomatis di jaringan ${networkId}. Gunakan tombol tautan DEX eksternal.`);
  }
  if (!privateKey) {
    throw new Error('Dompet terkunci. Masukkan PIN dompet untuk menandatangani transaksi likuiditas.');
  }
  if (!ethers.isAddress(tokenAddress)) {
    throw new Error('Alamat kontrak token tidak valid.');
  }

  const numToken = parseFloat(tokenAmount);
  const numNative = parseFloat(nativeAmount);
  if (isNaN(numToken) || numToken <= 0 || isNaN(numNative) || numNative <= 0) {
    throw new Error('Jumlah token dan pasangan native harus lebih dari 0.');
  }

  const tokenAmountWei = ethers.parseUnits(numToken.toString(), tokenDecimals);
  const nativeAmountWei = ethers.parseEther(numNative.toFixed(8));
  const slipBps = BigInt(Math.round(Math.max(0.1, Math.min(20, slippagePercent)) * 100));
  const minTokenWei = (tokenAmountWei * (10000n - slipBps)) / 10000n;
  const minNativeWei = (nativeAmountWei * (10000n - slipBps)) / 10000n;
  const deadline = Math.floor(Date.now() / 1000) + 60 * 15;
  const gasReserve = 0.00025;

  return await executeWithRpcFallback(networkId, async (provider) => {
    const signer = new ethers.Wallet(privateKey, provider);
    const erc20 = new ethers.Contract(tokenAddress, ERC20_MIN_ABI, signer);
    const router = new ethers.Contract(v2.routerAddress, UNISWAP_V2_ROUTER_ABI, signer);

    onProgress?.('Memeriksa saldo token & saldo native asli di blockchain...');
    const [tokBalWei, natBalWei, allowanceWei] = await Promise.all([
      erc20.balanceOf(signer.address),
      provider.getBalance(signer.address),
      erc20.allowance(signer.address, v2.routerAddress)
    ]);

    if (tokBalWei < tokenAmountWei) {
      throw new Error(
        `Saldo token on-chain tidak cukup. Tersedia ${ethers.formatUnits(tokBalWei, tokenDecimals)}, dibutuhkan ${numToken}.`
      );
    }
    const natBalEth = parseFloat(ethers.formatEther(natBalWei));
    if (natBalEth < numNative + gasReserve) {
      throw new Error(
        `Saldo ${v2.nativeSymbol} on-chain tidak cukup. Tersedia ${natBalEth.toFixed(6)} ${v2.nativeSymbol}, dibutuhkan ${numNative} + cadangan gas ~${gasReserve}.`
      );
    }

    let approveTxHash: string | undefined;
    if (allowanceWei < tokenAmountWei) {
      onProgress?.(`1/2 Menyetujui akses token ke ${v2.dexName}...`);
      const appTx = await erc20.approve(v2.routerAddress, tokenAmountWei);
      approveTxHash = appTx.hash;
      await appTx.wait(1);
    }

    onProgress?.(`2/2 Menyetor likuiditas nyata ke ${v2.dexName}...`);
    const lpTx = await router.addLiquidityETH(
      tokenAddress,
      tokenAmountWei,
      minTokenWei,
      minNativeWei,
      signer.address,
      deadline,
      { value: nativeAmountWei }
    );
    await lpTx.wait(1);

    let pairAddress = '';
    try {
      const factoryAddr = await router.factory();
      const wethAddr = await router.WETH();
      const factory = new ethers.Contract(factoryAddr, UNISWAP_V2_FACTORY_ABI, provider);
      const pair = await factory.getPair(tokenAddress, wethAddr);
      if (pair && pair !== ethers.ZeroAddress) {
        pairAddress = pair;
      }
    } catch {}

    return {
      txHash: lpTx.hash,
      approveTxHash,
      pairAddress,
      routerName: v2.dexName,
      routerAddress: v2.routerAddress,
      explorerUrl: getExplorerTxUrl(networkId, lpTx.hash),
      pairExplorerUrl: pairAddress ? getExplorerTokenUrl(networkId, pairAddress) : undefined,
      tokenAmount: numToken,
      nativeAmount: numNative,
      nativeSymbol: v2.nativeSymbol
    };
  });
}

export async function submitTokenPresaleOnServer(payload: {
  tokenName: string;
  tokenSymbol: string;
  tokenContractAddress: string;
  networkId: NetworkId;
  tokenDecimals: number;
  totalSupply: string;
  presalePriceUsd: number;
  listingPriceUsd: number;
  softCapEth: number;
  hardCapEth: number;
  minBuyEth: number;
  maxBuyEth: number;
  durationDays: number;
  treasuryRecipientAddress: string;
  submitterAddress: string;
  logoUrl?: string;
  description?: string;
  website?: string;
  telegram?: string;
  twitter?: string;
  devFeePaidAmount: number;
  devFeePaidCurrency: string;
  devFeeTxHash: string;
}): Promise<{ success: boolean; campaign?: any; message?: string }> {
  const res = await fetch('/api/presale/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return await res.json();
}

export async function submitFuturesListingRequestOnServer(payload: {
  symbol: string;
  name: string;
  networkId: NetworkId;
  contractAddress: string;
  initialPriceUsd: number;
  maxLeverage: number;
  logoUrl?: string;
  description?: string;
  creatorWalletAddress: string;
  creatorFeeSharePercent: number;
  feePaidAmount: number;
  feePaidCurrency: string;
  feeTxHash: string;
}): Promise<{ success: boolean; request?: FuturesListingRequestRecord; message?: string }> {
  const res = await fetch('/api/futures/listing-requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return await res.json();
}

export async function fetchFuturesListingRequests(creatorAddress?: string): Promise<FuturesListingRequestRecord[]> {
  try {
    const qs = creatorAddress ? `?creatorAddress=${encodeURIComponent(creatorAddress)}` : '';
    const res = isAdminSessionActiveSync() && !creatorAddress
      ? await adminFetch('/api/admin/futures/listing-requests')
      : await fetch(`/api/futures/listing-requests${qs}`, { cache: 'no-store' });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.requests) ? data.requests : [];
  } catch {
    return [];
  }
}

export async function approveFuturesListingRequestOnServer(id: string): Promise<{
  success: boolean;
  request?: FuturesListingRequestRecord;
  pair?: any;
  pairs?: any[];
  message?: string;
}> {
  const res = await adminFetch(`/api/admin/futures/listing-requests/${encodeURIComponent(id)}/approve`, {
    method: 'POST'
  });
  return await res.json();
}

export async function rejectFuturesListingRequestOnServer(id: string, reason: string): Promise<{
  success: boolean;
  request?: FuturesListingRequestRecord;
  message?: string;
}> {
  const res = await adminFetch(`/api/admin/futures/listing-requests/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason })
  });
  return await res.json();
}
