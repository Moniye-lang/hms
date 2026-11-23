/**
 * Tier 3 Cross-Feature Pairwise Combinations Suite
 * Test Suite 03: Dining Orders & Folio Debit Integration
 * Features: F17 (Restaurant POS) / F23 (Guest Dining) <-> F26 (Unified Financial Ledger Engine)
 * Path: tests/e2e/tier3/t3_03_dining_folio_debit.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { FoodAndBeverageOrder, Stay } from '@/store/types';
import {
  resetTestStore,
  getStore,
  createTestReservation,
  checkInTestGuest,
  placeRestaurantOrder,
  findFolio,
  findOrder,
  findRoom,
} from '../helpers/testHarness';
import { assertFolioBalanceInvariant, assertNoDoubleCounting } from '../helpers/ledgerAsserts';

describe('Tier 3: T3-03 Dining Orders + Stay Folio Debit Integration', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('T3-03-1: Restaurant order with "charged_to_room" automatically posts debit transaction to guest stay folio', () => {
    const store = getStore();
    const room = findRoom('101')!;
    store.updateRoomStatus(room.id, 'AVAILABLE', 'CLEAN');

    const res = createTestReservation({ roomId: room.id, roomNumber: room.roomNumber });
    const { stay } = store.checkInGuest(res.id, room.id);

    const initialFolio = findFolio(stay.id);
    expect(initialFolio).toBeDefined();
    const initialTxCount = initialFolio!.transactions.length;

    // Place dining order charged to room ($85 Wagyu Ribeye)
    const order = placeRestaurantOrder(
      stay,
      [{ menuItemId: 'menu_wagyu_ribeye', name: 'Prime Wagyu Ribeye', quantity: 1, unitPrice: 85 }],
      'charged_to_room'
    );

    expect(order.id).toBeDefined();
    expect(order.total).toBe(93.5); // 85 + 8.50 (10% tax)
    expect(order.paymentMethod).toBe('charged_to_room');
    expect(order.paymentStatus).toBe('charged_to_room');

    // Verify folio received restaurant debit charge
    const updatedFolio = findFolio(stay.id);
    expect(updatedFolio?.transactions.length).toBe(initialTxCount + 1);

    const diningTx = updatedFolio?.transactions.find(
      (tx) => tx.referenceId === order.id || tx.description.includes(order.orderReference)
    );
    expect(diningTx).toBeDefined();
    expect(diningTx?.department).toBe('restaurant');
    expect(diningTx?.transactionType).toBe('charge');
    expect(diningTx?.amount).toBe(93.5);

    // Verify anti-double-counting and balance invariant
    assertNoDoubleCounting(stay.id, order.id, 'charged_to_room');
    const summary = assertFolioBalanceInvariant(stay.id);
    expect(summary.diningCharges).toBe(93.5);
  });

  it('T3-03-2: Anti-double-counting: Direct POS payments (credit card, cash) NEVER debit guest stay folio', () => {
    const store = getStore();
    const room = findRoom('101')!;
    store.updateRoomStatus(room.id, 'AVAILABLE', 'CLEAN');

    const res = createTestReservation({ roomId: room.id, roomNumber: room.roomNumber });
    const { stay } = store.checkInGuest(res.id, room.id);

    const initialSummary = assertFolioBalanceInvariant(stay.id);
    const initialFolio = findFolio(stay.id);
    const initialTxCount = initialFolio!.transactions.length;

    // Direct POS order paid via credit card at bistro register
    const directOrder = store.createOrder({
      orderReference: `ORD-POS-${Date.now().toString().slice(-4)}`,
      department: 'restaurant',
      guestId: stay.guestId,
      guestName: stay.guestName,
      roomNumber: stay.roomNumber,
      orderSource: 'staff_pos',
      destination: 'table',
      tableNumber: 'T-04',
      items: [
        {
          menuItemId: 'menu_caesar_salad',
          name: 'Paramount Caesar Salad',
          quantity: 2,
          unitPrice: 18,
          totalPrice: 36,
        },
      ],
      subtotal: 36,
      tax: 3.6,
      discount: 0,
      total: 39.6,
      paymentMethod: 'credit_card',
      paymentStatus: 'paid',
      status: 'pending',
      isInventoryDeducted: false,
    });

    expect(directOrder.paymentStatus).toBe('paid');

    // Invariant: Folio must not have changed at all
    const updatedFolio = findFolio(stay.id);
    expect(updatedFolio?.transactions.length).toBe(initialTxCount);
    assertNoDoubleCounting(stay.id, directOrder.id, 'credit_card');

    const updatedSummary = assertFolioBalanceInvariant(stay.id);
    expect(updatedSummary.outstandingBalance).toBe(initialSummary.outstandingBalance);
    expect(updatedSummary.diningCharges).toBe(0);
  });

  it('T3-03-3: Multiple room-charged dining orders accumulate correctly in folio without charge duplication', async () => {
    const store = getStore();
    const room = findRoom('101')!;
    store.updateRoomStatus(room.id, 'AVAILABLE', 'CLEAN');

    const res = createTestReservation({ roomId: room.id, roomNumber: room.roomNumber });
    const { stay } = store.checkInGuest(res.id, room.id);

    // Order 1: Lunch ($45 subtotal + $4.50 tax = $49.50)
    const lunchOrder = placeRestaurantOrder(
      stay,
      [{ menuItemId: 'menu_club_sandwich', name: 'Paramount Club Sandwich', quantity: 2, unitPrice: 22.5 }],
      'charged_to_room'
    );

    // Ensure distinct timestamp tick for sequential orders
    await new Promise((resolve) => setTimeout(resolve, 15));

    // Order 2: Dinner ($90 subtotal + $9.00 tax = $99.00)
    const dinnerOrder = placeRestaurantOrder(
      stay,
      [{ menuItemId: 'menu_salmon', name: 'Pan-Roasted Atlantic Salmon', quantity: 2, unitPrice: 45 }],
      'charged_to_room'
    );

    // Invariants:
    // 1. Both orders exist distinctly in folio
    assertNoDoubleCounting(stay.id, lunchOrder.id, 'charged_to_room');
    assertNoDoubleCounting(stay.id, dinnerOrder.id, 'charged_to_room');

    // 2. Folio dining charges equal sum of both orders
    const summary = assertFolioBalanceInvariant(stay.id);
    expect(summary.diningCharges).toBe(Math.round((lunchOrder.total + dinnerOrder.total) * 100) / 100);

    // 3. Outstanding balance reflects exact cumulative debt
    expect(summary.outstandingBalance).toBeGreaterThanOrEqual(lunchOrder.total + dinnerOrder.total);
  });

  it('T3-03-4: Dining order ledger adjustments preserve financial invariants and track audit trail', () => {
    const store = getStore();
    const room = findRoom('101')!;
    store.updateRoomStatus(room.id, 'AVAILABLE', 'CLEAN');

    const res = createTestReservation({ roomId: room.id, roomNumber: room.roomNumber });
    const { stay } = store.checkInGuest(res.id, room.id);

    // Place dining order for $50
    const order = placeRestaurantOrder(
      stay,
      [{ menuItemId: 'menu_dessert', name: 'Truffle Chocolate Ganache', quantity: 2, unitPrice: 25 }],
      'charged_to_room'
    );

    const summaryAfterOrder = assertFolioBalanceInvariant(stay.id);

    // Courtesy management dining discount ($15)
    store.postLedgerTransaction(stay.id, {
      stayId: stay.id,
      folioId: stay.folioId,
      department: 'restaurant',
      description: 'Management Dining Courtesy Courtesy Discount',
      amount: 15,
      transactionType: 'discount',
      paymentStatus: 'paid',
      referenceId: order.id,
    });

    // Invariant: summary.discounts is 15, outstanding balance decreased by 15
    const summaryAfterDiscount = assertFolioBalanceInvariant(stay.id);
    expect(summaryAfterDiscount.discounts).toBe(15);
    expect(summaryAfterDiscount.outstandingBalance).toBe(
      Math.round((summaryAfterOrder.outstandingBalance - 15) * 100) / 100
    );

    // Verify audit log captured LEDGER_TX_POSTED
    const auditLogs = getStore().auditLogs;
    const txLog = auditLogs.find(
      (log) => log.action === 'LEDGER_TX_POSTED' && log.details.includes('$15.00')
    );
    expect(txLog).toBeDefined();
  });
});
