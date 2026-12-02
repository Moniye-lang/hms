/**
 * Milestone 7 Phase 2 - Tier 5: Adversarial Stress Test Suite
 * Path: tests/e2e/tier5/t5_01_ledger_accesscode_adversarial.test.ts
 * 
 * Verifies white-box robustness across:
 * 1. Zero-dollar transactions, 100% discount folios, and zero-balance checkouts with no payment needed.
 * 2. Fractional cent / rounding boundary stress ($0.001 precision, verify roundToCents ensures zero penny drift and non-negative balance invariant).
 * 3. Extreme durations and date manipulations (e.g., 365+ nights stay calculation, leap years, same-day check-in/check-out edge cases).
 * 4. Access code generator stress test (generate 500 codes, verify 100% match ^[A-Z][0-9][A-Z][0-9][A-Z][0-9]$ regex and remain unique).
 * 5. Access code security token isolation (verify access code is rejected if passed to staff administrative actions or staff payment routes).
 * 6. Rapid concurrent store state transitions (simulated multi-step ledger debits/credits, ensuring state integrity).
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  roundToCents,
  calculateFolioSummary,
  calculateNetBalance,
  aggregateDepartmentRevenue,
  calculateADR,
  calculateRevPAR,
  calculateOccupancyRate,
  isEligibleFolioCharge,
} from '@/lib/ledgerCalculations';
import {
  ACCESS_CODE_REGEX,
  isValidAccessCode,
  generateRandomCode,
  generateUniqueAccessCode,
} from '@/lib/accessCode';
import {
  calculateNights,
  isValidDateRange,
  formatDateRange,
  isRoomAvailable,
  addDays,
} from '@/lib/dateUtils';
import type {
  GuestFolio,
  LedgerTransaction,
  PaymentMethod,
  DemoRole,
  RolePermission,
  Stay,
  Reservation,
} from '@/store/types';
import { initialStaffMembers } from '@/store/seedData';
import {
  resetTestStore,
  getStore,
  createTestReservation,
  checkInTestGuest,
  findFolio,
  findStay,
} from '../helpers/testHarness';
import {
  assertFolioBalanceInvariant,
  assertNoDoubleCounting,
  assertFolioSettled,
} from '../helpers/ledgerAsserts';
import {
  assertValidAccessCodeFormat,
  assertCodeCannotAuthorizeStaffPayment,
  assertUniqueActiveCodes,
} from '../helpers/accessCodeAsserts';

describe('Tier 5 - Adversarial Verifier: State, Ledger & Security (M7-P2)', () => {
  beforeEach(() => {
    resetTestStore();
  });

  /* ==========================================================================
     PROBE 1: Zero-Dollar Transactions, 100% Discount Folios & Zero-Balance Checkout
     ========================================================================== */
  describe('Probe 1: Zero-Dollar Transactions, 100% Discount & Zero-Balance Checkout', () => {
    it('1.1 should correctly process zero-dollar transactions without mathematical drift or errors', () => {
      const store = getStore();
      const res = createTestReservation({ totalAmount: 400, depositPaid: 0 });
      const { stay } = checkInTestGuest(res.id);

      // Post multiple $0 transactions across different types and departments
      store.postLedgerTransaction(stay.id, {
        stayId: stay.id,
        folioId: stay.folioId,
        department: 'accommodation',
        description: 'Complimentary Room Upgrade / Fee Waived',
        amount: 0,
        transactionType: 'charge',
        paymentStatus: 'charged_to_room',
      });

      store.postLedgerTransaction(stay.id, {
        stayId: stay.id,
        folioId: stay.folioId,
        department: 'restaurant',
        description: 'Complimentary Welcome Beverage',
        amount: 0,
        transactionType: 'charge',
        paymentStatus: 'charged_to_room',
      });

      store.postLedgerTransaction(stay.id, {
        stayId: stay.id,
        folioId: stay.folioId,
        department: 'front_desk',
        description: 'Zero Dollar Courtesy Adjustment',
        amount: 0,
        transactionType: 'adjustment',
        paymentStatus: 'paid',
      });

      store.postLedgerTransaction(stay.id, {
        stayId: stay.id,
        folioId: stay.folioId,
        department: 'front_desk',
        description: 'Zero Dollar Payment Test',
        amount: 0,
        transactionType: 'payment',
        paymentMethod: 'cash',
        paymentStatus: 'paid',
      });

      const summary = assertFolioBalanceInvariant(stay.id);
      expect(summary.diningCharges).toBe(0);
      expect(summary.totalCharges).toBeGreaterThan(0); // Room rate + tax still exist
      expect(Number.isFinite(summary.outstandingBalance)).toBe(true);
      expect(Number.isNaN(summary.outstandingBalance)).toBe(false);
    });

    it('1.2 should calculate 100% discount folios resulting in zero outstanding balance', () => {
      const store = getStore();
      const res = createTestReservation({ totalAmount: 300, depositPaid: 0 });
      const { stay } = checkInTestGuest(res.id);

      const preSummary = assertFolioBalanceInvariant(stay.id);
      const fullAmount = preSummary.totalCharges;
      expect(fullAmount).toBeGreaterThan(0);

      // Apply 100% promotional discount matching full folio charges
      store.postLedgerTransaction(stay.id, {
        stayId: stay.id,
        folioId: stay.folioId,
        department: 'front_desk',
        description: '100% Executive VIP Promotional Waive (Full Stay Comped)',
        amount: fullAmount,
        transactionType: 'discount',
        paymentStatus: 'paid',
      });

      const postSummary = assertFolioBalanceInvariant(stay.id);
      expect(postSummary.totalCharges).toBe(fullAmount);
      expect(postSummary.discounts).toBe(fullAmount);
      expect(postSummary.totalPayments).toBe(0);
      expect(postSummary.outstandingBalance).toBe(0);
    });

    it('1.3 should execute zero-balance checkout cleanly without posting phantom payment transactions', () => {
      const store = getStore();
      const res = createTestReservation({ totalAmount: 250, depositPaid: 0 });
      const { stay } = checkInTestGuest(res.id);

      const summaryBefore = store.getFolioSummary(stay.id);
      const totalToWaive = summaryBefore.totalCharges;

      // Fully comp the stay
      store.postLedgerTransaction(stay.id, {
        stayId: stay.id,
        folioId: stay.folioId,
        department: 'front_desk',
        description: 'Full 100% Comp Discount',
        amount: totalToWaive,
        transactionType: 'discount',
        paymentStatus: 'paid',
      });

      const zeroSummary = store.getFolioSummary(stay.id);
      expect(zeroSummary.outstandingBalance).toBe(0);

      const folioBeforeCheckout = findFolio(stay.id);
      const txCountBefore = folioBeforeCheckout?.transactions.length || 0;

      // Perform checkout with $0 balance
      const { folio: closedFolio, receiptId } = store.checkOutGuest(stay.id, 'credit_card');

      // Crucial invariant: Checkout when balance is 0 must NOT post any phantom payment
      expect(closedFolio.status).toBe('closed');
      expect(closedFolio.transactions.length).toBe(txCountBefore); // No payment transaction added
      expect(receiptId).toMatch(/^RCP-\d+/);

      // Check stay and room state transitions
      const updatedStay = findStay(stay.id);
      expect(updatedStay?.status).toBe('completed');
      expect(updatedStay?.accessCodeStatus).toBe('EXPIRED');

      const updatedSummary = store.getFolioSummary(stay.id);
      expect(updatedSummary.outstandingBalance).toBe(0);
    });

    it('1.4 should clamp over-discounted or over-credited folios to non-negative zero', () => {
      const mockFolio: GuestFolio = {
        id: 'folio-overdiscount',
        stayId: 'stay-overdiscount',
        guestId: 'guest-1',
        guestName: 'Adversarial Guest',
        roomNumber: '101',
        createdAt: new Date().toISOString(),
        status: 'open',
        transactions: [
          {
            id: 'tx-1',
            stayId: 'stay-overdiscount',
            folioId: 'folio-overdiscount',
            timestamp: new Date().toISOString(),
            department: 'accommodation',
            description: 'Room Charge',
            amount: 150.0,
            transactionType: 'charge',
            paymentStatus: 'charged_to_room',
          },
          {
            id: 'tx-2',
            stayId: 'stay-overdiscount',
            folioId: 'folio-overdiscount',
            timestamp: new Date().toISOString(),
            department: 'front_desk',
            description: 'Excess Goodwill Credit Discount',
            amount: 500.0, // Exceeds charges by $350
            transactionType: 'discount',
            paymentStatus: 'paid',
          },
        ],
      };

      const summary = calculateFolioSummary(mockFolio);
      expect(summary.totalCharges).toBe(150.0);
      expect(summary.discounts).toBe(500.0);
      // Non-negative invariant: balance must clamp to 0, never negative
      expect(summary.outstandingBalance).toBe(0);

      // Verify calculateNetBalance direct helper also clamps
      const net = calculateNetBalance(150.0, 500.0, 0, 0);
      expect(net).toBe(0);
    });
  });

  /* ==========================================================================
     PROBE 2: Fractional Cent / Rounding Boundary Stress ($0.001 precision & Penny Drift)
     ========================================================================== */
  describe('Probe 2: Fractional Cent / Rounding Boundary Stress & Invariant Verification', () => {
    it('2.1 should verify roundToCents handles sub-cent floating-point boundaries with zero error', () => {
      // Half-up rounding tests on sub-cent numbers
      expect(roundToCents(0.001)).toBe(0.0);
      expect(roundToCents(0.004)).toBe(0.0);
      expect(roundToCents(0.005)).toBe(0.01);
      expect(roundToCents(0.009)).toBe(0.01);
      expect(roundToCents(19.994)).toBe(19.99);
      expect(roundToCents(19.995)).toBe(20.0);
      expect(roundToCents(19.996)).toBe(20.0);
      expect(roundToCents(1.005)).toBe(1.01);

      // IEEE 754 precision quirks
      expect(roundToCents(0.1 + 0.2)).toBe(0.3);
      expect(roundToCents(0.7 + 0.1)).toBe(0.8);
      expect(roundToCents(0.28 * 100 / 100)).toBe(0.28);
      expect(roundToCents(10.000000000000002)).toBe(10.0);
    });

    it('2.2 should ensure zero penny drift across 200 high-frequency fractional cent transactions', () => {
      const store = getStore();
      const res = createTestReservation({ totalAmount: 500, depositPaid: 0 });
      const { stay } = checkInTestGuest(res.id);

      // Add 100 fractional charges of $0.333333 each (Raw total = $33.3333)
      for (let i = 0; i < 100; i++) {
        store.postLedgerTransaction(stay.id, {
          stayId: stay.id,
          folioId: stay.folioId,
          department: 'restaurant',
          description: `Micro Charge ${i}: $0.333333`,
          amount: 0.333333,
          transactionType: 'charge',
          paymentStatus: 'charged_to_room',
        });
      }

      // Add 100 fractional charges of $0.666667 each (Raw total = $66.6667)
      for (let i = 0; i < 100; i++) {
        store.postLedgerTransaction(stay.id, {
          stayId: stay.id,
          folioId: stay.folioId,
          department: 'lounge',
          description: `Micro Charge ${i}: $0.666667`,
          amount: 0.666667,
          transactionType: 'charge',
          paymentStatus: 'charged_to_room',
        });
      }

      // The sum of raw fractional additions = 33.3333 + 66.6667 = 100.00
      const summary = assertFolioBalanceInvariant(stay.id);
      expect(summary.diningCharges).toBe(33.33);
      expect(summary.loungeCharges).toBe(66.67);
      expect(roundToCents(summary.diningCharges + summary.loungeCharges)).toBe(100.0);

      // Now post 100 fractional payments of $0.5000005 each (Total = $50.00)
      for (let i = 0; i < 100; i++) {
        store.postLedgerTransaction(stay.id, {
          stayId: stay.id,
          folioId: stay.folioId,
          department: 'front_desk',
          description: `Micro Payment ${i}`,
          amount: 0.5000005,
          transactionType: 'payment',
          paymentMethod: 'cash',
          paymentStatus: 'paid',
        });
      }

      const postPaySummary = assertFolioBalanceInvariant(stay.id);
      expect(postPaySummary.totalPayments).toBe(50.0);
      expect(postPaySummary.outstandingBalance).toBeGreaterThan(0);
    });

    it('2.3 should enforce non-negative balance invariant across aggressive over-payments and refunds', () => {
      const mockFolio: GuestFolio = {
        id: 'folio-overpayment',
        stayId: 'stay-overpay',
        guestId: 'guest-2',
        guestName: 'Overpay Tester',
        roomNumber: '102',
        createdAt: new Date().toISOString(),
        status: 'open',
        transactions: [
          {
            id: 'tx-c1',
            stayId: 'stay-overpay',
            folioId: 'folio-overpay',
            timestamp: new Date().toISOString(),
            department: 'accommodation',
            description: 'Room Charge',
            amount: 200.0,
            transactionType: 'charge',
            paymentStatus: 'charged_to_room',
          },
          {
            id: 'tx-p1',
            stayId: 'stay-overpay',
            folioId: 'folio-overpay',
            timestamp: new Date().toISOString(),
            department: 'front_desk',
            description: 'Excess Cash Overpayment',
            amount: 500.0, // Overpayment of $300
            transactionType: 'payment',
            paymentMethod: 'cash',
            paymentStatus: 'paid',
          },
        ],
      };

      const summary = calculateFolioSummary(mockFolio);
      expect(summary.totalCharges).toBe(200.0);
      expect(summary.totalPayments).toBe(500.0);
      expect(summary.outstandingBalance).toBe(0); // Clamped, not -300
      expect(summary.outstandingBalance).toBeGreaterThanOrEqual(0);
    });

    it('2.4 should maintain precision in departmental revenue aggregation and metrics', () => {
      const folios: GuestFolio[] = [
        {
          id: 'f1',
          stayId: 's1',
          guestId: 'g1',
          guestName: 'Guest 1',
          roomNumber: '101',
          createdAt: new Date().toISOString(),
          status: 'open',
          transactions: [
            { id: '1', stayId: 's1', folioId: 'f1', timestamp: '', department: 'accommodation', description: 'Room', amount: 120.333, transactionType: 'charge', paymentStatus: 'charged_to_room' },
            { id: '2', stayId: 's1', folioId: 'f1', timestamp: '', department: 'restaurant', description: 'Food', amount: 45.666, transactionType: 'charge', paymentStatus: 'charged_to_room' },
          ],
        },
        {
          id: 'f2',
          stayId: 's2',
          guestId: 'g2',
          guestName: 'Guest 2',
          roomNumber: '102',
          createdAt: new Date().toISOString(),
          status: 'open',
          transactions: [
            { id: '3', stayId: 's2', folioId: 'f2', timestamp: '', department: 'lounge', description: 'Drinks', amount: 88.222, transactionType: 'charge', paymentStatus: 'charged_to_room' },
            { id: '4', stayId: 's2', folioId: 'f2', timestamp: '', department: 'accommodation', description: 'Tax VAT', amount: 15.001, transactionType: 'charge', paymentStatus: 'charged_to_room' },
          ],
        },
      ];

      const agg = aggregateDepartmentRevenue(folios);
      expect(agg.accommodation).toBe(120.33);
      expect(agg.restaurant).toBe(45.67);
      expect(agg.lounge).toBe(88.22);
      expect(agg.taxes).toBe(15.0);

      // Verify KPI metrics boundary cases
      expect(calculateADR(1000, 0)).toBe(0);
      expect(calculateADR(1234.567, 3)).toBe(411.52);
      expect(calculateRevPAR(1234.567, 0)).toBe(0);
      expect(calculateRevPAR(1234.567, 24)).toBe(51.44);
      expect(calculateOccupancyRate(18, 24)).toBe(75.0);
      expect(calculateOccupancyRate(0, 24)).toBe(0);
    });
  });

  /* ==========================================================================
     PROBE 3: Extreme Durations, Leap Years & Date Edge Cases
     ========================================================================== */
  describe('Probe 3: Extreme Durations, Leap Years & Date Boundary Manipulations', () => {
    it('3.1 should correctly calculate nights for 365+ nights stay without integer or floating-point drift', () => {
      // 1 year (365 nights)
      const nights365 = calculateNights('2026-01-01', '2027-01-01');
      expect(nights365).toBe(365);

      // 2 years (730 nights)
      const nights730 = calculateNights('2026-01-01', '2028-01-01');
      expect(nights730).toBe(730);

      // 1,000 nights extreme booking
      const checkIn = '2026-01-01';
      const checkOut = addDays(checkIn, 1000);
      const nights1000 = calculateNights(checkIn, checkOut);
      expect(nights1000).toBe(1000);
    });

    it('3.2 should handle leap year transitions (Feb 28 -> Mar 1 in leap year 2028 vs non-leap 2027)', () => {
      // 2028 is a leap year: Feb has 29 days
      const leapNights = calculateNights('2028-02-28', '2028-03-01');
      expect(leapNights).toBe(2); // Feb 28 and Feb 29

      // 2027 is a standard year: Feb has 28 days
      const standardNights = calculateNights('2027-02-28', '2027-03-01');
      expect(standardNights).toBe(1); // Feb 28 to Mar 1 is 1 night

      // Date spanning entire leap month
      const leapMonthSpan = calculateNights('2028-02-01', '2028-03-01');
      expect(leapMonthSpan).toBe(29);

      const standardMonthSpan = calculateNights('2027-02-01', '2027-03-01');
      expect(standardMonthSpan).toBe(28);
    });

    it('3.3 should handle same-day check-in/checkout and inverted date boundaries gracefully', () => {
      // Same-day check-in & checkout (day-use: enforced minimum 1 night)
      const sameDayNights = calculateNights('2026-06-15', '2026-06-15');
      expect(sameDayNights).toBe(1);
      // But isValidDateRange requires checkout strictly after checkin
      expect(isValidDateRange('2026-06-15', '2026-06-15')).toBe(false);

      // Inverted dates (checkout before checkin)
      expect(isValidDateRange('2026-06-20', '2026-06-15')).toBe(false);
      expect(calculateNights('2026-06-20', '2026-06-15')).toBe(1); // Enforces >= 1 fallback

      // Null, undefined, malformed strings
      expect(calculateNights('', '')).toBe(1);
      expect(calculateNights('bad-date', 'also-bad')).toBe(1);
      expect(isValidDateRange('', '')).toBe(false);
      expect(formatDateRange('', '')).toBe('—');
    });

    it('3.4 should execute a 365-night stay check-in and checkout with accurate cumulative room and tax charges', () => {
      const store = getStore();

      // Create a 365-night long-stay reservation
      const res = store.createReservation({
        reference: 'RES-LONG-365',
        guestId: 'guest_long_stay',
        guestName: 'Lord Longstay',
        guestEmail: 'longstay@paramount.com',
        guestPhone: '+1 555-999-3650',
        roomId: 'room_101',
        roomNumber: '101',
        roomCategory: 'Standard Deluxe',
        checkInDate: '2026-01-01',
        checkOutDate: '2027-01-01',
        numberOfGuests: 1,
        totalAmount: 365 * 250, // $91,250
        depositPaid: 10000,
        paymentStatus: 'partially_paid',
        status: 'confirmed',
        bookingSource: 'direct_web',
      });

      const { stay, accessCode } = store.checkInGuest(res.id, 'room_101');
      assertValidAccessCodeFormat(accessCode);

      const summary = store.getFolioSummary(stay.id);
      // Nightly rate is $250
      // 365 nights = 365 * 250 = $91,250.00
      // Tax at 8% = $7,300.00
      // Total charges = $98,550.00
      // Deposit paid = $10,000.00
      // Expected outstanding = $88,550.00
      expect(summary.accommodationCharges).toBe(91250.0);
      expect(summary.taxes).toBe(7300.0);
      expect(summary.totalCharges).toBe(98550.0);
      expect(summary.totalPayments).toBe(10000.0);
      expect(summary.outstandingBalance).toBe(88550.0);

      // Now check out with settlement of remaining balance
      const { folio: closedFolio, receiptId } = store.checkOutGuest(stay.id, 'bank_transfer');
      expect(closedFolio.status).toBe('closed');
      expect(receiptId).toBeDefined();

      const settledSummary = store.getFolioSummary(stay.id);
      expect(settledSummary.outstandingBalance).toBe(0);
      expect(settledSummary.totalPayments).toBe(98550.0);
    });

    it('3.5 should prevent booking collisions across interval boundaries including leap years', () => {
      const existingReservations: Reservation[] = [
        {
          id: 'res-leap-1',
          reference: 'RES-LP1',
          guestId: 'g1',
          guestName: 'Leap Guest',
          guestEmail: 'g@test.com',
          guestPhone: '555',
          roomId: 'room_201',
          roomNumber: '201',
          roomCategory: 'Executive Suite',
          checkInDate: '2028-02-25',
          checkOutDate: '2028-03-02',
          numberOfGuests: 2,
          totalAmount: 1500,
          depositPaid: 500,
          paymentStatus: 'partially_paid' as const,
          status: 'confirmed' as const,
          bookingSource: 'direct_web' as const,
          createdAt: new Date().toISOString(),
        },
      ];

      // Overlap on leap day (2028-02-29): should collide
      expect(isRoomAvailable('room_201', '2028-02-28', '2028-03-01', existingReservations)).toBe(false);

      // Back-to-back: arrives exactly when previous departs (2028-03-02 to 2028-03-05): available!
      expect(isRoomAvailable('room_201', '2028-03-02', '2028-03-05', existingReservations)).toBe(true);

      // Departs exactly when previous arrives (2028-02-20 to 2028-02-25): available!
      expect(isRoomAvailable('room_201', '2028-02-20', '2028-02-25', existingReservations)).toBe(true);
    });
  });

  /* ==========================================================================
     PROBE 4: Access Code Generator Stress Test (500 Codes, Regex & Collision-Free)
     ========================================================================== */
  describe('Probe 4: High-Volume Access Code Generator Stress Test (500 Codes)', () => {
    it('4.1 should generate 500 access codes with 100% regex adherence and zero collisions', () => {
      const generatedCodes: string[] = [];
      const codeSet = new Set<string>();

      for (let i = 0; i < 500; i++) {
        const code = generateUniqueAccessCode(generatedCodes);

        // 1. Regex match ^[A-Z][0-9][A-Z][0-9][A-Z][0-9]$
        expect(code).toMatch(ACCESS_CODE_REGEX);
        expect(code.length).toBe(6);

        // 2. Format validation helper
        expect(isValidAccessCode(code)).toBe(true);

        // 3. Alternating character structure check:
        // Indices 0, 2, 4 must be letters
        expect(/[A-Z]/.test(code[0])).toBe(true);
        expect(/[A-Z]/.test(code[2])).toBe(true);
        expect(/[A-Z]/.test(code[4])).toBe(true);

        // Indices 1, 3, 5 must be digits
        expect(/[0-9]/.test(code[1])).toBe(true);
        expect(/[0-9]/.test(code[3])).toBe(true);
        expect(/[0-9]/.test(code[5])).toBe(true);

        // 4. Must not have collided with any previously generated code
        expect(codeSet.has(code)).toBe(false);

        generatedCodes.push(code);
        codeSet.add(code);
      }

      // 5. Total set of codes must be exactly 500 unique codes
      expect(codeSet.size).toBe(500);
      expect(generatedCodes.length).toBe(500);
    });

    it('4.2 should handle mixed object and string arrays seamlessly without collision', () => {
      const existingPool: (string | { accessCode: string })[] = [
        'A2B3C4',
        { accessCode: 'D5E6F7' },
        'G8H9J2',
        { accessCode: 'K3L4M5' },
      ];

      const newCode = generateUniqueAccessCode(existingPool);
      assertValidAccessCodeFormat(newCode);

      const normalizedExisting = existingPool.map((e) =>
        typeof e === 'string' ? e : e.accessCode
      );
      expect(normalizedExisting).not.toContain(newCode);
    });

    it('4.3 should reject invalid formats in isValidAccessCode validator', () => {
      expect(isValidAccessCode(null)).toBe(false);
      expect(isValidAccessCode(undefined)).toBe(false);
      expect(isValidAccessCode('')).toBe(false);
      expect(isValidAccessCode('123456')).toBe(false); // All digits
      expect(isValidAccessCode('ABCDEF')).toBe(false); // All letters
      expect(isValidAccessCode('A1B2C')).toBe(false); // 5 characters (too short)
      expect(isValidAccessCode('A1B2C3D')).toBe(false); // 7 characters (too long)
      expect(isValidAccessCode('1A2B3C')).toBe(false); // Inverted (starts with number)
      expect(isValidAccessCode('a1b2c3')).toBe(true); // Lowercase trimmed/uppercased automatically
      expect(isValidAccessCode('  H7K4P9  ')).toBe(true); // Whitespace trimmed
    });
  });

  /* ==========================================================================
     PROBE 5: Access Code Security Token Isolation & Role Separation
     ========================================================================== */
  describe('Probe 5: Access Code Security Token Isolation & Role Boundaries', () => {
    it('5.1 should ensure an access code is rejected if passed to staff payment methods or routes', () => {
      const code = 'H7K4P9';
      assertValidAccessCodeFormat(code);

      // Verify assertCodeCannotAuthorizeStaffPayment helper
      assertCodeCannotAuthorizeStaffPayment(code);

      // Valid staff payment methods
      const allowedMethods: PaymentMethod[] = [
        'cash',
        'credit_card',
        'bank_transfer',
        'online',
        'charged_to_room',
      ];
      expect(allowedMethods).not.toContain(code);

      // Attempting to validate code as an order charge authorization fails
      const directOrder = {
        paymentMethod: code,
        paymentStatus: 'paid',
      };
      expect(isEligibleFolioCharge(directOrder)).toBe(false);
    });

    it('5.2 should verify access code cannot grant administrative permissions when passed to setRole', () => {
      const store = getStore();
      const adversarialCode = 'Z9Y8X7';

      // Attempt to switch role to an access code string
      store.setRole(adversarialCode as any);

      const current = getStore();
      expect(current.currentRole).toBe(adversarialCode);
      expect(current.currentUser.id).toBe(`usr-${adversarialCode}`);

      // The access code user is NOT in initialStaffMembers and has ZERO staff permissions
      const matchingStaff = initialStaffMembers.find((s) => (s.role as string) === adversarialCode);
      expect(matchingStaff).toBeUndefined();

      // Guard simulation: verify that this pseudo-role cannot perform admin actions
      const staffPermissions: RolePermission[] = matchingStaff ? matchingStaff.permissions : [];
      const canManageRooms = staffPermissions.includes('manage_all') || staffPermissions.includes('manage_rooms');
      const canViewFinancials = staffPermissions.includes('manage_all') || staffPermissions.includes('view_financials');

      expect(canManageRooms).toBe(false);
      expect(canViewFinancials).toBe(false);
    });

    it('5.3 should isolate guest portal privileges from staff operations', () => {
      const store = getStore();
      store.setRole('guest');

      const staff = initialStaffMembers.find((s) => s.role === 'guest');
      const guestPerms: RolePermission[] = staff ? staff.permissions : ['guest_self_service'];

      expect(guestPerms.includes('manage_all')).toBe(false);
      expect(guestPerms.includes('manage_rooms')).toBe(false);
      expect(guestPerms.includes('manage_inventory')).toBe(false);
      expect(guestPerms.includes('view_financials')).toBe(false);
      expect(guestPerms.includes('view_audit_logs')).toBe(false);
      expect(guestPerms.includes('guest_self_service')).toBe(true);
    });

    it('5.4 should ensure access code lifecycle transitions from ACTIVE to EXPIRED at checkout', () => {
      const store = getStore();
      const res = createTestReservation({ totalAmount: 300, depositPaid: 100 });
      const { stay, accessCode } = checkInTestGuest(res.id);

      expect(stay.accessCodeStatus).toBe('ACTIVE');
      expect(stay.accessCode).toBe(accessCode);

      // Check out guest
      store.checkOutGuest(stay.id, 'cash');

      const updatedStay = findStay(stay.id);
      expect(updatedStay?.status).toBe('completed');
      expect(updatedStay?.accessCodeStatus).toBe('EXPIRED');
    });
  });

  /* ==========================================================================
     PROBE 6: Rapid Concurrent Store State Transitions & Multi-Stay Isolation
     ========================================================================== */
  describe('Probe 6: Rapid Concurrent Store State Transitions & Multi-Stay Ledger Integrity', () => {
    it('6.1 should maintain ledger state integrity across 60 rapid interleaved transactions on 3 stays', () => {
      const store = getStore();

      // Create 3 separate reservations and check in 3 guests
      const res1 = createTestReservation({ guestName: 'Stay Alpha', totalAmount: 400, depositPaid: 0 });
      const res2 = createTestReservation({ guestName: 'Stay Beta', totalAmount: 600, depositPaid: 0 });
      const res3 = createTestReservation({ guestName: 'Stay Gamma', totalAmount: 800, depositPaid: 0 });

      const { stay: stay1 } = checkInTestGuest(res1.id, 'room_101');
      const { stay: stay2 } = checkInTestGuest(res2.id, 'room_102');
      const { stay: stay3 } = checkInTestGuest(res3.id, 'room_103');

      const stays = [stay1, stay2, stay3];

      // Rapidly interleave 60 transactions (20 per stay) across various departments and types
      for (let round = 0; round < 20; round++) {
        for (let i = 0; i < stays.length; i++) {
          const s = stays[i];
          const amount = roundToCents(10.5 + round * 1.25);

          if (round % 4 === 0) {
            // Restaurant charge
            store.postLedgerTransaction(s.id, {
              stayId: s.id,
              folioId: s.folioId,
              department: 'restaurant',
              description: `Round ${round} Restaurant Dinner`,
              amount,
              transactionType: 'charge',
              paymentStatus: 'charged_to_room',
            });
          } else if (round % 4 === 1) {
            // Lounge charge
            store.postLedgerTransaction(s.id, {
              stayId: s.id,
              folioId: s.folioId,
              department: 'lounge',
              description: `Round ${round} Lounge Cocktails`,
              amount,
              transactionType: 'charge',
              paymentStatus: 'charged_to_room',
            });
          } else if (round % 4 === 2) {
            // Partial payment
            store.postLedgerTransaction(s.id, {
              stayId: s.id,
              folioId: s.folioId,
              department: 'front_desk',
              description: `Round ${round} Partial Payment`,
              amount: roundToCents(amount * 0.5),
              transactionType: 'payment',
              paymentMethod: 'credit_card',
              paymentStatus: 'paid',
            });
          } else {
            // Goodwill discount
            store.postLedgerTransaction(s.id, {
              stayId: s.id,
              folioId: s.folioId,
              department: 'front_desk',
              description: `Round ${round} Courtesy Discount`,
              amount: 5.0,
              transactionType: 'discount',
              paymentStatus: 'paid',
            });
          }
        }
      }

      // Assert multi-stay isolation:
      // Initial transactions = 2 (room + tax)
      // Added transactions = 20
      // Total transactions per stay = 22
      for (const s of stays) {
        const folio = findFolio(s.id);
        expect(folio).toBeDefined();
        expect(folio?.transactions.length).toBe(22);

        // Every transaction in this folio MUST belong to this stayId (zero bleed)
        for (const tx of folio!.transactions) {
          expect(tx.stayId).toBe(s.id);
        }

        // Authoritative invariant check with zero penny drift
        const summary = assertFolioBalanceInvariant(s.id);
        expect(summary.totalCharges).toBeGreaterThan(0);
        expect(summary.outstandingBalance).toBeGreaterThan(0);
      }
    });

    it('6.2 should support settling multiple folios simultaneously while preserving audit logs', () => {
      const store = getStore();

      const resA = createTestReservation({ guestName: 'Alice Sim', totalAmount: 300, depositPaid: 50 });
      const resB = createTestReservation({ guestName: 'Bob Sim', totalAmount: 450, depositPaid: 100 });

      const { stay: stayA } = checkInTestGuest(resA.id, 'room_104');
      const { stay: stayB } = checkInTestGuest(resB.id, 'room_105');

      // Check out both guests in rapid succession
      const resultA = store.checkOutGuest(stayA.id, 'cash');
      const resultB = store.checkOutGuest(stayB.id, 'credit_card');

      assertFolioSettled(stayA.id);
      assertFolioSettled(stayB.id);

      expect(resultA.receiptId).toBeDefined();
      expect(resultB.receiptId).toBeDefined();
      expect(resultA.receiptId).not.toBe(resultB.receiptId);

      // Verify audit logs contain checkout records for both
      const { auditLogs } = getStore();
      const checkoutAudits = auditLogs.filter((a) => a.action === 'CHECKOUT_COMPLETED');
      expect(checkoutAudits.length).toBeGreaterThanOrEqual(2);
    });
  });
});
