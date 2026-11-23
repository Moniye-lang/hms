'use client';

import React, { useState } from 'react';
import { BedDouble, UserCheck, ShieldCheck, Search, AlertCircle, Receipt } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useHotelStore } from '@/store';
import { formatCurrency } from '@/lib/formatters';
import type { Stay } from '@/store/types';

export interface RoomChargeModalProps {
  isOpen: boolean;
  onClose: () => void;
  totalAmount: number;
  department: 'restaurant' | 'lounge';
  onConfirmCharge: (stay: Stay) => void;
}

export const RoomChargeModal: React.FC<RoomChargeModalProps> = ({
  isOpen,
  onClose,
  totalAmount,
  department,
  onConfirmCharge,
}) => {
  const activeStays = useHotelStore((state) => state.activeStays);
  const folios = useHotelStore((state) => state.folios);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStayId, setSelectedStayId] = useState<string>('');

  // Filter only active stays
  const currentCheckedInStays = activeStays.filter((s) => s.status === 'active');

  const filteredStays = currentCheckedInStays.filter((stay) => {
    const term = searchTerm.toLowerCase();
    return (
      stay.guestName.toLowerCase().includes(term) ||
      stay.roomNumber.toLowerCase().includes(term) ||
      stay.accessCode.toLowerCase().includes(term)
    );
  });

  const selectedStay = currentCheckedInStays.find((s) => s.id === selectedStayId);
  const selectedFolio = selectedStay ? folios[selectedStay.id] : null;

  const currentOutstanding = selectedFolio
    ? selectedFolio.transactions.reduce((acc, tx) => {
        if (tx.transactionType === 'charge') return acc + tx.amount;
        if (tx.transactionType === 'payment') return acc - tx.amount;
        if (tx.transactionType === 'refund') return acc + tx.amount;
        return acc;
      }, 0)
    : 0;

  const handleConfirm = () => {
    if (!selectedStay) return;
    onConfirmCharge(selectedStay);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <BedDouble className="w-5 h-5 text-gold-600" />
          <span>Charge to Active Guest Room</span>
        </div>
      }
      description="Post this order charge directly to an active resident's stay folio."
      maxWidth="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="gold"
            onClick={handleConfirm}
            disabled={!selectedStay}
            className="flex items-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            Post Charge of {formatCurrency(totalAmount)}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Bill summary banner */}
        <div className="bg-navy-950 text-white p-3.5 rounded-lg flex items-center justify-between border border-gold-500/30">
          <div>
            <span className="text-xs text-ivory-300 uppercase tracking-wider block">
              {department === 'restaurant' ? 'Restaurant Dining Total' : 'Lounge & Bar Total'}
            </span>
            <span className="text-xl font-serif font-bold text-gold-400">
              {formatCurrency(totalAmount)}
            </span>
          </div>
          <Badge variant="gold" className="text-xs">
            {department === 'restaurant' ? 'Restaurant POS' : 'Lounge Bar POS'}
          </Badge>
        </div>

        {/* Search input */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-charcoal-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by resident guest name, room # (e.g. 304), or access code..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500"
          />
        </div>

        {/* Active Stays List */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-500 mb-2">
            Verified In-House Residents ({filteredStays.length} active)
          </label>

          {filteredStays.length === 0 ? (
            <div className="text-center py-6 text-charcoal-400 bg-ivory-100 rounded-lg border border-dashed border-ivory-300">
              <AlertCircle className="w-6 h-6 mx-auto mb-1 text-charcoal-400" />
              <p className="text-xs">No active checked-in resident found matching search criteria.</p>
            </div>
          ) : (
            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {filteredStays.map((stay) => {
                const isSelected = selectedStayId === stay.id;
                const isAlexanderVance = stay.roomNumber === '304' || stay.guestName.includes('Vance');
                return (
                  <div
                    key={stay.id}
                    onClick={() => setSelectedStayId(stay.id)}
                    className={`p-3 rounded-lg border cursor-pointer transition-all flex items-center justify-between ${
                      isSelected
                        ? 'border-gold-500 bg-gold-50/60 ring-1 ring-gold-500/40 shadow-xs'
                        : 'border-ivory-200 hover:border-ivory-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center font-serif font-bold text-sm ${
                          isSelected ? 'bg-gold-500 text-white' : 'bg-ivory-200 text-charcoal-800'
                        }`}
                      >
                        {stay.roomNumber}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-xs text-charcoal-900">
                            {stay.guestName}
                          </span>
                          {isAlexanderVance && (
                            <Badge variant="gold" className="text-[10px] py-0 px-1.5">
                              Demo Primary Guest
                            </Badge>
                          )}
                        </div>
                        <div className="text-[11px] text-charcoal-500 flex items-center gap-2 mt-0.5">
                          <span>Room {stay.roomNumber}</span>
                          <span>•</span>
                          <span>Code: {stay.accessCode}</span>
                          <span>•</span>
                          <span>Checkout: {stay.expectedCheckOutDate}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] text-charcoal-400 block uppercase">Stay Status</span>
                      <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1 justify-end">
                        <UserCheck className="w-3 h-3" /> Checked In
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Guest Folio Impact Summary */}
        {selectedStay && (
          <div className="bg-ivory-100/90 rounded-lg p-3 border border-ivory-300 text-xs space-y-1.5">
            <div className="flex justify-between text-charcoal-600">
              <span>Folio Account Holder:</span>
              <span className="font-semibold text-charcoal-900">
                {selectedStay.guestName} (Room {selectedStay.roomNumber})
              </span>
            </div>
            <div className="flex justify-between text-charcoal-600">
              <span>Current Folio Balance:</span>
              <span className="font-medium text-charcoal-800">{formatCurrency(currentOutstanding)}</span>
            </div>
            <div className="flex justify-between text-charcoal-600">
              <span>Charge to Add:</span>
              <span className="font-bold text-gold-700">+{formatCurrency(totalAmount)}</span>
            </div>
            <div className="pt-1.5 border-t border-ivory-200 flex justify-between font-bold text-charcoal-900">
              <span>New Projected Balance:</span>
              <span className="text-charcoal-900">
                {formatCurrency(currentOutstanding + totalAmount)}
              </span>
            </div>
          </div>
        )}

        <p className="text-[11px] text-charcoal-400 italic flex items-center gap-1">
          <Receipt className="w-3.5 h-3.5 flex-shrink-0" />
          Posting a room charge will instantly log an audited debit transaction into the unified ledger.
        </p>
      </div>
    </Modal>
  );
};
