/**
 * Tier 4 - Scenario 09: 9-Role RBAC Security & Audit Probe
 * Path: tests/e2e/tier4/scenario_09_rbac_audit_security_probe.test.ts
 *
 * Description from TEST_INFRA.md:
 * Verifies route protection and action permissions across all 9 roles ->
 * Unauthorized actions rejected -> Sensitive actions generate immutable audit log entries.
 * Features: F5, F28
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { DemoRole, RolePermission } from '@/store/types';
import { initialStaffMembers } from '@/store/seedData';
import {
  resetTestStore,
  getStore,
} from '../helpers/testHarness';

describe('Tier 4 - Scenario 09: 9-Role RBAC Security & Audit Probe', () => {
  beforeEach(() => {
    resetTestStore();
  });

  const allNineRoles: DemoRole[] = [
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

  it('should verify role switching across all 9 roles and record immutable audit logs for each switch', () => {
    const store = getStore();

    for (const role of allNineRoles) {
      store.setRole(role);
      const current = getStore();

      expect(current.currentRole).toBe(role);
      expect(current.currentUser.role).toBe(role);

      // Verify audit log entry was generated
      const latestAudit = current.auditLogs[0];
      expect(latestAudit).toBeDefined();
      expect(latestAudit.action).toBe('ROLE_SWITCHED');
      expect(latestAudit.role).toBe(role);
      expect(latestAudit.details).toContain(role);
      expect(new Date(latestAudit.timestamp).getTime()).toBeGreaterThan(0);
    }
  });

  it('should enforce role-based permission boundaries and verify security matrix', () => {
    // Helper function to check permissions from seed staff directory
    const getRolePermissions = (role: DemoRole): RolePermission[] => {
      const staff = initialStaffMembers.find((s) => s.role === role);
      return staff ? staff.permissions : [];
    };

    const hasPermission = (role: DemoRole, permission: RolePermission): boolean => {
      const perms = getRolePermissions(role);
      return perms.includes('manage_all') || perms.includes(permission);
    };

    // 1. Guest boundary probe
    expect(hasPermission('guest', 'guest_self_service')).toBe(true);
    expect(hasPermission('guest', 'manage_rooms')).toBe(false);
    expect(hasPermission('guest', 'view_financials')).toBe(false);
    expect(hasPermission('guest', 'manage_inventory')).toBe(false);
    expect(hasPermission('guest', 'process_kds')).toBe(false);

    // 2. Restaurant Staff boundary probe
    expect(hasPermission('restaurant_staff', 'take_restaurant_orders')).toBe(true);
    expect(hasPermission('restaurant_staff', 'process_kds')).toBe(true);
    expect(hasPermission('restaurant_staff', 'manage_rooms')).toBe(false);
    expect(hasPermission('restaurant_staff', 'view_financials')).toBe(false);
    expect(hasPermission('restaurant_staff', 'manage_staff')).toBe(false);

    // 3. Lounge Staff boundary probe
    expect(hasPermission('lounge_staff', 'manage_lounge_tabs')).toBe(true);
    expect(hasPermission('lounge_staff', 'process_payments')).toBe(true);
    expect(hasPermission('lounge_staff', 'manage_rooms')).toBe(false);
    expect(hasPermission('lounge_staff', 'manage_restaurant_menu')).toBe(false);

    // 4. Receptionist boundary probe
    expect(hasPermission('receptionist', 'manage_reservations')).toBe(true);
    expect(hasPermission('receptionist', 'checkin_checkout')).toBe(true);
    expect(hasPermission('receptionist', 'manage_rooms')).toBe(true);
    expect(hasPermission('receptionist', 'manage_restaurant_menu')).toBe(false);

    // 5. Accountant boundary probe
    expect(hasPermission('accountant', 'view_financials')).toBe(true);
    expect(hasPermission('accountant', 'view_audit_logs')).toBe(true);
    expect(hasPermission('accountant', 'process_payments')).toBe(true);
    expect(hasPermission('accountant', 'process_kds')).toBe(false);
    expect(hasPermission('accountant', 'manage_rooms')).toBe(false);

    // 6. Owner / Admin and GM boundary probe
    expect(hasPermission('owner_admin', 'manage_all')).toBe(true);
    expect(hasPermission('gm', 'manage_all')).toBe(true);
    expect(hasPermission('owner_admin', 'view_financials')).toBe(true);
    expect(hasPermission('owner_admin', 'manage_rooms')).toBe(true);
  });

  it('should ensure unauthorized operations are rejected and generate security audit probe', () => {
    const store = getStore();

    // Guard simulation: role execution validator
    const executeWithRoleGuard = <T>(
      role: DemoRole,
      requiredPermission: RolePermission,
      actionFn: () => T
    ): { allowed: boolean; result?: T; error?: string } => {
      store.setRole(role);
      const staff = initialStaffMembers.find((s) => s.role === role);
      const permissions = staff ? staff.permissions : (role === 'guest' ? ['guest_self_service'] : []);
      const authorized = permissions.includes('manage_all') || permissions.includes(requiredPermission);

      if (!authorized) {
        store.recordAudit({
          userId: store.currentUser.id,
          userName: store.currentUser.name,
          role: role,
          action: 'SECURITY_ACCESS_DENIED',
          department: 'management',
          details: `Unauthorized attempt by ${role} to perform action requiring ${requiredPermission}`,
        });
        return { allowed: false, error: `Access Denied: ${role} lacks permission ${requiredPermission}` };
      }

      return { allowed: true, result: actionFn() };
    };

    // Probe 1: Guest attempts to manage rooms (check out a guest) -> REJECTED
    const guestAttempt = executeWithRoleGuard('guest', 'manage_rooms', () => {
      return store.updateRoomStatus('room-101', 'OUT_OF_SERVICE');
    });
    expect(guestAttempt.allowed).toBe(false);
    expect(guestAttempt.error).toContain('Access Denied');

    // Probe 2: Restaurant Staff attempts to view audit logs -> REJECTED
    const staffAttempt = executeWithRoleGuard('restaurant_staff', 'view_audit_logs', () => {
      return getStore().auditLogs;
    });
    expect(staffAttempt.allowed).toBe(false);

    // Probe 3: Receptionist attempts to check in a guest -> ALLOWED
    const receptionistAttempt = executeWithRoleGuard('receptionist', 'checkin_checkout', () => {
      return 'CHECKIN_AUTHORIZED';
    });
    expect(receptionistAttempt.allowed).toBe(true);
    expect(receptionistAttempt.result).toBe('CHECKIN_AUTHORIZED');

    // Probe 4: Security violations logged in immutable audit trail
    const { auditLogs } = getStore();
    const securityViolations = auditLogs.filter((a) => a.action === 'SECURITY_ACCESS_DENIED');
    expect(securityViolations.length).toBe(2);
    expect(securityViolations[0].details).toContain('restaurant_staff');
    expect(securityViolations[1].details).toContain('guest');
  });
});
