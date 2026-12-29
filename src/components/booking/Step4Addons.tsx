'use client';

import React from 'react';
import { Car, Wine, Sparkles, Coffee, ArrowRight, ArrowLeft, Check } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/lib/formatters';

export interface BookingAddon {
  id: string;
  name: string;
  description: string;
  price: number;
  priceType: 'fixed' | 'per_night_guest';
}

export const AVAILABLE_ADDONS: BookingAddon[] = [
  {
    id: 'addon-transfer',
    name: 'Airport Luxury Chauffeured Transfer',
    description: 'Private airport pickup or drop-off in a bespoke Mercedes S-Class or Cadillac Escalade.',
    price: 85,
    priceType: 'fixed',
  },
  {
    id: 'addon-champagne',
    name: 'Chilled Champagne & Organic Strawberries',
    description: 'Veuve Clicquot Yellow Label on ice with Valrhona chocolate-dipped strawberries awaiting arrival.',
    price: 65,
    priceType: 'fixed',
  },
  {
    id: 'addon-spa',
    name: 'Executive Thermal Spa & Hydrotherapy Pass',
    description: 'Unlimited access to mineral baths, Himalayan salt saunas, and steam sanctuaries throughout stay.',
    price: 120,
    priceType: 'fixed',
  },
  {
    id: 'addon-breakfast',
    name: 'Daily Gourmet Breakfast Buffet',
    description: 'Chef-curated morning dining featuring pastries, artisanal eggs, organic juices, and barista coffee.',
    price: 35,
    priceType: 'per_night_guest',
  },
];

interface Step4AddonsProps {
  selectedAddonIds: string[];
  nights: number;
  totalGuests: number;
  onToggleAddon: (id: string) => void;
  onBack: () => void;
  onNext: () => void;
}

export const Step4Addons: React.FC<Step4AddonsProps> = ({
  selectedAddonIds,
  nights,
  totalGuests,
  onToggleAddon,
  onBack,
  onNext,
}) => {
  const getAddonCost = (addon: BookingAddon) => {
    if (addon.priceType === 'per_night_guest') {
      return addon.price * nights * totalGuests;
    }
    return addon.price;
  };

  const totalAddonsCost = selectedAddonIds.reduce((sum, id) => {
    const addon = AVAILABLE_ADDONS.find((a) => a.id === id);
    return sum + (addon ? getAddonCost(addon) : 0);
  }, 0);

  return (
    <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-[#E5D8B0] space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-2xl font-bold text-[#1E293B]">
            Step 4: Luxury Add-On Experiences
          </h2>
          <p className="text-xs text-[#475569] mt-1">
            Elevate your stay with signature hospitality enhancements and bespoke dining inclusions.
          </p>
        </div>
        <div className="text-right">
          <span className="text-[11px] text-[#475569] block">Add-ons Subtotal</span>
          <span className="font-serif text-xl font-bold text-gold-700">
            {formatCurrency(totalAddonsCost)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
        {AVAILABLE_ADDONS.map((addon) => {
          const isSelected = selectedAddonIds.includes(addon.id);
          const computedPrice = getAddonCost(addon);

          return (
            <div
              key={addon.id}
              onClick={() => onToggleAddon(addon.id)}
              className={`p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                isSelected
                  ? 'border-gold-500 bg-gold-50/30 ring-2 ring-gold-400 shadow-sm'
                  : 'border-[#E5D8B0] bg-white hover:border-gold-300'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-gold-500 text-charcoal-950 font-bold'
                          : 'bg-ivory-200 text-[#1E293B]'
                      }`}
                    >
                      {addon.id === 'addon-transfer' && <Car className="w-5 h-5" />}
                      {addon.id === 'addon-champagne' && <Wine className="w-5 h-5" />}
                      {addon.id === 'addon-spa' && <Sparkles className="w-5 h-5" />}
                      {addon.id === 'addon-breakfast' && <Coffee className="w-5 h-5" />}
                    </div>
                    <div>
                      <h3 className="font-serif text-sm font-bold text-[#1E293B]">
                        {addon.name}
                      </h3>
                      <span className="text-[11px] text-[#475569]">
                        {addon.priceType === 'per_night_guest'
                          ? `${formatCurrency(addon.price)} / guest / day`
                          : 'One-time per stay'}
                      </span>
                    </div>
                  </div>

                  <div
                    className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors shrink-0 ${
                      isSelected
                        ? 'bg-gold-600 border-gold-600 text-white'
                        : 'border-charcoal-300 bg-white'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </div>

                <p className="text-xs text-[#334155] leading-relaxed pl-12">
                  {addon.description}
                </p>
              </div>

              <div className="pt-3 border-t border-[#E5D8B0]/60 mt-3 flex justify-between items-baseline text-xs pl-12">
                <span className="text-[#475569]">
                  {addon.priceType === 'per_night_guest'
                    ? `(${formatCurrency(addon.price)} × ${nights}n × ${totalGuests}g)`
                    : 'Flat rate'}
                </span>
                <span className="font-serif text-base font-bold text-gold-700">
                  {formatCurrency(computedPrice)}
                </span>
              </div>
            </div>
          );
        })}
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
          Guest Details
        </Button>
      </div>
    </div>
  );
};
