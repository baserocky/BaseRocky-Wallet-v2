import React, { useEffect, useRef } from 'react';

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  hue: 'gold' | 'jade' | 'ember' | 'white';
  kind: 'spark' | 'smoke' | 'ring';
}

interface SpineNode {
  x: number;
  y: number;
  angle: number;
  radius: number;
}

interface MahjongLivingDragonCanvasProps {
  triggerKey: number;
  scatterCount: number;
  isId: boolean;
}

const SEGMENTS = 30;
const SEG_LEN = 11.2;

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutSine(t: number) {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

// Procedural 60fps real-time Canvas 2D Living Golden Dragon with BaseRocky Dog riding its back!
export const MahjongLivingDragonCanvas: React.FC<MahjongLivingDragonCanvasProps> = ({
  triggerKey,
  scatterCount,
  isId
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scatterCountRef = useRef(scatterCount);
  scatterCountRef.current = scatterCount;

  useEffect(() => {
    if (triggerKey <= 0 || scatterCountRef.current <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let alive = true;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const w = Math.max(1, parent.clientWidth);
      const h = Math.max(1, parent.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    };

    const dims = resize() || { w: 390, h: 760 };
    let width = dims.w;
    let height = dims.h;

    const isBig = scatterCountRef.current >= 3;
    const duration = isBig ? 4300 : 3400; // ms
    const startTs = performance.now();

    // Scale harmoniously to viewport width so the dragon fills the screen majestically
    const scaleFactor = clamp(width / 380, 0.85, 1.18) * (isBig ? 1.14 : 1.0);
    const segLen = SEG_LEN * scaleFactor;

    // Initialize spine below the bottom edge
    const spine: SpineNode[] = [];
    for (let i = 0; i < SEGMENTS; i++) {
      spine.push({
        x: width * 0.5,
        y: height + 90 + i * segLen,
        angle: -Math.PI / 2,
        radius: 16 * scaleFactor
      });
    }

    const particles: SparkParticle[] = [];
    let lastEmit = 0;
    let lastRoarBurst = 0;

    const emitParticle = (p: SparkParticle) => {
      if (particles.length < 110) {
        particles.push(p);
      }
    };

    // Draw articulated feathered dragon wing (side: -1 left, +1 right)
    const drawWing = (
      anchorX: number,
      anchorY: number,
      bodyAngle: number,
      side: -1 | 1,
      flapPhase: number,
      s: number
    ) => {
      ctx.save();
      ctx.translate(anchorX, anchorY);
      ctx.rotate(bodyAngle + Math.PI / 2);

      // Organic wingbeat sweep (power downstroke, graceful upstroke fold)
      const beat = Math.sin(flapPhase);
      const lift = beat * 0.48 + 0.12;
      const spread = 0.84 + Math.cos(flapPhase - 0.35) * 0.24;

      ctx.scale(side * s, s);
      ctx.rotate(-lift);

      // Shoulder -> wrist -> sweeping wingtip
      const elbowX = 42 * spread;
      const elbowY = -18 + beat * 16;
      const tipX = 118 * spread;
      const tipY = -44 + beat * 36;

      // Glowing emerald-gold inner membrane
      const memGrad = ctx.createLinearGradient(0, 0, tipX, tipY + 46);
      memGrad.addColorStop(0, 'rgba(180, 83, 9, 0.94)');
      memGrad.addColorStop(0.38, 'rgba(16, 185, 129, 0.88)');
      memGrad.addColorStop(0.75, 'rgba(245, 158, 11, 0.92)');
      memGrad.addColorStop(1, 'rgba(254, 240, 138, 0.96)');

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(elbowX * 0.65, elbowY - 14, elbowX, elbowY);
      ctx.quadraticCurveTo((elbowX + tipX) * 0.55, tipY - 10, tipX, tipY);
      // Scalloped feathered trailing edge
      ctx.quadraticCurveTo(96 * spread, tipY + 34, 84 * spread, tipY + 48);
      ctx.quadraticCurveTo(64 * spread, tipY + 32, 54 * spread, tipY + 58);
      ctx.quadraticCurveTo(36 * spread, tipY + 42, 24 * spread, tipY + 62);
      ctx.quadraticCurveTo(10, 26, -2, 16);
      ctx.closePath();

      ctx.fillStyle = memGrad;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#fef08a';
      ctx.stroke();

      // Golden articulated wing bone spars
      const spars = [
        { x: tipX, y: tipY },
        { x: 84 * spread, y: tipY + 48 },
        { x: 54 * spread, y: tipY + 58 },
        { x: 24 * spread, y: tipY + 62 }
      ];
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      for (const sp of spars) {
        ctx.beginPath();
        ctx.moveTo(elbowX, elbowY);
        ctx.quadraticCurveTo(
          (elbowX + sp.x) * 0.52,
          (elbowY + sp.y) * 0.44 - 5,
          sp.x,
          sp.y
        );
        ctx.stroke();
      }

      // Main muscular forearm leading bone
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.quadraticCurveTo(elbowX * 0.55, elbowY - 8, elbowX, elbowY);
      ctx.lineWidth = 6.2;
      ctx.strokeStyle = '#b45309';
      ctx.stroke();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = '#fef08a';
      ctx.stroke();

      // Crimson claw hook at wing wrist
      ctx.beginPath();
      ctx.moveTo(elbowX, elbowY - 2);
      ctx.quadraticCurveTo(elbowX + 8, elbowY - 16, elbowX - 3, elbowY - 20);
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = '#dc2626';
      ctx.stroke();

      ctx.restore();
    };

    // Draw articulated dragon leg & golden claw
    const drawClawLeg = (
      node: SpineNode,
      side: -1 | 1,
      timeSec: number,
      s: number
    ) => {
      const sway = Math.sin(timeSec * 6.2 + (side > 0 ? 0 : 1.7)) * 0.25;
      ctx.save();
      ctx.translate(node.x, node.y);
      ctx.rotate(node.angle + Math.PI / 2);
      ctx.scale(side * s, s);
      ctx.rotate(sway);

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Muscular upper thigh
      ctx.beginPath();
      ctx.moveTo(6, 2);
      ctx.quadraticCurveTo(22, 6, 24, 18);
      ctx.quadraticCurveTo(24, 30, 14, 38);
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 5.4;
      ctx.stroke();

      // Emerald flame tuft at elbow
      ctx.beginPath();
      ctx.moveTo(24, 16);
      ctx.quadraticCurveTo(36, 12, 32, 2);
      ctx.quadraticCurveTo(29, 10, 21, 12);
      ctx.fillStyle = '#10b981';
      ctx.fill();

      // Grasping 4-talon dragon claw
      const talons = [
        [20, 46],
        [14, 50],
        [8, 46],
        [22, 39]
      ];
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = 2.4;
      for (const [tx, ty] of talons) {
        ctx.beginPath();
        ctx.moveTo(14, 38);
        ctx.quadraticCurveTo((14 + tx) * 0.5 + 3, (38 + ty) * 0.5, tx, ty);
        ctx.stroke();
      }
      ctx.restore();
    };

    // Draw articulated, roaring, fiercely alive Golden Imperial Dragon head
    const drawDragonHead = (
      head: SpineNode,
      timeSec: number,
      roarAmount: number,
      s: number
    ) => {
      ctx.save();
      ctx.translate(head.x, head.y);
      ctx.rotate(head.angle + Math.PI / 2);
      ctx.scale(s, s);

      const jawOpen = 0.08 + roarAmount * 0.42;

      // Flowing fiery crimson/gold lion mane around the neck
      for (let i = 0; i < 11; i++) {
        const a = (i / 10) * Math.PI * 2;
        const wave = Math.sin(timeSec * 12 + i * 1.1) * 5.5;
        const mx = Math.cos(a) * 23;
        const my = Math.sin(a) * 16 + 8;
        ctx.beginPath();
        ctx.moveTo(mx * 0.55, my * 0.55);
        ctx.quadraticCurveTo(
          mx * 1.35 + wave,
          my * 1.35 + 10,
          mx * 1.55 + wave * 1.4,
          my * 1.6 + 18
        );
        ctx.strokeStyle = i % 2 === 0 ? '#facc15' : '#ef4444';
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // Crimson branching imperial horns
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        ctx.beginPath();
        ctx.moveTo(10, -4);
        ctx.quadraticCurveTo(22, -28, 32, -38);
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#991b1b';
        ctx.stroke();
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = '#fde047';
        ctx.stroke();

        // Antler tine branch
        ctx.beginPath();
        ctx.moveTo(20, -20);
        ctx.quadraticCurveTo(28, -22, 34, -14);
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = '#ef4444';
        ctx.stroke();
        ctx.restore();
      }

      // Lower jaw (drops open dynamically during roar!)
      ctx.save();
      ctx.translate(0, 6);
      ctx.rotate(jawOpen * 0.55);
      // Glowing mouth cavity during roar
      if (roarAmount > 0.12) {
        const mg = ctx.createRadialGradient(0, -4, 2, 0, -4, 18);
        mg.addColorStop(0, `rgba(255, 251, 235, ${0.95 * roarAmount})`);
        mg.addColorStop(0.55, `rgba(250, 204, 21, ${0.85 * roarAmount})`);
        mg.addColorStop(1, `rgba(220, 38, 38, ${0.7 * roarAmount})`);
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.ellipse(0, -6, 13, 12 * (0.4 + roarAmount), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.ellipse(0, -1, 13, 9, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#d97706';
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Upper skull & sculpted golden snout
      const skullGrad = ctx.createRadialGradient(0, -12, 4, 0, -4, 26);
      skullGrad.addColorStop(0, '#fef9c3');
      skullGrad.addColorStop(0.5, '#facc15');
      skullGrad.addColorStop(1, '#b45309');
      ctx.beginPath();
      ctx.ellipse(0, -6, 20, 17, 0, 0, Math.PI * 2);
      ctx.fillStyle = skullGrad;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#78350f';
      ctx.stroke();

      // Snout bridge
      ctx.beginPath();
      ctx.moveTo(-12, -10);
      ctx.quadraticCurveTo(0, -34, 12, -10);
      ctx.quadraticCurveTo(10, -2, 0, 1);
      ctx.quadraticCurveTo(-10, -2, -12, -10);
      ctx.closePath();
      ctx.fillStyle = skullGrad;
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Gleaming ivory upper fangs
      ctx.fillStyle = '#fffbeb';
      for (const fx of [-8, 8]) {
        ctx.beginPath();
        ctx.moveTo(fx - 2.4, -4);
        ctx.lineTo(fx, -4 + 6 + roarAmount * 4);
        ctx.lineTo(fx + 2.4, -4);
        ctx.closePath();
        ctx.fill();
      }

      // Snout flared nostrils emitting light mist
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.ellipse(-5.5, -20, 2.2, 1.6, -0.3, 0, Math.PI * 2);
      ctx.ellipse(5.5, -20, 2.2, 1.6, 0.3, 0, Math.PI * 2);
      ctx.fill();

      // Sculpted emerald brow ridges
      ctx.strokeStyle = '#059669';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-15, -8);
      ctx.quadraticCurveTo(-9, -15, -4, -11);
      ctx.moveTo(15, -8);
      ctx.quadraticCurveTo(9, -15, 4, -11);
      ctx.stroke();

      // Fierce glowing eyes with living blink
      const blinkWave = Math.sin(timeSec * 2.7);
      const eyeH = blinkWave > 0.96 ? 0.8 : 4.2;
      for (const ex of [-9.5, 9.5]) {
        ctx.fillStyle = 'rgba(52, 211, 153, 0.32)';
        ctx.beginPath();
        ctx.ellipse(ex, -7, 7.6, eyeH + 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.ellipse(ex, -7, 4.6, eyeH, 0, 0, Math.PI * 2);
        ctx.fill();
        if (eyeH > 1.5) {
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.ellipse(ex, -7, 2.2, eyeH * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(ex - 0.8, -8, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Flowing dynamic golden whiskers streaming behind the snout
      for (const side of [-1, 1] as const) {
        const w1 = Math.sin(timeSec * 10.5 + side * 0.9) * 10;
        const w2 = Math.cos(timeSec * 8.2 + side * 1.4) * 14;
        ctx.beginPath();
        ctx.moveTo(side * 10, -18);
        ctx.bezierCurveTo(
          side * 34,
          -20 + w1,
          side * 42,
          2 + w2,
          side * 58,
          26 + w1
        );
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = '#fef08a';
        ctx.stroke();
      }

      ctx.restore();
    };

    // Draw cute, alive BaseRocky puppy joyfully riding directly on the dragon's back!
    const drawRidingRockyDog = (
      seat: SpineNode,
      timeSec: number,
      s: number
    ) => {
      const bounce = Math.abs(Math.sin(timeSec * 7.2)) * -4.2;
      const earFlap = Math.sin(timeSec * 13.5) * 0.24;
      const pawWave = Math.sin(timeSec * 9.0) * 0.35;
      const tailWag = Math.sin(timeSec * 16.0) * 0.45;
      const scarfWave = Math.sin(timeSec * 11.0) * 11;

      ctx.save();
      ctx.translate(seat.x, seat.y + bounce);
      // Slight gentle banking aligned with dragon spine
      const lean = clamp((seat.angle + Math.PI / 2) * 0.45, -0.32, 0.32);
      ctx.rotate(lean);
      ctx.scale(s * 0.98, s * 0.98);

      // Flowing golden hero cape/scarf fluttering behind Rocky
      ctx.beginPath();
      ctx.moveTo(-12, 8);
      ctx.quadraticCurveTo(-30 + scarfWave * 0.5, 22, -20 + scarfWave, 46);
      ctx.lineTo(14 + scarfWave * 0.8, 42);
      ctx.quadraticCurveTo(24 + scarfWave * 0.3, 20, 12, 8);
      ctx.closePath();
      const capeGrad = ctx.createLinearGradient(0, 8, 0, 46);
      capeGrad.addColorStop(0, '#dc2626');
      capeGrad.addColorStop(1, '#f59e0b');
      ctx.fillStyle = capeGrad;
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Fluffy wagging tail
      ctx.save();
      ctx.translate(-15, 18);
      ctx.rotate(tailWag);
      ctx.beginPath();
      ctx.ellipse(-6, 0, 9, 5, -0.4, 0, Math.PI * 2);
      ctx.fillStyle = '#e5e7eb';
      ctx.fill();
      ctx.restore();

      // Emerald adventure vest torso
      ctx.beginPath();
      ctx.ellipse(0, 13, 15, 14, 0, 0, Math.PI * 2);
      const vestGrad = ctx.createLinearGradient(-15, 0, 15, 26);
      vestGrad.addColorStop(0, '#10b981');
      vestGrad.addColorStop(1, '#047857');
      ctx.fillStyle = vestGrad;
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Golden coin crest on vest
      ctx.beginPath();
      ctx.arc(0, 14, 4.6, 0, Math.PI * 2);
      ctx.fillStyle = '#facc15';
      ctx.fill();
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Left & Right joyful paws raised cheering!
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.translate(side * 14, 8);
        ctx.rotate(side * (-0.7 + pawWave * side));
        ctx.beginPath();
        ctx.ellipse(0, -10, 5.2, 10, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#f3f4f6';
        ctx.fill();
        ctx.strokeStyle = '#4b5563';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        // Pink paw pad
        ctx.beginPath();
        ctx.arc(0, -16, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = '#fda4af';
        ctx.fill();
        ctx.restore();
      }

      // Floppy puppy ears flapping in the wind
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.translate(side * 17, -14);
        ctx.rotate(side * (0.45 + earFlap));
        ctx.beginPath();
        ctx.ellipse(side * 5, 4, 11, 5.8, side * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = '#6b7280';
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(side * 5, 4, 6.5, 3, side * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = '#fecdd3';
        ctx.fill();
        ctx.restore();
      }

      // Cute husky-grey & white round puppy head
      ctx.beginPath();
      ctx.arc(0, -10, 19, 0, Math.PI * 2);
      ctx.fillStyle = '#6b7280';
      ctx.fill();

      // White fluffy face mask
      ctx.beginPath();
      ctx.ellipse(0, -5, 14.5, 13.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // Bright joyful eyes
      for (const ex of [-6.5, 6.5]) {
        ctx.fillStyle = '#1f2937';
        ctx.beginPath();
        ctx.arc(ex, -10, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(ex - 1.1, -11.3, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cute shiny nose & big laughing mouth
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.ellipse(0, -5.2, 3.4, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.arc(0, -1, 5, 0.1, Math.PI - 0.1);
      ctx.fill();
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.ellipse(0, 2.2, 2.8, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Signature Emerald Winged BaseRocky Cap!
      ctx.beginPath();
      ctx.ellipse(0, -23, 16, 10, 0, Math.PI, 0);
      ctx.closePath();
      const capGrad = ctx.createLinearGradient(0, -34, 0, -18);
      capGrad.addColorStop(0, '#34d399');
      capGrad.addColorStop(1, '#047857');
      ctx.fillStyle = capGrad;
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Cap brim
      ctx.beginPath();
      ctx.ellipse(0, -22.5, 17, 4.2, 0, 0, Math.PI);
      ctx.fillStyle = '#065f46';
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Mini white cap wings
      for (const side of [-1, 1] as const) {
        ctx.beginPath();
        ctx.moveTo(side * 14, -26);
        ctx.quadraticCurveTo(side * 24, -34, side * 26, -24);
        ctx.quadraticCurveTo(side * 20, -24, side * 14, -22);
        ctx.closePath();
        ctx.fillStyle = '#f8fafc';
        ctx.fill();
      }

      // Golden emblem badge on cap
      ctx.beginPath();
      ctx.arc(0, -28, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = '#fef08a';
      ctx.fill();

      ctx.restore();
    };

    const renderFrame = (now: number) => {
      if (!alive) return;
      const elapsed = now - startTs;
      const progress = clamp(elapsed / duration, 0, 1);
      const timeSec = elapsed / 1000;

      ctx.clearRect(0, 0, width, height);

      // Smooth full-screen golden-emerald ambient atmospheric glow
      const bgAlpha =
        progress < 0.14
          ? easeOutCubic(progress / 0.14)
          : progress > 0.82
          ? 1 - (progress - 0.82) / 0.18
          : 1;
      const ambient = ctx.createRadialGradient(
        width * 0.5,
        height * (0.62 - progress * 0.25),
        20,
        width * 0.5,
        height * (0.58 - progress * 0.22),
        width * 0.9
      );
      ambient.addColorStop(0, `rgba(250, 204, 21, ${(isBig ? 0.34 : 0.22) * bgAlpha})`);
      ambient.addColorStop(0.45, `rgba(16, 185, 129, ${(isBig ? 0.2 : 0.12) * bgAlpha})`);
      ambient.addColorStop(1, 'rgba(4, 35, 29, 0)');
      ctx.fillStyle = ambient;
      ctx.fillRect(0, 0, width, height);

      // Smooth curved flight path: sweeps in from bottom -> coils gracefully across center -> soars above top!
      let targetY: number;
      if (progress < 0.34) {
        const u = easeOutCubic(progress / 0.34);
        targetY = height + 80 - u * (height * 0.66 + 80);
      } else if (progress < 0.64) {
        const u = easeInOutSine((progress - 0.34) / 0.3);
        targetY = height * 0.34 + Math.sin(u * Math.PI * 2) * 26 - u * 44;
      } else {
        const u = easeInOutSine((progress - 0.64) / 0.36);
        targetY = height * 0.29 - u * (height * 0.58 + 260);
      }

      // Majestic serpentine horizontal S-slither
      const slitherAmp = width * 0.23 * (progress > 0.86 ? 0.6 : 1);
      const targetX =
        width * 0.5 +
        Math.sin(timeSec * 2.55) * slitherAmp +
        Math.cos(timeSec * 5.1) * 14;

      // Move head toward target smoothly with natural banking
      const prevHeadX = spine[0].x;
      const prevHeadY = spine[0].y;
      spine[0].x += (targetX - spine[0].x) * 0.2;
      spine[0].y += (targetY - spine[0].y) * 0.2;
      const headDx = spine[0].x - prevHeadX;
      const headDy = spine[0].y - prevHeadY;
      spine[0].angle = Math.atan2(headDy || -1, headDx);

      // Follow-the-leader articulated spine kinematics (real living snake/dragon wave!)
      for (let i = 1; i < SEGMENTS; i++) {
        const prev = spine[i - 1];
        const curr = spine[i];
        const dx = prev.x - curr.x;
        const dy = prev.y - curr.y;
        const ang = Math.atan2(dy, dx);
        // Add subtle live lateral ripple along the body
        const waveOffset = Math.sin(timeSec * 7.8 - i * 0.45) * 1.15;
        curr.x = prev.x - Math.cos(ang) * segLen + -Math.sin(ang) * waveOffset;
        curr.y = prev.y - Math.sin(ang) * segLen + Math.cos(ang) * waveOffset;
        curr.angle = ang;

        // Taper radius smoothly from muscular neck to slender tail
        const t = i / (SEGMENTS - 1);
        curr.radius =
          (18.5 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) * (1 - t * 0.78) + 4) *
          scaleFactor;
      }

      // Roar choreography: dragon opens jaw wide near center & on big Scatter!
      const roarAmount =
        progress > 0.28 && progress < 0.72
          ? Math.sin(((progress - 0.28) / 0.44) * Math.PI) * (isBig ? 1.0 : 0.72)
          : 0.08;

      // Emit golden & jade energy trail sparks from body, wings, and roaring jaw
      if (now - lastEmit > 42) {
        lastEmit = now;
        const tail = spine[SEGMENTS - 1];
        emitParticle({
          x: tail.x + (Math.random() - 0.5) * 18,
          y: tail.y + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 1.4,
          vy: 1.2 + Math.random() * 1.8,
          size: (2.5 + Math.random() * 4.5) * scaleFactor,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.5,
          hue: Math.random() > 0.35 ? 'gold' : 'jade',
          kind: 'spark'
        });

        // Wingtip stardust trail
        const sh = spine[5];
        const wingBeat = Math.cos(timeSec * 8.4) * 105 * scaleFactor;
        for (const side of [-1, 1] as const) {
          emitParticle({
            x: sh.x + side * (72 + Math.random() * 42) * scaleFactor,
            y: sh.y + wingBeat * 0.22 + (Math.random() - 0.5) * 24,
            vx: side * (0.6 + Math.random() * 1.0),
            vy: 0.9 + Math.random() * 1.9,
            size: (2 + Math.random() * 3.5) * scaleFactor,
            life: 0,
            maxLife: 0.45 + Math.random() * 0.4,
            hue: Math.random() > 0.45 ? 'gold' : 'white',
            kind: 'spark'
          });
        }
      }

      // Dramatic glowing breath embers bursting from roaring dragon mouth!
      if (roarAmount > 0.3 && now - lastRoarBurst > 42) {
        lastRoarBurst = now;
        const h = spine[0];
        const mx = h.x + Math.cos(h.angle) * 26 * scaleFactor;
        const my = h.y + Math.sin(h.angle) * 26 * scaleFactor;
        for (let k = 0; k < 2; k++) {
          const spread = (Math.random() - 0.5) * 0.85;
          const speed = 2.6 + Math.random() * 3.2;
          emitParticle({
            x: mx,
            y: my,
            vx: Math.cos(h.angle + spread) * speed,
            vy: Math.sin(h.angle + spread) * speed,
            size: (6 + Math.random() * 9) * scaleFactor,
            life: 0,
            maxLife: 0.55 + Math.random() * 0.3,
            hue: k === 0 ? 'ember' : 'jade',
            kind: 'smoke'
          });
        }
      }

      // Update & draw background particles behind dragon
      const dt = 0.016;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        const a = 1 - p.life / p.maxLife;
        p.x += p.vx;
        p.y += p.vy;

        const color =
          p.hue === 'gold'
            ? `rgba(253, 224, 71, ${a})`
            : p.hue === 'jade'
            ? `rgba(52, 211, 153, ${a * 0.9})`
            : p.hue === 'ember'
            ? `rgba(251, 146, 60, ${a * 0.88})`
            : `rgba(255, 251, 235, ${a})`;

        if (p.kind === 'smoke') {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 + (1 - a) * 1.4), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 1. Draw flapping wings behind upper torso
      const shoulder = spine[5];
      const flapPhase = timeSec * 8.4;
      drawWing(shoulder.x, shoulder.y, shoulder.angle, -1, flapPhase, scaleFactor);
      drawWing(shoulder.x, shoulder.y, shoulder.angle, 1, flapPhase, scaleFactor);

      // 2. Draw articulated dragon claws (front pair + rear pair)
      drawClawLeg(spine[6], -1, timeSec, scaleFactor);
      drawClawLeg(spine[6], 1, timeSec, scaleFactor);
      drawClawLeg(spine[16], -1, timeSec + 1.2, scaleFactor);
      drawClawLeg(spine[16], 1, timeSec + 1.2, scaleFactor);

      // 3. Draw glowing golden energy aura beneath the serpentine body
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(spine[0].x, spine[0].y);
      for (let i = 1; i < SEGMENTS; i++) ctx.lineTo(spine[i].x, spine[i].y);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.24)';
      ctx.lineWidth = 42 * scaleFactor;
      ctx.stroke();
      ctx.restore();

      // 4. Draw layered dragon body segments from TAIL -> HEAD (proper painter's depth!)
      for (let i = SEGMENTS - 1; i >= 1; i--) {
        const node = spine[i];
        const r = node.radius;

        ctx.save();
        ctx.translate(node.x, node.y);
        ctx.rotate(node.angle + Math.PI / 2);

        // Waving dorsal crimson-emerald spine fin along the back
        if (i % 2 === 0 && i < SEGMENTS - 2) {
          const finH = (9 + (i < 16 ? 5 : 2)) * scaleFactor;
          ctx.beginPath();
          ctx.moveTo(0, -r * 0.4);
          ctx.lineTo(-4.5 * scaleFactor, -r * 0.4 - finH);
          ctx.lineTo(4.5 * scaleFactor, -r * 0.4 - finH * 0.7);
          ctx.closePath();
          ctx.fillStyle = i % 4 === 0 ? '#dc2626' : '#10b981';
          ctx.fill();
        }

        // Rich shaded golden cylindrical scale segment
        const segGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.12, 0, 0, r * 1.15);
        segGrad.addColorStop(0, '#fef9c3');
        segGrad.addColorStop(0.45, '#facc15');
        segGrad.addColorStop(0.82, '#b45309');
        segGrad.addColorStop(1, '#78350f');

        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = segGrad;
        ctx.fill();

        // Overlapping emerald-jade flank scale chevrons
        if (i > 1 && i < SEGMENTS - 3) {
          ctx.strokeStyle = 'rgba(5, 150, 105, 0.78)';
          ctx.lineWidth = 2.0 * scaleFactor;
          ctx.beginPath();
          ctx.arc(0, r * 0.15, r * 0.76, Math.PI * 0.18, Math.PI * 0.82);
          ctx.stroke();
        }

        // Cream-gold ridged belly plate sheen
        ctx.fillStyle = 'rgba(255, 251, 235, 0.42)';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.35, r * 0.56, r * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      // Flaming feathered golden tail tip
      const tail = spine[SEGMENTS - 1];
      ctx.save();
      ctx.translate(tail.x, tail.y);
      ctx.rotate(tail.angle + Math.PI / 2);
      const tailFlick = Math.sin(timeSec * 14) * 5;
      ctx.beginPath();
      ctx.moveTo(0, -4 * scaleFactor);
      ctx.quadraticCurveTo(14 * scaleFactor, 16 * scaleFactor, tailFlick, 38 * scaleFactor);
      ctx.quadraticCurveTo(-14 * scaleFactor, 16 * scaleFactor, 0, -4 * scaleFactor);
      const tfg = ctx.createLinearGradient(0, -4, 0, 38 * scaleFactor);
      tfg.addColorStop(0, '#f59e0b');
      tfg.addColorStop(0.55, '#fef08a');
      tfg.addColorStop(1, '#34d399');
      ctx.fillStyle = tfg;
      ctx.fill();
      ctx.restore();

      // 5. Draw BaseRocky Dog joyfully riding right on top of the dragon's back!
      drawRidingRockyDog(spine[7], timeSec, scaleFactor);

      // 6. Draw articulated roaring Dragon Head last (always crisp in front!)
      drawDragonHead(spine[0], timeSec, roarAmount, scaleFactor);

      if (progress < 1) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    const onResize = () => {
      const next = resize();
      if (next) {
        width = next.w;
        height = next.h;
      }
    };
    window.addEventListener('resize', onResize);
    rafId = requestAnimationFrame(renderFrame);

    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [triggerKey]);

  if (triggerKey <= 0 || scatterCount <= 0) return null;

  const isFullTrigger = scatterCount >= 3;
  const bannerText = isFullTrigger
    ? isId
      ? `${scatterCount} SCATTER 胡 · FREE SPINS!`
      : `${scatterCount} 胡 SCATTERS · FREE SPINS!`
    : scatterCount === 2
    ? isId
      ? '2 SCATTER 胡 · 1 LAGI!'
      : '2 胡 SCATTERS · 1 MORE!'
    : isId
    ? 'SCATTER 胡!'
    : '胡 SCATTER!';

  return (
    <div
      key={triggerKey}
      aria-hidden="true"
      className="absolute inset-0 z-40 pointer-events-none overflow-hidden"
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
      <div className="absolute inset-x-0 bottom-[22%] flex justify-center animate-mj-ascend-ribbon">
        <div
          className={`px-5 py-1.5 rounded-full border-2 border-[#fef08a] shadow-[0_0_28px_rgba(250,204,21,0.85)] ${
            isFullTrigger
              ? 'bg-gradient-to-r from-[#7f1d1d] via-[#dc2626] to-[#7f1d1d]'
              : 'bg-gradient-to-r from-[#064e3b] via-[#b91c1c] to-[#064e3b]'
          }`}
        >
          <span className="font-poster-display text-lg font-black tracking-wider text-[#fef9c3] uppercase drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
            {bannerText}
          </span>
        </div>
      </div>
    </div>
  );
};

// Continuous living Golden Guardian Dragon smoothly gliding in a figure-8 orbit on the Loading Screen!
export const MahjongAmbientDragonCanvas: React.FC = React.memo(() => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let alive = true;

    const resize = () => {
      const p = canvas.parentElement;
      if (!p) return { w: 390, h: 760 };
      const w = Math.max(1, p.clientWidth);
      const h = Math.max(1, p.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    };

    let { w: width, h: height } = resize();
    const count = 24;
    const segLen = 9.5;
    const nodes: { x: number; y: number; a: number; r: number }[] = Array.from(
      { length: count },
      (_, i) => ({
        x: width * 0.5 - i * segLen,
        y: height * 0.25,
        a: 0,
        r: 10
      })
    );
    const wisps: { x: number; y: number; vy: number; vx: number; s: number; l: number; m: number; gold: boolean }[] = [];
    let lastEmit = 0;
    const startTs = performance.now();

    const frame = (now: number) => {
      if (!alive) return;
      const t = (now - startTs) / 1000;
      ctx.clearRect(0, 0, width, height);

      // Graceful figure-8 flight path across the upper sky behind the title
      const tx = width * 0.5 + Math.sin(t * 0.92) * width * 0.34;
      const ty = height * 0.24 + Math.sin(t * 1.84) * height * 0.085;

      const prevX = nodes[0].x;
      const prevY = nodes[0].y;
      nodes[0].x += (tx - nodes[0].x) * 0.14;
      nodes[0].y += (ty - nodes[0].y) * 0.14;
      nodes[0].a = Math.atan2(nodes[0].y - prevY, nodes[0].x - prevX);

      for (let i = 1; i < count; i++) {
        const p = nodes[i - 1];
        const c = nodes[i];
        const ang = Math.atan2(p.y - c.y, p.x - c.x);
        const ripple = Math.sin(t * 6.4 - i * 0.5) * 0.9;
        c.x = p.x - Math.cos(ang) * segLen - Math.sin(ang) * ripple;
        c.y = p.y - Math.sin(ang) * segLen + Math.cos(ang) * ripple;
        c.a = ang;
        const u = i / (count - 1);
        c.r = 10.5 * (1 - u * 0.72) + 2.2;
      }

      if (now - lastEmit > 72 && wisps.length < 36) {
        lastEmit = now;
        const tail = nodes[count - 1];
        wisps.push({
          x: tail.x,
          y: tail.y,
          vx: (Math.random() - 0.5) * 0.7,
          vy: -0.6 - Math.random() * 0.8,
          s: 1.8 + Math.random() * 2.8,
          l: 0,
          m: 0.7 + Math.random() * 0.6,
          gold: Math.random() > 0.35
        });
      }

      for (let i = wisps.length - 1; i >= 0; i--) {
        const sp = wisps[i];
        sp.l += 0.016;
        if (sp.l >= sp.m) {
          wisps.splice(i, 1);
          continue;
        }
        sp.x += sp.vx;
        sp.y += sp.vy;
        const alpha = 1 - sp.l / sp.m;
        ctx.fillStyle = sp.gold
          ? `rgba(254, 240, 138, ${alpha * 0.85})`
          : `rgba(52, 211, 153, ${alpha * 0.75})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.s * alpha, 0, Math.PI * 2);
        ctx.fill();
      }

      // Outer golden halo stroke
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(nodes[0].x, nodes[0].y);
      for (let i = 1; i < count; i++) ctx.lineTo(nodes[i].x, nodes[i].y);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.lineWidth = 22;
      ctx.stroke();
      ctx.restore();

      // Articulated gliding wings on shoulder segment
      const sh = nodes[4];
      const flap = Math.sin(t * 7.2) * 0.5;
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.a + Math.PI / 2);
        ctx.scale(side, 1);
        ctx.rotate(-flap);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(22, -16, 48, -6);
        ctx.quadraticCurveTo(32, 10, 16, 18);
        ctx.closePath();
        ctx.fillStyle = 'rgba(250, 204, 21, 0.65)';
        ctx.fill();
        ctx.strokeStyle = '#fef9c3';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }

      // Shaded golden body segments
      for (let i = count - 1; i >= 1; i--) {
        const n = nodes[i];
        const g = ctx.createRadialGradient(-1, -1, 0.5, 0, 0, n.r);
        ctx.save();
        ctx.translate(n.x, n.y);
        g.addColorStop(0, '#fef9c3');
        g.addColorStop(0.55, '#facc15');
        g.addColorStop(1, '#b45309');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, n.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Sculpted glowing head with horns & whiskers
      const h = nodes[0];
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.a + Math.PI / 2);
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(0, -2, 11, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Horns
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, -6);
      ctx.lineTo(-13, -19);
      ctx.moveTo(6, -6);
      ctx.lineTo(13, -19);
      ctx.stroke();
      // Glowing emerald eyes
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(-4.5, -3, 2, 0, Math.PI * 2);
      ctx.arc(4.5, -3, 2, 0, Math.PI * 2);
      ctx.fill();
      // Flowing whiskers
      const ww = Math.sin(t * 9) * 5;
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-7, -6);
      ctx.quadraticCurveTo(-20, -2 + ww, -28, 12);
      ctx.moveTo(7, -6);
      ctx.quadraticCurveTo(20, -2 - ww, 28, 12);
      ctx.stroke();
      ctx.restore();

      rafId = requestAnimationFrame(frame);
    };

    const onResize = () => {
      const n = resize();
      width = n.w;
      height = n.h;
    };
    window.addEventListener('resize', onResize);
    rafId = requestAnimationFrame(frame);
    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none opacity-90"
    />
  );
});

MahjongAmbientDragonCanvas.displayName = 'MahjongAmbientDragonCanvas';

