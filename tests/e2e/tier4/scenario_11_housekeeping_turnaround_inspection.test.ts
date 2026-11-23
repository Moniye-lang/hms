/**
 * Tier 4 - Scenario 11: Housekeeping Turnaround & Inspection
 * Path: tests/e2e/tier4/scenario_11_housekeeping_turnaround_inspection.test.ts
 *
 * Description from TEST_INFRA.md:
 * Shift turnaround: DIRTY -> CLEANING -> CLEAN -> INSPECTED ->
 * Reception KPIs update dynamically -> Room availability restores in public catalog.
 * Features: F10, F11, F28
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  resetTestStore,
  getStore,
  findRoom,
} from '../helpers/testHarness';

describe('Tier 4 - Scenario 11: Housekeeping Turnaround & Inspection', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('should transition room housekeeping lifecycle (DIRTY -> CLEANING -> CLEAN -> INSPECTED), update KPIs dynamically, and restore catalog availability', () => {
    const store = getStore();

    // 1. Initial State: Prepare a room in DIRTY state (e.g. Room 105)
    const targetRoomNumber = '105';
    const room = findRoom(targetRoomNumber);
    expect(room, `Room ${targetRoomNumber} must exist`).toBeDefined();

    // Set initial dirty state following guest departure
    store.updateRoomStatus(room!.id, 'AVAILABLE', 'DIRTY');

    // Calculate initial reception housekeeping KPIs across all 24 rooms
    const computeHousekeepingKPIs = () => {
      const { rooms } = getStore();
      return {
        total: rooms.length,
        dirty: rooms.filter((r) => r.housekeepingStatus === 'DIRTY').length,
        cleaning: rooms.filter((r) => r.housekeepingStatus === 'CLEANING').length,
        clean: rooms.filter((r) => r.housekeepingStatus === 'CLEAN').length,
        inspected: rooms.filter((r) => r.housekeepingStatus === 'INSPECTED').length,
        availableAndReady: rooms.filter(
          (r) => r.occupancyStatus === 'AVAILABLE' && (r.housekeepingStatus === 'CLEAN' || r.housekeepingStatus === 'INSPECTED')
        ).length,
      };
    };

    const initialKPIs = computeHousekeepingKPIs();
    expect(initialKPIs.dirty).toBeGreaterThan(0);

    // 2. Stage 1: Housekeeper begins cleaning
    store.setRole('receptionist'); // Maria Santos (Housekeeping department)
    store.updateHousekeepingStatus(room!.id, 'CLEANING');

    const roomInCleaning = findRoom(targetRoomNumber);
    expect(roomInCleaning?.housekeepingStatus).toBe('CLEANING');

    const kpisDuringCleaning = computeHousekeepingKPIs();
    expect(kpisDuringCleaning.cleaning).toBe(initialKPIs.cleaning + 1);
    expect(kpisDuringCleaning.dirty).toBe(initialKPIs.dirty - 1);

    // 3. Stage 2: Housekeeper completes cleaning
    store.updateHousekeepingStatus(room!.id, 'CLEAN');

    const roomClean = findRoom(targetRoomNumber);
    expect(roomClean?.housekeepingStatus).toBe('CLEAN');

    const kpisAfterClean = computeHousekeepingKPIs();
    expect(kpisAfterClean.clean).toBe(initialKPIs.clean + 1);
    expect(kpisAfterClean.cleaning).toBe(initialKPIs.cleaning);

    // 4. Stage 3: Housekeeping Supervisor / Inspector inspects room
    store.updateHousekeepingStatus(room!.id, 'INSPECTED');

    const roomInspected = findRoom(targetRoomNumber);
    expect(roomInspected?.housekeepingStatus).toBe('INSPECTED');

    const kpisAfterInspection = computeHousekeepingKPIs();
    expect(kpisAfterInspection.inspected).toBe(initialKPIs.inspected + 1);
    expect(kpisAfterInspection.clean).toBe(initialKPIs.clean);

    // 5. Stage 4: Reception confirms room status and restores availability in public booking catalog
    store.updateRoomStatus(room!.id, 'AVAILABLE', 'INSPECTED');

    const finalRoom = findRoom(targetRoomNumber);
    expect(finalRoom?.occupancyStatus).toBe('AVAILABLE');
    expect(finalRoom?.housekeepingStatus).toBe('INSPECTED');

    // 6. Dynamic KPI Verification:
    // Available & Ready rooms incremented by exactly 1
    const finalKPIs = computeHousekeepingKPIs();
    expect(finalKPIs.availableAndReady).toBe(initialKPIs.availableAndReady + 1);

    // 7. Verify Public Catalog Query Filter:
    // Public booking catalog filters for rooms with occupancyStatus === 'AVAILABLE'
    const availableCatalogRooms = getStore().rooms.filter(
      (r) => r.occupancyStatus === 'AVAILABLE' && r.housekeepingStatus === 'INSPECTED'
    );
    const roomInCatalog = availableCatalogRooms.find((r) => r.roomNumber === targetRoomNumber);
    expect(roomInCatalog, 'Room 105 must be present in available inspected catalog').toBeDefined();

    // 8. Audit Trail Verification:
    const { auditLogs } = getStore();
    const cleaningAudit = auditLogs.find(
      (a) => a.action === 'HOUSEKEEPING_STATUS_UPDATED' && a.details.includes('CLEANING') && a.targetId === room!.id
    );
    const cleanAudit = auditLogs.find(
      (a) => a.action === 'HOUSEKEEPING_STATUS_UPDATED' && a.details.includes('CLEAN') && a.targetId === room!.id
    );
    const inspectedAudit = auditLogs.find(
      (a) => a.action === 'HOUSEKEEPING_STATUS_UPDATED' && a.details.includes('INSPECTED') && a.targetId === room!.id
    );

    expect(cleaningAudit, 'CLEANING audit entry must exist').toBeDefined();
    expect(cleanAudit, 'CLEAN audit entry must exist').toBeDefined();
    expect(inspectedAudit, 'INSPECTED audit entry must exist').toBeDefined();
  });
});
