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
    <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-[#E5D8B0] space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-bold text-[#1E293B]">
          Step 2: Guest Count &amp; Occupancy
        </h2>
        <p className="text-xs text-[#475569] mt-1">
          Select the number of guests in your party to ensure appropriate suite capacity and tailored amenities.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
        {/* Adults Stepper */}
        <div className="p-5 rounded-2xl bg-[#FDF8E7] border border-[#E5D8B0] flex items-center justify-between">
          <div>
            <span className="block text-sm font-bold text-[#1E293B]">Adult Guests</span>
            <span className="block text-xs text-[#475569]">Ages 13 and above</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={adults <= 1}
              onClick={() => onAdultsChange(Math.max(1, adults - 1))}
              className="w-9 h-9 rounded-full bg-white border border-charcoal-300 flex items-center justify-center text-[#1E293B] hover:bg-ivory-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="font-serif text-xl font-bold text-[#1E293B] w-6 text-center">
              {adults}
            </span>
            <button
              type="button"
              disabled={totalGuests >= 4}
              onClick={() => onAdultsChange(Math.min(4 - childrenCount, adults + 1))}
              className="w-9 h-9 rounded-full bg-white border border-charcoal-300 flex items-center justify-center text-[#1E293B] hover:bg-ivory-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Children Stepper */}
        <div className="p-5 rounded-2xl bg-[#FDF8E7] border border-[#E5D8B0] flex items-center justify-between">
          <div>
            <span className="block text-sm font-bold text-[#1E293B]">Children</span>
            <span className="block text-xs text-[#475569]">Ages 0 – 12 (Cribs upon request)</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={childrenCount <= 0}
              onClick={() => onChildrenChange(Math.max(0, childrenCount - 1))}
              className="w-9 h-9 rounded-full bg-white border border-charcoal-300 flex items-center justify-center text-[#1E293B] hover:bg-ivory-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="font-serif text-xl font-bold text-[#1E293B] w-6 text-center">
              {childrenCount}
            </span>
            <button
              type="button"
              disabled={totalGuests >= 4}
              onClick={() => onChildrenChange(Math.min(4 - adults, childrenCount + 1))}
              className="w-9 h-9 rounded-full bg-white border border-charcoal-300 flex items-center justify-center text-[#1E293B] hover:bg-ivory-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-gold-600" />
          <span className="text-[#1E293B] font-medium">
            Total Party Size: <strong className="text-[#1E293B] font-bold">{totalGuests} {totalGuests === 1 ? 'Guest' : 'Guests'}</strong>
          </span>
        </div>
        <span className="text-[#475569]">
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
