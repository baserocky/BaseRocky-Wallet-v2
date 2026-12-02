import React, { useEffect, useRef, useState } from 'react';

export type PriceFlashDirection = 'up' | 'down' | null;

export function usePriceFlash(
  price: number | undefined | null,
  resetKey?: string | number
): { flashDir: PriceFlashDirection; flashParity: 0 | 1 } {
  const prevPriceRef = useRef<number | null>(
    typeof price === 'number' && Number.isFinite(price) && price > 0 ? price : null
  );
  const prevResetKeyRef = useRef<string | number | undefined>(resetKey);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [flashState, setFlashState] = useState<{ dir: PriceFlashDirection; parity: 0 | 1 }>({
    dir: null,
    parity: 0
  });

  useEffect(() => {
    if (prevResetKeyRef.current !== resetKey) {
      prevResetKeyRef.current = resetKey;
      prevPriceRef.current =
        typeof price === 'number' && Number.isFinite(price) && price > 0 ? price : null;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setFlashState(prev => (prev.dir === null ? prev : { ...prev, dir: null }));
      return;
    }

    if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
      return;
    }

    const prevPrice = prevPriceRef.current;
    if (prevPrice === null || prevPrice <= 0) {
      prevPriceRef.current = price;
      return;
    }

    const relDiff = Math.abs(price - prevPrice) / Math.max(Math.abs(prevPrice), 1e-12);
    if (relDiff > 1e-9) {
      const nextDir: 'up' | 'down' = price > prevPrice ? 'up' : 'down';
      prevPriceRef.current = price;

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      setFlashState(prev => ({
        dir: nextDir,
        parity: prev.parity === 0 ? 1 : 0
      }));
      timerRef.current = setTimeout(() => {
        setFlashState(prev => ({ ...prev, dir: null }));
        timerRef.current = null;
      }, 850);
    }
  }, [price, resetKey]);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  return { flashDir: flashState.dir, flashParity: flashState.parity };
}

interface LivePriceFlashProps {
  price: number | undefined | null;
  resetKey?: string | number;
  className?: string;
  children: React.ReactNode;
}

export const LivePriceFlash: React.FC<LivePriceFlashProps> = ({
  price,
  resetKey,
  className = '',
  children
}) => {
  const { flashDir, flashParity } = usePriceFlash(price, resetKey);

  const flashClass =
    flashDir === 'up'
      ? flashParity === 0
        ? 'animate-price-flash-up-a'
        : 'animate-price-flash-up-b'
      : flashDir === 'down'
        ? flashParity === 0
          ? 'animate-price-flash-down-a'
          : 'animate-price-flash-down-b'
        : '';

  return <span className={`inline-block rounded-[4px] ${flashClass} ${className}`}>{children}</span>;
};
