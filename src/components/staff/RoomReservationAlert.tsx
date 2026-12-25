'use client';

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useHotelStore } from '@/store';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { emitStaffLogUpdated } from '@/lib/logStaffActivity';
import {
  Bell,
  CheckCircle2,
  X,
  Clock,
  BedDouble,
  Phone,
  Mail,
  Loader2,
} from 'lucide-react';

const RING_DURATION_SEC = 10; // 10 seconds
const REMINDER_INTERVAL_MS = 60_000; // Remind every 1 minute if unattended
const SERVER_POLL_TICKS = 4; // Poll every 4 seconds via unthrottled Web Worker
const BOOKING_BROADCAST_CHANNEL = 'paramount-new-booking';

const REJECTION_REASONS = [
  'Bank transfer not received / not yet reflected',
  'Incomplete or incorrect transfer amount',
  'Selected room is no longer available',
  'Room is currently under maintenance',
  'Guest contact details could not be verified',
  'Other',
] as const;

interface PendingBookingItem {
  key: string;
  serverId?: string;
  localId?: string;
  reference: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  roomLabel: string;
  checkInDate: string;
  checkOutDate: string;
  totalAmount: number;
  specialRequests?: string;
}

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

/**
 * 10-second hotel reception bell chime WAV (8 two-tone chimes).
 */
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

/**
 * Imperceptible (-90 dB) looping keep-alive WAV so Chrome/Edge treats /room-staff
 * as an active media tab and NEVER freezes background polling or blocks background audio.
 */
function createSilentKeepAliveWavUrl(): string | null {
  return buildPcmWavBlobUrl(2, 8000, (_t, i) => (i % 2 === 0 ? 1 / 32767 : -1 / 32767));
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function createHeartbeatWorker(): { worker: Worker; url: string } | null {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') return null;
  try {
    const code = 'setInterval(function(){ postMessage("tick"); }, 1000);';
    const blob = new Blob([code], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    return { worker, url };
  } catch {
    return null;
  }
}

export const RoomReservationAlert: React.FC = () => {
  const reservations = useHotelStore((s) => s.reservations);
  const acceptReservation = useHotelStore((s) => s.acceptReservation);
  const declineReservation = useHotelStore((s) => s.declineReservation);

  const [serverPending, setServerPending] = useState<PendingBookingItem[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<PendingBookingItem | null>(null);
  const [selectedRejectReason, setSelectedRejectReason] = useState<string>(REJECTION_REASONS[0]);
  const [customRejectNote, setCustomRejectNote] = useState<string>('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    'default'
  );
  const [isRinging, setIsRinging] = useState(false);
  const [reminderCount, setReminderCount] = useState(0);
  const [secondsToNextReminder, setSecondsToNextReminder] = useState<number>(60);

  const chimeAudioRef = useRef<HTMLAudioElement | null>(null);
  const keepAliveAudioRef = useRef<HTMLAudioElement | null>(null);
  const wavUrlsRef = useRef<string[]>([]);
  const nextReminderAtRef = useRef<number | null>(null);
  const seenKeysRef = useRef<Set<string>>(new Set());
  const handledRefsRef = useRef<Set<string>>(new Set());
  const pendingCountRef = useRef(0);
  const pendingItemsRef = useRef<PendingBookingItem[]>([]);
  const tickCounterRef = useRef(0);
  const originalTitleRef = useRef<string>('');

  // Initialize pre-rendered 10s chime audio AND silent background keep-alive audio once
  useEffect(() => {
    if (typeof window === 'undefined') return;
    originalTitleRef.current = document.title;

    if ('Notification' in window) {
      setNotifPermission(Notification.permission);
    } else {
      setNotifPermission('unsupported');
    }

    const chimeUrl = createTenSecondChimeWavUrl();
    const keepAliveUrl = createSilentKeepAliveWavUrl();
    wavUrlsRef.current = [chimeUrl, keepAliveUrl].filter(Boolean) as string[];

    if (chimeUrl) {
      const chime = new Audio(chimeUrl);
      chime.preload = 'auto';
      chime.volume = 1.0;
      chime.addEventListener('ended', () => {
        setIsRinging(false);
      });
      chimeAudioRef.current = chime;
    }

    if (keepAliveUrl) {
      const keepAlive = new Audio(keepAliveUrl);
      keepAlive.preload = 'auto';
      keepAlive.loop = true;
      keepAlive.volume = 0.01;
      keepAliveAudioRef.current = keepAlive;
    }

    return () => {
      if (chimeAudioRef.current) {
        chimeAudioRef.current.pause();
        chimeAudioRef.current.src = '';
        chimeAudioRef.current = null;
      }
      if (keepAliveAudioRef.current) {
        keepAliveAudioRef.current.pause();
        keepAliveAudioRef.current.src = '';
        keepAliveAudioRef.current = null;
      }
      for (const u of wavUrlsRef.current) {
        URL.revokeObjectURL(u);
      }
      wavUrlsRef.current = [];
      if (originalTitleRef.current) {
        document.title = originalTitleRef.current;
      }
    };
  }, []);

  const sendDesktopNotification = useCallback((title: string, body: string) => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    try {
      const notif = new Notification(title, {
        body,
        icon: '/logo.jpg',
        tag: 'paramount-pending-reservation',
        renotify: true,
        requireInteraction: true,
      } as NotificationOptions);
      notif.onclick = () => {
        window.focus();
        notif.close();
      };
    } catch {
      // Ignore notification errors
    }
  }, []);

  const startKeepAlive = useCallback(() => {
    const keepAlive = keepAliveAudioRef.current;
    if (!keepAlive) return;
    if (keepAlive.paused) {
      keepAlive
        .play()
        .then(() => {
          setAudioUnlocked(true);
        })
        .catch(() => {});
    } else {
      setAudioUnlocked(true);
    }
  }, []);

  const stopRing = useCallback(() => {
    const chime = chimeAudioRef.current;
    if (chime) {
      chime.pause();
      try {
        chime.currentTime = 0;
      } catch {
        // ignore
      }
    }
    setIsRinging(false);
  }, []);

  const startTenSecondRing = useCallback(
    (opts?: { isReminder?: boolean; item?: PendingBookingItem; totalCount?: number }) => {
      startKeepAlive();

      const chime = chimeAudioRef.current;
      if (chime) {
        try {
          chime.pause();
          chime.currentTime = 0;
          const p = chime.play();
          if (p) {
            p.then(() => {
              setAudioUnlocked(true);
              setIsRinging(true);
            }).catch(() => {
              setIsRinging(true);
            });
          } else {
            setAudioUnlocked(true);
            setIsRinging(true);
          }
        } catch {
          setIsRinging(true);
        }
      }

      const target = opts?.item || pendingItemsRef.current[0];
      const count = opts?.totalCount || pendingItemsRef.current.length || 1;
      if (target) {
        const prefix = opts?.isReminder ? 'Reminder: ' : '';
        sendDesktopNotification(
          `${prefix}${count} New Room Reservation${count > 1 ? 's' : ''} — Paramount Place`,
          `${target.guestName} (${target.reference}) · ${target.roomLabel} · ${formatCurrency(target.totalAmount)}. Click to verify transfer.`
        );
      }
    },
    [sendDesktopNotification, startKeepAlive]
  );

  /**
   * Poll backend /api/bookings/pending AND ring IMMEDIATELY right inside the fetch handler
   * without waiting for React's hidden-tab useEffect cycle!
   */
  const fetchServerPending = useCallback(async () => {
    try {
      const res = await fetch('/api/bookings/pending', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { pending?: Array<any> };
      const mapped: PendingBookingItem[] = (data.pending || [])
        .filter((b) => !handledRefsRef.current.has(String(b.reference || b.id).toUpperCase()))
        .map((b) => ({
          key: String(b.reference || b.id).toUpperCase(),
          serverId: b.id,
          reference: b.reference,
          guestName: b.guestName,
          guestEmail: b.guestEmail,
          guestPhone: b.guestPhone,
          roomLabel: b.roomNumber
            ? `Room ${String(b.roomNumber).replace(/^Apt\s*/i, 'Balcony ')} · ${b.roomTypeName || 'Suite'}`
            : b.roomTypeName || 'Suite',
          checkInDate: b.checkIn,
          checkOutDate: b.checkOut,
          totalAmount: b.totalPrice,
          specialRequests: b.specialRequests,
        }));

      // Detect newly arrived bookings immediately (even while tab is hidden!)
      let newestItem: PendingBookingItem | undefined;
      for (const item of mapped) {
        if (!seenKeysRef.current.has(item.key)) {
          seenKeysRef.current.add(item.key);
          if (!newestItem) newestItem = item;
        }
      }

      if (newestItem) {
        pendingCountRef.current = Math.max(mapped.length, 1);
        pendingItemsRef.current = mapped;
        nextReminderAtRef.current = Date.now() + REMINDER_INTERVAL_MS;
        setReminderCount((c) => (c === 0 ? 1 : c));
        setSecondsToNextReminder(60);
        startTenSecondRing({
          isReminder: false,
          item: newestItem,
          totalCount: mapped.length,
        });
      }

      setServerPending(mapped);
    } catch {
      // Ignore transient network failures
    }
  }, [startTenSecondRing]);

  // Merge MongoDB server pending bookings with local Zustand pending reservations
  const pendingItems = useMemo<PendingBookingItem[]>(() => {
    const byRef = new Map<string, PendingBookingItem>();

    for (const srv of serverPending) {
      const refKey = srv.reference.toUpperCase();
      if (handledRefsRef.current.has(refKey)) continue;
      byRef.set(refKey, { ...srv, key: refKey });
    }

    for (const loc of reservations) {
      if (loc.status !== 'pending') continue;
      const refKey = loc.reference.toUpperCase();
      if (handledRefsRef.current.has(refKey)) continue;
      const existing = byRef.get(refKey);
      if (existing) {
        existing.localId = loc.id;
      } else {
        byRef.set(refKey, {
          key: refKey,
          localId: loc.id,
          reference: loc.reference,
          guestName: loc.guestName,
          guestEmail: loc.guestEmail,
          guestPhone: loc.guestPhone,
          roomLabel: `Room ${loc.roomNumber.replace(/^Apt\s*/i, 'Balcony ')} · ${loc.roomCategory}`,
          checkInDate: loc.checkInDate,
          checkOutDate: loc.checkOutDate,
          totalAmount: loc.totalAmount,
          specialRequests: loc.specialRequests,
        });
      }
    }

    return Array.from(byRef.values());
  }, [serverPending, reservations]);

  useEffect(() => {
    pendingCountRef.current = pendingItems.length;
    pendingItemsRef.current = pendingItems;

    if (pendingItems.length === 0) {
      stopRing();
      nextReminderAtRef.current = null;
      setReminderCount(0);
      setSecondsToNextReminder(60);
      if (typeof document !== 'undefined' && originalTitleRef.current) {
        document.title = originalTitleRef.current;
      }
      return;
    }

    let newestLocal: PendingBookingItem | undefined;
    for (const item of pendingItems) {
      if (!seenKeysRef.current.has(item.key)) {
        seenKeysRef.current.add(item.key);
        if (!newestLocal) newestLocal = item;
      }
    }

    if (newestLocal) {
      nextReminderAtRef.current = Date.now() + REMINDER_INTERVAL_MS;
      setReminderCount((c) => (c === 0 ? 1 : c));
      setSecondsToNextReminder(60);
      startTenSecondRing({
        isReminder: false,
        item: newestLocal,
        totalCount: pendingItems.length,
      });
    }
  }, [pendingItems, startTenSecondRing, stopRing]);

  // Listen to same-browser instant BroadcastChannel pings from /booking/payment
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(BOOKING_BROADCAST_CHANNEL);
    channel.onmessage = () => {
      void fetchServerPending();
    };
    return () => {
      channel.close();
    };
  }, [fetchServerPending]);

  // Auto-detect existing Service Worker push subscription on mount
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker
      .getRegistration('/sw.js')
      .then((reg) => reg?.pushManager?.getSubscription())
      .then((sub) => {
        if (sub) setPushSubscribed(true);
      })
      .catch(() => {});
  }, []);

  const registerBackgroundPush = useCallback(async (sendTest = false) => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      return;
    }
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;

      const cfgRes = await fetch('/api/push/subscribe', { cache: 'no-store' });
      const cfg = (await cfgRes.json()) as { configured?: boolean; publicKey?: string };
      if (!cfg.configured || !cfg.publicKey) return;

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(cfg.publicKey) as unknown as BufferSource,
        });
      }

      const saveRes = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscription: sub.toJSON(),
          portal: 'room_staff',
          sendTest,
        }),
      });
      if (saveRes.ok) {
        setPushSubscribed(true);
      }
    } catch {
      // Ignore if push is blocked in incognito or unsupported browser
    }
  }, []);

  // One-click button: unlocks audio, requests OS notifications, subscribes to background Web Push, and rings 10s test
  const handleEnableAndTestAlerts = async () => {
    let perm: NotificationPermission = 'default';
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        try {
          perm = await Notification.requestPermission();
          setNotifPermission(perm);
        } catch {
          // ignore
        }
      } else {
        perm = Notification.permission;
        setNotifPermission(perm);
      }
    }
    if (perm === 'granted') {
      await registerBackgroundPush(!pushSubscribed);
    }
    startKeepAlive();
    startTenSecondRing();
  };

  // Start background keep-alive automatically on first click/tap anywhere on /room-staff
  useEffect(() => {
    if (audioUnlocked) return;
    const unlock = () => {
      startKeepAlive();
    };
    window.addEventListener('pointerdown', unlock, { passive: true, once: true });
    window.addEventListener('keydown', unlock, { passive: true, once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [audioUnlocked, startKeepAlive]);

  // Unthrottled Web Worker heartbeat: polls every 4s, ticks 1-minute reminder, and flashes tab title
  useEffect(() => {
    void fetchServerPending();

    const handleHeartbeat = () => {
      tickCounterRef.current += 1;

      if (tickCounterRef.current % SERVER_POLL_TICKS === 0) {
        void fetchServerPending();
      }

      const count = pendingCountRef.current;
      if (count > 0) {
        if (typeof document !== 'undefined') {
          document.title =
            tickCounterRef.current % 2 === 0
              ? `🔔 (${count}) NEW RESERVATION — Paramount`
              : originalTitleRef.current || 'Room Management Staff — Paramount Place';
        }

        if (!nextReminderAtRef.current) {
          nextReminderAtRef.current = Date.now() + REMINDER_INTERVAL_MS;
        }
        const remainingMs = nextReminderAtRef.current - Date.now();
        if (remainingMs <= 0) {
          setReminderCount((c) => c + 1);
          nextReminderAtRef.current = Date.now() + REMINDER_INTERVAL_MS;
          setSecondsToNextReminder(60);
          startTenSecondRing({ isReminder: true });
        } else {
          setSecondsToNextReminder(Math.ceil(remainingMs / 1000));
        }
      }
    };

    const workerBundle = createHeartbeatWorker();
    if (workerBundle) {
      workerBundle.worker.onmessage = handleHeartbeat;
      return () => {
        workerBundle.worker.terminate();
        URL.revokeObjectURL(workerBundle.url);
      };
    }

    const fallbackTimer = setInterval(handleHeartbeat, 1000);
    return () => clearInterval(fallbackTimer);
  }, [fetchServerPending, startTenSecondRing]);

  const handleDecision = async (
    item: PendingBookingItem,
    decision: 'accept' | 'reject',
    reason?: string
  ) => {
    const refUpper = item.reference.toUpperCase();

    // Stop ringing IMMEDIATELY and mark this reference handled so no in-flight poll can re-trigger it
    stopRing();
    handledRefsRef.current.add(refUpper);
    seenKeysRef.current.add(refUpper);

    setBusyKey(item.key);
    setFeedback(null);

    try {
      const targetId = item.serverId || item.reference;
      const res = await fetch(`/api/bookings/${encodeURIComponent(targetId)}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, reason }),
      });

      if (!res.ok && res.status !== 404) {
        const data = await res.json().catch(() => ({}));
        handledRefsRef.current.delete(refUpper);
        throw new Error(data.error || 'Failed to record decision.');
      }

      // Update any matching local Zustand reservation by ID or Reference so it never lingers as pending
      const localMatches = useHotelStore
        .getState()
        .reservations.filter(
          (r) =>
            r.status === 'pending' &&
            (r.id === item.localId || r.reference.toUpperCase() === refUpper)
        );
      for (const match of localMatches) {
        if (decision === 'accept') {
          acceptReservation(match.id);
        } else {
          declineReservation(match.id);
        }
      }

      setServerPending((prev) =>
        prev.filter((p) => p.reference.toUpperCase() !== refUpper)
      );

      const remaining = pendingItemsRef.current.filter(
        (p) => p.reference.toUpperCase() !== refUpper
      );
      pendingItemsRef.current = remaining;
      pendingCountRef.current = remaining.length;

      if (remaining.length === 0) {
        stopRing();
        nextReminderAtRef.current = null;
        setReminderCount(0);
        setSecondsToNextReminder(60);
        if (typeof document !== 'undefined' && originalTitleRef.current) {
          document.title = originalTitleRef.current;
        }
      }

      emitStaffLogUpdated();

      setFeedback({
        type: 'success',
        text:
          decision === 'accept'
            ? `Payment confirmed for ${item.reference} — confirmation email sent to ${item.guestEmail}.`
            : `Reservation ${item.reference} rejected (${reason || 'Declined'}) — rejection email with escalation number sent to ${item.guestEmail}.`,
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err.message || 'Could not process reservation decision.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4 space-y-3">
      {/* Compact Background-Ready Audio & Desktop Alert Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-[#1E293B] text-[#FDF8E7] border border-[#D4AF37]/40 text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-2 font-semibold">
            <Bell className={`w-4 h-4 text-[#E5C158] ${isRinging ? 'animate-bounce' : ''}`} />
            <span>Background Sound &amp; Alerts:</span>
          </span>
          <span
            className={
              audioUnlocked ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'
            }
          >
            {audioUnlocked
              ? 'Keep-Alive Armed (Rings in Background · 10s · 1m reminder)'
              : 'Tap button to arm background sound'}
          </span>
          {pushSubscribed ? (
            <span className="text-emerald-300 font-semibold">
              &bull; Background Push On (Works Even When Closed)
            </span>
          ) : notifPermission === 'granted' ? (
            <span className="text-emerald-300 font-medium">&bull; Desktop Popups On</span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          {isRinging ? (
            <button
              type="button"
              onClick={stopRing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Silence Ring</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleEnableAndTestAlerts}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#1E293B] font-bold text-xs cursor-pointer transition-colors"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>
                {audioUnlocked && pushSubscribed
                  ? 'Test 10s Sound'
                  : 'Enable Sound & Background Push'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Action Feedback Banner */}
      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 rounded hover:bg-black/5 cursor-pointer shrink-0"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Pending Reservations Acceptance Queue */}
      {pendingItems.length > 0 && (
        <div
          className={`rounded-2xl p-4 sm:p-5 border-2 shadow-lg space-y-4 transition-all ${
            isRinging
              ? 'bg-amber-50 border-amber-500 ring-4 ring-amber-300/60'
              : 'bg-[#FDF8E7] border-[#D4AF37]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5D8B0]">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#1E293B] text-[#E5C158] flex items-center justify-center shrink-0">
                <Bell className={`w-5 h-5 ${isRinging ? 'animate-bounce' : ''}`} />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-[#1E293B]">
                  {pendingItems.length} Bank Transfer{' '}
                  {pendingItems.length === 1 ? 'Reservation' : 'Reservations'} Awaiting Verification
                </h2>
                <p className="text-xs text-[#475569] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-700" />
                  <span>
                    {isRinging
                      ? 'Ringing now (10s alert)...'
                      : `Reminder #${reminderCount} — next reminder in ${secondsToNextReminder}s if unattended`}
                  </span>
                </p>
              </div>
            </div>

            {isRinging && (
              <button
                type="button"
                onClick={stopRing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E293B] text-[#E5C158] text-xs font-bold cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Mute Current Ring</span>
              </button>
            )}
          </div>

          <div className="space-y-3">
            {pendingItems.map((item) => {
              const isBusy = busyKey === item.key;
              return (
                <div
                  key={item.key}
                  className="p-4 rounded-xl bg-white border border-[#E5D8B0] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-md bg-[#1E293B] text-[#E5C158] font-mono text-xs font-bold">
                        {item.reference}
                      </span>
                      <span className="text-sm sm:text-base font-bold text-[#1E293B]">
                        {item.guestName}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold uppercase">
                        Verify Transfer
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#334155]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#1E293B]">
                        <BedDouble className="w-3.5 h-3.5 text-gold-700" />
                        {item.roomLabel}
                      </span>
                      <span>
                        {formatDate(item.checkInDate)} &rarr; {formatDate(item.checkOutDate)}
                      </span>
                      <span className="font-mono font-bold text-gold-800">
                        {formatCurrency(item.totalAmount)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3" /> {item.guestPhone}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3 h-3" /> {item.guestEmail}
                      </span>
                    </div>

                    {item.specialRequests && (
                      <p className="text-xs text-[#475569] italic pt-0.5">
                        Note: &ldquo;{item.specialRequests}&rdquo;
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        stopRing();
                        setSelectedRejectReason(REJECTION_REASONS[0]);
                        setCustomRejectNote('');
                        setRejectTarget(item);
                      }}
                      className="flex-1 lg:flex-none min-h-[44px] px-4 py-2 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <X className="w-4 h-4" />
                      )}
                      <span>Reject</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDecision(item, 'accept')}
                      className="flex-1 lg:flex-none min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition-colors disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                      <span>Confirm &amp; Accept</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Rejection Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-[#1E293B]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E5D8B0] shadow-xl max-w-md w-full overflow-hidden">
            <div className="bg-[#1E293B] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">Reject Reservation</h3>
                <p className="text-xs text-[#CBD5E1]">
                  {rejectTarget.reference} &middot; {rejectTarget.guestName} ({rejectTarget.roomLabel})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                aria-label="Close rejection modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const finalReason =
                  selectedRejectReason === 'Other'
                    ? customRejectNote.trim() || 'Reservation declined by front desk.'
                    : customRejectNote.trim()
                    ? `${selectedRejectReason} — ${customRejectNote.trim()}`
                    : selectedRejectReason;
                const target = rejectTarget;
                setRejectTarget(null);
                void handleDecision(target, 'reject', finalReason);
              }}
              className="p-5 space-y-4 text-sm"
            >
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-[#475569] block">
                  Select Reason for Rejection
                </label>
                <div className="space-y-2">
                  {REJECTION_REASONS.map((reason) => {
                    const checked = selectedRejectReason === reason;
                    return (
                      <label
                        key={reason}
                        className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs sm:text-sm cursor-pointer transition-colors ${
                          checked
                            ? 'bg-[#FBF5DF] border-[#D4AF37] text-[#1E293B] font-semibold'
                            : 'bg-[#FDF8E7]/60 border-[#E5D8B0] text-[#334155] hover:bg-[#FBF5DF]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="rejectionReason"
                          value={reason}
                          checked={checked}
                          onChange={() => setSelectedRejectReason(reason)}
                          className="accent-[#1E293B]"
                        />
                        <span>{reason}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-[#475569] block">
                  {selectedRejectReason === 'Other'
                    ? 'Enter Custom Reason *'
                    : 'Additional Note for Guest (Optional)'}
                </label>
                <textarea
                  rows={2}
                  required={selectedRejectReason === 'Other'}
                  value={customRejectNote}
                  onChange={(e) => setCustomRejectNote(e.target.value)}
                  placeholder={
                    selectedRejectReason === 'Other'
                      ? 'Explain why this reservation is being rejected...'
                      : 'Add any extra detail to include in the rejection email...'
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E5D8B0]">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-[#E5D8B0] text-xs font-semibold text-[#1E293B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Reject &amp; Email Guest
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
