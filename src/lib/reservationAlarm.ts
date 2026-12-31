'use client';

export const RING_DURATION_SEC = 10;

function buildPcmWavBlobUrl(
  durationSec: number,
  sampleRate: number,
  sampleFn: (t: number, i: number) => number
): string | null {
  if (typeof window === 'undefined') return null;

  const numSamples = sampleRate * durationSec;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const clamped = Math.max(-0.95, Math.min(0.95, sampleFn(t, i)));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}

function createTenSecondChimeWavUrl(): string | null {
  const chimeSpacing = 1.25;
  return buildPcmWavBlobUrl(RING_DURATION_SEC, 22050, (t) => {
    const localT = t % chimeSpacing;
    let sample = 0;

    if (localT >= 0 && localT < 0.48) {
      const env = Math.min(1, localT / 0.015) * Math.exp(-localT * 7.5);
      sample +=
        env *
        (0.55 * Math.sin(2 * Math.PI * 880 * localT) +
          0.18 * Math.sin(2 * Math.PI * 1760 * localT));
    }

    if (localT >= 0.2 && localT < 0.95) {
      const dt = localT - 0.2;
      const env = Math.min(1, dt / 0.015) * Math.exp(-dt * 5.2);
      sample +=
        env *
        (0.6 * Math.sin(2 * Math.PI * 1174.66 * dt) +
          0.18 * Math.sin(2 * Math.PI * 2349.32 * dt));
    }

    return sample;
  });
}

function createSilentKeepAliveWavUrl(): string | null {
  return buildPcmWavBlobUrl(2, 8000, (_t, i) => (i % 2 === 0 ? 1 / 32767 : -1 / 32767));
}

function isMobileOrStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  const ua = navigator.userAgent || '';
  const isMobile = /android|iphone|ipad|ipod|mobile/i.test(ua);
  return standalone || isMobile;
}

function clearMediaSessionState() {
  if (typeof navigator === 'undefined') return;
  try {
    if ('mediaSession' in navigator && navigator.mediaSession) {
      navigator.mediaSession.playbackState = 'none';
      navigator.mediaSession.metadata = null;
    }
  } catch {
    // ignore unsupported MediaSession properties
  }
}

export interface ReservationAlarmEngine {
  unlock: () => Promise<boolean>;
  playTenSeconds: () => Promise<boolean>;
  stop: () => void;
  dispose: () => void;
}

/**
 * Dual-engine 10-second reception bell alarm:
 * 1. Pre-rendered WAV <audio> (+ optional near-silent keep-alive <audio> ONLY on desktop reception tabs,
 *    disabled on Admin and all mobile/Home Screen PWAs so the OS never shows a "0:02 audio playing" media widget)
 * 2. Automatic Web Audio API oscillator fallback if <audio> playback fails or is blocked
 */
export function createReservationAlarmEngine(callbacks: {
  onUnlockChange?: (unlocked: boolean) => void;
  onRingingChange?: (ringing: boolean) => void;
  enableKeepAlive?: boolean;
}): ReservationAlarmEngine {
  const shouldKeepAlive =
    callbacks.enableKeepAlive !== undefined
      ? callbacks.enableKeepAlive && !isMobileOrStandalonePwa()
      : !isMobileOrStandalonePwa();

  const chimeUrl = createTenSecondChimeWavUrl();
  const keepAliveUrl = shouldKeepAlive ? createSilentKeepAliveWavUrl() : null;
  const urls = [chimeUrl, keepAliveUrl].filter(Boolean) as string[];

  let chimeAudio: HTMLAudioElement | null = null;
  let keepAliveAudio: HTMLAudioElement | null = null;
  let audioCtx: AudioContext | null = null;
  let webAudioNodes: Array<{ stop?: () => void; disconnect?: () => void }> = [];
  let webAudioEndTimer: number | null = null;
  let unlocked = false;

  if (chimeUrl && typeof Audio !== 'undefined') {
    chimeAudio = new Audio(chimeUrl);
    chimeAudio.preload = 'auto';
    chimeAudio.volume = 1.0;
    chimeAudio.addEventListener('ended', () => {
      callbacks.onRingingChange?.(false);
      if (!shouldKeepAlive) {
        clearMediaSessionState();
      }
    });
  }

  if (keepAliveUrl && typeof Audio !== 'undefined') {
    keepAliveAudio = new Audio(keepAliveUrl);
    keepAliveAudio.preload = 'auto';
    keepAliveAudio.loop = true;
    keepAliveAudio.volume = 0.01;
  }

  const getAudioContext = (): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (audioCtx && audioCtx.state !== 'closed') return audioCtx;
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
      return audioCtx;
    } catch {
      return null;
    }
  };

  const stopWebAudio = () => {
    if (webAudioEndTimer !== null) {
      window.clearTimeout(webAudioEndTimer);
      webAudioEndTimer = null;
    }
    for (const node of webAudioNodes) {
      try {
        node.stop?.();
      } catch {
        // already stopped
      }
      try {
        node.disconnect?.();
      } catch {
        // ignore
      }
    }
    webAudioNodes = [];
  };

  const playWebAudioChime = async (): Promise<boolean> => {
    const ctx = getAudioContext();
    if (!ctx) return false;
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (ctx.state !== 'running') return false;

      stopWebAudio();
      const now = ctx.currentTime + 0.02;
      const chimes = 8; // 8 * 1.25s = 10s

      for (let i = 0; i < chimes; i++) {
        const start = now + i * 1.25;

        // Tone 1: 880 Hz (A5)
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(880, start);
        gain1.gain.setValueAtTime(0.0001, start);
        gain1.gain.linearRampToValueAtTime(0.35, start + 0.02);
        gain1.gain.exponentialRampToValueAtTime(0.0001, start + 0.48);
        osc1.connect(gain1);
        gain1.connect(ctx.destination);
        osc1.start(start);
        osc1.stop(start + 0.5);
        webAudioNodes.push(osc1, gain1);

        // Tone 2: 1174.66 Hz (D6)
        const start2 = start + 0.2;
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(1174.66, start2);
        gain2.gain.setValueAtTime(0.0001, start2);
        gain2.gain.linearRampToValueAtTime(0.38, start2 + 0.02);
        gain2.gain.exponentialRampToValueAtTime(0.0001, start2 + 0.85);
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.start(start2);
        osc2.stop(start2 + 0.9);
        webAudioNodes.push(osc2, gain2);
      }

      unlocked = true;
      callbacks.onUnlockChange?.(true);
      callbacks.onRingingChange?.(true);

      webAudioEndTimer = window.setTimeout(() => {
        stopWebAudio();
        callbacks.onRingingChange?.(false);
      }, RING_DURATION_SEC * 1000 + 100);

      return true;
    } catch {
      return false;
    }
  };

  const unlock = async (): Promise<boolean> => {
    let ok = false;

    if (keepAliveAudio) {
      try {
        if (keepAliveAudio.paused) {
          await keepAliveAudio.play();
        }
        ok = true;
      } catch {
        // Try AudioContext below
      }
    }

    const ctx = getAudioContext();
    if (ctx) {
      try {
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
        if (ctx.state === 'running') {
          ok = true;
        }
      } catch {
        // ignore
      }
    }

    if (ok && !unlocked) {
      unlocked = true;
      callbacks.onUnlockChange?.(true);
    }
    return ok;
  };

  const stop = () => {
    if (chimeAudio) {
      try {
        chimeAudio.pause();
        chimeAudio.currentTime = 0;
      } catch {
        // ignore
      }
    }
    stopWebAudio();
    if (!shouldKeepAlive) {
      clearMediaSessionState();
    }
    callbacks.onRingingChange?.(false);
  };

  const playTenSeconds = async (): Promise<boolean> => {
    // Keep desktop background reception tab alive only when keep-alive is enabled
    if (keepAliveAudio && keepAliveAudio.paused) {
      keepAliveAudio.play().catch(() => {});
    }

    // Prefer Web Audio API when keep-alive is off (Admin / mobile PWA) to avoid OS media-player cards
    if (!shouldKeepAlive) {
      const playedWeb = await playWebAudioChime();
      if (playedWeb) return true;
    }

    // Primary for desktop reception (or fallback): WAV <audio>
    if (chimeAudio) {
      try {
        stopWebAudio();
        chimeAudio.pause();
        chimeAudio.currentTime = 0;
        await chimeAudio.play();
        unlocked = true;
        callbacks.onUnlockChange?.(true);
        callbacks.onRingingChange?.(true);
        return true;
      } catch {
        // Fall back to Web Audio API immediately
      }
    }

    // Fallback: Web Audio API synthesizer
    const playedWeb = await playWebAudioChime();
    if (playedWeb) return true;

    return false;
  };

  const dispose = () => {
    stop();
    if (chimeAudio) {
      chimeAudio.pause();
      chimeAudio.src = '';
      chimeAudio = null;
    }
    if (keepAliveAudio) {
      keepAliveAudio.pause();
      keepAliveAudio.src = '';
      keepAliveAudio = null;
    }
    if (audioCtx && audioCtx.state !== 'closed') {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    for (const u of urls) {
      URL.revokeObjectURL(u);
    }
  };

  return { unlock, playTenSeconds, stop, dispose };
}
