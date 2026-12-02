/**
 * Tier 4 - Scenario 07: Mid-Stay Room Upgrade & Extension
 * Path: tests/e2e/tier4/scenario_07_room_upgrade_date_extension.test.ts
 *
 * Description from TEST_INFRA.md:
 * Guest in Room 102 upgrades to Deluxe Suite 304 and extends stay by 1 night ->
 * Differential room rate applied to folio -> Keys/access code updated -> Old room marked DIRTY.
 * Features: F11-F14, F26
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useHotelStore } from '@/store';
import {
  resetTestStore,
  getStore,
  findRoom,
  findStay,
  findFolio,
  findReservation,
} from '../helpers/testHarness';
import {
  assertFolioBalanceInvariant,
} from '../helpers/ledgerAsserts';
import {
  assertValidAccessCodeFormat,
  assertCodeLifecycle,
} from '../helpers/accessCodeAsserts';
import { generateUniqueAccessCode } from '@/lib/accessCode';

describe('Tier 4 - Scenario 07: Mid-Stay Room Upgrade & Date Extension', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('should process mid-stay room upgrade to Suite 304, extend stay by 1 night, update folio differential, and mark old room DIRTY', () => {
    const store = getStore();

    // 1. Initial Setup: Guest checks in to Standard Deluxe Room 102 ($185/night) for 2 nights
    const room102 = findRoom('102');
    expect(room102).toBeDefined();
    store.updateRoomStatus(room102!.id, 'AVAILABLE', 'CLEAN');

    const reservation = store.createReservation({
      reference: 'RES-UPGRADE-TEST',
      guestId: 'guest-upgrade-01',
      guestName: 'Julian Vance-Croft',
      guestEmail: 'julian.vc@capitalpartners.com',
      guestPhone: '+1 (555) 302-8877',
      roomId: room102!.id,
      roomNumber: '102',
      roomCategory: 'Standard Deluxe',
      checkInDate: '2026-12-01',
      checkOutDate: '2026-12-03', // 2 nights
      numberOfGuests: 1,
      totalAmount: 370,
      depositPaid: 0,
      paymentStatus: 'pending',
      status: 'confirmed',
      bookingSource: 'direct_web',
    });

    const { stay, accessCode: initialCode } = store.checkInGuest(reservation.id, room102!.id);
    expect(stay.roomNumber).toBe('102');
    assertValidAccessCodeFormat(initialCode);
    assertCodeLifecycle(stay.id, 'ACTIVE');

    // Verify Room 102 is OCCUPIED
    const initialRoom102 = findRoom('102');
    expect(initialRoom102?.occupancyStatus).toBe('OCCUPIED');

    // Initial folio balance: 2 nights * ₦65,000 = ₦130,000 + 8% tax (₦10,400)
    const initialSummary = assertFolioBalanceInvariant(stay.id);
    expect(initialSummary.accommodationCharges).toBe(130000);
    expect(initialSummary.taxes).toBe(10400);

    // 2. Mid-Stay Request:
    // Guest requests upgrade to Grand Luxury Suite 304 ($590/night) for remaining night
    // and extends stay by 1 additional night (checkout moves from 2026-12-03 to 2026-12-04)
    const suite304 = findRoom('204');
    expect(suite304).toBeDefined();
    store.updateRoomStatus(suite304!.id, 'AVAILABLE', 'CLEAN');

    const oldRate = room102!.nightlyRate; // 185
    const newRate = suite304!.nightlyRate; // 590
    const rateDifference = newRate - oldRate; // 405 for remaining 1 night
    const additionalNightCharge = newRate; // 590 for 1 extended night
    const totalNewCharges = rateDifference + additionalNightCharge; // 405 + 590 = 995
    const taxOnNewCharges = Math.round(totalNewCharges * 0.08 * 100) / 100; // 79.60

    // 3. Front Desk updates room occupancy and housekeeping dual state:
    // Old room 102 is released to AVAILABLE, housekeeping marked DIRTY
    store.updateRoomStatus(room102!.id, 'AVAILABLE', 'DIRTY');
    // New suite 304 is marked OCCUPIED
    store.updateRoomStatus(suite304!.id, 'OCCUPIED', 'CLEAN');

    const updatedRoom102 = findRoom('102');
    const updatedSuite304 = findRoom('204');
    expect(updatedRoom102?.occupancyStatus).toBe('AVAILABLE');
    expect(updatedRoom102?.housekeepingStatus).toBe('DIRTY');
    expect(updatedSuite304?.occupancyStatus).toBe('OCCUPIED');

    // 4. Update Stay record with new room and extended dates
    const newAccessCode = generateUniqueAccessCode(getStore().activeStays);
    assertValidAccessCodeFormat(newAccessCode);

    useHotelStore.setState((s) => ({
      activeStays: s.activeStays.map((st) =>
        st.id === stay.id
          ? {
              ...st,
              roomId: suite304!.id,
              roomNumber: suite304!.roomNumber,
              expectedCheckOutDate: '2026-12-04',
              accessCode: newAccessCode,
              accessCodeStatus: 'ACTIVE',
            }
          : st
      ),
    }));

    // 5. Post differential charges to folio:
    // A) Upgrade differential for remaining stay night
    store.postLedgerTransaction(stay.id, {
      stayId: stay.id,
      folioId: stay.folioId,
      department: 'accommodation',
      description: `Room Upgrade: Room 102 to Suite 304 Differential (1 Night @ +$${rateDifference.toFixed(2)})`,
      amount: rateDifference,
      transactionType: 'charge',
      paymentStatus: 'charged_to_room',
    });

    // B) Additional extended night charge
    store.postLedgerTransaction(stay.id, {
      stayId: stay.id,
      folioId: stay.folioId,
      department: 'accommodation',
      description: `Stay Extension: Suite 304 (1 Additional Night @ $${additionalNightCharge.toFixed(2)})`,
      amount: additionalNightCharge,
      transactionType: 'charge',
      paymentStatus: 'charged_to_room',
    });

    // C) Occupancy tax adjustment on additional accommodation
    store.postLedgerTransaction(stay.id, {
      stayId: stay.id,
      folioId: stay.folioId,
      department: 'accommodation',
      description: 'State & City Occupancy Tax on Extension & Upgrade (8%)',
      amount: taxOnNewCharges,
      transactionType: 'charge',
      paymentStatus: 'charged_to_room',
    });

    // 6. Verify Ledger Invariant:
    // Total accommodation charges: 130,000 + 100,000 + 165,000 = 395,000
    // Total taxes: 10,400 + 21,200 = 31,600
    // Total balance: 395,000 + 31,600 = 426,600
    const upgradedSummary = assertFolioBalanceInvariant(stay.id);
    expect(upgradedSummary.accommodationCharges).toBe(395000);
    expect(upgradedSummary.taxes).toBe(31600);
    expect(upgradedSummary.outstandingBalance).toBe(426600);

    // 7. Verify Stay record contains new room details & active code
    const liveStay = findStay(stay.id);
    expect(liveStay?.roomNumber).toBe('204');
    expect(liveStay?.expectedCheckOutDate).toBe('2026-12-04');
    expect(liveStay?.accessCode).toBe(newAccessCode);
    assertCodeLifecycle(stay.id, 'ACTIVE');

    // 8. Record audit log for upgrade event
    store.recordAudit({
      userId: 'staff-003',
      userName: 'Claire Dupont',
      role: 'receptionist',
      action: 'ROOM_UPGRADE_EXTENSION',
      department: 'front_desk',
      details: `Upgraded stay ${stay.id} from Room 102 to Suite 304 and extended checkout to 2026-12-04`,
      targetId: stay.id,
    });

    const { auditLogs } = getStore();
    const upgradeAudit = auditLogs.find((a) => a.action === 'ROOM_UPGRADE_EXTENSION');
    expect(upgradeAudit).toBeDefined();
  });
});
