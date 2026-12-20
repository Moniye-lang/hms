'use client';

import React from 'react';
import { Calendar, Users, BedDouble, ShieldCheck, ArrowRight, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { AVAILABLE_ADDONS, type BookingAddon } from './Step4Addons';
import type { Room } from '@/store/types';
import type { GuestInfoData } from './Step5GuestInfo';

interface Step6ReviewProps {
  room: Room;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  totalGuests: number;
  selectedAddonIds: string[];
  guestInfo: GuestInfoData;
  depositChoice: 'full' | 'deposit';
  onDepositChoiceChange: (choice: 'full' | 'deposit') => void;
  onBack: () => void;
  onNext: () => void;
}

export const Step6Review: React.FC<Step6ReviewProps> = ({
  room,
  checkInDate,
  checkOutDate,
  nights,
  totalGuests,
  selectedAddonIds,
  guestInfo,
  depositChoice,
  onDepositChoiceChange,
  onBack,
  onNext,
}) => {
  const roomSubtotal = room.nightlyRate * nights;

  const selectedAddons = AVAILABLE_ADDONS.filter((a) => selectedAddonIds.includes(a.id));
  const addonsTotal = selectedAddons.reduce((sum, a) => {
    const cost = a.priceType === 'per_night_guest' ? a.price * nights * totalGuests : a.price;
    return sum + cost;
  }, 0);

  const taxableTotal = roomSubtotal + addonsTotal;
  const tax = Math.round(taxableTotal * 0.1 * 100) / 100;
  const grandTotal = taxableTotal + tax;
  const depositAmount = Math.min(500, Math.round(grandTotal * 0.25));

  const amountToPayNow = depositChoice === 'full' ? grandTotal : depositAmount;

  return (
    <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-[#E5D8B0] space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-bold text-[#1E293B]">
          Step 6: Review Reservation Details
        </h2>
        <p className="text-xs text-[#475569] mt-1">
          Verify your booking parameters, guest contact, and itemized financial charges before simulated payment.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
        {/* Stay & Room Summary */}
        <div className="p-5 rounded-2xl bg-[#FDF8E7] border border-[#E5D8B0] space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
              Selected Accommodations
            </span>
            <Badge variant="gold" size="sm">Suite {room.roomNumber}</Badge>
          </div>

          <div>
            <h3 className="font-serif text-xl font-bold text-[#1E293B]">{room.category}</h3>
            <p className="text-xs text-[#475569] mt-0.5">Floor {room.floor} • {room.bedConfiguration}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-[#E5D8B0]/60">
            <div>
              <span className="text-charcoal-400 block">Check-In</span>
              <strong className="text-charcoal-800">{formatDate(checkInDate)}</strong>
              <span className="text-[10px] text-[#475569] block">12:00 PM – 12:00 AM</span>
            </div>
            <div>
              <span className="text-charcoal-400 block">Check-Out</span>
              <strong className="text-charcoal-800">{formatDate(checkOutDate)}</strong>
              <span className="text-[10px] text-[#475569] block">Until 11:00 AM</span>
            </div>
            <div>
              <span className="text-charcoal-400 block">Total Nights</span>
              <strong className="text-charcoal-800">{nights} {nights === 1 ? 'Night' : 'Nights'}</strong>
            </div>
            <div>
              <span className="text-charcoal-400 block">Total Guests</span>
              <strong className="text-charcoal-800">{totalGuests} {totalGuests === 1 ? 'Guest' : 'Guests'}</strong>
            </div>
          </div>

          {/* Primary Guest Info */}
          <div className="pt-3 border-t border-[#E5D8B0]/60 text-xs space-y-1">
            <span className="text-charcoal-400 block font-semibold uppercase text-[10px]">
              Guest of Record
            </span>
            <p className="font-semibold text-[#1E293B]">
              {guestInfo.title} {guestInfo.firstName} {guestInfo.lastName}
            </p>
            <p className="text-[#334155]">{guestInfo.email} • {guestInfo.phone}</p>
            {guestInfo.specialRequests && (
              <p className="text-[11px] text-[#475569] italic mt-1">
                &ldquo;{guestInfo.specialRequests}&rdquo;
              </p>
            )}
          </div>
        </div>

        {/* Itemized Financial Charges */}
        <div className="p-5 rounded-2xl bg-[#FDF8E7] border border-[#E5D8B0] space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                Itemized Summary
              </span>
              <span className="text-[11px] text-[#475569] font-mono">USD</span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between items-center text-charcoal-800">
                <span>
                  Suite {room.roomNumber} ({nights} night{nights > 1 ? 's' : ''} @ {formatCurrency(room.nightlyRate)})
                </span>
                <span className="font-mono font-medium">{formatCurrency(roomSubtotal)}</span>
              </div>

              {selectedAddons.map((addon) => {
                const cost = addon.priceType === 'per_night_guest' ? addon.price * nights * totalGuests : addon.price;
                return (
                  <div key={addon.id} className="flex justify-between items-center text-[#1E293B] pl-2 border-l-2 border-gold-400">
                    <span>{addon.name}</span>
                    <span className="font-mono font-medium">{formatCurrency(cost)}</span>
                  </div>
                );
              })}

              <div className="flex justify-between items-center text-[#334155] pt-2 border-t border-[#E5D8B0]/60">
                <span>Subtotal Charges</span>
                <span className="font-mono font-medium">{formatCurrency(taxableTotal)}</span>
              </div>

              <div className="flex justify-between items-center text-[#334155]">
                <span>State &amp; City Occupancy Tax (10%)</span>
                <span className="font-mono font-medium">{formatCurrency(tax)}</span>
              </div>

              <div className="flex justify-between items-baseline pt-3 border-t border-[#E5D8B0]">
                <span className="text-sm font-bold text-[#1E293B]">Grand Total</span>
                <span className="font-serif text-2xl font-bold text-gold-700 font-mono">
                  {formatCurrency(grandTotal)}
                </span>
              </div>
            </div>
          </div>

          {/* Deposit Selection Choice */}
          <div className="pt-4 border-t border-[#E5D8B0]/60 space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#334155] block">
              Payment Allocation
            </span>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <label
                onClick={() => onDepositChoiceChange('full')}
                className={`p-2.5 rounded-xl border cursor-pointer flex flex-col justify-between ${
                  depositChoice === 'full'
                    ? 'border-gold-500 bg-white ring-2 ring-gold-400'
                    : 'border-[#E5D8B0] bg-[#FBF5DF] hover:bg-white'
                }`}
              >
                <span className="font-bold text-[#1E293B]">Pay Full Amount</span>
                <span className="font-mono text-gold-700 font-bold">{formatCurrency(grandTotal)}</span>
              </label>

              <label
                onClick={() => onDepositChoiceChange('deposit')}
                className={`p-2.5 rounded-xl border cursor-pointer flex flex-col justify-between ${
                  depositChoice === 'deposit'
                    ? 'border-gold-500 bg-white ring-2 ring-gold-400'
                    : 'border-[#E5D8B0] bg-[#FBF5DF] hover:bg-white'
                }`}
              >
                <span className="font-bold text-[#1E293B]">Advance Deposit</span>
                <span className="font-mono text-gold-700 font-bold">{formatCurrency(depositAmount)}</span>
              </label>
            </div>
            <span className="text-[10px] text-[#475569] block">
              {depositChoice === 'deposit'
                ? `Remaining balance of ${formatCurrency(grandTotal - depositAmount)} payable at check-in or checkout.`
                : 'Folio accommodation balance will be fully settled upon reservation confirmation.'}
            </span>
          </div>
        </div>
      </div>

      <div className="pt-4 flex items-center justify-between">
        <Button variant="ghost" size="md" onClick={onBack} leftIcon={<ArrowLeft className="w-4 h-4" />}>
          Back
        </Button>
        <Button
          variant="primary"
          size="md"
          onClick={onNext}
          rightIcon={<ArrowRight className="w-4 h-4" />}
          className="bg-gold-600 hover:bg-gold-500 text-charcoal-950 font-bold px-6"
        >
          Proceed to Payment ({formatCurrency(amountToPayNow)})
        </Button>
      </div>
    </div>
  );
};
