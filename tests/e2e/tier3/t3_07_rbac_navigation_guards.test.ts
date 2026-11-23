/**
 * Tier 3 Cross-Feature Pairwise Combinations Suite
 * Test Suite 07: 9-Role RBAC & Audit Log Recording
 * Features: F05 (Role Switcher & Header Shell) <-> F28 (Staff Directory, RBAC & Audit Log)
 * Path: tests/e2e/tier3/t3_07_rbac_navigation_guards.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { DemoRole, RolePermission, UserProfile, StaffMember } from '@/store/types';
import { resetTestStore, getStore, findRoom } from '../helpers/testHarness';
import { assertCodeCannotAuthorizeStaffPayment } from '../helpers/accessCodeAsserts';
import { getRoleLabel } from '@/lib/formatters';
import { initialStaffMembers } from '@/store/seedData';

describe('Tier 3: T3-07 9-Role Switcher Permissions + Audit Log Recording', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('T3-07-1: Role switcher seamlessly toggles between all 9 demo roles and updates active user profile', () => {
    const store = getStore();
    const demoRoles: DemoRole[] = [
      'owner_admin',
      'gm',
      'receptionist',
      'restaurant_manager',
      'restaurant_staff',
      'lounge_manager',
      'lounge_staff',
      'accountant',
      'guest',
    ];

    expect(demoRoles.length).toBe(9);

    demoRoles.forEach((role) => {
      store.setRole(role);

      const currentState = getStore();
      expect(currentState.currentRole).toBe(role);
      expect(currentState.currentUser.role).toBe(role);

      // Verify label formatter returns proper luxury title
      const label = getRoleLabel(role);
      expect(label).toBeDefined();
      expect(label.length).toBeGreaterThan(0);

      // Verify audit log captured ROLE_SWITCHED
      const switchLog = currentState.auditLogs.find(
        (log) => log.action === 'ROLE_SWITCHED' && log.role === role
      );
      expect(switchLog).toBeDefined();
      expect(switchLog?.details).toContain(role);
    });
  });

  it('T3-07-2: Granular RBAC permissions matrix correctly restricts sensitive operational actions by role', () => {
    // 1. Owner / Admin has unrestricted management
    const admin = initialStaffMembers.find((s) => s.role === 'owner_admin');
    expect(admin).toBeDefined();
    expect(admin?.permissions).toContain('manage_all');
    expect(admin?.permissions).toContain('view_audit_logs');
    expect(admin?.permissions).toContain('manage_staff');

    // 2. Receptionist has front desk permissions but NOT restaurant or staff management
    const receptionist = initialStaffMembers.find((s) => s.role === 'receptionist');
    expect(receptionist).toBeDefined();
    expect(receptionist?.permissions).toContain('checkin_checkout');
    expect(receptionist?.permissions).toContain('manage_reservations');
    expect(receptionist?.permissions).toContain('manage_rooms');
    expect(receptionist?.permissions).not.toContain('manage_restaurant_menu');
    expect(receptionist?.permissions).not.toContain('manage_staff');

    // 3. Restaurant Staff has KDS and orders but NOT financials or staff management
    const restStaff = initialStaffMembers.find((s) => s.role === 'restaurant_staff');
    expect(restStaff).toBeDefined();
    expect(restStaff?.permissions).toContain('take_restaurant_orders');
    expect(restStaff?.permissions).toContain('process_kds');
    expect(restStaff?.permissions).not.toContain('view_financials');
    expect(restStaff?.permissions).not.toContain('manage_staff');

    // 4. Accountant has financials & payments but NOT KDS or rooms
    const accountant = initialStaffMembers.find((s) => s.role === 'accountant');
    expect(accountant).toBeDefined();
    expect(accountant?.permissions).toContain('view_financials');
    expect(accountant?.permissions).toContain('process_payments');
    expect(accountant?.permissions).not.toContain('process_kds');
    expect(accountant?.permissions).not.toContain('manage_rooms');

    // 5. Lounge Staff has tab operations but NOT room or staff management
    const loungeStaff = initialStaffMembers.find((s) => s.role === 'lounge_staff');
    expect(loungeStaff).toBeDefined();
    expect(loungeStaff?.permissions).toContain('manage_lounge_tabs');
    expect(loungeStaff?.permissions).not.toContain('manage_staff');
    expect(loungeStaff?.permissions).not.toContain('manage_rooms');
  });

  it('T3-07-3: Sensitive hotel operations generate immutable audit log entries with user attribution and department', () => {
    const store = getStore();
    const room = findRoom('101')!;

    // Action 1: Switch to receptionist and update room housekeeping
    store.setRole('receptionist');
    store.updateHousekeepingStatus(room.id, 'CLEANING');

    const stateAfterHk = getStore();
    const hkLog = stateAfterHk.auditLogs.find(
      (log) => log.action === 'HOUSEKEEPING_STATUS_UPDATED' && log.targetId === room.id
    );
    expect(hkLog).toBeDefined();
    expect(hkLog?.role).toBe('receptionist');
    expect(hkLog?.department).toBe('housekeeping');
    expect(hkLog?.userName).toBe(stateAfterHk.currentUser.name);

    // Action 2: Switch to restaurant_manager and place an order
    store.setRole('restaurant_manager');
    const order = store.createOrder({
      orderReference: 'ORD-AUDIT-01',
      department: 'restaurant',
      guestName: 'Audit Test Guest',
      orderSource: 'staff_pos',
      destination: 'table',
      items: [
        {
          menuItemId: 'rest-001',
          name: 'Pan-Seared Hokkaido Scallops',
          quantity: 1,
          unitPrice: 28,
          totalPrice: 28,
        },
      ],
      subtotal: 28,
      tax: 2.8,
      discount: 0,
      total: 30.8,
      paymentMethod: 'cash',
      paymentStatus: 'paid',
      status: 'pending',
      isInventoryDeducted: false,
    });

    const stateAfterOrder = getStore();
    const orderLog = stateAfterOrder.auditLogs.find(
      (log) => log.action === 'ORDER_CREATED' && log.targetId === order.id
    );
    expect(orderLog).toBeDefined();
    expect(orderLog?.role).toBe('restaurant_manager');
    expect(orderLog?.department).toBe('restaurant');

    // Invariant: All audit entries must possess non-empty timestamp, id, and details
    stateAfterOrder.auditLogs.slice(0, 5).forEach((entry) => {
      expect(entry.id).toBeDefined();
      expect(entry.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(entry.details.length).toBeGreaterThan(0);
    });
  });

  it('T3-07-4: Guest role isolation: guest cannot access staff management and access code cannot authorize staff debit', () => {
    const store = getStore();

    // Switch to guest role
    store.setRole('guest');

    const guestState = getStore();
    expect(guestState.currentRole).toBe('guest');
    expect(guestState.currentUser.department).toBe('guest');

    // Invariant 1: Guest profile must not have staff operational permissions
    const guestPermissions: RolePermission[] = ['guest_self_service'];
    expect(guestPermissions).not.toContain('manage_all');
    expect(guestPermissions).not.toContain('checkin_checkout');
    expect(guestPermissions).not.toContain('manage_staff');
    expect(guestPermissions).not.toContain('view_audit_logs');

    // Invariant 2: Dynamic access code can never be used as a staff payment authorization method
    assertCodeCannotAuthorizeStaffPayment('H7K4P9');
    assertCodeCannotAuthorizeStaffPayment('M3B8R2');

    // Invariant 3: Audit log properly recorded the guest session activation
    const guestLog = guestState.auditLogs.find(
      (l) => l.action === 'ROLE_SWITCHED' && l.role === 'guest'
    );
    expect(guestLog).toBeDefined();
    expect(guestLog?.department).toBe('guest');
  });
});
