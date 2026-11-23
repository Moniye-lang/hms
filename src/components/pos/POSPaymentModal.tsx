'use client';

import React, { useState } from 'react';
import { CreditCard, Banknote, Building2, CheckCircle2, Receipt, ArrowRight } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/lib/formatters';
import type { PaymentMethod } from '@/store/types';

export interface POSPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  totalAmount: number;
  department: 'restaurant' | 'lounge';
  onConfirmPayment: (method: PaymentMethod, reference?: string) => void;
}

export const POSPaymentModal: React.FC<POSPaymentModalProps> = ({
  isOpen,
  onClose,
  totalAmount,
  department,
  onConfirmPayment,
}) => {
  const [selectedMethod, setSelectedMethod] = useState<'cash' | 'credit_card' | 'bank_transfer'>('credit_card');
  const [cashTendered, setCashTendered] = useState<string>(totalAmount.toString());
  const [cardNumber, setCardNumber] = useState<string>('4242 •••• •••• 4242');
  const [transferRef, setTransferRef] = useState<string>(`WIRE-${Date.now().toString().slice(-6)}`);

  const numericCashTendered = parseFloat(cashTendered) || 0;
  const changeDue = Math.max(0, numericCashTendered - totalAmount);

  const handleConfirm = () => {
    let ref = '';
    if (selectedMethod === 'credit_card') {
      ref = `AUTH-CARD-${Math.floor(100000 + Math.random() * 900000)}`;
    } else if (selectedMethod === 'bank_transfer') {
      ref = transferRef;
    } else {
      ref = `CASH-REG-${Date.now().toString().slice(-4)}`;
    }

    onConfirmPayment(selectedMethod, ref);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-gold-600" />
          <span>POS Register Payment Settlement</span>
        </div>
      }
      description="Direct customer payment at register. This payment is settled immediately and will not be debited to guest folio."
      maxWidth="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="gold"
            onClick={handleConfirm}
            disabled={selectedMethod === 'cash' && numericCashTendered < totalAmount}
            className="flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            Complete Payment ({formatCurrency(totalAmount)})
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Total Banner */}
        <div className="p-3.5 bg-navy-950 text-white rounded-lg flex items-center justify-between border border-gold-500/30">
          <div>
            <span className="text-[11px] text-ivory-300 uppercase tracking-wider block">
              Total Amount Payable
            </span>
            <span className="text-xl font-serif font-bold text-gold-400">
              {formatCurrency(totalAmount)}
            </span>
          </div>
          <span className="text-xs bg-gold-500/20 text-gold-300 px-2 py-0.5 rounded border border-gold-400/40 font-mono">
            Direct Register
          </span>
        </div>

        {/* Method Switcher */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setSelectedMethod('credit_card')}
            className={`p-3 rounded-lg border text-center transition-all ${
              selectedMethod === 'credit_card'
                ? 'border-gold-500 bg-gold-50/50 text-charcoal-900 font-semibold shadow-xs'
                : 'border-ivory-300 hover:border-ivory-400 bg-white text-charcoal-700'
            }`}
          >
            <CreditCard className="w-5 h-5 mx-auto mb-1 text-gold-600" />
            <span className="text-xs">Credit Card</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedMethod('cash')}
            className={`p-3 rounded-lg border text-center transition-all ${
              selectedMethod === 'cash'
                ? 'border-gold-500 bg-gold-50/50 text-charcoal-900 font-semibold shadow-xs'
                : 'border-ivory-300 hover:border-ivory-400 bg-white text-charcoal-700'
            }`}
          >
            <Banknote className="w-5 h-5 mx-auto mb-1 text-gold-600" />
            <span className="text-xs">Cash</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedMethod('bank_transfer')}
            className={`p-3 rounded-lg border text-center transition-all ${
              selectedMethod === 'bank_transfer'
                ? 'border-gold-500 bg-gold-50/50 text-charcoal-900 font-semibold shadow-xs'
                : 'border-ivory-300 hover:border-ivory-400 bg-white text-charcoal-700'
            }`}
          >
            <Building2 className="w-5 h-5 mx-auto mb-1 text-gold-600" />
            <span className="text-xs">Bank Transfer</span>
          </button>
        </div>

        {/* Method Detail */}
        {selectedMethod === 'credit_card' && (
          <div className="p-3 bg-ivory-50 rounded-lg border border-ivory-200 space-y-2 text-xs">
            <label className="block font-semibold text-charcoal-700">
              Terminal Simulation Card
            </label>
            <input
              type="text"
              value={cardNumber}
              onChange={(e) => setCardNumber(e.target.value)}
              className="w-full px-3 py-2 border border-ivory-300 rounded bg-white text-charcoal-900 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-gold-500"
            />
            <p className="text-[11px] text-charcoal-500">
              Payment terminal ready. Authorization code will be generated upon confirmation.
            </p>
          </div>
        )}

        {selectedMethod === 'cash' && (
          <div className="p-3 bg-ivory-50 rounded-lg border border-ivory-200 space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-charcoal-700 mb-1">
                Cash Tendered ($)
              </label>
              <input
                type="number"
                min={totalAmount}
                step="5"
                value={cashTendered}
                onChange={(e) => setCashTendered(e.target.value)}
                className="w-full px-3 py-2 border border-ivory-300 rounded bg-white text-charcoal-900 font-bold text-sm focus:outline-none focus:ring-1 focus:ring-gold-500"
              />
            </div>

            <div className="flex justify-between items-center bg-white p-2.5 rounded border border-ivory-200 font-medium">
              <span className="text-charcoal-600">Change Due to Customer:</span>
              <span className="font-bold text-base text-emerald-700 font-serif">
                {formatCurrency(changeDue)}
              </span>
            </div>
          </div>
        )}

        {selectedMethod === 'bank_transfer' && (
          <div className="p-3 bg-ivory-50 rounded-lg border border-ivory-200 space-y-2 text-xs">
            <label className="block font-semibold text-charcoal-700">
              Direct Wire / EFT Confirmation Reference
            </label>
            <input
              type="text"
              value={transferRef}
              onChange={(e) => setTransferRef(e.target.value)}
              className="w-full px-3 py-2 border border-ivory-300 rounded bg-white text-charcoal-900 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-gold-500"
            />
            <p className="text-[11px] text-charcoal-500">
              Ensure remittance advice is verified prior to completing order ticket.
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
};
