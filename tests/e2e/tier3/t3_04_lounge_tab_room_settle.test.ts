/**
 * Tier 3 Cross-Feature Pairwise Combinations Suite
 * Test Suite 04: Lounge Tabs & Folio Settlement
 * Features: F19 (Lounge Open Tabs) <-> F26 (Unified Financial Ledger Engine)
 * Path: tests/e2e/tier3/t3_04_lounge_tab_room_settle.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { LoungeTab, FoodAndBeverageOrder, Stay } from '@/store/types';
import {
  resetTestStore,
  getStore,
  createTestReservation,
  checkInTestGuest,
  findFolio,
  findRoom,
  findLoungeTab,
} from '../helpers/testHarness';
import { assertFolioBalanceInvariant, assertNoDoubleCounting } from '../helpers/ledgerAsserts';

describe('Tier 3: T3-04 Lounge Open Tabs + Folio Settlement', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('T3-04-1: Lounge open tab accumulates multiple cocktail rounds and updates running total', () => {
    const store = getStore();
    const room = findRoom('201')!;
    store.updateRoomStatus(room.id, 'AVAILABLE', 'CLEAN');

    const res = createTestReservation({ roomId: room.id, roomNumber: room.roomNumber });
    const { stay } = store.checkInGuest(res.id, room.id);

    // Open lounge tab for VIP Booth V-01 linked to Room 201
    const tab = store.openLoungeTab('VIP Booth V-01', stay.guestId, stay.roomNumber);
    expect(tab.id).toBeDefined();
    expect(tab.status).toBe('open');
    expect(tab.totalAmount).toBe(0);
    expect(tab.orders.length).toBe(0);

    // Round 1: 2x Smoked Old Fashioned ($24 each = $48)
    const round1Order = store.createOrder({
      orderReference: `ORD-TAB-01`,
      department: 'lounge',
      guestId: stay.guestId,
      guestName: stay.guestName,
      roomNumber: stay.roomNumber,
      orderSource: 'staff_pos',
      destination: 'lounge_seat',
      items: [
        {
          menuItemId: 'menu_old_fashioned',
          name: 'Smoked Old Fashioned',
          quantity: 2,
          unitPrice: 24,
          totalPrice: 48,
        },
      ],
      subtotal: 48,
      tax: 0,
      discount: 0,
      total: 48,
      paymentMethod: 'cash',
      paymentStatus: 'pending',
      status: 'pending',
      isInventoryDeducted: false,
    });
    store.addOrderToTab(tab.id, round1Order);

    // Round 2: 2x Truffle Fries ($18 each = $36)
    const round2Order = store.createOrder({
      orderReference: `ORD-TAB-02`,
      department: 'lounge',
      guestId: stay.guestId,
      guestName: stay.guestName,
      roomNumber: stay.roomNumber,
      orderSource: 'staff_pos',
      destination: 'lounge_seat',
      items: [
        {
          menuItemId: 'menu_truffle_fries',
          name: 'Hand-Cut Truffle Fries',
          quantity: 2,
          unitPrice: 18,
          totalPrice: 36,
        },
      ],
      subtotal: 36,
      tax: 0,
      discount: 0,
      total: 36,
      paymentMethod: 'cash',
      paymentStatus: 'pending',
      status: 'pending',
      isInventoryDeducted: false,
    });
    store.addOrderToTab(tab.id, round2Order);

    // Invariant: Tab running total must be $84 ($48 + $36) with 2 orders
    const updatedTab = findLoungeTab(tab.id);
    expect(updatedTab?.totalAmount).toBe(84);
    expect(updatedTab?.orders.length).toBe(2);
    expect(updatedTab?.status).toBe('open');
  });

  it('T3-04-2: Settle lounge tab to room posts consolidated debit to guest folio and closes tab', () => {
    const store = getStore();
    const room = findRoom('201')!;
    store.updateRoomStatus(room.id, 'AVAILABLE', 'CLEAN');

    const res = createTestReservation({ roomId: room.id, roomNumber: room.roomNumber });
    const { stay } = store.checkInGuest(res.id, room.id);

    const initialSummary = assertFolioBalanceInvariant(stay.id);

    // Open and populate tab
    const tab = store.openLoungeTab('VIP Booth V-02', stay.guestId, stay.roomNumber);
    const order = store.createOrder({
      orderReference: `ORD-TAB-03`,
      department: 'lounge',
      guestId: stay.guestId,
      guestName: stay.guestName,
      roomNumber: stay.roomNumber,
      orderSource: 'staff_pos',
      destination: 'lounge_seat',
      items: [
        {
          menuItemId: 'menu_cocktail',
          name: 'Signature Royale Cocktail',
          quantity: 3,
          unitPrice: 28,
          totalPrice: 84,
        },
      ],
      subtotal: 84,
      tax: 0,
      discount: 0,
      total: 84,
      paymentMethod: 'cash',
      paymentStatus: 'pending',
      status: 'pending',
      isInventoryDeducted: false,
    });
    store.addOrderToTab(tab.id, order);

    // Settle tab charged to room
    store.settleLoungeTab(tab.id, 'charged_to_room');

    // Invariants:
    // 1. Tab status is 'settled' and closedAt is set
    const settledTab = findLoungeTab(tab.id);
    expect(settledTab?.status).toBe('settled');
    expect(settledTab?.closedAt).toBeDefined();
    expect(settledTab?.paymentMethod).toBe('charged_to_room');

    // 2. Folio contains exactly one lounge debit transaction for $84
    const folio = findFolio(stay.id);
    const loungeTx = folio?.transactions.find(
      (tx) => tx.referenceId === tab.id || tx.description.includes(tab.seatingLocation)
    );
    expect(loungeTx).toBeDefined();
    expect(loungeTx?.department).toBe('lounge');
    expect(loungeTx?.amount).toBe(84);

    // 3. Outstanding balance reflects the added $84
    const updatedSummary = assertFolioBalanceInvariant(stay.id);
    expect(updatedSummary.loungeCharges).toBe(84);
    expect(updatedSummary.outstandingBalance).toBe(
      Math.round((initialSummary.outstandingBalance + 84) * 100) / 100
    );
  });

  it('T3-04-3: Split tab settlement: Partial card payment at table + Remaining balance charged to room', () => {
    const store = getStore();
    const room = findRoom('109') || store.rooms[0];
    store.updateRoomStatus(room.id, 'AVAILABLE', 'CLEAN');

    const res = createTestReservation({ roomId: room.id, roomNumber: room.roomNumber });
    const { stay } = store.checkInGuest(res.id, room.id);

    const initialSummary = assertFolioBalanceInvariant(stay.id);

    // Open tab with total $249 (3 rounds of drinks/bites)
    const tab = store.openLoungeTab('Table L-04', stay.guestId, stay.roomNumber);
    const order = store.createOrder({
      orderReference: `ORD-SPLIT-01`,
      department: 'lounge',
      guestId: stay.guestId,
      guestName: stay.guestName,
      roomNumber: stay.roomNumber,
      orderSource: 'staff_pos',
      destination: 'lounge_seat',
      items: [
        {
          menuItemId: 'menu_champagne',
          name: 'Vintage Champagne & Bites',
          quantity: 1,
          unitPrice: 249,
          totalPrice: 249,
        },
      ],
      subtotal: 249,
      tax: 0,
      discount: 0,
      total: 249,
      paymentMethod: 'cash',
      paymentStatus: 'pending',
      status: 'pending',
      isInventoryDeducted: false,
    });
    store.addOrderToTab(tab.id, order);

    // Split settlement: Guest pays $100 via credit card at the lounge table;
    // remaining $149 is transferred and charged to Room 302 stay folio
    const partialCardPayment = 100;
    const remainingToFolio = 149; // 249 - 100

    // Record the room charge portion to stay folio
    store.postLedgerTransaction(stay.id, {
      stayId: stay.id,
      folioId: stay.folioId,
      department: 'lounge',
      description: `Lounge Tab Split Charge: Table L-04 (Remaining Balance after $100 card)`,
      amount: remainingToFolio,
      transactionType: 'charge',
      paymentMethod: 'charged_to_room',
      paymentStatus: 'charged_to_room',
      referenceId: tab.id,
    });

    // Close the tab
    store.settleLoungeTab(tab.id, 'credit_card');

    // Invariants:
    // 1. Folio receives strictly $149 (NOT the gross $249)
    const updatedSummary = assertFolioBalanceInvariant(stay.id);
    expect(updatedSummary.loungeCharges).toBe(remainingToFolio);
    expect(updatedSummary.outstandingBalance).toBe(
      Math.round((initialSummary.outstandingBalance + remainingToFolio) * 100) / 100
    );

    // 2. Anti-double-counting: the $100 card payment never touched the guest stay folio
    const folio = findFolio(stay.id);
    const cardPaymentsOnFolio = folio?.transactions.filter(
      (tx) => tx.paymentMethod === 'credit_card' && tx.amount === partialCardPayment
    );
    expect(cardPaymentsOnFolio?.length).toBe(0);
  });

  it('T3-04-4: Non-resident walk-in tab settled via cash or credit card NEVER posts charges to hotel folios', () => {
    const store = getStore();

    // Check baseline folios across all active stays
    const baselineFolios = { ...getStore().folios };

    // Walk-in patron sits at Bar Stool B-03 (no guestId, no roomNumber)
    const walkinTab = store.openLoungeTab('Bar Stool B-03');
    expect(walkinTab.guestId).toBeUndefined();
    expect(walkinTab.roomNumber).toBeUndefined();

    const walkinOrder = store.createOrder({
      orderReference: `ORD-WALKIN-BAR`,
      department: 'lounge',
      guestName: 'Non-Resident Walk-in',
      orderSource: 'walk_in',
      destination: 'lounge_seat',
      items: [
        {
          menuItemId: 'menu_negroni',
          name: 'Paramount Reserve Negroni',
          quantity: 2,
          unitPrice: 22,
          totalPrice: 44,
        },
      ],
      subtotal: 44,
      tax: 0,
      discount: 0,
      total: 44,
      paymentMethod: 'cash',
      paymentStatus: 'paid',
      status: 'pending',
      isInventoryDeducted: false,
    });
    store.addOrderToTab(walkinTab.id, walkinOrder);

    // Settle walkin tab via cash
    store.settleLoungeTab(walkinTab.id, 'cash');

    const closedTab = findLoungeTab(walkinTab.id);
    expect(closedTab?.status).toBe('settled');
    expect(closedTab?.paymentMethod).toBe('cash');

    // Invariant: Zero guest stay folios have been touched or modified
    const currentFolios = getStore().folios;
    Object.keys(baselineFolios).forEach((stayId) => {
      const beforeCount = baselineFolios[stayId].transactions.length;
      const afterCount = currentFolios[stayId]?.transactions.length || 0;
      expect(afterCount).toBe(beforeCount);
    });

    // Verify audit logs record tab lifecycle
    const auditLogs = getStore().auditLogs;
    const openedLog = auditLogs.find((l) => l.action === 'LOUNGE_TAB_OPENED' && l.targetId === walkinTab.id);
    const settledLog = auditLogs.find((l) => l.action === 'LOUNGE_TAB_SETTLED' && l.targetId === walkinTab.id);
    expect(openedLog).toBeDefined();
    expect(settledLog).toBeDefined();
  });
});
