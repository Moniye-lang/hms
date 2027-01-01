'use client';

import React, { useState } from 'react';
import { useHotelStore } from '@/store';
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
      ? 'border-[#DFB76C]/60 shadow-[0_0_15px_rgba(223,183,108,0.12)]'
      : room.occupancyStatus === 'AVAILABLE'
      ? 'border-emerald-500/40 hover:border-emerald-400'
      : room.occupancyStatus === 'RESERVED'
      ? 'border-sky-500/40 hover:border-sky-400'
      : 'border-rose-500/40 hover:border-rose-400';

  return (
    <div
      onClick={() => onSelectRoom?.(room)}
      className={`group relative flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-luxury-sm hover:shadow-luxury transition-all duration-200 hover:-translate-y-0.5 cursor-pointer text-[#1E293B] ${statusBorderClass}`}
    >
      {/* Top Header */}
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-sans text-xl font-bold tracking-tight text-[#1E293B] group-hover:text-gold-700 transition-colors">
                Room {room.roomNumber}
              </span>
            </div>
            <p className="text-xs font-semibold text-gold-700 mt-1 line-clamp-1">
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
              className="w-9 h-9 flex items-center justify-center text-[#334155] hover:text-[#1E293B] hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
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
                  className="absolute right-0 top-10 z-30 w-52 rounded-xl bg-white border border-[#E5D8B0] shadow-xl py-2 text-xs text-[#1E293B] animate-in fade-in zoom-in-95"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setShowQuickMenu(false);
                      onSelectRoom?.(room);
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-[#FBF5DF] flex items-center gap-2 font-medium text-[#1E293B]"
                  >
                    <Eye className="w-4 h-4 text-gold-700" />
                    <span>View Details &amp; History</span>
                  </button>

                  <div className="my-1.5 border-t border-[#E5D8B0]" />

                  <div className="px-3.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#334155]">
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
                      className={`w-full text-left px-3.5 py-1.5 text-xs hover:bg-[#FBF5DF] flex items-center justify-between ${
                        room.housekeepingStatus === st ? 'font-semibold text-gold-700 bg-gold-50/50' : ''
                      }`}
                    >
                      <span>Mark {st}</span>
                      {room.housekeepingStatus === st && <CheckCircle className="w-3.5 h-3.5 text-gold-600" />}
                    </button>
                  ))}

                  <div className="my-1.5 border-t border-[#E5D8B0]/60" />

                  <div className="px-3.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#334155]">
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
                      className={`w-full text-left px-3.5 py-1.5 text-xs hover:bg-[#FBF5DF] flex items-center justify-between ${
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

        {/* In-House Guest Pill if OCCUPIED with active stay */}
        {room.occupancyStatus === 'OCCUPIED' && activeStay && (
          <div className="mt-3.5 p-3 rounded-xl bg-[#DFB76C]/10 border border-[#DFB76C]/30 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#1E293B] truncate">
                {activeStay.guestName}
              </span>
              <span className="font-mono text-[11px] font-bold tracking-wider text-[#DFB76C] bg-[#DFB76C]/20 px-2 py-0.5 rounded border border-[#DFB76C]/40 shrink-0">
                {activeStay.accessCode}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-[#334155] mt-2">
              <span>Checkout: {activeStay.expectedCheckOutDate}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onInitiateCheckOut?.(activeStay);
                }}
                className="text-[#DFB76C] hover:text-[#D4AF37] font-semibold underline underline-offset-2 ml-1 cursor-pointer"
              >
                Folio &amp; Out &rarr;
              </button>
            </div>
          </div>
        )}

        {/* Warning if OCCUPIED manually without an active guest check-in record */}
        {room.occupancyStatus === 'OCCUPIED' && !activeStay && (
          <div className="mt-3.5 p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>Manual Occupied (No check-in record)</span>
            </div>
            <p className="text-[11px] text-amber-800 leading-snug">
              Not counted in Checked-In list or Revenue. Attach a Walk-In or mark Available if empty.
            </p>
          </div>
        )}

        {/* Reserved badge if RESERVED */}
        {room.occupancyStatus === 'RESERVED' && (
          <div className="mt-3.5 p-3 rounded-xl bg-sky-950/40 border border-sky-500/30 text-xs text-sky-200 flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-medium">
              <CalendarCheck className="w-4 h-4 text-sky-400 shrink-0" />
              <span>Incoming guest today</span>
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onInitiateCheckIn?.(room);
              }}
              className="text-sky-300 hover:text-white hover:underline font-bold ml-1 cursor-pointer"
            >
              Check-In &rarr;
            </button>
          </div>
        )}

        {/* Out of Service alert if OUT_OF_SERVICE */}
        {room.occupancyStatus === 'OUT_OF_SERVICE' && (
          <div className="mt-3.5 p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-rose-400" />
            <span>Out of service (Maintenance)</span>
          </div>
        )}

        {/* Room Specifications */}
        <div className="grid grid-cols-2 gap-2 text-xs text-[#334155] mt-4 pt-3.5 border-t border-[#E5D8B0]">
          <div className="flex items-center gap-1.5 truncate">
            <Bed className="w-3.5 h-3.5 text-[#334155] shrink-0" />
            <span className="truncate">{room.bedConfiguration}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#334155] shrink-0" />
            <span>Up to {room.capacity} Guests</span>
          </div>
        </div>
      </div>

      {/* Bottom Footer Actions (Min 36-40px touch targets) */}
      <div className="mt-4 pt-3.5 border-t border-[#E5D8B0] flex items-center justify-between gap-2">
        <div>
          <span className="font-serif text-lg font-bold text-[#1E293B]">
            {formatCurrency(room.nightlyRate)}
          </span>
          <span className="text-[10px] text-[#334155] block">/ night</span>
        </div>

        <div className="flex items-center gap-2 flex-wrap justify-end">
          {/* 1-Click Set Available on Occupied / Reserved / Out-of-Service rooms (never create guestless OCCUPIED rooms from Available) */}
          {room.occupancyStatus !== 'AVAILABLE' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (onUpdateOccupancy) {
                  onUpdateOccupancy(room.id, 'AVAILABLE');
                } else {
                  useHotelStore
                    .getState()
                    .updateRoomStatus(room.id, 'AVAILABLE', room.housekeepingStatus);
                }
              }}
              className="h-9 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100"
            >
              Set Available
            </button>
          )}

          {/* Quick Housekeeping Advance Button (h-9, 36px height) */}
          <button
            type="button"
            onClick={handleAdvanceHousekeeping}
            title={`${hkActionLabel} (Advance to ${nextHkStatus})`}
            className="h-9 px-3 rounded-xl bg-white/10 hover:bg-[#DFB76C] hover:text-[#0A0A0A] text-[#1E293B] text-xs font-semibold border border-[#E5D8B0] transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#DFB76C] shrink-0" />
            <span>{hkActionLabel}</span>
          </button>

          {/* Contextual Action: Walk-In / Check-In if Available or manually occupied without check-in */}
          {(room.occupancyStatus === 'AVAILABLE' ||
            (room.occupancyStatus === 'OCCUPIED' && !activeStay)) && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onInitiateWalkIn?.(room);
              }}
              className="h-9 px-3.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#DFB76C] text-[#0A0A0A] text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm hover:brightness-105 cursor-pointer"
            >
              <span>{room.occupancyStatus === 'AVAILABLE' ? 'Walk-In' : 'Attach Walk-In'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
