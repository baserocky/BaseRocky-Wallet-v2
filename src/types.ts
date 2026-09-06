export type NetworkId =
  | 'all'
  | 'base-mainnet'
  | 'base-sepolia'
  | 'ethereum'
  | 'arbitrum'
  | 'optimism'
  | 'bsc'
  | 'polygon'
  | 'solana'
  | 'morph'
  | 'avalanche'
  | 'robinhood-chain'
  | string;

export interface CreatedTokenInfo {
  id: string;
  name: string;
  symbol: string;
  totalSupply: string;
  decimals: number;
  contractAddress: string;
  networkId: NetworkId;
  logoUrl?: string;
  txHash: string;
  creatorAddress: string;
  createdAt: number;
  features?: {
    mintable?: boolean;
    burnable?: boolean;
    antiWhale?: boolean;
    taxFeePercent?: number;
  };
}

export interface LiquidityPoolPosition {
  id: string;
  tokenASymbol: string;
  tokenBSymbol: string;
  tokenAAmount: string;
  tokenBAmount: string;
  lpTokenBalance: string;
  poolSharePercent: number;
  networkId: NetworkId;
  aprPercent: number;
  earnedRewardsUsd: number;
  createdAt: number;
}

export interface NetworkConfig {
  id: NetworkId;
  name: string;
  shortName: string;
  chainId: number;
  currencySymbol: string;
  currencyName: string;
  decimals: number;
  rpcUrls: string[];
  blockExplorerUrl: string;
  isTestnet?: boolean;
  isCustom?: boolean;
  logo: string;
  color: string;
}

export interface TokenMetadata {
  symbol: string;
  name: string;
  description?: string;
  standard?: string; // 'ERC-20' | 'SPL' | 'BEP-20' | 'Native Coin'
  contractAddress?: string;
  decimals: number;
  totalSupply?: string;
  circulatingSupply?: string;
  marketCapUsd?: number;
  fdvUsd?: number;
  volume24hUsd?: number | string;
  allTimeHighUsd?: number;
  allTimeHighDate?: string;
  allTimeLowUsd?: number;
  allTimeLowDate?: string;
  rank?: number;
  holdersCount?: string;
  officialWebsite?: string;
  whitepaperUrl?: string;
  twitterUrl?: string;
  telegramUrl?: string;
  githubUrl?: string;
  coingeckoId?: string;
  dexScreenerUrl?: string;
  blockExplorerUrl?: string;
  verified?: boolean;
  securityAudit?: string;
  tags?: string[];
  features?: {
    mintable?: boolean;
    burnable?: boolean;
    antiWhale?: boolean;
    taxFeePercent?: number;
  };
}

export interface Token {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  balance: string;
  priceUsd: number;
  change24h: number;
  logoUrl?: string;
  isNative?: boolean;
  networkId: NetworkId;
  metadata?: TokenMetadata;
}

export interface WalletAccount {
  id: string;
  name: string;
  address: string;
  index: number;
  type?: 'hd' | 'imported_pk' | 'web3_connect' | 'watch_only';
  connectorName?: string;
  connectorIcon?: string;
  connectedChainId?: number;
}

export interface EncryptedVault {
  version: number;
  salt: string; // Base64
  iv: string; // Base64
  ciphertext: string; // Base64
  hasMnemonic: boolean;
  accounts: WalletAccount[];
}

export interface DecryptedVaultContent {
  mnemonic?: string;
  accounts: {
    id: string;
    name: string;
    address: string;
    privateKey: string;
    index: number;
  }[];
}

export type TransactionType = 'send' | 'receive' | 'swap' | 'approve' | 'contract';
export type TransactionStatus = 'pending' | 'confirmed' | 'failed';
export type SettlementType = 'onchain' | 'gateway_qris' | 'gateway_withdraw' | 'manual_adjust' | 'referral_bonus' | 'presale_order';

export interface TransactionRecord {
  id: string;
  hash: string;
  from: string;
  to: string;
  amount: string;
  symbol: string;
  type: TransactionType;
  status: TransactionStatus;
  timestamp: number;
  networkId: NetworkId;
  gasFee?: string;
  gasPriceGwei?: number;
  nonce?: number;
  tokenAddress?: string;
  explorerUrl?: string;
  feeEarnedUsd?: number;
  isOnChain?: boolean;
  settlementType?: SettlementType;
  orderId?: string;
  settlementNote?: string;
  accountAddress?: string;
  accountId?: string;
}

export interface GasFeeEstimate {
  slow: { maxFee: number; priorityFee: number; gwei: number; estimatedTime: string; totalUsd: number };
  standard: { maxFee: number; priorityFee: number; gwei: number; estimatedTime: string; totalUsd: number };
  fast: { maxFee: number; priorityFee: number; gwei: number; estimatedTime: string; totalUsd: number };
}

export interface DAppItem {
  id: string;
  name: string;
  category: 'DEX' | 'DeFi' | 'NFT' | 'Social' | 'Bridge' | 'Gaming';
  description: string;
  url: string;
  icon: string;
  badge?: string;
  verified: boolean;
  networks: NetworkId[];
}

export interface Contact {
  id: string;
  name: string;
  address: string;
  networkId?: NetworkId;
}

export interface Web3SignatureRequest {
  id: string;
  type: 'personal_sign' | 'eth_signTypedData_v4' | 'eth_sendTransaction';
  dappName: string;
  dappUrl: string;
  dappIcon?: string;
  data: string | any;
  from: string;
  to?: string;
  value?: string;
}

export type Language = 'id' | 'en';
export type Currency = 'USD' | 'IDR' | 'EUR';

export interface ProtocolFeeConfig {
  feePercent: number; // e.g. 0.35% or 0.5% (customizable)
  feeRecipientAddress: string; // Owner's treasury address where earnings accrue
  presaleListingFeeEth?: number; // Developer fee for on-chain presale onboarding (default e.g. 0.002 ETH)
  futuresTradingFeePercent?: number; // Developer fee for futures trades (default e.g. 0.08%)
  futuresLiquidationFeePercent?: number; // Developer fee for liquidations (default e.g. 0.5%)
  futuresMaxLeverage?: number; // Max leverage (e.g. 100)
  futuresEnabled?: boolean; // Toggle futures trading
  enabled: boolean;
  ownerMasterPin?: string; // Secret master developer PIN (default: '888888')
}

export interface FuturesPosition {
  id: string;
  symbol: string; // e.g. 'BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BROCK/USDT'
  baseSymbol: string; // e.g. 'BTC', 'ETH', 'BROCK'
  side: 'long' | 'short';
  leverage: number; // e.g. 10, 20, 50, 100
  marginUsd: number; // Margin in USD deducted from wallet
  collateralTokenSymbol: string; // 'USDT', 'USDC', 'ETH', etc.
  notionalSizeUsd: number; // marginUsd * leverage
  contractQuantity: number; // notionalSizeUsd / entryPrice
  entryPrice: number;
  markPrice: number;
  liquidationPrice: number;
  takeProfitPrice?: number;
  stopLossPrice?: number;
  pnlUsd: number;
  pnlPercent: number;
  openFeeUsd: number; // Developer fee collected on open
  closeFeeUsd?: number; // Developer fee collected on close
  status: 'open' | 'closed' | 'liquidated';
  openedAt: number;
  closedAt?: number;
  closePrice?: number;
  realizedPnlUsd?: number;
  userAddress: string;
  txHash?: string;
  settlementNote?: string;
}

export interface FuturesMarketPair {
  symbol: string; // e.g. 'BTC/USDT'
  baseSymbol: string; // 'BTC'
  name: string;
  maxLeverage: number;
  fundingRate: number; // e.g. 0.0001 (0.0100%)
  fundingCountdownSeconds?: number;
  volume24hUsd: string;
  openInterestUsd: number;
  pricePrecision: number;
  isPopular?: boolean;
}

export interface FuturesConfig {
  enabled: boolean;
  tradingFeePercent: number; // e.g. 0.08% (credited to developer treasury)
  liquidationFeePercent: number; // e.g. 0.5% (credited to developer treasury)
  maxLeverage: number; // 100
  minMarginUsd: number; // 1.00
  maintenanceMarginPercent: number; // 0.5%
  feeRecipientAddress: string;
  supportedPairs: string[];
}

export interface TradeRevenueRecord {
  id: string;
  txHash: string;
  fromSymbol?: string;
  toSymbol?: string;
  pair?: string;
  tradeType?: string;
  tradeVolumeUsd: number;
  feePercent?: number;
  feeAmountUsd: number;
  feeAmountIdr?: number;
  feeTokenAmount?: string;
  feeTokenSymbol?: string;
  recipientAddress?: string;
  source?: string;
  networkId?: NetworkId;
  timestamp: number;
}

export interface ReferralRewardRecord {
  id: string;
  type: 'invite_bonus' | 'trade_rebate' | 'bind_bonus' | 'card_cashback';
  title: string;
  amountUsd: number;
  tokenAmount: string;
  tokenSymbol: string;
  timestamp: number;
  fromUser: string;
  status: 'credited' | 'pending';
}

export interface ReferralProfile {
  referralCode: string;
  boundReferrerCode?: string;
  totalInvitedCount: number;
  totalRewardsEarnedUsd: number;
  rebatesUnlocked: boolean;
  swapRebateRate: number; // e.g. 60%
  perpsRebateRate: number; // e.g. 20%
}

export interface QRISMerchantConfig {
  merchantName: string;
  qrisImageUrl?: string;
  qrisPayload?: string;
  bankName: string;
  accountHolderName: string;
  accountNumber: string;
  instructions: string;
  exchangeRateIdrPerUsd: number;
  autoCreditEnabled: boolean;
  enabled: boolean;
}

export interface BuyOrderRecord {
  id: string;
  orderId: string;
  userAddress: string;
  fiatAmount: number;
  fiatCurrency: 'IDR' | 'USD';
  targetCrypto: string;
  targetNetworkId: NetworkId;
  cryptoAmount: string;
  rateUsed: number;
  paymentMethod: 'qris' | 'card' | 'bank_transfer';
  status: 'pending' | 'completed' | 'rejected';
  proofNote?: string;
  createdAt: number;
  completedAt?: number;
  txHash?: string;
}

export interface NotificationSettings {
  enabled: boolean;
  pushNotifications: boolean;
  transactionAlerts: boolean;
  priceAlerts: boolean;
  qrisAlerts: boolean;
  securityAlerts: boolean;
  rewardAlerts: boolean;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
}

export type NotificationCategory = 'all' | 'tx' | 'price' | 'qris' | 'security' | 'reward';

export interface AppNotificationItem {
  id: string;
  type: 'tx_incoming' | 'tx_outgoing' | 'price_alert' | 'qris_deposit' | 'security' | 'reward' | 'system';
  title: string;
  body: string;
  timestamp: number;
  read: boolean;
  category: 'tx' | 'price' | 'qris' | 'security' | 'reward';
  actionUrl?: string;
  txHash?: string;
  tokenSymbol?: string;
  amount?: string;
  networkId?: NetworkId;
}

export interface SystemFeatureFlags {
  depositEnabled: boolean;
  withdrawEnabled: boolean;
  swapEnabled: boolean;
  futuresEnabled: boolean;
  presaleEnabled: boolean;
  maintenanceMode: boolean;
  maintenanceNotice?: string;
  announcementNotice?: string;
  depositBankName?: string;
  depositAccountNumber?: string;
  depositAccountHolder?: string;
  depositCryptoAddress?: string;
  depositMinIdr?: number;
  depositMaxIdr?: number;
  withdrawMinUsd?: number;
}

export interface WalletSettings {
  autoLockMinutes: number;
  language: Language;
  currency: Currency;
  activeNetworkId: NetworkId;
  developerMode: boolean;
  hideDeveloperMode?: boolean;
  testnetsEnabled: boolean;
  hapticsEnabled: boolean;
  useBiometrics?: boolean;
  protocolFee?: ProtocolFeeConfig;
  referralProfile?: ReferralProfile;
  qrisConfig?: QRISMerchantConfig;
  notifications?: NotificationSettings;
  systemFeatures?: SystemFeatureFlags;
}

export interface PresaleCampaign {
  id: string;
  tokenName: string;
  tokenSymbol: string;
  tokenContractAddress: string;
  presaleContractAddress: string;
  treasuryRecipientAddress: string;
  networkId: NetworkId;
  tokenDecimals: number;
  totalSupply?: string;
  presalePriceUsd: number;
  listingPriceUsd: number;
  hardCapEth: number;
  softCapEth: number;
  totalRaisedEth: number;
  startTime: number;
  endTime: number;
  status: 'active' | 'upcoming' | 'completed' | 'paused' | 'pending_approval' | 'rejected';
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  submitterAddress?: string;
  devFeeTxHash?: string;
  submittedAt?: number;
  logoUrl?: string;
  bannerImageUrl?: string;
  description?: string;
  minBuyEth?: number;
  maxBuyEth?: number;
  isVerifiedOnChain?: boolean;
  liveOnChainData?: {
    fetchedAt: number;
    blockNumber: number;
    totalSupplyFormatted: string;
    treasuryBalanceEth: string;
    treasuryBalanceTokens: string;
    bytecodeVerified: boolean;
    securityScore: number;
    deployerAddress?: string;
  };
}

export interface MonitoredContract {
  address: string;
  networkId: NetworkId;
  name: string;
  symbol: string;
  decimals: number;
  totalSupply: string;
  rawTotalSupply?: string;
  holdersCount?: string;
  logoUrl?: string;
  deployerAddress?: string;
  deploymentBlock?: number;
  deploymentTxHash?: string;
  detectedAt: number;
  isERC20: boolean;
  bytecodeSize: number;
  isVerified: boolean;
  securityScore: number; // 0 - 100
  securityFlags: {
    hasMintFunction?: boolean;
    isOwnershipRenounced?: boolean;
    hasBlacklist?: boolean;
    hasTransferTax?: boolean;
    buyTaxPercent?: number;
    sellTaxPercent?: number;
    isHoneypotSafe?: boolean;
  };
  treasuryBalanceEth?: string;
  treasuryBalanceTokens?: string;
  explorerUrl: string;
}

export interface ContractMonitorState {
  isScanning: boolean;
  lastScannedBlock: number;
  lastScanTimestamp: number;
  currentNetworkId: NetworkId;
  detectedContracts: MonitoredContract[];
  autoScanEnabled: boolean;
  scanIntervalSeconds: number;
  totalBlocksScanned: number;
  totalContractsFound: number;
}

export type ToastType = 'pending' | 'success' | 'error' | 'info';

export interface ToastNotification {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  txHash?: string;
  explorerUrl?: string;
  timestamp: number;
  duration?: number; // ms, default: 5000 for success/info, 7000 for error, 0 for persistent pending
  action?: {
    label: string;
    onClick: () => void;
  };
}

export interface DeployedTokenRecord {
  id: string;
  name: string;
  symbol: string;
  decimals: number;
  totalSupply: string;
  networkId: NetworkId;
  tokenType: 'standard' | 'mintable' | 'burnable' | 'tax_token' | 'solana_spl';
  logoUrl?: string;
  description?: string;
  website?: string;
  telegram?: string;
  twitter?: string;
  creatorAddress: string;
  contractAddress: string;
  deploymentTxHash: string;
  creationFeePaid: number;
  creationFeeCurrency: string;
  createdAt: number;
  status: 'deployed' | 'verified' | 'pending';
  securityScore?: number;
}

export interface LiquidityPool {
  id: string;
  pairName: string; // e.g. "BROCK/ETH"
  tokenA: {
    symbol: string;
    name: string;
    address: string;
    reserve: string;
    priceUsd: number;
  };
  tokenB: {
    symbol: string;
    name: string;
    address: string;
    reserve: string;
    priceUsd: number;
  };
  networkId: NetworkId;
  totalLiquidityUsd: number;
  volume24hUsd: number;
  feeApyPercent: number; // e.g. 28.5
  totalLpTokens: string;
  poolFeePercent: number; // e.g. 0.30%
  createdAt: number;
}

export interface UserLiquidityPosition {
  id: string;
  poolId: string;
  userAddress: string;
  networkId: NetworkId;
  pairName: string;
  lpTokenBalance: string;
  sharePercent: number;
  pooledTokenA: string;
  pooledTokenB: string;
  tokenASymbol: string;
  tokenBSymbol: string;
  valueUsd: number;
  accruedFeesUsd: number;
  timestamp: number;
}

export type WithdrawalMethodType = 'card' | 'paypal' | 'venmo' | 'moonpay' | 'bank_transfer' | 'ewallet';

export interface WithdrawalDestination {
  method: WithdrawalMethodType;
  providerName: string;
  accountNumber: string;
  accountHolderName: string;
  notes?: string;
}

export interface WithdrawalOrderRecord {
  id: string;
  orderId: string;
  userAddress: string;
  tokenSymbol: string;
  tokenAmount: string;
  networkId: NetworkId;
  fiatAmount: number;
  fiatCurrency: 'IDR' | 'USD';
  destination: WithdrawalDestination;
  exchangeRate: number;
  feeUsd: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  createdAt: number;
  completedAt?: number;
  txHash?: string;
}

export interface GlobalKeystoreStatus {
  status: 'online' | 'syncing' | 'offline';
  version: string;
  totalTokens: number;
  totalCampaigns: number;
  totalDApps: number;
  activeNetworks: string[];
  lastBroadcastAt: number;
  lastSyncedAt: number;
  features?: {
    autoDiscovery: boolean;
    priceOracle: boolean;
    presaleRegistry: boolean;
    multiChainSync: boolean;
    nonCustodialGuarantee: string;
  };
}

