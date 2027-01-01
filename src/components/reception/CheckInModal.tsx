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
import {
  DEFAULT_CHECKOUT_TIME,
  addDays,
  calculateNights,
  getNextDayDateString,
  getTodayDateString,
  normalizeCheckoutTime,
} from '@/lib/dateUtils';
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
  onUpdateReservation?: (reservationId: string, updates: Partial<Reservation>) => void;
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
  onUpdateReservation,
  onUpdateHousekeeping,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedResId, setSelectedResId] = useState<string>('');
  const [assignedRoomId, setAssignedRoomId] = useState<string>('');
  const [editCheckInDate, setEditCheckInDate] = useState<string>('');
  const [editCheckOutDate, setEditCheckOutDate] = useState<string>('');
  const [editCheckOutTime, setEditCheckOutTime] = useState<string>(DEFAULT_CHECKOUT_TIME);
  const [editGuestsCount, setEditGuestsCount] = useState<number>(1);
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

  // When selected reservation changes, sync editable check-in fields
  useEffect(() => {
    if (selectedReservation) {
      setAssignedRoomId(selectedReservation.roomId);
      const liveToday = getTodayDateString();
      const cin = selectedReservation.checkInDate || liveToday;
      const cout =
        selectedReservation.checkOutDate && selectedReservation.checkOutDate > cin
          ? selectedReservation.checkOutDate
          : getNextDayDateString(cin);
      setEditCheckInDate(cin);
      setEditCheckOutDate(cout);
      setEditCheckOutTime(normalizeCheckoutTime(selectedReservation.expectedCheckOutTime));
      setEditGuestsCount(selectedReservation.numberOfGuests || 1);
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

    const finalCheckIn = editCheckInDate || selectedReservation.checkInDate;
    const finalCheckOut = editCheckOutDate || selectedReservation.checkOutDate;
    if (!finalCheckOut || finalCheckOut <= finalCheckIn) {
      setError('Check-out date must be strictly after check-in date.');
      return;
    }

    if (
      assignedRoom.id !== selectedReservation.roomId ||
      finalCheckIn !== selectedReservation.checkInDate ||
      finalCheckOut !== selectedReservation.checkOutDate
    ) {
      const isAvail = isRoomAvailableForDates(
        assignedRoom.id,
        finalCheckIn,
        finalCheckOut,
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
      const nextNights = calculateNights(finalCheckIn, finalCheckOut);
      const nextTotal = assignedRoom.nightlyRate * nextNights;
      const hasEdits =
        finalCheckIn !== selectedReservation.checkInDate ||
        finalCheckOut !== selectedReservation.checkOutDate ||
        editCheckOutTime !== normalizeCheckoutTime(selectedReservation.expectedCheckOutTime) ||
        editGuestsCount !== selectedReservation.numberOfGuests ||
        assignedRoom.id !== selectedReservation.roomId;

      if (hasEdits && onUpdateReservation) {
        onUpdateReservation(selectedReservation.id, {
          checkInDate: finalCheckIn,
          checkOutDate: finalCheckOut,
          expectedCheckOutTime: editCheckOutTime,
          numberOfGuests: editGuestsCount,
          roomId: assignedRoom.id,
          roomNumber: assignedRoom.roomNumber,
          roomCategory: assignedRoom.category,
          totalAmount: nextTotal,
        });
      }

      const result = onConfirmCheckIn(selectedReservation.id, assignedRoom.id);
      setSuccessData({
        stay: result.stay,
        accessCode: result.accessCode,
        reservation: {
          ...selectedReservation,
          checkInDate: finalCheckIn,
          checkOutDate: finalCheckOut,
          expectedCheckOutTime: editCheckOutTime,
          numberOfGuests: editGuestsCount,
          totalAmount: nextTotal,
        },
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
              <span className="font-serif tracking-widest uppercase font-semibold">Paramount Place</span>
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

              {/* Guest Profile & Editable Stay Dates Summary */}
              <div className="p-3.5 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="text-[#334155] block text-[11px]">Guest Identity</span>
                    <strong className="text-sm font-semibold text-[#1E293B] block">{selectedReservation.guestName}</strong>
                    {selectedReservation.guestEmail && (
                      <span className="text-[#475569] block">{selectedReservation.guestEmail}</span>
                    )}
                    <span className="text-[#475569] block">{selectedReservation.guestPhone}</span>
                  </div>
                  <div className="flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#334155] text-[11px]">Quick Extend Stay</span>
                      <div className="flex items-center gap-1">
                        {[1, 2].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() =>
                              setEditCheckOutDate(
                                addDays(
                                  editCheckOutDate > editCheckInDate
                                    ? editCheckOutDate
                                    : getNextDayDateString(editCheckInDate),
                                  n
                                )
                              )
                            }
                            className="px-2 py-0.5 rounded bg-[#1E293B] text-[#E5C158] text-[10px] font-bold cursor-pointer"
                          >
                            +{n} Night{n > 1 ? 's' : ''}
                          </button>
                        ))}
                      </div>
                    </div>
                    <span className="text-[11px] text-[#475569]">
                      Source: <strong className="capitalize">{selectedReservation.bookingSource.replace(/_/g, ' ')}</strong>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-2 border-t border-[#E5D8B0]/60">
                  <Input
                    label="Check-In Date"
                    type="date"
                    value={editCheckInDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditCheckInDate(val);
                      if (val >= editCheckOutDate) {
                        setEditCheckOutDate(getNextDayDateString(val));
                      }
                    }}
                  />
                  <Input
                    label="Check-Out Date"
                    type="date"
                    min={getNextDayDateString(editCheckInDate)}
                    value={editCheckOutDate}
                    onChange={(e) => setEditCheckOutDate(e.target.value)}
                  />
                  <Select
                    label="Auto Check-Out"
                    value={editCheckOutTime}
                    onChange={(e) => setEditCheckOutTime(e.target.value)}
                    options={[
                      { value: '12:00', label: '12:00 PM' },
                      { value: '13:00', label: '1:00 PM' },
                      { value: '14:00', label: '2:00 PM' },
                      { value: '15:00', label: '3:00 PM' },
                      { value: '16:00', label: '4:00 PM' },
                      { value: '18:00', label: '6:00 PM' },
                    ]}
                  />
                  <Select
                    label="Guests"
                    value={String(editGuestsCount)}
                    onChange={(e) => setEditGuestsCount(parseInt(e.target.value, 10) || 1)}
                    options={[
                      { value: '1', label: '1 Guest' },
                      { value: '2', label: '2 Guests' },
                      { value: '3', label: '3 Guests' },
                      { value: '4', label: '4 Guests' },
                    ]}
                  />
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
              {(() => {
                const liveNights = calculateNights(editCheckInDate, editCheckOutDate);
                const liveTotal = assignedRoom.nightlyRate * liveNights;
                return (
                  <div className="p-3.5 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-1.5">
                    <div className="flex justify-between text-[#334155]">
                      <span>Total Accommodation Fee ({liveNights} night{liveNights > 1 ? 's' : ''}):</span>
                      <strong className="text-[#1E293B]">{formatCurrency(liveTotal)}</strong>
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
                        {formatCurrency(Math.max(0, liveTotal - selectedReservation.depositPaid))}
                      </span>
                    </div>
                  </div>
                );
              })()}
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
