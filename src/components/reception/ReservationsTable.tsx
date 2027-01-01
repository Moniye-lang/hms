'use client';

import React, { useState, useMemo } from 'react';
import { getTodayDateString } from '@/lib/dateUtils';
import {
  Search,
  Calendar,
  Filter,
  Eye,
  Edit,
  DollarSign,
  UserX,
  RefreshCw,
  LogIn,
  MoreHorizontal,
  CheckCircle2,
  AlertCircle,
  FileText,
  KeyRound,
  ShieldCheck,
  Building,
  Users,
  Tag,
} from 'lucide-react';
import type {
  Reservation,
  Room,
  Stay,
  PaymentMethod,
  PaymentStatus,
  ReservationStatus,
} from '@/store/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/Table';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  getReservationBadgeVariant,
  getPaymentBadgeVariant,
} from '@/lib/formatters';
import { isRoomAvailableForDates } from './receptionUtils';

export interface PaymentTagPayload {
  depositPaid: number;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  paymentTag: string;
}

const PAYMENT_TAG_PRESETS = [
  'Moniepoint Transfer',
  'POS Terminal',
  'Cash Paid',
  'Balance Pending',
  'Company Billed',
  'Complimentary',
] as const;

function formatPaymentMethodLabel(method?: PaymentMethod): string {
  switch (method) {
    case 'bank_transfer':
      return 'Bank Transfer';
    case 'credit_card':
      return 'POS / Card';
    case 'cash':
      return 'Cash';
    case 'online':
      return 'Online';
    case 'charged_to_room':
      return 'Room Charge';
    default:
      return '';
  }
}

interface ReservationsTableProps {
  reservations: Reservation[];
  rooms: Room[];
  activeStays: Stay[];
  operationalDate?: string;
  onUpdateReservation: (reservationId: string, updates: Partial<Reservation>) => void;
  onCancelReservation: (reservationId: string) => void;
  onRecordDeposit: (reservationId: string, amount: number, method: PaymentMethod) => void;
  onUpdatePayment?: (reservationId: string, payment: PaymentTagPayload) => void;
  onReassignRoom: (reservationId: string, newRoomId: string, newRoomNumber: string) => void;
  onInitiateCheckIn?: (reservation: Reservation) => void;
  onEditActiveStay?: (reservation: Reservation) => void;
}

export const ReservationsTable: React.FC<ReservationsTableProps> = ({
  reservations,
  rooms,
  activeStays,
  operationalDate = getTodayDateString(),
  onUpdateReservation,
  onCancelReservation,
  onRecordDeposit,
  onUpdatePayment,
  onReassignRoom,
  onInitiateCheckIn,
  onEditActiveStay,
}) => {
  // Filters
  const [activeTab, setActiveTab] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [dateFilter, setDateFilter] = useState<string>('ALL'); // ALL, TODAY, UPCOMING, PAST
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');

  // Active Dropdown Menu
  const [activeActionMenuId, setActiveActionMenuId] = useState<string | null>(null);

  // Modals state
  const [selectedResForDetails, setSelectedResForDetails] = useState<Reservation | null>(null);
  const [selectedResForEdit, setSelectedResForEdit] = useState<Reservation | null>(null);
  const [selectedResForCancel, setSelectedResForCancel] = useState<Reservation | null>(null);
  const [selectedResForReassign, setSelectedResForReassign] = useState<Reservation | null>(null);
  const [selectedResForDeposit, setSelectedResForDeposit] = useState<Reservation | null>(null);

  // Form states for modals
  const [editCheckIn, setEditCheckIn] = useState('');
  const [editCheckOut, setEditCheckOut] = useState('');
  const [editGuests, setEditGuests] = useState(1);
  const [editError, setEditError] = useState('');

  const [reassignRoomId, setReassignRoomId] = useState('');
  const [reassignError, setReassignError] = useState('');

  const [depositAmountInput, setDepositAmountInput] = useState('');
  const [depositMethod, setDepositMethod] = useState<PaymentMethod>('bank_transfer');
  const [editPaymentStatus, setEditPaymentStatus] = useState<PaymentStatus>('pending');
  const [editPaymentTag, setEditPaymentTag] = useState('');

  const depositAmount = useMemo(() => {
    const parsed = parseFloat(depositAmountInput);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [depositAmountInput]);

  // Automatically omit reservations whose check-out date has already passed (never hide actively checked-in guests)
  const currentReservations = useMemo(() => {
    return reservations.filter(
      (r) => r.status === 'checked_in' || !r.checkOutDate || r.checkOutDate >= operationalDate
    );
  }, [reservations, operationalDate]);

  // Tab count metrics
  const tabCounts = useMemo(() => {
    return {
      all: currentReservations.length,
      pending: currentReservations.filter((r) => r.status === 'pending').length,
      confirmed: currentReservations.filter((r) => r.status === 'confirmed').length,
      checked_in: currentReservations.filter((r) => r.status === 'checked_in').length,
      checked_out: currentReservations.filter((r) => r.status === 'checked_out').length,
      cancelled: currentReservations.filter((r) => r.status === 'cancelled').length,
    };
  }, [currentReservations]);

  // Filtered reservations
  const filteredReservations = useMemo(() => {
    return currentReservations.filter((res) => {
      // Tab status filter
      if (activeTab !== 'all' && res.status !== activeTab) {
        return false;
      }

      // Date filter
      if (dateFilter === 'TODAY') {
        if (res.checkInDate !== operationalDate && res.checkOutDate !== operationalDate) {
          return false;
        }
      } else if (dateFilter === 'UPCOMING') {
        if (res.checkInDate < operationalDate) {
          return false;
        }
      }

      // Source filter
      if (sourceFilter !== 'ALL' && res.bookingSource !== sourceFilter) {
        return false;
      }

      // Search query: guest name, reference, room number, email, payment tag
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = res.guestName.toLowerCase().includes(q);
        const matchesRef = res.reference.toLowerCase().includes(q);
        const matchesRoom = res.roomNumber.toLowerCase().includes(q);
        const matchesEmail = (res.guestEmail || '').toLowerCase().includes(q);
        const matchesTag = (res.paymentTag || '').toLowerCase().includes(q);
        if (!matchesName && !matchesRef && !matchesRoom && !matchesEmail && !matchesTag) {
          return false;
        }
      }

      return true;
    });
  }, [currentReservations, activeTab, dateFilter, sourceFilter, searchQuery, operationalDate]);

  // Open Edit Modal
  const handleOpenEdit = (res: Reservation) => {
    setSelectedResForEdit(res);
    setEditCheckIn(res.checkInDate);
    setEditCheckOut(res.checkOutDate);
    setEditGuests(res.numberOfGuests);
    setEditError('');
  };

  const handleSaveEdit = () => {
    if (!selectedResForEdit) return;
    if (editCheckIn >= editCheckOut) {
      setEditError('Check-out date must be strictly after check-in date.');
      return;
    }

    // Verify room availability for new dates
    const isAvail = isRoomAvailableForDates(
      selectedResForEdit.roomId,
      editCheckIn,
      editCheckOut,
      reservations,
      activeStays,
      rooms,
      selectedResForEdit.id
    );

    if (!isAvail) {
      setEditError(`Room ${selectedResForEdit.roomNumber} is unavailable for dates ${editCheckIn} to ${editCheckOut}.`);
      return;
    }

    onUpdateReservation(selectedResForEdit.id, {
      checkInDate: editCheckIn,
      checkOutDate: editCheckOut,
      numberOfGuests: editGuests,
    });

    setSelectedResForEdit(null);
  };

  // Open Reassign Modal
  const handleOpenReassign = (res: Reservation) => {
    setSelectedResForReassign(res);
    setReassignRoomId(res.roomId);
    setReassignError('');
  };

  const handleSaveReassign = () => {
    if (!selectedResForReassign || !reassignRoomId) return;
    const newRoom = rooms.find((r) => r.id === reassignRoomId);
    if (!newRoom) return;

    if (newRoom.id === selectedResForReassign.roomId) {
      setSelectedResForReassign(null);
      return;
    }

    const isAvail = isRoomAvailableForDates(
      newRoom.id,
      selectedResForReassign.checkInDate,
      selectedResForReassign.checkOutDate,
      reservations,
      activeStays,
      rooms,
      selectedResForReassign.id
    );

    if (!isAvail) {
      setReassignError(`Room ${newRoom.roomNumber} is occupied or reserved during those dates.`);
      return;
    }

    onReassignRoom(selectedResForReassign.id, newRoom.id, newRoom.roomNumber);
    setSelectedResForReassign(null);
  };

  // Open Editable Customer Payment & Tag Modal
  const handleOpenDeposit = (res: Reservation) => {
    setSelectedResForDeposit(res);
    const existingPaid = Math.max(0, Number(res.depositPaid) || 0);
    setDepositAmountInput(existingPaid > 0 ? String(existingPaid) : '');
    setDepositMethod(res.paymentMethod || 'bank_transfer');
    setEditPaymentStatus(res.paymentStatus || 'pending');
    setEditPaymentTag(res.paymentTag || '');
  };

  const handlePaymentAmountInputChange = (raw: string) => {
    const cleaned = raw === '' ? '' : raw.replace(/^0+(?=\d)/, '');
    setDepositAmountInput(cleaned);
    if (!selectedResForDeposit) return;
    const safeVal = cleaned === '' ? 0 : Math.max(0, parseFloat(cleaned) || 0);
    if (safeVal >= selectedResForDeposit.totalAmount && selectedResForDeposit.totalAmount > 0) {
      setEditPaymentStatus('paid');
    } else if (safeVal > 0) {
      setEditPaymentStatus('partially_paid');
    } else {
      setEditPaymentStatus('pending');
    }
  };

  const handleSaveDeposit = () => {
    if (!selectedResForDeposit) return;
    const payload: PaymentTagPayload = {
      depositPaid: Math.max(0, Number(depositAmount) || 0),
      paymentStatus: editPaymentStatus,
      paymentMethod: depositMethod,
      paymentTag: editPaymentTag.trim(),
    };
    if (onUpdatePayment) {
      onUpdatePayment(selectedResForDeposit.id, payload);
    } else {
      onUpdateReservation(selectedResForDeposit.id, {
        depositPaid: payload.depositPaid,
        paymentStatus: payload.paymentStatus,
        paymentMethod: payload.paymentMethod,
        paymentTag: payload.paymentTag || undefined,
      });
    }
    setSelectedResForDeposit(null);
  };

  return (
    <div className="space-y-4">
      {/* Status Tabs Navigation */}
      <div className="border-b border-[#E5D8B0]">
        <nav className="flex space-x-2 sm:space-x-6 overflow-x-auto no-scrollbar pb-1" aria-label="Reservation Status Tabs">
          {[
            { id: 'all', label: 'All Reservations', count: tabCounts.all },
            { id: 'pending', label: 'Pending', count: tabCounts.pending },
            { id: 'confirmed', label: 'Confirmed (Upcoming)', count: tabCounts.confirmed },
            { id: 'checked_in', label: 'Checked In', count: tabCounts.checked_in },
            { id: 'checked_out', label: 'Checked Out', count: tabCounts.checked_out },
            { id: 'cancelled', label: 'Cancelled', count: tabCounts.cancelled },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 py-3 px-1 border-b-2 font-medium text-xs sm:text-sm whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? 'border-gold-500 text-[#1E293B] font-semibold'
                    : 'border-transparent text-[#475569] hover:text-charcoal-800 hover:border-ivory-400'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    isActive ? 'bg-[#D4AF37]/20 text-[#9E7D22]' : 'bg-ivory-200 text-[#334155]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Filter and Search Controls */}
      <div className="rounded-2xl border border-[#E5D8B0] bg-white p-4 sm:p-5 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Search */}
        <div className="w-full md:w-80">
          <Input
            placeholder="Search Reference, Guest, or Room..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            prefixIcon={<Search className="w-4 h-4 text-gold-600" />}
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'All Current & Upcoming' },
              { value: 'TODAY', label: `Today (${operationalDate})` },
              { value: 'UPCOMING', label: 'Upcoming Only' },
            ]}
          />

          <Select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'All Booking Sources' },
              { value: 'direct_web', label: 'Direct Web' },
              { value: 'front_desk_walkin', label: 'Front Desk Walk-In' },
              { value: 'corporate', label: 'Corporate' },
              { value: 'phone', label: 'Phone Booking' },
            ]}
          />
        </div>
      </div>

      {/* View 1: Desktop Scannable Luxury Table (Hidden on mobile <768px) */}
      <div className="hidden md:block rounded-2xl border border-[#E5D8B0] bg-white shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Reference</TableHead>
              <TableHead>Guest Name</TableHead>
              <TableHead>Room</TableHead>
              <TableHead>Dates &amp; Duration</TableHead>
              <TableHead>Guests</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Source</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredReservations.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="py-12 text-center text-charcoal-400 text-sm">
                  No reservations found matching the current search &amp; filter criteria.
                </TableCell>
              </TableRow>
            ) : (
              filteredReservations.map((res) => {
                const checkInDate = new Date(res.checkInDate);
                const checkOutDate = new Date(res.checkOutDate);
                const nights = Math.max(1, Math.round((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24)));

                return (
                  <TableRow key={res.id} className="hover:bg-gold-50/30 transition-colors">
                    {/* Reference */}
                    <TableCell className="font-mono text-xs font-semibold text-[#1E293B]">
                      {res.reference}
                    </TableCell>

                    {/* Guest Info */}
                    <TableCell>
                      <div className="font-medium text-[#1E293B] line-clamp-1">{res.guestName}</div>
                      <div className="text-[11px] text-charcoal-400 truncate max-w-[170px]">
                        {res.guestEmail || res.guestPhone || 'Walk-in guest'}
                      </div>
                    </TableCell>

                    {/* Room */}
                    <TableCell>
                      <span className="font-serif font-bold text-sm text-[#1E293B]">
                        Room {res.roomNumber}
                      </span>
                      <span className="block text-[11px] text-[#475569] truncate max-w-[130px]">
                        {res.roomCategory}
                      </span>
                    </TableCell>

                    {/* Dates */}
                    <TableCell className="text-xs">
                      <div className="font-medium text-[#1E293B]">
                        {res.checkInDate} &rarr; {res.checkOutDate}
                      </div>
                      <div className="text-charcoal-400 text-[11px]">
                        {nights} {nights === 1 ? 'night' : 'nights'}
                      </div>
                    </TableCell>

                    {/* Guests */}
                    <TableCell className="text-xs text-[#1E293B]">
                      {res.numberOfGuests} {res.numberOfGuests === 1 ? 'Guest' : 'Guests'}
                    </TableCell>

                    {/* Payment (Editable Customer Payment Tag) */}
                    <TableCell>
                      <div className="font-mono text-xs font-semibold text-[#1E293B]">
                        {formatCurrency(res.totalAmount)}
                      </div>
                      <div className="text-[10px] text-[#475569]">
                        Paid: <strong className="text-emerald-700">{formatCurrency(res.depositPaid)}</strong>
                        {res.totalAmount > res.depositPaid && (
                          <span className="text-amber-700"> · Bal {formatCurrency(res.totalAmount - res.depositPaid)}</span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1 mt-1">
                        <Badge variant={getPaymentBadgeVariant(res.paymentStatus)} size="sm">
                          {res.paymentStatus.replace(/_/g, ' ')}
                        </Badge>
                        {res.paymentMethod && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FBF5DF] border border-[#E5D8B0] text-[10px] font-semibold text-[#334155]">
                            {formatPaymentMethodLabel(res.paymentMethod)}
                          </span>
                        )}
                      </div>
                      {res.paymentTag && (
                        <div className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded bg-gold-50 border border-gold-300 text-[10px] font-semibold text-[#1E293B] max-w-[180px] truncate" title={res.paymentTag}>
                          <Tag className="w-2.5 h-2.5 text-gold-700 shrink-0" />
                          <span className="truncate">{res.paymentTag}</span>
                        </div>
                      )}
                    </TableCell>

                    {/* Reservation Status */}
                    <TableCell>
                      <Badge variant={getReservationBadgeVariant(res.status)} size="sm">
                        {res.status.replace(/_/g, ' ')}
                      </Badge>
                    </TableCell>

                    {/* Booking Source */}
                    <TableCell className="text-xs text-[#334155] capitalize">
                      {res.bookingSource.replace(/_/g, ' ')}
                    </TableCell>

                    {/* Consolidated Actions Column */}
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Quick Edit / Tag Payment CTA */}
                        {res.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => handleOpenDeposit(res)}
                            className="h-8 px-2.5 rounded-lg bg-[#FBF5DF] hover:bg-[#1E293B] text-[#1E293B] hover:text-[#E5C158] border border-[#E5D8B0] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                            title="Tag or edit customer payment"
                          >
                            <Tag className="w-3 h-3" />
                            <span>Payment</span>
                          </button>
                        )}

                        {/* Primary Check-In CTA for Confirmed Bookings */}
                        {res.status === 'confirmed' && (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => onInitiateCheckIn?.(res)}
                            className="text-xs h-8 px-3 font-semibold shadow-xs"
                          >
                            Check-In
                          </Button>
                        )}

                        {/* Edit / Extend Stay CTA for Checked-In Guests */}
                        {res.status === 'checked_in' && onEditActiveStay && (
                          <button
                            type="button"
                            onClick={() => onEditActiveStay(res)}
                            className="h-8 px-2.5 rounded-lg bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                            title="Edit or extend checked-in stay"
                          >
                            <Edit className="w-3 h-3" />
                            <span>Edit Stay</span>
                          </button>
                        )}

                        {/* Consolidated 3-Dot Dropdown Menu (36x36px touch target) */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() =>
                              setActiveActionMenuId(activeActionMenuId === res.id ? null : res.id)
                            }
                            className="w-9 h-9 flex items-center justify-center text-charcoal-400 hover:text-[#1E293B] hover:bg-ivory-200 rounded-lg transition-colors cursor-pointer"
                            title="More reservation actions"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>

                          {activeActionMenuId === res.id && (
                            <>
                              <div
                                className="fixed inset-0 z-20"
                                onClick={() => setActiveActionMenuId(null)}
                              />
                              <div className="absolute right-0 top-10 z-30 w-52 rounded-xl bg-white border border-[#E5D8B0] shadow-luxury-lg py-1.5 text-xs text-[#1E293B] animate-in fade-in zoom-in-95 text-left">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveActionMenuId(null);
                                    setSelectedResForDetails(res);
                                  }}
                                  className="w-full text-left px-3.5 py-2 hover:bg-[#FBF5DF] flex items-center gap-2 cursor-pointer"
                                >
                                  <Eye className="w-4 h-4 text-charcoal-400" />
                                  <span>View Details</span>
                                </button>

                                {res.status === 'checked_in' && onEditActiveStay && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuId(null);
                                      onEditActiveStay(res);
                                    }}
                                    className="w-full text-left px-3.5 py-2 hover:bg-[#FBF5DF] flex items-center gap-2 cursor-pointer font-semibold"
                                  >
                                    <Edit className="w-4 h-4 text-gold-700" />
                                    <span>Edit / Extend Stay</span>
                                  </button>
                                )}

                                {res.status === 'confirmed' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveActionMenuId(null);
                                        handleOpenEdit(res);
                                      }}
                                      className="w-full text-left px-3.5 py-2 hover:bg-[#FBF5DF] flex items-center gap-2 cursor-pointer"
                                    >
                                      <Edit className="w-4 h-4 text-charcoal-400" />
                                      <span>Modify Stay Dates</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveActionMenuId(null);
                                        handleOpenReassign(res);
                                      }}
                                      className="w-full text-left px-3.5 py-2 hover:bg-[#FBF5DF] flex items-center gap-2 cursor-pointer"
                                    >
                                      <RefreshCw className="w-4 h-4 text-charcoal-400" />
                                      <span>Reassign Room</span>
                                    </button>
                                  </>
                                )}

                                {res.status !== 'cancelled' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuId(null);
                                      handleOpenDeposit(res);
                                    }}
                                    className="w-full text-left px-3.5 py-2 hover:bg-emerald-50 text-emerald-800 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Tag className="w-4 h-4 text-emerald-600" />
                                    <span>Tag / Edit Payment</span>
                                  </button>
                                )}

                                {res.status === 'checked_in' && onEditActiveStay && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuId(null);
                                      onEditActiveStay(res);
                                    }}
                                    className="w-full text-left px-3.5 py-2 hover:bg-[#FBF5DF] flex items-center gap-2 cursor-pointer font-semibold"
                                  >
                                    <Edit className="w-4 h-4 text-gold-700" />
                                    <span>Edit / Extend Stay</span>
                                  </button>
                                )}

                                {res.status === 'confirmed' && (
                                  <>
                                    <div className="my-1 border-t border-[#E5D8B0]/60" />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveActionMenuId(null);
                                        setSelectedResForCancel(res);
                                      }}
                                      className="w-full text-left px-3.5 py-2 hover:bg-rose-50 text-rose-700 flex items-center gap-2 cursor-pointer"
                                    >
                                      <UserX className="w-4 h-4 text-rose-500" />
                                      <span>Cancel Reservation</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* View 2: Mobile Card Fallback (< 768px) */}
      <div className="block md:hidden space-y-3.5">
        {filteredReservations.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-white border border-[#E5D8B0] text-charcoal-400 text-xs">
            No reservations found matching the current filters.
          </div>
        ) : (
          filteredReservations.map((res) => {
            const checkInDate = new Date(res.checkInDate);
            const checkOutDate = new Date(res.checkOutDate);
            const nights = Math.max(1, Math.round((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24)));

            return (
              <div
                key={res.id}
                className="rounded-2xl border border-[#E5D8B0] bg-white p-4 shadow-sm space-y-3 text-left"
              >
                {/* Header: Ref & Badges */}
                <div className="flex items-center justify-between gap-2 border-b border-[#E5D8B0]/60 pb-2.5">
                  <span className="font-mono text-xs font-bold text-[#1E293B]">
                    {res.reference}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Badge variant={getReservationBadgeVariant(res.status)} size="sm">
                      {res.status.replace(/_/g, ' ')}
                    </Badge>
                    <Badge variant={getPaymentBadgeVariant(res.paymentStatus)} size="sm">
                      {res.paymentStatus.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                </div>

                {/* Guest & Room */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-semibold text-[#1E293B] text-sm">{res.guestName}</h4>
                    <p className="text-xs text-[#475569]">{res.guestPhone || res.guestEmail}</p>
                  </div>
                  <div className="text-right">
                    <span className="font-serif font-bold text-sm text-[#1E293B] block">
                      Room {res.roomNumber}
                    </span>
                    <span className="text-[11px] text-[#475569] block">{res.roomCategory}</span>
                  </div>
                </div>

                {/* Dates & Amount */}
                <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-[#FBF5DF] text-xs">
                  <div>
                    <span className="text-charcoal-400 block text-[10px]">Dates ({nights} nights)</span>
                    <span className="font-medium text-charcoal-800">
                      {res.checkInDate} &rarr; {res.checkOutDate}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-charcoal-400 block text-[10px]">
                      Paid {formatCurrency(res.depositPaid)} / {formatCurrency(res.totalAmount)}
                    </span>
                    <span className="font-mono font-bold text-[#1E293B]">
                      {res.paymentMethod ? formatPaymentMethodLabel(res.paymentMethod) : formatCurrency(res.totalAmount)}
                    </span>
                  </div>
                  {res.paymentTag && (
                    <div className="col-span-2 pt-1.5 border-t border-[#E5D8B0]/60 flex items-center gap-1.5 text-[11px] font-semibold text-[#1E293B]">
                      <Tag className="w-3 h-3 text-gold-700 shrink-0" />
                      <span>{res.paymentTag}</span>
                    </div>
                  )}
                </div>

                {/* Actions Bar */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E5D8B0]/60">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedResForDetails(res)}
                      className="h-9 px-3 rounded-lg text-xs font-medium text-[#1E293B] bg-[#FBF5DF] hover:bg-ivory-200 border border-[#E5D8B0] transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#475569]" />
                      <span>Details</span>
                    </button>
                    {res.status !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => handleOpenDeposit(res)}
                        className="h-9 px-2.5 rounded-lg text-xs font-semibold text-[#1E293B] bg-gold-50 hover:bg-gold-100 border border-gold-300 transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <Tag className="w-3.5 h-3.5 text-gold-700" />
                        <span>Payment</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {res.status === 'confirmed' && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => onInitiateCheckIn?.(res)}
                        className="h-9 px-3.5 text-xs font-semibold"
                      >
                        Check-In
                      </Button>
                    )}

                    {res.status === 'checked_in' && onEditActiveStay && (
                      <button
                        type="button"
                        onClick={() => onEditActiveStay(res)}
                        className="h-9 px-3 rounded-lg bg-[#1E293B] text-[#E5C158] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>Edit Stay</span>
                      </button>
                    )}

                    {/* Secondary Actions Trigger for Mobile */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveActionMenuId(activeActionMenuId === res.id ? null : res.id)
                        }
                        className="w-9 h-9 flex items-center justify-center text-[#475569] hover:bg-ivory-200 rounded-lg border border-[#E5D8B0] cursor-pointer"
                        title="Actions"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>

                      {activeActionMenuId === res.id && (
                        <>
                          <div
                            className="fixed inset-0 z-20"
                            onClick={() => setActiveActionMenuId(null)}
                          />
                          <div className="absolute right-0 bottom-11 z-30 w-52 rounded-xl bg-white border border-[#E5D8B0] shadow-luxury-lg py-1.5 text-xs text-[#1E293B] animate-in fade-in zoom-in-95 text-left">
                            {res.status === 'confirmed' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveActionMenuId(null);
                                    handleOpenEdit(res);
                                  }}
                                  className="w-full text-left px-3.5 py-2 hover:bg-[#FBF5DF] flex items-center gap-2"
                                >
                                  <Edit className="w-4 h-4 text-charcoal-400" />
                                  <span>Modify Dates</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveActionMenuId(null);
                                    handleOpenReassign(res);
                                  }}
                                  className="w-full text-left px-3.5 py-2 hover:bg-[#FBF5DF] flex items-center gap-2"
                                >
                                  <RefreshCw className="w-4 h-4 text-charcoal-400" />
                                  <span>Reassign Room</span>
                                </button>
                              </>
                            )}

                            {res.status !== 'cancelled' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveActionMenuId(null);
                                  handleOpenDeposit(res);
                                }}
                                className="w-full text-left px-3.5 py-2 hover:bg-emerald-50 text-emerald-800 flex items-center gap-2"
                              >
                                <Tag className="w-4 h-4 text-emerald-600" />
                                <span>Tag / Edit Payment</span>
                              </button>
                            )}

                            {res.status === 'confirmed' && (
                              <>
                                <div className="my-1 border-t border-[#E5D8B0]/60" />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveActionMenuId(null);
                                    setSelectedResForCancel(res);
                                  }}
                                  className="w-full text-left px-3.5 py-2 hover:bg-rose-50 text-rose-700 flex items-center gap-2"
                                >
                                  <UserX className="w-4 h-4 text-rose-500" />
                                  <span>Cancel Booking</span>
                                </button>
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 1. Modal: View Full Details */}
      {selectedResForDetails && (
        <Modal
          isOpen={!!selectedResForDetails}
          onClose={() => setSelectedResForDetails(null)}
          title={`Reservation Details: ${selectedResForDetails.reference}`}
          description={`Created on ${formatDateTime(selectedResForDetails.createdAt)} via ${selectedResForDetails.bookingSource.replace(/_/g, ' ')}`}
          footer={
            <Button variant="ghost" size="sm" onClick={() => setSelectedResForDetails(null)}>
              Close
            </Button>
          }
        >
          <div className="space-y-4">
            {/* Status & Room Banner */}
            <div className="p-4 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] flex items-center justify-between">
              <div>
                <span className="text-[11px] text-charcoal-400 uppercase tracking-wider block">Assigned Accommodation</span>
                <span className="font-serif text-lg font-bold text-[#1E293B]">
                  Room {selectedResForDetails.roomNumber} ({selectedResForDetails.roomCategory})
                </span>
              </div>
              <Badge variant={getReservationBadgeVariant(selectedResForDetails.status)} size="md">
                {selectedResForDetails.status.toUpperCase()}
              </Badge>
            </div>

            {/* Guest Info */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg border border-[#E5D8B0]/60 bg-white">
                <span className="text-charcoal-400 block mb-0.5">Primary Guest</span>
                <strong className="text-sm font-semibold text-[#1E293B]">{selectedResForDetails.guestName}</strong>
                <span className="block text-[#475569] mt-1">{selectedResForDetails.guestEmail || 'No email provided'}</span>
                <span className="block text-[#475569]">{selectedResForDetails.guestPhone}</span>
              </div>

              <div className="p-3 rounded-lg border border-[#E5D8B0]/60 bg-white">
                <span className="text-charcoal-400 block mb-0.5">Stay Schedule</span>
                <div className="font-semibold text-[#1E293B]">
                  {selectedResForDetails.checkInDate} &rarr; {selectedResForDetails.checkOutDate}
                </div>
                <span className="block text-[#475569] mt-1">Guests: {selectedResForDetails.numberOfGuests}</span>
              </div>
            </div>

            {/* Financial Ledger Summary for Reservation */}
            <div className="p-3.5 rounded-lg border border-[#E5D8B0]/60 bg-white space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-charcoal-800">Customer Payment &amp; Tag</span>
                {selectedResForDetails.status !== 'cancelled' && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedResForDetails;
                      setSelectedResForDetails(null);
                      handleOpenDeposit(target);
                    }}
                    className="text-gold-700 hover:text-[#1E293B] font-semibold underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Tag className="w-3 h-3" />
                    <span>Edit Payment</span>
                  </button>
                )}
              </div>
              <div className="flex justify-between text-[#334155]">
                <span>Total Room Amount:</span>
                <strong className="text-[#1E293B]">{formatCurrency(selectedResForDetails.totalAmount)}</strong>
              </div>
              <div className="flex justify-between text-[#334155]">
                <span>Amount Paid:</span>
                <span className="font-semibold text-emerald-700">{formatCurrency(selectedResForDetails.depositPaid)}</span>
              </div>
              {selectedResForDetails.paymentMethod && (
                <div className="flex justify-between text-[#334155]">
                  <span>Payment Method:</span>
                  <span className="font-semibold text-[#1E293B]">{formatPaymentMethodLabel(selectedResForDetails.paymentMethod)}</span>
                </div>
              )}
              {selectedResForDetails.paymentTag && (
                <div className="flex justify-between text-[#334155]">
                  <span>Payment Tag:</span>
                  <span className="font-semibold text-gold-800">{selectedResForDetails.paymentTag}</span>
                </div>
              )}
              <div className="flex justify-between text-[#334155] pt-1 border-t border-[#E5D8B0]/60">
                <span>Remaining Balance:</span>
                <strong className="font-bold text-[#1E293B]">
                  {formatCurrency(Math.max(0, selectedResForDetails.totalAmount - selectedResForDetails.depositPaid))}
                </strong>
              </div>
            </div>

            {/* Access Code if generated */}
            {selectedResForDetails.accessCode && (
              <div className="p-3 rounded-lg bg-gold-50 border border-gold-200 text-xs flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-gold-700" />
                  <span className="font-medium text-gold-900">Dynamic Access Code:</span>
                </div>
                <span className="font-mono text-sm font-bold tracking-widest text-gold-900 bg-gold-200 px-2 py-0.5 rounded">
                  {selectedResForDetails.accessCode}
                </span>
              </div>
            )}

            {/* Special Requests */}
            {selectedResForDetails.specialRequests && (
              <div className="p-3 rounded-lg bg-[#FDF8E7] border border-[#E5D8B0]/60 text-xs">
                <span className="font-medium text-[#1E293B] block mb-1">Special Guest Requests:</span>
                <p className="text-[#334155] italic">&ldquo;{selectedResForDetails.specialRequests}&rdquo;</p>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* 2. Modal: Edit Reservation Dates / Room */}
      {selectedResForEdit && (
        <Modal
          isOpen={!!selectedResForEdit}
          onClose={() => setSelectedResForEdit(null)}
          title={`Modify Reservation: ${selectedResForEdit.reference}`}
          description={`Update stay dates or guest count for ${selectedResForEdit.guestName}.`}
          footer={
            <>
              <Button variant="ghost" size="sm" onClick={() => setSelectedResForEdit(null)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleSaveEdit}>
                Save Changes
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            {editError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{editError}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Check-In Date"
                type="date"
                min={operationalDate}
                value={editCheckIn}
                onChange={(e) => {
                  const val = e.target.value;
                  setEditCheckIn(val);
                  if (val >= editCheckOut) {
                    try {
                      const d = new Date(val);
                      d.setDate(d.getDate() + 1);
                      setEditCheckOut(d.toISOString().slice(0, 10));
                    } catch {
                      // noop
                    }
                  }
                }}
              />
              <Input
                label="Check-Out Date"
                type="date"
                min={editCheckIn}
                value={editCheckOut}
                onChange={(e) => setEditCheckOut(e.target.value)}
              />
            </div>

            <div>
              <Input
                label="Number of Guests"
                type="number"
                min={1}
                max={4}
                value={editGuests}
                onChange={(e) => setEditGuests(parseInt(e.target.value, 10) || 1)}
              />
            </div>

            <p className="text-xs text-[#475569]">
              Assigned room <strong>Room {selectedResForEdit.roomNumber}</strong> will be checked for collisions before saving.
            </p>
          </div>
        </Modal>
      )}

      {/* 3. Modal: Reassign Room */}
      {selectedResForReassign && (
        <Modal
          isOpen={!!selectedResForReassign}
          onClose={() => setSelectedResForReassign(null)}
          title={`Reassign Room: ${selectedResForReassign.reference}`}
          description={`Currently assigned to Room ${selectedResForReassign.roomNumber} (${selectedResForReassign.checkInDate} to ${selectedResForReassign.checkOutDate})`}
          footer={
            <>
              <Button variant="ghost" size="sm" onClick={() => setSelectedResForReassign(null)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleSaveReassign}>
                Confirm Reassignment
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            {reassignError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{reassignError}</span>
              </div>
            )}

            <Select
              label="Select New Available Room"
              value={reassignRoomId}
              onChange={(e) => setReassignRoomId(e.target.value)}
              options={rooms
                .filter(
                  (r) =>
                    r.occupancyStatus !== 'OUT_OF_SERVICE' &&
                    (r.id === selectedResForReassign.roomId ||
                      isRoomAvailableForDates(
                        r.id,
                        selectedResForReassign.checkInDate,
                        selectedResForReassign.checkOutDate,
                        reservations,
                        activeStays,
                        rooms,
                        selectedResForReassign.id
                      ))
                )
                .map((r) => ({
                  value: r.id,
                  label: `Room ${r.roomNumber} - ${r.category} (${r.housekeepingStatus}, ${formatCurrency(r.nightlyRate)}/night)${
                    r.id === selectedResForReassign.roomId ? ' (Current)' : ''
                  }`,
                }))}
            />

            <p className="text-xs text-[#475569]">
              Collision prevention ensures the selected room has no conflicting bookings for the stay period.
            </p>
          </div>
        </Modal>
      )}

      {/* 4. Modal: Tag & Edit Customer Payment */}
      {selectedResForDeposit && (
        <Modal
          isOpen={!!selectedResForDeposit}
          onClose={() => setSelectedResForDeposit(null)}
          title={`Tag & Edit Payment: ${selectedResForDeposit.guestName}`}
          description={`${selectedResForDeposit.reference} · Room ${selectedResForDeposit.roomNumber} (${selectedResForDeposit.roomCategory})`}
          footer={
            <>
              <Button variant="ghost" size="sm" onClick={() => setSelectedResForDeposit(null)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleSaveDeposit}>
                Save Payment Tag
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-[#FBF5DF] border border-[#E5D8B0] text-xs space-y-1">
              <div className="flex justify-between">
                <span>Total Room Amount:</span>
                <strong>{formatCurrency(selectedResForDeposit.totalAmount)}</strong>
              </div>
              <div className="flex justify-between">
                <span>Recorded Paid Amount:</span>
                <span className="text-emerald-700 font-semibold">{formatCurrency(depositAmount)}</span>
              </div>
              <div className="flex justify-between font-bold pt-1 border-t border-[#E5D8B0]/60">
                <span>Remaining Balance:</span>
                <span className={selectedResForDeposit.totalAmount - depositAmount <= 0 ? 'text-emerald-700' : 'text-amber-800'}>
                  {formatCurrency(Math.max(0, selectedResForDeposit.totalAmount - depositAmount))}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Input
                label="Total Amount Paid by Customer (₦)"
                type="number"
                min={0}
                placeholder="0"
                value={depositAmountInput}
                onChange={(e) => handlePaymentAmountInputChange(e.target.value)}
              />
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handlePaymentAmountInputChange(String(selectedResForDeposit.totalAmount))}
                  className="px-2.5 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-bold cursor-pointer"
                >
                  Mark Paid in Full ({formatCurrency(selectedResForDeposit.totalAmount)})
                </button>
                <button
                  type="button"
                  onClick={() => handlePaymentAmountInputChange('')}
                  className="px-2.5 py-1 rounded-md bg-[#FBF5DF] hover:bg-ivory-200 border border-[#E5D8B0] text-[#334155] text-[11px] font-semibold cursor-pointer"
                >
                  Set ₦0 (Unpaid)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="Payment Status"
                value={editPaymentStatus}
                onChange={(e) => setEditPaymentStatus(e.target.value as PaymentStatus)}
                options={[
                  { value: 'paid', label: 'Paid in Full' },
                  { value: 'partially_paid', label: 'Partially Paid' },
                  { value: 'pending', label: 'Pending / Unpaid' },
                  { value: 'refunded', label: 'Refunded' },
                ]}
              />

              <Select
                label="Payment Method"
                value={depositMethod}
                onChange={(e) => setDepositMethod(e.target.value as PaymentMethod)}
                options={[
                  { value: 'bank_transfer', label: 'Bank Transfer (Moniepoint)' },
                  { value: 'credit_card', label: 'POS / Card' },
                  { value: 'cash', label: 'Cash' },
                  { value: 'online', label: 'Online Transfer' },
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <Input
                label="Customer Payment Tag / Receipt Note"
                placeholder="e.g. Moniepoint Ref #8821, Cash received by Tunde, Balance on checkout..."
                value={editPaymentTag}
                onChange={(e) => setEditPaymentTag(e.target.value)}
              />
              <div className="flex flex-wrap gap-1.5">
                {PAYMENT_TAG_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setEditPaymentTag(preset)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors cursor-pointer ${
                      editPaymentTag === preset
                        ? 'bg-[#1E293B] text-[#E5C158] border-[#1E293B]'
                        : 'bg-[#FDF8E7] text-[#334155] border-[#E5D8B0] hover:border-[#D4AF37]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* 5. Modal: Cancel Confirmation */}
      {selectedResForCancel && (
        <Modal
          isOpen={!!selectedResForCancel}
          onClose={() => setSelectedResForCancel(null)}
          title="Cancel Reservation"
          description={`Are you sure you want to cancel reservation ${selectedResForCancel.reference}?`}
          footer={
            <>
              <Button variant="ghost" size="sm" onClick={() => setSelectedResForCancel(null)}>
                Keep Reservation
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  onCancelReservation(selectedResForCancel.id);
                  setSelectedResForCancel(null);
                }}
              >
                Confirm Cancellation
              </Button>
            </>
          }
        >
          <div className="space-y-3 text-xs text-[#1E293B]">
            <p>
              Cancelling will release Room <strong>{selectedResForCancel.roomNumber}</strong> back to the available pool.
            </p>
            {selectedResForCancel.depositPaid > 0 && (
              <p className="text-amber-700 bg-amber-50 p-2.5 rounded border border-amber-200">
                Note: A deposit of {formatCurrency(selectedResForCancel.depositPaid)} was previously paid. The payment status will transition to refunded.
              </p>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
};
