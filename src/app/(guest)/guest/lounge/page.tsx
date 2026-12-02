'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useHotelStore } from '@/store';
import type { DiningDestination, OrderItem, MenuItem } from '@/store/types';
import { roundToCents } from '@/lib/ledgerCalculations';
import {
  Wine,
  GlassWater,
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
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface CartEntry {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  notes?: string;
}

export default function GuestLoungePage() {
  const router = useRouter();

  const activeStays = useHotelStore((state) => state.activeStays);
  const loungeMenuItems = useHotelStore((state) => state.loungeMenuItems);
  const createOrder = useHotelStore((state) => state.createOrder);

  // Resident guest
  const currentStay =
    activeStays.find((s) => s.status === 'active' && (s.guestName?.includes('Vance') || s.roomNumber === '204')) ||
    activeStays.find((s) => s.status === 'active') ||
    activeStays[0];

  const guestName = currentStay?.guestName || 'Alexander Vance';
  const roomNumber = currentStay?.roomNumber || '204';
  const guestId = currentStay?.guestId || 'guest-001';

  // Filters
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Cart
  const [cart, setCart] = useState<Record<string, CartEntry>>({});
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Checkout inputs
  const [destination, setDestination] = useState<DiningDestination>('room');
  const [seatingLocation, setSeatingLocation] = useState<string>('VIP Booth 2');
  const [paymentOption, setPaymentOption] = useState<'charge_to_room' | 'instant'>('charge_to_room');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderSuccessRef, setOrderSuccessRef] = useState<string | null>(null);

  // Categories
  const categories = useMemo(() => {
    const set = new Set<string>();
    loungeMenuItems.forEach((item) => {
      if (item.category) set.add(item.category);
    });
    return ['All', ...Array.from(set)];
  }, [loungeMenuItems]);

  // Filtered Items
  const filteredItems = useMemo(() => {
    return loungeMenuItems.filter((item) => {
      const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
      const matchesSearch =
        !searchQuery ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [loungeMenuItems, selectedCategory, searchQuery]);

  // Cart calculations
  const cartEntries = Object.values(cart);
  const totalItemCount = cartEntries.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = roundToCents(
    cartEntries.reduce((sum, item) => sum + item.price * item.quantity, 0)
  );
  const tax = roundToCents(subtotal * 0.085);
  const deliveryFee = 0;
  const grandTotal = roundToCents(subtotal + tax + deliveryFee);

  // Cart actions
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
    return '/images/lounge/cocktail.jpg';
  };

  const handleRemoveFromCart = (itemId: string) => {
    setCart((prev) => {
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
  };

  // Submit lounge order
  const handlePlaceOrder = () => {
    if (cartEntries.length === 0) return;
    setIsSubmitting(true);

    try {
      const refNum = Math.floor(1000 + Math.random() * 9000);
      const orderReference = `ORD-LNG-${refNum}`;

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
        department: 'lounge',
        guestId,
        guestName,
        roomNumber: destination === 'room' ? roomNumber : undefined,
        tableNumber: destination === 'lounge_seat' ? seatingLocation : undefined,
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
    <div className="space-y-4 pb-24 relative">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-charcoal-900 via-navy-950 to-charcoal-900 border border-gold-500/40 p-4 shadow-md text-charcoal-900">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[10px] font-semibold tracking-wider text-gold-400 uppercase flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              Artisanal Mixology
            </span>
            <h1 className="text-lg font-serif font-bold text-white mt-0.5">
              The Velvet Lounge &amp; Bar
            </h1>
          </div>
          <span className="text-[11px] px-2.5 py-1 rounded-full bg-charcoal-800 border border-charcoal-700 text-gold-400 flex items-center gap-1.5 font-mono font-bold">
            <Wine className="w-3 h-3" />
            Room {roomNumber}
          </span>
        </div>
        <p className="text-xs text-charcoal-300 mt-2">
          Signature smoked cocktails, grand reserve wines, and midnight bites crafted to perfection.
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
                  : 'bg-[#121826] hover:bg-[#1A2337] text-charcoal-700 border border-ivory-300'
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
          <div className="py-8 text-center text-xs text-charcoal-500 bg-white/5 rounded-2xl border border-ivory-300">
            No beverages found matching your selection.
          </div>
        ) : (
          filteredItems.map((item) => {
            const inCart = cart[item.id];

            return (
              <div
                key={item.id}
                data-testid={`lounge-item-${item.id}`}
                className="p-3.5 rounded-2xl bg-white border border-ivory-300 hover:border-gold-500/40 shadow-lg text-charcoal-900 flex flex-col justify-between gap-3 transition-all duration-200"
              >
                <div className="flex items-start gap-3">
                  {/* The Seed Thumbnail */}
                  <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-charcoal-800 shrink-0 border border-ivory-300">
                    <img
                      src={getItemImage(item)}
                      alt={item.name}
                      className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                      loading="lazy"
                    />
                  </div>

                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-white font-serif leading-snug">{item.name}</h3>
                      <span className="text-sm font-mono font-bold text-gold-400 shrink-0">
                        ${item.price.toFixed(2)}
                      </span>
                    </div>
                    <span className="text-[9px] uppercase px-2 py-0.5 rounded-full bg-white/5 text-charcoal-700 border border-ivory-300 font-mono inline-block">
                      {item.category}
                    </span>
                    <p className="text-xs text-charcoal-500 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-ivory-300">
                  <span className="text-[11px] text-charcoal-500 flex items-center gap-1 font-sans">
                    <Clock className="w-3.5 h-3.5 text-gold-400" />
                    {item.preparationTimeMinutes} min craft
                  </span>

                  {inCart ? (
                    <div className="flex items-center gap-2 bg-[#FAF8F5] px-2.5 py-1 rounded-xl border border-gold-500/40 shadow-inner">
                      <button
                        type="button"
                        onClick={() => handleUpdateQuantity(item.id, -1)}
                        className="w-6 h-6 rounded-lg flex items-center justify-center text-charcoal-700 hover:text-white hover:bg-white/10 cursor-pointer active:scale-95"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-mono text-xs font-bold text-gold-400 px-1">
                        {inCart.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUpdateQuantity(item.id, 1)}
                        className="w-6 h-6 rounded-lg flex items-center justify-center text-charcoal-700 hover:text-white hover:bg-white/10 cursor-pointer active:scale-95"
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
                      Add to Order
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Floating Lounge Cart Trigger */}
      {totalItemCount > 0 && !isCartOpen && (
        <div className="fixed bottom-22 left-0 right-0 max-w-md mx-auto px-4 z-40 pointer-events-auto">
          <button
            type="button"
            data-testid="open-lounge-cart-btn"
            onClick={() => setIsCartOpen(true)}
            className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-gold-500 to-gold-600 text-charcoal-950 font-bold text-sm shadow-xl flex items-center justify-between hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-[#F4F1EA] text-gold-400 flex items-center justify-center text-xs font-mono font-bold">
                {totalItemCount}
              </div>
              <span>View Lounge Order</span>
            </div>
            <span className="font-mono tracking-tight font-extrabold text-charcoal-950">
              ${grandTotal.toFixed(2)} &rarr;
            </span>
          </button>
        </div>
      )}

      {/* Lounge Cart Drawer Slide-Over */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
          <div
            data-testid="lounge-cart-drawer"
            className="w-full max-w-md bg-charcoal-900 border-t sm:border border-ivory-300 rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
          >
            {/* Drawer Header */}
            <div className="p-4 border-b border-ivory-300 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wine className="w-5 h-5 text-gold-400" />
                <h2 className="text-sm font-bold text-white font-serif uppercase tracking-wider">
                  The Velvet Lounge Order
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="w-8 h-8 rounded-full bg-charcoal-800 text-charcoal-300 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Cart Content */}
            <div className="p-4 overflow-y-auto space-y-4 flex-1 text-xs text-charcoal-300">
              {/* Order Items */}
              <div className="space-y-2.5">
                {cartEntries.map((entry) => (
                  <div
                    key={entry.menuItemId}
                    className="p-2.5 rounded-xl bg-[#F4F1EA] border border-ivory-300 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-white truncate">{entry.name}</p>
                      <p className="text-[11px] text-charcoal-600">
                        ${entry.price.toFixed(2)} each &bull;{' '}
                        <strong className="text-gold-400 font-mono">
                          ${(entry.price * entry.quantity).toFixed(2)}
                        </strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleUpdateQuantity(entry.menuItemId, -1)}
                        className="w-6 h-6 rounded bg-charcoal-800 text-charcoal-300 hover:bg-charcoal-700 flex items-center justify-center"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-mono text-xs font-bold text-white px-1">
                        {entry.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUpdateQuantity(entry.menuItemId, 1)}
                        className="w-6 h-6 rounded bg-charcoal-800 text-charcoal-300 hover:bg-charcoal-700 flex items-center justify-center"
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
              <div className="space-y-1.5 pt-2 border-t border-ivory-300">
                <label className="text-xs font-semibold text-charcoal-300 uppercase tracking-wide block">
                  Delivery Destination
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setDestination('room')}
                    className={`py-2 px-2 rounded-xl text-xs font-medium border text-center transition-all ${
                      destination === 'room'
                        ? 'bg-gold-500/20 border-gold-500 text-gold-300 font-bold'
                        : 'bg-[#F4F1EA] border-ivory-300 text-charcoal-600 hover:text-charcoal-800'
                    }`}
                  >
                    Suite Room {roomNumber}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDestination('lounge_seat')}
                    className={`py-2 px-2 rounded-xl text-xs font-medium border text-center transition-all ${
                      destination === 'lounge_seat'
                        ? 'bg-gold-500/20 border-gold-500 text-gold-300 font-bold'
                        : 'bg-[#F4F1EA] border-ivory-300 text-charcoal-600 hover:text-charcoal-800'
                    }`}
                  >
                    Lounge Seating
                  </button>
                  <button
                    type="button"
                    onClick={() => setDestination('pickup')}
                    className={`py-2 px-2 rounded-xl text-xs font-medium border text-center transition-all ${
                      destination === 'pickup'
                        ? 'bg-gold-500/20 border-gold-500 text-gold-300 font-bold'
                        : 'bg-[#F4F1EA] border-ivory-300 text-charcoal-600 hover:text-charcoal-800'
                    }`}
                  >
                    Bar Pickup
                  </button>
                </div>

                {destination === 'lounge_seat' && (
                  <input
                    type="text"
                    value={seatingLocation}
                    onChange={(e) => setSeatingLocation(e.target.value)}
                    placeholder="Enter Table or Booth # (e.g. VIP Booth 2)"
                    className="w-full mt-2 px-3 py-1.5 rounded-lg bg-[#F4F1EA] border border-ivory-400 text-charcoal-900 text-xs"
                  />
                )}
              </div>

              {/* Payment Method Selector */}
              <div className="space-y-1.5 pt-2 border-t border-ivory-300">
                <label className="text-xs font-semibold text-charcoal-300 uppercase tracking-wide block">
                  Payment Method
                </label>
                <div className="space-y-2">
                  <label
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                      paymentOption === 'charge_to_room'
                        ? 'bg-gold-500/10 border-gold-500 text-white'
                        : 'bg-[#F4F1EA] border-ivory-300 text-charcoal-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="loungePaymentOption"
                      checked={paymentOption === 'charge_to_room'}
                      onChange={() => setPaymentOption('charge_to_room')}
                      className="mt-0.5 text-gold-500"
                    />
                    <div>
                      <p className="font-bold text-xs text-white">Charge to Room {roomNumber}</p>
                      <p className="text-[11px] text-charcoal-600">
                        Post to guest folio. Settle combined balance at checkout.
                      </p>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                      paymentOption === 'instant'
                        ? 'bg-gold-500/10 border-gold-500 text-white'
                        : 'bg-[#F4F1EA] border-ivory-300 text-charcoal-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="loungePaymentOption"
                      checked={paymentOption === 'instant'}
                      onChange={() => setPaymentOption('instant')}
                      className="mt-0.5 text-gold-500"
                    />
                    <div>
                      <p className="font-bold text-xs text-white">Pay at Bar / Delivery (Card / Cash)</p>
                      <p className="text-[11px] text-charcoal-600">
                        Direct payment to mixologist or server.
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Garnish & Bar Requests */}
              <div className="space-y-1 pt-1">
                <label className="text-xs font-semibold text-charcoal-300 uppercase tracking-wide block">
                  Garnish &amp; Preparation Preferences
                </label>
                <input
                  type="text"
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="e.g. Extra flamed orange peel, light ice, clean rocks glass"
                  className="w-full px-3 py-2 rounded-xl bg-[#F4F1EA] border border-ivory-300 text-charcoal-900 text-xs focus:ring-1 focus:ring-gold-500"
                />
              </div>

              {/* Price Breakdown */}
              <div className="rounded-xl bg-[#F4F1EA] p-3 space-y-1.5 border border-ivory-300 font-mono text-xs">
                <div className="flex justify-between text-charcoal-600">
                  <span>Subtotal</span>
                  <span>${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-charcoal-600">
                  <span>Beverage Tax (8.5%)</span>
                  <span>${tax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-charcoal-600">
                  <span>Service &amp; Delivery</span>
                  <span className="text-emerald-400">Complimentary</span>
                </div>
                <div className="flex justify-between text-white font-bold text-sm pt-1.5 border-t border-ivory-300">
                  <span>Total Amount</span>
                  <span className="text-gold-400">${grandTotal.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="p-4 border-t border-ivory-300 bg-[#F4F1EA] flex items-center gap-2">
              <Button
                variant="ghost"
                size="md"
                onClick={() => setIsCartOpen(false)}
                className="text-charcoal-600 hover:text-white"
              >
                Back to Drinks
              </Button>
              <Button
                variant="gold"
                size="md"
                data-testid="submit-lounge-order-btn"
                isLoading={isSubmitting}
                onClick={handlePlaceOrder}
                className="flex-1"
              >
                Place Order &bull; ${grandTotal.toFixed(2)}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Feedback Modal */}
      {orderSuccessRef && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div
            data-testid="lounge-order-success-modal"
            className="w-full max-w-sm rounded-2xl bg-charcoal-900 border border-gold-500/40 p-5 text-center text-charcoal-900 shadow-2xl space-y-4 animate-fade-in"
          >
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto">
              <Check className="w-6 h-6 stroke-[3]" />
            </div>

            <div>
              <h3 className="text-base font-bold font-serif text-white">Cocktail Order Confirmed!</h3>
              <p className="text-xs text-charcoal-600 mt-1">
                Your craft cocktail order is in line at The Velvet Lounge.
              </p>
              <p className="font-mono text-sm font-extrabold text-gold-400 mt-2">
                Ref: {orderSuccessRef}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-[#F4F1EA] border border-ivory-300 text-left text-xs space-y-1">
              <div className="flex justify-between text-charcoal-600">
                <span>Destination:</span>
                <span className="text-white font-medium capitalize">
                  {destination === 'room' ? `Room ${roomNumber}` : destination}
                </span>
              </div>
              <div className="flex justify-between text-charcoal-600">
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
                className="flex-1 text-charcoal-300 border-charcoal-700 hover:text-white"
              >
                Order More
              </Button>
              <Button
                variant="gold"
                size="sm"
                data-testid="goto-lounge-order-tracker-btn"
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
