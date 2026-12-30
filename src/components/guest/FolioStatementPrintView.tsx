'use client';

import React from 'react';
import type { GuestFolio, FolioFinancialSummary, Stay } from '@/store/types';
import { formatCurrency } from '@/lib/formatters';
import { Printer, X, Building2, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export interface FolioStatementPrintViewProps {
  folio?: GuestFolio;
  summary: FolioFinancialSummary;
  stay?: Stay;
  onClose: () => void;
}

export const FolioStatementPrintView: React.FC<FolioStatementPrintViewProps> = ({
  folio,
  summary,
  stay,
  onClose,
}) => {
  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const guestName = folio?.guestName || stay?.guestName || 'Alexander Vance';
  const roomNumber = folio?.roomNumber || stay?.roomNumber || '304';
  const folioId = folio?.id || `folio-${stay?.id || 'stay-001'}`;
  const transactions = folio?.transactions || [];

  return (
    <div
      data-testid="folio-statement-print-modal"
      className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-sm p-2 sm:p-6 flex items-center justify-center print:p-0 print:bg-white print:static"
    >
      <div className="w-full max-w-2xl bg-white text-slate-900 rounded-2xl shadow-2xl overflow-hidden print:shadow-none print:border-none print:rounded-none">
        
        {/* Screen Controls Header (Hidden in Print) */}
        <div className="bg-slate-900 text-slate-100 px-5 py-3 flex items-center justify-between print:hidden border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-gold-400" />
            <span className="text-xs font-semibold tracking-wider uppercase font-serif">
              Official Guest Folio Statement
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="gold"
              size="sm"
              leftIcon={<Printer className="w-3.5 h-3.5" />}
              onClick={handlePrint}
            >
              Print / Save PDF
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="p-6 sm:p-8 space-y-6 text-xs text-slate-800">
          
          {/* Hotel Letterhead */}
          <div className="flex items-start justify-between border-b pb-6 border-slate-200">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-lg bg-slate-950 text-amber-500 font-serif font-extrabold text-base flex items-center justify-center">
                  PP
                </div>
                <div>
                  <h1 className="font-serif text-lg font-bold tracking-wider text-slate-950 uppercase">
                    Paramount Place
                  </h1>
                  <p className="text-[10px] tracking-widest text-amber-700 uppercase font-medium">
                    Hotel &amp; Suites &bull; Ibadan
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 mt-2">
                Elewuro, Akobo, Ibadan, Oyo State, Nigeria<br />
                Paramountplace664@gmail.com &bull; 07078819420
              </p>
            </div>

            <div className="text-right">
              <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 block">
                Folio Statement
              </span>
              <p className="font-mono text-sm font-bold text-slate-900 mt-0.5">{folioId}</p>
              <p className="text-[11px] text-slate-500 mt-1">
                Issued: {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
            </div>
          </div>

          {/* Guest Stay Information Grid */}
          <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-400">Guest Name</p>
              <p className="font-bold text-slate-900 text-sm mt-0.5">{guestName}</p>
              <p className="text-[11px] text-slate-500">VIP Platinum Resident</p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-400">Assigned Suite</p>
              <p className="font-bold text-amber-800 text-sm mt-0.5">Room {roomNumber}</p>
              <p className="text-[11px] text-slate-500">Grand Luxury Suite</p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-400">Arrival Date</p>
              <p className="font-medium text-slate-800 mt-0.5">Nov 13, 2026 &bull; 14:22 EST</p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-400">Departure Date</p>
              <p className="font-medium text-slate-800 mt-0.5">Nov 16, 2026 (Scheduled)</p>
            </div>
          </div>

          {/* Itemized Transactions Table */}
          <div className="space-y-2">
            <h3 className="font-serif font-bold text-slate-900 text-sm tracking-wide uppercase">
              Itemized Ledger Entries
            </h3>
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 border-b border-slate-200 text-[10px] uppercase text-slate-500 font-bold">
                  <tr>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-2">Dept</th>
                    <th className="py-2.5 px-3">Description</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((tx) => {
                    const isPayment = tx.transactionType === 'payment' || tx.transactionType === 'refund';

                    return (
                      <tr key={tx.id} className="hover:bg-slate-50/50">
                        <td className="py-2 px-3 text-[11px] text-slate-500 whitespace-nowrap">
                          {new Date(tx.timestamp).toLocaleDateString([], {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </td>
                        <td className="py-2 px-2 text-[10px] font-semibold uppercase text-slate-600">
                          {tx.department}
                        </td>
                        <td className="py-2 px-3 text-slate-800 font-medium">
                          {tx.description}
                          {tx.referenceId && (
                            <span className="text-[10px] text-slate-400 font-mono ml-1.5">
                              ({tx.referenceId})
                            </span>
                          )}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-mono font-bold whitespace-nowrap ${
                            isPayment ? 'text-emerald-700' : 'text-slate-900'
                          }`}
                        >
                          {isPayment ? `-${formatCurrency(tx.amount)}` : formatCurrency(tx.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Summary Box & Financial Balance */}
          <div className="grid grid-cols-2 gap-6 pt-2">
            <div className="text-[11px] text-slate-500 space-y-1">
              <p className="font-semibold text-slate-700">Folio Settlement Guarantee:</p>
              <p>
                This statement reflects all confirmed accommodation charges, in-room dining, lounge orders, and ledger credits.
              </p>
              <p>
                Inquiries regarding this statement may be directed to Paramountplace664@gmail.com.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs space-y-1.5">
              <div className="flex justify-between text-slate-600">
                <span>Room Charges</span>
                <span>{formatCurrency(summary.accommodationCharges)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Dining Charges</span>
                <span>{formatCurrency(summary.diningCharges)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Lounge Charges</span>
                <span>{formatCurrency(summary.loungeCharges)}</span>
              </div>
              {summary.taxes > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Taxes &amp; Fees</span>
                  <span>{formatCurrency(summary.taxes)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-slate-900 pt-1 border-t border-slate-200">
                <span>Total Charges</span>
                <span>{formatCurrency(summary.totalCharges)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-bold">
                <span>Total Payments &amp; Credits</span>
                <span>-{formatCurrency(summary.totalPayments)}</span>
              </div>
              <div className="flex justify-between font-extrabold text-sm pt-1.5 border-t-2 border-slate-300 text-slate-950">
                <span>Net Balance Due:</span>
                <span
                  className={summary.outstandingBalance <= 0 ? 'text-emerald-600' : 'text-amber-800'}
                >
                  {formatCurrency(summary.outstandingBalance)}
                </span>
              </div>
              {summary.outstandingBalance <= 0 && (
                <div className="flex items-center gap-1 text-[11px] text-emerald-700 font-sans font-semibold pt-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Folio fully settled &bull; Zero balance</span>
                </div>
              )}
            </div>
          </div>

          {/* Footer Signature */}
          <div className="pt-6 border-t border-slate-200 flex justify-between items-end text-[10px] text-slate-400">
            <div>
              <p>Paramount Place Hotel &amp; Suites &bull; Elewuro, Akobo, Ibadan</p>
              <p>Thank you for choosing to stay with us, {guestName}.</p>
            </div>
            <div className="text-right">
              <div className="w-32 border-b border-slate-400 mb-1" />
              <p>Guest Signature / Date</p>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
