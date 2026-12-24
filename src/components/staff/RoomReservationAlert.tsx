'use client';

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useHotelStore } from '@/store';
import { formatCurrency, formatDate } from '@/lib/formatters';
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

const RING_DURATION_MS = 10_000; // 10 seconds
const CHIME_INTERVAL_MS = 1_250; // 8 chimes across 10 seconds
const REMINDER_INTERVAL_MS = 60_000; // Remind every 1 minute if unattended
const SERVER_POLL_MS = 5_000; // Poll MongoDB for cross-device bookings every 5s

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

export const RoomReservationAlert: React.FC = () => {
  const reservations = useHotelStore((s) => s.reservations);
  const acceptReservation = useHotelStore((s) => s.acceptReservation);
  const declineReservation = useHotelStore((s) => s.declineReservation);

  const [serverPending, setServerPending] = useState<PendingBookingItem[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [isRinging, setIsRinging] = useState(false);
  const [reminderCount, setReminderCount] = useState(0);
  const [secondsToNextReminder, setSecondsToNextReminder] = useState<number>(60);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const chimeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const ringStopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextReminderAtRef = useRef<number | null>(null);
  const seenKeysRef = useRef<Set<string>>(new Set());

  // Poll backend /api/bookings/pending so bookings from any guest phone/device appear live
  const fetchServerPending = useCallback(async () => {
    try {
      const res = await fetch('/api/bookings/pending', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { pending?: Array<any> };
      const mapped: PendingBookingItem[] = (data.pending || []).map((b) => ({
        key: b.reference || b.id,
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
      setServerPending(mapped);
    } catch {
      // Ignore transient network failures
    }
  }, []);

  useEffect(() => {
    void fetchServerPending();
    const timer = setInterval(() => {
      void fetchServerPending();
    }, SERVER_POLL_MS);
    return () => clearInterval(timer);
  }, [fetchServerPending]);

  // Merge MongoDB server pending bookings with local Zustand pending reservations
  const pendingItems = useMemo<PendingBookingItem[]>(() => {
    const byRef = new Map<string, PendingBookingItem>();

    for (const srv of serverPending) {
      byRef.set(srv.reference.toUpperCase(), { ...srv });
    }

    for (const loc of reservations) {
      if (loc.status !== 'pending') continue;
      const refKey = loc.reference.toUpperCase();
      const existing = byRef.get(refKey);
      if (existing) {
        existing.localId = loc.id;
      } else {
        byRef.set(refKey, {
          key: loc.reference || loc.id,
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

  const ensureAudioContext = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume().then(() => {
        if (audioCtxRef.current?.state === 'running') {
          setAudioUnlocked(true);
        }
      });
    } else if (audioCtxRef.current.state === 'running') {
      setAudioUnlocked(true);
    }
    return audioCtxRef.current;
  }, []);

  const playSingleChime = useCallback(() => {
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const notes = [
      { freq: 880, start: 0, dur: 0.42 },       // A5
      { freq: 1174.66, start: 0.22, dur: 0.55 }, // D6
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.freq, now + note.start);

      gain.gain.setValueAtTime(0.0001, now + note.start);
      gain.gain.exponentialRampToValueAtTime(0.28, now + note.start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.dur + 0.02);
    }
  }, [ensureAudioContext]);

  const stopRing = useCallback(() => {
    if (chimeIntervalRef.current) {
      clearInterval(chimeIntervalRef.current);
      chimeIntervalRef.current = null;
    }
    if (ringStopTimeoutRef.current) {
      clearTimeout(ringStopTimeoutRef.current);
      ringStopTimeoutRef.current = null;
    }
    setIsRinging(false);
  }, []);

  const startTenSecondRing = useCallback(() => {
    stopRing();
    ensureAudioContext();
    setIsRinging(true);

    playSingleChime();
    chimeIntervalRef.current = setInterval(() => {
      playSingleChime();
    }, CHIME_INTERVAL_MS);

    ringStopTimeoutRef.current = setTimeout(() => {
      stopRing();
    }, RING_DURATION_MS);
  }, [ensureAudioContext, playSingleChime, stopRing]);

  // Unlock browser audio on first staff interaction
  useEffect(() => {
    const unlock = () => {
      ensureAudioContext();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [ensureAudioContext]);

  // Trigger 10s ring immediately whenever a new pending reservation arrives
  useEffect(() => {
    if (pendingItems.length === 0) {
      stopRing();
      nextReminderAtRef.current = null;
      setReminderCount(0);
      setSecondsToNextReminder(60);
      seenKeysRef.current.clear();
      return;
    }

    let hasNew = false;
    for (const item of pendingItems) {
      if (!seenKeysRef.current.has(item.key)) {
        seenKeysRef.current.add(item.key);
        hasNew = true;
      }
    }

    if (hasNew) {
      setReminderCount((c) => (c === 0 ? 1 : c));
      nextReminderAtRef.current = Date.now() + REMINDER_INTERVAL_MS;
      setSecondsToNextReminder(60);
      startTenSecondRing();
    }
  }, [pendingItems, startTenSecondRing, stopRing]);

  // 1-minute recurring reminder while any pending reservation remains unattended
  useEffect(() => {
    if (pendingItems.length === 0) return;

    if (!nextReminderAtRef.current) {
      nextReminderAtRef.current = Date.now() + REMINDER_INTERVAL_MS;
    }

    const tick = setInterval(() => {
      if (!nextReminderAtRef.current) return;
      const remainingMs = nextReminderAtRef.current - Date.now();
      if (remainingMs <= 0) {
        setReminderCount((c) => c + 1);
        nextReminderAtRef.current = Date.now() + REMINDER_INTERVAL_MS;
        setSecondsToNextReminder(60);
        startTenSecondRing();
      } else {
        setSecondsToNextReminder(Math.ceil(remainingMs / 1000));
      }
    }, 1000);

    return () => clearInterval(tick);
  }, [pendingItems.length, startTenSecondRing]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      stopRing();
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [stopRing]);

  const handleDecision = async (item: PendingBookingItem, decision: 'accept' | 'reject') => {
    setBusyKey(item.key);
    setFeedback(null);

    try {
      const targetId = item.serverId || item.reference;
      const res = await fetch(`/api/bookings/${encodeURIComponent(targetId)}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision }),
      });

      if (!res.ok && res.status !== 404) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to record decision.');
      }

      if (item.localId) {
        if (decision === 'accept') {
          acceptReservation(item.localId);
        } else {
          declineReservation(item.localId);
        }
      }

      setServerPending((prev) =>
        prev.filter((p) => p.reference.toUpperCase() !== item.reference.toUpperCase())
      );

      if (pendingItems.length <= 1) {
        stopRing();
      }

      setFeedback({
        type: 'success',
        text:
          decision === 'accept'
            ? `Payment confirmed for ${item.reference} — confirmation email sent to ${item.guestEmail}.`
            : `Reservation ${item.reference} declined — rejection email with escalation number sent to ${item.guestEmail}.`,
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
      {/* Compact Audio Status & Test Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-[#1E293B] text-[#FDF8E7] border border-[#D4AF37]/40 text-xs">
        <div className="flex items-center gap-2">
          <Bell className={`w-4 h-4 text-[#E5C158] ${isRinging ? 'animate-bounce' : ''}`} />
          <span className="font-semibold">Reservation Alert Sound:</span>
          <span
            className={
              audioUnlocked ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'
            }
          >
            {audioUnlocked ? 'Active (10s ring · 1m reminder)' : 'Tap to enable audio'}
          </span>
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
              onClick={startTenSecondRing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#1E293B] font-bold text-xs cursor-pointer transition-colors"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{audioUnlocked ? 'Test 10s Sound' : 'Enable & Test Sound'}</span>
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
                      onClick={() => handleDecision(item, 'reject')}
                      className="flex-1 lg:flex-none min-h-[44px] px-4 py-2 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <X className="w-4 h-4" />
                      )}
                      <span>Reject Transfer</span>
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
    </div>
  );
};
