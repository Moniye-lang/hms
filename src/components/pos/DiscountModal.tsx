'use client';

import React, { useState } from 'react';
import { Percent, Tag, Check, ShieldAlert } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/lib/formatters';

export interface DiscountModalProps {
  isOpen: boolean;
  onClose: () => void;
  subtotal: number;
  onApplyDiscount: (discountAmount: number, discountReason: string) => void;
}

export const DiscountModal: React.FC<DiscountModalProps> = ({
  isOpen,
  onClose,
  subtotal,
  onApplyDiscount,
}) => {
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState<number>(10);
  const [reason, setReason] = useState<string>('VIP Courtesy (10%)');
  const [authNote, setAuthNote] = useState<string>('');

  const presetDiscounts = [
    { label: 'VIP Courtesy (10%)', type: 'percent' as const, value: 10 },
    { label: 'Hotel Staff Dining (15%)', type: 'percent' as const, value: 15 },
    { label: 'Executive Loyalty (20%)', type: 'percent' as const, value: 20 },
    { label: 'Manager Comp (100%)', type: 'percent' as const, value: 100 },
  ];

  const calculatedDiscount =
    discountType === 'percent'
      ? Math.min(subtotal, Math.round(((subtotal * discountValue) / 100) * 100) / 100)
      : Math.min(subtotal, discountValue);

  const handleSelectPreset = (preset: typeof presetDiscounts[0]) => {
    setDiscountType(preset.type);
    setDiscountValue(preset.value);
    setReason(preset.label);
  };

  const handleConfirm = () => {
    if (calculatedDiscount <= 0) return;
    const finalReason = authNote.trim() ? `${reason} — ${authNote.trim()}` : reason;
    onApplyDiscount(calculatedDiscount, finalReason);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <Tag className="w-5 h-5 text-gold-600" />
          <span>Apply Authorized Order Discount</span>
        </div>
      }
      description="Select a pre-authorized discount tier or input a manager override rate."
      maxWidth="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="gold"
            onClick={handleConfirm}
            disabled={calculatedDiscount <= 0}
            className="flex items-center gap-2"
          >
            <Check className="w-4 h-4" />
            Apply Discount ({formatCurrency(calculatedDiscount)})
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Preset options */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-500 mb-2">
            Standard Authorized Discounts
          </label>
          <div className="grid grid-cols-2 gap-2">
            {presetDiscounts.map((preset) => {
              const isSelected =
                reason === preset.label &&
                discountType === preset.type &&
                discountValue === preset.value;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`p-3 rounded-lg border text-left transition-all ${
                    isSelected
                      ? 'border-gold-500 bg-gold-50/50 text-charcoal-900 shadow-sm'
                      : 'border-ivory-300 hover:border-ivory-400 bg-white text-charcoal-700'
                  }`}
                >
                  <div className="font-medium text-xs text-charcoal-900">{preset.label}</div>
                  <div className="text-xs text-gold-700 font-semibold mt-0.5">
                    -{preset.value}% off
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Discount override */}
        <div className="pt-2 border-t border-ivory-200">
          <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-500 mb-2">
            Custom Override
          </label>
          <div className="flex items-center gap-3">
            <div className="flex rounded-lg border border-ivory-300 overflow-hidden bg-ivory-100 p-0.5">
              <button
                type="button"
                onClick={() => setDiscountType('percent')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                  discountType === 'percent'
                    ? 'bg-white text-charcoal-900 shadow-xs'
                    : 'text-charcoal-600 hover:text-charcoal-900'
                }`}
              >
                % Percent
              </button>
              <button
                type="button"
                onClick={() => setDiscountType('fixed')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                  discountType === 'fixed'
                    ? 'bg-white text-charcoal-900 shadow-xs'
                    : 'text-charcoal-600 hover:text-charcoal-900'
                }`}
              >
                $ Fixed
              </button>
            </div>

            <div className="relative flex-1">
              <input
                type="number"
                min="0"
                max={discountType === 'percent' ? 100 : subtotal}
                step={discountType === 'percent' ? 1 : 0.5}
                value={discountValue}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  setDiscountValue(val);
                  setReason(
                    discountType === 'percent' ? `Custom Override (${val}%)` : `Custom Override ($${val})`
                  );
                }}
                className="w-full px-3 py-2 text-sm border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500"
              />
              <span className="absolute right-3 top-2.5 text-xs text-charcoal-400">
                {discountType === 'percent' ? '%' : 'USD'}
              </span>
            </div>
          </div>
        </div>

        {/* Authorization Note */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-500 mb-1">
            Manager Authorization / Reason Note
          </label>
          <input
            type="text"
            value={authNote}
            onChange={(e) => setAuthNote(e.target.value)}
            placeholder="e.g. Authorized by GM John Doe / Guest VIP Table"
            className="w-full px-3 py-2 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500"
          />
        </div>

        {/* Summary preview */}
        <div className="bg-ivory-100 rounded-lg p-3 text-xs border border-ivory-200 flex justify-between items-center">
          <div>
            <span className="text-charcoal-500">Order Subtotal:</span>{' '}
            <span className="font-semibold text-charcoal-900">{formatCurrency(subtotal)}</span>
          </div>
          <div className="text-right">
            <span className="text-charcoal-500">Discount Saving:</span>{' '}
            <span className="font-bold text-danger-600">-{formatCurrency(calculatedDiscount)}</span>
          </div>
        </div>
      </div>
    </Modal>
  );
};
