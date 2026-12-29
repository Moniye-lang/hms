'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useHotelStore } from '@/store';
import { formatCurrency } from '@/lib/formatters';
import { AccessCodeWidget } from '@/components/guest/AccessCodeWidget';
import {
  BedDouble,
  UtensilsCrossed,
  Wine,
  Clock,
  Receipt,
  ArrowRight,
  Sparkles,
  BellRing,
  CheckCircle2,
  Calendar,
  CreditCard,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

export default function GuestDashboardPage() {
  const activeStays = useHotelStore((state) => state.activeStays);
  const rooms = useHotelStore((state) => state.rooms);
  const folios = useHotelStore((state) => state.folios);
  const getFolioSummary = useHotelStore((state) => state.getFolioSummary);
  const restaurantOrders = useHotelStore((state) => state.restaurantOrders);
  const loungeOrders = useHotelStore((state) => state.loungeOrders);
  const addNotification = useHotelStore((state) => state.addNotification);

  // Identify active stay for Alexander Vance / primary guest
  const currentStay =
    activeStays.find((s) => s.status === 'active' && (s.guestName?.includes('Vance') || s.roomNumber === '204')) ||
    activeStays.find((s) => s.status === 'active') ||
    activeStays[0];

  const stayId = currentStay?.id || 'stay-001';
  const roomNumber = currentStay?.roomNumber || '204';
  const guestName = currentStay?.guestName || 'Alexander Vance';
  const assignedRoom = rooms.find((r) => r.roomNumber === roomNumber);

  // Financial Summary
  const folioSummary = getFolioSummary(stayId);

  // Recent Orders for this guest/room
  const guestOrders = [...restaurantOrders, ...loungeOrders]
    .filter(
      (o) =>
        (currentStay?.guestId && o.guestId === currentStay.guestId) ||
        o.roomNumber === roomNumber ||
        (o.guestName && o.guestName.toLowerCase().includes(guestName.toLowerCase().split(' ')[0]))
    )
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 3);

  // Concierge Service Request Modal
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [selectedService, setSelectedService] = useState('Extra Feather Pillows');
  const [serviceNotes, setServiceNotes] = useState('');
  const [serviceSubmitted, setServiceSubmitted] = useState(false);

  const handleServiceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addNotification({
      type: 'system',
      title: 'Concierge Request Received',
      message: `${selectedService} requested for Room ${roomNumber} (${guestName}). ${serviceNotes ? `Note: ${serviceNotes}` : ''}`,
      priority: 'medium',
    });
    setServiceSubmitted(true);
    setTimeout(() => {
      setServiceSubmitted(false);
      setIsServiceModalOpen(false);
      setServiceNotes('');
    }, 2000);
  };

  return (
    <div className="space-y-6 pb-6">
      {/* 1. Active Stay Welcome Banner */}
      <div
        data-testid="guest-active-stay-banner"
        className="relative overflow-hidden rounded-2xl bg-[#1E293B] border border-gold-500/35 p-6 shadow-luxury-lg text-ivory-100"
      >
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-gold-400 text-[11px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-gold-400" />
              <span>Paramount Place Experience</span>
            </div>
            <h1 className="text-xl font-bold text-white mt-1">
              Welcome, Mr. {guestName.split(' ').slice(-1)[0]}
            </h1>
            <p className="text-xs text-ivory-200 mt-0.5">
              {assignedRoom?.category || 'Grand Luxury Suite'} &bull; Floor {assignedRoom?.floor || 2}
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-gold-500/20 text-gold-300 border border-gold-400/50 text-xs font-bold shadow-sm">
            Room {roomNumber}
          </span>
        </div>

        {/* Dates & Status Strip */}
        <div className="mt-4 pt-3.5 border-t border-white/15 flex items-center justify-between text-xs text-ivory-200">
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-gold-400" />
            <span>Stay: Nov 13 &ndash; Nov 16, 2026</span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium text-[11px]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Active Resident
          </span>
        </div>
      </div>

      {/* 2. Access Code Card Component */}
      <AccessCodeWidget variant="card" stay={currentStay} />

      {/* 3. Live Running Balance Snapshot Card */}
      <div
        data-testid="guest-balance-snapshot-card"
        className="rounded-2xl bg-white border border-[#E5D8B0] p-5 shadow-lg text-[#1E293B] relative"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E5D8B0]">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <CreditCard className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-serif font-bold uppercase tracking-wider text-[#1E293B]">
              Running Stay Folio Balance
            </span>
          </div>
          <Link
            href="/guest/bills"
            className="text-xs font-semibold text-gold-400 hover:text-gold-300 flex items-center gap-1 transition-colors"
          >
            <span>Itemized Folio</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="mt-4 flex items-baseline justify-between">
          <div>
            <p className="text-[11px] text-[#475569]">Current Outstanding Balance</p>
            <p
              data-testid="dashboard-outstanding-balance"
              className="text-3xl font-serif font-extrabold text-white mt-0.5 tracking-tight"
            >
              {formatCurrency(folioSummary.outstandingBalance)}
            </p>
          </div>
          <div className="text-right text-xs space-y-0.5">
            <p className="text-[#475569]">
              Charges: <span className="text-[#1E293B] font-semibold font-mono">{formatCurrency(folioSummary.totalCharges)}</span>
            </p>
            <p className="text-[#475569]">
              Payments: <span className="text-emerald-400 font-semibold font-mono">-{formatCurrency(folioSummary.totalPayments)}</span>
            </p>
          </div>
        </div>

        <div className="mt-4 pt-3.5 border-t border-[#E5D8B0]">
          <Link
            href="/guest/bills"
            className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-gold-500/20 via-gold-500/15 to-transparent hover:bg-gold-500/25 text-xs font-semibold text-gold-300 flex items-center justify-center gap-2 transition-all border border-gold-500/30 cursor-pointer"
          >
            <Receipt className="w-3.5 h-3.5 text-gold-400" />
            <span>Settle Balance or Download Itemized Folio</span>
            <ChevronRight className="w-3.5 h-3.5 text-gold-400" />
          </Link>
        </div>
      </div>

      {/* 4. Quick Action Action Cards */}
      <div className="space-y-2">
        <h2 className="text-xs font-semibold text-[#334155] uppercase tracking-wider px-1">
          Quick In-Stay Services
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          <Link
            href="/guest/dining"
            className="p-3 rounded-xl bg-charcoal-900 border border-[#E5D8B0] hover:border-gold-500/50 text-[#1E293B] hover:bg-charcoal-850 transition-all flex flex-col justify-between group shadow-sm"
          >
            <div className="w-8 h-8 rounded-lg bg-gold-500/15 border border-gold-500/30 flex items-center justify-center text-gold-400 group-hover:scale-110 transition-transform">
              <UtensilsCrossed className="w-4 h-4" />
            </div>
            <div className="mt-2.5">
              <h3 className="text-xs font-bold text-white group-hover:text-gold-300 transition-colors">
                In-Room Dining
              </h3>
              <p className="text-[11px] text-charcoal-300 mt-0.5 line-clamp-1">Gourmet chef dishes</p>
            </div>
          </Link>

          <Link
            href="/guest/lounge"
            className="p-3 rounded-xl bg-charcoal-900 border border-[#E5D8B0] hover:border-gold-500/50 text-[#1E293B] hover:bg-charcoal-850 transition-all flex flex-col justify-between group shadow-sm"
          >
            <div className="w-8 h-8 rounded-lg bg-gold-500/15 border border-gold-500/30 flex items-center justify-center text-gold-400 group-hover:scale-110 transition-transform">
              <Wine className="w-4 h-4" />
            </div>
            <div className="mt-2.5">
              <h3 className="text-xs font-bold text-white group-hover:text-gold-300 transition-colors">
                The Velvet Lounge
              </h3>
              <p className="text-[11px] text-charcoal-300 mt-0.5 line-clamp-1">Cocktails &amp; drinks</p>
            </div>
          </Link>

          <Link
            href="/guest/orders"
            className="p-3 rounded-xl bg-charcoal-900 border border-[#E5D8B0] hover:border-gold-500/50 text-[#1E293B] hover:bg-charcoal-850 transition-all flex flex-col justify-between group shadow-sm"
          >
            <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 group-hover:scale-110 transition-transform">
              <Clock className="w-4 h-4" />
            </div>
            <div className="mt-2.5">
              <h3 className="text-xs font-bold text-white group-hover:text-sky-300 transition-colors">
                Order Tracking
              </h3>
              <p className="text-[11px] text-charcoal-300 mt-0.5 line-clamp-1">5-stage live stepper</p>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setIsServiceModalOpen(true)}
            className="p-3 rounded-xl bg-charcoal-900 border border-[#E5D8B0] hover:border-gold-500/50 text-[#1E293B] hover:bg-charcoal-850 transition-all flex flex-col justify-between group shadow-sm text-left"
          >
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 group-hover:scale-110 transition-transform">
              <BellRing className="w-4 h-4" />
            </div>
            <div className="mt-2.5">
              <h3 className="text-xs font-bold text-white group-hover:text-amber-300 transition-colors">
                Concierge Service
              </h3>
              <p className="text-[11px] text-charcoal-300 mt-0.5 line-clamp-1">Amenities &amp; requests</p>
            </div>
          </button>
        </div>
      </div>

      {/* 5. Recent Orders Snapshot */}
      <div className="rounded-2xl bg-charcoal-900 border border-[#E5D8B0] p-4 shadow-md text-[#1E293B]">
        <div className="flex items-center justify-between pb-2 border-b border-[#E5D8B0]">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-gold-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-charcoal-300">
              Recent Orders
            </h3>
          </div>
          <Link
            href="/guest/orders"
            className="text-xs font-medium text-gold-400 hover:text-gold-300 transition-colors"
          >
            All Orders
          </Link>
        </div>

        {guestOrders.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#334155]">
            <p>No orders placed yet for this stay.</p>
            <Link
              href="/guest/dining"
              className="mt-2 inline-block text-gold-400 hover:underline"
            >
              Browse in-room dining menu
            </Link>
          </div>
        ) : (
          <div className="mt-3 space-y-2.5">
            {guestOrders.map((order) => {
              const statusColors: Record<string, string> = {
                pending: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
                accepted: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
                preparing: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
                ready: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
                delivered: 'bg-charcoal-800 text-charcoal-300 border-charcoal-700',
                served: 'bg-charcoal-800 text-charcoal-300 border-charcoal-700',
              };

              return (
                <Link
                  key={order.id}
                  href="/guest/orders"
                  className="p-2.5 rounded-xl bg-[#F4F1EA] border border-[#E5D8B0] hover:border-gold-500/40 flex items-center justify-between gap-3 group transition-all"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#1E293B]">
                        {order.orderReference}
                      </span>
                      <span
                        className={`text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full border ${
                          statusColors[order.status] || 'bg-charcoal-800 text-[#334155]'
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-charcoal-300 mt-1 truncate">
                      {order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-bold text-white block">
                      {formatCurrency(order.total)}
                    </span>
                    <span className="text-[10px] text-gold-400 group-hover:underline">Track &rarr;</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Concierge Request Modal */}
      <Modal
        isOpen={isServiceModalOpen}
        onClose={() => setIsServiceModalOpen(false)}
        title={
          <div className="flex items-center gap-2 text-[#1E293B] font-serif">
            <BellRing className="w-5 h-5 text-gold-600" />
            <span>Concierge &amp; Housekeeping Request</span>
          </div>
        }
        description={`Direct service dispatch for Room ${roomNumber}.`}
        maxWidth="md"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsServiceModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="gold"
              size="sm"
              onClick={handleServiceSubmit}
            >
              Send Request
            </Button>
          </div>
        }
      >
        {serviceSubmitted ? (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
            <p className="font-semibold text-sm">Request Dispatched to Front Desk</p>
            <p className="text-xs text-emerald-700">
              Our hospitality team will attend to Room {roomNumber} shortly.
            </p>
          </div>
        ) : (
          <form onSubmit={handleServiceSubmit} className="space-y-3 py-1 text-sm text-charcoal-800">
            <div>
              <label className="block text-xs font-semibold text-[#1E293B] uppercase tracking-wide mb-1">
                Select Amenity / Service
              </label>
              <select
                value={selectedService}
                onChange={(e) => setSelectedService(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-charcoal-300 bg-white text-[#1E293B] text-sm focus:outline-none focus:ring-2 focus:ring-gold-500"
              >
                <option value="Extra Feather Pillows">Extra Feather Pillows</option>
                <option value="Fresh Towels & Linens">Fresh Bath Towels &amp; Luxury Linens</option>
                <option value="Evening Turndown Service">Evening Turndown Service</option>
                <option value="Espresso Pods & Bottled Water">Espresso Pods &amp; Bottled Water Refill</option>
                <option value="Late Checkout Request">Late Checkout Request (1:00 PM)</option>
                <option value="Luggage Assistance">Luggage Collection &amp; Bell Service</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B] uppercase tracking-wide mb-1">
                Additional Notes (Optional)
              </label>
              <textarea
                value={serviceNotes}
                onChange={(e) => setServiceNotes(e.target.value)}
                placeholder="e.g. Please deliver after 3 PM"
                rows={3}
                className="w-full px-3 py-2 rounded-lg border border-charcoal-300 bg-white text-[#1E293B] text-sm focus:outline-none focus:ring-2 focus:ring-gold-500"
              />
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
