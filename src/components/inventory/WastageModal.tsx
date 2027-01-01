'use client';

import React, { useState, useEffect } from 'react';
import { Sliders, CheckCircle2, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useHotelStore } from '@/store';
import { formatCurrency } from '@/lib/formatters';

export interface WastageModalProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedItemId?: string;
  initialMode?: 'adjustment' | 'wastage';
}

const UPDATE_REASONS = [
  'Daily Stock Update (End of Day / Shift)',
  'Weekly Stock Count Update',
  'Kitchen / Bar Usage Update',
  'Monthly Inventory Audit Correction',
  'Supplier Delivery / Transfer Correction',
  'Other Count Update',
];

const WASTAGE_REASONS = [
  'Spoilage / Past Expiry',
  'Dropped Plate / Kitchen Prep Error',
  'Broken Bottle / Bar Spillage',
  'Packaging Damage in Storage',
  'Complimentary Tasting / Quality Check',
  'Other Unrecoverable Loss',
];

export const WastageModal: React.FC<WastageModalProps> = ({
  isOpen,
  onClose,
  preselectedItemId,
  initialMode = 'adjustment',
}) => {
  const store = useHotelStore();
  const inventory = store.inventory;

  const [mode, setMode] = useState<'adjustment' | 'wastage'>(initialMode);
  const [selectedItemId, setSelectedItemId] = useState<string>(preselectedItemId || '');
  const [adjustedQtyInput, setAdjustedQtyInput] = useState<string>('');
  const [wastageQtyInput, setWastageQtyInput] = useState<string>('1');
  const [reasonCategory, setReasonCategory] = useState<string>(
    initialMode === 'wastage' ? WASTAGE_REASONS[0] : UPDATE_REASONS[0]
  );
  const [notes, setNotes] = useState<string>('');

  const adjustedQty = Math.max(0, parseFloat(adjustedQtyInput) || 0);
  const wastageQty = Math.max(0, parseFloat(wastageQtyInput) || 0);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setReasonCategory(initialMode === 'wastage' ? WASTAGE_REASONS[0] : UPDATE_REASONS[0]);
      setWastageQtyInput('1');
      setNotes('');
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (preselectedItemId) {
      setSelectedItemId(preselectedItemId);
    } else if (inventory.length > 0 && !selectedItemId) {
      setSelectedItemId(inventory[0].id);
    }
  }, [preselectedItemId, inventory, selectedItemId]);

  const currentItem = inventory.find((i) => i.id === selectedItemId);

  useEffect(() => {
    if (currentItem) {
      setAdjustedQtyInput(String(currentItem.currentStock));
    }
  }, [currentItem]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentItem) return;

    const fullReason = notes.trim()
      ? `${reasonCategory}: ${notes.trim()}`
      : reasonCategory;

    if (mode === 'wastage') {
      if (wastageQty <= 0) return;
      store.logWastage(currentItem.id, wastageQty, fullReason);
    } else {
      store.adjustStock(currentItem.id, adjustedQty, fullReason);
    }

    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          {mode === 'adjustment' ? (
            <Sliders className="w-5 h-5 text-amber-600" />
          ) : (
            <Trash2 className="w-5 h-5 text-danger-600" />
          )}
          <span>
            {mode === 'adjustment'
              ? 'Daily / Weekly Stock Update'
              : 'Log Inventory Wastage / Spoilage'}
          </span>
        </div>
      }
      description="Update daily or weekly physical stock counts against the ledger, or record spoilage and wastage."
      maxWidth="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={mode === 'wastage' ? 'danger' : 'gold'}
            onClick={handleSubmit}
            disabled={!currentItem || (mode === 'wastage' && wastageQty <= 0)}
            className="flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            {mode === 'adjustment' ? 'Save Stock Update' : 'Write Off Stock'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Mode Toggle — Daily / Weekly Stock Update First, Wastage Secondary */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-ivory-200 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => {
              setMode('adjustment');
              setReasonCategory(UPDATE_REASONS[0]);
            }}
            className={`py-1.5 rounded font-medium transition-all cursor-pointer ${
              mode === 'adjustment'
                ? 'bg-white text-[#1E293B] shadow-xs font-semibold'
                : 'text-[#334155] hover:text-[#1E293B]'
            }`}
          >
            Daily / Weekly Update
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('wastage');
              setReasonCategory(WASTAGE_REASONS[0]);
            }}
            className={`py-1.5 rounded font-medium transition-all cursor-pointer ${
              mode === 'wastage'
                ? 'bg-white text-danger-700 shadow-xs font-semibold'
                : 'text-[#334155] hover:text-[#1E293B]'
            }`}
          >
            Log Wastage / Spoilage
          </button>
        </div>

        {/* Item Selector */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#334155] mb-1">
            Inventory Item
          </label>
          <select
            value={selectedItemId}
            onChange={(e) => setSelectedItemId(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-[#E5D8B0] rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500 bg-white"
          >
            {inventory.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} — Current: {item.currentStock} {item.unit}
              </option>
            ))}
          </select>
        </div>

        {/* Current status display */}
        {currentItem && (
          <div className="bg-[#FBF5DF] p-3 rounded-lg border border-[#E5D8B0]/60 text-xs flex justify-between items-center">
            <div>
              <span className="text-charcoal-400 block text-[10px] uppercase">
                Current System Balance
              </span>
              <span className="font-bold text-[#1E293B] text-sm">
                {currentItem.currentStock} {currentItem.unit}
              </span>
            </div>
            <div className="text-right">
              <span className="text-charcoal-400 block text-[10px] uppercase">Unit Cost</span>
              <span className="font-semibold text-[#1E293B]">
                {formatCurrency(currentItem.unitCost)}
              </span>
            </div>
          </div>
        )}

        {/* Quantity Field */}
        {mode === 'adjustment' ? (
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#334155] mb-1">
              Updated Physical Stock Count ({currentItem?.unit || 'units'})
            </label>
            <input
              type="number"
              min="0"
              step="any"
              placeholder="0"
              value={adjustedQtyInput}
              onChange={(e) => {
                const raw = e.target.value;
                setAdjustedQtyInput(raw === '' ? '' : raw.replace(/^0+(?=\d)/, ''));
              }}
              required
              className="w-full px-3 py-2 text-xs border border-[#E5D8B0] rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500 font-bold text-[#1E293B]"
            />
          </div>
        ) : (
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#334155] mb-1">
              Quantity to Write Off ({currentItem?.unit || 'units'})
            </label>
            <input
              type="number"
              min="0.1"
              max={currentItem?.currentStock || 1000}
              step="any"
              placeholder="0"
              value={wastageQtyInput}
              onChange={(e) => {
                const raw = e.target.value;
                setWastageQtyInput(raw === '' ? '' : raw.replace(/^0+(?=\d)/, ''));
              }}
              required
              className="w-full px-3 py-2 text-xs border border-[#E5D8B0] rounded-lg focus:outline-none focus:ring-2 focus:ring-danger-500/30 focus:border-danger-500 font-bold text-danger-700"
            />
          </div>
        )}

        {/* Reason Selector */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#334155] mb-1">
            Update Type / Reason
          </label>
          <select
            value={reasonCategory}
            onChange={(e) => setReasonCategory(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-[#E5D8B0] rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500 bg-white"
          >
            {(mode === 'adjustment' ? UPDATE_REASONS : WASTAGE_REASONS).map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        {/* Specific Notes */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#334155] mb-1">
            {mode === 'adjustment' ? 'Shift / Count Notes' : 'Details & Incident Notes'}
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              mode === 'adjustment'
                ? 'Add shift or count notes (e.g. end-of-day kitchen count, weekly store check, staff initials)...'
                : 'Add incident notes (e.g. broken during evening service, expired batch, shelf location)...'
            }
            className="w-full px-3 py-2 text-xs border border-[#E5D8B0] rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500"
          />
        </div>

        {/* Projected Outcome Preview */}
        {currentItem && (
          <div className="p-3 bg-[#FBF5DF] rounded-lg border border-[#E5D8B0]/60 text-xs flex justify-between items-center">
            <span className="text-[#334155]">Balance After Update:</span>
            <span className="font-bold text-[#1E293B]">
              {mode === 'wastage'
                ? `${Math.max(0, currentItem.currentStock - wastageQty)} ${currentItem.unit}`
                : `${adjustedQty} ${currentItem.unit} (Change: ${
                    adjustedQty - currentItem.currentStock > 0 ? '+' : ''
                  }${adjustedQty - currentItem.currentStock})`}
            </span>
          </div>
        )}
      </form>
    </Modal>
  );
};
