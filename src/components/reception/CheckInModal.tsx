'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  LogIn,
  Search,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  KeyRound,
  Bed,
  Users,
  Calendar,
  Sparkles,
  CreditCard,
  RefreshCw,
} from 'lucide-react';
import type { Reservation, Room, Stay, HousekeepingStatus } from '@/store/types';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency, getHousekeepingBadgeVariant } from '@/lib/formatters';
import { getTodayDateString } from '@/lib/dateUtils';
import { isRoomAvailableForDates } from './receptionUtils';

interface CheckInModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialReservation?: Reservation | null;
  initialRoom?: Room | null;
  reservations: Reservation[];
  rooms: Room[];
  activeStays: Stay[];
  operationalDate?: string;
  onConfirmCheckIn: (
    reservationId: string,
    assignedRoomId: string
  ) => { stay: Stay; accessCode: string };
  onUpdateHousekeeping?: (roomId: string, status: HousekeepingStatus) => void;
}

export const CheckInModal: React.FC<CheckInModalProps> = ({
  isOpen,
  onClose,
  initialReservation,
  initialRoom,
  reservations,
  rooms,
  activeStays,
  operationalDate = getTodayDateString(),
  onConfirmCheckIn,
  onUpdateHousekeeping,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedResId, setSelectedResId] = useState<string>('');
  const [assignedRoomId, setAssignedRoomId] = useState<string>('');
  const [isReassigning, setIsReassigning] = useState(false);
  const [error, setError] = useState('');
  const [successData, setSuccessData] = useState<{
    stay: Stay;
    accessCode: string;
    reservation: Reservation;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Confirmed reservations eligible for check-in (exclude expired bookings whose check-out date passed)
  const eligibleReservations = useMemo(() => {
    return reservations.filter(
      (r) => r.status === 'confirmed' && (!r.checkOutDate || r.checkOutDate >= operationalDate)
    );
  }, [reservations, operationalDate]);

  // Sync initial reservation or room
  useEffect(() => {
    if (isOpen) {
      setError('');
      setSuccessData(null);
      setCopiedCode(false);
      setIsReassigning(false);

      if (initialReservation) {
        setSelectedResId(initialReservation.id);
        setAssignedRoomId(initialReservation.roomId);
      } else if (initialRoom) {
        // Find matching confirmed reservation for this room
        const match = eligibleReservations.find(
          (r) => r.roomId === initialRoom.id || r.roomNumber === initialRoom.roomNumber
        );
        if (match) {
          setSelectedResId(match.id);
          setAssignedRoomId(match.roomId);
        } else {
          setSelectedResId(eligibleReservations[0]?.id || '');
          setAssignedRoomId(eligibleReservations[0]?.roomId || '');
        }
      } else {
        setSelectedResId(eligibleReservations[0]?.id || '');
        setAssignedRoomId(eligibleReservations[0]?.roomId || '');
      }
    }
  }, [isOpen, initialReservation, initialRoom, eligibleReservations]);

  // Selected reservation details
  const selectedReservation = useMemo(() => {
    return reservations.find((r) => r.id === selectedResId);
  }, [reservations, selectedResId]);

  // When selected reservation changes, update assigned room
  useEffect(() => {
    if (selectedReservation) {
      setAssignedRoomId(selectedReservation.roomId);
    }
  }, [selectedReservation]);

  // Assigned room details
  const assignedRoom = useMemo(() => {
    return rooms.find((r) => r.id === assignedRoomId || r.roomNumber === assignedRoomId);
  }, [rooms, assignedRoomId]);

  // Filtered reservations for selection list
  const filteredReservations = useMemo(() => {
    if (!searchQuery.trim()) return eligibleReservations;
    const q = searchQuery.toLowerCase().trim();
    return eligibleReservations.filter(
      (r) =>
        r.guestName.toLowerCase().includes(q) ||
        r.reference.toLowerCase().includes(q) ||
        r.roomNumber.toLowerCase().includes(q)
    );
  }, [eligibleReservations, searchQuery]);

  // Handle Check-in Execution
  const handleExecuteCheckIn = () => {
    if (!selectedReservation || !assignedRoom) {
      setError('Please select a valid reservation and assigned room.');
      return;
    }

    if (assignedRoom.id !== selectedReservation.roomId) {
      const isAvail = isRoomAvailableForDates(
        assignedRoom.id,
        selectedReservation.checkInDate,
        selectedReservation.checkOutDate,
        reservations,
        activeStays,
        rooms,
        selectedReservation.id
      );
      if (!isAvail) {
        setError(`Room ${assignedRoom.roomNumber} is occupied or reserved for these dates.`);
        return;
      }
    }

    try {
      const result = onConfirmCheckIn(selectedReservation.id, assignedRoom.id);
      setSuccessData({
        stay: result.stay,
        accessCode: result.accessCode,
        reservation: selectedReservation,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Check-in failed.');
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <LogIn className="w-5 h-5 text-gold-600" />
          <span>Front Desk Guest Check-In</span>
        </div>
      }
      description="Verify reservation details, confirm room assignment, and issue digital access key."
      maxWidth="xl"
    >
      {successData ? (
        /* Luxury Success Screen */
        <div className="space-y-6 py-2 text-center animate-in fade-in zoom-in-95">
          <div className="w-14 h-14 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-200">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div>
            <h3 className="font-serif text-xl font-bold text-[#1E293B]">
              Check-In Completed!
            </h3>
            <p className="text-xs text-[#475569] mt-1">
              Guest <strong>{successData.stay.guestName}</strong> is now checked into Room{' '}
              <strong>{successData.stay.roomNumber}</strong>.
            </p>
          </div>

          {/* PARAMOUNT PLACE Luxury Access Code Card */}
          <div className="max-w-sm mx-auto p-6 rounded-2xl bg-gradient-to-br from-[#101C33] via-[#121212] to-[#0A0A0A] text-white shadow-luxury-lg border border-[#D4AF37]/50 text-left space-y-3">
            <div className="flex items-center justify-between text-xs text-[#D4AF37]">
              <span className="font-serif tracking-widest uppercase font-semibold">The Grand Paramount</span>
              <span className="bg-[#D4AF37]/20 text-[#D4AF37] px-2.5 py-0.5 rounded text-[10px] font-bold">
                ACTIVE KEY
              </span>
            </div>

            <div className="space-y-1">
              <span className="text-[10px] uppercase tracking-wider text-ivory-400">
                Digital Room Access Code
              </span>
              <div className="flex items-center justify-between">
                <span className="font-mono text-3xl font-bold tracking-widest text-[#D4AF37]">
                  {successData.accessCode}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyCode(successData.accessCode)}
                  className="p-2.5 bg-white/10 hover:bg-white/20 rounded-xl text-[#D4AF37] transition-colors cursor-pointer"
                  title="Copy code"
                >
                  {copiedCode ? <Check className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[#E5D8B0] text-xs">
              <div>
                <span className="text-ivory-400 block text-[10px]">Room Number</span>
                <strong className="text-white font-serif font-bold text-base">
                  Room {successData.stay.roomNumber}
                </strong>
              </div>
              <div>
                <span className="text-ivory-400 block text-[10px]">Stay ID</span>
                <span className="font-mono text-[11px] text-ivory-200 truncate block">
                  {successData.stay.id}
                </span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] max-w-sm mx-auto text-left text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[#475569]">Reservation Ref:</span>
              <span className="font-mono font-semibold">{successData.reservation.reference}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#475569]">Expected Checkout:</span>
              <strong>{successData.stay.expectedCheckOutDate}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#475569]">Folio ID:</span>
              <span className="font-mono text-[#1E293B]">{successData.stay.folioId}</span>
            </div>
            <div className="flex justify-between pt-1 border-t border-[#E5D8B0]/60">
              <span className="text-[#475569]">Room Status:</span>
              <span className="text-gold-700 font-bold">OCCUPIED</span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-3 pt-2">
            <Button variant="primary" size="md" onClick={onClose} className="px-6 font-semibold">
              Done &amp; Return to Desk
            </Button>
          </div>
        </div>
      ) : (
        /* Check-in Selection & Verification (No nested scroll traps) */
        <div className="space-y-5 text-left">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. Select Reservation */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block">
              1. Select Confirmed Reservation
            </label>

            {eligibleReservations.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] text-xs text-[#475569] text-center">
                No confirmed upcoming reservations found ready for check-in.
              </div>
            ) : (
              <>
                <Input
                  placeholder="Search by Guest Name, Reference, or Room..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  prefixIcon={<Search className="w-4 h-4 text-gold-600" />}
                />

                <div className="space-y-2 border border-[#E5D8B0]/60 rounded-xl p-2 bg-[#FDF8E7]/50">
                  {filteredReservations.slice(0, 5).map((res) => {
                    const isSelected = res.id === selectedResId;
                    const isArrivalToday = res.checkInDate === operationalDate;

                    return (
                      <div
                        key={res.id}
                        onClick={() => setSelectedResId(res.id)}
                        className={`p-3 rounded-xl border text-xs cursor-pointer transition-all flex items-center justify-between ${
                          isSelected
                            ? 'border-[#D4AF37] bg-gold-50/90 shadow-xs ring-1 ring-[#D4AF37]'
                            : 'border-[#E5D8B0] bg-white hover:border-ivory-400'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <strong className="text-[#1E293B] font-semibold">{res.guestName}</strong>
                            <span className="font-mono text-[11px] text-[#475569]">({res.reference})</span>
                            {isArrivalToday && (
                              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded">
                                ARRIVING TODAY
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#475569] mt-1">
                            Room {res.roomNumber} ({res.roomCategory}) &bull; {res.checkInDate} &rarr; {res.checkOutDate}
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="font-bold text-[#1E293B]">{formatCurrency(res.totalAmount)}</span>
                          <span className="text-[10px] text-emerald-700 block">
                            Deposit: {formatCurrency(res.depositPaid)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* 2. Review Guest & Room Details */}
          {selectedReservation && assignedRoom && (
            <div className="space-y-4 pt-3 border-t border-[#E5D8B0]/60 text-xs">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block">
                2. Guest &amp; Room Verification
              </label>

              {/* Guest Profile Summary */}
              <div className="p-3.5 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[#334155] block text-[11px]">Guest Identity</span>
                  <strong className="text-sm font-semibold text-[#1E293B] block">{selectedReservation.guestName}</strong>
                  <span className="text-[#475569]">{selectedReservation.guestEmail}</span>
                  <span className="text-[#475569] block">{selectedReservation.guestPhone}</span>
                </div>
                <div>
                  <span className="text-[#334155] block text-[11px]">Stay Duration</span>
                  <strong className="text-[#1E293B] block">
                    {selectedReservation.checkInDate} to {selectedReservation.checkOutDate}
                  </strong>
                  <span className="text-[#475569]">Guests: {selectedReservation.numberOfGuests}</span>
                  <span className="text-[#475569] block">Source: {selectedReservation.bookingSource}</span>
                </div>
              </div>

              {/* Room Assignment & Housekeeping Status */}
              <div className="p-3.5 rounded-xl border border-[#E5D8B0] bg-white space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-serif text-lg font-bold text-[#1E293B]">
                      Room {assignedRoom.roomNumber}
                    </span>
                    <span className="text-xs text-[#475569]">
                      ({assignedRoom.category}, Floor {assignedRoom.floor})
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge variant={getHousekeepingBadgeVariant(assignedRoom.housekeepingStatus)} size="sm">
                      {assignedRoom.housekeepingStatus}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => setIsReassigning(!isReassigning)}
                      className="text-gold-700 hover:text-gold-900 font-semibold underline text-xs cursor-pointer"
                    >
                      {isReassigning ? 'Cancel Reassign' : 'Reassign Room'}
                    </button>
                  </div>
                </div>

                {/* Housekeeping Alert if not clean */}
                {assignedRoom.housekeepingStatus !== 'CLEAN' && assignedRoom.housekeepingStatus !== 'INSPECTED' && (
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                      <span>
                        Notice: Room status is currently <strong>{assignedRoom.housekeepingStatus}</strong>.
                      </span>
                    </div>
                    {onUpdateHousekeeping && (
                      <button
                        type="button"
                        onClick={() => onUpdateHousekeeping(assignedRoom.id, 'INSPECTED')}
                        className="text-amber-900 font-bold underline ml-2 hover:text-amber-950 cursor-pointer"
                      >
                        Force Mark Inspected
                      </button>
                    )}
                  </div>
                )}

                {/* Reassignment Dropdown if toggled */}
                {isReassigning && (
                  <div className="pt-2 border-t border-[#E5D8B0]/60">
                    <Select
                      label="Select Alternative Room"
                      value={assignedRoomId}
                      onChange={(e) => setAssignedRoomId(e.target.value)}
                      options={rooms
                        .filter(
                          (r) =>
                            r.occupancyStatus !== 'OUT_OF_SERVICE' &&
                            (r.id === selectedReservation.roomId ||
                              isRoomAvailableForDates(
                                r.id,
                                selectedReservation.checkInDate,
                                selectedReservation.checkOutDate,
                                reservations,
                                activeStays,
                                rooms,
                                selectedReservation.id
                              ))
                        )
                        .map((r) => ({
                          value: r.id,
                          label: `Room ${r.roomNumber} - ${r.category} (${r.housekeepingStatus})${
                            r.id === selectedReservation.roomId ? ' (Original Assignment)' : ''
                          }`,
                        }))}
                    />
                  </div>
                )}
              </div>

              {/* Financial Account Breakdown */}
              <div className="p-3.5 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-1.5">
                <div className="flex justify-between text-[#334155]">
                  <span>Total Accommodation Fee:</span>
                  <strong className="text-[#1E293B]">{formatCurrency(selectedReservation.totalAmount)}</strong>
                </div>
                <div className="flex justify-between text-[#334155]">
                  <span>Advance Deposit Paid:</span>
                  <span className="font-semibold text-emerald-700">
                    {formatCurrency(selectedReservation.depositPaid)}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-[#1E293B] pt-1 border-t border-[#E5D8B0]/60">
                  <span>Outstanding Balance (Due at Checkout):</span>
                  <span>
                    {formatCurrency(
                      Math.max(0, selectedReservation.totalAmount - selectedReservation.depositPaid)
                    )}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E5D8B0]/60">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="md"
              disabled={!selectedReservation || !assignedRoom}
              onClick={handleExecuteCheckIn}
              className="font-semibold"
            >
              Confirm Check-In &amp; Issue Access Code
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};
