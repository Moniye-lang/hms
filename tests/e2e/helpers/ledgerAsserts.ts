/**
 * Financial Ledger Invariant Assertions
 * Path: tests/e2e/helpers/ledgerAsserts.ts
 */
import { expect } from 'vitest';
import type { FolioFinancialSummary, LedgerTransaction, PaymentMethod } from '@/store/types';
import { roundToCents, calculateFolioSummary } from '@/lib/ledgerCalculations';
import { findFolio } from './testHarness';

/**
 * Asserts the authoritative financial invariant:
 * Outstanding Balance = (Accommodation + Dining + Lounge + Taxes + Adjustments) - Discounts - Payments - Refunds
 * and asserts non-negativity and zero double-counting.
 */
export function assertFolioBalanceInvariant(stayId: string): FolioFinancialSummary {
  const folio = findFolio(stayId);
  expect(folio, `Folio for stay ${stayId} must exist`).toBeDefined();
  if (!folio) throw new Error(`Folio for stay ${stayId} not found`);

  const summary = calculateFolioSummary(folio);

  // Recompute from raw transactions
  let rawCharges = 0;
  let rawPayments = 0;
  let rawDiscounts = 0;
  let rawRefunds = 0;

  for (const tx of folio.transactions) {
    const amt = Number(tx.amount) || 0;
    if (tx.transactionType === 'charge' || tx.transactionType === 'adjustment') {
      rawCharges += amt;
    } else if (tx.transactionType === 'payment') {
      rawPayments += amt;
    } else if (tx.transactionType === 'discount') {
      rawDiscounts += amt;
    } else if (tx.transactionType === 'refund') {
      rawRefunds += amt;
    }
  }

  rawCharges = roundToCents(rawCharges);
  rawPayments = roundToCents(rawPayments);
  rawDiscounts = roundToCents(rawDiscounts);
  rawRefunds = roundToCents(rawRefunds);

  const expectedBalance = roundToCents(Math.max(0, rawCharges - rawDiscounts - rawPayments - rawRefunds));

  expect(summary.totalCharges, 'Summary totalCharges must match raw charges').toBe(rawCharges);
  expect(summary.totalPayments, 'Summary totalPayments must match raw payments').toBe(rawPayments);
  expect(summary.discounts, 'Summary discounts must match raw discounts').toBe(rawDiscounts);
  expect(summary.refunds, 'Summary refunds must match raw refunds').toBe(rawRefunds);
  expect(summary.outstandingBalance, 'Outstanding balance must match net formula').toBe(expectedBalance);
  expect(summary.outstandingBalance, 'Outstanding balance cannot be negative').toBeGreaterThanOrEqual(0);

  return summary;
}

/**
 * Enforces the Anti-Double-Counting Protocol:
 * 1. If an order was paid directly at POS/venue (cash/card/online), it must NEVER appear on the guest folio.
 * 2. If an order was charged to the room, it must appear EXACTLY ONCE on the guest folio.
 */
export function assertNoDoubleCounting(
  stayId: string,
  orderId: string,
  paymentMethod: PaymentMethod
): void {
  const folio = findFolio(stayId);
  expect(folio, `Folio for stay ${stayId} must exist`).toBeDefined();
  if (!folio) return;

  const matchingTransactions = folio.transactions.filter(
    (tx) => tx.referenceId === orderId || tx.description.includes(orderId)
  );

  if (paymentMethod !== 'charged_to_room') {
    expect(
      matchingTransactions.length,
      `Direct POS payment (${paymentMethod}) must NEVER be debited to guest folio`
    ).toBe(0);
  } else {
    expect(
      matchingTransactions.length,
      `Room-charged order ${orderId} must post to guest folio EXACTLY ONCE`
    ).toBe(1);
    expect(matchingTransactions[0].transactionType).toBe('charge');
  }
}

/**
 * Asserts that a folio is fully settled (zero remaining balance, status settled or closed).
 */
export function assertFolioSettled(stayId: string): void {
  const folio = findFolio(stayId);
  expect(folio, `Folio for stay ${stayId} must exist`).toBeDefined();
  if (!folio) return;

  expect(['settled', 'closed'], `Folio status must be settled or closed`).toContain(folio.status);
  const summary = assertFolioBalanceInvariant(stayId);
  expect(summary.outstandingBalance, `Settled folio must have zero outstanding balance`).toBe(0);
}

/**
 * Asserts that a payment transaction of specific amount was posted to the folio.
 */
export function assertPaymentRecorded(
  stayId: string,
  expectedAmount: number,
  method?: PaymentMethod
): LedgerTransaction {
  const folio = findFolio(stayId);
  expect(folio).toBeDefined();

  const payment = folio?.transactions.find(
    (tx) =>
      tx.transactionType === 'payment' &&
      Math.abs(tx.amount - expectedAmount) < 0.001 &&
      (!method || tx.paymentMethod === method)
  );

  expect(payment, `Payment of $${expectedAmount} must be recorded in folio`).toBeDefined();
  return payment!;
}
