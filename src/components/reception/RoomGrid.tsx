'use client';

import React, { useState, useMemo } from 'react';
import {
  Filter,
  Search,
  Layers,
  Bed,
  Users,
  Clock,
  Sparkles,
  History,
  X,
  CheckCircle2,
  AlertTriangle,
  KeyRound,
  FileText,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  Building,
} from 'lucide-react';
import type {
  Room,
  Stay,
  Reservation,
  AuditLogEntry,
  RoomCategory,
  RoomOccupancyStatus,
  HousekeepingStatus,
} from '@/store/types';
import { RoomCard } from './RoomCard';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  getOccupancyBadgeVariant,
  getHousekeepingBadgeVariant,
} from '@/lib/formatters';
import { formatCheckoutTime12h } from '@/lib/dateUtils';

interface RoomGridProps {
  rooms: Room[];
  activeStays: Stay[];
  reservations: Reservation[];
  auditLogs: AuditLogEntry[];
  onUpdateHousekeeping: (roomId: string, status: HousekeepingStatus) => void;
  onUpdateOccupancy: (roomId: string, status: RoomOccupancyStatus) => void;
  onInitiateCheckIn?: (room: Room) => void;
  onInitiateCheckOut?: (stay: Stay) => void;
  onEditStay?: (stay: Stay) => void;
  onInitiateWalkIn?: (room: Room) => void;
}

export const RoomGrid: React.FC<RoomGridProps> = ({
  rooms,
  activeStays,
  reservations,
  auditLogs,
  onUpdateHousekeeping,
  onUpdateOccupancy,
  onInitiateCheckIn,
  onInitiateCheckOut,
  onEditStay,
  onInitiateWalkIn,
}) => {
  // Filters state
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedOccupancy, setSelectedOccupancy] = useState<string>('ALL');
  const [selectedHousekeeping, setSelectedHousekeeping] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});

  const toggleCategorySection = (category: string) => {
    setCollapsedCategories((prev) => ({
      ...prev,
      [category]: !prev[category],
    }));
  };

  // Selected room for Details & History Drawer
  const [activeDrawerRoom, setActiveDrawerRoom] = useState<Room | null>(null);

  // Active stay map by roomId and roomNumber
  const activeStaysByRoom = useMemo(() => {
    const map = new Map<string, Stay>();
    for (const stay of activeStays) {
      if (stay.status === 'active') {
        map.set(stay.roomId, stay);
        map.set(stay.roomNumber, stay);
      }
    }
    return map;
  }, [activeStays]);

  // Categories list (matches real Paramount Place tiers)
  const categoryOptions = [
    { value: 'ALL', label: 'All Categories' },
    { value: 'Classic', label: 'Classic' },
    { value: 'Deluxe', label: 'Deluxe' },
    { value: 'Executive Suite', label: 'Executive Suite' },
    { value: 'Balcony Suite', label: 'Balcony Suite' },
  ];

  // Occupancy options
  const occupancyOptions = [
    { value: 'ALL', label: 'All Occupancy' },
    { value: 'AVAILABLE', label: 'Available' },
    { value: 'OCCUPIED', label: 'Occupied' },
    { value: 'RESERVED', label: 'Reserved' },
    { value: 'OUT_OF_SERVICE', label: 'Out of Service' },
  ];

  // Housekeeping options
  const housekeepingOptions = [
    { value: 'ALL', label: 'All Housekeeping' },
    { value: 'NEEDS_CLEANING', label: 'Needs Cleaning' },
    { value: 'CLEAN', label: 'Clean' },
    { value: 'INSPECTED', label: 'Inspected' },
    { value: 'DIRTY', label: 'Dirty' },
    { value: 'CLEANING', label: 'Cleaning' },
  ];

  // Filtered rooms (sorted cleanly by room number — no floor grouping)
  const filteredRooms = useMemo(() => {
    return rooms
      .filter((room) => {
        if (selectedCategory !== 'ALL' && room.category !== selectedCategory) {
          return false;
        }
        if (selectedOccupancy !== 'ALL' && room.occupancyStatus !== selectedOccupancy) {
          return false;
        }
        if (selectedHousekeeping === 'NEEDS_CLEANING') {
          if (room.housekeepingStatus !== 'DIRTY' && room.housekeepingStatus !== 'CLEANING') {
            return false;
          }
        } else if (
          selectedHousekeeping !== 'ALL' &&
          room.housekeepingStatus !== selectedHousekeeping
        ) {
          return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matchesRoom =
            room.roomNumber.toLowerCase().includes(q) || room.category.toLowerCase().includes(q);
          const stay = activeStaysByRoom.get(room.id) || activeStaysByRoom.get(room.roomNumber);
          const matchesGuest = stay && stay.guestName.toLowerCase().includes(q);
          if (!matchesRoom && !matchesGuest) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true }));
  }, [
    rooms,
    selectedCategory,
    selectedOccupancy,
    selectedHousekeeping,
    searchQuery,
    activeStaysByRoom,
  ]);

  // Refresh drawer room data if updated in state
  const drawerRoom = useMemo(() => {
    if (!activeDrawerRoom) return null;
    return rooms.find((r) => r.id === activeDrawerRoom.id) || activeDrawerRoom;
  }, [rooms, activeDrawerRoom]);

  // Relevant history and reservations for active drawer room
  const drawerRoomStay = useMemo(() => {
    if (!drawerRoom) return undefined;
    return activeStaysByRoom.get(drawerRoom.id) || activeStaysByRoom.get(drawerRoom.roomNumber);
  }, [drawerRoom, activeStaysByRoom]);

  const drawerRoomReservations = useMemo(() => {
    if (!drawerRoom) return [];
    return reservations
      .filter((r) => r.roomId === drawerRoom.id || r.roomNumber === drawerRoom.roomNumber)
      .slice(0, 5);
  }, [drawerRoom, reservations]);

  const drawerRoomAuditLogs = useMemo(() => {
    if (!drawerRoom) return [];
    return auditLogs
      .filter(
        (log) =>
          log.targetId === drawerRoom.id ||
          log.targetId === drawerRoom.roomNumber ||
          log.details.includes(drawerRoom.roomNumber)
      )
      .slice(0, 8);
  }, [drawerRoom, auditLogs]);

  const hasActiveFilters =
    selectedCategory !== 'ALL' ||
    selectedOccupancy !== 'ALL' ||
    selectedHousekeeping !== 'ALL' ||
    searchQuery.trim() !== '';

  const availableCount = filteredRooms.filter((r) => r.occupancyStatus === 'AVAILABLE').length;
  const reservedCount = filteredRooms.filter((r) => r.occupancyStatus === 'RESERVED').length;
  const occupiedCount = filteredRooms.filter((r) => r.occupancyStatus === 'OCCUPIED').length;

  return (
    <div className="space-y-6">
      {/* Filter & Search Control Center */}
      <div className="rounded-2xl border border-[#E5D8B0] bg-white p-4 sm:p-5 shadow-luxury-sm space-y-4 text-[#1E293B]">
        {/* Top Row: Search + Live Status Counts + Reset */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
          <div className="w-full md:w-80">
            <Input
              placeholder="Search Room # or Guest..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              prefixIcon={<Search className="w-4 h-4 text-gold-700" />}
              className="bg-[#FDF8E7] border-[#E5D8B0] text-[#1E293B] placeholder:text-[#64748B]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto text-xs">
            <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1 rounded-full font-semibold">
              Available: {availableCount}
            </span>
            <span className="bg-amber-50 text-amber-800 border border-amber-200 px-3 py-1 rounded-full font-semibold">
              Reserved: {reservedCount}
            </span>
            <span className="bg-[#1E293B] text-[#E5C158] px-3 py-1 rounded-full font-semibold">
              Occupied: {occupiedCount}
            </span>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('ALL');
                  setSelectedOccupancy('ALL');
                  setSelectedHousekeeping('ALL');
                  setSearchQuery('');
                }}
                className="text-xs text-gold-700 hover:text-[#1E293B] underline font-semibold px-2 py-1 cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>

        {/* Category Pills + Occupancy & Housekeeping Filters */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2 border-t border-[#E5D8B0] items-end">
          <div className="lg:col-span-6 space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#334155]">
              Room Category
            </span>
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-1">
              {categoryOptions.map((opt) => {
                const isActive = selectedCategory === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSelectedCategory(opt.value)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-[#1E293B] text-[#E5C158] border border-[#D4AF37]/60 shadow-sm font-semibold'
                        : 'bg-[#FDF8E7] text-[#334155] border border-[#E5D8B0] hover:bg-[#FBF5DF] hover:text-[#1E293B]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-3">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-[#334155] block mb-1">
              Occupancy Status
            </label>
            <select
              value={selectedOccupancy}
              onChange={(e) => setSelectedOccupancy(e.target.value as any)}
              className="w-full h-9 px-3 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] text-xs text-[#1E293B] font-semibold focus:outline-none focus:border-[#D4AF37] cursor-pointer"
            >
              {occupancyOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-[#334155] block mb-1">
              Housekeeping Status
            </label>
            <select
              value={selectedHousekeeping}
              onChange={(e) => setSelectedHousekeeping(e.target.value as any)}
              className="w-full h-9 px-3 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] text-xs text-[#1E293B] font-semibold focus:outline-none focus:border-[#D4AF37] cursor-pointer"
            >
              {housekeepingOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Filter Results Summary */}
        <div className="flex items-center justify-between text-xs text-[#334155] pt-2 border-t border-[#E5D8B0]">
          <div>
            Showing <strong className="text-[#1E293B] font-semibold">{filteredRooms.length}</strong> of{' '}
            {rooms.length} rooms
          </div>
          <div className="text-[#475569]">
            Live-synced with Guest Booking &amp; MongoDB
          </div>
        </div>
      </div>

      {/* Rooms Grouped by Room Category (Classic, Deluxe, Executive Suite, Balcony Suite) */}
      {filteredRooms.length === 0 ? (
        <div className="rounded-2xl border border-[#E5D8B0] bg-white p-8 text-center text-sm text-[#475569] shadow-luxury-sm">
          No rooms match your current filter criteria.
        </div>
      ) : (
        <div className="space-y-6">
          {(
            [
              { key: 'Classic', label: 'Classic Rooms', rate: 40500 },
              { key: 'Deluxe', label: 'Deluxe Rooms', rate: 49500 },
              { key: 'Executive Suite', label: 'Executive Suite', rate: 58500 },
              { key: 'Balcony Suite', label: 'Balcony Suites', rate: 63000 },
            ] as const
          ).map((catSection) => {
            const catRooms = filteredRooms.filter((r) => r.category === catSection.key);
            if (catRooms.length === 0) return null;

            const isCollapsed = !!collapsedCategories[catSection.key];
            const catAvail = catRooms.filter((r) => r.occupancyStatus === 'AVAILABLE').length;
            const catReserved = catRooms.filter((r) => r.occupancyStatus === 'RESERVED').length;
            const catOccupied = catRooms.filter((r) => r.occupancyStatus === 'OCCUPIED').length;

            return (
              <div
                key={catSection.key}
                className="rounded-2xl border border-[#E5D8B0] bg-white overflow-hidden shadow-luxury-sm"
              >
                {/* Category Header Bar */}
                <div
                  onClick={() => toggleCategorySection(catSection.key)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleCategorySection(catSection.key);
                    }
                  }}
                  className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5 bg-[#1E293B] hover:bg-[#26354D] border-b border-[#E5D8B0] cursor-pointer transition-colors text-white"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#0F172A] text-[#E5C158] border border-[#D4AF37]/50 flex items-center justify-center shrink-0">
                      <Bed className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-sans text-base sm:text-lg font-bold tracking-tight text-white">
                          {catSection.label}
                        </h3>
                        <span className="text-xs font-bold text-[#E5C158] bg-[#0F172A]/80 border border-[#D4AF37]/40 px-2.5 py-0.5 rounded-full">
                          {formatCurrency(catSection.rate)}/night
                        </span>
                      </div>
                      <span className="text-xs text-[#CBD5E1] font-medium">
                        {catRooms.length} {catRooms.length === 1 ? 'room' : 'rooms'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-2.5 py-0.5 rounded-full font-semibold">
                        Available: {catAvail}
                      </span>
                      {catReserved > 0 && (
                        <span className="bg-sky-500/20 text-sky-200 border border-sky-400/30 px-2.5 py-0.5 rounded-full font-semibold">
                          Reserved: {catReserved}
                        </span>
                      )}
                      <span className="bg-[#D4AF37]/20 text-[#E5C158] border border-[#D4AF37]/40 px-2.5 py-0.5 rounded-full font-semibold">
                        Occupied: {catOccupied}
                      </span>
                    </div>

                    <div className="w-8 h-8 rounded-lg bg-[#FDF8E7] border border-[#E5D8B0] flex items-center justify-center text-[#1E293B] shrink-0">
                      {isCollapsed ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronUp className="w-4 h-4" />
                      )}
                    </div>
                  </div>
                </div>

                {/* Category Room Cards */}
                {!isCollapsed && (
                  <div className="p-4 sm:p-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                      {catRooms.map((room) => (
                        <RoomCard
                          key={room.id}
                          room={room}
                          activeStay={
                            activeStaysByRoom.get(room.id) ||
                            activeStaysByRoom.get(room.roomNumber)
                          }
                          onSelectRoom={(r) => setActiveDrawerRoom(r)}
                          onUpdateHousekeeping={onUpdateHousekeeping}
                          onUpdateOccupancy={onUpdateOccupancy}
                          onInitiateCheckIn={onInitiateCheckIn}
                          onInitiateCheckOut={onInitiateCheckOut}
                          onInitiateWalkIn={onInitiateWalkIn}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Room Details & History Slide-Over Drawer */}
      {drawerRoom && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-[#1E293B]/60 backdrop-blur-sm transition-opacity"
            onClick={() => setActiveDrawerRoom(null)}
          />

          {/* Drawer Body */}
          <div className="relative w-full max-w-lg bg-white shadow-2xl z-10 flex flex-col h-full overflow-y-auto border-l border-[#E5D8B0] animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="p-5 border-b border-[#E5D8B0] bg-white text-[#1E293B] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#D4AF37] flex items-center justify-center font-serif text-lg font-bold">
                  {drawerRoom.roomNumber}
                </div>
                <div>
                  <h3 className="font-serif text-xl font-bold tracking-tight text-white">
                    Room {drawerRoom.roomNumber} Details
                  </h3>
                  <p className="text-xs text-gold-300/80">
                    Floor {drawerRoom.floor} &bull; {drawerRoom.category}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveDrawerRoom(null)}
                className="w-9 h-9 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-ivory-300 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Content */}
            <div className="p-6 space-y-6 flex-1 text-charcoal-800">
              {/* Quick Status Bar */}
              <div className="p-4 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-semibold text-[#334155] block">
                    Occupancy Status
                  </span>
                  <Badge variant={getOccupancyBadgeVariant(drawerRoom.occupancyStatus)} size="md" dot>
                    {drawerRoom.occupancyStatus.replace(/_/g, ' ')}
                  </Badge>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-semibold text-[#334155] block">
                    Housekeeping
                  </span>
                  <Badge variant={getHousekeepingBadgeVariant(drawerRoom.housekeepingStatus)} size="md">
                    {drawerRoom.housekeepingStatus}
                  </Badge>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-semibold text-[#334155] block">
                    Nightly Rate
                  </span>
                  <span className="font-serif text-base font-bold text-[#1E293B]">
                    {formatCurrency(drawerRoom.nightlyRate)}
                  </span>
                </div>
              </div>

              {/* Active In-House Guest if OCCUPIED */}
              {drawerRoomStay && (
                <div className="p-4 rounded-xl bg-gold-50/80 border border-gold-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-serif text-sm font-bold text-[#1E293B]">
                      Active In-House Guest
                    </span>
                    <span className="font-mono text-xs font-bold tracking-wider text-gold-900 bg-gold-200/80 px-2 py-0.5 rounded border border-gold-300">
                      {drawerRoomStay.accessCode}
                    </span>
                  </div>
                  <div className="text-xs text-[#1E293B] space-y-1">
                    <p>
                      <strong>Guest:</strong> {drawerRoomStay.guestName}
                    </p>
                    <p>
                      <strong>Check-In:</strong> {formatDateTime(drawerRoomStay.checkInTime)}
                    </p>
                    <p>
                      <strong>Scheduled Checkout:</strong> {drawerRoomStay.expectedCheckOutDate}{' '}
                      <span className="text-[#475569]">
                        (Auto {formatCheckoutTime12h(drawerRoomStay.expectedCheckOutTime)})
                      </span>
                    </p>
                  </div>
                  <div className="pt-2 flex flex-wrap gap-2">
                    {onEditStay && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setActiveDrawerRoom(null);
                          onEditStay(drawerRoomStay);
                        }}
                        className="text-xs bg-white"
                      >
                        Edit / Extend Stay
                      </Button>
                    )}
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setActiveDrawerRoom(null);
                        onInitiateCheckOut?.(drawerRoomStay);
                      }}
                      className="text-xs"
                    >
                      Check-Out &amp; Settle Folio
                    </Button>
                  </div>
                </div>
              )}

              {/* Room Specifications */}
              <div className="space-y-3">
                <h4 className="font-serif text-sm font-bold uppercase tracking-wider text-[#1E293B]">
                  Room Specifications
                </h4>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg border border-[#E5D8B0] bg-[#FDF8E7]">
                    <span className="text-[#334155] block text-[10px]">Bed Layout</span>
                    <span className="font-semibold text-[#1E293B]">{drawerRoom.bedConfiguration}</span>
                  </div>
                  <div className="p-3 rounded-lg border border-[#E5D8B0] bg-[#FDF8E7]">
                    <span className="text-[#334155] block text-[10px]">Max Guests</span>
                    <span className="font-semibold text-[#1E293B]">{drawerRoom.capacity} Persons</span>
                  </div>
                </div>
              </div>

              {/* Status Management */}
              <div className="space-y-3 pt-3 border-t border-[#E5D8B0]/60">
                <h4 className="font-serif text-sm font-bold uppercase tracking-wider text-[#1E293B]">
                  Quick State Overrides
                </h4>
                <div className="space-y-2">
                  <span className="text-xs text-[#475569] block">Housekeeping:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(['CLEAN', 'INSPECTED', 'CLEANING', 'DIRTY'] as HousekeepingStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onUpdateHousekeeping(drawerRoom.id, st)}
                        className={`px-2.5 py-1 rounded text-xs transition-colors cursor-pointer ${drawerRoom.housekeepingStatus === st
                          ? 'bg-gold-500 text-charcoal-950 font-bold'
                          : 'bg-ivory-200 text-[#1E293B] hover:bg-ivory-300'
                          }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <span className="text-xs text-[#475569] block">Occupancy:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(['AVAILABLE', 'OCCUPIED', 'RESERVED', 'OUT_OF_SERVICE'] as RoomOccupancyStatus[]).map((occ) => (
                      <button
                        key={occ}
                        type="button"
                        onClick={() => onUpdateOccupancy(drawerRoom.id, occ)}
                        className={`px-2.5 py-1 rounded text-xs transition-colors cursor-pointer ${drawerRoom.occupancyStatus === occ
                          ? 'bg-navy-900 text-white font-bold'
                          : 'bg-ivory-200 text-[#1E293B] hover:bg-ivory-300'
                          }`}
                      >
                        {occ.replace(/_/g, ' ')}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Room Reservation History */}
              <div className="space-y-3 pt-3 border-t border-[#E5D8B0]/60">
                <div className="flex items-center gap-1.5">
                  <History className="w-4 h-4 text-[#475569]" />
                  <h4 className="font-serif text-sm font-bold uppercase tracking-wider text-[#1E293B]">
                    Room Reservation History
                  </h4>
                </div>
                {drawerRoomReservations.length === 0 ? (
                  <p className="text-xs text-[#334155] italic">No reservation history for this room yet.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {drawerRoomReservations.map((res) => (
                      <div
                        key={res.id}
                        className="p-2.5 rounded-lg border border-[#E5D8B0]/60 bg-[#FDF8E7]/50 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] text-[#334155]">
                          <span className="font-mono font-bold text-[#1E293B]">{res.reference}</span>
                          <span className="px-2 py-0.5 rounded-full bg-white border border-[#E5D8B0] capitalize font-semibold text-[#1E293B]">
                            {res.status.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="font-semibold text-[#1E293B] text-xs">{res.guestName}</p>
                        <div className="flex items-center justify-between text-[11px] text-[#475569]">
                          <span>
                            {res.checkInDate} &rarr; {res.checkOutDate}
                          </span>
                          <span className="font-mono font-semibold text-[#1E293B]">
                            {formatCurrency(res.totalAmount)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
