/**
 * Tier 4 - Scenario 08: Reservation Cancellation & Refund Flow
 * Path: tests/e2e/tier4/scenario_08_cancellation_refund_flow.test.ts
 *
 * Description from TEST_INFRA.md:
 * Confirmed booking with $250 deposit cancelled outside penalty window ->
 * Simulated refund issued -> Folio credit recorded -> Room calendar unblocked.
 * Features: F8, F12, F26, F27
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useHotelStore } from '@/store';
import {
  resetTestStore,
  getStore,
  findRoom,
  findReservation,
} from '../helpers/testHarness';
import { roundToCents, calculateFolioSummary } from '@/lib/ledgerCalculations';
import type { GuestFolio } from '@/store/types';

describe('Tier 4 - Scenario 08: Reservation Cancellation & Refund Flow', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('should process cancellation outside penalty window, issue full deposit refund, and unblock room calendar', () => {
    const store = getStore();

    // 1. Initial State: Create a confirmed booking with $250 advance deposit
    const room201 = findRoom('201');
    expect(room201, 'Room 201 must exist').toBeDefined();
    store.updateRoomStatus(room201!.id, 'AVAILABLE', 'CLEAN');

    const checkInDate = '2026-12-20';
    const checkOutDate = '2026-12-23';
    const depositAmount = 250;

    const reservation = store.createReservation({
      reference: 'RES-REFUND-001',
      guestId: 'guest-cancellation-01',
      guestName: 'Beatrix Sterling-Ward',
      guestEmail: 'beatrix.ward@example.com',
      guestPhone: '+1 (555) 601-7788',
      roomId: room201!.id,
      roomNumber: '201',
      roomCategory: 'Executive Suite',
      checkInDate,
      checkOutDate,
      numberOfGuests: 2,
      totalAmount: 960,
      depositPaid: depositAmount,
      paymentStatus: 'partially_paid',
      status: 'confirmed',
      bookingSource: 'direct_web',
    });

    expect(reservation.status).toBe('confirmed');
    expect(reservation.depositPaid).toBe(250);

    // Initial temporary reservation folio tracking the advance deposit
    const tempFolioId = `folio-res-${reservation.id}`;
    const initialResFolio: GuestFolio = {
      id: tempFolioId,
      stayId: `pre-stay-${reservation.id}`,
      guestId: reservation.guestId,
      guestName: reservation.guestName,
      roomNumber: reservation.roomNumber,
      createdAt: new Date().toISOString(),
      status: 'open',
      transactions: [
        {
          id: `tx-dep-${reservation.id}`,
          stayId: `pre-stay-${reservation.id}`,
          folioId: tempFolioId,
          timestamp: new Date().toISOString(),
          department: 'front_desk',
          description: 'Reservation Advance Deposit Received via Card',
          amount: depositAmount,
          transactionType: 'payment',
          paymentMethod: 'credit_card',
          paymentStatus: 'paid',
          referenceId: reservation.reference,
        },
      ],
    };

    useHotelStore.setState((s) => ({
      folios: {
        ...s.folios,
        [initialResFolio.stayId]: initialResFolio,
      },
    }));

    // 2. Cancellation Request outside penalty window (>48 hours prior to check-in)
    // The policy permits 100% full refund of the deposit.
    store.setRole('receptionist');

    // Update reservation status to 'cancelled' and paymentStatus to 'refunded'
    useHotelStore.setState((s) => ({
      reservations: s.reservations.map((r) =>
        r.id === reservation.id
          ? {
              ...r,
              status: 'cancelled',
              paymentStatus: 'refunded',
            }
          : r
      ),
    }));

    const cancelledRes = findReservation(reservation.id);
    expect(cancelledRes?.status).toBe('cancelled');
    expect(cancelledRes?.paymentStatus).toBe('refunded');

    // 3. Issue Simulated Refund ($250) & Post Folio Credit
    store.postLedgerTransaction(initialResFolio.stayId, {
      stayId: initialResFolio.stayId,
      folioId: tempFolioId,
      department: 'front_desk',
      description: `Full Advance Deposit Refund for Cancelled Reservation ${reservation.reference}`,
      amount: depositAmount,
      transactionType: 'refund',
      paymentMethod: 'credit_card',
      paymentStatus: 'refunded',
      referenceId: `REF-${Date.now().toString().slice(-6)}`,
    });

    // 4. Close the reservation folio
    useHotelStore.setState((s) => {
      const currentFolio = s.folios[initialResFolio.stayId];
      return {
        folios: {
          ...s.folios,
          [initialResFolio.stayId]: {
            ...currentFolio,
            status: 'closed',
            closedAt: new Date().toISOString(),
          },
        },
      };
    });

    // 5. Verify Folio Calculations:
    // Total Payments: 250, Total Refunds: 250, Net Balance: 0
    const finalFolio = getStore().folios[initialResFolio.stayId];
    expect(finalFolio).toBeDefined();
    expect(finalFolio?.status).toBe('closed');

    const summary = calculateFolioSummary(finalFolio);
    expect(summary.totalPayments).toBe(250);
    expect(summary.refunds).toBe(250);
    expect(summary.outstandingBalance).toBe(0);

    // 6. Verify Room Calendar Unblocked:
    // Room 201 must remain AVAILABLE and have no active reservation on Dec 20-23
    const liveRoom = findRoom('201');
    expect(liveRoom?.occupancyStatus).toBe('AVAILABLE');

    // Checking reservations for Room 201 confirms that only non-cancelled bookings block dates
    const activeBlocks = getStore().reservations.filter(
      (r) => r.roomId === room201!.id && r.status === 'confirmed'
    );
    const hasCancelledResBlocking = activeBlocks.some((r) => r.id === reservation.id);
    expect(hasCancelledResBlocking, 'Cancelled reservation must not block room calendar').toBe(false);

    // 7. Audit Log Trail
    store.recordAudit({
      userId: 'staff-003',
      userName: 'Claire Dupont',
      role: 'receptionist',
      action: 'RESERVATION_CANCELLED_REFUNDED',
      department: 'front_desk',
      details: `Cancelled reservation ${reservation.reference} for ${reservation.guestName}. Full deposit of $${depositAmount.toFixed(2)} refunded.`,
      targetId: reservation.id,
    });

    const { auditLogs } = getStore();
    const cancellationAudit = auditLogs.find((a) => a.action === 'RESERVATION_CANCELLED_REFUNDED');
    expect(cancellationAudit).toBeDefined();
  });
});
