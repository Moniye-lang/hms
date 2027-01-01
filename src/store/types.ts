/**
 * The Grand Paramount Hotel Management System
 * Core Data Schemas, Interfaces & Enums
 */

export type DemoRole =
  | 'owner_admin'
  | 'gm'
  | 'receptionist'
  | 'restaurant_manager'
  | 'restaurant_staff'
  | 'lounge_manager'
  | 'lounge_staff'
  | 'accountant'
  | 'guest';

export type Department =
  | 'front_desk'
  | 'housekeeping'
  | 'restaurant'
  | 'lounge'
  | 'accounting'
  | 'management'
  | 'guest';

export type RolePermission =
  | 'manage_all'
  | 'manage_reservations'
  | 'checkin_checkout'
  | 'manage_rooms'
  | 'manage_restaurant_menu'
  | 'take_restaurant_orders'
  | 'process_kds'
  | 'manage_lounge_menu'
  | 'manage_lounge_tabs'
  | 'manage_inventory'
  | 'view_financials'
  | 'process_payments'
  | 'manage_staff'
  | 'view_audit_logs'
  | 'guest_self_service';

export type RoomCategory =
  | 'Classic'
  | 'Deluxe'
  | 'Executive Suite'
  | 'Balcony Suite'
  | 'Standard Deluxe'
  | 'Grand Luxury Suite'
  | 'Presidential Penthouse';

export type RoomOccupancyStatus =
  | 'AVAILABLE'
  | 'OCCUPIED'
  | 'RESERVED'
  | 'OUT_OF_SERVICE';

export type HousekeepingStatus =
  | 'CLEAN'
  | 'DIRTY'
  | 'CLEANING'
  | 'INSPECTED';

export interface Room {
  id: string;
  roomNumber: string;
  category: RoomCategory;
  floor: number;
  nightlyRate: number;
  capacity: number;
  bedConfiguration: string;
  amenities: string[];
  occupancyStatus: RoomOccupancyStatus;
  housekeepingStatus: HousekeepingStatus;
  imageUrl: string;
  description: string;
}

export type ReservationStatus =
  | 'pending'
  | 'confirmed'
  | 'checked_in'
  | 'checked_out'
  | 'cancelled';

export type BookingSource =
  | 'direct_web'
  | 'front_desk_walkin'
  | 'corporate'
  | 'phone';

export type PaymentStatus =
  | 'pending'
  | 'partially_paid'
  | 'paid'
  | 'refunded'
  | 'charged_to_room';

export interface Reservation {
  id: string;
  reference: string;
  guestId: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  roomId: string;
  roomNumber: string;
  roomCategory: RoomCategory;
  checkInDate: string; // YYYY-MM-DD
  checkOutDate: string; // YYYY-MM-DD
  expectedCheckOutTime?: string; // HH:mm 24h (default '12:00' = 12:00 PM)
  autoCheckedOut?: boolean;
  numberOfGuests: number;
  totalAmount: number;
  depositPaid: number;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod;
  paymentTag?: string;
  status: ReservationStatus;
  bookingSource: BookingSource;
  createdAt: string;
  specialRequests?: string;
  accessCode?: string;
}

export type GuestStayStatus = 'active' | 'completed' | 'cancelled';

export interface Stay {
  id: string;
  reservationId: string;
  guestId: string;
  guestName: string;
  roomId: string;
  roomNumber: string;
  checkInTime: string;
  checkOutTime?: string;
  expectedCheckOutDate: string;
  expectedCheckOutTime?: string; // HH:mm 24h (default '12:00' = 12:00 PM)
  autoCheckedOut?: boolean;
  status: GuestStayStatus;
  accessCode: string;
  accessCodeStatus: 'GENERATED' | 'ACTIVE' | 'EXPIRED';
  folioId: string;
}

export interface ActiveStayUpdatePayload {
  guestName?: string;
  guestEmail?: string;
  guestPhone?: string;
  numberOfGuests?: number;
  specialRequests?: string;
  roomId?: string;
  checkInDate?: string;
  checkOutDate?: string;
  expectedCheckOutTime?: string;
  depositPaid?: number;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  paymentTag?: string;
  extraCharge?: {
    description: string;
    amount: number;
    department?: 'front_desk' | 'restaurant' | 'lounge' | 'accommodation';
  };
}

export interface GuestProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  vipTier: 'Standard' | 'Silver' | 'Gold' | 'Platinum';
  totalStays: number;
  totalSpent: number;
  notes?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: DemoRole;
  department: Department;
  avatar?: string;
}

export type TransactionType =
  | 'charge'
  | 'payment'
  | 'refund'
  | 'discount'
  | 'adjustment';

export type PaymentMethod =
  | 'cash'
  | 'credit_card'
  | 'bank_transfer'
  | 'online'
  | 'charged_to_room';

export interface LedgerTransaction {
  id: string;
  stayId: string;
  folioId: string;
  timestamp: string;
  department: 'accommodation' | 'restaurant' | 'lounge' | 'front_desk';
  description: string;
  amount: number;
  transactionType: TransactionType;
  paymentMethod?: PaymentMethod;
  paymentStatus: PaymentStatus;
  referenceId?: string;
}

export interface GuestFolio {
  id: string;
  stayId: string;
  guestId: string;
  guestName: string;
  roomNumber: string;
  createdAt: string;
  closedAt?: string;
  transactions: LedgerTransaction[];
  status: 'open' | 'settled' | 'closed';
}

export interface FolioFinancialSummary {
  accommodationCharges: number;
  diningCharges: number;
  loungeCharges: number;
  taxes: number;
  discounts: number;
  totalCharges: number;
  totalPayments: number;
  refunds: number;
  outstandingBalance: number;
}

export type OrderDepartment = 'restaurant' | 'lounge';

export type OrderPreparationStatus =
  | 'pending'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'delivered'
  | 'served'
  | 'cancelled';

export type DiningDestination =
  | 'room'
  | 'table'
  | 'pickup'
  | 'lounge_seat'
  | 'bar';

export interface OrderItem {
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  notes?: string;
}

export interface FoodAndBeverageOrder {
  id: string;
  orderReference: string;
  department: OrderDepartment;
  guestId?: string;
  guestName: string;
  roomNumber?: string;
  tableNumber?: string;
  orderSource: 'guest_app' | 'staff_pos' | 'walk_in';
  destination: DiningDestination;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderPreparationStatus;
  isInventoryDeducted: boolean;
  createdAt: string;
  updatedAt: string;
  specialInstructions?: string;
}

export interface RecipeIngredient {
  inventoryItemId: string;
  inventoryItemName: string;
  quantityRequired: number;
  unit: string;
}

export interface MenuItem {
  id: string;
  name: string;
  department: OrderDepartment;
  category: string;
  description: string;
  price: number;
  imageUrl?: string;
  isAvailable: boolean;
  preparationTimeMinutes: number;
  recipeIngredients: RecipeIngredient[];
}

export interface LoungeTab {
  id: string;
  tabName: string;
  seatingLocation: string;
  guestId?: string;
  guestName?: string;
  roomNumber?: string;
  openedAt: string;
  closedAt?: string;
  status: 'open' | 'settled' | 'closed';
  orders: FoodAndBeverageOrder[];
  totalAmount: number;
  paymentMethod?: PaymentMethod;
}

export type InventoryCategory =
  | 'beverage'
  | 'spirit'
  | 'wine'
  | 'produce'
  | 'meat'
  | 'dairy'
  | 'dry_goods'
  | 'amenity';

export interface InventoryItem {
  id: string;
  name: string;
  category: InventoryCategory;
  department: 'restaurant' | 'lounge' | 'shared';
  currentStock: number;
  unit: string;
  reorderPoint: number;
  unitCost: number;
  supplier: string;
  lastRestocked: string;
}

export type InventoryMovementType =
  | 'deduction_order'
  | 'restock'
  | 'adjustment'
  | 'wastage';

export interface InventoryMovement {
  id: string;
  inventoryItemId: string;
  itemName: string;
  type: InventoryMovementType;
  quantityChange: number;
  balanceAfter: number;
  reason: string;
  referenceId?: string;
  timestamp: string;
  performedBy: string;
}

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: DemoRole;
  department: Department;
  isActive: boolean;
  permissions: RolePermission[];
}

export type NotificationType =
  | 'booking'
  | 'checkin'
  | 'checkout'
  | 'order_placed'
  | 'order_ready'
  | 'inventory_low'
  | 'payment_received'
  | 'system';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  timestamp: string;
  isRead: boolean;
  link?: string;
  priority?: 'low' | 'medium' | 'high';
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  role: DemoRole;
  action: string;
  department: Department | 'all';
  details: string;
  targetId?: string;
}

export interface MaintenanceTask {
  id: string;
  title: string;
  location: string;
  category: 'Electrical' | 'Plumbing' | 'AC & Cooling' | 'Housekeeping' | 'Pool & Grounds' | 'General';
  priority: 'low' | 'medium' | 'high';
  status: 'open' | 'in_progress' | 'resolved';
  reportedBy: string;
  createdAt: string;
  notes?: string;
}

export type StaffReportDepartment = 'room_management' | 'stock_report';

export interface StaffReport {
  id: string;
  department: StaffReportDepartment;
  title: string;
  summary: string;
  reportedBy: string;
  priority: 'normal' | 'attention' | 'urgent';
  status: 'pending' | 'reviewed';
  createdAt: string;
  reviewedAt?: string;
  metrics?: Record<string, string | number>;
}

export interface GuestAuthSession {
  id: string;
  name: string;
  email: string;
  provider: 'email' | 'google';
  signedInAt: string;
}

/**
 * Zustand HotelState interface specification
 * Strict compliance with PROJECT.md Interface Contracts lines 81-132
 */
export interface HotelState {
  // Auth & Roles
  currentRole: DemoRole;
  currentUser: UserProfile;
  setRole: (role: DemoRole) => void;

  // Rooms & Housekeeping
  rooms: Room[];
  updateRoomStatus: (roomId: string, occupancy: RoomOccupancyStatus, housekeeping?: HousekeepingStatus) => void;
  updateHousekeepingStatus: (roomId: string, housekeeping: HousekeepingStatus) => void;

  // Reservations & Stays
  reservations: Reservation[];
  activeStays: Stay[];
  createReservation: (data: Omit<Reservation, 'id' | 'createdAt'>) => Reservation;
  acceptReservation: (reservationId: string) => void;
  declineReservation: (reservationId: string) => void;
  checkInGuest: (reservationId: string, assignedRoomId: string) => { stay: Stay; accessCode: string };
  updateActiveStay: (stayId: string, updates: ActiveStayUpdatePayload) => { stay: Stay; reservation?: Reservation };
  undoCheckIn: (stayId: string, mode: 'revert_confirmed' | 'cancel_booking') => void;
  runAutoCheckoutOverdueStays: (nowMs?: number) => Array<{ stayId: string; guestName: string; roomNumber: string }>;
  checkOutGuest: (stayId: string, finalPaymentMethod: PaymentMethod) => { folio: GuestFolio; receiptId: string };

  // Orders (Restaurant & Lounge)
  restaurantOrders: FoodAndBeverageOrder[];
  loungeOrders: FoodAndBeverageOrder[];
  loungeTabs: LoungeTab[];
  restaurantMenuItems: MenuItem[];
  loungeMenuItems: MenuItem[];
  createOrder: (order: Omit<FoodAndBeverageOrder, 'id' | 'createdAt' | 'updatedAt'>) => FoodAndBeverageOrder;
  updateOrderStatus: (orderId: string, department: 'restaurant' | 'lounge', status: string) => void;
  openLoungeTab: (seatingLocation: string, guestId?: string, roomNumber?: string) => LoungeTab;
  addOrderToTab: (tabId: string, order: FoodAndBeverageOrder) => void;
  settleLoungeTab: (tabId: string, method: PaymentMethod) => void;
  addMenuItem: (item: MenuItem) => void;
  updateMenuItem: (item: MenuItem) => void;
  deleteMenuItem: (itemId: string, department: 'restaurant' | 'lounge') => void;
  toggleMenuItemAvailability: (itemId: string, department: 'restaurant' | 'lounge') => void;

  // Inventory & Recipes
  inventory: InventoryItem[];
  inventoryMovements: InventoryMovement[];
  addInventoryItem: (item: Omit<InventoryItem, 'id' | 'lastRestocked'>) => InventoryItem;
  removeInventoryItem: (itemId: string) => void;
  deductInventoryForOrder: (orderId: string, department: 'restaurant' | 'lounge') => boolean;
  restockItem: (itemId: string, quantity: number, cost: number, supplier: string) => void;
  logWastage: (itemId: string, quantity: number, reason: string) => void;
  adjustStock: (itemId: string, newQuantity: number, reason: string) => void;

  // Unified Financial Ledger
  folios: Record<string, GuestFolio>; // key: stayId
  postLedgerTransaction: (stayId: string, transaction: Omit<LedgerTransaction, 'id' | 'timestamp'>) => LedgerTransaction;
  getFolioSummary: (stayId: string) => FolioFinancialSummary;

  // Notifications & Audit
  notifications: AppNotification[];
  auditLogs: AuditLogEntry[];
  addNotification: (notification: Omit<AppNotification, 'id' | 'timestamp' | 'isRead'>) => void;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  clearNotifications: () => void;
  recordAudit: (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => void;

  // Maintenance, Staff Reports & Guest Auth
  maintenanceTasks: MaintenanceTask[];
  addMaintenanceTask: (task: Omit<MaintenanceTask, 'id' | 'createdAt' | 'status'>) => void;
  updateMaintenanceStatus: (taskId: string, status: MaintenanceTask['status']) => void;
  staffReports: StaffReport[];
  submitStaffReport: (report: Omit<StaffReport, 'id' | 'createdAt' | 'status'>) => void;
  markStaffReportReviewed: (reportId: string) => void;
  staffMembers: StaffMember[];
  addStaffMember: (member: Omit<StaffMember, 'id'>) => void;
  updateStaffMemberName: (staffId: string, name: string) => void;
  toggleStaffMemberActive: (staffId: string) => void;
  guestSession: GuestAuthSession | null;
  signInGuest: (session: Omit<GuestAuthSession, 'id' | 'signedInAt'>) => void;
  signOutGuest: () => void;

  // System Utilities
  resetDemoData: () => void;
}
