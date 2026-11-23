'use client';

import React from 'react';
import {
  BedDouble,
  CheckCircle2,
  Users,
  CalendarClock,
  Sparkles,
  LogIn,
  LogOut,
  TrendingUp,
} from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';
import type { ReceptionKPIStats } from './receptionUtils';

interface ReceptionKPIsProps {
  stats: ReceptionKPIStats;
  operationalDate?: string;
  onFilterClick?: (filterType: string, value: string) => void;
}

export const ReceptionKPIs: React.FC<ReceptionKPIsProps> = ({
  stats,
  operationalDate = '2026-11-14',
  onFilterClick,
}) => {
  const cards = [
    // Row 1: Fleet Inventory
    {
      id: 'total',
      title: 'Total Rooms',
      value: stats.totalRooms.toString(),
      subtext: '4 categories across 4 floors',
      badge: 'Fleet',
      icon: BedDouble,
      iconBg: 'bg-navy-900/30 text-navy-300 border-navy-700/40',
      borderAccent: 'border-l-navy-600',
      onClick: () => onFilterClick?.('occupancy', 'ALL'),
    },
    {
      id: 'available',
      title: 'Available Rooms',
      value: stats.availableRooms.toString(),
      subtext: 'Ready for check-in / booking',
      badge: 'Vacant',
      icon: CheckCircle2,
      iconBg: 'bg-emerald-950/40 text-emerald-400 border-emerald-800/40',
      borderAccent: 'border-l-emerald-500',
      onClick: () => onFilterClick?.('occupancy', 'AVAILABLE'),
    },
    {
      id: 'occupied',
      title: 'Occupied Rooms',
      value: stats.occupiedRooms.toString(),
      subtext: 'Active in-house guests',
      badge: 'In-House',
      icon: Users,
      iconBg: 'bg-[#D4AF37]/20 text-[#D4AF37] border-[#D4AF37]/30',
      borderAccent: 'border-l-gold-500',
      onClick: () => onFilterClick?.('occupancy', 'OCCUPIED'),
    },
    {
      id: 'cleaning',
      title: 'Needs Cleaning',
      value: stats.roomsNeedingCleaning.toString(),
      subtext: 'Dirty or cleaning in progress',
      badge: 'Turnaround',
      icon: Sparkles,
      iconBg: 'bg-amber-950/40 text-amber-400 border-amber-800/40',
      borderAccent: 'border-l-amber-500',
      onClick: () => onFilterClick?.('housekeeping', 'NEEDS_CLEANING'),
    },
    // Row 2: Flow Operations & Revenue Highlight
    {
      id: 'arrivals',
      title: 'Arrivals Today',
      value: stats.expectedArrivalsToday.toString(),
      subtext: `Expected for ${operationalDate}`,
      badge: 'Check-In',
      icon: LogIn,
      iconBg: 'bg-indigo-950/40 text-indigo-400 border-indigo-800/40',
      borderAccent: 'border-l-indigo-500',
      onClick: () => onFilterClick?.('arrivals', operationalDate),
    },
    {
      id: 'departures',
      title: 'Departures Today',
      value: stats.expectedDeparturesToday.toString(),
      subtext: 'Checkouts scheduled today',
      badge: 'Check-Out',
      icon: LogOut,
      iconBg: 'bg-rose-950/40 text-rose-400 border-rose-800/40',
      borderAccent: 'border-l-rose-500',
      onClick: () => onFilterClick?.('departures', operationalDate),
    },
    {
      id: 'reserved',
      title: 'Upcoming Reserved',
      value: stats.reservedRooms.toString(),
      subtext: 'Confirmed upcoming bookings',
      badge: 'Reserved',
      icon: CalendarClock,
      iconBg: 'bg-sky-950/40 text-sky-400 border-sky-800/40',
      borderAccent: 'border-l-sky-500',
      onClick: () => onFilterClick?.('occupancy', 'RESERVED'),
    },
    {
      id: 'revenue',
      title: 'Occupancy & Revenue',
      value: `${stats.occupancyRate}%`,
      subtext: `Today's Rev: ${formatCurrency(stats.todayAccommodationRevenue)}`,
      badge: 'Highlight',
      icon: TrendingUp,
      iconBg: 'bg-[#D4AF37]/25 text-[#D4AF37] border-[#D4AF37]/40',
      borderAccent: 'border-l-gold-400',
      isHero: true,
      onClick: () => onFilterClick?.('financials', 'today'),
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 lg:gap-5">
      {cards.map((card) => {
        const IconComponent = card.icon;

        if (card.isHero) {
          return (
            <div
              key={card.id}
              onClick={card.onClick}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  card.onClick();
                }
              }}
              className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#101C33] via-[#121212] to-[#0A0A0A] p-4 sm:p-5 text-white border border-[#D4AF37]/50 shadow-luxury hover:border-[#D4AF37] hover:shadow-[0_6px_28px_rgba(212,175,55,0.22)] transition-all duration-200 cursor-pointer group text-left"
            >
              <div className="flex items-center justify-between mb-2 sm:mb-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37]">
                  {card.title}
                </span>
                <div className="w-8 h-8 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37] transition-transform group-hover:scale-105 shrink-0">
                  <IconComponent className="w-4 h-4" />
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-serif text-3xl font-bold tracking-tight text-white group-hover:text-[#D4AF37] transition-colors">
                  {card.value}
                </span>
                <span className="text-xs text-ivory-300">occupancy</span>
              </div>
              <p className="mt-2 text-xs font-medium text-gold-300 truncate" title={card.subtext}>
                {card.subtext}
              </p>
            </div>
          );
        }

        return (
          <div
            key={card.id}
            onClick={card.onClick}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                card.onClick();
              }
            }}
            className="group relative rounded-2xl border border-charcoal-800/80 bg-[#121212] p-4 sm:p-5 shadow-md hover:shadow-luxury hover:border-[#D4AF37]/60 transition-all duration-200 cursor-pointer text-left hover:-translate-y-0.5"
          >
            <div className="flex items-center justify-between mb-2 sm:mb-3">
              <span className="text-[11px] font-medium tracking-wide text-ivory-300/80 uppercase">
                {card.title}
              </span>
              <div
                className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${card.iconBg} transition-transform group-hover:scale-105`}
              >
                <IconComponent className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-serif text-3xl font-bold tracking-tight text-white group-hover:text-[#D4AF37] transition-colors">
                {card.value}
              </span>
            </div>
            <p className="mt-2 text-xs text-ivory-400/90 truncate" title={card.subtext}>
              {card.subtext}
            </p>
          </div>
        );
      })}
    </div>
  );
};
