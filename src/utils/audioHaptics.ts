let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => undefined);
  }
  return sharedAudioCtx;
}

export function triggerHaptic(pattern: number | number[] = 80): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore on browsers that block vibrate
  }
}

export function playTone(freq = 880, durationMs = 160, type: OscillatorType = 'sine', gainVal = 0.18): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
  } catch {
    // Audio blocked prior to user gesture
  }
}

export function playRestFinishedBell(): void {
  triggerHaptic([260, 100, 260, 100, 380]);
  playTone(784, 150, 'triangle', 0.24);
  setTimeout(() => playTone(1046.5, 180, 'triangle', 0.26), 170);
  setTimeout(() => playTone(1318.5, 320, 'triangle', 0.28), 360);
}

export function playHiitTick(): void {
  triggerHaptic(40);
  playTone(660, 90, 'sine', 0.14);
}

export function playHiitWorkStart(): void {
  triggerHaptic([300, 90, 300]);
  playTone(523.25, 130, 'sawtooth', 0.2);
  setTimeout(() => playTone(783.99, 280, 'sawtooth', 0.24), 140);
}

export function playHiitRestStart(): void {
  triggerHaptic([180, 90, 180]);
  playTone(659.25, 150, 'sine', 0.2);
  setTimeout(() => playTone(523.25, 240, 'sine', 0.2), 160);
}

export function playPrFanfare(): void {
  triggerHaptic([120, 60, 120, 60, 280]);
  playTone(587.33, 120, 'triangle', 0.2);
  setTimeout(() => playTone(880, 120, 'triangle', 0.22), 130);
  setTimeout(() => playTone(1174.66, 280, 'triangle', 0.25), 260);
}

interface WakeLockSentinelLike {
  release: () => Promise<void>;
  released?: boolean;
}

let activeWakeLock: WakeLockSentinelLike | null = null;

export async function setScreenWakeLock(enable: boolean): Promise<boolean> {
  try {
    const nav = navigator as unknown as {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    if (!nav.wakeLock) return false;
    if (enable) {
      if (!activeWakeLock || activeWakeLock.released) {
        activeWakeLock = await nav.wakeLock.request('screen');
      }
      return true;
    } else {
      if (activeWakeLock) {
        await activeWakeLock.release();
        activeWakeLock = null;
      }
      return false;
    }
  } catch {
    return false;
  }
}
