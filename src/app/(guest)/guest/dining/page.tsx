'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useHotelStore } from '@/store';
import { LazyImg } from '@/components/ui/LazyImage';
import type { DiningDestination, OrderItem, MenuItem } from '@/store/types';
import { roundToCents } from '@/lib/ledgerCalculations';
import { formatCurrency } from '@/lib/formatters';
import {
  UtensilsCrossed,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Clock,
  Check,
  ChevronRight,
  Sparkles,
  MapPin,
  CreditCard,
  Building,
  X,
  FileText,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface CartEntry {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  notes?: string;
}

export default function GuestDiningPage() {
  const router = useRouter();

  const activeStays = useHotelStore((state) => state.activeStays);
  const restaurantMenuItems = useHotelStore((state) => state.restaurantMenuItems);
  const createOrder = useHotelStore((state) => state.createOrder);

  // Resident guest
  const currentStay =
    activeStays.find((s) => s.status === 'active' && (s.guestName?.includes('Vance') || s.roomNumber === '204')) ||
    activeStays.find((s) => s.status === 'active') ||
    activeStays[0];

  const guestName = currentStay?.guestName || 'Alexander Vance';
  const roomNumber = currentStay?.roomNumber || '204';
  const guestId = currentStay?.guestId || 'guest-001';

  // State: category filter & search
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Cart state
  const [cart, setCart] = useState<Record<string, CartEntry>>({});
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Checkout inputs
  const [destination, setDestination] = useState<DiningDestination>('room');
  const [tableNumber, setTableNumber] = useState<string>('Table 4');
  const [paymentOption, setPaymentOption] = useState<'charge_to_room' | 'instant'>('charge_to_room');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderSuccessRef, setOrderSuccessRef] = useState<string | null>(null);

  // Categories list
  const categories = useMemo(() => {
    const set = new Set<string>();
    restaurantMenuItems.forEach((item) => {
      if (item.category) set.add(item.category);
    });
    return ['All', ...Array.from(set)];
  }, [restaurantMenuItems]);

  // Filtered menu items
  const filteredItems = useMemo(() => {
    return restaurantMenuItems.filter((item) => {
      const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
      const matchesSearch =
        !searchQuery ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [restaurantMenuItems, selectedCategory, searchQuery]);

  // Cart calculations
  const cartEntries = Object.values(cart);
  const totalItemCount = cartEntries.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = roundToCents(
    cartEntries.reduce((sum, item) => sum + item.price * item.quantity, 0)
  );
  const tax = roundToCents(subtotal * 0.085);
  const deliveryFee = 0; // Complimentary for hotel guests
  const grandTotal = roundToCents(subtotal + tax + deliveryFee);

  // Cart operations
  const handleAddToCart = (itemId: string, name: string, price: number) => {
    setCart((prev) => {
      const current = prev[itemId];
      if (current) {
        return {
          ...prev,
          [itemId]: { ...current, quantity: current.quantity + 1 },
        };
      }
      return {
        ...prev,
        [itemId]: {
          menuItemId: itemId,
          name,
          price,
          quantity: 1,
        },
      };
    });
  };

  const handleUpdateQuantity = (itemId: string, delta: number) => {
    setCart((prev) => {
      const current = prev[itemId];
      if (!current) return prev;
      const newQty = current.quantity + delta;
      if (newQty <= 0) {
        const next = { ...prev };
        delete next[itemId];
        return next;
      }
      return {
        ...prev,
        [itemId]: { ...current, quantity: newQty },
      };
    });
  };

  const getItemImage = (item: MenuItem) => {
    if (item.imageUrl) return item.imageUrl;
    if (item.category === 'Starters' || item.name.toLowerCase().includes('scallop')) {
      return '/images/restaurant/scallops.jpg';
    }
    if (item.category === 'Mains' || item.name.toLowerCase().includes('wagyu')) {
      return '/images/restaurant/wagyu.jpg';
    }
    return '/IMG_1140.jpg';
  };

  const handleRemoveFromCart = (itemId: string) => {
    setCart((prev) => {
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
  };

  // Submit Order
  const handlePlaceOrder = () => {
    if (cartEntries.length === 0) return;
    setIsSubmitting(true);

    try {
      const refNum = Math.floor(1000 + Math.random() * 9000);
      const orderReference = `ORD-RES-${refNum}`;

      const items: OrderItem[] = cartEntries.map((c) => ({
        menuItemId: c.menuItemId,
        name: c.name,
        quantity: c.quantity,
        unitPrice: c.price,
        totalPrice: roundToCents(c.price * c.quantity),
        notes: c.notes,
      }));

      const isRoomCharge = paymentOption === 'charge_to_room';

      createOrder({
        orderReference,
        department: 'restaurant',
        guestId,
        guestName,
        roomNumber: destination === 'room' ? roomNumber : undefined,
        tableNumber: destination === 'table' ? tableNumber : undefined,
        orderSource: 'guest_app',
        destination,
        items,
        subtotal,
        tax,
        discount: 0,
        total: grandTotal,
        paymentMethod: isRoomCharge ? 'charged_to_room' : 'credit_card',
        paymentStatus: isRoomCharge ? 'charged_to_room' : 'paid',
        status: 'pending',
        isInventoryDeducted: false,
        specialInstructions: specialInstructions.trim() || undefined,
      });

      setOrderSuccessRef(orderReference);
      setCart({});
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 pb-20 relative">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-navy-950 to-slate-900 border border-gold-500/30 p-4 shadow-md text-slate-100">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[10px] font-semibold tracking-wider text-gold-400 uppercase flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              Gourmet In-Room Dining
            </span>
            <h1 className="text-lg font-serif font-bold text-white mt-0.5">
              The Grand Dining Room
            </h1>
          </div>
          <span className="text-[11px] px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300 flex items-center gap-1.5 font-mono">
            <MapPin className="w-3 h-3 text-gold-400" />
            Room {roomNumber}
          </span>
        </div>
        <p className="text-xs text-slate-400 mt-2">
          Chef-crafted culinary excellence delivered to your suite or table.
        </p>
      </div>

      {/* Category Tabs (The Seed Pattern) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1.5 scrollbar-none">
        {categories.map((cat) => {
          const isSelected = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                isSelected
                  ? 'bg-gradient-to-r from-gold-400 to-gold-500 text-charcoal-950 font-bold shadow-md scale-102'
                  : 'bg-[#121826] hover:bg-[#1A2337] text-[#1E293B] border border-[#E5D8B0]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Menu Item Cards (The Seed Pattern with Photography Thumbnails) */}
      <div className="space-y-3.5">
        {filteredItems.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#475569] bg-white/5 rounded-2xl border border-[#E5D8B0]">
            No dishes found matching your selection.
          </div>
        ) : (
          filteredItems.map((item) => {
            const inCart = cart[item.id];

            return (
              <div
                key={item.id}
                data-testid={`menu-item-${item.id}`}
                className="p-3.5 rounded-2xl bg-white border border-[#E5D8B0] hover:border-gold-500/40 shadow-lg text-[#1E293B] flex flex-col justify-between gap-3 transition-all duration-200"
              >
                <div className="flex items-start gap-3">
                  {/* The Seed Thumbnail */}
                  <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-charcoal-800 shrink-0 border border-[#E5D8B0]">
                    <LazyImg
                      src={getItemImage(item)}
                      alt={item.name}
                      shimmerTone="dark"
                      className="w-full h-full object-cover hover:scale-105"
                    />
                  </div>

                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-white font-serif leading-snug">{item.name}</h3>
                      <span className="text-sm font-mono font-bold text-gold-400 shrink-0">
                        {formatCurrency(item.price)}
                      </span>
                    </div>
                    <span className="text-[9px] uppercase px-2 py-0.5 rounded-full bg-white/5 text-[#1E293B] border border-[#E5D8B0] font-mono inline-block">
                      {item.category}
                    </span>
                    <p className="text-xs text-[#475569] line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#E5D8B0]">
                  <span className="text-[11px] text-[#475569] flex items-center gap-1 font-sans">
                    <Clock className="w-3.5 h-3.5 text-gold-400" />
                    {item.preparationTimeMinutes} min preparation
                  </span>

                  {inCart ? (
                    <div className="flex items-center gap-2 bg-[#FAF8F5] px-2.5 py-1 rounded-xl border border-gold-500/40 shadow-inner">
                      <button
                        type="button"
                        onClick={() => handleUpdateQuantity(item.id, -1)}
                        className="w-6 h-6 rounded-lg flex items-center justify-center text-[#1E293B] hover:text-white hover:bg-white/10 cursor-pointer active:scale-95"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-mono text-xs font-bold text-gold-400 px-1">
                        {inCart.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUpdateQuantity(item.id, 1)}
                        className="w-6 h-6 rounded-lg flex items-center justify-center text-[#1E293B] hover:text-white hover:bg-white/10 cursor-pointer active:scale-95"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleAddToCart(item.id, item.name, item.price)}
                      data-testid={`add-to-cart-${item.id}`}
                      className="px-3.5 py-1.5 rounded-xl bg-gold-500/15 hover:bg-gold-500 text-gold-300 hover:text-charcoal-950 border border-gold-500/35 text-xs font-semibold flex items-center gap-1.5 transition-all duration-200 active:scale-95 cursor-pointer shadow-sm"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add to Cart
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Floating Cart Button (when items present) */}
      {totalItemCount > 0 && !isCartOpen && (
        <div className="fixed bottom-22 left-0 right-0 max-w-md sm:max-w-lg mx-auto px-4 z-40 pointer-events-auto">
          <button
            type="button"
            data-testid="open-cart-btn"
            onClick={() => setIsCartOpen(true)}
            className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-gold-500 to-gold-600 text-slate-950 font-bold text-sm shadow-xl flex items-center justify-between hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-slate-950 text-gold-400 flex items-center justify-center text-xs font-mono font-bold">
                {totalItemCount}
              </div>
              <span>View Dining Cart</span>
            </div>
            <span className="font-mono tracking-tight font-extrabold text-slate-950">
              {formatCurrency(grandTotal)} &rarr;
            </span>
          </button>
        </div>
      )}

      {/* Cart Drawer / Modal Slide-Over */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
          <div
            data-testid="dining-cart-drawer"
            className="w-full max-w-md sm:max-w-lg bg-slate-900 border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
          >
            {/* Drawer Header */}
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-gold-400" />
                <h2 className="text-sm font-bold text-white font-serif uppercase tracking-wider">
                  Your In-Room Dining Cart
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Cart Content */}
            <div className="p-4 overflow-y-auto space-y-4 flex-1 text-xs text-slate-300">
              {/* Order Items */}
              <div className="space-y-2.5">
                {cartEntries.map((entry) => (
                  <div
                    key={entry.menuItemId}
                    className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-white truncate">{entry.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {formatCurrency(entry.price)} each &bull;{' '}
                        <strong className="text-gold-400 font-mono">
                          {formatCurrency(entry.price * entry.quantity)}
                        </strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleUpdateQuantity(entry.menuItemId, -1)}
                        className="w-6 h-6 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 flex items-center justify-center"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-mono text-xs font-bold text-white px-1">
                        {entry.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUpdateQuantity(entry.menuItemId, 1)}
                        className="w-6 h-6 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 flex items-center justify-center"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveFromCart(entry.menuItemId)}
                        className="w-6 h-6 rounded text-rose-400 hover:bg-rose-500/20 flex items-center justify-center ml-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Delivery Destination Selector */}
              <div className="space-y-1.5 pt-2 border-t border-slate-800">
                <label className="text-xs font-semibold text-slate-300 uppercase tracking-wide block">
                  Delivery Destination
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setDestination('room')}
                    className={`py-2 px-2 rounded-xl text-xs font-medium border text-center transition-all ${
                      destination === 'room'
                        ? 'bg-gold-500/20 border-gold-500 text-gold-300 font-bold'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Suite Room {roomNumber}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDestination('table')}
                    className={`py-2 px-2 rounded-xl text-xs font-medium border text-center transition-all ${
                      destination === 'table'
                        ? 'bg-gold-500/20 border-gold-500 text-gold-300 font-bold'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Restaurant Table
                  </button>
                  <button
                    type="button"
                    onClick={() => setDestination('pickup')}
                    className={`py-2 px-2 rounded-xl text-xs font-medium border text-center transition-all ${
                      destination === 'pickup'
                        ? 'bg-gold-500/20 border-gold-500 text-gold-300 font-bold'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Host Desk Pickup
                  </button>
                </div>

                {destination === 'table' && (
                  <input
                    type="text"
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    placeholder="Enter Table # (e.g. Table 4)"
                    className="w-full mt-2 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs"
                  />
                )}
              </div>

              {/* Payment Method Selector */}
              <div className="space-y-1.5 pt-2 border-t border-slate-800">
                <label className="text-xs font-semibold text-slate-300 uppercase tracking-wide block">
                  Payment Method
                </label>
                <div className="space-y-2">
                  <label
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                      paymentOption === 'charge_to_room'
                        ? 'bg-gold-500/10 border-gold-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentOption"
                      checked={paymentOption === 'charge_to_room'}
                      onChange={() => setPaymentOption('charge_to_room')}
                      className="mt-0.5 text-gold-500"
                    />
                    <div>
                      <p className="font-bold text-xs text-white">Charge to Room {roomNumber}</p>
                      <p className="text-[11px] text-slate-400">
                        Post to guest folio. Settle combined balance at checkout.
                      </p>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                      paymentOption === 'instant'
                        ? 'bg-gold-500/10 border-gold-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentOption"
                      checked={paymentOption === 'instant'}
                      onChange={() => setPaymentOption('instant')}
                      className="mt-0.5 text-gold-500"
                    />
                    <div>
                      <p className="font-bold text-xs text-white">Pay at Delivery (Card / Cash)</p>
                      <p className="text-[11px] text-slate-400">
                        Direct POS settlement upon delivery. Does not post to room bill.
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Special Instructions */}
              <div className="space-y-1 pt-1">
                <label className="text-xs font-semibold text-slate-300 uppercase tracking-wide block">
                  Kitchen Notes &amp; Dietary Requests
                </label>
                <input
                  type="text"
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="e.g. Dressing on side, extra bread, no shellfish"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:ring-1 focus:ring-gold-500"
                />
              </div>

              {/* Ledger / Price Breakdown */}
              <div className="rounded-xl bg-slate-950 p-3 space-y-1.5 border border-slate-800 font-mono text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>Subtotal</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Hospitality Tax (8.5%)</span>
                  <span>{formatCurrency(tax)}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Delivery Fee</span>
                  <span className="text-emerald-400">Complimentary</span>
                </div>
                <div className="flex justify-between text-white font-bold text-sm pt-1.5 border-t border-slate-800">
                  <span>Total Amount</span>
                  <span className="text-gold-400">{formatCurrency(grandTotal)}</span>
                </div>
              </div>
            </div>

            {/* Drawer Footer Actions */}
            <div className="p-4 border-t border-slate-800 bg-slate-950 flex items-center gap-2">
              <Button
                variant="ghost"
                size="md"
                onClick={() => setIsCartOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                Back to Menu
              </Button>
              <Button
                variant="gold"
                size="md"
                data-testid="submit-dining-order-btn"
                isLoading={isSubmitting}
                onClick={handlePlaceOrder}
                className="flex-1"
              >
                Place Order &bull; {formatCurrency(grandTotal)}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Order Confirmation Feedback Modal */}
      {orderSuccessRef && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div
            data-testid="order-success-modal"
            className="w-full max-w-sm rounded-2xl bg-slate-900 border border-gold-500/40 p-5 text-center text-slate-100 shadow-2xl space-y-4 animate-fade-in"
          >
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto">
              <Check className="w-6 h-6 stroke-[3]" />
            </div>

            <div>
              <h3 className="text-base font-bold font-serif text-white">Order Confirmed!</h3>
              <p className="text-xs text-slate-400 mt-1">
                Your in-room dining request has been submitted to the executive kitchen.
              </p>
              <p className="font-mono text-sm font-extrabold text-gold-400 mt-2">
                Ref: {orderSuccessRef}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-left text-xs space-y-1">
              <div className="flex justify-between text-slate-400">
                <span>Destination:</span>
                <span className="text-white font-medium capitalize">
                  {destination === 'room' ? `Room ${roomNumber}` : destination}
                </span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Payment:</span>
                <span className="text-white font-medium">
                  {paymentOption === 'charge_to_room' ? `Charged to Room ${roomNumber}` : 'Direct Card'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setOrderSuccessRef(null);
                  setIsCartOpen(false);
                }}
                className="flex-1 text-slate-300 border-slate-700 hover:text-white"
              >
                Order More
              </Button>
              <Button
                variant="gold"
                size="sm"
                data-testid="goto-order-tracker-btn"
                onClick={() => {
                  setOrderSuccessRef(null);
                  router.push('/guest/orders');
                }}
                className="flex-1"
              >
                Track Order &rarr;
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
