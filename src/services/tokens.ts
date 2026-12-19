import { ethers } from 'ethers';
import { Token, NetworkId } from '../types';
import { executeWithRpcFallback } from './networks';

export const DEFAULT_TOKENS: Record<string, Token[]> = {
  'base-mainnet': [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'ETH',
      name: 'Ethereum',
      decimals: 18,
      balance: '0.00',
      priceUsd: 2650.00,
      change24h: 3.25,
      isNative: true,
      networkId: 'base-mainnet'
    },
    {
      address: '0x8888BA5E40c54145d7A94EcfAd38eb6EB7371900',
      symbol: 'BROCK',
      name: 'BaseRocky Token',
      decimals: 18,
      balance: '0.00',
      priceUsd: 0.00045,
      change24h: 12.8,
      networkId: 'base-mainnet'
    },
    {
      address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
      symbol: 'USDC',
      name: 'USD Coin',
      decimals: 6,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.01,
      networkId: 'base-mainnet'
    },
    {
      address: '0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.0,
      networkId: 'base-mainnet'
    },
    {
      address: '0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb',
      symbol: 'DAI',
      name: 'Dai Stablecoin',
      decimals: 18,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.0,
      networkId: 'base-mainnet'
    }
  ],
  'ethereum': [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'ETH',
      name: 'Ethereum',
      decimals: 18,
      balance: '0.00',
      priceUsd: 2650.00,
      change24h: 3.25,
      isNative: true,
      networkId: 'ethereum'
    },
    {
      address: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.02,
      networkId: 'ethereum'
    },
    {
      address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
      symbol: 'USDC',
      name: 'USD Coin',
      decimals: 6,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.01,
      networkId: 'ethereum'
    },
    {
      address: '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599',
      symbol: 'WBTC',
      name: 'Wrapped Bitcoin',
      decimals: 8,
      balance: '0.00',
      priceUsd: 81014.00,
      change24h: 4.2,
      networkId: 'ethereum'
    }
  ],
  'bsc': [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'BNB',
      name: 'BNB',
      decimals: 18,
      balance: '0.00',
      priceUsd: 740.20,
      change24h: 2.1,
      isNative: true,
      networkId: 'bsc'
    },
    {
      address: '0x55d398326f99059fF775485246999027B3197955',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 18,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.0,
      networkId: 'bsc'
    },
    {
      address: '0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82',
      symbol: 'CAKE',
      name: 'PancakeSwap',
      decimals: 18,
      balance: '0.00',
      priceUsd: 2.45,
      change24h: 4.8,
      networkId: 'bsc'
    }
  ],
  'arbitrum': [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'ETH',
      name: 'Ethereum',
      decimals: 18,
      balance: '0.00',
      priceUsd: 2650.00,
      change24h: 3.25,
      isNative: true,
      networkId: 'arbitrum'
    },
    {
      address: '0x912CE59144191C1204E64559FE8253a0e49E6548',
      symbol: 'ARB',
      name: 'Arbitrum',
      decimals: 18,
      balance: '0.00',
      priceUsd: 0.78,
      change24h: 6.1,
      networkId: 'arbitrum'
    },
    {
      address: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.0,
      networkId: 'arbitrum'
    }
  ],
  'polygon': [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'POL',
      name: 'Polygon Ecosystem Token',
      decimals: 18,
      balance: '0.00',
      priceUsd: 0.42,
      change24h: 1.8,
      isNative: true,
      networkId: 'polygon'
    },
    {
      address: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.0,
      networkId: 'polygon'
    }
  ],
  'optimism': [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'ETH',
      name: 'Ethereum',
      decimals: 18,
      balance: '0.00',
      priceUsd: 2650.00,
      change24h: 3.25,
      isNative: true,
      networkId: 'optimism'
    },
    {
      address: '0x01bFF41798a0BcF287b996046Ca68b395DbC1071',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.0,
      networkId: 'optimism'
    },
    {
      address: '0x4200000000000000000000000000000000000042',
      symbol: 'OP',
      name: 'Optimism',
      decimals: 18,
      balance: '0.00',
      priceUsd: 1.85,
      change24h: 5.4,
      networkId: 'optimism'
    }
  ],
  'solana': [
    {
      address: '11111111111111111111111111111111',
      symbol: 'SOL',
      name: 'Solana',
      decimals: 9,
      balance: '0.00',
      priceUsd: 182.50,
      change24h: 4.8,
      isNative: true,
      networkId: 'solana'
    },
    {
      address: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.0,
      networkId: 'solana'
    },
    {
      address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      symbol: 'USDC',
      name: 'USD Coin',
      decimals: 6,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.0,
      networkId: 'solana'
    },
    {
      address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
      symbol: 'BONK',
      name: 'Bonk',
      decimals: 5,
      balance: '0.00',
      priceUsd: 0.000028,
      change24h: 8.9,
      networkId: 'solana'
    }
  ],
  'avalanche': [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'AVAX',
      name: 'Avalanche',
      decimals: 18,
      balance: '0.00',
      priceUsd: 29.50,
      change24h: 3.1,
      isNative: true,
      networkId: 'avalanche'
    },
    {
      address: '0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.0,
      networkId: 'avalanche'
    }
  ],
  'linea': [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'ETH',
      name: 'Ethereum',
      decimals: 18,
      balance: '0.00',
      priceUsd: 2650.00,
      change24h: 3.25,
      isNative: true,
      networkId: 'linea'
    },
    {
      address: '0xA219439258ca9da29E9Cc4cE5596924745e12B93',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.0,
      networkId: 'linea'
    }
  ],
  'scroll': [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'ETH',
      name: 'Ethereum',
      decimals: 18,
      balance: '0.00',
      priceUsd: 2650.00,
      change24h: 3.25,
      isNative: true,
      networkId: 'scroll'
    },
    {
      address: '0xf55BEC9cafDbE8730f096Aa55dad6D22d44099Df',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.0,
      networkId: 'scroll'
    }
  ],
  'fantom': [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'FTM',
      name: 'Fantom Opera',
      decimals: 18,
      balance: '0.00',
      priceUsd: 0.68,
      change24h: 1.9,
      isNative: true,
      networkId: 'fantom'
    },
    {
      address: '0x049d68029688eAbF473097a2fC38ef61633A3C7A',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.0,
      networkId: 'fantom'
    }
  ],
  'base-sepolia': [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'ETH',
      name: 'Sepolia Ether',
      decimals: 18,
      balance: '0.00',
      priceUsd: 0.00,
      change24h: 0.0,
      isNative: true,
      networkId: 'base-sepolia'
    },
    {
      address: '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
      symbol: 'USDC',
      name: 'USD Coin',
      decimals: 6,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.0,
      networkId: 'base-sepolia'
    }
  ],
  'robinhood-chain': [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'ETH',
      name: 'Ethereum',
      decimals: 18,
      balance: '0.00',
      priceUsd: 2650.00,
      change24h: 3.25,
      isNative: true,
      networkId: 'robinhood-chain'
    },
    {
      address: '0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168',
      symbol: 'USDG',
      name: 'Global Dollar',
      decimals: 6,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.0,
      networkId: 'robinhood-chain'
    }
  ],
  'morph': [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'ETH',
      name: 'Ethereum',
      decimals: 18,
      balance: '0.00',
      priceUsd: 2650.00,
      change24h: 3.25,
      isNative: true,
      networkId: 'morph'
    },
    {
      address: '0xc7D67A9cBB121b3b0b9c053DD9f469523243379A',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.0,
      networkId: 'morph'
    }
  ],
  'tron': [
    {
      address: 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb',
      symbol: 'TRX',
      name: 'TRON',
      decimals: 6,
      balance: '0.00',
      priceUsd: 0.24,
      change24h: 1.5,
      isNative: true,
      networkId: 'tron'
    },
    {
      address: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
      symbol: 'USDT',
      name: 'Tether USD (TRC-20)',
      decimals: 6,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.0,
      networkId: 'tron'
    },
    {
      address: 'TEkxiTehnzSmSe2XqrBj4w32RUN966rdz8',
      symbol: 'USDC',
      name: 'USD Coin (TRC-20)',
      decimals: 6,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.0,
      networkId: 'tron'
    }
  ]
};

export function getDefaultTokensForNetwork(networkId: NetworkId): Token[] {
  if (DEFAULT_TOKENS[networkId]) {
    return DEFAULT_TOKENS[networkId];
  }
  return [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'ETH',
      name: 'Native Coin',
      decimals: 18,
      balance: '0.00',
      priceUsd: 2650.00,
      change24h: 0.0,
      isNative: true,
      networkId
    },
    {
      address: '0x01bFF41798a0BcF287b996046Ca68b395DbC1071',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
      balance: '0.00',
      priceUsd: 1.00,
      change24h: 0.0,
      networkId
    }
  ];
}

export async function fetchTokenMetadata(
  tokenAddress: string,
  networkId: NetworkId = 'base-mainnet'
): Promise<{ name: string; symbol: string; decimals: number; totalSupply?: string; priceUsd?: number } | null> {
  const trimmed = tokenAddress.trim();
  if (!trimmed || !ethers.isAddress(trimmed)) return null;

  try {
    return await executeWithRpcFallback(networkId, async (provider) => {
      const abi = [
        'function name() external view returns (string)',
        'function symbol() external view returns (string)',
        'function decimals() external view returns (uint8)',
        'function totalSupply() external view returns (uint256)'
      ];

      const contract = new ethers.Contract(trimmed, abi, provider);
      const [name, symbol, decimals, totalSupply] = await Promise.all([
        contract.name().catch(() => 'Custom Token'),
        contract.symbol().catch(() => 'TOKEN'),
        contract.decimals().catch(() => 18),
        contract.totalSupply().then((ts: bigint) => ethers.formatUnits(ts, 18)).catch(() => '1000000000')
      ]);

      return {
        name,
        symbol,
        decimals: Number(decimals) || 18,
        totalSupply,
        priceUsd: 0.0001
      };
    });
  } catch {
    return {
      name: 'Custom Token',
      symbol: 'TOKEN',
      decimals: 18,
      totalSupply: '1000000',
      priceUsd: 0.0001
    };
  }
}

export async function fetchNativeBalance(
  address: string,
  networkId: NetworkId = 'base-mainnet'
): Promise<string> {
  const trimmed = (address || '').trim();
  if (!trimmed) return '0.00';

  if (networkId === 'solana') {
    try {
      const { fetchSolanaNativeBalance } = await import('./solana');
      const solBal = await fetchSolanaNativeBalance(trimmed);
      return typeof solBal === 'number' ? String(solBal) : (solBal || '0.00');
    } catch {
      return '0.00';
    }
  }

  if (!ethers.isAddress(trimmed)) return '0.00';

  try {
    return await executeWithRpcFallback(networkId, async (provider) => {
      const balanceWei = await provider.getBalance(trimmed);
      const formatted = ethers.formatEther(balanceWei);
      const num = parseFloat(formatted);
      return isNaN(num) ? '0.00' : num.toFixed(6).replace(/\.?0+$/, '') || '0.00';
    });
  } catch {
    return '0.00';
  }
}

export async function fetchTokenBalance(
  tokenAddress: string,
  walletAddress: string,
  networkId: NetworkId = 'base-mainnet'
): Promise<{ balance: string; decimals: number; symbol?: string } | null> {
  const tokenTrimmed = (tokenAddress || '').trim();
  const walletTrimmed = (walletAddress || '').trim();
  if (!tokenTrimmed || !walletTrimmed) return null;

  if (networkId === 'solana') {
    try {
      const { fetchSolanaSplTokenBalance } = await import('./solana');
      const solTokenBal = await fetchSolanaSplTokenBalance(tokenTrimmed, walletTrimmed);
      if (solTokenBal) {
        return {
          balance: solTokenBal.balance,
          decimals: solTokenBal.decimals || 9
        };
      }
    } catch {
      return null;
    }
  }

  if (!ethers.isAddress(tokenTrimmed) || !ethers.isAddress(walletTrimmed)) {
    return null;
  }

  try {
    return await executeWithRpcFallback(networkId, async (provider) => {
      const abi = [
        'function balanceOf(address owner) external view returns (uint256)',
        'function decimals() external view returns (uint8)',
        'function symbol() external view returns (string)'
      ];
      const contract = new ethers.Contract(tokenTrimmed, abi, provider);
      const [rawBal, decimals, symbol] = await Promise.all([
        contract.balanceOf(walletTrimmed).catch(() => BigInt(0)),
        contract.decimals().catch(() => 18),
        contract.symbol().catch(() => 'TOKEN')
      ]);

      const formatted = ethers.formatUnits(rawBal, decimals);
      return {
        balance: formatted,
        decimals: Number(decimals) || 18,
        symbol
      };
    });
  } catch {
    return {
      balance: '0.00',
      decimals: 18
    };
  }
}

