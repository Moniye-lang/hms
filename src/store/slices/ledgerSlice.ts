/**
 * Unified Financial Ledger Slice
 */

import type { StateCreator } from 'zustand';
import type {
  HotelState,
  GuestFolio,
  LedgerTransaction,
  FolioFinancialSummary,
} from '../types';
import { initialFolios } from '../seedData';
import { calculateFolioSummary } from '@/lib/ledgerCalculations';

export interface LedgerSlice {
  folios: Record<string, GuestFolio>;
  postLedgerTransaction: (stayId: string, transaction: Omit<LedgerTransaction, 'id' | 'timestamp'>) => LedgerTransaction;
  getFolioSummary: (stayId: string) => FolioFinancialSummary;
}

export const createLedgerSlice: StateCreator<HotelState, [], [], LedgerSlice> = (set, get) => ({
  folios: initialFolios,

  postLedgerTransaction: (stayId: string, transaction: Omit<LedgerTransaction, 'id' | 'timestamp'>) => {
    const id = `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newTx: LedgerTransaction = {
      ...transaction,
      id,
      stayId,
      timestamp: new Date().toISOString(),
    };

    set((state) => {
      const existingFolio = state.folios[stayId] || {
        id: `folio-${stayId}`,
        stayId,
        guestId: '',
        guestName: '',
        roomNumber: '',
        createdAt: new Date().toISOString(),
        status: 'open',
        transactions: [],
      };

      const updatedFolio: GuestFolio = {
        ...existingFolio,
        transactions: [...existingFolio.transactions, newTx],
      };

      return {
        folios: {
          ...state.folios,
          [stayId]: updatedFolio,
        },
      };
    });

    const user = get().currentUser;
    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'LEDGER_TX_POSTED',
      department: transaction.department === 'restaurant' ? 'restaurant' : transaction.department === 'lounge' ? 'lounge' : 'accounting',
      details: `Posted ${transaction.transactionType} of $${transaction.amount.toFixed(2)} to Stay ${stayId}: ${transaction.description}`,
      targetId: id,
    });

    return newTx;
  },

  getFolioSummary: (stayId: string) => {
    const folio = get().folios[stayId];
    return calculateFolioSummary(folio);
  },
});
