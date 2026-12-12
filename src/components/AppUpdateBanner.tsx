import React, { useEffect, useState } from 'react';
import { appUpdateService, UpdateInfo } from '../services/appUpdateService';
import { NativeBridge } from '../services/nativeBridge';
import { Sparkles, RefreshCw, X } from 'lucide-react';
import { useAppLanguage } from '../hooks/useAppLanguage';

export const AppUpdateBanner: React.FC = () => {
  const { isId } = useAppLanguage();
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo>(appUpdateService.getStatus());
  const [dismissed, setDismissed] = useState<boolean>(false);
  const [isUpdating, setIsUpdating] = useState<boolean>(false);

  useEffect(() => {
    const unsubscribe = appUpdateService.subscribe(info => {
      setUpdateInfo(info);
      if (info.hasUpdate) {
        setDismissed(false);
      }
    });

    return () => unsubscribe();
  }, []);

  if (!updateInfo.hasUpdate || dismissed) {
    return null;
  }

  const handleApplyUpdate = async () => {
    NativeBridge.hapticFeedback('success');
    setIsUpdating(true);
    await appUpdateService.applyUpdate();
  };

  return (
    <div className="fixed top-3 left-3 right-3 z-50 max-w-md mx-auto animate-bounce-in">
      <div className="bg-gradient-to-r from-[#0052ff] via-[#00c6ff] to-[#00f0ff] p-[1px] rounded-2xl shadow-2xl shadow-cyan-500/20">
        <div className="bg-[#0e131b]/95 backdrop-blur-md px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-2.5 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#00f0ff]/20 text-[#00f0ff] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 animate-pulse" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white flex items-center gap-1.5 truncate">
                <span>{isId ? 'Pembaruan Siap Dipasang' : 'Update Ready to Install'}</span>
                <span className="text-[9px] bg-[#00f0ff]/20 text-[#00f0ff] px-1.5 py-0.5 rounded font-mono font-bold">
                  {isId ? 'BARU' : 'NEW'}
                </span>
              </div>
              <p className="text-[10px] text-slate-300 truncate">
                {isId ? 'Fitur terbaru telah tersedia dari server.' : 'Latest features and improvements are ready.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleApplyUpdate}
              disabled={isUpdating}
              className="px-3 py-1.5 bg-[#00f0ff] hover:bg-[#00d0e6] text-black font-extrabold text-xs rounded-xl shadow-md transition-all active:scale-95 flex items-center gap-1"
            >
              <RefreshCw className={`w-3 h-3 ${isUpdating ? 'animate-spin' : ''}`} />
              <span>{isUpdating ? (isId ? 'Memuat...' : 'Loading...') : (isId ? 'Perbarui' : 'Update')}</span>
            </button>
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setDismissed(true);
              }}
              className="p-1 text-slate-400 hover:text-white rounded-lg transition-colors"
              title={isId ? 'Tutup' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
