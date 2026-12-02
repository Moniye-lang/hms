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

interface RoomGridProps {
  rooms: Room[];
  activeStays: Stay[];
  reservations: Reservation[];
  auditLogs: AuditLogEntry[];
  onUpdateHousekeeping: (roomId: string, status: HousekeepingStatus) => void;
  onUpdateOccupancy: (roomId: string, status: RoomOccupancyStatus) => void;
  onInitiateCheckIn?: (room: Room) => void;
  onInitiateCheckOut?: (stay: Stay) => void;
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
  onInitiateWalkIn,
}) => {
  // Filters state
  const [selectedFloor, setSelectedFloor] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedOccupancy, setSelectedOccupancy] = useState<string>('ALL');
  const [selectedHousekeeping, setSelectedHousekeeping] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Collapsed floors state (Floor 1-4)
  const [collapsedFloors, setCollapsedFloors] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: false,
    4: false,
  });

  const allCollapsed = useMemo(() => {
    return [1, 2, 3, 4].every((f) => collapsedFloors[f]);
  }, [collapsedFloors]);

  const toggleAllFloors = () => {
    const nextState = !allCollapsed;
    setCollapsedFloors({
      1: nextState,
      2: nextState,
      3: nextState,
      4: nextState,
    });
  };

  const toggleFloor = (floor: number) => {
    setCollapsedFloors((prev) => ({
      ...prev,
      [floor]: !prev[floor],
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

  // Categories list
  const categoryOptions = [
    { value: 'ALL', label: 'All Categories' },
    { value: 'Standard Deluxe', label: 'Standard Deluxe' },
    { value: 'Executive Suite', label: 'Executive Suite' },
    { value: 'Grand Luxury Suite', label: 'Grand Luxury Suite' },
    { value: 'Presidential Penthouse', label: 'Presidential Penthouse' },
  ];

  // Floor options
  const floorOptions = [
    { value: 'ALL', label: 'All Floors' },
    { value: '1', label: 'Floor 1' },
    { value: '2', label: 'Floor 2' },
    { value: '3', label: 'Floor 3' },
    { value: '4', label: 'Floor 4' },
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

  // Filtered rooms
  const filteredRooms = useMemo(() => {
    return rooms.filter((room) => {
      // Floor filter
      if (selectedFloor !== 'ALL' && room.floor.toString() !== selectedFloor) {
        return false;
      }
      // Category filter
      if (selectedCategory !== 'ALL' && room.category !== selectedCategory) {
        return false;
      }
      // Occupancy filter
      if (selectedOccupancy !== 'ALL' && room.occupancyStatus !== selectedOccupancy) {
        return false;
      }
      // Housekeeping filter
      if (selectedHousekeeping === 'NEEDS_CLEANING') {
        if (room.housekeepingStatus !== 'DIRTY' && room.housekeepingStatus !== 'CLEANING') {
          return false;
        }
      } else if (selectedHousekeeping !== 'ALL' && room.housekeepingStatus !== selectedHousekeeping) {
        return false;
      }
      // Search query (room number, category, or guest name if occupied)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesRoom = room.roomNumber.toLowerCase().includes(q) || room.category.toLowerCase().includes(q);
        const stay = activeStaysByRoom.get(room.id) || activeStaysByRoom.get(room.roomNumber);
        const matchesGuest = stay && stay.guestName.toLowerCase().includes(q);
        if (!matchesRoom && !matchesGuest) {
          return false;
        }
      }

      return true;
    });
  }, [
    rooms,
    selectedFloor,
    selectedCategory,
    selectedOccupancy,
    selectedHousekeeping,
    searchQuery,
    activeStaysByRoom,
  ]);

  // Group rooms by floor (1 to 4)
  const roomsByFloor = useMemo(() => {
    const grouped: Record<number, Room[]> = { 1: [], 2: [], 3: [], 4: [] };
    for (const r of filteredRooms) {
      if (!grouped[r.floor]) grouped[r.floor] = [];
      grouped[r.floor].push(r);
    }
    return grouped;
  }, [filteredRooms]);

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
    selectedFloor !== 'ALL' ||
    selectedCategory !== 'ALL' ||
    selectedOccupancy !== 'ALL' ||
    selectedHousekeeping !== 'ALL' ||
    searchQuery.trim() !== '';

  return (
    <div className="space-y-6">
      {/* Luxury Filter & Search Control Center */}
      <div className="rounded-2xl border border-ivory-300 bg-white p-4 sm:p-5 shadow-luxury-sm space-y-4 text-charcoal-900">
        {/* Top Row: Search and Floor/Actions */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
          {/* Search Input with Gold Focus Ring */}
          <div className="w-full md:w-80">
            <Input
              placeholder="Search Room # or In-House Guest..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              prefixIcon={<Search className="w-4 h-4 text-[#DFB76C]" />}
              className="bg-[#18181B] border-ivory-300 text-white placeholder:text-charcoal-500"
            />
          </div>

          {/* Quick Collapse / Expand All toggle */}
          <div className="flex items-center gap-2 self-start md:self-auto">
            <button
              type="button"
              onClick={toggleAllFloors}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 text-charcoal-900 border border-ivory-300 transition-colors cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-[#DFB76C]" />
              <span>{allCollapsed ? 'Expand All Floors' : 'Collapse All Floors'}</span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSelectedFloor('ALL');
                  setSelectedCategory('ALL');
                  setSelectedOccupancy('ALL');
                  setSelectedHousekeeping('ALL');
                  setSearchQuery('');
                }}
                className="text-xs text-[#DFB76C] hover:text-[#D4AF37] underline font-semibold px-2 py-1 cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>

        {/* 2-Tier Streamlined Filter Controls */}
        {/* Tier 1: Category Quick Pills */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-600">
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
                      ? 'bg-[#1A2B4C] text-[#DFB76C] border border-[#DFB76C]/50 shadow-sm font-semibold'
                      : 'bg-white text-charcoal-600 border border-ivory-300 hover:bg-[#F4F1EA] hover:text-charcoal-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tier 2: Floor Selector Pills + Compact Status Dropdowns */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2 border-t border-ivory-300 items-end">
          <div className="lg:col-span-6 space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-600">
              Floor Selection
            </span>
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-1">
              {floorOptions.map((opt) => {
                const isActive = selectedFloor === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSelectedFloor(opt.value)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-[#DFB76C] text-[#0A0A0A] font-bold shadow-sm'
                        : 'bg-white text-charcoal-600 border border-ivory-300 hover:bg-[#F4F1EA] hover:text-charcoal-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-3">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-600 block mb-1">
              Occupancy Status
            </label>
            <select
              value={selectedOccupancy}
              onChange={(e) => setSelectedOccupancy(e.target.value as any)}
              className="w-full h-9 px-3 rounded-xl bg-[#18181B] border border-ivory-300 text-xs text-charcoal-900 font-medium focus:outline-none focus:border-[#DFB76C]/60 cursor-pointer"
            >
              {occupancyOptions.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-[#18181B] text-white">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-600 block mb-1">
              Housekeeping Status
            </label>
            <select
              value={selectedHousekeeping}
              onChange={(e) => setSelectedHousekeeping(e.target.value as any)}
              className="w-full h-9 px-3 rounded-xl bg-[#18181B] border border-ivory-300 text-xs text-charcoal-900 font-medium focus:outline-none focus:border-[#DFB76C]/60 cursor-pointer"
            >
              {housekeepingOptions.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-[#18181B] text-white">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Filter Results Summary */}
        <div className="flex items-center justify-between text-xs text-charcoal-600 pt-2 border-t border-ivory-300">
          <div>
            Showing <strong className="text-charcoal-900 font-semibold">{filteredRooms.length}</strong> of{' '}
            {rooms.length} rooms
          </div>
          <div className="text-charcoal-600/80">
            Grid view: 4 columns across all viewports
          </div>
        </div>
      </div>

      {/* Grouped Floor Sections with Collapsible Accordions */}
      {[1, 2, 3, 4].map((floorNumber) => {
        const floorRooms = roomsByFloor[floorNumber] || [];
        if (floorRooms.length === 0 && selectedFloor !== 'ALL') return null;

        const isCollapsed = !!collapsedFloors[floorNumber];

        return (
          <div
            key={floorNumber}
            className="rounded-2xl border border-ivory-300 bg-white overflow-hidden shadow-luxury-sm transition-all"
          >
            {/* Collapsible Floor Header Bar */}
            <div
              onClick={() => toggleFloor(floorNumber)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggleFloor(floorNumber);
                }
              }}
              className="flex items-center justify-between p-4 sm:p-5 bg-[#18181B] hover:bg-white/5 border-b border-ivory-300 cursor-pointer transition-colors text-charcoal-900"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#1A2B4C] text-[#DFB76C] border border-[#DFB76C]/30 flex items-center justify-center font-serif text-sm font-bold shadow-xs">
                  {floorNumber}
                </div>
                <div>
                  <h3 className="font-serif text-lg font-bold tracking-tight text-charcoal-900">
                    Floor {floorNumber}
                  </h3>
                  <span className="text-xs text-charcoal-600">
                    {floorRooms.length} {floorRooms.length === 1 ? 'room' : 'rooms'} listed
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="hidden sm:flex items-center gap-3 text-xs">
                  <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2.5 py-0.5 rounded-full font-medium">
                    Available: {floorRooms.filter((r) => r.occupancyStatus === 'AVAILABLE').length}
                  </span>
                  <span className="bg-[#DFB76C]/10 text-[#DFB76C] border border-[#DFB76C]/20 px-2.5 py-0.5 rounded-full font-medium">
                    Occupied: {floorRooms.filter((r) => r.occupancyStatus === 'OCCUPIED').length}
                  </span>
                </div>

                <div className="w-8 h-8 rounded-lg bg-[#F4F1EA] border border-ivory-300 flex items-center justify-center text-charcoal-600 hover:text-charcoal-900">
                  {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                </div>
              </div>
            </div>

            {/* Accordion Body */}
            {!isCollapsed && (
              <div className="p-4 sm:p-5">
                {floorRooms.length === 0 ? (
                  <div className="p-6 text-center rounded-xl bg-white/5 border border-dashed border-ivory-300 text-xs text-charcoal-600">
                    No rooms match current filter criteria on Floor {floorNumber}.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                    {floorRooms.map((room) => (
                      <RoomCard
                        key={room.id}
                        room={room}
                        activeStay={activeStaysByRoom.get(room.id) || activeStaysByRoom.get(room.roomNumber)}
                        onSelectRoom={(r) => setActiveDrawerRoom(r)}
                        onUpdateHousekeeping={onUpdateHousekeeping}
                        onUpdateOccupancy={onUpdateOccupancy}
                        onInitiateCheckIn={onInitiateCheckIn}
                        onInitiateCheckOut={onInitiateCheckOut}
                        onInitiateWalkIn={onInitiateWalkIn}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* Room Details & History Slide-Over Drawer */}
      {drawerRoom && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm transition-opacity"
            onClick={() => setActiveDrawerRoom(null)}
          />

          {/* Drawer Body */}
          <div className="relative w-full max-w-lg bg-white shadow-2xl z-10 flex flex-col h-full overflow-y-auto border-l border-ivory-300 animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="p-5 border-b border-ivory-300 bg-white text-charcoal-900 flex items-center justify-between">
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
              <div className="p-4 rounded-xl bg-ivory-100 border border-ivory-300 flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-semibold text-charcoal-600 block">
                    Occupancy Status
                  </span>
                  <Badge variant={getOccupancyBadgeVariant(drawerRoom.occupancyStatus)} size="md" dot>
                    {drawerRoom.occupancyStatus.replace(/_/g, ' ')}
                  </Badge>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-semibold text-charcoal-600 block">
                    Housekeeping
                  </span>
                  <Badge variant={getHousekeepingBadgeVariant(drawerRoom.housekeepingStatus)} size="md">
                    {drawerRoom.housekeepingStatus}
                  </Badge>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-semibold text-charcoal-600 block">
                    Nightly Rate
                  </span>
                  <span className="font-serif text-base font-bold text-charcoal-900">
                    {formatCurrency(drawerRoom.nightlyRate)}
                  </span>
                </div>
              </div>

              {/* Active In-House Guest if OCCUPIED */}
              {drawerRoomStay && (
                <div className="p-4 rounded-xl bg-gold-50/80 border border-gold-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-serif text-sm font-bold text-charcoal-900">
                      Active In-House Guest
                    </span>
                    <span className="font-mono text-xs font-bold tracking-wider text-gold-900 bg-gold-200/80 px-2 py-0.5 rounded border border-gold-300">
                      {drawerRoomStay.accessCode}
                    </span>
                  </div>
                  <div className="text-xs text-charcoal-700 space-y-1">
                    <p>
                      <strong>Guest:</strong> {drawerRoomStay.guestName}
                    </p>
                    <p>
                      <strong>Check-In:</strong> {formatDateTime(drawerRoomStay.checkInTime)}
                    </p>
                    <p>
                      <strong>Scheduled Checkout:</strong> {drawerRoomStay.expectedCheckOutDate}
                    </p>
                  </div>
                  <div className="pt-2 flex gap-2">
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
                <h4 className="font-serif text-sm font-bold uppercase tracking-wider text-charcoal-700">
                  Room Specifications
                </h4>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg border border-ivory-300 bg-ivory-50">
                    <span className="text-charcoal-600 block text-[10px]">Bed Layout</span>
                    <span className="font-semibold text-charcoal-900">{drawerRoom.bedConfiguration}</span>
                  </div>
                  <div className="p-3 rounded-lg border border-ivory-300 bg-ivory-50">
                    <span className="text-charcoal-600 block text-[10px]">Max Guests</span>
                    <span className="font-semibold text-charcoal-900">{drawerRoom.capacity} Persons</span>
                  </div>
                </div>
              </div>

              {/* Status Management */}
              <div className="space-y-3 pt-3 border-t border-ivory-200">
                <h4 className="font-serif text-sm font-bold uppercase tracking-wider text-charcoal-700">
                  Quick State Overrides
                </h4>
                <div className="space-y-2">
                  <span className="text-xs text-charcoal-500 block">Housekeeping:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(['CLEAN', 'INSPECTED', 'CLEANING', 'DIRTY'] as HousekeepingStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onUpdateHousekeeping(drawerRoom.id, st)}
                        className={`px-2.5 py-1 rounded text-xs transition-colors cursor-pointer ${
                          drawerRoom.housekeepingStatus === st
                            ? 'bg-gold-500 text-charcoal-950 font-bold'
                            : 'bg-ivory-200 text-charcoal-700 hover:bg-ivory-300'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <span className="text-xs text-charcoal-500 block">Occupancy:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(['AVAILABLE', 'OCCUPIED', 'RESERVED', 'OUT_OF_SERVICE'] as RoomOccupancyStatus[]).map((occ) => (
                      <button
                        key={occ}
                        type="button"
                        onClick={() => onUpdateOccupancy(drawerRoom.id, occ)}
                        className={`px-2.5 py-1 rounded text-xs transition-colors cursor-pointer ${
                          drawerRoom.occupancyStatus === occ
                            ? 'bg-navy-900 text-white font-bold'
                            : 'bg-ivory-200 text-charcoal-700 hover:bg-ivory-300'
                        }`}
                      >
                        {occ.replace(/_/g, ' ')}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Recent Audit Logs & Activity */}
              <div className="space-y-3 pt-3 border-t border-ivory-200">
                <div className="flex items-center gap-1.5">
                  <History className="w-4 h-4 text-charcoal-500" />
                  <h4 className="font-serif text-sm font-bold uppercase tracking-wider text-charcoal-700">
                    Recent Room Activity Log
                  </h4>
                </div>
                {drawerRoomAuditLogs.length === 0 ? (
                  <p className="text-xs text-charcoal-600 italic">No recent log events for this room.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {drawerRoomAuditLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-2.5 rounded-lg border border-ivory-200 bg-ivory-50/50 space-y-0.5"
                      >
                        <div className="flex items-center justify-between text-[10px] text-charcoal-600">
                          <span className="font-semibold text-charcoal-700">{log.action}</span>
                          <span>{formatDateTime(log.timestamp)}</span>
                        </div>
                        <p className="text-charcoal-600 text-xs">{log.details}</p>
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
