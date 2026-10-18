import React from 'react';
import { FomoLiveChartModal, FomoTokenTarget } from './FomoLiveChartModal';
import { DexListedMemecoin } from '../services/smartDexListingService';

interface SmartMemecoinTradeModalProps {
  isOpen: boolean;
  token: DexListedMemecoin | null;
  initialTab?: 'chart' | 'buy' | 'sell';
  onClose: () => void;
  onOpenFutures?: (pairSymbol?: string) => void;
  onOpenTradingBot?: (tab?: 'memecoin' | 'chart_bot') => void;
}

export const SmartMemecoinTradeModal: React.FC<SmartMemecoinTradeModalProps> = ({
  isOpen,
  token,
  onClose,
  onOpenTradingBot
}) => {
  if (!isOpen || !token) return null;

  const fomoTarget: FomoTokenTarget = {
    id: token.id || `${token.networkId}_${token.symbol}`,
    symbol: token.symbol,
    name: token.name,
    contractAddress: token.contractAddress,
    networkId: token.networkId as any,
    priceUsd: token.priceUsd,
    change24h: token.change24h,
    marketCapUsd: token.marketCapUsd,
    liquidityUsd: token.liquidityUsd,
    volume24hUsd: token.volume24hUsd,
    logoUrl: token.logoUrl
  };

  return (
    <FomoLiveChartModal
      isOpen={isOpen}
      onClose={onClose}
      token={fomoTarget}
      onBotCreated={() => onOpenTradingBot?.('memecoin')}
    />
  );
};
