'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, ArrowRight, X } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';

const REMINDER_INTERVAL_MS = 60_000;
const POLL_TICKS = 4;

interface PendingMini {
  id: string;
  reference: string;
  guestName: string;
  roomLabel: string;
  totalAmount: number;
}

function createTenSecondChimeUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const sampleRate = 22050;
  const durationSec = 10;
  const numSamples = sampleRate * durationSec;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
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

  const spacing = 1.25;
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const lt = t % spacing;
    let s = 0;
    if (lt >= 0 && lt < 0.48) {
      const env = Math.min(1, lt / 0.015) * Math.exp(-lt * 7.5);
      s += env * (0.55 * Math.sin(2 * Math.PI * 880 * lt) + 0.18 * Math.sin(2 * Math.PI * 1760 * lt));
    }
    if (lt >= 0.2 && lt < 0.95) {
      const dt = lt - 0.2;
      const env = Math.min(1, dt / 0.015) * Math.exp(-dt * 5.2);
      s += env * (0.6 * Math.sin(2 * Math.PI * 1174.66 * dt) + 0.18 * Math.sin(2 * Math.PI * 2349.32 * dt));
    }
    const clamped = Math.max(-0.95, Math.min(0.95, s));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }

  return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
}

function createWorker(): { worker: Worker; url: string } | null {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') return null;
  try {
    const blob = new Blob(['setInterval(function(){ postMessage("t"); }, 1000);'], {
      type: 'application/javascript',
    });
    const url = URL.createObjectURL(blob);
    return { worker: new Worker(url), url };
  } catch {
    return null;
  }
}

/**
 * Mounted in the root layout so signed-in Room Staff / Admin users STILL hear
 * the 10-second chime + 1-minute reminders and see a floating popup even when
 * they navigate to /admin, /stock-staff, /, or any other page on the site.
 * Automatically stays quiet while on /room-staff (where RoomReservationAlert handles UI & sound).
 */
export function GlobalStaffAlertWatcher() {
  const pathname = usePathname() || '/';
  const isOnRoomStaffPage = pathname.startsWith('/room-staff');

  const [isStaffSession, setIsStaffSession] = useState(false);
  const [pending, setPending] = useState<PendingMini[]>([]);
  const [isRinging, setIsRinging] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const seenRefsRef = useRef<Set<string>>(new Set());
  const pendingRef = useRef<PendingMini[]>([]);
  const nextReminderAtRef = useRef<number | null>(null);
  const tickRef = useRef(0);
  const isOnRoomStaffRef = useRef(isOnRoomStaffPage);

  useEffect(() => {
    isOnRoomStaffRef.current = isOnRoomStaffPage;
    if (isOnRoomStaffPage && audioRef.current) {
      audioRef.current.pause();
      setIsRinging(false);
    }
  }, [isOnRoomStaffPage]);

  // Only activate for signed-in Room Staff or Admin browsers (never rings for guests)
  useEffect(() => {
    let active = true;
    fetch('/api/portal-auth/session?portal=room_staff', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (active) setIsStaffSession(Boolean(d.authenticated));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  // Prepare 10-second chime audio
  useEffect(() => {
    if (!isStaffSession) return;
    const url = createTenSecondChimeUrl();
    if (!url) return;
    const audio = new Audio(url);
    audio.preload = 'auto';
    audio.volume = 1.0;
    audio.addEventListener('ended', () => setIsRinging(false));
    audioRef.current = audio;

    // Unlock audio silently on first click anywhere in the app
    const unlock = () => {
      if (!audioRef.current) return;
      const prevVol = audioRef.current.volume;
      audioRef.current.volume = 0;
      audioRef.current
        .play()
        .then(() => {
          audioRef.current?.pause();
          if (audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.volume = prevVol;
          }
        })
        .catch(() => {
          if (audioRef.current) audioRef.current.volume = prevVol;
        });
    };
    window.addEventListener('pointerdown', unlock, { passive: true, once: true });

    return () => {
      window.removeEventListener('pointerdown', unlock);
      audio.pause();
      audio.src = '';
      audioRef.current = null;
      URL.revokeObjectURL(url);
    };
  }, [isStaffSession]);

  const stopRing = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      try {
        audioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
    }
    setIsRinging(false);
  }, []);

  const ringTenSeconds = useCallback((item?: PendingMini, count?: number, isReminder = false) => {
    if (isOnRoomStaffRef.current) return;
    const audio = audioRef.current;
    if (audio) {
      try {
        audio.pause();
        audio.currentTime = 0;
        audio
          .play()
          .then(() => setIsRinging(true))
          .catch(() => setIsRinging(true));
      } catch {
        setIsRinging(true);
      }
    }

    if (
      item &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        const n = new Notification(
          `${isReminder ? 'Reminder: ' : ''}${count || 1} Pending Room Reservation — Paramount Place`,
          {
            body: `${item.guestName} (${item.reference}) · ${item.roomLabel} · ${formatCurrency(item.totalAmount)}`,
            icon: '/logo.jpg',
            tag: 'paramount-global-staff-alert',
            renotify: true,
            requireInteraction: true,
          } as NotificationOptions
        );
        n.onclick = () => {
          window.focus();
          window.location.href = '/room-staff';
          n.close();
        };
      } catch {
        // ignore
      }
    }
  }, []);

  const pollPending = useCallback(async () => {
    if (!isStaffSession || isOnRoomStaffRef.current) return;
    try {
      const res = await fetch('/api/bookings/pending', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { pending?: Array<any> };
      const list: PendingMini[] = (data.pending || []).map((b) => ({
        id: b.id,
        reference: String(b.reference || b.id).toUpperCase(),
        guestName: b.guestName,
        roomLabel: b.roomNumber ? `Room ${b.roomNumber} · ${b.roomTypeName || 'Suite'}` : b.roomTypeName || 'Suite',
        totalAmount: b.totalPrice,
      }));

      pendingRef.current = list;
      setPending(list);

      if (list.length === 0) {
        stopRing();
        nextReminderAtRef.current = null;
        return;
      }

      let newest: PendingMini | undefined;
      for (const item of list) {
        if (!seenRefsRef.current.has(item.reference)) {
          seenRefsRef.current.add(item.reference);
          if (!newest) newest = item;
        }
      }

      if (newest) {
        nextReminderAtRef.current = Date.now() + REMINDER_INTERVAL_MS;
        ringTenSeconds(newest, list.length, false);
      }
    } catch {
      // ignore
    }
  }, [isStaffSession, ringTenSeconds, stopRing]);

  useEffect(() => {
    if (!isStaffSession) return;
    void pollPending();

    let bc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel('paramount-new-booking');
        bc.onmessage = () => void pollPending();
      }
    } catch {
      // ignore
    }

    const onTick = () => {
      tickRef.current += 1;
      if (tickRef.current % POLL_TICKS === 0) {
        void pollPending();
      }
      if (!isOnRoomStaffRef.current && pendingRef.current.length > 0) {
        if (!nextReminderAtRef.current) {
          nextReminderAtRef.current = Date.now() + REMINDER_INTERVAL_MS;
        }
        if (Date.now() >= nextReminderAtRef.current) {
          nextReminderAtRef.current = Date.now() + REMINDER_INTERVAL_MS;
          ringTenSeconds(pendingRef.current[0], pendingRef.current.length, true);
        }
      }
    };

    const workerBundle = createWorker();
    if (workerBundle) {
      workerBundle.worker.onmessage = onTick;
      return () => {
        workerBundle.worker.terminate();
        URL.revokeObjectURL(workerBundle.url);
        if (bc) bc.close();
      };
    }

    const fallback = setInterval(onTick, 1000);
    return () => {
      clearInterval(fallback);
      if (bc) bc.close();
    };
  }, [isStaffSession, pollPending, ringTenSeconds]);

  if (!isStaffSession || isOnRoomStaffPage || pending.length === 0) {
    return null;
  }

  const first = pending[0];

  return (
    <div className="fixed bottom-4 right-4 z-50 max-w-sm w-[calc(100vw-2rem)] bg-[#1E293B] text-white rounded-2xl border-2 border-[#D4AF37] shadow-2xl p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#D4AF37] text-[#1E293B] flex items-center justify-center shrink-0">
            <Bell className={`w-5 h-5 ${isRinging ? 'animate-bounce' : ''}`} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#E5C158]">
              {pending.length} New Room {pending.length === 1 ? 'Reservation' : 'Reservations'}
            </p>
            <p className="text-sm font-bold text-white leading-tight">
              {first.guestName} · {first.reference}
            </p>
          </div>
        </div>

        {isRinging && (
          <button
            type="button"
            onClick={stopRing}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title="Silence ring"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <p className="text-xs text-[#CBD5E1]">
        {first.roomLabel} &middot;{' '}
        <strong className="text-[#E5C158]">{formatCurrency(first.totalAmount)}</strong> awaiting
        transfer verification.
      </p>

      <div className="flex items-center gap-2">
        <Link
          href="/room-staff"
          onClick={stopRing}
          className="flex-1 min-h-[40px] px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#1E293B] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors"
        >
          <span>Open Room Staff</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
        {isRinging && (
          <button
            type="button"
            onClick={stopRing}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
          >
            Mute
          </button>
        )}
      </div>
    </div>
  );
}
