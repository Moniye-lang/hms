/**
 * Tier 4 - Scenario 13: Daily Night Audit & KPI Reconciliation
 * Path: tests/e2e/tier4/scenario_13_daily_night_audit_reconciliation.test.ts
 *
 * Description from TEST_INFRA.md:
 * Night audit: Sum of settled ledger transactions matches revenue reports across
 * Accommodation, Dining, and Lounge; ADR and RevPAR accurately computed.
 * Features: F10, F26, F29
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  resetTestStore,
  getStore,
} from '../helpers/testHarness';
import { roundToCents, calculateFolioSummary } from '@/lib/ledgerCalculations';

describe('Tier 4 - Scenario 13: Daily Night Audit & KPI Reconciliation', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('should reconcile settled ledger transactions across departments and accurately compute ADR and RevPAR KPIs', () => {
    const store = getStore();

    // 1. Trigger Night Audit as Accountant / GM
    store.setRole('accountant');

    const { folios, rooms } = getStore();
    const allFolios = Object.values(folios);
    expect(allFolios.length).toBeGreaterThan(0);

    // 2. Departmental Revenue Breakdown Aggregation
    let auditAccommodation = 0;
    let auditDining = 0;
    let auditLounge = 0;
    let auditTaxes = 0;
    let auditDiscounts = 0;
    let auditPayments = 0;
    let auditRefunds = 0;

    for (const folio of allFolios) {
      const summary = calculateFolioSummary(folio);
      auditAccommodation += summary.accommodationCharges;
      auditDining += summary.diningCharges;
      auditLounge += summary.loungeCharges;
      auditTaxes += summary.taxes;
      auditDiscounts += summary.discounts;
      auditPayments += summary.totalPayments;
      auditRefunds += summary.refunds;
    }

    auditAccommodation = roundToCents(auditAccommodation);
    auditDining = roundToCents(auditDining);
    auditLounge = roundToCents(auditLounge);
    auditTaxes = roundToCents(auditTaxes);
    auditDiscounts = roundToCents(auditDiscounts);
    auditPayments = roundToCents(auditPayments);
    auditRefunds = roundToCents(auditRefunds);

    const totalRevenue = roundToCents(auditAccommodation + auditDining + auditLounge);
    expect(totalRevenue).toBeGreaterThan(0);
    expect(auditAccommodation).toBeGreaterThan(0);

    // 3. Raw Ledger Transaction Cross-Check:
    // Assert that sum of individual transactions directly matches aggregated totals
    let rawTxAccommodation = 0;
    let rawTxDining = 0;
    let rawTxLounge = 0;
    let rawTxPayments = 0;

    for (const folio of allFolios) {
      for (const tx of folio.transactions) {
        if (tx.transactionType === 'charge') {
          const desc = (tx.description || '').toLowerCase();
          if (desc.includes('tax') || desc.includes('vat')) {
            // tax
          } else if (tx.department === 'accommodation') {
            rawTxAccommodation += tx.amount;
          } else if (tx.department === 'restaurant') {
            rawTxDining += tx.amount;
          } else if (tx.department === 'lounge') {
            rawTxLounge += tx.amount;
          }
        } else if (tx.transactionType === 'payment') {
          rawTxPayments += tx.amount;
        }
      }
    }

    expect(roundToCents(rawTxAccommodation)).toBe(auditAccommodation);
    expect(roundToCents(rawTxDining)).toBe(auditDining);
    expect(roundToCents(rawTxLounge)).toBe(auditLounge);
    expect(roundToCents(rawTxPayments)).toBe(auditPayments);

    // 4. Hospitality KPI Computation (ADR, RevPAR, Occupancy Rate):
    const totalRooms = rooms.length; // 24
    expect(totalRooms).toBe(17);

    const occupiedRooms = rooms.filter((r) => r.occupancyStatus === 'OCCUPIED').length;
    expect(occupiedRooms).toBeGreaterThan(0);

    // Occupancy Rate = (Occupied Rooms / Total Rooms)
    const occupancyFraction = occupiedRooms / totalRooms;
    const occupancyPercentage = roundToCents(occupancyFraction * 100);
    expect(occupancyPercentage).toBeGreaterThan(0);
    expect(occupancyPercentage).toBeLessThanOrEqual(100);

    // ADR (Average Daily Rate) = Total Accommodation Charges / Occupied Rooms
    const adr = roundToCents(auditAccommodation / occupiedRooms);
    expect(adr).toBeGreaterThan(0);

    // RevPAR (Revenue Per Available Room) = Total Accommodation Charges / Total Rooms
    const revpar = roundToCents(auditAccommodation / totalRooms);
    expect(revpar).toBeGreaterThan(0);

    // Golden Hospitality Mathematical Invariant: RevPAR == ADR * (Occupancy Fraction)
    const expectedRevParFromADR = roundToCents(adr * occupancyFraction);
    // Allow slight rounding delta (+/- $0.50 due to roundToCents on intermediate fractions)
    expect(Math.abs(revpar - expectedRevParFromADR)).toBeLessThanOrEqual(0.5);

    // 5. Finalize Night Audit & Record Immutable Audit Trail
    store.recordAudit({
      userId: store.currentUser.id,
      userName: store.currentUser.name,
      role: 'accountant',
      action: 'NIGHT_AUDIT_COMPLETED',
      department: 'accounting',
      details: `Night audit completed. Total Revenue: $${totalRevenue.toFixed(2)} (Acc: $${auditAccommodation.toFixed(2)}, Dining: $${auditDining.toFixed(2)}, Lounge: $${auditLounge.toFixed(2)}). ADR: $${adr.toFixed(2)}, RevPAR: $${revpar.toFixed(2)}, Occupancy: ${occupancyPercentage}%`,
    });

    const { auditLogs } = getStore();
    const auditRecord = auditLogs.find((a) => a.action === 'NIGHT_AUDIT_COMPLETED');
    expect(auditRecord).toBeDefined();
    expect(auditRecord?.details).toContain(`Total Revenue: $${totalRevenue.toFixed(2)}`);
  });
});
