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
} from 'lucide-react';

const RING_DURATION_MS = 10_000; // 10 seconds
const CHIME_INTERVAL_MS = 1_250; // 8 chimes across 10 seconds
const REMINDER_INTERVAL_MS = 60_000; // Remind every 1 minute if unattended

export const RoomReservationAlert: React.FC = () => {
  const reservations = useHotelStore((s) => s.reservations);
  const acceptReservation = useHotelStore((s) => s.acceptReservation);
  const declineReservation = useHotelStore((s) => s.declineReservation);

  const pendingReservations = useMemo(
    () => reservations.filter((r) => r.status === 'pending'),
    [reservations]
  );

  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [isRinging, setIsRinging] = useState(false);
  const [reminderCount, setReminderCount] = useState(0);
  const [secondsToNextReminder, setSecondsToNextReminder] = useState<number>(60);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const chimeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const ringStopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextReminderAtRef = useRef<number | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());

  const ensureAudioContext = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
      { freq: 880, start: 0, dur: 0.42 },     // A5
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

    // Play immediately, then repeat every 1.25s for 10 seconds total
    playSingleChime();
    chimeIntervalRef.current = setInterval(() => {
      playSingleChime();
    }, CHIME_INTERVAL_MS);

    ringStopTimeoutRef.current = setTimeout(() => {
      stopRing();
    }, RING_DURATION_MS);
  }, [ensureAudioContext, playSingleChime, stopRing]);

  // Unlock browser audio on first staff interaction anywhere on the page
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
    if (pendingReservations.length === 0) {
      stopRing();
      nextReminderAtRef.current = null;
      setReminderCount(0);
      setSecondsToNextReminder(60);
      seenIdsRef.current.clear();
      return;
    }

    let hasNew = false;
    for (const r of pendingReservations) {
      if (!seenIdsRef.current.has(r.id)) {
        seenIdsRef.current.add(r.id);
        hasNew = true;
      }
    }

    if (hasNew) {
      setReminderCount((c) => (c === 0 ? 1 : c));
      nextReminderAtRef.current = Date.now() + REMINDER_INTERVAL_MS;
      setSecondsToNextReminder(60);
      startTenSecondRing();
    }
  }, [pendingReservations, startTenSecondRing, stopRing]);

  // 1-minute recurring reminder while any pending reservation remains unattended
  useEffect(() => {
    if (pendingReservations.length === 0) return;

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
  }, [pendingReservations.length, startTenSecondRing]);

  // Cleanup audio timers on unmount
  useEffect(() => {
    return () => {
      stopRing();
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [stopRing]);

  const handleAccept = (id: string) => {
    acceptReservation(id);
    if (pendingReservations.length <= 1) {
      stopRing();
    }
  };

  const handleDecline = (id: string) => {
    declineReservation(id);
    if (pendingReservations.length <= 1) {
      stopRing();
    }
  };

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4 space-y-3">
      {/* Compact Audio Status & Test Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-[#1E293B] text-[#FDF8E7] border border-[#D4AF37]/40 text-xs">
        <div className="flex items-center gap-2">
          <Bell className={`w-4 h-4 text-[#E5C158] ${isRinging ? 'animate-bounce' : ''}`} />
          <span className="font-semibold">
            Reservation Alert Sound:
          </span>
          <span className={audioUnlocked ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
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

      {/* Pending Reservations Acceptance Queue */}
      {pendingReservations.length > 0 && (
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
                  {pendingReservations.length} New Room{' '}
                  {pendingReservations.length === 1 ? 'Reservation' : 'Reservations'} Awaiting Acceptance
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
            {pendingReservations.map((res) => (
              <div
                key={res.id}
                className="p-4 rounded-xl bg-white border border-[#E5D8B0] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-[#1E293B] text-[#E5C158] font-mono text-xs font-bold">
                      {res.reference}
                    </span>
                    <span className="text-sm sm:text-base font-bold text-[#1E293B]">
                      {res.guestName}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold uppercase">
                      Pending Acceptance
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#334155]">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#1E293B]">
                      <BedDouble className="w-3.5 h-3.5 text-gold-700" />
                      Room {res.roomNumber} · {res.roomCategory}
                    </span>
                    <span>
                      {formatDate(res.checkInDate)} &rarr; {formatDate(res.checkOutDate)}
                    </span>
                    <span className="font-bold text-[#1E293B]">
                      {formatCurrency(res.totalAmount)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3 h-3" /> {res.guestPhone}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Mail className="w-3 h-3" /> {res.guestEmail}
                    </span>
                  </div>

                  {res.specialRequests && (
                    <p className="text-xs text-[#475569] italic pt-0.5">
                      Note: &ldquo;{res.specialRequests}&rdquo;
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleDecline(res.id)}
                    className="flex-1 lg:flex-none min-h-[42px] px-4 py-2 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <X className="w-4 h-4" />
                    <span>Decline</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAccept(res.id)}
                    className="flex-1 lg:flex-none min-h-[42px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Accept Reservation</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
