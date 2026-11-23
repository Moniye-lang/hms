'use client';

import React from 'react';
import { useHotelStore } from '@/store';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { BedDouble, Users, Check, ArrowRight, ArrowLeft, ShieldAlert, Sparkles } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';
import { isRoomAvailable, calculateNights } from '@/lib/dateUtils';
import type { Room } from '@/store/types';

interface Step3RoomSelectProps {
  checkInDate: string;
  checkOutDate: string;
  totalGuests: number;
  selectedRoomId: string;
  onSelectRoom: (roomId: string) => void;
  onBack: () => void;
  onNext: () => void;
}

export const Step3RoomSelect: React.FC<Step3RoomSelectProps> = ({
  checkInDate,
  checkOutDate,
  totalGuests,
  selectedRoomId,
  onSelectRoom,
  onBack,
  onNext,
}) => {
  const rooms = useHotelStore((state) => state.rooms);
  const reservations = useHotelStore((state) => state.reservations);
  const nights = calculateNights(checkInDate, checkOutDate);

  // Filter rooms that can accommodate the party
  const candidateRooms = rooms.filter((r) => r.capacity >= totalGuests);

  // Group candidate rooms into available and unavailable for the dates
  const roomsWithAvailability = candidateRooms.map((room) => {
    const available = isRoomAvailable(room.id, checkInDate, checkOutDate, reservations);
    return {
      room,
      isAvailable: available,
    };
  });

  const availableCount = roomsWithAvailability.filter((r) => r.isAvailable).length;

  return (
    <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-ivory-300 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-2xl font-bold text-charcoal-900">
            Step 3: Select Your Suite
          </h2>
          <p className="text-xs text-charcoal-500 mt-1">
            Displaying suites with capacity &ge; {totalGuests} guests. Collision prevention verifies dates against active reservations.
          </p>
        </div>
        <Badge variant="gold" size="sm">
          {availableCount} Available for Selected Dates
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 pt-2">
        {roomsWithAvailability.map(({ room, isAvailable }) => {
          const isSelected = selectedRoomId === room.id;
          const roomTotal = room.nightlyRate * nights;

          return (
            <div
              key={room.id}
              onClick={() => {
                if (isAvailable) {
                  onSelectRoom(room.id);
                }
              }}
              className={`rounded-2xl border transition-all p-5 flex flex-col justify-between ${
                !isAvailable
                  ? 'border-ivory-300 bg-ivory-100/60 opacity-60 cursor-not-allowed'
                  : isSelected
                  ? 'border-gold-500 ring-2 ring-gold-400 bg-gold-50/20 shadow-md cursor-pointer'
                  : 'border-ivory-300 bg-white hover:border-gold-400 hover:shadow-sm cursor-pointer'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <span className="text-[10px] font-mono font-bold text-gold-700 bg-gold-100 px-2 py-0.5 rounded">
                      Suite {room.roomNumber}
                    </span>
                    <h3 className="font-serif text-lg font-bold text-charcoal-900 mt-1">
                      {room.category}
                    </h3>
                  </div>

                  {isAvailable ? (
                    <Badge variant={isSelected ? 'gold' : 'success'} size="sm">
                      {isSelected ? 'Selected' : 'Available'}
                    </Badge>
                  ) : (
                    <Badge variant="danger" size="sm">
                      Date Conflict
                    </Badge>
                  )}
                </div>

                <p className="text-xs text-charcoal-600 line-clamp-2 leading-relaxed">
                  {room.description}
                </p>

                <div className="flex items-center gap-4 text-xs text-charcoal-500 mt-3 pt-2 border-t border-ivory-200">
                  <span className="flex items-center gap-1">
                    <BedDouble className="w-3.5 h-3.5 text-gold-600" />
                    {room.bedConfiguration}
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-gold-600" />
                    Up to {room.capacity}
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t border-ivory-200 mt-4 flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-charcoal-500 block">Nightly / Stay</span>
                  <span className="font-serif text-lg font-bold text-gold-700">
                    {formatCurrency(room.nightlyRate)}
                  </span>
                  <span className="text-xs text-charcoal-500 font-medium">
                    {' '}({formatCurrency(roomTotal)} for {nights}n)
                  </span>
                </div>

                {isAvailable ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectRoom(room.id);
                    }}
                    className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      isSelected
                        ? 'bg-navy-900 text-ivory-50'
                        : 'bg-ivory-200 text-charcoal-800 hover:bg-gold-500 hover:text-charcoal-950'
                    }`}
                  >
                    {isSelected ? 'Selected' : 'Select'}
                  </button>
                ) : (
                  <span className="text-[11px] text-rose-600 font-semibold flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Reserved
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="pt-4 flex items-center justify-between">
        <Button variant="ghost" size="md" onClick={onBack} leftIcon={<ArrowLeft className="w-4 h-4" />}>
          Back
        </Button>
        <Button
          variant="primary"
          size="md"
          disabled={!selectedRoomId}
          onClick={onNext}
          rightIcon={<ArrowRight className="w-4 h-4" />}
          className="bg-gold-600 hover:bg-gold-500 text-charcoal-950 font-bold px-6"
        >
          Customize Add-Ons
        </Button>
      </div>
    </div>
  );
};
