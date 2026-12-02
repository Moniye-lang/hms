'use client';

import React, { useState } from 'react';
import { useHotelStore } from '@/store';
import type { Stay } from '@/store/types';
import { KeyRound, Copy, Check, ShieldCheck, Info, Phone, RefreshCw, Sparkles } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

export interface AccessCodeWidgetProps {
  variant?: 'pill' | 'card';
  stay?: Stay;
  className?: string;
  onCodeCopied?: (code: string) => void;
}

export const AccessCodeWidget: React.FC<AccessCodeWidgetProps> = ({
  variant = 'card',
  stay: propStay,
  className = '',
  onCodeCopied,
}) => {
  const activeStays = useHotelStore((state) => state.activeStays);
  const addNotification = useHotelStore((state) => state.addNotification);

  // Find active stay for Alexander Vance (or primary active stay)
  const currentStay =
    propStay ||
    activeStays.find((s) => s.status === 'active' && (s.guestName?.includes('Vance') || s.roomNumber === '304')) ||
    activeStays.find((s) => s.status === 'active') ||
    activeStays[0];

  const code = currentStay?.accessCode || 'H7K4P9';
  const roomNumber = currentStay?.roomNumber || '304';
  const guestName = currentStay?.guestName || 'Alexander Vance';
  const isActive = currentStay?.accessCodeStatus !== 'EXPIRED';

  const [copied, setCopied] = useState(false);
  const [isRecoveryOpen, setIsRecoveryOpen] = useState(false);
  const [recoveryRequested, setRecoveryRequested] = useState(false);

  const handleCopy = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      }
    } catch {
      // Graceful fallback for non-secure / test environments
    }
    setCopied(true);
    if (onCodeCopied) {
      onCodeCopied(code);
    }
    setTimeout(() => setCopied(false), 2200);
  };

  const handleRequestRecoveryAssistance = () => {
    addNotification({
      type: 'system',
      title: 'Access Code Assistance Dispatched',
      message: `Front Desk dispatched access code verification for ${guestName} (Room ${roomNumber}). Code confirmed: ${code}.`,
      priority: 'high',
    });
    setRecoveryRequested(true);
  };

  // 1. Compact Pill Variant (Header or Bar)
  if (variant === 'pill') {
    return (
      <>
        <div
          data-testid="access-code-pill"
          onClick={handleCopy}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && handleCopy()}
          title="Click to copy keyless access code"
          className={`group inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-charcoal-900/90 hover:bg-charcoal-800 border border-gold-400/50 text-gold-400 hover:text-gold-300 transition-all duration-200 cursor-pointer shadow-sm hover:shadow-gold-glow ${className}`}
        >
          <KeyRound className="w-3.5 h-3.5 text-gold-400 group-hover:scale-110 transition-transform" />
          <span className="font-mono text-xs font-bold tracking-wider text-ivory-100">{code}</span>
          <span className="text-[10px] text-charcoal-400 border-l border-charcoal-700 pl-1.5 flex items-center gap-1">
            {copied ? (
              <span className="text-emerald-400 font-medium inline-flex items-center gap-0.5 animate-pulse">
                <Check className="w-3 h-3" /> Copied
              </span>
            ) : (
              <Copy className="w-3 h-3 text-charcoal-400 group-hover:text-gold-300" />
            )}
          </span>
        </div>

        {/* Modal when user needs recovery */}
        <RecoveryModal
          isOpen={isRecoveryOpen}
          onClose={() => {
            setIsRecoveryOpen(false);
            setRecoveryRequested(false);
          }}
          guestName={guestName}
          roomNumber={roomNumber}
          code={code}
          onCopy={handleCopy}
          copied={copied}
          recoveryRequested={recoveryRequested}
          onRequestAssistance={handleRequestRecoveryAssistance}
        />
      </>
    );
  }

  // 2. Full Card Variant (Dashboard & Keyless Section)
  return (
    <>
      <div
        data-testid="access-code-card"
        className={`relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#121826] via-[#0E131F] to-[#0A0D15] border border-gold-500/30 p-5 shadow-[0_8px_30px_rgba(0,0,0,0.45)] text-ivory-100 ${className}`}
      >
        {/* Subtle decorative gold glow */}
        <div className="absolute top-0 right-0 w-44 h-44 bg-[radial-gradient(circle_at_top_right,rgba(212,175,55,0.12),transparent_70%)] pointer-events-none" />

        <div className="flex items-center justify-between pb-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center text-gold-400 shadow-sm">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold tracking-wider text-gold-400 uppercase font-serif">
                Keyless Suite Passcode
              </h3>
              <p className="text-[11px] text-stone-400">Door &bull; Lounge &bull; Private Elevator</p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${
              isActive
                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
            {isActive ? `Suite ${roomNumber} Active` : 'Expired'}
          </span>
        </div>

        {/* Segmented Monospace Code Display (LNLNLN) */}
        <div className="my-5 flex flex-col items-center justify-center text-center">
          <div
            onClick={handleCopy}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && handleCopy()}
            data-testid="access-code-display"
            title="Click to copy passcode to clipboard"
            className="group cursor-pointer relative px-5 py-3 rounded-2xl bg-[#070B14]/80 border border-gold-500/35 hover:border-gold-400 hover:shadow-[0_0_25px_rgba(212,175,55,0.25)] transition-all duration-300 flex items-center gap-3 shadow-inner active:scale-98"
          >
            {/* Segmented character cells */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              {code.split('').map((char, idx) => (
                <span
                  key={idx}
                  className={`font-mono text-2xl sm:text-3xl font-extrabold w-8 h-10 sm:w-9 sm:h-11 rounded-lg flex items-center justify-center ${
                    idx % 2 === 0
                      ? 'text-gold-300 bg-gold-500/10 border border-gold-500/20'
                      : 'text-white bg-white/5 border border-white/10'
                  }`}
                >
                  {char}
                </span>
              ))}
            </div>

            <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-stone-300 group-hover:bg-gold-500 group-hover:text-charcoal-950 transition-colors shrink-0">
              {copied ? <Check className="w-4 h-4 text-emerald-400 group-hover:text-charcoal-950" /> : <Copy className="w-4 h-4" />}
            </div>
          </div>
          <p className="text-[11px] text-stone-400 mt-2.5 flex items-center gap-1.5 font-sans">
            {copied ? (
              <span className="text-emerald-400 font-medium inline-flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> Passcode copied to clipboard!
              </span>
            ) : (
              <span>Tap code to copy or enter on door keypad</span>
            )}
          </p>
        </div>

        {/* Details & Recovery CTA */}
        <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-stone-400">
          <span className="text-[11px] leading-tight text-stone-400 pr-2">
            Valid through checkout for Suite {roomNumber}
          </span>
          <button
            type="button"
            onClick={() => setIsRecoveryOpen(true)}
            data-testid="lost-code-btn"
            className="text-[11px] font-semibold text-gold-400 hover:text-gold-300 underline underline-offset-2 shrink-0 transition-colors cursor-pointer"
          >
            Lost Access Code?
          </button>
        </div>
      </div>

      <RecoveryModal
        isOpen={isRecoveryOpen}
        onClose={() => {
          setIsRecoveryOpen(false);
          setRecoveryRequested(false);
        }}
        guestName={guestName}
        roomNumber={roomNumber}
        code={code}
        onCopy={handleCopy}
        copied={copied}
        recoveryRequested={recoveryRequested}
        onRequestAssistance={handleRequestRecoveryAssistance}
      />
    </>
  );
};

interface RecoveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  guestName: string;
  roomNumber: string;
  code: string;
  onCopy: () => void;
  copied: boolean;
  recoveryRequested: boolean;
  onRequestAssistance: () => void;
}

const RecoveryModal: React.FC<RecoveryModalProps> = ({
  isOpen,
  onClose,
  guestName,
  roomNumber,
  code,
  onCopy,
  copied,
  recoveryRequested,
  onRequestAssistance,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2 text-charcoal-900 font-serif">
          <ShieldCheck className="w-5 h-5 text-gold-600" />
          <span>Access Code Recovery</span>
        </div>
      }
      description="Instant keyless suite access recovery for registered hotel guests."
      maxWidth="md"
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button variant="gold" size="sm" onClick={onCopy}>
            {copied ? 'Copied!' : 'Copy Code'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-1 text-sm text-charcoal-800">
        <div className="p-3 rounded-lg bg-ivory-200/80 border border-ivory-300 flex items-center justify-between">
          <div>
            <p className="text-xs text-charcoal-500 uppercase tracking-wide">Registered Guest</p>
            <p className="font-semibold text-charcoal-900">{guestName}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-charcoal-500 uppercase tracking-wide">Assigned Suite</p>
            <p className="font-semibold text-gold-700">Room {roomNumber}</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-charcoal-900 text-ivory-100 border border-gold-500/30 text-center">
          <p className="text-xs text-gold-400 font-medium uppercase tracking-wider mb-1">
            Your Active Keyless Passcode
          </p>
          <p
            data-testid="recovery-code-display"
            className="font-mono text-3xl font-extrabold tracking-[0.35em] text-white my-2 select-all"
          >
            {code}
          </p>
          <p className="text-[11px] text-charcoal-300">
            This 6-character code matches your registered booking and will open Room {roomNumber}&apos;s smart door lock.
          </p>
        </div>

        <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Keypad Instructions:</p>
            <p>1. Wake door lock keypad by touching the screen with your palm.</p>
            <p>2. Enter your 6-character code <strong className="font-mono text-amber-950">{code}</strong>.</p>
            <p>3. Wait for green chime and turn door handle.</p>
          </div>
        </div>

        {recoveryRequested ? (
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Assistance alert sent! Front Desk concierge notified.</span>
          </div>
        ) : (
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-charcoal-600">Still unable to unlock door?</span>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Phone className="w-3.5 h-3.5" />}
              onClick={onRequestAssistance}
            >
              Contact Front Desk
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
};
