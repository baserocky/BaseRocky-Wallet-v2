import confetti from 'canvas-confetti';

// Create a safe, workerless confetti cannon that runs directly on the main thread DOM
// This completely avoids the OffscreenCanvas worker bug where canvas.getBoundingClientRect is undefined
let safeCannon: confetti.CreateTypes | null = null;

try {
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    safeCannon = confetti.create(undefined, {
      useWorker: false,
      resize: true
    });
  }
} catch (e) {
  console.warn('[Confetti] Failed to create local cannon, falling back to direct call:', e);
}

export function safeConfetti(options?: confetti.Options): Promise<null> | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }

  try {
    if (safeCannon) {
      return safeCannon(options);
    } else {
      return confetti(options);
    }
  } catch (err) {
    console.warn('[Confetti] Suppressed error during confetti trigger:', err);
    return Promise.resolve(null);
  }
}

safeConfetti.reset = function () {
  try {
    if (safeCannon && typeof safeCannon.reset === 'function') {
      safeCannon.reset();
    } else if (typeof confetti.reset === 'function') {
      confetti.reset();
    }
  } catch {}
};

safeConfetti.create = function (canvas?: HTMLCanvasElement, opts?: confetti.GlobalOptions) {
  try {
    return confetti.create(canvas, { ...opts, useWorker: false });
  } catch (err) {
    console.warn('[Confetti] Error in custom create:', err);
    return safeConfetti as any;
  }
};

export default safeConfetti;
