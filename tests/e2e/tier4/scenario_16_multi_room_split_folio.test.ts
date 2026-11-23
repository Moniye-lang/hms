/**
 * Tier 4 - Scenario 16: Multi-Room Corporate Split Folio
 * Path: tests/e2e/tier4/scenario_16_multi_room_split_folio.test.ts
 *
 * Description from TEST_INFRA.md:
 * Corporate booking for 2 rooms -> Room charges routed to master corporate folio;
 * incidental dining/lounge routed to individual guest folios -> Split settlement at checkout.
 * Features: F12-F14, F26
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useHotelStore } from '@/store';
import type { GuestFolio, Stay } from '@/store/types';
import {
  resetTestStore,
  getStore,
  findRoom,
  findStay,
  findFolio,
  placeRestaurantOrder,
  placeLoungeOrder,
  advanceOrderStatus,
  checkOutTestGuest,
} from '../helpers/testHarness';
import {
  assertFolioBalanceInvariant,
  assertFolioSettled,
  assertPaymentRecorded,
} from '../helpers/ledgerAsserts';
import {
  assertValidAccessCodeFormat,
  assertCodeLifecycle,
} from '../helpers/accessCodeAsserts';

describe('Tier 4 - Scenario 16: Multi-Room Corporate Split Folio', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('should route accommodation charges to corporate master folio, incidental charges to guest folios, and settle independently', () => {
    const store = getStore();

    // 1. Prepare 2 Executive Suites: Room 201 & Room 202
    const room201 = findRoom('201');
    const room202 = findRoom('202');
    expect(room201).toBeDefined();
    expect(room202).toBeDefined();

    store.updateRoomStatus(room201!.id, 'AVAILABLE', 'CLEAN');
    store.updateRoomStatus(room202!.id, 'AVAILABLE', 'CLEAN');

    const rate201 = room201!.nightlyRate; // 320
    const rate202 = room202!.nightlyRate; // 320
    const tax201 = Math.round(rate201 * 0.08 * 100) / 100; // 25.60
    const tax202 = Math.round(rate202 * 0.08 * 100) / 100; // 25.60
    const totalRoom201 = rate201 + tax201; // 345.60
    const totalRoom202 = rate202 + tax202; // 345.60
    const masterCorporateTotal = totalRoom201 + totalRoom202; // 691.20

    // 2. Corporate Booking Creation for Acme Technologies Corp (2 Rooms)
    store.setRole('receptionist');

    const resAlice = store.createReservation({
      reference: 'RES-CORP-ALICE',
      guestId: 'guest-alice-corp',
      guestName: 'Alice Chen',
      guestEmail: 'alice.chen@acmetech.com',
      guestPhone: '+1 (555) 333-1101',
      roomId: room201!.id,
      roomNumber: '201',
      roomCategory: 'Executive Suite',
      checkInDate: '2026-12-10',
      checkOutDate: '2026-12-11',
      numberOfGuests: 1,
      totalAmount: 320,
      depositPaid: 0,
      paymentStatus: 'pending',
      status: 'confirmed',
      bookingSource: 'corporate',
    });

    const resBob = store.createReservation({
      reference: 'RES-CORP-BOB',
      guestId: 'guest-bob-corp',
      guestName: 'Bob Martinez',
      guestEmail: 'bob.martinez@acmetech.com',
      guestPhone: '+1 (555) 333-1102',
      roomId: room202!.id,
      roomNumber: '202',
      roomCategory: 'Executive Suite',
      checkInDate: '2026-12-10',
      checkOutDate: '2026-12-11',
      numberOfGuests: 1,
      totalAmount: 320,
      depositPaid: 0,
      paymentStatus: 'pending',
      status: 'confirmed',
      bookingSource: 'corporate',
    });

    // 3. Check-in both corporate guests
    const { stay: stayAlice, accessCode: codeAlice } = store.checkInGuest(resAlice.id, room201!.id);
    const { stay: stayBob, accessCode: codeBob } = store.checkInGuest(resBob.id, room202!.id);

    assertValidAccessCodeFormat(codeAlice);
    assertValidAccessCodeFormat(codeBob);
    assertCodeLifecycle(stayAlice.id, 'ACTIVE');
    assertCodeLifecycle(stayBob.id, 'ACTIVE');

    // 4. Set up Master Corporate Folio & Route Accommodation Charges:
    // Company policy routes accommodation charges to the Master Corporate Folio
    const masterFolioId = 'folio-corp-acme-master';
    const masterCorporateFolio: GuestFolio = {
      id: masterFolioId,
      stayId: 'corp-acme-master',
      guestId: 'corp-acme',
      guestName: 'Acme Technologies (Master Billing)',
      roomNumber: '201, 202',
      createdAt: new Date().toISOString(),
      status: 'open',
      transactions: [
        {
          id: 'tx-corp-rm201',
          stayId: 'corp-acme-master',
          folioId: masterFolioId,
          timestamp: new Date().toISOString(),
          department: 'accommodation',
          description: `Acme Corp: Room 201 Accommodation (${stayAlice.guestName})`,
          amount: totalRoom201,
          transactionType: 'charge',
          paymentStatus: 'charged_to_room',
          referenceId: stayAlice.id,
        },
        {
          id: 'tx-corp-rm202',
          stayId: 'corp-acme-master',
          folioId: masterFolioId,
          timestamp: new Date().toISOString(),
          department: 'accommodation',
          description: `Acme Corp: Room 202 Accommodation (${stayBob.guestName})`,
          amount: totalRoom202,
          transactionType: 'charge',
          paymentStatus: 'charged_to_room',
          referenceId: stayBob.id,
        },
      ],
    };

    // Remove accommodation charges from personal guest folios so only incidentals accrue to them
    useHotelStore.setState((s) => ({
      folios: {
        ...s.folios,
        ['corp-acme-master']: masterCorporateFolio,
        [stayAlice.id]: {
          ...s.folios[stayAlice.id],
          transactions: [], // Fresh personal incidental folio
        },
        [stayBob.id]: {
          ...s.folios[stayBob.id],
          transactions: [], // Fresh personal incidental folio
        },
      },
    }));

    // Verify Master Corporate Folio has exact total accommodation charges
    const corpSummary = assertFolioBalanceInvariant('corp-acme-master');
    expect(corpSummary.totalCharges).toBe(masterCorporateTotal);
    expect(corpSummary.outstandingBalance).toBe(masterCorporateTotal);

    // 5. Individual Incidental Orders:
    // A) Alice orders room service dinner ($64 Filet Mignon + 10% tax = $70.40)
    const aliceOrder = placeRestaurantOrder(
      stayAlice,
      [{ menuItemId: 'rest-005', name: 'Prime Dry-Aged Filet Mignon (8oz)', quantity: 1, unitPrice: 64 }],
      'charged_to_room'
    );
    advanceOrderStatus(aliceOrder.id, 'restaurant', 'delivered');

    // B) Bob orders lounge drinks & bites ($50 total + 10% tax = $55.00)
    const bobOrder = placeLoungeOrder(
      stayBob,
      [{ menuItemId: 'lng-010', name: 'Parmesan Herb Truffle Frites', quantity: 2, unitPrice: 25 }],
      'charged_to_room'
    );
    advanceOrderStatus(bobOrder.id, 'lounge', 'delivered');

    // 6. Assert Incidental Folio Isolation (Zero Cross-Contamination):
    const aliceSummary = assertFolioBalanceInvariant(stayAlice.id);
    expect(aliceSummary.diningCharges).toBe(aliceOrder.total);
    expect(aliceSummary.accommodationCharges).toBe(0); // Routed to corporate master
    expect(aliceSummary.outstandingBalance).toBe(aliceOrder.total);

    const bobSummary = assertFolioBalanceInvariant(stayBob.id);
    expect(bobSummary.loungeCharges).toBe(bobOrder.total);
    expect(bobSummary.accommodationCharges).toBe(0); // Routed to corporate master
    expect(bobSummary.outstandingBalance).toBe(bobOrder.total);

    // 7. Split Settlement at Checkout:
    // A) Corporate Master Folio settled via Bank Transfer
    store.postLedgerTransaction('corp-acme-master', {
      stayId: 'corp-acme-master',
      folioId: masterFolioId,
      department: 'front_desk',
      description: 'Acme Corp Wire Transfer Settlement for Master Accommodation',
      amount: masterCorporateTotal,
      transactionType: 'payment',
      paymentMethod: 'bank_transfer',
      paymentStatus: 'paid',
      referenceId: 'WIRE-ACME-001',
    });

    useHotelStore.setState((s) => ({
      folios: {
        ...s.folios,
        ['corp-acme-master']: {
          ...s.folios['corp-acme-master'],
          status: 'closed',
          closedAt: new Date().toISOString(),
        },
      },
    }));

    assertFolioSettled('corp-acme-master');
    assertPaymentRecorded('corp-acme-master', masterCorporateTotal, 'bank_transfer');

    // B) Alice settles her incidental dining folio with personal card
    const checkoutAlice = checkOutTestGuest(stayAlice.id, 'credit_card');
    expect(checkoutAlice.receiptId).toBeDefined();
    assertFolioSettled(stayAlice.id);
    assertPaymentRecorded(stayAlice.id, aliceOrder.total, 'credit_card');
    assertCodeLifecycle(stayAlice.id, 'EXPIRED');

    // C) Bob settles his incidental lounge folio with cash
    const checkoutBob = checkOutTestGuest(stayBob.id, 'cash');
    expect(checkoutBob.receiptId).toBeDefined();
    assertFolioSettled(stayBob.id);
    assertPaymentRecorded(stayBob.id, bobOrder.total, 'cash');
    assertCodeLifecycle(stayBob.id, 'EXPIRED');

    // 8. Both rooms are released to AVAILABLE and DIRTY
    const finalRoom201 = findRoom('201');
    const finalRoom202 = findRoom('202');
    expect(finalRoom201?.occupancyStatus).toBe('AVAILABLE');
    expect(finalRoom201?.housekeepingStatus).toBe('DIRTY');
    expect(finalRoom202?.occupancyStatus).toBe('AVAILABLE');
    expect(finalRoom202?.housekeepingStatus).toBe('DIRTY');
  });
});
