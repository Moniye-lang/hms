'use client';

import React from 'react';
import {
  Clock,
  BedDouble,
  Utensils,
  ShoppingBag,
  Wine,
  ArrowRight,
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  ChefHat,
  BellRing,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { formatTime } from '@/lib/formatters';
import type { FoodAndBeverageOrder, OrderPreparationStatus } from '@/store/types';

export interface KDSOrderCardProps {
  order: FoodAndBeverageOrder;
  onAdvanceStatus: (orderId: string, nextStatus: string) => void;
  onRevertStatus?: (orderId: string, prevStatus: string) => void;
}

export const KDSOrderCard: React.FC<KDSOrderCardProps> = ({
  order,
  onAdvanceStatus,
  onRevertStatus,
}) => {
  // Calculate elapsed time in minutes
  const createdTime = new Date(order.createdAt).getTime();
  const now = Date.now();
  const elapsedMinutes = Math.max(0, Math.floor((now - createdTime) / 60000));

  // Determine elapsed time badge color
  let timerBadgeVariant: 'success' | 'warning' | 'danger' = 'success';
  if (elapsedMinutes >= 30) {
    timerBadgeVariant = 'danger';
  } else if (elapsedMinutes >= 15) {
    timerBadgeVariant = 'warning';
  }

  // Order stages progression
  const restaurantStages: OrderPreparationStatus[] = [
    'pending',
    'accepted',
    'preparing',
    'ready',
    'delivered',
  ];

  const currentStageIndex = restaurantStages.indexOf(
    (order.status as OrderPreparationStatus) || 'pending'
  );

  const canAdvance = currentStageIndex >= 0 && currentStageIndex < restaurantStages.length - 1;
  const canRevert = currentStageIndex > 0;

  const getNextStageLabel = (status: string) => {
    switch (status) {
      case 'pending':
        return 'Accept Order';
      case 'accepted':
        return 'Start Cooking';
      case 'preparing':
        return 'Mark Ready';
      case 'ready':
        return order.department === 'lounge' ? 'Mark Served' : 'Mark Delivered';
      default:
        return 'Advance';
    }
  };

  const getNextStatusValue = (status: string) => {
    switch (status) {
      case 'pending':
        return 'accepted';
      case 'accepted':
        return 'preparing';
      case 'preparing':
        return 'ready';
      case 'ready':
        return order.department === 'lounge' ? 'served' : 'delivered';
      default:
        return status;
    }
  };

  const getPrevStatusValue = (status: string) => {
    if (currentStageIndex > 0) {
      return restaurantStages[currentStageIndex - 1];
    }
    return status;
  };

  // Destination Icon
  const renderDestinationBadge = () => {
    switch (order.destination) {
      case 'room':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gold-900 bg-gold-100 px-2 py-0.5 rounded border border-gold-300">
            <BedDouble className="w-3 h-3 text-gold-700" />
            Room {order.roomNumber || 'Guest'}
          </span>
        );
      case 'table':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-navy-900 bg-navy-100 px-2 py-0.5 rounded border border-navy-300">
            <Utensils className="w-3 h-3 text-navy-700" />
            Table {order.tableNumber || 'Dine-In'}
          </span>
        );
      case 'lounge_seat':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900 bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
            <Wine className="w-3 h-3 text-amber-700" />
            Seat {order.tableNumber || 'Bar'}
          </span>
        );
      case 'pickup':
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-charcoal-800 bg-ivory-200 px-2 py-0.5 rounded border border-ivory-400">
            <ShoppingBag className="w-3 h-3 text-charcoal-600" />
            Pickup
          </span>
        );
    }
  };

  const isHighPriority = elapsedMinutes >= 25 || order.roomNumber === '304' || order.guestName.toLowerCase().includes('vance');

  return (
    <div
      className={`bg-white rounded-xl border transition-all shadow-xs flex flex-col justify-between overflow-hidden ${
        isHighPriority
          ? 'border-amber-400 ring-1 ring-amber-300/40'
          : 'border-ivory-300 hover:border-ivory-400'
      }`}
    >
      {/* Top Header */}
      <div className="p-3 bg-ivory-100/70 border-b border-ivory-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold text-xs text-charcoal-900 tracking-tight">
              {order.orderReference}
            </span>
            {isHighPriority && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-danger-700 bg-danger-50 px-1.5 py-0.5 rounded border border-danger-200 animate-pulse">
                <AlertTriangle className="w-2.5 h-2.5" /> High
              </span>
            )}
          </div>

          {/* Elapsed Timer */}
          <div
            className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded ${
              timerBadgeVariant === 'danger'
                ? 'bg-danger-100 text-danger-800 font-bold'
                : timerBadgeVariant === 'warning'
                ? 'bg-amber-100 text-amber-800'
                : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            <Clock className="w-3 h-3" />
            <span>{elapsedMinutes}m ago</span>
          </div>
        </div>

        <div className="flex items-center justify-between mt-2">
          {renderDestinationBadge()}
          <span className="text-[11px] text-charcoal-600 font-medium truncate max-w-[140px]">
            {order.guestName}
          </span>
        </div>
      </div>

      {/* Ordered Items List */}
      <div className="p-3 space-y-2 flex-1">
        <div className="space-y-1.5">
          {order.items.map((item, idx) => (
            <div key={idx} className="flex items-start justify-between text-xs">
              <div className="flex items-baseline gap-2">
                <span className="w-5 h-5 rounded bg-charcoal-900 text-gold-400 font-bold text-[11px] flex items-center justify-center flex-shrink-0">
                  {item.quantity}
                </span>
                <div>
                  <span className="font-semibold text-charcoal-900 leading-tight block">
                    {item.name}
                  </span>
                  {item.notes && (
                    <span className="text-[11px] text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded mt-0.5 inline-block">
                      Note: {item.notes}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Global Special instructions */}
        {order.specialInstructions && (
          <div className="mt-2.5 p-2 bg-gold-50/70 border border-gold-200 rounded-lg text-[11px] text-gold-950 font-medium">
            <span className="font-bold uppercase tracking-wider text-[10px] text-gold-800 block mb-0.5">
              Special Request:
            </span>
            {order.specialInstructions}
          </div>
        )}
      </div>

      {/* Bottom Stage Progression Actions */}
      <div className="p-2.5 bg-ivory-50 border-t border-ivory-200 flex items-center justify-between gap-2">
        {canRevert && onRevertStatus && (
          <button
            type="button"
            onClick={() => onRevertStatus(order.id, getPrevStatusValue(order.status))}
            className="p-1.5 rounded-lg text-charcoal-400 hover:text-charcoal-700 hover:bg-ivory-200 transition-colors"
            title="Revert stage"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}

        {canAdvance ? (
          <button
            type="button"
            onClick={() => onAdvanceStatus(order.id, getNextStatusValue(order.status))}
            className="w-full flex-1 py-1.5 px-3 rounded-lg bg-charcoal-900 hover:bg-gold-600 text-white font-medium text-xs flex items-center justify-center gap-1.5 transition-all shadow-xs"
          >
            {order.status === 'preparing' ? (
              <BellRing className="w-3.5 h-3.5 text-gold-300" />
            ) : (
              <ChefHat className="w-3.5 h-3.5 text-gold-300" />
            )}
            <span>{getNextStageLabel(order.status)}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <div className="w-full py-1.5 text-center text-xs font-semibold text-emerald-700 bg-emerald-50 rounded-lg border border-emerald-200 flex items-center justify-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Order Completed</span>
          </div>
        )}
      </div>
    </div>
  );
};
