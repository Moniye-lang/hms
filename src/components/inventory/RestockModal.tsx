'use client';

import React, { useState, useEffect } from 'react';
import { PackagePlus, CheckCircle2, Building, DollarSign, Hash } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useHotelStore } from '@/store';
import { formatCurrency } from '@/lib/formatters';
import type { InventoryItem } from '@/store/types';

export interface RestockModalProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedItemId?: string;
}

export const RestockModal: React.FC<RestockModalProps> = ({
  isOpen,
  onClose,
  preselectedItemId,
}) => {
  const store = useHotelStore();
  const inventory = store.inventory;

  const [selectedItemId, setSelectedItemId] = useState<string>(preselectedItemId || '');
  const [quantityInput, setQuantityInput] = useState<string>('10');
  const [unitCostInput, setUnitCostInput] = useState<string>('');
  const [supplier, setSupplier] = useState<string>('');
  const [invoiceRef, setInvoiceRef] = useState<string>('');

  const quantity = Math.max(0, parseFloat(quantityInput) || 0);
  const unitCost = Math.max(0, parseFloat(unitCostInput) || 0);

  useEffect(() => {
    if (isOpen) {
      setQuantityInput('10');
      setInvoiceRef('');
    }
  }, [isOpen]);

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
      setUnitCostInput(currentItem.unitCost > 0 ? String(currentItem.unitCost) : '');
      setSupplier(currentItem.supplier);
    }
  }, [currentItem]);

  const totalCost = Math.round(quantity * unitCost * 100) / 100;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentItem || quantity <= 0) return;

    store.restockItem(currentItem.id, quantity, unitCost, supplier);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <PackagePlus className="w-5 h-5 text-gold-600" />
          <span>Restock Inventory Item</span>
        </div>
      }
      description="Record incoming purchase deliveries to replenish operational inventory levels."
      maxWidth="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="gold"
            onClick={handleSubmit}
            disabled={!currentItem || quantity <= 0}
            className="flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            Confirm Restock ({formatCurrency(totalCost)})
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Item Selector */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#334155] mb-1">
            Select Inventory Item
          </label>
          <select
            value={selectedItemId}
            onChange={(e) => setSelectedItemId(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-[#E5D8B0] rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500 bg-white"
          >
            {inventory.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} — Current: {item.currentStock} {item.unit} ({item.department})
              </option>
            ))}
          </select>
        </div>

        {/* Current status display */}
        {currentItem && (
          <div className="bg-[#FBF5DF] p-3 rounded-lg border border-[#E5D8B0]/60 text-xs grid grid-cols-3 gap-2">
            <div>
              <span className="text-charcoal-400 block text-[10px] uppercase">Current Stock</span>
              <span className="font-bold text-[#1E293B]">
                {currentItem.currentStock} {currentItem.unit}
              </span>
            </div>
            <div>
              <span className="text-charcoal-400 block text-[10px] uppercase">Reorder Point</span>
              <span className="font-bold text-amber-700">
                {currentItem.reorderPoint} {currentItem.unit}
              </span>
            </div>
            <div>
              <span className="text-charcoal-400 block text-[10px] uppercase">Department</span>
              <span className="font-semibold text-charcoal-800 capitalize">
                {currentItem.department}
              </span>
            </div>
          </div>
        )}

        {/* Quantity & Unit Cost */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#334155] mb-1">
              Quantity Received ({currentItem?.unit || 'units'})
            </label>
            <input
              type="number"
              min="0.1"
              step="any"
              placeholder="0"
              value={quantityInput}
              onChange={(e) => {
                const raw = e.target.value;
                setQuantityInput(raw === '' ? '' : raw.replace(/^0+(?=\d)/, ''));
              }}
              required
              className="w-full px-3 py-2 text-xs border border-[#E5D8B0] rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#334155] mb-1">
              Unit Purchase Cost (₦)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="0"
              value={unitCostInput}
              onChange={(e) => {
                const raw = e.target.value;
                setUnitCostInput(raw === '' ? '' : raw.replace(/^0+(?=\d)/, ''));
              }}
              required
              className="w-full px-3 py-2 text-xs border border-[#E5D8B0] rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500"
            />
          </div>
        </div>

        {/* Supplier & Invoice */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#334155] mb-1">
              Supplier / Vendor
            </label>
            <input
              type="text"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="e.g. Paramount Beverage Corp"
              className="w-full px-3 py-2 text-xs border border-[#E5D8B0] rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#334155] mb-1">
              Invoice / PO Reference
            </label>
            <input
              type="text"
              value={invoiceRef}
              onChange={(e) => setInvoiceRef(e.target.value)}
              placeholder="e.g. PO-88421"
              className="w-full px-3 py-2 text-xs border border-[#E5D8B0] rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500"
            />
          </div>
        </div>

        {/* Projected Result */}
        {currentItem && (
          <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200 text-xs flex items-center justify-between">
            <span className="text-emerald-800 font-medium">
              New Projected Stock:
            </span>
            <span className="font-serif font-bold text-sm text-emerald-900">
              {currentItem.currentStock + quantity} {currentItem.unit}
            </span>
          </div>
        )}
      </form>
    </Modal>
  );
};
