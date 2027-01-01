/**
 * The Grand Paramount Hotel Management System
 * Luxury Formatters and Visual Helpers
 */

import type {
  RoomOccupancyStatus,
  HousekeepingStatus,
  OrderPreparationStatus,
  PaymentStatus,
  ReservationStatus,
  DemoRole,
} from '@/store/types';

/**
 * Formats a numerical value into Nigerian Naira (₦) currency representation.
 * Example: 125000 -> "₦125,000.00"
 */
export function formatCurrency(amount: number): string {
  if (isNaN(amount) || amount === null || amount === undefined) {
    return '₦0.00';
  }
  const absFormatted = Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return amount < 0 ? `-₦${absFormatted}` : `₦${absFormatted}`;
}

/**
 * Formats standard ISO/YYYY-MM-DD date strings into human-friendly luxury formats.
 * Example: "2026-11-14" -> "Nov 14, 2026"
 */
export function formatDate(dateString?: string | null): string {
  if (!dateString) return '—';
  try {
    const trimmed = dateString.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const date = new Date(`${trimmed}T12:00:00Z`);
      if (isNaN(date.getTime())) return dateString;
      return new Intl.DateTimeFormat('en-US', {
        timeZone: 'UTC',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(date);
    }
    const date = new Date(trimmed);
    if (isNaN(date.getTime())) return dateString;
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  } catch {
    return dateString;
  }
}

/**
 * Formats ISO strings into time.
 * Example: "2026-11-14T15:30:00Z" -> "3:30 PM"
 */
export function formatTime(dateString?: string | null): string {
  if (!dateString) return '—';
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return dateString;
  }
}

/**
 * Formats ISO strings into full date and time.
 * Example: "Nov 14, 2026, 3:30 PM"
 */
export function formatDateTime(dateString?: string | null): string {
  if (!dateString) return '—';
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return dateString;
  }
}

/**
 * Returns human-readable role labels.
 */
export function getRoleLabel(role: DemoRole): string {
  const roleMap: Record<DemoRole, string> = {
    owner_admin: 'Owner / Administrator',
    gm: 'General Manager',
    receptionist: 'Front Desk Receptionist',
    restaurant_manager: 'Restaurant Manager',
    restaurant_staff: 'Restaurant Staff',
    lounge_manager: 'Lounge Manager',
    lounge_staff: 'Lounge Staff',
    accountant: 'Finance / Accountant',
    guest: 'Demo Guest (Alexander Vance)',
  };
  return roleMap[role] || role;
}

/**
 * Returns human-readable department labels.
 */
export function getDepartmentLabel(department: string): string {
  const deptMap: Record<string, string> = {
    front_desk: 'Front Desk',
    housekeeping: 'Housekeeping',
    restaurant: 'Restaurant',
    lounge: 'Lounge',
    accounting: 'Accounting',
    management: 'Management',
    guest: 'Guest Services',
    accommodation: 'Accommodation',
  };
  return deptMap[department] || department;
}

/**
 * Returns status badge variant for RoomOccupancyStatus.
 */
export function getOccupancyBadgeVariant(status: RoomOccupancyStatus): 'success' | 'warning' | 'info' | 'danger' | 'gold' | 'outline' {
  switch (status) {
    case 'AVAILABLE':
      return 'success';
    case 'OCCUPIED':
      return 'gold';
    case 'RESERVED':
      return 'info';
    case 'OUT_OF_SERVICE':
      return 'danger';
    default:
      return 'outline';
  }
}

/**
 * Returns status badge variant for HousekeepingStatus.
 */
export function getHousekeepingBadgeVariant(status: HousekeepingStatus): 'success' | 'warning' | 'info' | 'danger' | 'gold' | 'outline' {
  switch (status) {
    case 'CLEAN':
      return 'success';
    case 'INSPECTED':
      return 'gold';
    case 'CLEANING':
      return 'info';
    case 'DIRTY':
      return 'warning';
    default:
      return 'outline';
  }
}

/**
 * Returns status badge variant for OrderPreparationStatus.
 */
export function getOrderBadgeVariant(status: OrderPreparationStatus | string): 'success' | 'warning' | 'info' | 'danger' | 'gold' | 'outline' {
  switch (status) {
    case 'delivered':
      return 'success';
    case 'ready':
      return 'gold';
    case 'preparing':
      return 'info';
    case 'accepted':
      return 'warning';
    case 'pending':
      return 'outline';
    case 'cancelled':
      return 'danger';
    default:
      return 'outline';
  }
}

/**
 * Returns status badge variant for PaymentStatus.
 */
export function getPaymentBadgeVariant(status: PaymentStatus): 'success' | 'warning' | 'info' | 'danger' | 'gold' | 'outline' {
  switch (status) {
    case 'paid':
      return 'success';
    case 'charged_to_room':
      return 'gold';
    case 'partially_paid':
      return 'warning';
    case 'pending':
      return 'info';
    case 'refunded':
      return 'danger';
    default:
      return 'outline';
  }
}

/**
 * Returns status badge variant for ReservationStatus.
 */
export function getReservationBadgeVariant(status: ReservationStatus): 'success' | 'warning' | 'info' | 'danger' | 'gold' | 'outline' {
  switch (status) {
    case 'pending':
      return 'warning';
    case 'checked_in':
      return 'gold';
    case 'confirmed':
      return 'success';
    case 'checked_out':
      return 'info';
    case 'cancelled':
      return 'danger';
    default:
      return 'outline';
  }
}
