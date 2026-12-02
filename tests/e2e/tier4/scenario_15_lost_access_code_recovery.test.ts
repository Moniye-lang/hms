/**
 * Tier 4 - Scenario 15: Lost Access Code Recovery & Re-Issuance
 * Path: tests/e2e/tier4/scenario_15_lost_access_code_recovery.test.ts
 *
 * Description from TEST_INFRA.md:
 * Guest forgets access code -> Verification of guest credentials ->
 * Simulated regeneration generates new valid LNLNLN code ->
 * Old code invalidated -> Audit log records re-issuance.
 * Features: F9, F22, F28
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useHotelStore } from '@/store';
import {
  resetTestStore,
  getStore,
  findStay,
} from '../helpers/testHarness';
import {
  assertValidAccessCodeFormat,
  assertCodeLifecycle,
} from '../helpers/accessCodeAsserts';
import { generateUniqueAccessCode } from '@/lib/accessCode';

describe('Tier 4 - Scenario 15: Lost Access Code Recovery & Re-Issuance', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('should verify guest credentials, regenerate new LNLNLN code, invalidate old code, and audit re-issuance', () => {
    const store = getStore();

    // 1. Initial State: Active stay with existing access code (e.g. Alexander Vance, Room 304, H7K4P9)
    const stay = findStay('guest-001');
    expect(stay, 'Active stay for guest-001 must exist').toBeDefined();
    const oldCode = stay!.accessCode;
    expect(oldCode).toBe('H7K4P9');
    assertValidAccessCodeFormat(oldCode);
    assertCodeLifecycle(stay!.id, 'ACTIVE');

    // 2. Guest requests access code recovery at Front Desk / Guest Portal
    store.setRole('receptionist');

    interface RecoveryRequest {
      stayId: string;
      guestName: string;
      roomNumber: string;
      verificationEmail: string;
    }

    const verifyCredentialsAndReissueCode = (request: RecoveryRequest) => {
      const currentStay = findStay(request.stayId);
      if (!currentStay || currentStay.status !== 'active') {
        return { success: false, error: 'No active stay found for the specified ID.' };
      }

      // Verify guest credentials
      if (
        currentStay.guestName.toLowerCase() !== request.guestName.toLowerCase() ||
        currentStay.roomNumber !== request.roomNumber
      ) {
        return { success: false, error: 'Verification failed: Guest name or room number mismatch.' };
      }

      // Generate new unique alternating LNLNLN access code
      const currentActiveStays = getStore().activeStays;
      const newCode = generateUniqueAccessCode(currentActiveStays);

      // Invalidate old code and update stay with new active code
      useHotelStore.setState((s) => ({
        activeStays: s.activeStays.map((st) =>
          st.id === request.stayId
            ? {
                ...st,
                accessCode: newCode,
                accessCodeStatus: 'ACTIVE',
              }
            : st
        ),
      }));

      // Record audit trail
      store.recordAudit({
        userId: store.currentUser.id,
        userName: store.currentUser.name,
        role: store.currentRole,
        action: 'ACCESS_CODE_REISSUED',
        department: 'front_desk',
        details: `Re-issued room access code for ${currentStay.guestName} (Room ${currentStay.roomNumber}). Old code invalidated, new code issued.`,
        targetId: currentStay.id,
      });

      // Dispatch notification
      store.addNotification({
        type: 'system',
        title: 'Access Code Re-Issued',
        message: `New access code for Room ${currentStay.roomNumber} has been issued to ${currentStay.guestName}.`,
        priority: 'high',
      });

      return { success: true, newCode };
    };

    // 3. Test Invalid Credential Rejection
    const invalidAttempt = verifyCredentialsAndReissueCode({
      stayId: stay!.id,
      guestName: 'Impostor Guest',
      roomNumber: '204',
      verificationEmail: 'impostor@example.com',
    });
    expect(invalidAttempt.success).toBe(false);
    expect(invalidAttempt.error).toContain('Verification failed');

    // Verify stay's code remained unchanged after failed attempt
    const stayAfterFailed = findStay(stay!.id);
    expect(stayAfterFailed?.accessCode).toBe(oldCode);

    // 4. Test Valid Credential Verification and Code Re-Issuance
    const validRecovery = verifyCredentialsAndReissueCode({
      stayId: stay!.id,
      guestName: 'Alexander Vance',
      roomNumber: '204',
      verificationEmail: 'alexander.vance@vancetech.com',
    });

    expect(validRecovery.success).toBe(true);
    const newCode = validRecovery.newCode!;
    expect(newCode).toBeDefined();

    // 5. Invariant Assertions:
    // New code matches strict alternating LNLNLN format
    assertValidAccessCodeFormat(newCode);
    // New code is distinct from old code
    expect(newCode).not.toBe(oldCode);

    // Stay record in store reflects new active code
    const updatedStay = findStay(stay!.id);
    expect(updatedStay?.accessCode).toBe(newCode);
    expect(updatedStay?.accessCodeStatus).toBe('ACTIVE');

    // 6. Old code invalidation verification:
    // If a door lock attempts authentication with the old code, it is rejected
    const validateDoorAccess = (attemptedCode: string, targetStayId: string): boolean => {
      const activeStay = findStay(targetStayId);
      return Boolean(activeStay && activeStay.status === 'active' && activeStay.accessCode === attemptedCode);
    };

    expect(validateDoorAccess(oldCode, stay!.id), 'Old invalidated code must be rejected at door lock').toBe(false);
    expect(validateDoorAccess(newCode, stay!.id), 'New active code must be accepted at door lock').toBe(true);

    // 7. Audit Log Trail Verification
    const { auditLogs } = getStore();
    const reissueAudit = auditLogs.find((a) => a.action === 'ACCESS_CODE_REISSUED');
    expect(reissueAudit, 'Audit log must record ACCESS_CODE_REISSUED action').toBeDefined();
    expect(reissueAudit?.targetId).toBe(stay!.id);
    expect(reissueAudit?.details).toContain('Alexander Vance');
  });
});
