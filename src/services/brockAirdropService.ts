import { ethers } from 'ethers';
import { NetworkId } from '../types';
import { executeWithRpcFallback } from './networks';

export const BASEROCKY_TOKEN_ADDRESS = '0xc72Ff2428533D20225AaBa77bEB368844dfd7898';
export const BASEROCKY_AIRDROP_ADDRESS = '0xf6efa6520be929657e8636b12A15b1cfe5396C92';
export const BASEROCKY_AIRDROP_NETWORK_ID: NetworkId = 'base-mainnet';
export const BASEROCKY_TOKEN_DECIMALS = 18;

export type BrockAirdropTier = 'free' | 'premium' | 'vip';

export const BASEROCKY_AIRDROP_ABI = [
  'function tierInfo() pure returns (uint256 freeAmount, uint256 freeFee, uint256 premiumAmount, uint256 premiumFee, uint256 vipAmount, uint256 vipFee)',
  'function getClaimStatus(address user) view returns (bool claimed, uint8 tier, uint256 brockInContract, bool isOpen)',
  'function claimOpen() view returns (bool)',
  'function whitelistRequired() view returns (bool)',
  'function whitelist(address) view returns (bool)',
  'function hasClaimed(address) view returns (bool)',
  'function claimedTier(address) view returns (uint8)',
  'function brockToken() view returns (address)',
  'function devFund() view returns (address)',
  'function owner() view returns (address)',
  'function totalClaimed() view returns (uint256)',
  'function maxSupplyForAirdrop() view returns (uint256)',
  'function claimFree() nonpayable',
  'function claimPremium() payable',
  'function claimVip() payable'
] as const;

export const ERC20_BALANCE_ABI = [
  'function balanceOf(address account) view returns (uint256)',
  'function decimals() view returns (uint8)'
] as const;

export interface BrockAirdropTierMeta {
  tier: BrockAirdropTier;
  tierIndex: 1 | 2 | 3;
  amount: number;
  amountWei: bigint;
  feeEth: number;
  feeWei: bigint;
}

export interface BrockAirdropSnapshot {
  contractAddress: string;
  tokenAddress: string;
  devFundAddress: string;
  ownerAddress: string;
  networkId: NetworkId;
  claimOpen: boolean;
  whitelistRequired: boolean;
  isWhitelisted: boolean;
  userClaimed: boolean;
  userClaimedTier: number;
  brockInContract: number;
  totalClaimed: number;
  maxSupplyForAirdrop: number;
  userEthBalance: number;
  userBrockBalance: number;
  tiers: Record<BrockAirdropTier, BrockAirdropTierMeta>;
  fetchedAt: number;
}

// Gas buffer reserved on Base Mainnet (Base L2 gas is tiny; 0.00005 ETH is plenty for a claim tx)
export const BROCK_AIRDROP_GAS_RESERVE_ETH = 0.00005;

export function isOfficialBrockAirdropCampaign(campaign?: {
  id?: string;
  tokenSymbol?: string;
  tokenContractAddress?: string;
  presaleContractAddress?: string;
}): boolean {
  if (!campaign) return false;
  const sym = (campaign.tokenSymbol || '').toUpperCase().trim();
  const tokAddr = (campaign.tokenContractAddress || '').toLowerCase().trim();
  const presaleAddr = (campaign.presaleContractAddress || '').toLowerCase().trim();
  return (
    campaign.id === 'campaign_baserocky_stage1' ||
    sym === 'BROCK' ||
    tokAddr === BASEROCKY_TOKEN_ADDRESS.toLowerCase() ||
    presaleAddr === BASEROCKY_AIRDROP_ADDRESS.toLowerCase()
  );
}

export async function fetchBrockAirdropSnapshot(userAddress?: string): Promise<BrockAirdropSnapshot> {
  const validUser = userAddress && ethers.isAddress(userAddress) ? ethers.getAddress(userAddress) : undefined;

  return await executeWithRpcFallback(BASEROCKY_AIRDROP_NETWORK_ID, async (provider) => {
    const airdrop = new ethers.Contract(BASEROCKY_AIRDROP_ADDRESS, BASEROCKY_AIRDROP_ABI, provider);
    const token = new ethers.Contract(BASEROCKY_TOKEN_ADDRESS, ERC20_BALANCE_ABI, provider);

    const [
      tierInfoRes,
      claimOpenRes,
      wlReqRes,
      totalClaimedRes,
      maxSupplyRes,
      brockTokenRes,
      devFundRes,
      ownerRes,
      claimStatusRes,
      isWhitelistedRes,
      userEthWei,
      userBrockWei
    ] = await Promise.all([
      airdrop.tierInfo(),
      airdrop.claimOpen(),
      airdrop.whitelistRequired(),
      airdrop.totalClaimed(),
      airdrop.maxSupplyForAirdrop(),
      airdrop.brockToken(),
      airdrop.devFund(),
      airdrop.owner(),
      airdrop.getClaimStatus(validUser || ethers.ZeroAddress),
      validUser ? airdrop.whitelist(validUser).catch(() => false) : Promise.resolve(false),
      validUser ? provider.getBalance(validUser).catch(() => 0n) : Promise.resolve(0n),
      validUser ? token.balanceOf(validUser).catch(() => 0n) : Promise.resolve(0n)
    ]);

    const freeAmountWei = BigInt(tierInfoRes.freeAmount ?? tierInfoRes[0]);
    const freeFeeWei = BigInt(tierInfoRes.freeFee ?? tierInfoRes[1]);
    const premiumAmountWei = BigInt(tierInfoRes.premiumAmount ?? tierInfoRes[2]);
    const premiumFeeWei = BigInt(tierInfoRes.premiumFee ?? tierInfoRes[3]);
    const vipAmountWei = BigInt(tierInfoRes.vipAmount ?? tierInfoRes[4]);
    const vipFeeWei = BigInt(tierInfoRes.vipFee ?? tierInfoRes[5]);

    const brockInContractWei = BigInt(claimStatusRes.brockInContract ?? claimStatusRes[2] ?? 0n);

    return {
      contractAddress: BASEROCKY_AIRDROP_ADDRESS,
      tokenAddress: ethers.isAddress(String(brockTokenRes)) ? ethers.getAddress(String(brockTokenRes)) : BASEROCKY_TOKEN_ADDRESS,
      devFundAddress: ethers.isAddress(String(devFundRes)) ? ethers.getAddress(String(devFundRes)) : '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
      ownerAddress: ethers.isAddress(String(ownerRes)) ? ethers.getAddress(String(ownerRes)) : '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
      networkId: BASEROCKY_AIRDROP_NETWORK_ID,
      claimOpen: Boolean(claimOpenRes),
      whitelistRequired: Boolean(wlReqRes),
      isWhitelisted: Boolean(isWhitelistedRes),
      userClaimed: Boolean(validUser ? (claimStatusRes.claimed ?? claimStatusRes[0]) : false),
      userClaimedTier: Number(validUser ? (claimStatusRes.tier ?? claimStatusRes[1] ?? 0) : 0),
      brockInContract: parseFloat(ethers.formatUnits(brockInContractWei, BASEROCKY_TOKEN_DECIMALS)),
      totalClaimed: parseFloat(ethers.formatUnits(BigInt(totalClaimedRes), BASEROCKY_TOKEN_DECIMALS)),
      maxSupplyForAirdrop: parseFloat(ethers.formatUnits(BigInt(maxSupplyRes), BASEROCKY_TOKEN_DECIMALS)),
      userEthBalance: parseFloat(ethers.formatEther(userEthWei)),
      userBrockBalance: parseFloat(ethers.formatUnits(userBrockWei, BASEROCKY_TOKEN_DECIMALS)),
      tiers: {
        free: {
          tier: 'free',
          tierIndex: 1,
          amount: parseFloat(ethers.formatUnits(freeAmountWei, BASEROCKY_TOKEN_DECIMALS)),
          amountWei: freeAmountWei,
          feeEth: parseFloat(ethers.formatEther(freeFeeWei)),
          feeWei: freeFeeWei
        },
        premium: {
          tier: 'premium',
          tierIndex: 2,
          amount: parseFloat(ethers.formatUnits(premiumAmountWei, BASEROCKY_TOKEN_DECIMALS)),
          amountWei: premiumAmountWei,
          feeEth: parseFloat(ethers.formatEther(premiumFeeWei)),
          feeWei: premiumFeeWei
        },
        vip: {
          tier: 'vip',
          tierIndex: 3,
          amount: parseFloat(ethers.formatUnits(vipAmountWei, BASEROCKY_TOKEN_DECIMALS)),
          amountWei: vipAmountWei,
          feeEth: parseFloat(ethers.formatEther(vipFeeWei)),
          feeWei: vipFeeWei
        }
      },
      fetchedAt: Date.now()
    };
  });
}

export function getTierLabel(tier: BrockAirdropTier | number, isId: boolean): string {
  if (tier === 'free' || tier === 1) return isId ? 'GRATIS (Free)' : 'FREE';
  if (tier === 'premium' || tier === 2) return 'PREMIUM';
  if (tier === 'vip' || tier === 3) return 'VIP';
  return '-';
}
