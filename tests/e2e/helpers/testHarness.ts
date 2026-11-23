/**
 * Opaque-Box Test Harness for The Grand Paramount Hotel Management System
 * Path: tests/e2e/helpers/testHarness.ts
 */
import type {
  HotelState,
  Room,
  Reservation,
  Stay,
  GuestFolio,
  FoodAndBeverageOrder,
  InventoryItem,
  LoungeTab,
  PaymentMethod,
  OrderPreparationStatus,
  RoomOccupancyStatus,
  HousekeepingStatus,
  ReservationStatus,
  GuestStayStatus,
} from '@/store/types';
import { useHotelStore } from '@/store';

// Helper to access useHotelStore dynamically
export async function getStoreInstance(): Promise<any> {
  const storeModule = await import('@/store');
  return (storeModule as any).useHotelStore || (storeModule as any).default;
}

/**
 * Synchronous state accessor
 */
export function getStore(): HotelState {
  if (useHotelStore && typeof useHotelStore.getState === 'function') {
    return useHotelStore.getState();
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const storeModule = require('@/store');
    const store = storeModule.useHotelStore || storeModule.default;
    return store.getState();
  } catch {
    throw new Error('useHotelStore is not available. Ensure @/store is created and exported.');
  }
}

/**
 * Resets store state to clean initial seed data and clears storage.
 */
export function resetTestStore(): HotelState {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.clear();
  }
  const store = getStore();
  if (typeof store.resetDemoData === 'function') {
    store.resetDemoData();
  }
  return getStore();
}

/**
 * Safely executes an action against current store state.
 */
export function dispatchAction<T>(action: (state: HotelState) => T): T {
  return action(getStore());
}

/* ==========================================================================
   State Query Lookups
   ========================================================================== */

export function findRoom(roomIdOrNumber: string): Room | undefined {
  const { rooms } = getStore();
  return rooms.find((r) => r.id === roomIdOrNumber || r.roomNumber === roomIdOrNumber);
}

export function findReservation(refOrId: string): Reservation | undefined {
  const { reservations } = getStore();
  return reservations.find((r) => r.id === refOrId || r.reference === refOrId);
}

export function findStay(stayIdOrGuestId: string): Stay | undefined {
  const { activeStays } = getStore();
  return activeStays.find((s) => s.id === stayIdOrGuestId || s.guestId === stayIdOrGuestId);
}

export function findFolio(stayId: string): GuestFolio | undefined {
  const { folios } = getStore();
  return folios[stayId];
}

export function findOrder(orderIdOrRef: string, department?: 'restaurant' | 'lounge'): FoodAndBeverageOrder | undefined {
  const { restaurantOrders, loungeOrders } = getStore();
  const searchPool = department === 'restaurant'
    ? restaurantOrders
    : department === 'lounge'
    ? loungeOrders
    : [...restaurantOrders, ...loungeOrders];

  return searchPool.find((o) => o.id === orderIdOrRef || o.orderReference === orderIdOrRef);
}

export function findInventoryItem(itemIdOrName: string): InventoryItem | undefined {
  const { inventory } = getStore();
  return inventory.find((i) => i.id === itemIdOrName || i.name.toLowerCase() === itemIdOrName.toLowerCase());
}

export function findLoungeTab(tabIdOrLocation: string): LoungeTab | undefined {
  const { loungeTabs } = getStore();
  return loungeTabs.find((t) => t.id === tabIdOrLocation || t.seatingLocation === tabIdOrLocation);
}

/* ==========================================================================
   High-Level Workflow Wrappers (Opaque-Box Operations)
   ========================================================================== */

export function createTestReservation(overrides?: Partial<Reservation>): Reservation {
  const store = getStore();
  const defaultReservationData: Omit<Reservation, 'id' | 'createdAt'> = {
    reference: `RES-TEST-${Date.now().toString().slice(-4)}`,
    guestId: 'guest_test_01',
    guestName: 'Jane Doe',
    guestEmail: 'jane.doe@example.com',
    guestPhone: '+1 (555) 019-2834',
    roomId: 'room_101',
    roomNumber: '101',
    roomCategory: 'Standard Deluxe',
    checkInDate: '2026-12-01',
    checkOutDate: '2026-12-04',
    numberOfGuests: 2,
    totalAmount: 600,
    depositPaid: 200,
    paymentStatus: 'partially_paid',
    status: 'confirmed',
    bookingSource: 'direct_web',
  };

  const { id: _unusedId, createdAt: _unusedCreatedAt, ...validOverrides } = overrides || {};
  const reservationData: Omit<Reservation, 'id' | 'createdAt'> = {
    ...defaultReservationData,
    ...validOverrides,
  };

  return store.createReservation(reservationData);
}

export function checkInTestGuest(reservationId: string, assignedRoomId?: string): { stay: Stay; accessCode: string } {
  const store = getStore();
  const res = findReservation(reservationId);
  if (!res) throw new Error(`Reservation not found: ${reservationId}`);
  const targetRoomId = assignedRoomId || res.roomId;
  return store.checkInGuest(res.id, targetRoomId);
}

export function placeRestaurantOrder(
  stay: Stay,
  items: Array<{ menuItemId: string; name: string; quantity: number; unitPrice: number }>,
  paymentMethod: PaymentMethod = 'charged_to_room'
): FoodAndBeverageOrder {
  const store = getStore();
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const tax = Math.round(subtotal * 0.1 * 100) / 100;
  const total = subtotal + tax;

  const orderData: Omit<FoodAndBeverageOrder, 'id' | 'createdAt' | 'updatedAt'> = {
    orderReference: `ORD-R-${Date.now().toString().slice(-4)}`,
    department: 'restaurant',
    guestId: stay.guestId,
    guestName: stay.guestName,
    roomNumber: stay.roomNumber,
    orderSource: 'guest_app',
    destination: 'room',
    items: items.map((i) => ({
      menuItemId: i.menuItemId,
      name: i.name,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      totalPrice: i.quantity * i.unitPrice,
    })),
    subtotal,
    tax,
    discount: 0,
    total,
    paymentMethod,
    paymentStatus: paymentMethod === 'charged_to_room' ? 'charged_to_room' : 'paid',
    status: 'pending',
    isInventoryDeducted: false,
  };

  const createdOrder = store.createOrder(orderData);

  // If charged to room, ensure debit transaction is posted to stay folio (anti-double-counting safe)
  if (paymentMethod === 'charged_to_room') {
    const updatedStore = getStore();
    const currentFolio = updatedStore.folios[stay.id];
    const alreadyPosted = currentFolio?.transactions.some(
      (tx) => tx.referenceId === createdOrder.id || tx.description.includes(createdOrder.orderReference)
    );
    if (!alreadyPosted) {
      store.postLedgerTransaction(stay.id, {
        stayId: stay.id,
        folioId: stay.folioId,
        department: 'restaurant',
        description: `Restaurant Room Service: Order #${createdOrder.orderReference}`,
        amount: total,
        transactionType: 'charge',
        paymentMethod: 'charged_to_room',
        paymentStatus: 'charged_to_room',
        referenceId: createdOrder.id,
      });
    }
  }

  return createdOrder;
}

export function placeLoungeOrder(
  stay: Stay,
  items: Array<{ menuItemId: string; name: string; quantity: number; unitPrice: number }>,
  paymentMethod: PaymentMethod = 'charged_to_room'
): FoodAndBeverageOrder {
  const store = getStore();
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const tax = Math.round(subtotal * 0.1 * 100) / 100;
  const total = subtotal + tax;

  const orderData: Omit<FoodAndBeverageOrder, 'id' | 'createdAt' | 'updatedAt'> = {
    orderReference: `ORD-L-${Date.now().toString().slice(-4)}`,
    department: 'lounge',
    guestId: stay.guestId,
    guestName: stay.guestName,
    roomNumber: stay.roomNumber,
    orderSource: 'guest_app',
    destination: 'room',
    items: items.map((i) => ({
      menuItemId: i.menuItemId,
      name: i.name,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      totalPrice: i.quantity * i.unitPrice,
    })),
    subtotal,
    tax,
    discount: 0,
    total,
    paymentMethod,
    paymentStatus: paymentMethod === 'charged_to_room' ? 'charged_to_room' : 'paid',
    status: 'pending',
    isInventoryDeducted: false,
  };

  const createdOrder = store.createOrder(orderData);

  if (paymentMethod === 'charged_to_room') {
    const updatedStore = getStore();
    const currentFolio = updatedStore.folios[stay.id];
    const alreadyPosted = currentFolio?.transactions.some(
      (tx) => tx.referenceId === createdOrder.id || tx.description.includes(createdOrder.orderReference)
    );
    if (!alreadyPosted) {
      store.postLedgerTransaction(stay.id, {
        stayId: stay.id,
        folioId: stay.folioId,
        department: 'lounge',
        description: `Lounge Cocktail Service: Order #${createdOrder.orderReference}`,
        amount: total,
        transactionType: 'charge',
        paymentMethod: 'charged_to_room',
        paymentStatus: 'charged_to_room',
        referenceId: createdOrder.id,
      });
    }
  }

  return createdOrder;
}

export function advanceOrderStatus(
  orderId: string,
  department: 'restaurant' | 'lounge',
  targetStatus: OrderPreparationStatus
): void {
  const store = getStore();
  store.updateOrderStatus(orderId, department, targetStatus);
  if (targetStatus === 'delivered' || targetStatus === 'ready') {
    store.deductInventoryForOrder(orderId, department);
  }
}

export function checkOutTestGuest(
  stayId: string,
  paymentMethod: PaymentMethod = 'credit_card'
): { folio: GuestFolio; receiptId: string } {
  const store = getStore();
  return store.checkOutGuest(stayId, paymentMethod);
}

/* ==========================================================================
   Convenience State Assertions
   ========================================================================== */

export function expectRoomStatus(
  roomId: string,
  expectedOccupancy: RoomOccupancyStatus,
  expectedHousekeeping?: HousekeepingStatus
): void {
  const room = findRoom(roomId);
  if (!room) throw new Error(`Room not found: ${roomId}`);
  if (room.occupancyStatus !== expectedOccupancy) {
    throw new Error(`Expected room ${room.roomNumber} occupancy to be ${expectedOccupancy}, but got ${room.occupancyStatus}`);
  }
  if (expectedHousekeeping && room.housekeepingStatus !== expectedHousekeeping) {
    throw new Error(`Expected room ${room.roomNumber} housekeeping to be ${expectedHousekeeping}, but got ${room.housekeepingStatus}`);
  }
}

export function expectReservationStatus(reservationId: string, expectedStatus: ReservationStatus): void {
  const res = findReservation(reservationId);
  if (!res) throw new Error(`Reservation not found: ${reservationId}`);
  if (res.status !== expectedStatus) {
    throw new Error(`Expected reservation ${res.reference} status to be ${expectedStatus}, but got ${res.status}`);
  }
}

export function expectStayStatus(stayId: string, expectedStatus: GuestStayStatus): void {
  const stay = findStay(stayId);
  if (!stay) throw new Error(`Stay not found: ${stayId}`);
  if (stay.status !== expectedStatus) {
    throw new Error(`Expected stay ${stay.id} status to be ${expectedStatus}, but got ${stay.status}`);
  }
}
