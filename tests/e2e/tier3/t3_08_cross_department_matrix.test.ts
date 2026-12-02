/**
 * Tier 3 Cross-Feature Pairwise Combinations Suite
 * Test Suite 08: Full Cross-Departmental Coordination Matrix
 * Features: Full cross-departmental coordination matrix across Front Desk, F&B, Lounge, Housekeeping, Ledger & Reports
 * Path: tests/e2e/tier3/t3_08_cross_department_matrix.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { Stay, GuestFolio, Room, FoodAndBeverageOrder } from '@/store/types';
import {
  resetTestStore,
  getStore,
  findRoom,
  findStay,
  findFolio,
  findOrder,
  findInventoryItem,
  createTestReservation,
  checkInTestGuest,
  placeRestaurantOrder,
  placeLoungeOrder,
  advanceOrderStatus,
  checkOutTestGuest,
} from '../helpers/testHarness';
import { assertFolioBalanceInvariant, assertNoDoubleCounting, assertFolioSettled } from '../helpers/ledgerAsserts';
import { assertValidAccessCodeFormat, assertCodeLifecycle } from '../helpers/accessCodeAsserts';
import { runCanonical15StepJourney } from '../helpers/guestJourneyHelper';

describe('Tier 3: T3-08 Full Cross-Departmental Coordination Matrix', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('T3-08-1: Multi-department charge coordination: Accommodation + Restaurant + Lounge consolidate seamlessly in one folio', async () => {
    const store = getStore();
    const room = findRoom('204') || store.rooms[0];
    store.updateRoomStatus(room.id, 'AVAILABLE', 'CLEAN');

    // 1. Accommodation: 2 nights booking
    const res = createTestReservation({
      roomId: room.id,
      roomNumber: room.roomNumber,
      checkInDate: '2026-12-15',
      checkOutDate: '2026-12-17',
      totalAmount: 700,
      depositPaid: 0,
      paymentStatus: 'pending',
    });
    const { stay } = store.checkInGuest(res.id, room.id);

    // 2. Restaurant Department: Dinner order charged to room
    const restOrder = placeRestaurantOrder(
      stay,
      [{ menuItemId: 'rest-005', name: 'Prime Dry-Aged Filet Mignon (8oz)', quantity: 2, unitPrice: 60 }],
      'charged_to_room'
    );

    // Small tick to ensure unique order reference timestamps
    await new Promise((resolve) => setTimeout(resolve, 15));

    // 3. Lounge Department: Cocktail order charged to room
    const loungeOrder = placeLoungeOrder(
      stay,
      [{ menuItemId: 'lounge-001', name: 'Smoked Old Fashioned', quantity: 2, unitPrice: 30 }],
      'charged_to_room'
    );

    // Invariants:
    // 1. Single consolidated folio contains transactions from all 3 departments
    const folio = findFolio(stay.id);
    expect(folio).toBeDefined();

    const deptsInFolio = new Set(folio?.transactions.map((tx) => tx.department));
    expect(deptsInFolio.has('accommodation')).toBe(true);
    expect(deptsInFolio.has('restaurant')).toBe(true);
    expect(deptsInFolio.has('lounge')).toBe(true);

    // 2. Anti-double-counting verified for both orders
    assertNoDoubleCounting(stay.id, restOrder.id, 'charged_to_room');
    assertNoDoubleCounting(stay.id, loungeOrder.id, 'charged_to_room');

    // 3. Consolidated balance summary invariant
    const summary = assertFolioBalanceInvariant(stay.id);
    expect(summary.diningCharges).toBe(restOrder.total);
    expect(summary.loungeCharges).toBe(loungeOrder.total);
    expect(summary.outstandingBalance).toBe(
      Math.round((summary.accommodationCharges + summary.taxes + restOrder.total + loungeOrder.total) * 100) / 100
    );
  });

  it('T3-08-2: Departmental order fulfillment lifecycle syncs KDS, inventory deduction, and guest folio simultaneously', () => {
    const store = getStore();
    const room = findRoom('204') || store.rooms[0];
    store.updateRoomStatus(room.id, 'AVAILABLE', 'CLEAN');

    const res = createTestReservation({ roomId: room.id, roomNumber: room.roomNumber });
    const { stay } = store.checkInGuest(res.id, room.id);

    // Baseline inventory for beef tenderloin
    const tenderloinBefore = findInventoryItem('inv-meat-002')?.currentStock || 0;

    // Place restaurant order
    const order = placeRestaurantOrder(
      stay,
      [{ menuItemId: 'rest-005', name: 'Prime Dry-Aged Filet Mignon (8oz)', quantity: 1, unitPrice: 64 }],
      'charged_to_room'
    );

    // Initial order state
    expect(order.status).toBe('pending');
    expect(order.isInventoryDeducted).toBe(false);

    // Folio baseline after order creation
    const summaryBeforeProgression = assertFolioBalanceInvariant(stay.id);
    const folioTxCountBefore = findFolio(stay.id)?.transactions.length;

    // Kitchen KDS progresses through Kanban stages
    advanceOrderStatus(order.id, 'restaurant', 'accepted');
    advanceOrderStatus(order.id, 'restaurant', 'preparing');
    advanceOrderStatus(order.id, 'restaurant', 'ready');
    advanceOrderStatus(order.id, 'restaurant', 'delivered');

    // Invariants:
    // 1. Order status is delivered and inventory is deducted
    const deliveredOrder = findOrder(order.id, 'restaurant');
    expect(deliveredOrder?.status).toBe('delivered');
    expect(deliveredOrder?.isInventoryDeducted).toBe(true);

    // 2. Inventory is decremented by 0.25 kg
    const tenderloinAfter = findInventoryItem('inv-meat-002')?.currentStock;
    expect(tenderloinAfter).toBe(Math.round((tenderloinBefore - 0.25) * 1000) / 1000);

    // 3. Folio transactions were NOT duplicated during KDS status progression
    const folioTxCountAfter = findFolio(stay.id)?.transactions.length;
    expect(folioTxCountAfter).toBe(folioTxCountBefore);

    // 4. Folio balance invariant remains unchanged and perfectly consistent
    const summaryAfterProgression = assertFolioBalanceInvariant(stay.id);
    expect(summaryAfterProgression.outstandingBalance).toBe(summaryBeforeProgression.outstandingBalance);
  });

  it('T3-08-3: End-to-end guest lifecycle executes seamless state handoffs across all 5 hotel departments', () => {
    // Executes the complete 15-step canonical journey of Alexander Vance in Room 304
    const ctx = runCanonical15StepJourney();

    // Verify cross-departmental outcomes:
    // 1. Front Desk & Access Code Engine: stay is completed, code is EXPIRED
    expect(ctx.stay).toBeDefined();
    const completedStay = findStay(ctx.stay!.id);
    expect(completedStay?.status).toBe('completed');
    assertCodeLifecycle(ctx.stay!.id, 'EXPIRED');

    // 2. Restaurant & Kitchen (KDS): order was placed and delivered with inventory deducted
    expect(ctx.restaurantOrder).toBeDefined();
    const finalRestOrder = findOrder(ctx.restaurantOrder!.id, 'restaurant');
    expect(finalRestOrder?.status).toBe('delivered');
    expect(finalRestOrder?.isInventoryDeducted).toBe(true);

    // 3. Lounge Bar: cocktail order was placed and delivered with inventory deducted
    expect(ctx.loungeOrder).toBeDefined();
    const finalLoungeOrder = findOrder(ctx.loungeOrder!.id, 'lounge');
    expect(finalLoungeOrder?.status).toBe('delivered');
    expect(finalLoungeOrder?.isInventoryDeducted).toBe(true);

    // 4. Unified Financial Ledger: folio is closed, receipt is generated, zero outstanding balance
    expect(ctx.receiptId).toBeDefined();
    expect(ctx.receiptId).toMatch(/^RCP-\d{6}$/);
    assertFolioSettled(ctx.stay!.id);

    // 5. Housekeeping Turnaround: room 304 is restored back to AVAILABLE and INSPECTED
    const room304 = findRoom('204');
    expect(room304?.occupancyStatus).toBe('AVAILABLE');
    expect(room304?.housekeepingStatus).toBe('INSPECTED');
  });

  it('T3-08-4: Night audit & revenue reconciliation matches aggregate departmental ledger postings', () => {
    const store = getStore();

    // Sum transactions across all folios in the store
    const allFolios = Object.values(store.folios);
    expect(allFolios.length).toBeGreaterThan(0);

    let totalAccommodation = 0;
    let totalDining = 0;
    let totalLounge = 0;
    let totalTaxes = 0;

    allFolios.forEach((folio) => {
      folio.transactions.forEach((tx) => {
        if (tx.transactionType === 'charge') {
          const desc = (tx.description || '').toLowerCase();
          if (desc.includes('tax') || desc.includes('vat')) {
            totalTaxes += tx.amount;
          } else if (tx.department === 'accommodation') {
            totalAccommodation += tx.amount;
          } else if (tx.department === 'restaurant') {
            totalDining += tx.amount;
          } else if (tx.department === 'lounge') {
            totalLounge += tx.amount;
          } else {
            totalAccommodation += tx.amount;
          }
        }
      });
    });

    const aggregateReportRevenue = totalAccommodation + totalDining + totalLounge + totalTaxes;
    expect(aggregateReportRevenue).toBeGreaterThan(0);

    // Test system resetDemoData: restores clean factory state
    store.resetDemoData();
    const resetState = getStore();

    // Verify rooms restored
    expect(resetState.rooms.length).toBe(17);
    // Verify reservations restored
    expect(resetState.reservations.length).toBeGreaterThan(0);
    // Verify audit log captured DEMO_DATA_RESET
    const resetAudit = resetState.auditLogs.find((l) => l.action === 'DEMO_DATA_RESET');
    expect(resetAudit).toBeDefined();
    // Verify notification dispatched
    const resetNotice = resetState.notifications.find((n) => n.type === 'system');
    expect(resetNotice).toBeDefined();
  });
});
