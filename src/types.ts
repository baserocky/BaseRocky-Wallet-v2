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
  | 'tron'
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
  isCustom?: boolean;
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
  kdf?: 'PBKDF2-SHA256';
  kdfIterations?: number;
  cipher?: 'AES-256-GCM' | 'SHA256-CTR-HMAC';
  mac?: string; // Base64 HMAC-SHA256 tag for authenticated fallback cipher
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
export type SettlementType = 'onchain' | 'gateway_qris' | 'gateway_withdraw' | 'manual_adjust' | 'referral_bonus' | 'presale_order' | 'internal';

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
  contractAddress?: string;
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
  ownerMasterPin?: string; // Deprecated: legacy field stripped by server; admin auth uses server passcode session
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
  isDemo?: boolean;
  accountType?: 'demo' | 'real';
  fundingMode?: 'IDR' | 'ALL_NETWORKS' | 'USDT';
  collateralNetworkId?: NetworkId;
  collateralDeltas?: Array<{
    networkId: NetworkId;
    symbol: string;
    tokenAmount: number;
    usdValue: number;
  }>;
  openMarginIdr?: number;
  isOnChain?: boolean;
  explorerUrl?: string;
  settlementType?: 'onchain' | 'internal';
  onChainMarginAmount?: number;
  onChainFeeAmount?: number;
  treasuryAddress?: string;
}

export interface FuturesOrder {
  id: string;
  symbol: string;
  baseSymbol: string;
  side: 'long' | 'short';
  orderType: 'limit' | 'market';
  limitPrice: number;
  leverage: number;
  marginUsd: number;
  collateralSymbol: string;
  takeProfitPrice?: number;
  stopLossPrice?: number;
  status: 'pending' | 'filled' | 'cancelled';
  createdAt: number;
  filledAt?: number;
  cancelledAt?: number;
  userAddress: string;
  txHash?: string;
  isDemo?: boolean;
  accountType?: 'demo' | 'real';
  fundingMode?: 'IDR' | 'ALL_NETWORKS' | 'USDT';
  reservedMarginIdr?: number;
}

export type AssetVerificationBadge = 'none' | 'blue' | 'green' | 'gold';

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
  verificationBadge?: AssetVerificationBadge;
  networkId?: string;
  contractAddress?: string;
  isCustom?: boolean;
  createdAt?: number;
  initialPriceUsd?: number;
  logoUrl?: string;
  isPriceLocked?: boolean;
  priceMovementMode?: 'locked' | 'stable' | 'organic' | 'pump' | 'high_volatility';
  globalSource?: 'auto' | 'binance' | 'yahoo' | 'dexscreener' | 'coingecko';
  globalSymbol?: string;
  hidden?: boolean;
  // Coin Owner / Creator Fee Recipient (bagi hasil trading & likuidasi)
  creatorWalletAddress?: string;
  creatorFeeSharePercent?: number; // 0 - 100% (default 50%)
  creatorEarningsUsd?: number; // Total fee trading & likuidasi yang telah masuk ke wallet pemilik koin
}

export interface CustomFuturesPairInput {
  symbol: string;
  baseSymbol: string;
  name: string;
  networkId: string;
  verificationBadge?: AssetVerificationBadge;
  contractAddress?: string;
  maxLeverage: number;
  fundingRate: number;
  initialPriceUsd: number;
  pricePrecision?: number;
  volume24hUsd?: string;
  openInterestUsd?: number;
  logoUrl?: string;
  isPriceLocked?: boolean;
  priceMovementMode?: 'locked' | 'stable' | 'organic' | 'pump' | 'high_volatility';
  globalSource?: 'auto' | 'binance' | 'yahoo' | 'dexscreener' | 'coingecko';
  globalSymbol?: string;
  hidden?: boolean;
  creatorWalletAddress?: string;
  creatorFeeSharePercent?: number;
  creatorEarningsUsd?: number;
}

export interface ChartBotConfig {
  id: string;
  name: string;
  symbol: string;
  pairSymbol: string;
  networkId: string;
  mode: 'bullish_pump' | 'organic_mm' | 'high_volatility' | 'consolidation';
  intensity: 'slow' | 'medium' | 'fast';
  targetPriceUsd?: number;
  volatilityPercent: number;
  volumePerTickUsd: number;
  isRunning: boolean;
  isPriceLocked?: boolean;
  totalTicks: number;
  totalVolumeSimulatedUsd: number;
  lastRunAt?: number;
  startedAt?: number;
}

export interface OnChainDevHistory {
  pastTokensCreated: number;
  rugCount: number;
  status: 'SAFE_DEV' | 'CLEAN_HISTORY' | 'SUSPICIOUS' | 'SERIAL_RUGGER';
  verifiedDev: boolean;
  notes?: string;
}

export interface OnChainMemecoinToken {
  id: string;
  symbol: string;
  name: string;
  networkId: string;
  address: string;
  devAddress: string;
  createdAt: number;
  initialLiquidityUsd: number;
  currentPriceUsd: number;
  initialPriceUsd: number;
  currentMcapUsd: number;
  targetMultiplier: number; // e.g. 10 for 1000%, 100 for 10,000%
  gainPercent: number; // e.g. +1450%
  safetyScore: number; // 0 to 100
  safetyStatus: 'SAFE' | 'CAUTION' | 'RUGPULL_DETECTED';
  mintAuthorityRevoked: boolean;
  freezeAuthorityDisabled: boolean;
  lpBurnedPercent: number;
  top10HoldersPercent: number;
  devHistory: OnChainDevHistory;
  dexPlatform: string; // Raydium, Pump.fun, Uniswap v3, Aerodrome, etc.
  isTrending?: boolean;
  logoUrl?: string;
}

export interface MemecoinAlphaSignal {
  id: string;
  tokenSymbol: string;
  tokenName: string;
  networkId: string;
  networkName: string;
  dexPlatform: string;
  contractAddress: string;
  devAddress: string;
  detectedAt: number;
  initialPriceUsd: number;
  currentPriceUsd: number;
  targetMultiplier: number; // e.g. 10x, 25x, 50x, 100x (+1,000% to +10,000%)
  projectedProfitUsd: number; // e.g. 10 -> 1000
  confidenceScore: number; // 90 - 99%
  safetyScore: number; // 85 - 100
  safetyStatus: 'SAFE' | 'VERIFIED_AUDIT';
  liquidityVelocity: 'ULTRA_FAST' | 'HIGH' | 'EXPLOSIVE';
  smartMoneyInflowUsd: number;
  signalsTriggered: string[];
  status: 'ACTIVE_CALL' | 'SNIPED' | 'TARGET_HIT' | 'EXPIRED';
  peakMultiplierReached?: number;
  gainPercent: number;
  dexUrl?: string;
  dexScreenerUrl?: string;
  logoUrl?: string;
  liquidityUsd?: number;
  volume24hUsd?: number;
  marketCapUsd?: number;
  liquidityAddedAt?: number;
  isNewlyAddedLiquidity?: boolean;
  lpLockPercentage?: number;
  honeypotCheckPassed?: boolean;
  mintAuthorityRevoked?: boolean;
  aiAnalysis?: string;
  isRealOnChain?: boolean;
  microToMoonshotPlan: {
    initialUsd: number; // 10
    targetUsd: number; // 1000
    tier1FreeRide: number; // 2x ($20)
    tier2Harvest: number; // 10x ($100)
    tier3Apex: number; // 100x ($1,000)
  };
}

export interface AutoSniperConfig {
  enabled: boolean;
  selectedNetworks: string[]; // ['solana', 'base-mainnet', 'arbitrum', 'bsc', 'ethereum']
  autoFilterRugs: boolean;
  minSafetyScore: number; // e.g. 80
  capitalTier: 'micro' | 'standard' | 'whale' | 'custom';
  tradeAmountUsd: number; // e.g. 10, 50, 250, 1000
  targetMultiplier: number; // e.g. 10 (1000%), 50 (5000%), 100 (10,000%)
  autoTakeProfitTier1: number; // 100% for 2x risk-free initial capital recovery
  autoTakeProfitTier2: number; // 1000% for 10x harvest
  autoTakeProfitTier3: number; // 5000% - 10000% for moonbag
  autoTrailingStop: boolean;
  trailingStopPercent: number; // e.g. 12%
  totalSnipedTokens: number;
  totalMoonshotProfitUsd: number;
  lastSnipedAt?: number;
  autoSnipeOnSignal?: boolean; // Instant execution when 100x alpha signal triggers
  soundAlertsEnabled?: boolean; // Audio chime on new signal
  showInAppPopupBanner?: boolean; // Tampilkan popup alert banner di atas layar aplikasi (default true, bisa dimatikan jika mengganggu)
  microChallengeMode?: boolean; // Mode Modal $10 -> $1000
  walletBalanceIntegration?: boolean; // Real on-chain balance deduction on trade entry & profit credit on TP
  takeProfitTargetPercent?: number; // Configurable TP Target (e.g. 50%, 100%, 500%, 1000%)
  autoReinvestOnTp?: boolean; // Automatically buy next high-potential coin when target TP (50%/500%) is reached
  reinvestMode?: 'CAPITAL_PLUS_PROFIT' | 'PROFIT_ONLY' | 'FIXED_CAPITAL';
  preferredReinvestNetwork?: string; // e.g. 'arbitrum' (Robinhood), 'solana', 'all'
  executionMode?: 'SIMULATION' | 'ONCHAIN_LIVE'; // 'SIMULATION' (Sandbox) atau 'ONCHAIN_LIVE' (DEX Router On-Chain)
  dexRoutingConfig?: {
    slippageTolerance: number; // 0.5% - 5.0%
    gasPriority: 'low' | 'standard' | 'fast' | 'ultra';
    preferredDex: string; // 'Aerodrome' | 'Camelot' | 'Jupiter' | 'PancakeSwap' | 'Auto'
    serverVaultActive: boolean;
  };
}

export interface BotSwapQuote {
  networkId: string;
  dexName: string;
  routerAddress: string;
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
  amountInUsd: number;
  expectedOut: string;
  minOutWithSlippage: string;
  executionPriceUsd: number;
  priceImpactPercent: number;
  estimatedGasGwei: number;
  estimatedGasUsd: number;
  routePath: string[];
  timestamp: number;
  isLiveRouter: boolean;
}

export interface BotSwapExecuteResult {
  success: boolean;
  executionMode: 'SIMULATION' | 'ONCHAIN_LIVE';
  status: 'CONFIRMED_ONCHAIN' | 'COMPOSED_FOR_WALLET' | 'SIMULATED';
  txHash: string;
  networkId: string;
  routerAddress: string;
  dexName: string;
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
  amountOut: string;
  explorerUrl: string;
  gasUsedUsd?: number;
  calldata?: string;
  to?: string;
  value?: string;
  message: string;
  serverTimestamp?: number;
}

export interface MemecoinBotConfig {
  id: string;
  name: string;
  networkId: string;
  tokenSymbol: string;
  tokenAddress?: string;
  logoUrl?: string;
  strategy: 'sniper' | 'grid_dca' | 'momentum';
  tradeAmountUsd: number;
  takeProfitPercent: number;
  stopLossPercent: number;
  trailingStop: boolean;
  autoReinvest: boolean;
  speedIntervalSeconds: number;
  isRunning: boolean;
  tradesCount: number;
  totalProfitUsd: number;
  winRate: number;
  activePosition?: {
    entryPrice: number;
    amountToken: number;
    amountUsd: number;
    openedAt: number;
    highestPrice: number;
  } | null;
  createdAt: number;
}

export interface BotDevFeeConfig {
  feePercent: number; // Take profit developer fee percentage, e.g. 5%
  feeRecipientAddress: string;
  totalCollectedUsd: number;
}

export interface BotTradeLog {
  id: string;
  botId: string;
  botName: string;
  timestamp: number;
  networkId: string;
  tokenSymbol: string;
  action: 'BUY' | 'SELL';
  priceUsd: number;
  amountToken: number;
  amountUsd: number;
  pnlUsd?: number;
  pnlPercent?: number;
  devFeeUsd?: number;
  netPnlUsd?: number;
  txHash: string;
  reason?: string;
  walletDeductedAmount?: string;
  walletCreditedAmount?: string;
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

export interface FuturesOverrideControl {
  symbol: string; // Uppercase baseSymbol, e.g. 'BTC', 'ETH', 'WOJ', 'NVDA'
  mode: 'live' | 'locked'; // 'live' = follow real Global market; 'locked' = fixed admin manual price
  manualPriceUsd?: number;
  change24h?: number;
  globalSource?: 'auto' | 'binance' | 'yahoo' | 'dexscreener' | 'coingecko';
  globalSymbol?: string;
  isPopular?: boolean;
  verificationBadge?: AssetVerificationBadge;
  hidden?: boolean;
  updatedAt?: number;
}

export interface FuturesMarketAdminConfig {
  globalAutoSyncEnabled: boolean;
  overrides: Record<string, FuturesOverrideControl>;
  updatedAt?: number;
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
  type: 'invite_bonus' | 'trade_rebate' | 'bind_bonus' | 'card_cashback' | 'presale_bonus' | 'idr_invite_commission' | 'idr_withdraw';
  title: string;
  amountUsd: number;
  amountIdr?: number;
  tokenAmount: string;
  tokenSymbol: string;
  timestamp: number;
  fromUser: string;
  status: 'credited' | 'pending' | 'completed' | 'rejected';
  campaignId?: string;
  networkId?: string;
  note?: string;
}

export interface ReferralIdrConfig {
  enabled: boolean;
  commissionPerInviteIdr: number;
  minWithdrawIdr: number;
  minInvitesToWithdraw: number;
  minDepositRequiredIdr: number;
  requireAdminApproval: boolean;
  termsNote: string;
  updatedAt: number;
}

export interface ReferralProfile {
  referralCode: string;
  boundReferrerCode?: string;
  totalInvitedCount: number;
  totalRewardsEarnedUsd: number;
  totalRewardsEarnedIdr?: number;
  rebatesUnlocked: boolean;
  swapRebateRate: number; // e.g. 60%
  perpsRebateRate: number; // e.g. 20%
  presaleReferralRate?: number; // e.g. 5%
  presaleBuyerBonusRate?: number; // e.g. 2%
  totalPresaleRewardsEth?: number;
  totalPresaleRewardsBnb?: number;
  totalPresaleRewardsTokens?: number;
}

export interface QRISMerchantConfig {
  merchantName: string;
  qrisImageUrl?: string;
  qrisPayload?: string;
  qrisRawPayload?: string;
  bankName: string;
  accountHolderName: string;
  accountNumber: string;
  instructions: string;
  exchangeRateIdrPerUsd: number;
  autoCreditEnabled: boolean;
  enabled: boolean;
  updatedAt?: number;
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
  balanceCredited?: boolean;
  creditedAt?: number;
  creditedAmount?: number;
}

export interface NotificationSettings {
  enabled: boolean;
  pushNotifications: boolean;
  transactionAlerts: boolean;
  priceAlerts: boolean;
  signalAlerts?: boolean; // New memecoin 100x signals on Solana / Robinhood / Base
  qrisAlerts: boolean;
  securityAlerts: boolean;
  rewardAlerts: boolean;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
}

export type NotificationCategory = 'all' | 'tx' | 'price' | 'signal' | 'qris' | 'security' | 'reward';

export interface AppNotificationItem {
  id: string;
  type: 'tx_incoming' | 'tx_outgoing' | 'price_alert' | 'memecoin_signal' | 'qris_deposit' | 'security' | 'reward' | 'system';
  title: string;
  body: string;
  timestamp: number;
  read: boolean;
  category: 'tx' | 'price' | 'signal' | 'qris' | 'security' | 'reward';
  actionUrl?: string;
  txHash?: string;
  tokenSymbol?: string;
  amount?: string;
  networkId?: NetworkId;
  signalData?: any;
}

export interface RekberEscrowConfig {
  escrowWalletAddress: string;
  escrowWalletNetwork?: string;
  escrowSolanaAddress?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountHolder?: string;
  ewalletProvider?: string;
  ewalletNumber?: string;
  ewalletHolder?: string;
  qrisMerchantName?: string;
  qrisImageUrl?: string;
  qrisPayload?: string;
  paymentInstructions?: string;
  updatedAt?: number;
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
  dappsEnabled?: boolean;
  qrisEnabled?: boolean;
  sendEnabled?: boolean;
  receiveEnabled?: boolean;
  minDepositUsd?: number;
  minWithdrawUsd?: number;
  p2pEnabled?: boolean;
  p2pWhitelistOnly?: boolean;
  p2pWhitelistedWallets?: string[];
  p2pVerifiedMerchants?: P2PVerifiedMerchant[];
  rekberFeePercent?: number;
  rekberEscrowConfig?: RekberEscrowConfig;
  slotEngineEnabled?: boolean;
  slotEngineConfig?: SlotEngineConfig;
  pulseIndexConfig?: PulseIndexConfig;
  earnEnabled?: boolean;
  loanEnabled?: boolean;
  stocksEnabled?: boolean;
  [key: string]: any;
}

export const DEFAULT_REKBER_ESCROW_CONFIG: RekberEscrowConfig = {
  escrowWalletAddress: '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
  escrowWalletNetwork: 'Base / BSC / ETH (USDT / ETH / USDC)',
  escrowSolanaAddress: '',
  bankName: '',
  bankAccountNumber: '',
  bankAccountHolder: '',
  ewalletProvider: '',
  ewalletNumber: '',
  ewalletHolder: '',
  qrisMerchantName: 'BaseRocky Escrow Official',
  qrisImageUrl: '',
  qrisPayload: '',
  paymentInstructions: 'Transfer tepat sesuai nominal tagihan Rekber, lalu unggah bukti transfer di Room Escrow agar dana segera diamankan.'
};

export const DEFAULT_SYSTEM_FEATURES: SystemFeatureFlags = {
  depositEnabled: true,
  withdrawEnabled: true,
  swapEnabled: true,
  futuresEnabled: true,
  presaleEnabled: true,
  maintenanceMode: false,
  maintenanceNotice: 'Sistem BaseRocky sedang dalam pemeliharaan terencana.',
  announcementNotice: '',
  depositBankName: 'QRIS / BCA / Mandiri',
  depositAccountNumber: 'QRIS-LIVE-888',
  depositAccountHolder: 'ALINA CELL / BaseRocky Foundation',
  depositCryptoAddress: '0x395b00F298F2fA982C944c688c2227d8961726aA',
  depositMinIdr: 50000,
  depositMaxIdr: 50000000,
  withdrawMinUsd: 10,
  dappsEnabled: true,
  qrisEnabled: true,
  sendEnabled: true,
  receiveEnabled: true,
  minDepositUsd: 1.0,
  minWithdrawUsd: 2.0,
  p2pEnabled: true,
  p2pWhitelistOnly: false,
  rekberFeePercent: 0,
  rekberEscrowConfig: { ...DEFAULT_REKBER_ESCROW_CONFIG },
  p2pWhitelistedWallets: ['0xd6192B52cFdFD3774027f88F2dd6a729800bB435', '0x395b00F298F2fA982C944c688c2227d8961726aA'],
  p2pVerifiedMerchants: [
    {
      walletAddress: '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
      name: 'StakeStore Official',
      badge: 'gold',
      depositBondUsd: 5000,
      completionRate: 100.0,
      ordersCompleted: 1250,
      isActive: true,
      joinedAt: 1704067200000
    },
    {
      walletAddress: '0x395b00F298F2fA982C944c688c2227d8961726aA',
      name: 'ALINA CELL Merchant',
      badge: 'gold',
      depositBondUsd: 10000,
      completionRate: 99.8,
      ordersCompleted: 3420,
      isActive: true,
      joinedAt: 1704067200000
    }
  ],
  slotEngineEnabled: true,
  earnEnabled: true,
  loanEnabled: true,
  stocksEnabled: true
};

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
  slotEngineConfig?: SlotEngineConfig;
  pulseIndexConfig?: PulseIndexConfig;
  limboConfig?: LimboConfig;
  plinkoConfig?: PlinkoConfig;
  chickenConfig?: ChickenConfig;
  kenoConfig?: KenoConfig;
  earnConfig?: EarnGlobalConfig;
  loanConfig?: LoanGlobalConfig;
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
  updatedAt?: number;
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
  airdropEnabled?: boolean;
  airdropAmount?: number;
  airdropFeeEth?: number;
  airdropTotalClaimed?: number;
  airdropMaxClaims?: number;
  airdropTitleId?: string;
  airdropTitleEn?: string;
  airdropDescId?: string;
  airdropDescEn?: string;
  airdropUnlimitedClaims?: boolean;
}

export interface AirdropClaimRecord {
  campaignId: string;
  tokenSymbol: string;
  userAddress: string;
  txHash: string;
  amount: number;
  feePaid: string;
  networkId: NetworkId;
  timestamp: number;
  explorerUrl?: string;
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

export type ToastType = 'pending' | 'success' | 'error' | 'info' | 'warning';

export interface ToastNotification {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  badgeLabel?: string;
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
  feeTxHash?: string;
  blockNumber?: number;
  isOnChainVerified?: boolean;
  explorerTokenUrl?: string;
  explorerTxUrl?: string;
  chainId?: number;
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
  adminNote?: string;
  serverBalanceDeducted?: boolean;
  serverRefunded?: boolean;
  deductedNetworkId?: string;
  refundedAt?: number;
  refundedAmount?: number;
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

// ==========================================
// P2P (PEER-TO-PEER) TRADING TYPES
// ==========================================

export type P2PPaymentMethodType = 'bank_transfer' | 'e_wallet' | 'qris' | 'wallet_escrow';

export type RekberCategory =
  | 'account'
  | 'service'
  | 'digital_goods'
  | 'physical_goods'
  | 'crypto'
  | 'custom_rekber';

export type RekberSettlementOption = 'wallet_escrow' | 'manual_transfer' | 'both';

export interface P2PPaymentMethod {
  id: string;
  type: P2PPaymentMethodType;
  name: string; // e.g. 'BCA', 'Bank Mandiri', 'DANA', 'GoPay', 'QRIS', 'Dompet Escrow BaseRocky'
  accountNumber: string;
  accountHolder: string;
  bankName?: string;
  qrCodeUrl?: string;
}

export interface P2POffer {
  id: string;
  creatorAddress: string;
  creatorName: string;
  creatorAvatar?: string;
  creatorOrdersCompleted: number;
  creatorCompletionRate: number; // e.g. 99.4%
  type: 'buy' | 'sell'; // 'sell' = maker sells item/service/crypto; 'buy' = maker seeks/buys item/service/crypto
  listingCategory?: RekberCategory;
  title?: string;
  storeName?: string;
  description?: string;
  deliverables?: string;
  productImageUrl?: string;
  warrantyHours?: number;
  unitLabel?: string;
  locationOrDelivery?: string;
  settlementMode?: RekberSettlementOption;
  escrowAsset?: 'IDR' | 'USDT';
  isPublicGlobal?: boolean;
  cryptoAsset: string;
  cryptoSymbol: string;
  networkId: NetworkId;
  fiatCurrency: string; // 'IDR' | 'USDT'
  pricePerUnit: number; // in IDR (or USD if USDT)
  availableAmount: number; // in units / stock
  minLimitFiat: number;
  maxLimitFiat: number;
  paymentMethods: P2PPaymentMethod[];
  terms: string;
  paymentTimeLimitMinutes: number;
  createdAt: number;
  status: 'active' | 'paused' | 'closed';
  isMerchant?: boolean;
  verificationBadge?: P2PVerificationBadge;
}

export type P2PVerificationBadge = 'none' | 'blue' | 'gold';

export interface P2PVerifiedMerchant {
  walletAddress: string;
  name: string;
  badge: P2PVerificationBadge;
  ordersCompleted: number;
  completionRate: number;
  isActive: boolean;
  createdAt?: number;
  depositBondUsd?: number;
  joinedAt?: number;
}

export type P2POrderStatus =
  | 'pending_payment'             // Buyer has to lock wallet funds or transfer fiat within countdown timer
  | 'paid_pending_release'        // Funds locked in Escrow / fiat paid -> awaiting crypto release or seller item delivery
  | 'delivered_pending_inspection'// Seller delivered account/service/item -> Buyer inspecting before releasing escrow
  | 'completed'                   // Escrow released to Seller / Buyer confirmed
  | 'cancelled'                   // Order cancelled & escrow refunded
  | 'disputed';                   // Dispute raised for admin mediation

export interface P2PChatMessage {
  id: string;
  senderAddress: string;
  senderName: string;
  text: string;
  timestamp: number;
  isSystem?: boolean;
  proofImageUrl?: string;
}

export interface P2POrder {
  id: string;
  orderNumber: string; // e.g. 'RKB-261205-4821' or 'P2P-260916-4821'
  offerId: string;
  takerType: 'buy' | 'sell'; // 'buy' = active user is buying, 'sell' = active user is selling
  listingCategory?: RekberCategory;
  orderTitle?: string;
  orderDescription?: string;
  deliverables?: string;
  warrantyHours?: number;
  settlementMode?: 'wallet_escrow' | 'manual_transfer';
  escrowCurrency?: string; // 'IDR' | 'USDT' | cryptoSymbol
  walletEscrowLocked?: boolean;
  walletEscrowAmount?: number;
  walletEscrowNetworkId?: NetworkId;
  rekberFeePercent?: number;
  rekberFeeAmount?: number;
  customInviteCode?: string; // e.g. 'RKB-7492'
  initiatedByRole?: 'buyer' | 'seller';
  buyerAddress: string;
  buyerName: string;
  sellerAddress: string;
  sellerName: string;
  cryptoAsset: string;
  cryptoSymbol: string;
  cryptoAmount: number;
  pricePerUnit: number;
  fiatAmount: number;
  fiatCurrency: string;
  selectedPaymentMethod: P2PPaymentMethod;
  status: P2POrderStatus;
  escrowStatus: 'locked' | 'released' | 'refunded';
  escrowAmount: number;
  createdAt: number;
  expiresAt: number;
  paidAt?: number;
  deliverySubmittedAt?: number;
  deliveryPayloadText?: string;
  deliveryProofImageUrl?: string;
  completedAt?: number;
  cancelledAt?: number;
  disputedAt?: number;
  disputeReason?: string;
  disputeResolvedBy?: string;
  paymentProofImageUrl?: string;
  messages: P2PChatMessage[];
}

export type PulseIndexControlMode = 'auto_rtp' | 'force_win' | 'force_lose';
export type PulseIndexVolatility = 'low' | 'normal' | 'high';

export interface PulseIndexConfig {
  enabled: boolean;
  rtpPercent: number; // 5% - 110%
  controlMode: PulseIndexControlMode;
  volatilityLevel: PulseIndexVolatility;
  houseFeePercent: number; // 0% - 10% (fee on winning profit)
  maxLeverage: number; // e.g. 500
  maxPayoutMultiplier: number; // e.g. 10 (caps max payout to 10x bet)
  totalRounds: number;
  totalWins: number;
  totalLosses: number;
  totalVolumeIdr: number;
  totalPayoutIdr: number;
  updatedAt?: number;
}

export type LimboControlMode = 'auto_rtp' | 'force_win' | 'force_lose';

export interface LimboConfig {
  enabled: boolean;
  rtpPercent: number; // 5% - 110% (default 99.0% Stake standard)
  controlMode: LimboControlMode;
  houseFeePercent: number; // 0% - 15%
  maxMultiplier: number; // up to 1,000,000x
  totalRounds: number;
  totalWins: number;
  totalLosses: number;
  totalVolumeIdr: number;
  totalPayoutIdr: number;
  updatedAt?: number;
}

export type ArcadeRtpControlMode = 'auto_rtp' | 'force_win' | 'force_lose';

export interface PlinkoConfig {
  enabled: boolean;
  rtpPercent: number; // 5% - 110% (default 99.0%)
  controlMode: ArcadeRtpControlMode;
  houseFeePercent: number; // 0% - 15%
  maxMultiplier: number; // up to 1,000x
  totalRounds: number;
  totalWins: number;
  totalLosses: number;
  totalVolumeIdr: number;
  totalPayoutIdr: number;
  updatedAt?: number;
}

export interface ChickenConfig {
  enabled: boolean;
  rtpPercent: number; // 5% - 110% (default 98.0%)
  controlMode: ArcadeRtpControlMode;
  houseFeePercent: number; // 0% - 15%
  maxMultiplier: number; // up to 123,450x
  totalRounds: number;
  totalWins: number;
  totalLosses: number;
  totalVolumeIdr: number;
  totalPayoutIdr: number;
  updatedAt?: number;
}

export interface KenoConfig {
  enabled: boolean;
  rtpPercent: number; // 5% - 110% (default 99.0%)
  controlMode: ArcadeRtpControlMode;
  houseFeePercent: number; // 0% - 15%
  maxMultiplier: number; // up to 1,000x
  totalRounds: number;
  totalWins: number;
  totalLosses: number;
  totalVolumeIdr: number;
  totalPayoutIdr: number;
  updatedAt?: number;
}

export type UserRtpControlMode = 'follow_global' | 'auto_rtp' | 'force_win' | 'force_lose';

export interface UserGameRtpOverride {
  walletAddress: string;
  label?: string;
  controlMode: UserRtpControlMode;
  rtpPercent: number; // 5% - 110%
  slotControlMode?: UserRtpControlMode;
  slotRtpPercent?: number; // 5% - 110%
  isBlocked?: boolean;
  note?: string;
  updatedAt: number;
}

export interface PlayerGameStats {
  totalRounds: number;
  totalWins: number;
  totalLosses: number;
  totalVolumeIdr: number;
  totalPayoutIdr: number;
  netPnlIdr: number;
  actualRtpPercent: number;
}

export interface PlayerActiveBetInfo {
  id: string;
  gameType: 'pulse_index' | 'slot_machine' | 'keno' | 'plinko' | 'limbo' | 'chicken' | 'hilo';
  direction?: 'up' | 'down';
  indexLabel?: string;
  tokenSymbol?: string;
  betAmount: number;
  currency: string;
  leverage?: number;
  timeframe?: string;
  entryPrice?: number;
  currentPrice?: number;
  bustPrice?: number;
  roePct?: number;
  estPayout?: number;
  startedAt: number;
  settleAt?: number;
}

export interface PlayerRecentRoundLog {
  id: string;
  gameType: 'pulse_index' | 'slot_machine' | 'keno' | 'plinko' | 'limbo' | 'chicken' | 'hilo';
  direction?: 'up' | 'down';
  indexLabel?: string;
  currency: string;
  betAmount: number;
  payout: number;
  pnl: number;
  roePct?: number;
  multiplier?: number;
  leverage?: number;
  networkId?: string;
  houseFee?: number;
  outcome: 'win' | 'loss' | 'bust' | 'cashout';
  timestamp: number;
}

export interface LivePlayerActivityRecord {
  walletAddress: string;
  userAddress?: string;
  status: 'playing' | 'idle' | 'offline';
  isOnline?: boolean;
  lastGame?: 'pulse_index' | 'slot_machine' | 'keno' | 'plinko' | 'limbo' | 'chicken' | null;
  currentGame?: 'pulse_index' | 'slot_machine' | 'keno' | 'plinko' | 'limbo' | 'chicken' | null;
  lastSeenAt: number;
  activeBet: PlayerActiveBetInfo | null;
  stats: PlayerGameStats;
  recentResults: PlayerRecentRoundLog[];
  override?: UserGameRtpOverride | null;
  balanceSummary?: {
    idr: number;
    usdt: number;
    brock: number;
  };
}

export type SlotGameMode = 'hybrid' | 'free_only' | 'wager_only';
export type SlotControlMode = 'auto_rtp' | 'force_win' | 'force_lose';

export interface SlotGameOverrideConfig {
  enabled?: boolean;
  rtpPercent?: number;
  controlMode?: 'follow_global' | SlotControlMode;
  maxwinMultiplier?: number;
}

export interface SlotEngineConfig {
  enabled: boolean;
  gameMode: SlotGameMode;
  controlMode?: SlotControlMode; // Global Win/Loss override for all slot games
  rtpPercent: number; // e.g. 5% - 110% (default 96.5%)
  jackpotMultiplier: number; // e.g. 50 (legacy)
  maxwinMultiplier: number; // e.g. 15,000x MAXWIN
  freeSpinBuyCostMultiplier: number; // 100x bet to buy 15 Free Spins
  anteBetMultiplier: number; // 1.25x bet for double chance of free spins
  dailyFreeSpinsLimit: number; // e.g. 3 spins per day per wallet
  freeSpinRewardBrock: number; // e.g. 100 BROCK
  supportedTokens: string[]; // ['IDR', 'USDT', 'BROCK', 'ETH']
  minBetIdr?: number; // e.g. 200 (Rp 200)
  maxBetIdr?: number; // e.g. 1000000 (Rp 1.000.000)
  minBetBrock: number; // e.g. 1
  maxBetBrock: number; // e.g. 10000
  minBetEth: number; // e.g. 0.000005
  maxBetEth: number; // e.g. 0.05
  minBetUsdt: number; // e.g. 0.01
  maxBetUsdt: number; // e.g. 100
  burnPercent: number; // e.g. 2% of wagers burned
  devFeePercent: number; // e.g. 1% to developer treasury
  serverSeed: string; // Provably fair secret seed
  serverSeedHash: string; // SHA-256 hash
  totalSpinsAllTime: number;
  totalWins?: number;
  totalLosses?: number;
  totalVolumeUsdAllTime: number;
  totalPayoutUsdAllTime: number;
  totalBurnedBrockAllTime: number;
  gameOverrides?: Record<string, SlotGameOverrideConfig>;
  updatedAt?: number;
}

export interface MultiplierOrb {
  col: number;
  row: number;
  value: number; // e.g. 2, 5, 10, 25, 50, 100, 250, 500, 1000, 5000, 10000
  color: string;
}

export interface TumbleWinStep {
  step: number;
  grid: string[][]; // 6 columns x 5 rows (before explode)
  nextGrid?: string[][]; // 6 columns x 5 rows (after explode & tumble fall)
  explodingCoords: { col: number; row: number }[];
  matchedSymbols: { symbolId: string; count: number; winAmount: number }[];
  stepWin: number;
  newMultipliers: MultiplierOrb[];
}

export interface SlotSpinResult {
  id: string;
  timestamp: number;
  userAddress: string;
  isFreeSpin: boolean;
  tokenSymbol: string;
  betAmount: number;
  reels: [string, string, string];
  grid?: string[][]; // 6x5 grid final (6 cols, 5 rows)
  initialGrid?: string[][]; // 6x5 initial grid before tumbles
  multiplier: number;
  totalMultiplierSum?: number;
  baseTumbleWin?: number;
  payoutAmount: number;
  isWin: boolean;
  isJackpot: boolean;
  isMaxWin?: boolean;
  isFreeSpinsTriggered?: boolean;
  scatterCount?: number;
  multipliers?: MultiplierOrb[];
  tumbles?: TumbleWinStep[];
  burnedAmount: number;
  devFeeAmount: number;
  clientSeed: string;
  nonce: number;
  resultHash: string;
  txHash?: string;
}

// ==========================================
// CUSTOMER SUPPORT & TELEGRAM INTEGRATION
// ==========================================

export interface CustomerSupportConfig {
  telegramUsername: string; // e.g. "@tapdex_official_support" or "tapdex_support"
  telegramSupportUrl: string; // e.g. "https://t.me/tapdex_official_support"
  telegramChannelUrl?: string; // e.g. "https://t.me/tapdex_announcements"
  supportAgentName: string; // e.g. "TapDEX Official Support & Dev Team"
  supportDefaultMessage: string; // pre-filled message template
  isOnline: boolean;
  workingHoursText: string; // e.g. "24 Jam / 7 Hari (Nonstop)" or "24/7 (Nonstop Developer Support)"
  autoReplyGreeting?: string;
  autoReplyGreetingEn?: string;
  announcement?: string;
  announcementEn?: string;
  whatsappNumber?: string; // Optional legacy fallback
  whatsappAgentName?: string;
  whatsappDefaultMessage?: string;
  updatedAt?: number;
}

export interface SupportChatMessage {
  id: string;
  sender: 'user' | 'developer' | 'system';
  senderName?: string;
  message: string;
  timestamp: number;
}

export interface SupportTicket {
  id: string;
  userAddress: string;
  userName?: string;
  userContact?: string; // Optional WhatsApp phone or email for direct follow up
  category: 'swap' | 'presale' | 'deposit_withdraw' | 'trading_bot' | 'wallet_security' | 'general';
  subject: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  createdAt: number;
  updatedAt: number;
  messages: SupportChatMessage[];
  unreadByAdmin?: boolean;
  unreadByUser?: boolean;
}

export interface StockAsset {
  symbol: string;
  name: string;
  fullName: string;
  category: 'stock' | 'etf' | 'commodity';
  region?: 'global' | 'indonesia';
  exchange?: string;
  priceUsd: number;
  priceIdr?: number;
  change24h: number;
  changeUsd: number;
  volume24h: string;
  volumeRawUsd: number;
  high24h: number;
  low24h: number;
  week52High: number;
  week52Low: number;
  marketCap: string;
  sharesOutstanding: string;
  peRatio?: number;
  eps?: number;
  dividendYield?: string;
  beta?: number;
  is24x7: boolean;
  logoBgColor: string;
  logoUrl?: string;
  logoSvg?: string;
  yahooSymbol?: string;
  isCustom?: boolean;
  isPriceLocked?: boolean;
  isPopular?: boolean;
  turnoverRank: number;
  earningsDate?: string;
  financialReport?: {
    revenue: string;
    netIncome: string;
    reportedEps: string;
    expectedEps: string;
    quarter: string;
  };
}

export interface StockOverrideControl {
  symbol: string;
  mode: 'live' | 'locked'; // 'live' = auto-sync Global / IDX market; 'locked' = fixed admin manual price
  manualPriceUsd?: number;
  manualPriceIdr?: number;
  change24h?: number;
  is24x7?: boolean;
  isPopular?: boolean;
  hidden?: boolean;
  updatedAt?: number;
}

export interface StockMarketAdminConfig {
  enabled: boolean;
  globalAutoSyncEnabled: boolean;
  tradingFeePercent: number;
  maxLeverage: number;
  usdIdrOverride?: number;
  overrides: Record<string, StockOverrideControl>;
  customStocks: StockAsset[];
  updatedAt?: number;
}

export interface StockTradeParams {
  symbol: string;
  side: 'buy' | 'sell';
  tradeMode: 'spot' | 'perps';
  amountUsd: number;
  leverage?: number;
  takeProfitPrice?: number;
  stopLossPrice?: number;
}

export interface PriceAlertRule {
  id: string;
  symbol: string; // base symbol, e.g. 'BTC', 'WOJ', 'NVDA'
  pairSymbol: string; // e.g. 'BTC/USDT' or 'NVDA'
  marketType: 'futures' | 'stock';
  condition: 'above' | 'below';
  targetPrice: number;
  createdAtPrice: number;
  isActive: boolean;
  repeat?: boolean;
  note?: string;
  createdAt: number;
  triggeredAt?: number;
  lastTriggeredPrice?: number;
}

// ==========================================
// BUNGA & EARN (GLOBAL STAKING VAULT) TYPES
// ==========================================

export type EarnAssetSymbol = 'BNB' | 'SOL' | 'ETH' | 'USDT' | 'USDC' | 'IDR';

export interface EarnAssetPoolConfig {
  symbol: EarnAssetSymbol;
  name: string;
  networkId: NetworkId;
  networkLabel: string;
  enabled: boolean;
  apyPercent: number; // Base flexible APY %
  minStake: number;
  flexibleEnabled: boolean;
  lock30DaysBonusApy: number; // Extra APY % for 30-day lock
  lock90DaysBonusApy: number; // Extra APY % for 90-day lock
  description?: string;
}

export interface EarnGlobalConfig {
  enabled: boolean;
  devEvmWalletAddress: string;
  devSolanaWalletAddress: string;
  devIdrAccountLabel?: string;
  autoRouteOnChainWhenAvailable?: boolean;
  pools: Record<EarnAssetSymbol, EarnAssetPoolConfig>;
  updatedAt?: number;
}

export interface EarnStakePosition {
  id: string;
  userAddress: string;
  symbol: EarnAssetSymbol;
  networkId: NetworkId;
  amount: number;
  amountUsd: number;
  apyPercent: number;
  lockDays: 0 | 30 | 90;
  stakedAt: number;
  unlockAt: number;
  lastClaimAt: number;
  claimedReward: number;
  status: 'active' | 'unstaked';
  unstakedAt?: number;
  devWalletAddress: string;
  settlementType: 'onchain' | 'internal';
  txHash: string;
  explorerUrl?: string;
  note?: string;
}

// ==========================================
// PINJAMAN / CRYPTO LOAN TYPES
// ==========================================

export type LoanCollateralSymbol = 'BTC' | 'ETH' | 'BNB' | 'SOL' | 'BROCK' | 'USDT' | 'USDC' | 'IDR';
export type LoanBorrowSymbol = 'USDT' | 'USDC' | 'IDR';
export type LoanTermDays = 7 | 14 | 30 | 90;

export interface LoanBorrowAssetConfig {
  symbol: LoanBorrowSymbol;
  name: string;
  networkId: NetworkId;
  enabled: boolean;
  aprPercent: number;
  minBorrow: number;
  maxBorrow: number;
  description?: string;
}

export interface LoanCollateralAssetConfig {
  symbol: LoanCollateralSymbol;
  name: string;
  networkId: NetworkId;
  enabled: boolean;
  maxLtvPercent: number;
  minCollateral: number;
}

export interface LoanGlobalConfig {
  enabled: boolean;
  autoApproveInstantLoan: boolean;
  autoRouteOnChainWhenAvailable: boolean;
  devCollateralEvmWallet: string;
  devCollateralSolanaWallet: string;
  devIdrTreasuryLabel?: string;
  initialMaxLtvPercent: number;
  marginCallLtvPercent: number;
  liquidationLtvPercent: number;
  liquidationPenaltyPercent: number;
  borrowAssets: Record<LoanBorrowSymbol, LoanBorrowAssetConfig>;
  collateralAssets: Record<LoanCollateralSymbol, LoanCollateralAssetConfig>;
  updatedAt?: number;
}

export interface LoanPositionRecord {
  id: string;
  userAddress: string;
  collateralSymbol: LoanCollateralSymbol;
  collateralNetworkId: NetworkId;
  collateralAmount: number;
  collateralPriceAtOpenUsd: number;
  collateralValueUsd: number;
  borrowSymbol: LoanBorrowSymbol;
  borrowNetworkId: NetworkId;
  principalAmount: number;
  remainingPrincipal: number;
  principalUsd: number;
  aprPercent: number;
  termDays: LoanTermDays;
  initialLtvPercent: number;
  marginCallLtvPercent: number;
  liquidationLtvPercent: number;
  liquidationPriceUsd: number;
  accruedInterestPaid: number;
  totalRepaidAmount: number;
  createdAt: number;
  dueAt: number;
  lastInterestCalcAt: number;
  approvedAt?: number;
  repaidAt?: number;
  rejectedAt?: number;
  liquidatedAt?: number;
  updatedAt?: number;
  disbursedCredited?: boolean;
  collateralRefunded?: boolean;
  serverSynced?: boolean;
  status: 'pending_approval' | 'active' | 'repaid' | 'rejected' | 'liquidated';
  devCollateralWallet: string;
  settlementType: 'onchain' | 'internal';
  collateralTxHash: string;
  repayTxHash?: string;
  explorerUrl?: string;
  note?: string;
}

// ==========================================
// AI SECURITY GUARDIAN TYPES
// ==========================================

export type AiGuardianRiskLevel = 'safe' | 'caution' | 'high' | 'critical';

export interface AiGuardianGlobalConfig {
  enabled: boolean;
  proUpgradeFeeUsd: number;
  deepAuditFeeUsd: number;
  revokeServiceFeeUsd: number;
  rescueFeePercent: number;
  feeRecipientAddress: string;
  swapFeeDiscountPercent: number;
  proSwapFeeDiscountPercent: number;
  rekberFeeDiscountPercent: number;
  rewardBrockPerRevoke: number;
  rewardBrockPerReport: number;
  rewardBrockHealthBonus: number;
  shieldPointsPerScan: number;
  totalFeesCollectedUsd: number;
  totalRewardsDistributedBrock: number;
  customThreats?: AiGuardianThreatEntry[];
  updatedAt?: number;
}

export const DEFAULT_AI_GUARDIAN_GLOBAL_CONFIG: AiGuardianGlobalConfig = {
  enabled: true,
  proUpgradeFeeUsd: 2.5,
  deepAuditFeeUsd: 0.25,
  revokeServiceFeeUsd: 0.15,
  rescueFeePercent: 0.5,
  feeRecipientAddress: '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
  swapFeeDiscountPercent: 25,
  proSwapFeeDiscountPercent: 45,
  rekberFeeDiscountPercent: 20,
  rewardBrockPerRevoke: 15,
  rewardBrockPerReport: 25,
  rewardBrockHealthBonus: 50,
  shieldPointsPerScan: 10,
  totalFeesCollectedUsd: 0,
  totalRewardsDistributedBrock: 0,
  updatedAt: 0
};

export interface AiGuardianUserPolicy {
  enabled: boolean;
  tier: 'basic' | 'pro';
  proActivatedAt?: number;
  panicLock: boolean;
  blockSilentTransfers: boolean;
  blockUnlimitedApprovals: boolean;
  maxSingleTxUsd: number;
  dailyLimitUsd: number;
  dailySpentUsd: number;
  dailySpentDate: string;
  requireWhitelistOnly: boolean;
  whitelistedAddresses: string[];
  rescueVaultAddress: string;
  shieldPoints: number;
  claimedHealthBonusAt?: number;
  totalRevokesCount: number;
  totalAuditsCount: number;
  totalBlockedThreats: number;
  totalBrockEarned: number;
}

export interface AiGuardianThreatEntry {
  address: string;
  label: string;
  category: 'drainer' | 'phishing' | 'honeypot' | 'malicious_spender';
  severity: 'critical' | 'high' | 'medium';
  source: 'builtin' | 'admin' | 'community';
  reportedBy?: string;
  createdAt: number;
}

export interface AiGuardianRiskAnalysis {
  riskScore: number;
  riskLevel: AiGuardianRiskLevel;
  verdict: string;
  summary: string;
  threats: string[];
  recommendedAction: 'allow' | 'warn' | 'block';
  blockedByPolicy: boolean;
  policyReason?: string;
  analyzedBy: 'gemini-4-hydrogen' | 'local-heuristic';
  aiError?: string;
  timestamp: number;
}

export interface AiGuardianApprovalItem {
  id: string;
  networkId: NetworkId;
  networkName: string;
  tokenSymbol: string;
  tokenAddress: string;
  tokenDecimals: number;
  spenderAddress: string;
  spenderName: string;
  allowanceRaw: string;
  allowanceFormatted: string;
  isUnlimited: boolean;
  riskLevel: AiGuardianRiskLevel;
  type: 'erc20_allowance' | 'spl_delegate';
}

export interface AiGuardianActivityLog {
  id: string;
  kind: 'audit' | 'revoke' | 'blocked_tx' | 'rescue' | 'pro_upgrade' | 'reward_claim' | 'report_threat';
  title: string;
  detail: string;
  feeUsd: number;
  brockReward: number;
  shieldPoints: number;
  txHash?: string;
  timestamp: number;
  userAddress: string;
}

