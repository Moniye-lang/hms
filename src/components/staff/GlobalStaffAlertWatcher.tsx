'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, ArrowRight, X, CheckCircle2, Loader2 } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';

const REMINDER_INTERVAL_MS = 60_000;
const POLL_TICKS = 4;
const ADMIN_ESCALATION_MS = 24 * 60 * 60 * 1000;
const DISMISSED_STORAGE_KEY = 'paramount_dismissed_booking_popups_v1';

type ActivePortal = 'admin' | 'room_staff' | 'stock_staff' | null;

interface PendingMini {
  id: string;
  reference: string;
  guestName: string;
  roomLabel: string;
  totalAmount: number;
  createdAt?: string;
  unattendedHours?: number;
}

function loadDismissedRefs(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = sessionStorage.getItem(DISMISSED_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) {
      return new Set(parsed.map((x) => String(x).toUpperCase()));
    }
  } catch {
    // ignore
  }
  return new Set();
}

function saveDismissedRefs(refs: Set<string>) {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(Array.from(refs)));
  } catch {
    // ignore
  }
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
      s +=
        env *
        (0.55 * Math.sin(2 * Math.PI * 880 * lt) + 0.18 * Math.sin(2 * Math.PI * 1760 * lt));
    }
    if (lt >= 0.2 && lt < 0.95) {
      const dt = lt - 0.2;
      const env = Math.min(1, dt / 0.015) * Math.exp(-dt * 5.2);
      s +=
        env *
        (0.6 * Math.sin(2 * Math.PI * 1174.66 * dt) + 0.18 * Math.sin(2 * Math.PI * 2349.32 * dt));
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
 * Mounted in the root layout:
 * - Room Staff: hears immediate 10s chime + 1-minute reminders whenever a pending reservation arrives,
 *   even when viewing another tab/page (silent while on /room-staff where RoomReservationAlert owns UI).
 * - Admin: ONLY receives escalated alerts for pending reservations that have gone unattended for 24+ hours,
 *   and can cancel/dismiss the pop-up at any time.
 * - Stock Staff / Guests: completely inactive.
 */
export function GlobalStaffAlertWatcher() {
  const pathname = usePathname() || '/';
  const isOnRoomStaffPage = pathname.startsWith('/room-staff');

  const [portal, setPortal] = useState<ActivePortal>(null);
  const [pending, setPending] = useState<PendingMini[]>([]);
  const [isRinging, setIsRinging] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const seenRefsRef = useRef<Set<string>>(new Set());
  const dismissedRefsRef = useRef<Set<string>>(new Set());
  const pendingRef = useRef<PendingMini[]>([]);
  const nextReminderAtRef = useRef<number | null>(null);
  const tickRef = useRef(0);
  const isOnRoomStaffRef = useRef(isOnRoomStaffPage);
  const portalRef = useRef<ActivePortal>(null);

  const isWatchEnabled = portal === 'room_staff' || portal === 'admin';
  const isAdminPortal = portal === 'admin';

  useEffect(() => {
    dismissedRefsRef.current = loadDismissedRefs();
  }, []);

  useEffect(() => {
    portalRef.current = portal;
  }, [portal]);

  useEffect(() => {
    isOnRoomStaffRef.current = isOnRoomStaffPage;
    if (isOnRoomStaffPage && audioRef.current) {
      audioRef.current.pause();
      setIsRinging(false);
    }
  }, [isOnRoomStaffPage]);

  // Identify signed-in portal role (Room Staff vs Admin vs Stock Staff vs Guest)
  useEffect(() => {
    let active = true;
    fetch('/api/portal-auth/session?portal=any', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        if (d.authenticated && (d.portal === 'admin' || d.portal === 'room_staff' || d.portal === 'stock_staff')) {
          setPortal(d.portal as ActivePortal);
        } else {
          setPortal(null);
        }
      })
      .catch(() => {
        if (active) setPortal(null);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  // Prepare 10-second chime audio
  useEffect(() => {
    if (!isWatchEnabled) return;
    const url = createTenSecondChimeUrl();
    if (!url) return;
    const audio = new Audio(url);
    audio.preload = 'auto';
    audio.volume = 1.0;
    audio.addEventListener('ended', () => setIsRinging(false));
    audioRef.current = audio;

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
  }, [isWatchEnabled]);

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

  const dismissPopup = useCallback(() => {
    stopRing();
    nextReminderAtRef.current = null;
    for (const item of pendingRef.current) {
      dismissedRefsRef.current.add(item.reference);
    }
    saveDismissedRefs(dismissedRefsRef.current);
    pendingRef.current = [];
    setPending([]);
  }, [stopRing]);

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
        const isAdmin = portalRef.current === 'admin';
        const title = isAdmin
          ? `${isReminder ? 'Reminder: ' : ''}${count || 1} Overdue Unattended Reservation (24h+) — Paramount Place`
          : `${isReminder ? 'Reminder: ' : ''}${count || 1} Pending Room Reservation — Paramount Place`;
        const n = new Notification(title, {
          body: `${item.guestName} (${item.reference}) · ${item.roomLabel} · ${formatCurrency(item.totalAmount)}`,
          icon: '/logo.jpg',
          tag: isAdmin ? 'paramount-admin-escalated-alert' : 'paramount-global-staff-alert',
          renotify: true,
          requireInteraction: true,
        } as NotificationOptions);
        n.onclick = () => {
          window.focus();
          window.location.href = isAdmin ? '/admin' : '/room-staff';
          n.close();
        };
      } catch {
        // ignore
      }
    }
  }, []);

  const pollPending = useCallback(async () => {
    if (!isWatchEnabled || isOnRoomStaffRef.current) return;
    try {
      const res = await fetch('/api/bookings/pending', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { pending?: Array<any> };
      const now = Date.now();
      const adminOnly = portalRef.current === 'admin';

      const list: PendingMini[] = (data.pending || [])
        .filter((b) => {
          const refKey = String(b.reference || b.id).toUpperCase();
          if (dismissedRefsRef.current.has(refKey)) return false;
          if (adminOnly) {
            const createdMs = new Date(b.createdAt).getTime();
            if (!Number.isFinite(createdMs) || now - createdMs < ADMIN_ESCALATION_MS) {
              return false;
            }
          }
          return true;
        })
        .map((b) => {
          const createdMs = new Date(b.createdAt).getTime();
          const hours =
            typeof b.unattendedHours === 'number'
              ? b.unattendedHours
              : Number.isFinite(createdMs)
              ? Math.floor(Math.max(0, now - createdMs) / (60 * 60 * 1000))
              : 24;
          return {
            id: b.id,
            reference: String(b.reference || b.id).toUpperCase(),
            guestName: b.guestName,
            roomLabel: b.roomNumber
              ? `Room ${b.roomNumber} · ${b.roomTypeName || 'Suite'}`
              : b.roomTypeName || 'Suite',
            totalAmount: b.totalPrice,
            createdAt: b.createdAt,
            unattendedHours: hours,
          };
        });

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
  }, [isWatchEnabled, ringTenSeconds, stopRing]);

  useEffect(() => {
    if (!isWatchEnabled) {
      stopRing();
      pendingRef.current = [];
      setPending([]);
      return;
    }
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
  }, [isWatchEnabled, pollPending, ringTenSeconds, stopRing]);

  const handleAdminAccept = async (item: PendingMini) => {
    setAcceptingId(item.id);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(item.id)}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'accept' }),
      });
      if (res.ok) {
        stopRing();
        dismissedRefsRef.current.add(item.reference);
        saveDismissedRefs(dismissedRefsRef.current);
        const remaining = pendingRef.current.filter((p) => p.reference !== item.reference);
        pendingRef.current = remaining;
        setPending(remaining);
      }
    } catch {
      // ignore
    } finally {
      setAcceptingId(null);
    }
  };

  if (!isWatchEnabled || isOnRoomStaffPage || pending.length === 0) {
    return null;
  }

  const first = pending[0];

  return (
    <div className="fixed bottom-4 right-4 z-50 max-w-sm w-[calc(100vw-2rem)] bg-[#1E293B] text-white rounded-2xl border-2 border-[#D4AF37] shadow-2xl p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#D4AF37] text-[#1E293B] flex items-center justify-center shrink-0">
            <Bell className={`w-5 h-5 ${isRinging ? 'animate-bounce' : ''}`} />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#E5C158]">
              {isAdminPortal
                ? `Escalated (${first.unattendedHours ?? 24}h+ Unattended)`
                : `${pending.length} New Room ${pending.length === 1 ? 'Reservation' : 'Reservations'}`}
            </p>
            <p className="text-sm font-bold text-white leading-tight truncate">
              {first.guestName} · {first.reference}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={dismissPopup}
          aria-label="Cancel and close reservation alert"
          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0 transition-colors"
          title="Cancel pop-up"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs text-[#CBD5E1]">
        {first.roomLabel} &middot;{' '}
        <strong className="text-[#E5C158]">{formatCurrency(first.totalAmount)}</strong>{' '}
        {isAdminPortal
          ? 'has been unattended for over 24 hours.'
          : 'awaiting transfer verification.'}
      </p>

      <div className="flex items-center gap-2">
        {isAdminPortal ? (
          <>
            <button
              type="button"
              disabled={acceptingId === first.id}
              onClick={() => void handleAdminAccept(first)}
              className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-60 text-[#1E293B] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {acceptingId === first.id ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>Accept</span>
            </button>
            <button
              type="button"
              onClick={dismissPopup}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer transition-colors"
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            <Link
              href="/room-staff"
              onClick={stopRing}
              className="flex-1 min-h-[40px] px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#1E293B] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Open Room Staff</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={dismissPopup}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer transition-colors"
            >
              Cancel
            </button>
          </>
        )}
      </div>
    </div>
  );
}
