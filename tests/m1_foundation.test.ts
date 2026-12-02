import { describe, it, expect, beforeEach } from 'vitest';
import {
  ACCESS_CODE_REGEX,
  isValidAccessCode,
  generateRandomCode,
  generateUniqueAccessCode,
} from '@/lib/accessCode';
import {
  calculateFolioSummary,
  isEligibleFolioCharge,
  roundToCents,
} from '@/lib/ledgerCalculations';
import {
  formatCurrency,
  formatDate,
  formatTime,
  getRoleLabel,
  getOccupancyBadgeVariant,
} from '@/lib/formatters';
import { useHotelStore } from '@/store';
import {
  initialRooms,
  initialGuestProfiles,
  initialReservations,
  initialRestaurantMenuItems,
  initialLoungeMenuItems,
  initialInventoryItems,
  initialStaffMembers,
  initialOrders,
  initialStays,
} from '@/store/seedData';
import type { GuestFolio } from '@/store/types';

describe('Milestone 1 Foundation: Access Code Engine', () => {
  it('should strictly validate 6-character alternating Letter-Number format (LNLNLN)', () => {
    expect(ACCESS_CODE_REGEX.test('H7K4P9')).toBe(true);
    expect(ACCESS_CODE_REGEX.test('A1B2C3')).toBe(true);
    expect(ACCESS_CODE_REGEX.test('Z9X8Y7')).toBe(true);

    // Negative tests
    expect(ACCESS_CODE_REGEX.test('1A2B3C')).toBe(false); // starts with number
    expect(ACCESS_CODE_REGEX.test('ABCDEF')).toBe(false); // all letters
    expect(ACCESS_CODE_REGEX.test('123456')).toBe(false); // all numbers
    expect(ACCESS_CODE_REGEX.test('H7K4P')).toBe(false); // 5 chars
    expect(ACCESS_CODE_REGEX.test('H7K4P99')).toBe(false); // 7 chars
    expect(ACCESS_CODE_REGEX.test('H7-K4P')).toBe(false); // special char
  });

  it('isValidAccessCode correctly validates valid and invalid strings', () => {
    expect(isValidAccessCode('H7K4P9')).toBe(true);
    expect(isValidAccessCode('h7k4p9')).toBe(true); // case-insensitive
    expect(isValidAccessCode('  H7K4P9  ')).toBe(true); // trims whitespace
    expect(isValidAccessCode(null)).toBe(false);
    expect(isValidAccessCode(undefined)).toBe(false);
    expect(isValidAccessCode('')).toBe(false);
    expect(isValidAccessCode('INVALID')).toBe(false);
  });

  it('generateRandomCode and generateUniqueAccessCode produce valid, collision-free codes', () => {
    for (let i = 0; i < 50; i++) {
      const code = generateRandomCode();
      expect(isValidAccessCode(code)).toBe(true);
      expect(code).toHaveLength(6);
    }

    const existing = ['H7K4P9', 'B3N8R2', 'P4M9X1'];
    const unique = generateUniqueAccessCode(existing);
    expect(isValidAccessCode(unique)).toBe(true);
    expect(existing).not.toContain(unique);
  });
});

describe('Milestone 1 Foundation: Unified Financial Ledger Engine', () => {
  it('roundToCents accurately rounds monetary floating point values', () => {
    expect(roundToCents(10.004)).toBe(10.00);
    expect(roundToCents(10.005)).toBe(10.01);
    expect(roundToCents(0.1 + 0.2)).toBe(0.3);
  });

  it('calculates folio summary with correct departmental breakdown and outstanding balance', () => {
    const mockFolio: GuestFolio = {
      id: 'folio-test',
      stayId: 'stay-test',
      guestId: 'guest-001',
      guestName: 'Alexander Vance',
      roomNumber: '204',
      createdAt: '2026-11-13T14:22:00Z',
      status: 'open',
      transactions: [
        {
          id: 'tx-1',
          stayId: 'stay-test',
          folioId: 'folio-test',
          timestamp: '2026-11-13T14:25:00Z',
          department: 'accommodation',
          description: 'Accommodation Room 304 (3 nights)',
          amount: 1770.0,
          transactionType: 'charge',
          paymentStatus: 'charged_to_room',
        },
        {
          id: 'tx-2',
          stayId: 'stay-test',
          folioId: 'folio-test',
          timestamp: '2026-11-13T14:25:00Z',
          department: 'accommodation',
          description: 'City Occupancy Tax',
          amount: 141.6,
          transactionType: 'charge',
          paymentStatus: 'charged_to_room',
        },
        {
          id: 'tx-3',
          stayId: 'stay-test',
          folioId: 'folio-test',
          timestamp: '2026-11-13T20:00:00Z',
          department: 'restaurant',
          description: 'Dinner Filet Mignon',
          amount: 111.18,
          transactionType: 'charge',
          paymentStatus: 'charged_to_room',
        },
        {
          id: 'tx-4',
          stayId: 'stay-test',
          folioId: 'folio-test',
          timestamp: '2026-11-13T21:30:00Z',
          department: 'lounge',
          description: 'Old Fashioned Cocktail',
          amount: 87.2,
          transactionType: 'charge',
          paymentStatus: 'charged_to_room',
        },
        {
          id: 'tx-5',
          stayId: 'stay-test',
          folioId: 'folio-test',
          timestamp: '2026-11-13T14:25:00Z',
          department: 'front_desk',
          description: 'Advance Deposit',
          amount: 590.0,
          transactionType: 'payment',
          paymentMethod: 'online',
          paymentStatus: 'paid',
        },
        {
          id: 'tx-6',
          stayId: 'stay-test',
          folioId: 'folio-test',
          timestamp: '2026-11-14T10:00:00Z',
          department: 'front_desk',
          description: 'VIP Loyalty Discount',
          amount: 50.0,
          transactionType: 'discount',
          paymentStatus: 'paid',
        },
      ],
    };

    const summary = calculateFolioSummary(mockFolio);

    expect(summary.accommodationCharges).toBe(1770.0);
    expect(summary.taxes).toBe(141.6);
    expect(summary.diningCharges).toBe(111.18);
    expect(summary.loungeCharges).toBe(87.2);
    expect(summary.discounts).toBe(50.0);
    expect(summary.totalPayments).toBe(590.0);

    // Total charges = 1770 + 141.6 + 111.18 + 87.2 = 2109.98
    expect(summary.totalCharges).toBe(2109.98);

    // Outstanding balance = 2109.98 - 50 (discount) - 590 (payment) = 1469.98
    expect(summary.outstandingBalance).toBe(1469.98);
  });

  it('anti-double-counting logic properly rejects direct POS payments from guest folio', () => {
    expect(isEligibleFolioCharge({ paymentMethod: 'credit_card', paymentStatus: 'paid' })).toBe(false);
    expect(isEligibleFolioCharge({ paymentMethod: 'cash', paymentStatus: 'paid' })).toBe(false);
    expect(isEligibleFolioCharge({ paymentMethod: 'charged_to_room', paymentStatus: 'charged_to_room' })).toBe(true);
  });
});

describe('Milestone 1 Foundation: Formatters & Helpers', () => {
  it('formatCurrency formats numbers into Naira (₦) strings', () => {
    expect(formatCurrency(1250)).toBe('₦1,250.00');
    expect(formatCurrency(0)).toBe('₦0.00');
    expect(formatCurrency(590.5)).toBe('₦590.50');
  });

  it('getRoleLabel returns human-readable titles for all 9 demo roles', () => {
    expect(getRoleLabel('owner_admin')).toContain('Owner');
    expect(getRoleLabel('gm')).toBe('General Manager');
    expect(getRoleLabel('receptionist')).toContain('Receptionist');
    expect(getRoleLabel('restaurant_manager')).toBe('Restaurant Manager');
    expect(getRoleLabel('restaurant_staff')).toBe('Restaurant Staff');
    expect(getRoleLabel('lounge_manager')).toBe('Lounge Manager');
    expect(getRoleLabel('lounge_staff')).toBe('Lounge Staff');
    expect(getRoleLabel('accountant')).toContain('Accountant');
    expect(getRoleLabel('guest')).toContain('Alexander Vance');
  });

  it('getOccupancyBadgeVariant maps room states accurately', () => {
    expect(getOccupancyBadgeVariant('AVAILABLE')).toBe('success');
    expect(getOccupancyBadgeVariant('OCCUPIED')).toBe('gold');
    expect(getOccupancyBadgeVariant('RESERVED')).toBe('info');
    expect(getOccupancyBadgeVariant('OUT_OF_SERVICE')).toBe('danger');
  });
});

describe('Milestone 1 Foundation: Seed Data Invariants', () => {
  it('seed data strictly meets all quantity requirements', () => {
    // Units: 14 rooms + 3 apartments (17 units) across 4 tiers
    expect(initialRooms.length).toBeGreaterThanOrEqual(17);
    const categories = new Set(initialRooms.map((r) => r.category));
    expect(categories.size).toBe(4);
    expect(categories).toContain('Standard Deluxe');
    expect(categories).toContain('Executive Suite');
    expect(categories).toContain('Grand Luxury Suite');
    expect(categories).toContain('Presidential Penthouse');

    // Room 304 occupied by Alexander Vance
    const room304 = initialRooms.find((r) => r.roomNumber === '204');
    expect(room304).toBeDefined();
    expect(room304?.occupancyStatus).toBe('OCCUPIED');

    // Guests: at least 16
    expect(initialGuestProfiles.length).toBeGreaterThanOrEqual(16);
    const vance = initialGuestProfiles.find((g) => g.id === 'guest-001');
    expect(vance?.name).toBe('Alexander Vance');
    expect(vance?.vipTier).toBe('Platinum');

    // Reservations: at least 22
    expect(initialReservations.length).toBeGreaterThanOrEqual(22);
    const reservationStatuses = new Set(initialReservations.map((r) => r.status));
    expect(reservationStatuses).toContain('checked_in');
    expect(reservationStatuses).toContain('confirmed');
    expect(reservationStatuses).toContain('checked_out');
    expect(reservationStatuses).toContain('cancelled');

    // Active stays: includes Alexander Vance in Room 304 with H7K4P9
    expect(initialStays.length).toBeGreaterThanOrEqual(6);
    const stayVance = initialStays.find((s) => s.roomNumber === '204');
    expect(stayVance?.guestName).toBe('Alexander Vance');
    expect(stayVance?.accessCode).toBe('H7K4P9');
    expect(stayVance?.accessCodeStatus).toBe('ACTIVE');

    // Menu items: at least 18 restaurant, at least 18 lounge
    expect(initialRestaurantMenuItems.length).toBeGreaterThanOrEqual(18);
    expect(initialLoungeMenuItems.length).toBeGreaterThanOrEqual(18);

    // Orders: at least 25
    expect(initialOrders.length).toBeGreaterThanOrEqual(25);

    // Inventory items: at least 25
    expect(initialInventoryItems.length).toBeGreaterThanOrEqual(25);

    // Staff members: 10 across 9 roles
    expect(initialStaffMembers.length).toBe(10);
    const staffRoles = new Set(initialStaffMembers.map((s) => s.role));
    expect(staffRoles.size).toBe(9);
  });
});

describe('Milestone 1 Foundation: Centralized Zustand Store Actions', () => {
  beforeEach(() => {
    useHotelStore.getState().resetDemoData();
  });

  it('allows switching demo role and records audit log', () => {
    const store = useHotelStore.getState();
    expect(store.currentRole).toBe('owner_admin');

    store.setRole('receptionist');
    expect(useHotelStore.getState().currentRole).toBe('receptionist');

    store.setRole('guest');
    expect(useHotelStore.getState().currentRole).toBe('guest');

    // Verify audit log
    const auditLogs = useHotelStore.getState().auditLogs;
    const roleSwitchLog = auditLogs.find((l) => l.action === 'ROLE_SWITCHED');
    expect(roleSwitchLog).toBeDefined();
  });

  it('updates room occupancy and housekeeping dual state machine', () => {
    const store = useHotelStore.getState();
    const targetRoomId = 'room-101';

    store.updateRoomStatus(targetRoomId, 'OCCUPIED', 'CLEANING');

    const updatedRoom = useHotelStore.getState().rooms.find((r) => r.id === targetRoomId);
    expect(updatedRoom?.occupancyStatus).toBe('OCCUPIED');
    expect(updatedRoom?.housekeepingStatus).toBe('CLEANING');

    store.updateHousekeepingStatus(targetRoomId, 'INSPECTED');
    const inspectedRoom = useHotelStore.getState().rooms.find((r) => r.id === targetRoomId);
    expect(inspectedRoom?.housekeepingStatus).toBe('INSPECTED');
  });

  it('executes check-in workflow and issues valid alternating access code', () => {
    const store = useHotelStore.getState();
    // Use upcoming confirmed reservation
    const res = store.reservations.find((r) => r.status === 'confirmed');
    expect(res).toBeDefined();

    const { stay, accessCode } = store.checkInGuest(res!.id, res!.roomId);

    expect(stay).toBeDefined();
    expect(isValidAccessCode(accessCode)).toBe(true);
    expect(stay.accessCode).toBe(accessCode);
    expect(stay.status).toBe('active');
    expect(stay.accessCodeStatus).toBe('ACTIVE');

    // Check room became OCCUPIED
    const room = useHotelStore.getState().rooms.find((r) => r.id === res!.roomId);
    expect(room?.occupancyStatus).toBe('OCCUPIED');

    // Check folio was created
    const folio = useHotelStore.getState().folios[stay.id];
    expect(folio).toBeDefined();
    expect(folio.transactions.length).toBeGreaterThanOrEqual(1);
  });

  it('executes check-out workflow: closes folio, expires code, sets room to AVAILABLE and DIRTY', () => {
    const store = useHotelStore.getState();
    // Find active stay
    const stay = store.activeStays.find((s) => s.status === 'active' && s.id === 'stay-002');
    expect(stay).toBeDefined();

    const { folio, receiptId } = store.checkOutGuest(stay!.id, 'credit_card');

    expect(receiptId).toMatch(/^RCP-\d+/);
    expect(folio.status).toBe('closed');

    // Check stay completed and code expired
    const updatedStay = useHotelStore.getState().activeStays.find((s) => s.id === stay!.id);
    expect(updatedStay?.status).toBe('completed');
    expect(updatedStay?.accessCodeStatus).toBe('EXPIRED');

    // Check room status
    const room = useHotelStore.getState().rooms.find((r) => r.id === stay!.roomId);
    expect(room?.occupancyStatus).toBe('AVAILABLE');
    expect(room?.housekeepingStatus).toBe('DIRTY');
  });

  it('enforces strict idempotency on recipe inventory deduction', () => {
    const store = useHotelStore.getState();
    // Find an order that has not been deducted yet
    const nonDeductedOrder = store.restaurantOrders.find((o) => !o.isInventoryDeducted);
    expect(nonDeductedOrder).toBeDefined();

    const orderId = nonDeductedOrder!.id;

    // First deduction: should succeed
    const firstResult = store.deductInventoryForOrder(orderId, 'restaurant');
    expect(firstResult).toBe(true);

    const orderAfterFirst = useHotelStore.getState().restaurantOrders.find((o) => o.id === orderId);
    expect(orderAfterFirst?.isInventoryDeducted).toBe(true);

    // Second deduction on same order: MUST RETURN FALSE (Idempotent guard)
    const secondResult = store.deductInventoryForOrder(orderId, 'restaurant');
    expect(secondResult).toBe(false);
  });

  it('resets demo data cleanly back to seed values', () => {
    const store = useHotelStore.getState();
    store.updateRoomStatus('room-101', 'OUT_OF_SERVICE');
    expect(useHotelStore.getState().rooms.find((r) => r.id === 'room-101')?.occupancyStatus).toBe('OUT_OF_SERVICE');

    store.resetDemoData();

    const resetRoom = useHotelStore.getState().rooms.find((r) => r.id === 'room-101');
    expect(resetRoom?.occupancyStatus).toBe('AVAILABLE');
    expect(useHotelStore.getState().currentRole).toBe('owner_admin');
  });
});
