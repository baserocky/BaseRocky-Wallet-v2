import React, { useState, useMemo, useEffect } from 'react';
import { useWallet } from '../context/WalletContext';
import { NetworkId, Token } from '../types';
import { CryptoIcon } from './CryptoIcon';
import { SmartTokenLogo } from './SmartTokenLogo';
import { AssetVerifiedBadge } from './AssetVerifiedBadge';
import { getAssetVerificationBadgeBySymbol } from '../services/futuresMarketControlService';
import { NativeBridge } from '../services/nativeBridge';
import { SUPPORTED_NETWORKS, getAllNetworks, normalizeNetworkId } from '../services/networks';
import {
  X,
  Search,
  Check,
  Sparkles,
  Layers,
  TrendingUp,
  Globe,
  Loader2,
  Plus
} from 'lucide-react';
import { detectTokenSmart, DetectedTokenResult } from '../services/smartTokenDetector';

interface TokenSelectModalProps {
  title?: string;
  selectedTokenSymbol?: string;
  onSelectToken: (token: Token, networkId?: NetworkId) => void;
  onClose: () => void;
  filterByNetwork?: boolean;
}

// Comprehensive multi-chain tradable & receivable tokens catalogue
export const ALL_SUPPORTED_MULTI_TOKENS: (Token & { chainName: string; chainBadge: string })[] = [
  // Ethereum
  {
    address: '0x0000000000000000000000000000000000000000',
    symbol: 'ETH',
    name: 'Ethereum',
    decimals: 18,
    balance: '0.00',
    priceUsd: 2684.50,
    change24h: 3.82,
    isNative: true,
    networkId: 'ethereum',
    chainName: 'Ethereum',
    chainBadge: 'ETH'
  },
  {
    address: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    symbol: 'USDT',
    name: 'Tether USD',
    decimals: 6,
    balance: '0.00',
    priceUsd: 1.00,
    change24h: 0.01,
    isNative: false,
    networkId: 'ethereum',
    chainName: 'Ethereum',
    chainBadge: 'ERC20'
  },
  {
    address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    symbol: 'USDC',
    name: 'USD Coin',
    decimals: 6,
    balance: '0.00',
    priceUsd: 1.00,
    change24h: -0.01,
    isNative: false,
    networkId: 'ethereum',
    chainName: 'Ethereum',
    chainBadge: 'ERC20'
  },
  {
    address: '0x54D2252757e1672EEaD234D27B1270728fF90581',
    symbol: 'BGB',
    name: 'Bitget Token',
    decimals: 18,
    balance: '0.00',
    priceUsd: 1.15,
    change24h: 3.42,
    isNative: false,
    networkId: 'ethereum',
    chainName: 'Ethereum',
    chainBadge: 'ETH'
  },
  {
    address: '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599',
    symbol: 'BTC',
    name: 'Wrapped Bitcoin',
    decimals: 8,
    balance: '0.00',
    priceUsd: 68450.00,
    change24h: 4.12,
    isNative: false,
    networkId: 'ethereum',
    chainName: 'Ethereum',
    chainBadge: 'WBTC'
  },
  {
    address: '0x68749665FF8D2d112Fa859AA293F07A622782F38',
    symbol: 'XAUT',
    name: 'Tether Gold',
    decimals: 6,
    balance: '0.00',
    priceUsd: 4474.17,
    change24h: 2.79,
    isNative: false,
    networkId: 'ethereum',
    chainName: 'Ethereum',
    chainBadge: 'GOLD'
  },
  {
    address: '0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984',
    symbol: 'UNI',
    name: 'Uniswap',
    decimals: 18,
    balance: '0.00',
    priceUsd: 7.82,
    change24h: 1.45,
    isNative: false,
    networkId: 'ethereum',
    chainName: 'Ethereum',
    chainBadge: 'UNI'
  },
  // BNB Smart Chain
  {
    address: '0x0000000000000000000000000000000000000000',
    symbol: 'BNB',
    name: 'BNB Chain',
    decimals: 18,
    balance: '0.00',
    priceUsd: 618.35,
    change24h: 2.15,
    isNative: true,
    networkId: 'bsc',
    chainName: 'BNB Chain',
    chainBadge: 'BSC'
  },
  {
    address: '0x55d398326f99059fF775485246999027B3197955',
    symbol: 'USDT',
    name: 'Tether USD (BEP20)',
    decimals: 18,
    balance: '0.00',
    priceUsd: 1.00,
    change24h: 0.01,
    isNative: false,
    networkId: 'bsc',
    chainName: 'BNB Chain',
    chainBadge: 'BEP20'
  },
  {
    address: '0xba2ae424d960c26247dd6c32edc70b295c744c43',
    symbol: 'DOGE',
    name: 'Dogecoin (BSC)',
    decimals: 8,
    balance: '0.00',
    priceUsd: 0.1245,
    change24h: 12.30,
    isNative: false,
    networkId: 'bsc',
    chainName: 'BNB Chain',
    chainBadge: 'BEP20'
  },
  // Base Mainnet
  {
    address: '0x0000000000000000000000000000000000000000',
    symbol: 'ETH',
    name: 'Base ETH',
    decimals: 18,
    balance: '0.00',
    priceUsd: 2684.50,
    change24h: 3.82,
    isNative: true,
    networkId: 'base-mainnet',
    chainName: 'Base',
    chainBadge: 'BASE'
  },
  {
    address: '0x8888BA5E40c54145d7A94EcfAd38eb6EB7371900',
    symbol: 'BROCK',
    name: 'BaseRocky Token',
    decimals: 18,
    balance: '0.00',
    priceUsd: 0.085,
    change24h: 18.45,
    isNative: false,
    networkId: 'base-mainnet',
    chainName: 'Base',
    chainBadge: 'BROCK'
  },
  {
    address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
    symbol: 'USDC',
    name: 'USD Coin (Base)',
    decimals: 6,
    balance: '0.00',
    priceUsd: 1.00,
    change24h: -0.01,
    isNative: false,
    networkId: 'base-mainnet',
    chainName: 'Base',
    chainBadge: 'BASE'
  },
  {
    address: '0x940181a94A35A4569E4529A3CDfB74e38FD98631',
    symbol: 'AERO',
    name: 'Aerodrome Finance',
    decimals: 18,
    balance: '0.00',
    priceUsd: 1.245,
    change24h: 6.30,
    isNative: false,
    networkId: 'base-mainnet',
    chainName: 'Base',
    chainBadge: 'BASE'
  },
  // Solana / SPL
  {
    address: '11111111111111111111111111111111',
    symbol: 'SOL',
    name: 'Solana Native',
    decimals: 9,
    balance: '0.00',
    priceUsd: 168.80,
    change24h: 4.25,
    isNative: true,
    networkId: 'solana',
    chainName: 'Solana',
    chainBadge: 'SOL'
  },
  {
    address: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
    symbol: 'USDT',
    name: 'Tether USD (Solana)',
    decimals: 6,
    balance: '0.00',
    priceUsd: 1.00,
    change24h: 0.0,
    isNative: false,
    networkId: 'solana',
    chainName: 'Solana',
    chainBadge: 'SPL'
  },
  {
    address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    symbol: 'USDC',
    name: 'USD Coin (Solana)',
    decimals: 6,
    balance: '0.00',
    priceUsd: 1.00,
    change24h: 0.0,
    isNative: false,
    networkId: 'solana',
    chainName: 'Solana',
    chainBadge: 'SPL'
  },
  {
    address: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    symbol: 'JUP',
    name: 'Jupiter',
    decimals: 6,
    balance: '0.00',
    priceUsd: 0.92,
    change24h: 5.4,
    isNative: false,
    networkId: 'solana',
    chainName: 'Solana',
    chainBadge: 'SPL'
  },
  {
    address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    symbol: 'BONK',
    name: 'Bonk',
    decimals: 5,
    balance: '0.00',
    priceUsd: 0.000028,
    change24h: 8.9,
    isNative: false,
    networkId: 'solana',
    chainName: 'Solana',
    chainBadge: 'SPL'
  },
  // TRON Mainnet (TRC-20)
  {
    address: 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb',
    symbol: 'TRX',
    name: 'TRON',
    decimals: 6,
    balance: '0.00',
    priceUsd: 0.24,
    change24h: 1.5,
    isNative: true,
    networkId: 'tron',
    chainName: 'TRON Mainnet',
    chainBadge: 'TRX'
  },
  {
    address: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
    symbol: 'USDT',
    name: 'Tether USD (TRC-20)',
    decimals: 6,
    balance: '0.00',
    priceUsd: 1.00,
    change24h: 0.0,
    isNative: false,
    networkId: 'tron',
    chainName: 'TRON Mainnet',
    chainBadge: 'TRC-20'
  },
  // Arbitrum One
  {
    address: '0x0000000000000000000000000000000000000000',
    symbol: 'ETH',
    name: 'Arbitrum ETH',
    decimals: 18,
    balance: '0.00',
    priceUsd: 2684.50,
    change24h: 3.82,
    isNative: true,
    networkId: 'arbitrum',
    chainName: 'Arbitrum One',
    chainBadge: 'ARB'
  },
  {
    address: '0x912CE59144191C1204E64559FE8253a0e49E6548',
    symbol: 'ARB',
    name: 'Arbitrum Token',
    decimals: 18,
    balance: '0.00',
    priceUsd: 0.584,
    change24h: 1.95,
    isNative: false,
    networkId: 'arbitrum',
    chainName: 'Arbitrum One',
    chainBadge: 'ARB'
  },
  {
    address: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831',
    symbol: 'USDC',
    name: 'USD Coin (Arbitrum)',
    decimals: 6,
    balance: '0.00',
    priceUsd: 1.00,
    change24h: 0.0,
    isNative: false,
    networkId: 'arbitrum',
    chainName: 'Arbitrum One',
    chainBadge: 'ARB'
  },
  // Polygon
  {
    address: '0x0000000000000000000000000000000000000000',
    symbol: 'POL',
    name: 'Polygon Ecosystem Token',
    decimals: 18,
    balance: '0.00',
    priceUsd: 0.425,
    change24h: -0.89,
    isNative: true,
    networkId: 'polygon',
    chainName: 'Polygon',
    chainBadge: 'POL'
  },
  {
    address: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359',
    symbol: 'USDC',
    name: 'USD Coin (Polygon)',
    decimals: 6,
    balance: '0.00',
    priceUsd: 1.00,
    change24h: 0.0,
    isNative: false,
    networkId: 'polygon',
    chainName: 'Polygon',
    chainBadge: 'POL'
  },
  // Optimism
  {
    address: '0x0000000000000000000000000000000000000000',
    symbol: 'ETH',
    name: 'Optimism ETH',
    decimals: 18,
    balance: '0.00',
    priceUsd: 2684.50,
    change24h: 3.82,
    isNative: true,
    networkId: 'optimism',
    chainName: 'Optimism',
    chainBadge: 'OP'
  },
  {
    address: '0x4200000000000000000000000000000000000042',
    symbol: 'OP',
    name: 'Optimism Token',
    decimals: 18,
    balance: '0.00',
    priceUsd: 1.482,
    change24h: 2.30,
    isNative: false,
    networkId: 'optimism',
    chainName: 'Optimism',
    chainBadge: 'OP'
  },
  {
    address: '0x01bFF41798a0BcF287b996046Ca68b395DbC1071',
    symbol: 'USDT',
    name: 'Tether USD (Optimism)',
    decimals: 6,
    balance: '0.00',
    priceUsd: 1.00,
    change24h: 0.0,
    isNative: false,
    networkId: 'optimism',
    chainName: 'Optimism',
    chainBadge: 'OP'
  },
  // Avalanche C-Chain
  {
    address: '0x0000000000000000000000000000000000000000',
    symbol: 'AVAX',
    name: 'Avalanche C-Chain',
    decimals: 18,
    balance: '0.00',
    priceUsd: 34.50,
    change24h: 2.8,
    isNative: true,
    networkId: 'avalanche',
    chainName: 'Avalanche',
    chainBadge: 'AVAX'
  },
  {
    address: '0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7',
    symbol: 'USDT',
    name: 'Tether USD (Avalanche)',
    decimals: 6,
    balance: '0.00',
    priceUsd: 1.00,
    change24h: 0.0,
    isNative: false,
    networkId: 'avalanche',
    chainName: 'Avalanche',
    chainBadge: 'AVAX'
  },
  {
    address: '0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E',
    symbol: 'USDC',
    name: 'USD Coin (Avalanche)',
    decimals: 6,
    balance: '0.00',
    priceUsd: 1.00,
    change24h: 0.0,
    isNative: false,
    networkId: 'avalanche',
    chainName: 'Avalanche',
    chainBadge: 'AVAX'
  },
  // Linea
  {
    address: '0x0000000000000000000000000000000000000000',
    symbol: 'ETH',
    name: 'Linea ETH',
    decimals: 18,
    balance: '0.00',
    priceUsd: 2684.50,
    change24h: 3.82,
    isNative: true,
    networkId: 'linea',
    chainName: 'Linea',
    chainBadge: 'LINEA'
  },
  {
    address: '0xA219439258ca9da29E9Cc4cE5596924745e12B93',
    symbol: 'USDT',
    name: 'Tether USD (Linea)',
    decimals: 6,
    balance: '0.00',
    priceUsd: 1.00,
    change24h: 0.0,
    isNative: false,
    networkId: 'linea',
    chainName: 'Linea',
    chainBadge: 'LINEA'
  },
  // Scroll
  {
    address: '0x0000000000000000000000000000000000000000',
    symbol: 'ETH',
    name: 'Scroll ETH',
    decimals: 18,
    balance: '0.00',
    priceUsd: 2684.50,
    change24h: 3.82,
    isNative: true,
    networkId: 'scroll',
    chainName: 'Scroll',
    chainBadge: 'SCROLL'
  },
  {
    address: '0xf55BEC9cafDbE8730f096Aa55dad6D22d44099Df',
    symbol: 'USDT',
    name: 'Tether USD (Scroll)',
    decimals: 6,
    balance: '0.00',
    priceUsd: 1.00,
    change24h: 0.0,
    isNative: false,
    networkId: 'scroll',
    chainName: 'Scroll',
    chainBadge: 'SCROLL'
  },
  // Fantom
  {
    address: '0x0000000000000000000000000000000000000000',
    symbol: 'FTM',
    name: 'Fantom Opera',
    decimals: 18,
    balance: '0.00',
    priceUsd: 0.68,
    change24h: 1.9,
    isNative: true,
    networkId: 'fantom',
    chainName: 'Fantom',
    chainBadge: 'FTM'
  },
  {
    address: '0x049d68029688eAbF473097a2fC38ef61633A3C7A',
    symbol: 'USDT',
    name: 'Tether USD (Fantom)',
    decimals: 6,
    balance: '0.00',
    priceUsd: 1.00,
    change24h: 0.0,
    isNative: false,
    networkId: 'fantom',
    chainName: 'Fantom',
    chainBadge: 'FTM'
  },
  // Morph L2
  {
    address: '0x0000000000000000000000000000000000000000',
    symbol: 'ETH',
    name: 'Morph ETH',
    decimals: 18,
    balance: '0.00',
    priceUsd: 2684.50,
    change24h: 3.82,
    isNative: true,
    networkId: 'morph',
    chainName: 'Morph',
    chainBadge: 'MORPH'
  },
  {
    address: '0xc7D67A9cBB121b3b0b9c053DD9f469523243379A',
    symbol: 'USDT',
    name: 'Tether USD (Morph)',
    decimals: 6,
    balance: '0.00',
    priceUsd: 1.00,
    change24h: 0.0,
    isNative: false,
    networkId: 'morph',
    chainName: 'Morph',
    chainBadge: 'MORPH'
  },
  // Robinhood Chain
  {
    address: '0x0000000000000000000000000000000000000000',
    symbol: 'ETH',
    name: 'Robinhood Ether',
    decimals: 18,
    balance: '0.00',
    priceUsd: 2684.50,
    change24h: 3.82,
    isNative: true,
    networkId: 'robinhood-chain',
    chainName: 'Robinhood Chain',
    chainBadge: 'RH'
  },
  {
    address: '0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168',
    symbol: 'USDG',
    name: 'Global Dollar (Robinhood)',
    decimals: 6,
    balance: '0.00',
    priceUsd: 1.00,
    change24h: 0.0,
    isNative: false,
    networkId: 'robinhood-chain',
    chainName: 'Robinhood Chain',
    chainBadge: 'RH'
  },
  {
    address: '0xDc45b71d7203c2e8baafC43A19BcA0Eb993bB54E',
    symbol: 'DARK',
    name: 'Darkwoods (Robinhood)',
    decimals: 18,
    balance: '0.00',
    priceUsd: 0.00004462,
    change24h: 34.2,
    isNative: false,
    networkId: 'robinhood-chain',
    chainName: 'Robinhood Chain',
    chainBadge: 'RH'
  },
  {
    address: '0x2932B2f5761cadCa5cB3e09D940092cA723D9EE2',
    symbol: 'HOOD',
    name: 'Hoodfellas (Robinhood)',
    decimals: 18,
    balance: '0.00',
    priceUsd: 0.00482,
    change24h: 24.5,
    isNative: false,
    networkId: 'robinhood-chain',
    chainName: 'Robinhood Chain',
    chainBadge: 'RH'
  },
  {
    address: '0x008Df4b3E857D06c4603Aeb11F267ccD32ce2005',
    symbol: 'ROBINHOOD',
    name: 'Robinhood (Robinhood Chain)',
    decimals: 18,
    balance: '0.00',
    priceUsd: 0.001603,
    change24h: 18.7,
    isNative: false,
    networkId: 'robinhood-chain',
    chainName: 'Robinhood Chain',
    chainBadge: 'RH'
  }
];

export const TokenSelectModal: React.FC<TokenSelectModalProps> = ({
  title,
  selectedTokenSymbol,
  onSelectToken,
  onClose,
  filterByNetwork = false
}) => {
  const { tokens: userTokens, activeNetworkId, livePrices, formatCurrency, addCustomToken, t, settings } = useWallet();
  const isId = settings?.language === 'id';
  const modalTitle = title || (isId ? 'Pilih Token' : 'Select Token');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNetworkFilter, setSelectedNetworkFilter] = useState<string>('all');
  const [detectedTokens, setDetectedTokens] = useState<DetectedTokenResult[]>([]);
  const [isDetecting, setIsDetecting] = useState<boolean>(false);

  const allNetworksMap = useMemo(() => getAllNetworks(), []);

  // Network tabs (all built-in + custom chains)
  const networkFilters = useMemo(() => {
    const base = [
      { id: 'all', label: isId ? 'Semua Jaringan' : 'All Chains' },
      { id: 'base-mainnet', label: 'Base' },
      { id: 'ethereum', label: 'Ethereum' },
      { id: 'bsc', label: 'BNB Chain' },
      { id: 'solana', label: 'Solana' },
      { id: 'tron', label: 'TRON' },
      { id: 'arbitrum', label: 'Arbitrum' },
      { id: 'polygon', label: 'Polygon' },
      { id: 'optimism', label: 'Optimism' },
      { id: 'avalanche', label: 'Avalanche' },
      { id: 'robinhood-chain', label: 'Robinhood' },
      { id: 'linea', label: 'Linea' },
      { id: 'scroll', label: 'Scroll' },
      { id: 'fantom', label: 'Fantom' },
      { id: 'morph', label: 'Morph' },
      { id: 'base-sepolia', label: 'Base Sepolia' }
    ];
    const seen = new Set(base.map(b => b.id));
    (Object.values(allNetworksMap) as Array<{ id?: string; shortName?: string; name?: string }>).forEach(net => {
      if (net?.id && !seen.has(net.id)) {
        seen.add(net.id);
        base.push({ id: net.id, label: net.shortName || net.name || net.id });
      }
    });
    return base;
  }, [isId, allNetworksMap]);

  // Smart auto-detection query debouncer
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setDetectedTokens([]);
      setIsDetecting(false);
      return;
    }

    let active = true;
    setIsDetecting(true);
    const timer = setTimeout(async () => {
      try {
        const found = await detectTokenSmart(q, selectedNetworkFilter !== 'all' ? selectedNetworkFilter : undefined);
        if (active) {
          setDetectedTokens(found);
          setIsDetecting(false);
        }
      } catch {
        if (active) setIsDetecting(false);
      }
    }, 380);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchQuery, selectedNetworkFilter]);

  // Map user wallet tokens with live prices
  const enrichedUserTokens = useMemo(() => {
    return userTokens.map(tok => {
      const liveP = tok.isCustom && (tok.priceUsd || 0) > 0 ? undefined : livePrices[tok.symbol];
      const normNet = normalizeNetworkId(tok.networkId || activeNetworkId || 'base-mainnet');
      return {
        ...tok,
        networkId: normNet,
        priceUsd: liveP ? liveP.priceUsd : tok.priceUsd,
        change24h: liveP ? liveP.change24h : tok.change24h,
        chainName: allNetworksMap[normNet]?.name || SUPPORTED_NETWORKS[normNet]?.name || 'Ethereum',
        chainBadge: allNetworksMap[normNet]?.shortName || tok.symbol
      };
    });
  }, [userTokens, livePrices, allNetworksMap, activeNetworkId]);

  // Combine user tokens + global supported tokens (avoid exact duplicate symbol on same network)
  const combinedTokensList = useMemo(() => {
    const list = [...enrichedUserTokens];
    const userKeys = new Set(enrichedUserTokens.map(u => `${(u.symbol || '').toUpperCase()}_${normalizeNetworkId(u.networkId)}`));

    ALL_SUPPORTED_MULTI_TOKENS.forEach(globalTok => {
      const gNet = normalizeNetworkId(globalTok.networkId);
      const key = `${(globalTok.symbol || '').toUpperCase()}_${gNet}`;
      if (!userKeys.has(key)) {
        const liveP = livePrices[globalTok.symbol];
        list.push({
          ...globalTok,
          networkId: gNet,
          priceUsd: liveP ? liveP.priceUsd : globalTok.priceUsd,
          change24h: liveP ? liveP.change24h : globalTok.change24h
        });
      }
    });

    return list;
  }, [enrichedUserTokens, livePrices]);

  // Filtering
  const filteredTokens = useMemo(() => {
    const q = (searchQuery || '').toLowerCase();
    return combinedTokensList.filter(t => {
      const matchSearch =
        (t.symbol || '').toLowerCase().includes(q) ||
        (t.name || '').toLowerCase().includes(q) ||
        (t.address || '').toLowerCase().includes(q);

      const matchNet =
        selectedNetworkFilter === 'all' || normalizeNetworkId(t.networkId) === normalizeNetworkId(selectedNetworkFilter);

      return matchSearch && matchNet;
    });
  }, [combinedTokensList, searchQuery, selectedNetworkFilter]);

  const handlePick = (tok: Token, netId?: NetworkId) => {
    NativeBridge.hapticFeedback('light');
    onSelectToken(tok, netId || tok.networkId);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end justify-center select-none animate-fade-in">
      <div className="w-full max-w-xl bg-[#161c24] border-t border-[#212835] rounded-t-[32px] p-5 pb-8 space-y-4 shadow-2xl animate-slide-up max-h-[88vh] flex flex-col">
        {/* Top Handle Bar */}
        <div className="w-12 h-1 bg-slate-600 rounded-full mx-auto shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between pt-1 shrink-0">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-white tracking-tight">{modalTitle}</h2>
          </div>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-[#1c2430] hover:bg-[#252e3e] text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Bar */}
        <div className="relative shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder={isId ? 'Cari nama token, simbol atau kontrak' : 'Search by token name, symbol or contract'}
            className="w-full bg-[#1c2430] border border-[#2b3749] rounded-2xl py-3 pl-10 pr-4 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff] transition-all"
            autoFocus
          />
        </div>

        {/* Network Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 shrink-0">
          {networkFilters.map(filter => (
            <button
              key={filter.id}
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setSelectedNetworkFilter(filter.id);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                selectedNetworkFilter === filter.id
                  ? 'bg-[#00f0ff] text-black font-bold shadow-md shadow-[#00f0ff]/20'
                  : 'bg-[#1c2430] text-slate-400 hover:text-slate-200 border border-[#2b3749]'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {/* Token List */}
        <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 divide-y divide-[#212835]/50">
          {/* Smart Auto-Detected On-Chain Tokens Section */}
          {isDetecting && (
            <div className="py-2.5 px-3 rounded-2xl bg-[#131b26] border border-[#00f0ff]/30 flex items-center gap-2 text-xs text-[#00f0ff] font-mono animate-pulse">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{isId ? 'Memindai on-chain di seluruh jaringan (Robinhood, Solana, Base, BSC, ETH)...' : 'Scanning on-chain across all networks (Robinhood, Solana, Base, BSC, ETH)...'}</span>
            </div>
          )}

          {detectedTokens.length > 0 && (
            <div className="p-2.5 rounded-2xl bg-[#0f1722] border border-cyan-500/40 space-y-2 mb-2">
              <div className="flex items-center justify-between text-[11px] font-bold text-cyan-400">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{isId ? 'Hasil Deteksi Cerdas Blockchain (Auto-Detect)' : 'Smart On-Chain Auto-Detected Results'}</span>
                </span>
                <span className="text-[10px] text-neutral-400 font-mono">{detectedTokens.length} ditemukan</span>
              </div>

              <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar">
                {detectedTokens.map((dt, idx) => (
                  <div
                    key={`detected_${dt.address}_${dt.networkId}_${idx}`}
                    className="p-2 rounded-xl bg-[#141d2b] border border-neutral-800 flex items-center justify-between hover:border-cyan-500/50 transition-all"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <SmartTokenLogo
                        symbol={dt.symbol}
                        name={dt.name}
                        address={dt.address}
                        networkId={dt.networkId}
                        logoUrl={dt.logoUrl}
                        size="sm"
                        showNetworkBadge={true}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-white truncate">${dt.symbol}</span>
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                            {dt.networkName}
                          </span>
                          {dt.liquidityUsd > 0 && (
                            <span className="text-[9px] text-emerald-400 font-mono">
                              Liq: ${Math.round(dt.liquidityUsd).toLocaleString()}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-neutral-400 truncate max-w-xs">
                          {dt.name} • {dt.address.slice(0, 6)}...{dt.address.slice(-4)}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={async () => {
                        NativeBridge.hapticFeedback('medium');
                        const added = await addCustomToken(
                          dt.address,
                          dt.symbol,
                          dt.decimals,
                          dt.name,
                          dt.networkId,
                          dt.logoUrl
                        );
                        handlePick({
                          ...added,
                          priceUsd: dt.priceUsd > 0 ? dt.priceUsd : added.priceUsd,
                          change24h: dt.change24h,
                          isCustom: true
                        }, dt.networkId);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-black font-black text-xs flex items-center gap-1 shadow-md shadow-cyan-500/20 active:scale-95 transition-all shrink-0 ml-2"
                    >
                      <Plus className="w-3 h-3 stroke-[3]" />
                      <span>{isId ? 'Impor & Pilih' : 'Import & Trade'}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {filteredTokens.length === 0 ? (
            <div className="py-12 text-center text-slate-500 text-xs">
              {isId ? `Tidak ada token yang cocok untuk "${searchQuery}"` : `No matching tokens found for "${searchQuery}"`}
            </div>
          ) : (
            filteredTokens.map((tok, idx) => {
              const isSelected = selectedTokenSymbol?.toUpperCase() === tok.symbol?.toUpperCase();
              const balNum = parseFloat(tok.balance || '0');
              const liveP = (tok.isCustom && (tok.priceUsd || 0) > 0)
                ? { priceUsd: tok.priceUsd, change24h: tok.change24h || 0.0 }
                : (livePrices[tok.symbol] || { priceUsd: tok.priceUsd || 1.0, change24h: tok.change24h || 0.0 });
              const isPos = liveP.change24h >= 0;
              const valUsd = balNum * liveP.priceUsd;

              return (
                <div
                  key={`${tok.symbol}_${tok.networkId}_${idx}`}
                  onClick={() => handlePick(tok, tok.networkId)}
                  className={`pt-2.5 pb-2 px-2 flex items-center justify-between cursor-pointer rounded-2xl transition-all group ${
                    isSelected ? 'bg-[#1c2430] border border-[#00f0ff]/30' : 'hover:bg-[#1c2430]/60'
                  }`}
                >
                  {/* Left: Icon & Token Name */}
                  <div className="flex items-center gap-3">
                    <SmartTokenLogo
                      symbol={tok.symbol}
                      name={tok.name}
                      address={tok.address}
                      networkId={tok.networkId}
                      logoUrl={tok.logoUrl}
                      size="md"
                      showNetworkBadge={true}
                    />

                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-extrabold text-white group-hover:text-[#00f0ff] transition-colors">
                          {tok.symbol}
                        </span>
                        <AssetVerifiedBadge badge={getAssetVerificationBadgeBySymbol(tok.symbol)} size="xs" />
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#212835] text-slate-400 font-mono">
                          {tok.chainName || allNetworksMap[tok.networkId]?.name || SUPPORTED_NETWORKS[tok.networkId]?.name || 'Mainnet'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 font-medium truncate max-w-[150px]">
                        {tok.name}
                      </div>
                    </div>
                  </div>

                  {/* Right: Live Price & User Balance */}
                  <div className="text-right flex items-center gap-3">
                    <div>
                      <div className="text-sm font-bold text-white font-mono">
                        {balNum > 0 ? tok.balance : formatCurrency(liveP.priceUsd)}
                      </div>
                      <div className="text-xs font-mono text-slate-400">
                        {balNum > 0 ? (
                          `≈ ${formatCurrency(valUsd)}`
                        ) : (
                          <span className={isPos ? 'text-[#00d182]' : 'text-[#ff3b69]'}>
                            {isPos ? '+' : ''}{liveP.change24h}%
                          </span>
                        )}
                      </div>
                    </div>

                    {isSelected && (
                      <div className="w-5 h-5 rounded-full bg-[#00f0ff] text-black flex items-center justify-center">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
