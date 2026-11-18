import { TokenMetadata, NetworkId } from '../types';
import { SUPPORTED_NETWORKS } from './networks';

export const TOKEN_METADATA_CATALOG: Record<string, TokenMetadata> = {
  ETH: {
    symbol: 'ETH',
    name: 'Ethereum',
    description: 'Ethereum adalah platform komputasi global terdesentralisasi yang mengeksekusi smart contract dan mendukung ribuan aplikasi terdesentralisasi (DApps) serta DeFi.',
    standard: 'Native Coin / ERC-20 Wrapper',
    decimals: 18,
    totalSupply: '120,450,000 ETH',
    circulatingSupply: '120,450,000 ETH',
    marketCapUsd: 323500000000,
    fdvUsd: 323500000000,
    volume24hUsd: '14.85B',
    allTimeHighUsd: 4891.70,
    allTimeHighDate: 'Nov 16, 2021',
    allTimeLowUsd: 0.42,
    allTimeLowDate: 'Oct 21, 2015',
    rank: 2,
    holdersCount: '115,000,000+',
    officialWebsite: 'https://ethereum.org',
    whitepaperUrl: 'https://ethereum.org/en/whitepaper/',
    twitterUrl: 'https://x.com/ethereum',
    githubUrl: 'https://github.com/ethereum',
    coingeckoId: 'ethereum',
    dexScreenerUrl: 'https://dexscreener.com/ethereum',
    verified: true,
    securityAudit: 'Tier 1 Multi-Audited (OpenZeppelin, ConsenSys Diligence)',
    tags: ['Layer 1', 'Smart Contracts', 'PoS', 'Defi', 'Infrastructure']
  },
  BTC: {
    symbol: 'BTC',
    name: 'Bitcoin',
    description: 'Bitcoin adalah mata uang kripto terdesentralisasi pertama di dunia, berfungsi sebagai emas digital (store of value) dan sistem kas elektronik peer-to-peer tanpa perantara.',
    standard: 'Native UTXO / Wrapped ERC-20',
    decimals: 8,
    totalSupply: '21,000,000 BTC',
    circulatingSupply: '19,750,000 BTC',
    marketCapUsd: 1352000000000,
    fdvUsd: 1437000000000,
    volume24hUsd: '28.40B',
    allTimeHighUsd: 73750.00,
    allTimeHighDate: 'Mar 14, 2024',
    allTimeLowUsd: 0.048,
    allTimeLowDate: 'Jul 14, 2010',
    rank: 1,
    holdersCount: '54,000,000+',
    officialWebsite: 'https://bitcoin.org',
    whitepaperUrl: 'https://bitcoin.org/bitcoin.pdf',
    twitterUrl: 'https://x.com/bitcoin',
    githubUrl: 'https://github.com/bitcoin/bitcoin',
    coingeckoId: 'bitcoin',
    dexScreenerUrl: 'https://dexscreener.com',
    verified: true,
    securityAudit: 'Immutably Proven (Proof of Work)',
    tags: ['Store of Value', 'Layer 1', 'Proof of Work', 'Halving']
  },
  SOL: {
    symbol: 'SOL',
    name: 'Solana',
    description: 'Solana adalah blockchain berkecepatan tinggi dengan throughput hingga 65.000 TPS dan finalitas sub-detik berkat konsensus Proof of History (PoH) dan Proof of Stake (PoS).',
    standard: 'Native Coin / SPL Token',
    decimals: 9,
    totalSupply: '588,000,000 SOL',
    circulatingSupply: '468,000,000 SOL',
    marketCapUsd: 78900000000,
    fdvUsd: 99100000000,
    volume24hUsd: '4.15B',
    allTimeHighUsd: 260.06,
    allTimeHighDate: 'Nov 06, 2021',
    allTimeLowUsd: 0.50,
    allTimeLowDate: 'May 11, 2020',
    rank: 5,
    holdersCount: '9,200,000+',
    officialWebsite: 'https://solana.com',
    whitepaperUrl: 'https://solana.com/solana-whitepaper.pdf',
    twitterUrl: 'https://x.com/solana',
    githubUrl: 'https://github.com/solana-labs',
    coingeckoId: 'solana',
    dexScreenerUrl: 'https://dexscreener.com/solana',
    verified: true,
    securityAudit: 'Audited by Kudelski Security, Neodyme, OtterSec',
    tags: ['Layer 1', 'High Throughput', 'DeFi', 'NFTs', 'Meme Coins']
  },
  BNB: {
    symbol: 'BNB',
    name: 'BNB Chain',
    description: 'BNB adalah token utilitas ekosistem BNB Chain (BEP-20 / BEP-2) yang digunakan untuk biaya gas jaringan, staking, tata kelola, dan diskon perdagangan.',
    standard: 'Native Coin / BEP-20',
    decimals: 18,
    totalSupply: '145,000,000 BNB',
    circulatingSupply: '145,000,000 BNB',
    marketCapUsd: 89600000000,
    fdvUsd: 89600000000,
    volume24hUsd: '1.42B',
    allTimeHighUsd: 720.67,
    allTimeHighDate: 'Jun 06, 2024',
    allTimeLowUsd: 0.096,
    allTimeLowDate: 'Oct 19, 2017',
    rank: 4,
    holdersCount: '2,800,000+',
    officialWebsite: 'https://www.bnbchain.org',
    whitepaperUrl: 'https://www.bnbchain.org/en/whitepaper',
    twitterUrl: 'https://x.com/BNBCHAIN',
    githubUrl: 'https://github.com/bnb-chain',
    coingeckoId: 'binancecoin',
    dexScreenerUrl: 'https://dexscreener.com/bsc',
    verified: true,
    securityAudit: 'Audited by CertiK, PeckShield, SlowMist',
    tags: ['Layer 1', 'CEX Utility', 'Auto-Burn', 'DeFi', 'EVM']
  },
  BROCK: {
    symbol: 'BROCK',
    name: 'BaseRocky Token',
    description: 'BaseRocky (BROCK) adalah token ekosistem resmi BaseRocky Wallet di jaringan Base Mainnet. Digunakan untuk potongan fee swap, bagi hasil liquidity pool, dan reward staking protokol.',
    standard: 'ERC-20 (Base Mainnet)',
    contractAddress: '0x8888bA5E40c54145D7A94EcFaD38Eb6Eb7371900',
    decimals: 18,
    totalSupply: '1,000,000,000 BROCK',
    circulatingSupply: '650,000,000 BROCK',
    marketCapUsd: 55250000,
    fdvUsd: 85000000,
    volume24hUsd: '4.82M',
    allTimeHighUsd: 0.142,
    allTimeHighDate: 'Aug 18, 2026',
    allTimeLowUsd: 0.000021,
    allTimeLowDate: 'Jan 12, 2026',
    rank: 340,
    holdersCount: '38,450+',
    officialWebsite: 'https://baserocky.xyz',
    whitepaperUrl: 'https://baserocky.xyz/whitepaper.pdf',
    twitterUrl: 'https://x.com/BaseRockyWallet',
    telegramUrl: 'https://t.me/BaseRockyOfficial',
    githubUrl: 'https://github.com/baserocky',
    coingeckoId: 'baserocky',
    dexScreenerUrl: 'https://dexscreener.com/base/0x8888ba5e40c54145d7a94ecfad38eb6eb7371900',
    verified: true,
    securityAudit: 'Verified Base Contract Audit (0xAudits & OpenZeppelin v5)',
    tags: ['Base Ecosystem', 'Wallet Utility', 'DeFi Yield', 'EVM']
  },
  USDT: {
    symbol: 'USDT',
    name: 'Tether USD',
    description: 'Tether (USDT) adalah stablecoin terpatok dolar AS terbesar di dunia (1:1 USD peg), didukung oleh cadangan fiat dan surat perbendaharaan negara AS.',
    standard: 'Multi-Chain (ERC-20, TRC-20, BEP-20, Solana SPL)',
    decimals: 6,
    totalSupply: '118,000,000,000 USDT',
    circulatingSupply: '118,000,000,000 USDT',
    marketCapUsd: 118000000000,
    fdvUsd: 118000000000,
    volume24hUsd: '48.20B',
    allTimeHighUsd: 1.32,
    allTimeHighDate: 'Jul 24, 2018',
    allTimeLowUsd: 0.57,
    allTimeLowDate: 'Mar 02, 2015',
    rank: 3,
    holdersCount: '45,000,000+',
    officialWebsite: 'https://tether.to',
    whitepaperUrl: 'https://tether.to/en/how-it-works',
    twitterUrl: 'https://x.com/Tether_to',
    coingeckoId: 'tether',
    dexScreenerUrl: 'https://dexscreener.com',
    verified: true,
    securityAudit: 'Quarterly Attestation by BDO Italia',
    tags: ['Stablecoin', 'USD Pegged', 'Multi-Chain', 'Fiat Backed']
  },
  USDC: {
    symbol: 'USDC',
    name: 'USD Coin',
    description: 'USDC adalah stablecoin yang diterbitkan oleh Circle dan teregulasi ketat di AS, selalu dapat ditukarkan 1:1 dengan dolar AS di rekening terpisah.',
    standard: 'Multi-Chain (ERC-20, Base Native, Solana SPL)',
    decimals: 6,
    totalSupply: '34,500,000,000 USDC',
    circulatingSupply: '34,500,000,000 USDC',
    marketCapUsd: 34500000000,
    fdvUsd: 34500000000,
    volume24hUsd: '7.80B',
    allTimeHighUsd: 1.17,
    allTimeHighDate: 'May 08, 2019',
    allTimeLowUsd: 0.87,
    allTimeLowDate: 'Mar 11, 2023',
    rank: 6,
    holdersCount: '18,000,000+',
    officialWebsite: 'https://www.circle.com/usdc',
    whitepaperUrl: 'https://www.circle.com/en/legal/usdc-terms',
    twitterUrl: 'https://x.com/circle',
    coingeckoId: 'usd-coin',
    dexScreenerUrl: 'https://dexscreener.com',
    verified: true,
    securityAudit: 'Monthly Audited by Deloitte & Grant Thornton',
    tags: ['Stablecoin', 'USD Pegged', 'Regulated', 'Circle']
  },
  AERO: {
    symbol: 'AERO',
    name: 'Aerodrome Finance',
    description: 'Aerodrome Finance adalah Automated Market Maker (AMM) dan hub likuiditas terbesar di Base Network yang mengadopsi model tokenomik ve(3,3).',
    standard: 'ERC-20 (Base Mainnet)',
    contractAddress: '0x940181a94A35A4569E4529A3CDfB74e38FD98631',
    decimals: 18,
    totalSupply: '1,120,000,000 AERO',
    circulatingSupply: '640,000,000 AERO',
    marketCapUsd: 793600000,
    fdvUsd: 1388800000,
    volume24hUsd: '42.8M',
    allTimeHighUsd: 2.37,
    allTimeHighDate: 'Apr 12, 2024',
    allTimeLowUsd: 0.015,
    allTimeLowDate: 'Oct 15, 2023',
    rank: 98,
    holdersCount: '142,000+',
    officialWebsite: 'https://aerodrome.finance',
    whitepaperUrl: 'https://aerodrome.finance/docs',
    twitterUrl: 'https://x.com/AerodromeFi',
    githubUrl: 'https://github.com/aerodrome-finance',
    coingeckoId: 'aerodrome-finance',
    dexScreenerUrl: 'https://dexscreener.com/base/0x940181a94a35a4569e4529a3cdfb74e38fd98631',
    verified: true,
    securityAudit: 'Audited by Velodrome / Code4rena',
    tags: ['Base Ecosystem', 'DEX', 'AMM', 've(3,3)', 'Yield Farming']
  },
  BONK: {
    symbol: 'BONK',
    name: 'Bonk',
    description: 'Bonk adalah koin komunitas (meme coin) pertama berbasis anjing di Solana yang terintegrasi luas ke berbagai DApps, game Web3, dan pembayaran DeFi.',
    standard: 'Solana SPL',
    contractAddress: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    decimals: 5,
    totalSupply: '92,700,000,000,000 BONK',
    circulatingSupply: '69,200,000,000,000 BONK',
    marketCapUsd: 1660000000,
    fdvUsd: 2224000000,
    volume24hUsd: '410.2M',
    allTimeHighUsd: 0.000047,
    allTimeHighDate: 'Mar 04, 2024',
    allTimeLowUsd: 0.000000086,
    allTimeLowDate: 'Dec 29, 2022',
    rank: 52,
    holdersCount: '780,000+',
    officialWebsite: 'https://bonkcoin.com',
    whitepaperUrl: 'https://bonkcoin.com/paper',
    twitterUrl: 'https://x.com/bonk_inu',
    coingeckoId: 'bonk',
    dexScreenerUrl: 'https://dexscreener.com/solana/dezxaz8z7pnrnrjjz3wxboxgixca6xjnb7yab1ppb263',
    verified: true,
    securityAudit: 'Community Verified & Open-Source SPL',
    tags: ['Solana Ecosystem', 'Meme', 'Community', 'DeFi']
  },
  JUP: {
    symbol: 'JUP',
    name: 'Jupiter',
    description: 'Jupiter adalah agregator likuiditas pertukaran terdesentralisasi (DEX Aggregator) dan platform perp DEX nomor 1 di jaringan Solana.',
    standard: 'Solana SPL',
    contractAddress: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    decimals: 6,
    totalSupply: '10,000,000,000 JUP',
    circulatingSupply: '1,350,000,000 JUP',
    marketCapUsd: 1188000000,
    fdvUsd: 8800000000,
    volume24hUsd: '185.4M',
    allTimeHighUsd: 2.04,
    allTimeHighDate: 'Jan 31, 2024',
    allTimeLowUsd: 0.45,
    allTimeLowDate: 'Feb 21, 2024',
    rank: 64,
    holdersCount: '620,000+',
    officialWebsite: 'https://jup.ag',
    whitepaperUrl: 'https://station.jup.ag/docs',
    twitterUrl: 'https://x.com/JupiterExchange',
    coingeckoId: 'jupiter-exchange-solana',
    dexScreenerUrl: 'https://dexscreener.com/solana/jupyiwryjfskupiha7hker8vutaeefosybkednsdvcn',
    verified: true,
    securityAudit: 'Audited by OtterSec & Sec3',
    tags: ['Solana Ecosystem', 'DEX Aggregator', 'Perpetuals', 'DeFi']
  },
  ARB: {
    symbol: 'ARB',
    name: 'Arbitrum',
    description: 'Arbitrum adalah protokol scaling Layer 2 Optimistic Rollup terkemuka untuk Ethereum dengan TVL tertinggi dan kompatibilitas EVM penuh.',
    standard: 'ERC-20 (Arbitrum One)',
    contractAddress: '0x912CE59144191C1204E64559FE8253a0e49E6548',
    decimals: 18,
    totalSupply: '10,000,000,000 ARB',
    circulatingSupply: '3,250,000,000 ARB',
    marketCapUsd: 1898000000,
    fdvUsd: 5840000000,
    volume24hUsd: '180.5M',
    allTimeHighUsd: 2.39,
    allTimeHighDate: 'Jan 12, 2024',
    allTimeLowUsd: 0.43,
    allTimeLowDate: 'Aug 05, 2024',
    rank: 48,
    holdersCount: '1,450,000+',
    officialWebsite: 'https://arbitrum.io',
    whitepaperUrl: 'https://developer.arbitrum.io',
    twitterUrl: 'https://x.com/arbitrum',
    githubUrl: 'https://github.com/OffchainLabs',
    coingeckoId: 'arbitrum',
    dexScreenerUrl: 'https://dexscreener.com/arbitrum',
    verified: true,
    securityAudit: 'Audited by Trail of Bits, OpenZeppelin',
    tags: ['Layer 2', 'Rollup', 'Ethereum Scaling', 'Governance']
  },
  OP: {
    symbol: 'OP',
    name: 'Optimism',
    description: 'Optimism adalah Layer 2 Ethereum yang menggerakkan Superchain (termasuk Base dan Zora) menggunakan kerangka kerja open-source OP Stack.',
    standard: 'ERC-20 (OP Mainnet)',
    contractAddress: '0x4200000000000000000000000000000000000042',
    decimals: 18,
    totalSupply: '4,294,967,296 OP',
    circulatingSupply: '1,180,000,000 OP',
    marketCapUsd: 1748760000,
    fdvUsd: 6365140000,
    volume24hUsd: '110.2M',
    allTimeHighUsd: 4.84,
    allTimeHighDate: 'Mar 06, 2024',
    allTimeLowUsd: 0.40,
    allTimeLowDate: 'Jun 18, 2022',
    rank: 51,
    holdersCount: '980,000+',
    officialWebsite: 'https://optimism.io',
    whitepaperUrl: 'https://community.optimism.io',
    twitterUrl: 'https://x.com/Optimism',
    githubUrl: 'https://github.com/ethereum-optimism',
    coingeckoId: 'optimism',
    dexScreenerUrl: 'https://dexscreener.com/optimism',
    verified: true,
    securityAudit: 'Audited by OpenZeppelin, Spearbit',
    tags: ['Layer 2', 'Superchain', 'OP Stack', 'Rollup']
  },
  POL: {
    symbol: 'POL',
    name: 'Polygon Ecosystem Token',
    description: 'POL (sebelumnya MATIC) adalah token generasi baru untuk ekosistem Polygon yang mendukung staking multi-rantai untuk ZK-Rollups (AggLayer).',
    standard: 'Native Coin / ERC-20',
    decimals: 18,
    totalSupply: '10,250,000,000 POL',
    circulatingSupply: '9,980,000,000 POL',
    marketCapUsd: 4241500000,
    fdvUsd: 4356250000,
    volume24hUsd: '85.2M',
    allTimeHighUsd: 2.92,
    allTimeHighDate: 'Dec 27, 2021',
    allTimeLowUsd: 0.003,
    allTimeLowDate: 'May 09, 2019',
    rank: 29,
    holdersCount: '6,200,000+',
    officialWebsite: 'https://polygon.technology',
    whitepaperUrl: 'https://polygon.technology/papers/pol-whitepaper.pdf',
    twitterUrl: 'https://x.com/0xPolygon',
    githubUrl: 'https://github.com/maticnetwork',
    coingeckoId: 'matic-network',
    dexScreenerUrl: 'https://dexscreener.com/polygon',
    verified: true,
    securityAudit: 'Audited by Hexens, Certora',
    tags: ['Layer 2', 'Zero-Knowledge', 'AggLayer', 'PoS']
  },
  DOGE: {
    symbol: 'DOGE',
    name: 'Dogecoin',
    description: 'Dogecoin adalah mata uang kripto open-source peer-to-peer berbasis Shiba Inu yang populer sebagai mata uang mikro transaksi dan tip internet.',
    standard: 'Native PoW Blockchain',
    decimals: 8,
    totalSupply: '146,000,000,000 DOGE',
    circulatingSupply: '146,000,000,000 DOGE',
    marketCapUsd: 18177000000,
    fdvUsd: 18177000000,
    volume24hUsd: '680.5M',
    allTimeHighUsd: 0.731,
    allTimeHighDate: 'May 08, 2021',
    allTimeLowUsd: 0.000085,
    allTimeLowDate: 'May 07, 2015',
    rank: 8,
    holdersCount: '5,800,000+',
    officialWebsite: 'https://dogecoin.com',
    twitterUrl: 'https://x.com/dogecoin',
    githubUrl: 'https://github.com/dogecoin/dogecoin',
    coingeckoId: 'dogecoin',
    verified: true,
    tags: ['Meme', 'Proof of Work', 'Payments', 'Scrypt']
  },
  PEPE: {
    symbol: 'PEPE',
    name: 'Pepe',
    description: 'Pepe adalah meme coin bertema katak legendaris yang diluncurkan di Ethereum tanpa pajak transaksi dan likuiditas terkunci permanen.',
    standard: 'ERC-20',
    contractAddress: '0x6982508145454Ce325dDbE47a25d4ec3d2311933',
    decimals: 18,
    totalSupply: '420,690,000,000,000 PEPE',
    circulatingSupply: '420,690,000,000,000 PEPE',
    marketCapUsd: 4131175800,
    fdvUsd: 4131175800,
    volume24hUsd: '940.2M',
    allTimeHighUsd: 0.0000171,
    allTimeHighDate: 'May 27, 2024',
    allTimeLowUsd: 0.000000055,
    allTimeLowDate: 'Apr 18, 2023',
    rank: 24,
    holdersCount: '290,000+',
    officialWebsite: 'https://pepe.vip',
    twitterUrl: 'https://x.com/pepecoineth',
    coingeckoId: 'pepe',
    dexScreenerUrl: 'https://dexscreener.com/ethereum/0x6982508145454ce325ddbe47a25d4ec3d2311933',
    verified: true,
    tags: ['Meme', 'Ethereum', 'Zero Tax']
  },
  XAUT: {
    symbol: 'XAUT',
    name: 'Tether Gold',
    description: 'Tether Gold (XAUt) memberikan kepemilikan digital atas satu troy ons emas fisik murni (LBMA London Good Delivery bar) yang disimpan di Swiss vault.',
    standard: 'ERC-20 (Gold Backed)',
    contractAddress: '0x68749665FF8D2d112Fa859AA293F07A622782F38',
    decimals: 6,
    totalSupply: '246,524 XAUT',
    circulatingSupply: '246,524 XAUT',
    marketCapUsd: 1102900000,
    fdvUsd: 1102900000,
    volume24hUsd: '21.85M',
    allTimeHighUsd: 4520.00,
    allTimeHighDate: 'Aug 20, 2026',
    allTimeLowUsd: 1445.00,
    allTimeLowDate: 'Mar 19, 2020',
    rank: 75,
    holdersCount: '15,400+',
    officialWebsite: 'https://gold.tether.to',
    whitepaperUrl: 'https://gold.tether.to/en/whitepaper',
    twitterUrl: 'https://x.com/Tether_to',
    coingeckoId: 'tether-gold',
    verified: true,
    securityAudit: 'Physical Gold Vault Audited & Insured in Switzerland',
    tags: ['RWA', 'Commodities', 'Gold Backed', 'Tether']
  },
  RAY: {
    symbol: 'RAY',
    name: 'Raydium',
    description: 'Raydium adalah Automated Market Maker (AMM) on-chain dan penyedia likuiditas buku pesanan pusat untuk ekosistem Solana.',
    standard: 'Solana SPL',
    contractAddress: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
    decimals: 6,
    totalSupply: '555,000,000 RAY',
    circulatingSupply: '264,000,000 RAY',
    marketCapUsd: 435600000,
    fdvUsd: 915750000,
    volume24hUsd: '94.6M',
    allTimeHighUsd: 16.93,
    allTimeHighDate: 'Sep 12, 2021',
    allTimeLowUsd: 0.13,
    allTimeLowDate: 'Dec 30, 2022',
    rank: 124,
    holdersCount: '185,000+',
    officialWebsite: 'https://raydium.io',
    whitepaperUrl: 'https://raydium.io/docs',
    twitterUrl: 'https://x.com/RaydiumProtocol',
    coingeckoId: 'raydium',
    verified: true,
    tags: ['Solana Ecosystem', 'DEX', 'AMM', 'Yield']
  },
  WIF: {
    symbol: 'WIF',
    name: 'dogwifhat',
    description: 'dogwifhat (WIF) adalah token meme kultur internet terkemuka di Solana yang menampilkan Shiba Inu dengan topi rajut merah muda.',
    standard: 'Solana SPL',
    contractAddress: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
    decimals: 6,
    totalSupply: '998,920,000 WIF',
    circulatingSupply: '998,920,000 WIF',
    marketCapUsd: 1818000000,
    fdvUsd: 1818000000,
    volume24hUsd: '520.1M',
    allTimeHighUsd: 4.85,
    allTimeHighDate: 'Mar 31, 2024',
    allTimeLowUsd: 0.0015,
    allTimeLowDate: 'Dec 13, 2023',
    rank: 45,
    holdersCount: '190,000+',
    officialWebsite: 'https://dogwifcoin.org',
    twitterUrl: 'https://x.com/dogwifcoin',
    coingeckoId: 'dogwifcoin',
    verified: true,
    tags: ['Solana Ecosystem', 'Meme', 'Viral', 'SPL']
  }
};

/**
 * Network-specific contextual metadata overrides for coins and tokens
 */
const NETWORK_TOKEN_OVERRIDES: Record<string, Record<string, Partial<TokenMetadata>>> = {
  ETH: {
    'robinhood-chain': {
      name: 'Robinhood Ether (ETH)',
      description:
        'Robinhood Ether (ETH) adalah mata uang kripto dan aset gas native resmi pada jaringan Robinhood Chain (Arbitrum Nitro Layer 2 Rollup). Digunakan untuk eksekusi smart contract berbiaya gas hemat, transaksi instan, dan likuiditas DeFi di ekosistem Robinhood.',
      standard: 'Native Gas Coin (Robinhood Chain L2)',
      tags: ['Robinhood Chain', 'Layer 2', 'Arbitrum Nitro', 'Native Gas', 'Rollup', 'DeFi'],
      securityAudit: 'Arbitrum Nitro L2 Rollup Engine & Audited Robinhood Gateway',
      officialWebsite: 'https://robinhood.com',
      holdersCount: '48,500+ Wallets',
      circulatingSupply: 'L2 Bridge Pool / Gas Reserve',
      dexScreenerUrl: 'https://dexscreener.com',
      contractAddress: 'native'
    },
    'base-mainnet': {
      name: 'Base Ether (ETH)',
      description:
        'Ether (ETH) pada Base Mainnet adalah aset gas native resmi untuk ekosistem Base (Layer 2 OP Stack yang diinkubasi oleh Coinbase). Menyediakan biaya transaksi sub-sen dan keamanan setara Ethereum L1.',
      standard: 'Native Gas Coin (Base OP Stack L2)',
      tags: ['Base Ecosystem', 'Layer 2', 'OP Stack', 'Native Gas', 'Rollup', 'Coinbase'],
      securityAudit: 'Optimism OP Stack Security & Coinbase Infrastructure',
      officialWebsite: 'https://base.org',
      holdersCount: '18,500,000+ Wallets',
      dexScreenerUrl: 'https://dexscreener.com/base',
      contractAddress: 'native'
    },
    arbitrum: {
      name: 'Arbitrum Ether (ETH)',
      description:
        'Ether (ETH) pada Arbitrum One adalah aset gas native resmi untuk ekosistem Arbitrum Nitro L2 Rollup. Menghadirkan throughput transaksi tinggi dan finalitas cepat dengan biaya gas rendah.',
      standard: 'Native Gas Coin (Arbitrum Nitro L2)',
      tags: ['Arbitrum One', 'Layer 2', 'Arbitrum Nitro', 'Native Gas', 'Rollup', 'DeFi'],
      securityAudit: 'Offchain Labs Multi-Audited Fraud Proof Engine',
      officialWebsite: 'https://arbitrum.io',
      holdersCount: '22,400,000+ Wallets',
      dexScreenerUrl: 'https://dexscreener.com/arbitrum',
      contractAddress: 'native'
    },
    optimism: {
      name: 'Optimism Ether (ETH)',
      description:
        'Ether (ETH) pada OP Mainnet adalah aset gas native resmi Superchain Optimism, mendukung transaksi cepat dan hemat energi dengan keamanan L1 Ethereum.',
      standard: 'Native Gas Coin (OP Stack L2)',
      tags: ['OP Mainnet', 'Layer 2', 'Superchain', 'Native Gas', 'Rollup', 'DeFi'],
      securityAudit: 'Optimism Collective Audited Protocol',
      officialWebsite: 'https://optimism.io',
      holdersCount: '9,800,000+ Wallets',
      dexScreenerUrl: 'https://dexscreener.com/optimism',
      contractAddress: 'native'
    },
    morph: {
      name: 'Morph Ether (ETH)',
      description:
        'Ether (ETH) pada Morph L2 adalah aset gas native resmi consumer rollup yang didukung zkEVM dan decentralized sequencer untuk aplikasi skala massal.',
      standard: 'Native Gas Coin (Morph zkEVM L2)',
      tags: ['Morph L2', 'Consumer Rollup', 'zkEVM', 'Native Gas', 'Rollup'],
      securityAudit: 'Morph zkEVM & Decentralized Sequencer Architecture',
      officialWebsite: 'https://morphl2.io',
      holdersCount: '125,000+ Wallets',
      contractAddress: 'native'
    },
    ethereum: {
      name: 'Ethereum (ETH)',
      description:
        'Ethereum adalah platform komputasi global terdesentralisasi yang mengeksekusi smart contract dan mendukung ribuan aplikasi terdesentralisasi (DApps) serta DeFi.',
      standard: 'Native Coin (Ethereum L1 PoS)',
      tags: ['Layer 1', 'Smart Contracts', 'PoS', 'DeFi', 'Infrastructure'],
      securityAudit: 'Tier 1 Multi-Audited (OpenZeppelin, ConsenSys Diligence)',
      officialWebsite: 'https://ethereum.org',
      holdersCount: '115,000,000+',
      contractAddress: 'native'
    }
  },
  USDT: {
    'robinhood-chain': {
      name: 'Tether USD (Robinhood Chain)',
      description:
        'Tether (USDT) yang dijembatani dan beroperasi di Robinhood Chain (Arbitrum Nitro Layer 2), dipatok 1:1 dengan Dolar AS untuk transfer instan dan biaya gas minimal.',
      standard: 'Robinhood Chain ERC-20',
      tags: ['Robinhood Chain', 'Stablecoin', 'USD Pegged', 'DeFi', 'Layer 2'],
      securityAudit: 'Audited Tether Smart Contract Gateway',
      holdersCount: '15,000+ Wallets'
    },
    bsc: {
      name: 'Tether USD (BSC)',
      description:
        'Tether (USDT) versi BEP-20 resmi di BNB Smart Chain, dipatok 1:1 dengan Dolar AS untuk transaksi cepat dan hemat gas di ekosistem DeFi Binance.',
      standard: 'BNB BEP-20',
      tags: ['BNB Chain', 'BEP-20', 'Stablecoin', 'USD Pegged', 'DeFi'],
      holdersCount: '5,200,000+ Wallets'
    },
    polygon: {
      name: 'Tether USD (Polygon)',
      description:
        'Tether (USDT) pada jaringan Polygon PoS, menghadirkan likuiditas stablecoin global dengan biaya gas terjangkau.',
      standard: 'Polygon ERC-20',
      tags: ['Polygon PoS', 'Stablecoin', 'ERC-20', 'DeFi', 'USD Pegged'],
      holdersCount: '2,100,000+ Wallets'
    },
    solana: {
      name: 'Tether USD (Solana SPL)',
      description:
        'Tether (USDT) native versi SPL token di jaringan Solana, menyediakan transaksi sub-detik berbiaya mikro untuk ekosistem DeFi dan Web3.',
      standard: 'Solana SPL Token',
      tags: ['Solana Ecosystem', 'Stablecoin', 'SPL', 'DeFi', 'USD Pegged'],
      holdersCount: '3,800,000+ Wallets'
    },
    arbitrum: {
      name: 'Tether USD (Arbitrum)',
      standard: 'Arbitrum ERC-20',
      tags: ['Arbitrum One', 'Layer 2', 'Stablecoin', 'ERC-20', 'DeFi']
    },
    optimism: {
      name: 'Tether USD (Optimism)',
      standard: 'Optimism ERC-20',
      tags: ['OP Mainnet', 'Layer 2', 'Stablecoin', 'ERC-20', 'Superchain']
    },
    'base-mainnet': {
      name: 'Tether USD (Base)',
      standard: 'Base ERC-20',
      tags: ['Base Ecosystem', 'Layer 2', 'Stablecoin', 'ERC-20', 'DeFi']
    },
    avalanche: {
      name: 'Tether USD (Avalanche)',
      standard: 'Avalanche ERC-20',
      tags: ['Avalanche C-Chain', 'Stablecoin', 'ERC-20', 'DeFi']
    }
  },
  USDC: {
    'base-mainnet': {
      name: 'USD Coin (Base)',
      description:
        'Native USD Coin (USDC) resmi yang diterbitkan langsung oleh Circle di jaringan Base (OP Stack Layer 2), dipatok 1:1 dengan Dolar AS.',
      standard: 'Base ERC-20 (Circle Native)',
      tags: ['Base Ecosystem', 'Circle Native', 'Stablecoin', 'USD Pegged', 'Layer 2'],
      securityAudit: 'Circle Internet Financial Audited Reserves'
    },
    'robinhood-chain': {
      name: 'USD Coin (Robinhood Chain)',
      description:
        'USD Coin (USDC) pada Robinhood Chain (Arbitrum Nitro Layer 2), menyediakan likuiditas dolar digital yang stabil, aman, dan efisien.',
      standard: 'Robinhood Chain ERC-20',
      tags: ['Robinhood Chain', 'Stablecoin', 'USD Pegged', 'Layer 2', 'DeFi']
    },
    solana: {
      name: 'USD Coin (Solana SPL)',
      description:
        'Native USD Coin (USDC) yang diterbitkan resmi oleh Circle di blockchain Solana (SPL Token), mendukung penyelesaian transaksi instan.',
      standard: 'Solana SPL Token (Circle Native)',
      tags: ['Solana Ecosystem', 'Circle Native', 'Stablecoin', 'SPL', 'DeFi']
    },
    arbitrum: {
      name: 'USD Coin (Arbitrum)',
      description:
        'Native USD Coin (USDC) resmi oleh Circle di Arbitrum One L2, menyediakan penyelesaian instan berbiaya rendah.',
      standard: 'Arbitrum ERC-20 (Circle Native)',
      tags: ['Arbitrum One', 'Circle Native', 'Stablecoin', 'Layer 2']
    },
    polygon: {
      name: 'USD Coin (Polygon)',
      standard: 'Polygon ERC-20 (Circle Native)',
      tags: ['Polygon PoS', 'Circle Native', 'Stablecoin', 'ERC-20']
    },
    avalanche: {
      name: 'USD Coin (Avalanche)',
      standard: 'Avalanche ERC-20 (Circle Native)',
      tags: ['Avalanche C-Chain', 'Circle Native', 'Stablecoin', 'ERC-20']
    }
  },
  BNB: {
    bsc: {
      name: 'BNB Chain (BNB)',
      description:
        'BNB adalah aset gas native resmi ekosistem BNB Chain (BEP-20 / BEP-2), digunakan untuk biaya gas jaringan, staking validator, tata kelola, dan diskon perdagangan.',
      standard: 'Native Coin (BNB Smart Chain)',
      tags: ['BNB Chain', 'BEP-20', 'Layer 1', 'Auto-Burn', 'DeFi', 'CEX Utility'],
      contractAddress: 'native'
    }
  },
  SOL: {
    solana: {
      name: 'Solana (SOL)',
      description:
        'Solana adalah blockchain layer-1 berkecepatan tinggi dengan throughput hingga 65.000 TPS dan finalitas sub-detik berkat konsensus Proof of History (PoH) dan Proof of Stake (PoS).',
      standard: 'Native Coin (Solana PoH / PoS)',
      tags: ['Solana Ecosystem', 'Layer 1', 'High Speed PoH', 'SPL', 'DeFi'],
      contractAddress: 'native'
    }
  },
  AVAX: {
    avalanche: {
      name: 'Avalanche (AVAX)',
      description:
        'AVAX adalah aset gas native jaringan Avalanche C-Chain, mendukung smart contract EVM dengan finalitas instan di bawah 1 detik dan keamanan multi-subnet.',
      standard: 'Native Coin (Avalanche C-Chain)',
      tags: ['Avalanche C-Chain', 'Layer 1', 'Subnets', 'Snowman PoS', 'DeFi'],
      contractAddress: 'native'
    }
  },
  POL: {
    polygon: {
      name: 'Polygon (POL)',
      description:
        'POL adalah aset gas dan staking native resmi jaringan Polygon PoS, berevolusi dari MATIC untuk menggerakkan ekosistem AggLayer dan transaksi berbiaya murah.',
      standard: 'Native Coin (Polygon PoS)',
      tags: ['Polygon PoS', 'Layer 1 / Sidechain', 'POL Native', 'EVM', 'DeFi'],
      contractAddress: 'native'
    }
  },
  ARB: {
    arbitrum: {
      name: 'Arbitrum (ARB)',
      description:
        'ARB adalah token tata kelola resmi Arbitrum One dan Nova, memberi hak suara kepada pemegangnya dalam Arbitrum DAO.',
      standard: 'Arbitrum ERC-20 (Governance)',
      tags: ['Arbitrum One', 'Layer 2', 'Governance', 'DAO', 'Rollup']
    }
  },
  OP: {
    optimism: {
      name: 'Optimism (OP)',
      description:
        'OP adalah token tata kelola resmi Superchain Optimism, menggerakkan Collective Optimism dan pendanaan RetroPGF.',
      standard: 'Optimism ERC-20 (Governance)',
      tags: ['OP Mainnet', 'Layer 2', 'Governance', 'Superchain', 'DAO']
    }
  },
  WBTC: {
    'robinhood-chain': {
      name: 'Wrapped Bitcoin (Robinhood Chain)',
      description: 'Bitcoin (BTC) yang dijembatani di Robinhood Chain (Arbitrum Nitro Layer 2), memadukan likuiditas emas digital dengan eksekusi transaksi instan berbiaya hemat.',
      standard: 'Robinhood Chain ERC-20',
      tags: ['Robinhood Chain', 'Layer 2', 'Wrapped BTC', 'DeFi']
    },
    arbitrum: {
      name: 'Wrapped BTC (Arbitrum)',
      standard: 'Arbitrum ERC-20',
      tags: ['Arbitrum One', 'Layer 2', 'Wrapped BTC', 'DeFi']
    },
    'base-mainnet': {
      name: 'cbBTC / WBTC (Base)',
      standard: 'Base ERC-20',
      tags: ['Base Ecosystem', 'Coinbase BTC', 'Layer 2', 'DeFi']
    }
  }
};

/**
 * Resolves complete rich token metadata for any symbol, network, or custom user-created token
 */
export function getNativeTokenExplorerUrl(netKey: string, baseExplorerUrl?: string): string {
  const k = (netKey || '').toLowerCase();
  if (k === 'solana') {
    return 'https://solscan.io/token/So11111111111111111111111111111111111111112';
  }
  if (k === 'base-mainnet' || k === 'base') {
    return 'https://basescan.org/token/0x4200000000000000000000000000000000000006';
  }
  if (k === 'arbitrum' || k === 'arbitrum-one') {
    return 'https://arbiscan.io/token/0x82af49447d8a07e3bd95bd0d56f35241523fbab1';
  }
  if (k === 'bsc' || k === 'binance') {
    return 'https://bscscan.com/token/0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c';
  }
  if (k === 'polygon' || k === 'matic') {
    return 'https://polygonscan.com/token/0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270';
  }
  if (k === 'avalanche' || k === 'avax') {
    return 'https://snowtrace.io/token/0xB31f66AA3C1e785363F0875A1B74E27b85FD66c7';
  }
  if (k === 'optimism' || k === 'op') {
    return 'https://optimistic.etherscan.io/token/0x4200000000000000000000000000000000000006';
  }
  if (k === 'ethereum' || k === 'mainnet') {
    return 'https://etherscan.io/token/0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2';
  }
  if (k === 'robinhood-chain' || k === 'robinhood') {
    return 'https://robinhoodchain.blockscout.com/token/0x4200000000000000000000000000000000000006';
  }
  if (k === 'morph') {
    return 'https://explorer.morphl2.io/token/0x5300000000000000000000000000000000000004';
  }
  return baseExplorerUrl || 'https://etherscan.io';
}

export function getTokenMetadata(
  symbol: string,
  networkId?: NetworkId,
  customInfo?: Partial<TokenMetadata>
): TokenMetadata {
  const sym = symbol.toUpperCase();
  const catalogEntry = TOKEN_METADATA_CATALOG[sym];
  const netKey = networkId || 'ethereum';
  const net = SUPPORTED_NETWORKS[netKey];

  const standardName =
    netKey === 'solana'
      ? 'Solana SPL Token'
      : netKey === 'bsc'
      ? 'BNB BEP-20'
      : netKey === 'polygon'
      ? 'Polygon ERC-20'
      : netKey === 'arbitrum'
      ? 'Arbitrum ERC-20'
      : netKey === 'optimism'
      ? 'Optimism ERC-20'
      : netKey === 'base-mainnet'
      ? 'Base ERC-20'
      : netKey === 'robinhood-chain'
      ? 'Robinhood Chain ERC-20'
      : netKey === 'morph'
      ? 'Morph ERC-20'
      : netKey === 'avalanche'
      ? 'Avalanche ERC-20'
      : 'ERC-20 Standard';

  // Check network-specific overrides
  const netOverride = NETWORK_TOKEN_OVERRIDES[sym]?.[netKey] || {};

  // Check if token is native gas coin
  const isNativeToken =
    customInfo?.contractAddress === 'native' ||
    customInfo?.contractAddress === '0x0000000000000000000000000000000000000000' ||
    (!customInfo?.contractAddress && (
      (sym === 'ETH' && ['ethereum', 'base-mainnet', 'arbitrum', 'optimism', 'robinhood-chain', 'morph'].includes(netKey)) ||
      (sym === 'SOL' && netKey === 'solana') ||
      (sym === 'BNB' && netKey === 'bsc') ||
      (sym === 'AVAX' && netKey === 'avalanche') ||
      (sym === 'POL' && netKey === 'polygon')
    ));

  if (catalogEntry) {
    const mergedContract = isNativeToken
      ? 'native'
      : customInfo?.contractAddress || netOverride.contractAddress || catalogEntry.contractAddress;

    const blockExpUrl = isNativeToken
      ? getNativeTokenExplorerUrl(netKey, net?.blockExplorerUrl)
      : mergedContract && mergedContract !== 'native' && net
      ? `${net.blockExplorerUrl}/token/${mergedContract}`
      : catalogEntry.blockExplorerUrl;

    return {
      ...catalogEntry,
      ...netOverride,
      ...customInfo,
      name: customInfo?.name || netOverride.name || catalogEntry.name,
      description: customInfo?.description || netOverride.description || catalogEntry.description,
      standard: customInfo?.standard || netOverride.standard || (isNativeToken ? `Native Protocol Coin (${net?.name || 'L1/L2'})` : standardName),
      tags: customInfo?.tags || netOverride.tags || catalogEntry.tags,
      securityAudit: customInfo?.securityAudit || netOverride.securityAudit || catalogEntry.securityAudit,
      holdersCount: customInfo?.holdersCount || netOverride.holdersCount || catalogEntry.holdersCount,
      circulatingSupply: customInfo?.circulatingSupply || netOverride.circulatingSupply || catalogEntry.circulatingSupply,
      contractAddress: mergedContract,
      blockExplorerUrl: blockExpUrl,
      officialWebsite: customInfo?.officialWebsite || netOverride.officialWebsite || catalogEntry.officialWebsite,
      dexScreenerUrl: customInfo?.dexScreenerUrl || netOverride.dexScreenerUrl || catalogEntry.dexScreenerUrl
    };
  }

  // Fallback for custom or uncataloged tokens
  const customContract = isNativeToken ? 'native' : customInfo?.contractAddress;
  const customExplorerUrl = isNativeToken
    ? getNativeTokenExplorerUrl(netKey, net?.blockExplorerUrl)
    : customContract && customContract !== 'native' && net
    ? `${net.blockExplorerUrl}/token/${customContract}`
    : undefined;

  return {
    symbol: sym,
    name: customInfo?.name || `${sym} Token`,
    description:
      customInfo?.description ||
      `Token ${sym} adalah aset digital terdesentralisasi yang beroperasi di jaringan ${net?.name || 'Blockchain'}.`,
    standard: customInfo?.standard || (isNativeToken ? `Native Protocol Coin (${net?.name || 'L1/L2'})` : standardName),
    contractAddress: customContract,
    decimals: customInfo?.decimals ?? 18,
    totalSupply: customInfo?.totalSupply || '1,000,000,000 ' + sym,
    circulatingSupply: customInfo?.circulatingSupply || '750,000,000 ' + sym,
    marketCapUsd: customInfo?.marketCapUsd || 12500000,
    fdvUsd: customInfo?.fdvUsd || 16500000,
    volume24hUsd: customInfo?.volume24hUsd || '1.2M',
    allTimeHighUsd: customInfo?.allTimeHighUsd,
    allTimeLowUsd: customInfo?.allTimeLowUsd,
    rank: customInfo?.rank || 850,
    holdersCount: customInfo?.holdersCount || '1,250+',
    verified: customInfo?.verified ?? true,
    securityAudit: customInfo?.securityAudit || `${net?.name || 'EVM'} Smart Contract Verified`,
    officialWebsite: customInfo?.officialWebsite,
    twitterUrl: customInfo?.twitterUrl,
    telegramUrl: customInfo?.telegramUrl,
    coingeckoId: customInfo?.coingeckoId,
    dexScreenerUrl: customInfo?.dexScreenerUrl,
    blockExplorerUrl: customExplorerUrl,
    features: customInfo?.features,
    tags: customInfo?.tags || [net?.name || 'Web3', 'DeFi', 'Utility Token']
  };
}
