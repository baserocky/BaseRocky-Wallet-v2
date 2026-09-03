import React, { useState, useEffect } from 'react';
import { NativeBridge } from '../../services/nativeBridge';
import { Send, Zap, ArrowRight, CheckCircle2 } from 'lucide-react';
import { BaseRockyLogo } from '../BaseRockyLogo';
import { useLandingLanguage } from '../../context/LandingLanguageContext';

interface InstantTransfersSectionProps {
  onLaunchWallet: () => void;
}

interface RecentTransfer {
  from: string;
  to: string;
  amount: string;
  token: string;
  speed: string;
  id: number;
}

export const InstantTransfersSection: React.FC<InstantTransfersSectionProps> = ({
  onLaunchWallet
}) => {
  const { t } = useLandingLanguage();
  const [activeBurst, setActiveBurst] = useState(false);
  const [transferIndex, setTransferIndex] = useState(0);

  const transferFeed: RecentTransfer[] = [
    { from: 'New York', to: 'Tokyo', amount: '50,000', token: 'ROCKY', speed: '0.8s', id: 1 },
    { from: 'London', to: 'Singapore', amount: '2,400', token: 'USDC', speed: '0.7s', id: 2 },
    { from: 'Frankfurt', to: 'São Paulo', amount: '1.25', token: 'ETH', speed: '1.1s', id: 3 },
    { from: 'Dubai', to: 'Sydney', amount: '8,500', token: 'USDT', speed: '0.9s', id: 4 },
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setTransferIndex((prev) => (prev + 1) % transferFeed.length);
    }, 3200);
    return () => clearInterval(interval);
  }, []);

  const triggerTransferBurst = () => {
    NativeBridge.hapticFeedback('medium');
    setActiveBurst(true);
    setTimeout(() => setActiveBurst(false), 1400);
  };

  const currentTransfer = transferFeed[transferIndex];

  return (
    <section
      id="instant-transfers"
      className="py-16 sm:py-24 bg-[#02131b] text-white select-none relative overflow-hidden border-t border-emerald-950/40"
    >
      <div className="max-w-2xl mx-auto px-4 sm:px-6 space-y-7">
        
        {/* Rounded Card with World Map Dot Matrix & Animated Bitget Motion (Screenshot 4 & 5) */}
        <div
          onClick={triggerTransferBurst}
          className="relative w-full aspect-square sm:aspect-[4/3] rounded-[2.5rem] bg-[#041c27] border border-[#0b384d] p-4 sm:p-7 shadow-2xl overflow-hidden flex flex-col justify-between cursor-pointer group"
        >
          {/* Subtle Ambient Radial Glow */}
          <div className="absolute inset-0 bg-radial from-[#00f0ff]/15 via-transparent to-transparent pointer-events-none" />

          {/* Top Card Badge: Live Status */}
          <div className="relative z-20 flex justify-between items-center text-xs">
            <div className="flex items-center gap-2 bg-[#02131b]/90 backdrop-blur-md px-3 py-1.5 rounded-full border border-emerald-500/30">
              <span className="w-2 h-2 rounded-full bg-[#10b981] animate-ping" />
              <span className="font-mono text-[11px] text-emerald-300 font-bold uppercase tracking-wider">
                {t.transfers.liveStatus}
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] font-mono text-cyan-300/80 bg-[#02131b]/80 px-2.5 py-1 rounded-full border border-cyan-800/40">
              <Zap className="w-3 h-3 text-cyan-400" />
              <span>{t.transfers.speed}</span>
            </div>
          </div>

          {/* SVG Map Canvas with Bitget-style Traveling Light Packets and Arcs */}
          <svg
            className="w-full h-full object-contain relative z-10 -my-2"
            viewBox="0 0 500 400"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              {/* Glow filter for traveling packets */}
              <filter id="glow-cyan" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="3.5" result="coloredBlur" />
                <feMerge>
                  <feMergeNode in="coloredBlur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="glow-emerald" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="3.5" result="coloredBlur" />
                <feMerge>
                  <feMergeNode in="coloredBlur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              {/* Gradient strokes */}
              <linearGradient id="gradient-arc1" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.3" />
                <stop offset="50%" stopColor="#00f0ff" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.3" />
              </linearGradient>
            </defs>

            {/* World Map Dot Matrix (Continents representation) */}
            <g fill="#00d0eb" opacity="0.32">
              {/* North America */}
              <circle cx="100" cy="110" r="3" />
              <circle cx="115" cy="100" r="3" />
              <circle cx="130" cy="105" r="3" />
              <circle cx="145" cy="115" r="3" />
              <circle cx="120" cy="125" r="3" />
              <circle cx="135" cy="135" r="3" />
              <circle cx="150" cy="140" r="3" />
              <circle cx="110" cy="145" r="3" />
              <circle cx="125" cy="155" r="3" />
              <circle cx="140" cy="165" r="3" />

              {/* South America */}
              <circle cx="160" cy="220" r="3" />
              <circle cx="170" cy="235" r="3" />
              <circle cx="180" cy="255" r="3" />
              <circle cx="190" cy="280" r="3" />
              <circle cx="185" cy="305" r="3" />
              <circle cx="175" cy="325" r="3" />

              {/* Europe */}
              <circle cx="260" cy="105" r="3" />
              <circle cx="275" cy="95" r="3" />
              <circle cx="290" cy="110" r="3" />
              <circle cx="270" cy="120" r="3" />
              <circle cx="285" cy="130" r="3" />
              <circle cx="300" cy="125" r="3" />

              {/* Africa */}
              <circle cx="265" cy="170" r="3" />
              <circle cx="280" cy="185" r="3" />
              <circle cx="295" cy="205" r="3" />
              <circle cx="285" cy="230" r="3" />
              <circle cx="295" cy="260" r="3" />
              <circle cx="305" cy="280" r="3" />

              {/* Asia & Oceania */}
              <circle cx="340" cy="115" r="3" />
              <circle cx="360" cy="110" r="3" />
              <circle cx="380" cy="125" r="3" />
              <circle cx="400" cy="135" r="3" />
              <circle cx="370" cy="150" r="3" />
              <circle cx="390" cy="165" r="3" />
              <circle cx="420" cy="160" r="3" />
              <circle cx="410" cy="260" r="3" />
              <circle cx="430" cy="280" r="3" />
              <circle cx="440" cy="300" r="3" />
            </g>

            {/* Radar Pulsing Rings at Continent Hubs (Continuous Bitget Wave Radar) */}
            {/* 1. North America Hub */}
            <circle cx="125" cy="180" r="6" stroke="#00f0ff" strokeWidth="1.5" fill="none" opacity="0">
              <animate attributeName="r" values="6;32" dur="2.4s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.85;0" dur="2.4s" repeatCount="indefinite" />
            </circle>

            {/* 2. Europe Hub */}
            <circle cx="280" cy="150" r="6" stroke="#10b981" strokeWidth="1.5" fill="none" opacity="0">
              <animate attributeName="r" values="6;32" dur="2.4s" begin="0.8s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.85;0" dur="2.4s" begin="0.8s" repeatCount="indefinite" />
            </circle>

            {/* 3. Asia Hub */}
            <circle cx="405" cy="170" r="6" stroke="#00f0ff" strokeWidth="1.5" fill="none" opacity="0">
              <animate attributeName="r" values="6;32" dur="2.4s" begin="1.4s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.85;0" dur="2.4s" begin="1.4s" repeatCount="indefinite" />
            </circle>

            {/* 4. Africa Hub */}
            <circle cx="345" cy="230" r="6" stroke="#14b8a6" strokeWidth="1.5" fill="none" opacity="0">
              <animate attributeName="r" values="6;28" dur="2.8s" begin="1.1s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.8;0" dur="2.8s" begin="1.1s" repeatCount="indefinite" />
            </circle>

            {/* BASE CURVES (Background subtle tracks) */}
            <path
              id="arc-na-eu"
              d="M 125 180 Q 200 90 280 150"
              stroke="#044b5b"
              strokeWidth="2.5"
              fill="none"
              strokeLinecap="round"
            />
            <path
              id="arc-sa-af"
              d="M 170 240 Q 230 180 345 230"
              stroke="#044b5b"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
            />
            <path
              id="arc-eu-as"
              d="M 280 150 Q 340 80 405 170"
              stroke="#044b5b"
              strokeWidth="2.5"
              fill="none"
              strokeLinecap="round"
            />
            <path
              id="arc-eu-af"
              d="M 280 150 Q 300 210 345 230"
              stroke="#044b5b"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
            />
            <path
              id="arc-eu-oc"
              d="M 280 150 Q 360 140 435 200"
              stroke="#044b5b"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
            />

            {/* ANIMATED ELECTRIC FLOW DASHES (Bitget signature light pulse motion) */}
            <path
              d="M 125 180 Q 200 90 280 150"
              stroke="#00f0ff"
              strokeWidth="2.5"
              fill="none"
              strokeLinecap="round"
              className="animate-transfer-dash"
            />
            <path
              d="M 170 240 Q 230 180 345 230"
              stroke="#10b981"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
              className="animate-transfer-dash-slow"
            />
            <path
              d="M 280 150 Q 340 80 405 170"
              stroke="#00f0ff"
              strokeWidth="2.5"
              fill="none"
              strokeLinecap="round"
              className="animate-transfer-dash"
            />
            <path
              d="M 280 150 Q 300 210 345 230"
              stroke="#10b981"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
              className="animate-transfer-dash-slow"
            />
            <path
              d="M 280 150 Q 360 140 435 200"
              stroke="#00f0ff"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
              className="animate-transfer-dash"
            />

            {/* MOVING TOKEN PACKETS (Traveling along the arcs continuously) */}
            {/* Packet 1: USDC Glowing Packet (North America -> Europe) */}
            <g filter="url(#glow-cyan)">
              <circle r="4" fill="#ffffff">
                <animateMotion
                  dur="2.4s"
                  repeatCount="indefinite"
                  path="M 125 180 Q 200 90 280 150"
                />
              </circle>
              <circle r="7" fill="#00f0ff" opacity="0.5">
                <animateMotion
                  dur="2.4s"
                  repeatCount="indefinite"
                  path="M 125 180 Q 200 90 280 150"
                />
              </circle>
            </g>

            {/* Packet 2: BaseRocky Golden Packet (Europe -> Asia) */}
            <g filter="url(#glow-emerald)">
              <circle r="4.5" fill="#f59e0b">
                <animateMotion
                  dur="2.8s"
                  repeatCount="indefinite"
                  path="M 280 150 Q 340 80 405 170"
                />
              </circle>
              <circle r="8" fill="#f59e0b" opacity="0.45">
                <animateMotion
                  dur="2.8s"
                  repeatCount="indefinite"
                  path="M 280 150 Q 340 80 405 170"
                />
              </circle>
            </g>

            {/* Packet 3: USDT Cyan Packet (South America -> Africa) */}
            <g filter="url(#glow-cyan)">
              <circle r="3.8" fill="#14b8a6">
                <animateMotion
                  dur="3.2s"
                  repeatCount="indefinite"
                  path="M 170 240 Q 230 180 345 230"
                />
              </circle>
            </g>

            {/* Packet 4: Instant Burst Packet triggered on user tap */}
            {activeBurst && (
              <g filter="url(#glow-cyan)">
                <circle r="7" fill="#ffffff">
                  <animateMotion
                    dur="0.8s"
                    repeatCount="1"
                    path="M 125 180 Q 200 90 280 150"
                  />
                </circle>
                <circle r="12" fill="#00f0ff" opacity="0.6">
                  <animateMotion
                    dur="0.8s"
                    repeatCount="1"
                    path="M 125 180 Q 200 90 280 150"
                  />
                </circle>
              </g>
            )}

            {/* Currency Badges on the Nodes (Exact matches from Screenshot 4 with Floating Motion) */}
            {/* 1. Green Dollar $ in North America */}
            <g transform="translate(105, 165)" className="animate-float">
              <circle cx="18" cy="18" r="16" fill="#00d084" className="filter drop-shadow-md" />
              <text x="18" y="24" fill="#ffffff" fontSize="17" fontWeight="bold" textAnchor="middle" fontFamily="sans-serif">$</text>
            </g>

            {/* 2. Red British Pound £ in Western Europe */}
            <g transform="translate(260, 130)" className="animate-float-reverse">
              <circle cx="16" cy="16" r="15" fill="#ff2a55" className="filter drop-shadow-md" />
              <text x="16" y="22" fill="#ffffff" fontSize="16" fontWeight="bold" textAnchor="middle" fontFamily="sans-serif">£</text>
            </g>

            {/* 3. Blue Euro € in Central Europe */}
            <g transform="translate(330, 135)" className="animate-float">
              <circle cx="18" cy="18" r="16" fill="#2563eb" className="filter drop-shadow-md" />
              <text x="18" y="24" fill="#ffffff" fontSize="16" fontWeight="bold" textAnchor="middle" fontFamily="sans-serif">€</text>
            </g>

            {/* 4. Magenta Japanese Yen ¥ in East Asia */}
            <g transform="translate(420, 185)" className="animate-float-reverse">
              <circle cx="16" cy="16" r="15" fill="#d946ef" className="filter drop-shadow-md" />
              <text x="16" y="22" fill="#ffffff" fontSize="15" fontWeight="bold" textAnchor="middle" fontFamily="sans-serif">¥</text>
            </g>

            {/* 5. Teal Tether ₮ in Indian Ocean / Africa */}
            <g transform="translate(330, 215)" className="animate-float-slow">
              <circle cx="20" cy="20" r="18" fill="#14b8a6" className="filter drop-shadow-md" />
              <text x="20" y="27" fill="#ffffff" fontSize="19" fontWeight="black" textAnchor="middle" fontFamily="sans-serif">₮</text>
            </g>

            {/* 6. Dark Blue USDC $ in South America */}
            <g transform="translate(150, 225)" className="animate-float">
              <circle cx="18" cy="18" r="16" fill="#1d4ed8" className="filter drop-shadow-md" />
              <text x="18" y="24" fill="#ffffff" fontSize="17" fontWeight="bold" textAnchor="middle" fontFamily="sans-serif">$</text>
            </g>
          </svg>

          {/* Bottom Card Bar: Real-Time Bitget Transfer Feed */}
          <div className="relative z-20 pt-2 border-t border-cyan-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
              <div className="font-mono text-[11px] sm:text-xs text-slate-300">
                <span>{currentTransfer.amount} {currentTransfer.token}</span>
                <span className="text-slate-500 mx-1.5">•</span>
                <span className="text-cyan-300 font-semibold">{currentTransfer.from} ➔ {currentTransfer.to}</span>
                <span className="text-emerald-400 font-bold ml-1.5">({currentTransfer.speed})</span>
              </div>
            </div>

            <span className="text-[10px] font-mono text-emerald-400/80 tracking-wide text-right sm:text-left">
              {t.transfers.tapHint}
            </span>
          </div>
        </div>

        {/* Text Content */}
        <div className="text-center space-y-2.5 pt-2">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight font-sans">
            {t.transfers.title}
          </h2>
          <p className="text-sm sm:text-base text-slate-400 font-normal leading-relaxed max-w-md mx-auto">
            {t.transfers.subtitle}
          </p>

          <div className="pt-2 flex justify-center gap-3">
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('medium');
                triggerTransferBurst();
              }}
              className="py-2.5 px-5 rounded-full bg-[#041d1a] hover:bg-[#072b27] border border-emerald-500/50 text-emerald-300 font-bold text-xs transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{t.transfers.simulateBtn}</span>
            </button>
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('medium');
                onLaunchWallet();
              }}
              className="py-2.5 px-5 rounded-full bg-[#10b981] hover:bg-[#059669] text-black font-extrabold text-xs transition-all active:scale-95 flex items-center gap-1.5 shadow-[0_0_15px_rgba(16,185,129,0.3)] cursor-pointer"
            >
              <span>{t.transfers.transferNowBtn}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

