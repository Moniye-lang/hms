'use client';

import React, { useState, useEffect } from 'react';
import { AlertOctagon, Sliders, CheckCircle2, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useHotelStore } from '@/store';
import type { InventoryItem } from '@/store/types';

export interface WastageModalProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedItemId?: string;
  initialMode?: 'wastage' | 'adjustment';
}

export const WastageModal: React.FC<WastageModalProps> = ({
  isOpen,
  onClose,
  preselectedItemId,
  initialMode = 'wastage',
}) => {
  const store = useHotelStore();
  const inventory = store.inventory;

  const [mode, setMode] = useState<'wastage' | 'adjustment'>(initialMode);
  const [selectedItemId, setSelectedItemId] = useState<string>(preselectedItemId || '');
  const [wastageQty, setWastageQty] = useState<number>(1);
  const [adjustedQty, setAdjustedQty] = useState<number>(0);
  const [reasonCategory, setReasonCategory] = useState<string>('Spoilage / Past Expiry');
  const [notes, setNotes] = useState<string>('');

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
      setAdjustedQty(currentItem.currentStock);
    }
  }, [currentItem]);

  const wastageReasons = [
    'Spoilage / Past Expiry',
    'Dropped Plate / Kitchen Prep Error',
    'Broken Bottle / Bar Spillage',
    'Packaging Damage in Storage',
    'Complimentary Tasting / Quality Check',
    'Other Unrecoverable Loss',
  ];

  const adjustmentReasons = [
    'Weekly Physical Cycle Count Discrepancy',
    'Monthly Inventory Audit Correction',
    'Supplier Under-Shipment Correction',
    'Internal Transfer Discrepancy',
    'Other Count Realignment',
  ];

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
          {mode === 'wastage' ? (
            <Trash2 className="w-5 h-5 text-danger-600" />
          ) : (
            <Sliders className="w-5 h-5 text-amber-600" />
          )}
          <span>
            {mode === 'wastage' ? 'Log Inventory Wastage / Spoilage' : 'Physical Count Adjustment'}
          </span>
        </div>
      }
      description="Record stock write-offs or calibrate physical inventory levels against the digital ledger."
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
            {mode === 'wastage' ? 'Write Off Stock' : 'Apply Count Adjustment'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Mode Toggle */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-ivory-200 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => {
              setMode('wastage');
              setReasonCategory(wastageReasons[0]);
            }}
            className={`py-1.5 rounded font-medium transition-all ${
              mode === 'wastage'
                ? 'bg-white text-danger-700 shadow-xs font-semibold'
                : 'text-charcoal-600 hover:text-charcoal-900'
            }`}
          >
            Log Wastage / Spoilage
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('adjustment');
              setReasonCategory(adjustmentReasons[0]);
            }}
            className={`py-1.5 rounded font-medium transition-all ${
              mode === 'adjustment'
                ? 'bg-white text-charcoal-900 shadow-xs font-semibold'
                : 'text-charcoal-600 hover:text-charcoal-900'
            }`}
          >
            Physical Count Adjustment
          </button>
        </div>

        {/* Item Selector */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1">
            Inventory Item
          </label>
          <select
            value={selectedItemId}
            onChange={(e) => setSelectedItemId(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500 bg-white"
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
          <div className="bg-ivory-100 p-3 rounded-lg border border-ivory-200 text-xs flex justify-between items-center">
            <div>
              <span className="text-charcoal-400 block text-[10px] uppercase">Current System Balance</span>
              <span className="font-bold text-charcoal-900 text-sm">
                {currentItem.currentStock} {currentItem.unit}
              </span>
            </div>
            <div className="text-right">
              <span className="text-charcoal-400 block text-[10px] uppercase">Unit Cost</span>
              <span className="font-medium text-charcoal-700">${currentItem.unitCost.toFixed(2)}</span>
            </div>
          </div>
        )}

        {/* Quantity Field */}
        {mode === 'wastage' ? (
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1">
              Quantity to Write Off ({currentItem?.unit || 'units'})
            </label>
            <input
              type="number"
              min="0.1"
              max={currentItem?.currentStock || 1000}
              step="any"
              value={wastageQty}
              onChange={(e) => setWastageQty(parseFloat(e.target.value) || 0)}
              required
              className="w-full px-3 py-2 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-danger-500/30 focus:border-danger-500 font-bold text-danger-700"
            />
          </div>
        ) : (
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1">
              Actual Counted Physical Stock ({currentItem?.unit || 'units'})
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={adjustedQty}
              onChange={(e) => setAdjustedQty(parseFloat(e.target.value) || 0)}
              required
              className="w-full px-3 py-2 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500 font-bold text-charcoal-900"
            />
          </div>
        )}

        {/* Reason Selector */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1">
            Reason Classification
          </label>
          <select
            value={reasonCategory}
            onChange={(e) => setReasonCategory(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500 bg-white"
          >
            {(mode === 'wastage' ? wastageReasons : adjustmentReasons).map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        {/* Specific Notes */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1">
            Details & Incident Notes
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add relevant notes (e.g. broken during evening rush, line cook initials, shelf location)..."
            className="w-full px-3 py-2 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500"
          />
        </div>

        {/* Projected Outcome Preview */}
        {currentItem && (
          <div className="p-3 bg-ivory-100 rounded-lg border border-ivory-200 text-xs flex justify-between items-center">
            <span className="text-charcoal-600">Balance After Action:</span>
            <span className="font-bold text-charcoal-900">
              {mode === 'wastage'
                ? `${Math.max(0, currentItem.currentStock - wastageQty)} ${currentItem.unit}`
                : `${adjustedQty} ${currentItem.unit} (Delta: ${adjustedQty - currentItem.currentStock > 0 ? '+' : ''}${adjustedQty - currentItem.currentStock})`}
            </span>
          </div>
        )}
      </form>
    </Modal>
  );
};
