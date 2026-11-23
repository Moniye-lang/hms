'use client';

import React from 'react';
import { Check } from 'lucide-react';

interface BookingProgressBarProps {
  currentStep: number;
  totalSteps: number;
  stepLabels: string[];
}

export const BookingProgressBar: React.FC<BookingProgressBarProps> = ({
  currentStep,
  totalSteps,
  stepLabels,
}) => {
  return (
    <div className="w-full bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-ivory-300 mb-8">
      {/* Mobile step indicator */}
      <div className="sm:hidden flex items-center justify-between text-xs mb-2">
        <span className="font-semibold text-charcoal-700">
          Step {currentStep} of {totalSteps}: {stepLabels[currentStep - 1]}
        </span>
        <span className="text-gold-700 font-bold">{Math.round((currentStep / totalSteps) * 100)}%</span>
      </div>

      {/* Progress Track */}
      <div className="hidden sm:flex items-center justify-between relative">
        <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-1 bg-ivory-300 z-0" />
        <div
          className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-gold-500 z-0 transition-all duration-500"
          style={{ width: `${((currentStep - 1) / (totalSteps - 1)) * 100}%` }}
        />

        {stepLabels.map((label, index) => {
          const stepNumber = index + 1;
          const isCompleted = stepNumber < currentStep;
          const isCurrent = stepNumber === currentStep;

          return (
            <div key={label} className="relative z-10 flex flex-col items-center">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                  isCompleted
                    ? 'bg-gold-500 text-charcoal-950 ring-4 ring-gold-100'
                    : isCurrent
                    ? 'bg-navy-900 text-ivory-50 ring-4 ring-gold-400 shadow-md scale-110'
                    : 'bg-ivory-200 text-charcoal-400 border border-ivory-300'
                }`}
              >
                {isCompleted ? <Check className="w-4 h-4 stroke-[3]" /> : stepNumber}
              </div>
              <span
                className={`mt-2 text-[11px] font-medium hidden md:block whitespace-nowrap ${
                  isCurrent
                    ? 'text-charcoal-950 font-bold'
                    : isCompleted
                    ? 'text-gold-800'
                    : 'text-charcoal-400'
                }`}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>

      {/* Mobile bar */}
      <div className="sm:hidden w-full h-2 bg-ivory-200 rounded-full overflow-hidden mt-1">
        <div
          className="h-full bg-gold-500 transition-all duration-300"
          style={{ width: `${(currentStep / totalSteps) * 100}%` }}
        />
      </div>
    </div>
  );
};
