'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useHotelStore } from '@/store';
import type { FoodAndBeverageOrder, OrderPreparationStatus } from '@/store/types';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  ChefHat,
  Truck,
  Sparkles,
  UtensilsCrossed,
  Wine,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Receipt,
  MapPin,
  CreditCard,
  Building,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

const STAGES: {
  key: OrderPreparationStatus;
  label: string;
  sublabel: string;
}[] = [
  { key: 'pending', label: 'Placed', sublabel: 'Order Received' },
  { key: 'accepted', label: 'Accepted', sublabel: 'Kitchen Confirmed' },
  { key: 'preparing', label: 'Preparing', sublabel: 'In the Works' },
  { key: 'ready', label: 'Ready', sublabel: 'Ready for Service' },
  { key: 'delivered', label: 'Delivered', sublabel: 'Completed' },
];

export default function GuestOrdersPage() {
  const activeStays = useHotelStore((state) => state.activeStays);
  const restaurantOrders = useHotelStore((state) => state.restaurantOrders);
  const loungeOrders = useHotelStore((state) => state.loungeOrders);
  const updateOrderStatus = useHotelStore((state) => state.updateOrderStatus);

  // Resident guest
  const currentStay =
    activeStays.find((s) => s.status === 'active' && (s.guestName?.includes('Vance') || s.roomNumber === '304')) ||
    activeStays.find((s) => s.status === 'active') ||
    activeStays[0];

  const guestName = currentStay?.guestName || 'Alexander Vance';
  const roomNumber = currentStay?.roomNumber || '304';
  const guestId = currentStay?.guestId || 'guest-001';

  // State: Tab filter ('active' | 'completed' | 'all')
  const [tabFilter, setTabFilter] = useState<'active' | 'completed' | 'all'>('active');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  // Combine & filter orders for this guest/room
  const allGuestOrders = [...restaurantOrders, ...loungeOrders]
    .filter(
      (o) =>
        (o.guestId && o.guestId === guestId) ||
        (o.roomNumber && o.roomNumber === roomNumber) ||
        (o.guestName && o.guestName.toLowerCase().includes(guestName.toLowerCase().split(' ')[0]))
    )
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const displayedOrders = allGuestOrders.filter((order) => {
    const isFinished = order.status === 'delivered' || order.status === 'served' || order.status === 'cancelled';
    if (tabFilter === 'active') return !isFinished;
    if (tabFilter === 'completed') return isFinished;
    return true;
  });

  // Calculate stage index helper
  const getStageIndex = (status: OrderPreparationStatus) => {
    if (status === 'served') return 4;
    const idx = STAGES.findIndex((s) => s.key === status);
    return idx >= 0 ? idx : 0;
  };

  // Demo Simulation: Advance order to next stage
  const handleAdvanceOrder = (order: FoodAndBeverageOrder) => {
    const currentIndex = getStageIndex(order.status);
    if (currentIndex < STAGES.length - 1) {
      const nextStage = STAGES[currentIndex + 1].key;
      updateOrderStatus(order.id, order.department, nextStage);
    }
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Page Title & Demo Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-charcoal-900 via-navy-950 to-charcoal-900 border border-gold-500/40 p-4 shadow-md text-ivory-100">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-[10px] font-semibold tracking-wider text-gold-400 uppercase flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              Live Order Tracker
            </span>
            <h1 className="text-lg font-serif font-bold text-white">
              Kitchen &amp; Bar Status
            </h1>
          </div>
          <span className="text-[11px] px-2.5 py-1 rounded-full bg-charcoal-800 border border-charcoal-700 text-gold-400 font-mono font-bold">
            Room {roomNumber}
          </span>
        </div>
        <p className="text-xs text-charcoal-300 mt-2">
          Track in-room dining orders through every preparation stage in real-time.
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-charcoal-900 border border-charcoal-800 text-xs">
        <button
          type="button"
          onClick={() => setTabFilter('active')}
          className={`flex-1 py-1.5 rounded-lg font-medium transition-all text-center ${
            tabFilter === 'active'
              ? 'bg-gold-500 text-charcoal-950 font-bold shadow-sm'
              : 'text-charcoal-400 hover:text-white'
          }`}
        >
          Active Orders ({allGuestOrders.filter((o) => o.status !== 'delivered' && o.status !== 'served' && o.status !== 'cancelled').length})
        </button>
        <button
          type="button"
          onClick={() => setTabFilter('completed')}
          className={`flex-1 py-1.5 rounded-lg font-medium transition-all text-center ${
            tabFilter === 'completed'
              ? 'bg-gold-500 text-charcoal-950 font-bold shadow-sm'
              : 'text-charcoal-400 hover:text-white'
          }`}
        >
          Past Orders
        </button>
        <button
          type="button"
          onClick={() => setTabFilter('all')}
          className={`flex-1 py-1.5 rounded-lg font-medium transition-all text-center ${
            tabFilter === 'all'
              ? 'bg-gold-500 text-charcoal-950 font-bold shadow-sm'
              : 'text-charcoal-400 hover:text-white'
          }`}
        >
          All ({allGuestOrders.length})
        </button>
      </div>

      {/* Orders List */}
      <div className="space-y-4">
        {displayedOrders.length === 0 ? (
          <div className="p-8 rounded-2xl bg-charcoal-900 border border-charcoal-800 text-center text-xs text-charcoal-400 space-y-3">
            <Clock className="w-8 h-8 text-charcoal-600 mx-auto" />
            <p className="text-ivory-100 font-semibold">No {tabFilter} orders found.</p>
            <p className="text-charcoal-400">
              Satisfy your cravings with gourmet entrees or handcrafted cocktails.
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <Link
                href="/guest/dining"
                className="px-3 py-1.5 rounded-lg bg-gold-500 text-charcoal-950 font-bold text-xs shadow-sm hover:bg-gold-400 transition-colors"
              >
                Order Dining
              </Link>
              <Link
                href="/guest/lounge"
                className="px-3 py-1.5 rounded-lg bg-charcoal-800 text-ivory-100 hover:text-white font-medium text-xs border border-charcoal-700"
              >
                Order Cocktails
              </Link>
            </div>
          </div>
        ) : (
          displayedOrders.map((order) => {
            const currentStageIdx = getStageIndex(order.status);
            const isCompleted = order.status === 'delivered' || order.status === 'served';
            const isExpanded = expandedOrderId === order.id;

            return (
              <div
                key={order.id}
                data-testid={`guest-order-card-${order.orderReference}`}
                className="rounded-2xl bg-charcoal-900 border border-charcoal-800 hover:border-gold-500/40 shadow-xl overflow-hidden transition-all text-ivory-100"
              >
                {/* Order Summary Header */}
                <div className="p-4 bg-charcoal-950/80 border-b border-charcoal-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                        order.department === 'restaurant'
                          ? 'bg-gold-500/15 text-gold-400 border border-gold-500/30'
                          : 'bg-purple-500/15 text-purple-400 border border-purple-500/30'
                      }`}
                    >
                      {order.department === 'restaurant' ? (
                        <UtensilsCrossed className="w-4 h-4" />
                      ) : (
                        <Wine className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-white tracking-wide">
                          {order.orderReference}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full uppercase font-bold bg-charcoal-800 text-gold-400 border border-charcoal-700 font-mono">
                          {order.department}
                        </span>
                      </div>
                      <span className="text-[11px] text-charcoal-300 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3 text-gold-400" />
                        {new Date(order.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="font-mono text-sm font-extrabold text-white block">
                      ${order.total.toFixed(2)}
                    </span>
                    <span
                      className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full inline-block mt-0.5 ${
                        isCompleted
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : 'bg-gold-500/15 text-gold-400 border border-gold-500/30'
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>
                </div>

                {/* 5-Stage Visual Progress Stepper with Pulsing Active State */}
                <div className="p-4 bg-charcoal-900 border-b border-charcoal-800">
                  <div className="relative flex items-center justify-between">
                    {/* Connecting line behind icons */}
                    <div className="absolute top-3.5 left-3 right-3 h-0.5 bg-charcoal-800 -z-0" />
                    <div
                      className="absolute top-3.5 left-3 h-0.5 bg-gold-500 transition-all duration-500 -z-0"
                      style={{
                        width: `${(currentStageIdx / (STAGES.length - 1)) * 92}%`,
                      }}
                    />

                    {STAGES.map((stage, idx) => {
                      const isPast = idx < currentStageIdx;
                      const isCurrent = idx === currentStageIdx;
                      const isUpcoming = idx > currentStageIdx;

                      return (
                        <div
                          key={stage.key}
                          className="flex flex-col items-center relative z-10"
                        >
                          <div
                            className={`w-7 h-7 rounded-full flex items-center justify-center font-mono text-[10px] font-bold transition-all duration-300 ${
                              isCurrent
                                ? 'bg-gold-500 text-charcoal-950 ring-4 ring-gold-500/30 scale-110 shadow-gold-glow animate-pulse'
                                : isPast
                                ? 'bg-gold-500 text-charcoal-950'
                                : 'bg-charcoal-800 text-charcoal-500 border border-charcoal-700'
                            }`}
                          >
                            {isPast ? <CheckCircle2 className="w-3.5 h-3.5 stroke-[3]" /> : idx + 1}
                          </div>
                          <span
                            className={`text-[10px] font-medium mt-1.5 tracking-tight ${
                              isCurrent
                                ? 'text-gold-400 font-bold'
                                : isPast
                                ? 'text-charcoal-300'
                                : 'text-charcoal-600'
                            }`}
                          >
                            {stage.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Active Status Message with Pulsing Dot */}
                  <div className="mt-4 p-2.5 rounded-xl bg-charcoal-950/70 border border-charcoal-800 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-gold-400 animate-ping shrink-0" />
                      <span className="text-charcoal-200 font-medium">
                        {STAGES[currentStageIdx]?.sublabel || 'Processing'}
                      </span>
                    </div>

                    {/* Interactive Demo Simulation Controls */}
                    {!isCompleted && (
                      <button
                        type="button"
                        onClick={() => handleAdvanceOrder(order)}
                        data-testid={`advance-order-${order.orderReference}`}
                        className="px-2.5 py-1 rounded-lg bg-gold-500/20 hover:bg-gold-500 text-gold-400 hover:text-charcoal-950 text-[11px] font-semibold flex items-center gap-1 transition-all"
                        title="Simulate kitchen / bar advancement in real-time"
                      >
                        <ArrowRight className="w-3 h-3" />
                        <span>Simulate Next Stage</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Collapsible Order Items & Details */}
                <div className="p-3 bg-charcoal-950/40">
                  <button
                    type="button"
                    onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                    className="w-full flex items-center justify-between text-xs text-charcoal-300 hover:text-white transition-colors"
                  >
                    <span>
                      {order.items.reduce((s, i) => s + i.quantity, 0)} items &bull;{' '}
                      {order.destination === 'room' ? `Room ${roomNumber}` : order.destination} &bull;{' '}
                      {order.paymentMethod === 'charged_to_room' ? 'Room Folio' : 'Direct Pay'}
                    </span>
                    <span className="flex items-center gap-1 text-gold-400 text-[11px]">
                      {isExpanded ? 'Hide Details' : 'View Details'}
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-charcoal-800 space-y-2 text-xs">
                      {/* Items */}
                      <div className="space-y-1">
                        {order.items.map((item, idx) => (
                          <div key={idx} className="flex justify-between text-charcoal-200">
                            <span>
                              {item.quantity}x {item.name}
                            </span>
                            <span className="font-mono">${item.totalPrice.toFixed(2)}</span>
                          </div>
                        ))}
                      </div>

                      {/* Instructions */}
                      {order.specialInstructions && (
                        <div className="p-2 rounded-lg bg-charcoal-900 border border-charcoal-800 text-[11px] text-charcoal-300">
                          <strong className="text-gold-400">Instructions:</strong>{' '}
                          {order.specialInstructions}
                        </div>
                      )}

                      {/* Destination & Payment Badges */}
                      <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-charcoal-800 text-charcoal-300 border border-charcoal-700 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-gold-400" />
                          Destination: <strong className="text-white capitalize">{order.destination}</strong>
                        </span>
                        <span className="px-2 py-0.5 rounded bg-charcoal-800 text-charcoal-300 border border-charcoal-700 flex items-center gap-1">
                          <CreditCard className="w-3 h-3 text-emerald-400" />
                          Payment: <strong className="text-white capitalize">{order.paymentMethod.replace(/_/g, ' ')}</strong>
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
