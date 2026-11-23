'use client';

import React from 'react';
import { Users, ArrowRight, ArrowLeft, Plus, Minus } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface Step2GuestsProps {
  adults: number;
  childrenCount: number;
  onAdultsChange: (val: number) => void;
  onChildrenChange: (val: number) => void;
  onBack: () => void;
  onNext: () => void;
}

export const Step2Guests: React.FC<Step2GuestsProps> = ({
  adults,
  childrenCount,
  onAdultsChange,
  onChildrenChange,
  onBack,
  onNext,
}) => {
  const totalGuests = adults + childrenCount;

  return (
    <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-ivory-300 space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-bold text-charcoal-900">
          Step 2: Guest Count &amp; Occupancy
        </h2>
        <p className="text-xs text-charcoal-500 mt-1">
          Select the number of guests in your party to ensure appropriate suite capacity and tailored amenities.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
        {/* Adults Stepper */}
        <div className="p-5 rounded-2xl bg-ivory-50 border border-ivory-300 flex items-center justify-between">
          <div>
            <span className="block text-sm font-bold text-charcoal-900">Adult Guests</span>
            <span className="block text-xs text-charcoal-500">Ages 13 and above</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={adults <= 1}
              onClick={() => onAdultsChange(Math.max(1, adults - 1))}
              className="w-9 h-9 rounded-full bg-white border border-charcoal-300 flex items-center justify-center text-charcoal-700 hover:bg-ivory-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="font-serif text-xl font-bold text-charcoal-900 w-6 text-center">
              {adults}
            </span>
            <button
              type="button"
              disabled={adults >= 6}
              onClick={() => onAdultsChange(Math.min(6, adults + 1))}
              className="w-9 h-9 rounded-full bg-white border border-charcoal-300 flex items-center justify-center text-charcoal-700 hover:bg-ivory-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Children Stepper */}
        <div className="p-5 rounded-2xl bg-ivory-50 border border-ivory-300 flex items-center justify-between">
          <div>
            <span className="block text-sm font-bold text-charcoal-900">Children</span>
            <span className="block text-xs text-charcoal-500">Ages 0 – 12 (Cribs upon request)</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={childrenCount <= 0}
              onClick={() => onChildrenChange(Math.max(0, childrenCount - 1))}
              className="w-9 h-9 rounded-full bg-white border border-charcoal-300 flex items-center justify-center text-charcoal-700 hover:bg-ivory-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="font-serif text-xl font-bold text-charcoal-900 w-6 text-center">
              {childrenCount}
            </span>
            <button
              type="button"
              disabled={childrenCount >= 4}
              onClick={() => onChildrenChange(Math.min(4, childrenCount + 1))}
              className="w-9 h-9 rounded-full bg-white border border-charcoal-300 flex items-center justify-center text-charcoal-700 hover:bg-ivory-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-ivory-100 border border-ivory-300 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-gold-600" />
          <span className="text-charcoal-700 font-medium">
            Total Party Size: <strong className="text-charcoal-900 font-bold">{totalGuests} {totalGuests === 1 ? 'Guest' : 'Guests'}</strong>
          </span>
        </div>
        <span className="text-charcoal-500">
          Suites with capacity &ge; {totalGuests} will be displayed in Step 3.
        </span>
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
          Select Suite
        </Button>
      </div>
    </div>
  );
};
