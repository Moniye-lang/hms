/**
 * Tier 4 - Scenario 05: VIP Lounge Tab & Split Room Settlement
 * Path: tests/e2e/tier4/scenario_05_vip_lounge_tab_settlement.test.ts
 *
 * Description from TEST_INFRA.md:
 * VIP Booth V-01 opens tab -> 3 rounds of cocktails/bites ($249) ->
 * Partial payment $100 card at table; $149 charged to Room 302 ->
 * Folio receives exactly $149 debit; zero double-counting.
 * Features: F18, F19, F26, F27
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { FoodAndBeverageOrder } from '@/store/types';
import { useHotelStore } from '@/store';
import {
  resetTestStore,
  getStore,
  findRoom,
  findStay,
  findFolio,
  findLoungeTab,
} from '../helpers/testHarness';
import {
  assertFolioBalanceInvariant,
  assertNoDoubleCounting,
} from '../helpers/ledgerAsserts';

describe('Tier 4 - Scenario 05: VIP Lounge Tab & Split Room Settlement', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('should manage VIP lounge tab, process split payment ($100 card at table, $149 room charge), and prevent double-counting', () => {
    const store = getStore();

    // 1. Locate active stay for Eleanor Sterling in Room 302 (from seed data)
    let stay302 = findStay('guest-002');
    if (!stay302) {
      stay302 = getStore().activeStays.find((s) => s.roomNumber === '302');
    }
    expect(stay302, 'Active stay for Room 302 must exist').toBeDefined();

    // Ensure folio for stay302 is initialized with accommodation charge
    if (!getStore().folios[stay302!.id]) {
      store.postLedgerTransaction(stay302!.id, {
        stayId: stay302!.id,
        folioId: stay302!.folioId,
        department: 'accommodation',
        description: 'Accommodation Room 302 (4 Nights @ $540.00/night)',
        amount: 2160,
        transactionType: 'charge',
        paymentStatus: 'charged_to_room',
      });
    }

    // Snapshot pre-lounge balance of Room 302
    const preSummary = assertFolioBalanceInvariant(stay302!.id);
    const preOutstanding = preSummary.outstandingBalance;

    // 2. Lounge Manager / Staff opens tab for VIP Booth V-01 associated with Room 302
    store.setRole('lounge_manager');
    const tab = store.openLoungeTab('VIP Booth V-01', stay302!.guestId, '302');

    expect(tab.id).toBeDefined();
    expect(tab.status).toBe('open');
    expect(tab.seatingLocation).toBe('VIP Booth V-01');
    expect(tab.roomNumber).toBe('302');

    // 3. Round 1: Signature Cocktails ($84)
    // 2x Smoked Cherry Old Fashioned ($28 each) + 1x Royal Champagne Cocktail ($28) = $84
    const round1Order: Omit<FoodAndBeverageOrder, 'id' | 'createdAt' | 'updatedAt'> = {
      orderReference: 'ORD-VIP-R1',
      department: 'lounge',
      guestId: stay302!.guestId,
      guestName: stay302!.guestName,
      roomNumber: '302',
      orderSource: 'staff_pos',
      destination: 'lounge_seat',
      items: [
        { menuItemId: 'lng-001', name: 'Smoked Cherry Wood Old Fashioned', quantity: 2, unitPrice: 28, totalPrice: 56 },
        { menuItemId: 'lng-002', name: 'The Paramount Grand Champagne Cocktail', quantity: 1, unitPrice: 28, totalPrice: 28 },
      ],
      subtotal: 84,
      tax: 0,
      discount: 0,
      total: 84,
      paymentMethod: 'credit_card', // On-tab orders are not room-charged until tab settlement
      paymentStatus: 'pending',
      status: 'delivered',
      isInventoryDeducted: true,
    };
    const order1 = store.createOrder(round1Order);
    store.addOrderToTab(tab.id, order1);

    // 4. Round 2: Small Plates & Bites ($85)
    // 1x Truffle Fries ($25) + 2x Wagyu Sliders ($30 each = $60) = $85
    const round2Order: Omit<FoodAndBeverageOrder, 'id' | 'createdAt' | 'updatedAt'> = {
      orderReference: 'ORD-VIP-R2',
      department: 'lounge',
      guestId: stay302!.guestId,
      guestName: stay302!.guestName,
      roomNumber: '302',
      orderSource: 'staff_pos',
      destination: 'lounge_seat',
      items: [
        { menuItemId: 'lng-010', name: 'Parmesan Herb Truffle Frites', quantity: 1, unitPrice: 25, totalPrice: 25 },
        { menuItemId: 'lng-011', name: 'Wagyu Beef Sliders Trio', quantity: 2, unitPrice: 30, totalPrice: 60 },
      ],
      subtotal: 85,
      tax: 0,
      discount: 0,
      total: 85,
      paymentMethod: 'credit_card',
      paymentStatus: 'pending',
      status: 'delivered',
      isInventoryDeducted: true,
    };
    const order2 = store.createOrder(round2Order);
    store.addOrderToTab(tab.id, order2);

    // 5. Round 3: Digestifs & Wine ($80)
    // 2x Japanese Whisky Highball ($26 each = $52) + 1x Vintage Port ($28) = $80
    const round3Order: Omit<FoodAndBeverageOrder, 'id' | 'createdAt' | 'updatedAt'> = {
      orderReference: 'ORD-VIP-R3',
      department: 'lounge',
      guestId: stay302!.guestId,
      guestName: stay302!.guestName,
      roomNumber: '302',
      orderSource: 'staff_pos',
      destination: 'lounge_seat',
      items: [
        { menuItemId: 'lng-003', name: 'Hibiki Japanese Highball', quantity: 2, unitPrice: 26, totalPrice: 52 },
        { menuItemId: 'lng-005', name: 'Taylor Fladgate 20-Year Tawny Port', quantity: 1, unitPrice: 28, totalPrice: 28 },
      ],
      subtotal: 80,
      tax: 0,
      discount: 0,
      total: 80,
      paymentMethod: 'credit_card',
      paymentStatus: 'pending',
      status: 'delivered',
      isInventoryDeducted: true,
    };
    const order3 = store.createOrder(round3Order);
    store.addOrderToTab(tab.id, order3);

    // Tab total amount is $84 + $85 + $80 = $249
    const updatedTab = findLoungeTab(tab.id);
    expect(updatedTab?.totalAmount).toBe(249);
    expect(updatedTab?.orders.length).toBe(3);

    // 6. Split Settlement:
    // A) Guest pays $100 immediately at the lounge table via credit card terminal
    const directCardPaymentAmount = 100;
    const roomChargeAmount = 149; // 249 - 100

    // Record the direct POS card payment for the lounge tab
    // (This transaction is a direct venue settlement and must NEVER touch the guest stay folio)
    store.recordAudit({
      userId: 'staff-006',
      userName: 'Lounge POS Register',
      role: 'lounge_manager',
      action: 'POS_DIRECT_PAYMENT',
      department: 'lounge',
      details: `Received partial payment of $${directCardPaymentAmount}.00 via credit card at table for Tab ${tab.id}`,
      targetId: tab.id,
    });

    // B) Charge the remaining balance ($149) to Room 302
    // Adjust tab to the remaining $149 to settle to room
    useHotelStore.setState((s) => ({
      loungeTabs: s.loungeTabs.map((t) =>
        t.id === tab.id ? { ...t, totalAmount: roomChargeAmount } : t
      ),
    }));

    store.settleLoungeTab(tab.id, 'charged_to_room');

    const settledTab = findLoungeTab(tab.id);
    expect(settledTab?.status).toBe('settled');

    // 7. Verify Invariants on Room 302's Folio:
    // The room folio must receive EXACTLY $149 debit from this tab
    const postSummary = assertFolioBalanceInvariant(stay302!.id);
    expect(postSummary.outstandingBalance).toBe(Math.round((preOutstanding + roomChargeAmount) * 100) / 100);

    // The $100 card payment must NEVER be charged to the stay folio (anti-double-counting)
    const folio302 = findFolio(stay302!.id);
    const tabCharges = folio302!.transactions.filter((tx) => tx.referenceId === tab.id);
    expect(tabCharges.length).toBe(1);
    expect(tabCharges[0].amount).toBe(149);
    expect(tabCharges[0].department).toBe('lounge');

    // Confirm no transaction exists on the folio with the $100 direct card amount
    const directCardBleed = folio302!.transactions.some(
      (tx) => tx.amount === directCardPaymentAmount && tx.paymentMethod === 'credit_card' && tx.description.includes(tab.id)
    );
    expect(directCardBleed, 'Direct $100 card payment must not bleed into room folio').toBe(false);
  });
});
