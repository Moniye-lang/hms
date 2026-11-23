/**
 * Tier 4 - Scenario 12: Bistro Walk-In Cash POS (Zero Folio Bleed)
 * Path: tests/e2e/tier4/scenario_12_walkin_pos_zero_folio_bleed.test.ts
 *
 * Description from TEST_INFRA.md:
 * Non-hotel walk-in guest dines at restaurant -> Pays cash at POS ->
 * Restaurant revenue increments -> No active guest folios are touched.
 * Features: F17, F26
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { FoodAndBeverageOrder } from '@/store/types';
import {
  resetTestStore,
  getStore,
  findOrder,
} from '../helpers/testHarness';
import {
  assertFolioBalanceInvariant,
} from '../helpers/ledgerAsserts';

describe('Tier 4 - Scenario 12: Bistro Walk-In Cash POS (Zero Folio Bleed)', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('should process non-hotel walk-in restaurant cash order with strict zero folio bleed across all active stays', () => {
    const store = getStore();

    // 1. Snapshot all active stay folios and their balances before the walk-in order
    const initialFolioSnapshots: Record<string, { totalCharges: number; outstandingBalance: number; txCount: number }> = {};
    const { activeStays, folios } = store;

    for (const stay of activeStays) {
      if (folios[stay.id]) {
        const summary = assertFolioBalanceInvariant(stay.id);
        initialFolioSnapshots[stay.id] = {
          totalCharges: summary.totalCharges,
          outstandingBalance: summary.outstandingBalance,
          txCount: folios[stay.id].transactions.length,
        };
      }
    }

    // 2. Non-hotel walk-in patron arrives at the Bistro (Table 7)
    // Order: Pan-Seared Hokkaido Scallops (2x $28 = $56) + Chilean Sea Bass ($58)
    // Subtotal: $114.00, Tax (10%): $11.40, Total: $125.40
    store.setRole('restaurant_staff');

    const walkInOrderData: Omit<FoodAndBeverageOrder, 'id' | 'createdAt' | 'updatedAt'> = {
      orderReference: 'ORD-BISTRO-WALKIN-01',
      department: 'restaurant',
      guestName: 'Non-Hotel Walk-In Patron',
      tableNumber: 'Table 7',
      orderSource: 'staff_pos',
      destination: 'table',
      items: [
        { menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 2, unitPrice: 28, totalPrice: 56 },
        { menuItemId: 'rest-006', name: 'Chilean Sea Bass en Papillote', quantity: 1, unitPrice: 58, totalPrice: 58 },
      ],
      subtotal: 114,
      tax: 11.4,
      discount: 0,
      total: 125.4,
      paymentMethod: 'cash',
      paymentStatus: 'paid', // Paid immediately in cash at POS register
      status: 'pending',
      isInventoryDeducted: false,
    };

    const createdOrder = store.createOrder(walkInOrderData);
    expect(createdOrder.id).toBeDefined();
    expect(createdOrder.paymentMethod).toBe('cash');
    expect(createdOrder.paymentStatus).toBe('paid');

    // Kitchen completes the order
    store.updateOrderStatus(createdOrder.id, 'restaurant', 'delivered');

    const liveOrder = findOrder(createdOrder.id, 'restaurant');
    expect(liveOrder?.status).toBe('delivered');
    expect(liveOrder?.isInventoryDeducted).toBe(true);

    // 3. ZERO FOLIO BLEED INVARIANT ASSERTION:
    // Verify that absolutely NO active guest stay folios have been touched, modified, or debited.
    const updatedStore = getStore();

    for (const stay of activeStays) {
      if (initialFolioSnapshots[stay.id]) {
        const currentFolio = updatedStore.folios[stay.id];
        const initial = initialFolioSnapshots[stay.id];

        // Ensure transaction count is unchanged
        expect(
          currentFolio.transactions.length,
          `Stay ${stay.id} folio transaction count must not change`
        ).toBe(initial.txCount);

        // Ensure no transaction in the folio references the walk-in order
        const bleedTx = currentFolio.transactions.find(
          (tx) => tx.referenceId === createdOrder.id || tx.description.includes(createdOrder.orderReference)
        );
        expect(bleedTx, `Folio for stay ${stay.id} must not contain walk-in order bleed`).toBeUndefined();

        // Ensure financial balance is identical
        const summary = assertFolioBalanceInvariant(stay.id);
        expect(summary.totalCharges, `Stay ${stay.id} total charges must remain identical`).toBe(initial.totalCharges);
        expect(summary.outstandingBalance, `Stay ${stay.id} balance must remain identical`).toBe(initial.outstandingBalance);
      }
    }

    // 4. Departmental Restaurant Revenue Verification:
    // All restaurant orders marked 'paid' contribute to restaurant revenue
    const allPaidRestaurantOrders = updatedStore.restaurantOrders.filter(
      (o) => o.paymentStatus === 'paid' && o.paymentMethod === 'cash'
    );
    const walkInContributed = allPaidRestaurantOrders.some((o) => o.id === createdOrder.id);
    expect(walkInContributed, 'Walk-in cash order must be recorded in restaurant paid cash orders').toBe(true);

    // 5. Audit Log Verification:
    // Order creation and status changes logged with restaurant department attribution
    const orderAudit = updatedStore.auditLogs.find(
      (a) => a.action === 'ORDER_CREATED' && a.targetId === createdOrder.id
    );
    expect(orderAudit).toBeDefined();
    expect(orderAudit?.department).toBe('restaurant');
    expect(orderAudit?.details).toContain('ORD-BISTRO-WALKIN-01');
  });
});
