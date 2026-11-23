'use client';

import React, { useState } from 'react';
import { CreditCard, Building2, Globe, ShieldCheck, Lock, Loader2, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/lib/formatters';
import type { PaymentMethod } from '@/store/types';

interface Step7PaymentProps {
  amountToPay: number;
  onPaymentComplete: (method: PaymentMethod) => void;
  onBack: () => void;
}

export const Step7Payment: React.FC<Step7PaymentProps> = ({
  amountToPay,
  onPaymentComplete,
  onBack,
}) => {
  const [paymentType, setPaymentType] = useState<PaymentMethod>('credit_card');
  const [cardNumber, setCardNumber] = useState('4532 •••• •••• 8892');
  const [cardHolder, setCardHolder] = useState('VICTORIA HAWTHORNE');
  const [cardExpiry, setCardExpiry] = useState('08/29');
  const [cardCvc, setCardCvc] = useState('742');

  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState('');

  const handleSimulatePayment = (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);
    setProcessingStatus('Verifying authorization parameters...');

    setTimeout(() => {
      setProcessingStatus('Processing encrypted simulated transaction...');
    }, 700);

    setTimeout(() => {
      setProcessingStatus('Issuing confirmed payment token & dynamic access code...');
    }, 1400);

    setTimeout(() => {
      setIsProcessing(false);
      onPaymentComplete(paymentType);
    }, 2000);
  };

  return (
    <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-ivory-300 space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-bold text-charcoal-900">
          Step 7: Simulated Payment Settlement
        </h2>
        <p className="text-xs text-charcoal-500 mt-1">
          Complete simulated payment authorization. No real external credentials or financial gateways are engaged.
        </p>
      </div>

      {/* Payment Method Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
        <button
          type="button"
          onClick={() => setPaymentType('credit_card')}
          className={`p-4 rounded-xl border text-left flex items-center gap-3 transition-all ${
            paymentType === 'credit_card'
              ? 'border-gold-500 bg-gold-50/30 ring-2 ring-gold-400 font-semibold'
              : 'border-ivory-300 bg-white hover:bg-ivory-50'
          }`}
        >
          <CreditCard className={`w-5 h-5 ${paymentType === 'credit_card' ? 'text-gold-700' : 'text-charcoal-500'}`} />
          <div>
            <span className="block text-xs text-charcoal-900">Credit / Debit Card</span>
            <span className="block text-[10px] text-charcoal-500">Amex, Visa, Mastercard</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setPaymentType('bank_transfer')}
          className={`p-4 rounded-xl border text-left flex items-center gap-3 transition-all ${
            paymentType === 'bank_transfer'
              ? 'border-gold-500 bg-gold-50/30 ring-2 ring-gold-400 font-semibold'
              : 'border-ivory-300 bg-white hover:bg-ivory-50'
          }`}
        >
          <Building2 className={`w-5 h-5 ${paymentType === 'bank_transfer' ? 'text-gold-700' : 'text-charcoal-500'}`} />
          <div>
            <span className="block text-xs text-charcoal-900">Wire / Bank Transfer</span>
            <span className="block text-[10px] text-charcoal-500">Swift / ACH Settlement</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setPaymentType('online')}
          className={`p-4 rounded-xl border text-left flex items-center gap-3 transition-all ${
            paymentType === 'online'
              ? 'border-gold-500 bg-gold-50/30 ring-2 ring-gold-400 font-semibold'
              : 'border-ivory-300 bg-white hover:bg-ivory-50'
          }`}
        >
          <Globe className={`w-5 h-5 ${paymentType === 'online' ? 'text-gold-700' : 'text-charcoal-500'}`} />
          <div>
            <span className="block text-xs text-charcoal-900">Online Express Pay</span>
            <span className="block text-[10px] text-charcoal-500">Instant Digital Folio</span>
          </div>
        </button>
      </div>

      <form onSubmit={handleSimulatePayment} className="space-y-4 pt-2">
        {paymentType === 'credit_card' && (
          <div className="p-5 rounded-2xl bg-ivory-50 border border-ivory-300 space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-charcoal-800">Simulated Card Details</span>
              <span className="text-[11px] text-charcoal-500">Pre-populated demo credentials</span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-charcoal-600 uppercase mb-1">
                  Card Number
                </label>
                <input
                  type="text"
                  required
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-charcoal-300 bg-white text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-charcoal-600 uppercase mb-1">
                    Expiration Date
                  </label>
                  <input
                    type="text"
                    required
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-charcoal-300 bg-white text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-charcoal-600 uppercase mb-1">
                    Security Code (CVC)
                  </label>
                  <input
                    type="text"
                    required
                    value={cardCvc}
                    onChange={(e) => setCardCvc(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-charcoal-300 bg-white text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-charcoal-600 uppercase mb-1">
                  Cardholder Name
                </label>
                <input
                  type="text"
                  required
                  value={cardHolder}
                  onChange={(e) => setCardHolder(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-charcoal-300 bg-white text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500"
                />
              </div>
            </div>
          </div>
        )}

        {paymentType === 'bank_transfer' && (
          <div className="p-5 rounded-2xl bg-ivory-50 border border-ivory-300 text-xs space-y-2">
            <span className="font-semibold text-charcoal-900 block">Paramount Treasury Wire Coordinates:</span>
            <p className="font-mono text-charcoal-700">Bank: J.P. Morgan Chase Private Wealth • Routing: 021000021</p>
            <p className="font-mono text-charcoal-700">Account: 9482-0192-3341 (The Grand Paramount Hotel &amp; Suites LLC)</p>
            <p className="text-charcoal-500">Immediate simulated transfer credit will be posted to your reservation folio.</p>
          </div>
        )}

        {paymentType === 'online' && (
          <div className="p-5 rounded-2xl bg-ivory-50 border border-ivory-300 text-xs space-y-2">
            <span className="font-semibold text-charcoal-900 block">Paramount Express Digital Wallet:</span>
            <p className="text-charcoal-700">One-click simulated settlement using encrypted guest demo tokens.</p>
            <p className="text-emerald-700 font-medium">Pre-authorized zero-latency confirmation.</p>
          </div>
        )}

        {/* Security & Sandbox Guarantee Banner */}
        <div className="p-4 rounded-xl bg-gold-50/40 border border-gold-300 text-xs text-charcoal-700 flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-gold-700 shrink-0" />
          <div>
            <p className="font-semibold text-charcoal-900">Sandbox Demonstration Mode Active</p>
            <p className="text-[11px] text-charcoal-600">
              No real monetary charge will be billed. State is saved locally in the centralized Zustand hotel database.
            </p>
          </div>
        </div>

        {/* Processing State Overlay */}
        {isProcessing ? (
          <div className="p-6 rounded-2xl bg-navy-950 text-ivory-100 text-center space-y-3">
            <Loader2 className="w-8 h-8 text-gold-400 animate-spin mx-auto" />
            <h3 className="font-serif text-lg font-bold">Simulating Payment Processing</h3>
            <p className="text-xs text-gold-300 font-mono animate-pulse">{processingStatus}</p>
          </div>
        ) : (
          <div className="pt-4 flex items-center justify-between">
            <Button variant="ghost" size="md" onClick={onBack} leftIcon={<ArrowLeft className="w-4 h-4" />}>
              Back to Review
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="bg-gold-600 hover:bg-gold-500 text-charcoal-950 font-bold px-8 shadow-xl"
              leftIcon={<Lock className="w-4 h-4" />}
            >
              Confirm Simulated Payment ({formatCurrency(amountToPay)})
            </Button>
          </div>
        )}
      </form>
    </div>
  );
};
