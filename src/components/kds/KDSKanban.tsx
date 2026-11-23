'use client';

import React, { useState, useMemo } from 'react';
import {
  ChefHat,
  Clock,
  Filter,
  CheckCircle2,
  AlertCircle,
  Flame,
  BellRing,
  Truck,
  RotateCcw,
} from 'lucide-react';
import { KDSOrderCard } from './KDSOrderCard';
import { Badge } from '@/components/ui/Badge';
import { useHotelStore } from '@/store';
import type { FoodAndBeverageOrder, DiningDestination } from '@/store/types';

export interface KDSKanbanProps {
  department: 'restaurant' | 'lounge';
}

interface ColumnConfig {
  key: string;
  label: string;
  icon: React.ReactNode;
  bgClass: string;
  badgeClass: string;
}

export const KDSKanban: React.FC<KDSKanbanProps> = ({ department }) => {
  const store = useHotelStore();
  const orders = department === 'restaurant' ? store.restaurantOrders : store.loungeOrders;

  const [destinationFilter, setDestinationFilter] = useState<'all' | DiningDestination>('all');

  // Define 5 columns
  const columns: ColumnConfig[] = [
    {
      key: 'pending',
      label: '1. Pending Orders',
      icon: <Clock className="w-4 h-4 text-amber-500" />,
      bgClass: 'bg-amber-50/50 border-amber-200/70',
      badgeClass: 'bg-amber-100 text-amber-800',
    },
    {
      key: 'accepted',
      label: '2. Accepted',
      icon: <ChefHat className="w-4 h-4 text-blue-500" />,
      bgClass: 'bg-blue-50/50 border-blue-200/70',
      badgeClass: 'bg-blue-100 text-blue-800',
    },
    {
      key: 'preparing',
      label: '3. In Preparation',
      icon: <Flame className="w-4 h-4 text-orange-500" />,
      bgClass: 'bg-orange-50/50 border-orange-200/70',
      badgeClass: 'bg-orange-100 text-orange-800',
    },
    {
      key: 'ready',
      label: '4. Ready for Service',
      icon: <BellRing className="w-4 h-4 text-gold-600" />,
      bgClass: 'bg-gold-50/50 border-gold-200/70',
      badgeClass: 'bg-gold-100 text-gold-900',
    },
    {
      key: department === 'lounge' ? 'served' : 'delivered',
      label: department === 'lounge' ? '5. Served' : '5. Delivered',
      icon: <Truck className="w-4 h-4 text-emerald-600" />,
      bgClass: 'bg-emerald-50/50 border-emerald-200/70',
      badgeClass: 'bg-emerald-100 text-emerald-900',
    },
  ];

  // Filter orders by destination
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      if (destinationFilter === 'all') return true;
      return order.destination === destinationFilter;
    });
  }, [orders, destinationFilter]);

  // Group orders into columns
  const columnOrdersMap = useMemo(() => {
    const map: Record<string, FoodAndBeverageOrder[]> = {
      pending: [],
      accepted: [],
      preparing: [],
      ready: [],
      delivered: [],
      served: [],
    };

    filteredOrders.forEach((ord) => {
      const statusKey = ord.status.toLowerCase();
      if (map[statusKey]) {
        map[statusKey].push(ord);
      } else {
        // Fallback for delivered / served equivalence
        if (statusKey === 'delivered' || statusKey === 'served') {
          map[department === 'lounge' ? 'served' : 'delivered'].push(ord);
        } else {
          map.pending.push(ord);
        }
      }
    });

    return map;
  }, [filteredOrders, department]);

  const handleAdvanceStatus = (orderId: string, nextStatus: string) => {
    store.updateOrderStatus(orderId, department, nextStatus);
  };

  const handleRevertStatus = (orderId: string, prevStatus: string) => {
    store.updateOrderStatus(orderId, department, prevStatus);
  };

  // Operational metrics
  const activeOrdersCount = orders.filter(
    (o) => o.status !== 'delivered' && o.status !== 'served' && o.status !== 'cancelled'
  ).length;

  const urgentOrdersCount = orders.filter((o) => {
    if (o.status === 'delivered' || o.status === 'served') return false;
    const elapsed = Math.floor((Date.now() - new Date(o.createdAt).getTime()) / 60000);
    return elapsed >= 25;
  }).length;

  return (
    <div className="flex flex-col space-y-4">
      {/* Top Filter and Metrics Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-ivory-300 shadow-xs">
        {/* Left: Metrics badges */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <h3 className="font-serif font-bold text-sm text-charcoal-900">
              {department === 'restaurant' ? 'Kitchen Display System (KDS)' : 'Bar Order Display System'}
            </h3>
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs">
            <span className="bg-ivory-100 text-charcoal-700 px-2 py-0.5 rounded border border-ivory-300 font-medium">
              {activeOrdersCount} Active Tickets
            </span>
            {urgentOrdersCount > 0 && (
              <span className="bg-danger-100 text-danger-800 px-2 py-0.5 rounded border border-danger-200 font-bold flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> {urgentOrdersCount} Exceeding 25m
              </span>
            )}
          </div>
        </div>

        {/* Right: Destination Filter */}
        <div className="flex items-center gap-1.5 self-end sm:self-auto">
          <span className="text-xs text-charcoal-500 flex items-center gap-1 mr-1">
            <Filter className="w-3 h-3" /> Filter:
          </span>
          <button
            type="button"
            onClick={() => setDestinationFilter('all')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-all ${
              destinationFilter === 'all'
                ? 'bg-charcoal-900 text-gold-400 font-semibold'
                : 'bg-ivory-200 text-charcoal-600 hover:bg-ivory-300'
            }`}
          >
            All Destinations
          </button>
          <button
            type="button"
            onClick={() => setDestinationFilter('room')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-all ${
              destinationFilter === 'room'
                ? 'bg-charcoal-900 text-gold-400 font-semibold'
                : 'bg-ivory-200 text-charcoal-600 hover:bg-ivory-300'
            }`}
          >
            In-Room
          </button>
          <button
            type="button"
            onClick={() => setDestinationFilter(department === 'lounge' ? 'lounge_seat' : 'table')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-all ${
              destinationFilter === 'table' || destinationFilter === 'lounge_seat'
                ? 'bg-charcoal-900 text-gold-400 font-semibold'
                : 'bg-ivory-200 text-charcoal-600 hover:bg-ivory-300'
            }`}
          >
            {department === 'lounge' ? 'Bar / Seating' : 'Dining Tables'}
          </button>
          <button
            type="button"
            onClick={() => setDestinationFilter('pickup')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-all ${
              destinationFilter === 'pickup'
                ? 'bg-charcoal-900 text-gold-400 font-semibold'
                : 'bg-ivory-200 text-charcoal-600 hover:bg-ivory-300'
            }`}
          >
            Pickup
          </button>
        </div>
      </div>

      {/* 5-Column Kanban Board */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3.5 items-start">
        {columns.map((col) => {
          const colOrders = columnOrdersMap[col.key] || [];

          return (
            <div
              key={col.key}
              className={`flex flex-col rounded-xl border p-3 min-h-[620px] max-h-[750px] ${col.bgClass}`}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-ivory-300/80">
                <div className="flex items-center gap-1.5">
                  {col.icon}
                  <span className="font-serif font-bold text-xs text-charcoal-900">
                    {col.label}
                  </span>
                </div>
                <span
                  className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full ${col.badgeClass}`}
                >
                  {colOrders.length}
                </span>
              </div>

              {/* Column Order Cards Scroll Area */}
              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                {colOrders.length === 0 ? (
                  <div className="h-40 flex flex-col items-center justify-center text-center text-charcoal-400 border border-dashed border-ivory-300 rounded-lg p-4">
                    <CheckCircle2 className="w-5 h-5 mb-1 opacity-40 text-charcoal-400" />
                    <span className="text-xs">No orders in this stage</span>
                  </div>
                ) : (
                  colOrders.map((ord) => (
                    <KDSOrderCard
                      key={ord.id}
                      order={ord}
                      onAdvanceStatus={handleAdvanceStatus}
                      onRevertStatus={handleRevertStatus}
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
