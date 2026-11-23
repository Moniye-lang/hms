'use client';

import React from 'react';
import { Calendar, AlertCircle, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { calculateNights, isValidDateRange, formatDateRange, getTodayDateString, getTomorrowDateString } from '@/lib/dateUtils';

interface Step1DatesProps {
  checkInDate: string;
  checkOutDate: string;
  onDatesChange: (checkIn: string, checkOut: string) => void;
  onNext: () => void;
}

export const Step1Dates: React.FC<Step1DatesProps> = ({
  checkInDate,
  checkOutDate,
  onDatesChange,
  onNext,
}) => {
  const isValid = isValidDateRange(checkInDate, checkOutDate);
  const nights = calculateNights(checkInDate, checkOutDate);
  const minDate = getTodayDateString();

  const handleCheckInChange = (newCheckIn: string) => {
    // If new check-in is >= current check-out, bump check-out to newCheckIn + 1 day
    if (newCheckIn >= checkOutDate) {
      const nextDay = new Date(newCheckIn);
      nextDay.setDate(nextDay.getDate() + 1);
      onDatesChange(newCheckIn, nextDay.toISOString().split('T')[0]);
    } else {
      onDatesChange(newCheckIn, checkOutDate);
    }
  };

  return (
    <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-ivory-300 space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-bold text-charcoal-900">
          Step 1: Select Stay Dates
        </h2>
        <p className="text-xs text-charcoal-500 mt-1">
          Specify your arrival and departure dates to verify suite availability and calculate nightly rates.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
        <div className="space-y-2">
          <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-gold-600" />
            Check-In Date
          </label>
          <input
            type="date"
            required
            min={minDate}
            value={checkInDate}
            onChange={(e) => handleCheckInChange(e.target.value)}
            className="w-full px-4 py-3 text-sm font-medium rounded-xl border border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500 shadow-sm"
          />
          <span className="text-[11px] text-charcoal-400">Guaranteed check-in from 3:00 PM EST</span>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-gold-600" />
            Check-Out Date
          </label>
          <input
            type="date"
            required
            min={checkInDate || getTomorrowDateString()}
            value={checkOutDate}
            onChange={(e) => onDatesChange(checkInDate, e.target.value)}
            className="w-full px-4 py-3 text-sm font-medium rounded-xl border border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500 shadow-sm"
          />
          <span className="text-[11px] text-charcoal-400">Check-out until 11:00 AM EST</span>
        </div>
      </div>

      {!isValid && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Check-out date must be at least one day after check-in date.</span>
        </div>
      )}

      {isValid && (
        <div className="p-4 rounded-xl bg-ivory-100 border border-ivory-300 flex items-center justify-between text-xs">
          <div>
            <span className="text-charcoal-500 block">Stay Duration</span>
            <strong className="text-charcoal-900 font-semibold">{formatDateRange(checkInDate, checkOutDate)}</strong>
          </div>
          <div className="text-right">
            <span className="font-serif text-lg font-bold text-gold-700">{nights}</span>
            <span className="text-charcoal-500"> {nights === 1 ? 'Night' : 'Nights'}</span>
          </div>
        </div>
      )}

      <div className="pt-4 flex justify-end">
        <Button
          variant="primary"
          size="md"
          disabled={!isValid}
          onClick={onNext}
          rightIcon={<ArrowRight className="w-4 h-4" />}
          className="bg-gold-600 hover:bg-gold-500 text-charcoal-950 font-bold px-6"
        >
          Continue to Guests
        </Button>
      </div>
    </div>
  );
};
