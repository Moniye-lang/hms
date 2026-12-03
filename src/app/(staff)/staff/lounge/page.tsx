'use client';

import React, { useState, useMemo } from 'react';
import {
  Wine,
  Sparkles,
  GlassWater,
  CreditCard,
  BedDouble,
  Clock,
  Plus,
  CheckCircle2,
  AlertCircle,
  Receipt,
  UserCheck,
  TrendingUp,
  Search,
  X,
  ChefHat,
  Sliders,
  DollarSign,
  UtensilsCrossed,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import { POSTerminal } from '@/components/pos/POSTerminal';
import { MenuItemModal } from '@/components/pos/MenuItemModal';
import { KDSKanban } from '@/components/kds/KDSKanban';
import { useHotelStore } from '@/store';
import { formatCurrency, formatTime, formatDateTime } from '@/lib/formatters';
import type { LoungeTab, PaymentMethod, MenuItem, FoodAndBeverageOrder } from '@/store/types';

// Seating layout configuration
interface SeatNode {
  id: string;
  label: string;
  type: 'table' | 'bar_stool' | 'vip_booth';
}

const LOUNGE_SEATS: SeatNode[] = [
  // Bar Stools (B1-B8)
  ...Array.from({ length: 8 }, (_, i) => ({
    id: `B-${i + 1}`,
    label: `Bar Stool B-${i + 1}`,
    type: 'bar_stool' as const,
  })),
  // Lounge Tables (T1-T10)
  ...Array.from({ length: 10 }, (_, i) => ({
    id: `T-${i + 1}`,
    label: `Table T-${i + 1}`,
    type: 'table' as const,
  })),
  // VIP Booths (V1-V4)
  ...Array.from({ length: 4 }, (_, i) => ({
    id: `V-${i + 1}`,
    label: `VIP Booth V-${i + 1}`,
    type: 'vip_booth' as const,
  })),
];

export default function LoungePage() {
  const store = useHotelStore();
  const tabs = store.loungeTabs;
  const orders = store.loungeOrders;
  const activeStays = store.activeStays;
  const loungeMenuItems = store.loungeMenuItems;

  const [activeTabNav, setActiveTabNav] = useState<string>('seating');

  // Modals state
  const [isOpenTabModalOpen, setIsOpenTabModalOpen] = useState(false);
  const [isSettleModalOpen, setIsSettleModalOpen] = useState(false);
  const [isAddDrinkModalOpen, setIsAddDrinkModalOpen] = useState(false);
  const [isMenuModalOpen, setIsMenuModalOpen] = useState(false);
  const [itemToEdit, setItemToEdit] = useState<MenuItem | null>(null);

  // Selected tab for settlement or drink addition
  const [selectedTabForAction, setSelectedTabForAction] = useState<LoungeTab | null>(null);
  const [newTabSeat, setNewTabSeat] = useState<string>('B-1');
  const [newTabRoomNumber, setNewTabRoomNumber] = useState<string>('');
  const [newTabGuestName, setNewTabGuestName] = useState<string>('');

  // Settlement selection
  const [settleMethod, setSettleMethod] = useState<PaymentMethod>('credit_card');

  // Add item to tab state
  const [selectedMenuItemToAdd, setSelectedMenuItemToAdd] = useState<string>('');
  const [addQuantity, setAddQuantity] = useState<number>(1);
  const [addNotes, setAddNotes] = useState<string>('');

  // Navigation tabs
  const navTabs: TabItem[] = [
    {
      id: 'seating',
      label: 'Seating & Open Tabs',
      icon: <Wine className="w-4 h-4" />,
      count: tabs.filter((t) => t.status === 'open').length,
    },
    {
      id: 'kds',
      label: 'Bar Order KDS',
      icon: <ChefHat className="w-4 h-4" />,
      count: orders.filter((o) => o.status !== 'delivered' && o.status !== 'served' && o.status !== 'cancelled').length,
    },
    { id: 'menu', label: 'Drinks & Tapas Menu', icon: <GlassWater className="w-4 h-4" /> },
    { id: 'pos', label: 'Bar POS Terminal', icon: <Receipt className="w-4 h-4" /> },
  ];

  // Map open tabs by seating location
  const openTabsBySeat = useMemo(() => {
    const map: Record<string, LoungeTab> = {};
    tabs.forEach((tab) => {
      if (tab.status === 'open') {
        map[tab.seatingLocation] = tab;
      }
    });
    return map;
  }, [tabs]);

  // Operational metrics
  const metrics = useMemo(() => {
    const openTabsList = tabs.filter((t) => t.status === 'open');
    const todayBarSales = orders.reduce((sum, ord) => sum + ord.total, 0);
    const activeTabsCount = openTabsList.length;
    const activeTabsBalance = openTabsList.reduce((sum, t) => sum + t.totalAmount, 0);
    const occupiedSeatsCount = Object.keys(openTabsBySeat).length;

    return {
      todayBarSales,
      activeTabsCount,
      activeTabsBalance,
      occupiedSeatsCount,
      totalSeats: LOUNGE_SEATS.length,
    };
  }, [orders, tabs, openTabsBySeat]);

  // Handle Open New Tab
  const handleOpenTab = (e: React.FormEvent) => {
    e.preventDefault();
    const guestStay = activeStays.find((s) => s.roomNumber === newTabRoomNumber);
    const guestId = guestStay ? guestStay.guestId : undefined;
    const guestName = guestStay ? guestStay.guestName : newTabGuestName.trim() || undefined;

    store.openLoungeTab(newTabSeat, guestId, newTabRoomNumber.trim() || undefined);
    setIsOpenTabModalOpen(false);
    setNewTabRoomNumber('');
    setNewTabGuestName('');
  };

  // Handle Add Item To Tab
  const handleAddRoundToTab = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTabForAction) return;

    const menuItem = loungeMenuItems.find((m) => m.id === selectedMenuItemToAdd);
    if (!menuItem) return;

    const subtotal = Math.round(menuItem.price * addQuantity * 100) / 100;
    const tax = Math.round(subtotal * 0.09 * 100) / 100;
    const total = Math.round((subtotal + tax) * 100) / 100;

    const newOrder: FoodAndBeverageOrder = {
      id: `ord-lng-${Date.now()}`,
      orderReference: `ORD-LNG-${Math.floor(100 + Math.random() * 900)}`,
      department: 'lounge',
      guestId: selectedTabForAction.guestId,
      guestName: selectedTabForAction.guestName || selectedTabForAction.tabName,
      roomNumber: selectedTabForAction.roomNumber,
      orderSource: 'staff_pos',
      destination: 'lounge_seat',
      tableNumber: selectedTabForAction.seatingLocation,
      items: [
        {
          menuItemId: menuItem.id,
          name: menuItem.name,
          quantity: addQuantity,
          unitPrice: menuItem.price,
          totalPrice: subtotal,
          notes: addNotes.trim() || undefined,
        },
      ],
      subtotal,
      tax,
      discount: 0,
      total,
      paymentMethod: selectedTabForAction.paymentMethod || 'charged_to_room',
      paymentStatus: 'pending',
      status: 'pending',
      isInventoryDeducted: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      specialInstructions: addNotes.trim() || undefined,
    };

    store.addOrderToTab(selectedTabForAction.id, newOrder);
    setIsAddDrinkModalOpen(false);
    setSelectedMenuItemToAdd('');
    setAddQuantity(1);
    setAddNotes('');
  };

  // Handle Settle Tab
  const handleSettleTab = () => {
    if (!selectedTabForAction) return;
    store.settleLoungeTab(selectedTabForAction.id, settleMethod);
    setIsSettleModalOpen(false);
    setSelectedTabForAction(null);
  };

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Page Header with Lounge Dark Luxury Branding */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-ivory-300">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-serif text-2xl font-bold text-charcoal-900 tracking-tight">
              Lounge & Cocktail Bar Operations
            </h1>
            <Badge variant="gold" className="text-xs font-serif uppercase tracking-wider">
              The Grand Bar & Salon
            </Badge>
          </div>
          <p className="mt-1 text-xs text-charcoal-500">
            Artisanal mixology, table & bar stool seating floorplan, open tabs ledger, and guest room charge settlements.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTabNav === 'seating' && (
            <Button
              variant="gold"
              size="sm"
              onClick={() => {
                setNewTabSeat('B-1');
                setIsOpenTabModalOpen(true);
              }}
              className="flex items-center gap-1.5 text-xs shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Open New Tab</span>
            </Button>
          )}

          {activeTabNav === 'menu' && (
            <Button
              variant="gold"
              size="sm"
              onClick={() => {
                setItemToEdit(null);
                setIsMenuModalOpen(true);
              }}
              className="flex items-center gap-1.5 text-xs shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Cocktail / Bite</span>
            </Button>
          )}
        </div>
      </div>

      {/* Top Lounge Operational Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card className="p-3.5 bg-navy-950 text-white border border-gold-500/30 shadow-xs">
          <span className="text-[11px] font-semibold text-gold-300 uppercase tracking-wider block">
            Today's Bar Revenue
          </span>
          <span className="text-xl font-serif font-bold text-gold-400 block mt-1">
            {formatCurrency(metrics.todayBarSales)}
          </span>
          <span className="text-[10px] text-ivory-300 mt-1 block">
            Orders across all lounge tabs & POS
          </span>
        </Card>

        <Card className="p-3.5 bg-white border border-ivory-300 shadow-xs">
          <span className="text-[11px] font-semibold text-charcoal-600 uppercase tracking-wider block">
            Active Open Tabs
          </span>
          <span className="text-xl font-serif font-bold text-charcoal-900 block mt-1">
            {metrics.activeTabsCount}
          </span>
          <span className="text-[10px] text-charcoal-500 mt-1 block">
            Unsettled table & bar tabs
          </span>
        </Card>

        <Card className="p-3.5 bg-white border border-ivory-300 shadow-xs">
          <span className="text-[11px] font-semibold text-charcoal-600 uppercase tracking-wider block">
            Tabs Running Balance
          </span>
          <span className="text-xl font-serif font-bold text-amber-700 block mt-1">
            {formatCurrency(metrics.activeTabsBalance)}
          </span>
          <span className="text-[10px] text-amber-800 font-medium mt-1 block">
            Awaiting final closure
          </span>
        </Card>

        <Card className="p-3.5 bg-white border border-ivory-300 shadow-xs">
          <span className="text-[11px] font-semibold text-charcoal-600 uppercase tracking-wider block">
            Seating Occupancy
          </span>
          <span className="text-xl font-serif font-bold text-charcoal-900 block mt-1">
            {metrics.occupiedSeatsCount} / {metrics.totalSeats}
          </span>
          <span className="text-[10px] text-charcoal-500 mt-1 block">
            {Math.round((metrics.occupiedSeatsCount / metrics.totalSeats) * 100)}% seats currently occupied
          </span>
        </Card>
      </div>

      {/* Tabs Navigation */}
      <Tabs tabs={navTabs} activeTab={activeTabNav} onChange={setActiveTabNav} />

      {/* Tab 1: Seating & Open Tabs */}
      {activeTabNav === 'seating' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Interactive Seating Layout Map */}
          <Card className="bg-white border border-ivory-300 shadow-xs">
            <CardHeader className="pb-3 border-b border-ivory-200 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="font-serif text-base font-bold text-charcoal-900 flex items-center gap-2">
                  <Wine className="w-4 h-4 text-gold-600" />
                  <span>Interactive Lounge Seating Floorplan</span>
                </CardTitle>
                <p className="text-xs text-charcoal-500 mt-0.5">
                  Click any seat to open a new tab or inspect active rounds.
                </p>
              </div>

              {/* Status legend */}
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1.5 text-charcoal-600">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Available
                </span>
                <span className="flex items-center gap-1.5 text-charcoal-600">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Tab Open / Occupied
                </span>
              </div>
            </CardHeader>

            <CardContent className="pt-4 space-y-6">
              {/* Section 1: Bar Stools (B1-B8) */}
              <div>
                <span className="text-[11px] font-serif font-bold text-charcoal-600 uppercase tracking-wider block mb-2.5">
                  Marble Bar Counter (Stools B-1 to B-8)
                </span>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
                  {LOUNGE_SEATS.filter((s) => s.type === 'bar_stool').map((seat) => {
                    const activeTab = openTabsBySeat[seat.id];
                    const isOccupied = Boolean(activeTab);

                    return (
                      <button
                        key={seat.id}
                        type="button"
                        onClick={() => {
                          if (activeTab) {
                            setSelectedTabForAction(activeTab);
                          } else {
                            setNewTabSeat(seat.id);
                            setIsOpenTabModalOpen(true);
                          }
                        }}
                        className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center justify-between min-h-[90px] ${
                          isOccupied
                            ? 'bg-amber-50 border-amber-300 text-charcoal-900 shadow-xs hover:border-amber-500 ring-1 ring-amber-400/30'
                            : 'bg-ivory-50/70 border-ivory-200 text-charcoal-700 hover:border-gold-400 hover:bg-white'
                        }`}
                      >
                        <span className="font-mono font-bold text-xs">{seat.id}</span>
                        {isOccupied ? (
                          <>
                            <span className="text-[10px] font-semibold text-amber-800 truncate max-w-full">
                              {activeTab.guestName || 'Tab Active'}
                            </span>
                            <span className="text-[11px] font-serif font-bold text-charcoal-900">
                              {formatCurrency(activeTab.totalAmount)}
                            </span>
                          </>
                        ) : (
                          <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-1.5 py-0.5 rounded">
                            Available
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 2: Lounge Dining Tables (T1-T10) */}
              <div>
                <span className="text-[11px] font-serif font-bold text-charcoal-600 uppercase tracking-wider block mb-2.5">
                  Center Salon Tables (T-1 to T-10)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {LOUNGE_SEATS.filter((s) => s.type === 'table').map((seat) => {
                    const activeTab = openTabsBySeat[seat.id];
                    const isOccupied = Boolean(activeTab);

                    return (
                      <button
                        key={seat.id}
                        type="button"
                        onClick={() => {
                          if (activeTab) {
                            setSelectedTabForAction(activeTab);
                          } else {
                            setNewTabSeat(seat.id);
                            setIsOpenTabModalOpen(true);
                          }
                        }}
                        className={`p-3.5 rounded-xl border text-center transition-all flex flex-col justify-between min-h-[105px] ${
                          isOccupied
                            ? 'bg-amber-50 border-amber-300 text-charcoal-900 shadow-xs hover:border-amber-500 ring-1 ring-amber-400/30'
                            : 'bg-ivory-50/70 border-ivory-200 text-charcoal-700 hover:border-gold-400 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-xs text-charcoal-900">
                            {seat.id}
                          </span>
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isOccupied ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                          />
                        </div>

                        {isOccupied ? (
                          <div className="my-1">
                            <span className="text-xs font-semibold text-charcoal-900 block truncate">
                              {activeTab.guestName || 'Open Tab'}
                            </span>
                            <span className="text-[10px] text-charcoal-500">
                              {activeTab.orders.length} orders
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-charcoal-600 italic my-1">Unoccupied</span>
                        )}

                        <div className="pt-1.5 border-t border-ivory-200/80 flex justify-between items-center text-xs">
                          <span className="text-[10px] text-charcoal-600">Balance:</span>
                          <span className="font-serif font-bold text-charcoal-900">
                            {isOccupied ? formatCurrency(activeTab.totalAmount) : '₦0.00'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 3: VIP Booths (V1-V4) */}
              <div>
                <span className="text-[11px] font-serif font-bold text-gold-700 uppercase tracking-wider block mb-2.5">
                  Private VIP Velvet Alcoves (V-1 to V-4)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  {LOUNGE_SEATS.filter((s) => s.type === 'vip_booth').map((seat) => {
                    const activeTab = openTabsBySeat[seat.id];
                    const isOccupied = Boolean(activeTab);

                    return (
                      <button
                        key={seat.id}
                        type="button"
                        onClick={() => {
                          if (activeTab) {
                            setSelectedTabForAction(activeTab);
                          } else {
                            setNewTabSeat(seat.id);
                            setIsOpenTabModalOpen(true);
                          }
                        }}
                        className={`p-4 rounded-2xl border text-center transition-all flex flex-col justify-between min-h-[115px] cursor-pointer ${
                          isOccupied
                            ? 'bg-gradient-to-br from-[#1A2B4C] to-[#121212] border-[#DFB76C] text-white shadow-luxury ring-1 ring-[#DFB76C]/50'
                            : 'bg-[#18181B] text-charcoal-900 border-[#DFB76C]/30 hover:border-[#DFB76C] hover:bg-[#DFB76C]/10'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`font-mono font-bold text-xs ${
                              isOccupied ? 'text-gold-900' : 'text-gold-400'
                            }`}
                          >
                            {seat.id} (VIP)
                          </span>
                          <Sparkles
                            className={`w-3.5 h-3.5 ${
                              isOccupied ? 'text-gold-600' : 'text-gold-400'
                            }`}
                          />
                        </div>

                        {isOccupied ? (
                          <div className="my-1">
                            <span className="text-xs font-bold text-charcoal-900 block truncate">
                              {activeTab.guestName || 'VIP Guest'}
                            </span>
                            <span className="text-[10px] text-charcoal-500">
                              {activeTab.roomNumber ? `Room ${activeTab.roomNumber}` : 'Walk-in VIP'}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-ivory-300 italic my-1">Reserved VIP</span>
                        )}

                        <div className="pt-2 border-t border-ivory-200/40 flex justify-between items-center text-xs">
                          <span className={isOccupied ? 'text-charcoal-500' : 'text-ivory-400'}>
                            Total:
                          </span>
                          <span
                            className={`font-serif font-bold ${
                              isOccupied ? 'text-gold-800' : 'text-gold-300'
                            }`}
                          >
                            {isOccupied ? formatCurrency(activeTab.totalAmount) : '₦0.00'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Active Open Tabs Grid & Management */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-serif text-base font-bold text-charcoal-900 flex items-center gap-2">
                <Receipt className="w-4 h-4 text-gold-600" />
                <span>Open Tabs Board ({tabs.filter((t) => t.status === 'open').length} active)</span>
              </h3>
            </div>

            {tabs.filter((t) => t.status === 'open').length === 0 ? (
              <div className="text-center py-12 bg-white rounded-xl border border-dashed border-ivory-300 text-charcoal-600 text-xs">
                No active tabs open. Select a seat on the floorplan to open a tab.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {tabs
                  .filter((t) => t.status === 'open')
                  .map((tab) => (
                    <div
                      key={tab.id}
                      className="bg-white rounded-xl border border-ivory-300 shadow-xs p-4 flex flex-col justify-between hover:border-gold-400 transition-all"
                    >
                      <div>
                        {/* Header */}
                        <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-ivory-200">
                          <div>
                            <span className="font-mono font-bold text-xs bg-navy-950 text-gold-400 px-2 py-0.5 rounded">
                              {tab.seatingLocation}
                            </span>
                            <h4 className="font-serif font-bold text-sm text-charcoal-900 mt-1">
                              {tab.tabName}
                            </h4>
                          </div>

                          <div className="text-right">
                            <span className="text-[10px] text-charcoal-600 block uppercase">
                              Opened
                            </span>
                            <span className="text-xs text-charcoal-600 font-medium">
                              {formatTime(tab.openedAt)}
                            </span>
                          </div>
                        </div>

                        {/* Guest / Room Info */}
                        {tab.roomNumber && (
                          <div className="mb-2 flex items-center gap-1.5 text-xs text-gold-900 bg-gold-50 px-2 py-1 rounded border border-gold-200">
                            <BedDouble className="w-3.5 h-3.5 text-gold-700" />
                            <span>Linked to Room {tab.roomNumber} ({tab.guestName || 'Resident'})</span>
                          </div>
                        )}

                        {/* Orders List preview */}
                        <div className="space-y-1.5 my-3">
                          <span className="text-[10px] font-semibold text-charcoal-600 uppercase tracking-wider block">
                            Orders on Tab ({tab.orders.length})
                          </span>
                          {tab.orders.length === 0 ? (
                            <span className="text-xs text-charcoal-600 italic block">
                              Tab opened; awaiting first drink round.
                            </span>
                          ) : (
                            tab.orders.map((ord, idx) => (
                              <div
                                key={idx}
                                className="flex justify-between items-center text-xs bg-ivory-50 p-2 rounded"
                              >
                                <span className="truncate max-w-[170px] font-medium text-charcoal-800">
                                  {ord.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                                </span>
                                <span className="font-mono font-semibold text-charcoal-900">
                                  {formatCurrency(ord.total)}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      {/* Bottom Balance & Actions */}
                      <div className="pt-3 border-t border-ivory-200 space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-charcoal-500">Running Balance:</span>
                          <span className="font-serif font-bold text-lg text-charcoal-900">
                            {formatCurrency(tab.totalAmount)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedTabForAction(tab);
                              setIsAddDrinkModalOpen(true);
                            }}
                            className="text-xs flex items-center justify-center gap-1 py-1.5"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Round</span>
                          </Button>

                          <Button
                            variant="gold"
                            size="sm"
                            onClick={() => {
                              setSelectedTabForAction(tab);
                              setIsSettleModalOpen(true);
                            }}
                            className="text-xs flex items-center justify-center gap-1 py-1.5"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>Settle Tab</span>
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Bar Order KDS */}
      {activeTabNav === 'kds' && (
        <div className="animate-in fade-in duration-200">
          <KDSKanban department="lounge" />
        </div>
      )}

      {/* Tab 3: Drinks & Bites Menu Management */}
      {activeTabNav === 'menu' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="flex items-center justify-between bg-white p-3.5 rounded-xl border border-ivory-300 shadow-xs">
            <h3 className="font-serif font-bold text-sm text-charcoal-900 flex items-center gap-2">
              <GlassWater className="w-4 h-4 text-gold-600" />
              <span>Lounge Cocktail & Bites Catalog ({loungeMenuItems.length} items)</span>
            </h3>

            <Button
              variant="gold"
              size="sm"
              onClick={() => {
                setItemToEdit(null);
                setIsMenuModalOpen(true);
              }}
              className="text-xs flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Lounge Item</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {loungeMenuItems.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-xl border border-ivory-300 shadow-xs p-4 flex flex-col justify-between hover:border-gold-400 transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="text-[10px] font-semibold tracking-wider uppercase text-gold-800 bg-gold-50 border border-gold-200 px-2 py-0.5 rounded">
                      {item.category}
                    </span>
                    <button
                      type="button"
                      onClick={() => store.toggleMenuItemAvailability(item.id, 'lounge')}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                        item.isAvailable
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          : 'bg-charcoal-200 text-charcoal-700 hover:bg-charcoal-300'
                      }`}
                    >
                      {item.isAvailable ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> In Stock
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-3 h-3 text-charcoal-500" /> Sold Out
                        </>
                      )}
                    </button>
                  </div>

                  <h3 className="font-serif font-bold text-sm text-charcoal-900">{item.name}</h3>
                  <p className="text-xs text-charcoal-500 mt-1 line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>

                  {/* Recipe Ingredients Preview */}
                  <div className="mt-3 pt-2.5 border-t border-ivory-100">
                    <span className="text-[10px] font-semibold text-charcoal-600 uppercase tracking-wider block mb-1">
                      Recipe Ingredients ({item.recipeIngredients?.length || 0})
                    </span>
                    {item.recipeIngredients && item.recipeIngredients.length > 0 ? (
                      <div className="space-y-1">
                        {item.recipeIngredients.map((ing, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between text-[11px] text-charcoal-600 bg-ivory-50 px-2 py-0.5 rounded"
                          >
                            <span className="truncate max-w-[170px]">{ing.inventoryItemName}</span>
                            <span className="font-mono font-medium text-charcoal-900">
                              {ing.quantityRequired} {ing.unit}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] text-charcoal-600 italic">No recipe linked</span>
                    )}
                  </div>
                </div>

                {/* Bottom Row */}
                <div className="mt-4 pt-3 border-t border-ivory-200 flex items-center justify-between">
                  <span className="font-serif font-bold text-base text-charcoal-900">
                    {formatCurrency(item.price)}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setItemToEdit(item);
                        setIsMenuModalOpen(true);
                      }}
                      className="p-1.5 text-charcoal-600 hover:text-charcoal-900 hover:bg-ivory-200 rounded transition-colors"
                      title="Edit Item"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => store.deleteMenuItem(item.id, 'lounge')}
                      className="p-1.5 text-charcoal-600 hover:text-danger-600 hover:bg-danger-50 rounded transition-colors"
                      title="Delete Item"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <MenuItemModal
            isOpen={isMenuModalOpen}
            onClose={() => setIsMenuModalOpen(false)}
            department="lounge"
            itemToEdit={itemToEdit}
          />
        </div>
      )}

      {/* Tab 4: Bar POS Terminal */}
      {activeTabNav === 'pos' && (
        <div className="animate-in fade-in duration-200">
          <POSTerminal department="lounge" defaultDestination="lounge_seat" defaultTable="B-1" />
        </div>
      )}

      {/* Modal 1: Open New Tab Modal */}
      <Modal
        isOpen={isOpenTabModalOpen}
        onClose={() => setIsOpenTabModalOpen(false)}
        title={
          <div className="flex items-center gap-2">
            <Wine className="w-5 h-5 text-gold-600" />
            <span>Open New Lounge Tab</span>
          </div>
        }
        description="Establish an open bar ticket linked to a table, bar stool, or hotel resident room."
        maxWidth="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsOpenTabModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="gold" onClick={handleOpenTab}>
              Open Tab
            </Button>
          </>
        }
      >
        <form onSubmit={handleOpenTab} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1">
              Select Seating Location *
            </label>
            <select
              value={newTabSeat}
              onChange={(e) => setNewTabSeat(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500 bg-white"
            >
              {LOUNGE_SEATS.map((seat) => (
                <option key={seat.id} value={seat.id}>
                  {seat.label} {openTabsBySeat[seat.id] ? '(Currently Occupied)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1">
              Link In-House Guest Room (Optional)
            </label>
            <select
              value={newTabRoomNumber}
              onChange={(e) => {
                const val = e.target.value;
                setNewTabRoomNumber(val);
                const match = activeStays.find((s) => s.roomNumber === val);
                if (match) setNewTabGuestName(match.guestName);
              }}
              className="w-full px-3 py-2 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500 bg-white"
            >
              <option value="">Walk-in Customer (No Room)</option>
              {activeStays.map((stay) => (
                <option key={stay.id} value={stay.roomNumber}>
                  Room {stay.roomNumber} — {stay.guestName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1">
              Guest Name / Identifier
            </label>
            <input
              type="text"
              value={newTabGuestName}
              onChange={(e) => setNewTabGuestName(e.target.value)}
              placeholder="e.g. Alexander Vance or Walk-in Guest"
              className="w-full px-3 py-2 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500"
            />
          </div>
        </form>
      </Modal>

      {/* Modal 2: Add Drink Round to Tab */}
      <Modal
        isOpen={isAddDrinkModalOpen}
        onClose={() => setIsAddDrinkModalOpen(false)}
        title={
          <div className="flex items-center gap-2">
            <GlassWater className="w-5 h-5 text-gold-600" />
            <span>Add Drink Round to {selectedTabForAction?.tabName}</span>
          </div>
        }
        description="Select beverage or small bite to append to this open lounge tab."
        maxWidth="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsAddDrinkModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="gold"
              onClick={handleAddRoundToTab}
              disabled={!selectedMenuItemToAdd}
            >
              Add to Tab
            </Button>
          </>
        }
      >
        <form onSubmit={handleAddRoundToTab} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1">
              Select Cocktail, Wine, or Small Bite *
            </label>
            <select
              value={selectedMenuItemToAdd}
              onChange={(e) => setSelectedMenuItemToAdd(e.target.value)}
              required
              className="w-full px-3 py-2 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500 bg-white"
            >
              <option value="">Choose item...</option>
              {loungeMenuItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} — ${item.price.toFixed(2)} ({item.category})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1">
                Quantity
              </label>
              <input
                type="number"
                min="1"
                max="20"
                value={addQuantity}
                onChange={(e) => setAddQuantity(parseInt(e.target.value, 10) || 1)}
                className="w-full px-3 py-2 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500 font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1">
                Special Prep Notes
              </label>
              <input
                type="text"
                value={addNotes}
                onChange={(e) => setAddNotes(e.target.value)}
                placeholder="e.g. Extra olives, neat"
                className="w-full px-3 py-2 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500"
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Modal 3: Settle Tab Modal */}
      <Modal
        isOpen={isSettleModalOpen}
        onClose={() => setIsSettleModalOpen(false)}
        title={
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-gold-600" />
            <span>Settle Tab: {selectedTabForAction?.tabName}</span>
          </div>
        }
        description="Collect final settlement payment or charge full running tab to resident guest stay folio."
        maxWidth="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsSettleModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="gold"
              onClick={handleSettleTab}
              className="flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Settle {formatCurrency(selectedTabForAction?.totalAmount || 0)}</span>
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {/* Bill summary */}
          <div className="bg-navy-950 text-white p-3.5 rounded-lg flex items-center justify-between border border-gold-500/30">
            <div>
              <span className="text-[10px] text-ivory-300 uppercase tracking-wider block">
                Total Outstanding Balance
              </span>
              <span className="text-xl font-serif font-bold text-gold-400">
                {formatCurrency(selectedTabForAction?.totalAmount || 0)}
              </span>
            </div>
            <span className="text-xs bg-gold-500/20 text-gold-300 px-2 py-0.5 rounded font-mono">
              {selectedTabForAction?.seatingLocation}
            </span>
          </div>

          {/* Payment Method Selector */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-2">
              Select Settlement Method
            </label>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSettleMethod('credit_card')}
                className={`p-3 rounded-lg border text-left transition-all ${
                  settleMethod === 'credit_card'
                    ? 'border-gold-500 bg-gold-50/50 text-charcoal-900 font-semibold'
                    : 'border-ivory-300 hover:border-ivory-400 bg-white text-charcoal-700'
                }`}
              >
                <CreditCard className="w-4 h-4 text-gold-600 mb-1" />
                <div className="text-xs font-semibold">Credit Card / POS</div>
                <div className="text-[10px] text-charcoal-500">Settled at register</div>
              </button>

              <button
                type="button"
                onClick={() => setSettleMethod('cash')}
                className={`p-3 rounded-lg border text-left transition-all ${
                  settleMethod === 'cash'
                    ? 'border-gold-500 bg-gold-50/50 text-charcoal-900 font-semibold'
                    : 'border-ivory-300 hover:border-ivory-400 bg-white text-charcoal-700'
                }`}
              >
                <DollarSign className="w-4 h-4 text-gold-600 mb-1" />
                <div className="text-xs font-semibold">Cash Tendered</div>
                <div className="text-[10px] text-charcoal-500">Settled at register</div>
              </button>

              <button
                type="button"
                onClick={() => setSettleMethod('charged_to_room')}
                disabled={!selectedTabForAction?.roomNumber}
                className={`p-3 rounded-lg border text-left transition-all col-span-2 ${
                  settleMethod === 'charged_to_room'
                    ? 'border-gold-500 bg-gold-50/50 text-charcoal-900 font-semibold'
                    : selectedTabForAction?.roomNumber
                    ? 'border-ivory-300 hover:border-ivory-400 bg-white text-charcoal-700'
                    : 'border-ivory-200 bg-ivory-100 opacity-60 cursor-not-allowed text-charcoal-600'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BedDouble className="w-4 h-4 text-gold-600" />
                    <span className="text-xs font-semibold">
                      Charge to Room Folio {selectedTabForAction?.roomNumber ? `(Room ${selectedTabForAction.roomNumber})` : ''}
                    </span>
                  </div>
                  {selectedTabForAction?.roomNumber && (
                    <Badge variant="gold" className="text-[10px] py-0 px-1.5">
                      In-House Verified
                    </Badge>
                  )}
                </div>
                <div className="text-[11px] text-charcoal-500 mt-1">
                  Posts debit to the active resident folio in the unified ledger.
                </div>
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
