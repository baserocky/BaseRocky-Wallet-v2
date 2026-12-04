import React from 'react';
import { NativeBridge } from '../services/nativeBridge';
import { ChevronRight, CircleDot, Gamepad2, Grid3X3, Rocket, Sparkles, TrendingUp } from 'lucide-react';

interface GamesHubSectionProps {
  isId: boolean;
  compact?: boolean;
  onOpenSlot?: () => void;
  onOpenPulseGame?: () => void;
  onOpenKeno?: () => void;
  onOpenPlinko?: () => void;
  onOpenLimbo?: () => void;
}

export const GamesHubSection: React.FC<GamesHubSectionProps> = ({
  isId,
  compact = false,
  onOpenSlot,
  onOpenPulseGame,
  onOpenKeno,
  onOpenPlinko,
  onOpenLimbo
}) => {
  const games = [
    {
      id: 'slot' as const,
      title: 'Slot 6×5',
      subtitle: 'Gates of Rocky',
      meta: isId ? 'Min $0.01 · Max 10.000×' : 'Min $0.01 · Max 10,000×',
      desc: isId
        ? 'Runtuhan tumble 6×5 dengan orb pengganda petir'
        : '6×5 tumble cascades with multiplier orbs',
      accentText: 'text-amber-300',
      accentBorder: 'hover:border-amber-400/50',
      iconBg: 'bg-amber-500/15 border-amber-400/30 text-amber-300',
      ctaBg: 'bg-amber-400/15 text-amber-300 group-hover:bg-amber-400 group-hover:text-black',
      icon: Sparkles,
      onClick: onOpenSlot
    },
    {
      id: 'pulse' as const,
      title: 'Pulse Index',
      subtitle: 'Up / Down',
      meta: isId ? '10s–10m · Up to 500×' : '10s–10m · Up to 500×',
      desc: isId
        ? 'Prediksi arah indeks real-time, IDR, USDT & Demo'
        : 'Real-time index direction with IDR, USDT & Demo',
      accentText: 'text-emerald-300',
      accentBorder: 'hover:border-emerald-400/50',
      iconBg: 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300',
      ctaBg: 'bg-emerald-500/15 text-emerald-300 group-hover:bg-emerald-400 group-hover:text-black',
      icon: TrendingUp,
      onClick: onOpenPulseGame
    },
    {
      id: 'keno' as const,
      title: 'Keno',
      subtitle: '1–40 Classic',
      meta: isId ? '4 Level · Max 1000×' : '4 Risks · Max 1000×',
      desc: isId
        ? 'Pilih 1–10 angka, undian instan & mode otomatis'
        : 'Pick 1–10 numbers with instant & auto-bet draws',
      accentText: 'text-[#38bdf8]',
      accentBorder: 'hover:border-[#1475e1]/60',
      iconBg: 'bg-[#1475e1]/20 border-[#1475e1]/40 text-[#38bdf8]',
      ctaBg: 'bg-[#1475e1]/20 text-[#38bdf8] group-hover:bg-[#1475e1] group-hover:text-white',
      icon: Grid3X3,
      onClick: onOpenKeno
    },
    {
      id: 'plinko' as const,
      title: 'Plinko',
      subtitle: '8–16 Pin',
      meta: isId ? '3 Risiko · Max 1000×' : '3 Risks · Max 1000×',
      desc: isId
        ? 'Jatuhkan bola pin piramida dengan auto profit/lose'
        : 'Drop balls down the peg pyramid with auto profit/loss stops',
      accentText: 'text-cyan-300',
      accentBorder: 'hover:border-cyan-400/60',
      iconBg: 'bg-cyan-500/20 border-cyan-400/40 text-cyan-300',
      ctaBg: 'bg-cyan-500/20 text-cyan-300 group-hover:bg-cyan-400 group-hover:text-black',
      icon: CircleDot,
      onClick: onOpenPlinko
    },
    {
      id: 'limbo' as const,
      title: 'Limbo',
      subtitle: '1.000.000×',
      meta: isId ? 'Instan · Max 1.000.000×' : 'Instant · Max 1,000,000×',
      desc: isId
        ? 'Target pengganda bebas hingga 1.000.000× & taruhan otomatis'
        : 'Custom target multiplier up to 1,000,000× with autobet',
      accentText: 'text-[#00e701]',
      accentBorder: 'hover:border-[#00e701]/60',
      iconBg: 'bg-[#00e701]/15 border-[#00e701]/40 text-[#00e701]',
      ctaBg: 'bg-[#00e701]/15 text-[#00e701] group-hover:bg-[#00e701] group-hover:text-black',
      icon: Rocket,
      onClick: onOpenLimbo
    }
  ].filter(g => typeof g.onClick === 'function');

  if (games.length === 0) return null;

  return (
    <section className="rounded-3xl bg-[#111720] border border-[#1f2836] p-3.5 sm:p-4 space-y-3 shadow-xl">
      <div className="flex items-center justify-between px-0.5">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl bg-[#192330] border border-[#283649] flex items-center justify-center text-[#00f0ff]">
            <Gamepad2 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-white tracking-tight leading-none">
              {isId ? 'Zona Game' : 'Games Hub'}
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {isId
                ? 'Slot, Pulse, Keno, Plinko & Limbo — IDR, USDT & Demo'
                : 'Slot, Pulse, Keno, Plinko & Limbo — IDR, USDT & Demo'}
            </p>
          </div>
        </div>
      </div>

      {compact ? (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {games.map(g => {
            const Icon = g.icon;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('medium');
                  g.onClick?.();
                }}
                className={`p-2.5 rounded-2xl bg-[#161e29] hover:bg-[#1b2533] border border-[#243041] ${g.accentBorder} flex flex-col items-start justify-between gap-2 text-left transition-colors cursor-pointer group min-h-[96px]`}
              >
                <div className={`w-8 h-8 rounded-xl border flex items-center justify-center ${g.iconBg}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="w-full min-w-0">
                  <div className="text-xs font-extrabold text-white truncate">
                    {g.title}
                  </div>
                  <div className={`text-[10px] font-mono truncate mt-0.5 ${g.accentText}`}>
                    {g.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2">
          {games.map(g => {
            const Icon = g.icon;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('medium');
                  g.onClick?.();
                }}
                className={`w-full p-3 rounded-2xl bg-[#161e29] hover:bg-[#1b2533] border border-[#243041] ${g.accentBorder} flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${g.iconBg}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-white truncate">
                        {g.title}
                      </span>
                      <span className={`text-[11px] font-bold font-mono shrink-0 ${g.accentText}`}>
                        {g.subtitle}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {g.desc}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                      {g.meta}
                    </div>
                  </div>
                </div>

                <span
                  className={`px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1 shrink-0 transition-colors ${g.ctaBg}`}
                >
                  <span>{isId ? 'Main' : 'Play'}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
