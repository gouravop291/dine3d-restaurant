let sharedAudioCtx: AudioContext | null = null;
let readyIntervalId: number | null = null;

function getAudioContext(): AudioContext | null {
  try {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/**
 * Unlocks Web Audio on a user gesture (e.g., tapping "Place Order")
 * so later ready chimes can play reliably on mobile browsers.
 */
export function unlockAudio(): boolean {
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
    return true;
  } catch {
    return false;
  }
}

function playTone(
  freq: number,
  durationSec: number,
  startOffsetSec = 0,
  volume = 0.14,
  type: OscillatorType = 'sine'
): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const now = ctx.currentTime + startOffsetSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Graceful silence if blocked or unsupported
  }
}

/** Pleasant double-chime for Order Ready */
export function playReadyChime(): void {
  playTone(659.25, 0.24, 0, 0.18, 'triangle'); // E5
  playTone(987.77, 0.34, 0.18, 0.2, 'triangle'); // B5
  playTone(1318.5, 0.42, 0.42, 0.16, 'sine'); // E6
}

/** Repeating buzz chime + vibration while ready modal is active */
export function startReadyBuzzLoop(soundEnabled: boolean): void {
  stopReadyBuzzLoop();
  const triggerOnce = () => {
    if (soundEnabled) {
      playReadyChime();
    }
    triggerVibration([300, 150, 300, 150, 500]);
  };
  triggerOnce();
  try {
    readyIntervalId = window.setInterval(triggerOnce, 3200);
  } catch {
    readyIntervalId = null;
  }
}

export function stopReadyBuzzLoop(): void {
  try {
    if (readyIntervalId !== null) {
      window.clearInterval(readyIntervalId);
      readyIntervalId = null;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(0);
    }
  } catch {
    // Ignore
  }
}

export function triggerVibration(pattern: number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration API
  }
}

/** Subtle alert chime for cashier on incoming order */
export function playCashierNewOrderChime(): void {
  playTone(523.25, 0.18, 0, 0.14, 'sine'); // C5
  playTone(783.99, 0.28, 0.14, 0.16, 'sine'); // G5
}

/** Short EDC terminal beep */
export function playTerminalBeep(kind: 'wake' | 'approve' | 'decline'): void {
  if (kind === 'wake') {
    playTone(1046.5, 0.1, 0, 0.12, 'square');
    playTone(1318.5, 0.14, 0.12, 0.12, 'square');
  } else if (kind === 'approve') {
    playTone(783.99, 0.12, 0, 0.14, 'triangle');
    playTone(1046.5, 0.14, 0.12, 0.16, 'triangle');
    playTone(1567.98, 0.28, 0.26, 0.14, 'sine');
  } else {
    playTone(293.66, 0.18, 0, 0.16, 'sawtooth');
    playTone(220.0, 0.26, 0.2, 0.16, 'sawtooth');
  }
}

/** Soft ceramic tap when a 3D physics layer/garnish lands */
export function playPhysicsTap(velocity = 1): void {
  const clamped = Math.min(Math.max(velocity, 0.2), 1.5);
  const vol = Math.min(0.065, 0.02 + clamped * 0.025);
  const freq = 210 + clamped * 90;
  playTone(freq, 0.055, 0, vol, 'sine');
}

export function playSnoozeTick(): void {
  playTone(440, 0.08, 0, 0.08, 'sine');
}

export function showBrowserNotification(title: string, body: string): void {
  try {
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      new Notification(title, {
        body,
        tag: 'dine3d-ready-alert',
      });
    }
  } catch {
    // Graceful fallback
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  try {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    if (Notification.permission === 'granted') return 'granted';
    if (Notification.permission === 'denied') return 'denied';
    return await Notification.requestPermission();
  } catch {
    return 'unsupported';
  }
}
