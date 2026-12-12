import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { useAppLanguage } from '../hooks/useAppLanguage';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { isId } = useAppLanguage();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-[70] flex items-center gap-2 rounded-xl bg-amber-500/95 px-3.5 py-2 text-xs font-bold text-black shadow-xl border border-amber-300/60 backdrop-blur-md">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {isId
          ? 'Mode Offline — Menampilkan data cache tersimpan'
          : 'Offline Mode — Showing cached data'}
      </span>
    </div>
  );
};
