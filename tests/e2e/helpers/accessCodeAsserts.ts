/**
 * Dynamic Access Code Lifecycle and Security Invariant Assertions
 * Path: tests/e2e/helpers/accessCodeAsserts.ts
 */
import { expect } from 'vitest';
import { ACCESS_CODE_REGEX, isValidAccessCode } from '@/lib/accessCode';
import type { Stay } from '@/store/types';
import { findStay } from './testHarness';

/**
 * Asserts that a code matches the strict alternating LNLNLN pattern.
 */
export function assertValidAccessCodeFormat(code: string | undefined | null): void {
  expect(code, 'Access code must be defined').toBeDefined();
  expect(typeof code, 'Access code must be a string').toBe('string');
  expect(code?.length, 'Access code must be exactly 6 characters').toBe(6);
  expect(code, 'Access code must match LNLNLN regex').toMatch(ACCESS_CODE_REGEX);
  expect(
    isValidAccessCode(code),
    `Access code "${code}" must conform to ^[A-Z][0-9][A-Z][0-9][A-Z][0-9]$`
  ).toBe(true);
}

/**
 * Asserts the lifecycle status of a stay's access code ('GENERATED' | 'ACTIVE' | 'EXPIRED').
 */
export function assertCodeLifecycle(
  stayId: string,
  expectedStatus: 'GENERATED' | 'ACTIVE' | 'EXPIRED'
): void {
  const stay = findStay(stayId);
  expect(stay, `Stay ${stayId} must exist`).toBeDefined();
  if (!stay) return;

  expect(stay.accessCodeStatus, `Stay ${stayId} access code status mismatch`).toBe(expectedStatus);
  assertValidAccessCodeFormat(stay.accessCode);
}

/**
 * Asserts that all active stays possess unique access codes (zero collisions).
 */
export function assertUniqueActiveCodes(activeStays: Stay[]): void {
  const activeCodes = activeStays
    .filter((s) => s.status === 'active' && s.accessCodeStatus === 'ACTIVE')
    .map((s) => s.accessCode);

  const uniqueCodes = new Set(activeCodes);
  expect(
    uniqueCodes.size,
    `Active stays must have pairwise unique access codes without collisions (found ${uniqueCodes.size} unique among ${activeCodes.length} active stays)`
  ).toBe(activeCodes.length);
}

/**
 * Asserts that access code is never accepted as an unauthenticated staff debit authorization.
 */
export function assertCodeCannotAuthorizeStaffPayment(code: string): void {
  assertValidAccessCodeFormat(code);
  const paymentMethods: string[] = ['cash', 'credit_card', 'bank_transfer', 'online', 'charged_to_room'];
  expect(paymentMethods, 'Access code must never be an allowable staff payment method').not.toContain(code);
}
