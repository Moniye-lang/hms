'use client';

import React from 'react';
import {
  Trash2,
  Plus,
  Minus,
  UtensilsCrossed,
  Receipt,
  BedDouble,
  CreditCard,
  Tag,
  Percent,
  X,
  FileText,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/lib/formatters';
import type { OrderItem, DiningDestination } from '@/store/types';

export interface CartItem extends OrderItem {
  cartItemId: string;
}

export interface POSCartSidebarProps {
  cartItems: CartItem[];
  destination: DiningDestination;
  tableNumber: string;
  roomNumber: string;
  guestName: string;
  specialInstructions: string;
  discountAmount: number;
  discountReason: string;
  department: 'restaurant' | 'lounge';
  onUpdateQuantity: (cartItemId: string, delta: number) => void;
  onRemoveItem: (cartItemId: string) => void;
  onClearCart: () => void;
  onChangeDestination: (dest: DiningDestination) => void;
  onChangeTableNumber: (table: string) => void;
  onChangeRoomNumber: (room: string) => void;
  onChangeGuestName: (name: string) => void;
  onChangeSpecialInstructions: (notes: string) => void;
  onOpenDiscountModal: () => void;
  onClearDiscount: () => void;
  onOpenRoomChargeModal: () => void;
  onOpenPaymentModal: () => void;
}

export const POSCartSidebar: React.FC<POSCartSidebarProps> = ({
  cartItems,
  destination,
  tableNumber,
  roomNumber,
  guestName,
  specialInstructions,
  discountAmount,
  discountReason,
  department,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onChangeDestination,
  onChangeTableNumber,
  onChangeRoomNumber,
  onChangeGuestName,
  onChangeSpecialInstructions,
  onOpenDiscountModal,
  onClearDiscount,
  onOpenRoomChargeModal,
  onOpenPaymentModal,
}) => {
  const subtotal = cartItems.reduce((sum, item) => sum + item.totalPrice, 0);
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const tax = Math.round(taxableAmount * 0.09 * 100) / 100;
  const grandTotal = Math.max(0, Math.round((taxableAmount + tax) * 100) / 100);

  return (
    <div className="flex flex-col h-full bg-white border border-ivory-300 rounded-2xl shadow-luxury-sm overflow-hidden text-charcoal-900">
      {/* Ticket Header */}
      <div className="p-3.5 border-b border-ivory-300 bg-[#18181B]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#DFB76C]" />
            <h3 className="font-serif font-bold text-sm text-charcoal-900 tracking-tight">
              Active Ticket
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-charcoal-600">
              {cartItems.reduce((acc, i) => acc + i.quantity, 0)} items
            </span>
            {cartItems.length > 0 && (
              <button
                type="button"
                onClick={onClearCart}
                className="text-[11px] text-rose-400 hover:text-rose-300 hover:underline font-medium cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Destination tabs */}
        <div className="grid grid-cols-3 gap-1 mt-2.5 p-1 bg-white/5 rounded-xl text-xs border border-ivory-300">
          <button
            type="button"
            onClick={() => onChangeDestination(department === 'lounge' ? 'lounge_seat' : 'table')}
            className={`py-1 rounded-lg font-medium transition-all ${
              destination === 'table' || destination === 'lounge_seat'
                ? 'bg-[#1A2B4C] text-[#DFB76C] font-semibold shadow-xs'
                : 'text-charcoal-600 hover:text-white'
            }`}
          >
            {department === 'lounge' ? 'Lounge Seat' : 'Table Dine-in'}
          </button>
          <button
            type="button"
            onClick={() => onChangeDestination('room')}
            className={`py-1 rounded-lg font-medium transition-all ${
              destination === 'room'
                ? 'bg-[#1A2B4C] text-[#DFB76C] font-semibold shadow-xs'
                : 'text-charcoal-600 hover:text-white'
            }`}
          >
            In-Room
          </button>
          <button
            type="button"
            onClick={() => onChangeDestination('pickup')}
            className={`py-1 rounded-lg font-medium transition-all ${
              destination === 'pickup'
                ? 'bg-[#1A2B4C] text-[#DFB76C] font-semibold shadow-xs'
                : 'text-charcoal-600 hover:text-white'
            }`}
          >
            Pickup
          </button>
        </div>

        {/* Location & Guest input fields */}
        <div className="grid grid-cols-2 gap-2 mt-2">
          {destination === 'table' && (
            <input
              type="text"
              value={tableNumber}
              onChange={(e) => onChangeTableNumber(e.target.value)}
              placeholder="Table # (e.g. T-4)"
              className="px-2.5 py-1.5 text-xs border border-ivory-300 rounded-md focus:outline-none focus:ring-1 focus:ring-gold-500 bg-white"
            />
          )}
          {destination === 'lounge_seat' && (
            <input
              type="text"
              value={tableNumber}
              onChange={(e) => onChangeTableNumber(e.target.value)}
              placeholder="Seat (e.g. B-2, V-1)"
              className="px-2.5 py-1.5 text-xs border border-ivory-300 rounded-md focus:outline-none focus:ring-1 focus:ring-gold-500 bg-white"
            />
          )}
          {destination === 'room' && (
            <input
              type="text"
              value={roomNumber}
              onChange={(e) => onChangeRoomNumber(e.target.value)}
              placeholder="Room # (e.g. 304)"
              className="px-2.5 py-1.5 text-xs border border-ivory-300 rounded-md focus:outline-none focus:ring-1 focus:ring-gold-500 bg-white"
            />
          )}
          {destination === 'pickup' && (
            <div className="px-2.5 py-1.5 text-xs text-charcoal-500 bg-white border border-ivory-300 rounded-md">
              Counter Pickup
            </div>
          )}

          <input
            type="text"
            value={guestName}
            onChange={(e) => onChangeGuestName(e.target.value)}
            placeholder="Guest name (optional)"
            className="px-2.5 py-1.5 text-xs border border-ivory-300 rounded-md focus:outline-none focus:ring-1 focus:ring-gold-500 bg-white"
          />
        </div>
      </div>

      {/* Cart Line Items */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {cartItems.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-10 text-charcoal-600">
            <UtensilsCrossed className="w-8 h-8 mb-2 opacity-50" />
            <p className="text-xs font-medium">Ticket is empty</p>
            <p className="text-[11px] text-charcoal-600 mt-0.5">
              Select items from menu to begin order
            </p>
          </div>
        ) : (
          cartItems.map((item) => (
            <div
              key={item.cartItemId}
              className="p-2.5 bg-ivory-50 rounded-lg border border-ivory-200 text-xs flex flex-col gap-1.5"
            >
              <div className="flex items-start justify-between">
                <span className="font-semibold text-charcoal-900 leading-tight">
                  {item.name}
                </span>
                <span className="font-serif font-bold text-charcoal-900 ml-2">
                  {formatCurrency(item.totalPrice)}
                </span>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-ivory-200/60">
                <span className="text-[11px] text-charcoal-500">
                  {formatCurrency(item.unitPrice)} each
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateQuantity(item.cartItemId, -1)}
                    className="w-5 h-5 rounded flex items-center justify-center bg-white border border-ivory-300 hover:bg-ivory-200 text-charcoal-700"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-5 text-center font-bold text-xs text-charcoal-900">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateQuantity(item.cartItemId, 1)}
                    className="w-5 h-5 rounded flex items-center justify-center bg-white border border-ivory-300 hover:bg-ivory-200 text-charcoal-700"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.cartItemId)}
                    className="ml-2 text-charcoal-600 hover:text-danger-600 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Special notes input */}
      {cartItems.length > 0 && (
        <div className="px-3 pt-2 border-t border-ivory-200 bg-white">
          <input
            type="text"
            value={specialInstructions}
            onChange={(e) => onChangeSpecialInstructions(e.target.value)}
            placeholder="Special prep instructions (e.g. dressing on side)..."
            className="w-full px-2.5 py-1 text-xs border border-ivory-200 rounded-md focus:outline-none focus:ring-1 focus:ring-gold-500"
          />
        </div>
      )}

      {/* Ticket Financial Totals */}
      <div className="p-3.5 bg-ivory-100/80 border-t border-ivory-200 text-xs space-y-1.5">
        <div className="flex justify-between text-charcoal-600">
          <span>Subtotal:</span>
          <span>{formatCurrency(subtotal)}</span>
        </div>

        {discountAmount > 0 ? (
          <div className="flex justify-between items-center text-danger-700 font-medium">
            <span className="flex items-center gap-1">
              <Tag className="w-3 h-3" />
              <span>Discount ({discountReason}):</span>
              <button
                type="button"
                onClick={onClearDiscount}
                className="text-danger-500 hover:text-danger-800 ml-1"
                title="Remove discount"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
            <span>-{formatCurrency(discountAmount)}</span>
          </div>
        ) : (
          <div className="flex justify-between items-center text-charcoal-600">
            <button
              type="button"
              onClick={onOpenDiscountModal}
              disabled={cartItems.length === 0}
              className="text-gold-700 hover:text-gold-800 font-semibold text-[11px] flex items-center gap-1 hover:underline disabled:opacity-40"
            >
              <Percent className="w-3 h-3" /> Apply Authorized Discount
            </button>
            <span>₦0.00</span>
          </div>
        )}

        <div className="flex justify-between text-charcoal-600">
          <span>Tax (9%):</span>
          <span>{formatCurrency(tax)}</span>
        </div>

        <div className="pt-2 border-t border-ivory-300 flex justify-between font-serif font-bold text-base text-charcoal-900">
          <span>Total:</span>
          <span className="text-[#DFB76C] font-mono text-lg">{formatCurrency(grandTotal)}</span>
        </div>
      </div>

      {/* Action Buttons: Metallic Gold Primary CTA */}
      <div className="p-3.5 bg-white border-t border-ivory-300 space-y-2">
        <button
          type="button"
          onClick={onOpenRoomChargeModal}
          disabled={cartItems.length === 0}
          className="w-full h-11 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#DFB76C] to-[#B38F24] hover:from-[#DFB76C] hover:to-[#D4AF37] text-charcoal-950 font-bold text-xs shadow-luxury transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <BedDouble className="w-4 h-4" />
          <span>Charge to Room Folio</span>
        </button>

        <button
          type="button"
          onClick={onOpenPaymentModal}
          disabled={cartItems.length === 0}
          className="w-full h-9 rounded-xl border border-ivory-300 hover:bg-white/5 text-charcoal-900 text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <CreditCard className="w-3.5 h-3.5 text-charcoal-600" />
          <span>Register Payment (Cash/Card)</span>
        </button>
      </div>
    </div>
  );
};
