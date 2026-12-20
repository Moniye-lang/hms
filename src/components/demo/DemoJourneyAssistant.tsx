'use client';

import React, { useState, useMemo } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useHotelStore } from '@/store';
import {
  Compass,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  ArrowRight,
  UserCheck,
  Building2,
  UtensilsCrossed,
  Wine,
  Receipt,
  BedDouble,
  ShieldCheck,
  Clock,
  X,
  ExternalLink,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatCurrency, getRoleLabel } from '@/lib/formatters';
import { calculateFolioSummary, roundToCents } from '@/lib/ledgerCalculations';
import type { DemoRole, PaymentMethod } from '@/store/types';

interface JourneyStep {
  step: number;
  title: string;
  role: DemoRole;
  targetRoute: string;
  description: string;
  actionLabel: string;
  simulate: (store: ReturnType<typeof useHotelStore.getState>, router: any) => Promise<void> | void;
}

export const DemoJourneyAssistant: React.FC = () => {
  const router = useRouter();
  const pathname = usePathname();
  const store = useHotelStore();

  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [isMinimized, setIsMinimized] = useState<boolean>(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const showStepFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const steps: JourneyStep[] = useMemo(
    () => [
      {
        step: 1,
        title: 'Walk-in / Reservation Creation',
        role: 'receptionist',
        targetRoute: '/staff/reception',
        description:
          'Create confirmed reservation for Alexander Vance in Room 204 (Standard Deluxe) with initial balance.',
        actionLabel: 'Simulate Step 1: Create Reservation',
        simulate: (s, r) => {
          s.setRole('receptionist');
          const existing = s.reservations.find(
            (res) => res.roomNumber === '204' && res.guestName.includes('Vance')
          );
          if (!existing) {
            const room = s.rooms.find((rm) => rm.roomNumber === '204');
            s.createReservation({
              reference: 'RES-VANCE-204',
              guestId: 'guest-001',
              guestName: 'Alexander Vance',
              guestEmail: 'alexander.vance@example.com',
              guestPhone: '+1 (555) 234-5678',
              roomId: room?.id || 'room-204',
              roomNumber: '204',
              roomCategory: 'Standard Deluxe',
              checkInDate: '2026-11-20',
              checkOutDate: '2026-11-23',
              numberOfGuests: 2,
              totalAmount: 1050,
              depositPaid: 200,
              paymentStatus: 'partially_paid',
              status: 'confirmed',
              bookingSource: 'direct_web',
            });
          }
          r.push('/staff/reception');
          showStepFeedback('Reservation RES-VANCE-204 verified for Alexander Vance.');
        },
      },
      {
        step: 2,
        title: 'Check-in & Stay Activation (Access Code H7K4P9)',
        role: 'receptionist',
        targetRoute: '/staff/reception',
        description:
          'Front desk receptionist checks in Alexander Vance, activating Room 204 and generating active access code H7K4P9.',
        actionLabel: 'Simulate Step 2: Check-in Guest',
        simulate: (s, r) => {
          s.setRole('receptionist');
          const res = s.reservations.find(
            (rv) => rv.roomNumber === '204' && rv.guestName.includes('Vance')
          );
          const room = s.rooms.find((rm) => rm.roomNumber === '204');
          if (res && room) {
            const existingStay = s.activeStays.find((st) => st.roomNumber === '204');
            if (!existingStay) {
              s.checkInGuest(res.id, room.id);
            } else {
              s.updateRoomStatus(room.id, 'OCCUPIED', 'CLEAN');
            }
          }
          r.push('/staff/reception');
          showStepFeedback('Guest checked in. Room 204 is OCCUPIED. Access code H7K4P9 is ACTIVE.');
        },
      },
      {
        step: 3,
        title: 'Switch to Guest Role & Open Portal',
        role: 'guest',
        targetRoute: '/guest/dashboard',
        description:
          'Switch user persona to Alexander Vance. Inspect resident guest dashboard with dynamic access-code card.',
        actionLabel: 'Simulate Step 3: Switch to Guest Portal',
        simulate: (s, r) => {
          s.setRole('guest');
          r.push('/guest/dashboard');
          showStepFeedback('Switched to Guest role (Alexander Vance). Access code displayed on card.');
        },
      },
      {
        step: 4,
        title: 'Order In-Room Dining (Charged to Room)',
        role: 'guest',
        targetRoute: '/guest/dining',
        description:
          'Guest orders Pan-Seared Scallops and Wagyu Ribeye from restaurant menu, charged to Room 204.',
        actionLabel: 'Simulate Step 4: Place Dining Order',
        simulate: (s, r) => {
          s.setRole('guest');
          const stay = s.activeStays.find((st) => st.roomNumber === '204');
          const orderRef = `ORD-RES-${Date.now().toString().slice(-4)}`;
          const subtotal = 113.0;
          const tax = roundToCents(subtotal * 0.085);
          const total = roundToCents(subtotal + tax);

          s.createOrder({
            orderReference: orderRef,
            department: 'restaurant',
            guestId: stay?.guestId || 'guest-001',
            guestName: 'Alexander Vance',
            roomNumber: '204',
            orderSource: 'guest_app',
            destination: 'room',
            items: [
              { menuItemId: 'rest-001', name: 'Pan-Seared Diver Scallops', quantity: 1, unitPrice: 28, totalPrice: 28 },
              { menuItemId: 'rest-002', name: 'Prime Wagyu Ribeye (10oz)', quantity: 1, unitPrice: 85, totalPrice: 85 },
            ],
            subtotal,
            tax,
            discount: 0,
            total,
            paymentMethod: 'charged_to_room',
            paymentStatus: 'charged_to_room',
            status: 'pending',
            isInventoryDeducted: false,
          });

          r.push('/guest/orders');
          showStepFeedback(`In-room dining order ${orderRef} placed ($${total.toFixed(2)}) charged to room.`);
        },
      },
      {
        step: 5,
        title: 'KDS Kanban: Progress Order to Delivered',
        role: 'restaurant_manager',
        targetRoute: '/staff/restaurant',
        description:
          'Switch to Restaurant Manager / Kitchen Chef. Advance pending order through Preparing -> Ready -> Delivered.',
        actionLabel: 'Simulate Step 5: Advance KDS to Delivered',
        simulate: (s, r) => {
          s.setRole('restaurant_manager');
          const order = s.restaurantOrders.find(
            (o) => o.roomNumber === '204' && o.status !== 'delivered'
          );
          if (order) {
            s.updateOrderStatus(order.id, 'restaurant', 'preparing');
            s.updateOrderStatus(order.id, 'restaurant', 'ready');
            s.updateOrderStatus(order.id, 'restaurant', 'delivered');
            s.deductInventoryForOrder(order.id, 'restaurant');
          }
          r.push('/staff/restaurant');
          showStepFeedback('KDS order advanced to Delivered. Kitchen completed preparation.');
        },
      },
      {
        step: 6,
        title: 'Verify Idempotent Inventory Recipe Deduction',
        role: 'restaurant_manager',
        targetRoute: '/staff/inventory',
        description:
          'Inspect automated stock deductions for scallop and wagyu ingredients with isInventoryDeducted idempotency guard.',
        actionLabel: 'Simulate Step 6: Verify Stock Audit',
        simulate: (s, r) => {
          s.setRole('restaurant_manager');
          r.push('/staff/inventory');
          showStepFeedback('Inventory verified: recipe ingredients deducted idempotently.');
        },
      },
      {
        step: 7,
        title: 'Track 5-Stage Order Delivery on Stepper',
        role: 'guest',
        targetRoute: '/guest/orders',
        description:
          'Switch back to Guest role. Observe live 5-stage visual progress stepper displaying order delivered to Room 204.',
        actionLabel: 'Simulate Step 7: View Order Stepper',
        simulate: (s, r) => {
          s.setRole('guest');
          r.push('/guest/orders');
          showStepFeedback('Guest Order Stepper shows "Delivered" with green badge and confirmation.');
        },
      },
      {
        step: 8,
        title: 'Order Artisan Cocktails at The Velvet Lounge',
        role: 'guest',
        targetRoute: '/guest/lounge',
        description:
          'Guest orders Smoked Old Fashioned and Truffle Pommes Frites, charged to Room 204 folio.',
        actionLabel: 'Simulate Step 8: Order Cocktails',
        simulate: (s, r) => {
          s.setRole('guest');
          const stay = s.activeStays.find((st) => st.roomNumber === '204');
          const orderRef = `ORD-LNG-${Date.now().toString().slice(-4)}`;
          const subtotal = 42.0;
          const tax = roundToCents(subtotal * 0.085);
          const total = roundToCents(subtotal + tax);

          s.createOrder({
            orderReference: orderRef,
            department: 'lounge',
            guestId: stay?.guestId || 'guest-001',
            guestName: 'Alexander Vance',
            roomNumber: '204',
            orderSource: 'guest_app',
            destination: 'room',
            items: [
              { menuItemId: 'lng-001', name: 'Smoked Old Fashioned', quantity: 1, unitPrice: 24, totalPrice: 24 },
              { menuItemId: 'lng-002', name: 'Truffle Pommes Frites', quantity: 1, unitPrice: 18, totalPrice: 18 },
            ],
            subtotal,
            tax,
            discount: 0,
            total,
            paymentMethod: 'charged_to_room',
            paymentStatus: 'charged_to_room',
            status: 'pending',
            isInventoryDeducted: false,
          });

          r.push('/guest/bills');
          showStepFeedback(`Lounge cocktail order ${orderRef} placed ($${total.toFixed(2)}) charged to room.`);
        },
      },
      {
        step: 9,
        title: 'Lounge Manager: View Order & Settle to Tab',
        role: 'lounge_manager',
        targetRoute: '/staff/lounge',
        description:
          'Switch to Lounge Manager. View cocktail order in active lounge queue and mark served/delivered.',
        actionLabel: 'Simulate Step 9: Service Lounge Order',
        simulate: (s, r) => {
          s.setRole('lounge_manager');
          const order = s.loungeOrders.find(
            (o) => o.roomNumber === '204' && o.status !== 'delivered'
          );
          if (order) {
            s.updateOrderStatus(order.id, 'lounge', 'delivered');
            s.deductInventoryForOrder(order.id, 'lounge');
          }
          r.push('/staff/lounge');
          showStepFeedback('Lounge order served. Debited cleanly to Room 204 consolidated folio.');
        },
      },
      {
        step: 10,
        title: 'Guest Views Consolidated Stay Folio',
        role: 'guest',
        targetRoute: '/guest/bills',
        description:
          'Switch to Guest role. Inspect authoritative unified bill combining room + restaurant + lounge charges.',
        actionLabel: 'Simulate Step 10: Inspect Consolidated Folio',
        simulate: (s, r) => {
          s.setRole('guest');
          r.push('/guest/bills');
          showStepFeedback('Consolidated stay statement shows room, dining & lounge debits with live balance.');
        },
      },
      {
        step: 11,
        title: 'Front Desk Views Room 204 Occupied State',
        role: 'receptionist',
        targetRoute: '/staff/reception',
        description:
          'Front Desk Receptionist monitors occupied room grid and prepares guest checkout.',
        actionLabel: 'Simulate Step 11: Front Desk Monitoring',
        simulate: (s, r) => {
          s.setRole('receptionist');
          r.push('/staff/reception');
          showStepFeedback('Reception verified Room 204 is OCCUPIED with active stay and open folio.');
        },
      },
      {
        step: 12,
        title: 'Initiate Checkout Workflow for Alexander Vance',
        role: 'receptionist',
        targetRoute: '/staff/reception',
        description:
          'Open checkout modal for Room 204. Review itemized departmental debits and calculate remaining balance.',
        actionLabel: 'Simulate Step 12: Open Checkout Modal',
        simulate: (s, r) => {
          s.setRole('receptionist');
          r.push('/staff/reception');
          showStepFeedback('Checkout initiated for Room 204. Consolidated charges reviewed.');
        },
      },
      {
        step: 13,
        title: 'Settle Outstanding Balance via Card/Cash',
        role: 'receptionist',
        targetRoute: '/staff/reception',
        description:
          'Process simulated final settlement payment posting credit record to stay folio.',
        actionLabel: 'Simulate Step 13: Settle Folio Balance',
        simulate: (s, r) => {
          s.setRole('receptionist');
          const stay = s.activeStays.find((st) => st.roomNumber === '204');
          if (stay) {
            const summary = s.getFolioSummary(stay.id);
            if (summary.outstandingBalance > 0) {
              s.postLedgerTransaction(stay.id, {
                stayId: stay.id,
                folioId: stay.folioId,
                department: 'front_desk',
                description: 'Front Desk Checkout Settlement (Credit Card)',
                amount: summary.outstandingBalance,
                transactionType: 'payment',
                paymentMethod: 'credit_card',
                paymentStatus: 'paid',
                referenceId: `RCP-${Date.now().toString().slice(-6)}`,
              });
            }
          }
          r.push('/staff/reception');
          showStepFeedback('Folio balance settled to ₦0.00. Payment credit recorded.');
        },
      },
      {
        step: 14,
        title: 'Complete Checkout, Expire Code & Generate Receipt',
        role: 'receptionist',
        targetRoute: '/staff/reception',
        description:
          'Checkout completes: receipt RCP-XXXXXX generated, stay closed, and keyless access code H7K4P9 expired.',
        actionLabel: 'Simulate Step 14: Finalize Checkout',
        simulate: (s, r) => {
          s.setRole('receptionist');
          const stay = s.activeStays.find((st) => st.roomNumber === '204');
          if (stay) {
            s.checkOutGuest(stay.id, 'credit_card');
          }
          r.push('/staff/reception');
          showStepFeedback('Stay closed. Keycode H7K4P9 EXPIRED. Official receipt generated.');
        },
      },
      {
        step: 15,
        title: 'Housekeeping Turnaround to AVAILABLE + INSPECTED',
        role: 'receptionist',
        targetRoute: '/staff/reception',
        description:
          'Room 204 transitions to AVAILABLE + DIRTY, progressing through Cleaning -> Clean -> Inspected for new arrivals.',
        actionLabel: 'Simulate Step 15: Complete Housekeeping',
        simulate: (s, r) => {
          s.setRole('receptionist');
          const room = s.rooms.find((rm) => rm.roomNumber === '204');
          if (room) {
            s.updateHousekeepingStatus(room.id, 'CLEANING');
            s.updateHousekeepingStatus(room.id, 'CLEAN');
            s.updateHousekeepingStatus(room.id, 'INSPECTED');
            s.updateRoomStatus(room.id, 'AVAILABLE', 'INSPECTED');
          }
          r.push('/staff/reception');
          showStepFeedback('Room 204 turnaround complete: AVAILABLE & INSPECTED. 15-Step Journey Finished!');
        },
      },
    ],
    []
  );

  const activeStep = steps[currentStepIndex];
  const progressPercent = Math.round(((currentStepIndex + 1) / steps.length) * 100);

  const handleSimulate = async () => {
    try {
      await activeStep.simulate(store, router);
      if (currentStepIndex < steps.length - 1) {
        setCurrentStepIndex((prev) => prev + 1);
      }
    } catch (e) {
      console.error(e);
      showStepFeedback('Error during step simulation.');
    }
  };

  const handleGoToPage = () => {
    router.push(activeStep.targetRoute);
  };

  const handleResetJourney = () => {
    setCurrentStepIndex(0);
    showStepFeedback('Reset walkthrough guide back to Step 1.');
  };

  if (isMinimized) {
    return (
      <div className="fixed bottom-5 right-5 z-50">
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#1E293B] text-gold-400 border border-gold-500/50 shadow-luxury-lg hover:scale-105 transition-all cursor-pointer font-serif font-bold text-xs"
        >
          <Compass className="w-4 h-4 text-gold-400 animate-spin-slow" />
          <span>15-Step Demo Journey ({currentStepIndex + 1}/15)</span>
          <ChevronUp className="w-3.5 h-3.5 text-gold-400" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 w-96 max-w-[calc(100vw-2.5rem)] rounded-2xl bg-[#1E293B]/95 backdrop-blur-md border border-gold-500/40 text-ivory-50 shadow-luxury-2xl overflow-hidden transition-all duration-300">
      {/* Header */}
      <div className="px-4 py-3 bg-gradient-to-r from-navy-900 to-navy-950 border-b border-gold-500/30 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-gold-500/20 text-gold-400 flex items-center justify-center border border-gold-500/40">
            <Compass className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-serif text-xs font-bold text-gold-300 tracking-wide uppercase">
              15-Step Guest Journey Guide
            </h3>
            <p className="text-[10px] text-ivory-300">Alexander Vance &bull; Room 204</p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1 rounded text-ivory-400 hover:text-white hover:bg-navy-800 transition-colors"
            title={isExpanded ? 'Collapse view' : 'Expand view'}
          >
            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setIsMinimized(true)}
            className="p-1 rounded text-ivory-400 hover:text-white hover:bg-navy-800 transition-colors"
            title="Minimize to pill"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-navy-900 h-1.5 overflow-hidden">
        <div
          className="h-1.5 bg-gradient-to-r from-gold-500 to-gold-300 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Body Content */}
      {isExpanded && (
        <div className="p-4 space-y-3.5 text-xs">
          {/* Step Metadata & Navigation */}
          <div className="flex items-center justify-between">
            <span className="font-serif font-bold text-gold-400 text-sm">
              Step {activeStep.step} of 15
            </span>
            <div className="flex items-center gap-1.5">
              <Badge variant="gold" size="sm">
                Role: {getRoleLabel(activeStep.role)}
              </Badge>
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-white text-sm mb-1">{activeStep.title}</h4>
            <p className="text-[11px] text-ivory-300 leading-relaxed">
              {activeStep.description}
            </p>
          </div>

          {/* Feedback Toast */}
          {feedback && (
            <div className="p-2 rounded-lg bg-gold-500/20 border border-gold-500/40 text-gold-200 text-[11px] flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 className="w-3.5 h-3.5 text-gold-400 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Action Triggers */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <Button
              variant="gold"
              size="sm"
              onClick={handleSimulate}
              className="text-xs font-semibold"
              leftIcon={<Sparkles className="w-3.5 h-3.5" />}
            >
              Simulate Step
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleGoToPage}
              className="text-xs border-gold-400 text-gold-300 hover:bg-gold-500/20"
              rightIcon={<ExternalLink className="w-3 h-3" />}
            >
              Go to Page
            </Button>
          </div>

          {/* Stepper Controls */}
          <div className="flex items-center justify-between pt-2 border-t border-navy-800 text-[11px]">
            <button
              type="button"
              disabled={currentStepIndex === 0}
              onClick={() => setCurrentStepIndex((prev) => Math.max(0, prev - 1))}
              className="inline-flex items-center gap-1 text-ivory-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Previous
            </button>

            <button
              type="button"
              onClick={handleResetJourney}
              className="inline-flex items-center gap-1 text-gold-400 hover:text-gold-300 cursor-pointer text-[10px]"
            >
              <RotateCcw className="w-3 h-3" /> Reset Walkthrough
            </button>

            <button
              type="button"
              disabled={currentStepIndex === steps.length - 1}
              onClick={() => setCurrentStepIndex((prev) => Math.min(steps.length - 1, prev + 1))}
              className="inline-flex items-center gap-1 text-ivory-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
