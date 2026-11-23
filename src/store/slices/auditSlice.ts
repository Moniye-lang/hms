/**
 * Audit Logging Slice
 */

import type { StateCreator } from 'zustand';
import type { HotelState, AuditLogEntry } from '../types';
import { initialAuditLogs } from '../seedData';

export interface AuditSlice {
  auditLogs: AuditLogEntry[];
  recordAudit: (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => void;
}

export const createAuditSlice: StateCreator<HotelState, [], [], AuditSlice> = (set) => ({
  auditLogs: initialAuditLogs,

  recordAudit: (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => {
    const id = `audit-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newEntry: AuditLogEntry = {
      ...entry,
      id,
      timestamp: new Date().toISOString(),
    };

    set((state) => ({
      auditLogs: [newEntry, ...state.auditLogs],
    }));
  },
});
