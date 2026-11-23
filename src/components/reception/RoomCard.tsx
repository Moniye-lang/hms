'use client';

import React, { useState } from 'react';
import {
  Bed,
  Users,
  Sparkles,
  KeyRound,
  MoreVertical,
  ArrowRight,
  ShieldAlert,
  CalendarCheck,
  CheckCircle,
  Eye,
} from 'lucide-react';
import type { Room, Stay, RoomOccupancyStatus, HousekeepingStatus } from '@/store/types';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency, getOccupancyBadgeVariant, getHousekeepingBadgeVariant } from '@/lib/formatters';
import { getNextHousekeepingStatus, getHousekeepingActionLabel } from './receptionUtils';

interface RoomCardProps {
  room: Room;
  activeStay?: Stay;
  onSelectRoom?: (room: Room) => void;
  onUpdateHousekeeping?: (roomId: string, status: HousekeepingStatus) => void;
  onUpdateOccupancy?: (roomId: string, status: RoomOccupancyStatus) => void;
  onInitiateCheckIn?: (room: Room) => void;
  onInitiateCheckOut?: (stay: Stay) => void;
  onInitiateWalkIn?: (room: Room) => void;
}

export const RoomCard: React.FC<RoomCardProps> = ({
  room,
  activeStay,
  onSelectRoom,
  onUpdateHousekeeping,
  onUpdateOccupancy,
  onInitiateCheckIn,
  onInitiateCheckOut,
  onInitiateWalkIn,
}) => {
  const [showQuickMenu, setShowQuickMenu] = useState(false);

  const nextHkStatus = getNextHousekeepingStatus(room.housekeepingStatus);
  const hkActionLabel = getHousekeepingActionLabel(room.housekeepingStatus);

  const handleAdvanceHousekeeping = (e: React.MouseEvent) => {
    e.stopPropagation();
    onUpdateHousekeeping?.(room.id, nextHkStatus);
  };

  const statusBorderClass =
    room.occupancyStatus === 'OCCUPIED'
      ? 'border-[#D4AF37]/50 ring-1 ring-[#D4AF37]/25 shadow-sm'
      : room.occupancyStatus === 'AVAILABLE'
      ? 'border-emerald-300/70 hover:border-emerald-400'
      : room.occupancyStatus === 'RESERVED'
      ? 'border-sky-300/70 hover:border-sky-400'
      : 'border-rose-300/70 hover:border-rose-400';

  return (
    <div
      onClick={() => onSelectRoom?.(room)}
      className={`group relative flex flex-col justify-between rounded-2xl border bg-white p-4 sm:p-5 shadow-sm hover:shadow-luxury transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${statusBorderClass}`}
    >
      {/* Top Header */}
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif text-2xl font-bold tracking-tight text-charcoal-900 group-hover:text-[#9E7D22] transition-colors">
                Room {room.roomNumber}
              </span>
              <span className="text-[11px] font-medium text-charcoal-600 bg-ivory-200 px-2.5 py-0.5 rounded-full border border-ivory-300">
                Floor {room.floor}
              </span>
            </div>
            <p className="text-xs font-medium text-charcoal-600 mt-1 line-clamp-1">
              {room.category}
            </p>
          </div>

          {/* Quick Action Menu Toggle (36x36px touch target) */}
          <div className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowQuickMenu(!showQuickMenu);
              }}
              className="w-9 h-9 flex items-center justify-center text-charcoal-400 hover:text-charcoal-700 hover:bg-ivory-200 rounded-lg transition-colors cursor-pointer"
              title="Room actions"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {/* Quick Context Menu */}
            {showQuickMenu && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowQuickMenu(false);
                  }}
                />
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-10 z-30 w-52 rounded-xl bg-white border border-ivory-300 shadow-luxury-lg py-2 text-xs text-charcoal-700 animate-in fade-in zoom-in-95"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setShowQuickMenu(false);
                      onSelectRoom?.(room);
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-ivory-100 flex items-center gap-2"
                  >
                    <Eye className="w-4 h-4 text-charcoal-500" />
                    <span>View Details &amp; History</span>
                  </button>

                  <div className="my-1.5 border-t border-ivory-200" />

                  <div className="px-3.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-charcoal-400">
                    Housekeeping State
                  </div>
                  {(['CLEAN', 'INSPECTED', 'CLEANING', 'DIRTY'] as HousekeepingStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setShowQuickMenu(false);
                        onUpdateHousekeeping?.(room.id, st);
                      }}
                      className={`w-full text-left px-3.5 py-1.5 text-xs hover:bg-ivory-100 flex items-center justify-between ${
                        room.housekeepingStatus === st ? 'font-semibold text-gold-700 bg-gold-50/50' : ''
                      }`}
                    >
                      <span>Mark {st}</span>
                      {room.housekeepingStatus === st && <CheckCircle className="w-3.5 h-3.5 text-gold-600" />}
                    </button>
                  ))}

                  <div className="my-1.5 border-t border-ivory-200" />

                  <div className="px-3.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-charcoal-400">
                    Occupancy State
                  </div>
                  {(['AVAILABLE', 'OCCUPIED', 'RESERVED', 'OUT_OF_SERVICE'] as RoomOccupancyStatus[]).map((occ) => (
                    <button
                      key={occ}
                      type="button"
                      onClick={() => {
                        setShowQuickMenu(false);
                        onUpdateOccupancy?.(room.id, occ);
                      }}
                      className={`w-full text-left px-3.5 py-1.5 text-xs hover:bg-ivory-100 flex items-center justify-between ${
                        room.occupancyStatus === occ ? 'font-semibold text-gold-700 bg-gold-50/50' : ''
                      }`}
                    >
                      <span>{occ.replace(/_/g, ' ')}</span>
                      {room.occupancyStatus === occ && <CheckCircle className="w-3.5 h-3.5 text-gold-600" />}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Dual Status Badges */}
        <div className="flex flex-wrap items-center gap-2 mt-3.5">
          <Badge variant={getOccupancyBadgeVariant(room.occupancyStatus)} size="sm" dot>
            {room.occupancyStatus.replace(/_/g, ' ')}
          </Badge>
          <Badge variant={getHousekeepingBadgeVariant(room.housekeepingStatus)} size="sm">
            {room.housekeepingStatus}
          </Badge>
        </div>

        {/* In-House Guest Pill if OCCUPIED */}
        {room.occupancyStatus === 'OCCUPIED' && activeStay && (
          <div className="mt-3.5 p-3 rounded-xl bg-gold-50/80 border border-gold-200/90 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-charcoal-900 truncate">
                {activeStay.guestName}
              </span>
              <span className="font-mono text-[11px] font-bold tracking-wider text-[#9E7D22] bg-[#D4AF37]/20 px-2 py-0.5 rounded border border-[#D4AF37]/30 shrink-0">
                {activeStay.accessCode}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-charcoal-500 mt-2">
              <span>Checkout: {activeStay.expectedCheckOutDate}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onInitiateCheckOut?.(activeStay);
                }}
                className="text-[#9E7D22] hover:text-[#7F6317] font-semibold underline underline-offset-2 ml-1 cursor-pointer"
              >
                Folio &amp; Out &rarr;
              </button>
            </div>
          </div>
        )}

        {/* Reserved badge if RESERVED */}
        {room.occupancyStatus === 'RESERVED' && (
          <div className="mt-3.5 p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-800 flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-medium">
              <CalendarCheck className="w-4 h-4 text-sky-600 shrink-0" />
              <span>Incoming guest today</span>
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onInitiateCheckIn?.(room);
              }}
              className="text-sky-900 hover:underline font-bold ml-1 cursor-pointer"
            >
              Check-In &rarr;
            </button>
          </div>
        )}

        {/* Out of Service alert if OUT_OF_SERVICE */}
        {room.occupancyStatus === 'OUT_OF_SERVICE' && (
          <div className="mt-3.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-rose-600" />
            <span>Out of service (Maintenance)</span>
          </div>
        )}

        {/* Room Specifications */}
        <div className="grid grid-cols-2 gap-2 text-xs text-charcoal-500 mt-4 pt-3.5 border-t border-ivory-200">
          <div className="flex items-center gap-1.5 truncate">
            <Bed className="w-3.5 h-3.5 text-charcoal-400 shrink-0" />
            <span className="truncate">{room.bedConfiguration}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-charcoal-400 shrink-0" />
            <span>Up to {room.capacity} Guests</span>
          </div>
        </div>
      </div>

      {/* Bottom Footer Actions (Min 36-40px touch targets) */}
      <div className="mt-4 pt-3.5 border-t border-ivory-200 flex items-center justify-between gap-2">
        <div>
          <span className="font-serif text-lg font-bold text-charcoal-900">
            {formatCurrency(room.nightlyRate)}
          </span>
          <span className="text-[10px] text-charcoal-400 block">/ night</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Quick Housekeeping Advance Button (h-9, 36px height) */}
          <button
            type="button"
            onClick={handleAdvanceHousekeeping}
            title={`${hkActionLabel} (Advance to ${nextHkStatus})`}
            className="h-9 px-3 rounded-lg bg-ivory-200 hover:bg-gold-100 text-charcoal-800 hover:text-gold-900 text-xs font-semibold border border-ivory-300 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-gold-600 shrink-0" />
            <span>{hkActionLabel}</span>
          </button>

          {/* Contextual Action: Book walk-in if Available (h-9, 36px height) */}
          {room.occupancyStatus === 'AVAILABLE' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onInitiateWalkIn?.(room);
              }}
              className="h-9 px-3.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <span>Walk-In</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
