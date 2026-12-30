'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { formatCurrency, formatDate } from '@/lib/formatters';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
  Phone,
  Printer,
  Sparkles,
} from 'lucide-react';

interface StoredConfirmation {
  bookingId?: string;
  reference: string;
  accessCode?: string;
  manageToken?: string;
  manageUrl?: string;
  tierName?: string;
  roomNumber?: string;
  roomCategory?: string;
  checkInDate: string;
  checkOutDate: string;
  nights?: number;
  totalGuests?: number;
  totalAmount: number;
  guestName: string;
  guestEmail: string;
  guestPhone?: string;
  bankName?: string;
  accountName?: string;
}

const ESCALATION_PHONE =
  process.env.NEXT_PUBLIC_REFUND_PHONE?.trim() || '07078819420';

export default function BookingConfirmationPage() {
  const [token, setToken] = useState<string>('');
  const [status, setStatus] = useState<'pending' | 'confirmed' | 'cancelled'>('pending');
  const [details, setDetails] = useState<StoredConfirmation | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState<'ref' | 'phone' | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const confettiFiredRef = useRef(false);

  // Always jump back to top when arriving at /booking/confirmation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, []);

  // Hydrate token & stored confirmation summary on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get('token') || '';
    const urlRef = params.get('ref') || '';

    let localData: StoredConfirmation | null = null;
    try {
      const raw = sessionStorage.getItem('paramount_pending_confirmation');
      if (raw) {
        const parsed = JSON.parse(raw) as StoredConfirmation;
        if (!urlRef || parsed.reference === urlRef) {
          localData = parsed;
        }
      }
    } catch {
      // ignore storage errors
    }

    const effectiveToken = urlToken || localData?.manageToken || '';
    setToken(effectiveToken);
    if (localData) {
      setDetails(localData);
    }

    if (!effectiveToken) {
      setLoading(false);
    }
  }, []);

  // Live poll backend while status is pending so page updates immediately when worker decides
  useEffect(() => {
    if (!token) return;
    let active = true;

    const pollStatus = async () => {
      try {
        const res = await fetch(`/api/bookings/manage?token=${encodeURIComponent(token)}`, {
          cache: 'no-store',
        });
        if (!res.ok || !active) {
          setLoading(false);
          return;
        }
        const data = await res.json();
        const b = data.booking;
        if (!b || !active) return;

        setDetails((prev) => ({
          bookingId: b.id,
          reference: b.reference,
          accessCode: prev?.accessCode,
          manageToken: token,
          manageUrl: `/manage?token=${token}`,
          tierName: data.roomType?.name || prev?.tierName || 'Suite',
          roomNumber: b.roomNumber || prev?.roomNumber,
          roomCategory: prev?.roomCategory,
          checkInDate: b.checkIn,
          checkOutDate: b.checkOut,
          nights: prev?.nights,
          totalGuests: b.guestsCount,
          totalAmount: b.totalPrice,
          guestName: b.guestName,
          guestEmail: b.guestEmail,
          guestPhone: b.guestPhone,
          bankName: prev?.bankName || 'Moniepoint',
          accountName:
            prev?.accountName || 'Paramount Place Integrated Services Reception',
        }));

        if (b.status === 'confirmed' || b.status === 'checked_in' || b.status === 'pre_checked_in') {
          setStatus('confirmed');
        } else if (b.status === 'cancelled') {
          setStatus('cancelled');
          if (b.rejectionReason) setRejectionReason(b.rejectionReason);
        } else {
          setStatus('pending');
        }
      } catch {
        // retry on next tick
      } finally {
        if (active) setLoading(false);
      }
    };

    void pollStatus();
    if (status !== 'pending') return () => { active = false; };

    const interval = setInterval(() => {
      void pollStatus();
    }, 4000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [token, status]);

  // Launch celebratory confetti when confirmed
  useEffect(() => {
    if (status !== 'confirmed' || confettiFiredRef.current) return;
    confettiFiredRef.current = true;

    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    setShowConfetti(true);
  }, [status]);

  useEffect(() => {
    if (!showConfetti) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const colors = ['#D4AF37', '#E5C158', '#1E293B', '#10B981', '#F59E0B', '#FDF8E7'];
    const particles = Array.from({ length: 110 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.45,
      w: 6 + Math.random() * 6,
      h: 8 + Math.random() * 6,
      vx: (Math.random() - 0.5) * 4,
      vy: 2.5 + Math.random() * 4.5,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.18,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    const startTime = performance.now();
    const duration = 4200;
    let rafId = 0;

    const render = (now: number) => {
      const elapsed = now - startTime;
      if (elapsed >= duration) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setShowConfetti(false);
        return;
      }

      const fade = elapsed > duration - 900 ? Math.max(0, (duration - elapsed) / 900) : 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = fade;

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.04;
        p.angle += p.spin;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [showConfetti]);

  const handleCopy = (key: 'ref' | 'phone', val: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(val).catch(() => {});
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  if (loading && !details) {
    return (
      <div className="flex-1 py-20 px-4 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-gold-700" />
        <p className="text-sm text-[#475569]">Checking your reservation status...</p>
      </div>
    );
  }

  if (!details) {
    return (
      <div className="flex-1 py-16 px-4 max-w-xl mx-auto w-full text-center">
        <div className="p-8 rounded-2xl bg-white border border-[#E5D8B0] shadow-sm space-y-4">
          <h1 className="text-2xl font-bold text-[#1E293B]">Reservation Not Found</h1>
          <p className="text-sm text-[#475569]">
            You can check your booking status anytime using your Booking Reference and email.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/manage"
              className="px-5 py-2.5 rounded-xl bg-[#1E293B] text-[#E5C158] font-bold text-sm"
            >
              Find Booking
            </Link>
            <Link
              href="/booking"
              className="px-5 py-2.5 rounded-xl border border-[#E5D8B0] text-[#1E293B] font-bold text-sm"
            >
              Make a Booking
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const displayRoomLabel = details.roomNumber
    ? `Room ${details.roomNumber.replace(/^Apt\s*/i, 'Balcony ')}`
    : null;

  return (
    <>
      {showConfetti && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="fixed inset-0 z-50 pointer-events-none"
        />
      )}

      <div className="flex-1 py-10 sm:py-14 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto w-full">
        {/* ============================================================ */}
        {/* STATE 1: PENDING WORKER VERIFICATION */}
        {/* ============================================================ */}
        {status === 'pending' && (
          <div className="bg-white rounded-2xl p-6 sm:p-10 shadow-xl border border-[#E5D8B0] space-y-7">
            <div className="text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto border-2 border-amber-400 shadow-sm">
                <Clock className="w-8 h-8 animate-pulse" />
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1E293B] text-[#E5C158] text-xs font-bold uppercase tracking-wider">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Verifying Your Transfer</span>
              </span>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#1E293B]">
                Transfer Submitted — Please Wait a Moment
              </h1>
              <p className="text-sm sm:text-base text-[#334155] max-w-xl mx-auto leading-relaxed">
                Thank you, <strong className="text-[#1E293B]">{details.guestName}</strong>. Please wait a few seconds while our front desk confirms your bank transfer — or you can safely exit this page and wait for your confirmation email at{' '}
                <strong className="text-[#1E293B]">{details.guestEmail}</strong>.
              </p>
            </div>

            {/* Booking Reference Box */}
            <div className="p-5 rounded-2xl bg-[#1E293B] text-center border border-[#D4AF37] space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#E5C158] block">
                Your Booking Reference
              </span>
              <div className="inline-flex items-center gap-3">
                <span className="font-mono text-2xl sm:text-3xl font-bold tracking-widest text-white">
                  {details.reference}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('ref', details.reference)}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-[#E5C158] cursor-pointer transition-colors"
                  title="Copy reference"
                >
                  {copiedKey === 'ref' ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
              <p className="text-xs text-[#CBD5E1]">
                This page updates automatically as soon as our team confirms your payment.
              </p>
            </div>

            {/* Summary */}
            <div className="p-5 rounded-2xl bg-[#FDF8E7] border border-[#E5D8B0] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs sm:text-sm">
              <div>
                <span className="text-[#64748B] block text-xs">Suite</span>
                <strong className="text-[#1E293B]">{details.tierName}</strong>
                {displayRoomLabel && (
                  <span className="block text-xs text-[#475569]">{displayRoomLabel}</span>
                )}
              </div>
              <div>
                <span className="text-[#64748B] block text-xs">Check-In</span>
                <strong className="text-[#1E293B]">{formatDate(details.checkInDate)}</strong>
                <span className="block text-xs text-[#475569]">12:00 PM</span>
              </div>
              <div>
                <span className="text-[#64748B] block text-xs">Check-Out</span>
                <strong className="text-[#1E293B]">{formatDate(details.checkOutDate)}</strong>
                <span className="block text-xs text-[#475569]">12:00 PM</span>
              </div>
              <div>
                <span className="text-[#64748B] block text-xs">Amount Transferred</span>
                <strong className="text-gold-800 font-mono">
                  {formatCurrency(details.totalAmount)}
                </strong>
                <span className="block text-xs text-[#475569]">
                  {details.accountName || 'Paramount Place Integrated Services Reception'} ({details.bankName || 'Moniepoint'})
                </span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 flex items-start gap-3 text-xs sm:text-sm text-[#1E293B]">
              <Mail className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
              <span>
                You don&rsquo;t have to stay on this screen — once our front desk verifies your transfer, we will immediately email your confirmation (or escalation details if there&rsquo;s any issue) to <strong>{details.guestEmail}</strong>.
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
              <Link
                href="/"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-[#E5D8B0] hover:border-[#1E293B] text-[#1E293B] font-semibold text-sm transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Exit to Home Page</span>
              </Link>
              <a
                href={`tel:${ESCALATION_PHONE.replace(/\s+/g, '')}`}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] text-[#1E293B] font-semibold text-sm"
              >
                <Phone className="w-4 h-4 text-gold-700" />
                <span>Need Help? Call {ESCALATION_PHONE}</span>
              </a>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* STATE 2: CONFIRMED BY WORKER + CONFETTI */}
        {/* ============================================================ */}
        {status === 'confirmed' && (
          <div className="bg-white rounded-2xl p-6 sm:p-10 shadow-xl border border-[#D4AF37]/50 space-y-7">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-emerald-950">
                  Booking Successful! Transfer Verified &amp; Room Confirmed
                </p>
                <p className="text-xs text-emerald-800">
                  Your official confirmation email has been sent to{' '}
                  <strong>{details.guestEmail}</strong>.
                </p>
              </div>
            </div>

            <div className="text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto border-2 border-emerald-400 shadow-md">
                <CheckCircle2 className="w-9 h-9 stroke-[2.5]" />
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#1E293B]">
                We Await Your Splendid Arrival
              </h1>
              <p className="text-sm text-[#334155] max-w-lg mx-auto">
                Thank you, <strong className="text-[#1E293B]">{details.guestName}</strong>. Your stay at <strong>Paramount Place Hotel &amp; Suites</strong> is officially confirmed.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[#1E293B] text-center border border-[#D4AF37] space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#E5C158] block">
                Confirmed Booking Reference
              </span>
              <div className="inline-flex items-center gap-3">
                <span className="font-mono text-3xl font-bold tracking-widest text-white">
                  {details.reference}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('ref', details.reference)}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-[#E5C158] cursor-pointer"
                >
                  {copiedKey === 'ref' ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#FDF8E7] border border-[#E5D8B0] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs sm:text-sm">
              <div>
                <span className="text-[#64748B] block text-xs">Suite</span>
                <strong className="text-[#1E293B] flex items-center gap-1">
                  <BedDouble className="w-3.5 h-3.5 text-gold-700" />
                  {details.tierName}
                </strong>
                {displayRoomLabel && (
                  <span className="block text-xs text-[#475569]">{displayRoomLabel}</span>
                )}
              </div>
              <div>
                <span className="text-[#64748B] block text-xs">Check-In</span>
                <strong className="text-[#1E293B]">{formatDate(details.checkInDate)}</strong>
                <span className="block text-xs text-[#475569]">12:00 PM</span>
              </div>
              <div>
                <span className="text-[#64748B] block text-xs">Check-Out</span>
                <strong className="text-[#1E293B]">{formatDate(details.checkOutDate)}</strong>
                <span className="block text-xs text-[#475569]">12:00 PM</span>
              </div>
              <div>
                <span className="text-[#64748B] block text-xs">Amount Paid</span>
                <strong className="text-emerald-700 font-mono">
                  {formatCurrency(details.totalAmount)}
                </strong>
                <span className="block text-xs text-emerald-700 font-semibold">Verified</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-[#E5D8B0] hover:border-[#1E293B] text-[#1E293B] font-semibold text-sm cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print Confirmation</span>
              </button>

              <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
                <Link
                  href={details.manageUrl || '/manage'}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] font-bold text-sm"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Manage Booking</span>
                </Link>
                <Link
                  href="/"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#1E293B] font-bold text-sm"
                >
                  <span>Return Home</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* STATE 3: REJECTED BY WORKER + ESCALATION NUMBER */}
        {/* ============================================================ */}
        {status === 'cancelled' && (
          <div className="bg-white rounded-2xl p-6 sm:p-10 shadow-xl border border-rose-200 space-y-7">
            <div className="text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center mx-auto border-2 border-rose-300">
                <AlertCircle className="w-9 h-9" />
              </div>
              <span className="inline-block px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-bold uppercase tracking-wider">
                Transfer Not Confirmed
              </span>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#1E293B]">
                Reservation Could Not Be Confirmed
              </h1>
              <p className="text-sm text-[#334155] max-w-lg mx-auto leading-relaxed">
                Our front desk could not verify the bank transfer for reference{' '}
                <strong className="font-mono text-[#1E293B]">{details.reference}</strong>. We have also sent an update email to{' '}
                <strong>{details.guestEmail}</strong>.
              </p>
              {rejectionReason && (
                <p className="text-xs text-rose-700 bg-rose-50 inline-block px-3 py-1.5 rounded-lg border border-rose-200">
                  {rejectionReason}
                </p>
              )}
            </div>

            {/* Escalation Phone Number Card */}
            <div className="p-5 sm:p-6 rounded-2xl bg-[#FDF8E7] border-2 border-[#D4AF37] space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-gold-800 block">
                Further Escalation &amp; Payment Resolution
              </span>
              <p className="text-sm text-[#334155]">
                If you were already debited or have your bank transfer receipt, please reach out immediately with your booking reference (<strong>{details.reference}</strong>):
              </p>
              <div className="p-4 rounded-xl bg-white border border-[#E5D8B0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Phone className="w-5 h-5 text-gold-700 shrink-0" />
                  <span className="font-mono text-lg sm:text-xl font-bold text-[#1E293B]">
                    {ESCALATION_PHONE}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy('phone', ESCALATION_PHONE)}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#E5D8B0] text-xs font-bold text-[#1E293B] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedKey === 'phone' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                  <a
                    href={`tel:${ESCALATION_PHONE.replace(/\s+/g, '')}`}
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Call Now</span>
                  </a>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <Link
                href="/"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-[#E5D8B0] text-[#1E293B] font-semibold text-sm"
              >
                Return Home
              </Link>
              <Link
                href="/booking"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#1E293B] text-[#E5C158] font-bold text-sm"
              >
                <span>Try Booking Again</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
