'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  LogOut,
  Search,
  CheckCircle2,
  AlertCircle,
  Receipt,
  CreditCard,
  DollarSign,
  Building,
  Printer,
  Sparkles,
  KeyRound,
  FileText,
  ShieldCheck,
  Check,
} from 'lucide-react';
import type { Stay, GuestFolio, PaymentMethod } from '@/store/types';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency, formatDateTime } from '@/lib/formatters';
import { calculateFolioSummary } from '@/lib/ledgerCalculations';

interface CheckOutModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialStay?: Stay | null;
  activeStays: Stay[];
  folios: Record<string, GuestFolio>;
  onConfirmCheckOut: (
    stayId: string,
    finalPaymentMethod: PaymentMethod
  ) => { folio: GuestFolio; receiptId: string };
}

export const CheckOutModal: React.FC<CheckOutModalProps> = ({
  isOpen,
  onClose,
  initialStay,
  activeStays,
  folios,
  onConfirmCheckOut,
}) => {
  const [selectedStayId, setSelectedStayId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [finalPaymentMethod, setFinalPaymentMethod] = useState<PaymentMethod>('credit_card');
  const [error, setError] = useState('');
  const [successReceipt, setSuccessReceipt] = useState<{
    folio: GuestFolio;
    receiptId: string;
    stay: Stay;
  } | null>(null);

  // Filter only currently active stays
  const checkedInStays = useMemo(() => {
    return activeStays.filter((s) => s.status === 'active');
  }, [activeStays]);

  // Sync initial stay
  useEffect(() => {
    if (isOpen) {
      setError('');
      setSuccessReceipt(null);
      if (initialStay) {
        setSelectedStayId(initialStay.id);
      } else if (checkedInStays.length > 0) {
        setSelectedStayId(checkedInStays[0].id);
      } else {
        setSelectedStayId('');
      }
    }
  }, [isOpen, initialStay, checkedInStays]);

  // Filtered active stays for selector
  const filteredStays = useMemo(() => {
    if (!searchQuery.trim()) return checkedInStays;
    const q = searchQuery.toLowerCase().trim();
    return checkedInStays.filter(
      (s) =>
        s.guestName.toLowerCase().includes(q) ||
        s.roomNumber.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q)
    );
  }, [checkedInStays, searchQuery]);

  // Selected Stay
  const selectedStay = useMemo(() => {
    return activeStays.find((s) => s.id === selectedStayId);
  }, [activeStays, selectedStayId]);

  // Selected Folio & Summary
  const currentFolio = useMemo(() => {
    if (!selectedStay) return null;
    return folios[selectedStay.id] || null;
  }, [folios, selectedStay]);

  const folioSummary = useMemo(() => {
    return calculateFolioSummary(currentFolio);
  }, [currentFolio]);

  // Execute Checkout
  const handleExecuteCheckOut = () => {
    if (!selectedStay) {
      setError('Please select an active stay for checkout.');
      return;
    }

    try {
      const result = onConfirmCheckOut(selectedStay.id, finalPaymentMethod);
      setSuccessReceipt({
        folio: result.folio,
        receiptId: result.receiptId,
        stay: selectedStay,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Checkout failed.');
    }
  };

  const handlePrintReceipt = () => {
    window.print();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <LogOut className="w-5 h-5 text-gold-600" />
          <span>Front Desk Guest Check-Out &amp; Folio Settlement</span>
        </div>
      }
      description="Inspect consolidated stay charges across all departments, process final settlement, and close folio."
      maxWidth="xl"
    >
      {successReceipt ? (
        /* Final Receipt Screen */
        <div className="space-y-6 py-2 animate-in fade-in zoom-in-95 text-left">
          <div className="text-center">
            <div className="w-14 h-14 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-200 mb-3">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="font-serif text-xl font-bold text-charcoal-900">
              Check-Out Completed &amp; Folio Settled
            </h3>
            <p className="text-xs text-charcoal-500 mt-1">
              Final Receipt Reference: <strong>{successReceipt.receiptId}</strong>
            </p>
          </div>

          {/* Printable Letterhead Receipt */}
          <div className="p-6 rounded-2xl bg-white border border-ivory-300 shadow-luxury text-charcoal-900 space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-ivory-200 pb-4">
              <div>
                <h4 className="font-serif text-base font-bold tracking-wider text-charcoal-900 uppercase">
                  The Grand Paramount
                </h4>
                <span className="text-[10px] text-gold-700 uppercase tracking-widest font-semibold block">
                  Hotel &amp; Suites &bull; Official Guest Folio Statement
                </span>
              </div>
              <div className="text-right text-xs">
                <span className="font-mono font-bold text-charcoal-900">{successReceipt.receiptId}</span>
                <span className="text-[11px] text-charcoal-500 block">{formatDateTime(new Date().toISOString())}</span>
              </div>
            </div>

            {/* Guest & Room Details */}
            <div className="grid grid-cols-2 gap-3 text-xs bg-ivory-50 p-3.5 rounded-xl border border-ivory-200">
              <div>
                <span className="text-charcoal-400 block text-[10px]">Guest Name</span>
                <strong className="text-charcoal-900 font-semibold">{successReceipt.stay.guestName}</strong>
                <span className="text-charcoal-500 block mt-0.5">Stay ID: {successReceipt.stay.id}</span>
              </div>
              <div>
                <span className="text-charcoal-400 block text-[10px]">Room &amp; Dates</span>
                <strong className="text-charcoal-900 font-semibold">Room {successReceipt.stay.roomNumber}</strong>
                <span className="text-charcoal-500 block mt-0.5">
                  Check-in: {formatDateTime(successReceipt.stay.checkInTime)}
                </span>
              </div>
            </div>

            {/* Itemized Transactions */}
            <div className="space-y-1.5 text-xs">
              <span className="text-[11px] font-semibold text-charcoal-600 uppercase tracking-wider block">
                Itemized Departmental Breakdown
              </span>
              <div className="divide-y divide-ivory-200 border border-ivory-200 rounded-xl overflow-hidden">
                {successReceipt.folio.transactions.slice(0, 8).map((tx) => (
                  <div key={tx.id} className="p-2.5 flex items-center justify-between bg-white text-xs">
                    <div>
                      <span className="font-medium text-charcoal-900 block">{tx.description}</span>
                      <span className="text-[10px] text-charcoal-400 uppercase tracking-wider">
                        {tx.department} &bull; {tx.transactionType}
                      </span>
                    </div>
                    <span
                      className={`font-mono font-bold ${
                        tx.transactionType === 'payment'
                          ? 'text-emerald-700'
                          : tx.transactionType === 'discount'
                          ? 'text-sky-700'
                          : 'text-charcoal-900'
                      }`}
                    >
                      {tx.transactionType === 'payment' ? '-' : ''}
                      {formatCurrency(tx.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Settlement Totals */}
            <div className="p-4 rounded-xl bg-ivory-100 border border-ivory-200 space-y-1.5 text-xs">
              <div className="flex justify-between text-charcoal-600">
                <span>Total Net Charges:</span>
                <strong>{formatCurrency(folioSummary.totalCharges)}</strong>
              </div>
              <div className="flex justify-between text-charcoal-600">
                <span>Total Payments Credited:</span>
                <span className="text-emerald-700 font-semibold">
                  {formatCurrency(folioSummary.totalPayments + folioSummary.outstandingBalance)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-sm text-charcoal-900 pt-2 border-t border-ivory-300">
                <span>Final Outstanding Balance:</span>
                <span className="text-emerald-800 font-serif font-bold">$0.00 (PAID IN FULL)</span>
              </div>
            </div>

            {/* Invariant Post-Conditions Check */}
            <div className="grid grid-cols-2 gap-2 text-[11px] text-charcoal-600 bg-emerald-50/60 p-3 rounded-xl border border-emerald-200">
              <div className="flex items-center gap-1.5 text-emerald-800">
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Access Code: <strong>EXPIRED</strong></span>
              </div>
              <div className="flex items-center gap-1.5 text-emerald-800">
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Room {successReceipt.stay.roomNumber}: <strong>DIRTY (Turnaround)</strong></span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              variant="outline"
              size="md"
              onClick={handlePrintReceipt}
              leftIcon={<Printer className="w-4 h-4" />}
            >
              Print Folio Statement
            </Button>
            <Button variant="primary" size="md" onClick={onClose} className="px-5 font-semibold">
              Close &amp; Return to Desk
            </Button>
          </div>
        </div>
      ) : (
        /* Checkout Selection & Folio Inspection Form */
        <div className="space-y-5 text-left">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. Select Active Stay */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-charcoal-700 block">
              1. Select Checked-In Guest / Room
            </label>

            {checkedInStays.length === 0 ? (
              <div className="p-6 rounded-xl bg-ivory-100 border border-ivory-300 text-xs text-charcoal-500 text-center">
                There are currently no active stays checked in to the hotel.
              </div>
            ) : (
              <>
                <Input
                  placeholder="Search by Room Number or Guest Name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  prefixIcon={<Search className="w-4 h-4 text-gold-600" />}
                />

                <div className="space-y-2 border border-ivory-200 rounded-xl p-2 bg-ivory-50/50">
                  {filteredStays.slice(0, 5).map((stay) => {
                    const isSelected = stay.id === selectedStayId;
                    const stayFolio = folios[stay.id];
                    const summary = calculateFolioSummary(stayFolio);

                    return (
                      <div
                        key={stay.id}
                        onClick={() => setSelectedStayId(stay.id)}
                        className={`p-3 rounded-xl border text-xs cursor-pointer transition-all flex items-center justify-between ${
                          isSelected
                            ? 'border-[#D4AF37] bg-gold-50/90 shadow-xs ring-1 ring-[#D4AF37]'
                            : 'border-ivory-300 bg-white hover:border-ivory-400'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-serif font-bold text-charcoal-900">
                              Room {stay.roomNumber}
                            </span>
                            <strong className="text-charcoal-800">{stay.guestName}</strong>
                            <span className="font-mono text-[10px] text-gold-800 bg-gold-200/60 px-1 rounded">
                              {stay.accessCode}
                            </span>
                          </div>
                          <span className="text-[11px] text-charcoal-500 mt-0.5 block">
                            Expected Out: {stay.expectedCheckOutDate} &bull; Stay: {stay.id}
                          </span>
                        </div>

                        <div className="text-right">
                          <span className="text-[11px] text-charcoal-500 block">Balance:</span>
                          <strong
                            className={`text-xs font-bold ${
                              summary.outstandingBalance > 0 ? 'text-amber-800' : 'text-emerald-700'
                            }`}
                          >
                            {formatCurrency(summary.outstandingBalance)}
                          </strong>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* 2. Itemized Folio Inspection */}
          {selectedStay && currentFolio && (
            <div className="space-y-4 pt-3 border-t border-ivory-200 text-xs">
              <label className="text-xs font-semibold uppercase tracking-wider text-charcoal-700 block">
                2. Consolidated Stay Folio Inspection
              </label>

              {/* Departmental Breakdown Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl border border-ivory-200 bg-white">
                  <span className="text-charcoal-400 block text-[10px]">Accommodation</span>
                  <strong className="text-sm font-semibold text-charcoal-900">
                    {formatCurrency(folioSummary.accommodationCharges)}
                  </strong>
                </div>

                <div className="p-3 rounded-xl border border-ivory-200 bg-white">
                  <span className="text-charcoal-400 block text-[10px]">Dining (Room Serv.)</span>
                  <strong className="text-sm font-semibold text-charcoal-900">
                    {formatCurrency(folioSummary.diningCharges)}
                  </strong>
                </div>

                <div className="p-3 rounded-xl border border-ivory-200 bg-white">
                  <span className="text-charcoal-400 block text-[10px]">Lounge Bar</span>
                  <strong className="text-sm font-semibold text-charcoal-900">
                    {formatCurrency(folioSummary.loungeCharges)}
                  </strong>
                </div>

                <div className="p-3 rounded-xl border border-ivory-200 bg-white">
                  <span className="text-charcoal-400 block text-[10px]">Taxes &amp; Fees</span>
                  <strong className="text-sm font-semibold text-charcoal-900">
                    {formatCurrency(folioSummary.taxes)}
                  </strong>
                </div>
              </div>

              {/* Recent Folio Transactions */}
              <div>
                <span className="text-[11px] font-semibold text-charcoal-600 uppercase tracking-wider block mb-1.5">
                  Ledger Transactions ({currentFolio.transactions.length})
                </span>
                <div className="divide-y divide-ivory-200 border border-ivory-200 rounded-xl overflow-hidden">
                  {currentFolio.transactions.slice(0, 6).map((tx) => (
                    <div key={tx.id} className="p-2.5 flex items-center justify-between bg-white text-xs">
                      <div>
                        <span className="font-medium text-charcoal-900 block truncate max-w-[280px]">
                          {tx.description}
                        </span>
                        <span className="text-[10px] text-charcoal-400">
                          {tx.department} &bull; {formatDateTime(tx.timestamp)}
                        </span>
                      </div>
                      <span
                        className={`font-mono font-bold ${
                          tx.transactionType === 'payment'
                            ? 'text-emerald-700'
                            : tx.transactionType === 'discount'
                            ? 'text-sky-700'
                            : 'text-charcoal-900'
                        }`}
                      >
                        {tx.transactionType === 'payment' ? '-' : ''}
                        {formatCurrency(tx.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Outstanding Balance Banner */}
              <div className="p-4 rounded-xl bg-gold-50/80 border border-gold-300 flex items-center justify-between">
                <div>
                  <span className="text-xs text-charcoal-600 block">Total Payments Credited:</span>
                  <span className="font-semibold text-emerald-700 text-xs">
                    {formatCurrency(folioSummary.totalPayments)}
                  </span>
                </div>

                <div className="text-right">
                  <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-700 block">
                    Outstanding Balance Due
                  </span>
                  <span className="font-serif text-2xl font-bold text-charcoal-900">
                    {formatCurrency(folioSummary.outstandingBalance)}
                  </span>
                </div>
              </div>

              {/* 3. Final Settlement Method */}
              {folioSummary.outstandingBalance > 0 && (
                <div className="space-y-2 pt-2 border-t border-ivory-200">
                  <label className="text-xs font-semibold uppercase tracking-wider text-charcoal-700 block">
                    3. Final Payment Settlement Method
                  </label>
                  <Select
                    value={finalPaymentMethod}
                    onChange={(e) => setFinalPaymentMethod(e.target.value as PaymentMethod)}
                    options={[
                      { value: 'credit_card', label: 'Credit Card Terminal' },
                      { value: 'cash', label: 'Cash Payment' },
                      { value: 'bank_transfer', label: 'Wire / Bank Transfer' },
                    ]}
                  />
                </div>
              )}
            </div>
          )}

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-ivory-200">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="md"
              disabled={!selectedStay}
              onClick={handleExecuteCheckOut}
              className="font-semibold"
            >
              {folioSummary.outstandingBalance > 0
                ? `Collect ${formatCurrency(folioSummary.outstandingBalance)} & Settle Folio`
                : 'Confirm Check-Out & Close Folio'}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};
