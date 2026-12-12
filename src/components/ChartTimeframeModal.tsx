import React, { useState } from 'react';
import { X, Edit3, Check, Sparkles } from 'lucide-react';
import {
  ChartTimeframe,
  ALL_CHART_TIMEFRAMES,
  DEFAULT_CUSTOM_TIMEFRAMES,
  TimeframeConfig
} from '../services/chartData';
import { NativeBridge } from '../services/nativeBridge';
import { useAppLanguage } from '../hooks/useAppLanguage';

interface ChartTimeframeModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeTimeframe: ChartTimeframe | string;
  onSelectTimeframe: (tf: ChartTimeframe) => void;
  customTimeframes?: ChartTimeframe[];
  onUpdateCustomTimeframes?: (tfs: ChartTimeframe[]) => void;
}

export const ChartTimeframeModal: React.FC<ChartTimeframeModalProps> = ({
  isOpen,
  onClose,
  activeTimeframe,
  onSelectTimeframe,
  customTimeframes = DEFAULT_CUSTOM_TIMEFRAMES,
  onUpdateCustomTimeframes
}) => {
  const { isId } = useAppLanguage();
  const [isEditingCustom, setIsEditingCustom] = useState<boolean>(false);
  const [selectedCustomKeys, setSelectedCustomKeys] = useState<ChartTimeframe[]>(() => {
    try {
      const saved = localStorage.getItem('baserocky_custom_chart_timeframes_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return customTimeframes;
  });

  if (!isOpen) return null;

  const normalizeKey = (key: string): string => {
    const k = key.trim();
    if (k === '1d' || k === '1s') return '1s';
    if (k === '5d' || k === '5s') return '5s';
    if (k === '15d' || k === '15s') return '15s';
    if (k === '1j' || k === '1h' || k === '1H') return '1H';
    if (k === '2j' || k === '2h' || k === '2H') return '2H';
    if (k === '4j' || k === '4h' || k === '4H') return '4H';
    if (k === '6j' || k === '6h' || k === '6H') return '6H';
    if (k === '8j' || k === '8h' || k === '8H') return '8H';
    if (k === '12j' || k === '12h' || k === '12H') return '12H';
    if (k === '1H' || k === '1D' || k === '1d') return '1D';
    if (k === '3H' || k === '3D' || k === '3d') return '3D';
    if (k === '1M' || k === '1W' || k === '1w') return '1W';
    return k;
  };

  const isActive = (tfConfig: TimeframeConfig): boolean => {
    const activeNorm = normalizeKey(String(activeTimeframe));
    const configNorm = normalizeKey(String(tfConfig.key));
    const labelNorm = normalizeKey(String(tfConfig.labelId));
    return activeNorm === configNorm || activeNorm === labelNorm || activeTimeframe === tfConfig.key || activeTimeframe === tfConfig.labelId;
  };

  const handleSelect = (tf: ChartTimeframe) => {
    NativeBridge.hapticFeedback('medium');
    onSelectTimeframe(tf);
    onClose();
  };

  const handleToggleCustomPin = (tfKey: ChartTimeframe, e: React.MouseEvent) => {
    e.stopPropagation();
    NativeBridge.hapticFeedback('light');
    let updated: ChartTimeframe[];
    if (selectedCustomKeys.includes(tfKey)) {
      if (selectedCustomKeys.length <= 1) return; // Keep at least one
      updated = selectedCustomKeys.filter(k => k !== tfKey);
    } else {
      if (selectedCustomKeys.length >= 6) return; // Max 6 quick pins
      updated = [...selectedCustomKeys, tfKey];
    }
    setSelectedCustomKeys(updated);
    try {
      localStorage.setItem('baserocky_custom_chart_timeframes_v1', JSON.stringify(updated));
    } catch {}
    onUpdateCustomTimeframes?.(updated);
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="w-full max-w-lg bg-[#0a0f16] border-t sm:border border-neutral-800 rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 sm:p-6 space-y-5 animate-in slide-in-from-bottom-6 duration-200 max-h-[90vh] overflow-y-auto"
      >
        {/* Handle bar on mobile */}
        <div className="w-12 h-1.5 bg-neutral-700/80 rounded-full mx-auto -mt-1 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between pb-1">
          <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            {isId ? 'Pengaturan waktu' : 'Time Settings'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-white rounded-xl hover:bg-neutral-800/80 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section 1: Kerangka waktu kustom (Quick Pinned Timeframes) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-semibold text-neutral-300">
              {isId ? 'Kerangka waktu kustom' : 'Custom timeframes'}
            </span>
            <button
              type="button"
              onClick={() => setIsEditingCustom(!isEditingCustom)}
              className={`text-neutral-400 hover:text-white p-1 rounded-lg transition-colors flex items-center gap-1 text-xs ${
                isEditingCustom ? 'text-[#00e5ff] font-bold' : ''
              }`}
              title={isId ? 'Atur pin kerangka waktu kustom' : 'Configure custom timeframe pins'}
            >
              {isEditingCustom ? (
                <>
                  <Check className="w-4 h-4 text-[#00e5ff]" />
                  <span className="text-[#00e5ff]">{isId ? 'Selesai' : 'Done'}</span>
                </>
              ) : (
                <Edit3 className="w-4 h-4 text-neutral-400 hover:text-white" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {selectedCustomKeys.map(tfKey => {
              const cfg = ALL_CHART_TIMEFRAMES.find(t => t.key === tfKey || t.labelId === tfKey) || {
                key: tfKey,
                labelId: tfKey,
                labelEn: tfKey
              };
              const active = isActive(cfg as TimeframeConfig);

              return (
                <button
                  key={String(tfKey)}
                  type="button"
                  onClick={() => handleSelect(cfg.key)}
                  className={`px-5 py-2.5 rounded-2xl text-sm font-bold font-mono transition-all relative ${
                    active
                      ? 'border-2 border-[#00e5ff] text-[#00e5ff] bg-[#0c1822] shadow-[0_0_15px_rgba(0,229,255,0.25)]'
                      : 'bg-[#131922] text-white hover:bg-[#1a2330] border border-transparent'
                  }`}
                >
                  {isId ? cfg.labelId : cfg.labelEn}
                  {isEditingCustom && (
                    <span
                      onClick={(e) => handleToggleCustomPin(tfKey, e)}
                      className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 text-white rounded-full flex items-center justify-center text-[10px] font-bold shadow-md cursor-pointer"
                    >
                      ×
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 2: Kerangka waktu (Full 4x4 Grid) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-semibold text-neutral-300">
              {isId ? 'Kerangka waktu' : 'Timeframes'}
            </span>
            {isEditingCustom && (
              <span className="text-[11px] text-[#00e5ff] font-mono animate-pulse">
                {isId ? 'Pilih hingga 6 pin kustom' : 'Select up to 6 custom pins'}
              </span>
            )}
          </div>

          <div className="grid grid-cols-4 gap-2.5">
            {ALL_CHART_TIMEFRAMES.map(tfConfig => {
              const active = isActive(tfConfig);
              const isPinned = selectedCustomKeys.includes(tfConfig.key);

              return (
                <button
                  key={String(tfConfig.key)}
                  type="button"
                  onClick={() => {
                    if (isEditingCustom) {
                      handleToggleCustomPin(tfConfig.key, {} as any);
                    } else {
                      handleSelect(tfConfig.key);
                    }
                  }}
                  className={`py-3 px-2 rounded-2xl text-sm font-bold font-mono text-center transition-all relative select-none cursor-pointer ${
                    active
                      ? 'border-2 border-[#00e5ff] text-[#00e5ff] bg-[#0c1822] shadow-[0_0_15px_rgba(0,229,255,0.25)]'
                      : 'bg-[#131922] text-white hover:bg-[#1a2330] border border-transparent'
                  }`}
                >
                  {isId ? tfConfig.labelId : tfConfig.labelEn}

                  {isEditingCustom && (
                    <span
                      className={`absolute top-1.5 right-1.5 w-3.5 h-3.5 rounded-full flex items-center justify-center text-[8px] font-bold ${
                        isPinned ? 'bg-[#00e5ff] text-black' : 'bg-neutral-700 text-transparent'
                      }`}
                    >
                      {isPinned ? '✓' : ''}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Helper Note */}
        <div className="pt-2 text-center text-xs text-neutral-500 font-sans">
          <span>
            {isId
              ? 'Candle dan pergerakan harga diperbarui secara real-time mengikuti interval waktu yang dipilih.'
              : 'Candles and price action update in real-time based on the selected interval.'}
          </span>
        </div>
      </div>
    </div>
  );
};
