'use client';

import React, { useState } from 'react';
import { Utensils, CheckCircle2, Receipt, ArrowLeft, Printer } from 'lucide-react';
import { POSItemGrid } from './POSItemGrid';
import { POSCartSidebar, type CartItem } from './POSCartSidebar';
import { DiscountModal } from './DiscountModal';
import { RoomChargeModal } from './RoomChargeModal';
import { POSPaymentModal } from './POSPaymentModal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useHotelStore } from '@/store';
import { formatCurrency, formatDateTime } from '@/lib/formatters';
import type {
  MenuItem,
  DiningDestination,
  PaymentMethod,
  FoodAndBeverageOrder,
  Stay,
} from '@/store/types';

export interface POSTerminalProps {
  department: 'restaurant' | 'lounge';
  defaultDestination?: DiningDestination;
  defaultTable?: string;
  onOrderCreated?: (order: FoodAndBeverageOrder) => void;
}

export const POSTerminal: React.FC<POSTerminalProps> = ({
  department,
  defaultDestination,
  defaultTable = '',
  onOrderCreated,
}) => {
  const store = useHotelStore();
  const menuItems =
    department === 'restaurant'
      ? store.restaurantMenuItems
      : store.loungeMenuItems;

  // Cart State
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [destination, setDestination] = useState<DiningDestination>(
    defaultDestination || (department === 'lounge' ? 'lounge_seat' : 'table')
  );
  const [tableNumber, setTableNumber] = useState<string>(defaultTable || (department === 'lounge' ? 'B-1' : 'T-1'));
  const [roomNumber, setRoomNumber] = useState<string>('304');
  const [guestName, setGuestName] = useState<string>('');
  const [specialInstructions, setSpecialInstructions] = useState<string>('');
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [discountReason, setDiscountReason] = useState<string>('');

  // Modals state
  const [isDiscountOpen, setIsDiscountOpen] = useState(false);
  const [isRoomChargeOpen, setIsRoomChargeOpen] = useState(false);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<FoodAndBeverageOrder | null>(null);

  // Cart helpers
  const handleAddItem = (item: MenuItem) => {
    setCartItems((prev) => {
      const existing = prev.find((i) => i.menuItemId === item.id);
      if (existing) {
        return prev.map((i) =>
          i.menuItemId === item.id
            ? {
                ...i,
                quantity: i.quantity + 1,
                totalPrice: Math.round((i.quantity + 1) * i.unitPrice * 100) / 100,
              }
            : i
        );
      }
      return [
        ...prev,
        {
          cartItemId: `cart-${Date.now()}-${Math.random()}`,
          menuItemId: item.id,
          name: item.name,
          quantity: 1,
          unitPrice: item.price,
          totalPrice: item.price,
        },
      ];
    });
  };

  const handleUpdateQuantity = (cartItemId: string, delta: number) => {
    setCartItems((prev) => {
      return prev
        .map((item) => {
          if (item.cartItemId !== cartItemId) return item;
          const newQty = item.quantity + delta;
          if (newQty <= 0) return null;
          return {
            ...item,
            quantity: newQty,
            totalPrice: Math.round(newQty * item.unitPrice * 100) / 100,
          };
        })
        .filter(Boolean) as CartItem[];
    });
  };

  const handleRemoveItem = (cartItemId: string) => {
    setCartItems((prev) => prev.filter((i) => i.cartItemId !== cartItemId));
  };

  const handleClearCart = () => {
    setCartItems([]);
    setDiscountAmount(0);
    setDiscountReason('');
    setSpecialInstructions('');
  };

  const cartQuantities = cartItems.reduce<Record<string, number>>((acc, item) => {
    acc[item.menuItemId] = (acc[item.menuItemId] || 0) + item.quantity;
    return acc;
  }, {});

  const subtotal = cartItems.reduce((sum, item) => sum + item.totalPrice, 0);
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const tax = Math.round(taxableAmount * 0.09 * 100) / 100;
  const grandTotal = Math.max(0, Math.round((taxableAmount + tax) * 100) / 100);

  // Submit Order Helper
  const submitOrder = (
    paymentMethod: PaymentMethod,
    assignedGuestId?: string,
    assignedGuestName?: string,
    assignedRoom?: string
  ) => {
    const refNum = Math.floor(100 + Math.random() * 900);
    const orderReference = `ORD-${department === 'restaurant' ? 'RES' : 'LNG'}-${refNum}`;

    const order = store.createOrder({
      orderReference,
      department,
      guestId: assignedGuestId,
      guestName: assignedGuestName || guestName.trim() || (assignedRoom ? `Guest Room ${assignedRoom}` : 'Walk-in Guest'),
      roomNumber: assignedRoom || (destination === 'room' ? roomNumber : undefined),
      tableNumber: destination === 'table' || destination === 'lounge_seat' ? tableNumber : undefined,
      orderSource: 'staff_pos',
      destination,
      items: cartItems.map(({ cartItemId, ...item }) => item),
      subtotal,
      tax,
      discount: discountAmount,
      total: grandTotal,
      paymentMethod,
      paymentStatus: paymentMethod === 'charged_to_room' ? 'charged_to_room' : 'paid',
      status: 'pending',
      isInventoryDeducted: false,
      specialInstructions: specialInstructions.trim() || undefined,
    });

    setCompletedOrder(order);
    handleClearCart();
    if (onOrderCreated) {
      onOrderCreated(order);
    }
  };

  // Charge to room confirmation
  const handleConfirmRoomCharge = (stay: Stay) => {
    submitOrder('charged_to_room', stay.guestId, stay.guestName, stay.roomNumber);
  };

  // Register payment confirmation
  const handleConfirmRegisterPayment = (method: PaymentMethod) => {
    submitOrder(method, undefined, guestName, destination === 'room' ? roomNumber : undefined);
  };

  return (
    <div className="flex flex-col h-[750px]">
      {/* Completed Order Receipt Modal View */}
      {completedOrder ? (
        <div className="max-w-md mx-auto my-auto p-6 bg-white rounded-xl shadow-luxury-md border border-ivory-300 text-charcoal-800 animate-in fade-in zoom-in-95">
          <div className="text-center pb-4 border-b border-ivory-200">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
            <h3 className="font-serif text-lg font-bold text-charcoal-900">
              Order Dispatched Successfully
            </h3>
            <p className="text-xs text-charcoal-500 mt-0.5">
              Ref: <span className="font-mono font-bold text-charcoal-900">{completedOrder.orderReference}</span>
            </p>
          </div>

          <div className="py-4 space-y-2 text-xs border-b border-ivory-200">
            <div className="flex justify-between">
              <span className="text-charcoal-500">Destination:</span>
              <span className="font-semibold text-charcoal-900 capitalize">
                {completedOrder.destination} {completedOrder.roomNumber ? `(Room ${completedOrder.roomNumber})` : ''} {completedOrder.tableNumber ? `(${completedOrder.tableNumber})` : ''}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-charcoal-500">Guest:</span>
              <span className="font-semibold text-charcoal-900">{completedOrder.guestName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-charcoal-500">Payment Method:</span>
              <span className="font-semibold text-charcoal-900 capitalize">
                {completedOrder.paymentMethod.replace(/_/g, ' ')}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-charcoal-500">Time:</span>
              <span>{formatDateTime(completedOrder.createdAt)}</span>
            </div>

            <div className="pt-2 border-t border-ivory-200">
              <span className="text-charcoal-400 text-[10px] uppercase font-semibold block mb-1">
                Ordered Items ({completedOrder.items.length})
              </span>
              {completedOrder.items.map((i, idx) => (
                <div key={idx} className="flex justify-between text-xs py-0.5">
                  <span>
                    {i.quantity}x {i.name}
                  </span>
                  <span>{formatCurrency(i.totalPrice)}</span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-ivory-200 flex justify-between font-serif font-bold text-sm text-charcoal-900">
              <span>Total Paid:</span>
              <span className="text-gold-700">{formatCurrency(completedOrder.total)}</span>
            </div>
          </div>

          <div className="pt-4 flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="flex-1 text-xs flex items-center justify-center gap-1"
              onClick={() => window.print()}
            >
              <Printer className="w-3.5 h-3.5" /> Print Receipt
            </Button>
            <Button
              variant="gold"
              size="sm"
              className="flex-1 text-xs"
              onClick={() => setCompletedOrder(null)}
            >
              New Order
            </Button>
          </div>
        </div>
      ) : (
        /* Standard 2-Column POS Workspace */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-full">
          {/* Left Column: Menu Items Catalog (7 cols on lg) */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col h-full bg-white p-4 rounded-xl border border-ivory-300 shadow-xs">
            <POSItemGrid
              items={menuItems}
              onAddItem={handleAddItem}
              cartQuantities={cartQuantities}
              department={department}
            />
          </div>

          {/* Right Column: Live Order Cart & Settlement (5 cols on lg) */}
          <div className="lg:col-span-5 xl:col-span-4 h-full">
            <POSCartSidebar
              cartItems={cartItems}
              destination={destination}
              tableNumber={tableNumber}
              roomNumber={roomNumber}
              guestName={guestName}
              specialInstructions={specialInstructions}
              discountAmount={discountAmount}
              discountReason={discountReason}
              department={department}
              onUpdateQuantity={handleUpdateQuantity}
              onRemoveItem={handleRemoveItem}
              onClearCart={handleClearCart}
              onChangeDestination={setDestination}
              onChangeTableNumber={setTableNumber}
              onChangeRoomNumber={setRoomNumber}
              onChangeGuestName={setGuestName}
              onChangeSpecialInstructions={setSpecialInstructions}
              onOpenDiscountModal={() => setIsDiscountOpen(true)}
              onClearDiscount={() => {
                setDiscountAmount(0);
                setDiscountReason('');
              }}
              onOpenRoomChargeModal={() => setIsRoomChargeOpen(true)}
              onOpenPaymentModal={() => setIsPaymentOpen(true)}
            />
          </div>
        </div>
      )}

      {/* Modals */}
      <DiscountModal
        isOpen={isDiscountOpen}
        onClose={() => setIsDiscountOpen(false)}
        subtotal={subtotal}
        onApplyDiscount={(amount, reason) => {
          setDiscountAmount(amount);
          setDiscountReason(reason);
        }}
      />

      <RoomChargeModal
        isOpen={isRoomChargeOpen}
        onClose={() => setIsRoomChargeOpen(false)}
        totalAmount={grandTotal}
        department={department}
        onConfirmCharge={handleConfirmRoomCharge}
      />

      <POSPaymentModal
        isOpen={isPaymentOpen}
        onClose={() => setIsPaymentOpen(false)}
        totalAmount={grandTotal}
        department={department}
        onConfirmPayment={handleConfirmRegisterPayment}
      />
    </div>
  );
};
