import React, { useState, useEffect, useRef } from 'react';

interface MetaMaskFoxProps {
  size?: number;
  className?: string;
  onClick?: () => void;
}

export const MetaMaskFox: React.FC<MetaMaskFoxProps> = ({
  size = 180,
  className = '',
  onClick
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [rotation, setRotation] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent | MouseEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const deltaX = e.clientX - centerX;
      const deltaY = e.clientY - centerY;

      // Calculate smooth tilt (max ~24 degrees)
      const maxDistance = 400;
      const rotY = Math.max(-28, Math.min(28, (deltaX / maxDistance) * 28));
      const rotX = Math.max(-25, Math.min(25, (-deltaY / maxDistance) * 25));

      setRotation({ x: rotX, y: rotY });
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!e.touches[0] || !containerRef.current) return;
      const touch = e.touches[0];
      const rect = containerRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const deltaX = touch.clientX - centerX;
      const deltaY = touch.clientY - centerY;

      const rotY = Math.max(-28, Math.min(28, (deltaX / 300) * 28));
      const rotX = Math.max(-25, Math.min(25, (-deltaY / 300) * 25));

      setRotation({ x: rotX, y: rotY });
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('touchmove', handleTouchMove, { passive: true });

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setRotation({ x: 0, y: 0 });
      }}
      className={`relative inline-flex items-center justify-center cursor-pointer select-none transition-transform duration-100 ease-out ${className}`}
      style={{
        width: size,
        height: size,
        perspective: 800
      }}
    >
      <div
        className="w-full h-full transition-transform duration-150 ease-out flex items-center justify-center"
        style={{
          transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg) scale(${isHovered ? 1.05 : 1})`,
          transformStyle: 'preserve-3d'
        }}
      >
        {/* Exact Low-Poly Faceted Fox Silhouette matching MetaMask logo from Screenshot */}
        <svg
          viewBox="0 0 320 300"
          className="w-full h-full drop-shadow-[0_15px_25px_rgba(0,0,0,0.5)]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Subtle drop shadow / ambient lighting */}
          <defs>
            <radialGradient id="foxGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ff5e00" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#ff5e00" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Background aura */}
          <circle cx="160" cy="150" r="120" fill="url(#foxGlow)" />

          {/* EARS BACKGROUND (Deep Amber/Dark Orange) */}
          {/* Left Outer Ear */}
          <polygon points="40,25 105,95 45,150" fill="#9e3a09" />
          <polygon points="40,25 125,50 105,95" fill="#c2410c" />

          {/* Right Outer Ear */}
          <polygon points="280,25 215,95 275,150" fill="#9e3a09" />
          <polygon points="280,25 195,50 215,95" fill="#c2410c" />

          {/* FOREHEAD & TEMPLE FACETS */}
          {/* Center Crown */}
          <polygon points="125,50 160,80 195,50" fill="#ea580c" />
          <polygon points="125,50 160,80 160,125 105,95" fill="#f97316" />
          <polygon points="195,50 160,80 160,125 215,95" fill="#f97316" />

          {/* Upper Bridge */}
          <polygon points="160,80 120,135 160,150" fill="#fb923c" />
          <polygon points="160,80 200,135 160,150" fill="#f97316" />

          {/* CHEEKS & FACE FACETS */}
          {/* Left Upper Cheek */}
          <polygon points="45,150 105,95 120,135 75,190" fill="#ea580c" />
          <polygon points="120,135 105,95 160,125" fill="#fb923c" />

          {/* Right Upper Cheek */}
          <polygon points="275,150 215,95 200,135 245,190" fill="#c2410c" />
          <polygon points="200,135 215,95 160,125" fill="#ea580c" />

          {/* SNOUT & NOSE BRIDGE */}
          {/* Center Nose Ridge */}
          <polygon points="160,150 120,135 140,195 160,210" fill="#fdba74" />
          <polygon points="160,150 200,135 180,195 160,210" fill="#fb923c" />

          {/* Lower Cheeks (Inner Orange) */}
          <polygon points="75,190 120,135 140,195 105,230" fill="#f97316" />
          <polygon points="245,190 200,135 180,195 215,230" fill="#ea580c" />

          {/* WHITE / PALE JAW & MUZZLE (Iconic MetaMask white polygon facets) */}
          {/* Left White Cheeks */}
          <polygon points="75,190 105,230 135,245 85,245" fill="#f1f5f9" />
          <polygon points="105,230 140,195 150,235 135,245" fill="#e2e8f0" />

          {/* Right White Cheeks */}
          <polygon points="245,190 215,230 185,245 235,245" fill="#cbd5e1" />
          <polygon points="215,230 180,195 170,235 185,245" fill="#94a3b8" />

          {/* Chin White Tip */}
          <polygon points="135,245 150,235 160,255 145,260" fill="#f8fafc" />
          <polygon points="185,245 170,235 160,255 175,260" fill="#cbd5e1" />
          <polygon points="145,260 160,255 175,260 160,270" fill="#e2e8f0" />

          {/* NOSE (Dark Charcoal Facets) */}
          <polygon points="140,195 160,210 180,195 160,225" fill="#1e293b" />
          <polygon points="150,235 160,225 170,235 160,245" fill="#0f172a" />

          {/* EYES (Signature Low-Poly Slanted Shading) */}
          {/* Left Eye */}
          <polygon points="112,142 125,148 118,155" fill="#1e293b" />
          {/* Right Eye */}
          <polygon points="208,142 195,148 202,155" fill="#0f172a" />
        </svg>
      </div>
    </div>
  );
};
