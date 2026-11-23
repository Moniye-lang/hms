/**
 * The Grand Paramount Hotel Management System
 * Authoritative Unified Financial Ledger Calculation Engine
 * 
 * Invariants:
 * - Single consolidated ledger per guest stay.
 * - Outstanding Balance = (Accommodation + Dining + Lounge + Taxes) - Discounts - Payments - Refunds
 * - Anti-Double-Counting Protocol:
 *   1. Direct POS orders (cash/card at venue) are marked settled at register and NEVER post to guest folio.
 *   2. Room-charged orders post exactly ONE debit charge to the stay folio.
 */

import type { GuestFolio, FolioFinancialSummary, LedgerTransaction } from '@/store/types';

/**
 * Rounds numbers cleanly to 2 decimal places to prevent floating-point drift.
 */
export function roundToCents(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

/**
 * Calculates authoritative financial breakdown and outstanding balance for a guest stay folio.
 */
export function calculateFolioSummary(folio?: GuestFolio | null): FolioFinancialSummary {
  if (!folio || !Array.isArray(folio.transactions)) {
    return {
      accommodationCharges: 0,
      diningCharges: 0,
      loungeCharges: 0,
      taxes: 0,
      discounts: 0,
      totalCharges: 0,
      totalPayments: 0,
      refunds: 0,
      outstandingBalance: 0,
    };
  }

  let accommodationCharges = 0;
  let diningCharges = 0;
  let loungeCharges = 0;
  let taxes = 0;
  let discounts = 0;
  let totalPayments = 0;
  let refunds = 0;
  let adjustments = 0;

  for (const tx of folio.transactions) {
    const amount = Number(tx.amount) || 0;
    const desc = (tx.description || '').toLowerCase();

    switch (tx.transactionType) {
      case 'charge': {
        if (desc.includes('tax') || desc.includes('vat') || desc.includes('city tax')) {
          taxes += amount;
        } else if (tx.department === 'accommodation') {
          accommodationCharges += amount;
        } else if (tx.department === 'restaurant') {
          diningCharges += amount;
        } else if (tx.department === 'lounge') {
          loungeCharges += amount;
        } else {
          accommodationCharges += amount;
        }
        break;
      }

      case 'payment': {
        totalPayments += amount;
        break;
      }

      case 'discount': {
        discounts += amount;
        break;
      }

      case 'refund': {
        refunds += amount;
        break;
      }

      case 'adjustment': {
        adjustments += amount;
        break;
      }

      default:
        break;
    }
  }

  // Round individual buckets
  accommodationCharges = roundToCents(accommodationCharges);
  diningCharges = roundToCents(diningCharges);
  loungeCharges = roundToCents(loungeCharges);
  taxes = roundToCents(taxes);
  discounts = roundToCents(discounts);
  totalPayments = roundToCents(totalPayments);
  refunds = roundToCents(refunds);
  adjustments = roundToCents(adjustments);

  // Total gross charges
  const totalCharges = roundToCents(accommodationCharges + diningCharges + loungeCharges + taxes + adjustments);

  // Authoritative Outstanding Balance:
  // (Total Charges) - Discounts - Payments - Refunds
  const outstandingBalance = roundToCents(totalCharges - discounts - totalPayments - refunds);

  return {
    accommodationCharges,
    diningCharges,
    loungeCharges,
    taxes,
    discounts,
    totalCharges,
    totalPayments,
    refunds,
    outstandingBalance: Math.max(0, outstandingBalance),
  };
}

/**
 * Validates if a transaction should be posted to the folio.
 * Enforces the anti-double-counting rule: direct payment transactions at POS are rejected.
 */
export function isEligibleFolioCharge(order: { paymentMethod?: string; paymentStatus?: string }): boolean {
  if (order.paymentStatus === 'charged_to_room' || order.paymentMethod === 'charged_to_room') {
    return true;
  }
  return false;
}

/**
 * Calculates net balance applying discounts, payments, and refunds clamped to non-negative zero.
 */
export function calculateNetBalance(
  totalCharges: number,
  discounts: number,
  payments: number,
  refunds: number
): number {
  const balance = roundToCents(totalCharges - discounts - payments - refunds);
  return Math.max(0, balance);
}

/**
 * Aggregates departmental revenue totals across multiple folios.
 */
export function aggregateDepartmentRevenue(
  folios: Record<string, GuestFolio> | GuestFolio[]
): {
  accommodation: number;
  restaurant: number;
  lounge: number;
  taxes: number;
  totalCharges: number;
  totalPayments: number;
  totalDiscounts: number;
  totalRefunds: number;
  totalOutstanding: number;
} {
  const folioList = Array.isArray(folios) ? folios : Object.values(folios);

  let accommodation = 0;
  let restaurant = 0;
  let lounge = 0;
  let taxes = 0;
  let totalCharges = 0;
  let totalPayments = 0;
  let totalDiscounts = 0;
  let totalRefunds = 0;
  let totalOutstanding = 0;

  for (const folio of folioList) {
    const s = calculateFolioSummary(folio);
    accommodation += s.accommodationCharges;
    restaurant += s.diningCharges;
    lounge += s.loungeCharges;
    taxes += s.taxes;
    totalCharges += s.totalCharges;
    totalPayments += s.totalPayments;
    totalDiscounts += s.discounts;
    totalRefunds += s.refunds;
    totalOutstanding += s.outstandingBalance;
  }

  return {
    accommodation: roundToCents(accommodation),
    restaurant: roundToCents(restaurant),
    lounge: roundToCents(lounge),
    taxes: roundToCents(taxes),
    totalCharges: roundToCents(totalCharges),
    totalPayments: roundToCents(totalPayments),
    totalDiscounts: roundToCents(totalDiscounts),
    totalRefunds: roundToCents(totalRefunds),
    totalOutstanding: roundToCents(totalOutstanding),
  };
}

/**
 * Computes Average Daily Rate (ADR).
 * Formula: Accommodation Revenue / Number of Occupied Rooms.
 */
export function calculateADR(roomRevenue: number, occupiedRoomsCount: number): number {
  if (occupiedRoomsCount <= 0) return 0;
  return roundToCents(roomRevenue / occupiedRoomsCount);
}

/**
 * Computes Revenue Per Available Room (RevPAR).
 * Formula: Accommodation Revenue / Total Rooms Inventory.
 */
export function calculateRevPAR(roomRevenue: number, totalRoomsCount: number): number {
  if (totalRoomsCount <= 0) return 0;
  return roundToCents(roomRevenue / totalRoomsCount);
}

/**
 * Computes Occupancy Rate percentage.
 * Formula: (Occupied Rooms / Total Rooms) * 100.
 */
export function calculateOccupancyRate(occupiedRoomsCount: number, totalRoomsCount: number): number {
  if (totalRoomsCount <= 0) return 0;
  return roundToCents((occupiedRoomsCount / totalRoomsCount) * 100);
}

