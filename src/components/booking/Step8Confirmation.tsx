'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useHotelStore } from '@/store';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  CheckCircle2,
  Sparkles,
  KeyRound,
  Printer,
  ArrowRight,
  Copy,
  Check,
  Calendar,
  BedDouble,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/formatters';
import type { Reservation, Room } from '@/store/types';

interface Step8ConfirmationProps {
  reservation: Reservation;
  room: Room;
  accessCode: string;
  manageUrl?: string;
  onBookAnother?: () => void;
}

export const Step8Confirmation: React.FC<Step8ConfirmationProps> = ({
  reservation,
  room,
  accessCode,
  manageUrl,
  onBookAnother,
}) => {
  const router = useRouter();
  const setRole = useHotelStore((state) => state.setRole);
  const [copied, setCopied] = useState(false);

  const handleCopyCode = () => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(accessCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleEnterGuestPortal = () => {
    // Switch active demo role to Guest
    setRole('guest');
    router.push('/guest/dashboard');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  return (
    <div className="bg-white rounded-2xl p-6 sm:p-10 shadow-xl border border-gold-500/30 space-y-8 max-w-3xl mx-auto">
      {/* Top Success Crest */}
      <div className="text-center space-y-3">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto border-2 border-emerald-400 shadow-md">
          <CheckCircle2 className="w-9 h-9 stroke-[2.5]" />
        </div>
        <Badge variant="gold" size="md">Reservation Confirmed &amp; Payment Recorded</Badge>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#1E293B]">
          We Await Your Splendid Arrival
        </h1>
        <p className="text-xs sm:text-sm text-[#334155] max-w-lg mx-auto">
          Thank you, <strong className="text-[#1E293B]">{reservation.guestName}</strong>. Your stay at Paramount Place Hotel &amp; Suites has been confirmed.
        </p>
      </div>

      {/* Access Code Hero Banner */}
      <div className="bg-gradient-to-r from-navy-950 via-navy-900 to-navy-950 rounded-2xl p-6 sm:p-8 text-ivory-100 shadow-lg border border-gold-500/40 relative overflow-hidden text-center">
        <div className="absolute top-0 right-0 -mr-10 -mt-10 w-40 h-40 bg-gold-500/10 rounded-full blur-2xl" />
        
        <div className="relative z-10 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold-500/20 text-gold-400 text-xs font-semibold border border-gold-500/30">
            <KeyRound className="w-3.5 h-3.5" />
            <span>Digital Guest Portal Access Key</span>
          </div>

          <div>
            <p className="text-xs text-ivory-300">Your Unique 6-Character Alternating Passkey:</p>
            <div className="mt-2 inline-flex items-center gap-3 bg-[#1E293B]/90 px-6 py-3 rounded-xl border border-gold-400 shadow-inner">
              <span className="font-mono text-3xl sm:text-4xl font-bold tracking-widest text-gold-400">
                {accessCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-ivory-200 hover:text-white transition-colors"
                title="Copy Access Code"
              >
                {copied ? <Check className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5" />}
              </button>
            </div>
            {copied && <span className="block text-[11px] text-emerald-400 mt-1 font-medium">Copied to clipboard!</span>}
          </div>

          <div className="max-w-md mx-auto text-xs text-ivory-300 leading-relaxed font-light">
            This passkey immediately unlocks the <strong>Mobile Guest Portal</strong>, allowing you to browse menus, order room service, request private valet, and monitor your consolidated folio.
          </div>
        </div>
      </div>

      {/* Itemized Confirmation Receipt Details */}
      <div className="p-6 rounded-2xl bg-[#FDF8E7] border border-[#E5D8B0] space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5D8B0]/60">
          <div>
            <span className="text-charcoal-400 uppercase text-[10px] font-semibold block">Booking Reference</span>
            <strong className="text-sm font-mono font-bold text-[#1E293B]">{reservation.reference}</strong>
          </div>
          <div>
            <span className="text-charcoal-400 uppercase text-[10px] font-semibold block">Payment Status</span>
            <Badge variant="success" size="sm">
              {reservation.depositPaid >= reservation.totalAmount ? 'Fully Paid' : 'Deposit Paid'}
            </Badge>
          </div>
          <div>
            <span className="text-charcoal-400 uppercase text-[10px] font-semibold block">Total Amount</span>
            <strong className="text-sm font-serif font-bold text-gold-800">{formatCurrency(reservation.totalAmount)}</strong>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-1">
          <div>
            <span className="text-charcoal-400 block font-medium">Suite</span>
            <span className="font-semibold text-[#1E293B]">Room {room.roomNumber}</span>
            <span className="text-[#475569] block text-[11px]">{room.category}</span>
          </div>
          <div>
            <span className="text-charcoal-400 block font-medium">Check-In</span>
            <span className="font-semibold text-[#1E293B]">{formatDate(reservation.checkInDate)}</span>
            <span className="text-[#475569] block text-[11px]">12:00 PM – 12:00 AM</span>
          </div>
          <div>
            <span className="text-charcoal-400 block font-medium">Check-Out</span>
            <span className="font-semibold text-[#1E293B]">{formatDate(reservation.checkOutDate)}</span>
            <span className="text-[#475569] block text-[11px]">12:00 PM</span>
          </div>
          <div>
            <span className="text-charcoal-400 block font-medium">Deposit Credited</span>
            <span className="font-semibold text-emerald-800">{formatCurrency(reservation.depositPaid)}</span>
            <span className="text-[#475569] block text-[11px]">Online Ledger</span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Button
            variant="outline"
            size="md"
            onClick={handlePrint}
            leftIcon={<Printer className="w-4 h-4" />}
            className="w-full sm:w-auto"
          >
            Print Confirmation
          </Button>
          <Link href={manageUrl || '/manage'} className="w-full sm:w-auto">
            <Button
              variant="outline"
              size="md"
              leftIcon={<ExternalLink className="w-4 h-4" />}
              className="w-full sm:w-auto border-[#E5D8B0] hover:border-gold-400"
            >
              Manage Booking
            </Button>
          </Link>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          {onBookAnother ? (
            <Button
              variant="outline"
              size="md"
              onClick={onBookAnother}
              className="w-full sm:w-auto border-[#E5D8B0] hover:border-gold-400"
            >
              Reserve Another Stay
            </Button>
          ) : (
            <Link href="/" className="w-full sm:w-auto">
              <Button variant="ghost" size="md" className="w-full">
                Return Home
              </Button>
            </Link>
          )}

          <Button
            variant="primary"
            size="md"
            onClick={handleEnterGuestPortal}
            rightIcon={<ArrowRight className="w-4 h-4" />}
            className="w-full sm:w-auto bg-gold-600 hover:bg-gold-500 text-charcoal-950 font-bold px-6 shadow-md"
          >
            Enter Guest Portal
          </Button>
        </div>
      </div>
    </div>
  );
};
