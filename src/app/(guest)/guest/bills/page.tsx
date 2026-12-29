'use client';

import React, { useState } from 'react';
import { useHotelStore } from '@/store';
import type { LedgerTransaction, PaymentMethod } from '@/store/types';
import { roundToCents } from '@/lib/ledgerCalculations';
import { formatCurrency } from '@/lib/formatters';
import { FolioStatementPrintView } from '@/components/guest/FolioStatementPrintView';
import {
  Receipt,
  CreditCard,
  Printer,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ArrowDown,
  ArrowUp,
  ShieldCheck,
  Building,
  UtensilsCrossed,
  Wine,
  Banknote,
  Clock,
  Info,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

export default function GuestBillsPage() {
  const activeStays = useHotelStore((state) => state.activeStays);
  const folios = useHotelStore((state) => state.folios);
  const getFolioSummary = useHotelStore((state) => state.getFolioSummary);
  const postLedgerTransaction = useHotelStore((state) => state.postLedgerTransaction);

  // Resident guest stay
  const currentStay =
    activeStays.find((s) => s.status === 'active' && (s.guestName?.includes('Vance') || s.roomNumber === '204')) ||
    activeStays.find((s) => s.status === 'active') ||
    activeStays[0];

  const stayId = currentStay?.id || 'stay-001';
  const folio = folios[stayId] || {
    id: `folio-${stayId}`,
    stayId,
    guestId: currentStay?.guestId || 'guest-001',
    guestName: currentStay?.guestName || 'Alexander Vance',
    roomNumber: currentStay?.roomNumber || '204',
    createdAt: new Date().toISOString(),
    status: 'open',
    transactions: [],
  };

  const summary = getFolioSummary(stayId);

  // Filter tab for transactions
  const [filterDept, setFilterDept] = useState<'all' | 'accommodation' | 'restaurant' | 'lounge' | 'payments'>('all');

  // Print view state
  const [isPrintOpen, setIsPrintOpen] = useState(false);

  // In-portal Payment modal state
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [payAmount, setPayAmount] = useState<string>(summary.outstandingBalance.toFixed(2));
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('credit_card');
  const [cardHolder, setCardHolder] = useState('Alexander Vance');
  const [cardNumber, setCardNumber] = useState('•••• •••• •••• 4242');
  const [isProcessingPay, setIsProcessingPay] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  // Filtered transactions
  const transactions = folio.transactions || [];
  const filteredTransactions = transactions.filter((tx) => {
    if (filterDept === 'all') return true;
    if (filterDept === 'payments') return tx.transactionType === 'payment' || tx.transactionType === 'refund';
    return tx.department === filterDept;
  });

  const handleOpenPayModal = () => {
    setPayAmount(summary.outstandingBalance > 0 ? summary.outstandingBalance.toFixed(2) : '0.00');
    setPaymentSuccess(false);
    setIsPayModalOpen(true);
  };

  const handleProcessPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseFloat(payAmount);
    if (isNaN(amountNum) || amountNum <= 0) return;

    setIsProcessingPay(true);
    setTimeout(() => {
      postLedgerTransaction(stayId, {
        stayId,
        folioId: folio.id,
        department: 'front_desk',
        description: `Guest In-Portal Payment (${selectedMethod === 'credit_card' ? 'Visa VIP' : 'Digital Transfer'})`,
        amount: roundToCents(amountNum),
        transactionType: 'payment',
        paymentMethod: selectedMethod,
        paymentStatus: 'paid',
        referenceId: `PAY-GST-${Math.floor(1000 + Math.random() * 9000)}`,
      });

      setIsProcessingPay(false);
      setPaymentSuccess(true);
      setTimeout(() => {
        setIsPayModalOpen(false);
        setPaymentSuccess(false);
      }, 1800);
    }, 600);
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Title & Print Action Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-charcoal-900 via-navy-950 to-charcoal-900 border border-gold-500/40 p-4 shadow-md text-[#1E293B]">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-[10px] font-semibold tracking-wider text-gold-400 uppercase flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              Consolidated Stay Account
            </span>
            <h1 className="text-lg font-serif font-bold text-white">
              Itemized Stay Folio
            </h1>
          </div>
          <button
            type="button"
            data-testid="print-folio-btn"
            onClick={() => setIsPrintOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-charcoal-800 hover:bg-charcoal-750 text-gold-400 hover:text-gold-300 border border-charcoal-700 text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Download Statement</span>
          </button>
        </div>
        <p className="text-xs text-charcoal-300 mt-2">
          Unified ledger combining room accommodation, in-room dining, lounge tabs, and applied deposits.
        </p>
      </div>

      {/* KPI Outstanding Balance Card with Transparent Calculation Formula */}
      <div
        data-testid="folio-outstanding-card"
        className="rounded-2xl bg-gradient-to-br from-[#141C2E] via-[#0E131F] to-[#0A0D15] border border-gold-500/35 p-5 shadow-xl text-[#1E293B] relative overflow-hidden"
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold text-gold-400 uppercase tracking-wider font-serif">
              Current Outstanding Balance
            </p>
            <p
              data-testid="folio-outstanding-balance"
              className="text-3xl font-serif font-extrabold text-white mt-1 tracking-tight"
            >
              {formatCurrency(summary.outstandingBalance)}
            </p>
            <p className="text-[11px] text-[#475569] mt-1">
              {summary.outstandingBalance <= 0
                ? 'Your account is fully settled. No payment required.'
                : 'Balance payable anytime before or during front desk checkout.'}
            </p>
          </div>

          <div className="text-right">
            {summary.outstandingBalance > 0 ? (
              <Button
                variant="gold"
                size="sm"
                data-testid="pay-balance-btn"
                leftIcon={<CreditCard className="w-3.5 h-3.5" />}
                onClick={handleOpenPayModal}
                className="shadow-lg cursor-pointer"
              >
                Pay Balance
              </Button>
            ) : (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-bold font-mono">
                <CheckCircle2 className="w-3.5 h-3.5" /> Settled
              </span>
            )}
          </div>
        </div>

        {/* Transparent Calculation Banner: Outstanding Balance = Net Charges - Net Payments */}
        <div
          data-testid="ledger-formula-banner"
          className="mt-4 p-3.5 rounded-xl bg-[#FAF8F5]/90 border border-[#E5D8B0] text-xs font-mono space-y-2"
        >
          <div className="flex items-center justify-between text-[11px] text-[#475569] border-b border-[#E5D8B0] pb-1.5 font-sans">
            <span className="font-semibold uppercase tracking-wider text-gold-400">
              Authoritative Balance Formula
            </span>
            <span className="text-[#1E293B] font-medium">Net Charges &minus; Net Payments</span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center pt-1 text-xs">
            <div>
              <span className="text-[10px] text-[#475569] font-sans block">Total Charges</span>
              <span className="text-white font-bold">{formatCurrency(summary.totalCharges)}</span>
            </div>
            <div>
              <span className="text-[10px] text-[#475569] font-sans block">Total Payments</span>
              <span className="text-emerald-400 font-bold">-{formatCurrency(summary.totalPayments)}</span>
            </div>
            <div>
              <span className="text-[10px] text-[#475569] font-sans block">Due Balance</span>
              <span className="text-gold-400 font-extrabold">{formatCurrency(summary.outstandingBalance)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Department Summary Breakdown Cards */}
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="p-3 rounded-xl bg-charcoal-900 border border-[#E5D8B0]">
          <div className="flex items-center justify-center gap-1 text-[11px] text-charcoal-300">
            <Building className="w-3 h-3 text-gold-400" />
            <span>Room</span>
          </div>
          <p className="text-sm font-bold font-mono text-white mt-1">
            {formatCurrency(summary.accommodationCharges + summary.taxes)}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-charcoal-900 border border-[#E5D8B0]">
          <div className="flex items-center justify-center gap-1 text-[11px] text-charcoal-300">
            <UtensilsCrossed className="w-3 h-3 text-gold-400" />
            <span>Dining</span>
          </div>
          <p className="text-sm font-bold font-mono text-white mt-1">
            {formatCurrency(summary.diningCharges)}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-charcoal-900 border border-[#E5D8B0]">
          <div className="flex items-center justify-center gap-1 text-[11px] text-charcoal-300">
            <Wine className="w-3 h-3 text-gold-400" />
            <span>Lounge</span>
          </div>
          <p className="text-sm font-bold font-mono text-white mt-1">
            {formatCurrency(summary.loungeCharges)}
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 text-xs">
        {[
          { key: 'all', label: 'All Transactions' },
          { key: 'accommodation', label: 'Room' },
          { key: 'restaurant', label: 'Dining' },
          { key: 'lounge', label: 'Lounge' },
          { key: 'payments', label: 'Payments' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilterDept(tab.key as any)}
            className={`px-3 py-1.5 rounded-full whitespace-nowrap font-medium transition-all ${
              filterDept === tab.key
                ? 'bg-gold-500 text-charcoal-950 font-bold shadow-sm'
                : 'bg-charcoal-900 hover:bg-charcoal-800 text-charcoal-300 border border-[#E5D8B0]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Itemized Transactions Feed */}
      <div className="space-y-2.5">
        {filteredTransactions.length === 0 ? (
          <div className="p-6 rounded-2xl bg-charcoal-900 border border-[#E5D8B0] text-center text-xs text-[#334155]">
            No ledger transactions found under this category.
          </div>
        ) : (
          filteredTransactions.map((tx) => {
            const isPayment = tx.transactionType === 'payment' || tx.transactionType === 'refund';

            return (
              <div
                key={tx.id}
                data-testid={`tx-${tx.id}`}
                className="p-3.5 rounded-xl bg-charcoal-900 border border-[#E5D8B0] hover:border-gold-500/40 flex items-center justify-between gap-3 text-[#1E293B] transition-all"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                      isPayment
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-charcoal-800 text-charcoal-300 border border-charcoal-700'
                    }`}
                  >
                    {isPayment ? (
                      <ArrowDown className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <ArrowUp className="w-4 h-4 text-gold-400" />
                    )}
                  </div>

                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-semibold text-white truncate">{tx.description}</p>
                    <div className="flex items-center gap-2 text-[11px] text-charcoal-300">
                      <span className="capitalize font-mono text-[10px] px-1.5 py-0.2 rounded bg-charcoal-800 text-gold-400 border border-charcoal-700">
                        {tx.department}
                      </span>
                      <span>
                        {new Date(tx.timestamp).toLocaleDateString([], {
                          month: 'short',
                          day: 'numeric',
                        })}{' '}
                        &bull;{' '}
                        {new Date(tx.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span
                    className={`font-mono text-xs font-bold block ${
                      isPayment ? 'text-emerald-400' : 'text-[#1E293B]'
                    }`}
                  >
                    {isPayment ? `-${formatCurrency(tx.amount)}` : formatCurrency(tx.amount)}
                  </span>
                  <span className="text-[10px] text-[#334155] capitalize">
                    {tx.paymentStatus.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* In-Portal Payment Simulation Modal */}
      <Modal
        isOpen={isPayModalOpen}
        onClose={() => setIsPayModalOpen(false)}
        title={
          <div className="flex items-center gap-2 text-[#1E293B] font-serif">
            <CreditCard className="w-5 h-5 text-gold-600" />
            <span>Pay Outstanding Stay Balance</span>
          </div>
        }
        description="Instant digital settlement applied directly to your stay folio."
        maxWidth="md"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsPayModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="gold"
              size="sm"
              data-testid="confirm-payment-btn"
              isLoading={isProcessingPay}
              onClick={handleProcessPayment}
            >
              Authorize Payment ({formatCurrency(parseFloat(payAmount || '0'))})
            </Button>
          </div>
        }
      >
        {paymentSuccess ? (
          <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            <h4 className="font-bold text-base">Payment Confirmed!</h4>
            <p className="text-xs text-emerald-700">
              {formatCurrency(parseFloat(payAmount || '0'))} has been credited to Stay Folio #{folio.id}.
            </p>
          </div>
        ) : (
          <form onSubmit={handleProcessPayment} className="space-y-4 py-1 text-sm text-charcoal-800">
            {/* Amount Input */}
            <div>
              <label className="block text-xs font-semibold text-[#1E293B] uppercase tracking-wide mb-1">
                Payment Amount (₦)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-[#334155] font-mono font-bold">₦</span>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full pl-7 pr-3 py-2 rounded-lg border border-charcoal-300 bg-white text-[#1E293B] font-mono font-bold text-sm focus:outline-none focus:ring-2 focus:ring-gold-500"
                />
              </div>
              <p className="text-[11px] text-[#475569] mt-1">
                Full outstanding balance: <strong>{formatCurrency(summary.outstandingBalance)}</strong>
              </p>
            </div>

            {/* Payment Method Selector */}
            <div>
              <label className="block text-xs font-semibold text-[#1E293B] uppercase tracking-wide mb-1">
                Select Payment Method
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedMethod('credit_card')}
                  className={`p-2.5 rounded-lg border text-left text-xs transition-all ${
                    selectedMethod === 'credit_card'
                      ? 'border-gold-500 bg-gold-50/50 text-[#1E293B] font-semibold'
                      : 'border-charcoal-200 bg-white text-[#334155]'
                  }`}
                >
                  <CreditCard className="w-4 h-4 text-gold-600 mb-1" />
                  <span>Visa Platinum (•••• 4242)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMethod('bank_transfer')}
                  className={`p-2.5 rounded-lg border text-left text-xs transition-all ${
                    selectedMethod === 'bank_transfer'
                      ? 'border-gold-500 bg-gold-50/50 text-[#1E293B] font-semibold'
                      : 'border-charcoal-200 bg-white text-[#334155]'
                  }`}
                >
                  <Banknote className="w-4 h-4 text-gold-600 mb-1" />
                  <span>Instant Wire / Digital Pay</span>
                </button>
              </div>
            </div>

            {/* Card Details (Demo pre-filled) */}
            <div className="p-3 rounded-lg bg-ivory-200/80 border border-[#E5D8B0] space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#475569]">Cardholder:</span>
                <span className="font-semibold text-[#1E293B]">{cardHolder}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#475569]">Card Number:</span>
                <span className="font-mono text-[#1E293B]">{cardNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#475569]">Suite Folio:</span>
                <span className="font-mono text-gold-800">{folio.id}</span>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* Print / Download Folio Statement Modal View */}
      {isPrintOpen && (
        <FolioStatementPrintView
          folio={folio}
          summary={summary}
          stay={currentStay}
          onClose={() => setIsPrintOpen(false)}
        />
      )}
    </div>
  );
}
